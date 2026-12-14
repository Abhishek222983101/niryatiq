"use client";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusMark } from "@/components/kit";
import { docName, factLabel } from "@/lib/ui/facts";
import { fmtTime, plural } from "@/lib/ui/format";
import type { AuditEvent } from "@/lib/ui/types";
import { useWorkspace } from "./useWorkspace";

const AGENT: Record<string, string> = { mailroom: "Mailroom", reader: "Reader", examiner: "Examiner", customs: "Customs desk", clerk: "Clerk", archivist: "Archivist", dispatcher: "Dispatcher" };
const d = (e: AuditEvent, k: string, alt?: string) => (e.data[k] ?? (alt ? e.data[alt] : undefined)) as string | number | undefined;
const oneSentence = (s: string, max = 150) => { const t = s.replace(/\s+/g, " ").trim(); const i = t.search(/[.!?]\s/); const c = i > 20 ? t.slice(0, i + 1) : t; return c.length > max ? `${c.slice(0, max - 1)}…` : c; };

/** Audit events in plain words. Returns null for events that are not worth a row. */
export function deskRow(e: AuditEvent): { who: string; text: string } | null {
  const who = e.actor.kind === "agent" ? AGENT[e.actor.id] ?? e.actor.id : e.actor.kind === "user" ? "You" : "System";
  switch (e.type) {
    case "document.received": { const via = d(e, "via", "channel"); return { who, text: `Received ${d(e, "file", "fileName")}${via === "whatsapp" ? " on WhatsApp" : via === "email" ? " by email" : via === "upload" ? " from an upload" : ""}` }; }
    case "document.classified": return { who, text: `Typed ${d(e, "file", "fileName")} as ${docName(String(d(e, "docType")))} (${Math.round(Number(d(e, "confidence") ?? 0) * 100)} % sure)` };
    case "document.read": { const n = Number(d(e, "facts", "fields") ?? 0); return { who, text: n > 0 ? `Read ${d(e, "file", "fileName")}: ${plural(n, "field")}, each with its source` : `Filed ${d(e, "file", "fileName")}; nothing to check on it` }; }
    case "document.failed": return { who, text: `Couldn't read ${d(e, "file", "fileName")}` };
    case "document.filed": return { who, text: `Filed ${d(e, "file", "fileName")} to this shipment${d(e, "reason") ? `: ${d(e, "reason")}` : ""}` };
    case "check.completed": return { who, text: `Compared every fact across every document: ${plural(Number(d(e, "blockers") ?? 0), "blocker")}` };
    case "finding.created": return { who, text: d(e, "message") ? `Raised ${d(e, "ruleId")}: ${oneSentence(String(d(e, "message")))}` : `Raised ${d(e, "ruleId")}${d(e, "severity") ? ` as a ${d(e, "severity")}` : ""}` };
    case "finding.decided": return { who, text: `${d(e, "decision") === "accept" ? "Accepted the fix for" : d(e, "decision") === "override" ? "Used another value for" : "Dismissed"} ${d(e, "ruleId")}` };
    case "fact.verified": return { who, text: `Verified ${factLabel(String(d(e, "factKey")))} (version ${d(e, "version")})` };
    case "fact.restored": return { who, text: `Restored ${factLabel(String(d(e, "factKey")))}` };
    case "finding.resolved": return { who, text: "Cleared a finding after the correction went out" };
    case "action.created": return { who, text: "Prepared something for your OK" };
    case "action.approved": return { who, text: `Approved by ${d(e, "channel") === "voice" ? "phone" : "you in the app"}` };
    case "action.executed": return { who, text: "Sent it" };
    case "dispatcher.email.sent": return { who, text: "Emailed you: a decision is waiting" };
    case "call.started": return { who, text: d(e, "dryRun") ? "Started a practice call (no real call)" : "Calling you" };
    case "pack.generated": return { who, text: `Wrote ${plural(Number(d(e, "documents") ?? 0), "document")}; value check found ${plural(Number(d(e, "differences") ?? 0), "difference")}` };
    case "exchange.built": return { who, text: "Built the Exchange package" };
    case "shipment.status": return { who, text: `Status is now ${String(d(e, "status")).replace(/_/g, " ")}` };
    case "job.failed": return { who, text: `A step failed (${d(e, "code") ?? "error"}). It will retry.` };
    default: return null;
  }
}

/** The agent trail (after 21st "Agent activity"): newest on top, one sentence each, a summary when idle. */
export function LiveDesk({ compact }: { compact?: boolean }) {
  const { events, working, eventsError, eventsReady, setTab } = useWorkspace();
  const rows = useMemo(() => events.map((e) => ({ e, r: deskRow(e) })).filter((x) => x.r).reverse(), [events]);
  const [open, setOpen] = useState(!compact);
  // rows that arrive after the first paint animate in; the ones already there do not
  const [base, setBase] = useState<number | null>(null);
  if (base === null && events.length) setBase(events[events.length - 1].seq);
  const fresh = (seq: number) => base !== null && seq > base;
  const started = events.find((e) => e.type === "document.received")?.at;
  const ended = events.length ? events[events.length - 1].at : undefined;
  const secs = started && ended ? Math.max(1, Math.round((Date.parse(ended) - Date.parse(started)) / 1000)) : null;
  const expanded = open || working;

  return (
    <section aria-label="Live desk" data-testid="live-desk" data-steps={rows.length} className="rounded-[10px] border border-hairline bg-surface">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={expanded} className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-2.5 text-left">
        <span className="flex items-center gap-2 text-[13px] font-medium text-muted-ink"><StatusMark state={working ? "working" : rows.length ? "done" : "idle"} size={14} />Live desk</span>
        <span className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          {working ? "Working…" : rows.length ? `${plural(rows.length, "step")}${secs && secs < 3600 ? ` · ${secs} s` : ""}` : "Idle"}
          <ChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} aria-hidden />
        </span>
      </button>
      {expanded && (
        <div className="border-t border-hairline">
          {eventsReady && eventsError && !rows.length ? <p className="px-4 py-3 text-[13px] text-muted-ink">{eventsError.notBuilt ? "The live feed isn't connected yet." : "Can't reach the live feed. Retrying."}</p>
            : !rows.length ? <p className="px-4 py-3 text-[13px] text-muted-ink">Nothing yet. Add a document and the agents start here.</p>
            : (
              <ol aria-live="polite" aria-relevant="additions" aria-label="Agent steps, newest first" tabIndex={0} className="py-1.5">
                {rows.slice(0, 5).map(({ e, r }) => (
                  <li key={e.seq} data-testid="desk-row" className={cn("flex gap-2.5 px-4 py-1.5", fresh(e.seq) && "fade-up")}>
                    <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", e.actor.kind === "user" ? "bg-signal" : "bg-muted-foreground/60")} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px]" title={`${r!.who} ${r!.text}`}><span className="font-medium">{r!.who}</span> <span className="text-muted-ink">{r!.text}</span></span>
                    <time dateTime={e.at} className="shrink-0 pt-px font-mono text-[11px] text-muted-foreground">{fmtTime(e.at)}</time>
                  </li>
                ))}
              </ol>
            )}
          {rows.length > 5 && (
            <button type="button" onClick={() => setTab("timeline")} data-testid="desk-all" className="flex h-10 w-full items-center justify-center gap-1 border-t border-hairline text-[13px] font-medium text-signal hover:bg-surface-2">
              All {rows.length} steps in the timeline →
            </button>
          )}
        </div>
      )}
    </section>
  );
}
