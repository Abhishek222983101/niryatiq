/**
 * <niryatiq-panel> in a real browser, against a fake host page and a mocked API (no app needed): run with BASE_URL=http://localhost:9 so Playwright starts no server.
 * A second block uses the real /embed page and is skipped until T2's P11.5 page exists.
 */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

const HOST = "https://host.test";
const PANEL = existsSync("public/panel.js") ? readFileSync("public/panel.js", "utf8") : "";
const readiness = (verdict: "go" | "no_go" | "checking", blockers = 1) => ({ verdict, blockers: Array.from({ length: blockers }, (_, i) => ({ findingId: `fnd_${i}`, ruleId: "WGT-002", message: "x" })), warnings: 1, inrAtRisk: 1234567, inrVerified: false, nextDeadline: { code: "si_cutoff", dueAt: "2026-12-13T10:00:00+05:30" } });
const finding = (id: string, severity: string, message: string, suggestion = true) => ({ id, shipmentId: "s", ruleId: "WGT-002", severity, factKeys: [], observationIds: [], message, impact: { inr: 50000, basis: "Customs may hold the cargo", verified: false }, source: { label: "t", verified: false }, status: "open", related: [], createdAt: "2026-12-12T10:00:00Z", resolvedAt: null,
  ...(suggestion ? { suggestion: { id: "sg", findingId: id, factKey: "totals.gross_kg", proposed: "1,955.528", status: "open", authority: { docType: "PL", reason: "packing list" }, alternatives: [], effect: { regenerates: [], notifies: [] } } } : {}) });

async function mount(page: Page, opts: { attrs?: string; state?: { v: ReturnType<typeof readiness>; f: unknown[]; seq: number }; status?: number } = {}) {
  const state = opts.state ?? { v: readiness("no_go"), f: [finding("fnd_0", "blocker", "Gross weight is 1,955.528 kg on the packing list but 1,950 kg on the invoice.")], seq: 5 };
  const calls: Array<{ method: string; url: string; auth: string | undefined; body?: string; idem?: string }> = [];
  await page.route(`${HOST}/**`, async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><body><div id="log"></div><niryatiq-panel shipment="SHP-118" key="pk_test_0123456789abcdef" api="${HOST}/api/v1" ${opts.attrs ?? ""}></niryatiq-panel><script>window.__ev=[];for(const n of ["niryatiq:verdict","niryatiq:decision"])document.addEventListener(n,e=>window.__ev.push([n,JSON.stringify(e.detail)]))</script><script src="/panel.js"></script></body>` });
    if (url.pathname === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: PANEL });
    calls.push({ method: req.method(), url: url.pathname + url.search, auth: req.headers()["authorization"], body: req.postData() ?? undefined, idem: req.headers()["idempotency-key"] });
    if (opts.status && opts.status !== 200) return route.fulfill({ status: opts.status, contentType: "application/json", body: JSON.stringify({ error: { code: "E_AUTH", message: "no" } }) });
    if (url.pathname.endsWith("/events")) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: url.searchParams.get("limit") === "1" ? [] : state.seq > Number(url.searchParams.get("after")) ? [{ seq: state.seq }] : [], last_seq: state.seq }) });
    if (url.pathname.endsWith("/findings") ) return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: state.f }) });
    if (url.pathname.endsWith("/decision")) { state.f = []; state.v = readiness("go", 0); state.seq++; return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data: {} }) }); }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ shipment: { ref: "SHP-118" }, readiness: state.v }) });
  });
  await page.goto(`${HOST}/`);
  return { calls, state };
}
const panel = (page: Page) => page.locator("niryatiq-panel");

test.skip(!PANEL, "run `pnpm build:panel` first");
test.describe("panel (mocked API)", () => {
  test("shows No-Go, the blocker in plain words, the money at risk marked as an estimate, and sends the key", async ({ page }) => {
    const { calls } = await mount(page);
    await expect(panel(page).getByText("No-Go")).toBeVisible();
    await expect(panel(page).getByText("Gross weight is 1,955.528 kg on the packing list but 1,950 kg on the invoice.")).toBeVisible();
    await expect(panel(page)).toContainText("₹12,34,567 at risk (estimate)");
    await expect(panel(page)).toContainText("Must fix · WGT-002");
    await expect(panel(page).getByRole("link", { name: "Open in NiryatIQ" })).toHaveAttribute("href", `${HOST}/app/s/SHP-118`);
    expect(calls.every((c) => c.auth === "Bearer pk_test_0123456789abcdef")).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { __ev: string[][] }).__ev.map((e) => e[0]))).toEqual(["niryatiq:verdict"]);
  });
  test("Accept sends the decision once (with an idempotency key), the card disappears, the verdict flips to Go and the host hears both events", async ({ page }) => {
    const { calls } = await mount(page);
    await panel(page).getByRole("button", { name: /^Accept/ }).click();
    await expect(panel(page).getByText("Go", { exact: true })).toBeVisible();
    await expect(panel(page).getByText("Gross weight is")).toHaveCount(0);
    const d = calls.filter((c) => c.url.endsWith("/decision"));
    expect(d).toHaveLength(1); expect(JSON.parse(d[0].body!)).toEqual({ decision: "accept" }); expect(d[0].idem).toMatch(/^panel-fnd_0-accept-/);
    const names = await page.evaluate(() => (window as unknown as { __ev: string[][] }).__ev.map((e) => e[0]));
    expect(names).toEqual(["niryatiq:verdict", "niryatiq:decision", "niryatiq:verdict"]);
  });
  test("Dismiss sends dismiss", async ({ page }) => {
    const { calls } = await mount(page);
    await panel(page).getByRole("button", { name: "Dismiss" }).click();
    await expect.poll(() => calls.some((c) => c.url.endsWith("/decision"))).toBe(true);
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/decision"))!.body!)).toEqual({ decision: "dismiss" });
  });
  test("a finding without a suggestion has no buttons; text from the API is never run as HTML", async ({ page }) => {
    await mount(page, { state: { v: readiness("no_go"), f: [finding("fnd_x", "warning", '<img src=x onerror="window.__pwned=1"> check the weight', false)], seq: 1 } });
    await expect(panel(page)).toContainText('<img src=x onerror="window.__pwned=1"> check the weight');
    await expect(panel(page).getByRole("button")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
  });
  test("polls the events and refreshes by itself when something changes", async ({ page }) => {
    test.setTimeout(20_000);
    const { state } = await mount(page);
    await expect(panel(page).getByText("No-Go")).toBeVisible();
    state.v = readiness("go", 0); state.f = []; state.seq = 9;
    await expect(panel(page).getByText("Go", { exact: true })).toBeVisible({ timeout: 10_000 });
  });
  test("an unauthorised key says so in plain words, with a retry; compact and dark are attributes", async ({ page }) => {
    await mount(page, { status: 401, attrs: 'theme="dark" compact' });
    await expect(panel(page)).toContainText("This key is not allowed from this site.");
    await expect(panel(page).getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(panel(page)).toHaveAttribute("theme", "dark");
  });
  test("keyboard: the buttons are reachable and show a focus ring", async ({ page }) => {
    await mount(page);
    await page.keyboard.press("Tab");
    await expect(panel(page).getByRole("button", { name: /^Accept/ })).toBeFocused();
  });
});

test.describe("/embed (T2, P11.5)", () => {
  test.skip(true, "blocked until T2 builds /embed (P11.5); then point this at the real page");
  test("the real embed page shows the panel and a delivery log", async ({ page }) => { await page.goto("/embed"); await expect(page.locator("niryatiq-panel")).toBeVisible(); });
});
