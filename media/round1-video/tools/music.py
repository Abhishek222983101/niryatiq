# Original score + transition sounds, ducked under the VO, mastered to -14 LUFS → public/mix.wav
import json, subprocess
import numpy as np, soundfile as sf

SR = 44100
T = json.load(open("src/timeline.json"))
DUR = T["total"]
N = int(DUR * SR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)

def midi(n): return 440.0 * 2 ** ((n - 69) / 12)
def onepole(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.empty_like(x); s = 0.0
    # vectorised-ish IIR via scipy-free loop on decimated envelope is slow; use FFT lowpass instead
    return x
def fft_lp(x, fc, slope=2):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / fc) ** (2 * slope)); return np.fft.irfft(X, len(x)).astype(np.float32)
def env_ar(n, a, r):
    e = np.ones(n, np.float32); ka = min(n, int(a * SR)); kr = min(n, int(r * SR))
    e[:ka] = np.linspace(0, 1, ka) ** 2; e[-kr:] *= np.linspace(1, 0, kr) ** 1.5; return e

# scene marks
starts = {}
for l in T["lines"]:
    starts.setdefault(l["scene"], l["start"])
logo = starts["logo"]; demo = starts["d-start"]; ev = starts["eval"]; close = starts["close"]

BPM = 84; beat = 60 / BPM; bar = 4 * beat
prog = [  # D major: Dmaj9, Bm11, Gmaj7, A6sus4  (voicings in MIDI)
    [50, 57, 61, 64, 66], [47, 54, 57, 61, 64], [43, 50, 54, 57, 62], [45, 52, 57, 59, 62]]
CH = 2 * bar

pad = np.zeros(N, np.float32); bass = np.zeros(N, np.float32); arp = np.zeros(N, np.float32)
k = 0; s0 = 0.0
while s0 < DUR:
    ch = prog[k % 4] if s0 < close - 0.5 else [50, 57, 62, 66, 69]
    a = int(s0 * SR); b = min(N, int((s0 + CH + 1.2) * SR)); n = b - a
    tt = np.arange(n) / SR; e = env_ar(n, 1.4, 1.6)
    for note in ch:
        for det in (-0.07, 0.0, 0.07):
            f = midi(note + det)
            w = sum(np.sin(2 * np.pi * f * h * tt + rng.uniform(0, 6)) / h ** 1.6 for h in range(1, 6))
            pad[a:b] += (0.035 * w * e).astype(np.float32)
    root = midi(ch[0] - 12)
    bass[a:b] += (0.10 * np.sin(2 * np.pi * root * tt) * e).astype(np.float32)
    # pluck arpeggio from the logo reveal onward (8ths), resting under the close
    if logo - 0.2 <= s0 < close - 0.5:
        pat = [ch[1] + 12, ch[3] + 12, ch[2] + 12, ch[4] + 12]
        for i in range(int(CH / (beat / 2))):
            st = s0 + i * beat / 2
            if st >= DUR: break
            fq = midi(pat[i % 4]); m = int(1.1 * SR); aa = int(st * SR); bb = min(N, aa + m); mm = bb - aa
            ttt = np.arange(mm) / SR
            v = (np.sin(2 * np.pi * fq * ttt) + 0.25 * np.sin(4 * np.pi * fq * ttt)) * np.exp(-ttt * 5.5)
            vel = 0.022 * (1.0 if i % 2 == 0 else 0.7)
            arp[aa:bb] += (vel * v).astype(np.float32)
    s0 += CH; k += 1

pad = fft_lp(pad, 1400)
# section dynamics: intimate story, darker chaos, lift at logo, fuller demo, warm close
def ramp(x0, x1, v0, v1):
    g = np.clip((t - x0) / max(1e-3, x1 - x0), 0, 1); return v0 + (v1 - v0) * g
