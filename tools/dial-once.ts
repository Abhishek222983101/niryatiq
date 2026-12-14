/**
 * P8.6: place ONE live call for ONE pending action. Refuses unless the owner has answered "dial now?" (H-6) and you pass --confirm-dial.
 *   npx tsx --env-file=.env tools/dial-once.ts --action <actionId>                   plan only, nothing is dialled (exit 2)
 *   npx tsx --env-file=.env tools/dial-once.ts --action <actionId> --confirm-dial    places the call (needs CALLS_ENABLED=1 and CALL_DRY_RUN=0)
 * The call goes only to CALL_TO, through placeCall (caps, one-use token, https callbacks). The number is never printed.
 */
import { closeDb, getDb } from "../src/lib/db/client";
import { getAction } from "../src/lib/core/approvals";
import { placeCall } from "../src/lib/channels/voice";

const arg = (n: string): string | undefined => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const confirm = process.argv.includes("--confirm-dial");

async function main(): Promise<number> {
  const actionId = arg("action");
  if (!actionId) { console.error("Give the action: --action <actionId> (list them with GET /api/v1/actions)"); return 2; }
  const db = getDb();
  const a = await getAction(db, actionId);
  if (!a) { console.error("No such action."); return 2; }
  if (a.status !== "pending") { console.error(`That action is ${a.status}, not waiting for an answer.`); return 2; }
  console.log(`Action: ${a.type}\nSummary: ${a.summary}\nShipment: ${(a.payload as { shipmentRef?: string }).shipmentRef ?? "n/a"}`);
  const live = process.env.CALLS_ENABLED === "1" && process.env.CALL_DRY_RUN === "0";
  if (!confirm) {
    console.log(`\nNOT DIALLED. Plan: one call to the owner's number, mode ${live ? "LIVE" : "NOT LIVE (CALLS_ENABLED=1 and CALL_DRY_RUN=0 are needed)"}.`);
    console.log("Run again with --confirm-dial only after the owner answers \"dial now?\" with yes.");
    return 2;
  }
  if (!live) { console.error("Refused: set CALLS_ENABLED=1 and CALL_DRY_RUN=0 in .env first."); return 2; }
  const r = await placeCall(db, actionId, { env: process.env });
  if (!r.placed) { console.log(`Not placed: ${r.reason}`); return 1; }
  console.log(r.dryRun ? "Dry run recorded (nothing dialled)." : `Call queued. Call id ${r.callId}. Watch it at GET /api/v1/actions/${actionId}/call.`);
  return 0;
}
main().then((c) => closeDb().then(() => process.exit(c))).catch(async (e) => { console.error("failed:", (e as Error).message); await closeDb(); process.exit(1); });
