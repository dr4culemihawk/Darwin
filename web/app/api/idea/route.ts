import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { data } from "@/lib/data";
import { SYSTEM, extractJson } from "@/lib/llm";
import { normalize, validate } from "@/lib/engine/spec";

/**
 * "Try your own idea": Claude turns a plain-language trading idea into a
 * StrategySpec. Only the translation happens here. The backtest and the
 * evolution run in the visitor's browser on the exported CMC data, with a
 * port of the Python backtester that matches it to floating-point precision.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = process.env.DARWIN_MODEL || "claude-opus-5-5";
const BASE_URL = process.env.ANTHROPIC_BASE_URL || undefined;
const SUPPORTS_FALLBACK = !BASE_URL && /^claude-(opus-5|fable-5|sonnet-5-5)/.test(MODEL);
const MAX_IDEA = 300;

// Soft limits per warm instance, so a public endpoint can't burn the key.
const HITS = new Map<string, number[]>();
const GLOBAL: number[] = [];
function limited(ip: string): string | null {
  const now = Date.now();
  const mine = (HITS.get(ip) || []).filter((t) => now - t < 60_000);
  mine.push(now);
  HITS.set(ip, mine);
  while (GLOBAL.length && now - GLOBAL[0] > 3_600_000) GLOBAL.shift();
  GLOBAL.push(now);
  if (mine.length > 4) return "Too many ideas in a minute. Wait a moment and try again.";
  if (GLOBAL.length > 300) return "Darwin has had a lot of ideas this hour. Try again later.";
  return null;
}

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Idea mode is offline: the server has no Claude key configured." }, { status: 503 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const why = limited(ip);
  if (why) return NextResponse.json({ error: why }, { status: 429 });

  const body = await req.json().catch(() => ({}));
  const idea = String(body?.idea ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_IDEA);
  if (idea.length < 8) {
    return NextResponse.json({ error: "Describe the idea in a few more words, for example when to buy and when to sell." }, { status: 400 });
  }

  const universe = data.meta.universe;
  const prompt = `A trader describes a strategy idea in their own words:

<idea>${idea}</idea>

Turn it into ONE StrategySpec that captures the idea as faithfully as the DSL allows.
- universe must be exactly ${JSON.stringify(universe)}, timeframe "1d".
- Keep the trader's intent; fill gaps (exits, risk rules) with sensible defaults.
- If part of the idea can't be expressed, approximate it and say what you changed in "rationale".
- If the text is not a trading idea, build a simple, sensible trend strategy and say so in "rationale".
- Add a field "plain": one short sentence, in everyday words a non-trader understands, that says when it buys and when it sells.

Output a single JSON object. JSON only.`;

  try {
    const client = new Anthropic({ apiKey: key, baseURL: BASE_URL });
    const params = {
      model: MODEL,
      max_tokens: 6000,
      output_config: { effort: "low" as const },
      system: SYSTEM,
      messages: [{ role: "user" as const, content: prompt }],
    };
    const msg = SUPPORTS_FALLBACK
      ? await client.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-06-01"], fallbacks: [{ model: "claude-opus-4-8" }] })
      : await client.messages.create(params);

    if (msg.stop_reason === "refusal") return NextResponse.json({ error: "Claude declined to turn that into a strategy. Try rewording it." }, { status: 502 });
    if (msg.stop_reason === "max_tokens") return NextResponse.json({ error: "Claude ran out of room before finishing. Try a shorter idea." }, { status: 502 });

    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const raw = extractJson(text) as Record<string, unknown>;
    const spec = normalize({ ...raw, universe, timeframe: "1d" });
    validate(spec);
    return NextResponse.json({ spec, plain: typeof raw.plain === "string" ? raw.plain : "", model: msg.model });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Turning the idea into rules failed.";
    return NextResponse.json({ error: `Claude's rules didn't pass the strategy checks (${message}). Try again or reword the idea.` }, { status: 502 });
  }
}
