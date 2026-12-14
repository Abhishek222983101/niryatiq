import { route } from "@/lib/platform/route";
import { searchRepository } from "@/lib/agents/archivist/search";

type Q = { q?: string; buyer?: string; country?: string; hs?: string; from?: string; to?: string; rule?: string; limit?: number };
/** Hybrid repository search: keywords + fuzzy names + meaning (when the sidecar is up), with exact filters. */
export const GET = route<Q>("search.get", async ({ db, principal, query }) => ({
  data: await searchRepository(db, { orgId: principal.orgId, q: query.q, limit: query.limit, filters: { buyer: query.buyer, country: query.country, hs: query.hs, from: query.from, to: query.to, rule: query.rule } }),
}));
