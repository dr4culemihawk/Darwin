"""Export the locked champion's real results to the dashboard data file.

Reads strategies/sample-champion.json, re-runs its backtest on live data, pulls
the evolution history + on-chain identity + live CMC Fear & Greed, and writes
web/public/data/darwin.json for the Next.js dashboard.

Run: python -m scripts.export_dashboard
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

from darwin.config import RUNS_DIR, settings
from darwin.data_source import (
    LAST_NOTES,
    LAST_PROVENANCE,
    derive_market_signals,
    load_market_data,
    load_signals,
)
from darwin.regime import champion_signal, regime_snapshot, rwa_snapshot
from darwin.strategy.backtest import run_backtest
from darwin.strategy.metrics import Metrics
from darwin.strategy.spec import StrategySpec
from darwin.validation import _slice, evaluate_holdout

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "web" / "public" / "data" / "darwin.json"
# Raw daily candles + market signals, so the dashboard's in-browser backtester
# ("Try your own idea") runs on exactly the data this export used.
MARKET_OUT = ROOT / "web" / "public" / "data" / "market.json"
CHAMPION = ROOT / "strategies" / "sample-champion.json"

# NEW (Round 2): the exam is locked to fixed dates. The champion was frozen on
# 5 Dec 2026; the months it never saw are 7 Jun to 5 Dec 2026. Without this, the
# daily job re-split a rolling 12-month window every morning and the published
# result drifted. Data still comes live from CoinMarketCap on every run; only the
# window is fixed. Days after EXAM_END belong to the live track record instead.
EXAM_START = pd.Timestamp("2026-06-07")
EXAM_END = pd.Timestamp("2026-12-05")


def _metrics_dict(m: Metrics) -> dict:
    return {
        "totalReturn": round(m.total_return, 4),
        "cagr": round(m.cagr, 4),
        "sharpe": round(m.sharpe, 2),
        "sortino": round(m.sortino, 2),
        "maxDrawdown": round(m.max_drawdown, 4),
        "calmar": round(m.calmar, 2),
        "winRate": round(m.win_rate, 3),
        "numTrades": m.num_trades,
        "exposure": round(m.exposure, 3),
        "ruleAdherence": round(m.rule_adherence, 3),
        "finalEquity": round(m.final_equity, 2),
    }


def _equity_points(equity, max_points: int = 140):
    pts = [(str(idx.date()), float(v)) for idx, v in equity.items()]
    if len(pts) > max_points:
        step = len(pts) // max_points
        pts = pts[::step]
    return [{"date": d, "value": round(v, 2)} for d, v in pts]


def _buy_and_hold(data, symbols, start=None) -> dict:
    """Equal-weight buy-and-hold of `symbols` from `start` (or the first bar) to
    the last bar, plus BTC alone. The honest yardstick for a long/flat strategy:
    what you would have had by simply holding the same coins."""
    import pandas as pd

    closes = pd.DataFrame(
        {s: data[s]["close"] for s in symbols if s in data and not data[s].empty}
    ).sort_index().ffill()
    if start is not None:
        closes = closes[closes.index >= start]
    closes = closes.dropna(axis=1, how="all").bfill()
    if closes.empty or len(closes) < 2:
        return {}
    norm = closes / closes.iloc[0]
    basket = norm.mean(axis=1)
    out = {
        "from": str(closes.index[0].date()),
        "to": str(closes.index[-1].date()),
        "basketReturn": round(float(basket.iloc[-1] - 1.0), 4),
        "basketMaxDrawdown": round(float((basket / basket.cummax() - 1.0).min()), 4),
        "perCoin": {c: round(float(norm[c].iloc[-1] - 1.0), 4) for c in norm.columns},
    }
    if "BTC" in norm.columns:
        out["btcReturn"] = round(float(norm["BTC"].iloc[-1] - 1.0), 4)
    return out


def _basket_points(data, symbols, dates: list[str], initial: float = 10_000.0) -> list[dict]:
    """Equal-weight buy-and-hold equity, sampled on the same dates as the
    strategy's equity curve so the two lines share an x-axis."""
    import pandas as pd

    closes = pd.DataFrame(
        {s: data[s]["close"] for s in symbols if s in data and not data[s].empty}
    ).sort_index().ffill().bfill()
    if closes.empty:
        return []
    basket = (closes / closes.iloc[0]).mean(axis=1) * initial
    by_day = {str(i.date()): float(v) for i, v in basket.items()}
    return [{"date": d, "value": round(by_day[d], 2)} for d in dates if d in by_day]


