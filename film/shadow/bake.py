"""Turns the room, the bodies and the timing into what Bloodshot reads.

  python bake.py FOLDER       writes set.glb (forms and pictures of their surfaces), bodies.glb and shot.bin (one row of numbers for every picture)

Our space is x right, y into the picture, z up. Bloodshot's is x right, y up, z toward us.
"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
sys.dont_write_bytecode = True
import bodies, room, shot

FPS = 24
G = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)      # from our space to Bloodshot's
smooth, clouds = room.smooth, room.clouds


# ---- Forms ----------------------------------------------------------------------------------------------
def triangles(q):
    if q.shape[1] == 3: return q
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); return t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]


def normals(p, t):
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); n = np.zeros_like(p)
    for k in range(3):
        for c in range(3): n[:, c] += np.bincount(t[:, k], f[:, c], len(p))
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def form(m, toward, uv_by=(1, 1)):
    """A form with its normals looking outward: `toward` is a direction, or a function that gives one for every point."""
    p, t = m['p'], triangles(m['q']); n = normals(p, t); want = toward(p) if callable(toward) else np.array(toward, float)
    if ((n * want).sum(-1) > 0).mean() < 0.5: t, n = t[:, ::-1], -n
    return dict(p=p, t=t, n=n, uv=None if m.get('uv') is None else m['uv'] / np.array(uv_by, float), paint=m.get('paint'))


# ---- Pictures of surfaces -------------------------------------------------------------------------------
def to_srgb(c):
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)


def jpeg(a, quality=94):
    b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(b, 'JPEG', quality=quality, subsampling=0); return b.getvalue()


def slopes(h, sx, sy):
    """A height in metres, rows going down, as a picture of directions. `sx`, `sy`: metres from one point to the next."""
    gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * sx), -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * sy)
    n = np.stack([-gx, -gy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5


def surface(colour, height, rough, sx, sy):
    rough = np.clip(rough, 0.02, 1); return dict(colour=jpeg(to_srgb(colour)), normal=jpeg(slopes(height, sx, sy), 96), rough=jpeg(np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1), 95))


def lime():
    """The wall: its maps at twice the detail, with grains of sand and pores in the lime."""
    m = room.wall_maps(); k = 2; r = np.random.default_rng(31); up = lambda a: zoom(a, (k, k) + (1,) * (a.ndim - 2), order=1 if a.ndim == 3 else 3, mode='nearest', grid_mode=True)
    base = gaussian_filter(m['height'], 1.6); h, colour, wet = up(m['height'] - base), up(m['colour']), up(m['wet']).clip(0, 1); S = h.shape
    sand, fine = clouds(S, 7, r, octaves=3, rough=0.8), clouds(S, 22, r, octaves=4, rough=0.7); pores = smooth(1.1, 1.9, clouds(S, 9, r, octaves=2))
    h = h + 0.00022 * sand + 0.00045 * fine - 0.0011 * pores; colour = colour * (1 + 0.055 * sand + 0.05 * fine)[..., None] * (1 - 0.45 * pores)[..., None]
    # rain and feet have thrown the earth of the floor against the foot of the wall
    z = np.linspace(room.WALL[3], room.WALL[2], S[0])[:, None]; low = z + 0.035 * clouds(S, 75, r, octaves=5, rough=0.65); drops = smooth(0.95, 1.25, clouds(S, 11, r, octaves=3) - 5.5 * z.clip(0)) * smooth(0.45, 0.2, z)
    earth = np.maximum(0.92 * smooth(0.115, 0.012, low), 0.6 * drops).astype(np.float32); h = h + 0.0010 * earth * (1 + fine); wet = wet * (1 - 0.6 * earth); earth = earth[..., None]
    colour = colour * (1 - earth) + np.array([0.088, 0.064, 0.044]) * (1 + 0.25 * fine[..., None]) * earth
    form_ = form(room.wall(dict(m, height=base), step=0.005), (0, -1, 0)); form_['uv'][:, 1] = 1 - form_['uv'][:, 1]
    return form_, surface(colour, h, 0.92 - 0.42 * wet + 0.03 * fine, room.STEP / k, room.STEP / k)


WOOD = (2.4, 0.6)                                             # one picture of wood covers so many metres, along and across, then it repeats


def oak(dark, light, worn, seed):
    r = np.random.default_rng(seed); S = (1024, 4096); c = lambda size, stretch, **k: clouds(S, size, r, stretch=stretch, **k)
    a, b = c(56, (1, 18), octaves=5, rough=0.70), c(9, (1, 34), octaves=2, rough=0.8); spots = c(330, (1, 1.8), octaves=5, rough=0.65); check = smooth(0.95, 1.5, c(34, (1, 26), octaves=2)) * smooth(-0.3, 0.8, c(260, (1, 3), octaves=2))
    a, b = (x + 0.25 * y for x, y in ((a, c(24, (1, 5), octaves=3)), (b, c(5, (1, 9), octaves=2))))      # the grain is not ruled with a ruler
    grain = smooth(-0.9, 1.1, 0.65 * a + 0.45 * b)[..., None]; colour = np.array(dark) * (1 - grain) + np.array(light) * grain
    colour = colour * (0.45 + 0.55 * smooth(-0.9, 0.9, spots))[..., None] * (1 - 0.85 * check)[..., None]
    return surface(colour, 0.0010 * a + 0.00032 * b - 0.0030 * check, 0.62 - worn + 0.12 * spots.clip(-1, 1) + 0.2 * check, WOOD[0] / S[1], WOOD[1] / S[0])


def ground():
    """Trodden earth and stones, only as far as the camera sees them. Water stands in the low places and lies flat."""
    m = room.floor(step=0.012, level=-0.0045); W = len(np.unique(m['p'][:, 0])); P = m['p'].reshape(-1, W, 3); water = m['water'].reshape(-1, W); y = P[:, 0, 1]; x = P[0, :, 0]
    # it is trodden up a little against the wall, so the two never meet in a clean line
    heap = smooth(-0.13, 0.0, y)[:, None] * (0.022 + 0.014 * clouds(P.shape[:2], 22, np.random.default_rng(8), octaves=4, rough=0.6)).clip(0, 0.05); heap *= 1 - smooth(1.08, 1.24, x) * smooth(2.12, 1.96, x); P[..., 2] += heap;   # not before the door
    water = water * (heap < 0.004)
    rows, cols = (y > -1.9), (np.abs(x) < 2.75); P, water = P[rows][:, cols], water[rows][:, cols]; k = 8; r = np.random.default_rng(17)
    wet = smooth(0.80, 0.97, zoom(water, k, order=1, mode='nearest', grid_mode=True)); S = wet.shape
    a, b, c = clouds(S, 190, r, octaves=7, rough=0.66), clouds(S, 24, r, octaves=4, rough=0.75), clouds(S, 60, r, octaves=4)
    t = smooth(-1.0, 1.1, a)[..., None]; colour = (np.array([0.034, 0.025, 0.018]) * (1 - t) + np.array([0.150, 0.114, 0.082]) * t) * (1 + 0.16 * b)[..., None]; colour = colour * (1 - wet[..., None]) + np.array([0.014, 0.011, 0.008]) * wet[..., None]
    rough = (0.52 + 0.16 * c + 0.06 * b).clip(0.30, 0.85) * (1 - wet) + 0.045 * wet; height = (1 - wet) * (0.0034 * a + 0.0016 * b + 0.0020 * c + 0.0006 * clouds(S, 9, r, octaves=2, rough=0.8))
    f = room.sheet(P, room.v(1, 0, 0)); h, w = P.shape[:2]; f['uv'] = np.stack(np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h), -1).reshape(-1, 2)
    far = room.sheet(np.stack([*np.meshgrid([-3.4, 3.4], [-4.6, P[0, 0, 1]]), np.full((2, 2), -0.004)], -1).astype(float), room.v(1, 0, 0))
    # rows of the picture go with y, away from us: the slope across the rows turns round with them
    return form(f, (0, 0, 1)), surface(colour[::-1], height[::-1], rough[::-1], 0.012 / k, 0.012 / k), form(far, (0, 0, 1))


def housing():
    """The lantern: iron all round, open on one side. It lies round the flame at 0, 0, 0 and looks along y."""
    R, H, gap = 0.075, 0.20, 0.58; a = np.linspace(0, 2 * np.pi, 49); b = np.linspace(np.pi / 2 + gap, np.pi / 2 + 2 * np.pi - gap, 60); up = room.v(0, 0, 1)
    lid = lambda z: room.sheet(np.stack([np.stack([r * np.cos(a), r * np.sin(a), np.full_like(a, z)], 1) for r in (0.001, R)]), up)
    side = room.sheet(np.stack([np.stack([R * np.cos(b), R * np.sin(b), np.full_like(b, z)], 1) for z in (-H / 2, H / 2)]), up)
    return joined([form(lid(-H / 2), (0, 0, 1)), form(lid(H / 2), (0, 0, -1)), form(side, lambda p: -p * [1, 1, 0])])


def joined(parts):
    out, n = [], 0
    for m in parts: out.append(m['t'] + n); n += len(m['p'])
    return dict(p=np.concatenate([m['p'] for m in parts]), n=np.concatenate([m['n'] for m in parts]), t=np.concatenate(out), uv=None, paint=None)


# ---- One file for Bloodshot ------------------------------------------------------------------------------
def glb(file, parts):
    """parts: a list of (name, form, surface or None, plain colour, plain roughness)."""
    buf = bytearray(); doc = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], textures=[], images=[], accessors=[], bufferViews=[]); known = {}
    def view(b):
        buf.extend(b'\0' * (-len(buf) % 4)); doc['bufferViews'].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(b))); buf.extend(b); return len(doc['bufferViews']) - 1
    def numbers(a, kind, code):
        d = dict(bufferView=view(a.tobytes()), componentType=code, count=a.size if kind == 'SCALAR' else len(a), type=kind)
        if kind == 'VEC3': d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        doc['accessors'].append(d); return len(doc['accessors']) - 1
    def picture(b):
        doc['images'].append(dict(bufferView=view(b), mimeType='image/jpeg')); doc['textures'].append(dict(source=len(doc['images']) - 1)); return dict(index=len(doc['textures']) - 1)
    for name, m, s, colour, rough in parts:
        key = id(s) if s else (colour, rough)
        if key not in known:
            pbr = dict(roughnessFactor=1.0 if s else rough, metallicFactor=1.0 if s else 0.0); mat = dict(name=name, pbrMetallicRoughness=pbr)
            if s: pbr['baseColorTexture'] = picture(s['colour']); pbr['metallicRoughnessTexture'] = picture(s['rough']); mat['normalTexture'] = picture(s['normal'])
            else: pbr['baseColorFactor'] = [*colour, 1.0]
            doc['materials'].append(mat); known[key] = len(doc['materials']) - 1
        at = dict(POSITION=numbers((m['p'] @ G.T).astype('<f4'), 'VEC3', 5126), NORMAL=numbers((m['n'] @ G.T).astype('<f4'), 'VEC3', 5126))
        if s: at['TEXCOORD_0'] = numbers(m['uv'].astype('<f4'), 'VEC2', 5126)
        if m['paint'] is not None: at['COLOR_0'] = numbers(np.repeat(m['paint'][:, None], 3, 1).astype('<f4'), 'VEC3', 5126)
        doc['meshes'].append(dict(name=name, primitives=[dict(attributes=at, indices=numbers(m['t'].astype('<u4'), 'SCALAR', 5125), material=known[key])]))
        doc['nodes'].append(dict(mesh=len(doc['meshes']) - 1)); doc['scenes'][0]['nodes'].append(len(doc['nodes']) - 1)
    buf.extend(b'\0' * (-len(buf) % 4)); doc['buffers'] = [dict(byteLength=len(buf))]; doc = {k: x for k, x in doc.items() if x != []}
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(file, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942)); f.write(buf)
    print(os.path.basename(file), len(parts), 'forms', sum(len(m['t']) for _, m, *_ in parts), 'triangles', round(os.path.getsize(file) / 1e6), 'MB', flush=True)


def the_set():
    wall, plaster = lime(); near, earth, far = ground(); old, table, bowl = oak((0.016, 0.012, 0.009), (0.185, 0.130, 0.088), 0.0, 1), oak((0.042, 0.026, 0.015), (0.250, 0.155, 0.088), 0.16, 2), oak((0.090, 0.054, 0.030), (0.350, 0.225, 0.128), 0.12, 3)
    parts = [('wall', wall, plaster, None, None), ('floor', near, earth, None, None), ('floor behind us', far, None, (0.06, 0.047, 0.035), 0.5)]
    def wood(m, s, name):
        c = m['p'].mean(0); d = m['p'][-1] - m['p'][-2]; d = d / np.linalg.norm(d); m = dict(m, paint=1 - 0.94 * m['split'] if 'split' in m else None)
        parts.append((name, form(m, lambda p: (p - c) - np.outer((p - c) @ d, d), WOOD), s, None, None))
    for k, m in room.furniture().items(): wood(m, table if k.split()[0] in ('table', 'apron', 'leg') else old, k)
    wood(room.spoon(), table, 'spoon'); m = room.bowl(); mid = np.array([m['p'][:, 0].mean(), m['p'][:, 1].mean(), 0.83])
    parts.append(('bowl', form(m, lambda p: np.where(np.arange(len(p))[:, None] < len(p) // 2, p - mid, mid - p), WOOD), bowl, None, None))
    yard = room.sheet(np.stack([*np.meshgrid([0.2, 3.0], [0.11, 1.7]), np.full((2, 2), -0.006)], -1).astype(float), room.v(1, 0, 0)); parts.append(('yard', form(yard, (0, 0, 1)), None, (0.012, 0.012, 0.012), 0.35))
    parts.append(('lantern', housing(), None, (0.05, 0.045, 0.04), 0.8)); return parts          # has to be the last one


def the_bodies():
    """Every body that is needed once; the wolf once for every picture in which he turns his head. Also: which one belongs to which picture."""
    dark = ((0.012, 0.010, 0.009), 0.8); seen, parts, which = {}, [], []
    for f in range(round(shot.SECONDS * FPS)):
        t = f / FPS; key = (shot.swing(t), round(shot.head(t), 5) if shot.swing(t) == 3 else 0)
        if key not in seen: seen[key] = len(parts); parts.append((f'body {key}', joined([dict(p=p, t=q, n=normals(p, q)) for p, q in shot.who(t)]), None, *dark))
        which.append(seen[key])
    eye = np.array(shot.CAMERA['at']); near = [(eye + 0.36 * (p + np.array(shot.SHOULDER) - eye), q) for p, q in room.shoulder()]
    parts.append(('shoulder', joined([dict(p=p, t=q, n=normals(p, q)) for p, q in near]), None, *dark)); return parts, which


def sinks(t):
    """At the start, and between the second and the third swing, the lamp hangs on our side and would light the smoke before
    the camera. There its flame sinks, so that it is dark while he changes."""
    return 1 - 0.95 * max(smooth(0.30, 0.04, t), smooth(2.20, 2.42, t) * smooth(2.96, 2.70, t))


def rows(which):
    """For every picture: the flame (3), how bright (1), the lantern turned (9), the body turned and moved (12), which body."""
    out = []
    for f, w in enumerate(which):
        t = f / FPS; angle, at, bright = shot.lantern(t); aim = room.unit(np.array([-0.10 - at[0], -at[1], 0.95])); tilt = room.unit(np.array([0.55, 0.0, 0.84]))
        up = room.unit(np.array([0, 0, 1.0]) - aim[2] * aim); case = G @ room.turn(tilt, angle) @ np.stack([np.cross(aim, up), aim, up], 1) @ G.T
        A, c = shot.stand(t); A = G @ A @ G.T; out.append([*(G @ at), bright * sinks(t), *case.T.ravel(), *A.T.ravel(), *(G @ c), w])
    return np.array(out, '<f4')


if __name__ == '__main__':
    to = sys.argv[1]; os.makedirs(to, exist_ok=True); parts, which = the_bodies(); glb(os.path.join(to, 'bodies.glb'), parts); rows(which).tofile(os.path.join(to, 'shot.bin'))
    glb(os.path.join(to, 'set.glb'), the_set())
