---
doc: round-2-decisions
status: PROPOSED (12 Dec 2026, evening). Answers the owner's 9 questions; supersedes the parts of 10-SOLUTION-CONCEPT.md named below
reads-with: 11-XPORTPRO-GUIDE.md (teammate's guide, corrected; adopted as our stage spine), 10-SOLUTION-CONCEPT.md (thesis, tech table)
---

# Round-2 answers and decisions

Each section gives the owner's question, the short answer, the evidence and what we build.

---

## 1. "Is that why they set this PS? Because AI Workbench exists and they want what's missing?"

**Short answer: yes, mostly.** One addition: they also want proof that the assistant *understands*, not just that it extracts.

**Evidence** (all checked today):

| What | Says | Source |
|---|---|---|
| Softlink's AI is on the **forwarder/CHA side** | AI Workbench (2 Dec 2026) builds **customs jobs** inside **Logi-Sys**. BoxyAI is "the proprietary AI layer that lives inside **Logi-Sys**". LogiLENS reads B/L, AWB, invoices for **forwarders** | ITLN 3 Dec 2026; theboxy.ai; logi-sys.com |
| **Xport-Pro (exporter side) has no AI today** | Its feature list is masters, document generation, licences, registers, MIS. No reading, no checking | xport-pro.info/key-features |
| The PS itself asks for that assistant *inside XportPRO* | read, understand, compare, correct, generate, repository | 09-PS-LINE-BY-LINE |
| The CEO's thesis (24 Sep 2026) | "Reading emails, PDFs and extracting data will soon be standard … **document intelligence vs domain intelligence** … Understanding whether information is missing, whether classifications conflict with past declarations … **where AI should observe, recommend, prepare and act** … users should know what information was used, who approved, what changed, why an exception was raised" | The Loadstar, Amit Maheshwari |

**Read on the judges:**
- They will not be impressed by "we extract fields". The CEO calls that commodity AI.
- They will be impressed by:
  - **domain intelligence**: which document is the authority; RoSCTL vs RoDTEP; SB005; LEO date rules;
  - **operational intelligence**: "what needs attention now": cut-off radar, ₹ at risk;
  - **controlled authority**: approve before filing, with an audit trail.
- Whether they will literally merge our code is unknown. Hackathons like this scout ideas and talent. Build as if their engineers will read our API contract (§6).

---

## 2. "Keep the Tiruppur T-shirt scenario, or make it generic?"

**Decision: keep one hero shipment (Ramesh, Tiruppur → UK, sea FCL), aligned to the guide.**
- Prove that it is generic by also showing **two pre-loaded shipments** in the register and a **seeded history**.
- Never build a feature that only works for T-shirts.

**Why a scenario beats "generic":**
- Judges remember stories. A 4–5 minute demo needs one thread.
- Our teammate's guide also uses a concrete case (Germany / 200 units / HS 8471.41), and we reuse it as shipment B.

**Why the risk of looking like we misread the PS is low:**
- India's #1 MSME export cluster story is textiles. Tiruppur knitwear is the textbook case.
- Sea FCL is the default mode.
- Every step maps to a guide stage, not to a special case.

**How we remove that risk completely:**

| Risk | Fix |
|---|---|
| "Only works for garments" | Register shows 3 live shipments: **(A) Ramesh T-shirts → UK, sea, LC** (hero); **(B) the teammate-guide example: 200 units HS 8471.41 → Germany** (Stage 06 claim card, rates from the official schedule or `verified:false`); **(C) an engineering part → Japan, air, T/T** |
| "Stage 07 is fake" | ~40 seeded past shipments across countries/products, so **"What did we ship to Japan last year?"** returns a real table |
| "RoDTEP is missing in the hero" | T-shirts (ch. 61) correctly get **RoSCTL**. Shipment B shows **RoDTEP + drawback** exactly like A3. Both schemes are seen |
| Merchant-exporter complexity | Keep Ramesh as a merchant exporter (the PS names "supplier documents"). But the 0.1%/90-day rule is a **radar warning**, not a main beat |

**Planted errors in the hero.** The guide's four words, then two domain extras:
1. **Quantity:** PO/LC 5,000 pcs vs packing list 4,800.
2. **Weight:** PL gross 1,840 kg vs invoice 1,480 kg (transposed digits).
3. **HS code:** invoice 6109.10 vs PL 6109.90.
4. **Price:** CI unit price $3.20 vs PO $3.40 (total ≠ qty × price).
5. *Domain:* invoice no. **EXP/118** (CI) vs **118** (GST invoice) → IGST refund error **SB005**.
6. *Domain:* RoSCTL declaration missing on the CHA's checklist (caught at the back-check).

Numbers above are **demo fixtures** we design, not real data.

---

## 3. The mentors' UPI analogy → the design rule for every screen

**What they meant** (checked):
- **UPI/IMPS** show the bank-registered name before you pay. NPCI OC-101A (Apr 2025) made apps show **only** the CBS name, never a user-typed one.
- RBI extended the same to **RTGS/NEFT** by **1 Apr 2025** (RBI/2024-25/99).
- The UK's **Confirmation of Payee** returns **Match / Close match (shows the real name) / No match / Unavailable**. Since 2020 it has cut "wrong account" misdirected payments by **59%** (Pay.UK, Aug 2025).

**Design rule (applies everywhere): "Confirm before you commit."**
- Before any outgoing action, show **who it goes to, what exactly will happen, the money involved, and the proof**, in one glance, with one primary button.

| Payment world | NiryatIQ |
|---|---|
| Name fetched from the bank, not typed | Value fetched **from the source document**, with an evidence box on the exact spot |
| Match | ✅ All documents agree; authority source named |
| Close match: "did you mean *Marks & Spencer PLC*?" | 🟡 Near-agreement (e.g. "M&S plc" on LC vs "Marks and Spencer PLC" on PO; 1,840 vs 1,480). Shows the authoritative value and a one-tap fix |
| No match | 🔴 Real conflict, ₹ at risk, who must decide |
| Unavailable | ⚪ Couldn't read / document missing; asks for it |
| Payee + amount + PIN screen | **Handoff sheet**: To (CHA name + Exchange ID) · What (pack contents) · Key facts (all ✅) · ₹ claims protected · **Approve** |

This also answers the PS words "transparent" and "reliable" and the CEO's "users should know what information was used".

---

## 4. "Do we have to copy all of AI Workbench's features?"

**No. Copy the 3 basics an exporter also needs, skip the CHA workflow, and win on what only the exporter side can do.**

| Capability | AI Workbench (CHA side, after handoff) | NiryatIQ (exporter side, before handoff) | Do it? |
|---|---|---|---|
| Split a combined PDF into documents | ✅ | ✅ suppliers and buyers send merged PDFs too | **Yes** (cheap) |
| Suggest document codes | ✅ e-Sanchit codes | ✅ tag each doc with its type + e-Sanchit code in the handoff, so the CHA's tool has nothing to guess | **Yes** (bridge) |
| Extract fields for the customs checklist | ✅ from CI/PL/BL | ✅ but we **generate** checklist-ready data from the verified record | **Yes**, different purpose |
| Missing mandatory fields + discrepancies | ✅ across what the CHA received | ✅ across **source** documents the CHA never sees: PO, buyer email, LC, supplier invoice, GST invoice | **Yes**, deeper |
| Learns from corrections | claimed | ✅ corrections saved to Organisation/Product masters (aliases, usual HS, usual weights) | **Yes**, visible |
| PO/email → order auto-fill (Stage 02) | ❌ | ✅ | **Only us** |
| LC wording / UCP 600 checks | ❌ | ✅ | **Only us** |
| GST invoice ↔ SB match (SB005), LUT endorsement | ❌ | ✅ | **Only us** |
| Scheme recommendation + SB declarations + register (Stage 06) | ❌ | ✅ | **Only us** |
| Generate the full document set from one verified record | ❌ | ✅ | **Only us** |
| Back-check the CHA's checklist against the exporter's truth | ❌ | ✅ | **Only us** (closes the loop *with* their product) |
| Plain-English repository Q&A (Stage 07) | ❌ (BoxyAI does this for forwarders) | ✅ for exporters | **Only us** |
| Build the customs job / file on ICEGATE | ✅ (Live IMPEX) | ❌ never; the CHA files | **No** (the guide says so) |

**Pitch line:** "AI Workbench catches errors when they reach the customs agent. We stop them before they leave the exporter, so AI Workbench has nothing to catch."

---

## 5. "When I approve on the call, does everything auto-approve and go live?"

**No. The call approves one specific, pre-computed action, then the dashboard updates live.** This is deliberate:
- our rule (also in the teammate's guide): *"prepares and proposes; you approve before anything is filed"*. The PS says "suggest corrections", not "apply";
- the CEO says authority must be bounded.

**What exactly happens:**
1. The CHA's checklist comes back (email). The Examiner diffs it against the verified record and finds 2 re-keying errors (UQC KGS vs PCS; RoSCTL declaration missing).
2. The **Dispatcher** decides this needs the owner now: the SI cut-off is in 14 h and nobody has opened the app in 2 h. Escalation: in-app → email → **call**.
3. **The call reads the confirmation sheet aloud** (the UPI pattern): *"Shipment R-X-118 to London. Kumar Clearing's checklist differs from your verified record in 2 places: unit should be pieces, not kilograms; the RoSCTL claim line is missing. Press 1 to send these corrections to Kumar Clearing. Press 2 to review on screen."*
4. **Press 1** → Twilio posts the digit → the server checks the call belongs to this pending action and has not expired → executes **only** "send correction note to CHA" → writes an audit event: *"Approved by owner via phone, 14:32, digit 1, action #a91"*.
5. The **dashboard turns green live** (SSE): the finding resolves, the timeline shows the phone approval, and the sent correction email appears in the CHA demo inbox.
6. **Not** done by the call: filing (the CHA does), changing any fact (facts change only through the resolver), approving other findings.

Optional (only if time allows): "enter your 4-digit approval PIN", mirroring UPI. It adds about 6 s on stage.

**Safety:** dial only the owner's own number from a server-side env value; daily cap; dry-run flag (same as Bunker/Voight). It runs on the firm's Twilio account, so keep it minimal.

---

## 6. XportPRO, BoxyAI and "how do we integrate without credentials?"

**Facts:**
- No public XportPRO API or sandbox exists, and the organisers gave no logins.
- XportPRO's real outbound seam is the **Logi-Sys Exchange Portal** (one-click transfer to the customs broker).
- Logi-Sys has an "open REST API framework" (logi-sys.com FAQ), and **TradeCHAIN** is its middle layer. Neither is publicly documented.
- BoxyAI is **inside Logi-Sys** (forwarder side), with no public API.

**Why a "simulated UI only" is weak (the owner's concern is right):**
- Every team will show a mock screen.
- What a technical judge cannot dismiss is **a real, documented integration surface that a host product actually consumes**.

**Decision: build NiryatIQ API-first, and make our XportPRO-style screen a client of that API.**

```mermaid
flowchart LR
  subgraph HOST["XportPRO (host) — our reference shell, uses ONLY the public API"]
    UI[Inward PO · Pre-Shipment · Post-Shipment · Realisation · Masters]
    PANEL["&lt;niryatiq-panel&gt; embeddable assistant<br/>(one script tag, no browser extension)"]
  end
  subgraph NQ["NiryatIQ service"]
    API["REST API + OpenAPI spec<br/>/v1/shipments · /documents · /findings · /actions · /ask"]
    WH["Webhooks<br/>finding.created · shipment.ready · action.approved"]
    MCP["MCP server<br/>(any agent: Claude, ChatGPT, BoxyAI-style)"]
    CORE[(Shipment truth record<br/>events + evidence)]
  end
  subgraph OUT["Downstream (Softlink side)"]
    EX["Logi-Sys Exchange package<br/>JSON (SB-field-aligned) + PDFs + e-Sanchit codes + evidence"]
    CHA[CHA desk: Live IMPEX / AI Workbench]
  end
  UI -->|REST| API
  PANEL -->|REST| API
  API --- CORE
  CORE --> WH --> UI
  MCP --- CORE
  CORE --> EX --> CHA
  CHA -->|checklist back| API
```

| Piece | What it is | Why it is strong |
|---|---|---|
| **REST API + OpenAPI** (`/openapi.json`, `/docs`) | Documents in, findings out, actions approved, ask | Their engineers can integrate in a day. "Swap our shell for the real XportPRO = change the base URL." Bunker already has this pattern (openapi.json, llms.txt, docs-md) |
| **Data model = XportPRO's own modules** | Inquiry, Inward PO, Pre-Shipment, Post-Shipment, Realisation, LC Master, Advance Licence Master, Organisation/Product Master | Shows we studied their product, not a generic ERP |
| **`<niryatiq-panel>` web component** | One script tag adds the assistant panel to any page | "Sits on top of the same shipment record". Answers the mentor's "no extension, use API" |
| **Webhooks** | Host gets pushed events | Production-shaped, not polling |
| **Exchange package** | Structured handoff: SB-field-aligned JSON + PDFs + document-type/e-Sanchit codes + evidence links | The downstream tool **does not need to re-extract**. This is the business story for Softlink |
| **MCP server** | Ask "Is shipment 118 ready?" from any agent | Softlink already put LogiTRACK into ChatGPT (2 Dec), so they value this. It is our honest "BoxyAI angle" without touching their brand |

**BoxyAI decision:** do **not** build or imitate BoxyAI. No API, and copying their mascot/brand would look like impersonation. Mention it as a downstream beneficiary: *"BoxyAI and AI Workbench on the Logi-Sys side receive verified data instead of PDFs."* The MCP server is the agent-to-agent hook if they want it.

**The mentor's "RAG with an extension → just use API":**
- We don't scrape pages. The assistant reads and writes **the shipment record through the API**.
- Retrieval (Stage 07) runs over our **structured records + document chunks** (Postgres full-text + pgvector).
- Numeric answers come from **SQL over structured data**: the LLM turns the question into a validated filter and never invents a number.

**Honesty line on stage:** "The XportPRO screen is our reference client; it talks only to the public API you see at /docs. Plugging into the real XportPRO is an API key and a base URL."

---

## 7. UI: same landing family as round 1 / Bunker, more animated story

**Decision: reuse the shared landing system** (both repos already have `pipeline-hero`, `Frame`, `Diagram`, `HowItWorks`; Bunker adds `StoryPanel`, `Scenes`, `JudgePath`, `Terminal`, `Reveal`, `number-ticker`, `border-beam`, `animated-grid-pattern`; Next 16 + React 19 + Tailwind 4 + `motion`). Keep NiryatIQ's tokens and fonts (DESIGN-SYSTEM.md); change only content and add scroll scenes.

**Landing (scroll story, each section animates its idea):**

| # | Section | Animation idea | Source |
|---|---|---|---|
| 1 | Hero: "Every shipment has one truth." | pipeline-hero: 12 documents flow in → one record → clean pack out | existing |
| 2 | The problem | **Scroll-stacking cards**: 12 papers stack; one fact ("5,000 pcs") lights up on each; one says 4,800 and turns red | 21st #44650 |
| 3 | Where it sits | **Animated beam**: Xport-Pro stages 02–07 ↔ NiryatIQ ↔ Logi-Sys Exchange → CHA | 21st #34961 |
| 4 | The 7 stages | **Scroll timeline** of the guide's stages; each lights up with "the assistant adds…" | 21st #35029 |
| 5 | Confirm before you commit | Match / Close match / No match / Unavailable chips animating on real fields (the UPI rule) | own, on StoryPanel pattern |
| 6 | KPI strip | measured numbers from /proof (number-ticker) | existing |
| 7 | For developers | REST · webhooks · MCP (Bunker's "For agents" section) | existing |
| 8 | Judge path + FAQ + final CTA | existing | existing |

**App (one shipment, few screens):**

| Screen | Component(s) | Source |
|---|---|---|
| Mailroom inbox (email/WhatsApp/upload) | Support Inbox · Upload Queue · imgpreview-dropzone | 21st #48048, #47826; library #18045 |
| Live desk (Mailroom → Reader → Examiner…) | Agent Activity (rewrite: its helper files are missing) · order-status-tracker | 21st #29318; library #8205 |
| Truth matrix (facts × documents) | Alignment Matrix (re-skinned to the 4 CoP states) | 21st #39009 |
| Evidence box on the source | Document Viewer | 21st #45627 |
| Conflict resolver | Diff Viewer | 21st #45484 |
| Go/No-Go + "Check shipment" run | Verification Steps · Run check · kpi-stat-card | 21st #48093, #49008; library #47840 |
| Deadline radar | tanstack interval timeline | library #47715 |
| History / blame | audit-log | library #25163 |
| Ask (Stage 07) | command-palette · records-table · data-table-toolbar | library #2075, #23604, #39966 |
| Phone approval (stage mirror) | iPhone Mockup showing the live call state | 21st #6474 |

**Fetched today (12 of 14 daily retrievals, keys rotated automatically):** 45484, 45627, 39009, 29318, 48093, 49008, 47826, 48048, 6474, 35029, 44650, 34961. These are saved in `~/.cache/21st-library/`, and the wishlist is `21st-wishlist.txt` at the repo root.
- Integration notes: #29318 imports helper files that are not included (rewrite to a reduced single file). #48093 and #34961 use `framer-motion` (switch to `motion/react`). #44650 needs `gsap`.
- Licence is not shown by the CLI: check each source page before publishing, and add a visible credit link.

**Not decided yet:** whether the app shell wears a neutral "Xport-Pro-like" skin or NiryatIQ's own. Recommendation: **NiryatIQ's look, with Xport-Pro's module names and stage spine.** That avoids imitating their branding while still speaking their language.

---

## 8. The 4–5 minute demo (replaces 10 §7, which ran 5–6 min)

| t | Beat | Guide stage | PS clause |
|---|---|---|---|
| 0:00 | Cold open: one fact lights on 9 papers; one says 4,800 | n/a | problem para |
| 0:20 | Forward the buyer's email from a phone → live desk → **Inward PO fills itself** (evidence chips) | 02 | read/understand, PO |
| 0:55 | Supplier bill photo + CI PDF + PL Excel + LC arrive → truth matrix builds | 03 | any format |
| 1:25 | **No-Go**: qty · weight · HS · price (plus SB005), ₹ at risk, cut-off 14 h. Click weight → evidence box on the Excel cell | 03 | identify inconsistencies |
| 2:05 | Fix two in the resolver (authority rule shown) → green; the rest batch-accepted | 03 | suggest corrections |
| 2:30 | **Go** → document pack generates (CI, PL, SI, GST-invoice endorsement, CoO data, EVD, Shipment Advice, customs instruction sheet) → handoff sheet (UPI-style) → Approve | 03 → 04 | generate from verified info |
| 3:05 | CHA checklist returns → 2 diffs → **phone rings** → press 1 → dashboard goes green live | 04 | reduce rework |
| 3:40 | Stage 06: claim card for shipment B (Germany example) + RoSCTL on the hero + LEO-before-31-Dec radar | 06 | schemes |
| 4:05 | Stage 07: type **"What did we ship to Japan last year?"** → table + answer; anomaly flag | 07 | repository |
| 4:30 | /proof: measured accuracy and catches; /docs: the API that XportPRO would call | n/a | outside check |

Fallback: every beat has a recorded fixture (`LLM_MODE=fixture`) in case the venue Wi-Fi fails.

---

## 9. Still open (owner)
1. LLM provider for live reads (scans need a strong vision model).
2. Phone call: yes/no; English or Hindi; PIN or not.
3. Live inbound email (real address) or upload-only.
4. Neon (persistent) or local.
5. Team split: who builds what.
6. Hours left in the finale, judging rubric, and venue internet.
