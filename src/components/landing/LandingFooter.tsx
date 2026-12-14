"use client";
/* eslint-disable react-hooks/set-state-in-effect -- reads viewport width and the resolved font once after mount */

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import HalftoneWordmarkFooter from "./halftone-wordmark-footer";
import { Mark } from "@/components/site/Mark";
import { REPO } from "@/components/site/nav";

const COLS = [
  { title: "Demo", links: [{ href: "/app?tour=1", label: "Judge tour" }, { href: "/app/s/SHP-118", label: "Live desk" }, { href: "/app/s/SHP-118/pack", label: "Pack" }, { href: "/app/ask", label: "Ask" }, { href: "/app/radar", label: "Deadline radar" }] },
  { title: "Proof", links: [{ href: "/proof", label: "Measured results" }, { href: "/proof#model", label: "HS model card" }, { href: "/proof#how", label: "How we measured" }, { href: "/trust", label: "Honest limits" }] },
  { title: "Developers", links: [{ href: "/docs/quickstart", label: "Quickstart" }, { href: "/docs/api", label: "API reference" }, { href: "/openapi.json", label: "openapi.json" }, { href: "/llms.txt", label: "llms.txt" }, { href: "/docs/panel", label: "Panel" }, { href: "/docs/mcp", label: "MCP" }, { href: "/docs/exchange", label: "Exchange package" }] },
  { title: "Project", links: [{ href: REPO, label: "GitHub repo" }, { href: "/trust#problem", label: "Problem statement" }, { href: "/trust#credits", label: "UI credits" }] },
];

/** Canvas cannot resolve CSS variables, so the real font family is read once after mount. */
export function LandingFooter() {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [ff, setFf] = useState<string | null>(null);
  const [h, setH] = useState(700);
  useEffect(() => {
    const size = () => setH(window.innerWidth < 768 ? 960 : Math.round(400 + 0.26 * window.innerWidth));
    size();
    setFf(getComputedStyle(document.body).fontFamily);
    window.addEventListener("resize", size);
    return () => window.removeEventListener("resize", size);
  }, []);
  if (!ff) return <div style={{ height: h }} aria-hidden />;
  return (
    <div className="mt-auto" data-testid="site-footer" style={{ ["--foreground" as string]: dark ? "#ededef" : "#09090b" }}>
      <HalftoneWordmarkFooter
        key={dark ? "dark" : "light"}
        wordmark="niryatiq"
        label="NiryatIQ"
        meta="AI reads. Code decides. You approve."
        status={<span className="inline-flex items-center gap-2"><Mark className="size-4 text-signal" />Demo data. Rates marked verified:false have no source yet. LogiTHON 3.0, problem statement 2.</span>}
        fontFamily={ff}
        monoFamily={ff}
        height={`${h}px`}
        crop={0}
        palette={dark ? { background: "#0b0c0f", ink: "#2b3150", warm: "#8fa2ff" } : { background: "#f1f3f9", ink: "#2447e6", warm: "#0b1a5c" }}
        columns={COLS.map((c) => ({ title: c.title, links: c.links.map((l) => ({ label: l.label, href: l.href })) }))}
      />
    </div>
  );
}
