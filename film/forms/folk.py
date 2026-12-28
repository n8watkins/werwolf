"""The people of the film and what they wear. Poor cloth: wool and linen. The lords: cloaks with fur edges, gloves, spurs."""
import glob, hashlib, os, pickle
from functools import lru_cache
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from shape import HERE, Flesh, form, grid, hairy, named, normals, smooth, unit, v
from body import Body, Figure, turn, _exp, _log
from cloth import Around, Cloth, border, carried, melt


def skin(b): return np.unique(b.groups['body'])


def tris(b): q = b.groups['body']; return np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


@lru_cache(None)
def shell(b): return normals(b.p, tris(b))


def limbs(spot, R):
    """The rows of bones with their thickness: the way everything on a body runs."""
    out = [(spot('neck01'), spot('root'), 0.12), (spot('head') + R @ v(0, 0, 0.2), spot('neck01'), 0.08)]
    for s in 'LR': out += [(spot(f'upperarm01.{s}'), spot(f'lowerarm01.{s}'), 0.045), (spot(f'lowerarm01.{s}'), spot(f'wrist.{s}'), 0.035), (spot(f'upperleg01.{s}'), spot(f'lowerleg01.{s}'), 0.07), (spot(f'lowerleg01.{s}'), spot(f'foot.{s}'), 0.045), (spot(f'foot.{s}'), spot(f'toe2-3.{s}', True), 0.03), (spot(f'wrist.{s}'), spot(f'finger3-1.{s}'), 0.03)] + [(spot(f'finger{i}-1.{s}'), spot(f'finger{i}-3.{s}', True), 0.008) for i in range(1, 6)]
    return out


def along(p, rows):
    best, run = np.full(len(p), 1e9), np.zeros_like(p)
    for a, b, r in rows: ab = b - a; k = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); d = np.linalg.norm(p - a - k[:, None] * ab, axis=1) - r; w = d < best; best[w] = d[w]; run[w] = unit(ab)
    return run


def in_rest(b): return limbs(lambda n, end=False: (b.tail if end else b.head)[n], np.eye(3))


# ---- What falls ----------------------------------------------------------------------------------------------
class Wear:
    """A garment in rest, in the body's own space. `how` goes to Cloth, `more` into its form. `trim`: the row of points that carries an edge of fur."""
    def __init__(self, name, kind, p, t, run, more=None, trim=None, girt=(), **how): self.name, self.kind, self.p, self.t, self.run, self.more, self.trim, self.girt, self.how = name, kind, p, t, run, more or {}, trim, girt, how


class Girt:
    """A strip that lies on a garment and goes where it goes: a belt, and its end that hangs down. Given in rest as rows and columns of (degrees round the body, height)."""
    def __init__(self, p, t, mid, turned, high, reach):
        near = (np.hypot(*(p[t].mean(1) - mid)[:, :2].T) < reach) & (np.abs(p[t].mean(1)[:, 2] - high.mean()) < np.ptp(high) / 2 + 0.05); t = t[near]; r = np.random.default_rng(3); a = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); i = r.choice(len(t), 60000, p=a / a.sum()); u = r.dirichlet((1, 1, 1), 60000); q = np.einsum('ij,ijk->ik', u, p[t[i]]) - mid
        w = np.degrees(np.arctan2(q[:, 1], q[:, 0])); at = np.stack([np.concatenate([w - 360, w, w + 360]) * 0.0024, np.tile(q[:, 2] + mid[2], 3)], 1); k = cKDTree(at).query(np.stack([turned * 0.0024, high], -1), k=6)[1] % len(q); self.t, self.u = t[i][k], u[k]; self.round = np.ptp(turned) > 300

    def at(self, kind, x, n, off, **more):
        P = np.einsum('abki,abkij->abj', self.u, x[self.t]) / 6 + off * unit(np.einsum('abki,abkij->abj', self.u, n[self.t]))
        if self.round: P[:, -1] = P[:, 0]
        return grid(kind, P, unit(np.gradient(P, axis=1 if self.round else 0)).mean((0, 1)) if not self.round else (1, 0, 0), **more) if not self.round else {**(g := grid(kind, P, **more)), 'run': unit(np.gradient(P, axis=1)).reshape(-1, 3)}


def girdle(p, t, mid, z, k, high=0.017, end=0.24):
    a = np.linspace(-14, 346, 121); band = np.meshgrid(a, z + np.array([-1, -0.5, 0, 0.5, 1]) * high); out = [('belt', Girt(p, t, mid, band[0], band[1], 0.26 * k))]
    if end: s = np.linspace(0, 1, 15)[:, None] * np.ones(4); w = np.linspace(-1, 1, 4) * np.ones((15, 1)); out.append(('belt end', Girt(p, t, mid, -14 - 9 * s ** 2 + 4.6 * w * (1 - 0.35 * smooth(0.8, 1.0, s)), z + high * 0.8 - s * end, 0.30 * k)))
    return out


