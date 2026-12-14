import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, LINES, SCENES, keys, lin, mono, sans, sec, sp } from "./theme";
import T from "./timeline.json";

/** quiet dotted ground that drifts very slowly; the same under every scene */
export const Ground: React.FC = () => {
  const f = useCurrentFrame();
  const y = (f * 0.12) % 28;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(rgba(255,255,255,0.075) 1.1px, transparent 1.2px)`,
          backgroundSize: "28px 28px",
          backgroundPosition: `0px ${y}px`,
          maskImage: "radial-gradient(ellipse 75% 70% at 50% 45%, black 35%, transparent 100%)",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 90% 80% at 50% 40%, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />
    </AbsoluteFill>
  );
};

const CHAPTERS: { from: string; label: string }[] = [
  { from: "route", label: "01  The problem" },
  { from: "logo", label: "02  Our answer" },
  { from: "agents", label: "03  How it works" },
  { from: "d-drop", label: "04  Live product" },
  { from: "xport", label: "05  Inside XportPRO" },
  { from: "x-arch", label: "06  Proof" },
];

/** chapter label, event tag and a hairline progress rule — the frame around everything */
export const Chrome: React.FC = () => {
  const f = useCurrentFrame();
  const sc = (k: string) => SCENES.find((s) => s.key === k)!.from;
  const idx = CHAPTERS.reduce((a, c, i) => (f >= sc(c.from) ? i : a), 0);
  const ch = CHAPTERS[idx];
  const since = f - sc(ch.from);
  const hide = f >= sc("close") + 6 ? lin(f, sc("close"), sc("close") + 14, 1, 0) : lin(f, 8, 30);
  const logo = SCENES.find((s) => s.key === "logo")!;
  const hideLogo = f >= logo.from && f < logo.to ? 0 : 1;
  return (
    <AbsoluteFill style={{ opacity: hide * hideLogo, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 64, top: 40, fontFamily: mono, fontSize: 17, letterSpacing: "0.06em", color: C.mute, display: "flex", gap: 14, alignItems: "center" }}>
        <span style={{ width: 8, height: 8, background: C.lime, borderRadius: 1, display: "inline-block", transform: `scale(${sp(f, sc(ch.from), { damping: 12 })})` }} />
        <span style={{ opacity: lin(since, 0, 12), transform: `translateY(${lin(since, 0, 14, 8, 0)}px)` }}>{ch.label.toUpperCase()}</span>
      </div>
      <div style={{ position: "absolute", right: 64, top: 40, fontFamily: mono, fontSize: 17, letterSpacing: "0.06em", color: C.faint, opacity: f >= sc("d-drop") - 4 && f < sc("proof") ? 0 : 1 }}>
        NIRYATIQ · LOGITHON 3.0 · PS #2
      </div>
      <div style={{ position: "absolute", left: 64, right: 64, bottom: 30, height: 2, background: C.line }}>
        <div style={{ height: 2, width: `${(f / T.frames) * 100}%`, background: C.lime, opacity: 0.55 }} />
      </div>
    </AbsoluteFill>
  );
};

/** captions: the line's words in short phrases; spoken words brighten as they are said */
const CHUNKS = (() => {
  const out: { words: { w: string; s: number; e: number }[]; from: number; to: number }[] = [];
  for (const l of LINES) {
    let cur: typeof l.words = [];
    const flush = () => { if (cur.length) out.push({ words: cur, from: cur[0].s - 0.12, to: cur[cur.length - 1].e + 0.35 }); cur = []; };
    l.words.forEach((w, i) => {
      cur.push(w);
      const len = cur.map((x) => x.w).join(" ").length;
      const punct = /[.,:?!;]$/.test(w.w);
      const next = l.words[i + 1];
      if ((punct && len > 18) || len > 44 || (next && next.s - w.e > 0.32 && len > 10)) flush();
    });
    flush();
  }
  for (let i = 0; i < out.length - 1; i++) out[i].to = Math.min(out[i].to, out[i + 1].from);
  return out;
})();

export const Captions: React.FC<{ hideIn?: string[] }> = ({ hideIn = [] }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const c = CHUNKS.find((x) => t >= x.from && t < x.to);
  const inHidden = hideIn.some((k) => { const s = SCENES.find((x) => x.key === k)!; return f >= s.from && f < s.to; });
  if (!c || inHidden) return null;
  const local = (t - c.from) * 30;
  const out = (c.to - t) * 30;
  const op = Math.min(lin(local, 0, 5), lin(out, 0, 5));
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 66, pointerEvents: "none" }}>
      <div style={{ fontFamily: sans, fontWeight: 500, fontSize: 34, lineHeight: 1.25, letterSpacing: "-0.005em", color: C.text, opacity: op, transform: `translateY(${lin(local, 0, 7, 6, 0)}px)`, textAlign: "center", maxWidth: 1300, textShadow: "0 2px 14px rgba(0,0,0,0.6)" }}>
        {c.words.map((w, i) => (
          <span key={i} style={{ opacity: t >= w.s - 0.02 ? 1 : 0.38, transition: "none" }}>{w.w}{i < c.words.length - 1 ? " " : ""}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** a calm browser window: real product footage goes inside */
export const Browser: React.FC<{ url: string; width: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ url, width, children, style }) => {
  const h = Math.round((width * 9) / 16);
  return (
    <div style={{ width, borderRadius: 14, overflow: "hidden", background: "#fff", boxShadow: "0 40px 120px -30px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.08)", ...style }}>
      <div style={{ height: 40, background: "#f1f1ef", display: "flex", alignItems: "center", gap: 8, padding: "0 16px", borderBottom: "1px solid #e4e4e0" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
        <div style={{ marginLeft: 18, flex: 1, maxWidth: 560, height: 26, borderRadius: 7, background: "#fff", border: "1px solid #e2e2dd", display: "flex", alignItems: "center", gap: 8, padding: "0 12px", fontFamily: mono, fontSize: 14, color: "#55554f" }}>
          <svg width="11" height="12" viewBox="0 0 11 12"><rect x="1" y="5" width="9" height="6.5" rx="1.5" fill="#8a8a83" /><path d="M3 5V3.6a2.5 2.5 0 015 0V5" stroke="#8a8a83" strokeWidth="1.4" fill="none" /></svg>
          {url}
        </div>
      </div>
      <div style={{ width, height: h, position: "relative", overflow: "hidden", background: "#fafafa" }}>{children}</div>
    </div>
  );
};

/** a deck slide on the stage, with a camera (scale + focus) and an optional highlight box */
export type Shot = { at: number; s: number; x: number; y: number };
export const Slide: React.FC<{
  n: number; width: number; shots: Shot[]; boxes?: { at: number; until?: number; x: number; y: number; w: number; h: number }[]; local: number;
}> = ({ n, width, shots, boxes = [], local }) => {
  const h = Math.round((width * 1238) / 2200);
  const s = keys(local, shots.map((k) => [k.at, k.s]));
  const x = keys(local, shots.map((k) => [k.at, k.x]));
  const y = keys(local, shots.map((k) => [k.at, k.y]));
  return (
    <div style={{ width, height: h, borderRadius: 12, overflow: "hidden", position: "relative", boxShadow: "0 40px 120px -30px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.08)", background: "#f9f9f7" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${s})`, transformOrigin: `${x * 100}% ${y * 100}%` }}>
        <Img src={staticFile(`deck/s-${String(n).padStart(2, "0")}.jpg`)} style={{ width: "100%", height: "100%", display: "block" }} />
        {boxes.map((b, i) => {
          const on = sp(local, b.at, { damping: 18, stiffness: 160 });
          const off = b.until ? lin(local, b.until, b.until + 8, 1, 0) : 1;
          return (
            <div key={i} style={{ position: "absolute", left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%`, borderRadius: 10, border: `${3 / s}px solid ${C.ink}`, boxShadow: `0 0 0 ${6 / s}px rgba(207,255,13,${0.9 * on * off})`, opacity: on * off, transform: `scale(${interpolate(on, [0, 1], [1.06, 1])})` }} />
          );
        })}
      </div>
    </div>
  );
};

export const Label: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.08em", color: C.mute, textTransform: "uppercase", ...style }}>{children}</div>
);

export const sceneLocal = (f: number, key: string) => f - SCENES.find((s) => s.key === key)!.from;
export { sec };
