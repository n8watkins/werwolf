"""7. Tom runs after the carriage and is struck down: one sees it as a shadow on the wall of his house. Then Gervase, who has not got off his horse, cuts his own palm
and presses it on Tom's brow. The first heartbeat is Tom's."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, unit, v
from plate import Look
from riders import Rider
from shape import form, grid, named, normals, put
from solid import Eye, keys, smooth
from walk import Way, walk

SECONDS, BOARD = 8, 7.7
PALM, BROW = 2.6, 5.25                                     # where one picture ends and the next begins
CUTS = ((0, 1.4), (PALM, 4.6), (BROW, 6.6))
Z = (0, 0, 1)

# ---- The blow, a shadow on the wall --------------------------------------------------------------------------
HIT = 1.72; RUN, STEP, LORD = Way((-2.45, -0.9), (1.5, -0.9)), 0.72, v(0.78, -0.95, 0)


def runs(t):
    """Three long steps with one arm out, then the blow turns his head away and he goes down under it."""
    k = min(t, HIT); f = walk(crowd()[0].b, RUN, 0.30 + 1.85 * (k / HIT) ** 0.9, STEP, lean=5, lift=0.09); fall, hit = smooth(HIT + 0.06, HIT + 0.66, t), smooth(HIT - 0.02, HIT + 0.14, t)
    if fall > 0: f = Figure(crowd()[0].b, f.at * (1, 1, 0) + v(-0.50 * fall, 0, 0), (1, 0), hips=0.92 - 0.62 * fall, lean=5 - 22 * fall); q = f.at * (1, 1, 0); f.leg('L', q + v(0.20 + 0.25 * fall, 0.09, 0.09)); f.leg('R', q + v(-0.26 + 0.30 * fall, -0.09, 0.10))
    f.bend('spine', (0, 1, 0), 6 - 16 * hit).bend('neck', (0, 1, 0), -12 + 34 * hit).bend('neck', (0, 0, 1), 62 * hit); s = f.spot('upperarm01.R')
    f.arm('R', s + v(0.50 - 0.10 * hit, 0, -0.06 + 0.10 * hit), elbow=v(0, 0, -1), hand=v(1, 0, 0.15 + 0.5 * hit), palm=v(0, 1, -0.3)).grip('R', 0.15, 0.9, thumb=(0.0, 0.1)); s = f.spot('upperarm01.L')
    return f.arm('L', s + v(-0.16, 0, -0.42), elbow=v(-1, 0, -0.2), hand=v(0.2, 0, -1)).grip('L', 0.5)


def strikes(t):
    """He rides away from us and has turned round to him: up goes his open hand, and down across the face, without his getting up for it."""
    f = Figure(crowd()[1].b, LORD, (0.35, 1), hips=1.03, lean=0); swing = smooth(1.50, HIT, t); f.bend('spine', (0, 0, 1), 40 + 12 * swing).bend('spine', (1, 0, 0), 4 - 16 * swing + 8 * smooth(HIT + 0.2, HIT + 0.7, t)); s = f.spot('upperarm01.L')
    w = s + keys(t, (0.45, (-0.12, 0, -0.50)), (0.85, (-0.42, 0, -0.12)), (1.25, (-0.30, 0, 0.29)), (1.48, (-0.24, 0, 0.32)), (1.60, (-0.44, 0, 0.26)), (HIT, (-0.46, 0, 0.00)), (HIT + 0.20, (-0.36, 0, -0.36)), (2.6, (-0.22, 0, -0.48))); way = unit(w - s); f.arm('R', f.spot('upperarm01.R') + v(0.02, 0.05, -0.50), elbow=(0, 0, -1)).grip('R', 0.6)
    return f.arm('L', w, elbow=keys(t, (0.45, (-0.3, 0, -0.3)), (1.25, (-1, 0, -0.7)), (1.5, (-1, 0, -0.5)), (HIT, (0, 0, 1.0)), (2.2, (-0.6, 0, 0.6))), hand=unit(way + keys(t, (0.85, (0, 0, 0.3)), (1.25, (0.45, 0, 0.6)), (1.5, (0.6, 0, 0.5)), (HIT, (-0.1, 0, 0.05)), (2.2, (0, 0, -0.2)))), palm=(0, 1, 0)).grip('L', 0.12, 0.8, thumb=(0.0, 0.0)).look(f.spot('head') + v(-1, 0.05, -0.25), 0.95)


@lru_cache(None)
def mantle():
    """His cloak with its broad edge of fur, laid round him as he sits. It does not move: let fall for itself it goes up with his arm like a wing."""
    a, h = np.meshgrid(np.linspace(0, 2 * np.pi, 97), np.linspace(0, 1, 40)); r = np.random.default_rng(5); fold = 1 + 0.05 * h * np.sin(a * 7 + 1) + 0.03 * h * np.sin(a * 13); out = np.interp(h, [0, 0.10, 0.22, 0.5, 1], [0.085, 0.175, 0.235, 0.30, 0.42]) * fold; cloth = np.stack([0.03 + out * np.cos(a) * np.where(np.cos(a) < 0, 0.72, 1), 0.6 * out * np.sin(a), 1.60 - 1.05 * h ** 1.1], -1)
    a, u = np.meshgrid(np.linspace(0, 2 * np.pi, 121), np.linspace(0, 2 * np.pi, 13)); lump = 0.042 * (1 + 0.22 * np.interp(a, np.linspace(0, 2 * np.pi, 41), r.normal(size=41))); fur = np.stack([0.025 + (0.115 + lump * np.cos(u)) * np.cos(a), (0.09 + lump * np.cos(u)) * np.sin(a), 1.575 + lump * np.sin(u) - 0.02 * np.cos(a)], -1)
    return put([grid('dark', cloth, name='mantle'), grid('dark', fur, name='mantle edge')], at=LORD)


@lru_cache(None)
def grown():
    """What tells Tom from a boy when only his outline is seen: a full beard under the chin, and hair to the shoulders that flies behind him."""
    b = crowd()[0].b; e, ear, _, k = folk._face(b); own = folk.skin(b); p, n = b.p[own], folk.shell(b)[own]; x, z = p[:, 0], (p[:, 2] - e[2]) / k; lock = lambda name, on, way, long, thick, **more: folk.locks(b, 'dark', name, p[on], np.tile(unit(v(*way)), (on.sum(), 1)), long, thick, hairs=10, **more)
    chin = (z < -0.080) & (z > -0.128) & (x > ear[0] + 0.02) & (n[:, 2] < 0.6); nape = (z > -0.06) & (z < 0.09) & (x < ear[0] - 0.015) & (np.arange(len(p)) % 3 == 0)
    return lock('chin', chin, (0.70, 0, -1), 0.042, 0.0090, seed=3, stray=0.10, fall=0.10), lock('shock', nape, (-1, 0, -0.60), 0.17, 0.011, seed=12, stray=0.16, fall=0.24)


def broad(forms, by=0.009):
    """A shadow is all there is of him, and the strokes eat at its edge."""
    return [{**f, 'p': f['p'] + normals(f['p'], f['t']) * by} if f['kind'] in ('skin', 'cloth') else f for f in forms]


def ring(f, s, size=1.0):
    """On the third finger of that hand, with a stone."""
    a, b = f.spot(f'finger4-1.{s}'), f.spot(f'finger4-1.{s}', True); d, n = f._hand(s); n = f.R[f'wrist.{s}'] @ n; m = a + (b - a) * 0.60; x = unit(b - a); y = unit(np.cross(n, x)); n = np.cross(x, y) * np.sign(n @ np.cross(x, y)); q = np.linspace(0, 2 * np.pi, 25)
    return [things.rod('metal', m + (0.0108 + 0.0012 * (size - 1)) * (np.cos(q)[:, None] * y + np.sin(q)[:, None] * n), 0.0021 * size, 7, fine=0.003, name='ring'), things.ball('metal', m - n * (0.0125 + 0.004 * (size - 1)), 0.0062 * size, 8, name='ring stone')]


@lru_cache(None)
def wall():
    """The same wall further along, where there is neither door nor window."""
    return put([places.daub('house wall', 5.4, 2.6, (1.7, -1), 0.032, 1.8, light=0.85), places.cracks('house crack', 5.4, 2.4, 11, 1.2), places.frame('house frame', 5.4, 2.5, 21, None, None, 0.16, 0.045, 18, bay=1.35)], at=(-3.55, 0, 0))


LAMP = v(0.0, -7.4, 1.30)


def laid(forms, y=-0.10):
    """The shadow of these forms as a flat black shape close before the wall, or the pen would blur beard and fingers."""
    flat = lambda d: LAMP + d * ((y - LAMP[1]) / d[:, 1:2]); return [form('dark', flat(f['p'] - LAMP), f['t'], f['run'], name='shadow ' + f['name'], shade=0.0, edge=False, casts=False) for f in forms]


def blow(t):
    a, b = shadows(); tom, lord = broad(a(t)), b(t); tom += [w.at(a.person.now) for w in grown()]
    return dict(forms=wall() + laid(tom + [f for f in lord if 'cloak' not in f['name']] + mantle() + ring(b.person.now, 'L', 2.0)), eye=Eye((0.06, -4.1, 1.44), (0.06, 0, 1.44), 36.5), lamps=[dict(at=LAMP, power=30, size=0.05, open=(v(0.04, 0, 1.42) - LAMP, 5.0, 10.5))], look=Look(gain=1.3, white=0.66, thick=(1.0, 4.0)))


# ---- The palm, and the brow ----------------------------------------------------------------------------------
KNEE = v(0.18, -0.62, 0)                                   # where Tom kneels, under the stirrup


def father(t):
    """On one knee, half up; what is left of his strength holds the head."""
    way = unit(v(0.22, -1, 0)); side = v(-way[1], way[0], 0); beat = sum(np.exp(-((t - b) / 0.09) ** 2) for b in (6.40, 7.40)); f = Figure(people()[0].b, KNEE, way[:2], hips=0.675, lean=-4); f.bend('spine', (0, 1, 0), 8 - 1.5 * beat + 0.8 * np.sin(t * 2.6))
    f.leg('L', KNEE + way * 0.34 + side * 0.13 + v(0, 0, 0.09), foot=way); f.leg('R', KNEE - way * 0.40 - side * 0.10 + v(0, 0, 0.10), knee=way - v(0, 0, 1), foot=-v(0, 0, 1) + way * 0.2, sole=-way)
    f.arm('L', KNEE + way * 0.42 + side * 0.20 + v(0, 0, 0.62), elbow=side - v(0, 0, 0.5), hand=way - v(0, 0, 0.3), palm=-v(0, 0, 1)).grip('L', 0.35); f.arm('R', KNEE + way * 0.18 - side * 0.34 + v(0, 0, 0.42), elbow=-side, hand=way * 0.5 - v(0, 0, 1), palm=side).grip('R', 0.4)
    return f.look(KNEE + way * 1.2 + v(-0.55, 0, 1.85), 0.8).eyes(KNEE + way * 1.6 + v(0.35, 0, 1.45))


def brow(t):
    """The middle of Tom's forehead, the way it looks, and the way to his left."""
    f = father(t); l, r = f.spot('eye.L'), f.spot('eye.R'); R = f.R['head']; return (l + r) / 2 + R @ v(0.028, 0, 0.056), R @ v(1, 0, 0), unit(l - r)


