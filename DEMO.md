# Darwin demo

**Live:** https://darwin-green.vercel.app
**Video walkthrough:** linked on our DoraHacks BUIDL page

You can see everything below in about five minutes on the live site, with no install and no
keys. To run it yourself, see [Run it locally](#run-it-locally).

---

## A five-minute tour of the live site

### 1. Watch a strategy evolve
At the top of the page, the animation replays the real evolution run: each generation's
candidates, and the best one climbing until a champion is locked.

### 2. See how it did on months it never saw
**Section:** *How it held up on months it never saw*

| Held-out months (7 Jun → 5 Dec 2026) | Return | Worst fall |
| --- | ---: | ---: |
| Darwin | **+0.4%** | **−0.2%** |
| Holding the same 8 coins | −20.6% | −49.8% |
| Holding BTC | −25.4% | |

On the chart, the line turns green where the held-out months begin, and the dashed line shows
what holding the coins would have done. Hover over the chart, or use the arrow keys, to read any day.

Darwin made 4 trades and was in the market 1.6% of the time. It won by staying out of a
falling market: its entry rules require every signal to agree, and they rarely did.

### 3. Check the live track record
**Section:** *Its live track record*

Every day at 00:30 UTC, a GitHub Action records the champion's call on the latest
CoinMarketCap close. Entries are only ever appended, each one carries the hash of the one
before, and the
[commit history](https://github.com/dr4culemihawk/Darwin/commits/main/web/public/data/ledger.json)
timestamps every call. The record started on 5 Dec 2026.

### 4. Read today's market
**Section:** *The market it's trading in today*

BTC dominance and its 30-day trend, the CMC100, tokenized gold and Fear & Greed, combined into
a plain-language label. Below it, the champion's own rules are checked against the latest
close for each coin, with every condition and its value shown.

### 5. Try your own idea
**Section:** *Try your own idea*

Type a strategy in plain English, or pick an example, then click **Evolve my idea**. Three
things happen:

1. Claude turns the idea into rules, shown in plain words.
2. Darwin breeds it for six generations in your browser, on the first 60% of the year, and
   picks the version that holds up best on the next 20%.
3. The pick is tested on the last 20%, next to your original idea and to holding the coins.

The browser engine gives the same results as the Python backtester, to 15 decimal places
(see [`tests/parity`](tests/parity/README.md)).

### 6. Check the evidence
**Section:** *Check it yourself*

All 14 CoinMarketCap endpoints Darwin uses, with links to the
[captured API responses](docs/api-evidence/README.md), our
[API feedback](docs/CMC_API_FEEDBACK.md), and the on-chain identity
([BSC testnet transaction](https://testnet.bscscan.com/tx/0x8f3c609817ab889d7160d3b4583e4d757bae873456b885d219cf3163ed8fdc7a)).

---

## Run it locally

Darwin runs without any keys, on deterministic practice data, so every command below works
out of the box. Add keys to `.env` (never commit it) to use live CoinMarketCap data and Claude.

```bash
pip install -r requirements.txt
cp .env.example .env
```

| Command | What it shows |
| --- | --- |
| `python -m scripts.demo` | The whole pipeline in one run: data, evolution, champion, execution plan |
| `python -m darwin.cli evolve --universe BTC,ETH,BNB,SOL --generations 8` | A new evolution run; the report is written to `runs/<id>/report.md` |
| `python -m darwin.cli backtest --spec strategies/sample-champion.json` | The locked champion, backtested |
| `python -m darwin.cli regime --rwa` | Regime radar, today's signal and tokenized-gold issuers in the terminal |
| `python -m darwin.mcp_server` | Darwin as a 7-tool MCP skill (needs `pip install "mcp>=1.2.0"`) |
| `python -m darwin.cli execute --spec strategies/sample-champion.json` | A rule-gated swap plan through Trust Wallet (dry run) |

The dashboard:

```bash
python -m scripts.export_dashboard     # refresh data from CoinMarketCap (needs CMC_PRO_API_KEY)
cd web && npm install && npm run dev   # http://localhost:3000
```

The champion strategy itself is plain JSON: [`strategies/sample-champion.json`](strategies/sample-champion.json).
