"""9. The shadow. An arm sweeps three bowls and the lantern off the table, and the lantern rolls away over the floor. Then the six seconds of ink.py: on the wall there is only his shadow."""
import os, sys
from functools import lru_cache
import numpy as np
from PIL import Image
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shadow'))
import folk, places, things
from body import Figure, turn, unit, v
from plate import Look
from shape import named, put
from solid import Eye, keys, smooth

SECONDS, BOARD, FIRST = 9, 6.36, 3.0
CUTS = ((0, 0.35),)


@lru_cache(None)
def set_up():
    """The table stands a little further right than in the realistic picture, so that none of its legs cuts the strip of moonlight under the door: in shot 11 that would be a foot."""
    import draw, ink, room
    house = draw.House(table=False, extra=[('timber', room.moved(m, at=(0.30, 0, 0))) for k, m in room.furniture().items() if k.split()[0] in ('table', 'apron', 'leg')]); return ink, house, ink.shoulder(house)


def picture(t, number, size):
    if t < FIRST - 1e-6: return None
    ink, house, him = set_up(); return np.asarray(Image.fromarray(ink.scene(house, t - FIRST, number, him)).resize(size, Image.LANCZOS))


# ---- The first three seconds ---------------------------------------------------------------------------------
Z, TOP, EDGE, G, FLOOR = (0, 0, 1), 0.762, 0.97, 9.81, 0.03
LIES = v(-0.08, -2.50, 0)                                  # it rolls to the hearth and lies there, at the left edge of the picture
ROW = [(1.88, -1.36, 0.150), (1.63, -1.46, 0.345), (1.40, -1.30, 0.530)]            # the bowls: x, y, and how far before the arm each is pushed along
LIGHT = (1.17, -1.42, 0.715)


def sweep(t): return float(keys(t, (0, 2.08), (0.40, 2.12), (0.98, 0.80), (1.25, 0.86))) if t < 0.40 or t > 0.98 else 2.12 - 1.32 * ((t - 0.40) / 0.58) ** 1.35


@lru_cache(None)
def leaves(x, gap):
    """When a thing goes over the edge of the table, and how fast."""
    T = np.arange(0.40, 0.99, 0.002); q = np.array([min(x, sweep(a) - gap) for a in T]); i = int(np.argmax(q < EDGE)) or len(T) - 1; return T[i], (q[i] - q[i - 5]) / (T[i] - T[i - 5])


def thrown(t, x, y, gap, side, up, low):
    """(where it is, seconds since it left the table, seconds since it struck the floor). `low`: how high its middle lies on the floor."""
    a, speed = leaves(x, gap)
    if t <= a: return v(min(x, sweep(t) - gap), y, TOP), 0.0, 0.0
    d = (up + np.sqrt(up * up + 2 * G * (TOP - FLOOR - low))) / G; u = min(t - a, d); after = max(t - a - d, 0); at = v(EDGE + speed * u, y + side * u, TOP + up * u - G * u * u / 2)
    slide = 0.45 * (1 - np.exp(-3.2 * after)) / 3.2 * 1.6; hop = max(0.0, 0.9 * after - G * after * after / 2) if after < 0.19 else 0.0; return at + v(speed * slide, side * slide, hop), t - a, after


def bowl(i, t):
    """One lands on its mouth, one on its foot, one runs a little on its rim and leans over."""
    x, y, gap = ROW[i]; at, u, after = thrown(t, x, y, gap, (-1.5, -0.2, -0.8)[i], (0.5, 0.9, 0.3)[i], 0.05); full = 0.75 if u <= 0 else 0.0; end = (180, 360, 118)[i]; fall = min(u, u - after) if after else u; d = max(u - after, 1e-3) if after else 0.45
    tip = end * 0.8 * fall / d if not after else end + (end * 0.8 - end) * np.exp(-7 * after) * np.cos(15 * after); R = turn(Z, (20, 130, 75)[i] + 260 * min(u, 1.2) * (0.6, 1, 0.4)[i]) @ turn((0, 1, 0), tip); f = named(f'bowl {i}', things.bowl(0.0)) + ([] if not full else [g for g in named(f'bowl {i}', things.bowl(full)) if 'stew' in g['name']])
    if u <= 0: return put(f, turn(Z, 40 * i), at)
    q = put(f, R); low = min(g['p'][:, 2].min() for g in q); return put(q, at=(at[0], at[1], max(at[2] + 0.04, FLOOR - low) if not after else FLOOR - low + (at[2] - FLOOR - 0.05 if at[2] > FLOOR + 0.05 else 0)))


@lru_cache(None)
def drops(): r = np.random.default_rng(6); return [(r.uniform(0, 1), r.uniform(-1.6, 0.2), r.uniform(0.3, 2.4), r.uniform(0.55, 1.2), r.uniform(0.006, 0.017)) for _ in range(34)]


