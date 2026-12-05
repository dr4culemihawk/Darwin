import json, sys
import pandas as pd
sys.path.insert(0, sys.argv[1])
from darwin.strategy.backtest import run_backtest, fitness_score
from darwin.strategy.spec import StrategySpec
from darwin.evolve.seeds import seed_library
from darwin.validation import evaluate_holdout, evaluate_oos

m = json.load(open(sys.argv[1] + "/web/public/data/market.json"))
def ix(t): return pd.DatetimeIndex(pd.to_datetime(t, unit="ms", utc=True))
data = {s: pd.DataFrame({"open": d["o"], "high": d["h"], "low": d["l"], "close": d["c"], "volume": d["v"]}, index=ix(d["t"]), dtype=float) for s, d in m["symbols"].items()}
signals = {k: pd.Series(v["v"], index=ix(v["t"]), dtype=float) for k, v in m["signals"].items()}
champ = json.load(open(sys.argv[1] + "/strategies/sample-champion.json"))
specs = [champ] + seed_library(list(data.keys()))
out = []
for d in specs:
    sp = StrategySpec.from_dict(d)
    full = run_backtest(sp, data, signals=signals)
    ho = evaluate_holdout(sp, data, signals, train_frac=0.5)
    pick = lambda mm: {k: getattr(mm, k) for k in ["total_return","sharpe","sortino","max_drawdown","num_trades","exposure","rule_adherence","final_equity"]}
    o3 = evaluate_oos(sp, data, signals)
    out.append({"val": pick(o3.validation.metrics), "test": pick(o3.test.metrics), "spec": sp.to_dict(), "full": pick(full.metrics), "fit": fitness_score(full.metrics), "oos": pick(ho.out_sample.metrics), "ins": pick(ho.in_sample.metrics)})
json.dump(out, open(sys.argv[2], "w"))
print("specs:", len(out))
