import { afterAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { closeOcr, estimateSkew, normaliseImage, parseImage } from "@/lib/agents/reader/scan";

afterAll(async () => { await closeOcr(); });
const photo = () => readFileSync("data/fixtures/shipments/SHP-118/08-supinv.jpg");

describe("scan / photo parser", () => {
  it("finds the 4° tilt of the phone photo and levels it", async () => {
    const n = await normaliseImage(photo());
    expect(n.skewDeg).toBeGreaterThanOrEqual(3.5); expect(n.skewDeg).toBeLessThanOrEqual(4.5);
    expect(Math.max(n.width, n.height)).toBeLessThanOrEqual(2000);
    const again = await estimateSkew(n.png); expect(Math.abs(again)).toBeLessThanOrEqual(0.6); // level afterwards
  }, 60_000);
  it("reads the bill: tokens with confidence, boxes inside the image, key values present", async () => {
    const { text, png } = await parseImage(photo());
    expect(text.format).toBe("image"); expect(text.tokens.length).toBeGreaterThan(50);
    const { widthPx, heightPx } = text.pageSizes[0];
    expect((await sharp(png).metadata()).width).toBe(widthPx);
    for (const t of text.tokens) { expect(t.source).toBe("ocr"); expect(t.conf!).toBeGreaterThan(0); expect(t.bbox[2]).toBeLessThanOrEqual(widthPx! + 2); expect(t.bbox[3]).toBeLessThanOrEqual(heightPx! + 2); }
    expect(text.quality.ocrMeanConf).toBeGreaterThan(70);
    const words = text.tokens.map((t) => t.text).join(" ");
    for (const must of ["SMK/2026/0457", "28/11/2026", "33AABCR1234M1Z5", "3,000", "2,000"]) expect(words, must).toContain(must);
    expect(/33AAFFS5678K1Z2/.test(words)).toBe(true); // supplier GSTIN (a stray trailing mark is allowed)
  }, 90_000);
  it("reads in line order: the invoice number line comes before the item lines", async () => {
    const { text } = await parseImage(photo());
    const inv = text.tokens.find((t) => t.text.startsWith("SMK/"))!, item = text.tokens.find((t) => t.text === "3,000")!;
    expect(inv.line).toBeLessThan(item.line);
  }, 90_000);
  it("an empty image gives no tokens and no crash", async () => {
    const blank = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ffffff" } }).png().toBuffer();
    const { text } = await parseImage(blank); expect(text.tokens).toHaveLength(0); expect(text.quality.ocrMeanConf).toBe(0);
  }, 60_000);
  it("rejects bytes that are not an image", async () => { await expect(parseImage(Buffer.from("nope"))).rejects.toBeTruthy(); });
});
