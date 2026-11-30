import { NextResponse } from "next/server";
import { extractFromText, MAX_BYTES, pdfText } from "@/lib/docs/extract";
import { LlmBlocked } from "@/lib/llm/client";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Attach a PDF file." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That file is over 8 MB." }, { status: 413 });
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf"))
    return NextResponse.json({ error: "For now we read PDF documents. Export your invoice or packing list as a PDF." }, { status: 415 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  try {
    const text = await pdfText(await file.arrayBuffer());
    if (text.trim().length < 20) return NextResponse.json({ error: "This PDF has no readable text (it looks like a scan). Upload a PDF made from your accounts software." }, { status: 422 });
    return NextResponse.json(await extractFromText(text, file.name.slice(0, 120), ip));
  } catch (e) {
    if (e instanceof LlmBlocked) return NextResponse.json({ error: "That document contains text that looks like instructions to an AI, so we did not read it." }, { status: 400 });
    return NextResponse.json({ error: "We couldn't read that file. Check it opens, then try again." }, { status: 500 });
  }
}
