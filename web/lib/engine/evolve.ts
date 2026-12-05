/**
 * Ports of darwin/evolve/mutate.py, darwin/evolve/engine.py and
 * darwin/validation.py's holdout split, sized to run in a browser.
 *
 * The random source is a seeded PRNG, so a run is reproducible, but it is not
 * numpy's generator: the browser explores different children than the Python
 * engine would. The backtester and fitness are exact ports.
 */
import { fitness, INITIAL_CASH, runBacktest, type MarketData, type Result, type Signals } from "./backtest";
import { clone, isLeaf, logicKey, normalize, validate, type Cond, type Leaf, type Spec } from "./spec";

/* ---------------- market file ---------------- */

export interface MarketFile {
  source: string;
  symbols: Record<string, { t: number[]; o: (number | null)[]; h: (number | null)[]; l: (number | null)[]; c: (number | null)[]; v: (number | null)[] }>;
  signals: Record<string, { t: number[]; v: (number | null)[] }>;
}

const f64 = (xs: (number | null)[], n: number) => {
  const out = new Float64Array(n).fill(NaN);
  xs.forEach((v, i) => (out[i] = v == null ? NaN : v));
  return out;
};

export function parseMarket(m: MarketFile): { data: MarketData; signals: Signals } {
  const data: MarketData = {};
  for (const [s, d] of Object.entries(m.symbols)) {
    const n = d.t.length;
    data[s] = { t: d.t, open: f64(d.o, n), high: f64(d.h, n), low: f64(d.l, n), close: f64(d.c, n), volume: f64(d.v, n) };
  }
  const signals: Signals = {};
  for (const [k, s] of Object.entries(m.signals)) signals[k] = { t: s.t, v: f64(s.v, s.t.length) };
  return { data, signals };
}

/* ---------------- slicing / holdout ---------------- */

export function unionTimeline(data: MarketData): number[] {
  return Array.from(new Set(Object.values(data).flatMap((d) => d.t))).sort((a, b) => a - b);
}

function slice(data: MarketData, signals: Signals, lo: number | null, hi: number | null) {
  const keep = (t: number) => (lo == null || t >= lo) && (hi == null || t < hi);
  const d: MarketData = {};
  for (const [s, c] of Object.entries(data)) {
    const idx = c.t.map((t, i) => (keep(t) ? i : -1)).filter((i) => i >= 0);
    const pick = (a: Float64Array) => Float64Array.from(idx.map((i) => a[i]));
    d[s] = { t: idx.map((i) => c.t[i]), open: pick(c.open), high: pick(c.high), low: pick(c.low), close: pick(c.close), volume: pick(c.volume) };
  }
  const sg: Signals = {};
  for (const [k, s] of Object.entries(signals)) {
    const idx = s.t.map((t, i) => (keep(t) ? i : -1)).filter((i) => i >= 0);
    sg[k] = { t: idx.map((i) => s.t[i]), v: Float64Array.from(idx.map((i) => s.v[i])) };
  }
  return { data: d, signals: sg };
}

const WARMUP = 150;

/** darwin.validation.evaluate_holdout's split: first half designs, the rest tests. */
export function holdoutSplit(data: MarketData, signals: Signals, trainFrac = 0.5) {
  const tl = unionTimeline(data);
  const i = Math.max(1, Math.min(tl.length - 1, Math.floor(tl.length * trainFrac)));
  const split = tl[i];
  const train = slice(data, signals, null, split);
  const buf = tl[Math.max(0, i - WARMUP)];
  const test = slice(data, signals, buf, null);
  return { split, train, test };
}

/**
 * darwin.validation's three-way split (60% train / 20% validation / 20% test).
 * Evolution sees only train; the champion is picked on validation; test is the
 * exam nothing was tuned on. Validation and test windows carry a warmup buffer.
 */
export function threeWaySplit(data: MarketData, signals: Signals, splits: [number, number] = [0.6, 0.2]) {
  const tl = unionTimeline(data);
  const n = tl.length;
  let i1 = Math.max(1, Math.floor(n * splits[0]));
  let i2 = Math.max(i1 + 1, Math.floor(n * (splits[0] + splits[1])));
  i1 = Math.min(i1, n - 1);
  i2 = Math.min(i2, n - 1);
  const t1 = tl[i1];
  const t2 = tl[i2];
  return {
    t1,
    t2,
    train: slice(data, signals, null, t1),
    val: slice(data, signals, tl[Math.max(0, i1 - WARMUP)], t2),
    test: slice(data, signals, tl[Math.max(0, i2 - WARMUP)], null),
  };
}
export type ThreeWay = ReturnType<typeof threeWaySplit>;