def _market_file(data, signals, source: str) -> dict:
    """Per-symbol candles and raw signal series. The browser backtester aligns
    signals to bars as-of, exactly like darwin.strategy.backtest.align_signal."""
    import math

    import pandas as pd

    def ms(ix) -> list[int]:
        """Epoch milliseconds (UTC), the exact instants the Python backtester compares."""
        ix = pd.DatetimeIndex(ix)
        ix = ix.tz_localize("UTC") if ix.tz is None else ix.tz_convert("UTC")
        return [int(v) for v in ix.as_unit("ms").asi8]

    def num(v):
        f = float(v)
        return None if math.isnan(f) else round(f, 8)

    symbols = {}
    for s, df in data.items():
        if df is None or df.empty:
            continue
        df = df.sort_index()
        symbols[s] = {
            "t": ms(df.index),
            "o": [num(v) for v in df["open"]],
            "h": [num(v) for v in df["high"]],
            "l": [num(v) for v in df["low"]],
            "c": [num(v) for v in df["close"]],
            "v": [num(v) for v in df["volume"]] if "volume" in df else [],
        }
    sig = {}
    for name, ser in (signals or {}).items():
        ser = ser.dropna().sort_index()
        ser = ser[~ser.index.duplicated(keep="last")]
        sig[name] = {"t": ms(ser.index), "v": [num(v) for v in ser]}
    return {"source": source, "symbols": symbols, "signals": sig}


