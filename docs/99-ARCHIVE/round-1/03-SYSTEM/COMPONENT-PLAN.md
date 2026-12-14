---
doc: component-plan
status: proposed (awaiting owner go)
last_updated: 2026-11-30
---

# UI component plan: every section, what fills it, where it comes from

**Problem (owner review, 30 Nov):** below the hero the landing page is plain white boxes, no detail or texture; the dark footer under a white page looks disconnected; Geist is generic.
**Fix:** a rich, product-specific component in every section; light *and* dark themes (toggle) so the footer matches; a premium 2026 font stack.

## 1. Type (researched 30 Nov 2026)
Evidence: 4080 Studio read 200 SaaS homepages (Oct 2026): Inter 26%, Geist 7%: the default look ([source](https://4080studio.com/notes/saas-homepage-typefaces)). 2026 trend for B2B SaaS: editorial serif headlines + a crisp UI sans ([Pravin Kumar, Jun 2026](https://www.pravinkumar.co/blog/editorial-serif-type-webflow-b2b-saas-design-2026); [Made Good, May 2026](https://madegooddesigns.com/font-trends-2026/)).

| Role | Font | Why | Licence / install |
|---|---|---|---|
| UI + body | **Allo** (Josh Puckett, released Nov 2026) | Newest high-quality free UI face (1.7k★ in 2 weeks); variable weight, roundness and optical size; roundness 0 gives a crisp compliance look | SIL OFL 1.1 · `npm i allo-font` → `next/font/local` ([site](https://allo.joshpuckett.me), [GitHub](https://github.com/joshpuckett/allo)) |
| Display headlines | **Newsreader** (Production Type) | Editorial serif with optical sizes; reads like an official notice, not a startup; on-trend without being the over-used Instrument Serif | OFL · Google Fonts (`next/font/google`) |
| Codes, ₹, stamps | **IBM Plex Mono** (keep) | Document/customs feel; tabular figures | OFL · already installed |

## 2. Theme
- Light and dark, toggle in the header (`next-themes`), system default. Light = white/zinc + black actions; dark = graphite #0B0B0C + white actions (TESSERA family). Green = cleared/money, red = risk in both.
- Halftone footer switches palette with the theme (dark: graphite; light: off-white with ink dots), the way the Paradigm build does.
- Texture so sections aren't flat: faint grid/dot backgrounds (Magic UI patterns) masked per section, hairline section frames with corner ticks (as on TESSERA).

## 3. Landing page: section by section

| # | Section | Component | Source | Cost | What it shows for us |
|---|---|---|---|---|---|
| 1 | Header | Our header + **Theme Toggle** | shadcn + `next-themes` | free | Blur on scroll, toggle, CTA |
| 2 | Hero | **RevOps Pipeline Hero** (done) | 21st · wrapcoders #47782 | used | Inputs → Classify → pack → hand-off |
| 3 | Sources strip | **Marquee** with source pills | Magic UI | free | DGFT, CBIC, ICEGATE, GOV.UK… scrolling, edge-faded |
| 4 | Why now | **Animated List** (live alert feed) + **Number Ticker** stats | Magic UI | free | The 4 rule changes of 2026 arriving as alerts ("RoDTEP extended to 31 Dec · Notif. 41/2026-27") next to sourced stats |
| 5 | How it works | **Feature Showcase** (accordion steps + large product view) | 21st · ruixen.ui #9309 | 1 download | Click a step → see the real screen (describe → HS card → pack) |
| 6 | What you get | **Bento Grid** with live mini-UIs | 21st · #47373 | 1 download | Mini HS card, stamping checklist, ₹ counter, CBAM flag, CETA 12%→0% |
| 7 | Why trust it | **Animated Beam** diagram | Magic UI | free | Your words → tariff search → AI → rules engine → pack, beams animating along the path |
| 8 | Product in use | **Safari / browser mockup** around real screenshots | Magic UI | free | The pack page and shipments table, framed |
| 9 | Pricing (business model) | **Pricing** 3 tiers | 21st · #18754 (dark) or build on shadcn | 1 download or free | Free (3 packs/mo) · Pro ₹1,499/mo · Broker/API: matches the deck's business model |
| 10 | FAQ | **FAQ two-column** | 21st · #35245, or shadcn Accordion restyled | free | Same questions |
| 11 | Final CTA | **CTA with product card** | build on shadcn | free | "Got a shipment going out this month?" + mini pack |
| 12 | Footer | **Halftone Wordmark Footer** (done) | 21st via Paradigm | used | Theme-aware palette |

## 4. App (workspace)

| Screen | Component | Source | Cost |
|---|---|---|---|
| Shell | Our sidebar shell (done) + theme toggle | built | — |
| New shipment | Form on shadcn Input/Select/Toggle; **Multi Step Form** pattern for 1 Product → 2 HS → 3 Pack | 21st #47824 or built | optional download |
| Readiness pack | Our manifest (done) | built | — |
| My shipments | **Data Table** with search, status pills | 21st #28327 or shadcn table | optional |
| Document check (P5) | **File Dropzone** | 21st · #47199 | 1 download |
| Ask the rules (P6) | **Chat Panel** with tool steps | 21st · #23601 | 1 download |

## 5. Downloads needed (21st.dev, 2 per account per day)
Priority order: **#47373 Bento**, **#9309 Feature Showcase**, **#47199 File Dropzone**, **#23601 Chat Panel**, then optional #18754 Pricing, #28327 Data Table, #47824 Multi Step Form.
Everything else is free from Magic UI / shadcn registries (unlimited).

## 6. Rejected after preview
Logo-cloud marquees with fake customer logos (we have no customers: rule 11), generic stats cards (70%/5x/98% unsourced: rule 15), coffee-table "product showcase" (#29291), plain timelines (#28295), purple/blob heroes.
