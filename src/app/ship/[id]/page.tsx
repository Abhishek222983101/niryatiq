import { Suspense } from "react";
import { Manifest } from "@/components/pack/Manifest";
import { SiteFooter } from "@/components/site/SiteFooter";

async function Pack({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Manifest id={id} />;
}

export default function ShipPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Pack params={params} />
    </Suspense>
    <SiteFooter />
    </>
  );
}