def main() -> None:
    spec = StrategySpec.from_json(CHAMPION.read_text())
    spec.validate()
    fp = spec.fingerprint()

    syn = not settings.has_cmc
    if syn and "--allow-synthetic" not in sys.argv:
        # Never let a missing key quietly publish made-up numbers to the live site.
        sys.exit("CMC_PRO_API_KEY is not set. Refusing to write synthetic data to the dashboard "
                 "(pass --allow-synthetic for offline testing).")
    # Round 2: pin the CMC-only daily-candle source so the dashboard never mixes
    # in a non-CMC feed (and never serves a stale cached OHLCV response).
    src = "synthetic" if syn else "cmc_quotes"
    data = load_market_data(spec.universe, count=364, force_synthetic=syn, source=src)
    signals = load_signals(count=364, force_synthetic=syn)
    signals.update(derive_market_signals(data))  # CMC-derived mom + breadth regime signals

    # Round 2 additions: cross-market regime radar, tokenized-gold issuers, and
    # what the champion's own rules say at the latest close.
    regime = regime_snapshot(force_synthetic=syn)
    rwa = rwa_snapshot(force_synthetic=syn)
    today = champion_signal(spec, data, signals)
    provenance = {
        "symbols": dict(LAST_PROVENANCE),
        "notes": dict(LAST_NOTES),
        "regime": regime.get("provenance", {}),
    }

    # In-sample vs out-of-sample holdout: design on the first half, forward-test on
    # the held-out second half (warmup-aware, no look-ahead).
    # Locked exam window (see EXAM_START / EXAM_END). Live-only panels below
    # (today's signal, Fear & Greed, market.json) still use every day of data.
    tz = next((df.index.tz for df in data.values() if not df.empty), None)
    exam_cut = EXAM_END + pd.Timedelta(days=1)
    if tz is not None:
        exam_cut = exam_cut.tz_localize(tz)
    exam_data, exam_signals = _slice(data, signals, None, exam_cut)
    ho = evaluate_holdout(spec, exam_data, exam_signals, with_full=True, split_at=EXAM_START)
    result = ho.full
    m = result.metrics
    split = ho.split_date

    # The previous export: runs/ is not committed, so a fresh checkout (e.g. the
    # daily GitHub Action) keeps the history and identity it cannot rebuild.
    previous = json.loads(OUT.read_text()) if OUT.exists() else {}

    # Evolution history from the champion's run dir, if present.
    history = previous.get("history", [])
    hist_file = RUNS_DIR / f"run_{fp}" / "history.json"
    if hist_file.exists():
        history = json.loads(hist_file.read_text())

    # On-chain identity proof.
    identity = previous.get("identity", {})
    id_file = RUNS_DIR / "identity.json"
    if id_file.exists():
        raw = json.loads(id_file.read_text())
        tx = raw.get("transactionHash") or raw.get("tx") or ""
        identity = {
            "agentId": raw.get("agentId"),
            "txHash": tx,
            "registry": "0x8004A818BFB912233c491871b3d84c89A494BD9e",
            "wallet": "0xdfB7b67a623B179a49C7Df70FB5b5B160E7803F4",
            "network": "BSC testnet",
            "gasless": True,
            "explorer": f"https://testnet.bscscan.com/tx/{tx}" if tx else "",
        }

    # Live CMC Fear & Greed (latest + recent series).
    fg = {"value": None, "classification": "", "series": []}
    fgi = signals.get("fgi")
    if fgi is not None and len(fgi):
        last = float(fgi.iloc[-1])
        fg["value"] = round(last)
        fg["classification"] = (
            "Extreme Fear" if last < 25 else "Fear" if last < 45 else
            "Neutral" if last < 55 else "Greed" if last < 75 else "Extreme Greed"
        )
        tail = fgi.tail(90)
        fg["series"] = [{"date": str(i.date()), "value": round(float(v))} for i, v in tail.items()]
    fg["source"] = "synthetic" if syn else "CoinMarketCap"

    equity_pts = _equity_points(result.equity)
    benchmark = {
        "outOfSample": _buy_and_hold(exam_data, spec.universe, start=split),
        "full": _buy_and_hold(exam_data, spec.universe),
        "equity": _basket_points(exam_data, spec.universe, [p["date"] for p in equity_pts]),
    }

    payload = {
        "champion": {
            "name": spec.name,
            "fingerprint": fp,
            "rationale": spec.rationale,
            "universe": spec.universe,
            "timeframe": spec.timeframe,
            "indicators": [i.__dict__ for i in spec.indicators],
            "entry": spec.entry,
            "exit": spec.exit,
            "risk": spec.risk.__dict__,
            "sizing": spec.sizing.__dict__,
        },
        "metrics": _metrics_dict(m),
        "equity": equity_pts,
        "benchmark": benchmark,
        "oos": {
            "splitDate": str(split.date()),
            "inSample": _metrics_dict(ho.in_sample.metrics),
            "outOfSample": _metrics_dict(ho.out_sample.metrics),
        },
        "history": history,
        "fearGreed": fg,
        "identity": identity,
        # --- New for Build with CMC Round 2 ---
        "regime": regime,
        "rwa": rwa,
        "todaySignal": today,
        "meta": {
            "dataSource": "synthetic" if syn else "CoinMarketCap daily quotes (live)",
            "universe": spec.universe,
            "bars": len(result.equity),
            "generations": len(history),
            "oosStart": str(split.date()),
            "provenance": provenance,
            "sponsors": {
                "cmc": "OHLCV + Fear & Greed + global metrics + RWA",
                "bnb": "ERC-8004 identity (gasless)",
                "twak": "HMAC auth + BSC asset resolution",
            },
        },
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2))
    MARKET_OUT.write_text(json.dumps(_market_file(data, signals, src), separators=(",", ":")))
    print(f"wrote {OUT}")
    print(f"wrote {MARKET_OUT} ({MARKET_OUT.stat().st_size // 1024} KB)")
    bo = benchmark["outOfSample"]
    if bo:
        print(f"  hold all : ret={bo['basketReturn']:+.1%} maxDD={bo['basketMaxDrawdown']:.1%} (held-out window)")
    print(f"  champion: {spec.name}")
    print(f"  full     : ret={m.total_return:+.1%} sharpe={m.sharpe:.2f} maxDD={m.max_drawdown:.1%} trades={m.num_trades}")
    om = ho.out_sample.metrics
    print(f"  OOS test : ret={om.total_return:+.1%} sharpe={om.sharpe:.2f} maxDD={om.max_drawdown:.1%} trades={om.num_trades} adher={om.rule_adherence:.0%} (held out after {split.date()})")
    print(f"  equity pts: {len(payload['equity'])} | history gens: {len(history)} | F&G: {fg['value']} ({fg['classification']})")
    print(f"  identity: agentId={identity.get('agentId')} tx={identity.get('txHash','')[:18]}...")


if __name__ == "__main__":
    main()
