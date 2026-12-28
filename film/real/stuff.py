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
    fold = t.math('ADD', t.ramp(t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=t.place(), Scale=230.0), 0, 0.16, 1, 0), t.ramp(t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=t.place(), Scale=95.0, Randomness=0.9), 0, 0.055, 1, 0)); fold = t.math('MULTIPLY', fold, t.math('MULTIPLY', t.ramp(line, 0.35, 0.62, 0.15, 1), t.ramp(t.value('worked'), 0, 1, 0.12, 1)))
    q = t.mix(1.0, c, tint, 'MULTIPLY'); q = t.times(q, t.ramp(vein, 0.35, 0.65, 0.86, 1.06)); q = t.mix(t.ramp(patch, 0.40, 0.72, dirt * 0.18, dirt), q, (0.055, 0.034, 0.020)); q = t.mix(t.math('MULTIPLY', fold, 0.55 * worn), q, (0.040, 0.022, 0.013))
    high = t.math('ADD', t.math('ADD', t.math('MULTIPLY', pore, 0.25), t.math('MULTIPLY', line, 0.4)), t.math('SUBTRACT', t.math('ADD', t.math('MULTIPLY', grey, 1.8), t.math('MULTIPLY', vein, 0.7 * worn)), t.math('MULTIPLY', fold, 0.9 * worn)))
    return t.body(q, t.ramp(t.math('ADD', t.math('MULTIPLY', patch, 0.6), t.math('MULTIPLY', line, 0.4)), 0.3, 0.7, 0.42 - wet, 0.62 - wet), Normal=t.bump(high, 0.0013, 0.8), Specular_IOR_Level=0.42, Subsurface_Weight=1.0, Subsurface_Radius=(1.0, 0.34, 0.17), Subsurface_Scale=soft)


def flesh(t, c, soft=0.002): return t.body(t.mix(t.ramp(t.noise(0.004, 4), 0.35, 0.65), lit(c, 0.6), lit(c, 1.2)), 0.5, Normal=t.bump(t.noise(0.0016, 3), 0.0006, 0.8), Subsurface_Weight=0.8, Subsurface_Radius=(1.0, 0.25, 0.12), Subsurface_Scale=soft)


def eye(t, iris=(0.10, 0.055, 0.025)):
    k = t.value('shade'); q = t.mix(t.ramp(k, 0.10, 0.22), (0.003, 0.003, 0.003), t.mix(t.ramp(k, 0.62, 0.80), iris, (0.62, 0.52, 0.45))); return t.body(q, 0.28, Coat_Weight=1.0, Coat_Roughness=0.03, Subsurface_Weight=0.3, Subsurface_Radius=(1.0, 0.4, 0.2), Subsurface_Scale=0.002)


def hair(t, dark=0.8, red=0.35, rough=0.36): return t('ShaderNodeBsdfHairPrincipled', set=dict(parametrization='MELANIN'), Melanin=dark, Melanin_Redness=red, Roughness=rough, Radial_Roughness=0.5, Random_Color=0.25, Random_Roughness=0.2, Random=t('ShaderNodeHairInfo', 'Random'))


def mop(t, c):
    """The locks under the single hairs."""
    line, patch = t.noise(0.0026, 2, (1, 1, 0.12)), t.noise(0.03, 3); return t.body(t.times(t.mix(t.ramp(line, 0.35, 0.65), lit(c, 0.25), c), t.value('shade')), 0.75, Normal=t.bump(line, 0.0018, 0.9), Specular_IOR_Level=0.2)


