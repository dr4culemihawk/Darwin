"""Darwin as an MCP server — the CoinMarketCap *Skill* surface.

This is what makes Darwin a first-class CMC Skill rather than a CLI: any
MCP-compatible client (Claude Desktop, Cursor, the CMC Agent Hub's `find_skill`
router) can call these tools and get an agent-ready, **backtestable** strategy
spec with out-of-sample metrics — exactly the Track 2 deliverable.

It pairs with the CMC Data MCP: Darwin consumes CoinMarketCap OHLCV + Fear & Greed
(plus its own derived market regime signals) and emits a validated StrategySpec.

Run:  python -m darwin.mcp_server          # stdio transport

Requires the optional `skill` extra:  pip install "mcp>=1.2.0"
"""
from __future__ import annotations

from mcp.server.fastmcp import FastMCP

from .config import settings
from .data_source import derive_market_signals, load_market_data, load_signals
from .evolve.engine import EvolutionConfig, Evolver
from .evolve.generate import StrategyGenerator, market_context
from .regime import champion_signal, regime_snapshot
from .regime import rwa_snapshot as _rwa_snapshot
from .strategy.backtest import run_backtest
from .strategy.spec import SPEC_GUIDE, StrategySpec
from .validation import DEFAULT_SPLITS, evaluate_oos, select_by_validation, train_split

mcp = FastMCP("darwin")


def _metrics(m) -> dict:
    return {k: (round(v, 4) if isinstance(v, float) else v) for k, v in m.as_dict().items()}


@mcp.tool()
def evolve_strategy(
    universe: str = "BTC,ETH,BNB,SOL",
    generations: int = 6,
    bars: int = 400,
    use_llm: bool = False,
    synthetic: bool = False,
) -> dict:
    """Evolve a backtestable trading-strategy spec from CoinMarketCap market data.

    Darwin evolves a population on a TRAIN window, selects the champion on a
    VALIDATION window, and reports performance on a held-out TEST window — so the
    result is robust, not curve-fit. Returns the champion StrategySpec plus
    in-sample (train) vs out-of-sample (validation/test) metrics.

    Args:
        universe: comma-separated CMC symbols, e.g. "BTC,ETH,BNB,SOL".
        generations: GA generations to run.
        bars: history length (daily bars).
        use_llm: if true, use Claude as the generation/mutation operator.
        synthetic: force deterministic offline data (no API calls).
    """
    uni = [s.strip().upper() for s in universe.split(",") if s.strip()]
    syn = synthetic or not settings.has_cmc
    data = load_market_data(uni, count=bars, force_synthetic=syn)
    signals = load_signals(count=bars, force_synthetic=syn)
    signals.update(derive_market_signals(data))

    gen = StrategyGenerator() if use_llm else None
    ctx = market_context(data, None)
    tr_d, tr_s, _, _ = train_split(data, signals, DEFAULT_SPLITS)
    ev = Evolver(
        tr_d, signals=tr_s, generator=gen,
        config=EvolutionConfig(generations=generations, pop_size=16),
    )
    res = ev.evolve(uni, context=ctx)
    cands = [r.spec for r in res.hall_of_fame] or [res.champion.spec]
    champ, _ = select_by_validation(cands, data, signals, DEFAULT_SPLITS)
    oos = evaluate_oos(champ, data, signals, DEFAULT_SPLITS)
    return {
        "champion": champ.to_dict(),
        "metrics": {
            "train": _metrics(oos.train.metrics),
            "validation": _metrics(oos.validation.metrics),
            "test": _metrics(oos.test.metrics),
        },
        "split_dates": [str(d.date()) for d in oos.split_dates],
        "note": "test metrics are out-of-sample (held out from selection).",
    }


