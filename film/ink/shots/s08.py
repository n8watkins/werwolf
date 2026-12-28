"""8. The carriage takes the light with it, down the dark lane. Near by, in the wheel ruts, Tom's hand finds the small wooden horse in the mud."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, v
from places import bumps
from plate import Look
from riders import Rider
from shape import grid, named, put
from solid import KINDS, Eye, smooth

SECONDS, BOARD = 5, 2.8
X, Z, BIG = (1, 0, 0), (0, 0, 1), 10                     # everything is put before the pen ten times as large, or the shadows of a horse of 9 cm come out coarse
EYE, WATER = v(0, 0, 0.125), -0.032
HORSE, SLOPE, YAW = v(0.092, 0.315, 0.012), 40, -34        # where the horse lies: on a clod at the edge of the rut, which leans towards us
LIES = turn(X, SLOPE) @ turn(Z, YAW) @ turn(X, -90)


def lane(y): return 0.70 + 0.0085 * np.asarray(y, float) ** 2      # the middle of the way of the carriage: it bends to the right


def away(t): return 10.4 + 2.5 * t                        # how far the carriage has gone


def on(t, side=0.0, ahead=0.0):
    """A place on the lane beside the carriage, and the turn of what goes there."""
    y = away(t) + ahead; a = np.arctan(0.017 * y); return v(lane(y) + side * np.cos(a), y - side * np.sin(a), 0), turn(Z, 90 - np.degrees(a))


def height(x, y):
    way = [(lane(q), q) for q in np.arange(-2, 40, 1.0)]; h = 0.030 * bumps(x, y, 1.6, 2) + 0.012 * bumps(x, y, 0.30, 3) + 0.0045 * bumps(x, y, 0.075, 8) + 0.0022 * bumps(x, y, 0.024, 11, 3) + places.ruts(x, y, way, 5, deep=0.075, wide=0.13)
    for a, b, q, d in ((-0.36, 0.98, 1.9, 0.040), (-0.20, 0.66, 1.5, 0.036), (0.46, 0.62, 1.2, 0.036), (0.52, 1.08, 1.5, 0.040), (0.30, 0.86, 1.3, 0.034)): places.hoof(h, x, y, (a, b), q, d, 0.066)
    q = np.hypot((x - HORSE[0] - 0.03) / 0.105, (y - HORSE[1] + 0.03) / 0.085); w = smooth(1.5, 0.8, q); return h * (1 - w) + w * (HORSE[2] + np.maximum(np.tan(np.radians(SLOPE)) * (y - HORSE[1]), -0.040) + 0.006 * bumps(x, y, 0.055, 8) + 0.0025 * bumps(x, y, 0.018, 11))


@lru_cache(None)
def ground():
    out = []
    for n, xs, ys, every in (('near', np.arange(-0.75, 0.96, 0.0055), np.arange(-0.02, 1.30, 0.0055), 2), ('far', np.concatenate([-np.geomspace(12, 0.8, 34), np.arange(-0.75, 6.4, 0.035), np.geomspace(6.5, 18, 24)]), places.rows(1.29, 34, 0.018, 0.022), 1)):
        x, y = np.meshgrid(xs, ys, indexing='ij'); h = height(x, y); dark = 0.075 + 0.085 * smooth(0.25, 0.70, y).ravel(); out += [places.soil(f'mud {n}', xs, ys, h, blur=2.0, shade=dark, gloss=(0.5 * dark, 0.14), dry=dark), places.pool(f'water {n}', xs, ys, h, WATER, every, gloss=(1.0, 0.24))]
    return out


@lru_cache(None)
def bed():
    """Where the horse's own middle comes to when it lies on its side, half sunk in."""
    n = turn(X, SLOPE) @ Z; return HORSE - n * (min((f['p'] @ LIES.T @ n).min() for f in things.wooden_horse(None)) + 0.010)


@lru_cache(None)
def toy():
    way = HORSE[:2] + np.array([(0.030, -0.062), (0.010, -0.078), (-0.020, -0.074), (-0.036, -0.052), (-0.058, -0.050), (-0.066, -0.078), (-0.050, -0.104), (-0.058, -0.135)]); path = (np.column_stack([way, height(*way.T) + 0.002]) - bed()) @ LIES
    horse, *string = named('toy', things.wooden_horse(list(path), step=0.055, shade=0.80)); return put([horse] + [{**f, 'shade': 1.0} for f in string], LIES, bed())


@lru_cache(None)
def fences(): return [{**f, 'shade': 0.02, 'edge': False} for s, a, b in ((-1, 11, 26), (1, 13, 27)) for f in places.wattle(f'fence {s}', [(lane(y) + s * 3.1, y) for y in np.linspace(a, b, 9)], 1.0, 12 + s, fine=0.2)]


@lru_cache(None)
def people(): return folk.tom(), folk.gervase(), folk.friend()


