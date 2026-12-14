/** Contract examples for T1-owned endpoints: how to call each built endpoint against the contract seed (helpers.seedContractData). */
import type { Example } from "./helpers";

export const OWNER = { "X-Demo-Passcode": "test-pass" };

export const EXAMPLES_T1: Record<string, Example> = {
  "shipments.list": { query: {} },
  "shipments.get": { params: { ref: "SHP-118" } },
  "facts.list": { params: { ref: "SHP-118" } },
  "matrix.get": { params: { ref: "SHP-118" } },
  "findings.list": { params: { ref: "SHP-118" }, query: { status: "open" } },
  "events.list": { params: { ref: "SHP-118" }, query: { after: "0" } },
  "presence.beat": { params: { ref: "SHP-118" } },
  "masters.get": { params: { kind: "parties" } },
  "org.get": {},
  "org.settings.get": {},
  "org.settings.patch": { body: { callLanguage: "en" }, headers: OWNER },
  "session.get": {},
  "shipments.create": { body: { title: "Contract test order" } },
  "documents.list": { query: { unfiled: "0" } },
  "documents.upload": { headers: { "content-type": "multipart/form-data; boundary=NQB" }, rawBody: ["--NQB", 'Content-Disposition: form-data; name="file"; filename="po.csv"', "Content-Type: text/csv", "", "PO No.,Qty", "TSA-PO-7781,5000", "--NQB--", ""].join("\r\n") },
  "documents.email": { headers: { "content-type": "message/rfc822" }, rawBody: ["From: Buyer <b@x.example>", "To: desk+niryatiq@y.example", "Subject: Contract test", "Message-ID: <contract-1@x.example>", "Date: Wed, 18 Nov 2026 10:12:00 +0000", "", "PO No.: TSA-PO-7781", ""].join("\r\n") },
  "documents.get": { params: { id: "__CI__" } },
  "documents.file": { params: { id: "__CI__" }, expectStatus: 404 },
  "documents.page": { params: { id: "__CI__", n: "1.png" }, expectStatus: 404 },
  "documents.text": { params: { id: "__CI__" }, expectStatus: 404 },
  "documents.setType": { params: { id: "__CI__" }, body: { docType: "CI" } },
  "documents.file_to": { params: { id: "__CI__" }, body: { shipment: "SHP-118" } },
  "messages.list": { query: {} },
  "demo.load": { body: { shipment: "SHP-119" } },
  "demo.send": { body: { step: "po" }, headers: OWNER },
  "findings.decide": { params: { id: "__FINDING__" }, body: { decision: "accept" } },
  // the real reset is tested in tests/unit/mailroom/reset.test.ts (it would wipe the data the other contract examples use)
  "demo.reset": { expectStatus: 403 },
  "facts.versions": { params: { ref: "SHP-118", key: "totals.qty" } },
  // success path (with a re-check) is tested in flow.test.ts; here only the error shape, because a re-check would close the seeded finding other examples use
  "facts.restore": { params: { ref: "SHP-118", key: "totals.qty" }, body: { version: 99 }, expectStatus: 404 },
  "system.get": { headers: OWNER },
  "session.passcode": { body: { passcode: "test-pass" } },
};