def onto(skin, p):
    """The place on the skin that is nearest to p, without a step from one point of it to the next."""
    d = ((skin - p) ** 2).sum(1); i = np.argsort(d)[:8]; w = 1 / (d[i] + 1e-7); return (skin[i] * w[:, None]).sum(0) / w.sum()


def run(t):
    """One dark line out of the palm, down beside the nose."""
    far = smooth(6.15, 7.7, t)
    if far < 0.12: return []
    at, out, left = brow(t); up = np.cross(out, left); skin = people()[0].at[0]; path = np.array([(0.004, -0.015), (0.003, -0.035), (0.006, -0.052), (0.013, -0.068), (0.017, -0.086), (0.021, -0.104)]); q = np.linspace(0, 1, 9) * 5 * far; a, b = (np.interp(q, np.arange(6), path[:, k]) for k in (0, 1))
    path = np.array([onto(skin, p) for p in at + left * a[:, None] + up * b[:, None]]); return [{**things.rod('dark', path, np.linspace(0.0031, 0.0026, 9), 8, fine=0.002, shade=0.0), 'name': 'run', 'edge': False, 'casts': False}]


CUT = 5.0                                                  # the blade goes over the palm


def bends(f, t):
    """He looks round to his friends, draws the blade over his palm as one peels a pear, and bends out of the saddle without haste."""
    s, d = f.fwd, f.left
    if t < BROW:
        f.bend('spine', (0, 1, 0), 9); palm = f.spot('spine02') + s * 0.36 + d * 0.05 + v(0, 0, -0.02); f.arm('L', palm - unit(s * 0.35 - d * 0.55 + v(0, 0, 0.5)) * 0.09, elbow=d - v(0, 0, 0.8), hand=unit(s * 0.35 - d * 0.55 + v(0, 0, 0.5)), palm=unit(-s * 0.55 + v(0, 0, 0.8) - d * 0.1)).grip('L', 0.12, 0.5, thumb=(0.0, 0.1))
        f.bring('R', (0.115, 0, -0.018), blade(f, t), thumb=(0.6, 0.4), elbow=-d - v(0, 0, 0.6), hand=unit(s * 0.5 + d * 0.8), palm=-v(0, 0, 1)); friends = f.spot('head') + s * 0.4 - d * 1.0 + v(0, 0, 0.02); down = palm; k = smooth(3.35, 3.75, t) * (1 - smooth(4.45, 4.8, t)); at = down + (friends - down) * k; return f.look(at, 0.85).eyes(at)
    at, out, left = brow(t); way = unit(left - v(0, 0, 0.14)); far = 1 - smooth(BROW - 0.1, 5.95, t); f.bend('spine', (1, 0, 0), -70 + 14 * far).bend('spine', (0, 1, 0), 10); f.arm('L', at - way * (0.078 + 0.08 * far) + out * (0.026 + 0.24 * far) + v(0, 0, 0.10 * far), elbow=(-0.6, -0.3, 0.8), hand=way, palm=-out).grip('L', 0.10 + 0.1 * far, 0.45, thumb=(0.15, 0.3)); return f.look(at, 0.8)