def coat(b, hem, sleeve=0.92, neck=0.074, ease=0.022, hip=0.17, flare=0.27, wide=1.25, step=0.013, belt=None, spare=1.04, stiff=0.25, kind='cloth', name='coat', thick=0.006, cuff=0.0, tongue=0.0, **more):
    """A shirt, a tunic or a gown, cut loose around the standing body. `hem`: how high it ends, `sleeve`: how far down the lower arm it goes (1: the wrist), `belt`: how high it is tied, `tongue`: how far the end of the belt hangs down, `cuff`: how much wider the sleeve gets."""
    s = skin(b); p, n = b.p[s], shell(b)[s]; H = b.head; k = b.tall / 1.7; hips, chest = H['root'][2], H['spine01']; W, E, S = ({q: H[f'{x}.{q}'] for q in 'LR'} for x in ('wrist', 'lowerarm01', 'upperarm01'))
    A = Around(p, n, (p[:, 0].min() - flare - 0.05, W['R'][1] - 0.1, hem - 0.06), (p[:, 0].max() + flare * 0.8, W['L'][1] + 0.1, H['neck01'][2] + 0.12 * k), step); f = A.body(ease); mid = v(H['root'][0] - 0.005, 0, 0)
    f = melt(f, A.cone(mid + v(0, 0, chest[2] - 0.05 * k), 0.095 * k + ease, mid + v(0, 0, hips + 0.02), hip * 0.80 * k, 1.35), 0.06); f = melt(f, A.cone(mid + v(0, 0, hips + 0.06 * k), hip * 0.80 * k, mid + v(0, 0, hem - 0.05), flare, wide), 0.05)
    for q in 'LR': f = melt(f, A.cone(S[q], 0.055 * k + ease, E[q], 0.045 * k + ease), 0.03); f = melt(f, A.cone(E[q], 0.045 * k + ease, W[q], 0.030 * k + ease + cuff), 0.02)
    nb = H['neck02'] * 0.5 + H['neck01'] * 0.5 + v(0.01, 0, 0.012); up = unit(v(0.55, 0, 1)); throat = lambda x: np.hypot(x[:, 0] - nb[0], x[:, 1])
    def keep(x):
        ok = (x[:, 2] > hem) & (((x - nb) @ up < 0) | (throat(x) > neck * k + 0.6 * ease)) & (x[:, 2] < nb[2] + 0.012 * k)
        for q in 'LR': a = W[q] - E[q]; u = ((x - E[q]) @ a) / (a @ a); near = np.linalg.norm(x - E[q] - u[:, None] * a, axis=1) < 0.16; ok &= ~((u > sleeve) & near & (np.sign(W[q][1]) * x[:, 1] > 0.2 * k))
        return ok
    x, t = A.skin(f, keep); run = along(x, [(v(0, 0, chest[2] + 0.1), v(0, 0, hem), 0.13 * k)] + [(S[q], W[q], 0.05) for q in 'LR']); cling = np.zeros(len(x))
    girt = girdle(x, t, v(H['root'][0] - 0.005, 0, 0), belt, k, end=tongue) if belt else ()
    if belt: cling[(np.abs(x[:, 2] - belt) < 0.014) & (np.abs(x[:, 1]) < 0.24 * k)] = 0.010
    ring = (x - nb) @ up; cling[(ring > -0.03 * k) & (throat(x) < 0.12 * k)] = 0.010; return Wear(name, kind, x, t, run, more, girt=girt, spare=spare, stiff=stiff, cling=cling, hold=(ring > -0.012) & (throat(x) < 0.13 * k), thick=thick)


def kerchief(b, ease=0.014, step=0.007, line=0.066, ear=-0.062, nape=-0.105, bun=0.045, tail=0.19, kind='cloth', name='kerchief', spare=1.06, **more):
    """A linen cloth over the hair, tied at the nape. `line`: how high it lies on the forehead above the eyes, `ear` and `nape`: how far down it goes there, `bun`: the hair below it, `tail`: how long its corner hangs down behind."""
    e, _, _, k = _face(b); s = skin(b); p, n = b.p[s], shell(b)[s]; mid = e[0] - 0.088 * k; ok = p[:, 2] > e[2] - 0.30; A = Around(p[ok], n[ok], (mid - 0.20 * k, -0.15, e[2] - 0.12 - tail), (e[0] + 0.06, 0.15, e[2] + 0.19 * k), step); f = A.body(ease); back = v(mid - 0.085 * k, 0, e[2] - 0.045 * k)
    f = melt(f, A.cone(v(mid - 0.055 * k, 0, e[2] + 0.02), 0.055 * k + ease, back, bun + ease, 1.15), 0.04); f = melt(f, A.cone(back + v(-0.015, 0, -0.02), 0.030, back + v(-0.03, 0, -tail), 0.010, 3.4), 0.03)
    x0 = np.array([mid - 0.09 * k, mid + 0.020 * k, mid + 0.046 * k, e[0] - 0.008 * k]); low = lambda x: e[2] + np.interp(x[:, 0], x0, np.array([nape, ear, 0.030, line]) * k); keep = lambda x: (x[:, 2] > low(x)) | ((x[:, 0] < mid - 0.082 * k) & (x[:, 2] > e[2] - 0.05 - tail) & (np.abs(x[:, 1]) < 0.078 * k * smooth(e[2] - 0.08 - tail, e[2] - 0.08, x[:, 2]) + 0.012))
    x, t = A.skin(f, keep); d = x - back; run = unit(np.stack([-np.abs(d[:, 0]) - 0.02, -d[:, 1], -0.7 * np.abs(d[:, 2])], 1)); rim = (x[:, 2] - low(x) < 0.014 * k) & (x[:, 0] > mid - 0.07 * k)
    return Wear(name, kind, x, t, run, more, spare=spare, stiff=0.10, cling=np.where(rim, 0.013, 0.0), hold=rim & (x[:, 0] > e[0] - 0.05 * k), thick=0.012)


def cloak(b, long=1.15, angle=64, open=26, kind='dark', name='cloak', rows=78, round_=230, fur=True, **more):
    """A wide cloak from the neck down, open in front. `open`: degrees left free on each side of the breast."""
    base = b.head['neck01'] + v(-0.012, 0, 0.012); a = np.radians(np.linspace(open, 360 - open, round_)); s = np.linspace(0, long, rows)[:, None]; q = np.radians(angle); r = 0.078 + s * np.sin(q); P = np.stack([base[0] + r * np.cos(a) * 0.9, r * np.sin(a), base[2] - s * np.cos(q) * np.ones_like(a)], -1); i = np.arange(P[..., 0].size).reshape(P.shape[:2]); t = np.concatenate([np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 3)])
    run = np.stack([np.cos(a) * np.sin(q) * np.ones_like(s), np.sin(a) * np.sin(q) * np.ones_like(s), -np.cos(q) * np.ones_like(P[..., 0])], -1); hold = np.zeros(P.shape[:2], bool); hold[:3] = True; trim = np.concatenate([i[:0:-2, 0], i[0, ::4], i[1::2, -1]]) if fur else None; return Wear(name, kind, P.reshape(-1, 3), t, run.reshape(-1, 3), more, trim, spare=1.0, stiff=0.35, hold=hold.reshape(-1), thick=0.012)


