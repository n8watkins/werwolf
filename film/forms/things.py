"""The things people hold and use: lantern and fire, debt stick, knives, table and kitchen, the wooden horse, the carriage with its dragon, the door of the poor house, spurs.

All angles in degrees. What is held has its grip at 0, 0, 0; what stands has its foot at z = 0.
Small things that are to fill the picture (stick, horse, knife) are best put into the scene ten times as large, all of them together: lamp and pen think in rooms.
"""
from functools import lru_cache
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator, RegularGridInterpolator
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes, points_in_poly
from shape import form, grid, ground, named, normals, put, rod, room, smooth, unit, v
from solid import KINDS, turn as _turn

X, Y, Z = np.eye(3)


def turn(axis, degrees): return _turn(axis, np.radians(degrees))


# ---- Tools -----------------------------------------------------------------------------------------------
def joined(kind, forms, **more):
    """Many pieces of one stuff as one form: quicker to draw than a hundred small ones."""
    n = np.cumsum([0] + [len(f['p']) for f in forms]); return form(kind, np.concatenate([f['p'] for f in forms]), np.concatenate([f['t'] + k for f, k in zip(forms, n)]), np.concatenate([f['run'] for f in forms]), shade=np.concatenate([np.broadcast_to(np.asarray(f.get('shade', KINDS[f['kind']][0]), float), len(f['p'])) for f in forms]), **more)


def body(kind, rings, run, shade=None, shut=(0.94, 0.0), **more):
    """A closed body out of rings of points (n, m, 3), shut flat at both ends. The strokes on the ends go across the grain."""
    R = np.asarray(rings, float); run = np.broadcast_to(np.asarray(run, float), R.shape).copy(); m = R.shape[1]; S = None if shade is None else np.broadcast_to(np.asarray(shade, float), R.shape[:2])
    def lid(e):
        c = e.mean(0); q = e - c; far = unit(q[np.argmax((q * q).sum(1))]); along = (q @ far)[:, None] * far; other = np.linalg.norm(q - along, axis=1).max() / np.linalg.norm(q, axis=1).max(); long = smooth(0.75, 0.45, other); return [c + along * (k + (0.5 - 0.5 * k) * long) + (q - along) * k for k in shut], np.repeat(far[None], m, 0)
    a, ra = lid(R[0]); b, rb = lid(R[-1]); k = len(shut); R = np.concatenate([a[::-1], R, b]); run = np.concatenate([[ra] * k, run, [rb] * k]); w = lambda q: np.concatenate([q, q[:, :1]], 1)
    if S is not None: more['shade'] = w(np.concatenate([S[:1]] * k + [S] + [S[-1:]] * k)).reshape(-1)
    return grid(kind, w(R), w(run), **more)


def loop(W, T, c, fine=3, side=1):
    """The outline of a hewn board, cut across: (across, thick) with broken corners of size c."""
    a = np.linspace(-1, 1, fine + 1) * (W - c); b = np.linspace(-1, 1, side + 1)[1:-1] * (T - c); return np.concatenate([np.stack([a, 0 * a + T], 1), [[W, T - c]], np.stack([0 * b + W, -b], 1), [[W, -T + c]], np.stack([-a, 0 * a - T], 1), [[-W, -T + c]], np.stack([0 * b - W, b], 1), [[-W, T - c]]])


def board(a, b, wide, thick, seed=1, face=(0, -1, 0), step=0.06, fine=3, side=1, worn=0.0015, corner=0.004, kind='wood', bend=1.0, knots=0, swell=None, path=None, taper=(1, 1), across=None, **more):
    """A board or a post from a to b with hard, worn edges, light in triangles. `face`: where its broad side looks, or `across`: which way it is broad. `knots`: the grain runs round so many of them."""
    r = np.random.default_rng(seed); P = np.asarray(path if path is not None else [a, b], float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); L = s[-1]; n = max(2, int(L / step)); c = min(corner, wide * 0.3, thick * 0.3); u = np.concatenate([[0, c], np.linspace(0, L, n + 1)[1:-1], [L - c, L]]); C = np.stack([PchipInterpolator(s, P[:, k])(u) if len(P) > 2 else np.interp(u, s, P[:, k]) for k in range(3)], 1); d = unit(np.gradient(C, u, axis=0))
    flat = lambda q: unit(np.asarray(q, float) - d * (d @ np.asarray(q, float))[:, None]); g = np.cross(d, flat(face)) if across is None else flat(across); f = np.cross(g, d); O = loop(wide / 2, thick / 2, c, fine, side); O = np.repeat(O[None], len(u), 0); O[[0, -1]] *= [1 - c / wide * 2, 1 - c / thick * 2]; O = O * np.interp(u, [0, L], taper)[:, None, None]
    if swell is not None: O = O * np.asarray(swell(u / L), float).reshape(len(u), -1, 1)
    wave = lambda k: np.sin(u[:, None] * r.uniform(5, 11, k) * r.choice([1, 2.3, 4.1], k) + r.uniform(0, 6.3, k)) @ (np.ones(k) / k); out = np.stack([wave(5) for _ in range(O.shape[1])], 1) + r.normal(0, 0.35, O.shape[:2]); q = unit(O); O = O + q * out[..., None] * worn * 1.6; C = C + (g * wave(4)[:, None] + f * wave(4)[:, None] * 0.6) * worn * 1.8 * bend
    R = C[:, None] + g[:, None] * O[..., :1] + f[:, None] * O[..., 1:]; run = np.repeat(d[:, None], O.shape[1], 1)
    for _ in range(knots):
        x0, w0, k = r.uniform(0.08, 0.92) * L, r.uniform(-0.3, 0.3) * wide, r.uniform(0.010, 0.020); x, w = u[:, None] - x0, O[..., 0] - w0; e = np.exp(-(x / (3.5 * k)) ** 2 - (w / (2.2 * k)) ** 2); run = run + g[:, None] * (-np.sign(x * w) * np.abs(x * w) / k ** 2 * 0.9 * e).clip(-0.8, 0.8)[..., None]
    return body(kind, R, unit(run), **more)


def cord(path, r=0.0015, kind='straw', plies=2, lay=5.0, fine=None, around=16, seed=1, **more):
    """A string twisted out of two or three plies along a path."""
    path = np.asarray(path, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); n = max(6, min(1400, int(s[-1] / (fine or r * 1.1)))); u = np.linspace(0, s[-1], n); c = np.stack([PchipInterpolator(s, path[:, k])(u) for k in range(3)], 1); d = unit(np.gradient(c, axis=0)); a = v(0.13, 0.22, 0.97) if abs(d[0, 2]) < 0.9 else v(0.95, 0.2, 0.1); N = []
    for q in d: a = unit(a - q * (a @ q)); N.append(a)
    N = np.array(N); B = np.cross(d, N); w = np.linspace(0, 2 * np.pi, around, endpoint=False)[None]; g = u[:, None] / (r * lay * 2) * 2 * np.pi / plies * 2; k = r * (0.70 + 0.34 * np.abs(np.cos((w - g) * plies / 2)) ** 0.7) * (1 + 0.05 * np.random.default_rng(seed).normal(size=(n, 1))); O = N[:, None] * np.cos(w)[..., None] + B[:, None] * np.sin(w)[..., None]
    return body(kind, c[:, None] + O * k[..., None], unit(d[:, None] + np.cross(d[:, None], O) * 0.75), **more)


def wound(at, axis, r, turns=2.0, thick=0.0015, gap=2.0, ry=None, n=40):
    """The path of a string wound round something: a list of points."""
    axis = unit(np.asarray(axis, float)); a = unit(np.cross(axis, [0.1, 0.9, 0.3])); b = np.cross(axis, a); w = np.linspace(0, 2 * np.pi * turns, int(n * turns)); return np.asarray(at, float) + (a[None] * np.cos(w)[:, None] + b[None] * np.sin(w)[:, None] * ((ry or r) / r)) * r + axis * ((w - w.mean()) / (2 * np.pi) * thick * gap)[:, None]


def ball(kind, at, r, n=12, **more):
    """A small round thing: a nail head, a knot, a knob. `r`: one radius or three."""
    a, b = np.linspace(0.02, np.pi - 0.02, n), np.linspace(0, 2 * np.pi, 2 * n + 1); P = np.stack([np.outer(np.sin(a), np.cos(b)), np.outer(np.sin(a), np.sin(b)), np.outer(np.cos(a), np.ones_like(b))], -1); return grid(kind, P * r + np.asarray(at, float), np.stack([-np.sin(b), np.cos(b), 0 * b], -1)[None], **more)


def sliver(kind, at, way, up, long, wide, n=7, **more):
    """A thin flat piece that lies on something and runs out to both ends: the mark of a knife, a glowing crack."""
    way = unit(np.asarray(way, float)); side = np.cross(up, way); u = np.linspace(-1, 1, n)[:, None, None]; w = np.array([-1, 1])[None, :, None]; return grid(kind, np.asarray(at, float) + way * u * long / 2 + side * w * wide / 2 * (1 - u * u) + side * 0.04 * long * u * u, way, **more)


# ---- The debt stick ----------------------------------------------------------------------------------------
LONG, THICK, STAY, FIRST, APART = 0.26, 0.020, 0.052, 0.100, 0.0150  # the stick; STAY: how much of its end stays on the longer half; where the first notch is, and how far it is to the next


def _tally(deep, part, seed):
    """The stick, or one half of it, as one body: the knife and the split push its points in."""
    r = np.random.default_rng(seed); T, w = THICK / 2, 0.0043; at = [(FIRST + APART * i + r.uniform(-0.0013, 0.0013), k * r.uniform(0.84, 1.06)) for i, k in enumerate(deep)]; x0 = STAY if part == 'foil' else 0.0
    xs = [x0, x0 + 0.0014, LONG - 0.0014, LONG] + list(np.arange(x0 + 0.004, LONG - 0.003, 0.0035)) + ([STAY - 0.001, STAY - 0.0004, STAY + 0.0004, STAY + 0.001] if part == 'stock' else []) + [x + k * w for x, _ in at for k in (-1.15, -1.0, -0.88, -0.5, -0.12, 0, 0.12, 0.5, 0.88, 1.0, 1.15)]
    xs = np.unique(np.round(xs, 6)); u = xs[:, None]; O = loop(T, T, 0.0016, 8, 8); P = np.stack([np.repeat(u, len(O), 1), *np.repeat(O.T[:, None], len(xs), 1)], -1); P[[0, -1], :, 1:] *= 0.92; y, z = P[..., 1].copy(), P[..., 2].copy(); bark = O[:, 0] < -T + 1e-6
    P[..., 1] += 0.0003 * np.sin(u * 60 + 2.5 * np.sin(z * 400)) * np.sign(y); P[..., 2] += 0.0003 * np.sin(u * 45 + 2.5 * np.sin(y * 420 + 1)); P[:, bark, 1] -= (0.0016 + 0.0001 * np.sin(u * 390 + z[:, bark] * 600)) * (1 - (z[:, bark] / T) ** 2); shade = np.full(y.shape, 0.55); shade[:, bark] = 0.20; run = np.tile(X, (*y.shape, 1))
    if part: tear = 0.0007 * np.sin(u * 75 + 1) + 0.00012 * np.sin(u * 310 + z * 700); gone = (P[..., 1] > tear) & (u > STAY) if part == 'stock' else P[..., 1] < tear; P[..., 1] = np.where(gone, tear, P[..., 1]); shade[gone] = 0.92
    for x, k in [q for q in at if q[1] > 0]: floor = T - 0.0082 * k * (1 - np.abs(u - x) / w); low = (P[..., 2] > floor) & (np.abs(u - x) < w * 1.01); P[..., 2] = np.where(low, floor, P[..., 2]); shade[low], run[low] = 0.95, unit(v(0.1, 1, 0))
    return P, run, shade


