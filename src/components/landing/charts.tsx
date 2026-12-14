import { pct, type Hs } from "@/lib/ui/reports";

/* Charts follow the dataviz rules: one accent (ours), neutral baselines, thin marks with a rounded data end, a 95 % interval whisker,
   direct value labels, a table view, and no colour as the only carrier of meaning (the model is also named in bold). */

type Row = { id: string; name: string; v: number | null; lo?: number; hi?: number; ours?: boolean; note?: string; k?: string };
const W = 640, L = 168, R = 64, BAR = 10, ROW = 38, TOP = 8;

function Bars({ title, rows, label }: { title: string; rows: Row[]; label: string }) {
  const plot = W - L - R;
  const H = TOP + rows.length * ROW + 22;
  const x = (v: number) => L + v * plot;
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 text-[14px] font-medium">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}><line x1={x(t)} x2={x(t)} y1={TOP} y2={H - 20} stroke="var(--hairline)" strokeWidth="1" /><text x={x(t)} y={H - 5} textAnchor="middle" fontSize="11" fill="var(--ink-muted)" fontFamily="var(--font-mono)">{Math.round(t * 100)}</text></g>
        ))}
        {rows.map((r, i) => {
          const y = TOP + i * ROW + ROW / 2;
          return (
            <g key={r.id} data-testid={`bar-${r.id}`} data-ours={r.ours ? "true" : undefined}>
              <title>{r.v === null ? `${r.name}: ${r.note ?? "pending"}` : `${r.name}: ${pct(r.v)}${r.lo !== undefined ? ` (95 % interval ${pct(r.lo)} to ${pct(r.hi!)})` : ""}`}</title>
              <text x={L - 12} y={y + 4} textAnchor="end" fontSize="13" fill="var(--ink)" fontWeight={r.ours ? 600 : 400}>{r.name}</text>
              {r.v === null ? (
                <text x={L + 4} y={y + 4} fontSize="12" fill="var(--ink-muted)" fontFamily="var(--font-mono)">{r.note ?? "pending"}</text>
              ) : (
                <>
                  <path className="nq-grow" style={{ transformBox: "fill-box", transformOrigin: "left center", animationDelay: `${i * 90}ms` }} d={`M${L},${y - BAR / 2} H${x(r.v) - 4} a4,4 0 0 1 4,4 v${BAR - 8} a4,4 0 0 1 -4,4 H${L} Z`} fill={r.ours ? "var(--signal)" : "var(--ink-muted)"} fillOpacity={r.ours ? 1 : 0.55} />
                  {r.lo !== undefined && r.hi !== undefined && (
                    <g stroke="var(--ink)" strokeWidth="1.25"><line x1={x(r.lo)} x2={x(r.hi)} y1={y} y2={y} /><line x1={x(r.lo)} x2={x(r.lo)} y1={y - 5} y2={y + 5} /><line x1={x(r.hi)} x2={x(r.hi)} y1={y - 5} y2={y + 5} /></g>
                  )}
                  <text x={Math.min(x(r.hi ?? r.v) + 8, W - R + 8)} y={y + 4} fontSize="12.5" fill="var(--ink)" fontFamily="var(--font-mono)" fontWeight={r.ours ? 600 : 400} data-proof={r.k} data-proof-raw={r.v}>{pct(r.v)}</text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function Cell({ r }: { r: Row }) {
  if (r.v === null || !r.k) return <>pending</>;
  const base = r.k.replace(/\.(top1|top3)$/, ""), m = r.k.slice(-4);
  return <><span data-proof={r.k} data-proof-raw={r.v}>{pct(r.v)}</span> (<span data-proof={`${base}.ci95.${m}.0`} data-proof-raw={r.lo}>{pct(r.lo!)}</span> to <span data-proof={`${base}.ci95.${m}.1`} data-proof-raw={r.hi}>{pct(r.hi!)}</span>)</>;
}

const NAMES: Record<string, string> = { b0: "Keyword rules", b1: "TF-IDF + linear", b2: "Frozen embeddings", b3: "Language model only" };

/** Two panels (right code first / in its top 3, at 6 digits, on rulings dated after training) with 95 % intervals and a table view. */
export function ModelBars({ hs, stack }: { hs: Hs; stack?: boolean }) {
  const set = (k: "top1" | "top3"): Row[] => [
    ...(["b0", "b1", "b2", "b3"] as const).map((b): Row => {
      const m = hs.baselines[b]?.results?.timeSplit?.hs6;
      return m ? { id: `${b}-${k}`, name: NAMES[b], k: `hs.baselines.${b}.results.timeSplit.hs6.${k}`, v: m[k], lo: m.ci95[k][0], hi: m.ci95[k][1] } : { id: `${b}-${k}`, name: NAMES[b], v: null, note: "pending: needs recorded answers" };
    }),
    { id: `m1-${k}`, name: "niryat-hs-v1 (ours)", k: `hs.results.timeSplit.hs6.${k}`, v: hs.results.timeSplit.hs6[k], lo: hs.results.timeSplit.hs6.ci95[k][0], hi: hs.results.timeSplit.hs6.ci95[k][1], ours: true },
  ];
  const t1 = set("top1"), t3 = set("top3");
  return (
    <div data-testid="model-bars">
      <div className={stack ? "grid gap-6" : "grid gap-8 lg:grid-cols-2"}>
        <Bars title="Right code on the first try" label={`HS6 top-1 accuracy: ours ${pct(hs.results.timeSplit.hs6.top1)}`} rows={t1} />
        <Bars title="Right code in the model's top 3" label={`HS6 top-3 accuracy: ours ${pct(hs.results.timeSplit.hs6.top3)}`} rows={t3} />
      </div>
      <p className="mt-3 text-[12.5px] leading-5 text-muted-foreground">Percent, at 6 digits, on {hs.results.timeSplit.hs6.n.toLocaleString("en-IN")} rulings dated after the training data. Whiskers are 95 % intervals.</p>
      <details className="mt-3 text-[13.5px]">
        <summary className="inline-flex h-9 cursor-pointer items-center text-signal hover:underline">Show as a table</summary>
        <div className="scroll-thin mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label="Model comparison table">
          <table className="w-full min-w-[420px] border-collapse text-left">
            <thead><tr className="border-b border-hairline text-muted-foreground"><th scope="col" className="py-1.5 pr-4 font-normal">Model</th><th scope="col" className="py-1.5 pr-4 font-normal">Top 1</th><th scope="col" className="py-1.5 font-normal">Top 3</th></tr></thead>
            <tbody>{t1.map((r, i) => <tr key={r.id} className="border-b border-hairline last:border-0"><th scope="row" className="py-1.5 pr-4 text-left font-normal">{r.name}</th><td className="py-1.5 pr-4 font-mono text-[12.5px]"><Cell r={r} /></td><td className="py-1.5 font-mono text-[12.5px]"><Cell r={t3[i]} /></td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** Precision against coverage: when the model answers only where it is surest. */
export function SelectiveCurve({ hs }: { hs: Hs }) {
  const sel = hs.results.selective;
  const rows = sel?.coverageCurve?.rows;
  if (!sel || !rows?.length) return <p className="text-[14px] text-muted-ink">Curve not reported.</p>;
  const w = 520, h = 260, ml = 44, mb = 30, mr = 24, mt = 12;
  const maxC = Math.max(...rows.map((r) => r[0]), sel.coverage) * 1.05;
  const X = (c: number) => ml + (c / maxC) * (w - ml - mr);
  const Y = (p: number) => mt + (1 - p) * (h - mt - mb);
  const d = rows.map((r, i) => `${i ? "L" : "M"}${X(r[0])},${Y(r[1])}`).join(" ");
  return (
    <figure data-testid="selective-curve" className="min-w-0">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Precision ${pct(sel.precision)} when the model answers ${pct(sel.coverage)} of the time`} className="h-auto w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => <g key={t}><line x1={ml} x2={w - mr} y1={Y(t)} y2={Y(t)} stroke="var(--hairline)" /><text x={ml - 8} y={Y(t) + 4} textAnchor="end" fontSize="11" fill="var(--ink-muted)" fontFamily="var(--font-mono)">{Math.round(t * 100)}</text></g>)}
        {[0, 0.1, 0.2, 0.3, 0.4, 0.5].filter((c) => c <= maxC).map((c) => <text key={c} x={X(c)} y={h - 8} textAnchor="middle" fontSize="11" fill="var(--ink-muted)" fontFamily="var(--font-mono)">{Math.round(c * 100)}</text>)}
        <path d={d} fill="none" stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={X(sel.coverage)} cy={Y(sel.precision)} r="5" fill="var(--signal)" stroke="var(--surface)" strokeWidth="2" />
        <text x={X(sel.coverage) + 10} y={Y(sel.precision) - 10} fontSize="12.5" fill="var(--ink)" fontFamily="var(--font-mono)">answers <tspan data-proof="hs.results.selective.coverage" data-proof-raw={sel.coverage}>{pct(sel.coverage, 0)}</tspan>, right <tspan data-proof="hs.results.selective.precision" data-proof-raw={sel.precision}>{pct(sel.precision, 0)}</tspan></text>
        <text x={ml} y={mt + 2} fontSize="11" fill="var(--ink-muted)">precision, %</text>
        <text x={w - mr} y={h - 8} textAnchor="end" fontSize="11" fill="var(--ink-muted)">coverage, % of items answered</text>
      </svg>
      <figcaption className="mt-2 text-[12.5px] leading-5 text-muted-foreground">The model abstains below a confidence threshold (τ = {sel.tau.toFixed(2)}). The dot is the setting the product uses.</figcaption>
    </figure>
  );
}
