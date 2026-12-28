"""What the pen needs to know about every point of a picture.

The house and the bodies are the same solid forms as in the realistic shot (film/shadow). Here they are laid down
point by point: how far away, which way the surface looks, which way its grain runs, what it is, and how much of the
one lantern reaches it. Nothing is drawn yet.
"""
import os, sys
import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shadow'))
import room, shot

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache')
unit = room.unit


class Eye:
    def __init__(self, size, at, to, wide, dist=None):
        self.w, self.h = size; self.at = np.array(at, float); f = unit(np.array(to, float) - self.at); r = unit(np.cross(f, [0, 0, 1.0])); u = np.cross(r, f)
        self.axes = np.stack([r, u, f]); self.k = self.w * (dist or abs(self.at[1])) / wide

    def see(self, p):
        q = (p - self.at) @ self.axes.T; z = np.maximum(q[:, 2], 1e-3)
        return np.stack([self.w / 2 + q[:, 0] / z * self.k, self.h / 2 - q[:, 1] / z * self.k, q[:, 2]], 1)


def fill(buffers, eye, p, tri, values):
    """A plain depth-buffered painter of triangles. `values` are given per point and blended over each triangle."""
    s = eye.see(p); a, b, c = s[tri[:, 0]], s[tri[:, 1]], s[tri[:, 2]]
    ok = (np.minimum(np.minimum(a[:, 2], b[:, 2]), c[:, 2]) > 0.05)
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    x0 = np.floor(np.minimum(np.minimum(a[:, 0], b[:, 0]), c[:, 0])); x1 = np.ceil(np.maximum(np.maximum(a[:, 0], b[:, 0]), c[:, 0]))
    y0 = np.floor(np.minimum(np.minimum(a[:, 1], b[:, 1]), c[:, 1])); y1 = np.ceil(np.maximum(np.maximum(a[:, 1], b[:, 1]), c[:, 1]))
    ok &= (np.abs(area) > 1e-6) & (x1 > 0) & (y1 > 0) & (x0 < eye.w) & (y0 < eye.h)
    idx = np.nonzero(ok)[0]
    if not len(idx): return
    x0, x1, y0, y1 = (np.clip(q[idx], 0, m).astype(int) for q, m in ((x0, eye.w), (x1, eye.w), (y0, eye.h), (y1, eye.h)))
    # triangles of like size are painted together
    n = np.maximum(x1 - x0, y1 - y0); depth = buffers['depth'].ravel(); which = buffers['tri']; frag = []
    for lo, hi in ((0, 2), (2, 4), (4, 8), (8, 16), (16, 32), (32, 64), (64, 128), (128, 4096)):
        sel = np.nonzero((n > lo) & (n <= hi))[0] if lo else np.nonzero(n <= hi)[0]
        size = min(hi, int(n[sel].max()) if len(sel) else 0)
        if not size: continue
        gy, gx = np.mgrid[0:size, 0:size]; gx, gy = gx.ravel(), gy.ravel()
        for part in np.array_split(sel, max(1, len(sel) * size * size // 6_000_000 + 1)):
            i = idx[part]; X = x0[part][:, None] + gx[None]; Y = y0[part][:, None] + gy[None]; px, py = X + 0.5, Y + 0.5; A = area[i][:, None]
            w1 = ((px - a[i, 0:1]) * (c[i, 1:2] - a[i, 1:2]) - (py - a[i, 1:2]) * (c[i, 0:1] - a[i, 0:1])) / A
            w2 = ((b[i, 0:1] - a[i, 0:1]) * (py - a[i, 1:2]) - (b[i, 1:2] - a[i, 1:2]) * (px - a[i, 0:1])) / A
            w0 = 1 - w1 - w2; inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6) & (X < eye.w) & (Y < eye.h)
            t, g = np.nonzero(inside); iz = w0[t, g] / a[i[t], 2] + w1[t, g] / b[i[t], 2] + w2[t, g] / c[i[t], 2]
            frag.append((Y[t, g] * eye.w + X[t, g], 1 / iz, i[t], w0[t, g] / a[i[t], 2] / iz, w1[t, g] / b[i[t], 2] / iz))
    if not frag: return
    pix, z, i, u, v = (np.concatenate(q) for q in zip(*frag))
    o = np.lexsort((z, pix)); pix, z, i, u, v = pix[o], z[o], i[o], u[o], v[o]; first = np.concatenate([[True], pix[1:] != pix[:-1]])
    pix, z, i, u, v = pix[first], z[first], i[first], u[first], v[first]; win = z < depth[pix]; pix, z, i, u, v = pix[win], z[win], i[win], u[win], v[win]
    depth[pix] = z; w = 1 - u - v
    for k, x in values.items():
        B = buffers[k].reshape(-1, *buffers[k].shape[2:])
        if np.ndim(x) == 0: B[pix] = x
        else:
            f = (u, v, w) if x.ndim == 1 else (u[:, None], v[:, None], w[:, None])
            B[pix] = x[tri[i, 0]] * f[0] + x[tri[i, 1]] * f[1] + x[tri[i, 2]] * f[2]


def triangles(q):
    if q.shape[1] == 3: return q
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); return t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]