def fur(path, out, r=0.030, around=12, hairs=5000, long=0.026, name='fur', seed=1, **more):
    """An edge of fur along a row of points. `out`: the way it looks at each of them. The same points give the same hairs, however the cloth moves."""
    d = unit(np.gradient(path, axis=0)); out = unit(out - d * (out * d).sum(1, keepdims=True)); side = np.cross(d, out); n = len(path); g = np.random.default_rng(seed); a = np.linspace(0, 2 * np.pi, around + 1); lump = r * (1 + 0.16 * np.interp(np.arange(n), np.arange(0, n + 5, 5), g.normal(size=len(np.arange(0, n + 5, 5))))); R = (lump * np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / 2 + 0.05))[:, None, None]
    ring = np.cos(a)[None, :, None] * out[:, None] * 0.8 + np.sin(a)[None, :, None] * side[:, None]; P = path[:, None] + R * ring; run = 0.75 * d[:, None] * np.ones_like(P) + 0.6 * np.sign(np.sin(a))[None, :, None] * side[:, None]; f = named('', [grid('fur', P, (1, 0, 0), name=name, **more)])[0]; f['name'] = name; f['run'] = unit(run).reshape(-1, 3)
    i, j = g.integers(1, n - 1, hairs), g.integers(0, around, hairs); root = P[i, j] * 0.9 + path[i] * 0.1; way = unit(ring[i, j] * 0.55 + run[i, j] + g.normal(0, 0.30, (hairs, 3))); s = np.linspace(0, 1, 5)[None, :, None]; L = (long * g.uniform(0.6, 1.4, hairs))[:, None, None]; f['hairs'] = root[:, None] + way[:, None] * s * L - v(0, 0, 0.3) * L * s ** 2; f['wide'] = 1.3; return f


# ---- What sits tight -----------------------------------------------------------------------------------------
class Worn:
    """Something that moves with the skin below it: gloves, shoes, hair."""
    def __init__(self, b, f, bone=None):
        self.f = f; d, i = cKDTree(b.p[skin(b)]).query(f['p'], k=4); w = 1 / (d + 1e-3); w /= w.sum(1, keepdims=True); self.W = np.einsum('ij,ijk->ik', w, b.W[skin(b)][i]) if bone is None else None; self.bone = bone; self.hw = None if 'hairs' not in f else (self.W[cKDTree(f['p']).query(f['hairs'][:, 0])[1]] if bone is None else None)

    def at(self, fig):
        f, b = self.f, fig.b
        if self.bone: R, T = fig.R[self.bone], fig.T[self.bone]; out = {**f, 'p': f['p'] @ R.T + T, 'run': f['run'] @ R.T}; return {**out, 'hairs': f['hairs'] @ R.T + T} if 'hairs' in f else out
        R, T = np.stack([fig.R[n] for n in b.order]), np.stack([fig.T[n] for n in b.order]); M, V = np.einsum('vb,bij->vij', self.W, R), self.W @ T; out = {**f, 'p': np.einsum('vij,vj->vi', M, f['p']) + V, 'run': np.einsum('vij,vj->vi', M, f['run'])}
        if 'hairs' in f: M, V = np.einsum('vb,bij->vij', self.hw, R), self.hw @ T; out['hairs'] = np.einsum('vij,vkj->vki', M, f['hairs']) + V[:, None]
        return out


def tight(b, name, kind, bones, ease, step, keep=None, extra=None, **more):
    """A tight shell around the parts of the body that hang on these bones: a glove, a shoe, hose."""
    s = skin(b); w = b.W[s][:, [b.order.index(x) for x in bones]].sum(1); q = s[w > 0.25]; p, n = b.p[q], shell(b)[q]; A = Around(p, n, p.min(0) - ease - 0.03, p.max(0) + ease + 0.03, step); f = A.body(ease)
    if extra: f = extra(A, f)
    x, t = A.skin(f, keep or (lambda x: np.ones(len(x), bool))); return Worn(b, form(kind, x, t, along(x, in_rest(b)), name=name, **more))


def glove(b, s, cuff=0.35, kind='leather', **more):
    """`cuff`: how far up the lower arm it goes."""
    W, E = b.head[f'wrist.{s}'], b.head[f'lowerarm01.{s}']; a = E - W; names = [n for n in b.order if n.endswith('.' + s) and (n.startswith(('finger', 'metacarpal', 'wrist', 'lowerarm')))]
    return tight(b, f'glove {s}', kind, names, 0.0028, 0.0035, lambda x: ((x - W) @ a) / (a @ a) < cuff, lambda A, f: melt(f, A.cone(W + a * 0.12, 0.034, W + a * (cuff + 0.08), 0.050), 0.015) if cuff > 0.1 else f, **more)


def shoe(b, s, high=0.06, kind='leather', **more):
    F = b.head[f'foot.{s}']; names = [n for n in b.order if n.endswith('.' + s) and n.startswith(('foot', 'toe', 'lowerleg02'))]; T = b.head[f'toe3-1.{s}']; tip = T + (T - F) * v(1, 1, 0) * 0.45
    def sole(A, f): f = melt(f, A.cone(v(*(F - (T - F) * 0.28)[:2], 0.022), 0.030, v(*T[:2], 0.020), 0.040, 1.0), 0.02); f = melt(f, A.cone(v(*T[:2], 0.022), 0.038, v(*tip[:2], 0.020), 0.022), 0.02); return np.maximum(f, -(A.X[2] + 0.004))
    return tight(b, f'shoe {s}', kind, names, 0.006, 0.006, lambda x: x[:, 2] < F[2] + high, sole, **more)


def hose(b, s, ease=0.006, kind='cloth', wrinkle=0.0035, **more):
    F, K, U = (b.head[f'{x}.{s}'] for x in ('foot', 'lowerleg01', 'upperleg01')); names = [n for n in b.order if n.endswith('.' + s) and n.startswith(('foot', 'lowerleg', 'upperleg'))]
    def folds(A, f): z = A.X[2]; return f + wrinkle * np.sin(z * 210 + 3 * np.sin(A.X[1] * 40 + z * 23)) * (smooth(0.10, 0.02, np.abs(z - K[2])) + smooth(0.16, 0.03, z - F[2]))
    return tight(b, f'hose {s}', kind, names, ease, 0.009, lambda x: (x[:, 2] > F[2] - 0.01) & (x[:, 2] < U[2] - 0.02), folds, **more)


# ---- Hair ----------------------------------------------------------------------------------------------------
def _eyes(b): return b.p[np.unique(np.concatenate([b.groups['helper-l-eye'], b.groups['helper-r-eye']]))].mean(0)


def _face(b):
    """Measures of the head: the eyes, the ears, the top, how large it is."""
    e = _eyes(b); s = skin(b); p = b.p[s]; h = p[p[:, 2] > e[2] - 0.13 * b.tall / 1.7]; top = h[:, 2].max(); size = (top - e[2]) / 0.115; ears = h[np.abs(h[:, 2] - e[2] + 0.01) < 0.02 * size]; ear = ears[np.abs(ears[:, 1]).argmax()]; return e, ear, top, size