def stick(notches=5, split=None, seed=1, **more):
    """The debt stick, squared hazel. It lies along x with its middle at 0, 0, 0: notches on top, bark towards us (-y), the end that stays whole at -x.
    `notches`: how many, or a list that says how deep each one is, 0 to 1. `split`: None is whole; 0 to 0.7 the split runs from +x along the grain and both halves bend, up to 1 the shorter one comes away towards +y and both are straight again."""
    deep = [1.0] * notches if np.isscalar(notches) else list(notches); out = []
    for part in [None] if split is None else ['stock', 'foil']:
        P, run, shade = _tally(deep, part, seed); x = P[..., 0]
        if part: run_ = min(split / 0.7, 1.0); tip = LONG - (LONG - STAY) * run_ ** 0.8; away = max(0.0, split - 0.7) / 0.3; bent = 0.016 * run_ ** 0.7 * (1 - away) * (((x - tip) / max(LONG - tip, 1e-3)).clip(0) ** 1.7); P[..., 1] += bent * (1.0 if part == 'foil' else -0.22) + (part == 'foil') * away * 0.020
        P[..., 2] += 0.0013 * np.sin(x * 19 + 0.6); P[..., 1] += 0.0010 * np.sin(x * 23 + 2); P[..., 0] -= LONG / 2; out.append(body('wood', P, run, shade, shut=(0.85, 0.4, 0.0), **{'name': part or 'stick', **more}))
    return out


def stick_on_nail(notches=6, seed=2, lean=4.0, turned=-24.0, **more):
    """The half of a debt stick that is given to the poor, hanging from an iron nail. The nail comes out of a wall at y = 0 at the height z = 0, the stick hangs from it by a loop of string. The pale side where it was split looks at us, its notches to the right; `turned`: how far it has turned round its string."""
    P, run, shade = _tally([1.0] * notches, 'foil', seed); P = P - (STAY, 0, 0); P[..., 2] += 0.0013 * np.sin(P[..., 0] * 19 + seed); R = turn(Y, lean); down = R @ turn(Z, turned) @ np.array([[0, 0, 1], [0, 1, 0], [-1.0, 0, 0]]); top = R @ v(0, 0, -0.034) + v(0, -0.022, 0); hole = top + down @ v(0.010, -0.001, 0)
    half = put([body('wood', P, run, shade, shut=(0.85, 0.4, 0.0), name='stick')], down, top)
    nail = [board((0, 0.02, -0.004), (0, -0.034, 0.002), 0.0062, 0.0056, seed, face=Z, step=0.006, worn=0.0006, corner=0.001, kind='metal', path=[(0, 0.02, -0.006), (0, -0.018, -0.001), (0.0006, -0.034, 0.004)], shade=0.30, name='nail'), board((-0.0052, -0.0345, 0.0046), (0.0056, -0.0350, 0.0040), 0.0105, 0.0032, seed + 1, face=(0, -1, 0.2), step=0.003, worn=0.0008, corner=0.0011, kind='metal', shade=0.38, name='nail head')]
    path = [hole + v(0, 0.004, 0), hole + v(0.003, 0.014, 0.004), (0.005, -0.010, -0.018), (0.001, -0.020, 0.0065), (-0.004, -0.027, -0.014), hole + v(-0.004, -0.012, 0.006), hole + v(-0.001, -0.013, -0.002)]; end = lambda q: [hole + v(0, -0.013, 0), hole + v(q, -0.016, -0.010), hole + v(1.6 * q, -0.014, -0.026)]
    return [{**f, **more} for f in half + nail + [cord(path, 0.0011, name='string'), ball('straw', hole + v(0, -0.0125, 0.001), 0.0030, name='string knot'), cord(end(0.005), 0.0009, name='string end'), cord(end(-0.003), 0.0009, name='string end 2')]]


# ---- Knives ------------------------------------------------------------------------------------------------
def _knife(long, back, edge, thick, grip, high, wide, kind, shade, seed, collar=True, **more):
    """`back` and `edge`: heights above the middle of the grip along the blade, as (share of its length, metres)."""
    s = np.unique(np.concatenate([np.linspace(0, 1, 34), [0.985, 0.996]])); h, e = (PchipInterpolator(*np.array(q).T)(s) for q in (back, edge)); r = np.random.default_rng(seed); e = e + 0.0004 * np.sin(s * 60) * (s < 0.9) + r.normal(0, 0.00012, len(s)); t = thick / 2 * (1 - 0.65 * s ** 1.5); k = np.array([0.06, 0.3, 0.55, 0.8, 0.9, 0.96]); half = np.stack([np.concatenate([[0.75], 1 - k * 0.55, [0.06]]), np.concatenate([[0], k, [1]])], 1)
    O = np.concatenate([half, half[::-1] * [-1, 1]]); P = np.stack([np.repeat(s[:, None] * long + grip / 2, len(O), 1), O[:, 0] * t[:, None], h[:, None] + (e - h)[:, None] * O[:, 1]], -1); sh = np.broadcast_to(np.where(O[:, 1] > 0.78, 1.0, 0.42), P.shape[:2]) * (1 - 0.12 * np.sin(s * 37 + 2)[:, None] * (O[:, 1] < 0.78)); blade = body('metal', P, X, sh, name='blade', **more)
    u = np.linspace(0, 1, 26); a = np.linspace(0, 2 * np.pi, 18, endpoint=False); f = PchipInterpolator([0, 0.04, 0.25, 0.6, 0.9, 1], [0.86, 1.02, 0.96, 1.06, 0.98, 0.9])(u); q = 0.75; c, d = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** q, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** q; w = 1 + 0.025 * np.sin(u[:, None] * 9 + 3 * a) + 0.018 * np.sin(u[:, None] * 23 + 2 * a + 1)
    hand = np.stack([np.repeat((0.5 - u)[:, None] * -grip, 18, 1), c * wide / 2 * f[:, None] * w, d * high / 2 * f[:, None] * w - 0.0015 * np.cos(u * 5)[:, None]], -1); out = [blade, body(kind, hand, X, shade, name='grip', **more)]
    if collar: out.append(body('metal', np.stack([np.concatenate([[(x, m * p * wide / 2, m * o * high / 2) for p, o in zip(c, d)]]) for x, m in ((grip / 2 - 0.009, 0.96), (grip / 2 - 0.008, 1.06), (grip / 2, 1.05), (grip / 2 + 0.001, 0.95))]), Z, 0.6, name='collar', **more))
    return out + [ball('metal', (x, y * wide * 0.51, 0), (0.0026, 0.0012, 0.0026), 8, name=f'pin {x:.2f} {y}', **more) for x in (-0.22 * grip, 0.2 * grip) for y in (-1, 1)]


def steward_knife(**more):
    """Broad short blade of 12 cm, bone handle. The tip looks to +x, the edge down."""
    return _knife(0.12, [(0, 0.011), (0.6, 0.0125), (0.88, 0.0095), (1, 0.003)], [(0, -0.017), (0.08, -0.020), (0.5, -0.0205), (0.8, -0.013), (0.95, -0.003), (1, 0.0025)], 0.0036, 0.105, 0.024, 0.017, 'horn', 0.85, 3, **more)


def bread_knife(**more):
    """Long blade of 24 cm, narrow in the middle from years on the stone, wooden handle."""
    return _knife(0.24, [(0, 0.010), (0.5, 0.0105), (0.85, 0.0095), (0.96, 0.0065), (1, 0.001)], [(0, -0.018), (0.05, -0.020), (0.25, -0.0135), (0.55, -0.0095), (0.8, -0.0110), (0.94, -0.0065), (1, 0.0005)], 0.0030, 0.125, 0.027, 0.019, 'wood', 0.42, 5, collar=False, **more)


def carving_knife(**more):
    """Wat's small knife: a blade of 5.5 cm in a handle that is too thick for it."""
    return _knife(0.055, [(0, 0.0055), (0.6, 0.0050), (1, -0.003)], [(0, -0.0065), (0.4, -0.0072), (0.8, -0.0055), (1, -0.0034)], 0.0024, 0.095, 0.022, 0.018, 'wood', 0.5, 7, **more)


# ---- The wooden horse ---------------------------------------------------------------------------------------
# What Wat drew on the block before he cut it out, in centimetres: x forward, z up.
HORSE = dict(
    trunk=[(-3.35, 5.32), (-2.5, 5.45), (-1.4, 5.20), (-0.4, 5.06), (0.42, 5.42), (0.95, 6.12), (1.42, 7.00), (1.88, 7.76), (2.36, 8.20), (2.82, 8.10), (3.26, 7.60), (3.76, 6.92), (4.24, 6.36), (4.58, 5.94), (4.58, 5.50), (4.26, 5.20), (3.86, 5.34), (3.52, 5.62), (3.16, 5.66), (2.86, 5.86), (2.70, 6.02), (2.74, 5.40), (2.94, 4.70), (2.94, 4.05), (2.70, 3.42), (2.22, 2.96), (1.40, 2.68), (0.2, 2.58), (-1.1, 2.76), (-2.0, 3.10), (-2.9, 2.90), (-3.6, 3.30), (-3.92, 4.10), (-3.80, 4.90)],
    mane=[(2.55, 8.05), (2.44, 8.52), (2.02, 8.36), (1.52, 7.78), (1.04, 6.98), (0.62, 6.16), (0.14, 5.44), (0.10, 5.10), (0.8, 5.6), (1.5, 6.7), (2.0, 7.6)],
    ear=[(2.05, 7.75), (2.12, 8.35), (2.32, 8.86), (2.58, 8.52), (2.76, 7.95)],
    fore=[(1.15, 3.7), (2.55, 3.7), (2.42, 2.4), (2.22, 1.5), (2.12, 0.75), (2.44, 0.42), (2.50, -0.05), (1.36, -0.05), (1.34, 0.42), (1.42, 0.85), (1.36, 1.6), (1.12, 2.5)],
    hind=[(-3.80, 3.9), (-1.95, 3.7), (-2.10, 2.75), (-2.66, 1.85), (-2.70, 0.90), (-2.42, 0.45), (-2.36, -0.05), (-3.52, -0.05), (-3.54, 0.42), (-3.42, 0.95), (-3.66, 1.72), (-3.74, 2.4), (-3.95, 3.2)],
    tail=[(-3.30, 5.25), (-3.86, 5.25), (-4.34, 4.70), (-4.52, 3.7), (-4.46, 2.5), (-4.22, 1.75), (-3.98, 1.72), (-3.92, 2.5), (-3.96, 3.4), (-3.72, 4.4)])


def _block(step):
    """Drawn on a block from the side, cut out and rounded: how far every point is from the skin, below 0 inside, and the places of the points along x, y, z. Centimetres."""
    ax = [np.arange(a, b, step) for a, b in ((-4.9, 4.9), (-1.75, 1.75), (-0.35, 9.35))]; gx, gz = np.meshgrid(ax[0], ax[2], indexing='ij'); q = np.stack([gx, gz], -1).reshape(-1, 2)
    def drawn(name, dx=0.0): P = _round(np.array(HORSE[name]) + [dx, 0]); d = cKDTree(P).query(q)[0]; return np.where(points_in_poly(q, P), -d, d).reshape(gx.shape)
    def slab(flat, w, y0=0.0, soft=0.8):
        w = np.broadcast_to(w, gx.shape); e = soft * w; a = (flat + e)[:, None]; b = np.abs(ax[1] - y0)[None, :, None] - (w - e)[:, None]; return np.hypot(a.clip(0), b.clip(0)) - e[:, None] + np.minimum(np.maximum(a, b), 0)
    def melt(a, b, k): h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1); return a * (1 - h) + b * h - k * h * (1 - h)
    up = smooth(4.5, 6.6, gz) * smooth(0.2, 1.4, gx); nose = smooth(2.7, 4.4, gx + (8 - gz) * 0.15) * up; f = slab(drawn('trunk'), 1.26 * (1 - up) + up * (0.66 - 0.20 * nose))
    for name, k, off in (('fore', 0.25, -0.30), ('hind', 0.30, 0.28)):
        for y, dx in ((-0.72, 0.0), (0.72, off)): f = melt(f, slab(drawn(name, dx), 0.44, y, 0.55), k)
    f = melt(f, slab(np.hypot(gx - 3.06, gz - 6.42) - 0.78, 0.68, 0.0, 0.75), 0.18); f = melt(f, slab(drawn('tail'), 0.34, 0.0, 0.7), 0.12); f = melt(f, slab(drawn('mane'), 0.20, 0.0, 0.5), 0.05)
    for y in (-0.31, 0.31): f = melt(f, slab(drawn('ear'), 0.23, y, 0.7), 0.10)
    return f, ax


