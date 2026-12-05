/**
 * Port of darwin/strategy/indicators.py, matching pandas semantics:
 *   - rolling(min_periods=p).mean()
 *   - ewm(adjust=False, min_periods=p): leading NaNs are skipped, the first
 *     valid value seeds the average, and min_periods counts valid observations.
 * NaN is used for "no value yet", exactly where pandas would produce NaN.
 */
import type { Indicator } from "./spec";

export type Series = Float64Array;

export function sma(s: Series, p: number): Series {
  const out = new Float64Array(s.length).fill(NaN);
  for (let i = 0; i < s.length; i++) {
    if (i + 1 < p) continue;
    let sum = 0;
    let cnt = 0;
    for (let k = i - p + 1; k <= i; k++) {
      if (!Number.isNaN(s[k])) {
        sum += s[k];
        cnt++;
      }
    }
    if (cnt >= p) out[i] = sum / cnt;
  }
  return out;
}

/** pandas ewm(alpha, adjust=False, ignore_na=False, min_periods). */
export function ewm(s: Series, alpha: number, minPeriods: number): Series {
  const out = new Float64Array(s.length).fill(NaN);
  let avg = NaN;
  let obs = 0;
  let started = false;
  // adjust=False with ignore_na=False: a NaN in the middle adds decay to the old
  // weight. Track the weight of the running average explicitly.
  let oldW = 1;
  for (let i = 0; i < s.length; i++) {
    const x = s[i];
    if (!started) {
      if (Number.isNaN(x)) continue;
      avg = x;
      started = true;
      obs = 1;
      oldW = 1;
    } else if (Number.isNaN(x)) {
      oldW *= 1 - alpha;
    } else {
      oldW *= 1 - alpha;
      const newW = alpha;
      avg = (oldW * avg + newW * x) / (oldW + newW);
      oldW = 1;
      obs++;
    }
    if (obs >= minPeriods && !Number.isNaN(x)) out[i] = avg;
    else if (obs >= minPeriods && started) out[i] = avg;
  }
  return out;
}

export const ema = (s: Series, p: number) => ewm(s, 2 / (p + 1), p);

export function rsi(s: Series, p = 14): Series {
  const n = s.length;
  const gain = new Float64Array(n).fill(NaN);
  const loss = new Float64Array(n).fill(NaN);
  for (let i = 1; i < n; i++) {
    const d = s[i] - s[i - 1];
    if (Number.isNaN(d)) continue;
    gain[i] = Math.max(d, 0);
    loss[i] = -Math.min(d, 0);
  }
  const ag = ewm(gain, 1 / p, p);
  const al = ewm(loss, 1 / p, p);
  const out = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    const g = ag[i];
    const l = al[i];
    if (Number.isNaN(l)) {
      out[i] = NaN; // warmup: pandas leaves NaN (NaN != 0 keeps the NaN result)
      continue;
    }
    if (l === 0 && g === 0) out[i] = 50;
    else if (l === 0) out[i] = 100;
    else out[i] = 100 - 100 / (1 + g / l);
  }
  return out;
}

export function roc(s: Series, p = 10): Series {
  const out = new Float64Array(s.length).fill(NaN);
  for (let i = p; i < s.length; i++) out[i] = (s[i] / s[i - p] - 1) * 100;
  return out;
}

export function atr(h: Series, l: Series, c: Series, p = 14): Series {
  const n = c.length;
  const tr = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    const parts = [h[i] - l[i]];
    if (i > 0) parts.push(Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    const valid = parts.filter((v) => !Number.isNaN(v));
    tr[i] = valid.length ? Math.max(...valid) : NaN;
  }
  return ewm(tr, 1 / p, p);
}

export function macd(s: Series, fast = 12, slow = 26, signal = 9): [Series, Series, Series] {
  const ef = ema(s, fast);
  const es = ema(s, slow);
  const line = new Float64Array(s.length);
  for (let i = 0; i < s.length; i++) line[i] = ef[i] - es[i];
  const sig = ewm(line, 2 / (signal + 1), signal);
  const hist = new Float64Array(s.length);
  for (let i = 0; i < s.length; i++) hist[i] = line[i] - sig[i];
  return [line, sig, hist];
}

export interface Frame {
  open: Series;
  high: Series;
  low: Series;
  close: Series;
  volume: Series;
}

export function computeIndicator(ind: Indicator, f: Frame): Series {
  const src = f[ind.source as keyof Frame];
  switch (ind.type) {
    case "PRICE":
      return src;
    case "SMA":
      return sma(src, ind.period);
    case "EMA":
      return ema(src, ind.period);
    case "RSI":
      return rsi(src, ind.period);
    case "ROC":
      return roc(src, ind.period);
    case "ATR":
      return atr(f.high, f.low, f.close, ind.period);
    case "MACD":
    case "MACD_SIGNAL":
    case "MACD_HIST": {
      const [line, sig, hist] = macd(src, ind.fast, ind.slow, ind.signal);
      return ind.type === "MACD" ? line : ind.type === "MACD_SIGNAL" ? sig : hist;
    }
    default:
      throw new Error(`unsupported indicator type: ${ind.type}`);
  }
}
