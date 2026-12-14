/**
 * The words of the approval call (SPEC §9.6, 07-FINALE/13 §2). A FIXED template per language: every variable (owner, place, invoice, CHA, corrections, ₹ amount, cut-off)
 * is filled from the shipment record and the findings, never written by hand and never by a model. Each line has what is SAID and an English caption for the screen.
 * Languages: "hinglish" (default, Roman script, hi-IN voice), "hi" (Devanagari), "en".
 */
import type { Correction } from "@/lib/channels/email-templates";

export type Lang = "hinglish" | "hi" | "en";
export type Line = { say: string; caption: string };
export type ScriptInput = { lang: Lang; ownerName: string; placeName?: string | null; invoiceNo: string; chaName: string; corrections: Correction[]; atRiskInr?: number | null; atRiskVerified?: boolean; cutoff?: Date | null; now: Date };
export type Script = { sayLanguage: "hi-IN" | "en-IN"; prompt: Line[]; ask: Line; unclear: Line; noInput: Line; review: Line; used: Line; expired: Line; sendFailed: Line; confirm: (at: Date) => Line };

const IST_MIN = 330;
const ist = (d: Date) => new Date(d.getTime() + IST_MIN * 60_000);

/** "KGS" -> "K G S" so a text-to-speech voice spells codes instead of guessing a word */
export const spell = (s: string): string => (/^[A-Z]{2,5}$/.test(s.trim()) ? s.trim().split("").join(" ") : s);
/** Indian digit grouping read by the voice: 123456 -> "1,23,456" (rounded to the nearest 100 so it is not a long number) */
export function rupees(n: number): string {
  const r = Math.round(n / 100) * 100 || Math.round(n);
  const s = String(Math.abs(r));
  const last3 = s.slice(-3), rest = s.slice(0, -3);
  return (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," : "") + last3;
}
const hour12 = (h: number): number => (h % 12 === 0 ? 12 : h % 12);
const part = (h: number): { hi: string; en: string; dev: string } => (h < 5 ? { hi: "raat", en: "at night", dev: "रात" } : h < 12 ? { hi: "subah", en: "in the morning", dev: "सुबह" } : h < 16 ? { hi: "dopahar", en: "in the afternoon", dev: "दोपहर" } : h < 20 ? { hi: "shaam", en: "in the evening", dev: "शाम" } : { hi: "raat", en: "at night", dev: "रात" });

export function whenPhrase(due: Date, now: Date, lang: Lang): string {
  const d = ist(due), n = ist(now);
  const dayDiff = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())) / 86_400_000);
  const h = d.getUTCHours(), m = d.getUTCMinutes(), p = part(h), clock = m ? `${hour12(h)}:${String(m).padStart(2, "0")}` : String(hour12(h));
  const day = lang === "en" ? (dayDiff === 0 ? "today" : dayDiff === 1 ? "tomorrow" : dayDiff < 0 ? "earlier" : `on ${d.getUTCDate()}/${d.getUTCMonth() + 1}`) : lang === "hi" ? (dayDiff === 0 ? "आज" : dayDiff === 1 ? "कल" : dayDiff < 0 ? "पहले" : `${d.getUTCDate()}/${d.getUTCMonth() + 1} को`) : (dayDiff === 0 ? "aaj" : dayDiff === 1 ? "kal" : dayDiff < 0 ? "pehle" : `${d.getUTCDate()}/${d.getUTCMonth() + 1} ko`);
  return lang === "en" ? `${day} at ${clock} ${p.en}` : lang === "hi" ? `${day} ${p.dev} ${clock} बजे` : `${day} ${p.hi} ${clock} baje`;
}
export function timePhrase(at: Date, lang: Lang): string {
  const d = ist(at), h = hour12(d.getUTCHours()), m = d.getUTCMinutes();
  return lang === "en" ? `${h}:${String(m).padStart(2, "0")}` : lang === "hi" ? `${h} बजकर ${m} मिनट` : `${h} baj kar ${m} minute`;
}

