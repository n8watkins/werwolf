"""The places: Tom's house from inside and from outside, the lane at dusk, the city lane, the town wall, mud and cobbles from close by.

A place is a function that gives a list of forms, each with its own name. `leave`: names, or beginnings or last words of names, that are not wanted.
SPOTS says where things belong in a place. VIEWS holds for every place a camera, its lamps and a look that worked.
What is wet shines only from where one looks: after moving the camera or a lamp call `wet(forms, eye, lamps)` again.
"""
import os
from functools import lru_cache
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from shape import HERE, clouds, form, normals, put, rod, room, smooth, turn, unit, v


# ---- Rough surfaces -------------------------------------------------------------------------------------
@lru_cache(None)
def _tile(seed, octaves, stretch): return clouds((512, 512), 64, np.random.default_rng(seed), octaves, stretch=stretch)


def bumps(x, y, size, seed=1, octaves=4, stretch=(1, 1)):
    """Soft noise, about -1 to 1, at any points. `size`: the largest lump in metres, `stretch`: how much longer the lumps are each way."""
    x, y = np.broadcast_arrays(x, y); more, seed = divmod(int(seed), 24); return map_coordinates(_tile(seed, octaves, stretch), [x / size * 64 + more * 171, y / size * 64 + more * 97], order=1, mode='grid-wrap')   # few tiles, moved about: making one is slow


@lru_cache(None)
def plaster():
    """The wall of "The shadow": its height, how light it is, where the lime is off. Every wall here is a piece of it."""
    f = os.path.join(HERE, '..', 'ink', '.cache', 'wall.npz'); m = np.load(f) if os.path.exists(f) else room.wall_maps(); return m['height'], (m['colour'].mean(-1) / 0.60).clip(0, 1.15), m['off']


def lie(h, a, b, blur, lean, pull):
    """The way strokes go on a rough sheet: round its lumps, and by `lean` where it is flat. h: heights over the lines a and b."""
    g = gaussian_filter(h, blur); ga, gb = np.gradient(g, a, axis=0), np.gradient(g, b, axis=1); s = np.hypot(ga, gb); d = np.stack([-gb, ga], -1) / np.maximum(s, 1e-9)[..., None]; L = unit(np.asarray(lean, float)); sign = np.where((d * L).sum(-1) < 0, -1, 1)
    d = d * (sign * (s / (np.percentile(s, 80) + 1e-9)).clip(0, 1))[..., None] + L * pull; return unit(np.stack([gaussian_filter(d[..., k], blur) for k in (0, 1)], -1))


def skin(name, kind, P, run, keep=None, **more):
    """A sheet of points as a form; `keep` says of each of its squares whether it is there. Numbers for every point are laid flat."""
    m = room.sheet(P, np.asarray(run, float)); q = m['q'] if keep is None else m['q'][np.asarray(keep).ravel()]; more = {k: x.ravel() if isinstance(x, np.ndarray) and x.ndim == 2 else x for k, x in more.items()}; return form(kind, m['p'], q, m['run'], name=name, **more)


def join(name, forms):
    """Forms of one stuff as one form."""
    n = np.cumsum([0] + [len(f['p']) for f in forms]); g = {**forms[0], 'name': name, 'p': np.concatenate([f['p'] for f in forms]), 't': np.concatenate([f['t'] + n[i] for i, f in enumerate(forms)]), 'run': np.concatenate([f['run'] for f in forms])}
    if any(np.ndim(f.get('shade', 0)) for f in forms): g['shade'] = np.concatenate([np.broadcast_to(f['shade'], len(f['p'])) for f in forms])
    return g


def given(forms, leave): leave = (leave,) if isinstance(leave, str) else leave; return [f for f in forms if not any(f['name'].startswith(q) or f['name'].endswith(' ' + q) for q in leave)]


def wet(forms, eye, lamps):
    """Give the lamps back to the eye from all that has `gloss`: how much, and how wide the light spreads on it."""
    out = []; at = np.asarray(getattr(eye, 'at', eye), float)
    for f in forms:
        if 'gloss' in f:
            much, wide = f['gloss']; e = unit(at - f['p']); n = f.get('n', normals(f['p'], f['t'])); n = n * np.where((n * e).sum(1) < 0, -1, 1)[:, None]; add = 0
            for q in lamps:
                l = unit(np.asarray(q['at'], float) - f['p']) if 'at' in q else np.broadcast_to(-unit(np.asarray(q['to'], float)), e.shape); h = unit(l + e); off = h - n * (h * n).sum(1, keepdims=True); g = unit(e * v(1, 1, 0)); along = (off * g).sum(1); side = (off * np.stack([-g[:, 1], g[:, 0], 0 * along], 1)).sum(1); nl = (n * l).sum(1)
                add = add + much * np.exp(-(side / wide) ** 2 - (along / wide / 3) ** 2) / nl.clip(0.05) * (nl > 0)                     # small waves draw the light out towards the eye
            f = {**f, 'shade': np.minimum(f['dry'] + add, 9)}
        out.append(f)
    return out


# ---- Walls, wood, thatch, woven sticks ------------------------------------------------------------------
def wood(name, pts, wide, thick, seed, face=(0, -1, 0), fine=0.035, around=20, rough=1.2, edge=0.18, **more):
    m = room.timber(pts, wide, thick, seed, face, step=fine, hewn=rough, around=around, round_=edge); return form('wood', m['p'], m['q'], m['run'], name=name, **more)


def daub(name, w, h, cut=(0, 1), step=0.03, rough=1.0, holes=(), top=None, light=1.0, low=-0.08, seed=1):
    """A wall of wattle and daub, limed long ago: from x = 0 to w, facing -y. `cut`: which piece of the plaster, `holes`: (x, x, z, z), `top`: its height at x."""
    H, L, off = plaster(); a = np.linspace(0, w, int(w / step) + 2); c = np.linspace(low, h, int((h - low) / step) + 2); A, C = np.meshgrid(a, c, indexing='ij'); u = (A * cut[1] + cut[0] + 2.65) % 10.6; u = np.where(u > 5.3, 10.6 - u, u) - 2.65
    y = room.look_up(H, u, C.clip(-0.09, 2.88)) * rough + 0.022 * rough * bumps(A, C, 1.3, seed); d = lie(y, a, c, 1.6, (0.92, -0.40), 0.7); lime = room.look_up(L, u, C.clip(-0.09, 2.88)); bare = smooth(0.2, 0.8, room.look_up(off, u, C.clip(-0.09, 2.88))); mid = lambda q: (q[:-1, :-1] + q[1:, 1:]) / 2; x, z = mid(A), mid(C); keep = np.ones(x.shape, bool)
    for x0, x1, z0, z1 in holes: keep &= ~((x > x0) & (x < x1) & (z > z0) & (z < z1))
    if top is not None: keep &= z < top(x)
    return skin(name, 'lime', np.stack([A, -y, C], -1), np.stack([d[..., 0], 0 * A, d[..., 1]], -1), keep, shade=light * (0.92 * lime * (1 - bare) + 0.30 * bare), long=58, stray=0.07)


def cracks(name, w, h, seed, fine=1.0, holes=()):
    """The cracks of a wall as thin black ribbons just before it."""
    out = []; r = np.random.default_rng(seed)
    for pts, wide in room.crack_lines(r):
        if np.linalg.norm(pts[-1] - pts[0]) < 0.6 * np.linalg.norm(np.diff(pts, axis=0), axis=1).sum(): continue
        p = pts + v(w / 2, 0); d = unit(np.gradient(p, axis=0)); n = np.stack([-d[:, 1], d[:, 0]], 1); k = (wide * fine * np.linspace(1, 0.3, len(p)) * r.uniform(0.5, 1.3, len(p)))[:, None]; P = np.stack([p - n * k, p + n * k], 1); ok = (P[..., 0] > 0.05).all(1) & (P[..., 0] < w - 0.05).all(1) & (P[..., 1] < h).all(1) & (P[..., 1] > 0).all(1); y = np.full(P.shape[:2], -0.012)
        for x0, x1, z0, z1 in holes: ok &= ~((P[..., 0] > x0) & (P[..., 0] < x1) & (P[..., 1] > z0) & (P[..., 1] < z1)).any(1)
        for part in np.split(np.arange(len(p)), np.nonzero(~ok)[0]):
            part = part[ok[part]]
            if len(part) > 3: out.append(skin(name, 'dark', np.stack([P[part, :, 0], y[part], P[part, :, 1]], -1), (0, 0, 1), shade=0.02, casts=False))
    return join(name, out)


def planks(name, w, h, seed, n=5, fine=0.05, around=16):
    """A door or a shutter of split boards on two ledges, from x = 0 to w, facing -y."""
    r = np.random.default_rng(seed); edge = np.concatenate([[0], np.cumsum(r.uniform(0.8, 1.25, n))]); edge = edge / edge[-1] * w; k = dict(fine=fine, around=around, edge=0.05, rough=0.5)
    out = [wood('', [(a + (b - a) / 2, 0, r.uniform(-0.01, 0.012)), (a + (b - a) / 2 + 0.003, 0, h / 2), (a + (b - a) / 2, 0, h + r.uniform(-0.015, 0.01))], b - a - 0.007, 0.030, seed + i, **k) for i, (a, b) in enumerate(zip(edge, edge[1:]))]
    return join(name, out + [wood('', [(0.02, -0.030, z * h), (w / 2, -0.030, z * h + 0.012), (w - 0.02, -0.030, z * h - 0.006)], min(0.11, h * 0.14), 0.032, seed + 20 + i, **k) for i, z in enumerate((0.22, 0.80))])


