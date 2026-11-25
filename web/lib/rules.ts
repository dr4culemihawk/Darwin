/**
 * Turn a StrategySpec's machine vocabulary into plain English, so a judge reads
 * "the 12-day average crossed above the 40-day average" instead of
 * `ema_fast cross_above ema_slow`.
 */
import type { Indicator } from "./data";

const SIGNALS: Record<string, string> = {
  fgi: "Fear & Greed",
  mom: "market momentum",
  breadth: "market breadth",
  btc_dom: "BTC dominance",
  dom_trend: "the 30-day dominance trend",
  gold_rs: "crypto's lead over gold",
};
const PRICES: Record<string, string> = {
  close: "price",
  open: "the open",
  high: "the high",
  low: "the low",
  volume: "volume",
};
const OPS: Record<string, string> = {
  ">": "is above",
  "<": "is below",
  ">=": "is at or above",
  "<=": "is at or below",
  cross_above: "crossed above",
  cross_below: "crossed below",
};

export type Leaf = { left: string | number; op: string; right: string | number };
export type CondNode = Leaf | { all?: CondNode[]; any?: CondNode[] };

export function isLeaf(n: CondNode): n is Leaf {
  return (n as Leaf).op !== undefined;
}

/** Name one operand: an indicator id, price field, market signal, or number. */
export function nameOf(ref: string | number, indicators: Indicator[]): string {
  if (typeof ref === "number") return formatNumber(ref);
  const asNum = Number(ref);
  if (ref.trim() !== "" && Number.isFinite(asNum)) return formatNumber(asNum);
  if (SIGNALS[ref]) return SIGNALS[ref];
  if (PRICES[ref]) return PRICES[ref];
  const ind = indicators.find((i) => i.id === ref);
  if (!ind) return ref.replace(/_/g, " ");
  switch (ind.type) {
    case "EMA":
    case "SMA":
      return `the ${ind.period}-day average`;
    case "RSI":
      return "RSI";
    case "ROC":
      return `${ind.period}-day momentum`;
    case "ATR":
      return "volatility (ATR)";
    case "MACD":
      return "MACD";
    case "MACD_SIGNAL":
      return "the MACD signal line";
    case "MACD_HIST":
      return "the MACD histogram";
    case "PRICE":
      return PRICES[ind.source ?? "close"] ?? "price";
    default:
      return ref.replace(/_/g, " ");
  }
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

const PRESENT: Record<string, string> = { cross_above: "crosses above", cross_below: "crosses below" };

/** `tense: "present"` for rules as written ("crosses above"); "past" for a
 *  check of what already happened on the last bar ("crossed above"). */
export function leafText(l: Leaf, indicators: Indicator[], tense: "past" | "present" = "past"): string {
  const op = (tense === "present" && PRESENT[l.op]) || OPS[l.op] || l.op;
  return `${nameOf(l.left, indicators)} ${op} ${nameOf(l.right, indicators)}`;
}

/**
 * Leaves of a flat all/any group, with redundant numeric thresholds removed:
 * in an "all" group, `rsi > 45` is implied by `rsi > 58`; in an "any" group the
 * looser threshold wins. Purely presentational; the backtester is unchanged.
 */
export function simplifiedLeaves(node: CondNode): { leaves: Leaf[]; mode: "all" | "any" } {
  const mode: "all" | "any" = "any" in node && node.any ? "any" : "all";
  const raw = (isLeaf(node) ? [node] : ((node as any)[mode] as CondNode[]) ?? []).filter(isLeaf);
  const out: Leaf[] = [];
  for (const l of raw) {
    const r = Number(l.right);
    const numeric = typeof l.right === "number" || Number.isFinite(r);
    if (numeric && (l.op === ">" || l.op === "<")) {
      const twin = out.findIndex((o) => o.left === l.left && o.op === l.op && Number.isFinite(Number(o.right)));
      if (twin >= 0) {
        const keepNew =
          (mode === "all") === (l.op === ">") ? r > Number(out[twin].right) : r < Number(out[twin].right);
        if (keepNew) out[twin] = l;
        continue;
      }
    }
    out.push(l);
  }
  return { leaves: out, mode };
}

/** "a, b and c" / "a, b or c" */
export function joinList(parts: string[], word: "and" | "or"): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} ${word} ${parts[parts.length - 1]}`;
}
