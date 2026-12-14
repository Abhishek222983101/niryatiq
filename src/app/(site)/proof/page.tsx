import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/landing/Frame";
import { ModelBars, SelectiveCurve } from "@/components/landing/charts";
import { SitePageHeader } from "@/components/site/SitePageHeader";
import { P, PendingCard, Table } from "@/components/site/Proof";
import { PsCoverage } from "@/components/site/PsCoverage";
import { SchemeLaw } from "@/components/site/SchemeLaw";
import { ProofChip } from "@/components/kit";
import { Heading } from "@/components/landing/kit";
import { REPO } from "@/components/site/nav";
import { isFinal, loadReports, pct } from "@/lib/ui/reports";

export const metadata: Metadata = { title: "Measured results · NiryatIQ", description: "Every number on this page is read from a report file written by a command you can run." };

const GROUP = (g: string) => g.replace(/_/g, " ");

export default function Proof() {
  const { findings, extraction, latency, hs, coverage } = loadReports();
  const ts = isFinal(hs) ? hs.results.timeSplit : null;
  return (
    <>
      <SitePageHeader title="Measured results">Every number here is read from a report file written by a command you can run. If a report is missing or not final, the section says so and shows no figure.</SitePageHeader>

      <Frame id="coverage" inner="py-12 md:py-16">
        <Heading title="The problem statement, covered line by line." lead="Each line of PS 2, what we built for it, where to see it working, and the tests that prove it. The command runs those tests and writes the file this section reads." className="mb-10" />
        {isFinal(coverage) ? <PsCoverage c={coverage} /> : <PendingCard testid="pending-coverage" what="Every line of the problem statement mapped to the tests that prove it, with the tests run." command="pnpm eval:coverage" />}
      </Frame>

      <Frame id="schemes" tone="muted" inner="py-12 md:py-16">
        <Heading title="How a scheme is decided, and the law behind it." lead="RoSCTL, RoDTEP and Drawback are paid per 8-digit HS code under government notifications. Each step below is a rule the Customs desk applies, with the official notification it comes from. Every link opens the source document." className="mb-10" />
        <SchemeLaw />
      </Frame>

      <Frame id="findings" inner="py-12 md:py-16">
        <Heading title="Findings" lead="Planted mistakes on the hero, Germany and Japan shipments, and clean controls that must stay quiet." className="mb-10" />
        {isFinal(findings) ? (
          <div className="space-y-5">
            <p className="text-[17px]"><P k="findings.planted.caught" raw={findings.planted.caught} className="font-medium">{findings.planted.caught}</P> of <P k="findings.planted.total" raw={findings.planted.total}>{findings.planted.total}</P> planted mistakes caught; <P k="findings.controls.falsePositives" raw={findings.controls.falsePositives}>{findings.controls.falsePositives}</P> false alarms on <P k="findings.controls.shipments" raw={findings.controls.shipments}>{findings.controls.shipments}</P> clean shipments.</p>
            <Table caption="Findings by rule" head={["Rule", "Planted", "Caught", "False alarms"]} rows={findings.byRule.map((r) => [r.ruleId, <P key="a" k={`findings.byRule.${r.ruleId}.planted`} raw={r.planted}>{r.planted}</P>, <P key="b" k={`findings.byRule.${r.ruleId}.caught`} raw={r.caught}>{r.caught}</P>, <P key="c" k={`findings.byRule.${r.ruleId}.falsePositives`} raw={r.falsePositives}>{r.falsePositives}</P>])} />
          </div>
        ) : <PendingCard testid="pending-findings" what="Recall on the planted mistakes and false alarms on the clean controls." command="pnpm eval:findings" />}
      </Frame>

      <Frame id="extraction" tone="muted" inner="py-12 md:py-16">
        <Heading title="Extraction" lead="Fields read from each fixture document, compared with the labels the generator wrote for it." className="mb-10" />
        {isFinal(extraction) ? (
          <div className="space-y-5">
            <p className="text-[17px]"><P k="extraction.overall.accuracy" raw={extraction.overall.accuracy} className="font-medium">{pct(extraction.overall.accuracy)}</P> of <P k="extraction.overall.fields" raw={extraction.overall.fields}>{extraction.overall.fields}</P> fields read correctly; <P k="extraction.overall.groundingRate" raw={extraction.overall.groundingRate}>{pct(extraction.overall.groundingRate)}</P> point at the exact place they were printed.</p>
            <div className="grid gap-5 lg:grid-cols-2">
              <Table caption="Accuracy by format" head={["Format", "Fields", "Correct"]} rows={Object.entries(extraction.byFormat).map(([f, v]) => [f.toUpperCase(), <P key="a" k={`extraction.byFormat.${f}.fields`} raw={v.fields}>{v.fields}</P>, <P key="b" k={`extraction.byFormat.${f}.accuracy`} raw={v.accuracy}>{pct(v.accuracy)}</P>])} />
              <Table caption="Accuracy by entity group" head={["Group", "Fields", "Correct"]} rows={Object.entries(extraction.byGroup).map(([f, v]) => [GROUP(f), <P key="a" k={`extraction.byGroup.${f}.fields`} raw={v.fields}>{v.fields}</P>, <P key="b" k={`extraction.byGroup.${f}.accuracy`} raw={v.accuracy}>{pct(v.accuracy)}</P>])} />
            </div>
          </div>
        ) : <PendingCard testid="pending-extraction" what="Field accuracy by format and entity group, and how many fields are grounded on the source." command="pnpm eval:extract" />}
      </Frame>

      <Frame id="latency" inner="py-12 md:py-16">
        <Heading title="Speed" lead="How long every rule takes to re-run on the hero shipment after one change. Measured in an in-memory database with no network; the email-to-findings time needs live model calls and is not claimed here." className="mb-10" />
        {isFinal(latency) ? (
          <Table caption="Latency" head={["Run", "Re-checks", "Median", "95th percentile"]} rows={latency.runs.map((r) => [r.mode === "live" ? "Live model calls" : "Full re-check, SHP-118", <P key="n" k={`latency.runs.${r.mode}.n`} raw={r.n}>{r.n}</P>, <P key="a" k={`latency.runs.${r.mode}.p50Ms`} raw={r.p50Ms}>{r.p50Ms} ms</P>, <P key="b" k={`latency.runs.${r.mode}.p95Ms`} raw={r.p95Ms}>{r.p95Ms} ms</P>])} />
        ) : <PendingCard testid="pending-latency" what="Median and 95th-percentile time for a full re-check of the hero shipment." command="pnpm eval:latency" />}
      </Frame>

      <Frame id="model" tone="muted" inner="py-12 md:py-16">
        <Heading title="HS code model" lead="Our own classifier, trained on public customs rulings, against four baselines on rulings dated after the training data." className="mb-10" />
        {isFinal(hs) && ts ? (
          <div className="space-y-10">
            <ModelBars hs={hs} />
            <Table caption="HS accuracy on the time split" head={["Digits", "Right first", "In top 3", "In top 5"]} rows={(["hs2", "hs4", "hs6"] as const).map((d) => [`${d.slice(2)} digits`, ...(["top1", "top3", "top5"] as const).map((k) => <P key={k} k={`hs.results.timeSplit.${d}.${k}`} raw={ts[d][k]}>{pct(ts[d][k])} <span className="text-muted-foreground">({pct(ts[d].ci95[k][0], 0)} to {pct(ts[d].ci95[k][1], 0)})</span></P>)])} />
            <div className="grid gap-8 lg:grid-cols-2">
              <div><h3 className="mb-3 text-[15px] font-medium">Where the model is sure</h3><SelectiveCurve hs={hs} /></div>
              <div>
                <h3 className="mb-3 text-[15px] font-medium">Other test sets, at 6 digits</h3>
                <Table caption="Other test sets" head={["Set", "Items", "Top 1", "Top 3"]} rows={([["hscodecomp", "HSCodeComp (public benchmark)"], ["indiaHandset", "Indian exporter descriptions"]] as const).flatMap(([k, name]) => { const s = hs.results[k]; return s ? [[name, <P key="n" k={`hs.results.${k}.hs6.n`} raw={s.hs6.n}>{s.hs6.n}</P>, <P key="a" k={`hs.results.${k}.hs6.top1`} raw={s.hs6.top1}>{pct(s.hs6.top1)}</P>, <P key="b" k={`hs.results.${k}.hs6.top3`} raw={s.hs6.top3}>{pct(s.hs6.top3)}</P>]] : []; })} />
                <p className="mt-3 text-[13.5px] leading-6 text-muted-ink">Out of its own kind of text the model is weaker. That is why it only suggests, shows its top three, and says &quot;not sure&quot; below a confidence threshold.</p>
              </div>
            </div>
            {hs.confusions && hs.confusions.length > 0 && (
              <div><h3 className="mb-3 text-[15px] font-medium">Its ten most common mix-ups</h3>
                <Table caption="Most common confusions" head={["Truth", "Predicted", "Times"]} rows={hs.confusions.map((c, i) => [<span key="a"><span className="font-mono text-[12.5px]">{c.true}</span> <span className="text-muted-ink">{c.trueDesc?.slice(0, 60)}</span></span>, <span key="b"><span className="font-mono text-[12.5px]">{c.pred}</span> <span className="text-muted-ink">{c.predDesc?.slice(0, 60)}</span></span>, <P key="c" k={`hs.confusions.${i}.n`} raw={c.n}>{c.n}</P>])} /></div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <ProofChip href="/proof/model-card" label="Model card" />
              {hs.wandbUrl && <ProofChip href={hs.wandbUrl} label="Weights & Biases report" />}
              <ProofChip href={`${REPO}/blob/main/ml/reports/hs-v1.json`} label="hs-v1.json" />
              {hs.timing?.gpu && <span className="font-mono text-[12.5px] text-muted-foreground">trained in {Math.round((hs.timing.trainSeconds ?? 0) / 60)} min on {hs.timing.gpu}</span>}
            </div>
          </div>
        ) : <PendingCard testid="pending-model" what="Accuracy against four baselines on rulings dated after the training data, with 95 % intervals." command="uv run --env-file ../.env scripts/05_eval.py" />}
      </Frame>

      <Frame id="how" inner="py-12 md:py-16">
        <Heading title="How we measured" lead="Four commands write four files. This page reads only those files." className="mb-10" />
        <div className="grid gap-5 lg:grid-cols-2">
          <ul className="grid gap-3 text-[14.5px]">
            {[["pnpm eval:findings", "evals/reports/findings.json"], ["pnpm eval:extract", "evals/reports/extraction.json"], ["pnpm eval:latency", "evals/reports/latency.json"], ["uv run --env-file ../.env scripts/05_eval.py", "ml/reports/hs-v1.json"]].map(([c, f]) => (
              <li key={f} className="rounded-[8px] border border-hairline bg-surface px-4 py-3"><p className="font-mono text-[13px]">{c}</p><p className="mt-0.5 text-muted-ink">writes <span className="font-mono text-[12.5px]">{f}</span></p></li>
            ))}
            <li className="text-muted-ink">Then <span className="font-mono text-[13px]">pnpm check:proof</span> fetches this page and the landing page and fails if any printed number differs from its file.</li>
          </ul>
          <div>
            <h3 className="mb-2 text-[15px] font-medium">Data and licences</h3>
            {isFinal(hs) ? (
              <ul className="grid gap-2 text-[13.5px] leading-6 text-muted-ink">{hs.data.sources.map((s) => <li key={s.file} className="rounded-[8px] border border-hairline bg-surface px-3.5 py-2"><span className="font-mono text-[12.5px] text-ink">{s.file}</span> <span className="tabular">{s.rows.toLocaleString("en-IN")} rows</span>. {s.licence}</li>)}</ul>
            ) : <p className="text-[14px] text-muted-ink">Listed here when the model report is final.</p>}
            <p className="mt-4 text-[13.5px] leading-6 text-muted-ink">What the numbers do not say, and every rate without a source, is on <Link href="/trust" className="text-signal underline underline-offset-2">Trust</Link>.</p>
          </div>
        </div>
      </Frame>
    </>
  );
}
