"""1. The debt is paid and one notch is cut too many. A lantern on a table edge, hen, eggs and grain, a knife in a stick, two pairs of hands and no face."""
from functools import lru_cache
import numpy as np
import beasts, folk, things
from body import Figure, turn, unit, v
from plate import Look
from scipy.spatial import cKDTree
from shape import grid, named, normals, put, rod
from solid import Eye, keys, smooth

SECONDS, BOARD = 8, 4.7
Z, TOP, LAMP = v(0, 0, 1), 0.74, v(-0.235, 0.115, 0.74)
FLAME = LAMP + things.LANTERN['flame']
FIST, ALONG = v(0.215, 0.130, TOP + 0.048), unit(v(-0.92, 0.36, -0.17))   # where his left hand holds the stick, and which way it goes on
BACK, HELD = unit(np.cross(ALONG, Z)), 0.056                           # from the stick over to Tom, and how much of its end is in the fist
NOTCHES, SPLIT = ((3.50, 3.95), (5.25, 5.62)), 6.55                    # the fourth notch, the one for the counting, and the crack
GRIP = 40                                                              # how far the knife leans over to his fingers


def spot(far, up=0.0): return FIST + ALONG * (far - HELD) + np.cross(BACK, ALONG) * (0.010 + up)          # a place on top of the stick, so far from its held end


def notch(i, up=0.0): return spot(things.FIRST + things.APART * i, up)


def mirrored(f): return {**f, 'p': f['p'] * (-1, 1, 1), 'run': f['run'] * (-1, 1, 1), 't': f['t'][:, ::-1]}         # its whole end lies in his left hand


def deep(k, t): return float(smooth(*NOTCHES[k], t))


@lru_cache(None)
def people(): return folk.osbert(), folk.tom()


def blade(t):
    """Where the edge of the knife is. It waits in the light, cuts, cuts again, goes into the end of the stick, pushes the half that came off a little over to Tom and leaves."""
    end = spot(0.236); wait = notch(4.5, 0.060) + BACK * 0.02; saw = sum(np.sin((t - a) * 21) * 0.006 * (a < t < b) for a, b in NOTCHES)
    return keys(t, (0, wait), (2.9, wait), (3.42, notch(3, 0.003)), (3.50, notch(3, 0.003)), (3.95, notch(3, -0.007)), (4.2, notch(3, 0.030)), (4.62, notch(4, 0.004)), (5.25, notch(4, 0.004)), (5.62, notch(4, -0.007)), (5.85, notch(4, 0.040)), (6.12, end + Z * 0.002), (6.50, end - Z * 0.006), (6.62, end - Z * 0.014 + BACK * 0.008), (6.95, end - Z * 0.010 + BACK * 0.030), (7.35, end + BACK * 0.09 - ALONG * 0.12 + Z * 0.03), (8, end + BACK * 0.13 - ALONG * 0.20 + Z * 0.03)) + BACK * saw


def steward(t):
    """He sits at the end of the table. The left hand lies over the stick like over a rail, the right one comes from behind it with the knife."""
    split = smooth(5.85, 6.12, t) * (1 - smooth(6.95, 7.35, t)); f = Figure(people()[0].b, (0.66, 0.47, 0), (-0.86, -0.51), hips=0.55); f.bend('spine', (0, 1, 0), 20 + 0.5 * np.sin(t * 1.9)); f.bend('neck', (0, 1, 0), 16)
    f.bring('L', (0, 0, 0), FIST, curl=(0.42, 0.80, 0.55), thumb=(0.62, 0.35), deep=0.028, slant=16, elbow=(0.5, 0.3, -0.7), hand=(-0.72, -0.68, -0.14), palm=(0.0, -0.2, -1))
    f.bring('R', (0.105, 0, -0.019), blade(t), thumb=(0.6, 0.3), slant=GRIP, elbow=(0.3, 0.7, 0.4), hand=(-0.97, -0.22 + 0.25 * split, -0.10), palm=(-0.15, 0, -1)); return f


def sack_at(t): return keys(t, (0, (-0.31, 0.78, TOP + 0.09)), (0.42, (-0.30, 0.71, TOP)), (0.55, (-0.30, 0.70, TOP)), (1.00, (-0.29, 0.58, TOP)))


