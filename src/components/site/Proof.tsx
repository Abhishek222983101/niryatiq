import { cn } from "@/lib/utils";

/**
 * A number that came from a report. `k` is its path in the report (`hs.results.timeSplit.hs6.top3`), `raw` the value as written in the
 * file. `pnpm check:proof` fetches the page and compares every `data-proof` element with the file, so a typed-in number cannot pass.
 */
export function P({ k, raw, children, className }: { k: string; raw: number | string; children: React.ReactNode; className?: string }) {
  return <span data-proof={k} data-proof-raw={String(raw)} className={cn("tabular", className)}>{children}</span>;
}

/** What a section shows while its report is missing or pending: what it will measure and the one command that produces it. */
export function PendingCard({ what, command, testid }: { what: string; command: string; testid?: string }) {
  return (
    <div data-testid={testid} data-status="pending" className="rounded-[10px] border border-dashed border-hairline-strong bg-surface-2/50 px-5 py-6">
      <p className="text-[15px] font-medium">Not measured yet</p>
      <p className="mt-1 max-w-[62ch] text-[14.5px] leading-6 text-muted-ink">{what} No figure is shown until the report says it is final.</p>
      <p className="mt-3 font-mono text-[12.5px] text-muted-foreground">{command}</p>
    </div>
  );
}

export const Table = ({ head, rows, caption }: { head: string[]; rows: React.ReactNode[][]; caption: string }) => (
  <div className="scroll-thin overflow-x-auto rounded-[10px] border border-hairline bg-surface" tabIndex={0} role="region" aria-label={caption}>
    <table className="w-full min-w-[480px] border-collapse text-left text-[14px]">
      <caption className="sr-only">{caption}</caption>
      <thead><tr className="border-b border-hairline bg-surface-2/60 text-[12.5px] text-muted-foreground">{head.map((h, i) => <th key={h} scope="col" className={cn("px-4 py-2.5 font-normal", i > 0 && "text-right")}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-hairline last:border-0">{r.map((c, j) => <td key={j} className={cn("px-4 py-2.5", j > 0 ? "text-right font-mono text-[13px]" : "")}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);