const FIELD_SPOKEN: Record<string, { hinglish: string; hi: string; en: string }> = {
  "Unit (UQC)": { hinglish: "unit", hi: "यूनिट", en: "unit" }, "HS code": { hinglish: "HS code", hi: "एच एस कोड", en: "HS code" }, "Quantity": { hinglish: "quantity", hi: "मात्रा", en: "quantity" },
  "Invoice number": { hinglish: "invoice number", hi: "इनवॉइस नंबर", en: "invoice number" }, "Invoice value": { hinglish: "invoice value", hi: "इनवॉइस वैल्यू", en: "invoice value" }, "Unit price": { hinglish: "unit price", hi: "यूनिट प्राइस", en: "unit price" },
  "IEC": { hinglish: "I E C", hi: "आई ई सी", en: "I E C" }, "GSTIN": { hinglish: "GSTIN", hi: "जी एस टी आई एन", en: "GSTIN" }, "Gross weight": { hinglish: "gross weight", hi: "ग्रॉस वेट", en: "gross weight" },
  "Net weight": { hinglish: "net weight", hi: "नेट वेट", en: "net weight" }, "Port of loading": { hinglish: "port of loading", hi: "पोर्ट ऑफ लोडिंग", en: "port of loading" }, "Port of discharge": { hinglish: "port of discharge", hi: "पोर्ट ऑफ डिस्चार्ज", en: "port of discharge" },
};
const fieldSpoken = (field: string, lang: Lang): string => { const base = field.replace(/\s*\((?:items?|item)[^)]*\)\s*$/i, "").trim(); return FIELD_SPOKEN[base]?.[lang] ?? base.toLowerCase(); };
const ORD = { hinglish: ["Pehli", "Doosri", "Teesri", "Chauthi", "Paanchvi"], hi: ["पहली", "दूसरी", "तीसरी", "चौथी", "पाँचवीं"], en: ["First", "Second", "Third", "Fourth", "Fifth"] } as const;

type T = {
  greet: (o: string, place: string | null, inv: string) => string; intro: (cha: string, n: number) => string; mismatch: (f: string, a: string, b: string) => string;
  missing: (scheme: string, risk: string | null) => string; cutoff: (w: string) => string; ask: (n: number, cha: string) => string; confirm: (n: number, cha: string, t: string) => string;
  unclear: string; noInput: string; review: string; used: string; expired: string; sendFailed: string;
};
const TEXT: Record<Lang, T> = {
  hinglish: {
    greet: (o, p, i) => `Namaste ${o} ji, main NiryatIQ bol rahi hoon. ${p ? `${p} wala shipment, ` : ""}invoice ${i}.`,
    intro: (c, n) => `${c} ki checklist mein ${n === 1 ? "ek galti hai" : `${n} galtiyan hain`}.`,
    mismatch: (f, a, b) => `${f} ${a} likha hai, ${b} hona chahiye`,
    missing: (s, r) => `${s} claim ki line missing hai${r ? `, isse ${r} rupaye ka refund risk pe hai` : ""}`,
    cutoff: (w) => `Cut-off ${w} hai.`,
    ask: (n, c) => `Kya main ${n === 1 ? "yeh correction" : `yeh ${n} corrections`} ${c} ko bhej doon? Haan bolein, ya 1 dabayein. Screen pe dekhna ho to 2.`,
    confirm: (n, c, t) => `Ho gaya. ${n === 1 ? "Ek correction" : `${n} corrections`} ${c} ko bhej di hain, aur aapke dashboard pe update ho gaya hai. Approval aapke naam se ${t} pe record hua. Dhanyavaad!`,
    unclear: "Maaf kijiye, samajh nahi aaya. Bhejne ke liye 1 dabayein.", noInput: "Koi baat nahi, maine screen pe reminder chhod diya hai.", review: "Theek hai, abhi kuch nahi bheja. Screen pe dekh lijiye.",
    used: "Yeh approval pehle hi ho chuka hai. Dhanyavaad.", expired: "Is approval ka waqt khatam ho gaya hai. Screen pe se dobara kijiye.", sendFailed: "Approval record ho gaya, lekin email bhejne mein dikkat aayi. Screen pe dekh lijiye.",
  },
  hi: {
    greet: (o, p, i) => `नमस्ते ${o} जी, मैं NiryatIQ बोल रही हूँ। ${p ? `${p} वाला शिपमेंट, ` : ""}इनवॉइस ${i}।`,
    intro: (c, n) => `${c} की चेकलिस्ट में ${n === 1 ? "एक गलती है" : `${n} गलतियाँ हैं`}।`,
    mismatch: (f, a, b) => `${f} ${a} लिखा है, ${b} होना चाहिए`,
    missing: (s, r) => `${s} क्लेम की लाइन नहीं है${r ? `, इससे ${r} रुपये के रिफंड का जोखिम है` : ""}`,
    cutoff: (w) => `कट-ऑफ ${w} है।`,
    ask: (n, c) => `क्या मैं ${n === 1 ? "यह करेक्शन" : `ये ${n} करेक्शन`} ${c} को भेज दूँ? हाँ बोलिए, या 1 दबाइए। स्क्रीन पर देखना हो तो 2।`,
    confirm: (n, c, t) => `हो गया। ${n === 1 ? "एक करेक्शन" : `${n} करेक्शन`} ${c} को भेज दिए हैं, और आपके डैशबोर्ड पर अपडेट हो गया है। अप्रूवल आपके नाम से ${t} पर दर्ज हुआ। धन्यवाद!`,
    unclear: "माफ़ कीजिए, समझ नहीं आया। भेजने के लिए 1 दबाइए।", noInput: "कोई बात नहीं, मैंने स्क्रीन पर रिमाइंडर छोड़ दिया है।", review: "ठीक है, अभी कुछ नहीं भेजा। स्क्रीन पर देख लीजिए।",
    used: "यह अप्रूवल पहले ही हो चुका है। धन्यवाद।", expired: "इस अप्रूवल का समय खत्म हो गया है। स्क्रीन से दोबारा कीजिए।", sendFailed: "अप्रूवल दर्ज हो गया, लेकिन ईमेल भेजने में दिक्कत आई। स्क्रीन पर देख लीजिए।",
  },
  en: {
    greet: (o, p, i) => `Hello ${o}, this is NiryatIQ. ${p ? `The ${p} shipment, ` : ""}invoice ${i}.`,
    intro: (c, n) => `${c}'s checklist has ${n === 1 ? "one mistake" : `${n} mistakes`}.`,
    mismatch: (f, a, b) => `the ${f} says ${a} but it should be ${b}`,
    missing: (s, r) => `there is no ${s} claim line${r ? `, which puts ${r} rupees of refund at risk` : ""}`,
    cutoff: (w) => `The cut-off is ${w}.`,
    ask: (n, c) => `Shall I send ${n === 1 ? "this correction" : `these ${n} corrections`} to ${c}? Say yes, or press 1. To look on screen, press 2.`,
    confirm: (n, c, t) => `Done. ${n === 1 ? "One correction has" : `${n} corrections have`} gone to ${c} and your dashboard is updated. The approval was recorded in your name at ${t}. Thank you!`,
    unclear: "Sorry, I did not catch that. Press 1 to send.", noInput: "No problem, I left a reminder on the screen.", review: "All right, nothing was sent. Please look on the screen.",
    used: "That approval was already given. Thank you.", expired: "That approval has timed out. Please do it again from the screen.", sendFailed: "The approval was recorded, but the email could not be sent. Please look on the screen.",
  },
};

