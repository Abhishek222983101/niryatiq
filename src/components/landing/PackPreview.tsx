import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { buildPack } from "@/lib/engine/engine";
import { formatHs } from "@/lib/hs-format";
import { formatINR } from "@/lib/format";
import { personas } from "@/lib/data";

/* A real pack, computed by the engine at build time and drawn as a paper sheet. Never a screenshot, so it is never stale. */
export function PackPreview({ who }: { who: "ramesh" | "priya" }) {
  const p = personas[who];
  const pack = buildPack({ product: p.product, destination: p.destination, mode: p.mode as "sea", fob_inr: p.fob_inr, qty: p.qty, unit: p.unit, msme: p.msme, hs8: who === "ramesh" ? "61091000" : "73181500" });
  const money = pack.incentives.reduce((s, i) => s + (i.eligible && i.amount_inr ? i.amount_inr : 0), 0);
  const blocker = pack.flags.find((f) => f.severity === "block");
  const saving = pack.fta?.buyer_saving_inr ?? 0;
  const docs = pack.documents.filter((d) => d.class === "mandatory").slice(0, 3);
  const flagLabel = blocker ? "EU carbon tax (CBAM)" : "Origin proof for 0% UK duty";
  const rows: { t: string; tag: string; tone: "stamp" | "risk" | "good" | "warn" }[] = [
    ...docs.map((d) => ({ t: d.title, tag: "REQUIRED", tone: "stamp" as const })),
    { t: flagLabel, tag: blocker ? "BLOCKER" : "WATCH", tone: blocker ? ("risk" as const) : ("warn" as const) },
    { t: "Export incentives", tag: "CLAIM", tone: "good" as const },
  ].slice(0, 5);
  const tone = { stamp: "border-[var(--stamp)] text-[var(--stamp)]", risk: "border-[var(--risk)] text-[var(--risk)]", good: "border-[var(--good)] text-[var(--good)]", warn: "border-[var(--warn)] text-[var(--warn)]" };
  const initials = p.name.slice(0, 1);

  return (
    <Link href={`/ship/${p.id}`} className="group flex h-full min-w-0 flex-col border border-hairline bg-surface transition-colors duration-200 hover:border-hairline-strong">
      <div className="flex min-w-0 items-center gap-3 px-5 pb-4 pt-5">
        <span className="grid size-9 place-items-center border border-hairline-strong font-display text-[20px] leading-none">{initials}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-medium leading-5">{p.name}</p>
          <p className="truncate text-[13px] text-muted-foreground">{p.business} · {p.city}</p>
        </div>
        <span className="ml-auto hidden min-w-0 shrink-0 truncate font-mono text-[12px] text-muted-foreground sm:block">{p.product.split(" ").slice(-2).join(" ")} → {pack.country.name}</span>
      </div>

      <div className="relative mx-5 h-[252px] overflow-hidden border border-dashed border-hairline-strong bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] px-4 pt-5 [background-size:14px_14px]">
        <div className="paper mx-auto w-full max-w-[400px] border border-hairline-strong bg-surface p-4 shadow-[0_18px_40px_-24px_rgb(0_0_0/0.4)] transition-transform duration-500 ease-out group-hover:-translate-y-1.5">
          <div className="flex items-start justify-between gap-3 border-b border-hairline pb-3">
            <div className="min-w-0">
              <p className="whitespace-nowrap font-mono text-[11px] text-muted-foreground">Readiness pack</p>
              <p className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-5">{p.product}</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[11px] text-muted-foreground">HS code</p>
              <p className="font-mono text-[13px] leading-5">{formatHs(pack.hs.hs8)}</p>
            </div>
          </div>
          <ul className="mt-2 grid grid-cols-[minmax(0,1fr)]">
            {rows.map((r) => (
              <li key={r.t} className="flex min-w-0 items-center justify-between gap-3 border-b border-hairline py-2 text-[13px] leading-5 last:border-b-0">
                <span className="flex min-w-0 items-center gap-2"><Check className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden /><span className="min-w-0 truncate">{r.t}</span></span>
                <span className={`shrink-0 border-[1.5px] px-1.5 font-mono text-[10.5px] font-semibold leading-[18px] tracking-[0.05em] ${tone[r.tone]}`}>{r.tag}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface/90 to-transparent" aria-hidden />
      </div>

      <dl className="mx-5 mt-4 grid grid-cols-2 border-y border-hairline">
        <div className="py-3 pr-4">
          <dt className="text-[12px] text-muted-foreground">You claim</dt>
          <dd className="font-display text-[30px] leading-[1.05] text-[var(--good)]">{formatINR(money)}</dd>
        </div>
        <div className="border-l border-hairline py-3 pl-4">
          <dt className="text-[12px] text-muted-foreground">{blocker ? "Needs your attention" : "Your buyer saves"}</dt>
          <dd className={blocker ? "mt-1 text-[14px] font-medium leading-5 text-[var(--risk)]" : "font-display text-[30px] leading-[1.05]"}>{blocker ? "Emissions data for the EU buyer" : formatINR(saving)}</dd>
        </div>
      </dl>

      <div className="mt-auto flex items-center justify-between px-5 py-4 text-[14px]">
        <span className="font-medium">Open this pack</span>
        <ArrowRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-foreground" strokeWidth={1.75} aria-hidden />
      </div>
    </Link>
  );
}
