"""What each shot needs to be real, where that differs from the ink film.

`STAGE[n]`  how the stage is set: see Stage in stage.py
`ready(n, q, t)`  the scene as the light finds it: forms that were only made for the pen are gone, every lamp has its colour, and `air` says what the smoke or the wet air holds
"""
import numpy as np
import places
from shape import grid
from solid import smooth, unit

CANDLE, HARD, EMBER, MOON, PALE = (1.0, 0.47, 0.165), (1.0, 0.62, 0.30), (1.0, 0.33, 0.075), (0.50, 0.68, 1.0), (0.80, 0.82, 0.86)
FOR_THE_PEN = ('mist', 'glint')
STAGE = {
    1: dict(fire=95.0, stop=4.0, fill=[((-0.9, -0.5, 1.6), (0.15, 0.3, 0.75), 1.0, 0.50, CANDLE)]),
    4: dict(fire=95.0, stop=5.6, night=0.0004),
    5: dict(fire=95.0, stop=2.8, night=0.0004),
    6: dict(fire=95.0, stop=5.6, night=0.0012),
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


READY = {4: door, 5: owed, 6: taken}


def ready(n, q, t):
    forms = [{**f, 'kind': 'flame'} if f.get('name', '').startswith('fire tongue') else f for f in q['forms'] if not any(w in f.get('name', '').split() for w in FOR_THE_PEN)]
    lamps, air, *more = READY[n](q, t) if n in READY else (q['lamps'], []); return {**q, 'forms': forms + sum(more, []), 'lamps': [l for l in lamps if l.get('power', 1) > 1e-4], 'air': air}
