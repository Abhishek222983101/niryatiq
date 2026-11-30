/** Owner-run: records the AI extraction for the four demo PDFs. Usage: LLM_MODE=record pnpm tsx --tsconfig tsconfig.json tools/record-docs.ts */
import { readFileSync } from "node:fs";

async function main() {
  if (process.env.LLM_MODE !== "record") throw new Error("Set LLM_MODE=record");
  const { extractFromText, pdfText } = await import("../src/lib/docs/extract");
  for (const f of ["invoice-clean", "packing-clean", "invoice-faulty", "packing-faulty"]) {
    const text = await pdfText(readFileSync(`public/demo/${f}.pdf`).buffer.slice(0) as ArrayBuffer);
    const r = await extractFromText(text, f, "recorder");
    console.log(f, r.method, JSON.stringify(r.doc).slice(0, 110));
    await new Promise((res) => setTimeout(res, 2500));
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
