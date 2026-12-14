/** "How this page works": one entry per host-shell page. Plain words; each step is a click and what you will see. */
export type Guide = { title: string; proves: string; steps: { click: string; see: string }[]; covers: string[]; links: { label: string; href: string }[] };

const G: { match: (p: string) => boolean; guide: Guide }[] = [
  { match: (p) => p === "/app", guide: {
    title: "The register", proves: "Every shipment, its stage, and whether it can go yet.",
    steps: [{ click: "Look at the SHP-118 row", see: "No-Go with 5 blockers, the rupees at risk and the next deadline" }, { click: "Click a stage in the strip above", see: "only the shipments in that stage" }, { click: "Switch on past shipments", see: "40 closed shipments the history questions are answered from" }],
    covers: ["E4 Identify missing and inconsistent information", "E7 Repository with historical reference"], links: [{ label: "Measured results", href: "/proof" }],
  } },
  { match: (p) => p === "/app/inbox", guide: {
    title: "The inbox", proves: "Documents arrive by mail, WhatsApp or upload and are typed and filed without retyping.",
    steps: [{ click: "Open the buyer's PO email", see: "its type, how sure we are, and the shipment it was filed to" }, { click: "Switch to the CHA inbox", see: "what NiryatIQ sent Kumar Clearing, and what came back" }],
    covers: ["E1 Reads PDF, Excel, scans and emails"], links: [{ label: "Developer docs", href: "/docs" }],
  } },
  { match: (p) => /^\/app\/s\/[^/]+\/pack$/.test(p), guide: {
    title: "The pack", proves: "Documents are written from one verified record, only when nothing blocks, and checked against it.",
    steps: [{ click: "Generate the pack", see: "8 documents fill in, each with a value check" }, { click: "Read the handoff sheet", see: "the same values the CHA will receive, and what changed since the last version" }, { click: "Approve and send", see: "facts lock and the package goes to Kumar Clearing" }],
    covers: ["E6 Generate documents from verified information"], links: [{ label: "Exchange package", href: "/docs/exchange" }],
  } },
  { match: (p) => p.startsWith("/app/s/"), guide: {
    title: "The workspace", proves: "From documents to Go on one screen, with evidence for every value.",
    steps: [{ click: "Open the Matrix tab, then a red cell", see: "the page or the spreadsheet cell the value was read from, outlined" }, { click: "Open Findings and accept a fix", see: "the cell turns green and the blocker count drops" }, { click: "Press j, k, a, e", see: "next problem, previous, accept, show the source" }],
    covers: ["E2 Identifies buyer, product, HS code, quantity, price", "E3 Compares PO, invoice, packing list, shipping instructions", "E5 Suggests corrections"], links: [{ label: "How we measured", href: "/proof" }],
  } },
  { match: (p) => p === "/app/ask", guide: {
    title: "Ask", proves: "Plain-English questions over your own shipment history, with the query shown.",
    steps: [{ click: "Pick an example question", see: "a table, a one-line answer and the query behind it" }, { click: "Ask something vague, such as 'which buyer'", see: "a question back instead of a guess" }],
    covers: ["E7 Search and historical reference"], links: [{ label: "API reference", href: "/docs" }],
  } },
  { match: (p) => p === "/app/radar", guide: {
    title: "Deadline radar", proves: "Every cut-off and legal date across shipments, soonest first.",
    steps: [{ click: "Find the SI cut-off", see: "red when an open blocker touches it" }], covers: ["E4 Missing information, before it costs time"], links: [],
  } },
  { match: (p) => p === "/app/masters", guide: {
    title: "Masters and settings", proves: "The verified records the checks rely on, and the demo controls.",
    steps: [{ click: "Open the Products tab", see: "the HS code your own master holds for each style" }, { click: "Open Demo (owner passcode)", see: "send the next email, shift the clock, reset" }],
    covers: ["E2 Entities and codes come from your own masters"], links: [],
  } },
];
export const guideFor = (path: string) => G.find((g) => g.match(path))?.guide ?? null;
