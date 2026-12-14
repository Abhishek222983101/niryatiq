/**
 * The only source of "now" for deadlines, ladders, expiries and relative dates (SPEC §1).
 * Real time + the org's `demoClockOffsetMin` (default 0). A non-zero offset shows a "demo clock" chip in the UI (honesty).
 * Tests replace the source with `setClock`.
 */
let source: () => number = () => Date.now();
let offsetMin = 0;

export const now = (): Date => new Date(source() + offsetMin * 60_000);
export const nowMs = (): number => source() + offsetMin * 60_000;
export const getClockOffsetMin = (): number => offsetMin;

export function setClockOffsetMin(min: number): void {
  if (!Number.isFinite(min) || Math.abs(min) > 60 * 24 * 30) throw new RangeError("demo clock offset out of range (±30 days)");
  offsetMin = Math.trunc(min);
}

/** Tests only: freeze or drive time. Pass `null` to restore the real clock. */
export function setClock(fn: (() => number) | number | null): void {
  source = fn === null ? () => Date.now() : typeof fn === "number" ? () => fn : fn;
  if (fn === null) offsetMin = 0;
}

export const addMinutes = (d: Date, m: number): Date => new Date(d.getTime() + m * 60_000);
export const addHours = (d: Date, h: number): Date => addMinutes(d, h * 60);
export const addDays = (d: Date, n: number): Date => addMinutes(d, n * 1440);
