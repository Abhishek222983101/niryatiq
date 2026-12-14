---
doc: build-inputs
status: DECIDED (12 Dec 2026, night): the owner delegated these choices ("do whatever you think"); verified on this laptop
---

# Build inputs: AI, phone call, email, database, team

Everything here was **checked on this laptop tonight**. Secrets were never printed, only variable names.

## 0. Correction
The Xport-Pro lifecycle PDF was written by **our teammate**, not the organisers. Docs 11/12, sources, the session log and memory are corrected. We keep its stage map as our spine because it matches XportPRO's real modules. The judges' spec is the PS (doc 09).

---

## 1. AI model: what "reading scanned documents" means

**Plain words:**
- Typed PDFs and Excel files contain real text, so code reads them directly. **No AI needed, 100% exact.**
- A **photo or scanned PDF is just a picture**. To read it, the AI must be able to *see*: a "vision" model.

**What we have (checked):**
- Groq keys: `GROQ_API_KEY` and `GROQ_API_KEY_2` in `~/.config/voight/groq.env`.
- The account lists 11 models, including:

| Job | Model | Why |
|---|---|---|
| Read photos/scans → JSON | `qwen/qwen3.8-27b` | Groq docs: multimodal (text + image), JSON mode, tool use, 131k context, 3 images/request, 2,048 tokens per image |
| Explain findings, question → filter, email drafting | `openai/gpt-oss-120b` | Strongest text model on the account |
| Voice notes (optional) | `whisper-large-v3-turbo` | Speech to text |
| Word boxes on scans (evidence box) | **Tesseract 5.5.3** (installed locally, `eng`) | Free, offline; gives each word's position so we can draw the glowing box and check that the value really is on the page |

**Live probe (one call, tonight):**
- I sent a deliberately blurred, tilted fake invoice photo.
- `qwen/qwen3.8-27b` returned clean JSON in one shot. It got invoice no., buyer, HS, qty, UQC, price, total, gross weight, Incoterm and port right.
- It **misread net weight 1,610 as 1,810**. Tesseract misread it the same way.
- **Lesson (now a design rule):** never trust a single read of a picture. Every scanned value is
  1. located on the page (Tesseract box);
  2. cross-checked against the other documents (the packing-list Excel says 1,610 → 🟡 "close match: did you mean 1,610?");
  3. shown with its evidence box so a human can see it.
- This probe is a real, honest demo moment: "a single AI read gets this wrong; NiryatIQ catches it."

**Limit to plan around:** the free tier on this key allows **8,000 tokens per minute** (response headers). That is about 2–3 image reads a minute per key.
- Typed PDFs and Excel use no AI at all.
- Results are **cached by file hash** (the same file is never read twice).
- Two keys are rotated.
- Every demo document has a recorded fixture (`LLM_MODE=fixture`) as backup.

**What I need from you:** nothing is required.
- Optional, recommended before the final demo: upgrade the Groq key to the **Developer (pay-as-you-go) tier** at console.groq.com → Settings → Billing. That raises the per-minute limit, so a live read never stalls. It costs cents for our volume.

---

## 2. Phone call: decided

**Setup found** (`~/.config/voight/twilio.env`; the d3coy code is `server/routes/callme.py`):
- Twilio account type **Full** (not trial, so no trial message plays before the call).
- One Twilio number with voice.
- Safety switches already exist: `CALLS_ENABLED`, `CALL_DRY_RUN`, `CALL_DAILY_CAP` (= 6), `CALL_TO` (your number only).

**Cost** (Twilio India page, Nov 2026):

| Item | Price | Per demo call (~1 min) |
|---|---|---|
| Call to an Indian mobile | $0.0496/min | $0.05 |
| Speech recognition (`<Gather>` speech) | $0.02 per use | $0.02 |
| Neural voice (TTS) | $0.0032 per 100 chars | ≈ $0.02 |
| **Total** | | **≈ $0.09** |

$10 covers ~100 calls. **Budget: at most 15 real calls in total** (≈ $1.35). All development runs in **dry-run** (builds the call, dials nothing, shows the script on screen).

**Decisions:**

| Question | Decision | Why |
|---|---|---|
| Call or not | **Yes**, as the peak of the demo | Real situation: the owner is away from the desk, a cut-off is tomorrow, and the agent's form has errors |
| Language | **Hinglish by default, with live English captions on screen.** A setting offers English or Hindi | Audience has both. Hinglish is how a Tiruppur/Mumbai exporter really talks; captions keep English-only judges with you. A Hindi or English line alone would lose half the room |
| How to answer | **Say it or press it**: "haan, bhej do" / "yes, send", or press **1**. Press **2** = review on screen | Speaking feels natural on stage; the keypad is the fallback if the hall is noisy |
| 4-digit PIN | **No PIN** | Typing a PIN in front of an audience exposes it and adds dead time. Safety instead comes from: only your registered number is dialled; a one-time action ID that expires in 10 minutes; Twilio's request signature checked; one action per call; the decision read back aloud and logged |
| Voice | Amazon Polly **Kajal (neural, Indian English + Hindi)**; fallback **Aditi** (bilingual, used in d3coy) | Natural Indian voice that switches between Hindi and English mid-sentence. **[VERIFY in the first dry-run]** |

**The dialogue** (≈ 40 s; every ₹ amount and name comes from the shipment record, never typed in by hand):

