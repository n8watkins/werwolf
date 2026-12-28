"""The animals: a lord's riding horse, a thin goat, a hen with tied legs, a hooded hawk.

Each is grown once in rest: its outlines section by section, the muscles over them, all melted into one skin. Every piece
knows its bone, so the skin then only bends with the bones. The points and triangles stay the same from drawing to drawing.
"""
from functools import lru_cache
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import breadth_first_order, connected_components
from skimage.measure import marching_cubes
from shape import form, grid, hairy, named, rod, smooth, turn, unit, v


# ---- Flesh with bones -----------------------------------------------------------------------------------
@njit(cache=True, fastmath=True)
def _cone(q, a, ra, b, rb):
    out = np.empty(len(q)); ab = b - a; l2 = max(ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2, 1e-12)
    for i in range(len(q)):
        x, y, z = q[i, 0] - a[0], q[i, 1] - a[1], q[i, 2] - a[2]; t = min(1.0, max(0.0, (x * ab[0] + y * ab[1] + z * ab[2]) / l2)); out[i] = np.sqrt((x - ab[0] * t) ** 2 + (y - ab[1] * t) ** 2 + (z - ab[2] * t) ** 2) - ra - (rb - ra) * t
    return out


@njit(cache=True, fastmath=True)
def _section(x, y, z, U, S, up, down, w, egg, e):
    s = abs(x * S[0] + y * S[1] + z * S[2]); u = x * U[0] + y * U[1] + z * U[2]; h = up if u > 0 else down; w = w * (1 - egg * min(1.0, max(-1.0, u / h))); r = np.sqrt(s * s + u * u)
    if r < 1e-6: return -min(w, h)
    return r - r / ((s / w) ** e + (abs(u) / h) ** e) ** (1 / e)


@njit(cache=True, fastmath=True)
def _loft(q, C, U, S, T, g):
    """How far points are from a body given by its sections; also where along it the nearest one is."""
    out, at = np.empty(len(q)), np.empty(len(q)); n = len(C)
    for i in range(len(q)):
        best = 1e9; where = 0.0; d1 = (q[i, 0] - C[0, 0]) * T[0, 0] + (q[i, 1] - C[0, 1]) * T[0, 1] + (q[i, 2] - C[0, 2]) * T[0, 2]
        if d1 < 0: d = _section(q[i, 0] - C[0, 0], q[i, 1] - C[0, 1], q[i, 2] - C[0, 2], U[0], S[0], g[0, 0], g[0, 1], g[0, 2], g[0, 3], g[0, 4]); best = np.sqrt(max(d, 0.0) ** 2 + d1 * d1)
        for j in range(n - 1):
            d0 = d1; d1 = (q[i, 0] - C[j + 1, 0]) * T[j + 1, 0] + (q[i, 1] - C[j + 1, 1]) * T[j + 1, 1] + (q[i, 2] - C[j + 1, 2]) * T[j + 1, 2]
            if d0 < 0 or d1 > 0: continue
            t = d0 / max(d0 - d1, 1e-12); k = 1 - t; c = C[j] * k + C[j + 1] * t; d = _section(q[i, 0] - c[0], q[i, 1] - c[1], q[i, 2] - c[2], U[j] * k + U[j + 1] * t, S[j] * k + S[j + 1] * t, g[j, 0] * k + g[j + 1, 0] * t, g[j, 1] * k + g[j + 1, 1] * t, g[j, 2] * k + g[j + 1, 2] * t, g[j, 3] * k + g[j + 1, 3] * t, g[j, 4] * k + g[j + 1, 4] * t)
            if d < best: best = d; where = j + t
        if d1 > 0:
            d = _section(q[i, 0] - C[-1, 0], q[i, 1] - C[-1, 1], q[i, 2] - C[-1, 2], U[-1], S[-1], g[-1, 0], g[-1, 1], g[-1, 2], g[-1, 3], g[-1, 4]); d = np.sqrt(max(d, 0.0) ** 2 + d1 * d1)
            if d < best: best = d; where = n - 1.0
        out[i] = best; at[i] = where
    return out, at


@njit(cache=True, fastmath=True)
def _belly(q, P, w):
    """How near points are to the middle line of a muscle: 1 on it, 0 at its edge; also where along it."""
    out, at = np.zeros(len(q)), np.zeros(len(q))
    for i in range(len(q)):
        for j in range(len(P) - 1):
            ax, ay, az = P[j + 1, 0] - P[j, 0], P[j + 1, 1] - P[j, 1], P[j + 1, 2] - P[j, 2]; x, y, z = q[i, 0] - P[j, 0], q[i, 1] - P[j, 1], q[i, 2] - P[j, 2]; t = min(1.0, max(0.0, (x * ax + y * ay + z * az) / (ax * ax + ay * ay + az * az))); r = w[j] * (1 - t) + w[j + 1] * t; c = 1 - ((x - ax * t) ** 2 + (y - ay * t) ** 2 + (z - az * t) ** 2) / (r * r)
            if c > out[i]: out[i] = c; at[i] = j + t
    return out, at


class Meat:
    """Cones and lofts that melt into one skin, and muscles that lift it. `dig`: such a piece takes away instead. `bone`: what a piece moves with."""
    def __init__(self): self.items, self.bones, self.bellies = [], [], []

    def _bone(self, b):
        if b not in self.bones: self.bones.append(b)
        return self.bones.index(b)

    def cone(self, bone, a, ra, b, rb, k=0.03, dig=False):
        a, b = v(*a), v(*b); pad = max(ra, rb); self.items.append(dict(cone=(a, float(ra), b, float(rb)), k=k, dig=dig, bone=self._bone(bone), lo=np.minimum(a, b) - pad, hi=np.maximum(a, b) + pad, run=unit(b - a))); return self

    def both(self, bone, a, ra, b, rb, k=0.03, **how):
        """The same on the left (+y) and on the right; a bone named with a dot at the end gets L or R."""
        for s, q in ((1, 'L'), (-1, 'R')): self.cone(bone + q if bone.endswith('.') else bone, v(a[0], a[1] * s, a[2]), ra, v(b[0], b[1] * s, b[2]), rb, k, **how)
        return self

    def loft(self, rows, k=0.03, fall=0.0):
        """A body through sections. A row: (bone, one edge, the other edge, half its width, how far from the first edge it is widest, how much narrower it is at the first edge, exponent)."""
        rows = [tuple(r) + (0.5, 0.0, 2.0)[len(r) - 4:] for r in rows]; A, B = np.array([r[1] for r in rows], float), np.array([r[2] for r in rows], float); m = np.array([r[4] for r in rows]); M = (A + B) / 2; s = np.concatenate([[0], np.cumsum(np.maximum(np.linalg.norm(np.diff(M, axis=0), axis=1), 1e-4))]); n = 7 * (len(rows) - 1) + 1; u = np.interp(np.linspace(0, len(rows) - 1, n), np.arange(len(rows)), s)
        W = np.zeros((len(rows), 40)); W[np.arange(len(rows)), [self._bone(r[0]) for r in rows]] = 1; go = lambda x: PchipInterpolator(s, x)(u); A, B, m, g = go(A), go(B), go(m)[:, None], go(np.array([r[3:4] + r[5:] for r in rows])); W = np.stack([np.interp(u, s, w) for w in W.T], 1); W = W * W * (3 - 2 * W); C = A + (B - A) * m; U = unit(A - B); d = unit(np.gradient(C, axis=0)); S = unit(np.cross(U, d)); S *= np.where(S[:, 1:2] < 0, -1, 1); T = np.cross(S, U); T *= np.where((T * d).sum(1, keepdims=True) < 0, -1, 1)
        g = np.concatenate([np.linalg.norm(A - C, axis=1)[:, None], np.linalg.norm(B - C, axis=1)[:, None], g], 1); pad = g[:, 2].max() * 1.4; run = unit(T + fall * v(0, 0, -1)); self.items.append(dict(loft=tuple(np.ascontiguousarray(x) for x in (C, U, S, T, g)), k=k, dig=False, W=W, run=run, lo=np.minimum(A, B).min(0) - v(0.01, pad, 0.01), hi=np.maximum(A, B).max(0) + v(0.01, pad, 0.01))); return self

    def muscle(self, bone, path, wide, lift, y=0.45, mirror=True, sharp=2.0, ends=0.35):
        """A belly that lifts the skin along a path, or with a `lift` below nought a furrow. The path is given in (x, z), then it lies on the outer side as seen from `y`, or in (x, y, z)."""
        q = np.array([(p[0], y, p[1]) if len(p) == 2 else p for p in path], float); s = np.linspace(0, len(q) - 1, 21); q = np.stack([PchipInterpolator(np.arange(len(q)), c)(s) if len(q) > 2 else np.interp(s, np.arange(len(q)), c) for c in q.T], 1); keep, self.bellies = self.bellies, []
        q = self.onto(self.from_side(q) if len(path[0]) == 2 else q)[0]; self.bellies = keep; b = np.sin(np.linspace(0.08, 0.92, 21) * np.pi) ** 0.7
        for sgn, side in ((1, 'L'), (-1, 'R'))[:2 if mirror else 1]: self.bellies.append(dict(line=(q * v(1, sgn, 1), wide * (ends + (1 - ends) * b)), lift=lift * b, sharp=sharp, bone=None if bone is None else self._bone(bone + side if bone.endswith('.') else bone)))
        return self

    @staticmethod
    def _d(m, q): return (_cone(q, *m['cone']), None) if 'cone' in m else _loft(q, *m['loft'])

    @staticmethod
    def _melt(old, d, m): k = m['k']; s = -1 if m['dig'] else 1; old = old * s; h = np.clip(0.5 + 0.5 * (old - d) / k, 0, 1); return s * (old * (1 - h) + d * h - k * h * (1 - h))

    def _lift(self, q, up, down):
        for m in self.bellies: c, t = _belly(q, *m['line']); h = c ** m['sharp'] * np.interp(t, np.arange(21), m['lift']); (np.maximum if m['lift'][10] > 0 else np.minimum)(*((up, h, up) if m['lift'][10] > 0 else (down, h, down)))
        return up + down

    def far(self, q):
        """How far points are from the skin."""
        out = np.full(len(q), 9.0)
        for m in self.items: out = self._melt(out, self._d(m, q)[0], m)
        return out - self._lift(q, np.zeros(len(q)), np.zeros(len(q)))

    def normal(self, q, e=0.0015): return unit(np.stack([self.far(q + d) - self.far(q - d) for d in np.eye(3) * e], 1))

    def onto(self, q, off=0.0, rounds=4):
        """Points moved onto the skin, `off` metres above it, and which way the skin looks there."""
        q = np.array(q, float)
        for _ in range(rounds): n = self.normal(q); q = q - n * (self.far(q) - off)[:, None]
        return q, n

    def from_side(self, q):
        """Points far out on the left, moved straight in until they lie on the skin."""
        q = np.array(q, float)
        for _ in range(40): q[:, 1] = np.maximum(q[:, 1] - 0.8 * self.far(q), 0.0)
        return q

    def grow(self, step, lo=None, hi=None):
        """The skin as points, triangles and normals. With `lo`, `hi` only what lies in this box."""
        a, b = np.min([m['lo'] for m in self.items if not m['dig']], 0) - 0.04, np.max([m['hi'] for m in self.items if not m['dig']], 0) + 0.04; cut = b if hi is None else np.asarray(hi, float)
        a, b = (a if lo is None else np.maximum(a, lo)), np.minimum(b, cut); n = np.ceil((b - a) / step - 1e-6).astype(int) + 1; a = np.where(b == cut, b - (n - 1) * step, a); ax = [a[i] + np.arange(n[i]) * step for i in range(3)]; F, up, down = np.full(n, 0.2), np.zeros(n), np.zeros(n)
        def inside(lo, hi, pad): s = tuple(slice(int(np.clip((lo[i] - pad - a[i]) / step, 0, n[i])), int(np.clip((hi[i] + pad - a[i]) / step + 2, 0, n[i]))) for i in range(3)); X = np.stack(np.meshgrid(*(ax[i][s[i]] for i in range(3)), indexing='ij'), -1); return s, X.reshape(-1, 3), X.shape[:3]
        for m in self.items:
            s, X, S = inside(m['lo'], m['hi'], m['k'] + 0.03)
            if len(X): F[s] = self._melt(F[s], self._d(m, X)[0].reshape(S), m)
        for m in self.bellies:
            s, X, S = inside(m['line'][0].min(0), m['line'][0].max(0), m['line'][1].max())
            if len(X): keep, self.bellies = self.bellies, [m]; h = self._lift(X, np.zeros(len(X)), np.zeros(len(X))).reshape(S); self.bellies = keep; up[s], down[s] = np.maximum(up[s], h), np.minimum(down[s], h)
        F = F - up - down; F[np.abs(F) < 0.28 * step] = 0; p, t, _, _ = marching_cubes(F.astype(np.float32), 0.0, spacing=(1,) * 3)          # points close to a corner of the grid go there and fall together: fewer, better triangles
        _, first, new = np.unique(np.round(p * 1000).astype(np.int64), axis=0, return_index=True, return_inverse=True); p, t = p[first] * step + a, new.ravel()[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        _, part = connected_components(coo_matrix((np.ones(len(t) * 2), (t[:, :2].ravel(), t[:, 1:].ravel())), (len(p),) * 2), directed=False); t = t[part[t[:, 0]] == np.bincount(part[t[:, 0]]).argmax()]; use = np.unique(t); new = np.full(len(p), -1); new[use] = np.arange(len(use)); p, t = p[use], new[t]; N = self.normal(p); back = N * self.far(p).clip(-0.5 * step, 0.5 * step)[:, None]
        if lo is not None or hi is not None: back[(np.abs(p - a) < 1e-6).any(1) | (np.abs(p - b) < 1e-6).any(1)] *= v(0, 1, 1)
        p = p - back; return p, t, self.normal(p)

    def weigh(self, q, soft=0.022):
        """How much every point goes with every bone."""
        W = np.zeros((len(q), len(self.bones))); D = [self._d(m, q) if not m['dig'] else None for m in self.items]; low = np.min([d[0] for d in D if d], 0)
        for m, d in zip(self.items, D):
            if not d: continue
            c = np.exp(-(d[0] - low) / soft)
            if 'cone' in m: W[:, m['bone']] += c
            else: j = np.minimum(d[1].astype(int), len(m['W']) - 2); f = (d[1] - j)[:, None]; W += c[:, None] * (m['W'][j] * (1 - f) + m['W'][j + 1] * f)[:, :W.shape[1]]
        W /= W.sum(1, keepdims=True)
        for m in self.bellies:
            if m['bone'] is not None: c = smooth(0, 1, 1.6 * _belly(q, *m['line'])[0])[:, None]; W *= 1 - c; W[:, m['bone']] += c[:, 0]
        return W

    def way(self, q, t, n, soft=0.006):
        """The way the muscles run at points of the skin, laid flat, without jumps from one point to the next."""
        D = [self._d(m, q) if not m['dig'] else None for m in self.items]; low = np.min([d[0] for d in D if d], 0); first = [i for i, d in enumerate(D) if d]; ways = [np.broadcast_to(self.items[i]['run'], q.shape) if 'cone' in self.items[i] else self.items[i]['run'][np.round(D[i][1]).astype(int)] for i in first]; much = [np.exp(-(D[i][0] - low) / soft) for i in first]
        for m in self.bellies: c, at = _belly(q, *m['line']); ways.append(unit(np.gradient(m['line'][0], axis=0))[np.round(at).astype(int)]); much.append(5 * c * min(1, abs(m['lift'][10]) / 0.008))
        much = np.array(much); main = np.take_along_axis(np.array(ways), much.argmax(0)[None, :, None], 0)[0]; R = np.zeros_like(q)
        for w, c in zip(ways, much): R += w * (c * np.where((w * main).sum(1) < 0, -1, 1))[:, None]
        R = unit(R - n * (R * n).sum(1, keepdims=True)); G = coo_matrix((np.ones(len(t) * 2), (t[:, :2].ravel(), t[:, 1:].ravel())), (len(q),) * 2).tocsr(); left = np.ones(len(q), bool)
        while left.any():
            o, before = breadth_first_order(G, np.nonzero(left)[0][0], directed=False); left[o] = False; _same_way(R, o, before)
        return R


@njit(cache=True)
def _same_way(R, order, before):
    for i in order[1:]:
        if R[i] @ R[before[i]] < 0: R[i] = -R[i]


class Beast:
    """What grew on one Meat, in rest: forms that go with its bones."""
    def __init__(self, meat): self.meat, self.parts = meat, []

    def add(self, name, f, bone=None, at=None):
        """Bone: all of it goes with one bone. `at`: points (one for each point of the form) whose weights it takes; else its own."""
        m = self.meat; own = lambda q: np.eye(len(m.bones))[np.full(len(q), m._bone(bone))] if bone else m.weigh(q)
        if bone: m._bone(bone)
        self.parts.append((dict(f, name=name), own(f['p'] if at is None else at), own(f['hairs'][:, 0]) if 'hairs' in f else None)); return self

    def hair(self, name, L, r, bone=None, kind='hair', **how):
        """Locks along the paths L; each goes with its root."""
        f = locks(kind, L, r, **how); return self.add(name, f, bone, np.repeat(L[:, 0], len(f['p']) // len(L), 0))

    def pose(self, moves, **more):
        """`moves`: for a bone how it turns and where a point of it goes: (R, from, to). A bone that is not named goes with the first one."""
        B = self.meat.bones; still = moves.get(B[0], (np.eye(3), v(0, 0, 0), v(0, 0, 0))); M = [moves.get(b, still) for b in B]; A = np.array([m[0] for m in M]).reshape(len(B), 9); c = np.array([m[2] - m[0] @ m[1] for m in M]); out = []
        for f, W, H in self.parts:
            W = np.pad(W, ((0, 0), (0, len(B) - W.shape[1]))); T = (W @ A).reshape(-1, 3, 3); go = lambda x: np.einsum('nij,nj->ni', T, x); g = {**f, **more, 'p': go(f['p']) + W @ c, 'run': go(f['run'])}
            if 'n' in f: g['n'] = unit(go(f['n']))
            if H is not None: H = np.pad(H, ((0, 0), (0, len(B) - H.shape[1]))); g['hairs'] = np.einsum('nij,nkj->nki', (H @ A).reshape(-1, 3, 3), f['hairs']) + (H @ c)[:, None]
            out.append(g)
        return out


def between(a, b, c, d):
    """The least turn that brings the way from a to b into the way from c to d."""
    x, y = unit(b - a), unit(d - c); n = np.cross(x, y); s = np.linalg.norm(n); return np.eye(3) if s < 1e-9 else turn(n / s, np.arctan2(s, x @ y))


def reach(a, c, l1, l2, way):
    """The joint between two bones that reach from a to c; it points to `way`."""
    d = c - a; D = min(np.linalg.norm(d), (l1 + l2) * 0.9995); u = unit(d); x = (l1 ** 2 - l2 ** 2 + D * D) / (2 * D); return a + u * x + unit(way - u * (way @ u)) * np.sqrt(max(l1 ** 2 - x * x, 0))


def slab(kind, P, thick, run=(1, 0, 0), **more):
    """A sheet of points (n, m, 3) with a thickness and hard edges."""
    P = np.asarray(P, float); N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))); Q = P - N * thick; rim = lambda a, b: np.stack([a, (a + b) / 2, b]); S = [P, Q[::-1]] + [rim(*x) for x in ((Q[0], P[0]), (P[-1], Q[-1]), (P[:, 0], Q[:, 0]), (Q[:, -1], P[:, -1]))]; f = [grid(kind, x, run) for x in S]; k = np.cumsum([0] + [len(g['p']) for g in f]); return form(kind, np.concatenate([g['p'] for g in f]), np.concatenate([g['t'] + a for g, a in zip(f, k)]), np.concatenate([g['run'] for g in f]), **more)


