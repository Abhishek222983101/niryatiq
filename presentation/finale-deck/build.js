// NiryatIQ finale deck. node build.js → NiryatIQ-LogiTHON-Finale.pptx (dark ink + lime, Instrument Serif / IBM Plex).
const pptxgen = require("pptxgenjs");
const path = require("path");
const { applyTheme } = require("/home/arch-nitro/.claude/plugins/cache/anthropic-agent-skills/document-skills/c82f95bc9d46/skills/pptx/scripts/apply_theme.js");

const OUT = "NiryatIQ-LogiTHON-Finale.pptx";
const A = (f) => path.join(__dirname, "assets", f);
const THEME = {
  name: "NiryatIQ",
  headFontFace: "Instrument Serif",
  bodyFontFace: "IBM Plex Sans",
  colors: { dk1: "0D0E0B", lt1: "F2F2EC", dk2: "17181A", lt2: "9A9C90", accent1: "CFFF0D", accent2: "FF6B5A", accent3: "3FD08F", accent4: "2C2E27", accent5: "F2B84B", accent6: "6A6C62", hlink: "CFFF0D", folHlink: "9A9C90" },
};
const HEX = { ink: "0D0E0B", panel: "17181A", line: "2C2E27", lime: "CFFF0D" };
const MONO = "IBM Plex Mono";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "NiryatIQ · LogiTHON 3.0 · PS 2";
pres.author = "Team Paradigm";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const INK = C.text1, TXT = C.background1, PANEL = C.text2, MUTED = C.background2, LIME = C.accent1, RISK = C.accent2, GOOD = C.accent3, LINE = C.accent4, WARN = C.accent5, FAINT = C.accent6;

// ------------------------------------------------------------------ layouts
const footer = [
  { text: { text: "NiryatIQ", options: { x: 0.6, y: 7.0, w: 3, h: 0.3, fontFace: MONO, fontSize: 9, color: FAINT, margin: 0, charSpacing: 1 } } },
  { text: { text: "LOGITHON 3.0 · PS 2 · TEAM PARADIGM", options: { x: 4.2, y: 7.0, w: 5, h: 0.3, fontFace: MONO, fontSize: 9, color: FAINT, margin: 0, align: "center", charSpacing: 1 } } },
];
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: HEX.ink },
  objects: [
    ...footer,
    { placeholder: { options: { name: "kicker", type: "body", x: 0.6, y: 0.42, w: 9, h: 0.3, fontFace: MONO, fontSize: 11, color: LIME, margin: 0, charSpacing: 2, valign: "middle" }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.72, w: 12.1, h: 0.95, fontFace: THEME.headFontFace, fontSize: 36, color: TXT, margin: 0, valign: "middle", align: "left" }, text: "" } },
  ],
  slideNumber: { x: 12.23, y: 7.0, w: 0.5, h: 0.3, fontFace: MONO, fontSize: 9, color: FAINT, align: "right" },
});
pres.defineSlideMaster({ title: "BLANK_DARK", background: { color: HEX.ink }, objects: [] });

// ------------------------------------------------------------------ helpers
let n = 0;
const T = (s, text, o) => s.addText(text, { isTextBox: true, margin: 0, objectName: `t${++n}`, ...o });
const R = (s, o) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { rectRadius: 0.08, objectName: `r${++n}`, ...o });
const shadow = () => ({ type: "outer", color: "000000", opacity: 0.45, blur: 18, offset: 6, angle: 90 });

function content(kicker, titleRuns, notes, section) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(kicker, { placeholder: "kicker" });
  s.addText(titleRuns, { placeholder: "title" });
  if (notes) s.addNotes(notes);
  return s;
}
const ital = (t) => ({ text: t, options: { italic: true, color: LIME } });
const plain = (t) => ({ text: t, options: {} });

/** A browser window around an app recording. aspect = h/w of the picture. */
function browser(s, x, y, w, img, url, aspect = 0.5625) {
  const bar = 0.3, h = w * aspect;
  R(s, { x, y, w, h: h + bar, fill: { color: HEX.panel }, line: { color: HEX.line, width: 0.75 }, rectRadius: 0.06, shadow: shadow() });
  ["FF6B5A", "F2B84B", "3FD08F"].forEach((c, i) => s.addShape(pres.shapes.OVAL, { x: x + 0.14 + i * 0.16, y: y + 0.1, w: 0.1, h: 0.1, fill: { color: c, transparency: 35 }, line: { type: "none" }, objectName: `d${++n}` }));
  R(s, { x: x + 0.72, y: y + 0.06, w: Math.min(3.6, w - 1.0), h: 0.18, fill: { color: HEX.ink }, line: { type: "none" }, rectRadius: 0.09 });
  T(s, url, { x: x + 0.84, y: y + 0.06, w: Math.min(3.4, w - 1.2), h: 0.18, fontFace: MONO, fontSize: 8, color: MUTED, valign: "middle" });
  s.addImage({ path: img, x: x + 0.02, y: y + bar, w: w - 0.04, h: h - 0.02, objectName: `img${++n}`, altText: url });
  return y + bar + h;
}
/** A dark motion-graphic panel (the video's own frames). */
function panel(s, x, y, w, img, aspect = 0.5) {
  R(s, { x, y, w, h: w * aspect, fill: { color: HEX.ink }, line: { color: HEX.line, width: 0.75 }, rectRadius: 0.06 });
  s.addImage({ path: img, x: x + 0.02, y: y + 0.02, w: w - 0.04, h: w * aspect - 0.04, objectName: `img${++n}` });
}
/** The journey strip across the bottom: where this slide sits in one shipment. */
const STEPS = ["READ", "CHECK", "FIX", "WRITE", "HAND OFF", "BACK-CHECK", "APPROVE"];
function journey(s, active) {
  const x0 = 0.6, w = 12.1, y = 6.55, step = w / STEPS.length;
  s.addShape(pres.shapes.LINE, { x: x0 + 0.06, y: y + 0.06, w: w - step + 0.0, h: 0, line: { color: HEX.line, width: 1 }, objectName: `l${++n}` });
  STEPS.forEach((t, i) => {
    const on = active.includes(i), done = i < Math.min(...active);
    s.addShape(pres.shapes.OVAL, { x: x0 + i * step, y, w: 0.12, h: 0.12, fill: { color: on ? HEX.lime : done ? "6A6C62" : HEX.ink }, line: { color: on ? HEX.lime : "6A6C62", width: 1 }, objectName: `o${++n}` });
    T(s, `${String(i + 1).padStart(2, "0")} ${t}`, { x: x0 + i * step + 0.2, y: y - 0.05, w: step - 0.25, h: 0.22, fontFace: MONO, fontSize: 9, color: on ? LIME : done ? MUTED : FAINT, charSpacing: 1, valign: "middle" });
  });
}
/** Code-tagged point: mono tag on the left, sentence on the right. */
function points(s, x, y, w, rows, gap = 0.62, size = 14) {
  rows.forEach(([tag, text, tone], i) => {
    const yy = y + i * gap;
    if (tag) T(s, tag, { x, y: yy + 0.02, w: 1.05, h: 0.26, fontFace: MONO, fontSize: 10, color: tone === "risk" ? RISK : tone === "good" ? GOOD : LIME, charSpacing: 1 });
    T(s, text, { x: tag ? x + 1.12 : x, y: yy, w: tag ? w - 1.12 : w, h: gap - 0.06, fontSize: size, color: TXT, valign: "top", paraSpaceAfter: 0 });
  });
}
const card = (s, x, y, w, h, fill = HEX.panel) => R(s, { x, y, w, h, fill: { color: fill }, line: { color: HEX.line, width: 0.75 }, rectRadius: 0.07 });


