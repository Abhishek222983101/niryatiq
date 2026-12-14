import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";
import { Browser } from "../parts";
import { Rise } from "./Story";

const abs = (k: string) => scene(k).from;
const fadeOut = (f: number, k: string, n = 10) => lin(f, scene(k).to - n, scene(k).to, 1, 0);
const rateFor = (k: string, win: number) => Math.min(1.25, Math.max(0.8, win / ((scene(k).to - scene(k).from) / 30)));

// ---------------------------------------------------------------- inside XportPRO: a terminal with the real answers, the panel in a stand-in ERP
const TERM: { at: [string, string]; cmd: string; out: string[] }[] = [
  { at: ["L30", "public"], cmd: "curl $NQ/shipments -H \"Authorization: Bearer $KEY\"", out: ['{ "ref": "SHP-118", "verdict": "no_go", "blockers": 5 }', '{ "ref": "SHP-119", "verdict": "checking", "blockers": 0 }', '{ "ref": "SHP-120", "verdict": "checking", "blockers": 0 }'] },
  { at: ["L30", "webhooks"], cmd: "curl $NQ/webhooks/deliveries", out: ['{ "event": "document.read", "status": "ok" }', '{ "event": "check.completed", "status": "ok" }'] },
  { at: ["L30", "mcp"], cmd: "tools/call get_shipment_status { \"ref\": \"SHP-118\" }", out: ['{ "ref": "SHP-118", "verdict": "no_go",', '  "blockers": ["Quantity: packing list says 4,800 …", …] }'] },
];
const CHIPS: [string, string][] = [["public", "REST API · OpenAPI"], ["webhooks", "Signed webhooks"], ["panel", "One-tag panel"], ["mcp", "MCP server"]];
export const Xport: React.FC = () => {
  const f = useCurrentFrame() + abs("xport");
  const S = abs("xport");
  const head = sp(f, S + 2);
  return (
    <AbsoluteFill style={{ opacity: fadeOut(f, "xport") }}>
      <div style={{ position: "absolute", left: 120, top: 110, opacity: head }}>
        <div style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.1em", color: C.mute }}>API-FIRST</div>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 72, letterSpacing: "-0.045em", color: C.text, marginTop: 8 }}>
          <Rise at={wf("L29", "inside") - 4}>Built to live inside </Rise><Rise at={wf("L29", "inside") + 2}><span style={{ color: C.lime }}>XportPRO.</span></Rise>
        </div>
      </div>
      {/* terminal */}
      <div style={{ position: "absolute", left: 120, top: 290, width: 860, height: 560, borderRadius: 14, background: "#0a0b09", border: `1px solid ${C.line2}`, padding: "26px 28px", fontFamily: mono, fontSize: 19, lineHeight: 1.55, color: C.text, opacity: sp(f, S + 6), overflow: "hidden" }}>
        <div style={{ color: C.faint, marginBottom: 12 }}>xportpro@erp ~ %</div>
        {TERM.map((t, i) => {
          const at = wf(t.at[0], t.at[1]) - 6;
          const typed = Math.floor(lin(f, at, at + 26) * t.cmd.length);
          const outOp = lin(f, at + 28, at + 36);
          if (f < at) return null;
          return (
            <div key={i} style={{ marginBottom: 16 }}>
              <div><span style={{ color: C.lime }}>$ </span>{t.cmd.slice(0, typed)}<span style={{ opacity: typed < t.cmd.length ? 1 : 0, color: C.lime }}>▍</span></div>
              {t.out.map((o, k) => <div key={k} style={{ color: "#bfc6b0", opacity: lin(f, at + 28 + k * 3, at + 36 + k * 3) * outOp }}>{o}</div>)}
            </div>
          );
        })}
      </div>
      {/* the panel inside a stand-in ERP */}
      <div style={{ position: "absolute", left: 1010, top: 290, opacity: sp(f, wf("L30", "panel") - 8), transform: `translateY(${interpolate(sp(f, wf("L30", "panel") - 8), [0, 1], [40, 0])}px)` }}>
        <Browser url="niryatiqai.vercel.app/embed" width={790}>
          <OffthreadVideo src={staticFile("rec/embed.mp4")} startFrom={60} playbackRate={0.9} muted style={{ width: "100%", height: "100%" }} />
        </Browser>
      </div>
      <div style={{ position: "absolute", left: 1010, top: 800, display: "flex", gap: 12, flexWrap: "wrap", width: 800 }}>
        {CHIPS.map(([w, label]) => {
          const p = sp(f, wf("L30", w) - 3, { damping: 14, stiffness: 170 });
          return <div key={w} style={{ fontFamily: mono, fontSize: 17, letterSpacing: "0.05em", padding: "10px 16px", borderRadius: 999, border: `1px solid ${C.lime}`, color: C.lime, background: "rgba(207,255,13,0.08)", opacity: p, transform: `scale(${interpolate(p, [0, 1], [0.85, 1])})` }}>{label}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

/** a full browser window playing one page capture (docs page, architecture page) */
export const Page: React.FC<{ k: string; src: string; url: string; inn?: number; win?: number; label: string }> = ({ k, src, url, inn = 1.2, win = 14, label }) => {
  const f = useCurrentFrame() + abs(k);
  const S = abs(k);
  const p = sp(f, S, { damping: 24, stiffness: 100 });
  return (
    <AbsoluteFill style={{ opacity: fadeOut(f, k) }}>
      <div style={{ position: "absolute", right: 64, top: 40, fontFamily: mono, fontSize: 17, letterSpacing: "0.06em", color: C.text, opacity: p }}>{label.toUpperCase()}</div>
      <div style={{ position: "absolute", left: 220, top: 92, opacity: p, transform: `translateY(${interpolate(p, [0, 1], [60, 0])}px)` }}>
        <Browser url={url} width={1480}>
          <OffthreadVideo src={staticFile(`rec/${src}.mp4`)} startFrom={Math.round(inn * 30)} playbackRate={rateFor(k, win)} muted style={{ width: "100%", height: "100%" }} />
        </Browser>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- proof
const STATS: { at: [string, string]; big: string; small: string }[] = [
  { at: ["L31", "eighty"], big: "~80k", small: "public customs rulings behind the HS model, plus India's ITC-HS 2022 lines" },
  { at: ["L31", "un"], big: "UN", small: "Comtrade data on India's exports sets the normal price range per HS code" },
  { at: ["L32", "planted"], big: "12 / 12", small: "planted mistakes caught across the sample shipments" },
  { at: ["L32", "nine"], big: "925", small: "automated tests passing, plus browser tests of the full journey" },
  { at: ["L32", "covered"], big: "7 / 7", small: "expected outputs of Problem Statement 2, each mapped to a screen and its tests" },
];
export const Proof: React.FC = () => {
  const f = useCurrentFrame() + abs("proof");
  const S = abs("proof");
  return (
    <AbsoluteFill style={{ opacity: fadeOut(f, "proof") }}>
      <div style={{ position: "absolute", left: 120, top: 110, fontFamily: sans, fontWeight: 650, fontSize: 72, letterSpacing: "-0.045em", color: C.text, opacity: sp(f, S + 2) }}>
        Real data. <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color: C.mute }}>Measured, not claimed.</span>
      </div>
      <div style={{ position: "absolute", left: 120, top: 260, width: 1680, display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 20 }}>
        {STATS.map((s, i) => {
          const p = sp(f, wf(s.at[0], s.at[1]) - 4, { damping: 16, stiffness: 150 });
          return (
            <div key={i} style={{ height: 330, borderRadius: 14, border: `1px solid ${C.line2}`, borderTop: `3px solid ${p > 0.5 ? C.lime : C.line2}`, background: "rgba(255,255,255,0.02)", padding: "30px 26px", opacity: p, transform: `translateY(${interpolate(p, [0, 1], [40, 0])}px)` }}>
              <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 78, letterSpacing: "-0.045em", color: C.text }}>{s.big}</div>
              <div style={{ fontFamily: sans, fontSize: 23, lineHeight: 1.35, color: C.mute, marginTop: 18 }}>{s.small}</div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 120, top: 640, width: 1680, height: 300, borderRadius: 14, overflow: "hidden", border: `1px solid ${C.line2}`, opacity: 0.9 * lin(f, S + 10, S + 30) }}>
        <OffthreadVideo src={staticFile("rec/proof.mp4")} startFrom={60} playbackRate={0.8} muted style={{ width: 1680, height: 945, marginTop: -120 }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(13,14,11,0) 40%, rgba(13,14,11,0.9) 100%)" }} />
        <div style={{ position: "absolute", left: 24, bottom: 18, fontFamily: mono, fontSize: 16, color: C.mute, letterSpacing: "0.06em" }}>NIRYATIQAI.VERCEL.APP/PROOF · EVERY NUMBER LINKS TO ITS TEST</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- close
export const Close: React.FC = () => {
  const f = useCurrentFrame() + abs("close");
  const S = abs("close");
  const one = wf("L33", "one"), name = wf("L33", "that's");
  const swap = sp(f, name - 6, { damping: 22, stiffness: 110 });
  const team = ["Abhishek Santosh Tiwari", "Anurag Rai", "Mahesh Patil", "Vallari Panvalkar"];
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ position: "absolute", top: 380, width: "100%", textAlign: "center", fontFamily: sans, fontWeight: 650, fontSize: 96, letterSpacing: "-0.045em", color: C.text, opacity: 1 - swap, transform: `translateY(${-swap * 40}px)` }}>
        <Rise at={S + 4}><span style={{ color: C.mute }}>12 papers.</span></Rise>{" "}
        <Rise at={one - 4}>One verified record.</Rise>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: 56, color: C.lime, marginTop: 18 }}><Rise at={wf("L33", "ships") - 4}>Shipped on time. Every rupee claimed.</Rise></div>
      </div>
      <div style={{ opacity: swap, transform: `translateY(${(1 - swap) * 30}px)`, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 190, letterSpacing: "-0.05em", lineHeight: 0.9, color: C.text }}>Niryat<span style={{ color: C.lime }}>IQ</span></div>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 46, color: C.mute, marginTop: 26 }}>every document, rule and rupee for your export shipment</div>
        <div style={{ display: "flex", gap: 36, marginTop: 64, fontFamily: sans, fontSize: 26, color: C.text, opacity: lin(f, name + 10, name + 25) }}>
          {team.map((t, i) => <span key={t} style={{ opacity: 0.9 }}>{t}{i === 0 ? <span style={{ color: C.faint }}> · lead</span> : null}</span>)}
        </div>
        <div style={{ marginTop: 24, fontFamily: mono, fontSize: 19, letterSpacing: "0.05em", color: C.mute, display: "flex", gap: 28, opacity: lin(f, name + 16, name + 30) }}>
          <span>TEAM PARADIGM · LOGITHON 3.0 · PS #2</span>
          <span style={{ color: C.lime }}>niryatiqai.vercel.app</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
