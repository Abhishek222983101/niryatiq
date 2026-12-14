import { route } from "@/lib/platform/route";
import { verifySignature } from "@/lib/platform/webhooks";
import { NqError } from "@/lib/core/errors";

/**
 * A receiver that checks the signature exactly as a customer would (this is the code from /docs/webhooks). Public.
 * Valid: 200 { verified: true }. Anything else: 400, so the delivery log shows a failure instead of hiding it.
 */
export const POST = route("webhooks.demoSink", async ({ req, raw }) => {
  const secret = process.env.WEBHOOK_SIGNING_SECRET;
  if (!secret || secret.length < 16) throw new NqError("E_VALIDATION", "Webhook signing is not set up on this server.");
  const r = verifySignature(secret, req.headers.get("niryatiq-signature"), raw ?? "");
  if (!r.ok) throw new NqError("E_VALIDATION", `Signature not verified: ${r.reason}.`);
  return { data: { verified: true } };
});
