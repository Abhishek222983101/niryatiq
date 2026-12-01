import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const S = (who, slide, text, cue) => `<section><div class="tag"><b>${who}</b><span>${slide}</span></div>${cue ? `<p class="cue">${cue}</p>` : ""}<p class="say">${text}</p></section>`;
const html = `<!doctype html><meta charset=utf-8><style>
@page{size:110mm 196mm;margin:9mm 8mm}
*{box-sizing:border-box}body{font:15pt/1.55 "Segoe UI",system-ui,sans-serif;color:#111;margin:0}
h1{font:700 25pt/1.1 Georgia,serif;margin:0 0 3mm}h2{font:700 17pt/1.2 Georgia,serif;margin:0 0 3mm}
.sub{color:#555;font-size:12pt;margin:0 0 5mm}
section{break-inside:avoid;margin:0 0 6mm;padding:0 0 5mm;border-bottom:1px solid #ddd}
.tag{display:flex;justify-content:space-between;font-size:10.5pt;letter-spacing:.04em;text-transform:uppercase;color:#2563eb;margin-bottom:2mm}
.tag span{color:#777}.say{font-size:17pt;line-height:1.6;margin:0}.cue{font-size:11.5pt;color:#9a5b00;background:#fff4de;padding:2mm 3mm;margin:0 0 2.5mm;border-left:3px solid #e8a21a}
.pg{break-before:page}table{border-collapse:collapse;width:100%;font-size:12pt}td{padding:2mm 1.5mm;border-bottom:1px solid #e3e3e3;vertical-align:top}td:first-child{white-space:nowrap;color:#2563eb;font-weight:600;width:16mm}
ul{padding-left:5mm;font-size:13pt}li{margin-bottom:2mm}.box{background:#f2f6ff;padding:3mm 4mm;margin:0 0 5mm;font-size:12.5pt}
</style>
<h1>NiryatIQ pitch video</h1><p class="sub">Team Paradigm · LogiTHON 3.0 · PS #2<br>Target 2:50 · hard cap 3:00 · read it, don't memorise it</p>
<div class="box"><b>A</b> Abhishek &nbsp; <b>V</b> Vallari &nbsp; <b>M</b> Mahesh (demo) &nbsp; <b>N</b> Anurag<br>Orange boxes = what to click or show. Don't read them aloud.</div>
${S("A","Slide 1","Hi, we're Team Paradigm, and this is NiryatIQ, an AI copilot for export compliance and incentives, built for problem statement 2.")}
${S("V","Slide 2","India exported a record 825 billion dollars last year, and nearly half came from small businesses, yet only about one percent of them export at all. The rules sit across portals, they keep changing, and chatbots just invent rates, so first-time exporters stay stuck.")}
${S("A","Slides 3 + 4","Here's how it works. Ramesh types or speaks his product in English or Hindi, and a small model translates it into plain English. Then BM25 search pulls the top fifteen candidate HS codes, and gpt-oss-120b picks one using the customs interpretation rules, but only from that list. If confidence is under point eight, it asks one question from a reviewed list instead of guessing. After that, a json-logic rules engine with twenty rules decides the documents, the flags and the policy. Incentives are simply rate times value, with caps, and conflicts like RoDTEP versus RoSCTL are resolved. Finally a verifier drops any line without a source, and any number it can't trace. Prompt Guard and rate limits protect the input.","Show slide 3, switch to slide 4 halfway through")}
${S("A","Slide 5","It's all Next.js and TypeScript on Vercel, with zod checking every model output.")}
${S("M","Live demo 1","Let's see it live. Ramesh speaks his product in Hindi, picks the UK, and enters his value and quantity. It confirms it understood cotton knitted T-shirts, and suggests 6109.10.00 with reasons and a confidence bar.","Switch to browser · Home → Check a shipment → type the Hindi line → UK, Sea, 1200000, 5000 → Find my tariff code")}
${S("M","Live demo 2","Now the pack builds up, with the documents, the compliance flags, the incentives in rupees, about ninety-eight thousand in total, and UK duty falling from twelve percent to zero, with a score for how much the trade deal helps. Every line has a source I can click.","Build my readiness pack → scroll docs, then incentives → click a source chip (GST LUT)")}
${S("M","Live demo 3","It reads the summary aloud in Hindi, and for Priya's steel bolts to Germany it flags the carbon tax and the rule changes.","Click हिन्दी → Read aloud → back to English → scroll to rule changes → open /ship/demo-priya")}
${S("M","Live demo 4","Her invoice against her packing list shows three mistakes: the HS code, the quantity and the weights.","Document check → upload invoice-faulty.pdf + packing-faulty.pdf (or tap 'Use demo files with mistakes')")}
${S("M","Live demo 5","And if I ask the GDP of Brazil, it says it's not found in our sources.","Ask the rules → tap one suggested question → pick 'No shipment' → type the Brazil question → Send")}
${S("N","Slide 6","We measured it. Twenty-five out of twenty-five products were classified correctly, the rupee figures match to within one rupee, forty-two unit and sixty-four browser tests pass, and there are no accessibility violations. Next we'll test five hundred products and aim for under eight seconds and two rupees per pack. The honest scope today is eighteen tariff lines and two corridors.","Back to the deck")}
${S("V","Slides 8 + 9","Portals, brokers and chatbots each solve one part. We're the only one that's cited, rupee-aware and in Hindi, and we fit before the booking, in tools like Logi-Sys. It starts free, then Pro and broker seats.")}
${S("A","Slide 10","Next come the full tariff, a database and rule crawlers. We're Team Paradigm, thanks for watching.")}
<div class="pg"></div><h2>Before you hit record</h2>
<ul><li>Browser 1920×1080, zoom 100%, light mode, only two tabs: the deck and <b>niryatiq-six.vercel.app</b></li>
<li>Open the live site once first, so it's warm</li>
<li>Have <b>invoice-faulty.pdf</b> and <b>packing-faulty.pdf</b> ready (public/demo folder)</li>
<li>Record your mic <b>and</b> desktop audio, or Hindi read-aloud won't be heard</li>
<li>Over 3:00? Cut the pricing sentence and the "Next we'll test…" line first</li>
<li>Upload to YouTube (Unlisted) or Drive (anyone with link), test in incognito</li>
<li>Email the PPT + link to <b>logithon@softlinkglobal.com</b></li></ul>
<h2 style="margin-top:6mm">Demo timing guide</h2>
<table><tr><td>0:00</td><td>Slides 1–2</td></tr><tr><td>0:25</td><td>Slides 3–5 (method)</td></tr><tr><td>1:10</td><td>Live: Hindi → HS code</td></tr><tr><td>1:25</td><td>Live: pack, ₹, source</td></tr><tr><td>1:50</td><td>Live: Hindi, Priya</td></tr><tr><td>2:05</td><td>Live: 3 mistakes, Brazil</td></tr><tr><td>2:25</td><td>Slide 6, 8–9, 10</td></tr><tr><td>2:50</td><td>End</td></tr></table>`;
writeFileSync("/tmp/script.html", html);
const b = await chromium.launch(); const p = await b.newPage();
await p.goto("file:///tmp/script.html");
await p.pdf({ path: process.env.HOME + "/Downloads/NiryatIQ_Video_Script.pdf", preferCSSPageSize: true, printBackground: true });
await b.close();
