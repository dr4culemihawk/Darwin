import type { Champion } from "@/lib/data";
import { joinList, leafText, simplifiedLeaves } from "@/lib/rules";
import { LiveEvolve } from "./LiveEvolve";
import { Band } from "./ui/Band";
import { CountUp, ScrollWords } from "./ui/Motion";

const pctNum = (v: number) => Math.round(v * 1000) / 10;

export function ChampionRules({ champion }: { champion: Champion }) {
  const entry = simplifiedLeaves(champion.entry);
  const exit = simplifiedLeaves(champion.exit);
  const buy = joinList(entry.leaves.map((l) => leafText(l, champion.indicators, "present")), entry.mode === "all" ? "and" : "or");
  const sell = joinList(exit.leaves.map((l) => leafText(l, champion.indicators, "present")), exit.mode === "all" ? "and" : "or");
  const r = champion.risk;

  const risk: { k: string; to: number; before?: string; after?: string; decimals?: number }[] = [
    { k: "Most it puts in one coin", to: pctNum(r.max_position_pct), after: "% of the account" },
    { k: "Coins held at once", to: r.max_open_positions, before: "up to " },
    { k: "Stop loss per coin", to: pctNum(r.stop_loss_pct), after: "%" },
    { k: "Takes profit at", to: pctNum(r.take_profit_pct), before: "+", after: "%" },
    { k: "Stops all trading at", to: pctNum(r.max_drawdown_pct), before: "a ", after: "% account drawdown" },
  ];

  // A plain-language reading of how the rules combine, generated from the file.
  const k = entry.leaves.length;
  const plain =
    entry.mode === "all"
      ? `It only buys when all ${k} buy rules agree that a coin is trending up, and ${
          exit.mode === "any" ? "sells as soon as any one sell rule fires" : "sells only when every sell rule agrees"
        }. That keeps it out of falling markets, and it also means it trades rarely.`
      : `It buys when any one of its ${k} buy rules fires, and ${
          exit.mode === "any" ? "sells as soon as any one sell rule fires" : "sells only when every sell rule agrees"
        }.`;

  return (
    <Band
      id="rules"
      title="The champion, in plain words"
      note={
        <>
          The strategy is a short JSON file anyone can re-run. This is what it says, generated from the file itself.
          Its id is <span className="text-bone">{champion.fingerprint}</span>.
        </>
      }
    >
      {/* Gold is the champion's colour, so it earns one hairline here and nowhere else. */}
      <div className="relative overflow-hidden rounded-2xl border border-rule bg-basalt-raised/50 p-6 sm:p-8">
        <span aria-hidden="true" className="rule-glow absolute inset-y-6 left-0 w-px bg-gradient-to-b from-transparent via-gold/70 to-transparent" />
        <p className="text-[13px] text-emerald">Buys when</p>
        <ScrollWords
          text={`${buy.charAt(0).toUpperCase()}${buy.slice(1)}.`}
          className="mt-1 max-w-[46ch] font-serif text-[1.375rem] leading-[1.55] text-bone"
        />
        <div aria-hidden="true" className="my-5 h-px bg-rule/70" />
        <p className="text-[13px] text-loss">Sells when</p>
        <ScrollWords
          text={`${sell.charAt(0).toUpperCase()}${sell.slice(1)}.`}
          className="mt-1 max-w-[46ch] font-serif text-[1.375rem] leading-[1.55] text-bone"
        />
      </div>

      <dl className="mt-8 grid grid-cols-1 gap-x-10 gap-y-5 text-[15px] sm:grid-cols-2 lg:grid-cols-3">
        {risk.map((x, i) => (
          <div key={x.k} className="border-l border-rule/70 pl-4">
            <dt className="text-[13px] text-mist">{x.k}</dt>
            <dd className="figure mt-1 text-bone">
              {x.before}
              <CountUp to={x.to} decimals={x.decimals ?? (Number.isInteger(x.to) ? 0 : 1)} delay={i * 0.08} />
              {x.after}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-9 max-w-[66ch] border-t border-rule/70 pt-6">
        <p className="leading-relaxed text-mist">
          <span className="text-bone">How it behaves: </span>
          {plain}
        </p>
        {champion.rationale && (
          <details className="group mt-3 text-[15px]">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-2 text-mist transition-colors hover:text-bone">
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="transition-transform duration-300 group-open:rotate-90">
                <path d="M3 1.5 6.5 5 3 8.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Claude&apos;s own note on this strategy
            </summary>
            <p className="details-body mt-2 border-l border-rule pl-4 leading-relaxed text-mist">{champion.rationale}</p>
          </details>
        )}
      </div>

      <div className="mt-10">
        <LiveEvolve />
      </div>
    </Band>
  );
}
