import type { Rwa } from "@/lib/data";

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

  return (
    <div>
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

      <ul className="mt-5 space-y-3.5">
        {issuers.map((i) => {
          const share = (i.share ?? 0) * 100;
          return (
            <li key={`${i.symbol}-${i.issuer}`}>
              <div className="flex items-baseline justify-between gap-4 text-[15px]">
                <span className="min-w-0">
                  <span className="text-bone">{i.symbol}</span>
                  <span className="ml-2 text-mist">{i.issuer}</span>
                </span>
                <span className="shrink-0 text-bone">
                  {money(i.marketCap)}
                  <span className="ml-2 inline-block w-14 text-right text-mist">{share.toFixed(1)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-full bg-rule" aria-hidden="true">
                <div className="h-full rounded-full bg-bone/70" style={{ width: `${Math.max(0.6, share)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>

      {others.length > 0 && (
        <>
          <h4 className="mt-8 text-[15px] font-medium text-bone">Other real-world assets with the most volume today</h4>
          <table className="mt-2 w-full border-collapse text-[15px]">
            <tbody>
              {others.map((r) => (
                <tr key={r.symbol}>
                  <td className="border-t border-rule py-2.5 pr-4">
                    <span className="text-bone">{r.symbol}</span>
                    <span className="ml-2 text-mist">{r.name}</span>
                  </td>
                  <td className="whitespace-nowrap border-t border-rule py-2.5 text-right text-bone">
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
