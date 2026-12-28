"""4. The lords are at the door. First there is only the small fire; hard light comes through the cracks and the fire goes dull. The door is pushed open: Osbert with the lantern, behind him
two riders, black against the last light of the day, one with a hooded hawk on his fist, and the carriage with the dragon."""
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
WIDE, HIGH, MID = 1.90, 1.06, 1.55                       # the doorway is taken wider than it is, or no lord would fit into it
FIRE = v(2.72, 1.92, 0)                                   # how far the hearth is moved towards the door
STEWARD, GERVASE, FRIEND, WAGON = (v(2.62, 1.25, -0.05), -108), (v(2.28, 2.60, -0.05), -108), (v(1.06, 2.40, -0.05), -66), (v(-1.10, 4.75, -0.05), 4)
SHUT = 2.4, 3.2                                          # from when to when the door swings


@lru_cache(None)
def people(): return folk.osbert(), folk.gervase(), folk.friend()


def steward(t):
    """In his own space: he looks to +x. When the door is open he lifts the light and looks who is there."""
    up = smooth(3.0, 3.9, t); f = Figure(people()[0].b, (0, 0, 0), (1, 0), hips=0.90, lean=4); f.bend('spine', (0, 1, 0), 8); f.leg('L', (0.10, 0.12, 0.09), foot=(1, 0.3, 0)); f.leg('R', (-0.12, -0.12, 0.10), foot=(1, -0.35, 0))
    f.bring('R', (0, 0, 0), (0.42, -0.33, 1.20 + 0.13 * up + 0.004 * np.sin(2.4 * t)), thumb=(0.6, 0.4), elbow=(0, -0.8, -0.6), hand=(1, 0.1, 0.1), palm=(0, 0, -1)); f.arm('L', (0.08, 0.34, 0.86), elbow=(-0.6, 0.6, -0.2), hand=(0.3, -0.1, -1), palm=(-0.3, -1, 0)).grip('L', 0.4)
    return f.look((3, -0.3 + 1.1 * keys(t, (4.1, 0), (4.7, 1), (5.3, 0.2)), 0.8 + 0.2 * up), 0.8)


def hawking(f, t):
    """The friend holds the bird out to the side, so that shoulder, elbow and fist stand free. He says something to Gervase and laughs."""
    talk, laugh = keys(t, (3.0, 0), (3.5, 1), (5.2, 1), (5.8, 0.5)), smooth(4.65, 4.8, t) * (1 - smooth(5.3, 5.6, t)); f.bend('spine', (0, 1, 0), -3 * laugh + 1.6 * laugh * np.sin(t * 24)); s = f.spot('upperarm01.L')
    f.arm('L', s + v(0.20, 0.36, -0.10), elbow=(-0.1, 0.5, -1), hand=(0.75, 0.35, 0.3), palm=(-0.3, -0.9, 0.2)).grip('L', 0.80); return f.look(v(3, 0.3, 1.5) + v(-2.0, 2.0, 0.2) * talk, 0.7)


def idle(f, t): k = keys(t, (3.6, 0), (4.3, 1)); f.bend('spine', (1, 0, 0), 6 - 5 * k); return f.look(v(0.8, -3, 2.0) + v(1.4, 1.0, -0.3) * k, 0.8)


@lru_cache(None)
def cast(): a, b, c = people(); return folk.Play(a, steward, SECONDS), Rider(b, (0, 0, 0), 0, SECONDS, name='gervase horse', pose=idle, head=-0.45, look=-0.3, shade=0.32), Rider(c, (0, 0, 0), 0, SECONDS, name='friend horse', hawk=True, pose=hawking, head=lambda t: 0.8 + 0.30 * keys(t, (3.2, 0), (3.5, 1), (3.8, -0.4), (4.2, 0.5), (4.8, 0)), look=lambda t: -0.1 + 0.22 * keys(t, (4.4, 0), (4.8, 1), (5.6, 1), (6.2, 0)), shade=0.32)


@lru_cache(None)
def house():
    """The room with a wider doorway in it, and the hearth near the eye."""
    out = []
    for f in places.home(leave=('front', 'left', 'door', 'jambs', 'table', 'hurdle')):
        if f['name'].endswith(' back'): c = f['p'][f['t']].mean(1); f = {**f, 't': f['t'][(np.abs(c[:, 0] - MID) > 0.50 * WIDE) | (c[:, 2] > 1.86 * HIGH)]}
        if f['name'].startswith('wall'): f = {**f, 'shade': f['shade'] * 0.2}                # black with smoke, so that the door alone is bright
        out += put([f], at=FIRE) if f['name'].startswith('hearth') else [f]
    yard = [{**f, 'shade': f['shade'] * 2.4} if f['name'] == 'yard mud' else f for f in named('yard', places.yard(leave=('house', 'door', 'trough')))]                # the light lies on the wet ground, so that the legs stand dark in it
    return out + put(yard, turn(Z, 180)) + put(named('pot', things.pot()), turn(Z, 30), places.SPOTS['home']['pot'] + FIRE)