def frame(name, w, h, seed, door=None, window=None, size=0.15, fine=0.05, around=16, rail=None, deep=0.11, bay=0.95):
    """The crooked timber of a wall that is w wide and h high. `door`: (x, x, top), `window`: (x, x, z, z)."""
    r = np.random.default_rng(seed); j = lambda s=0.03: r.normal(0, s); out = []; add = lambda pts, wd, **k: out.append(wood('', pts, wd, deep * r.uniform(0.9, 1.1), seed * 50 + len(out), fine=fine, around=around, **k)); y = -0.025
    for z, s in ((h - 0.06, 1.25), (0.05, 1.0)) + (((rail, 0.8),) if rail else ()):
        parts = [(-0.05, w + 0.05)] if not door or z > door[2] else [(-0.05, door[0] - 0.04), (door[1] + 0.04, w + 0.05)]
        if window and window[2] < z < window[3]: parts = [q for a, b in parts for q in ([(a, window[0]), (window[1], b)] if a < window[0] < b else [(a, b)])]
        for a, b in parts: add([(a + (b - a) * q, y, z + (j(0.022) if 0 < q < 1 else 0)) for q in np.linspace(0, 1, max(3, int((b - a) / 0.9) + 2))], size * s)
    free = lambda x, m: all(not (q[0] - m < x < q[1] + m) for q in (door, window) if q); xs = [0.02, w - 0.02] + [x for x in np.arange(bay, w - bay * 0.6, bay) + r.normal(0, 0.07, len(np.arange(bay, w - bay * 0.6, bay))) if free(x, 0.16)]
    for x in xs: add([(x, y, -0.05), (x + j(), y, h * 0.35), (x + j(), y, h * 0.7), (x + j(0.015), y, h - 0.02)], size * r.uniform(0.75, 1.1))
    for x, s in ((0.06, 1), (w - 0.06, -1)):                                                                                              # a grown knee in the corner, where nothing is in its way
        if free(x + s * 0.4, 0.3): add([(x, y + 0.012, h * 0.45), (x + s * 0.13, y + 0.01, h * 0.64), (x + s * 0.38, y + 0.01, h * 0.82), (x + s * 0.70, y + 0.012, h - 0.04)], size * 0.8)
    if door:
        a, b, t = door
        for x in (a - 0.055, b + 0.055): add([(x + j(0.012), y - 0.02, -0.06), (x + j(0.012), y - 0.025, t * 0.5), (x, y - 0.02, t + 0.12)], 0.125)
        add([(a - 0.16, y - 0.035, t + 0.075), ((a + b) / 2, y - 0.035, t + 0.058), (b + 0.17, y - 0.035, t + 0.085)], 0.155)
    if window:
        a, b, c, d = window
        for z in (c - 0.03, d + 0.03): add([(a - 0.10, y - 0.012, z), ((a + b) / 2, y - 0.012, z + j(0.008)), (b + 0.10, y - 0.012, z)], 0.085)
        for x in (a - 0.02, b + 0.02): add([(x, y - 0.010, c - 0.05), (x, y - 0.010, (c + d) / 2), (x, y - 0.010, d + 0.05)], 0.075)
    return join(name, out)


def thatch(name, eave, ridge, seed, step=0.05, along=0.09, thick=0.26, ragged=0.10, fringe=900, shade=0.40):
    """One side of a thatched roof, from the line of its ridge down to a ragged eave with its thick cut edge. Both lines go from left to right, seen from outside."""
    line = lambda pts, q: (lambda p, s: np.stack([np.interp(q * s[-1], s, p[:, k]) for k in range(3)], 1))(np.asarray(pts, float), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.asarray(pts, float), axis=0), axis=1))]))
    W = np.linalg.norm(np.asarray(eave[-1], float) - np.asarray(eave[0], float)); u = np.linspace(0, W, int(W / step) + 2); E, R = line(eave, u / W), line(ridge, u / W); D = E - R; S = np.linalg.norm(D, axis=1)[:, None]; D = D / S; N = unit(np.cross(np.gradient(E + R, axis=0), D)); N *= np.where(N[:, 2:] < 0, -1, 1); long = S.mean(); s = np.linspace(0, 1, int(long / along) + 2); U, T = np.meshgrid(u, s * long, indexing='ij')
    row = T / 0.46 + 0.10 * bumps(U, T * 0, 0.34, seed) + 0.35 * bumps(U, T * 0, 1.4, seed + 1); f = row - np.floor(row); bundle = bumps(U, np.floor(row) * 0.37, 0.26, seed + 2, 2)
    out = 0.052 * f ** 1.5 + 0.020 * bundle + 0.045 * bumps(U, T, 1.5, seed + 3, 3) + 0.010 * bumps(U, T, 0.20, seed + 4, 3, (1, 7)) ; rag = ragged * (0.8 * bumps(u, u * 0, 0.60, seed + 5) + 0.45 * bumps(u, u * 0, 0.20, seed + 6)); T = T + rag[:, None] * smooth(0.86, 1, s) ** 2
    top = R[:, None] + D[:, None] * T[..., None] * (S[:, None] / long) + N[:, None] * out[..., None]; end = top[:, -1]; cut = [end + D * (0.02 * bumps(u, u * 0 + q, 0.07, seed + 7) - 0.10 * q)[:, None] - N * thick * q for q in (0.18, 0.4, 0.62, 0.82, 1.0)]; under = [R + D * S * q - N * thick for q in (0.8, 0.5, 0.0)]
    P = np.concatenate([top, np.stack(cut + under, 1)], 1); mid = np.concatenate([np.broadcast_to(s, T.shape), np.broadcast_to([1.0] * 5 + [0.8, 0.5, 0.0], (len(u), 8))], 1)[..., None]; way = np.repeat((D + np.gradient(E, axis=0) / step * (0.16 * bumps(u, u * 0, 0.2, seed + 8))[:, None])[:, None], P.shape[1], 1); way[:, len(s) - 1:len(s) + 4] = (0.35 * D - N)[:, None]
    r = np.random.default_rng(seed); i = r.integers(0, len(u), fringe); q = r.random(fringe) ** 2; root = end[i] - N[i] * (thick * q)[:, None] - D[i] * (0.10 * q + 0.01)[:, None] + (E[1] - E[0]) * r.uniform(-0.5, 0.5, fringe)[:, None]; d = unit(D[i] * 0.8 + v(0, 0, -0.5) + r.normal(0, 0.30, (fringe, 3))); L = r.uniform(0.05, 0.20, fringe)[:, None, None]; k = np.linspace(0, 1, 5)[None, :, None]
    bed = np.linspace(0.72, 1.0, P.shape[1])[None] * (1 + 0.35 * bumps(u, u * 0, 0.8, seed + 9))[:, None]
    for i, side in ((0, -1), (-1, 1)):                                                                                                       # the ends of the roof: rounded, and as ragged as the eave
        P[i] += unit(E[-1] - E[0]) * side * ragged * 0.7 * bumps(np.arange(P.shape[1]) * along, seed, 0.5, seed + 10, 3)[:, None]
    ends = [R[i] + D[i] * S[i] * mid[i] - N[i] * thick * 0.5 for i in (0, -1)]; P, way, bed = (np.concatenate([a, b, c]) for a, b, c in ((ends[0][None], P, ends[1][None]), (way[:1], way, way[-1:]), (bed[:1], bed, bed[-1:])))
    return skin(name, 'straw', P, way, shade=(shade * bed).clip(0.1, 0.9), long=75, stray=0.05, hairs=root[:, None] + d[:, None] * k * L + v(0, 0, -0.3) * L * k ** 2, wide=1.7)


def wattle(name, path, high, seed, gap=0.42, thick=0.024, fine=0.09, around=6, rough=1.0):
    """A hurdle or a fence: stakes in the ground and rods woven between them, along a path of points on the ground."""
    r = np.random.default_rng(seed); p = np.array(path, float); p = np.pad(p, ((0, 0), (0, 3 - p.shape[1]))); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); on = lambda q: np.stack([np.interp(q, s, p[:, k]) for k in range(3)], -1); n = int(s[-1] / gap) + 1; at = np.linspace(0.04, s[-1] - 0.04, n) + r.normal(0, 0.03, n); side = lambda q: unit(np.cross(on(q + 0.05) - on(q - 0.05), v(0, 0, 1)))
    lean = r.normal(0, 0.035 * rough, (n, 2)); tall = high * r.uniform(1.0, 1.0 + 0.22 * rough, n); foot = on(at); stakes = [rod('wood', [foot[i] + v(0, 0, -0.1), foot[i] + v(lean[i, 0] * 0.5 + r.normal(0, 0.012), lean[i, 1] * 0.5, high * 0.5), foot[i] + v(*lean[i], tall[i])], [thick * 1.15, thick * 1.05, thick * 0.75], around=8, fine=0.12, shade=0.22) for i in range(n)]
    out = []; z = 0.05; k = 0
    while z < high - 0.02:
        a, b = (0, n - 1) if n < 5 else (0 if r.random() < 0.6 else r.integers(0, n // 3), n - 1 if r.random() < 0.6 else r.integers(n - n // 3, n)); q = np.linspace(at[a] - r.uniform(0.02, 0.14), at[b] + r.uniform(0.02, 0.14), 4 * (b - a) + 3); i = np.interp(q, at, np.arange(n)); m = thick * r.uniform(0.7, 1.15)
        w = np.cos(np.pi * (i + k)) * thick * 1.55; P = on(q) + side(q) * w[:, None]; P[:, 2] += z + 0.010 * rough * np.cumsum(r.normal(0, 0.35, len(q))) + 0.05 * rough * bumps(q, q * 0 + z * 0.3, 1.2, seed) * smooth(0, 0.5, z); P += np.stack([lean[i.astype(int), 0], lean[i.astype(int), 1], 0 * q], 1) * z / high
        out.append(rod('wood', P, np.linspace(m, m * 0.6, len(q))[:: r.choice([-1, 1])], around=around, fine=fine, shade=float(r.uniform(0.38, 0.62)))); z += m * r.uniform(1.6, 2.1); k += 1
    return [join(f'{name} rods', out), join(f'{name} stakes', stakes)]


def rock(size, seed, detail=1.0, flat=0.0):
    """A stone from the field: rounded, with a few faces broken off it. It stands on z = 0; `flat`: how much of its foot is in the ground."""
    r = np.random.default_rng(seed); n, m = int(16 * detail) + 4, int(26 * detail) + 5; a, b = np.meshgrid(np.linspace(0, np.pi, n), np.linspace(0, 2 * np.pi, m), indexing='ij'); d = np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], -1); face = unit(r.normal(size=(16, 3))); far = r.uniform(0.72, 1.0, 16)
    R = ((np.maximum(d @ face.T, 0) / far) ** 9).sum(-1).clip(0.2) ** (-1 / 9) * (1 + 0.035 * bumps(b / 6.283 * 8, a, 1.0, seed) * np.sin(a)); R = R / R.max(); P = d * R[..., None] * np.array(size, float) / 2; P[..., 2] += size[2] / 2 * (1 - flat); return P, np.stack([-np.sin(b), np.cos(b), 0 * b], -1)


