"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

/**
 * A port drawn in characters: a quay crane, a container ship, stacks on the quay, a swell. The scene is painted as flat vector shapes on a
 * small offscreen canvas, then every cell becomes a character whose weight follows how much of the cell is covered, so the picture reads as
 * ASCII art and moves (crane trolley, swaying box, waves). Ink for structure, signal blue for containers. Static when motion is reduced,
 * asleep when off screen, and faded where text sits on top of it.
 */
type Variant = "port" | "stacks";
const RAMP = " .:-=+*#%@";
const CW = 8, CH = 12;

function paint(g: CanvasRenderingContext2D, W: number, H: number, t: number, variant: Variant) {
  g.clearRect(0, 0, W, H);
  g.save(); g.translate(200, 0);
  const INK = "#18181b", BLUE = "#1d3cff";
  const rect = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const sea = 560;
  // swell: three drifting lines
  g.lineWidth = 5; g.strokeStyle = INK;
  for (let k = 0; k < 6; k++) {
    g.globalAlpha = 0.55 - k * 0.07; g.beginPath();
    const y0 = sea + 18 + k * 17;
    for (let x = -200; x <= W; x += 16) { const y = y0 + Math.sin(x / 70 + t * 1.3 + k * 1.7) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.globalAlpha = 1;
  if (variant === "stacks") {
    for (let i = 0; i < 26; i++) {
      const h = 2 + ((i * 7 + 3) % 5), x = 20 + i * 60;
      for (let j = 0; j < h; j++) { const appear = Math.min(1, Math.max(0, (t * 0.9 - i * 0.12 - j * 0.05) % 6)); if (appear <= 0) continue; rect(x, sea - (j + 1) * 34, 52, 30, (i + j) % 3 === 0 ? BLUE : INK); }
    }
    g.restore();
    return;
  }
  // quay and stacks on the right
  rect(-200, sea - 6, 740, 10, INK);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2 + (i % 2); j++) rect(-170 + i * 56, sea - 6 - (j + 1) * 32, 50, 28, (i + j) % 2 ? INK : BLUE);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3 + (i % 2); j++) rect(1380 + i * 56, sea - 6 - (j + 1) * 32, 50, 28, (i + j) % 2 ? BLUE : INK);
  // hull and bridge
  g.fillStyle = INK; g.beginPath(); g.moveTo(560, 500); g.lineTo(1330, 500); g.lineTo(1385, 468); g.lineTo(1340, 560); g.lineTo(600, 560); g.closePath(); g.fill();
  rect(590, 400, 96, 100, INK); rect(604, 416, 68, 10, "#fafafa"); rect(604, 436, 68, 10, "#fafafa"); rect(700, 380, 26, 120, INK);
  // containers on deck, stacks of 3 to 5
  for (let i = 0; i < 13; i++) {
    const h = 3 + ((i * 5 + 1) % 3);
    for (let j = 0; j < h; j++) rect(742 + i * 46, 500 - (j + 1) * 30, 42, 26, (i * 2 + j) % 5 === 0 ? BLUE : INK);
  }
  // crane: legs, girder, boom, stays
  g.strokeStyle = INK; g.lineWidth = 12;
  g.beginPath(); g.moveTo(150, sea - 6); g.lineTo(150, 230); g.moveTo(330, sea - 6); g.lineTo(330, 230); g.stroke();
  g.lineWidth = 9; g.beginPath(); g.moveTo(110, 230); g.lineTo(380, 230); g.stroke();
  g.lineWidth = 8; g.beginPath(); g.moveTo(330, 230); g.lineTo(1010, 230); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(240, 110); g.lineTo(110, 230); g.moveTo(240, 110); g.lineTo(1010, 230); g.moveTo(240, 110); g.lineTo(240, 230); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(150, 330); g.lineTo(330, 330); g.moveTo(150, 430); g.lineTo(330, 430); g.stroke();
  // trolley, cable, swaying container
  const tx = 760 + Math.sin(t * 0.55) * 170;
  const drop = 150 + (Math.sin(t * 0.55 - 1.2) + 1) * 55;
  rect(tx - 22, 218, 44, 24, INK);
  g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(tx, 242); g.lineTo(tx + Math.sin(t * 1.7) * 6, 242 + drop); g.stroke();
  const bx = tx + Math.sin(t * 1.7) * 6 - 28;
  rect(bx, 242 + drop, 56, 30, BLUE);
  g.restore();
}

export function AsciiScene({ variant = "port", className, fadeCenter = true, mono = "#18181b", ink }: { variant?: Variant; className?: string; fadeCenter?: boolean; mono?: string; ink?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const box = wrap.current, canvas = cv.current; if (!box || !canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const off = document.createElement("canvas"); const og = off.getContext("2d", { willReadFrequently: true }); if (!og) return;
    let cols = 0, rows = 0, scale = 1, ox = 0, vis = true, raf = 0, last = 0, colors = { ink: "#18181b", blue: "#1d3cff" };
    const readColors = () => { const cs = getComputedStyle(document.documentElement); colors = { ink: cs.getPropertyValue("--ink").trim() || "#18181b", blue: cs.getPropertyValue("--signal").trim() || "#1d3cff" }; };
    const size = () => {
      const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CW); rows = Math.ceil(h / CH); off.width = cols; off.height = rows;
      scale = h / 640; ox = (w - 2000 * scale) / 2;
    };
    const frame = (now: number) => {
      if (!vis) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
      if (now - last < 80) return; last = now;
      const t = reduced ? 3.2 : now / 1000;
      og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, cols, rows);
      og.setTransform((scale * 1) / CW, 0, 0, (scale * 1) / CH, ox / CW, (box.clientHeight - 640 * scale) / CH);
      paint(og, 2000, 640, t, variant);
      const px = og.getImageData(0, 0, cols, rows).data;
      ctx.clearRect(0, 0, box.clientWidth, box.clientHeight);
      ctx.font = `600 ${CH - 1}px "IBM Plex Mono", ui-monospace, monospace`; ctx.textBaseline = "top";
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4; let a = px[i + 3] / 255; if (a < 0.08) continue;
        const nx = x / cols, ny = y / rows;
        if (fadeCenter) a *= 1 - 0.88 * Math.max(0, 1 - Math.abs(nx - 0.5) / 0.26) * Math.max(0, 1 - ny / 0.62);
        a *= Math.min(1, ny * 6 + 0.25);
        if (a < 0.08) continue;
        const blue = px[i + 2] > px[i] + 60;
        const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(a * (RAMP.length - 0.01)))]; if (ch === " ") continue;
        ctx.globalAlpha = Math.min(1, 0.35 + a * 0.75); ctx.fillStyle = blue ? colors.blue : (ink ?? colors.ink); ctx.fillText(ch, x * CW, y * CH);
      }
      ctx.globalAlpha = 1;
    };
    readColors(); size(); raf = requestAnimationFrame(frame);
    const ro = new ResizeObserver(() => { size(); readColors(); }); ro.observe(box);
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(frame); }, { rootMargin: "120px" }); io.observe(box);
    const mo = new MutationObserver(readColors); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); };
  }, [variant, fadeCenter, mono, ink]);
  return <div ref={wrap} className={cn("pointer-events-none select-none", className)} aria-hidden><canvas ref={cv} /></div>;
}
