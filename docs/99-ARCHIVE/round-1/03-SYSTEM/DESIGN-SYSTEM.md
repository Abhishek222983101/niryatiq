---
doc: design-system
status: planned
last_updated: 2026-11-30
---

# NiryatIQ design system
Read §0 and §1 before any UI work. Skills to use, in order: `frontend-design` (direction) → `charles-design-laws` + UX laws in CLAUDE.md (structure) → build → `charles-unslop` (audit the tells) → `charles-ux-animation` (motion) → `charles-polish` → `npx impeccable detect http://localhost:3000/<route>` must be clean → screenshot with `node tools/shoot.mjs`.

## 0. Direction
| | |
|---|---|
| **Subject** | Getting one export shipment legally right and claiming the money it's owed |
| **Audience** | A small exporter (often on a phone, often not fluent in legal English); a broker double-checking; a judge watching a 3-minute demo |
| **Primary job** | "Tell me exactly what I need for *this* shipment, and show me where it says so." |
| **World** | Customs paperwork: shipping bills, stamped certificates, manifests, carbon-copy forms, port codes, the rubber stamp |
| **Character** | Calm, exact, official but warm. A senior customs broker who explains things plainly |
| **Signature moment** | **The manifest.** The Readiness Pack is drawn as a paper document. Its rows *stamp in* one by one as rules fire, with an ink-stamp mark ("REQUIRED", "CLAIM", "CHECK") and a source chip on each. Score and ₹ total roll up with Number Flow. This is the only rich moment in the app |
| **Concept line** | "Every document, rule and rupee — with the source." |

## 1. Rules (from the 20 anti-slop tricks + our past audits). Breaking one needs a DECISIONS entry.
1. No purple, no gradients (not on backgrounds, not on text), no glows or coloured shadows, no blurred blobs or orbs.
2. One neutral background tinted warm (paper); **one accent** (saffron) on < 5% of the screen: primary button, score ring, the active step.
3. Depth = a surface one step lighter + a hairline border at 6–10% ink opacity. No drop shadows except the one on the manifest "paper" (1 px offset, very soft).
4. No emoji in UI. Icons: lucide, 18 px, stroke 1.5, only where an icon explains something. No icon tile on every card.
5. No pill badge above the headline. No stat banner ("10× · 99.9%"). No fake testimonials or user counts.
6. Copy says what it does, for whom, in plain words. Banned: seamless, unlock, supercharge, revolutionize, all-in-one, AI-powered, "!".
7. Left-aligned text. Don't centre everything.
8. One filled primary button per screen, at most one quiet secondary. Primary height 44–48 px.
9. Sentence case everywhere. No tiny ALL-CAPS labels (the stamp marks on the manifest are the only uppercase, because real stamps are).
10. Headings weight 500, hierarchy from size. Don't accent one word in a headline.
11. Numbered markers only for real sequences (the 3 steps of the start flow are a sequence; feature lists are not).
12. Every number sits next to what it measures and its source.
13. Nothing moves on its own. One easing curve. Respect `prefers-reduced-motion` (stamps appear instantly).
14. Cards must say something specific ("Proof of origin for UK CETA — needed to get 0% duty"), never "Smart compliance".

## 2. Tokens (CSS variables in `src/app/globals.css`, mapped into Tailwind v4 `@theme`)

### Colour — light (default)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#F4F1EA` | Page (warm paper) |
| `--surface` | `#FBF9F4` | Cards, manifest paper |
| `--surface-2` | `#EFEBE2` | Inset areas, table header |
| `--ink` | `#16202B` | Primary text (deep ink navy) |
| `--ink-muted` | `#5A6470` | Secondary text |
| `--hairline` | `rgb(22 32 43 / 0.08)` | Borders |
| `--accent` | `#D9771C` | Saffron: primary action, score, focus ring |
| `--accent-ink` | `#FFFFFF` | Text on accent |
| `--good` | `#0E7C66` | Eligible, compliant, ₹ gained |
| `--warn` | `#B7791F` | Check / conditional |
| `--risk` | `#B42318` | Blocking flags (CBAM, restricted) |
| `--stamp` | `#2B4C9B` | Ink-stamp blue for manifest marks |

### Colour — dark
`--bg #0F151C` · `--surface #151D26` · `--surface-2 #1C2630` · `--ink #E9EDF1` · `--ink-muted #9AA6B2` · `--hairline rgb(233 237 241 / 0.08)` · `--accent #F0913A` · `--good #3FB59A` · `--warn #E0A43A` · `--risk #F0675B` · `--stamp #7D9BE8`.
Contrast: body text ≥ 4.5:1 in both themes (check with a contrast tool before Phase 7 ends).

