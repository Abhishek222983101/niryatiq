/**
 * <niryatiq-panel shipment="SHP-118" key="pk_…" api="https://host/api/v1" theme="light|dark" compact>
 * One file, no framework, Shadow DOM. Talks to the public API only (D-F33). Every string from the API goes in with textContent, never as HTML.
 * Shows Go / No-Go, the blockers, warnings and info with plain messages, Accept / Dismiss on suggestions, and a link into the app.
 * Host events (bubbling, composed): `niryatiq:verdict` (detail = readiness) when the verdict first shows or changes, `niryatiq:decision` (detail = { finding, decision }).
 * Theme: CSS variables on the element, e.g. `niryatiq-panel { --nq-accent: #0a7; --nq-radius: 4px }`.
 */
type Severity = "blocker" | "warning" | "info";
type Readiness = { verdict: "go" | "no_go" | "checking"; blockers: Array<{ findingId: string; ruleId: string; message: string }>; warnings: number; inrAtRisk: number; inrVerified: boolean; nextDeadline: { code: string; dueAt: string } | null };
type Finding = { id: string; ruleId: string; severity: Severity; message: string; status: string; impact: { inr?: number; basis: string; verified: boolean }; suggestion?: { id: string; factKey: string; proposed: unknown; status: string; authority: { reason: string } } };

const POLL_MS = 4000;
const CSS = `
:host{display:block;font:14px/1.45 var(--nq-font,system-ui,-apple-system,"Segoe UI",sans-serif);color:var(--nq-ink,#17202a);--_bg:var(--nq-bg,#fff);--_line:var(--nq-line,#dfe3e8);--_muted:var(--nq-muted,#5f6b7a);--_go:var(--nq-go,#0b7a43);--_stop:var(--nq-stop,#b42318);--_warn:var(--nq-warn,#a15c07);--_accent:var(--nq-accent,#1f4fd8);--_r:var(--nq-radius,8px)}
:host([theme=dark]){--_bg:var(--nq-bg,#14181d);--_line:var(--nq-line,#2c333b);--_muted:var(--nq-muted,#9aa6b2);color:var(--nq-ink,#eef1f4);--_go:var(--nq-go,#4cc38a);--_stop:var(--nq-stop,#ff7b72);--_warn:var(--nq-warn,#e3b341);--_accent:var(--nq-accent,#7aa2ff)}
*{box-sizing:border-box}.box{background:var(--_bg);border:1px solid var(--_line);border-radius:var(--_r);padding:14px 16px}
.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ref{font-weight:600}.sp{flex:1}
.verdict{font-weight:700;padding:2px 10px;border-radius:999px;border:1.5px solid currentColor;font-size:13px}.go{color:var(--_go)}.no_go{color:var(--_stop)}.checking{color:var(--_muted)}
.meta{color:var(--_muted);margin:6px 0 0}ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px}
li{border:1px solid var(--_line);border-left-width:4px;border-radius:var(--_r);padding:8px 10px}li.blocker{border-left-color:var(--_stop)}li.warning{border-left-color:var(--_warn)}li.info{border-left-color:var(--_muted)}
.sev{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--_muted)}.msg{margin:2px 0 0}.why{color:var(--_muted);font-size:13px;margin-top:2px}
.row{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}button{font:inherit;cursor:pointer;border-radius:var(--_r);padding:5px 12px;border:1px solid var(--_line);background:transparent;color:inherit}
button.primary{background:var(--_accent);border-color:var(--_accent);color:var(--nq-on-accent,#fff)}:host([theme=dark]) button.primary{color:var(--nq-on-accent,#0b1020)}button:disabled{opacity:.55;cursor:default}button:focus-visible,a:focus-visible{outline:2px solid var(--_accent);outline-offset:2px}
a{color:var(--_accent)}.foot{margin-top:12px;display:flex;justify-content:space-between;gap:8px;font-size:13px}.err{color:var(--_stop)}
:host([compact]) .box{padding:8px 10px}:host([compact]) .why,:host([compact]) .meta{display:none}
`;

