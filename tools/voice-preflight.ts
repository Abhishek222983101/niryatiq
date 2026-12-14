/**
 * P8.6 preflight: is the phone path ready for the first live call? It NEVER dials and never prints a secret or a phone number.
 *   npx tsx --env-file=.env tools/voice-preflight.ts
 * Exit 0 when every FAIL is cleared (INFO lines are the mode you are in). Run it before asking the owner "dial now?".
 */
const env = process.env;
type Row = { check: string; status: "PASS" | "FAIL" | "INFO"; detail: string };
const rows: Row[] = [];
const add = (check: string, ok: boolean, detail: string) => rows.push({ check, status: ok ? "PASS" : "FAIL", detail });
const info = (check: string, detail: string) => rows.push({ check, status: "INFO", detail });
const set = (k: string): boolean => (env[k] ?? "").trim().length > 0;

async function main(): Promise<number> {
  // 1. Twilio credentials: presence and shape only
  add("Twilio account SID set", set("TWILIO_ACCOUNT_SID") && /^AC[0-9a-f]{32}$/.test(env.TWILIO_ACCOUNT_SID ?? ""), "format AC + 32 hex");
  add("Twilio auth token set", set("TWILIO_AUTH_TOKEN") && (env.TWILIO_AUTH_TOKEN ?? "").length >= 30, "present (value not shown)");
  add("Caller ID (TWILIO_CALLER_ID) set", set("TWILIO_CALLER_ID") && /^\+[1-9]\d{7,14}$/.test(env.TWILIO_CALLER_ID ?? ""), "E.164 number you own in Twilio");

  // 2. The one number we may dial
  add("CALL_TO set and E.164", /^\+[1-9]\d{7,14}$/.test(env.CALL_TO ?? ""), "the owner's own number only (never a manager or customer in tests)");

  // 3. Caps and switches
  const daily = Number(env.CALL_DAILY_CAP ?? 6), total = Number(env.CALL_TOTAL_CAP ?? 15);
  add("Caps are numbers", Number.isFinite(daily) && daily > 0 && Number.isFinite(total) && total >= daily, `daily ${daily}, total ${total}`);
  const enabled = env.CALLS_ENABLED === "1";
  const dryRun = env.CALL_DRY_RUN !== "0";
  info("Calls enabled (CALLS_ENABLED)", enabled ? "yes" : "no: no call can be placed");
  info("Dry run (CALL_DRY_RUN)", dryRun ? "ON: a live call is NOT placed; the script is only shown" : "OFF: a live call WILL be placed when triggered");

  // 4. Public address: Twilio must reach our callbacks over https
  const base = (env.PUBLIC_BASE_URL ?? "").replace(/\/+$/, "");
  const publicHttps = /^https:\/\//.test(base) && !/localhost|127\.0\.0\.1/.test(base);
  add("PUBLIC_BASE_URL is a public https address", publicHttps, publicHttps ? "https, not localhost" : "set it to the tunnel address (see the P8.6 runbook)");
  if (publicHttps) {
    try {
      const r = await fetch(`${base}/api/voice/status`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "CallSid=CA00000000000000000000000000000000&CallStatus=completed", signal: AbortSignal.timeout(15_000) });
      add("Callbacks reachable and signed (unsigned request refused)", r.status === 403, `unsigned POST answered ${r.status} (expect 403)`);
    } catch (e) {
      add("Callbacks reachable and signed (unsigned request refused)", false, `no answer from ${base}: ${(e as Error).message}`);
    }
  }

  // 5. Sidecar: informational only, the call does not use it
  const hs = (env.HS_MODEL_URL ?? "").replace(/\/+$/, "");
  if (hs) {
    try {
      const r = await fetch(`${hs}/health`, { signal: AbortSignal.timeout(5_000) });
      info("HS sidecar", r.ok ? "answering (not needed for the call itself)" : `answered ${r.status}`);
    } catch {
      info("HS sidecar", "not answering (not needed for the call itself)");
    }
  }

  // 6. Mail for the owner's fallback (the ladder emails before it calls)
  const allow = (env.MAIL_ALLOWLIST ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  add("Owner mail allow-list has addresses", allow.length > 0, `${allow.length} address(es) listed (values not shown)`);

  // Report
  const w = Math.max(...rows.map((r) => r.check.length));
  console.log("\nP8.6 voice preflight (no call is placed by this script)\n");
  for (const r of rows) console.log(`${r.status.padEnd(5)} ${r.check.padEnd(w)}  ${r.detail}`);
  const fails = rows.filter((r) => r.status === "FAIL").length;
  console.log(fails ? `\n${fails} FAIL. Not ready for a live call yet.` : "\nAll checks pass. Ready to ask the owner: \"dial now?\"");
  return fails ? 1 : 0;
}

main().then((code) => process.exit(code)).catch((e) => { console.error("preflight crashed:", (e as Error).message); process.exit(1); });

export {}; // a module, not a global script: its main() must not clash with other tools
