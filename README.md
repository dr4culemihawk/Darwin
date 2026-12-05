<div align="center">

# 🧬 Darwin

**Trading strategies that are bred, not prompted, and tested on months they never saw.**

[![Build with CMC](https://img.shields.io/badge/Build_with_CMC-Round_2-F0B90B?style=flat-square)](https://coinmarketcap.com/api/hackathon/)
[![Data: CoinMarketCap](https://img.shields.io/badge/data-CoinMarketCap_API-1652F0?style=flat-square)](https://coinmarketcap.com/api/)
[![On-chain identity](https://img.shields.io/badge/BNB-ERC--8004_agent_%231467-success?style=flat-square)](https://testnet.bscscan.com/tx/0x8f3c609817ab889d7160d3b4583e4d757bae873456b885d219cf3163ed8fdc7a)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

[**Live dashboard**](https://darwin-green.vercel.app) · [Champion strategy](strategies/sample-champion.json) · [API evidence](docs/api-evidence/README.md) · [CMC API feedback](docs/CMC_API_FEEDBACK.md)

</div>

---

## In one minute

Most "AI trading" tools ask a language model for one strategy and show you a backtest of it.
Darwin treats strategies like a population:

1. **Breed.** Claude writes candidate strategies as plain JSON rules. A genetic algorithm
   mutates and crosses them over generations.
2. **Score.** Every candidate runs through a deterministic backtester on CoinMarketCap daily
   data, with fees, slippage and its own risk rules enforced.
3. **Exam.** The winner is locked, then tested on a held-out window it never saw, and
   compared with simply holding the same coins.
4. **Keep score.** Every day, a GitHub Action records what the champion says on the latest
   close. The record is append-only, so it cannot be backfilled.

On the dashboard, anyone can **type their own idea in plain words** and watch Darwin breed and
test it in the browser.

## The result

The locked champion ([`strategies/sample-champion.json`](strategies/sample-champion.json),
fingerprint `10966ca20775`) is a dual moving-average trend follower with a 100-day trend
filter, an RSI floor and MACD confirmation, trading 8 major coins.

Tested on 12 months of CoinMarketCap daily data (364 days to 2026-12-05):

| | Darwin | Holding all 8 coins | Holding BTC |
| --- | ---: | ---: | ---: |
| **Held-out months** (7 Jun → 5 Dec 2026) | **+0.4%** | −20.6% | −25.4% |
| Worst fall, held-out | **−0.2%** | −49.8% | |
| **Whole year** | **+0.4%** | −57.3% | −49.1% |
| Trades / time in the market | 4 / 0.8% | | |
| Risk rules followed | 100% | | |

**What this means, honestly:** Darwin did not find a way to profit from a falling market. It
mostly stayed out of one. Its entry rules require every signal to agree, and through a year
in which the basket lost more than half its value, they agreed only four times. This is a
capital-preservation result, not a return story. The live track record exists to show whether
that discipline holds going forward.

<details>
<summary>Two results we chose not to headline</summary>

- **An earlier +13.1% figure.** An earlier run reported +13.1% (Sharpe 1.58) over about 24
  months of OHLCV data from `/v2/cryptocurrency/ohlcv/historical`. The Startup plan no longer
  serves that endpoint (error 1006), and `quotes/historical` is capped at 12 months, so no
  one can reproduce the figure today. It stays in our run history, not on this page.
- **A rejected re-evolution.** Re-evolving on fresh data with all six signals raised the
  training fitness from 0.110 to 0.613. The best candidate made +5.3% on validation, then
  lost 2.3% on the held-out test. We kept the existing champion. A pipeline that swaps its
  champion whenever training improves is the overfitting this project is built to avoid.

</details>

---

## New for Build with CMC Round 2

Darwin started as a BNB Hack 2026 (Track 2) entry. The Round 2 rules allow an existing project
if the CoinMarketCap integration is new and clearly identified. Everything below was added for
Round 2, and is marked `NEW` in the code.

**Using the API in new ways**

| Feature | CMC endpoints | Code |
| --- | --- | --- |
| **Regime signals** that any strategy can trade on: BTC dominance, its 30-day trend, and crypto vs tokenized gold | `/v1/global-metrics/quotes/latest`, `…/historical`, `/v5/real-world-assets/quotes/historical` | `darwin/regime.py`, `darwin/strategy/spec.py` |
| **Regime radar**: dominance, market caps, CMC100 and gold, combined into a plain-language label, with the source endpoint shown on every row | global metrics, `/v3/index/cmc100-latest`, RWA quotes | `darwin/regime.py` |
| **Tokenized-gold panel**: issuer market shares (XAUt, PAXG, …) and an RWA volume leaderboard | `/v5/real-world-assets/quotes/latest`, `…/assets/list`, `…/issuers/list` | `darwin/regime.py` |
| **Today's signal**: the champion's own rules evaluated on the latest close, showing every condition and its value | quotes, Fear & Greed, global metrics | `darwin/regime.py:champion_signal` |
| **Market screener**: CMC's top-volume coins, scored against the champion's buy rules | `/v1/cryptocurrency/listings/latest` | `darwin/screener.py` |
| **Four new MCP tools**: `market_regime`, `rwa_snapshot`, `todays_signal`, `market_screener` | | `darwin/mcp_server.py`, `skill/` |

**Making it usable and verifiable**

| Feature | Code |
| --- | --- |
| **Try your own idea**: describe a strategy in plain words. Claude writes the rules, then a TypeScript port of the backtester breeds and tests them in the browser (60% training, 20% to pick a winner, 20% as the exam). | `web/app/api/idea/`, `web/lib/engine/`, `web/components/IdeaLab.tsx` |
| **Compared with holding**: every result sits next to equal-weight buy-and-hold of the same coins over the same months. | `scripts/export_dashboard.py` |
| **Live track record**: a daily GitHub Action appends the champion's call to a hash-chained ledger, and the dashboard scores each call against the next close. | `.github/workflows/daily-record.yml`, `scripts/update_ledger.py` |
| **Parity test**: proves the browser backtester matches the Python one to within 2 × 10⁻¹⁵ on every metric. | `tests/parity/` |
| **Freshness guard**: price data more than 3 days old is rejected, so it is never shown as today's market. | `darwin/data_source.py` |
| **Evidence and feedback**: 9 captured API responses, and a written report on the API quirks we hit. | `docs/api-evidence/`, `docs/CMC_API_FEEDBACK.md` |

---

## How it works

```
 CoinMarketCap API                         Darwin
 ─────────────────          ┌───────────────────────────────────────────┐
 daily quotes     ─┐        │  population of strategy specs (JSON)      │
 Fear & Greed      │        │        │                                  │
 global metrics    ├──────► │        ▼                                  │
 RWA / tokenized   │        │  deterministic backtest ──► fitness       │
 gold, CMC100     ─┘        │        ▲                       │          │
                            │        └── mutate / crossover ◄┘ (Claude) │
                            │                    │                      │
                            │             locked champion               │
                            └────────────────────┼──────────────────────┘
                                                 ▼
          held-out exam · buy-and-hold benchmark · daily track record
          dashboard · MCP skill · today's signal · on-chain identity
```

- **Evolution, not one prompt.** The deterministic mutation and crossover operators are free
  and reproducible. Claude adds variety and makes targeted changes to the current best
  strategy. *(`darwin/evolve/`)*
- **No look-ahead.** Signals use the close of day *t−1*, orders fill at the open of day *t*,
  and stops and take-profits check day *t*'s high and low (never on the entry day). Every trade
  pays a 0.25% fee plus 0.1% slippage. *(`darwin/strategy/backtest.py`)*
- **A real exam.** The held-out window warms up its indicators on earlier days but counts
  only trades from its own start, so no information leaks across the split.
  *(`darwin/validation.py`)*
- **Fitness that rewards discipline.** The score blends Sortino and Sharpe, and penalises
  drawdown, high turnover and too few trades. Following the risk rules is squared in the score,
  so a strategy that breaks its own rules scores near zero. *(`fitness_score`)*

### The strategy format

A strategy is readable, executable JSON. The backtester defines exactly what it means.

```json
{
  "name": "MACD + RSI + Fear&Greed",
  "universe": ["BTC", "ETH", "BNB"],
  "timeframe": "1d",
  "indicators": [
    {"id": "macd", "type": "MACD", "fast": 12, "slow": 26, "signal": 9},
    {"id": "rsi",  "type": "RSI",  "period": 14}
  ],
  "entry": {"all": [
    {"left": "macd",    "op": "cross_above", "right": "macd_sig"},
    {"left": "breadth", "op": ">", "right": 50},
    {"left": "fgi",     "op": ">", "right": 30},
    {"left": "gold_rs", "op": ">", "right": 0}
  ]},
  "exit": {"any": [{"left": "fgi", "op": ">", "right": 82}]},
  "risk": {"stop_loss_pct": 0.07, "take_profit_pct": 0.22, "max_drawdown_pct": 0.30, "trailing_stop_pct": 0.10},
  "sizing": {"type": "equal_weight"}
}
```

Signals any rule can use:

| Signal | Meaning | |
| --- | --- | --- |
| `fgi` | CoinMarketCap Fear & Greed Index (0–100) | |
| `mom`, `breadth` | Cross-coin momentum; share of coins above their 50-day trend | |
| `btc_dom` | BTC share of total crypto market cap (%) | Round 2 |
| `dom_trend` | 30-day change in BTC dominance (percentage points) | Round 2 |
| `gold_rs` | 30-day crypto market-cap return minus tokenized-gold return (%) | Round 2 |

The backtester and the live dashboard read all three Round 2 signals from one function
(`darwin/regime.py:regime_series`), so the training data and the displayed data cannot disagree.

---

## Quickstart

```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # add keys (optional, see below)

python -m darwin.cli evolve --universe BTC,ETH,BNB,SOL --generations 8   # breed a champion
python -m darwin.cli backtest --spec strategies/sample-champion.json     # test any strategy
python -m darwin.cli regime --rwa                                        # regime radar + today's signal
python -m darwin.cli execute --spec strategies/sample-champion.json      # dry-run a rule-gated swap
```

Dashboard:

```bash
python -m scripts.export_dashboard        # refresh data from CoinMarketCap (needs CMC_PRO_API_KEY)
cd web && npm install && npm run dev      # http://localhost:3000
```

### Keys

Every key is optional for the engine: without keys it runs on deterministic practice data. The
dashboard export refuses to run without a CMC key, so practice data never reaches the live site.
**Keep keys in `.env` (already in `.gitignore`) and never commit them.**

| Key | Enables |
| --- | --- |
| `CMC_PRO_API_KEY` | Live CoinMarketCap data; required for the dashboard export and the daily record |
| `ANTHROPIC_API_KEY` (optional `DARWIN_MODEL`, `ANTHROPIC_BASE_URL`) | Claude as the strategy writer and mutation operator; "Try your own idea" |
| `BSC_PRIVATE_KEY` | Registering the on-chain identity (use a testnet key) |
| `TWAK_ACCESS_ID`, `TWAK_HMAC_SECRET` | Trust Wallet gateway routes |

The daily record runs as a GitHub Action and needs `CMC_PRO_API_KEY` set as a repository secret.

---

## Use it from any agent (MCP)

Darwin is packaged as a CoinMarketCap skill that any MCP client can call, such as Claude
Desktop, Cursor or the CMC Agent Hub.

```bash
pip install "mcp>=1.2.0"
python -m darwin.mcp_server
```

| Tool | What it does |
| --- | --- |
| `evolve_strategy` | Breed a champion, with training, validation and held-out test scores |
| `backtest_spec` | Backtest any strategy, with fees and slippage |
| `spec_schema` | Return the strategy format guide |
| `market_regime` | Regime radar with a plain-language risk label *(Round 2)* |
| `rwa_snapshot` | Tokenized gold: totals, issuer shares, RWA volume leaders *(Round 2)* |
| `todays_signal` | Enter, exit or stay flat per coin, with the full rule breakdown *(Round 2)* |
| `market_screener` | CMC's top-volume coins, scored against a strategy's buy rules *(Round 2)* |

The package is in `skill/`: `SKILL.md`, the manifest `skill.json`, and `mcp_config.json`,
which connects both Darwin and the CMC Data MCP.

---

## Sponsor integrations

**CoinMarketCap.** The core data source, with 14 endpoints: historical quotes, Fear & Greed
(latest and historical), global metrics (latest and historical), CMC100, real-world assets
(latest and historical quotes, assets, issuers), listings, trending, categories and key info. See the endpoint-to-code map in
[`docs/CMC_INTEGRATION.md`](docs/CMC_INTEGRATION.md), 9 captured responses in
[`docs/api-evidence/`](docs/api-evidence/README.md), and our
[API feedback](docs/CMC_API_FEEDBACK.md).

**BNB Chain.** `darwin/identity/bnb.py` registers an ERC-8004 agent identity on BSC testnet
using the official `bnbagent` SDK: agent `#1467`, registry
`0x8004A818BFB912233c491871b3d84c89A494BD9e`
([transaction](https://testnet.bscscan.com/tx/0x8f3c609817ab889d7160d3b4583e4d757bae873456b885d219cf3163ed8fdc7a)).

**Trust Wallet Agent Kit.** `darwin/execute/twak_gateway.py` is an HMAC-signed client for the
TWAK gateway that resolves BSC assets live and requests PancakeSwap routes. On the free portal
plan, route computation returns a server error, so `execute` shows a dry-run plan.

---

## What's real and what isn't

| | Status |
| --- | --- |
| Evolution, backtester, fitness, held-out split | Real, deterministic, reproducible |
| Numbers in this README and on the dashboard | Live CoinMarketCap daily data (12-month window) |
| Regime radar, today's signal, gold panel, screener | Live API, with the source endpoint shown |
| Daily track record | Live since 2026-12-05, append-only |
| Browser backtester ("Try your own idea") | Matches the Python engine, checked by `tests/parity` |
| On-chain identity | Real BSC testnet transaction |
| MCP skill (7 tools) | Callable |
| Re-evolved Round 2 candidate | Rejected: lost 2.3% on the held-out test |
| Trust Wallet swap execution | Dry run only: route computation is blocked on the free plan |

Nothing here is financial advice.

---

## Project layout

```
darwin/            Python engine
  strategy/        strategy format, indicators, backtester, metrics
  evolve/          seeds, mutation and crossover operators, Claude operators, GA engine
  cmc/             CoinMarketCap client
  regime.py        regime signals, radar, today's signal, gold snapshot
  screener.py      market screener
  validation.py    train / validation / test and held-out splits
  data_source.py   data sources and freshness guard
  mcp_server.py    the 7-tool MCP skill
  identity/        BNB on-chain identity
  execute/         Trust Wallet gateway client
web/               Next.js dashboard (deployed on Vercel)
  lib/engine/      TypeScript port of the backtester and GA
scripts/           dashboard export, daily ledger, evidence capture, tests
tests/parity/      Python vs browser backtester check
skill/             CMC skill package
strategies/        the locked champion and its report
docs/              integration map, API feedback, captured API responses
```

## Tests

```bash
python -m scripts.smoke_test      # core engine on practice data
python -m scripts.evolve_test     # the GA converges to a usable champion
python -m scripts.oos_test        # the held-out split is sound and look-ahead free
python -m scripts.regime_test     # regime math, labels, today's signal, freshness guard
python -m scripts.screener_test   # market screener
# Browser vs Python backtester: see tests/parity/README.md
```

---

<div align="center">

Built for **Build with CMC: API Hackathon, Round 2** · extends the BNB Hack 2026 Track 2 entry · MIT licensed

</div>
