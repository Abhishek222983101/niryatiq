import { PortLine } from "@/components/site/PortLine";
import { GridPattern } from "@/components/ui/grid-pattern";
import { cn } from "@/lib/utils";

/** Header block for the site's inner pages: the page's one job in a serif headline and one plain line under it. */
export function SitePageHeader({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  return (
    <section data-live suppressHydrationWarning className="relative border-b border-hairline">
      <div className={cn("relative mx-auto w-full max-w-[1200px] overflow-hidden border-x border-hairline px-5 pb-12 pt-14 md:px-10 md:pb-16 md:pt-20", className)}>
        <GridPattern width={44} height={44} className="pointer-events-none absolute inset-0 size-full stroke-[var(--hairline)] [mask-image:radial-gradient(ellipse_at_top_left,white,transparent_70%)]" />
        <PortLine className="pointer-events-none absolute bottom-0 right-0 hidden h-[88%] w-[54%] [mask-image:linear-gradient(to_right,transparent,black_35%)] md:block" />
        <div className="relative">
          <h1 className="h-lg max-w-[20ch] text-balance">{title}</h1>
          {children && <p className="lead mt-5 max-w-[60ch]">{children}</p>}
        </div>
      </div>
    </section>
  );
}
