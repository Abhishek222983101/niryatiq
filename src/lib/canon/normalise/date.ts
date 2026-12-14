const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

function valid(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const iso = (y: number, m: number, d: number) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
const year2 = (yy: number) => (yy < 70 ? 2000 + yy : 1900 + yy);

export type DateOpts = { us?: boolean };

/** Printed date → ISO `YYYY-MM-DD`, or null. India default: DD/MM/YYYY (`us: true` for MM/DD/YYYY). */
export function parseDate(raw: string | null | undefined, opts: DateOpts = {}): string | null {
  if (!raw) return null;
  const s = raw.normalize("NFKC").trim().replace(/(\d)(st|nd|rd|th)\b/gi, "$1").replace(/\s+/g, " ");
  let m: RegExpMatchArray | null;

  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/))) return valid(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null;
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return valid(+m[1], +m[2], +m[3]) ? iso(+m[1], +m[2], +m[3]) : null;

  if ((m = s.match(/^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{2}|\d{4})(?:\s.*)?$/))) {
    const a = +m[1], b = +m[2], y = m[3].length === 2 ? year2(+m[3]) : +m[3];
    const [d, mo] = opts.us && b <= 31 && a <= 12 ? [b, a] : [a, b];
    if (valid(y, mo, d)) return iso(y, mo, d);
    if (opts.us && valid(y, b, a)) return iso(y, b, a); // US mode but first part > 12 → day-first
    return null;
  }
  if ((m = s.match(/^(\d{1,2})[\s\-/.,]*([A-Za-z]{3,9})[\s\-/.,]*(\d{2}|\d{4})(?:\s.*)?$/))) {
    const mo = MONTHS[m[2].toLowerCase()];
    const y = m[3].length === 2 ? year2(+m[3]) : +m[3];
    return mo && valid(y, mo, +m[1]) ? iso(y, mo, +m[1]) : null;
  }
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    return mo && valid(+m[3], mo, +m[2]) ? iso(+m[3], mo, +m[2]) : null;
  }
  return null;
}

/** SWIFT MT700 date `YYMMDD` (e.g. `:31D:261231`) → ISO. */
export function parseMt700Date(raw: string): string | null {
  const m = raw.trim().match(/^(\d{2})(\d{2})(\d{2})/);
  if (!m) return null;
  const y = 2000 + +m[1];
  return valid(y, +m[2], +m[3]) ? iso(y, +m[2], +m[3]) : null;
}

/** Date + time → ISO with offset. Default zone IST (+05:30); `Z`/UTC/GMT honoured. Example: "13 Dec 2026 10:00" → 2026-12-13T10:00:00+05:30 */
export function parseDateTime(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.match(/(\d{1,2})[:.](\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
  const datePart = parseDate(raw.replace(t?.[0] ?? "", " ").replace(/\b(IST|UTC|GMT|Z)\b/gi, " ").replace(/\bat\b/gi, " ").trim());
  if (!datePart || !t) return null;
  let h = +t[1];
  const mi = +t[2];
  if (t[4]) { const pm = t[4].toLowerCase() === "pm"; if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
  if (h > 23 || mi > 59) return null;
  const zone = /\b(UTC|GMT|Z)\b/i.test(raw) ? "+00:00" : "+05:30";
  return `${datePart}T${pad(h)}:${pad(mi)}:${pad(t[3] ? +t[3] : 0)}${zone}`;
}

/** Whole days from `a` to `b` (ISO dates), b - a. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}
