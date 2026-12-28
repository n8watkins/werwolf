"""The room as solid forms, plain numbers only, so that both styles are built on the same house.

World space in metres: x right, y into the picture, z up. The wall stands at y = 0, the floor lies at z = 0.
Every form carries `run`, the way its grain goes at each point: along a beam, round a bowl.
"""
import numpy as np

v = lambda *a: np.array(a, float)
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
WALL = (-2.7, 2.7, -0.10, 2.90)          # what the maps of the wall cover: x from, x to, z from, z to
STEP = 0.0025                            # one point of the maps, in metres


# ---- Noise ----------------------------------------------------------------------------------------------
def clouds(shape, size, r, octaves=5, rough=0.5, stretch=(1, 1)):
    """Soft noise, about -1 to 1. `size` is the largest lump in points."""
    out = np.zeros(shape, np.float32); amp = 1.0; total = 0
    fy, fx = np.meshgrid(np.fft.fftfreq(shape[0]), np.fft.rfftfreq(shape[1]), indexing='ij')
    for o in range(octaves):
        s = size / 2 ** o
        k2 = (fx * s * stretch[1]) ** 2 + (fy * s * stretch[0]) ** 2
        band = np.sqrt(k2) * np.exp(-k2 * 1.2)
        n = np.fft.irfft2(np.fft.rfft2(r.normal(size=shape).astype(np.float32)) * band, s=shape)
        out += amp * (n / (n.std() + 1e-9)).astype(np.float32); total += amp * amp; amp *= rough
        if s < 3: break
    return out / np.sqrt(total) / 2.2


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def crack_lines(r):
    """Cracks as walks that fork: a list of (points in metres, width in metres)."""
    out = []
    def walk(x, z, a, n, w, deep):
        pts = [(x, z)]
        for i in range(n):
            a += r.normal(0, 0.30); a = a * 0.985 + (-np.pi / 2) * 0.015
            s = r.uniform(0.010, 0.034); x += np.cos(a) * s; z += np.sin(a) * s; pts.append((x, z))
            if deep and r.random() < 0.045: walk(x, z, a + r.choice([-1, 1]) * r.uniform(0.5, 1.2), int(n * r.uniform(0.2, 0.6)), w * 0.6, deep - 1)
        out.append((np.array(pts), w))
    for x, z, a, n, w in ((-1.55, 2.25, -1.35, 52, 0.0050), (0.38, 2.20, -1.9, 40, 0.0036), (1.08, 1.80, 2.9, 34, 0.0042), (-0.55, 0.0, 1.9, 24, 0.0030), (-2.2, 1.2, -0.3, 40, 0.0034), (0.92, 0.9, -2.4, 26, 0.0026)):
        walk(x, z, a, n, w, 2)
    for _ in range(26):
        walk(r.uniform(-2.5, 2.5), r.uniform(0.1, 2.3), r.uniform(0, 6.3), r.integers(5, 14), 0.0014, 1)
    return out


