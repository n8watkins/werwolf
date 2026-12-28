"""What each shot needs to be real, where that differs from the ink film.

`STAGE[n]`  how the stage is set: see Stage in stage.py
`ready(n, q, t)`  the scene as the light finds it: forms that were only made for the pen are gone, every lamp has its colour, and `air` says what the smoke or the wet air holds
"""
import copy
import numpy as np
import places
from shape import grid
from solid import smooth, unit

CANDLE, HARD, EMBER, MOON, PALE = (1.0, 0.47, 0.165), (1.0, 0.62, 0.30), (1.0, 0.33, 0.075), (0.50, 0.68, 1.0), (0.80, 0.82, 0.86)
FOR_THE_PEN = ('mist', 'glint')
BREAKS = {11: (209,)}                # pictures that have nothing to do with the one before, besides the cuts of the ink film: here the door comes in and all is black
SHADOW = 3.0                # the second of shot 9 from which on the wall and his shadow are all there is
STAGE = {
    1: dict(fire=95.0, stop=4.0, fill=[((-0.9, -0.5, 1.6), (0.15, 0.3, 0.75), 1.0, 0.50, CANDLE)]),
    2: dict(fire=95.0, stop=4.0, night=0.0003),
    3: dict(fire=95.0, stop=5.6, night=0.010),
    4: dict(fire=95.0, stop=5.6, night=0.0004),
    5: dict(fire=95.0, stop=2.8, night=0.0004),
    6: dict(fire=95.0, stop=5.6, night=0.0012),
    7: dict(fire=95.0, stop=4.0),
    8: dict(fire=95.0, stop=8.0, night=0.004),
    9: dict(fire=95.0, stop=4.0),
    10: dict(fire=95.0, stop=5.6, night=0.02),
    11: dict(fire=95.0, stop=5.6, night=0.004),
    12: dict(fire=95.0, stop=5.6, night=0.006),
    14: dict(fire=95.0, stop=11.0, night=0.10),
}


def door(q, t):
    """4. The steward's flame is the hard light; behind the riders a second one, hidden by the carriage, stands in the wet air. That air throws no shafts: rays behind a head would look like a halo."""
    main, weak = q['lamps'][:2]; flame = main['at']; back = np.array((1.75, 5.2, 2.0)); fire = places.SPOTS['home']['hearth'] + np.array((2.52, 1.50, 0.16)); shut = 1 - smooth(1.8, 2.8, t); much = main['power']
    lamps = [{**main, 'power': much * 2.7 * shut, 'colour': HARD, 'open': None}, {**main, 'power': much * 0.55 * (1 - shut), 'colour': HARD, 'open': ((0, -0.80, -0.60), 50, 76)}, {**weak, 'power': 0.06, 'colour': HARD}, dict(at=(1.15, 2.0, 2.6), power=0.55, colour=HARD, real=0.06, open=((-0.62, 0.62, -1.35), 10, 24)), dict(at=back, power=4.0, colour=HARD, real=0.10), dict(at=fire, power=0.045, colour=EMBER, real=0.05)]
    air = [dict(at=flame, power=much * (0.55 + 2.2 * shut), colour=HARD, much=0.03 + 0.36 * shut, reach=3.0, where=lambda p: p[..., 1] < -0.02), dict(at=back, power=4.0, colour=HARD, much=0.055, reach=9.0, shafts=False, where=lambda p: 0.08 * (p[..., 1] > 0.05) + 0.92 * smooth(2.0, 3.2, p[..., 1]))]
    x, y = np.meshgrid(np.linspace(-0.5, 4.0, 40), np.linspace(-0.35, 0.6, 12), indexing='ij'); return lamps, air, [grid('mud', np.stack([x, y, 0 * x - 0.075], -1), np.stack([1 + 0 * x, 0 * x, 0 * x], -1), name='mud under the sill')]


def owed(q, t):
    """5. The lantern is open on one side: a cone that goes over what they have. The rest of the room lives from what comes back off the wall."""
    main, weak, near, *side = q['lamps']; flame = main['at']; way, a, b = main['open']
    lamps = [{**main, 'power': 2.4, 'colour': HARD, 'open': (way, a - 2, b + 3)}, {**weak, 'power': 0.05, 'colour': HARD}, *({**l, 'power': 0.35 * l['power'], 'colour': HARD} for l in side)]
    return lamps, [dict(at=flame, power=2.4, colour=HARD, much=0.022, reach=5.0, where=lambda p: 1 - smooth(np.cos(np.radians(a)), np.cos(np.radians(b)), unit(p - flame) @ unit(np.asarray(way, float))))]


