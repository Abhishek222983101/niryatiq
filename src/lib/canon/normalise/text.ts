/** Small text helpers shared by the normalisers (pure, no I/O). */
export const squash = (s: string): string => s.normalize("NFKC").replace(/\s+/g, " ").trim();

/** lower-case, strip accents and punctuation, collapse spaces. */
export function fold(s: string): string {
  return squash(s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9\s]/g, " ")).replace(/\s+/g, " ").trim();
}

/** pg_trgm style trigram set: each word padded with two leading spaces and one trailing space. */
export function trigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of fold(s).split(" ").filter(Boolean)) {
    const p = `  ${w} `;
    for (let i = 0; i < p.length - 2; i++) out.add(p.slice(i, i + 3));
  }
  return out;
}

/** pg_trgm `similarity()`: |A ∩ B| / |A ∪ B|. 1 = identical, 0 = nothing shared. */
export function similarity(a: string, b: string): number {
  const A = trigrams(a), B = trigrams(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Levenshtein distance (iterative, O(n·m); inputs are short names). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** 1 - distance / longer length. 1 = identical; a one-letter typo in a 20-letter name ≈ 0.95. */
export function editRatio(a: string, b: string): number {
  const m = Math.max(a.length, b.length);
  return m === 0 ? 1 : 1 - editDistance(a, b) / m;
}

/** Token-set ratio: 2·|shared tokens| / (|A| + |B|), order and repeats ignored. */
export function tokenSetRatio(a: string, b: string): number {
  const A = new Set(fold(a).split(" ").filter(Boolean)), B = new Set(fold(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return (2 * inter) / (A.size + B.size);
}
