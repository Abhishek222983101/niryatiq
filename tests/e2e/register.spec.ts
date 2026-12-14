import { test } from "@playwright/test";
import { expect, PASS, stateFor } from "./helpers";

/** P7.2: the register shows the 3 live shipments, the history toggle brings in the 40 past ones, and the inbox asks one plain question. */
test.describe("register and inbox", () => {
  stateFor(test, "canned");
  test("3 live shipments, the one that needs you first, history toggle 40", async ({ page }) => {
    await page.goto("/app");
    await expect(page.locator('[data-testid="register-table"]:visible, [data-testid="register-cards"]:visible')).toHaveCount(1);
    for (const ref of ["SHP-118", "SHP-119", "SHP-120"]) await expect(page.getByRole("link", { name: new RegExp(`^(Open )?${ref}$`) }).first()).toBeAttached();
    await expect(page.getByTestId("stage-spine")).toBeVisible();

    const isMobile = (page.viewportSize()?.width ?? 1440) < 768;
    const toggle = page.getByTestId("register-history-toggle");
    await expect(page.getByTestId("register-history-count")).toHaveText("40");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    const rows = isMobile ? page.getByTestId("register-cards").locator("li") : page.getByTestId("register-table").locator("tbody tr");
    await expect(rows).toHaveCount(40);
    await toggle.click();
    await expect(rows).toHaveCount(3);
  });

  test("stage filter narrows the register and clears", async ({ page }) => {
    await page.goto("/app");
    await page.getByTestId("stage-03").first().click();
    await expect(page).toHaveURL(/stage=03/);
    const isMobile = (page.viewportSize()?.width ?? 1440) < 768;
    const rows = isMobile ? page.getByTestId("register-cards").locator("li") : page.getByTestId("register-table").locator("tbody tr");
    await expect(rows).toHaveCount(1);
    await page.getByRole("link", { name: "Clear the stage filter" }).click();
    await expect(rows).toHaveCount(3);
  });

  test("a new shipment can be started and opens its workspace", async ({ page }) => {
    await page.goto("/app");
    await page.getByTestId("new-shipment-open").first().click();
    await page.getByTestId("new-shipment-title").fill("ab");
    await page.getByTestId("new-shipment-submit").click();
    await expect(page.getByRole("alert")).toContainText("at least 3 characters");
    await page.getByTestId("new-shipment-title").fill("Test buyer, T-shirts");
    await page.getByTestId("new-shipment-submit").click();
    await expect(page).toHaveURL(/\/app\/s\/SHP-\d+/);
  });

  test("inbox: a low-confidence, unfiled document asks one question and can be filed", async ({ page }) => {
    await page.goto("/app/inbox");
    await expect(page.getByTestId("inbox-list")).toBeVisible();
    await page.getByTestId("inbox-item-doc_loose1").click();
    await expect(page.getByTestId("type-chip-doc_loose1")).toContainText("Packing list");
    await page.getByTestId("type-confirm-doc_loose1").click();
    await expect(page.getByTestId("type-confirm-doc_loose1")).toHaveCount(0);
    await page.getByTestId("filing-confirm-doc_loose1").selectOption("SHP-119");
    await expect(page.getByTestId("filed-doc_loose1")).toHaveText("SHP-119");
  });

  test("owner passcode: wrong code explains, right code unlocks", async ({ page }) => {
    await page.goto("/app");
    await page.getByTestId("owner-lock").click();
    await page.getByTestId("passcode-input").fill("nope");
    await page.getByTestId("passcode-submit").click();
    await expect(page.getByRole("alert")).toContainText("didn't work");
    await page.getByTestId("passcode-input").fill(PASS);
    await page.getByTestId("passcode-submit").click();
    await expect(page.getByTestId("passcode-dialog")).toHaveCount(0);
    await expect(page.getByTestId("owner-lock")).toHaveAttribute("aria-label", /are on/);
  });
});
