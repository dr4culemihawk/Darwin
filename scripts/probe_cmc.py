"""Probe which CMC Pro endpoints the current key can reach.

A developer tool, kept in the repo so the tier's real surface is documented rather
than guessed: the plan matrix and the actual behaviour disagreed more than once
(see docs/CMC_API_FEEDBACK.md). Costs one credit per endpoint probed.

Run:  python -m scripts.probe_cmc
"""

from __future__ import annotations

import argparse
import json

from darwin.cmc.client import BASE_URL, CMCClient

# (path, params) — deliberately cheap: small limits, latest-only endpoints.
PROBES: list[tuple[str, dict]] = [
    ("/v1/cryptocurrency/listings/latest", {"limit": 5, "sort": "market_cap"}),
    ("/v1/cryptocurrency/categories", {"limit": 8}),
    ("/v1/cryptocurrency/price-performance-stats/latest", {"limit": 5}),
    ("/v1/cryptocurrency/market-pairs/latest", {"symbol": "BTC", "limit": 3}),
    ("/v1/cryptocurrency/trending/latest", {"limit": 5}),
    ("/v4/derivatives/market/latest", {"limit": 5}),
    ("/v1/exchange/listings/latest", {"limit": 5}),
]


def _shape(data: object) -> str:
    if isinstance(data, dict):
        return "{" + ", ".join(list(data)[:8]) + "}"
    if isinstance(data, list):
        first = data[0] if data else {}
        keys = ", ".join(list(first)[:10]) if isinstance(first, dict) else type(first).__name__
        return f"list[{len(data)}] of {{{keys}}}"
    return type(data).__name__


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Probe CMC Pro endpoint access.")
    parser.add_argument(
        "--json",
        action="store_true",
        help="also dump the first record of each successful endpoint (to read field shapes)",
    )
    args = parser.parse_args(argv)

    client = CMCClient()
    print(f"probing {len(PROBES)} endpoints against {BASE_URL}\n")
    for path, params in PROBES:
        try:
            resp = client.session.get(f"{BASE_URL}{path}", params=params, timeout=20)
            payload = resp.json()
        except Exception as exc:  # noqa: BLE001 - diagnostic tool, show everything
            print(f"ERR  {path}\n     {type(exc).__name__}: {exc}\n")
            continue

        status = payload.get("status") or {}
        code = status.get("error_code")
        ok = resp.status_code == 200 and str(code) in ("0", "None")
        flag = "OK  " if ok else "ERR "
        print(f"{flag} {path}")
        print(f"     http={resp.status_code} error_code={code} msg={status.get('error_message')!r}")
        if ok:
            data = payload.get("data")
            print(f"     data={_shape(data)}")
            if args.json and isinstance(data, list) and data:
                print("     first record:")
                print("     " + json.dumps(data[0], indent=2, default=str).replace("\n", "\n     "))
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
