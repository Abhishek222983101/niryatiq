import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { blockers, expect, rule, stateFor, unlock } from "./helpers";

/**
 * The hero journey on SHP-118 (BUILD-PLAN I1/I2), one browser session, three parts (`test.step`).
 * After part 1 it only navigates by clicking, as a person would, so the same file passes against the real backend and the in-memory dev source.
 * Needs SHP-118 to start empty (the seed state; `canned-empty` for the dev source). Part 1 drops the real fixture files when
 * `data/fixtures/shipments/SHP-118/01…08` exist, else uses "Use the demo documents".
 */
test.setTimeout(240_000);
stateFor(test, "empty");
const FIX = path.resolve(process.cwd(), "data/fixtures/shipments/SHP-118");
const HERO = ["01-po.eml", "02-ci.pdf", "03-pl.xlsx", "04-si.pdf", "05-gstinv.pdf", "06-lc.pdf", "07-bkg.pdf", "08-supinv.jpg"];

test("hero SHP-118: drop, fix, pack, hand off, the CHA's checklist comes back, a call approves one action", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 1440) < 768, "the full journey is verified on desktop");

  await test.step("part 1: drop the 8 papers, watch the desk work, land on No-Go with 5 blockers", async () => {
    await page.goto("/app/s/SHP-118");
    await expect(page.getByTestId("drop-zone")).toBeVisible();
    await expect(page.getByTestId("readiness-card")).toHaveAttribute("data-verdict", "empty");
    const files = HERO.map((f) => path.join(FIX, f));
    if (files.every((f) => fs.existsSync(f))) await page.getByTestId("drop-input").setInputFiles(files);
    else await page.getByTestId("use-demo-docs").click();
    await expect(page.getByTestId("readiness-card")).toHaveAttribute("data-verdict", "checking", { timeout: 15_000 });
    await expect.poll(async () => Number(await page.getByTestId("live-desk").getAttribute("data-steps")), { timeout: 60_000 }).toBeGreaterThan(8);
    await expect(page.getByTestId("readiness-card")).toHaveAttribute("data-verdict", "no_go", { timeout: 90_000 });
    expect(await blockers(page)).toBe(5);
    await expect(page.getByTestId("matrix-docs").locator("button[data-doc]")).toHaveCount(HERO.length); // every paper is a column you can show
    await expect(page.getByTestId("cell-totals.qty-PL")).toContainText("No match");
    await expect(page.getByTestId("cell-totals.gross_kg-CI")).toContainText("No match");
  });

  await test.step("part 2: accept the five fixes, each inside 2 s (NFR-01), and arrive at Go", async () => {
    await page.getByTestId("readiness-primary").click(); // "Resolve 5 blockers"
    await expect(page.getByTestId("findings")).toBeVisible();
    let left = 5;
    for (const r of ["QTY-001", "WGT-002", "HSC-001", "PRC-001", "DOC-002"]) {
      await rule(page, r).click();
      await page.getByTestId(`finding-accept-${r}`).click();
      const t0 = Date.now();
      const want = --left;
      await expect.poll(() => blockers(page), { timeout: 2000 }).toBe(want).catch(async (e) => {
        // say which rules are open, so a stray blocker names itself
        const open = await page.request.get("/api/v1/shipments/SHP-118/findings").then((r) => r.json()).catch(() => null);
        const ids = (open?.data ?? []).filter((f: { status: string; severity: string }) => f.status === "open" && f.severity === "blocker").map((f: { ruleId: string; producer?: string }) => `${f.ruleId}${f.producer ? `(${f.producer})` : ""}`);
        throw new Error(`after ${r}: wanted ${want} blockers; open blockers now: ${ids.join(", ") || "none"}\n${(e as Error).message}`);
      });
      expect(Date.now() - t0).toBeLessThan(2000);
    }
    // the blocker count drops inside 2 s (above); the verdict waits for the customs + deadline re-check jobs to finish (~3-4 s)
    await expect(page.getByTestId("readiness-card")).toHaveAttribute("data-verdict", "go", { timeout: 15_000 });
    await expect(page.getByTestId("readiness-primary")).toContainText("Generate the pack");
    await page.getByTestId("tab-matrix").click();
    await expect(page.getByTestId("cell-totals.qty-PL")).toHaveAttribute("data-verdict", "match");
  });

  await test.step("part 3: pack with 0 differences, handoff, the checklist returns, one practice call approves one action", async () => {
    await page.getByTestId("readiness-primary").click(); // "Generate the pack" opens the pack page
    await page.getByTestId("generate-pack").click();
    await expect(page.getByTestId("pack-list").locator("[data-state='done']")).toHaveCount(10, { timeout: 40_000 });
    await expect(page.getByTestId("value-check")).toContainText("0 differences");
    await page.getByTestId("build-exchange").click();
    await expect(page.getByTestId("exchange-card")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("handoff-sheet")).toContainText("Kumar Clearing");
    await unlock(page);
    await page.getByTestId("handoff-approve").click();
    await expect(page.getByTestId("handoff-sent")).toContainText("Sent to Kumar Clearing", { timeout: 40_000 }); // a real allow-listed email over SMTP: ~15 s measured

    // the CHA's draft checklist returns: Masters, Demo tab (owner)
    await page.getByTestId("module-masters").click();
    await page.getByTestId("masters-tab-demo").click();
    await page.getByTestId("demo-send-cha_back").click();
    await page.getByTestId("module-register").click();
    await page.getByTestId("register-row-SHP-118").getByRole("link").click();
    await page.getByTestId("tab-findings").click();
    await expect(rule(page, "CHA-001")).toBeVisible({ timeout: 40_000 });
    await expect(rule(page, "SCH-001")).toBeVisible();
    await expect(page.locator("[data-testid^='action-card-']").first()).toContainText("Kumar Clearing");

    // the owner asks for the call now (the ladder would call by itself after 4 min away, and stops while the owner is in the app);
    // captions appear; one answer approves exactly one action. Runs with CALLS_ENABLED=1 CALL_DRY_RUN=1: no real call is placed.
    await page.locator("[data-testid^='action-ring-']").first().click();
    await expect(page.getByTestId("phone-mirror")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("caption-line").first()).toBeVisible();
    await page.getByTestId("simulate-yes").click();
    await expect(page.getByTestId("phone-mirror")).toHaveAttribute("data-state", "approved", { timeout: 15_000 });
    await expect(page.locator("[data-testid^='action-done-']").first()).toContainText("Approved by phone");
    await expect(page.getByTestId("decided-list")).toContainText("CHA-001");
  });
});
