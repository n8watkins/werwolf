"""1. The debt is paid and one notch is cut too many. A lantern on a table edge, hen, eggs and grain, a knife in a stick, two pairs of hands and no face."""
from functools import lru_cache
import numpy as np
import beasts, folk, things
from body import Figure, turn, v
from plate import Look
from shape import form, named, put
from solid import Eye, keys, smooth

SECONDS, BOARD = 8, 4.7
Z, TOP, LAMP = (0, 0, 1), 0.74, v(-0.215, 0.085, 0.74)
FLAME = LAMP + things.LANTERN['flame']
FIST, ALONG = v(0.215, 0.13, TOP + 0.052), v(-1, 0.03, -0.06)       # where his left hand holds the stick, and which way it goes on
NOTCHES, SPLIT = ((3.50, 3.95), (5.25, 5.62)), 6.55                    # the fourth notch, the one for the counting, and the crack
HALF = v(0.01, 0.375, TOP + 0.013)                                  # where Tom's half of the stick lies in the end


def notch(i, up=0.0): return FIST + ALONG * (0.020 + 0.0135 * i) + v(0, 0, 0.011 + up)


def deep(k, t): return float(smooth(*NOTCHES[k], t))


def mirrored(f): return {**f, 'p': f['p'] * (-1, 1, 1), 'run': f['run'] * (-1, 1, 1), 't': f['t'][:, ::-1]}         # its whole end lies in his left hand


@lru_cache(None)
def people(): return folk.osbert(), folk.tom()


def blade(t):
    """Where the edge of the knife is. It waits, cuts, cuts again, goes into the end of the stick and pushes the smaller half over to Tom."""
    end = FIST + ALONG * 0.205 + v(0, 0, 0.012); wait = notch(4, 0.045) + v(0.03, 0.02, 0); saw = sum(np.sin((t - a) * 21) * 0.004 * (a < t < b) for a, b in NOTCHES)
    return keys(t, (0, wait), (2.9, wait), (3.42, notch(4, 0.003)), (3.50, notch(4, 0.003)), (3.95, notch(4, -0.006)), (4.2, notch(4, 0.022)), (4.62, notch(5, 0.004)), (5.25, notch(5, 0.004)), (5.62, notch(5, -0.006)), (5.82, notch(5, 0.03)), (6.12, end), (6.50, end - v(0, 0, 0.010)), (6.62, end - v(0, 0, 0.016)), (6.95, end + v(0.01, 0.014, -0.012)), (7.55, HALF + v(0.03, -0.022, -0.002)), (8, HALF + v(0.05, -0.050, 0.004))) + ALONG * saw


def steward(t):
    turned = smooth(5.8, 6.1, t) * (1 - smooth(6.9, 7.3, t)); reach = smooth(5.75, 6.12, t); f = Figure(people()[0].b, (0.64 - 0.05 * reach, 0.28 + 0.03 * reach, 0), (-1, -0.02)); f.bend('spine', (0, 1, 0), 38 + 9 * reach + 0.5 * np.sin(t * 1.9)).shoulder('R', 0, 16 * reach); f.bend('neck', (0, 1, 0), 16)
    f.bring('L', (0, 0, 0), FIST, thumb=(0.75, 0.35), elbow=(0.3, -0.8, -0.5), hand=(-0.80, 0.02, -0.60), palm=(0.0, 1, 0.1))
    f.bring('R', (0.105, 0, -0.018), blade(t), thumb=(0.6, 0.3), elbow=(0.3, 0.8, -0.3), hand=(-1, -0.12 + 0.30 * turned, -0.16), palm=(-0.1, 0, -1), wrist=blade(t) + v(0.03, 0.16, 0.08)); return f


def sack_at(t): return keys(t, (0, (-0.33, 0.78, TOP + 0.09)), (0.42, (-0.32, 0.71, TOP)), (0.55, (-0.32, 0.70, TOP)), (1.00, (-0.31, 0.58, TOP)))


def eggs_at(t): return keys(t, (1.35, (-0.07, 0.66, TOP)), (2.15, (-0.07, 0.50, TOP)))


def hen_at(t): return keys(t, (0, (0.13, 0.74, TOP + 0.05)), (0.40, (0.13, 0.73, TOP)), (0.95, (0.13, 0.65, TOP)))


