import type { Metadata } from "next";

export const metadata: Metadata = { title: "Acme ERP · Orders", robots: { index: false } };

/** A deliberately plain, off-brand "host application". /embed shows NiryatIQ's panel living inside someone else's screens. */
export default function EmbedLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#eef0f3] text-[#1f2328]" style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Arial, sans-serif" }}>{children}</div>;
}
