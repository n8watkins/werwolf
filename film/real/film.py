"""The same film once more, realistic: the scenes of the ink film with real light, 24 pictures a second.

  python real/film.py look 1 OUT.png [--at SECOND] [--size 1280x720] [--samples 16]     one picture
  python real/film.py shot 1 [--from 0] [--to 192]                                      every picture of a shot, into .cache/r01; those already there are left alone.
                                                                                        Every second one is traced, the one between comes from its neighbours
  python real/film.py clip 1                                                            a finished shot with its sound, out/real-01.mp4
  python real/film.py whole                                                             all the shots one after the other, out/real-film.mp4

It needs Blender as a Python package (pip install bpy) and the skins that forms/fetch.sh brings.
"""
import argparse, importlib.util, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'ink'), os.path.join(HERE, '..', 'ink', 'shots'), os.path.join(HERE, '..', 'forms')]
one = importlib.util.spec_from_file_location('ink_film', os.path.join(HERE, '..', 'ink', 'film.py')); ink = importlib.util.module_from_spec(one); one.loader.exec_module(ink)
import folk
from air import air
from between import between
from grade import grade
from shots import BREAKS, SHADOW, STAGE, ready
from solid import smooth
from stage import Stage

A_SECOND = 24

def moving(n, s, t, h=1 / 96):
    """The scene of a second, and how fast every point of it moves, for the blur."""
    q = ready(n, s.scene(t), t); a, b = ({(f.get('name'), len(f['p'])): f['p'] for f in ready(n, s.scene(x), x)['forms']} for x in (max(t - h, 0), t + h))
    for f in q['forms']:
        k = f.get('name'), len(f['p'])
        if k in a and k in b: f['speed'] = (b[k] - a[k]) / (t + h - max(t - h, 0))
    return q


def glow(x, wide=0.012, much=0.05):
    """What is very bright spills over a little, in the lens and in the smoke of the room."""
    b = np.minimum(np.maximum(x - 0.6, 0), 12); return x + much * sum(gaussian_filter(b, (wide * k * x.shape[1],) * 2 + (0,)) * m for k, m in ((1, 0.55), (5, 0.45)))


def through_lids(x, o):
    """What an eye sees that is `o` open: the lids are dark and soft, and what lies between them is not sharp yet."""
    if o > 0.999: return x
    h, w = x.shape[:2]; yy, xx = np.mgrid[0:h, 0:w] / np.array((h, w)).reshape(2, 1, 1); wide = (0.75 * o + 2.3 * o ** 5) * (1 - 0.55 * (xx * 2 - 1) ** 2); down = yy * 2 - 1.05; lid = smooth(0.0, 0.16, wide - down + 0.05) * smooth(0.0, 0.22, wide + down + 0.02) * smooth(0, 0.06, o)
    return gaussian_filter(x, ((0.3 + 9 * (1 - o)) * w / 1280,) * 2 + (0,)) * lid[..., None]


def developed(light, q, number):
    """The traced light, what the air adds to it, and the way of a film to see both."""
    x = glow(light + air(q, q['air'], light.shape[1::-1]) if q['air'] else light); return Image.fromarray((np.clip(grade(through_lids(x, q.get('lids', 1.0)), number), 0, 1) * 255 + 0.5).astype(np.uint8))


def once(file, make, write):
    """Makes a file that is not there yet, whole or not at all."""
    if not os.path.exists(file): write(file + '.new', make()); os.replace(file + '.new', file)


def shot(k, stage, s, way, first, last):
    """A part of a shot. The traced light is kept beside the pictures, because its neighbour needs it."""
    end = round(s.SECONDS * A_SECOND); cuts = {round(c[0] * A_SECOND) for c in getattr(s, 'CUTS', ())} | set(BREAKS.get(k, ())); os.makedirs(os.path.join(way, 'light'), exist_ok=True); scene = lambda n: ready(k, s.scene(n / A_SECOND), n / A_SECOND); at = lambda n: os.path.join(way, 'light', f'{n:04d}.npy')
    def save(file, light):
        with open(file, 'wb') as o: np.save(o, light.astype(np.float16))
    def traced(n): once(at(n), lambda: stage.picture(moving(k, s, n / A_SECOND), seed=n), save); return np.load(at(n)).astype(np.float32)
    for n in range(first, last or end):
        own = n % 2 == 0 or n + 1 >= (last or end) or n in cuts or n + 1 in cuts; once(os.path.join(way, f'{n:04d}.png'), lambda: developed(traced(n) if own else between(traced(n - 1), traced(n + 1), scene(n - 1), scene(n), scene(n + 1)), scene(n), n), lambda file, x: x.save(file, 'PNG'))


def shadow(way):
    """The last six seconds of shot 9 are "The shadow", which shadow/ has made already. Its pictures, taken out of the finished film where they are not there."""
    os.makedirs(way, exist_ok=True); first = round(SHADOW * A_SECOND)
    if not os.path.exists(os.path.join(way, f'{first:04d}.png')): subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ink.SHOW, 'shadow.mp4'), '-start_number', str(first), os.path.join(way, '%04d.png')], check=True)
    return first


def title(s, way):
    """The name of the game is no scene: the same letters as in ink, the rain twelve times a second."""
    os.makedirs(way, exist_ok=True); [Image.fromarray(s.picture(n / A_SECOND, n // 2, (1280, 720))).save(os.path.join(way, f'{n:04d}.png')) for n in range(round(s.SECONDS * A_SECOND))]


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('what', choices=('look', 'shot', 'clip', 'whole')); p.add_argument('number', type=int, nargs='?', default=0); p.add_argument('out', nargs='?'); p.add_argument('--words', action='store_true'); p.add_argument('--at', type=float); p.add_argument('--size', default='1280x720'); p.add_argument('--samples', type=int, default=16); p.add_argument('--from', dest='first', type=int, default=0); p.add_argument('--to', dest='last', type=int); a = p.parse_args()
    name = f'r{a.number:02d}'; way = os.path.join(ink.OUT, name)
    if a.what == 'whole': ink.join(os.path.join(ink.OUT, 'real'), a.out or os.path.join(ink.SHOW, 'real-film.mp4'), lambda i, k: os.path.join(ink.OUT, f'r{i:02d}', f'{k:04d}.png'), a.words, 25, A_SECOND, 'film')
    elif a.what == 'shot' and a.number == 13: title(ink.shot(13), way)
    elif a.what == 'clip': s = ink.LIST[a.number - 1]; wav = way + '.wav'; ink.heard([s], wav); ink.encode(os.path.join(way, '%04d.png'), s['seconds'], wav, os.path.join(ink.SHOW, f'real-{a.number:02d}.mp4'), 23, A_SECOND, 'film')
    else:
        s = ink.shot(a.number); folk.Play.STILL = a.what == 'look'; stage = Stage(ready(a.number, s.scene(s.BOARD), s.BOARD), tuple(map(int, a.size.split('x'))), a.samples, **STAGE.get(a.number, {}))
        if a.what == 'look': t = s.BOARD if a.at is None else a.at; q = moving(a.number, s, t); developed(stage.picture(q, seed=0), q, 0).save(a.out)
        else: shot(a.number, stage, s, way, a.first, a.last or (shadow(way) if a.number == 9 else None))
