"""One ink picture: solid black first, then strokes along the forms, then light scratched out, then the one red thing."""
import numpy as np
from scipy.ndimage import gaussian_filter, sobel, binary_dilation
from skimage.measure import find_contours
import forms, room, shot
from pen import PAPER, INK, Field, Sheet, Stock, at, swell

RED = (0.700, 0.105, 0.070)
SWELL = swell(9, np.random.default_rng(1), 0.2, 0.7)
K = {k: i for i, k in enumerate(forms.KINDS)}
smooth, unit = room.smooth, room.unit


def on_screen(eye, b, run):
    """The way `run` goes at each point, as seen in the picture."""
    q = b['pos'] - eye.at.astype(np.float32); A = eye.axes.astype(np.float32); z = np.maximum(np.einsum('hwk,k->hw', q, A[2]), 0.05); rz = np.einsum('hwk,k->hw', run, A[2])
    x, y = np.einsum('hwk,k->hw', q, A[0]) / z, np.einsum('hwk,k->hw', q, A[1]) / z
    d = np.stack([np.einsum('hwk,k->hw', run, A[0]) - x * rz, -(np.einsum('hwk,k->hw', run, A[1]) - y * rz)], -1); return d / np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-6)[..., None]


def round_the_lumps(h, metres, lean, pull=0.35):
    """Strokes on a rough wall go round its lumps, and lean one way where it is flat."""
    g = gaussian_filter(h, metres / room.STEP); gx, gy = sobel(g, 1), sobel(g, 0); s = np.hypot(gx, gy); s = s / (np.percentile(s, 80) + 1e-9)
    d = np.stack([-gy, gx], -1) / np.maximum(np.hypot(gx, gy), 1e-9)[..., None]; L = np.array([np.cos(lean), np.sin(lean)]); sign = np.sign(d @ L); sign[sign == 0] = 1
    d = d * sign[..., None] * np.clip(s, 0, 1)[..., None] + L * pull; d = np.stack([gaussian_filter(d[..., 0], 5), gaussian_filter(d[..., 1], 5)], -1); return d / np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-6)[..., None]


