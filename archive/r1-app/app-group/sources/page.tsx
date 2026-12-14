import { sources } from "@/lib/data";
import { HowTo } from "@/components/landing/HowTo";

export const metadata = { title: "Sources — NiryatIQ" };

export default function SourcesPage() {
  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 pb-24 pt-8 md:px-8">
      <h1 className="font-display text-[44px] leading-[1] md:text-[56px]">Where every rule comes from</h1>
      <p className="mt-3 max-w-[62ch] text-[16px] leading-7 text-muted-ink">
        NiryatIQ only states a document, rule or rate if it can point to one of these sources. The AI reads your product description; it never makes up a rule.
      </p>
      <div tabIndex={0} role="region" aria-label="Sources table" className="mt-8 overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead className="bg-surface-2 text-[13px] text-muted-ink">
            <tr>
              <th className="px-4 py-3 font-medium">Source</th>
              <th className="px-4 py-3 font-medium">Issued by</th>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {sources.map((s) => (
              <tr key={s.source_id} id={s.source_id}>
                <td className="px-4 py-3">
                  <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-hairline-strong underline-offset-4 hover:decoration-ink">
                    {s.title}
                  </a>
                </td>
                <td className="px-4 py-3 text-muted-ink">{s.issuer}</td>
                <td className="px-4 py-3 font-mono text-[13px]">{s.ref ?? "–"}</td>
                <td className="px-4 py-3 font-mono text-[13px] text-muted-ink">{s.published ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-8 max-w-[760px] border border-hairline bg-surface p-5">
        <HowTo
          compact
          title="How to check us"
          steps={[
            { title: "Open any source", do: "Click a title in the table.", see: "the official DGFT, CBIC, GOV.UK or EU page itself." },
            { title: "Match it to a pack line", do: "On a pack, click a grey chip such as RFD-11 or Notif. 41/2026-27.", see: "the same title listed here." },
            { title: "Spot what we haven't confirmed", do: "On a pack, look for amber “Illustrative rate” labels.", see: "those rates are placeholders until checked against the schedule." },
          ]}
        />
      </div>
    </div>
  );
}
