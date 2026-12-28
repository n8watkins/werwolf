"""From Bloodshot's raw light to a finished picture: Open Image Denoise, then a plain film grade.

  python develop.py guides IN_FOLDER OUT.npz           averages many quick passes of the still room into clean guides for the denoiser
  python develop.py matte IN_FOLDER OUT.npy            the same for his own shoulder: how much of every point it covers, as soft as the lens makes it
  python develop.py picture RAW.exr GUIDES.npz MATTE.npy OUT.png --number 0

Bloodshot follows the smoke along one ray for a point and leaves out the lens, so a near thing before lit smoke gets a hard edge.
His shoulder is black and stands right before the lens, so it is laid over the finished light with a matte of its own.

FILM_TOOLS is a folder with bin/ffmpeg (8 or newer) and lib/libOpenImageDenoise.so.
"""
import argparse, ctypes as C, glob, os, subprocess
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, shift

TOOLS = os.environ['FILM_TOOLS']


def raw(file):
    """An EXR as numbers: height, width, red green blue."""
    size = subprocess.run([f'{TOOLS}/bin/ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], capture_output=True, text=True, check=True).stdout.strip().strip(',').split(',')
    w, h = map(int, size); b = subprocess.run([f'{TOOLS}/bin/ffmpeg', '-v', 'error', '-i', file, '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, '<f2').reshape(-1, h, w).astype(np.float32); return np.stack([a[2], a[0], a[1]], -1)


def guides(folder, out):
    mean = lambda k: np.mean([raw(f) for f in sorted(glob.glob(f'{folder}/*_{k}.exr'))], 0)
    n = mean('normal'); np.savez(out, albedo=mean('albedo').astype(np.float32), normal=(n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9)).astype(np.float32))


def matte(folder, out):
    np.save(out, gaussian_filter(np.mean([np.abs(raw(f)).sum(-1) > 0 for f in sorted(glob.glob(f'{folder}/*_normal.exr'))], 0), 1.0).clip(0, 1).astype(np.float32))


def with_shoulder(x, cover, t):
    """Before the third swing, in the dark, he leans into the picture himself, and from then on one sees him breathe."""
    here = np.clip((t - 2.46) / 0.24, 0, 1); here = here * here * (3 - 2 * here)
    if here == 0: return x
    up = 0.0045 * x.shape[0] * np.sin(2 * np.pi * t / 1.7); return x * (1 - shift(cover, (-up, 0.4 * up - 0.16 * (1 - here) * x.shape[1]), order=1, mode='nearest'))[..., None]


def clean(colour, albedo, normal):
    L, vp = C.CDLL(f'{TOOLS}/lib/libOpenImageDenoise.so'), C.c_void_p
    for name, back, takes in (('oidnNewDevice', vp, [C.c_int]), ('oidnCommitDevice', None, [vp]), ('oidnNewFilter', vp, [vp, C.c_char_p]), ('oidnSetSharedFilterImage', None, [vp, C.c_char_p, vp, C.c_int] + [C.c_size_t] * 5),
                              ('oidnSetFilterBool', None, [vp, C.c_char_p, C.c_bool]), ('oidnCommitFilter', None, [vp]), ('oidnExecuteFilter', None, [vp]), ('oidnGetDeviceError', C.c_int, [vp, C.POINTER(C.c_char_p)])):
        f = getattr(L, name); f.restype, f.argtypes = back, takes
    d = L.oidnNewDevice(1); L.oidnCommitDevice(d); f = L.oidnNewFilter(d, b'RT'); h, w = colour.shape[:2]; keep = [np.ascontiguousarray(a, np.float32) for a in (colour, albedo, normal)] + [np.zeros_like(colour)]
    for k, a in zip((b'color', b'albedo', b'normal', b'output'), keep): L.oidnSetSharedFilterImage(f, k, a.ctypes.data, 3, w, h, 0, 0, 0)
    L.oidnSetFilterBool(f, b'hdr', True); L.oidnSetFilterBool(f, b'cleanAux', True); L.oidnCommitFilter(f); L.oidnExecuteFilter(f)
    e = C.c_char_p(); assert L.oidnGetDeviceError(d, C.byref(e)) == 0, e.value; return keep[3]


def grade(x, number=0, grain=0.011):
    """More contrast, darker toward the corners, a soft shoulder in the light, a little grain that is new in every picture."""
    h, w = x.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; far = ((xx / w - 0.5) ** 2 + ((yy / h - 0.5) * h / w) ** 2) / 0.33; x = 0.18 * (np.maximum(x, 0) * 0.9 / 0.18) ** 1.12 * (1 - 0.62 * far)[..., None]
    grey = (x @ np.array([0.2126, 0.7152, 0.0722]))[..., None]; x = x * 0.92 + grey * 0.08                  # bright warm light turns to cream, not to orange
    x = x @ np.array([[0.86, 0.10, 0.04], [0.05, 0.90, 0.05], [0.03, 0.12, 0.85]]).T
    x = np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1); s = np.where(x <= 0.0031308, 12.92 * x, 1.055 * x ** (1 / 2.4) - 0.055)
    return s + (np.random.default_rng(number).standard_normal((h, w)) * grain * (0.25 + s.mean(-1)).clip(0, 1) * (1.1 - s.mean(-1)))[..., None]


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('what', choices=('guides', 'matte', 'picture')); p.add_argument('files', nargs='+'); p.add_argument('--number', type=int, default=0); a = p.parse_args()
    if a.what == 'guides': guides(*a.files)
    elif a.what == 'matte': matte(*a.files)
    else:
        g = np.load(a.files[1]); x = with_shoulder(clean(raw(a.files[0]), g['albedo'], g['normal']), np.load(a.files[2]), a.number / 24)
        Image.fromarray((np.clip(grade(x, a.number), 0, 1) * 255 + 0.5).astype(np.uint8)).save(a.files[3])
