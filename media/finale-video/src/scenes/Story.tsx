import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, lin, mono, sans, scene, serif, sp, wf } from "../theme";

const local = (f: number, k: string) => f - scene(k).from;
const abs = (k: string) => scene(k).from;

/** a word that rises out of a mask on a spring */
export const Rise: React.FC<{ at: number; children: React.ReactNode; style?: React.CSSProperties; cfg?: object }> = ({ at, children, style, cfg }) => {
  const f = useCurrentFrame();
  const p = sp(f, at, { damping: 20, stiffness: 120, ...cfg });
  return (
    <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", ...style }}>
      <span style={{ display: "inline-block", transform: `translateY(${interpolate(p, [0, 1], [105, 0])}%)` }}>{children}</span>
    </span>
  );
};

// ---------------------------------------------------------------- 1. Ramesh, Tiruppur → London
export const Route: React.FC = () => {
  const f = useCurrentFrame() + abs("route");
  const S = abs("route");
  const draw = lin(f, wf("L01", "london") - 6, wf("L01", "london") + 40);
  const po = sp(f, wf("L01", "five"), { damping: 15, stiffness: 150 });
  const name = sp(f, wf("L01", "ramesh") - 4);
  const city = sp(f, wf("L01", "tiruppur") - 4);
  const ax = 520, ay = 700, bx = 1420, by = 360;
  const cx = (ax + bx) / 2, cy = 150;
  const path = `M ${ax} ${ay} Q ${cx} ${cy} ${bx} ${by}`;
  const len = 1250;
  const t = draw;
  const dotX = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t ** 2 * bx;
  const dotY = (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t ** 2 * by;
  const out = lin(f, scene("route").to - 10, scene("route").to, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <svg width={1920} height={1080} style={{ position: "absolute" }}>
        <path d={path} stroke={C.line2} strokeWidth={2} fill="none" strokeDasharray="4 10" opacity={lin(f, S, S + 20)} />
        <path d={path} stroke={C.lime} strokeWidth={3} fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
        <circle cx={ax} cy={ay} r={9 * city} fill={C.lime} />
        <circle cx={ax} cy={ay} r={9 + 30 * lin(f, wf("L01", "tiruppur"), wf("L01", "tiruppur") + 30)} fill="none" stroke={C.lime} opacity={1 - lin(f, wf("L01", "tiruppur"), wf("L01", "tiruppur") + 30)} />
        <circle cx={bx} cy={by} r={9 * lin(f, wf("L01", "london") + 30, wf("L01", "london") + 40)} fill={C.text} />
        {draw > 0 && draw < 1 && <circle cx={dotX} cy={dotY} r={6} fill={C.text} />}
      </svg>
      <div style={{ position: "absolute", left: ax - 40, top: ay + 30, opacity: city, transform: `translateY(${interpolate(city, [0, 1], [14, 0])}px)` }}>
        <div style={{ fontFamily: mono, fontSize: 18, color: C.mute, letterSpacing: "0.1em" }}>TIRUPPUR · INDIA</div>
      </div>
      <div style={{ position: "absolute", left: bx - 120, top: by - 70, opacity: lin(f, wf("L01", "london") + 25, wf("L01", "london") + 40) }}>
        <div style={{ fontFamily: mono, fontSize: 18, color: C.mute, letterSpacing: "0.1em" }}>LONDON · UK</div>
      </div>
      {/* Ramesh */}
      <div style={{ position: "absolute", left: 140, top: 230, opacity: name }}>
        <div style={{ fontFamily: mono, fontSize: 17, color: C.mute, letterSpacing: "0.1em", marginBottom: 12 }}>MEET</div>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 120, letterSpacing: "-0.045em", color: C.text, lineHeight: 0.9 }}>
          <Rise at={wf("L01", "ramesh") - 4}>Ramesh</Rise>
        </div>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 40, color: C.mute, marginTop: 14 }}>
          <Rise at={wf("L01", "small") - 2}>small garment unit, Tiruppur</Rise>
        </div>
      </div>
      {/* the order */}
      <div style={{ position: "absolute", left: 1270, top: 470, width: 420, background: C.paper, borderRadius: 14, padding: "26px 30px", color: C.ink, transform: `translateY(${interpolate(po, [0, 1], [-260, 0])}px) rotate(${interpolate(po, [0, 1], [-8, 2])}deg)`, opacity: Math.min(1, po * 3), boxShadow: "0 30px 80px -20px rgba(0,0,0,0.7)" }}>
        <div style={{ fontFamily: mono, fontSize: 15, letterSpacing: "0.1em", color: "#6b6b63" }}>PURCHASE ORDER · PO-TSA-2611</div>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 64, letterSpacing: "-0.04em", marginTop: 10 }}>5,000</div>
        <div style={{ fontFamily: sans, fontSize: 26, color: "#3a3a35" }}>cotton T-shirts</div>
        <div style={{ height: 1, background: "#deded6", margin: "16px 0" }} />
        <div style={{ fontFamily: mono, fontSize: 15, color: "#6b6b63" }}>Thames Street Apparel Ltd · London</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2. twelve papers
