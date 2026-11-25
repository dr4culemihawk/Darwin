import type { Champion } from "@/lib/data";
import { joinList, leafText, simplifiedLeaves } from "@/lib/rules";
import { LiveEvolve } from "./LiveEvolve";
import { Band } from "./ui/Band";

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;

export function ChampionRules({ champion }: { champion: Champion }) {
  const entry = simplifiedLeaves(champion.entry);
  const exit = simplifiedLeaves(champion.exit);
  const buy = joinList(entry.leaves.map((l) => leafText(l, champion.indicators, "present")), entry.mode === "all" ? "and" : "or");
  const sell = joinList(exit.leaves.map((l) => leafText(l, champion.indicators, "present")), exit.mode === "all" ? "and" : "or");
  const r = champion.risk;

  const risk: [string, string][] = [
    ["Most it puts in one coin", `${pct(r.max_position_pct)} of the account`],
    ["Coins held at once", `up to ${r.max_open_positions}`],
    ["Stop loss per coin", pct(r.stop_loss_pct)],
    ["Takes profit at", `+${pct(r.take_profit_pct)}`],
    ["Stops all trading at", `a ${pct(r.max_drawdown_pct)} account drawdown`],
  ];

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
      <p className="max-w-[40ch] font-serif text-[1.375rem] leading-[1.5] text-bone first-letter:uppercase">
        Buy when {buy}.
      </p>
      <p className="mt-4 max-w-[40ch] font-serif text-[1.375rem] leading-[1.5] text-bone">Sell when {sell}.</p>

      <dl className="mt-8 grid grid-cols-1 gap-x-10 gap-y-4 text-[15px] sm:grid-cols-2 lg:grid-cols-3">
        {risk.map(([k, v]) => (
          <div key={k}>
            <dt className="text-mist">{k}</dt>
            <dd className="mt-0.5 text-bone">{v}</dd>
          </div>
        ))}
      </dl>

      {champion.rationale && (
        <p className="mt-8 max-w-[68ch] leading-relaxed text-mist">
          <span className="text-bone">Why it works this way: </span>
          {champion.rationale}
        </p>
      )}

      <div className="mt-10">
        <LiveEvolve />
      </div>
    </Band>
  );
}
