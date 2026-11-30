"use client";

import { motion, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Equirectangular projection onto the dotted map's 119 × 60 viewBox. */
const W = 119;
const H = 60;
const pt = (lat: number, lng: number) => ({ x: ((lng + 180) / 360) * W, y: ((90 - lat) / 180) * H });

const ORIGINS = [
  { id: "jnpt", name: "Nhava Sheva", ...pt(18.95, 72.95) },
  { id: "tiruppur", name: "Tiruppur", ...pt(11.1, 77.34) },
];
const DESTS = [
  { id: "lon", name: "London", from: "tiruppur", ...pt(51.5, -0.13), dx: -2, dy: -1.6 },
  { id: "ham", name: "Hamburg", from: "jnpt", ...pt(53.55, 9.99), dx: 1.2, dy: -1.6 },
  { id: "dxb", name: "Dubai", from: "jnpt", ...pt(25.2, 55.27), dx: -1.4, dy: 0.8 },
  { id: "nyc", name: "New York", from: "jnpt", ...pt(40.71, -74.0), dx: 0, dy: -1.6 },
  { id: "syd", name: "Sydney", from: "tiruppur", ...pt(-33.87, 151.2), dx: 0, dy: 3 },
];

function arc(a: { x: number; y: number }, b: { x: number; y: number }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const lift = Math.min(14, Math.hypot(b.x - a.x, b.y - a.y) * 0.32);
  return `M${a.x} ${a.y} Q${mx} ${my - lift} ${b.x} ${b.y}`;
}

const ROWS = [
  { t: "Commercial invoice", s: "REQUIRED", c: "text-stamp border-stamp" },
  { t: "Proof of origin, India–UK CETA", s: "REQUIRED", c: "text-stamp border-stamp" },
  { t: "RCMC from AEPC", s: "REQUIRED", c: "text-stamp border-stamp" },
  { t: "RoSCTL rebate", s: "CLAIM", c: "text-good border-good", v: "₹72,600" },
  { t: "UK duty 12% → 0%", s: "0% DUTY", c: "text-good border-good" },
];

export function HeroVisual() {
  const reduce = useReducedMotion();
  return (
    <div className="relative w-full md:pb-40">
      <div className="relative aspect-[119/60] w-full md:w-[122%] md:-ml-[6%]" role="img" aria-label="Trade routes from Indian export hubs to London, Hamburg, Dubai, New York and Sydney">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/world-dots.svg" alt="" className="absolute inset-0 size-full opacity-[0.34]" draggable={false} />
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          {DESTS.map((d, i) => {
            const o = ORIGINS.find((x) => x.id === d.from)!;
            return (
              <motion.path
                key={d.id}
                d={arc(o, d)}
                fill="none"
                stroke="var(--brand)"
                strokeWidth={0.32}
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.9 }}
                transition={{ duration: 1.2, delay: 0.3 + i * 0.18, ease: EASE }}
              />
            );
          })}
          {DESTS.map((d, i) => (
            <motion.g key={d.id} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 + i * 0.18, duration: 0.4 }}>
              <circle cx={d.x} cy={d.y} r={0.75} fill="var(--bg)" stroke="var(--ink)" strokeWidth={0.28} />
              <text x={d.x + d.dx} y={d.y + d.dy} fontSize={2.3} fill="var(--ink-muted)" textAnchor={d.dx < 0 ? "end" : d.dx > 0 ? "start" : "middle"} fontFamily="var(--font-geist)">
                {d.name}
              </text>
            </motion.g>
          ))}
          {ORIGINS.map((o) => (
            <g key={o.id}>
              <circle cx={o.x} cy={o.y} r={2.2} fill="var(--brand)" opacity={0.18} />
              <circle cx={o.x} cy={o.y} r={0.95} fill="var(--brand)" />
            </g>
          ))}
          <text x={ORIGINS[1].x + 1.8} y={ORIGINS[1].y + 2.6} fontSize={2.3} fill="var(--ink)" fontFamily="var(--font-geist)">
            Tiruppur
          </text>
          <text x={ORIGINS[0].x - 1.6} y={ORIGINS[0].y + 3} fontSize={2.3} fill="var(--ink)" textAnchor="end" fontFamily="var(--font-geist)">
            Nhava Sheva
          </text>
        </svg>
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
        className="paper relative z-10 mx-auto -mt-10 w-[92%] max-w-[360px] rounded-[12px] border border-hairline-strong bg-surface p-4 shadow-[0_30px_70px_-24px_rgb(0_0_0/0.75)] md:absolute md:left-[-4%] md:top-[58%] md:mt-0"
        aria-hidden
      >
        <div className="border-b border-dashed border-hairline-strong pb-2.5">
          <p className="font-mono text-[11px] text-muted-ink">Readiness pack · 6109.10.00</p>
          <p className="text-[14px] font-medium">Cotton t-shirts → United Kingdom</p>
        </div>
        <ul className="mt-1">
          {ROWS.map((r, i) => (
            <motion.li
              key={r.t}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.9 + i * 0.22, ease: EASE }}
              className="flex items-center justify-between gap-3 border-b border-hairline py-2 last:border-b-0"
            >
              <span className="truncate text-[13px]">{r.t}</span>
              <span className="flex shrink-0 items-center gap-2">
                {r.v && <span className="font-mono text-[12px] text-good tabular">{r.v}</span>}
                <motion.span
                  initial={reduce ? false : { opacity: 0, scale: 1.3, rotate: -12 }}
                  animate={{ opacity: 1, scale: 1, rotate: -4 }}
                  transition={{ duration: 0.22, delay: 1.05 + i * 0.22, ease: EASE }}
                  className={`rounded-[3px] border-[1.5px] px-1.5 py-px font-mono text-[10px] font-semibold tracking-[0.06em] ${r.c}`}
                >
                  {r.s}
                </motion.span>
              </span>
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}
