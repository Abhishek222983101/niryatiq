import { cn } from "@/lib/utils";

/**
 * A line drawing of an export berth, in the site's hairline style: quay stacks, a gantry crane, a ship taking containers.
 * One cobalt container is the shipment: the crane lifts it off the quay, carries it over and sets it on the ship.
 * Decorative only (aria-hidden). Motion is CSS (nq-trolley / nq-hoist / nq-wave-x) and stops under reduced motion.
 */
export function PortLine({ className }: { className?: string }) {
  const stack = (x: number, y: number, cols: number, rows: number, key: string) =>
    Array.from({ length: cols * rows }, (_, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      return <rect key={`${key}${i}`} x={x + c * 30} y={y - (r + 1) * 15} width="28" height="13" rx="1" className="fill-surface stroke-current" strokeWidth="1" />;
    });
  return (
    <svg viewBox="0 0 640 220" className={cn("text-ink/35", className)} aria-hidden preserveAspectRatio="xMaxYMax meet">
      {/* water */}
      <path d="M0 196h640" className="stroke-current" strokeWidth="1" />
      <path d="M0 206h640" className="nq-wave-x stroke-current" strokeWidth="1" strokeDasharray="6 10" />
      <path d="M0 214h640" className="nq-wave-x stroke-current opacity-60" strokeWidth="1" strokeDasharray="3 13" style={{ animationDuration: "7s" }} />

      {/* quay and its stacks */}
      <path d="M0 176h300v20H0" className="fill-surface-2 stroke-current" strokeWidth="1" />
      {stack(12, 176, 3, 3, "a")}
      {stack(118, 176, 2, 2, "b")}

      {/* gantry crane */}
      <g className="stroke-current" strokeWidth="1.2" fill="none">
        <path d="M232 176V58M266 176V58M232 58h34M232 120h34M232 58l34 62M266 58l-34 62" />
        <path d="M200 52h300M200 52l32-14h34l234 14" />
        <path d="M249 38V20" />
      </g>
      {/* trolley + hoist + the shipment */}
      <g className="nq-trolley">
        <rect x="226" y="48" width="18" height="8" rx="1" className="fill-surface stroke-current" strokeWidth="1" />
        <g className="nq-hoist">
          <path d="M235 56v62" className="stroke-current" strokeWidth="1" strokeDasharray="2 2" />
          <rect x="221" y="118" width="28" height="13" rx="1" className="nq-load fill-[var(--brand-soft)] stroke-brand" strokeWidth="1.4" />
        </g>
      </g>

      {/* ship */}
      <path d="M330 160h296l-18 34H352z" className="fill-surface stroke-current" strokeWidth="1.2" />
      <path d="M352 178h256" className="stroke-current opacity-60" strokeWidth="1" />
      {stack(360, 160, 6, 2, "s")}
      {stack(420, 130, 3, 1, "t")}
      <path d="M560 160V112h40v48M568 122h24M568 132h24M580 112V96" className="fill-surface stroke-current" strokeWidth="1.2" />
    </svg>
  );
}
