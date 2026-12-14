"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Fades a block up once it nears the viewport. Content already in view on load is never hidden. No delays. */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<"idle" | "pre" | "in">("idle");
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.95) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time measure after mount
    setS("pre");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setS("in"); io.disconnect(); } }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={cn(s === "pre" && "reveal-pre", s === "in" && "reveal-in", className)}>{children}</div>;
}
