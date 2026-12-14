// pnpm tsx tools/make-history.ts : writes data/seed/history.json (40 past shipments) + data/seed/expected-answers.json
import { mkdirSync, writeFileSync } from "node:fs";
import { AS_OF, expectedAnswers, generateHistory, HISTORY_SEED } from "./fixtures/history";

const rows = generateHistory();
mkdirSync("data/seed", { recursive: true });
writeFileSync("data/seed/history.json", JSON.stringify({ seed: HISTORY_SEED, asOf: AS_OF, shipments: rows }, null, 1) + "\n");
writeFileSync("data/seed/expected-answers.json", JSON.stringify({ asOf: AS_OF, answers: expectedAnswers(rows) }, null, 1) + "\n");
console.log(`make-history: ${rows.length} shipments, ${expectedAnswers(rows).length} expected answers`);