/** Dark table: header row in mono lime, hairline rows. hl = index of a highlighted row. */
function table(s, x, y, colW, head, rows, hl = -1, size = 11.5) {
  const b = { type: "solid", pt: 0.75, color: HEX.line };
  const cell = (t, o = {}) => ({ text: t, options: { border: [b, b, b, b], margin: [5, 8, 5, 8], valign: "middle", ...o } });
  const data = [head.map((h) => cell(h, { fontFace: MONO, fontSize: 9.5, color: LIME, fill: { color: HEX.panel }, charSpacing: 1 }))]
    .concat(rows.map((r, i) => r.map((t, j) => cell(t, { fontSize: size, color: i === hl ? INK : j === 0 ? TXT : MUTED, bold: j === 0, fill: { color: i === hl ? HEX.lime : HEX.ink } }))));
  s.addTable(data, { x, y, w: colW.reduce((a, c) => a + c, 0), colW, objectName: `tbl${++n}` });
}

// ================================================================== 1 · TITLE
{
  pres.addSection({ title: "Opening" });
  const s = pres.addSlide({ masterName: "BLANK_DARK", sectionTitle: "Opening" });
  T(s, "LOGITHON 3.0 · PROBLEM STATEMENT 2 · TEAM PARADIGM", { x: 0.7, y: 0.6, w: 8, h: 0.3, fontFace: MONO, fontSize: 11, color: LIME, charSpacing: 2 });
  T(s, [{ text: "Niryat", options: {} }, { text: "IQ", options: { color: LIME, italic: true } }], { x: 0.7, y: 1.55, w: 6.2, h: 1.6, fontFace: THEME.headFontFace, fontSize: 96, color: TXT });
  T(s, "Every document, rule and rupee for your export shipment.", { x: 0.7, y: 3.15, w: 5.4, h: 1.0, fontFace: THEME.headFontFace, italic: true, fontSize: 26, color: MUTED });
  T(s, "Reads every export paper, checks it against one verified record, writes the documents and hands them to the customs agent, inside XportPRO.", { x: 0.7, y: 4.35, w: 5.3, h: 0.95, fontSize: 14, color: TXT });
  T(s, [
    { text: "Abhishek Santosh Tiwari", options: { color: TXT } }, { text: "  lead", options: { color: FAINT } }, { text: "\nAnurag Rai  ·  Mahesh Patil  ·  Vallari Panvalkar", options: { color: TXT, breakLine: false } },
  ], { x: 0.7, y: 5.75, w: 6, h: 0.65, fontSize: 13 });
  T(s, "niryatiqai.vercel.app", { x: 0.7, y: 6.6, w: 4, h: 0.3, fontFace: MONO, fontSize: 11, color: LIME });
  browser(s, 6.55, 1.15, 6.2, A("g-landing.gif"), "niryatiqai.vercel.app");
  s.addNotes("NiryatIQ: every document, rule and rupee for your export shipment. We built it for PS 2, document understanding inside XportPRO. In the next few minutes: the problem, how it works, the product running end to end, the law behind the schemes, and how it plugs into XportPRO.");
}

// ================================================================== 2 · THE PROBLEM
{
  pres.addSection({ title: "Problem" });
  const s = content("01 · THE PROBLEM", [plain("One shipment, twelve papers, "), ital("retyped by hand")],
    "Meet Ramesh. Small garment unit in Tiruppur. A shop in London orders 5,000 cotton T-shirts. To ship them his office deals with about twelve documents. The same quantity, weight, price and HS code get typed by hand into each one. One slip, here the packing list says 4,800 while the invoice says 5,000, and the papers no longer agree.", "Problem");
  panel(s, 0.6, 1.95, 7.3, A("v-retype.gif"));
  const x = 8.35, w = 4.35;
  T(s, "RAMESH EXPORTS · TIRUPPUR", { x, y: 2.0, w, h: 0.28, fontFace: MONO, fontSize: 10, color: MUTED, charSpacing: 1 });
  T(s, "5,000 cotton T-shirts for Thames Street Apparel, London.", { x, y: 2.32, w, h: 0.8, fontFace: THEME.headFontFace, fontSize: 22, color: TXT });
  points(s, x, 3.4, w, [
    ["12", "papers for one shipment: order, invoice, packing list, LC, booking, GST invoice, supplier bill, checklist…"],
    ["BY HAND", "each one typed from the last, in Excel and email"],
    ["4,800", "one slip on the packing list, and the papers no longer agree", "risk"],
  ], 0.82, 14);
}

// ================================================================== 3 · WHAT ONE TYPO COSTS
{
  const s = content("01 · THE PROBLEM", [plain("One typo travels into "), ital("customs, the bank and GST")],
    "That one mismatch does not stay on paper. Customs raises a query and the container waits, paying detention and demurrage. The bank refuses documents that differ from the letter of credit. The IGST refund needs the invoice number to match across the shipping bill and GST return, error SB005. And an incentive line missing from the shipping bill cannot be added after the export manifest is filed.", "Problem");
  const cards = [
    ["CUSTOMS QUERY", "Shipment held for checks", "The container waits at port. Detention and demurrage run every day.", "Export procedure · CBIC"],
    ["LC REFUSAL", "Bank refuses the papers", "Data that differs from the credit is a discrepancy; payment stops.", "UCP 600 · Art. 14"],
    ["SB005", "GST refund stuck", "Invoice number differs between shipping bill and GST invoice.", "CBIC / JNCH IGST refund guide"],
    ["AFTER EGM", "Incentive lost", "A scheme missing from the shipping bill cannot be added later.", "Bangalore Customs PN 01/2021"],
  ];
  const w = 2.86, gap = 0.22;
  cards.forEach(([code, head, body, src], i) => {
    const x = 0.6 + i * (w + gap), y = 2.05;
    card(s, x, y, w, 3.9);
    T(s, code, { x: x + 0.28, y: y + 0.3, w: w - 0.5, h: 0.3, fontFace: MONO, fontSize: 11, color: RISK, charSpacing: 1 });
    T(s, head, { x: x + 0.28, y: y + 0.75, w: w - 0.5, h: 0.95, fontFace: THEME.headFontFace, fontSize: 26, color: TXT, valign: "top" });
    T(s, body, { x: x + 0.28, y: y + 1.85, w: w - 0.5, h: 1.3, fontSize: 14, color: MUTED, valign: "top" });
    T(s, src, { x: x + 0.28, y: y + 3.35, w: w - 0.5, h: 0.3, fontFace: MONO, fontSize: 9.5, color: MUTED });
  });
  T(s, "Each risk is one of the 22 rules NiryatIQ checks, and each rule cites its source.", { x: 0.6, y: 6.3, w: 12.1, h: 0.35, fontSize: 13, color: MUTED });
}

