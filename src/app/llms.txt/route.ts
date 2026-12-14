import { buildLlmsTxt } from "@/lib/platform/llms";

/** Plain-text summary for language models (llmstxt.org). Public. */
export async function GET(): Promise<Response> {
  return new Response(buildLlmsTxt(process.env.PUBLIC_BASE_URL), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
}
