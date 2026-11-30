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

/** Tokenized gold: who issues it and how concentrated it is, plus the RWA
 *  assets absorbing the most real volume today. */
export function TokenizedGold({ rwa }: { rwa: Rwa }) {
  const a = rwa.asset;
  const issuers = rwa.issuers.filter((i) => (i.marketCap ?? 0) > 0);
  const others = rwa.leaderboard.filter((r) => r.symbol !== a.symbol).slice(0, 5);
  const change = a.change30d;
  const { ref, inView } = useReveal<HTMLDivElement>();

  return (
    <div ref={ref}>
      <h3 className="font-serif text-[1.375rem] leading-tight text-bone">Tokenized gold, the safe haven on-chain</h3>
      <p className="mt-2 max-w-[62ch] leading-relaxed text-mist">
        {money(a.marketCap)} of gold is held as tokens, at{" "}
        {a.price != null ? a.price.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "n/a"} an ounce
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
            <li key={`${i.symbol}-${i.issuer}`}>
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
                  className={`h-full rounded-full bg-bone/70 ${inView ? "bar-grow" : ""}`}
                  style={{ width: `${Math.max(0.6, share)}%`, ["--bar-delay" as string]: `${idx * 90}ms` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {others.length > 0 && (
        <>
          <h4 className="mt-10 border-t border-rule/70 pt-6 text-[15px] font-medium text-bone">
            Other real-world assets with the most volume today
          </h4>
          <table className="mt-3 w-full border-collapse text-[15px]">
            <tbody>
              {others.map((r) => (
                <tr key={r.symbol} className="transition-colors duration-300 hover:bg-bone/[0.02]">
                  <td className="border-t border-rule/70 py-3 pr-4">
                    <span className="text-bone">{r.symbol}</span>
                    <span className="ml-2 text-mist">{r.name}</span>
                  </td>
                  <td className="figure whitespace-nowrap border-t border-rule/70 py-3 text-right text-bone">
                    {money(r.volume24h)} <span className="text-mist">traded</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
