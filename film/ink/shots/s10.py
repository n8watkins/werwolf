"""10. Outside, moonlight. He hangs with his whole weight on the door and pulls it to, to keep them safe from what he becomes. A bent back in a torn shirt and a man's shadow, no more."""
from functools import lru_cache
import numpy as np
from scipy.spatial import cKDTree
import folk, places
from body import Figure, turn, v
from cloth import border
from plate import Look
from shape import put, rod
from solid import Eye, smooth

SECONDS, BOARD = 4, 1.8
Z = (0, 0, 1)
HINGE, STRAP = v(-1.98, -0.03, 0.03), 0.66                # the strap he pulls on sits this far from the hinge
MOON = (0.84, 0.52, -0.21)
TEARS = [((-0.02, 1.40), (0.03, 1.20), (-0.02, 0.98), 0.030), ((0.10, 1.34), (0.13, 1.16), (0.09, 1.04), 0.020), ((-0.13, 1.30), (-0.10, 1.18), (-0.14, 1.06), 0.017)]    # down his back: across and up at the top, in the middle, at the end, and how wide


def gap(t): return 0.62 * (1 - smooth(0.2, 1.5, t)) + 0.26 * (1 - smooth(1.8, 2.4, t))


def strap(t):
    """Where the strap leaves the door, and where his fist has it."""
    c, s = np.cos(gap(t)), np.sin(gap(t)); a = HINGE + v(STRAP * c + 0.03 * s, STRAP * s - 0.03 * c, 0.86); return a, a + v(0.13, -0.25, 0.06)


def father(t):
    """He comes out backwards, one step and another, and drags the door after him; then he hangs on the strap with all his weight."""
    hang = smooth(0.3, 1.6, t) + 0.5 * smooth(2.3, 3.8, t); back = 1 - smooth(0.0, 1.15, t); r, l, grope = smooth(0.0, 0.5, t), smooth(0.5, 1.0, t), smooth(0.35, 0.95, t); f = Figure(people().b, (-0.72 + 0.09 * hang - 0.40 * back, -0.54 - 0.24 * hang + 0.10 * back, 0), (-0.64, 0.77), hips=0.82 - 0.08 * hang, lean=10, side=4); f.bend('spine', (0, 1, 0), 22 + 9 * hang); f.bend('neck', (0, 1, 0), -10); f.bend('neck', (0, 0, 1), -46)
    f.leg('L', (-1.00 - 0.36 * (1 - l), -0.40 + 0.08 * (1 - l), 0.13 + 0.07 * np.sin(np.pi * l)), knee=(-0.5, 0.8, 0.1), foot=(-0.3, 1, 0.1)); f.leg('R', (-0.50 - 0.42 * (1 - r), -0.68 + 0.12 * (1 - r), 0.12 + 0.07 * np.sin(np.pi * r)), knee=(0.2, 1, 0), foot=(0.35, 1, 0))
    f.bring('L', (0, 0, 0), strap(t)[1], thumb=(0.7, 0.5), elbow=(-0.8, -0.3, -0.6), hand=(-0.5, 0.85, 0), palm=(0.85, 0.5, 0)); return f.arm('R', (-0.38 - 0.52 * (1 - grope), -0.075 - 0.10 * np.sin(np.pi * grope), 1.42 - 0.04 * (1 - grope)), elbow=(1, -0.4, -0.3), hand=(0.15, 0.12, 1), palm=(0, 1, -0.2)).grip('R', (0.10, 0.45, 0.45), 1.0, thumb=(1.0, 0.0))


@lru_cache(None)
def people(): return folk.tom()


@lru_cache(None)
def play(): return folk.Play(people(), father, SECONDS)