// ================================================================== 4 · PS → ANSWER
{
  pres.addSection({ title: "Our answer" });
  const s = content("02 · OUR ANSWER", [plain("One "), ital("verified record"), plain(", every paper checked against it")],
    "The problem statement asks for an assistant that understands export documents, finds discrepancies and helps prepare accurate documents, schemes included, inside XportPRO. Our answer is one verified record per shipment. Every paper is read into it, every value keeps its source, and every outgoing document is written from it.", "Our answer");
  // left: the PS
  card(s, 0.6, 1.95, 5.0, 4.35);
  T(s, "PROBLEM STATEMENT 2 · SOFTLINK GLOBAL / XPORTPRO", { x: 0.88, y: 2.2, w: 4.5, h: 0.28, fontFace: MONO, fontSize: 9, color: MUTED, charSpacing: 1 });
  T(s, [
    plain("An AI export documentation assistant that "), { text: "understands", options: { color: LIME } }, plain(" buyer orders, invoices, packing lists and supplier documents, "),
    { text: "identifies discrepancies", options: { color: LIME } }, plain(" and helps prepare "), { text: "accurate export documentation", options: { color: LIME } }, plain(", including schemes and incentives, "), { text: "within XportPRO.", options: { color: LIME } },
  ], { x: 0.88, y: 2.6, w: 4.45, h: 3.4, fontFace: THEME.headFontFace, fontSize: 22, color: TXT, valign: "top" });
  // right: flow papers → record → outputs
  const ins = ["Buyer's order", "Invoice", "Packing list", "LC", "Booking", "GST invoice", "Supplier bill (photo)", "CHA checklist"];
  ins.forEach((t, i) => { const y = 1.95 + i * 0.545; card(s, 6.0, y, 2.05, 0.42); T(s, t, { x: 6.12, y, w: 1.85, h: 0.42, fontSize: 11, color: TXT, valign: "middle" }); });
  R(s, { x: 8.45, y: 2.55, w: 1.9, h: 3.15, fill: { color: HEX.lime }, line: { type: "none" }, rectRadius: 0.1 });
  T(s, "ONE\nVERIFIED\nRECORD", { x: 8.45, y: 2.75, w: 1.9, h: 1.3, fontFace: MONO, fontSize: 13, bold: true, color: INK, align: "center", valign: "middle", charSpacing: 1 });
  T(s, "every value with the page and box it came from", { x: 8.6, y: 4.2, w: 1.6, h: 1.2, fontSize: 11, color: INK, align: "center", valign: "top" });
  const outs = [["Go / No-Go", "with the reason"], ["Problems in plain words", "and ₹ at risk"], ["10 documents", "written from the record"], ["Hand-off to the CHA", "one locked package"], ["Approvals", "app, email, phone"]];
  outs.forEach(([a, b], i) => { const y = 2.05 + i * 0.86; card(s, 10.75, y, 1.95, 0.72); T(s, a, { x: 10.87, y: y + 0.08, w: 1.75, h: 0.3, fontSize: 11, bold: true, color: TXT }); T(s, b, { x: 10.87, y: y + 0.37, w: 1.75, h: 0.28, fontSize: 10, color: MUTED }); });
  [[8.1, 8.4], [10.4, 10.7]].forEach(([a, b]) => s.addShape(pres.shapes.LINE, { x: a, y: 4.12, w: b - a, h: 0, line: { color: HEX.lime, width: 1.5, endArrowType: "triangle" }, objectName: `a${++n}` }));
}

// ================================================================== 5 · SEVEN AGENTS
{
  const s = content("03 · HOW IT WORKS", [plain("Seven agents, working like "), ital("a small export office")],
    "Behind the verdict, seven agents work like a small export office. The Mailroom takes papers in and files them. The Reader reads every field out of every paper and keeps its source. The Examiner checks the record with 22 rules. The Customs desk handles HS codes, schemes and price sanity. The Clerk writes ten documents and reads them back. The Dispatcher handles deadlines and approvals, up to a phone call. The Archivist remembers every shipment and answers questions. The AI reads; fixed rules decide.", "Our answer");
  // Native diagram of the seven agents (visible in PDF and every frame).
  const top = [
    ["01", "Mailroom", "Takes papers in from email, WhatsApp and upload; files each to its shipment", "AI only if unsure"],
    ["02", "Reader", "Pulls every value from PDF, Excel, email and photos, with the box it came from", "AI reads"],
    ["03", "Examiner", "Lines up the papers, runs 22 rules, prices each problem in rupees", "fixed rules"],
    ["04", "Customs desk", "Suggests the HS code, picks the scheme, lists shipping-bill lines", "HS model + rules"],
    ["05", "Clerk", "Writes 10 documents from the record and reads them back", "templates"],
  ];
  const cw = 1.56, cg = 0.2, cx0 = 0.6, cy = 1.95, ch = 1.95;
  top.forEach(([num, name, job, tag], i) => {
    const x = cx0 + i * (cw + cg);
    card(s, x, cy, cw, ch, i === 2 ? "1E2112" : HEX.panel);
    T(s, num, { x: x + 0.15, y: cy + 0.14, w: 0.5, h: 0.22, fontFace: MONO, fontSize: 9, color: FAINT });
    T(s, name, { x: x + 0.15, y: cy + 0.36, w: cw - 0.25, h: 0.34, fontSize: 14, bold: true, color: TXT });
    T(s, job, { x: x + 0.15, y: cy + 0.74, w: cw - 0.26, h: 0.86, fontSize: 9.5, color: MUTED, valign: "top" });
    T(s, tag, { x: x + 0.15, y: cy + ch - 0.32, w: cw - 0.25, h: 0.22, fontFace: MONO, fontSize: 8.5, color: tag === "AI reads" || tag.startsWith("AI") ? "8FB3FF" : LIME });
    if (i < top.length - 1) s.addShape(pres.shapes.LINE, { x: x + cw + 0.02, y: cy + 0.53, w: cg - 0.04, h: 0, line: { color: HEX.lime, width: 1.25, endArrowType: "triangle" }, objectName: `a${++n}` });
    s.addShape(pres.shapes.LINE, { x: x + cw / 2, y: cy + ch, w: 0, h: 0.3, line: { color: "6A6C62", width: 1, dashType: "dash" }, objectName: `v${++n}` });
  });
  const ry = cy + ch + 0.3, rw = 5 * cw + 4 * cg;
  R(s, { x: cx0, y: ry, w: rw, h: 0.7, fill: { color: HEX.lime }, line: { type: "none" }, rectRadius: 0.07 });
  T(s, [{ text: "One verified record per shipment", options: { bold: true } }, { text: "   every value and its source, every finding, every approval", options: {} }], { x: cx0 + 0.25, y: ry, w: rw - 0.4, h: 0.7, fontSize: 12.5, color: INK, valign: "middle" });
  const by = ry + 0.95, bw = (rw - cg) / 2;
  [["06", "Dispatcher", "Watches deadlines; asks for approval in the app, then email, then a phone call; hands the package to the CHA", "fixed rules + you"],
   ["07", "Archivist", "Keeps every shipment and paper searchable; answers plain-English questions with the query shown", "search + AI asks"]].forEach(([num, name, job, tag], i) => {
    const x = cx0 + i * (bw + cg);
    s.addShape(pres.shapes.LINE, { x: x + bw / 2, y: ry + 0.7, w: 0, h: 0.25, line: { color: "6A6C62", width: 1, dashType: "dash" }, objectName: `v${++n}` });
    card(s, x, by, bw, 0.95);
    T(s, num, { x: x + 0.15, y: by + 0.14, w: 0.4, h: 0.22, fontFace: MONO, fontSize: 9, color: FAINT });
    T(s, name, { x: x + 0.55, y: by + 0.1, w: 2, h: 0.3, fontSize: 14, bold: true, color: TXT });
    T(s, tag, { x: x + bw - 1.75, y: by + 0.13, w: 1.6, h: 0.24, fontFace: MONO, fontSize: 8.5, color: tag.includes("AI") ? "8FB3FF" : LIME, align: "right" });
    T(s, job, { x: x + 0.15, y: by + 0.45, w: bw - 0.3, h: 0.45, fontSize: 10, color: MUTED, valign: "top" });
  });
  const x = 9.55, w = 3.15;
  T(s, "THE RULE WE BUILT ON", { x, y: 2.0, w, h: 0.28, fontFace: MONO, fontSize: 10, color: MUTED, charSpacing: 1 });
  T(s, [plain("The AI "), ital("reads."), plain(" Fixed rules "), ital("decide.")], { x, y: 2.35, w, h: 1.0, fontFace: THEME.headFontFace, fontSize: 26, color: TXT });
  points(s, x, 3.55, w, [
    ["READ", "OCR + a language model read PDF, Excel, email, photos"],
    ["DECIDE", "22 rules, each citing UCP 600, ITC-HS, CBIC or GST law"],
    ["APPROVE", "a person accepts every fix; every click is logged"],
  ], 0.9, 13);
}

