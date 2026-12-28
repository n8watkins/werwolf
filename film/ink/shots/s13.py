"""13. Black, and the name of the game, cut out of it with a knife. A little rain."""
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, map_coordinates
from pen import INK, PAPER
from solid import smooth

SECONDS, BOARD, NAME = 2, 1.0, 'Werwolf'
FONT, UP = '/usr/share/fonts/truetype/crosextra/Caladea-Bold.ttf', 3


def letters(w, h):
    """The letters, their edges a little uneven, with the marks of the blade still in them."""
    r = np.random.default_rng(13); a = Image.new('L', (w * UP, h * UP)); f = ImageFont.truetype(FONT, int(0.150 * w * UP)); ImageDraw.Draw(a).text((w * UP / 2, h * UP * 0.49), NAME, 255, f, anchor='mm'); a = np.asarray(a, np.float32) / 255; k = w * UP / 3840
    dx, dy = (sum(gaussian_filter(r.normal(0, 1, a.shape), s * k) * s * k * q for s, q in ((26, 9.0), (7, 3.2))) for _ in (0, 1)); y, x = np.mgrid[:h * UP, :w * UP].astype(np.float32); a = (map_coordinates(a, [y + dy, x + dx], order=1) > 0.5).astype(np.float32)
    ys, xs = np.nonzero(a); cut = np.zeros_like(a)
    for i in r.integers(0, len(ys), 420):
        long, lean, wide = r.uniform(26, 120) * k, r.normal(-1.15, 0.16), r.uniform(1.2, 5.0) * k; u = np.linspace(-0.5, 0.5, 9)[:, None]; d = np.array([np.cos(lean), np.sin(lean)]); n = np.array([-d[1], d[0]]); c = np.array([xs[i], ys[i]]) + d * long * u + n * 0.06 * long * u ** 2; q = wide / 2 * (1 - (2 * u) ** 2); cv2.fillPoly(cut, [np.concatenate([c + n * q, (c - n * q)[::-1]]).round().astype(np.int32)], 1.0)
    return a * (1 - cut * (gaussian_filter(a, 9 * k) < 0.93 + 0.07 * (r.uniform(size=a.shape) > 0.35)))


def picture(t, number, size):
    w, h = size; a = letters(w, h) * float(smooth(0.05, 0.35, t)); r = np.random.default_rng(700 + number)
    for _ in range(26): x, y, long = r.uniform(0, w * UP), r.uniform(0, h * UP), r.uniform(30, 130) * w * UP / 3840; cv2.line(a, (int(x), int(y)), (int(x - long * 0.16), int(y + long)), 0.75, int(r.integers(1, 4)), cv2.LINE_AA)
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)[..., None]; return np.round(255 * (np.array(INK) * (1 - a) + np.array(PAPER) * a)).astype(np.uint8)
