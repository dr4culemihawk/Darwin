"use client";

import type { Rwa } from "@/lib/data";
import { useReveal } from "./ui/Reveal";

function money(v: number | null) {
  if (v == null) return "n/a";
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

/** Tokenized gold: who issues it and how concentrated it is. */
export function TokenizedGold({
  rwa,
  price: regimePrice,
  change30d,
}: {
  rwa: Rwa;
  /** The same gold price the market table shows, so the page never disagrees with itself. */
  price?: number | null;
  change30d?: number | null;
}) {
  const a = rwa.asset;
  const issuers = rwa.issuers.filter((i) => (i.marketCap ?? 0) > 0);
  const price = regimePrice ?? a.price;
  const change = change30d ?? a.change30d;
  const { ref, inView } = useReveal<HTMLDivElement>();

  return (
    <div ref={ref}>
      <h3 className="font-serif text-[1.375rem] leading-tight text-bone">Tokenized gold, the safe haven on-chain</h3>
      <p className="mt-2 max-w-[62ch] leading-relaxed text-mist">
        {money(a.marketCap)} of gold is held as tokens, at{" "}
        {price != null ? price.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "n/a"} an ounce
        {change != null && (
          <>
            , {change >= 0 ? "up" : "down"} {Math.abs(change).toFixed(1)}% in 30 days
          </>
        )}
        . When gold outruns crypto, Darwin reads the market as defensive.
      </p>

      <ul className="mt-6 space-y-4">
        {issuers.map((i, idx) => {
          const share = (i.share ?? 0) * 100;
          return (
            <li key={`${i.symbol}-${i.issuer}`} className="group">
              <div className="flex items-baseline justify-between gap-4 text-[15px]">
                <span className="min-w-0">
                  <span className="text-bone">{i.symbol}</span>
                  <span className="ml-2 text-mist">{i.issuer}</span>
                </span>
                <span className="figure shrink-0 text-bone">
                  {money(i.marketCap)}
                  <span className="ml-3 inline-block w-14 text-right text-mist">{share.toFixed(1)}%</span>
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-rule/80" aria-hidden="true">
                <div
                  className={`h-full rounded-full bg-bone/70 transition-colors duration-300 group-hover:bg-bone ${inView ? "bar-grow" : ""}`}
                  style={{ width: `${Math.max(0.6, share)}%`, ["--bar-delay" as string]: `${idx * 90}ms` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