def grown(x, y, w, h, seed, jitter=0.30, shift=0.5):
    """Stones laid in rows, w long and h high: for every point its stone, how far it is to the joint, and the middle of the stone."""
    r = np.random.default_rng(seed); i = np.arange(int(np.floor(x.min() / w)) - 2, int(np.ceil(x.max() / w)) + 3); j = np.arange(int(np.floor(y.min() / h)) - 2, int(np.ceil(y.max() / h)) + 3); I, J = np.meshgrid(i, j, indexing='ij'); k = v(1 / w, 1 / h)
    c = np.stack([(I + shift * (J % 2)) * w + r.normal(0, jitter * w, I.shape), J * h + r.normal(0, jitter * h * 0.6, I.shape)], -1).reshape(-1, 2); d, n = cKDTree(c * k).query(np.stack([x, y], -1) * k, k=7); m = c[n] * k; gap = (d[..., 1:] ** 2 - d[..., :1] ** 2) / 2 / np.maximum(np.linalg.norm(m[..., 1:, :] - m[..., :1, :], axis=-1), 1e-6); return n[..., 0], (np.maximum(gap, 1e-4) ** -5).sum(-1) ** -0.2 * min(w, h), c[n[..., 0]]


# ---- Ground ---------------------------------------------------------------------------------------------
def rows(near, far, rate, least):
    """Lines across the way that stand further and further apart, the way the eye sees them."""
    y = [near]
    while y[-1] < far: y.append(y[-1] + max(least, rate * (y[-1] - near + least / rate)))
    return np.array(y)


def ruts(X, Y, path, seed, gauge=1.42, wide=0.13, deep=0.10):
    """What the wheels of one cart have pressed into soft ground, with the mud that came up beside them."""
    p = np.array(path, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); l = np.linspace(0, s[-1], int(s[-1] / 0.05) + 2); c = np.stack([np.interp(l, s, p[:, k]) for k in (0, 1)], 1); c = gaussian_filter(c, (12, 0), mode='nearest'); t = unit(np.gradient(c, axis=0)); _, i = cKDTree(c).query(np.stack([X, Y], -1)); off = np.stack([X, Y], -1) - c[i]; side = off[..., 0] * t[i, 1] - off[..., 1] * t[i, 0]; l = l[i] + (off * t[i]).sum(-1); out = np.zeros(X.shape)
    for k in (-1, 1):
        q = np.abs(side - k * gauge / 2 - 0.035 * bumps(l, l * 0 + k, 1.6, seed)) / wide; rim = 0.6 + 0.5 * bumps(l, side, 0.22, seed + 1); out += -deep * (1 + 0.35 * bumps(l, l * 0 + k, 1.1, seed + 2)) * smooth(0.78, 0.42, q) * (1 - 0.25 * (q / 0.5).clip(0, 1) ** 2) + deep * 0.55 * rim * np.exp(-((q - 1.05) / 0.36) ** 2)
    return out


def stamp(X, Y, at, angle, reach):
    """The points round a print in its own measures: forward, to the left."""
    c, s = np.cos(angle), np.sin(angle); x, y = X - at[0], Y - at[1]; near = np.nonzero((np.abs(x) < reach) & (np.abs(y) < reach)); x, y = x[near], y[near]; return near, x * c + y * s, y * c - x * s


def hoof(Z, X, Y, at, angle, deep=0.05, size=0.066):
    """The print of a shod hoof: the wall of the horn deepest, the frog standing in it, a wave of mud before it."""
    near, a, b = stamp(X, Y, at, angle, size * 2.2); q = np.hypot(a, b * 1.06) / size; in_ = smooth(1.06, 0.86, q); frog = smooth(0.30, 0.12, np.abs(b) / size - 0.35 * (-a / size).clip(0, 1)) * smooth(0.45, 0.1, a / size); Z[near] = Z[near] * (1 - 0.7 * in_) - deep * in_ * (0.72 + 0.35 * smooth(0.5, 0.85, q) - 0.45 * frog) + deep * 0.42 * np.exp(-((q - 1.26) / 0.20) ** 2) * (0.6 + 0.5 * a / size).clip(0.1)


def foot(Z, X, Y, at, angle, deep=0.024, long=0.262, left=1):
    """The print of a soft shoe, going the way of `angle`: a flat bed, heel and ball deepest, the mud pushed up round it."""
    near, a, b = stamp(X, Y, at, angle, long); u = a / long + 0.5; half = np.interp(u, [-0.01, 0.02, 0.07, 0.16, 0.24, 0.42, 0.58, 0.72, 0.82, 0.91, 0.97, 1.01], [0, 0.018, 0.029, 0.034, 0.031, 0.024, 0.037, 0.050, 0.049, 0.037, 0.021, 0]); mid = left * np.interp(u, [0, 0.25, 0.45, 0.72, 1], [0.002, 0.001, -0.007, 0.001, -0.013]); d = np.maximum(np.abs(b - mid) - half, np.maximum(-u, u - 1) * long); in_ = smooth(0.004, -0.006, d); press = np.interp(u, [0, 0.12, 0.30, 0.48, 0.72, 0.88, 1], [1.0, 1.05, 0.80, 0.55, 1.0, 1.0, 0.85]); bed = np.median(Z[near][d < 0]) if (d < 0).any() else 0
    Z[near] = Z[near] * (1 - 0.92 * in_) + in_ * (0.92 * bed - deep * press) + deep * 0.45 * np.exp(-((d - 0.012) / 0.008) ** 2) * (0.6 + 0.5 * bumps(a, b, 0.09, 5))


def soil(name, xs, ys, Z, kind='mud', lean=(1, 0), pull=0.35, blur=1.6, **more):
    """Ground over the lines xs and ys with the heights Z."""
    X, Y = np.meshgrid(xs, ys, indexing='ij'); d = lie(Z, xs, ys, blur, lean, pull); return skin(name, kind, np.stack([X, Y, Z], -1), np.stack([d[..., 0], d[..., 1], 0 * X], -1), **more)


def pool(name, xs, ys, Z, level, every=2, lean=(1, 0), gloss=(1.0, 0.10), dry=0.06, **more):
    """Water that stands level wherever the ground is lower than `level`."""
    i, j = np.unique(np.r_[np.arange(0, len(xs), every), len(xs) - 1]), np.unique(np.r_[np.arange(0, len(ys), every), len(ys) - 1]); X, Y = np.meshgrid(xs[i], ys[j], indexing='ij'); low = np.minimum.reduceat(np.minimum.reduceat(Z, i[:-1], 0), j[:-1], 1); keep = low < level
    return skin(name, 'metal', np.stack([X, Y, 0 * X + level + 0.0006 * bumps(X, Y, 0.35, 5)], -1), (*lean, 0), keep, long=80, stray=0.012, gloss=gloss, dry=dry, shade=dry, casts=False, **more)


# ---- Tom's house from inside ----------------------------------------------------------------------------
def _thin(m, i=3, j=2):
    """Timber of the room with fewer points: every i-th ring, every j-th point round it."""
    D = len(m['p']) - 2 - len(m['q']); a = int(round((-(D + 1) + np.sqrt((D + 1) ** 2 + 4 * len(m['q']))) / 2)); n = a + D; I = np.unique(np.r_[np.arange(0, n, i), n - 1]); J = np.unique(np.r_[np.arange(0, a + 1, j), a]); P, R = (m[k][:-2].reshape(n, a + 1, 3)[I][:, J] for k in ('p', 'run'))
    ends = [np.repeat(m['p'][-2 + k][None, None], len(J), 1) for k in (0, 1)]; return np.concatenate([ends[0], P, ends[1]]), np.concatenate([R[:1], R, R[-1:]])


HEARTH = (-0.35, -2.15)


def hearth(at=(0, 0), seed=3):
    """An open hearth on the floor: a ring of field stones, ash, burnt logs, a flat stone in it for the pot."""
    r = np.random.default_rng(seed); n = 13; out = []
    for i in range(n):
        a = (i + r.uniform(-0.2, 0.2)) / n * 2 * np.pi; s = (r.uniform(0.17, 0.25), r.uniform(0.13, 0.18), r.uniform(0.11, 0.17)); P, run = rock(s, seed * 10 + i, 0.8); R = turn((0, 0, 1), a + np.pi / 2 + r.normal(0, 0.2)); d = 0.44 + r.normal(0, 0.02); out.append(skin(f'hearth stone {i}', 'stone', P @ R.T + v(np.cos(a) * d, np.sin(a) * d, -0.045), run @ R.T, shade=float(r.uniform(0.42, 0.62))))
    x = np.linspace(-0.44, 0.44, 45); X, Y = np.meshgrid(x, x, indexing='ij'); q = np.hypot(X, Y); out.append(soil('hearth ash', x, x, 0.075 * smooth(0.45, 0.05, q) + 0.014 * bumps(X, Y, 0.16, 5) - 0.03 * smooth(0.40, 0.45, q), 'clay', shade=0.62)); P, run = rock((0.27, 0.23, 0.13), 77, 0.9); P[..., 2] = np.minimum(P[..., 2], 0.115 + 0.004 * bumps(P[..., 0], P[..., 1], 0.1)); out.append(skin('hearth pot stone', 'stone', P + v(0.10, 0.08, 0.02), run, shade=0.45))
    for i, (a, l, z) in enumerate(((2.5, 0.52, 0.10), (3.5, 0.46, 0.09), (4.5, 0.50, 0.12))): c, s = np.cos(a), np.sin(a); out.append(wood(f'hearth log {i}', [(c * 0.06, s * 0.06, z), (c * 0.28, s * 0.28 + 0.01, z + 0.015), (c * l, s * l, z + 0.055)], 0.075, 0.065, 80 + i, face=(0, 0, 1), fine=0.02, rough=2.0, edge=0.7, shade=0.30))
    return put(out, at=(*at, 0))


def litter(name, spots, seed, long=(0.08, 0.26), thick=0.0035):
    """Straws lying about, `spots` are their middles: dark ones for where the ground is lit, light ones for where it is dark."""
    r = np.random.default_rng(seed); out = []
    for x, y, z in spots:
        a, l = r.uniform(0, np.pi), r.uniform(*long) / 2; d = v(np.cos(a), np.sin(a), r.normal(0, 0.10)); m = v(x, y, z + thick); b = v(-d[1], d[0], 0) * r.normal(0, 0.18) * l; ring = np.stack([m - d * l, m + b, m + d * l]); side = unit(np.cross(d, v(0, 0, 1))) * thick; P = np.stack([ring - side, ring + v(0, 0, thick * 1.2), ring + side], 1); out.append(skin('', 'straw', P, d, shade=float(r.choice([0.10, 0.8, 1.8]))))
    return join(name, out)