def _grain(p):
    """The way the knife goes on the horse: along the back, down the legs and the tail, up the neck, down the face."""
    g = np.tile(X, (len(p), 1)); g[(p[:, 2] < 2.9) | (p[:, 0] < -3.85)] = Z; w = (smooth(4.6, 6.0, p[:, 2]) * smooth(0.0, 1.0, p[:, 0]))[:, None]; g = g * (1 - w) + unit(v(0.45, 0, 0.9)) * w
    face = ((p[:, 0] - 2.45) * 0.62 + (p[:, 2] - 6.0) * 0.45 > 0.62) & (p[:, 2] < 8.35) & (p[:, 2] > 5.2) & (p[:, 0] > 2.6); g[face] = unit(v(0.64, 0, -0.77)); return unit(g)


@lru_cache(4)
def _horse(step=0.08, cuts=420, seed=4):
    """The block gone over with a small knife: every flat place is one cut. The same cuts at every `step`."""
    r = np.random.default_rng(seed); f, ax = _block(0.08); lo = np.array([a[0] for a in ax]); see = RegularGridInterpolator(ax, f, bounds_error=False, fill_value=1.0); p, _, n, _ = marching_cubes(f, 0.0, spacing=(0.08,) * 3); p = p + lo; n = unit(n); n = n * np.sign((n * unit(p - p.mean(0))).sum(1).mean()); way = _grain(p); taken = []
    for i in r.permutation(len(p)):  # cuts lie beside each other like tiles
        if len(taken) >= cuts: break
        a = p[i] - p[taken]; u = np.abs(a @ way[i]); w = np.sqrt(((a * a).sum(1) - u * u).clip(0))
        if not ((n[taken] @ n[i] > 0.4) & ((u / 0.95) ** 2 + (w / 0.42) ** 2 < 1)).any(): taken.append(i)
    f, ax = _block(step); who = np.full(f.shape, -1, np.int32); dirs = []
    def around(a, b, far): s = tuple(slice(max(0, int((min(a[k], b[k]) - far - lo[k]) / step)), int((max(a[k], b[k]) + far - lo[k]) / step) + 2) for k in range(3)); return s, np.stack(np.meshgrid(*[ax[k][s[k]] for k in range(3)], indexing='ij'), -1)
    for m, i in enumerate(taken):
        c, nn = p[i], unit(n[i] + r.normal(0, 0.07, 3)); d = _turn(nn, r.normal(0, 0.22)) @ unit(way[i] - nn * (way[i] @ nn)); b = np.cross(nn, d); dirs.append(d); small = 0.6 if c[0] > 1.9 and c[2] > 5.2 else 1.0; L, W, deep = r.uniform(0.8, 1.5) * small, r.uniform(0.40, 0.65) * small, r.uniform(0.045, 0.095) * small
        if see(c + nn * 0.14 + np.array([d * i * L + b * j * W for i in (-0.9, -0.45, 0, 0.45, 0.9) for j in (-1.2, 0, 1.2)])).min() < 0: continue  # a hollow, the knife does not lie flat there
        s, G = around(c, c, L); u, w, h = (G - c) @ d, (G - c) @ b, (G - c) @ nn; new = np.minimum(np.minimum(h + deep - (deep + 0.05) * (u / L) ** 4 - deep * 0.35 * (w / W) ** 2, 0.15 - h), np.minimum(L - np.abs(u), 1.5 * W - np.abs(w))); who[s] = np.where(new > f[s], m, who[s]); f[s] = np.maximum(f[s], new)
    scores = []; far = lambda q, a, b: np.linalg.norm(q - a - np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[..., None] * (b - a), axis=-1); side = lambda x, z: next((y for y in np.arange(1.7, 0, -0.01) if see((x, y, z)) < 0), 0.0)
    for e in (-1, 1):  # cuts with the point of the knife: mane, eye, nostril, mouth, tail
        mane = [((x - 0.10, z + 0.14), (x + 0.36, z - 0.20 - 0.03 * (i % 3)), 0.055) for i, (x, z) in enumerate(PchipInterpolator(range(5), [(0.50, 5.72), (0.92, 6.44), (1.40, 7.32), (1.86, 8.02), (2.24, 8.32)])(np.arange(9) * 0.5))]
        for a, b, wide in mane + [((2.96, 7.36), (3.16, 7.20), 0.085), ((4.17, 6.04), (4.25, 5.92), 0.07), ((3.86, 5.68), (4.44, 5.64), 0.06), ((-4.30, 4.4), (-4.34, 2.3), 0.05), ((-4.12, 3.7), (-4.10, 2.1), 0.05)]: a, b = (np.array([q[0], e * side(*q), q[1]]) for q in (a, b)); s, G = around(a, b, 0.4); f[s] = np.maximum(f[s], wide - far(G, a, b)); scores.append((a, b, wide))
    p, t, _, _ = marching_cubes(f, 0.0, spacing=(step,) * 3); near = who[tuple(np.round(p / step).astype(int).T)]; p = p + lo; run = _grain(p); k = near >= 0; run[k] = np.array(dirs)[near[k]]; dark = np.max([smooth(w + 0.07, w + 0.01, far(p, a, b)) for a, b, w in scores], 0)
    return RegularGridInterpolator(ax, f, bounds_error=False, fill_value=1.0), form('wood', p * 0.01, t, run, shade=(0.66 + np.append(r.uniform(-0.17, 0.10, len(dirs)), -0.05)[near]) * (1 - 0.93 * dark))


def _round(P, n=16):
    """A soft line through the corners of a drawn outline, closed."""
    P = np.asarray(P, float); Q = np.concatenate([P[-2:], P, P[:3]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1) ** 0.5)]); u = np.concatenate([np.linspace(s[i], s[i + 1], n, endpoint=False) for i in range(2, len(P) + 2)]); return CubicSpline(s, Q)(u)


NECK = v(0.0191, 0.0, 0.0560)  # the middle of the horse's neck where the string goes round


def wooden_horse(string='lie', seed=4, step=0.08, **more):
    """The small horse Wat cut out of a piece of limewood, 9 cm long, looking to +x, its feet on z = 0. `string` round its neck: 'lie' on the ground, 'hang' down beside it, 'held' up from the neck, None, or the points in metres through which its loose end goes on from the knot. `step`: how fine the cuts are, 0.055 where the horse fills the picture."""
    see, wood = _horse(step, seed=seed); out = [{**wood, 'name': 'horse', **more}]
    if string is None: return out
    up = unit(v(0.30, 0, 0.95)); a, b = np.cross(Y, up), Y; c = NECK * 100; w = np.radians(np.linspace(0, 360, 49)); rr = np.linspace(0.2, 2.2, 260); loop_ = []
    for q in w: d = a * np.cos(q) + b * np.sin(q) + up * 0.22 * -np.cos(q); g = see(c + d * rr[:, None]); k = np.nonzero(g < 0.06)[0]; loop_.append(c + d * rr[k[-1]])
    loop_ = np.array(loop_); loop_[-1] = loop_[0]; loop_ = np.stack([gaussian_filter(loop_[:-1, k], 1.0, mode='wrap') for k in range(3)], 1); loop_ = np.concatenate([loop_, loop_[:1]]) * 0.01; k = int(np.argmin(np.linalg.norm(loop_ - (loop_.mean(0) + v(0.008, -0.012, 0)), axis=1))); knot = loop_[k] + v(0.0004, -0.0012, 0); K = lambda *q: knot + v(*q)
    end = {'lie': [(0.004, -0.006, -0.006), (0.007, -0.013, -0.026), v(0.010, -0.018, 0.0012) - knot * [0, 0, 1], v(0.022, -0.030, 0.0009) - knot * [0, 0, 1], v(0.050, -0.022, 0.0009) - knot * [0, 0, 1], v(0.062, 0.004, 0.0009) - knot * [0, 0, 1], v(0.040, 0.030, 0.0009) - knot * [0, 0, 1], v(0.075, 0.046, 0.0009) - knot * [0, 0, 1], v(0.105, 0.030, 0.0009) - knot * [0, 0, 1]],
           'hang': [(0.002, -0.004, -0.006), (0.003, -0.005, -0.03), (0.001, -0.006, -0.07), (0.004, -0.005, -0.12), (0.001, -0.007, -0.17)], 'held': [(0.000, -0.002, 0.008), (-0.006, -0.001, 0.035), (-0.013, 0.006, 0.08), (-0.016, 0.010, 0.16), (-0.017, 0.010, 0.26)]}
    path = [knot] + ([K(*q) for q in end[string]] if isinstance(string, str) else [np.asarray(q, float) for q in string]); r = 0.00085
    return out + [cord(loop_, r, name='loop', fine=0.0009), cord(path, r, name='string', fine=0.0009), ball('straw', knot, (0.0021, 0.0017, 0.0019), name='knot'), cord([knot, K(0.002, -0.003, -0.002), K(0.0055, -0.0035, -0.0065), K(0.007, -0.0025, -0.012)], r * 0.9, name='short end', fine=0.0009)]


# ---- Light and fire -------------------------------------------------------------------------------------------
LANTERN = dict(flame=v(0, 0, 0.104), ring=v(0, 0, 0.318))  # where the lamp of the shot goes, and where a hand holds the ring


def turned(kind, outline, around=64, n=40, run=None, holes=(), **more):
    """A thing off the lathe, its outline as (radius, height), with fewer points than `lathe`. `holes`: (turn in degrees, share of the outline, radius) are cut right through."""
    o = np.array(outline, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]); t = np.unique(np.concatenate([np.linspace(0, s[-1], n), s])); R, H = np.interp(t, s, o[:, 0]).clip(1e-5), np.interp(t, s, o[:, 1]); a = np.linspace(0, 2 * np.pi, around + 1); P = np.stack([np.outer(R, np.cos(a)), np.outer(R, np.sin(a)), np.repeat(H[:, None], around + 1, 1)], -1); f = grid(kind, P, np.stack([-np.sin(a), np.cos(a), 0 * a], -1)[None] if run is None else run, **more)
    for turned_, k, r in holes:
        q = np.radians(turned_); R0, H0 = np.interp(k * s[-1], s, o[:, 0]), np.interp(k * s[-1], s, o[:, 1]); c = v(R0 * np.cos(q), R0 * np.sin(q), H0); d = f['p'] - c; l = np.linalg.norm(d, axis=1); m = f['p'][f['t']].mean(1); f['t'] = f['t'][np.linalg.norm(m - c, axis=1) > r]; near = (l > 0.55 * r) & (l < 1.45 * r); f['p'][near] = c + d[near] / l[near, None] * r
    return f


