# Hackathon Demo Video Playbook (Claude Code, end to end)

The complete recipe behind the NiryatIQ pitch video: a 2:58, 1080p video with an AI voice-over, made end to end by Claude Code.

Paste this whole file into a new Claude Code session, add your new project's details in **§0**, and say "make the video". It holds every link and skill that went into the first video, the exact settings, the design system, the animation patterns, and the mistakes to avoid.

- **Reference project on disk:** `~/niryatiq-video/` (Remotion + Python tools)
- **Finished example:** `~/Downloads/NiryatIQ_Pitch_Video.mp4`, also at `docs/pitch/` in https://github.com/Abhishek222983101/niryatiq

---

## 0. Fill this in for a new project

```
PROJECT NAME:        <name>
ONE-LINE PITCH:      <what it does, for whom>
HACKATHON + PS:      <event, problem statement number + exact title>
RULES PAGE:          <url>   (read it: length, format, upload, "team presenting"?)
BROCHURE / PS PDF:   <path>  (quote the PS wording on screen)
DECK:                <path to .pdf and .pptx>
LIVE APP URL:        <url>
REPO:                <url>
DEMO PERSONA(S):     <who, what they ship/do, the numbers that must appear>
TEAM:                <names, lead>
VOICE:               Fish Audio voice id (default below) · language/accent
HARD LENGTH LIMIT:   <e.g. 2–3 min → aim 2:50–2:58>
SUBMISSION LINKS:    <drive folder / youtube>
```

---

## 1. Every link and skill from the original brief

These are all the references given for the first video, with what each one turned out to be and how much it was used.

### 1.1 Links given in the brief

| # | Link | What it is | How it was used |
|---|---|---|---|
| 1 | https://docs.google.com/document/d/1IGTkPBX3wsbeWE9vzVUU5gmUVasMzGb8xnctv3YD-io/edit?usp=drivesdk&ouid=110897400342351178452 | **"TOON Guide"**: a Claude prompt for hand-inked cartoon Shorts (60–90 s, vertical). It covers story shapes, a 6-part prompt, shot rhythm and caption style. | Borrowed the **storytelling arc**: open mid-moment on one real person, then the twist, then the payoff. Also borrowed "one idea per shot" and "the picture changes every ~2–4 s". The vertical cartoon style was **not** used, since a pitch video needs a landscape, product-first look. Read it as text via `/mobilebasic`. |
| 2 | https://docs.google.com/document/d/1N2aEojHhhs98ZokIp56wiGyPBL0v9tG1o7LWWdqOYb8/mobilebasic | **"How to Build a Motion Design Studio" (with Fable 5.2)**: frame-pure rendering, a banned-look list, springs, beat grid, a self-critique loop and -14 LUFS. | Used as the **quality bar**: real product UI only, springs instead of linear fades, no "centred title on gradient" or "everything fades in", contact sheets to review frames before the final render, and the mix mastered to -14 LUFS. |
| 3 | https://milleemd.com/guides/claude-x-remotion/ (the link you pasted had `mcp_token` and `fbclid` tracking parameters, removed here) | **Claude × Remotion** guide by Michael Ly: Remotion as the editor, whisper.cpp word timings, a `remotion-reel` skill, a brand sheet and a storyboard review. | Used the method: Remotion, word-level timing driving the graphics, and the storyboard-before-render habit. The `remotion-reel` skill zip was **not** installed (it's vertical-reel oriented). Skill zip: https://drive.google.com/drive/folders/1G5U_S-XakRNqOxfvH9lk57Ixf7tc9Roa |
| 4 | https://happyzebras.com/director/ (`fbclid` removed). Sub-pages read: `/director/claude.md`, `/director/the-kit`, `/director/narrated-videos`, `/director/captions-and-the-frame`, `/director/the-sound` | **"How to Edit Video Like a Director"** (Happy Zebras, Paul Scrivens): four passes (cut, captions/frame, graphics, sound), TTS narration via Cartesia, and audio standards. Kit by email: https://happyzebras.com/academy | Took the **narration method**: generate each line, transcribe it back against the script, and keep the best take. Took the **audio numbers**: voice around -16 LUFS, mix at -14 LUFS, peaks under -1.5 dB, and music about 20 dB under the voice that rises in the gaps. Took the **caption rule** of a few words at a time with the spoken word lit up. Kit not installed. |
| 5 | https://unstop.com/hackathons/logithon-2026-softlink-global-ltd-1827287?rstatus=1 | Event rules page (JavaScript-rendered: read it with Playwright, since a plain fetch returns an empty page) | Rules: PPT 8–12 slides, a **2–3 min** video covering **methodology, concepts and tech stack**, "a screen recording of the PPT with **team members presenting**", uploaded to YouTube or Drive with a shareable link, and emailed to logithon@softlinkglobal.com. |
| 6 | `file:///home/arch-nitro/Downloads/logitech%20broucher.pdf` | LogiTHON 3.0 brochure | Gave the exact PS #2 wording, which was quoted on screen, plus dates, venue, prize pool and contact (+91 73045 64802). Read with `pdftotext -layout`. |
| 7 | `/home/arch-nitro/Documents/api keys/Fish Audio Api key ` (note the trailing space in the filename) | Fish Audio API key | The TTS script reads the **last token** of this file. **Never print the key.** |
| 8 | `/home/arch-nitro/Downloads/Paradigm_PS2_NiryatIQ.pdf` and `.pptx` | Team deck, 10 slides | Rendered to images with `pdftoppm -r 220 -jpeg` and shown "on stage" with camera zooms and highlight boxes. |
| 9 | https://niryatiq-six.vercel.app | Live prototype | All demo footage was recorded from it with Playwright. |
| 10 | https://github.com/Abhishek222983101/niryatiq | Repo | The video, deck and poster were pushed to `docs/pitch/`, and a README section was added. |
| 11 | https://drive.google.com/drive/folders/14KoE-jebqqSj1hOzOQueRqSFMY1KpmEC | Team Drive submission folder | Linked in the submission email and the README. |

