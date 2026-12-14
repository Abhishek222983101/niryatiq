import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";
import { Label } from "../parts";

export const Eval: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("eval");
  const at = (k: number | string) => wf("L21", k) - S.from;
  const dur = S.to - S.from;
  const out = lin(f, dur - 10, dur, 1, 0);
  const cards = [
    { k: at("twenty-five"), big: "25/25", n: 25, small: "HS codes right on our golden product set" },
    { k: at("rupee"), big: "₹1", small: "rupee amounts match within ₹1, both corridors" },
    { k: at("sixty-four"), big: "64", n: 64, small: "browser tests passing, plus 42 unit tests" },
    { k: at("sixty-four") + 16, big: "0", small: "accessibility violations, light and dark" },
  ];
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 140, top: 210 }}>
        <Label>Measured on the prototype</Label>
        <div style={{ fontFamily: sans, fontWeight: 620, fontSize: 84, letterSpacing: "-0.035em", color: C.text, marginTop: 16, opacity: sp(f, 0), transform: `translateY(${(1 - sp(f, 0)) * 20}px)` }}>We tested all of it.</div>
      </div>
      <div style={{ position: "absolute", left: 140, right: 140, top: 470, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 24 }}>
        {cards.map((c, i) => {
          const p = sp(f, c.k - 4, { damping: 18, stiffness: 130 });
          const shown = c.n ? Math.round(lin(f, c.k - 4, c.k + 18, 0, c.n)) : null;
          const txt = c.n ? (c.big.includes("/") ? `${shown}/25` : `${shown}`) : c.big;
          return (
            <div key={i} style={{ borderTop: `2px solid ${p > 0.5 ? C.lime : C.line2}`, paddingTop: 26, opacity: 0.2 + 0.8 * p, transform: `translateY(${(1 - p) * 26}px)` }}>
              <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 108, letterSpacing: "-0.045em", color: C.text, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{txt}</div>
              <div style={{ fontFamily: sans, fontSize: 27, lineHeight: 1.3, color: C.mute, marginTop: 16, maxWidth: 360 }}>{c.small}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 140, top: 820, fontFamily: mono, fontSize: 18, letterSpacing: "0.05em", color: C.faint, opacity: lin(f, at("sixty-four") + 24, at("sixty-four") + 40) }}>
        HONEST SCOPE: 18 TARIFF LINES · 2 CORRIDORS · UNVERIFIED RATES LABELLED “ILLUSTRATIVE”
      </div>
    </AbsoluteFill>
  );
};

export const Future: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("future");
  const at = (k: number | string) => wf("L22", k) - S.from;
  const dur = S.to - S.from;
  const out = lin(f, dur - 10, dur, 1, 0);
  const nodes = [
    { k: 0, t: "Prototype today", d: "2 corridors · 18 tariff lines", now: true },
    { k: at("full"), t: "Full tariff", d: "every 8-digit line, fine-tuned classifier" },
    { k: at("live"), t: "Live rule crawlers", d: "DGFT and CBIC notices, alerts to your packs" },
    { k: at("indian"), t: "More Indian languages", d: "Tamil, Gujarati, Marathi, by text and voice" },
    { k: at("handoff"), t: "Forwarder handoff", d: "the pack flows into tools like Logi-Sys" },
  ];
  const lineP = lin(f, 6, at("handoff") + 14, 0, 1, (x) => x);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 140, top: 210 }}>
        <Label>Prototype to production</Label>
        <div style={{ fontFamily: sans, fontWeight: 620, fontSize: 84, letterSpacing: "-0.035em", color: C.text, marginTop: 16, opacity: sp(f, 0), transform: `translateY(${(1 - sp(f, 0)) * 20}px)` }}>What we build next.</div>
      </div>
      <div style={{ position: "absolute", left: 160, right: 160, top: 530 }}>
        <div style={{ position: "absolute", left: 8, right: 8, top: 9, height: 2, background: C.line2 }} />
        <div style={{ position: "absolute", left: 8, top: 9, height: 2, width: `calc(${lineP * 100}% - 16px)`, background: C.lime }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)" }}>
          {nodes.map((n, i) => {
            const p = sp(f, n.k - 3, { damping: 14, stiffness: 150 });
            return (
              <div key={i} style={{ opacity: 0.25 + 0.75 * p }}>
                <div style={{ width: 20, height: 20, borderRadius: 10, background: n.now ? C.text : C.lime, transform: `scale(${0.5 + 0.5 * p})`, boxShadow: `0 0 0 ${8 * p}px rgba(207,255,13,0.12)` }} />
                <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 32, color: C.text, marginTop: 30, letterSpacing: "-0.015em", lineHeight: 1.15, maxWidth: 300 }}>{n.t}</div>
                <div style={{ fontFamily: sans, fontSize: 23, color: C.mute, marginTop: 10, lineHeight: 1.35, maxWidth: 290 }}>{n.d}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Close: React.FC = () => {
  const f = useCurrentFrame();
  const S = scene("close");
  const at = (k: number | string) => wf("L23", k) - S.from;
  const a = sp(f, 2, { damping: 20 }), b = sp(f, at("ship") - 2, { damping: 22 }), c = sp(f, at("team") - 2, { damping: 22 });
  const team = ["Abhishek Santosh Tiwari", "Anurag Rai", "Mahesh Patil", "Vallari Panvalkar"];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 190, letterSpacing: "-0.05em", lineHeight: 0.9, color: C.text, opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>
        Niryat<span style={{ color: C.lime }}>IQ</span>
      </div>
      <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 50, color: C.mute, marginTop: 30, opacity: b, transform: `translateY(${(1 - b) * 16}px)` }}>Ship right. Claim everything. In your language.</div>
      <div style={{ display: "flex", gap: 36, marginTop: 70, opacity: c, transform: `translateY(${(1 - c) * 16}px)`, fontFamily: sans, fontSize: 26, color: C.text }}>
        {team.map((t, i) => <span key={t} style={{ opacity: 0.9 }}>{t}{i === 0 ? <span style={{ color: C.faint }}> · lead</span> : null}</span>)}
      </div>
      <div style={{ marginTop: 26, fontFamily: mono, fontSize: 19, letterSpacing: "0.05em", color: C.mute, opacity: c, display: "flex", gap: 28 }}>
        <span>TEAM PARADIGM · LOGITHON 3.0 · PS #2</span>
        <span style={{ color: C.lime }}>niryatiq-six.vercel.app</span>
        <span>github.com/Abhishek222983101/niryatiq</span>
      </div>
    </AbsoluteFill>
  );
};
