"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Camera, Inbox as InboxIcon, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import { CopyButton, DataTag, EmptyState, ErrorState, PageHeader, Skeleton, Tabs } from "@/components/kit";
import { nq } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import { ago, fmtDateTime } from "@/lib/ui/format";
import type { DocSummary, Message } from "@/lib/ui/types";
import { useShell } from "./providers";
import { DocRow } from "./DocRow";

type Box = "exporter" | "cha" | "buyer";
const BOXES: { id: Box; label: string; hint: string }[] = [
  { id: "exporter", label: "Exporter inbox", hint: "Mail, WhatsApp and uploads for Ramesh Exports." },
  { id: "cha", label: "CHA inbox (demo)", hint: "What Kumar Clearing receives from NiryatIQ." },
  { id: "buyer", label: "Buyer inbox (demo)", hint: "What the buyer receives. Nothing is sent to buyers in this demo." },
];

type Item = { id: string; kind: "message" | "doc"; title: string; from: string; at: string; dir?: "in" | "out"; docs: DocSummary[]; body?: string; shipmentRef?: string | null; attention: boolean };

/** S3: nothing unfiled, nothing untyped. */
export function InboxPage() {
  const { ships, session } = useShell();
  const [box, setBox] = useState<Box>("exporter");
  const [sel, setSel] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const msgs = useLive(`msgs-${box}`, () => nq.messages.list({ mailbox: box }), 5000);
  const docs = useLive("docs-all", () => nq.documents.list(), 5000);

  const items: Item[] = useMemo(() => {
    const byId = new Map((docs.data ?? []).map((d) => [d.id, d]));
    const out: Item[] = (msgs.data ?? []).map((m: Message) => {
      const ds = m.documentIds.map((id) => byId.get(id)).filter(Boolean) as DocSummary[];
      return { id: m.id, kind: "message", title: m.subject, from: m.from, at: m.at, dir: m.direction, docs: ds, body: m.body, shipmentRef: m.shipmentRef, attention: ds.some((d) => !d.shipmentRef || (d.docTypeConfidence < 0.7)) };
    });
    if (box === "exporter") {
      const inMsg = new Set((msgs.data ?? []).flatMap((m) => m.documentIds));
      for (const d of docs.data ?? []) if (!inMsg.has(d.id) && !d.messageId && (d.channel === "whatsapp" || d.channel === "upload")) {
        out.push({ id: `doc:${d.id}`, kind: "doc", title: d.fileName, from: d.channel === "whatsapp" ? "WhatsApp" : "Upload", at: d.createdAt, docs: [d], shipmentRef: d.shipmentRef, attention: !d.shipmentRef || d.docTypeConfidence < 0.7 });
      }
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
  }, [msgs.data, docs.data, box]);

  const active = items.find((i) => i.id === sel) ?? items.find((i) => i.attention) ?? items[0];
  const loading = (msgs.loading || docs.loading) && !items.length;
  const err = msgs.error && !msgs.data ? msgs.error : docs.error && !docs.data ? docs.error : undefined;
  const open = (id: string) => { setSel(id); setMobileDetail(true); };

  return (
    <>
      <PageHeader eyebrow="2 · Inbox" title="Inbox" actions={<DataTag kind="live" at={docs.updatedAt} stale={docs.stale || msgs.stale} />}>Mail, WhatsApp and uploads. Each paper gets a type and a shipment, no retyping.</PageHeader>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-5 md:px-8">
        <Tabs label="Mailboxes" tabs={BOXES.map((b) => ({ id: b.id, label: b.label, testid: `mailbox-tab-${b.id}` }))} value={box} onChange={(v) => { setBox(v as Box); setSel(null); setMobileDetail(false); }} className="mb-4" />
        <p className="mb-3 text-[13px] text-muted-foreground">{BOXES.find((b) => b.id === box)!.hint}</p>
        {err ? <ErrorState what="the inbox" error={err} onRetry={() => { void msgs.refresh(); void docs.refresh(); }} /> : loading ? (
          <div className="grid gap-4 lg:grid-cols-[380px_1fr]"><div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[72px]" />)}</div><Skeleton className="hidden h-72 lg:block" /></div>
        ) : items.length === 0 ? (
          <EmptyState title="Nothing new" action={session?.inbox ? <CopyButton text={session.inbox} label="Copy inbox address" /> : undefined}>
            {box === "exporter" ? "Forward mail to the NiryatIQ inbox or drop files on a shipment." : box === "cha" ? "Nothing has been sent to the CHA yet. It appears here when you approve a correction or a handoff." : "Nothing is sent to buyers in this demo."}
          </EmptyState>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[380px_1fr]">
            <ul data-testid="inbox-list" aria-label="Messages" className={cn("divide-y divide-hairline overflow-hidden rounded-[10px] border border-hairline bg-surface", mobileDetail && "hidden lg:block")}>
              {items.map((it) => (
                <li key={it.id}>
                  <button type="button" data-testid={`inbox-item-${it.kind === "doc" ? it.docs[0].id : it.id}`} aria-current={active?.id === it.id} onClick={() => open(it.id)}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/60", active?.id === it.id && "bg-surface-2/80")}>
                    <span className="mt-0.5 text-muted-foreground">{it.kind === "doc" ? <Camera className="size-4" aria-hidden /> : it.dir === "out" ? <ArrowUpRight className="size-4" aria-hidden /> : <ArrowDownLeft className="size-4" aria-hidden />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="truncate text-[14px] font-medium">{it.title}</span><span className="shrink-0 text-[12px] text-muted-foreground">{ago(it.at)}</span></span>
                      <span className="mt-0.5 block truncate text-[13px] text-muted-ink">{it.from}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
                        {it.docs.length > 0 && <span>{it.docs.length} {it.docs.length === 1 ? "file" : "files"}</span>}
                        {it.shipmentRef && <span className="font-mono">{it.shipmentRef}</span>}
                        {it.attention && <span className="rounded-[3px] bg-warn-soft px-1.5 text-warn">Needs a quick look</span>}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {active && (
              <article data-testid="inbox-detail" className={cn("min-w-0 rounded-[10px] border border-hairline bg-surface", !mobileDetail && "hidden lg:block")}>
                <button type="button" onClick={() => setMobileDetail(false)} className="m-2 inline-flex h-11 items-center gap-1.5 rounded-[3px] px-2 text-[13px] text-muted-ink hover:bg-surface-2 lg:hidden"><ArrowLeft className="size-4" aria-hidden /> Back to the list</button>
                <header className="border-b border-hairline px-5 py-4">
                  <h2 className="text-[17px] font-medium leading-6">{active.title}</h2>
                  <p className="mt-1 text-[13px] text-muted-ink">{active.dir === "out" ? "Sent by NiryatIQ" : `From ${active.from}`} · {fmtDateTime(active.at)}</p>
                  {active.shipmentRef && <Link href={`/app/s/${active.shipmentRef}`} className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-[4px] border border-hairline-strong px-2 font-mono text-[12px] text-signal hover:border-signal"><InboxIcon className="size-3.5" aria-hidden /> {active.shipmentRef}</Link>}
                </header>
                {active.body && <div className="whitespace-pre-wrap border-b border-hairline px-5 py-4 text-[14.5px] leading-7 text-ink [max-width:68ch]"><Mail className="mb-2 size-4 text-muted-foreground" aria-hidden />{active.body}</div>}
                <div className="px-5 py-4">
                  <h3 className="mb-2.5 text-[13px] font-medium text-muted-foreground">{active.docs.length ? `Attachments (${active.docs.length})` : "No attachments"}</h3>
                  {active.docs.length > 0 && <ul className="space-y-2">{active.docs.map((d) => <DocRow key={d.id} d={d} ships={ships.data} />)}</ul>}
                </div>
              </article>
            )}
          </div>
        )}
      </div>
    </>
  );
}
