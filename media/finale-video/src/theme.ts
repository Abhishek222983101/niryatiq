import { continueRender, delayRender, Easing, interpolate, spring, staticFile } from "remotion";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadMono } from "@remotion/google-fonts/IBMPlexMono";
import T from "./timeline.json";

export const FPS = 30;
export const C = {
  ink: "#0d0e0b", ink2: "#161714", line: "rgba(255,255,255,0.09)", line2: "rgba(255,255,255,0.16)",
  paper: "#f4f4ef", text: "#f2f2ee", mute: "rgba(242,242,238,0.58)", faint: "rgba(242,242,238,0.32)",
  lime: "#cfff0d", limeDim: "rgba(207,255,13,0.14)", risk: "#ff6b5a", good: "#3fd08f",
};
export const serif = loadSerif("normal", { weights: ["400"] }).fontFamily;
loadSerif("italic", { weights: ["400"] });
export const mono = loadMono("normal", { weights: ["400", "500"] }).fontFamily;
export const sans = "Allo";
if (typeof document !== "undefined" && !document.getElementById("allo-face")) {
  const h = delayRender("allo");
  const st = document.createElement("style");
  st.id = "allo-face";
  st.textContent = `@font-face{font-family:Allo;src:url(${staticFile("fonts/AlloVariable.woff2")}) format("woff2");font-weight:100 900;}`;
  document.head.appendChild(st);
  Promise.all([document.fonts.load('500 40px Allo'), document.fonts.load('700 40px Allo')]).then(() => continueRender(h)).catch(() => continueRender(h));
}

export type Word = { w: string; s: number; e: number };
export type Line = { id: string; scene: string; start: number; dur: number; words: Word[] };
export const LINES = T.lines as Line[];
export const L = (id: string) => LINES.find((l) => l.id === id)!;
export const sec = (s: number) => Math.round(s * FPS);
/** absolute frame where the k-th word of a line starts; k may be a word to search for */
export const wf = (id: string, k: number | string) => {
  const l = L(id);
  const i = typeof k === "number" ? k : l.words.findIndex((w) => w.w.toLowerCase().replace(/[^a-z0-9₹%-]/g, "").startsWith(String(k).toLowerCase()));
  return sec(l.words[Math.max(0, i)].s);
};

// scene boundaries: each scene starts a little before its first word
export const SCENES: { key: string; from: number; to: number }[] = (() => {
  const keys: string[] = [];
  for (const l of LINES) if (!keys.includes(l.scene)) keys.push(l.scene);
  const firstStart = (k: string) => LINES.find((l) => l.scene === k)!.start;
  return keys.map((k, i) => ({
    key: k,
    from: i === 0 ? 0 : sec(firstStart(k) - 0.42),
    to: i === keys.length - 1 ? T.frames : sec(firstStart(keys[i + 1]) - 0.42),
  }));
})();
export const scene = (k: string) => SCENES.find((s) => s.key === k)!;

export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const inout = Easing.bezier(0.65, 0, 0.35, 1);
/** 0→1 spring that starts at frame `at` */
export const sp = (frame: number, at: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}) =>
  spring({ frame: frame - at, fps: FPS, config: { damping: 22, stiffness: 140, mass: 0.9, ...cfg } });
export const lin = (frame: number, a: number, b: number, v0 = 0, v1 = 1, e = ease) =>
  interpolate(frame, [a, b], [v0, v1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });
/** piecewise keyframes [frame, value] with easing between them */
export const keys = (frame: number, kf: [number, number][], e = inout) => {
  if (frame <= kf[0][0]) return kf[0][1];
  for (let i = 0; i < kf.length - 1; i++) {
    const [a, va] = kf[i], [b, vb] = kf[i + 1];
    if (frame <= b) return interpolate(frame, [a, b], [va, vb], { easing: e });
  }
  return kf[kf.length - 1][1];
};
