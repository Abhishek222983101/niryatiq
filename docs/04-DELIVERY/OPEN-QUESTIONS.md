---
doc: open-questions
last_updated: 2026-12-13
---
# Open questions
| ID | Question | Why it matters | Status |
|---|---|---|---|
| Q-01 | LogiTHON round-1 deadline, PPT template, video length | Deck/video format | Open — Unstop "Rounds" tab or logithon@softlinkglobal.com |
| Q-02 | Is pre-hackathon code allowed? Can this prototype be shown/extended on 12 Dec? | Whether we build now or only prep data | Open |
| Q-03 | Are paid AI APIs allowed at the venue; is internet reliable? | Fixture mode is the fallback | Open |
| Q-04 | Judging criteria and weightage | What to optimise | Open |
| Q-05 | Exact RoSCTL, Drawback AIR and RoDTEP (Appendix 4R) rates for 6109.10.00 and 7318.15.00; EU MFN for 7318.15 | Amounts on screen are illustrative until checked | Open — `data/rates/rates.json` |
| Q-06 | Widen HS coverage (e.g. 6111 babies' garments, 0910 spices, 1006 rice) | AI must pick from covered codes; "baby onesies" lands on 6109 | Open |
| Q-07 | 8-digit descriptions other than 6109.10.00 and 7318.15.00 are `verified:false` against the CBIC tariff PDF | Accuracy | Open |

## Finale questions (12 Dec 2026). Each has a default, so the build never waits.
| ID | Question | Why it matters | Default until answered | Status |
|---|---|---|---|---|
| Q-F01 | Vercel plan of the linked project (function max duration) | job budget | jobs < 25 s; checked in P0.4 | Open |
| Q-F02 | Exact demo slot time (for the demo clock) | SI cut-off "14 h" drama | demo clock offset in the Demo tab | Open |
| Q-F03 | Verified RoSCTL / drawback rates for 61091000; RoDTEP + DBK for 84714100 and 73181500 | ₹ amounts | `verified:false` badges (round-1 Q-05) | Open |
| Q-F04 | Is CGST Rule 96(10) (IGST refund bar after 0.1 % concessional supplies) still in force after Notif. 20/2024-CT? | SUP-001 wording | hero avoids it (D-F15); rule text `verified:false` | Open |
| Q-F05 | 8-digit ITC-HS for the mini PC (84714100?) and bolts (73181500) | HSC-002 | **Answered 13 Dec from the ITC-HS 2022 list:** bolts `73181500` is valid; the mini PC code `84714100` is NOT (valid: `84714110` Micro computer, `84714120`, `84714190`). T1: change SCENARIOS / fixtures / golden / seed to `84714110` (D-F88). | Open (T1 action) |
| Q-F06 | RoSCTL claim / declaration codes on the shipping bill | SCH-001, CHA sheet | `verified:false`; RoDTEP codes from 08-SOURCES | Open |
| Q-F07 | e-Sanchit document type codes | Exchange package | `verified:false` suggestions only | Open |
| Q-F08 | Polly voice: Kajal neural with hi-IN in TwiML, or Aditi | call quality | try Kajal in dry-run, fall back to Aditi | Open |
| Q-F09 | Licences of the 12 fetched 21st components | publishing | DEFAULT (owner delegated 12 Dec): use the 12 with author credit on /trust#credits; drop any whose page says no reuse | Default applied |
| Q-F10 | AD code format length (7 vs 14 digits) | PTY-002 regex | accept 7–14 digits | Open |
| Q-F11 | Is the repo public, and what URL goes in the footer "GitHub repo" link? | footer column (LANDING-SPEC §2) | `https://github.com/Abhishek222983101/niryatiq` (public, checked with `gh` 13 Dec) | **Closed** (D-F75) |
| Q-F12 | Who labels `ml/data/india_handset.csv` (150 Indian exporter descriptions with ITC-HS codes)? | India-8 metric on /proof | **Drafted 13 Dec** (D-F80): label = the real ITC-HS source line, descriptions written by the agent, Jaccard < 0.5 vs source. Shown as "drafted from ITC-HS lines". A 30-row team spot-check (owner or a teammate: open `ml/data/india_handset.csv`, check each description reads like an exporter's words for that code) would let /proof say "30 team-checked". | Open (spot-check) |
| Q-F13 | Does Next 16 allow two `next dev` servers in one folder with different `distDir`? | three terminals' dev servers (D-F32) | per-terminal `NEXT_DIST_DIR`; if the lock is global, T2 and T3 use `pnpm build && pnpm start -p <port>` for screenshots | Open (P0.4) |
| Q-F14 | AMCROSS 2026 rows: size and licence ("Protoware") for the 2025-07→2026-12 test window | honest time split | **Resolved for the data, open for the licence:** the bulk file (989 MB, 222,685 records) was read in full; 25,407 NY rulings from 2015 on were kept, dated to 2026-12-04, so the test window is real. Only subject, date, ruling number and tariff codes are stored (never the body). The service licence still says "Protoware"; the rulings themselves are US Government works. The model card says so. If the owner prefers, drop AMCROSS and re-run 02_build (Kaggle + ATLAS only). | Open (licence wording) |
| Q-F15 | Record the LLM baseline B3 (Groq zero-shot on 200 test items, recorded)? | "our model vs a general LLM" row in the model card and /proof | stays `pending` with its reason; nothing invented (D-F83). Owner: say "record b3" (≈ 200 free-tier calls). | Open |
| Q-F16 | W&B project `niryatiq-hs` visibility (H-13) | judges open the W&B report | stays private until the owner sets it Public (Settings > Visibility); the JSON report and model card carry the numbers meanwhile | Open (owner) |
| Q-F17 | Is every 8-digit HS code on our fixtures valid in the ITC-HS **export** schedule? (`itchs8.json` is an import extract) | HSC-002 can only flag unknown headings | HSC-002 fires only for an unknown 6-digit heading; check against the export schedule before claiming more | Open |
| Q-F18 | Does Ramesh Exports export under LUT? (`comp.igst_mode` default) | DOC-003 blocks an invoice without the LUT endorsement | `LUT` is written as a **proposed** master fact on every shipment; the owner confirms or changes it | Open (owner) |
| Q-F19 | Is SB005 (GST invoice no. ≠ invoice no.) case-sensitive? | DOC-002 compares the numbers exactly as printed, case-sensitive | exact comparison; marked [VERIFY] in the rule | Open |
| Q-F20 | Voice for the Hinglish call: is `Polly.Kajal-Neural` right, or another Twilio voice? (H-6 live call) | The owner hears it once; wrong accent costs trust in the demo | Default `Polly.Kajal-Neural` (`VOICE_NAME` changes it with no code). Decide after the first live call; record in DECISIONS | Open |
| Q-F21 | Which WhatsApp numbers may send documents (`TWILIO_ALLOWED_NUMBERS`) and has the sandbox been joined? | Anyone not on the list is ignored by design | Only the owner's own number; sandbox join code sent from that phone | Open |
| Q-F22 | Is 600 requests a minute per IP right for the public demo (D-F113)? | Too low locks the UI out, too high allows a scraper | 600; one env var (`RATE_LIMIT_SESSION`) | Open |
| Q-F23 | Should `shipment.go` / `shipment.no_go` webhooks be emitted by the core on every verdict change? | The docs promise them; only T1's `core/events` can emit them | Documented; not emitted until T1 adds the events (LANE-NOTES) | Open |
| Q-F24 | Should keyless non-browser requests keep the demo clerk role (write scopes)? | On a public URL anyone could upload documents and accept findings (LANE-NOTES 13 Dec 04:30) | Default proposed: no — keyless non-browser callers become read-only; browsers unchanged. Not applied until the owner says yes | Open (owner) |
