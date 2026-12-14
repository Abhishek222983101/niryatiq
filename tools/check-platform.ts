/** check:platform, part 2 (run by tools/check-platform.mjs): OpenAPI valid, docs complete and linked, llms.txt, MCP lists its four tools. In-memory database, no network. */
(process.env as Record<string, string>).NODE_ENV = "test";
process.env.INTERNAL_SECRET ??= "check-platform-secret-0123456789";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const bad: string[] = [];
const ok = (m: string) => console.log(`  ✓ ${m}`);
const fail = (m: string) => { bad.push(m); console.log(`  ✗ ${m}`); };

const check = (cond: boolean, good: string, bad_: string = good) => (cond ? ok(good) : fail(bad_));

async function main() {
  const { buildOpenApi, validateOpenApi } = await import("../src/lib/platform/openapi");
  const { ENDPOINTS } = await import("../src/lib/platform/endpoints");
  const doc = buildOpenApi("https://example.test");
  const problems = validateOpenApi(doc);
  check(problems.length === 0, `openapi.json is valid OpenAPI 3.1 (${Object.keys(doc.paths as object).length} paths)`, `openapi.json has ${problems.length} problems: ${problems.slice(0, 3).join("; ")}`);
  const public_ = ENDPOINTS.filter((e) => !e.hidden).length;
  const ops = Object.values(doc.paths as Record<string, object>).reduce((n, p) => n + Object.keys(p).length, 0);
  check(ops === public_, `every public endpoint is in it (${ops})`, `openapi has ${ops} operations, the registry has ${public_}`);

  const { DOC_LINKS, buildLlmsTxt } = await import("../src/lib/platform/llms");
  const { PLANNED } = await import("../src/lib/docs/load");
  for (const [slug] of DOC_LINKS) {
    const f = `src/content/docs/${slug}.md`;
    if (!existsSync(f)) { fail(`${f} is missing`); continue; }
    const t = readFileSync(f, "utf8");
    check(/^---\ntitle: .+\ngroup: .+\norder: \d+\nsummary: .+\n---\n/.test(t) && t.length > 800, `docs/${slug}: frontmatter and body`, `${f}: frontmatter or length is wrong`);
  }
  const have = new Set(readdirSync("src/content/docs").map((f) => f.replace(/\.md$/, "")));
  for (const p of PLANNED) if (!have.has(p.slug)) fail(`docs page "${p.slug}" is planned by the site but has no file`);
  const links = [...readFileSync("src/content/docs/quickstart.md", "utf8").matchAll(/\]\(\/docs\/([a-z]+)\)/g)].map((m) => m[1]);
  for (const l of links) if (!have.has(l)) fail(`quickstart links to /docs/${l}, which does not exist`);
  const llms = buildLlmsTxt("https://example.test");
  check(llms.startsWith("# NiryatIQ\n") && llms.includes("/openapi.json") && llms.includes("/docs/webhooks") && DOC_LINKS.every(([s]) => llms.includes(`/docs/${s})`)), `llms.txt links every docs page (${llms.length} chars)`, "llms.txt is incomplete");
  for (const [k, v] of Object.entries({ "api.md lists every webhooks path": ["/webhooks/{id}/test", "/webhooks/deliveries"], "api.md lists search and ask": ["GET /search", "POST /ask"] })) {
    const t = readFileSync("src/content/docs/api.md", "utf8");
    check((v as string[]).every((s) => t.includes(s)), k);
  }

  // MCP: lists its four tools for a secret key, through the real route
  const { createTestDb } = await import("../src/lib/db/test-db");
  const { __useTestDb } = await import("../src/lib/db/client");
  const { orgs } = await import("../src/lib/db/schema");
  const { createKey } = await import("../src/lib/platform/keys");
  const t = await createTestDb();
  __useTestDb(t.db);
  try {
    await t.db.insert(orgs).values({ id: "org_check", name: "Check Co" });
    const k = await createKey(t.db, { orgId: "org_check", name: "check", kind: "secret" });
    const { POST } = await import("../src/app/api/mcp/route");
    const res = await POST(new Request("http://localhost/api/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${k.key}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }) }));
    const body = await res.text();
    const line = body.split("\n").find((l) => l.startsWith("data:"));
    const names = ((line ? JSON.parse(line.slice(5)) : JSON.parse(body)).result.tools as Array<{ name: string }>).map((x) => x.name).sort();
    check(JSON.stringify(names) === JSON.stringify(["ask_history", "get_shipment_status", "list_findings", "search_repository"]), `mcp lists ${names.join(", ")}`);
    const anon = await POST(new Request("http://localhost/api/mcp", { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: "{}" }));
    check(anon.status === 401, "mcp refuses a call without a key (401)", `mcp answered ${anon.status} without a key`);
  } finally { __useTestDb(null); await t.close(); }
}
main().then(() => { if (bad.length) { console.error(`\ncheck:platform FAILED (${bad.length})`); process.exit(1); } }).catch((e) => { console.error(e); process.exit(1); });
