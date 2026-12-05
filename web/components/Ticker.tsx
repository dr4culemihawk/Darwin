import type { RegimeComponent } from "@/lib/data";
import { componentValue } from "@/lib/format";

/**
 * A broadcast-style strip of today's CoinMarketCap readings, sliding past
 * under the header. It pauses on hover and stands still for reduced motion.
 * The list is rendered twice so the loop has no seam.
 */
export function Ticker({
  components,
  fearGreed,
  live,
  asOf,
}: {
  components: RegimeComponent[];
  fearGreed: number | null;
  live: boolean;
  asOf: string;
}) {
  const items = [
    ...components.map((c) => ({ k: c.name, v: componentValue(c) })),
    ...(fearGreed != null ? [{ k: "Fear & Greed", v: `${fearGreed} / 100` }] : []),
  ];
  const Row = ({ hidden }: { hidden?: boolean }) => (
    <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={hidden || undefined}>
      {items.map((i) => (
        <li key={i.k} className="flex items-center gap-2.5 whitespace-nowrap text-[13px]">
          <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden="true" className="text-gold/70">
            <rect x="3" y="0" width="4.24" height="4.24" transform="rotate(45 3 0)" fill="currentColor" />
          </svg>
          <span className="text-mist">{i.k}</span>
          <span className="figure text-bone">{i.v}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="relative border-b border-rule/60 bg-basalt-sunk/60">
      <div className="mx-auto flex max-w-page items-center gap-5 px-5 sm:px-8">
        <span className="flex shrink-0 items-center gap-2 py-2.5 text-[12px] text-mist">
          <span className={`relative flex h-2 w-2 ${live ? "" : "opacity-60"}`}>
            {live && <span className="live-ping absolute inset-0 rounded-full bg-emerald" />}
            <span className={`relative h-2 w-2 rounded-full ${live ? "bg-emerald" : "bg-mist"}`} />
          </span>
          {live ? "Live from CoinMarketCap" : `CoinMarketCap, ${asOf}`}
        </span>
        <div className="ticker-mask relative min-w-0 flex-1 overflow-hidden">
          <div className="ticker-track flex w-max">
            <Row />
            <Row hidden />
          </div>
        </div>
      </div>
    </div>
  );
}
