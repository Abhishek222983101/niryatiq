import { route } from "@/lib/platform/route";
import { sendDemoEmail, type DemoStep } from "@/lib/channels/demo-mail";
import { stageEmail } from "@/lib/agents/mailroom/intake";
import { kickJobs } from "@/lib/pipeline/kick";
import { agent } from "@/lib/core/events";

export const maxDuration = 60;
/**
 * Sends the next fixture e-mail (owner + passcode). The same message goes to the owner's own inbox through SMTP when it is set up,
 * and straight into our intake (same Message-ID), so it shows up within seconds even with no mail server or no internet (D-F129).
 */
export const POST = route<unknown, { step: DemoStep }>("demo.send", async ({ db, principal, body }) => {
  const r = await sendDemoEmail(body.step);
  await stageEmail(db, { orgId: principal.orgId, raw: r.raw, channel: "email", actor: agent("mailroom") });
  kickJobs();
  return { data: { messageId: r.messageId } };
});
