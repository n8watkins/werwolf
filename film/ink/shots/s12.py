"""12. A shape goes over the city wall, black against the clouds. Then a long lane with three lanterns, and one after the other goes out, the nearest last."""
from functools import lru_cache
import numpy as np
import bodies, places, things
from body import turn
from plate import Look
from shape import form, named, put, v
from solid import Eye, smooth

SECONDS, BOARD, CUTS = 6, 1.1, ((0, 1.1), (2, 2.3))
Z, AHEAD = (0, 0, 1), -24                                 # the beast goes this many degrees from +x, so its side is to us and its head comes over to our side
TOP, HIPS = 9.08, v(-0.86, 0.30, 9.62)                    # the broken merlon it stands on, and its hips
OUT = (2.75, 3.85, 5.0)                                   # when the lanterns go out, the farthest first


@lru_cache(None)
def wolf(): return bodies.Wolf()


def beast(hips, feet, hands, head=(0.86, 0, -0.50)):
    """The wolf of "The shadow" on all fours. All in his own measures: x forward, y to his left, z up. `feet`: where the balls of his feet stand, `hands`: his wrists, the way his hands point and the way their palms look. All of these left and right."""
    W, unit = wolf(), bodies.unit; J = W.J; L = lambda a, b: np.linalg.norm(J[b] - J[a]); M = lambda q: v(-q[1], q[2], -q[0]); back = lambda a: np.stack([-a[..., 2], -a[..., 0], a[..., 1]], -1); at, pos = {}, {'pelvis': np.array(hips, float)}
    for name, a, b, d in (('pelvis', 'pelvis', 'waist', v(0.96, 0, 0.22)), ('spine', 'waist', 'chest', v(0.95, 0, -0.26)), ('chest', 'chest', 'neck', v(0.88, 0, -0.46)), ('neck', 'neck', 'head', v(0.92, 0, -0.38))): at[name] = (M(pos[a]), M(d), M(Z)); pos[b] = pos[a] + unit(d) * L(a, b)
    head = unit(v(*head)); up = unit(v(-head[2], 0, head[0])); at['head'] = (M(pos['head']), M(head), M(up)); H = bodies.frame(M(head), M(up)) @ bodies.frame(J['headTip'] - J['head'], W.bones['head'][2]).T; carry = lambda n: M(pos['head']) + H @ (J[n] - J['head']); at['jaw'] = (carry('jaw'), M(unit(head - up * 0.14)), M(up))
    C = bodies.frame(*at['chest'][1:]) @ bodies.frame(J['neck'] - J['chest'], W.bones['chest'][2]).T; claws = []
    for i, (s, k) in enumerate((('L', 1), ('R', -1))):
        at['ear' + s] = (carry('ear' + s), H @ (J['earTip' + s] - J['ear' + s]) + M((-0.12, 0, -0.02)), M((1, 0, 0))); low = M(pos['chest']) + C @ (J['shoulder' + s] - J['chest']); at['clav' + s] = (M(pos['chest']), low - M(pos['chest']), M(Z)); wrist, way, palm = hands[i]; way, palm = unit(v(*way)), v(*palm)
        elbow, wrist = bodies.limb(back(low), v(*wrist), L('shoulder' + s, 'elbow' + s), L('elbow' + s, 'wrist' + s), v(-0.35, 0.9 * k, 0.5)); at['upper' + s] = (low, M(elbow) - low, M((-1, 0, 0))); at['fore' + s] = (M(elbow), M(wrist - elbow), M((-1, 0, 0))); at['hand' + s] = (M(wrist), M(way), M(-palm)); knuckle = wrist + way * L('wrist' + s, 'knuckle' + s); at['finger' + s] = (M(knuckle), M(way + palm * 0.35), M(-palm))
        claws.append(bodies.hand(knuckle - way * 0.05, way, palm, 1.7, long=1.75, curl=0.12, claw=0.10, side=k, seed=30 + k)); hip = pos['pelvis'] + v(0, 0.16 * k, -0.02); ball = v(*feet[i]); sole = unit(v(0.62, 0, -0.75)); knee, hock = bodies.limb(hip, ball - sole * L('hock' + s, 'ball' + s), L('hip' + s, 'knee' + s), L('knee' + s, 'hock' + s), v(1, 0.35 * k, 0.1))
        at['thigh' + s] = (M(hip), M(knee - hip), M((1, 0, 0))); at['shin' + s] = (M(knee), M(hock - knee), M((1, 0, 0))); at['foot' + s] = (M(hock), M(sole), M(Z)); at['toe' + s] = (M(hock + sole * L('hock' + s, 'ball' + s)), M((1, 0, -0.1)), M(Z))
    tail = pos['pelvis'] + v(-0.12, 0, 0)
    for name, a, b, d in (('tail1', 'tail0', 'tail1', v(-0.80, 0, -0.25)), ('tail2', 'tail1', 'tail2', v(-0.70, 0, -0.70)), ('tail3', 'tail2', 'tail3', v(-0.45, 0, -0.90))): at[name] = (M(tail), M(d), M(Z)); tail = tail + unit(d) * L(a, b)
    p, n, lie = map(back, W.pose(at)); r = np.random.default_rng(21); a, b, c = (p[W.t[:, i]] for i in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1); k = W.t[r.choice(len(W.t), 14000, p=area / area.sum()), 0]; long = (W.coat[k, 0] * 0.050 + W.coat[k, 2] * 0.10) * r.uniform(0.5, 1.2, len(k)); k, long = k[long > 0.012], long[long > 0.012]
    d = (n[k] * 0.42 + lie[k] * 0.9 + r.normal(0, 0.16, (len(k), 3))); s = np.linspace(0, 1, 5)[None, :, None]; dark = dict(shade=0.02)
    return [form('fur', p, W.t, lie, name='beast', hairs=p[k][:, None] + d[:, None] * s * long[:, None, None] - v(0, 0, 0.2) * s ** 2 * long[:, None, None], wide=1.7, **dark)] + [form('fur', *q, (1, 0, 0), name=f'claws {i}', **dark) for i, q in enumerate(claws)]


