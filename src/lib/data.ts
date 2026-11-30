import { z } from "zod";
import sourcesJson from "@data/sources/sources.json";
import chunksJson from "@data/sources/chunks.json";
import linesJson from "@data/hs/lines.json";
import questionsJson from "@data/hs/questions.json";
import rulesJson from "@data/rules/rules.json";
import ratesJson from "@data/rates/rates.json";
import schemesJson from "@data/schemes.json";
import ftaJson from "@data/fta/fta.json";
import personasJson from "@data/demo/personas.json";
import alertsJson from "@data/alerts.json";
import { Chunk, FtaData, HSLine, HSQuestion, Rate, Rule, Scheme, Source } from "./schema";

/** All reference data, validated once at load. A bad row fails loudly at build/test time. */
export const sources = z.array(Source).parse(sourcesJson);
export const chunks = z.array(Chunk).parse(chunksJson);
export const hsLines = z.array(HSLine).parse(linesJson);
export const hsQuestions = z.array(HSQuestion).parse(questionsJson);
export const rules = z.array(Rule).parse(rulesJson);
export const rates = z.array(Rate).parse(ratesJson);
export const schemes = z.array(Scheme).parse(schemesJson);
export const fta = FtaData.parse(ftaJson);
export const personas = personasJson;
export const alertRows = z.array(z.object({ id: z.string(), date: z.string(), title: z.string(), body: z.string(), source_id: z.string(), applies: z.object({ scheme: z.string().optional(), chapter_gt: z.number().optional(), fta: z.string().optional(), flag: z.string().optional(), msme: z.boolean().optional() }) })).parse(alertsJson);

export const RULES_AS_OF = "2026-11-30";

const sourceIds = new Set(sources.map((s) => s.source_id));
export function sourceById(id: string) {
  return sources.find((s) => s.source_id === id);
}
export function hsByCode(hs8: string) {
  return hsLines.find((l) => l.hs8 === hs8);
}
export function countryByIso(iso: string) {
  return fta.countries.find((c) => c.iso === iso);
}

/** Every row that cites a source must cite one that exists. */
export function danglingSourceIds(): string[] {
  const cited = [
    ...hsLines.map((x) => x.source_id),
    ...rules.map((x) => x.source_id),
    ...rates.map((x) => x.source_id),
    ...schemes.map((x) => x.source_id),
    ...fta.tariffs.map((x) => x.source_id),
    ...Object.values(fta.agreements).map((x) => x.source_id),
    ...chunks.map((x) => x.source_id),
    ...alertRows.map((x) => x.source_id),
  ];
  return [...new Set(cited.filter((id) => !sourceIds.has(id)))];
}
