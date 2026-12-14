/**
 * Public API shapes (API.md §2 + §2.1) as zod. THE contract between T1, T2 and T3:
 *   - the SDK (`@/lib/sdk/client`) parses every response with these,
 *   - route handlers parse every request with these,
 *   - OpenAPI (T3, P10.1) is generated from these with `z.toJSONSchema`,
 *   - contract tests (tests/contract) call each endpoint through the SDK and check the response against these.
 * Change here after P1.6 → `CONTRACT-CHANGE:` note in LANE-NOTES.md and rerun `pnpm check:connect`.
 */
import { z } from "zod";
import { ActionStatus, ActionType, ApprovalChannel, DocChannel, DocStatus, DocType, Evidence, FactStatus, Finding, GenKind, OrgSettings, Role, Severity, ShipmentStatus, Stage, Verdict } from "@/lib/core/types";

const iso = z.string(); // ISO-8601 timestamp (server writes toISOString())
const isoDate = z.string(); // YYYY-MM-DD

// ---------- building blocks ----------
export const Page = <T extends z.ZodType>(item: T) => z.object({ data: z.array(item), next_cursor: z.string().nullable() });
export const List = <T extends z.ZodType>(item: T) => z.object({ data: z.array(item) });
export const One = <T extends z.ZodType>(item: T) => z.object({ data: item });

export const Readiness = z.object({
  verdict: z.enum(["go", "no_go", "checking"]),
  blockers: z.array(z.object({ findingId: z.string(), ruleId: z.string(), message: z.string() })),
  warnings: z.number().int(),
  inrAtRisk: z.number(),
  inrVerified: z.boolean(),
  nextDeadline: z.object({ code: z.string(), dueAt: iso }).nullable(),
});
export type Readiness = z.infer<typeof Readiness>;

export const BuyerRef = z.object({ id: z.string(), name: z.string(), country: z.string().nullable() });
export const Destination = z.object({ portCode: z.string().nullable(), country: z.string().nullable() });
export const Shipment = z.object({
  id: z.string(), ref: z.string(), title: z.string(), status: ShipmentStatus, stage: Stage,
  mode: z.enum(["SEA", "AIR"]).nullable(), buyer: BuyerRef.nullable(),
  /** where it is going: from the discharge-port fact when known (D-F61), else the buyer's country; null while neither is known */
  destination: Destination.nullable(), isHistory: z.boolean(), exportDate: isoDate.nullable(),
  documentCount: z.number().int(), openFindings: z.number().int(), createdAt: iso, updatedAt: iso,
  readiness: Readiness.optional(),
});
export type Shipment = z.infer<typeof Shipment>;
export const ShipmentWithReadiness = z.object({ shipment: Shipment, readiness: Readiness });

export const DocSummary = z.object({
  id: z.string(), fileName: z.string(), docType: DocType.nullable(), docTypeConfidence: z.number().nullable(), status: DocStatus,
  channel: DocChannel, shipmentRef: z.string().nullable(), filing: z.object({ reason: z.string(), matchedKey: z.string().optional() }).nullable(),
  messageId: z.string().nullable(), pages: z.number().int().nullable(), bytes: z.number().int(), errorCode: z.string().nullable(), createdAt: iso,
});
export type DocSummary = z.infer<typeof DocSummary>;
export const DocumentDto = DocSummary.extend({ mime: z.string(), sha256: z.string(), parentDocumentId: z.string().nullable(), quality: z.record(z.string(), z.unknown()).nullable() });
export type DocumentDto = z.infer<typeof DocumentDto>;

export const ObservationDto = z.object({
  id: z.string(), documentId: z.string(), factKey: z.string(), lineNo: z.number().int().nullable(), raw: z.string(), value: z.unknown(),
  confidence: z.number(), grounded: z.boolean(), evidence: z.array(Evidence), readers: z.array(z.string()),
  alt: z.object({ raw: z.string(), value: z.unknown(), reader: z.enum(["ocr", "vision", "llm"]) }).nullable(),
});
export type ObservationDto = z.infer<typeof ObservationDto>;