def ashlar(t, c):
    """A wall of old stone, each block a little different, lichen on it and black where the rain runs."""
    grain, pit, patch, big, run = t.noise(0.012, 5), t.noise(0.07, 5), t.noise(0.35, 5), t.noise(1.6, 4), t.noise(0.30, 4, (1, 1, 0.10)); q = t.mix(t.ramp(patch, 0.35, 0.65), lit(c, 0.62), lit(c, 1.25)); q = t.mix(t.ramp(big, 0.55, 0.66, 0, 0.5), q, (c[0] * 0.75, c[1] * 0.85, c[2] * 0.60)); q = t.times(q, t.ramp(grain, 0.3, 0.7, 0.75, 1.15)); q = t.times(q, t.ramp(run, 0.45, 0.70, 1.0, 0.45))
    return t.body(t.times(q, t.value('shade')), 0.80, Normal=t.bump(t.math('ADD', t.math('MULTIPLY', grain, 0.35), pit), 0.020, 0.9), Specular_IOR_Level=0.4)


def setts(t, c):
    """Paving that many feet have worn round, wet, with earth and moss where it lies low."""
    grain, pit, patch = t.noise(0.0022, 5), t.noise(0.018, 5), t.noise(0.16, 5); low = t.ramp(t.value('shade'), 0.35, 0.90, 1, 0); q = t.mix(t.ramp(patch, 0.35, 0.65), lit(c, 0.60), lit(c, 1.25)); q = t.times(q, t.ramp(grain, 0.3, 0.7, 0.78, 1.15)); q = t.mix(t.math('MULTIPLY', low, 0.85), q, t.mix(t.ramp(t.noise(0.09, 4), 0.44, 0.58), (0.035, 0.028, 0.020), (0.030, 0.038, 0.014)))
    return t.body(q, t.ramp(patch, 0.32, 0.62, 0.16, 0.46), Normal=t.bump(t.math('ADD', t.math('MULTIPLY', grain, 0.4), pit), 0.0035, 0.8), Specular_IOR_Level=0.5)


def pelt(t, c, line=0.0045, sheen=0.25, dirt=0.3):
    """Short hair that lies flat, with a dull shine; mud and wet in it."""
    hair, patch, spot = t.noise(line, 3, (1, 1, 0.35)), t.noise(0.16, 5), t.noise(0.035, 4); q = t.mix(t.ramp(hair, 0.3, 0.7), lit(c, 0.62), lit(c, 1.3)); q = t.mix(t.ramp(patch, 0.5, 0.75, 0, dirt), q, (0.030, 0.021, 0.014))
    return t.body(t.times(q, t.value('shade')), t.ramp(spot, 0.3, 0.7, 0.50, 0.70), Normal=t.bump(t.math('ADD', hair, t.math('MULTIPLY', spot, 2.0)), 0.0045, 0.9), Specular_IOR_Level=0.3, Sheen_Weight=sheen, Sheen_Roughness=0.4, Sheen_Tint=lit(c, 2.0))


def daub(t, c, soot=0.6):
    """Clay and chopped straw under a wash of lime: cracked as it dried, gone in a few places, brown with the smoke of years, and rain has run down it."""
    grain, lump, patch, big, run = t.noise(0.0035, 4), t.noise(0.030, 5), t.noise(0.21, 7, rough=0.62), t.noise(0.75, 5), t.noise(0.045, 4, (1, 1, 0.07)); bare = t.ramp(patch, 0.585, 0.605); fibre = t.ramp(t.noise(0.006, 2, (0.18, 1, 0.8)), 0.62, 0.70)
    bent = t('ShaderNodeVectorMath', 0, dict(operation='ADD'), _0=t.place(), _1=t.times(t('ShaderNodeTexNoise', 1, Vector=t.place(), Scale=9.0, Detail=5.0), 0.11)); crack = t.ramp(t('ShaderNodeTexVoronoi', 0, dict(feature='DISTANCE_TO_EDGE'), Vector=bent, Scale=1.9), 0.0010, 0.0045, 1, 0); crack = t.math('MULTIPLY', crack, t.ramp(t.noise(0.40, 3), 0.48, 0.56))
    q = t.mix(bare, c, (c[0] * 0.56, c[1] * 0.47, c[2] * 0.38)); q = t.mix(t.math('MULTIPLY', t.math('MULTIPLY', fibre, bare), 0.6), q, lit(c, 0.95)); q = t.times(q, t.ramp(grain, 0.3, 0.7, 0.80, 1.10)); q = t.times(q, t.ramp(lump, 0.3, 0.7, 0.90, 1.05)); q = t.times(q, t.ramp(run, 0.40, 0.72, 1.0, 0.72)); q = t.times(q, t.ramp(big, 0.32, 0.66, 1 - soot, 1.0)); q = t.mix(crack, q, lit(c, 0.10))
    high = t.math('ADD', t.math('ADD', t.math('MULTIPLY', grain, 0.35), lump), t.math('ADD', t.math('MULTIPLY', bare, -0.6), t.math('MULTIPLY', crack, -0.8))); return t.body(t.times(q, t.value('shade')), 0.93, Normal=t.bump(high, 0.0075, 0.85), Specular_IOR_Level=0.2)


