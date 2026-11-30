import type { Generation } from "@/lib/data";

/**
 * The hero: fitness of every generation the GA bred. Grey dots are candidate
 * strategies scattered around the population mean; the gold line is the best
 * strategy of each generation, ending at the champion.
 *
 * Shapes are SVG; every text label is HTML positioned in percent so it stays
 * readable at phone widths instead of scaling down with the drawing.
 */

const W = 660;
const H = 320;
const PAD = { l: 8, r: 10, t: 26, b: 18 };

/** Deterministic PRNG so server and client render the same dots. */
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

/** "Dual-MA Trend Follower v2 #12 [fp] ret=..." -> ["Dual-MA Trend Follower v2", ...] */
function parents(best: string): string[] {
  return best
    .split(" [")[0]
    .split(/\s+x\s+/i)
    .map((p) => p.replace(/#\d+/g, "").replace(/ - /g, " ").trim())
    .filter(Boolean);
}

export function LineageChart({ history }: { history: Generation[] }) {
  const n = history.length;
  const fmax = Math.max(...history.map((h) => h.best_fitness)) * 1.08 || 1;
  const x = (i: number) => PAD.l + ((W - PAD.l - PAD.r) * i) / Math.max(1, n - 1);
  const y = (f: number) => H - PAD.b - ((H - PAD.t - PAD.b) * Math.max(0, f)) / fmax;
  const pctX = (v: number) => `${(v / W) * 100}%`;
  const pctY = (v: number) => `${(v / H) * 100}%`;

  const r = rng(7);
  const dots: { cx: number; cy: number; delay: number }[] = [];
  history.forEach((h, i) => {
    for (let k = 0; k < 13; k++) {
      const f = Math.max(0.012, Math.min(h.mean_fitness + gauss(r) * 0.11, h.best_fitness - 0.03));
      dots.push({ cx: x(i) + (r() - 0.5) * 30, cy: y(f), delay: 0.15 + i * 0.28 + k * 0.012 });
    }
  });

  const pts = history.map((h, i) => [x(i), y(h.best_fitness)] as const);
  const d = "M " + pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join(" L ");
  const area = `M ${pts[0][0].toFixed(1)} ${y(0).toFixed(1)} L ${pts
    .map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`)
    .join(" L ")} L ${pts[n - 1][0].toFixed(1)} ${y(0).toFixed(1)} Z`;
  const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 4);

  // Explain the biggest single jump: which new parent arrived by crossover.
  let jump = 1;
  for (let i = 1; i < n; i++) {
    if (history[i].best_fitness - history[i - 1].best_fitness > history[jump].best_fitness - history[jump - 1].best_fitness) jump = i;
  }
  // Names drift a little between generations ("Regime Filter" vs "Regime
  // Filtered"), so treat a name as already present if either is a prefix.
  const before = parents(history[jump - 1]?.best ?? "").map((p) => p.toLowerCase());
  const known = (p: string) => before.some((b) => b.startsWith(p) || p.startsWith(b));
  const newcomer = parents(history[jump]?.best ?? "").find((p) => !known(p.toLowerCase()));

  const ticks = [0, 0.25, 0.5, 0.75, 1].filter((t) => t <= fmax);
  const [cx, cy] = pts[n - 1];

  return (
    <figure className="m-0">
      <div className="relative ml-9">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="lineage-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0B90B" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#F0B90B" stopOpacity={0} />
            </linearGradient>
          </defs>

          {ticks.map((t) => (
            <line
              key={t}
              x1={0}
              x2={W}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? "#3A3F4B" : "#2C303A"}
              strokeWidth={1}
            />
          ))}

          {dots.map((p, i) => (
            <circle
              key={i}
              className="lineage-dot"
              style={{ animationDelay: `${p.delay.toFixed(2)}s` }}
              cx={p.cx.toFixed(1)}
              cy={p.cy.toFixed(1)}
              r={3.2}
              fill="#8C93A0"
              fillOpacity={0.42}
            />
          ))}

          <path d={area} fill="url(#lineage-wash)" stroke="none" />

          <path
            className="lineage-line"
            style={{ ["--len" as string]: len.toFixed(0) }}
            d={d}
            fill="none"
            stroke="#F0B90B"
            strokeWidth={2.75}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* The champion: a still centre with one ring of light around it. */}
          <circle className="lineage-halo" cx={cx} cy={cy} r={15} fill="#F0B90B" fillOpacity={0.14} />
          <circle className="lineage-late" cx={cx} cy={cy} r={6.5} fill="#F0B90B" />
        </svg>

        {ticks.map((t) => (
          <span
            key={t}
            className="absolute -left-9 w-7 -translate-y-1/2 text-right text-xs text-mist"
            style={{ top: pctY(y(t)) }}
          >
            {t.toFixed(2)}
          </span>
        ))}

        <span
          className="lineage-late absolute -translate-y-full whitespace-nowrap pb-4 text-sm text-bone"
          style={{ right: `${100 - (cx / W) * 100}%`, top: pctY(cy) }}
        >
          the champion
        </span>

        {newcomer && (
          <span
            className="lineage-late absolute hidden max-w-[46%] pl-3 pt-4 text-xs leading-snug text-mist sm:block"
            style={{ left: pctX(pts[jump][0]), top: pctY(pts[jump][1]) }}
          >
            generation {jump}: crossed with {newcomer}
          </span>
        )}
      </div>

      <div className="relative ml-9 mt-3 h-5 text-xs text-mist">
        {history.map((h, i) => (
          <span key={h.generation} className="absolute -translate-x-1/2" style={{ left: pctX(x(i)) }}>
            {i}
          </span>
        ))}
      </div>

      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-rule/60 pt-4 text-[13px] text-mist">
        <span className="flex flex-wrap gap-x-5 gap-y-1">
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-mist/60" /> a candidate strategy
          </span>
          <span className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> the best of each generation
          </span>
        </span>
        <span>fitness score by generation</span>
      </figcaption>

      <p className="sr-only">
        Over {n} generations the best strategy&apos;s fitness rose from {history[0].best_fitness.toFixed(2)} to{" "}
        {history[n - 1].best_fitness.toFixed(2)}, while the population average rose from{" "}
        {history[0].mean_fitness.toFixed(2)} to {history[n - 1].mean_fitness.toFixed(2)}.
      </p>
    </figure>
  );
}
