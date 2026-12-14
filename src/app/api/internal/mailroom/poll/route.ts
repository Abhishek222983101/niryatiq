/**
 * POST /api/internal/mailroom/poll: look in the demo inbox for new mail (SPEC §9.4), then run the jobs it created.
 * Same auth as /api/internal/jobs/run (bearer secret or same-origin). Safe to call often: Message-ID makes a repeat harmless.
 */
import { getDb } from "@/lib/db/client";
import { NqError } from "@/lib/core/errors";
import { enqueue } from "@/lib/core/jobs";
import { safeEqual } from "@/lib/core/hash";
import { imapConfigured } from "@/lib/channels/email-in";
import { runJobs } from "@/lib/pipeline/orchestrator";
import { buildRegistry } from "@/lib/pipeline/registry";
import { defaultOrgId, isSameOriginish } from "@/lib/platform/auth";
import { errorResponse } from "@/lib/platform/route";

export const maxDuration = 60;

export async function POST(req: Request): Promise<Response> {
  try {
    const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/)?.[1];
    const secret = process.env.INTERNAL_SECRET;
    if (!(bearer && secret && safeEqual(bearer, secret)) && !isSameOriginish(req)) throw new NqError("E_AUTH");
    const db = getDb();
    if (!imapConfigured()) return Response.json({ polled: false, reason: "The demo inbox is not set up (IMAP_*).", ran: 0 }, { headers: { "Cache-Control": "no-store" } });
    await enqueue(db, { kind: "mailroom.poll", payload: { orgId: await defaultOrgId(db) }, dedupeKey: `mailroom.poll:${Math.floor(Date.now() / 5000)}` });
    const result = await runJobs(db, buildRegistry(), { budgetMs: 25_000, max: 25 });
    return Response.json({ polled: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