def wall_maps(seed=7):
    """Height in metres, colour, wetness, and the cracks of the lime-washed wall."""
    from PIL import Image, ImageDraw
    from scipy.ndimage import gaussian_filter
    r = np.random.default_rng(seed)
    x0, x1, z0, z1 = WALL; W, H = round((x1 - x0) / STEP), round((z1 - z0) / STEP)
    X = x0 + (np.arange(W) + 0.5) * STEP; Z = z1 - (np.arange(H) + 0.5) * STEP; X, Z = np.meshgrid(X, Z); X, Z = X.astype(np.float32), Z.astype(np.float32)
    C = lambda metres, **k: clouds((H, W), metres / STEP, r, **k)
    # stones and daub under the lime push it in and out; a hand with a trowel and later a brush went over it
    h = 0.016 * C(0.75, octaves=2) + 0.0060 * C(0.20, octaves=3) + 0.0013 * C(0.035, octaves=4, rough=0.65)
    marks = np.zeros((H, W), np.float32)
    for _ in range(1500):
        L, w = r.uniform(0.10, 0.34) / STEP, r.uniform(0.020, 0.060) / STEP; a = r.normal(0.35, 0.75); cx, cy = r.uniform(0, W), r.uniform(0, H)
        R = int(L * 0.62); xs = slice(max(0, int(cx) - R), min(W, int(cx) + R)); ys = slice(max(0, int(cy) - R), min(H, int(cy) + R))
        gx, gy = np.meshgrid(np.arange(xs.start, xs.stop) - cx, np.arange(ys.start, ys.stop) - cy)
        u = (gx * np.cos(a) - gy * np.sin(a)) / L; q = (gx * np.sin(a) + gy * np.cos(a) + 6 * np.sin(u * 5)) / w
        patch = (np.abs(q) < 0.5) * smooth(0.5, 0.40, np.abs(u))
        ridge = np.exp(-((np.abs(q) - 0.5) / 0.09) ** 2) * smooth(0.5, 0.35, np.abs(u))
        old = marks[ys, xs]; marks[ys, xs] = old * (1 - patch * 0.8) + patch * q * r.uniform(-1.2, 1.2) + ridge * r.uniform(0.1, 0.8)
    h += 0.0016 * marks
    brush = clouds((H, W), 0.012 / STEP, r, octaves=3, stretch=(1, 0.06)); h += 0.00035 * brush
    # cracks
    cracks = crack_lines(r); big = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(big)
    for pts, w in cracks:
        P = [((p[0] - x0) / STEP * 2, (z1 - p[1]) / STEP * 2) for p in pts]
        for i in range(len(P) - 1): d.line([P[i], P[i + 1]], fill=255, width=max(1, int(round(2 * w / STEP * (1 - 0.7 * i / len(P)) * r.uniform(0.6, 1.2)))))
    crack = np.asarray(big.resize((W, H), Image.BOX), np.float32) / 255
    near = gaussian_filter(crack, 0.022 / STEP); near /= near.max()
    h += 0.0022 * gaussian_filter(crack, 0.010 / STEP) * 4 - 0.0065 * gaussian_filter(crack, 0.6)
    # where the lime has come off: near cracks, low down, and by the door
    f = C(0.34, octaves=6, rough=0.62) + 1.7 * near + 0.55 * smooth(0.55, 0.0, Z) + 0.45 * smooth(0.25, 0.0, np.abs(X - 1.06)) * smooth(1.9, 0.2, Z) - 0.35 * smooth(0.6, 1.3, Z)
    off = smooth(1.02, 1.05, f); edge = smooth(0.96, 1.02, f) - off
    h += -0.0060 * off + 0.0016 * edge + off * 0.0022 * C(0.03, octaves=4)
    straw = np.zeros((H, W), np.float32)
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im); ys, xs = np.nonzero(off > 0.5)
    for i in r.integers(0, len(xs), min(2600, len(xs) // 60)):
        a, L = r.uniform(0, 6.3), r.uniform(0.01, 0.045) / STEP; d.line([(xs[i], ys[i]), (xs[i] + np.cos(a) * L, ys[i] + np.sin(a) * L)], fill=int(r.uniform(120, 255)), width=1)
    straw = np.asarray(im, np.float32) / 255 * off; h += 0.0012 * straw
    # colour: old lime, thin where it was brushed out, yellow with smoke, wet at the foot
    lime = np.stack([np.full((H, W), c, np.float32) for c in (0.66, 0.605, 0.51)], -1)
    lime *= (1 + 0.10 * C(0.5, octaves=4) + 0.07 * marks.clip(-1, 1) + 0.05 * brush.clip(-2, 2) + 0.05 * C(0.02, octaves=3))[..., None]
    thin = smooth(0.35, 1.5, C(0.28, octaves=5, rough=0.6))[..., None]; lime = lime * (1 - 0.42 * thin) + 0.42 * thin * np.array([0.40, 0.31, 0.21])
    drip = np.zeros(W, np.float32); runs = np.zeros((H, W), np.float32)
    for _ in range(70):
        c, w, top, L, k = r.uniform(0, W), r.uniform(0.004, 0.030) / STEP, r.choice([2.2, r.uniform(0.6, 2.2)], p=[.75, .25]), r.uniform(0.25, 1.5), r.uniform(0.15, 0.8)
        bend = 6 * np.sin(Z[:, 0] * r.uniform(2, 6) + r.uniform(0, 6)); col = np.arange(W)[None] - c - bend[:, None]
        runs = np.maximum(runs, k * np.exp(-(col / w) ** 2) * smooth(top + 0.02, top - 0.05, Z) * smooth(top - L, top - L * 0.4, Z))
    runs *= (0.75 + 0.5 * C(0.08, octaves=3)).clip(0.1, 1.3)
    lime *= 1 - 0.62 * runs[..., None] * np.array([0.80, 0.90, 1.0])
    foot = 0.34 + 0.13 * C(0.55, octaves=4)[..., :]; rag = 0.10 * C(0.10, octaves=4); damp = smooth(0.16, -0.14, Z - foot + rag); tide = np.exp(-((Z - foot + rag - 0.05) / 0.030) ** 2) * smooth(-0.6, 0.9, C(0.4, octaves=3))
    lime *= (1 - 0.50 * damp - 0.22 * tide)[..., None] * (1 - damp[..., None] * np.array([0, 0.04, 0.10]))
    soot = smooth(1.55, 2.5, Z + 0.22 * C(0.7, octaves=4)); lime *= (1 - 0.55 * soot)[..., None]
    grime = smooth(0.5, 1.7, C(0.05, octaves=4, rough=0.7)); lime *= (1 - 0.22 * grime)[..., None]
    clay = np.array([0.225, 0.150, 0.092]) * (1 + 0.30 * C(0.06, octaves=5))[..., None] * (1 - 0.35 * damp)[..., None] + straw[..., None] * np.array([0.20, 0.15, 0.07])
    col = lime * (1 - off[..., None]) + clay * off[..., None]
    col *= (1 - 0.80 * np.clip(crack * 1.5, 0, 1))[..., None] * (1 - 0.18 * edge)[..., None]
    return dict(height=h, colour=np.clip(col, 0.004, 0.9).astype(np.float32), wet=np.clip(damp * 0.8 + 0.5 * runs, 0, 1), off=off, crack=crack, cracks=cracks, marks=marks)


def look_up(m, x, z):
    x0, x1, z0, z1 = WALL; H, W = m.shape
    i = np.clip((z1 - z) / STEP - 0.5, 0, H - 1.001); j = np.clip((x - x0) / STEP - 0.5, 0, W - 1.001)
    a, b = i.astype(int), j.astype(int); fi, fj = i - a, j - b
    return m[a, b] * (1 - fi) * (1 - fj) + m[a + 1, b] * fi * (1 - fj) + m[a, b + 1] * (1 - fi) * fj + m[a + 1, b + 1] * fi * fj


def sheet(P, run):
    """A grid of points (n, m, 3) as a form of quads."""
    n, m = P.shape[:2]; i = np.arange(n * m).reshape(n, m)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return dict(p=P.reshape(-1, 3), q=q, run=np.broadcast_to(run, P.shape).reshape(-1, 3))


# ---- Timber ---------------------------------------------------------------------------------------------
def timber(pts, wide, thick, seed, face=(0, -1, 0), step=0.012, round_=0.22, hewn=1.0, around=56, taper=(1, 1)):
    """A hewn beam through the points `pts`: bent as it grew, flats of the axe, splits along the grain."""
    r = np.random.default_rng(seed); pts = np.array(pts, float)
    from scipy.interpolate import PchipInterpolator
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); n = max(6, int(s[-1] / step)); u = np.linspace(0, s[-1], n)
    c = np.stack([PchipInterpolator(s, pts[:, k])(u) for k in range(3)], 1); d = unit(np.gradient(c, axis=0))
    f = unit(np.array(face, float) - d * (d @ np.array(face, float))[:, None]); side = np.cross(d, f)
    a = np.linspace(0, 2 * np.pi, around, endpoint=False); e = 2 / (2 + 6 * (1 - round_))
    ca, sa = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** e, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** e
    k = np.linspace(taper[0], taper[1], n)[:, None]
    lump = clouds((n, around * 3), 0.35 / step, r, octaves=4, stretch=(1, 0.25))[:, around:2 * around]
    grain = clouds((n, around * 3), 6, r, octaves=3, stretch=(9, 1))[:, around:2 * around]
    axe = np.zeros((n, around), np.float32)
    for _ in range(int(n * step * 22)):
        i, j, L, w = r.uniform(0, n), r.uniform(0, around), r.uniform(0.05, 0.13) / step, r.uniform(3, 8)
        q = (np.arange(n)[:, None] - i) / L; g = ((np.arange(around)[None] - j + around / 2) % around - around / 2) / w
        axe = np.minimum(axe, -(1 - (q * q + g * g)).clip(0) * r.uniform(0.3, 1.0) * (0.7 + 0.6 * q))
    split = np.zeros((n, around), np.float32)
    for _ in range(5):
        j, a0, b0 = r.uniform(0, around), r.uniform(-0.1, 0.8) * n, 0; b0 = a0 + r.uniform(0.2, 0.8) * n; line = j + np.cumsum(r.normal(0, 0.10, n))
        g = np.abs((np.arange(around)[None] - line[:, None] + around / 2) % around - around / 2)
        split = np.maximum(split, (g < 0.75) * (smooth(a0, a0 + 12, np.arange(n)) * smooth(b0, b0 - 12, np.arange(n)))[:, None])
    out = 1 + (0.050 * lump * hewn)
    rad = np.sqrt((ca * thick / 2) ** 2 + (sa * wide / 2) ** 2)[None]
    move = 0.0035 * hewn * grain + 0.010 * hewn * axe - 0.010 * split * hewn
    P = c[:, None] + (f[:, None] * (ca * thick / 2)[None, :, None] + side[:, None] * (sa * wide / 2)[None, :, None]) * (k * out * (1 + move / rad))[..., None]
    m = sheet(np.concatenate([P, P[:, :1]], 1), np.concatenate([np.repeat(d[:, None], around + 1, 1)], 0))
    ends = []
    for row, flip in ((0, False), (n - 1, True)):
        ids = row * (around + 1) + np.arange(around); mid = len(m['p']) + len(ends); ends.append(c[row])
        tri = np.stack([ids, np.roll(ids, -1), np.full(around, mid), np.full(around, mid)], 1); m['q'] = np.concatenate([m['q'], tri[:, ::-1] if flip else tri])
    m['p'] = np.concatenate([m['p'], ends]); m['run'] = np.concatenate([m['run'], np.repeat(v(0, 0, 1)[None], 2, 0)])
    uv = np.stack(np.meshgrid(u, np.linspace(0, 1, around + 1) * (wide + thick) * 2, indexing='ij'), -1).reshape(-1, 2)
    m['uv'] = np.concatenate([uv, [[0, 0], [0, 0]]]) + r.uniform(0, 50, 2)
    m['split'] = np.concatenate([np.concatenate([split, split[:, :1]], 1).reshape(-1), [0, 0]])
    return m


def turned(outline, seed, around=96, wobble=0.004):
    """A thing turned on a lathe: outline is (radius, height) from the middle of the outside to the middle of the inside."""
    from scipy.interpolate import PchipInterpolator
    r = np.random.default_rng(seed); o = np.array(outline, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]); t = np.linspace(0, s[-1], 110)
    R, Z = PchipInterpolator(s, o[:, 0])(t).clip(0.0005), PchipInterpolator(s, o[:, 1])(t); a = np.linspace(0, 2 * np.pi, around + 1)
    k = 1 + wobble * (np.sin(2 * a + 1) + 0.6 * np.sin(3 * a)) + 0.0025 * r.normal(size=110)[:, None]
    P = np.stack([R[:, None] * np.cos(a) * k, R[:, None] * np.sin(a) * k, np.repeat(Z[:, None], around + 1, 1)], -1)
    m = sheet(P, np.stack([-np.sin(a), np.cos(a), 0 * a], -1)[None]); m['uv'] = np.stack(np.meshgrid(t, a * 0.08, indexing='ij'), -1).reshape(-1, 2)
    return m