/** GET /documents/{id}/text (D-F31): what the evidence viewer needs to place a box or a cell window. */
export const DocTextDto = z.object({
  format: z.enum(["pdf", "xlsx", "image", "email"]),
  pages: z.array(z.object({ n: z.number().int(), widthPt: z.number().optional(), heightPt: z.number().optional(), widthPx: z.number().optional(), heightPx: z.number().optional() })),
  tokens: z.array(z.object({ id: z.string(), text: z.string(), page: z.number().int(), bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]), source: z.enum(["text", "ocr"]) })).optional(),
  cells: z.record(z.string(), z.record(z.string(), z.object({ v: z.string(), merged: z.string().optional() }))).optional(),
  lines: z.array(z.string()).optional(),
});

export const FactDto = z.object({
  key: z.string(), value: z.unknown(), status: FactStatus, authority: z.string(), version: z.number().int(),
  evidence: z.array(Evidence), verifiedBy: z.string().nullable(), updatedAt: iso,
});
export type FactDto = z.infer<typeof FactDto>;
export const FactVersionDto = z.object({ version: z.number().int(), value: z.unknown(), status: FactStatus, changedBy: z.string(), approvalId: z.string().nullable(), at: iso });

export const MatrixCell = z.object({
  verdict: Verdict, raw: z.string().nullable(), value: z.unknown(), observationId: z.string().nullable(),
  /** D-F36: what the cell looks like once the verified value is applied */
  after: z.object({ value: z.unknown(), verdict: z.literal("match"), reason: z.enum(["regenerates", "source_differs"]) }).optional(),
});
export const Matrix = z.object({
  facts: z.array(z.string()),
  truth: z.record(z.string(), z.object({ value: z.unknown(), status: FactStatus })),
  documents: z.array(DocSummary),
  cells: z.record(z.string(), z.record(z.string(), MatrixCell)),
});
export type Matrix = z.infer<typeof Matrix>;

/** `reopen` undoes an earlier decision: every fact it wrote goes back to its previous version and the finding is open again (W1.4). */
export const FindingDecisionBody = z.object({ decision: z.enum(["accept", "override", "dismiss", "reopen"]), value: z.unknown().optional(), reason: z.string().max(500).optional() });
export const ChangedFact = z.object({ key: z.string(), from: z.unknown(), to: z.unknown(), version: z.number().int() });
export const VerdictChange = z.object({ factKey: z.string(), documentId: z.string(), verdict: Verdict });
export const FindingDecisionResult = z.object({ finding: Finding, changedFacts: z.array(ChangedFact), verdicts: z.array(VerdictChange), readiness: Readiness });

export const AuditEventDto = z.object({ seq: z.number().int(), id: z.string(), shipmentId: z.string().nullable(), type: z.string(), actor: z.object({ kind: z.enum(["agent", "user", "system"]), id: z.string() }), data: z.record(z.string(), z.unknown()), at: iso });
export const EventsResult = z.object({ data: z.array(AuditEventDto), last_seq: z.number().int() });

export const JobTicket = z.object({ jobId: z.string() });
export const GeneratedDocumentDto = z.object({ id: z.string(), genKind: GenKind, version: z.number().int(), documentId: z.string(), fileName: z.string(), factsHash: z.string(), createdAt: iso,
  /** values in this file compared with the truth record by the clerk before storing (differences is always 0 for a stored file) */
  valueCheck: z.object({ checked: z.number().int(), differences: z.number().int() }) });
export const PackResult = z.object({ documents: z.array(GeneratedDocumentDto), needsRegen: z.boolean(), factsHash: z.string().nullable() });
export const ExchangeResult = z.object({ manifest: z.record(z.string(), z.unknown()), downloadUrl: z.string() });

export const ActionDto = z.object({
  id: z.string(), type: ActionType, summary: z.string(), status: ActionStatus, shipmentRef: z.string().nullable(), expiresAt: iso,
  ladder: z.object({ step: z.string(), nextAt: iso.nullable() }), createdBy: z.string(), decidedAt: iso.nullable(), decidedChannel: ApprovalChannel.nullable(), createdAt: iso,
});
export type ActionDto = z.infer<typeof ActionDto>;
export const ApproveBody = z.object({ channel: z.enum(["app", "api"]) });
export const RejectBody = z.object({ reason: z.string().max(500).optional() });
export const ApproveResult = z.object({ action: ActionDto, executed: z.boolean() });

