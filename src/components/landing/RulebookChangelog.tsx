"use client";

import { motion, useReducedMotion } from "motion/react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Eyebrow } from "./Frame";

const EASE = [0.22, 1, 0.36, 1] as const;

const CHANGES = [
  { date: "30 Sep 2026", tag: "Extended", tone: "good", title: "RoDTEP extended to 31 Dec 2026", body: "Rates and value caps unchanged. The scheme now runs on three-to-six-month extensions.", ref: "Notif. 41/2026-27" },
  { date: "15 Jul 2026", tag: "In force", tone: "good", title: "India–UK CETA in force", body: "UK duty removed on 99% of Indian goods, if the shipment carries valid proof of origin.", ref: "CETA" },
  { date: "23 Feb 2026", tag: "Cut", tone: "warn", title: "RoDTEP capped at 50%", body: "Every rate outside HS Chapters 1–24 halved overnight.", ref: "Notif. 60/2025-26" },
  { date: "1 Jan 2026", tag: "New cost", tone: "risk", title: "EU carbon border tax goes live", body: "EU buyers of steel and aluminium pay for embedded emissions and ask suppliers for the data.", ref: "Reg. (EU) 2023/956" },
] as const;

const TONE = {
  good: "border-[var(--good)]/30 bg-[var(--good-soft)] text-[var(--good)]",
  warn: "border-[var(--warn)]/30 bg-[var(--warn-soft)] text-[var(--warn)]",
  risk: "border-[var(--risk)]/30 bg-[var(--risk-soft)] text-[var(--risk)]",
};

export function RulebookChangelog() {
  const reduce = useReducedMotion();
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      <div>
        <Eyebrow>Why now</Eyebrow>
        <h2 className="font-display text-[42px] leading-[0.98] text-balance md:text-[60px]">The export rulebook changed four times this year.</h2>
        <p className="mt-5 max-w-[46ch] text-[16px] leading-7 text-muted-foreground">
          Half of India&apos;s goods exports come from small firms. Most of them hear about a change from their broker, after the shipment has left.
        </p>
        <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[5px] border border-hairline bg-hairline">
          {[
            { v: 824.9, d: 1, pre: "US$ ", suf: " bn", l: "India's exports, FY 2024-25", s: "Ministry of Commerce" },
            { v: 48.5, d: 1, pre: "", suf: "%", l: "of goods exports are by MSMEs", s: "KNN India, FY25" },
          ].map((x) => (
            <div key={x.l} className="bg-surface p-5">
              <p className="whitespace-nowrap font-mono text-[24px] font-medium tracking-[-0.02em] tabular md:text-[28px]">
                {x.pre}
                <NumberTicker value={x.v} decimalPlaces={x.d} className="text-foreground" />
                {x.suf}
              </p>
              <p className="mt-1 text-[14px] leading-5">{x.l}</p>
              <p className="mt-2 font-mono text-[11px] text-muted-foreground">{x.s}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-md border border-hairline bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
          <p className="text-[14px] font-medium">Rulebook changelog</p>
          <p className="font-mono text-[12px] text-muted-foreground">4 changes · 2026</p>
        </div>
        <ol className="relative px-5 py-2">
          <span className="absolute bottom-6 left-[29px] top-6 w-px bg-hairline-strong" aria-hidden />
          {CHANGES.map((c, i) => (
            <motion.li
              key={c.title}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.45, delay: i * 0.12, ease: EASE }}
              className="relative grid grid-cols-[20px_1fr] gap-4 py-4"
            >
              <span className="relative z-10 mt-1.5 flex size-[11px] items-center justify-center rounded-full border border-hairline-strong bg-surface">
                <span className={`size-[5px] rounded-full ${c.tone === "good" ? "bg-[var(--good)]" : c.tone === "warn" ? "bg-[var(--warn)]" : "bg-[var(--risk)]"}`} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12px] text-muted-foreground">{c.date}</span>
                  <span className={`rounded-md border px-1.5 py-px text-[11px] font-medium ${TONE[c.tone]}`}>{c.tag}</span>
                </div>
                <p className="mt-1.5 text-[16px] font-medium">{c.title}</p>
                <p className="mt-0.5 text-[14px] leading-6 text-muted-foreground">{c.body}</p>
                <p className="mt-2 inline-flex rounded-md border border-hairline px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{c.ref}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </div>
  );
}