def blade(f, t):
    """The place of the edge: beside the hand, on the palm, across it, away."""
    p, s, d = f.spot('finger3-1.L'), f.fwd, f.left; n = v(0, 0, 0.012) - s * 0.006; return p + n + keys(t, (2.6, d * -0.10 + v(0, 0, 0.05)), (4.5, d * -0.09 + v(0, 0, 0.045)), (4.92, d * -0.030 - s * 0.02), (5.22, d * 0.035 - s * 0.03), (5.5, d * 0.05 + v(0, 0, 0.05)))


def crowd(): return people()


@lru_cache(None)
def people(): return folk.tom(), folk.gervase()


@lru_cache(None)
def shadows(): return [folk.Play(p, f, PALM) for p, f in zip(people(), (runs, strikes))]


@lru_cache(None)
def plays(): a, b = people(); return folk.Play(a, lambda t: father(t + PALM), SECONDS - PALM), Rider(b, (0, 0, 0), 180, SECONDS - PALM, name='gervase horse', pose=lambda f, t: bends(f, t + PALM))


@lru_cache(None)
def cloak():
    """While he cuts he sits still, and so does his cloak; followed through the quick cut it would slide off his shoulder."""
    return [{**f, 'p': f['p'].copy()} for f in plays()[1].forms(0.9) if 'cloak' in f['name']]