def whole(p, t, least=0.03):
    """Without the scraps that hang on nothing."""
    n, part = connected_components(coo_matrix((np.ones(len(t) * 2), (t[:, :2].ravel(), t[:, 1:].ravel())), (len(p),) * 2), directed=False); many = np.bincount(part); ok = (many >= least * many.max())[part]; new = np.cumsum(ok) - 1; return p[ok], new[t[ok[t[:, 0]]]]


def locks(b, kind, name, starts, comb, long, thick, ease=0.004, step=0.0035, fall=0.30, seed=1, hairs=6000, out=0.25, stray=0.10, strand=None, **more):
    """Hair melted out of locks. `starts`: points on the skin, `comb`: which way each lies at first, `long` and `thick` in metres, for all or for each."""
    r = np.random.default_rng(seed); s = skin(b); near = s[b.p[s][:, 2] > b.head['spine01'][2]]; e, ear, _, k = _face(b); q = b.p[near]; near = near[~((np.abs(q[:, 1]) > np.abs(ear[1]) - 0.021 * k) & (np.abs(q[:, 2] - ear[2]) < 0.05 * k) & (np.abs(q[:, 0] - ear[0]) < 0.04 * k))]; tree = cKDTree(b.p[near]); N = shell(b)[near]; P = starts.copy(); d = unit(comb + r.normal(0, stray, comb.shape)); L = np.broadcast_to(long, len(P)) * r.uniform(0.75, 1.2, len(P)); K = 9; path = [P]
    for i in range(K - 1):
        P = P + d * (L / (K - 1))[:, None]; _, j = tree.query(P); n = N[j]; h = ((P - tree.data[j]) * n).sum(1); P = P + n * (ease - h).clip(0)[:, None]; d = unit(d + v(0, 0, -1) * fall + r.normal(0, stray * 0.6, d.shape)); into = (d * n).sum(1); near_ = h < ease * 3; d = unit(d - n * np.where(near_ & (into < 0), into, 0)[:, None]); path.append(P)
    path = np.stack(path, 1); f = Flesh(step); T = np.broadcast_to(thick, len(P)); w = np.array([0.7, 1, 1, 0.95, 0.9, 0.8, 0.65, 0.45, 0.2])
    for q, h in zip(path, T): f.chain([(a, h * k) for a, k in zip(q, w)], h * 0.55)
    p, t = whole(*f.skin()); tree = cKDTree(path[:, :-1].reshape(-1, 3)); way = (path[:, 1:] - path[:, :-1]).reshape(-1, 3); run = unit(way[tree.query(p)[1]]); g = form(kind, p, t, run, name=name, **more); return Worn(b, hairy(g, hairs, strand or np.median(L) * 0.45, stand=out, bend=0.35, seed=seed, wide=1.25), 'head')


def hair(b, long=0.09, thick=0.011, count=420, line=0.0, seed=1, part=0.0, back=0.35, side=0.9, under=None, kind='hair', **more):
    """Hair on the scalp, combed from the crown down. `line`: how much higher it starts on the forehead, `back`: combed away from the face, `under`: the cloth that hides the rest of it."""
    e, ear, top, k = _face(b); s = skin(b); p, n = b.p[s], shell(b)[s]; z, x = p[:, 2] - e[2], p[:, 0]; front = e[0] * smooth(-0.005, 0.070, (z - line) / k) + (1 - smooth(-0.005, 0.070, (z - line) / k)) * (ear[0] + 0.012 * k); scalp = (z > -0.075 * k) & (x < np.where((z - line) / k > 0.062, 9, np.minimum(front, 9))) & ((z > 0.012 * k) | (x < ear[0] - 0.012)) & (np.linalg.norm(p - v(ear[0], 0, e[2] + 0.02), axis=1) < 0.17 * k)
    if under is not None: g = vars(under); d, rim = cKDTree(g['p']).query(p)[0], cKDTree(g['p'][np.unique(border(g['t']))]).query(p)[0]; scalp &= ~((d < 0.7 * rim) & (rim > 0.016))
    r = np.random.default_rng(seed); q = np.nonzero(scalp)[0]; first = r.choice(q, min(count * 6, len(q) * 4)); pts = p[first] + r.normal(0, 0.004, (len(first), 3)); keep = []; tree = cKDTree(pts); gone = np.zeros(len(pts), bool)
    for i in range(len(pts)):
        if not gone[i]: keep.append(i); gone[tree.query_ball_point(pts[i], 1.15 * thick * k)] = True
        if len(keep) >= count: break
    pts, nn = pts[keep], n[first[keep]]; crown = v(ear[0] - 0.035 * k, part, top); d = pts - crown; d[:, 2] *= 0.6; d = d - nn * (d * nn).sum(1, keepdims=True); fore = smooth(ear[0], e[0] - 0.01, pts[:, 0]); to = np.where(np.abs(pts[:, 1]) > 0.006, np.sign(pts[:, 1]), r.choice([-1, 1], len(pts))); d = unit(d) * (1 - 0.75 * fore[:, None]) + fore[:, None] * np.stack([-back - 0 * fore, to * side, -0.25 + 0 * fore], 1); return locks(b, kind, 'hair', pts, d, long * k * (1 - (0.35 - 0.6 * max(back - 0.5, 0)) * fore), thick * k * (1 - 0.25 * fore), seed=seed, **more)


def patch(b, some, times=3):
    """A piece of the skin, `some` of its triangles made finer, so that an edge cut into it does not follow the squares of the body."""
    ids, t = np.unique(tris(b)[some(b.p[tris(b)])], return_inverse=True); t = t.reshape(-1, 3); p, n = b.p[ids], shell(b)[ids]
    for _ in range(times):
        E = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); E, i = np.unique(E, axis=0, return_inverse=True); i = i.reshape(3, -1) + len(p); p, n = np.concatenate([p, p[E].mean(1)]), np.concatenate([n, unit(n[E].mean(1))]); x, y, z = t.T; t = np.concatenate([np.stack(c, 1) for c in ((x, i[0], i[2]), (i[0], y, i[1]), (i[2], i[1], z), (i[0], i[1], i[2]))])
    return p, n, t


def close(b, name, p, n, t, d, long, hairs, ease, seed, kind='hair', stand=0.4, bend=0.15, **more):
    """Hair that lies close: a dark ground on the skin and single hairs on it that run out over its edge."""
    u, t = np.unique(t, return_inverse=True); t = t.reshape(-1, 3); p, n = p[u] + n[u] * ease, n[u]; d = d(p); d = unit(d - n * (d * n).sum(1, keepdims=True)); return Worn(b, hairy(form(kind, p, t, d, name=name, **more), hairs, long, stand=stand, bend=bend, seed=seed, wide=1.0), 'head')


