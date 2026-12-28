"""The wolf in Tom's head. It is always Tom's own voice (docs/WORLD.md, "The wolf and the voice"), so it is not designed but made from him, in two steps:

  python wolf.py prepare --voices main.json --clips <folder of Tom> --out <folder of the wolf>
      then, with --voices <wolf>/voices.json --out <wolf>:  make.py clone, hear.py, finish.py
  python wolf.py treat   --voices main.json --clips <folder of Tom> --out <folder of the wolf>

`prepare` takes the clip in which each Tom speaks low as the one to go on from. `treat` makes every way of main.json ("wolf": "ways") out of the chosen takes
and writes them to <clips>/mp3/wolf_<way>-<tom>-<line>.mp3. Needs ffmpeg with rubberband.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
A = argparse.ArgumentParser(); A.add_argument("step", choices=["prepare", "treat"]); A.add_argument("--voices", required=True); A.add_argument("--clips", required=True); A.add_argument("--out", required=True); a = A.parse_args()
cast = json.load(open(a.voices, encoding="utf-8")); wolf = cast["wolf"]; toms = [v for v in cast["voices"] if v["kind"] == wolf["of"]]
load = lambda f: json.load(open(f, encoding="utf-8"))

if a.step == "prepare":
    os.makedirs(os.path.join(a.out, "raw"), exist_ok=True); takes = load(os.path.join(a.clips, "report.json"))
    for v in toms: shutil.copyfile(os.path.join(a.clips, "raw", f'{v["id"]}-low.{takes[v["id"] + "-low"]["take"]}.wav'), os.path.join(a.out, "raw", v["id"] + ".1.wav"))
    mine = [{**v, "says": v["lines"]["low"], "lines": wolf["lines"]} for v in toms]
    json.dump({"kinds": cast["kinds"], "voices": mine}, open(os.path.join(a.out, "voices.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    json.dump({v["id"]: 1 for v in toms}, open(os.path.join(a.out, "chosen.json"), "w")); open(os.path.join(a.out, "times.jsonl"), "a").close(); print("ready:", ", ".join(v["id"] for v in toms)); sys.exit()

os.environ.setdefault("NUMBA_CACHE_DIR", os.path.join(a.out, "cache"))
import librosa, numpy as np, scipy.signal as S, soundfile
RATE, LOUD, PEAK = 24000, -20.0, -1.0; rng = np.random.default_rng(13)
def db(x): return 20 * np.log10(np.maximum(x, 1e-6))
def amp(d): return 10 ** (d / 20)
def loud(w): n = RATE // 20; q = w[: len(w) // n * n].reshape(-1, n); return float(np.percentile(db(np.sqrt((q ** 2).mean(1))), 85))
def shift(w, steps, formant):
    """Down by so many semitones. formant "preserved": the same man speaking lower. "shifted": a bigger throat and mouth."""
    with tempfile.TemporaryDirectory() as d:
        i, o = os.path.join(d, "i.wav"), os.path.join(d, "o.wav"); soundfile.write(i, w, RATE, subtype="FLOAT")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", i, "-af", f"rubberband=pitch={2 ** (steps / 12)}:formant={formant}:pitchq=quality", "-ar", str(RATE), "-c:a", "pcm_f32le", o], check=True)
        r, _ = soundfile.read(o, dtype="float32")
    return np.pad(r, (0, max(0, len(w) - len(r))))[: len(w)]
def band(w, lo, hi): return S.sosfiltfilt(S.butter(2, [lo, hi], "bandpass", fs=RATE, output="sos"), w)
def under(w, hi): return S.sosfiltfilt(S.butter(2, hi, "lowpass", fs=RATE, output="sos"), w)
def follow(w, ms): k = np.hanning(int(RATE * ms / 1000)); return np.sqrt(np.maximum(np.convolve(w ** 2, k / k.sum(), "same"), 0))
def even(w, much): e = follow(w, 60); top = np.percentile(e, 90) + 1e-9; return w * np.clip(top / np.maximum(e, top * 0.05), 1, amp(12)) ** much  # quiet parts come up: a mouth at the ear

def make(w, way):
    v = shift(w, way["down"], way["throat"]); e = follow(v, 25); out = even(v, way["even"])
    out = out + (amp(way["chest"]) - 1) * under(out, 190) + (amp(way["air"]) - 1) * band(out, 2800, 7500)
    if way.get("octave"): out = out + amp(way["octave"]) * under(shift(w, way["down"] - 12, "shifted"), 700)  # a second, lower throat under his
    if way.get("rough"):  # the folds of a large animal do not close evenly: the voice trembles 20 to 40 times a second
        t = np.arange(len(w)) / RATE; wob = np.cumsum(29 + 7 * np.sin(2 * np.pi * 1.3 * t) + 4 * np.sin(2 * np.pi * 3.1 * t)) / RATE; out = out * (1 - way["rough"] * (0.5 + 0.5 * np.sin(2 * np.pi * wob)) ** 2)
    if way.get("breath"): out = out + amp(way["breath"]) * band(rng.standard_normal(len(w)), 500, 3600) * e / 0.35
    if way.get("drive"): top = np.percentile(abs(out), 99.5); out = np.tanh(out / top * way["drive"]) / np.tanh(way["drive"]) * top
    return out

report = load(os.path.join(a.out, "report.json")); done = {}; os.makedirs(os.path.join(a.clips, "mp3"), exist_ok=True)
for v in toms:
    for line in wolf["lines"]:
        name = f'{v["id"]}-{line}'; w, rate = soundfile.read(os.path.join(a.out, "raw", f'{name}.{report[name]["take"]}.wav'), dtype="float32"); w = w if rate == RATE else librosa.resample(w, orig_sr=rate, target_sr=RATE)
        k = np.where(follow(w, 20) > amp(loud(w) - 32))[0]; w = np.pad(w[max(0, k[0] - RATE // 25): k[-1] + RATE // 6], (0, RATE // 10))
        for way in wolf["ways"]:
            out = make(w, way); out -= out.mean(); i, o = RATE // 100, RATE // 10; out[:i] *= np.linspace(0, 1, i); out[-o:] *= np.linspace(1, 0, o) ** 2
            out *= amp(LOUD - loud(out)); top = amp(PEAK); big = abs(out) > top * 0.7; out[big] = np.sign(out[big]) * top * (0.7 + 0.3 * np.tanh((abs(out[big]) / top - 0.7) / 0.3))
            clip = f'wolf_{way["id"]}-{name}.mp3'; f = os.path.join(a.clips, "mp3", clip)
            with tempfile.NamedTemporaryFile(suffix=".wav") as t:
                soundfile.write(t.name, out, RATE, subtype="PCM_16")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", t.name, "-ac", "1", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", f], check=True)
            pitch = [round(float(np.nanmedian(librosa.pyin(x, fmin=45, fmax=400, sr=RATE, frame_length=2048)[0]))) for x in (w, out)]
            done[clip] = {"loud": round(loud(out), 1), "peak": round(float(db(abs(out).max())), 1), "seconds": round(len(out) / RATE, 2), "pitch": pitch}; print(clip, done[clip], flush=True)
json.dump(done, open(os.path.join(a.out, "treated.json"), "w"), indent=1)
