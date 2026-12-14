"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Menu } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Mark } from "./Mark";
import { ThemeToggle } from "./ThemeToggle";
import { CTA, DEMO_NAV, DEV_NAV, PROOF_NAV, TRUST, type NavItem } from "./nav";

/** One dropdown per group. Hover, click, or keyboard: Enter or Space opens, arrows move, Escape closes and returns focus, leaving closes. */
function Dropdown({ label, active, width, children }: { label: string; active: boolean; width: number; children: ReactNode }) {
  const path = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const setOpen = (v: boolean | ((o: boolean) => boolean)) => setOpenAt((cur) => ((typeof v === "function" ? v(cur === path) : v) ? path : null));
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpenAt(null); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);
  const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); (ref.current?.querySelector("button") as HTMLElement | null)?.focus(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); requestAnimationFrame(() => items()[0]?.focus()); return; }
      const list = items(); if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      list[(i + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
    }
  };
  return (
    <div ref={ref} className="relative" onMouseEnter={() => { clearTimeout(timer.current); setOpen(true); }} onMouseLeave={() => { timer.current = setTimeout(() => setOpen(false), 140); }} onKeyDown={key}
      onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button type="button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}
        className={cn("group relative inline-flex h-10 items-center gap-1 rounded-[3px] px-3 text-[14.5px] transition-colors duration-150 hover:bg-surface-2 hover:text-ink", active || open ? "text-ink" : "")}>
        {label}
        <ChevronDown className={cn("size-3.5 transition-transform duration-200", open && "rotate-180")} strokeWidth={1.75} aria-hidden />
        {active && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-ink" aria-hidden />}
      </button>
      {open && (
        <div role="menu" aria-label={label} style={{ width }} className="fade-up absolute left-0 top-[calc(100%+10px)] z-50 rounded-[10px] border border-hairline-strong bg-surface p-1.5 shadow-[0_12px_32px_rgb(9_9_11/0.10)]">
          {children}
        </div>
      )}
    </div>
  );
}

const itemCls = "flex items-start gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none";
function Menu1({ items }: { items: NavItem[] }) {
  return (
    <>
      {items.map((p) => (
        <Link key={p.href} href={p.href} role="menuitem" className={itemCls}>
          <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-[4px] border border-hairline-strong bg-surface-2"><p.icon className="size-4" strokeWidth={1.75} aria-hidden /></span>
          <span><span className="block text-[14px] text-ink">{p.label}</span><span className="block text-[12.5px] leading-5 text-muted-foreground">{p.hint}</span></span>
        </Link>
      ))}
    </>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const at = (h: string) => path === h || path.startsWith(`${h}/`);

  return (
    <header className={cn("sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300", scrolled ? "border-b border-hairline bg-bg/85 backdrop-blur-xl" : "border-b border-transparent")}>
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em]" aria-label="NiryatIQ home">
          <Mark className="size-[22px]" />
          NiryatIQ
        </Link>
        <nav className="hidden items-center gap-0.5 text-[14.5px] text-muted-ink lg:flex" aria-label="Main">
          <Dropdown label="Demo" active={at("/app")} width={380}><Menu1 items={DEMO_NAV} /></Dropdown>
          <Dropdown label="Proof" active={at("/proof")} width={340}><Menu1 items={PROOF_NAV} /></Dropdown>
          <Dropdown label="Developers" active={at("/docs")} width={340}><Menu1 items={DEV_NAV} /></Dropdown>
          <Link href={TRUST.href} aria-current={at(TRUST.href) ? "page" : undefined} className={cn("relative inline-flex h-10 items-center rounded-[3px] px-3 transition-colors hover:bg-surface-2 hover:text-ink", at(TRUST.href) && "text-ink")}>
            {TRUST.label}
            {at(TRUST.href) && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-ink" aria-hidden />}
          </Link>
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle className="size-11 border-transparent md:size-9" />
          <Link href={CTA.href} data-testid="header-cta" className="hidden h-10 items-center gap-1.5 whitespace-nowrap rounded-[3px] bg-brand px-4 text-[14px] font-medium text-brand-ink transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98] md:inline-flex">
            {CTA.label} <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
          </Link>
          <Sheet>
            <SheetTrigger className="inline-flex size-11 items-center justify-center rounded-[3px] text-ink hover:bg-surface-2 lg:hidden" aria-label="Open menu" data-testid="site-menu"><Menu className="size-5" strokeWidth={1.75} /></SheetTrigger>
            <SheetContent side="right" showCloseButton className="w-[88vw] max-w-[360px] gap-0 border-l border-hairline bg-background p-0 text-foreground">
              <SheetHeader className="border-b border-hairline px-5 py-4"><SheetTitle className="flex items-center gap-2 text-[16px] font-medium text-foreground"><Mark className="size-5" /> NiryatIQ</SheetTitle></SheetHeader>
              <nav className="flex-1 overflow-y-auto px-2 pb-6" aria-label="Mobile">
                <SheetClose nativeButton={false} render={<Link href={CTA.href} />} className="mx-1 mt-3 flex min-h-12 items-center justify-between rounded-[3px] bg-brand px-4 text-[16px] font-medium text-brand-ink"><span>{CTA.label}</span><ArrowRight className="size-4" aria-hidden /></SheetClose>
                {([["Demo", DEMO_NAV], ["Proof", PROOF_NAV], ["Developers", DEV_NAV]] as const).map(([group, items]) => (
                  <div key={group}>
                    <p className="mt-5 px-3 font-mono text-[12px] text-muted-foreground">{group}</p>
                    {items.map((p) => <SheetClose key={p.href} nativeButton={false} render={<Link href={p.href} />} className="flex min-h-12 items-center justify-between border-b border-hairline px-3 text-[16px] hover:bg-surface-2">{p.label}<ArrowRight className="size-4 text-muted-foreground" aria-hidden /></SheetClose>)}
                  </div>
                ))}
                <SheetClose nativeButton={false} render={<Link href={TRUST.href} />} className="mt-5 flex min-h-12 items-center justify-between border-b border-hairline px-3 text-[16px] hover:bg-surface-2">{TRUST.label}<ArrowRight className="size-4 text-muted-foreground" aria-hidden /></SheetClose>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
