# Trims each VO take, lays them on one timeline with human gaps, aligns caption words, writes
# public/vo.wav (voice only) and src/timeline.json (frames at 30 fps).
import json, re, difflib
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel

FPS = 30
SR = 44100
GAP_IN = 0.24      # breath between lines in the same scene
GAP_SCENE = 0.6   # a beat when the picture changes
LEAD_IN = 0.7      # quiet open before the first word
TAIL = 3.0         # hold on the end card
SCENE_GAP = {"L07": 0.7, "L08": 0.9, "L09": 1.1, "L10": 0.8, "L15": 0.8, "L16": 1.3, "L17": 0.9, "L18": 1.0, "L19": 1.2, "L20": 1.1, "L21": 1.1, "L22": 1.2, "L23": 1.6, "L24": 1.6, "L25": 1.5, "L26": 1.6, "L27": 1.4, "M01": 1.5, "M02": 1.2, "M03": 1.3, "M04": 1.3, "M05": 1.3, "M06": 1.3, "M07": 1.3, "M08": 0.8, "L28": 1.4, "L29": 1.6, "M09": 1.4, "M10": 1.3, "L31": 1.2, "L33": 1.4}
TEMPO = 1.03

lines = json.load(open("script.json"))
m = WhisperModel("small", device="cpu", compute_type="int8")
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

import subprocess, tempfile
def load(f):
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f, "-filter:a", f"atempo={TEMPO}", "-ar", str(SR), tmp], check=True)
    x, sr = sf.read(tmp, dtype="float32")
    x = x if x.ndim == 1 else x.mean(1)
    assert sr == SR, sr
    env = np.convolve(np.abs(x), np.ones(441) / 441, "same")
    idx = np.where(env > 0.008)[0]
    a = max(0, idx[0] - int(0.03 * SR)); b = min(len(x), idx[-1] + int(0.10 * SR))
    y = x[a:b].copy()
    f = int(0.012 * SR); y[:f] *= np.linspace(0, 1, f); y[-f:] *= np.linspace(1, 0, f)
    return y

def words(y):
    z = np.interp(np.arange(0, len(y), SR / 16000), np.arange(len(y)), y).astype("float32")
    segs, _ = m.transcribe(z, language="en", word_timestamps=True, beam_size=5)
    return [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]

def align(script_text, heard, dur):
    # caption words come from the script (correct spelling), times from whisper
    sw = re.sub(r"\[[^\]]*\]", "", script_text).split()
    a = [norm(w) for w in sw]; b = [norm(w[0]) for w in heard]
    t = [None] * len(sw)
    for blk in difflib.SequenceMatcher(None, a, b).get_matching_blocks():
        for k in range(blk.size): t[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2])
    # fill gaps by interpolation between known neighbours
    known = [i for i, v in enumerate(t) if v]
    for i in range(len(sw)):
        if t[i]: continue
        p = max([k for k in known if k < i], default=None); n = min([k for k in known if k > i], default=None)
        s0 = t[p][1] if p is not None else 0.0; s1 = t[n][0] if n is not None else dur
        lo = p if p is not None else -1; hi = n if n is not None else len(sw)
        slots = hi - lo - 1
        t[i] = (s0 + (s1 - s0) * (i - lo - 1) / slots, s0 + (s1 - s0) * (i - lo) / slots)
    return [{"w": w, "s": round(s, 3), "e": round(e, 3)} for w, (s, e) in zip(sw, t)]

out, cursor, track = [], LEAD_IN, []
prev_scene = None
for i, l in enumerate(lines):
    y = load(f"vo/{l['id']}.wav")
    if i:
        gap = SCENE_GAP.get(l["id"], GAP_SCENE if l["scene"] != prev_scene else GAP_IN)
        cursor += gap
    cap = l.get("caption", l.get("check", l["text"]))
    ws = align(cap, words(y), len(y) / SR)
    out.append({"id": l["id"], "scene": l["scene"], "start": round(cursor, 3), "dur": round(len(y) / SR, 3),
                "words": [{**w, "s": round(w["s"] + cursor, 3), "e": round(w["e"] + cursor, 3)} for w in ws]})
    track.append((cursor, y)); cursor += len(y) / SR; prev_scene = l["scene"]
total = cursor + TAIL
vo = np.zeros(int(total * SR) + SR, dtype="float32")
for st, y in track:
    a = int(st * SR); vo[a:a + len(y)] += y
vo = vo[: int(total * SR)]
sf.write("public/vo.wav", vo, SR)
json.dump({"fps": FPS, "total": round(total, 3), "frames": int(round(total * FPS)), "lines": out}, open("src/timeline.json", "w"), indent=1, ensure_ascii=False)
print("total", round(total, 2), "s")
for o in out: print(o["id"], o["scene"].ljust(10), f"{o['start']:7.2f}", f"{o['dur']:5.2f}")