export const DeadlineDto = z.object({ code: z.string(), label: z.string(), dueAt: iso, source: z.string(), state: z.enum(["ok", "soon", "overdue"]), shipmentRef: z.string() });

export const SearchHit = z.object({
  kind: z.enum(["shipment", "document", "finding"]), shipmentRef: z.string(), shipmentTitle: z.string(), documentId: z.string().nullable(), docType: DocType.nullable(),
  snippet: z.string(), score: z.number(), matchedBy: z.enum(["keyword", "fuzzy", "semantic"]),
});
export const AskQuery = z.object({
  metric: z.enum(["list", "count", "sum_qty", "sum_value", "sum_weight"]), groupBy: z.enum(["country", "buyer", "hs4", "month"]).optional(),
  filters: z.object({ scheme: z.enum(["RODTEP", "ROSCTL"]).optional(), country: z.string().length(2).optional(), buyer: z.string().max(80).optional(), hsPrefix: z.string().max(8).optional(), dateFrom: isoDate.optional(), dateTo: isoDate.optional(), relative: z.enum(["last_year", "this_year", "last_month", "last_quarter", "ytd"]).optional(), ruleId: z.string().max(12).optional() }),
});
export type AskQuery = z.infer<typeof AskQuery>;
export const AskResult = z.union([
  z.object({ query: AskQuery, rows: z.array(z.record(z.string(), z.unknown())), answer: z.string(), sql: z.string() }),
  z.object({ clarify: z.string(), options: z.array(z.string()) }),
]);

export const HsSuggestBody = z.object({ description: z.string().min(3).max(400) });
export const HsSuggestResult = z.object({
  model: z.string(), version: z.string(), fallback: z.boolean(), abstain: z.boolean(), tau: z.number().nullable(),
  hs6: z.array(z.object({ code: z.string(), p: z.number() })), hs4: z.array(z.object({ code: z.string(), p: z.number() })),
  india8: z.array(z.object({ code: z.string(), desc: z.string(), score: z.number() })),
  neighbours: z.array(z.object({ source: z.string(), text: z.string(), hs6: z.string() })), latencyMs: z.number().nullable(),
});

export const WebhookEndpointDto = z.object({ id: z.string(), url: z.string(), events: z.array(z.string()), active: z.boolean(), createdAt: iso });
export const WebhookCreateBody = z.object({ url: z.string().url(), events: z.array(z.string()).min(1) });
export const WebhookDeliveryDto = z.object({ id: z.string(), endpointId: z.string(), eventType: z.string(), status: z.enum(["pending", "ok", "failed", "dead"]), attempts: z.number().int(), lastStatus: z.number().int().nullable(), at: iso });

export const CallEventDto = z.object({ seq: z.number().int(), kind: z.enum(["said", "heard", "status"]), textHi: z.string().nullable(), textEn: z.string().nullable(), confidence: z.number().nullable(), at: iso });
export const CallDto = z.object({ id: z.string(), actionId: z.string(), status: z.enum(["dry_run", "queued", "ringing", "in_progress", "completed", "no_answer", "failed"]), dryRun: z.boolean(), toLast4: z.string().nullable(), startedAt: iso.nullable(), endedAt: iso.nullable() });
export const CallCaptions = z.object({ call: CallDto.nullable(), events: z.array(CallEventDto) });
export const SimulateBody = z.object({ answer: z.string().max(80) });

export const DemoSendBody = z.object({ step: z.enum(["po", "docs", "photo", "cha_back", "b", "c", "cha_back_b"]) });
export const DemoLoadBody = z.object({ shipment: z.string() });
export const DemoResetBody = z.object({ state: z.enum(["canned", "empty"]).optional() }).optional();

