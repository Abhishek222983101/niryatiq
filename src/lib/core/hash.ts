import { createHash, timingSafeEqual } from "node:crypto";

export const sha256Hex = (input: string | Uint8Array): string => createHash("sha256").update(input).digest("hex");

/** Constant-time equality for secrets, tokens and hashes. Different lengths return false without leaking where they differ. */
export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  if (ba.length !== bb.length) { timingSafeEqual(ba, ba); return false; }
  return timingSafeEqual(ba, bb);
}