def over(t):
    """He comes up behind the wall, stands on it for a moment, and lets himself down on our side."""
    R = turn(Z, AHEAD); mine = lambda *q: (v(*q) - HIPS) @ R; go = R.T @ (v(-0.35, 0.5, -1.1) * smooth(0.95, 0.0, t) + v(0.7, -0.5, -1.5) * smooth(1.3, 2.0, t)); feet = mine(-0.72, 0.42, TOP + 0.03), mine(-0.98, 0.08, TOP + 0.03)
    hands = (mine(0.08, 0.24, 8.70), (0.9, 0, -0.40), (-0.4, 0, -0.9)), (mine(0.38, -0.22, 8.60), (0.15, 0, -1.0), (-0.41, 0.91, 0)); return put(beast(go, [q + 0.6 * go for q in feet], [(q + 0.6 * go, *w) for q, *w in hands]), R, HIPS)


@lru_cache(None)
def wall(): return places.town_wall()


@lru_cache(None)
def lane():
    """The light shall lie on the wet stones, not on the houses."""
    return [{**f, 'gloss': (f['gloss'][0] * 4, 0.20)} if f['name'].startswith('cobbles') else {**f, 'shade': f['shade'] * 0.35} if f['name'].endswith('wall') else f for f in places.alley()]


def scene(t):
    """The small cone of light on the wall lies behind the claws, so that they stand black on pale stone."""
    if t < 2: return dict(forms=wall() + over(t), eye=Eye((-5.2, -14.0, 4.6), (-0.15, 0, 9.12), 16), lamps=[dict(to=(-0.25, -0.60, -0.70), power=1.2, middle=(-0.5, 0, 9), wide=9), dict(to=(-0.60, 0.74, -0.30), power=0.42, middle=(-0.5, 0, 9), wide=9), dict(at=(-2.5, -6, 9.6), power=20, open=((2.62, 5.8, -1.05), 1.5, 7), rim=0), dict(at=(20, 52, 30), power=900, open=((0, 1, 0), 80, 88), rim=0)], look=Look())
    eye = Eye((-0.35, 0.2, 1.05), (0.12, 14, 1.95), 47); at = [q - things.LANTERN['ring'] for q in places.SPOTS['alley']['lanterns']]; burns = [1 - smooth(o - 0.12, o + 0.06, t) for o in OUT[::-1]]; hang = [f for i, (q, b) in enumerate(zip(at, burns)) for f in put(named(f'lantern {i}', things.lantern(t=t + i, burning=b > 0.02)), at=q)]
    lamps = [dict(at=q + things.LANTERN['flame'], power=p * b, size=0.06) for q, p, b in zip(at, (7, 9, 12), burns) if b > 0]; return dict(forms=places.wet(lane() + hang, eye, lamps), eye=eye, lamps=lamps + [dict(at=(3, 70, 30), power=900 * burns[0], open=((0, 1, 0.1), 80, 88), rim=0)], look=Look(even=0.7))