def mud(t, c, wet=0.6, deep=0.010):
    """Trodden earth. Where it lies low it is wet, dark and shines."""
    grain, lump, patch = t.noise(0.006, 5), t.noise(0.045, 5), t.noise(0.33, 5); low = t.ramp(t.math('ADD', t.math('MULTIPLY', patch, 0.65), t.math('MULTIPLY', lump, 0.35)), 0.40, 0.58, 1, 0); low = t.math('MULTIPLY', low, wet); q = t.mix(t.ramp(grain, 0.3, 0.7), lit(c, 0.55), lit(c, 1.35)); q = t.mix(low, q, lit(c, 0.42))
    return t.body(q, t.math('SUBTRACT', 0.93, t.math('MULTIPLY', low, 0.66)), Normal=t.bump(t.math('ADD', t.math('MULTIPLY', grain, 0.35), lump), deep, t.math('SUBTRACT', 0.9, t.math('MULTIPLY', low, 0.45))), Specular_IOR_Level=0.5)


def stone(t, c, soot=0.4):
    grain, patch = t.noise(0.003, 5), t.noise(0.045, 5); q = t.times(t.mix(t.ramp(patch, 0.35, 0.65), lit(c, 0.6), lit(c, 1.25)), t.ramp(grain, 0.3, 0.7, 0.75, 1.15)); return t.body(t.times(q, t.ramp(t.noise(0.15, 3), 0.35, 0.65, 1 - soot, 1)), 0.82, Normal=t.bump(t.math('ADD', t.math('MULTIPLY', grain, 0.4), patch), 0.006, 0.8), Specular_IOR_Level=0.35)


def water(t): wave = t.noise(0.10, 2, (1, 1, 1)); return t.body((0.012, 0.009, 0.006), 0.045, Normal=t.bump(wave, 0.004, 0.5), Specular_IOR_Level=0.5, IOR=1.33)


def gilt(t):
    """Carved lime wood, once gilded, worn off on the high places and dirty in the low ones."""
    worn, spot = t.noise(0.030, 5), t.noise(0.006, 4); k = t.ramp(t.math('ADD', t.math('MULTIPLY', worn, 0.7), t.math('MULTIPLY', spot, 0.3)), 0.44, 0.58); return t.body(t.times(t.mix(k, (0.42, 0.26, 0.085), (0.080, 0.045, 0.024)), t.value('shade')), t.ramp(k, 0, 1, 0.36, 0.7), Metallic=t.ramp(k, 0, 1, 0.85, 0), Normal=t.bump(spot, 0.0016, 0.7))


def ember(t, bright=5.0): k = t.noise(0.006, 3); return t('ShaderNodeEmission', Color=(1.0, 0.16, 0.018), Strength=t.ramp(k, 0.35, 0.65, 0.3, bright))


