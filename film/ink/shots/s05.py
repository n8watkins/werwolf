"""5. The steward's light goes over the goat, the pot and Agnes, comes to Wat and stays there. Tom kneels between us and them."""
from functools import lru_cache
import numpy as np
import beasts, folk, places, things
from body import Figure, turn, v
from plate import Look
from shape import named, put, rod
from solid import Eye, keys, smooth

SECONDS, BOARD = 9, 6.5
Z = (0, 0, 1)
CHILD, WAY = v(-0.50, -0.58, 0), -45                    # where Wat stands, and how far he is turned
TOM, OSBERT, POT = (v(0.00, -2.08, 0), 6), (v(1.20, -1.80, 0), 144), v(-1.02, -1.45, 0)
SIDE = (v(0.05, -0.12, 0.10), 0.7), (v(-0.30, 0.32, 0.12), 0.5)      # what Tom gets of the light: past the edge of the lantern on his hands, and back from the wall on his shoulders


@lru_cache(None)
def people(): return folk.tom(), folk.agnes(), folk.wat(), folk.osbert()


def father(t):
    """In his own space he looks to +x, on both knees, his hands open. He looks after the light, sees where it stops, turns back and asks. From "Then he'll do" on nobody moves any more."""
    asks = smooth(4.1, 4.9, t); f = Figure(people()[0].b, (0, 0, 0), (1, 0), hips=0.36, lean=13 + 3 * asks); f.bend('spine', (0, 1, 0), 24 + 6 * asks + 0.9 * np.sin(2.3 * t) * (1 - smooth(6.6, 7.4, t))); after = keys(t, (1.4, 0), (2.3, 0.55), (3.3, 1), (3.75, 1), (4.35, 0)); f.bend('spine', (0, 0, 1), 16 * after)
    for q, k in (('L', 1), ('R', -1)): f.leg(q, (-0.30, 0.09 * k, 0.09), knee=(1, 0.12 * k, -0.4), foot=(-0.5, 0, -1), sole=(-1, 0, 0.3)); f.arm(q, (0.44 + 0.08 * asks, 0.24 * k, 0.49 + 0.07 * asks + 0.05 * k), elbow=(-0.4, 0.6 * k, -0.7), hand=(1, 0.35 * k, 0.1), palm=(-0.1, -0.2 * k, 1)).grip(q, 0.22, 0.5)
    up, there = v(1.05, -0.45, 1.60), v(0.75, 1.30, 1.15); return f.look(up + (there - up) * after, 1.0)


def mother(t):
    """She and the boy share a space in which he stands at 0, 0 and looks to +x."""
    f = Figure(people()[1].b, (-0.32, -0.10, 0), (1, 0.05), lean=2); f.bend('spine', (0, 1, 0), 6 + 0.5 * np.sin(1.9 * t + 1) * (1 - smooth(6.6, 7.4, t))); f.arm('R', (-0.07 - 0.015 * smooth(5.0, 5.8, t), -0.14, 1.01), elbow=(-0.5, -0.8, -0.4), hand=(1, 0.25, -0.35), palm=(0.1, 0.3, -1)).grip('R', 0.30, 0.3)
    f.arm('L', (-0.26, 0.26, 0.76), elbow=(-0.5, 0.8, 0), hand=(0.3, 0, -1), palm=(0, -1, 0)); him = keys(t, (2.9, 0), (3.5, 1), (4.6, 1), (5.2, 0)); return f.look(v(2.0, -0.3, 1.2) + v(-1.5, 0.2, -0.15) * him, 0.8)


def child(t):
    f = Figure(people()[2].b, (0, 0, 0), (1, 0)); f.leg('L', (0.02, 0.055, 0.065), foot=(1, 0.2, 0)); f.leg('R', (-0.03, -0.055, 0.065), foot=(1, -0.25, 0))
    f.arm('R', (-0.10, -0.19, 0.60), elbow=(-0.5, -0.6, -0.2), hand=(-0.35, 0.05, -1), palm=(-0.7, 0.6, 0.2)).grip('R', 0.75); f.arm('L', (0.11, 0.26, 0.66), elbow=(-0.6, 0.5, -0.1), hand=(0.6, 0.2, -0.8), palm=(-0.2, -1, 0)).grip('L', 0.80); first = v(1.5, -1.0, 0.35); at = first + (v(2.0, 0, 1.2) - first) * smooth(2.1, 3.1, t); return f.look(at, 1.0).eyes(at)


def collar(f):
    """The neck of his coat stands off at the throat and would be a black knot there: it is laid back."""
    if f['name'] != 'wat coat': return f
    p = f['p'].copy(); k = smooth(0.93, 0.985, p[:, 2]) * smooth(0.07, 0.14, p[:, 0]); return {**f, 'p': p - k[:, None] * (0.060, 0, 0.015)}


