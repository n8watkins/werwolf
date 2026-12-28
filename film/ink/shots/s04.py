"""4. The lords are at the door: blades of hard light through its cracks, then it is pushed open. Osbert with the lantern, two riders black against the light, the carriage with the dragon."""
from functools import lru_cache
import cv2
import numpy as np
import beasts, folk, places, things
from body import Figure, turn, v
from plate import Look
from riders import Rider
from shape import grid, named, put
from solid import Eye, Lamp, keys, smooth, unit

SECONDS, BOARD = 6, 4.4
Z = (0, 0, 1)
WIDE, HIGH, MID = 1.60, 1.06, 1.55                       # the doorway is taken wider than it is, or no lord would fit into it
FIRE = v(2.52, 1.50, 0)                                   # how far the hearth is moved towards the door
GLOW = v(1.9, 7.6, 3.6)


@lru_cache(None)
def people(): return folk.osbert(), folk.gervase(), folk.friend()


def steward(t):
    """In his own space: he looks to +x. When the door is open he lifts the light and looks who is there."""
    up = smooth(3.0, 3.9, t); f = Figure(people()[0].b, (0, 0, 0), (1, 0), hips=0.90, lean=4); f.bend('spine', (0, 1, 0), 10); f.leg('L', (0.10, 0.12, 0.09), foot=(1, 0.3, 0)); f.leg('R', (-0.12, -0.12, 0.10), foot=(1, -0.35, 0))
    f.bring('R', (0, 0, 0), (0.44, -0.20, 1.14 + 0.13 * up + 0.004 * np.sin(2.4 * t)), thumb=(0.6, 0.4), elbow=(0, -0.8, -0.6), hand=(1, 0.1, 0.1), palm=(0, 0, -1)); f.arm('L', (0.10, 0.36, 0.86), elbow=(-0.6, 0.6, -0.2), hand=(0.3, -0.1, -1), palm=(-0.3, -1, 0)).grip('L', 0.4)
    return f.look((3, -0.3 + 1.1 * keys(t, (4.1, 0), (4.7, 1), (5.3, 0.2)), 0.8 + 0.2 * up), 0.8)


def hawking(f, t):
    """The friend's fist with the bird is up beside his head. He says something to Gervase and laughs."""
    talk, laugh = keys(t, (3.0, 0), (3.5, 1), (5.2, 1), (5.8, 0.5)), smooth(4.65, 4.8, t) * (1 - smooth(5.3, 5.6, t)); f.bend('spine', (0, 1, 0), -3 * laugh + 1.6 * laugh * np.sin(t * 24));     s = f.spot('upperarm01.L'); f.arm('L', s + v(0.22, 0.26, -0.10), elbow=(-0.1, 0.5, -1), hand=(0.75, 0.10, 0.6), palm=(-0.3, -0.9, 0.2)).grip('L', 0.80); return f.look(v(3, 0.3, 1.5) + v(-2.0, 2.0, 0.2) * talk, 0.7)


def idle(f, t): k = keys(t, (3.6, 0), (4.3, 1)); f.bend('spine', (1, 0, 0), 6 - 5 * k); return f.look(v(0.8, -3, 2.0) + v(1.4, 1.0, -0.3) * k, 0.8)


@lru_cache(None)
def cast(): a, b, c = people(); return folk.Play(a, steward, SECONDS), Rider(b, (0, 0, 0), 0, SECONDS, name='gervase horse', pose=idle, head=-0.45, look=-0.3, shade=0.32), Rider(c, (0, 0, 0), 0, SECONDS, name='friend horse', hawk=True, pose=hawking, head=lambda t: 0.8 + 0.30 * keys(t, (3.2, 0), (3.5, 1), (3.8, -0.4), (4.2, 0.5), (4.8, 0)), look=lambda t: -0.1 + 0.22 * keys(t, (4.4, 0), (4.8, 1), (5.6, 1), (6.2, 0)), shade=0.32)


@lru_cache(None)
def house():
    """The room with a wider doorway in it, and the fire near the eye."""
    out = []
    for f in places.home(leave=('front', 'left', 'door', 'jambs', 'table', 'hurdle')):
        if f['name'].endswith(' back'): c = f['p'][f['t']].mean(1); f = {**f, 't': f['t'][(np.abs(c[:, 0] - MID) > 0.50 * WIDE) | (c[:, 2] > 1.86 * HIGH)]}
        if f['name'].startswith('wall'): f = {**f, 'shade': f['shade'] * 0.2}                # black with smoke, so that the door alone is bright
        out += put([f], at=FIRE) if f['name'].startswith('hearth') else [f]
    yard = [{**f, 'shade': f['shade'] * 2.4} if f['name'] == 'yard mud' else f for f in named('yard', places.yard(leave=('house', 'door')))]                # the light lies on the wet ground, so that the legs stand dark in it
    return out + put(yard, turn(Z, 180)) + put(named('pot', things.pot()), turn(Z, 30), places.SPOTS['home']['pot'] + FIRE)