Earlier in the same session, for the **website** (not the video), you also gave:
- a friend's screen recording, `/home/arch-nitro/2026-11-30 23-31-29.mp4`, as scroll and diagram inspiration;
- 21st.dev logins, stored in `~/Documents/api keys/21st dev logins `.

Neither was used for the video.

### 1.2 Skills and tools: what was invoked or used

| Skill / tool | Status | Notes |
|---|---|---|
| **`/exa`** (user skill, `~/.claude-usage/skills/exa/exa.py`) | **Used** | Research queries are listed in §1.3. Command: `python3 ~/.claude-usage/skills/exa/exa.py "<query>" --n 6 --chars 1500 [--domain github.com] [--since YYYY-MM-DD]` |
| **Remotion 4** (`remotion`, `@remotion/cli`, `@remotion/google-fonts`, `@remotion/bundler`, `@remotion/renderer`) | **Used** | Video as React code. Renders 1920×1080 at 30 fps. |
| **Fish Audio TTS API** (`POST https://api.fish.audio/v1/tts`) | **Used** | Model `s2.1-pro-free`, because the paid `s2.1-pro` returned HTTP 402 with no API credit. Voice **"Soham indian 21y guy"** `e521dc95605c4a8b9e9a5a1b7af7b894`. |
| **faster-whisper** (`small` model, cached in `~/.cache/huggingface`) | **Used** | Checks each take against the script and gives word timestamps. |
| **Playwright** (from the app repo, `@playwright/test`) | **Used** | Records the demo through a CDP screencast at 2×, reads the JavaScript-rendered rules page, and renders the read-along PDF. |
| **ffmpeg / ffprobe** | **Used** | Clip encoding, `atempo`, two-pass `loudnorm`, `ebur128`, `blackdetect`/`freezedetect`, contact sheets (`tile`), compression. |
| **Python** (numpy, soundfile, Pillow) | **Used** | Trimming takes, the timeline, synthesised music and sound effects, ducking, the poster. |
| `pdftoppm`, `pdftotext`, `pdfinfo` (poppler) | **Used** | Deck to images, and reading the brochure and deck text. |
| `web-fetch` subagent | **Used** | Read the two Google Docs, the milleemd guide and the Happy Zebras pages. |
| `remotion-dev/skills` (official Remotion agent skills): https://github.com/remotion-dev/skills | Found, **not installed** | `npx skills add remotion-dev/skills` or `npx remotion skills add`. Worth installing next time. |
| Logithon repo design skills (`charles-ux-animation`, `charles-polish`, `charles-unslop`, `impeccable`, `frontend-design`) | Available, **not invoked for the video** | Used earlier for the website. Their motion rules match what was applied here (springs, no fade-everything). |

