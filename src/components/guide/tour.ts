/** The 7-step tour (WORKFLOWS §8, D-F28). Starts at /app?tour=1, remembered in localStorage `nq.tour`. Steps sharing a route differ by `tab`. */
export type TourAct = "evidence" | "finding" | "pack" | "ask";
export type TourStep = { id: string; label: string; look: string; href: string; path: string; tab?: string; act?: { label: string; kind: TourAct } };
export const TOUR: TourStep[] = [
  { id: "register", label: "Register", path: "/app", href: "/app", look: "Every shipment sits on a stage with its Go or No-Go. SHP-118 is blocked." },
  { id: "inbox", label: "Inbox", path: "/app/inbox", href: "/app/inbox", look: "Mail and uploads land here, get a document type and are filed to a shipment without typing." },
  { id: "desk", label: "Live desk", path: "/app/s/SHP-118", tab: "documents", href: "/app/s/SHP-118?tab=documents", look: "The desk shows each agent at work: read, check, suggest. Readiness is on the left." },
  { id: "matrix", label: "Truth matrix", path: "/app/s/SHP-118", tab: "matrix", href: "/app/s/SHP-118?tab=matrix", look: "Every fact against every document. Open a red cell to see the exact spot it was read from.", act: { label: "Show the packing list weight", kind: "evidence" } },
  { id: "resolver", label: "Resolver", path: "/app/s/SHP-118", tab: "findings", href: "/app/s/SHP-118?tab=findings", look: "Each problem comes with a fix, the document that settles it, and the rupees at stake.", act: { label: "Go to the first blocker", kind: "finding" } },
  { id: "pack", label: "Pack", path: "/app/s/SHP-118/pack", href: "/app/s/SHP-118/pack", look: "The pack is written from the verified record, and only when nothing blocks.", act: { label: "Generate the pack", kind: "pack" } },
  { id: "ask", label: "Ask", path: "/app/ask", href: "/app/ask", look: "Ask in plain words. The answer shows the rows and the query behind it.", act: { label: "Ask about Japan", kind: "ask" } },
];
export const TOUR_KEY = "nq.tour";
export const TOUR_EVENT = "nq:tour";
export const STEP_DONE = "nq:step-done";
export const matchStep = (path: string, tab: string | null) => {
  const exact = TOUR.findIndex((s) => path === s.path && (s.tab ? (tab ?? "matrix") === s.tab : true));
  if (exact >= 0) return exact;
  return TOUR.findIndex((s) => path === s.path);
};
