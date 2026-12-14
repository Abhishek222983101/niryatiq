import { NextResponse } from "next/server";
import { buildPack, EngineError, packEvents } from "@/lib/engine/engine";
import { ShipmentInput } from "@/lib/schema";


const Body = ShipmentInput.required({ hs8: true });

/** Streams the Readiness Pack as NDJSON. The engine is instant; the pacing is for the stamp-in UI. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Some shipment details are missing or invalid." }, { status: 400 });
  let events;
  try {
    events = packEvents(buildPack(parsed.data));
  } catch (e) {
    const msg = e instanceof EngineError ? e.message : "Could not build the pack.";
    return NextResponse.json({ error: msg }, { status: 422 });
  }
  const pace = new URL(req.url).searchParams.get("fast") === "1" ? 0 : 100;
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const ev of events) {
        controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
        if (pace && ev.type !== "start") await new Promise((r) => setTimeout(r, pace));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
