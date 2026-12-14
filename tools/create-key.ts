/**
 * Create an API key. Run by the owner against the database in .env:
 *   npx tsx --env-file=.env tools/create-key.ts --name "ERP" --kind secret --scopes shipments:read,documents:write
 *   npx tsx --env-file=.env tools/create-key.ts --name "Demo panel" --kind publishable --origins https://niryatiqai.vercel.app
 *   add --key pk_demo_<16+ chars>  to choose the text of a publishable demo key (a publishable key is meant to be public)
 *   --env-file=.env loads DATABASE_URL (tsx does not read .env by itself)
 * The key is printed once; only its SHA-256 is stored.
 */
import { closeDb, getDb } from "../src/lib/db/client";
import { defaultOrgId } from "../src/lib/platform/auth";
import { createKey, type KeyKind } from "../src/lib/platform/keys";
import type { Scope } from "../src/lib/core/types";

const arg = (n: string): string | undefined => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
async function main() {
  const kind = (arg("kind") ?? "secret") as KeyKind;
  if (kind !== "secret" && kind !== "publishable") throw new Error("--kind is secret or publishable");
  const db = getDb();
  const k = await createKey(db, {
    orgId: await defaultOrgId(db), name: arg("name") ?? `${kind} key`, kind, key: arg("key"),
    scopes: arg("scopes")?.split(",").map((s) => s.trim()).filter(Boolean) as Scope[] | undefined, allowedOrigins: arg("origins")?.split(",").map((s) => s.trim()).filter(Boolean),
  });
  console.log(`\n${k.kind} key created (id ${k.id}). Copy it now, it cannot be shown again:\n\n  ${k.key}\n\nscopes: ${k.scopes.join(", ")}\norigins: ${k.allowedOrigins.length ? k.allowedOrigins.join(", ") : "any"}\n`);
}
main().then(() => closeDb()).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
