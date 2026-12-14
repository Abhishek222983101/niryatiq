/** E-mail → DocText + attachments (SPEC §5.1): the body without quoted history and signature, numbered lines, words with character ranges. */
import { simpleParser } from "mailparser";
import { emptyText, type EmailAttachment, type ParsedEmail, type Token } from "./types";

const QUOTE_START = [/^on .{5,200}wrote:\s*$/i, /^-{2,}\s*original message\s*-{2,}/i, /^from:\s.+/i, /^_{5,}$/];
const SIG_LINE = /^(sent from my |get outlook for |sent via )/i;

export function cleanBody(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (QUOTE_START.some((re) => re.test(l.trim())) && (/^from:/i.test(l.trim()) ? /^(sent|date|to):/i.test((lines[i + 1] ?? "").trim()) : true)) break;
    if (l.trim() === "--" || l === "-- ") break;
    if (/^\s*>/.test(l)) continue;
    if (SIG_LINE.test(l.trim())) continue;
    out.push(l.replace(/\s+$/, ""));
  }
  while (out.length && !out[out.length - 1].trim()) out.pop();
  return out;
}

const htmlToText = (html: string): string => html.replace(/<(br|\/p|\/div|\/tr|\/li)\s*\/?>/gi, "\n").replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

export async function parseEmail(bytes: Uint8Array | Buffer): Promise<ParsedEmail> {
  const mail = await simpleParser(Buffer.from(bytes));
  const body = mail.text ?? (mail.html ? htmlToText(String(mail.html)) : "");
  const lines = cleanBody(body);
  const text = emptyText("email");
  text.lines = lines;
  let id = 0;
  lines.forEach((l, i) => {
    for (const m of l.matchAll(/\S+/g)) {
      const t: Token = { id: `t${++id}`, text: m[0], page: 1, bbox: [0, 0, 0, 0], source: "text", line: i + 1, charStart: m.index!, charEnd: m.index! + m[0].length };
      text.tokens.push(t);
    }
  });
  text.quality.textDensity = text.tokens.length;
  const from = mail.from?.value?.[0];
  const headers: Record<string, string> = {};
  for (const [k, v] of mail.headers) if (typeof v === "string") headers[k.toLowerCase()] = v;
  const attachments: EmailAttachment[] = (mail.attachments ?? []).map((a) => ({ fileName: a.filename ?? "attachment", mime: a.contentType, bytes: a.content, inline: a.contentDisposition === "inline" || !!a.related }));
  const to = (Array.isArray(mail.to) ? mail.to : mail.to ? [mail.to] : []).flatMap((x) => x.value.map((v) => v.address ?? ""));
  text.derived = { subject: mail.subject ?? null, from: from?.address ?? "", fromName: from?.name ?? null };
  return { text, subject: mail.subject ?? null, from: from?.address ?? "", fromName: from?.name || null, to, messageId: mail.messageId ?? null, date: mail.date?.toISOString() ?? null, headers, attachments };
}