### Type
| Role | Font | Size / line height | Weight |
|---|---|---|---|
| Display (start screen question) | IBM Plex Sans | 40 / 44 (mobile 30 / 34) | 500 |
| H1 | IBM Plex Sans | 28 / 34 | 500 |
| H2 | IBM Plex Sans | 20 / 28 | 500 |
| Body | IBM Plex Sans | 16 / 24 | 400 |
| Small | IBM Plex Sans | 14 / 20 | 400 |
| Codes, ₹, notification numbers | IBM Plex Mono | same as context | 500 |
| Stamp marks | IBM Plex Mono | 11, letter-spacing 0.08em, uppercase | 600 |
Max line length 72 characters. Indian number format (`₹12,00,000`) via `Intl.NumberFormat('en-IN')`.

### Space and shape
- Spacing only from 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Tight inside a group, wide between groups.
- Radius: 6 tags/chips · 10 buttons/inputs · 14 cards · 16 the start composer. Nested radius = outer − padding.
- Layout: 12-col, max width 1120 px. Pack screen: manifest 7 cols, side rail (score, ₹ total, actions) 5 cols; one column on mobile with the score rail as a sticky top bar.

### Motion
- Easing: `--ease: cubic-bezier(0.22, 1, 0.36, 1)` for everything.
- Hover/press 150 ms (press scale 0.98). Enter 350 ms (opacity + 8 px y). Drawer 280 ms.
- **Stamp-in:** row fades/slides in 350 ms; 120 ms later the stamp mark appears at scale 1.15 → 1, rotate −4°, opacity 0 → 0.9 over 220 ms. Rows 150 ms apart (paced by the stream).
- Number Flow on score and ₹ total. Score ring draws once.
- Reduced motion: no transforms, everything appears at once.

## 3. Screens

### 3.1 `/` Start — one question, nothing else
- Left (7 cols): the question in display type: "What are you shipping, and where?" Below it the composer: a product textarea (placeholder "e.g. 100% cotton knitted t-shirts"), a mic button (stretch), destination combobox (flag-free country names), mode toggle (Sea / Air), FOB ₹ and quantity. One primary: **Build my readiness pack**.
- Right (5 cols): two persona cards as "try an example" ("Ramesh · t-shirts → UK", "Priya · steel bolts → Germany") styled as small shipping labels. Clicking one fills the composer.
- Footer: one line, "Advisory tool. Rules as of 30 Nov 2026 · Sources".
- Steps shown as a real sequence at the top: 1 Product → 2 HS code → 3 Readiness pack.

### 3.2 HS step (inline, not a new page)
- Card with the code in mono, large: `6109.10.00`, breadcrumb `61 Knitted apparel › 6109 T-shirts › 6109.10 Of cotton`, confidence bar, 2–3 "why" bullets, 2 alternatives as quiet radio rows. If unsure: one question with 2 big answer buttons ("Knitted" / "Woven").
- Primary: **Use this code**.

### 3.3 `/ship/[id]` Readiness Pack — the manifest
- Paper sheet with a header block like a form: Exporter · Product · HS · Destination · Mode · FOB · Rules as of.
- Sections in order: Export policy → Documents (Mandatory / Conditional / At destination) → Compliance flags → Incentives → Trade agreement.
- Each row: checkbox, title, one-line why, issuer/where to get it, source chip, stamp mark on the right.
- Side rail: score ring (0–100) with "3 items left", ₹ total "Money on the table" with per-scheme breakdown, buttons: **Check my documents** (primary), Ask a question (secondary, opens the copilot drawer).
- Short plain summary (LLM, 3 sentences) at the top of the sheet, in the user's language.

### 3.4 `/ship/[id]/documents` Doc check
- Two drop zones side by side (Invoice, Packing list) + "Use demo files" link.
- After extraction: a compact two-column comparison table; mismatched cells get a `--risk` left border and an inline message ("Net weight 1,250 kg on invoice vs 1,205 kg on packing list"). Summary toast "3 issues found".

### 3.5 Copilot drawer (right, 420 px; bottom sheet on mobile)
- Suggested questions as 3 quiet text links. Messages in plain text; citations as `[S]` chips that open the source in a popover with title, issuer, reference and link.

### 3.6 `/sources`
- Table: title · issuer · reference · date · link. Builds trust; linked from every source chip.

## 4. Component list (shadcn base, restyled)
Button, Input, Textarea, Combobox (Command + Popover), ToggleGroup, Checkbox, RadioGroup, Tabs, Sheet (drawer), Popover, Tooltip, Progress, Table, Sonner. Custom: `Manifest`, `StampRow`, `StampMark`, `ScoreDial`, `MoneyCard`, `HsCodeCard`, `SourceChip`, `DropZone`, `MismatchTable`, `PersonaLabel`.

## 5. Accessibility checklist
Keyboard path through the whole flow; visible focus ring (2 px accent, 2 px offset); labels on every input; `aria-live="polite"` on the manifest so screen readers hear items as they arrive; colour never the only signal (icons/text with good/warn/risk); targets ≥ 44 px; 200% zoom without horizontal scroll.
