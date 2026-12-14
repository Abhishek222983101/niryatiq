import { Suspense } from "react";
import { RegisterPage } from "@/components/app/RegisterPage";
import { Skeleton } from "@/components/kit";

export default function Page() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1440px] space-y-3 px-4 py-10 md:px-8"><Skeleton className="h-9 w-56" /><Skeleton className="h-64 w-full" /></div>}>
      <RegisterPage />
    </Suspense>
  );
}
