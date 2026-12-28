"""The four bodies that throw the shadow, as solid forms.

Body space in metres: x forward, y to his left, z up, the floor at z = 0.
Each body is a list of parts (points, triangles). Parts may pass through each other: only the shadow counts.
The man and the two shapes between are melted out of round cones; the wolf is the game's own wolf, posed anew.
"""
import base64, json, os, re
import numpy as np
from skimage.measure import marching_cubes

HERE = os.path.dirname(os.path.abspath(__file__))
v = lambda *a: np.array(a, float)
unit = lambda a: a / (np.linalg.norm(a) or 1)


# ---- Melting round cones into one skin ------------------------------------------------------------------
class Flesh:
    def __init__(self, step):
        self.step, self.items = step, []

    def cone(self, a, ra, b, rb, k=0.03, flat=None, by=1.0):
        """a to b with radii ra and rb; `flat` is a direction in which it is `by` times as thick."""
        self.items.append((np.array(a, float), ra, np.array(b, float), rb, k, None if flat is None else unit(np.array(flat, float)), by))
        return self

    def chain(self, pts, k=0.03, flat=None, by=1.0):
        for (p, r), (q, s) in zip(pts, pts[1:]):
            self.cone(p, r, q, s, k, flat, by)
        return self

    def skin(self, rough=0.0, seed=1):
        lo = np.min([np.minimum(a, b) - max(ra, rb) * max(1, by) - 0.05 for a, ra, b, rb, k, f, by in self.items], 0)
        hi = np.max([np.maximum(a, b) + max(ra, rb) * max(1, by) + 0.05 for a, ra, b, rb, k, f, by in self.items], 0)
        n = np.ceil((hi - lo) / self.step).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * self.step for i in range(3)]
        field = np.full(n, 0.2, np.float32)
        for a, ra, b, rb, k, f, by in self.items:
            pad = max(ra, rb) * max(1, by) + k + 0.04
            s = [slice(max(0, int((min(a[i], b[i]) - pad - lo[i]) / self.step)), min(n[i], int((max(a[i], b[i]) + pad - lo[i]) / self.step) + 2)) for i in range(3)]
            X, Y, Z = np.meshgrid(ax[0][s[0]], ax[1][s[1]], ax[2][s[2]], indexing='ij')
            ab = b - a
            t = np.clip(((X - a[0]) * ab[0] + (Y - a[1]) * ab[1] + (Z - a[2]) * ab[2]) / max(ab @ ab, 1e-9), 0, 1)
            dx, dy, dz = X - a[0] - ab[0] * t, Y - a[1] - ab[1] * t, Z - a[2] - ab[2] * t
            if f is not None:
                c = dx * f[0] + dy * f[1] + dz * f[2]
                g = c / by - c
                dx, dy, dz = dx + f[0] * g, dy + f[1] * g, dz + f[2] * g
            d = np.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)
            old = field[tuple(s)]
            h = np.clip(0.5 + 0.5 * (old - d) / k, 0, 1)
            field[tuple(s)] = old * (1 - h) + d * h - k * h * (1 - h)
        if rough:
            r = np.random.default_rng(seed)
            X, Y, Z = np.meshgrid(*ax, indexing='ij')
            for size, amount in ((9, 1.0), (21, 0.55), (47, 0.3)):
                for _ in range(3):
                    w = r.normal(size=3); w = w / np.linalg.norm(w) * size
                    field += rough * amount * np.sin(X * w[0] + Y * w[1] + Z * w[2] + r.uniform(0, 6.3)).astype(np.float32) / 2
        p, t, _, _ = marching_cubes(field, 0.0, spacing=(self.step,) * 3)
        return p + lo, t[:, ::-1]


