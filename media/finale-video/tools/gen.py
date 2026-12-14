import json, sys, time, subprocess
sys.path.insert(0, "tools"); from tts import tts
VOICE="e521dc95605c4a8b9e9a5a1b7af7b894"
only=set(sys.argv[1:])
for l in json.load(open("script.json")):
    if only and l["id"] not in only: continue
    for a in range(3):
        try: tts(l["text"], f"vo/{l['id']}.wav", VOICE, speed=1.07); break
        except SystemExit: time.sleep(5)
    d=subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f"vo/{l['id']}.wav"],capture_output=True,text=True).stdout.strip()
    print(l["id"], d, flush=True)
