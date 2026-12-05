import type { RegimeComponent } from "./data";

export function money(v: number) {
  const a = Math.abs(v);
  if (a >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function componentValue(c: RegimeComponent): string {
  const v = c.value;
  if (v == null) return "n/a";
  switch (c.format) {
    case "usd":
      return money(v);
    case "pct":
      return `${v.toFixed(2)}%`;
    case "pp":
      return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} pts`;
    default:
      return v.toLocaleString("en-US", { maximumFractionDigits: c.digits });
  }
}

/** Python writes readings like "30d change -23.5%"; use a real minus sign. */
export function reading(s: string) {
  return s.replace(/(^|\s)-(\d)/g, "$1−$2");
}
