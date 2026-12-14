import { route } from "@/lib/platform/route";
import { resetDemo } from "@/lib/demo/reset";

export const maxDuration = 60;
/** Owner + passcode only. Restores the seeded demo state (live shipments, inbox, findings, clock); masters, history and keys stay. */
export const POST = route<unknown, { state?: "canned" | "empty" } | undefined>("demo.reset", async ({ db, body }) => { await resetDemo(db, { state: body?.state }); return { data: { ok: true as const } }; });
