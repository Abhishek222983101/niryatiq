"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const QA = [
  {
    q: "Is this legal advice?",
    a: "No. NiryatIQ tells you what applies and shows the official source for every line, so you or your customs broker can check it before filing on ICEGATE or the DGFT portal.",
  },
  {
    q: "Where do the rules and rates come from?",
    a: "From the Foreign Trade Policy, the ITC(HS) schedule, CBIC tariff and drawback schedules, DGFT notifications, trade-agreement texts and the destination's own rules. Each one is listed on the Sources page. Rates we have not yet checked against the official schedule are labelled “illustrative”.",
  },
  {
    q: "What does the AI actually do?",
    a: "It reads your product description and picks the best 8-digit tariff code from the lines our search finds, with its reasons. It cannot invent a code, a document or a rate: those come only from the rule files.",
  },
  {
    q: "Which products are covered today?",
    a: "This prototype covers knitted and woven apparel (Chapters 61 and 62) and steel fasteners (heading 7318), shipped to the UK, the EU, the UAE, Australia and the US. Adding a chapter means adding data, not changing code.",
  },
  {
    q: "Do you store my shipment?",
    a: "Your shipments and ticks stay in your own browser. Product text you type is sent to the classifier once and is not saved on our side.",
  },
];

export function Faq() {
  return (
    <Accordion className="w-full">
      {QA.map((x) => (
        <AccordionItem key={x.q} value={x.q} className="border-hairline">
          <AccordionTrigger className="py-5 text-left text-[17px] font-medium hover:no-underline">{x.q}</AccordionTrigger>
          <AccordionContent className="pb-5 text-[15px] leading-7 text-muted-ink">{x.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
