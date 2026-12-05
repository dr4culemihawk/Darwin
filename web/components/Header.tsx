"use client";

import { useEffect, useRef, useState } from "react";
import { Wordmark } from "./brand/Logo";
import { GITHUB } from "@/lib/site";

const NAV = [
  { href: "#verdict", label: "Verdict" },
  { href: "#record", label: "Track record" },
  { href: "#market", label: "Market" },
  { href: "#rules", label: "The rules" },
  { href: "#idea", label: "Try an idea" },
  { href: "#evidence", label: "Evidence" },
];

/**
 * The header is the page's only persistent object, so it carries the state:
 * how far through the document you are, which section you're in, and whether
 * the page has scrolled at all. Motion here answers scrolling, never runs idle.
 */
export function Header() {
  const [progress, setProgress] = useState(0);
  const [lifted, setLifted] = useState(false);
  const [active, setActive] = useState("");
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  const [open, setOpen] = useState(false);
  const navRef = useRef<HTMLDivElement | null>(null);

  /* Scroll position → progress rail + "lifted off the page" state. */
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0);
      setLifted(doc.scrollTop > 12);
      // Back above the first section: no nav item owns the viewport.
      const first = document.getElementById(NAV[0].href.slice(1));
      if (first && doc.scrollTop + window.innerHeight * 0.45 < first.offsetTop) setActive("");
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* Which section owns the viewport. */
  useEffect(() => {
    const sections = NAV.map((n) => document.getElementById(n.href.slice(1))).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (!sections.length || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(`#${visible.target.id}`);
      },
      { rootMargin: "-42% 0px -52% 0px", threshold: [0, 0.25, 0.6, 1] },
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  /* Park the indicator under the active link. */
  useEffect(() => {
    const measure = () => {
      const host = navRef.current;
      const el = host?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
      if (!host || !el) {
        setBar(null);
        return;
      }
      const a = el.getBoundingClientRect();
      const b = host.getBoundingClientRect();
      setBar({ left: a.left - b.left, width: a.width });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  /* Escape closes the mobile sheet. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-500 ${
        lifted
          ? "border-rule bg-basalt/85 backdrop-blur-xl supports-[backdrop-filter]:bg-basalt/70"
          : "border-transparent bg-transparent"
      }`}
    >
      {/* Document progress: 1px, gold, the width of what you have read. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-transparent">
        <div
          className="progress-rail h-px transition-[width] duration-150 ease-out"
          style={{ width: `${(progress * 100).toFixed(2)}%` }}
        />
      </div>

      <div
        aria-hidden="true"
        className={`header-sheen pointer-events-none absolute inset-0 transition-opacity duration-500 ${
          lifted ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        className={`relative mx-auto flex max-w-page items-center justify-between px-5 transition-all duration-500 sm:px-8 ${
          lifted ? "h-14" : "h-[72px]"
        }`}
      >
        <a href="#top" aria-label="Darwin, back to top" className="shrink-0">
          <Wordmark size={lifted ? 24 : 28} />
        </a>

        {/* Desktop navigation, with an indicator that travels between sections. */}
        <nav aria-label="Sections" className="hidden items-center gap-8 text-sm md:flex">
          <div ref={navRef} className="relative flex items-center gap-6">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                data-nav={n.href}
                aria-current={active === n.href ? "true" : undefined}
                className={`py-2 transition-colors duration-300 ${
                  active === n.href ? "text-bone" : "text-mist hover:text-bone"
                }`}
              >
                {n.label}
              </a>
            ))}
            {bar && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-0.5 h-px bg-gold transition-[left,width] duration-500"
                style={{ left: bar.left, width: bar.width, transitionTimingFunction: "var(--ease-out)" }}
              />
            )}
          </div>

          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="group relative overflow-hidden rounded-full border border-rule px-4 py-1.5 text-bone transition-colors duration-300 hover:border-mist"
          >
            <span className="relative z-10">Source code</span>
            <span
              aria-hidden="true"
              className="absolute inset-0 origin-left scale-x-0 bg-bone/[0.06] transition-transform duration-500 group-hover:scale-x-100"
              style={{ transitionTimingFunction: "var(--ease-out)" }}
            />
          </a>
        </nav>

        {/* Mobile trigger: two rules that fold into a cross. */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="relative -mr-2 flex h-10 w-10 items-center justify-center rounded-full border border-rule md:hidden"
        >
          <span className="relative block h-3 w-4">
            <span
              className={`absolute left-0 h-px w-4 bg-bone transition-transform duration-300 ${
                open ? "top-1/2 rotate-45" : "top-0"
              }`}
            />
            <span
              className={`absolute left-0 h-px w-4 bg-bone transition-transform duration-300 ${
                open ? "top-1/2 -rotate-45" : "bottom-0"
              }`}
            />
          </span>
        </button>
      </div>

      {/* Mobile sheet */}
      <div
        id="mobile-nav"
        className={`overflow-hidden border-rule bg-basalt/95 backdrop-blur-xl transition-[max-height,opacity] duration-500 md:hidden ${
          open ? "max-h-96 border-t opacity-100" : "max-h-0 opacity-0"
        }`}
        style={{ transitionTimingFunction: "var(--ease-out)" }}
      >
        <nav aria-label="Sections" className="mx-auto flex max-w-page flex-col px-5 py-4 sm:px-8">
          {NAV.map((n, i) => (
            <a
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className="border-b border-rule/60 py-3.5 text-[15px] text-bone transition-[opacity,transform] duration-500 last:border-0"
              style={{
                transitionDelay: open ? `${80 + i * 55}ms` : "0ms",
                opacity: open ? 1 : 0,
                transform: open ? "none" : "translateY(-6px)",
              }}
            >
              {n.label}
            </a>
          ))}
          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="pt-4 text-[15px] text-mist"
            style={{ transitionDelay: open ? "300ms" : "0ms", opacity: open ? 1 : 0 }}
          >
            Source code
          </a>
        </nav>
      </div>
    </header>
  );
}
