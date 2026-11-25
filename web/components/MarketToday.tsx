import type { Champion, FearGreed, Regime, RegimeComponent, Rwa, TodaySignal as TodaySignalData } from "@/lib/data";
import { simplifiedLeaves } from "@/lib/rules";
import { FearGreedRow } from "./FearGreedRow";
import { TodaySignal } from "./TodaySignal";
import { TokenizedGold } from "./TokenizedGold";
import { Band } from "./ui/Band";

function money(v: number) {
  const a = Math.abs(v);
  if (a >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function value(c: RegimeComponent): string {
  const v = c.value;
  if (v == null) return "n/a";
  switch (c.format) {
    case "usd":
      return money(v);
    case "pct":
      return `${v.toFixed(2)}%`;
    case "pp":
      return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} pts`;
    default:
      return v.toLocaleString("en-US", { maximumFractionDigits: c.digits });
  }
}

/** Python writes readings like "30d change -23.5%"; use a real minus sign. */
function reading(s: string) {
  return s.replace(/(^|\s)-(\d)/g, "$1−$2");
}

export function MarketToday({
  regime,
  fearGreed,
  signal,
  rwa,
  champion,
}: {
  regime: Regime;
  fearGreed: FearGreed;
  signal?: TodaySignalData;
  rwa?: Rwa;
  champion: Champion;
}) {
  return (
    <Band
      id="market"
      title="The market it's trading in today"
      note="BTC dominance, the CMC100 index, tokenized gold and Fear & Greed, read together. Strategies can use four of these directly in their rules."
    >
      <p className="font-serif text-[1.625rem] leading-tight text-bone">{regime.label}</p>
      <p className="mt-2 max-w-[62ch] leading-relaxed text-mist">{regime.note}</p>

      <table className="mt-6 w-full border-collapse text-[15px]">
        <caption className="sr-only">Market readings as of {regime.asOf}</caption>
        <tbody>
          {regime.components.map((c) => (
            <tr key={c.name}>
              <td className="border-t border-rule py-3 pr-4 align-top">
                <span className="text-bone">{c.name}</span>
                <span className="mt-0.5 block text-[13px] text-mist">{reading(c.reading)}</span>
              </td>
              <td className="whitespace-nowrap border-t border-rule py-3 text-right align-top text-bone">{value(c)}</td>
            </tr>
          ))}
          <FearGreedRow fg={fearGreed} />
        </tbody>
      </table>
      <p className="mt-3 text-[13px] text-mist">
        Readings as of {regime.asOf}, from CoinMarketCap&apos;s global metrics, CMC100 and real-world-asset endpoints.
      </p>

      {signal && (
        <div className="mt-10">
          <TodaySignal
            signal={signal}
            indicators={champion.indicators}
            entryMode={simplifiedLeaves(champion.entry).mode}
            exitMode={simplifiedLeaves(champion.exit).mode}
          />
        </div>
      )}

      {rwa && rwa.issuers.length > 0 && (
        <div className="mt-12">
          <TokenizedGold rwa={rwa} />
        </div>
      )}
    </Band>
  );
}