def beard(b, long=0.009, cheek=0.0, seed=2, hairs=5200, ease=0.0007, **more):
    """A short beard along jaw, chin and lip. `cheek`: how much further up the cheek it goes."""
    e, ear, _, k = _face(b); p, n, t = patch(b, lambda q: (q[..., 0].min(1) > ear[0] - 0.03) & (q[..., 2].max(1) < e[2] - 0.01 * k) & (q[..., 2].min(1) > e[2] - 0.17 * k)); m = p[t].mean(1); x, y, z = m[:, 0], np.abs(m[:, 1]) / k, (m[:, 2] - e[2]) / k; lip = -0.069; side = smooth(ear[0] + 0.01, e[0] - 0.005, x); wave = 0.0016 * np.sin(y * 900) + 0.0012 * np.sin(x * 1300 + 1)
    up = -0.020 * (1 - side) - (0.060 - cheek) * side - 0.012 * np.exp(-((y - 0.036) / 0.012) ** 2) * side; mouth = (y < 0.026) & (z > lip - 0.013 - 0.004 * (y / 0.026) ** 2) & (z < lip + 0.0062 + 0.002 * (y / 0.026)); jaw = (z < up + wave) & (z > -0.126 + 0.020 * (1 - side) + wave) & (x > ear[0] - 0.002); above = (y < 0.030) & (z > lip + 0.0062) & (z < lip + 0.0165 - 6 * y ** 2 + wave * 0.5) & (x > e[0] - 0.01)
    way = lambda p: np.where(((np.abs(p[:, 1]) < 0.030 * k) & (p[:, 2] > e[2] + (lip + 0.004) * k))[:, None], np.stack([0 * p[:, 0], np.sign(p[:, 1]) + 0.01, -0.75 + 0 * p[:, 0]], 1), v(0.16, 0, -1.0)); return close(b, 'beard', p, n, t[(jaw | above) & ~mouth], way, long * k, hairs, ease, seed, **more)


def parted(b, under, line=0.054, ease=0.0045, long=0.030, hairs=3200, seed=4, **more):
    """A woman's hair under a cloth: parted in the middle and drawn back to the sides. `line`: how high above the eyes it starts, `under`: the cloth that hides the rest of it."""
    e, ear, top, k = _face(b); p, n, t = patch(b, lambda q: (q[..., 2].min(1) > e[2] - 0.02 * k) & (q[..., 0].min(1) > ear[0] - 0.05)); m = p[t].mean(1); x, y, z = (m[:, 0] - e[0]) / k, np.abs(m[:, 1]) / k, (m[:, 2] - e[2]) / k; wave = 0.0010 * np.sin(y * 700) + 0.0008 * np.sin(z * 900); d, rim = cKDTree(under.p).query(m)[0], cKDTree(under.p[np.unique(border(under.t))]).query(m)[0]
    return close(b, 'hair', p, n, t[(z > line - 5.0 * np.maximum(y - 0.030, 0) ** 1.35 * (x > -0.06) + wave) & ((x < -0.052 + wave) | (z > 0.030)) & (z > 0.0) & ~((d < 0.7 * rim) & (rim > 0.018))], lambda p: np.stack([-0.55 + 0 * p[:, 0], np.tanh(p[:, 1] * 200) * 1.0, -0.9 * np.minimum(np.abs(p[:, 1]) / 0.05, 1)], 1), long * k, hairs, ease, seed, stand=0.03, bend=0.02, **more)


def brows(b, thick=0.0028, seed=3, long=0.013, kind='hair', count=70, **more):
    e, ear, top, k = _face(b); s = skin(b); p, n = b.p[s], shell(b)[s]; r = np.random.default_rng(seed); u = r.uniform(0, 1, count * 2); side = np.repeat([1, -1], count); y = side * (0.014 + 0.036 * u) * k; z = e[2] + (0.0175 + 0.0075 * np.sin(u * 2.4) - 0.004 * u + r.normal(0, 0.0016, len(u))) * k; q = p[:, 0] > e[0] - 0.01; tree = cKDTree(p[q][:, 1:]); i = tree.query(np.stack([y, z], 1), k=3)[1]; x = p[q][:, 0][i].mean(1); pts = np.stack([x, y, z], 1); return locks(b, kind, 'brows', pts, np.stack([0 * u, side * 0.9, 0.35 - 0.6 * u], 1), long * k, thick * k * (1.1 - 0.6 * u), ease=0.0004, step=0.0018, fall=0.0, seed=seed, hairs=300, out=0.2, stray=0.12, **more)


