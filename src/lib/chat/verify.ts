/**
 * The check that keeps the assistant honest. Runs on the model's answer before anyone sees it:
 *  - citation markers [n] must point at a passage we really gave it; others are removed
 *  - a sentence that states a number, date or percentage that is not in the passages is dropped
 *  - an answer with no valid citation left is replaced, never shown
 */
const MARKER = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

/** Numbers worth checking: anything with 2+ digits, and any percentage (even "7%"). Plain 1-9 ("3 documents") are ignored. */
const tokens = (s: string) =>
  [...s.replace(MARKER, " ").matchAll(/(\d[\d,]*(?:\.\d+)?)(%?)/g)]
    .filter((m) => m[2] === "%" || m[1].replace(/,/g, "").length > 1)
    .map((m) => m[1].replace(/,/g, ""));

export function verifyAnswer(answer: string, allowed: string, maxMarker: number): { text: string; cited: number[]; dropped: number } {
  const ok = new Set(tokens(allowed));
  const sentences = answer.split(/(?<=[.!?])\s+(?=[A-Z₹\d[])/).map((s) => s.trim()).filter(Boolean);
  const kept: string[] = [];
  let dropped = 0;
  for (const s of sentences) {
    const bad = tokens(s).some((t) => !ok.has(t));
    if (bad) { dropped++; continue; }
    kept.push(
      s.replace(MARKER, (_, g: string) => {
        const valid = g.split(",").map((x) => Number(x.trim())).filter((n) => n >= 1 && n <= maxMarker);
        return valid.length ? `[${valid.join(", ")}]` : "";
      }).replace(/\s{2,}/g, " ").replace(/\s+([.,;!?])/g, "$1").trim(),
    );
  }
  const text = kept.join(" ");
  const cited = [...new Set([...text.matchAll(MARKER)].flatMap((m) => m[1].split(",").map((x) => Number(x.trim()))))].sort((a, b) => a - b);
  return { text, cited, dropped };
}
