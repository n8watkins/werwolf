"""The pen: single strokes that swell, thin out and break off, laid along the forms until a place is as dark as it should be."""
import numpy as np
import cv2
from scipy.ndimage import gaussian_filter

PAPER = (0.925, 0.885, 0.795)
INK = (0.040, 0.036, 0.034)


def at(field, p):
    """The value of a field (h, w) or (h, w, k) at the points p (..., 2) given as x, y."""
    h, w = field.shape[:2]; x = np.clip(p[..., 0], 0, w - 1.001); y = np.clip(p[..., 1], 0, h - 1.001); i, j = y.astype(int), x.astype(int)
    return field[i, j]


class Sheet:
    """A sheet of paper. Black goes on with the pen, light is scratched out again with the knife."""
    def __init__(self, w, h):
        self.w, self.h = w, h; self.a = np.empty((h, w, 3), np.uint8); self.a[...] = np.round(np.array(PAPER) * 255); self.count = 0

    def blot(self, mask, rgb=INK):
        """Solid colour (0 to 1 per point) put down at once."""
        m = mask[..., None]; self.a[...] = np.round(self.a * (1 - m) + np.array(rgb) * 255 * m).astype(np.uint8)

    def strokes(self, lines, widths, rgb=INK):
        """lines: a list of (n, 2) points; widths: how wide the stroke is at each of them."""
        c = tuple(float(round(x * 255)) for x in rgb)
        for p, w in zip(lines, widths):
            if len(p) < 2: continue
            d = np.gradient(p, axis=0); d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1) * (w * 0.5)[:, None]
            o = np.concatenate([p + n, (p - n)[::-1]]) - 0.5; cv2.fillPoly(self.a, [np.round(o * 64).astype(np.int32)], c, cv2.LINE_AA, 6); self.count += 1

    def dark(self): return 1 - (self.a[..., 0].astype(np.float32) / 255 - INK[0]) / (PAPER[0] - INK[0])


class Field:
    """What the pen follows: the way of the strokes, and where one form ends."""
    def __init__(self, way, form, rng): self.way, self.form, self.r = way, form, rng

    def trace(self, seeds, length, step, jitter=0.07, bend=0.012, turn=0.0):
        """Walk both ways from each seed along the grain. Gives (n, 2k+1, 2) points and which of them count."""
        n = len(seeds); k = int(np.ceil(length.max() / step / 2)); a = self.r.normal(turn, jitter, n); da = self.r.normal(0, bend, n)
        P = np.zeros((n, 2 * k + 1, 2)); ok = np.zeros((n, 2 * k + 1), bool); P[:, k] = seeds; ok[:, k] = True; home = at(self.form, seeds)
        for s in (1, -1):
            p = seeds.copy(); alive = np.ones(n, bool); last = None
            for i in range(1, k + 1):
                d = at(self.way, p).astype(float); ang = a + da * i * s; c, q = np.cos(ang), np.sin(ang); d = np.stack([d[:, 0] * c - d[:, 1] * q, d[:, 0] * q + d[:, 1] * c], 1)
                if last is None: d = d * s
                else:
                    f = np.sign((d * last).sum(1)); f[f == 0] = 1; d = d * f[:, None]; alive &= (d * last).sum(1) > 0.72; d = 0.6 * d + 0.4 * last
                d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)[:, None]; last = d; p = p + d * step
                alive &= (i * step <= length / 2) & (p[:, 0] > 1) & (p[:, 1] > 1) & (p[:, 0] < self.form.shape[1] - 1) & (p[:, 1] < self.form.shape[0] - 1) & (at(self.form, p) == home)
                P[:, k + s * i] = p; ok[:, k + s * i] = alive
        return P, ok


def swell(n, r, start=0.25, end=0.35):
    """The weight of a pen stroke along its way: in, swell, out."""
    x = np.linspace(0, 1, n); a, b = r.uniform(0.05, start), r.uniform(0.10, end)
    w = np.clip(x / a, 0, 1) ** 0.8 * np.clip((1 - x) / b, 0, 1) ** 0.9; return w * (1 + 0.22 * np.sin(x * r.uniform(4, 11) + r.uniform(0, 6.3)))