def father(t):
    """He sets the sack down by its neck and pushes it into the light, then the eggs; then his hand waits, and at the end it lies down on his half of the stick."""
    f = Figure(people()[1].b, (-0.05, 1.00, 0), (0, -1)); take = smooth(7.25, 7.85, t); f.bend('spine', (0, 1, 0), 26 + 17 * take + 0.6 * np.sin(t * 1.5)).shoulder('R', 0, 20 * take); f.bend('neck', (0, 1, 0), 30); k = smooth(1.05, 1.35, t); neck, push = v(0.03, 0.105, 0.255), v(-0.06, 0.165, 0.066)
    f.arm('R', keys(t, *((x, sack_at(x) + neck) for x in (0, 0.42, 0.55, 1.0)), (1.35, eggs_at(1.35) + push), (2.15, eggs_at(2.15) + push), (2.45, eggs_at(2.15) + push + (0, 0.02, 0)), (7.25, eggs_at(2.15) + push + (0, 0.02, 0)), (7.6, HALF + v(-0.03, 0.150, 0.120)), (7.85, HALF + v(-0.03, 0.115, 0.055))), elbow=(-0.8, 0.3, 0.1), hand=(0.42 - 0.2 * take, -1, -0.20 - 0.45 * take - 0.5 * (1 - k)), palm=(0.25, -0.15, -1)).grip('R', 0.62 - 0.42 * k + 0.30 * smooth(7.7, 7.95, t), 0.6 * k, thumb=(0.5 - 0.4 * k, 0.2))
    f.arm('L', hen_at(t) + v(0.13, 0.07, 0.10), elbow=(0.8, 0.3, 0.1), hand=(-0.35, -1, -0.10), palm=(-0.8, -0.1, -0.5)).grip('L', 0.38, 0.3); return f


@lru_cache(None)
def plays(): return [folk.Play(p, f, SECONDS) for p, f in zip(people(), (steward, father))]


def stick(t):
    """The debt: three old notches, one for today, one for the counting; then it is split."""
    n = [1, 1, 1, deep(0, t), deep(1, t)]; parted = None if t < 6.2 else 0.12 * smooth(6.2, 6.5, t) + 0.60 * smooth(SPLIT, SPLIT + 0.10, t) + 0.28 * smooth(SPLIT + 0.10, 6.95, t); at = FIST + ALONG * 0.105; R = turn(Z, -2) @ turn((0, 1, 0), 3); go = smooth(6.95, 7.55, t); out = []
    for f in things.stick(n, split=parted, line=0.75):
        f = mirrored(f)
        if f['name'] == 'foil': c = f['p'].mean(0) * (1, 0, 0); f = {**f, 'p': f['p'] - c}; out += put([f], turn(Z, -2 + 16 * go) @ turn((0, 1, 0), 3 * (1 - go)), keys(t, (6.62, at + R @ c), (6.95, v(*(at + R @ c)[:2], TOP + 0.013) + (0, 0.012, 0)), (7.55, HALF)))
        else: out += put([f], R, at)
    return named('stick', out)


@lru_cache(None)
def chip(): p = np.array([[-0.0045, -0.009, 0], [0.0045, -0.009, 0.001], [0, -0.009, -0.0055], [-0.0040, 0.009, 0], [0.0042, 0.009, 0], [0, 0.009, -0.0060]]); return form('wood', p, np.array([[0, 1, 2], [3, 5, 4], [0, 3, 4], [0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 3], [2, 3, 0]]), v(0, 1, 0), shade=0.95)


def chips(t):
    """What the knife takes out jumps once and lies on the table."""
    out = []
    for k, (_, b) in enumerate(NOTCHES):
        u = t - b
        if u >= 0: go = v(-0.17 - 0.05 * k, -0.20 + 0.03 * k, 0); land = 0.28; at = notch(4 + k) + go * min(u, land + 0.08 * (1 - np.exp(-(max(u - land, 0)) * 9))) + v(0, 0, max(0.62 * u - 4.9 * u * u, -(notch(4 + k)[2] - TOP - 0.005))); out += put([{**chip(), 'name': f'chip {k}'}], turn((1, 0.4, 0.2), 900 * min(u, land)) @ turn(Z, 40 + 50 * k) if u < land else turn(Z, 40 + 50 * k), at)
    return out


def paid(t):
    """What he brings: out of the dark, one thing after the other."""
    start = smooth(SPLIT, SPLIT + 0.12, t) * (1 - smooth(6.95, 7.5, t)); look = 0.5 + 0.35 * smooth(2.3, 2.42, t) - 0.75 * smooth(3.6, 3.72, t) + 0.45 * smooth(5.0, 5.12, t) - 0.35 * start
    return put(named('sack', things.sack()), at=sack_at(t)) + put(beasts.hen(look=round(float(look), 3), head=round(float(-0.5 * start), 3), shade=0.95), turn(Z, 200), hen_at(t)) + put(named('eggs', things.eggs(5)), turn(Z, 14 * (1 - smooth(1.35, 2.15, t))), eggs_at(t))


def scene(t):
    a, b = plays(); at, R = steward(t).hold('R', 0.026); flicker = 1 + 0.03 * np.sin(t * 5.1) * np.sin(t * 2.3 + 1)
    forms = put(named('top', things.table_edge(shade=0.36)), at=(-0.33, 0, TOP)) + put(named('lantern', things.lantern(t=t)), turn(Z, 45), LAMP) + paid(t) + stick(t) + chips(t) + put(named('knife', things.steward_knife()), R, at) + a(t) + b(t)
    return dict(forms=forms, eye=Eye((0.10, -0.74, TOP + 0.46), (0.045, 0.30, TOP + 0.115), 45), lamps=[dict(at=FLAME, power=0.14 * flicker, size=0.02)], look=Look(gain=1.35, white=0.66, thick=(1.0, 4.0), even=0.7))
