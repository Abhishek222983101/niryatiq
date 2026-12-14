import { afterEach, describe, expect, it } from "vitest";
import { newId, isId, isShipmentRef, ID_PREFIXES } from "@/lib/core/ids";
import { dec, add, sub, mul, div, cmp, eq, round, sum, toString, relDiff, tryDec } from "@/lib/core/decimal";
import { toMoney, fromMoney, currencyExponent, formatInr } from "@/lib/core/money";
import { NqError, ERROR_TABLE, toNqError, isNqError } from "@/lib/core/errors";
import { now, setClock, setClockOffsetMin, addMinutes, addHours, addDays, getClockOffsetMin } from "@/lib/core/clock";
import { DocType, Finding, Evidence, DOC_TYPES, JOB_KINDS } from "@/lib/core/types";

describe("ids", () => {
  it("prefixes and shapes", () => {
    const id = newId("document");
    expect(id).toMatch(/^doc_[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(isId(id)).toBe(true); expect(isId(id, "document")).toBe(true); expect(isId(id, "finding")).toBe(false);
    expect(isId("doc_nope")).toBe(false); expect(isId(42)).toBe(false);
  });
  it("is unique and sortable within a millisecond", () => {
    const ids = Array.from({ length: 2000 }, () => newId("job"));
    expect(new Set(ids).size).toBe(2000);
    expect([...ids].sort()).toEqual(ids);
  });
  it("every prefix is unique", () => { const v = Object.values(ID_PREFIXES); expect(new Set(v).size).toBe(v.length); });
  it("shipment refs", () => { expect(isShipmentRef("SHP-118")).toBe(true); expect(isShipmentRef("SHP-")).toBe(false); expect(isShipmentRef("shp-118")).toBe(false); });
});

describe("decimal (no float drift)", () => {
  it("5000 × 3.40 is exactly 17000", () => { expect(toString(mul(dec(5000), dec("3.40")))).toBe("17000"); });
  it("floats would drift, decimals do not", () => { expect(0.1 + 0.2).not.toBe(0.3); expect(toString(add(dec("0.1"), dec("0.2")))).toBe("0.3"); });
  it("add/sub/cmp/eq", () => {
    expect(toString(sub(dec("1840"), dec("1480")))).toBe("360"); expect(cmp(dec("3.4"), dec("3.40"))).toBe(0); expect(eq(dec("17000.00"), dec(17000))).toBe(true);
    expect(cmp(dec("3.2"), dec("3.4"))).toBe(-1); expect(cmp(dec("-1"), dec("-2"))).toBe(1);
  });
  it("sum of the hero lines = 17000", () => { expect(toString(sum([mul(dec(3000), dec("3.40")), mul(dec(2000), dec("3.40"))]))).toBe("17000"); });
  it("the planted CI total 16,600 differs from 17,000", () => { expect(toString(sum([mul(dec(3000), dec("3.40")), mul(dec(2000), dec("3.20"))]))).toBe("16600"); });
  it("division and rounding half away from zero", () => {
    expect(toString(div(dec(10), dec(3), 4))).toBe("3.3333"); expect(toString(div(dec(-10), dec(3), 2))).toBe("-3.33"); expect(toString(round(dec("2.345"), 2))).toBe("2.35"); expect(toString(round(dec("-2.345"), 2))).toBe("-2.35");
    expect(() => div(dec(1), dec(0))).toThrow();
  });
  it("relative difference for tolerance bands", () => { expect(relDiff(dec(1840), dec(1480))).toBeCloseTo(0.1957, 3); expect(relDiff(dec(1000), dec("1004.5"))).toBeLessThan(0.005); expect(relDiff(dec(0), dec(0))).toBe(0); });
  it("parsing", () => { expect(tryDec("abc")).toBeNull(); expect(tryDec(null)).toBeNull(); expect(toString(dec("007.50"))).toBe("7.5"); expect(toString(dec(1e-7))).toBe("0.0000001"); expect(toString(dec("5"), 2)).toBe("5.00"); expect(() => dec("1e5")).toThrow(); });
});

describe("money", () => {
  it("minor units by currency", () => {
    expect(toMoney("17000.00", "USD").minor).toBe(1_700_000n); expect(toMoney("12000", "JPY").minor).toBe(12_000n); expect(toMoney("1.234", "KWD").minor).toBe(1234n); expect(toMoney(3.4, "usd").minor).toBe(340n);
    expect(currencyExponent("JPY")).toBe(0); expect(currencyExponent("EUR")).toBe(2);
  });
  it("round trip and bad input", () => { expect(toString(fromMoney(toMoney("310.55", "EUR")), 2)).toBe("310.55"); expect(() => toMoney("1", "US")).toThrow(); });
  it("Indian grouping for rupees", () => { expect(formatInr(184000)).toBe("1,84,000"); expect(formatInr(1234567.6)).toBe("12,34,568"); });
});

describe("errors", () => {
  it("every code has status and copy; NqError builds the API body", () => {
    for (const [code, v] of Object.entries(ERROR_TABLE)) { expect(v.status, code).toBeGreaterThanOrEqual(200); expect(v.copy.length, code).toBeGreaterThan(3); }
    const e = new NqError("E_BLOCKERS_OPEN", "Fix the blockers first: QTY-001", { blockers: ["QTY-001"] });
    expect(e.status).toBe(409); expect(e.toBody()).toEqual({ error: { code: "E_BLOCKERS_OPEN", message: "Fix the blockers first: QTY-001", details: { blockers: ["QTY-001"] } } });
  });
  it("unknown errors never leak", () => { const e = toNqError(new Error("secret stack at /home/x")); expect(e.code).toBe("E_INTERNAL"); expect(e.message).not.toMatch(/secret/); expect(isNqError(e)).toBe(true); });
});

describe("clock", () => {
  afterEach(() => setClock(null));
  it("is controllable and offsettable", () => {
    setClock(Date.parse("2026-12-12T10:00:00Z")); expect(now().toISOString()).toBe("2026-12-12T10:00:00.000Z");
    setClockOffsetMin(14 * 60); expect(now().toISOString()).toBe("2026-12-13T00:00:00.000Z"); expect(getClockOffsetMin()).toBe(840);
    setClock(null); expect(getClockOffsetMin()).toBe(0);
  });
  it("rejects an absurd offset and adds time", () => {
    expect(() => setClockOffsetMin(1e9)).toThrow(RangeError);
    const d = new Date("2026-12-12T00:00:00Z"); expect(addMinutes(d, 2).toISOString()).toBe("2026-12-12T00:02:00.000Z"); expect(addHours(d, 1).getUTCHours()).toBe(1); expect(addDays(d, 1).getUTCDate()).toBe(13);
  });
});

describe("shared types", () => {
  it("enums mirror CANON", () => { expect(DOC_TYPES).toHaveLength(15); expect(DocType.safeParse("CI").success).toBe(true); expect(DocType.safeParse("XX").success).toBe(false); expect(JOB_KINDS).toContain("webhook.deliver"); });
  it("evidence is a discriminated union", () => {
    expect(Evidence.safeParse({ kind: "cell", documentId: "doc_1", sheet: "PL", ref: "H14" }).success).toBe(true);
    expect(Evidence.safeParse({ kind: "pdf", documentId: "doc_1", page: 1, bbox: [0, 0, 10, 10], tokenIds: ["t1"] }).success).toBe(true);
    expect(Evidence.safeParse({ kind: "pdf", documentId: "doc_1", page: 0, bbox: [0, 0, 10, 10], tokenIds: [] }).success).toBe(false);
    expect(Evidence.safeParse({ kind: "video" }).success).toBe(false);
  });
  it("finding parses with defaults", () => {
    const f = Finding.parse({ id: "fnd_1", shipmentId: "shp_1", ruleId: "QTY-001", severity: "blocker", factKeys: ["totals.qty"], observationIds: [], message: "m", impact: { basis: "b", verified: false }, source: { label: "s", verified: false }, status: "open", createdAt: "2026-12-12T00:00:00Z" });
    expect(f.related).toEqual([]); expect(f.resolvedAt).toBeNull();
  });
});
