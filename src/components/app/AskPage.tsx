"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { btn, Chip, CodeBlock, EmptyState, ErrorState, Kbd, PageHeader, Skeleton } from "@/components/kit";
import { nq, errorCopy } from "@/lib/ui/api";
import { NqError } from "@/lib/ui/nq";
import { useLive } from "@/lib/ui/live";
import { fmtDate, plural } from "@/lib/ui/format";
import type { AskResponse, SearchHit } from "@/lib/ui/types";
import { TOUR_EVENT } from "@/components/guide/tour";

const EXAMPLES = ["What did we ship to Japan last year?", "Every shipment to Thames Street Apparel with a weight issue", "Average pieces per carton for 6109"];
const LABEL: Record<string, string> = { name: "Group", count: "Shipments", totalQty: "Pieces", qty: "Pieces", totalGrossKg: "Gross kg", value: "Value", valueText: "Value" };
const head = (k: string) => LABEL[k] ?? k.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, (c) => c.toUpperCase()).replace(/\bHs4\b/i, "HS4").replace(/\bId\b/, "ID");
const cellText = (k: string, v: unknown) => (v === null || v === undefined ? "" : /date/i.test(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? fmtDate(v) : typeof v === "boolean" ? (v ? "Yes" : "No") : (typeof v === "number" ? v.toLocaleString("en-IN") : String(v)));

function ResultTable({ rows }: { rows: Record<string, unknown>[] }) {
  // show what a person reads: names over codes, money as text (the raw minor units and codes stay in the API answer)
  const all = Object.keys(rows[0] ?? {});
  const HIDE = new Set(["totalValueMinor", "valueMinor", "currency", "currencies", all.includes("name") ? "group" : "", all.includes("valueText") ? "value" : ""]);
  const cols = all.filter((c) => !HIDE.has(c));
  return (
    <div className="scroll-thin overflow-x-auto rounded-[10px] border border-hairline bg-surface" tabIndex={0} role="region" aria-label="Answer rows">
      <table data-testid="ask-table" className="w-full border-collapse text-left text-[14px]">
        <caption className="sr-only">Answer rows</caption>
        <thead><tr className="border-b border-hairline bg-surface-2/60 text-[12.5px] text-muted-foreground">{cols.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-4 py-2.5 font-normal">{head(c)}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className="border-b border-hairline last:border-0">
            {cols.map((c) => { const v = r[c]; const t = cellText(c, v); return <td key={c} className={cn("px-4 py-2.5", typeof v === "number" && "tabular text-right font-mono text-[13px]", c === "ref" && "font-mono text-[13px]")}>{c === "ref" && t ? <Link href={`/app/s/${t}`} className="text-signal hover:underline">{t}</Link> : t}</td>; })}
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

/** S6: ask in plain words, see the rows, the one-line answer and the query behind it. Search below. */
export function AskPage() {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<AskResponse | null>(null);
  const [asked, setAsked] = useState("");
  const [err, setErr] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [showSql, setShowSql] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parties = useLive("masters-parties", () => nq.masters("parties"), 120000);
  const buyers = (parties.data ?? []).filter((p) => p.kind === "buyer").map((p) => String(p.name));

  const ask = useCallback(async (text: string) => {
    const t = text.trim();
    if (t.length < 3) { setErr(new NqError("E_VALIDATION", "Ask at least 3 characters.", 422)); return; }
    if (t.length > 300) { setErr(new NqError("E_VALIDATION", "Keep the question under 300 characters.", 422)); return; }
    setBusy(true); setErr(undefined); setShowSql(false); setAsked(t);
    try { setRes(await nq.ask(t)); } catch (e) { setErr(e); setRes(null); } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input, textarea, select, [contenteditable]")) { e.preventDefault(); input.current?.focus(); } };
    const onTour = (e: Event) => { if ((e as CustomEvent).detail?.kind === "ask") { setQ(EXAMPLES[0]); void ask(EXAMPLES[0]); } };
    window.addEventListener("keydown", onKey); window.addEventListener(TOUR_EVENT, onTour);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener(TOUR_EVENT, onTour); };
  }, [ask]);

  return (
    <>
      <PageHeader eyebrow="4 · Ask" title="Ask your history">Plain words in. Rows, a one-line answer and the query out.</PageHeader>
      <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 md:px-8">
        <section aria-label="Ask" className="max-w-[860px] space-y-3">
          <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="ask-q" className="sr-only">Your question</label>
            <div className="relative flex-1">
              <input ref={input} id="ask-q" data-testid="ask-input" value={q} maxLength={320} onChange={(e) => setQ(e.target.value)} placeholder="What did we ship to Japan last year?" autoComplete="off"
                className="h-12 w-full rounded-[3px] border border-hairline-strong bg-surface px-4 pr-12 text-[16px] outline-none transition-colors focus:border-signal" />
              <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 sm:block"><Kbd>/</Kbd></span>
            </div>
            <button type="submit" data-testid="ask-submit" disabled={busy} className={cn(btn.primary, "h-12 md:h-12")}><Search className="size-4" aria-hidden />{busy ? "Asking…" : "Ask"}</button>
          </form>
          <div className="flex flex-wrap gap-2" aria-label="Examples">
            {EXAMPLES.map((e, i) => <button key={e} type="button" data-testid={`ask-chip-${i + 1}`} onClick={() => { setQ(e); void ask(e); }} className="inline-flex min-h-9 items-center rounded-[4px] border border-hairline-strong bg-surface px-3 py-1.5 text-left text-[13.5px] text-muted-ink hover:border-ink/40 hover:text-ink">{e}</button>)}
          </div>
        </section>

        <section aria-live="polite" aria-label="Answer" className="space-y-4">
          {busy && <div className="space-y-2" data-testid="ask-loading"><Skeleton className="h-6 w-2/3" /><Skeleton className="h-40 w-full" /></div>}
          {err ? <div data-testid="ask-error"><ErrorState what="the answer" error={err} onRetry={() => void ask(asked || q)} /></div> : null}
          {!busy && res?.clarify && (
            <div data-testid="ask-clarify" className="rounded-[10px] border border-hairline-strong bg-surface p-4">
              <p className="text-[15.5px] font-medium">{res.clarify.split("?")[0]}?</p>
              <p className="mt-1 text-[14px] text-muted-ink">Pick one and ask again.</p>
              <div className="mt-3 flex flex-wrap gap-2">{(res.options?.length ? res.options : buyers).map((b) => <button key={b} type="button" onClick={() => { const n = `${asked.replace(/\?$/, "")} for ${b}`; setQ(n); void ask(n); }} className={btn.small}>{b}</button>)}</div>
            </div>
          )}
          {!busy && res && !res.clarify && (
            <>
              <p data-testid="ask-answer" className="max-w-[70ch] text-[19px] leading-8 text-balance md:text-[21px]">{res.answer}</p>
              {res.rows.length > 0 ? <ResultTable rows={res.rows} /> : <EmptyState title="No shipments match">Try a wider date range, or another buyer.</EmptyState>}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" data-testid="ask-sql-toggle" aria-expanded={showSql} onClick={() => setShowSql((s) => !s)} className={btn.small}>{showSql ? "Hide the query" : "Show the query"}</button>
                {res.query && Object.entries(res.query.filters).map(([k, v]) => <Chip key={k} className="h-6 text-[11.5px]">{head(k)}: {String(v)}</Chip>)}
                {res.rows.length > 0 && <span className="text-[12.5px] text-muted-foreground">{plural(res.rows.length, "row")} · read-only query on your own records</span>}
              </div>
              {showSql && res.sql && <CodeBlock code={res.sql} lang="sql" title="The query we ran" />}
            </>
          )}
          {!busy && !res && !err && <EmptyState title="Ask a question to begin">Try one of the examples above. If a question is vague, we ask back instead of guessing.</EmptyState>}
        </section>

        <SearchBox buyers={buyers} />
      </div>
    </>
  );
}

function SearchBox({ buyers }: { buyers: string[] }) {
  const [q, setQ] = useState(""), [buyer, setBuyer] = useState(""), [country, setCountry] = useState(""), [rule, setRule] = useState("");
  const [res, setRes] = useState<{ q: string; hits: SearchHit[] | null; err?: unknown } | null>(null);
  const hits = q.trim() && res?.q === q.trim() ? res.hits : null;
  const err = q.trim() && res?.q === q.trim() ? res.err : undefined;
  useEffect(() => {
    if (!q.trim()) return;
    const t = setTimeout(() => { nq.search({ q: q.trim(), buyer: buyer || undefined, country: country || undefined, rule: rule || undefined }).then((h) => setRes({ q: q.trim(), hits: h })).catch((e) => setRes({ q: q.trim(), hits: null, err: e })); }, 300);
    return () => clearTimeout(t);
  }, [q, buyer, country, rule]);
  const sel = "h-11 rounded-[3px] border border-hairline-strong bg-surface px-2.5 text-[13.5px] md:h-10";
  return (
    <section aria-label="Search the repository" className="space-y-3 border-t border-hairline pt-6">
      <h2 className="text-[18px] font-medium">Search the repository</h2>
      <div className="flex flex-wrap gap-2">
        <input data-testid="search-input" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Words from any document or shipment" className="h-11 min-w-[240px] flex-1 rounded-[3px] border border-hairline-strong bg-surface px-3 text-[14.5px] outline-none focus:border-signal md:h-10" />
        <select aria-label="Buyer" value={buyer} onChange={(e) => setBuyer(e.target.value)} className={sel}><option value="">Any buyer</option>{buyers.map((b) => <option key={b}>{b}</option>)}</select>
        <input aria-label="Country code" value={country} maxLength={2} onChange={(e) => setCountry(e.target.value.toUpperCase())} placeholder="Country" className={cn(sel, "w-24")} />
        <input aria-label="Rule id" value={rule} onChange={(e) => setRule(e.target.value.toUpperCase())} placeholder="Rule, e.g. WGT-002" className={cn(sel, "w-44")} />
      </div>
      {err ? <ErrorState what="search" error={err} /> : null}
      {hits && hits.length === 0 && <EmptyState title="Nothing found">Try fewer words or remove a filter.</EmptyState>}
      {hits && hits.length > 0 && (
        <ul data-testid="search-results" className="divide-y divide-hairline rounded-[10px] border border-hairline bg-surface">
          {hits.map((h, i) => <li key={i}><Link href={`/app/s/${h.shipmentRef}`} className="flex items-start gap-3 px-4 py-3 hover:bg-surface-2/60"><span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{h.title}</span><span className="block truncate text-[13px] text-muted-ink">{h.snippet}</span></span><ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}
        </ul>
      )}
    </section>
  );
}
void errorCopy;
