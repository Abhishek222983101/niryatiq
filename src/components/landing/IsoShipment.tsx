"use client";

/* NiryatIQ as an isometric machine (react-isokit), ported from the team's Paradigm/TESSERA hero.
   The exporter's invoice and packing list fly into the NiryatIQ engine; the engine classifies, runs the rules,
   then the pack lights up ICEGATE, DGFT and the buyer. `stage` is driven by scroll (0–3). */
import { Box, type Box3, curve, Flight, Glow, Plate, Signal } from "react-isokit";
import { Callout } from "react-isokit/drafting";
import "react-isokit/styles.css";
import "react-isokit/themes.css";

const BASE: Box3 = { x: 0, y: 0, z: 0, w: 212, d: 146, h: 8 };
const EXP: Box3 = { x: 8, y: 34, z: 8, w: 56, d: 52, h: 40 };
const TRAY: Box3 = { x: 18, y: 44, z: 48, w: 34, d: 24, h: 3 };
const DOC_A: Box3 = { x: 21, y: 46, z: 51, w: 12, d: 9, h: 2.4 };
const DOC_B: Box3 = { x: 36, y: 55, z: 51, w: 12, d: 9, h: 2.4 };
const ENG: Box3 = { x: 88, y: 44, z: 8, w: 38, d: 38, h: 54 };
const KEY: Box3 = { x: 10, y: 104, z: 8, w: 64, d: 24, h: 6 };
const EPX = 156;
const EP = { w: 44, d: 30, h: 22 };
const EPS = [
  { id: "icegate", label: "ICEGATE", y: 6, out: "bill ✓" },
  { id: "dgft", label: "DGFT", y: 50, out: "₹97,800" },
  { id: "buyer", label: "BUYER UK", y: 94, out: "0% duty" },
] as const;
const CABLE_Z = 9.4;
const cableIn = curve([EXP.x + EXP.w, 60, 16], [76, 60, CABLE_Z], [82, 63, CABLE_Z], [ENG.x, 63, CABLE_Z], 28);
const cableOut = (y: number) => curve([ENG.x + ENG.w, 63, 16], [138, 63, CABLE_Z], [146, y + 15, CABLE_Z], [EPX, y + 15, CABLE_Z], 28);
const OK = "#3fb27f";
const GREEN = "#0f7b4b";

function Doc({ b, lines = 2 }: { b: Box3; lines?: number }) {
  return (
    <Box
      {...b}
      r={1.2}
      top={
        <>
          {Array.from({ length: lines }).map((_, i) => (
            <path key={i} className="ik-detail" d={`M2 ${2.4 + i * 2.6}H${b.w - 2}`} />
          ))}
        </>
      }
    />
  );
}

const SCREEN = [
  ["standing by", "ready"],
  ["reading", "2 documents"],
  ["classified", "6109.10.00"],
  ["pack ready", "12 docs"],
] as const;

const READOUT = [
  "invoice + packing list · t-shirts → UK",
  "documents in · reading product and market",
  "tariff code picked · 20 rules running",
  "pack out · shipping bill, ₹97,800, 0% UK duty",
];

