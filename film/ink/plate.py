"""One ink drawing of solid forms: solid black first, black strokes where it gets lighter, outlines, light scratched out of the black, then the one red thing."""
import numpy as np
import cv2
from numba import njit
from scipy.ndimage import gaussian_filter
from solid import KINDS, NAMES, Eye, Lamp, Scene, Sun, View, nooks, normals, smooth, unit
from strokes import Strokes, _one, lay

PAPER = np.array((0.925, 0.885, 0.795)); INK = np.array((0.040, 0.036, 0.034)); RED = np.array((0.700, 0.105, 0.070))
UP = 2                                                             # the sheet is this much larger than the picture that comes out of it


class Look:
    """How a shot is drawn. `gain`: how bright the light is taken, `black`: below this it is solid, `white`: above this the paper stays bare,
    `fill`: how much of the forms the knife finds in the dark, `rim`: how strong the edge of light is, `trace`: a thin scratched line round what would be lost,
    `even`: below 1 the light falls off less than it really does."""
    def __init__(self, gain=1.0, black=0.17, white=0.80, fill=0.0, rim=0.9, trace=0.0, nook=0.8, reach=0.05, near=3.0, far=17.0, even=1.0, thick=(0.9, 3.5), outline=4.6, scratch=(0.7, 2.2), fog=None, fill_from=(-0.3, -0.5, 0.8)): self.__dict__.update({k: q for k, q in locals().items() if k != 'self'})


