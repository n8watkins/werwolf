"""What things are made of in the realistic film: Blender materials, all of them made of noise, and for skin the pictures that belong to the body.

Every point of a form brings along
  co     where it is on the thing itself, in metres, so that a pattern stays on it when it moves; for wood x runs along the grain
  shade  how light the ink film has it there, against what is usual for the stuff
"""
import os, re
import bpy

HERE = os.path.dirname(os.path.abspath(__file__)); SKINS = os.path.join(HERE, '..', 'forms', '.cache', 'skins')


class Tree:
    """Nodes in a few words: `tree('ShaderNodeBump', Strength=0.3, Height=x)` makes one, sets or joins what goes in, and gives back what comes out first."""
    def __init__(self, name): m = self.m = bpy.data.materials.new(name); m.use_nodes = True; self.t = m.node_tree; self.t.nodes.clear()

    def __call__(self, kind, out=0, set=None, **into):
        n = self.t.nodes.new(kind)
        for k, x in (set or {}).items(): setattr(n, k, x)
        for k, x in into.items():
            s = n.inputs[int(k[1:])] if re.fullmatch(r'_\d+', k) else n.inputs[k.replace('_', ' ')]
            if isinstance(x, bpy.types.NodeSocket): self.t.links.new(x, s)
            else: s.default_value = (*x, 1) if isinstance(x, tuple) and len(x) == 3 and s.type == 'RGBA' else x
        return n.outputs[out]

    def value(self, name): return self('ShaderNodeAttribute', 'Fac', dict(attribute_name=name))
    def place(self, scale=(1, 1, 1)): return self('ShaderNodeVectorMath', 0, dict(operation='MULTIPLY'), _0=self('ShaderNodeAttribute', 'Vector', dict(attribute_name='co')), _1=scale)
    def noise(self, size, fine=3, scale=(1, 1, 1), rough=0.55): return self('ShaderNodeTexNoise', 0, Vector=self.place(scale), Scale=1 / size, Detail=float(fine), Roughness=rough)
    def math(self, op, a, b=0.0, c=0.0): return self('ShaderNodeMath', 0, dict(operation=op), _0=a, _1=b, _2=c)
    def ramp(self, x, a, b, to0=0.0, to1=1.0): return self('ShaderNodeMapRange', 0, dict(interpolation_type='SMOOTHSTEP'), Value=x, From_Min=a, From_Max=b, To_Min=to0, To_Max=to1)
    def mix(self, k, a, b, way='MIX'): return self('ShaderNodeMix', 2, dict(data_type='RGBA', blend_type=way), _0=k, _6=a, _7=b)
    def times(self, c, k): return self('ShaderNodeVectorMath', 0, dict(operation='SCALE'), _0=c, Scale=k)
    def bump(self, h, deep, strength=1.0, on=None): return self('ShaderNodeBump', Strength=strength, Distance=deep, Height=h, **({} if on is None else dict(Normal=on)))
    def end(self, shader): self.t.links.new(shader, self.t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return self.m

    def body(self, colour, rough=0.6, **more): return self('ShaderNodeBsdfPrincipled', Base_Color=colour, Roughness=rough, **more)


def lit(c, k): return tuple(x * k for x in c)


def wood(t, c, worn=0.5, rough=0.62):
    """Fibres and darker veins along the grain, and grease and wear in patches."""
    vein, fibre, patch = t.noise(0.016, 4, (0.055, 1, 1)), t.noise(0.0028, 3, (0.03, 1, 1)), t.noise(0.14, 4, (0.5, 1, 1)); q = t.mix(t.ramp(vein, 0.36, 0.64), lit(c, 0.42), lit(c, 1.15)); q = t.mix(t.ramp(fibre, 0.30, 0.55, 0.45, 0), q, lit(c, 0.25)); q = t.times(q, t.ramp(patch, 0.3, 0.7, 1 - worn, 1.1))
    high = t.math('ADD', t.math('MULTIPLY', vein, 0.5), t.math('MULTIPLY', fibre, 0.5)); return t.body(t.times(q, t.value('shade')), t.ramp(patch, 0.3, 0.7, rough - 0.16, rough + 0.12), Normal=t.bump(high, 0.0016, 0.9), Specular_IOR_Level=0.4)


def wool(t, c, thread=0.0011, dirt=0.4, fuzz=0.35, deep=0.0006):
    """Fulled cloth: uneven threads, thin places, dirt, and a little fuzz where the light grazes it."""
    a, b = t.noise(thread * 2.2, 2, (1, 1, 0.35)), t.noise(thread * 2.2, 2, (0.4, 0.4, 1)); weave, tuft, patch = t.math('ADD', t.math('MULTIPLY', a, 0.5), t.math('MULTIPLY', b, 0.5)), t.noise(0.009, 4), t.noise(0.13, 5)
    q = t.mix(t.ramp(weave, 0.36, 0.62), lit(c, 0.72), lit(c, 1.18)); q = t.times(q, t.ramp(tuft, 0.25, 0.75, 0.88, 1.10)); q = t.times(q, t.ramp(patch, 0.28, 0.66, 1 - dirt * 0.8, 1.08))
    return t.body(t.times(q, t.value('shade')), 0.92, Normal=t.bump(t.math('ADD', weave, t.math('MULTIPLY', tuft, 0.9)), deep * 2.4, 0.9), Specular_IOR_Level=0.2, Sheen_Weight=fuzz, Sheen_Roughness=0.45, Sheen_Tint=lit(c, 2.2) if max(c) < 0.4 else c)


def leather(t, c, rough=0.52, soft=0.0):
    """Creases, a fine grain, and places that are worn shiny. `soft`: how deep it folds, for a glove."""
    grain, crease, fold, patch = t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=t.place(), Scale=700.0), t.noise(0.012, 5, (1, 1, 0.6)), t.noise(0.022, 2, (1, 1, 0.45)), t.noise(0.05, 4)
    q = t.times(t.mix(t.ramp(patch, 0.35, 0.7), lit(c, 0.6), lit(c, 1.5)), t.value('shade')); high = t.math('ADD', t.math('ADD', t.ramp(grain, 0, 0.12, 0, 0.10), crease), t.math('MULTIPLY', t.math('ABSOLUTE', t.math('SUBTRACT', fold, 0.5)), 9 * soft)); return t.body(q, t.ramp(patch, 0.3, 0.7, rough + 0.14, rough - 0.10), Normal=t.bump(high, 0.0010 + 0.0012 * soft, 0.8), Specular_IOR_Level=0.5)


