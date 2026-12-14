/**
 * Adapted from 21st.dev "Border Beam" by dillionverma / Magic UI (https://21st.dev/@dillionverma/components/border-beam, id 1268).
 * Changes: colours from the site tokens; the keyframes live in globals.css (.nq-beam); stops under reduced motion.
 * Marks the one element on a screen that is "the next thing to do".
 */
import { cn } from "@/lib/utils";

export function BorderBeam({ className, size = 120, duration = 7, borderWidth = 1.5, delay = 0 }: { className?: string; size?: number; duration?: number; borderWidth?: number; delay?: number }) {
  return (
    <div aria-hidden
      style={{ "--size": size, "--duration": duration, "--bw": borderWidth, "--delay": `-${delay}s` } as React.CSSProperties}
      className={cn("nq-beam pointer-events-none absolute inset-0 rounded-[inherit] [border:calc(var(--bw)*1px)_solid_transparent]",
        "![mask-clip:padding-box,border-box] ![mask-composite:intersect] [mask:linear-gradient(transparent,transparent),linear-gradient(white,white)]", className)} />
  );
}
