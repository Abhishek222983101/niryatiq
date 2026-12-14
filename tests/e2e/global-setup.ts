/**
 * Before the browser suite: optionally put the demo back to its seeded state (POST /api/v1/demo/reset, owner + passcode).
 * OPT-IN and LOCAL ONLY (13 Dec incident: an unconditional reset wiped another terminal's live run on the shared dev DB).
 * Runs only when E2E_RESET=1 and the target is localhost / 127.0.0.1. Specs that change data reset their own state per test (helpers.ts `stateFor`).
 * The passcode is read from the environment and is never printed; a refusal stops the run with the status code only.
 */
import type { FullConfig } from "@playwright/test";
import { isLocal, resetDemo } from "./helpers";

export default async function globalSetup(config: FullConfig): Promise<void> {
  const base = config.projects[0]?.use.baseURL ?? "http://localhost:3100";
  if (process.env.E2E_RESET !== "1" || !isLocal(base) || process.env.E2E_SOURCE === "canned") return;
  await resetDemo(base, "canned");
}