// ================================================================== 6-10 · DEMO
const U = "niryatiqai.vercel.app/app/s/SHP-118";
function demo(kicker, title, gif, url, rows, active, notes, rowsGap = 0.78) {
  const s = content(kicker, title, notes, "Live product");
  browser(s, 0.6, 1.9, 7.5, A(gif), url);
  points(s, 8.5, 2.0, 4.2, rows, rowsGap, 14);
  journey(s, active);
  return s;
}
pres.addSection({ title: "Live product" });
demo("04 · LIVE PRODUCT · SHP-118", [plain("Drop eight papers. "), ital("Every value is read with its source")], "g-drop.gif", U,
  [["FORMATS", "PDF, Excel, email and a phone photo of the supplier bill"], ["MAILROOM", "files each paper to the right shipment by itself"], ["READER", "pulls every field and keeps the page and box it came from"], ["LIVE DESK", "you watch each agent work, step by step"]], [0],
  "We drop all eight of Ramesh's papers at once: the buyer's email, the invoice, an Excel packing list, the LC, the booking, the GST invoice, and the supplier's bill, which is only a phone photo. The Mailroom files them, the Reader reads every value and keeps where it came from, and the live desk shows each agent working.");

demo("04 · LIVE PRODUCT · SHP-118", [plain("No-Go: "), ital("five blockers"), plain(", found in seconds")], "g-matrix.gif", U + "?tab=matrix",
  [["QTY-001", "Packing list says 4,800; every other paper 5,000", "risk"], ["WGT-002", "Gross weight 1,840 vs 1,480 kg: two digits swapped", "risk"], ["HSC-001", "Packing list HS 6109.90.00 vs 6109.10.00", "risk"], ["PRC-001", "LC price USD 3.40 vs invoice 3.20", "risk"], ["DOC-002", "GST invoice no. 118 vs EXP/118: IGST refund error SB005", "risk"]], [1],
  "The verdict is No-Go: five blockers, with an estimated two lakh seventeen thousand rupees at risk, and the basis is one click away. The comparison table puts every paper side by side. Here the packing list says 4,800, gross weight has two digits swapped, the HS code differs on one paper, the LC price disagrees with the invoice, and the GST invoice number would make the IGST refund fail with error SB005. Click any red cell and it opens the exact spot on the original paper.", 0.74);

demo("04 · LIVE PRODUCT · SHP-118", [plain("Each fix comes with its reason. "), ital("A person decides")], "g-accept.gif", U + "?tab=findings",
  [["LC GOVERNS", "Price follows the LC: banks check documents against it (UCP 600)"], ["COMPUTED", "Quantity: the packing list's own lines add up to 5,000"], ["YOU DECIDE", "Accept, use another value, or dismiss. Every click is logged"], ["RE-CHECK", "All rules run again after each decision → Go", "good"]], [2],
  "Each problem comes with a proposed fix and the reason: price follows the LC because the bank checks against it; quantity is what the packing list's own lines add up to. Nothing changes without a person. Accept, type another value or dismiss, and the whole check runs again. After five decisions the verdict turns Go.");

demo("04 · LIVE PRODUCT · SHP-118", [plain("Ten documents from one record. "), ital("Zero differences")], "g-pack.gif", U + "/pack",
  [["10 DOCS", "Invoice, packing list (PDF + Excel), SI, CHA sheet, GST endorsement, scheme forms, CoO, shipment advice, bill of exchange"], ["READ BACK", "196 values compared with the record: 0 differences", "good"], ["HAND OFF", "one locked package to Kumar Clearing, the CHA: shipping-bill fields, e-Sanchit list, evidence"]], [3, 4],
  "Now the Clerk writes ten documents, every one from the same verified record, then reads them back and compares 196 values: zero differences. Then one package goes to the customs agent, Kumar Clearing, with every value locked and its evidence attached. We don't file the shipping bill ourselves; the CHA does, under their licence.", 1.45);

{
  const s = content("04 · LIVE PRODUCT · THE BACK-CHECK", [plain("The CHA's checklist comes back. "), ital("NiryatIQ checks it, then calls")],
    "This is where money is usually lost. The CHA keys the shipping bill and sends a checklist. The exporter approves it by eye. NiryatIQ reads it and compares it with the verified record: the unit is KGS instead of pieces, and the RoSCTL claim line is missing, which cannot be added after the export manifest. So it calls the owner, in Hinglish, reads out the two corrections, and the owner says haan. The corrections go to the CHA by email, and WhatsApp confirms. In this recording the call runs in test mode.", "Live product");
  browser(s, 0.6, 1.9, 6.0, A("g-cha.gif"), U + "?tab=findings");
  browser(s, 6.72, 1.9, 6.0, A("g-call.gif"), U + "?tab=findings");
  points(s, 0.6, 5.6, 6.0, [["CHA-001", "Checklist says KGS; the verified record says PCS", "risk"]], 0.4, 13);
  points(s, 0.6, 6.0, 6.0, [["SCH-001", "RoSCTL claim line missing: lost after the EGM", "risk"]], 0.4, 13);
  points(s, 6.72, 5.6, 6.0, [["CALL", "Owner hears both fixes in Hinglish and says \"haan\""]], 0.4, 13);
  points(s, 6.72, 6.0, 6.0, [["SENT", "Corrections emailed to the CHA; WhatsApp confirms", "good"]], 0.4, 13);
  journey(s, [5, 6]);
}