# ---- Hands ---------------------------------------------------------------------------------------------------
def signs(b, old=False):
    """What makes a hand a hand for the pen: nails, creases at the joints, knuckles, tendons, the lines of the palm. And what the years draw into a face, if it is `old`. Lines of seven points on the skin, and the bones each point hangs on."""
    s = skin(b); t = tris(b); w = b.W[:, [i for i, n in enumerate(b.order) if n.startswith(('finger', 'metacarpal', 'wrist', 'lowerarm02'))]].sum(1); t = t[w[t].min(1) > 0.4]; r = np.random.default_rng(1); a = np.linalg.norm(np.cross(b.p[t[:, 1]] - b.p[t[:, 0]], b.p[t[:, 2]] - b.p[t[:, 0]]), axis=1); i = r.choice(len(t), 60000, p=a / a.sum()); u = r.dirichlet((1, 1, 1), 60000); at = np.einsum('ij,ijk->ik', u, b.p[t[i]]); tree = cKDTree(at); lines = []
    on = lambda q: at[tree.query(q, k=5)[1]].mean(1)                      # the place on the skin beside each point
    for q in 'LR':
        W = b.head[f'wrist.{q}']; root = {f: b.head[f'finger{f}-1.{q}'] for f in range(1, 6)}; d = unit(root[3] - W); k = np.linalg.norm(root[3] - W) / 0.092; back = np.cross(d, root[2] - root[5]); tip = b.tail[f'finger3-3.{q}'] - root[3]; back = unit(back * -np.sign(back @ tip))
        for f in range(1, 6):
            hook = root[3] - b.head[f'finger1-2.{q}'] if f == 1 else -back
            for j in (1, 2, 3):
                c, e = b.head[f'finger{f}-{j}.{q}'], b.tail[f'finger{f}-{j}.{q}']; x = unit(e - c); up = -unit(hook - x * (hook @ x)); y = np.cross(x, up); wide = 0.0105 * k * (1.15 if f == 1 else 1.0)
                arc = lambda along, half, bow, side=1: on(c + np.stack([x * (along + bow * np.cos(o * 1.4)) * k + side * wide * (np.cos(o) * up + np.sin(o) * y) for o in np.linspace(-half, half, 7)]))
                if j == 1 and f > 1: lines += [arc(0.004, 0.75, 0.004), on(np.linspace(c + up * wide, c + (W - c) * 0.50 + up * wide * 1.4, 7))]
                if j == 2 and f > 1: lines += [arc(-0.0022, 0.80, -0.0015), arc(0.0016, 0.65, 0.0015)]
                if j == 3 or j == 2 and f == 1: lines += [arc(0.0, 0.70, 0.001)]
                if j > 1 or f > 1: lines += [arc(0.0, 0.85, 0.0, -1)]
                if j == 3: m = e - x * 0.0065 * k; lines += [on(np.stack([m + x * l * k + wide * 0.8 * (np.cos(o) * up + np.sin(o) * y) for l, o in ((0.0045, -0.72), (-0.001, -0.74), (-0.0048, -0.50), (-0.0060, 0.0), (-0.0048, 0.50), (-0.001, 0.74), (0.0045, 0.72))]))]
        side = root[2] - root[5]; o, l = (root[2] + root[5]) / 2 - back * 0.012 * k, W - (root[2] + root[5]) / 2
        for path in (((0.42, 0.10), (0.30, 0.22), (0.12, 0.36), (0.02, 0.52), (0.0, 0.70), (0.03, 0.84), (0.08, 0.93)), ((0.44, 0.05), (0.30, 0.13), (0.15, 0.21), (0.0, 0.29), (-0.15, 0.37), (-0.28, 0.44), (-0.38, 0.50)), ((0.12, -0.02), (0.02, 0.05), (-0.09, 0.10), (-0.20, 0.13), (-0.30, 0.14), (-0.40, 0.14), (-0.48, 0.12))): lines.append(on(np.stack([o + side * u + l * h - back * 0.006 * k for u, h in path])))
    if old:
        e, _, _, k = _face(b); p, _, t = patch(b, lambda q: (q[..., 0].min(1) > e[0] - 0.05) & (q[..., 2].min(1) > e[2] - 0.13 * k)); front = cKDTree(p[:, 1:])
        for path in (((0.0165, -0.041), (0.0205, -0.046), (0.0245, -0.052), (0.0280, -0.058), (0.0305, -0.065), (0.0320, -0.071), (0.0325, -0.077)), ((0.0175, -0.011), (0.0205, -0.0145), (0.0240, -0.0165), (0.0280, -0.0172), (0.0320, -0.0165), (0.0360, -0.0145), (0.0395, -0.0115)), ((0.046, 0.003), (0.0478, 0.0036), (0.0496, 0.0044), (0.0512, 0.0052), (0.0528, 0.0062), (0.0542, 0.0072), (0.0555, 0.0084)), ((0.046, -0.002), (0.0478, -0.0024), (0.0496, -0.0030), (0.0512, -0.0036), (0.0528, -0.0044), (0.0542, -0.0052), (0.0555, -0.0062)),
                     ((0.0275, -0.0725), (0.0285, -0.0745), (0.0294, -0.0768), (0.0301, -0.0792), (0.0306, -0.0818), (0.0308, -0.0844), (0.0307, -0.0870)), ((0.0050, 0.013), (0.0056, 0.016), (0.0060, 0.019), (0.0062, 0.022), (0.0062, 0.025), (0.0060, 0.028), (0.0056, 0.031)), ((0.002, 0.040), (0.007, 0.0405), (0.013, 0.0415), (0.019, 0.0422), (0.025, 0.0422), (0.031, 0.0412), (0.036, 0.0395))):
            for q in (1, -1): lines.append(p[front.query(np.array(path) * (q * k, k) + (0, e[2]), k=4)[1]].mean(1))
    P = np.stack(lines); dist, near = cKDTree(b.p[s]).query(P, k=4); w = 1 / (dist + 1e-3); w /= w.sum(-1, keepdims=True); return P, np.einsum('lpk,lpkb->lpb', w, b.W[s][near])


# ---- A person ------------------------------------------------------------------------------------------------
def tween(a, b, s):
    """A pose between two poses of the same person."""
    f = Figure.__new__(Figure); f.b, f.yaw, f.fwd, f.left = b.b, b.yaw, b.fwd, b.left; f.at = a.at * (1 - s) + b.at * s; f.local = {n: a.local[n] @ _exp(_log(a.local[n].T @ b.local[n]) * s) for n in b.b.order}; f._fk(); return f