def flame(high=0.05, at=(0, 0, 0), t=0.0, seed=1, lean=0.0, fat=0.135, sway=0.035, foot=0.05, **more):
    """One tongue of flame, its foot at `at`. `t` in seconds makes it move, `sway`: how much it winds, `foot`: how broad it still is at the bottom."""
    r = np.random.default_rng(seed); q = r.uniform(0, 6.3, 4); u = np.linspace(0, 1, 26); a = np.linspace(0, 2 * np.pi, 21); live = 1 + 0.06 * np.sin(t * 9 + q[0]) + 0.05 * np.sin(t * 23 + q[1]); R = high * fat * np.maximum(PchipInterpolator([0, 0.06, 0.18, 0.32, 0.55, 0.78, 0.93, 1], [0.02, 0.52, 0.92, 1.0, 0.66, 0.28, 0.09, 0.005])(u), foot * (1 - u / 0.3)); bend = u ** 1.7 * (lean + 0.10 * np.sin(t * 7 + q[2])) + sway * np.sin(u * 5.5 - t * 12 + q[3]) * u
    c = np.stack([bend * high, 0.3 * bend * high * np.cos(q[1]), u * high * live], 1) + np.asarray(at, float); return grid('flame', c[:, None] + R[:, None, None] * np.stack([np.cos(a), np.sin(a), 0 * a], -1)[None], Z, **{'name': f'flame {seed}', **more})


def lantern(bars=6, ring=0.0, t=0.0, burning=True, horn=(1, 2, 3), seed=1, **more):
    """The steward's lantern: turned wood above and below, iron bars, a flat iron roof with holes, a candle. 0.32 m to the top of its ring. No hoop goes round the middle: before the flame it would make a cross with every bar.
    The lamp of the shot goes to LANTERN['flame'], a hand to LANTERN['ring']. `ring`: how far it has fallen over to +y. `horn`: which panes are in, counted round from +x towards +y; only those behind the flame should be, because the near ones would hide it."""
    r = np.random.default_rng(seed); w = np.radians(np.arange(bars) * 360 / bars); q = 0.074; ups = [board((q * np.cos(a), q * np.sin(a), 0.017), (q * np.cos(a + 0.02), q * np.sin(a + 0.02), 0.196), 0.0085, 0.0055, 10 + i, face=(np.cos(a), np.sin(a), 0), step=0.018, fine=1, worn=0.0004, corner=0.001, kind='metal') for i, a in enumerate(w)]
    hoop = lambda R, z, h: turned('metal', [(R, z), (R + 0.0022, z + 0.0006), (R + 0.0022, z + h - 0.0006), (R, z + h), (R - 0.001, z + h / 2), (R, z)], 72, 6); foot = turned('wood', [(0, 0.004), (0.050, 0.004), (0.054, 0), (0.084, 0), (0.088, 0.004), (0.088, 0.016), (0.084, 0.021), (0.066, 0.021), (0.062, 0.018), (0, 0.018)], 64, 26, shade=0.42); head = turned('wood', [(0.060, 0.196), (0.084, 0.194), (0.088, 0.198), (0.088, 0.208), (0.085, 0.212), (0.060, 0.212), (0.060, 0.196)], 64, 14, shade=0.42)
    holes = [(i * 30 + 8, 0.34, 0.0060) for i in range(12)] + [(i * 45 + 20, 0.62, 0.0046) for i in range(8)]; roof = turned('metal', [(0.099, 0.206), (0.098, 0.2095), (0.072, 0.226), (0.046, 0.2425), (0.024, 0.252)], 150, 42, holes=holes, shade=0.42); neck = turned('metal', [(0.024, 0.250), (0.0235, 0.268), (0.031, 0.2685), (0.029, 0.272), (0.012, 0.281), (0, 0.283)], 72, 30, holes=[(i * 60, 0.22, 0.0045) for i in range(6)], shade=0.42)
    a = np.linspace(-0.22, 1.22, 40) * np.pi; loop_ = np.stack([0.021 * np.cos(a), 0 * a, 0.021 * np.sin(a) + 0.020], 1); eye = rod('metal', [(0, -0.007, 0.279), (0, -0.0065, 0.288), (0, 0, 0.292), (0, 0.0065, 0.288), (0, 0.007, 0.279)], 0.0022, 8, fine=0.002, shade=0.5); a = np.linspace(0, 2 * np.pi, 49); link = rod('metal', np.stack([0.020 * np.cos(a), 0 * a, 0.020 * np.sin(a)], 1), 0.0024, 10, close=False, fine=0.0028, shade=0.6); link = put([link], turn(X, -ring), v(0, 0, 0.290) + turn(X, -ring) @ v(0, 0, 0.017))[0]
    iron = joined('metal', [{**f, 'shade': f.get('shade', 0.42)} for f in ups + [hoop(0.088, 0.006, 0.007), hoop(0.088, 0.199, 0.007)]], name='bars'); u = np.linspace(0, 1, 16)
    wax = turned('lime', [(0, 0.021), (0.026, 0.021), (0.029, 0.025), (0.027, 0.026), (0.013, 0.023), (0.0125, 0.040), (0.0118, 0.066), (0.0125, 0.070), (0.0112, 0.0735), (0.006, 0.0710), (0, 0.0705)], 28, 34, name='candle', casts=False); wax['p'] = wax['p'] * (1 + 0.05 * np.sin(np.arctan2(wax['p'][:, 1], wax['p'][:, 0]) * 3 + wax['p'][:, 2] * 90)[:, None] * [1, 1, 0]); out = [foot, head, roof, neck, eye, link, iron, wax, rod('dark', [(0, 0, 0.069), (0.0005, 0, 0.076), (0.002, 0, 0.081)], 0.0009, 6, name='wick', casts=False)]
    if burning: out.append(flame(0.050, (0.0005, 0, 0.077), t, seed))
    for i in horn: a = np.linspace(w[i - 1] + 0.05, w[i] - 0.05, 9) if i else np.linspace(w[-1] - 2 * np.pi + 0.05, w[0] - 0.05, 9); A, H = np.meshgrid(a, np.linspace(0.022, 0.194, 14)); k = 0.0715 + 0.0012 * np.sin(A * 9 + H * 60); out.append(grid('horn', np.stack([k * np.cos(A), k * np.sin(A), H], -1), Z, casts=False, name=f'horn {i}', long=60))
    return [{**f, 'name': f.get('name', f'lantern {i}'), **more} for i, f in enumerate(out)]


def hearth_fire(wide=0.42, high=0.15, t=0.0, seed=3, **more):
    """Low flames over charred logs and glowing wood, on a floor. `high`: the highest flame. The lamp of the shot goes to about (0, 0, high * 0.6)."""
    r = np.random.default_rng(seed); k = wide / 0.42; logs = []
    for i, (x, y, z, a, tip, L, d) in enumerate([(-0.02, 0.05, 0.035, 12, 2, 0.40, 0.060), (0.01, -0.06, 0.030, -14, -3, 0.38, 0.052), (0.02, 0.00, 0.074, 62, 6, 0.33, 0.045), (-0.09, 0.01, 0.070, -48, 12, 0.30, 0.036), (0.11, 0.02, 0.066, 28, -13, 0.26, 0.034)]): q = turn(Z, a) @ turn(Y, tip) @ v(L / 2 * k, 0, 0); c = v(x, y, z) * k; f = board(c - q, c + q, d * k, d * 0.86 * k, seed + i, face=Z, step=0.016, fine=4, side=3, worn=0.0035, corner=d * 0.24 * k); mid = np.linalg.norm(f['p'][:, :2], axis=1); f['shade'] = 0.10 + 0.32 * smooth(0.12 * k, 0.20 * k, mid); logs.append(f)
    ash = ground('mud', -0.62 * wide, 0.62 * wide, -0.55 * wide, 0.55 * wide, 0.012, 0.004, 0.08, seed, lambda x, y: 0.030 * k * np.exp(-((x / wide) ** 2 + (y / wide) ** 2) * 9) - 0.012, shade=0.55); q = ash['p'][:, :2] / wide; ash['t'] = ash['t'][(np.hypot(*q.T) + 0.03 * np.sin(np.arctan2(q[:, 1], q[:, 0]) * 7))[ash['t']].max(1) < 0.54]
    wood = joined('wood', logs, name='logs'); p, n = wood['p'], normals(wood['p'], wood['t']); hot = np.nonzero((np.hypot(p[:, 0], p[:, 1]) < 0.125 * k) & (n[:, 2] > -0.4))[0]; glow = [sliver('flame', p[i] + n[i] * 0.0015, wood['run'][i], n[i], r.uniform(0.012, 0.045) * k, r.uniform(0.002, 0.0045) * k) for i in r.choice(hot, 34)]
    for i in range(12): a, d = r.uniform(0, 6.3), r.uniform(0.02, 0.10) * k; glow.append(ball('flame', (d * np.cos(a), d * np.sin(a), 0.022 * k), (r.uniform(0.006, 0.012) * k, r.uniform(0.006, 0.012) * k, 0.006 * k), 5))
    tongues = []
    for i in range(17): x = (i / 16 - 0.5) * 0.25 + r.normal(0, 0.008); h = (0.22 + 0.80 * np.exp(-(x / 0.075) ** 2)) * (r.uniform(0.75, 1.05) if i % 2 else r.uniform(0.35, 0.6)); tongues.append(flame(high * h, v(x, r.uniform(-0.03, 0.03), 0.040 + 0.012 * (i % 3)) * k, t * 0.8, seed * 10 + i, lean=-x * 2.2 + r.normal(0, 0.14), fat=0.17 + 0.09 * (1 - h), sway=0.11, foot=0.95, name=f'tongue {i}'))
    return [{**f, **more} for f in [wood, {**ash, 'name': 'ash'}, joined('flame', glow, name='glow')] + tongues]


# ---- Table and kitchen ----------------------------------------------------------------------------------------
def _legs(at, high, thick, seed, splay=0.13):
    """Legs that stand apart below, let through the seat from under it."""
    return [board((x * (1 + splay / max(np.hypot(x, y), 0.05) * 0.5), y * (1 + splay / max(np.hypot(x, y), 0.05) * 0.5), 0), (x, y, high + 0.004), thick, thick * 0.92, seed + i, face=(-y, x, 0.01), step=0.04, fine=2, side=2, worn=0.0018, corner=thick * 0.27, taper=(0.86, 1.0)) for i, (x, y) in enumerate(at)]


def table_edge(long=1.7, deep=0.78, boards=3, marks=46, thick=0.058, seed=1, **more):
    """The top of a worn, heavy table from near. Its upper side is z = 0 and its near edge y = 0, it goes back to y = deep; what stands on it is put down at z = 0."""
    r = np.random.default_rng(seed); w = np.array([1.0, 0.86, 1.1, 0.95, 1.05][:boards]); w = w / w.sum() * deep; y = np.concatenate([[0], np.cumsum(w)]); out = []
    for i in range(boards):
        f = board((-long / 2 + r.uniform(-0.015, 0.015), y[i] + w[i] / 2, -thick / 2), (long / 2 + r.uniform(-0.015, 0.015), y[i] + w[i] / 2, -thick / 2 + r.uniform(-0.002, 0.002)), w[i] - 0.006, thick, seed * 7 + i, face=Z, step=0.016, fine=14, side=3, worn=0.0022, corner=0.007, knots=2, name=f'board {i}', **more); p = f['p']
        if i == 0:
            for x in r.uniform(-long / 2, long / 2, 22): q = v(x, y[0], 0.0); d = np.linalg.norm((p - q) / [r.uniform(0.012, 0.05), 0.014, 0.014], axis=1); k = (1 - d).clip(0) * r.uniform(0.004, 0.010); p += k[:, None] * v(0, 0.75, -0.75)  # the edge has been knocked and cut for fifty years
        out.append(f)
    P = np.concatenate([f['p'] for f in out]); P = P[P[:, 2] > -0.012]; tree = cKDTree(P[:, :2]); cuts = []; mid = r.uniform(-0.3, 0.3, 3)
    lie, side = [], lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    for i in range(marks):                                  # old cuts, all in much the same direction; none crosses another
        a = r.normal(0.35, 0.22); x, z = (mid[i % 3] + r.normal(0, 0.10), r.uniform(0.03, 0.30)) if i % 4 else (r.uniform(-0.45, 0.45) * long, r.uniform(0.02, 0.95) * deep); l, w = r.uniform(0.02, 0.11), r.uniform(0.0010, 0.0024); d = 0.6 * l * np.array([np.cos(a), np.sin(a)]); p, q = np.array([x, z]) - d, np.array([x, z]) + d
        if any(side(p, q, m) * side(p, q, n) < 0 and side(m, n, p) * side(m, n, q) < 0 for m, n in lie): continue
        lie.append((p, q)); cuts.append(sliver('dark', (x, z, P[tree.query([x, z], 4)[1], 2].max() + 0.0006), (np.cos(a), np.sin(a), 0), Z, l, w, shade=0.0))
    return out + [joined('dark', cuts, name='marks', casts=False, edge=False)]


