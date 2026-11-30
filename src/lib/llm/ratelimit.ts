/**
 * Live-call budget per server instance: a sliding window per IP plus a daily ceiling.
 * Recorded answers never count. Keeps a public demo link from draining the key.
 */
const PER_IP = 12;
const WINDOW_MS = 10 * 60 * 1000;
const DAILY = Number(process.env.LIVE_DAILY_CAP ?? 300);

const hits = new Map<string, number[]>();
let day = new Date().toDateString();
let dayCount = 0;

export function allowLiveCall(ip: string, now = Date.now()): boolean {
  const today = new Date(now).toDateString();
  if (today !== day) {
    day = today;
    dayCount = 0;
  }
  if (dayCount >= DAILY) return false;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_IP) return false;
  recent.push(now);
  hits.set(ip, recent);
  dayCount++;
  return true;
}
