---
doc: judge-qa
purpose: Short honest answers to the questions judges will ask. Numbers come from report files only.
last_updated: 2026-12-12
---
# Judge Q&A (finale)

| Question | Answer (≤ 40 words) | Proof to open |
|---|---|---|
| Isn't this just OCR? | OCR gives words. We give meaning: which value is the ordered quantity, which document is the authority, where every value sits on the source, and what to fix. | matrix + evidence drawer |
| Isn't this what AI Workbench does? | AI Workbench helps the CHA after files arrive. We work at the exporter, where the data is born, and hand the CHA structured data instead of PDFs, then check what comes back. | /docs Exchange package |
| What if the AI reads a value wrong? | Every value is grounded on the source or flagged. Rules and arithmetic are code. Nothing changes without a human click or one approved action. | grounding % on /proof |
| Can the phone call approve everything? | No. One call approves one pre-computed action, single use, expires in 10 minutes, Twilio signature checked, logged with what was said. | timeline + audit |
| Where is the real ML? | We trained an HS classifier on public customs rulings on our GPU, compared it with baselines and an LLM on rulings it never saw. Charts on W&B, numbers on /proof. | W&B report, model card |
| How does it plug into XportPRO? | Through the same REST API, webhooks and embeddable panel our own screens use. Swapping our shell for XportPRO is a key and a base URL. | /docs, /embed |
| Are the incentive rates right? | Rates with a source are marked verified; others carry a visible verified:false badge and are listed on /trust. | /trust |
| Does it file the shipping bill? | No. The CHA files. We prepare the data and declarations, and check their checklist against your verified record. | CHA sheet |
| What does it cost to run? | Groq free tier for the demo; about $0.09 per phone call; Neon and Vercel free plans. | ARCH §17 |
| Is my data safe? | Demo data only. Secrets in env, append-only audit, allow-listed email, calls only to the owner's number. | THREAT-MODEL |
