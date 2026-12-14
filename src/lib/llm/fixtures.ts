/**
 * Recorded model answers (SPEC §11). The key is the SHA-256 of everything that determines the answer, so a changed prompt, schema,
 * model or image can never silently reuse an old answer: it misses and says so (E_FIXTURE_MISSING).
 * Two kinds of file share the folder: `recorded` (a real live call, H-5) and `oracle` (built from the golden labels by
 * tools/fixtures/oracle.ts so the whole pipeline can run offline). Evals report which kind they used; only `recorded` counts as accuracy.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NqError } from "@/lib/core/errors";
import { stableStringify } from "@/lib/core/json";
import type { FixtureFile, FixtureMeta, JsonRequest } from "./types";

export const fixtureDir = (): string => process.env.LLM_FIXTURE_DIR ?? path.resolve(process.cwd(), "data/fixtures/llm");
const sha = (b: Buffer | string): string => createHash("sha256").update(b).digest("hex");

export function fixtureKey(req: JsonRequest): string {
  return sha(stableStringify({ model: req.model, system: req.system, user: req.user, schemaName: req.schemaName, schema: req.schema, maxTokens: req.maxTokens ?? null, images: (req.images ?? []).map((i) => sha(i)) }));
}

export function readFixture(key: string): FixtureFile | null {
  const f = path.join(fixtureDir(), `${key}.json`);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as FixtureFile) : null;
}

export function writeFixture(req: JsonRequest, response: unknown, meta: Omit<FixtureMeta, "model" | "schemaName" | "at"> & { at?: string }): string {
  const key = fixtureKey(req);
  mkdirSync(fixtureDir(), { recursive: true });
  const file: FixtureFile = { key, meta: { ...meta, model: req.model, schemaName: req.schemaName, at: meta.at ?? new Date().toISOString() }, response };
  writeFileSync(path.join(fixtureDir(), `${key}.json`), JSON.stringify(file, null, 1) + "\n");
  return key;
}

export function missingFixture(req: JsonRequest, key: string): NqError {
  return new NqError("E_FIXTURE_MISSING", `No recorded answer for this input (${req.schemaName}, ${key.slice(0, 12)}). Run the recording step (H-5) or tools/fixtures/oracle.ts.`, { key, schemaName: req.schemaName });
}
