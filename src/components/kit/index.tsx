"use client";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, Copy, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { ago, shortHash } from "@/lib/ui/format";
import { Frame } from "@/components/landing/Frame";
import { NqError, errorCopy } from "@/lib/ui/nq";

/* ---------- layout ---------- */

/** Page section on the same hairline rails as the landing. */
export function Section({ id, children, tone, className }: { id?: string; children: ReactNode; tone?: "muted"; className?: string }) {
  return <Frame id={id} tone={tone} inner={cn("py-10 md:py-14", className)}>{children}</Frame>;
}

/** Header block for every inner page: what it is, one line, and what to do next. No eyebrow: the header already says where you are. */
export function PageHeader({ title, children, actions, className, eyebrow }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string; tight?: boolean; eyebrow?: ReactNode }) {
  return (
    <section className="relative border-b border-hairline bg-surface/60" data-testid="page-header">
      <div className={cn("relative mx-auto w-full max-w-[1440px] px-4 pb-7 pt-8 md:px-8 md:pb-8 md:pt-10", className)}>
        <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            {eyebrow && <p className="mb-2 font-mono text-[12px] text-muted-ink">{eyebrow}</p>}
            <h1 className="font-display text-[38px] leading-[1.02] tracking-[-0.01em] text-balance md:text-[46px]">{title}</h1>
            {children && <p className="mt-3 max-w-[62ch] text-[15.5px] leading-6 text-muted-ink">{children}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </div>
    </section>
  );
}

/** The one body container every app page uses, so headings, panels and tables share the same left edge. */
export const PAGE = "mx-auto w-full max-w-[1440px] px-4 md:px-8";

export function H2({ children, sub, className }: { children: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 md:mb-5", className)}>
      <h2 className="text-[18px] font-medium leading-[26px] md:text-[20px] md:leading-[28px]">{children}</h2>
      {sub && <p className="mt-1 max-w-[64ch] text-[14px] leading-6 text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function Panel({ title, right, children, className, tone, pad = true, id }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; tone?: "tint" | "good" | "warn" | "risk"; pad?: boolean; id?: string }) {
  const t = tone ? { tint: "bg-brand-soft", good: "bg-good-soft", warn: "bg-warn-soft", risk: "bg-risk-soft" }[tone] : "";
  return (
    <div id={id} className={cn("min-w-0 rounded-[10px] border border-hairline bg-surface", t, className)}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-4 py-3">
          <h3 className="text-[14px] font-medium">{title}</h3>
          {right}
        </div>
      )}
      <div className={cn(pad && "p-4")}>{children}</div>
    </div>
  );
}

/* ---------- buttons ---------- */

export { btn } from "./btn";
import { btn } from "./btn";

export function LinkButton({ href, children, variant = "primary", external, className }: { href: string; children: ReactNode; variant?: keyof typeof btn; external?: boolean; className?: string }) {
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cn(btn[variant], className)}>{children}</a>
  ) : (
    <Link href={href} className={cn(btn[variant], className)}>{children}</Link>
  );
}

/* ---------- proof + data tags ---------- */

export function proofKind(url: string): string {
  if (url.includes("github.com")) return "GitHub";
  if (url.includes("wandb.ai")) return "W&B";
  if (url.startsWith("/")) return "this site";
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return "link"; }
}

/** A claim's proof: one chip, always opens the real thing. */
export function ProofChip({ href, label, className }: { href: string; label?: string; className?: string }) {
  const ext = !href.startsWith("/");
  const kind = proofKind(href);
  const inner = (
    <>
      <span className="size-1.5 rounded-full bg-stamp" aria-hidden />
      <span className="min-w-0 truncate">{label ?? kind}</span>
      {label && <span className="shrink-0 text-muted-foreground">{kind}</span>}
      <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden />
    </>
  );
  const cls = cn("inline-flex min-h-6 max-w-full items-center gap-1.5 rounded-sm border border-hairline-strong bg-surface px-2 font-mono text-[11.5px] leading-5 text-stamp transition-colors hover:border-stamp hover:bg-brand-soft", className);
  return ext ? <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a> : <Link href={href} className={cls}>{inner}</Link>;
}

/**
 * Where a number came from (DESIGN-SYSTEM §1.2). `live` = from the API with its age; `demo` = seeded fixture;
 * `estimate` = computed with an unverified input; `unverified` = a rate or rule without a source, shown as "verified:false".
 */
