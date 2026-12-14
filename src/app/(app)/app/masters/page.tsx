import { Suspense } from "react";
import { MastersPage } from "@/components/app/MastersPage";
export default function Page() { return <Suspense fallback={null}><MastersPage /></Suspense>; }
