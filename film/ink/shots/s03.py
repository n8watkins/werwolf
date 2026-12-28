"""3. From inside the dark house: Agnes fills the third bowl. Beyond the window the whole lane stands still and listens to the bell; she has not heard it."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, v
from plate import Look
from shape import named, put, rod
from solid import Eye, smooth

SECONDS, BOARD = 5, 2.5
X, Y, Z = np.eye(3)
EYE, TOP = v(0.6, -1.0, 1.0), 0.75                                                    # all that is inside is measured from the floor below the eye: x to the right, y into the picture
HERE, BOWL, WINDOW = EYE * (1, 1, 0), v(-0.20, 1.02, TOP), (-0.60, 0.66, 0.84, 1.36)
LANE = ((0.10, 7.0, 12), (1.32, 9.5, 5), (2.62, 13, 18), (3.45, 11, 8))                # the neighbours, and which way they go: a man with a hoe, a woman with a pail, a man with sticks, a woman with a basket


def go(t): return 1 - smooth(1.2, 1.65, t) + smooth(4.2, 4.7, t)                       # how much they walk: they stand still for one breath


def ladle(t):
    """Where it is, how it is turned, and whether it pours: twice into the bowl, once between them to the pot beside her."""
    away = smooth(1.1, 1.6, t) * smooth(2.2, 1.7, t); tip = 32 * smooth(1.1, 0.8, t) + 32 * smooth(2.1, 2.4, t) * smooth(4.6, 4.2, t); return BOWL + v(-0.35 * away, 0, 0.10 + 0.06 * away), turn(X, tip) @ turn(Y, 4), tip > 24


@lru_cache(None)
def people(): return folk.agnes(), folk.tom(), folk.agnes(), folk.tom(), folk.agnes()


def mother(t):
    at, R, _ = ladle(t); f = Figure(people()[0].b, (-0.70, 1.02, 0), (1, 0)); f.bend('spine', (0, 1, 0), 18); f.bend('neck', (0, 1, 0), 24)
    f.bring('L', (0, 0, 0), at + R @ v(-0.088, 0, 0.180) + v(0.026, -0.012, 0), curl=0.75, thumb=(0.7, 0.3), slant=8, elbow=(-0.4, 0.5, -0.7), hand=(0.9, 0, 0.40), palm=(0, -1, 0.2))
    f.arm('R', BOWL + v(-0.175, -0.085, 0.085), elbow=(-0.5, -0.6, -0.2), hand=(1, 0.10, -0.12), palm=(0.1, 0.85, -0.5)).grip('R', 0.16, 0.1, thumb=(0.1, 0.3)); return f


def neighbour(k):
    def pose(t):
        f = Figure(people()[k + 1].b, (0, 0, 0), (1, 0)); w = go(t); s = 0.24 * np.sin(2 * np.pi * 0.95 * t + k) * w
        if k == 2: f.bend('spine', (0, 1, 0), 16)
        for q, side, x in (('L', 1, 0.14), ('R', -1, -0.12)): f.leg(q, (x * (1 - w) + s * side, 0.09 * side, 0.09 + 0.05 * w * max(0, s * side / 0.24)))
        l, r = (((0.10, 0.24, 0.84), (0.26, -0.17, 1.30)), ((0.34, 0.05, 0.80), (0.34, -0.05, 0.80)), ((0.16, 0.22, 0.86), (0.18, -0.20, 1.44)), ((0.30, 0.17, 0.98), (0.30, -0.17, 0.98)))[k]
        f.arm('L', l).grip('L', 0.5); f.arm('R', r).grip('R', 0.8); return f.look(v(4, 0, 1.0) * w + v(4, 0, 2.3) * (1 - w))
    return pose


@lru_cache(None)
def burdens():
    r = np.random.default_rng(3); pail = [(0.001, 0), (0.105, 0), (0.13, 0.25), (0.12, 0.25), (0.10, 0.02), (0.001, 0.02)]; bow = [(0.12 * np.cos(a), 0, 0.25 + 0.17 * np.sin(a)) for a in np.linspace(0, np.pi, 9)]
    sticks = [rod('wood', [(-0.62 + r.normal(0, 0.05), y, z), (0, y * 0.5, z * 0.6 + r.normal(0, 0.01)), (0.50 + r.normal(0, 0.06), y * 1.2, z)], r.uniform(0.010, 0.018), 6) for y, z in r.normal(0, 0.055, (16, 2))]
    return [rod('wood', [(0.50, -0.14, 1.20), (-0.15, -0.17, 1.44), (-0.78, -0.20, 1.66)], 0.017, 8), rod('metal', [(-0.76, -0.20, 1.65), (-0.80, -0.20, 1.52), (-0.77, -0.20, 1.42)], [0.012, 0.035, 0.060], 6)], put([things.turned('wood', pail, 28, 20), rod('metal', bow, 0.006, 6)], at=(0.40, 0, 0.38)), put(sticks, turn(Y, -8), (0.0, -0.17, 1.50)), put([things.turned('straw', [(0.001, 0), (0.14, 0), (0.25, 0.20), (0.24, 0.20), (0.13, 0.02), (0.001, 0.02)], 32, 20)], at=(0.40, 0, 0.90))


@lru_cache(None)
def plays(): return [folk.Play(p, neighbour(k - 1) if k else mother, SECONDS) for k, p in enumerate(people())]


@lru_cache(None)
def lane():
    """The village, its houses moved apart so that the people stand against the last light."""
    away = {'house 3': (3.6, 0, 0), 'house 7': (-12.5, 0, 0), 'tree 2': (-4.5, 0, 0), 'tree 3': (3.0, 0, 0)}; return [f for g in places.village(('house 0', 'house 1', 'house 2', 'house 4', 'house 5', 'house 6', 'well', 'fence', 'tree 0', 'tree 1', 'tree 4')) for f in put([g], at=away.get(g['name'][:7].strip(), (0, 0, 0)))]


@lru_cache(None)
def wall():
    a, b, c, d = WINDOW; s = 1.6; out = [places.daub('wall', 2 * s, 2.4, holes=((a + s, b + s, c, d),)), places.frame('frame', 2 * s, 2.3, 7, window=(a + s, b + s, c, d), fine=0.03, around=24)]
    return put([{**f, 'shade': f.get('shade', 0.45) * 0.25} for f in out], at=(-s, 1.55, 0))


def scene(t):
    P = plays(); at, R, pours = ladle(t); inside = [*wall(), *put(named('table', things.table_edge(2.0, 0.62, shade=0.22)), at=(0, 0.78, TOP)), *put(named('ladle', things.ladle(shade=0.8)), R, at), *({**f, 'coarser': 0.7} for f in P[0](t))]
    for i in range(3): inside += put(named(f'bowl {i}', things.bowl(0.85 if i else 0.25 + 0.12 * t, shade=0.9)), at=BOWL + v(0.255 * i, 0.02 * (i == 1), 0))
    if pours: lip = at + v(0, -0.055, 0.006); inside.append(rod('clay', [lip, lip + v(0, -0.008, -0.012), lip + v(0.001, -0.010, -0.05), lip * (1, 1, 0) + v(0, -0.010, TOP + 0.05)], [0.007, 0.005, 0.003, 0.004], name='stew', shade=0.95))
    out = [*lane()]; far = 0.95 * (min(t, 0.85) - 0.85 + max(t - 4.45, 0))
    for k, (x, y, a) in enumerate(LANE): W = turn(Z, a); out += named(f'neighbour {k}', put(P[k + 1](t) + burdens()[k], W, v(x, y, 0) + W @ v(far, 0, 0)))
    eye = Eye(EYE, EYE + v(0, 1, -0.03), 50); lamps = [dict(to=(-0.20, -1, -0.16), power=1.3, middle=(4, 20, 0), wide=90, detail=3000), dict(at=(6, 58, 2), power=6500, open=((0, 1, 0.3), 75, 85), rim=0), dict(at=HERE + v(0.42, 0.05, 1.28), power=0.72, size=0.08)]
    return dict(forms=places.wet(out, eye, lamps[:1]) + put(inside, at=HERE), eye=eye, lamps=lamps, look=Look(gain=1.2, white=0.64, thick=(1.0, 4.0), even=0.8, fill=0.05))
