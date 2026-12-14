import { cn } from "@/lib/utils";

/** Button class sets. A plain module (no "use client") so server components can read the strings. */
const base = "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[3px] text-[14px] font-medium transition-[background-color,transform,border-color,color] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";
export const btn = {
  primary: cn(base, "h-11 bg-brand px-5 text-brand-ink hover:bg-brand-hover md:h-10"),
  secondary: cn(base, "h-11 border border-hairline-strong bg-surface px-4 hover:border-ink/40 md:h-10"),
  ghost: cn(base, "h-11 px-3 text-muted-ink hover:bg-surface-2 hover:text-ink md:h-9"),
  small: cn(base, "h-9 border border-hairline-strong bg-surface px-3 text-[13px] hover:border-ink/40"),
  danger: cn(base, "h-11 border border-risk/40 bg-surface px-4 text-risk hover:bg-risk-soft md:h-10"),
};