def spilt(t):
    """What was in the bowls."""
    out = []
    for i, (k, side, up, fast, r) in enumerate(drops()):
        x, y, gap = ROW[i % 3]; a, speed = leaves(x, gap); a = a - 0.05 + 0.05 * k; u = t - a
        if u <= 0: continue
        d = (up + np.sqrt(up * up + 2 * G * (TOP - FLOOR))) / G; w = min(u, d); at = v(EDGE + speed * fast * w, y + side * w, TOP + 0.03 + up * w - G * w * w / 2); flat = u > d; f = things.ball('mud', (0, 0, 0), r, 5, name=f'drop {i}', shade=0.62); f['p'] = f['p'] * ((2.2, 1.7, 0.25) if flat else (1, 1, 1.35)); out += put([f], at=(at[0], at[1], FLOOR + 0.004 if flat else at[2]))
    return out


def lantern(t):
    """It is swept along, falls on its side and rolls over the floor to where it lies in the next picture. The forms and the place of the flame."""
    x, y, gap = LIGHT; at, u, after = thrown(t, x, y, gap, -0.45, 0.35, 0.10); f = things.lantern(t=t)
    if u <= 0: R, p = turn(Z, 45), at
    else:
        a, _ = leaves(x, gap); d = (0.35 + np.sqrt(0.35 ** 2 + 2 * G * (TOP - FLOOR - 0.10))) / G; down = thrown(a + d, x, y, gap, -0.45, 0.35, 0.10)[0]; go = LIES - down * (1, 1, 0); far = np.linalg.norm(go); way = go / far; end = FIRST - a - d
        s = far * (1 - np.exp(-0.9 * after)) / (1 - np.exp(-0.9 * end)); hop = 0.075 * abs(np.sin(np.pi * after / 0.27)) * (after < 0.27) + 0.022 * abs(np.sin(np.pi * (after - 0.27) / 0.16)) * (0.27 <= after < 0.43); lie = 90 * smooth(0, d * 0.95, u); axis = v(-way[1], way[0], 0)
        R = turn(axis, np.degrees(s / 0.099)) @ turn(way, -lie) @ turn(Z, 45); mid = (at if not after else down * (1, 1, 0) + way * s + v(0, 0, FLOOR + 0.10 + hop)) + v(0, 0, 0.12 * (1 - lie / 90)); p = mid - R @ v(0, 0, 0.12)
    return [{**g, 'casts': False} for g in put(named('lantern', f), R, p)], p + R @ things.LANTERN['flame']


def tom(t):
    """One sweep with the whole body. Then he holds on to the table and goes down on it."""
    x = sweep(t); k = smooth(0.40, 0.95, t); sink = smooth(1.15, 2.7, t); shake = 0.6 * np.sin(t * 27) * (1 - k) + 0.9 * np.sin(t * 21) * sink; f = Figure(folk.tom().b, (1.72, -0.66 + 0.05 * sink, 0), (0, -1), hips=0.90 - 0.16 * sink, lean=8 + 6 * sink)
    f.bend('spine', (0, 1, 0), 20 + 24 * sink + shake).bend('spine', (0, 0, 1), 24 * (1 - 2 * k) * (1 - 0.7 * sink)).bend('neck', (0, 1, 0), 24 + 14 * sink); back = smooth(1.10, 1.45, t); hold = v(1.44, -1.20, TOP + 0.050)
    w = v(x, -1.27 + 0.06 * np.sin(np.pi * k), TOP + 0.075); w = w + (hold - w) * back + v(0, 0, 0.10 * np.sin(np.pi * back)); f.arm('R', w, elbow=(-0.5, 0.6, 0.3), hand=unit(v(-0.15 - 0.35 * k * (1 - back), -1, -0.05)), palm=unit(v(-1, 0, -0.25) * (1 - back) + v(0, 0, -1) * back)).grip('R', 0.30 + 0.12 * sink, 0.5, thumb=(0.1, 0.3))
    return f.arm('L', v(2.02, -1.20, TOP + 0.050), elbow=(0.7, 0.5, 0.3), hand=(0.12, -1, -0.10), palm=(0, 0, -1)).grip('L', 0.24 + 0.20 * sink, 0.5, thumb=(0.1, 0.3))


@lru_cache(None)
def him(): return folk.Play(folk.tom(), tom, FIRST)


@lru_cache(None)
def room_():
    """The hearth lies half a metre further left than in the other pictures, or the lantern would roll over its stones."""
    f = places.home(leave=('wall front', 'crack front', 'frame front', 'hurdle rods', 'hurdle stakes', 'roof 1', 'roof -1', 'beam rafters', 'nail')); return [g for g in f if 'hearth' not in g['name']] + put([g for g in f if 'hearth' in g['name']], at=(-0.50, 0.12, 0))


def scene(t):
    lamp, flame = lantern(t); forms = room_() + him()(t) + lamp + [g for i in range(3) for g in bowl(i, t)] + spilt(t); eye = Eye((0.80, -4.25, 1.12), (0.80, -1.40, 0.56), 54)
    return dict(forms=forms, eye=eye, lamps=[dict(at=flame + v(0, 0, 0.02), power=1.25 * (1 + 0.05 * np.sin(t * 31) * np.sin(t * 12.3)) * (1 - 0.9 * smooth(2.55, 2.95, t)), size=0.03)], look=Look(white=0.62, black=0.20, fill=0.06, thick=(1.0, 3.8)))