@mcp.tool()
def backtest_spec(spec_json: str, bars: int = 400, synthetic: bool = False) -> dict:
    """Backtest a StrategySpec (JSON string) on CoinMarketCap data; return metrics.

    Deterministic, lookahead-free, with PancakeSwap-realistic fees + slippage.
    """
    spec = StrategySpec.from_json(spec_json)
    spec.validate()
    syn = synthetic or not settings.has_cmc
    data = load_market_data(spec.universe, count=bars, timeframe=spec.timeframe, force_synthetic=syn)
    signals = load_signals(count=bars, timeframe=spec.timeframe, force_synthetic=syn)
    signals.update(derive_market_signals(data))
    r = run_backtest(spec, data, signals=signals)
    return {"summary": r.summary(), "metrics": _metrics(r.metrics)}


@mcp.tool()
def spec_schema() -> str:
    """Return the Darwin StrategySpec DSL guide — the exact JSON shape a valid,
    backtestable strategy must follow (indicators, signals, conditions, risk)."""
    return SPEC_GUIDE


@mcp.tool()
def market_regime(synthetic: bool = False) -> dict:
    """Cross-market regime radar built from CoinMarketCap global metrics + RWA.

    NEW for Round 2. Returns BTC dominance and its 30-day trend, ETH dominance,
    total/altcoin market cap, the CMC100 index, and tokenized gold as the safe
    haven — with a plain-language regime label (risk-on / risk-off / neutral) and
    the endpoint each number came from. These are the same series strategies can
    gate on as spec signals: btc_dom, dom_trend, gold_rs.
    """
    return regime_snapshot(force_synthetic=synthetic)


@mcp.tool()
def rwa_snapshot(symbol: str = "GOLD", synthetic: bool = False) -> dict:
    """Tokenized real-world-asset snapshot from CoinMarketCap's RWA endpoints.

    NEW for Round 2. Defaults to GOLD: aggregate tokenized price/cap/volume plus
    the per-issuer breakdown (XAUt, PAXG, ...) with market-cap share, and the RWA
    leaderboard by 24h tokenized volume. Use it to answer "is capital hiding in
    tokenized gold, and who issues it?"
    """
    return _rwa_snapshot(symbol=symbol, force_synthetic=synthetic)


@mcp.tool()
def todays_signal(spec_json: str, synthetic: bool = False) -> dict:
    """What a Darwin strategy says to do at the next open, right now.

    NEW for Round 2. Evaluates the spec's own entry/exit condition tree on the
    latest closed bar (exactly as the backtester would) and returns a per-symbol
    action — enter / exit / flat — with every leaf condition's operands and
    truth value, so the answer is auditable rather than a black box.
    """
    spec = StrategySpec.from_json(spec_json)
    spec.validate()
    syn = synthetic or not settings.has_cmc
    data = load_market_data(spec.universe, count=400, timeframe=spec.timeframe, force_synthetic=syn)
    signals = load_signals(count=400, timeframe=spec.timeframe, force_synthetic=syn)
    signals.update(derive_market_signals(data))
    return champion_signal(spec, data, signals)


@mcp.tool()
def market_screener(
    spec_json: str = "",
    universe_size: int = 25,
    evaluate: int = 12,
    sort: str = "volume_24h",
    synthetic: bool = False,
) -> dict:
    """Run a Darwin strategy's own buy rules across CMC's live top-volume coins.

    NEW for Round 2. CMC's `/v1/cryptocurrency/listings/latest` chooses the
    candidates — ranked by traded volume, stablecoins filtered out — and the
    strategy's own entry rules grade each coin on its own history. The result is
    graded (`entryPassed` of `entryTotal`) rather than a black-box yes/no, so a
    caller can see how close each coin came.

    Pass `spec_json` to screen with a specific strategy; omit it to use the locked
    champion. Nothing here is backtested: the listings endpoint has no historical
    series, so this ranks today's market and makes no claim about tomorrow.
    """
    from .screener import screen

    spec = StrategySpec.from_json(spec_json) if spec_json.strip() else None
    if spec is not None:
        spec.validate()
    return screen(
        spec=spec,
        universe_size=universe_size,
        evaluate=evaluate,
        sort=sort,
        force_synthetic=synthetic or not settings.has_cmc,
    )


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
