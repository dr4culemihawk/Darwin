"""CMC chooses what to look at; the champion's rules decide whether to act.

New for Build with CMC Round 2.

Two halves, deliberately kept apart:

  * **Discovery is CMC's.** `/v1/cryptocurrency/listings/latest` ranks the live
    market by traded volume, so the candidate set is what people are actually
    trading right now rather than a hardcoded list.
  * **Judgement is the champion's.** Entry and exit are evaluated by
    `champion_signal` — the same rules that survived the held-out window — on
    each candidate's own history.

Nothing here is backtested, and it is not meant to be: listings, trending and
categories have no historical series on the API, so they can rank today's market
but cannot be validated over time. Keeping that line visible is the difference
between a screen and a claim. Nothing in this module feeds the GA.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pandas as pd

from .cmc.client import CMCClient, CMCError
from .config import settings
from .data_source import derive_market_signals, load_market_data, load_signals
from .regime import champion_signal
from .strategy.spec import StrategySpec

_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CHAMPION = _ROOT / "strategies" / "sample-champion.json"

# What the screen reports first: an actionable entry, then exits from something
# held, then nothing. Ties fall back to traded volume, which is how CMC ranked them.
_ACTION_RANK = {"enter": 0, "exit": 1, "flat": 2, "unknown": 3, "no_data": 4}

# Market-cap denominators, not opportunities. Ranking by volume puts USDT and USDC
# above every real asset, and "should I buy USDT" is not a question worth asking.
_STABLE_SYMBOLS = {
    "USDT", "USDC", "DAI", "FDUSD", "TUSD", "USDP", "BUSD", "USDD", "PYUSD",
    "GUSD", "FRAX", "LUSD", "USDE", "RLUSD", "USD1", "USDS", "SUSD", "USTC",
}
_STABLE_TAGS = {"stablecoin", "stablecoins", "fiat-stablecoin", "asset-backed-stablecoin"}


def _is_tradable(row: dict) -> bool:
    """False for stablecoins, which belong in the denominator, not the screen."""
    if str(row.get("symbol") or "").upper() in _STABLE_SYMBOLS:
        return False
    tags = {str(t).lower() for t in (row.get("tags") or [])}
    return not (tags & _STABLE_TAGS)


def _round(v: Any, digits: int) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    if f != f:  # NaN
        return None
    return round(f, digits)


def load_default_champion(path: str | Path | None = None) -> StrategySpec:
    """The locked champion spec, or a spec at `path`."""
    p = Path(path) if path else DEFAULT_CHAMPION
    if not p.exists():
        raise FileNotFoundError(f"no strategy spec at {p}")
    return StrategySpec.from_json(p.read_text(encoding="utf-8"))


def market_universe(limit: int = 25, sort: str = "volume_24h", force_synthetic: bool = False) -> list[dict]:
    """The candidates: CMC's live top-N, with the context a screener needs.

    Returns [] when CMC is unavailable — callers fall back to the spec's own
    universe so the tool always answers.
    """
    if force_synthetic or not settings.has_cmc:
        return []
    try:
        # Over-fetch: ranking by volume puts stablecoins on top, and they are
        # filtered out below, so more rows are needed than we intend to keep.
        rows = CMCClient().listings_latest(limit=max(limit * 4, 100), sort=sort)
    except CMCError:
        return []

    out: list[dict] = []
    for r in rows:
        if not _is_tradable(r):
            continue
        usd = ((r.get("quote") or {}).get("USD")) or {}
        symbol = r.get("symbol")
        if not symbol:
            continue
        out.append(
            {
                "symbol": symbol,
                # CMC lists duplicates across chains (several WBTC variants, for
                # example); the first row wins because CMC already sorted by size.
            }
        )
        out[-1].update(
            {
                "name": r.get("name"),
                "price": _round(usd.get("price"), 4),
                "change24h": _round(usd.get("percent_change_24h"), 2),
                "volume24h": _round(usd.get("volume_24h"), 0),
                "marketCap": _round(usd.get("market_cap"), 0),
            }
        )
        if len(out) >= limit:
            break
    return out


def screen(
    spec: StrategySpec | None = None,
    spec_path: str | Path | None = None,
    universe_size: int = 25,
    evaluate: int = 12,
    bars: int = 364,
    sort: str = "volume_24h",
    force_synthetic: bool = False,
) -> dict:
    """Run the champion's own rules across CMC's live top-volume coins.

    `universe_size` is how many candidates CMC returns; `evaluate` is how many of
    them get a full history fetch (one call each), which is the real cost knob.
    """
    spec = spec or load_default_champion(spec_path)
    live = not force_synthetic and settings.has_cmc

    universe = market_universe(limit=universe_size, sort=sort, force_synthetic=force_synthetic)
    if universe:
        symbols = [r["symbol"] for r in universe][: max(1, evaluate)]
    else:
        # Offline / no key: still answer, using the spec's own universe.
        symbols = list(spec.universe)[: max(1, evaluate)]
        universe = [
            {"symbol": s, "name": s, "price": None, "change24h": None, "volume24h": None, "marketCap": None}
            for s in symbols
        ]

    data = load_market_data(symbols, count=bars, force_synthetic=force_synthetic)
    signals = load_signals(count=bars, force_synthetic=force_synthetic)
    signals.update(derive_market_signals(data))

    signal = champion_signal(spec, data, signals, universe=symbols)

    context = {r["symbol"]: r for r in universe}
    actions: list[dict] = []
    for a in signal["actions"]:
        c = context.get(a["symbol"], {})
        # The graded readout a screener actually needs: how many of the champion's
        # buy rules each coin passed, not just a yes/no. "3 of 4" is informative;
        # "exit" on a coin nobody holds is not.
        passed = sum(1 for leaf in a["entry"] if leaf.get("result") is True)
        total = len(a["entry"])
        actions.append(
            {
                **a,
                "price": c.get("price"),
                "change24h": c.get("change24h"),
                "volume24h": c.get("volume24h"),
                "entryPassed": passed,
                "entryTotal": total,
                "qualifies": bool(total) and passed == total,
            }
        )
    actions.sort(
        key=lambda a: (_ACTION_RANK.get(a["action"], 9), -a["entryPassed"], -(a.get("volume24h") or 0))
    )

    firing = [a["symbol"] for a in actions if a["qualifies"]]
    if firing:
        summary = f"{len(firing)} of {len(actions)} clear every buy rule: {', '.join(firing)}"
    else:
        best = max(actions, key=lambda a: a["entryPassed"]) if actions else None
        summary = (
            f"none of {len(actions)} clear every buy rule; closest is {best['symbol']} "
            f"with {best['entryPassed']} of {best['entryTotal']}"
            if best and best["entryTotal"]
            else f"none of {len(actions)} clear every buy rule today"
        )

    return {
        "source": "CoinMarketCap" if live else "synthetic",
        "asOf": signal["asOf"],
        "champion": signal["champion"],
        "fingerprint": signal["fingerprint"],
        "sort": sort,
        "screened": len(universe),
        "evaluated": len(symbols),
        "actions": actions,
        "summary": summary,
    }


def trending(limit: int = 10, force_synthetic: bool = False) -> list[dict]:
    """CMC's crowd-attention list, flattened to the fields worth showing."""
    if force_synthetic or not settings.has_cmc:
        return []
    try:
        rows = CMCClient().trending_latest(limit=limit)
    except CMCError:
        return []
    out = []
    for r in rows:
        usd = ((r.get("quote") or {}).get("USD")) or {}
        out.append(
            {
                "symbol": r.get("symbol"),
                "name": r.get("name"),
                "price": _round(usd.get("price"), 4),
                "change24h": _round(usd.get("percent_change_24h"), 2),
            }
        )
    return out


def categories(limit: int = 30, force_synthetic: bool = False) -> list[dict]:
    """Narrative buckets, sorted by market cap.

    Reported with `lastUpdated` attached because some are years stale — see
    docs/CMC_API_FEEDBACK.md. Useful as composition, not as a live signal.
    """
    if force_synthetic or not settings.has_cmc:
        return []
    try:
        rows = CMCClient().categories(limit=limit)
    except CMCError:
        return []
    out = []
    for r in rows:
        out.append(
            {
                "name": r.get("title") or r.get("name"),
                "marketCap": _round(r.get("market_cap"), 0),
                "volume24h": _round(r.get("volume"), 0),
                "tokens": r.get("num_tokens"),
                "avgPriceChange": _round(r.get("avg_price_change"), 2),
                "marketCapChange": _round(r.get("market_cap_change"), 2),
                "volumeChange": _round(r.get("volume_change"), 2),
                "lastUpdated": str(r.get("last_updated") or ""),
            }
        )
    out.sort(key=lambda c: -(c["marketCap"] or 0))
    return out