def moved(m, turn=np.eye(3), at=(0, 0, 0)):
    m = dict(m); m['p'] = m['p'] @ np.asarray(turn).T + np.array(at, float); m['run'] = m['run'] @ np.asarray(turn).T; return m


def turn(axis, a):
    k = unit(np.array(axis, float)); K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K


# ---- The room -------------------------------------------------------------------------------------------
DOOR = (1.22, 1.98, 0.036, 1.72)          # x from, x to, the gap under it, its height


def wall(maps, step=0.008):
    x = np.arange(WALL[0] + 0.02, WALL[1] - 0.02, step); z = np.arange(-0.08, WALL[3] - 0.02, step); X, Z = np.meshgrid(x, z)
    H = look_up(maps['height'], X, Z)
    m = sheet(np.stack([X, -H, Z], -1), v(1, 0, 0)); c = m['p'][m['q']].mean(1)
    hole = (c[:, 0] > DOOR[0]) & (c[:, 0] < DOOR[1]) & (c[:, 2] < DOOR[3]); m['q'] = m['q'][~hole]
    m['uv'] = np.stack([(m['p'][:, 0] - WALL[0]) / (WALL[1] - WALL[0]), (m['p'][:, 2] - WALL[2]) / (WALL[3] - WALL[2])], 1)
    return m