export const onValidation = (s: Spec, w: ThreeWay) => runBacktest(s, w.val.data, w.val.signals, w.t1);
export const onTest = (s: Spec, w: ThreeWay) => runBacktest(s, w.test.data, w.test.signals, w.t2);

/** darwin.validation.select_by_validation: prefer specs that trade (>= 3) with
 *  positive validation fitness, then the best validation fitness. */
export function selectByValidation(specs: Spec[], w: ThreeWay, minTrades = 3): { spec: Spec; val: Result } {
  const seen = new Set<string>();
  const scored = specs
    .filter((s) => {
      const k = logicKey(s);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((spec) => {
      const val = onValidation(spec, w);
      const f = fitness(val.metrics);
      return { spec, val, f, robust: val.metrics.numTrades >= minTrades && f > 0 ? 1 : 0 };
    })
    .sort((a, b) => b.robust - a.robust || b.f - a.f);
  return scored[0];
}

export function testOn(spec: Spec, h: ReturnType<typeof holdoutSplit>): Result {
  return runBacktest(spec, h.test.data, h.test.signals, h.split);
}

/** Equal-weight buy-and-hold of the universe from `from` to the end. */
export function buyAndHold(data: MarketData, symbols: string[], from: number) {
  const tl = unionTimeline(data).filter((t) => t >= from);
  const series = symbols
    .filter((s) => data[s])
    .map((s) => {
      const m = new Map(data[s].t.map((t, i) => [t, data[s].close[i]]));
      let last = NaN;
      const out = tl.map((t) => {
        const v = m.get(t);
        if (v != null && !Number.isNaN(v)) last = v;
        return last;
      });
      const first = out.find((v) => !Number.isNaN(v)) ?? NaN;
      return out.map((v) => (Number.isNaN(v) ? first : v) / first);
    })
    .filter((s) => !Number.isNaN(s[0]));
  if (!series.length || tl.length < 2) return { totalReturn: 0, maxDrawdown: 0, equity: { t: tl, v: tl.map(() => INITIAL_CASH) } };
  const basket = tl.map((_, i) => series.reduce((a, s) => a + s[i], 0) / series.length);
  let peak = -Infinity;
  let mdd = 0;
  for (const v of basket) {
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  return { totalReturn: basket[basket.length - 1] - 1, maxDrawdown: mdd, equity: { t: tl, v: basket.map((v) => v * INITIAL_CASH) } };
}

/* ---------------- RNG ---------------- */

export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    random: next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo)), // [lo, hi)
    normal: (mu = 0, sd = 1) => mu + sd * Math.sqrt(-2 * Math.log(next() || 1e-12)) * Math.cos(2 * Math.PI * next()),
    pick: <T,>(xs: T[]) => xs[Math.floor(next() * xs.length)],
  };
}
type Rng = ReturnType<typeof rng>;

/* ---------------- mutation (mutate.py) ---------------- */

const COMPARATORS = [">", "<", ">=", "<="];
const CROSSES = ["cross_above", "cross_below"];

function leaves(node: Cond): Leaf[] {
  if (isLeaf(node)) return [node];
  return ((node as Record<string, Cond[]>)["all" in node ? "all" : "any"] ?? []).flatMap(leaves);
}

function safe(d: Spec, parent: Spec): Spec {
  try {
    const s = normalize(d);
    validate(s);
    return s;
  } catch {
    return parent;
  }
}

const clip = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number, k: number) => Math.round(v * 10 ** k) / 10 ** k;

