"""2. Tom hangs the new stick on its nail beside his father's and his grandfather's. Behind it, in the light of the hearth, Agnes with three bowls and Wat with his small horse."""
from functools import lru_cache
import numpy as np
import folk, places, things
from body import Figure, turn, v
from plate import Look
from shape import named, put
from solid import Eye, smooth

SECONDS, BOARD = 7, 3.6
Z, EYE, AWAY, LOW = v(0, 0, 1), v(-0.53, -3.63, 1.62), 103, 20                        # the camera, which way it looks (degrees from +x to the left) and how far down
VIEW = turn(Z, AWAY - 90)                                                             # x to the right of the picture, y into it
POST, HIGH, FACE = EYE * (1, 1, 0) + VIEW @ v(-0.20, 0.80, 0), 1.49, AWAY - 152       # the post of the house, turned so that we see the side with the sticks
FIRE, MOTHER, BOY = (EYE * (1, 1, 0) + VIEW @ v(*q, 0) for q in ((0.52, 2.44), (0.02, 2.72), (1.02, 2.28)))
HERS, HIS = VIEW @ turn(Z, -50), VIEW @ turn(Z, 200)
LAP, DOWN = v(0.44, 0, 0.36), (v(0.31, -0.41, 0), v(0.51, -0.23, 0), v(0.60, -0.03, 0))  # as she sees it: where she holds the bowls, where she sets them down
BRING = v(-0.10, -0.05, -0.06)                                                        # from here the hand comes up to the nail with the stick


def nail(i): return POST + turn(Z, FACE) @ v(0.082, -0.055 + 0.055 * i, HIGH + (0, 0.016, -0.008)[i])


def bowls(t):
    """One bowl after the other goes down; `low`: how far her hand is down with it."""
    at, low, busy = [LAP + Z * 0.028 * i for i in range(3)], 0.0, 0
    for i, (a, q) in enumerate(zip((1.2, 2.4, 4.4), DOWN)): k = smooth(a, a + 0.7, t); at[2 - i] = at[2 - i] * (1 - k) + q * k + Z * 0.10 * np.sin(np.pi * k); low, busy = (k * (1 - smooth(a + 0.8, a + 1.3, t)), i) if t > a else (low, busy)
    return at, low, DOWN[busy]


@lru_cache(None)
def people(): return folk.tom(), folk.agnes(), folk.wat()


def father(t):
    """Seen from the nail: x to the right of the picture, y away from us. The hand stays on the stick for a while, then it lets go, and there are three."""
    leaves = smooth(4.3, 5.4, t); away = 1 - smooth(0, 1.1, t) + 0.35 * smooth(1.3, 1.7, t) * smooth(2.7, 2.1, t); f = Figure(people()[0].b, (-0.56, 0.01, 0), (1, 0)); f.bend('spine', (0, 1, 0), 12)
    f.arm('L', v(-0.075, -0.095, HIGH + 0.025) + BRING * away + v(-0.42, -0.06, -0.26) * leaves, elbow=(-0.8, -0.25, -0.45), hand=(0.95, 0.30, -0.10), palm=(-0.10, 0.75, -0.65)).grip('L', 0.55 - 0.25 * smooth(4.2, 4.5, t), 0.1, thumb=(0.45 * (1 - smooth(4.2, 4.5, t)), 0), index=(0.30, 0.30, 0.15)); return f


def mother(t):
    at, low, spot = bowls(t); up = 1 - smooth(2.2, 2.9, t); f = Figure(people()[1].b, (0, 0, 0), (1, 0), hips=0.30, lean=8); f.bend('spine', (0, 1, 0), 16 + 26 * low); hand = LAP * (1 - low) + (spot + v(0, 0, 0.10)) * low
    for s, k in (('L', 1), ('R', -1)): f.leg(s, (-0.10, 0.10 * k, 0.08), knee=(1, 0.2 * k, -0.2), foot=(-1, 0, 0), sole=(-0.3, 0, 1))
    for s, k, q in (('L', 1, LAP), ('R', -1, hand)): f.arm(s, q + v(-0.12, 0.085 * k, -0.034), elbow=(-0.3, 0.9 * k, -0.4), hand=(1, -0.35 * k, 0.05), palm=(0.1, -0.5 * k, 0.85)).grip(s, 0.10, 0.2, thumb=(0.0, 0.1))
    q = v(1.85, -0.75, 1.5) * up + (LAP + v(0.55, 0.05, 0)) * (1 - up); return f.look(q).eyes(q)


def lift(t): return smooth(4.7, 5.7, t)


