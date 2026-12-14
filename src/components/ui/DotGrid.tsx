import { cn } from "@/lib/utils";

/** Dotted background. Absolute, non-interactive; place inside a `relative` parent. Colour follows `currentColor` (ink at low alpha by default). */
export function DotGrid({ className, size = 18, fade = true }: { className?: string; size?: number; fade?: boolean }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 text-ink/[0.16]", className)}
      style={{
        backgroundImage: "radial-gradient(currentColor 1px, transparent 1.2px)",
        backgroundSize: `${size}px ${size}px`,
        maskImage: fade ? "radial-gradient(ellipse at center, #000 35%, transparent 100%)" : undefined,
        WebkitMaskImage: fade ? "radial-gradient(ellipse at center, #000 35%, transparent 100%)" : undefined,
      }}
    />
  );
}
