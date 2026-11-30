import { describe, expect, it } from "vitest";
import { verifyAnswer } from "@/lib/chat/verify";
import { searchPassages } from "@/lib/rag/search";

describe("retrieval finds the right passage", () => {
  const top = (q: string) => searchPassages(q, 3).map((p) => p.source_id);
  it("RoDTEP validity -> the 31 Dec 2026 extension", () => expect(top("Is RoDTEP still valid next year?")).toContain("rodtep-ext-41"));
  it("carbon tax -> CBAM sources", () => expect(top("What does the EU carbon tax mean for my buyer?").some((s) => s.includes("cbam") || s.includes("eu-cbam"))).toBe(true));
  it("RoDTEP and RoSCTL together -> the exclusion", () => expect(top("Can I claim RoDTEP and RoSCTL together?").some((s) => s === "rosctl" || s === "rodtep-cap-60" || s === "dgft-rodtep")).toBe(true));
  it("zero duty in UK -> CETA", () => expect(top("What do I need to get zero duty in the UK?").some((s) => s.startsWith("uk-ceta"))).toBe(true));
});

describe("verifier", () => {
  const allowed = "RoDTEP is extended up to 31 December 2026. Rates are capped at 50% of the existing rates.";
  it("keeps supported sentences and valid markers", () => {
    const v = verifyAnswer("RoDTEP runs until 31 December 2026 [1]. Rates are capped at 50% [1, 2].", allowed, 2);
    expect(v.dropped).toBe(0);
    expect(v.cited).toEqual([1, 2]);
  });
  it("drops a sentence with a number that is in no passage", () => {
    const v = verifyAnswer("RoDTEP runs until 31 December 2026 [1]. The rate is 7% [1].", allowed, 2);
    expect(v.dropped).toBe(1);
    expect(v.text).not.toContain("7%");
  });
  it("removes citation markers that point at nothing", () => {
    const v = verifyAnswer("RoDTEP is extended [9].", allowed, 2);
    expect(v.text).toBe("RoDTEP is extended.");
    expect(v.cited).toEqual([]);
  });
  it("an answer with only invented numbers is emptied", () => {
    expect(verifyAnswer("It is 99% [1].", allowed, 1).text).toBe("");
  });
});