def strap(kind, q, n, wide, thick=0.004, **more):
    """A leather strap through points, lying flat with its outer side to `n`."""
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); u = np.linspace(0, s[-1], max(4, int(s[-1] / 0.022))); q, n = (np.stack([PchipInterpolator(s, x)(u) for x in y.T], 1) for y in (q, n)); d = unit(np.gradient(q, axis=0)); n = unit(n - d * (n * d).sum(1, keepdims=True)); e = np.cross(d, n) * wide / 2; o = n * thick
    P = np.stack([q - e, q - e + o * 0.8, q + o, q + e + o * 0.8, q + e, q, q - e], 1); return grid(kind, P, np.repeat(d[:, None], 7, 1), **more)


def fall(m, root, d, long, heavy=0.35, off=0.004, steps=9, wave=0.0, seed=1):
    """Locks that grow out of `root` along `d`, sink with their weight and slide down over the skin: (locks, steps, 3)."""
    r = np.random.default_rng(seed); q = np.array(root, float); d = unit(np.array(d, float)); step = np.broadcast_to(long, len(q))[:, None] / (steps - 1); out = [q]; f = r.uniform(0, 6.3, (len(q), 3)); w = r.uniform(0.7, 1.3, (len(q), 1))
    for i in range(1, steps):
        d = unit(d + heavy * v(0, 0, -1) + wave * np.sin(f + i * 1.3 * w)); q = q + d * step; k = m.far(q); n = m.normal(q); q = q + n * np.maximum(off * (0.3 + 0.7 * i / steps) - k, 0)[:, None]; out.append(q)
    return np.stack(out, 1)


def locks(kind, L, r, flat=0.55, around=4, hairs=0, loose=0.006, wide=1.6, seed=1, **more):
    """Locks of hair as thin tapered bodies along the paths L (locks, steps, 3), `r` thick at the root, with single hairs over them."""
    n, k = L.shape[:2]; d = unit(np.gradient(L, axis=1)); a = unit(np.cross(d, v(0.3, 0.2, 1.0) + 1e-6)); b = np.cross(d, a); s = np.linspace(0, 1, k); R = np.broadcast_to(np.asarray(r, float), n)[:, None] * (np.minimum(1, 0.5 + 3 * s) * (1 - s) ** 0.6 + 0.04)[None]; w = np.linspace(0, 2 * np.pi, around, endpoint=False); rnd = np.random.default_rng(seed)
    P = L[:, :, None] + R[..., None, None] * (a[:, :, None] * np.cos(w)[None, None, :, None] + flat * b[:, :, None] * np.sin(w)[None, None, :, None]); i = np.arange(n * k * around).reshape(n, k, around); j = np.roll(i, -1, 2); T = np.stack([i[:, :-1], j[:, :-1], j[:, 1:], i[:, 1:]], -1).reshape(-1, 4); f = form(kind, P.reshape(-1, 3), T, np.repeat(d.reshape(-1, 3), around, 0), **more)
    if hairs: m = rnd.integers(0, n, hairs); x = np.linspace(0, 1, 5)[None] * rnd.uniform(0.5, 1.12, (hairs, 1)) + rnd.uniform(0, 0.35, (hairs, 1)); g = np.clip(x * (k - 1), 0, k - 1.001); j = g.astype(int); g = (g - j)[..., None]; H = L[m[:, None], j] * (1 - g) + L[m[:, None], j + 1] * g; over = np.maximum(x - 1, 0)[..., None] * np.linalg.norm(L[m, -1] - L[m, 0], axis=1)[:, None, None]; f['hairs'] = H + d[m, -1][:, None] * over + (rnd.normal(0, loose, (hairs, 1, 3)) * np.linspace(0.6, 1.6, 5)[None, :, None] + rnd.normal(0, loose * 0.3, (hairs, 5, 3))); f['wide'] = wide
    return f


def ball(kind, at, r, squash=(1, 1, 1), n=14, **more):
    a, b = np.meshgrid(np.linspace(1e-3, np.pi - 1e-3, n), np.linspace(0, 2 * np.pi, 2 * n), indexing='ij'); return grid(kind, v(*at) + r * v(*squash) * np.stack([np.sin(a) * np.cos(b), np.sin(a) * np.sin(b), np.cos(a)], -1), (0, 0.1, 1), **more)


# ---- The horse ------------------------------------------------------------------------------------------
CUT = 0.85                                                         # behind this x the skin is coarse, before it, on the head, fine
_side = lambda u, f: (0.950 + 0.7071 * (u + f), 1.862 + 0.7071 * (f - u))
_face = lambda u, f, y=0.0: v(0.950 + 0.7071 * (u + f), y, 1.862 + 0.7071 * (f - u))          # the head's own measures: down the face from the poll, out of the forehead, to the left


