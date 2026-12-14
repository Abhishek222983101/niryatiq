import type { Metadata } from "next";
import { AppProviders } from "@/components/app/providers";
import { AppShell } from "@/components/app/AppShell";

export const metadata: Metadata = { title: "NiryatIQ · host shell", robots: { index: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProviders>
      <AppShell>{children}</AppShell>
    </AppProviders>
  );
}
