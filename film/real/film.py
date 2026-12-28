"""The same film once more, realistic: the scenes of the ink film with real light, 24 pictures a second.

  python real/film.py look 1 OUT.png [--at SECOND] [--size 1280x720] [--samples 48]     one picture
  python real/film.py shot 1 [--from 0] [--to 192]                                      every picture of a shot, into .cache/r01; those already there are left alone
  python real/film.py clip 1                                                            a finished shot with its sound, out/real-01.mp4

It needs Blender as a Python package (pip install bpy) and the skins that forms/fetch.sh brings.
"""
import argparse, importlib.util, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'ink'), os.path.join(HERE, '..', 'ink', 'shots'), os.path.join(HERE, '..', 'forms')]
one = importlib.util.spec_from_file_location('ink_film', os.path.join(HERE, '..', 'ink', 'film.py')); ink = importlib.util.module_from_spec(one); one.loader.exec_module(ink)
import folk
from grade import grade
from stage import Stage

A_SECOND = 24
# How each shot is lit and taken, where that differs from the ink film: see Stage
LOOK = {1: dict(fire=95.0, stop=4.0, fill=[((-0.9, -0.5, 1.6), (0.15, 0.3, 0.75), 1.0, 0.28, (1.0, 0.55, 0.26))])}


def moving(s, t, h=1 / 96):
    """The scene of a second, and how fast every point of it moves, for the blur."""
    q = s.scene(t); a, b = ({(f.get('name'), len(f['p'])): f['p'] for f in s.scene(x)['forms']} for x in (max(t - h, 0), t + h))
    for f in q['forms']:
        k = f.get('name'), len(f['p'])
        if k in a and k in b: f['speed'] = (b[k] - a[k]) / (t + h - max(t - h, 0))
    return q


def picture(stage, s, t, number): return Image.fromarray((np.clip(grade(stage.picture(moving(s, t), seed=number), number), 0, 1) * 255 + 0.5).astype(np.uint8))


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('what', choices=('look', 'shot', 'clip')); p.add_argument('number', type=int); p.add_argument('out', nargs='?'); p.add_argument('--at', type=float); p.add_argument('--size', default='1280x720'); p.add_argument('--samples', type=int, default=48); p.add_argument('--from', dest='first', type=int, default=0); p.add_argument('--to', dest='last', type=int); a = p.parse_args()
    name = f'r{a.number:02d}'; way = os.path.join(ink.OUT, name)
    if a.what == 'clip': s = ink.LIST[a.number - 1]; wav = way + '.wav'; ink.heard([s], wav); ink.encode(os.path.join(way, '%04d.png'), s['seconds'], wav, os.path.join(ink.SHOW, f'real-{a.number:02d}.mp4'), 23, A_SECOND, 'film')
    else:
        s = ink.shot(a.number); folk.Play.STILL = a.what == 'look'; stage = Stage(s.scene(s.BOARD), tuple(map(int, a.size.split('x'))), a.samples, **LOOK.get(a.number, {}))
        if a.what == 'look': t = s.BOARD if a.at is None else a.at; picture(stage, s, t, int(t * A_SECOND)).save(a.out)
        else:
            os.makedirs(way, exist_ok=True)
            for n in range(a.first, a.last or round(s.SECONDS * A_SECOND)):
                f = os.path.join(way, f'{n:04d}.png')
                if not os.path.exists(f): picture(stage, s, n / A_SECOND, n).save(f + '.png'); os.replace(f + '.png', f)
