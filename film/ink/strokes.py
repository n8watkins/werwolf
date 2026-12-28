"""Pen strokes that belong to a surface.

Every form gets its strokes once, from the first few to so many that it is nearly black. They lie along its run and are
spread so evenly that the first hundred look as well placed as the first thousand. Each stroke knows which triangle it
lies on, so it goes along when the form moves. A drawing then only decides which of them are needed, and how thick.
"""
import numpy as np
import cv2
from numba import njit
from solid import KINDS, normals, unit

FINER = 1.32                 # from one level to the next the strokes stand so much closer


@njit(cache=True)
def _neighbours(t, n):
    """For every edge of every triangle the triangle on its other side, or -1."""
    m = len(t); key = np.empty(3 * m, np.int64)
    for i in range(m):
        for k in range(3): a, b = t[i, k], t[i, (k + 1) % 3]; key[3 * i + k] = min(a, b) * n + max(a, b)
    o = np.argsort(key); out = np.full((m, 3), -1, np.int64); i = 0
    while i < 3 * m - 1:
        if key[o[i]] == key[o[i + 1]]: a, b = o[i], o[i + 1]; out[a // 3, a % 3] = b // 3; out[b // 3, b % 3] = a // 3; i += 2
        else: i += 1
    return out


@njit(cache=True, fastmath=True)
def _way(p, t, run, fn, m, w0, w1, w2, cs, sn, out):
    """The run at a point of a triangle, laid flat into it and turned by an angle."""
    a, b, c = t[m, 0], t[m, 1], t[m, 2]; x = [run[a, k] * w0 + run[b, k] * w1 + run[c, k] * w2 for k in range(3)]; n = fn[m]; d = x[0] * n[0] + x[1] * n[1] + x[2] * n[2]
    for k in range(3): x[k] -= n[k] * d
    l = np.sqrt(x[0] ** 2 + x[1] ** 2 + x[2] ** 2)
    if l < 1e-6: out[:] = 0; return False
    x = [q / l for q in x]; y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]
    for k in range(3): out[k] = x[k] * cs + y[k] * sn
    return True


@njit(cache=True, fastmath=True)
def _walk(p, t, run, fn, nb, m0, u0, v0, angle, bend, half, step, K, tri, bu, bv, on, crease):
    """Walk from one point along the run, both ways, over the triangles, until it is long enough or an edge comes."""
    d = np.empty(3); last = np.empty(3); q = np.empty(3)
    tri[K] = m0; bu[K] = u0; bv[K] = v0; on[K] = True
    for s in (1, -1):
        m, w0, w1 = m0, u0, v0; w2 = 1 - w0 - w1; first = True; ang = angle
        for i in range(1, K + 1):
            if i * step > half: break
            left = step; ok = True; ang = angle + bend * i * s
            if not _way(p, t, run, fn, m, w0, w1, w2, np.cos(ang), np.sin(ang), d): break
            if first:
                for k in range(3): d[k] *= s
                first = False
            else:
                c = d[0] * last[0] + d[1] * last[1] + d[2] * last[2]
                if c < 0:
                    for k in range(3): d[k] = -d[k]
                    c = -c
                if c < 0.75: break
            for k in range(3): last[k] = d[k]
            for hop in range(12):
                a, b, c = t[m, 0], t[m, 1], t[m, 2]
                # how the weights change along d
                e1 = [p[b, k] - p[a, k] for k in range(3)]; e2 = [p[c, k] - p[a, k] for k in range(3)]; d11 = e1[0] ** 2 + e1[1] ** 2 + e1[2] ** 2; d12 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2]; d22 = e2[0] ** 2 + e2[1] ** 2 + e2[2] ** 2; D = d11 * d22 - d12 * d12
                if D < 1e-20: ok = False; break
                g1 = d[0] * e1[0] + d[1] * e1[1] + d[2] * e1[2]; g2 = d[0] * e2[0] + d[1] * e2[1] + d[2] * e2[2]; r1 = (d22 * g1 - d12 * g2) / D; r2 = (d11 * g2 - d12 * g1) / D; r0 = -r1 - r2; go = left; side = -1
                if r0 < -1e-12 and -w0 / r0 < go: go = max(0.0, -w0 / r0); side = 1          # leaves over the edge opposite a: b-c
                if r1 < -1e-12 and -w1 / r1 < go: go = max(0.0, -w1 / r1); side = 2          # opposite b: c-a
                if r2 < -1e-12 and -w2 / r2 < go: go = max(0.0, -w2 / r2); side = 0          # opposite c: a-b
                w0 += r0 * go; w1 += r1 * go; w2 += r2 * go; left -= go
                if side < 0: break
                n = nb[m, side]
                if n < 0: ok = False; break
                c = fn[m, 0] * fn[n, 0] + fn[m, 1] * fn[n, 1] + fn[m, 2] * fn[n, 2]
                if c < crease: ok = False; break
                for k in range(3): q[k] = p[a, k] * w0 + p[b, k] * w1 + p[t[m, 2], k] * w2
                A, B, C = t[n, 0], t[n, 1], t[n, 2]; ia, ib = t[m, side], t[m, (side + 1) % 3]; wa, wb = (w0, w1, w2)[side], (w0, w1, w2)[(side + 1) % 3]; s2 = max(wa + wb, 1e-12); wa /= s2; wb /= s2
                w0 = wa if A == ia else (wb if A == ib else 0.0); w1 = wa if B == ia else (wb if B == ib else 0.0); w2 = 1 - w0 - w1; m = n
                x = d[0] * fn[m, 0] + d[1] * fn[m, 1] + d[2] * fn[m, 2]; l = 0.0                  # lie flat on the next one
                for k in range(3): d[k] -= fn[m, k] * x; l += d[k] ** 2
                l = np.sqrt(l) + 1e-12
                for k in range(3): d[k] /= l; last[k] = d[k]
            if not ok: break
            j = K + s * i; tri[j] = m; bu[j] = w0; bv[j] = w1; on[j] = True


