"""14. Eyelids open. Grey morning, the first colour: a dirty hand on wet cobbles, and beside it the small wooden horse."""
from functools import lru_cache
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter
import folk, places, things
from body import Figure, turn, v
from places import bumps
from plate import INK, Look
from shape import grid, named, put
from solid import Eye, smooth

SECONDS, BOARD = 4, 3.0
X, Z, BIG = (1, 0, 0), (0, 0, 1), 10                     # ten times as large before the pen, or the shadows of small things come out coarse
EYE, WRIST = v(0.0, -0.56, 0.150), v(0.055, -0.110, 0.018)
HORSE, LIES = v(-0.128, -0.205, -0.004), turn(X, 34) @ turn(Z, -36) @ turn(X, -90)
WASH = {'cobbles': (0.63, 0.68, 0.745), 'water': (0.50, 0.58, 0.68), 'wall': (0.66, 0.70, 0.76), 'sky': (0.76, 0.81, 0.89), 'tom skin': (0.73, 0.665, 0.625), 'tom coat': (0.52, 0.49, 0.47), 'toy': (0.68, 0.59, 0.485)}      # what each wash lets through of red, green and blue
MOSS, MUD = v(0.54, 0.60, 0.46), v(0.42, 0.365, 0.32)
SKY = ((0.10, -0.80, -0.60), 0.55), ((0.05, 0.85, -0.50), 0.25), ((0.80, 0.10, -0.60), 0.35), ((-0.80, 0.10, -0.60), 0.25)      # a wide sky: four weak lights from four sides, all of them soft


@lru_cache(None)
def ground():
    xs, ys = np.concatenate([np.arange(-5, -2.2, 0.06), np.arange(-2.2, 2.6, 0.02), np.arange(2.6, 5, 0.06)]), places.rows(0.59, 14, 0.014, 0.018); x, y = np.meshgrid(xs, ys, indexing='ij'); h, run, tint, dome = places.setts(x, y, 0.145, 0.108, 7, 0.050, 0.08, 0.22, 6); h = h + 0.010 * bumps(x, y, 0.55, 4)
    far = places.skin('cobbles far', 'stone', np.stack([x, y, h], -1), run, line=0, gloss=(0.22, 0.16), dry=((0.40 + 0.06 * tint) * (0.55 + 0.45 * dome)).ravel(), shade=0.4); sky = grid('sky', np.stack([x * 4, 0 * x + 14, np.linspace(-1, 12, x.shape[1]) + 0 * x], -1), (1, 0, 0), name='sky', casts=False, edge=False)
    return places.cobbles_close(step=0.0034) + [far, places.pool('water far', xs, ys, h, -0.032, 1, gloss=(1.0, 0.45), line=0), sky] + put([places.masonry('wall left', 9, 2.4, 3, line=0)], turn(Z, 90), (-1.15, 1.2, -0.03)) + put([places.masonry('wall right', 9, 2.4, 5, line=0)], turn(Z, -90), (1.7, 11, -0.03))


@lru_cache(None)
def toy(): horse = named('toy', things.wooden_horse('lie', step=0.055, shade=0.85)); return put(horse, LIES, HORSE - v(0, 0, min((f['p'] @ LIES.T)[:, 2].min() for f in horse[:1])))


@lru_cache(None)
def tom(): return folk.tom()


def lying(t):
    """It is his own arm that he sees. It comes in from the right, where he lies; the palm is half open to the sky."""
    f = Figure(tom().b, (0.97, -0.10, 0), (-0.8, 0.10), hips=0.17, lean=80); f.arm('L', WRIST, elbow=(0.7, 0.1, 0.1), hand=(-0.78, 0.62, -0.02), palm=(0.0, -0.45, 0.90)); f.grip('L', 0.34 + 0.06 * smooth(2.4, 3.2, t), 0.4, thumb=(0.25, 0.3), index=0.22); return f


@lru_cache(None)
def play(): return folk.Play(tom(), lying, SECONDS)


def arm(t):
    """Only the hand and the arm, the rest of him is behind the eye. There is mud on the hand, and the end of the sleeve is torn; the cloth is made for this picture, because the coat ends too high up the arm."""
    b, pose = tom().b, lying(t); wrist = pose.spot('wrist.L'); up = pose.spot('lowerarm01.L') - wrist; up = up / np.linalg.norm(up); side = np.cross(up, Z); side = side / np.linalg.norm(side); over = np.cross(side, up)
    a, s = np.meshgrid(np.linspace(0, 2 * np.pi, 145), np.linspace(0, 1, 100), indexing='ij'); ring = lambda size, seed: bumps(np.cos(a), np.sin(a), size, seed, 3); end = 0.108 + 0.011 * ring(0.55, 3) + 0.050 * smooth(0.28, 0.0, np.abs(a - 0.62)) + 0.030 * smooth(0.20, 0.0, np.abs(a - 1.3)); q = end + s * (0.52 - end)
    r = 0.043 + 0.075 * q + 0.0045 * bumps(q + 0.03 * np.sin(a), np.cos(a) * 0.05, 0.035, 5, 3) + 0.004 * ring(0.5, 8); P = wrist + up * q[..., None] + side * (r * np.cos(a))[..., None] + over * (r * np.sin(a) * 0.86 - 0.006)[..., None]; P[..., 2] = np.maximum(P[..., 2], -0.012 + 0.003 * ring(0.3, 9)); k = np.arange(144) * 100
    skin = next(f for f in play()(t) if f['name'] == 'tom skin'); p = b.p[folk.skin(b)]; T = skin['t'][(np.linalg.norm(p - b.head['wrist.L'], axis=1) < 0.30)[skin['t']].all(1)]
    return [{**skin, 't': T, 'shade': 1.0 - 0.60 * dirt(p), 'line': 0.6}, grid('cloth', P, up, name='tom coat', shade=0.62, line=0.5, hem=np.stack([k, k + 100], 1))]