const inr = (n: number): string => "₹" + Math.round(n).toLocaleString("en-IN");
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const SEV: Record<Severity, string> = { blocker: "Must fix", warning: "Check", info: "Note" };

export class NiryatiqPanel extends HTMLElement {
  static observedAttributes = ["shipment", "key", "api", "theme", "compact"];
  private root = this.attachShadow({ mode: "open" });
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastSeq = 0;
  private lastVerdict = "";
  private busy = new Set<string>();
  private gen = 0;
  private findings: Finding[] = [];
  private readiness: Readiness | null = null;
  private error = "";

  connectedCallback(): void { if (!this.root.querySelector(".box")) { const s = document.createElement("style"); s.textContent = CSS; this.root.append(s, el("div", "box")); } this.paint(); void this.load(); } // moving the element must not duplicate the box; "Loading…" shows at once
  disconnectedCallback(): void { this.gen++; clearTimeout(this.timer); }
  attributeChangedCallback(name: string, old: string | null, val: string | null): void { if (this.isConnected && old !== val && name !== "theme" && name !== "compact") { this.lastVerdict = ""; void this.load(); } }

  private get api(): string { return (this.getAttribute("api") ?? "/api/v1").replace(/\/+$/, ""); }
  private get ref(): string { return this.getAttribute("shipment") ?? ""; }
  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const key = this.getAttribute("key");
    const res = await fetch(this.api + path, { ...init, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...(init.body ? { "content-type": "application/json" } : {}), ...(init.headers as Record<string, string> | undefined) } });
    if (!res.ok) {
      let msg = res.status === 401 ? "This key is not allowed from this site." : res.status === 429 ? "Too many requests. Try again in a minute." : res.status === 404 ? "That shipment was not found." : "Something went wrong. Try again.";
      try { const j = (await res.json()) as { error?: { message?: string } }; if (res.status !== 401 && res.status !== 404 && res.status !== 429 && j.error?.message) msg = j.error.message; } catch { /* keep the plain message */ }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  }

  private async load(): Promise<void> {
    const gen = ++this.gen; clearTimeout(this.timer);
    if (!this.ref) { this.error = "Add a shipment attribute, e.g. shipment=\"SHP-118\"."; this.paint(); return; }
    try {
      // baseline 0: the first poll pages through the timeline and sets lastSeq to the newest event (the API's last_seq is the last row returned, so asking for one row would give the oldest)
      this.lastSeq = 0;
      await this.refresh(gen);
    } catch (e) { if (gen === this.gen) { this.error = (e as Error).message; this.paint(); } }
    this.schedule(gen);
  }
  private async refresh(gen = this.gen): Promise<void> {
    const ref = encodeURIComponent(this.ref);
    const [s, f] = await Promise.all([this.call<{ data?: unknown; readiness?: Readiness }>(`/shipments/${ref}`), this.call<{ data: Finding[] }>(`/shipments/${ref}/findings?status=open`)]);
    if (gen !== this.gen) return;
    this.readiness = s.readiness ?? null; this.findings = f.data; this.error = "";
    this.paint();
    if (this.readiness && this.readiness.verdict !== this.lastVerdict) { this.lastVerdict = this.readiness.verdict; this.emit("niryatiq:verdict", this.readiness); }
  }
  private schedule(gen: number): void {
    this.timer = setTimeout(async () => {
      if (gen !== this.gen) return;
      if (!document.hidden) {
        try { const ev = await this.call<{ data: Array<{ seq: number }>; last_seq: number }>(`/shipments/${encodeURIComponent(this.ref)}/events?after=${this.lastSeq}`); if (ev.data.length) { this.lastSeq = ev.last_seq; await this.refresh(gen); } }
        catch (e) { if (gen === this.gen) { this.error = (e as Error).message; this.paint(); } }
      }
      this.schedule(gen);
    }, POLL_MS);
  }
  private emit(name: string, detail: unknown): void { this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true })); }

  private async decide(f: Finding, decision: "accept" | "dismiss"): Promise<void> {
    if (this.busy.has(f.id)) return;
    this.busy.add(f.id); this.paint();
    try {
      await this.call(`/findings/${encodeURIComponent(f.id)}/decision`, { method: "POST", body: JSON.stringify({ decision }), headers: { "idempotency-key": `panel-${f.id}-${decision}-${Date.now()}` } });
      this.emit("niryatiq:decision", { finding: f, decision });
      await this.refresh();
    } catch (e) { this.error = (e as Error).message; } finally { this.busy.delete(f.id); this.paint(); }
  }

  private paint(): void {
    const box = this.root.querySelector(".box"); if (!box) return;
    box.replaceChildren();
    box.setAttribute("aria-live", "polite");
    const top = el("div", "top"); top.append(el("span", "ref", this.ref || "NiryatIQ"), el("span", "sp"));
    const r = this.readiness;
    if (r) top.append(el("span", `verdict ${r.verdict}`, r.verdict === "go" ? "Go" : r.verdict === "no_go" ? "No-Go" : "Checking"));
    box.append(top);
    if (this.error) {
      const e = el("p", "err", this.error); const retry = el("button", "", "Try again"); retry.addEventListener("click", () => void this.load());
      box.append(e, retry); return;
    }
    if (!r) { box.append(el("p", "meta", "Loading…")); return; }
    const bits = [r.blockers.length ? `${r.blockers.length} to fix` : "", r.warnings ? `${r.warnings} to check` : "", r.inrAtRisk ? `${inr(r.inrAtRisk)} at risk${r.inrVerified ? "" : " (estimate)"}` : "", r.nextDeadline ? `next deadline ${new Date(r.nextDeadline.dueAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""].filter(Boolean);
    box.append(el("p", "meta", bits.length ? bits.join(" · ") : r.verdict === "go" ? "Nothing to fix." : "Reading the documents…"));
    const list = el("ul");
    const order: Record<Severity, number> = { blocker: 0, warning: 1, info: 2 };
    for (const f of [...this.findings].sort((a, b) => order[a.severity] - order[b.severity]).slice(0, this.hasAttribute("compact") ? 3 : 20)) {
      const li = el("li", f.severity);
      li.append(el("div", "sev", `${SEV[f.severity]} · ${f.ruleId}`), el("p", "msg", f.message));
      if (f.impact?.basis) li.append(el("div", "why", `${f.impact.inr ? `${inr(f.impact.inr)}${f.impact.verified ? "" : " (estimate)"}: ` : ""}${f.impact.basis}`));
      if (f.suggestion && f.suggestion.status === "open") {
        const row = el("div", "row"); const busy = this.busy.has(f.id);
        const yes = el("button", "primary", `Accept: ${typeof f.suggestion.proposed === "object" ? "suggested value" : String(f.suggestion.proposed)}`); const no = el("button", "", "Dismiss");
        yes.disabled = no.disabled = busy; yes.addEventListener("click", () => void this.decide(f, "accept")); no.addEventListener("click", () => void this.decide(f, "dismiss"));
        row.append(yes, no); li.append(row);
      }
      list.append(li);
    }
    if (list.childElementCount) box.append(list);
    const foot = el("div", "foot"); foot.append(el("span", "meta", "Checked by NiryatIQ"));
    try { const u = new URL(this.api, location.href); if (u.protocol === "https:" || u.protocol === "http:") { const a = el("a", "", "Open in NiryatIQ"); a.href = `${u.origin}/app/s/${encodeURIComponent(this.ref)}`; a.target = "_blank"; a.rel = "noopener"; foot.append(a); } } catch { /* no link */ }
    box.append(foot);
  }
}

if (!customElements.get("niryatiq-panel")) customElements.define("niryatiq-panel", NiryatiqPanel);
