"use client";
import { Dialog as D } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Centered modal on Base UI. Focus is trapped, Esc closes, the page behind is inert. */
export function Dialog({ open, onOpenChange, title, description, children, className, testid }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; children: ReactNode; className?: string; testid?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Backdrop className="fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-[2px]" />
        <D.Popup data-testid={testid} className={cn("fixed left-1/2 top-[max(16px,12vh)] z-50 w-[calc(100vw-24px)] max-w-[440px] -translate-x-1/2 rounded-[10px] border border-hairline-strong bg-surface p-5 shadow-[0_24px_64px_rgb(9_9_11/0.18)] outline-none transition duration-200 data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0", className)}>
          <D.Title className="text-[17px] font-medium leading-6">{title}</D.Title>
          {description && <D.Description className="mt-1 text-[14px] leading-6 text-muted-foreground">{description}</D.Description>}
          <div className="mt-4">{children}</div>
          <D.Close aria-label="Close" className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-[3px] text-muted-ink hover:bg-surface-2 hover:text-ink"><X className="size-4" aria-hidden /></D.Close>
        </D.Popup>
      </D.Portal>
    </D.Root>
  );
}
