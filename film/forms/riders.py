"""The lords on their horses. They sit as people did who lived in the saddle: long in the stirrup, straight, one hand for the reins, bored."""
import numpy as np
import beasts, folk
from body import Figure, turn, unit, v
from folk import Play
from shape import normals, put
from things import spur


def on(p, R, at): return np.asarray(p, float) @ R.T + at


class Rider:
    """A lord, his horse, his spurs. `at`: where the horse stands, `yaw`: degrees its nose is turned from +x to the left. `pose`(figure, t) may change how he sits, `phase`(t): the stride of the horse, `place`(t) moves it on. What else is given goes to `beasts.horse`, a function is asked for every second."""
    def __init__(self, person, at, yaw, seconds, name='horse', hawk=False, pose=None, phase=None, place=None, **horse):
        self.b, self.at, self.R, self.name, self.hawk, self.pose, self.phase, self.place, self.horse = person.b, v(*at), turn((0, 0, 1), yaw), name, hawk, pose or (lambda f, t: f), phase or (lambda t: None), place or (lambda t: v(0, 0, 0)), horse; self.play = Play(person, self.sit, seconds, self.under)

    def to(self, p, t): return on(p, self.R, self.at + self.place(t))

    def sit(self, t):
        s = beasts.rider(self.phase(t)); s['seat'] = s['seat'] - v(0.075, 0, 0); f = Figure(self.b, (*self.to(s['seat'], t)[:2], 0), (self.R @ v(1, 0, 0))[:2], hips=self.to(s['seat'], t)[2] + 0.085, lean=-4)
        for q, k in (('L', 1), ('R', -1)):
            foot = unit(self.R @ v(1, 0.30 * k, 0.10)); sole = unit(self.R @ v(0.10, 0.12 * k, -1)); f.leg(q, self.to(s[f'stirrup {q}'] + v(-0.07, 0.01 * k, 0.095), t), knee=self.R @ v(1, 0.42 * k, 0.15), foot=foot, sole=sole)
        rein, free = ('R', 'L') if self.hawk else ('L', 'R'); k = 1 if rein == 'L' else -1
        f.arm(rein, self.to(s[f'rein {rein}'] + v(-0.10, 0.03 * k, 0.02), t), elbow=self.R @ v(-0.7, 0.5 * k, -0.6), hand=self.R @ v(0.9, -0.45 * k, -0.05), palm=self.R @ v(-0.35, -0.9 * k, -0.15)).grip(rein, 0.85)
        if self.hawk: f.arm('L', self.to(s['seat'] + v(0.34, 0.27, 0.46), t), elbow=self.R @ v(-0.4, 0.5, -0.8), hand=self.R @ v(0.80, -0.35, 0.20), palm=self.R @ v(-0.30, -0.9, -0.1)).grip('L', 0.80)
        else: f.arm('R', self.to(s['seat'] + v(0.20, -0.22, 0.10), t), elbow=self.R @ v(-0.6, -0.6, -0.4), hand=self.R @ v(0.8, 0.25, -0.5), palm=self.R @ v(0.1, 0.5, -0.8)).grip('R', 0.30)
        return self.pose(f, t)

    def mount(self, t): return put(beasts.horse(self.phase(t), name=self.name, **{k: q(t) if callable(q) else q for k, q in self.horse.items()}), self.R, self.at + self.place(t))

    def under(self, t):
        """What the clothes lie on: the horse as one smooth barrel, and behind him a slope from the small of his back over the saddle, so that the cloak falls over it and not into it."""
        a, x = np.meshgrid(np.linspace(0, 2 * np.pi, 64, endpoint=False), np.linspace(-0.98, 0.62, 80)); at = lambda *q: np.interp(x, q[::2], q[1::2]); c, s = np.cos(a), np.sin(a); mid = 1.14; wide = at(-0.98, 0.12, -0.85, 0.29, 0.5, 0.26, 0.62, 0.20); top = at(-0.98, 1.36, -0.60, 1.45, -0.46, 1.60, -0.30, 1.72, -0.27, 1.45, 0.10, 1.45, 0.16, 1.52, 0.62, 1.50)
        P = np.stack([x, wide * c, mid + np.where(s > 0, (top - mid) * s, 0.30 * s)], -1); i, r = np.arange(P[..., 0].size).reshape(x.shape), lambda q: np.roll(q, -1, 1); P = P.reshape(-1, 3); quad = np.stack([i[:-1], i[1:], r(i)[1:], r(i)[:-1]], -1).reshape(-1, 4); N = normals(P, np.concatenate([quad[:, [0, 1, 2]], quad[:, [0, 2, 3]]])); N = N * np.sign((N[:, 1:] * (P[:, 1:] - (0, mid))).sum(1).mean()); return self.to(P, t), N @ self.R.T

    def forms(self, t):
        man = self.play(t); f = self.play.person.now; out = man + self.mount(t)
        for q in 'LR':
            a, toe = f.spot(f'foot.{q}'), f.spot(f'toe3-1.{q}'); x = unit(toe - a); x = unit(x - v(0, 0, 0)); y = unit(np.cross(v(0, 0, 1), x)); R = np.stack([x, y, np.cross(x, y)], 1); out += [{**g, 'name': f'{self.name} spur {q} {i}'} for i, g in enumerate(put(spur(), R, a - x * 0.045 - R[:, 2] * 0.035))]
        return out
