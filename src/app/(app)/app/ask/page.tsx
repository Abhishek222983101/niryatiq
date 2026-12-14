import { Suspense } from "react";
import { AskPage } from "@/components/app/AskPage";
export default function Page() { return <Suspense fallback={null}><AskPage /></Suspense>; }
