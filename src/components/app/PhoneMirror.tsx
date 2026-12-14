"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Minus, Phone, PhoneOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, StatusMark } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate, useLive } from "@/lib/ui/live";
import { fmtTime } from "@/lib/ui/format";
import type { Action, Call, CallEvent } from "@/lib/ui/types";
import { useWorkspace } from "./useWorkspace";

type State = "ringing" | "talking" | "approved" | "no_answer";
const stateOf = (c: Call, a: Action | undefined): State => (a?.status === "executed" && a.decidedChannel === "voice") ? "approved" : c.status === "no_answer" || c.status === "failed" ? "no_answer" : c.status === "queued" || c.status === "ringing" ? "ringing" : "talking";
const HEAD: Record<State, string> = { ringing: "Calling Ramesh…", talking: "On the call", approved: "Approved by phone", no_answer: "No answer" };
const ANSWERS = [["haan, bhej do", "Yes, send it"], ["1", "Press 1"], ["nahi", "No"]] as const;

/** A live mirror of the owner's call: what the agent says in Hinglish with an English line under it, what was heard, and the green stamp when it is approved.
 *  A practice call places no real call; "Simulate answer" goes down the same path as a real keypress (after 21st "iPhone mockup"). */
export function PhoneMirror() {
  const w = useWorkspace();
  const acts = w.actions.data ?? [];
  const cand = [...acts].reverse().find((a) => a.type === "send_cha_corrections" && a.ladder && (a.ladder.step === "voice" || a.ladder.step === "stopped"));
  const call = useLive(cand ? `call-${cand.id}` : null, () => nq.actions.call(cand!.id, 0), 1000);
  const [min, setMin] = useState(false);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLLIElement>(null);
  const c = call.data?.call, events: CallEvent[] = call.data?.events ?? [];
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [events.length]);
  if (!cand || !c) return null;
  const st = stateOf(c, cand);
  const live = cand.status === "pending" && c.dryRun && st !== "no_answer";

  const answer = async (a: string) => {
    if (!a.trim()) return;
    setBusy(true);
    try { await nq.actions.simulate(cand.id, a.trim()); for (const k of ["actions", "ship", "findings", "matrix", "docs"]) invalidate(`${k}-${w.ref}`); invalidate("ships"); setCustom(""); }
    catch (e) { toast.error(errorCopy(e)); } finally { setBusy(false); }
  };

  if (min) return <button type="button" data-testid="phone-mirror" data-state={st} onClick={() => setMin(false)} className="fixed bottom-20 right-3 z-30 inline-flex h-11 items-center gap-2 rounded-full border border-ink bg-ink px-4 text-[13px] text-bg shadow-lg md:bottom-24 md:right-5"><Phone className="size-4" aria-hidden />{HEAD[st]}</button>;

  return (
    <div data-testid="phone-mirror" data-state={st} role="region" aria-label="Phone call" className="fixed inset-x-3 bottom-20 z-30 md:inset-x-auto md:bottom-24 md:right-5 md:w-[300px] [html[data-tour]_&]:bottom-[170px]">
      <div className="overflow-hidden rounded-[34px] border-[7px] border-[#0b0b0d] bg-[#0b0b0d] shadow-[0_24px_60px_rgb(9_9_11/0.35)]">
        <div className="relative flex max-h-[min(520px,62dvh)] flex-col rounded-[27px] bg-surface text-ink">
          <div className="absolute left-1/2 top-2 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#0b0b0d]" aria-hidden />
          <div className="flex items-end justify-between px-5 pb-2 pt-9">
            <div>
              <p className="text-[11.5px] text-muted-foreground">NiryatIQ · •••• {c.toLast4 ?? "0000"}</p>
              <p className="flex items-center gap-1.5 text-[15px] font-medium" role="status" aria-live="polite">
                {st === "approved" ? <StatusMark state="done" size={16} /> : st === "no_answer" ? <PhoneOff className="size-4 text-muted-ink" aria-hidden /> : <StatusMark state="working" size={14} />}
                <span key={st} className={st === "approved" ? "stamp-in text-good" : ""}>{HEAD[st]}</span>
              </p>
            </div>
            <button type="button" onClick={() => setMin(true)} aria-label="Minimise the call" className="inline-flex size-9 items-center justify-center rounded-full text-muted-ink hover:bg-surface-2"><Minus className="size-4" aria-hidden /></button>
          </div>
          {c.dryRun && <p className="mx-4 mb-2 rounded-[6px] bg-warn-soft px-2.5 py-1 text-[11.5px] text-warn">Practice call. No real call is placed.</p>}
          <ol aria-live="polite" aria-relevant="additions" className="scroll-thin min-h-[120px] flex-1 space-y-2.5 overflow-y-auto px-4 pb-3">
            {events.filter((e) => e.kind !== "status").map((e) => (
              <li key={e.seq} data-testid="caption-line" data-kind={e.kind} className={cn("fade-up max-w-[88%] rounded-[14px] px-3 py-2 text-[13px] leading-[19px]", e.kind === "said" ? "self-start rounded-bl-[4px] bg-surface-2" : "ml-auto rounded-br-[4px] bg-ink text-bg")}>
                <p lang="hi-Latn">{e.textHi}</p>
                {e.textEn && <p className={cn("mt-0.5 text-[11.5px] leading-4", e.kind === "said" ? "text-muted-foreground" : "text-bg/70")}>{e.textEn}</p>}
                <time dateTime={e.at} className="sr-only">{fmtTime(e.at)}</time>
              </li>
            ))}
            <li ref={end} aria-hidden />
          </ol>
          {live && (
            <div className="space-y-2 border-t border-hairline px-3 pb-3.5 pt-2.5">
              <p className="text-[11.5px] text-muted-foreground">Simulate the answer</p>
              <div className="flex flex-wrap gap-1.5">{ANSWERS.map(([a, t]) => <button key={a} type="button" disabled={busy} data-testid={`simulate-${a === "haan, bhej do" ? "yes" : a === "1" ? "digit" : "no"}`} onClick={() => void answer(a)} title={t} className="h-9 rounded-[3px] border border-hairline-strong px-2.5 text-[12.5px] hover:border-ink/40 disabled:opacity-50">{a}</button>)}</div>
              <form onSubmit={(e) => { e.preventDefault(); void answer(custom); }} className="flex gap-1.5"><input aria-label="Type an answer" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="or type what Ramesh says" className="h-9 min-w-0 flex-1 rounded-[3px] border border-hairline-strong bg-surface px-2.5 text-[12.5px] outline-none focus:border-signal" /><button type="submit" data-testid="simulate-answer" disabled={busy || !custom.trim()} className={cn(btn.small, "h-9")}>Send</button></form>
            </div>
          )}
          {st === "approved" && <p className="border-t border-hairline px-4 py-3 text-[12.5px] text-muted-ink">One action approved: the correction email to the CHA. The ID cannot be reused.</p>}
        </div>
      </div>
    </div>
  );
}
