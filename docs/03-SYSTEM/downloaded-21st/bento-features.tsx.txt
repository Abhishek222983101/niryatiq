"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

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

function Count({ to, seen, suffix = "" }: { to: number; seen: boolean; suffix?: string }) {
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
  return <>{n.toLocaleString("en-US")}{suffix}</>;
}

export type BentoCopy = { title: string; text: string };

const defaultTiles: BentoCopy[] = [
  { title: "Know the moment it moves", text: "Live charts that redraw as your data changes." },
  { title: "Settings that stay out of the way", text: "Every switch saves itself." },
  { title: "Fast by default", text: "Measured on real devices, not just a fast laptop." },
  { title: "Built for the keyboard", text: "Every action has a command." },
  { title: "Made with your team", text: "Invite people in a click." },
];

export function BentoFeatures({
  title = "Everything in one calm place",
  description = "Small details that add up to a product people enjoy opening.",
  tiles = defaultTiles,
  className,
}: {
  title?: string;
  description?: string;
  tiles?: BentoCopy[];
  className?: string;
}) {
  const [chartRef, chartSeen] = useInView<HTMLDivElement>();
  const [statRef, statSeen] = useInView<HTMLDivElement>();
  const [on, setOn] = useState([true, false, true]);
  const [typed, setTyped] = useState(0);
  const cmd = "deploy --prod --region eu";

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setTyped(cmd.length);
    const t = setInterval(() => setTyped((n) => (n >= cmd.length + 14 ? 0 : n + 1)), 110);
    return () => clearInterval(t);
  }, []);

  const tile = "group relative overflow-hidden rounded-3xl border bg-card p-6 transition-[border-color,transform] duration-300 hover:border-foreground/20";
  const label = (i: number) => (
    <div className="relative">
      <h3 className="text-base font-semibold tracking-tight">{tiles[i]?.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{tiles[i]?.text}</p>
    </div>
  );

  return (
    <section className={cn("w-full bg-background px-6 py-20 text-foreground", className)}>
      <div className="mx-auto max-w-5xl">
        <h2 className="max-w-xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h2>
        <p className="mt-4 max-w-lg text-muted-foreground">{description}</p>

        <div className="mt-12 grid auto-rows-[minmax(15rem,auto)] gap-4 md:grid-cols-3">
          <div ref={chartRef} className={cn(tile, "flex flex-col justify-between md:col-span-2")}>
            <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="h-36 w-full text-emerald-500" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="bf-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".18" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient>
              </defs>
              {[35, 70, 105].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="currentColor" strokeOpacity=".08" />)}
              <path d="M0 110 C40 100 60 70 100 78 S160 112 200 70 S270 20 310 40 S370 22 400 12 V140 H0Z" fill="url(#bf-fill)" className={cn("transition-opacity duration-1000 delay-500", chartSeen ? "opacity-100" : "opacity-0")} />
              <path d="M0 110 C40 100 60 70 100 78 S160 112 200 70 S270 20 310 40 S370 22 400 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} className="[stroke-dasharray:1] motion-reduce:transition-none" style={{ strokeDashoffset: chartSeen ? 0 : 1, transition: "stroke-dashoffset 1.6s cubic-bezier(.22,1,.36,1)" }} />
            </svg>
            {label(0)}
          </div>

          <div className={cn(tile, "flex flex-col justify-between")}>
            <div className="space-y-3">
              {["Email alerts", "Weekly digest", "Dark mode"].map((n, i) => (
                <button key={n} type="button" role="switch" aria-checked={on[i]} onClick={() => setOn((s) => s.map((v, j) => (j === i ? !v : v)))} className="flex w-full items-center justify-between rounded-xl border bg-background px-3 py-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  {n}
                  <span className={cn("relative h-5 w-9 rounded-full transition-colors duration-200", on[i] ? "bg-foreground" : "bg-muted-foreground/30")}>
                    <span className={cn("absolute top-0.5 size-4 rounded-full bg-background transition-[left] duration-200", on[i] ? "left-[1.1rem]" : "left-0.5")} />
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-5">{label(1)}</div>
          </div>

          <div ref={statRef} className={cn(tile, "flex flex-col justify-between")}>
            <p className="text-6xl font-semibold tracking-tighter tabular-nums"><Count to={98} seen={statSeen} suffix="ms" /></p>
            {label(2)}
          </div>

          <div className={cn(tile, "flex flex-col justify-between")}>
            <div className="rounded-xl border bg-background p-3 font-mono text-xs leading-6">
              <p className="text-muted-foreground">$ ready</p>
              <p><span className="text-emerald-600 dark:text-emerald-400">$</span> {cmd.slice(0, typed)}<span className="ml-px inline-block h-3.5 w-1.5 translate-y-0.5 animate-pulse bg-foreground motion-reduce:animate-none" /></p>
            </div>
            <div className="mt-5">{label(3)}</div>
          </div>

          <div className={cn(tile, "flex flex-col justify-between")}>
            <div className="flex items-center">
              {["#f59e0b", "#10b981", "#f43f5e", "#0ea5e9"].map((c, i) => (
                <span key={c} className="-ml-2 grid size-10 place-items-center rounded-full border-2 border-card text-xs font-semibold text-white transition-transform first:ml-0 group-hover:translate-x-0" style={{ background: c, transform: `translateX(${i * 0}px)` }} aria-hidden="true">{"ABCD"[i]}</span>
              ))}
              <span className="-ml-2 grid size-10 place-items-center rounded-full border-2 border-card bg-muted text-xs text-muted-foreground" aria-hidden="true">+8</span>
            </div>
            <div className="mt-5">{label(4)}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
