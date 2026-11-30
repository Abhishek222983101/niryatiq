import { NextResponse } from "next/server";
import { z } from "zod";
import { crossCheck } from "@/lib/docs/crosscheck";
import { ExtractedDoc } from "@/lib/docs/types";

const Body = z.object({
  shipment: z.object({ hs8: z.string().regex(/^\d{8}$/), qty: z.number().positive(), fob_inr: z.number().positive() }),
  docs: z.array(ExtractedDoc).min(1).max(4),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Send the shipment and at least one extracted document." }, { status: 400 });
  return NextResponse.json({ mismatches: crossCheck(parsed.data.docs, parsed.data.shipment) });
}
