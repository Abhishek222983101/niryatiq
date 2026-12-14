/**
 * POST /api/internal/jobs/run: run queued jobs for up to ~20 s (API.md §7, D-F37).
 * Auth: `Authorization: Bearer $INTERNAL_SECRET`, or a same-origin browser call from the workspace (the browser never holds the secret).
 * Anything cross-origin without the bearer is refused. Safe to call often: SKIP LOCKED makes concurrent runners harmless.
 */
import { getDb } from "@/lib/db/client";
import { NqError } from "@/lib/core/errors";
import { safeEqual } from "@/lib/core/hash";
import { runJobs } from "@/lib/pipeline/orchestrator";
import { buildRegistry } from "@/lib/pipeline/registry";
import { isSameOriginish } from "@/lib/platform/auth";
import { errorResponse } from "@/lib/platform/route";

export const maxDuration = 60; // jobs are each < 25 s; valid on every Vercel plan (D-F45)

export async function POST(req: Request): Promise<Response> {
  try {
    const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/)?.[1];
    const secret = process.env.INTERNAL_SECRET;
    const viaSecret = !!bearer && !!secret && safeEqual(bearer, secret);
    if (!viaSecret && !isSameOriginish(req)) throw new NqError("E_AUTH");
    const result = await runJobs(getDb(), buildRegistry(), { budgetMs: 20_000, max: 25 });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
