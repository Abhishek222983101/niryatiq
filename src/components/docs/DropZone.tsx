"use client";

import { useId, useRef, useState } from "react";
import { FileText, Loader2, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** A drop zone for one PDF. Built to our tokens (the 21st.dev Upload Stack download shipped without its stylesheet). */
export function DropZone({ label, hint, file, busy, error, onFile, onClear, testId }: { label: string; hint: string; file: string | null; busy: boolean; error: string | null; onFile: (f: File) => void; onClear: () => void; testId: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-medium">{label}</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); }}
        className={cn("relative mt-2 flex min-h-[132px] flex-col items-center justify-center gap-1.5 border border-dashed bg-surface px-4 py-5 text-center transition-colors", over ? "border-signal bg-[var(--brand-soft)]" : "border-hairline-strong", error && "border-[var(--risk)]")}
      >
        {["left-[-1px] top-[-1px] border-l border-t", "right-[-1px] top-[-1px] border-r border-t", "bottom-[-1px] left-[-1px] border-b border-l", "bottom-[-1px] right-[-1px] border-b border-r"].map((c) => (
          <span key={c} className={cn("pointer-events-none absolute size-2 border-signal", c)} aria-hidden />
        ))}
        <input ref={input} id={id} data-testid={testId} type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        {busy ? (
          <p className="inline-flex items-center gap-2 text-[14px] text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden /> Reading the document</p>
        ) : file ? (
          <div className="flex items-center gap-2.5 text-[14px]">
            <FileText className="size-4 text-[var(--good)]" strokeWidth={1.75} aria-hidden />
            <span className="max-w-[220px] truncate">{file}</span>
            <button type="button" onClick={onClear} aria-label={`Remove ${file}`} className="inline-flex size-6 items-center justify-center rounded-[3px] text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3.5" /></button>
          </div>
        ) : (
          <>
            <UploadCloud className="size-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />
            <p className="text-[14px]"><button type="button" onClick={() => input.current?.click()} className="underline underline-offset-4 hover:text-signal">Choose a PDF</button> or drop it here</p>
            <p className="text-[12px] text-muted-foreground">{hint}</p>
          </>
        )}
        {error && <p role="alert" className="mt-1 text-[13px] text-[var(--risk)]">{error}</p>}
      </div>
    </div>
  );
}
