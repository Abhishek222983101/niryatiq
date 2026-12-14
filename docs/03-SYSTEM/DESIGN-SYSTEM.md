---
doc: design-system
purpose: How NiryatIQ looks, reads and moves: direction, hard rules, tokens (by reference), type, layout, motion, components (with file paths), page specs for the host shell, QA. Landing details are in LANDING-SPEC.md.
status: active (finale) · round-1 version archived
owner: Abhishek
last_updated: 2026-12-12
reads_with: [LANDING-SPEC.md, ../02-PRODUCT/WORKFLOWS.md, src/app/globals.css]
skills_order: frontend-design → charles-design-laws → build → charles-unslop → charles-ux-animation → charles-polish → impeccable detect → shoot 390 + 1440 → look
---
# NiryatIQ: design system (finale)

## 0. Direction
- **Subject:** the papers of one export shipment and the single truth behind them.
- **Audience:** an MSME exporter's office (Ramesh, Priya), and judges from a logistics-software company.
- **Character (three words):** calm · exact · accountable. A customs officer's desk, not a crypto dashboard.
- **Concept line:** "Every shipment has one truth."
- **Signature moments (only these get show-off motion):** (1) the **truth matrix** filling column by column as documents are read, cells settling into Match / Close match / No match / Unavailable; (2) the **evidence highlight**: click a value and the source page or Excel cell slides in with the exact box outlined; (3) the **phone approval**: the iPhone mirror with live Hinglish + English captions, then a red row stamping green.
- **Reference products (feel, not copy):** Linear (density, keyboard), Stripe docs (developer surface), Bunker (our hairline-rail landing, kit, StoryPanel), Pay.UK Confirmation of Payee screens (verdict language).
- Light theme first; the round-1 dark theme stays working (toggle in the header).

## 1. Hard rules (review rejects any violation)

### 1.1 Anti-slop (17)
1. No purple, no gradients, no glows, no blurred colour blobs. Depth = 1 px hairline + one surface step.
2. No emoji in UI. Icons: lucide, 16/18 px, stroke 1.6, never decorative-only next to text that says the same.
3. No pill badge above a headline; no vanity stat banner ("10x faster").
4. Banned words in UI copy: seamless, unlock, supercharge, revolutionize, all-in-one, AI-powered, next-gen, leverage, robust, cutting-edge, "!".
5. Left-aligned text; centred only for single short lines in hero cards.
6. One filled primary button per screen region; everything else secondary / ghost.
7. Sentence case everywhere (buttons, headings, tabs).
8. Headings weight 500; display serif (Instrument Serif) only for H1 and landing section titles.
9. Every number sits next to what it measures, its unit, and its source or `DataTag`.
10. Nothing moves on its own except live data and the landing story scenes (which have Pause).
11. One easing curve (`--ease`); durations from §5 only.
12. Hairlines, not shadows; the only shadow is for floating menus and the evidence drawer.
13. Radius: 6 chips · 10 buttons/cards · 14 panels; real buttons `rounded-[3px]` (Bunker kit) where the kit is used.
14. Colour carries meaning only (verdicts, severity, live). Never decorate with green/red.
15. Tables: tabular numerals, right-aligned numbers, mono for codes (HS, refs, LOCODEs).
16. No lorem, no fake logos, no fake testimonials, no stock photos.
17. **Verdict language is fixed:** Match · Close match · No match · Unavailable (never "OK/Error", never icons alone).

### 1.2 No fake data
`DataTag` (kit) on every number or value that is not live from the API: `live` (from the API, with age) · `demo` (seeded fixture) · `estimate` (computed with an unverified input) · `unverified` (label "verified:false": rate/rule without a source) (D-F35). ₹ at risk always shows its basis line on hover/tap. `/proof` numbers come from report files only (FR-45). Empty states say what to do, never invent placeholder rows.