def dirt(p): return smooth(0.15, 0.6, bumps(p[:, 0] + p[:, 2], p[:, 1], 0.040, 4, 3))


def lids(t):
    """How far the eye is open: once half, closed again, then open."""
    return 0.42 * smooth(0.10, 0.45, t) * smooth(0.85, 0.60, t) + smooth(0.95, 2.3, t)


def painted(t, names):
    """Thin washes of water colour under the ink. They do not keep quite to the edges, and they are deeper where it is dark."""
    def after(pen, view, tone):
        h, w = tone.shape; y, x = np.mgrid[0:h, 0:w].astype(np.float32); s = 1280 / w; wave = lambda size, seed: bumps(x * s, y * s, size, seed, 3).astype(np.float32); sx, sy = np.clip(x + 3 / s * wave(60, 1), 0, w - 1).astype(int), np.clip(y + 3 / s * wave(60, 2), 0, h - 1).astype(int)
        table = np.array([next((c for n, c in WASH.items() if q.startswith(n)), (1, 1, 1)) for q in names], np.float32); who = view.id[sy, sx]; P = view.pos[sy, sx] / BIG; m = np.where(view.some[sy, sx][..., None], table[who], 1)
        stone = np.array([q.startswith('cobbles') for q in names])[who]; near = smooth(1.6, 0.6, view.z[sy, sx] / BIG); low = smooth(-0.004, -0.026, P[..., 2]) * stone * near; moss = low * smooth(0.0, 0.5, bumps(P[..., 0], P[..., 1], 0.16, 12, 3)); skin = np.array([q == 'tom skin' for q in names])[who]; mud = 0.4 * stone * near * smooth(0.25, 0.7, bumps(P[..., 0], P[..., 1], 0.12, 15, 3)) * (1 - moss) + skin * ((1 - view.shade[sy, sx]) / 0.60).clip(0, 1)
        for c, k in ((MUD, mud), (MOSS, moss)): m = m * (1 - k[..., None]) + c * k[..., None]
        deep = (0.80 + 0.28 * wave(170, 5) + 0.10 * wave(24, 6) + 0.45 * (1 - tone[sy, sx])) * (0.45 + 0.55 * smooth(9, 1.0, view.z[sy, sx] / BIG)); m = 1 - (1 - m) * deep[..., None].clip(0, 1.5); m = np.stack([gaussian_filter(m[..., k].astype(np.float32), 0.9 / s) for k in range(3)], -1)
        big = lambda a: cv2.resize(a.astype(np.float32), (pen.a.shape[1], pen.a.shape[0]), interpolation=cv2.INTER_LINEAR); a = pen.a.astype(np.float32) * big(m); o = lids(t)
        if o < 0.999:
            a = cv2.GaussianBlur(a, (0, 0), 0.3 + 9 * (1 - o) * pen.a.shape[1] / 2560); gap = (0.75 * o + 2.3 * o ** 5) * (1 - 0.55 * (x / w * 2 - 1) ** 2); dy = y / h * 2 - 1.05; lid = smooth(0.0, 0.16, gap - dy + 0.05) * smooth(0.0, 0.22, gap + dy + 0.02) * smooth(0, 0.06, o); a = a * big(lid)[..., None] + 255 * INK * (1 - big(lid)[..., None])
        pen.a[...] = np.round(a.clip(0, 255))
    return after


def scene(t):
    eye = Eye(EYE, (0.0, 0.2, 0.03), 55, roll=-5); suns = [dict(to=a, power=p, middle=(0, 0, 0), wide=5, size=0.10) for a, p in SKY]; forms = places.wet(ground() + [{**f, 'line': 0.6} for f in toy()] + arm(t), eye, suns); eye.at = eye.at * BIG
    return dict(forms=put(forms, size=BIG), eye=eye, lamps=[{**q, 'wide': q['wide'] * BIG, 'size': q['size'] * BIG, 'rim': 0} for q in suns], after=painted(t, [f['name'] for f in forms]), look=Look(gain=1.4, black=0.10, white=0.66, even=0.8, reach=0.015 * BIG, fog=lambda view: 0.72 * smooth(0.6 * BIG, 4 * BIG, view.z) + 0.2 * smooth(3 * BIG, 7 * BIG, view.z)))
