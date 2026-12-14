"use client";

import { useTheme } from "next-themes";
import InkOrbitFeatures from "./ink-orbit-features";

/** "What you get", drawn with the Ink Orbit bento (TESSERA/Paradigm family): inputs flow through one engine into a pack. */
export function WhatYouGet() {
  const { resolvedTheme } = useTheme();
  return (
    <InkOrbitFeatures
      key={resolvedTheme}
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      brand="NiryatIQ"
      tag="What you get"
      title={"Every rule, *read once,*\nfor every shipment"}
      team={["Invoice · 5,000 pcs", "Packing list · 412 cartons", "Product · cotton t-shirts", "Market · United Kingdom", "Profile · MSME, Tamil Nadu"]}
      reportLabel="PACK #"
      collaboration={{ title: "One engine, every input", description: "Your words, invoice, packing list and market all pass through the same cited rules." }}
      reports={{ title: "A pack per shipment", description: "Documents, carbon-tax flags, ₹ incentives and trade-deal duty, each line with its source." }}
      integrations={{
        title: "Official sources, versioned",
        description: "DGFT notices, CBIC tariff and drawback schedules, ICEGATE filing rules and trade-agreement texts.",
        tools: ["DGFT", "CBIC", "ICEGATE", "CETA"],
      }}
      insights={{
        title: "Money on the table",
        description: "Incentives estimated per shipment with the formula shown. Illustrative series for a monthly exporter.",
        values: [42, 51, 58, 55, 66, 72, 70, 81, 86, 92, 97, 104],
        forecastFrom: 8,
      }}
      className="niryat-ink"
    />
  );
}
