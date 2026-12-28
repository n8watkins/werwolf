"""The ink film, shot by shot. Every shot is a file in shots/: how long it is (SECONDS), the second that goes on the storyboard (BOARD), and scene(t). A shot that cuts from one picture to another says so in CUTS.

  python ink/film.py look 1 OUT.png [--at SECOND] [--clay] [--small]     one drawing, or the same picture in grey
  python ink/film.py board [1 2 3]                             the drawings of the storyboard, into .cache/board
  python ink/film.py sheet                                     those drawings on one sheet, out/board.png
  python ink/film.py reel                                      those drawings as a film of 90 seconds with sound and words, out/board.mp4
  python ink/film.py shot 1 [--from 0] [--to 96]               every drawing of a shot, twelve a second, into .cache/s01
  python ink/film.py clip 1                                    a finished shot with its sound, out/ink-01.mp4
  python ink/film.py whole [OUT.mp4 --words]                   all the shots one after the other, out/ink-film.mp4; with the words in the picture for a first look

What is heard and said, and when, is in sound/film.json.
"""
import argparse, importlib, json, os, shutil, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'shots'), os.path.join(HERE, '..', 'forms')]
import folk, solid
from plate import INK, PAPER, RED, Plate

OUT, SHOW = os.path.join(HERE, '..', '.cache'), os.path.join(HERE, '..', 'out'); A_SECOND = 12
LIST = json.load(open(os.path.join(HERE, '..', 'sound', 'film.json')))['shots']; FONT = '/usr/share/fonts/truetype/crosextra/Caladea-%s.ttf'
name = lambda i: f's{i:02d}'


def shot(i): return importlib.import_module(name(i))


def save(a, file): os.makedirs(os.path.dirname(os.path.abspath(file)), exist_ok=True); Image.fromarray(a).save(file)


def drawing(plate, s, t, number=0):
    done = s.picture(t, number, plate.size) if hasattr(s, 'picture') else None          # a shot, or a part of one, that is no scene of forms
    if done is not None: return done
    q = s.scene(t); e = q['eye']; k = plate.size[0] / e.w
    if k != 1: e.w, e.h, e.k = *plate.size, e.k * k
    return plate.draw(q['forms'], q['eye'], q['lamps'], q.get('look'), number, q.get('after'))


def grey(s, t):
    """The same picture in clay, lit from the eye and from the first lamp: to see what is where."""
    q = s.scene(t); e, l = q['eye'], q['lamps'][0]; return np.round(255 * solid.clay(q['forms'], e, lamp=l.get('at', e.at + np.array([-1.0, 0, 1.5])))).astype(np.uint8)


def film(s, i, a, b):
    """The strokes of a picture are all sown at one second, so that every process draws the same ones: the second of the storyboard, or for a shot with cuts what CUTS says, ((starts at, sown at), ...)."""
    folk.Play.STILL = False; cuts = getattr(s, 'CUTS', ((0, s.BOARD),)); last = None
    for n in range(a, b):
        f = os.path.join(OUT, name(i), f'{n:04d}.png'); t = n / A_SECOND; k = max(j for j, c in enumerate(cuts) if c[0] <= t + 1e-6)
        if os.path.exists(f): continue
        if k != last:
            plate, last = Plate(), k; q = s.scene(cuts[k][1]) if hasattr(s, 'scene') else dict(forms=[]); [plate.strokes(g, g.get('name', f'{j}'), q['eye']) for j, g in enumerate(q['forms']) if g['kind'] not in ('flame', 'sky')]
        save(drawing(plate, s, t, n), f)


def board(i): return Image.open(os.path.join(OUT, 'board', name(i) + '.png')).convert('RGB')


def sheet(file, wide=800, gap=16, foot=36):
    """All the drawings on one sheet, three in a row, each with its number and its seconds."""
    high, rows = wide * 9 // 16, -(-len(LIST) // 3); a = Image.new('RGB', (3 * wide + 4 * gap, rows * (high + foot + gap) + gap), (18, 17, 16)); d = ImageDraw.Draw(a); f = ImageFont.truetype(FONT % 'Regular', 21)
    for k, s in enumerate(LIST):
        x, y = gap + k % 3 * (wide + gap), gap + k // 3 * (high + foot + gap); a.paste(board(s['shot']).resize((wide, high), Image.LANCZOS), (x, y)); d.text((x + 2, y + high + 5), f"{s['shot']}", (236, 226, 205), f); d.text((x + wide - 2, y + high + 5), f"{s['seconds']} s", (150, 143, 130), f, anchor='ra')
    def fitted(b, colours): p = Image.new('P', (1, 1)); p.putpalette(colours); return b.quantize(palette=p, dither=Image.Dither.NONE)
    red = [int(255 * c) for to in (INK, PAPER) for k in (0, 0.25, 0.5, 0.75) for c in RED + (to - RED) * k]; plain, some = a.copy(), []             # the red is so small that it would be left out; and where nothing is red, nothing may turn red, or a brown shadow would look like blood
    for k, s in enumerate(LIST):
        x, y = gap + k % 3 * (wide + gap), gap + k // 3 * (high + foot + gap); box = (x, y, x + wide, y + high)
        if (np.abs(np.asarray(a.crop(box)) / 255 - RED).max(-1) < 0.1).sum() > 9: plain.paste((9, 9, 9), box); some.append(box)
    few = plain.quantize(200, dither=Image.Dither.NONE).getpalette()[:600]; out = fitted(a, few); out.putpalette(few + red)
    for box in some: out.paste(fitted(a.crop(box), few + red), box)
    out.save(file, optimize=True)