class Person:
    """A body with clothes on. `falls`: clothes that hang, `sits`: what moves with the skin. `bare`: bones whose skin is seen."""
    def __init__(self, name, b, falls=(), sits=(), shade=None, edge=True, old=False):
        self.name, self.b, self.falls, self.sits, self.edge, self.shade = name, b, list(falls), list(sits), edge, shade; self.skin = skin(b); new = np.full(len(b.p), -1); new[self.skin] = np.arange(len(self.skin)); self.t = new[tris(b)]; self.cloth = [Cloth(w.p, w.t, **w.how) for w in self.falls]
        s = self.skin; w = b.W[s]; part = lambda *q: w[:, [i for i, n in enumerate(b.order) if n.startswith(q)]].sum(1) > 0.5; self.hands, self.feet = part('wrist', 'finger', 'metacarpal'), part('foot', 'toe'); self.legs = part('upperleg', 'lowerleg', 'foot', 'toe', 'pelvis')
        self.limbs = part('wrist', 'finger', 'metacarpal', 'lowerarm', 'upperarm', 'upperleg', 'lowerleg', 'foot', 'toe'); self.signs = signs(b, old)

    def _skin(self, fig): p = fig.points()[self.skin]; return p, normals(p, self.t)

    def start(self, fig):
        """Stand him in rest where the pose will be."""
        f = Figure(self.b, (*fig.at[:2], 0), fig.fwd[:2]); f.at[2] = max(fig.at[2], self.b.head['root'][2]); f._fk(); R, T = f.R['root'], f.T['root']
        for c in self.cloth: c.x = c.p @ R.T + T; c.v[:] = 0
        self.now, self.at = f, self._skin(f)
        for c in self.cloth: c.tie(*self.at)
        return self

    def go(self, fig, steps, more=None, **how):
        """Move into a pose in so many steps of a 60th of a second and let the clothes follow. `more`: other things in the way, as (points, normals), or a function that gives them for every share of the way."""
        a = self.now; things = more if callable(more) else lambda u: more; before = things(0.0)
        for i in range(steps):
            f = tween(a, fig, (i + 1) / steps); p, n = self._skin(f); q, m, old = p, n, self.at[0]
            if before is not None: there = things((i + 1) / steps); q, m, old = np.concatenate([p, there[0]]), np.concatenate([n, there[1]]), np.concatenate([old, before[0]]); before = there
            for c in self.cloth: was = c.x.copy(); c.step(q, m, old, **how); q, m, old = np.concatenate([q, c.x]), np.concatenate([m, normals(c.x, c.t)]), np.concatenate([old, was])     # what is worn on top lies on what is below
            self.now, self.at = f, (p, n)
        self.now = fig; return self

    def settle(self, fig, steps=50, rest=30, **how): return self.start(fig).go(fig, steps, **how).go(fig, rest, **how)

    def forms(self):
        fig = self.now; P, N = self.at; n = self.name; e = dict(edge=self.edge); rows = limbs(fig.spot, fig.R['head']); names = {q.f['name'] for q in self.sits}; hide = np.zeros(len(P), bool)          # skin that is covered anyway is left out, so that it never shows through
        for s, k in (('L', 1), ('R', -1)):
            side = self.b.p[self.skin][:, 1] * k > 0; hide |= side & ((self.hands & (f'glove {s}' in names)) | (self.feet & (f'shoe {s}' in names)) | (self.legs & ~self.feet & (f'hose {s}' in names)))
        t = self.t[~hide[self.t].any(1)]; A = along(P, rows); L, w = self.signs; R, T = (np.stack([q[x] for x in self.b.order]) for q in (fig.R, fig.T)); marks = np.einsum('lpb,bij,lpj->lpi', w, R, L) + np.einsum('lpb,bi->lpi', w, T)
        out = [form('skin', P, t, np.where(self.limbs[:, None], A, np.cross(N, A)), n=N, name=f'{n} skin', marks=marks, line=0.45, **e, **({} if self.shade is None else dict(shade=self.shade)))]
        for s in 'LR': out.append(self.eye(fig, s))
        for w in self.sits: f = w.at(fig); out.append({**f, 'name': f"{n} {f['name']}", **({'marks': marks} if f['name'].startswith('glove') else {}), **e})
        for w, c in zip(self.falls, self.cloth):
            if w.trim is not None: out.append(fur(c.x[w.trim], normals(c.x, c.t)[w.trim], name=f'{n} {w.name} fur', **e))
            out.append(form(w.kind, c.x, c.t, carried(w.p, w.t, c.x, w.run), name=f'{n} {w.name}', hem=border(c.t), **e, **w.more))
            for q, g in w.girt: out.append(g.at('leather', c.x, normals(c.x, c.t), 0.0045 if q == 'belt' else 0.0060, name=f'{n} {q}', shade=0.16 if self.edge else 0.08, **e))
        return out

    def eye(self, fig, s):
        """A ball with a dark ring that looks where the bone of the eye looks."""
        q = self.b.p[np.unique(self.b.groups[f"helper-{'l' if s == 'L' else 'r'}-eye"])]; c = (q.min(0) + q.max(0)) / 2; r = (q.max(0) - q.min(0)).max() / 2 * 0.985; a, h = np.meshgrid(np.linspace(0, 2 * np.pi, 41), np.linspace(0, np.pi, 41)); d = np.stack([np.cos(h), np.sin(h) * np.cos(a), np.sin(h) * np.sin(a)], -1); R, T = fig.R[f'eye.{s}'], fig.T[f'eye.{s}']; i = np.arange(41 * 41).reshape(41, 41); quad = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
        f = form('eye', (c + d * r).reshape(-1, 3) @ R.T + T, quad, np.stack([0 * a, -np.sin(a), np.cos(a)], -1).reshape(-1, 3) @ R.T, shade=np.where(h < 0.20, 0.0, np.where(h < 0.50, 0.30, 0.95)).reshape(-1), name=f'{self.name} eye {s}', edge=self.edge); return f


