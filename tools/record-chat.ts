/** Owner-run: records the assistant's answers to the suggested questions. Usage: LLM_MODE=record pnpm tsx --tsconfig tsconfig.json tools/record-chat.ts */
import personas from "../data/demo/personas.json";

async function main() {
  if (process.env.LLM_MODE !== "record") throw new Error("Set LLM_MODE=record");
  const { answerQuestion, SUGGESTED } = await import("../src/lib/chat/answer");
  const mk = (p: typeof personas.ramesh, hs8: string) => ({ product: p.product, destination: p.destination, mode: "sea" as const, fob_inr: p.fob_inr, qty: p.qty, unit: p.unit, msme: true, hs8 });
  const jobs: [string, ReturnType<typeof mk> | null, string[]][] = [
    ["ramesh", mk(personas.ramesh, "61091000"), SUGGESTED.GB],
    ["priya", mk(personas.priya, "73181500"), SUGGESTED.EU],
    ["general", null, SUGGESTED.ANY],
  ];
  for (const [who, ship, qs] of jobs)
    for (const q of qs) {
      const r = await answerQuestion(q, ship, "recorder");
      console.log(`${who} | ${r.method} ${r.grounded ? "grounded" : "UNGROUNDED"} dropped=${r.dropped} cites=${r.citations.map((c) => c.label).join(",")}\n   ${r.answer.slice(0, 150)}`);
      await new Promise((res) => setTimeout(res, 2500));
    }
}
main().catch((e) => { console.error(e); process.exit(1); });
