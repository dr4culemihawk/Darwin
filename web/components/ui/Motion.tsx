"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";

/**
 * A number that counts up to its value the first time it reaches the screen.
 * The server renders the final value, so the page reads correctly without JS.
 */
export function CountUp({
  to,
  decimals = 0,
  prefix = "",
  suffix = "",
  signed = false,
  duration = 1.4,
  delay = 0,
  className = "",
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  signed?: boolean;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const reduce = useReducedMotion();
  const fmt = (v: number) => {
    const abs = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    const isZero = Number(abs.replace(/,/g, "")) === 0;
    const sign = v < 0 && !isZero ? "−" : signed && v > 0 && !isZero ? "+" : "";
    return `${sign}${prefix}${abs}${suffix}`;
  };
  const [text, setText] = useState(fmt(to));
  const armed = useRef(false);

  useEffect(() => {
    if (reduce) return;
    if (!armed.current) {
      armed.current = true;
      setText(fmt(0));
    }
    if (!inView) return;
    const c = animate(0, to, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setText(fmt(v)),
    });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, to, reduce]);

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

/**
 * Text that lights up word by word as it scrolls through the viewport, like a
 * line being read aloud. Each word starts dim and reaches full strength as the
 * reader's eye passes it.
 */
export function ScrollWords({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.9", "start 0.35"] });
  const words = text.split(" ");
  if (reduce) return <p className={className}>{text}</p>;
  return (
    <p ref={ref} className={className}>
      {words.map((w, i) => (
        <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
          {w}
        </Word>
      ))}
    </p>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const y = useTransform(progress, range, [6, 0]);
  return (
    <>
      <motion.span style={{ opacity, y, display: "inline-block" }}>{children}</motion.span>{" "}
    </>
  );
}

/**
 * A vertical rail beside a section title that fills as the reader moves
 * through the section: a scrubber for the page, one per band.
 */
export function SectionRail({ targetId }: { targetId: string }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById(targetId)), [targetId]);
  return el ? <Rail el={el} /> : <span aria-hidden="true" className="absolute -left-6 top-1 hidden h-40 w-px bg-rule/60 lg:block" />;
}

function Rail({ el }: { el: HTMLElement }) {
  const { scrollYProgress } = useScroll({ target: { current: el }, offset: ["start 0.6", "end 0.6"] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <span aria-hidden="true" className="absolute -left-6 top-1 hidden h-40 w-px overflow-hidden bg-rule/60 lg:block">
      <motion.span className="absolute inset-0 origin-top bg-gold" style={{ scaleY }} />
    </span>
  );
}

/** A soft light that follows the pointer across the hero. */
export function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const b = el.getBoundingClientRect();
        ref.current?.style.setProperty("--mx", `${e.clientX - b.left}px`);
        ref.current?.style.setProperty("--my", `${e.clientY - b.top}px`);
        ref.current?.style.setProperty("--on", "1");
      });
    };
    const leave = () => ref.current?.style.setProperty("--on", "0");
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <div ref={ref} aria-hidden="true" className="spotlight pointer-events-none absolute inset-0 -z-10" />;
}
