"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GlowingEffect } from "@/components/ui/glowing-effect";
import { RotateCcw } from "lucide-react";
import { useReducedMotion } from "@/lib/ui/live";
import { cn } from "@/lib/utils";
import { Widget } from "./kit";
import { useInView } from "./stepper";

/**
 * A short story told in steps, inside one framed panel: numbered tabs, a Replay button, and three linked cards per step.
 * It plays once when it scrolls into view and stops on the last step. A tab click jumps there and stops. Reduced motion
 * shows the last step, still. Each step remounts on change, so its own little timeline (`useBeats`) starts from zero.
 */
export type StoryStep = { id: string; tab: string; ms: number };

export function StoryFrame({ steps, label, testid, children }: {
  steps: readonly StoryStep[]; label: string; testid: string;
  children: (step: number, run: number) => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, 0.3);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [run, setRun] = useState(0);
  const last = steps.length - 1;

  // start the first time the panel is on screen
  useEffect(() => {
    if (reduced) { if (!started) { setStep(last); setStarted(true); } return; } // eslint-disable-line react-hooks/set-state-in-effect -- reduced motion: show the outcome once; tab clicks still move it
    if (inView && !started) { setStarted(true); setPlaying(true); setRun((r) => r + 1); }
  }, [inView, started, reduced, last]);

  useEffect(() => {
    if (!playing || !inView) return;
    const t = setTimeout(() => { if (step < last) setStep(step + 1); else setPlaying(false); }, steps[step].ms);
    return () => clearTimeout(t);
  }, [playing, inView, step, last, steps, run]);

  const go = useCallback((i: number) => { setStep(i); setPlaying(false); setRun((r) => r + 1); }, []);
  const replay = useCallback(() => { setStep(0); setPlaying(true); setRun((r) => r + 1); }, []);
  const done = !playing && step === last;

  return (
    <div ref={ref} data-testid={testid} data-step={steps[step].id}>
      <Widget label={label}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-12 md:px-8 md:pt-10">
          <div role="tablist" aria-label={label} className="flex flex-wrap gap-1.5">
            {steps.map((s, i) => (
              <button key={s.id} type="button" role="tab" aria-selected={i === step} data-testid={`${testid}-tab-${s.id}`} onClick={() => go(i)}
                className={cn("relative flex h-10 items-center gap-2 overflow-hidden rounded-full border px-4 text-[14.5px] transition-colors duration-150",
                  i === step ? "border-ink bg-ink text-bg" : "border-hairline-strong bg-surface text-ink hover:border-ink/50")}>
                <span className={cn("font-mono text-[12.5px]", i === step ? "text-bg/70" : "text-muted-ink")}>{i + 1}</span>
                {s.tab}
                {i === step && playing && <span key={`${run}-${step}`} className="dg-fill absolute inset-x-0 bottom-0 h-[3px] bg-brand" style={{ animationDuration: `${s.ms}ms` }} aria-hidden />}
              </button>
            ))}
          </div>
          <button type="button" onClick={replay} data-testid={`${testid}-replay`}
            className={cn("inline-flex h-10 items-center gap-2 rounded-full border px-4 text-[14.5px] transition-colors duration-150",
              done ? "border-brand bg-brand text-brand-ink hover:bg-brand-hover" : "border-hairline-strong bg-surface hover:border-ink/50")}>
            <RotateCcw className="size-4" strokeWidth={2} aria-hidden /> Replay
          </button>
        </div>
        <div key={`${step}-${run}`} className="px-4 py-7 md:px-8 md:py-10" role="tabpanel" aria-live="polite">
          {children(step, run)}
        </div>
      </Widget>
    </div>
  );
}

/** A step's own timeline: returns how many beats have passed (0 … times.length). Reduced motion jumps to the end. */
export function useBeats(times: number[]): number {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) { setN(times.length); return; } // eslint-disable-line react-hooks/set-state-in-effect -- reduced motion: final frame
    const ids = times.map((t, i) => setTimeout(() => setN(i + 1), t));
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  return n;
}

