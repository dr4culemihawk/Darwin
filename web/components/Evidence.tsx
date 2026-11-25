import type { Identity } from "@/lib/data";
import { GITHUB } from "./Header";

const ENDPOINTS = [
  "/v2/cryptocurrency/quotes/historical",
  "/v3/fear-and-greed/latest",
  "/v1/global-metrics/quotes/historical",
  "/v5/real-world-assets/quotes/latest",
  "/v3/index/cmc100-latest",
];

function Item({ title, children, link }: { title: string; children: React.ReactNode; link?: { href: string; label: string } }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[15px] font-medium text-bone">{title}</h3>
      <div className="mt-2 text-[15px] leading-relaxed text-mist">{children}</div>
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block text-[15px] text-bone underline decoration-rule underline-offset-4 transition-colors hover:decoration-bone"
        >
          {link.label}
        </a>
      )}
    </div>
  );
}

export function Evidence({ identity }: { identity: Identity }) {
  return (
    <section id="evidence" aria-labelledby="evidence-title" className="border-t border-rule py-14 sm:py-16">
      <h2 id="evidence-title" className="font-serif text-[1.875rem] font-normal leading-tight text-bone">
        Check it yourself
      </h2>
      <div className="mt-8 grid gap-10 md:grid-cols-3">
        <Item
          title="Nine CoinMarketCap endpoints"
          link={{ href: `${GITHUB}/tree/main/docs/api-evidence`, label: "Read the captured responses" }}
        >
          Daily prices, Fear &amp; Greed, global metrics, real-world assets and the CMC100. Real responses are saved in
          the repository, along with written feedback on the API.
          <p className="mt-3 text-[13px]">Five of them:</p>
          <ul className="mt-1 space-y-1 text-[13px]">
            {ENDPOINTS.map((e) => (
              <li key={e} className="truncate">
                {e}
              </li>
            ))}
          </ul>
        </Item>
        <Item
          title="An identity on BNB Chain"
          link={identity.explorer ? { href: identity.explorer, label: "See the transaction" } : undefined}
        >
          Registered as agent {identity.agentId != null ? `#${identity.agentId}` : ""} on {identity.network} through
          the BNB AI Agent SDK{identity.gasless ? ", with gas sponsored" : ""}.
        </Item>
        <Item title="Callable by other agents" link={{ href: `${GITHUB}/tree/main/skill`, label: "Open the skill package" }}>
          Six MCP tools: breed a strategy, backtest one, read the market regime, check tokenized gold, get today&apos;s
          signal, and read the strategy format.
        </Item>
      </div>
    </section>
  );
}
