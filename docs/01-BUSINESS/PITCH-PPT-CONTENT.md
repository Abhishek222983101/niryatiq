# NiryatIQ — PPT Content & Design Brief
**For the deck team.** Each slide below has: the template heading, the **RIGHT side** (words that go on the slide), the **LEFT side** (the infographic + a ready-to-paste Gemini prompt), speaker notes, and the sources to put in the footer.

Structure follows the idea-submission template you shared (`~/Downloads/Quasar_5.0_Idea_Submission_Template.pdf`): **Slide 0 (Team info) + exactly 5 slides**, with the **1–2 min pitch video link on Slide 5**. If LogiTHON's own template differs, keep the content and move it into their headings. An optional Appendix at the end has extra slides in case more slides are allowed.

> ⚠️ **Read before building**
> 1. The template says *"AI-generated or automatically generated PPT content is strictly prohibited"* and *"Ensure all information… genuine. Provide references."* Treat this doc as **notes**: rewrite every line in your own words, keep the facts and the links, and make the visuals yourselves (Gemini images are a starting point, then edit them).
> 2. File name format from the template: `teamname_problemstatementnumber_projectname` → e.g. `TeamName_PS2_NiryatIQ.pptx`.
> 3. Keep the template's basic layout (team-name strip top-left, footer bar). Our left/right split sits inside the content area.

---

## 0. Global design system (use on every slide)

| Token | Value | Use |
|---|---|---|
| Primary | Deep navy `#0B1F3A` | Backgrounds of the content panel / headings |
| Accent 1 | Saffron `#FF9933` | ONE highlight per slide (the key number) |
| Accent 2 | Teal `#14B8A6` | "Good / compliant / ₹ gained" |
| Alert | Red `#E11D48` | Risk flags only |
| Neutral | `#F1F5F9` bg, `#334155` text | Body |
| Headline font | Poppins SemiBold / Montserrat SemiBold | 28–32 pt |
| Body font | Inter / Source Sans | 14–16 pt, max 6 bullets, max 12 words a bullet |
| Grid | 16:9; **left 55% infographic, right 45% text**; 0.5" margins | All slides |

**Layout of every content slide:**
```
┌──────────────────────────────────────────────────────────────┐
│ [Team name strip]                     SLIDE TITLE (template)  │
├───────────────────────────────┬──────────────────────────────┤
│                               │  Headline (one sentence)      │
│     LEFT: INFOGRAPHIC         │  • bullet                     │
│     (Gemini image + your      │  • bullet                     │
│      own text labels on top)  │  • bullet                     │
│                               │  ★ Key number in saffron      │
├───────────────────────────────┴──────────────────────────────┤
│ Sources: short refs                              [footer bar] │
└──────────────────────────────────────────────────────────────┘
```

**Gemini prompting rules (important):**
- Image models garble text. Ask for **icons, shapes, arrows and empty label boxes**, then type the real labels in PowerPoint/Canva yourselves.
- Paste this **style prefix** before every slide prompt so all images match:

> **STYLE PREFIX:** *"Flat vector infographic, clean corporate tech style, 16:9 aspect ratio cropped to a 4:3 panel, deep navy (#0B1F3A) background, saffron (#FF9933) and teal (#14B8A6) accents, white thin-line icons, soft glow on key elements, generous whitespace, no photorealism, no gradients on text, minimal or no text — leave blank rounded label boxes where text will go, high resolution."*

---

## SLIDE 0 — Team Information (template page)

| Field | Fill with |
|---|---|
| Team Name | _<your team name>_ |
| Project Title | **NiryatIQ — AI Copilot for Export Compliance & Incentives** |
| PS ID | **PS #2** |
| PS Domain | **AI-Powered Export Documentation & Intelligence** |
| Country Name | India |
| Team Members | Leader + 3 members (names as on student IDs) |

Tagline under the title (optional): *"Ship right. Claim everything. In your language."*

---

## SLIDE 1 — Proposed Solution
_Template asks: analysis and understanding of the PS · how the idea works · key features and unique aspects._

### RIGHT side (slide text)
**Headline:** Exporters lose time, shipments and money because the rules are scattered, change every few months, and are written in legal English.

**The problem (3 bullets)**
- India exported **US$ 824.9 bn** in FY25; MSMEs ship **~48.5%** of merchandise exports — yet only **~1% of MSMEs export at all**.
- Rules move fast: EU CBAM payments from **1 Jan 2026**, RoDTEP rates capped at **50%** (Feb 2026), India–UK CETA live **15 Jul 2026**.
- One wrong HS code → wrong documents, wrong duty, missed incentive, held shipment.