def taken(q, t):
    """6. Osbert's lantern lights the way to the carriage; the night behind is wet and holds a little of it."""
    flame = q['lamps'][0]['at']; near, lords = ('osbert',), ('gervase',)
    return [dict(at=flame, power=2.8, colour=HARD, real=0.012, spare=near + lords), dict(at=flame, power=0.16, colour=HARD, real=0.012, only=near), dict(at=flame, power=1.7, colour=PALE, real=0.012, only=lords)], [dict(at=flame, power=2.6, colour=HARD, much=0.018, reach=7.0)]


def swept(q, t):
    """9, until the wall is all one sees: one flame that is thrown about and nearly goes out."""
    main = q['lamps'][0]; return [{**main, 'power': 0.75 * main['power'], 'colour': CANDLE, 'real': 0.010}], [dict(at=main['at'], power=0.75 * main['power'], colour=CANDLE, much=0.016, reach=5.0)]


def marked(q, t):
    """7. First the lantern throws two shadows on the wall of the house. Then it stands by the lord, on whom no light is warm, and by Tom, on whom it is."""
    main = q['lamps'][0]; lords = ('gervase',); warm = {**main, 'colour': HARD, 'real': 0.012}
    if main['power'] > 5: return [{**warm, 'power': 13, 'real': 0.035}], []
    return [{**warm, 'power': 0.55 * main['power'], 'spare': lords}, {**warm, 'colour': PALE, 'power': 0.30 * main['power'], 'only': lords}], []


def home(q, t):
    """2. The small fire is all the light there is. A second one stands for what comes back from the wall behind us, on the sticks and on his hand."""
    fire, near = q['lamps']; return [{**fire, 'colour': (1.0, 0.39, 0.115), 'real': 0.07}, {**near, 'colour': CANDLE, 'real': 0.10}], [dict(at=np.asarray(fire['at']) - (0, 0, 0.50), power=fire['power'], colour=EMBER, much=0.030, reach=4.0, core=0.30)]


def behind(forms, name, at, wide, bright, least=0.0):
    """The sky of a place under a new name, lit from behind: brightest at `at`, half as bright `wide` metres from there."""
    f = next(f for f in forms if f['name'] == 'sky'); d = np.linalg.norm((f['p'] - np.asarray(at, float)) * (1, 0, 1.7), axis=1); return {**f, 'name': name, 'kind': 'sky', 'shade': bright * (least + (1 - least) / (1 + (d / wide) ** 2)), 'casts': False}


def dusk(q, t):
    """3. Outside the last light of the day, inside the fire on her hands and the bowls."""
    near = q['lamps'][2]; return [dict(to=(-0.20, -1, -0.16), power=0.10, colour=(0.95, 0.74, 0.58), real=0.6), {**near, 'power': 1.3 * near['power'], 'colour': CANDLE, 'real': 0.05}], [], [behind(q['forms'], 'dusk sky', (6, 78, 3), 16, 0.9, 0.10)]


def smaller(q, k=0.1):
    """Shots 8 and 14 stand before the pen ten times as large. Here they have their own size again."""
    e = copy.copy(q['eye']); e.at = np.asarray(e.at) * k; put_ = lambda f: {**f, 'p': f['p'] * k, **({'hairs': np.asarray(f['hairs']) * k} if len(f.get('hairs', ())) else {})}
    return {**q, 'eye': e, 'forms': [put_(f) for f in q['forms']], 'lamps': [{**l, 'at': np.asarray(l['at']) * k, 'power': l['power'] * k * k} if 'at' in l else l for l in q['lamps']]}


def away(q, t):
    """8. The light goes away down the lane, in the wet air behind the riders and along the water; what stays is the moon on his hand and the horse."""
    q['forms'] = named(q['forms'], 'tom skin', 'tom cold skin'); flame, glow, moon = q['lamps']; near, k = ('wagon', 'gervase', 'friend', 'lantern', 'fence'), flame['power'] / 7.4
    return [{**flame, 'power': 2.0 * k, 'colour': HARD, 'real': 0.05, 'open': None, 'spare': near}, {**flame, 'power': 0.10 * k, 'colour': HARD, 'real': 0.02, 'open': None, 'only': ('wagon', 'lantern')}, dict(to=moon['to'], power=1.6 + 5.0 * moon['power'], colour=MOON, real=0.02)], [dict(at=np.asarray(glow['at']) + (0, 2.0, 0.4), power=42 * k, colour=HARD, much=0.0014, reach=12.0, shafts=False, core=1.6)]


