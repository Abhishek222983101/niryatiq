import { route } from "@/lib/platform/route";
import { NqError } from "@/lib/core/errors";
import { clientIdOf, ownerSetCookieHeader, passcodeFailed, passcodeMatches, passcodeThrottle } from "@/lib/platform/auth";

export const POST = route<Record<string, never>, { passcode: string }>("session.passcode", async ({ req, body }) => {
  const who = clientIdOf(req);
  passcodeThrottle(who);
  if (!passcodeMatches(body.passcode)) { passcodeFailed(who); throw new NqError("E_PASSCODE"); }
  return new Response(null, { status: 204, headers: { "Set-Cookie": ownerSetCookieHeader(), "Cache-Control": "no-store" } });
});