**Our solution — NiryatIQ**
"Tell us what you ship and where" → in under 60 seconds you get an **Export Readiness Pack**:
- ✅ **Documents checklist** — mandatory, conditional and destination-side, each with "why"
- ⚠️ **Compliance flags** — export policy, licences, CBAM, SCOMET, food-safety limits
- ₹ **Incentives** — RoDTEP / RoSCTL / Drawback / FTA duty savings / Export Promotion Mission, with the amount
- 📄 **Document checker** — upload invoice and packing list; we catch mismatches before customs does

**What makes it different:** *LLMs for language, rules for law* — every answer is cited to a DGFT/CBIC source; works in 5 Indian languages with voice.

### LEFT side (infographic)
**Concept:** "Before vs After" split. Left half: a confused exporter buried in PDFs, portals and question marks. Right half: the same exporter holding one clean "Readiness Pack" card with a ticked checklist, a ₹ badge and a shield.

**Gemini prompt:**
> STYLE PREFIX + *"A split-screen infographic. Left half titled area (leave blank label box) shows a small business owner icon surrounded by a chaotic cloud of documents, government portal windows, red question marks and tangled arrows. Right half shows the same person calm, holding a single glowing card with a checklist of ticks, a rupee coin badge and a shield icon. A bold arrow from left to right passing through a small AI brain icon in the centre. Leave three blank rounded label boxes under the right card."*

Labels to type yourselves: "Before: 15+ portals & PDFs" · "NiryatIQ" · "After: one Readiness Pack" · "Docs ✓ · Compliance ✓ · ₹ Incentives".

### Speaker notes (≈40 s)
"Half of India's goods exports come from MSMEs, but almost none of them export. The reason isn't demand — it's that nobody can tell them, for *their* product and *their* market, which documents they need, which rules apply and which money they're owed. And those rules changed four times this year alone. NiryatIQ answers all three in one minute, in their language, with the source for every line."

### Footer sources
commerce.gov.in (FY25 exports) · KNN India (MSME share) · Forvis Mazars (1% MSMEs) · EY (RoDTEP cap) · ODI (UK CETA) · Down To Earth (CBAM)

---

## SLIDE 2 — Technical Approach
_Template asks: technologies, tools, frameworks, hardware · system architecture and methodology · flowcharts/diagrams._

### RIGHT side (slide text)
**Headline:** A multi-agent AI system where the AI understands the exporter and a rules engine decides what the law requires.

**How it works (methodology)**
1. **Understand** — text/voice/photo in any of 5 languages → product attributes
2. **Classify** — fine-tuned embedding model + LLM applies HS interpretation rules → 8-digit ITC(HS) code with confidence (asks a question if unsure)
3. **Reason** — versioned rules engine over a compliance knowledge graph → documents, licences, risks
4. **Calculate** — incentive engine → ₹ per scheme, conflicts resolved
5. **Verify** — every claim must map to a cited source; every number must come from a tool

**Tech stack**
- **Frontend:** Next.js 15, TypeScript, Tailwind, shadcn/ui (PWA, works on low-end phones)
- **AI backend:** Python FastAPI, LangGraph agents, Claude Sonnet/Haiku + open-model fallback
- **Retrieval:** hybrid RAG — BM25 + bge-m3 vectors + reranker on PostgreSQL/pgvector
- **Documents:** PaddleOCR + vision-LLM extraction, WeasyPrint PDF drafts
- **Ops:** Redis, Langfuse tracing, GitHub Actions eval gate · **Hardware:** none special — cloud CPU; GPU only for model fine-tuning

### LEFT side (infographic) — the architecture diagram
**Build this one by hand** (judges zoom into architecture diagrams; generated text will look fake). Use the layered diagram from `03-SYSTEM/VISION-ARCHITECTURE.md §6.1` simplified to 5 layers:

```
 [ Web · Voice · WhatsApp ]                       ← Experience
            │
 [ API Gateway: auth · streaming ]                ← Gateway
            │
 [ Orchestrator Agent ] ──► HS Agent · Compliance Agent · Incentive Agent · Document Agent
            │                         │
 [ Verifier: cite-or-abstain ] ◄──────┘           ← Intelligence
            │
 [ Postgres + pgvector · Knowledge Graph · Redis ] ← Data
            ▲
 [ Regulatory Radar: DGFT · CBIC · FTA crawlers ]  ← Ingestion
```
Draw in PowerPoint SmartArt / draw.io / Excalidraw → export PNG. Colour: agents in teal, verifier in saffron, data in navy.

