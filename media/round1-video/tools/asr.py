import sys, json, numpy as np, soundfile as sf
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8")
for f in sys.argv[1:]:
    x, sr = sf.read(f, dtype='float32'); x = x if x.ndim==1 else x.mean(1)
    x = np.interp(np.arange(0, len(x), sr/16000), np.arange(len(x)), x).astype('float32')
    segs, _ = m.transcribe(x, word_timestamps=True, beam_size=5, language="en")
    words = [ {"w": w.word.strip(), "s": round(w.start,3), "e": round(w.end,3)} for s in segs for w in s.words ]
    print(f, "|", " ".join(x["w"] for x in words))
    json.dump(words, open(f.replace(".wav",".words.json"),"w"))
