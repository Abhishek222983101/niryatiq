import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, SCENES, serif, sp, wf } from "../theme";
import { Browser } from "../parts";
import CLIPS from "../clips.json";

type Clip = { src: string; inn: number; out: number; url?: string; segs?: [number, number][] };
const CL = CLIPS as unknown as Record<string, Clip>;
const STEPS: { key: string; title: string; group: 0 | 1 }[] = [
  { key: "d-drop", title: "Drop all eight papers", group: 0 },
  { key: "d-desk", title: "The agents at work", group: 0 },
  { key: "d-nogo", title: "The verdict", group: 0 },
  { key: "d-matrix", title: "Every fact, side by side", group: 0 },
  { key: "d-source", title: "Back to the source", group: 0 },
  { key: "d-findings", title: "Five blockers, in plain words", group: 0 },
  { key: "d-accept", title: "Accept, re-check, Go", group: 0 },
  { key: "d-pack", title: "Ten documents, zero differences", group: 0 },
  { key: "d-handoff", title: "Hand off to the customs agent", group: 0 },
  { key: "d-cha", title: "The CHA's checklist, checked", group: 0 },
  { key: "d-call", title: "Approved on a phone call", group: 0 },
  { key: "d-alerts", title: "WhatsApp + email at every step", group: 0 },
  { key: "x-register", title: "Every shipment", group: 1 },
  { key: "x-inbox", title: "Inbox: filed by itself", group: 1 },
  { key: "x-docs", title: "Every paper, kept", group: 1 },
  { key: "x-timeline", title: "The audit trail", group: 1 },
  { key: "x-radar", title: "Deadline radar", group: 1 },
  { key: "x-masters", title: "Masters: typed once", group: 1 },
  { key: "x-shp119", title: "A second shipment: Hamburg", group: 1 },
  { key: "d-ask", title: "Ask your history", group: 1 },
];
const XF = 8;
const W = 1480;