### 1.3 Accessibility (WCAG 2.2 AA)
Contrast measured (run `21st-pool contrast` or axe): ink on surface ≥ 7:1; `ink-muted` on `bg` ≥ 4.5:1 (round-1 measured 5.99); verdict colours on their soft backgrounds ≥ 4.5:1 with the **label text always present** (colour-blind safe: each verdict also has a glyph: ● match, ◐ close, ✕ no match, ○ unavailable). Keyboard: every action reachable; focus ring 2 px `--signal`, offset 2; drawer traps focus and closes on Esc; matrix is a real `<table>` with row/column headers and `aria-sort` where sortable. Live regions: readiness card `role=status aria-live=polite`; call captions `aria-live=polite`. Touch targets ≥ 44 px. `prefers-reduced-motion` honoured everywhere (§5).

### 1.4 UX laws checklist (apply on every screen review)
Hick (one primary goal per screen) · Fitts (primary near the last input) · Jakob (tables, drawers, tabs behave as expected) · Proximity / Similarity (finding card groups problem + reason + fix) · Miller (findings grouped by severity, max 7 visible before "show more") · Doherty (≤ 400 ms feedback, optimistic) · Von Restorff (one primary) · Serial position (readiness first, timeline last) · Peak-end (the green stamp + "Ready to generate") · Goal-gradient (blockers count down visibly) · Postel (accept any format; we normalise) · Tesler (complexity behind "Why?" disclosures) · recoverable errors (Undo, keep work).

## 2. Tokens
**Single source: `src/app/globals.css`** (`:root` and `.dark`). This doc never repeats hex values; it names tokens. Existing [OBSERVED]: `--bg --surface --surface-2 --ink --ink-muted --hairline --hairline-strong --brand --brand-hover --brand-ink --brand-soft --good(-soft) --warn(-soft) --risk(-soft) --stamp --signal --ease` + shadcn aliases.
**Add in P7.1** (both themes): `--v-match: var(--good)` · `--v-close: var(--warn)` · `--v-mismatch: var(--risk)` · `--v-unavailable: var(--ink-muted)` and their `-soft` versions; `--sev-blocker: var(--risk)` · `--sev-warning: var(--warn)` · `--sev-info: var(--signal)`; `--live: var(--signal)`. Map them in `@theme inline` as `--color-v-match` etc.
| Need | Token |
|---|---|
| page background / card | `bg` / `surface` (+ `surface-2` for the second step) |
| text / secondary text | `ink` / `ink-muted` |
| primary action | `brand` (ink) [D-16 round 1, kept] |
| links, focus, live dot, info | `signal` |
| stamps (approved, generated) | `stamp` |
| verdicts | `v-*` |
| severity | `sev-*` |

## 3. Type scale
Fonts [OBSERVED round 1 + Bunker]: Allo (sans, local, `--font-sans`), Instrument Serif (display, `--font-display`), IBM Plex Mono (`--font-mono`).
| Role | Font | 390 | 1440 | Weight | Class |
|---|---|---|---|---|---|
| Landing H1 | Instrument Serif | 44/0.98 | 88/0.98 | 400 | `.h-xl` |
| Landing section title | Instrument Serif | 38/1 | 68/1 | 400 | `.h-lg` |
| Lead | Allo | 18/28 | 20/30 | 400 | `.lead` |
| App page H1 | Allo | 24/30 | 28/34 | 500 | `text-2xl font-medium` |
| H2 / card title | Allo | 18/26 | 20/28 | 500 | – |
| Body | Allo | 15/24 | 15/24 | 400 | – |
| Small / table | Allo | 13/20 | 14/20 | 400 | – |
| Data, codes, refs | Plex Mono | 13/20 | 13/20 | 400/500 | `font-mono tabular` |
| Big number | Allo | 32/36 | 44/48 | 500 tabular | `.stat` |
Max line length 68 ch for prose; codes never wrap mid-token.

