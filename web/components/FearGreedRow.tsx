"use client";

import { useEffect, useState } from "react";
import type { FearGreed } from "@/lib/data";

/** Fear & Greed as one reading row: the exported value, upgraded live when the
 *  server-side CMC fetch answers. */
export function FearGreedRow({ fg }: { fg: FearGreed }) {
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
  return (
    <tr>
      <td className="border-t border-rule py-3 pr-4 align-top">
        <span className="text-bone">Fear &amp; Greed</span>
        <span className="mt-0.5 block text-[13px] text-mist">
          {cls}
          {live ? ", live now" : ", at the last data export"}
        </span>
      </td>
      <td className="border-t border-rule py-3 text-right align-top text-bone">{value ?? "n/a"} / 100</td>
    </tr>
  );
}
