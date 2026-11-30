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
      <div>
        <p className="max-w-[24ch] font-serif text-[1.75rem] leading-[1.2] tracking-[-0.01em] text-bone">{regime.label}</p>
        <p className="mt-3 max-w-[58ch] leading-relaxed text-mist">{regime.note}</p>
      </div>

      <table className="mt-8 w-full border-collapse text-[15px]">
        <caption className="sr-only">Market readings as of {regime.asOf}</caption>
        <tbody>
          {regime.components.map((c) => (
            <tr key={c.name} className="group transition-colors duration-300 hover:bg-bone/[0.02]">
              <td className="border-t border-rule/70 py-3.5 pr-4 align-top">
                <span className="text-bone">{c.name}</span>
                <span className="mt-0.5 block text-[13px] text-mist">{reading(c.reading)}</span>
              </td>
              <td className="figure whitespace-nowrap border-t border-rule/70 py-3.5 text-right align-top text-bone">
                {value(c)}
              </td>
            </tr>
          ))}
          <FearGreedRow fg={fearGreed} />
        </tbody>
      </table>

      <p className="mt-4 text-[13px] text-mist">
        Readings as of {regime.asOf}, from CoinMarketCap&apos;s global metrics, CMC100 and real-world-asset endpoints.
      </p>

      {signal && (
        <div className="mt-12">
          <TodaySignal
            signal={signal}
            indicators={champion.indicators}
            entryMode={simplifiedLeaves(champion.entry).mode}
            exitMode={simplifiedLeaves(champion.exit).mode}
          />
        </div>
      )}

      {rwa && rwa.issuers.length > 0 && (
        <div className="mt-14">
          <TokenizedGold rwa={rwa} />
        </div>
      )}
    </Band>
  );
}
