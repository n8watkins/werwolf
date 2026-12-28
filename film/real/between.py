"""The picture between two others. Every second one is ray traced; for the one between we know of every point where it was just before and where it will be just after, and fetch its light from there."""
import numpy as np
import cv2
from numba import njit, prange
from solid import paint

SPREAD = 0.25                    # the shutter is open for half a picture: a quarter of its way each thing is blurred to either side
NEARER = 1.03                    # so much nearer something has to be to stand before something else
HIDDEN, SMEARED = 0.001, 0.03    # what a neighbour is still worth where another thing covers the point, or where the blur of another thing lies over it


def heap(forms, other=None):
    """All triangles of a scene. With `other`: the same points, but where they are in that other scene; what is not there stays where it is."""
    there = {} if other is None else {(f.get('name'), len(f['p'])): f['p'] for f in other}; n = np.cumsum([0] + [len(f['p']) for f in forms])
    return np.concatenate([there.get((f.get('name'), len(f['p'])), f['p']) for f in forms]), np.concatenate([f['t'] + n[i] for i, f in enumerate(forms)]).astype(np.int64)


def seen(q): return [f for f in q['forms'] if f.get('seen', True)]


def look(q):
    """What the eye sees in every pixel: how near it is, on which triangle, and where on it."""
    forms = seen(q); p, t = heap(forms); near, which, u, v = paint(q['eye'], p, t); some = which >= 0; return dict(forms=forms, t=t, near=near.astype(np.float32), some=some, which=np.where(some, which, 0), on=np.stack([u, v, 1 - u - v], -1))


def place(here, q):
    """Where the points one sees here are in the picture of the scene q, and how far away."""
    P = heap(here['forms'], q['forms'])[0]; T = here['t'][here['which']]; s = q['eye'].see(sum(P[T[..., k]] * here['on'][..., k, None] for k in range(3))); h, w = here['some'].shape; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    return np.where(here['some'], s[..., 0].astype(np.float32) - 0.5, gx), np.where(here['some'], s[..., 1].astype(np.float32) - 0.5, gy), np.where(here['some'], s[..., 2], 1e6).astype(np.float32)


def smear(near, wide):
    """For every pixel the nearest thing whose blur reaches it."""
    out, last = near * 0, -1.0
    for r in (1, 2, 4, 8, 16, 32): m = (wide > last) & ((wide <= r) | (r == 32)); last = r; out = np.maximum(out, cv2.dilate(np.where(m, near, 0), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2))) if m.any() else out
    return out


def fetch(light, q, now, here):
    """The light of a neighbour at the places where our points are there, how much it can be trusted, and those places."""
    x, y, z = place(here, q); there = look(q); a, b, _ = place(there, now); h, w = z.shape; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); get = lambda m: cv2.remap(m, x, y, cv2.INTER_NEAREST, borderValue=0.0)
    over = get(smear(there['near'], np.hypot(a - gx, b - gy) * SPREAD + 0.6)) * z > NEARER; d = get(1 / np.maximum(there['near'], 1e-3)); shown = ~here['some'] | (np.abs(d - z) < 0.012 + 0.012 * z); inside = (x > -0.5) & (y > -0.5) & (x < w - 0.5) & (y < h - 0.5)
    trust = cv2.blur((shown & inside).astype(np.float32), (3, 3)) * np.where(over, SMEARED, 1.0) + HIDDEN; return cv2.remap(np.sqrt(np.maximum(light, 0)), x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0) ** 2, trust.astype(np.float32), x, y


@njit(parallel=True, cache=True)
def mend(light, trust, near, p, q, r=20):
    """What neither neighbour shows clearly takes its light from trusted points around it that are as far away as itself. Of this and of what the two neighbours `p` and `q` say, the middle one is taken."""
    h, w = trust.shape; out = light.copy()
    for i in prange(h):
        for j in range(w):
            if trust[i, j] > 0.07: continue
            n, c0, c1, c2 = 0.0, 0.0, 0.0, 0.0
            for a in range(max(0, i - r), min(h, i + r + 1)):
                for b in range(max(0, j - r), min(w, j + r + 1)):
                    if trust[a, b] < 0.5 or near[a, b] > near[i, j] * NEARER + 1e-6: continue
                    k = np.exp(-abs(near[a, b] - near[i, j]) / (0.05 * near[i, j] + 1e-6)) / (1.0 + (a - i) ** 2 + (b - j) ** 2) ** 1.5; n += k; c0 += k * light[a, b, 0]; c1 += k * light[a, b, 1]; c2 += k * light[a, b, 2]
            if n < 1e-9: continue
            m, a, b = (c0 + c1 + c2) / n, p[i, j].sum(), q[i, j].sum()
            if min(a, b) <= m <= max(a, b): out[i, j, 0], out[i, j, 1], out[i, j, 2] = c0 / n, c1 / n, c2 / n
            else: out[i, j] = p[i, j] if min(m, b) <= a <= max(m, b) else q[i, j]
    return out


@njit(parallel=True, cache=True)
def trail(light, near, over, vx, vy, taps=24):
    """The outer half of the blur of what moves: beside its outline it covers the ground for a part of the time."""
    h, w = near.shape; out = light.copy()
    for i in prange(h):
        for j in range(w):
            if over[i, j] <= near[i, j] * NEARER + 1e-6: continue
            best, a0, b0 = 1e9, -1, -1; r = 32
            for a in range(max(0, i - r), min(h, i + r + 1)):
                for b in range(max(0, j - r), min(w, j + r + 1)):
                    d = (a - i) ** 2 + (b - j) ** 2
                    if d < best and near[a, b] > near[i, j] * NEARER + 1e-6 and d <= (vx[a, b] ** 2 + vy[a, b] ** 2) * SPREAD ** 2: best, a0, b0 = d, a, b
            if a0 < 0: continue
            n, c0, c1, c2 = 0, 0.0, 0.0, 0.0
            for k in range(taps):
                q = (2 * (k + 0.5) / taps - 1) * SPREAD; a, b = int(round(i + q * vy[a0, b0])), int(round(j + q * vx[a0, b0]))
                if 0 <= a < h and 0 <= b < w and near[a, b] > near[i, j] * NEARER + 1e-6: n += 1; c0 += light[a, b, 0]; c1 += light[a, b, 1]; c2 += light[a, b, 2]
            m = 1 - n / taps; out[i, j, 0], out[i, j, 1], out[i, j, 2] = m * light[i, j, 0] + c0 / taps, m * light[i, j, 1] + c1 / taps, m * light[i, j, 2] + c2 / taps
    return out


def between(a, b, before, now, after):
    """`a` and `b`: the light of the pictures before and after; then the three scenes."""
    here = look(now); near = here['near']; (p, i, x0, y0), (q, j, x1, y1) = fetch(a, before, now, here), fetch(b, after, now, here); vx, vy = (x1 - x0) / 2, (y1 - y0) / 2
    light = mend(((p * i[..., None] + q * j[..., None]) / (i + j)[..., None]).astype(np.float32), i + j, near, p.astype(np.float32), q.astype(np.float32)); return trail(light, near, smear(near, np.hypot(vx, vy) * SPREAD), vx, vy)
