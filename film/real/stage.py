"""A scene of the ink film on a real stage: the same forms, the same flame and the same eye, but the light is followed ray by ray (Blender's Cycles).

`Stage(first)` takes the scene of one second to know how everything lies on itself, `picture(scene)` gives the light of any other second as numbers.
"""
import os, sys
from functools import lru_cache
import numpy as np
import bpy
from mathutils import Matrix
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'ink'), os.path.join(HERE, '..', 'forms')]
import body
from solid import normals, smooth, unit
from stuff import MADE, stuff

FIRE = (1.0, 0.47, 0.165)


@lru_cache(None)
def seams():
    """Where every corner of the body's faces lies in the picture of its skin."""
    at, faces, g = [], [], None
    for l in open(os.path.join(body.DATA, '3dobjs', 'base.obj')):
        if l[:3] == 'vt ': at.append([float(x) for x in l.split()[1:3]])
        elif l[:2] == 'g ': g = l.split()[1]
        elif l[:2] == 'f ' and g == 'body': q = [x.split('/') for x in l.split()[1:5]]; faces.append([(int(a), int(b)) for a, b in (x[:2] for x in q)])
    return np.array(at), np.array([[c[0] - 1 for c in f + f[-1:] * (4 - len(f))] for f in faces]), np.array([[c[1] - 1 for c in f + f[-1:] * (4 - len(f))] for f in faces])


@lru_cache(None)
def working():
    """How much each point of the body belongs to a hand, a forearm or a foot: there the skin is worn."""
    names, W = body.bones()[0], body.bones()[-1]; k = [i for i, b in enumerate(names) if b.split('.')[0].rstrip('0123456789-') in ('wrist', 'finger', 'metacarpal', 'lowerarm', 'foot', 'toe')]; return np.asarray(W[:, k].sum(1)).ravel()


def along_grain(p, run, t):
    """Wood lies along its grain: x runs with it. A board is longest that way, and every board of a thing is one for itself; where a piece is not long, the strokes of the ink film know. What is turned on a lathe comes out of a block that lies across."""
    t = np.asarray(t); many, piece = connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(p),) * 2)); out = np.zeros_like(p, dtype=float)
    for k in range(many):
        on = piece == k; q, m = p[on], run[on]; w, V = np.linalg.eigh(np.cov((q - q.mean(0)).T) if len(q) > 3 else np.eye(3)); m = m * np.where((m @ m[0])[:, None] < 0, -1, 1); round_ = np.linalg.norm(run[on].mean(0)) < 0.2; a = V[:, 2] if w[2] > 6 * w[1] else np.array((1.0, 0, 0)) if round_ else unit(m.mean(0)); b = unit(np.cross(a, (0.31, 0.22, 0.93) if abs(a[2]) < 0.9 else (1.0, 0.1, 0))); out[on] = q @ np.stack([a, b, np.cross(a, b)]).T + np.array((1.9, 0.37, 0.53)) * k
    return out


def lies(f): return along_grain(f['p'], f['run'], f['t']) if f['kind'] == 'wood' or 'roof' in f.get('name', '') else f['p']


