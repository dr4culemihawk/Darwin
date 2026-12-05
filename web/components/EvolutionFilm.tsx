"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Generation } from "@/lib/data";

/**
 * The hero, played as a short film of the genetic algorithm.
 *
 * Each generation is one "scene" of three beats:
 *   1. spawn    — children fly out of last generation's best strategy
 *   2. select   — the weak dim and sink, the survivors light up
 *   3. advance  — the gold line climbs to this generation's best
 *
 * It autoplays once when it reaches the screen, and has video controls
 * (play/pause, replay, a scrubber) so the reader can rewind any generation.
 * With reduced motion it opens on the final frame and never autoplays.
 */

const W = 660;
const H = 320;
const PAD = { l: 14, r: 16, t: 26, b: 18 };
const PER_GEN = 1.15; // seconds per generation
const KIDS = 13;
const SURVIVORS = 5;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}
function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
}
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);
const easeInOut = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** "Dual-MA Trend Follower v2 #12 [fp] ret=..." -> ["Dual-MA Trend Follower v2", ...] */
function parents(best: string): string[] {
  return best
    .split(" [")[0]
    .split(/\s+x\s+/i)
    .map((p) => p.replace(/#\d+/g, "").replace(/ - /g, " ").trim())
    .filter(Boolean);
}

export function EvolutionFilm({ history }: { history: Generation[] }) {
  const n = history.length;
  const total = n; // timeline runs 0 → n (each generation owns one unit)
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const last = useRef(0);

  /* ---------- static geometry ---------- */
  const g = useMemo(() => {
    const fmax = Math.max(...history.map((h) => h.best_fitness)) * 1.1 || 1;
    const x = (i: number) => PAD.l + ((W - PAD.l - PAD.r) * i) / Math.max(1, n - 1);
    const y = (f: number) => H - PAD.b - ((H - PAD.t - PAD.b) * Math.max(0, f)) / fmax;
    const pts = history.map((h, i) => [x(i), y(h.best_fitness)] as const);

    const r = rng(7);
    const gens = history.map((h, i) => {
      const kids = Array.from({ length: KIDS }, () => {
        const f = Math.max(0.012, Math.min(h.mean_fitness + gauss(r) * 0.11, h.best_fitness - 0.03));
        const jitter = (r() - 0.5) * 30;
        return { f, cx: clamp(x(i) + jitter, PAD.l, W - PAD.r), cy: y(f), wobble: r() };
      });
      const ranked = [...kids].map((k, idx) => ({ idx, f: k.f })).sort((a, b) => b.f - a.f);
      const alive = new Set(ranked.slice(0, SURVIVORS).map((k) => k.idx));
      return kids.map((k, idx) => ({ ...k, alive: alive.has(idx) }));
    });

    let jump = 1;
    for (let i = 1; i < n; i++) {
      if (history[i].best_fitness - history[i - 1].best_fitness > history[jump].best_fitness - history[jump - 1].best_fitness) jump = i;
    }
    const captions = history.map((h, i) => {
      if (i === 0) return `Claude writes ${KIDS} starting strategies from CoinMarketCap data`;
      const before = parents(history[i - 1].best).map((p) => p.toLowerCase());
      const known = (p: string) => before.some((b) => b.startsWith(p) || p.startsWith(b));
      const newcomer = parents(h.best).find((p) => !known(p.toLowerCase()));
      if (newcomer) return `Crossed with ${newcomer}`;
      return h.best_fitness > history[i - 1].best_fitness ? "Survivors bred, the child beats its parents" : "No child beats the leader, it survives";
    });
    const ticks = [0, 0.25, 0.5, 0.75, 1].filter((v) => v <= fmax);
    return { x, y, pts, gens, jump, captions, ticks, fmax };
  }, [history, n]);

  /* ---------- playback ---------- */
  const tick = useCallback(
    (now: number) => {
      const dt = last.current ? (now - last.current) / 1000 : 0;
      last.current = now;
      setT((cur) => {
        const next = cur + dt / PER_GEN;
        if (next >= total) {
          setPlaying(false);
          return total;
        }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    },
    [total],
  );

  useEffect(() => {
    if (!playing) return;
    last.current = 0;
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, tick]);

  /* Autoplay once, when the film is on screen. Reduced motion: final frame. */
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setT(total);
      setStarted(true);
      return;
    }
    const el = host.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setT(total);
      setStarted(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setStarted(true);
          setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [total]);

  const toggle = () => {
    if (t >= total) setT(0);
    setStarted(true);
    setPlaying((p) => !(p && t < total));
  };

  /* ---------- frame state ---------- */
  const shown = started ? t : 0;
  const gi = Math.min(n - 1, Math.floor(shown)); // current generation
  const local = clamp(shown - gi); // progress within it
  const done = shown >= total;

  // Gold line: reaches pts[i] when generation i finishes its "advance" beat.
  const lineTo = (() => {
    const beat = clamp((local - 0.62) / 0.38);
    const reach = gi === 0 ? 0 : gi - 1 + easeInOut(beat);
    const k = done ? n - 1 : Math.max(0, reach);
    const full = Math.floor(k);
    const frac = k - full;
    const out: [number, number][] = g.pts.slice(0, full + 1).map((p) => [p[0], p[1]]);
    if (full < n - 1 && frac > 0) {
      const a = g.pts[full];
      const b = g.pts[full + 1];
      out.push([lerp(a[0], b[0], frac), lerp(a[1], b[1], frac)]);
    }
    return out;
  })();
  const lineD = lineTo.length ? "M " + lineTo.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(" L ") : "";
  const head = lineTo[lineTo.length - 1] ?? g.pts[0];
  const areaD = lineTo.length > 1
    ? `M ${lineTo[0][0]} ${g.y(0)} L ${lineTo.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(" L ")} L ${head[0]} ${g.y(0)} Z`
    : "";

  const fitnessNow = (() => {
    const i = Math.min(n - 1, Math.max(0, lineTo.length - 1));
    if (done) return history[n - 1].best_fitness;
    const a = history[Math.max(0, gi - 1)].best_fitness;
    const b = history[gi].best_fitness;
    return gi === 0 ? history[0].best_fitness * easeOut(clamp(local / 0.6)) : lerp(a, b, easeInOut(clamp((local - 0.62) / 0.38))) || history[i].best_fitness;
  })();

  const caption = done ? "The champion: the best strategy after every generation" : g.captions[gi];
  const [cx, cy] = g.pts[n - 1];

  return (
    <figure className="m-0" ref={host}>
      {/* HUD: the generation counter and live fitness, like a broadcast lower third. */}
      <div className="mb-4 flex items-end justify-between gap-4 pl-9">
        <div className="min-w-0">
          <p className="text-[13px] text-mist">
            Generation <span className="figure text-bone">{done ? n - 1 : gi}</span>
            <span className="text-mist"> of {n - 1}</span>
          </p>
          <p key={caption} className="film-caption mt-1 min-h-[2.7em] text-[15px] leading-snug text-bone sm:min-h-0 sm:truncate">
            {caption}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[13px] text-mist">Best fitness</p>
          <p className="figure text-[1.6rem] leading-none text-gold">{fitnessNow.toFixed(3)}</p>
        </div>
      </div>

      <div className="relative ml-9">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="film-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0B90B" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#F0B90B" stopOpacity={0} />
            </linearGradient>
            <radialGradient id="film-glow">
              <stop offset="0%" stopColor="#F0B90B" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#F0B90B" stopOpacity={0} />
            </radialGradient>
          </defs>

          {g.ticks.map((v) => (
            <line key={v} x1={0} x2={W} y1={g.y(v)} y2={g.y(v)} stroke={v === 0 ? "#3A3F4B" : "#2C303A"} strokeWidth={1} />
          ))}

          {/* A scanning column marks the generation on screen. */}
          {!done && started && (
            <rect
              x={g.x(gi) - 22}
              y={PAD.t - 10}
              width={44}
              height={H - PAD.t - PAD.b + 10}
              rx={8}
              fill="#ECE8E1"
              fillOpacity={0.035 * (1 - Math.abs(local - 0.4))}
            />
          )}

          {areaD && <path d={areaD} fill="url(#film-wash)" />}

          {g.gens.map((kids, i) =>
            kids.map((k, j) => {
              if (!started || i > gi) return null;
              const isNow = i === gi && !done;
              const spawn = isNow ? easeOut(clamp((local - j * 0.012) / 0.34)) : 1;
              const select = isNow ? clamp((local - 0.34) / 0.26) : 1;
              const [ox, oy] = i === 0 ? [k.cx, g.y(0)] : g.pts[i - 1];
              const px = lerp(ox, k.cx, spawn);
              const py = lerp(oy, k.cy, spawn) + (k.alive ? 0 : 6 * select);
              const old = i < gi || done;
              const opacity = k.alive
                ? old ? 0.5 : lerp(0.55, 0.95, select)
                : old ? 0.13 : lerp(0.55, 0.13, select);
              const fill = k.alive && !old && select > 0 ? "#F6CF55" : "#8C93A0";
              const r = k.alive && !old ? 3.2 + 1.6 * Math.sin(Math.PI * select) : 3.2;
              return <circle key={`${i}-${j}`} cx={px.toFixed(1)} cy={py.toFixed(1)} r={r} fill={fill} fillOpacity={opacity * spawn} />;
            }),
          )}

          {lineD && (
            <path d={lineD} fill="none" stroke="#F0B90B" strokeWidth={2.75} strokeLinejoin="round" strokeLinecap="round" />
          )}

          {/* Every best-of-generation point the line has already reached. */}
          {lineTo.slice(0, Math.min(lineTo.length, n)).map(([a, b], i) =>
            i < lineTo.length - 1 || done ? <circle key={i} cx={a} cy={b} r={3.4} fill="#16181D" stroke="#F0B90B" strokeWidth={1.6} /> : null,
          )}

          {/* The moving head of the line, glowing. */}
          {started && !done && <circle cx={head[0]} cy={head[1]} r={18} fill="url(#film-glow)" />}

          {done && (
            <>
              <circle cx={cx} cy={cy} r={22} fill="url(#film-glow)" className="champion-pulse" />
              <circle cx={cx} cy={cy} r={6.5} fill="#F0B90B" />
            </>
          )}
        </svg>

        {g.ticks.map((v) => (
          <span key={v} className="absolute -left-9 w-7 -translate-y-1/2 text-right text-xs text-mist" style={{ top: `${(g.y(v) / H) * 100}%` }}>
            {v.toFixed(2)}
          </span>
        ))}

        {done && (
          // Position on the outer span, animate the inner one: the caption-in
          // animation sets transform, which would cancel -translate-y-full.
          <span
            className="absolute -translate-y-full whitespace-nowrap pb-6 text-sm text-bone"
            style={{ right: `${100 - (cx / W) * 100}%`, top: `${(cy / H) * 100}%` }}
          >
            <span className="film-caption block">the champion</span>
          </span>
        )}
      </div>

      {/* Video controls: play/pause and a scrubber with one stop per generation. */}
      <div className="ml-9 mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the evolution" : done ? "Replay the evolution" : "Play the evolution"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rule text-bone transition-colors duration-300 hover:border-gold hover:text-gold"
        >
          {playing ? (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx="0.8" fill="currentColor" /><rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8" fill="currentColor" /></svg>
          ) : done ? (
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2.5 7a4.5 4.5 0 1 0 1.4-3.3M2.5 2v2.7h2.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z" fill="currentColor" /></svg>
          )}
        </button>

        <div className="relative flex-1">
          <div className="relative h-1 rounded-full bg-rule">
            <div className="absolute inset-y-0 left-0 rounded-full bg-gold" style={{ width: `${(shown / total) * 100}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={total}
            step={0.01}
            value={shown}
            aria-label="Scrub through the generations"
            aria-valuetext={`Generation ${done ? n - 1 : gi} of ${n - 1}`}
            onChange={(e) => {
              setStarted(true);
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            className="film-scrub absolute inset-x-0 -top-2 h-5 w-full cursor-pointer"
          />
          <div className="relative mt-2 h-4 text-xs text-mist">
            {history.map((h, i) => (
              <button
                key={h.generation}
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setStarted(true);
                  setPlaying(false);
                  setT(i + 0.999);
                }}
                className={`absolute -translate-x-1/2 transition-colors duration-300 hover:text-bone ${i <= gi || done ? "text-bone" : ""}`}
                style={{ left: `${((i + 0.5) / total) * 100}%` }}
              >
                {i}
              </button>
            ))}
          </div>
        </div>
      </div>

      <figcaption className="ml-9 mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-rule/60 pt-4 text-[13px] text-mist">
        <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-mist/60" /> a candidate strategy</span>
        <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-gold-soft" /> a survivor</span>
        <span className="flex items-center gap-2"><span className="h-0.5 w-3 rounded-full bg-gold" /> the best of each generation</span>
      </figcaption>

      <p className="sr-only">
        Over {n} generations the best strategy&apos;s fitness rose from {history[0].best_fitness.toFixed(2)} to{" "}
        {history[n - 1].best_fitness.toFixed(2)}, while the population average rose from {history[0].mean_fitness.toFixed(2)} to{" "}
        {history[n - 1].mean_fitness.toFixed(2)}.
      </p>
    </figure>
  );
}
