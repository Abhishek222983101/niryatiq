"use client";

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { P } from "@/components/site/Proof";
import type { Hs } from "@/lib/ui/reports";

const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)} %`; // same format as reports.ts (that module reads files, so it stays server-only)
import { cn } from "@/lib/utils";
import { useInView } from "./stepper";

/**
 * Our HS model against the baselines, as one chart you can read across the room: a switch between "first try" and
 * "in its top 3", one thick bar per model, the number at the end of each bar, ours in the brand colour, and one sentence
 * on the gap to the best baseline. Every number carries data-proof, so check:proof still compares it with hs-v1.json.
 */
const NAMES: Record<string, string> = { b0: "Keyword rules", b1: "TF-IDF + linear", b2: "Frozen embeddings", b3: "Language model only" };
type K = "top1" | "top3";
type Row = { id: string; name: string; v: number | null; k?: string; ours?: boolean };

export function ModelCompare({ hs }: { hs: Hs }) {
  const [k, setK] = useState<K>("top1");
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, 0.3);
  const rows: Row[] = [
    ...(["b0", "b1", "b2", "b3"] as const).map((b): Row => {
      const m = hs.baselines[b]?.results?.timeSplit?.hs6;
      return { id: b, name: NAMES[b], v: m ? m[k] : null, k: m ? `hs.baselines.${b}.results.timeSplit.hs6.${k}` : undefined };
    }),
    { id: "m1", name: "niryat-hs-v1", v: hs.results.timeSplit.hs6[k], k: `hs.results.timeSplit.hs6.${k}`, ours: true },
  ];
  const ours = rows[rows.length - 1].v ?? 0;
  const best = rows.filter((r) => !r.ours && r.v != null).sort((a, b) => (b.v ?? 0) - (a.v ?? 0))[0];
  const gap = best?.v != null ? (ours - best.v) * 100 : null;
  const n = hs.results.timeSplit.hs6.n;

  return (
    <div ref={ref} data-testid="model-bars">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Which accuracy" className="inline-flex rounded-full border border-hairline-strong bg-surface p-1">
          {([["top1", "Right on the first try"], ["top3", "Right in its top 3"]] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={k === id} data-testid={`model-tab-${id}`} onClick={() => setK(id)}
              className={cn("relative h-10 rounded-full px-4 text-[14.5px] transition-colors", k === id ? "text-bg" : "text-muted-ink hover:text-ink")}>
              {k === id && <motion.span layoutId="model-thumb" className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", bounce: 0.18, duration: 0.4 }} aria-hidden />}
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>
        {gap != null && best && (
          <p className="text-[15px] text-muted-ink">
            <span className={cn("font-display text-[30px] leading-none tabular", gap >= 0 ? "text-ink" : "text-v-mismatch")}>{gap >= 0 ? "+" : "−"}{Math.abs(gap).toFixed(1)}</span> points over the best baseline ({best.name.toLowerCase()})
          </p>
        )}
      </div>

      <ul className="mt-7 grid gap-3.5">
        {rows.map((r, i) => (
          <li key={r.id} className="grid items-center gap-x-5 gap-y-1.5 sm:grid-cols-[190px_minmax(0,1fr)]">
            <span className={cn("text-[15px]", r.ours ? "font-semibold" : "text-muted-ink")}>{r.name}{r.ours && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 align-middle font-mono text-[11px] font-medium text-signal">ours</span>}</span>
            {r.v == null ? (
              <span className="flex h-9 items-center rounded-[8px] border border-dashed border-hairline-strong px-3 font-mono text-[12.5px] text-muted-ink">pending: needs recorded answers</span>
            ) : (
              <div className="flex h-9 items-center gap-3">
                <div className="relative h-full flex-1 overflow-hidden rounded-[8px] bg-surface-2">
                  <motion.div className={cn("h-full rounded-[8px]", r.ours ? "bg-brand" : "bg-ink/25")}
                    initial={false} animate={{ width: seen ? `${Math.max(1.5, r.v * 100)}%` : "0%" }} transition={{ duration: 0.8, delay: seen ? i * 0.06 : 0, ease: [0.22, 1, 0.36, 1] }} />
                </div>
                <span className={cn("w-[76px] shrink-0 text-right font-mono text-[18px] tabular", r.ours ? "font-semibold text-ink" : "text-muted-ink")}>
                  {r.k ? <P k={r.k} raw={r.v}>{pct(r.v)}</P> : pct(r.v)}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-5 text-[13px] leading-5 text-muted-ink">Six-digit HS codes, {n.toLocaleString("en-IN")} public rulings dated after the training data. 95 % intervals are in the model card.</p>
    </div>
  );
}