def _horse_flesh():
    m = Meat()
    m.loft([('trunk', (x, 0, a), (x, 0, b), w, c, e) for x, a, b, w, c, e in (
        (0.712, 1.12, 1.04, 0.040, 0.5, 0), (0.698, 1.165, 0.985, 0.090, 0.5, 0), (0.668, 1.225, 0.93, 0.135, 0.5, 0), (0.64, 1.28, 0.895, 0.155, 0.5, 0.05), (0.52, 1.42, 0.83, 0.190, 0.52, 0.25), (0.37, 1.500, 0.800, 0.205, 0.56, 0.45), (0.24, 1.482, 0.790, 0.235, 0.58, 0.42), (0.10, 1.425, 0.790, 0.262, 0.56, 0.22),
        (-0.05, 1.400, 0.798, 0.275, 0.54, 0.10), (-0.20, 1.408, 0.826, 0.268, 0.52, 0.06), (-0.32, 1.436, 0.875, 0.245, 0.48, 0.05), (-0.43, 1.472, 0.93, 0.235, 0.46, 0.12), (-0.55, 1.458, 0.98, 0.220, 0.5, 0.15), (-0.68, 1.400, 1.03, 0.175, 0.5, 0.2), (-0.765, 1.340, 1.10, 0.115, 0.5, 0.2), (-0.800, 1.30, 1.14, 0.075, 0.5, 0.2), (-0.815, 1.25, 1.19, 0.020, 0.5, 0))], 0.03, 0.7)
    m.loft([(b, (x, 0, z), (p, 0, q), w, c, e) for b, x, z, p, q, w, c, e in (
        ('trunk', 0.30, 1.470, 0.67, 1.03, 0.160, 0.55, 0.35), ('trunk', 0.40, 1.525, 0.695, 1.15, 0.142, 0.55, 0.45), ('base', 0.52, 1.612, 0.718, 1.255, 0.112, 0.52, 0.45), ('neck', 0.64, 1.710, 0.752, 1.360, 0.090, 0.5, 0.42), ('neck', 0.755, 1.795, 0.798, 1.465, 0.078, 0.48, 0.38), ('head', 0.87, 1.846, 0.838, 1.565, 0.074, 0.45, 0.3), ('head', 0.94, 1.855, 0.875, 1.640, 0.068, 0.42, 0.2))], 0.05, 0.1)
    for s, q in ((1, 'L'), (-1, 'R')):
        m.loft([(b + q, (f, y * s, z), (r, y * s, z), w) for b, z, f, r, w, y in (
            ('scap', 1.02, 0.620, 0.360, 0.062, 0.140), ('scap', 0.97, 0.600, 0.362, 0.070, 0.152), ('arm', 0.90, 0.572, 0.370, 0.072, 0.158), ('arm', 0.82, 0.553, 0.390, 0.066, 0.158), ('arm', 0.72, 0.538, 0.414, 0.056, 0.155), ('arm', 0.62, 0.523, 0.430, 0.047, 0.152), ('arm', 0.54, 0.516, 0.440, 0.041, 0.150), ('arm', 0.50, 0.522, 0.434, 0.045, 0.150), ('shin', 0.455, 0.525, 0.431, 0.046, 0.150),
            ('shin', 0.42, 0.517, 0.432, 0.041, 0.149), ('shin', 0.385, 0.505, 0.438, 0.032, 0.149), ('shin', 0.32, 0.500, 0.439, 0.026, 0.148), ('shin', 0.26, 0.500, 0.437, 0.026, 0.148), ('shin', 0.225, 0.506, 0.430, 0.033, 0.148), ('foot', 0.193, 0.511, 0.424, 0.035, 0.148), ('foot', 0.165, 0.517, 0.432, 0.031, 0.148))]
            + [('foot' + q, (0.534, 0.148 * s, 0.132), (0.455, 0.148 * s, 0.112), 0.030), ('foot' + q, (0.560, 0.148 * s, 0.092), (0.466, 0.148 * s, 0.052), 0.042), ('foot' + q, (0.566, 0.148 * s, 0.076), (0.474, 0.148 * s, 0.036), 0.036)], 0.02)
        m.loft([(b + q, (f, y * s, z), (r, y * s, z), w) for b, z, f, r, w, y in (
            ('trunk', 1.36, -0.460, -0.660, 0.050, 0.090), ('trunk', 1.28, -0.390, -0.775, 0.085, 0.120), ('thigh', 1.20, -0.360, -0.822, 0.092, 0.138), ('thigh', 1.11, -0.342, -0.822, 0.090, 0.152), ('thigh', 1.02, -0.332, -0.803, 0.088, 0.160), ('thigh', 0.93, -0.338, -0.775, 0.080, 0.168), ('calf', 0.85, -0.372, -0.750, 0.066, 0.165), ('calf', 0.77, -0.462, -0.740, 0.054, 0.158), ('calf', 0.70, -0.535, -0.740, 0.046, 0.152), ('calf', 0.645, -0.600, -0.765, 0.038, 0.148), ('calf', 0.60, -0.645, -0.793, 0.038, 0.147),
            ('shank', 0.55, -0.671, -0.784, 0.043, 0.147), ('shank', 0.50, -0.685, -0.770, 0.039, 0.147), ('shank', 0.45, -0.692, -0.760, 0.032, 0.146), ('shank', 0.38, -0.692, -0.757, 0.027, 0.146), ('shank', 0.28, -0.688, -0.754, 0.026, 0.145), ('shank', 0.232, -0.682, -0.759, 0.033, 0.145), ('hoof', 0.20, -0.678, -0.765, 0.035, 0.145), ('hoof', 0.17, -0.672, -0.757, 0.031, 0.145))]
            + [('hoof' + q, (-0.655, 0.145 * s, 0.136), (-0.734, 0.145 * s, 0.114), 0.029), ('hoof' + q, (-0.630, 0.145 * s, 0.092), (-0.722, 0.145 * s, 0.052), 0.041), ('hoof' + q, (-0.624, 0.145 * s, 0.076), (-0.714, 0.145 * s, 0.036), 0.035)], 0.02)
    m.cone('trunk', v(-0.72, 0, 1.345), 0.045, v(-0.80, 0, 1.325), 0.030, 0.03); m.cone('tail', v(-0.80, 0, 1.325), 0.028, v(-0.845, 0, 1.24), 0.026, 0.02); m.cone('tail', v(-0.845, 0, 1.24), 0.026, v(-0.855, 0, 1.08), 0.016, 0.01)
    m.loft([('head', _face(u, a), _face(u, -b), w, c, e, x) for u, a, b, w, c, e, x in (
        (-0.03, 0.000, 0.110, 0.045, 0.5, 0, 2), (0.03, 0.020, 0.190, 0.072, 0.45, 0, 2), (0.09, 0.031, 0.232, 0.087, 0.36, 0.05, 2.2), (0.15, 0.034, 0.248, 0.094, 0.32, 0.05, 2.3), (0.21, 0.032, 0.236, 0.090, 0.34, 0.08, 2.3), (0.27, 0.028, 0.198, 0.073, 0.38, 0.15, 2.3), (0.33, 0.019, 0.160, 0.060, 0.42, 0.2, 2.2), (0.39, 0.011, 0.133, 0.050, 0.45, 0.2, 2.2), (0.45, 0.006, 0.119, 0.047, 0.45, 0.12, 2.2), (0.505, 0.005, 0.117, 0.050, 0.42, 0.08, 2.3), (0.55, -0.002, 0.112, 0.048, 0.42, 0.05, 2.3), (0.585, -0.018, 0.098, 0.040, 0.45, 0, 2.2), (0.603, -0.036, 0.084, 0.026, 0.5, 0, 2), (0.614, -0.052, 0.070, 0.010, 0.5, 0, 2))], 0.012)
    m.both('trunk', v(0.660, 0.062, 1.11), 0.068, v(0.595, 0.068, 0.94), 0.062, 0.035); M = m.muscle
    # shoulder and arm
    for path, w, l in ((((0.42, 1.43), (0.56, 1.25), (0.67, 1.07)), 0.062, 0.013), (((0.34, 1.40), (0.46, 1.22), (0.61, 1.04)), 0.062, 0.011), (((0.29, 1.28), (0.335, 1.10), (0.40, 0.93)), 0.085, 0.017), (((0.59, 1.06), (0.50, 1.00), (0.40, 0.92)), 0.056, 0.014), (((0.40, 1.24), (0.49, 1.13), (0.56, 1.02)), 0.045, 0.009), (((0.665, 1.10), (0.63, 0.98)), 0.055, 0.010), (((0.372, 0.96), (0.385, 0.86)), 0.034, 0.010)): M('scap.', path, w, l)
    M(None, ((0.28, 1.17), (0.12, 1.26), (-0.02, 1.35)), 0.10, 0.005)
    for path, w, l in ((((0.565, 0.92), (0.530, 0.76), (0.508, 0.56)), 0.042, 0.011), (((0.49, 0.90), (0.487, 0.75), (0.487, 0.57)), 0.027, 0.006), (((0.41, 0.89), (0.43, 0.76), (0.452, 0.57)), 0.040, 0.009), (((0.500, 0.515), (0.500, 0.425)), 0.034, 0.005), (((0.445, 0.505), (0.447, 0.455)), 0.022, 0.006), (((0.447, 0.44), (0.447, 0.23)), 0.018, 0.005), (((0.464, 0.42), (0.464, 0.23)), 0.007, -0.003)): M(None, path, w, l)
    # neck: the long muscle in front of the shoulder, the furrow of the vein, the throat, the crest
    M(None, ((0.84, 1.64), (0.745, 1.38), (0.655, 1.13)), 0.068, 0.012); M(None, ((0.835, 0.08, 1.565), (0.76, 0.08, 1.33), (0.70, 0.08, 1.16)), 0.042, 0.010); M(None, ((0.86, 1.76), (0.70, 1.61), (0.53, 1.42)), 0.085, 0.007); M(None, ((0.60, 1.60), (0.49, 1.48), (0.43, 1.36)), 0.060, 0.006)
    # ribs, quarters, hind leg
    for i in range(7): x = 0.10 - 0.055 * i; M(None, ((x + 0.02, 1.32), (x - 0.055, 1.12), (x - 0.03, 0.92)), 0.028, 0.0032, sharp=1.0, ends=0.8)
    for path, w, l in ((((-0.315, 1.345), (-0.365, 1.30)), 0.055, 0.015), (((-0.31, 1.43), (-0.45, 1.37), (-0.64, 1.24)), 0.115, 0.012), (((-0.340, 1.30), (-0.385, 1.12), (-0.375, 0.95)), 0.062, 0.010), (((-0.66, 1.36), (-0.65, 1.16), (-0.55, 1.01), (-0.41, 0.90)), 0.088, 0.014), (((-0.72, 1.27), (-0.69, 1.05), (-0.60, 0.85)), 0.060, 0.012), (((-0.80, 1.29), (-0.795, 1.08), (-0.745, 0.88), (-0.71, 0.78)), 0.050, 0.013)): M(None, path, w, l)
    for path, w, l in ((((-0.345, 0.945), (-0.375, 0.86)), 0.044, 0.010), (((-0.41, 0.86), (-0.53, 0.74), (-0.66, 0.60)), 0.044, 0.010), (((-0.55, 0.89), (-0.64, 0.78), (-0.72, 0.69)), 0.050, 0.012), (((-0.715, 0.62), (-0.715, 0.55)), 0.034, 0.007), (((-0.70, 0.52), (-0.70, 0.47)), 0.030, 0.004), (((-0.746, 0.50), (-0.745, 0.23)), 0.017, 0.005), (((-0.728, 0.45), (-0.727, 0.24)), 0.007, -0.003), (((-0.630, 0.715), (-0.725, 0.625)), 0.020, -0.013)): M(None, path, w, l)
    M(None, ((-0.375, 1.24), (-0.335, 1.08)), 0.070, -0.012); M(None, ((-0.42, 0.98), (-0.30, 0.92), (-0.16, 0.90)), 0.050, 0.006)
    _horse_face(m); return m


def _horse_face(m):
    M, S, H, B = m.muscle, _side, _face, m.both
    M(None, (S(0.045, -0.12), S(0.13, -0.15), S(0.215, -0.13)), 0.105, 0.011); M(None, (S(0.215, -0.060), S(0.30, -0.072), S(0.38, -0.070)), 0.020, 0.008); M(None, (S(0.05, -0.050), S(0.12, -0.034), S(0.19, -0.012)), 0.026, 0.010); M(None, (H(0.09, 0.022, 0.09), H(0.150, 0.016, 0.10)), 0.030, -0.010); M(None, (S(0.235, -0.030), S(0.34, -0.034), S(0.46, -0.036)), 0.030, -0.005); M(None, (S(0.26, -0.125), S(0.35, -0.105), S(0.45, -0.085)), 0.030, 0.004)
    M(None, (S(0.145, 0.000), S(0.200, 0.014), S(0.250, -0.012)), 0.036, 0.014)
    # nostril, lips, chin
    M(None, (S(0.470, -0.018), S(0.530, -0.012), S(0.575, -0.040)), 0.030, 0.012); M(None, (S(0.485, -0.060), S(0.530, -0.072), S(0.575, -0.058)), 0.022, 0.009); M(None, (H(0.47, -0.100, 0.08), H(0.52, -0.108, 0.08), H(0.57, -0.098, 0.08)), 0.030, 0.010); M(None, (S(0.505, -0.034), S(0.530, -0.038), S(0.552, -0.046)), 0.019, -0.015, sharp=1.2)
    m.cone('head', H(0.525, -0.108), 0.022, H(0.562, -0.098), 0.019, 0.015); M(None, (S(0.465, -0.078), S(0.52, -0.084), S(0.580, -0.078)), 0.012, -0.006, sharp=1.2); M(None, (H(0.640, -0.072, 0.045), H(0.645, -0.072, 0.0), H(0.640, -0.072, -0.045)), 0.012, -0.006, mirror=False, sharp=1.2, ends=1)
    # the eye lies in an almond of two lids
    ring = np.linspace(0, 2 * np.pi, 13); q = m.from_side([(*_side(0.200 + 0.023 * np.cos(a) - 0.004 * np.sin(a), -0.022 + 0.0135 * np.sin(a) - 0.004 * np.cos(a)), 0.4) for a in ring] @ np.array([[1, 0, 0], [0, 0, 1], [0, 1.0, 0]])); M(None, (S(0.180, -0.020), S(0.200, -0.022), S(0.220, -0.024)), 0.017, -0.012, sharp=0.6)
    for a, x, y in zip(ring, q, q[1:]): B('head', x, 0.0045 + 0.002 * max(0, np.sin(a)), y, 0.0045 + 0.002 * max(0, np.sin(a + 0.5)), 0.006)
    # ears: a leaf rolled into a cone, open to the front and outside
    for s, q in ((1, 'L'), (-1, 'R')):
        e = lambda h, f, w=0.0: v(0.944 + 0.022 * h + f, s * (0.046 + 0.026 * h + w), 1.866 + 0.158 * h); m.loft([('ear' + q, e(h, a), e(h, -b), w) for h, a, b, w in ((-0.25, 0.018, 0.018, 0.018), (0.05, 0.025, 0.024, 0.024), (0.33, 0.028, 0.022, 0.031), (0.62, 0.020, 0.015, 0.027), (0.86, 0.009, 0.007, 0.014), (1.0, 0.002, 0.002, 0.003))], 0.02)
        for h, r in ((0.18, 0.013), (0.38, 0.019), (0.58, 0.015)): m.cone('ear' + q, e(h, 0.020, 0.010), r, e(h + 0.2, 0.018, 0.010), r * 0.8, 0.006, dig=True)


# toe, heel, and the joints from above: shoulder blade, elbow, knee, fetlock; hip, stifle, hock, fetlock. The names are their bones
_legs = lambda *q: {k: [v(*p) for p in x] for k, x in zip('FH', q)}; NAMES = dict(F=('foot', 'scap', 'arm', 'shin'), H=('hoof', 'thigh', 'calf', 'shank'))
HORSE = _legs(((0.630, 0.148, 0), (0.488, 0.148, 0), (0.42, 0.12, 1.34), (0.455, 0.165, 0.885), (0.477, 0.150, 0.468), (0.468, 0.148, 0.198)), ((-0.556, 0.145, 0), (-0.696, 0.145, 0), (-0.56, 0.13, 1.19), (-0.42, 0.18, 0.91), (-0.715, 0.147, 0.575), (-0.718, 0.145, 0.203)))
GOAT = _legs(((0.200, 0.062, 0), (0.144, 0.062, 0), (0.135, 0.05, 0.57), (0.150, 0.065, 0.385), (0.150, 0.063, 0.215), (0.149, 0.062, 0.086)), ((-0.216, 0.056, 0), (-0.274, 0.056, 0), (-0.235, 0.05, 0.545), (-0.155, 0.065, 0.385), (-0.272, 0.056, 0.262), (-0.272, 0.056, 0.088)))