def hand(wrist, to, palm, spread, long=1.0, curl=0.25, claw=0.0, side=1, seed=0):
    """A real hand: a palm, four fingers of three joints each and a thumb. `palm` is the way the palm looks."""
    r = np.random.default_rng(seed)
    to, palm = unit(np.array(to, float)), np.array(palm, float)
    palm = unit(palm - to * (palm @ to)); across = np.cross(to, palm) * side
    f = Flesh(0.0035)
    root = np.array(wrist, float)
    f.cone(root - to * 0.02, 0.026, root + to * 0.03, 0.03, 0.02, palm, 0.72)
    knuckles = root + to * 0.088
    f.cone(root + to * 0.03 + across * 0.012, 0.030, knuckles + across * 0.020, 0.026, 0.02, palm, 0.55)
    f.cone(root + to * 0.03 - across * 0.012, 0.030, knuckles - across * 0.020, 0.024, 0.02, palm, 0.55)
    for i, (off, size) in enumerate(((0.032, 0.92), (0.011, 1.04), (-0.011, 0.98), (-0.031, 0.78))):
        p = knuckles + across * off * (1 + 0.15 * spread)
        d = unit(to + across * (off * 9 * spread) + palm * 0.05)
        bend = curl * r.uniform(0.75, 1.3)
        rad = 0.0098 * (1 if i < 3 else 0.88)
        for j, seg in enumerate((0.043, 0.027, 0.021)):
            q = p + d * seg * size * long
            f.cone(p, rad * (1 - 0.10 * j), q, rad * (0.92 - 0.10 * j), 0.006)
            p, d = q, unit(d + palm * bend)
        if claw:
            f.cone(p, rad * 0.75, p + unit(d + palm * 0.35) * claw, 0.0015, 0.004)
    p = root + to * 0.028 + across * 0.026
    d = unit(to * 0.55 + across * 0.85 * (0.6 + 0.4 * spread) + palm * 0.25)
    for seg, rad in ((0.040, 0.0125), (0.032, 0.0108), (0.024 * long, 0.0092)):
        q = p + d * seg * (1 + 0.5 * (long - 1))
        f.cone(p, rad, q, rad * 0.9, 0.008); p, d = q, unit(d + to * 0.35)
    if claw:
        f.cone(p, 0.007, p + unit(d + palm * 0.3) * claw * 0.8, 0.0015, 0.004)
    return f.skin()


def tufts(points, along, length, width, seed=0, spread=0.35):
    """Hair as thin flat blades, three points each, turned at random so that some always show at the edge."""
    r = np.random.default_rng(seed)
    n = len(points)
    d = along + r.normal(size=(n, 3)) * spread
    d /= np.linalg.norm(d, axis=1)[:, None]
    s = np.cross(d, r.normal(size=(n, 3))); s /= np.linalg.norm(s, axis=1)[:, None]
    L = (length * r.uniform(0.45, 1.25, n))[:, None]; W = (width * r.uniform(0.6, 1.3, n))[:, None]
    mid = points + d * L * 0.55 + r.normal(size=(n, 3)) * L * 0.06
    tip = points + d * L + np.array([0, 0, -1]) * L * 0.18
    p = np.concatenate([points - s * W, points + s * W, mid - s * W * 0.6, mid + s * W * 0.6, tip])
    i = np.arange(n)
    t = np.concatenate([np.stack(x, 1) for x in ((i, i + n, i + 2 * n), (i + n, i + 3 * n, i + 2 * n), (i + 2 * n, i + 3 * n, i + 4 * n))])
    return p, t


def normals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    n = np.zeros_like(p)
    for i in range(3):
        np.add.at(n, t[:, i], f)
    return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


def scatter(p, t, count, seed):
    r = np.random.default_rng(seed)
    a, b, c = p[t[:, 0]], p[t[:, 1]], p[t[:, 2]]
    n = np.cross(b - a, c - a); area = np.linalg.norm(n, axis=1)
    k = r.choice(len(t), count, p=area / area.sum())
    u, w = r.random((2, count)); flip = u + w > 1; u[flip], w[flip] = 1 - u[flip], 1 - w[flip]
    return a[k] + (b[k] - a[k]) * u[:, None] + (c[k] - a[k]) * w[:, None], n[k] / np.maximum(area[k], 1e-12)[:, None]


