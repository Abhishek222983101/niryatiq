"use client";

import { useEffect, useState } from "react";
import HalftoneWordmarkFooter from "./halftone-wordmark-footer";

/** Canvas can't resolve CSS variables, so read the real font family once mounted. */
export function LandingFooter() {
  const [ff, setFf] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of the resolved font after mount
  useEffect(() => setFf(getComputedStyle(document.body).fontFamily), []);
  if (!ff) return <div style={{ height: "clamp(560px, 42vw, 820px)" }} aria-hidden />;
  return (
    <HalftoneWordmarkFooter
      wordmark="paradigm"
      fontFamily={ff}
      monoFamily={ff}
      height="clamp(560px, 42vw, 820px)"
      crop={0}
      palette={{ background: "#0a0f1a", ink: "#e9edf3", warm: "#f39237" }}
      label="NiryatIQ by Team Paradigm"
      meta="Built for LogiTHON 3.0, problem statement 2. Advisory tool; rules as of 30 Nov 2026, check the source before you file."
      columns={[
        { title: "Product", links: [{ label: "Check a shipment", href: "/start" }, { label: "Sample pack: apparel to the UK", href: "/ship/demo-ramesh" }, { label: "Sample pack: steel to Germany", href: "/ship/demo-priya" }] },
        { title: "Trust", links: [{ label: "Every source we use", href: "/sources" }, { label: "How the AI is kept honest", href: "/#trust" }, { label: "Questions", href: "/#faq" }] },
        { title: "Official portals", links: [{ label: "DGFT", href: "https://www.dgft.gov.in/" }, { label: "ICEGATE", href: "https://www.icegate.gov.in/" }, { label: "CBIC", href: "https://www.cbic.gov.in/" }] },
      ]}
    />
  );
}
