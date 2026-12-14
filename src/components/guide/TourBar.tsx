/* eslint-disable react-hooks/set-state-in-effect -- localStorage is read after mount to avoid a hydration mismatch */
"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TOUR, TOUR_EVENT, TOUR_KEY, matchStep } from "./tour";

/** Slim bottom bar for the guided tour. On with ?tour=1 (remembered), off with Exit or ?tour=0. One sentence and one button per step. */
export function TourBar() {
  const path = usePathname();
  const router = useRouter();
  const sp = useSearchParams();
  const [on, setOn] = useState(false);
  const q = sp.get("tour");

  useEffect(() => {
    try {
      if (q === "1") localStorage.setItem(TOUR_KEY, "1");
      if (q === "0") localStorage.removeItem(TOUR_KEY);
      setOn(localStorage.getItem(TOUR_KEY) === "1");
    } catch { setOn(q === "1"); }
  }, [q, path]);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-tour", on);
    return () => document.documentElement.removeAttribute("data-tour");
  }, [on]);

  if (!on) return null;
  const i = matchStep(path, sp.get("tab"));
  const exit = () => { try { localStorage.removeItem(TOUR_KEY); } catch {} setOn(false); if (q) router.replace(path); };
  const bar = "fixed inset-x-2 bottom-2 z-50 mx-auto flex max-w-[980px] flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-ink/80 bg-ink px-3 py-2.5 text-bg shadow-[0_12px_40px_rgb(9_9_11/0.35)] md:inset-x-4 md:bottom-4 md:px-4";
  const ghost = "inline-flex h-11 items-center gap-1.5 rounded-[3px] px-2.5 text-[13px] text-bg/70 transition-colors hover:bg-bg/10 hover:text-bg md:h-9";
  if (i < 0) {
    return (
      <div role="region" aria-label="Tour" data-testid="tour-bar" className={bar}>
        <p className="min-w-0 flex-1 text-[13.5px] leading-5 text-bg/85">You stepped off the tour.</p>
        <Link href="/app?tour=1" className="inline-flex h-11 items-center gap-1.5 rounded-[3px] bg-bg px-3 text-[13.5px] font-medium text-ink md:h-9">Back to the tour <ArrowRight className="size-4" aria-hidden /></Link>
        <button type="button" onClick={exit} className={ghost}><X className="size-4" aria-hidden /> Exit</button>
      </div>
    );
  }
  const step = TOUR[i], prev = TOUR[i - 1], next = TOUR[i + 1];
  const doIt = () => {
    try { window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: { kind: step.act!.kind } })); } catch { /* old browsers */ }
  };
  return (
    <div role="region" aria-label="Tour" data-testid="tour-bar" className={bar}>
      <div className="flex min-w-0 flex-1 basis-[260px] items-center gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11.5px] text-bg/55" data-testid={`tour-step-${i + 1}`}>Step {i + 1} of {TOUR.length} · {step.label}</p>
          <p className="mt-0.5 text-[13.5px] leading-5 text-bg/90">{step.look}</p>
        </div>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <div className="mr-1 hidden gap-0.5 md:flex" aria-hidden>{TOUR.map((_, n) => <span key={n} className={cn("h-1 w-4 rounded-full", n <= i ? "bg-bg" : "bg-bg/25")} />)}</div>
        {prev ? <Link href={prev.href} className={ghost}><ArrowLeft className="size-4" aria-hidden /> Back</Link> : <span className="w-2" />}
        {step.act && <button type="button" data-testid="tour-do-it" onClick={doIt} className="inline-flex h-11 items-center gap-1.5 rounded-[3px] border border-bg/40 px-3 text-[13.5px] text-bg transition-colors hover:bg-bg/10 md:h-9">{step.act.label}</button>}
        {next ? (
          <Link href={next.href} data-testid="tour-next" className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-[3px] bg-bg px-3.5 text-[13.5px] font-medium text-ink transition-transform active:scale-[0.98] sm:ml-0 md:h-9">
            Next: {next.label} <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <button type="button" onClick={exit} data-testid="tour-next" className="ml-auto inline-flex h-11 items-center gap-1.5 rounded-[3px] bg-bg px-3.5 text-[13.5px] font-medium text-ink sm:ml-0 md:h-9"><Check className="size-4" aria-hidden /> Finish</button>
        )}
        <button type="button" onClick={exit} className={ghost} aria-label="Exit the tour"><X className="size-4" aria-hidden /><span className="hidden sm:inline">Exit</span></button>
      </div>
    </div>
  );
}
