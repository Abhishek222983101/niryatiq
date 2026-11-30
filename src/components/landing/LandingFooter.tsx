"use client";
/* eslint-disable react-hooks/set-state-in-effect -- reads viewport width and the resolved font once after mount */

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import HalftoneWordmarkFooter from "./halftone-wordmark-footer";
import { Mark } from "@/components/site/Mark";

/** Canvas can't resolve CSS variables, so read the real font family once mounted. */
export function LandingFooter() {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [ff, setFf] = useState<string | null>(null);
  const [h, setH] = useState(640);
  useEffect(() => {
    // Height = link block + one wordmark line, so there is no dead band between them.
    const size = () => setH(window.innerWidth < 768 ? 660 : Math.round(262 + 0.22 * window.innerWidth));
    size();
    setFf(getComputedStyle(document.body).fontFamily);
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, []);
  if (!ff) return <div style={{ height: h }} aria-hidden />;
  return (
    <div style={{ ["--foreground" as string]: dark ? "#ededef" : "#09090b" }}>
    <HalftoneWordmarkFooter
      key={dark ? "dark" : "light"}
      status={
        <span className="inline-flex items-center gap-2">
          <Mark className="size-4" />
          <span className="size-1.5 rounded-full bg-[#3fd08f]" />
          Rules as of 30 Nov 2026 · 20 rules · 24 official sources
        </span>
      }
      wordmark="paradigm"
      fontFamily={ff}
      monoFamily={ff}
      height={`${h}px`}
      crop={0}
      palette={dark ? { background: "#0b0b0c", ink: "#ededef", warm: "#3fd08f" } : { background: "#f4f4f5", ink: "#18181b", warm: "#0f7b4b" }}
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
