"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[560px] flex-col items-start justify-center px-6">
      <p className="font-mono text-[13px] text-muted-foreground">Something broke</p>
      <h1 className="font-display mt-2 text-[52px] leading-[0.98]">That didn&apos;t load.</h1>
      <p className="mt-4 text-[16px] leading-7 text-muted-foreground">Your shipments are saved in this browser, so nothing is lost. Try again, or go back to the start.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button onClick={reset} className="inline-flex h-11 items-center rounded-[3px] bg-foreground px-5 text-[15px] font-medium text-background">Try again</button>
        <Link href="/" className="inline-flex h-11 items-center rounded-[3px] border border-hairline-strong px-5 text-[15px]">Home</Link>
      </div>
    </main>
  );
}
