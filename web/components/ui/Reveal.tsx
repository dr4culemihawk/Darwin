"use client";

import { createElement, useEffect, useRef, useState } from "react";

/**
 * A section that arrives rather than appears.
 *
 * Robustness matters more than the effect: if IntersectionObserver is missing,
 * or never fires, or the element is already on screen at mount, the visible
 * state is forced. The page must never depend on JS to be readable.
 */

type Variant = "fade" | "mask" | "rule";

export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    let settled = false;
    const show = () => {
      if (!settled) {
        settled = true;
        setInView(true);
      }
    };

    if (!el || typeof IntersectionObserver === "undefined") {
      show();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) show();
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0 },
    );
    io.observe(el);
    const failsafe = window.setTimeout(show, 2500);

    return () => {
      io.disconnect();
      window.clearTimeout(failsafe);
    };
  }, []);

  return { ref, inView };
}

const TAGS = {
  div: "div",
  section: "section",
  p: "p",
  span: "span",
  li: "li",
  h1: "h1",
  h2: "h2",
  figure: "figure",
  header: "header",
  footer: "footer",
} as const;

export function Reveal({
  children,
  variant = "fade",
  delay = 0,
  className = "",
  id,
  as = "div",
}: {
  children: React.ReactNode;
  variant?: Variant;
  /** Stagger in milliseconds. */
  delay?: number;
  className?: string;
  id?: string;
  as?: keyof typeof TAGS;
}) {
  const { ref, inView } = useReveal<HTMLElement>();

  return createElement(
    TAGS[as],
    {
      ref,
      id,
      className: `${className}${inView ? " is-in" : ""}`.trim() || undefined,
      "data-reveal": variant === "fade" ? "" : variant,
      style: { "--reveal-delay": `${delay}ms` } as React.CSSProperties,
    },
    children,
  );
}
