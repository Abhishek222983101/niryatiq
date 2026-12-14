import { buildOpenApi } from "@/lib/platform/openapi";

/** The machine-readable API surface (OpenAPI 3.1), generated from the endpoint registry. Public. */
export async function GET(): Promise<Response> {
  return Response.json(buildOpenApi(process.env.PUBLIC_BASE_URL), { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
