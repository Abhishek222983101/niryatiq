"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { DEMO, listShipments, getTicks, type Shipment } from "@/lib/store";
import { formatHs } from "@/lib/hs-format";
import { formatINR } from "@/lib/format";
import { HowTo } from "@/components/landing/HowTo";
import fta from "@data/fta/fta.json";

const country = (iso: string) => fta.countries.find((c) => c.iso === iso)?.name ?? iso;

export function ShipmentList() {
  const [rows, setRows] = useState<Shipment[] | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read browser storage once after mount
    setRows([...listShipments(), ...Object.values(DEMO)]);
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-8 md:px-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[44px] leading-[1] md:text-[52px]">My shipments</h1>
          <p className="mt-1 text-[14px] text-muted-foreground">Saved in this browser. Demo shipments are always here.</p>
        </div>
        <Link href="/start" className="inline-flex h-9 items-center gap-1.5 rounded-[3px] bg-primary px-3.5 text-[14px] font-medium text-primary-foreground hover:bg-primary/90">
          <Plus className="size-4" /> New shipment
        </Link>
      </div>
      <div className="mt-6 overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full min-w-[720px] text-left text-[14px]">
          <thead className="border-b border-hairline text-[13px] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">HS code</th>
              <th className="px-4 py-3 font-medium">To</th>
              <th className="px-4 py-3 font-medium">FOB</th>
              <th className="px-4 py-3 font-medium">Documents ticked</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {(rows ?? []).map((s) => (
              <tr key={s.id} className="group hover:bg-muted/40">
                <td className="px-4 py-3">
                  <Link href={`/ship/${s.id}`} className="font-medium hover:underline">
                    {s.product}
                  </Link>
                  {s.id.startsWith("demo-") && <span className="ml-2 rounded-full border border-hairline px-1.5 py-px text-[11px] text-muted-foreground">Demo</span>}
                </td>
                <td className="px-4 py-3 font-mono text-[13px]">{formatHs(s.hs8)}</td>
                <td className="px-4 py-3">{country(s.destination)}</td>
                <td className="px-4 py-3 font-mono text-[13px] tabular">{formatINR(s.fob_inr)}</td>
                <td className="px-4 py-3 font-mono text-[13px] tabular">{getTicks(s.id).length}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/ship/${s.id}`} aria-label={`Open ${s.product}`} className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                    <ArrowUpRight className="size-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows === null && <div className="h-32" />}
      </div>
      <div className="mt-8 border border-hairline bg-surface p-5">
        <HowTo
          compact
          title="How to use this page"
          steps={[
            { title: "Open a shipment", do: "Click a product name, or the arrow at the end of its row.", see: "its readiness pack, with your ticks as you left them." },
            { title: "Check progress", do: "Look at Documents ticked.", see: "how many of its documents you have collected." },
            { title: "Add another", do: "Press New shipment.", see: "the form for a fresh pack; it appears here when built." },
          ]}
        />
      </div>
    </div>
  );
}
