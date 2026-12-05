"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import type { Indicator, SignalLeaf, SymbolSignal, TodaySignal as TodaySignalData } from "@/lib/data";
import { leafText } from "@/lib/rules";

/**
 * What each coin's state means for a strategy that holds nothing. An exit rule
 * firing while flat is not a "sell" — there is nothing to sell — so it reads as
 * "stay out", in the same quiet tone as no signal. Only a buy gets colour.
 */
const ACTION: Record<SymbolSignal["action"], { label: string; dot: string; text: string }> = {
  enter: { label: "buy", dot: "bg-emerald", text: "text-emerald" },
  exit: { label: "stay out", dot: "bg-mist/60", text: "text-mist" },
  flat: { label: "waiting", dot: "bg-mist/60", text: "text-mist" },
  unknown: { label: "not enough data", dot: "bg-gold-soft", text: "text-gold-soft" },
  no_data: { label: "no data", dot: "bg-rule", text: "text-mist" },
};

function fmt(v: number) {
  return Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(Math.abs(v) < 10 ? 2 : 1);
}

function Rule({ kind, leaf, indicators, i }: { kind: "Buy" | "Sell"; leaf: SignalLeaf; indicators: Indicator[]; i: number }) {
  const state = leaf.result === null ? "unknown" : leaf.result ? "yes" : "no";
  const values =
    leaf.leftValue != null && leaf.rightValue != null && isNaN(Number(leaf.right))
      ? `${fmt(leaf.leftValue)} vs ${fmt(leaf.rightValue)}`
      : leaf.leftValue != null
        ? fmt(leaf.leftValue)
        : "";
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-baseline justify-between gap-4 border-t border-rule/70 py-3"
    >
      <span className="min-w-0">
        <span className="text-mist">{kind} if </span>
        {leafText({ left: leaf.left, op: leaf.op, right: leaf.right }, indicators)}
        {values && <span className="ml-2 text-[13px] text-mist/80">now {values}</span>}
      </span>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] ${
          state === "yes"
            ? "bg-emerald/15 font-medium text-emerald"
            : state === "unknown"
              ? "bg-gold/10 text-gold-soft"
              : "bg-bone/[0.05] text-mist"
        }`}
      >
        {state === "yes" ? "Yes" : state === "no" ? "No" : "Unknown"}
      </span>
    </motion.li>
  );
}

export function TodaySignal({
  signal,
  indicators,
  entryMode,
  exitMode,
}: {
  signal: TodaySignalData;
  indicators: Indicator[];
  entryMode: "all" | "any";
  exitMode: "all" | "any";
}) {
  const [sym, setSym] = useState(signal.actions[0]?.symbol ?? "");
  const reduce = useReducedMotion();
  const current = signal.actions.find((a) => a.symbol === sym);
  const buys = signal.actions.filter((a) => a.action === "enter").map((a) => a.symbol);
  const n = signal.actions.length;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-rule bg-basalt-raised/50 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h3 className="text-base font-medium text-bone">What the champion would do at the next open</h3>
        <span className="rounded-full border border-rule px-2.5 py-0.5 text-[12px] text-mist">
          From the last full run, {signal.asOf}
        </span>
      </div>
      <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-mist">
        {buys.length
          ? `Buy signal on ${buys.join(", ")}.`
          : `No buy signal, so it holds none of the ${n} coins and waits.`}{" "}
        These are its own rules, checked on the {signal.asOf} close. Choose a coin to see each one.
      </p>

      <LayoutGroup>
        <div role="group" aria-label="Coins" className="mt-5 flex flex-wrap gap-2">
          {signal.actions.map((a) => {
            const pressed = a.symbol === sym;
            const act = ACTION[a.action];
            return (
              <button
                key={a.symbol}
                type="button"
                aria-pressed={pressed}
                onClick={() => setSym(a.symbol)}
                className={`relative rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-300 ${
                  pressed ? "border-transparent text-bone" : "border-rule text-bone hover:border-mist"
                }`}
              >
                {pressed && (
                  <motion.span
                    layoutId="coin-pill"
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full border border-bone/70 bg-bone/[0.08]"
                  />
                )}
                <span className="relative flex items-center gap-2">
                  {a.symbol}
                  <span className={`h-1.5 w-1.5 rounded-full ${act.dot}`} aria-hidden="true" />
                  <span className={act.text}>{act.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <AnimatePresence mode="wait">
        {current && (
          <motion.div
            key={current.symbol}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="mt-6 grid gap-x-10 text-[15px] sm:grid-cols-2 [&>*]:min-w-0"
            aria-live="polite"
          >
            <ul>
              {current.entry.map((l, i) => (
                <Rule key={`e${i}`} kind="Buy" leaf={l} indicators={indicators} i={i} />
              ))}
            </ul>
            <ul>
              {current.exit.map((l, i) => (
                <Rule key={`x${i}`} kind="Sell" leaf={l} indicators={indicators} i={i + 2} />
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mt-5 text-[13px] text-mist">
        A buy needs {entryMode === "all" ? "every buy rule" : "any one buy rule"} to say yes. Once it holds a coin, it sells
        when {exitMode === "any" ? "any one sell rule" : "every sell rule"} says yes.
      </p>
    </div>
  );
}
