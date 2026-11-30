import type { Generation, Meta } from "@/lib/data";
import { LineageChart } from "./LineageChart";
import { Reveal } from "./ui/Reveal";

/** Quiet, factual context under the buttons. Not a stat block — a sentence. */
function Meta({ meta }: { meta: Meta }) {
  const items = [
    `${meta.bars} days of daily data`,
    `${meta.universe.length} coins`,
    `${meta.generations} generations`,
  ];
  return (
    <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-mist">
      {items.map((t, i) => (
        <span key={t} className="flex items-center gap-4">
          {i > 0 && <span aria-hidden="true" className="h-3 w-px bg-rule" />}
          {t}
        </span>
      ))}
    </div>
  );
}

export function Hero({ history, meta }: { history: Generation[]; meta: Meta }) {
  return (
    <section id="top" className="pb-20 pt-14 sm:pt-20 lg:pb-28 lg:pt-24">
      <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="min-w-0">
          <Reveal as="h1" variant="mask">
            <span className="block max-w-[13ch] font-serif text-[2.75rem] font-normal leading-[1.02] tracking-[-0.022em] text-bone sm:text-[3.75rem] lg:text-[4rem]">
              It doesn&apos;t prompt a strategy. It breeds one.
            </span>
          </Reveal>

          <Reveal as="p" delay={130} className="mt-7 max-w-[46ch] text-[17px] leading-[1.75] text-mist">
            Claude writes candidate trading strategies from CoinMarketCap data. A strict backtester scores every
            one, the weak are discarded, and the survivors are crossed for {meta.generations} generations. Then the
            winner is tested on <span className="font-medium text-bone">months it never saw</span>.
          </Reveal>

          <Reveal delay={230} className="mt-9 flex flex-wrap gap-3">
            <a
              href="#verdict"
              className="group relative overflow-hidden rounded-full bg-gold px-6 py-3 text-[15px] font-medium text-basalt transition-transform duration-300 hover:-translate-y-px"
            >
              <span className="relative z-10">See how it held up</span>
              <span
                aria-hidden="true"
                className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                style={{ transitionTimingFunction: "var(--ease-out)" }}
              />
            </a>
            <a
              href="#rules"
              className="rounded-full border border-rule px-6 py-3 text-[15px] font-medium text-bone transition-colors duration-300 hover:border-mist"
            >
              Read the rules
            </a>
          </Reveal>

          <Reveal delay={320}>
            <Meta meta={meta} />
          </Reveal>
        </div>

        <Reveal delay={110} className="min-w-0">
          <LineageChart history={history} />
        </Reveal>
      </div>
    </section>
  );
}
