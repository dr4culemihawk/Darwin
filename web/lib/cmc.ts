/**
 * Live CMC reads for the dashboard (New for Build with CMC Round 2).
 *
 * Everything here is server-only: the API key never reaches the browser. The
 * page calls these at request time with a short ISR window, and falls back to
 * the numbers baked into public/data/darwin.json whenever CMC is unavailable —
 * so a CMC outage degrades the page, it never breaks it.
 *
 * The regime maths is a deliberate line-by-line port of darwin/regime.py
 * (`regime_series` + `classify_regime` + the component rows). If you change the
 * thresholds there, change them here too; LOOKBACK and DOM_TREND_BAND must stay
 * in sync or the dashboard and the CLI will disagree about the regime.
 */

import type {
  Regime,
  RegimeComponent,
  RegimeHistoryPoint,
  RegimeMetricSet,
  Rwa,
  RwaIssuer,
  RwaLeaderboardRow,
} from "./data";

const BASE = "https://pro-api.coinmarketcap.com";
/** 30-day lookbacks match the spec signals (dom_trend / gold_rs are 30-bar changes). */
const LOOKBACK = 30;
/** Inside +-DOM_TREND_BAND percentage points, dominance is treated as steady. */
const DOM_TREND_BAND = 1.0;
/** Startup-tier lookback for global-metrics + RWA history (observed; 1014 beyond). */
const HISTORY_LOOKBACK_DAYS = 364;

type Params = Record<string, string | number>;

interface CmcStatus {
  error_code?: number | string;
  error_message?: string;
}