def table(long=1.7, deep=0.78, high=0.74, **more):
    """The whole table on its feet: x along it, its middle at 0, 0."""
    x, y = long / 2 - 0.16, deep / 2 - 0.09; legs = [board((a * (x + 0.03), b * (y + 0.03), 0), (a * x, b * y, high - 0.05), 0.085, 0.080, 30 + i, step=0.05, fine=2, side=2, worn=0.0025, corner=0.012) for i, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1)))]; rails = [board((-x, b * y, high - 0.115), (x, b * y, high - 0.115), 0.095, 0.032, 40 + b, step=0.06, worn=0.002) for b in (-1, 1)] + [board((a * x, -y, high - 0.115), (a * x, y, high - 0.115), 0.095, 0.032, 44 + a, face=X, step=0.06, worn=0.002) for a in (-1, 1)] + [board((a * (x + 0.022), -y, 0.16), (a * (x + 0.022), y, 0.16), 0.06, 0.04, 48 + a, face=X, step=0.06, worn=0.002) for a in (-1, 1)]
    return put(table_edge(long, deep, **more), at=(0, -deep / 2, high)) + [joined('wood', legs + rails, name='legs')]


def bowl(full=0.0, seed=9, size=1.0, **more):
    """The wooden bowl with a foot, 20 cm wide. `full`: how far it is filled, 0 to 1."""
    f = turned('wood', room.BOWL, 72, 46, name='bowl', **more); r = np.random.default_rng(seed); a = np.arctan2(f['p'][:, 1], f['p'][:, 0]); f['p'] = f['p'] * (1 + 0.006 * np.sin(2 * a + r.uniform(0, 6))[:, None] * [1, 1, 0]); out = [f]
    if full: z = 0.022 + 0.050 * full; k = np.interp(z, [0.014, 0.022, 0.046, 0.077], [0.02, 0.056, 0.083, 0.0935]); out.append(turned('mud', [(0, z - 0.001), (k * 0.6, z), (k, z + 0.001)], 48, 10, name='stew', shade=0.5))
    return put(out, size=size)


def ladle(seed=4, **more):
    """A wooden ladle, cut out of one piece, 32 cm long: the bowl of it stands on z = 0, the handle leans to -x and up to z = 0.29, a hand holds it at (-0.10, 0, 0.23)."""
    cup = turned('wood', [(0, 0), (0.018, 0.001), (0.034, 0.010), (0.0415, 0.026), (0.0425, 0.034), (0.039, 0.035), (0.036, 0.028), (0.028, 0.013), (0.012, 0.0065), (0, 0.006)], 48, 36, name='cup', **more); cup['p'][:, 0] *= 1.12
    way = [(-0.036, 0, 0.022), (-0.050, 0, 0.042), (-0.064, 0.001, 0.090), (-0.082, 0.002, 0.160), (-0.106, 0.001, 0.240), (-0.120, 0, 0.274), (-0.141, 0, 0.292), (-0.166, 0, 0.289)]; return [cup, board(0, 0, 0.016, 0.0115, seed, face=X, step=0.008, fine=3, side=2, worn=0.0007, corner=0.0036, path=way, swell=lambda u: 1.0 + 0.5 * np.exp(-(u / 0.10) ** 2) - 0.12 * np.sin(u * 6) + 0.10 * (u > 0.9), name='handle', **more)]


def pot(bail=25.0, full=0.8, **more):
    """The iron pot: round belly, three feet, 30 cm wide and 29 cm high to the rim. `bail`: how far its handle is turned up, 0 lies on the rim towards us, 90 stands upright (then hang it by (0, 0, 0.43))."""
    o = [(0, 0.070), (0.050, 0.072), (0.100, 0.090), (0.138, 0.128), (0.149, 0.165), (0.143, 0.205), (0.122, 0.240), (0.112, 0.258), (0.114, 0.272), (0.130, 0.288), (0.132, 0.292), (0.127, 0.294), (0.106, 0.272), (0.104, 0.256), (0.114, 0.238), (0.134, 0.205), (0.139, 0.165), (0.128, 0.130), (0.092, 0.099), (0.045, 0.083), (0, 0.081)]; out = [turned('metal', o, 88, 64, name='pot', shade=0.30)]; ring = [turned('metal', [(k - 0.002, z - 0.003), (k + 0.0025, z), (k - 0.002, z + 0.003)], 88, 6) for k, z in ((0.1495, 0.160), (0.1345, 0.224))]
    feet = [board((0, 0, 0), (0, 0, 0), 0.030, 0.024, 3 + i, face=(np.cos(a), np.sin(a), 0), step=0.016, fine=3, side=2, worn=0.0012, corner=0.008, kind='metal', path=[np.array([np.cos(a), np.sin(a), 1]) * q for q in ((0.134, 0.134, 0.0), (0.122, 0.122, 0.030), (0.104, 0.104, 0.075), (0.094, 0.094, 0.105))], swell=lambda u: 0.8 + 0.6 * u) for i, a in enumerate(np.radians([90 + 25, 210 + 25, 330 + 25]))]
    ears = [rod('metal', [(s * 0.116, 0, 0.250), (s * 0.146, 0, 0.252), (s * 0.162, 0, 0.278), (s * 0.148, 0, 0.300), (s * 0.126, 0, 0.290)], 0.0062, 10, fine=0.006) for s in (-1, 1)]; a = np.linspace(0, np.pi, 25); arc = np.stack([0.154 * np.cos(a), 0 * a, 0.150 * np.sin(a)], 1); arc = np.concatenate([[(0.150, 0, 0.020), (0.166, 0, 0.004), (0.164, 0, -0.008)], arc[1:-1], [(-0.164, 0, -0.008), (-0.166, 0, 0.004), (-0.150, 0, 0.020)]]); arc = arc @ turn(X, 90 - bail).T + v(0, 0, 0.284); out.append(joined('metal', ring + feet + ears + [rod('metal', arc, 0.0052, 10, fine=0.008)], name='iron')); out[-1]['shade'] = out[-1]['shade'] * 0.42
    if full: z = 0.12 + 0.12 * full; out.append(turned('mud', [(0, z - 0.002), (0.06, z), (np.interp(z, [0.13, 0.165, 0.205, 0.238, 0.256], [0.128, 0.139, 0.134, 0.114, 0.104]), z + 0.002)], 60, 14, name='stew', shade=0.5))
    return [{**f, **more} for f in out]


def stool(high=0.42, seed=3, **more):
    """A three-legged stool with a thick round seat, worn hollow."""
    k = 0.155; seat = turned('wood', [(0, high - 0.050), (k - 0.008, high - 0.048), (k, high - 0.040), (k + 0.001, high - 0.009), (k - 0.007, high - 0.001), (k * 0.75, high - 0.002), (k * 0.4, high - 0.007), (0, high - 0.009)], 60, 34, run=X, name='seat'); p = seat['p']; a = np.arctan2(p[:, 1], p[:, 0]); p *= 1 + (0.02 * np.sin(2 * a + 1) + 0.012 * np.sin(5 * a) + 0.008 * np.sin(11 * a))[:, None] * [1, 1, 0]
    return [{**f, **more} for f in [seat, joined('wood', _legs([(0.085 * np.cos(q), 0.085 * np.sin(q)) for q in np.radians([75, 195, 315])], high - 0.006, 0.040, seed), name='legs')]]


def bench(long=1.25, high=0.44, seed=5, **more):
    """A thick board on four legs that stand apart."""
    x = long / 2 - 0.15; top = board((-long / 2, 0, high - 0.026), (long / 2, 0.006, high - 0.026), 0.25, 0.052, seed, face=Z, step=0.022, fine=9, side=2, worn=0.0025, corner=0.008, knots=2, name='seat')
    return [{**f, **more} for f in [top, joined('wood', _legs([(a * x, b * 0.075) for a in (-1, 1) for b in (-1, 1)], high - 0.004, 0.044, seed), name='legs')]]


def egg(at=(0, 0, 0), way=0.0, long=0.055, tip=0.0, **more):
    """One hen's egg lying on z = 0, its pointed end towards `way`."""
    u = np.linspace(0, np.pi, 22); a = np.linspace(0, 2 * np.pi, 37); x = np.cos(u) * long / 2; R = np.sin(u) * long * 0.375 * (1 - 0.20 * np.cos(u)); P = np.stack([np.repeat(x[:, None], 37, 1), np.outer(R, np.cos(a)), np.outer(R, np.sin(a))], -1); run = np.stack([0 * a, -np.sin(a), np.cos(a)], -1)[None]; R_ = turn(Z, way) @ turn(Y, tip); f = put([grid('lime', P, run, **{'long': 26, 'stray': 0.05, 'shade': 0.95, **more})], R_)[0]; f['p'] += np.asarray(at, float) - v(0, 0, f['p'][:, 2].min()); return f


def eggs(count=6, seed=2, **more):
    """Eggs lying together, up to nine."""
    r = np.random.default_rng(seed); places = [(0, 0, 0), (0.046, 0.012, 0), (0.018, 0.045, 0), (-0.034, 0.034, 0), (-0.043, -0.014, 0), (0.026, -0.042, 0), (0.090, -0.012, 0), (0.068, 0.054, 0), (0.006, 0.090, 0)]; return [egg(v(*q) + v(*r.normal(0, 0.0015, 2), 0), r.uniform(0, 360), r.uniform(0.052, 0.057), r.uniform(-6, 6), name=f'egg {i}', **more) for i, q in enumerate(places[:count])]