export function DataTag({ kind = "live", at, stale, className }: { kind?: "live" | "demo" | "estimate" | "unverified"; at?: string | number | null; stale?: boolean; className?: string }) {
  if (kind === "unverified") return <span title="This rate or rule has no source yet" className={cn("inline-flex items-center rounded-sm border border-warn/60 bg-warn-soft px-1.5 font-mono text-[11px] leading-5 text-warn", className)}>verified:false</span>;
  if (kind === "estimate") return <span title="Computed with an input that is not verified" className={cn("inline-flex items-center rounded-sm border border-hairline-strong px-1.5 font-mono text-[11px] leading-5 text-muted-foreground", className)}>estimate</span>;
  if (kind === "demo") return <span title="Seeded demo data" className={cn("inline-flex items-center rounded-sm border border-hairline-strong px-1.5 font-mono text-[11px] leading-5 text-muted-foreground", className)}>demo</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap font-mono text-[11px] leading-5", stale ? "text-warn" : "text-muted-foreground", className)}>
      <span className={cn("size-1.5 rounded-full", stale ? "bg-warn" : "pulse-dot bg-live")} aria-hidden />
      {stale ? "stale" : "live"}
      {at ? <span>{ago(at)}</span> : null}
    </span>
  );
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); toast.success("Copied"); setTimeout(() => setDone(false), 1500); } catch { toast.error("Could not copy"); } }}
      className={cn("inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-hairline-strong bg-surface px-2.5 text-[12px] text-muted-ink transition-colors hover:text-ink", className)}
      aria-label={label}
    >
      {done ? <Check className="size-3.5 text-good" strokeWidth={2} /> : <Copy className="size-3.5" strokeWidth={1.75} />}
      {done ? "Copied" : label}
    </button>
  );
}

export function Hash({ value, href, a = 6, b = 4, className }: { value: string; href?: string; a?: number; b?: number; className?: string }) {
  const body = <span title={value} className="font-mono text-[13px]">{shortHash(value, a, b)}</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      {href ? <a href={href} target="_blank" rel="noreferrer" className="text-signal underline decoration-transparent underline-offset-4 hover:decoration-signal">{body}</a> : body}
      <button type="button" aria-label="Copy" onClick={() => { navigator.clipboard?.writeText(value); toast.success("Copied"); }} className="inline-flex size-6 items-center justify-center text-muted-foreground hover:text-ink"><Copy className="size-3" /></button>
    </span>
  );
}

