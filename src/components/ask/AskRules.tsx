"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUp, ExternalLink, ShieldCheck, TriangleAlert } from "lucide-react";
import { ToolCall } from "@/components/ui/tool-call";
import { HowTo } from "@/components/landing/HowTo";
import { DEMO, getShipment, listShipments, type Shipment } from "@/lib/store";
import type { ChatResult } from "@/lib/chat/answer";
import { cn } from "@/lib/utils";

type Turn = { id: number; q: string; status: "working" | "done" | "error"; res?: ChatResult; error?: string };

const SUGGEST: Record<string, string[]> = {
  GB: ["Is RoDTEP still valid, and can I claim it on t-shirts?", "Why can't I claim RoDTEP and RoSCTL together?", "What do I need to get zero duty in the UK?"],
  EU: ["What does the EU carbon tax mean for my buyer?", "Why is my RoDTEP lower than the notified rate?", "Which documents does my EU buyer need to give me?"],
  ANY: ["What is a GST LUT and do I need one?", "What does the Export Promotion Mission give small exporters?", "Which scheme documents are claimed on the shipping bill?"],
};
const EU = new Set(["DE", "FR", "NL", "IT"]);
const STEP_TITLE: Record<string, string> = { get_pack: "Read your pack", search_sources: "Searched the sources", check_answer: "Checked the answer", answer: "Answered" };