def shut(q, t):
    """10. Only the moon. So low a moon would draw the shadow of his bowed head out into a muzzle. It falls through him, and what throws the shadow on the wall is his flat outline, close before it, which nobody sees."""
    moon = q['lamps'][0]; x, y, z = moon['to']; D = 0.34; forms = []
    for f in q['forms']:
        if f['name'].startswith('shadow '): f = {**f, 'name': 'outline ' + f['name'][7:], 'p': f['p'] * (1, 0.1, 1) + (-D * x / y, -D, -D * z / y), 'seen': False, 'casts': True, 'hairs': ()}
        elif f['name'].startswith('tom '): f = {**f, 'casts': True, 'name': f['name'].replace('tom ', 'tom night ') if f['kind'] == 'hair' else f['name']}
        forms.append(f)
    q['forms'] = forms; one = dict(to=moon['to'], power=7.5, colour=MOON, real=0.012); return [{**one, 'only': ('tom',), 'through': ('outline',)}, {**one, 'spare': ('tom',), 'through': ('tom',)}], []


def under(q, t):
    """11. The moon comes under the door and through its cracks, and lies on the bowl and the knife."""
    q['forms'] = [{**f, 'name': 'black ' + f['name']} if f['name'].startswith('wall') else f for f in q['forms']]; moon, *two = q['lamps']
    return [dict(to=moon['to'], power=5.0, colour=MOON, real=0.012), *({**l, 'power': 0.10 * l['power'], 'colour': MOON, 'real': 0.02} for l in two)], []


def named(forms, old, new): return [{**f, 'name': new} if f['name'] == old else f for f in forms]


def walls_of_stone(forms): return [{**f, 'name': 'ashlar ' + f['name']} if f['kind'] == 'stone' and not f['name'].startswith('cobbles') else f for f in forms]


def over(q, t):
    """12. The wall and the beast against the torn sky; then the lane, which has no light but its three lanterns."""
    q['forms'] = walls_of_stone(q['forms'])
    if t < 2: return [dict(to=(-0.60, 0.74, -0.30), power=0.30, colour=MOON, real=0.02), dict(to=(-0.25, -0.60, -0.70), power=0.6, colour=MOON, real=0.02), dict(to=(0.62, 0.55, -0.42), power=1.5, colour=MOON, real=0.02)], [], [behind(q['forms'], 'moon sky', (20, 60, 27), 14, 0.75, 0.05)]
    lit_ = [l for l in q['lamps'] if l.get('power', 0) < 100]; return [{**l, 'power': 0.35 * l['power'], 'colour': HARD, 'real': 0.02} for l in lit_], [dict(at=l['at'], power=0.35 * l['power'], colour=HARD, much=0.010, reach=6.0, shafts=False, core=0.12) for l in lit_], [behind(q['forms'], 'moon sky', (3, 90, 30), 14, 0.05, 0.1)]


def morning(q, t):
    """14. A grey sky and nothing else. The first picture without a lamp and without a moon, and the first in its own colours."""
    q['lids'], q['forms'] = lids(t), named(walls_of_stone(q['forms']), 'tom skin', 'tom cold skin'); return [dict(to=l['to'], power=3.4 * l['power'], colour=(0.94, 0.97, 1.0), real=0.9) for l in q['lamps']], [], [behind(q['forms'], 'grey sky', (0, 14, 6), 30, 0.9, 0.6)]


def lids(t):
    """How far his eye is open: once half, closed again, then open."""
    return 0.42 * smooth(0.10, 0.45, t) * smooth(0.85, 0.60, t) + smooth(0.95, 2.3, t)


READY = {8: away, 10: shut, 11: under, 12: over, 14: morning, 2: home, 3: dusk, 4: door, 5: owed, 6: taken, 7: marked, 9: swept}


def ready(n, q, t):
    if n in (8, 14): q = smaller(q)
    q = dict(q); lamps, air, *more = READY[n](q, t) if n in READY else (q['lamps'], [])
    forms = [{**f, 'kind': 'flame'} if f.get('name', '').startswith('fire tongue') else f for f in q['forms'] if not any(w in f.get('name', '').split() for w in FOR_THE_PEN)]
    new = sum(more, []); return {**q, 'forms': [f for f in forms if f['name'] != 'sky' or not any(g['kind'] == 'sky' for g in new)] + new, 'lamps': [l for l in lamps if l.get('power', 1) > 1e-4], 'air': air}
