import { makeNq, type Nq } from "./sdk-adapter";
import { canned } from "./canned/source";

/**
 * Components import `nq` from here. It is T1's typed SDK behind a small adapter (`sdk-adapter.ts`). The only other source is the
 * in-memory dev stand-in, switched on by `NEXT_PUBLIC_NQ_SOURCE=canned` (or `canned-empty`); the flag is inlined at build time, so
 * every production build uses the real API and the stand-in is dead code.
 */
const flag = process.env.NEXT_PUBLIC_NQ_SOURCE;
export const isCanned = flag === "canned" || flag === "canned-empty";
export const nq: Nq = isCanned ? canned : makeNq();
export type { Nq };
export { NqError, errorCopy } from "./nq";
