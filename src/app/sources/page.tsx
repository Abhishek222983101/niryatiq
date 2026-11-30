import { SiteFooter } from "@/components/site/SiteFooter";
import { sources } from "@/lib/data";

export const metadata = { title: "Sources — NiryatIQ" };

export default function SourcesPage() {
  return (
    <>
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-24 pt-12 md:px-8">
      <h1 className="text-[28px] font-medium tracking-[-0.01em]">Where every rule comes from</h1>
      <p className="mt-2 max-w-[62ch] text-[16px] leading-6 text-muted-ink">
        NiryatIQ only states a document, rule or rate if it can point to one of these sources. The AI reads your product description; it never makes up a rule.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[14px] border border-hairline bg-surface">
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
    </div>
    <SiteFooter />
    </>
  );
}
