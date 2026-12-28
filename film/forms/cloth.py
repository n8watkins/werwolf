"""Cloth that really falls. A garment is cut loose around the standing body, then the body moves into its pose and takes it along.

The folds come from weight, spare cloth and the body underneath, nobody draws them.
"""
import numpy as np
from numba import njit
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes


def weld(p, t):
    """Throw away points no triangle uses."""
    use = np.unique(t); new = np.full(len(p), -1); new[use] = np.arange(len(use)); return p[use], new[t], use


def melt(a, b, k):
    """The smaller of two distances, with a soft seam."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)


class Around:
    """The space around a body in rest, as a grid of distances, out of which garments are cut."""
    def __init__(self, p, n, lo, hi, step):
        self.lo, self.step = np.array(lo, float), step; self.n = np.ceil((np.array(hi) - lo) / step).astype(int) + 1; self.ax = [lo[i] + np.arange(self.n[i]) * step for i in range(3)]; self.X = np.meshgrid(*self.ax, indexing='ij', sparse=True); self.tree, self.nn = cKDTree(p), n

    def body(self, ease):
        """Distance to the skin less `ease`, near the body only. The skin is flat for a centimetre round each of its points, so that the points do not show."""
        q = np.stack(np.broadcast_arrays(*self.X), -1).reshape(-1, 3); d, i = self.tree.query(q, distance_upper_bound=ease + 0.06, workers=2); far = ~np.isfinite(d); i[far] = 0; s = ((q - self.tree.data[i]) * self.nn[i]).sum(1); d = np.sqrt(s * s + (np.sqrt((d * d - s * s).clip(0)) - 0.010).clip(0) ** 2); d = np.where(s < 0, -d, d); d[far] = ease + 0.06; return (d - ease).reshape(self.n)

    def cone(self, a, ra, b, rb, wide=1.0):
        """A round cone from a to b, `wide` times as wide to the sides (y) as from front to back."""
        a, b = np.array(a, float), np.array(b, float); X, Y, Z = self.X; s = np.array([1, 1 / wide, 1]); ab = b - a; t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / max(ab @ ab, 1e-9), 0, 1)
        return np.sqrt((X - a[0] - ab[0] * t) ** 2 + ((Y - a[1] - ab[1] * t) * s[1]) ** 2 + (Z - a[2] - ab[2] * t) ** 2) - (ra + (rb - ra) * t)

    def skin(self, field, keep):
        """The surface where the field is nought, cut open where `keep` says no."""
        p, t, _, _ = marching_cubes(field.astype(np.float32), 0.0, spacing=(self.step,) * 3); p = p + self.lo; ok = keep(p); t = t[ok[t].all(1)]; n, part = connected_components(coo_matrix((np.ones(len(t) * 2), (t[:, :2].ravel(), t[:, 1:].ravel())), (len(p),) * 2), directed=False); t = t[part[t[:, 0]] == np.bincount(part[t[:, 0]]).argmax()]; p, t, _ = weld(p, t)   # no loose scraps
        E = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])                                       # marching cubes leaves slivers: the points slide apart
        for _ in range(6):
            m, c = np.zeros_like(p), np.bincount(E[:, 0], minlength=len(p)) + np.bincount(E[:, 1], minlength=len(p))
            for k in range(3): m[:, k] = np.bincount(E[:, 0], p[E[:, 1], k], len(p)) + np.bincount(E[:, 1], p[E[:, 0], k], len(p))
            p = 0.5 * p + 0.5 * m / np.maximum(c, 1)[:, None]
        B = border(t); c = np.bincount(B.ravel(), minlength=len(p)); i = c > 0                                   # a cut runs along the little triangles in steps: its edge is drawn smooth
        for _ in range(14): m = np.stack([np.bincount(B[:, 0], p[B[:, 1], k], len(p)) + np.bincount(B[:, 1], p[B[:, 0], k], len(p)) for k in range(3)], 1); p[i] = 0.5 * p[i] + 0.5 * m[i] / c[i, None]
        return p, t


def pairs(t):
    """Every edge once, and for every two triangles that meet the two far corners."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); far = np.concatenate([t[:, 2], t[:, 0], t[:, 1]]); s = np.sort(e, 1); o = np.lexsort((s[:, 1], s[:, 0])); s, far = s[o], far[o]; same = (s[1:] == s[:-1]).all(1); first = np.concatenate([[True], ~same]); return s[first], np.stack([far[:-1][same], far[1:][same]], 1), s


def border(t):
    """The points along open edges."""
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); return u[c == 1]


@njit(cache=True, fastmath=True)
def _pull(x, m, e, rest, soft, give, lam):
    for i in range(len(e)):
        a, b = e[i, 0], e[i, 1]; w = m[a] + m[b]
        if w == 0: continue
        dx, dy, dz = x[a, 0] - x[b, 0], x[a, 1] - x[b, 1], x[a, 2] - x[b, 2]; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-12; c = l - rest[i]
        if give and c < 0: k = 0.12                                  # cloth pushes back far less than it pulls
        else: k = 1.0
        s = -k * c / (w + soft) / l; x[a, 0] += m[a] * s * dx; x[a, 1] += m[a] * s * dy; x[a, 2] += m[a] * s * dz; x[b, 0] -= m[b] * s * dx; x[b, 1] -= m[b] * s * dy; x[b, 2] -= m[b] * s * dz


