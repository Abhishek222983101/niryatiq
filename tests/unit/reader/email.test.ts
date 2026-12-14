import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cleanBody, parseEmail } from "@/lib/agents/reader/email";
import { buildEml } from "../../../tools/fixtures/eml";

describe("e-mail parser", () => {
  it("hero PO: subject, sender, clean body, words with line and character ranges", async () => {
    const e = await parseEmail(readFileSync("data/fixtures/shipments/SHP-118/01-po.eml"));
    expect(e.subject).toBe("Purchase order TSA-PO-7781"); expect(e.fromName).toBe("Thames Street Apparel Ltd"); expect(e.from).toMatch(/^procurement@/); expect(e.attachments).toHaveLength(0);
    expect(e.text.lines.join("\n")).not.toContain("Sent from my iPhone");
    const po = e.text.tokens.find((t) => t.text === "TSA-PO-7781")!;
    expect(e.text.lines[po.line - 1].slice(po.charStart, po.charEnd)).toBe("TSA-PO-7781");
    expect(e.text.tokens.every((t) => e.text.lines[t.line - 1].slice(t.charStart!, t.charEnd!) === t.text)).toBe(true);
  });
  it("Japan PO: the PDF is an attachment, the body is short", async () => {
    const e = await parseEmail(readFileSync("data/fixtures/shipments/SHP-120/01-po.eml"));
    expect(e.attachments).toHaveLength(1); expect(e.attachments[0]).toMatchObject({ fileName: "HT-2026-088.pdf", mime: "application/pdf", inline: false });
    expect(e.attachments[0].bytes.subarray(0, 4).toString()).toBe("%PDF");
  });
  it("quoted history, '>' lines and signatures are dropped", () => {
    const body = ["Yes, please go ahead with 5,000.", "", "Thanks", "-- ", "Anita", "", "On Tue, 17 Nov 2026 at 10:00, Ramesh <r@x.example> wrote:", "> Can you confirm the quantity?", "> 4,800?"].join("\n");
    expect(cleanBody(body)).toEqual(["Yes, please go ahead with 5,000.", "", "Thanks"]);
    expect(cleanBody("Hello\n\n-----Original Message-----\nFrom: a\nTo: b\nold text")).toEqual(["Hello"]);
    expect(cleanBody("Line one\n> quoted\nLine two\nSent from my iPhone")).toEqual(["Line one", "Line two"]);
    expect(cleanBody("")).toEqual([]);
  });
  it("HTML-only mail is turned into text", async () => {
    const raw = ["From: a@b.example", "To: c@d.example", "Subject: Order", "Date: Mon, 18 Nov 2026 10:00:00 +0000", "Message-ID: <h@x>", "MIME-Version: 1.0", "Content-Type: text/html; charset=UTF-8", "", "<p>PO No.: <b>X-1</b></p><br>Qty 5,000 &amp; more"].join("\r\n");
    const e = await parseEmail(Buffer.from(raw));
    expect(e.text.lines.join("|")).toContain("PO No.: X-1"); expect(e.text.lines.join("|")).toContain("Qty 5,000 & more");
  });
  it("round-trips our own builder with an attachment", async () => {
    const eml = buildEml({ from: "A <a@x.example>", to: "b@y.example", subject: "Café order", date: "Wed, 18 Nov 2026 10:12:00 +0000", messageId: "<t@x>", text: "hello", attachment: { fileName: "a.pdf", mime: "application/pdf", data: Buffer.from("%PDF-1.3 x") } });
    const e = await parseEmail(eml);
    expect(e.subject).toBe("Café order"); expect(e.attachments[0].fileName).toBe("a.pdf"); expect(e.messageId).toBe("<t@x>");
  });
});