### 1.3 Research found with `/exa`, for later reference

**Claude and Remotion video skills and guides**
- https://createmotion.io/guides/claude-code-remotion-launch-video/
- https://www.website.show/blog/claude-skills-for-product-videos (6 skills, licences)
- https://motionboard.app/guides/claude-code-video-skills/ (2026 list: hyperframes, Remotion, Motionboard…)
- https://elma.sh/blog/ai-motion-design-skill-claude-code-codex
- https://elma.sh/blog/ai-product-demo-video-strategy
- https://roo.beehiiv.com/p/claude-video-prompts-834f

**Skills on GitHub that make narrated product videos.** These are candidates to try; none were used.
- https://github.com/hoceineel/narrated-product-video (HyperFrames, Gemini TTS, Playwright, word-synced)
- https://github.com/ranguana/walkthrough-video (Playwright recording, per-beat voice-over, captions)
- https://github.com/ajanaku1/demo-video-skill (Remotion, Edge TTS, word-synced captions)
- https://github.com/rune-kit/rune/blob/master/skills/video-creator/SKILL.md (scripts and storyboards)
- https://github.com/Creatify-AI/ai-avatar-video (talking-head avatars)
- HeyGen HyperFrames skills: `npx skills add heygen-com/hyperframes`

**Fish Audio docs**
- TTS endpoint: https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech
- Emotion and pause tags: https://docs.fish.audio/developer-guide/core-features/emotions
- S1 to S2 migration (S1 is retired 31 Dec 2026): https://docs.fish.audio/developer-guide/models-pricing/migrate-from-s1
- Index: https://docs.fish.audio/llms.txt

**Fish voices considered** (all Indian male)

| Voice | Id | Notes |
|---|---|---|
| **Soham indian 21y guy (chosen)** | `e521dc95605c4a8b9e9a5a1b7af7b894` | median pitch about 136 Hz |
| Indian Young Male Voice | `9669b9ff08c944459c29d3064cd5e61b` | about 142 Hz |
| indian | `ce9c96291460478ea6851049cb847d73` | about 117 Hz, deeper |
| Indian English Accent | `c11b3b488f064e1aa22f87c2f1a856d2` | |
| Indian English Fast | `8add0831feb04ddea9fd52b584013940` | |
| Young Male Natural | `a562f778e44d43a5b0896bfad37e1f99` | |

**Writing for the ear (script style)**
- https://www.smartlino.com/journal/write-for-the-ear/
- https://flowspark.com/blog/how-to-write-for-the-ear/
- https://talk2camera.com/en-us/learn/write-a-script-that-reads-well-out-loud/
- https://ffwdmediamentor.com/article-writing-for-the-ear.html
- https://www.gregeschmeyervoice.com/how-to-write-voice-over-script-naturally/
- https://www.willyurman.com/teaching/handouts/Writing_for_the_ear.pdf (NPR, Dan Grech)
- https://instademo.app/blog/how-to-write-a-demo-narration-script-that-sounds-human
- https://videocue.io/guides/writing-a-script-that-voices-like-real-speech
- https://sakura5.app/blog/how-to-write-a-voiceover-script/
- https://ondalabs.app/blog/how-to-write-a-voiceover-script
- https://scriptstorm.ai/blog/how-to-write-conversational-video-scripts-sound-real

**Hackathon demo video advice**
- https://info.devpost.com/blog/6-tips-for-making-a-hackathon-demo-video
- https://hackathon.firsthack.in/blog/how-to-make-a-demo-video.php
- https://aitho.app/guides/hackathon-demo-rehearsal.html
- https://yarmoluk.github.io/hackathon-strategy-guide/chapters/09-demo-and-pitch/

---

## 2. The pipeline at a glance

