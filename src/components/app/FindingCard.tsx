"use client";
import { useState } from "react";
import { Check, ChevronDown, CornerUpLeft, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, Chip, DataTag, Kbd } from "@/components/kit";
import { inr, plural } from "@/lib/ui/format";
import { factLabel, RULE_FAMILY } from "@/lib/ui/facts";
import { fmtFact } from "@/lib/ui/fact-format";
import type { Finding } from "@/lib/ui/types";
import { Resolver } from "./Resolver";
import { useWorkspace } from "./useWorkspace";

const PRESETS = ["Not a real problem", "Handled outside NiryatIQ", "The source will be corrected"];
type Busy = "accept" | "override" | "dismiss" | null;

function Impact({ f }: { f: Finding }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
      {f.impact.inr ? <span className="tabular font-medium">{inr(f.impact.inr)} at risk</span> : null}
      {f.impact.delayDays ? <span className="tabular font-medium">{plural(f.impact.delayDays, "day")} of delay</span> : null}
      {!f.impact.verified && <DataTag kind="unverified" />}
    </div>
  );
}

/** One problem, one card. Collapsed: what and how much. Open: the evidence, the proposed value, why, and three ways out. */
export function FindingCard({ f, open, onToggle, onDecide, onEvidence, onApprovalLink }: {
  f: Finding; open: boolean; onToggle: () => void; busy?: Busy;
  onDecide: (f: Finding, body: { decision: "accept" | "override" | "dismiss"; value?: unknown; reason?: string }) => Promise<boolean>;
  onEvidence: (f: Finding) => void; onApprovalLink: () => void;
}) {
  const w = useWorkspace();
  const s = f.suggestion;
  const [mode, setMode] = useState<"idle" | "other" | "dismiss">("idle");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState<Busy>(null);
  const [why, setWhy] = useState(false);
  const notify = (s?.effect.notifies.length ?? 0) > 0;
  const k = f.factKeys[0];
  const proposed = s ? fmtFact(s.factKey, s.proposed) : "";

  const run = async (b: Busy, body: Parameters<typeof onDecide>[1]) => { setBusy(b); const ok = await onDecide(f, body); setBusy(null); if (ok) { setMode("idle"); setReason(""); setValue(""); } };
  const submitOther = () => {
    if (!value.trim()) { setErr("Enter the value you want to use."); return; }
    if (reason.trim().length < 5) { setErr("Give a reason of at least 5 characters. It goes in the record."); return; }
    setErr(undefined); void run("override", { decision: "override", value: value.trim(), reason: reason.trim() });
  };
  const submitDismiss = () => {
    if (!reason.trim()) { setErr("Choose a reason or write one."); return; }
    setErr(undefined); void run("dismiss", { decision: "dismiss", reason: reason.trim() });
  };

  return (
    <article data-testid={`finding-${f.ruleId}`} data-status={f.status} data-open={open} id={`finding-${f.id}`} className={cn("rounded-[10px] border bg-surface transition-shadow", open ? "border-ink/30 shadow-[0_1px_0_var(--hairline-strong),0_8px_24px_rgb(9_9_11/0.05)]" : "border-hairline")}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 px-4 py-3.5 text-left">
        <span className={cn("mt-0.5 shrink-0 rounded-[3px] px-1.5 py-0.5 font-mono text-[11.5px] leading-4", f.severity === "blocker" ? "bg-risk-soft text-risk" : f.severity === "warning" ? "bg-warn-soft text-warn" : "bg-brand-soft text-signal")}>{f.ruleId}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] leading-6">{f.message}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground">
            <span>{RULE_FAMILY[f.ruleId.split("-")[0]] ?? f.ruleId}</span>
            {s && !open && s.proposed != null && !notify && <span>Proposed: <span className="font-mono text-ink">{proposed}</span></span>}
            {!open && <Impact f={f} />}
          </span>
        </span>
        <ChevronDown className={cn("mt-1 size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div className="space-y-4 border-t border-hairline px-4 pb-4 pt-4">
          <Resolver f={f} m={w.matrix.data} />
          {f.related.length > 0 && (
            <details className="group rounded-[8px] bg-surface-2/60 px-3 py-2 text-[13.5px]" data-testid="related-checks">
              <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-muted-ink"><ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />{plural(f.related.length, "related check")}, same cause</summary>
              <ul className="mt-1.5 space-y-1.5 pb-1">{f.related.map((r) => <li key={r.ruleId} className="flex gap-2"><span className="mt-0.5 shrink-0 rounded-[3px] bg-surface px-1 font-mono text-[11px] leading-4 text-muted-ink ring-1 ring-hairline-strong">{r.ruleId}</span><span className="text-muted-ink">{r.message}</span></li>)}</ul>
            </details>
          )}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <Impact f={f} />
              <button type="button" aria-expanded={why} onClick={() => setWhy((x) => !x)} className="mt-0.5 inline-flex h-8 items-center gap-1 text-[12.5px] text-signal hover:underline" data-testid={`why-${f.ruleId}`}>Why this amount <ChevronDown className={cn("size-3.5 transition-transform", why && "rotate-180")} aria-hidden /></button>
              {why && <p className="max-w-[56ch] text-[13px] leading-5 text-muted-ink" data-testid={`basis-${f.ruleId}`}>{f.impact.basis}{f.source.url ? <> Source: <a href={f.source.url} target="_blank" rel="noreferrer" className="text-signal underline underline-offset-2">{f.source.label}</a></> : <> Source: {f.source.label}</>}{!f.source.verified && " (not yet verified)"}.</p>}
            </div>
            <button type="button" data-testid={`evidence-${f.ruleId}`} onClick={() => onEvidence(f)} className={btn.small}>See where it comes from <Kbd>e</Kbd></button>
          </div>

          {s && s.alternatives.length > 0 && mode === "idle" && (
            <ul className="space-y-1.5 text-[13.5px] leading-5" aria-label="If that is not right">
              {s.alternatives.map((a, i) => <li key={i} className="rounded-[6px] bg-surface-2/60 px-3 py-2 text-muted-ink"><span className="font-mono text-[12.5px] text-ink">{fmtFact(s.factKey, a.value)}</span>: {a.when}</li>)}
            </ul>
          )}

          {notify ? (
            <div className="rounded-[8px] border border-hairline-strong bg-surface-2/50 p-3.5" data-testid={`notify-${f.ruleId}`}>
              <p className="flex items-start gap-2 text-[14px] leading-6"><Mail className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />This one is fixed by the CHA, not by us. NiryatIQ has prepared one email with the correction for you to approve.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" onClick={onApprovalLink} data-testid={`goto-approval-${f.ruleId}`} className={btn.primary}>Go to the approval</button>
                <button type="button" onClick={() => setMode(mode === "dismiss" ? "idle" : "dismiss")} className={btn.ghost}>Dismiss</button>
              </div>
            </div>
          ) : mode === "idle" ? (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={!s || busy !== null} data-testid={`finding-accept-${f.ruleId}`} onClick={() => void run("accept", { decision: "accept" })} className={btn.primary}>
                <Check className="size-4" aria-hidden />{busy === "accept" ? "Saving…" : s ? `Accept ${proposed}` : "Accept"} <Kbd>a</Kbd>
              </button>
              <button type="button" data-testid={`finding-override-${f.ruleId}`} onClick={() => { setMode("other"); setErr(undefined); }} className={btn.secondary}>Use another value</button>
              <button type="button" data-testid={`finding-dismiss-${f.ruleId}`} onClick={() => { setMode("dismiss"); setErr(undefined); }} className={btn.ghost}>Dismiss</button>
            </div>
          ) : null}

          {mode === "other" && (
            <form onSubmit={(e) => { e.preventDefault(); submitOther(); }} className="space-y-3 rounded-[8px] border border-hairline-strong p-3.5" data-testid={`override-form-${f.ruleId}`}>
              <p className="text-[14px] font-medium">Use another value for {factLabel(k).toLowerCase()}</p>
              {s && s.alternatives.length > 0 && <div className="flex flex-wrap gap-2">{s.alternatives.map((a, i) => <button key={i} type="button" onClick={() => setValue(String(a.value))} className={btn.small}>{fmtFact(s.factKey, a.value)}</button>)}</div>}
              <label className="block text-[13px] text-muted-ink">Value<input data-testid="override-value" value={value} onChange={(e) => setValue(e.target.value)} className="mt-1 block h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 font-mono text-[14px] outline-none focus:border-signal md:h-10" /></label>
              <label className="block text-[13px] text-muted-ink">Reason (required)<input data-testid="override-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 block h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[14px] outline-none focus:border-signal md:h-10" /></label>
              {err && <p role="alert" className="text-[13px] text-risk">{err}</p>}
              <div className="flex gap-2"><button type="submit" data-testid="decision-submit" disabled={busy !== null} className={btn.primary}>{busy === "override" ? "Saving…" : "Use this value"}</button><button type="button" onClick={() => { setMode("idle"); setErr(undefined); }} className={btn.ghost}>Cancel</button></div>
            </form>
          )}
          {mode === "dismiss" && (
            <form onSubmit={(e) => { e.preventDefault(); submitDismiss(); }} className="space-y-3 rounded-[8px] border border-hairline-strong p-3.5" data-testid={`dismiss-form-${f.ruleId}`}>
              <p className="text-[14px] font-medium">Dismiss {f.ruleId}</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Reasons">{PRESETS.map((p) => <button key={p} type="button" aria-pressed={reason === p} onClick={() => setReason(p)} className={cn(btn.small, reason === p && "border-ink bg-ink text-bg hover:border-ink")}>{p}</button>)}</div>
              <label className="block text-[13px] text-muted-ink">Reason (required)<input data-testid="dismiss-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 block h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[14px] outline-none focus:border-signal md:h-10" /></label>
              {err && <p role="alert" className="text-[13px] text-risk">{err}</p>}
              <div className="flex gap-2"><button type="submit" data-testid="decision-submit" disabled={busy !== null} className={btn.primary}>{busy === "dismiss" ? "Saving…" : "Dismiss it"}</button><button type="button" onClick={() => { setMode("idle"); setErr(undefined); }} className={btn.ghost}>Cancel</button></div>
            </form>
          )}
        </div>
      )}
    </article>
  );
}

