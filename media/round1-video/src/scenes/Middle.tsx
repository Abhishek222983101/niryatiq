import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";
import { Browser, Label, Slide } from "../parts";

export const Logo: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("logo");
  const at = (k: number | string) => wf("L06", k) - S.from;
  const dur = S.to - S.from;
  const k = at(3);
  const letters = "NiryatIQ".split("");
  const rule = lin(f, 0, k + 4);
  const tag = sp(f, k + 26, { damping: 24 });
  const out = lin(f, dur - 9, dur, 1, 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ display: "flex", alignItems: "flex-end", fontFamily: sans, fontWeight: 650, fontSize: 230, letterSpacing: "-0.05em", lineHeight: 0.9 }}>
        {letters.map((ch, i) => {
          const p = sp(f, k - 6 + i * 1.6, { damping: 15, stiffness: 150 });
          return (
            <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: 18 }}>
              <span style={{ display: "inline-block", color: i >= 6 ? C.lime : C.text, transform: `translateY(${interpolate(p, [0, 1], [110, 0])}%)` }}>{ch}</span>
            </span>
          );
        })}
      </div>
      <div style={{ width: 1100 * rule, height: 2, background: `linear-gradient(90deg, transparent, ${C.lime}, transparent)`, marginTop: 10, opacity: 0.7 }} />
      <div style={{ marginTop: 34, fontFamily: serif, fontStyle: "italic", fontSize: 50, color: C.mute, opacity: tag, transform: `translateY(${(1 - tag) * 16}px)` }}>
        Ship right. Claim everything. In your language.
      </div>
    </AbsoluteFill>
  );
};

export const Landing: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("landing");
  const dur = S.to - S.from;
  const inn = sp(f, 0, { damping: 24, stiffness: 100 });
  const out = lin(f, dur - 10, dur, 1, 0);
  const IN = 0.9, OUT = 15.6;
  const rate = Math.min(1.6, Math.max(1, (OUT - IN) / (dur / 30)));
  return (
    <AbsoluteFill style={{ alignItems: "center", paddingTop: 96, opacity: out }}>
      <div style={{ transform: `translateY(${interpolate(inn, [0, 1], [70, 0])}px) scale(${interpolate(inn, [0, 1], [0.95, 1])})`, opacity: inn }}>
        <Browser url="niryatiq-six.vercel.app" width={1480}>
          <OffthreadVideo src={staticFile("rec/landing.mp4")} startFrom={Math.round(IN * 30)} playbackRate={rate} muted style={{ width: "100%", height: "100%" }} />
        </Browser>
      </div>
    </AbsoluteFill>
  );
};

export const Method: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("method");
  const at = (id: string, k: number | string) => wf(id, k) - S.from;
  const dur = S.to - S.from;
  const inn = sp(f, 0, { damping: 22, stiffness: 110 });
  const out = lin(f, dur - 10, dur, 1, 0);
  const tS = at("L08", "search"), tA = at("L09", "asks"), tR = at("L09", "rules"), tV = at("L09", "verifier");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ transform: `translateY(${interpolate(inn, [0, 1], [50, -20])}px) scale(${interpolate(inn, [0, 1], [0.94, 1])})`, opacity: inn }}>
        <Label style={{ marginBottom: 18 }}>From our deck · slide 3 · how it decides</Label>
        <Slide n={3} width={1500} local={f}
          shots={[
            { at: 0, s: 1, x: 0.5, y: 0.5 }, { at: tS - 8, s: 1, x: 0.5, y: 0.5 },
            { at: tS + 14, s: 1.85, x: 0.36, y: 0.1 }, { at: tA - 8, s: 1.85, x: 0.36, y: 0.1 },
            { at: tA + 14, s: 1.8, x: 0.97, y: 0.86 }, { at: tR - 8, s: 1.8, x: 0.97, y: 0.86 },
            { at: tR + 14, s: 1.85, x: 0.62, y: 0.1 }, { at: tV - 8, s: 1.85, x: 0.62, y: 0.1 },
            { at: tV + 14, s: 1.85, x: 0.985, y: 0.1 }, { at: dur, s: 1.9, x: 0.985, y: 0.1 },
          ]}
          boxes={[
            { at: tS + 4, until: tA - 6, x: 0.271, y: 0.115, w: 0.208, h: 0.275 },
            { at: tA + 6, until: tR - 6, x: 0.66, y: 0.738, w: 0.31, h: 0.058 },
            { at: tR + 4, until: tV - 6, x: 0.521, y: 0.115, w: 0.208, h: 0.275 },
            { at: tV + 4, x: 0.769, y: 0.115, w: 0.214, h: 0.275 },
          ]} />
      </div>
    </AbsoluteFill>
  );
};

export const Principle: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("principle");
  const at = (k: number) => wf("L10", k) - S.from;
  const dur = S.to - S.from;
  const out = lin(f, dur - 8, dur, 1, 0);
  const a = sp(f, at(0) - 3, { damping: 18 }), b = sp(f, at(3) - 3, { damping: 18 });
  const line = (p: number, txt: string, lime?: boolean) => (
    <div style={{ overflow: "hidden", paddingBottom: 10 }}>
      <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 150, letterSpacing: "-0.045em", lineHeight: 1, color: lime ? C.lime : C.text, transform: `translateY(${interpolate(p, [0, 1], [110, 0])}%)` }}>{txt}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 160px", opacity: out }}>
      {line(a, "AI for language.")}
      {line(b, "Rules for law.", true)}
    </AbsoluteFill>
  );
};

export const Stack: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("stack");
  const at = (k: number | string) => wf("L11", k) - S.from;
  const dur = S.to - S.from;
  const inn = sp(f, 0, { damping: 22, stiffness: 110 });
  const out = lin(f, dur - 10, dur, 1, 0);
  const tN = at("next");
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ transform: `translateY(${interpolate(inn, [0, 1], [50, -20])}px) scale(${interpolate(inn, [0, 1], [0.94, 1])})`, opacity: inn }}>
        <Label style={{ marginBottom: 18 }}>From our deck · slide 4 · system architecture</Label>
        <Slide n={4} width={1500} local={f}
          shots={[{ at: 0, s: 1, x: 0.5, y: 0.5 }, { at: tN - 4, s: 1, x: 0.5, y: 0.5 }, { at: tN + 22, s: 1.95, x: 0.985, y: 0.97 }, { at: dur, s: 2.02, x: 0.985, y: 0.97 }]}
          boxes={[{ at: tN + 10, x: 0.703, y: 0.665, w: 0.278, h: 0.295 }]} />
      </div>
    </AbsoluteFill>
  );
};
