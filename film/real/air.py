"""Air that holds light: smoke in a room, wet air at night. Along every look we add up how much light reaches the air there. It is reckoned here and not traced, so it has no noise."""
import numpy as np
import cv2
from between import heap, seen
from solid import Lamp, Scene, paint, unit


def air(q, lights, size, step=2, steps=36):
    """`lights`: each as dict(at, power, colour, much, reach, shafts, where, core). `much`: how thick the air is; `reach`: metres in which half of the light is lost; `shafts`: whether things throw shadows into the air; `where`: only the air for which it is true; `core`: how large the light is, or it would be a star."""
    e = q['eye']; F = seen(q); iz = paint(e, *heap(F))[0][::step, ::step]; h, w = iz.shape; x, y = (np.arange(w) * step + 0.5 - e.w / 2) / e.k, (e.h / 2 - np.arange(h) * step - 0.5) / e.k; r, u, f = e.axes; way = x[None, :, None] * r + y[:, None, None] * u + f; long = np.linalg.norm(way, axis=-1); way = way / long[..., None]
    far = np.minimum(np.where(iz > 0, long / np.maximum(iz, 1e-6), 1e3), 14.0); out = np.zeros((e.h, e.w, 3), np.float32); S = None
    for l in lights:
        at = np.asarray(l['at'], float); lamp = None; much, reach = l.get('much', 0.02), l.get('reach', 6.0)
        if l.get('shafts', True): S = S or Scene([f for f in F if f['kind'] != 'flame']); lamp = Lamp(S, at, size=l.get('size', 0.02), detail=768)
        d = at - e.at; near = way @ d; off = np.sqrt(np.maximum(d @ d - near ** 2, 0) + l.get('core', 0.01) ** 2); a, b = np.arctan2(-near, off), np.arctan2(far - near, off); lit = 0                                       # steps of the same angle seen from the lamp: many near it, few far away
        for i in range(steps):
            s = near + off * np.tan(a + (b - a) * (i + 0.5) / steps); p = e.at + way * s[..., None]; k = (b - a) / steps / off * np.exp(-0.69 * (s + np.hypot(s - near, off)) / reach)
            if 'where' in l: k = k * l['where'](p)
            lit = lit + (k if lamp is None else k * lamp.on(p, unit(at - p), bias=0.02, soft=3)[1])
        lit = cv2.resize(cv2.GaussianBlur(np.asarray(lit, np.float32), (0, 0), 1.2), (e.w, e.h), interpolation=cv2.INTER_LINEAR); out += lit[..., None] * np.asarray(l.get('colour', (1, 1, 1)), np.float32) * l.get('power', 1.0) * much
    return out if size == (e.w, e.h) else cv2.resize(out, size, interpolation=cv2.INTER_AREA)
