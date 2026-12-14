/** The text of /llms.txt: a plain, link-first summary for language models and the people who write prompts for them (llmstxt.org format). */
import { ENDPOINTS } from "./endpoints";

export const DOC_LINKS: Array<[slug: string, title: string, about: string]> = [
  ["quickstart", "Quickstart", "Get a key, upload a document, read the verdict and findings in three requests."],
  ["api", "API reference", "Every endpoint, authentication, limits, idempotency."],
  ["webhooks", "Webhooks", "Events we send, the signature header and how to verify it, retries."],
  ["panel", "Embeddable panel", "A script tag that shows Go / No-Go and Accept / Dismiss inside your own screens."],
  ["mcp", "MCP tools", "Four read-only tools for agents."],
  ["exchange", "Exchange package", "The structured handoff to the customs broker."],
  ["errors", "Errors", "Every error code and what to do about it."],
];

export function buildLlmsTxt(base = ""): string {
  const b = base.replace(/\/+$/, "");
  const eps = ENDPOINTS.filter((e) => !e.hidden);
  return [
    "# NiryatIQ",
    "",
    "> Document understanding for exporters. NiryatIQ reads the documents of an export shipment (invoice, packing list, LC, booking, checklist), checks them against each other and against the rules, and tells the exporter in plain words what to fix before the shipment moves. API first: everything the app does is available over REST, webhooks, an embeddable panel and read-only MCP tools.",
    "",
    "Things to know before calling it:",
    "- Authenticate with `Authorization: Bearer sk_…` (server) or `pk_…` (browser panel; read and accept/dismiss only).",
    "- Money in the API is integer minor units (paise, cents). Amounts at risk are estimates unless `verified` is true.",
    "- Approving something that sends email or places a call needs a secret key with the `actions:approve` scope, given only to the owner's own system. Publishable keys and MCP can never approve.",
    "- Every POST accepts `Idempotency-Key`. Limit: 60 requests a minute per key (`RateLimit-*` headers).",
    "",
    "## Docs",
    ...DOC_LINKS.map(([slug, title, about]) => `- [${title}](${b}/docs/${slug}): ${about}`),
    "",
    "## Machine-readable",
    `- [OpenAPI 3.1](${b}/openapi.json): every endpoint with its request and response schema`,
    `- [Panel script](${b}/panel.js): \`<niryatiq-panel shipment="SHP-118" key="pk_…" api="${b}/api/v1">\``,
    `- MCP endpoint: ${b}/api/mcp (Streamable HTTP, bearer secret key with shipments:read)`,
    "",
    "## Endpoints",
    ...eps.map((e) => `- \`${e.method} /api/v1${e.path}\`: ${e.summary}`),
    "",
    "## Optional",
    `- [Developer docs index](${b}/docs)`,
    "",
  ].join("\n");
}
