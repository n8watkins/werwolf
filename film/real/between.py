"""The picture between two others. Every second one is ray traced; for the one between we know of every point where it was just before and where it will be just after, and fetch its light from there."""
import numpy as np
import cv2
from solid import paint


def heap(forms, other=None):
    """All triangles of a scene. With `other`: the same points, but where they are in that other scene; what is not there stays where it is."""
    there = {} if other is None else {(f.get('name'), len(f['p'])): f['p'] for f in other}; n = np.cumsum([0] + [len(f['p']) for f in forms])
    return np.concatenate([there.get((f.get('name'), len(f['p'])), f['p']) for f in forms]), np.concatenate([f['t'] + n[i] for i, f in enumerate(forms)]).astype(np.int64)


def seen(q): return [f for f in q['forms'] if f.get('seen', True)]


def fetch(light, q, forms, t, at, some):
    """The light of a neighbour at the places where our points are there, and how much it can be trusted: not where something else stands before them."""
    e = q['eye']; P = heap(forms, q['forms'])[0]; T = t[at[0]]; s = e.see(sum(P[T[..., k]] * at[1][..., k, None] for k in range(3))); x, y = s[..., 0].astype(np.float32) - 0.5, s[..., 1].astype(np.float32) - 0.5; h, w = some.shape; gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); x, y = np.where(some, x, gx), np.where(some, y, gy)
    iz = paint(e, *heap(seen(q)))[0].astype(np.float32); z = cv2.remap(1 / np.maximum(iz, 1e-3), x, y, cv2.INTER_NEAREST, borderValue=0.0); good = np.where(some, (np.abs(z - s[..., 2]) < 0.012 + 0.012 * s[..., 2]) & (x > -0.5) & (y > -0.5) & (x < w - 0.5) & (y < h - 0.5), 1.0).astype(np.float32)
    return cv2.remap(np.sqrt(np.maximum(light, 0)), x, y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0) ** 2, cv2.blur(good, (3, 3))


def between(a, b, before, now, after):
    """`a` and `b`: the light of the pictures before and after; then the three scenes."""
    forms = seen(now); p, t = heap(forms); _, which, u, v = paint(now['eye'], p, t); some = which >= 0; at = np.where(some, which, 0), np.stack([u, v, 1 - u - v], -1)
    (x, i), (y, j) = fetch(a, before, forms, t, at, some), fetch(b, after, forms, t, at, some); i, j = i + 1e-3, j + 1e-3; return (x * i[..., None] + y * j[..., None]) / (i + j)[..., None]
