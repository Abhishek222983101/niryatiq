import { expect as base, type Page, type TestType } from "@playwright/test";

/** Dev servers compile routes on first hit; give assertions room without hiding real slowness (the 2 s decision budget uses its own poll). */
export const expect = base.configure({ timeout: 10_000 });

/** The stand-in (E2E_SOURCE=canned) accepts "demo" in the browser; the real API accepts the owner passcode from .env. The reset in global-setup always uses the real route. */
export const PASS = process.env.E2E_SOURCE === "canned" ? "demo" : (process.env.DEMO_LIVE_PASSCODE ?? process.env.E2E_PASSCODE ?? "demo");
export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768;

/** Unlock the owner actions once per page (the passcode dialog opens from the lock button). */
export async function unlock(page: Page) {
  if ((await page.getByTestId("owner-lock").getAttribute("aria-label"))?.includes("are on")) return;
  await page.getByTestId("owner-lock").click();
  await page.getByTestId("passcode-input").fill(PASS);
  await page.getByTestId("passcode-submit").click();
  await expect(page.getByTestId("passcode-dialog")).toHaveCount(0);
}

export const blockers = async (page: Page) => Number((await page.getByTestId("readiness-blockers").textContent()) ?? "0");
export const rule = (page: Page, id: string) => page.getByTestId(`finding-${id}`).first();
export async function openFindings(page: Page, ref = "SHP-118") { await page.goto(`/app/s/${ref}?tab=findings`); await expect(page.getByTestId("findings")).toBeVisible(); }

// ---- data state for specs that change data (D-F128, 13 Dec) ----
/** true when the UI talks to the real API (not the in-browser stand-in) */
export const REAL = process.env.E2E_SOURCE !== "canned";
export const isLocal = (base: string): boolean => { try { return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname); } catch { return false; } };

/** POST /api/v1/demo/reset with the owner passcode; local targets only. Never prints the passcode. */
export async function resetDemo(baseURL: string, state: "canned" | "empty"): Promise<void> {
  if (!isLocal(baseURL)) throw new Error(`refusing to reset a non-local target (${new URL(baseURL).host})`);
  const res = await fetch(new URL("/api/v1/demo/reset", baseURL), {
    method: "POST", headers: { "content-type": "application/json", "X-Demo-Passcode": PASS, Origin: baseURL, "Sec-Fetch-Site": "same-origin" }, body: JSON.stringify({ state }),
  });
  if (!res.ok) throw new Error(`demo reset (${state}) failed: HTTP ${res.status}`);
}

/**
 * A spec that changes data declares the state each test starts from.
 * Stand-in: nothing to do (every page has its own memory). Real API: tests run one at a time and each starts from a fresh reset,
 * because they share one database. Resets need E2E_RESET=1 and a local target; otherwise the spec is skipped with the reason.
 */
export function stateFor(t: TestType<object, object>, state: "canned" | "empty"): void {
  if (!REAL) return;
  t.describe.configure({ mode: "serial" });
  t.beforeEach(async ({}, info) => {
    const baseURL = info.project.use.baseURL ?? "http://localhost:3100";
    t.skip(process.env.E2E_RESET !== "1" || !isLocal(baseURL), "changes data: run against a local server with E2E_RESET=1 (it resets the demo before each test)");
    await resetDemo(baseURL, state);
  });
}
