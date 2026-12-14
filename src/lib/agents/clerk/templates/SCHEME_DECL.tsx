import { renderToBuffer } from "@react-pdf/renderer";
import { Doc, H2, KV, Note, Table, footer } from "./kit";
import { formatInr } from "@/lib/core/money";
import { present, pv, type PackData } from "../data";
import { PDF, type TemplateDef } from "./types";
import { SCHEME_LABEL } from "@/lib/agents/customs/rates";

export const factKeys = (d: PackData): string[] => present(d, ["exporter.name", "exporter.iec", "ref.invoice_no", "comp.schemes", "comp.igst_mode", "comp.lut_ref"]);
export const required = (): string[] => ["exporter.iec", "ref.invoice_no", "comp.schemes"];

/** Scheme declarations for the shipping bill (SPEC §7.3) and the incentive estimate with its honesty flag. */
function Doc_({ d }: { d: PackData }) {
  const est = d.estimate;
  const inr = (n: number) => formatInr(n).replace(/^₹\s?/, "INR ");
  return (
    <Doc title="Scheme declarations" subtitle={`Invoice ${pv(d, "ref.invoice_no")}`} footer={footer(d, "Scheme declarations")}>
      <KV k="Exporter" v={pv(d, "exporter.name")} /><KV k="IEC" v={pv(d, "exporter.iec")} /><KV k="Schemes claimed" v={pv(d, "comp.schemes")} /><KV k="GST treatment" v={pv(d, "comp.igst_mode")} /><KV k="LUT reference" v={pv(d, "comp.lut_ref")} />
      <H2>Declarations</H2>
      {d.declarations.map((x, k) => <Note key={k}>{x.code ? `${x.code}: ` : ""}{x.text}{x.lineIndex !== undefined ? ` (item ${x.lineIndex + 1})` : ""}{x.verified ? "" : " [not yet verified: confirm with the CHA]"}</Note>)}
      {est ? (
        <>
          <H2>Estimated incentive</H2>
          <Table cols={[{ head: "Item", w: 10 }, { head: "Scheme", w: 20 }, { head: "Rate %", w: 15, align: "right" }, { head: "Estimate", w: 25, align: "right" }, { head: "Source", w: 30 }]}
            rows={est.lines.flatMap((l) => l.items.map((i) => [String(l.index + 1), SCHEME_LABEL[i.scheme], i.ratePct === null ? "n/a" : String(i.ratePct), i.inr === null ? "n/a" : inr(i.inr), i.verified ? "verified rate" : "unverified rate"]))} />
          <Note>Total estimate {inr(est.totalInr)}. Basis: {est.basis}. {est.verified ? "" : "At least one input is unverified (verified:false), so treat this as an estimate only."}</Note>
        </>
      ) : null}
    </Doc>
  );
}
export const SCHEME_DECL: TemplateDef = { kind: "SCHEME_DECL", fileName: (ref) => `Scheme-declarations-${ref}.pdf`, mime: PDF, applies: () => true, required, factKeys, render: (d) => renderToBuffer(<Doc_ d={d} />) };
