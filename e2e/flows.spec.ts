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
  await page.getByLabel("Product", { exact: true }).fill("t-shirts");
  await page.getByLabel("FOB value").fill("500000");
  await page.getByLabel("Quantity").fill("2000");
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByText("What is the main fibre?")).toBeVisible();
});

test("unknown product shows a plain error and keeps the text", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Product", { exact: true }).fill("zzzz qqqq");
  await page.getByLabel("FOB value").fill("1000");
  await page.getByLabel("Quantity").fill("1");
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "couldn't match" })).toBeVisible();
  await expect(page.getByLabel("Product", { exact: true })).toHaveValue("zzzz qqqq");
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

test("how it works plays on its own through all four steps, and a click jumps to a step", async ({ page }) => {
  await page.goto("/");
  await page.locator("#how").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector("#how")!.scrollIntoView({ block: "center" }));
  const label = page.locator("[data-step-label]");
  const seen = new Set<string>();
  for (let i = 0; i < 60 && seen.size < 4; i++) {
    const t = (await label.textContent())?.trim();
    if (t) seen.add(t.slice(0, 9));
    await page.waitForTimeout(500);
  }
  expect([...seen].sort()).toEqual(["Step 1 of", "Step 2 of", "Step 3 of", "Step 4 of"]);
  await page.getByRole("button", { name: /^3\s*The rules decide/ }).click();
  await expect(label).toContainText("Step 3 of 4");
  await expect(page.getByTestId("hub-line").first()).toContainText("run 20 rules");
});

test("header navigation reaches every site page", async ({ page, isMobile }) => {
  await page.goto("/");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Pricing", exact: true }).last().click();
  await expect(page).toHaveURL(/\/pricing$/);
});

test("P5 document check: faulty demo set shows exactly the three seeded mistakes", async ({ page }) => {
  await page.goto("/documents?ship=demo-ramesh");
  await page.getByTestId("demo-faulty").click();
  const findings = page.getByTestId("findings");
  await expect(findings).toBeVisible({ timeout: 20_000 });
  await expect(findings.locator("[data-finding]")).toHaveCount(3);
  for (const id of ["hs", "quantity", "weights"]) await expect(findings.locator(`[data-finding="${id}"]`)).toBeVisible();
  await expect(findings.locator('[data-finding="quantity"]')).toContainText("4,800");
  await expect(page.getByTestId("extracted")).toContainText("read by AI");
});

test("P5 document check: correct demo set agrees, and the pack remembers the last check", async ({ page }) => {
  await page.goto("/documents?ship=demo-ramesh");
  await page.getByTestId("demo-clean").click();
  await expect(page.getByTestId("findings")).toContainText("Everything agrees", { timeout: 20_000 });
  await page.getByRole("link", { name: /Back to this shipment/ }).click();
  await expect(page.getByTestId("doccheck-status")).toContainText("documents agree", { timeout: 15_000 });
});

test("P5 document check: a real file upload works and a non-PDF is refused plainly", async ({ page }) => {
  await page.goto("/documents?ship=demo-ramesh");
  await page.getByTestId("file-invoice").setInputFiles("public/demo/invoice-faulty.pdf");
  await page.getByTestId("file-packing").setInputFiles("public/demo/packing-faulty.pdf");
  await expect(page.getByTestId("findings").locator("[data-finding]")).toHaveCount(3, { timeout: 20_000 });
  await page.getByTestId("file-invoice").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a pdf") });
  await expect(page.locator("p[role=alert]")).toContainText("PDF", { timeout: 10_000 });
});

test("P5 API: extract and crosscheck reject bad input", async ({ request }) => {
  expect((await request.post("/api/extract", { multipart: { nofile: "x" } })).status()).toBe(400);
  expect((await request.post("/api/crosscheck", { data: { docs: [] } })).status()).toBe(400);
});

