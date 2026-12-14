"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { DotGrid } from "@/components/ui/DotGrid";
import { useReducedMotion } from "@/lib/ui/live";
import { cn } from "@/lib/utils";

export type TermTab = { id: string; label: string; code: string };

/** Dark dotted terminal with tabs. The text types in under 2.5 s; the full text is there at once when motion is reduced. */
export function Terminal({ tabs, className }: { tabs: TermTab[]; className?: string }) {
  const reduced = useReducedMotion();
  const [id, setId] = useState(tabs[0].id);
  const [n, setN] = useState(0);
  const [copied, setCopied] = useState(false);
  const code = tabs.find((t) => t.id === id)!.code;
  const raf = useRef(0);
  useEffect(() => {
    if (reduced) return;
    const t0 = performance.now();
    const total = Math.min(2400, code.length * 14);
    const tick = (now: number) => { const k = Math.min(1, (now - t0) / total); setN(Math.round(code.length * k)); if (k < 1) raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [code, reduced]);
  const shown = (reduced ? code : code.slice(0, n)).split("\n");
  return (
    <div className={cn("relative overflow-hidden rounded-[12px] bg-[#0a0b10] text-white", className)} data-testid="dev-terminal">
      <DotGrid className="text-white/[0.15]" size={14} />
      <div className="relative flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5 md:px-5">
        <div role="tablist" aria-label="Integration examples" className="flex flex-wrap gap-1">
          {tabs.map((t) => <button key={t.id} role="tab" aria-selected={t.id === id} data-testid={`term-tab-${t.id}`} onClick={() => { setId(t.id); setN(0); }} className={cn("h-11 rounded-full px-4 font-mono text-[13.5px] transition-colors md:h-10", t.id === id ? "bg-white text-[#0a0b10]" : "text-white/70 hover:text-white")}>{t.label}</button>)}
        </div>
        <button aria-label="Copy the example" onClick={() => { void navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1400); }} className="grid size-11 place-items-center rounded-full text-white/70 hover:text-white md:size-10">{copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}</button>
      </div>
      <pre tabIndex={0} role="region" aria-label="Code example" className="relative min-h-[300px] overflow-x-auto p-5 font-mono text-[13px] leading-[1.75] md:p-7 md:text-[14px]">
        {shown.map((l, i) => <div key={i} className={l.trimStart().startsWith("#") || l.trimStart().startsWith("//") ? "text-white/60" : undefined}>{l || " "}{i === shown.length - 1 && !reduced && <span className="blink ml-0.5 inline-block h-[1.05em] w-[0.55ch] translate-y-[3px] bg-white" />}</div>)}
      </pre>
    </div>
  );
}
