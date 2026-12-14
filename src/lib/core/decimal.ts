/**
 * Exact decimal arithmetic on bigint (no floating point). Money and quantity rules (qty x price = amount)
 * must not drift: 5000 x 3.40 is exactly 17000.00.
 */
export type Dec = { n: bigint; s: number }; // value = n / 10^s

const DEC_RE = /^[+-]?\d+(\.\d+)?$/;

export function dec(input: string | number | bigint | Dec): Dec {
  if (typeof input === "object") return norm(input);
  if (typeof input === "bigint") return { n: input, s: 0 };
  const str = typeof input === "number" ? numberToString(input) : input.trim();
  if (!DEC_RE.test(str)) throw new RangeError(`not a decimal: ${JSON.stringify(input)}`);
  const neg = str.startsWith("-");
  const [i, f = ""] = str.replace(/^[+-]/, "").split(".");
  const n = BigInt(i + f);
  return norm({ n: neg ? -n : n, s: f.length });
}

function numberToString(x: number): string {
  if (!Number.isFinite(x)) throw new RangeError("not finite");
  const s = String(x);
  if (!/e/i.test(s)) return s;
  return x.toFixed(12).replace(/\.?0+$/, "");
}

export const tryDec = (input: string | number | null | undefined): Dec | null => {
  if (input === null || input === undefined) return null;
  try { return dec(input); } catch { return null; }
};

function norm(d: Dec): Dec {
  let { n, s } = d;
  while (s > 0 && n % 10n === 0n) { n /= 10n; s -= 1; }
  return { n, s };
}

const pow10 = (k: number): bigint => 10n ** BigInt(k);
const align = (a: Dec, b: Dec): [bigint, bigint, number] => {
  const s = Math.max(a.s, b.s);
  return [a.n * pow10(s - a.s), b.n * pow10(s - b.s), s];
};

export const add = (a: Dec, b: Dec): Dec => { const [x, y, s] = align(a, b); return norm({ n: x + y, s }); };
export const sub = (a: Dec, b: Dec): Dec => { const [x, y, s] = align(a, b); return norm({ n: x - y, s }); };
export const mul = (a: Dec, b: Dec): Dec => norm({ n: a.n * b.n, s: a.s + b.s });
export const cmp = (a: Dec, b: Dec): -1 | 0 | 1 => { const [x, y] = align(a, b); return x < y ? -1 : x > y ? 1 : 0; };
export const eq = (a: Dec, b: Dec): boolean => cmp(a, b) === 0;
export const abs = (a: Dec): Dec => ({ n: a.n < 0n ? -a.n : a.n, s: a.s });
export const isZero = (a: Dec): boolean => a.n === 0n;
export const sum = (xs: Dec[]): Dec => xs.reduce(add, dec(0));

/** Divide, rounding half away from zero to `scale` places. */
export function div(a: Dec, b: Dec, scale = 6): Dec {
  if (b.n === 0n) throw new RangeError("division by zero");
  const num = a.n * pow10(scale + b.s);
  const den = b.n * pow10(a.s);
  const half = (den < 0n ? -den : den) / 2n;
  const q = (num < 0n) === (den < 0n) ? (num + (num < 0n ? -half : half)) / den : (num - (num < 0n ? -half : half)) / den;
  return norm({ n: q, s: scale });
}

/** Round half away from zero to `scale` decimal places. */
export function round(a: Dec, scale: number): Dec {
  if (a.s <= scale) return a;
  const f = pow10(a.s - scale);
  const half = f / 2n;
  const q = (a.n + (a.n < 0n ? -half : half)) / f;
  return norm({ n: q, s: scale });
}

export function toString(a: Dec, minScale = 0): string {
  const neg = a.n < 0n;
  const digits = (neg ? -a.n : a.n).toString().padStart(a.s + 1, "0");
  const i = digits.slice(0, digits.length - a.s);
  let f = a.s ? digits.slice(digits.length - a.s) : "";
  f = f.padEnd(minScale, "0");
  return `${neg ? "-" : ""}${i}${f ? "." + f : ""}`;
}

export const toNumber = (a: Dec): number => Number(toString(a));

/** Relative difference |a-b| / max(|a|,|b|) as a number (for tolerance checks only). */
export function relDiff(a: Dec, b: Dec): number {
  if (isZero(a) && isZero(b)) return 0;
  const d = abs(sub(a, b));
  const m = cmp(abs(a), abs(b)) >= 0 ? abs(a) : abs(b);
  return toNumber(div(d, m, 9));
}