/** A small mark with a state: the spinner closes into a ring, the ring runs out into a check or a cross (one pen stroke; after 21st "Run check"). */
export function StatusMark({ state, size = 16, className }: { state: "idle" | "working" | "done" | "failed"; size?: number; className?: string }) {
  const color = state === "done" ? "text-good" : state === "failed" ? "text-risk" : state === "working" ? "text-signal" : "text-muted-foreground";
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden className={cn("shrink-0", color, className)}>
      <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" opacity={state === "working" ? 0.25 : state === "idle" ? 0.5 : 1} strokeDasharray={state === "idle" ? "2 2.2" : undefined} />
      {state === "working" && <path d="M8 1.8a6.2 6.2 0 0 1 6.2 6.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="ring-spin" />}
      {state === "done" && <path d="M5 8.3l2.2 2.2L11.2 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="check-draw" />}
      {state === "failed" && <path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="check-draw" />}
    </svg>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[3px] border border-hairline-strong bg-surface-2 px-1 font-mono text-[11px] text-muted-ink">{children}</kbd>;
}

/* ---------- data display ---------- */

export function Stat({ label, value, sub, tag, href, className }: { label: string; value: ReactNode; sub?: ReactNode; tag?: ReactNode; href?: string; className?: string }) {
  const body = (
    <div className={cn("group h-full rounded-[10px] border border-hairline bg-surface p-4 transition-colors md:p-5", href && "hover:border-hairline-strong", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        {tag}
      </div>
      <p className="tabular mt-2 text-[32px] font-medium leading-9 tracking-[-0.02em] md:text-[44px] md:leading-[48px]">{value}</p>
      {sub && <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

export function EmptyState({ title, children, action, className }: { title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[10px] border border-dashed border-hairline-strong bg-surface-2/50 px-5 py-8 text-center", className)}>
      <p className="text-[15px] font-medium">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-[48ch] text-[14px] leading-6 text-muted-foreground">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** Plain message, a way out, and the screen keeps what it had. `E_NOT_BUILT` reads as "not connected yet", never as a crash (D-F25). */
export function ErrorState({ what, error, onRetry, className }: { what: string; error?: unknown; onRetry?: () => void; className?: string }) {
  const notBuilt = error instanceof NqError && error.notBuilt;
  const msg = notBuilt ? `${what[0].toUpperCase()}${what.slice(1)} isn't connected yet.` : error ? errorCopy(error) : `Couldn't load ${what}.`;
  return (
    <div role="alert" data-testid="error-state" data-code={error instanceof NqError ? error.code : undefined} className={cn("flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-4 py-3 text-[14px]", notBuilt ? "border-hairline-strong bg-surface-2/60 text-muted-ink" : "border-warn/40 bg-warn-soft text-warn", className)}>
      <span>{msg}</span>
      {onRetry && <button type="button" onClick={onRetry} className="inline-flex h-8 items-center gap-1.5 underline underline-offset-4"><RefreshCw className="size-3.5" aria-hidden /> Try again</button>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-surface-2", className)} aria-hidden />;
}

export function CodeBlock({ code, lang, title, className }: { code: string; lang?: string; title?: string; className?: string }) {
  return (
    <div className={cn("group relative overflow-hidden rounded-[10px] border border-hairline-strong bg-[#0d0e12] text-[#e7e8ee]", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[11.5px] text-white/50">{title ?? lang ?? "shell"}</span>
        <CopyButton text={code} className="h-7 border-white/15 bg-transparent text-white/70 hover:text-white" />
      </div>
      <pre tabIndex={0} role="region" aria-label={`Code: ${title ?? lang ?? "shell"}`} className="overflow-x-auto p-4 font-mono text-[13px] leading-6"><code>{code}</code></pre>
    </div>
  );
}

/** Real tabs: arrow keys move, Home/End jump, only the active tab is in the tab order. */
export function Tabs({ tabs, value, onChange, className, label = "Sections" }: { tabs: { id: string; label: string; count?: number; testid?: string; alert?: boolean }[]; value: string; onChange: (id: string) => void; className?: string; label?: string }) {
  const base = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    let n = i;
    if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[tabs[n].id]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={cn("inline-flex max-w-full overflow-x-auto rounded-full border border-hairline-strong bg-surface p-1 scroll-thin", className)}>
      {tabs.map((t) => (
        <button key={t.id} ref={(el) => { refs.current[t.id] = el; }} id={`${base}-${t.id}`} role="tab" aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1} data-testid={t.testid} onClick={() => onChange(t.id)}
          className={cn("relative h-11 shrink-0 rounded-full px-4 text-[13.5px] transition-colors md:h-9", value === t.id ? "text-bg" : "text-muted-ink hover:text-ink")}>
          {value === t.id && <motion.span layoutId={`${base}-thumb`} className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", bounce: 0.18, duration: 0.4 }} aria-hidden />}
          <span className="relative">
            {t.label}
            {t.count != null && <span className={cn("ml-1.5 font-mono text-[11px]", value === t.id ? "text-bg/80" : "text-muted-foreground")}>{t.count}</span>}
          </span>
          {t.alert && value !== t.id && <span className="absolute right-2 top-1.5 size-1.5 rounded-full bg-risk" aria-hidden />}
        </button>
      ))}
    </div>
  );
}

export function Chip({ children, tone = "neutral", className, title }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "risk" | "info"; className?: string; title?: string }) {
  const t = { neutral: "border-hairline-strong text-muted-ink", good: "border-good/40 bg-good-soft text-good", warn: "border-warn/40 bg-warn-soft text-warn", risk: "border-risk/40 bg-risk-soft text-risk", info: "border-signal/30 bg-brand-soft text-signal" }[tone];
  return <span title={title} className={cn("inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[4px] border px-2 text-[12px] leading-none", t, className)}>{children}</span>;
}

export function Switch({ checked, onChange, label, testid, count }: { checked: boolean; onChange: (v: boolean) => void; label: string; testid?: string; count?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} data-testid={testid} onClick={() => onChange(!checked)} className="inline-flex h-11 items-center gap-2.5 whitespace-nowrap rounded-[3px] px-1 text-[14px] text-muted-ink hover:text-ink md:h-9">
      <span className={cn("relative h-[18px] w-8 rounded-full border transition-colors", checked ? "border-ink bg-ink" : "border-hairline-strong bg-surface-2")} aria-hidden>
        <span className={cn("absolute top-[2px] size-3 rounded-full transition-all duration-200", checked ? "left-[16px] bg-bg" : "left-[2px] bg-muted-foreground")} />
      </span>
      {label}{count != null && <span className="tabular font-mono text-[12px] text-muted-foreground">{count}</span>}
    </button>
  );
}

export function Dismiss({ onClick, label = "Close", className }: { onClick: () => void; label?: string; className?: string }) {
  return <button type="button" onClick={onClick} aria-label={label} className={cn("inline-flex size-11 items-center justify-center rounded-[3px] text-muted-ink hover:bg-surface-2 hover:text-ink md:size-9", className)}><X className="size-4" aria-hidden /></button>;
}