def floor(seed=5, step=0.012, level=0.0005):
    """Trodden earth and flat stones, with water standing where it is lower than `level`."""
    r = np.random.default_rng(seed); x = np.arange(-3.4, 3.4, step); y = np.arange(-4.2, 0.10, step); X, Y = np.meshgrid(x, y); S = X.shape
    h = 0.020 * clouds(S, 0.9 / step, r, octaves=3) + 0.0045 * clouds(S, 0.12 / step, r, octaves=4, rough=0.6)
    c = np.stack([r.uniform(-3.4, 3.4, 95), r.uniform(-4.2, 0.1, 95)], 1)
    w = 0.05 * np.stack([clouds(S, 0.25 / step, r), clouds(S, 0.25 / step, r)], -1)
    d = np.sort(np.sqrt((X[..., None] + w[..., :1] - c[:, 0]) ** 2 + ((Y[..., None] + w[..., 1:] - c[:, 1]) * 1.25) ** 2), -1)[..., :2]
    gap = smooth(0.0, 0.055, d[..., 1] - d[..., 0]); h += 0.014 * gap - 0.010
    h -= 0.012 * smooth(-0.5, 0.0, Y)
    water = smooth(0.0015, -0.0015, h - level)
    m = sheet(np.stack([X, Y, np.maximum(h, level + 0.0004 * clouds(S, 0.3 / step, r))], -1), v(1, 0, 0)); m['water'] = water.reshape(-1); m['uv'] = m['p'][:, :2].copy()
    return m


