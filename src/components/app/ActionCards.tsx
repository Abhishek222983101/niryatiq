"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Mail, PhoneCall, ShieldCheck, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, Chip } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate, useTick } from "@/lib/ui/live";
import { until, CHA_NAME } from "@/lib/ui/format";
import type { Action } from "@/lib/ui/types";
import { useShell } from "./providers";
import { useWorkspace } from "./useWorkspace";

const TYPE: Record<string, string> = { send_cha_corrections: "Email to the CHA", handoff_exchange: "Hand off to the CHA", send_ship_advice: "Shipment advice", generate_pack: "Generate the pack", apply_suggestion: "Apply a fix" };
const STEPS = [["in_app", "In the app"], ["email", "Email"], ["voice", "Call"]] as const;
const KEYS = ["ship", "matrix", "findings", "docs", "actions", "pack", "exchange"];

export function LadderTrack({ step }: { step: NonNullable<Action["ladder"]>["step"] }) {
  const at = step === "stopped" ? 3 : STEPS.findIndex(([s]) => s === step);
  return (
    <ol className="flex items-center gap-1.5 text-[11.5px]" aria-label="Reminder ladder">
      {STEPS.map(([s, label], i) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn("inline-flex items-center gap-1", i < at ? "text-muted-foreground" : i === at ? "font-medium text-ink" : "text-muted-foreground/60")}>
            {i === at && step !== "stopped" ? <span className="size-1.5 animate-pulse rounded-full bg-signal" aria-hidden /> : i < at ? <Check className="size-3" aria-hidden /> : <span className="size-1.5 rounded-full bg-hairline-strong" aria-hidden />}{label}
          </span>
          {i < STEPS.length - 1 && <span className="h-px w-3 bg-hairline-strong" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

/** Things that leave the system need one yes. One card per pending action, with what exactly will happen and how long the offer lasts. */
export function ActionCards() {
  const w = useWorkspace();
  const { requireOwner } = useShell();
  const [busy, setBusy] = useState<string | null>(null);
  useTick(15000);
  const all = w.actions.data ?? [];
  const pending = all.filter((a) => a.status === "pending");
  const done = all.filter((a) => a.status === "executed" || a.status === "rejected" || a.status === "expired").sort((x, y) => (y.decidedAt ?? y.expiresAt).localeCompare(x.decidedAt ?? x.expiresAt)).slice(0, 2); // newest decision first
  if (!pending.length && !done.length) return null;

  const decide = async (a: Action, kind: "approve" | "reject") => {
    if (kind === "approve" && !(await requireOwner())) return;
    setBusy(a.id + kind);
    try {
      if (kind === "approve") await nq.actions.approve(a.id, "app"); else await nq.actions.reject(a.id);
      for (const k of KEYS) invalidate(`${k}-${w.ref}`);
      invalidate("ships");
      toast.success(kind === "approve" ? "Approved and sent" : "Rejected");
    } catch (e) { toast.error(errorCopy(e)); for (const k of KEYS) invalidate(`${k}-${w.ref}`); }
    finally { setBusy(null); }
  };

  // the ladder calls by itself after 4 min away; this asks for the call now (same guards: CALL_TO only, caps, dry run)
  const ring = async (a: Action) => {
    if (!(await requireOwner())) return;
    setBusy(a.id + "ring");
    try { const r = await nq.actions.ring(a.id); invalidate(`actions-${w.ref}`); toast.success(r.result.startsWith("dry run") ? "Practice call started: answer it on the phone panel" : r.result.startsWith("skipped") ? r.result.replace(/^skipped: /, "Not calling: ") : "Calling you now"); }
    catch (e) { toast.error(errorCopy(e)); } finally { setBusy(null); }
  };

  return (
    <section aria-label="Needs your OK" className="space-y-2.5">
      {pending.map((a) => {
        const u = until(a.expiresAt);
        return (
          <div key={a.id} data-testid={`action-card-${a.id}`} data-status={a.status} className="rounded-[10px] border border-ink/25 bg-surface shadow-[0_1px_0_var(--hairline-strong)]">
            <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-2.5">
              <h2 className="flex items-center gap-1.5 text-[13px] font-medium"><ShieldCheck className="size-3.5 text-muted-ink" aria-hidden />Needs your OK</h2>
              <Chip className="h-5 text-[11px]">{TYPE[a.type] ?? a.type}</Chip>
            </div>
            <div className="space-y-3 px-4 py-3">
              {(a.type === "send_cha_corrections" || a.type === "handoff_exchange") && <p className="text-[12.5px] text-muted-ink">To <span className="font-medium text-ink">{CHA_NAME}</span> (CHA)</p>}
              <p className="text-[13.5px] leading-[21px]" data-testid="action-summary">{a.summary}</p>
              {a.ladder && a.ladder.step !== "stopped" && <LadderTrack step={a.ladder.step} />}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" data-testid={`action-approve-${a.id}`} disabled={!!busy} onClick={() => void decide(a, "approve")} className={cn(btn.primary, "flex-1")}>{busy === a.id + "approve" ? "Sending…" : a.type === "handoff_exchange" ? "Approve and send" : "Approve and send"}</button>
                <button type="button" data-testid={`action-reject-${a.id}`} disabled={!!busy} onClick={() => void decide(a, "reject")} className={btn.ghost}>Not now</button>
              </div>
              <p className="flex flex-wrap items-center gap-x-1 text-[12px] text-muted-foreground">One yes, one action. {u && !u.overdue ? `The offer ends in ${u.text}.` : "This offer has ended."}
                {a.type === "send_cha_corrections"
                  ? <button type="button" data-testid={`action-ring-${a.id}`} disabled={!!busy} onClick={() => void ring(a)} className="inline-flex h-7 items-center gap-1 rounded-full px-1.5 font-medium text-signal hover:underline"><Phone className="size-3.5" aria-hidden />{busy === a.id + "ring" ? "Calling…" : "Answer by phone"}</button>
                  : " Also answerable by phone."}
              </p>
            </div>
          </div>
        );
      })}
      {done.map((a) => (
        <div key={a.id} data-testid={`action-done-${a.id}`} className="flex items-start gap-2.5 rounded-[10px] border border-hairline bg-surface-2/50 px-3.5 py-2.5 text-[13px]">
          {a.decidedChannel === "voice" ? <PhoneCall className="mt-0.5 size-4 shrink-0 text-v-match" aria-hidden /> : a.type.includes("cha") || a.type.includes("handoff") ? <Mail className="mt-0.5 size-4 shrink-0 text-v-match" aria-hidden /> : <Check className="mt-0.5 size-4 shrink-0 text-v-match" aria-hidden />}
          <p className="min-w-0 text-muted-ink"><span className="font-medium text-ink">{a.status === "executed" ? (a.decidedChannel === "voice" ? "Approved by phone" : "Approved in the app") : a.status === "rejected" ? "Rejected" : "Expired"}</span> · {TYPE[a.type] ?? a.type}</p>
        </div>
      ))}
    </section>
  );
}