def hatch(sheet, field, want, where, rounds, each, length, width, light=False, turn=0.0, crossing=False, step=4.0, soft=5.0, jitter=0.07, bend=0.012, margin=0.08):
    """Lay strokes where the sheet is not yet as dark (or, with the knife, as light) as wanted. Gives back the strokes."""
    r = field.r; out = []
    for _ in range(rounds):
        ink = sheet.dark(); ink = 1 - ink if light else ink
        lack = np.where(where, want - gaussian_filter(ink, soft), 0).clip(0); lack[lack < margin] = 0
        p = lack[::3, ::3].ravel().astype(np.float64) ** 1.3; total = p.sum()
        if total < 1e-3 or (p > 0).sum() < 8: break
        i = r.choice(len(p), min(each, int((p > 0).sum())), p=p / total, replace=False); ww = lack[::3, ::3].shape[1]
        seeds = np.stack([(i % ww) * 3 + r.uniform(0, 3, len(i)), (i // ww) * 3 + r.uniform(0, 3, len(i))], 1)
        if not crossing: seeds = seeds[at(ink, seeds) < 0.45]
        cell = max(3.0, 2.2 * width[1]); key = (seeds[:, 0] // cell).astype(int) * 100003 + (seeds[:, 1] // cell).astype(int); seeds = seeds[np.unique(key, return_index=True)[1]]   # the seeds of one round keep apart
        if len(seeds) < 2: break
        L = r.uniform(length[0], length[1], len(seeds)) * r.choice([1, 0.55], len(seeds), p=[0.7, 0.3]); P, ok = field.trace(seeds, L, step, jitter, bend, turn); I = at(ink, P); lines, widths = [], []
        for q, o, g in zip(P, ok, I):
            q, g = q[o], g[o]
            if len(q) < 4 or (not crossing and (g > 0.5).mean() > 0.35): continue
            b = swell(len(q), r) * r.uniform(0.75, 1.25); lines.append(q); widths.append(b)
        sheet.strokes(lines, [np.maximum(b * (width[0] + (width[1] - width[0]) * want ** 1.4), 0.35) for b in widths], PAPER if light else INK); out += list(zip(lines, widths))
    return out


class Stock:
    """All the strokes one surface could ever need, from the first few to nearly black. Each has a level: it is only
    drawn where the picture is darker than that. So a light that wanders over the wall calls strokes up and sends them
    away again, and those that stay, stay where they are."""
    def __init__(self, field, where, each, length, width, levels=(0.10, 0.18, 0.27, 0.37, 0.48, 0.60, 0.72, 0.85), rounds=3, light=False, **how):
        h, w = where.shape; sheet = Sheet(w, h); self.width, self.light = width, light
        if light: sheet.a[...] = np.round(np.array(INK) * 255)
        got = [(q, b, level) for level in levels for q, b in hatch(sheet, field, level, where, rounds, each, length, width, light, **how)]
        n = max((len(q) for q, _, _ in got), default=1); self.P = np.zeros((len(got), n, 2), np.float32); self.B = np.zeros((len(got), n), np.float32); self.n = np.zeros(len(got), int); self.level = np.array([g[2] for g in got], np.float32)
        for i, (q, b, _) in enumerate(got): self.P[i, :len(q)] = q; self.B[i, :len(q)] = b; self.n[i] = len(q)

    def lay(self, sheet, want, r, wobble=0.5):
        """`want`: how dark (or light) each point should be now. `r` shakes the hand a little."""
        if not len(self.P): return
        W = at(want, self.P); on = (W > self.level[:, None] * 0.86) & (np.arange(self.P.shape[1])[None] < self.n[:, None]); lines, widths = [], []
        move = r.normal(0, wobble, (len(self.P), 2, 2)); thick = r.uniform(0.86, 1.14, len(self.P))
        for i in np.nonzero(on.sum(1) >= 4)[0]:
            o = on[i]; a = int(o.argmax()); b = a + int((~o[a:]).argmax()) if not o[a:].all() else len(o)           # the first piece that is dark enough
            if b - a < 4: continue
            t = np.linspace(0, 1, b - a)[:, None]; q = self.P[i, a:b] + move[i, 0] * (1 - t) + move[i, 1] * t; w = W[i, a:b]; e = np.minimum(np.arange(b - a), np.arange(b - a)[::-1]) / 4.0
            lines.append(q); widths.append(np.maximum(self.B[i, a:b] * (self.width[0] + (self.width[1] - self.width[0]) * np.clip(w, 0, 1) ** 1.4) * np.clip(e + 0.25, 0, 1) * thick[i], 0.35))
        sheet.strokes(lines, widths, PAPER if self.light else INK)
