import json, sys, re, urllib.request, pathlib
KEY = pathlib.Path.home().joinpath("Documents/api keys/Fish Audio and eleven labs Api key ").read_text()
KEY = re.findall(r"sk-[A-Za-z0-9_\-]{20,}", KEY)[0]
def tts(text, out, ref, model="s2.1-pro-free", speed=1.0, temp=0.7, top_p=0.7):
    body = json.dumps({"text": text, "reference_id": ref, "format": "wav", "sample_rate": 44100, "latency": "normal",
                       "temperature": temp, "top_p": top_p, "prosody": {"speed": speed, "normalize_loudness": True}, "normalize": True}).encode()
    req = urllib.request.Request("https://api.fish.audio/v1/tts", data=body, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json", "model": model})
    try:
        with urllib.request.urlopen(req, timeout=180) as r: pathlib.Path(out).write_bytes(r.read())
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, e.read()[:300].decode(errors="ignore")); sys.exit(1)
if __name__ == "__main__":
    tts(sys.argv[1], sys.argv[2], sys.argv[3], *(sys.argv[4:5] or []))
