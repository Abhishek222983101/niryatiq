---
title: MCP tools
group: Integrate
order: 5
summary: Four read-only tools for agents.
---

An agent that speaks the Model Context Protocol can ask NiryatIQ about shipments. The server is read-only: there is no tool that approves, sends or changes anything, by design.

- **Endpoint:** `POST https://niryatiqai.vercel.app/api/mcp` (Streamable HTTP, stateless)
- **Auth:** `Authorization: Bearer sk_…` with the scope `shipments:read`. Publishable keys and browser sessions are refused.

```json title="Client configuration"
{ "mcpServers": { "niryatiq": { "url": "https://niryatiqai.vercel.app/api/mcp", "headers": { "Authorization": "Bearer sk_your_key" } } } }
```

## Tools

| Tool | Input | Returns |
|---|---|---|
| `get_shipment_status` | `{ ref }` | Go / No-Go, blockers, warnings, money at risk (an estimate unless verified), the next deadline and the top findings |
| `list_findings` | `{ ref, status? }` | Findings with plain messages, what is at stake and the suggested fix |
| `search_repository` | `{ q?, filters?: { buyer, country, hs, from, to, rule }, limit? }` | Matching documents, findings and past shipments |
| `ask_history` | `{ question }` | The same answer as `POST /ask`: the query it understood, the rows, a sentence and the SQL shown |

Errors come back as a tool result with `isError: true` and a plain message ("No shipment SHP-999."). Requests count towards the same limit of 60 a minute per key, and `ask_history` is limited to 12 questions per 10 minutes.

> [!WARN]
> Approvals never go through an agent channel. If an agent finds a problem, it can tell a person; the person approves in the app.