def normals(p, tri):
    f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]); n = np.zeros_like(p)
    for i in range(3):
        for k in range(3): n[:, k] += np.bincount(tri[:, i], f[:, k], len(p))
    return unit(n)


KINDS = ('nothing', 'wall', 'floor', 'timber', 'bowl', 'rim', 'hollow', 'rag')


BOWL = (('bowl', room.OUTSIDE), ('rim', room.RIM), ('hollow', room.HOLLOW))   # drawn apart: hatched outside, a bright rim, a black hollow


def house(extra=(), table=True, laid=True):
    """All forms with their normals: a list of (kind, form number, points, triangles, normals, run). `laid`: with the bowl and the spoon on the table."""
    f = os.path.join(CACHE, 'wall.npz')
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True); m = room.wall_maps(); np.savez(f, height=m['height'], colour=m['colour'], crack=m['crack'], off=m['off'], marks=m['marks'])
    maps = dict(np.load(f)); out = []
    def add(kind, m):
        p = m['p']; t = triangles(m['q']); n = normals(p, t); out.append(dict(kind=KINDS.index(kind), id=len(out) + 1, p=p, t=t, n=n, run=m['run']))
    add('wall', room.wall(maps, 0.010)); add('floor', room.floor(step=0.016))
    for k, m in room.furniture().items():
        if table or k.split()[0] not in ('table', 'apron', 'leg'): add('timber', m)
    if table and laid: add('timber', room.spoon()); [add(k, room.bowl(part)) for k, part in BOWL]
    for kind, m in extra: add(kind, m)
    return maps, out


def lay(eye, forms):
    """Everything about every point of the picture."""
    S = (eye.h, eye.w); b = dict(depth=np.full(S, 1e9), kind=np.zeros(S, np.uint8), id=np.zeros(S, np.uint16), pos=np.zeros((*S, 3), np.float32), nor=np.zeros((*S, 3), np.float32), run=np.zeros((*S, 3), np.float32), tri=None)
    for f in forms:
        fill(b, eye, f['p'], f['t'], dict(pos=f['p'].astype(np.float32), nor=f['n'].astype(np.float32), run=f['run'].astype(np.float32), kind=f['kind'], id=f['id']))
    away = np.einsum('hwk,hwk->hw', b['nor'], b['pos'] - eye.at.astype(np.float32)) > 0; b['nor'][away] *= -1
    b['nor'] = unit(b['nor']); b['run'] = unit(b['run'] - b['nor'] * np.einsum('hwk,hwk->hw', b['run'], b['nor'])[..., None]); return b


class Lamp:
    """The lantern as a second eye: what it sees is lit, what is behind is in shadow."""
    def __init__(self, at, blockers, size=3000):
        self.at = np.array(at, float); to = np.array([0.15, 0.0, 1.05]); d = np.linalg.norm(to - self.at)
        self.eye = Eye((size, size), self.at, to, 2.9 * d, d); self.z = np.full((size, size), 1e9)
        for p, t in blockers: fill(dict(depth=self.z, tri=None), self.eye, p, t, {})

    def reaches(self, pos, soft=2.0, bias=0.03):
        S = pos.shape[:2]; q = self.eye.see(pos.reshape(-1, 3).astype(float)); x, y = q[:, 0], q[:, 1]; n = self.eye.w; hit = np.zeros(len(q), np.float32)
        r = np.random.default_rng(1); spots = [(0, 0)] + [(np.cos(a) * d, np.sin(a) * d) for a, d in zip(np.arange(8) * 2.4, np.sqrt((np.arange(8) + 0.5) / 8))]
        for ox, oy in spots:
            i, j = np.clip((y + oy * soft).astype(int), 0, n - 1), np.clip((x + ox * soft).astype(int), 0, n - 1); hit += self.z[i, j] > q[:, 2] - bias
        return (hit / len(spots)).reshape(S)


def light(b, lamp_at, bright, aim, angle, blockers, soft):
    """Lantern light on every point, 0 to about 1, and how much of it is lost to a shadow."""
    d = np.asarray(lamp_at, np.float32) - b['pos']; r2 = np.einsum('hwk,hwk->hw', d, d); d /= np.sqrt(r2)[..., None]; face = np.einsum('hwk,hwk->hw', d, b['nor']).clip(0, 1)
    seen = Lamp(lamp_at, blockers).reaches(b['pos'], soft)
    pool = beam(-d, aim, angle) * room.smooth(2.60, 1.95, np.abs(b['pos'][..., 0] - 0.1)); return bright * 11.0 * face / r2 * pool, seen


def beam(ray, aim, angle):
    """The open side of the lantern: how much of the flame a ray in this direction can see."""
    tilt = unit(np.array([0.55, 0.0, 0.84])); f = unit(np.array(aim, float)); R = room.turn(tilt, angle); f = R @ f; s = unit(np.cross(f, tilt)); u = np.cross(s, f)
    x, y, z = ray @ s.astype(np.float32), ray @ u.astype(np.float32), ray @ f.astype(np.float32); a, e = np.arctan2(x, z), np.arctan2(y, np.hypot(x, z))
    return (room.smooth(0.70, 0.36, np.abs(a)) * room.smooth(1.05, 0.62, np.abs(e))).astype(np.float32)