class Play:
    """A person through a whole shot. `pose`: a function that gives the Figure for a second of the shot. `more`: other things the clothes lie on, as (points, normals) for a second; they come up from below while the clothes fall into place.
    A single picture (STILL) lets the clothes settle in the pose of that second. For the film they are followed from the first drawing to the last, once, and kept in .cache."""
    STILL, A_SECOND = True, 12

    def __init__(self, person, pose, seconds, more=None, rest=30, **how): self.person, self.pose, self.seconds, self.more, self.rest, self.how, self.seen, self.kept = person, pose, seconds, more or (lambda t: None), rest, how, None, None

    def __call__(self, t):
        p = self.person
        if self.STILL:
            if self.seen != t: self._put(t, [x[0] for x in self._kept([t])]); self.seen = t
            return p.forms()
        if self.kept is None: self.kept = self._kept(np.arange(int(self.seconds * self.A_SECOND)) / self.A_SECOND)
        u = min(max(round(t * self.A_SECOND, 6), 0), len(self.kept[0]) - 1) if self.kept else 0; i = int(u); k = u - i; self._put(t, [x[i] if k == 0 else x[i] * (1 - k) + x[i + 1] * k for x in self.kept]); return p.forms()         # between two steps the clothes glide

    def _put(self, t, X):
        p = self.person; p.now = self.pose(t); p.at = p._skin(p.now)
        for c, x in zip(p.cloth, X): c.x = x.astype(float)

    def _dress(self, t):
        p, q, m = self.person, self.pose(t), self.more(t); p.start(q).go(q, 50 if m is None else 100, m, **self.how)
        p.go(q, self.rest, m, **self.how)

    def _kept(self, times):
        """Where every point of the clothes is at these seconds, one following from the other."""
        p = self.person; poses = [self.pose(t) for t in times]; h = hashlib.sha1(open(os.path.join(HERE, 'cloth.py'), 'rb').read() + repr((self.how, self.rest)).encode())
        for t, f in zip(times, poses):
            h.update(np.round(np.concatenate([np.stack([f.R[b], f.T[b][:, None] * [1, 0, 0]]).ravel() for b in f.b.order]), 4).tobytes()); m = self.more(t)
            if m is not None: h.update(np.round(m[0], 4).tobytes())
        for c in p.cloth: h.update(np.round(c.p, 4).tobytes())
        file = os.path.join(HERE, '.cache', f"{'play' if len(times) > 1 else 'still'}-{p.name}-{h.hexdigest()[:12]}.npz")
        if not os.path.exists(file):
            out = [[] for _ in p.cloth]; self._dress(times[0])
            for i, (t, f) in enumerate(zip(times, poses)):
                if i: p.go(f, 60 // self.A_SECOND, self.more(t), **self.how)
                for o, c in zip(out, p.cloth): o.append(c.x.astype(np.float32))
            q = file + f'.{os.getpid()}.npz'; np.savez(q, *map(np.stack, out)); os.replace(q, file)
        k = np.load(file); return [k[a] for a in k.files]


# ---- Who they are --------------------------------------------------------------------------------------------
SHORT = {'nose/nose-scale-depth-decr': 0.45, 'nose/nose-hump-decr': 0.5}


@lru_cache(None)
def tom_body(): return Body('male', 45, 0.62, 0.26, 0.45, {**SHORT, 'head/head-rectangular': 0.45, 'cheek/*-cheek-volume-decr': 0.55, 'cheek/*-cheek-bones-incr': 0.4, 'eyes/*-eye-bag-incr': 0.6, 'chin/chin-bones-incr': 0.4, 'forehead/forehead-temple-decr': 0.3}, tall=1.70)
@lru_cache(None)
def agnes_body(): return Body('female', 49, 0.52, 0.38, 0.42, {**SHORT, 'head/head-oval': 0.4, 'cheek/*-cheek-volume-decr': 0.45, 'cheek/*-cheek-bones-incr': 0.35, 'eyes/*-eye-bag-incr': 0.5}, tall=1.57)
@lru_cache(None)
def wat_body(): return Body('male', 7.6, 0.45, 0.32, 0.45, {'cheek/*-cheek-volume-decr': 0.25}, tall=1.17)
@lru_cache(None)
def osbert_body(): return Body('male', 54, 0.40, 0.72, 0.40, {**SHORT, 'head/head-fat-incr': 0.35, 'neck/neck-double-incr': 0.5, 'eyes/*-eye-bag-incr': 0.5, 'cheek/*-cheek-trans-down': 0.3}, tall=1.68)
@lru_cache(None)
def gervase_body(): return Body('male', 23, 0.52, 0.40, 0.60, {**SHORT, 'head/head-oval': 0.6, 'cheek/*-cheek-bones-incr': 0.5, 'chin/chin-prominent-incr': 0.2}, tall=1.80)

@lru_cache(None)
def friend_body(): return Body('male', 31, 0.60, 0.45, 0.55, {**SHORT, 'head/head-square': 0.5, 'cheek/*-cheek-bones-incr': 0.3, 'chin/chin-width-incr': 0.4}, tall=1.76)


def kept(make):
    """Cutting and combing takes a while, so a dressed person is kept in .cache until one of these files changes."""
    def get():
        h = hashlib.sha1(b''.join(open(os.path.join(HERE, f), 'rb').read() for f in ('folk.py', 'cloth.py', 'body.py', 'shape.py'))).hexdigest()[:12]; f = os.path.join(HERE, '.cache', f'{make.__name__}-{h}.pkl')
        if not os.path.exists(f):
            for old in glob.glob(os.path.join(HERE, '.cache', f'{make.__name__}-*.pkl')): os.remove(old)
            q = f + f'.{os.getpid()}'; pickle.dump(make(), open(q, 'wb')); os.replace(q, f)
        return pickle.load(open(f, 'rb'))
    return get


@kept
def tom():
    b = tom_body(); return Person('tom', b, [coat(b, hem=0.60, belt=b.head['root'][2] + 0.10, tongue=0.22)], [hair(b, 0.062, thick=0.0072, count=900, line=0.010, back=0.55, side=0.8, stray=0.06, fall=0.34, hairs=7000), beard(b), brows(b, 0.0017)] + [f(b, s) for s in 'LR' for f in (hose, shoe)], old=True)


@kept
def agnes():
    b = agnes_body(); k = kerchief(b, shade=0.62); return Person('agnes', b, [coat(b, hem=0.10, belt=b.head['root'][2] + 0.12, flare=0.34, sleeve=0.80, name='gown'), k], [parted(b, k), brows(b, 0.0011, long=0.008)] + [shoe(b, s) for s in 'LR'], old=True)


@kept
def wat():
    b = wat_body(); return Person('wat', b, [coat(b, hem=0.36, flare=0.20, ease=0.024, step=0.011, belt=b.head['root'][2] + 0.08)], [hair(b, 0.060, thick=0.0080, count=800, seed=5, line=-0.002, back=0.0), brows(b, 0.0010, long=0.008)] + [hose(b, s) for s in 'LR'])


@kept
def osbert():
    b = osbert_body(); return Person('osbert', b, [coat(b, hem=0.40, belt=b.head['root'][2] + 0.10, flare=0.33, hip=0.21, ease=0.028, neck=0.084, kind='dark', shade=0.42)], [hair(b, 0.028, thick=0.0050, count=1000, seed=6, line=0.012, back=0.3, side=0.5, shade=0.42), brows(b, 0.0016), glove(b, 'L', 0.16, shade=0.30), glove(b, 'R', 0.16, shade=0.30)] + [f(b, s) for s in 'LR' for f in (hose, shoe)], old=True)


def lord(name, b, sits, long=1.15):
    """Dark wool, a cloak with an edge of fur, high boots. No light catches the edges of a lord."""
    return Person(name, b, [coat(b, hem=b.head['root'][2] - 0.20, belt=b.head['root'][2] + 0.10, flare=0.26, kind='dark', shade=0.22), cloak(b, long, shade=0.16)], sits + [f for s in 'LR' for f in (hose(b, s, kind='dark', shade=0.15), shoe(b, s, high=0.30, shade=0.10))], edge=False)


@kept
def gervase():
    b = gervase_body(); return lord('gervase', b, [hair(b, 0.13, thick=0.0062, count=1500, seed=9, back=1.3, side=0.55, stray=0.03, fall=0.45, hairs=7000, out=0.08), brows(b, 0.0022)])


@kept
def friend():
    b = friend_body(); return lord('friend', b, [hair(b, 0.075, thick=0.0060, count=1200, seed=21, back=0.8, side=0.6, stray=0.03, fall=0.35, hairs=5000, out=0.08), brows(b, 0.0024), glove(b, 'L', 0.42, shade=0.34), glove(b, 'R', 0.15, shade=0.20)])