# ---- The first swing: a man on his knees with bent shoulders ----------------------------------------------
def man():
    b = Flesh(0.0075)
    # the long shirt: from the bent back over the seat down to the heels, and over the thighs to the floor
    b.chain([(v(-0.13, 0, 0.36), 0.165), (v(-0.09, 0, 0.55), 0.145), (v(0.00, 0, 0.72), 0.150), (v(0.10, 0, 0.85), 0.135)], 0.05, (0, 1, 0), 1.25)
    b.cone(v(0.10, 0.13, 0.875), 0.075, v(0.10, -0.13, 0.875), 0.075, 0.06)
    for s in (1, -1):
        b.cone(v(-0.10, 0.09 * s, 0.32), 0.115, v(0.20, 0.13 * s, 0.10), 0.085, 0.05)   # thigh under the cloth
        b.cone(v(0.20, 0.13 * s, 0.075), 0.070, v(-0.20, 0.11 * s, 0.06), 0.055, 0.03)  # shin on the floor
        b.cone(v(-0.22, 0.11 * s, 0.07), 0.036, v(-0.33, 0.11 * s, 0.045), 0.030, 0.02) # foot
    b.cone(v(-0.18, 0.10, 0.17), 0.11, v(-0.22, -0.10, 0.15), 0.11, 0.06)               # cloth over the heels
    b.cone(v(-0.02, 0.10, 0.14), 0.10, v(-0.02, -0.10, 0.14), 0.10, 0.06)
    b.cone(v(0.05, 0.16, 0.20), 0.07, v(0.08, -0.16, 0.20), 0.07, 0.08)
    # it is loose: a sag under the belly, folds at the waist, a torn hem that hangs in front of the thighs
    b.chain([(v(0.17, 0, 0.70), 0.040), (v(0.135, 0, 0.55), 0.052), (v(0.10, 0, 0.42), 0.050)], 0.05, (0, 1, 0), 2.6)
    b.chain([(v(0.12, 0.05, 0.40), 0.034), (v(0.215, 0.09, 0.29), 0.022), (v(0.255, 0.10, 0.20), 0.008)], 0.03, (0, 1, 0), 2.2)
    b.chain([(v(-0.20, 0, 0.62), 0.030), (v(-0.265, 0, 0.50), 0.030), (v(-0.285, 0, 0.36), 0.030), (v(-0.33, 0, 0.17), 0.022), (v(-0.345, 0.02, 0.07), 0.007)], 0.05, (0, 1, 0), 3.0)
    b.cone(v(-0.265, 0, 0.45), 0.020, v(-0.17, 0, 0.40), 0.03, 0.02, (0, 1, 0), 3.0)
    arms = []
    for s, elbow, wrist, to in ((1, v(0.20, 0.26, 0.59), v(0.43, 0.13, 0.67), v(0.62, -0.10, 0.80)), (-1, v(0.24, -0.25, 0.55), v(0.48, -0.10, 0.56), v(0.90, 0.10, 0.45))):
        shoulder = v(0.10, 0.19 * s, 0.86)
        b.cone(shoulder, 0.068, elbow, 0.056, 0.04)
        b.cone(elbow, 0.056, elbow + (wrist - elbow) * 0.62, 0.050, 0.03)               # a wide sleeve that ends before the wrist
        b.cone(elbow + (wrist - elbow) * 0.35 + v(0, 0, -0.03), 0.034, elbow + (wrist - elbow) * 0.55 + v(0, 0, -0.065), 0.022, 0.03)
        b.cone(elbow, 0.036, wrist, 0.025, 0.008)
        arms.append(hand(wrist, to, v(-0.25, -0.85 * s, 0.45), 1.25, side=s, curl=0.20, seed=3 + s))
    b.chain([(v(0.12, 0, 0.90), 0.075), (v(0.20, 0, 0.955), 0.056), (v(0.255, 0, 0.985), 0.054)], 0.03)
    # the head hangs forward: skull, brow, nose, mouth, chin
    h = Flesh(0.004)
    c, fwd, up = v(0.300, 0, 1.035), unit(v(0.86, 0, -0.51)), unit(v(0.51, 0, 0.86))
    at = lambda f, u, y=0.0: c + fwd * f + up * u + v(0, y, 0)
    h.cone(at(-0.022, 0.030), 0.088, at(0.018, 0.026), 0.080, 0.03, (0, 1, 0), 0.86)
    h.cone(at(0.045, -0.02), 0.058, at(0.050, -0.070), 0.040, 0.03, (0, 1, 0), 0.95)
    h.cone(at(0.070, -0.093), 0.020, at(0.050, -0.090), 0.030, 0.02)
    h.cone(at(0.088, 0.018), 0.012, at(0.112, -0.022), 0.0125, 0.012)
    h.cone(at(0.086, -0.050), 0.014, at(0.088, -0.062), 0.013, 0.012)
    h.cone(at(0.076, 0.036), 0.020, at(0.060, 0.06), 0.03, 0.03, (0, 1, 0), 2.2)
    h.cone(at(-0.02, -0.05), 0.050, c + v(-0.075, 0, -0.075), 0.056, 0.03)
    head = h.skin()
    p, n = scatter(*head, 5200, 5)
    rel = p - c; keep = (rel @ up > 0.012 + 0.55 * (rel @ fwd)) & (n @ up > -0.6)
    hair = tufts(p[keep], n[keep] * 0.55 + (-fwd * 0.3 + v(0, 0, -0.75)), 0.045, 0.0016, 6, 0.45)
    return [b.skin(0.006, 2), *arms, head, hair]