dyn = np.ones(N, np.float32) * 0.55
dyn = np.where(t > starts["chaos"] - 0.3, ramp(starts["chaos"] - 0.3, starts["chaos"] + 2, 0.55, 0.75), dyn)
dyn = np.where(t > logo - 0.5, ramp(logo - 0.5, logo + 0.8, 0.75, 1.0), dyn)
dyn = np.where(t > close - 0.5, ramp(close - 0.5, close + 2, 1.0, 0.9), dyn)
music = (pad + bass) * dyn + arp
fade_in = np.clip(t / 2.5, 0, 1); fade_out = np.clip((DUR - t) / 3.0, 0, 1)
music *= fade_in * fade_out

# simple reverb on the music bus
ir_n = int(2.6 * SR); ir = rng.standard_normal(ir_n).astype(np.float32) * np.exp(-np.arange(ir_n) / SR * 2.4)
ir = fft_lp(ir, 5000); ir /= np.abs(ir).sum() / 6
L = 1 << int(np.ceil(np.log2(N + ir_n)))
wet = np.fft.irfft(np.fft.rfft(music, L) * np.fft.rfft(ir, L), L)[:N].astype(np.float32)
music = 0.75 * music + 0.35 * wet

# transition sounds: soft air swish into each new section (peak ~0.12 s before the first word)
sfx = np.zeros(N, np.float32)
marks = [starts[s] for s in ["chaos", "numbers", "ps", "landing", "method", "principle", "stack", "d-start", "eval", "future"]]
for m in marks:
    c = m - 0.42; n = int(0.55 * SR); a = int(c * SR)
    if a < 0: continue
    noise = rng.standard_normal(n).astype(np.float32)
    x = np.linspace(0, 1, n); e = (np.sin(np.pi * x) ** 3)
    sw = fft_lp(noise, 2600) * e * 0.05
    sfx[a:a + n] += sw[: max(0, min(n, N - a))]
# logo hit: low soft thump + airy shimmer
a = int((logo - 0.05) * SR); n = int(1.6 * SR); tt = np.arange(n) / SR
hit = 0.18 * np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 6) + fft_lp(rng.standard_normal(n).astype(np.float32), 9000) * 0.012 * np.exp(-tt * 2.2)
sfx[a:a + n] += hit.astype(np.float32)

# duck music under the voice (smooth sidechain)
vo, sr = sf.read("public/vo.wav", dtype="float32"); vo = vo[:N] if len(vo) >= N else np.pad(vo, (0, N - len(vo)))
venv = np.convolve(np.abs(vo), np.ones(int(0.05 * SR)) / int(0.05 * SR), "same")
active = (venv > 0.01).astype(np.float32)
# smooth with attack ~80 ms, release ~450 ms
sm = np.convolve(active, np.hanning(int(0.5 * SR)) / np.hanning(int(0.5 * SR)).sum(), "same")
duck = 1.0 - 0.55 * np.clip(sm * 1.4, 0, 1)
mix = vo * 1.0 + music * duck * 0.62 + sfx
stereo = np.stack([mix, mix], 1)
sf.write("/tmp/premix.wav", stereo, SR)
# two-pass loudness normalise to -14 LUFS, true peak -1.5 dB
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "/tmp/premix.wav", "-af", "loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
js = json.loads(r[r.rindex("{"):r.rindex("}") + 1])
af = f"loudnorm=I=-14:TP=-1.5:LRA=9:measured_I={js['input_i']}:measured_TP={js['input_tp']}:measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true"
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/premix.wav", "-af", af, "-ar", "48000", "public/mix.wav"], check=True)
print("premix I", js["input_i"], "→ mastered")
r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "public/mix.wav", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print(r[r.rindex("Summary"):].replace("\n", " ")[:400])
# music-only level vs voice, for the record
def lufs(x):
    sf.write("/tmp/x.wav", x, SR); r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "/tmp/x.wav", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    return r[r.rindex("I:"):r.rindex("I:") + 18].strip()
print("voice", lufs(vo), "| music bed", lufs(music * duck * 0.62))