const DOCS = ["Buyer's order", "Commercial invoice", "Packing list", "GST invoice", "Letter of credit", "Booking", "Supplier's bill", "Shipping instructions", "Shipping bill", "Certificate of origin", "LUT", "CHA checklist"];
const SPOKEN = ["order", "invoice", "packing", "gst", "letter", "booking", "supplier"];
export const Papers: React.FC = () => {
  const f = useCurrentFrame() + abs("papers");
  const S = abs("papers");
  const twelve = wf("L02", "twelve");
  const spread = sp(f, wf("L03", 0) - 4, { damping: 24, stiffness: 90 });
  const out = lin(f, scene("papers").to - 10, scene("papers").to, 1, 0);
  const lit = (i: number) => (i < 7 ? wf("L03", SPOKEN[i]) : wf("L03", "start"));
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: sans, fontWeight: 650, fontSize: 96, letterSpacing: "-0.045em", color: C.text, opacity: 1 - spread * 0.85, transform: `translateY(${-spread * 40}px)` }}>
        <Rise at={twelve - 3}><span style={{ color: C.lime }}>12</span></Rise> <Rise at={twelve + 2}>papers.</Rise> <Rise at={twelve + 6}><span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, color: C.mute }}>one shipment.</span></Rise>
      </div>
      {DOCS.map((d, i) => {
        const drop = sp(f, S + 6 + i * 4, { damping: 16, stiffness: 120 });
        const rnd = Math.sin(i * 12.9898) * 43758.5453; const r = rnd - Math.floor(rnd);
        const pileX = 960 - 170 + (r - 0.5) * 120, pileY = 520 + (i % 4) * 10 + (r - 0.5) * 40, rot = (r - 0.5) * 24;
        const col = i % 4, row = Math.floor(i / 4);
        const gx = 270 + col * 360, gy = 330 + row * 190;
        const x = interpolate(spread, [0, 1], [pileX, gx]), y = interpolate(spread, [0, 1], [pileY, gy]);
        const rr = interpolate(spread, [0, 1], [rot, 0]);
        const on = f >= lit(i) - 2 && spread > 0.5;
        const pop = sp(f, lit(i) - 2, { damping: 12, stiffness: 180 });
        return (
          <div key={d} style={{ position: "absolute", left: x, top: y - interpolate(drop, [0, 1], [500, 0]), width: 330, height: 160, borderRadius: 12, background: on ? C.paper : "#24251f", border: `1px solid ${on ? C.paper : C.line2}`, transform: `rotate(${rr}deg) scale(${on ? 1 + 0.04 * (1 - Math.abs(1 - pop)) : 1})`, opacity: Math.min(1, drop * 2), padding: "20px 24px", boxShadow: "0 24px 60px -24px rgba(0,0,0,0.8)" }}>
            <div style={{ fontFamily: mono, fontSize: 14, letterSpacing: "0.1em", color: on ? "#77776e" : C.faint }}>DOC {String(i + 1).padStart(2, "0")}</div>
            <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 30, letterSpacing: "-0.02em", color: on ? C.ink : C.mute, marginTop: 8 }}>{d}</div>
            {[0, 1, 2].map((k) => <div key={k} style={{ height: 6, width: `${80 - k * 18}%`, background: on ? "#dcdcd3" : "rgba(255,255,255,0.06)", borderRadius: 3, marginTop: 10 }} />)}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3. the same number, typed again and again → 4,800
const ROWS = [["Buyer's order", "5,000"], ["Commercial invoice", "5,000"], ["Packing list", "4,800"], ["GST invoice", "5,000"], ["Letter of credit", "5,000"], ["Shipping instructions", "5,000"]];
export const Retype: React.FC = () => {
  const f = useCurrentFrame() + abs("retype");
  const S = abs("retype");
  const again = wf("L04", "typed");
  const wrong = wf("L05", "four");
  const flag = sp(f, wf("L05", "invoice") - 2, { damping: 14, stiffness: 160 });
  const out = lin(f, scene("retype").to - 10, scene("retype").to, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 160, top: 150, fontFamily: mono, fontSize: 17, letterSpacing: "0.1em", color: C.mute }}>QUANTITY · TYPED BY HAND, PAPER AFTER PAPER</div>
      {ROWS.map(([doc, v], i) => {
        const at = again + i * 9;
        const row = sp(f, S + 4 + i * 4);
        const typed = Math.floor(lin(f, at, at + 14) * 5);
        const isBad = i === 2;
        const val = isBad && f >= wrong ? "4,800" : "5,000";
        const shown = val.slice(0, Math.max(0, typed));
        const bad = isBad && f >= wrong;
        const shake = bad ? Math.sin((f - wrong) * 1.6) * 6 * Math.max(0, 1 - (f - wrong) / 14) : 0;
        return (
          <div key={doc} style={{ position: "absolute", left: 160, top: 210 + i * 108, width: 1100, height: 86, display: "flex", alignItems: "center", gap: 30, opacity: row, transform: `translateX(${interpolate(row, [0, 1], [-40, 0]) + shake}px)`, borderBottom: `1px solid ${C.line}` }}>
            <div style={{ width: 420, fontFamily: sans, fontSize: 34, color: C.mute }}>{doc}</div>
            <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 58, letterSpacing: "-0.03em", color: bad ? C.risk : C.text, minWidth: 220 }}>
              {shown}<span style={{ opacity: typed < 5 && f > at - 6 && Math.floor(f / 8) % 2 === 0 ? 1 : 0, color: C.lime }}>|</span>
            </div>
            {bad && <div style={{ fontFamily: mono, fontSize: 18, color: C.risk, letterSpacing: "0.08em", opacity: flag }}>≠ INVOICE SAYS 5,000</div>}
          </div>
        );
      })}
      <svg width={1920} height={1080} style={{ position: "absolute", opacity: flag }}>
        <path d={`M 1300 ${210 + 108 + 43} C 1420 ${210 + 108 + 43}, 1420 ${210 + 2 * 108 + 43}, 1300 ${210 + 2 * 108 + 43}`} stroke={C.risk} strokeWidth={3} fill="none" strokeDasharray="300" strokeDashoffset={300 * (1 - flag)} />
      </svg>
      <div style={{ position: "absolute", left: 1460, top: 330, width: 330, opacity: flag, transform: `scale(${interpolate(flag, [0, 1], [0.9, 1])})` }}>
        <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 86, letterSpacing: "-0.04em", color: C.risk, lineHeight: 1 }}>200</div>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontSize: 34, color: C.mute }}>T-shirts that don't exist on one paper</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 4. what it costs
