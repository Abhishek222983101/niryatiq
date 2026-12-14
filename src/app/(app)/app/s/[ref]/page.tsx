import { Suspense } from "react";
import { WorkspaceView } from "@/components/app/WorkspaceView";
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
      <WorkspaceView shipmentRef={decodeURIComponent(ref)} />
    </Suspense>
  );
}