def home(leave=('front',), step=0.032):
    """The one room of Tom's house, 5 x 4 m, in the space of "The shadow": the same wall with the same door stands at y = 0, the floor is z = 0, the room lies before it, x from -2.5 to 2.5, y from -4 to 0.
    Names: wall back/left/right/front, frame ..., door, floor, straw, hearth ..., table, post, nail, hurdle ..., beam ..., roof."""
    r = np.random.default_rng(8); F = room.furniture(); old = lambda name, keys: join(name, [skin('', 'wood', *_thin(F[k])) for k in keys]); X0, X1, _, top = room.DOOR; hole = ((X0 + 2.5, X1 + 2.5, -1, top),); out = [daub('wall back', 5.0, 2.32, (-2.5, 1), step, holes=hole), cracks('crack back', 5.0, 2.2, 2, holes=hole)]; out[0]['p'][:, 0] -= 2.5; out[1]['p'][:, 0] -= 2.5
    out += [old('frame back', ('beam', 'brace')), old('jambs', ('jamb', 'jamb 2', 'lintel')), old('door', [k for k in F if k.split()[0] in ('plank', 'ledge')]), old('table', [k for k in F if k.split()[0] in ('table', 'apron', 'leg')])]
    side = lambda name, w, cut, R, at, seed, **k: out.extend(put([daub(f'wall {name}', w, 2.32, cut, step, **k), cracks(f'crack {name}', w, 2.2, seed), frame(f'frame {name}', w, 2.3, seed, fine=0.06)], R, at)); q = np.pi / 2
    side('left', 4.0, (-1.2, -1), turn((0, 0, 1), q), (-2.5, -4.0, 0), 5); side('right', 4.0, (2.1, 1), turn((0, 0, 1), -q), (2.5, 0, 0), 6); side('front', 5.0, (0.4, -1), turn((0, 0, 1), 2 * q), (2.5, -4.0, 0), 7)
    f = room.floor(step=0.033); p = f['p']; c = p[f['q']].mean(1); f['q'] = f['q'][(np.abs(c[:, 0]) < 2.6) & (c[:, 1] > -4.1)]; n = normals(p, np.concatenate([f['q'][:, :3], f['q'][:, [0, 2, 3]]])); out.append(form('mud', p, f['q'], np.stack([1 + 0 * n[:, 0], 1.6 * n[:, 0].clip(-0.4, 0.4), 0 * n[:, 0]], 1), name='floor', shade=0.42 + 0.10 * bumps(p[:, 0], p[:, 1], 0.7, 4)))
    tree = cKDTree(p[:, :2]); m = 1500; far = r.random(m) < 0.45; s = np.stack([np.where(far, -2.05 + r.normal(0, 0.28, m), r.uniform(-2.4, 2.4, m)), r.uniform(-3.95, -0.05, m)], 1); s = s[np.hypot(s[:, 0] - HEARTH[0], s[:, 1] - HEARTH[1]) > 0.62]; out.append(litter('straw', np.column_stack([s, p[tree.query(s)[1], 2]]), 9))
    out += hearth(HEARTH); x, y = SPOTS['home']['post'][:2]; out += [wood('post', [(x, y, -0.05), (x + 0.02, y, 0.7), (x - 0.015, y + 0.01, 1.5), (x + 0.01, y, 2.12)], 0.15, 0.14, 31, fine=0.025, around=28, rough=1.6), rod('metal', [SPOTS['home']['nail'] + v(-0.09, 0.002, -0.012), SPOTS['home']['nail'] + v(-0.02, 0, -0.002), SPOTS['home']['nail'] + v(0, 0, 0.008)], [0.004, 0.0035, 0.0055], around=8, fine=0.006, name='nail')]
    out += wattle('hurdle', [(-1.62, -3.95), (-1.60, -2.0), (-1.63, -0.12)], 0.98, 12)
    for i, x in enumerate((x, 1.12)): out.append(wood(f'beam {i}', [(x, -4.05, 2.20), (x + 0.03, -2.9, 2.13), (x - 0.02, -1.4, 2.17), (x + 0.02, 0.05, 2.23)], 0.17, 0.19, 34 + i, face=(0, 0, -1), fine=0.04, around=24, rough=1.6))
    out.append(wood('beam 2', [(-2.6, -2.1, 2.36), (-1.0, -2.13, 2.31), (0.6, -2.08, 2.33), (2.6, -2.1, 2.37)], 0.16, 0.16, 38, face=(0, 0, -1), fine=0.05, around=20, rough=1.4)); poles = [rod('wood', [(x + r.normal(0, 0.03), -2.05 + s * 2.3, 2.25), (x + r.normal(0, 0.04), -2.05 + s * 1.1, 3.0 + r.normal(0, 0.03)), (x, -2.05, 3.75)], [0.045, 0.042, 0.03], around=7, fine=0.15, shade=0.25) for x in np.linspace(-2.3, 2.3, 9) for s in (-1, 1)]; out.append(join('beam rafters', poles))
    for s in (-1, 1): X, T = np.meshgrid(np.linspace(-2.6, 2.6, 60), np.linspace(0, 1, 30), indexing='ij'); out.append(skin(f'roof {s}', 'straw', np.stack([X, -2.05 + s * 2.45 * T, 3.85 - 1.65 * T + 0.03 * bumps(X, T * 3, 0.4, 3, stretch=(1, 4))], -1), (0, s * 2.45, -1.65), shade=0.16))
    return given(out, leave)


# ---- In front of the house ------------------------------------------------------------------------------
def trough(at=(0, 0, 0), long=1.5, seed=4):
    """A trough hewn out of half a trunk, on two stones, with water in it."""
    l = np.linspace(0, long, 60); in_ = smooth(0.09, 0.17, l) * smooth(long - 0.08, long - 0.17, l); q = np.array([(-0.17, 0.40), (-0.21, 0.36), (-0.225, 0.24), (-0.18, 0.10), (-0.07, 0.02), (0.07, 0.02), (0.18, 0.10), (0.225, 0.24), (0.21, 0.36), (0.17, 0.40), (0.145, 0.395), (0.13, 0.30), (0.09, 0.16), (0, 0.13), (-0.09, 0.16), (-0.13, 0.30), (-0.145, 0.395), (-0.17, 0.40)]); k = np.interp(np.linspace(0, 17, 69), np.arange(18), q[:, 0]), np.interp(np.linspace(0, 17, 69), np.arange(18), q[:, 1]); hollow = np.interp(np.linspace(0, 17, 69), [0, 9.8, 10.2, 15.8, 16.2, 17], [0, 0, 1, 1, 0, 0])
    L, Y = np.meshgrid(l, k[0], indexing='ij'); _, Z = np.meshgrid(l, k[1], indexing='ij'); Z = np.where(hollow[None] > 0.5, 0.395 - (0.395 - Z) * in_[:, None], Z); n = 0.010 * bumps(L, np.arange(69)[None] * 0.017, 0.25, seed) + 0.005 * bumps(L, np.arange(69)[None] * 0.017, 0.06, seed + 1, 3, (6, 1)); P = np.stack([L, Y * (1 + n * 4), Z + n], -1); caps = [np.broadcast_to(v(x, 0, 0.22), P[0].shape)[None] for x in (0, long)]; P = np.concatenate([caps[0], P, caps[1]]); run = np.zeros(P.shape); run[..., 0] = 1; run[[0, -1]] = (0, 1, 0.2)
    out = [skin('trough', 'wood', P + v(0, 0, 0.10), run), skin('trough water', 'metal', np.stack(np.meshgrid(np.linspace(0.12, long - 0.12, 16), np.linspace(-0.13, 0.13, 4), [0.0], indexing='ij'), -1)[:, :, 0] + v(0, 0, 0.42), (1, 0, 0), gloss=(1.0, 0.10), dry=0.05, shade=0.05, casts=False)]
    for i, x in enumerate((0.25, long - 0.28)): P, run = rock((0.26, 0.50, 0.17), seed * 7 + i, 0.8); out.append(skin(f'trough stone {i}', 'stone', P + v(x, 0, -0.03), run))
    return put(out, at=np.asarray(at, float) - v(long / 2, 0, 0))


def _tread(Z, X, Y, path, seed, every=0.62, spread=0.20, deep=0.05):
    """A horse has gone along a path: prints of its hooves, two by two."""
    p = np.array(path, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); r = np.random.default_rng(seed)
    for i, q in enumerate(np.arange(0.2, s[-1] - 0.2, every)):
        a, b = (v(*(np.interp(q + e, s, p[:, k]) for k in (0, 1))) for e in (0, 0.1)); d = unit(b - a); side = v(-d[1], d[0]) * (1 if i % 2 else -1)
        for k in (0.0, 0.17): hoof(Z, X, Y, a + side * (spread * 0.5 + r.normal(0, 0.03)) + d * (k + r.normal(0, 0.03)), np.arctan2(d[1], d[0]) + r.normal(0, 0.15), deep * r.uniform(0.7, 1.2), 0.068)


WATER = -0.052


def _front(step, fine=0.045, around=18):
    """The front of Tom's house: the wall of the room from its other side, so the door is on the left."""
    w, door, window = 5.4, (0.72, 1.52, 1.75), (3.55, 4.05, 1.02, 1.46); holes = ((*door[:2], -1, door[2]), window); out = [daub('house wall', w, 2.12, (1.7, -1), step, 1.8, holes, light=0.85), cracks('house crack', w, 1.9, 11, 1.2, holes), frame('house frame', w, 2.02, 21, door, window, 0.16, fine, around)]
    shut = put([planks('house shutter', 0.50, 0.46, 61, 3, 0.03, 16)], turn((0, 0, 1), 0.10), (3.55, -0.055, 1.01)); out += shut; return put(out, at=(-2.7, 0, 0))