// ================================================================== 11 · NOTHING SLIPS
{
  const s = content("04 · LIVE PRODUCT · ALERTS", [plain("App, then email, then a phone call. "), ital("Nothing slips")],
    "The Dispatcher uses the cheapest channel first: the app, then email, then a phone call. Calls go only to the registered owner number and are capped. WhatsApp and email follow every step: hand-off sent, corrections waiting, call placed, corrections sent.", "Live product");
  const lad = [["01", "IN THE APP", "Needs-your-OK card on the dashboard"], ["02", "EMAIL", "If it is still waiting"], ["03", "PHONE CALL", "Hindi or English; say \"haan\" or press 1"]];
  lad.forEach(([k, a, b], i) => {
    const x = 0.6, y = 2.0 + i * 1.38;
    card(s, x + i * 0.45, y, 5.4, 1.15, i === 2 ? HEX.panel : HEX.panel);
    T(s, k, { x: x + i * 0.45 + 0.3, y: y + 0.2, w: 0.6, h: 0.4, fontFace: MONO, fontSize: 14, color: LIME });
    T(s, a, { x: x + i * 0.45 + 1.0, y: y + 0.2, w: 4, h: 0.35, fontFace: MONO, fontSize: 12, color: TXT, charSpacing: 1 });
    T(s, b, { x: x + i * 0.45 + 1.0, y: y + 0.6, w: 4.2, h: 0.35, fontSize: 13, color: MUTED });
  });
  T(s, "Calls only the registered owner number, with a daily cap.", { x: 0.6, y: 6.15, w: 6.5, h: 0.3, fontSize: 12, color: FAINT });
  const msgs = [
    ["WHATSAPP", "SHP-118: the exchange package went to Kumar Clearing. Every value comes from the verified record."],
    ["WHATSAPP", "Send Kumar Clearing 2 corrections for invoice EXP/118. Calling you now to approve."],
    ["WHATSAPP", "SHP-118: 2 corrections sent to Kumar Clearing for invoice EXP/118."],
    ["EMAIL", "Corrections for invoice EXP/118 → Kumar Clearing, with the evidence."],
  ];
  msgs.forEach(([app, t], i) => {
    const y = 1.95 + i * 1.08, wa = app === "WHATSAPP";
    R(s, { x: 7.35, y, w: 5.35, h: 0.92, fill: { color: wa ? "103B2A" : "1D1F2A" }, line: { color: wa ? "2E7D5B" : "3C4170", width: 0.75 }, rectRadius: 0.1 });
    T(s, app, { x: 7.6, y: y + 0.1, w: 2, h: 0.24, fontFace: MONO, fontSize: 9, color: wa ? GOOD : "A6ADFF", charSpacing: 1 });
    T(s, t, { x: 7.6, y: y + 0.34, w: 4.95, h: 0.52, fontSize: 12, color: TXT, valign: "top" });
  });
}

// ================================================================== 12 · SCHEMES
{
  pres.addSection({ title: "Schemes" });
  const s = content("05 · SCHEMES AND THE LAW", [plain("The scheme follows "), ital("the HS code"), plain(", and the notification")],
    "Incentives are paid per 8-digit HS code, so we fix the HS code first. Then the law decides: apparel and made-ups, chapters 61 to 63, claim RoSCTL, which the Ministry of Textiles keeps in exclusion of RoDTEP and has extended to 31 December 2026. Every other chapter claims RoDTEP under FTP paragraph 4.54 and Appendix 4R. Drawback, under section 75 of the Customs Act, is claimed on top. CBIC Circular 55 of 2026 says the Let Export Order date decides eligibility and rate. And the claim has to be on the shipping bill: it cannot be changed after the export manifest. Every source is a live link on our proof page.", "Schemes");
  const steps = [
    ["01", "HS code first", "Same 8-digit code on every paper, valid in ITC-HS 2022", "HSC-001/002 · FTP para 4.54"],
    ["02", "Ch. 61-63 → RoSCTL", "Apparel and made-ups, in exclusion of RoDTEP; runs to 31 Dec 2026", "MoT 12015/11/2020-TTP · 12015/12/2026-TTP"],
    ["03", "Others → RoDTEP", "Rates in Appendix 4R / 4RE; para 4.55 lists who is not eligible", "FTP 4.54-4.55 · DGFT 70/2023 · 41/2026-27"],
    ["04", "Drawback on top", "Duty on inputs refunded alongside either scheme", "Customs Act s.75 · ICEGATE advisory 2024"],
    ["05", "LEO date decides", "Eligibility and rate on the Let Export Order date", "CBIC Circular 55/2026-Customs"],
    ["06", "On the shipping bill", "Declared on the SB; no change after the EGM", "Bangalore Customs PN 01/2021, 35/2021"],
  ];
  const cw = 3.92, ch = 1.62;
  steps.forEach(([k, a, b, src], i) => {
    const x = 0.6 + (i % 3) * (cw + 0.17), y = 1.95 + Math.floor(i / 3) * (ch + 0.17);
    card(s, x, y, cw, ch);
    T(s, k, { x: x + 0.25, y: y + 0.2, w: 0.5, h: 0.3, fontFace: MONO, fontSize: 11, color: LIME });
    T(s, a, { x: x + 0.7, y: y + 0.15, w: cw - 0.9, h: 0.4, fontFace: THEME.headFontFace, fontSize: 20, color: TXT });
    T(s, b, { x: x + 0.25, y: y + 0.62, w: cw - 0.45, h: 0.55, fontSize: 12, color: MUTED, valign: "top" });
    T(s, src, { x: x + 0.25, y: y + 1.22, w: cw - 0.45, h: 0.28, fontFace: MONO, fontSize: 9, color: MUTED });
  });
  const ex = [["SHP-118", "T-shirts", "6109.10.00", "RoSCTL + Drawback"], ["SHP-119", "Mini PCs", "8471.41.10", "RoDTEP + Drawback"], ["SHP-120", "Steel screws", "7318.15.00", "RoDTEP + Drawback"]];
  const rows = [[{ text: "SHIPMENT", options: { color: MUTED } }, { text: "GOODS", options: { color: MUTED } }, { text: "HS CODE", options: { color: MUTED } }, { text: "CLAIMS", options: { color: MUTED } }], ...ex.map((r) => r.map((c, j) => ({ text: c, options: { color: j === 3 ? LIME : TXT } })))];
  s.addTable(rows, { x: 0.6, y: 5.55, w: 8.4, colW: [1.4, 2.0, 2.0, 3.0], fontFace: MONO, fontSize: 10, rowH: 0.22, border: { type: "none" }, fill: { color: HEX.ink }, margin: [0.02, 0.05, 0.02, 0.0], objectName: "schemes-table" });
  card(s, 9.25, 5.55, 3.45, 0.85);
  T(s, "Every notification is a live link", { x: 9.45, y: 5.62, w: 3.1, h: 0.3, fontSize: 12, bold: true, color: TXT });
  T(s, "niryatiqai.vercel.app/proof#schemes", { x: 9.45, y: 5.95, w: 3.1, h: 0.3, fontFace: MONO, fontSize: 9.5, color: LIME });
}

// ================================================================== 13 · AROUND THE SHIPMENT
{
  pres.addSection({ title: "Around it" });
  const s = content("06 · AROUND EVERY SHIPMENT", [plain("Deadlines, audit trail, inbox and answers, "), ital("in one place")],
    "Around each shipment: the deadline radar watches the SI cut-off, the LC dates and the nine months to realise export proceeds, and escalates as they get close. The timeline records every step by every agent and every person, a full audit trail. The inbox files email, WhatsApp and uploads to the right shipment. And Ask answers questions about your own history in plain English, with the exact query shown.", "Around it");
  const g = [["g-radar.gif", "Deadline radar", "SI cut-off, LC dates, 9-month realisation", "app/radar"], ["g-timeline.gif", "Audit trail", "Every step by every agent and person", "app/s/SHP-118?tab=timeline"], ["g-inbox.gif", "Inbox", "Email, WhatsApp, uploads: filed by themselves", "app/inbox"], ["g-ask.gif", "Ask", "Plain-English questions, the exact query shown", "app/ask"]];
  const w = 2.86, gap = 0.22;
  g.forEach(([img, a, b, url], i) => {
    const x = 0.6 + i * (w + gap);
    const yb = browser(s, x, 2.05, w, A(img), "niryatiqai.vercel.app/" + url);
    T(s, a, { x, y: yb + 0.25, w, h: 0.4, fontFace: THEME.headFontFace, fontSize: 22, color: TXT });
    T(s, b, { x, y: yb + 0.68, w, h: 0.55, fontSize: 13, color: MUTED, valign: "top" });
  });
  T(s, "Masters keep company details, products, LCs and licences, so nobody types them twice.", { x: 0.6, y: 5.95, w: 12.1, h: 0.35, fontSize: 13, color: MUTED });
}

