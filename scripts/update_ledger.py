"""Append today's champion call to the public track record.

Run daily (the GitHub Action does this at 00:30 UTC) after export_dashboard:

    python -m scripts.update_ledger

Each entry stores what the locked champion's rules said on the latest CMC close,
per coin, with that close price. Entries are only ever appended, and each one
carries the SHA-256 of the entry before it, so rewriting history breaks the
chain. Git commit times give an independent timestamp for every call.

The dashboard scores each call against the NEXT entry's close: a "buy" earns the
coin's move, a "stay out" avoids it. Nothing here is backfilled — the record
starts on the day this script first ran.
"""
from __future__ import annotations

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from darwin.config import settings
from darwin.data_source import derive_market_signals, load_market_data, load_signals
from darwin.regime import champion_signal
from darwin.strategy.spec import StrategySpec

ROOT = Path(__file__).resolve().parent.parent
LEDGER = ROOT / "web" / "public" / "data" / "ledger.json"
CHAMPION = ROOT / "strategies" / "sample-champion.json"


def entry_hash(entry: dict) -> str:
    """Hash of an entry's content (everything except its own hash)."""
    body = {k: v for k, v in entry.items() if k != "hash"}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def main() -> None:
    if not settings.has_cmc:
        sys.exit("CMC_PRO_API_KEY is not set. The track record only records real CoinMarketCap closes.")

    spec = StrategySpec.from_json(CHAMPION.read_text())
    spec.validate()
    data = load_market_data(spec.universe, count=364, source="cmc_quotes")
    signals = load_signals(count=364)
    signals.update(derive_market_signals(data))
    sig = champion_signal(spec, data, signals)

    ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {
        "champion": spec.fingerprint(),
        "startedAt": None,
        "entries": [],
    }
    entries = ledger["entries"]
    as_of = sig.get("asOf")
    if not as_of:
        sys.exit("No as-of date in the champion signal; nothing recorded.")
    if entries and entries[-1]["asOf"] >= as_of:
        print(f"ledger already has the {as_of} close; nothing to add.")
        return

    entry = {
        "asOf": as_of,
        "recordedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "champion": spec.fingerprint(),
        "calls": [
            {"symbol": a["symbol"], "action": a["action"], "close": a.get("lastClose")}
            for a in sig["actions"]
        ],
        "prev": entries[-1]["hash"] if entries else None,
    }
    entry["hash"] = entry_hash(entry)
    entries.append(entry)
    ledger["startedAt"] = ledger["startedAt"] or as_of
    LEDGER.write_text(json.dumps(ledger, indent=2))
    buys = [c["symbol"] for c in entry["calls"] if c["action"] == "enter"]
    print(f"recorded {as_of}: {'buy ' + ', '.join(buys) if buys else 'no buys'} ({len(entries)} entries)")


if __name__ == "__main__":
    main()