class Stage:
    def __init__(self, first, size=(1280, 720), samples=64, fire=60.0, night=0.0006, stop=4.0, fill=()):
        """`fire`: watts for a lamp of the ink film with the power 1. `night`: the blue that is everywhere. `stop`: how wide the lens is open. `fill`: weak wide lights, each as (from, to, metres wide, watts, colour): what comes back from walls that are not in the picture."""
        self.size, self.fire, self.stop, self.fill, self.lies, self.kin = size, fire, stop, fill, {}, {}; bpy.ops.wm.read_factory_settings(use_empty=True); MADE.clear(); s = self.s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02
        c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.max_bounces = 8; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 3.0; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = 1.0; s.render.use_persistent_data = False
        s.render.fps = 24; s.render.use_motion_blur = True; s.render.motion_blur_shutter = 0.5; s.render.resolution_x, s.render.resolution_y = size; s.render.film_transparent = False; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'
        w = s.world = bpy.data.worlds.new('night'); w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (0.30, 0.42, 0.62, 1); b.inputs[1].default_value = night
        for f in first['forms']: self.lies.setdefault(self._key(f), lies(f))

    @staticmethod
    def _key(f): return f.get('name', f['kind']), len(f['p'])

    def _put(self, o, f): self.s.collection.objects.link(o); o.visible_camera = f.get('seen', True); o.visible_shadow = f.get('casts', True) and f['kind'] not in ('flame', 'sky'); o.visible_diffuse = f['kind'] != 'flame'; return o

    def _form(self, f):
        name, kind, p, t = f.get('name', f['kind']), f['kind'], np.asarray(f['p'], np.float32), np.asarray(f['t'], np.int32); m = bpy.data.meshes.new(name); uv = None
        if kind == 'skin' and name.endswith(' skin') and name.split()[0] != 'hen':            # a body: its own faces, not our triangles, so that it can be made finer
            at, P, U = seams(); own = np.unique(P); new = np.full(own.max() + 1, -1); new[own] = np.arange(len(own)); q = new[P]; there = {tuple(sorted(x)) for x in t.tolist()}; ok = np.array([tuple(sorted(x[:3])) in there for x in q.tolist()]); faces, uv = q[ok].astype(np.int32), at[U[ok]]; hard = working()[own]
        else: faces = t
        k = faces.shape[1]; m.vertices.add(len(p)); m.vertices.foreach_set('co', p.ravel()); m.loops.add(faces.size); m.loops.foreach_set('vertex_index', faces.ravel()); m.polygons.add(len(faces)); m.polygons.foreach_set('loop_start', np.arange(0, faces.size, k, dtype=np.int32)); m.update(calc_edges=True)
        m.polygons.foreach_set('use_smooth', np.ones(len(faces), bool)); own_place = self.lies.setdefault(self._key(f), lies(f)); a = m.attributes.new('co', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', (own_place + 7.3 * (sum(map(ord, name)) % 13)).astype(np.float32).ravel())
        h = np.broadcast_to(np.asarray(f.get('shade', 1), np.float32), len(p)); usual = float(np.median(h)); a = m.attributes.new('shade', 'FLOAT', 'POINT'); a.data.foreach_set('value', (h if kind in ('eye', 'sky') else np.clip(h / usual, 0.05, 1.8) ** 0.6 if usual > 0 else np.ones(len(p))).astype(np.float32).ravel())
        if kind == 'feather': h = np.zeros(len(p), np.float32); h[np.unique(f.get('hem', np.zeros(0, int)))] = 1; m.attributes.new('rim', 'FLOAT', 'POINT').data.foreach_set('value', h)
        if uv is not None: m.attributes.new('worked', 'FLOAT', 'POINT').data.foreach_set('value', hard.astype(np.float32))
        if uv is not None: m.uv_layers.new(name='uv').data.foreach_set('uv', uv.astype(np.float32).ravel())
        m.materials.append(stuff(name, kind)); o = self._put(bpy.data.objects.new(name, m), f)
        if uv is not None: d = o.modifiers.new('finer', 'SUBSURF'); d.levels = d.render_levels = 2
        elif kind in ('wood', 'metal', 'horn', 'lime', 'leather') and hasattr(m, 'set_sharp_from_angle'): m.set_sharp_from_angle(angle=0.7)
        if 'speed' in f: a = m.attributes.new('velocity', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', f['speed'].astype(np.float32).ravel())
        if len(f.get('hairs', ())): self._hairs(f, name, kind)
        if kind == 'feather' and len(f.get('hem', ())): self._barbs(f, name)

    def _hairs(self, f, name, kind, more=9, thin=0.000055):
        """Every hair of the ink film stands for a small lock of real ones. Far away they are fewer and thicker, or they would glitter."""
        H = np.asarray(f['hairs'], float); n, k = H.shape[:2]; e = self.eye; z = max(float(np.median((H[:, 0] - e.at) @ e.axes[2])), 0.1); thick = max(thin, 0.11 * z / e.k); many = max(1, round((5 if 'brows' in name else 5 * more if kind == 'hair' else more if kind == 'fur' else 3) * thin / thick)); r = np.random.default_rng(len(H)); root = np.repeat(H, many, 0); loose = 0.0007 if 'brows' in name else 0.0024; size = np.linalg.norm(H[:, -1] - H[:, 0], axis=1).mean(); s = np.linspace(0, 1, k)[None, :, None]
        off = r.normal(0, loose, (len(root), 1, 3)); part = r.normal(0, 0.10 * size, (len(root), 1, 3)); P = root + off + part * s ** 1.5; P = P[:, 0:1] + (P - P[:, 0:1]) * r.uniform(0.55, 1.25, (len(root), 1, 1)); self._curves(P, name + ' hairs', stuff(name + ' hairs', kind), thick, f)

    def _beard(self, f, skin, name, many=70000, reach=0.0085, long=0.017, thin=0.00006):
        """A beard grows out of the skin itself, wherever the beard of the ink film lies on it, and thins out towards its edge."""
        H, p, t = np.asarray(f['hairs'], float), np.asarray(skin['p'], float), np.asarray(skin['t']); tree = cKDTree(H[:, 0]); e = self.eye; thick = max(thin, 0.11 * max(float(np.median((H[:, 0] - e.at) @ e.axes[2])), 0.1) / e.k); r = np.random.default_rng(5)
        if name not in self.kin:                # where each hair stands is found once, so that it stays there
            m = p[t].mean(1); size = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1) * smooth(1.0, 0.45, tree.query(m)[0] / reach); of = r.choice(len(t), many, p=size / size.sum()); a = r.dirichlet((1, 1, 1), many); self.kin[name] = of, a, tree.query((p[t[of]] * a[..., None]).sum(1), 5)[1]
        of, a, near = (x[:max(400, round(many * thin / thick))] for x in self.kin[name]); n = len(of); out = unit((normals(p, t)[t[of]] * a[..., None]).sum(1)); lie = unit((H[near, -1] - H[near, 0]).mean(1) + r.normal(0, 0.0012, (n, 3))); root = (p[t[of]] * a[..., None]).sum(1) - out * 0.0004; L = long * r.uniform(0.35, 1.15, (n, 1)); s = np.linspace(0, 1, 5)
        d = [unit(out * w + lie * (1 - w * 0.6) + r.normal(0, 0.10, (n, 3))) for w in (1.0, 0.65, 0.35, 0.15)]; self._curves(np.stack([root] + [root + sum(d[:k + 1]) * L / 4 for k in range(4)], 1), name + ' hairs', stuff(name + ' hairs', 'hair'), thick, f)

    def _coat(self, f, name, many=110000, long=0.085, thin=0.00012):
        """The fur of the beast. The pen draws it, here it has to grow: along the strokes, longest on the neck and the back."""
        p, t, run = np.asarray(f['p'], float), np.asarray(f['t']), np.asarray(f['run'], float); e = self.eye; thick = max(thin, 0.11 * max(float(np.median((p - e.at) @ e.axes[2])), 0.1) / e.k); r = np.random.default_rng(8)
        if name not in self.kin: size = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); self.kin[name] = r.choice(len(t), many, p=size / size.sum()), r.dirichlet((1, 1, 1), many)
        of, a = (x[:max(6000, round(many * thin / thick))] for x in self.kin[name]); n = len(of); at = lambda x: (x[t[of]] * a[..., None]).sum(1); out, lie, root = unit(at(normals(p, t))), unit(at(run) + r.normal(0, 0.16, (n, 3))), at(p); L = long * (0.45 + 0.75 * smooth(-0.2, 0.9, out[:, 2:3])) * r.uniform(0.5, 1.2, (n, 1))
        d = [unit(out * w + lie * (1 - 0.5 * w) + (0, 0, -0.25 * (1 - w)) + r.normal(0, 0.08, (n, 3))) for w in (0.75, 0.45, 0.25, 0.10)]; self._curves(np.stack([root - out * 0.002] + [root + sum(d[:k + 1]) * L / 4 for k in range(4)], 1), name + ' hairs', stuff('beast fur', 'fur'), thick, f)

    def _barbs(self, f, name, many=10):
        """The edge of a feather is not cut: single barbs stand out of it."""
        a, b = np.repeat(np.asarray(f['hem']), many, 0).T; r = np.random.default_rng(len(a)); n = len(a); u = r.random((n, 1)); root = f['p'][a] * (1 - u) + f['p'][b] * u; d = unit(f['run'][a] * (1 - u) + f['run'][b] * u + r.normal(0, 0.16, (n, 3))); s = np.linspace(-0.5, 1, 4)[None, :, None]; P = root[:, None] + d[:, None] * s * r.uniform(0.0016, 0.0050, (n, 1, 1)); self._curves(P, name + ' barbs', stuff(name, 'feather'), 0.00009, f)

    def _curves(self, P, name, m, thick, f):
        n, k = P.shape[:2]; c = bpy.data.hair_curves.new(name); c.add_curves([k] * n); c.points.foreach_set('position', P.astype(np.float32).ravel()); c.points.foreach_set('radius', np.tile(np.linspace(1, 0.25, k), n).astype(np.float32) * thick); a = c.attributes.new('shade', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.ones(n * k, np.float32))
        c.materials.append(m); self._put(bpy.data.objects.new(name, c), f)

    def _lamp(self, l):
        """A flame. `open` narrows it to a cone: (direction, inner degrees, outer degrees)."""
        if 'at' not in l: return self._sky(l)
        way, a, b = l.get('open') or ((0, 0, -1), 180, 180); d = bpy.data.lights.new('flame', 'SPOT' if b < 85 else 'POINT'); d.energy = float(l.get('power', 1)) * self.fire; d.color = l.get('colour', FIRE); d.shadow_soft_size = l.get('real', 0.0095); o = bpy.data.objects.new('flame', d); z = unit(-np.asarray(way, float)); x = unit(np.cross((0.1, 0.9, 0.3), z))
        if b < 85: d.spot_size = 2 * np.radians(b); d.spot_blend = float(np.clip(1 - np.cos(np.radians(a)), 0, 1) and 1 - (np.tan(np.radians(a)) / np.tan(np.radians(b))) ** 2)
        o.matrix_world = Matrix(np.block([[np.stack([x, np.cross(z, x), z], 1), np.asarray(l['at'], float)[:, None]], [np.zeros((1, 3)), 1]])); self.s.collection.objects.link(o)
        self._for(o, l)

    def _for(self, o, l):
        """A lamp for one person (`only`), or for all but these (`spare`): who stands an arm's length from the flame would burn out. What is named in `through` throws no shadow in its light."""
        for k, whom, how in (('only', 'receiver', 'INCLUDE'), ('spare', 'receiver', 'EXCLUDE'), ('through', 'blocker', 'EXCLUDE')):
            if k in l: c = bpy.data.collections.new(k); setattr(o.light_linking, whom + '_collection', c); own = [x for x in self.s.objects if x.type in ('MESH', 'CURVES') and x.name.startswith(tuple(l[k]))]; [c.objects.link(x) for x in own]; [setattr(x.light_linking, 'link_state', how) for x in c.collection_objects]

    def _sky(self, l): d = bpy.data.lights.new('moon', 'SUN'); d.use_shadow = l.get('shadows', True); d.energy = float(l.get('power', 1)); d.color = l.get('colour', (0.50, 0.68, 1.0)); d.angle = l.get('real', 0.0095); o = bpy.data.objects.new('moon', d); z = unit(-np.asarray(l['to'], float)); x = unit(np.cross((0.1, 0.9, 0.3), z)); o.matrix_world = Matrix(np.block([[np.stack([x, np.cross(z, x), z], 1), np.zeros((3, 1))], [np.zeros((1, 3)), 1]])); self.s.collection.objects.link(o); self._for(o, l)

    def picture(self, q, sharp=None, seed=0):
        """The light of this scene, height x width x 3. `sharp`: the place the lens is set to, else what the eye looks at."""
        for kind in (bpy.data.objects, bpy.data.meshes, bpy.data.hair_curves, bpy.data.lights, bpy.data.cameras): [kind.remove(x) for x in list(kind)]
        [bpy.data.collections.remove(c) for c in list(bpy.data.collections)]
        self.eye = q['eye']
        for f in q['forms']:
            if f['name'].endswith(' beard') and f['kind'] == 'hair': self._beard(f, next(g for g in q['forms'] if g['name'].split()[0] == f['name'].split()[0] and g['name'].endswith(' skin')), f['name'])
            elif f['name'].split()[-1] in ('hair', 'brows') and f['kind'] == 'hair': self._hairs(f, f['name'], f['kind'])                # of people's hair the pen needed the locks as a body; here there are enough single hairs
            else: self._form(f)
            if f['name'].split()[0] in ('beast', 'claws'): self._coat(f, f['name'])
        for l in q['lamps']: self._lamp(l)
        for at, to, wide, watts, colour in self.fill: d = bpy.data.lights.new('fill', 'AREA'); d.size, d.energy, d.color = wide, watts, colour; o = bpy.data.objects.new('fill', d); z = unit(np.subtract(at, to).astype(float)); x = unit(np.cross((0.05, 0.1, 1.0), z)); o.matrix_world = Matrix(np.block([[np.stack([x, np.cross(z, x), z], 1), np.array(at, float)[:, None]], [np.zeros((1, 3)), 1]])); self.s.collection.objects.link(o); o.visible_camera = False
        e = q['eye']; d = bpy.data.cameras.new('eye'); o = bpy.data.objects.new('eye', d); r, u, f = e.axes; o.matrix_world = Matrix(np.block([[np.stack([r, u, -f], 1), np.asarray(e.at, float)[:, None]], [np.zeros((1, 3)), 1]])); d.sensor_width = 36; d.lens = 36 * e.k / e.w; d.clip_start = 0.01
        d.dof.use_dof = True; d.dof.focus_distance = float((np.asarray(e.to if sharp is None else sharp, float) - e.at) @ f); d.dof.aperture_fstop = self.stop; self.s.collection.objects.link(o); s = self.s; s.camera = o; s.cycles.seed = seed
        file = os.path.join(bpy.app.tempdir, 'light.exr'); s.render.filepath = file; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(file); a = np.empty(self.size[0] * self.size[1] * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(self.size[1], self.size[0], 4)[::-1, :, :3].copy()
