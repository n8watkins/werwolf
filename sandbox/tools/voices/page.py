"""Puts the finished clips into one page to choose from, with the sound inside it:

  python page.py --out <folder> --page <voices.html>

Reads voices.json and page.html next to this file, <out>/report.json and <out>/mp3/. Needs ffmpeg, to draw the loudness of each line.
"""
import argparse, base64, json, os, subprocess, sys
from array import array
sys.dont_write_bytecode = True
here = os.path.dirname(os.path.abspath(__file__))
A = argparse.ArgumentParser(); A.add_argument("--out", required=True); A.add_argument("--page", required=True); A.add_argument("--voices", default=os.path.join(here, "voices.json")); a = A.parse_args()

def peaks(f, n=48):
    w = array("h", subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f, "-f", "s16le", "-ac", "1", "-ar", "8000", "-"], check=True, capture_output=True).stdout); k = max(1, len(w) // n)
    p = [(sum(x * x for x in w[i * k: (i + 1) * k]) / k) ** 0.5 for i in range(n)]; top = max(p) or 1
    return [max(8, round(100 * (x / top) ** 0.7)) for x in p]

cast = json.load(open(a.voices, encoding="utf-8")); report = json.load(open(os.path.join(a.out, "report.json"), encoding="utf-8")); voices, missing = [], []
for v in cast["voices"]:
    clips = []
    for name, mood, text in [(f'{v["id"]}-{m}', m, t) for m, t in v["lines"].items()] + [(v["id"], "long", v["says"])]:
        f = os.path.join(a.out, "mp3", name + ".mp3")
        if name not in report or not os.path.exists(f): missing.append(name); continue
        clips.append({"id": name, "mood": mood, "text": text, "peaks": peaks(f), "mp3": base64.b64encode(open(f, "rb").read()).decode()})
    voices.append({"id": v["id"], "kind": v["kind"], "label": v["label"], "clips": clips})
if "wolf" in cast:  # wolf.py: every way of it, in the voice of every Tom
    w = cast["wolf"]
    for way in w["ways"]:
        by = {}
        for tom in [v["id"] for v in cast["voices"] if v["kind"] == w["of"]]:
            by[tom] = []
            for line, text in w["lines"].items():
                name = f'wolf_{way["id"]}-{tom}-{line}'; f = os.path.join(a.out, "mp3", name + ".mp3")
                if not os.path.exists(f): missing.append(name); continue
                by[tom].append({"id": name, "mood": line, "text": text, "peaks": peaks(f), "mp3": base64.b64encode(open(f, "rb").read()).decode()})
        voices.append({"id": way["id"], "kind": "wolf", "label": way["label"], "clips": by})
if missing: sys.exit("no clip for: " + ", ".join(missing))
data = json.dumps({"round": cast.get("round", "1"), "kinds": cast["kinds"], "voices": voices}, ensure_ascii=False).replace("</", "<\\/")
page = open(os.path.join(here, "page.html"), encoding="utf-8").read(); head, rest = page.split("/*DATA*/"); page = head + data + rest.split("/*END*/", 1)[1]
open(a.page, "w", encoding="utf-8").write(page); print(a.page, f"{len(page) / 1e6:.1f} MB, {page.count('"mp3": "')} clips")