def torn(f):
    """His shirt with long tears down the back; the cloth is cut where it hung before he moved, so a tear stays where it is."""
    if f['name'] != 'tom coat': return f
    c = people().falls[0].p[f['t']].mean(1); hole = np.zeros(len(c), bool)
    for *line, wide in TEARS: y, z = np.array(line).T; at = np.interp(c[:, 2], z[::-1], y[::-1]); u = (z[0] - c[:, 2]) / (z[0] - z[-1]); hole |= (c[:, 0] < 0) & (u > 0) & (u < 1) & (np.abs(c[:, 1] - at) < wide * np.sin(np.pi * u.clip(0, 1)) ** 0.6 * (1 + 0.20 * np.sin(c[:, 2] * 41 + 2) + 0.10 * np.sin(c[:, 2] * 97)))
    turned = np.arctan2(c[:, 1], c[:, 0]); hole |= c[:, 2] < 0.55 + 0.07 * np.abs(np.sin(turned * 4.3)) ** 4 + 0.05 * np.abs(np.sin(turned * 7.1 + 1)) ** 6; t = f['t'][~hole]; return {**f, 't': t, 'hem': border(t)}


@lru_cache(None)
def place():
    """The front of the house, darker than by day, so that he is the light thing in the picture; the gable ends are not seen."""
    dim = {'house wall': 0.42, 'house frame': 0.22, 'house shutter': 0.0}; return [{**f, 'shade': dim[f['name']]} if f['name'] in dim else f for f in places.yard(leave=('door', 'trough')) if not f['name'].startswith('house end')]


@lru_cache(None)
def leaf(): f = places.planks('door', 0.80, 1.72, 41, 5, 0.04, 20); return {**f, 'shade': 0.62}


def bare(f, t):
    """What the tears show of his back lies in the dark of the shirt, or they would not be seen."""
    if f['name'] != 'tom skin': return f
    far = np.linalg.norm(f['p'] - father(t).spot('spine03'), axis=1); return {**f, 'shade': np.where(far < 0.30, 0.0, 0.95)}


@lru_cache(None)
def relief(): p = np.concatenate([f['p'] for f in place() if f['name'] in ('house wall', 'house frame')]); p = p[(p[:, 1] < 0.03) & (np.abs(p[:, 0]) < 2.6)]; return p, cKDTree(p[:, [0, 2]])


def shadow(forms):
    """His shadow, laid on the wall as a flat black shape. So low a moon would draw his bowed head out into a muzzle; here his outline is seen from 25 degrees beside him and only a third longer, and it stays a man's.
    What would lie below the foot of the wall comes back over the ground towards his feet."""
    wall, near = relief(); c, s = np.cos(np.radians(25)), np.sin(np.radians(25)); out = []
    for f in forms:
        q = f['p'] - (-0.75, -0.6, 0); x = 0.42 + 1.36 * (q[:, 0] * c - q[:, 1] * s); z = 1.08 * q[:, 2] - 0.14; low = np.maximum(0.10 - z, 0) / 0.40; y = wall[near.query(np.stack([x, z], 1), 8)[1], 1].min(1) - 0.008
        out.append({**f, 'name': 'shadow ' + f['name'], 'kind': 'dark', 'p': np.stack([x - 1.6 * low, y - low, np.maximum(z, 0.115)], 1), 'shade': 0.0, 'edge': False, 'casts': False, 'hem': np.zeros((0, 2), int)})
    return out


def scene(t):
    a, fist = strap(t); him = play()(t); lot = dict(to=MOON, middle=(-0.6, -1, 0.5), wide=7, power=1.7)
    door = put([leaf()], turn(Z, np.degrees(gap(t))), HINGE); line = rod('leather', [a + (-0.01, 0.02, 0.05), a + (0.01, -0.03, 0.04), fist + (0, 0.02, 0.015), fist + (0.02, -0.03, 0), fist + (0, 0.02, -0.015), a + (0.01, -0.03, -0.04), a + (-0.01, 0.02, -0.05)], 0.008, 8, shade=0.5, name='strap', edge=False)
    eye = Eye((-1.90, -3.52, 0.88), (-0.42, 0, 0.88), 52)
    return dict(forms=place() + door + [line] + shadow(him) + [bare(torn({**f, 'casts': False, 'shade': 0.55} if f['name'] == 'tom coat' else {**f, 'casts': False}), t) for f in him], eye=eye, lamps=[lot], look=Look())
