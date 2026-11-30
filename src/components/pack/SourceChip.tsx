"use client";

import * as Popover from "@radix-ui/react-popover";
import { ExternalLink } from "lucide-react";
import sources from "@data/sources/sources.json";

export function SourceChip({ id }: { id: string }) {
  const s = sources.find((x) => x.source_id === id);
  if (!s) return null;
  return (
    <Popover.Root>
      <Popover.Trigger
        className="inline-flex h-6 items-center rounded-[6px] border border-hairline-strong px-2 font-mono text-[11px] text-muted-ink transition-colors duration-150 hover:border-stamp hover:text-stamp"
        aria-label={`Source: ${s.title}`}
      >
        {s.ref ?? s.issuer.split(/[,(]/)[0].trim()}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="end"
          collisionPadding={16}
          className="z-50 w-[300px] rounded-[12px] border border-hairline-strong bg-surface p-4 text-[14px] leading-5 shadow-[0_8px_24px_-12px_rgb(22_32_43/0.25)] data-[state=open]:animate-in"
        >
          <p className="font-medium">{s.title}</p>
          <p className="mt-1 text-muted-ink">{s.issuer}</p>
          {s.published && <p className="mt-1 text-[13px] text-muted-ink">Published {s.published}</p>}
          <a
            href={s.url}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-stamp underline underline-offset-2"
          >
            Open source <ExternalLink className="size-3.5" aria-hidden strokeWidth={1.5} />
          </a>
          <Popover.Arrow className="fill-[var(--surface)]" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
