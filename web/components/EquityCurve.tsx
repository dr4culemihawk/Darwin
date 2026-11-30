"use client";

import { useRef, useState } from "react";
import type { EquityPoint } from "@/lib/data";
import { useReveal } from "./ui/Reveal";

const W = 760;
const H = 220;
const T = 16;
const B = 192;

const GREY = "#8C93A0";
const EMERALD = "#10B981";

function lengthOf(pts: { x: number; y: number }[]) {
  return pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 1);
}

/**
 * Equity from $10,000. Grey until the held-out split, emerald after.
 * The vertical scale is a fixed +-5% band around the start (widened only if the
 * curve leaves it), so a 0.4% move looks like a 0.4% move. The line draws
 * itself once, when the reader first reaches it.
 */
export function EquityCurve({ equity, splitDate }: { equity: EquityPoint[]; splitDate?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const { ref: hostRef, inView } = useReveal<HTMLElement>();
  if (equity.length < 2) return null;

  const start = equity[0].value;
  const vals = equity.map((p) => p.value);
  const lo = Math.min(start * 0.95, ...vals);
  const hi = Math.max(start * 1.05, ...vals);
  const x = (i: number) => (W * i) / (equity.length - 1);
  const y = (v: number) => B - ((B - T) * (v - lo)) / (hi - lo);
  const si = splitDate ? Math.max(0, equity.findIndex((p) => p.date >= splitDate)) : equity.length - 1;

  const ptsOf = (from: number, to: number) =>
    equity.slice(from, to + 1).map((p, k) => ({ x: x(k + from), y: y(p.value) }));

  const line = (pts: { x: number; y: number }[]) =>
    "M " + pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ");

  const area = (pts: { x: number; y: number }[]) =>
    `${line(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${B} L ${pts[0].x.toFixed(1)} ${B} Z`;

  const before = ptsOf(0, Math.min(si, equity.length - 1));
  const after = ptsOf(Math.min(si, equity.length - 1), equity.length - 1);

  function locate(clientX: number) {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const i = Math.round(((clientX - box.left) / box.width) * (equity.length - 1));
    setHover(Math.min(equity.length - 1, Math.max(0, i)));
  }

  const h = hover != null ? equity[hover] : null;
  const end = equity[equity.length - 1];
  const fmt = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const change = (v: number) => {
    const c = (v / start - 1) * 100;
    return `${c >= 0 ? "+" : "−"}${Math.abs(c).toFixed(2)}%`;
  };

  return (
    <figure className="m-0" ref={hostRef}>
      <div className="mb-3 flex items-baseline justify-between gap-4 text-sm">
        <span className="text-mist">{h ? h.date : "Equity from $10,000"}</span>
        <span className="figure text-[17px] text-bone">
          {fmt((h ?? end).value)} <span className="text-[13px] text-mist">({change((h ?? end).value)})</span>
        </span>
      </div>

      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full touch-none select-none"
        role="img"
        aria-label={`Equity curve from ${equity[0].date} to ${end.date}, ending at ${fmt(end.value)}.`}
        tabIndex={0}
        onPointerMove={(e) => locate(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            setHover((cur) => {
              const base = cur ?? equity.length - 1;
              return Math.min(equity.length - 1, Math.max(0, base + (e.key === "ArrowRight" ? step : -step)));
            });
          }
        }}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id="equity-grey" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GREY} stopOpacity={0.14} />
            <stop offset="100%" stopColor={GREY} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="equity-emerald" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={EMERALD} stopOpacity={0.22} />
            <stop offset="100%" stopColor={EMERALD} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* the $10,000 line: the only reference the chart needs */}
        <line x1={0} x2={W} y1={y(start)} y2={y(start)} stroke="#3A3F4B" strokeDasharray="2 5" />

        {splitDate && (
          <>
            <rect x={x(si)} y={T - 12} width={W - x(si)} height={B - T + 12} fill={EMERALD} fillOpacity={0.05} />
            <line x1={x(si)} x2={x(si)} y1={T - 12} y2={B} stroke={EMERALD} strokeOpacity={0.45} strokeDasharray="3 4" />
          </>
        )}

        <path d={area(before)} fill="url(#equity-grey)" />
        <path d={area(after)} fill="url(#equity-emerald)" />

        <path
          d={line(before)}
          fill="none"
          stroke={GREY}
          strokeWidth={2}
          className={inView ? "curve-draw" : undefined}
          style={{ ["--len" as string]: lengthOf(before).toFixed(0) }}
        />
        <path
          d={line(after)}
          fill="none"
          stroke={EMERALD}
          strokeWidth={2.4}
          className={inView ? "curve-draw" : undefined}
          style={{ ["--len" as string]: lengthOf(after).toFixed(0), animationDelay: "0.55s" }}
        />

        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={T - 12} y2={B} stroke="#ECE8E1" strokeOpacity={0.35} />
            <circle cx={x(hover)} cy={y(equity[hover].value)} r={4.5} fill={hover >= si ? EMERALD : GREY} />
          </>
        )}

        <text x={0} y={H - 4} fontSize={12} fill="#8C93A0">
          {equity[0].date}
        </text>
        <text x={W} y={H - 4} fontSize={12} fill="#8C93A0" textAnchor="end">
          {end.date}
        </text>
      </svg>

      <figcaption className="mt-3 max-w-[70ch] text-[13px] leading-relaxed text-mist">
        {splitDate ? (
          <>
            The line turns <span className="text-emerald">emerald</span> where the held-out months begin, on {splitDate}.
            The scale is fixed at ±5% so small moves look small. Hover or use the arrow keys to read any day.
          </>
        ) : (
          "Hover or use the arrow keys to read any day."
        )}
      </figcaption>
    </figure>
  );
}