def _hoof(top, low, wide):
    """`top` and `low`: front and back of its upper and its lower edge."""
    w = np.linspace(0, 2 * np.pi, 33); ring = lambda f, b, y: (f + b)[None] / 2 + (f - b)[None] / 2 * (np.sign(np.cos(w)) * np.abs(np.cos(w)) ** 0.85)[:, None] + v(0, 1, 0)[None] * (y * np.sin(w))[:, None]; s = np.linspace(0, 1, 7)[:, None]; P = np.stack([ring(top[0] + (low[0] - top[0]) * k, top[1] + (low[1] - top[1]) * k, wide[0] + (wide[1] - wide[0]) * k ** 0.8) for k in s.ravel()]); d = P - P.mean(1, keepdims=True); P += unit(d) * (0.0035 * np.exp(-((s - 0.05) / 0.08) ** 2))[..., None]
    f = [grid('horn', P, (0.4, 0, -1)), grid('horn', np.stack([P[-1], P[-1] * 0.2 + P[-1].mean(0) * 0.8 + v(0, 0, 0.004)]), (1, 0, 0))]; return form('horn', np.concatenate([g['p'] for g in f]), np.concatenate([f[0]['t'], f[1]['t'] + len(f[0]['p'])]), np.concatenate([g['run'] for g in f]), shade=0.24)


@lru_cache(2)
def _horse(shade, tack):
    """The horse in rest, square on its four legs."""
    m = _horse_flesh(); b = Beast(m); r = np.random.default_rng(5)
    for i, box in enumerate((dict(step=0.0145, hi=(CUT, 9, 9)), dict(step=0.0070, lo=(CUT, -9, -9)))):
        p, t, n = m.grow(**box); f = form('hair', p, t, m.way(p, t, n), n=n, shade=shade, long=46, stray=0.05)
        if i == 0: f = hairy(f, 60000, 0.035, lie=(0, 0, -1), stand=0.5, bend=0.5, where=lambda P, N: (N[:, 0] < -0.35) & (P[:, 2] < 0.24) & (P[:, 2] > 0.13), wide=1.4)
        b.add(('coat', 'face')[i], f)
    for s, q in ((1, 'L'), (-1, 'R')):
        y = v(1, s, 1); b.add('hoof F' + q, _hoof((v(0.563, 0.148, 0.093) * y, v(0.468, 0.148, 0.045) * y), (HORSE['F'][0] * y, HORSE['F'][1] * y), (0.044, 0.064)), 'foot' + q); b.add('hoof H' + q, _hoof((v(-0.628, 0.145, 0.093) * y, v(-0.720, 0.145, 0.045) * y), (HORSE['H'][0] * y, HORSE['H'][1] * y), (0.043, 0.060)), 'hoof' + q)
        c = _face(0.200, -0.023, 0.0660) * y; b.add('eye ' + q, ball('eye', c, 0.0235, shade=0.10), 'head'); b.add('glint ' + q, ball('eye', c + unit(v(0.35, s, 0.45)) * 0.0225, 0.0032, n=6), 'head')
    # mane, forelock, tail
    n = 130; x = np.sort(r.uniform(0.38, 0.95, n)); clump = np.round(x * 28 + r.normal(0, 0.35, n)).astype(int); own = lambda a, b: r.normal(0, a, 60)[clump] + r.normal(0, b, n)
    top = m.onto(np.stack([x, 0 * x, np.interp(x, (0.30, 0.52, 0.64, 0.755, 0.87, 0.95), (1.50, 1.63, 1.73, 1.815, 1.866, 1.875))], 1), -0.004)[0]; top[:, 1] += r.normal(0, 0.007, n); L = fall(m, top, np.stack([own(0.16, 0.06) - 0.12, -0.9 + 0 * x, 0.45 + own(0.12, 0.12)], 1), (0.20 + 0.16 * np.sin(np.pi * (x - 0.36) / 0.62)) * np.exp(own(0.16, 0.12)), 0.50, 0.010, 10, 0.16); b.hair('mane', L, 0.017, hairs=900, shade=shade * 0.8)
    x = r.uniform(-0.02, 0.05, 16); top = m.onto(np.array([_face(u, 0.03, y) for u, y in zip(x, r.normal(0, 0.014, 16))]), -0.003)[0]; L = fall(m, top, np.stack([0.9 + 0 * x, r.normal(-0.25, 0.25, 16), 0.2 + 0 * x], 1), r.uniform(0.12, 0.24, 16), 0.30, 0.006, 9, 0.08); b.hair('forelock', L, 0.010, hairs=120, shade=shade * 0.8)
    n = 90; u = r.uniform(0, 1, n) ** 0.8; a = r.uniform(0, 2 * np.pi, n); top = np.stack([np.interp(u, (0, 0.35, 1), (-0.800, -0.846, -0.856)) - 0.010, 0.020 * np.sin(a), np.interp(u, (0, 0.35, 1), (1.340, 1.24, 1.08))], 1)
    L = fall(m, top, np.stack([-0.42 + 0.30 * np.cos(a), 0.42 * np.sin(a), -0.6 + 0 * a], 1), (top[:, 2] - r.uniform(0.34, 0.66, n)) * 1.03, 0.75, 0.010, 13, 0.13); b.hair('tail', L, 0.020, bone='tail', hairs=700, loose=0.012, shade=shade * 0.8)
    if tack: _tack(b)
    return b


def _tack(b):
    """Saddle, girth, breast strap, stirrups and bridle of the 1200s: high boards before and behind the rider, long leathers, plain iron."""
    m = b.meat; deg = np.pi / 180
    def hit(o, d, off): q = np.array(o, float) + np.array(d, float) * 0.7; d = np.broadcast_to(d, q.shape); return _march(m, q, -d, off)
    def round_x(x, a, off, z=1.15): x, a = np.broadcast_arrays(x, a); d = np.stack([0 * a, np.sin(a), np.cos(a)], -1).reshape(-1, 3); q = hit(np.stack([x.ravel(), 0 * x.ravel(), z + 0 * x.ravel()], -1), d, off); return q.reshape(*x.shape, 3), d.reshape(*x.shape, 3)
    A = np.linspace(-1, 1, 33)[:, None]; b.add('pad', slab('dark', round_x(np.linspace(0.33, -0.30, 24)[None], A * 90 * deg, 0.014)[0], 0.010, (0, 0.3, -1), shade=0.30), 'trunk'); b.add('flaps', slab('leather', round_x(0.075 + np.linspace(0.165, -0.165, 16)[None] * (1 - 0.35 * np.abs(A) ** 6), A * 112 * deg, 0.026)[0], 0.008, (0, 0.2, -1), shade=0.26), 'trunk')
    t = np.linspace(0, 1, 9)[None]
    q, d = round_x(0.262 + 0 * t, A * 60 * deg, 0.020); H = 0.040 + 0.150 * np.exp(-np.abs(A / 0.45) ** 2.6); b.add('pommel', slab('wood', q + d * (H * t)[..., None] + v(1, 0, 0) * (0.055 * t + 0 * A)[..., None], 0.030, (0, 1, 0), shade=0.34), 'trunk')
    q, d = round_x(-0.170 + 0.10 * np.abs(A) ** 2.5 + 0 * t, A * 66 * deg, 0.020); H = 0.045 + 0.165 * np.exp(-np.abs(A / 0.66) ** 3.5); b.add('cantle', slab('wood', q + d * (H * t)[..., None] - v(1, 0, 0) * (0.055 * t * (1 - 0.6 * A ** 2))[..., None], 0.030, (0, 1, 0), shade=0.34), 'trunk')
    x = 0.285 + (-0.505 + 0.10 * np.abs(A) ** 2.5) * np.linspace(0, 1, 22)[None]; q, d = round_x(x, A * 60 * deg, 0.016); H = np.interp(x, (-0.220, -0.12, 0.03, 0.15, 0.285), (0.160, 0.082, 0.062, 0.072, 0.125)) * np.clip(1 - A ** 2, 0, 1) ** 0.7; b.add('seat', grid('leather', q + d * H[..., None], (1, 0, 0), shade=0.26), 'trunk')
    a = np.linspace(74, 286, 60) * deg; q, d = round_x(0.135 + 0 * a, a, 0.006, 1.10); b.add('girth', strap('leather', q, d, 0.075, shade=0.24), 'trunk')
    a = np.linspace(-112, 112, 70); d = np.stack([np.cos(a * deg), np.sin(a * deg), 0 * a], 1); o = np.stack([0.34 + 0 * a, 0 * a, 1.085 + 0.225 * (np.abs(a) / 112) ** 1.4], 1); b.add('breast strap', strap('leather', hit(o, d, 0.006), d, 0.045, shade=0.24), 'trunk')
    for s, w in ((1, 'L'), (-1, 'R')):
        p = STIRRUP * v(1, s, 1); q, d = round_x(np.linspace(0.15, 0.165, 5), np.linspace(52, 80, 5) * deg * s, 0.036); q = np.concatenate([q, [p + v(-0.006, 0.004 * s, 0.33), p + v(0, 0, 0.150)]]); b.add('leather ' + w, strap('leather', q, np.concatenate([d, d[-2:]]), 0.030, 0.007, shade=0.24), 'trunk')
        loop = np.array([(-0.062, 0.0), (-0.064, 0.030), (-0.055, 0.075), (-0.030, 0.118), (0, 0.140), (0.030, 0.118), (0.055, 0.075), (0.064, 0.030), (0.062, 0.0)]); b.add('stirrup ' + w, rod('metal', p + np.stack([0 * loop[:, 0], loop[:, 0], loop[:, 1]], 1), 0.0055, 8, fine=0.012, shade=0.5), 'trunk'); X, Y = np.meshgrid(np.linspace(-0.019, 0.019, 4), np.linspace(-0.066, 0.066, 8), indexing='ij'); b.add('tread ' + w, slab('metal', p + np.stack([X, Y, 0 * X], -1), 0.007, (0, 1, 0), shade=0.5), 'trunk')
        c, a = _bit(m) * v(1, s, 1), np.linspace(0, 2 * np.pi, 17); b.add('ring ' + w, rod('metal', c + 0.028 * np.stack([np.cos(a), 0 * a, np.sin(a)], 1), 0.0042, 7, fine=0.010, shade=0.5), 'head')
    # the bridle: every strap goes over the middle of the head and down on both sides alike
    for n, half, wide in (('headstall', ((0.455, -0.082), (0.36, -0.088), (0.26, -0.085), (0.16, -0.066), (0.07, -0.028), (-0.008, 0.02, 0)), 0.024), ('brow band', ((0.075, -0.030), (0.070, 0.010), (0.075, 0.035, 0)), 0.024), ('nose band', ((0.355, -0.150, 0), (0.355, -0.12), (0.350, -0.07), (0.345, -0.01), (0.345, 0.015, 0)), 0.024), ('throat latch', ((0.062, -0.240, 0), (0.050, -0.18), (0.035, -0.10), (0.015, -0.02), (-0.012, 0.02, 0)), 0.018)):
        q = np.array([m.onto([_face(*h)])[0][0] if len(h) == 3 else m.from_side([_face(h[0], h[1], 0.4)])[0] for h in half]); k = np.arange(len(q)); u = np.linspace(0, len(q) - 1, 8 * len(q)); q = np.stack([PchipInterpolator(k, x)(u) for x in q.T], 1); q = np.concatenate([q, q[-2::-1] * v(1, -1, 1)]); q, d = m.onto(q, 0.002); b.add(n, strap('leather', q, d, wide, shade=0.24), 'head')


def _march(m, q, d, off):
    """Points that go straight along d until they lie `off` above the skin."""
    for _ in range(40): q = q + d * (0.8 * (m.far(q) - off))[:, None]
    return q


@lru_cache(1)
def _bit(m): return m.from_side([_face(0.482, -0.084, 0.4)])[0] + v(0, 0.007, 0)


def _reins(m, head, ends, more):
    """From the rings of the bit to the hand, with a little slack."""
    R, o, to = head; out = []; t = np.linspace(0, 1, 15)[:, None]
    for s, q in ((1, 'L'), (-1, 'R')): a, b = to + R @ (_bit(m) * v(1, s, 1) + v(-0.02, 0, -0.02) - o), ends['rein ' + q]; n = np.sin(np.pi * t); p = a + (b - a) * t + n * v(0, 0.055 * s, -0.045); out.append(strap('leather', p, np.tile(v(0, s, 0.2), (15, 1)), 0.015, name='rein ' + q, **{'shade': 0.24, **more}))
    return out


def _leg(moves, legs, body, q, kind, dx, z, pitch):
    """One leg from its hoof up: `dx` how far the hoof stands before its place in rest, `z` how high, `pitch` how far its heel is up."""
    y = v(1, 1 if q == 'L' else -1, 1); toe, heel, a, b, c, d = (p * y for p in legs[kind]); A = body(a); foot, up, mid, low = NAMES[kind]; size = a[2]
    for _ in range(30):
        R = turn((0, 1, 0), pitch); o = toe if pitch > 0 else heel; to = o + v(dx, 0, z); D = to + R @ (d - o)
        if kind == 'F':
            S = turn((0, 1, 0), -np.clip(dx / size, -0.4, 0.4) * 0.6); B = A + S @ (b - a); L = np.linalg.norm(c - b) + np.linalg.norm(d - c)
            if z == 0: slip = v(0, 0, np.clip(np.sqrt(max((L * 0.9990) ** 2 - (D - B)[0] ** 2 - (D - B)[1] ** 2, 0)) + D[2] - B[2], -0.015 * size, 0.03 * size))          # the trunk hangs between the shoulder blades: a leg that carries stays straight
            else: slip = v(0, 0, 0)
            B = B + slip; far = np.linalg.norm(D - B) - L
        else: bent = (b - a) + (d - c); far = np.linalg.norm(D - A) - np.linalg.norm(bent) - np.linalg.norm(c - b)
        if far < -1e-4 or dx > 0: break
        pitch += 0.03                                              # too far away: the heel comes up
    moves[foot + q] = (R, o, to)
    if kind == 'F': C = reach(B, D, np.linalg.norm(c - b), np.linalg.norm(d - c), v(1, 0, 0)); moves[up + q] = (S, a, A + slip)
    else: J = reach(A, D, np.linalg.norm(bent), np.linalg.norm(c - b), v(1, 0, 0)); S = between(0 * a, bent, A, J); B = A + S @ (b - a); C = B + (D - J); moves[up + q] = (S, a, A); C = D - S @ (d - c)           # thigh and shank always bend together
    moves[mid + q] = (between(b, c, B, C), b, B); moves[low + q] = (between(c, d, C, D), c, C)