// ================================================================== 14 · XPORTPRO
{
  pres.addSection({ title: "XportPRO" });
  const s = content("07 · INSIDE XPORTPRO", [plain("API-first: it plugs into "), ital("XportPRO"), plain(" four ways")],
    "NiryatIQ is built to live inside XportPRO, not to replace it. XportPRO can call the REST API with an OpenAPI spec, receive signed webhooks when a verdict changes, drop our panel into its own order screen with one tag, or let its AI assistant use our MCP server. The integration guide is ten copy-paste commands.", "XportPRO");
  const four = [["REST API", "OpenAPI 3.1 spec, API keys, idempotent uploads"], ["WEBHOOKS", "Signed events when a document is read or a check completes"], ["ONE-TAG PANEL", "Our verdict inside XportPRO's own order screen"], ["MCP SERVER", "XportPRO's AI assistant can ask \"is SHP-118 blocked?\""]];
  four.forEach(([a, b], i) => {
    const y = 1.95 + i * 1.05;
    card(s, 0.6, y, 5.2, 0.9);
    T(s, a, { x: 0.85, y: y + 0.14, w: 4.8, h: 0.28, fontFace: MONO, fontSize: 11, color: LIME, charSpacing: 1 });
    T(s, b, { x: 0.85, y: y + 0.45, w: 4.8, h: 0.35, fontSize: 13, color: TXT });
  });
  T(s, "Integration guide: 10 copy-paste commands at /docs/xportpro", { x: 0.6, y: 6.2, w: 5.2, h: 0.3, fontFace: MONO, fontSize: 10, color: MUTED });
  browser(s, 6.2, 1.95, 6.5, A("g-embed.gif"), "acme-erp · niryatiqai.vercel.app/embed");
}

// ================================================================== 15 · ARCHITECTURE
{
  pres.addSection({ title: "Proof" });
  const s = content("08 · ARCHITECTURE", [plain("A live system, "), ital("open to inspect")],
    "The architecture page is the system running live: each module lights up when its agent actually runs. One Postgres database holds the truth record, the job queue and an append-only audit log. Reading uses OCR plus a language model; deciding uses 22 fixed rules. Our own HS model suggests codes. Twilio handles calls and WhatsApp.", "Proof");
  browser(s, 0.6, 1.9, 7.5, A("g-arch.gif"), "niryatiqai.vercel.app/architecture");
  points(s, 8.75, 2.0, 3.95, [
    ["APP", "Next.js 16 on Vercel; the same API serves the app, the panel and XportPRO"],
    ["DATA", "Postgres (Neon): one record per shipment, job queue, append-only audit log"],
    ["MODELS", "OCR + a language model to read; niryat-hs-v1 to suggest HS codes"],
    ["CHANNELS", "Twilio voice and WhatsApp, email"],
  ], 0.95, 13);
}

// ================================================================== AI AND MODELS
{
  const s = content("09 · AI AND MODELS", [plain("Where the AI works, "), ital("and where it doesn't")],
    "Here is exactly where AI is used. Models only read: they turn a PDF, a spreadsheet, an email or a phone photo into values, and every value must be found on the page or it is flagged. Our own HS model suggests the code. Everything that decides, the rules, the money, the documents and the approval, is plain code you can test. On the phone, a yes or press 1 becomes one single-use approval; no model decides that.", "Proof");
  table(s, 0.6, 1.95, [1.7, 5.6, 3.0], ["STEP", "MODEL OR METHOD", "WHAT YOU SEE"], [
    ["Sort papers", "Keyword signals first; a language model only when confidence is below 0.70", "Each paper filed to its shipment"],
    ["Read values", "PDF text layer, Excel cells, email body, photo OCR (tesseract.js); Groq gpt-oss-120b for text, qwen3.8-27b for images, strict JSON schema", "Every value with the box it came from"],
    ["Check", "No AI: line alignment, 22 rules, which paper governs, arithmetic", "A verdict per cell; findings with ₹ at risk"],
    ["HS code", "niryat-hs-v1, our model: bge-small fine-tuned on ~80,000 public customs rulings; abstains when unsure; keyword fallback", "Top three codes with confidence"],
    ["Write", "No AI: templates filled from the verified record", "10 documents, read back to 0 differences"],
    ["Approve", "No AI decides: \"haan\" or press 1 becomes one single-use approval", "A logged yes, with the channel"],
    ["Ask", "A model turns the question into a checked filter; SQL answers it", "The answer, with the query shown"],
  ], -1, 11);
  T(s, "A value the Reader cannot point to on its page is marked ungrounded and is never verified automatically.", { x: 0.6, y: 6.45, w: 12.1, h: 0.3, fontSize: 12, color: LIME });
}

// ================================================================== 16 · PROOF
{
  const s = content("10 · PROOF", [plain("Measured, "), ital("not claimed")],
    "Every number on our proof page is written by a command you can run. Seven of seven planted mistakes caught, and no false alarms on three clean shipments. 925 automated tests, plus browser tests of the full journey. Every line of the problem statement is mapped to a screen and the tests that prove it. Our HS model was trained on real public customs rulings and tested on newer rulings it never saw: right first time 38.4 percent, in the top three 58.2 percent, ahead of the simpler baselines. It only suggests.", "Proof");
  const stats = [["7 / 7", "planted mistakes caught; 0 false alarms on 3 clean shipments"], ["925", "automated tests passing, plus browser tests of the full journey"], ["24", "PS 2 lines, each mapped to its screen and its tests"], ["22", "rules, each citing its source"]];
  const w = 2.86, gap = 0.22;
  stats.forEach(([big, small], i) => {
    const x = 0.6 + i * (w + gap);
    card(s, x, 1.95, w, 2.1);
    T(s, big, { x: x + 0.28, y: 2.1, w: w - 0.5, h: 0.95, fontFace: THEME.headFontFace, fontSize: 54, color: i === 0 ? LIME : TXT });
    T(s, small, { x: x + 0.28, y: 3.1, w: w - 0.5, h: 0.8, fontSize: 13, color: MUTED, valign: "top" });
  });
  card(s, 0.6, 4.25, 12.1, 2.1);
  T(s, "HS CODE MODEL · niryat-hs-v1", { x: 0.88, y: 4.42, w: 5, h: 0.28, fontFace: MONO, fontSize: 10, color: LIME, charSpacing: 1 });
  T(s, [{ text: "38.4%", options: { color: TXT } }, { text: "  right first time    ", options: { color: MUTED, fontSize: 14, fontFace: THEME.bodyFontFace } }, { text: "58.2%", options: { color: TXT } }, { text: "  in the top three", options: { color: MUTED, fontSize: 14, fontFace: THEME.bodyFontFace } }], { x: 0.88, y: 4.78, w: 7.2, h: 0.75, fontFace: THEME.headFontFace, fontSize: 40 });
  T(s, "6-digit HS, tested on 2,534 rulings dated after the training data. Baselines: TF-IDF 34.4%, frozen embeddings 31.3%. It only suggests.", { x: 0.88, y: 5.6, w: 7.2, h: 0.6, fontSize: 12, color: MUTED, valign: "top" });
  T(s, "REAL PUBLIC DATA", { x: 8.45, y: 4.42, w: 4, h: 0.28, fontFace: MONO, fontSize: 10, color: MUTED, charSpacing: 1 });
  T(s, [
    { text: "~80,000 US CBP customs rulings collected (25,892 used to train)", options: { breakLine: true } },
    { text: "WCO HS 2022 nomenclature", options: { breakLine: true } },
    { text: "India ITC-HS 2022, 8-digit lines", options: { breakLine: true } },
    { text: "UN Comtrade price ranges per HS code", options: {} },
  ], { x: 8.45, y: 4.75, w: 4.05, h: 1.5, fontSize: 12, color: TXT, paraSpaceAfter: 4, valign: "top" });
}

