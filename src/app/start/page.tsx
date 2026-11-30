import { SiteFooter } from "@/components/site/SiteFooter";
import { StartFlow } from "@/components/start/StartFlow";
import { fta } from "@/lib/data";

export const metadata = { title: "Check a shipment — NiryatIQ" };

export default function StartPage() {
  return (
    <>
      <StartFlow countries={fta.countries} />
      <SiteFooter />
    </>
  );
}
