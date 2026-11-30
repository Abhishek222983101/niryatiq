import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { buildPack } from "@/lib/engine/engine";
import { formatHs } from "@/lib/hs-format";
import { formatINR } from "@/lib/format";
import { personas } from "@/lib/data";

/* A real, live-computed readiness pack drawn as a small paper sheet, so the preview is never a stale screenshot. */
export function PackPreview({ who }: { who: "ramesh" | "priya" }) {
  const p = personas[who];
  const pack = buildPack({ product: p.product, destination: p.destination, mode: p.mode as "sea", fob_inr: p.fob_inr, qty: p.qty, unit: p.unit, msme: p.msme, hs8: who === "ramesh" ? "61091000" : "73181500" });
  const money = pack.incentives.reduce((s, i) => s + (i.eligible && i.amount_inr ? i.amount_inr : 0), 0);
  const mandatory = pack.documents.filter((d) => d.class === "mandatory");
  const flag = pack.flags.find((f) => f.severity === "block") ?? pack.flags[0];
  const blocker = pack.flags.find((f) => f.severity === "block");
  const rows = [
    ...mandatory.slice(0, 3).map((d) => ({ t: d.title, tag: "REQUIRED", tone: "stamp" })),
    ...(flag ? [{ t: flag.title, tag: flag.severity === "block" ? "BLOCKER" : "WATCH", tone: "risk" }] : []),
    ...(money > 0 ? [{ t: `Incentives claimable ${formatINR(money)}`, tag: "CLAIM", tone: "good" }] : []),
  ].slice(0, 4);
  const tone: Record<string, string> = { stamp: "border-[var(--stamp)] text-[var(--stamp)]", risk: "border-[var(--risk)] text-[var(--risk)]", good: "border-[var(--good)] text-[var(--good)]" };

  return (
    <Link href={`/ship/${p.id}`} className="group flex h-full flex-col border border-hairline bg-surface transition-colors hover:border-hairline-strong">
      <div className="relative min-h-[272px] overflow-hidden border-b border-hairline bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] px-5 pb-0 pt-6 [background-size:14px_14px]">
        <div className="paper mx-auto w-full max-w-[420px] translate-y-2 border border-hairline-strong bg-surface p-4 shadow-[0_18px_40px_-22px_rgb(0_0_0/0.35)] transition-transform duration-500 ease-out group-hover:-translate-y-1">
          <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-muted-foreground">Export readiness pack</p>
              <p className="mt-0.5 text-[15px] font-medium leading-5">{p.product}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[11px] text-muted-foreground">HS code</p>
              <p className="font-mono text-[13px]">{formatHs(pack.hs.hs8)}</p>
            </div>
          </div>
          <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
            {rows.map((r) => (
              <li key={r.t} className="flex min-w-0 items-center justify-between gap-3 text-[13px] leading-5">
                <span className="flex min-w-0 items-center gap-2"><Check className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden /><span className="min-w-0 truncate">{r.t}</span></span>
                <span className={`shrink-0 rounded-[3px] border px-1.5 font-mono text-[11px] font-semibold tracking-[0.05em] ${tone[r.tone]}`}>{r.tag}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 h-6" />
        </div>
      </div>
      <div className="flex-1 p-5 md:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[18px] font-medium">{p.name}</p>
            <p className="text-[14px] text-muted-foreground">{p.business}, {p.city}</p>
          </div>
          <ArrowUpRight className="size-5 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" strokeWidth={1.5} aria-hidden />
        </div>
        <p className="mt-4 text-[14px]">{p.product} → {pack.country.name}</p>
        <p className="mt-1 text-[14px] text-[var(--good)]">
          {money > 0 && `${formatINR(money)} to claim`}{pack.fta && pack.fta.buyer_saving_inr > 0 ? ` · buyer saves ${formatINR(pack.fta.buyer_saving_inr)} in duty` : ""}
        </p>
        {blocker && <p className="mt-1 text-[14px] text-[var(--risk)]">{blocker.title}</p>}
      </div>
    </Link>
  );
}
