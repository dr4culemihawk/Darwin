import { readFileSync } from "fs";
import { runBacktest, fitness } from "../../web/lib/engine/backtest";
import { parseMarket, holdoutSplit, testOn, threeWaySplit, onValidation, onTest } from "../../web/lib/engine/evolve";
import { normalize } from "../../web/lib/engine/spec";
import { runBacktest as rb } from "../../web/lib/engine/backtest";

const repo = process.argv[2], exp = JSON.parse(readFileSync(process.argv[3], "utf8"));
const { data, signals } = parseMarket(JSON.parse(readFileSync(repo + "/web/public/data/market.json", "utf8")));
const h = holdoutSplit(data, signals, 0.5);
const w = threeWaySplit(data, signals);
let worst = 0, fails = 0;
const keys: [string, string][] = [["total_return","totalReturn"],["sharpe","sharpe"],["sortino","sortino"],["max_drawdown","maxDrawdown"],["num_trades","numTrades"],["exposure","exposure"],["rule_adherence","ruleAdherence"],["final_equity","finalEquity"]];
for (const e of exp) {
  const s = normalize(e.spec);
  const full = runBacktest(s, data, signals).metrics;
  const oos = testOn(s, h).metrics;
  const ins = rb(s, h.train.data, h.train.signals).metrics;
  const val = onValidation(s, w).metrics, tst = onTest(s, w).metrics;
  for (const [tag, py, ts] of [["full", e.full, full], ["oos", e.oos, oos], ["ins", e.ins, ins], ["val", e.val, val], ["test", e.test, tst]] as const) {
    for (const [pk, tk] of keys) {
      const a = (py as any)[pk], b = (ts as any)[tk];
      const d = Math.abs(a - b) / Math.max(1, Math.abs(a));
      worst = Math.max(worst, d);
      if (d > 1e-9) { fails++; if (fails < 12) console.log("MISMATCH", e.spec.name.slice(0,30), tag, pk, a, b); }
    }
  }
  const fd = Math.abs(e.fit - fitness(full)); if (fd > 1e-9) { fails++; console.log("FIT", e.spec.name.slice(0,30), e.fit, fitness(full)); }
  console.log(e.spec.name.slice(0, 38).padEnd(38), "trades py/ts", e.full.num_trades, full.numTrades, "oos ret", e.oos.total_return.toFixed(5), oos.totalReturn.toFixed(5));
}
console.log(fails ? "FAILS " + fails : "ALL MATCH", "worst rel diff", worst);
