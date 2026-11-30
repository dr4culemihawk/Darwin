"use client";

import { GITHUB } from "@/lib/site";
import { Logo } from "./brand/Logo";
import { useReveal } from "./ui/Reveal";

const LINKS = [
  { href: GITHUB, label: "Source code" },
  { href: `${GITHUB}/blob/main/docs/CMC_API_FEEDBACK.md`, label: "API feedback" },
  { href: `${GITHUB}/tree/main/docs/api-evidence`, label: "Captured responses" },
  { href: `${GITHUB}/tree/main/skill`, label: "Agent skill" },
];

/**
 * The footer closes the document: the rule draws itself in, the columns settle
 * a beat apart, and the top control answers the pointer. Nothing here loops.
 */
export function Footer() {
  const { ref, inView } = useReveal<HTMLElement>();
  const step = (i: number) => ({
    transitionDelay: inView ? `${120 + i * 70}ms` : "0ms",
    opacity: inView ? 1 : 0,
    transform: inView ? "none" : "translateY(12px)",
  });

  return (
    <footer ref={ref} className="relative mt-8 overflow-hidden">
      {/* A quiet ember of the hero's light, so the page ends where it began. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 left-1/2 h-72 w-[46rem] -translate-x-1/2 rounded-full bg-gold/[0.045] blur-3xl"
      />

      <div
        className="band-rule origin-left transition-transform duration-[1200ms]"
        style={{
          transform: inView ? "scaleX(1)" : "scaleX(0)",
          transitionTimingFunction: "var(--ease-out)",
        }}
      />

      <div className="relative mx-auto max-w-page px-5 pb-10 pt-12 sm:px-8">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-[34ch]" style={step(0)}>
            <span className="flex items-center gap-2.5">
              <Logo size={22} />
              <span className="font-serif text-[1.15rem] leading-none text-bone">Darwin</span>
            </span>
            <p className="mt-4 text-[15px] leading-relaxed text-mist">
              A trading strategy bred by evolution, then tested on months it never saw. Every figure on this page is
              CoinMarketCap data.
            </p>
            <p className="mt-4 text-[13px] text-mist">Built for Build with CMC Round 2. MIT licensed.</p>
          </div>

          <nav aria-label="Project links" className="grid grid-cols-2 gap-x-10 gap-y-3 text-[15px] sm:gap-x-16">
            {LINKS.map((l, i) => (
              <a
                key={l.label}
                href={l.href}
                target="_blank"
                rel="noreferrer"
                className="sweep w-fit text-mist transition-colors duration-300 hover:text-bone"
                style={step(i + 1)}
              >
                {l.label}
              </a>
            ))}
          </nav>
        </div>

        <div
          className="mt-12 flex items-center justify-between gap-6 border-t border-rule/60 pt-6 text-[13px] text-mist"
          style={step(5)}
        >
          <span>CoinMarketCap · BNB Chain · MCP</span>
          <a
            href="#top"
            className="group flex items-center gap-2 transition-colors duration-300 hover:text-bone"
          >
            Back to top
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-rule transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:border-mist">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M6 10V2M6 2L2.5 5.5M6 2l3.5 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}
