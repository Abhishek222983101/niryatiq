import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** NFR-06: axe finds 0 serious or critical violations on every host-shell route (WCAG 2.2 AA tags). */
const ROUTES = ["/app", "/app/inbox", "/app/ask", "/app/radar", "/app/masters", "/app/s/SHP-118", "/app/s/SHP-118?tab=findings", "/app/s/SHP-118?tab=documents", "/app/s/SHP-118?tab=timeline", "/app/s/SHP-119", "/app/s/SHP-118/pack"];

const SITE = ["/", "/proof", "/proof/model-card", "/trust", "/docs", "/docs/quickstart", "/embed"];

for (const route of [...ROUTES, ...SITE]) {
  test(`axe: ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(700);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("axe: the evidence drawer and the findings resolver", async ({ page }) => {
  await page.goto("/app/s/SHP-118?doc=doc_ci&obs=obs_CI_totals.gross_kg&fact=totals.gross_kg");
  await expect(page.getByTestId("evidence-drawer")).toBeVisible();
  await page.waitForTimeout(600);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});