```
rules + brochure + deck + live app
        │
        ▼
 1. Research & rules check ──► what MUST be covered, the time cap, the format
 2. Story + script (script.json: one line = one visual beat, with a "scene" key)
 3. Voice: Fish TTS per line → best of 3 takes by Whisper similarity → phonetic fixes
 4. Timeline: trim silences, atempo, human gaps → vo.wav + timeline.json (word times)
 5. Footage: Playwright CDP screencast (2×, fake cursor) → one clip per demo beat
 6. Deck: pdftoppm → slide JPEGs (shown "on stage" with camera zooms)
 7. Music + SFX: synthesised in Python, ducked under the VO, loudnorm to -14 LUFS → mix.wav
 8. Remotion scenes driven by word timings → stills contact sheet → fix → full render
 9. QA: duration, LUFS/peak, black/freeze detect, frame-by-frame content check
10. Package: compressed MP4, poster, README section, Drive, submission email
```

### Project layout (`~/niryatiq-video/`)

```
script.json            lines: {id, scene, text (TTS, with tags), check (what Whisper should hear), caption (on-screen spelling)}
tools/tts.py           Fish API call (reads key file, model, speed, wav 44.1k)
tools/gen.py           generate every line once, print durations
tools/takes.py         best-of-N takes per line, scored by Whisper vs "check"
tools/asr.py           Whisper transcript + word timings
tools/timeline.py      trim + atempo + gaps → public/vo.wav + src/timeline.json
tools/music.py         score + SFX + ducking + 2-pass loudnorm → public/mix.wav
tools/stills.mjs       render chosen frames as JPEG stills (bundle + renderStill)
public/rec/*.mp4       demo clips (2880×1620)   public/deck/s-XX.jpg   public/fonts/
src/theme.ts           colours, fonts, timeline helpers (wf, SCENES, sp, keys, lin)
src/parts.tsx          Ground, Chrome (chapters + progress), Captions, Browser, Slide
src/scenes/*.tsx       Story/Chaos/Numbers/PS · Logo/Landing/Method/Principle/Stack · Demo · Eval/Future/Close
src/Main.tsx           sequences + <Audio src="mix.wav">
```

Recorder for the live app: `~/logithon-2026/tools/record-clips.mjs`. Run it from the app repo so `@playwright/test` resolves.

---

## 3. Story and script

### 3.1 Structure (3:00 cap, aim 2:50–2:58)

| Chapter | Time | Content |
|---|---|---|
| 01 The problem | 0:00–0:41 | One persona's moment ("Meet Ramesh…") → the questions he's stuck on → the rules scattered and changing → one stat from the deck → **the PS wording quoted**, with its keywords lit as spoken |
| 02 Our answer | 0:41–0:54 | Logo reveal → the real landing page |
| 03 How it works | 0:54–1:26 | The deck's method slide walked with camera zooms → a one-line principle card → architecture and tech-stack slide |
| 04 Live prototype | 1:26–2:30 | 9 demo beats in one persistent browser window, with a step rail |
| 05 Proof | 2:30–2:40 | Measured numbers as stat cards, plus an honest scope line |
| 06 What's next | 2:40–2:51 | Roadmap nodes lit as spoken → close card: team, links |

This structure covers everything the rules asked for: PPT overview, methodology, concepts, tech stack, demo, impact and future scope.

### 3.2 Writing rules (writing for the ear)

- **Write like you talk.** Use contractions and join ideas with "and", "so" and "then". **No one- or two-word fragments** ("Understand. Classify. Reason." sounds robotic).
- Keep sentences to about 15–25 words, one idea each, so each fits one breath.
- Add a human touch now and then: "Great news, right?", "Let's see it live.", "Not sure? It asks…"
- **Write numbers as words** ("twenty-five out of twenty-five").
- Budget about **135–145 spoken words per minute** for this voice. Roughly 380–400 words fits 2:55 once the gaps are in.
- **Every on-screen claim must match the footage.** Re-check after recording. The first cut said "three mistakes" while the clip showed four.
- Don't zoom into a deck slide that shows a stale number (the deck said "62 e2e" when 64 was true). Build your own stat card instead.

### 3.3 `script.json` line format

```json
{"id":"L06","scene":"logo",
 "text":"[confident] So, we built Niryat I-Q.",
 "check":"So, we built Niryat IQ.",
 "caption":"So, we built NiryatIQ."}
```