const MUTATORS: ((s: Spec, r: Rng) => Spec)[] = [
  function period(s, r) {
    const d = clone(s);
    if (!d.indicators.length) return s;
    const i = r.int(0, d.indicators.length);
    d.indicators[i].period = Math.max(2, d.indicators[i].period + r.int(-6, 7));
    return safe(d, s);
  },
  function threshold(s, r) {
    const d = clone(s);
    const num = [...leaves(d.entry), ...leaves(d.exit)].filter((l) => typeof l.right === "number");
    if (!num.length) return s;
    const leaf = num[r.int(0, num.length)];
    const v = leaf.right as number;
    const scale = Math.abs(v) > 1 ? Math.abs(v) : 1;
    leaf.right = round(v + r.normal(0, 0.15) * scale, 3);
    return safe(d, s);
  },
  function operator(s, r) {
    const d = clone(s);
    const ls = [...leaves(d.entry), ...leaves(d.exit)];
    if (!ls.length) return s;
    const leaf = ls[r.int(0, ls.length)];
    if (COMPARATORS.includes(leaf.op)) leaf.op = r.pick(COMPARATORS);
    else if (CROSSES.includes(leaf.op)) leaf.op = CROSSES[1 - CROSSES.indexOf(leaf.op)];
    return safe(d, s);
  },
  function risk(s, r) {
    const d = clone(s);
    const knob = r.pick(["stop_loss_pct", "take_profit_pct", "max_drawdown_pct", "max_position_pct", "trailing_stop_pct"] as const);
    const cur = d.risk[knob];
    if (knob === "trailing_stop_pct") d.risk[knob] = round(clip(cur + r.normal(0, 0.03), 0, 0.4), 3);
    else if (knob === "max_position_pct") d.risk[knob] = round(clip(cur + r.normal(0, 0.05), 0.05, 1), 3);
    else d.risk[knob] = round(clip(cur + r.normal(0, 0.03), 0.02, 0.6), 3);
    return safe(d, s);
  },
  function combinator(s) {
    const d = clone(s);
    if ("all" in d.entry) d.entry = { any: (d.entry as { all: Cond[] }).all };
    else if ("any" in d.entry) d.entry = { all: (d.entry as { any: Cond[] }).any };
    return safe(d, s);
  },
];

export function mutate(s: Spec, r: Rng, nOps = 1): Spec {
  let out = s;
  for (let i = 0; i < nOps; i++) out = r.pick(MUTATORS)(out, r);
  const d = clone(out);
  d.name = `${d.name.split(" #")[0]} #${r.int(1000, 10000)}`;
  return safe(d, out);
}

export function crossover(a: Spec, b: Spec, r: Rng): Spec {
  const child = clone(a);
  child.risk = clone(b.risk);
  child.sizing = clone(b.sizing);
  const ids = new Set([...child.indicators.map((i) => i.id), "open", "high", "low", "close", "volume"]);
  const refs = leaves(b.exit).flatMap((l) => [l.left, l.right]).filter((x): x is string => typeof x === "string");
  if (refs.every((x) => ids.has(x)) && r.random() < 0.5) child.exit = clone(b.exit);
  child.name = `${a.name.split(" #")[0]} x ${b.name.split(" #")[0]} #${r.int(1000, 10000)}`;
  return safe(child, a);
}

/* ---------------- GA (engine.py), one generation per call ---------------- */

export interface Scored {
  spec: Spec;
  result: Result;
  fitness: number;
}

export interface GenerationReport {
  generation: number;
  best: Scored;
  population: Scored[];
}

export function* evolve(
  seed: Spec,
  data: MarketData,
  signals: Signals,
  opts = { generations: 6, pop: 14, elite: 3, tournament: 3, crossoverRate: 0.4, seed: 7 },
): Generator<GenerationReport, { best: Scored; evaluated: Spec[] }> {
  const r = rng(opts.seed);
  const cache = new Map<string, Scored>();
  const score = (s: Spec): Scored => {
    const k = logicKey(s);
    const hit = cache.get(k);
    if (hit) return hit;
    const result = runBacktest(s, data, signals);
    const out = { spec: s, result, fitness: fitness(result.metrics) };
    cache.set(k, out);
    return out;
  };
  const rank = (specs: Spec[]) => {
    const seen = new Set<string>();
    return specs
      .filter((s) => {
        const k = logicKey(s);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .map(score)
      .sort((a, b) => b.fitness - a.fitness);
  };
  const tournament = (ranked: Scored[]) => {
    const picks = new Set<number>();
    while (picks.size < Math.min(opts.tournament, ranked.length)) picks.add(r.int(0, ranked.length));
    return ranked[Math.min(...Array.from(picks))];
  };

  let specs: Spec[] = [seed];
  while (specs.length < opts.pop) specs.push(mutate(seed, r, 2));
  let ranked = rank(specs);
  let best = ranked[0];

  for (let g = 0; g < opts.generations; g++) {
    if (ranked[0].fitness > best.fitness) best = ranked[0];
    yield { generation: g, best, population: ranked };
    if (g === opts.generations - 1) break;
    const next = ranked.slice(0, opts.elite).map((x) => x.spec);
    while (next.length < opts.pop) {
      if (r.random() < opts.crossoverRate && ranked.length >= 2) {
        const child = crossover(tournament(ranked).spec, tournament(ranked).spec, r);
        next.push(r.random() < 0.5 ? mutate(child, r, 1) : child);
      } else next.push(mutate(tournament(ranked).spec, r, 2));
    }
    ranked = rank(next);
  }
  return { best, evaluated: Array.from(cache.values()).map((x) => x.spec) };
}