def eggs_at(t): return keys(t, (1.35, (-0.10, 0.66, TOP)), (2.15, (-0.10, 0.50, TOP)))


def hen_at(t): return keys(t, (0, (0.13, 0.74, TOP + 0.05)), (0.40, (0.13, 0.73, TOP)), (0.95, (0.13, 0.65, TOP)))


def father(t):
    """He sets the sack down by its neck and pushes it into the light, then the eggs; then his hand waits, and at the end it lies down on the end of his half of the stick."""
    f = Figure(people()[1].b, (-0.05, 1.00, 0), (0, -1)); take = smooth(7.10, 7.70, t); f.bend('spine', (0, 1, 0), 26 + 17 * take + 0.6 * np.sin(t * 1.5)).shoulder('R', 0, 20 * take); f.bend('neck', (0, 1, 0), 30); k = smooth(1.05, 1.35, t); neck, push = v(0.03, 0.105, 0.235), v(-0.06, 0.165, 0.066); last = half_at(8) + ALONG * 0.075
    f.arm('R', keys(t, *((x, sack_at(x) + neck) for x in (0, 0.42, 0.55, 1.0)), (1.35, eggs_at(1.35) + push), (2.15, eggs_at(2.15) + push), (2.45, eggs_at(2.15) + push + (0, 0.02, 0)), (7.05, eggs_at(2.15) + push + (0, 0.02, 0)), (7.45, last + v(-0.03, 0.150, 0.110)), (7.75, last + v(-0.03, 0.115, 0.050))), elbow=(-0.8, 0.3, 0.1), hand=(0.42 - 0.2 * take, -1, -0.20 - 0.45 * take - 0.5 * (1 - k)), palm=(0.25, -0.15, -1)).grip('R', 0.62 - 0.42 * k + 0.30 * smooth(7.6, 7.85, t), 0.6 * k, thumb=(0.5 - 0.4 * k, 0.2))
    f.arm('L', hen_at(t) + v(0.13, 0.07, 0.10), elbow=(0.8, 0.3, 0.1), hand=(-0.35, -1, -0.10), palm=(-0.8, -0.1, -0.5)).grip('L', 0.38, 0.3); return f


@lru_cache(None)
def plays(): return [folk.Play(p, f, SECONDS) for p, f in zip(people(), (steward, father))]


def half_at(t):
    """The middle of Tom's half once it has come off: it falls beside the other one and is pushed a little further, so that both lie side by side with the same notches."""
    a = FIST + ALONG * (things.LONG / 2 - HELD); return keys(t, (SPLIT + 0.10, a), (6.95, a * (1, 1, 0) + BACK * 0.018 + Z * (TOP + 0.011)), (7.45, a * (1, 1, 0) + BACK * 0.030 + Z * (TOP + 0.011)))


def stick(t):
    """The debt: three old notches, one for today, one for the counting; then it is split. Its whole end is in his left hand."""
    n = [1, 1, 1, deep(0, t), deep(1, t)]; parted = None if t < 6.2 else 0.12 * smooth(6.2, 6.5, t) + 0.58 * smooth(SPLIT, SPLIT + 0.10, t) + 0.30 * smooth(SPLIT + 0.10, 6.95, t); R = np.stack([-ALONG, BACK, np.cross(BACK, ALONG)], 1); flat = np.stack([-unit(ALONG * (1, 1, 0)), BACK, Z], 1); down = smooth(SPLIT + 0.10, 6.95, t); at = FIST + ALONG * (things.LONG / 2 - HELD); out = []
    for f in map(mirrored, things.stick(n, split=parted, line=0.75)):
        if f['name'] == 'foil' and down > 0: R_ = R * (1 - down) + flat * down; out += put([f], R_ / np.linalg.norm(R_, axis=0), half_at(t))
        else: out += put([f], R, at)
    return named('stick', out)


