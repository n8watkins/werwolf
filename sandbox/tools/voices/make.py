"""Makes the voices with Qwen3-TTS, on the processor, offline. Two steps, one model in memory at a time:

  python make.py design --model <VoiceDesign folder> --out <folder>    one clip per voice, from its description
  python make.py clone  --model <Base folder>        --out <folder>    the lines, in the voice of that clip

Reads voices.json next to this file. Writes <out>/raw/<name>.<take>.wav and one line per clip to <out>/times.jsonl.
What is already there is skipped, and no new clip is begun after --minutes, so run it again until it says "all there".
After `design`, finish.py chooses the best take of every voice (<out>/chosen.json): `clone` needs that choice.
"""
import argparse, json, os, sys, time, zlib
sys.dont_write_bytecode = True  # the Python folder belongs to somebody else
os.environ["HF_HUB_OFFLINE"] = "1"; os.environ["TRANSFORMERS_OFFLINE"] = "1"; os.environ["CUDA_VISIBLE_DEVICES"] = ""

A = argparse.ArgumentParser()
A.add_argument("step", choices=["design", "clone"])
A.add_argument("--model", required=True); A.add_argument("--out", required=True)
A.add_argument("--voices", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "voices.json"))
A.add_argument("--only", default="", help="names to make, by their beginning, with commas: guard_1,monk")
A.add_argument("--takes", type=int, default=2); A.add_argument("--first", type=int, default=1, help="number of the first take, for more takes of bad ones")
A.add_argument("--minutes", type=float, default=8); A.add_argument("--threads", type=int, default=3)
A.add_argument("--like", choices=["speech", "voice"], default="speech", help="clone: go on speaking as in the clip, or take only the sound of the voice")
a = A.parse_args()

raw = os.path.join(a.out, "raw"); os.makedirs(raw, exist_ok=True)
os.environ.setdefault("NUMBA_CACHE_DIR", os.path.join(a.out, "cache")); os.environ.setdefault("HF_HOME", os.path.join(a.out, "cache"))
cast = json.load(open(a.voices, encoding="utf-8"))["voices"]
only = [x for x in a.only.split(",") if x]
wanted = lambda name: not only or any(name.startswith(x) for x in only)
path = lambda name, take: os.path.join(raw, f"{name}.{take}.wav")
takes = range(a.first, a.first + a.takes)

todo = []
for v in cast:
    if a.step == "design": jobs = [(v["id"], v["says"])]
    else: jobs = [(f'{v["id"]}-{mood}', text) for mood, text in v["lines"].items()]
    for name, text in jobs:
        for take in takes:
            if wanted(name) and not os.path.exists(path(name, take)): todo.append((v, name, text, take))
if not todo: print("all there"); sys.exit()

began = time.time()
import soundfile, torch
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(a.threads)
tts = Qwen3TTSModel.from_pretrained(a.model, dtype=torch.bfloat16, device_map="cpu")
print(f"model in memory after {time.time() - began:.0f} s, {len(todo)} clips to make", flush=True)

chosen = {} if a.step == "design" else json.load(open(os.path.join(a.out, "chosen.json"), encoding="utf-8"))
likeness = {}
def voice_of(v):
    if v["id"] not in likeness: likeness[v["id"]] = tts.create_voice_clone_prompt(ref_audio=path(v["id"], chosen[v["id"]]), ref_text=v["says"], x_vector_only_mode=a.like == "voice")
    return likeness[v["id"]]

# The Base model can tell voices apart by a list of numbers. Every new line is held against the clip it should sound like, and against all the others.
def print_of(w, rate): import librosa; w = w if rate == tts.model.speaker_encoder_sample_rate else librosa.resample(w, orig_sr=rate, target_sr=tts.model.speaker_encoder_sample_rate); return torch.nn.functional.normalize(tts.model.extract_speaker_embedding(audio=w, sr=tts.model.speaker_encoder_sample_rate).float().flatten(), dim=0)
prints = {k: print_of(*soundfile.read(path(k, n), dtype="float32")) for k, n in chosen.items()}
def like(v, w, rate): p = print_of(w, rate); return {"like": round(float(p @ prints[v["id"]]), 3), "other": round(max(float(p @ q) for k, q in prints.items() if k != v["id"]), 3)}

made = 0
for v, name, text, take in todo:
    if time.time() - began > a.minutes * 60: break
    if a.step == "clone" and v["id"] not in chosen: print("no design clip chosen for", v["id"]); continue
    torch.manual_seed(zlib.crc32(f"{name}.{take}".encode()))  # the same take comes out the same again
    t = time.time(); most = int(12.5 * (4 + len(text) / 7))  # 12.5 sound codes a second: a clip that runs on is stopped and shows as too long
    if a.step == "design": wavs, rate = tts.generate_voice_design(text=text, instruct=v["described"], language="English", max_new_tokens=most)
    else: wavs, rate = tts.generate_voice_clone(text=text, language="English", voice_clone_prompt=voice_of(v), max_new_tokens=most)
    t = time.time() - t; w = wavs[0]; long = len(w) / rate; made += 1
    soundfile.write(path(name, take) + ".part", w, rate, format="WAV", subtype="PCM_16"); os.rename(path(name, take) + ".part", path(name, take))
    note = {"name": name, "take": take, "step": a.step, "seconds": round(long, 2), "work": round(t, 1), **(like(v, w, rate) if a.step == "clone" else {})}
    with open(os.path.join(a.out, "times.jsonl"), "a") as f: f.write(json.dumps(note) + "\n")
    print(f"{name}.{take}  {long:.1f} s of speech in {t:.0f} s", flush=True)
print("all there" if made == len(todo) else f"{len(todo) - made} still to make", f"({time.time() - began:.0f} s)")