def yard(leave=(), open=0.0, step=0.045):
    """Before Tom's house at night. Its front stands at y = 0 and looks to -y, the yard lies before it: x from -5 to 5, y from -8 to 0. The door is 0.80 x 1.75 m, `open`: how far it stands open, in radians.
    Names: house wall/crack/frame/shutter/roof/end ..., door, fence ..., trough ..., mud, water, straw."""
    r = np.random.default_rng(3); out = _front(0.032); out += put([planks('door', 0.80, 1.72, 41, 5, 0.04, 20)], turn((0, 0, 1), open), (-1.98, 0.03, 0.03)); eave = [(-3.15, -0.62, 2.16), (-1.6, -0.66, 2.07), (0.4, -0.60, 2.16), (1.9, -0.64, 2.05), (3.15, -0.62, 2.10)]; ridge = [(-3.10, 2.0, 4.85), (0, 2.05, 4.58), (3.10, 2.0, 4.90)]
    out += [thatch('house roof', eave, ridge, 5, 0.036, 0.07, 0.30, 0.13, 2600, 0.30), thatch('house roof back', [(3.15, 4.6, 2.1), (-3.15, 4.6, 2.1)], ridge[::-1], 6, 0.2, 0.3, 0.30)]; gable = lambda x: 2.45 + (2.0 - np.abs(x - 2.0)) * 1.04
    for k, (x, s) in enumerate(((2.7, 1), (-2.7, -1))): out += put([daub('house end', 4.0, 4.6, (0.6 * s, s), 0.08, 1.6, top=gable, light=0.85), frame('house end frame', 4.0, 2.1, 71 + k, fine=0.08, around=12)], turn((0, 0, 1), s * np.pi / 2), (x, 0 if s > 0 else 4.0, 0))
    xs, ys = np.arange(-5.2, 5.2, step), np.arange(-8.2, 0.12, step); X, Y = np.meshgrid(xs, ys, indexing='ij'); Z = 0.045 * bumps(X, Y, 1.7, 2) + 0.022 * bumps(X, Y, 0.36, 3) + 0.10 * smooth(-1.5, 0, Y) - 0.02; a = [(-5.4, -4.9), (-2.5, -3.5), (0.8, -3.3), (5.4, -4.6)]; b = [(1.7, -8.6), (1.0, -5.8), (-1.3, -4.1), (-5.4, -3.2)]
    Z += np.minimum(ruts(X, Y, a, 5), ruts(X, Y, b, 9, deep=0.08)); Z += ruts(X, Y, [(-5.4, -3.6), (0, -4.1), (5.4, -3.4)], 12, deep=0.05)
    for x, y, q, d in ((-0.6, -4.6, 0.55, 0.08), (2.3, -2.6, 0.45, 0.07), (-3.2, -2.3, 0.6, 0.07), (0.6, -6.6, 0.5, 0.08), (0.2, -1.9, 0.35, 0.06)): Z -= d * np.exp(-((X - x) ** 2 / (1.8 * q * q) + (Y - y) ** 2 / (0.5 * q * q)) * (1 + 0.5 * bumps(X, Y, 0.5, 7)))
    for path, seed in ((a, 1), (b, 2), ([(5, -2.7), (1.5, -2.3), (0.4, -2.6)], 3), ([(4.6, -5.6), (1.8, -4.4), (0.9, -2.9)], 4)): _tread(Z, X, Y, path, seed)
    Z += 0.010 * bumps(X, Y, 0.11, 8, 3) - 0.02; out += [soil('mud', xs, ys, Z, shade=0.30 + 0.06 * bumps(X, Y, 0.9, 6)), pool('water', xs, ys, Z, WATER, 2)]
    out += wattle('fence right', [(3.0, 0.1), (3.35, -1.6), (3.9, -3.2), (4.15, -4.9)], 1.12, 14, fine=0.12) + wattle('fence left', [(-3.0, 0.1), (-3.9, -1.1), (-5.0, -2.2)], 1.10, 15, fine=0.12) + trough((1.75, -0.95, 0.03)); s = np.stack([r.normal(-1.2, 0.8, 500), -np.abs(r.normal(0.1, 0.8, 500)) - 0.05], 1); tree = cKDTree(np.stack([X, Y], -1).reshape(-1, 2)); out.append(litter('straw', np.column_stack([s, Z.ravel()[tree.query(s)[1]]]), 4)); return given(out, leave)


def mud_close(leave=(), step=0.005):
    """1.2 x 1.2 m of the yard from near by: a wheel rut from left to right, a puddle in it, two prints of a shoe going to it, two hoofs, straw. The middle is x = y = 0; the horse of wood lies at SPOTS['mud_close']['horse']."""
    xs = ys = np.arange(-0.60, 0.601, step); X, Y = np.meshgrid(xs, ys, indexing='ij'); B = lambda size, seed, o=4, s=(1, 1): bumps(X, Y, size, seed, o, s); wheel = [(-0.9, 0.42 + 0.71), (0, 0.17 + 0.71), (0.9, 0.06 + 0.71)]; Z = 0.030 * B(0.75, 2) + 0.012 * B(0.20, 3); q = ruts(X, Y, wheel, 5, deep=0.060, wide=0.125); Z += q; far = smooth(-0.015, -0.035, q); Z += far * 0.006 * np.maximum(0, np.sin(X * 48 + 3 * B(0.3, 9))) ** 6
    Z -= 0.045 * np.exp(-((X - 0.24) ** 2 / 0.055 + (Y + 0.02) ** 2 / 0.018) * (1 + 0.6 * B(0.3, 7))); hoof(Z, X, Y, (0.44, -0.12), 2.2, 0.034, 0.068); hoof(Z, X, Y, (-0.50, 0.05), 0.5, 0.035, 0.066); Z += 0.0045 * B(0.060, 8) + 0.0022 * B(0.022, 11, 3); Z += 0.007 * smooth(0.55, 1.3, B(0.055, 12, 2)) * (1 - far)
    foot(Z, X, Y, (-0.31, -0.30), 1.16, 0.026); foot(Z, X, Y, (-0.05, -0.075), 1.02, 0.024, left=-1); level = -0.030; r = np.random.default_rng(4); s = r.uniform(-0.58, 0.58, (46, 2)); k = lambda q: np.clip(np.round((q + 0.6) / step), 0, len(xs) - 1).astype(int); z = np.maximum(Z[k(s[:, 0]), k(s[:, 1])], level); out = [soil('mud', xs, ys, Z, blur=2.2, pull=0.3, shade=0.27), pool('water', xs, ys, Z, level, 2, gloss=(1.0, 0.16)), litter('straw', np.column_stack([s, z]), 6, (0.03, 0.15), 0.0016)]
    for i, (x, y, d) in enumerate(((0.10, -0.42, 0.045), (-0.42, -0.45, 0.035), (0.50, 0.36, 0.055), (-0.05, 0.44, 0.038), (-0.50, 0.34, 0.03))): P, run = rock((d * 1.4, d, d * 0.8), 90 + i, 0.7); out.append(skin(f'pebble {i}', 'stone', P + v(x, y, Z[k(x), k(y)] - d * 0.25), run))
    return given(out, leave)


# ---- The lane -------------------------------------------------------------------------------------------
def tree(name, high, seed, spread=0.62, twig=0.014):
    """A bare tree: every branch parts again until it is a twig."""
    r = np.random.default_rng(seed); out = []
    def grow(at, d, long, thick, deep):
        n = 5; P = [at]; q = d
        for i in range(n): q = unit(q + r.normal(0, 0.13, 3) + v(0, 0, 0.05)); P.append(P[-1] + q * long / n)
        out.append(rod('dark', P, np.linspace(thick, max(thick * 0.62, twig * 0.7), n + 1), around=5 if deep > 2 else 3, fine=long / 4, shade=0.10, close=False))
        if not deep: return
        for i in range(3 if deep < 4 else 4): a = r.uniform(0, 2 * np.pi); side = unit(np.cross(q, v(np.cos(a), np.sin(a), 0.2))); j = r.integers(3, n + 1); grow(P[j], unit(q * r.uniform(0.6, 1.0) + side * spread * r.uniform(0.6, 1.4)), long * r.uniform(0.60, 0.80), max(thick * r.uniform(0.42, 0.62), twig), deep - 1)
    grow(v(0, 0, -0.1), unit(v(r.normal(0, 0.08), 0, 1)), high * 0.34, high * 0.030, 4); return join(name, out)


def cottage(name, w, deep, seed, eave=2.0, door=None, window=None, fine=1.0, rise=1.15):
    """A low thatched house; its front stands at y = 0 from x = 0 to w and looks to -y. `fine`: 1 near by, less far away."""
    f = 1 / fine; r = np.random.default_rng(seed); top = lambda x: eave + 0.33 + (deep / 2 - np.abs(x - deep / 2)) * rise; high = eave + (deep / 2 + 0.5) * rise; k = dict(fine=0.14 * f, around=8); sag = r.uniform(0.10, 0.28); lime = [daub('', w, eave, (r.uniform(0, 5), 1), 0.07 * f, 1.8, tuple((*q[:2], *((-1, q[2]) if len(q) == 3 else q[2:])) for q in (door, window) if q), light=0.8, seed=seed)]; timber = [frame('', w, eave - 0.05, seed, door, window, 0.16, **k)]
    for x, s, y in ((w, 1, 0), (0, -1, deep)): lime += put([daub('', deep, high + 0.1, (r.uniform(0, 5), s), 0.09 * f, 1.8, top=top, light=0.8)], turn((0, 0, 1), s * np.pi / 2), (x, y, 0)); timber += put([frame('', deep, eave - 0.05, seed + 5 + s, None, None, 0.16, **k), wood('', [(0, -0.03, eave), (deep / 2 + r.normal(0, 0.04), -0.03, eave + 0.05), (deep, -0.03, eave)], 0.16, 0.12, seed, **k), wood('', [(deep / 2, -0.02, eave), (deep / 2 + 0.03, -0.02, high - 0.2)], 0.13, 0.1, seed + 1, **k)], turn((0, 0, 1), s * np.pi / 2), (x, y, 0))
    lines = lambda y: [(-0.42, y, eave + 0.10 + r.normal(0, 0.05)), (w * 0.3, y, eave + 0.04), (w * 0.7, y, eave + 0.10 + r.normal(0, 0.05)), (w + 0.42, y, eave + 0.08)]; ridge = [(-0.36, deep / 2, high + 0.2), (w * 0.45, deep / 2 + 0.05, high + 0.2 - sag), (w + 0.36, deep / 2, high + 0.2 + r.normal(0, 0.05))]; out = [join(f'{name} wall', lime), join(f'{name} frame', timber)]
    out += [thatch(f'{name} roof', lines(-0.52), ridge, seed + 2, 0.07 * f, 0.13 * f, 0.30, 0.14, int(900 * fine ** 2)), thatch(f'{name} roof back', lines(deep + 0.52)[::-1], ridge[::-1], seed + 3, 0.13 * f, 0.22 * f, 0.30, 0.14, int(500 * fine ** 2))]
    if door: out += put([planks(f'{name} door', door[1] - door[0], door[2] - 0.03, seed + 7, 4, 0.12 * f, 10)], turn((0, 0, 1), 0.04), (door[0], 0.03, 0.03))
    if window: out += put([planks(f'{name} shutter', window[1] - window[0] + 0.02, window[3] - window[2], seed + 8, 3, 0.10 * f, 10)], turn((0, 0, 1), 0.12), (window[0], -0.06, window[2]))
    return out


