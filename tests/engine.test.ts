import { describe, expect, it } from "vitest";
import checklists from "../data/eval/checklists.json";
import incentives from "../data/eval/incentives.json";
import personas from "../data/demo/personas.json";
import { buildPack, packEvents } from "@/lib/engine/engine";
import { danglingSourceIds, hsLines, rules } from "@/lib/data";

const input = (p: (typeof personas)["ramesh"], hs8: string) => ({
  product: p.product,
  destination: p.destination,
  mode: p.mode as "sea",
  fob_inr: p.fob_inr,
  qty: p.qty,
  unit: p.unit,
  msme: p.msme,
  hs8,
});

describe("data", () => {
  it("every cited source exists", () => expect(danglingSourceIds()).toEqual([]));
  it("rule ids are unique", () => expect(new Set(rules.map((r) => r.rule_id)).size).toBe(rules.length));
  it("hs codes are unique", () => expect(new Set(hsLines.map((l) => l.hs8)).size).toBe(hsLines.length));
});

const cases = [
  ["ramesh", "61091000"],
  ["priya", "73181500"],
] as const;

describe.each(cases)("golden corridor %s", (who, hs8) => {
  const pack = buildPack(input(personas[who], hs8));
  const want = checklists[who];
  const money = incentives[who] as Record<string, number | string[]>;

  it("documents match the golden checklist", () => {
    expect(pack.documents.map((d) => d.id).sort()).toEqual([...want.documents].sort());
  });
  it("flags match", () => {
    expect(pack.flags.map((f) => f.id).sort()).toEqual([...want.flags].sort());
  });
  it("incentive amounts match within ₹1", () => {
    let total = 0;
    for (const i of pack.incentives.filter((x) => x.eligible && x.amount_inr !== null)) {
      expect(Math.abs(i.amount_inr! - (money[i.scheme] as number))).toBeLessThanOrEqual(1);
      total += i.amount_inr!;
    }
    expect(total).toBe(money.total);
  });
  it("mutually exclusive scheme is shown as not claimable", () => {
    for (const s of money.excluded as string[]) {
      const row = pack.incentives.find((i) => i.scheme === s);
      if (row) expect(row.eligible).toBe(false);
    }
  });
  it("fta buyer saving matches", () => {
    expect(pack.fta?.buyer_saving_inr ?? 0).toBe(money.fta_buyer_saving);
  });
  it("every line carries a source", () => {
    for (const x of [...pack.documents, ...pack.flags, ...pack.incentives]) expect(x.source_id).toBeTruthy();
  });
  it("event stream starts with start and ends with done", () => {
    const ev = packEvents(pack);
    expect(ev[0].type).toBe("start");
    expect(ev.at(-1)!.type).toBe("done");
  });
});