class Plate:
    """Keeps the strokes of every form from one drawing to the next. Forms are told apart by their `name` and the number of their points; one that is built anew with other points gets new strokes."""
    def __init__(self, size=(1280, 720)): self.size, self.stock = size, {}

    def strokes(self, f, name, eye):
        """All strokes of a form: in zones, those near the eye finer than those far away."""
        key = name, len(f['p']), len(f['t'])
        if key in self.stock: return self.stock[key]
        p, t = f['p'], f['t']; long, stray = KINDS[f['kind']][1:]; long, stray = f.get('long', long), f.get('stray', stray); c = p[t].mean(1); q = eye.see(c); m = 0.25; size = np.linalg.norm(p[t].max(1) - p[t].min(1), axis=1) * eye.k / np.maximum(q[:, 2], 0.05); inside = (q[:, 2] > 0.02) & (q[:, 0] > -m * eye.w - size) & (q[:, 0] < (1 + m) * eye.w + size) & (q[:, 1] > -m * eye.h - size) & (q[:, 1] < (1 + m) * eye.h + size)
        out = []; self.stock[key] = out
        if not inside.any(): return out
        d = np.maximum(np.linalg.norm(c - eye.at, axis=1), 0.12); lo = np.percentile(d[inside], 1); hi = d[inside].max(); S = self.size[0] / 1280 * f.get('coarser', 1.0); run = f['run']; b = lo * 0.98; seed = sum(map(ord, name))
        while b < hi + 1e-6:
            e = b * 1.55; zone = inside & (d >= b) & (d < e) if b > lo else inside & (d < e); px = b * 1.15 / eye.k * S
            if zone.any():
                kw = dict(stray=stray, where=zone); fine = 2.9 * px
                out.append((Strokes(p, t, run, fine, long * px, coarse=22 * px, seed=seed, **kw), Strokes(p, t, run, fine * 1.25, long * px * 0.62, coarse=9 * px, seed=seed + 1, turn=f.get('cross', 0.95), **kw), Strokes(p, t, run, fine, long * px * 1.05, coarse=30 * px, seed=seed + 2, **kw)))
            b = e
        return out

    def draw(self, forms, eye, lamps, look=None, number=0, after=None):
        """`lamps`: functions that make a light out of the scene, or dicts for Lamp / Sun. `after(sheet, view, tone)` may add to the sheet at the end."""
        k = look or Look(); w, h = self.size; S = w / 1280; scene = Scene(forms); view = View(eye, scene); r = np.random.default_rng(1000 + number); some = view.some; lit = np.zeros((h, w), np.float32); rim = np.zeros((h, w), np.float32); facing = np.abs((view.nor * view.look).sum(-1)).clip(0, 1); K = lambda *q: view.is_(*q)
        for q in lamps:
            q = dict(q); warm = q.pop('rim', 1.0); a = (Sun if 'to' in q else Lamp)(scene, **q); L, past = a.on(view.pos, view.nor); lit += L * past
            if warm: B, near = a.on(view.pos, unit(view.nor - view.look * 0.55 + 1e-6)); rim += warm * B * near * (1 - facing) ** 2.2
        lit = lit ** k.even; nook = nooks(view, k.reach); tone = 1 - np.exp(-1.35 * k.gain * lit * view.shade * (1 - k.nook * nook)); tone = np.where(some, tone, 0); tone = np.where(K('leather'), np.minimum(tone, 0.36), tone); glow = K('flame', 'sky'); tone[glow] = 1
        if k.fog: tone = np.maximum(tone, k.fog(view)); some = some | (tone > 0.02)
        rough = gaussian_filter(np.random.default_rng(12).normal(size=(h, w)), 2.2 * S) * 0.9; rough = np.where(some, rough, 0); T = tone + rough * (tone * (1 - tone)).clip(0, 0.2) * 1.2; dark = np.where(glow, 0, 1 - smooth(k.black * 0.75, k.white, T)); up = lambda a: cv2.resize(a.astype(np.float32), (w * UP, h * UP), interpolation=cv2.INTER_CUBIC)
        solid = smooth(-0.02, 0.02, k.black - up(gaussian_filter(np.where(some, T, 0), 0.6))); sheet = np.empty((h * UP, w * UP, 3), np.uint8); sheet[...] = np.round((PAPER * (1 - solid[..., None]) + INK * solid[..., None]) * 255); big = Eye.__new__(Eye); big.w, big.h, big.at, big.axes, big.k = w, h, eye.at, eye.axes, eye.k
        # light the knife finds in the dark: what is nearly light enough, what looks up into the faint light of the night, the edges the lamp catches from behind
        f = unit(np.array(k.fill_from, float)).astype(np.float32); faint = k.fill * (0.25 + 0.75 * (view.nor @ f).clip(0, 1)) * (0.35 + 0.65 * view.shade) * (1 - nook); edge = view.edge; gleam = 0.62 * smooth(0.12, 1.0, T / k.black) ** 1.6; light = np.where(some & ~glow, np.maximum(gleam, faint * edge) + k.rim * (rim * k.gain * edge).clip(0, 1.2), 0) * (T < k.black * 1.15); light = light.clip(0, 0.95); light[light < 0.05] = 0
        S1 = [(i, g, self.strokes(g, g.get('name', f'{i}'), eye)) for i, g in enumerate(forms) if g['kind'] not in ('flame', 'sky') and g.get('seen', True)]; at = {}
        for i, g, zones in S1:
            a, b = scene.first_p[i], scene.first_p[i + 1]; at[i] = [[s.places(scene.p[a:b], scene.n[a:b]) for s in z] for z in zones]
        soft_dark = gaussian_filter(dark, 0.8 * S); soft_dark = np.where(K('skin'), smooth(0.30, 1.0, soft_dark), soft_dark); pen = _Up(sheet, UP)            # on skin the pen keeps out of the light: loose dashes there would be fur
        for i, g, zones in S1:
            least = dict(skin=9.0, leather=7.0).get(g['kind'], 0) * S
            for z, P in zip(zones, at[i]):
                lay(pen, big, view.z, some, view.id, i, z[0], *P[0], soft_dark, INK, k.thick, k.near, k.far, r, scale=S * g.get('coarser', 1.0), least=least); lay(pen, big, view.z, some, view.id, i, z[1], *P[1], smooth(0.50, 1.05, soft_dark) * 0.8 * (g['kind'] not in ('hair', 'fur', 'feather', 'leather')), INK, (k.thick[0], k.thick[1] * 0.7), k.near * 1.25, 9.0, r, scale=S * g.get('coarser', 1.0), least=least)
        self.lines(pen, scene, view, eye, dark, rim, k, S, False)
        for i, g, zones in S1:
            for z, P in zip(zones, at[i]): lay(pen, big, view.z, some, view.id, i, z[2], *P[2], light, PAPER, k.scratch, k.near, 26.0, r, scale=S * g.get('coarser', 1.0))
        self.lines(pen, scene, view, eye, dark, rim, k, S, True)
        for i, g in enumerate(forms):
            if 'marks' in g and g.get('seen', True): marks(pen, big, view, i, g, dark, S, r)
            if 'hairs' in g and g.get('seen', True): hairs(pen, big, view, i, g, dark, rim * k.gain * edge, S, r)
        red = up(gaussian_filter((K('flame', 'rag')).astype(np.float32), 0.5)).clip(0, 1)[..., None]
        if red.max() > 0:
            under = up(np.where(K('flame'), 1, smooth(0.05, 0.4, tone)))[..., None].clip(0, 1); ink = sheet.astype(np.float32) / 255; black = ((PAPER[0] - ink[..., :1]) / (PAPER[0] - INK[0])).clip(0, 1); black = np.where(up(K('flame'))[..., None] > 0.5, 0, black); sheet[...] = np.round(255 * (ink * (1 - red) + red * (black * INK + (1 - black) * (RED * under + INK * (1 - under)))))
        self.view, self.tone = view, tone
        if after: after(pen, view, tone)
        return cv2.resize(sheet, (w, h), interpolation=cv2.INTER_AREA)

    def lines(self, pen, scene, view, eye, dark, rim, k, S, white):
        """The edges of the forms: black and heavy on the dark side, gone where it is light, and scratched in where a lamp catches them."""
        a, b, m = _edges(scene.p, scene.n, scene.t, eye.at); i = scene.of[m]
        hems = [(g['hem'] + scene.first_p[j], j) for j, g in enumerate(scene.forms) if 'hem' in g and len(g['hem'])]            # the open edges of cloth are lines too
        if hems: e = np.concatenate([h for h, _ in hems]); a, b, i = np.concatenate([a, scene.p[e[:, 0]]]), np.concatenate([b, scene.p[e[:, 1]]]), np.concatenate([i, np.repeat([j for _, j in hems], [len(h) for h, _ in hems])])
        hem = np.arange(len(a)) >= len(m)
        if not len(a): return
        q, o = eye.see(a), eye.see(b); parts = np.where((q[:, 2] > 0.05) & (o[:, 2] > 0.05), np.ceil(np.hypot(*(q - o)[:, :2].T) / 6), 1).clip(1, 200).astype(int); j = np.repeat(np.arange(len(a)), parts); u = ((np.arange(len(j)) - np.repeat(np.cumsum(parts) - parts, parts)) / parts[j])[:, None]            # in short pieces: each is hidden or seen by itself
        d = b - a; a, b, i, hem = a[j] + d[j] * u, a[j] + d[j] * (u + 1 / parts[j][:, None]), i[j], hem[j]
        A, B = eye.see(a), eye.see(b); h, w = dark.shape; mid = (A + B) / 2; ok = (A[:, 2] > 0.05) & (B[:, 2] > 0.05) & (mid[:, 0] > 2) & (mid[:, 1] > 2) & (mid[:, 0] < w - 3) & (mid[:, 1] < h - 3); A, B, mid, i, a = A[ok], B[ok], mid[ok], i[ok], a[ok]; hem = hem[ok]; X, Y = mid[:, 0].astype(int), mid[:, 1].astype(int); seen = np.zeros(len(X), bool)
        for u in (-1, 0, 1):
            for q in (-1, 0, 1): x, y = np.clip(X + u, 0, w - 1), np.clip(Y + q, 0, h - 1); seen |= (view.id[y, x] == i) & (view.z[y, x] > mid[:, 2] - 0.35 * np.sqrt(np.maximum(mid[:, 2], 0) / eye.k))
        kinds = np.array([g['kind'] in ('flame', 'sky') for g in scene.forms])[i]; seen &= ~kinds; A, B, X, Y, a, i = A[seen], B[seen], X[seen], Y[seen], a[seen], i[seen]; hem = hem[seen]; f = 0.05 * eye.k / np.maximum(A[:, 2], 0.1); s = 1 / np.maximum(A[:, 2] / eye.k * 60, 1e-3); noise = 0.5 + 0.5 * np.sin(a[:, 0] * s * 1.3 + 2.0 * np.sin(a[:, 1] * s * 0.9) + a[:, 2] * s * 1.1)
        if white:
            glow = gaussian_filter(rim * k.gain, 0.7) * view.edge; low = gaussian_filter((dark > 0.93).astype(np.float32), 1.6 * S); g = np.maximum.reduce([glow[np.clip(Y + u, 0, h - 1), np.clip(X + q, 0, w - 1)] for u in (-1, 0, 1) for q in (-1, 0, 1)]); wd = low[Y, X] ** 2 * ((g * 3.4 * k.rim).clip(0, 2.6) * (0.55 + 0.45 * noise) + k.trace * 1.5 * (noise > 0.42) * view.edge[Y, X]); col = PAPER
        else: d = gaussian_filter(dark, 2.2 * S); wd = k.outline * np.maximum(((d[Y, X] - 0.10) / 0.75).clip(0, 1) ** 1.1, np.where(hem, 0.34, np.array([g.get('line', 0.10) for g in scene.forms])[i])) * (0.45 + 0.55 * noise); col = INK
        col = tuple(float(round(c * 255)) for c in col); wd = wd * S * pen.up; o = np.nonzero(wd > 0.7)[0]; A, B = np.round((A[:, :2] * pen.up) * 16).astype(int), np.round((B[:, :2] * pen.up) * 16).astype(int)
        for j in o: cv2.line(pen.a, (int(A[j, 0]), int(A[j, 1])), (int(B[j, 0]), int(B[j, 1])), col, max(1, int(round(wd[j]))), cv2.LINE_AA, 4)


