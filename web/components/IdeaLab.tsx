"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Indicator as DataIndicator } from "@/lib/data";
import { joinList, leafText, simplifiedLeaves, type CondNode } from "@/lib/rules";
import { normalize, validate, type Spec } from "@/lib/engine/spec";
import type { Metrics } from "@/lib/engine/backtest";
import { buyAndHold, evolve, onTest, parseMarket, selectByValidation, threeWaySplit, type MarketFile } from "@/lib/engine/evolve";

const EXAMPLES = [
  "Buy when everyone is scared and prices start turning up. Sell when people get greedy.",
  "Ride strong uptrends, and get out fast when a coin drops 5%.",
  "Only buy when crypto is beating gold and Bitcoin dominance is falling.",
];

type Phase = "idle" | "asking" | "evolving" | "done" | "error";

interface Gen {
  generation: number;
  best: number;
  fits: number[];
}

interface Outcome {
  idea: Metrics;
  evolved: Metrics;
  hold: { totalReturn: number; maxDrawdown: number };
  evolvedSpec: Spec;
  pickedOriginal: boolean;
  trainFrom: string;
  t1: string;
  t2: string;
  to: string;
}

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const pct = (v: number, d = 1) => {
  const p = Math.abs(v * 100).toFixed(d);
  return v > 0 ? `+${p}%` : v < 0 ? `−${p}%` : `${(0).toFixed(d)}%`;
};

let marketCache: Promise<MarketFile> | null = null;
const loadMarket = () => (marketCache ??= fetch("/data/market.json").then((r) => {
  if (!r.ok) throw new Error("The market data file is missing. Run the data export first.");
  return r.json();
}));

function rulesText(spec: Spec) {
  const inds = spec.indicators as unknown as DataIndicator[];
  const e = simplifiedLeaves(spec.entry as CondNode);
  const x = simplifiedLeaves(spec.exit as CondNode);
  return {
    buy: joinList(e.leaves.map((l) => leafText(l, inds, "present")), e.mode === "all" ? "and" : "or"),
    sell: joinList(x.leaves.map((l) => leafText(l, inds, "present")), x.mode === "all" ? "and" : "or"),
  };
}

function verdict(o: Outcome): { text: string; good: boolean } {
  const best = o.evolved.totalReturn >= o.idea.totalReturn ? o.evolved : o.idea;
  const which = best === o.evolved && !o.pickedOriginal ? "The evolved version" : "Your original idea";
  if (best.numTrades === 0) return { text: "It never traded on the unseen months: its rules never all agreed. Try loosening them.", good: false };
  if (best.totalReturn > o.hold.totalReturn && best.totalReturn > 0)
    return { text: `${which} made money on months it never saw, and beat simply holding the coins.`, good: true };
  if (best.totalReturn > 0)
    return { text: `${which} made money on months it never saw, but simply holding the coins made more.`, good: true };
  if (Math.abs(best.maxDrawdown) < Math.abs(o.hold.maxDrawdown) && best.totalReturn > o.hold.totalReturn)
    return { text: `It lost a little on the unseen months, but far less than holding the coins.`, good: true };
  return { text: "It didn't survive the months it never saw. Most ideas don't, and that's the point of testing them.", good: false };
}

function Bar({ label, m, scale, tone }: { label: string; m: { totalReturn: number; maxDrawdown: number; numTrades?: number }; scale: number; tone: "gold" | "emerald" | "mist" }) {
  const w = Math.min(100, (Math.abs(m.totalReturn) / scale) * 100);
  const color = tone === "gold" ? "bg-gold" : tone === "emerald" ? "bg-emerald" : "bg-mist/60";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-[15px]">
        <span className="text-bone">{label}</span>
        <span className="figure text-bone">
          {pct(m.totalReturn)}
          <span className="ml-3 text-[13px] text-mist">worst dip {pct(m.maxDrawdown).replace("+", "")}</span>
          {m.numTrades != null && <span className="ml-3 text-[13px] text-mist">{m.numTrades} trades</span>}
        </span>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-rule/70">
        <span className="absolute inset-y-0 left-1/2 w-px bg-mist/40" aria-hidden="true" />
        <motion.span
          initial={{ width: 0 }}
          animate={{ width: `${w / 2}%` }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          className={`absolute inset-y-0 rounded-full ${m.totalReturn < 0 ? "right-1/2 bg-loss/80" : `left-1/2 ${color}`}`}
        />
      </div>
    </div>
  );
}

