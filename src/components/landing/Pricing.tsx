"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./Frame";

const PLANS = [
  {
    name: "Starter",
    who: "First-time exporters",
    m: 0,
    y: 0,
    cta: "Check a shipment",
    href: "/start",
    items: ["3 readiness packs a month", "Tariff code with reasons", "Documents, flags and incentives", "Every line cited"],
  },
  {
    name: "Pro",
    who: "Exporters shipping every month",
    m: 1499,
    y: 1249,
    cta: "Start with Pro",
    href: "/start",
    featured: true,
    items: ["Unlimited packs", "Invoice and packing-list check", "Ask-the-rules assistant", "Alerts when a rule you use changes", "Pack export for your forwarder"],
  },
  {
    name: "Broker & API",
    who: "Customs brokers, forwarders, ERPs",
    m: null,
    y: null,
    cta: "Talk to us",
    href: "/sources",
    items: ["Seats for your team", "Client workspaces", "Readiness Pack API", "Hand-off into forwarder ERPs"],
  },
];

export function Pricing({ heading = true }: { heading?: boolean }) {
  const [yearly, setYearly] = useState(true);
  return (
    <div>
      <div className={cn("flex flex-col items-start justify-between gap-6 md:flex-row md:items-end", !heading && "md:justify-end")}>
        {heading && (
          <div>
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="font-display max-w-[18ch] text-[36px] leading-[1.05] md:text-[48px]">Free for your first shipments.</h2>
            <p className="mt-4 max-w-[48ch] text-[16px] leading-7 text-muted-foreground">Proposed plans for launch. Prices in rupees, before GST.</p>
          </div>
        )}
        <div className="inline-flex rounded-lg border border-hairline bg-surface p-1 text-[13px]" role="radiogroup" aria-label="Billing period">
          {[
            ["Monthly", false],
            ["Yearly · save 17%", true],
          ].map(([l, v]) => (
            <button
              key={l as string}
              role="radio"
              aria-checked={yearly === v}
              onClick={() => setYearly(v as boolean)}
              className={cn("rounded-md px-3 py-1.5 transition-colors", yearly === v ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {l as string}
            </button>
          ))}
        </div>
      </div>
      <div className={cn("grid gap-4 md:grid-cols-3", heading ? "mt-12" : "mt-6")}>
        {PLANS.map((p) => {
          const price = yearly ? p.y : p.m;
          return (
            <div
              key={p.name}
              className={cn(
                "relative flex flex-col rounded-2xl border p-6",
                p.featured ? "border-foreground/80 bg-surface shadow-[0_24px_48px_-28px_rgb(0_0_0/0.35)]" : "border-hairline bg-surface",
              )}
            >
              {p.featured && <span className="absolute -top-3 left-6 rounded-full bg-foreground px-2.5 py-0.5 text-[12px] text-background">Most exporters</span>}
              <p className="text-[16px] font-medium">{p.name}</p>
              <p className="text-[13px] text-muted-foreground">{p.who}</p>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span className="font-mono text-[40px] font-medium leading-none tracking-[-0.03em] tabular">{price === null ? "Custom" : price === 0 ? "₹0" : `₹${price.toLocaleString("en-IN")}`}</span>
                {price !== null && price > 0 && <span className="text-[13px] text-muted-foreground">/ month</span>}
              </p>
              <Link
                href={p.href}
                className={cn(
                  "mt-6 inline-flex h-10 items-center justify-center rounded-lg text-[14px] font-medium transition-colors",
                  p.featured ? "bg-foreground text-background hover:opacity-90" : "border border-hairline-strong hover:bg-muted",
                )}
              >
                {p.cta}
              </Link>
              <ul className="mt-6 grid gap-2.5 border-t border-hairline pt-5 text-[14px]">
                {p.items.map((i) => (
                  <li key={i} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-[var(--good)]" strokeWidth={2} />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
