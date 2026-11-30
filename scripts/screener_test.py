"""Offline assertions for the CMC-driven screener.

Run:  python -m scripts.screener_test

Everything here runs on deterministic synthetic data with no keys, so the test
says nothing about market outcomes — only that the screen ranks, reports and
degrades the way it claims to.
"""

from __future__ import annotations

from darwin.screener import _is_tradable, categories, screen, trending

VALID = {"enter", "exit", "flat", "unknown", "no_data"}
RANK = {"enter": 0, "exit": 1, "flat": 2, "unknown": 3, "no_data": 4}


def test_stablecoin_filter() -> None:
    """Stablecoins are market-cap denominators, not candidates."""
    for sym in ("USDT", "usdc", "DAI", "FDUSD", "USDe"):
        assert not _is_tradable({"symbol": sym}), sym
    assert not _is_tradable({"symbol": "XYZ", "tags": ["stablecoin"]}), "tag-based filter"
    for sym in ("BTC", "ETH", "SOL", "ETC"):
        assert _is_tradable({"symbol": sym}), sym
    # A tag list that merely mentions stability must not exclude a real asset.
    assert _is_tradable({"symbol": "BTC", "tags": ["store-of-value"]}), "false positive"


def main() -> int:
    result = screen(force_synthetic=True, universe_size=6, evaluate=4, bars=300)

    for key in ("source", "asOf", "champion", "fingerprint", "actions", "screened", "evaluated", "summary"):
        assert key in result, f"missing key: {key}"

    actions = result["actions"]
    assert actions, "screener returned no actions"
    assert len(actions) == result["evaluated"], (len(actions), result["evaluated"])

    # Every action is one the dashboard and MCP schema know about.
    assert all(a["action"] in VALID for a in actions), [a["action"] for a in actions]

    # Ranking is actionable-first and monotonic: an entry never sorts below a flat.
    ranks = [RANK[a["action"]] for a in actions]
    assert ranks == sorted(ranks), ranks

    # Every evaluated symbol carries the rule breakdown the UI renders.
    for a in actions:
        assert "entry" in a and "exit" in a, a["symbol"]
        assert isinstance(a["entry"], list) and isinstance(a["exit"], list)
        # The graded readout must be internally consistent.
        assert a["entryPassed"] == sum(1 for leaf in a["entry"] if leaf.get("result") is True), a["symbol"]
        assert a["entryTotal"] == len(a["entry"]), a["symbol"]
        assert 0 <= a["entryPassed"] <= a["entryTotal"], a["symbol"]
        assert a["qualifies"] == (a["entryTotal"] > 0 and a["entryPassed"] == a["entryTotal"]), a["symbol"]

    # The screen is a judgement by the champion's own validated rules, not a new
    # strategy: it must report the champion it borrowed.
    assert result["champion"] and result["fingerprint"]

    # Offline, the source is labelled as such rather than passed off as live.
    assert result["source"] == "synthetic", result["source"]

    # The live-only endpoints degrade to empty lists rather than raising.
    assert categories(force_synthetic=True) == []
    assert trending(force_synthetic=True) == []

    print("OK: screener assertions passed.")
    print(f"    source={result['source']}  asOf={result['asOf']}  evaluated={result['evaluated']}")
    print(f"    {result['summary']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
