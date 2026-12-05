import type { Identity } from "@/lib/data";
import { GITHUB } from "@/lib/site";
import { Reveal } from "./ui/Reveal";

// Every CMC endpoint Darwin calls in a working code path (OHLCV is tried but
// blocked on the Startup plan, so it is not listed).
const ENDPOINTS = [
  "/v2/cryptocurrency/quotes/historical",
  "/v3/fear-and-greed/latest",
  "/v3/fear-and-greed/historical",
  "/v1/global-metrics/quotes/latest",
  "/v1/global-metrics/quotes/historical",
  "/v3/index/cmc100-latest",
  "/v5/real-world-assets/quotes/latest",
  "/v5/real-world-assets/quotes/historical",
  "/v5/real-world-assets/assets/list",
  "/v5/real-world-assets/issuers/list",
  "/v1/cryptocurrency/listings/latest",
  "/v1/cryptocurrency/trending/latest",
  "/v1/cryptocurrency/categories",
  "/v1/key/info",
];

function Item({
  title,
  children,
  link,
  delay,
}: {
  title: string;
  children: React.ReactNode;
  link?: { href: string; label: string };
  delay: number;
}) {
  return (
    <Reveal delay={delay} className="group min-w-0">
      <span aria-hidden="true" className="evidence-rule block h-px bg-rule/70" />
      <h3 className="pt-5 text-[15px] font-medium text-bone">{title}</h3>
      <div className="mt-3 text-[15px] leading-relaxed text-mist">{children}</div>
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="group/link mt-5 inline-flex w-fit items-center gap-2 rounded-full border border-rule px-4 py-2 text-[14px] text-bone transition-[border-color,background-color,transform] duration-300 hover:-translate-y-0.5 hover:border-mist hover:bg-bone/[0.04]"
        >
          {link.label}
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="transition-transform duration-300 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5">
            <path d="M4 2h6v6M10 2 2.5 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </Reveal>
  );
}

export function Evidence({ identity }: { identity: Identity }) {
  return (
    <section id="evidence" aria-labelledby="evidence-title" className="relative py-16 sm:py-20 lg:py-24">
      <div aria-hidden="true" className="band-rule absolute inset-x-0 top-0" />

      <Reveal as="h2" variant="mask" className="block">
        <span
          id="evidence-title"
          className="block font-serif text-[2rem] font-normal leading-[1.12] tracking-[-0.012em] text-bone sm:text-[2.25rem]"
        >
          Check it yourself
        </span>
      </Reveal>

      <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
        <Item
          title={`${ENDPOINTS.length} CoinMarketCap endpoints`}
          delay={60}
          link={{ href: `${GITHUB}/tree/main/docs/api-evidence`, label: "Read the captured responses" }}
        >
          Daily prices, Fear &amp; Greed, global metrics, real-world assets, the CMC100 and market listings. Captured
          responses are saved in the repository, along with written feedback on the API.
          <div className="endpoint-window relative mt-4 h-[7.5rem] overflow-hidden text-[13px]">
            <ul className="endpoint-track flex flex-col gap-1.5 pb-1.5">
              {[...ENDPOINTS, ...ENDPOINTS].map((e, i) => (
                <li key={i} aria-hidden={i >= ENDPOINTS.length || undefined} className="truncate text-mist/90">
                  {e}
                </li>
              ))}
            </ul>
          </div>
        </Item>

        <Item
          title="An identity on BNB Chain"
          delay={140}
          link={identity.explorer ? { href: identity.explorer, label: "See the transaction" } : undefined}
        >
          Registered as agent {identity.agentId != null ? `#${identity.agentId}` : ""} on {identity.network} through
          the BNB AI Agent SDK{identity.gasless ? ", with gas sponsored" : ""}.
        </Item>

        <Item
          title="Callable by other agents"
          delay={220}
          link={{ href: `${GITHUB}/tree/main/skill`, label: "Open the skill package" }}
        >
          Seven MCP tools: breed a strategy, backtest one, read the market regime, check tokenized gold, get
          today&apos;s signal, screen CMC&apos;s live top-volume coins, and read the strategy format.
        </Item>
      </div>
    </section>
  );
}
