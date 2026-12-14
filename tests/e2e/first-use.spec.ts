import { test } from "@playwright/test";
import { expect } from "./helpers";

test.describe("first use: the 7-step tour", () => {
  test("starts from /app?tour=1, walks all seven steps, remembers itself, and exits", async ({ page }) => {
    await page.goto("/app?tour=1");
    const bar = page.getByTestId("tour-bar");
    await expect(bar).toBeVisible();
    await expect(page.getByTestId("tour-step-1")).toContainText("Step 1 of 7");
    const stops = ["Inbox", "Live desk", "Truth matrix", "Resolver", "Pack", "Ask"];
    for (let i = 0; i < stops.length; i++) {
      await page.getByTestId("tour-next").click();
      await expect(page.getByTestId(`tour-step-${i + 2}`)).toContainText(stops[i]);
    }
    await page.reload();
    await expect(page.getByTestId("tour-bar")).toBeVisible();
    await page.getByTestId("tour-next").click(); // Finish
    await expect(page.getByTestId("tour-bar")).toHaveCount(0);
  });

  test("'Do it' on the matrix step opens the packing list cell", async ({ page }) => {
    await page.goto("/app/s/SHP-118?tab=matrix&tour=1");
    await expect(page.getByTestId("tour-step-4")).toBeVisible();
    await page.getByTestId("tour-do-it").click();
    await expect(page.getByTestId("evidence-cell-H14")).toHaveAttribute("data-highlight", "true");
  });

  test("Exit turns it off for good", async ({ page }) => {
    await page.goto("/app?tour=1");
    await page.getByRole("button", { name: "Exit the tour" }).click();
    await expect(page.getByTestId("tour-bar")).toHaveCount(0);
    await page.goto("/app");
    await expect(page.getByTestId("tour-bar")).toHaveCount(0);
  });
});
