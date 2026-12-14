/** Display formatting. Pure, no React. Indian grouping for rupees; units always next to the number (DESIGN-SYSTEM §1 rule 9). */

const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export const inr = (n: number) => `₹${inrFmt.format(Math.round(n))}`;
export const num = (n: number | string) => numFmt.format(typeof n === "string" ? Number(n) : n);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const shortHash = (h: string, a = 6, b = 4) => (h.length > a + b + 3 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);

/** The org's demo clock (minutes, from the session). The server checks deadlines on this clock, so countdowns on screen use it too. */
let clockOffsetMs = 0;
export function setClockOffsetMin(min: number): void { clockOffsetMs = (Number.isFinite(min) ? min : 0) * 60_000; }
export const demoNow = (): number => Date.now() + clockOffsetMs;

/** "3 s ago", "4 min ago", "2 h ago", "3 d ago". */
export function ago(iso?: string | number | null, now = Date.now()): string {
  if (!iso) return "";
  const t = typeof iso === "number" ? iso : new Date(iso).getTime();
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 5) return "just now";
  if (s < 90) return `${s} s ago`;
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 172800) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

/** Time left until a deadline: "14 h", "2 d 3 h", "overdue 2 h". */
export function until(iso?: string | null, now = demoNow()): { text: string; hours: number; overdue: boolean } | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  const overdue = ms < 0;
  const mins = Math.round(Math.abs(ms) / 60000);
  const h = Math.floor(mins / 60);
  const d = Math.floor(h / 24);
  const body = mins < 60 ? `${mins} min` : d < 1 ? `${h} h` : `${d} d${h % 24 ? ` ${h % 24} h` : ""}`;
  return { text: overdue ? `overdue ${body}` : body, hours: ms / 3_600_000, overdue };
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
export const fmtDate = (iso?: string | null) => (iso ? dateFmt.format(new Date(iso)) : "");
export const fmtDateTime = (iso?: string | null) => (iso ? `${dateTimeFmt.format(new Date(iso))} IST` : "");
export const fmtTime = (iso?: string | null) => (iso ? timeFmt.format(new Date(iso)) : "");

export const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

const MINOR: Record<string, number> = { JPY: 0, KRW: 0, VND: 0, BHD: 3, KWD: 3, OMR: 3 };
/** Money is integer minor units + ISO currency (CANON §4). */
export function fmtMoney(minor: number, ccy = "USD") {
  const exp = MINOR[ccy] ?? 2;
  const v = minor / 10 ** exp;
  const sym = ({ USD: "USD ", EUR: "EUR ", GBP: "GBP ", INR: "₹", JPY: "JPY " } as Record<string, string>)[ccy] ?? `${ccy} `;
  return `${sym}${new Intl.NumberFormat("en-US", { minimumFractionDigits: exp, maximumFractionDigits: exp }).format(v)}`;
}

/** First line of text; strips markdown-ish noise for a one-line preview. */
export const oneLine = (s: string, max = 120) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** The demo org's customs broker (seeded counterparty), named wherever an approval sends something to them. */
export const CHA_NAME = "Kumar Clearing";
