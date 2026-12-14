import { cn } from "@/lib/utils";
import { DotGrid } from "./DotGrid";

/** Dotted panel with four corner brackets and an optional `[ label ]` tag. Content sits above the dots. */
export function CornerFrame({ label, children, className, dots = true, tone = "light" }: { label?: string; children: React.ReactNode; className?: string; dots?: boolean; tone?: "light" | "dark" }) {
  const b = cn("pointer-events-none absolute size-3.5", tone === "dark" ? "border-white/45" : "border-ink/45");
  return (
    <div className={cn("relative", tone === "dark" ? "bg-[#0a0b10] text-white" : "bg-surface", className)}>
      {dots && <DotGrid className={tone === "dark" ? "text-white/[0.16]" : undefined} />}
      <span aria-hidden className={cn(b, "left-0 top-0 border-l-2 border-t-2")} />
      <span aria-hidden className={cn(b, "right-0 top-0 border-r-2 border-t-2")} />
      <span aria-hidden className={cn(b, "bottom-0 left-0 border-b-2 border-l-2")} />
      <span aria-hidden className={cn(b, "bottom-0 right-0 border-b-2 border-r-2")} />
      {label && <span className={cn("absolute right-4 top-3 z-10 font-mono text-[12px]", tone === "dark" ? "text-white/55" : "text-muted-ink")}>[ {label} ]</span>}
      <div className="relative">{children}</div>
    </div>
  );
}
