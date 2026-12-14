import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import React from "react";
import { Document, Image, Page, Text, renderToBuffer } from "@react-pdf/renderer";
import { parsePdf } from "@/lib/agents/reader/pdf";
import { tokenStream } from "@/lib/agents/reader/layout";
import { closeOcr } from "@/lib/agents/reader/scan";
import { afterAll } from "vitest";

const D = "data/fixtures/shipments/SHP-118/";
afterAll(async () => { await closeOcr(); });

describe("PDF parser", () => {
  it("hero CI: words with ids, boxes inside the page, in reading order", async () => {
    const t = await parsePdf(readFileSync(D + "02-ci.pdf"));
    expect(t.format).toBe("pdf"); expect(t.pages).toBe(1); expect(t.pageSizes[0]).toMatchObject({ n: 1 });
    const { widthPt, heightPt } = t.pageSizes[0];
    expect(widthPt).toBeCloseTo(595.28, 1); expect(heightPt).toBeCloseTo(841.89, 1);
    expect(t.tokens.length).toBeGreaterThan(150);
    expect(new Set(t.tokens.map((x) => x.id)).size).toBe(t.tokens.length); // unique ids
    for (const k of t.tokens) { const [x0, y0, x1, y1] = k.bbox; expect(x0).toBeGreaterThanOrEqual(0); expect(x1).toBeLessThanOrEqual(widthPt!); expect(y0).toBeGreaterThanOrEqual(0); expect(y1).toBeLessThanOrEqual(heightPt!); expect(x1).toBeGreaterThan(x0); expect(y1).toBeGreaterThan(y0); expect(k.source).toBe("text"); }
    const lines = t.tokens.map((x) => x.line); expect([...lines].sort((a, b) => a - b)).toEqual(lines); // already in reading order
  });
  it("finds the planted values as single tokens with sensible positions (title at the top, totals lower)", async () => {
    const t = await parsePdf(readFileSync(D + "02-ci.pdf"));
    const title = t.tokens.find((x) => x.text === "COMMERCIAL")!, gross = t.tokens.find((x) => x.text === "1,480.000")!;
    expect(title.bbox[1]).toBeLessThan(80); expect(gross.bbox[1]).toBeGreaterThan(title.bbox[1] + 200);
    expect(t.tokens.some((x) => x.text === "EXP/118")).toBe(true); expect(t.tokens.some((x) => x.text === "3.20")).toBe(true);
    expect(tokenStream(t.tokens)).toContain(`[${gross.id}] 1,480.000`);
  });
  it("every hero PDF parses, has a text layer and is not treated as a scan", async () => {
    for (const f of readdirSync(D).filter((x) => x.endsWith(".pdf"))) {
      const t = await parsePdf(readFileSync(D + f));
      expect(t.tokens.length, f).toBeGreaterThan(40); expect(t.quality.scanPages, f).toBeUndefined();
    }
  });
  it("the LC keeps its SWIFT tags as words", async () => {
    const t = await parsePdf(readFileSync(D + "06-lc.pdf"));
    const s = t.tokens.map((x) => x.text).join(" ");
    expect(s).toContain(":20:ALB/LC/26/0912"); expect(s).toContain(":43P:NOT");
  });
  it("a page with no text layer is read by OCR and boxes come back in PDF points", async () => {
    const photo = readFileSync(D + "08-supinv.jpg");
    const pdf = Buffer.from(await renderToBuffer(React.createElement(Document, null, React.createElement(Page, { size: "A4" }, React.createElement(Image, { src: photo, style: { width: 500 } }), React.createElement(Text, null, "")))) as never);
    const t = await parsePdf(pdf);
    expect(t.quality.scanPages).toEqual([1]); expect(t.tokens.length).toBeGreaterThan(30);
    expect(t.tokens.every((x) => x.source === "ocr")).toBe(true);
    const { widthPt, heightPt } = t.pageSizes[0];
    for (const k of t.tokens) { expect(k.bbox[2]).toBeLessThanOrEqual(widthPt! + 1); expect(k.bbox[3]).toBeLessThanOrEqual(heightPt! + 1); }
    expect(t.tokens.some((x) => /SMK\/2026\/0457/.test(x.text))).toBe(true);
  }, 90_000);
  it("rejects garbage without hanging", async () => { await expect(parsePdf(Buffer.from("not a pdf"))).rejects.toBeTruthy(); });
});
