/** Owner-run: records translation + classification for two Hindi demo phrases. Usage: LLM_MODE=record pnpm tsx --tsconfig tsconfig.json tools/record-translate.ts */
async function main() {
  if (process.env.LLM_MODE !== "record") throw new Error("Set LLM_MODE=record");
  const { translateToEnglish } = await import("../src/lib/hs/translate");
  const { classify } = await import("../src/lib/hs/classify");
  for (const t of ["सूती टी-शर्ट, निटेड", "जस्ती इस्पात के हेक्स बोल्ट M10"]) {
    const en = await translateToEnglish(t, "recorder");
    const r = await classify(en, "recorder");
    console.log(t, "->", en, "->", r.candidates[0]?.hs8, r.method);
    await new Promise((res) => setTimeout(res, 2500));
  }
}
main().catch((e) => { console.error(e); process.exit(1); });

export {}; // a module, not a global script: its main() must not clash with other tools
