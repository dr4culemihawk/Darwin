# Submission: Build with CMC, Round 2

Darwin extends the BNB Hack 2026 Track 2 entry and is submitted to **Build with CMC: API
Hackathon, Round 2** (DoraHacks, submissions close **Wed 9 Dec 2026, 23:59 UTC**).

**Track: Markets and Trading Tools.** Darwin breeds trading strategies from CoinMarketCap data,
tests them on months they never saw, compares them with simply holding the coins, and keeps a
public daily track record.

## Rule compliance: what is new in Round 2

Round 2 counts a pre-existing project only if the CoinMarketCap integration is new and clearly
identified. Every Round 2 addition is listed in the README
([New for Build with CMC Round 2](../README.md#new-for-build-with-cmc-round-2)) and marked `NEW`
in the code.

| Round 2 addition | Where |
| --- | --- |
| Global metrics endpoints → `btc_dom` and `dom_trend` strategy signals | `darwin/cmc/client.py`, `darwin/regime.py:regime_series` |
| Real-world assets endpoints → `gold_rs` signal and the tokenized-gold panel | `darwin/regime.py`, `web/components/TokenizedGold.tsx` |
| CMC100, global metrics and gold combined into a regime radar | `darwin/regime.py`, `web/components/MarketToday.tsx` |
| Today's signal: the champion's own rules on the latest close | `darwin/regime.py:champion_signal`, `web/components/TodaySignal.tsx` |
| Market screener on CMC listings | `darwin/screener.py` |
| 4 new MCP tools: `market_regime`, `rwa_snapshot`, `todays_signal`, `market_screener` | `darwin/mcp_server.py`, `skill/` |
| Try your own idea: plain words → Claude writes rules → bred and tested in the browser | `web/app/api/idea/`, `web/lib/engine/`, `web/components/IdeaLab.tsx` |
| Every result compared with buy-and-hold of the same coins | `scripts/export_dashboard.py`, `web/components/Verdict.tsx` |
| Daily track record: append-only, hash-chained, written by a GitHub Action | `.github/workflows/daily-record.yml`, `scripts/update_ledger.py`, `web/components/TrackRecord.tsx` |
| Parity test: browser backtester = Python backtester (to 2 × 10⁻¹⁵) | `tests/parity/` |
| Freshness guard: stale price data rejected | `darwin/data_source.py` |
| API evidence (9 captured responses) and feedback report | `docs/api-evidence/`, `docs/CMC_API_FEEDBACK.md` |

## Requirements checklist

- [x] **Public repo**: this repository
- [x] **CMC API use, with endpoints named**: 14 endpoints, listed in the README and on the dashboard
- [x] **API evidence**: `docs/api-evidence/` (9 captured responses)
- [x] **Feedback note**: `docs/CMC_API_FEEDBACK.md` (6 concrete, reproducible issues)
- [x] **Live demo link**: https://darwin-green.vercel.app
- [x] **One track**: Markets and Trading Tools
- [x] **No keys in the repo**: keys live in `.env` (git-ignored), GitHub secrets and Vercel settings
- [ ] **Demo video**: script in [`DEMO.md`](../DEMO.md)
- [ ] **DoraHacks BUIDL page**: repo, video, live link, track, the blurb below
- [ ] **X post with #BuildwithCMC**: links to the BUIDL page, the video and the repo

## DoraHacks blurb (draft, edit freely)

> **Darwin: trading strategies that are bred, not prompted, and tested on months they never saw.**
>
> Most AI trading tools ask a model for one strategy and show you a flattering backtest.
> Darwin breeds a population. Claude writes candidate strategies as plain JSON rules, a
> deterministic, look-ahead-free backtester scores each one on CoinMarketCap daily data (with
> fees, slippage and its own risk rules enforced), and a genetic algorithm evolves the
> survivors. The winner is locked, then tested on months it never saw.
>
> **The result, on 12 months of CMC data:** on the held-out months, Darwin made **+0.4%** with
> a worst fall of 0.2%. Holding the same 8 coins lost **20.6%** (worst fall 49.8%), and
> holding Bitcoin lost 25.4%. We say plainly how it won: by staying out of the market, because
> its rules require every signal to agree, and through this crash they rarely did.
>
> **New in Round 2:**
> - **Try your own idea.** Type a strategy in plain words. Claude turns it into rules, and Darwin
>   breeds and tests it in your browser, next to simply holding the coins. The browser engine
>   is checked against the Python one to 15 decimal places.
> - **A live track record.** Every day a GitHub Action records the champion's call on the latest
>   CMC close in an append-only, hash-chained ledger. No backfilling, ever.
> - **CMC's newer data as real trading signals:** global metrics (BTC dominance and its trend),
>   real-world assets (crypto vs tokenized gold) and the CMC100, in a regime radar and in the
>   strategy rules themselves.
> - **A 7-tool MCP skill**, so any agent can evolve, backtest, read the regime or ask
>   "what does the strategy say today?".
>
> We also publish what didn't work: our Round 2 re-evolution produced a candidate that lost
> 2.3% on the held-out window, so we kept the old champion. And we wrote up six API issues we
> hit, with workarounds, in our feedback report.
>
> Live: https://darwin-green.vercel.app · Code: https://github.com/dr4culemihawk/Darwin