def steward(t):
    """He goes along his list: the hand with the lantern turns to each thing, and his eyes with it."""
    k = 1 - keys(t, (1.2, 0), (1.9, 0.35), (2.8, 0.35), (3.5, 0.75), (4.6, 0.75), (5.4, 1)); it = turn(Z, -OSBERT[1]) @ (aim(t) - OSBERT[0]); f = Figure(people()[3].b, (0, 0, 0), (1, 0)); f.bend('spine', (0, 1, 0), 6); f.leg('L', (0.08, 0.11, 0.09), foot=(1, 0.3, 0)); f.leg('R', (-0.10, -0.12, 0.09), foot=(1, -0.4, 0))
    f.bend('spine', (0, 0, 1), -9 * k); f.bring('L', (0, 0, 0), (0.38 - 0.03 * k, 0.34 - 0.13 * k, 1.24 - 0.05 * k + 0.004 * np.sin(2.2 * t)), thumb=(0.6, 0.4), elbow=(-0.2, 0.7, -0.7), hand=(1, 0.2, 0.1), palm=(0, 0, -1)); f.arm('R', (0.05, -0.34, 0.86), elbow=(-0.6, -0.6, -0.2), hand=(0.3, 0.1, -1), palm=(-0.3, 1, 0)).grip('R', 0.4); return f.look(it, 0.8)


@lru_cache(None)
def plays(): return [folk.Play(p, f, SECONDS) for p, f in zip(people(), (father, mother, child, steward))]


def aim(t):
    """The place the light looks at: goat, pot, Agnes, Wat. After 5.4 seconds it does not move any more."""
    spots = [v(-1.60, -0.42, 0.88), POT + (0, 0, 0.20), CHILD + (-0.28, 0.08, 1.42), CHILD + (0.04, 0, 0.81)]; p = spots[0]
    for a, b, q in ((1.2, 1.9, 1), (2.8, 3.5, 2), (4.6, 5.4, 3)): p = p + (spots[q] - p) * smooth(a, b, t)
    return p + v(0.05 * np.sin(2.1 * t), 0, 0.03 * np.sin(3.3 * t)) * (1 - smooth(4.6, 5.4, t))


@lru_cache(None)
def house(): return places.home() + put(named('pot', things.pot()), turn(Z, 25), POT)


def scene(t):
    tom, agnes, wat, osbert = plays(); eye = Eye((0.10, -4.40, 1.00), (-0.20, 0, 0.56), 52); R = turn(Z, OSBERT[1]); ring, _ = steward(t).hold('L'); lamp = OSBERT[0] + R @ ring - things.LANTERN['ring']; flame = lamp + things.LANTERN['flame']; way = aim(t) - flame; wide = 8 + 4 * smooth(1.2, 1.9, t) + 8 * smooth(4.6, 5.4, t)
    hand, _ = child(t).hold('L'); neck = turn(Z, 40) @ things.NECK * 1.6; low = hand - (0, 0, 0.17) + 0.012 * np.cos(5.2 * t) * (1 - smooth(2.5, 6.6, t)) * v(1, 0.4, 0); toy = put(named('toy', things.wooden_horse(None, shade=0.10, line=0.8)), turn(Z, 40), low - neck, 1.6) + [rod('straw', [low, (low + hand) / 2 + (0.004, 0, 0), hand], 0.0028, 6, shade=0.05, name='string')]
    forms = house() + put(tom(t), turn(Z, TOM[1]), TOM[0]) + put(agnes(t) + [collar(f) for f in wat(t)] + toy, turn(Z, WAY), CHILD) + put(osbert(t), R, OSBERT[0]) + put(named('lantern', things.lantern(t=t)), turn(Z, 41), lamp) + put(beasts.goat(look=-0.5, head=-0.9, shade=0.7), turn((0, 1, 0), -20), (-1.76, -0.42, 0.12), 1.22)
    tint = {'agnes gown': 0.6, 'wat coat': 1.0, 'wall back': 1.4, 'wall left': 0.4, 'floor': 1.6}; forms = [{**f, 'shade': f.get('shade', 0.6) * tint[f['name']]} if f['name'] in tint else f for f in forms]; line = {'wat coat': 0.5, 'wat skin': 0.22}; forms = [{**f, 'line': line[f['name']]} if f['name'] in line else f for f in forms]
    return dict(forms=forms, eye=eye, lamps=[dict(at=flame, power=3.4, size=0.02, open=(way, wide, wide + 2)), dict(at=flame, power=0.06), dict(at=flame + (-0.16, -0.14, 0.12), power=0.05), *[dict(at=flame + q, power=k, open=(TOM[0] + (0.2, 0, 0.6) - flame - q, 40, 60)) for q, k in SIDE]], look=Look(white=0.62))