def _gait(phase, when, reach_, lift, duty=0.62):
    """Where a hoof is in its step: before or behind its place, how high, how far the heel is up."""
    f = (phase - when) % 1.0
    if f < duty: s = f / duty; return reach_ * (1 - 2 * s), 0.0, -0.10 * (1 - smooth(0, 0.15, s)) + 0.40 * smooth(0.80, 1.0, s)
    s = (f - duty) / (1 - duty); return reach_ * (2 * smooth(-0.05, 1.05, s) - 1), lift * np.sin(np.pi * s) ** 0.8, np.interp(s, (0, 0.3, 0.7, 1), (0.40, 1.05, 0.35, -0.10))


def _bob(phase):
    """How the trunk moves: down when two legs stand far apart, up when one stands straight."""
    return (lambda p: p) if phase is None else (lambda p, h=0.010 * np.cos(4 * np.pi * (phase - 0.31)), t=turn((0, 1, 0), 0.012 * np.sin(4 * np.pi * phase)): t @ (p - v(0, 0, 1.1)) + v(0, 0, 1.1 + h - 0.012))


SEAT, STIRRUP, HAND = v(0.030, 0, 1.485), v(0.200, 0.335, 0.735), v(0.360, 0.035, 1.750)          # where a rider sits, where his soles rest (left; mirror y for the right), where his hand holds the reins


def rider(phase=None):
    """Where a rider belongs on horse(phase): seat, stirrup L and R (under the sole), rein L and R (their ends in the hand)."""
    go = _bob(phase); return {'seat': go(SEAT), **{f'{n} {q}': go(p * v(1, s, 1)) for n, p in (('stirrup', STIRRUP), ('rein', HAND)) for q, s in (('L', 1), ('R', -1))}}


def horse(phase=None, head=0.0, name='horse', tack=True, shade=0.17, look=0.0, hand=None, **more):
    """A lord's riding horse, 1.50 m at the withers. `phase`: None stands and rests a hind leg, 0 to 1 is one stride at a walk: move it 1.26 m in that time or its hooves slide. `head`: 0 calm, 1 low, -1 thrown up. `look`: radians it turns its head to the left. `hand`: where the reins end."""
    b = _horse(shade, tack); go = _bob(phase); T = turn((0, 1, 0), 0.0) if phase is None else turn((0, 1, 0), 0.012 * np.sin(4 * np.pi * phase)); M = {'trunk': (T, v(0, 0, 0), go(v(0, 0, 0)))}
    if phase is None:
        for q, k, dx, z, pitch in (('L', 'F', 0.075, 0, 0), ('R', 'F', -0.030, 0, 0), ('R', 'H', -0.035, 0, 0), ('L', 'H', 0.125, 0, 0.62)): _leg(M, HORSE, go, q, k, dx, z, pitch)
    else:
        for q, k, when, far, lift in (('L', 'H', 0.0, 0.40, 0.07), ('L', 'F', 0.25, 0.38, 0.10), ('R', 'H', 0.5, 0.40, 0.07), ('R', 'F', 0.75, 0.38, 0.10)): _leg(M, HORSE, go, q, k, *_gait(phase, when, far, lift))
    nod = 0 if phase is None else 0.05 * np.sin(4 * np.pi * (phase - 0.1)); down = np.interp(head, (-1, 0, 1), (-0.30, 0, 0.75)) + nod; nose = np.interp(head, (-1, 0, 1), (-0.42, 0, -0.10)) - nod * 0.6; way = lambda a, z: turn((0, 0, 1), z) @ turn((0, 1, 0), a)
    R1 = T @ way(down * 0.5, look * 0.3); o1 = v(0.46, 0, 1.36); a1 = go(o1); R2 = T @ way(down, look * 0.6); o2 = v(0.63, 0, 1.52); a2 = a1 + R1 @ (o2 - o1); R3 = T @ way(down + nose, look); o3 = v(0.90, 0, 1.76); a3 = a2 + R2 @ (o3 - o2); M.update(base=(R1, o1, a1), neck=(R2, o2, a2), head=(R3, o3, a3))
    for s, q in ((1, 'L'), (-1, 'R')): o = v(0.94, 0.046 * s, 1.86); back = max(0, -head) * 0.75; M['ear' + q] = (R3 @ turn((0, 1, 0), -back) @ turn((1, 0, 0), 0.0), o, a3 + R3 @ (o - o3))
    o = v(-0.79, 0, 1.335); M['tail'] = (T @ turn((1, 0, 0), 0.0 if phase is None else 0.05 * np.sin(2 * np.pi * phase)), o, go(o)); out = b.pose(M, **more)
    if tack: out += _reins(b.meat, M['head'], rider(phase) if hand is None else {'rein L': v(*hand), 'rein R': v(*hand) - v(0, 0.02, 0)}, more)
    return named(name, out)


# ---- The goat -------------------------------------------------------------------------------------------
_goat = lambda u, f, y=0.0: v(0.330 + 0.80 * u + 0.60 * f, y, 0.835 - 0.60 * u + 0.80 * f)          # its head: down the face from the poll, out of the forehead


def _goat_flesh():
    m = Meat()
    m.loft([('trunk', (x, 0, a), (x, 0, b), w, c, e) for x, a, b, w, c, e in (
        (0.262, 0.520, 0.480, 0.016, 0.5, 0), (0.250, 0.548, 0.440, 0.040, 0.5, 0.1), (0.215, 0.592, 0.395, 0.062, 0.52, 0.2), (0.150, 0.650, 0.362, 0.078, 0.56, 0.45), (0.070, 0.643, 0.350, 0.098, 0.60, 0.50), (-0.020, 0.630, 0.338, 0.116, 0.62, 0.45),
        (-0.100, 0.630, 0.350, 0.114, 0.60, 0.42), (-0.170, 0.642, 0.395, 0.094, 0.52, 0.42), (-0.235, 0.632, 0.440, 0.078, 0.48, 0.35), (-0.290, 0.592, 0.480, 0.054, 0.5, 0.2), (-0.318, 0.555, 0.515, 0.022, 0.5, 0))], 0.02, 0.8)
    m.loft([(b, (x, 0, z), (p, 0, q), w, 0.5, e) for b, x, z, p, q, w, e in (('trunk', 0.110, 0.640, 0.222, 0.450, 0.060, 0.4), ('trunk', 0.160, 0.665, 0.246, 0.490, 0.052, 0.4), ('base', 0.215, 0.712, 0.272, 0.560, 0.043, 0.35), ('neck', 0.262, 0.768, 0.302, 0.645, 0.037, 0.3), ('head', 0.302, 0.815, 0.330, 0.712, 0.035, 0.2), ('head', 0.330, 0.832, 0.348, 0.745, 0.033, 0.1))], 0.03, 0.2)
    for s, q in ((1, 'L'), (-1, 'R')):
        m.loft([(b + q, (f, y * s, z), (r, y * s, z), w) for b, z, f, r, w, y in (('scap', 0.500, 0.200, 0.130, 0.008, 0.050), ('scap', 0.450, 0.212, 0.104, 0.026, 0.055), ('arm', 0.385, 0.192, 0.107, 0.031, 0.063), ('arm', 0.320, 0.174, 0.126, 0.023, 0.064), ('arm', 0.250, 0.167, 0.134, 0.017, 0.063), ('arm', 0.232, 0.170, 0.132, 0.020, 0.063), ('shin', 0.205, 0.170, 0.131, 0.020, 0.063), ('shin', 0.182, 0.164, 0.135, 0.015, 0.062), ('shin', 0.110, 0.161, 0.138, 0.0120, 0.062), ('foot', 0.086, 0.166, 0.131, 0.0165, 0.062))] + [('foot' + q, (0.172, 0.062 * s, 0.056), (0.141, 0.062 * s, 0.047), 0.0145), ('foot' + q, (0.181, 0.062 * s, 0.034), (0.144, 0.062 * s, 0.023), 0.0190)], 0.008)
        m.loft([(b + q, (f, y * s, z), (r, y * s, z), w) for b, z, f, r, w, y in (('trunk', 0.630, -0.205, -0.245, 0.006, 0.028), ('trunk', 0.600, -0.170, -0.285, 0.028, 0.040), ('thigh', 0.550, -0.145, -0.312, 0.040, 0.050), ('thigh', 0.480, -0.128, -0.312, 0.040, 0.057), ('thigh', 0.420, -0.124, -0.300, 0.036, 0.061), ('calf', 0.370, -0.138, -0.284, 0.028, 0.060), ('calf', 0.325, -0.188, -0.281, 0.020, 0.058), ('calf', 0.295, -0.224, -0.292, 0.015, 0.057),
            ('calf', 0.273, -0.240, -0.303, 0.016, 0.056), ('shank', 0.246, -0.254, -0.299, 0.018, 0.056), ('shank', 0.215, -0.258, -0.291, 0.014, 0.056), ('shank', 0.115, -0.260, -0.284, 0.0118, 0.056), ('hoof', 0.088, -0.255, -0.290, 0.0160, 0.056))] + [('hoof' + q, (-0.246, 0.056 * s, 0.057), (-0.279, 0.056 * s, 0.047), 0.0140), ('hoof' + q, (-0.236, 0.056 * s, 0.034), (-0.274, 0.056 * s, 0.023), 0.0185)], 0.008)
    m.loft([('head', _goat(u, a), _goat(u, -b), w, c, e, x) for u, a, b, w, c, e, x in ((-0.015, 0.002, 0.045, 0.022, 0.5, 0, 2), (0.015, 0.013, 0.078, 0.034, 0.42, 0, 2), (0.045, 0.019, 0.084, 0.040, 0.36, 0, 2.2), (0.070, 0.016, 0.078, 0.038, 0.38, 0.05, 2.2), (0.100, 0.006, 0.064, 0.028, 0.42, 0.15, 2.2), (0.130, 0.001, 0.052, 0.022, 0.45, 0.1, 2.2), (0.160, 0.000, 0.047, 0.021, 0.42, 0, 2.2), (0.183, -0.007, 0.041, 0.017, 0.42, 0, 2.2), (0.195, -0.017, 0.033, 0.009, 0.5, 0, 2))], 0.008)
    m.cone('tail', v(-0.295, 0, 0.585), 0.018, v(-0.345, 0, 0.625), 0.012, 0.015); m.cone('trunk', v(-0.165, 0, 0.400), 0.045, v(-0.175, 0, 0.360), 0.036, 0.03); m.both('trunk', v(-0.170, 0.018, 0.345), 0.013, v(-0.166, 0.022, 0.305), 0.007, 0.02)
    M, S = m.muscle, lambda u, f: (_goat(u, f)[0], _goat(u, f)[2])
    # what stands out on a thin goat: shoulder blade, spine, ribs, hip bones, pin bones
    for path, w, l in ((((0.125, 0.640), (0.165, 0.545), (0.215, 0.470)), 0.030, 0.007), (((0.095, 0.600), (0.115, 0.500), (0.140, 0.420)), 0.036, 0.007), (((0.215, 0.490), (0.200, 0.440)), 0.026, 0.008)): M('scap.', path, w, l)
    for k in range(9): x = 0.085 - 0.026 * k; M(None, ((x + 0.012, 0.605), (x - 0.018, 0.500), (x - 0.006, 0.395)), 0.0175, 0.0062, sharp=2.0, ends=0.8)
    M(None, ((0.150, 0, 0.670), (0, 0, 0.650), (-0.150, 0, 0.660), (-0.270, 0, 0.630)), 0.024, 0.007, mirror=False, sharp=1.2, ends=0.8)
    for path, w, l in ((((-0.140, 0.622), (-0.172, 0.606)), 0.027, 0.021), (((-0.293, 0.575), (-0.312, 0.545)), 0.024, 0.011), (((-0.185, 0.590), (-0.260, 0.560)), 0.030, -0.007), (((-0.122, 0.585), (-0.115, 0.490)), 0.052, -0.014), (((-0.160, 0.600), (-0.140, 0.480), (-0.140, 0.400)), 0.026, 0.006), (((-0.270, 0.570), (-0.240, 0.460), (-0.170, 0.390)), 0.036, 0.007), (((-0.300, 0.530), (-0.292, 0.430), (-0.268, 0.350)), 0.022, 0.006), (((-0.150, 0.365), (-0.225, 0.300)), 0.018, 0.005), (((0.180, 0.390), (0.162, 0.260)), 0.018, 0.005)): M(None, path, w, l)
    for x, z, h in ((-0.246, 0.310, -0.006), (0.151, 0.218, 0.004)): M(None, ((x, z + 0.015), (x, z - 0.015)), 0.013, h)
    M(None, ((0.300, 0.745), (0.262, 0.600), (0.225, 0.500)), 0.028, 0.006)
    # face: brow, cheek, nostril, mouth
    M(None, (S(0.030, 0.004), S(0.055, 0.010), S(0.078, 0.000)), 0.014, 0.007); M(None, (S(0.020, -0.040), S(0.055, -0.052), S(0.090, -0.040)), 0.030, 0.004); M(None, (S(0.085, -0.016), S(0.125, -0.014)), 0.012, -0.0025); M(None, (S(0.045, -0.010), S(0.072, -0.013)), 0.011, -0.007, sharp=1.0); M(None, (S(0.168, -0.010), S(0.184, -0.015)), 0.006, -0.006, sharp=1.0); M(None, (S(0.120, -0.034), S(0.155, -0.033), S(0.186, -0.030)), 0.005, -0.004, sharp=1.0); M(None, (S(0.155, -0.012), S(0.185, -0.012)), 0.014, 0.003)
    return m


