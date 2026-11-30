import type { EquityPoint, Metrics, OOS } from "@/lib/data";
import { EquityCurve } from "./EquityCurve";
import { Band } from "./ui/Band";

function signed(v: number) {
  const p = (v * 100).toFixed(1);
  return v > 0 ? `+${p}%` : v < 0 ? `−${p.slice(1)}%` : "0.0%";
}

/**
 * One side of the comparison. The headline figure is the return and it is set
 * large, because that is the claim; everything else is supporting detail and is
 * set quiet. Only the held-out side carries emerald — it is the only data the
 * strategy never saw.
 */
function Column({ title, m, unseen }: { title: string; m: Metrics; unseen?: boolean }) {
  const rows: [string, string, boolean][] = [
    ["Sharpe ratio", m.sharpe.toFixed(2), false],
    ["Worst drawdown", m.maxDrawdown ? signed(m.maxDrawdown) : "none", true],
    ["Risk rules followed", `${Math.round(m.ruleAdherence * 100)}%`, true],
    ["Trades", String(m.numTrades), false],
  ];

  return (
    <div className={`relative p-6 sm:p-8 ${unseen ? "bg-emerald/[0.035]" : ""}`}>
      {unseen && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald/60 to-transparent"
        />
      )}
      <h3 className={`text-[13px] font-medium tracking-[0.01em] ${unseen ? "text-emerald" : "text-mist"}`}>{title}</h3>

      <div className="mt-5 flex items-baseline gap-3">
        <span className={`figure text-[2.75rem] leading-none sm:text-[3.25rem] ${unseen ? "text-emerald" : "text-bone"}`}>
          {signed(m.totalReturn)}
        </span>
        <span className="pb-1 text-[13px] text-mist">total return</span>
      </div>

      <dl className="mt-7 grid grid-cols-[1fr_auto] gap-y-3 text-[15px]">
        {rows.map(([label, value, key]) => (
          <div key={label} className="contents">
            <dt className="text-mist">{label}</dt>
            <dd className={`text-right ${unseen && key ? "font-semibold text-emerald" : "text-bone"}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function Verdict({ oos, equity, bars, asOf }: { oos: OOS; equity: EquityPoint[]; bars: number; asOf: string }) {
  const quietDesignHalf = oos.inSample.numTrades === 0;

  return (
    <Band
      id="verdict"
      title="How it held up on months it never saw"
      note={`Every figure comes from live CoinMarketCap daily data: ${bars} days up to ${asOf}. The strategy was locked before the held-out months began, so it could not be tuned to them.`}
    >
      <div className="grid overflow-hidden rounded-2xl border border-rule sm:grid-cols-2 sm:[&>*+*]:border-l [&>*+*]:border-t sm:[&>*+*]:border-t-0 [&>*]:border-rule">
        <Column title="Design months" m={oos.inSample} />
        <Column title="Held-out months, never seen" m={oos.outOfSample} unseen />
      </div>

      <div className="mt-10">
        <EquityCurve equity={equity} splitDate={oos.splitDate} />
      </div>

      {quietDesignHalf && (
        <p className="mt-8 max-w-[68ch] border-l-2 border-emerald/70 pl-5 text-[15px] leading-relaxed text-mist">
          It made no trades in the design months because its entry rules never all agreed at once. A strategy that
          only buys confirmed uptrends sits out long stretches, so a quiet period is the rule working, not missing
          data.
        </p>
      )}
    </Band>
  );
}