class _Up:
    """The larger sheet, drawn on in the measures of the picture."""
    def __init__(self, a, up): self.a, self.up = a, up


@njit(cache=True, fastmath=True)
def _edges(p, n, t, at):
    """Where the surface turns away from the eye, as short pieces; and the open edges of cloth."""
    m = len(t); g = np.empty(len(p)); A = np.empty((m, 3)); B = np.empty((m, 3)); W = np.empty(m, np.int64); c = 0
    for i in range(len(p)): g[i] = n[i, 0] * (at[0] - p[i, 0]) + n[i, 1] * (at[1] - p[i, 1]) + n[i, 2] * (at[2] - p[i, 2])
    for i in range(m):
        k = 0; q = np.empty((3, 3))
        for j in range(3):
            a, b = t[i, j], t[i, (j + 1) % 3]
            if (g[a] > 0) != (g[b] > 0):
                f = g[a] / (g[a] - g[b])
                for d in range(3): q[k, d] = p[a, d] + (p[b, d] - p[a, d]) * f
                k += 1
        if k == 2: A[c] = q[0]; B[c] = q[1]; W[c] = i; c += 1
    return A[:c], B[:c], W[:c]


def marks(pen, eye, view, me, g, dark, S, r):
    """Nails, creases and knuckles: thin lines that lie on the skin, only where it is light."""
    M = g['marks']; q = eye.see(M.reshape(-1, 3)).reshape(*M.shape[:2], 3); h, w = view.z.shape; col = tuple(float(round(c * 255)) for c in INK); taper = np.array([0.35, 0.8, 1, 1, 1, 0.8, 0.35])
    for l in q[(q[..., 2] > 0.05).all(1)]:
        X, Y = l[:, 0].astype(int), l[:, 1].astype(int)
        if X.min() < 1 or Y.min() < 1 or X.max() > w - 2 or Y.max() > h - 2: continue
        size = eye.k / l[:, 2].mean(); long = np.hypot(*np.diff(l[:, :2], axis=0).T).sum(); i = np.nonzero((view.id[Y, X] == me) & (view.z[Y, X] > l[:, 2] - 0.0045) & (dark[Y, X] < 0.85))[0]
        if len(i) < 4 or long < 9 * S: continue
        i = np.arange(i[0], i[-1] + 1); _one(pen.a, (l[i, :2] + r.normal(0, 0.15 * S, 2)) * pen.up, np.maximum(taper[i] * np.clip(0.0011 * size, 0.55 * S, 2.6 * S), 0.4 * S) * pen.up, col)


