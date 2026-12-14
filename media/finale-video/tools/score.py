# Original score for the NiryatIQ finale film: tanpura drone + santoor-like hammered strings + a soft tabla (keherwa) groove,
# shaped to the chapters of src/timeline.json, ducked under the voice, mastered to -14 LUFS / -1.5 dBTP → public/mix.wav
# Everything is synthesised here (no samples, no licence questions).
import json, subprocess
import numpy as np, soundfile as sf

SR = 44100
T = json.load(open("src/timeline.json"))
DUR = T["total"]; N = int(DUR * SR); t = np.arange(N) / SR
rng = np.random.default_rng(11)
SA = 146.83  # D3 = Sa

def hz(semi, base=SA): return base * 2 ** (semi / 12)
def fft_lp(x, fc, slope=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / fc) ** (2 * slope)); return np.fft.irfft(X, len(x)).astype(np.float32)
def fft_hp(x, fc, slope=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** (2 * slope)); return np.fft.irfft(X, len(x)).astype(np.float32)
def put(buf, at, sig, gain=1.0):
    a = int(at * SR)
    if a >= N or a + len(sig) <= 0: return
    s0 = max(0, -a); a = max(0, a); b = min(N, a + len(sig) - s0)
    buf[a:b] += (sig[s0:s0 + b - a] * gain).astype(np.float32)

# ---------------------------------------------------------------- instruments
def tanpura(f, dur=5.5):
    n = int(dur * SR); tt = np.arange(n) / SR; y = np.zeros(n)
    for h in range(1, 26):
        amp = 1 / h ** 0.75
        bloom = 1 - np.exp(-tt / (0.02 + 0.045 * h))             # jawari: upper partials swell in after the pluck
        dec = np.exp(-tt * (0.55 + 0.04 * h))
        beat = 1 + 0.25 * np.sin(2 * np.pi * (0.35 + 0.05 * h) * tt + rng.uniform(0, 6))
        y += amp * bloom * dec * beat * np.sin(2 * np.pi * f * h * (1 + 0.0004 * h) * tt + rng.uniform(0, 6))
    return (y / 6).astype(np.float32)

def santoor(f, dur=2.2, vel=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR; y = np.zeros(n)
    for det in (-0.0009, 0.0009):                                  # paired strings, slightly apart → shimmer
        for h in range(1, 11):
            fh = f * h * np.sqrt(1 + 0.00025 * h * h) * (1 + det)
            y += (1 / h ** 1.15) * np.exp(-tt * (1.6 + 0.9 * h)) * np.sin(2 * np.pi * fh * tt + rng.uniform(0, 6))
    k = int(0.006 * SR); click = rng.standard_normal(k) * np.exp(-np.arange(k) / (0.0012 * SR)) * 0.25
    y[:k] += click
    return (vel * y / 5).astype(np.float32)

def bayan(f0=88, f1=66, dur=0.6, glide_up=False):
    n = int(dur * SR); tt = np.arange(n) / SR
    f = (f1 + (f0 - f1) * np.exp(-tt * 9)) if not glide_up else (f0 * 0.8 + (f0 * 0.35) * (1 - np.exp(-tt * 6)))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-tt * 5.5) * 0.9).astype(np.float32)

def dayan(f0=hz(12), dur=0.35, ring=7.0):                          # tuned to Sa: harmonic membrane (syahi)
    n = int(dur * SR); tt = np.arange(n) / SR; y = np.zeros(n)
    for h, a in zip([1, 2, 3, 4, 5], [1, .55, .35, .22, .12]):
        y += a * np.sin(2 * np.pi * f0 * h * tt) * np.exp(-tt * ring * (1 + 0.35 * h))
    k = int(0.004 * SR); y[:k] += rng.standard_normal(k) * 0.3
    return (y * 0.5).astype(np.float32)

def ka(dur=0.08):
    n = int(dur * SR); tt = np.arange(n) / SR
    return (fft_lp(rng.standard_normal(n).astype(np.float32), 1800) * np.exp(-tt * 60) * 0.5).astype(np.float32)

def kick(dur=0.5):
    n = int(dur * SR); tt = np.arange(n) / SR; f = 46 + 70 * np.exp(-tt * 30)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 7)).astype(np.float32)

def shaker(dur=0.09):
    n = int(dur * SR); tt = np.arange(n) / SR
    return (fft_hp(rng.standard_normal(n).astype(np.float32), 6000) * np.sin(np.pi * np.minimum(1, tt / dur)) * 0.35).astype(np.float32)

