"""11. Night, no lamp. The moon shines in under the door. Two feet, a knee, two hands, something broad, then nothing. Agnes takes the bread knife."""
from functools import lru_cache
import numpy as np
import folk, things
from body import Figure, turn, v
from plate import Look
from shape import form, ground, named, put
from solid import Eye, smooth

SECONDS, BOARD = 9, 3.8
X, Y, Z = np.eye(3)
GAP, KNIFE, BLADE = 0.050, v(0.165, -0.70, 0.014), 180                                # how much higher than a good one the old door hangs; where the knife lies, and which way it points


@lru_cache(None)
def people(): return folk.tom(), folk.agnes()


def skin(f, names, size, at):
    """The skin of some bones alone, made larger round one point."""
    b = f.b; k = b.W[:, [i for i, n in enumerate(b.order) if n.startswith(names)]].sum(1) > 0.5; t = folk.tris(b); return at + (f.points() - at) * size, t[k[t].all(1)]


def outside(t):
    """What stands before the door and goes down on the ground. Only its darkness is seen."""
    if t > 6: return []
    p = people()[0]; one, both, down = smooth(1.6, 2.05, t), smooth(2.0, 2.7, t), smooth(2.6, 3.0, t); gone = smooth(5.4, 5.8, t) * 0.4; out = []
    f = Figure(p.b, (0, 0.62 - 0.05 * both, gone), (0, -1), hips=0.92 - 0.45 * one, lean=52 * down); f.bend('spine', (0, 1, 0), 45 * down)
    f.leg('R', v(-0.12, 0.40, 0.09 + gone) + v(0.13, 0.62, 0) * one, knee=v(0.1 * one, -1, -0.6 * one), foot=v(0, -1 + 0.7 * one, -one), sole=v(0, one, -1 + 0.8 * one))
    f.leg('L', v(0.12, 0.34, 0.09 + gone) + v(0.10, 0.5, 0.4) * both, knee=(0.1, -1, 0), foot=(0.15, -1, 0))
    for w in p.sits:
        if w.f['name'].startswith(('shoe', 'hose')): out.append(w.at(f))
    k = f.spot('lowerleg01.R'); foot = min(g['p'][:, 2].min() for g in out)
    for g in out:                                                                     # the feet stand on the ground; then the right knee does, and it is bigger than a man's
        if g['name'].endswith('R'): g['p'] = k + (g['p'] - k) * (1 + 0.5 * one)
    low = min(g['p'][g['p'][:, 1] < k[1] + 0.08, 2].min(initial=9) for g in out if g['name'].endswith('R'))
    for g in out: g['p'] = g['p'] - v(0, 0, (low if g['name'].endswith('R') else foot) * one + foot * (1 - one) - gone)
    if t > 2.55:
        for s, k in (('L', 1), ('R', -1)):
            at = v(0.235 * k, 0.22, 0.12); f.arm(s, at, hand=(0.2 * k, -0.94, -0.35), palm=(0, 0.35, -0.94)).grip(s, (0.1, 0, 0.05), 2.1, thumb=(0, 0.1)); q, i = skin(f, (f'wrist.{s}', 'metacarpal', 'finger'), 1.5, at)
            i = i[q[i].mean(1)[:, 0] * k > 0.02]; out.append(form('skin', q + v(0, 1.2 * gone, 0.2 * (1 - down) + gone - q[np.unique(i), 2].min()), i, Y, name=f'hand {s}'))
    low = 0.13 - 0.15 * smooth(3.95, 4.3, t) + 0.15 * smooth(5.3, 5.8, t)
    if low < 0.12: out.append(pelt(low))
    return [{**f, 'shade': 0.02, 'edge': False} for f in out]


def pelt(low, tall=0.5):
    """Something broad, rough at its lower edge."""
    r = np.random.default_rng(5); x = np.arange(-0.6, 0.6, 0.006); z = low + 0.02 * np.abs(x) / 0.4 + 0.006 * np.sin(x * 23) + r.uniform(0, 0.022, len(x)) * (np.arange(len(x)) % 2); n = len(x); i = np.arange(n - 1)
    return form('dark', np.concatenate([np.stack([x, 0 * x + 0.30, z], 1), np.stack([x, 0 * x + 0.30, 0 * x + low + tall], 1)]), np.stack([i, i + 1, i + n + 1, i + n], 1), Z, name='something broad')


