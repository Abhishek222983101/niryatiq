"use client";
/**
 * Adapted from 21st.dev "Glowing Effect" by manuarora700 (https://21st.dev/@manuarora700/components/glowing-effect, id 1567).
 * Changes: one cobalt glow from the site's --signal token instead of the rainbow; off for touch and reduced motion;
 * listens only while enabled. Put it inside any `relative` card with a border radius; it draws on the border.
 */
import { memo, useCallback, useEffect, useRef } from "react";
import { animate } from "motion/react";
import { cn } from "@/lib/utils";

export const GlowingEffect = memo(function GlowingEffect({ spread = 28, proximity = 48, inactiveZone = 0.05, borderWidth = 1.5, movementDuration = 1.2, className }: {
  spread?: number; proximity?: number; inactiveZone?: number; borderWidth?: number; movementDuration?: number; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef({ x: 0, y: 0 });
  const frame = useRef(0);
  const move = useCallback((e?: { x: number; y: number }) => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const x = e?.x ?? last.current.x, y = e?.y ?? last.current.y;
      if (e) last.current = { x, y };
      const cx = left + width / 2, cy = top + height / 2;
      if (Math.hypot(x - cx, y - cy) < 0.5 * Math.min(width, height) * inactiveZone) { el.style.setProperty("--active", "0"); return; }
      const active = x > left - proximity && x < left + width + proximity && y > top - proximity && y < top + height + proximity;
      el.style.setProperty("--active", active ? "1" : "0");
      if (!active) return;
      const cur = parseFloat(el.style.getPropertyValue("--start")) || 0;
      const target = (180 * Math.atan2(y - cy, x - cx)) / Math.PI + 90;
      const next = cur + (((target - cur + 180) % 360) - 180);
      animate(cur, next, { duration: movementDuration, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => el.style.setProperty("--start", String(v)) });
    });
  }, [inactiveZone, proximity, movementDuration]);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fine) return;
    const onScroll = () => move();
    const onMove = (e: PointerEvent) => move(e);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.body.addEventListener("pointermove", onMove, { passive: true });
    return () => { cancelAnimationFrame(frame.current); window.removeEventListener("scroll", onScroll); document.body.removeEventListener("pointermove", onMove); };
  }, [move]);

  return (
    <div ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-[inherit]", className)}
      style={{ "--spread": spread, "--start": "0", "--active": "0", "--gw": `${borderWidth}px`,
        "--gradient": "repeating-conic-gradient(from 236.84deg at 50% 50%, var(--signal) 0%, color-mix(in oklab, var(--signal) 35%, transparent) 10%, var(--signal) 20%)" } as React.CSSProperties}>
      <div className={cn("rounded-[inherit]",
        'after:absolute after:inset-[calc(-1*var(--gw))] after:rounded-[inherit] after:content-[""]',
        "after:[border:var(--gw)_solid_transparent] after:[background:var(--gradient)] after:[background-attachment:fixed]",
        "after:opacity-[var(--active)] after:transition-opacity after:duration-300",
        "after:[mask-clip:padding-box,border-box] after:[mask-composite:intersect]",
        "after:[mask-image:linear-gradient(#0000,#0000),conic-gradient(from_calc((var(--start)-var(--spread))*1deg),#00000000_0deg,#fff,#00000000_calc(var(--spread)*2deg))]")} />
    </div>
  );
});