# ---- The second swing: the back too high, the fingers too long --------------------------------------------
def second():
    b = Flesh(0.0075)
    b.chain([(v(-0.13, 0, 0.42), 0.155), (v(-0.13, 0, 0.66), 0.140), (v(-0.07, 0, 0.90), 0.158), (v(0.05, 0, 1.06), 0.140), (v(0.17, 0, 1.06), 0.100)], 0.05, (0, 1, 0), 1.3)
    for x, z in ((-0.272, 0.68), (-0.268, 0.78), (-0.252, 0.88), (-0.222, 0.98), (-0.172, 1.07), (-0.100, 1.135), (-0.015, 1.175)):
        b.cone(v(x, 0, z), 0.020, v(x + 0.004, 0, z + 0.004), 0.017, 0.022)               # the spine stands out through the shirt
    for s in (1, -1):
        b.cone(v(-0.10, 0.10 * s, 0.38), 0.105, v(0.20, 0.15 * s, 0.13), 0.078, 0.05)
        b.cone(v(0.20, 0.15 * s, 0.085), 0.066, v(-0.24, 0.12 * s, 0.06), 0.045, 0.03)
        b.cone(v(-0.24, 0.12 * s, 0.07), 0.034, v(-0.40, 0.12 * s, 0.04), 0.026, 0.02)
    b.cone(v(-0.20, 0.10, 0.24), 0.08, v(-0.23, -0.10, 0.21), 0.08, 0.06)
    arms = []
    for s, elbow, wrist, to in ((1, v(0.20, 0.30, 0.70), v(0.50, 0.17, 0.80), v(0.92, -0.05, 0.40)), (-1, v(0.26, -0.29, 0.62), v(0.55, -0.14, 0.52), v(0.86, 0.05, -0.50))):
        shoulder = v(0.07, 0.21 * s, 1.02)
        b.cone(shoulder, 0.070, elbow, 0.048, 0.04)
        b.cone(elbow, 0.048, elbow + (wrist - elbow) * 0.40, 0.043, 0.03)
        b.cone(elbow, 0.034, wrist, 0.024, 0.008)
        arms.append(hand(wrist, to, v(0.25, -0.7 * s, -0.65), 1.45, long=2.15, curl=0.26, claw=0.016, side=s, seed=8 + s))
    b.chain([(v(0.14, 0, 1.05), 0.080), (v(0.27, 0, 1.03), 0.060), (v(0.345, 0, 1.01), 0.056)], 0.03)
    h = Flesh(0.004)
    c, fwd, up = v(0.405, 0, 1.015), unit(v(0.90, 0, -0.43)), unit(v(0.43, 0, 0.90))
    at = lambda f, u, y=0.0: c + fwd * f + up * u + v(0, y, 0)
    h.cone(at(-0.030, 0.026), 0.084, at(0.018, 0.022), 0.076, 0.03, (0, 1, 0), 0.86)
    h.cone(at(0.050, -0.02), 0.056, at(0.066, -0.072), 0.040, 0.03, (0, 1, 0), 0.95)
    h.cone(at(0.098, -0.090), 0.020, at(0.060, -0.092), 0.030, 0.02)
    h.cone(at(0.090, 0.016), 0.012, at(0.122, -0.022), 0.013, 0.012)
    h.cone(at(0.106, -0.050), 0.016, at(0.108, -0.060), 0.015, 0.012)
    h.cone(at(0.078, 0.034), 0.020, at(0.060, 0.056), 0.03, 0.03, (0, 1, 0), 2.2)
    h.cone(at(-0.01, 0.0, 0.085), 0.020, at(-0.035, 0.040, 0.100), 0.010, 0.012).cone(at(-0.01, 0.0, -0.085), 0.020, at(-0.035, 0.040, -0.100), 0.010, 0.012)
    h.cone(at(-0.02, -0.05), 0.050, c + v(-0.085, 0, -0.04), 0.056, 0.03)
    head = h.skin()
    p, n = scatter(*head, 6500, 5)
    rel = p - c; keep = (rel @ up > 0.008 + 0.5 * (rel @ fwd)) & (n @ up > -0.6)
    hair = tufts(p[keep], n[keep] * 0.6 + (-fwd * 0.55 + v(0, 0, -0.55)), 0.065, 0.0016, 6, 0.45)
    body = b.skin(0.006, 4)
    p, n = scatter(*body, 26000, 9)
    keep = (n[:, 0] - n[:, 2] * 0.4 < 0.25) & (p[:, 2] > 0.86) & (np.abs(p[:, 1]) < 0.16)
    nape = tufts(p[keep], n[keep] * 0.5 + v(-0.5, 0, -0.35), 0.030, 0.0014, 7, 0.5)
    return [body, *arms, head, hair, nape]


