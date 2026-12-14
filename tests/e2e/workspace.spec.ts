import { test } from "@playwright/test";
import { blockers, expect, isMobile, openFindings, rule, stateFor } from "./helpers";

/** P7.3–P7.5 UI checks on the canned SHP-118 state: readiness, matrix, evidence, resolver. */
test.describe("workspace", () => {
  stateFor(test, "canned");
  test("readiness: No-Go with 5 blockers, ₹ at risk with its basis, next deadline", async ({ page }) => {
    await page.goto("/app/s/SHP-118");
    const card = page.getByTestId("readiness-card");
    await expect(card).toHaveAttribute("data-verdict", "no_go");
    await expect(page.getByTestId("readiness-blockers")).toHaveText("5");
    await expect(page.getByTestId("readiness-inr")).toContainText("₹");
    await page.getByTestId("readiness-inr-why").click();
    await expect(page.getByTestId("readiness-inr-basis")).toContainText("verified:false");
    await expect(card).toContainText("SI cut-off");
    await expect(page.getByTestId("live-desk")).toBeVisible();
  });

  test("matrix: the PL gross weight cell shows the spreadsheet cell H14; Esc closes and returns focus (AC-02, FR-43)", async ({ page }) => {
    await page.goto("/app/s/SHP-118");
    await expect(page.getByTestId("truth-matrix")).toBeVisible();
    const cell = page.getByTestId("cell-totals.gross_kg-PL");
    await cell.click();
    await expect(page.getByTestId("evidence-drawer")).toBeVisible();
    await expect(page.getByTestId("evidence-cell-H14")).toHaveAttribute("data-highlight", "true");
    await expect(page.getByTestId("evidence-raw")).toHaveText("1,840.000");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("evidence-drawer")).toHaveCount(0);
    await expect(cell).toBeFocused();
  });

  test("matrix: the invoice gross weight cell outlines the printed value on the page", async ({ page }) => {
    await page.goto("/app/s/SHP-118");
    await page.getByTestId("cell-totals.gross_kg-CI").click();
    const box = page.getByTestId("evidence-box");
    await expect(box).toBeVisible();
    // the page image settles (loads, then the drawer finishes its slide) before the outline is measured against it
    await expect.poll(async () => {
      const img = await page.getByTestId("evidence-page-img").boundingBox();
      const b = await box.boundingBox();
      return !!(img && b && b.x >= img.x && b.y >= img.y && b.x + b.width <= img.x + img.width + 1 && b.y + b.height <= img.y + img.height + 1);
    }, { timeout: 5000 }).toBe(true);
    await expect(page.getByTestId("evidence-raw")).toContainText("1,480.000"); // the printed words, unit included
    await expect(page.getByTestId("evidence-value")).toContainText("1,480");
  });

  test("matrix: a document that does not state a fact says so, plainly", async ({ page }) => {
    await page.goto("/app/s/SHP-118");
    await page.getByTestId("matrix-only-diff").click();
    // any paper that does not print the fact (the SI now prints the booking number, so pick a real gap, not a fixed cell)
    await page.locator("[data-testid^='cell-'][data-verdict='unavailable']").first().click();
    await expect(page.getByTestId("evidence-unavailable")).toContainText("doesn't state");
  });

  test("matrix: arrow keys move between cells; verdicts always carry a word", async ({ page }) => {
    await page.goto("/app/s/SHP-118");
    const first = page.getByTestId("cell-totals.gross_kg-CI");
    await first.focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("[data-testid^='cell-totals.gross_kg-']:focus")).toHaveCount(1);
    await expect(page.getByTestId("verdict-legend")).toContainText("No match");
    await expect(first).toContainText("No match");
  });

  test("findings: accept turns the cell green, drops the blocker, and can be undone", async ({ page }) => {
    await openFindings(page);
    expect(await blockers(page)).toBe(5);
    await rule(page, "WGT-002").click();
    await page.getByTestId("finding-accept-WGT-002").click();
    await expect.poll(() => blockers(page), { timeout: 2000 }).toBe(4);
    await page.getByTestId("tab-matrix").click();
    const ci = page.getByTestId("cell-totals.gross_kg-CI");
    await expect(ci).toHaveAttribute("data-verdict", "match");
    await expect(ci).toContainText("after regeneration");
    await expect(page.getByTestId("cell-after-totals.gross_kg-CI")).toHaveText(/1,480/);
    await page.getByTestId("tab-findings").click();
    await page.getByTestId("undo-WGT-002").click();
    await expect.poll(() => blockers(page), { timeout: 4000 }).toBe(5);
  });

  test("findings: another value needs a reason; dismiss needs a reason", async ({ page }) => {
    await openFindings(page);
    await rule(page, "PRC-001").click();
    await page.getByTestId("finding-override-PRC-001").click();
    await page.getByTestId("override-value").fill("3.30");
    await page.getByTestId("decision-submit").click();
    await expect(page.getByTestId("override-form-PRC-001").getByRole("alert")).toContainText("at least 5 characters");
    await page.getByTestId("override-reason").fill("Buyer agreed a lower price");
    await page.getByTestId("decision-submit").click();
    await expect.poll(() => blockers(page), { timeout: 2000 }).toBe(4);
    await expect(page.getByTestId("decided-list").getByTestId("finding-PRC-001")).toContainText("Used another value");

    await rule(page, "DOC-002").click();
    await page.getByTestId("finding-dismiss-DOC-002").click();
    await page.getByTestId("decision-submit").click();
    await expect(page.getByTestId("dismiss-form-DOC-002").getByRole("alert")).toContainText("reason");
    await page.getByTestId("dismiss-reason").fill("Handled outside NiryatIQ");
    await page.getByTestId("decision-submit").click();
    await expect.poll(() => blockers(page), { timeout: 2000 }).toBe(3);
  });

  test("findings: j/k move, a accepts the open one (keyboard path)", async ({ page }) => {
    test.skip(isMobile(page), "keyboard shortcuts are for desktop");
    await openFindings(page);
    await expect(page.getByTestId("finding-QTY-001").first()).toHaveAttribute("data-open", "true");
    await page.keyboard.press("j");
    await expect(page.getByTestId("finding-WGT-002").first()).toHaveAttribute("data-open", "true");
    await page.keyboard.press("k");
    await expect(page.getByTestId("finding-QTY-001").first()).toHaveAttribute("data-open", "true");
    await page.keyboard.press("a");
    await expect.poll(() => blockers(page), { timeout: 2000 }).toBe(4);
  });

  test("findings: all 5 accepted flips the card to Go and offers the pack", async ({ page }) => {
    await openFindings(page);
    for (const r of ["QTY-001", "WGT-002", "HSC-001", "PRC-001", "DOC-002"]) {
      await rule(page, r).click();
      await page.getByTestId(`finding-accept-${r}`).click();
      await expect(page.getByTestId("decided-list").getByTestId(`finding-${r}`)).toBeVisible();
    }
    await expect(page.getByTestId("readiness-card")).toHaveAttribute("data-verdict", "go");
    await expect(page.getByTestId("readiness-primary")).toContainText("Generate the pack");
  });

  test("intake: an empty shipment shows the drop zone; an unsupported file gets a plain reason", async ({ page }) => {
    await page.goto("/app/s/SHP-119");
    await expect(page.getByTestId("drop-zone")).toBeVisible();
    await expect(page.getByTestId("use-demo-docs")).toBeVisible();
    await page.getByTestId("drop-input").setInputFiles({ name: "notes.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
    const row = page.getByTestId("upload-row-notes.exe");
    await expect(row).toHaveAttribute("data-state", "error");
    await expect(row).toContainText("We read PDF, Excel, CSV, images and emails.");
  });

  test("documents and timeline tabs list what happened", async ({ page }) => {
    await page.goto("/app/s/SHP-118?tab=documents");
    await expect(page.getByTestId("documents-list").locator("li").first()).toBeVisible();
    await expect(page.getByTestId("documents-list").locator("> li")).toHaveCount(8);
    await page.getByTestId("tab-timeline").click();
    await expect(page.getByTestId("timeline")).toContainText("Reader");
  });
});
