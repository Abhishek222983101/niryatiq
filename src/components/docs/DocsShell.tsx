"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Menu, Search } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type NavDoc = { slug: string; href: string; title: string; group: string };
export type SearchEntry = { slug: string; href: string; title: string; group: string; headings: string[]; text: string };

function Nav({ docs, groups, onNav }: { docs: NavDoc[]; groups: string[]; onNav?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Documentation" className="grid gap-6 text-[14px]">
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-1.5 px-2 font-mono text-[11.5px] text-muted-foreground">{g}</p>
          <ul>
            {docs.filter((d) => d.group === g).map((d) => {
              const on = path === d.href || (d.href === "/docs" && path === "/docs/overview");
              return (
                <li key={d.slug}>
                  <Link href={d.href} onClick={onNav} aria-current={on ? "page" : undefined}
                    className={cn("flex min-h-9 items-center border-l px-3 py-1.5 transition-colors", on ? "border-signal bg-brand-soft font-medium text-ink" : "border-hairline-strong text-muted-ink hover:border-ink/40 hover:text-ink")}>
                    {d.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SearchBox({ index, onPick, autoFocus }: { index: SearchEntry[]; onPick?: () => void; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  const res = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return index.map((e) => {
      let s = 0; const hay = e.text.toLowerCase();
      for (const t of terms) { if (e.title.toLowerCase().includes(t)) s += 10; if (e.headings.some((h) => h.toLowerCase().includes(t))) s += 5; const at = hay.indexOf(t); if (at >= 0) s += 2; else s -= 100; }
      const t0 = hay.indexOf(terms[0]);
      return { e, s, snip: t0 >= 0 ? "…" + e.text.slice(Math.max(0, t0 - 40), t0 + 90) + "…" : e.text.slice(0, 110) };
    }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 6);
  }, [q, index]);
  return (
    <div className="relative">
      <label className="relative block">
        <span className="sr-only">Search the docs</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the docs" type="search"
          className="h-11 w-full rounded-[4px] border border-hairline-strong bg-surface pl-9 pr-3 text-[14px] outline-none placeholder:text-muted-foreground focus:border-signal" />
      </label>
      {q && (
        <ul role="listbox" className="fade-up absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-[60vh] overflow-auto rounded-lg border border-hairline-strong bg-surface p-1.5 shadow-[0_8px_24px_rgb(9_9_11/0.08)]">
          {res.length === 0 && <li className="px-3 py-3 text-[13.5px] text-muted-foreground">Nothing matches “{q}”.</li>}
          {res.map(({ e, snip }) => (
            <li key={e.slug}><Link href={e.href} onClick={() => { setQ(""); onPick?.(); }} className="block rounded-md px-3 py-2.5 hover:bg-surface-2">
              <span className="block text-[14px] font-medium">{e.title} <span className="font-mono text-[11px] font-normal text-muted-foreground">{e.group}</span></span>
              <span className="block truncate text-[12.5px] text-muted-foreground">{snip}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DocsShell({ docs, groups, index, children }: { docs: NavDoc[]; groups: string[]; index: SearchEntry[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [seen, setSeen] = useState(path);
  if (seen !== path) { setSeen(path); setOpen(false); }
  return (
    <div className="mx-auto w-full max-w-[1200px] border-x border-hairline">
      <div className="sticky top-16 z-30 flex items-center gap-3 border-b border-hairline bg-bg/90 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="inline-flex h-11 items-center gap-2 rounded-[3px] border border-hairline-strong bg-surface px-3.5 text-[14px]"><Menu className="size-4" /> Docs menu</SheetTrigger>
          <SheetContent side="left" className="w-[88vw] max-w-[360px] gap-0 border-r border-hairline bg-background p-0 text-foreground">
            <SheetTitle className="sr-only">Documentation menu</SheetTitle>
            <div className="border-b border-hairline p-4 pr-14"><SearchBox index={index} onPick={() => setOpen(false)} /></div>
            <div className="flex-1 overflow-y-auto p-4"><Nav docs={docs} groups={groups} onNav={() => setOpen(false)} /></div>
          </SheetContent>
        </Sheet>
        <div className="min-w-0 flex-1"><SearchBox index={index} /></div>
      </div>
      <div className="grid lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="hidden border-r border-hairline lg:block">
          <div className="sticky top-16 grid max-h-[calc(100dvh-4rem)] content-start gap-6 overflow-y-auto p-5">
            <SearchBox index={index} />
            <Nav docs={docs} groups={groups} />
          </div>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}

export type Heading = { depth: 2 | 3; text: string; id: string };
export function Toc({ headings }: { headings: Heading[] }) {
  const [active, setActive] = useState<string>(headings[0]?.id ?? "");
  useEffect(() => {
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: "-90px 0px -65% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [headings]);
  if (headings.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden self-start xl:block">
      <p className="mb-2 font-mono text-[11.5px] text-muted-foreground">On this page</p>
      <ul className="grid gap-0.5 border-l border-hairline-strong text-[13px]">
        {headings.map((h) => (
          <li key={h.id}><a href={`#${h.id}`} className={cn("-ml-px block border-l py-1 pr-2 transition-colors", h.depth === 3 ? "pl-6" : "pl-3", active === h.id ? "border-signal text-ink" : "border-transparent text-muted-ink hover:text-ink")}>{h.text}</a></li>
        ))}
      </ul>
    </nav>
  );
}

export function PrevNext({ prev, next }: { prev?: NavDoc; next?: NavDoc }) {
  return (
    <div className="mt-16 grid gap-3 border-t border-hairline pt-6 sm:grid-cols-2">
      {prev ? <Link href={prev.href} className="group flex items-center gap-3 rounded-lg border border-hairline bg-surface p-4 hover:border-hairline-strong"><ChevronLeft className="size-4 text-muted-foreground transition-transform group-hover:-translate-x-0.5" /><span><span className="block text-[12px] text-muted-foreground">Previous</span><span className="text-[15px]">{prev.title}</span></span></Link> : <span />}
      {next && <Link href={next.href} className="group flex items-center justify-end gap-3 rounded-lg border border-hairline bg-surface p-4 text-right hover:border-hairline-strong"><span><span className="block text-[12px] text-muted-foreground">Next</span><span className="text-[15px]">{next.title}</span></span><ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></Link>}
    </div>
  );
}