> **NiryatIQ:** "Namaste Ramesh ji, main NiryatIQ bol rahi hoon: London wala shipment, invoice EXP/118.
> Kumar Clearing ki checklist mein do galtiyan hain. Pehli: unit KGS likha hai, PCS hona chahiye. Doosri: RoSCTL claim ki line missing hai, isse ₹{amount} ka refund risk pe hai.
> Cut-off kal subah 10 baje hai. Kya main yeh do corrections Kumar Clearing ko bhej doon?
> Haan bolein, ya 1 dabayein. Screen pe dekhna ho to 2."
>
> **Ramesh:** "Haan, bhej do."
>
> **NiryatIQ:** "Ho gaya. Do corrections Kumar Clearing ko bhej di hain, aur aapke dashboard pe update ho gaya hai. Approval aapke naam se {time} pe record hua. Dhanyavaad!"

- Not understood → "Maaf kijiye, samajh nahi aaya. Bhejne ke liye 1 dabayein."
- No answer or silence → "Koi baat nahi, maine screen pe reminder chhod diya hai." Logged, nothing sent.
- English version: same structure (doc 12 §5).

**What happens on screen during the call:**
- An iPhone mockup shows "Calling Ramesh…", then live captions line by line in Hinglish + English.
- On "haan": the finding turns green, the timeline adds "Approved by phone · 14:32 · speech: 'haan, bhej do'", and the correction email appears in the CHA inbox.

**Technical note:**
- Speech/keypad answers need Twilio to reach our server at a **public web address**. So the call works from the **deployed app** (Vercel).
- On the laptop, a "simulate answer" button stands in for the dry-run.
- d3coy's call used inline TwiML with no webhook. We extend that pattern with `<Gather input="dtmf speech" language="hi-IN">` and a signed action URL.

**What I need from you:** nothing now.
- Before the first real test call, I'll show you the exact script and ask "dial now?". It dials only `CALL_TO` (your number, ending …0110).

---

## 3. Email: decided

**Setup found** (`~/.config/voight/mail.env`): a Gmail demo inbox with an **app password**, IMAP on, plus `MAIL_ONLY_TO` (a filter by recipient address).

**Plan:** reuse that Gmail with **plus-addresses**, so NiryatIQ mail never mixes with Voight mail. Gmail delivers `name+anything@gmail.com` to the same inbox.

| Address | Role in the demo |
|---|---|
| `…+niryatiq@gmail.com` | **Exporter's inbox**: forward the buyer's order email here from your phone (the opening beat) |
| `…+cha@gmail.com` | **Customs agent (Kumar Clearing)**: receives the handoff pack and the corrections; its checklist "comes back" from here |
| `…+buyer@gmail.com` | Buyer: receives the Shipment Advice |

- **Reading:** IMAP over TLS, read-only. While the app is open, it syncs every ~10 s, plus a "Check inbox" button. This works on Vercel without a server running all the time.
- **Sending:** Gmail SMTP with the **same app password** (smtp.gmail.com). The handoff email, corrections and Shipment Advice are sent only to the plus-addresses above (an allow-list in code).
- **WhatsApp** (optional beat): the Twilio WhatsApp sandbox is already configured. A supplier bill photo sent from your phone goes into the same inbox.

**What I need from you (one small thing):** confirm it's fine to reuse that Gmail demo inbox (`p…@gmail.com`).
- If it's a personal inbox, create a fresh Gmail (e.g. a NiryatIQ demo account) with 2-Step Verification + an app password and paste them into a new `~/.config/niryatiq/mail.env`. Same steps as `d3coy-ps02/docs/CHANNELS.md` §2.

---

## 4. Database: decided, Neon

| Option | Verdict |
|---|---|
| **Neon Postgres** | ✅ **Chosen.** The deployed Vercel app needs an online database. It has `pgvector` (meaning search) and full-text search. **Branches**: a `demo` branch we can reset to a clean state before presenting, and a `dev` branch to build on. Free plan |
| Local Postgres | ❌ Vercel can't reach the laptop. It would also mean two setups |

**Checked:**
- Neon access works through the **Neon MCP connection** (5 projects visible: compostiq, bunker, qorescope, kavach, adx; your org; ADMIN).
- The **global `neonctl` CLI is broken** (a module is missing in its npm install). Not needed: I use the MCP connection. Fix if you want it: `npm i -g neonctl@latest`.

**Plan:**
- New project `niryatiq`, region **ap-southeast-1 (Singapore, closest to Mumbai)**.
- Branches `main` (demo) and `dev`.
- Connection string goes into `.env` only.
- Created at the start of the build (with your go).

---

## 5. Team split: one laptop

Everything is built on this laptop by me, one phase at a time.
- **You:** owner, tester and presenter. You answer product questions and approve real calls and emails.
- The build plan (next step: documentation) is written as ordered phases with a "Done when" check each, so progress is always visible.

---

## 6. Checklist: what I need from you

| # | Item | Needed? |
|---|---|---|
| 1 | OK to reuse the Gmail demo inbox (or give a fresh one) | **Yes**, one word |
| 2 | Groq Developer tier (higher limit for live reads) | Optional, recommended before the demo |
| 3 | Say "go" when I create the Neon project | At build start |
| 4 | Say "dial" before each real test call | At test time |

Everything else (Groq keys, Twilio, Neon access, Tesseract, 21st components) is already on this laptop and verified.