def sack(high=0.27, wide=0.21, seed=1, **more):
    """A small sack of grain, sewn flat, so its two lower corners stick out. The grain has sunk down in it, the cloth sags over it and runs together in folds at the neck, tied with string; what stands above the string falls over like a wilted flower. z = 0 to `high`, the neck at 0.8 of it, wide along x."""
    r = np.random.default_rng(seed); n, m = 96, 138; h = np.linspace(0, 1, n); a = np.linspace(0, 2 * np.pi, m + 1); H, A = np.meshgrid(h, a, indexing='ij'); neck = 0.80; prof = lambda *q: PchipInterpolator([0, 0.03, 0.09, 0.20, 0.36, 0.52, 0.64, 0.73, neck, 0.85, 0.93, 1.0], np.array(q) * wide / 2)(h)[:, None]
    RX, RY = prof(0.84, 0.96, 1.02, 1.02, 0.98, 0.90, 0.72, 0.46, 0.25, 0.27, 0.28, 0.28), prof(0.52, 0.62, 0.70, 0.76, 0.75, 0.68, 0.55, 0.36, 0.23, 0.25, 0.26, 0.26); f = np.zeros_like(H)
    for q, w in ((9, 0.6), (15, 0.35), (6, 0.45)): b = A * q + r.uniform(0, 6.3) + 1.3 * np.sin(A * 2 + r.uniform(0, 6.3)) + 0.7 * np.sin(H * 7 + q); f += w * (1 - np.abs(np.sin(b / 2)) ** 0.8 * 2)
    near = np.where(H < neck, smooth(0.25, neck - 0.03, H) ** 1.5, 1.0); k = 1 - 0.27 * f * near * (1 - 0.45 * np.exp(-((H - neck) / 0.02) ** 2)); soft = np.sin(2 * A + 0.6) * 0.03 + 0.025 * np.sin(3 * A + 2 + 4 * H) + 0.02 * np.sin(5 * A + 9 * H); k = k + soft * smooth(0, 0.1, H) * smooth(neck, 0.5, H)
    for c, q, w, l in ((0.17, -1.9, 0.9, 0.05), (0.30, -0.7, 0.8, -0.07), (0.38, -2.5, 0.7, 0.06), (0.24, 1.6, 1.0, 0.04), (0.45, -1.3, 0.6, 0.05)): d = (A - q + np.pi) % (2 * np.pi) - np.pi; k = k - 0.055 * np.exp(-((H - c - l * d + 0.05 * d * d) / 0.022) ** 2 - (d / w) ** 2)  # where it has sagged, slack folds that do not go all the way round
    ear = np.exp(-((H - 0.035) / 0.055) ** 2); k = k + 0.22 * ear * np.abs(np.cos(A)) ** 14; x = high * (0.16 * smooth(0.45, 1.0, H) ** 1.2 + 0.03 * np.sin(H * 5)); z = high * (H - 0.07 * smooth(0.35, 0.7, H) * smooth(0.98, 0.7, H) * (1 + np.cos(A - 0.4)) + 0.05 * ear * np.abs(np.cos(A)) ** 14); u = ((H - neck) / (1 - neck)).clip(0); bow = np.radians(5 + 108 * u ** 1.3 * (0.80 + 0.28 * np.cos(A + 1.1) + 0.10 * np.sin(3 * A))); step = np.diff(u, axis=0, prepend=0) * 0.052 * (1 + 0.12 * np.sin(2 * A + 1) + 0.05 * np.sin(5 * A)); out_, up = np.cumsum(np.sin(bow) * step, 0) * (1 - 0.30 * f), np.cumsum(np.cos(bow) * step, 0) + 0.006 * u * f; z = np.where(H < neck, z, z[np.argmin(np.abs(h - neck))] + up); P = np.stack([(RX * k + out_) * np.cos(A) + x, (RY * k + out_) * np.sin(A), z], -1); out = [grid('cloth', P, unit(np.gradient(P, axis=0)), **{'name': 'sack', 'shade': 0.62, **more})]
    lid = np.stack([P[0] * k + P[0].mean(0) * (1 - k) for k in (0, 0.5, 1)]); out.append(grid('cloth', lid, X, name='foot')); i = int(np.argmin(np.abs(h - neck))); c = P[i, :-1].mean(0); rr = np.linalg.norm(P[i, :-1] - c, axis=1).max() + 0.0012; tie = cord(wound(c, (0.25, 0, 1), rr, 2.6, 0.0036, 0.9, ry=rr * 0.95), 0.0018, fine=0.0030, around=10, name='string'); kn = c + v(0.25 * rr, -rr - 0.001, 0); return out + [tie, ball('straw', kn, 0.0042, name='knot'), cord([kn, kn + v(0.008, -0.006, -0.006), kn + v(0.016, -0.010, -0.024), kn + v(0.013, -0.013, -0.045)], 0.0015, name='end 1'), cord([kn, kn + v(-0.007, -0.005, -0.004), kn + v(-0.011, -0.010, -0.018), kn + v(-0.018, -0.012, -0.030)], 0.0015, name='end 2')]


def string(path=((-0.12, 0.02, 0.002), (-0.05, -0.02, 0.002), (0.0, 0.015, 0.002), (0.02, 0.05, 0.002), (-0.01, 0.06, 0.004), (-0.015, 0.02, 0.0045), (0.05, -0.015, 0.002), (0.13, 0.01, 0.002)), r=0.0016, **more):
    """A piece of string along a path; without one it lies on z = 0 in a loose loop."""
    return [cord(path, r, name='string', **more)]


# ---- The carriage of the lords --------------------------------------------------------------------------------
DOOR = dict(hinge=v(-0.36, -0.60, 0.0), wide=0.72, low=0.65, high=1.79)  # the door of the carriage