@lru_cache(2)
def _goat_rest(shade):
    m = _goat_flesh(); b = Beast(m); r = np.random.default_rng(8); cut = 0.300
    for i, box in enumerate((dict(step=0.0082, hi=(cut, 9, 9)), dict(step=0.0041, lo=(cut, -9, -9)))):
        p, t, n = m.grow(**box); f = form('fur', p, t, m.way(p, t, n), n=n, shade=shade)
        b.add(('coat', 'face')[i], hairy(f, 9000 if i == 0 else 1500, 0.030 if i == 0 else 0.010, lie=None if i else (-0.55, 0, -1), stand=0.30, bend=0.3, where=(lambda P, N: smooth(0.10, 0.30, P[:, 2]) * (0.55 + 0.9 * (N[:, 2] < -0.1) + 0.7 * (N[:, 2] > 0.8))) if i == 0 else None, wide=1.3))
    for s, q in ((1, 'L'), (-1, 'R')):
        for k, (c, bone) in enumerate((('F', 'foot'), ('H', 'hoof'))):
            toe, heel = GOAT[c][:2]; w = toe[1] * s
            for j in (-1, 1): y = w + 0.0118 * j; b.add(f'claw {c}{q}{j}', _hoof((v(toe[0] - 0.019, y, 0.034), v(heel[0], y, 0.020)), (v(toe[0], y + 0.002 * j, 0), v(heel[0] + 0.002, y, 0)), (0.0108, 0.0125)), bone + q)
        c = _goat(0.058, -0.0115, 0.0265 * s); out = unit(v(0.28, s, 0.10)); b.add('eye ' + q, ball('eye', c, 0.0110, shade=0.62), 'head'); X = np.array([_goat(0, 0) * 0 + v(0.80, 0, -0.60) * 0 + v(1, -0.28 * s, 0) * x for x in (-1, 0, 1)]); b.add('pupil ' + q, rod('eye', c + out * 0.0103 + X * 0.0048, (0.0018, 0.0026, 0.0018), 8, fine=0.002, shade=0.03), 'head')
        # horns with rings, bent back; ears that hang
        h = PchipInterpolator(np.linspace(0, 1, 6), np.array([(0.345, 0.016, 0.838), (0.350, 0.021, 0.880), (0.337, 0.030, 0.925), (0.303, 0.042, 0.960), (0.255, 0.058, 0.975), (0.205, 0.076, 0.966)]))(np.linspace(0, 1, 90)) * v(1, s, 1); u = np.linspace(0, 1, 90); b.add('horn ' + q, rod('horn', h, 0.0150 * (1 - 0.82 * u ** 1.2) * (1 + 0.07 * (1 - u) * np.sin(u * 95)), 12, lengthwise=False, fine=0.0032, shade=0.50), 'head')
        u, t = np.meshgrid(np.linspace(0, 1, 14), np.linspace(-1, 1, 7), indexing='ij'); mid = PchipInterpolator((0, 0.25, 0.6, 1), np.array([(0.322, 0.028, 0.815), (0.318, 0.058, 0.812), (0.322, 0.078, 0.770), (0.332, 0.082, 0.705)]))(u); w = 0.020 * np.sin(np.pi * np.clip(u * 0.86 + 0.10, 0, 1)) ** 0.7
        E = mid + v(1, 0, 0.35) * (t * w)[..., None] + v(0, 1, 0.4) * (0.45 * w * (t * t - 0.5))[..., None]; b.add('ear ' + q, hairy(slab('fur', E * v(1, s, 1), 0.0035 * s, (0, 0, -1), shade=shade * 0.9), 160, 0.012, lie=(0, 0, -1), wide=1.1), 'head')
    root = np.array([m.onto([_goat(u, -0.06, y)])[0][0] for u, y in zip(r.uniform(0.115, 0.165, 22), r.normal(0, 0.008, 22))]); b.hair('beard', fall(m, root, np.tile(v(0.05, 0, -1), (22, 1)) + r.normal(0, 0.12, (22, 3)), r.uniform(0.05, 0.115, 22), 0.4, 0.001, 8, 0.10), 0.0045, kind='fur', hairs=90, loose=0.003, shade=shade * 1.2, wide=1.2)
    q = np.linspace(0.1, 1, 16)[:, None] * v(-0.050, 0, 0.040) + v(-0.295, 0, 0.585) + r.normal(0, 0.006, (16, 3)); b.hair('tail', fall(m, q, v(-0.9, 0, 0.1) + r.normal(0, 0.25, (16, 3)), r.uniform(0.040, 0.075, 16), 0.5, 0.002, 7, 0.1), 0.0050, kind='fur', hairs=120, loose=0.004, shade=shade * 0.9, wide=1.2)
    # the shaggy hair: belly, thighs, breast
    f = b.parts[0][0]; p, n = f['p'], f['n']; want = 1.0 * ((n[:, 2] < -0.25) & (np.abs(p[:, 2] - 0.40) < 0.08) & (p[:, 0] > -0.13)) + 1.1 * ((p[:, 0] < -0.22) & (p[:, 2] > 0.33) & (p[:, 2] < 0.54)) + 0.8 * ((np.abs(p[:, 1]) > 0.07) & (p[:, 2] < 0.45) & (p[:, 2] > 0.35)) + 0.9 * ((n[:, 0] > 0.45) & (p[:, 2] > 0.40) & (p[:, 2] < 0.66)); k = r.choice(len(p), 380, p=want / want.sum(), replace=False)
    b.hair('shag', fall(m, p[k] - n[k] * 0.002, n[k] * 0.35 + v(-0.45, 0, -0.75), r.uniform(0.035, 0.085, 380), 0.30, 0.001, 6, 0.12), 0.0065, kind='fur', hairs=2600, loose=0.006, shade=shade * 0.95, wide=1.2); return b


def goat(look=0.0, head=0.0, phase=None, name='goat', shade=0.42, **more):
    """A thin nanny goat, 0.65 m at the shoulder. `look`: radians it turns its head to the left. `head`: 1 lowered, -1 raised. `phase`: None stands, 0 to 1 is one stride of 0.52 m."""
    b = _goat_rest(shade); go = lambda p: p; M = {'trunk': (np.eye(3), v(0, 0, 0), v(0, 0, 0))}
    for q, k, when, dx in (('L', 'H', 0.0, -0.040), ('L', 'F', 0.25, 0.030), ('R', 'H', 0.5, 0.030), ('R', 'F', 0.75, -0.022)): _leg(M, GOAT, go, q, k, *((dx, 0, 0) if phase is None else _gait(phase, when, 0.16, 0.035)))
    way = lambda a, z: turn((0, 0, 1), z) @ turn((0, 1, 0), a); down, nose = np.interp(head, (-1, 0, 1), (-0.25, 0, 1.0)), np.interp(head, (-1, 0, 1), (-0.25, 0, -0.35)); R1, R2, R3 = way(down * 0.5, look * 0.3), way(down, look * 0.6), way(down + nose, look); o1, o2, o3 = v(0.185, 0, 0.585), v(0.250, 0, 0.675), v(0.318, 0, 0.775); a2 = o1 + R1 @ (o2 - o1); M.update(base=(R1, o1, o1), neck=(R2, o2, a2), head=(R3, o3, a2 + R2 @ (o3 - o2)))
    return named(name, b.pose(M, **more))


# ---- Birds ----------------------------------------------------------------------------------------------
def feathers(m, root, d, long, wide, off=0.001, lift=0.004, tip=0.55, up=6, across=5, shade=0.5, mark=None, barb=0.5, normal=None, droop=0.0, hem=0.55, hand=0, kind='feather'):
    """Feathers like tiles: they grow at `root` along `d`, lie on the skin of `m` and stand off at their tips. `mark`(along, across, which): how much darker each place is. With `normal` they stick out freely.
    `hem`: from there to the tip their edge is a line. `hand`: 1 or -1, the side that lies on top of the next one."""
    n = len(root); s, t = np.meshgrid(np.sin(np.linspace(0, np.pi / 2, up)), np.linspace(-1, 1, across), indexing='ij'); long, wide, off, lift, shade = (np.broadcast_to(np.asarray(x, float), n)[:, None, None] for x in (long, wide, off, lift, shade))
    N = m.normal(root) if normal is None else np.broadcast_to(np.asarray(normal, float), root.shape); d = unit(np.broadcast_to(d, root.shape)); lay, on = (N, d) if normal is None else (d, N); on = unit(on - lay * (on * lay).sum(1, keepdims=True)); N, d = (lay, on) if normal is None else (on, lay); side = np.cross(N, d); w = np.minimum(1, 0.35 + 2.2 * s) * np.sqrt(np.clip(1 - np.clip((s - tip) / (1.0001 - tip), 0, 1) ** 2, 0, 1)); T = (t * w)[None] * wide; at = (s - 0.10 * t * t * (1 - s))[None] * long
    P = root[:, None, None] + d[:, None, None] * at[..., None] + side[:, None, None] * T[..., None]; high = off + lift * s - 0.30 * T * t[None] + 0.16 * hand * T
    if normal is None:
        q = P.reshape(-1, 3)
        for _ in range(3): q = q + m.normal(q) * (high.ravel() - m.far(q))[:, None] * 0.9
        P = q.reshape(P.shape)
    else: P = P + N[:, None, None] * (high - droop * long * s[None] ** 2)[..., None]
    i = np.arange(up * across).reshape(up, across); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); first = np.arange(n)[:, None, None] * up * across; run = d[:, None, None] + side[:, None, None] * (barb * t)[None, ..., None]; shade = shade * np.ones((n, up, across))
    if mark is not None: shade = shade * (1 - mark(s[None], t[None] * (hand or 1), np.arange(n)[:, None, None]))
    k = [np.stack([i[:-1, c], i[1:, c]], 1)[s[1:, 0] > (hem if c == (-1 if hand >= 0 else 0) or not hand else max(hem, tip))] for c in (0, -1)]
    return form(kind, P.reshape(-1, 3), (q[None] + first).reshape(-1, 4), np.broadcast_to(run, P.shape).reshape(-1, 3), shade=shade.reshape(-1), hem=(np.concatenate(k)[None] + first).reshape(-1, 2)), np.repeat(root, up * across, 0)


def rows(m, a, b, count, apart, far=0.2):
    """Where feathers grow: rings around the line from a to b, each set off against the last, laid down to the skin."""
    a, b = v(*a), v(*b); T = unit(b - a); S = v(0, 1, 0); U = np.cross(T, S) * -1; U = U if U[2] > 0 or abs(U[2]) < 0.3 and U[0] < 0 else -U; out = []
    for i in range(count):
        c = a + (b - a) * i / (count - 1); w = np.linspace(-np.pi, np.pi, 72, endpoint=False); d = U * np.cos(w)[:, None] + S * np.sin(w)[:, None]; q = _march(m, c + d * far, -d, 0.0); hit = np.abs(m.far(q)) < 0.002; l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1) * (hit[1:] & hit[:-1]))]); k = max(3, int(round(l[-1] / apart))); x = np.interp((np.arange(k) + 0.5 * (i % 2) + 0.25) / k * l[-1], l, w); d = U * np.cos(x)[:, None] + S * np.sin(x)[:, None]; out.append(_march(m, c + d * far, -d, 0.0))
    out = np.concatenate(out); return out[np.abs(m.far(out)) < 0.001]


TILE = lambda s, t, i: 0.60 * smooth(0.80, 0.52, s)            # dark where the feather before ends


def _talon(p, d, down, long, r, hook):
    """A toe along a line that bends down, and its claw: two forms."""
    s = np.linspace(0, 1, 8)[:, None]; L = p + d * long * s + down * long * 0.32 * s ** 2.2; e = unit(L[-1] - L[-2]); u = np.linspace(0, 1, 7)[:, None]; c = L[-1] - e * 0.002 + e * hook * np.sin(u * 1.5) + down * hook * (1 - np.cos(u * 1.5)); return rod('skin', L, r * (1 - 0.30 * s[:, 0]) * (1 + 0.10 * np.cos(s[:, 0] * 18)), 8, fine=0.004, shade=0.50), rod('horn', c, r * 0.72 * (1 - u[:, 0]) + 0.0003, 7, fine=0.002, shade=0.12)


# ---- The hen --------------------------------------------------------------------------------------------
def _hen_flesh():
    m = Meat()
    m.loft([('trunk', (x, 0, a), (x, 0, b), w, c, e) for x, a, b, w, c, e in ((0.112, 0.160, 0.050, 0.040, 0.5, 0), (0.092, 0.186, 0.022, 0.064, 0.55, 0.1), (0.055, 0.202, 0.006, 0.078, 0.60, 0.22), (-0.005, 0.203, 0.001, 0.082, 0.62, 0.28), (-0.065, 0.197, 0.010, 0.075, 0.60, 0.28), (-0.115, 0.194, 0.044, 0.057, 0.5, 0.2), (-0.155, 0.200, 0.082, 0.040, 0.5, 0.1), (-0.182, 0.200, 0.130, 0.020, 0.5, 0))], 0.012, 0.3)
    m.loft([(b, (x, 0, z), (p, 0, q), w) for b, x, z, p, q, w in (('trunk', 0.015, 0.195, 0.128, 0.110, 0.062), ('base', 0.050, 0.226, 0.136, 0.165, 0.045), ('neck', 0.076, 0.259, 0.135, 0.213, 0.031), ('neck', 0.090, 0.286, 0.134, 0.250, 0.0225), ('head', 0.095, 0.307, 0.133, 0.280, 0.020), ('head', 0.103, 0.322, 0.133, 0.298, 0.016))], 0.02, 0.0)
    m.loft([('head', (x, 0, a), (x, 0, b), w) for x, a, b, w in ((0.094, 0.322, 0.302, 0.009), (0.106, 0.334, 0.294, 0.0155), (0.121, 0.338, 0.293, 0.0172), (0.135, 0.335, 0.296, 0.0150), (0.146, 0.329, 0.301, 0.0110), (0.154, 0.323, 0.306, 0.0065))], 0.008)
    m.cone('trunk', v(0.086, 0, 0.128), 0.054, v(0.080, 0, 0.078), 0.056, 0.03)
    M = m.muscle; M(None, ((0.075, 0.130), (-0.020, 0.128), (-0.125, 0.140)), 0.062, 0.014); M('head', ((0.118, 0.3265), (0.130, 0.3275), (0.142, 0.3215)), 0.0060, 0.0030); M('head', ((0.1300, 0.3190), (0.1302, 0.3185)), 0.0070, -0.0035, ends=1); return m


