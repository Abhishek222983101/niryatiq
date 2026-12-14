/**
 * The demo's "customer": sends the fixture documents to the demo inbox as real e-mails (`pnpm demo:send <step>` and POST /demo/send).
 * Only the owner's own mailbox can ever receive these: every recipient must be on MAIL_ALLOWLIST (compared without the +tag).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { parseEmail } from "@/lib/agents/reader/email";
import { NqError } from "@/lib/core/errors";

export const DEMO_STEPS = ["po", "docs", "photo", "cha_back", "b", "c", "cha_back_b"] as const;
export type DemoStep = (typeof DEMO_STEPS)[number];

type StepDef = { /** arrives later in the story (not part of "Use the demo documents") */ later?: boolean; shipment: string; /** the PO e-mail itself (re-sent with fresh ids) */ eml?: string; files: string[]; role: "niryatiq"; subject?: string; body?: string; party: string; fromName: string };
const STEPS: Record<DemoStep, StepDef> = {
  po: { shipment: "SHP-118", eml: "01-po.eml", files: [], role: "niryatiq", party: "buyer:thames", fromName: "Thames Street Apparel" },
  docs: { shipment: "SHP-118", files: ["02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf"], role: "niryatiq", subject: "Documents for the Thames Street order", body: "Hello,\n\nPlease find the commercial invoice, packing list, shipping instructions, GST invoice, letter of credit and booking confirmation for our Thames Street Apparel order.\n\nRegards,\nRamesh Exports", party: "exporter:ramesh", fromName: "Ramesh Exports" },
  photo: { shipment: "SHP-118", files: ["08-supinv.jpg"], role: "niryatiq", subject: "Supplier bill (photo)", body: "Sent from my phone: the knitting mill's bill for the T-shirts.", party: "supplier:murugan", fromName: "Sri Murugan Knitting Mills" },
  cha_back: { later: true, shipment: "SHP-118", files: ["09-chk.pdf"], role: "niryatiq", subject: "Customs checklist for SHP-118", body: "Please see the checklist from the customs agent.", party: "cha:", fromName: "Customs agent" },
  b: { shipment: "SHP-119", files: ["01-po.pdf", "02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-bkg.pdf"], role: "niryatiq", subject: "Rheinwerk Systeme: order and documents", body: "Hello,\n\nOrder and shipping documents attached.", party: "buyer:rheinwerk", fromName: "Rheinwerk Systeme" },
  cha_back_b: { later: true, shipment: "SHP-119", files: ["06-chk.pdf"], role: "niryatiq", subject: "Customs checklist for SHP-119", body: "Please see the checklist from the customs agent.", party: "cha:", fromName: "Customs agent" },
  c: { shipment: "SHP-120", eml: "01-po.eml", files: ["02-ci.pdf", "03-pl.xlsx", "04-awb.pdf"], role: "niryatiq", party: "buyer:hanami", fromName: "Hanami Trading" },
};

export const fixtureRoot = (): string => path.join(process.cwd(), "data", "fixtures", "shipments");
const MIME: Record<string, string> = { ".pdf": "application/pdf", ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".jpg": "image/jpeg", ".png": "image/png", ".eml": "message/rfc822" };
export const mimeOf = (f: string): string => MIME[path.extname(f).toLowerCase()] ?? "application/octet-stream";

/** The fixture files of one shipment, as uploads (`demo.load`). Only names that exist in the fixture folder; the ref is validated. */
export async function fixtureFiles(ref: string): Promise<Array<{ fileName: string; mime: string; bytes: Buffer }>> {
  if (!/^SHP-\d{3}$/.test(ref)) throw new NqError("E_NOT_FOUND", "No demo documents for that shipment.");
  const dir = path.join(fixtureRoot(), ref);
  const names = ["SHP-118", "SHP-119", "SHP-120"].includes(ref) ? Object.values(STEPS).filter((s) => s.shipment === ref && !s.later).flatMap((s) => [...(s.eml ? [s.eml] : []), ...s.files]) : [];
  if (!names.length) throw new NqError("E_NOT_FOUND", "No demo documents for that shipment.");
  return Promise.all([...new Set(names)].map(async (n) => ({ fileName: n, mime: mimeOf(n), bytes: await readFile(path.join(dir, n)) })));
}

