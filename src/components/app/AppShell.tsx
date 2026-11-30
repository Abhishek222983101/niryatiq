"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookOpenCheck, ChevronsUpDown, FileScan, LayoutList, Menu, MessagesSquare, PanelLeftClose, PanelLeftOpen, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Mark } from "@/components/site/Mark";
import { ThemeToggle } from "@/components/site/ThemeToggle";

type Item = { href: string; label: string; icon: typeof Plus; soon?: boolean; match?: (p: string) => boolean };

const GROUPS: { label?: string; items: Item[] }[] = [
  {
    items: [
      { href: "/start", label: "New shipment", icon: Plus },
      { href: "/shipments", label: "My shipments", icon: LayoutList, match: (p) => p.startsWith("/shipments") || p.startsWith("/ship/") },
    ],
  },
  {
    label: "Tools",
    items: [
      { href: "/documents", label: "Document check", icon: FileScan },
      { href: "/ask", label: "Ask the rules", icon: MessagesSquare },
    ],
  },
  {
    label: "Reference",
    items: [{ href: "/sources", label: "Sources", icon: BookOpenCheck }],
  },
];

const TITLES: [RegExp, string][] = [
  [/^\/start/, "New shipment"],
  [/^\/shipments/, "My shipments"],
  [/^\/ship\//, "Readiness pack"],
  [/^\/documents/, "Document check"],
  [/^\/ask/, "Ask the rules"],
  [/^\/sources/, "Sources"],
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const title = TITLES.find(([re]) => re.test(path))?.[1] ?? "NiryatIQ";

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-hairline bg-surface transition-[width] duration-200 md:flex",
          collapsed ? "w-[64px]" : "w-[248px]",
        )}
        aria-label="App"
      >
        <SidebarBody collapsed={collapsed} path={path} />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button className="fade-in absolute inset-0 bg-black/30 backdrop-blur-[2px]" aria-label="Close menu" onClick={() => setOpen(false)} />
          <aside className="drawer-in relative flex h-full w-[84vw] max-w-[300px] flex-col border-r border-hairline bg-surface" aria-label="App">
            <button className="absolute right-3 top-3.5 inline-flex size-8 items-center justify-center rounded-md hover:bg-muted" onClick={() => setOpen(false)} aria-label="Close menu">
              <X className="size-4" />
            </button>
            <SidebarBody collapsed={false} path={path} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-hairline bg-background/85 px-3 backdrop-blur-md md:px-5">
          <button className="inline-flex size-9 items-center justify-center rounded-md hover:bg-muted md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="size-[18px]" />
          </button>
          <button
            className="hidden size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" strokeWidth={1.6} /> : <PanelLeftClose className="size-[18px]" strokeWidth={1.6} />}
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-[14px]">
            <Link href="/" className="hidden text-muted-foreground hover:text-foreground sm:inline">
              NiryatIQ
            </Link>
            <span className="hidden text-muted-foreground sm:inline">/</span>
            <span className="truncate font-medium">{title}</span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle className="size-8" />
            <span className="hidden items-center gap-2 rounded-md border border-hairline px-2.5 py-1 font-mono text-[12px] text-muted-foreground sm:inline-flex">
              <span className="size-1.5 rounded-full bg-[var(--good)]" /> Rules as of 30 Nov 2026
            </span>
            {!path.startsWith("/start") && (
              <Link href="/start" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground hover:bg-primary/90">
                <Plus className="size-3.5" strokeWidth={2} /> <span className="whitespace-nowrap"><span className="hidden sm:inline">New shipment</span><span className="sm:hidden">New</span></span>
              </Link>
            )}
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}

function SidebarBody({ collapsed, path, onNavigate }: { collapsed: boolean; path: string; onNavigate?: () => void }) {
  return (
    <>
      <div className={cn("flex h-14 items-center border-b border-hairline", collapsed ? "justify-center" : "px-3")}>
        <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-md p-1.5 hover:bg-muted" onClick={onNavigate}>
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Mark className="size-4" />
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[14px] font-semibold">NiryatIQ</span>
                <span className="block truncate text-[12px] text-muted-foreground">Sri Murugan Knits</span>
              </span>
              <ChevronsUpDown className="ml-auto size-3.5 text-muted-foreground" />
            </>
          )}
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Sections">
        {GROUPS.map((g, gi) => (
          <div key={gi} className={gi > 0 ? "mt-5" : ""}>
            {g.label && !collapsed && <p className="px-2.5 pb-1.5 text-[12px] font-medium text-muted-foreground">{g.label}</p>}
            <ul className="grid gap-0.5">
              {g.items.map((it) => {
                const active = it.match ? it.match(path) : path.startsWith(it.href) && it.href !== "#";
                const Icon = it.icon;
                const cls = cn(
                  "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[14px] transition-colors",
                  collapsed && "justify-center px-0",
                  active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                  it.soon && "cursor-default hover:bg-transparent hover:text-muted-foreground",
                );
                const body = (
                  <>
                    <Icon className="size-[17px] shrink-0" strokeWidth={1.6} />
                    {!collapsed && <span className="truncate">{it.label}</span>}
                    {!collapsed && it.soon && <span className="ml-auto rounded-full border border-hairline px-1.5 py-px text-[11px] text-muted-foreground">Next</span>}
                  </>
                );
                return (
                  <li key={it.label}>
                    {it.soon ? (
                      <span className={cls} aria-disabled="true" title={`${it.label} is being built`}>
                        {body}
                      </span>
                    ) : (
                      <Link href={it.href} className={cls} aria-current={active ? "page" : undefined} title={collapsed ? it.label : undefined} onClick={onNavigate}>
                        {body}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="m-2 rounded-lg border border-hairline bg-background p-3">
          <p className="text-[13px] font-medium">Coverage</p>
          <p className="mt-0.5 text-[12px] leading-5 text-muted-foreground">Apparel (Ch. 61, 62) and steel fasteners (7318). UK, EU, UAE, Australia, US.</p>
          <div className="mt-2 h-1.5 rounded-full bg-muted">
            <div className="h-full w-[18%] rounded-full bg-primary" />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">18 tariff lines · 20 rules</p>
        </div>
      )}
      <div className={cn("flex items-center gap-2.5 border-t border-hairline p-3", collapsed && "justify-center")}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-[12px] font-semibold">RS</span>
        {!collapsed && (
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[13px] font-medium">Ramesh S.</span>
            <span className="block truncate text-[12px] text-muted-foreground">Demo exporter · MSME</span>
          </span>
        )}
      </div>
    </>
  );
}
