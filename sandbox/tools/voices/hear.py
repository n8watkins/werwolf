"""Writes down what a speech recogniser (openai-whisper, on the processor, offline) hears in every raw clip, so that finish.py can compare it with the line:

  python hear.py --model <whisper .pt file> --out <folder>

Reads <out>/raw/*.wav, writes <out>/heard.json {file: text}. Clips already in there are skipped.
"""
import argparse, glob, json, os, sys
sys.dont_write_bytecode = True
os.environ["CUDA_VISIBLE_DEVICES"] = ""
A = argparse.ArgumentParser(); A.add_argument("--model", required=True); A.add_argument("--out", required=True); A.add_argument("--threads", type=int, default=3); a = A.parse_args()
os.environ.setdefault("NUMBA_CACHE_DIR", os.path.join(a.out, "cache"))
if not os.path.isfile(a.model): sys.exit("no such model file: " + a.model)  # a bare name would be downloaded

book = os.path.join(a.out, "heard.json"); heard = json.load(open(book, encoding="utf-8")) if os.path.exists(book) else {}
todo = [f for f in sorted(glob.glob(os.path.join(a.out, "raw", "*.wav"))) if os.path.basename(f) not in heard]
if not todo: print("all heard"); sys.exit()
import torch, whisper
torch.set_num_threads(a.threads)
ear = whisper.load_model(a.model, device="cpu")
for f in todo:
    r = ear.transcribe(f, language="en", fp16=False, temperature=0, condition_on_previous_text=False)
    heard[os.path.basename(f)] = r["text"].strip(); print(os.path.basename(f), "|", r["text"].strip(), flush=True)
    json.dump(heard, open(book + ".part", "w", encoding="utf-8"), indent=1, ensure_ascii=False); os.replace(book + ".part", book)