export function AskRules() {
  const params = useSearchParams();
  const [ships, setShips] = useState<Shipment[]>(Object.values(DEMO));
  const [shipId, setShipId] = useState(params.get("ship") ?? "demo-ramesh");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage once after mount
    setShips([...listShipments(), ...Object.values(DEMO)]);
  }, []);
  const ship = useMemo(() => (shipId === "none" ? null : ships.find((s) => s.id === shipId) ?? getShipment(shipId)), [ships, shipId]);
  const suggestions = ship ? (ship.destination === "GB" ? SUGGEST.GB : EU.has(ship.destination) ? SUGGEST.EU : SUGGEST.ANY) : SUGGEST.ANY;
  useEffect(() => {
    if (turns.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns]);

  async function ask(q: string) {
    const question = q.trim();
    if (question.length < 3) return;
    const id = Date.now();
    setText("");
    setTurns((t) => [...t, { id, q: question, status: "working" }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, shipment: ship ? { product: ship.product, destination: ship.destination, mode: ship.mode, fob_inr: ship.fob_inr, qty: ship.qty, unit: ship.unit, msme: ship.msme, hs8: ship.hs8 } : null }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, status: "done", res: body as ChatResult } : x)));
    } catch (e) {
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, status: "error", error: (e as Error).message } : x)));
    }
  }

  return (
    <div className="mx-auto grid w-full max-w-[1100px] gap-8 px-4 py-8 md:px-8 lg:grid-cols-[1.5fr_1fr]">
      <div className="flex min-h-[70vh] flex-col">
        <h1 className="font-display text-[40px] leading-[1] md:text-[52px]">Ask the rules</h1>
        <p className="mt-3 max-w-[56ch] text-[16px] leading-7 text-muted-foreground">Ask about a document, a scheme or a country rule. Every answer cites the official source it comes from, and says so when it can&apos;t find one.</p>

        <div className="mt-6">
          <label htmlFor="ctx" className="text-[13px] text-muted-foreground">Answer for</label>
          <select id="ctx" value={shipId} onChange={(e) => setShipId(e.target.value)} className="mt-1.5 h-10 w-full max-w-[420px] rounded-[3px] border border-hairline-strong bg-surface px-3 text-[14px] focus:border-signal focus:outline-none">
            {ships.map((s) => <option key={s.id} value={s.id}>{s.product} → {s.destination}</option>)}
            <option value="none">No shipment (general question)</option>
          </select>
        </div>

        <div className="mt-6 flex-1 space-y-8" aria-live="polite">
          {turns.length === 0 && (
            <div>
              <p className="text-[14px] text-muted-foreground">Try one:</p>
              <div className="mt-3 grid gap-2">
                {suggestions.map((q) => (
                  <button key={q} type="button" data-suggest onClick={() => ask(q)} className="border border-hairline bg-surface px-4 py-3 text-left text-[15px] transition-colors hover:border-hairline-strong hover:bg-muted">
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.map((t) => (
            <div key={t.id} className="space-y-3" data-turn>
              <p className="ml-auto w-fit max-w-[88%] bg-foreground px-4 py-2.5 text-[14px] text-background">{t.q}</p>
              {t.status === "working" && <ToolCall name="search_sources" title="Searching the sources" detail={t.q} state="input-available" variant="inline" />}
              {t.status === "error" && <p role="alert" className="border-l-2 border-[var(--risk)] bg-surface px-4 py-3 text-[14px] text-[var(--risk)]">{t.error}</p>}
              {t.res && <Answer res={t.res} />}
            </div>
          ))}
          <div ref={end} />
        </div>

        {turns.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {suggestions.filter((q) => !turns.some((t) => t.q === q)).slice(0, 2).map((q) => (
              <button key={q} type="button" onClick={() => ask(q)} className="border border-hairline px-3 py-1.5 text-[13px] text-muted-foreground hover:border-hairline-strong hover:text-foreground">{q}</button>
            ))}
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); void ask(text); }} className="sticky bottom-3 mt-6 flex items-center gap-2 border border-hairline-strong bg-surface p-1.5 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.18)] focus-within:border-signal">
          <label htmlFor="q" className="sr-only">Your question</label>
          <input id="q" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="Ask about RoDTEP, a document, a country rule…" className="h-10 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-muted-foreground" />
          <button type="submit" disabled={text.trim().length < 3} aria-label="Send question" className="inline-flex size-10 items-center justify-center rounded-[3px] bg-foreground text-background transition-opacity disabled:opacity-35"><ArrowUp className="size-4" strokeWidth={2} /></button>
        </form>
      </div>

      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="border border-hairline bg-surface p-5">
          <HowTo
            compact
            title="How to use this page"
            steps={[
              { title: "Pick what you're asking about", do: "Choose a shipment, or “No shipment” for a general question.", see: "answers that use that pack's numbers." },
              { title: "Ask or tap a question", do: "Tap a suggested question, or type your own.", see: "the steps it took, then a short answer." },
              { title: "Check the sources", do: "Open any source under the answer.", see: "the official page. If we can't find one, we say so." },
            ]}
          />
        </div>
      </aside>
    </div>
  );
}

function Answer({ res }: { res: ChatResult }) {
  const words = useMemo(() => res.answer.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, "").split(/(\s+)/), [res.answer]);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reduced motion shows the whole answer at once
      setShown(words.length);
      return;
    }
    setShown(0);
    const t = setInterval(() => setShown((n) => (n >= words.length ? n : n + 3)), 22);
    return () => clearInterval(t);
  }, [words]);
  const seen = new Set<string>();
  const cites = res.citations.filter((c) => (seen.has(c.label + c.title) ? false : (seen.add(c.label + c.title), true)));
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {res.steps.map((s, i) => (
          <ToolCall key={i} name={s.tool} title={STEP_TITLE[s.tool] ?? s.tool} detail={s.input} state="output-available" output={s.output} variant="inline" />
        ))}
      </div>
      <div className={cn("border-l-2 bg-surface px-4 py-4", res.grounded ? "border-[var(--good)]" : "border-[var(--warn)]")} data-answer>
        <p className="max-w-[62ch] text-[15px] leading-7">{words.slice(0, shown).join("")}</p>
        <p className={cn("mt-3 inline-flex items-center gap-1.5 font-mono text-[12px]", res.grounded ? "text-[var(--good)]" : "text-[var(--warn)]")}>
          {res.grounded ? <ShieldCheck className="size-3.5" /> : <TriangleAlert className="size-3.5" />}
          {res.grounded ? (res.method === "ai" ? "Every number traced to a source" : "Closest source passage, word for word") : "Not found in our sources"}
        </p>
        {cites.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Sources">
            {cites.map((c) => (
              <li key={c.n}>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 border border-hairline-strong px-2 py-1 font-mono text-[12px] text-muted-foreground transition-colors hover:border-signal hover:text-signal" title={c.title}>
                    {c.label} <ExternalLink className="size-3" strokeWidth={1.75} aria-hidden />
                  </a>
                ) : (
                  <span className="inline-flex border border-hairline-strong px-2 py-1 font-mono text-[12px] text-muted-foreground" title={c.title}>{c.label}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
