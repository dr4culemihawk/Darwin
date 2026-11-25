import type { Generation, Meta } from "@/lib/data";
import { LineageChart } from "./LineageChart";

export function Hero({ history, meta }: { history: Generation[]; meta: Meta }) {
  return (
    <section
      id="top"
      className="grid items-end gap-12 py-14 sm:py-20 lg:grid-cols-[5fr_7fr] lg:gap-16 [&>*]:min-w-0"
    >
      <div>
        <h1 className="max-w-[13ch] font-serif text-[2.5rem] font-normal leading-[1.05] tracking-[-0.015em] text-bone sm:text-[3.5rem]">
          It doesn&apos;t prompt a strategy. It breeds one.
        </h1>
        <p className="mt-6 max-w-[46ch] text-[17px] leading-relaxed text-mist">
          Claude writes candidate trading strategies from CoinMarketCap data. A strict backtester scores every
          one, the weak are discarded, and the survivors are crossed for {meta.generations} generations. Then the
          winner is tested on <span className="font-medium text-bone">months it never saw</span>.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="#verdict"
            className="rounded-lg bg-gold px-5 py-3 text-[15px] font-medium text-basalt transition hover:brightness-105"
          >
            See how it held up
          </a>
          <a
            href="#rules"
            className="rounded-lg border border-rule px-5 py-3 text-[15px] font-medium text-bone transition-colors hover:border-mist"
          >
            Read the rules
          </a>
        </div>
      </div>
      <LineageChart history={history} />
    </section>
  );
}