export function buildScript(i: ScriptInput): Script {
  const t = TEXT[i.lang], n = i.corrections.length;
  const en = TEXT.en;
  const risk = i.atRiskInr ? rupees(i.atRiskInr) : null;
  const item = (c: Correction, lang: Lang): string => {
    const tt = TEXT[lang];
    if (c.chaValue === "missing") return tt.missing(c.field.replace(/ claim line$/i, ""), risk);
    return tt.mismatch(fieldSpoken(c.field, lang), spell(c.chaValue), spell(c.correctValue));
  };
  const lines: Line[] = [{ say: t.greet(i.ownerName, i.placeName ?? null, i.invoiceNo), caption: en.greet(i.ownerName, i.placeName ?? null, i.invoiceNo) }, { say: t.intro(i.chaName, n), caption: en.intro(i.chaName, n) }];
  i.corrections.slice(0, 4).forEach((c, k) => {
    const ord = ORD[i.lang][k] ?? ORD[i.lang][ORD[i.lang].length - 1], ordEn = ORD.en[k] ?? "Next";
    lines.push({ say: `${ord}: ${item(c, i.lang)}.`, caption: `${ordEn}: ${item(c, "en")}.` });
  });
  if (n > 4) lines.push({ say: i.lang === "en" ? `And ${n - 4} more on the screen.` : i.lang === "hi" ? `और ${n - 4} स्क्रीन पर हैं।` : `Aur ${n - 4} screen pe hain.`, caption: `And ${n - 4} more on the screen.` });
  if (i.cutoff) lines.push({ say: t.cutoff(whenPhrase(i.cutoff, i.now, i.lang)), caption: en.cutoff(whenPhrase(i.cutoff, i.now, "en")) });
  const ask = { say: t.ask(n, i.chaName), caption: en.ask(n, i.chaName) };
  return {
    sayLanguage: i.lang === "en" ? "en-IN" : "hi-IN", prompt: lines, ask,
    unclear: { say: t.unclear, caption: en.unclear }, noInput: { say: t.noInput, caption: en.noInput }, review: { say: t.review, caption: en.review }, used: { say: t.used, caption: en.used },
    expired: { say: t.expired, caption: en.expired }, sendFailed: { say: t.sendFailed, caption: en.sendFailed },
    confirm: (at) => ({ say: t.confirm(n, i.chaName, timePhrase(at, i.lang)), caption: en.confirm(n, i.chaName, timePhrase(at, "en")) }),
  };
}
