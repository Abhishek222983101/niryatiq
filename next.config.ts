import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // per-terminal dev build dir (D-F32); unset in production
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // `next dev` must not rewrite AGENTS.md (the build notebook's rules live there, D-F62)
  agentRules: false,
  cacheComponents: true,
  // Packages with native code or runtime file lookups stay as real node_modules at run time (bundling breaks them): OCR, images, PDF/Excel/e-mail readers.
  serverExternalPackages: ["@napi-rs/canvas", "sharp", "tesseract.js", "exceljs", "unzipper", "unpdf", "mailparser", "imapflow", "nodemailer", "@electric-sql/pglite"],
  // Files read at run time (not imported), so the file tracer cannot see them: the OCR language data, the port list, the demo documents and recorded model answers.
  outputFileTracingIncludes: {
    "/api/**": ["./data/tessdata/**/*", "./data/ports.json", "./data/fixtures/**/*", "./data/seed/**/*", "./data/rules/**/*", "./data/*.json"],
  },
  partialPrefetching: true,
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ];
    return [
      { source: "/:path*", headers: common },
      // the API is never framed; script CSP for pages needs per-request nonces and lands with the hardening pass (P12)
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'; default-src 'none'" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
