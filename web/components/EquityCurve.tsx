"use client";

import { useRef, useState } from "react";
import type { EquityPoint } from "@/lib/data";

const W = 760;
const H = 190;
const T = 14;
const B = 168;

/**
 * Equity from $10,000. Grey until the held-out split, emerald after.
 * The vertical scale is a fixed +-5% band around the start (widened only if the
 * curve leaves it), so a 0.4% move looks like a 0.4% move.
 */
export function EquityCurve({ equity, splitDate }: { equity: EquityPoint[]; splitDate?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  if (equity.length < 2) return null;

  const start = equity[0].value;
  const vals = equity.map((p) => p.value);
  const lo = Math.min(start * 0.95, ...vals);
  const hi = Math.max(start * 1.05, ...vals);
  const x = (i: number) => (W * i) / (equity.length - 1);
  const y = (v: number) => B - ((B - T) * (v - lo)) / (hi - lo);
  const si = splitDate ? Math.max(0, equity.findIndex((p) => p.date >= splitDate)) : equity.length - 1;
  const path = (pts: EquityPoint[], offset: number) =>
    "M " + pts.map((p, i) => `${x(i + offset).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" L ");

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
    <figure className="m-0">
      <div className="mb-2 flex items-baseline justify-between gap-4 text-sm">
        <span className="text-mist">{h ? h.date : "Equity from $10,000"}</span>
        <span className="text-bone">
          {fmt((h ?? end).value)} <span className="text-mist">({change((h ?? end).value)})</span>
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
        <line x1={0} x2={W} y1={y(start)} y2={y(start)} stroke="#2C303A" strokeDasharray="2 5" />
        {splitDate && (
          <>
            <rect x={x(si)} y={T - 10} width={W - x(si)} height={B - T + 10} fill="#10B981" fillOpacity={0.05} />
            <line x1={x(si)} x2={x(si)} y1={T - 10} y2={B} stroke="#10B981" strokeOpacity={0.5} strokeDasharray="3 4" />
          </>
        )}
        <path d={path(equity.slice(0, si + 1), 0)} fill="none" stroke="#8C93A0" strokeWidth={2} />
        <path d={path(equity.slice(si), si)} fill="none" stroke="#10B981" strokeWidth={2.4} />
        {hover != null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={T - 10} y2={B} stroke="#ECE8E1" strokeOpacity={0.35} />
            <circle cx={x(hover)} cy={y(equity[hover].value)} r={4.5} fill={hover >= si ? "#10B981" : "#8C93A0"} />
          </>
        )}
        <text x={0} y={H - 2} fontSize={12} fill="#8C93A0">
          {equity[0].date}
        </text>
        <text x={W} y={H - 2} fontSize={12} fill="#8C93A0" textAnchor="end">
          {end.date}
        </text>
      </svg>
      <figcaption className="mt-2 text-[13px] text-mist">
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