const COSTS: { word: string; big: string; small: string }[] = [
  { word: "customs", big: "Customs query", small: "the shipment is held for checks" },
  { word: "delay", big: "Days of delay", small: "detention and demurrage, per day" },
  { word: "refund", big: "GST refund stuck", small: "rejected with error SB005" },
  { word: "incentive", big: "Incentive lost", small: "RoSCTL / RoDTEP line missing" },
];
export const Cost: React.FC = () => {
  const f = useCurrentFrame() + abs("cost");
  const out = lin(f, scene("cost").to - 10, scene("cost").to, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 160, top: 190, fontFamily: sans, fontWeight: 650, fontSize: 92, letterSpacing: "-0.045em", color: C.text }}>
        <Rise at={wf("L06", "nobody") - 3}>Nobody notices.</Rise>
        <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: 64, color: C.mute, marginTop: 6 }}><Rise at={wf("L06", "until") - 2}>Until customs does.</Rise></div>
      </div>
      {COSTS.map((c, i) => {
        const p = sp(f, wf("L06", c.word) - 3, { damping: 15, stiffness: 160 });
        return (
          <div key={c.big} style={{ position: "absolute", left: 160 + i * 405, top: 560, width: 380, height: 220, borderRadius: 14, border: `1px solid ${C.line2}`, background: "rgba(255,107,90,0.06)", padding: "28px 28px", opacity: p, transform: `translateY(${interpolate(p, [0, 1], [50, 0])}px)` }}>
            <div style={{ width: 34, height: 4, background: C.risk, borderRadius: 2 }} />
            <div style={{ fontFamily: sans, fontWeight: 650, fontSize: 40, letterSpacing: "-0.03em", color: C.text, marginTop: 22 }}>{c.big}</div>
            <div style={{ fontFamily: mono, fontSize: 17, color: C.mute, marginTop: 14, lineHeight: 1.4 }}>{c.small}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 5. the problem statement, keywords lit as spoken
const PS_TEXT: { t: string; key?: string }[] = [
  { t: "How might we develop an " }, { t: "AI-powered export documentation assistant", key: "assistant" }, { t: " that " },
  { t: "understands", key: "understands" }, { t: " buyer orders, invoices, packing lists, supplier documents and other trade documents, extracts relevant information, " },
  { t: "identifies discrepancies", key: "export" }, { t: " and intelligently assists exporters in preparing accurate export documentation, including schemes and incentives, " },
  { t: "within XportPRO", key: "inside" }, { t: "?" },
];
export const PS: React.FC = () => {
  const f = useCurrentFrame() + abs("ps");
  const S = abs("ps");
  const card = sp(f, S + 2, { damping: 24, stiffness: 100 });
  const out = lin(f, scene("ps").to - 10, scene("ps").to, 1, 0);
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <div style={{ position: "absolute", left: 210, top: 170, width: 1500, opacity: card, transform: `translateY(${interpolate(card, [0, 1], [40, 0])}px)` }}>
        <div style={{ fontFamily: mono, fontSize: 18, letterSpacing: "0.1em", color: C.mute }}>LOGITHON 3.0 · PROBLEM STATEMENT 2 · SOFTLINK GLOBAL / XPORTPRO</div>
        <div style={{ fontFamily: serif, fontSize: 58, lineHeight: 1.28, color: C.text, marginTop: 34 }}>
          “{PS_TEXT.map((p, i) => {
            if (!p.key) return <span key={i} style={{ color: C.mute }}>{p.t}</span>;
            const k = lin(f, wf("L07", p.key) - 2, wf("L07", p.key) + 14);
            return <span key={i} style={{ color: C.text, backgroundImage: `linear-gradient(${C.lime}, ${C.lime})`, backgroundRepeat: "no-repeat", backgroundSize: `${k * 100}% 5px`, backgroundPosition: "0 92%" }}>{p.t}</span>;
          })}”
        </div>
      </div>
    </AbsoluteFill>
  );
};

export { local };