@njit(cache=True, fastmath=True)
def _sow(p, t, run, fn, area_to, pick, U, V, spread, long, levels, tries, close):
    """Throw seeds, level by level; keep one only if no kept stroke lies too near: far along the run, near across it."""
    N = len(pick); keep = np.empty(N, np.int64); lev = np.empty(N, np.int64); pos = np.empty((N, 3)); way = np.empty((N, 3)); nor = np.empty((N, 3)); n = 0; reach = long * close; cell = reach; H = 1 << 18; head = np.full(H, -1, np.int64); nxt = np.full(N, -1, np.int64); d = np.empty(3); at = 0
    for l in range(levels):
        s = spread / FINER ** l; got = 0
        for i in range(tries[l]):
            if at >= N: break
            m = np.searchsorted(area_to, pick[at]); u, v = U[at], V[at]; at += 1
            if m >= len(t): m = len(t) - 1
            if u + v > 1: u, v = 1 - u, 1 - v
            w = 1 - u - v; a, b, c = t[m]; x, y, z = p[a, 0] * u + p[b, 0] * v + p[c, 0] * w, p[a, 1] * u + p[b, 1] * v + p[c, 1] * w, p[a, 2] * u + p[b, 2] * v + p[c, 2] * w
            if not _way(p, t, run, fn, m, u, v, w, 1.0, 0.0, d): continue
            X, Y, Z = int(np.floor(x / cell)), int(np.floor(y / cell)), int(np.floor(z / cell)); free = True
            for I in range(X - 1, X + 2):
                for J in range(Y - 1, Y + 2):
                    for Q in range(Z - 1, Z + 2):
                        j = head[((I * 73856093) ^ (J * 19349663) ^ (Q * 83492791)) & (H - 1)]
                        while j >= 0:
                            dx, dy, dz = x - pos[j, 0], y - pos[j, 1], z - pos[j, 2]; f = nor[j, 0] * fn[m, 0] + nor[j, 1] * fn[m, 1] + nor[j, 2] * fn[m, 2]
                            if f > 0.2:
                                g = dx * way[j, 0] + dy * way[j, 1] + dz * way[j, 2]; r2 = dx * dx + dy * dy + dz * dz - g * g
                                if (g / reach) ** 2 + r2 / (s * s) < 1: free = False; break
                            j = nxt[j]
                        if not free: break
                    if not free: break
                if not free: break
            if not free: continue
            h = ((X * 73856093) ^ (Y * 19349663) ^ (Z * 83492791)) & (H - 1); keep[n] = at - 1; lev[n] = l; pos[n] = (x, y, z); way[n] = d; nor[n] = fn[m]; nxt[n] = head[h]; head[h] = n; n += 1
    return keep[:n], lev[:n]