class House:
    """What stays the same from drawing to drawing."""
    def __init__(self, size=(1920, 1080), camera=None, extra=(), table=True, pen=None, laid=True):
        c = camera or shot.CAMERA; self.eye = forms.Eye(size, c['at'], c['to'], c['wide']); self.maps, self.forms = forms.house(extra, table, laid); b = self.b = forms.lay(self.eye, self.forms)
        x, z = b['pos'][..., 0], b['pos'][..., 2]; wall, ground = b['kind'] == K['wall'], b['kind'] == K['floor']; self.wall, self.ground = wall, ground
        way = on_screen(self.eye, b, b['run'])
        lumps = round_the_lumps(self.maps['height'], 0.030, -0.62)
        on = np.stack([room.look_up(lumps[..., i], x, z) for i in (0, 1)], -1); on /= np.maximum(np.hypot(on[..., 0], on[..., 1]), 1e-6)[..., None]; way[wall] = on[wall]
        # on the ground the strokes lie flat and give way round the stones
        n = b['nor']; flat = np.stack([np.ones_like(x), 1.6 * n[..., 0].clip(-0.4, 0.4)], -1); flat /= np.hypot(flat[..., 0], flat[..., 1])[..., None]; way[ground] = flat[ground]
        self.way = way.astype(np.float32)
        lum = self.maps['colour'].mean(-1); self.lime = np.where(wall, (room.look_up(lum, x, z) / 0.60).clip(0, 1.15), 1.0).astype(np.float32)
        self.crack = np.where(wall, room.look_up(self.maps['crack'], x, z), 0); self.off = np.where(wall, room.look_up(self.maps['off'], x, z), 0)
        self.scale = pen or size[0] / 1920                      # how thick the pen is: 1 on a picture 1920 wide
        # the edges of the forms: where one ends in front of another
        self.edges = []
        for i in np.unique(b['id']):
            if i == 0 or b['kind'][b['id'] == i][0] in (K['rim'], K['hollow']): continue     # the rim of the bowl is a bright line, not a black one
            m = np.pad((b['id'] == i).astype(np.float32), 1)
            for c in find_contours(gaussian_filter(m, 0.8), 0.5):
                c = c[:, ::-1] - 1
                if len(c) > 25: self.edges.append((i, c))
        s = self.scale; k = b['kind']; f = Field(self.way, b['id'], np.random.default_rng(11)); n = lambda x: int(x * size[0] * size[1] / 1920 / 1080 / s ** 1.2) + 20; W = lambda *x: tuple(q * s for q in x); wood = k == K['timber']
        self.stock = dict(
            wall=Stock(f, wall, n(2300), W(26, 105), W(1.0, 4.6), soft=5 * s),
            wall_across=Stock(f, wall, n(1500), W(22, 74), W(0.8, 3.0), levels=(0.50, 0.62, 0.74, 0.86), turn=1.02, crossing=True, soft=6 * s),
            wood=Stock(f, wood, n(900), W(50, 260), W(1.0, 4.2), soft=4 * s, jitter=0.018, bend=0.0015),
            wood_light=Stock(f, wood, n(700), W(40, 260), W(0.6, 2.8), light=True, levels=(0.06, 0.11, 0.17, 0.25, 0.35, 0.47, 0.60), margin=0.03, soft=4 * s, jitter=0.014, bend=0.0012),
            ground=Stock(f, ground, n(500), W(40, 190), W(1.0, 4.4), levels=(0.2, 0.4, 0.6, 0.8), soft=4 * s, jitter=0.03, bend=0.003),
            ground_light=Stock(f, ground, n(500), W(24, 150), W(0.7, 3.0), light=True, levels=(0.09, 0.16, 0.25, 0.36, 0.48, 0.62), margin=0.04, soft=3.5 * s, jitter=0.03, bend=0.003),
            bowl=Stock(f, (k == K['bowl']) | (k == K['rim']) | (k == K['hollow']), n(200), W(20, 90), W(0.9, 3.4), soft=3 * s),
            rag=Stock(f, k == K['rag'], n(160), W(20, 130), W(0.7, 3.0), soft=2.5 * s, jitter=0.03, bend=0.004))
        r = np.random.default_rng(12); H, V = b['kind'].shape; cloud = lambda cell, blur, q=1: gaussian_filter(r.normal(size=(H // cell + 1, V // (cell * q) + 1)), blur).repeat(cell, 0).repeat(cell * q, 1)[:H, :V]
        self.rough = cloud(4, 1.6) * 0.16; self.grainy = 0.3 + 1.7 * smooth(0.0, 1.0, cloud(8, 5) * 9); self.broken = smooth(-0.10, 0.80, cloud(3, 1.5, 4) * 5)


def pieces(c, r, long=(40, 190), gap=(0, 26)):
    """A long edge as the hand draws it: in pieces, lifted now and then."""
    i = 0
    while i < len(c) - 12:
        n = int(r.uniform(*long)); yield c[i:i + n]; i += n + int(max(0, r.uniform(*gap)))


def strands(parts):
    """The hairs of a body as lines of three points."""
    out = []
    for p, t in parts:
        if len(p) * 3 == len(t) * 5 and len(p) % 5 == 0:
            a = p.reshape(5, -1, 3); out.append(np.stack([(a[0] + a[1]) / 2, (a[2] + a[3]) / 2, a[4]], 1))
    return np.concatenate(out) if out else np.zeros((0, 3, 3))


def on_wall(p, lamp):
    """Where a point throws its shadow on the wall."""
    k = -lamp[1] / (p[..., 1:2] - lamp[1]); return lamp + (p - lamp) * k


def outline(S, house, light_at, r, widest):
    """Edges of the forms: heavy on the dark side, gone on the lit side."""
    s = house.scale; dark = gaussian_filter(1 - light_at, 5 * s); lines, widths = [], []; f = np.random.default_rng(13)
    for i, c in house.edges:
        for q in pieces(c, f, (50, 230)):
            b = swell(len(q), f, 0.12, 0.15); q = np.stack([gaussian_filter(q[:, k], 2.5 * s) for k in (0, 1)], 1) + r.normal(0, 0.4 * s, 2); k = gaussian_filter(at(dark, q), 4)
            w = widest * s * ((k - 0.30) / 0.6).clip(0, 1) ** 1.2 * b; lines.append(q[::2]); widths.append(w[::2])
    S.strokes(lines, widths)


def curves(p, k=9):
    """Hairs of three points as bent lines."""
    u = np.linspace(0, 1, k)[None, :, None]; return (1 - u) ** 2 * p[:, 0:1] + 2 * u * (1 - u) * p[:, 1:2] + u * u * p[:, 2:3]


def fur(S, house, him, lamp, seen, lit, r):
    """The hairs of his shadow. At the edge each one is a stroke that starts in the black and thins out in the light;
    on the back and the shoulders some are scratched out of the black. Every hair keeps its own place and weight."""
    h = strands(him); s, eye, wall = house.scale, house.eye, house.wall
    if not len(h): return
    H, V = seen.shape; f = np.random.default_rng(14); n = len(h); chance, long, weight, luck = f.random(n), f.uniform(0.9, 1.5, n), f.uniform(0.6, 1.2, n), f.random((n, 2))
    p = eye.see(on_wall(h.reshape(-1, 3), lamp))[:, :2].reshape(-1, 3, 2); ok = ((p > 2) & (p < np.array([V, H]) - 3)).all((1, 2)); p, chance, long, weight, luck = p[ok], chance[ok], long[ok], weight[ok], luck[ok]
    if not len(p): return
    light = np.where(wall, seen, 0); tip = at(light, p[:, 2]); e = (tip > 0.35) & (at(gaussian_filter(light, 9 * s), p[:, 0]) < 0.62); keep = e & (chance < 7000 / max(1, e.sum()))
    q = p[keep]; q = q[:, 0:1] + (q - q[:, 0:1]) * long[keep, None, None]; q = q + r.normal(0, 0.7 * s, (len(q), 1, 2)) * np.array([0, 1, 1])[None, :, None]; L = np.hypot(*(q[:, 2] - q[:, 0]).T)
    S.strokes(list(curves(q)), list(np.clip(L * 0.16, 1.2 * s, 5.0 * s)[:, None] * (1 - np.linspace(0, 1, 9)[None]) ** 0.75 * weight[keep, None]))
    blur = gaussian_filter(np.where(wall, seen, 1), 16 * s); out = np.stack([sobel(blur, 1), sobel(blur, 0)], -1); out /= np.maximum(np.hypot(out[..., 0], out[..., 1]), 1e-6)[..., None]
    deep = at(gaussian_filter(light, 13 * s), p[:, 0]); up = at(out @ np.array([-0.45, -0.89]), p[:, 0])                       # only where the hair looks up into the light
    e = (deep > 0.02) & (deep < 0.27) & (tip < 0.03) & (at(lit, p[:, 0]) > 0.12) & (up > luck[:, 0]) & (at(house.grainy, p[:, 0]) > 0.2 + 1.8 * luck[:, 1]); keep = e & (chance < 330 / max(1, e.sum()))
    q = p[keep] + r.normal(0, 0.5 * s, (int(keep.sum()), 1, 2)); S.strokes(list(curves(q)), list((0.2 + 1.35 * weight[keep, None]) * s * SWELL[None]), PAPER)


class Shoulder:
    """He himself: only a dark shoulder at the edge of the picture, with the light of the wall caught in his hair."""
    def __init__(self, parts, where, eye, light_from):
        b = dict(depth=np.full((eye.h, eye.w), 1e9), tri=None, nor=np.zeros((eye.h, eye.w, 3), np.float32), pos=np.zeros((eye.h, eye.w, 3), np.float32))
        parts = [(p + np.array(where), t) for p, t in parts]
        for p, t in parts:
            if len(p) * 3 != len(t) * 5: forms.fill(b, eye, p, t, dict(nor=forms.normals(p, t).astype(np.float32), pos=p.astype(np.float32)))
        self.solid = b['depth'] < 1e8; self.nor, self.pos = b['nor'], b['pos']; h = strands(parts); p = eye.see(h.reshape(-1, 3)); z = p[:, 2].reshape(-1, 3); p = p[:, :2].reshape(-1, 3, 2)
        ok = (z.min(1) > 0.1) & (p[..., 0] > 1).all(1) & (p[..., 1] > 1).all(1) & (p[..., 0] < eye.w - 2).all(1) & (p[..., 1] < eye.h - 2).all(1); ok &= z[:, 0] < at(b['depth'], p[:, 0]) + 0.02
        d = unit(np.array(light_from) - h[:, 0]); out = unit(h[:, 2] - h[:, 0]); n = at(self.nor, p[:, 0]); view = unit(eye.at - h[:, 0])
        rim = (1 - np.abs((n * view).sum(1))).clip(0, 1) ** 2.0 * ((n * d).sum(1) * 0.75 + 0.45).clip(0, 1); self.p, self.rim = p[ok], rim[ok]

    def draw(self, S, r, s, bright):
        S.blot(gaussian_filter(self.solid.astype(np.float32), 0.8)); f = np.random.default_rng(15); n = len(self.p); chance, weight, luck = f.random(n), f.uniform(0, 1, n), f.uniform(0.10, 1.1, n); p = self.p + r.normal(0, 0.5 * s, (n, 1, 2))
        k = chance < 9000 / n; L = np.hypot(*(p[k, 2] - p[k, 0]).T); S.strokes(list(curves(p[k])), list(np.clip(L * 0.13, 1.4 * s, 5 * s)[:, None] * SWELL[None]))
        e = self.rim * bright > luck; k = e & (chance < 3000 / max(1, e.sum())); S.strokes(list(curves(p[k])), list((0.8 + 1.7 * weight[k, None]) * s * SWELL[None]), PAPER)


def picture(house, t, number=0, moon=0.0, lamp=None, shoulder=None, pool=(1.75, 3.0, 0.80)):
    """The drawing for second t. `number` tells one drawing of the film from the next: the hand is never twice the same."""
    r = np.random.default_rng(1000 + number); e, b, s = house.eye, house.b, house.scale; h, w = b['kind'].shape; S = Sheet(w, h); stock = house.stock
    angle, where, bright = lamp or shot.lantern(t); him = shot.body(t); wall, ground, wood, bowl, rim, hollow, red = house.wall, house.ground, *(b['kind'] == K[q] for q in ('timber', 'bowl', 'rim', 'hollow', 'rag'))
    lit, seen = forms.light(b, where, bright, pool, angle, him, 2.4); lit = np.where(b['kind'] == 0, 0, lit) / 0.86; seen = np.where(wall, gaussian_filter(seen, 1.3 * s), seen); full = seen > 0.5
    # how light each place is: lamp, lime, the lie of the surface; then bent so that most of it falls to black
    tone = lit * house.lime * np.where(wall, 1.0, np.where(wood, 0.40, 0.62)); relief = np.where(wall, lit / np.maximum(gaussian_filter(lit, 26 * s), 1e-3), 1); tone *= np.where(wall, relief.clip(0.6, 1.3) ** 1.5, 1)
    tone += 0.95 * gaussian_filter(1 - np.where(wall, seen, 1), 30 * s) * (wall & full) * smooth(0.02, 0.16, lit)     # the wall is left lighter close to his shadow, so that it stands out
    T = tone * np.where(wall, smooth(0.15, 0.85, seen), seen); dark = 1 - smooth(0.10, 0.86, T)                          # 1 black, 0 bare paper
    solid = gaussian_filter((T + house.rough * T.clip(0, 0.25) < 0.150).astype(np.float32), 0.7); S.blot(np.where(wall & ~full, 1.0, np.where(bowl | rim, 0.0, np.where(hollow, 1.0, solid))))
    # 1. along the forms, and across them where it gets deep
    stock['wall'].lay(S, np.where(full, dark, 0), r); stock['wood'].lay(S, dark, r); stock['ground'].lay(S, dark, r); stock['wall_across'].lay(S, np.where(full, dark, 0), r)
    stock['bowl'].lay(S, np.where(bowl, 1 - (0.10 * bright + (0.40 + 2.4 * tone) * seen).clip(0, 0.92), np.where(rim, 1 - (0.10 * bright + 0.88 * seen).clip(0, 0.95), np.where(hollow, 1 - (0.9 * (tone * seen - 0.14)).clip(0, 0.30), 0))), r)
    # 2. his shadow has fur; the wall is old, with cracks, and holes where the lime has come off
    fur(S, house, him, where, seen, lit, r); S.blot(np.where(wall & (T > 0.15), (house.crack * 1.6).clip(0, 1), 0))
    outline(S, house, T.clip(0, 1), r, 7.0)
    # 3. light scratched out of the black: an arris that faces the lamp, the grain of the wood
    face = np.where(wood, lit * seen, 0); rim = gaussian_filter(face, 1.0) - gaussian_filter(face, 6 * s)
    stock['wood_light'].lay(S, np.where(T < 0.55, (0.11 * tone * house.grainy ** 1.6 + 2.6 * rim.clip(0, 1)).clip(0, 0.8), 0) * (bright > 0.02), r)
    # 4. the wet floor gives the wall back, broken by the stones; the moon comes in under the door
    ray = b['pos'] - e.at.astype(np.float32); k = -b['pos'][..., 1] / np.maximum(ray[..., 1], 1e-3); hit = np.stack([b['pos'][..., 0] + ray[..., 0] * k, np.zeros_like(k), np.abs(ray[..., 2]) * k], -1)
    m = e.see(hit[ground].astype(float))[:, :2]; back = np.zeros((h, w), np.float32); back[ground] = at(gaussian_filter(np.where(wall, T, 0), 3 * s), m) * (m[:, 1] > 0); x, y = b['pos'][..., 0], b['pos'][..., 1]
    glint = 0.62 * (back.clip(0, 1) * 1.15 - 0.25).clip(0) * house.broken * smooth(0.95, 0.15, -y) + 0.45 * (T * 1.2).clip(0, 1)
    under = (x > room.DOOR[0] + 0.02) & (x < room.DOOR[1] - 0.02); far = -y + 0.10 * house.rough; glint = np.maximum(glint, moon * under * (1.15 * smooth(0.10, 0.02, far) + 0.55 * smooth(0.55, 0.06, far)))
    stock['ground_light'].lay(S, np.where(ground, glint, 0).clip(0, 0.9), r)
    # 5. the one red thing
    if red.any() and bright > 0.02:
        S.blot(gaussian_filter(red.astype(np.float32), 0.7) * smooth(0.01, 0.12, gaussian_filter(lit, 8 * s)), RED); stock['rag'].lay(S, np.where(red, 0.04 + (0.90 - 2.3 * lit * seen).clip(0.04, 0.34), 0), r)
    if shoulder is not None: shoulder.draw(S, r, s, bright)
    return S.a
