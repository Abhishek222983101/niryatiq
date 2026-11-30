import { NextResponse } from "next/server";
import { z } from "zod";
import { classify } from "@/lib/hs/classify";
import { LlmBlocked } from "@/lib/llm/client";
import { needsTranslation, translateToEnglish } from "@/lib/hs/translate";


const Body = z.object({ product: z.string().trim().min(2).max(300) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Describe the product in 2 to 300 characters." }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  try {
    let text = parsed.data.product;
    let translated: string | undefined;
    if (needsTranslation(text)) {
      try {
        translated = await translateToEnglish(text, ip);
        text = translated;
      } catch (e) {
        if (e instanceof LlmBlocked) throw e;
        return NextResponse.json({ error: "We couldn't translate that right now. Please type the product in English or in Roman letters (for example: sooti t-shirt)." }, { status: 422 });
      }
    }
    const result = { ...(await classify(text, ip)), translated };
    if (result.candidates.length === 0)
      return NextResponse.json(
        { error: "We couldn't match that to a tariff line we cover yet. Try naming the material and the item, for example \"cotton knitted t-shirts\"." },
        { status: 422 },
      );
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof LlmBlocked) return NextResponse.json({ error: e.message }, { status: 400 });
    return NextResponse.json({ error: "Classification failed. Your text is kept; try again." }, { status: 500 });
  }
}
