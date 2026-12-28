"""What the pen needs to know: solid forms, seen from an eye, lit by lamps.

A form is a dict with
  kind   what it is made of, see KINDS
  p, t   its points (n, 3) in metres and its triangles (m, 3)
  run    for every point the way its surface runs: the grain of wood, the fall of cloth, the lie of the hair
  shade  how light the stuff is, 0 to 1, one number or one for every point (left out: what KINDS says)
  edge   False for the lords: no light ever catches their edge
  seen   False: only its shadow is in the picture
x is to the right, y into the picture, z up.
"""
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, map_coordinates

# how light each stuff is, how long a stroke on it is (in points of a picture 1280 wide), how much the hand strays
KINDS = dict(skin=(0.95, 34, 0.05), cloth=(0.60, 84, 0.05), dark=(0.34, 84, 0.05), wood=(0.45, 90, 0.02), hair=(0.20, 60, 0.05), fur=(0.40, 26, 0.16), feather=(0.55, 20, 0.08), metal=(0.75, 30, 0.03),
             clay=(0.60, 34, 0.04), lime=(0.92, 42, 0.12), mud=(0.42, 60, 0.05), stone=(0.55, 44, 0.08), leather=(0.30, 34, 0.05), straw=(0.60, 40, 0.10), horn=(0.70, 18, 0.05), eye=(0.95, 8, 0.03), flame=(1.0, 20, 0.05), rag=(0.5, 40, 0.04), sky=(1.0, 200, 0.02))
NAMES = list(KINDS)


def unit(a, axis=-1): return a / np.maximum(np.linalg.norm(a, axis=axis, keepdims=True), 1e-9)


def normals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.zeros_like(p, float)
    for i in range(3):
        for k in range(3): n[:, k] += np.bincount(t[:, i], f[:, k], len(p))
    return unit(n)


def form(kind, p, t, run=None, **more):
    p, t = np.asarray(p, float), np.asarray(t, np.int64)
    if t.shape[1] == 4: t = np.concatenate([t[:, [0, 1, 2]], t[:, [0, 2, 3]]])
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return dict(kind=kind, p=p, t=t, run=np.tile([0.0, 0, 1], (len(p), 1)) if run is None else np.broadcast_to(np.asarray(run, float), p.shape).copy(), **more)


def moved(f, R=None, at=(0, 0, 0), size=1.0):
    """The same form turned by R, `size` times as large, put down at `at`."""
    R = np.eye(3) if R is None else np.asarray(R, float); return {**f, 'p': f['p'] @ R.T * size + np.asarray(at, float), 'run': f['run'] @ R.T}