# ---- The third swing: the jaw pushes forward and the shoulders are wide ------------------------------------
def third():
    b = Flesh(0.0075)
    b.chain([(v(-0.20, 0, 0.46), 0.150), (v(-0.17, 0, 0.70), 0.140), (v(-0.07, 0, 0.94), 0.185), (v(0.08, 0, 1.08), 0.185), (v(0.20, 0, 1.07), 0.130)], 0.06, (0, 1, 0), 1.35)
    b.cone(v(0.05, 0.27, 1.09), 0.120, v(0.05, -0.27, 1.09), 0.120, 0.09)
    for s in (1, -1):
        b.cone(v(-0.14, 0.12 * s, 0.46), 0.120, v(0.17, 0.19 * s, 0.24), 0.080, 0.05)
        b.cone(v(0.17, 0.19 * s, 0.22), 0.066, v(-0.24, 0.16 * s, 0.13), 0.042, 0.03)
        b.cone(v(-0.24, 0.16 * s, 0.12), 0.036, v(-0.13, 0.17 * s, 0.03), 0.030, 0.02)
    arms = []
    for s, elbow, wrist, to in ((1, v(0.17, 0.50, 0.74), v(0.48, 0.42, 0.72), v(0.86, 0.0, -0.40)), (-1, v(0.27, -0.45, 0.66), v(0.52, -0.33, 0.38), v(0.62, 0.05, -0.78))):
        shoulder = v(0.08, 0.33 * s, 1.07)
        b.cone(shoulder, 0.100, elbow, 0.060, 0.05)
        b.cone(shoulder * 0.45 + elbow * 0.55 + v(0.02, 0, 0), 0.068, elbow, 0.055, 0.04)
        b.cone(elbow, 0.058, elbow + (wrist - elbow) * 0.45, 0.052, 0.03)
        b.cone(elbow, 0.045, wrist, 0.030, 0.02)
        arms.append(hand(wrist, to, v(-0.3, -0.75 * s, -0.55), 1.5, long=1.75, curl=0.34, claw=0.042, side=s, seed=12 + s))
    b.chain([(v(0.17, 0, 1.07), 0.135), (v(0.31, 0, 1.06), 0.100), (v(0.40, 0, 1.05), 0.084)], 0.05)
    h = Flesh(0.004)
    c, fwd, up = v(0.48, 0, 1.065), unit(v(0.97, 0, -0.24)), unit(v(0.24, 0, 0.97))
    at = lambda f, u, y=0.0: c + fwd * f + up * u + v(0, y, 0)
    h.cone(at(-0.050, 0.020), 0.088, at(0.018, 0.022), 0.078, 0.04, (0, 1, 0), 0.95)
    h.cone(at(0.070, 0.048), 0.026, at(0.040, 0.066), 0.028, 0.03, (0, 1, 0), 2.0)        # a heavy brow
    h.cone(at(0.055, 0.004), 0.054, at(0.185, -0.022), 0.031, 0.03)                      # the upper jaw, half a muzzle
    h.cone(at(0.190, -0.006), 0.015, at(0.207, -0.012), 0.016, 0.012)                    # the nose, flat and wide
    h.cone(at(0.005, -0.066), 0.046, at(0.110, -0.135), 0.027, 0.03)                     # the lower jaw, dropped and pushed out
    h.cone(at(0.110, -0.135), 0.027, at(0.178, -0.138), 0.020, 0.02)
    for y in (0.018, -0.018):
        for f, low, size in ((0.176, -0.112, 0.052), (0.150, -0.118, 0.026), (0.126, -0.112, 0.022)):
            h.cone(at(f, low, y), 0.0085, at(f + 0.008, low + size, y), 0.0012, 0.004)
        for f, top, size in ((0.186, -0.040, 0.050), (0.158, -0.042, 0.024), (0.134, -0.040, 0.022), (0.110, -0.038, 0.018)):
            h.cone(at(f, top, y), 0.0085, at(f + 0.004, top - size, y), 0.0012, 0.004)
    for y in (0.088, -0.088):
        h.cone(at(-0.040, 0.040, y), 0.030, at(-0.105, 0.108, y * 1.25), 0.007, 0.02)
    h.cone(at(-0.04, -0.04), 0.074, c + v(-0.12, 0, -0.03), 0.086, 0.04)
    head = h.skin()
    p, n = scatter(*head, 9000, 5)
    rel = p - c; keep = (rel @ fwd < 0.035)
    hair = tufts(p[keep], n[keep] * 0.7 + (-fwd * 0.8 + v(0, 0, -0.25)), 0.070, 0.0018, 6, 0.4)
    body = b.skin(0.008, 11)
    p, n = scatter(*body, 60000, 9)
    keep = (p[:, 2] > 0.55)
    p, n = p[keep], n[keep]
    big = np.clip((p[:, 2] - 0.75) / 0.45, 0, 1) * np.clip(0.5 - n[:, 0] * 0.5 + n[:, 2] * 0.3, 0.2, 1)
    coat = tufts(p, n * 0.55 + v(-0.45, 0, -0.55), 0.022 + 0.062 * big, 0.0017, 7, 0.45)
    return [body, *arms, head, hair, coat]


