// Public API of the clerk module (t3, P6).
export { evaluateGate, assertGate, type Gate } from "./gate";
export { generatePack, latestGenerated, type GenerateResult } from "./generate";
export { buildExchange, buildShippingBill, diffFacts, sbFieldMap, handoffSummary } from "./exchange";
export { executeHandoff, type HandoffDeps, type OutgoingMail } from "./handoff";
export { renderPack } from "./render";
export { TEMPLATES, TEMPLATE_BY_KIND } from "./templates";
export { registerHandlers, HANDLED_KINDS, OWNED_KINDS } from "./register";
