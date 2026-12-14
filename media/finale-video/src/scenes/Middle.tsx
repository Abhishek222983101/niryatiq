import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";
import { Browser } from "../parts";
import { Rise } from "./Story";

const abs = (k: string) => scene(k).from;
const fadeOut = (f: number, k: string, n = 10) => lin(f, scene(k).to - n, scene(k).to, 1, 0);

// ---------------------------------------------------------------- the name
export const Logo: React.FC = () => {
  const f = useCurrentFrame() + abs("logo");
  const at = wf("L08", "niryatiq") - 4;
  const letters = "NiryatIQ".split("");
  const line = lin(f, at + 14, at + 34);
  const tag = sp(f, at + 22);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: fadeOut(f, "logo", 12) }}>
      <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 230, letterSpacing: "-0.055em", color: C.text, display: "flex" }}>
        {letters.map((l, i) => {
          const p = sp(f, at + i * 2.2, { damping: 13, stiffness: 160 });
          return <span key={i} style={{ display: "inline-block", color: i >= 6 ? C.lime : C.text, transform: `translateY(${interpolate(p, [0, 1], [60, 0])}px) scale(${interpolate(p, [0, 1], [0.8, 1])})`, opacity: Math.min(1, p * 1.6) }}>{l}</span>;
        })}
      </div>
      <div style={{ width: 640 * line, height: 2, background: `linear-gradient(90deg, transparent, ${C.lime}, transparent)`, marginTop: 6 }} />
      <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 50, color: C.mute, marginTop: 26, opacity: tag, transform: `translateY(${interpolate(tag, [0, 1], [16, 0])}px)` }}>
        every document, rule and rupee for your export shipment
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the real landing page
export const Landing: React.FC = () => {
  const f = useCurrentFrame() + abs("landing");
  const S = abs("landing");
  const inn = sp(f, S, { damping: 24, stiffness: 100 });
  const len = scene("landing").to - S;
  const rate = Math.min(1.35, Math.max(0.85, 17 / (len / 30)));
  return (
    <AbsoluteFill style={{ opacity: fadeOut(f, "landing") }}>
      <div style={{ position: "absolute", left: 220, top: 110, opacity: inn, transform: `translateY(${interpolate(inn, [0, 1], [70, 0])}px)` }}>
        <Browser url="niryatiqai.vercel.app" width={1480}>
          <OffthreadVideo src={staticFile("rec/landing.mp4")} startFrom={45} playbackRate={rate} muted style={{ width: "100%", height: "100%" }} />
        </Browser>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- seven agents, lit as they are named
const AGENTS: { name: string; line: string; word: string; does: string; tag: string }[] = [
  { name: "Mailroom", line: "L11", word: "mailroom", does: "takes papers in, files each to its shipment", tag: "upload · email · WhatsApp · API" },
  { name: "Reader", line: "L12", word: "reader", does: "every field out of every paper, with its source", tag: "PDF · Excel · email · photo" },
  { name: "Examiner", line: "L13", word: "examiner", does: "one verified record, 22 checks", tag: "truth matrix · findings" },
  { name: "Customs desk", line: "L13", word: "customs", does: "HS codes, schemes, price sanity", tag: "HS model · RoDTEP · RoSCTL · DBK" },
  { name: "Clerk", line: "L14", word: "clerk", does: "writes 10 documents, reads them back", tag: "pack · exchange package" },
  { name: "Dispatcher", line: "L14", word: "dispatcher", does: "deadlines and approvals, up to a call", tag: "app → email → WhatsApp → call" },
  { name: "Archivist", line: "L14", word: "archivist", does: "remembers every shipment, answers questions", tag: "search · Ask" },
];
export const Agents: React.FC = () => {
  const f = useCurrentFrame() + abs("agents");
  const S = abs("agents");
  const head = sp(f, S + 2);
  const flow = lin(f, wf("L11", 0) - 10, wf("L14", "archivist") + 10);
  return (
    <AbsoluteFill style={{ opacity: fadeOut(f, "agents") }}>
      <div style={{ position: "absolute", left: 160, top: 130, opacity: head }}>
        <div style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.1em", color: C.mute }}>BEHIND THE VERDICT</div>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 76, letterSpacing: "-0.045em", color: C.text, marginTop: 10 }}>
          <Rise at={wf("L10", "seven") - 3}><span style={{ color: C.lime }}>Seven agents,</span></Rise>{" "}
          <Rise at={wf("L10", "small") - 2}><span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color: C.mute }}>one small export office.</span></Rise>
        </div>
      </div>
      {/* the flow line under the cards */}
      <div style={{ position: "absolute", left: 160, top: 640, width: 1600, height: 2, background: C.line }} />
      <div style={{ position: "absolute", left: 160, top: 640, width: 1600 * flow, height: 2, background: C.lime, opacity: 0.8 }} />
      {AGENTS.map((a, i) => {
        const at = wf(a.line, a.word) - 3;
        const p = sp(f, at, { damping: 16, stiffness: 150 });
        const pre = sp(f, S + 8 + i * 3, { damping: 24, stiffness: 120 });
        const lit = f >= at;
        const x = 160 + i * 232;
        return (
          <React.Fragment key={a.name}>
            <div style={{ position: "absolute", left: x, top: 330, width: 214, height: 280, borderRadius: 14, border: `1px solid ${lit ? C.lime : C.line2}`, background: lit ? "rgba(207,255,13,0.06)" : "rgba(255,255,255,0.02)", padding: "22px 20px", opacity: pre, transform: `translateY(${interpolate(p, [0, 1], [0, -14])}px)` }}>
              <div style={{ fontFamily: mono, fontSize: 15, color: lit ? C.lime : C.faint, letterSpacing: "0.08em" }}>0{i + 1}</div>
              <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 32, letterSpacing: "-0.03em", color: lit ? C.text : C.mute, marginTop: 14 }}>{a.name}</div>
              <div style={{ fontFamily: sans, fontSize: 21, lineHeight: 1.3, color: C.mute, marginTop: 12, opacity: p }}>{a.does}</div>
              <div style={{ fontFamily: mono, fontSize: 13.5, lineHeight: 1.45, color: C.faint, marginTop: 14, opacity: p }}>{a.tag}</div>
            </div>
            <div style={{ position: "absolute", left: x + 103, top: 633, width: 16, height: 16, borderRadius: 8, background: lit ? C.lime : C.ink2, border: `2px solid ${lit ? C.lime : C.line2}`, transform: `scale(${lit ? 1 + 0.4 * (1 - p) : 1})` }} />
          </React.Fragment>
        );
      })}
      {/* what goes in, what comes out */}
      <div style={{ position: "absolute", left: 160, top: 700, fontFamily: mono, fontSize: 18, color: C.mute, letterSpacing: "0.06em", opacity: lin(f, wf("L11", 0), wf("L11", 0) + 15) }}>IN ↓ &nbsp;buyer's order · invoices · packing list · supplier's bill · LC · booking · CHA checklist</div>
      <div style={{ position: "absolute", right: 160, top: 740, fontFamily: mono, fontSize: 18, color: C.lime, letterSpacing: "0.06em", opacity: lin(f, wf("L14", "clerk"), wf("L14", "clerk") + 15) }}>OUT ↓ &nbsp;Go / No-Go · fixes · 10 documents · approvals · answers</div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the rule
export const Principle: React.FC = () => {
  const f = useCurrentFrame() + abs("principle");
  const parts: [string, string, string][] = [["The AI", "reads.", "reads"], ["The code", "checks.", "checks"], ["A person", "decides.", "decides"]];
  return (
    <AbsoluteFill style={{ justifyContent: "center", paddingLeft: 220, opacity: fadeOut(f, "principle", 12) }}>
      <div style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.1em", color: C.mute, marginBottom: 30, opacity: lin(f, abs("principle"), abs("principle") + 12) }}>ONE RULE, EVERYWHERE</div>
      {parts.map(([a, b, w], i) => {
        const at = wf("L15", w) - 8;
        return (
          <div key={w} style={{ fontFamily: sans, fontWeight: 650, fontSize: 128, letterSpacing: "-0.05em", lineHeight: 1.02, color: C.text }}>
            <Rise at={at}>{a}</Rise>{" "}
            <Rise at={at + 4}><span style={{ color: i === 2 ? C.lime : C.text, fontFamily: serif, fontStyle: "italic", fontWeight: 400 }}>{b}</span></Rise>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