def pad(freqs, dur):
    n = int(dur * SR); tt = np.arange(n) / SR; y = np.zeros(n)
    e = np.minimum(1, tt / 1.6) * np.minimum(1, (dur - tt) / 1.8)
    for f in freqs:
        for det in (-0.004, 0, 0.004):
            for h in range(1, 7): y += np.sin(2 * np.pi * f * (1 + det) * h * tt + rng.uniform(0, 6)) / h ** 1.4
    return (fft_lp((y * e).astype(np.float32), 1100) / 18).astype(np.float32)

# ---------------------------------------------------------------- the map of the film
st = {}
for l in T["lines"]: st.setdefault(l["scene"], l["start"])
def at(s): return st[s]
logo, agents, principle = at("logo"), at("agents"), at("principle")
demo = at("d-drop"); call = at("d-call"); xport = at("xport"); proof = at("proof"); close = at("close")
cost = at("cost"); ps = at("ps")

BPM = 92; beat = 60 / BPM
drone = np.zeros(N, np.float32); strings = np.zeros(N, np.float32); perc = np.zeros(N, np.float32); bed = np.zeros(N, np.float32); fx = np.zeros(N, np.float32)

# tanpura cycle Pa Sa Sa Sa(low) all the way through, from 0.3 s
s = 0.3; cyc = [hz(-5), hz(0), hz(0), hz(-12)]; i = 0
while s < DUR - 1.0:
    put(drone, s, tanpura(cyc[i % 4]), 0.55 if i % 4 != 3 else 0.7); s += 1.15; i += 1

# pentatonic (Bhupali-like: S R G P D) over three octaves
SC = [0, 2, 4, 7, 9]
def note(k):  # k-th step of the pentatonic from D3
    o, d = divmod(k, 5); return hz(SC[d] + 12 * o)

# 1) the story: a few unhurried santoor phrases with space between them (0 → ps)
phrases = [[7, 6, 5, 3], [5, 6, 7, 8, 7], [8, 7, 6, 5, 4, 5]]
s = 1.2; p = 0
while s < ps - 1.5:
    for j, k in enumerate(phrases[p % 3]): put(strings, s + j * beat * 0.75, santoor(note(k), 2.6, 0.8 - 0.05 * j))
    s += len(phrases[p % 3]) * beat * 0.75 + 3.2; p += 1
# a low, uneasy pad under the cost line (minor colour: Bm then G), lifting at the PS quote
put(bed, cost - 0.6, pad([hz(-3), hz(2), hz(7)], ps - cost + 1.2), 0.9)
put(bed, ps - 0.3, pad([hz(-7), hz(0), hz(4)], logo - ps + 0.8), 0.8)

# 2) the reveal: a santoor sweep up into the name, a low thump on it
run = [note(k) for k in range(0, 16)]
for j, f in enumerate(run): put(strings, logo - 0.62 + j * 0.036, santoor(f, 1.8, 0.55 + 0.02 * j))
n = int(1.6 * SR); tt = np.arange(n) / SR
put(fx, logo, (0.5 * np.sin(2 * np.pi * 52 * tt) * np.exp(-tt * 5)).astype(np.float32))

# 3) from the name to the end: hammered arpeggios over a four-chord walk (D, Bm, G, A), 8ths with santoor-style repeats
chords = [[0, 4, 7, 12, 16], [-3, 2, 7, 9, 14], [-7, 0, 4, 7, 12], [-5, 2, 4, 9, 14]]
pat = [0, 2, 1, 3, 2, 4, 3, 2]
bar = 8 * beat / 2
s = logo + 0.2; b = 0
while s < close + 0.5:
    ch = chords[b % 4]
    put(bed, s, pad([hz(ch[0] - 12), hz(ch[1]), hz(ch[2])], bar + 1.6), 0.55)
    for j, q in enumerate(pat):
        tj = s + j * beat / 2
        if tj >= close + 0.5: break
        v = 0.55 if j % 2 else 0.75
        put(strings, tj, santoor(hz(ch[q] + 12), 1.4, v))
        if j in (2, 6) and principle < tj: put(strings, tj + beat / 4, santoor(hz(ch[q] + 12), 0.9, v * 0.5))  # the tremolo flick
    s += bar; b += 1

# 4) the groove: keherwa (dha ge na ti | na ka dhi na) from the demo, fuller from the call, resting under the close
bols = ["dha", "ge", "na", "ti", "na", "ka", "dhi", "na"]
s = demo - 0.1; m = 0
while s < close - 0.3:
    bol = bols[m % 8]; g = 0.8 if s < call else 1.0
    if bol in ("dha", "dhi"): put(perc, s, bayan(92, 68), 0.75 * g); put(perc, s, dayan(ring=4.5 if bol == "dhi" else 7), 0.55 * g)
    if bol == "ge": put(perc, s, bayan(80, 62, glide_up=(m % 16 == 1)), 0.6 * g)
    if bol == "na": put(perc, s, dayan(), 0.5 * g)
    if bol == "ti": put(perc, s, dayan(hz(19), 0.2, 12), 0.35 * g)
    if bol == "ka": put(perc, s, ka(), 0.7 * g)
    if m % 4 == 0 and s > call - 0.2: put(perc, s, kick(), 0.55)        # a modern floor under the last third
    put(perc, s + beat / 2, shaker(), 0.22 * g)
    s += beat; m += 1
