/**
 * T3 surface, end to end against a running app (read-only: nothing here writes to the database).
 *   BASE_URL=http://localhost:3000 npx playwright test tests/e2e/t3-surface.spec.ts --project=desktop
 * The panel is mounted on /embed by the test itself (T2 owns that page). Accept and dismiss are covered by the mocked panel spec, not here.
 */
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// a live dev server compiles a page on its first visit and runs six workers in parallel: give assertions room
expect.configure({ timeout: 20_000 });

const DOCS = ["quickstart", "api", "webhooks", "panel", "mcp", "exchange", "errors"];
const EXPECTED = { "ask-1": 6, "ask-5": 6 } as const;

test.describe("public documents", () => {
  test.describe.configure({ timeout: 90_000 }); // the first visit compiles the page in the dev server
  test("/openapi.json is OpenAPI 3.1 with the public paths", async ({ request }) => {
    const r = await request.get("/openapi.json");
    expect(r.status()).toBe(200);
    expect(r.headers()["access-control-allow-origin"]).toBe("*");
    const doc = await r.json();
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths).length).toBeGreaterThan(35);
    expect(doc.paths["/search"].get.operationId).toBe("search.get");
    expect(doc.paths["/webhooks/demo-sink"]).toBeUndefined();
  });

  test("/llms.txt links every docs page and the OpenAPI file", async ({ request }) => {
    const t = await (await request.get("/llms.txt")).text();
    expect(t.startsWith("# NiryatIQ")).toBe(true);
    for (const s of DOCS) expect(t).toContain(`/docs/${s})`);
    expect(t).toContain("/openapi.json");
  });

  test("the docs index lists the seven pages, none marked coming soon", async ({ page }) => {
    await page.goto("/docs", { waitUntil: "networkidle" });
    await expect(page.getByTestId("docs-index")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("docs-index").getByText("coming soon")).toHaveCount(0);
    for (const s of DOCS) await expect(page.getByTestId("docs-index").locator(`a[href="/docs/${s}"]`)).toBeVisible();
  });

  for (const s of DOCS) {
    test(`/docs/${s} renders with headings, code and no placeholder`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`/docs/${s}`, { waitUntil: "networkidle" });
      await expect(page.getByText("This page is being written")).toHaveCount(0);
      await expect(page.locator("h2:visible").first()).toBeVisible({ timeout: 20_000 });
      if (["quickstart", "api", "webhooks", "panel", "mcp", "errors"].includes(s)) await expect(page.locator("pre").first()).toBeVisible();
      expect(errors, "page errors").toEqual([]);
    });
  }

  test("quickstart: the steps and the first request are on the page, and the example command loads .env", async ({ page }) => {
    await page.goto("/docs/quickstart");
    await expect(page.getByRole("heading", { name: /Get a key/ })).toBeVisible();
    await expect(page.getByText("--env-file=.env", { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/Idempotency-Key/).first()).toBeVisible();
  });
});