def feather(t, c, tip):
    """Barbs that lie side by side and part at the edge; every feather a little different from the next, and lighter towards its rim."""
    one, rim = t('ShaderNodeNewGeometry', 'Random Per Island'), t.value('rim'); barb, patch = t.noise(0.0011, 2, (1, 1, 0.5)), t.noise(0.03, 4); q = t.mix(t.ramp(t.math('ADD', t.math('MULTIPLY', one, 0.6), t.math('MULTIPLY', patch, 0.4)), 0.2, 0.8), lit(c, 0.55), tip)
    q = t.times(t.times(t.times(q, t.ramp(barb, 0.35, 0.6, 0.55, 1.15)), t.value('shade')), t.ramp(rim, 0.0, 0.9, 0.72, 1.35)); gone = t.ramp(t.math('ADD', rim, t.math('MULTIPLY', t.math('SUBTRACT', barb, 0.5), 2.4)), 0.72, 0.86)
    return t('ShaderNodeMixShader', _0=gone, _1=t.body(q, 0.62, Normal=t.bump(barb, 0.0008, 0.7), Sheen_Weight=0.35, Sheen_Roughness=0.4), _2=t('ShaderNodeBsdfTransparent'))


def shell(t, c): one = t.noise(0.35, 2); return t.body(t.mix(t.ramp(t.noise(0.0022, 3), 0.62, 0.70, 0, 0.35), t.mix(t.ramp(one, 0.35, 0.65), c, lit(c, 0.72)), lit(c, 0.35)), 0.55, Normal=t.bump(t.noise(0.0008, 2), 0.0002, 0.5), Subsurface_Weight=0.6, Subsurface_Radius=(1.0, 0.5, 0.3), Subsurface_Scale=0.004)


def straw(t, c=(0.30, 0.20, 0.09)): fibre = t.noise(0.0022, 3, (1, 1, 0.25)); return t.body(t.times(t.mix(t.ramp(fibre, 0.35, 0.65), lit(c, 0.4), lit(c, 1.2)), t.value('shade')), 0.75, Normal=t.bump(fibre, 0.0012, 0.9))


def thatch(t, c):
    """Straw in thick layers, grey and rotten on top. x runs down with it."""
    stalk, bundle, patch = t.noise(0.0065, 4, (0.05, 1, 1)), t.noise(0.055, 3, (0.25, 1, 1)), t.noise(0.35, 5); q = t.mix(t.ramp(stalk, 0.32, 0.66), lit(c, 0.22), lit(c, 1.35)); q = t.mix(t.ramp(patch, 0.45, 0.65, 0, 0.6), q, lit((c[0] * 0.75, c[1] * 0.85, c[2] * 0.9), 0.6))
    return t.body(q, 0.9, Normal=t.bump(t.math('ADD', stalk, t.math('MULTIPLY', bundle, 0.6)), 0.022, 1.0), Specular_IOR_Level=0.2)


def sky(t, low, high, big=16.0):
    """Torn clouds with the light behind them, `low` near it and `high` far from it. `shade` says how near."""
    near = t.value('shade'); a, b = t.noise(big, 6, (0.32, 1, 1), 0.60), t.noise(big * 0.22, 5, (0.30, 1, 1), 0.62); cloud = t.math('ADD', t.math('MULTIPLY', a, 0.72), t.math('MULTIPLY', b, 0.28)); open_ = t.ramp(cloud, 0.40, 0.60, 0.10, 1.0)
    return t('ShaderNodeEmission', Color=t.mix(t.ramp(near, 0.05, 0.95), high, low), Strength=t.math('MULTIPLY', open_, near))


def wax(t): return t.body((0.72, 0.52, 0.28), 0.4, Subsurface_Weight=1.0, Subsurface_Radius=(1.0, 0.5, 0.2), Subsurface_Scale=0.02, Emission_Color=(1.0, 0.45, 0.13), Emission_Strength=0.35)


