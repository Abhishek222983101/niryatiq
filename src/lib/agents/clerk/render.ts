/** Render every applicable document from a FactView and run the value check. No database: used by generatePack, tools/check-pack.ts and the tests. */
import type { GenKind } from "@/lib/core/types";
import type { FactView } from "@/lib/platform/factview";
import { makePackData } from "./data";
import { TEMPLATES } from "./templates";
import type { TemplateDef } from "./templates/types";
import { valueCheck, type ValueCheck } from "./valuecheck";

export type Rendered = { t: TemplateDef; kind: GenKind; version: number; file: Buffer; check: ValueCheck; fileName: string };

export async function renderPack(ref: string, view: FactView, o: { versions?: Partial<Record<GenKind, number>>; generatedOn?: string } = {}): Promise<Rendered[]> {
  const generatedOn = o.generatedOn ?? new Date().toISOString().slice(0, 10);
  const out: Rendered[] = [];
  for (const t of TEMPLATES.filter((x) => x.applies(view))) {
    const version = o.versions?.[t.kind] ?? 1;
    const data = makePackData(ref, view, version, generatedOn);
    const file = await t.render(data);
    out.push({ t, kind: t.kind, version, file, check: await valueCheck(t, data, file), fileName: t.fileName(ref).replace(/(\.[a-z]+)$/, `-v${version}$1`) });
  }
  return out;
}
