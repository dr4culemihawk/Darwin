import { ChampionRules } from "@/components/ChampionRules";
import { Evidence } from "@/components/Evidence";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { MarketToday } from "@/components/MarketToday";
import { Ticker } from "@/components/Ticker";
import { TrackRecord } from "@/components/TrackRecord";
import { IdeaSection } from "@/components/IdeaSection";
import { Verdict } from "@/components/Verdict";
import { data, type HoldStats } from "@/lib/data";
import { liveRegime, liveRwa } from "@/lib/cmc";

// New for Build with CMC Round 2: the market + gold panels read CMC live every
// five minutes instead of only when the export script runs. If CMC is down or
// the key is missing, both fall back to the numbers baked into darwin.json.
export const revalidate = 300;

export default async function Page() {
  const { champion, equity, oos, history, fearGreed, identity, meta, todaySignal, benchmark } = data;
  const oosHold = benchmark?.outOfSample;
  const hold = oosHold && "basketReturn" in oosHold ? (oosHold as HoldStats) : undefined;

  const [liveReg, liveGold] = await Promise.all([liveRegime(), liveRwa()]);
  const regime = liveReg ?? data.regime;
  const rwa = liveGold ?? data.rwa;

  const asOf = regime?.asOf ?? equity[equity.length - 1]?.date ?? "";

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-basalt"
      >
        Skip to content
      </a>
      <Header />
      {regime && (
        <Ticker components={regime.components} fearGreed={fearGreed.value} live={Boolean(liveReg)} asOf={regime.asOf ?? ""} />
      )}
      <main id="main" className="mx-auto max-w-page px-5 sm:px-8">
        <Hero history={history} meta={meta} />
        {oos && <Verdict oos={oos} equity={equity} bars={meta.bars} asOf={asOf} hold={hold} holdEquity={benchmark?.equity} />}
        <TrackRecord />
        {regime && (
          <MarketToday regime={regime} fearGreed={fearGreed} signal={todaySignal} rwa={rwa} champion={champion} live={Boolean(liveReg)} />
        )}
        <ChampionRules champion={champion} />
        <IdeaSection />
        <Evidence identity={identity} />
      </main>
      <Footer />
    </>
  );
}