def furniture():
    """Everything of wood: the crooked beam, the post, the door, the table with the bowl."""
    o = {}
    o['beam'] = timber([(-2.75, -0.045, 2.02), (-1.7, -0.055, 2.10), (-0.7, -0.05, 2.22), (0.3, -0.06, 2.20), (1.2, -0.05, 2.11), (2.0, -0.055, 2.14), (2.75, -0.05, 2.23)], 0.225, 0.17, 3, hewn=1.25)
    o['brace'] = timber([(-2.36, -0.03, -0.05), (-2.31, -0.035, 0.6), (-2.22, -0.03, 1.25), (-2.24, -0.035, 2.05)], 0.17, 0.12, 12, hewn=1.2)
    x0, x1, gap, top = DOOR
    o['jamb'] = timber([(x0 - 0.035, -0.02, -0.05), (x0 - 0.05, -0.025, 0.8), (x0 - 0.02, -0.02, 2.05)], 0.125, 0.11, 21)
    o['jamb 2'] = timber([(x1 + 0.05, -0.02, -0.05), (x1 + 0.045, -0.025, 0.9), (x1 + 0.06, -0.02, 2.05)], 0.125, 0.11, 22)
    o['lintel'] = timber([(x0 - 0.14, -0.03, top + 0.075), (1.6, -0.035, top + 0.060), (x1 + 0.16, -0.03, top + 0.085)], 0.16, 0.12, 23)
    r = np.random.default_rng(4); x = x0
    for i, w in enumerate((0.165, 0.140, 0.175, 0.130, 0.150)):
        o[f'plank {i}'] = timber([(x + w / 2, 0.045, gap + r.uniform(-0.006, 0.010)), (x + w / 2 + 0.003, 0.045, 0.9), (x + w / 2, 0.045, top + 0.02)], w - 0.004, 0.034, 40 + i, round_=0.05, hewn=0.35, around=40); x += w
    for i, z in enumerate((0.42, 1.34)):
        o[f'ledge {i}'] = timber([(x0 + 0.03, 0.012, z), (1.6, 0.012, z + 0.012), (x1 - 0.03, 0.012, z - 0.004)], 0.115, 0.036, 50 + i, round_=0.08, hewn=0.5, around=40)
    for i, y in enumerate((-1.60, -1.36, -1.13)):
        o[f'table {i}'] = timber([(0.985 + 0.02 * (i % 2), y, 0.735), (1.7, y + 0.004, 0.733), (2.6, y, 0.735)], 0.232, 0.050, 60 + i, face=(0, 0, 1), round_=0.10, hewn=0.55, around=56)
    o['apron'] = timber([(1.10, -1.60, 0.655), (2.6, -1.60, 0.655)], 0.10, 0.034, 66, round_=0.1, hewn=0.4)
    o['leg'] = timber([(1.17, -1.57, 0.70), (1.145, -1.585, 0.35), (1.12, -1.60, -0.02)], 0.075, 0.075, 67, round_=0.4)
    o['leg 2'] = timber([(1.17, -1.13, 0.70), (1.15, -1.12, 0.35), (1.13, -1.11, -0.02)], 0.075, 0.075, 68, round_=0.4)
    return o