def hairs(pen, eye, view, me, g, dark, rim, S, r):
    """Hair and fur as single strokes: dark against the light, light where a lamp catches them."""
    H = g['hairs']; q = eye.see(H.reshape(-1, 3)).reshape(*H.shape[:2], 3); h, w = view.z.shape; ok = (q[..., 2] > 0.05).all(1) & (q[..., 0] > 1).all(1) & (q[..., 0] < w - 2).all(1) & (q[..., 1] > 1).all(1) & (q[..., 1] < h - 2).all(1); q = q[ok]
    if not len(q): return
    X, Y = q[..., 0].astype(int), q[..., 1].astype(int); K = q.shape[1]; root = (view.z[Y, X] > q[..., 2] - 0.03).all(1); tip = view.z[Y[:, -1], X[:, -1]] > q[:, -1, 2] - 0.02; out = view.id[Y[:, -1], X[:, -1]] != me; f = np.random.default_rng(7); luck = f.random((len(ok), 3))[ok]; L = np.hypot(q[:, -1, 0] - q[:, 0, 0], q[:, -1, 1] - q[:, 0, 1]); s = np.linspace(0, 1, K); body = np.clip(s / 0.12 + 0.3, 0, 1) * (1 - s) ** 0.7
    many = g.get('many', 1.0); black = root & tip & out & (dark[Y[:, -1], X[:, -1]] < 0.75) & (luck[:, 0] < 0.9 * many); glow = np.maximum(rim[Y[:, 0], X[:, 0]], rim[Y[:, 1], X[:, 1]]) if view.scene.forms[me].get('edge', True) else np.zeros(len(q)); lit = 1 - dark[Y[:, 0], X[:, 0]]; white = root & tip & (dark[Y[:, 1], X[:, 1]] > 0.6) & (dark[Y[:, -1], X[:, -1]] > 0.6) & (luck[:, 0] < many * (1.1 * glow + 0.5 * lit * view.shade[Y[:, 0], X[:, 0]] * (dark[Y[:, 0], X[:, 0]] < 0.93)).clip(0, 0.6))
    for sel, col, wide in ((black, INK, g.get('wide', 1.7)), (white, PAPER, 0.8 * g.get('wide', 1.7))):
        col = tuple(float(round(c * 255)) for c in col)
        for j in np.nonzero(sel)[0]:
            _one(pen.a, q[j, :, :2] * pen.up, np.maximum(body * wide * S * (0.6 + 0.8 * luck[j, 1]) * min(1.0, 0.4 + L[j] / 14) * pen.up, 0.5), col)
