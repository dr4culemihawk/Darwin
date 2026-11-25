import { Wordmark } from "./brand/Logo";

const NAV = [
  { href: "#verdict", label: "Verdict" },
  { href: "#market", label: "Market today" },
  { href: "#rules", label: "The rules" },
  { href: "#evidence", label: "Evidence" },
];

export const GITHUB = "https://github.com/dr4culemihawk/Darwin";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-rule bg-basalt/90 backdrop-blur supports-[backdrop-filter]:bg-basalt/75">
      <div className="mx-auto flex h-16 max-w-page items-center justify-between px-5 sm:px-8">
        <a href="#top" aria-label="Darwin, back to top" className="shrink-0">
          <Wordmark size={28} />
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-7 text-sm text-mist md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="transition-colors hover:text-bone">
              {n.label}
            </a>
          ))}
          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-rule px-3.5 py-1.5 text-bone transition-colors hover:border-mist"
          >
            Source code
          </a>
        </nav>
        <a
          href={GITHUB}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-rule px-3 py-1.5 text-sm text-bone md:hidden"
        >
          Source
        </a>
      </div>
    </header>
  );
}