def palm(t):
    still = cloak(); lord = plays()[1]; forms = [f for f in lord.forms(t - PALM) if 'cloak' not in f['name']] + still; f = lord.play.person.now; at, R = f.hold('R', 0.022); m = f.spot('finger3-1.L')
    return dict(forms=forms + [{**g, 'edge': False} for g in put(named('knife', things.steward_knife()), R, at)], eye=Eye(m + v(-1.05, -0.85, -0.24), m + v(0.08, 0.0, 0.155), 36), lamps=[dict(at=m + v(-0.62, -0.50, -0.12), power=0.62, size=0.03)], look=Look(white=0.72, even=0.7, fill=0.08, thick=(1.0, 4.0)))


def scene(t):
    if t < PALM - 1e-6: return blow(t)
    if t < BROW - 1e-6: return palm(t)
    tom, lord = plays(); him = [{**f, 'shade': f['shade'] * 0.2, 'edge': False} if 'coat' in f['name'] else f for f in lord.forms(t - PALM) if f['kind'] != 'fur']                # only the hand comes out of the dark, nothing of his clothes beside it
    return dict(forms=tom(t - PALM) + run(t) + him, eye=Eye((0.36, -1.99, 1.24), (0.10, -0.64, 1.385), 29), lamps=[dict(at=v(0.96, -1.52, 1.14), power=0.85, size=0.03)], look=Look(white=0.72, even=0.8, fill=0.05, thick=(1.0, 4.0)))
