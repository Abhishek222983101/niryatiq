/** SPEC §13. One place for codes, HTTP statuses and the plain UI copy. */
export const ERROR_TABLE = {
  E_AUTH: { status: 401, copy: "That key isn't valid." },
  E_NOT_FOUND: { status: 404, copy: "We couldn't find that." },
  E_FILE_TOO_LARGE: { status: 413, copy: "Files up to 10 MB, please." },
  E_UNSUPPORTED_TYPE: { status: 415, copy: "We read PDF, Excel, CSV, images and emails." },
  E_DUPLICATE: { status: 200, copy: "Already have this one: linked it." },
  E_OCR_FAILED: { status: 422, copy: "This scan is too faint to read. Try a clearer photo." },
  E_LLM_SCHEMA: { status: 502, copy: "We couldn't read this one fully. Check the highlighted fields." },
  E_LLM_BUDGET: { status: 503, copy: "Busy reading other files; this one is queued." },
  E_FIXTURE_MISSING: { status: 500, copy: "No recorded answer for this input (fixture mode)." },
  E_BLOCKERS_OPEN: { status: 409, copy: "Fix the blockers first." },
  E_ACTION_EXPIRED: { status: 410, copy: "That approval expired. Ask again from the screen." },
  E_ACTION_USED: { status: 409, copy: "Already decided." },
  E_SIGNATURE: { status: 403, copy: "Request signature not valid." },
  E_NOT_ALLOWED_RECIPIENT: { status: 422, copy: "That address isn't on the allowed list." },
  E_CALL_CAP: { status: 429, copy: "Call limit reached for today; we emailed instead." },
  E_RATE_LIMIT: { status: 429, copy: "Slow down a little and try again." },
  E_IDEMPOTENCY_CONFLICT: { status: 409, copy: "Same key, different request." },
  E_FORBIDDEN: { status: 403, copy: "You don't have permission for that." },
  E_VALIDATION: { status: 400, copy: "Some fields are missing or wrong." },
  E_NOT_BUILT: { status: 501, copy: "Not connected yet." },
  E_PASSCODE: { status: 401, copy: "That passcode didn't work." },
  E_INTERNAL: { status: 500, copy: "Something went wrong on our side. Try again." },
} as const;

export type ErrorCode = keyof typeof ERROR_TABLE;
export const ERROR_CODES = Object.keys(ERROR_TABLE) as ErrorCode[];

export type ErrorBody = { error: { code: ErrorCode; message: string; details?: Record<string, unknown> } };

/** Thrown by every layer. Route wrappers turn it into `ErrorBody` + HTTP status. */
export class NqError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message?: string, details?: Record<string, unknown>) {
    super(message ?? ERROR_TABLE[code].copy);
    this.name = "NqError";
    this.code = code;
    this.status = ERROR_TABLE[code].status;
    this.details = details;
  }

  toBody(): ErrorBody {
    return { error: { code: this.code, message: this.message, ...(this.details ? { details: this.details } : {}) } };
  }
}

export const isNqError = (e: unknown): e is NqError => e instanceof NqError;

/** Never leak stack traces or internals: unknown errors become E_INTERNAL. */
export function toNqError(e: unknown): NqError {
  if (isNqError(e)) return e;
  return new NqError("E_INTERNAL");
}
