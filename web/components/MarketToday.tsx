import type { Champion, FearGreed, Regime, Rwa, TodaySignal as TodaySignalData } from "@/lib/data";
import { componentValue, reading } from "@/lib/format";
import { simplifiedLeaves } from "@/lib/rules";
import { FearGreedRow } from "./FearGreedRow";
import { TodaySignal } from "./TodaySignal";
import { TokenizedGold } from "./TokenizedGold";
import { Band } from "./ui/Band";
import { Stagger } from "./ui/Stagger";

export function MarketToday({
  regime,
  fearGreed,
  signal,
  rwa,
  champion,
  live,
}: {
  regime: Regime;
  fearGreed: FearGreed;
  signal?: TodaySignalData;
  rwa?: Rwa;
  champion: Champion;
  live: boolean;
}) {
  return (
    <Band
      id="market"
      title="The market it's trading in today"
      note="BTC dominance, the CMC100 index, tokenized gold and Fear & Greed, read together. Strategies can use four of these directly in their rules."
    >
      <div>
        <p className="flex items-center gap-2 text-[13px] text-mist">
          <span className={`relative flex h-2 w-2`}>
            {live && <span className="live-ping absolute inset-0 rounded-full bg-emerald" />}
            <span className={`relative h-2 w-2 rounded-full ${live ? "bg-emerald" : "bg-mist"}`} />
          </span>
          {live ? `Live from CoinMarketCap, ${regime.asOf}` : `From the last data export, ${regime.asOf}`}
        </p>
        <p className="mt-3 max-w-[24ch] font-serif text-[1.75rem] leading-[1.2] tracking-[-0.01em] text-bone">{regime.label}</p>
        <p className="mt-3 max-w-[58ch] leading-relaxed text-mist">{regime.note}</p>
      </div>

      <Stagger as="table" className="mt-8 w-full border-collapse text-[15px]">
        <caption className="sr-only">Market readings as of {regime.asOf}</caption>
        <tbody>
          {regime.components.map((c, i) => (
            <tr key={c.name} className="stagger-row group transition-colors duration-300 hover:bg-bone/[0.025]" style={{ ["--i" as string]: i }}>
              <td className="border-t border-rule/70 py-3.5 pl-1 pr-4 align-top">
                <span className="text-bone">{c.name}</span>
                <span className="mt-0.5 block text-[13px] text-mist">{reading(c.reading)}</span>
              </td>
              <td className="figure whitespace-nowrap border-t border-rule/70 py-3.5 pr-1 text-right align-top text-bone">
                <span className="value-roll inline-block">{componentValue(c)}</span>
              </td>
            </tr>
          ))}
          <FearGreedRow fg={fearGreed} index={regime.components.length} />
        </tbody>
      </Stagger>

      <p className="mt-4 text-[13px] text-mist">
        Sources: CoinMarketCap&apos;s global metrics, CMC100 and real-world-asset endpoints.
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
          <TokenizedGold rwa={rwa} price={regime.metrics.goldPrice} change30d={regime.metrics.goldChange30d} />
        </div>
      )}
    </Band>
  );
}
