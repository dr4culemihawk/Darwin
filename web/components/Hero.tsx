import { Fragment } from "react";
import type { Generation, Meta } from "@/lib/data";
import { EvolutionFilm } from "./EvolutionFilm";
import { CountUp, Spotlight } from "./ui/Motion";
import { Reveal } from "./ui/Reveal";

const HEADLINE = ["It", "doesn't", "prompt", "a", "strategy.", "It", "breeds", "one."];

export function Hero({ history, meta }: { history: Generation[]; meta: Meta }) {
  return (
    <section id="top" className="relative isolate pb-20 pt-12 sm:pt-16 lg:pb-28 lg:pt-20">
      <Spotlight />
      <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="min-w-0">
          {/* Each word rises out of its own baseline, one after another. */}
          <h1 className="max-w-[13ch] font-serif text-[2.75rem] font-normal leading-[1.04] tracking-[-0.022em] text-bone sm:text-[3.75rem] lg:text-[4rem]">
            {HEADLINE.map((w, i) => (
              <Fragment key={i}>
                <span className="word-mask">
                  <span className="word-rise" style={{ ["--i" as string]: i }}>
                    {w}
                  </span>
                </span>{" "}
              </Fragment>
            ))}
          </h1>

          <p className="hero-fade mt-7 max-w-[46ch] text-[17px] leading-[1.75] text-mist" style={{ ["--d" as string]: "700ms" }}>
            Claude writes candidate trading strategies from CoinMarketCap data. A strict backtester scores every one,
            the weak are discarded, and the survivors are crossed for {meta.generations} generations. Then the winner
            is tested on months it never saw.
          </p>

          <div className="hero-fade mt-9 flex flex-wrap gap-3" style={{ ["--d" as string]: "850ms" }}>
            <a
              href="#verdict"
              className="group relative overflow-hidden rounded-full bg-gold px-6 py-3 text-[15px] font-medium text-basalt shadow-[0_0_0_0_rgba(240,185,11,0.4)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-8px_rgba(240,185,11,0.55)]"
            >
              <span className="relative z-10">See how it held up</span>
              <span
                aria-hidden="true"
                className="cta-sheen absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent"
              />
            </a>
            <a
              href="#rules"
              className="rounded-full border border-rule px-6 py-3 text-[15px] font-medium text-bone transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-mist"
            >
              Read the rules
            </a>
          </div>

          <div className="hero-fade mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-rule/70 pt-5" style={{ ["--d" as string]: "1000ms" }}>
            {[
              { v: meta.bars, l: "days of daily data" },
              { v: meta.universe.length, l: "coins" },
              { v: meta.generations, l: "generations" },
            ].map((s) => (
              <div key={s.l}>
                <p className="figure font-serif text-[1.75rem] leading-none text-bone">
                  <CountUp to={s.v} duration={1.8} delay={1} />
                </p>
                <p className="mt-1.5 text-[13px] text-mist">{s.l}</p>
              </div>
            ))}
          </div>
        </div>

        <Reveal delay={300} className="min-w-0">
          <EvolutionFilm history={history} />
        </Reveal>
      </div>
    </section>
  );
}