def flame(t, bright=26.0):
    """Clear at its edge, brightest in the heart; it gives no light itself, that is the lamp's."""
    face = t.math('SUBTRACT', 1.0, t('ShaderNodeLayerWeight', 'Facing', Blend=0.5)); k = t.ramp(face, 0.05, 0.75); glow = t('ShaderNodeEmission', Color=t.mix(k, (1.0, 0.26, 0.04), (1.0, 0.62, 0.26)), Strength=t.math('MULTIPLY', k, bright)); return t('ShaderNodeMixShader', _0=k, _1=t('ShaderNodeBsdfTransparent'), _2=glow)


def fire(t, bright=3.2):
    """A flame of burning wood: thin and red where it ends, hardly more than a glow, with darker licks in it."""
    face = t.math('SUBTRACT', 1.0, t('ShaderNodeLayerWeight', 'Facing', Blend=0.5)); lick = t.noise(0.016, 3, (1, 1, 0.25)); k = t.math('MULTIPLY', t.ramp(face, 0.25, 1.05), t.ramp(lick, 0.30, 0.66, 0.05, 1)); return t('ShaderNodeMixShader', _0=t.math('MULTIPLY', k, 0.65), _1=t('ShaderNodeBsdfTransparent'), _2=t('ShaderNodeEmission', Color=t.mix(k, (1.0, 0.11, 0.008), (1.0, 0.36, 0.07)), Strength=t.math('MULTIPLY', k, bright)))


def black(t): return t.body((0.006, 0.005, 0.004), 0.9)


