"use client";
/* eslint-disable react-hooks/set-state-in-effect -- reduced-motion shortcuts set final state once */

/* Adapted from 21st.dev "Bento Features" (sarmaasis): live mini-UIs per tile, rewritten for export compliance. */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";

function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

function Count({ to, seen }: { to: number; seen: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(to);
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 1400);
      setN(Math.round(to * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, to]);
  return <>{n.toLocaleString("en-IN")}</>;
}

const DOCS = [
  ["Shipping bill", "ICEGATE"],
  ["RCMC from AEPC", "FTP 2.62"],
  ["Proof of origin, CETA", "CETA"],
  ["Fibre-content labels", "SI 2012/1102"],
];

export function WhatYouGet() {
  const [packRef, packSeen] = useInView<HTMLDivElement>();
  const [moneyRef, moneySeen] = useInView<HTMLDivElement>();
  const [schemes, setSchemes] = useState([true, false, true]);
  const [typed, setTyped] = useState(0);
  const query = "cotton knitted t-shirts";

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setTyped(query.length + 20);
    const t = setInterval(() => setTyped((n) => (n >= query.length + 22 ? 0 : n + 1)), 110);
    return () => clearInterval(t);
  }, []);

  const tile = "group relative overflow-hidden rounded-2xl border border-hairline bg-surface p-6 transition-[border-color] duration-300 hover:border-hairline-strong";
  const label = (title: string, text: string) => (
    <div className="relative mt-6">
      <h3 className="text-[16px] font-medium tracking-[-0.01em]">{title}</h3>
      <p className="mt-1 text-[14px] leading-6 text-muted-foreground">{text}</p>
    </div>
  );

  return (
    <div>
      <Eyebrow>What you get</Eyebrow>
      <h2 className="font-display max-w-[20ch] text-[36px] leading-[1.05] text-balance md:text-[48px]">What a portal won&apos;t tell you about your shipment.</h2>
      <div className="mt-12 grid auto-rows-[minmax(15rem,auto)] gap-4 md:grid-cols-3">
        {/* 1 · the pack */}
        <div ref={packRef} className={cn(tile, "flex flex-col justify-between md:col-span-2")}>
          <div className="paper rounded-xl border border-hairline bg-surface p-3">
            {DOCS.map(([t, src], i) => (
              <div
                key={t}
                className="flex items-center justify-between gap-3 border-b border-hairline px-1.5 py-2.5 last:border-b-0"
                style={{ opacity: packSeen ? 1 : 0, transform: packSeen ? "none" : "translateY(6px)", transition: `all .45s cubic-bezier(.22,1,.36,1) ${i * 0.14}s` }}
              >
                <span className="flex items-center gap-2.5 text-[14px]">
                  <span className="size-4 rounded-[4px] border border-hairline-strong" />
                  {t}
                </span>
                <span className="flex items-center gap-2">
                  <span className="rounded-md border border-hairline px-1.5 py-px font-mono text-[11px] text-muted-foreground">{src}</span>
                  <span
                    className="rounded-[3px] border-[1.5px] border-[var(--stamp)] px-1.5 py-px font-mono text-[10px] font-semibold tracking-[0.06em] text-[var(--stamp)]"
                    style={{ transform: packSeen ? "rotate(-4deg) scale(1)" : "rotate(-12deg) scale(1.3)", opacity: packSeen ? 1 : 0, transition: `all .25s cubic-bezier(.22,1,.36,1) ${0.2 + i * 0.14}s` }}
                  >
                    REQUIRED
                  </span>
                </span>
              </div>
            ))}
          </div>
          {label("The documents for this product and this market", "Core papers, what your product triggers, and what the buyer's customs will ask for, each with who issues it.")}
        </div>

        {/* 2 · schemes that can't be combined */}
        <div className={cn(tile, "flex flex-col justify-between")}>
          <div className="space-y-2.5">
            {["RoSCTL", "RoDTEP", "Duty drawback"].map((n, i) => {
              const blocked = n === "RoDTEP" && schemes[0];
              return (
                <button
                  key={n}
                  type="button"
                  role="switch"
                  aria-checked={schemes[i] && !blocked}
                  onClick={() => setSchemes((s) => s.map((v, j) => (j === i ? !v : v)))}
                  className="flex w-full items-center justify-between rounded-xl border border-hairline bg-background px-3 py-2.5 text-[14px] transition-colors hover:bg-muted"
                >
                  <span className="flex items-center gap-2">
                    {n}
                    {blocked && <span className="text-[11px] text-muted-foreground">excluded by RoSCTL</span>}
                  </span>
                  <span className={cn("relative h-5 w-9 rounded-full transition-colors duration-200", schemes[i] && !blocked ? "bg-foreground" : "bg-muted-foreground/30")}>
                    <span className={cn("absolute top-0.5 size-4 rounded-full bg-background transition-[left] duration-200", schemes[i] && !blocked ? "left-[1.1rem]" : "left-0.5")} />
                  </span>
                </button>
              );
            })}
          </div>
          {label("Schemes that can't be stacked", "Claim RoSCTL and RoDTEP drops out. We resolve the conflicts so you don't.")}
        </div>

        {/* 3 · money */}
        <div ref={moneyRef} className={cn(tile, "flex flex-col justify-between")}>
          <div>
            <p className="font-mono text-[44px] font-medium leading-none tracking-[-0.03em] text-[var(--good)] tabular">
              ₹<Count to={97800} seen={moneySeen} />
            </p>
            <p className="mt-3 font-mono text-[12px] text-muted-foreground">6.05% RoSCTL + 2.1% drawback on ₹12,00,000 FOB</p>
          </div>
          {label("Money on the table", "Estimated incentives with the formula shown. Unverified rates are labelled.")}
        </div>

        {/* 4 · classification typing */}
        <div className={cn(tile, "flex flex-col justify-between")}>
          <div className="rounded-xl border border-hairline bg-background p-3 font-mono text-[12px] leading-6">
            <p className="text-muted-foreground">› describe</p>
            <p>
              {query.slice(0, Math.min(typed, query.length))}
              {typed < query.length && <span className="ml-px inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-foreground motion-reduce:animate-none" />}
            </p>
            <p className={cn("transition-opacity duration-300", typed > query.length + 3 ? "opacity-100" : "opacity-0")}>
              <span className="text-[var(--good)]">✓</span> 6109.10.00 <span className="text-muted-foreground">· 98% sure</span>
            </p>
          </div>
          {label("A tariff code you can defend", "Picked from real tariff lines, with reasons you can show your broker.")}
        </div>

        {/* 5 · CBAM + CETA */}
        <div className={cn(tile, "flex flex-col justify-between")}>
          <div className="grid gap-2.5">
            <div className="rounded-xl border border-[var(--risk)]/25 bg-[var(--risk-soft)] px-3 py-2.5">
              <p className="text-[13px] font-medium text-[var(--risk)]">EU carbon border tax applies</p>
              <p className="text-[12px] text-muted-foreground">Steel bolts → Germany · send emissions data</p>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-background px-3 py-2.5 font-mono text-[13px]">
              <span className="text-muted-foreground">UK duty</span>
              <span>
                <span className="text-muted-foreground line-through">12%</span> <span className="text-[var(--good)]">0%</span>
              </span>
            </div>
          </div>
          {label("Risks and deals, before they cost you", "Carbon tax and licences flagged at the top; trade-deal duty your buyer saves.")}
        </div>
      </div>
    </div>
  );
}
