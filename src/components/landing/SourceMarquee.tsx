import { Marquee } from "@/components/ui/marquee";

const ITEMS = [
  ["DGFT", "Foreign Trade Policy 2023"],
  ["CBIC", "Customs Tariff, Ch. 61 & 73"],
  ["DGFT", "Notif. 41/2026-27 · RoDTEP to 31 Dec"],
  ["ICEGATE", "Shipping bill & AD code"],
  ["GSTN", "LUT · form RFD-11"],
  ["Dept. of Commerce", "India–UK CETA"],
  ["EU", "Reg. (EU) 2023/956 · CBAM"],
  ["GOV.UK", "SI 2012/1102 · fibre labels"],
  ["Ministry of Textiles", "RoSCTL schedule"],
  ["CBIC", "Drawback All Industry Rates"],
  ["DGFT", "Appendix 4R · RoDTEP rates"],
  ["Business Today", "Export Promotion Mission ₹25,060 cr"],
];

export function SourceMarquee() {
  return (
    <section aria-label="Official sources the rules are read from" className="border-t border-hairline">
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-6 border-x border-hairline py-5 pl-5 md:pl-10">
        <p className="hidden shrink-0 text-[13px] text-muted-foreground md:block">Rules are read from</p>
        <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <Marquee pauseOnHover className="[--duration:48s] [--gap:0.75rem] p-0">
            {ITEMS.map(([who, what]) => (
              <span key={what} className="inline-flex items-center gap-2 rounded-full border border-hairline bg-surface px-3 py-1.5 text-[13px] whitespace-nowrap">
                <span className="font-medium">{who}</span>
                <span className="text-muted-foreground">{what}</span>
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </section>
  );
}
