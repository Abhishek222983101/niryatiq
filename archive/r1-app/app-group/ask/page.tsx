import { Suspense } from "react";
import { AskRules } from "@/components/ask/AskRules";

export const metadata = { title: "Ask the rules — NiryatIQ" };

export default function AskPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <AskRules />
    </Suspense>
  );
}
