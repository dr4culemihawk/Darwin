import type { EquityPoint, HoldStats, Metrics, OOS } from "@/lib/data";
import { EquityCurve } from "./EquityCurve";
import { Band } from "./ui/Band";
import { CountUp } from "./ui/Motion";

function signedPct(v: number, digits = 1) {
  const p = Math.abs(v * 100).toFixed(digits);
  return v > 0 ? `+${p}%` : v < 0 ? `−${p}%` : `${(0).toFixed(digits)}%`;
}

/**
 * One side of the comparison. The held-out side comes first and is the only
 * one in emerald: it is the data the strategy never saw, so it is the claim.
 */
function Column({ title, m, unseen }: { title: string; m: Metrics; unseen?: boolean }) {
  const rows: { label: string; to: number; decimals: number; suffix?: string; signed?: boolean; key: boolean; text?: string }[] = [
    { label: "Sharpe ratio", to: m.sharpe, decimals: 2, key: false },
    m.maxDrawdown
      ? { label: "Worst dip", to: m.maxDrawdown * 100, decimals: 1, suffix: "%", key: true }
      : { label: "Worst dip", to: 0, decimals: 0, key: true, text: "none" },
    { label: "Time in the market", to: m.exposure * 100, decimals: 1, suffix: "%", key: false },
    { label: "Risk rules followed", to: m.ruleAdherence * 100, decimals: 0, suffix: "%", key: true },
    { label: "Trades", to: m.numTrades, decimals: 0, key: false },
  ];

  return (
    <div className={`verdict-col relative p-6 sm:p-8 ${unseen ? "bg-emerald/[0.04]" : ""}`}>
      {unseen && (
        <span aria-hidden="true" className="scan-line pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald to-transparent" />
      )}
      <h3 className={`flex items-center gap-2 text-[13px] font-medium ${unseen ? "text-emerald" : "text-mist"}`}>
        {unseen && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald" />}
        {title}
      </h3>

      <div className="mt-5 flex items-baseline gap-3">
        <span className={`figure text-[2.75rem] leading-none sm:text-[3.5rem] ${unseen ? "text-emerald" : "text-bone"}`}>
          <CountUp to={m.totalReturn * 100} decimals={1} suffix="%" signed duration={1.8} />
        </span>
        <span className="pb-1 text-[13px] text-mist">total return</span>
      </div>

      <dl className="mt-7 grid grid-cols-[1fr_auto] gap-y-3 text-[15px]">
        {rows.map((r) => (
          <div key={r.label} className="contents">
            <dt className="text-mist">{r.label}</dt>
            <dd className={`figure text-right ${unseen && r.key ? "font-semibold text-emerald" : "text-bone"}`}>
              {r.text ?? <CountUp to={r.to} decimals={r.decimals} suffix={r.suffix} signed={r.signed} delay={0.3} />}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Compare the champion with simply holding the same coins over the same months. */
function holdSentence(o: Metrics, h: HoldStats): string {
  const ret = signedPct(h.basketReturn);
  const dip = `${Math.abs(h.basketMaxDrawdown * 100).toFixed(1)}%`;
  const beat = o.totalReturn > h.basketReturn;
  const safer = Math.abs(o.maxDrawdown) < Math.abs(h.basketMaxDrawdown);
  if (beat && safer) return `That beats simply holding the same ${Object.keys(h.perCoin).length} coins, which returned ${ret} and at one point were down ${dip}.`;
  if (!beat && safer)
    return `Simply holding the same ${Object.keys(h.perCoin).length} coins returned ${ret}, more than Darwin, but at one point they were down ${dip}. Darwin gave up return for a much smaller fall.`;
  if (beat) return `That beats holding the same coins (${ret}), though its worst dip was deeper.`;
  return `Simply holding the same coins did better on these months (${ret}). Here, the strategy added nothing.`;
}

function HoldRow({ h }: { h: HoldStats }) {
  const items: [string, number, boolean][] = [
    ["Return", h.basketReturn * 100, true],
    ["Worst dip", h.basketMaxDrawdown * 100, false],
    ...(h.btcReturn != null ? ([["BTC alone", h.btcReturn * 100, true]] as [string, number, boolean][]) : []),
  ];
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-5 sm:px-8">
      <p className="flex items-center gap-2 text-[13px] text-mist">
        <span aria-hidden="true" className="h-0 w-4 border-t border-dashed border-mist" />
        Holding all {Object.keys(h.perCoin).length} coins, same months
      </p>
      <dl className="flex flex-wrap gap-x-8 gap-y-2 text-[15px]">
        {items.map(([k, v, signed]) => (
          <div key={k} className="flex items-baseline gap-2">
            <dt className="text-mist">{k}</dt>
            <dd className="figure text-bone">
              <CountUp to={v} decimals={1} suffix="%" signed={signed} delay={0.4} />
            </dd>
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
  hold,
  holdEquity,
}: {
  oos: OOS;
  equity: EquityPoint[];
  bars: number;
  asOf: string;
  hold?: HoldStats;
  holdEquity?: EquityPoint[];
}) {
  const o = oos.outOfSample;
  const cashShare = Math.round((1 - o.exposure) * 100);
  const quietDesignHalf = oos.inSample.numTrades === 0;

  return (
    <Band
      id="verdict"
      title="How it held up on months it never saw"
      note={`Every figure comes from CoinMarketCap daily data: ${bars} days up to ${asOf}. The strategy was locked before the held-out months began, so it could not be tuned to them.`}
    >
      {/* The verdict in one honest sentence, before any table. */}
      <p className="max-w-[30ch] font-serif text-[1.75rem] leading-[1.25] tracking-[-0.01em] text-bone sm:text-[2rem]">
        On unseen months it returned {signedPct(o.totalReturn)} and never fell more than{" "}
        {signedPct(Math.abs(o.maxDrawdown)).replace("+", "")}.
      </p>
      <p className="mt-3 max-w-[60ch] leading-relaxed text-mist">
        It made {o.numTrades} {o.numTrades === 1 ? "trade" : "trades"} and spent {cashShare}% of the time in cash. That
        is a careful strategy, not a fast one: it waits for every signal to agree, and in a falling market they rarely do.
      </p>
      {hold && <p className="mt-3 max-w-[60ch] leading-relaxed text-bone/90">{holdSentence(o, hold)}</p>}

      <div className="mt-9 grid overflow-hidden rounded-2xl border border-rule sm:grid-cols-2 sm:[&>*+*]:border-l [&>*+*]:border-t sm:[&>*+*]:border-t-0 [&>*]:border-rule">
        <Column title="Held-out months, never seen" m={o} unseen />
        <Column title="Design months" m={oos.inSample} />
        {hold && (
          <div className="sm:col-span-2 sm:!border-l-0 sm:!border-t">
            <HoldRow h={hold} />
          </div>
        )}
      </div>

      <div className="mt-10">
        <EquityCurve equity={equity} splitDate={oos.splitDate} bench={holdEquity} />
      </div>

      {quietDesignHalf && (
        <p className="mt-8 max-w-[68ch] border-l-2 border-emerald/70 pl-5 text-[15px] leading-relaxed text-mist">
          It made no trades in the design months because its buy rules never all agreed at once. A quiet stretch is the
          rule working, not missing data.
        </p>
      )}
    </Band>
  );
}