class Strokes:
    """The strokes of one form. `fine` is the closest they ever stand, in metres, `long` how long one is."""
    def __init__(self, p, t, run, fine, long, coarse=None, stray=0.05, turn=0.0, seed=1, where=None, points=6, crease=0.72):
        r = np.random.default_rng(seed); t = np.ascontiguousarray(t, np.int64); p = np.ascontiguousarray(p, float); fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); a = np.linalg.norm(fn, axis=1) / 2; fn = fn / np.maximum(2 * a, 1e-12)[:, None]
        area = np.where(np.ones(len(t), bool) if where is None else where, a, 0); total = area.sum(); coarse = coarse or fine * 5; levels = int(np.ceil(np.log(coarse / fine) / np.log(FINER))) + 1; coarse = fine * FINER ** (levels - 1); K = points
        close = 0.55; want = [total / (coarse / FINER ** l * long * close * 2.2) for l in range(levels)]; tries = np.array([int(min(6e5, 7 * w)) + 4 for w in want]); N = int(tries.sum()); pick = np.sort(r.random(N)) * 0 + r.random(N) * total; U, V = r.random(N), r.random(N)
        run = np.ascontiguousarray(run, float); c, s = np.cos(turn), np.sin(turn)
        if turn: n = normals(p, t); flat = unit(run - n * (run * n).sum(1, keepdims=True)); run = flat * c + np.cross(n, flat) * s
        to = np.cumsum(area); keep, self.level = _sow(p, t, run, fn, to, pick, U, V, coarse, long, levels, tries, close); n = len(keep); u, v = U[keep], V[keep]; f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; m = np.minimum(np.searchsorted(to, pick[keep]), len(t) - 1)
        nb = _neighbours(t, len(p)); J = 2 * K + 1; self.tri, self.u, self.v, self.on = np.zeros((n, J), np.int64), np.zeros((n, J)), np.zeros((n, J)), np.zeros((n, J), bool); L = long * r.uniform(0.55, 1.3, n) * r.choice([1, 0.55], n, p=[0.75, 0.25]); A, B = r.normal(0, stray, n), r.normal(0, stray * 0.35, n)
        for i in range(n): _walk(p, t, run, fn, nb, m[i], u[i], v[i], A[i], B[i], L[i] / 2, long * 1.3 / 2 / K, K, self.tri[i], self.u[i], self.v[i], self.on[i], crease)
        self.space = coarse / FINER ** self.level.astype(float); self.t = t; self.luck = r.random((n, 4)); self.beat = r.uniform(3, 9, n); x = np.linspace(-1, 1, J)[None]; self.K = K; self.n = n; self.len = L

    def places(self, p, n):
        """Where the strokes are now, with the points `p` and normals `n` of the form."""
        T = self.t[self.tri]; w = np.stack([self.u, self.v, 1 - self.u - self.v], -1); return np.einsum('skc,skcd->skd', w, p[T]), np.einsum('skc,skcd->skd', w, n[T])


