/**
 * Owner-run, deliberate: records live model answers for the golden set and demo inputs.
 * Usage: LLM_MODE=record pnpm tsx --tsconfig tsconfig.json tools/record-fixtures.ts
 * Each input is one live call (+1 guard call). Skips inputs already recorded.
 */
import golden from "../data/eval/hs-golden.json";
import personas from "../data/demo/personas.json";

const extra = ["shirt", "cotton shirt", "bolts", "t-shirts", "polo shirt"];

async function main() {
  if (process.env.LLM_MODE !== "record") throw new Error("Set LLM_MODE=record");
  const { classify } = await import("../src/lib/hs/classify");
  const texts = [...new Set([...golden.map((g) => g.text), personas.ramesh.product, personas.priya.product, ...extra])];
  let n = 0;
  for (const t of texts) {
    const r = await classify(t, "recorder");
    await new Promise((res) => setTimeout(res, Number(process.env.RECORD_DELAY_MS ?? 0)));
    n++;
    console.log(`${n}/${texts.length} ${r.method} ${r.candidates[0]?.hs8 ?? "-"} ${t}`);
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