def father(t):
    """He lies in the mud beside the way, outside the picture. Only his left arm reaches into it, until his fingers are on the rump of the horse. They feel what it is, and then they lie over its back and stay there."""
    come, over, shut = smooth(1.5, 2.7, t), 0.42 * smooth(3.1, 3.9, t), smooth(3.5, 4.4, t); f = Figure(people()[0].b, (-0.93, 0.72, 0), (0.8, -0.6), hips=0.17, lean=80); f.bend('neck', (0, 0, 1), -40); n = turn(X, SLOPE) @ Z
    f.grip('L', 0.14, 0.5, thumb=(0, 0.05), index=0.07); goal = LIES @ v(-0.030, -0.012, 0.046) + bed() + v(0, 0, 0.006) - (1 - come) * v(0.28, -0.08, -0.02); w = goal - v(0.18, 0, 0); arm = lambda w, k: f.arm('L', w, elbow=(-0.3, 0.8, 0.0), hand=v(0.95, -0.22, -0.06) * (1 - k) + v(0.97, 0.05, -0.22) * k, palm=v(-0.05, -0.25, -1) * (1 - k) - n * k)
    for _ in range(6): arm(w, 0); w = w + goal - f.spot('finger2-3.L', True)
    arm(w + (bed() + n * 0.046 - v(0.088, 0, 0) - w) * over + n * 0.018 * np.sin(np.pi * over), over); return f.grip('L', 0.14 + 0.10 * shut, 0.5, thumb=(0.22 * shut, 0.05), index=0.07 + 0.10 * shut)


@lru_cache(None)
def cast(): a, b, c = people(); ride = lambda who, q, name: Rider(who, (0, 0, 0), 0, SECONDS, name=name, phase=lambda t: (away(t) / 1.26 + q) % 1.0); return folk.Play(a, father, SECONDS), ride(b, 0.0, 'gervase horse'), ride(c, 0.4, 'friend horse')


def muddy(forms, k):
    """Mud on his skin. It goes along with the hand. The share k of the light is left on his arm; the hand keeps it longest."""
    b = people()[0].b; p = b.p[folk.skin(b)]; arm = smooth(0.0, 0.05, np.linalg.norm(p - b.tail['finger2-3.L'], axis=1) - 0.17)
    return [{**f, 'shade': (1.0 - 0.65 * smooth(0.05, 0.4, bumps(p[:, 0] + p[:, 2], p[:, 1], 0.045, 4, 3))) * (1 - (1 - k) * arm)} if f['name'] == 'tom skin' else f for f in forms]


def holes(forms, shade): return [{**f, 'shade': shade} for f in forms]             # the lords and what is theirs


def mist(lamp):
    """The wet air behind them, in which the light of their lantern stands. Its strokes are the rays."""
    m = EYE + (lamp - EYE) * (1 + 6 / lamp[1]); x, z = np.meshgrid(np.arange(-7, 7, 0.16), np.arange(-1, 7, 0.16), indexing='ij'); P = np.stack([m[0] + x, m[1] + 0 * x, z], -1); return grid('cloth', P, np.stack([1 + 0 * x, 0 * x, 0.25 * bumps(x, z, 1.5, 6)], -1), name='mist', casts=False, edge=False, long=110, shade=((0.65 + 0.30 * bumps(x, z, 1.2, 7, 4, (4, 1))) * smooth(1.0, 0.35, np.hypot(x / 5.5, (z - m[2]) / 3.4))).ravel()), m


def fading(f, k):
    """Of what the wet ground and the air give back of the lantern only the share k is left, and the water is not quite still."""
    p = f['p']; calm = smooth(-0.9, 0.5, bumps(p[:, 0], p[:, 1], 0.09, 6, 3, (5, 1))) if f['name'].startswith('water') else 1
    return {**f, 'shade': f['dry'] + (f['shade'] * calm - f['dry']) * k} if 'gloss' in f else {**f, 'shade': f['shade'] * k} if f['name'] == 'mist' else {**f, 'shade': f.get('shade', KINDS['cloth'][0]) * (0.12 + 0.88 * k)} if f['name'] == 'tom coat' else f


def scene(t):
    man, one, two = cast(); eye = Eye(EYE, (0.0, 1.0, -0.005), 60); at, R = on(t); wagon = put(named('wagon', things.carriage(rolled=np.degrees(away(t) / 0.56), pole=False)), R, at); hang = at + R @ v(-1.72, 0.16, 1.12); flame = hang + things.LANTERN['flame']; air, glow = mist(flame)
    forms = ground() + fences() + toy() + muddy(man(t), smooth(4.4, 3.0, t)) + holes(wagon, 0.02) + [air] + put(named('lantern', things.lantern(t=t)), R, hang)
    for r, side, ahead in ((one, -1.9, -0.9), (two, 1.7, 0.6)): p, w = on(t, side, ahead); forms += put(holes(r.forms(t), 0.005), w, p)
    lamps = [dict(at=flame, power=740 * smooth(4.2, 1.0, t), size=0.03, open=(-R[:, 0], 70, 95)), dict(at=glow - (0, 1.2, 0), power=5.9 * smooth(4.2, 1.0, t), open=((0, 1, 0), 75, 88), rim=0)]; forms = [fading(f, smooth(4.2, 2.8, t)) for f in places.wet(forms, eye, lamps[:1])]
    lamps = [{**q, 'at': q['at'] * BIG, 'size': q.get('size', 0.02) * BIG, 'power': q['power'] * BIG ** 2} for q in lamps] + [dict(to=(-0.30, 0.15, -0.85), power=0.60 - 0.55 * smooth(2.8, 4.7, t), middle=HORSE * BIG, wide=2.4 * BIG, size=0.01 * BIG, rim=0.35 + 0.65 * smooth(4.4, 3.0, t))]; eye.at = eye.at * BIG
    return dict(forms=put(forms, size=BIG), eye=eye, lamps=lamps, look=Look(white=0.62, even=0.5, reach=0.012 * BIG, thick=(1.0, 4.0)))