@lru_cache(2)
def _dragon(step=0.006):
    """The dragon as heights over a flat field 0.66 wide and 1.0 high: x, z, height, the way of the knife. It is laid on part by part, and each part has a trench cut round it, as in a carved door."""
    x, z = np.meshgrid(np.arange(-0.34, 0.341, step), np.arange(-0.52, 0.521, step), indexing='ij'); q = np.stack([x, z], -1).reshape(-1, 2); H = np.zeros(x.shape); way = np.zeros((*x.shape, 2)); out = np.full(x.shape, 1.0)
    def lay(d, h, run, trench=0.009): nonlocal H, out; out = np.minimum(out, d); H = np.where(d < 0, h, H * smooth(0, trench, d)); way[d < 0] = run[d < 0]
    def line(P, n=14): P = np.asarray(P, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P[:, :2], axis=0), axis=1))]); u = np.linspace(0, s[-1], n * len(P)); return CubicSpline(s, P[:, :2])(u), PchipInterpolator(s, P[:, 2])(u), u
    def limb(P, top, scales=0.0, low=None, trench=0.009):
        c, r, u = line(P); t = unit(np.gradient(c, axis=0)); d, i = cKDTree(c).query(q); off = q - c[i]; side = (off[:, 0] * t[i, 1] - off[:, 1] * t[i, 0]) / r[i]; e = (d / r[i]).clip(0, 1); h = np.interp(u[i], [0, u[-1]], [top, low or top]) * (1 - e ** 2.3) ** 0.5
        if scales: s = u[i]; row = np.floor(side * 2.6); mark = np.abs(np.sin(np.pi * (s / 0.030 + 0.5 * (row % 2)) + 0.9 * (side * 2.6 - row))); h -= scales * np.where(side > 0.12, (1 - mark) ** 2 * 1.3, 0) * (1 - e ** 4) + scales * 1.2 * np.exp(-((side - 0.12) / 0.09) ** 2) + scales * np.where(side < 0.05, (0.5 + 0.5 * np.cos(2 * np.pi * s / 0.022)) ** 2, 0) * (1 - e ** 4)
        lay((d - r[i]).reshape(x.shape), h.reshape(x.shape).clip(0.0015), t[i].reshape(*x.shape, 2), trench)
    def plate_(P, h, run, trench=0.006): P = np.asarray(P, float); d = np.where(points_in_poly(q, P), -1, 1) * cKDTree(np.concatenate([np.linspace(a, b, 24, endpoint=False) for a, b in zip(P, np.roll(P, -1, 0))])).query(q)[0]; lay(d.reshape(x.shape), np.broadcast_to(h, x.shape) * smooth(0, -0.004, d).reshape(x.shape) + 0.001, np.broadcast_to(unit(np.array(run, float)), (*x.shape, 2)), trench)
    # tail, wing, trunk, legs, head
    limb([(-0.02, -0.21, 0.066), (-0.10, -0.245, 0.052), (-0.20, -0.265, 0.043), (-0.275, -0.335, 0.037), (-0.262, -0.425, 0.033), (-0.16, -0.468, 0.030), (0.00, -0.466, 0.027), (0.15, -0.452, 0.024), (0.258, -0.400, 0.020), (0.292, -0.300, 0.016), (0.262, -0.215, 0.012)], 0.020, 0.0034, 0.013); c = v(0.262, -0.215); d = unit(v(-0.30, 1)); b = v(d[1], -d[0]); plate_([c - d * 0.004, c + b * 0.030 + d * 0.018, c + b * 0.022 + d * 0.036, c + b * 0.012 + d * 0.040, c + d * 0.088, c - b * 0.012 + d * 0.040, c - b * 0.022 + d * 0.036, c - b * 0.030 + d * 0.018], 0.014, d)
    root, wrist = v(-0.015, 0.06), v(-0.140, 0.225); ends = [v(-0.272, 0.445), v(-0.312, 0.285), v(-0.312, 0.140), v(-0.275, 0.010), v(-0.195, -0.085), v(-0.075, -0.115)]; rim = []
    for a, b in zip(ends, ends[1:]): m = (a + b) / 2 + (wrist - (a + b) / 2) * 0.20; rim += [(1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b for t in np.linspace(0, 1, 9)[:-1]]
    skin = np.array([wrist] + rim + [ends[-1], root]); plate_(skin, 0.0065, (0, 1), 0.010); fan = unit(q - wrist).reshape(*x.shape, 2); wing = points_in_poly(q, skin).reshape(x.shape); way[wing] = fan[wing]
    for e in ends[1:]: limb([(*wrist, 0.0095), (*(wrist * 0.45 + e * 0.55 + v(0.012, 0.010)), 0.0085), (*e, 0.0045)], 0.0135, trench=0.005)
    limb([(*root, 0.030), (-0.075, 0.120, 0.024), (*wrist, 0.018), (-0.205, 0.335, 0.014), (*ends[0], 0.005)], 0.020, 0.0012, 0.013)
    limb([(0.050, 0.392, 0.040), (-0.012, 0.392, 0.041), (-0.062, 0.345, 0.043), (-0.072, 0.270, 0.046), (-0.040, 0.190, 0.053), (0.020, 0.115, 0.066), (0.062, 0.030, 0.078), (0.060, -0.065, 0.080), (0.015, -0.150, 0.076), (-0.05, -0.215, 0.062)], 0.024, 0.0042)
    def foot(at, toes, top):
        for a, L, bend in toes: a = np.radians(a); d = v(np.cos(a), np.sin(a)); b = v(-d[1], d[0]) * bend; at_ = np.array(at); limb([(*at_, 0.0125), (*(at_ + d * L * 0.40 + b * 0.012), 0.0115), (*(at_ + d * L * 0.70 + b * 0.008), 0.0100), (*(at_ + d * L - b * 0.016), 0.0020)], top, trench=0.005)
    limb([(0.030, -0.150, 0.052), (0.080, -0.205, 0.043), (0.112, -0.250, 0.028), (0.085, -0.300, 0.018), (0.055, -0.345, 0.0155), (0.050, -0.375, 0.015)], 0.026, 0.0026, 0.018); foot((0.052, -0.385), ((-14, 0.105, 1), (-38, 0.085, 1), (18, 0.095, 1), (188, 0.070, -1)), 0.019)
    limb([(0.075, -0.020, 0.052), (0.135, -0.060, 0.043), (0.190, -0.090, 0.028), (0.212, -0.035, 0.018), (0.220, 0.030, 0.0155), (0.226, 0.055, 0.015)], 0.026, 0.0026, 0.018); foot((0.226, 0.062), ((28, 0.095, 1), (62, 0.100, 1), (98, 0.095, 1), (-30, 0.060, 1)), 0.019)
    for P in ([(0.020, 0.420, 0.017), (-0.030, 0.455, 0.013), (-0.085, 0.462, 0.003)], [(0.045, 0.432, 0.016), (0.015, 0.478, 0.012), (-0.030, 0.505, 0.003)]): limb(P, 0.018, trench=0.006)
    limb([(0.085, 0.352, 0.0075), (0.150, 0.352, 0.0075), (0.205, 0.368, 0.0065), (0.262, 0.358, 0.0050)], 0.012, trench=0.004); plate_([(0.256, 0.350), (0.272, 0.374), (0.306, 0.352), (0.270, 0.336)], 0.011, (1, 0), 0.004)
    limb([(0.040, 0.352, 0.036), (0.090, 0.318, 0.027), (0.150, 0.288, 0.019), (0.205, 0.276, 0.015), (0.238, 0.292, 0.009)], 0.022, trench=0.006); limb([(0.040, 0.385, 0.052), (0.095, 0.400, 0.043), (0.155, 0.414, 0.029), (0.215, 0.428, 0.022), (0.262, 0.450, 0.018), (0.268, 0.478, 0.008)], 0.026, low=0.021, trench=0.006)
    for a, b, w in ((0.118, 0.366, -1), (0.152, 0.386, -1), (0.186, 0.400, -1), (0.222, 0.408, -1), (0.118, 0.324, 1), (0.150, 0.308, 1), (0.182, 0.297, 1), (0.212, 0.291, 1)): plate_([(a - 0.011, b), (a + 0.011, b + 0.003), (a + 0.004, b + w * 0.034)], 0.015, (0, 1), 0.003)
    c, d = np.cos(np.radians(-14)), np.sin(np.radians(-14)); a, b = (x - 0.094) * c + (z - 0.402) * d, (z - 0.402) * c - (x - 0.094) * d; e = np.hypot(a / 0.027, b / 0.015); lay((e - 1) * 0.015, 0.030 - 0.020 * smooth(1.0, 0.6, np.hypot(a - 0.003, b) / 0.010), np.broadcast_to([1.0, 0], way.shape), 0.008); limb([(0.040, 0.438, 0.009), (0.078, 0.436, 0.010), (0.118, 0.418, 0.008), (0.140, 0.408, 0.003)], 0.032, trench=0.003); H = H - 0.012 * smooth(0.010, 0.005, np.hypot(x - 0.246, z - 0.448)) * (H > 0.004)
    return x, z, np.where(out < 0, gaussian_filter(H.clip(0), 0.55), -1.2 * out).clip(-0.014), way  # beside the dragon the field falls away behind the board, so its outline is clean


def dragon(size=1.0, deep=1.0, **more):
    """The carved dragon alone, lying on a board at y = 0 and standing out towards -y, 0.63 wide and 0.99 high, its middle at 0, 0, 0."""
    x, z, H, way = _dragon(); low = smooth(0.0008, 0.0042, gaussian_filter(H.clip(0), 2.6) - H) * (H > 0.0005); f = grid('wood', np.stack([x, -H * deep, z], -1), np.stack([way[..., 0], 0 * x, way[..., 1]], -1), **{'shade': (0.68 * (1 - 0.92 * low)).reshape(-1), 'long': 42, 'name': 'dragon', 'edge': False, **more}); on = H.reshape(-1) > 0; f['t'] = f['t'][on[f['t']].any(1)]; used = np.unique(f['t']); new = np.zeros(len(on), int); new[used] = np.arange(len(used)); f = {**f, 'p': f['p'][used] * size, 'shade': np.broadcast_to(f['shade'], len(on))[used], 'run': unit(f['run'][used]), 't': new[f['t']]}; bare = np.linalg.norm(f['run'], axis=1) < 0.5; f['run'][bare] = X; return [f]


def carriage_wheel(angle=0.0, radius=0.56, spokes=12, wide=0.062, seed=1, **more):
    """One high wheel with its foot at z = 0 and its axle along y through (0, 0, radius), turned by `angle` (forwards, towards +x)."""
    r = np.random.default_rng(seed); wood, iron = [], []; a = np.linspace(0, 2 * np.pi, 73); face = lambda k, y: np.stack([k * np.cos(a), np.full_like(a, y), k * np.sin(a)], -1); way = np.stack([-np.sin(a), 0 * a, np.cos(a)], -1)[None]
    def ring(kind, lo, hi, w, c, **m): return grid(kind, np.stack([face(k, y) for k, y in ((lo + c, -w), (hi - c, -w), (hi, -w + c), (hi, w - c), (hi - c, w), (lo + c, w), (lo, w - c), (lo, -w + c), (lo + c, -w))]), way, **m)
    wood.append(ring('wood', radius - 0.092, radius - 0.010, wide / 2, 0.006, shade=0.30)); iron.append(ring('metal', radius - 0.012, radius, wide / 2 + 0.003, 0.003, shade=0.40))
    for i in range(spokes): q = 2 * np.pi * i / spokes + 0.05; d = v(np.cos(q), 0, np.sin(q)); wood.append(board(d * 0.07, d * (radius - 0.085), 0.050, 0.036, seed + i, face=Y, step=0.12, fine=1, worn=0.0012, corner=0.009, taper=(1.05, 0.82), shade=0.32)); iron.append(ball('metal', d * (radius + 0.001) + v(0, (i % 2 - 0.5) * 0.02, 0), 0.010, 3, shade=0.45)); iron.append(board(d * (radius - 0.09) - v(0, wide / 2 + 0.001, 0), d * (radius - 0.012) - v(0, wide / 2 + 0.001, 0), 0.007, 0.003, seed, step=0.1, fine=1, worn=0.0, corner=0.0008, kind='metal', shade=0.02)) if i % 2 else None
    hub = turned('wood', [(0, -0.150), (0.036, -0.148), (0.050, -0.138), (0.058, -0.105), (0.082, -0.060), (0.088, 0.0), (0.082, 0.060), (0.062, 0.095), (0.055, 0.115), (0, 0.115)], 22, 16, shade=0.32); bands = [turned('metal', [(k - 0.004, h - 0.012), (k + 0.003, h - 0.010), (k + 0.003, h + 0.010), (k - 0.004, h + 0.012)], 22, 4, shade=0.45) for k, h in ((0.057, -0.125), (0.085, -0.050), (0.085, 0.050))] + [turned('metal', [(0, -0.175), (0.016, -0.173), (0.020, -0.166), (0.020, -0.145)], 12, 4, shade=0.4)]
    lay = turn(X, -90); wood += put([hub], lay); iron += put(bands, lay); return [{**f, **{'edge': False, **more}} for f in put([joined('wood', wood, name='wheel'), joined('metal', iron, name='iron')], turn(Y, angle), (0, 0, radius))]


def carriage_door(seed=1, **more):
    """The door of the carriage alone, shut: its hinge edge at x = 0, its outer face at y = 0, from z = 0 to 1.14."""
    w, h = DOOR['wide'], DOOR['high'] - DOOR['low']; r = np.random.default_rng(seed); e = np.linspace(0.004, w - 0.004, 5); field = [board(((a + b) / 2, 0.028, 0.004), ((a + b) / 2, 0.028, h - 0.004), b - a - 0.003, 0.022, seed + i, step=0.10, fine=2, worn=0.0012, corner=0.003, shade=0.13) for i, (a, b) in enumerate(zip(e, e[1:]))]; k = 0.042
    field += [board((k / 2, 0.006, 0), (k / 2, 0.006, h), k, 0.036, seed + 11, step=0.12, worn=0.0012, corner=0.006, shade=0.22), board((w - k / 2, 0.006, 0), (w - k / 2, 0.006, h), k, 0.036, seed + 12, step=0.12, worn=0.0012, corner=0.006, shade=0.22), board((k, 0.006, k / 2), (w - k, 0.006, k / 2), k, 0.036, seed + 13, step=0.12, worn=0.0012, corner=0.006, shade=0.22), board((k, 0.006, h - k / 2), (w - k, 0.006, h - k / 2), k, 0.036, seed + 14, step=0.12, worn=0.0012, corner=0.006, shade=0.22)]
    a = np.linspace(0, 2 * np.pi, 25); iron = [f for z in (0.16, h - 0.16) for f in [board((-0.05, -0.016, z), (0.085, -0.016, z), 0.040, 0.006, seed, step=0.05, fine=1, worn=0.0006, corner=0.002, kind='metal'), rod('metal', [(0, -0.018, z - 0.035), (0, -0.018, z + 0.035)], 0.011, 10, fine=0.03)] + [ball('metal', (x, -0.020, z), 0.007, 4) for x in (-0.035, 0.03, 0.07)]] + [rod('metal', np.stack([w - 0.022 + 0.030 * np.cos(a), 0 * a - 0.024, 0.58 + 0.034 * np.sin(a)], 1), 0.0048, 8, close=False, fine=0.008), ball('metal', (w - 0.022, -0.016, 0.612), 0.013, 5)]
    for f in iron: f['shade'] = 0.40
    return [{**f, **{'edge': False, **more}} for f in [joined('wood', field, name='door'), joined('metal', iron, name='door iron')] + put(dragon(), at=(w / 2, 0.0165, h / 2 + 0.0), size=1.0)]


def carriage(door=0.0, rolled=0.0, pole=True, seed=1, **more):
    """The closed travelling carriage of the lords, 3.1 m long without its pole, 1.7 wide, 2.3 high; it stands with its middle at 0, 0 and is drawn to +x. No light catches its edges.
    `door`: how far the door towards us (-y) is open, it hangs at DOOR['hinge'] and swings out towards -y and the back; `rolled`: how far the wheels have turned. The step is at (0, -0.78, 0.36), the floor inside at z = 0.65. The two horses go at (2.5, -0.42) and (2.5, 0.42), the pole between them ends at (3.4, 0, 0.90)."""
    B = lambda a, b, w, t, i, face=(0, -1, 0), shade=0.20, step=0.22, fine=2, **k: board(a, b, w, t, seed * 100 + i, face=face, step=step, fine=fine, worn=0.002, corner=min(0.006, t * 0.25), shade=shade, **k); lo, hi, back, s = DOOR['low'], 1.88, 1.42, 0.575; wood = []; r = np.random.default_rng(seed); n = 7; row = np.linspace(lo - 0.01, hi, n + 1)
    for i in range(n):
        z = (row[i] + row[i + 1]) / 2; w = row[i + 1] - row[i] - 0.004; sh = lambda: r.uniform(0.15, 0.23); wood += [B((-back, s, z), (back, s, z), w, 0.024, i, shade=sh())] + [B((a, -s, z), (b, -s, z), w, 0.024, 10 + i + q, shade=sh()) for q, (a, b) in enumerate(((-back, -0.38), (0.38, back)))]
    arch = lambda y: 1.90 + 0.40 * np.sqrt(np.maximum(1 - (y / 0.70) ** 2, 0)); y = np.linspace(-s, s, 9)
    for x in (-back, back): wood += [B((x, (a + b) / 2, lo - 0.01), (x, (a + b) / 2, arch((a + b) / 2) - 0.02), b - a - 0.004, 0.024, 30 + i, face=X, shade=r.uniform(0.15, 0.23)) for i, (a, b) in enumerate(zip(y, y[1:]))]
    for x in (-back, -0.40, 0.40, back): wood += [B((x, q * (s + 0.014), lo - 0.06), (x, q * (s + 0.014), hi + 0.02), 0.070, 0.055, 50, shade=0.24) for q in (-1, 1)]
    for q in (-1, 1): wood += [B((-back - 0.05, q * (s + 0.012), z), (back + 0.05, q * (s + 0.012), z), 0.085, 0.060, 60 + i, shade=0.24) for i, z in enumerate((lo - 0.045, hi + 0.01))] + [B((-1.45, q * 0.34, 0.585), (1.45, q * 0.34, 0.585), 0.10, 0.10, 64, shade=0.16)]
    wood += [B((q * back, -s, z), (q * back, s, z), 0.085, 0.07, 70, face=X, shade=0.24) for q in (-1, 1) for z in (lo - 0.045, hi)] + [B((x, -0.62, 0.56), (x, 0.62, 0.56), 0.12, 0.12, 80, face=X, shade=0.16) for x in (-1.02, 1.02)] + [B((-back, q, lo - 0.012), (back, q, lo - 0.012), 0.28, 0.026, 90, face=Z, shade=0.12) for q in (-0.43, -0.145, 0.145, 0.43)] + [B((q * 1.18, -s, lo + 0.40), (q * 1.18, s, lo + 0.40), 0.40, 0.035, 95, face=Z, shade=0.12) for q in (-1, 1)] + [B((-0.22, -0.78, 0.36), (0.22, -0.78, 0.36), 0.20, 0.035, 97, face=Z, shade=0.34, fine=4)]
    if pole: wood += [board(0, 0, 0.085, 0.085, seed, step=0.12, fine=2, worn=0.003, corner=0.02, shade=0.22, path=[(0.95, 0, 0.56), (1.6, 0, 0.60), (2.5, 0, 0.74), (3.4, 0, 0.90)], taper=(1.1, 0.7)), B((1.62, -0.66, 0.66), (1.62, 0.66, 0.66), 0.07, 0.07, 98, face=X, shade=0.22), B((3.3, -0.48, 0.93), (3.3, 0.48, 0.93), 0.05, 0.05, 99, face=X, shade=0.22)] + [B((1.72, q * 0.42 - 0.27, 0.66), (1.72, q * 0.42 + 0.27, 0.66), 0.05, 0.045, 100, face=X, shade=0.22) for q in (-1, 1)]
    iron = [rod('metal', [(q * 0.17, -0.70, 0.355), (q * 0.17, -0.67, 0.42), (q * 0.17, -0.625, 0.60)], 0.011, 8, fine=0.05) for q in (-1, 1)] + [rod('metal', [(q * 0.17, -0.885, 0.340), (q * 0.17, -0.69, 0.340)], 0.010, 8, fine=0.08) for q in (-1, 1)]; u = np.linspace(-1, 1, 49); over = lambda k: np.stack([np.where(np.abs(u) > 0.86, np.sign(u) * (0.690 + 0.010 * (np.abs(u) - 0.86) / 0.14), 0.70 * np.sin(np.clip(u / 0.86, -1, 1) * np.pi / 2)) * k, np.where(np.abs(u) > 0.86, 1.90 - 0.11 * (np.abs(u) - 0.86) / 0.14, 1.90 + 0.405 * np.cos(np.clip(u / 0.86, -1, 1) * np.pi / 2) * k ** 2)], 1)
    x = np.linspace(-1.52, 1.52, 71); hem = smooth(0.80, 1.0, np.abs(u)); R = []
    for q in x: o = over(1 - 0.022 * np.sin(np.pi * (q + 1.42) / 0.71) ** 2 * (np.abs(q) < 1.42)); o[:, 0] += np.sign(u) * hem * 0.016 * np.sin(q * 17 + 1.5 * np.sin(q * 5) + 2 * np.sign(u)); o[:, 1] += hem * 0.012 * np.sin(q * 11 + 1) + 0.006 * np.sin(q * 9 + u * 7) * (1 - hem); R.append(np.column_stack([np.full(49, q), o]))
    R = np.array(R); roof = grid('dark', R, unit(unit(np.gradient(R, axis=0)) + 0.22 * unit(np.gradient(R, axis=1)) * np.sin((x + 1.42) / 0.71 * 2 * np.pi)[:, None, None] * np.sign(u)[None, :, None]), name='roof', shade=0.17, long=120); lip = [rod('leather', R[i], 0.014, 8, fine=0.05, shade=0.26) for i in (0, -1)] + [rod('leather', R[:, i], 0.010, 8, fine=0.05, shade=0.26) for i in (0, -1)]; straps = [grid('leather', np.stack([np.column_stack([np.full(49, q + d), over(1.0) * [1.012, 1.0] + [0, 0.012]]) for d in (-0.030, -0.026, 0.026, 0.030)]), unit(np.gradient(over(1.0), axis=0)) @ np.array([[0, 1, 0], [0, 0, 1]]), shade=0.30) for q in (-0.71, 0, 0.71)]
    for q in (-1, 1):
        for x_ in (-1.15, -0.66, 0.66, 1.15): iron += [board((x_, q * (s + 0.016), lo), (x_, q * (s + 0.016), hi), 0.045, 0.007, seed, step=0.3, fine=1, worn=0.0005, corner=0.002, kind='metal')] + [ball('metal', (x_, q * (s + 0.021), z), 0.011, 4) for z in np.linspace(lo + 0.08, hi - 0.08, 6)]
    iron += [ball('metal', R[i, j] + v(0, np.sign(j - 9) * 0.004, 0.022), 0.011, 4) for i in range(2, 70, 4) for j in (0, 48)]; iron = [{**f, 'shade': 0.38} for f in iron]; out = [joined('wood', wood, name='box'), joined('metal', iron, name='box iron'), roof, joined('leather', lip + straps, name='roof straps')] + put(carriage_door(seed), turn(Z, -door), DOOR['hinge'] + v(0, 0, lo))
    for i, (x, q) in enumerate(((-1.02, -1), (1.02, -1), (-1.02, 1), (1.02, 1))): out += named(f'wheel {i}', put(carriage_wheel(rolled + 11 * i, seed=i), np.diag([1.0, -q, 1]), (x, q * 0.70, 0)))
    return [{**f, **{'edge': False, **more}} for f in out]


# ---- The door of the poor house, and a spur -------------------------------------------------------------------
def door(open=0.0, bar=None, frame=True, seed=4, **more):
    """The plank door of Tom's house seen from inside: its boards stand at y = 0, 0.80 m wide and 1.75 m high, light comes through between them and under them. We look at the ledges, and the wooden bar is on our side (-y).
    `open`: how far it has swung in towards us; it hangs at x = -0.40. `bar`: None for none, 0 held up over its two brackets, 1 lying in them. `frame`: posts, lintel and sill, which carry the brackets."""
    r = np.random.default_rng(seed); wide = np.array([0.166, 0.139, 0.172, 0.128, 0.150]); gap = np.array([0.012, 0.007, 0.014, 0.009]); wide = wide * (0.80 - gap.sum()) / wide.sum(); x = 0.0; leaf = []
    for i, w in enumerate(wide): low, tip = 0.034 + r.uniform(-0.004, 0.010), r.uniform(-0.004, 0.004); leaf.append(board((x + w / 2 + tip, 0, low), (x + w / 2 - tip, 0, 1.784 + r.uniform(-0.010, 0.004)), w, 0.032, seed + i, step=0.035, fine=7, side=1, worn=0.0022, corner=0.004, bend=0.8, knots=2, shade=r.uniform(0.36, 0.50), name=f'plank {i}')); x += w + (gap[i] if i < 4 else 0)
    ledges = [board((0.015, -0.034, z), (0.785, -0.034, z + q), 0.118, 0.034, seed + 10 + i, step=0.04, fine=5, side=2, worn=0.0022, corner=0.007, knots=1, name=f'ledge {i}') for i, (z, q) in enumerate(((0.36, 0.010), (1.41, -0.008)))]; nails = [ball('metal', (q + r.uniform(-0.01, 0.01), -0.0525, z + k * 0.028 + r.uniform(-0.006, 0.006)), (0.0075, 0.004, 0.0075), 5) for z in (0.365, 1.407) for q in np.cumsum(wide) - wide / 2 + 0.02 for k in (-1, 1)]
    iron = nails + [board((-0.030, -0.055, z), (0.20, -0.055, z), 0.036, 0.007, seed, step=0.05, fine=1, worn=0.0008, corner=0.002, kind='metal') for z in (0.385, 1.385)] + [rod('metal', [(-0.012, -0.056, z - 0.045), (-0.012, -0.056, z + 0.045)], 0.012, 10, fine=0.03) for z in (0.385, 1.385)]; out = put(leaf + ledges + [joined('metal', iron, name='nails')], turn(Z, -open), (-0.40, 0, 0))
    if frame: out += [board((q * 0.470, -0.005, -0.03), (q * 0.478, -0.005, 1.86), 0.125, 0.115, seed + 20 + q, step=0.05, fine=4, side=4, worn=0.0035, corner=0.012, name=f'post {q}') for q in (-1, 1)] + [board((-0.60, -0.008, 1.862), (0.60, -0.008, 1.874), 0.145, 0.120, seed + 23, step=0.05, fine=4, side=4, worn=0.0035, corner=0.012, name='lintel'), board((-0.41, 0.0, 0.004), (0.41, 0.0, 0.004), 0.120, 0.030, seed + 24, face=Z, step=0.05, fine=4, worn=0.003, corner=0.010, name='sill')]
    if frame or bar is not None: out.append(joined('metal', [board(0, 0, 0.038, 0.011, seed, across=X, step=0.012, fine=2, worn=0.0006, corner=0.002, kind='metal', path=[(q * 0.474, -0.058, 0.845), (q * 0.474, -0.062, 0.878), (q * 0.474, -0.085, 0.886), (q * 0.474, -0.135, 0.886), (q * 0.474, -0.156, 0.902), (q * 0.474, -0.160, 0.975)]) for q in (-1, 1)], name='brackets'))
    if bar is not None: up = 1 - bar; tilt = turn(Y, -9 * min(1.0, 2.2 * up)); out.append(put([board((-0.60, 0, 0), (0.60, 0, 0), 0.082, 0.062, seed + 30, step=0.03, fine=4, side=3, worn=0.0028, corner=0.010, knots=1, shade=0.55, name='bar')], tilt, (0.0, -0.106, 0.934 + 0.42 * up ** 1.5 + 0.095 * min(1.0, 2.2 * up)))[0])
    return [{**f, **more} for f in out]


def spur(edge=False, **more):
    """A prick spur on its straps for a foot that points to +x: 0, 0, 0 is the back of the heel, 5 cm above the sole; two arms hold the heel (7.4 cm wide), the prick stands out 4.5 cm behind. No light catches its edge."""
    a = np.linspace(-1, 1, 25); arms = np.stack([0.088 * np.abs(a) ** 1.9 - 0.004, 0.037 * np.sin(np.clip(a * 1.9, -1, 1) * np.pi / 2), -0.010 * np.sin(np.pi * np.abs(a)) + 0.006 * a * a], 1); iron = [board(0, 0, 0.0085, 0.0048, 1, across=Z, step=0.004, fine=1, worn=0.0002, corner=0.001, kind='metal', path=arms, swell=lambda u: 0.75 + 0.5 * np.sin(np.pi * u) ** 2), rod('metal', [(-0.005, 0, 0), (-0.022, 0, 0.003), (-0.028, 0, 0.004)], [0.0046, 0.0038, 0.0042], 10, fine=0.003), put([turned('metal', [(0, 0), (0.0066, 0), (0.0072, 0.0015), (0.0064, 0.003), (0.0060, 0.0035), (0, 0.020)], 12, 12)], turn(Y, -98), (-0.0275, 0, 0.004))[0]]
    e = arms[0]; m = v(1, -1, 1); strap = lambda P, i: board(0, 0, 0.0135, 0.0028, i, across=X, step=0.005, fine=2, worn=0.0003, corner=0.0008, kind='leather', path=P); q = [e + v(0.002, 0, 0), e + v(0.008, 0.002, 0.018), e + v(0.012, 0.014, 0.034), v(e[0] + 0.013, 0, 0.046)]; w = [e + v(-0.002, 0, 0), e + v(-0.010, 0.001, -0.022), e + v(-0.012, 0.004, -0.050), v(e[0] - 0.012, 0, -0.0565)]
    straps = [strap(k + [p * m for p in k[:-1][::-1]], i) for i, k in enumerate((q, w))]; b = v(e[0] + 0.0075, e[1] - 0.0015, 0.020); buckle = [rod('metal', [b + v(x, 0, z) for x, z in ((-0.010, -0.007), (0.010, -0.007), (0.010, 0.007), (-0.010, 0.007), (-0.010, -0.007))], 0.0016, 6, fine=0.003), rod('metal', [b + v(0, -0.001, -0.007), b + v(0, -0.002, 0.009)], 0.0011, 6, fine=0.004), ball('metal', e, 0.0045, 6), ball('metal', e * m, 0.0045, 6)]
    return [{**f, 'edge': edge, **more} for f in (joined('metal', iron + buckle, name='spur'), joined('leather', straps, name='spur strap'))]
