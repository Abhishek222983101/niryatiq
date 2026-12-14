import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { EP, ENDPOINTS, buildPath, pathParams, routeFileFor } from "@/lib/platform/endpoints";

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith("route.ts") ? [p] : []; });

describe("endpoint registry", () => {
  it("keys equal ids, and (method, path) is unique", () => {
    for (const [k, d] of Object.entries(EP)) expect(d.id, k).toBe(k);
    const seen = new Set<string>();
    for (const d of ENDPOINTS) { const key = `${d.method} ${d.path}`; expect(seen.has(key), key).toBe(false); seen.add(key); }
  });
  it("covers every row of API.md §2 and §2.1", () => {
    const doc = readFileSync("docs/03-SYSTEM/API.md", "utf8");
    const rows = [...doc.matchAll(/^\| `((?:GET|POST|PATCH)[^`]*)`/gm)].map((m) => m[1]);
    const documented = new Set<string>();
    for (const r of rows) for (const part of r.split(" · ")) { const m = part.trim().match(/^(GET|POST|PATCH)\s+(\/\S+)/); if (m) documented.add(`${m[1]} ${m[2].replace(/\{n\}\.png/, "{n}")}`); }
    const have = new Set(ENDPOINTS.map((d) => `${d.method} ${d.path}`));
    const missing = [...documented].filter((d) => !have.has(d) && !/^[A-Z]+ \/(api\/|openapi|llms|panel)/.test(d)); // §7 internal/channel routes are not part of /api/v1
    expect(missing, "documented in API.md but not in the registry").toEqual([]);
  });
  it("every endpoint has a route file exporting its method, and no stray route files exist", () => {
    const expected = new Set(ENDPOINTS.map((d) => routeFileFor(d.path)));
    for (const d of ENDPOINTS) {
      const f = routeFileFor(d.path);
      expect(existsSync(f), `${d.id}: missing ${f}`).toBe(true);
      expect(readFileSync(f, "utf8"), `${f} must export ${d.method}`).toMatch(new RegExp(`export (const|async function) ${d.method}\\b`));
    }
    const actual = walk("src/app/api/v1").map((p) => p.replaceAll("\\", "/"));
    expect(actual.filter((f) => !expected.has(f)), "route files with no registry entry").toEqual([]);
  });
  it("path params are all {name} words and buildPath encodes them", () => {
    for (const d of ENDPOINTS) expect(pathParams(d.path).length).toBe((d.path.match(/\{/g) ?? []).length);
    expect(buildPath("/shipments/{ref}/facts/{key}/restore", { ref: "SHP-118", key: "lines[0].qty" })).toBe("/shipments/SHP-118/facts/lines%5B0%5D.qty/restore");
    expect(() => buildPath("/shipments/{ref}", {})).toThrow();
  });
  it("every endpoint names an owner and a phase; owners are t1 or t3", () => {
    for (const d of ENDPOINTS) { expect(["t1", "t3"]).toContain(d.owner); expect(d.phase).toMatch(/^(P\d+(\.\d+)?|I\d)$/); }
  });
});