@lru_cache(None)
def mist():
    """The wet air behind them, in which the light of their lantern stands. Its strokes are the rain. (Rays from behind a head would look like a halo.)"""
    x, z = np.meshgrid(np.arange(-7, 11, 0.16), np.arange(-0.4, 8, 0.16), indexing='ij'); P = np.stack([x, 7.6 + 0 * x, z], -1); return grid('cloth', P, np.stack([-0.30 + 0.06 * np.sin(1.7 * x + 0.8 * z), 0 * x, -1 + 0 * x], -1), name='mist', casts=False, edge=False, long=130)


def smoke(flame, much, steps=30):
    """The smoke of the fire shows the light that comes through the cracks: along every look, how much of it is lit."""
    def fog(view):
        lamp = Lamp(view.scene, flame, size=0.01); way = view.pos[::2, ::2] - view.eye.at; far = np.linalg.norm(way, axis=-1, keepdims=True); way = way / far; far = np.minimum(far, 2.6) / steps; lit = 0
        for i in range(steps): p = view.eye.at + way * far * (i + 0.5); L, past = lamp.on(p, unit(flame - p), soft=1); lit = lit + L * past * far[..., 0] * (p[..., 1] < -0.03)
        return 1 - np.exp(-much * cv2.resize(np.asarray(lit, np.float32), view.z.shape[::-1]))
    return fog


def scene(t):
    man, one, two = cast(); eye = Eye((1.45, -1.85, 0.46), (1.58, 0, 0.61), 82)
    at = v(2.10, 0.75, 0) + v(0.5, 0.7, 0) * (1 - smooth(1.7, 2.7, t)); R = turn(Z, -98); ring, _ = steward(t).hold('R'); lamp = at + R @ ring - things.LANTERN['ring']; flame = lamp + things.LANTERN['flame']; low = lambda x, y: v(x, y, -0.05); hole = lambda forms: [{**f, 'shade': 0.0, 'edge': False} if 'horse' not in f['name'] or 'spur' in f['name'] else f for f in forms]
    door = [{**f, 'p': f['p'] * (WIDE, 1, HIGH) + (MID, 0, 0)} for f in named('way', things.door(open=98 * smooth(2.4, 3.2, t)))]; wagon = put(named('wagon', things.carriage()), turn(Z, 28), low(0.38, 3.08)); bird, _ = two.sit(t).hold('L'); hawk = put(beasts.hawk(look=0.4 + keys(t, (3.55, 0), (3.72, -0.9), (4.75, -0.9), (4.92, 0.3))), turn(Z, -72), bird + (0, 0, 0.035))
    fire = [{**f, **(dict(kind='straw', shade=1.0, line=0.8, long=22) if f['kind'] == 'flame' else {}), 'casts': False} for f in put(named('fire', things.hearth_fire(high=0.16, t=t)), at=places.SPOTS['home']['hearth'] + FIRE)]
    forms = house() + [mist()] + door + wagon + fire + put(man(t), R, at) + put(named('lantern', things.lantern(t=t)), at=lamp) + put(hole(one.forms(t)), turn(Z, -98), low(2.88, 2.0)) + put(hole(two.forms(t) + hawk), turn(Z, -102), low(1.52, 2.1))
    near, shut, thin = smooth(0, 0.7, t), 1 - smooth(2.4, 3.0, t), 1 - smooth(1.55, 2.10, t); lamps = [dict(at=flame, power=1.0 + 3.0 * near * shut, size=0.02, open=((0, -0.62, -0.78), 60 + 90 * shut, 88 + 90 * shut)), dict(at=flame, power=0.09)]
    lamps += [dict(at=(1.15, 2.0, 2.6), power=2.8, size=0.04), dict(at=(2.1, 3.7, 3.3), power=9, size=0.05), dict(at=GLOW - (0, 1.6, 0), power=9, open=((0, 1, 0), 75, 88), rim=0)]                # on the dragon and the ground, from behind the riders, on the air
    return dict(forms=places.wet(forms, eye, [dict(at=GLOW)]), eye=eye, lamps=lamps + [dict(at=places.SPOTS['home']['hearth'] + FIRE + (-0.10, -0.30, 0.22), power=0.10, size=0.1, rim=0)], look=Look(even=0.8, fog=smoke(flame, 16 * near * thin) if thin > 0 else None))
