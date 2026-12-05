/**
 * Port of darwin/strategy/backtest.py (deterministic, lookahead-free) and
 * darwin/strategy/metrics.py.
 *
 *   - signals are evaluated on the CLOSE of bar t-1
 *   - orders execute at the OPEN of bar t
 *   - stops / take-profits check bar t's HIGH/LOW (not on the entry bar)
 *   - equity is marked at the CLOSE of bar t
 */
import { computeIndicator, type Frame, type Series } from "./indicators";
import { isLeaf, type Cond, type Spec } from "./spec";

export const INITIAL_CASH = 10_000;
const FEE = 0.0025;
const SLIPPAGE = 0.001;

/** One symbol's candles: epoch-ms timestamps plus OHLCV (NaN where missing). */
export interface Candles extends Frame {
  t: number[];
}
export type MarketData = Record<string, Candles>;
export type Signals = Record<string, { t: number[]; v: Float64Array }>;

export interface Metrics {
  totalReturn: number;
  cagr: number;
  annVol: number;
  sharpe: number;
  sortino: number;
  maxDrawdown: number;
  calmar: number;
  winRate: number;
  numTrades: number;
  exposure: number;
  ruleAdherence: number;
  finalEquity: number;
}

export interface Result {
  metrics: Metrics;
  equity: { t: number[]; v: number[] };
  trades: { symbol: string; pnl: number; reason: string }[];
}

const EMPTY: Metrics = {
  totalReturn: 0, cagr: 0, annVol: 0, sharpe: 0, sortino: 0, maxDrawdown: 0, calmar: 0,
  winRate: 0, numTrades: 0, exposure: 0, ruleAdherence: 1, finalEquity: 0,
};

/** As-of join: each bar gets the latest signal value stamped at or before it. */
export function alignSignal(sig: { t: number[]; v: Float64Array }, index: number[]): Series {
  const out = new Float64Array(index.length).fill(NaN);
  let j = -1;
  for (let i = 0; i < index.length; i++) {
    while (j + 1 < sig.t.length && sig.t[j + 1] <= index[i]) j++;
    if (j >= 0) out[i] = sig.v[j];
  }
  return out;
}

type Cols = Record<string, Series>;

function resolve(ref: string | number, cols: Cols, n: number): Series {
  if (typeof ref === "number") return new Float64Array(n).fill(ref);
  return cols[ref] ?? new Float64Array(n).fill(NaN);
}

function evalCond(node: Cond, cols: Cols, n: number): Uint8Array {
  if (!isLeaf(node)) {
    const key = "all" in node ? "all" : "any";
    const parts = (node as Record<string, Cond[]>)[key].map((c) => evalCond(c, cols, n));
    const out = Uint8Array.from(parts[0]);
    for (const p of parts.slice(1)) for (let i = 0; i < n; i++) out[i] = key === "all" ? out[i] & p[i] : out[i] | p[i];
    return out;
  }
  const l = resolve(node.left, cols, n);
  const r = resolve(node.right, cols, n);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = l[i];
    const b = r[i];
    let v = false;
    switch (node.op) {
      case ">": v = a > b; break;
      case "<": v = a < b; break;
      case ">=": v = a >= b; break;
      case "<=": v = a <= b; break;
      case "cross_above": v = i > 0 && a > b && l[i - 1] <= r[i - 1]; break;
      case "cross_below": v = i > 0 && a < b && l[i - 1] >= r[i - 1]; break;
      default: throw new Error(`bad operator ${node.op}`);
    }
    out[i] = v ? 1 : 0; // comparisons with NaN are false, like pandas
  }
  return out;
}

function std0(xs: number[]): number {
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / xs.length);
}

