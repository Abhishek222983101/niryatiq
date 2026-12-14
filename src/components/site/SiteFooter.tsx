import Link from "next/link";
import { Mark } from "./Mark";

const COLS = [
  {
    title: "Product",
    links: [
      { href: "/start", label: "Check a shipment" },
      { href: "/ship/demo-ramesh", label: "Sample pack: apparel to the UK" },
      { href: "/ship/demo-priya", label: "Sample pack: steel to Germany" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/sources", label: "Every source we use" },
      { href: "/#trust", label: "How the AI is kept honest" },
      { href: "/#faq", label: "Questions" },
    ],
  },
  {
    title: "Official portals",
    links: [
      { href: "https://www.dgft.gov.in/", label: "DGFT" },
      { href: "https://www.icegate.gov.in/", label: "ICEGATE" },
      { href: "https://www.cbic.gov.in/", label: "CBIC" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:px-8">
        <div>
          <Link href="/" className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em]">
            <Mark className="size-[22px] text-signal" /> NiryatIQ
          </Link>
          <p className="mt-3 max-w-[34ch] text-[14px] leading-6 text-muted-ink">
            Export compliance and incentive answers for Indian exporters, with the official source on every line.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <p className="text-[13px] font-medium text-ink">{c.title}</p>
            <ul className="mt-3 grid gap-2.5 text-[14px] text-muted-ink">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.href.startsWith("http") ? (
                    <a href={l.href} target="_blank" rel="noreferrer" className="transition-colors duration-150 hover:text-ink">
                      {l.label}
                    </a>
                  ) : (
                    <Link href={l.href} className="transition-colors duration-150 hover:text-ink">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-5 py-5 text-[13px] text-muted-ink md:flex-row md:justify-between md:px-8">
          <p>Advisory tool. Rules as of 30 Nov 2026. Check the source before you file.</p>
          <p>LogiTHON 3.0 · Problem statement 2</p>
        </div>
      </div>
    </footer>
  );
}
