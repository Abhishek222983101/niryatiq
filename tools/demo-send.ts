/**
 * pnpm demo:send <step> [--send]   steps: po | docs | photo | cha_back | b | c
 * Builds the fixture e-mail for a demo step. Without --send it only prints what WOULD be sent (nothing leaves the machine).
 * With --send it mails the owner's own demo inbox (IMAP_USER+niryatiq@…); every recipient must be on MAIL_ALLOWLIST.
 */
import { DEMO_STEPS, sendDemoEmail, type DemoStep } from "../src/lib/channels/demo-mail";

async function main(): Promise<void> {
  const step = process.argv[2] as DemoStep | undefined;
  const send = process.argv.includes("--send");
  if (!step || !DEMO_STEPS.includes(step)) { console.error(`usage: pnpm demo:send <${DEMO_STEPS.join("|")}> [--send]`); process.exit(2); }
  const r = await sendDemoEmail(step, { dryRun: !send });
  const mask = (a: string): string => a.replace(/^[^+@]{0,2}[^+@]*(\+[^@]*)?@/, (_m, tag) => `…${tag ?? ""}@`); // the inbox address lives in .env: never echo it
  console.log(`${r.sent ? "SENT" : send ? "NOT SENT (SMTP not set up or refused)" : "dry run (add --send to mail it)"}: step ${step}\n  to: ${mask(r.to)}\n  subject: ${r.subject}\n  attachments: ${r.attachments.join(", ") || "(none)"}\n  message-id: ${r.messageId}`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