# ---- The fourth swing: the wolf ---------------------------------------------------------------------------
def q_mul(a, b):
    return np.array([a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
                     a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]])


def frame(d, ref):
    y = unit(np.array(d, float)); z = np.array(ref, float); z = unit(z - y * (z @ y))
    return np.stack([np.cross(y, z), y, z], 1)


class Wolf:
    """The game's wolf (look/js/wolf_mesh.js): his mesh, his bones, and a way to stand him up."""

    def __init__(self, file=os.path.join(HERE, 'wolf_mesh.js')):
        d = json.loads(re.search(r'wolfMesh = (\{.*\});', open(file).read(), re.S).group(1))
        m = d['near']; raw = lambda k, t: np.frombuffer(base64.b64decode(m[k]), t)
        self.J = {k: np.array(p, float) for k, p in d['joints'].items()}
        self.names = [b[0] for b in d['bones']]
        self.bones = {b[0]: (self.J[b[1]], self.J[b[2]], np.array(b[3], float)) for b in d['bones']}
        self.p = raw('pos', '<i2').reshape(-1, 3) / 10000.0
        self.n = raw('nor', 'i1').reshape(-1, 3) / 127.0
        self.b = raw('bone', 'u1').reshape(-1, 4)
        self.w = raw('wt', 'u1').reshape(-1, 4)[:, :3] / 255.0
        self.coat = raw('coat', 'u1').reshape(-1, 4) / 255.0
        self.flow = raw('flow', 'i1').reshape(-1, 4)[:, :3] / 127.0
        self.t = raw('idx', '<u2').reshape(-1, 3).astype(int)

    def pose(self, at):
        """`at`: bone name -> (where its head is, which way it points, which way its own z leans), in model space."""
        R = np.zeros((len(self.names), 3, 3)); T = np.zeros((len(self.names), 3))
        for i, name in enumerate(self.names):
            head, tail, ref = self.bones[name]
            a, d, r = at[name]
            R[i] = frame(d, r) @ frame(tail - head, ref).T
            T[i] = a - R[i] @ head
        out = np.zeros_like(self.p); nor = np.zeros_like(self.p); flow = np.zeros_like(self.p)
        for k in range(3):
            i, w = self.b[:, k], self.w[:, k:k + 1]
            out += w * (np.einsum('nij,nj->ni', R[i], self.p) + T[i])
            nor += w * np.einsum('nij,nj->ni', R[i], self.n); flow += w * np.einsum('nij,nj->ni', R[i], self.flow)
        return out, nor, flow


