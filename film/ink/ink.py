"""The shadow, drawn in ink.

  python ink.py picture OUT.png [SECONDS]        one picture, the third swing if no second is given
  python ink.py page OUT.png                     the comic page
  python ink.py film FOLDER [--from 0] [--to 72] the six seconds, twelve drawings a second
"""
import argparse, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
import draw, forms, room, shot
from pen import INK, PAPER, swell

A_SECOND = 12


def shoulder(house):
    return draw.Shoulder(room.shoulder(), shot.SHOULDER, house.eye, (0.2, 0.0, 1.3))


def scene(house, t, number, him):
    """Himself is only seen once he is no man any more. The moon is always there, but only the dark shows it."""
    return draw.picture(house, t, number, moon=0.45 + 0.45 * float(shot.ease(*shot.DROWNS, t)), shoulder=him if shot.swing(t) >= 2 else None)


def save(a, file):
    os.makedirs(os.path.dirname(os.path.abspath(file)), exist_ok=True); Image.fromarray(a).save(file, optimize=True)


def framed(sheet, art, corners, r):
    """Put a picture on the page inside a crooked frame, with a border ruled by hand."""
    x0, y0 = (int(min(c[k] for c in corners)) - 6 for k in (0, 1)); h, w = art.shape[:2]; mask = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(mask).polygon([((x - x0) * 2, (y - y0) * 2) for x, y in corners], fill=255)
    m = np.asarray(mask.resize((w, h), Image.LANCZOS), np.float32)[..., None] / 255; at = sheet.a[y0:y0 + h, x0:x0 + w]; at[...] = np.round(at * (1 - m[:at.shape[0], :at.shape[1]]) + art[:at.shape[0], :at.shape[1]] * m[:at.shape[0], :at.shape[1]])
    for (ax, ay), (bx, by) in zip(corners, corners[1:] + corners[:1]):
        for _ in range(2):
            n = 60; t = np.linspace(-0.006, 1.006, n)[:, None]; p = np.array([ax, ay]) * (1 - t) + np.array([bx, by]) * t + gaussian_filter(r.normal(0, 5, (n, 2)), (7, 0)) * 0.7
            sheet.strokes([p], [(3.0 + 2.2 * swell(n, r, 0.1, 0.1)) * r.uniform(0.8, 1.2)])


def page(file):
    """Four narrow panels, one for each swing, and under them the wolf on the wall, the bowl on its side, the moon under the door."""
    r = np.random.default_rng(5); W, H = 1920, 1080; sheet = draw.Sheet(W, H); edge, gap, split = 30, 20, 462
    xs = [edge, 488, 962, 1428, W - edge]; lean = [0, 13, -11, 15, 0]; low = [split + 7, split - 6, split + 9, split - 4, split + 5]
    for i, t in enumerate(shot.PEAKS):
        a, b = (0 if i == 0 else gap / 2), (0 if i == 3 else gap / 2); L, R = xs[i], xs[i + 1]
        c = [(L + lean[i] + a, edge + r.uniform(-4, 4)), (R + lean[i + 1] - b, edge + r.uniform(-4, 4)), (R - lean[i + 1] - b, low[i + 1] - gap / 2), (L - lean[i] + a, low[i] - gap / 2)]
        w, h = (int(max(q[k] for q in c) - min(q[k] for q in c)) + 14 for k in (0, 1)); x = (-0.30, -0.08, -0.06, 0.02)[i]
        house = draw.House((w, h), dict(at=(x, -3.72, 1.10), to=(x, 0.0, 1.02), wide=2.42 * w / h * 1.02), pen=0.62); framed(sheet, scene(house, t, i, None), c, r)
    c = [(edge, low[0] + gap / 2), (W - edge, low[4] + gap / 2), (W - edge + 2, H - edge), (edge - 3, H - edge - 5)]; w, h = (int(max(q[k] for q in c) - min(q[k] for q in c)) + 14 for k in (0, 1))
    fallen = [(k, room.moved(room.turned(room.BOWL[q], 9), 1.75 * room.turn((0, 0, 1), 1.00) @ room.turn((1, 0, 0), 0.95), (0.66, -1.00, 0.140))) for k, q in forms.BOWL]
    house = draw.House((w, h), dict(at=(0.16, -3.45, 0.72), to=(0.16, 0.0, 0.83), wide=2.36 * w / h), table=False, extra=[*fallen, ('rag', room.rag())], pen=0.85)
    framed(sheet, draw.picture(house, 5.30, 9, moon=1.0, lamp=(0.0, shot.LAMP, 0.95), pool=(1.62, 3.0, 0.70)), c, r); save(sheet.a, file)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('what', choices=('picture', 'page', 'film')); p.add_argument('out'); p.add_argument('seconds', nargs='?', type=float, default=shot.PEAKS[2])
    p.add_argument('--from', dest='first', type=int, default=0); p.add_argument('--to', dest='last', type=int, default=int(shot.SECONDS * A_SECOND)); a = p.parse_args()
    if a.what == 'page': page(a.out); sys.exit()
    house = draw.House(extra=[('rag', room.rag())]); him = shoulder(house)
    if a.what == 'picture': save(scene(house, a.seconds, int(a.seconds * A_SECOND), him), a.out)
    else:
        os.makedirs(a.out, exist_ok=True)
        for i in range(a.first, a.last):
            f = os.path.join(a.out, f'{i:04d}.png')
            if not os.path.exists(f): save(scene(house, (i + 0.5) / A_SECOND, i, him), f); print(i, flush=True)
