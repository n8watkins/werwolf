"""Look at a thing before it goes into a shot: python forms/show.py MODULE FUNCTION OUT.png [--ink] [--from x,y,z] [--to x,y,z] [--lens 30] [--lamp x,y,z]
Left half of the page: grey clay from the eye given. With --ink: one ink drawing with one lamp instead, 1280x720."""
import argparse, importlib, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'ink')]
import plate, solid

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('module'); a.add_argument('function'); a.add_argument('out'); a.add_argument('--ink', action='store_true'); a.add_argument('--lens', type=float, default=34); trio = lambda s: [float(x) for x in s.split(',')]
    for k in ('from', 'to', 'lamp'): a.add_argument('--' + k, dest=k + '_', type=trio)
    a.add_argument('--power', type=float, default=1.0); a = a.parse_args(); forms = getattr(importlib.import_module(a.module), a.function)(); p = np.concatenate([f['p'] for f in forms]); lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; far = np.linalg.norm(hi - lo) / 2 / np.tan(np.radians(a.lens * 0.5)) * 1.15
    to = a.to_ or mid; views = [a.from_] if a.from_ else [mid + far * solid.unit(np.array(d, float)) for d in ((0, -1, 0.12), (-1, -0.15, 0.12), (0.7, -0.7, 0.35), (-0.6, 0.75, 0.25))]
    if a.ink:
        e = solid.Eye(views[0] if a.from_ else views[2], to, a.lens); lamp = np.array(a.lamp_) if a.lamp_ else e.at + (e.axes[1] * 0.5 - e.axes[0] * 0.7) * far * 0.7; d2 = ((lamp - mid) ** 2).sum(); Image.fromarray(plate.Plate().draw(forms, e, [dict(at=lamp, power=a.power * d2, size=0.05)])).save(a.out)
    else:
        im = [solid.clay(forms, solid.Eye(q, to, a.lens, (640, 360) if len(views) > 1 else (1280, 720)), lamp=a.lamp_) for q in views]; im = im[0] if len(im) == 1 else np.concatenate([np.concatenate(im[:2], 1), np.concatenate(im[2:], 1)]); Image.fromarray((im * 255).astype(np.uint8)).save(a.out)
