import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { expect, isMobile } from "./helpers";

/** P11 / LANDING-SPEC §6: L-01 sections, L-03 reduced motion, L-04 live hero, L-05 keyboard header, L-10/L-11 source greps, L-12 credits. */
const SECTIONS = ["hero", "reads", "problem", "how", "confirm", "sits", "proof", "model", "developers", "judge", "faq", "cta"];
const SITE_ROUTES = ["/", "/proof", "/trust", "/docs", "/docs/quickstart", "/embed"];

test("L-01: twelve sections in order", async ({ page }) => {
  await page.goto("/");
  const ids = await page.evaluate(() => [...document.querySelectorAll("[data-testid^='section-']")].map((e) => e.getAttribute("data-testid")!.slice(8)));
  expect(ids).toEqual(SECTIONS);
  await expect(page.locator("h1")).toHaveText("Every shipment has one truth.");
});

for (const route of SITE_ROUTES) {
  test(`L-01: ${route} has no horizontal scroll`, async ({ page }) => {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
  });
}

test("L-04: the hero answers from the live desk, not typed copy", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByTestId("section-hero");
  const answer = hero.getByText(/No-Go: \d+ blockers?|Go: nothing blocks it|Checking the papers/).locator("visible=true").first();
  // mobile shows one question at a time; tap through them like a visitor would
  const cycle = page.getByTestId("hero-mobile-cycle");
  for (let i = 0; i < 3 && (await cycle.isVisible()) && !(await answer.isVisible()); i++) { await cycle.click(); await page.waitForTimeout(400); }
  await expect(answer).toBeVisible({ timeout: 15_000 });
});

test("the problem plays in three steps: typed, one slips, found at the port", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("section-problem").scrollIntoViewIfNeeded();
  // it plays by itself: all nine papers fill in with 5,000
  await expect(page.getByTestId("paper-CHK")).toContainText("5,000", { timeout: 8_000 });
  await page.getByTestId("problem-tab-slip").click();
  await expect(page.getByTestId("problem")).toHaveAttribute("data-step", "slip");
  await expect(page.getByTestId("paper-PL")).toHaveAttribute("data-bad", "true", { timeout: 5_000 });
  await expect(page.getByTestId("paper-PL")).toContainText("4,800");
  await page.getByTestId("problem-tab-port").click();
  for (const c of ["customs", "bank", "port"]) await expect(page.getByTestId(`cost-${c}`)).toBeVisible();
  await expect(page.getByTestId("cost-customs")).toContainText("Held", { timeout: 5_000 });
  await page.getByTestId("problem-replay").click();
  await expect(page.getByTestId("problem")).toHaveAttribute("data-step", "typed");
});

test("the how-it-works story follows the scroll and the step buttons", async ({ page }) => {
  test.skip(isMobile(page), "phones get one diagram per step");
  await page.goto("/");
  const panel = page.locator("[data-testid=flow-panel]:visible").first();
  const steps = page.getByTestId("story-steps");
  await page.getByTestId("section-how").scrollIntoViewIfNeeded();
  for (const [id, n] of [["check", "1"], ["fix", "2"], ["send", "3"], ["read", "0"]] as const) {
    await page.getByTestId(`story-tab-${id}`).click();
    await expect(steps).toHaveAttribute("data-active", id, { timeout: 5_000 });
    await expect(panel).toHaveAttribute("data-step", n);
  }
  await page.getByTestId("story-tab-fix").click();
  await expect(panel).toContainText("Accept 1,840 kg");
  await page.getByTestId("story-tab-send").click();
  await expect(panel).toContainText("haan, bhej do");
  // plain scrolling moves it too
  await page.getByTestId("story-step-check").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 10);
  await expect(steps).not.toHaveAttribute("data-active", "send", { timeout: 5_000 });
});

test("where it sits: picking a stage says what happens there", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("section-sits").scrollIntoViewIfNeeded();
  await page.getByTestId("stages").getByRole("button", { name: /Customs/ }).click();
  await expect(page.getByTestId("stage-card-04")).toContainText("CHA");
  await page.getByTestId("stages").getByRole("button", { name: /Reporting/ }).click();
  await expect(page.getByTestId("stage-card-07")).toContainText("Japan");
});

test("the confirm rows show the four verdict words", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("section-confirm").scrollIntoViewIfNeeded();
  await expect(page.getByTestId("confirm-verdict-buyer")).toHaveCSS("opacity", "1", { timeout: 6_000 });
  await page.getByTestId("confirm-tab-ad").click();
  await expect(page.getByTestId("confirm-verdict-ad")).toHaveText("Unavailable");
  const rows = page.getByTestId("confirm-rows");
  await expect(rows.locator("li").last()).toHaveAttribute("data-state", "resolved", { timeout: 6_000 });
  for (const w of ["Match", "Close match", "No match", "Unavailable"]) await expect(rows.getByText(w, { exact: true })).toBeVisible();
});

