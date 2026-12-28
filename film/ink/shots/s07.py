"""7. Tom runs after the carriage and is struck down: one sees it as a shadow on the wall of his house. Then Gervase, who has not got off his horse, cuts his own palm
and presses it on Tom's brow. The first heartbeat is Tom's."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, unit, v
from plate import Look
from riders import Rider
from shape import named, put
from solid import Eye, keys, smooth
from walk import Way, walk

SECONDS, BOARD = 8, 7.7
PALM, BROW = 2.6, 5.25                                     # where one picture ends and the next begins
CUTS = ((0, 1.4), (PALM, 4.6), (BROW, 6.6))
Z = (0, 0, 1)

# ---- The blow, a shadow on the wall --------------------------------------------------------------------------
HIT = 1.72; RUN = Way((-2.55, -0.9), (1.5, -0.9)); STEP = 0.72


def runs(t):
    """Three long steps with one arm out, then the blow turns his head and takes him off his feet."""
    k = min(t, HIT); f = walk(crowd()[0].b, RUN, 2.50 * (k / HIT) ** 0.92, STEP, lean=10, lift=0.09); fall = smooth(HIT, HIT + 0.42, t); hit = smooth(HIT - 0.02, HIT + 0.10, t)
    if fall > 0: f = Figure(crowd()[0].b, f.at * (1, 1, 0) + v(-0.42 * fall, 0, 0), (1, 0), hips=0.90 - 0.62 * fall, lean=10 - 48 * fall); q = f.at * (1, 1, 0); f.leg('L', q + v(0.20 + 0.25 * fall, 0.09, 0.09)); f.leg('R', q + v(-0.26 + 0.30 * fall, -0.09, 0.10))
    f.bend('spine', (0, 1, 0), 14 - 26 * hit).bend('neck', (0, 1, 0), -10 - 26 * hit).bend('neck', (0, 0, 1), -35 * hit); s = f.spot('upperarm01.R')
    f.arm('R', s + v(0.46, 0, 0.05 + 0.20 * hit), elbow=v(0, 0, -1), hand=v(1, 0, 0.15 + 0.6 * hit), palm=v(0, 1, -0.3)).grip('R', 0.12, 0.9, thumb=(0.0, 0.1)); return f


def strikes(t):
    """The back of his hand, without getting up for it. His cloak is left out, or the shadow would be one lump."""
    f = Figure(crowd()[1].b, (0.93, -0.95, 0), (-1, 0), hips=1.40, lean=6); f.bend('spine', (0, 1, 0), 10 + 8 * smooth(1.45, HIT, t)); s = f.spot('upperarm01.R')
    w = s + keys(t, (0.9, (-0.20, 0, -0.28)), (1.42, (-0.02, 0, 0.46)), (HIT, (-0.47, 0, -0.29)), (HIT + 0.16, (-0.28, 0, -0.46)), (2.6, (-0.22, 0, -0.42))); way = unit(w - s)
    return f.arm('R', w, elbow=v(0.3, 0, -1) if t < 1.2 else v(0.5, 0.2, -0.6), hand=unit(way + keys(t, (1.3, (0, 0, 0.2)), (1.6, (0.8, 0, 0.8)), (HIT + 0.1, (-0.6, 0, -0.5)))), palm=v(0.2, 0, -1) if t < 1.3 else unit(np.cross(way, (0, 1, 0)))).grip('R', 0.22, 0.4, thumb=(0.2, 0.2))


def ring(t):
    f = strikes(t); a, b = f.spot('finger4-1.R'), f.spot('finger4-1.R', True); d, n = f._hand('R'); n = f.R['wrist.R'] @ n; m = a + (b - a) * 0.55; x = unit(b - a); y = unit(np.cross(n, x)); q = np.linspace(0, 2 * np.pi, 17)
    return [things.rod('metal', m + 0.0115 * (np.cos(q)[:, None] * y + np.sin(q)[:, None] * n), 0.0026, 7, fine=0.004, name='ring'), things.ball('metal', m - n * 0.0150, 0.0075, 6, name='ring stone')]


@lru_cache(None)
def front(): return [f for f in places.yard() if f['name'].split()[0] in ('house', 'mud')]


def blow(t):
    a, b = shadows(); lamp = v(0.10, -7.4, 1.30); return dict(forms=front() + [{**f, 'seen': False} for f in a(t) + [f for f in b(t) if 'cloak' not in f['name']] + ring(t)], eye=Eye((0.16, -4.1, 1.30), (0.16, 0, 1.30), 40), lamps=[dict(at=lamp, power=30, size=0.05, open=(v(0.12, 0, 1.30) - lamp, 5.5, 11.5))], look=Look(gain=1.3, white=0.66, thick=(1.0, 4.0)))


# ---- The palm, and the brow ----------------------------------------------------------------------------------
KNEE = v(0.18, -0.62, 0)                                   # where Tom kneels, under the stirrup


def father(t):
    """On one knee, half up; what is left of his strength holds the head."""
    way = unit(v(0.22, -1, 0)); side = v(-way[1], way[0], 0); beat = sum(np.exp(-((t - b) / 0.09) ** 2) for b in (6.40, 7.40)); f = Figure(people()[0].b, KNEE, way[:2], hips=0.675, lean=-4); f.bend('spine', (0, 1, 0), 8 - 1.5 * beat + 0.8 * np.sin(t * 2.6))
    f.leg('L', KNEE + way * 0.34 + side * 0.13 + v(0, 0, 0.09), foot=way); f.leg('R', KNEE - way * 0.40 - side * 0.10 + v(0, 0, 0.10), knee=way - v(0, 0, 1), foot=-v(0, 0, 1) + way * 0.2, sole=-way)
    f.arm('L', KNEE + way * 0.42 + side * 0.20 + v(0, 0, 0.62), elbow=side - v(0, 0, 0.5), hand=way - v(0, 0, 0.3), palm=-v(0, 0, 1)).grip('L', 0.35); f.arm('R', KNEE + way * 0.18 - side * 0.34 + v(0, 0, 0.42), elbow=-side, hand=way * 0.5 - v(0, 0, 1), palm=side).grip('R', 0.4)
    return f.look(KNEE + way * 1.2 + v(-0.55, 0, 1.85), 0.8).eyes(KNEE + way * 1.0 + v(-0.75, 0, 2.1))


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