const STATUS_TEXT: Record<string, string> = { accepted: "Accepted", overridden: "Used another value", dismissed: "Dismissed", resolved: "Resolved" };
export function DecidedRow({ f, onUndo }: { f: Finding; onUndo?: (f: Finding) => void }) {
  return (
    <li data-testid={`finding-${f.ruleId}`} data-status={f.status} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] border border-hairline bg-surface-2/40 px-3.5 py-2.5 text-[13.5px]">
      <Check className="size-4 shrink-0 text-v-match" aria-hidden />
      <span className="rounded-[3px] bg-surface px-1.5 font-mono text-[11.5px] leading-5 text-muted-ink ring-1 ring-hairline-strong">{f.ruleId}</span>
      <span className="min-w-0 flex-1 truncate text-muted-ink" title={f.message}>{f.message}</span>
      <Chip tone={f.status === "dismissed" ? "neutral" : "good"} className="h-5 text-[11px]">{STATUS_TEXT[f.status] ?? f.status}</Chip>
      {onUndo && (f.status === "accepted" || f.status === "overridden") && !f.ruleId.startsWith("CHA") && f.ruleId !== "SCH-001" && <button type="button" data-testid={`undo-${f.ruleId}`} onClick={() => onUndo(f)} className="inline-flex h-8 items-center gap-1 text-signal hover:underline"><CornerUpLeft className="size-3.5" aria-hidden /> Undo</button>}
    </li>
  );
}