// ================================================================== GUARDRAILS
{
  const s = content("10 · GUARDRAILS", [plain("Nothing moves "), ital("without a person")],
    "The guardrails, in plain words. Every value has evidence or is flagged. One approval allows one action, once, and is logged with how it was given. Calls go only to the registered owner number with a daily cap, and email only to an allow-list. Rates we have not verified say so on screen. If the network or the model provider fails, recorded answers keep the demo honest and working. And our own host screen uses only the public API, which proves XportPRO can do the same.", "Proof");
  const g = [
    ["Evidence or a flag", "Every value points to its page and box. One it cannot point to is flagged, never auto-verified."],
    ["One approval, one action", "Single use, expiring, logged with the channel: app, email or phone call."],
    ["Calls and email fenced", "Calls only to the registered owner number, with a daily cap. Email only to an allow-list."],
    ["Honest numbers", "Rates and costs not yet checked show verified:false. /proof reads from report files only."],
    ["Works if the network doesn't", "Recorded model answers replay, so the flow never depends on venue Wi-Fi."],
    ["Integration is a contract", "Our host screen uses only the public API: the same one XportPRO would use."],
  ];
  const w = 3.9, h = 1.9, gx = 0.2, gy = 0.22;
  g.forEach(([head, body], i) => {
    const x = 0.6 + (i % 3) * (w + gx), y = 1.95 + Math.floor(i / 3) * (h + gy);
    card(s, x, y, w, h);
    T(s, head, { x: x + 0.28, y: y + 0.25, w: w - 0.5, h: 0.4, fontSize: 16, bold: true, color: TXT });
    T(s, body, { x: x + 0.28, y: y + 0.75, w: w - 0.5, h: 1.0, fontSize: 13, color: MUTED, valign: "top" });
  });
  T(s, "Re-check after each decision: p95 24 ms over 30 runs. Not yet measured: reading accuracy on live model answers (the pipeline is proven with recorded answers).", { x: 0.6, y: 6.3, w: 12.1, h: 0.5, fontSize: 12, color: MUTED });
}

// ================================================================== 17 · HONEST LIMITS + NEXT
{
  const s = content("11 · WHERE WE STAND", [plain("What is real today, and "), ital("what comes next")],
    "We want to be straight about what is real. The whole journey runs live, every rule cites its source, and every number on the proof page comes from a test run. Scheme rates, exchange rates and cost constants are placeholders, marked verified false in the app. The sample shipments are synthetic with planted errors, because real export papers are confidential; the training data is real. The HS model suggests only. Next: load the notified rate schedules, add the remaining eligibility checks, host the HS model, and pilot with real exporters through XportPRO.", "Proof");
  const col = (x, head, rows, tone) => {
    card(s, x, 1.95, 5.95, 4.4);
    T(s, head, { x: x + 0.3, y: 2.15, w: 5.4, h: 0.3, fontFace: MONO, fontSize: 11, color: tone, charSpacing: 1 });
    T(s, rows.map((r, i) => ({ text: r, options: { bullet: { indent: 14 }, breakLine: i < rows.length - 1 } })), { x: x + 0.3, y: 2.6, w: 5.4, h: 3.6, fontSize: 14, color: TXT, paraSpaceAfter: 9, valign: "top" });
  };
  col(0.6, "REAL TODAY", [
    "The full journey runs live: read, check, fix, write, hand off, back-check, approve",
    "22 rules, each with its legal or arithmetic source",
    "Every number on /proof is written by a test run",
    "Calls, WhatsApp and email work end to end (demo call in test mode)",
    "Placeholder rates, FX and cost constants are marked verified:false in the app",
  ], GOOD);
  col(6.75, "NEXT", [
    "Load the notified schedules: RoSCTL, Appendix 4R / 4RE, Drawback AIR",
    "Para 4.55 eligibility checks and per-unit value caps",
    "Host the HS model as a service (the live site uses a keyword fallback)",
    "Pilot with real exporters through XportPRO",
    "Sample shipments are synthetic with planted errors; the training data is real",
  ], LIME);
}

// ================================================================== MARKET
{
  pres.addSection({ title: "Business" });
  const s = content("12 · MARKET AND COMPETITION", [plain("Everyone else checks by eye, "), ital("or not at all")],
    "Who else solves this? Government portals give the rules and take the filing, but never check your papers against each other. The customs agent checks by eye, late, after the papers are made. Chatbots and OCR tools read text but don't know export rules, give no source and hand nothing off. Export software like XportPRO runs the shipment but trusts whatever was typed. NiryatIQ reads, checks against one record and the law, writes the documents and hands them off, inside XportPRO. It stays advisory: the CHA still files.", "Business");
  table(s, 0.6, 1.95, [2.35, 2.6, 3.0], ["OPTION", "WHAT IT DOES", "WHAT IT MISSES"], [
    ["DGFT / ICEGATE portals", "Official rules and filing", "Never checks your papers against each other"],
    ["CHA and consultants", "Expert filing", "Check by eye, late, after the papers exist"],
    ["Chatbots and OCR tools", "Read text", "No export rules, no source, no hand-off"],
    ["Export ERPs (XportPRO, Logi-Sys)", "Run the shipment, store documents", "Trust whatever was typed"],
    ["NiryatIQ", "Reads, checks against one record and the law, writes, hands off", "Advisory: the CHA still files"],
  ], 4, 12);
  card(s, 8.85, 1.95, 3.85, 4.45);
  T(s, "Where we fit", { x: 9.13, y: 2.15, w: 3.3, h: 0.4, fontSize: 18, bold: true, color: TXT });
  T(s, "Inside XportPRO, between the buyer's order and the CHA's filing.", { x: 9.13, y: 2.6, w: 3.3, h: 0.7, fontSize: 13, color: MUTED });
  const usp = ["Back-checks the CHA's checklist before filing", "Every value has a source; every rule a citation", "₹ at risk on every problem", "Phone approval in Hinglish", "API-first: REST, webhooks, panel, MCP"];
  T(s, usp.map((r, i) => ({ text: r, options: { bullet: { indent: 14 }, breakLine: i < usp.length - 1 } })), { x: 9.13, y: 3.4, w: 3.35, h: 2.85, fontSize: 13, color: TXT, paraSpaceAfter: 8, valign: "top" });
}

