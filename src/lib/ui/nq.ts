/** One error type for the whole UI. The SDK's errors are mapped onto it in `sdk-adapter.ts`; a 501 `E_NOT_BUILT` is a normal state (D-F25). */
export class NqError extends Error {
  constructor(public code: string, message: string, public status = 0, public details?: unknown) { super(message); this.name = "NqError"; }
  get notBuilt() { return this.code === "E_NOT_BUILT" || this.status === 501; }
}

const COPY: Record<string, string> = {
  E_AUTH: "That key isn't valid.", E_NOT_FOUND: "We couldn't find that.", E_FILE_TOO_LARGE: "Files up to 10 MB, please.",
  E_UNSUPPORTED_TYPE: "We read PDF, Excel, CSV, images and emails.", E_OCR_FAILED: "This scan is too faint to read. Try a clearer photo.",
  E_LLM_SCHEMA: "We couldn't read this one fully. Check the highlighted fields.", E_LLM_BUDGET: "Busy reading other files; this one is queued.",
  E_BLOCKERS_OPEN: "Fix the blockers first.", E_ACTION_EXPIRED: "That approval expired. Ask again from the screen.", E_ACTION_USED: "Already decided.",
  E_NOT_ALLOWED_RECIPIENT: "That address isn't on the allowed list.", E_CALL_CAP: "Call limit reached for today; we emailed instead.",
  E_RATE_LIMIT: "Slow down a little and try again.", E_IDEMPOTENCY_CONFLICT: "Same key, different request.", E_NOT_BUILT: "Not connected yet.", E_PASSCODE: "That passcode didn't work.",
  E_FORBIDDEN: "You don't have permission for that.", E_VALIDATION: "Some fields are missing or wrong.", E_INTERNAL: "Something went wrong on our side. Try again.",
  E_CONTRACT: "The server answered in a shape we don't expect.", E_NETWORK: "Can't reach NiryatIQ. Your changes are safe; retrying.",
};
export const errorCopy = (e: unknown) => (e instanceof NqError ? (COPY[e.code] && e.code !== "E_VALIDATION" ? COPY[e.code] : e.message || COPY[e.code]) ?? e.message : "Something went wrong. Try again.");