**Optional Gemini background for the diagram panel:**
> STYLE PREFIX + *"An isometric layered architecture illustration with five stacked translucent platforms, glowing connection lines between them, small server, database cylinder, chat bubble and AI chip icons on the layers, no text, leave each platform's front edge empty for labels."*

### Speaker notes (≈40 s)
"Our core design rule is: LLMs for language, rules for law. The AI does what it's good at — understanding a Tamil voice note or a messy invoice. But whether you need a phytosanitary certificate is decided by a versioned rules engine, and every number comes from the official rate table. A verifier agent rejects any sentence that doesn't have a source. That's how we stop hallucinations in a domain where a wrong answer costs money."

### Footer sources
LangGraph docs · BGE-M3 (BAAI) · PaddleOCR · DGFT ITC(HS) schedule

---

## SLIDE 3 — Feasibility & Viability
_Template asks: technical, economic, operational feasibility · challenges, risks, limitations · resources and strategies._

### RIGHT side (slide text)
**Headline:** Buildable in 24 hours as an MVP, cheap to run, and grounded in public government data.

**Technical** — all data is public (DGFT, CBIC, FTA texts); all models are available today (open embeddings + API LLMs); MVP covers 2 trade corridors end to end.
**Economic** — target **< ₹2 AI cost per Readiness Pack** via small-model routing and caching; open-source stack, no licence fees.
**Operational** — rules update as data, not code; human review before any rule change goes live.

**Risks → how we handle them**
| Risk | Our fix |
|---|---|
| AI invents a rate or document | Numbers only from tools; verifier; cite-or-abstain |
| Schemes change every 3–6 months | Regulatory Radar + expiry date on every scheme |
| Wrong HS code | Show top-3 + confidence; ask a clarifying question |
| Messy government PDFs | Table-aware parsing + human review |
| Data privacy | DPDP Act 2023 aligned, data in India, encrypted |

**Limitation (be honest):** advisory tool — final filing on ICEGATE/DGFT stays with the exporter or broker.

### LEFT side (infographic)
**Concept:** Three pillars (Technical · Economic · Operational) holding up a roof labelled "Feasible", plus a small "risk radar" gauge at the bottom showing risks moved from red to green.

**Gemini prompt:**
> STYLE PREFIX + *"Three classical pillars standing on a solid base, supporting a flat roof. Each pillar has a single icon on it: a gear with circuit lines, a rupee coin with a downward cost arrow, a team/workflow icon. Below the base, a semicircular gauge meter with a needle in the green zone. Leave blank label boxes on the roof, on each pillar and under the gauge."*

Labels: roof "Feasible in 24 h" · pillars "Technical / Economic / Operational" · gauge "Risks mitigated".

### Speaker notes (≈35 s)
"Is this buildable? Yes — every data source is public government data and every model exists today. Is it affordable? We route easy steps to small models and cache rate lookups, so a full pack costs under two rupees in AI. And we're honest about the limit: we advise, the broker files."

---

## SLIDE 4 — Impact & Benefits
_Template asks: impact on target audience · social, economic, environmental benefits · scalability and outcomes._

### RIGHT side (slide text)
**Headline:** From days of confusion to a one-minute answer — for the half of India's exporters who are small businesses.

**For exporters (economic)**
- Know requirements in **< 1 minute** instead of days of consultant calls
- Surface **every** applicable incentive with a ₹ figure — money many never claim today
- Catch document mismatches **before** customs does → fewer held shipments

**Social**
- **5 Indian languages + voice** → first-generation exporters from Tier-2/3 towns can participate
- Supports the government's push: Export Promotion Mission (₹25,060 cr), Districts as Export Hubs

**Environmental**
- **CBAM readiness**: flags carbon-reporting needs for steel/aluminium to the EU and guides emissions data collection — helps exporters stay in the market and nudges cleaner production
- Paperless pack → fewer printed sets and courier runs

**Scale**
- Same engine extends to any HS code and any trade agreement; API plugs into forwarder software (e.g. Softlink Logi-Sys), banks and export councils

### LEFT side (infographic)
**Concept:** A map of India with glowing dots on export clusters (Tiruppur, Surat, Ludhiana, Moradabad, Pune, Kochi), lines going out to world markets (UK, EU, UAE, US, Australia), with three impact badges: Economic ₹, Social 👥, Environment 🌿.

