import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, keys, lin, mono, sans, scene, SCENES, sp } from "../theme";
import { Browser } from "../parts";

type Cam = [number, number, number, number][]; // [progress 0..1, scale, focusX, focusY]
const CLIPS: { key: string; step: string; title: string; src: string; inn: number; out: number; cam: Cam; maxRate?: number }[] = [
  { key: "d-start", step: "01", title: "Describe it, in Hindi", src: "d-start", inn: 0.3, out: 11.2, cam: [[0, 1, 0.5, 0.5], [0.12, 1.22, 0.3, 0.55], [0.55, 1.22, 0.3, 0.62], [1, 1.24, 0.3, 0.72]], maxRate: 1.55 },
  { key: "d-hs", step: "02", title: "The exact HS code, with reasons", src: "d-hs", inn: 0, out: 9.8, cam: [[0, 1.1, 0.3, 0.75], [0.35, 1.1, 0.3, 0.6], [0.6, 1.36, 0.28, 0.5], [1, 1.4, 0.28, 0.5]] },
  { key: "d-pack", step: "03", title: "The readiness pack builds itself", src: "d-pack", inn: 0, out: 9.0, cam: [[0, 1, 0.5, 0.5], [0.4, 1.08, 0.55, 0.35], [0.75, 1.22, 0.86, 0.32], [1, 1.24, 0.86, 0.32]] },
  { key: "d-money", step: "04", title: "Incentives and duty, worked out in ₹", src: "d-money", inn: 0, out: 10.4, cam: [[0, 1.12, 0.4, 0.45], [0.3, 1.3, 0.4, 0.47], [0.6, 1.3, 0.42, 0.62], [1, 1.32, 0.45, 0.62]] },
  { key: "d-source", step: "05", title: "Every line cites its source", src: "d-source", inn: 0, out: 5.8, cam: [[0, 1.1, 0.42, 0.5], [0.45, 1.4, 0.42, 0.52], [1, 1.42, 0.42, 0.52]] },
  { key: "d-hindi", step: "06", title: "The summary, in हिन्दी", src: "d-hindi", inn: 0, out: 6.0, cam: [[0, 1.12, 0.4, 0.3], [0.35, 1.35, 0.38, 0.2], [1, 1.36, 0.38, 0.2]], maxRate: 1.5 },
  { key: "d-priya", step: "07", title: "Steel to Germany: the carbon tax", src: "d-priya", inn: 0.6, out: 10.8, cam: [[0, 1.05, 0.5, 0.4], [0.3, 1.3, 0.33, 0.32], [1, 1.32, 0.33, 0.3]] },
  { key: "d-docs", step: "08", title: "Invoice vs packing list", src: "d-docs", inn: 0, out: 9.8, cam: [[0, 1.05, 0.5, 0.45], [0.5, 1.12, 0.4, 0.5], [0.8, 1.22, 0.4, 0.6], [1, 1.22, 0.4, 0.6]] },
  { key: "d-ask", step: "09", title: "No source? It says so.", src: "d-ask", inn: 0, out: 7.4, cam: [[0, 1.05, 0.35, 0.8], [0.45, 1.15, 0.35, 0.8], [0.8, 1.3, 0.36, 0.52], [1, 1.3, 0.36, 0.52]] },
];
const XF = 9; // crossfade frames between clips

const Clip: React.FC<{ c: (typeof CLIPS)[number]; dur: number; first: boolean }> = ({ c, dur, first }) => {
  const f = useCurrentFrame();
  const rate = Math.min(c.maxRate ?? 1.45, Math.max(0.9, (c.out - c.inn) / (dur / 30)));
  const p = f / dur;
  const s = keys(p, c.cam.map((k) => [k[0], k[1]]));
  const x = keys(p, c.cam.map((k) => [k[0], k[2]]));
  const y = keys(p, c.cam.map((k) => [k[0], k[3]]));
  const op = first ? 1 : lin(f, 0, XF);
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: `${x * 100}% ${y * 100}%` }}>
        <OffthreadVideo src={staticFile(`rec/${c.src}.mp4`)} startFrom={Math.round(c.inn * 30)} playbackRate={rate} muted style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Demo: React.FC = () => {
  const f = useCurrentFrame();
  const first = scene("d-start");
  const last = scene("d-ask");
  const dur = last.to - first.from;
  const inn = sp(f, 0, { damping: 24, stiffness: 100 });
  const out = lin(f, dur - 10, dur, 1, 0);
  const segs = CLIPS.map((c) => { const s = SCENES.find((x) => x.key === c.key)!; return { c, from: s.from - first.from, len: s.to - s.from }; });
  const cur = segs.reduce((a, s, i) => (f >= s.from ? i : a), 0);
  const seg = segs[cur];
  const since = f - seg.from;
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 220, top: 92, transform: `translateY(${interpolate(inn, [0, 1], [80, 0])}px) scale(${interpolate(inn, [0, 1], [0.95, 1])})`, transformOrigin: "50% 0%", opacity: inn }}>
        <Browser url="niryatiq-six.vercel.app" width={1480}>
          {segs.map(({ c, from, len }, i) => (
            <Sequence key={c.key} from={from} durationInFrames={len + (i < segs.length - 1 ? XF : 0)} layout="none">
              <Clip c={c} dur={len} first={i === 0} />
            </Sequence>
          ))}
        </Browser>
      </div>
      {/* step rail on the left of the window */}
      <div style={{ position: "absolute", left: 64, top: 132, width: 130, opacity: inn }}>
        {segs.map(({ c }, i) => {
          const on = i === cur, done = i < cur;
          return (
            <div key={c.key} style={{ display: "flex", alignItems: "center", gap: 12, height: 44, fontFamily: mono, fontSize: 17, letterSpacing: "0.05em", color: on ? C.lime : done ? C.mute : C.faint }}>
              <span style={{ width: on ? 26 : 12, height: 2, background: on ? C.lime : done ? C.mute : C.line2 }} />
              {c.step}
            </div>
          );
        })}
      </div>
      {/* step title, bottom-left above captions */}
      <div key={seg.c.key} style={{ position: "absolute", right: 222, top: 40, fontFamily: mono, fontSize: 17, letterSpacing: "0.06em", color: C.text, opacity: lin(since, 0, 10), transform: `translateY(${lin(since, 0, 12, -8, 0)}px)`, display: "flex", gap: 12, alignItems: "center" }}>
        <span style={{ color: C.lime }}>{seg.c.step}</span>
        <span>{seg.c.title.toUpperCase()}</span>
      </div>
    </AbsoluteFill>
  );
};
