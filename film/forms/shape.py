"""Tools to build things out of solid forms: hewn wood, turned bowls, bent rods, grids, melted flesh, hair and fur."""
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
for d in ('../ink', '../shadow'): sys.path.insert(0, os.path.join(HERE, d))
import room
import bodies
from bodies import hand, scatter
from room import clouds
from solid import form, moved, normals, smooth, turn, unit
v = lambda *a: np.array(a, float)


class Flesh(bodies.Flesh):
    """Round cones melted into one skin that looks outwards (for a shadow alone it did not matter)."""
    def skin(self, rough=0.0, seed=1): p, t = super().skin(rough, seed); return p, t[:, ::-1]


def of(m, kind, **more): return form(kind, m['p'], m['q'] if 'q' in m else m['t'], m['run'], **more)


def beam(pts, wide, thick, seed, kind='wood', face=(0, -1, 0), rough=1.0, **more):
    """Hewn wood through the points `pts`: bent as it grew, with the marks of the axe. `face`: where its broad side looks."""
    L = np.linalg.norm(np.diff(np.array(pts, float), axis=0), axis=1).sum(); return of(room.timber(pts, wide, thick, seed, face, step=max(0.012, L / 160), hewn=rough, around=32), kind, **more)


def lathe(kind, outline, seed=1, **more): return of(room.turned(outline, seed), kind, **more)


def grid(kind, P, run=(1, 0, 0), **more):
    """A sheet of points (n, m, 3)."""
    return of(room.sheet(np.asarray(P, float), np.asarray(run, float)), kind, **more)


def rod(kind, path, r, around=14, lengthwise=True, close=True, fine=None, **more):
    """A round rod, rope, strap or limb along a path. `r`: one radius or one for every point. `fine`: metres from ring to ring."""
    path = np.asarray(path, float); r = np.broadcast_to(np.asarray(r, float), len(path)); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); n = max(3, int(s[-1] / (fine or max(r.max() * 0.7, 0.004)))) if len(path) > 2 or fine else max(3, int(s[-1] / max(r.max() * 1.5, 0.004)))
    from scipy.interpolate import PchipInterpolator
    u = np.linspace(0, s[-1], min(n, 900)); c = np.stack([PchipInterpolator(s, path[:, k])(u) for k in range(3)], 1); R = np.interp(u, s, r); d = unit(np.gradient(c, axis=0)); a = v(0.13, 0.22, 0.97) if abs(d[0, 2]) < 0.9 else v(0.95, 0.2, 0.1); N = []
    for q in d: a = unit(a - q * (a @ q)); N.append(a)
    N = np.array(N); B = np.cross(d, N); w = np.linspace(0, 2 * np.pi, around + 1)
    if close: c = np.concatenate([c[:1], c, c[-1:]]); R = np.concatenate([[1e-5], R, [1e-5]]); d, N, B = (np.concatenate([q[:1], q, q[-1:]]) for q in (d, N, B))
    P = c[:, None] + R[:, None, None] * (N[:, None] * np.cos(w)[None, :, None] + B[:, None] * np.sin(w)[None, :, None]); run = np.repeat(d[:, None], around + 1, 1) if lengthwise else -N[:, None] * np.sin(w)[None, :, None] + B[:, None] * np.cos(w)[None, :, None]
    return grid(kind, P, run, **more)


def melted(kind, flesh, rough=0.0, seed=1, across=False, **more):
    """Flesh melted into one skin; the strokes run along the bones, or across them."""
    p, t = flesh.skin(rough, seed); best, run = np.full(len(p), 1e9), np.zeros_like(p)
    for a, ra, b, rb, k, f, by in flesh.items:
        ab = b - a; u = np.clip(((p - a) @ ab) / max(ab @ ab, 1e-9), 0, 1); d = np.linalg.norm(p - a - u[:, None] * ab, axis=1) - (ra + (rb - ra) * u); w = d < best; best[w] = d[w]; run[w] = unit(ab)
    if across: run = np.cross(normals(p, t), run)
    return form(kind, p, t, run, **more)


def hairy(f, count, length, lie=None, stand=0.35, bend=0.25, where=None, seed=1, wide=1.6, many=1.0):
    """Grow hair on a form: it lies along the form's run (or `lie`), stands off by `stand` and hangs by `bend`. `where`: a function of (points, normals) that says yes or no, or how long it is there."""
    p, n = f['p'], f.get('n', normals(f['p'], f['t'])); r = np.random.default_rng(seed); t = f['t']; a = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); k = r.choice(len(t), count, p=a / a.sum()); u, w = r.random((2, count)); q = u + w > 1; u[q], w[q] = 1 - u[q], 1 - w[q]; mix = lambda x: x[t[k, 0]] * (1 - u - w)[:, None] + x[t[k, 1]] * u[:, None] + x[t[k, 2]] * w[:, None]
    P, N, L = mix(p), unit(mix(n)), unit(mix(f['run'] if lie is None else np.broadcast_to(np.asarray(lie, float), p.shape))); long = length * r.uniform(0.6, 1.3, count)
    if where is not None: g = np.asarray(where(P, N), float); ok = g > 0.02; P, N, L, long = P[ok], N[ok], L[ok], (long * g)[ok]
    d = unit(unit(L - N * (L * N).sum(1, keepdims=True)) + N * stand + r.normal(0, 0.13, P.shape)); s = np.linspace(0, 1, 5)[None, :, None]; l = long[:, None, None]
    return {**f, 'hairs': P[:, None] + d[:, None] * s * l + v(0, 0, -1) * bend * l * s ** 2, 'wide': wide, 'many': many}


def ground(kind, x0, x1, y0, y1, step=0.03, lump=0.02, size=0.5, seed=1, height=None, run=(1, 0, 0), **more):
    """A piece of ground; `height`: a function of x and y in metres that is added."""
    X, Y = np.meshgrid(np.arange(x0, x1 + step, step), np.arange(y0, y1 + step, step), indexing='ij'); Z = lump * clouds(X.shape, size / step, np.random.default_rng(seed), octaves=4)
    if height is not None: Z = Z + height(X, Y)
    return grid(kind, np.stack([X, Y, Z], -1), run, **more)


def named(name, forms):
    """Give every form of a thing its own name, so that its strokes are kept from drawing to drawing."""
    return [{**f, 'name': f"{name} {f.get('name', i)}"} for i, f in enumerate(forms)]


def put(forms, R=None, at=(0, 0, 0), size=1.0):
    """Turn and move a whole thing, its hairs too."""
    R = np.eye(3) if R is None else np.asarray(R, float); out = []
    for f in forms:
        g = moved(f, R, at, size)
        if 'n' in f: g['n'] = f['n'] @ R.T
        for k in ('hairs', 'marks'):
            if k in f: g[k] = f[k] @ R.T * size + np.asarray(at, float)
        out.append(g)
    return out