- `text` is what the TTS gets: phonetic spellings plus Fish tags.
- `check` is what Whisper should hear; it's used to score takes.
- `caption` is the correct on-screen spelling.

### 3.4 Pronunciation fixes that worked

| Word | Spell it as | Why |
|---|---|---|
| NiryatIQ | `Niryat I-Q` | stops it being read as one blended word |
| LogiTHON | `Logi-thon` | |
| Logi-Sys | `Logi Sys` | |
| RoDTEP / RoSCTL | rephrase ("two schemes he can't claim together") | acronyms garbled; the screen shows the names anyway |
| HS codes like 6109.10.00 | "the exact HS code" | the screen shows the digits |

Whisper still mishears Indian names ("Tirupur", "Neriat"). That's an ASR limit, not the voice, so accept any take scoring ≥ 0.8 similarity.

---

## 4. Voice (Fish Audio)

### 4.1 Call

```python
POST https://api.fish.audio/v1/tts
headers: Authorization: Bearer <key>, Content-Type: application/json, model: s2.1-pro-free
body: {text, reference_id: "e521dc95605c4a8b9e9a5a1b7af7b894", format:"wav", sample_rate:44100,
       latency:"normal", temperature:0.7, top_p:0.7, prosody:{speed:1.07, normalize_loudness:true}, normalize:true}
```

- **Model.** `s2.1-pro` (paid) returns 402 without API credit. `s2.1-pro-free` worked well. Add credit if you want the paid model.
- **Tags (S2 uses square brackets).** `[break]` gives a short pause and `[long-break]` a longer one. Emotions include `[confident]`, `[excited]` and `[curious]`, up to 3 per sentence. Use them **sparingly**: one `[break]` per long line, where a person would breathe.
- **`prosody.speed`** barely changes length. Control runtime with `atempo` instead (§5).

### 4.2 Best-of-N takes (`tools/takes.py`)

1. For each line, generate **3 takes**.
2. Transcribe each with faster-whisper `small` (`language="en"`, beam 5).
3. Score it as difflib similarity between the normalised `check` text and the transcript.
4. Keep the best take.

Re-take any line that scores below about 0.85, or whose transcript shows a wrong word.

- **PyAV bug:** faster-whisper failed on `av.open(..., metadata_errors)`. Load audio with soundfile, resample to 16 kHz with numpy, and pass the array instead.
- **Offline models:** run with `HF_HUB_OFFLINE=1` to use the models already cached in `~/.cache/huggingface` (base, small, medium, large-v3).

---

## 5. Timeline (`tools/timeline.py`)

- **Trim** each take where the envelope crosses 0.008, keeping 30 ms before and 100 ms after, with 12 ms fades.
- **Speed:** `atempo=1.045` on every take (pitch-preserving; under 5% is inaudible). This was the lever that brought 187 s down under 180 s.

**Gaps**

| Setting | Value |
|---|---|
| `LEAD_IN` | 0.7 s |
| between lines in the same scene | 0.26 s |
| when the picture changes | 0.5 s |
| per-line overrides | logo 0.45, landing 0.5, principle 0.4, demo start 0.6, eval 0.65, close 0.6 |
| `TAIL` | 2.0 s hold on the end card |

**Captions get correct spelling and accurate timing.** Caption words come from the script, and their times come from Whisper, matched with difflib. Unmatched words are interpolated between their neighbours.

**Output**
- `public/vo.wav`
- `src/timeline.json`: `{fps, total, frames, lines:[{id, scene, start, dur, words:[{w,s,e}]}]}`

**Scene boundaries:** each scene starts 0.42 s before its first word, so the picture changes just before the voice.

---

## 6. Recording the live app (`tools/record-clips.mjs`)

- **Capture.** Viewport 1440×810 with `deviceScaleFactor: 2`, recorded through **CDP `Page.startScreencast`** (JPEG quality 92, max 2880×1620, every frame).
  - Playwright's built-in `recordVideo` is blurry (low-bitrate VP8), so don't use it for final footage.