export function computeMetrics(
  eq: number[],
  trades: { pnl: number }[],
  checks: number,
  violations: number,
  exposureBars: number,
): Metrics {
  if (eq.length < 2) return { ...EMPTY };
  const ppy = 365;
  const start = eq[0];
  const end = eq[eq.length - 1];
  const totalReturn = end / start - 1;
  const rets: number[] = [];
  for (let i = 1; i < eq.length; i++) rets.push(eq[i] / eq[i - 1] - 1);
  const n = rets.length;
  const years = n / ppy;
  const cagr = years > 0 && start > 0 ? (end / start) ** (1 / years) - 1 : 0;
  const annVol = n > 1 ? std0(rets) * Math.sqrt(ppy) : 0;
  const meanAnn = (rets.reduce((s, x) => s + x, 0) / n) * ppy;
  const sharpe = annVol > 1e-9 ? meanAnn / annVol : 0;
  const down = rets.filter((r) => r < 0);
  const downVol = down.length > 1 ? std0(down) * Math.sqrt(ppy) : 0;
  const sortino = downVol > 1e-9 ? meanAnn / downVol : 0;
  let peak = -Infinity;
  let mdd = 0;
  for (const v of eq) {
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  const calmar = mdd < -1e-9 ? cagr / Math.abs(mdd) : 0;
  const wins = trades.filter((t) => t.pnl > 0).length;
  const adherence = checks ? 1 - violations / checks : 1;
  return {
    totalReturn, cagr, annVol, sharpe, sortino, maxDrawdown: mdd, calmar,
    winRate: trades.length ? wins / trades.length : 0,
    numTrades: trades.length,
    exposure: exposureBars / eq.length,
    ruleAdherence: Math.min(1, Math.max(0, adherence)),
    finalEquity: end,
  };
}

/** darwin.strategy.backtest.fitness_score */
export function fitness(m: Metrics): number {
  if (m.numTrades === 0) return 0;
  const clip = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const sortino = clip(m.sortino, -5, 5);
  const sharpe = clip(m.sharpe, -5, 5);
  const ret = clip(m.totalReturn, -1, 2);
  let score = (0.5 * sortino + 0.5 * sharpe) / (1 + Math.abs(m.maxDrawdown) * 3);
  score += 0.3 * ret;
  score *= m.ruleAdherence ** 2;
  score /= 1 + m.numTrades / 40;
  if (m.exposure < 0.02) score *= 0.3;
  if (m.numTrades < 8) score *= Math.max(0.15, m.numTrades / 8);
  return score;
}

export function runBacktest(spec: Spec, data: MarketData, signals: Signals = {}, tradeFrom?: number): Result {
  const cost = FEE + SLIPPAGE;
  const symbols = spec.universe.filter((s) => data[s] && data[s].t.length);
  if (!symbols.length) return { metrics: { ...EMPTY }, equity: { t: [], v: [] }, trades: [] };

  const timeline = Array.from(new Set(symbols.flatMap((s) => data[s].t))).sort((a, b) => a - b);
  const T = timeline.length;
  const pos = new Map(timeline.map((t, i) => [t, i]));
  let startIdx = 0;
  if (tradeFrom != null) {
    startIdx = timeline.findIndex((t) => t >= tradeFrom);
    if (startIdx === -1) startIdx = T;
  }

  const opens: Record<string, Float64Array> = {};
  const highs: Record<string, Float64Array> = {};
  const lows: Record<string, Float64Array> = {};
  const marks: Record<string, Float64Array> = {};
  const entrySig: Record<string, Uint8Array> = {};
  const exitSig: Record<string, Uint8Array> = {};

  for (const s of symbols) {
    const d = data[s];
    const n = d.t.length;
    const cols: Cols = { open: d.open, high: d.high, low: d.low, close: d.close, volume: d.volume };
    for (const ind of spec.indicators) cols[ind.id] = computeIndicator(ind, d);
    for (const [name, sig] of Object.entries(signals)) cols[name] = alignSignal(sig, d.t);
    const es = evalCond(spec.entry, cols, n);
    const xs = evalCond(spec.exit, cols, n);
    const o = new Float64Array(T).fill(NaN);
    const h = new Float64Array(T).fill(NaN);
    const l = new Float64Array(T).fill(NaN);
    const c = new Float64Array(T).fill(NaN);
    const e = new Uint8Array(T);
    const x = new Uint8Array(T);
    for (let k = 0; k < n; k++) {
      const i = pos.get(d.t[k])!;
      o[i] = d.open[k];
      h[i] = d.high[k];
      l[i] = d.low[k];
      c[i] = d.close[k];
      e[i] = es[k];
      x[i] = xs[k];
    }
    for (let i = 1; i < T; i++) if (Number.isNaN(c[i])) c[i] = c[i - 1]; // carry last price
    opens[s] = o;
    highs[s] = h;
    lows[s] = l;
    marks[s] = c;
    entrySig[s] = e;
    exitSig[s] = x;
  }

  const risk = spec.risk;
  let cash = INITIAL_CASH;
  const positions = new Map<string, { qty: number; entry: number; cost: number; stop: number; tp: number; peak: number; bar: number }>();
  const curve = new Array<number>(T);
  const trades: Result["trades"] = [];
  let peakEq = INITIAL_CASH;
  let halted = false;
  let exposureBars = 0;
  let checks = 0;
  let violations = 0;

  const markEq = (t: number) => {
    let v = cash;
    positions.forEach((p, s) => {
      const px = marks[s][t];
      if (!Number.isNaN(px)) v += p.qty * px;
    });
    return v;
  };
  const close = (s: string, price: number, reason: string) => {
    const p = positions.get(s)!;
    positions.delete(s);
    const proceeds = p.qty * price * (1 - cost);
    cash += proceeds;
    trades.push({ symbol: s, pnl: proceeds - p.cost, reason });
  };

  for (let t = 0; t < T; t++) {
    if (t > 0) {
      for (const s of Array.from(positions.keys())) {
        if (exitSig[s][t - 1] && !Number.isNaN(opens[s][t])) close(s, opens[s][t], "signal");
      }
    }
    if (t > 0 && t >= startIdx && !halted) {
      for (const s of symbols) {
        if (positions.has(s) || !entrySig[s][t - 1]) continue;
        const px = opens[s][t];
        if (Number.isNaN(px) || px <= 0) continue;
        checks++;
        if (positions.size >= risk.max_open_positions) {
          violations++;
          continue;
        }
        const eqNow = markEq(t);
        let target = spec.sizing.type === "fixed_fraction" ? spec.sizing.fraction * eqNow : risk.max_position_pct * eqNow;
        target = Math.min(target, risk.max_position_pct * eqNow, cash);
        if (target <= 0) {
          violations++;
          continue;
        }
        const qty = target / (px * (1 + cost));
        const basis = qty * px * (1 + cost);
        cash -= basis;
        positions.set(s, { qty, entry: px, cost: basis, stop: px * (1 - risk.stop_loss_pct), tp: px * (1 + risk.take_profit_pct), peak: px, bar: t });
      }
    }
    for (const s of Array.from(positions.keys())) {
      const p = positions.get(s)!;
      if (t === p.bar) continue;
      const hi = highs[s][t];
      const lo = lows[s][t];
      if (Number.isNaN(hi) || Number.isNaN(lo)) continue;
      if (risk.trailing_stop_pct > 0) {
        p.peak = Math.max(p.peak, hi);
        p.stop = Math.max(p.stop, p.peak * (1 - risk.trailing_stop_pct));
      }
      if (lo <= p.stop) close(s, p.stop, "stop");
      else if (hi >= p.tp) close(s, p.tp, "take_profit");
    }
    const eq = markEq(t);
    peakEq = Math.max(peakEq, eq);
    if (!halted && peakEq > 0 && eq / peakEq - 1 <= -risk.max_drawdown_pct) {
      for (const s of Array.from(positions.keys())) {
        const px = marks[s][t];
        if (!Number.isNaN(px)) close(s, px, "max_drawdown");
      }
      halted = true;
    }
    if (positions.size) exposureBars++;
    curve[t] = markEq(t);
  }

  const eqT = timeline.slice(startIdx);
  const eqV = curve.slice(startIdx);
  return { metrics: computeMetrics(eqV, trades, checks, violations, exposureBars), equity: { t: eqT, v: eqV }, trades };
}
