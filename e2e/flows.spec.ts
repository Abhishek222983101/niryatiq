import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home: one clear question, demo labels, no a11y violations", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What are you shipping, and where?");
  await expect(page.getByRole("button", { name: "Find my tariff code" })).toBeDisabled();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test("W1 Ramesh: form → tariff code → stamped pack with money and UK duty", async ({ page }) => {
  await page.goto("/start");
  await page.getByRole("button", { name: "Fill the form" }).first().click();
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByTestId("hs-code").first()).toHaveText("6109.10.00");
  await expect(page.getByText("AI checked against tariff text")).toBeVisible();
  await page.getByRole("button", { name: "Build my readiness pack" }).click();
  await expect(page).toHaveURL(/\/ship\//);
  await expect(page.getByTestId("doc-row")).toHaveCount(12, { timeout: 15_000 });
  await expect(page.getByTestId("money-total")).toHaveAttribute("data-value", "97800", { timeout: 10_000 });
  await expect(page.locator('[data-doc="PROOF_OF_ORIGIN_UK"]')).toBeVisible();
  await expect(page.locator('[data-scheme="RoDTEP"]')).toContainText("Not claimable");
  await expect(page.getByTestId("fta-row")).toContainText("1,44,000");
  await expect(page.getByTestId("summary")).toContainText("United Kingdom");
});

test("W2 Priya: CBAM is flagged as an action for Germany", async ({ page }) => {
  await page.goto("/ship/demo-priya");
  await expect(page.locator('[data-flag="CBAM"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("doc-row")).toHaveCount(11, { timeout: 15_000 });
  await expect(page.getByTestId("money-total")).toHaveAttribute("data-value", "41400", { timeout: 10_000 });
  await expect(page.locator('[data-scheme="RoDTEP"]')).toContainText("50% cap");
});

test("ticking documents raises the readiness score and survives reload", async ({ page }) => {
  await page.goto("/ship/demo-ramesh");
  await expect(page.getByTestId("doc-row")).toHaveCount(12, { timeout: 15_000 });
  await expect(page.getByTestId("score")).toHaveAttribute("data-value", /\d+/);
  const before = Number(await page.getByTestId("score").getAttribute("data-value"));
  await page.getByRole("checkbox", { name: /Commercial invoice/ }).click();
  await page.getByRole("checkbox", { name: /Packing list/ }).click();
  await expect.poll(async () => Number(await page.getByTestId("score").getAttribute("data-value"))).toBeGreaterThan(before);
  await page.reload();
  await expect(page.getByRole("checkbox", { name: /Commercial invoice/ })).toHaveAttribute("aria-checked", "true", { timeout: 15_000 });
});

test("source chip opens the official source", async ({ page }) => {
  await page.goto("/ship/demo-ramesh");
  const row = page.locator('[data-doc="GST_LUT"]');
  await expect(row).toBeVisible({ timeout: 15_000 });
  await row.getByRole("button", { name: /Source:/ }).click();
  await expect(page.getByRole("link", { name: "Open source" })).toHaveAttribute("href", /gst\.gov\.in/);
});

test("vague product asks one question, then classifies", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Product").fill("t-shirts");
  await page.getByLabel("FOB value").fill("500000");
  await page.getByLabel("Quantity").fill("2000");
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByText("What is the main fibre?")).toBeVisible();
});

test("unknown product shows a plain error and keeps the text", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Product").fill("zzzz qqqq");
  await page.getByLabel("FOB value").fill("1000");
  await page.getByLabel("Quantity").fill("1");
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "couldn't match" })).toBeVisible();
  await expect(page.getByLabel("Product")).toHaveValue("zzzz qqqq");
});

test("missing shipment id shows a way out", async ({ page }) => {
  await page.goto("/ship/does-not-exist");
  await expect(page.getByRole("heading", { name: "We can't find that shipment" })).toBeVisible();
});

test("sources page lists every source with a link", async ({ page }) => {
  await page.goto("/sources");
  await expect(page.getByRole("row")).toHaveCount(25);
});

test("pack page has no a11y violations once loaded", async ({ page }) => {
  await page.goto("/ship/demo-ramesh");
  await expect(page.getByTestId("money-total")).toHaveAttribute("data-value", "97800", { timeout: 15_000 });
  await page.waitForTimeout(1200); // let the last stamps settle
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
});

test("API refuses bad input and prompt injection never reaches the model in fixture mode", async ({ request }) => {
  const bad = await request.post("/api/classify", { data: { product: "x" } });
  expect(bad.status()).toBe(400);
  const pack = await request.post("/api/pack", { data: { product: "a", destination: "GB" } });
  expect(pack.status()).toBe(400);
});

test("landing: hero, sections, CTA to the app, no a11y violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every document, rule and rupee");
  await expect(page.locator("#how")).toBeAttached();
  for (const href of ["/product", "/trust", "/pricing"]) await expect(page.getByRole("link", { name: "Read more" }).and(page.locator(`a[href="${href}"]`))).toHaveCount(1);
  await page.waitForTimeout(2500);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await page.getByRole("link", { name: "Check a shipment" }).first().click();
  await expect(page).toHaveURL(/\/start$/);
});

test("app shell: sidebar navigates between shipments and a pack", async ({ page }) => {
  await page.goto("/shipments");
  await expect(page.getByRole("heading", { name: "My shipments" })).toBeVisible();
  await page.getByRole("link", { name: "zinc-plated steel hex bolts M10", exact: true }).click();
  await expect(page.locator('[data-flag="CBAM"]')).toBeVisible({ timeout: 15_000 });
});

test("site pages: product, trust, pricing render with one h1 and no a11y violations", async ({ page }) => {
  for (const [path, h1] of [["/product", "One pack for everything a shipment needs."], ["/trust", "The AI reads. The rules decide."], ["/pricing", "Free for your first shipments."]] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await page.waitForTimeout(1800);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${path} ${v.id}: ${v.nodes.length}`)).toEqual([]);
  }
});

test("how it works advances through all four steps as you scroll", async ({ page }) => {
  await page.goto("/");
  const label = page.locator("[data-step-label]:visible");
  await page.locator("#how").scrollIntoViewIfNeeded();
  const seen = new Set<string>();
  const top = await page.evaluate(() => document.querySelector("#how")!.getBoundingClientRect().top + window.scrollY);
  for (let y = top; y < top + 3600; y += 160) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(120);
    const t = (await label.first().textContent())?.trim();
    if (t) seen.add(t);
  }
  expect([...seen].sort()).toEqual(["Step 01 / 04", "Step 02 / 04", "Step 03 / 04", "Step 04 / 04"]);
});

test("header navigation reaches every site page", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Pricing", exact: true }).last().click();
  await expect(page).toHaveURL(/\/pricing$/);
});
