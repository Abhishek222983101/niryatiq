/**
 * The typed client for the public API (API.md §8). The host shell (`src/app/(app)`, `src/components/app`) and the panel use ONLY this,
 * never the database or the agents (check:boundaries). Every method:
 *   - builds the URL from the endpoint registry, so a renamed route breaks the type check, not the demo,
 *   - parses the response with the same zod schema the server validated against,
 *   - throws `NqError { code, message, status, details }`, including `E_NOT_BUILT` from a stub route.
 * Browser: `createClient()` (same-origin cookies). Server / tests: pass `baseUrl`, `apiKey` and/or `passcode`.
 */
import type { z } from "zod";
import { ERROR_TABLE, NqError, type ErrorCode } from "@/lib/core/errors";
import { buildPath, endpoint, type Bdy, type EpId, type Qry, type Res } from "@/lib/platform/endpoints";
import { RunJobsResult } from "@/lib/platform/schemas";

export type ClientOptions = {
  /** default: "" (same origin in the browser) */ baseUrl?: string;
  apiKey?: string; passcode?: string;
  fetch?: typeof fetch;
  /** extra headers (tests) */ headers?: Record<string, string>;
};

type CallOpts = { params?: Record<string, string | number>; query?: Record<string, unknown>; body?: unknown; form?: FormData; raw?: string; signal?: AbortSignal };

const isCode = (c: unknown): c is ErrorCode => typeof c === "string" && c in ERROR_TABLE;

