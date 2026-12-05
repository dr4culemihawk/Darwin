# Darwin: demo video script

**Length:** about 2 minutes 30 seconds. **Track:** Markets and Trading Tools.
**Record:** the live site (https://darwin-green.vercel.app) in a full-screen browser, plus one
short shot of GitHub. Speak slowly; the site's animations need a moment to play.

Before recording:
- Open these tabs in order: the live site, the repo's `web/public/data/ledger.json` commit
  history, and `docs/api-evidence/`.
- Do one practice run of "Try your own idea" so you know it takes about 10 seconds.
  (Each run uses a little of the Claude API credit.)
- Turn off notifications. Zoom the browser to 110% so text is readable on small screens.

---

### 1. The problem (0:00 to 0:15)

**Show:** the top of the site. Let the headline and the evolution animation play.

**Say:**
> "Most AI trading tools ask a model for one strategy and show you a backtest that looks great.
> The trouble is, it was tuned on the same data it's being judged on. Darwin does it differently."

### 2. How it works (0:15 to 0:35)

**Show:** the evolution animation in the hero, the generations climbing.

**Say:**
> "Claude writes dozens of candidate strategies. Darwin tests each one on a year of
> CoinMarketCap data, with real fees and risk rules, keeps the best, and breeds them over
> generations. Then it locks the winner and tests it on months it has never seen."

### 3. The result (0:35 to 1:05): the most important part

**Show:** scroll to "How it held up on months it never saw". Let the numbers count up. Then
point at the "Holding all 8 coins" row and the chart, with its dashed holding line.

**Say:**
> "Here's the honest result. On the months it never saw, Darwin made 0.4 percent and never
> fell more than 0.2 percent. Simply holding the same eight coins lost 20.6 percent, and at
> one point was down almost half. Bitcoin alone lost 25."
>
> "And let's be clear about how it won: mostly by staying out. Its rules need every signal to
> agree, and through this crash they almost never did. Knowing when not to trade is the skill."

### 4. The live track record (1:05 to 1:20)

**Show:** the "Its live track record" section, then switch briefly to the GitHub commit history
of `ledger.json`.

**Say:**
> "A backtest is the past. This is the future. Every day, a GitHub Action records what the
> champion says on the latest CoinMarketCap close. It's append-only and timestamped by git,
> so nobody can go back and edit it, including us."

### 5. Try your own idea (1:20 to 1:55): the wow moment

**Show:** scroll to "Try your own idea". Type, don't paste, something short, like:
*"Buy when people are scared and prices start turning up, sell when they get greedy."*
Click **Evolve my idea**. Let all three steps play: the rules, the generations, the exam.

**Say, while it runs:**
> "And you can try your own. Describe a strategy in plain English. Claude turns it into rules.
> Darwin breeds it for six generations right here in the browser, picks the version that holds
> up, then gives it an exam on months it never saw, next to just holding the coins."

**When the verdict appears, read it out, whatever it says.** If the idea failed, say:
> "Most ideas fail this test. That's the point: better to find out here than with real money."

### 6. Built on CoinMarketCap (1:55 to 2:15)

**Show:** scroll to "The market it's trading in today", then to "Check it yourself" with its
list of endpoints.

**Say:**
> "Under the hood: 14 CoinMarketCap endpoints. Daily prices, Fear and Greed, BTC dominance and
> its trend, the CMC100, and tokenized gold, which strategies can trade on directly. Every
> response is captured in the repo, along with our written feedback on the API."

### 7. Close (2:15 to 2:30)

**Show:** back to the top of the site, or the README on GitHub.

**Say:**
> "Darwin. Strategies that are bred, not prompted, and tested on months they never saw.
> It's live, it's open source, and the link is below."

---

## Tips

- **Don't skip section 3's honesty line.** A judge will notice the low trade count anyway.
  Saying it first makes you look confident, not weak.
- If "Try your own idea" shows an error on camera, cut and retry. Don't edit the result.
- Upload to YouTube as **Unlisted** (or public), and check that it plays while logged out.
- Put the video link in the DoraHacks BUIDL page **and** the X post.

## For developers: run it locally

```bash
pip install -r requirements.txt && cp .env.example .env    # add keys to .env, never commit it
python -m darwin.cli regime --rwa                          # regime radar + today's signal in the terminal
python -m scripts.export_dashboard                         # refresh dashboard data (needs CMC_PRO_API_KEY)
cd web && npm install && npm run dev                       # http://localhost:3000
```
