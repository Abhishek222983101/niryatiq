import { route } from "@/lib/platform/route";
import { ask, askRateLimit, cachedAnswer, rememberAnswer } from "@/lib/agents/archivist/ask";

/** Plain-language question about past shipments. Answered from the database; the SQL shown is built from the validated query, never from the model.
 *  A question asked again within two minutes is served from cache and does not count against the caller's limit (the landing hero repeats one). */
export const POST = route<unknown, { question: string }>("ask.post", async ({ db, principal, req, body }) => {
  const hit = typeof body.question === "string" ? cachedAnswer(principal.orgId, body.question) : null;
  if (hit) return { data: hit };
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  askRateLimit(`${principal.orgId}:${principal.keyId ?? principal.kind}:${ip}`);
  const out = await ask(db, { orgId: principal.orgId, question: body.question });
  rememberAnswer(principal.orgId, body.question, out);
  return { data: out };
});