def limb(a, c, l1, l2, pole):
    """The middle joint of a limb of two bones from a towards c, bending towards pole, and where its end comes to."""
    d = c - a; D = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, l1 + l2 - 2e-3); u = unit(d)
    p = unit(np.array(pole, float) - u * (np.array(pole, float) @ u)); e = (l1 * l1 - l2 * l2 + D * D) / (2 * D); h = np.sqrt(max(0, l1 * l1 - e * e))
    return a + u * e + p * h, a + u * D


def wolf(turn=0.0, open_jaw=0.10, model=[None]):
    """Half risen on his hind legs, heavy, quite still. `turn` 0: he looks along his body, 1: over the shoulder at us."""
    if model[0] is None:
        model[0] = Wolf()
    W = model[0]; J = W.J
    F = lambda r, u, f: np.array([r, u, -f], float)   # right, up, forward in the wolf's own space
    L = lambda a, b: np.linalg.norm(J[b] - J[a])
    at = {}
    pelvis = F(0, 0.66, -0.30)
    way = [('pelvis', 'pelvis', 'waist', F(0, 0.70, 0.72)), ('spine', 'waist', 'chest', F(0, 0.60, 0.80)), ('chest', 'chest', 'neck', F(0, 0.42, 0.90)), ('neck', 'neck', 'head', F(0, 0.34, 0.94))]
    pos = {'pelvis': pelvis}
    for name, a, b, d in way:
        ref = F(0, 0, -1) if name != 'neck' else F(0, 1, 0)
        at[name] = (pos[a], d, ref); pos[b] = pos[a] + unit(d) * L(a, b)
    yaw = turn * 1.45
    look = lambda r, u, f: F(r * np.cos(yaw) - f * np.sin(yaw), u, r * np.sin(yaw) + f * np.cos(yaw))
    at['neck'] = (pos['neck'], F(-0.35 * np.sin(yaw), 0.34 + 0.42 * np.sin(yaw), 0.94 - 0.25 * np.sin(yaw)), F(0, 1, 0)); pos['head'] = pos['neck'] + unit(at['neck'][1]) * L('neck', 'head')
    head_dir, head_up = look(0, -0.16, 1), F(0, 1, 0)
    at['head'] = (pos['head'], head_dir, head_up)
    HR = frame(head_dir, head_up) @ frame(J['headTip'] - J['head'], W.bones['head'][2]).T
    carry = lambda n: pos['head'] + HR @ (J[n] - J['head'])
    at['jaw'] = (carry('jaw'), look(0, -0.16 - 0.35 - open_jaw * 2.4, 1), head_up)
    for s in 'LR':
        ear = HR @ (J['earTip' + s] - J['ear' + s]); at['ear' + s] = (carry('ear' + s), ear + look(0, 0.02, -0.05), look(0, 0, 1))
    CR = frame(at['chest'][1], at['chest'][2]) @ frame(J['neck'] - J['chest'], W.bones['chest'][2]).T
    for s, e in (('L', -1), ('R', 1)):
        sh = pos['chest'] + CR @ (J['shoulder' + s] - J['chest']) + F(e * 0.02, 0.02, 0.03)
        at['clav' + s] = (pos['chest'], sh - pos['chest'], F(0, 1, 0))
        reach = F(e * 0.40, 0.52, 0.66) if e < 0 else F(e * 0.36, 0.17, 0.40)
        el, wr = limb(sh, reach, L('shoulder' + s, 'elbow' + s), L('elbow' + s, 'wrist' + s), F(e * 0.9, 0.1, -0.8))
        at['upper' + s] = (sh, el - sh, F(0, 0, -1)); at['fore' + s] = (el, wr - el, F(0, 0, -1))
        hd = F(e * 0.02, -0.40, 0.86) if e < 0 else F(e * 0.02, -0.62, 0.70); at['hand' + s] = (wr, hd, F(0, 1, 1)); kn = wr + unit(hd) * L('wrist' + s, 'knuckle' + s)
        at['finger' + s] = (kn, F(0, -0.95, 0.42), F(0, 1, 1))
        hip = pos['pelvis'] + F(e * 0.16, -0.02, 0); foot = F(e * 0.27, 0.27, -0.42)
        knee, hock = limb(hip, foot, L('hip' + s, 'knee' + s), L('knee' + s, 'hock' + s), F(e * 0.25, 0.1, 1))
        at['thigh' + s] = (hip, knee - hip, F(0, 0, 1)); at['shin' + s] = (knee, hock - knee, F(0, 0, 1))
        bd = F(0, -0.75, 0.62); at['foot' + s] = (hock, bd, F(0, 1, 0)); ball = hock + unit(bd) * L('hock' + s, 'ball' + s)
        at['toe' + s] = (ball, F(0, -0.1, 1), F(0, 1, 0))
    tail = pos['pelvis'] + F(0, 0.0, -0.12)
    for name, a, b, d in (('tail1', 'tail0', 'tail1', F(0, -0.45, -0.9)), ('tail2', 'tail1', 'tail2', F(0, -0.8, -0.6)), ('tail3', 'tail2', 'tail3', F(0, -0.9, -0.35))):
        at[name] = (tail, d, F(0, 1, 0)); tail = tail + unit(d) * L(a, b)
    p, n, flow = W.pose(at)
    turnit = lambda a: np.stack([-a[:, 2], -a[:, 0], a[:, 1]], 1)     # x right, y up, -z forward -> x forward, y left, z up
    p, n, flow = turnit(p), turnit(n), turnit(flow)
    # his coat: blades along the lie of the fur, as long as the game's fur is there
    r = np.random.default_rng(21)
    long = W.coat[:, 0] * 0.064 + W.coat[:, 2] * 0.16
    a, b, c = (p[W.t[:, i]] for i in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    k = r.choice(len(W.t), 52000, p=area / area.sum()); u, w = r.random((2, len(k))); flip = u + w > 1; u[flip], w[flip] = 1 - u[flip], 1 - w[flip]
    mixed = lambda x: x[W.t[k, 0]] * (1 - u - w)[:, None] + x[W.t[k, 1]] * u[:, None] + x[W.t[k, 2]] * w[:, None]
    P, N, D, LL = mixed(p), mixed(n), mixed(flow), mixed(long[:, None])[:, 0]
    # fingers with claws of their own, and teeth: the game draws those apart from the mesh
    mitt = lambda q: np.array([-at['finger' + q][0][2] - 0.03, -at['finger' + q][0][0], at['finger' + q][0][1] + 0.01])
    claws = [hand(mitt(q), *aim, 1.5, long=1.75, curl=0.30, claw=0.065, side=e, seed=30 + e)
             for q, e, aim in (('L', 1, (v(0.78, 0.1, -0.62), v(-0.3, -0.75, -0.6))), ('R', -1, (v(0.80, 0, -0.45), v(0, 0, -1))))]
    teeth = Flesh(0.0035)
    JR = frame(*at['jaw'][1:]) @ frame(J['jawTip'] - J['jaw'], W.bones['jaw'][2]).T
    side = lambda q: np.array([-q[2], -q[0], q[1]])
    for y in (0.022, -0.022):
        for f, size in ((0.235, 0.040), (0.205, 0.022), (0.175, 0.020), (0.145, 0.018)):
            top = pos['head'] + HR @ F(y * (1.0 + (0.235 - f) * 2), -0.045, f); teeth.cone(side(top), 0.0065, side(top + HR @ F(0, -size, 0.004)), 0.0012, 0.003)
            low = at['jaw'][0] + JR @ F(y * (0.9 + (0.235 - f) * 2), 0.0, f - 0.030); teeth.cone(side(low), 0.0060, side(low + JR @ F(0, size * 0.9, 0.004)), 0.0012, 0.003)
    keep = LL > 0.008
    coat = tufts(P[keep], N[keep] * 0.42 + D[keep] * 0.9, LL[keep] * np.where(P[keep][:, 0] > 0.62, 0.45, 0.85), 0.0019, 22, 0.22)
    return [(p, W.t), coat, *claws, teeth.skin()]
