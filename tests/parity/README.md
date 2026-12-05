# Backtester parity: Python vs the browser

The dashboard's "Try your own idea" runs a TypeScript port of the backtester
(`web/lib/engine/`). This check proves it gives the same answers as the Python
reference (`darwin/strategy/backtest.py`, `darwin/validation.py`) on the same
data: the champion plus the seed strategies, on the full window, the 50/50
holdout and the 60/20/20 train/validation/test split, for every metric and the
fitness score.

```bash
# 1. Python reference results on the exported market file
python tests/parity/expected.py . /tmp/expected.json

# 2. Compile and run the TypeScript side (uses web/node_modules)
cd tests/parity && ../../web/node_modules/.bin/tsc -p tsconfig.json
node out/tests/parity/check.js ../.. /tmp/expected.json
```

Last run: `ALL MATCH, worst rel diff 1.7e-15` across 9 strategies × 5 windows × 8 metrics.
