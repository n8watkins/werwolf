"""Measures every raw clip, chooses the best take, trims and levels it and writes it as MP3 (needs ffmpeg):

  python finish.py --out <folder>

Reads voices.json, <out>/raw/*.wav and <out>/heard.json. Writes <out>/mp3/*.mp3, <out>/chosen.json {voice: take} for `make.py clone`,
and <out>/report.json with every number of every take. A name whose takes are all bad is listed at the end: make more takes of it.

An ear decides whether a voice is good. This only finds what is broken: wrong words, a cut-off end, clipping, holes, a rush or a drawl,
a man's voice on a woman, an alarm no higher or stronger than small talk.
"""
import argparse, glob, json, os, re, subprocess, sys, tempfile
sys.dont_write_bytecode = True
A = argparse.ArgumentParser(); A.add_argument("--out", required=True); A.add_argument("--quiet", action="store_true")
A.add_argument("--voices", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "voices.json")); a = A.parse_args()
os.environ.setdefault("NUMBA_CACHE_DIR", os.path.join(a.out, "cache"))
import librosa, numpy as np, soundfile

RATE, LOUD, PEAK = 24000, -20.0, -1.0  # the loud parts of every clip come out at LOUD dB, no single peak above PEAK
db = lambda x: 20 * np.log10(np.maximum(x, 1e-6))
def frames(w, ms=20): n = int(RATE * ms / 1000); w = w[: len(w) // n * n].reshape(-1, n); return db(np.sqrt((w ** 2).mean(1)))
def loud(w): f = frames(w, 50); return float(np.percentile(f, 85)) if len(f) else -99.0  # how strong the loud parts are

def words(t):
    t = t.lower().replace("’", "'").replace("-", " ")
    for x, y in SAME.items(): t = re.sub(r"\b%s\b" % x, y, t)
    return re.findall(r"[a-z0-9']+", t)
SAME = {"alright": "all right", "ya": "you", "20": "twenty", "30": "thirty", "12": "twelve", "bow men": "bowmen", "anymore": "any more", "till": "until", "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "7": "seven", "8": "eight"}  # spelt in another way, said the same
def wrong(said, heard):  # how many words differ, as a share of the line
    p, q = [[x.replace("'", "") for x in words(t)] for t in (said, heard)]; d = list(range(len(q) + 1))
    for i, x in enumerate(p, 1):
        last, d[0] = d[0], i
        for j, y in enumerate(q, 1): last, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, last + (x != y))
    return d[-1] / max(1, len(p))

def measure(f, text, heard, woman):
    w, rate = soundfile.read(f, dtype="float32"); w = w.mean(1) if w.ndim > 1 else w
    if rate != RATE: w = librosa.resample(w, orig_sr=rate, target_sr=RATE)
    n = int(RATE * 0.02); level = loud(w); e = frames(w); on = np.where(e > level - 32)[0]
    if level < -55 or not len(on): return {"bad": ["silent"], "score": 99}, None
    first, last = on[0], on[-1]; body = e[first: last + 1]; hole = run = 0
    for x in body: run = run + 1 if x < level - 32 else 0; hole = max(hole, run)
    cut = w[max(0, first * n - int(RATE * 0.04)): min(len(w), (last + 1) * n + int(RATE * 0.14))].copy()
    pitch, voiced, _ = librosa.pyin(cut, fmin=60, fmax=500, sr=RATE, frame_length=1024, hop_length=240); pitch = pitch[voiced]
    long = (last + 1 - first) * 0.02; m = {
        "seconds": round(len(cut) / RATE, 2), "perSecond": round(len(re.sub(r"[^a-z]", "", text.lower())) / long, 1), "level": round(level, 1),
        "clipped": int((abs(w) > 0.995).sum()), "hole": round(hole * 0.02, 2), "end": round(float(e[-2:].max() - level), 1),
        "pitch": round(float(np.median(pitch))) if len(pitch) else 0, "range": round(float(12 * np.log2(np.percentile(pitch, 90) / np.percentile(pitch, 10))), 1) if len(pitch) else 0,
        "wrong": round(wrong(text, heard), 2), "heard": heard }
    # brightness: a raised voice carries more above 1 kHz than a quiet one, whatever the loudness of the recording
    s = np.abs(librosa.stft(cut, n_fft=1024)) ** 2; k = int(1000 / (RATE / 1024)); m["bright"] = round(float(10 * np.log10(s[k:].sum() / s[1:k].sum())), 1)
    bad = []
    if m["wrong"] > 0.15: bad.append("words")
    if m["end"] > -25: bad.append("cut off")
    if m["clipped"] > 8: bad.append("clipped")
    if m["hole"] > 1.1: bad.append("hole")
    if not 6 <= m["perSecond"] <= 21: bad.append("pace")
    if woman and m["pitch"] < 140 or not woman and m["pitch"] > (330 if "-alarm." in f else 210): bad.append("pitch")  # a man who shouts in fear goes far up
    m["bad"] = bad; m["score"] = round(10 * len(bad) + 12 * m["wrong"] + max(0, m["hole"] - 0.5) * 3 + max(0, m["end"] + 40) / 10, 2)
    return m, cut

def write(cut, name):
    cut = cut - cut.mean(); f = np.ones(len(cut)); i, o = int(RATE * 0.008), int(RATE * 0.06); f[:i] = np.linspace(0, 1, i); f[-o:] = np.linspace(1, 0, o) ** 2
    cut = cut * f; cut *= 10 ** ((LOUD - loud(cut)) / 20); top = 10 ** (PEAK / 20); over = abs(cut) > top * 0.7  # peaks bend over softly instead of being cut
    cut[over] = np.sign(cut[over]) * top * (0.7 + 0.3 * np.tanh((abs(cut[over]) / top - 0.7) / 0.3))
    out = os.path.join(a.out, "mp3", name + ".mp3")
    with tempfile.NamedTemporaryFile(suffix=".wav") as t:
        soundfile.write(t.name, cut, RATE, subtype="PCM_16")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", t.name, "-ac", "1", "-ar", str(RATE), "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", out], check=True)
    return {"loud": round(loud(cut), 1), "peak": round(float(db(abs(cut).max())), 1), "bytes": os.path.getsize(out)}

os.makedirs(os.path.join(a.out, "mp3"), exist_ok=True)
load = lambda n, d: json.load(open(os.path.join(a.out, n), encoding="utf-8")) if os.path.exists(os.path.join(a.out, n)) else d
def save(n, d): json.dump(d, open(os.path.join(a.out, n), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
heard, force = load("heard.json", {}), load("force.json", {})  # force.json {name: take} overrules the numbers
notes = {(q["name"], q["take"]): q for q in map(json.loads, open(os.path.join(a.out, "times.jsonl")))}
report, chosen, redo = {}, {}, []
for v in json.load(open(a.voices, encoding="utf-8"))["voices"]:
    talk = None; near = lambda m, hz: abs(12 * np.log2(max(m["pitch"], 1) / hz))  # how many semitones away
    for name, text in [(v["id"], v["says"])] + [(f'{v["id"]}-{m}', t) for m, t in v["lines"].items()]:
        all_, sound = {}, {}
        for f in sorted(glob.glob(os.path.join(a.out, "raw", name + ".*.wav"))):
            b = os.path.basename(f)
            if b not in heard: continue
            all_[b.split(".")[1]], sound[b.split(".")[1]] = measure(f, text, heard[b], v["sex"] == "woman")
        if not all_: continue
        for t, m in all_.items():  # the three moods must differ: an alarm is higher and brighter than small talk, a tired line is not
            if "pitch" not in m: continue
            if "-" not in name: m["score"] = round(m["score"] + near(m, v["pitch"]) / 2, 2)  # the voice described, not only a voice
            if (name, int(t)) in notes and "like" in notes[name, int(t)]:
                q = notes[name, int(t)]; m["like"], m["other"] = q["like"], q["other"]; m["score"] = round(m["score"] + max(0, 0.985 - q["like"]) * 100 + max(0, 0.006 - q["like"] + q["other"]) * 400, 2)  # 0.985 is what a good line has, and 0.006 more than for any other voice
                if q["like"] < q["other"]: m["bad"].append("voice"); m["score"] += 5
            if talk: m["score"] = round(m["score"] + max(0, m["seconds"] - 4.1) * 4, 2)  # a shout across a street is over in four seconds
            if talk:  # lift: how raised the voice is against its own design clip, in semitones, with the brightness as half a semitone a dB
                m["lift"] = x = round(12 * np.log2(max(m["pitch"], 1) / max(talk["pitch"], 1)) + (m["bright"] - talk["bright"]) / 2, 1)
                m["score"] = round(m["score"] + {"passing": max(0, abs(x) - 2), "alarm": max(0, 7 - m["range"]) - min(9, x), "low": max(0, x + 1)}.get(name.split("-")[1], max(0, x - 1)) / 2, 2)  # any other line (wolf.py) stays as low as the clip it goes on from
        best = str(force.get(name) or min(all_, key=lambda k: all_[k]["score"])); m = all_[best]
        if "-" not in name: talk = m; chosen[name] = int(best); lift = {}
        else:
            lift[name.split("-")[1]] = m["lift"]
            if name.endswith("-low") and "alarm" in lift and not lift["alarm"] > max(lift.get("passing", -9), lift["low"]) + 1.5: redo.append(v["id"] + "-alarm")  # sounds no more frightened than the rest
        if m["bad"]: redo.append(name)
        done = write(sound[best], name) if sound[best] is not None else {}
        report[name] = {"text": text, "take": best, **done, **{k: m[k] for k in m if k != "score"}, "takes": all_}
        if not a.quiet: print(f'{name:24} take {best} of {len(all_)}  {m.get("seconds", 0):4} s  {m.get("perSecond", 0):4}/s  pitch {m.get("pitch", 0):3} +-{m.get("range", 0):4}  bright {m.get("bright", 0):5}  {"lift " + str(m["lift"]) if "lift" in m else "":10} end {m.get("end", 0):5}  wrong {m.get("wrong", 0)}  {" ".join(m["bad"]).upper()}')
save("report.json", report); save("chosen.json", chosen)
print("to do again: " + ",".join(redo) if redo else "none is broken")
