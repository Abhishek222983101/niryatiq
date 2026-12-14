"use client";

/* Shared pieces for every animated diagram on the site.
   - useAutoplay: steps advance on their own while the diagram is on screen; click a step to jump; Pause/Play.
   - Frame: the dotted ground with signal-blue corner ticks and the [ example ] tag.
   - Captions: the clickable step row with a progress bar that fills while the step plays. */
import { useCallback, useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

export function useAutoplay(count: number, ms = 4200) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [cycle, setCycle] = useState(0);
  const [inView, setInView] = useState(false);
  // callback ref: starts and stops the play when the diagram scrolls in and out of view
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "-15% 0px -15% 0px" });
    io.observe(node);
  }, []);
  const reduce = useReducedMotion();
  const running = playing && inView && !reduce;
  const next = () => setStep((s) => (s + 1) % count);
  const goto = (i: number) => {
    setStep(i);
    setCycle((c) => c + 1);
    setPlaying(true);
  };
  // the progress bar's animation end is the clock; this is the fallback for browsers that skip animation events
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(next, ms + 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, step, cycle, ms]);
  return [{ step, goto, playing, setPlaying, running, cycle, ms }, ref] as const;
}
export type Autoplay = ReturnType<typeof useAutoplay>[0];

export function Frame({ children, className, label = "[ example ]", ap }: { children: React.ReactNode; className?: string; label?: string; ap?: Autoplay }) {
  return (
    <div className={cn("relative border border-dashed border-hairline-strong bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] [background-size:14px_14px] p-3 md:p-5", className)}>
      {["left-[-1px] top-[-1px] border-l border-t", "right-[-1px] top-[-1px] border-r border-t", "bottom-[-1px] left-[-1px] border-b border-l", "bottom-[-1px] right-[-1px] border-b border-r"].map((c) => (
        <span key={c} className={cn("pointer-events-none absolute size-2.5 border-signal", c)} aria-hidden />
      ))}
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
        {ap && (
          <button
            type="button"
            onClick={() => ap.setPlaying(!ap.playing)}
            className="inline-flex h-7 items-center gap-1.5 border border-hairline-strong bg-surface px-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
            aria-label={ap.playing ? "Pause the animation" : "Play the animation"}
          >
            {ap.playing ? <Pause className="size-3" strokeWidth={2} aria-hidden /> : <Play className="size-3" strokeWidth={2} aria-hidden />}
            {ap.playing ? "Pause" : "Play"}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

export function Captions({ steps, ap, className }: { steps: { title: string; text?: string }[]; ap: Autoplay; className?: string }) {
  return (
    <ol className={cn("mt-4 grid gap-3", className)} style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => (
        <li key={s.title}>
          <button type="button" onClick={() => ap.goto(i)} aria-current={ap.step === i ? "step" : undefined} className="group block w-full text-left">
            <span className="relative block h-[3px] w-full overflow-hidden bg-hairline-strong">
              <span
                key={`${i}-${ap.step === i ? ap.cycle : 0}`}
                className={cn("absolute inset-y-0 left-0 block bg-signal", i < ap.step ? "w-full" : i === ap.step ? "dg-fill" : "w-0")}
                style={i === ap.step ? { animationDuration: `${ap.ms}ms`, animationPlayState: ap.running ? "running" : "paused" } : undefined}
                onAnimationEnd={() => i === ap.step && ap.goto((i + 1) % steps.length)}
              />
            </span>
            <span className={cn("mt-2 block text-[12px] leading-4 transition-colors md:text-[13px]", ap.step === i ? "text-foreground" : "text-muted-foreground group-hover:text-foreground")}>
              <span className="font-mono text-signal">{i + 1}</span> {s.title}
            </span>
            {s.text && <span className="mt-1 hidden text-[12px] leading-4 text-muted-foreground lg:block">{s.text}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function Replay({ ap }: { ap: Autoplay }) {
  return (
    <button type="button" onClick={() => ap.goto(0)} className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground underline underline-offset-4 hover:text-foreground">
      <RotateCcw className="size-3" aria-hidden /> Replay
    </button>
  );
}
