"use client";

import { useState } from "react";
import type { Champion, Indicator } from "@/lib/data";
import { type CondNode, isLeaf, leafText } from "@/lib/rules";

/** Render a (possibly nested) condition tree as plain-language lists. */
function Conditions({ node, indicators }: { node: CondNode; indicators: Indicator[] }) {
  if (isLeaf(node)) return <span>{leafText(node, indicators, "present")}</span>;
  const mode = node.any ? "any" : "all";
  const children = (node[mode] ?? []) as CondNode[];
  return (
    <div>
      {children.length > 1 && (
        <span className="text-[13px] text-mist">{mode === "all" ? "All of these:" : "Any one of these:"}</span>
      )}
      <ul className="mt-1 space-y-1.5">
        {children.map((c, i) => (
          <li key={i} className={isLeaf(c) ? "" : "border-l border-rule pl-3"}>
            <Conditions node={c} indicators={indicators} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LiveEvolve() {
  const [loading, setLoading] = useState(false);
  const [spec, setSpec] = useState<Champion | null>(null);
  const [model, setModel] = useState("");
  const [error, setError] = useState("");

  async function breed() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/evolve", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `The server answered ${res.status}. Try again.`);
      setSpec(json.spec);
      setModel(json.model || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Breeding failed. Try again.");
      setSpec(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-rule bg-basalt-raised p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-base font-medium text-bone">Breed a new variant now</h3>
          <p className="mt-1.5 max-w-[56ch] text-[15px] leading-relaxed text-mist">
            Claude reads the champion and its scores, finds its biggest weakness and proposes one improved child.
            This is the same step the genetic algorithm runs every generation. It takes a few seconds.
          </p>
        </div>
        <button
          type="button"
          onClick={breed}
          disabled={loading}
          className="group relative shrink-0 overflow-hidden rounded-lg bg-gold px-5 py-3 text-[15px] font-medium text-basalt transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_36px_-10px_rgba(240,185,11,0.6)] disabled:cursor-wait disabled:opacity-60"
        >
          <span className="relative z-10">{loading ? "Breeding…" : spec ? "Breed another" : "Breed a variant"}</span>
          <span aria-hidden="true" className="cta-sheen absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </button>
      </div>

      <div aria-live="polite">
        {loading && (
          <div className="mt-5 flex items-center gap-4">
            {/* Two strands that cross and re-cross: the crossover step, drawn. */}
            <svg width="72" height="24" viewBox="0 0 72 24" aria-hidden="true" className="shrink-0">
              {Array.from({ length: 9 }, (_, i) => (
                <g key={i} className="helix-rung" style={{ ["--i" as string]: i }}>
                  <circle cx={4 + i * 8} cy={12} r={2.4} fill="#F0B90B" className="helix-a" />
                  <circle cx={4 + i * 8} cy={12} r={2.4} fill="#8C93A0" className="helix-b" />
                </g>
              ))}
            </svg>
            <p className="text-[15px] text-mist">Reading the champion&apos;s weakest score and breeding a child…</p>
          </div>
        )}

        {error && !loading && (
          <p role="alert" className="mt-5 border-l-2 border-loss pl-4 text-[15px] text-bone">
            {error}
          </p>
        )}

        {spec && !loading && (
          <div key={spec.name} className="grow-in mt-6 border-t border-rule pt-5">
            <p className="text-[13px] text-mist">
              New child{model ? `, written by ${model}` : ""}
            </p>
            <h4 className="mt-1 font-serif text-[1.375rem] leading-snug text-gold-soft">{spec.name}</h4>
            {spec.rationale && <p className="mt-2 max-w-[68ch] leading-relaxed text-mist">{spec.rationale}</p>}

            <div className="mt-5 grid gap-6 text-[15px] text-bone sm:grid-cols-2 [&>*]:min-w-0">
              <div>
                <h5 className="mb-1 font-medium text-emerald">Buys when</h5>
                <Conditions node={spec.entry as CondNode} indicators={spec.indicators ?? []} />
              </div>
              <div>
                <h5 className="mb-1 font-medium text-loss">Sells when</h5>
                <Conditions node={spec.exit as CondNode} indicators={spec.indicators ?? []} />
              </div>
            </div>
            <p className="mt-5 text-[13px] text-mist">
              This child hasn&apos;t been backtested yet. In a full run, Darwin scores it on live data and keeps it only
              if it beats the champion.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