def sky(name, at, wide, low, high, seed=1, step=1.1, streak=7.0, dim=0.1):
    """The sky as a cloth of long torn clouds, standing at the far end of a place and looking to -y. It needs a lamp of its own close before it, so that the light dies away around the place where the sun or the moon is. It is dark stuff and its lamp strong, so the moon of the shot leaves no shadows on it."""
    a, b = np.linspace(-wide / 2, wide / 2, int(wide / step) + 2), np.linspace(low, high, int((high - low) / step * 2) + 2); A, B = np.meshgrid(a, b, indexing='ij'); c = bumps(A, B, streak, seed, 5, (6, 1)) + 0.5 * bumps(A, B, streak * 0.4, seed + 1, 4, (5, 1)); s = dim * (0.18 + 0.95 * smooth(-0.55, 0.75, c)); return skin(name, 'cloth', np.stack([A, 0.8 * bumps(A, B, streak, seed + 2), B], -1) + np.array(at, float), (1, 0, 0.10), shade=s, casts=False, edge=False, long=150, stray=0.03, cross=0.25)


def well(at=(0, 0), seed=6, yaw=0.0):
    """A well with a low ring of stones, and the long crooked pole that lifts its bucket. The pole goes off towards `yaw`."""
    out = []; r = np.random.default_rng(seed)
    for k in range(4):
        for i in range(13): a = (i + 0.5 * (k % 2) + r.uniform(-0.12, 0.12)) / 13 * 2 * np.pi; P, run = rock((r.uniform(0.26, 0.33), r.uniform(0.24, 0.30), 0.235), seed * 100 + k * 20 + i, 0.3); R = turn((0, 0, 1), a + np.pi / 2); d = 0.58 + r.normal(0, 0.02); out.append(skin('', 'stone', P @ R.T + v(np.cos(a) * d, np.sin(a) * d, k * 0.185 - 0.04), run @ R.T, shade=float(r.uniform(0.45, 0.65))))
    foot, tip = v(2.35, 0.05, 0), v(0, 0, 5.05); pole = [(4.05, 0.08, 1.38), (3.3, 0.07, 2.08), foot + v(0, 0, 2.92), (1.1, 0.04, 4.05), tip]; P, run = rock((0.44, 0.36, 0.40), 5, 0.6)
    out = [join('well stones', out), rod('dark', [(0, 0, 0.50), (0, 0, 0.51)], [0.5, 0.5], around=16, fine=0.005, shade=0.02, name='well dark'), skin('well weight', 'stone', P + v(3.92, 0.08, 1.14), run), rod('straw', [tip, tip + v(0.02, 0, -1.8), v(0, 0, 1.52)], 0.014, around=6, fine=0.2, name='well rope')]
    out.append(join('well bucket', [rod('wood', [(0, 0, 1.06), (0, 0, 1.20), (0, 0, 1.36)], [0.125, 0.145, 0.155], around=14, fine=0.05)] + [rod('wood', [(s * 0.15, 0, 1.33), (s * 0.12, 0, 1.45), (0, 0, 1.53)], 0.012, around=6, fine=0.04) for s in (-1, 1)]))
    out.append(join('well pole', [wood('', [foot + v(0, 0, -0.2), foot + v(0.04, 0.01, 1.2), foot + v(-0.02, 0, 2.5)], 0.20, 0.18, 61, fine=0.06, rough=1.8, edge=0.6)] + [rod('wood', [foot + v(0, 0, 2.3), foot + v(0, s * 0.09, 2.68), foot + v(0.02, s * 0.18, 3.15)], [0.085, 0.065, 0.045], around=8) for s in (-1, 1)] + [rod('wood', pole, [0.09, 0.085, 0.07, 0.05, 0.032], around=9, fine=0.12)])); return put(out, turn((0, 0, 1), yaw), (*at, 0))


def way(y):
    """How far the lane has bent to the right after y metres."""
    return 0.0055 * np.maximum(np.asarray(y, float) - 6, 0) ** 2


def village(leave=()):
    """A lane between low thatched houses at dusk, 40 m deep, bending away to the right; the last light stands low in the sky behind it. The camera stands near (0.6, -1) and looks to +y.
    Names: mud, water, house 0 ... house 7 (wall, frame, roof, door, shutter), well ..., fence ..., tree ..., sky."""
    ys = rows(-1.0, 58, 0.0120, 0.048); xs = np.concatenate([-np.geomspace(24, 3.6, 24), np.arange(-3.5, 3.501, 0.068), np.geomspace(3.6, 24, 24)]); U, Y = np.meshgrid(xs, ys, indexing='ij'); X = U + way(Y); B = lambda size, seed, o=4: bumps(X, Y, size, seed, o); Z = 0.05 * B(1.9, 2) + 0.022 * B(0.4, 3) + 0.10 * smooth(1.6, 3.4, np.abs(U)) + 0.6 * smooth(40, 58, Y)
    Z += np.minimum(ruts(U, Y, [(-0.3, -3), (0.2, 6), (-0.35, 13), (0.2, 20), (-0.2, 30), (0, 60)], 5, wide=0.15, deep=0.11), ruts(U, Y, [(0.7, -3), (0.5, 5), (-0.15, 12), (0.6, 19), (0.3, 30), (0.2, 60)], 9, wide=0.14, deep=0.09))
    for x, y, q in ((-0.6, 2.9, 0.6), (1.1, 5.0, 0.6), (-1.3, 6.4, 0.7), (0.3, 8.2, 0.6), (1.3, 16.5, 0.8), (0.9, 17, 0.9), (-0.4, 23, 1.0)): Z -= 0.075 * np.exp(-((U - x) ** 2 / (q * q) + (Y - y) ** 2 / (1.5 * q * q)) * (1 + 0.5 * B(0.6, 7)))
    for p, seed in (([(-0.2, 0), (0.3, 6), (-0.4, 12)], 1), ([(0.6, 0), (0.1, 5), (-1.6, 11)], 2)): _tread(Z, U, Y, p, seed)
    d = lie(Z, xs, ys, 1.4, (1, 0.05), 0.5); P = np.stack([X, Y, Z], -1); level = -0.070; low = np.minimum.reduceat(np.minimum.reduceat(Z, np.arange(0, len(xs) - 1, 2), 0), np.arange(0, len(ys) - 1, 2), 1); i, j = np.r_[np.arange(0, len(xs) - 1, 2), len(xs) - 1], np.r_[np.arange(0, len(ys) - 1, 2), len(ys) - 1]
    out = [skin('mud', 'mud', P, np.stack([d[..., 0], d[..., 1], 0 * X], -1), gloss=(0.34, 0.26), dry=0.45, shade=0.45), skin('water', 'metal', (P * v(1, 1, 0) + v(0, 0, level))[i][:, j], (1, 0, 0), (low < level) & (np.abs(xs[i[:-1]]) < 3)[:, None], gloss=(1.0, 0.40), dry=0.05, shade=0.05, casts=False, long=90, stray=0.012)]
    H = [(-1, 2.2, 7.0, 3.2, (4.2, 5.0, 1.7), (1.6, 2.1, 1.0, 1.45), 0.85), (1, 9.0, 6.4, 3.5, (1.2, 2.0, 1.7), (4.0, 4.5, 1.0, 1.4), 0.75), (-1, 11.8, 6.4, 4.5, (2.2, 3.0, 1.7), None, 0.6), (1, 17.6, 7.2, 3.3, (4.4, 5.2, 1.7), (1.6, 2.1, 1.0, 1.4), 0.6), (-1, 20.5, 7.5, 3.5, (3.0, 3.8, 1.7), None, 0.45), (1, 27.0, 6.0, 3.6, None, None, 0.45), (-1, 30.5, 7.0, 3.4, (2.0, 2.8, 1.7), None, 0.4), (-1, 39.5, 7.0, 3.0, None, None, 0.35)]
    for k, (s, y, w, off, door, window, fine) in enumerate(H): a = np.arctan(0.011 * max(y + w / 2 - 6, 0)); x = float(way(y + w / 2)) + s * off; R = turn((0, 0, 1), -s * np.pi / 2 - a); m = v(x, y + w / 2, 0.03) - R @ v(w / 2, 0, 0); out += put(cottage(f'house {k}', w, 4.4 + 0.3 * (k % 3), 30 + 9 * k, 1.95 + 0.06 * (k % 3), door, window, fine, 1.08 + 0.05 * (k % 2)), R, m)
    out += well((1.75, 14.0), yaw=2.9) + wattle('fence', [(-3.3, 9.6), (-3.2, 10.6), (-3.4, 11.4)], 1.0, 21, fine=0.2, around=4)
    for k, (x, y, h) in enumerate(((4.2, 46, 12.5), (9.5, 52, 13.5), (-4.5, 44, 13.0), (14.5, 47, 12.0), (0.5, 55, 13.0))): out += put([tree(f'tree {k}', h, 50 + k, twig=0.032)], turn((0, 0, 1), k), (x, y, 0.4))
    return given(out + [sky('sky', (8, 78, 0), 120, -1, 46, 4)], leave)


