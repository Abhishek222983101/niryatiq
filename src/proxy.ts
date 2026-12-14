import { NextResponse, type NextRequest } from "next/server";

/**
 * CORS preflight for the public API (P10.1). A browser sends OPTIONS without credentials before a cross-origin call from the panel,
 * so it cannot be checked against a key here: it is answered for any origin, and the real request is then checked against the
 * publishable key's allowed origins in `route()`. Nothing else is touched.
 */
export function proxy(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (req.method !== "OPTIONS" || !origin) return NextResponse.next();
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": origin, Vary: "Origin", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, content-type, idempotency-key, x-request-id", "Access-Control-Max-Age": "600",
    },
  });
}

export const config = { matcher: ["/api/v1/:path*"] };
