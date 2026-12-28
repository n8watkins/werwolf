"""People as solid bodies: real proportions, ages, faces and hands, and bones to pose them by.

The body is MakeHuman's (CC0, see fetch.sh). `Body` makes one person out of its shapes. `Figure` puts that person into a pose.
All places and directions are those of the world: metres, x right, y into the picture, z up.
"""
import json, os
from functools import lru_cache
import numpy as np

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache', 'human', 'makehuman', 'data')
v = lambda *a: np.array(a, float)
unit = lambda a: np.asarray(a, float) / max(np.linalg.norm(a), 1e-9)


@lru_cache(None)
def base():
    """The points, the faces by group. In the body's own space: x forward, y to the left, z up, in metres."""
    P, G, g = [], {}, None
    for l in open(os.path.join(DATA, '3dobjs', 'base.obj')):
        if l[:2] == 'v ': P.append([float(x) for x in l.split()[1:4]])
        elif l[:2] == 'g ': g = l.split()[1]
        elif l[:2] == 'f ': G.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:5]])
    p = np.array(P); return p[:, [2, 0, 1]] * 0.1, {k: np.array([f + f[-1:] if len(f) == 3 else f for f in q]) for k, q in G.items()}


@lru_cache(None)
def target(name):
    f = os.path.join(DATA, 'targets', name + '.target')
    if not os.path.exists(f): return None
    a = np.array([l.split() for l in open(f) if l.strip() and l[0] != '#'], float).reshape(-1, 4); return a[:, 0].astype(int), a[:, [3, 1, 2]] * 0.1


@lru_cache(None)
def bones():
    d = json.load(open(os.path.join(DATA, 'rigs', 'default.mhskel'))); w = json.load(open(os.path.join(DATA, 'rigs', 'default_weights.mhw')))['weights']; B = d['bones']; order, left = [], list(B)
    while left:
        for b in list(left):
            if B[b]['parent'] is None or B[b]['parent'] in order: order.append(b); left.remove(b)
    n = len(base()[0]); W = np.zeros((n, len(order)), np.float32)
    for b, q in w.items():
        for i, x in q: W[int(i), order.index(b)] += x
    s = W.sum(1); W[s == 0, order.index('root')] = 1; W /= W.sum(1, keepdims=True); return order, {b: B[b]['parent'] for b in order}, {b: (d['joints'][B[b]['head']], d['joints'][B[b]['tail']]) for b in order}, W


def _mix(x, stops):
    """How much of each stop a value between them holds."""
    out = {}
    for (a, na), (b, nb) in zip(stops, stops[1:]):
        if a <= x <= b: k = (x - a) / (b - a); out[na] = 1 - k; out[nb] = out.get(nb, 0) + k; break
    return {k: q for k, q in out.items() if q > 1e-6}


class Body:
    """One person: sex, age in years, muscle and weight and height from 0 to 1, and any of MakeHuman's small shapes as {'nose/nose-width1-incr': 0.4}."""
    def __init__(self, sex, age, muscle=0.5, weight=0.5, height=0.5, shapes=None, ideal=0.5, tall=None):
        p, self.groups = base(); p = p.copy(); A = _mix(float(np.clip(age, 1, 90)), ((1, 'baby'), (10, 'child'), (25, 'young'), (90, 'old'))); M = _mix(muscle, ((0, 'minmuscle'), (0.5, 'averagemuscle'), (1, 'maxmuscle'))); W = _mix(weight, ((0, 'minweight'), (0.5, 'averageweight'), (1, 'maxweight'))); H = _mix(height, ((0, 'minheight'), (0.5, None), (1, 'maxheight'))); I = _mix(ideal, ((0, 'uncommonproportions'), (0.5, None), (1, 'idealproportions')))
        def add(name, k, must=True):
            t = target(name)
            if t is not None: p[t[0]] += t[1] * k
            elif must: raise KeyError(name)
        for a, ka in A.items():
            add(f'macrodetails/caucasian-{sex}-{a}', ka)
            for m, km in M.items():
                for w, kw in W.items():
                    add(f'macrodetails/universal-{sex}-{a}-{m}-{w}', ka * km * kw)
                    for h, kh in H.items(): h and add(f'macrodetails/height/{sex}-{a}-{m}-{w}-{h}', ka * km * kw * kh, False)
                    for i, ki in I.items(): i and add(f'macrodetails/proportions/{sex}-{a}-{m}-{w}-{i}', ka * km * kw * ki, False)
        for name, k in (shapes or {}).items():
            if '*' in name:                                       # both sides at once: 'cheek/*-cheek-bones-incr' or 'eyebrows-*-down'
                for s in (('l', 'r') if '/*-' in name else ('left', 'right')): add(name.replace('*', s), k)
            else: add(name, k)
        skin = np.unique(self.groups['body']); p -= v(0, 0, p[skin, 2].min())
        if tall: p *= tall / p[skin, 2].max()
        self.p, self.tall = p, p[skin, 2].max(); order, self.parent, J, self.W = bones(); self.order = order; self.head = {b: p[J[b][0]].mean(0) for b in order}; self.tail = {b: p[J[b][1]].mean(0) for b in order}


