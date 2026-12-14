import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { registerTools, verifyMcpToken } from "@/lib/platform/mcp";

/** MCP over Streamable HTTP (stateless). Bearer: a secret key with shipments:read. Four read-only tools; nothing here can approve or send anything. */
const handler = createMcpHandler((server) => { registerTools(server as never); }, { serverInfo: { name: "niryatiq", version: "1.0.0" } });
const authed = withMcpAuth(handler, (req, bearer) => verifyMcpToken(req, bearer), { required: true, requiredScopes: ["shipments:read"] });

export { authed as GET, authed as POST, authed as DELETE };
