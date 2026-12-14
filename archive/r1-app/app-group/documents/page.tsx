import { Suspense } from "react";
import { DocumentCheck } from "@/components/docs/DocumentCheck";

export const metadata = { title: "Check my documents — NiryatIQ" };

export default function DocumentsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <DocumentCheck />
    </Suspense>
  );
}
