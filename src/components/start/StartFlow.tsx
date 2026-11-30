"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Loader2, Mic, MicOff } from "lucide-react";
import { HowTo } from "@/components/landing/HowTo";
import type { ClassifyResult, Country, HSCandidate } from "@/lib/schema";
import { DEMO, newId, saveShipment, type Shipment } from "@/lib/store";
import { formatHs } from "@/lib/hs-format";
import { formatINR } from "@/lib/format";

const EASE = [0.22, 1, 0.36, 1] as const;

type Draft = { product: string; destination: string; mode: "sea" | "air"; fob: string; qty: string; unit: string };
const EMPTY: Draft = { product: "", destination: "GB", mode: "sea", fob: "", qty: "", unit: "pcs" };

export function StartFlow({ countries }: { countries: Country[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const hsRef = useRef<HTMLDivElement>(null);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [canListen, setCanListen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- feature-detect speech recognition once after mount
    setCanListen(typeof window !== "undefined" && !!((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition));
  }, []);
  const ids = { product: useId(), dest: useId(), fob: useId(), qty: useId() };

  const step = result ? 2 : 1;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    if (k === "product") {
      setResult(null);
      setChosen(null);
    }
  };

  const fill = (s: Shipment) => {
    setDraft({ product: s.product, destination: s.destination, mode: s.mode, fob: String(s.fob_inr), qty: String(s.qty), unit: s.unit });
    setResult(null);
    setChosen(null);
    setError(null);
  };

  async function classify(product = draft.product) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setResult(body as ClassifyResult);
      setChosen((body as ClassifyResult).question ? null : (body as ClassifyResult).candidates[0]?.hs8 ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (result) hsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [result]);

  function listen() {
    type Rec = { lang: string; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };
    const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!R) return;
    const rec = new R();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.onresult = (e) => set("product", e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    rec.onerror = () => { setListening(false); setError("We couldn't hear you. Check the microphone is allowed, or type the product."); };
    setListening(true);
    rec.start();
  }

  function answer(add: string) {
    const product = `${draft.product} ${add}`.trim();
    setDraft((d) => ({ ...d, product }));
    void classify(product);
  }

  const fob = Number(draft.fob.replace(/[^\d.]/g, ""));
  const qty = Number(draft.qty.replace(/[^\d.]/g, ""));
  const detailsOk = draft.product.trim().length >= 2 && fob > 0 && qty > 0;

  function build() {
    if (!chosen) return;
    const id = newId();
    saveShipment({
      id,
      label: draft.product,
      product: draft.product.trim(),
      destination: draft.destination,
      mode: draft.mode,
      fob_inr: fob,
      qty,
      unit: draft.unit,
      msme: true,
      hs8: chosen,
      created: Date.now(),
    });
    router.push(`/ship/${id}`);
  }

  return (
    <div className="mx-auto grid w-full max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-12 px-5 pb-24 pt-12 md:grid-cols-12 md:gap-8 md:px-8 md:pt-16">
      <section className="md:col-span-7">
        <Steps current={step} />
        <h1 className="font-display mt-6 text-[44px] leading-[0.98] md:text-[60px]">
          What are you shipping, and where?
        </h1>
        <p className="mt-3 max-w-[54ch] text-[16px] leading-6 text-muted-ink">
          We&apos;ll find the tariff code, then list every document, rule and export incentive for this shipment, each with the official source.
        </p>

        <form
          className="mt-8 rounded-md border border-hairline bg-surface p-5 md:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (step === 2 && chosen) build();
            else if (detailsOk) void classify();
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <label htmlFor={ids.product} className="text-[14px] font-medium">
              Product
            </label>
            {canListen && (
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-[3px] border border-hairline-strong p-0.5 text-[12px]" role="group" aria-label="Speaking language">
                  {([["en-IN", "EN"], ["hi-IN", "हिं"]] as const).map(([k, l]) => (
                    <button key={k} type="button" aria-pressed={voiceLang === k} onClick={() => setVoiceLang(k)} className={`rounded-[2px] px-2 py-0.5 ${voiceLang === k ? "bg-ink text-bg" : "text-muted-ink"}`}>{l}</button>
                  ))}
                </div>
                <button type="button" onClick={listen} disabled={listening} aria-label="Speak the product description" className="inline-flex h-8 items-center gap-1.5 rounded-[3px] border border-hairline-strong px-2.5 text-[13px] text-muted-ink transition-colors hover:text-ink disabled:opacity-60">
                  {listening ? <MicOff className="size-3.5 animate-pulse text-risk" aria-hidden /> : <Mic className="size-3.5" aria-hidden />} {listening ? "Listening" : "Speak"}
                </button>
              </div>
            )}
          </div>
          <textarea
            id={ids.product}
            value={draft.product}
            onChange={(e) => set("product", e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="e.g. 100% cotton knitted round-neck t-shirts"
            className="mt-2 w-full resize-none rounded-[3px] border border-hairline-strong bg-bg px-3.5 py-3 text-[16px] leading-6 placeholder:text-muted-ink/70 focus:border-brand focus:outline-none"
          />
          <p className="mt-1.5 text-[13px] text-muted-ink">Name the material and the item. English, Roman Hindi (sooti t-shirt) or Hindi script all work.</p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={ids.dest} className="text-[14px] font-medium">
                Destination
              </label>
              <select
                id={ids.dest}
                value={draft.destination}
                onChange={(e) => set("destination", e.target.value)}
                className="mt-2 h-11 w-full rounded-[3px] border border-hairline-strong bg-bg px-3 text-[16px] focus:border-brand focus:outline-none"
              >
                {countries.map((c) => (
                  <option key={c.iso} value={c.iso}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className="text-[14px] font-medium">Mode</legend>
              <div className="mt-2 grid h-11 grid-cols-2 rounded-[3px] border border-hairline-strong bg-bg p-1">
                {(["sea", "air"] as const).map((m) => (
                  <label
                    key={m}
                    className={`flex cursor-pointer items-center justify-center rounded-[7px] text-[15px] transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
                      draft.mode === m ? "bg-surface text-ink shadow-[0_0_0_1px_var(--hairline-strong)]" : "text-muted-ink hover:text-ink"
                    }`}
                  >
                    <input type="radio" name="mode" value={m} checked={draft.mode === m} onChange={() => set("mode", m)} className="sr-only" />
                    {m === "sea" ? "Sea" : "Air"}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={ids.fob} className="text-[14px] font-medium">
                FOB value
              </label>
              <div className="relative mt-2">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[15px] text-muted-ink">₹</span>
                <input
                  id={ids.fob}
                  inputMode="numeric"
                  value={draft.fob}
                  onChange={(e) => set("fob", e.target.value)}
                  placeholder="12,00,000"
                  className="h-11 w-full rounded-[3px] border border-hairline-strong bg-bg pl-8 pr-3 font-mono text-[16px] tabular focus:border-brand focus:outline-none"
                />
              </div>
              {fob > 0 && <p className="mt-1.5 font-mono text-[13px] text-muted-ink">{formatINR(fob)}</p>}
            </div>
            <div>
              <label htmlFor={ids.qty} className="text-[14px] font-medium">
                Quantity
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id={ids.qty}
                  inputMode="numeric"
                  value={draft.qty}
                  onChange={(e) => set("qty", e.target.value)}
                  placeholder="5,000"
                  className="h-11 min-w-0 flex-1 rounded-[3px] border border-hairline-strong bg-bg px-3 font-mono text-[16px] tabular focus:border-brand focus:outline-none"
                />
                <select
                  aria-label="Unit"
                  value={draft.unit}
                  onChange={(e) => set("unit", e.target.value)}
                  className="h-11 rounded-[3px] border border-hairline-strong bg-bg px-2 text-[15px] focus:border-brand focus:outline-none"
                >
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="sets">sets</option>
                </select>
              </div>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-5 rounded-[3px] border border-risk/25 bg-risk-soft px-3.5 py-3 text-[14px] leading-5 text-risk"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          {step === 1 && (
            <button
              type="submit"
              disabled={!detailsOk || busy}
              className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[3px] bg-brand px-5 text-[16px] font-medium text-brand-ink transition-[background-color,transform] duration-150 ease-out-soft hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              {busy ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : null}
              {busy ? "Finding the tariff code" : "Find my tariff code"}
              {!busy && <ArrowRight className="size-[18px]" aria-hidden strokeWidth={1.5} />}
            </button>
          )}

          <div ref={hsRef} aria-live="polite">
            <AnimatePresence>
              {result && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className="mt-6 border-t border-hairline pt-6"
                >
                  <HsStep result={result} chosen={chosen} onChoose={setChosen} onAnswer={answer} busy={busy} />
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button
                      type="submit"
                      disabled={!chosen || !detailsOk || busy}
                      className="inline-flex h-12 items-center justify-center gap-2 rounded-[3px] bg-brand px-5 text-[16px] font-medium text-brand-ink transition-[background-color,transform] duration-150 ease-out-soft hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Build my readiness pack
                      <ArrowRight className="size-[18px]" aria-hidden strokeWidth={1.5} />
                    </button>
                    {!detailsOk && <p className="text-[13px] text-muted-ink">Add the FOB value and quantity to continue.</p>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </form>
      </section>

      <aside className="md:col-span-5 md:pt-[104px]">
        <h2 className="text-[15px] font-medium">Try a real shipment</h2>
        <p className="mt-1 text-[14px] text-muted-ink">Two exporters we built this around.</p>
        <div className="mt-4 grid gap-4">
          <PersonaLabel
            s={DEMO["demo-ramesh"]}
            who="Ramesh"
            line="Knitwear unit, Tiruppur"
            onFill={fill}
            onOpen={() => router.push("/ship/demo-ramesh")}
          />
          <PersonaLabel
            s={DEMO["demo-priya"]}
            who="Priya"
            line="Fastener maker, Pune"
            onFill={fill}
            onOpen={() => router.push("/ship/demo-priya")}
          />
        </div>
        <div className="mt-6 border border-hairline bg-surface p-4">
          <HowTo
            compact
            title="How to use this page"
            steps={[
              { title: "Describe what you ship", do: "Type it, tap Speak, or press Fill the form under an example.", see: "your words kept in the box; Hindi works too." },
              { title: "Confirm the tariff code", do: "Press Find my tariff code and check the code and its reasons.", see: "a code with a confidence bar, or one question if it's unsure." },
              { title: "Build the pack", do: "Press Build my readiness pack.", see: "documents, flags and ₹ appearing row by row, each with a source." },
            ]}
          />
        </div>
      </aside>
    </div>
  );
}

function Steps({ current }: { current: number }) {
  const steps = ["Product", "Tariff code", "Readiness pack"];
  return (
    <ol className="grid max-w-[520px] grid-cols-3 gap-2" aria-label="Progress">
      {steps.map((s, i) => {
        const n = i + 1;
        const state = n < current ? "done" : n === current ? "now" : "next";
        return (
          <li key={s} aria-current={state === "now" ? "step" : undefined}>
            <span className="block h-[3px] bg-hairline-strong">
              <span className={`block h-full bg-signal transition-[width] duration-500 ${state === "done" ? "w-full" : state === "now" ? "w-1/2" : "w-0"}`} />
            </span>
            <span className={`mt-2 flex items-baseline gap-1.5 text-[13px] leading-4 ${state === "next" ? "text-muted-ink" : "text-ink"}`}>
              <span className={`font-mono text-[12px] ${state === "next" ? "" : "text-signal"}`}>{n}</span>
              <span className="min-w-0 truncate">{s === "Readiness pack" ? (<><span className="sm:hidden">Pack</span><span className="hidden sm:inline">{s}</span></>) : s}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function HsStep({
  result,
  chosen,
  onChoose,
  onAnswer,
  busy,
}: {
  result: ClassifyResult;
  chosen: string | null;
  onChoose: (hs8: string) => void;
  onAnswer: (add: string) => void;
  busy: boolean;
}) {
  const [top, ...alts] = result.candidates;
  if (result.question) {
    return (
      <div>
        <p className="text-[14px] text-muted-ink">One question to pick the right code</p>
        <p className="mt-1 text-[20px] font-medium leading-7">{result.question.question}</p>
        <p className="mt-1 max-w-[56ch] text-[14px] leading-5 text-muted-ink">{result.question.hint}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {result.question.options.map((o) => (
            <button
              key={o.label}
              type="button"
              disabled={busy}
              onClick={() => onAnswer(o.add)}
              className="h-12 rounded-[3px] border border-hairline-strong bg-bg px-4 text-left text-[16px] transition-colors duration-150 hover:border-brand disabled:opacity-50"
            >
              {o.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="mt-4 text-[14px] text-muted-ink underline underline-offset-2 hover:text-ink"
          onClick={() => onChoose(top.hs8)}
        >
          Skip and use {formatHs(top.hs8)}
        </button>
        {chosen && <CodeCard c={top} method={result.method} />}
      </div>
    );
  }
  return (
    <div>
      <CodeCard c={candidateFor(result, chosen) ?? top} method={result.method} translated={result.translated} />
      {alts.length > 0 && (
        <fieldset className="mt-5">
          <legend className="text-[14px] text-muted-ink">Not quite right? Other close codes</legend>
          <div className="mt-2 grid gap-2">
            {[top, ...alts].map((c) => (
              <label
                key={c.hs8}
                className={`flex cursor-pointer items-start gap-3 rounded-[3px] border px-3.5 py-3 transition-colors duration-150 ${
                  chosen === c.hs8 ? "border-brand bg-brand-soft" : "border-hairline hover:border-hairline-strong"
                }`}
              >
                <input type="radio" name="hs" className="mt-1 accent-[var(--brand)]" checked={chosen === c.hs8} onChange={() => onChoose(c.hs8)} />
                <span className="min-w-0">
                  <span className="font-mono text-[14px]">{formatHs(c.hs8)}</span>
                  <span className="ml-2 text-[14px] text-muted-ink">{Math.round(c.confidence * 100)}%</span>
                  <span className="block text-[14px] leading-5">{c.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

function candidateFor(r: ClassifyResult, hs8: string | null): HSCandidate | undefined {
  return r.candidates.find((c) => c.hs8 === hs8);
}

function CodeCard({ c, method, translated }: { c: HSCandidate; method: ClassifyResult["method"]; translated?: string }) {
  const pct = Math.round(c.confidence * 100);
  return (
    <div className="mt-1" data-testid="hs-card">
      {translated && <p className="mb-2 text-[13px] text-muted-ink" data-testid="translated">Understood as: <span className="text-ink">{translated}</span></p>}
      <p className="text-[14px] text-muted-ink">{c.heading_text}</p>
      <p className="mt-1 font-mono text-[32px] font-medium leading-10 tracking-[-0.01em]" data-testid="hs-code">
        {formatHs(c.hs8)}
      </p>
      <p className="mt-1 text-[16px] leading-6">{c.description}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-1.5 w-40 overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Confidence">
          <div className={`h-full rounded-full ${pct >= 80 ? "bg-good" : "bg-warn"}`} style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[13px] text-muted-ink tabular">
          {pct}% sure · {method === "ai" ? "AI checked against tariff text" : "keyword match"}
        </span>
      </div>
      <ul className="mt-3 grid gap-1.5 text-[14px] leading-5">
        {c.reasons.map((r) => (
          <li key={r} className="flex gap-2">
            <span className="mt-[7px] size-1 shrink-0 rounded-full bg-muted" aria-hidden />
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PersonaLabel({
  s,
  who,
  line,
  onFill,
  onOpen,
}: {
  s: Shipment;
  who: string;
  line: string;
  onFill: (s: Shipment) => void;
  onOpen: () => void;
}) {
  return (
    <div className="group relative rounded-md border border-hairline bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[15px] font-medium">{who}</p>
          <p className="text-[13px] text-muted-ink">{line}</p>
        </div>
        <span className="font-mono text-[12px] text-muted-ink">{s.mode === "sea" ? "By sea" : "By air"}</span>
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-dashed border-hairline-strong pt-3 text-[13px]">
        <dt className="text-muted-ink">Goods</dt>
        <dd>{s.product}</dd>
        <dt className="text-muted-ink">To</dt>
        <dd>{s.destination === "GB" ? "United Kingdom" : "Germany"}</dd>
        <dt className="text-muted-ink">FOB</dt>
        <dd className="font-mono tabular">{formatINR(s.fob_inr)}</dd>
      </dl>
      <div className="mt-3 flex gap-4 text-[14px]">
        <button type="button" onClick={() => onFill(s)} className="text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">
          Fill the form
        </button>
        <button type="button" onClick={onOpen} className="text-ink underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">
          Open {who}&apos;s pack
        </button>
      </div>
    </div>
  );
}