/** Fetch a CMC endpoint and return its `data`, throwing on any CMC error code. */
async function cmcGet(path: string, params: Params = {}, revalidate = 300): Promise<unknown> {
  const key = process.env.CMC_PRO_API_KEY;
  if (!key) throw new Error("no CMC_PRO_API_KEY configured");

  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

  const res = await fetch(url.toString(), {
    headers: { "X-CMC_PRO_API_KEY": key, Accept: "application/json" },
    next: { revalidate },
  });

  const payload = (await res.json()) as { status?: CmcStatus; data?: unknown };
  const ec = payload?.status?.error_code;
  // CMC returns error_code 0 (or "0") on success; only non-zero is an error.
  if (ec !== undefined && ec !== null && String(ec) !== "0") {
    throw new Error(`CMC error ${ec}: ${payload?.status?.error_message ?? ""}`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${path}`);
  return payload.data;
}

/** ISO date `days` ago (UTC), rounded to the day so caching is stable. */
function lookbackStart(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
}

function round(v: number | null, digits: number): number | null {
  if (v == null) return null;
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

function dayOf(ts: unknown): string {
  return String(ts ?? "").slice(0, 10);
}

/* ---------------------------------------------------------------------------
 * Series
 * ------------------------------------------------------------------------- */

interface GmRow {
  date: string;
  btc: number | null;
  eth: number | null;
  mcap: number | null;
}

async function globalMetricsSeries(): Promise<GmRow[]> {
  const data = (await cmcGet(
    "/v1/global-metrics/quotes/historical",
    {
      time_start: lookbackStart(HISTORY_LOOKBACK_DAYS),
      interval: "daily",
      // `count` silently defaults to 10 on CMC's side, so always pass it.
      count: HISTORY_LOOKBACK_DAYS + 1,
    },
    6 * 3600,
  )) as { quotes?: Array<Record<string, unknown>> };

  return (data?.quotes ?? [])
    .map((q) => {
      const quote = (q?.quote ?? {}) as Record<string, Record<string, unknown>>;
      return {
        date: dayOf(q?.timestamp),
        btc: num(q?.btc_dominance),
        eth: num(q?.eth_dominance),
        mcap: num(quote?.USD?.total_market_cap),
      };
    })
    .filter((r) => r.date && r.btc != null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

interface GoldRow {
  date: string;
  price: number | null;
}

async function goldSeries(): Promise<GoldRow[]> {
  const data = (await cmcGet(
    "/v5/real-world-assets/quotes/historical",
    {
      symbol: "GOLD",
      time_start: lookbackStart(HISTORY_LOOKBACK_DAYS),
      interval: "daily",
      count: HISTORY_LOOKBACK_DAYS + 1,
    },
    6 * 3600,
  )) as unknown;

  const assets = Array.isArray((data as { rwa_assets?: unknown })?.rwa_assets)
    ? ((data as { rwa_assets: unknown[] }).rwa_assets)
    : Array.isArray(data)
      ? data
      : [data];
  const asset = (assets[0] ?? {}) as { quotes?: Array<Record<string, unknown>> };

  return (asset?.quotes ?? [])
    .map((q) => ({ date: dayOf(q?.timestamp), price: num(q?.average_tokenized_price) }))
    .filter((r) => r.date && r.price != null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Last value at or before `date` — mirrors pandas' `reindex(..., method="ffill")`. */
function valueAtOrBefore<T extends { date: string }>(
  rows: T[],
  date: string,
  pick: (r: T) => number | null,
): number | null {
  let found: number | null = null;
  for (const r of rows) {
    if (r.date > date) break;
    const v = pick(r);
    if (v != null) found = v;
  }
  return found;
}

/* ---------------------------------------------------------------------------
 * Pure computations — ported from darwin/regime.py
 * ------------------------------------------------------------------------- */

/** Port of `classify_regime`. Thresholds are documented, not tuned. */
export function classifyRegime(
  domTrend: number | null,
  goldRs: number | null,
): { label: string; tone: Regime["tone"]; note: string } {
  const domUp = domTrend != null && domTrend > DOM_TREND_BAND;
  const domDown = domTrend != null && domTrend < -DOM_TREND_BAND;
  const cryptoBid = goldRs != null && goldRs > 0;

  if (domUp && goldRs != null && !cryptoBid) {
    return {
      label: "Risk-off — into BTC and gold",
      tone: "risk-off",
      note: "Dominance climbing while gold outruns crypto: capital is hiding in the safest assets.",
    };
  }
  if (domDown && cryptoBid) {
    return {
      label: "Risk-on — alts bid",
      tone: "risk-on",
      note: "Dominance falling while crypto beats gold: risk appetite is rotating down the cap curve.",
    };
  }
  if (domUp) {
    return {
      label: "BTC-heavy — alts lagging",
      tone: "neutral",
      note: "Capital is concentrating in BTC; crypto as a whole is not yet losing to gold.",
    };
  }
  if (domDown) {
    return {
      label: "Alt rotation, but defensive",
      tone: "neutral",
      note: "Dominance is falling, yet gold still leads crypto — rotation, not risk appetite.",
    };
  }
  return {
    label: "Mixed / range-bound",
    tone: "neutral",
    note: "Dominance is steady inside the band; no clear cross-market regime.",
  };
}

/** 30-bar percentage change, matching `pct_change(LOOKBACK) * 100`. */
function pctChange30(rows: { value: number | null }[], i: number): number | null {
  const j = i - LOOKBACK;
  if (j < 0) return null;
  const now = rows[i]?.value;
  const then = rows[j]?.value;
  if (now == null || then == null || then === 0) return null;
  return (now / then - 1) * 100;
}

/* ---------------------------------------------------------------------------
 * Component rows (judge-readable: what each number says about the market)
 * ------------------------------------------------------------------------- */

function components(m: RegimeMetricSet, provenance: Record<string, string>): RegimeComponent[] {
  const row = (
    name: string,
    value: number | null,
    reading: string,
    endpoint: string,
    format: RegimeComponent["format"],
    digits: number,
  ): RegimeComponent => ({
    name,
    value,
    reading,
    endpoint,
    format,
    digits,
    source: provenance[ENDPOINT_KEY[endpoint]] ?? "unavailable",
  });

  const trend = m.domChange30d;
  const readingDom =
    trend == null
      ? "steady"
      : trend > DOM_TREND_BAND
        ? "climbing — capital concentrating in BTC"
        : trend < -DOM_TREND_BAND
          ? "falling — rotation into alts"
          : "steady";

  const rs = m.goldRs;
  const readingRs =
    rs != null && rs > 0
      ? "crypto ahead of gold (risk appetite)"
      : rs != null
        ? "gold ahead of crypto (defensive)"
        : "unavailable";

  return [
    row("BTC dominance", m.btcDominance, readingDom, "/v1/global-metrics/quotes/historical", "pct", 2),
    row("Dominance 30d", trend, "percentage points", "/v1/global-metrics/quotes/historical", "pp", 2),
    row(
      "Total market cap",
      m.totalMarketCap,
      "30d change " + (m.marketCapChange30d != null ? `${m.marketCapChange30d >= 0 ? "+" : ""}${m.marketCapChange30d.toFixed(1)}%` : "n/a"),
      "/v1/global-metrics/quotes/historical",
      "usd",
      0,
    ),
    row(
      "CMC100 index",
      m.cmc100,
      m.cmc100Change24h != null
        ? `24h ${m.cmc100Change24h >= 0 ? "+" : ""}${m.cmc100Change24h.toFixed(2)}%`
        : "n/a",
      "/v3/index/cmc100-latest",
      "num",
      2,
    ),
    row(
      "Tokenized gold",
      m.goldPrice,
      "30d " + (m.goldChange30d != null ? `${m.goldChange30d >= 0 ? "+" : ""}${m.goldChange30d.toFixed(1)}%` : "n/a"),
      "/v5/real-world-assets/quotes/historical",
      "usd",
      2,
    ),
    row("Crypto vs gold (30d)", rs, readingRs, "/v5/real-world-assets/quotes/historical", "pp", 2),
  ];
}

const ENDPOINT_KEY: Record<string, string> = {
  "/v1/global-metrics/quotes/historical": "globalMetrics",
  "/v3/index/cmc100-latest": "cmc100",
  "/v5/real-world-assets/quotes/historical": "rwa",
};

/* ---------------------------------------------------------------------------
 * Public: live regime + live RWA
 * ------------------------------------------------------------------------- */

/**
 * Live cross-market regime, or `null` when CMC gives us nothing usable.
 * Each source is tried independently, exactly like `regime_snapshot`.
 */
export async function liveRegime(): Promise<Regime | null> {
  const provenance: Record<string, string> = {
    globalMetrics: "unavailable",
    rwa: "unavailable",
    cmc100: "unavailable",
  };

  const [gmRes, goldRes, idxRes, goldLatestRes] = await Promise.allSettled([
    globalMetricsSeries(),
    goldSeries(),
    cmcGet("/v3/index/cmc100-latest", {}, 300),
    cmcGet("/v5/real-world-assets/quotes/latest", { symbol: "GOLD", convert: "USD" }, 300),
  ]);

  const gm = gmRes.status === "fulfilled" ? gmRes.value : [];
  const gold = goldRes.status === "fulfilled" ? goldRes.value : [];
  if (gm.length) provenance.globalMetrics = "CoinMarketCap";
  if (gold.length) provenance.rwa = "CoinMarketCap";

  const idx = idxRes.status === "fulfilled" ? (idxRes.value as Record<string, unknown>) : null;
  if (idx) provenance.cmc100 = "CoinMarketCap";

  const latestAssets =
    goldLatestRes.status === "fulfilled"
      ? ((goldLatestRes.value as { rwa_assets?: unknown[] })?.rwa_assets ?? [])
      : [];
  const goldLatest = (latestAssets[0] ?? {}) as Record<string, unknown>;

  if (!gm.length && !gold.length && !idx) return null;

  // dom_trend: 30-day change in BTC dominance, percentage points.
  const domTrend = gm.length > LOOKBACK ? round(gm[gm.length - 1].btc! - gm[gm.length - 1 - LOOKBACK].btc!, 2) : null;

  // gold_rs: 30d % return of total crypto market cap minus the same for tokenized gold.
  const mcapRows = gm.map((r) => ({ value: r.mcap }));
  const marketCapChange30d = gm.length > LOOKBACK ? round(pctChange30(mcapRows, gm.length - 1), 2) : null;
  const lastDate = gm.length ? gm[gm.length - 1].date : "";
  const goldNow = lastDate ? valueAtOrBefore(gold, lastDate, (r) => r.price) : null;
  const goldThenDate = gm.length > LOOKBACK ? gm[gm.length - 1 - LOOKBACK].date : "";
  const goldThen = goldThenDate ? valueAtOrBefore(gold, goldThenDate, (r) => r.price) : null;
  const goldChange30d =
    goldNow != null && goldThen != null && goldThen !== 0 ? round((goldNow / goldThen - 1) * 100, 2) : null;
  const goldRs =
    marketCapChange30d != null && goldChange30d != null ? round(marketCapChange30d - goldChange30d, 2) : null;

  const cls = classifyRegime(domTrend, goldRs);

  const metrics: RegimeMetricSet = {
    btcDominance: gm.length ? round(gm[gm.length - 1].btc, 2) : null,
    domChange30d: domTrend,
    ethDominance: gm.length ? round(gm[gm.length - 1].eth, 2) : null,
    totalMarketCap: gm.length ? round(gm[gm.length - 1].mcap, 0) : null,
    marketCapChange30d,
    cmc100: round(num(idx?.value), 2),
    cmc100Change24h: round(num(idx?.value_24h_percentage_change), 2),
    goldPrice: gold.length ? round(gold[gold.length - 1].price, 2) : round(num(goldLatest?.average_tokenized_price), 2),
    goldChange30d,
    goldRs,
    goldMarketCap: round(num(goldLatest?.tokenized_market_cap), 0),
    goldVolume24h: round(num(goldLatest?.tokenized_volume_24h), 0),
  };

  // 90-day history of the two signals the chart draws.
  const history: RegimeHistoryPoint[] = gm.slice(-90).map((r, i, arr) => {
    const absIdx = gm.length - arr.length + i;
    const rsAt =
      absIdx >= LOOKBACK && absIdx < gm.length
        ? (() => {
            const crypto = pctChange30(mcapRows, absIdx);
            const gThen = valueAtOrBefore(gold, gm[absIdx - LOOKBACK].date, (x) => x.price);
            const gNow = valueAtOrBefore(gold, r.date, (x) => x.price);
            if (crypto == null || gNow == null || gThen == null || gThen === 0) return null;
            return round(crypto - (gNow / gThen - 1) * 100, 2);
          })()
        : null;
    return {
      date: r.date,
      btcDominance: round(r.btc, 2),
      goldRs: rsAt,
    };
  });

  return {
    asOf: gm.length ? gm[gm.length - 1].date : gold.length ? gold[gold.length - 1].date : null,
    source: "CoinMarketCap",
    label: cls.label,
    tone: cls.tone,
    note: cls.note,
    metrics,
    history,
    components: components(metrics, provenance),
    provenance,
  };
}

/** Live tokenized-gold panel + RWA leaderboard, or `null` if CMC is unavailable. */
export async function liveRwa(): Promise<Rwa | null> {
  const [latestRes, histRes, boardRes] = await Promise.allSettled([
    cmcGet("/v5/real-world-assets/quotes/latest", { symbol: "GOLD", convert: "USD" }, 300),
    cmcGet(
      "/v5/real-world-assets/quotes/historical",
      {
        symbol: "GOLD",
        time_start: lookbackStart(HISTORY_LOOKBACK_DAYS),
        interval: "daily",
        count: HISTORY_LOOKBACK_DAYS + 1,
      },
      6 * 3600,
    ),
    cmcGet(
      "/v5/real-world-assets/assets/list",
      { limit: 8, sort: "tokenized_volume_24h", sort_dir: "desc" },
      600,
    ),
  ]);

  const latestAssets =
    latestRes.status === "fulfilled" ? ((latestRes.value as { rwa_assets?: unknown[] })?.rwa_assets ?? []) : [];
  const latest = (latestAssets[0] ?? {}) as Record<string, unknown>;
  const hist = histRes.status === "fulfilled" ? await goldSeries() : [];

  const board =
    boardRes.status === "fulfilled" ? ((boardRes.value as { rwa_assets?: unknown[] })?.rwa_assets ?? []) : [];

  if (!Object.keys(latest).length && !hist.length && !board.length) return null;

  // Per-issuer rows, most valuable first, with each issuer's share of the total.
  const issuers: RwaIssuer[] = ((latest?.tokens as Array<Record<string, unknown>>) ?? [])
    .map((t) => ({
      symbol: String(t?.symbol ?? ""),
      name: String(t?.name ?? ""),
      issuer: String(t?.issuer_name ?? ""),
      price: round(num(t?.price), 2),
      marketCap: round(num(t?.market_cap), 0),
      volume24h: round(num(t?.volume_24h), 0),
      share: null,
    }))
    .sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));

  const totalCap = issuers.reduce((s, r) => s + (r.marketCap ?? 0), 0);
  for (const r of issuers) r.share = totalCap ? round((r.marketCap ?? 0) / totalCap, 4) : null;

  const leaderboard: RwaLeaderboardRow[] = board.map((a) => {
    const r = a as Record<string, unknown>;
    return {
      name: String(r?.name ?? ""),
      symbol: String(r?.symbol ?? ""),
      assetType: String(r?.asset_type ?? ""),
      marketCap: round(num(r?.tokenized_market_cap), 0),
      volume24h: round(num(r?.tokenized_volume_24h), 0),
      price: round(num(r?.average_tokenized_price), 2),
    };
  });

  const change30d =
    hist.length > LOOKBACK ? round(pctChange30(hist.map((h) => ({ value: h.price })), hist.length - 1), 2) : null;

  const quote = ((latest?.quotes as Array<Record<string, unknown>>) ?? [{}])[0] ?? {};

  return {
    source: "CoinMarketCap",
    asOf: dayOf(latest?.last_updated) || (hist.length ? hist[hist.length - 1].date : new Date().toISOString().slice(0, 10)),
    asset: {
      symbol: String(latest?.symbol ?? "GOLD"),
      name: String(latest?.name ?? "Gold"),
      assetType: String(latest?.asset_type ?? "commodity"),
      price: round(num(quote?.average_tokenized_price) ?? num(latest?.average_tokenized_price), 2),
      marketCap: round(num(latest?.tokenized_market_cap), 0),
      volume24h: round(num(latest?.tokenized_volume_24h), 0),
      change30d,
    },
    issuers,
    concentration: issuers.length ? issuers[0].share : null,
    leaderboard,
  };
}
