"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { nq, errorCopy } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import type { SessionInfo, ShipmentRow, Stage } from "@/lib/ui/types";
import { Dialog } from "@/components/kit/Dialog";
import { setClockOffsetMin } from "@/lib/ui/format";
import { btn } from "@/components/kit";

type Ctx = {
  session: SessionInfo | undefined;
  /** Resolves true when the person is (or becomes) the owner. Opens the passcode dialog when they are not. */
  requireOwner: () => Promise<boolean>;
  stage: Stage | null; setStage: (s: Stage | null) => void;
  /** live shipments, shared by the register, the stage spine and the header (one poll) */
  ships: { data: ShipmentRow[] | undefined; error: unknown; loading: boolean; stale: boolean; updatedAt: number | null; refresh: () => Promise<void> };
  refreshSession: () => Promise<void>;
};
const C = createContext<Ctx | null>(null);
export const useShell = () => { const c = useContext(C); if (!c) throw new Error("useShell outside AppProviders"); return c; };

export function AppProviders({ children }: { children: ReactNode }) {
  const s = useLive("session", () => nq.session.get(), 60000);
  const off = s.data?.demo.clockOffsetMin ?? 0;
  useEffect(() => { setClockOffsetMin(off); }, [off]);
  const ships = useLive("ships", () => nq.shipments.list({ history: false }), 6000);
  const [stage, setStage] = useState<Stage | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const requireOwner = useCallback(() => {
    if (s.data?.owner) return Promise.resolve(true);
    setOpen(true);
    return new Promise<boolean>((res) => { resolver.current = res; });
  }, [s.data?.owner]);
  const close = (ok: boolean) => { setOpen(false); resolver.current?.(ok); resolver.current = null; };

  const value = useMemo<Ctx>(
    () => ({ session: s.data, requireOwner, stage, setStage, ships: { data: ships.data, error: ships.error, loading: ships.loading, stale: ships.stale, updatedAt: ships.updatedAt, refresh: ships.refresh }, refreshSession: s.refresh }),
    [s.data, requireOwner, stage, ships.data, ships.error, ships.loading, ships.stale, ships.updatedAt, ships.refresh, s.refresh],
  );
  return (
    <C.Provider value={value}>
      {children}
      <PasscodeDialog open={open} onClose={close} onUnlocked={s.refresh} />
    </C.Provider>
  );
}

function PasscodeDialog({ open, onClose, onUnlocked }: { open: boolean; onClose: (ok: boolean) => void; onUnlocked: () => Promise<void> }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(false); }} title="Owner actions" description="Sending email, placing a call and resetting the demo need the demo passcode." testid="passcode-dialog">
      <PasscodeForm onClose={onClose} onUnlocked={onUnlocked} />
    </Dialog>
  );
}

/** Mounted only while the dialog is open, so every opening starts clean. */
function PasscodeForm({ onClose, onUnlocked }: { onClose: (ok: boolean) => void; onUnlocked: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) { setErr("Enter the demo passcode."); return; }
    setBusy(true); setErr(undefined);
    try { await nq.session.passcode(code.trim()); await onUnlocked(); onClose(true); }
    catch (x) { setErr(errorCopy(x)); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-[13px] text-muted-ink" htmlFor="nq-pass">Demo passcode</label>
      <input id="nq-pass" data-testid="passcode-input" type="password" autoComplete="off" autoFocus value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={!!err} aria-describedby={err ? "nq-pass-err" : undefined}
        className="h-11 w-full rounded-[3px] border border-hairline-strong bg-surface px-3 text-[15px] outline-none focus:border-signal md:h-10" />
      {err && <p id="nq-pass-err" role="alert" className="text-[13px] text-risk">{err}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={() => onClose(false)} className={btn.ghost}>Cancel</button>
        <button type="submit" data-testid="passcode-submit" disabled={busy} className={btn.primary}><Lock className="size-4" aria-hidden /> {busy ? "Checking…" : "Confirm passcode"}</button>
      </div>
    </form>
  );
}
