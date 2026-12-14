import { Building2, Camera, ClipboardList, FileSpreadsheet, FileText, Landmark, Mail, MessageCircle, Receipt, Ship } from "lucide-react";
import { Marquee } from "@/components/ui/marquee";

const ICONS = [FileText, FileSpreadsheet, Camera, Mail, Landmark, Receipt, Building2, Ship, ClipboardList, MessageCircle];
const ITEMS = ["PDF invoices", "Excel packing lists", "Phone photos", "Email bodies", "MT700 letters of credit", "GST invoices", "Supplier bills", "Booking confirmations", "CHA checklists", "WhatsApp"];
const pill = "inline-flex items-center rounded-full border border-hairline bg-surface px-3.5 py-1.5 text-[13.5px] whitespace-nowrap";

/** Section 2: the formats NiryatIQ reads. Marquee with an edge mask; a plain wrapped row when motion is reduced. */
export function SourceMarquee() {
  return (
    <section id="reads" data-live suppressHydrationWarning aria-label="What NiryatIQ reads" data-testid="section-reads" className="border-t border-hairline">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 border-x border-hairline py-5 pl-5 md:flex-row md:items-center md:gap-6 md:pl-10">
        <p className="shrink-0 text-[13px] text-muted-foreground">Reads what you already get</p>
        <div className="relative min-w-0 flex-1 overflow-hidden motion-safe:[mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] motion-reduce:overflow-visible">
          <Marquee pauseOnHover className="p-0 [--duration:40s] [--gap:0.75rem] motion-reduce:hidden">
            {ITEMS.map((t, i) => { const I = ICONS[i]; return <span key={t} className={pill}><I className="mr-2 size-3.5 text-signal" strokeWidth={1.8} aria-hidden />{t}</span>; })}
          </Marquee>
          <ul className="hidden flex-wrap gap-2 pr-5 motion-reduce:flex">{ITEMS.map((t, i) => { const I = ICONS[i]; return <li key={t} className={pill}><I className="mr-2 size-3.5 text-signal" strokeWidth={1.8} aria-hidden />{t}</li>; })}</ul>
        </div>
      </div>
    </section>
  );
}
