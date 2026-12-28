"""6. Gervase stays on his horse and says a friendly word. Wat lets go of his mother's skirt and walks to the carriage by himself. When she calls, he stands still for one breath and
his hand opens; the small horse falls in the mud. Then he walks on and climbs in. The camera stays with Agnes."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, unit, v
from plate import Look
from riders import Rider
from shape import named, put, rod
from solid import Eye, keys, smooth
from walk import Way, pace, side_of, walk

SECONDS, BOARD = 8, 4.9
Z = (0, 0, 1)
MOTHER, WAGON = v(0.35, -2.00, 0), v(-4.6, -3.10, 0)                                    # where she stands, and the carriage
START, STOP = v(0.05, -2.45, 0), v(-1.25, -3.40, 0)                                     # where the boy lets go, and where he stands still when she calls
WAY = Way(START, STOP, (-3.42, -2.98), (-3.60, -2.96, 0.30), (-3.85, -2.98, 0.36), (-4.05, -3.02, 0.65), (-4.55, -3.10, 0.65)); STEP = WAY.ends[1] / 4.10
CALL, OPENS = 4.5, 5.15                                                                 # "Wat!", and when his hand opens
LIGHT = v(-3.10, -4.15, 0)                                                              # Osbert, who lights the way


def flat(q): return unit(v(q[0], q[1], 0))


def mother(t):
    """She has not moved from the place, only her arm goes after him."""
    way = flat(STOP - MOTHER); side = v(-way[1], way[0], 0); k = smooth(2.9, 4.2, t) + 0.35 * smooth(CALL, CALL + 0.3, t) - 0.5 * smooth(6.6, 8.0, t); f = Figure(people()[0].b, MOTHER, way[:2], hips=0.79, lean=5 + 5 * k); f.bend('spine', (0, 1, 0), 6 + 8 * k)
    f.leg('L', MOTHER + way * 0.17 + side * 0.09 + v(0, 0, 0.09), foot=way + side * 0.3); f.leg('R', MOTHER - way * 0.16 - side * 0.09 + v(0, 0, 0.10), foot=way - side * 0.4)
    s = f.spot('upperarm01.L'); f.arm('L', s + way * (0.16 + 0.30 * k) + side * 0.06 - v(0, 0, 0.36 - 0.20 * k), elbow=-way + side - v(0, 0, 0.6), hand=way * 0.9 - v(0, 0, 0.12), palm=-side * 0.7 - v(0, 0, 0.7)).grip('L', 0.16, 0.7, thumb=(0.1, 0.1))
    f.arm('R', f.spot('spine02') + way * 0.15 - side * 0.02 + v(0, 0, 0.04), elbow=-side - v(0, 0, 0.4), hand=side + v(0, 0, 0.5), palm=-way).grip('R', 0.55)
    at = boy_at(t); return f.look(at + v(0, 0, 1.0), 0.85, tip=-3).eyes(at + v(0, 0, 1.0))


def gone(t): return pace(t, (2.55, 4.72, WAY.ends[1]), (5.45, 8.35, WAY.long - WAY.ends[1]))


def boy_at(t): return WAY.at(gone(t))


def boy(t):
    """He walks as one goes to bed: not fast, not slow. The horse hangs on its string from the hand on the side of the light, so that one sees it fall."""
    d = gone(t); f = walk(people()[1].b, WAY, d, STEP, lean=2, swing=0.6 * smooth(2.7, 3.2, t)); way = WAY.ahead(d); side = side_of(way); let = smooth(2.30, 2.62, t); at = boy_at(t)
    free = f.spot('upperarm01.R') - side * 0.13 + way * (0.02 + 0.05 * np.sin(np.pi * d / STEP)) - v(0, 0, 0.345); skirt = at + unit(MOTHER - START) * 0.20 + v(0, 0, 0.66)
    f.arm('R', skirt + (free - skirt) * let, elbow=-way - side * 0.4, hand=unit(MOTHER - START) * (1 - let) + (way * 0.25 - v(0, 0, 1)) * let, palm=side * let - v(0, 0, 1) * (1 - let) + side * 0.2).grip('R', 0.75 - 0.45 * let)
    f.arm('L', f.spot('upperarm01.L') + side * 0.17 + way * (0.07 - 0.03 * np.sin(np.pi * d / STEP)) - v(0, 0, 0.325), elbow=side * 0.5 - way, hand=way * 0.3 + side * 0.25 - v(0, 0, 1), palm=-side).grip('L', 0.78 - 0.60 * smooth(OPENS - 0.08, OPENS + 0.10, t), thumb=(0.1, 0.2))
    lord = v(-3.25, -1.05, 2.1); ahead = at + way * 2.2 + v(0, 0, 0.95); k = smooth(1.9, 2.7, t); return f.look(lord + (ahead - lord) * k, 0.7)


def toy(t):
    """It hangs from his fist, falls, and lies on its side. As in shot 5 it is made larger than it is, and dark, so that it stands out before the bright ground."""
    d = max(t - OPENS, 0); hand = boy(min(t, OPENS)).hold('L')[0]; low = hand - (0, 0, 0.17) + 0.010 * np.sin(5.2 * t) * smooth(2.6, 3.4, t) * v(0.8, 0.6, 0); neck = things.NECK * 1.6; drop = low - turn(Z, 205) @ neck; k = min(4.9 * d * d / (drop[2] - 0.03), 1.0)
    R = turn(Z, 205 + 25 * k) @ turn((1, 0, 0), 84 * k); at = v(drop[0], drop[1], drop[2] + (0.03 - drop[2]) * k); tied = at + R @ neck; slack = smooth(0.0, 0.5, k); end = tied + (v(-0.09 * slack, -0.05 * slack, 0.17 - 0.07 * slack) if k < 1 else v(-0.12, -0.09, 0.006 - tied[2])); bow = v(0.004 + 0.05 * slack, 0, 0.03 * slack) if k < 1 else v(0.05, -0.05, 0.003 - tied[2] / 2)
    return put(named('toy', things.wooden_horse(None, shade=0.10, line=0.8)), R, at, 1.6) + [rod('straw', [tied, (tied + end) / 2 + bow, end], 0.0028, 6, shade=0.05, name='string')]


def steward(t):
    way = flat(STOP - LIGHT); side = v(-way[1], way[0], 0); f = Figure(people()[2].b, LIGHT, way[:2], hips=0.89, lean=3); f.bend('spine', (0, 1, 0), 8); f.leg('L', LIGHT + way * 0.08 + side * 0.13 + v(0, 0, 0.09), foot=way + side * 0.4); f.leg('R', LIGHT - way * 0.10 - side * 0.12 + v(0, 0, 0.10), foot=way - side * 0.4)
    f.bring('R', (0, 0, 0), LIGHT + way * 0.40 - side * 0.20 + v(0, 0, 1.52), thumb=(0.6, 0.4), elbow=-side - v(0, 0, 0.9), hand=way + v(0, 0, 0.2), palm=-v(0, 0, 1)); f.arm('L', LIGHT + way * 0.05 + side * 0.27 + v(0, 0, 0.80), elbow=side - way, hand=-v(0, 0, 1), palm=-side).grip('L', 0.4); return f.look(boy_at(t) + v(0, 0, 1.0), 0.7)


def bored(f, t):
    """He looks at the boy as one looks at a calf, and away again before the boy is in the carriage."""
    f.bend('spine', (0, 1, 0), 9 + 3 * keys(t, (0.4, 0), (1.1, 1), (2.6, 1), (3.4, 0))); at = boy_at(t) + v(0, 0, 1.05); off = v(-5.5, 1.5, 1.9); k = smooth(6.3, 7.1, t); at = at + (off - at) * k; return f.look(at, 0.85).eyes(at)


@lru_cache(None)
def people(): return folk.agnes(), folk.wat(), folk.osbert(), folk.gervase()


@lru_cache(None)
def plays(): a, b, c, d = people(); return [folk.Play(p, f, SECONDS) for p, f in ((a, mother), (b, boy), (c, steward))] + [Rider(d, (-3.25, -1.05, 0), 268, SECONDS, name='gervase horse', pose=bored, head=-0.35)]


@lru_cache(None)
def ground(): return places.yard(leave=('fence left', 'trough'))


def scene(t):
    a, b, c, lord = plays(); ring, _ = steward(t).hold('R'); lamp = ring - things.LANTERN['ring']; flame = lamp + things.LANTERN['flame']; eye = Eye((2.6, -4.1, 1.22), (-1.1, -2.55, 1.10), 58)
    wagon = put(named('wagon', things.carriage(door=95)), turn(Z, 100), WAGON)
    coat = [{**f, 'shade': f['shade'] * 0.16} if f['name'].endswith('coat') else f for f in c(t)]      # he stands an arm's length from the flame
    forms = ground() + wagon + a(t) + b(t) + toy(t) + coat + [{**f, 'casts': False} for f in put(named('lantern', things.lantern(t=t)), turn(Z, 20), lamp)] + lord.forms(t)
    return dict(forms=places.wet(forms, eye, [dict(at=flame)]), eye=eye, lamps=[dict(at=flame, power=8.0, size=0.03)], look=Look(gain=1.4, even=0.8, white=0.62, fill=0.10, thick=(1.0, 3.6)))