@njit(cache=True, fastmath=True)
def _touch(x, old, near, bp, bn, bv, thick, cling, floor, m, slip):
    """Keep the cloth off the skin and off the floor; where it clings, it stays near."""
    for i in range(len(x)):
        if m[i] == 0: continue
        for c in range(near.shape[1]):
            j = near[i, c]
            if j < 0: continue
            d = (x[i, 0] - bp[j, 0]) * bn[j, 0] + (x[i, 1] - bp[j, 1]) * bn[j, 1] + (x[i, 2] - bp[j, 2]) * bn[j, 2]; g = 0.0
            if d < thick: g = thick - d
            elif c == 0 and cling[i] > 0 and d > cling[i]: g = (cling[i] - d) * 0.5
            if g != 0:
                for k in range(3): x[i, k] += bn[j, k] * g
                if d < thick or c == 0:                              # rubbing: it goes along with the skin
                    vx = [x[i, 0] - old[i, 0] - bv[j, 0], x[i, 1] - old[i, 1] - bv[j, 1], x[i, 2] - old[i, 2] - bv[j, 2]]; vn = vx[0] * bn[j, 0] + vx[1] * bn[j, 1] + vx[2] * bn[j, 2]
                    for k in range(3): x[i, k] -= slip * (vx[k] - vn * bn[j, k])
        if x[i, 2] < floor + thick:
            x[i, 2] = floor + thick; x[i, 0] -= 0.7 * (x[i, 0] - old[i, 0]); x[i, 1] -= 0.7 * (x[i, 1] - old[i, 1])


class Cloth:
    """A piece of cloth: p, t in rest, how much spare cloth it has, how stiff it is. `cling`: how far each point may leave the skin (0: as it likes). `hold`: points that stay fixed to the skin."""
    def __init__(self, p, t, spare=1.05, stiff=0.3, cling=None, hold=None, thick=0.006, heavy=1.0):
        self.p, self.t, self.x, self.v = p.copy(), t, p.copy(), np.zeros_like(p); self.e, self.b, _ = pairs(t); L = lambda e: np.linalg.norm(p[e[:, 0]] - p[e[:, 1]], axis=1); self.re, self.rb = L(self.e) * spare, L(self.b) * spare
        self.soft_b = 2 * (1 / max(stiff, 1e-3) - 1); self.cling = np.zeros(len(p)) if cling is None else cling; self.thick, self.heavy = thick, heavy; self.m = np.ones(len(p)); self.hold = None if hold is None else np.nonzero(hold)[0]; r = np.random.default_rng(4); o = r.permutation(len(self.e)); self.e, self.re = self.e[o], self.re[o]
        if self.hold is not None: self.m[self.hold] = 0

    def tie(self, bp, bn):
        """Fix the held points to the skin as it is now."""
        if self.hold is not None: self.tree = cKDTree(bp); d, i = self.tree.query(self.x[self.hold], k=4); w = 1 / (d + 1e-3); self.to, self.tw = i, w / w.sum(1, keepdims=True); self.off = self.x[self.hold] - np.einsum('ij,ijk->ik', self.tw, bp[i]); self.on = ((self.off) * bn[i[:, 0]]).sum(1)

    def step(self, bp, bn, old, dt=1 / 60, parts=8, floor=0.0, drag=1.2, wind=(0, 0, 0), slip=0.25):
        """One moment: the skin moves from `old` to `bp`, the cloth follows."""
        g = np.array([0, 0, -9.81 * self.heavy]) + np.asarray(wind, float); h = dt / parts; tree = cKDTree(bp); _, near = tree.query(self.x, k=3, distance_upper_bound=0.12, workers=2); near = np.where(near >= len(bp), -1, near)
        for s in range(parts):
            f0, f1 = s / parts, (s + 1) / parts; a, b = old + (bp - old) * f0, old + (bp - old) * f1; last = self.x.copy(); self.v = (self.v + g * h) * np.exp(-drag * h); sp = np.linalg.norm(self.v, axis=1, keepdims=True); self.v *= np.minimum(1, 6.0 / np.maximum(sp, 1e-9)); self.x = self.x + self.v * h
            if self.hold is not None: self.x[self.hold] = np.einsum('ij,ijk->ik', self.tw, b[self.to]) + bn[self.to[:, 0]] * self.on[:, None]
            for _ in range(3): _pull(self.x, self.m, self.e, self.re, 0.0, True, 0.0); _pull(self.x, self.m, self.b, self.rb, self.soft_b, False, 0.0); _touch(self.x, last, near, b, bn, b - a, self.thick, self.cling, floor, self.m, slip)
            self.v = (self.x - last) / h
        return self.x


def carried(p, t, x, run):
    """The run of the cloth in rest, carried along to where the cloth is now."""
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); d0, d1 = p[e[:, 1]] - p[e[:, 0]], x[e[:, 1]] - x[e[:, 0]]; n = len(p); A, B = np.zeros((n, 3, 3)), np.zeros((n, 3, 3))
    for i in range(3):
        for j in range(3): A[:, i, j] = np.bincount(e[:, 0], d0[:, i] * d0[:, j], n); B[:, i, j] = np.bincount(e[:, 0], d1[:, i] * d0[:, j], n)
    F = B @ np.linalg.pinv(A + np.eye(3) * 1e-9, rcond=1e-3); r = np.einsum('nij,nj->ni', F, run); return r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-9)
