import { Suspense } from "react";
import { AppShell } from "@/components/app/AppShell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
