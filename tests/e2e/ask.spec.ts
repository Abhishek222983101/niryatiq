import { test } from "@playwright/test";
import { expect } from "./helpers";

test.describe("ask", () => {
  test("an example question returns rows, a one-line answer and the query (AC-11)", async ({ page }) => {
    await page.goto("/app/ask");
    await page.getByTestId("ask-chip-1").click();
    await expect(page.getByTestId("ask-answer")).toContainText("Japan");
    const rows = page.getByTestId("ask-table").locator("tbody tr");
    expect(await rows.count()).toBeGreaterThan(0);
    // the one-line answer quotes a number that is in the rows (a count question returns one summary row)
    const first = (await rows.first().innerText()).match(/\d[\d,]*/)?.[0];
    expect(first).toBeTruthy();
    await expect(page.getByTestId("ask-answer")).toContainText(first!);
    await page.getByTestId("ask-sql-toggle").click();
    await expect(page.getByText("select", { exact: false }).first()).toBeVisible();
  });

  test("a vague question is asked back, not guessed", async ({ page }) => {
    await page.goto("/app/ask");
    await page.getByTestId("ask-input").fill("which buyer is the biggest");
    await page.getByTestId("ask-submit").click();
    await expect(page.getByTestId("ask-clarify")).toContainText("Which buyer");
  });

  test("too-short input is refused with a plain message and keeps what you typed", async ({ page }) => {
    await page.goto("/app/ask");
    await page.getByTestId("ask-input").fill("hi");
    await page.getByTestId("ask-submit").click();
    await expect(page.getByTestId("ask-error")).toContainText("at least 3 characters");
    await expect(page.getByTestId("ask-input")).toHaveValue("hi");
  });

  test("/ jumps to Ask from another page", async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 1440) < 768, "keyboard shortcut");
    await page.goto("/app/radar");
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("page-header")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("/");
    await expect(page).toHaveURL(/\/app\/ask/);
  });
});
