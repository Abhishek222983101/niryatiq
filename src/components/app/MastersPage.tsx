"use client";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { btn, Chip, DataTag, EmptyState, ErrorState, PageHeader, Panel, Skeleton, StatusMark, Tabs } from "@/components/kit";
import { Dialog } from "@/components/kit/Dialog";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate, useLive } from "@/lib/ui/live";
import { ago, plural } from "@/lib/ui/format";
import type { MasterKind, OrgSettingsView } from "@/lib/ui/types";
import { useShell } from "./providers";

const TABS = [
  { id: "org", label: "Organisation" }, { id: "products", label: "Products" }, { id: "lc", label: "LC" }, { id: "licences", label: "Advance licences" },
  { id: "settings", label: "Settings" }, { id: "demo", label: "Demo" }, { id: "system", label: "System" },
];
const head = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase());
const val = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : v === null || v === undefined || v === "" ? "—" : String(v));

function MasterTable({ kind }: { kind: MasterKind }) {
  const r = useLive(`masters-${kind}`, () => nq.masters(kind), 60000);
  if (r.error && !r.data) return <ErrorState what="this list" error={r.error} onRetry={() => void r.refresh()} />;
  if (!r.data) return <Skeleton className="h-40 w-full" />;
  if (!r.data.length) return <EmptyState title="Nothing recorded">{kind === "licences" ? "No advance licences. They are only needed for duty-free input schemes." : "Nothing here yet."}</EmptyState>;
  if (kind === "org") return <dl data-testid="masters-org" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{r.data.map((row, i) => <div key={i} className={cn("rounded-[10px] border border-hairline bg-surface px-4 py-3.5", String(row.field).toLowerCase() === "address" && "sm:col-span-2 xl:col-span-1")}><dt className="text-[12.5px] text-muted-ink">{val(row.field)}</dt><dd className="mt-1.5 break-words font-mono text-[14px]">{val(row.value)}</dd></div>)}</dl>;
  const cols = Object.keys(r.data[0]);
  return (
    <div className="scroll-thin overflow-x-auto rounded-[10px] border border-hairline bg-surface" tabIndex={0} role="region" aria-label={`${kind} list`}>
      <table data-testid={`masters-${kind}`} className="w-full border-collapse text-left text-[14px]">
        <thead><tr className="border-b border-hairline bg-surface-2/60 text-[12.5px] text-muted-foreground">{cols.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-4 py-2.5 font-normal">{head(c)}</th>)}</tr></thead>
        <tbody>{r.data.map((row, i) => <tr key={i} className="border-b border-hairline last:border-0">{cols.map((c) => <td key={c} className={/hs8|gstin|iec|style|lcNo/i.test(c) ? "px-4 py-2.5 font-mono text-[13px]" : "px-4 py-2.5"}>{c === "verified" ? (row[c] ? <Chip tone="good" className="h-5 text-[11px]">Verified</Chip> : <Chip className="h-5 text-[11px]">Unverified</Chip>) : val(row[c])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function OwnerOnly({ children, what }: { children: React.ReactNode; what: string }) {
  const { session, requireOwner } = useShell();
  if (session?.owner) return <>{children}</>;
  return <EmptyState title="Owner only" action={<button type="button" data-testid="masters-owner-on" onClick={() => void requireOwner()} className={btn.primary}><Lock className="size-4" aria-hidden /> Enter the demo passcode</button>}>{what} needs the demo passcode, so nobody can send mail or place a call by accident.</EmptyState>;
}

function Settings() {
  const s = useLive("org-settings", () => nq.org.get(), 60000);
  const { requireOwner } = useShell();
  const [edit, setEdit] = useState<OrgSettingsView | null>(null);
  const [hoursEdit, setHoursEdit] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const f = edit ?? s.data ?? null;
  const setF = (v: OrgSettingsView) => setEdit(v);
  const hours = hoursEdit ?? String((s.data?.demoClockOffsetMin ?? 0) / 60);
  const setHours = (v: string) => setHoursEdit(v);
  if (s.error && !s.data) return <ErrorState what="the settings" error={s.error} onRetry={() => void s.refresh()} />;
  if (!f) return <Skeleton className="h-64 w-full" />;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await requireOwner())) return;
    const h = Number(hours);
    if (!Number.isFinite(h) || Math.abs(h) > 720) { toast.error("The demo clock offset is in hours, between -720 and 720."); return; }
    if (f.hsModelUrl && !/^https?:\/\//.test(f.hsModelUrl)) { toast.error("The HS model URL must start with https://"); return; }
    setBusy(true);
    try { await nq.org.patch({ ...f, hsModelUrl: f.hsModelUrl || null, demoClockOffsetMin: Math.round(h * 60) }); toast.success("Settings saved"); invalidate("org-settings"); invalidate("session"); invalidate("deadlines"); }
    catch (x) { toast.error(errorCopy(x)); } finally { setBusy(false); }
  };
  const sel = "mt-1 block h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[14.5px] outline-none focus:border-signal md:h-10";
  return (
    <form onSubmit={save} data-testid="settings-form" className="max-w-[560px] space-y-5">
      <label className="block text-[13.5px] text-muted-ink">Reminder timing<select value={f.escalationProfile} onChange={(e) => setF({ ...f, escalationProfile: e.target.value as "demo" | "prod" })} className={sel}><option value="demo">Demo: email after 2 min, call after 4 min</option><option value="prod">Real: email after 30 min, call after 60 min</option></select></label>
      <label className="block text-[13.5px] text-muted-ink">Call language<select value={f.callLanguage} onChange={(e) => setF({ ...f, callLanguage: e.target.value as OrgSettingsView["callLanguage"] })} className={sel}><option value="hinglish">Hinglish</option><option value="hi">Hindi</option><option value="en">English</option></select></label>
      <label className="block text-[13.5px] text-muted-ink">HS model URL<input data-testid="settings-hs-url" value={f.hsModelUrl ?? ""} onChange={(e) => setF({ ...f, hsModelUrl: e.target.value })} placeholder="https://… (empty uses the built-in fallback)" className={sel + " font-mono"} /><span className="mt-1 block text-[12.5px] text-muted-foreground">Our own HS classifier runs on a laptop. Paste the tunnel address here. If it is down, suggestions fall back to rules and a language model and say so.</span></label>
      <label className="block text-[13.5px] text-muted-ink">Demo clock offset, in hours<input data-testid="settings-clock" inputMode="decimal" value={hours} onChange={(e) => setHours(e.target.value)} className={sel + " font-mono"} /><span className="mt-1 block text-[12.5px] text-muted-foreground">Moves every deadline against a shifted clock so a cut-off can sit 14 hours away on stage. A chip in the header shows it whenever it is not zero.</span></label>
      <div className="flex items-center gap-3"><button type="submit" disabled={busy} data-testid="settings-save" className={btn.primary}>{busy ? "Saving…" : "Save settings"}</button><span className="text-[12.5px] text-muted-foreground">Owner passcode needed</span></div>
    </form>
  );
}

function Demo() {
  const { requireOwner } = useShell();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const [typed, setTyped] = useState("");
  const STEPS: [string, string, string][] = [["po", "Send the buyer's PO email", "The order arrives in the inbox as an email."], ["docs", "Send the documents", "Invoice, packing list, SI, GST invoice, LC and booking in one email."], ["photo", "Send the supplier's photo", "A phone photo of the supplier invoice, as on WhatsApp."], ["cha_back", "Send the CHA checklist back (SHP-118)", "Kumar Clearing returns the draft shipping bill with two mistakes."], ["cha_back_b", "Send the CHA checklist back (SHP-119)", "The Hamburg draft comes back with the wrong unit and no RoDTEP line."], ["b", "Send shipment B (Germany)", "Proves the same flow on a different order."], ["c", "Send shipment C (Japan, air)", "Proves air freight."]];
  const send = async (step: string) => { if (!(await requireOwner())) return; setBusy(step); try { await nq.demo.send(step); toast.success("Sent. It shows up in the inbox within a few seconds."); invalidate("unfiled"); invalidate("docs"); } catch (e) { toast.error(errorCopy(e)); } finally { setBusy(null); } };
  const doReset = async () => {
    if (typed !== "RESET") return;
    if (!(await requireOwner())) return;
    setBusy("reset");
    try { await nq.demo.reset(); toast.success("Demo restored to its seed state"); setReset(false); setTyped(""); invalidate(""); router.push("/app"); }
    catch (e) { toast.error(`Nothing was changed. ${errorCopy(e)}`); } finally { setBusy(null); }
  };
  return (
    <div className="max-w-[760px] space-y-6" data-testid="demo-tab">
      <div className="grid gap-3 sm:grid-cols-2">
        {STEPS.map(([id, label, hint]) => (
          <div key={id} className="rounded-[10px] border border-hairline bg-surface p-4">
            <p className="text-[14.5px] font-medium">{label}</p>
            <p className="mt-1 min-h-10 text-[13px] leading-5 text-muted-ink">{hint}</p>
            <button type="button" data-testid={`demo-send-${id}`} disabled={!!busy} onClick={() => void send(id)} className={btn.secondary + " mt-3"}>{busy === id ? "Sending…" : "Send"}</button>
          </div>
        ))}
      </div>
      <div className="rounded-[10px] border border-risk/30 bg-risk-soft/50 p-4">
        <p className="text-[14.5px] font-medium">Reset the demo</p>
        <p className="mt-1 text-[13px] leading-5 text-muted-ink">Puts every shipment, document and decision back to the seed state. Past shipments stay.</p>
        <button type="button" data-testid="demo-reset-open" onClick={() => setReset(true)} className={btn.danger + " mt-3"}>Reset the demo…</button>
      </div>
      <Dialog open={reset} onOpenChange={setReset} title="Reset the demo" description="This replaces everything you have done with the seed state. Type RESET to confirm.">
        <div className="space-y-3">
          <input data-testid="demo-reset-input" aria-label="Type RESET" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} className="h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 font-mono text-[15px] outline-none focus:border-signal md:h-10" />
          <div className="flex justify-end gap-2"><button type="button" className={btn.ghost} onClick={() => setReset(false)}>Cancel</button><button type="button" data-testid="demo-reset-confirm" disabled={typed !== "RESET" || busy === "reset"} onClick={() => void doReset()} className={btn.danger}>{busy === "reset" ? "Resetting…" : "Reset everything"}</button></div>
        </div>
      </Dialog>
    </div>
  );
}

function System() {
  const s = useLive("system", () => nq.system(), 5000);
  if (s.error && !s.data) return <ErrorState what="the system status" error={s.error} onRetry={() => void s.refresh()} />;
  if (!s.data) return <Skeleton className="h-48 w-full" />;
  const d = s.data;
  const card = (t: string, body: React.ReactNode) => <Panel title={t} className="h-full">{body}</Panel>;
  return (
    <div className="grid gap-4 md:grid-cols-2" data-testid="system-tab">
      {card("Jobs", <><p className="text-[14px]"><span className="tabular font-mono">{d.jobs.queued}</span> queued · <span className="tabular font-mono">{d.jobs.running}</span> running · <span className={d.jobs.dead ? "font-mono text-risk" : "font-mono"}>{d.jobs.dead}</span> dead</p>{d.jobs.recent.length ? <ul className="mt-3 space-y-1 text-[12.5px]">{d.jobs.recent.slice(0, 6).map((j) => <li key={j.id} className="flex justify-between gap-3"><span className="font-mono">{j.kind}</span><span className="text-muted-foreground">{j.status} · {ago(j.at)}</span></li>)}</ul> : <p className="mt-2 text-[13px] text-muted-ink">No jobs have run yet.</p>}</>)}
      {card("Language model calls", <><p className="text-[14px]"><span className="tabular font-mono">{d.llm.today}</span> today</p>{Object.entries(d.llm.byModel).map(([m, n]) => <p key={m} className="mt-1 flex justify-between text-[12.5px]"><span className="font-mono">{m}</span><span className="tabular">{n}</span></p>)}{!d.llm.today && <p className="mt-2 text-[13px] text-muted-ink">None today. Tests and the dev loop use recorded answers.</p>}</>)}
      {card("HS model", <><p className="flex items-center gap-2 text-[14px]"><StatusMark state={d.sidecar.healthy ? "done" : d.sidecar.configured ? "failed" : "idle"} size={15} />{d.sidecar.healthy ? "Online" : d.sidecar.configured ? "Configured but not answering" : "Not configured"}</p><p className="mt-1 text-[12.5px] text-muted-ink">Mode: <span className="font-mono">{d.sidecar.mode}</span>. When it is offline, suggestions say &quot;rule-based fallback&quot;.</p></>)}
      {card("Calls", <><p className="text-[14px]">{d.calls.enabled ? "Live calls are enabled" : "Live calls are off"} · {d.calls.dryRun ? "practice mode (no real call is placed)" : "real calls"}</p><p className="mt-1 text-[12.5px] text-muted-ink">{d.calls.usedToday} of {d.calls.cap} used today.</p></>)}
    </div>
  );
}

export function MastersPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const tab = TABS.some((t) => t.id === sp.get("tab")) ? sp.get("tab")! : "org";
  const ownerTabs = ["demo", "system"];
  return (
    <>
      <PageHeader eyebrow="6 · Masters" title="Masters and settings" actions={<DataTag kind="demo" />}>The verified records every check compares against, and the demo controls.</PageHeader>
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-6 md:px-8">
        <Tabs label="Masters" tabs={TABS.map((t) => ({ ...t, testid: `masters-tab-${t.id}` }))} value={tab} onChange={(t) => router.replace(`/app/masters${t === "org" ? "" : `?tab=${t}`}`, { scroll: false })} />
        <div role="tabpanel" aria-label={tab}>
          {["org", "products", "lc", "licences"].includes(tab) && <MasterTable kind={tab as MasterKind} />}
          {tab === "settings" && <Settings />}
          {tab === "demo" && <OwnerOnly what="Sending demo mail and resetting"><Demo /></OwnerOnly>}
          {tab === "system" && <OwnerOnly what="The system status"><System /></OwnerOnly>}
        </div>
        {ownerTabs.includes(tab) ? null : <p className="text-[12.5px] text-muted-foreground">Masters are read-only in this build ({plural(4, "list")}). Settings need the owner passcode to save.</p>}
      </div>
    </>
  );
}
