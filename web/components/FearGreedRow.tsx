"use client";

import { useEffect, useState } from "react";
import type { FearGreed } from "@/lib/data";

/** Fear & Greed as one reading row with a meter: the exported value, upgraded
 *  live when the server-side CMC fetch answers. */
export function FearGreedRow({ fg, index = 0 }: { fg: FearGreed; index?: number }) {
  const [live, setLive] = useState<{ value: number; classification: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/sentiment")
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j?.live && Number.isFinite(j.value)) setLive({ value: j.value, classification: j.classification });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const value = live?.value ?? fg.value;
  const cls = live?.classification ?? fg.classification;
  const pos = Math.min(100, Math.max(0, value ?? 50));
  return (
    <tr className="stagger-row" style={{ ["--i" as string]: index }}>
      <td className="border-t border-rule py-3.5 pl-1 pr-4 align-top">
        <span className="text-bone">Fear &amp; Greed</span>
        <span className="mt-0.5 block text-[13px] text-mist">
          {cls}
          {live ? ", live now" : ", at the last data export"}
        </span>
        {value != null && (
          <span className="relative mt-3 block h-1.5 w-full max-w-[16rem] rounded-full bg-gradient-to-r from-loss/80 via-mist/40 to-emerald/80" aria-hidden="true">
            <span className="fg-marker absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-basalt bg-bone" style={{ left: `${pos}%` }} />
          </span>
        )}
      </td>
      <td className="figure border-t border-rule py-3.5 pr-1 text-right align-top text-bone">
        <span className="value-roll inline-block">{value ?? "n/a"} / 100</span>
      </td>
    </tr>
  );
}