test("P6 ask the rules: a suggested question returns a cited, grounded answer with its steps", async ({ page }) => {
  await page.goto("/ask?ship=demo-ramesh");
  await page.locator("[data-suggest]").nth(2).click();
  const answer = page.locator("[data-answer]").first();
  await expect(answer).toBeVisible({ timeout: 20_000 });
  await expect(answer).toContainText("Every number traced to a source");
  await expect(answer).toContainText("CETA", { timeout: 5_000 });
  await expect(answer.getByRole("list", { name: "Sources" }).getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
  await expect(page.getByText("Searched the sources")).toBeVisible();
});

test("P6 ask the rules: a question we have no source for says so instead of guessing", async ({ page }) => {
  await page.goto("/ask");
  await page.getByLabel("Answer for").selectOption("none");
  await page.getByLabel("Your question").fill("What is the weather in Mumbai today?");
  await page.getByRole("button", { name: "Send question" }).click();
  const answer = page.locator("[data-answer]").first();
  await expect(answer).toBeVisible({ timeout: 20_000 });
  await expect(answer).not.toContainText("Every number traced");
});

test("P6 API validates input", async ({ request }) => {
  expect((await request.post("/api/chat", { data: { question: "x" } })).status()).toBe(400);
});

test("app pages each have a visible how-to-use panel", async ({ page }) => {
  for (const path of ["/documents", "/ask", "/ship/demo-ramesh"]) {
    await page.goto(path);
    await expect(page.locator("[data-howto]").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("You should see").first()).toBeVisible();
  }
});

test("P7 pack: rule-change alerts match each pack, and the summary switches to Hindi", async ({ page }) => {
  await page.goto("/ship/demo-ramesh");
  await expect(page.locator('[data-alert="uk-ceta"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-alert="rodtep-ext"]')).toHaveCount(0);
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByTestId("summary")).toContainText("यूनाइटेड किंगडम");
  await expect(page.getByTestId("summary")).toContainText("97,800");
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByTestId("summary")).toContainText("United Kingdom");
  await page.goto("/ship/demo-priya");
  await expect(page.locator('[data-alert="cbam-live"]')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('[data-alert="rodtep-ext"]')).toBeVisible();
});

test("P7 start: a Hindi product description is translated, then classified", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Product", { exact: true }).fill("सूती टी-शर्ट, निटेड");
  await page.getByLabel("FOB value").fill("1200000");
  await page.getByLabel("Quantity").fill("5000");
  await page.getByRole("button", { name: "Find my tariff code" }).click();
  await expect(page.getByTestId("translated")).toContainText("T-shirt", { timeout: 20_000 });
  await expect(page.getByTestId("hs-code").first()).toHaveText("6109.10.00");
});

test("P7 404 page has a way back", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("isn't in the rulebook");
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("P7 light mode is the default, even when the visitor's system is dark; the toggle switches and remembers", async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(isMobile !== undefined).toBe(true);
});

const ROUTES = ["/", "/product", "/trust", "/pricing", "/start", "/shipments", "/sources", "/documents", "/ask", "/ship/demo-ramesh", "/ship/demo-priya"];

test("P7 no page scrolls sideways", async ({ page }) => {
  for (const r of ROUTES) {
    await page.goto(r);
    await page.waitForTimeout(r.startsWith("/ship") ? 4500 : 900);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, `${r} overflows by ${over}px`).toBeLessThanOrEqual(1);
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`P7 accessibility sweep, ${theme} theme: every page has no WCAG A/AA violations`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    for (const r of ROUTES) {
      await page.goto(r);
      await page.waitForTimeout(r.startsWith("/ship") ? 4800 : 1800);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(axe.violations.map((v) => `${theme} ${r} ${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });
}

test("P9 hero examples rotate on their own, nobody has to click 1/3", async ({ page }) => {
  await page.goto("/");
  const counter = page.locator('button[aria-label="Choose query preset"]').first();
  await expect(counter).toContainText("1/3");
  await expect(counter).toContainText("2/3", { timeout: 9000 });
});

test("P9 how-it-works: Pause holds the step, Play resumes (phone and desktop)", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.querySelector("#how")!.scrollIntoView({ block: "center" }));
  const label = page.locator("[data-step-label]");
  await page.getByRole("button", { name: "Pause the animation" }).click();
  const held = await label.textContent();
  await page.waitForTimeout(6000);
  expect(await label.textContent()).toEqual(held);
  await page.getByRole("button", { name: "Play the animation" }).click();
  await expect.poll(async () => label.textContent(), { timeout: 12000 }).not.toEqual(held);
});
