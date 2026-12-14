import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/grid-pattern";

/** Section shell: hairline rails, corner ticks and an optional faint grid. Gives every section the same engineered frame. */
export function Frame({
  id,
  children,
  className,
  inner,
  grid = false,
  tone = "plain",
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
  inner?: string;
  grid?: boolean;
  tone?: "plain" | "muted";
}) {
  return (
    <section id={id} data-live suppressHydrationWarning data-testid={id ? `section-${id}` : undefined} className={cn("relative scroll-mt-20 border-t border-hairline", tone === "muted" && "bg-surface-2/40", className)}>
      <div className={cn("relative mx-auto w-full max-w-[1200px] border-x border-hairline px-5 py-20 md:px-10 md:py-28", inner)}>
        {grid && (
          <GridPattern
            width={44}
            height={44}
            className="pointer-events-none absolute inset-0 -z-0 size-full stroke-[var(--hairline)] [mask-image:radial-gradient(ellipse_at_center,white,transparent_72%)]"
          />
        )}
        <Ticks />
        <div className="relative">{children}</div>
      </div>
    </section>
  );
}

function Ticks() {
  const t = "pointer-events-none absolute size-2.5 border-ink/25";
  return (
    <>
      <span className={cn(t, "-left-px -top-px border-l border-t")} aria-hidden />
      <span className={cn(t, "-right-px -top-px border-r border-t")} aria-hidden />
      <span className={cn(t, "-bottom-px -left-px border-b border-l")} aria-hidden />
      <span className={cn(t, "-bottom-px -right-px border-b border-r")} aria-hidden />
    </>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 inline-flex items-center gap-2 font-mono text-[12px] text-muted-foreground">
      <span className="size-1.5 rounded-full bg-[var(--good)]" />
      {children}
    </p>
  );
}