def turn(axis, degrees):
    a = unit(axis); s, c = np.sin(np.radians(degrees)), np.cos(np.radians(degrees)); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K


def frame(d, side):
    """Three axes: along d, then as near to `side` as can be."""
    d = unit(d); s = np.asarray(side, float); s = unit(s - d * (s @ d)); return np.stack([d, s, np.cross(d, s)], 1)


def part(R, axis, k):
    """The share k of that turn of R which goes round `axis`."""
    a = unit(axis); w = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]) @ a; ang = np.degrees(2 * np.arctan2(w, 1 + np.trace(R))); return turn(a, ang * k)


FINGERS = dict(thumb=1, index=2, middle=3, ring=4, little=5)


class Figure:
    def __init__(self, body, at=(0, 0, 0), face=(1, 0), hips=None, lean=0.0, side=0.0):
        """`at`: the spot on the ground between the feet, `face`: where the belly looks, `hips`: how high the hips are (None: standing), `lean`: degrees the pelvis tips forward."""
        self.b = body; self.local = {b: np.eye(3) for b in body.order}; f = unit((*face, 0)); self.yaw = np.stack([f, np.cross((0, 0, 1.0), f), (0, 0, 1.0)], 1); self.fwd, self.left = self.yaw[:, 0], self.yaw[:, 1]
        self.local['root'] = self.yaw @ turn((0, 1, 0), lean) @ turn((1, 0, 0), side); h = body.head['root']; self.at = np.array(at, float) + (0, 0, h[2] if hips is None else hips); self.w = None; self._fk()

    def _fk(self):
        b = self.b; self.R, self.T = {}, {}
        for n in b.order:
            q = b.parent[n]
            if q is None: self.R[n] = self.local[n]; self.T[n] = self.at - self.R[n] @ b.head[n]
            else: self.R[n] = self.R[q] @ self.local[n]; h = self.R[q] @ b.head[n] + self.T[q]; self.T[n] = h - self.R[n] @ b.head[n]

    def spot(self, bone, end=False): return self.R[bone] @ (self.b.tail if end else self.b.head)[bone] + self.T[bone]

    def bend(self, names, axis, degrees):
        """Turn a row of bones a little each. The axis is the body's own: x forward, y left, z up. ('spine', (0,1,0), 30) bows him."""
        names = dict(spine=['spine05', 'spine04', 'spine03', 'spine02', 'spine01'], neck=['neck01', 'neck02', 'neck03', 'head']).get(names, names); names = [names] if isinstance(names, str) else names
        for n in names: self.local[n] = turn(axis, degrees / len(names)) @ self.local[n]
        self._fk(); return self

    def _set(self, bone, R):
        """Give a bone its turn in the world."""
        q = self.b.parent[bone]; self.local[bone] = self.R[q].T @ R if q else R; self._fk()

    def shoulder(self, s, up=0.0, forward=0.0):
        k = 1 if s == 'L' else -1; self.local[f'clavicle.{s}'] = turn((1, 0, 0), up * k) @ turn((0, 0, 1), -forward * k); self._fk(); return self

    def _limb(self, s, up, low, end, goal, hint, rest_bend):
        b = self.b; S, S0, E0, W0 = self.spot(up[0]), b.head[up[0]], b.head[low[0]], b.head[end]; L1, L2 = np.linalg.norm(E0 - S0), np.linalg.norm(W0 - E0); d = np.array(goal, float) - S; D = min(max(np.linalg.norm(d), abs(L1 - L2) + 0.02), (L1 + L2) * 0.997); u = unit(d)
        a = (L1 ** 2 - L2 ** 2 + D ** 2) / (2 * D); h = np.asarray(hint, float); h = unit(h - u * (h @ u)); E = S + u * a + h * np.sqrt(max(L1 ** 2 - a * a, 0)); W = S + u * D; d1, d2, r1, r2 = E - S, W - E, E0 - S0, W0 - E0
        fold = -h; R1 = frame(d1, fold) @ frame(r1, rest_bend).T; R2 = frame(d2, u if D < (L1 + L2) * 0.6 else fold - unit(d2) * (fold @ unit(d2)) + 1e-6 * u) @ frame(r2, rest_bend).T
        hinge, h0 = np.cross(d1, fold), np.cross(r1, rest_bend); R2 = np.stack([unit(d2), unit(np.cross(hinge, d2)), unit(hinge)], 1) @ np.stack([unit(r2), unit(np.cross(h0, r2)), unit(h0 - unit(r2) * (h0 @ unit(r2)))], 1).T; U, _, V = np.linalg.svd(R2); R2 = U @ V
        P = self.R[b.parent[up[0]]]; rel = P.T @ R1; self._set(up[0], P @ rel @ part(rel, r1, -0.5)); self._set(up[1], R1); self._set(low[0], R2); self._set(low[1], R2); return r2, R2

    def arm(self, s, wrist, elbow=None, hand=None, palm=None, roll=0.6):
        """Put a wrist at a place. `elbow`: the way the elbow points, `hand`: the way the hand points, `palm`: the way the palm looks."""
        k = 1 if s == 'L' else -1; b = self.b; elbow = elbow if elbow is not None else -self.fwd * 0.4 + self.left * k * 0.5 - v(0, 0, 0.8); r2, R2 = self._limb(s, [f'upperarm01.{s}', f'upperarm02.{s}'], [f'lowerarm01.{s}', f'lowerarm02.{s}'], f'wrist.{s}', wrist, elbow, v(1, 0, 0.25))
        if hand is not None or palm is not None:
            d0, p0 = self._hand(s); hand = R2 @ d0 if hand is None else hand; palm = R2 @ p0 if palm is None else palm; RH = frame(hand, palm) @ frame(d0, p0).T; rel = R2.T @ RH; self._set(f'lowerarm02.{s}', R2 @ part(rel, r2, roll)); self._set(f'wrist.{s}', RH)
        return self

    def _hand(self, s):
        """In rest: the way the hand points and the way its palm looks."""
        b = self.b; W = b.head[f'wrist.{s}']; d = unit(b.head[f'finger3-1.{s}'] - W); across = b.head[f'finger2-1.{s}'] - b.head[f'finger5-1.{s}']; n = unit(np.cross(d, across)); tip = b.tail[f'finger3-3.{s}'] - b.head[f'finger3-1.{s}']; return d, n * (np.sign(n @ (tip - d * (tip @ d))) or 1)

    def grip(self, s, curl=0.3, spread=0.0, thumb=None, **each):
        """Close a hand: 0 is flat, 1 a fist. Single fingers by name: index=0.1. `thumb`: (towards the palm, bent), each 0 to 1."""
        d, n = self._hand(s); b = self.b; across = np.cross(n, d) * (1 if s == 'L' else -1)
        for name, i in FINGERS.items():
            if name == 'thumb': continue
            c = each.get(name, curl); c = c if np.ndim(c) else (c, c, c); f = unit(b.tail[f'finger{i}-1.{s}'] - b.head[f'finger{i}-1.{s}']); ax = unit(np.cross(f, n)); fan = (3.4 - i) * spread * 9
            for j, most in enumerate((78, 98, 62)): self.local[f'finger{i}-{j + 1}.{s}'] = turn(ax, most * c[j]) @ (turn(n, fan * (1 if s == 'L' else -1)) if j == 0 else np.eye(3))
        t = thumb if thumb is not None else (0.35 * curl, 0.5 * curl); f = unit(b.tail[f'finger1-2.{s}'] - b.head[f'finger1-1.{s}']); little = b.head[f'finger5-1.{s}'] - b.head[f'finger1-1.{s}']; ax = unit(np.cross(f, unit(little) * 0.7 + n * 0.7)); bendax = unit(np.cross(f, unit(b.head[f'finger3-1.{s}'] - b.head[f'finger1-2.{s}'])))
        self.local[f'finger1-1.{s}'] = turn(ax, 52 * t[0]); self.local[f'finger1-2.{s}'] = turn(bendax, 45 * t[1]); self.local[f'finger1-3.{s}'] = turn(bendax, 62 * t[1]); self._fk(); return self

    def hold(self, s, deep=0.030, slant=20):
        """Where a thing lies in a closed hand, and how: (place, turn). The turn's x runs through the fist and out on the side of the thumb, `slant` degrees towards the fingers as in a real grip; its z looks the way the back of the hand does."""
        k = [self.spot(f'finger{i}-1.{s}') for i in (2, 3, 4, 5)]; d, n = self._hand(s); R = self.R[f'wrist.{s}']; d, n = R @ d, R @ n; x = unit(k[0] - k[3]); w = np.radians(slant); x = unit(x * np.cos(w) + d * np.sin(w)); z = unit(-n + x * (n @ x))
        return np.mean(k, 0) + n * deep * self.b.tall / 1.7 + d * 0.012, np.stack([x, np.cross(z, x), z], 1)

    def bring(self, s, part, place, curl=0.82, thumb=None, deep=0.030, slant=20, wrist=None, **arm):
        """Close the hand round a thing and move the arm until the point `part` of that thing (in the turn that `hold` gives) is at `place`."""
        place = np.asarray(place, float); w = place if wrist is None else np.asarray(wrist, float); self.grip(s, curl, thumb=thumb)
        for _ in range(5): self.arm(s, w, **arm); at, R = self.hold(s, deep, slant); w = w + place - at - R @ np.asarray(part, float)
        return self

    def leg(self, s, ankle, knee=None, foot=None, sole=None):
        """Put an ankle at a place. `foot`: heel to toe, `sole`: the way the sole looks."""
        b = self.b; knee = knee if knee is not None else self.fwd; self._limb(s, [f'upperleg01.{s}', f'upperleg02.{s}'], [f'lowerleg01.{s}', f'lowerleg02.{s}'], f'foot.{s}', ankle, knee, v(-1, 0, 0))
        d0 = unit(b.head[f'toe2-1.{s}'] - b.head[f'foot.{s}']); d0 = unit(v(d0[0], d0[1], 0)); self._set(f'foot.{s}', frame(self.fwd if foot is None else foot, v(0, 0, -1) if sole is None else sole) @ frame(d0, v(0, 0, -1)).T); return self

    def look(self, to, share=0.6, tip=0.0):
        """Turn neck and head so that the face looks at a place."""
        h = self.spot('head') + v(0, 0, 0.08); R = self.R['neck01']; want = frame(unit(np.array(to, float) - h), v(0, 0, 1)) @ frame(v(1, 0, 0), v(0, 0, 1)).T @ turn((1, 0, 0), tip); rel = self.R[self.b.parent['neck01']].T @ want; w = _log(rel)
        for n, k in (('neck01', 0.15), ('neck02', 0.2), ('neck03', 0.2), ('head', 0.45)): self.local[n] = _exp(w * k)
        self._fk(); return self

    def eyes(self, to):
        for s in 'LR':
            e = self.spot(f'eye.{s}'); R = self.R[self.b.parent[f'eye.{s}']]; self.local[f'eye.{s}'] = R.T @ frame(unit(np.array(to, float) - e), self.R['head'] @ v(0, 0, 1)) @ frame(v(1, 0, 0), v(0, 0, 1)).T
        self._fk(); return self

    def points(self):
        """All points of the body in this pose."""
        b = self.b; A = np.stack([np.concatenate([self.R[n], self.T[n][:, None]], 1) for n in b.order]); M = np.einsum('vb,bij->vij', b.W, A); return np.einsum('vij,vj->vi', M[:, :, :3], b.p) + M[:, :, 3]


def _log(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1); a = np.arccos(c); w = np.array([R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1]]); return w / 2 if a < 1e-4 else w * a / (2 * np.sin(a))


def _exp(w):
    a = np.linalg.norm(w); return np.eye(3) if a < 1e-9 else turn(w, np.degrees(a))
