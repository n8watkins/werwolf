"""How raw light becomes a picture: the same plain film grade for every realistic shot."""
import numpy as np


def grade(x, number=0, grain=0.011):
    """More contrast, darker toward the corners, a soft shoulder in the light, a little grain that is new in every picture."""
    h, w = x.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; far = ((xx / w - 0.5) ** 2 + ((yy / h - 0.5) * h / w) ** 2) / 0.33; x = 0.18 * (np.maximum(x, 0) * 0.9 / 0.18) ** 1.12 * (1 - 0.62 * far)[..., None]
    grey = (x @ np.array([0.2126, 0.7152, 0.0722]))[..., None]; x = x * 0.92 + grey * 0.08                  # bright warm light turns to cream, not to orange
    x = x @ np.array([[0.86, 0.10, 0.04], [0.05, 0.90, 0.05], [0.03, 0.12, 0.85]]).T
    x = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)
    return s + (np.random.default_rng(number).standard_normal((h, w)) * grain * (0.25 + s.mean(-1)).clip(0, 1) * (1.1 - s.mean(-1)))[..., None]
