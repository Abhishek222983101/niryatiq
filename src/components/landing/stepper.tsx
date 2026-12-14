"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "@/lib/ui/live";
import { cn } from "@/lib/utils";

/** True while the element is on screen. The component owns the ref; this only reads it in an effect. */
export function useInView(ref: RefObject<HTMLElement | null>, threshold = 0.35) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
  return inView;
}

/** Autoplaying steps that loop while the widget is on screen (`inView`), pause on request, and never autoplay under reduced motion. */
export function useStepper(durations: number[], inView: boolean) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [run, setRun] = useState(0);
  const n = durations.length;
  const auto = inView && !paused && !reduced;
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % n), durations[step]);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, step, run]);
  const go = useCallback((i: number) => { setStep(i); setRun((x) => x + 1); }, []);
  return { step, go, auto, paused, setPaused, run, ms: durations[step], reduced };
}
