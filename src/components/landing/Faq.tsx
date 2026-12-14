"use client";

import Link from "next/link";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FAQ } from "@/content/faq";

export function Faq() {
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
      <div>
        <h2 className="h-lg max-w-[10ch] text-balance">Straight answers.</h2>
        <p className="lead mt-5 max-w-[34ch]">Short, and with the limits included.</p>
        <Link href="/trust#limits" className="mt-8 inline-block text-[15px] font-medium underline decoration-hairline-strong underline-offset-[6px] hover:decoration-ink">Read the honest limits</Link>
      </div>
      <Accordion className="w-full" data-testid="faq">
        {FAQ.map((x) => (
          <AccordionItem key={x.q} value={x.q} className="border-hairline">
            <AccordionTrigger className="py-5 text-left text-[17px] font-medium hover:no-underline">{x.q}</AccordionTrigger>
            <AccordionContent className="pb-5 text-[15.5px] leading-7 text-muted-ink">{x.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
