"""Somebody walks. The way is a line on the ground, and a foot that is set down stays where it is until it is lifted again."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from body import Figure, unit, v
from solid import smooth

STAND = 0.60          # the part of two steps during which a foot is on the ground


class Way:
    """A line through these places (x, y, height of the ground). `at(d)`: the place after d metres, `ahead(d)`: which way it goes on there."""
    def __init__(self, *places, soft=0.12):
        p = np.array([(*q, 0)[:3] if len(q) == 2 else q[:3] for q in places], float); leg = np.linalg.norm(np.diff(p[:, :2], axis=0), axis=1); self.ends = np.concatenate([[0], np.cumsum(leg)]); self.long = self.ends[-1]
        self.d = np.arange(-1.5, self.long + 1.5, 0.01); q = np.stack([np.interp(self.d, self.ends, p[:, k]) for k in range(3)], 1)
        for k, i, j in ((self.d < 0, 0, 1), (self.d > self.long, -2, -1)): q[k, :2] = p[0 if i == 0 else -1, :2] + (self.d[k] - (0 if i == 0 else self.long))[:, None] * unit(p[j, :2] - p[i, :2])
        self.q = np.column_stack([gaussian_filter1d(q[:, :2], soft / 0.01, axis=0, mode='nearest'), q[:, 2]]); g = np.gradient(self.q[:, :2], axis=0); self.g = unit(gaussian_filter1d(g, soft / 0.01, axis=0, mode='nearest'))

    def at(self, d): return np.array([np.interp(d, self.d, self.q[:, k]) for k in range(3)])

    def ahead(self, d): return unit(v(*(np.interp(d, self.d, self.g[:, k]) for k in (0, 1)), 0))


def pace(t, *legs, soft=0.35):
    """How many metres somebody has gone at second t. `legs`: (from second, to second, metres), each with a soft start and a soft stop."""
    d = 0.0
    for a, b, m in legs:
        T = b - a; r = min(soft, T / 2); x = float(np.clip(t - a, 0, T)); d += m / (T - r) * (x * x / (2 * r) if x < r else x - r / 2 if x < T - r else T - r - (T - x) ** 2 / (2 * r))
    return d


def side_of(way): return v(-way[1], way[0], 0)


def foot(d, step, left):
    """After d metres: (how far along the way this foot is, how high it is lifted 0 to 1, how far its heel has come up in degrees, below 0 the toes)."""
    u = d / (2 * step) + (0.0 if left else 0.5); n = np.floor(u); w = u - n; put = (n - (0.0 if left else 0.5)) * 2 * step + STAND * step; go = smooth(STAND, 1.0, w)
    return put + 2 * step * go, float(np.sin(np.pi * np.clip((w - STAND) / (1 - STAND), 0, 1)) ** 0.8), 34 * smooth(STAND * 0.62, STAND, w) * (1 - smooth(STAND, STAND + 0.20, w)) - 16 * smooth(0.84, 0.97, w) - 16 * (1 - smooth(0.0, 0.10, w))


def walk(body, way, d, step=None, lean=3.0, wide=0.055, swing=1.0, hips=None, lift=0.05):
    """A Figure after d metres of its way. The arms swing by themselves; a shot that wants them elsewhere puts them there afterwards."""
    size = body.tall / 1.7; step = step or 0.62 * size; at, ahead = way.at(d), way.ahead(d); side = side_of(ahead); beat = np.pi * d / step; tall = body.head['root'][2]
    f = Figure(body, at + side * 0.018 * size * np.sin(beat + 0.3), ahead[:2], hips=(hips or tall * 0.965) - 0.020 * size * np.cos(2 * beat - 0.6), lean=lean); turnable = 5.0 * np.cos(beat)
    f.bend('root', (0, 0, 1), -turnable * 0.7); f.bend('spine', (0, 0, 1), turnable * 1.5)
    for s, k in (('L', 1), ('R', -1)):
        along, up, heel = foot(d, step, s == 'L'); p, a = way.at(along), way.ahead(along); h = np.radians(heel); ankle = body.head[f'foot.{s}'][2]
        f.leg(s, p + side_of(a) * wide * size * k + v(0, 0, ankle + lift * size * up + 0.13 * size * max(np.sin(h), 0)) + a * 0.05 * size * max(np.sin(h), 0), knee=ahead + side * 0.10 * k, foot=a * np.cos(h) - v(0, 0, 1) * np.sin(h) + side_of(a) * 0.12 * k, sole=-v(0, 0, 1) * np.cos(h) - a * np.sin(h))
        q = swing * 0.16 * size * np.cos(beat) * -k; f.arm(s, f.spot(f'upperarm01.{s}') + side * 0.10 * size * k + ahead * (q + 0.02) - v(0, 0, 0.485 * size - abs(q) * 0.25), elbow=-ahead + side * 0.35 * k - v(0, 0, 0.3), hand=-v(0, 0, 1) + ahead * (0.25 + q), palm=-side * k).grip(s, 0.35)
    return f