def turn(axis, angle):
    """Rotation about an axis, angle in radians."""
    a = unit(np.asarray(axis, float)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(angle) * K + (1 - np.cos(angle)) * K @ K


class Eye:
    """A camera at `at` that looks to `to`; `lens` is how many degrees wide it sees."""
    def __init__(self, at, to, lens=40, size=(1280, 720), roll=0.0):
        self.w, self.h = size; self.at, self.to = np.array(at, float), np.array(to, float); f = unit(np.array(to, float) - self.at); r = unit(np.cross(f, [0, 0, 1.0])) if abs(f[2]) < 0.999 else np.array([1.0, 0, 0]); u = np.cross(r, f)
        if roll: c, s = np.cos(np.radians(roll)), np.sin(np.radians(roll)); r, u = c * r + s * u, c * u - s * r
        self.axes = np.stack([r, u, f]); self.k = self.w / 2 / np.tan(np.radians(lens) / 2)

    def see(self, p):
        q = (p - self.at) @ self.axes.T; z = np.where(np.abs(q[..., 2]) < 1e-4, 1e-4, q[..., 2]); return np.stack([self.w / 2 + q[..., 0] / z * self.k, self.h / 2 - q[..., 1] / z * self.k, q[..., 2]], -1)


@njit(cache=True, fastmath=True)
def _paint(q, tri, w, h, k, near, depth, which, bu, bv, base):
    """q: points in the eye's own axes. Keeps for every point of the picture the nearest triangle and where on it."""
    cx, cy = w / 2.0, h / 2.0; px = np.empty((4, 5)); poly = np.empty((4, 5))
    for m in range(len(tri)):
        a, b, c = tri[m, 0], tri[m, 1], tri[m, 2]; za, zb, zc = q[a, 2], q[b, 2], q[c, 2]
        if za < near and zb < near and zc < near: continue
        n = 0                                                      # corners: x y z and the weights of a and b
        for i in range(3):
            i0, i1 = tri[m, i], tri[m, (i + 1) % 3]; z0, z1 = q[i0, 2], q[i1, 2]
            if z0 >= near:
                poly[n, 0], poly[n, 1], poly[n, 2] = q[i0, 0], q[i0, 1], z0; poly[n, 3] = 1.0 if i == 0 else 0.0; poly[n, 4] = 1.0 if i == 1 else 0.0; n += 1
            if (z0 >= near) != (z1 >= near):
                f = (near - z0) / (z1 - z0); j = (i + 1) % 3
                for d in range(3): poly[n, d] = q[i0, d] + (q[i1, d] - q[i0, d]) * f
                poly[n, 3] = (1.0 - f if i == 0 else 0.0) + (f if j == 0 else 0.0); poly[n, 4] = (1.0 - f if i == 1 else 0.0) + (f if j == 1 else 0.0); n += 1
        for i in range(n): px[i, 0] = cx + poly[i, 0] / poly[i, 2] * k; px[i, 1] = cy - poly[i, 1] / poly[i, 2] * k; px[i, 2] = 1.0 / poly[i, 2]; px[i, 3] = poly[i, 3]; px[i, 4] = poly[i, 4]
        for s in range(1, n - 1):
            x0, y0, x1, y1, x2, y2 = px[0, 0], px[0, 1], px[s, 0], px[s, 1], px[s + 1, 0], px[s + 1, 1]; area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0)
            if abs(area) < 1e-9: continue
            i0, i1 = max(0, int(np.floor(min(y0, y1, y2)))), min(h - 1, int(np.ceil(max(y0, y1, y2)))); j0, j1 = max(0, int(np.floor(min(x0, x1, x2)))), min(w - 1, int(np.ceil(max(x0, x1, x2))))
            for i in range(i0, i1 + 1):
                Y = i + 0.5
                for j in range(j0, j1 + 1):
                    X = j + 0.5; w1 = ((X - x0) * (y2 - y0) - (Y - y0) * (x2 - x0)) / area; w2 = ((x1 - x0) * (Y - y0) - (y1 - y0) * (X - x0)) / area; w0 = 1 - w1 - w2
                    if w0 < -1e-7 or w1 < -1e-7 or w2 < -1e-7: continue
                    iz = w0 * px[0, 2] + w1 * px[s, 2] + w2 * px[s + 1, 2]
                    if iz > depth[i, j]:
                        depth[i, j] = iz; which[i, j] = base + m
                        bu[i, j] = (w0 * px[0, 2] * px[0, 3] + w1 * px[s, 2] * px[s, 3] + w2 * px[s + 1, 2] * px[s + 1, 3]) / iz; bv[i, j] = (w0 * px[0, 2] * px[0, 4] + w1 * px[s, 2] * px[s, 4] + w2 * px[s + 1, 2] * px[s + 1, 4]) / iz


def paint(eye, p, t, near=0.03):
    S = (eye.h, eye.w); depth, which, u, v = np.zeros(S), np.full(S, -1, np.int64), np.zeros(S, np.float32), np.zeros(S, np.float32); _paint((p - eye.at) @ eye.axes.T, t, eye.w, eye.h, eye.k, near, depth, which, u, v, 0); return depth, which, u, v


class Scene:
    """All forms of one moment as one heap of triangles."""
    def __init__(self, forms):
        self.forms = forms; n = np.cumsum([0] + [len(f['p']) for f in forms]); m = np.cumsum([0] + [len(f['t']) for f in forms]); self.first_p, self.first_t = n, m; cat = lambda x: np.concatenate(x) if len(x) else np.zeros((0, 3))
        self.p = cat([f['p'] for f in forms]); self.t = cat([f['t'] + n[i] for i, f in enumerate(forms)]).astype(np.int64); self.n = cat([f['n'] if 'n' in f else normals(f['p'], f['t']) for f in forms]); self.run = cat([f['run'] for f in forms])
        self.shade = np.concatenate([np.broadcast_to(np.asarray(f.get('shade', KINDS[f['kind']][0]), float), len(f['p'])) for f in forms]); self.of = np.repeat(np.arange(len(forms)), np.diff(m)); self.casts = np.repeat([f.get('casts', f['kind'] not in ('flame', 'sky')) for f in forms], np.diff(m)); self.seen = np.repeat([f.get('seen', True) for f in forms], np.diff(m))