- **One clip per beat.** Get the page ready off-camera, then start the screencast for each beat.
- **Frames to video.** Write each frame with its timestamp, build an ffmpeg concat list with real durations, then encode: `fps=30, lanczos 2880×1620, libx264 -crf 16 -preset slow`.
- **Fake cursor.** Inject a black arrow with a white outline and soft shadow, plus a blue click ring that grows on mousedown. Store its position in `sessionStorage` so it survives page loads.
- **Human motion.** Move the mouse along an ease-out cubic path over about 600 ms, wait 180 ms, then press (70 ms down). Scroll with an in-page `requestAnimationFrame` loop; a per-frame `evaluate` is jerky and slow. Type at 45–110 ms per character.

**Gotchas**
- **Stale first frame.** The first screencast frame can be stamped seconds early. Clamp it: `if (frames[0].t < t0) frames[0].t = t0`.
- **Doubled last frame.** The concat demuxer doubles the last frame's hold. Harmless, since you trim in Remotion.
- **Duplicate matches from cached pages.** With Next.js `cacheComponents`, the previous page stays in the DOM, so locators match twice. Use `getByRole(..., { exact: true })`, `getByLabel(..., { exact: true })` and `.filter({ visible: true })`.
- **Seeded demo data.** Use the shipment that has the tested demo data. The faulty-docs set gives 3 findings on Ramesh's shipment and 4 on Priya's.
- **Check every clip.** Make a contact sheet (`fps=1.2, scale=480, tile=8x1`) and **read the content**: counts, totals, labels.

---

## 7. Design system (pitch video)

### 7.1 Colours and type

- **Colours**
  - Ink `#0d0e0b` (dark stage) and ink-2 `#161714`
  - Text `#f2f2ee`, muted at 58% and faint at 32%
  - Hairlines at 9% and 16% white
  - **One accent: lime `#cfff0d`**, sampled from the team deck so the slides and motion scenes feel like one piece
  - Paper `#f4f4ef` for cards
- **Type:** one family per role.