export function IdeaLab() {
  const [idea, setIdea] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [spec, setSpec] = useState<Spec | null>(null);
  const [plain, setPlain] = useState("");
  const [gens, setGens] = useState<Gen[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [practice, setPractice] = useState(false);
  const run = useRef(0);

  async function go(text = idea) {
    const id = ++run.current;
    setPhase("asking");
    setError("");
    setSpec(null);
    setGens([]);
    setOutcome(null);
    try {
      const [res, market] = await Promise.all([
        fetch("/api/idea", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: text }) }),
        loadMarket(),
      ]);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `The server answered ${res.status}. Try again.`);
      if (id !== run.current) return;
      // Fill defaults and re-check here too, so the browser never trusts the wire.
      const seed = normalize(json.spec);
      validate(seed);
      setSpec(seed);
      setPlain(json.plain || "");
      setPractice(market.source !== "cmc_quotes");

      const { data, signals } = parseMarket(market);
      const w = threeWaySplit(data, signals);
      setPhase("evolving");

      // Evolve on the training months only, one generation per animation beat.
      const it = evolve(seed, w.train.data, w.train.signals);
      let evaluated: Spec[] = [seed];
      for (;;) {
        await new Promise((r) => setTimeout(r, 420));
        if (id !== run.current) return;
        const step = it.next();
        if (step.done) {
          evaluated = step.value.evaluated;
          break;
        }
        const g = step.value;
        setGens((cur) => [...cur, { generation: g.generation, best: g.best.fitness, fits: g.population.map((p) => p.fitness) }]);
      }

      // Pick the child that holds up on validation months, as the real engine
      // does. The original idea is a candidate too, so evolution can't make the
      // pick worse on validation than doing nothing.
      const pick = selectByValidation([seed, ...evaluated], w);
      const tl = Object.values(data)[0].t;
      setOutcome({
        idea: onTest(seed, w).metrics,
        evolved: onTest(pick.spec, w).metrics,
        hold: buyAndHold(w.test.data, seed.universe, w.t2),
        evolvedSpec: pick.spec,
        pickedOriginal: JSON.stringify(pick.spec.entry) === JSON.stringify(seed.entry) && JSON.stringify(pick.spec.risk) === JSON.stringify(seed.risk) && JSON.stringify(pick.spec.exit) === JSON.stringify(seed.exit) && JSON.stringify(pick.spec.indicators) === JSON.stringify(seed.indicators),
        trainFrom: day(tl[0]),
        t1: day(w.t1),
        t2: day(w.t2),
        to: day(tl[tl.length - 1]),
      });
      setPhase("done");
    } catch (e) {
      if (id !== run.current) return;
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setPhase("error");
    }
  }

  const busy = phase === "asking" || phase === "evolving";
  const rules = spec ? rulesText(spec) : null;
  const evolvedRules = outcome ? rulesText(outcome.evolvedSpec) : null;
  const fmax = Math.max(0.05, ...gens.flatMap((g) => g.fits));
  const fmin = Math.min(0, ...gens.flatMap((g) => g.fits));
  const scale = outcome ? Math.max(0.02, Math.abs(outcome.idea.totalReturn), Math.abs(outcome.evolved.totalReturn), Math.abs(outcome.hold.totalReturn)) : 1;
  const v = outcome ? verdict(outcome) : null;

  return (
    <div className="rounded-2xl border border-rule bg-basalt-raised/50 p-6 sm:p-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) go();
        }}
      >
        <label htmlFor="idea-text" className="text-base font-medium text-bone">
          Describe a trading idea in your own words
        </label>
        <textarea
          id="idea-text"
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder="For example: buy when people are scared and prices start turning up."
          className="mt-3 w-full resize-none rounded-xl border border-rule bg-basalt-sunk/70 px-4 py-3 text-[15px] leading-relaxed text-bone placeholder:text-mist/60 focus:border-gold/70 focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={busy}
              onClick={() => {
                setIdea(ex);
                go(ex);
              }}
              className="rounded-full border border-rule px-3 py-1.5 text-left text-[13px] text-mist transition-colors duration-300 hover:border-mist hover:text-bone disabled:opacity-50"
            >
              {ex}
            </button>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="submit"
            disabled={busy || idea.trim().length < 8}
            className="group relative overflow-hidden rounded-lg bg-gold px-5 py-3 text-[15px] font-medium text-basalt transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_36px_-10px_rgba(240,185,11,0.6)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            <span className="relative z-10">{phase === "asking" ? "Writing the rules…" : phase === "evolving" ? "Evolving…" : "Evolve my idea"}</span>
            <span aria-hidden="true" className="cta-sheen absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
          </button>
          <p className="text-[13px] text-mist">Claude writes the rules. The evolution and the test run in your browser, on CoinMarketCap data.</p>
        </div>
      </form>

      <div aria-live="polite">
        {error && (
          <p role="alert" className="mt-6 border-l-2 border-loss pl-4 text-[15px] text-bone">
            {error}
          </p>
        )}

        <AnimatePresence>
          {spec && rules && (
            <motion.div key="rules" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 border-t border-rule pt-6">
              <p className="text-[13px] text-mist">Step 1 · Claude turned your idea into rules</p>
              {plain && <p className="mt-2 max-w-[60ch] font-serif text-[1.25rem] leading-snug text-bone">{plain}</p>}
              <div className="mt-4 grid gap-4 text-[15px] sm:grid-cols-2">
                <p><span className="text-emerald">Buys when </span><span className="text-bone">{rules.buy}.</span></p>
                <p><span className="text-loss">Sells when </span><span className="text-bone">{rules.sell}.</span></p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {gens.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-8 border-t border-rule pt-6">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[13px] text-mist">
                Step 2 · Breeding {gens.length} of 6 generations on the first 60% of the year
                {outcome && `, then picking the child that held up best on ${outcome.t1} to ${outcome.t2}`}
              </p>
              <p className="figure shrink-0 whitespace-nowrap text-[15px] text-gold">fitness {gens[gens.length - 1].best.toFixed(3)}</p>
            </div>
            <svg viewBox="0 0 600 140" className="mt-3 block h-auto w-full overflow-visible" aria-hidden="true">
              <line x1="0" x2="600" y1={130 - ((0 - fmin) / (fmax - fmin)) * 120} y2={130 - ((0 - fmin) / (fmax - fmin)) * 120} stroke="#2C303A" />
              {gens.map((g, gi) =>
                g.fits.map((f, k) => (
                  <motion.circle
                    key={`${gi}-${k}`}
                    initial={{ opacity: 0, cy: 130 }}
                    animate={{ opacity: f === g.best ? 0.95 : 0.4, cy: 130 - ((f - fmin) / (fmax - fmin)) * 120 }}
                    transition={{ duration: 0.5, delay: k * 0.015 }}
                    cx={30 + gi * 108 + ((k % 7) - 3) * 5}
                    r={f === g.best ? 4 : 2.8}
                    fill={f === g.best ? "#F6CF55" : "#8C93A0"}
                  />
                )),
              )}
              <motion.polyline
                fill="none"
                stroke="#F0B90B"
                strokeWidth={2.5}
                strokeLinejoin="round"
                points={gens.map((g, gi) => `${30 + gi * 108},${130 - ((g.best - fmin) / (fmax - fmin)) * 120}`).join(" ")}
              />
            </svg>
          </motion.div>
        )}

        {outcome && v && evolvedRules && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mt-8 border-t border-rule pt-6">
            <p className="text-[13px] text-mist">
              Step 3 · The exam: {outcome.t2} to {outcome.to}, months nothing was tuned on
            </p>
            <p className={`mt-2 max-w-[56ch] font-serif text-[1.5rem] leading-snug ${v.good ? "text-emerald" : "text-bone"}`}>{v.text}</p>
            <div className="mt-6 space-y-5">
              <Bar label="Your idea, as Claude wrote it" m={outcome.idea} scale={scale} tone="gold" />
              <Bar
                label={outcome.pickedOriginal ? "Darwin's pick: no child beat your original" : "Darwin's pick after evolution"}
                m={outcome.evolved}
                scale={scale}
                tone="emerald"
              />
              <Bar label="Simply holding all the coins" m={outcome.hold} scale={scale} tone="mist" />
            </div>
            <details className="group mt-6 text-[15px]">
              <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-mist transition-colors hover:text-bone">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="transition-transform duration-300 group-open:rotate-90">
                  <path d="M3 1.5 6.5 5 3 8.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                The evolved rules
              </summary>
              <div className="details-body mt-3 grid gap-3 border-l border-rule pl-4 sm:grid-cols-2">
                <p><span className="text-emerald">Buys when </span><span className="text-bone">{evolvedRules.buy}.</span></p>
                <p><span className="text-loss">Sells when </span><span className="text-bone">{evolvedRules.sell}.</span></p>
              </div>
            </details>
            <p className="mt-5 max-w-[64ch] text-[13px] leading-relaxed text-mist">
              Evolution only saw {outcome.trainFrom} to {outcome.t1}; the pick was made on {outcome.t1} to {outcome.t2}. The exam uses the months after, with the same fees,
              stops and rules as the champion&apos;s backtest. A good result here is a lead to investigate, not advice to trade.
              {practice && " This copy of the site is running on practice data, not live CoinMarketCap prices."}
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