# ---- The city -------------------------------------------------------------------------------------------
def setts(X, Y, w, h, seed, deep=0.035, tilt=0.06, jitter=0.24, worn=4.5):
    """Cobbles laid in rows: heights, the way the strokes go round each of them, and a number for every stone."""
    wx, wy = 0.10 * h * bumps(X, Y, h * 1.2, seed + 1, 3), 0.10 * h * bumps(X, Y, h * 1.2, seed + 2, 3); n, b, c = grown(X + wx, Y + wy, w, h, seed, jitter); r = np.random.default_rng(seed + 5).normal(size=(n.max() + 1, 4)).clip(-2, 2); dx, dy = X - c[..., 0], Y - c[..., 1]; q = np.hypot(dx * h / w, dy); dome = 1 - (q / (q + b)) ** worn
    a = 0.5 * r[n, 2]; over = np.stack([np.cos(a), np.sin(a)], -1); rim = unit(np.stack([-dy * w / h, dx * h / w], -1) + 1e-9); rim *= np.where((rim * over).sum(-1) < 0, -1, 1)[..., None]; k = smooth(0.95, 0.45, dome)[..., None]
    return -deep + deep * dome * (1 + 0.16 * r[n, 0]) + tilt * (r[n, 1] * dx + r[n, 2] * dy) * dome, np.concatenate([unit(rim * k + over * (1 - k) + 1e-9), 0 * dx[..., None]], -1), r[n, 3], dome


def masonry(name, w, h, seed, step=0.07, stone=(0.56, 0.32), rough=1.0, cut=None, **more):
    """A face of rough blocks laid in courses: from x = 0 to w and z = 0 to h, facing -y."""
    a, b = np.linspace(0, w, int(w / step) + 2), np.linspace(0, h, int(h / step) + 2); A, B = np.meshgrid(a, b, indexing='ij'); Z, _, tint, dome = setts(A + seed * 1.7, B + seed * 0.9, *stone, seed, 0.045 * rough, 0.03, 0.15, 4); Z = Z + 0.007 * rough * bumps(A, B, 0.16, seed) + 0.05 * rough * bumps(A, B, 2.2, seed + 3); d = lie(Z, a, b, 1.0, (1, 0.12), 0.7)
    return skin(name, 'stone', np.stack([A, -Z, B], -1), np.stack([d[..., 0], 0 * A, d[..., 1]], -1), None if cut is None else cut((A[:-1, :-1] + A[1:, 1:]) / 2, (B[:-1, :-1] + B[1:, 1:]) / 2), shade=(0.52 + 0.11 * tint) * smooth(0.1, 0.8, dome), **more)


def block(name, at, w, deep, h, seed, step=0.07, stone=(0.56, 0.32), faces='fblrt', **more):
    """A piece of wall with hard edges: front, back, left, right, top."""
    q = np.pi / 2; how = dict(f=(w, h, np.eye(3), (0, 0, 0)), b=(w, h, turn((0, 0, 1), 2 * q), (w, deep, 0)), l=(deep, h, turn((0, 0, 1), -q), (0, deep, 0)), r=(deep, h, turn((0, 0, 1), q), (w, 0, 0)), t=(w, deep, turn((1, 0, 0), -q), (0, 0, h)))
    return join(name, [put([masonry('', how[k][0], how[k][1], seed + i, step, stone, **more)], how[k][2], np.array(how[k][3], float) + np.array(at, float))[0] for i, k in enumerate(faces)])


def arm(name, at, side, reach=0.62):
    """The iron arm that holds a lantern over the lane: a bar, a stay below it, a hook. Gives also where the lantern hangs."""
    x, y, z = at; s = side; tip = v(x - s * reach, y, z); return [join(name, [rod('metal', [(x + s * 0.12, y, z), (x - s * reach * 0.5, y, z + 0.015), tip + v(-s * 0.03, 0, 0.0), tip + v(-s * 0.055, 0, 0.03), tip + v(-s * 0.035, 0, 0.055)], 0.0125, around=8, fine=0.03, shade=0.5), rod('metal', [(x + s * 0.05, y, z - 0.42), (x - s * reach * 0.25, y, z - 0.30), (x - s * reach * 0.62, y, z - 0.012)], 0.010, around=8, fine=0.03, shade=0.5), rod('metal', [tip, tip + v(0, 0, -0.035), tip + v(0.012, 0, -0.06), tip + v(0, 0, -0.075), tip + v(-0.012, 0, -0.062)], 0.005, around=6, fine=0.01, shade=0.5), rod('metal', [(x + s * 0.02, y, z - 0.52), (x + s * 0.02, y, z + 0.10)], 0.016, around=6, fine=0.05, shade=0.5)])], tip + v(0, 0, -0.07)


def alley(leave=(), long=47.0):
    """A narrow lane in London at night, 45 m deep, 3 m wide between the walls at its foot and hardly 2 m at the top: crooked timber houses that lean over it, cobbles, a gutter in the middle. The camera stands near y = 0.8 and looks to +y.
    Names: cobbles, water, cobbles far, water far, left 0 ..., right 0 ... (wall, frame, joists, floor, door), arm 0 to 2, sky. The lanterns hang at SPOTS['alley']['lanterns']."""
    out = []; level = -0.105
    for name, ys, n in (('', np.arange(-0.6, 4.61, 0.026), 132), (' far', rows(4.6, long, 0.013, 0.036), 82)):
        xs = np.linspace(-1.70, 1.70, n); X, Y = np.meshgrid(xs, ys, indexing='ij'); Z, run, tint, dome = setts(X, Y, 0.235, 0.185, 3, 0.048, 0.03, 0.15, 2.6); top = smooth(0.30, 0.80, dome); Z = Z + 0.045 * np.abs(X) - 0.075 * np.exp(-(X / 0.17) ** 2) + 0.030 * bumps(X, Y, 1.4, 4)
        out += [skin('cobbles' + name, 'stone', np.stack([X, Y, Z], -1), run, gloss=(0.09 * top.ravel(), 0.14), dry=((0.36 + 0.10 * tint) * top).ravel(), shade=0.3), pool('water' + name, xs, ys, np.where(np.abs(X) < 0.5, Z, 1), level, 3, (0, 1), (0.9, 0.14), 0.04)]
    r = np.random.default_rng(17)
    for s, name in ((-1, 'left'), (1, 'right')):
        y = -2.6 + (0.0 if s < 0 else -1.7); k = 0
        while y < long:
            wide = r.uniform(3.9, 5.6); near = max(0.28, 1 - max(y, 0) / 20); f = 1 / near; fine = dict(fine=0.27 * f, around=8 if near > 0.55 else 6); lean, x, h1, h2 = r.uniform(0.0, 0.065), 1.50 + r.uniform(-0.12, 0.30), r.uniform(2.20, 2.85), r.uniform(1.95, 2.45); jet = r.uniform(0.22, 0.55); a = r.uniform(0.7, wide - 1.9); door = (a, a + 0.86, 1.86); b = (a + wide * 0.5) % (wide - 1.4) + 0.5; window = (b, b + 0.62, 1.05, 1.62) if abs(b - a) > 1.1 else None; pale = r.choice([0.35, 0.55, 0.95]); walls, beams, floors = [], [], []
            for m, (z, h, out_, d, q) in enumerate(((0, h1, 0, door, window), (h1 + 0.16, h2, jet, None, (wide * r.uniform(0.3, 0.55),)), (h1 + h2 + 0.32, h2, jet * r.uniform(1.4, 1.8), None, None))):
                if m == 1: q = (q[0], q[0] + 0.75, 0.85, 1.50)
                R = turn((1, 0, 0), lean * (0.4 if m == 0 else 1.0)); at = (0, -out_, z); holes = tuple((*t[:2], *((-1, t[2]) if len(t) == 3 else t[2:])) for t in (d, q) if t); walls += put([daub('', wide, h, (r.uniform(0, 5), 1), 0.115 * f, 1.8, holes, light=pale, low=0.0 if m else -0.1, seed=int(r.integers(99)))], R, at); beams += put([frame('', wide, h, int(r.integers(999)), d, q, 0.17, rail=1.0 if m == 0 and k % 2 else None, bay=float(r.uniform(1.0, 1.5)), **fine)], R, at)
                if q: beams += put([planks('', q[1] - q[0], q[3] - q[2], int(r.integers(99)), 3, 0.12 * f, 8)], R @ turn((0, 0, 1), r.uniform(0, 0.25)), v(*at) + v(q[0], -0.05, q[2]))
                if m: beams += [wood('', [(q, -out_ + 0.6, z - 0.09), (q + r.normal(0, 0.01), -out_ - 0.09, z - 0.09)], 0.13, 0.13, 5 + int(q * 9), face=(0, 0, -1), fine=0.16 * f, around=8) for q in np.arange(0.12, wide, 0.46 if near > 0.6 else 0.9)]; floors.append(skin('', 'wood', np.stack(np.meshgrid(np.linspace(0, wide, 12), [-out_ - 0.02, -out_ + 0.6], [z], indexing='ij'), -1)[:, :, 0], (1, 0, 0), shade=0.25))
            q = wide + 0.3; back = skin('', 'dark', np.stack([*np.meshgrid([-0.15, 0, q - 0.3, q - 0.15], [0.0, 0.0], indexing='ij'), np.zeros((4, 2))], -1) + np.array([[(0, 0.6, -0.2), (0, 0.6, 8)], [(0, 0.10, -0.2), (0, 0.10, 8)], [(0, 0.10, -0.2), (0, 0.10, 8)], [(0, 0.6, -0.2), (0, 0.6, 8)]]), (0, 0, 1), shade=0.01)
            top = h1 + 2 * h2 + 0.3; roof = [thatch('', [(-0.05, -jet * 1.6 - 0.45, top), (wide / 2, -jet * 1.6 - 0.48, top - 0.05), (wide + 0.05, -jet * 1.6 - 0.45, top)], [(-0.05, 1.5, top + 2.4), (wide + 0.05, 1.5, top + 2.4)], 7 + k, 0.13 * f, 0.25 * f, 0.22, 0.08, 200)]
            R = turn((0, 0, 1), -s * np.pi / 2 + r.normal(0, 0.012)); at = v(s * x, y if s < 0 else y + wide, 0); house = [join(f'{name} {k} wall', walls), join(f'{name} {k} frame', beams), join(f'{name} {k} floor', floors), {**roof[0], 'name': f'{name} {k} roof'}, {**back, 'name': f'{name} {k} dark'}] + put([planks(f'{name} {k} door', 0.86, 1.82, 60 + k, 4, 0.16 * f, 8)], turn((0, 0, 1), 0.02), (door[0], 0.035, 0.03)); out += put(house, R, at); y += wide; k += 1
    out.append(sky('sky', (0, 90, 0), 70, 0, 80, 12, 2.0, 9.0))
    for i, (s, y) in enumerate(LANTERNS): out += arm(f'arm {i}', (s * 1.02, y, 3.45), s)[0]
    return given(out, leave)


