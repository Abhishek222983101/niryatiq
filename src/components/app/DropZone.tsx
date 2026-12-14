"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp, RotateCw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, StatusMark } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { invalidate } from "@/lib/ui/live";
import { fmtBytes } from "@/lib/ui/format";

const OK_EXT = /\.(pdf|xlsx?|csv|jpe?g|png|webp|eml)$/i;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 20;
export type UploadItem = { id: string; file: File; state: "queued" | "uploading" | "sent" | "error"; error?: string };

/** Upload queue state for one shipment: validates in the browser (the server checks again), uploads up to 3 at a time, keeps failures so they can be retried. */
export function useUploads(ref: string) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const running = useRef(0);
  const set = useCallback((id: string, patch: Partial<UploadItem>) => setItems((c) => c.map((i) => (i.id === id ? { ...i, ...patch } : i))), []);

  const send = useCallback(async (it: UploadItem) => {
    running.current++; set(it.id, { state: "uploading", error: undefined });
    try {
      await nq.documents.upload([it.file], ref);
      set(it.id, { state: "sent" });
      invalidate(`docs-${ref}`); invalidate(`ship-${ref}`); invalidate("ships");
      setTimeout(() => setItems((c) => c.filter((i) => i.id !== it.id)), 4000);
    } catch (e) { set(it.id, { state: "error", error: errorCopy(e) }); }
    finally { running.current--; }
  }, [ref, set]);

  useEffect(() => {
    const next = items.filter((i) => i.state === "queued").slice(0, Math.max(0, 3 - running.current));
    next.forEach((i) => void send(i));
  }, [items, send]);

  const add = useCallback((files: File[]) => {
    if (!files.length) return;
    if (files.length > MAX_FILES) { toast.error(`Up to ${MAX_FILES} files at a time, please.`); files = files.slice(0, MAX_FILES); }
    const next: UploadItem[] = files.map((file) => {
      const bad = !OK_EXT.test(file.name) ? "We read PDF, Excel, CSV, images and emails." : file.size > MAX_BYTES ? "Files up to 10 MB, please." : undefined;
      return { id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 7)}`, file, state: bad ? "error" : "queued", error: bad };
    });
    setItems((c) => [...c, ...next]);
  }, []);
  const retry = (id: string) => { const it = items.find((i) => i.id === id); if (it && OK_EXT.test(it.file.name) && it.file.size <= MAX_BYTES) set(id, { state: "queued", error: undefined }); };
  const remove = (id: string) => setItems((c) => c.filter((i) => i.id !== id));

  const [demoBusy, setDemoBusy] = useState(false);
  const demo = async () => {
    setDemoBusy(true);
    try { await nq.documents.demoLoad(ref); invalidate(`docs-${ref}`); invalidate(`ship-${ref}`); invalidate("ships"); }
    catch (e) { toast.error(errorCopy(e)); } finally { setDemoBusy(false); }
  };
  return { items, add, retry, remove, demo, demoBusy };
}
export type Uploads = ReturnType<typeof useUploads>;

export function UploadQueue({ u }: { u: Uploads }) {
  if (!u.items.length) return null;
  return (
    <ul data-testid="upload-queue" aria-label="Uploads" className="space-y-1.5">
      {u.items.map((i) => (
        <li key={i.id} data-testid={`upload-row-${i.file.name}`} data-state={i.state} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] border border-hairline bg-surface px-3 py-2 text-[13px]">
          <StatusMark state={i.state === "error" ? "failed" : i.state === "sent" ? "done" : "working"} size={14} />
          <span className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{i.file.name}</span>
          <span className="text-muted-foreground">{fmtBytes(i.file.size)}</span>
          <span role="status" className={cn("text-[12.5px]", i.state === "error" ? "text-risk" : "text-muted-ink")}>{i.state === "queued" ? "Waiting" : i.state === "uploading" ? "Uploading…" : i.state === "sent" ? "Sent. Reading…" : i.error}</span>
          {i.state === "error" && OK_EXT.test(i.file.name) && i.file.size <= MAX_BYTES && <button type="button" onClick={() => u.retry(i.id)} className="inline-flex h-8 items-center gap-1 text-signal hover:underline"><RotateCw className="size-3.5" aria-hidden /> Try again</button>}
          {i.state === "error" && <button type="button" onClick={() => u.remove(i.id)} aria-label={`Remove ${i.file.name}`} className="inline-flex size-8 items-center justify-center rounded-[3px] text-muted-ink hover:bg-surface-2"><X className="size-4" aria-hidden /></button>}
        </li>
      ))}
    </ul>
  );
}

/** The big intake: shown until the shipment has a document; afterwards it is one button and a drag overlay. */
export function DropZone({ u, big, inputRef }: { u: Uploads; big?: boolean; inputRef: React.RefObject<HTMLInputElement | null> }) {
  return (
    <div data-testid="drop-zone" className={cn("rounded-[10px] border border-dashed border-hairline-strong bg-surface-2/40", big ? "px-5 py-10 text-center md:py-14" : "px-4 py-3")}>
      <div className={cn(big ? "mx-auto max-w-[44ch]" : "flex flex-wrap items-center gap-3")}>
        <FileUp className={cn("text-muted-foreground", big ? "mx-auto mb-3 size-7" : "size-5")} strokeWidth={1.5} aria-hidden />
        <div className={cn(!big && "min-w-0 flex-1")}>
          <p className={cn("font-medium", big ? "text-[17px] leading-7" : "text-[14px]")}>{big ? "Drop the buyer's order, invoice, packing list or a photo." : "Add more documents"}</p>
          {big && <p className="mt-1 text-[14px] leading-6 text-muted-ink">Any format: PDF, Excel, a phone photo or an email file. Up to 10 MB each.</p>}
        </div>
        <div className={cn("flex flex-wrap gap-2", big ? "mt-5 justify-center" : "")}>
          <button type="button" data-testid="drop-choose" onClick={() => inputRef.current?.click()} className={big ? btn.primary : btn.secondary}>Choose files</button>
          {big && <button type="button" data-testid="use-demo-docs" disabled={u.demoBusy} onClick={() => void u.demo()} className={btn.secondary}>{u.demoBusy ? "Loading…" : "Use the demo documents"}</button>}
        </div>
      </div>
    </div>
  );
}