BOWL = [(0.001, 0.0), (0.040, 0.0), (0.043, 0.006), (0.062, 0.016), (0.090, 0.042), (0.101, 0.074), (0.1015, 0.080), (0.097, 0.0815), (0.0935, 0.077), (0.083, 0.046), (0.056, 0.022), (0.001, 0.014)]


OUTSIDE, RIM, HOLLOW = slice(0, 6), slice(5, 9), slice(8, None)


def bowl(part=slice(None)):
    """The bowl on the edge of the table. `part` takes a piece of its outline: the outside, or the hollow."""
    return moved(turned(BOWL[part], 9), np.eye(3), (1.185, -1.47, 0.762))


def spoon():
    return timber([(1.10, -1.30, 0.772), (1.20, -1.27, 0.768), (1.33, -1.245, 0.770)], 0.017, 0.010, 71, face=(0, 0, 1), round_=0.7, hewn=0.2, around=20, step=0.006)


def rag():
    """A torn red cloth on a nail in the post of the door."""
    u, q = np.meshgrid(np.linspace(0, 1, 64), np.linspace(0, 1, 90)); a = (u - 0.5) * 2; open_ = 0.022 + 0.066 * smooth(0, 0.45, q) + 0.010 * q
    fold = np.sin(a * 7.5 + 1.2 * q + 0.8 * np.sin(q * 5)); x = 1.175 + a * open_ + 0.010 * np.sin(q * 5.0) * q; y = -0.115 - 0.026 * (0.5 + 0.5 * fold) * (0.35 + 0.65 * smooth(0, 0.4, q)) - 0.012 * (1 - a * a)
    z = 1.60 - 0.43 * q * (1 + 0.16 * a * smooth(0.3, 1, q) + 0.07 * np.sin(a * 6.0 + 1) * q + 0.035 * np.sin(a * 23) * smooth(0.7, 1, q)) - 0.02 * np.abs(a) * (1 - q)
    m = sheet(np.stack([x, y, z], -1), v(0, 0, -1)); m['uv'] = np.stack([u * 0.18, q * 0.43], -1).reshape(-1, 2); return m


def shoulder():
    """What is seen of himself: a shoulder with the hair standing on it, far too near to be sharp."""
    from bodies import Flesh, scatter, tufts
    f = Flesh(0.010); f.chain([(v(-0.50, 0, 0.50), 0.27), (v(-0.16, 0, 0.44), 0.21), (v(0.05, 0, 0.20), 0.165), (v(0.09, 0, -0.25), 0.120)], 0.10)
    body = f.skin(0.010, 3); p, n = scatter(*body, 42000, 4)
    return [body, tufts(p, n * 0.40 + v(0.35, 0, -0.75), 0.075, 0.0016, 5, 0.32)]
