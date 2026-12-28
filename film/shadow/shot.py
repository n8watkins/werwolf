"""Six seconds as numbers: where the lantern looks, who stands before it, how he holds his head. Used by both styles."""
import numpy as np
import bodies

SECONDS = 6.0
LAMP = np.array([-1.90, -3.00, 0.20])    # the flame at rest; the lantern lies on the floor, left of the camera
CAMERA = dict(at=(0.0, -3.72, 1.22), to=(0.0, 0.0, 0.93), wide=4.42)   # `wide`: how many metres of the wall fit across
SHOULDER = (-1.16, -1.75, 0.42)          # where his own shoulder comes into the picture, at the left edge
SMALL = 0.56                             # the bodies stand nearer to the lamp and are smaller by as much: the same shadow, but out of the picture

#          light comes, is full, goes,  gone; the body, his turn, where on the wall his shadow is, how many times his size
SWINGS = [(0.08, 0.42, 0.80, 1.14, 'man', -20, -0.42, 1.42),
          (1.26, 1.66, 2.08, 2.50, 'second', -22, -0.42, 1.48),
          (2.64, 3.12, 3.62, 4.12, 'third', -34, -0.50, 1.55),
          (4.16, 4.66, 9.00, 9.50, 'wolf', -34, -0.44, 1.23)]
AWAY = 1.60                              # how far the open side turns off the wall between two swings (radians)
DROWNS = (5.32, 5.62)                    # the flame goes under
PEAKS = (0.62, 1.86, 3.36, 4.78)


def ease(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def swing(t):
    """Which swing it is; changes in the dark."""
    for i in range(3):
        if t < (SWINGS[i][3] + SWINGS[i + 1][0]) / 2:
            return i
    return 3


def lantern(t):
    """How far the open side of the lantern is turned away from the wall (radians), where the flame is, how bright it burns."""
    a, b, c, d = SWINGS[swing(t)][:4]
    way = 1 if swing(t) % 2 == 0 else -1
    middle = 0.32 * way * (np.clip((t - b) / (c - b), 0, 1) * 2 - 1) if c < 9 else -0.30 * np.exp(-(max(t, b) - b) * 3.0) * np.cos((max(t, b) - b) * 5.0) * -way * -1
    angle = middle + way * (-(1 - ease(a, b, t)) + ease(c, d, t)) * AWAY
    sway = np.exp(-t * 0.30) * np.sin(2 * np.pi * (t - 0.2) / (1.25 + 0.10 * t))
    at = LAMP + np.array([0.050 * sway, 0.012 * np.cos(t * 4.4), 0.012 * abs(sway) + 0.004 * np.sin(t * 23)])
    flicker = 1 + 0.045 * np.sin(t * 31 + 1) * np.sin(t * 12.3) + 0.035 * np.sin(t * 19.7) + 0.02 * np.sin(t * 53)
    a, b = DROWNS; dying = 1 - 0.65 * ease(a, a + 0.14, t) - 0.35 * ease(b - 0.12, b, t)      # it sinks, clings for a moment and goes; it never flares up again
    return angle, at, max(0.0, flicker * dying)


def head(t):
    """How far the wolf has turned his head toward us, 0 to 1."""
    return float(ease(4.80, 5.22, t))


def who(t):
    """The parts of whoever stands before the lamp, in his own space, on the floor at z = 0."""
    name = SWINGS[swing(t)][4]
    return bodies.wolf(head(t)) if name == 'wolf' else getattr(bodies, name)()


def stand(t):
    """Where he stands: point p of his body is at A @ p + c. He breathes; and he is made small and brought near to the lamp."""
    i = swing(t); turn, x, M = SWINGS[i][5:]; a = np.radians(turn); c, s = np.cos(a), np.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
    b = 0.006 * np.sin(2 * np.pi * t / (1.1 if i < 3 else 2.4)); breath = np.array([[1, 0, 1.6 * b], [0, 1, 0], [0, 0, 1 + b]])
    D = -LAMP[1]; at = np.array([LAMP[0] + (x - LAMP[0]) / M, -D + D / M, 0.0]); foot = np.array([LAMP[0], LAMP[1], 0.0])
    return SMALL * R @ breath, foot + (at - foot) * SMALL + np.array([0, 0, LAMP[2] * (1 - SMALL)])


def body(t):
    A, c = stand(t); return [(p @ A.T + c, q) for p, q in who(t)]