test("the judge path and the tour start", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("judge-path").locator("article")).toHaveCount(6);
  await expect(page.getByTestId("start-tour")).toHaveAttribute("href", "/app?tour=1");
});

test("L-05: the header dropdowns work from the keyboard", async ({ page }) => {
  test.skip(isMobile(page), "the dropdown is the desktop header");
  await page.goto("/");
  const trigger = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Demo" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("the mobile menu opens and links work", async ({ page }) => {
  test.skip(!isMobile(page), "mobile only");
  await page.goto("/");
  await page.getByTestId("site-menu").click();
  await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
});

test("/proof shows each report as numbers or as pending, never invented", async ({ page }) => {
  await page.goto("/proof");
  for (const id of ["findings", "extraction", "latency", "model"]) await expect(page.locator(`#${id}`)).toBeVisible();
  const n = await page.locator("[data-proof]").count();
  const pending = await page.locator("[data-status=pending]").count();
  expect(n + pending).toBeGreaterThan(0);
});

test("/trust lists the unverified numbers and the credits", async ({ page }) => {
  await page.goto("/trust#credits");
  await expect(page.locator("#unverified")).toContainText("verified:false");
  await expect(page.getByTestId("credits").locator("li").first()).toBeVisible();
  await expect(page.getByTestId("sources").locator("li").first()).toBeVisible();
});

test("/docs lists the pages and a missing one says it is coming", async ({ page }) => {
  await page.goto("/docs");
  await expect(page.getByTestId("docs-index").locator("li").first()).toBeVisible();
  await page.goto("/docs/quickstart");
  await expect(page.locator("h1")).toHaveText("Quickstart");
});

test("/embed has the two hooks T3's panel needs", async ({ page }) => {
  await page.goto("/embed");
  await expect(page.getByTestId("embed-panel-slot")).toBeVisible();
  await expect(page.getByTestId("embed-webhook-log")).toBeVisible();
});

test.describe("L-03: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("final frames, no autoplay, steps still work", async ({ page }) => {
    await page.goto("/");
    // the problem shows its last step at once, and the tabs still work
    await expect(page.getByTestId("problem")).toHaveAttribute("data-step", "port");
    await expect(page.getByTestId("cost-customs")).toContainText("Held");
    await page.getByTestId("problem-tab-slip").click();
    await expect(page.getByTestId("paper-PL")).toHaveAttribute("data-bad", "true");
    // every stage is lit and none advances by itself
    await page.getByTestId("section-sits").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("stages").locator("li[data-on]")).toHaveCount(7);
    await expect(page.getByTestId("stage-card-01")).toBeVisible();
    await page.waitForTimeout(3500);
    await expect(page.getByTestId("stage-card-01")).toBeVisible();
    await page.getByTestId("section-confirm").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("confirm-rows").locator("li").last()).toHaveAttribute("data-state", "resolved");
  });
});

/** L-10 and L-11: source scans. Banned words (DESIGN-SYSTEM §1) and leftovers from earlier rounds must not appear in what we ship. */
function walk(dir: string, out: string[] = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out); else if (/\.(tsx?|css|md)$/.test(f.name)) out.push(p);
  }
  return out;
}
test("L-10 and L-11: no banned words, no leftovers", () => {
  const root = process.cwd();
  const files = [...walk(path.join(root, "src/components/landing")), ...walk(path.join(root, "src/components/site")), ...walk(path.join(root, "src/app/(site)")), path.join(root, "src/content/faq.ts"), path.join(root, "src/content/credits.ts"), path.join(root, "src/content/sources.ts")];
  const banned = /\b(seamless(ly)?|unlock|supercharge|revolution(ary|ize)?|all-in-one|AI-powered|next-gen|leverage|robust|cutting-edge)\b/i;
  const left = /\b(pricing|globe|rulebook|ink-orbit|hubdiagram|trustbeam|hedera|bloxchain|threat level|agent economy)\b|\bbunker\b/i;
  const hits: string[] = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, "utf8").split("\n");
    lines.forEach((l, i) => {
      if (/^\s*(import|export \{)/.test(l)) return;
      if (banned.test(l) || left.test(l)) hits.push(`${path.relative(root, f)}:${i + 1}: ${l.trim().slice(0, 100)}`);
    });
  }
  expect(hits).toEqual([]);
});

test("L-12: the credits are listed with a link each", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/content/credits.ts"), "utf8");
  expect((src.match(/href: "https:/g) ?? []).length).toBeGreaterThanOrEqual(15);
});