def _short(p):
    """She sits low: the neck shrinks into the breast, the head keeps its form."""
    k = smooth(0.185, 0.290, np.asarray(p, float)[..., 2:3]); return p + k * v(0.012, 0, -0.050)


@lru_cache(2)
def _hen(shade):
    m = _hen_flesh(); b = Beast(m); r = np.random.default_rng(4); cut = 0.270; add = lambda n, f: b.add(n, f[0], None, f[1])
    for i, box in enumerate((dict(step=0.0075, hi=(9, 9, cut)), dict(step=0.0026, lo=(-9, -9, cut)))): p, t, n = m.grow(**box); b.add(('down', 'head')[i], form(('feather', 'skin')[i], p, t, m.way(p, t, n), n=n, shade=(shade * 0.35, 0.44)[i]))
    # body and breast, from the tail to the neck: the one before always lies on the one behind
    q = rows(m, (0.128, 0, 0.150), (-0.158, 0, 0.112), 23, 0.0128); ok = (q[:, 2] > 0.014) & ((q[:, 2] < 0.18) | (q[:, 0] < 0.0)) & ~((q[:, 0] < 0.02) & (q[:, 0] > -0.09) & (np.abs(q[:, 1]) > 0.045) & (q[:, 2] > 0.095) & (q[:, 2] < 0.165)); q = q[ok]; q = q[m.normal(q)[:, 0] < 0.72]; f = np.array([(0.3, 0.0140 * (j + 0.5 * (i % 2)), 0.028 + 0.0118 * i) for i in range(11) for j in range(-6, 7)]); f = _march(m, f, v(-1, 0, 0), 0.0); q = np.concatenate([q, f[(m.normal(f)[:, 0] >= 0.68) & (np.abs(f[:, 1]) < 0.07) & (np.abs(m.far(f)) < 0.001)]]); add('body', feathers(m, q + r.normal(0, 0.0020, q.shape), v(-1, 0, -0.42) + r.normal(0, 0.13, q.shape), r.uniform(0.024, 0.037, len(q)), r.uniform(0.0072, 0.0098, len(q)), lift=r.uniform(0.0020, 0.0050, len(q)), tip=0.42, shade=shade * r.uniform(0.62, 1.18, len(q)), mark=TILE))
    # hackles: narrow and long, down over the shoulders
    q = rows(m, (0.106, 0, 0.316), (0.074, 0, 0.165), 14, 0.0085, far=0.12); ok = (q[:, 0] < 0.119) | (q[:, 2] < 0.288); q = q[ok]; w = smooth(0.31, 0.20, q[:, 2]); add('hackle', feathers(m, q + r.normal(0, 0.001, q.shape), v(-0.22, 0, -0.97) + r.normal(0, 0.05, q.shape), 0.017 + 0.027 * w, 0.0036 + 0.0030 * w, lift=0.0030 + 0.003 * w, tip=0.25, shade=shade * 1.15 * r.uniform(0.8, 1.15, len(q)), mark=lambda s, t, i: 0.6 * (np.abs(t) < 0.2) * smooth(0.2, 0.6, s)))
    # the folded wing: three rows of coverts, then the long feathers, then what shows of the longest behind them
    side = lambda p: m.from_side([(x, 0.3, z) for x, z in p]); y = v(1, -1, 1)
    def wing(name, a, b_, n, long, wide, off, way, mark=TILE, up=6):
        u = np.linspace(0, 1, n); q = side(np.stack([np.interp(u, np.linspace(0, 1, len(a)), [p[k] for p in a]) for k in (0, 1)], 1)); e = side(np.stack([np.interp(u, np.linspace(0, 1, len(b_)), [p[k] for p in b_]) for k in (0, 1)], 1)) if b_ else q + v(*way)
        for s, k in ((1, 'L'), (-1, 'R')): f = v(1, s, 1); add(f'{name} {k}', feathers(m, q * f, (e - q) * f + r.normal(0, 0.0012 if b_ else 0.0045, q.shape), np.linalg.norm(e - q, axis=1) if b_ else long * r.uniform(0.8, 1.2, n), wide, off, 0.0035, up=up, tip=0.72 if b_ else 0.45, shade=shade * r.uniform(0.8, 1.1, n), mark=mark, hem=0.2 if up > 6 else 0.5, hand=-s))
    pale = lambda s, t, i: 0.55 * smooth(0.1, -0.9, t) + 0.30 * (np.abs(t) < 0.12)
    wing('primaries', ((-0.030, 0.105), (-0.040, 0.125)), ((-0.178, 0.112), (-0.192, 0.148)), 5, 0, 0.0085, 0.004, None, pale, 10); wing('secondaries', ((0.020, 0.088), (-0.010, 0.128), (-0.040, 0.158)), ((-0.115, 0.070), (-0.150, 0.110), (-0.152, 0.150)), 10, 0, 0.0115, 0.007, None, pale, 10)
    for i, (x, z0, z1, n, l) in enumerate(((0.000, 0.086, 0.160, 9, 0.042), (0.014, 0.090, 0.168, 10, 0.036), (0.028, 0.089, 0.165, 10, 0.034), (0.041, 0.095, 0.169, 10, 0.030), (0.053, 0.096, 0.163, 9, 0.027), (0.064, 0.102, 0.163, 8, 0.025), (0.074, 0.107, 0.156, 7, 0.022))): wing(f'coverts {i}', ((x + 0.010, z0), (x, (z0 + z1) / 2), (x - 0.014, z1)), None, n, l, 0.0080, 0.0085 + 0.0012 * i, (-0.03, 0, -0.008))
    # the tail: two halves like a tent
    for s, k in ((1, 'L'), (-1, 'R')):
        n = 7; a = np.linspace(0.30, 1.28, n); d = np.stack([-np.cos(a), 0.16 * s + 0 * a, np.sin(a)], 1); q = np.stack([-0.158 + 0.012 * np.sin(a), 0.011 * s + 0 * a, 0.150 + 0.038 * np.linspace(0, 1, n)], 1) + np.arange(n)[:, None] * v(0, -0.0012 * s, 0); add('tail ' + k, feathers(m, q, d, 0.108 + 0.012 * np.sin(a * 2), 0.0145, normal=v(0.1, s, 0.1), droop=0.10, lift=0.0, up=9, tip=0.75, shade=shade * 0.75, mark=pale, hem=0.3))
    q = rows(m, (-0.135, 0, 0.150), (-0.176, 0, 0.165), 4, 0.016, far=0.12); add('rump', feathers(m, q, v(-0.94, 0, 0.49), 0.050, 0.0105, lift=0.012, shade=shade * 0.9, mark=TILE))
    # beak a little open, comb, wattles, eye
    b.add('beak', rod('horn', [(0.1440, 0, 0.3178), (0.1530, 0, 0.3176), (0.1625, 0, 0.3145), (0.1695, 0, 0.3085)], (0.0076, 0.0064, 0.0042, 0.0007), 12, fine=0.002, shade=0.62), 'head'); b.add('jaw', rod('horn', [(0.1430, 0, 0.3070), (0.1530, 0, 0.3056), (0.1645, 0, 0.3035)], (0.0060, 0.0044, 0.0008), 10, fine=0.002, shade=0.50), 'head')
    x = np.linspace(0, 1, 41); X = 0.1530 - 0.048 * x; low = np.interp(x, (0, 0.25, 0.6, 1), (0.3230, 0.3335, 0.3365, 0.3330)); high = low + 0.003 + (0.0045 + 0.0065 * np.abs(np.sin(np.pi * (x * 4.5 + 0.1))) ** 1.5) * np.sin(np.pi * (0.03 + 0.94 * x)) ** 0.6; e = np.linspace(-0.15, 1, 5)[None]; b.add('comb', slab('skin', np.stack([X[:, None] + 0 * e, 0.0014 * np.sin(x * 9)[:, None] * e + 0.0014, low[:, None] + (high - low)[:, None] * e], -1), 0.0030, (0, 0, 1), shade=0.40), 'head')
    for s, k in ((1, 'L'), (-1, 'R')):
        y = v(1, s, 1); b.add('wattle ' + k, ball('skin', v(0.1475, 0.0062, 0.2935) * y, 0.0090, (0.55, 0.28, 1.0), 9, shade=0.38), 'head'); q = m.from_side([(0.1300, 0.3, 0.3187)])[0]; c = q * y + v(0, -0.0022 * s, 0); o = unit(v(0.25, s, 0.05)); b.add('eye ' + k, ball('eye', c, 0.0058, shade=0.95, n=12), 'head'); b.add('pupil ' + k, ball('eye', c + o * 0.0037, 0.0027, n=9, shade=0.02), 'head')
        a = np.linspace(0, 2 * np.pi, 19); b.add('lid ' + k, rod('skin', np.stack([0.1300 + 0.0064 * np.cos(a), np.full(19, 0.0), 0.3187 + 0.0056 * np.sin(a)], 1) + v(0, 1, 0) * s * (q[1] + 0.0002 - 0.09 * (0.0064 * np.cos(a)))[:, None], 0.0014, 6, fine=0.0015, shade=0.06), 'head')
    b.parts = [({**f, 'p': _short(f['p'])}, *W) for f, *W in b.parts]; _tied(b); return b


def _tied(b):
    """Both shanks drawn forward under the breast, tied together with string; the toes stick out at the side (-y)."""
    a = [v(0.010, -0.046, 0.020), v(-0.004, -0.060, 0.010)]; e = [v(0.112, -0.094, 0.020), v(0.103, -0.107, 0.011)]
    for i in (0, 1):
        s = np.linspace(0, 1, 9)[:, None]; b.add(f'shank {i}', rod('skin', a[i] + (e[i] - a[i]) * s, 0.0052 + 0.0012 * (2 * s[:, 0] - 1) ** 4, 9, lengthwise=False, fine=0.004, shade=0.52), 'trunk'); d = unit(e[i] - a[i])
        for j, (w, l) in enumerate(((-0.55, 0.030), (0.0, 0.040), (0.55, 0.030), (2.7, 0.015))): f = turn((0, 0, 1), w + 0.12 * i) @ d; toe, claw = _talon(e[i], unit(f + v(0, 0, 0.10 - 0.04 * i)), v(0, 0, -0.45 + 0.35 * i), l, 0.0036, 0.007); b.add(f'toe {i}{j}', toe, 'trunk'); b.add(f'claw {i}{j}', claw, 'trunk')
    m = (a[0] + a[1] + 2 * e[0] + 2 * e[1]) / 6; d = unit(e[0] - a[0]); w = np.linspace(0, 2 * np.pi * 4.3, 90); u = unit(a[1] - a[0] - d * ((a[1] - a[0]) @ d)); q = np.cross(d, u); coil = m + u * (0.0150 * np.cos(w))[:, None] + q * (0.0078 * np.sin(w))[:, None] + d * (0.0014 * w / 1.6 - 0.009 + 0.0012 * np.sin(w * 0.7))[:, None]; b.add('string', rod('straw', coil, 0.0016, 6, fine=0.003, shade=0.70), 'trunk')
    g = coil[-1]; b.add('string end', rod('straw', [g, g + v(0.012, -0.014, 0.004), g + v(0.030, -0.030, -0.006), v(g[0] + 0.050, g[1] - 0.034, 0.003), v(g[0] + 0.078, g[1] - 0.052, 0.003)], 0.0016, 6, fine=0.004, shade=0.70), 'trunk')


def hen(look=0.0, head=0.0, name='hen', shade=0.55, **more):
    """A farm hen that lies on her breast with tied legs, 0.29 m high, head up, beak a little open. `look`: radians she turns her head to the left. `head`: 1 drawn in (above 0.6 the crop swells out), -1 stretched up."""
    b = _hen(shade); way = lambda a, z: turn((0, 0, 1), z) @ turn((0, 1, 0), a); lean = np.interp(head, (-1, 0, 1), (0.10, 0, -0.45)); R1, R2, R3 = way(lean, look * 0.15), way(lean * 1.6, look * 0.45), way(0, look); o1, o2, o3 = (_short(q) for q in (v(0.080, 0, 0.180), v(0.102, 0, 0.235), v(0.112, 0, 0.292))); sink = v(0, 0, np.interp(head, (-1, 0, 1), (0.012, 0, -0.018))); a1 = o1 + sink * 0.3; a2 = a1 + R1 @ (o2 - o1) + sink * 0.4; a3 = a2 + R2 @ (o3 - o2) + sink * 0.3
    return named(name, b.pose(dict(trunk=(np.eye(3), v(0, 0, 0), v(0, 0, 0)), base=(R1, o1, a1), neck=(R2, o2, a2), head=(R3, o3, a3)), **more))


# ---- The hawk -------------------------------------------------------------------------------------------
FIST = 0.040            # the hawk's toes go round a fist this thick: a bar along y that lies under the origin
BARS = lambda s, t, i: 0.90 * smooth(0.56, 0.68, s) * smooth(0.95, 0.88, s)          # one dark bar on each breast feather: together they are the rows


