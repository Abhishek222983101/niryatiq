import { Suspense } from "react";
import { DocsShell } from "@/components/docs/DocsShell";
import { groupsOf, loadDocs, searchIndex, toNav } from "@/lib/docs/load";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const docs = loadDocs();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <DocsShell docs={docs.map(toNav)} groups={groupsOf(docs)} index={searchIndex(docs)}>{children}</DocsShell>
    </Suspense>
  );
}
