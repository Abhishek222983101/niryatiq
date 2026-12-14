import { Skeleton } from "@/components/kit";
export function WorkspaceSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-5 px-4 py-6 md:px-8 lg:grid-cols-[296px_1fr]" aria-busy="true" data-testid="workspace-loading">
      <div className="space-y-3"><Skeleton className="h-64 w-full" /><Skeleton className="h-24 w-full" /></div>
      <div className="space-y-3"><Skeleton className="h-9 w-72" /><Skeleton className="h-10 w-80" /><Skeleton className="h-96 w-full" /></div>
    </div>
  );
}