class View:
    """Everything about every point of the picture."""
    def __init__(self, eye, scene):
        self.eye, self.scene = eye, scene; iz, self.which, u, v = paint(eye, scene.p, scene.t * scene.seen[:, None]); self.some = self.which >= 0; w = np.where(self.some, self.which, 0); T = scene.t[w]; B = np.stack([u, v, 1 - u - v], -1)
        mix = lambda a: np.einsum('hwk,hwkc->hwc', B, a[T]).astype(np.float32); self.z = np.where(self.some, 1 / np.maximum(iz, 1e-9), 1e9).astype(np.float32); self.pos = mix(scene.p); self.nor = unit(mix(scene.n)); self.shade = np.einsum('hwk,hwk->hw', B, scene.shade[T]).astype(np.float32)
        self.id = np.where(self.some, scene.of[w], -1); ray = self.pos - eye.at.astype(np.float32); away = np.einsum('hwk,hwk->hw', self.nor, ray) > 0; self.nor[away] *= -1; self.look = -unit(ray)
        kinds = np.array([NAMES.index(f['kind']) for f in scene.forms] + [-1]); self.kind = kinds[self.id]; self.edge = np.array([f.get('edge', True) for f in scene.forms] + [True])[self.id]

    def is_(self, *kinds): return np.isin(self.kind, [NAMES.index(k) for k in kinds])


class Lamp:
    """A light at a point. Six eyes look out of it: what they see is lit, what lies behind is in shadow.
    `open` narrows it to a cone: (direction, inner degrees, outer degrees). `size` is how wide the flame is in metres."""
    def __init__(self, scene, at, power=1.0, open=None, size=0.02, detail=1024, near=0.02):
        self.at, self.power, self.open, self.size, self.d = np.array(at, float), power, open, size, detail; f = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1.0]]); u = np.array([[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 1, 0], [0, 1, 0.0]])
        self.axes = np.stack([np.cross(f, u), u, f], 1); self.far = np.zeros((6, detail, detail)); t = scene.t[scene.casts]; k = detail / 2.0
        for i in range(6): S = (detail, detail); _paint((scene.p - self.at) @ self.axes[i].T, t, detail, detail, k, near, self.far[i], np.zeros(S, np.int64), np.zeros(S, np.float32), np.zeros(S, np.float32), 0)

    def on(self, pos, nor, bias=0.012, soft=9):
        """How much light falls on each point, and how much of it gets there past the shadows."""
        d = self.at - pos; r2 = np.maximum((d * d).sum(-1), 1e-4); r = np.sqrt(r2); d = d / r[..., None]; face = (d * nor).sum(-1).clip(0, 1); L = self.power * face / r2
        if self.open is not None: a = np.degrees(np.arccos((-d @ unit(np.array(self.open[0], float))).clip(-1, 1))); L = L * (1 - smooth(self.open[1], self.open[2], a))
        rng = np.random.default_rng(3); q = pos + nor * (bias * 0.6 + 0.004 * r)[..., None]; hit = np.zeros(pos.shape[:-1], np.float32); side = unit(np.cross(d, [0.31, 0.17, 0.94])); up = np.cross(d, side)
        for i in range(soft):
            a, s = i * 2.4, np.sqrt((i + 0.5) / soft) * self.size / 2; hit += _past(self.far, self.axes, (q + side * (np.cos(a) * s) + up * (np.sin(a) * s) - self.at).reshape(-1, 3), self.d, bias).reshape(hit.shape)
        return L.astype(np.float32), hit / soft


@njit(cache=True, fastmath=True)
def _past(far, axes, q, d, bias):
    out = np.zeros(len(q), np.float32)
    for m in range(len(q)):
        x, y, z = q[m]; ax, ay, az = abs(x), abs(y), abs(z); f = (0 if x > 0 else 1) if ax >= ay and ax >= az else ((2 if y > 0 else 3) if ay >= az else (4 if z > 0 else 5)); A = axes[f]
        u, v, w = A[0, 0] * x + A[0, 1] * y + A[0, 2] * z, A[1, 0] * x + A[1, 1] * y + A[1, 2] * z, A[2, 0] * x + A[2, 1] * y + A[2, 2] * z; i, j = min(d - 1, max(0, int(d / 2 - v / w * d / 2))), min(d - 1, max(0, int(d / 2 + u / w * d / 2))); iz = far[f, i, j]
        if iz <= 0 or 1 / iz > w - bias: out[m] = 1
    return out