def iron(t, c=(0.10, 0.092, 0.086), rough=0.5, rust=0.4):
    pit, patch = t.noise(0.0022, 4), t.noise(0.022, 5); eaten = t.ramp(patch, 0.5, 0.68, 0, rust); q = t.mix(eaten, c, (0.060, 0.026, 0.012))
    return t.body(q, t.ramp(t.math('ADD', t.math('MULTIPLY', pit, 0.5), t.math('MULTIPLY', patch, 0.5)), 0.35, 0.65, rough - 0.12, rough + 0.18), Metallic=t.math('SUBTRACT', 0.92, eaten), Normal=t.bump(pit, 0.0005, 0.7))


def steel(t):
    """A blade that is whetted every week: scratches along it."""
    line, spot = t.noise(0.0009, 2, (0.03, 1, 1)), t.noise(0.012, 5); return t.body(t.mix(t.ramp(spot, 0.52, 0.72, 0, 0.7), (0.40, 0.385, 0.36), (0.10, 0.085, 0.07)), t.ramp(spot, 0.3, 0.7, 0.34, 0.50), Metallic=0.9, Normal=t.bump(line, 0.0002, 0.5))


def horn(t, c=(0.17, 0.088, 0.028)):
    """Scraped thin: it does not let one see through, but the light comes through it."""
    cloud, line = t.noise(0.03, 5, (1, 1, 0.3)), t.noise(0.004, 3, (1, 1, 0.08)); q = t.mix(t.ramp(cloud, 0.3, 0.7), lit(c, 0.55), c); through = t('ShaderNodeBsdfTranslucent', Color=q)
    return t('ShaderNodeMixShader', _0=0.55, _1=through, _2=t.body(lit(c, 0.5), 0.35, Normal=t.bump(line, 0.0004, 0.6)))