def boy(t):
    """He carves, one short cut after the other. With the tune the knife stops too; he holds the horse up and looks at it."""
    cut = (0.5 - 0.5 * np.cos(2 * np.pi * t / 1.05)) ** 2 * (1 - smooth(4.0, 4.4, t)); up = lift(t); f = Figure(people()[2].b, (0, 0, 0), (1, 0), hips=0.36, lean=-6); f.bend('spine', (0, 1, 0), 28 - 6 * up + 0.7 * np.sin(2.1 * t)); f.leg('L', (0.30, 0.08, 0.075)); f.leg('R', (0.26, -0.10, 0.075))
    f.arm('L', v(0.23, 0.07, 0.53) + v(0.03, 0, 0.10) * up, hand=(0.7, -0.5, 0.2), palm=(0, -0.4, 1)).grip('L', 0.45); f.arm('R', v(0.185 + 0.045 * cut, -0.10, 0.575 - 0.010 * cut) - v(0.02, 0.04, 0.09) * up, hand=(0.7, 0.5, 0.0), palm=(0, 0.4, -1)).grip('R', 0.6)
    q = v(0.40, 0, 0.56) + v(0.03, 0, 0.10) * up; return f.look(q + v(0.12, 0, 0.04), 1.0, tip=7 * smooth(5.5, 6.2, t)).eyes(q)


def toy(f, t): at, R = f.hold('R', 0.012); return put(named('knife', things.carving_knife()), R, at) + put(named('horse', things.wooden_horse(None, shade=0.95)), turn(Z, -20 - 14 * smooth(5.0, 6.0, t)) @ turn((0, 1, 0), -12 - 8 * lift(t)), v(0.358, 0.03, 0.535) + v(0.015, 0, 0.10) * lift(t), 1.4)


@lru_cache(None)
def plays(): return [folk.Play(p, f, SECONDS) for p, f in zip(people(), (father, mother, boy))]


@lru_cache(None)
def house():
    c = places.SPOTS['home']['post']; all_ = places.home(); post = [{**f, 'shade': 0.36} for f in all_ if f['name'] == 'post']; room = places.given(all_, ('front', 'nail', 'hearth', 'table', 'hurdle', 'post'))
    return [{**f, 'shade': f['shade'] * 0.05} if f['name'].startswith('wall') else f for f in room] + put(put(post, at=-c), turn(Z, FACE) @ np.diag((1.25, 1.3, 1)), POST)


def stick(i, t):
    """The new one, his father's, his grandfather's: the older, the darker, and the fewer notches."""
    name, notches, seed, lean, pale = (('new', 7, 5, 4 * np.exp(-1.3 * max(t - 4.4, 0)) * np.sin(7 * max(t - 4.4, 0)), 4.5), ('father', 4, 2, 3, 0.8), ('grandfather', 3, 3, -3, 0.6))[i]; way = VIEW @ BRING * (i == 0) * (1 - smooth(0, 1.1, t))
    hung = [{**f, 'p': f['p'] + way * (f['kind'] != 'metal')} for f in put(named(name, things.stick_on_nail(notches, seed=seed, lean=lean)), turn(Z, FACE + 90), nail(i))]; return [{**f, 'shade': np.minimum(f['shade'] * pale, 1.2), 'line': 0.9} if f['name'].endswith('stock') else f for f in hung]


def scene(t):
    a, b, c = plays(); at = bowls(t)[0]
    forms = [*house(), *(f for i in range(3) for f in stick(i, t)), *(f for i in range(3) for f in put(named(f'bowl {i}', things.bowl(shade=0.75)), HERS, MOTHER + HERS @ at[i])), *put(named('stool', things.stool(0.28)), at=BOY), *put(named('fire', things.hearth_fire(high=0.19, t=t)), at=FIRE), *put(places.hearth(), at=FIRE, size=0.72)]
    forms += [{**f, 'coarser': 0.7} for f in put(a(t), VIEW, nail(0) * (1, 1, 0)) + put(b(t), HERS, MOTHER) + put(c(t) + toy(boy(t), t), HIS, BOY)]
    return dict(forms=forms, eye=Eye(EYE, EYE + VIEW @ v(0, 1, -np.tan(np.radians(LOW))), 60), lamps=[dict(at=FIRE + VIEW @ v(-0.10, -0.42, 0.72), power=0.28, size=0.10), dict(at=EYE + VIEW @ v(0.55, 0.45, -0.45), power=0.48, size=0.03, open=(VIEW @ v(-0.75, 0.35, 0.30), 26, 38))], look=Look(gain=1.3, white=0.66, thick=(1.0, 4.0), even=0.7))
