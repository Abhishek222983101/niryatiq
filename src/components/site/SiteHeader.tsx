"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Menu } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Mark } from "./Mark";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/product", label: "Product" },
  { href: "/trust", label: "Trust" },
  { href: "/pricing", label: "Pricing" },
  { href: "/sources", label: "Sources" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300",
        scrolled ? "border-b border-hairline bg-bg/75 backdrop-blur-xl" : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-5 md:px-8">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em]">
          <Mark className="size-[22px] text-brand" />
          NiryatIQ
        </Link>
        <nav className="hidden items-center gap-8 text-[14px] text-muted-ink md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={path === l.href ? "page" : undefined}
              className={cn("transition-colors duration-150 hover:text-ink", path === l.href && "text-ink")}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {(
            <Link
              href="/start"
              className="hidden h-10 items-center gap-1.5 rounded-[3px] bg-brand px-4 text-[14px] font-medium text-brand-ink transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98] sm:inline-flex"
            >
              Check a shipment <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
            </Link>
          )}
          <Sheet>
            <SheetTrigger className="inline-flex size-10 items-center justify-center rounded-[3px] text-ink hover:bg-surface-2 md:hidden" aria-label="Open menu">
              <Menu className="size-5" strokeWidth={1.75} />
            </SheetTrigger>
            <SheetContent side="left" showCloseButton className="w-[84vw] max-w-[340px] gap-0 border-r border-hairline bg-background p-0 text-foreground">
              <SheetHeader className="flex-row items-center gap-2 border-b border-hairline px-5 py-4">
                <SheetTitle className="flex items-center gap-2 text-[17px] font-medium text-foreground">
                  <Mark className="size-5" /> NiryatIQ
                </SheetTitle>
              </SheetHeader>
              <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Mobile">
                <ul>
                  {LINKS.map((l) => (
                    <li key={l.href}>
                      <SheetClose render={<Link href={l.href} />} className="flex items-center justify-between border-b border-hairline px-3 py-4 text-[18px] transition-colors hover:bg-surface-2">
                        {l.label}
                        <ArrowRight className="size-4 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                      </SheetClose>
                    </li>
                  ))}
                </ul>
              </nav>
              <div className="border-t border-hairline p-4">
                <SheetClose render={<Link href="/start" />} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[3px] bg-brand text-[15px] font-medium text-brand-ink">
                  Check a shipment <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
                </SheetClose>
                <p className="mt-3 text-center text-[12px] text-muted-foreground">Rules as of 30 Nov 2026 · every line cites its source</p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
