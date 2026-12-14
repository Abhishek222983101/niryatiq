import { ProofChip } from "@/components/kit";
import { Split } from "./kit";
import { Terminal, type TermTab } from "./Terminal";

const BASE = "https://niryatiqai.vercel.app";
const TABS: TermTab[] = [
  { id: "curl", label: "curl", code: `# Upload a document to a shipment\ncurl ${BASE}/api/v1/documents \\\n  -H "Authorization: Bearer sk_live_…" \\\n  -F "file=@02-ci.pdf" \\\n  -F "shipment=SHP-118"\n\n# What is blocking it?\ncurl ${BASE}/api/v1/shipments/SHP-118 \\\n  -H "Authorization: Bearer sk_live_…"` },
  { id: "panel", label: "panel", code: `<!-- One script tag, inside your own screens -->\n<script src="${BASE}/panel.js" defer></script>\n\n<niryatiq-panel\n  shipment="SHP-118"\n  key="pk_demo_…"\n  api="${BASE}/api/v1">\n</niryatiq-panel>\n\n// It tells your page what happened\nel.addEventListener("niryatiq:decision", (e) => console.log(e.detail));` },
  { id: "webhook", label: "webhook", code: `// Verify a delivery (Node)\nimport { createHmac, timingSafeEqual } from "node:crypto";\n\nexport function verify(rawBody, header, secret) {\n  const [t, v1] = header.split(",").map((p) => p.split("=")[1]);\n  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;\n  const mac = createHmac("sha256", secret).update(\`\${t}.\${rawBody}\`).digest("hex");\n  return timingSafeEqual(Buffer.from(mac), Buffer.from(v1));\n}` },
  { id: "mcp", label: "mcp", code: `# Four read-only tools for agents\ncurl -X POST ${BASE}/api/mcp \\\n  -H "Authorization: Bearer sk_live_…" \\\n  -H "content-type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'\n\n# get_shipment_status · list_findings\n# search_repository · ask_history` },
];

/** Section 10. Plug it in with an API key. */
export function DevSection() {
  return (
    <Split
      wide
      title="Plug it in with an API key."
      lead="Your backend, your screens, your agents."
      items={[{ term: "REST and signed webhooks", text: "Upload a paper, read the findings, get the events." }, { term: "One script tag", text: "The panel lives inside your own screens." }, { term: "Read-only tools for agents", text: "Approvals never go through an agent." }]}
      cta={{ href: "/docs", label: "Read the docs" }}
      widget={<div><Terminal tabs={TABS} /><div className="mt-4 flex flex-wrap gap-2"><ProofChip href="/openapi.json" label="openapi.json" /><ProofChip href="/llms.txt" label="llms.txt" /><ProofChip href="/docs" label="Developer docs" /></div></div>}
    />
  );
}
