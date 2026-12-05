import ledgerFile from "@/public/data/ledger.json";
import { GITHUB } from "@/lib/site";
import { Band } from "./ui/Band";
import { CountUp } from "./ui/Motion";
import { Stagger } from "./ui/Stagger";

interface Call {
  symbol: string;
  action: string;
  close: number | null;
}
interface Entry {
  asOf: string;
  recordedAt: string;
  champion: string;
  calls: Call[];
  prev: string | null;
  hash: string;
}
interface Ledger {
  champion: string;
  startedAt: string | null;
  entries: Entry[];
}

const ledger = ledgerFile as Ledger;

function pct(v: number, digits = 1) {
  const p = Math.abs(v * 100).toFixed(digits);
  return v > 0 ? `+${p}%` : v < 0 ? `−${p}%` : `${(0).toFixed(digits)}%`;
}

/**
 * The champion's live forward test. Every day a GitHub Action saves what its
 * rules say on the latest CoinMarketCap close; each call is scored against the
 * next saved close. Nothing is backfilled: the record starts on its first day.
 */
export function TrackRecord() {
  const entries = ledger.entries;
  const days = entries.length;

  // Score each call against the next entry's close for the same coin.
  const scored: { day: Entry; next: Entry; moves: { symbol: string; action: string; move: number }[] }[] = [];
  for (let i = 0; i + 1 < entries.length; i++) {
    const nextBy = new Map(entries[i + 1].calls.map((c) => [c.symbol, c.close]));
    const moves = entries[i].calls.flatMap((c) => {
      const n = nextBy.get(c.symbol);
      return c.close && n ? [{ symbol: c.symbol, action: c.action, move: n / c.close - 1 }] : [];
    });
    scored.push({ day: entries[i], next: entries[i + 1], moves });
  }
  const all = scored.flatMap((s) => s.moves);
  const buys = all.filter((m) => m.action === "enter");
  const outs = all.filter((m) => m.action !== "enter");
  const avg = (xs: { move: number }[]) => (xs.length ? xs.reduce((a, m) => a + m.move, 0) / xs.length : 0);
  const avoided = outs.filter((m) => m.move < 0).length;

  // Holding every coin from the first recorded close to the latest one.
  let holdSince: number | null = null;
  if (days >= 2) {
    const first = new Map(entries[0].calls.map((c) => [c.symbol, c.close]));
    const lastCalls = entries[days - 1].calls;
    const rs = lastCalls.flatMap((c) => {
      const f = first.get(c.symbol);
      return f && c.close ? [c.close / f - 1] : [];
    });
    holdSince = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
  }

  return (
    <Band
      id="record"
      title="Its live track record"
      note={
        <>
          The backtest is the past. This is the future, written down as it happens: every day at 00:30 UTC a GitHub
          Action saves what the locked champion says on the latest CoinMarketCap close. Entries are only appended, each
          one carries the hash of the one before, and the{" "}
          <a href={`${GITHUB}/commits/main/web/public/data/ledger.json`} target="_blank" rel="noreferrer" className="text-bone underline decoration-rule underline-offset-4 hover:decoration-bone">
            commit history
          </a>{" "}
          timestamps every call.
        </>
      }
    >
      {days === 0 ? (
        <div className="rounded-2xl border border-dashed border-rule p-6 sm:p-8">
          <p className="flex items-center gap-2 text-[13px] text-mist">
            <span className="relative flex h-2 w-2">
              <span className="live-ping absolute inset-0 rounded-full bg-emerald" />
              <span className="relative h-2 w-2 rounded-full bg-emerald" />
            </span>
            Recording starts with the next daily run
          </p>
          <p className="mt-3 max-w-[56ch] font-serif text-[1.5rem] leading-snug text-bone">
            No calls yet. The first one is saved at the next 00:30 UTC, and the first result appears a day later.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <p className="text-[13px] text-mist">Days recorded</p>
              <p className="figure mt-1 font-serif text-[2.25rem] leading-none text-bone">
                <CountUp to={days} />
              </p>
              <p className="mt-1 text-[13px] text-mist">since {ledger.startedAt}</p>
            </div>
            <div>
              <p className="text-[13px] text-mist">&ldquo;Stay out&rdquo; calls that dodged a fall</p>
              <p className="figure mt-1 font-serif text-[2.25rem] leading-none text-emerald">
                {outs.length ? <CountUp to={(avoided / outs.length) * 100} suffix="%" /> : "–"}
              </p>
              <p className="mt-1 text-[13px] text-mist">
                {outs.length ? `${avoided} of ${outs.length}, average next-day move ${pct(avg(outs), 2)}` : "scored after the second day"}
              </p>
            </div>
            <div>
              <p className="text-[13px] text-mist">Holding all coins since the start</p>
              <p className="figure mt-1 font-serif text-[2.25rem] leading-none text-bone">
                {holdSince != null ? <CountUp to={holdSince * 100} decimals={1} suffix="%" signed /> : "–"}
              </p>
              <p className="mt-1 text-[13px] text-mist">
                {buys.length ? `${buys.length} buy calls, average next-day move ${pct(avg(buys), 2)}` : "no buy calls yet"}
              </p>
            </div>
          </div>

          <Stagger as="table" className="mt-10 w-full border-collapse text-[15px]">
            <caption className="sr-only">Daily calls, newest first</caption>
            <thead>
              <tr className="text-left text-[13px] text-mist">
                <th className="pb-2 font-normal">Close</th>
                <th className="pb-2 font-normal">The champion said</th>
                <th className="pb-2 text-right font-normal">Coins next day</th>
              </tr>
            </thead>
            <tbody>
              {[...entries].reverse().slice(0, 14).map((e, i) => {
                const s = scored.find((x) => x.day.asOf === e.asOf);
                const b = e.calls.filter((c) => c.action === "enter").map((c) => c.symbol);
                return (
                  <tr key={e.asOf} className="stagger-row" style={{ ["--i" as string]: i }}>
                    <td className="border-t border-rule/70 py-3 pr-4 text-bone">{e.asOf}</td>
                    <td className="border-t border-rule/70 py-3 pr-4">
                      {b.length ? <span className="text-emerald">Buy {b.join(", ")}</span> : <span className="text-mist">Stay out of all {e.calls.length}</span>}
                    </td>
                    <td className="figure border-t border-rule/70 py-3 text-right">
                      {s && s.moves.length ? (
                        <span className={avg(s.moves) < 0 ? "text-loss" : "text-emerald"}>{pct(avg(s.moves), 2)}</span>
                      ) : (
                        <span className="text-mist">waiting for the next close</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Stagger>
          <p className="mt-4 max-w-[64ch] text-[13px] leading-relaxed text-mist">
            Each call is scored against the next saved close. &ldquo;Coins next day&rdquo; is the average move of all coins,
            so a red number on a &ldquo;stay out&rdquo; day is money it kept out of the market.
          </p>
        </>
      )}
    </Band>
  );
}
