import { Suspense } from "react";
import { PackPage } from "@/components/app/PackPage";
import { WorkspaceSkeleton } from "@/components/app/WorkspaceSkeleton";

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Loader params={params} />
    </Suspense>
  );
}
async function Loader({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <PackPage shipmentRef={decodeURIComponent(ref)} />
    </Suspense>
  );
}