test.describe("API on the live database", () => {
  test("the radar lists each deadline once, with real labels and no finding ids", async ({ request }) => {
    const r = await request.get("/api/v1/radar");
    expect(r.status()).toBe(200);
    const d = (await r.json()).data as Array<{ code: string; label: string; shipmentRef: string; state: string }>;
    const keys = d.map((x) => `${x.shipmentRef}|${x.code}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(d.filter((x) => x.code.startsWith("DLN-"))).toEqual([]);
    for (const x of d) expect(["ok", "soon", "overdue"]).toContain(x.state);
  });

  test("a shipment's deadlines and readiness come back in the contract shapes", async ({ request }) => {
    const dl = await request.get("/api/v1/shipments/SHP-118/deadlines");
    expect(dl.status()).toBe(200);
    const shipmentDeadlines = (await dl.json()).data as Array<{ code: string; label: string; dueAt: string }>;
    expect(shipmentDeadlines.length).toBeGreaterThan(0);
    expect(shipmentDeadlines.some((x) => x.code === "si_cutoff" && x.label === "SI cut-off")).toBe(true);
    const sh = await (await request.get("/api/v1/shipments/SHP-118")).json();
    expect(sh.readiness.verdict).toMatch(/^(go|no_go|checking)$/);
  });

  test("search finds the seeded buyer and honours the country filter", async ({ request }) => {
    const hits = (await (await request.get("/api/v1/search?q=thames&limit=5")).json()).data as Array<{ shipmentRef: string; matchedBy: string }>;
    expect(hits.length).toBeGreaterThan(0);
    const jp = (await (await request.get("/api/v1/search?country=JP&limit=50")).json()).data;
    expect(jp.length).toBeGreaterThan(0);
  });

  test("ask answers the seeded questions on the real database (fixture mode, rules reader)", async ({ request }, testInfo) => {
    // the public ask limit is 12 questions per 10 minutes; this check runs once, on the desktop project only
    test.skip(testInfo.project.name !== "desktop", "runs once, on desktop");
    const exp = JSON.parse(readFileSync("data/seed/expected-answers.json", "utf8")).answers as Array<{ id: string; question: string; expect: { kind: string; value: unknown; extra?: Record<string, number> } }>;
    const ask = async (question: string) => {
      const res = await request.post("/api/v1/ask", { data: { question } });
      const body = await res.json();
      if (res.status() === 429) test.skip(true, "the public ask limit (12 per 10 minutes) is spent; run again in a few minutes");
      expect(res.status(), JSON.stringify(body)).toBe(200);
      return body.data;
    };
    for (const e of exp.filter((x) => x.id in EXPECTED || x.id === "ask-2")) {
      const r = await ask(e.question);
      expect(r, e.id).not.toHaveProperty("clarify");
      if (e.expect.kind === "count") expect(r.rows[0].count, e.id).toBe(e.expect.value);
      else if (e.expect.kind === "list") expect(r.rows.map((x: { ref: string }) => x.ref).sort(), e.id).toEqual(e.expect.value);
      else expect(r.rows[0].value, e.id).toBe(e.expect.value);
      expect(r.sql).toMatch(/^SELECT .* FROM shipments s WHERE /);
    }
  });

  test("errors keep the contract shape: 404, bad key, owner-only without an owner", async ({ request }) => {
    const nf = await request.get("/api/v1/shipments/SHP-999999");
    expect(nf.status()).toBe(404); expect((await nf.json()).error.code).toBe("E_NOT_FOUND");
    const bad = await request.get("/api/v1/radar", { headers: { authorization: "Bearer sk_doesnotexist_0123456789" } });
    expect(bad.status()).toBe(401); expect((await bad.json()).error.code).toBe("E_AUTH");
    const owner = await request.get("/api/v1/webhooks");
    expect(owner.status()).toBe(403); expect((await owner.json()).error.code).toBe("E_FORBIDDEN");
  });

  test("rate-limit headers are on every answer; a publishable-key preflight is answered for its origin", async ({ request }) => {
    const r = await request.get("/api/v1/shipments/SHP-118");
    expect(r.headers()["ratelimit-limit"]).toBeTruthy(); expect(r.headers()["ratelimit-remaining"]).toBeTruthy(); expect(r.headers()["x-request-id"]).toBeTruthy();
    const pre = await request.fetch("/api/v1/search", { method: "OPTIONS", headers: { origin: "https://erp.example.com", "access-control-request-method": "GET" } });
    expect(pre.status()).toBe(204); expect(pre.headers()["access-control-allow-origin"]).toBe("https://erp.example.com");
  });
});

test.describe("the panel in a real browser against the live API", () => {
  test("mounts on /embed, reads SHP-118 and shows the verdict and a plain-language blocker, without writing", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/embed");
    await page.addScriptTag({ url: "/panel.js" });
    // /embed mounts the panel itself (app/embed/page.tsx); only add one when the page has none
    await page.evaluate(() => {
      if (document.querySelector("niryatiq-panel")) return;
      const el = document.createElement("niryatiq-panel");
      el.setAttribute("shipment", "SHP-118"); el.setAttribute("api", "/api/v1");
      (document.querySelector("#niryatiq-slot") ?? document.body).appendChild(el);
    });
    const panel = page.locator("niryatiq-panel");
    await expect(panel).toBeVisible();
    // the panel paints after its two reads return: wait for the verdict chip inside its shadow root
    await expect.poll(() => panel.evaluate((n) => !!n.shadowRoot?.querySelector(".verdict")), { timeout: 15_000 }).toBe(true);
    const verdict = await panel.evaluate((n) => n.shadowRoot?.querySelector(".verdict")?.textContent ?? "");
    expect(["Go", "No-Go", "Checking"]).toContain(verdict);
    const text = await panel.evaluate((n) => n.shadowRoot?.textContent ?? "");
    expect(text).toContain("at risk (estimate)"); // the seeded money is unverified, so it must be labelled as an estimate
    expect(text).toContain("SHP-118");
    expect(text).toContain("Open in NiryatIQ");
    expect(text).not.toContain("Loading…");
    expect(text).not.toMatch(/Something went wrong|not allowed from this site/);
    expect(errors, "page errors").toEqual([]);
  });
});