## 4. Spacing and layout
- Spacing steps 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96. Breakpoints 390 · 768 · 1100 · 1440.
- Landing: Bunker frame rhythm: `Frame` (hairline rails, 4 corner ticks) + `.sec-pad` (72 px mobile / 112 px desktop) inside `max-w-[1200px]`.
- Host shell: header 56 px (stage spine + module menu) · workspace grid at ≥ 1100: left rail 280 (readiness + live desk) · main fluid (matrix / findings tabs) · right drawer 440 (evidence, slides over at < 1440). At 390: single column, readiness sticky on top, desk collapsed to a one-line ticker, drawer = full-screen sheet.
- Tables: row height 40 (compact 32), sticky first column (fact names) and header row (documents).

## 5. Motion
| What | Duration | Easing | Notes |
|---|---|---|---|
| hover / press | 150 ms | `--ease` | `active:scale-[0.98]` on buttons |
| enter (cards, rows) | 350 ms, 8 px fade-up | `--ease` | stagger 40 ms max 6 items |
| drawer / sheet | 260 ms | `--ease` | slide + fade |
| matrix cell settle | 220 ms | `--ease` | `.stamp-in` (scale 1.08 → 1) on verdict change only |
| verdict red → green | 300 ms colour + one stamp | – | the peak-end moment |
| live dot | 2 s opacity pulse | linear | only next to live values |
| desk agent row | 350 ms fade-up per event | – | newest on top |
| captions | per line 200 ms fade | – | follows `call_events` |
| landing scenes | per LANDING-SPEC | – | autoplay only when in view, Pause button |
**Never animates:** numbers that are not live, layout shifts on load, anything on a background tab, the matrix when the user is reading (no re-sorting on update; changed cells pulse once).
**Reduced motion:** global CSS kill-switch (Bunker globals); components check `useReducedMotion()` / `matchMedia`: no autoplay, scenes show their final frame, stamps become instant colour changes.