export function createClient(opts: ClientOptions = {}) {
  const base = (opts.baseUrl ?? "").replace(/\/$/, "");
  const doFetch: typeof fetch = (...a) => (opts.fetch ?? fetch)(...a);

  const headers = (extra: Record<string, string> = {}): Record<string, string> => ({
    Accept: "application/json", ...(opts.apiKey ? { Authorization: `Bearer ${opts.apiKey}` } : {}), ...(opts.passcode ? { "X-Demo-Passcode": opts.passcode } : {}), ...opts.headers, ...extra,
  });

  async function fail(res: Response): Promise<never> {
    let body: unknown;
    try { body = await res.json(); } catch { /* not JSON */ }
    const e = (body as { error?: { code?: unknown; message?: unknown; details?: Record<string, unknown> } } | undefined)?.error;
    if (e && isCode(e.code)) throw new NqError(e.code, typeof e.message === "string" ? e.message : undefined, e.details);
    throw new NqError("E_INTERNAL", `HTTP ${res.status}`);
  }

  async function call<K extends EpId>(id: K, o: CallOpts = {}): Promise<Res<K>> {
    const def = endpoint(id);
    const qs = o.query ? new URLSearchParams(Object.entries(o.query).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString() : "";
    const url = `${base}/api/v1${buildPath(def.path, o.params)}${qs ? `?${qs}` : ""}`;
    const init: RequestInit = { method: def.method, headers: headers(), signal: o.signal, cache: "no-store" };
    if (o.form) init.body = o.form;
    else if (o.raw !== undefined) { init.body = o.raw; init.headers = headers({ "Content-Type": "message/rfc822" }); }
    else if (o.body !== undefined) { init.body = JSON.stringify(o.body); init.headers = headers({ "Content-Type": "application/json" }); }
    const res = await doFetch(url, init);
    if (!res.ok) return fail(res);
    if (def.response === "empty" || res.status === 204) return undefined as Res<K>;
    if (def.response === "binary") return res as unknown as Res<K>;
    return (def.response as z.ZodType).parse(await res.json()) as Res<K>;
  }

  const page = (n: number | string) => (String(n).endsWith(".png") ? String(n) : `${n}.png`);

  return {
    shipments: {
      list: (q: Qry<"shipments.list"> = {}) => call("shipments.list", { query: q }),
      get: (ref: string) => call("shipments.get", { params: { ref } }),
      create: (b: Bdy<"shipments.create">) => call("shipments.create", { body: b }),
    },
    facts: {
      list: (ref: string) => call("facts.list", { params: { ref } }),
      versions: (ref: string, key: string) => call("facts.versions", { params: { ref, key } }),
      restore: (ref: string, key: string, version: number) => call("facts.restore", { params: { ref, key }, body: { version } }),
    },
    matrix: { get: (ref: string) => call("matrix.get", { params: { ref } }) },
    findings: {
      list: (ref: string, q: Qry<"findings.list"> = {}) => call("findings.list", { params: { ref }, query: q }),
      decide: (id: string, b: Bdy<"findings.decide">) => call("findings.decide", { params: { id }, body: b }),
    },
    events: { list: (ref: string, q: Qry<"events.list"> = {}) => call("events.list", { params: { ref }, query: q }) },
    presence: { beat: (ref: string) => call("presence.beat", { params: { ref } }) },
    documents: {
      list: (q: Qry<"documents.list"> = {}) => call("documents.list", { query: q }),
      get: (id: string) => call("documents.get", { params: { id } }),
      text: (id: string) => call("documents.text", { params: { id } }),
      upload: (files: File[], shipment?: string) => { const f = new FormData(); for (const x of files) f.append("file", x); if (shipment) f.append("shipment", shipment); return call("documents.upload", { form: f }); },
      email: (rfc822: string) => call("documents.email", { raw: rfc822 }),
      setType: (id: string, docType: Bdy<"documents.setType">["docType"]) => call("documents.setType", { params: { id }, body: { docType } }),
      fileTo: (id: string, b: Bdy<"documents.file_to">) => call("documents.file_to", { params: { id }, body: b }),
      /** URLs for <img>/<a>/<iframe>; same-origin cookies authenticate them */
      fileUrl: (id: string) => `${base}/api/v1/documents/${encodeURIComponent(id)}/file`,
      pageUrl: (id: string, n: number | string) => `${base}/api/v1/documents/${encodeURIComponent(id)}/pages/${page(n)}`,
    },
    messages: { list: (q: Qry<"messages.list"> = {}) => call("messages.list", { query: q }) },
    pack: { generate: (ref: string) => call("pack.generate", { params: { ref } }), get: (ref: string) => call("pack.get", { params: { ref } }) },
    exchange: { build: (ref: string) => call("exchange.build", { params: { ref } }), get: (ref: string) => call("exchange.get", { params: { ref } }) },
    actions: {
      list: (q: Qry<"actions.list"> = {}) => call("actions.list", { query: q }),
      approve: (id: string, channel: "app" | "api" = "app") => call("actions.approve", { params: { id }, body: { channel } }),
      reject: (id: string, reason?: string) => call("actions.reject", { params: { id }, body: { reason } }),
      call: (id: string, after = 0) => call("actions.call", { params: { id }, query: { after } }),
    },
    calls: { simulate: (actionId: string, answer: string) => call("calls.simulate", { params: { actionId }, body: { answer } }), ring: (actionId: string) => call("calls.ring", { params: { actionId } }) },
    deadlines: { forShipment: (ref: string) => call("deadlines.get", { params: { ref } }), radar: () => call("radar.get") },
    search: (q: Qry<"search.get">) => call("search.get", { query: q }),
    ask: (question: string) => call("ask.post", { body: { question } }),
    hs: { suggest: (description: string) => call("hs.suggest", { body: { description } }) },
    webhooks: {
      list: () => call("webhooks.list"),
      create: (b: Bdy<"webhooks.create">) => call("webhooks.create", { body: b }),
      test: (id: string) => call("webhooks.test", { params: { id } }),
      deliveries: (limit = 20) => call("webhooks.deliveries", { query: { limit } }),
    },
    demo: {
      send: (step: Bdy<"demo.send">["step"]) => call("demo.send", { body: { step } }),
      load: (shipment: string) => call("demo.load", { body: { shipment } }),
      reset: (state?: "canned" | "empty") => call("demo.reset", { body: state ? { state } : {} }),
    },
    masters: { get: (kind: "org" | "parties" | "products" | "lc" | "licences") => call("masters.get", { params: { kind } }) },
    org: { get: () => call("org.get"), settings: { get: () => call("org.settings.get"), patch: (b: Bdy<"org.settings.patch">) => call("org.settings.patch", { body: b }) } },
    system: { get: () => call("system.get"), pulse: (q: { after?: number } = {}) => call("system.pulse", { query: q }) },
    session: { get: () => call("session.get"), passcode: (passcode: string) => call("session.passcode", { body: { passcode } }) },
    /** Same-origin only (D-F37): nudge the job runner while the workspace waits for work. Never needs the internal secret. */
    jobs: {
      run: async (signal?: AbortSignal) => {
        const res = await doFetch(`${base}/api/internal/jobs/run`, { method: "POST", headers: headers(), signal, cache: "no-store" });
        if (!res.ok) return fail(res);
        return RunJobsResult.parse(await res.json());
      },
    },
  };
}

export type NiryatiqClient = ReturnType<typeof createClient>;
export { NqError };
