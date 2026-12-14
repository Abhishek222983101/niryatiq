/**
 * Contract examples for T3-owned endpoints. T3 owns this file: when you replace `notBuilt("x.y")` with `route(...)`,
 * add an entry here (how to call it against `seedContractData`), or the contract test fails and the phase cannot be ticked.
 */
import type { Example } from "./helpers";
import { OWNER } from "./examples.t1";

export const EXAMPLES_T3: Record<string, Example> = {
  "hs.suggest": { body: { description: "men's cotton knitted crew neck t-shirt" } },
  // Clerk (P6). The contract seed has one open blocker and few facts, so generating is correctly refused (409 E_BLOCKERS_OPEN with the list)
  // and there is no package yet (404). `expectStatus` needs the harness patch in LANE-NOTES (13 Dec, T3 -> T1); the happy paths are covered in tests/unit/clerk/flow.test.ts.
  "pack.generate": { params: { ref: "SHP-118" }, expectStatus: 409 },
  "pack.get": { params: { ref: "SHP-118" } },
  "exchange.build": { params: { ref: "SHP-118" }, expectStatus: 409 },
  "exchange.get": { params: { ref: "SHP-118" }, expectStatus: 404 },
  // Dispatcher (P8). Reads work on the seed; the decision endpoints are shown against an action that does not exist (404, never 403/500 for the owner);
  // the happy paths, scopes and replay are in tests/unit/dispatcher/routes.test.ts.
  "deadlines.get": { params: { ref: "SHP-118" } },
  "radar.get": {},
  "actions.list": { query: { status: "pending" } },
  "actions.approve": { params: { id: "act_missing" }, body: { channel: "app" }, headers: OWNER, expectStatus: 404 },
  "actions.reject": { params: { id: "act_missing" }, body: {}, headers: OWNER, expectStatus: 404 },
  "actions.call": { params: { id: "act_missing" }, expectStatus: 404 },
  "calls.simulate": { params: { actionId: "act_missing" }, body: { answer: "1" }, headers: OWNER, expectStatus: 404 },
  // Archivist (P9). Search needs no index to answer (empty list); Ask answers from the seeded history with the rules reader (fixture mode).
  "search.get": { query: { q: "thames" } },
  "ask.post": { body: { question: "How many shipments have we sent to Germany?" } },
  // Platform (P10.2). Owner-only management; the demo sink answers 400 to an unsigned call (that is what a failed verification looks like).
  "webhooks.list": { headers: OWNER },
  "webhooks.create": { body: { url: "https://hooks.example.com/niryatiq", events: ["finding.created"] }, headers: OWNER },
  "webhooks.test": { params: { id: "whk_missing" }, headers: OWNER, expectStatus: 404 },
  "webhooks.deliveries": { query: { limit: "5" } },
  "webhooks.demoSink": { body: { id: "evt_1" }, expectStatus: 400 },
};
