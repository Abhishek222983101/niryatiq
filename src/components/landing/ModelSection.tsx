import Link from "next/link";
import { ProofChip } from "@/components/kit";
import { REPO } from "@/components/site/nav";
import { P } from "@/components/site/Proof";
import { isFinal, pct, type Reports } from "@/lib/ui/reports";
import { ModelCompare } from "./ModelCompare";
import { InView } from "./InView";
import { Heading, Widget } from "./kit";

/** Section 9. Our classifier against honest baselines, full width so the charts are readable. From `ml/reports/hs-v1.json`; pending shows one line. */
export function ModelSection({ hs }: { hs: Reports["hs"] }) {
  const fin = isFinal(hs);
  return (
    <div>
      <Heading title="We trained our own HS classifier." lead="Public customs rulings. A small model, fine-tuned on our GPU, tested on rulings it never saw." />
      <div className="mt-10">
        {fin ? (
          <Widget label="hs-v1 · time split">
            <InView className="px-5 pb-6 pt-10 md:px-8"><div data-testid="model-body"><ModelCompare hs={hs} />
              <div className="mt-6 flex flex-wrap items-center gap-2"><ProofChip href="/proof/model-card" label="Model card" />{hs.wandbUrl && <ProofChip href={hs.wandbUrl} label="W&B report" />}<ProofChip href={`${REPO}/blob/main/ml/reports/hs-v1.json`} label="hs-v1.json" /></div>
            </div></InView>
          </Widget>
        ) : (
          <Widget label="pending"><div data-testid="model-pending" className="px-6 pb-10 pt-12 text-[16px] leading-7 text-muted-ink">Model report pending. <code className="font-mono text-[14px]">uv run --env-file ../.env scripts/05_eval.py</code> writes it. <Link href="/proof" className="text-signal underline underline-offset-2">Open /proof</Link>.</div></Widget>
        )}
      </div>
      {fin && (
        <dl className="mt-8 grid gap-6 md:grid-cols-3 md:gap-8">
          {[
            ["Beats the baselines", "Keyword rules, TF-IDF and frozen embeddings, on the same split."],
            ["Says “not sure”", "It abstains below a confidence threshold instead of guessing."],
            ["A suggestion, never a ruling", null],
          ].map(([t, d], i) => (
            <div key={String(t)} className="border-t-2 border-ink/80 pt-4">
              <dt className="text-[18px] font-medium">{t}</dt>
              <dd className="mt-1.5 text-[15px] leading-6 text-muted-ink">{d ?? <>The right code is in its top three <P k="hs.results.timeSplit.hs6.top3" raw={hs.results.timeSplit.hs6.top3}>{pct(hs.results.timeSplit.hs6.top3, 0)}</P> of the time. Below the threshold it says so.</>}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