| Role | Font | Size | Notes |
|---|---|---|---|
| Headlines | **Allo** (the app's variable grotesk) | 84–230 px | weight 600–650, tracking -0.035 to -0.05em |
| Asides | **Instrument Serif italic** | 36–50 px | emotional lines and taglines |
| Labels | **IBM Plex Mono** | 17 px | uppercase, tracking 0.06–0.12em, chapter tags and step numbers |
| Captions | Allo 500 | 34 px | bottom-centred, soft text-shadow |

Fonts load through `@remotion/google-fonts` (Instrument Serif, IBM Plex Mono). Allo is loaded locally with `@font-face` and `delayRender`/`continueRender` until `document.fonts.load()` resolves.

### 7.2 Persistent chrome

- **Ground.** A dotted grid (28 px, about 7.5% white), drifting 0.12 px per frame, with a radial mask and a vignette.
- **Chapter label** top-left, e.g. `■ 03 HOW IT WORKS`, where the lime square springs on each chapter change. **Event tag** top-right: `NIRYATIQ · LOGITHON 3.0 · PS #2`. The event tag is hidden during the demo so the step title can sit there.
- **Progress rule.** A 2 px line at the bottom, filling lime at 55% opacity.
- **Captions.**
  - Phrases break at punctuation once a phrase passes 18 characters, at a pause over 0.32 s once it passes 10, or at 44 characters at most.
  - Upcoming words show at 38% opacity, and each word turns fully white as it's spoken.
  - Captions are hidden on the logo, principle and close cards, where the big type *is* the line.

### 7.3 Banned looks (from Doc 2, and they hold up)

- A centred title on a gradient
- **Everything** fading in. Use a mask-rise (text slides up from `overflow:hidden`), a spring scale, or stroke-draws.
- Glows on UI, generic particle bursts, corner labels and frame borders as decoration, emoji
- More than one accent colour
- Product UI drawn from imagination. Use only **real recorded UI** and **real deck slides**.

---

## 8. Animation patterns (Remotion)

**Springs everywhere.** `sp(frame, at, {damping:22, stiffness:140, mass:0.9})`.

| Spring | damping | stiffness |
|---|---|---|
| default | 22 | 140 |
| text rises | 20 | 120 |
| bouncy stamps and dots | 11–14 | 150–160 |
| big panels | 22–24 | 100–110 |

**Timing comes from the voice.** `wf(lineId, k)` returns the frame where word *k* starts, by index or by word prefix (`wf("L01","london")`). Every reveal is tied to a spoken word, never to a hand-picked second.

**Rise reveal.** The text sits in an `overflow:hidden` span and its inner element moves `translateY(105% → 0)` on the spring. Headlines reveal word by word on the word timings.

**Camera on slides and clips.** Scale with `transformOrigin` at the focus point. The focus stays put while the rest grows, so you never see past the frame edge.
- Keyframes are `[progress or frame, scale, fx, fy]`, eased with `bezier(.65,0,.35,1)` (in-out).
- Typical zooms are 1.2–1.4 on UI and 1.8–2.0 on slides.
- **Put the origin near the region's far edge**, so the region stays inside the frame after scaling.

**Highlight box on slides.** A dark 3 px border plus a 6 px lime ring (`box-shadow`), springing in from 1.06× and leaving with an 8-frame fade. Draw it in slide coordinates, inside the zoomed layer.

**Demo stage.**
- One persistent `Browser` component: a 1480 px wide window with traffic lights and a URL pill reading `niryatiq-six.vercel.app`.
- Clips swap inside it with a **9-frame crossfade**.
- Each clip runs with `playbackRate = clamp((out-in)/sceneSeconds, 0.9, maxRate≈1.45–1.6)`.
- Each clip has its own camera path.
- A step rail on the left (`01–09`, with the active step lime and longer) and a step title at the top right.

**Scene transitions.** Each scene fades out over its last 9–12 frames, while its inner elements arrive on springs. A soft air swish (filtered noise) peaks about 0.42 s before each new section's first word.

**Specific moves that landed**
- **Route arc.** The Tiruppur to London arc draws with `strokeDashoffset` on the word "buyer", and a lime dot travels it. A purchase-order card drops in on "five thousand". A lime check stamp springs in on "Great news".
- **Questions.** The phase blurs back (blur 6 px, x −40) as three big questions rise, with the last one in lime.
- **Paper pile.** Real source titles fall in a staggered pile, then spread apart on "scattered". A 2026 timeline line fills and lights 4 dated rule changes on "changed four times".
- **PS quote.** The problem-statement quote has keywords whose lime underline grows (`background-size` 0→100%) as each is spoken.
- **Logo.** Letters spring in one by one, with "IQ" in lime. A gradient hairline expands and the serif tagline follows. A soft 55 Hz thump plus shimmer sits under the hit.
- **Stat cards.** Numbers count up on their spoken word ("twenty-five" → 25/25), and the top border turns lime.
- **Roadmap.** Nodes light on their spoken words while a lime line fills across.

---

## 9. Music and sound (`tools/music.py`): original, so no licence risk

**Score**
- D major at 84 BPM, 2-bar chords: Dmaj9 → Bm11 → Gmaj7 → A6sus4, resolving on D at the close.
- **Pad:** 5 voices × 3 detunes (±0.07 semitone), 5 harmonics each, attack 1.4 s and release 1.6 s, FFT low-pass at 1.4 kHz.
- **Sub bass:** a sine on the chord root.
- **Pluck arpeggio** in 8ths (sine plus a 2nd harmonic, decay ×5.5). It **enters at the logo reveal**, so the story stays intimate and the product lifts the energy.

**Dynamics**
- 0.55 under the story, 0.75 for the chaos section, 1.0 from the logo, 0.9 at the close.
- 2.5 s fade-in and 3 s fade-out.

**Reverb.** Convolution with a 2.6 s exponential-noise impulse response, mixed at 0.75 dry / 0.35 wet.

**Ducking.** An envelope follower on the voice (50 ms window), smoothed with a 0.5 s Hann window, cuts the music by up to 55% while words are spoken. It **rises in the gaps**.

**Master**
- Two-pass `loudnorm=I=-14:TP=-1.5:LRA=9` (`linear=true`), 48 kHz stereo.
- Verify with `ebur128=peak=true`. The result was **I -14.0 LUFS, peak -1.5 dBFS**.
- Voice averaged about -21 LUFS against a music bed around -33 LUFS. Drop the bed further (factor 0.62 → 0.5) if it feels busy.

---

## 10. QA loop (do it before calling it done)

1. **Stills first.** Run `node tools/stills.mjs` to render about 26 frames at 0.5 scale (2–3 per line, chosen from the word timings). Tile them with `ffmpeg … tile=4x4` and **look**: overlaps, crops, text off the frame, wrong numbers, stale slides.
2. **Fix, then render the whole thing.**
   ```bash
   npx remotion render src/index.ts Main out/video.mp4 --concurrency=8 --crf=18
   ```
   That took about 7 minutes for 3 minutes of video.
3. **Measure**
   - `ffprobe` the duration (it must be under the cap).
   - `ebur128` for loudness.
   - `blackdetect=d=0.3`, plus `freezedetect=n=0.002:d=2.5` (holds over 4–5 s mean the scene needs a new beat).
4. **Contact sheet** at `fps=1/4, tile=9x5` over the full video.
5. **Sync.** It holds by construction: one timeline drives both the audio and every reveal. Still spot-check the frames where a number is spoken.
6. **A human must listen once.** Claude can't hear audio; it checks the voice only through transcripts and loudness.

Issues the first version's checks caught: a clip showing 4 findings against "three mistakes", deck slide text overlapping a title, cards drifting off the top edge, and a too-loud background slide.

---

## 11. Packaging and submission

- **GitHub copy:** compress with `-c:v libx264 -crf 24 -preset slow -c:a aac -b:a 160k -movflags +faststart`. That took 50 MB down to 25 MB (GitHub warns above 50 MB and blocks above 100 MB).
- **Poster:** the close-card frame plus a lime pill reading "▶ Watch the pitch · 2:58", drawn with PIL using NotoSans (PIL can't read woff2).
- **README:** a "🎬 Pitch video and deck" section with the poster, a links table (MP4, Drive, PDF, PPTX) and a **chapter table with timestamps**. Add the anchor to the top link row.
- **Inline playback:** a video in the repo usually won't play inline. Upload the MP4 to a GitHub issue or comment, then use the `user-attachments` URL.
- **Drive:** set "Anyone with the link → Viewer", then test in an incognito window.
- **Email:** subject `<Event> – Round 1 Submission – <Team> (Problem Statement #N)`. Links first (Drive, live app, code), then a short prose overview, the team, and a sign-off. Attach the PPTX and PDF.

---

## 12. Gotchas from the first run

- **Rules vs AI voice.** Many hackathons ask for "team members presenting". An AI voice-over is a judgement call, so flag it to the team. A fallback is to keep every visual and swap in a human-recorded `vo.wav`; the timeline method works the same, since Whisper times any voice.
- **Disk full** (100%) stopped a Whisper model download. Check `df -h` first, use the cached models, and keep heavy intermediates in `/tmp` (tmpfs).
- **JavaScript-rendered pages.** A plain web fetch returned an empty Unstop page, so read it with Playwright `innerText`.
- **Install from the right folder.** `node` scripts outside a repo can't find `playwright`. Run them from the app repo, or install `@playwright/test`.
- **Remotion downloads its own Chrome Headless Shell** (about 100 MB) on the first render.
- **Remotion warns about mismatched versions** (zod). The render still worked; pin exact versions to silence it.
- **Pacing.** Keep each scene's static hold under about 4 s. Add a zoom, a highlight or a new element every 2–4 s.

---

## 13. One-shot prompt for a new session

```
Read VIDEO-PLAYBOOK.md fully. Then make a pitch video for the project in §0 following it exactly:
1) Read the rules page (Playwright if JS-rendered), the brochure/PS PDF and the deck; list what the
   video MUST cover and the time cap. 2) Write script.json (one line = one beat, scene keys, ear-style,
   ~390 words for 3:00) and show it to me. 3) Fish TTS (voice e521dc95605c4a8b9e9a5a1b7af7b894,
   s2.1-pro-free), best-of-3 takes by Whisper, phonetic fixes. 4) timeline.py → vo.wav + timeline.json,
   under the cap. 5) Record each demo beat from the live app with record-clips.mjs (CDP screencast 2x,
   fake cursor); contact-sheet every clip and check the numbers match the script. 6) Deck → JPEGs.
   7) music.py → mix.wav at -14 LUFS / -1.5 dBTP. 8) Remotion scenes using the design system and
   animation patterns in §7–8, every reveal on a spoken word. 9) Stills sheet → fix → full render →
   QA (§10). 10) Package (§11). Never print API keys. Copy the final MP4 to ~/Downloads.
```
