import type { Metrics, OOS, EquityPoint } from "@/lib/data";
import { EquityCurve } from "./EquityCurve";
import { Band } from "./ui/Band";

function signed(v: number) {
  const p = (v * 100).toFixed(1);
  return v > 0 ? `+${p}%` : v < 0 ? `−${p.slice(1)}%` : "0.0%";
}

function Column({ title, m, unseen }: { title: string; m: Metrics; unseen?: boolean }) {
  const rows: [string, string, boolean][] = [
    ["Return", signed(m.totalReturn), false],
    ["Sharpe ratio", m.sharpe.toFixed(2), false],
    ["Worst drawdown", m.maxDrawdown ? signed(m.maxDrawdown) : "none", true],
    ["Risk rules followed", `${Math.round(m.ruleAdherence * 100)}%`, true],
    ["Trades", String(m.numTrades), false],
  ];
  return (
    <div className={`p-5 sm:p-6 ${unseen ? "bg-emerald/[0.05]" : ""}`}>
      <h3 className={`text-[15px] font-medium ${unseen ? "text-emerald" : "text-bone"}`}>{title}</h3>
      <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-2.5 text-[15px]">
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

export function Verdict({
  oos,
  equity,
  bars,
  asOf,
}: {
  oos: OOS;
  equity: EquityPoint[];
  bars: number;
  asOf: string;
}) {
  const quietDesignHalf = oos.inSample.numTrades === 0;
  return (
    <Band
      id="verdict"
      title="How it held up on months it never saw"
      note={`Every figure comes from live CoinMarketCap daily data: ${bars} days up to ${asOf}. The strategy was locked before the held-out months began, so it could not be tuned to them.`}
    >
      <div className="grid overflow-hidden rounded-xl border border-rule sm:grid-cols-2 sm:[&>*+*]:border-l [&>*+*]:border-t sm:[&>*+*]:border-t-0 [&>*]:border-rule">
        <Column title="Design months" m={oos.inSample} />
        <Column title="Held-out months, never seen" m={oos.outOfSample} unseen />
      </div>

      <div className="mt-8">
        <EquityCurve equity={equity} splitDate={oos.splitDate} />
      </div>

      {quietDesignHalf && (
        <p className="mt-6 max-w-[68ch] border-l-2 border-emerald pl-4 text-[15px] leading-relaxed text-mist">
          It made no trades in the design months because its entry rules never all agreed at once. A strategy that
          only buys confirmed uptrends sits out long stretches, so a quiet period is the rule working, not missing
          data.
        </p>
      )}
    </Band>
  );
}
