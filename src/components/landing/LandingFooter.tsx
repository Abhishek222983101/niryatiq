"use client";
/* eslint-disable react-hooks/set-state-in-effect -- reads viewport width and the resolved font once after mount */

import { useEffect, useState } from "react";
import HalftoneWordmarkFooter from "./halftone-wordmark-footer";

/** Canvas can't resolve CSS variables, so read the real font family once mounted. */
export function LandingFooter() {
  const [ff, setFf] = useState<string | null>(null);
  const [h, setH] = useState(640);
  useEffect(() => {
    // Height = link block + one wordmark line, so there is no dead band between them.
    const size = () => setH(window.innerWidth < 768 ? 660 : Math.round(250 + 0.22 * window.innerWidth));
    size();
    setFf(getComputedStyle(document.body).fontFamily);
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, []);
  if (!ff) return <div style={{ height: h }} aria-hidden />;
  return (
    <div style={{ ["--foreground" as string]: "#ededef" }}>
    <HalftoneWordmarkFooter
      wordmark="paradigm"
      fontFamily={ff}
      monoFamily={ff}
      height={`${h}px`}
      crop={0}
      palette={{ background: "#09090b", ink: "#ededef", warm: "#3fd08f" }}
      label="NiryatIQ by Team Paradigm"
      meta="Built for LogiTHON 3.0, problem statement 2. Advisory tool; rules as of 30 Nov 2026, check the source before you file."
      columns={[
        { title: "Product", links: [{ label: "Check a shipment", href: "/start" }, { label: "Sample pack: apparel to the UK", href: "/ship/demo-ramesh" }, { label: "Sample pack: steel to Germany", href: "/ship/demo-priya" }] },
        { title: "Trust", links: [{ label: "Every source we use", href: "/sources" }, { label: "How the AI is kept honest", href: "/#trust" }, { label: "Questions", href: "/#faq" }] },
        { title: "Official portals", links: [{ label: "DGFT", href: "https://www.dgft.gov.in/" }, { label: "ICEGATE", href: "https://www.icegate.gov.in/" }, { label: "CBIC", href: "https://www.cbic.gov.in/" }] },
      ]}
    />
    </div>
  );
}
