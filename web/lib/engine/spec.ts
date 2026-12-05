/**
 * TypeScript port of darwin/strategy/spec.py: the strategy DSL, its defaults
 * and its validation. The Python backtester is the reference; this mirrors it so
 * the browser can score a spec on the same data with the same result.
 */

export const INDICATOR_TYPES = new Set(["SMA", "EMA", "RSI", "ATR", "ROC", "PRICE", "MACD", "MACD_SIGNAL", "MACD_HIST"]);
export const PRICE_SOURCES = new Set(["open", "high", "low", "close", "volume"]);
export const SIGNAL_SOURCES = new Set(["fgi", "mom", "breadth", "btc_dom", "dom_trend", "gold_rs"]);
export const OPERATORS = new Set([">", "<", ">=", "<=", "cross_above", "cross_below"]);
const SIZING_TYPES = new Set(["equal_weight", "fixed_fraction"]);

export type Ref = string | number;
export type Leaf = { left: Ref; op: string; right: Ref };
export type Cond = Leaf | { all: Cond[] } | { any: Cond[] };

export interface Indicator {
  id: string;
  type: string;
  period: number;
  source: string;
  fast: number;
  slow: number;
  signal: number;
}

export interface Risk {
  max_position_pct: number;
  max_open_positions: number;
  stop_loss_pct: number;
  take_profit_pct: number;
  max_drawdown_pct: number;
  trailing_stop_pct: number;
}

export interface Spec {
  name: string;
  universe: string[];
  timeframe: string;
  indicators: Indicator[];
  entry: Cond;
  exit: Cond;
  risk: Risk;
  sizing: { type: string; fraction: number };
  rationale: string;
}

export class SpecError extends Error {}

export const isLeaf = (n: Cond): n is Leaf => !("all" in n) && !("any" in n);

/** Fill defaults the way the Python dataclasses do. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalize(d: any): Spec {
  if (!d || typeof d !== "object") throw new SpecError("spec is not an object");
  if (!Array.isArray(d.universe)) throw new SpecError("malformed spec: universe");
  return {
    name: String(d.name ?? ""),
    universe: d.universe.map(String),
    timeframe: String(d.timeframe ?? "1d"),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    indicators: (Array.isArray(d.indicators) ? d.indicators : []).map((i: any) => ({
      id: String(i.id),
      type: String(i.type),
      period: Number(i.period ?? 14),
      source: String(i.source ?? "close"),
      fast: Number(i.fast ?? 12),
      slow: Number(i.slow ?? 26),
      signal: Number(i.signal ?? 9),
    })),
    entry: d.entry ?? {},
    exit: d.exit ?? {},
    risk: {
      max_position_pct: Number(d.risk?.max_position_pct ?? 0.25),
      max_open_positions: Number(d.risk?.max_open_positions ?? 3),
      stop_loss_pct: Number(d.risk?.stop_loss_pct ?? 0.08),
      take_profit_pct: Number(d.risk?.take_profit_pct ?? 0.25),
      max_drawdown_pct: Number(d.risk?.max_drawdown_pct ?? 0.3),
      trailing_stop_pct: Number(d.risk?.trailing_stop_pct ?? 0),
    },
    sizing: { type: String(d.sizing?.type ?? "equal_weight"), fraction: Number(d.sizing?.fraction ?? 0.2) },
    rationale: String(d.rationale ?? ""),
  };
}

function validateCond(node: Cond, ids: Set<string>, where: string): void {
  if (!node || typeof node !== "object" || Object.keys(node).length === 0) throw new SpecError(`${where} condition is empty`);
  if ("all" in node || "any" in node) {
    const key = "all" in node ? "all" : "any";
    const children = (node as Record<string, Cond[]>)[key];
    if (!Array.isArray(children) || !children.length) throw new SpecError(`${where}: ${key} must be a non-empty list`);
    children.forEach((c) => validateCond(c, ids, where));
    return;
  }
  for (const k of ["left", "op", "right"]) if (!(k in node)) throw new SpecError(`${where}: leaf condition missing '${k}'`);
  if (!OPERATORS.has(node.op)) throw new SpecError(`${where}: bad operator ${node.op}`);
  for (const ref of [node.left, node.right]) {
    if (typeof ref === "string" && !ids.has(ref) && !PRICE_SOURCES.has(ref) && !SIGNAL_SOURCES.has(ref))
      throw new SpecError(`${where}: unknown reference '${ref}'`);
  }
}

export function validate(s: Spec): void {
  if (!s.name) throw new SpecError("spec needs a name");
  if (!s.universe.length) throw new SpecError("universe cannot be empty");
  for (const i of s.indicators) {
    if (!INDICATOR_TYPES.has(i.type)) throw new SpecError(`unknown indicator type: ${i.type}`);
    if (i.type.startsWith("MACD")) {
      if (!(0 < i.fast && i.fast < i.slow) || i.signal < 1) throw new SpecError(`indicator ${i.id}: need 0 < fast < slow and signal >= 1`);
    } else if (i.type !== "PRICE" && i.period < 1) throw new SpecError(`indicator ${i.id}: period must be >= 1`);
    if (!PRICE_SOURCES.has(i.source)) throw new SpecError(`indicator ${i.id}: bad source ${i.source}`);
  }
  const r = s.risk;
  if (!(0 < r.max_position_pct && r.max_position_pct <= 1)) throw new SpecError("max_position_pct must be in (0, 1]");
  if (r.max_open_positions < 1) throw new SpecError("max_open_positions must be >= 1");
  for (const k of ["stop_loss_pct", "take_profit_pct", "max_drawdown_pct"] as const) {
    if (!(0 < r[k] && r[k] < 1)) throw new SpecError(`${k} must be in (0, 1)`);
  }
  if (!SIZING_TYPES.has(s.sizing.type)) throw new SpecError(`unknown sizing type: ${s.sizing.type}`);
  const ids = new Set(s.indicators.map((i) => i.id));
  validateCond(s.entry, ids, "entry");
  validateCond(s.exit, ids, "exit");
}

/** Stable key for caching backtests of the same logic (name/rationale ignored). */
export function logicKey(s: Spec): string {
  return JSON.stringify([s.universe, s.indicators, s.entry, s.exit, s.risk, s.sizing]);
}

export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}
