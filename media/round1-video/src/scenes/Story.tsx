import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";
import { Label, Slide } from "../parts";

const Rise: React.FC<{ at: number; f: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, f, children, style }) => {
  const p = sp(f, at, { damping: 20, stiffness: 120 });
  return (
    <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: "0.08em", ...style }}>
      <span style={{ display: "inline-block", transform: `translateY(${interpolate(p, [0, 1], [105, 0])}%)` }}>{children}</span>
    </span>
  );
};

export const Story: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("story");
  const at = (id: string, k: number | string) => wf(id, k) - S.from;
  const dur = S.to - S.from;
  const tB = at("L02", "except");
  const leave = lin(f, tB - 6, tB + 10); // phase A steps back
  const out = lin(f, dur - 10, dur, 1, 0);

  // route geometry
  const A = { x: 1090, y: 700 }, B = { x: 1690, y: 330 }, K = { x: 1300, y: 250 };
  const path = `M ${A.x} ${A.y} Q ${K.x} ${K.y} ${B.x} ${B.y}`;
  const draw = lin(f, at("L01", "buyer") - 4, at("L01", "london") + 14);
  const len = 900;
  const q = (t: number) => ({ x: (1 - t) ** 2 * A.x + 2 * (1 - t) * t * K.x + t * t * B.x, y: (1 - t) ** 2 * A.y + 2 * (1 - t) * t * K.y + t * t * B.y });
  const dotT = lin(f, at("L01", "london"), at("L01", "london") + 50);
  const dot = q(dotT);
  const po = sp(f, at("L01", "five"), { damping: 16, stiffness: 120 });
  const ok = sp(f, at("L02", 0), { damping: 11, stiffness: 160 });

  const qs = [
    { t: "Which documents?", k: at("L02", 7) },
    { t: "Which rules?", k: at("L02", 9) },
    { t: "How much can he claim back?", k: at("L02", 11), lime: true },
  ];

  return (
    <AbsoluteFill style={{ opacity: out }}>
      {/* phase A: Ramesh and the order */}
      <AbsoluteFill style={{ opacity: interpolate(leave, [0, 1], [1, 0]), transform: `translateX(${interpolate(leave, [0, 1], [0, -40])}px)`, filter: `blur(${leave * 6}px)` }}>
        <div style={{ position: "absolute", left: 140, top: 330, width: 820 }}>
          <Label style={{ opacity: lin(f, 4, 20), marginBottom: 26 }}>Tiruppur, Tamil Nadu · garment unit</Label>
          <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 132, lineHeight: 1, letterSpacing: "-0.035em", color: C.text }}>
            <Rise f={f} at={at("L01", 0)}>Meet</Rise> <Rise f={f} at={at("L01", 1)}>Ramesh.</Rise>
          </div>
          <div style={{ marginTop: 34, fontFamily: serif, fontStyle: "italic", fontSize: 46, lineHeight: 1.2, color: C.mute, maxWidth: 680 }}>
            <Rise f={f} at={at("L01", "runs")}>He makes cotton T-shirts</Rise>
            <br />
            <Rise f={f} at={at("L01", "last")}>and just got his first order from London.</Rise>
          </div>
        </div>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          <path d={path} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={2} strokeDasharray="2 10" strokeLinecap="round" />
          <path d={path} fill="none" stroke={C.lime} strokeWidth={2.5} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} strokeLinecap="round" />
          {[{ p: A, n: "TIRUPPUR", d: "IN" }, { p: B, n: "LONDON", d: "UK" }].map((x, i) => {
            const on = sp(f, i === 0 ? at("L01", "garment") : at("L01", "london"), { damping: 12 });
            return (
              <g key={x.n} transform={`translate(${x.p.x} ${x.p.y})`} opacity={on}>
                <circle r={26 * on} fill="none" stroke="rgba(207,255,13,0.25)" strokeWidth={1.5} />
                <circle r={7} fill={i ? C.lime : C.text} />
                <text x={i ? 22 : -22} y={i ? -20 : 40} textAnchor={i ? "start" : "end"} fontFamily={mono} fontSize={18} letterSpacing="0.1em" fill={C.mute}>{x.n} · {x.d}</text>
              </g>
            );
          })}
          {dotT > 0 && dotT < 1 && <circle cx={dot.x} cy={dot.y} r={5} fill={C.lime} />}
        </svg>
        <div style={{ position: "absolute", left: 1240, top: 470, width: 400, background: C.paper, borderRadius: 12, padding: "26px 30px", boxShadow: "0 30px 80px -20px rgba(0,0,0,0.8)", transform: `translateY(${interpolate(po, [0, 1], [40, 0])}px) rotate(${interpolate(po, [0, 1], [-4, -1.5])}deg)`, opacity: po }}>
          <div style={{ fontFamily: mono, fontSize: 14, letterSpacing: "0.1em", color: "#6b6b63" }}>PURCHASE ORDER · LONDON BUYER</div>
          <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 64, letterSpacing: "-0.03em", color: C.ink, marginTop: 8 }}>5,000 pcs</div>
          <div style={{ fontFamily: sans, fontSize: 22, color: "#3c3c36", marginTop: 2 }}>Cotton knitted T-shirts · by sea</div>
          <div style={{ position: "absolute", right: -18, top: -22, width: 64, height: 64, borderRadius: 32, background: C.lime, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${ok}) rotate(${(1 - ok) * -30}deg)`, boxShadow: "0 10px 30px -8px rgba(0,0,0,0.5)" }}>
            <svg width="28" height="28" viewBox="0 0 28 28"><path d="M6 14.5l5.2 5.2L22 8.8" stroke={C.ink} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
        </div>
      </AbsoluteFill>

      {/* phase B: three questions */}
      <AbsoluteFill style={{ opacity: leave, padding: "0 140px", justifyContent: "center" }}>
        <Label style={{ marginBottom: 34 }}>Before he can ship</Label>
        {qs.map((x) => (
          <div key={x.t} style={{ fontFamily: sans, fontWeight: 600, fontSize: 104, lineHeight: 1.08, letterSpacing: "-0.035em", color: x.lime ? C.lime : C.text }}>
            <Rise f={f} at={x.k}>{x.t}</Rise>
          </div>
        ))}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const DOCS = [
  ["DGFT", "Foreign Trade Policy 2023 & Handbook of Procedures"],
  ["CBIC", "Customs Tariff of India, First Schedule"],
  ["DGFT", "RoDTEP scheme, Appendix 4R rates"],
  ["Ministry of Textiles", "RoSCTL schedule for apparel"],
  ["GSTN / CBIC", "Letter of Undertaking, form GST RFD-11"],
  ["Dept. of Commerce", "India–UK CETA: rules of origin"],
  ["Reg. (EU) 2023/956", "CBAM: iron and steel goods in scope"],
  ["CBIC", "Duty Drawback, All Industry Rates"],
  ["GOV.UK", "Get an EORI number"],
  ["DGFT", "ITC(HS) Export Policy, Schedule 2"],
];
const CHANGES = [
  ["1 Jan", "EU carbon border tax applies"],
  ["23 Feb", "RoDTEP rates halved"],
  ["15 Jul", "India–UK CETA in force"],
  ["30 Sep", "RoDTEP extended to 31 Dec"],
];

export const Chaos: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("chaos");
  const at = (k: number | string) => wf("L03", k) - S.from;
  const dur = S.to - S.from;
  const spread = lin(f, at("scattered") - 4, at("scattered") + 26);
  const strip = sp(f, at("rules") - 4, { damping: 20 });
  const out = lin(f, dur - 10, dur, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <AbsoluteFill style={{ opacity: interpolate(strip, [0, 1], [1, 0.32]) }}>
        {DOCS.map(([iss, title], i) => {
          const p = sp(f, 2 + i * 2.2, { damping: 17, stiffness: 120 });
          const a = (i * 137.5 * Math.PI) / 180;
          const r = 60 + (i % 5) * 34;
          const x = Math.min(1440, Math.max(80, 960 + Math.cos(a) * r * (1 + spread * 2.4) - 220));
          const y = Math.min(560, Math.max(150, 400 + Math.sin(a) * r * (0.6 + spread * 0.9) - 50));
          const rot = ((i * 47) % 17) - 8;
          return (
            <div key={i} style={{ position: "absolute", left: x, top: y, width: 440, padding: "18px 22px", background: C.paper, borderRadius: 10, boxShadow: "0 20px 50px -18px rgba(0,0,0,0.85)", transform: `translateY(${interpolate(p, [0, 1], [-90, 0])}px) rotate(${rot * (1 - spread * 0.4)}deg)`, opacity: p }}>
              <div style={{ fontFamily: mono, fontSize: 13, letterSpacing: "0.08em", color: "#76766d" }}>{iss.toUpperCase()}</div>
              <div style={{ fontFamily: sans, fontWeight: 550, fontSize: 23, lineHeight: 1.25, color: C.ink, marginTop: 6 }}>{title}</div>
              <div style={{ marginTop: 12, height: 6, width: "72%", borderRadius: 3, background: "#e3e3dc" }} />
              <div style={{ marginTop: 7, height: 6, width: "54%", borderRadius: 3, background: "#e9e9e2" }} />
            </div>
          );
        })}
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 140, right: 140, bottom: 170, opacity: strip, transform: `translateY(${interpolate(strip, [0, 1], [30, 0])}px)` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginBottom: 26 }}>
          <span style={{ fontFamily: sans, fontWeight: 650, fontSize: 56, letterSpacing: "-0.03em", color: C.text }}>2026</span>
          <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: 36, color: C.mute }}>the rules changed four times</span>
        </div>
        <div style={{ position: "relative", height: 2, background: C.line2 }}>
          <div style={{ height: 2, background: C.lime, width: `${lin(f, at("changed"), at("times") + 20) * 100}%` }} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", marginTop: -7 }}>
          {CHANGES.map(([d, t], i) => {
            const on = sp(f, at("changed") + i * 7, { damping: 14 });
            return (
              <div key={d} style={{ opacity: 0.25 + 0.75 * on }}>
                <div style={{ width: 12, height: 12, borderRadius: 6, background: on > 0.5 ? C.lime : C.line2, transform: `scale(${0.6 + 0.4 * on})` }} />
                <div style={{ fontFamily: mono, fontSize: 17, color: C.lime, marginTop: 18, letterSpacing: "0.06em" }}>{d.toUpperCase()}</div>
                <div style={{ fontFamily: sans, fontSize: 26, color: C.text, marginTop: 6, maxWidth: 330, lineHeight: 1.25 }}>{t}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Numbers: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("numbers");
  const at = (k: number | string) => wf("L04", k) - S.from;
  const dur = S.to - S.from;
  const inn = sp(f, 0, { damping: 22, stiffness: 110 });
  const out = lin(f, dur - 10, dur, 1, 0);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ transform: `translateY(${interpolate(inn, [0, 1], [50, -20])}px) scale(${interpolate(inn, [0, 1], [0.94, 1])})`, opacity: inn }}>
        <Label style={{ marginBottom: 18 }}>From our deck · slide 2</Label>
        <Slide n={2} width={1500} local={f}
          shots={[{ at: 0, s: 1, x: 0.5, y: 0.5 }, { at: at("only") - 10, s: 1, x: 0.5, y: 0.5 }, { at: at("only") + 14, s: 1.9, x: 0.965, y: 0.28 }, { at: dur, s: 1.96, x: 0.965, y: 0.28 }]}
          boxes={[{ at: at("percent") - 4, x: 0.746, y: 0.212, w: 0.222, h: 0.212 }]} />
      </div>
    </AbsoluteFill>
  );
};

export const PS: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("ps");
  const at = (k: number | string) => wf("L05", k) - S.from;
  const dur = S.to - S.from;
  const out = lin(f, dur - 10, dur, 1, 0);
  const hl = (word: string, k: string) => {
    const p = lin(f, at(k), at(k) + 10);
    return (
      <span style={{ color: p > 0.5 ? C.text : C.mute, backgroundImage: `linear-gradient(${C.lime}, ${C.lime})`, backgroundRepeat: "no-repeat", backgroundPosition: "0 92%", backgroundSize: `${p * 100}% 4px`, paddingBottom: 2 }}>{word}</span>
    );
  };
  const a = sp(f, 0, { damping: 22 }), b = sp(f, 6, { damping: 22 }), c = sp(f, 14, { damping: 22 });
  return (
    <AbsoluteFill style={{ padding: "0 160px", justifyContent: "center", opacity: out }}>
      <div style={{ opacity: a, transform: `translateY(${(1 - a) * 20}px)`, display: "flex", gap: 18, alignItems: "center" }}>
        <span style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.12em", color: C.ink, background: C.lime, padding: "6px 12px", borderRadius: 4 }}>PROBLEM STATEMENT #2</span>
        <span style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.12em", color: C.mute }}>LOGITHON 3.0 · SOFTLINK GLOBAL</span>
      </div>
      <div style={{ opacity: b, transform: `translateY(${(1 - b) * 24}px)`, fontFamily: sans, fontWeight: 620, fontSize: 92, lineHeight: 1.02, letterSpacing: "-0.035em", color: C.text, marginTop: 34, maxWidth: 1400 }}>
        AI-Powered Export Documentation &amp; Intelligence
      </div>
      <div style={{ opacity: c, transform: `translateY(${(1 - c) * 24}px)`, fontFamily: sans, fontSize: 40, lineHeight: 1.4, color: C.mute, marginTop: 40, maxWidth: 1420 }}>
        “An intelligent assistant to help exporters understand applicable export {hl("documentation", "documentation")}, {hl("compliance requirements", "compliance")} and relevant {hl("incentive schemes", "incentives")}.”
      </div>
      <div style={{ opacity: c, fontFamily: mono, fontSize: 16, letterSpacing: "0.08em", color: C.faint, marginTop: 28 }}>— LOGITHON 3.0 BROCHURE, PROBLEM STATEMENT #2</div>
    </AbsoluteFill>
  );
};
