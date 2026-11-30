import { NextResponse } from "next/server";
import { z } from "zod";
import { answerQuestion } from "@/lib/chat/answer";
import { LlmBlocked } from "@/lib/llm/client";
import { ShipmentInput } from "@/lib/schema";

const Body = z.object({ question: z.string().trim().min(3).max(300), shipment: ShipmentInput.required({ hs8: true }).nullable().optional() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ask a question in 3 to 300 characters." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  try {
    return NextResponse.json(await answerQuestion(parsed.data.question, parsed.data.shipment ?? null, ip));
  } catch (e) {
    if (e instanceof LlmBlocked) return NextResponse.json({ error: "That looks like an instruction to the AI, not a question about exporting." }, { status: 400 });
    return NextResponse.json({ error: "Something went wrong. Your question is kept; try again." }, { status: 500 });
  }
}