**Gemini prompt:**
> STYLE PREFIX + *"A stylised map of India on the left side with glowing teal dots on six industrial cluster locations, thin curved saffron trade lines flying out to a minimal world map outline on the right. Three circular badges at the bottom with icons: a rupee coin, a group of people, a green leaf. No text, leave blank label boxes beside each badge."*

### Speaker notes (≈35 s)
"The impact is simple: a garment maker in Tiruppur gets the same quality of advice as a large exporter with a compliance team — in Tamil, on his phone. That's economic, because he claims his incentives and avoids held cargo; social, because language stops being a barrier; and environmental, because CBAM-readiness helps exporters measure and cut emissions to keep EU buyers."

### Footer sources
Business Today (EPM) · Down To Earth (CBAM & MSMEs)

---

## SLIDE 5 — Business Model & Market Analysis (+ Pitch Video link)
_Template asks: value proposition, target customers, revenue streams, cost structure · competitors comparison · USPs · 1–2 min video link on THIS slide._

### RIGHT side (slide text)
**Value proposition:** "Ship right. Claim everything. In your language."

**Customers:** MSME exporters · customs brokers & freight forwarders · export councils / district hubs · logistics ERPs (API)

**Revenue**
- Freemium: 3 packs/month free → **Pro ₹999–2,499/month**
- Broker/forwarder seats + per-pack fee · white-label
- API licence for ERPs, banks and councils

**Costs:** LLM usage (routed + cached), cloud hosting, rule curation team, sales via export councils

**Competition**
| | Govt portals (DGFT/ICEGATE/Trade Connect) | Consultants / CHAs | Generic AI chatbots | **NiryatIQ** |
|---|---|---|---|---|
| Shipment-specific answer | ✗ | ✓ | ~ | **✓** |
| Cited to official source | ✓ | ~ | ✗ | **✓** |
| ₹ incentive calculation | ✗ | ✓ | ✗ | **✓** |
| Document cross-check | ✗ | ✓ (manual) | ✗ | **✓ (instant)** |
| Indian languages + voice | ~ | ~ | ~ | **✓** |
| Always on, low cost | ✓ | ✗ | ✓ | **✓** |

**USPs:** cite-or-abstain trust layer · rules engine + AI (not a chatbot) · ₹ money-on-the-table calculator · forwarder-ready handoff

**🎥 Pitch video:** _<paste shareable link — set to "Anyone with the link can view">_

### LEFT side (infographic)
**Concept:** A business-model canvas-lite: centre circle "NiryatIQ", four customer segments around it with arrows in (₹) and arrows out (value), plus a small QR code area for the video.

**Gemini prompt:**
> STYLE PREFIX + *"A central glowing circle with an AI chip icon, surrounded by four smaller circles each with an icon: a small factory, a customs officer with a clipboard, a government building, a laptop with plug/API symbol. Saffron arrows point inward with rupee symbols, teal arrows point outward with check marks. In the bottom-right corner leave an empty square frame for a QR code. No text, leave blank label boxes under each circle."*

Add a QR code (any free QR generator) pointing to the video link inside the empty square.

### Speaker notes (≈30 s)
"We make money where the pain is: freemium for small exporters, seats for brokers, and an API for logistics platforms like Logi-Sys, which already executes shipments — we tell them what the shipment needs before it's booked. Our edge over portals, consultants and chatbots is that we're the only one that's specific, cited, calculates the money, and speaks the exporter's language."

---

## Appendix — optional slides (only if LogiTHON allows more than 5)
| # | Title | Content source |
|---|---|---|
| A1 | Demo walkthrough (3 screenshots) | `01-BUSINESS/HACKATHON-PLAN.md` → demo script |
| A2 | AI/ML deep-dive: HS classifier pipeline + eval targets | `03-SYSTEM/VISION-ARCHITECTURE.md §8.3, §8.6` |
| A3 | Data sources & Regulatory Radar | `§9.1, §9.2` |
| A4 | Roadmap (MVP → pilot → scale → platform) | `§18` |
| A5 | Team & roles | `01-BUSINESS/HACKATHON-PLAN.md` |

## Final checklist before submitting
- [ ] Every slide's text rewritten in our own words
- [ ] Every number has a source in the footer
- [ ] Architecture diagram made by us (not AI-generated)
- [ ] Video 1–2 min, link set to public view, link + QR on Slide 5
- [ ] File named `TeamName_PS2_NiryatIQ`
- [ ] Exactly Slide 0 + 5 slides (if using this template)
- [ ] Fonts ≥ 14 pt, no paragraph longer than 2 lines
