"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import { BookOpenCheck, Cpu, FileText, Landmark, ScanSearch, Scale, ShieldCheck, Type } from "lucide-react";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";

const Node = forwardRef<HTMLDivElement, { className?: string; children: React.ReactNode; label: string; sub?: string }>(
  ({ className, children, label, sub }, ref) => (
    <div className="flex flex-col items-center gap-2">
      <div ref={ref} className={cn("z-10 flex size-14 items-center justify-center rounded-md border border-hairline-strong bg-surface shadow-[0_2px_8px_-2px_rgb(0_0_0/0.08)]", className)}>
        {children}
      </div>
      <div className="text-center">
        <p className="text-[13px] font-medium leading-4">{label}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </div>
    </div>
  ),
);
Node.displayName = "Node";

const ic = "size-5 text-foreground";

const LOG = [
  ["DOC-SB-001", "Shipping bill", "icegate-sb"],
  ["FTA-UK-POO", "Proof of origin, CETA", "uk-ceta"],
  ["REG-RCMC-AEPC", "RCMC from AEPC", "aepc-rcmc"],
  ["DST-UK-LABEL", "Fibre-content labels", "SI 2012/1102"],
  ["FLAG-CBAM-STEEL", "EU carbon border tax", "Reg. (EU) 2023/956"],
  ["GST-LUT-001", "GST Letter of Undertaking", "RFD-11"],
];

function RuleLog() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % LOG.length), 1600);
    return () => clearInterval(t);
  }, []);
  const rows = [0, 1, 2].map((k) => LOG[(i + k) % LOG.length]);
  return (
    <div className="mt-3 overflow-hidden rounded-[5px] border border-hairline bg-surface font-mono text-[11px] sm:text-[12px]">
      <div className="flex items-center justify-between border-b border-hairline px-3 py-2 text-muted-foreground">
        <span>rules.log</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-1.5 animate-pulse rounded-full bg-[var(--good)] motion-reduce:animate-none" />live</span>
      </div>
      {rows.map(([id, what, src], k) => (
        <div key={`${id}-${i}`} className={cn("grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-1.5", k === 0 && "bg-[var(--good-soft)]")}>
          <span className="text-[var(--good)]">fired</span>
          <span className="truncate"><span className="text-muted-foreground">{id}</span> → {what}</span>
          <span className="hidden text-muted-foreground sm:inline">{src}</span>
        </div>
      ))}
    </div>
  );
}

export function TrustBeam({ heading = true }: { heading?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const docs = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLDivElement>(null);
  const ai = useRef<HTMLDivElement>(null);
  const rules = useRef<HTMLDivElement>(null);
  const sources = useRef<HTMLDivElement>(null);
  const pack = useRef<HTMLDivElement>(null);
  const beam = { containerRef: box, pathColor: "var(--ink-muted)", pathOpacity: 0.18, gradientStartColor: "#3fd08f", gradientStopColor: "#0f7b4b", duration: 4 };

  return (
    <div className="grid gap-14 lg:grid-cols-[0.85fr_1.3fr] lg:items-center">
      <div>
        {heading && (
          <>
            <Eyebrow>Why trust it</Eyebrow>
            <h2 className="font-display text-[42px] leading-[0.98] md:text-[60px]">The AI reads. The rules decide.</h2>
            <p className="mt-5 max-w-[46ch] text-[16px] leading-7 text-muted-foreground">A wrong rate or a missing certificate costs real money, so the model is never allowed to make one up.</p>
          </>
        )}
        <ul className={heading ? "mt-8 grid gap-5" : "grid gap-5"}>
          {[
            [Scale, "Rules are data", "Documents, flags and rates come from versioned rule files, each pointing to its source."],
            [Cpu, "The AI chooses, it doesn't invent", "It can only pick tariff codes the search found, and must say why."],
            [ShieldCheck, "Protected inference", "Text is screened for prompt injection; live calls are rate-limited per visitor."],
            [Landmark, "Honest labels", "Any rate not yet checked against the official schedule is marked illustrative."],
          ].map(([Icon, t, b]) => {
            const I = Icon as typeof Scale;
            return (
              <li key={t as string} className="flex gap-3.5">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface">
                  <I className="size-4" strokeWidth={1.6} />
                </span>
                <div>
                  <p className="text-[15px] font-medium">{t as string}</p>
                  <p className="mt-0.5 text-[14px] leading-6 text-muted-foreground">{b as string}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="relative rounded-md border border-hairline p-3 [background-image:repeating-linear-gradient(135deg,var(--hairline)_0_1px,transparent_1px_10px)] md:p-5">
        {[["left-1.5 top-1.5", "border-l border-t"], ["right-1.5 top-1.5", "border-r border-t"], ["bottom-1.5 left-1.5", "border-b border-l"], ["bottom-1.5 right-1.5", "border-b border-r"]].map(([pos, b]) => (
          <span key={pos} className={`pointer-events-none absolute size-3 border-ink/30 ${pos} ${b}`} aria-hidden />
        ))}
        <div ref={box} className="relative flex h-[360px] w-full items-center justify-between overflow-hidden rounded-[5px] border border-hairline bg-surface px-4 sm:px-6 md:h-[400px] md:px-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--hairline-strong)_1px,transparent_1px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_at_center,white,transparent_75%)]" />
        <div className="flex flex-col gap-12 md:gap-16">
          <Node ref={words} label="Your words" sub="product, market">
            <Type className={ic} strokeWidth={1.6} />
          </Node>
          <Node ref={docs} label="Your documents" sub="invoice, packing list">
            <FileText className={ic} strokeWidth={1.6} />
          </Node>
        </div>
        <div className="flex flex-col gap-12 md:gap-16">
          <Node ref={search} label="Tariff search" sub="18 lines">
            <ScanSearch className={ic} strokeWidth={1.6} />
          </Node>
          <Node ref={sources} label="Sources" sub="24 official">
            <BookOpenCheck className={ic} strokeWidth={1.6} />
          </Node>
        </div>
        <div className="flex flex-col gap-12 md:gap-16">
          <Node ref={ai} label="AI picks a code" sub="only from search" className="border-[var(--good)]/40 bg-[var(--good-soft)]">
            <Cpu className="size-5 text-[var(--good)]" strokeWidth={1.6} />
          </Node>
          <Node ref={rules} label="Rules engine" sub="20 rules">
            <Scale className={ic} strokeWidth={1.6} />
          </Node>
        </div>
        <Node ref={pack} label="Readiness pack" sub="every line cited" className="size-16 bg-foreground text-background">
          <ShieldCheck className="size-6 text-background" strokeWidth={1.6} />
        </Node>

        <AnimatedBeam {...beam} fromRef={words} toRef={search} />
        <AnimatedBeam {...beam} fromRef={docs} toRef={search} delay={0.6} />
        <AnimatedBeam {...beam} fromRef={search} toRef={ai} delay={1} />
        <AnimatedBeam {...beam} fromRef={sources} toRef={rules} delay={1.4} />
        <AnimatedBeam {...beam} fromRef={ai} toRef={rules} curvature={-20} delay={1.8} />
        <AnimatedBeam {...beam} fromRef={rules} toRef={pack} delay={2.2} />
        </div>
        <RuleLog />
      </div>
    </div>
  );
}