## 6. Components (file paths are the contract)
| Component | File | Purpose | States |
|---|---|---|---|
| `Frame`, `Eyebrow`, `SectionHead`, `Reveal` | `components/landing/` (port Reveal from Bunker) | landing rhythm | in-view / reduced |
| `PageHeader`, `Section`, `Panel`, `Stat`, `DataTag`, `ProofChip`, `CopyButton`, `Hash`, `EmptyState`, `ErrorState`, `Skeleton`, `CodeBlock`, `Tabs`, `btn` | `components/kit/index.tsx` (port from Bunker `components/kit`) | shared primitives | per component |
| `CornerFrame`, `DotGrid` | `components/ui/` (port) | dotted panels with corner brackets | light/dark |
| `AppShell` (rewrite) | `components/app/AppShell.tsx` | header with stage spine, module menu, theme toggle, tour bar slot | – |
| `StageSpine` | `components/app/StageSpine.tsx` | 02–07 stages with counts | active / done / blocked |
| `ShipmentRegister` | `components/app/ShipmentRegister.tsx` | table of shipments (21st records-table #23604 restyled) | loading / empty |
| `ReadinessCard` | `components/app/ReadinessCard.tsx` | Go / No-Go, blockers, ₹ at risk (+ basis), next deadline, primary action | checking / no_go / go |
| `LiveDesk` | `components/app/LiveDesk.tsx` | agent trail (rewrite of 21st #29318 Agent Activity, single file) | idle / working / failed |
| `TruthMatrix` | `components/app/TruthMatrix.tsx` | facts × documents with verdict cells (21st #39009 Alignment Matrix re-skinned) | filling / settled / focus |
| `VerdictCell`, `VerdictLegend` | `components/app/Verdict.tsx` | glyph + label + colour | match / close / mismatch / unavailable / pending |
| `FindingCard` | `components/app/FindingCard.tsx` | message, why it matters, ₹ basis, authority reason, Accept / Use another / Dismiss | open / accepted / overridden / dismissed / resolved |
| `Resolver` | `components/app/Resolver.tsx` | side-by-side values with the diff (21st #45484 Diff Viewer) and alternatives | – |
| `EvidenceDrawer` | `components/app/EvidenceDrawer.tsx` | page image + highlight box, or sheet grid + outlined cell, or email lines (21st #45627 Document Viewer) | loading / ok / unavailable |
| `DropZone`, `UploadQueue` | `components/app/` (21st #47826 Upload Queue + #18045 dropzone) | intake with per-file progress | idle / drag / uploading / error |
| `InboxList` | `components/app/InboxList.tsx` (21st #48048 Support Inbox) | inbox + CHA / buyer panes | – |
| `PackList`, `HandoffSheet` | `components/app/` (21st #48093 Verification Steps, #49008 Run check) | generation steps, value check, UPI-style confirmation | – |
| `DeadlineRadar` | `components/app/DeadlineRadar.tsx` (library #47715 interval timeline) | time-left bars | – |
| `Timeline` | `components/app/Timeline.tsx` (library #25163 audit-log) | audit events | – |
| `PhoneMirror` | `components/app/PhoneMirror.tsx` (21st #6474 iPhone Mockup) | call state + captions + Simulate answer | idle / ringing / talking / approved / no answer |
| `AskBox`, `ResultTable` | `components/app/` (library #2075 command palette, #39966 toolbar) | Ask + search | – |
| `TourBar`, `PageGuide` | `components/guide/` (port from Bunker) | judge tour, "How this page works" | – |
| Charts | `components/app/charts/*` | /proof bars with CI, coverage curve | via `dataviz` skill |
21st rules: fetch with `21st-pool` only; switch `framer-motion` → `motion/react`; rewrite components with missing helpers into one file; restyle to tokens (no stock colours); add a credit line in `/trust` and README "UI credits" with each component's link; check each licence before publishing (Q-F09).

## 7. Page specs (host shell; landing in LANDING-SPEC)
Format: purpose · primary action · layout 390 / 1440 · components · live data · states.

**S2 `/app` Register.** Purpose: see every shipment's state. Primary: open the shipment needing attention (top row). 1440: `PageHeader` "Shipments" + StageSpine counts + `ShipmentRegister` (ref, buyer, destination, stage, readiness chip, next deadline, ₹ at risk); history toggle "Show 40 past shipments". 390: cards. Live: register polls 5 s. States: loading skeleton rows; empty "Start a shipment".

**S3 `/app/inbox`.** Purpose: nothing unfiled or untyped. Primary: confirm the first chip. 1440: two columns: `InboxList` (left) · selected message with attachments + type chips + filing proposal (right); tabs "Exporter inbox · CHA inbox (demo) · Buyer inbox (demo)". 390: list → detail. Live: 5 s.

**S4 `/app/s/[ref]` Workspace (the core screen).** Purpose: from documents to Go in one place. Primary: the one action the readiness card names ("Resolve 5 blockers" → "Generate pack"). 1440: left rail `ReadinessCard` (sticky) + `LiveDesk` + `DeadlineRadar` (mini); main: tabs **Matrix** (default after first read) | **Findings** | **Documents** | **Timeline**; drop zone pinned at the top until 1 document exists; right `EvidenceDrawer` on demand; `PhoneMirror` floats bottom-right when a call is active. 390: readiness sticky top, tabs below, drawer full-screen. Live: events poll 1.5 s, presence heartbeat 30 s. States: empty (drop zone + "Use the demo documents"), checking (desk active, cells pending with shimmer-free dots), no_go, go (green stamp, generate primary), pack_ready, handed_off.

**S5 `/app/s/[ref]/pack`.** Purpose: get a correct pack out. Primary: "Approve and send to Kumar Clearing". 1440: `PackList` (8 docs: preview thumbnail, Open, Download, value check ✓), Exchange package card (manifest, hashes, download), `HandoffSheet` (recipient, ref, invoice no., qty, weight, value, HS, schemes, "What changed since v1"). 390: stacked.

**S6 `/app/ask`.** Purpose: answer history questions. Primary: Ask. 1440: big input + example chips ("What did we ship to Japan last year?", "Every shipment to Thames Street with a weight issue", "Average pcs per carton for 6109"); `ResultTable` + answer sentence + "Show SQL"; search results below with filters. 390: same, stacked.

**S7 `/app/radar`.** All deadlines, `DeadlineRadar` full width, grouped by shipment, blockers-touching deadlines in `sev-blocker`.

**S8 `/app/masters`.** Tabs Organisation · Products · LC · Advance licences (read-only tables, D-F44) · Settings (form, owner + passcode) · Demo · System. Simple forms and tables; Demo tab has the stage controls (send step, reset, dry-run toggle, sidecar URL) behind the passcode.

**S9 `/embed`.** A deliberately plain "Acme ERP" page (grey, system font) with an order form and `<niryatiq-panel>` docked right + a webhook log; proves the panel adapts to a foreign host.

## 8. Data visualisation
Use the `dataviz` skill for every chart. /proof: horizontal bars with 95 % CI whiskers (baselines vs model), coverage–accuracy curve, findings recall table. App: no charts except the deadline radar. Colours: neutral series in `ink`/`ink-muted`, our model in `signal`; never red/green for series.

## 9. Performance and QA
Budgets: TRD NFR-04/05. QA per UI sub-phase: `node tools/shoot.mjs docs/screens/p<n> <routes> light` (1440 + 390) and look at every image (or the `shooter` agent) · `npx impeccable detect http://localhost:3000<route>` clean · axe 0 serious · keyboard pass of the changed flow · reduced-motion pass (`REDUCED=1 node tools/shoot.mjs …`).

## 10. Test-id contract (D-F38; T2 owns, T1 must not rename)
E2E specs select by `data-testid` only. Names are stable; add new ones here in the same change.
| Area | `data-testid` |
|---|---|
| Shell | `app-shell`, `stage-spine`, `stage-<02..07>`, `module-<register\|inbox\|ask\|radar\|masters>`, `theme-toggle`, `passcode-dialog`, `passcode-input`, `passcode-submit` |
| Register | `register-table`, `register-row-<ref>`, `register-history-toggle`, `register-history-count` |
| Inbox | `inbox-list`, `inbox-item-<docId>`, `type-chip-<docId>`, `type-confirm-<docId>`, `filing-confirm-<docId>`, `mailbox-tab-<exporter\|cha\|buyer>` |
| Workspace | `readiness-card` (attr `data-verdict="go\|no_go\|checking"`), `readiness-blockers` (text = count), `readiness-inr`, `readiness-primary`, `live-desk`, `desk-row`, `drop-zone`, `drop-input`, `upload-row-<fileName>`, `use-demo-docs`, `tab-<matrix\|findings\|documents\|timeline>` |
| Matrix | `truth-matrix`, `cell-<factKey>-<docType>` (attr `data-verdict`), `cell-after-<factKey>-<docType>` |
| Evidence | `evidence-drawer`, `evidence-page-img`, `evidence-box`, `evidence-cell-<A1>` (attr `data-highlight="true"`), `evidence-email-line-<n>`, `evidence-close` |
| Findings | `finding-<ruleId>` (attr `data-status`), `finding-accept-<ruleId>`, `finding-override-<ruleId>`, `finding-dismiss-<ruleId>`, `override-value`, `override-reason`, `dismiss-reason`, `decision-submit` |
| Pack | `generate-pack`, `pack-list`, `pack-item-<genKind>`, `value-check` (text "0 differences"), `exchange-card`, `handoff-sheet`, `handoff-approve` |
| Phone | `phone-mirror` (attr `data-state`), `caption-line`, `simulate-answer`, `action-card-<actionId>`, `action-approve-<actionId>` |
| Ask | `ask-input`, `ask-submit`, `ask-chip-<n>`, `ask-answer`, `ask-table`, `ask-sql-toggle`, `ask-clarify` |
| Tour | `tour-bar`, `tour-step-<1..7>`, `tour-do-it`, `tour-next` |
| Landing / site | `hero`, `section-<id>` (LANDING-SPEC §3 ids), `proof-stat-<name>` (attr `data-status="pending\|final"`), `embed-panel-slot`, `embed-webhook-log` |
`<docType>` is the CANON §3 code (e.g. `cell-totals.gross_kg-PL`). Where a shipment has two documents of one type, the suffix is `<docType>-<n>`.

