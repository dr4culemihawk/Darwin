"use client";

import { useState } from "react";
import type { Indicator, SignalLeaf, SymbolSignal, TodaySignal as TodaySignalData } from "@/lib/data";
import { leafText } from "@/lib/rules";

const ACTION: Record<SymbolSignal["action"], { label: string; cls: string }> = {
  enter: { label: "buy", cls: "text-emerald" },
  exit: { label: "sell signal", cls: "text-loss" },
  flat: { label: "no signal", cls: "text-mist" },
  unknown: { label: "not enough data", cls: "text-gold-soft" },
  no_data: { label: "no data", cls: "text-mist" },
};

function Rule({ kind, leaf, indicators }: { kind: "Buy" | "Sell"; leaf: SignalLeaf; indicators: Indicator[] }) {
  const state = leaf.result === null ? "unknown" : leaf.result ? "yes" : "no";
  const values =
    leaf.leftValue != null && leaf.rightValue != null && isNaN(Number(leaf.right))
      ? `${fmt(leaf.leftValue)} vs ${fmt(leaf.rightValue)}`
      : leaf.leftValue != null
        ? fmt(leaf.leftValue)
        : "";
  return (
    <li className="flex items-baseline justify-between gap-4 border-t border-rule/70 py-3">
      <span className="min-w-0">
        <span className="text-mist">{kind} if </span>
        {leafText({ left: leaf.left, op: leaf.op, right: leaf.right }, indicators)}
        {values && <span className="ml-2 text-[13px] text-mist/80">now {values}</span>}
      </span>
      <span
        className={`shrink-0 text-[13px] uppercase tracking-[0.06em] ${
          state === "yes" ? "font-medium text-emerald" : state === "unknown" ? "text-gold-soft" : "text-mist"
        }`}
      >
        {state}
      </span>
    </li>
  );
}

function fmt(v: number) {
  return Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toFixed(Math.abs(v) < 10 ? 2 : 1);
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
  const current = signal.actions.find((a) => a.symbol === sym);
  const buys = signal.actions.filter((a) => a.action === "enter").map((a) => a.symbol);
  const n = signal.actions.length;

  return (
    <div className="rounded-2xl border border-rule bg-basalt-raised/50 p-6 sm:p-8">
      <h3 className="text-base font-medium text-bone">What the champion would do at the next open</h3>
      <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-mist">
        {buys.length ? `Buy signal on ${buys.join(", ")}. ` : `No buy signal today, so it stays out of all ${n} coins. `}
        These are its own rules, checked on the {signal.asOf} close. Choose a coin to see each one.
      </p>

      <div role="group" aria-label="Coins" className="mt-5 flex flex-wrap gap-2">
        {signal.actions.map((a) => {
          const pressed = a.symbol === sym;
          return (
            <button
              key={a.symbol}
              type="button"
              aria-pressed={pressed}
              onClick={() => setSym(a.symbol)}
              className={`rounded-full border px-3.5 py-1.5 text-sm transition-all duration-300 ${
                pressed
                  ? "border-bone/80 bg-bone/[0.07] text-bone"
                  : "border-rule text-bone hover:-translate-y-px hover:border-mist"
              }`}
              style={{ transitionTimingFunction: "var(--ease-state)" }}
            >
              {a.symbol} <span className={`ml-1 ${ACTION[a.action].cls}`}>{ACTION[a.action].label}</span>
            </button>
          );
        })}
      </div>

      {current && (
        <div className="mt-6 grid gap-x-10 text-[15px] sm:grid-cols-2 [&>*]:min-w-0" aria-live="polite">
          <ul>
            {current.entry.map((l, i) => (
              <Rule key={`e${i}`} kind="Buy" leaf={l} indicators={indicators} />
            ))}
          </ul>
          <ul>
            {current.exit.map((l, i) => (
              <Rule key={`x${i}`} kind="Sell" leaf={l} indicators={indicators} />
            ))}
          </ul>
        </div>
      )}

      <p className="mt-5 text-[13px] text-mist">
        A buy needs {entryMode === "all" ? "every buy rule" : "any one buy rule"} to say yes; a sell needs{" "}
        {exitMode === "any" ? "any one sell rule" : "every sell rule"}.
      </p>
    </div>
  );
}