export type Built = { to: string; from: string; subject: string; text: string; attachments: Array<{ filename: string; content: Buffer; contentType: string }>; headers: Record<string, string>; messageId: string };

/** The demo inbox (IMAP_USER+niryatiq@…). Without IMAP_USER the message still reaches our own intake (local delivery), addressed to a reserved test domain. */
export function inboxAddress(): string {
  const user = process.env.IMAP_USER;
  if (!user || !user.includes("@")) return "demo+niryatiq@niryatiq.invalid";
  const [local, domain] = user.split("@");
  return `${local}+niryatiq@${domain}`;
}
export function assertAllowed(recipients: string[]): void {
  const allow = (process.env.MAIL_ALLOWLIST ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  for (const r of recipients) {
    const [local, domain] = r.toLowerCase().split("@");
    const base = `${(local ?? "").split("+")[0]}@${domain}`;
    if (!allow.includes(base) && !allow.includes(r.toLowerCase())) throw new NqError("E_FORBIDDEN", "Mail only goes to addresses on the allow-list.");
  }
}

export async function buildDemoEmail(step: DemoStep, opts: { to?: string; fromAddress?: string } = {}): Promise<Built> {
  const def = STEPS[step];
  const dir = path.join(fixtureRoot(), def.shipment);
  const attachments: Built["attachments"] = [];
  let subject = def.subject ?? "", text = def.body ?? "";
  if (def.eml) {
    const parsed = await parseEmail(await readFile(path.join(dir, def.eml)));
    subject = parsed.subject ?? subject; text = parsed.text.lines.join("\n");
    for (const a of parsed.attachments) attachments.push({ filename: a.fileName, content: a.bytes, contentType: a.mime });
  }
  for (const f of def.files) attachments.push({ filename: f, content: await readFile(path.join(dir, f)), contentType: mimeOf(f) });
  const from = opts.fromAddress ?? process.env.IMAP_USER ?? "demo@niryatiq.invalid";
  return { to: opts.to ?? inboxAddress(), from: `${def.fromName} <${from}>`, subject, text, attachments, headers: { "X-NQ-Party": def.party }, messageId: `<nq-demo-${step}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@niryatiq.demo>` };
}

export type DemoSendResult = { messageId: string; to: string; subject: string; attachments: string[]; sent: boolean; raw: Buffer };

/**
 * Build one step as a real RFC 822 message. `sent` = it also went out through SMTP to the owner's own allow-listed inbox.
 * The caller (POST /demo/send) also hands the SAME bytes (same Message-ID) to our own intake, so the demo never waits on the
 * mail provider and still works offline at the venue; the inbox poll later finds the same Message-ID and skips it (D-F129).
 */
export async function sendDemoEmail(step: DemoStep, o: { dryRun?: boolean } = {}): Promise<DemoSendResult> {
  const built = await buildDemoEmail(step);
  const smtpReady = !!(process.env.SMTP_HOST && process.env.IMAP_USER && process.env.IMAP_APP_PASSWORD);
  if (smtpReady) assertAllowed([built.to]);
  const raw = await new MailComposer({ from: built.from, to: built.to, subject: built.subject, text: built.text, attachments: built.attachments, headers: built.headers, messageId: built.messageId, date: new Date() }).compile().build();
  const info = { messageId: built.messageId, to: built.to, subject: built.subject, attachments: built.attachments.map((a) => a.filename), raw };
  if (o.dryRun || !smtpReady) return { ...info, sent: false };
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.IMAP_USER, pass: process.env.IMAP_APP_PASSWORD } });
  try { await transport.sendMail({ envelope: { from: process.env.IMAP_USER, to: [built.to] }, raw }); }
  catch { return { ...info, sent: false }; } // the local delivery still happens; the caller reports that the mail copy did not go out
  return { ...info, sent: true };
}