const ClipView: React.FC<{ c: Clip; dur: number; first: boolean }> = ({ c, dur, first }) => {
  const f = useCurrentFrame();
  // jump cuts: the real-speed moments of a clip, back to back; speed only nudged when the voice is shorter (never above 1.25x)
  const segs = c.segs ?? [[c.inn, c.out]];
  const total = segs.reduce((a, [i, o]) => a + (o - i), 0);
  const rate = Math.min(1.25, Math.max(0.8, total / (dur / 30)));
  let acc = 0;
  return (
    <AbsoluteFill style={{ opacity: first ? 1 : lin(f, 0, XF) }}>
      {segs.map(([i, o], k) => {
        const from = Math.round((acc / rate) * 30); acc += o - i;
        const len = Math.round(((o - i) / rate) * 30);
        const last = k === segs.length - 1;
        return (
          <Sequence key={k} from={from} durationInFrames={last ? Math.max(len, dur - from + XF) : len + 6} layout="none">
            <SubClip src={c.src} inn={i} rate={rate} fadeIn={k > 0} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
const SubClip: React.FC<{ src: string; inn: number; rate: number; fadeIn: boolean }> = ({ src, inn, rate, fadeIn }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: fadeIn ? lin(f, 0, 6) : 1 }}>
      <OffthreadVideo src={staticFile(`rec/${src}.mp4`)} startFrom={Math.round(inn * 30)} playbackRate={rate} muted style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};

/** the phone on the right during the call: rings, shows what the call says, then "approved" */
const Phone: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame() + from;
  const ring = wf("L26", "calls") - 4;
  const haan = wf("L26", "haan");
  const inn = sp(f, ring - 8, { damping: 20, stiffness: 120 });
  const pulse = (k: number) => lin((f - ring + k * 10) % 30, 0, 30);
  const approved = f >= haan + 10;
  return (
    <div style={{ position: "absolute", left: 1438, top: 150, width: 380, height: 780, borderRadius: 54, background: "#0b0c0a", border: "8px solid #23241f", boxShadow: "0 40px 120px -30px rgba(0,0,0,0.9)", opacity: inn, transform: `translateX(${interpolate(inn, [0, 1], [120, 0])}px)`, overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 14, left: "50%", width: 110, height: 28, marginLeft: -55, borderRadius: 14, background: "#000" }} />
      <div style={{ position: "absolute", top: 120, width: "100%", textAlign: "center" }}>
        <div style={{ fontFamily: mono, fontSize: 15, color: C.mute, letterSpacing: "0.1em" }}>{approved ? "CALL · APPROVED" : "INCOMING CALL"}</div>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 44, color: C.text, marginTop: 14, letterSpacing: "-0.03em" }}>NiryatIQ</div>
        <div style={{ fontFamily: sans, fontSize: 20, color: C.mute, marginTop: 6 }}>SHP-118 · 2 corrections</div>
      </div>
      {!approved && [0, 1, 2].map((k) => (
        <div key={k} style={{ position: "absolute", left: 190 - 60, top: 330 - 60 + 0, width: 120, height: 120, borderRadius: 60, border: `2px solid ${C.lime}`, opacity: 1 - pulse(k), transform: `scale(${1 + pulse(k) * 1.2})` }} />
      ))}
      <div style={{ position: "absolute", left: 190 - 46, top: 284, width: 92, height: 92, borderRadius: 46, background: approved ? C.good : C.lime, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: sans, fontWeight: 700, fontSize: approved ? 46 : 34, color: C.ink }}>{approved ? "✓" : "☎"}</div>
      <div style={{ position: "absolute", left: 26, right: 26, top: 440, fontFamily: sans, fontSize: 21, lineHeight: 1.4, color: C.text }}>
        <div style={{ opacity: lin(f, ring + 10, ring + 22), background: "rgba(255,255,255,0.06)", borderRadius: 14, padding: "14px 16px" }}>“Kya main yeh 2 corrections Kumar Clearing ko bhej doon? Haan bolein, ya 1 dabayein.”</div>
        <div style={{ opacity: lin(f, haan - 2, haan + 8), background: "rgba(207,255,13,0.14)", borderRadius: 14, padding: "14px 16px", marginTop: 12, marginLeft: 70, textAlign: "right" }}>“Haan.”</div>
        <div style={{ opacity: lin(f, haan + 14, haan + 26), fontFamily: mono, fontSize: 15, color: C.good, marginTop: 16, letterSpacing: "0.04em" }}>“Ho gaya. 2 corrections Kumar Clearing ko bhej di hain.”</div>
      </div>
      <div style={{ position: "absolute", bottom: 26, width: "100%", textAlign: "center", fontFamily: mono, fontSize: 12.5, color: C.faint, letterSpacing: "0.05em", lineHeight: 1.5 }}>RECORDED IN TEST MODE: THE CALL IS SIMULATED.<br />ON LIVE IT RINGS THE EXPORTER'S PHONE.</div>
    </div>
  );
};

/** WhatsApp and email at every step (the real alert texts the app sends) */
const ALERTS = [
  { at: "whatsapp", app: "WhatsApp", text: "NiryatIQ · SHP-118: the exchange package went to Kumar Clearing. Every value comes from the verified record." },
  { at: "email", app: "Email", text: "SHP-118: exchange package for Kumar Clearing · link to the pack" },
  { at: "step", app: "WhatsApp", text: "NiryatIQ · Send Kumar Clearing 2 corrections for invoice EXP/118. Calling you now to approve." },
  { at: "slips", app: "WhatsApp", text: "NiryatIQ · SHP-118: 2 corrections sent to Kumar Clearing for invoice EXP/118. They are on the dashboard as approved." },
];
const Alerts: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame() + from;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 360, top: 170, fontFamily: sans, fontWeight: 650, fontSize: 70, letterSpacing: "-0.045em", color: C.text, width: 560, lineHeight: 1.05 }}>
        Nothing <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color: C.lime }}>slips.</span>
        <div style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.08em", color: C.mute, marginTop: 26, lineHeight: 1.6 }}>HANDOFF SENT · CORRECTIONS WAITING<br />CALL PLACED · CORRECTIONS SENT</div>
      </div>
      <div style={{ position: "absolute", left: 1020, top: 140, width: 560 }}>
        {ALERTS.map((a, i) => {
          const at = wf("L27", a.at) - 4 + i * 4;
          const p = sp(f, at, { damping: 17, stiffness: 150 });
          return (
            <div key={i} style={{ marginBottom: 18, borderRadius: 16, background: a.app === "WhatsApp" ? "#103b2a" : "#1d1f2a", border: `1px solid ${a.app === "WhatsApp" ? "rgba(63,208,143,0.35)" : "rgba(140,150,255,0.3)"}`, padding: "16px 20px", opacity: p, transform: `translateY(${interpolate(p, [0, 1], [30, 0])}px)` }}>
              <div style={{ fontFamily: mono, fontSize: 14, letterSpacing: "0.08em", color: a.app === "WhatsApp" ? C.good : "#a6adff" }}>{a.app.toUpperCase()}</div>
              <div style={{ fontFamily: sans, fontSize: 23, lineHeight: 1.35, color: C.text, marginTop: 6 }}>{a.text}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const Demo: React.FC = () => {
  const f = useCurrentFrame();
  const first = scene("d-drop");
  const last = scene("d-ask");
  const dur = last.to - first.from;
  const inn = sp(f, 0, { damping: 24, stiffness: 100 });
  const out = lin(f, dur - 10, dur, 1, 0);
  const segs = STEPS.map((s) => { const sc = SCENES.find((x) => x.key === s.key)!; return { s, from: sc.from - first.from, len: sc.to - sc.from }; });
  const cur = segs.reduce((a, s, i) => (f >= s.from ? i : a), 0);
  const seg = segs[cur];
  const since = f - seg.from;
  const key = seg.s.key;
  const narrow = false; // the recorded call already shows the in-app phone; no second phone drawn on top
  const hideWin = key === "d-alerts";
  const winW = narrow ? 1160 : W;
  const group = seg.s.group;
  const inGroup = segs.filter((x) => x.s.group === group);
  const winOp = hideWin ? lin(since, 0, 10, 1, 0) : (segs[cur - 1]?.s.key === "d-alerts" ? lin(since, 0, 10) : 1);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 220, top: 92, transform: `translateY(${interpolate(inn, [0, 1], [80, 0])}px) scale(${interpolate(inn, [0, 1], [0.95, 1])})`, transformOrigin: "50% 0%", opacity: inn * winOp }}>
        <Browser url={(CL[key]?.url ?? "niryatiqai.vercel.app/app/s/SHP-118")} width={winW}>
          {segs.map(({ s, from, len }, i) => CL[s.key] && (
            <Sequence key={s.key} from={from} durationInFrames={len + (i < segs.length - 1 ? XF : 0)} layout="none">
              <ClipView c={CL[s.key]} dur={len} first={i === 0} />
            </Sequence>
          ))}
        </Browser>
      </div>
      {key === "d-call" && <div style={{ position: "absolute", left: 220, bottom: 40, fontFamily: mono, fontSize: 15, letterSpacing: "0.06em", color: C.mute }}>RECORDED IN TEST MODE: THE CALL IS SIMULATED · ON LIVE IT RINGS THE EXPORTER’S PHONE</div>}
      {hideWin && <Alerts from={first.from} />}
      {/* step rail */}
      <div style={{ position: "absolute", left: 64, top: 120, width: 140, opacity: inn }}>
        <div style={{ fontFamily: mono, fontSize: 13, letterSpacing: "0.1em", color: C.faint, marginBottom: 10 }}>{group === 0 ? "ONE SHIPMENT" : "AROUND IT"}</div>
        {inGroup.map(({ s }) => {
          const i = segs.findIndex((x) => x.s.key === s.key);
          const on = i === cur, done = i < cur;
          return (
            <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 12, height: 34, fontFamily: mono, fontSize: 16, letterSpacing: "0.05em", color: on ? C.lime : done ? C.mute : C.faint }}>
              <span style={{ width: on ? 26 : 12, height: 2, background: on ? C.lime : done ? C.mute : C.line2 }} />
              {String(i + 1).padStart(2, "0")}
            </div>
          );
        })}
      </div>
      <div key={key} style={{ position: "absolute", right: 64, top: 40, fontFamily: mono, fontSize: 17, letterSpacing: "0.06em", color: C.text, opacity: lin(since, 0, 10), transform: `translateY(${lin(since, 0, 12, 8, 0)}px)`, display: "flex", gap: 14 }}>
        <span style={{ color: C.lime }}>{String(cur + 1).padStart(2, "0")}</span>
        <span>{seg.s.title.toUpperCase()}</span>
      </div>
    </AbsoluteFill>
  );
};