def lay(sheet, eye, z, some, idmap, me, st, P, N, want, colour, thick, near, far, r, wobble=0.5, scale=1.0, slack=0.02, least=0.0):
    """Draw those strokes of one form which are needed. `want` (h, w): how much of the colour each point should get, 0 to 1.
    `near` and `far`: how close strokes stand where everything and where hardly anything is wanted, in points of the picture. `least`: shorter ones are left out."""
    if not st.n: return 0
    q = eye.see(P); x, y, d = q[..., 0], q[..., 1], q[..., 2]; h, w = z.shape; ok = st.on & (d > 0.05) & (x > -20) & (y > -20) & (x < w + 20) & (y < h + 20); alive = ok.sum(1) >= 3; i = np.nonzero(alive)[0]
    if not len(i): return 0
    x, y, d, ok, P, N = x[i], y[i], d[i], ok[i], P[i], N[i]; inside = (x >= 1) & (y >= 1) & (x < w - 2) & (y < h - 2); X, Y = np.clip(x, 0, w - 1).astype(int), np.clip(y, 0, h - 1).astype(int)
    seen = np.zeros(ok.shape, bool)
    for a, b in ((0, 0), (1, 0), (0, 1)): u, v = np.clip(X + a, 0, w - 1), np.clip(Y + b, 0, h - 1); seen |= (idmap[v, u] == me) & (z[v, u] > d - slack - 0.004 * d)
    ok &= seen | ~inside; W = np.where(ok, want[Y, X], 0)
    # how far apart these strokes stand on the picture, seen from here
    t = np.gradient(P, axis=1); t /= np.maximum(np.linalg.norm(t, axis=2, keepdims=True), 1e-9); s = np.cross(N, t); e = 1e-3; a, b, c = (eye.see(P + k * e)[..., :2] - np.stack([x, y], -1) for k in (s, t, 0 * t)); L = np.maximum(np.hypot(b[..., 0], b[..., 1]), 1e-9); apart = np.abs(a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]) / L / e * st.space[i][:, None]
    need = scale * near * (far / near) ** (1 - np.clip(W, 0, 1)); on = ok & (W > 0.03) & (apart >= need); J = ok.shape[1]; lines, widths = [], []; luck = st.luck[i]; move = r.normal(0, wobble * scale, (len(i), 2, 2)); fat = r.uniform(0.9, 1.1, len(i)); col = tuple(float(round(c * 255)) for c in colour); count = 0; beat = st.beat[i]
    for m in np.nonzero(on.sum(1) >= 3)[0]:
        o = on[m]; j = 0
        while j < J:
            if not o[j]: j += 1; continue
            k = j
            while k < J and o[k]: k += 1
            if k - j >= 3 and np.hypot(x[m, k - 1] - x[m, j], y[m, k - 1] - y[m, j]) >= least:
                f = np.linspace(0, 1, k - j); full = np.arange(j, k) / (J - 1.0); c = np.clip(f / (0.10 + 0.25 * luck[m, 0]), 0, 1) ** 0.8 * np.clip((1 - f) / (0.15 + 0.35 * luck[m, 1]), 0, 1) ** 0.9; g = W[m, j:k]
                wd = scale * (thick[0] + (thick[1] - thick[0]) * g ** 1.2) * (0.72 + 0.6 * luck[m, 2]) * fat[m] * c * (1 + 0.2 * np.sin(full * beat[m] + luck[m, 3] * 6.3)); q = np.stack([x[m, j:k], y[m, j:k]], 1) + move[m, 0] * (1 - f)[:, None] + move[m, 1] * f[:, None]; _one(sheet.a, q * sheet.up, np.maximum(wd, 0.3 * scale) * sheet.up, col); count += 1
            j = k
    return count


def _one(sheet, q, w, col):
    """One stroke: a line of points, made round, with a width at each."""
    if len(q) < 3: return
    f = np.linspace(0, len(q) - 1, (len(q) - 1) * 3 + 1); i = np.minimum(f.astype(int), len(q) - 2); u = (f - i)[:, None]; a, b, c, d = q[np.maximum(i - 1, 0)], q[i], q[i + 1], q[np.minimum(i + 2, len(q) - 1)]
    p = 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3); w = np.interp(f, np.arange(len(w)), w); g = np.gradient(p, axis=0); g /= np.maximum(np.hypot(g[:, 0], g[:, 1]), 1e-6)[:, None]; n = np.stack([-g[:, 1], g[:, 0]], 1) * (w * 0.5)[:, None]
    cv2.fillPoly(sheet, [np.round((np.concatenate([p + n, (p - n)[::-1]]) - 0.5) * 64).astype(np.int32)], col, cv2.LINE_AA, 6)