def said(a, text):
    """A subtitle, under the picture's middle."""
    a = a.copy(); ImageDraw.Draw(a).text((a.width / 2, a.height - 44), text, (240, 232, 214), ImageFont.truetype(FONT % 'Regular', 34), anchor='mm', stroke_width=5, stroke_fill=(9, 9, 9)); return a


def heard(shots, file):
    """The sounds of these shots, one after the other."""
    t, out = 0, []; total = sum(s['seconds'] for s in shots)
    for s in shots: out += [{**x, 'at': round(t + x['at'], 3)} for x in s['sounds']]; t += s['seconds']
    json.dump(dict(seconds=total, sounds=out), open(file + '.json', 'w')); subprocess.run(['node', os.path.join(HERE, '..', 'sound', 'play.js'), file + '.json', file], check=True)


def encode(pictures, seconds, sound, file, crf, a_second=A_SECOND, tune='animation'): subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(a_second), '-i', pictures, '-i', sound, '-t', str(seconds), '-c:v', 'libx264', '-preset', 'slow', '-tune', tune, '-crf', str(crf), '-pix_fmt', 'yuv420p', '-r', '24', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', file], check=True)


def join(way, file, drawn, words, crf, a_second=A_SECOND, tune='animation'):
    """All the shots one after the other, with their sounds. `drawn(shot, number)` names the file of a drawing; with `words` the subtitles are put into the picture."""
    shutil.rmtree(way, ignore_errors=True); os.makedirs(way); n, made = 0, {}
    for s in LIST:
        for k in range(round(s['seconds'] * a_second)):
            f = drawn(s['shot'], k); text = ([w['say'] for w in s['words'] if w['at'] <= k / a_second < w['at'] + w['long'] + 0.4] or [None])[-1] if words else None
            if text and (f, text) not in made: made[f, text] = os.path.join(way, f'said-{len(made)}.png'); said(Image.open(f).convert('RGB'), text).save(made[f, text])
            os.symlink(made.get((f, text), os.path.abspath(f)), os.path.join(way, f'{n:04d}.png')); n += 1
    wav = os.path.join(way, 'sound.wav'); heard(LIST, wav); encode(os.path.join(way, '%04d.png'), sum(s['seconds'] for s in LIST), wav, file, crf, a_second, tune)


def reel(file): join(os.path.join(OUT, 'reel'), file, lambda i, k: os.path.join(OUT, 'board', name(i) + '.png'), True, 25)


def whole(file, words): join(os.path.join(OUT, 'whole'), file, lambda i, k: os.path.join(OUT, name(i), f'{k:04d}.png'), words, 31)


def clip(i, file): wav, s = os.path.join(OUT, name(i) + '.wav'), LIST[i - 1]; heard([s], wav); encode(os.path.join(OUT, name(i), '%04d.png'), s['seconds'], wav, file, 31)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('what', choices=('look', 'board', 'sheet', 'reel', 'shot', 'clip', 'whole')); p.add_argument('rest', nargs='*'); p.add_argument('--at', type=float); p.add_argument('--clay', action='store_true'); p.add_argument('--small', action='store_true'); p.add_argument('--words', action='store_true'); p.add_argument('--from', dest='first', type=int, default=0); p.add_argument('--to', dest='last', type=int); a = p.parse_args()
    if a.what == 'look': s = shot(int(a.rest[0])); t = s.BOARD if a.at is None else a.at; save(grey(s, t) if a.clay else drawing(Plate((640, 360) if a.small else (1280, 720)), s, t, int(t * A_SECOND)), a.rest[1])
    elif a.what == 'board':
        for i in map(int, a.rest or range(1, 15)): s = shot(i); save(drawing(Plate(), s, s.BOARD), os.path.join(OUT, 'board', name(i) + '.png'))
    elif a.what == 'sheet': sheet(os.path.join(SHOW, 'board.png'))
    elif a.what == 'reel': reel(os.path.join(SHOW, 'board.mp4'))
    elif a.what == 'whole': whole(a.rest[0] if a.rest else os.path.join(SHOW, 'ink-film.mp4'), a.words)
    elif a.what == 'clip': clip(int(a.rest[0]), os.path.join(SHOW, f'ink-{int(a.rest[0]):02d}.mp4'))
    else: i = int(a.rest[0]); s = shot(i); film(s, i, a.first, a.last or int(round(s.SECONDS * A_SECOND)))