@lru_cache(None)
def seams(s):
    """How his glove is sewn: down both sides of every finger, three times on the back of the hand, and the open edge. Rows of numbers of its points."""
    b = people()[0].b; p = next(w.f['p'] for w in people()[0].sits if w.f['name'] == f'glove {s}'); tree = cKDTree(p); W, K = b.head[f'wrist.{s}'], [b.head[f'finger{i}-1.{s}'] for i in range(1, 6)]; back = unit(np.cross(K[2] - W, K[1] - K[4])) * (1 if s == 'R' else -1); out = []
    for i in range(1, 6):
        bones = [b.head[f'finger{i}-{j}.{s}'] for j in (1, 2, 3)] + [b.tail[f'finger{i}-3.{s}']]; way = unit(bones[-1] - bones[0]); side = unit(np.cross(way, back)); out += [[q + (back * 0.35 + side * k) * 0.013 for q in bones] for k in (-1, 1)]
    for i in (1, 2, 3): m = (K[i] + K[i + 1]) / 2; out.append([m + back * 0.02, m + (W - m) * 0.55 + back * 0.02])
    rows = []
    for q in out: q = np.array(q); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); u = np.arange(0, d[-1], 0.0027); rows.append(tree.query(np.stack([np.interp(u, d, q[:, k]) for k in range(3)], 1), k=4)[1])
    return rows


def sewn(f):
    """The thread that shows on a glove."""
    p, n = f['p'], normals(f['p'], f['t']); out = []
    for rows in seams(f['name'][-1]): q = p[rows].mean(1) + unit(n[rows].mean(1)) * 0.0009; out += [rod('straw', [q[i], q[i + 1]], 0.00055, 5, shade=0.95) for i in range(0, len(q) - 1, 2)]
    return things.joined('straw', out, name=f['name'] + ' thread', edge=False)


@lru_cache(None)
def chip():
    """A thin shaving that has rolled up."""
    a, y = np.meshgrid(np.linspace(-1, 1, 17), np.linspace(-1, 1, 5), indexing='ij'); r = 0.0052 + 0.0011 * a; w = 1.9 * a; P = np.stack([r * np.sin(w), 0.0042 * y * np.sqrt(1.02 - a * a) + 0.001 * a, 0.006 - r * np.cos(w)], -1); return grid('wood', P, np.gradient(P, axis=0), shade=0.95)


def chips(t):
    """What the knife takes out jumps once and lies on the table."""
    out = []
    for k, (_, b) in enumerate(NOTCHES):
        u = t - b
        if u >= 0: go = v(-0.10 - 0.05 * k, -0.24 + 0.05 * k, 0); land = 0.28; at = notch(3 + k) + go * min(u, land + 0.08 * (1 - np.exp(-(max(u - land, 0)) * 9))) + v(0, 0, max(0.62 * u - 4.9 * u * u, -(notch(3 + k)[2] - TOP - 0.001))); out += put([{**chip(), 'name': f'chip {k}'}], turn((1, 0.4, 0.2), 900 * min(u, land)) @ turn(Z, 40 + 50 * k) if u < land else turn(Z, 40 + 50 * k), at)
    return out


def paid(t):
    """What he brings: out of the dark, one thing after the other."""
    start = smooth(SPLIT, SPLIT + 0.12, t) * (1 - smooth(6.95, 7.5, t)); look = 0.5 + 0.35 * smooth(2.3, 2.42, t) - 0.75 * smooth(3.6, 3.72, t) + 0.45 * smooth(5.0, 5.12, t) - 0.35 * start
    return put(named('sack', things.sack()), at=sack_at(t)) + put(beasts.hen(look=round(float(look), 3), head=round(float(0.35 - 0.6 * start), 3), shade=0.95), turn(Z, 200), hen_at(t)) + put(named('eggs', things.eggs(5)), turn(Z, 14 * (1 - smooth(1.35, 2.15, t))), eggs_at(t))


def scene(t):
    a, b = plays(); at, R = steward(t).hold('R', 0.026, GRIP); flicker = 1 + 0.03 * np.sin(t * 5.1) * np.sin(t * 2.3 + 1)
    forms = put(named('top', things.table_edge(shade=0.36)), at=(-0.33, 0, TOP)) + put(named('lantern', things.lantern(t=t)), turn(Z, 45), LAMP) + paid(t) + stick(t) + chips(t) + put(named('knife', things.steward_knife()), R, at) + a(t) + b(t)
    forms += [sewn(f) for f in forms if 'osbert glove' in f['name']]
    return dict(forms=forms, eye=Eye((0.09, -0.66, TOP + 0.49), (0.040, 0.28, TOP + 0.110), 45), lamps=[dict(at=FLAME, power=0.14 * flicker, size=0.02)], look=Look(gain=1.35, white=0.66, thick=(1.0, 4.0), even=0.7))