# agents + principle get a light pulse (only the bayan on 1 and 5) so the explainer moves without crowding the voice
s = agents; m = 0
while s < demo - 0.4:
    if m % 4 == 0: put(perc, s, bayan(84, 64), 0.45)
    put(perc, s + beat / 2, shaker(), 0.12)
    s += beat; m += 1

# 5) the close: a slow descent to Sa, the drone rings out
for j, k in enumerate([12, 11, 10, 8, 7, 5]): put(strings, close + 0.4 + j * beat * 0.7, santoor(note(k), 3.2, 0.75))

# ---------------------------------------------------------------- chapter dynamics
def ramp(x0, x1, v0, v1): g = np.clip((t - x0) / max(1e-3, x1 - x0), 0, 1); return v0 + (v1 - v0) * g
dyn = np.full(N, 0.6, np.float32)
dyn = np.where(t > cost - 0.5, ramp(cost - 0.5, cost + 1.5, 0.6, 0.75), dyn)
dyn = np.where(t > logo - 0.7, ramp(logo - 0.7, logo + 0.3, 0.75, 1.0), dyn)
dyn = np.where(t > demo - 0.5, ramp(demo - 0.5, demo + 1.0, 1.0, 0.9), dyn)
dyn = np.where(t > close - 0.5, ramp(close - 0.5, close + 1.5, 0.9, 1.0), dyn)
music = (0.5 * drone + 0.9 * strings + 0.8 * perc + 0.7 * bed) * dyn
music *= np.clip(t / 2.0, 0, 1) * np.clip((DUR - t) / 3.0, 0, 1)

# room: a short hall on the music bus
ir_n = int(2.2 * SR); ir = rng.standard_normal(ir_n).astype(np.float32) * np.exp(-np.arange(ir_n) / SR * 2.8)
ir = fft_lp(ir, 6000); ir /= np.abs(ir).sum() / 5
L = 1 << int(np.ceil(np.log2(N + ir_n)))
wet = np.fft.irfft(np.fft.rfft(music, L) * np.fft.rfft(ir, L), L)[:N].astype(np.float32)
music = 0.8 * music + 0.3 * wet

# transitions: a soft air swish into each chapter, ticks are added by the edit list below
chap = [ps, logo, agents, demo, xport, proof, close]
for c in chap:
    n = int(0.6 * SR); x = np.linspace(0, 1, n)
    put(fx, c - 0.48, fft_lp(rng.standard_normal(n).astype(np.float32), 2400) * (np.sin(np.pi * x) ** 3) * 0.06)
for c in json.load(open("src/ticks.json")) if __import__("os").path.exists("src/ticks.json") else []:
    n = int(0.05 * SR); tt = np.arange(n) / SR
    put(fx, c, (np.sin(2 * np.pi * 1760 * tt) * np.exp(-tt * 90) * 0.08).astype(np.float32))
put(fx, at("d-call"), np.zeros(1, np.float32))

# ---------------------------------------------------------------- duck under the voice, master
vo, sr = sf.read("public/vo.wav", dtype="float32"); vo = vo[:N] if len(vo) >= N else np.pad(vo, (0, N - len(vo)))
w = int(0.05 * SR); venv = np.convolve(np.abs(vo), np.ones(w) / w, "same")
active = (venv > 0.01).astype(np.float32); h = np.hanning(int(0.5 * SR)); sm = np.convolve(active, h / h.sum(), "same")
duck = 1.0 - 0.6 * np.clip(sm * 1.4, 0, 1)
BED = 0.5
mix = vo + music * duck * BED + fx
sf.write("/tmp/claude-1000/s/170350277957/scratchpad/premix.wav", np.stack([mix, mix], 1), SR)
sf.write("public/music-only.wav", np.stack([music, music], 1) * 0.5, SR)
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "/tmp/claude-1000/s/170350277957/scratchpad/premix.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
js = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
af = f"loudnorm=I=-14:TP=-1.5:LRA=9:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/claude-1000/s/170350277957/scratchpad/premix.wav", "-af", af, "-ar", "48000", "public/mix.wav"], check=True)
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "public/mix.wav", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print(r[r.rindex("Summary"):].replace("\n", " ")[:300])
