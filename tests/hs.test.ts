import { describe, expect, it } from "vitest";
import golden from "../data/eval/hs-golden.json";
import { classify, pickQuestion } from "@/lib/hs/classify";
import { searchHs } from "@/lib/hs/search";
import { allowLiveCall } from "@/lib/llm/ratelimit";

describe("HS classification (recorded answers, no live calls)", () => {
  it("golden set: top-1 and top-3 accuracy", async () => {
    let top1 = 0, top3 = 0, ai = 0;
    for (const g of golden) {
      const r = await classify(g.text);
      if (r.method === "ai") ai++;
      if (r.candidates[0]?.hs8 === g.hs8) top1++;
      if (r.candidates.some((c) => c.hs8 === g.hs8)) top3++;
    }
    console.log(`HS golden: top-1 ${top1}/${golden.length}, top-3 ${top3}/${golden.length}, ai ${ai}/${golden.length}`);
    expect(top3 / golden.length).toBeGreaterThanOrEqual(0.8);
    expect(top1 / golden.length).toBeGreaterThanOrEqual(0.8);
  });
  it("keyword search alone finds the right code in its top 8", () => {
    const hits = golden.filter((g) => searchHs(g.text).some((h) => h.line.hs8 === g.hs8)).length;
    expect(hits).toBe(golden.length);
  });
  it("asks knitted or woven for a bare 'shirt'", () => {
    expect(pickQuestion("shirt", "6205")?.id).toBe("knit-vs-woven");
    expect(pickQuestion("woven shirt", "6205")?.id).not.toBe("knit-vs-woven");
  });
  it("unknown text in fixture mode falls back to keyword search", async () => {
    const r = await classify("cotton t-shirts for a festival order");
    expect(r.method).toBe("keyword");
    expect(r.candidates[0].hs8.startsWith("6109")).toBe(true);
  });
  it("live-call limiter caps calls per IP", () => {
    const t = 1_000_000;
    let ok = 0;
    for (let i = 0; i < 20; i++) if (allowLiveCall("1.2.3.4", t + i)) ok++;
    expect(ok).toBe(12);
  });
});

import { needsTranslation } from "@/lib/hs/translate";
describe("translation gate and Hindi classification", () => {
  it("only non-Latin text needs translating", () => {
    expect(needsTranslation("सूती टी-शर्ट")).toBe(true);
    expect(needsTranslation("sooti t-shirt, ₹240 each")).toBe(false);
    expect(needsTranslation("100% cotton knitted t-shirts")).toBe(false);
  });
  it("Hindi product text is translated then classified correctly (recorded answers)", async () => {
    const { translateToEnglish } = await import("@/lib/hs/translate");
    const en = await translateToEnglish("सूती टी-शर्ट, निटेड");
    expect(en.toLowerCase()).toContain("t-shirt");
    expect((await classify(en)).candidates[0].hs8).toBe("61091000");
  });
});
