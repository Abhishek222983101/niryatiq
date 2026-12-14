import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach } from "vitest";
import { parseEmail } from "@/lib/agents/reader/email";
import { buildEml } from "../../../tools/fixtures/eml";

/** A synthetic e-mail document (tokens with ids, lines, char ranges) from plain body lines. */
export async function emailDoc(body: string[], subject = "Purchase order") {
  const eml = buildEml({ from: "Buyer <b@x.example>", to: "desk@y.example", subject, date: "Wed, 18 Nov 2026 10:12:00 +0000", messageId: "<t@x>", text: body.join("\n") });
  return (await parseEmail(eml)).text;
}
/** Each test gets an empty fixture folder (never touches data/fixtures/llm). */
export function useTempFixtures() {
  const ctx = { dir: "" };
  const prev = process.env.LLM_FIXTURE_DIR;
  beforeEach(() => { ctx.dir = mkdtempSync(path.join(os.tmpdir(), "nq-fx-")); process.env.LLM_FIXTURE_DIR = ctx.dir; });
  afterEach(() => { rmSync(ctx.dir, { recursive: true, force: true }); if (prev === undefined) delete process.env.LLM_FIXTURE_DIR; else process.env.LLM_FIXTURE_DIR = prev; });
  return ctx;
}
export const idOf = (text: { tokens: Array<{ id: string; text: string }> }, word: string, nth = 0): string => { const hits = text.tokens.filter((t) => t.text === word); if (!hits[nth]) throw new Error(`no token ${word}`); return hits[nth].id; };
