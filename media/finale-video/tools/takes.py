# best-of-N takes per line, scored by transcript similarity to the intended words
import json, sys, re, difflib, shutil
sys.path.insert(0,"tools"); from tts import tts
from faster_whisper import WhisperModel
import numpy as np, soundfile as sf
m = WhisperModel("small", device="cpu", compute_type="int8")
VOICE="e521dc95605c4a8b9e9a5a1b7af7b894"; N=int(sys.argv[1]); ids=set(sys.argv[2:])
norm=lambda s: re.sub(r"[^a-z0-9 ]"," ",re.sub(r"\[[^\]]*\]","",s.lower())).split()
def hear(f):
    x,sr=sf.read(f,dtype='float32'); x=x if x.ndim==1 else x.mean(1)
    x=np.interp(np.arange(0,len(x),sr/16000),np.arange(len(x)),x).astype('float32')
    segs,_=m.transcribe(x,language="en",beam_size=5); return " ".join(s.text for s in segs)
for l in json.load(open("script.json")):
    if l["id"] not in ids: continue
    best=None
    for k in range(N):
        f=f"vo/{l['id']}.t{k}.wav"; tts(l["text"],f,VOICE,speed=1.07)
        h=hear(f); sc=difflib.SequenceMatcher(None,norm(l["check"]),norm(h)).ratio()
        print(l["id"],k,round(sc,3),"|",h.strip(),flush=True)
        if not best or sc>best[0]: best=(sc,f)
    shutil.copy(best[1],f"vo/{l['id']}.wav"); print(l["id"],"KEEP",best[1],flush=True)