def _hawk_flesh():
    m = Meat()
    m.loft([(b, (x, 0, z), (p, 0, q), w, c, 0) for b, x, z, p, q, w, c in (('head', 0.030, 0.372, 0.000, 0.374, 0.012, 0.5), ('head', 0.043, 0.352, -0.016, 0.356, 0.022, 0.5), ('neck', 0.034, 0.328, -0.014, 0.336, 0.021, 0.5), ('trunk', 0.046, 0.302, -0.032, 0.316, 0.038, 0.5), ('trunk', 0.064, 0.272, -0.044, 0.290, 0.055, 0.45),
        ('trunk', 0.074, 0.235, -0.054, 0.256, 0.062, 0.42), ('trunk', 0.072, 0.198, -0.062, 0.220, 0.060, 0.42), ('trunk', 0.058, 0.162, -0.068, 0.184, 0.053, 0.45), ('trunk', 0.032, 0.130, -0.072, 0.148, 0.042, 0.5), ('trunk', -0.004, 0.104, -0.076, 0.118, 0.028, 0.5), ('trunk', -0.045, 0.086, -0.082, 0.094, 0.015, 0.5))], 0.02, 0.0)
    m.both('trunk', v(0.018, 0.030, 0.150), 0.032, v(-0.008, 0.031, 0.072), 0.012, 0.02)
    # folded wings lie on the sides: a wrist in front, the arm back along the body
    m.both('trunk', v(0.036, 0.049, 0.270), 0.017, v(-0.052, 0.034, 0.150), 0.015, 0.03); return m


def _hood_flesh():
    m = Meat(); m.cone('head', v(0.006, 0, 0.352), 0.0285, v(0.022, 0, 0.350), 0.0255, 0.01); m.cone('head', v(0.026, 0, 0.349), 0.021, v(0.036, 0, 0.346), 0.0145, 0.012); m.both('head', v(0.0215, 0.0145, 0.353), 0.0145, v(0.017, 0.0145, 0.352), 0.0145, 0.006); m.cone('head', v(0.008, 0, 0.332), 0.0265, v(0.010, 0, 0.320), 0.0285, 0.012); return m


@lru_cache(2)
def _hawk(shade):
    m = _hawk_flesh(); b = Beast(m); r = np.random.default_rng(12); add = lambda n, f: b.add(n, f[0], None, f[1]); dark = shade * 0.50
    p, t, n = m.grow(step=0.0065, lo=(-9, -9, 0.06), hi=(9, 9, 0.345)); b.add('down', form('feather', p, t, m.way(p, t, n), n=n, shade=shade * 0.6))
    q = rows(m, (0.009, 0, 0.325), (-0.020, 0, 0.115), 20, 0.0135, far=0.14); q = q + r.normal(0, 0.0011, q.shape); f = m.normal(q); arm = (np.abs(q[:, 1]) > 0.046) & (q[:, 0] < 0.056) & (q[:, 2] > 0.235); breast = (f[:, 0] > 0.10 - 0.5 * smooth(0.27, 0.31, q[:, 2])) & ~arm; down = v(-0.10, 0, -1)
    add('breast', feathers(m, q[breast], down + r.normal(0, 0.05, q[breast].shape), 0.0300, 0.0090, lift=0.0025, up=9, across=5, shade=shade * r.uniform(1.25, 1.55, breast.sum()), mark=BARS, hem=0.95))
    back = ~breast & (q[:, 2] > 0.13); add('back', feathers(m, q[back], v(-0.25, 0, -1) + r.normal(0, 0.05, q[back].shape), 0.032, 0.0105, lift=0.0035, shade=dark * r.uniform(0.8, 1.15, back.sum()), mark=TILE))
    for s, k in ((1, 'L'), (-1, 'R')):
        y = v(1, s, 1); q = rows(m, (0.016, 0.031, 0.150), (-0.006, 0.031, 0.072), 7, 0.0120, far=0.06); ok = (np.abs(q[:, 1] - 0.031) < 0.05) & (q[:, 2] > 0.068); add('thigh ' + k, feathers(m, q[ok] * y, v(-0.22, 0, -1), 0.030, 0.0070, lift=0.004, up=8, shade=shade * 1.35, mark=lambda s, t, i: 0.65 * (BARS(s, t, i) > 0.3), hem=0.95))
        # the wing: small feathers over the wrist, the arm feathers, the long hand feathers that reach over the tail
        A, C, o = unit(v(-0.42, 0, -0.91)), unit(v(0.91, 0, -0.42)), v(0.020, 0, 0.292); side = lambda l, c: m.from_side([o + A * x + C * z + v(0, 0.3, 0) for x, z in zip(np.broadcast_to(l, np.shape(c)), c)]); out = unit(v(-0.30, 1, 0.10)); long = lambda q, tip: (tip - q, np.linalg.norm(tip - q, axis=1))
        for i, (tip, w0, w1, n, off, wide, tone) in enumerate((((-0.116, 0.024, -0.018), -0.008, 0.012, 7, 0.004, 0.0080, 0.55), ((-0.093, 0.050, 0.058), -0.024, 0.030, 9, 0.0065, 0.0095, 0.80))):
            u = np.linspace(0, 1, n); q = side(0.098, np.linspace(w0, w1, n)); e = v(*tip) + (u[:, None] - 0.5) * ((0.012, 0, -0.058), (0.056, 0, -0.026))[i]; D, L = long(q, e); band = lambda s, t, i: 0.55 * smooth(0.2, 0.6, np.sin(s * (22 if len(i) == 7 else 17))) + 0.35 * smooth(0.0, 0.9, t)
            add(f'long feathers {i} {k}', feathers(m, q * y, D * y, L, wide, off + 0.0011 * u, 0.0, 0.80, 18, 5, dark * tone * 1.7, band, normal=out * y, droop=0.02, hem=0.12, hand=-s))
        for i, (l, n, w, L) in enumerate(((0.078, 9, 0.0078, 0.050), (0.054, 9, 0.0078, 0.040), (0.036, 8, 0.0078, 0.032), (0.018, 7, 0.0075, 0.028), (0.002, 6, 0.0070, 0.026))): q = side(l, np.linspace(-0.032 + 0.002 * i, 0.034 + 0.001 * i, n) + 0.002 * (i % 2)); add(f'coverts {i} {k}', feathers(m, q * y, (A + r.normal(0, 0.04, q.shape)) * y, L, w, 0.0085 - 0.0014 * i, 0.003, up=6, tip=0.6, shade=dark * r.uniform(0.85, 1.25, n), mark=TILE, hem=0.4, hand=-s))
        # the tail, a narrow roof with broad bars
        u = np.arange(6); D = np.stack([-0.205 + 0 * u, s * (0.018 + 0.021 * u), -0.98 + 0 * u], 1); q = np.stack([-0.062 - 0.0018 * (5 - u), s * (0.002 + 0.0022 * u), 0.118 - 0.002 * u], 1); add('tail ' + k, feathers(m, q, D, 0.252 - 0.0035 * u, 0.0125, 0, 0.0, 0.88, 26, 5, dark * 1.75, lambda s, t, i: 0.72 * smooth(0.0, 0.45, np.sin(s * 25 + 0.6)) * (s < 0.96), normal=v(-1, 0.32 * s, 0.2), hem=0.25))
        _hawk_foot(b, s, k)
    q = rows(m, (-0.050, 0, 0.125), (-0.070, 0, 0.085), 4, 0.012, far=0.10); add('vent', feathers(m, q, v(-0.3, 0, -1), 0.045, 0.0095, lift=0.004, shade=shade * np.where(q[:, 0] > -0.065, 1.5, 0.6), hem=0.6)); _hood(b, r); return b


def _hawk_foot(b, s, k):
    """Yellow shank, four toes round the fist, the claws, a strap round the ankle that hangs down over the fist, a bell."""
    y = s * 0.030; b.add('shank ' + k, rod('skin', [(-0.010, y, 0.080), (-0.007, y, 0.045), (-0.001, y, 0.013)], (0.0062, 0.0050, 0.0062), 10, lengthwise=False, fine=0.004, shade=0.62), 'trunk'); R = FIST + 0.0045; ring = lambda a, y, r: np.stack([r * np.sin(a), y, r * np.cos(a) - FIST], -1)
    for j, (way, a, w, r) in enumerate(((1, 1.18, 0.000, 0.0046), (1, 0.92, 0.019, 0.0042), (1, 0.96, -0.017, 0.0042), (-1, 0.80, -0.004, 0.0050))):
        u = np.linspace(0, 1, 9); b.add(f'toe {j}{k}', rod('skin', ring(way * a * u, y + s * w * np.sin(u * 1.5), R + 0.004 * np.sin(np.pi * u)), r * (1 - 0.28 * u) * (1 + 0.10 * np.cos(u * 22)), 9, fine=0.004, shade=0.62), 'trunk')
        u = np.linspace(0, 1, 9); x = way * (a + 0.02 + 0.42 * u); b.add(f'claw {j}{k}', rod('horn', ring(x, y + s * w * np.ones(9), R + 0.0055 * np.sin(np.pi * np.minimum(1, 0.25 + 0.80 * u)) - 0.0050 * u ** 2), r * 0.80 * (1 - u ** 1.3) + 0.0003, 8, fine=0.002, shade=0.07), 'trunk')
    a = np.linspace(0, 2 * np.pi, 21); c = v(-0.0045, y, 0.028); b.add('cuff ' + k, strap('leather', c + np.stack([0.0068 * np.cos(a), 0.0068 * np.sin(a), 0 * a], 1), np.stack([np.cos(a), np.sin(a), 0 * a], 1), 0.0048, 0.0014, shade=0.20), 'trunk')
    a = np.linspace(0.12, 1.62, 12); q = np.concatenate([[(0.003, y * 1.05, 0.026)], ring(a, y * 1.10 - 0.012 * s * (a / 1.6) ** 2, FIST + 0.0085), [(0.046 + 0.004 * np.sin(z * 40 + s), s * (0.020 - 0.09 * z), -FIST - z) for z in np.linspace(0.015, 0.135, 10)]]); n = np.concatenate([[(0.7, 0, 0.7)], ring(a, 0 * a, 1.0) + v(0, 0, FIST), np.tile(v(1, 0.25 * s, 0), (10, 1))]); b.add('jess ' + k, strap('leather', q, n, 0.0058, 0.0015, shade=0.34), 'trunk'); b.add('bell ' + k, ball('metal', c + v(-0.011, s * 0.003, 0.004), 0.0066, shade=0.75), 'trunk')


def _hood(b, r):
    """The leather hood: it covers the eyes, the beak looks out in front, a knot of small feathers stands on top."""
    m = _hood_flesh(); p, t, n = m.grow(step=0.0030, lo=(-9, -9, 0.3235)); b.add('hood', form('leather', p, t, m.way(p, t, n), n=n, shade=0.24), 'head')
    for s in (1, -1):
        c = PchipInterpolator(np.linspace(0, 1, 6), np.array([(0.0395, 0.3575), (0.0320, 0.3645), (0.0170, 0.3690), (0.0010, 0.3610), (-0.0080, 0.3430), (-0.0110, 0.3250)]))(np.linspace(0, 1, 40)); q = m.from_side(np.stack([c[:, 0], 0 * c[:, 0] + 0.3, c[:, 1]], 1)) * v(1, s, 1); b.add(f'seam {s}', rod('leather', q, 0.0010, 6, fine=0.003, shade=0.60), 'head')
    a = np.linspace(0, 2 * np.pi, 41); d = np.stack([np.cos(a), np.sin(a), 0 * a], 1); q = _march(m, v(0.010, 0, 0.3245) + d * 0.08, -d, 0.0); b.add('hood rim', rod('leather', q, 0.0021, 7, fine=0.004, shade=0.42), 'head')
    a = np.linspace(-1.9, 1.9, 25); q = _march(m, v(0.0400, 0, 0.3440) + np.stack([0 * a, np.sin(a), np.cos(a)], 1) * 0.06, -np.stack([0 * a, np.sin(a), np.cos(a)], 1), 0.0); b.add('hood mouth', rod('leather', q, 0.0016, 6, fine=0.003, shade=0.42), 'head')
    b.add('beak', rod('horn', [(0.040, 0, 0.3445), (0.0510, 0, 0.3450), (0.0600, 0, 0.3410), (0.0642, 0, 0.3325), (0.0625, 0, 0.3258)], (0.0095, 0.0088, 0.0066, 0.0034, 0.0005), 12, fine=0.002, shade=0.45), 'head'); b.add('jaw', rod('horn', [(0.040, 0, 0.3365), (0.050, 0, 0.3342), (0.0572, 0, 0.3325)], (0.0070, 0.0055, 0.0015), 10, fine=0.002, shade=0.30), 'head')
    top = v(0.002, 0, 0.3790); b.add('knot', ball('leather', top + v(0, 0, 0.0050), 0.0068, (1, 1, 0.8), shade=0.50), 'head'); b.add('knot foot', rod('leather', [top + v(0, 0, -0.004), top + v(0, 0, 0.002)], (0.0085, 0.0050), 9, fine=0.002, shade=0.25), 'head'); k = np.arange(15); D = np.stack([0.15 - 1.15 * ((k * 0.618) % 1), 0.75 * ((k * 0.382 + 0.2) % 1) - 0.375, 0.9 + 0 * k], 1)
    b.add('plume', feathers(m, np.tile(top + v(0, 0, 0.0080), (15, 1)) + D * v(0.004, 0.005, 0), D, r.uniform(0.030, 0.048, 15), 0.0034, 0, 0, 0.35, 9, 3, 0.80, normal=v(1, 0, 0.5) + D * v(0, 1, 0), droop=0.42, hem=2)[0], 'head')


def hawk(look=0.0, name='hawk', shade=0.55, **more):
    """A hooded hawk upright on a fist, 0.38 m from the feet to the crown, the plume 0.05 above it, the tail 0.13 below the feet. Origin where the feet stand, see FIST. `look`: radians it turns its head to the left."""
    R = lambda f: turn((0, 0, 1), look * f); a, c = v(0.004, 0, 0.300), v(0.008, 0, 0.332)
    return named(name, _hawk(shade).pose(dict(trunk=(np.eye(3), v(0, 0, 0), v(0, 0, 0)), neck=(R(0.5), a, a), head=(R(1.0), c, c)), **more))