def skin(t, who, tint=(1, 1, 1), dirt=0.35, worn=0.4, soft=0.0028, wet=0.0):
    """The picture that belongs to the body, light that goes in and comes out red, pores, and the dirt of the day. `worn`: how deep the fine creases are; dirt stays in them."""
    p = t.t.nodes.new('ShaderNodeTexImage'); p.image = bpy.data.images.load(os.path.join(SKINS, who + '.png'), check_existing=True); p.interpolation = 'Cubic'; t.t.links.new(t('ShaderNodeUVMap', set=dict(uv_map='uv')), p.inputs[0]); c = p.outputs[0]
    pore, line, patch, vein = t('ShaderNodeTexVoronoi', 0, Vector=t.place(), Scale=900.0), t.noise(0.0035, 4), t.noise(0.028, 6), t.noise(0.011, 2); grey = t('ShaderNodeRGBToBW', Color=c)
    fold = t.math('ADD', t.ramp(t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=t.place(), Scale=230.0), 0, 0.16, 1, 0), t.ramp(t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=t.place(), Scale=95.0, Randomness=0.9), 0, 0.055, 1, 0)); fold = t.math('MULTIPLY', fold, t.ramp(line, 0.35, 0.62, 0.15, 1))
    q = t.mix(1.0, c, tint, 'MULTIPLY'); q = t.times(q, t.ramp(vein, 0.35, 0.65, 0.86, 1.06)); q = t.mix(t.ramp(patch, 0.40, 0.72, dirt * 0.18, dirt), q, (0.055, 0.034, 0.020)); q = t.mix(t.math('MULTIPLY', fold, 0.55 * worn), q, (0.040, 0.022, 0.013))
    high = t.math('ADD', t.math('ADD', t.math('MULTIPLY', pore, 0.25), t.math('MULTIPLY', line, 0.4)), t.math('SUBTRACT', t.math('ADD', t.math('MULTIPLY', grey, 1.8), t.math('MULTIPLY', vein, 0.7 * worn)), t.math('MULTIPLY', fold, 0.9 * worn)))
    return t.body(q, t.ramp(t.math('ADD', t.math('MULTIPLY', patch, 0.6), t.math('MULTIPLY', line, 0.4)), 0.3, 0.7, 0.42 - wet, 0.62 - wet), Normal=t.bump(high, 0.0013, 0.8), Specular_IOR_Level=0.42, Subsurface_Weight=1.0, Subsurface_Radius=(1.0, 0.34, 0.17), Subsurface_Scale=soft)


def flesh(t, c, soft=0.002): return t.body(t.mix(t.ramp(t.noise(0.004, 4), 0.35, 0.65), lit(c, 0.6), lit(c, 1.2)), 0.5, Normal=t.bump(t.noise(0.0016, 3), 0.0006, 0.8), Subsurface_Weight=0.8, Subsurface_Radius=(1.0, 0.25, 0.12), Subsurface_Scale=soft)


def eye(t, iris=(0.10, 0.055, 0.025)):
    k = t.value('shade'); q = t.mix(t.ramp(k, 0.10, 0.22), (0.003, 0.003, 0.003), t.mix(t.ramp(k, 0.62, 0.80), iris, (0.62, 0.52, 0.45))); return t.body(q, 0.28, Coat_Weight=1.0, Coat_Roughness=0.03, Subsurface_Weight=0.3, Subsurface_Radius=(1.0, 0.4, 0.2), Subsurface_Scale=0.002)


def hair(t, dark=0.8, red=0.35, rough=0.36): return t('ShaderNodeBsdfHairPrincipled', set=dict(parametrization='MELANIN'), Melanin=dark, Melanin_Redness=red, Roughness=rough, Radial_Roughness=0.5, Random_Color=0.25, Random_Roughness=0.2, Random=t('ShaderNodeHairInfo', 'Random'))


def feather(t, c, tip):
    """Barbs that lie side by side and part at the edge; every feather a little different from the next, and lighter towards its rim."""
    one, rim = t('ShaderNodeNewGeometry', 'Random Per Island'), t.value('rim'); barb, patch = t.noise(0.0011, 2, (1, 1, 0.5)), t.noise(0.03, 4); q = t.mix(t.ramp(t.math('ADD', t.math('MULTIPLY', one, 0.6), t.math('MULTIPLY', patch, 0.4)), 0.2, 0.8), lit(c, 0.55), tip)
    q = t.times(t.times(t.times(q, t.ramp(barb, 0.35, 0.6, 0.55, 1.15)), t.value('shade')), t.ramp(rim, 0.0, 0.9, 0.72, 1.35)); gone = t.ramp(t.math('ADD', rim, t.math('MULTIPLY', t.math('SUBTRACT', barb, 0.5), 2.4)), 0.72, 0.86)
    return t('ShaderNodeMixShader', _0=gone, _1=t.body(q, 0.62, Normal=t.bump(barb, 0.0008, 0.7), Sheen_Weight=0.35, Sheen_Roughness=0.4), _2=t('ShaderNodeBsdfTransparent'))


def shell(t, c): one = t.noise(0.35, 2); return t.body(t.mix(t.ramp(t.noise(0.0022, 3), 0.62, 0.70, 0, 0.35), t.mix(t.ramp(one, 0.35, 0.65), c, lit(c, 0.72)), lit(c, 0.35)), 0.55, Normal=t.bump(t.noise(0.0008, 2), 0.0002, 0.5), Subsurface_Weight=0.6, Subsurface_Radius=(1.0, 0.5, 0.3), Subsurface_Scale=0.004)


def straw(t, c=(0.30, 0.20, 0.09)): fibre = t.noise(0.0022, 3, (1, 1, 0.25)); return t.body(t.times(t.mix(t.ramp(fibre, 0.35, 0.65), lit(c, 0.4), lit(c, 1.2)), t.value('shade')), 0.75, Normal=t.bump(fibre, 0.0012, 0.9))


