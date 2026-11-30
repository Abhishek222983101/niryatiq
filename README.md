<p align="center"><img src="docs/assets/banner.svg" alt="NiryatIQ: export paperwork and incentives, checked against the rules" width="100%"></p>

<p align="center">
<a href="https://niryatiq-six.vercel.app"><b>Live demo</b></a> ·
<img alt="unit tests" src="https://img.shields.io/badge/unit%20tests-42%20passing-3fd08f"> ·
<img alt="e2e" src="https://img.shields.io/badge/e2e-62%20passing-3fd08f"> ·
<img alt="HS accuracy" src="https://img.shields.io/badge/HS%20eval-25%2F25-3fd08f"> ·
<img alt="a11y" src="https://img.shields.io/badge/axe%20WCAG%20AA-0%20violations-3fd08f">
</p>

**NiryatIQ** is an AI export-compliance and incentive assistant for Indian MSME exporters (LogiTHON 3.0, PS 2, Team Paradigm). Describe what you ship and where. It finds the tariff code, lists every document you need, works out the incentives you can claim in ₹, and cites an official source for every line.

> **Principle: the AI handles language, rules handle law.** Rules, rates and documents come only from reviewed data files with a source. The AI picks a code from search results, reads your documents and writes cited answers. A verifier drops any number it can't trace.

<p align="center"><img src="docs/assets/pipeline.svg" alt="How it works" width="100%"></p>

## See it work

| Find the code | Build the pack | Check documents | Ask the rules |
|---|---|---|---|
| ![](docs/assets/demo-classify.gif) | ![](docs/assets/demo-pack.gif) | ![](docs/assets/demo-documents.gif) | ![](docs/assets/demo-ask.gif) |

## Every page, one click

| Page | What it is |
|---|---|
| [Home](https://niryatiq-six.vercel.app) | The story, scroll through how it works |
| [Product](https://niryatiq-six.vercel.app/product) | Every feature, with a how-to |
| [Trust](https://niryatiq-six.vercel.app/trust) | Sources, rule log, what is illustrative |
| [Pricing](https://niryatiq-six.vercel.app/pricing) | Plans |
| [Check a shipment](https://niryatiq-six.vercel.app/start) | Product → code → pack (voice and Hindi supported) |
| [Readiness pack](https://niryatiq-six.vercel.app/ship/demo-ramesh) | Documents, flags, ₹ incentives, rule changes, English/Hindi summary |
| [Document check](https://niryatiq-six.vercel.app/documents) | Upload invoice + packing list, find mismatches |
| [Ask the rules](https://niryatiq-six.vercel.app/ask) | Cited answers, or an honest "not found" |
| [My shipments](https://niryatiq-six.vercel.app/shipments) · [Sources](https://niryatiq-six.vercel.app/sources) | Saved packs · every source we cite |

## Test it yourself in 5 minutes

| # | Do this | You should see |
|---|---|---|
| 1 | Open [Check a shipment](https://niryatiq-six.vercel.app/start), press **Fill the form** under Ramesh, then **Find my tariff code** | `6109.10.00` with reasons and a confidence bar |
| 2 | Type `सूती टी-शर्ट, निटेड` as the product (or tap **Speak**) | "Understood as: Cotton T-shirt, knitted", same code |
| 3 | Press **Build my readiness pack** | Rows stream in: documents, watch-outs, ₹ incentives, each with a source chip |
| 4 | On the pack, switch **हिन्दी**, press **Read aloud** | Summary in Hindi with the same figures |
| 5 | Look at **Rule changes that affect this pack** | UK CETA and Export Promotion Mission for the UK corridor; CBAM for Germany |
| 6 | Open [Document check](https://niryatiq-six.vercel.app/documents), press **Use demo files with mistakes** | 3 findings: HS code, quantity, weights |
| 7 | Press **Use clean demo** | The documents agree |
| 8 | Open [Ask](https://niryatiq-six.vercel.app/ask), tap a suggested question | Short answer, tool steps, source chips |
| 9 | Ask `What is the GDP of Brazil?` | "Not found in our sources". It refuses to guess |
| 10 | Press the sun/moon icon in the header | Light and dark themes (light is the default) |

## Measured, and what is not

| Check | Result |
|---|---|
| HS classification eval | 25 / 25 correct |
| Golden checklists (2 corridors) | documents, flags and ₹ match to ₹1 |
| Rules / sources | 20 rules, 24 sources, no dangling citations |
| Accessibility | axe WCAG A/AA clean on every page, light and dark |
| Mobile | no sideways scroll on any page |
| Prompt-injection | screened by Llama Prompt Guard; input treated as data |
| **Incentive rates** | **Some are marked "Illustrative" until checked against the live schedule** |
| **Coverage** | 18 tariff lines, 2 demo corridors (UK, Germany). Not the full tariff |

## Tech

Next.js 16 (App Router) · TypeScript · Tailwind v4 · shadcn + Magic UI + 21st.dev components · motion · Groq (gpt-oss-120b / 20b, Prompt Guard 2) · zod · MiniSearch (BM25) · json-logic · unpdf · Vitest · Playwright + axe · Vercel.

## Run locally

```bash
pnpm i
cp .env.example .env     # set GROQ_API_KEY; LLM_MODE=fixture runs with no key
pnpm dev                 # http://localhost:3000
pnpm test                # 42 unit tests
pnpm build && pnpm e2e   # 62 browser tests
```

## Layout

`data/` reviewed rules, rates, sources · `src/lib/engine` rules engine · `src/lib/llm` guarded LLM client with fixtures · `src/lib/docs`, `chat`, `hs` features · `src/components` UI · `e2e/`, `tests/` · `docs/` plan, architecture, decisions.

## Credits

21st.dev component authors · Magic UI · shadcn/ui · Allo and Instrument Serif (OFL) · Paradigm halftone footer · official data from DGFT, CBIC, GOV.UK, EU TAXUD.
