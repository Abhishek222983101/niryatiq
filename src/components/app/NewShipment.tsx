"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/kit/Dialog";
import { btn } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { useShell } from "./providers";

/** Start a shipment: a title is enough. Then drop the papers on its workspace. */
export function NewShipment({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const { ships } = useShell();
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) { setErr("Give it a name of at least 3 characters, such as the buyer and the product."); return; }
    setBusy(true); setErr(undefined);
    try { const s = await nq.shipments.create({ title: title.trim() }); await ships.refresh(); onOpenChange(false); setTitle(""); router.push(`/app/s/${s.ref}`); }
    catch (x) { setErr(errorCopy(x)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Start a shipment" description="Name it, then drop the buyer's order, invoice, packing list or a photo on its workspace." testid="new-shipment">
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="ns-title" className="block text-[13px] text-muted-ink">Shipment name</label>
        <input id="ns-title" data-testid="new-shipment-title" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Thames Street Apparel, T-shirts" aria-invalid={!!err}
          className="h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[15px] outline-none focus:border-signal md:h-10" />
        {err && <p role="alert" className="text-[13px] text-risk">{err}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={() => onOpenChange(false)} className={btn.ghost}>Cancel</button>
          <button type="submit" data-testid="new-shipment-submit" disabled={busy} className={btn.primary}>{busy ? "Creating…" : "Create and open"}</button>
        </div>
      </form>
    </Dialog>
  );
}