LANTERNS = ((1, 8.0), (-1, 20.0), (1, 36.0))


def town_wall(leave=(), step=0.05):
    """The top of the town wall at night, seen from its foot. Its face stands at y = 0 and looks to -y, x from -9 to 7, the walk lies behind the battlements at z = 7.6; a round tower stands at the right.
    Names: wall, wall foot, walk, parapet, merlon 0 ..., slit ..., tower ..., sky (torn clouds with the moon behind them)."""
    r = np.random.default_rng(5); out = [masonry('wall foot', 16.0, 3.5, 3, 0.16), *put([masonry('wall', 16.0, 4.4, 4, step)], at=(0, 0, 3.5)), block('parapet', (0, -0.05, 7.84), 16.0, 0.55, 0.72, 11, 0.075), block('walk', (0, 0.4, 7.3), 16.0, 2.0, 0.30, 21, 0.12, (0.6, 0.5), 'tb'), block('ledge', (0, -0.16, 7.62), 16.0, 0.3, 0.17, 25, 0.05, (0.55, 0.30), 'ft')]; q = -0.75; k = 0
    while q < 15.6:
        w = r.uniform(1.25, 1.50); high = 1.02 if k != 4 else 0.52; x0, x1 = max(q, 0), min(q + w, 16.0); out += [block(f'merlon {k}', (x0, -0.05 + r.normal(0, 0.012), 8.55), x1 - x0, 0.55, high + r.normal(0, 0.025), 30 + 6 * k, 0.05, (0.46, 0.29)), block(f'merlon {k} cap', (x0 - 0.05, -0.13, 8.55 + high - 0.01), x1 - x0 + 0.10, 0.71, 0.11, 130 + 6 * k, 0.05, (0.52, 0.30))] if k != 4 else [block(f'merlon {k}', (x0, -0.05, 8.55), (x1 - x0) * 0.8, 0.55, high, 30 + 6 * k, 0.05, (0.46, 0.29))]
        if k % 2: out.append(skin(f'slit {k}', 'dark', np.stack(np.meshgrid(np.linspace(-0.035, 0.035, 3), np.linspace(0, 0.62, 12), [0.0], indexing='ij'), -1)[:, :, 0][..., [0, 2, 1]] + v((x0 + x1) / 2, -0.125, 8.72), (0, 0, 1), shade=0.01, casts=False))
        q += w + r.uniform(0.74, 0.88); k += 1
    a = np.linspace(-np.pi, 0.1, 150); z = np.concatenate([np.linspace(0, 4, 24), np.arange(4.05, 10.61, 0.05)]); A, C = np.meshgrid(a, z, indexing='ij'); Z, _, tint, dome = setts(A * 2.3 + 9, C, 0.56, 0.32, 8, 0.06, 0.03, 0.15, 4); Rr = 2.3 + 0.012 * (10.6 - C) + Z + 0.03 * bumps(A * 2.3, C, 1.8, 9) + 0.10 * smooth(9.75, 9.8, C) * smooth(10.02, 9.97, C); out.append(skin('tower', 'stone', np.stack([15.2 + Rr * np.cos(A), 1.5 + Rr * np.sin(A), C], -1), np.stack([-np.sin(A), np.cos(A), 0 * A], -1), shade=(0.52 + 0.11 * tint) * smooth(0.1, 0.8, dome)))
    for i, b in enumerate(np.linspace(-np.pi + 0.16, 0.1, 6)):
        m = block(f'tower merlon {i}', (0, 0, 10.55), 0.98, 0.5, 1.0, 230 + 6 * i, 0.05, (0.46, 0.29)); p = m['p']; t = (p[:, 0] - 0.49) / 2.36 + b; d = 2.36 - p[:, 1]; m['p'] = np.stack([15.2 + d * np.cos(t), 1.5 + d * np.sin(t), p[:, 2]], 1); m['run'] = np.stack([-np.sin(t), np.cos(t), 0 * t], 1); out.append(m)
    return given(put(out, at=(-9, 0, 0)) + [sky('sky', (45, 60, 0), 260, 0, 100, 9, 1.7, 11.0)], leave)


def cobbles_close(leave=(), step=0.0046):
    """1.5 x 1.2 m of old wet cobbles, seen from 40 cm above: x from -0.75 to 0.75, y from -0.6 to 0.6. Water stands in the joints. The hand lies at SPOTS['cobbles_close']['hand']."""
    xs, ys = np.arange(-0.75, 0.7501, step), np.arange(-0.60, 0.6001, step); X, Y = np.meshgrid(xs, ys, indexing='ij'); Z, run, tint, dome = setts(X, Y, 0.145, 0.108, 7, 0.050, 0.08, 0.22, 6); B = lambda size, seed, o=4: bumps(X, Y, size, seed, o); Z += dome * (0.0050 * B(0.070, 2) + 0.0016 * B(0.018, 3, 3) - 0.0055 * smooth(0.65, 1.3, B(0.045, 5, 3)) - 0.003 * (np.abs(B(0.11, 9, 3)) < 0.035)) + 0.010 * B(0.55, 4); Z += (1 - dome) * 0.004 * B(0.03, 6)
    level = -0.032; out = [skin('cobbles', 'stone', np.stack([X, Y, Z], -1), run, gloss=(0.22, 0.16), dry=((0.40 + 0.06 * tint) * (0.55 + 0.45 * dome)).ravel(), shade=0.4), pool('water', xs, ys, Z, level, 2, gloss=(1.0, 0.45))]; return given(out, leave)


SPOTS = dict(
    home=dict(hearth=v(*HEARTH, 0.07), pot=v(HEARTH[0] + 0.10, HEARTH[1] + 0.08, 0.135), table=v(1.45, -1.36, 0.762), door=v(1.60, 0.0, 0.0), goat=v(-2.05, -2.0, 0.0), hurdle=v(-1.60, -2.0, 0.98), post=v(-1.02, -2.42, 0.0), nail=v(-0.88, -2.42, 1.52)),
    yard=dict(door=v(-1.58, 0.0, 0.0), window=v(1.10, -0.10, 1.24), trough=v(1.75, -0.95, 0.52), kneel=v(-0.9, -2.2, 0.0), rider=v(1.4, -3.3, 0.0), carriage=v(-3.0, -3.6, 0.0)),
    mud_close=dict(horse=v(0.18, -0.24, 0.0), hand=v(0.05, -0.38, 0.0)),
    village=dict(well=v(1.75, 14.0, 0.75), doors=[v(-3.23, 6.80, 0.05), v(3.85, 13.80, 0.05)], people=[v(-1.9, 6.2, 0), v(1.9, 7.4, 0), v(0.75, 13.4, 0), v(-1.2, 11.5, 0), v(0.6, 19.0, 0), v(2.6, 25.0, 0)]),
    alley=dict(lanterns=[arm('', (s * 1.02, y, 3.45), s)[1] for s, y in LANTERNS], people=[v(-0.7, 6.0, 0), v(0.6, 14.0, 0)]),
    town_wall=dict(top=v(-2.0, 0.2, 8.56), walk=v(-2.0, 1.4, 7.60)),
    cobbles_close=dict(hand=v(-0.12, -0.12, 0.0), horse=v(0.20, -0.05, 0.0)))

VIEWS = dict(
    home=dict(eye=dict(at=(2.35, -4.6, 1.5), to=(-0.6, -1.7, 0.72), lens=54), lamps=[dict(at=(-0.33, -2.17, 0.42), power=1.7, size=0.12)], look=dict(black=0.20, white=0.62)),
    home_table=dict(eye=dict(at=(-1.15, -4.7, 1.55), to=(0.95, -0.9, 0.85), lens=52), lamps=[dict(at=(-0.33, -2.17, 0.42), power=1.7, size=0.12), dict(at=(1.05, -1.42, 1.02), power=0.9, size=0.03)], look=dict(black=0.20, white=0.62)),
    yard=dict(eye=dict(at=(1.7, -7.9, 1.55), to=(-0.35, -0.5, 1.15), lens=56), lamps=[dict(at=(-0.3, -2.5, 1.35), power=5.0, size=0.06)], look=dict()),
    yard_moon=dict(eye=dict(at=(1.7, -7.9, 1.55), to=(-0.35, -0.5, 1.15), lens=56), lamps=[dict(to=(0.80, 0.42, -0.62), power=1.6, middle=(0, -3, 0), wide=16)], look=dict()),
    mud_close=dict(eye=dict(at=(0.0, -0.80, 0.80), to=(0, -0.04, 0), lens=48), lamps=[dict(to=(0.34, -0.70, -0.60), power=2.0, middle=(0, 0, 0), wide=2)], look=dict()),
    village=dict(eye=dict(at=(0.6, -1.0, 1.5), to=(1.2, 14, 1.9), lens=54), lamps=[dict(to=(-0.20, -1, -0.16), power=2.4, middle=(4, 20, 0), wide=90, detail=3000), dict(at=(8, 58, 3), power=9000, open=((0, 1, 0.3), 75, 85), rim=0)], look=dict(fill=0.16)),
    alley=dict(eye=dict(at=(-0.45, 0.8, 1.25), to=(0.12, 14, 2.1), lens=48), lamps=[dict(at=(0.40, 8.0, 3.2), power=7, size=0.06), dict(at=(-0.40, 20.0, 3.2), power=9, size=0.06), dict(at=(0.40, 36.0, 3.2), power=12, size=0.06), dict(at=(3, 70, 30), power=3000, open=((0, 1, 0.1), 80, 88), rim=0)], look=dict()),
    town_wall=dict(eye=dict(at=(-5.0, -12.0, 1.5), to=(0.4, 0.5, 8.3), lens=44), lamps=[dict(to=(-0.84, 0.36, -0.40), power=1.7, middle=(0, 0, 7), wide=26), dict(at=(16, 44, 30), power=9000, open=((0, 1, 0.0), 80, 88), rim=0)], look=dict()),
    cobbles_close=dict(eye=dict(at=(0, -0.95, 0.40), to=(0, -0.30, 0), lens=52), lamps=[dict(to=(0.35, -0.85, -0.50), power=1.6, middle=(0, 0, 0), wide=2.4)], look=dict()))