# ---- What is what: the first line that fits the name and the kind of a form -------------------------------
OAK, HAZEL = (0.135, 0.074, 0.038), (0.34, 0.215, 0.115)
LOCKS = dict(osbert=(0.17, 0.0), tom=(0.90, 0.25), agnes=(0.88, 0.25), wat=(0.80, 0.30), gervase=(0.97, 0.15), friend=(0.72, 0.45))                # how dark, how red
HORSE, BAY = r'(gervase|friend) horse ', {'gervase': (0.016, 0.013, 0.012), 'friend': (0.026, 0.013, 0.008)}
LIST = [
    ('beast fur', lambda t: hair(t, 0.93, 0.2, 0.45)), ('black', black), ('ashlar', lambda t: ashlar(t, (0.150, 0.142, 0.125))), ('cobbles', lambda t: setts(t, (0.150, 0.150, 0.150))), ('moon sky', lambda t: sky(t, (0.62, 0.70, 0.80), (0.13, 0.17, 0.25), 22.0)), ('grey sky', lambda t: sky(t, (0.70, 0.74, 0.80), (0.55, 0.60, 0.68), 9.0)), ('beast|claws', lambda t: pelt(t, (0.034, 0.028, 0.024), 0.006, 0.35, 0.4)), ('hand', lambda t: flesh(t, (0.36, 0.23, 0.16))),
    ('tom cold skin', lambda t: skin(t, 'man', (0.62, 0.66, 0.66), 0.80, 0.5, 0.0013)), ('tom night (hair|beard|brows)', lambda t: hair(t, 0.985, 0.0)), ('tom skin', lambda t: skin(t, 'man', (0.76, 0.70, 0.62), 0.75, 0.5)), ('osbert skin', lambda t: skin(t, 'old man', (0.88, 0.82, 0.76), 0.15, 0.35)), ('agnes skin', lambda t: skin(t, 'old woman', (0.80, 0.72, 0.64), 0.45, 0.35)), ('wat skin', lambda t: skin(t, 'woman', (0.86, 0.78, 0.70), 0.35, 0.10)),
    ('(gervase|friend) skin', lambda t: skin(t, 'young man', (0.80, 0.84, 0.86), 0.0, 0.08)),
    (HORSE + 'eye', lambda t: t.body((0.010, 0.006, 0.004), 0.06, Coat_Weight=1.0, Coat_Roughness=0.02)), (r'(tom|osbert|agnes|wat|gervase|friend) eye', eye),
    *((HORSE.replace('(gervase|friend)', w) + '(coat|face)', lambda t, c=c: pelt(t, c)) for w, c in BAY.items()), (HORSE + '(mane|tail|forelock) hairs', lambda t: hair(t, 0.95, 0.3)), (HORSE + '(mane|tail|forelock)', lambda t: mop(t, (0.012, 0.009, 0.007))),
    *((f'{w} (hair|beard|brows)', lambda t, k=k: hair(t, *k)) for w, k in LOCKS.items()),
    ('osbert coat', lambda t: wool(t, (0.046, 0.044, 0.046), dirt=0.25, fuzz=0.3)), ('osbert glove', lambda t: leather(t, (0.046, 0.028, 0.019), 0.44, 0.16)), ('osbert hose', lambda t: wool(t, (0.060, 0.052, 0.046))),
    ('tom coat', lambda t: wool(t, (0.150, 0.108, 0.072), 0.0014, 0.6)), ('tom hose', lambda t: wool(t, (0.095, 0.075, 0.056), 0.0014, 0.7)), ('agnes gown', lambda t: wool(t, (0.135, 0.092, 0.070), 0.0012, 0.55)), ('agnes kerchief', lambda t: wool(t, (0.27, 0.235, 0.185), 0.0008, 0.45, 0.1, 0.0004)),
    ('wat coat', lambda t: wool(t, (0.175, 0.128, 0.082), 0.0014, 0.55)), ('wat hose', lambda t: wool(t, (0.10, 0.078, 0.058), 0.0014, 0.7)), ('(agnes|tom|wat) shoe', lambda t: leather(t, (0.070, 0.044, 0.028), 0.62, 0.1)),
    (r'(gervase|friend) cloak fur', lambda t: pelt(t, (0.030, 0.021, 0.015), 0.003, 0.4, 0)), ('gervase (cloak|coat|hose)', lambda t: wool(t, (0.010, 0.011, 0.015), 0.0007, 0.1, 0.15)), ('friend (cloak|coat|hose)', lambda t: wool(t, (0.016, 0.010, 0.012), 0.0007, 0.1, 0.15)), (HORSE + 'pad', lambda t: wool(t, (0.030, 0.012, 0.012), 0.0012, 0.2)),
    ('sack (string|knot|end)', lambda t: straw(t, (0.27, 0.19, 0.10))), ('sack', lambda t: wool(t, (0.36, 0.265, 0.165), 0.0016, 0.55, 0.15, 0.0009)), ('string', lambda t: straw(t, (0.30, 0.22, 0.13))),
    (r'hen (head|comb|wattle|lid)', lambda t: flesh(t, (0.36, 0.045, 0.030))), (r'hen (shank|toe)', lambda t: flesh(t, (0.34, 0.20, 0.075))), (r'hen (claw|beak|jaw)', lambda t: leather(t, (0.20, 0.13, 0.07), 0.4)),
    ('hen pupil', black), ('hen eye', lambda t: t.body((0.42, 0.16, 0.03), 0.2, Coat_Weight=1.0, Coat_Roughness=0.03)), (r'hen .*(tail|primaries|secondaries)', lambda t: feather(t, (0.050, 0.026, 0.016), (0.16, 0.075, 0.034))),
    ('hawk bell|wagon .*iron', iron), ('hawk (breast|thigh|vent|down)', lambda t: feather(t, (0.16, 0.125, 0.09), (0.32, 0.26, 0.19))), ('hawk (shank|toe)', lambda t: flesh(t, (0.30, 0.22, 0.05))), ('hawk (hood|cuff|jess|knot|seam)', lambda t: leather(t, (0.090, 0.024, 0.016), 0.45)), ('hawk (beak|jaw|claw)', lambda t: leather(t, (0.03, 0.028, 0.03), 0.3)), ('hawk', lambda t: feather(t, (0.050, 0.047, 0.050), (0.12, 0.105, 0.092))),
    ('goat (horn|claw)', lambda t: leather(t, (0.13, 0.095, 0.06), 0.5)), ('goat', lambda t: pelt(t, (0.23, 0.18, 0.125), 0.004, 0.3, 0.5)),
    ('run$', lambda t: t.body((0.045, 0.003, 0.002), 0.16, Specular_IOR_Level=0.5)), ('bowl', lambda t: wood(t, (0.17, 0.105, 0.060), 0.55, 0.5)), ('ladle|stool', lambda t: wood(t, (0.20, 0.13, 0.078), 0.5, 0.55)), ('stew|drop', lambda t: t.body((0.055, 0.034, 0.016), 0.22, Normal=t.bump(t.noise(0.008, 3), 0.003, 0.8))),
    ('dusk sky', lambda t: sky(t, (0.80, 0.52, 0.34), (0.16, 0.20, 0.28))), ('tree', lambda t: wood(t, (0.030, 0.026, 0.022), 0.3, 0.9)),
    ('egg', lambda t: shell(t, (0.60, 0.42, 0.29))), ('candle', wax), ('wick|marks|crack|house crack', black), ('stick|chip', lambda t: wood(t, HAZEL, 0.25)), ('knife blade', steel), ('knife grip', lambda t: leather(t, (0.24, 0.17, 0.10), 0.38)), ('lantern .*horn', horn), ('fire glow', ember), ('fire tongue', fire), ('fire logs', lambda t: wood(t, (0.055, 0.040, 0.030), 0.6, 0.85)),
    ('wagon dragon', gilt), ('wagon roof straps', lambda t: leather(t, (0.030, 0.020, 0.014), 0.5)), ('wagon roof', lambda t: leather(t, (0.020, 0.017, 0.015), 0.5)), ('wagon', lambda t: wood(t, (0.034, 0.022, 0.016), 0.4, 0.42)), ('toy', lambda t: wood(t, (0.36, 0.24, 0.14), 0.35, 0.55)), ('(yard |mud )?water|yard trough water', water),
    ('house (wall|end)$', lambda t: daub(t, (0.36, 0.30, 0.22), 0.45)), ('wall', lambda t: daub(t, (0.25, 0.185, 0.12), 0.65)), ('(yard )?mud', lambda t: mud(t, (0.040, 0.025, 0.015), 0.95, 0.007)), ('house roof|roof', lambda t: thatch(t, (0.17, 0.13, 0.085))), ('straw|yard straw', lambda t: straw(t, (0.26, 0.19, 0.10))),
]
KIND = dict(sky=lambda t: sky(t, (0.5, 0.55, 0.62), (0.12, 0.15, 0.20)), wood=lambda t: wood(t, OAK), cloth=lambda t: wool(t, (0.12, 0.092, 0.066)), dark=lambda t: wool(t, (0.030, 0.029, 0.031), dirt=0.25), leather=lambda t: leather(t, (0.060, 0.034, 0.019)), metal=iron, straw=straw, horn=lambda t: leather(t, (0.060, 0.045, 0.032), 0.45), hair=hair, fur=lambda t: pelt(t, (0.12, 0.09, 0.06)), flame=flame, lime=lambda t: daub(t, (0.36, 0.30, 0.22), 0.3),
            clay=lambda t: stone(t, (0.13, 0.085, 0.055)), mud=lambda t: mud(t, (0.085, 0.060, 0.040), 0.35), stone=lambda t: stone(t, (0.13, 0.12, 0.105)), rag=lambda t: wool(t, (0.30, 0.018, 0.012), 0.0012, 0.4), feather=lambda t: feather(t, (0.15, 0.06, 0.03), (0.27, 0.12, 0.05)), eye=eye, skin=lambda t: flesh(t, (0.4, 0.2, 0.13)))


MADE = {}


def stuff(name, kind):
    """The material for a form. Each is built once."""
    k = next((q for q, _ in LIST if re.search(r'\b(?:' + q + ')', name)), kind)
    if k not in MADE: t = Tree(k[:40]); MADE[k] = t.end({**KIND, **dict(LIST)}[k](t))
    return MADE[k]