export function IsoShipment({ stage, theme }: { stage: 0 | 1 | 2 | 3; theme: "light" | "dark" }) {
  const out = stage === 3;
  return (
    <Plate
      theme={theme}
      credit={false}
      className="hero-iso"
      readout={READOUT[stage]}
      aspect={1.3}
      pad={0.02}
      fit={[BASE, EXP, ENG, [EPX + 44, 120, 30]]}
      label="An isometric machine: an exporter's invoice and packing list go into the NiryatIQ engine, which classifies the product, runs the rules and sends the readiness pack to ICEGATE, DGFT and the UK buyer."
    >
      <g>
        <Box {...BASE} r={10} />
        <Box
          {...EXP}
          r={6}
          top={
            <>
              <text className="ik-label" x={8} y={44}>
                EXPORTER
              </text>
              <circle className="ik-fill" cx={EXP.w - 8} cy={8} r={1.3} />
            </>
          }
          front={
            <>
              <rect className="ik-screen" x={6} y={6} width={44} height={22} rx={3} />
              <text className="ik-screen-text ik-dim" x={10} y={14.5} fontSize={5}>
                Tiruppur → UK
              </text>
              <text className="ik-screen-text" x={10} y={23.5} fontSize={6.2}>
                5,000 tees
              </text>
              {[0, 1, 2, 3, 4].map((k) => (
                <path key={k} className="ik-detail" d={`M${8 + k * 3.2} 32v6`} />
              ))}
            </>
          }
        />
        <Box {...TRAY} r={2} top={<rect className="ik-well" x={2.5} y={2.5} width={TRAY.w - 5} height={TRAY.d - 5} rx={1.5} />} />
        {stage === 0 && (
          <>
            <Doc b={DOC_A} />
            <Doc b={DOC_B} lines={3} />
          </>
        )}
        {stage >= 1 && <Signal key="in" points={cableIn} delay={0} duration={900} />}
        <Box
          {...ENG}
          r={6}
          top={
            <>
              <rect className="ik-well" x={5} y={5} width={ENG.w - 10} height={ENG.d - 10} rx={3} />
              <path d="M12 19.5l4.5 4.5 9.5-10" fill="none" stroke={stage >= 2 ? GREEN : "currentColor"} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} />
              <text className="ik-label" x={5} y={ENG.d - 0.5} fontSize={4.6}>
                NIRYATIQ
              </text>
            </>
          }
          front={
            <>
              <rect className="ik-screen" x={4} y={6} width={ENG.w - 8} height={20} rx={3} />
              <g key={`s-${stage}`} className="ik-enter">
                <text className="ik-screen-text ik-dim" x={8} y={14} fontSize={5}>
                  {SCREEN[stage][0]}
                </text>
                <text className="ik-screen-text" x={8} y={22} fontSize={stage === 2 ? 5.2 : 6.2} fill={stage >= 2 ? OK : undefined}>
                  {SCREEN[stage][1]}
                </text>
              </g>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <path key={k} className="ik-detail" d={`M${5 + k * 4} 32v14`} />
              ))}
            </>
          }
          side={
            <>
              <Glow on={stage > 0} className="lamp-glow">
                <circle cx={18} cy={9} r={2.4} fill={stage === 3 ? OK : stage > 0 ? "#f5b83d" : "#8a8a93"} />
              </Glow>
              {[0, 1, 2].map((k) => (
                <path key={k} className="ik-detail" d={`M6 ${18 + k * 5}h24`} />
              ))}
            </>
          }
        />
        {EPS.map((e) => (
          <g key={e.id}>
            {out && <Signal key={`out-${e.id}`} points={cableOut(e.y)} delay={0} duration={700} />}
            <Box
              x={EPX}
              y={e.y}
              z={8}
              {...EP}
              r={4}
              top={
                <>
                  <rect className="ik-well" x={22} y={5} width={19} height={14} rx={1.5} />
                  <text className="ik-label" x={5} y={25.5}>
                    {e.label}
                  </text>
                </>
              }
              front={
                <>
                  <path className="ik-detail" d="M5 7v9M8.2 7v9M11.4 7v9M14.6 7v9" />
                  <rect className="ik-screen" x={22} y={5} width={18} height={12} rx={2} />
                  <text className="ik-screen-text" x={24.5} y={13.4} fontSize={out ? 4.2 : 5.4} fill={out ? OK : undefined}>
                    {out ? e.out : "idle"}
                  </text>
                </>
              }
              side={
                <Glow on={out} className="lamp-glow">
                  <circle cx={11} cy={8.5} r={2.2} fill={out ? OK : "#8a8a93"} />
                </Glow>
              }
            />
          </g>
        ))}
        <Box
          {...KEY}
          r={6}
          top={
            <text className="ik-label" x={8} y={14.4}>
              {stage === 3 ? "PACK READY" : "CHECK SHIPMENT"}
            </text>
          }
        />
        {stage === 1 && (
          <g key="flight">
            <Flight from={[DOC_A.x, DOC_A.y, DOC_A.z]} to={[ENG.x + 12, ENG.y + 14, ENG.z + ENG.h + 2]} delay={0} duration={700} lift={30}>
              <Doc b={DOC_A} />
            </Flight>
            <Flight from={[DOC_B.x, DOC_B.y, DOC_B.z]} to={[ENG.x + 12, ENG.y + 20, ENG.z + ENG.h + 2]} delay={220} duration={700} lift={34}>
              <Doc b={DOC_B} lines={3} />
            </Flight>
          </g>
        )}
        {stage === 2 && <Callout at={[ENG.x + ENG.w, ENG.y + ENG.d, ENG.z + ENG.h - 20]} dx={34} dy={46} label="6109.10.00 · 98% sure" />}
        {stage === 3 && <Callout at={[ENG.x + ENG.w, ENG.y + ENG.d, ENG.z + ENG.h - 20]} dx={34} dy={46} label="every line cited" />}
      </g>
    </Plate>
  );
}