// ================================================================== IMPACT + BUSINESS MODEL
{
  const s = content("13 · IMPACT AND BUSINESS MODEL", [plain("Sold inside XportPRO, "), ital("paid for by one saved mistake")],
    "The business model is simple. We sell through XportPRO as an add-on, so exporters don't sign up for anything new. Pricing would fit XportPRO's own plans: today they charge about 25 thousand rupees a year for small exporters, 50 thousand for larger ones, or 100 rupees a shipment; our price is to be agreed with Softlink. Running cost stays low because models only read; rules, documents and approvals are plain code, and a phone approval costs about four rupees a minute. The impact: mistakes caught before the bank and before customs, and every scheme claimed before the EGM closes.", "Business");
  const left = [
    ["Channel", "An add-on inside XportPRO. No new sign-up for exporters."],
    ["Pricing", "Per shipment, to fit XportPRO's plans (₹25k a year small, ₹50k larger, or ₹100 a shipment today). Ours to be agreed with Softlink."],
    ["Cost to run", "Models only read; rules, documents and approvals are plain code. Serverless hosting. A phone approval costs about ₹4 a minute."],
  ];
  left.forEach(([h, b], i) => {
    const y = 1.95 + i * 1.5;
    card(s, 0.6, y, 5.9, 1.35);
    T(s, h, { x: 0.88, y: y + 0.18, w: 5.3, h: 0.35, fontSize: 15, bold: true, color: LIME });
    T(s, b, { x: 0.88, y: y + 0.55, w: 5.4, h: 0.75, fontSize: 12.5, color: TXT, valign: "top" });
  });
  card(s, 6.8, 1.95, 5.9, 4.35, "1E2112");
  T(s, "Impact", { x: 7.08, y: 2.15, w: 5, h: 0.4, fontSize: 18, bold: true, color: TXT });
  points(s, 7.08, 2.7, 5.4, [
    ["MONEY", "Catch the mismatch before the bank (65-80% of LC sets are refused first time, ICC) and before customs (SB005: ₹1,000 per shipping bill)"],
    ["CLAIMS", "Every scheme on the shipping bill before the EGM closes"],
    ["PEOPLE", "Owners approve by phone in Hinglish, from the factory floor"],
    ["PAPER", "One digital package to the CHA instead of re-printed, re-couriered sets"],
  ], 0.86, 12.5);
  T(s, "In a pilot we would measure: errors fixed before the CHA, refusals avoided, time from last paper to hand-off.", { x: 0.6, y: 6.45, w: 12.1, h: 0.3, fontSize: 12, color: MUTED });
}

// ================================================================== WHY NEW + TEAM
{
  const s = content("14 · WHY IT'S NEW, AND OUR TEAM", [plain("Checked before filing, "), ital("not after the refusal")],
    "What is new: we check the customs agent's checklist on the way back, before anything is filed. One record sits behind all ten documents, with every value traced to its paper and every rule to its law. And approval comes by phone, in Hinglish, single use and logged. Our team: Abhishek leads AI, models and the rules engine; Anurag does the backend, data and testing; Mahesh the web app, design and demo; Vallari the research, deck and video. Next: a pilot on real exporter papers through XportPRO.", "Business");
  card(s, 0.6, 1.95, 5.9, 4.4);
  T(s, "What is new", { x: 0.88, y: 2.15, w: 5, h: 0.4, fontSize: 18, bold: true, color: TXT });
  points(s, 0.88, 2.7, 5.4, [
    ["BACK", "We check the CHA's checklist on the way back, before filing"],
    ["ONE", "One record behind all ten documents; every value traced to its paper, every rule to its law"],
    ["PHONE", "Approval by phone in Hinglish: single use, logged"],
  ], 0.95, 14);
  T(s, "Next", { x: 0.88, y: 5.4, w: 5, h: 0.3, fontSize: 13, bold: true, color: LIME });
  T(s, "Pilot on real exporter papers through XportPRO · verified rate schedules · hosted HS model · WhatsApp intake in production", { x: 0.88, y: 5.7, w: 5.4, h: 0.55, fontSize: 11.5, color: MUTED });
  const team = [["Abhishek Santosh Tiwari", "Team lead · AI/ML, models and rules engine"], ["Anurag Rai", "Backend, data and testing"], ["Mahesh Patil", "Web app, UI/UX and demo"], ["Vallari Panvalkar", "Research, deck and pitch video"]];
  team.forEach(([nm, role], i) => {
    const y = 1.95 + i * 1.1;
    card(s, 6.8, y, 5.9, 0.95);
    T(s, nm, { x: 7.08, y: y + 0.14, w: 5.3, h: 0.36, fontSize: 16, bold: true, color: TXT });
    T(s, role, { x: 7.08, y: y + 0.52, w: 5.3, h: 0.3, fontSize: 12, color: MUTED });
  });
}

// ================================================================== 18 · FULL WALKTHROUGH (video)
{
  pres.addSection({ title: "Close" });
  const s = content("15 · THE FULL WALKTHROUGH", [plain("See it run, "), ital("end to end")],
    "Video slide. In Google Slides: Insert, Video, Google Drive, and pick niryatiq-finale.mp4 (6 min 35 s). Place it over the frame on this slide and set it to play on click. The picture underneath is the poster frame.", "Close");
  panel(s, 1.97, 1.85, 9.4, A("s-logo.png"));
  T(s, "6 MIN 35 S · NARRATED · ONE SHIPMENT FROM DROP TO PHONE APPROVAL", { x: 1.97, y: 6.62, w: 9.4, h: 0.26, fontFace: MONO, fontSize: 10, color: MUTED, align: "center", charSpacing: 1 });
}

// ================================================================== 19 · CLOSE (with the product demo at 3x)
{
  const s = pres.addSlide({ masterName: "BLANK_DARK", sectionTitle: "Close" });
  T(s, [{ text: "12 papers. ", options: { color: MUTED } }, { text: "One verified record.", options: { color: TXT } }], { x: 0.6, y: 0.45, w: 12, h: 0.8, fontFace: THEME.headFontFace, fontSize: 44 });
  T(s, "Shipped on time. Every rupee claimed.", { x: 0.6, y: 1.2, w: 9, h: 0.5, fontFace: THEME.headFontFace, italic: true, fontSize: 24, color: LIME });
  panel(s, 0.6, 1.9, 8.6, A("g-demo3x.gif"), 0.5625);
  T(s, "The product, end to end, at 3x speed", { x: 0.6, y: 6.8, w: 8.6, h: 0.3, fontFace: MONO, fontSize: 10, color: MUTED });
  card(s, 9.55, 1.9, 3.15, 3.75);
  s.addImage({ path: A("qr.png"), x: 9.9, y: 2.15, w: 2.45, h: 2.45, objectName: "qr", altText: "QR code to niryatiqai.vercel.app" });
  T(s, "niryatiqai.vercel.app", { x: 9.7, y: 4.75, w: 2.85, h: 0.3, fontFace: MONO, fontSize: 11, color: LIME, align: "center" });
  T(s, "/proof  ·  /docs/xportpro", { x: 9.7, y: 5.1, w: 2.85, h: 0.3, fontFace: MONO, fontSize: 9, color: MUTED, align: "center" });
  T(s, [
    { text: "Abhishek Santosh Tiwari", options: { color: TXT, breakLine: true } },
    { text: "Anurag Rai", options: { color: TXT, breakLine: true } }, { text: "Mahesh Patil", options: { color: TXT, breakLine: true } }, { text: "Vallari Panvalkar", options: { color: TXT, breakLine: true } },
    { text: "Team Paradigm", options: { color: FAINT } },
  ], { x: 9.6, y: 5.85, w: 3.1, h: 1.25, fontSize: 11.5, valign: "top" });
  s.addNotes("Here is the whole product once more at three times speed while we take questions: papers in, No-Go with five blockers, fixes accepted, ten documents, hand-off to the CHA, the checklist back-check and the phone approval. Everything is live at niryatiqai.vercel.app. Thank you.");
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
