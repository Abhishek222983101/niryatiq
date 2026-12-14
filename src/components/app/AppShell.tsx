"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Compass, Lock, LockOpen, Menu } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { Mark } from "@/components/site/Mark";
import { cn } from "@/lib/utils";
import { nq, isCanned } from "@/lib/ui/api";
import { useLive } from "@/lib/ui/live";
import { useShell } from "./providers";
import { TourBar } from "@/components/guide/TourBar";
import { PageGuide } from "@/components/guide/PageGuide";

/** Top-level screens. `id` keeps the test ids stable when the label changes. */
/** Top-level screens, in the order a demo walks them (the number is that order). */
const NAV = [
  { href: "/app", label: "Shipments", id: "register", exact: true },
  { href: "/app/inbox", label: "Inbox", id: "inbox" },
  { href: "/app/s/SHP-118", label: "Live desk", id: "desk", prefix: "/app/s/" },
  { href: "/app/ask", label: "Ask", id: "ask" },
  { href: "/app/radar", label: "Deadlines", id: "radar" },
  { href: "/app/masters", label: "Masters", id: "masters" },
] as const;

const isOn = (path: string, n: (typeof NAV)[number]) => ("exact" in n && n.exact ? path === n.href : "prefix" in n ? path.startsWith(n.prefix) : path === n.href || path.startsWith(`${n.href}/`));

/** Links with their active state. The path is dynamic on [ref] routes, so the hook sits behind a Suspense boundary with a path-less fallback. */
function NavLinksView({ path, unfiledN, variant }: { path: string; unfiledN: number; variant: "bar" | "sheet" }) {
  if (variant === "bar") return (
    <>
      {NAV.map((n, i) => {
        const on = isOn(path, n);
        return (
          <Link key={n.href} href={n.href} data-testid={`module-${n.id}`} aria-current={on ? "page" : undefined}
            className={cn("relative inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 transition-colors", on ? "bg-ink text-bg" : "hover:bg-surface-2 hover:text-ink")}>
            <span className={cn("font-mono text-[11px]", on ? "text-bg/60" : "text-muted-foreground")}>{i + 1}</span>
            {n.label}
            {n.id === "inbox" && unfiledN > 0 && <span data-testid="inbox-unfiled" className={cn("tabular inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10.5px] font-medium", on ? "bg-bg text-ink" : "bg-brand text-brand-ink")}>{unfiledN}</span>}
          </Link>
        );
      })}
    </>
  );
  return (
    <>
      {NAV.map((n) => (
        <SheetClose key={n.href} nativeButton={false} render={<Link href={n.href} />} className={cn("flex min-h-12 items-center justify-between border-b border-hairline px-3 text-[17px] hover:bg-surface-2", isOn(path, n) && "text-ink font-medium")}>
          {n.label}{n.id === "inbox" && unfiledN > 0 && <span className="tabular rounded-full bg-ink px-2 text-[12px] text-bg">{unfiledN}</span>}
        </SheetClose>
      ))}
    </>
  );
}
function NavLinks({ unfiledN, variant }: { unfiledN: number; variant: "bar" | "sheet" }) {
  const path = usePathname();
  return <NavLinksView path={path} unfiledN={unfiledN} variant={variant} />;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { session, requireOwner } = useShell();
  const unfiled = useLive("unfiled", () => nq.documents.list({ unfiled: true }), 10000);
  const unfiledN = unfiled.data?.length ?? 0;
  const offset = session?.demo.clockOffsetMin ?? 0;
  const router = useRouter();
  // `/` jumps to Ask from anywhere that is not a text field (WORKFLOWS §6)
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(e.target as HTMLElement).closest("input, textarea, select, [contenteditable], [role=dialog]") && !location.pathname.startsWith("/app/ask")) { e.preventDefault(); router.push("/app/ask"); } };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [router]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-hairline bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 md:px-8">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/" className="flex shrink-0 items-center gap-2 text-[16px] font-semibold tracking-[-0.02em]" aria-label="NiryatIQ home" title="Back to the landing page">
              <Mark className="size-[22px] text-ink" />
              NiryatIQ
            </Link>
            <nav aria-label="Main" className="ml-2 hidden items-center gap-1 rounded-full border border-hairline bg-surface p-1 text-[14px] text-muted-ink lg:flex">
              <Suspense fallback={<NavLinksView path="" unfiledN={unfiledN} variant="bar" />}><NavLinks unfiledN={unfiledN} variant="bar" /></Suspense>
            </nav>
          </div>
          <div className="flex items-center gap-1.5">
            {isCanned && <span data-testid="canned-badge" title="This dev server runs on in-memory sample data (NEXT_PUBLIC_NQ_SOURCE=canned). Ask, uploads and checks are scripted here; the real app is the deployed site." className="rounded-[4px] border border-risk/40 bg-risk-soft px-2 py-0.5 font-mono text-[11px] text-risk">sample data · not the real API</span>}
            {offset !== 0 && <span data-testid="demo-clock" title="Deadlines are shown against a shifted demo clock" className="hidden rounded-[4px] border border-warn/40 bg-warn-soft px-2 py-0.5 font-mono text-[11.5px] text-warn sm:inline">demo clock {offset > 0 ? "+" : "−"}{Math.abs(Math.round(offset / 60))} h</span>}
            <button type="button" onClick={() => void requireOwner()} data-testid="owner-lock" aria-label={session?.owner ? "Owner actions are on" : "Turn on owner actions"} title={session?.owner ? "Owner actions are on" : "Turn on owner actions with the demo passcode"}
              className="inline-flex size-11 items-center justify-center rounded-[3px] text-muted-ink hover:bg-surface-2 hover:text-ink md:size-9">
              {session?.owner ? <LockOpen className="size-4 text-good" strokeWidth={1.75} aria-hidden /> : <Lock className="size-4" strokeWidth={1.75} aria-hidden />}
            </button>
            <ThemeToggle className="size-11 border-transparent md:size-9" />
            <Link href="/app?tour=1" data-testid="tour-start" className="hidden h-9 items-center gap-1.5 rounded-[3px] px-2.5 text-[13px] text-muted-ink hover:bg-surface-2 hover:text-ink md:inline-flex">
              <Compass className="size-4" strokeWidth={1.75} aria-hidden /> Tour
            </Link>
            <Sheet>
              <SheetTrigger className="inline-flex size-11 items-center justify-center rounded-[3px] text-ink hover:bg-surface-2 lg:hidden" aria-label="Open menu" data-testid="menu-open"><Menu className="size-5" strokeWidth={1.75} /></SheetTrigger>
              <SheetContent side="right" showCloseButton className="w-[86vw] max-w-[340px] gap-0 border-l border-hairline bg-background p-0 text-foreground">
                <SheetHeader className="border-b border-hairline px-5 py-4"><SheetTitle className="flex items-center gap-2 text-[16px] font-medium"><Mark className="size-5" /> NiryatIQ</SheetTitle></SheetHeader>
                <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Mobile">
                  <Suspense fallback={<NavLinksView path="" unfiledN={unfiledN} variant="sheet" />}><NavLinks unfiledN={unfiledN} variant="sheet" /></Suspense>
                  <SheetClose nativeButton={false} render={<Link href="/app?tour=1" />} className="mt-4 flex min-h-12 items-center gap-2 px-3 text-[15px] text-muted-ink"><Compass className="size-4" aria-hidden /> Take the tour</SheetClose>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      <main id="main" className="min-w-0 flex-1">{children}</main>
      <Suspense fallback={null}><TourBar /></Suspense>
      <Suspense fallback={null}><PageGuide /></Suspense>
    </>
  );
}


