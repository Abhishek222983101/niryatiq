/** HTTP edge of the Twilio webhooks: read the form, check the signature on the exact public URL, run the handler, answer TwiML. Any auth failure is a bare 403 (no detail for an attacker). */
import { getDb } from "@/lib/db/client";
import { NqError, isNqError } from "@/lib/core/errors";
import { applyDemoClock } from "@/lib/core/org";
import { defaultOrgId } from "@/lib/platform/auth";
import { assertTwilioRequest, formParams, type VoiceDeps } from "./voice";

export const XML = { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" } as const;
const forbidden = (): Response => new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });

export function twilioRoute(handler: (ctx: { req: Request; params: Record<string, string>; url: URL; deps: VoiceDeps }) => Promise<{ body: string; status?: number } | Response>, deps: VoiceDeps = {}) {
  return async (req: Request): Promise<Response> => {
    try {
      const params = await formParams(req);
      assertTwilioRequest(req, params, deps); // E_SIGNATURE before anything else is read or written
      const db = getDb();
      await applyDemoClock(db, await defaultOrgId(db));
      const out = await handler({ req, params, url: new URL(req.url), deps });
      if (out instanceof Response) return out;
      return new Response(out.body, { status: out.status ?? 200, headers: XML });
    } catch (e) {
      if (isNqError(e) && (e.code === "E_SIGNATURE" || e.code === "E_AUTH")) return forbidden();
      if (isNqError(e) && e.code === "E_VALIDATION") return new Response("Bad request", { status: 400 });
      console.error("[voice] error:", e instanceof Error ? e.message : e);
      return new Response(e instanceof NqError ? "Error" : "Error", { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  };
}

// ---- the three handlers; the route files call them with no arguments, tests pass fakes
import { processAnswer, recordStatus, twimlForCall } from "./voice";

const actionIdOf = (url: URL): string => decodeURIComponent(url.pathname.split("/").pop() ?? "");

/** Twilio fetches this when the call is answered (SPEC §9.6 step 3): signature, then token, then the prompt with <Gather>. */
export const twimlHandler = (deps: VoiceDeps = {}) => twilioRoute(async ({ url }) => ({ body: (await twimlForCall(getDb(), actionIdOf(url), url.searchParams.get("t"), deps)).twiml }), deps);

/** The answer: keypad digit or speech. 1 / "haan" approves exactly this action; 2 / "nahi" leaves it on screen; anything else is asked once more, then dropped. */
export const gatherHandler = (deps: VoiceDeps = {}) => twilioRoute(async ({ url, params }) => {
  const conf = params.Confidence !== undefined ? Number(params.Confidence) : null;
  const { twiml } = await processAnswer(getDb(), actionIdOf(url), url.searchParams.get("t"), {
    digits: params.Digits ?? null, speech: params.SpeechResult ?? null, confidence: Number.isFinite(conf) ? conf : null, callSid: params.CallSid ?? null, retry: url.searchParams.get("r") === "1",
  }, deps);
  return { body: twiml };
}, deps);

/** Call status callbacks (initiated, ringing, answered, completed): keeps the `calls` row and the cost estimate honest. */
export const statusHandler = (deps: VoiceDeps = {}) => twilioRoute(async ({ params }) => { await recordStatus(getDb(), params); return { body: "<Response/>" }; }, deps);

import { handleWhatsApp, type WaDeps } from "./whatsapp";
/** POST /api/whatsapp/inbound (Twilio sandbox): signature, sender allow-list, media, Mailroom. Always answers 200 TwiML so Twilio does not retry a refused sender. */
export const whatsappHandler = (deps: WaDeps = {}) => twilioRoute(async ({ params }) => ({ body: (await handleWhatsApp(getDb(), params, deps)).twiml }), deps);
