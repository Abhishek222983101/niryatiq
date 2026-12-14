"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Adds `is-in` once the box scrolls into view, so CSS animations marked `.nq-grow` inside start then, not on page load. */
export function InView({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={cn("nq-inview", on && "is-in", className)}>{children}</div>;
}