/** Three cards joined by two animated arrows; `back` points the second arrow right-to-left (two inputs meeting in the middle). */
export function Flow({ cards, back }: { cards: [React.ReactNode, React.ReactNode, React.ReactNode]; back?: boolean }) {
  return (
    <div className="grid items-stretch gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:gap-0">
      {cards[0]}
      <Arrow />
      {cards[1]}
      <Arrow back={back} />
      {cards[2]}
    </div>
  );
}

function Arrow({ back }: { back?: boolean }) {
  return (
    <div className="flex items-center justify-center py-1 md:w-14 md:py-0" aria-hidden>
      <svg viewBox="0 0 56 14" className={cn("hidden h-4 w-14 md:block", back && "-scale-x-100")}><path d="M0 7h48" className="dg-wire-live stroke-ink/55" strokeWidth="1.5" fill="none" /><path d="M44 2l8 5-8 5" className="stroke-ink/55" strokeWidth="1.5" fill="none" /></svg>
      <svg viewBox="0 0 14 30" className={cn("h-7 w-4 md:hidden", back && "-scale-y-100")}><path d="M7 0v24" className="dg-wire-live stroke-ink/55" strokeWidth="1.5" fill="none" /><path d="M2 19l5 8 5-8" className="stroke-ink/55" strokeWidth="1.5" fill="none" /></svg>
    </div>
  );
}

export function Card({ title, caption, tone = "plain", children, testid, className }: {
  title: string; caption: React.ReactNode; tone?: "plain" | "brand" | "risk" | "good"; children: React.ReactNode; testid?: string; className?: string;
}) {
  return (
    <div data-testid={testid} className={cn("pop-in relative flex min-w-0 flex-col rounded-xl border bg-surface/95 p-4 md:p-5",
      tone === "brand" ? "border-brand/50 shadow-[0_0_0_4px_var(--brand-soft)]" : tone === "risk" ? "border-v-mismatch/50 shadow-[0_0_0_4px_var(--v-mismatch-soft)]" : tone === "good" ? "border-v-match/50" : "border-hairline-strong", className)}>
      <GlowingEffect />
      <p className="font-mono text-[12.5px] text-muted-ink">{title}</p>
      <div className="mt-3 flex min-h-[150px] flex-1 flex-col justify-center">{children}</div>
      <p className="mt-4 border-t border-hairline pt-3 text-[14.5px] leading-snug">{caption}</p>
    </div>
  );
}

/** A centred section heading, as the stepped panels sit full width under it. */
export function CenterHeading({ eyebrow, title, lead }: { eyebrow?: string; title: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div className="mx-auto mb-10 max-w-[760px] text-center md:mb-14">
      {eyebrow && <p className="font-mono text-[13px] text-muted-ink">{eyebrow}</p>}
      <h2 className="h-lg mt-3 text-balance">{title}</h2>
      {lead && <p className="lead mx-auto mt-5 max-w-[52ch]">{lead}</p>}
    </div>
  );
}

/** The row of plain facts under a panel (the reference sites' footer row): a rule on top, a title, one or two lines. */
export function FactRow({ items, testid, active }: { items: { title: string; text: React.ReactNode; tone?: "risk" | "good" | "brand" | "muted"; tag?: React.ReactNode; state?: string }[]; testid?: string; active?: number }) {
  return (
    <ul data-testid={testid} className={cn("mt-8 grid gap-6 sm:grid-cols-2", items.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {items.map((it, i) => (
        <li key={it.title} data-state={it.state} className={cn("border-t-2 pt-4 transition-colors duration-300", i === active ? "border-brand" : "border-ink/80")}>
          <p className="flex items-baseline justify-between gap-3 text-[17px] font-medium"><span>{it.title}</span>{it.tag}</p>
          <p className="mt-1.5 text-[15px] leading-6 text-muted-ink">{it.text}</p>
        </li>
      ))}
    </ul>
  );
}