// ---------- host-shell endpoints (API §2.1) ----------
export const TypeBody = z.object({ docType: DocType });
export const FilingBody = z.union([z.object({ shipment: z.string() }), z.object({ newShipment: z.object({ title: z.string().min(2).max(120), buyerPartyId: z.string().optional() }) })]);
export const MessageDto = z.object({ id: z.string(), direction: z.enum(["in", "out"]), mailboxRole: z.enum(["exporter", "cha", "buyer"]).nullable(), from: z.string(), to: z.array(z.string()), subject: z.string().nullable(), at: iso, documentIds: z.array(z.string()),
  /** the message text without quoted history and signatures; null until it has been read */ body: z.string().nullable(), shipmentRef: z.string().nullable() });
export const RestoreBody = z.object({ version: z.number().int().min(1) });
export const RestoreResult = z.object({ fact: FactDto, verdicts: z.array(VerdictChange) });
export const NewShipmentBody = z.object({ title: z.string().min(2).max(120), buyerPartyId: z.string().optional() });

export const PartyDto = z.object({ id: z.string(), kind: z.string(), name: z.string(), address: z.string().nullable(), country: z.string().nullable(), iec: z.string().nullable(), gstin: z.string().nullable(), adCode: z.string().nullable(), emails: z.array(z.string()), aliases: z.array(z.string()) });
export const ProductDto = z.object({ id: z.string(), styleNo: z.string(), description: z.string(), hs8: z.string().nullable(), hsVerified: z.boolean(), uqc: z.string().nullable(), pcsPerPackage: z.number().int().nullable(), netKgPerUnit: z.string().nullable() });
export const LcDto = z.object({ id: z.string(), lcNo: z.string(), issuingBank: z.string().nullable(), amountMinor: z.number(), currency: z.string(), expiry: isoDate.nullable(), latestShipment: isoDate.nullable(), partialAllowed: z.boolean(), tolerancePct: z.string() });
export const LicenceDto = z.object({ id: z.string(), licenceNo: z.string(), kind: z.enum(["AA", "EPCG"]), validTo: isoDate.nullable() });
export const OrgDto = z.object({ id: z.string(), name: z.string(), settings: OrgSettings });
export const MasterRows = z.union([z.array(PartyDto), z.array(ProductDto), z.array(LcDto), z.array(LicenceDto), z.array(OrgDto)]);
export const OrgSettingsPatch = OrgSettings.partial();

export const SystemStatus = z.object({
  jobs: z.object({ queued: z.number().int(), running: z.number().int(), dead: z.number().int(), recent: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string(), error: z.string().nullable(), at: iso })) }),
  llm: z.object({ today: z.number().int(), byModel: z.record(z.string(), z.number().int()) }),
  sidecar: z.object({ mode: z.enum(["sidecar", "off", "onnx"]), configured: z.boolean(), healthy: z.boolean().nullable() }),
  calls: z.object({ enabled: z.boolean(), dryRun: z.boolean(), usedToday: z.number().int(), cap: z.number().int() }),
});
/** The live architecture view: which agents ran (job queue) and what they recorded (audit), newest last. No payloads, no secrets. */
export const SystemPulse = z.object({
  now: iso,
  jobs: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string(), attempts: z.number().int(), at: iso, startedAt: iso.nullable(), shipmentRef: z.string().nullable() })),
  events: z.array(z.object({ seq: z.number().int(), type: z.string(), actor: z.object({ kind: z.enum(["agent", "user", "system"]), id: z.string() }), shipmentRef: z.string().nullable(), at: iso })),
  lastSeq: z.number().int(),
});
export const SessionDto = z.object({
  role: Role, owner: z.boolean(), demo: z.object({ clockOffsetMin: z.number().int(), callsDryRun: z.boolean() }),
  /** the address mail is forwarded to (a real mailbox: owner sessions only; omitted otherwise) */
  inbox: z.string().optional(),
});
export const PasscodeBody = z.object({ passcode: z.string().min(1).max(64) });

export const RunJobsResult = z.object({ ran: z.number().int(), done: z.number().int(), retried: z.number().int(), dead: z.number().int(), elapsedMs: z.number().int(), stoppedBy: z.enum(["empty", "budget", "max"]) });

export { Severity };