def hers(t):
    """She kneels beside us in the dark; her right hand comes to the knife, lies on it, and takes it up."""
    near = smooth(2.7, 3.6, t); f = Figure(people()[1].b, (0.66, -0.92, 0), (-0.9, 0.4), hips=0.34, lean=46); f.bend('spine', (0, 1, 0), 40)
    for s, k in (('L', 0.07), ('R', -0.07)): f.leg(s, (1.12 - 0.6 * k, -1.06 - 1.3 * k, 0.06), knee=(-0.7, 0.7, -0.5), foot=(0.3, -0.3, -1), sole=(0.7, -0.7, 0.2))
    f.bring('R', (0, 0, 0), handle(t) + v(0.12, -0.02, 0.06) * (1 - near), curl=0.45 + 0.35 * near, thumb=(0.7, 0.3), slant=12, hand=(-0.45, 0.9, -0.10), palm=(0, -0.1, -1), elbow=(0.6, 0.1, 0.6))
    f.arm('L', (0.62, -1.25, 0.05), elbow=(0.2, -0.8, 0.3), hand=(-0.3, -0.9, 0), palm=(0, 0, -1)); return f


def handle(t):
    """She lifts it until the blade stands black before the strip of light, and holds it there. Not higher: before the bright cracks of the door it would draw crosses."""
    up = smooth(6.5, 7.2, t); return KNIFE + v(0.032, -0.010, -0.004) + v(0.05, -0.03, 0.074) * up + v(0.0012 * np.sin(17 * t), 0, 0.0016 * np.sin(23 * t)) * up


@lru_cache(None)
def play(): return folk.Play(people()[1], hers, SECONDS)


def scene(t):
    eye = Eye((0.05, -1.25, 0.15), (0.05, 0, 0.115), 50); swing = smooth(8.4, 8.75, t); leaf = [f for f in things.door(open=70 * swing) if f['name'] != 'sill']; holes = ((-3, -0.42, -0.1), (0.42, 3, -0.1), (-0.42, 0.42, 1.76))
    walls = [form('dark', [(a, 0.02, c), (b, 0.02, c), (b, 0.02, 2.4), (a, 0.02, 2.4)], [(0, 1, 2, 3)], X, shade=0.02, name=f'wall {a}') for a, b, c in holes]
    bowl = put(things.bowl(), turn(Z, 40) @ turn(X, 180)); bowl = put(bowl, at=(-0.20, -0.55, -min(f['p'][:, 2].min() for f in bowl)))
    knife = put([{**f, 'shade': 0.95} for f in named('knife', things.bread_knife())], turn(Z, BLADE) @ turn(X, 86 - 62 * smooth(6.5, 7.2, t)), handle(t) - handle(0) + KNIFE)
    forms = [*put(named('door', leaf), at=(0, 0, GAP)), *walls, ground('mud', -1.2, 1.2, -0.40, 0.03, 0.012, 0.004, 0.35, 3, shade=0.35, name='floor'), ground('mud', -1.2, 1.2, -1.5, -0.40, 0.012, 0.004, 0.35, 3, shade=0.012, name='dark floor'), ground('mud', -2.4, 2.4, 0.0, 6, 0.04, 0.008, 0.6, 4, shade=1.6, name='yard'), *({**f, 'line': 0.9} for f in named('bowl', bowl)), *knife, *outside(t), *play()(t)]
    if t >= 8.7: forms = [form('dark', [(-3, -1, -3), (3, -1, -3), (3, -1, 3), (-3, -1, 3)], [(0, 1, 2, 3)], X, shade=0, name='black')]
    moon = dict(to=(0.12, -1, -0.24), power=3.6, middle=(0, 0, 0.3), wide=4); edge = dict(at=(0.10, -0.10, 0.30), power=0.7, size=0.01, open=((0.01, -0.6, -0.27), 12, 19)); crack = dict(at=(-0.03, -0.10, 0.34), power=0.35, size=0.01, open=((-0.17, -0.45, -0.27), 8, 14))
    return dict(forms=forms, eye=eye, lamps=[moon, edge, crack], look=Look(gain=1.2, white=0.60, fill=0, thick=(1.0, 4.0)))
