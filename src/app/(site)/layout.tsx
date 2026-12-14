import { Suspense } from "react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LiveGuard } from "@/components/landing/LiveGuard";

/* Marketing pages share one header and the halftone footer. The app lives in (app) with its own shell. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-16" />}>
        <SiteHeader />
      </Suspense>
      <main id="main">{children}</main>
      <LiveGuard />
      <LandingFooter />
    </>
  );
}
