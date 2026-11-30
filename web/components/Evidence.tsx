import type { Identity } from "@/lib/data";
import { GITHUB } from "@/lib/site";
import { Reveal } from "./ui/Reveal";

const ENDPOINTS = [
  "/v2/cryptocurrency/quotes/historical",
  "/v3/fear-and-greed/latest",
  "/v1/global-metrics/quotes/historical",
  "/v5/real-world-assets/quotes/latest",
  "/v3/index/cmc100-latest",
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
      <h3 className="border-t border-rule/70 pt-5 text-[15px] font-medium text-bone">{title}</h3>
      <div className="mt-3 text-[15px] leading-relaxed text-mist">{children}</div>
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="sweep mt-4 inline-block w-fit text-[15px] text-bone"
        >
          {link.label}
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
          title="Nine CoinMarketCap endpoints"
          delay={60}
          link={{ href: `${GITHUB}/tree/main/docs/api-evidence`, label: "Read the captured responses" }}
        >
          Daily prices, Fear &amp; Greed, global metrics, real-world assets and the CMC100. Real responses are saved in
          the repository, along with written feedback on the API.
          <ul className="mt-4 space-y-1 text-[13px]">
            {ENDPOINTS.map((e) => (
              <li key={e} className="truncate text-mist/90">
                {e}
              </li>
            ))}
          </ul>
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