class Sun:
    """Light from far away: the moon. `to` is the way it shines."""
    def __init__(self, scene, to, middle, wide, power=1.0, size=0.01, detail=2400):
        self.power, self.size, self.d = power, size, detail; f = unit(np.array(to, float)); r = unit(np.cross(f, [0, 0, 1.0] if abs(f[2]) < 0.99 else [0, 1.0, 0])); self.axes = np.stack([r, np.cross(r, f), f]); self.mid, self.k = np.array(middle, float), detail / wide; back = 200.0
        q = (scene.p - self.mid) @ self.axes.T; q[:, 2] += back; q[:, :2] *= q[:, 2:] / back; S = (detail, detail); self.far = np.zeros(S); self.back = back                    # a very long lens is as good as none
        _paint(q, scene.t[scene.casts], detail, detail, self.k * back, 1.0, self.far, np.zeros(S, np.int64), np.zeros(S, np.float32), np.zeros(S, np.float32), 0)

    def on(self, pos, nor, bias=0.02, soft=9):
        face = (nor @ -self.axes[2]).clip(0, 1); q = (pos + nor * bias * 0.6 - self.mid) @ self.axes.T; hit = np.zeros(pos.shape[:-1], np.float32); z = q[..., 2] + self.back
        for i in range(soft):
            a, s = i * 2.4, np.sqrt((i + 0.5) / soft) * self.size; x, y = self.d / 2 + (q[..., 0] + np.cos(a) * s) * self.k, self.d / 2 - (q[..., 1] + np.sin(a) * s) * self.k; ok = (x > 0) & (y > 0) & (x < self.d - 1) & (y < self.d - 1)
            iz = self.far[np.where(ok, y, 0).astype(int), np.where(ok, x, 0).astype(int)]; hit += ~ok | (iz <= 0) | (1 / np.maximum(iz, 1e-9) > z - bias)
        return (self.power * face).astype(np.float32), hit / soft


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def keys(t, *k):
    """A value at second t, moving softly from key to key: (second, value), (second, value) ..."""
    for (a, p), (b, q) in zip(k, k[1:]):
        if t < b: return np.asarray(p, float) + (np.asarray(q, float) - np.asarray(p, float)) * smooth(a, b, t)
    return np.asarray(k[-1][1], float)


@njit(cache=True, fastmath=True)
def _nooks(z, nor, pos, some, k, reach, step):
    """How far each point sits in a nook: folds, armpits, the corners of the eyes."""
    h, w = z.shape; out = np.zeros((h, w), np.float32); n = 14
    for i in range(0, h, step):
        for j in range(0, w, step):
            if not some[i, j]: continue
            r = reach * k / z[i, j]; r = min(max(r, 3.0), 90.0); s = 0.0
            for m in range(n):
                a = m * 2.399963 + ((i * 7 + j * 13) % 16) * 0.39; d = r * np.sqrt((m + 0.5) / n); y, x = int(i + np.sin(a) * d), int(j + np.cos(a) * d)
                if x < 0 or y < 0 or x >= w or y >= h or not some[y, x]: continue
                dx, dy, dz = pos[y, x, 0] - pos[i, j, 0], pos[y, x, 1] - pos[i, j, 1], pos[y, x, 2] - pos[i, j, 2]; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6
                c = (dx * nor[i, j, 0] + dy * nor[i, j, 1] + dz * nor[i, j, 2]) / l; s += max(0.0, c - 0.12) * max(0.0, 1 - l / (2.2 * reach))
            v = min(1.0, 2.6 * s / n)
            for y in range(i, min(h, i + step)):
                for x in range(j, min(w, j + step)): out[y, x] = v
    return out


def nooks(view, reach=0.05, step=2): return gaussian_filter(_nooks(view.z.astype(np.float64), view.nor, view.pos, view.some, view.eye.k, reach, step), step * 0.9)


def clay(forms, eye, lamp=None, ground=None):
    """A quick grey picture, to look at forms before they are drawn. Gives (h, w) from 0 to 1."""
    s = Scene(forms); v = View(eye, s); at = lamp if lamp is not None else eye.at + eye.axes[0] * -1.2 + eye.axes[1] * 1.4; d = np.linalg.norm(np.median(s.p, 0) - np.array(at, float)); L, past = Lamp(s, at, power=d * d * 1.0, size=0.06).on(v.pos, v.nor)
    fill = 0.18 + 0.12 * (v.nor @ v.look.reshape(-1, 3).mean(0).astype(np.float32)).clip(0, 1); return np.where(v.some, ((0.75 * L * past + fill) * (0.35 + 0.65 * v.shade) * (1 - 0.7 * nooks(v))).clip(0, 1) ** 0.6, 0.12)