def dusk(mid, along, wide, high, bright, name='mist', gap=3.5):
    """The wet air at the far end of a yard, with what is left of the day in it: a sheet `wide` metres along `along`, and the lamp that lights it alone. `bright`(metres along, height): how light each place is, 0 to 1. Its strokes are the rain."""
    a, z = np.meshgrid(np.arange(-wide / 2, wide / 2, 0.16), np.arange(-0.4, high, 0.16), indexing='ij'); along = unit(v(*along, 0)); back = v(-along[1], along[0], 0); lamp = np.asarray(mid, float) - back * gap + v(0, 0, 2); P = np.asarray(mid, float) + along * a[..., None] + v(0, 0, 1) * z[..., None]
    lit = gap * 100 / ((P - lamp) ** 2).sum(-1) ** 1.5; shade = -np.log(1 - np.clip(bright(a, z), 0, 0.95)) / 1.35 / lit ** 0.8; rain = along * (-0.24 + 0.05 * np.sin(1.7 * a + 0.8 * z))[..., None] - v(0, 0, 1)
    return grid('cloth', P, rain, name=name, casts=False, edge=False, long=130, shade=shade.reshape(-1)), dict(at=lamp, power=100, open=(back, 75, 88), rim=0)


@lru_cache(None)
def evening(): return dusk((1.5, 9.5, 0), (1, 0), 26, 9, lambda a, z: 0.10 + 0.66 * smooth(7.5, 1.0, z + 0.05 * a * a) + 0.05 * np.sin(1.3 * a + np.sin(0.7 * z)))


def tongues(t, high, much, seed=5):
    """The fire: thin flames of very different height that lean on each other and tear. `much`: how bright they still are beside another light."""
    r = np.random.default_rng(seed); out = []
    for i in range(13):
        x, h = (i / 12 - 0.5) * 0.24, r.choice((0.35, 0.5, 0.7, 1.0)) * r.uniform(0.85, 1.1); f = things.flame(high * h * (1 - 1.5 * abs(x)), v(x + r.normal(0, 0.008), r.uniform(-0.04, 0.04), 0.035 + 0.02 * r.random()), t * 0.8, seed * 10 + i, lean=-x * 2.4 + r.normal(0, 0.25), fat=0.13 + 0.10 * (1 - h) * (h < 1), sway=0.17, foot=0.7, name=f'fire tongue {i}'); out.append({**f, 'kind': 'rag', 'shade': much, 'casts': False, 'line': 0.0, 'long': 24})
    return out


def smoke(flame, much, steps=30):
    """The smoke of the fire shows the light that comes through the cracks: along every look, how much of it is lit."""
    def fog(view):
        lamp = Lamp(view.scene, flame, size=0.01); way = view.pos[::2, ::2] - view.eye.at; far = np.linalg.norm(way, axis=-1, keepdims=True); way = way / far; far = np.minimum(far, 2.6) / steps; lit = 0
        for i in range(steps): p = view.eye.at + way * far * (i + 0.5); L, past = lamp.on(p, unit(flame - p), soft=1); lit = lit + L * past * far[..., 0] * (p[..., 1] < -0.03)
        return 1 - np.exp(-much * cv2.resize(np.asarray(lit, np.float32), view.z.shape[::-1]))
    return fog


def scene(t):
    man, one, two = cast(); eye = Eye((1.50, -1.35, 0.50), (1.62, 0, 0.64), 82); hearth = places.SPOTS['home']['hearth'] + FIRE
    at, yaw = STEWARD; at = at + v(-0.25, -0.05, 0) * (1 - smooth(1.7, 2.7, t)); R = turn(Z, yaw); ring, _ = steward(t).hold('R'); lamp = at + R @ ring - things.LANTERN['ring']; flame = lamp + things.LANTERN['flame']; hole = lambda forms: [{**f, 'shade': 0.0, 'edge': False} for f in forms]
    near, shut, hard = smooth(0.3, 1.9, t), 1 - smooth(*SHUT, t), smooth(0.6, 3.2, t); door = [{**f, 'p': f['p'] * (WIDE, 1, HIGH) + (MID, 0, 0)} for f in named('way', things.door(open=98 * (1 - shut)))]
    wagon = put(named('wagon', things.carriage(pole=False)), turn(Z, WAGON[1]), WAGON[0]); bird, _ = two.sit(t).hold('L'); hawk = put(beasts.hawk(look=0.4 + keys(t, (3.55, 0), (3.72, -0.9), (4.75, -0.9), (4.92, 0.3))), turn(Z, -72), bird + (0, 0, 0.035))
    logs = [{**f, 'casts': False} for f in put(named('fire', [f for f in things.hearth_fire(high=0.16, t=t) if not f['name'].startswith('tongue')]), at=hearth)]; mist, day = evening()
    forms = house() + [mist] + door + wagon + logs + put(tongues(t, 0.21 - 0.06 * hard, 1.6 - 1.1 * hard), at=hearth) + put(man(t), R, at) + put(named('lantern', things.lantern(t=t)), at=lamp) + put(hole(one.forms(t)), turn(Z, GERVASE[1]), GERVASE[0]) + put(hole(two.forms(t) + hawk), turn(Z, FRIEND[1]), FRIEND[0])
    lamps = [dict(at=flame, power=1.0 + 3.0 * near * shut, size=0.02), dict(at=flame, power=0.09), dict(at=(0.3, 2.9, 3.2), power=6, size=0.05), dict(at=hearth + (-0.10, -0.30, 0.22), power=0.16 - 0.12 * hard, size=0.1, rim=0), day]                # the steward's light, on himself, on the carriage and the ground, the fire, the evening
    return dict(forms=places.wet(forms, eye, [dict(at=day['at'])]), eye=eye, lamps=lamps, look=Look(even=0.8, fog=smoke(flame, 16 * near * shut) if shut > 0 else None))