def wax(t): return t.body((0.72, 0.52, 0.28), 0.4, Subsurface_Weight=1.0, Subsurface_Radius=(1.0, 0.5, 0.2), Subsurface_Scale=0.02, Emission_Color=(1.0, 0.45, 0.13), Emission_Strength=0.35)


def flame(t, bright=26.0):
    """Clear at its edge, brightest in the heart; it gives no light itself, that is the lamp's."""
    face = t.math('SUBTRACT', 1.0, t('ShaderNodeLayerWeight', 'Facing', Blend=0.5)); k = t.ramp(face, 0.05, 0.75); glow = t('ShaderNodeEmission', Color=t.mix(k, (1.0, 0.26, 0.04), (1.0, 0.62, 0.26)), Strength=t.math('MULTIPLY', k, bright)); return t('ShaderNodeMixShader', _0=k, _1=t('ShaderNodeBsdfTransparent'), _2=glow)


def black(t): return t.body((0.006, 0.005, 0.004), 0.9)


# ---- What is what: the first line that fits the name and the kind of a form -------------------------------
OAK, HAZEL = (0.135, 0.074, 0.038), (0.34, 0.215, 0.115)
LIST = [
    ('tom skin', lambda t: skin(t, 'man', (0.76, 0.70, 0.62), 0.75, 0.5)), ('osbert skin', lambda t: skin(t, 'old man', (0.88, 0.82, 0.76), 0.15, 0.35)),
    (r'(tom|osbert|agnes|wat|gervase|rider)\w* eye', eye),
    ('osbert (hair|brows)', lambda t: hair(t, 0.28, 0.1)), (r'tom (hair|beard|brows)', lambda t: hair(t, 0.82, 0.4)),
    ('osbert coat', lambda t: wool(t, (0.046, 0.044, 0.046), dirt=0.25, fuzz=0.3)), ('osbert glove', lambda t: leather(t, (0.046, 0.028, 0.019), 0.44, 0.16)),
    ('tom coat', lambda t: wool(t, (0.150, 0.108, 0.072), 0.0014, 0.6)), ('sack (string|knot|end)', lambda t: straw(t, (0.27, 0.19, 0.10))), ('sack', lambda t: wool(t, (0.36, 0.265, 0.165), 0.0016, 0.55, 0.15, 0.0009)),
    (r'hen (head|comb|wattle|lid)', lambda t: flesh(t, (0.36, 0.045, 0.030))), (r'hen (shank|toe)', lambda t: flesh(t, (0.34, 0.20, 0.075))), (r'hen (claw|beak|jaw)', lambda t: leather(t, (0.20, 0.13, 0.07), 0.4)),
    ('hen pupil', black), ('hen eye', lambda t: t.body((0.42, 0.16, 0.03), 0.2, Coat_Weight=1.0, Coat_Roughness=0.03)), (r'hen .*(tail|primaries|secondaries)', lambda t: feather(t, (0.050, 0.026, 0.016), (0.16, 0.075, 0.034))), ('hen hackle', lambda t: feather(t, (0.26, 0.115, 0.040), (0.40, 0.205, 0.080))), (r'hen .*(body|down|coverts|rump)', lambda t: feather(t, (0.150, 0.062, 0.026), (0.27, 0.125, 0.050))),
    ('egg', lambda t: shell(t, (0.60, 0.42, 0.29))), ('candle', wax), ('wick|marks', black), ('stick|chip', lambda t: wood(t, HAZEL, 0.25)), ('knife blade', steel), ('knife grip', lambda t: leather(t, (0.24, 0.17, 0.10), 0.38)), ('lantern .*horn', horn),
]
KIND = dict(wood=lambda t: wood(t, OAK), cloth=lambda t: wool(t, (0.12, 0.092, 0.066)), dark=lambda t: wool(t, (0.030, 0.029, 0.031), dirt=0.25), leather=lambda t: leather(t, (0.060, 0.034, 0.019)), metal=iron, straw=straw, horn=lambda t: leather(t, (0.22, 0.15, 0.09), 0.4), hair=hair, flame=flame, lime=lambda t: shell(t, (0.5, 0.45, 0.38)), feather=lambda t: feather(t, (0.15, 0.06, 0.03), (0.27, 0.12, 0.05)), eye=eye, skin=lambda t: flesh(t, (0.4, 0.2, 0.13)))


MADE = {}


def stuff(name, kind):
    """The material for a form. Each is built once."""
    k = next((q for q, _ in LIST if re.search(r'\b(?:' + q + ')', name)), kind)
    if k not in MADE: t = Tree(k[:40]); MADE[k] = t.end({**KIND, **dict(LIST)}[k](t))
    return MADE[k]
