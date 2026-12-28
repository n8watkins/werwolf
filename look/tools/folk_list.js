/* Who the people of the lane are: London about 1247, late in the evening, in the rain. Ordinary people, tired and
 * upright. One entry each: size, age, face, clothes, what they hold. Read by tools/street_bake.js.
 * Lengths in metres; his left hand is at +x, he looks along +z. feet: [x, z, turned out, lifted]. */
'use strict';
const { MAT, BONE, rod, egg, frame, add, sub, mul, norm, cross, dot, lerp, smin, smax, noise, smooth } = require('./folk_body.js');

/* Colours of wool and linen as light they give back (linear). */
const WOOL = {
  undyed: [0.175, 0.145, 0.105], grey: [0.120, 0.118, 0.115], dark: [0.040, 0.034, 0.030], brown: [0.075, 0.046, 0.028], russet: [0.150, 0.066, 0.034], madder: [0.190, 0.040, 0.026], rose: [0.200, 0.085, 0.062],
  woad: [0.042, 0.072, 0.130], sky: [0.090, 0.125, 0.165], weld: [0.235, 0.165, 0.045], ochre: [0.190, 0.115, 0.040], moss: [0.068, 0.082, 0.032], green: [0.045, 0.085, 0.042], black: [0.022, 0.021, 0.023], linen: [0.420, 0.390, 0.330], flax: [0.290, 0.250, 0.185], plum: [0.085, 0.032, 0.045],
};
/* What everybody has unless their own list says otherwise, by material. */
const DYE = { 0: [0.34, 0.195, 0.130], 1: WOOL.undyed, 2: WOOL.brown, 3: WOOL.flax, 4: WOOL.linen, 5: WOOL.dark, 6: [0.055, 0.032, 0.020], 7: [0.050, 0.030, 0.018], 8: [0.120, 0.075, 0.042], 9: [0.200, 0.135, 0.070], 10: [0.140, 0.140, 0.145], 11: [0.190, 0.145, 0.090], 12: [1, 0.62, 0.28], 13: [0.120, 0.085, 0.060], 14: [0.300, 0.190, 0.090], 15: [0.240, 0.200, 0.140], 16: [0.03, 0.04, 0.05] };
const SKIN = { pale: [0.385, 0.250, 0.180], fair: [0.345, 0.210, 0.140], ruddy: [0.345, 0.190, 0.125], brown: [0.25, 0.135, 0.080], olive: [0.30, 0.180, 0.110], grey: [0.31, 0.200, 0.150] };
const CLAY = [0.135, 0.070, 0.038]; // a fired jug
const HAIRS = { black: [0.018, 0.014, 0.012], brown: [0.052, 0.030, 0.017], chestnut: [0.085, 0.040, 0.018], fair: [0.200, 0.130, 0.060], red: [0.170, 0.062, 0.022], grey: [0.200, 0.190, 0.180], white: [0.400, 0.385, 0.360] };
const dyes = (skin, hair, more) => Object.assign({ 0: SKIN[skin], 7: HAIRS[hair] }, more);

/* What makes each head somebody's own, for `shape` in tools/folk_head.js: long or short in the face, heavy or thin, the
 * bridge, tip and bend of the nose, cheekbones, how far the forehead falls back, ears, eyes, the two sides unlike. */
const HEADS = {
  wife: { long: -0.1, fat: 0.55, cheek: 0.3, nose: [0.97, 0.98, -0.1], tip: 0.3, one: 0.4 }, washer: { w: 1.06, long: -0.5, fat: 0.95, jaw: 1.04, nose: [0.95, 1.22, -0.2], bent: 0.3, one: -0.5, eye: 0.95 },
  fishwife: { w: 0.97, long: 0.6, fat: 0, thin: 0.55, nose: [1.10, 0.98, 0.6], tip: -0.3, bent: -0.4, chin: 1.06, cheek: 0.6, one: 0.5 }, crone: { w: 0.98, long: -0.15, fat: 0, thin: 0.9, nose: [1.05, 1.06, 0.3], tip: -0.4, bent: 0.3, chin: 1.03, lips: 0.6, cheek: 0.5, one: -0.7, fore: 0.3, brow: 0.5 },
  maid: { w: 0.96, long: -0.35, fat: 0.45, jaw: 0.94, nose: [0.88, 0.92, -0.5], tip: 0.8, lips: 1.3, eye: 1.06, one: 0.3, ear: 0.3 }, lady: { w: 0.96, long: 0.45, fat: 0.2, nose: [1.05, 0.86, 0.35], tip: -0.1, cheek: 0.5, neck: 0.92, one: -0.3, tilt: 0.3 },
  alewife: { w: 1.08, long: -0.5, fat: 1.35, jaw: 1.05, nose: [0.90, 1.22, -0.4], tip: 0.5, lips: 1.1, one: 0.4, smile: 0.5 }, nun: { w: 0.95, long: 0.75, fat: 0, thin: 0.55, nose: [1.08, 0.88, 0.2], lips: 0.8, one: -0.4, tilt: -0.3 },
  cloaked: { w: 0.97, long: 0.1, fat: 0.25, cheek: 0.7, nose: [0.96, 0.95, 0.0], lips: 1.15, one: 0.3, tilt: 0.4 }, market: { w: 1.05, long: -0.1, fat: 0.1, thin: 0.4, cheek: 1.1, nose: [1.0, 1.18, -0.2], bent: 0.4, lips: 0.85, one: 0.6 },
  merchant: { w: 1.07, long: -0.15, fat: 1.15, jaw: 1.06, brow: 0.3, nose: [1.06, 1.18, 0.3], tip: -0.5, ear: 0.4, one: 0.5, fore: 0.3 }, porter: { w: 1.05, long: -0.4, fat: 0.3, jaw: 1.10, brow: 0.8, nose: [0.96, 1.22, -0.3], bent: 1, cheek: 0.6, ear: 0.7, one: -0.7 },
  carter: { w: 0.95, long: 1, fat: 0, thin: 0.65, brow: 0.4, chin: 1.06, nose: [1.14, 0.96, 0.6], ear: 0.9, one: 0.5 }, smith: { w: 1.06, long: 0, fat: 0.35, jaw: 1.12, brow: 1.0, nose: [0.99, 1.25, 0.1], bent: -0.5, ear: 0.4, one: 0.4, fore: 0.3 },
  watchman: { w: 1.0, long: 0.4, fat: 0.15, jaw: 1.05, brow: 0.8, nose: [1.05, 1.02, 0.4], bent: -0.6, one: -0.5 }, elder: { w: 0.96, long: 0.6, fat: 0, thin: 0.85, brow: 0.9, nose: [1.13, 1.06, 0.5], tip: -0.6, fore: 0.5, ear: 0.6, lips: 0.75, one: 0.5 },
  beggar: { w: 0.95, long: 0.45, fat: 0, thin: 1, brow: 0.6, nose: [1.06, 1.05, 0.1], bent: 0.9, cheek: 0.6, lips: 0.85, one: 0.9 }, friar: { w: 1.05, long: -0.6, fat: 0.85, brow: 0.2, nose: [0.96, 1.12, -0.1], tip: 0.2, fore: 0.3, ear: 0.3, one: -0.4, smile: 0.4 },
  baker: { w: 1.06, long: -0.5, fat: 1.0, brow: 0.2, jaw: 0.98, nose: [0.90, 1.18, -0.5], tip: 0.7, ear: 0.7, one: 0.5 }, youth: { w: 0.95, long: 0.35, fat: 0.1, thin: 0.25, jaw: 0.93, chin: 0.96, brow: 0.15, nose: [1.0, 0.94, 0.1], ear: 0.6, eye: 1.04, lips: 1.12, neck: 0.90, one: 0.4 },
  traveller: { w: 0.99, long: 0.6, fat: 0, thin: 0.4, jaw: 1.02, brow: 0.8, nose: [1.10, 1.0, 0.6], cheek: 0.6, one: -0.5 }, cup: { w: 1.02, long: -0.2, fat: 0.4, jaw: 1.04, brow: 0.6, nose: [1.0, 1.12, 0.1], bent: 0.4, one: 0.5 },
  over: { w: 1.06, long: -0.1, fat: 0.8, jaw: 1.06, brow: 0.7, nose: [1.02, 1.2, 0.1], ear: 0.5, one: -0.6 }, serve: { w: 0.97, long: 0, fat: 0.5, nose: [0.95, 0.96, -0.1], tip: 0.4, lips: 1.2, one: 0.4 },
  mug: { w: 0.98, long: 0.5, fat: 0, thin: 0.8, brow: 0.9, nose: [1.10, 1.1, 0.4], tip: -0.5, fore: 0.4, ear: 0.5, one: 0.6 }, tale: { w: 1.05, long: -0.4, fat: 0.85, brow: 0.4, nose: [0.96, 1.2, -0.3], tip: 0.3, one: -0.5, smile: 0.6 },
};
// ---- Hands and feet at rest ---------------------------------------------------------------------------
/* Hanging at the side. side 1: his left. k: height against 1.72 m. */
const hang = (side, k, out, ahead) => ({ at: [side * (0.232 + (out || 0)) * k, 0.790 * k, ahead === undefined ? 0.045 : ahead], dir: [side * 0.05, -1, 0.14], palm: [-side, 0, 0.12], curl: 0.30, pole: [side * 0.35, 0, -1], free: 1 }); // free: how far it swings and speaks, 0 to 1
const onHip = (side, k, H) => ({ at: [side * 0.170 * k, 1.000 * k, 0.055], dir: [-side * 0.72, -0.25, 0.62], palm: [-side * 0.5, -0.1, -0.8], curl: 0.25, pole: [side, 0.05, -0.55] });
const STAND = { L: [0.085, 0.015, 0.22], R: [-0.095, -0.015, -0.24] }, WALK = { L: [0.080, 0.050, 0.08], R: [-0.080, -0.050, -0.08] };

// ---- Things ----------------------------------------------------------------------------------------------
const things = {
  /* a stick, staff or shaft from a to b */
  stick(p, a, b, r, bone, o) { o = o || {}; const f = rod(a, r, b, r * (o.thin || 0.9)); p.prop(o.mat === undefined ? MAT.wood : o.mat, bone, (x, y, z) => f(x, y, z) + (o.knots || 0) * noise(x * 30, y * 22, z * 30)); },
  /* a lantern of iron and horn, hanging at c (its middle), size k */
  lantern(p, c, k, bone, hand) {
    const pane = rod(add(c, [0, -0.052 * k, 0]), 0.041 * k, add(c, [0, 0.048 * k, 0]), 0.037 * k), top = rod(add(c, [0, 0.062 * k, 0]), 0.050 * k, add(c, [0, 0.118 * k, 0]), 0.006 * k);
    p.prop(MAT.glow, bone, (x, y, z) => Math.max(pane(x, y, z), Math.abs(y - c[1]) - 0.066 * k));
    p.prop(MAT.iron, bone, (x, y, z) => { const r = Math.hypot(x - c[0], z - c[2]), a = Math.atan2(x - c[0], z - c[2]), e = y - c[1], q = ((a / (Math.PI / 2)) % 1 + 1.5) % 1 - 0.5, bars = Math.max(Math.hypot((r - 0.046 * k), r * q * 1.57) - 0.0052 * k, Math.abs(e) - 0.070 * k), base = Math.max(r - 0.054 * k, Math.abs(e + 0.074 * k) - 0.009 * k), roof = Math.max(top(x, y, z), 0.060 * k - e), ringUp = Math.hypot(Math.hypot(x - c[0], e - 0.142 * k) - 0.022 * k, z - c[2]) - 0.0042 * k; return Math.min(bars, base, roof, ringUp); });
    if (hand) things.stick(p, add(c, [0, 0.160 * k, 0]), hand, 0.0045, bone, { mat: MAT.cord });
  },
  /* a round basket: m the middle of its floor, r its half width, h its height, up its axis */
  basket(p, m, r, h, up, bone, o) {
    o = o || {}; const w = norm(up), u = norm(cross(w, [0.1, 0.2, 1])), F = frame(m, u, w, cross(u, w)), wall = (x, y, z) => { const q = Math.hypot(x, z), R = r * (0.80 + 0.20 * Math.sqrt(Math.max(0, Math.min(1, y / h)))), rim = Math.hypot(q - R, y - h) - 0.0135, deep = Math.max(q - R + 0.018, h - Math.min(0.035, h * 0.4) - y); return Math.min(Math.max(q - R, -y, y - h, -deep), rim); };
    p.prop(MAT.wicker, bone, F.local(wall));
    if (o.lumps) p.prop(o.lumps, bone, F.local((x, y, z) => { let d = 9; for (let i = 0; i < (o.n || 7); i++) { const a = i * 2.4, q = r * (i ? 0.55 : 0), e = egg([Math.sin(a) * q, h * 0.92 + 0.012 * Math.sin(i * 5), Math.cos(a) * q], o.size || [0.062, 0.040, 0.056])(x, y, z); d = i ? smin(d, e, o.soft || 0.02) : e; } return d + 0.004 * noise(x * 40, y * 40, z * 40); }));
    if (o.handle) p.prop(MAT.wicker, bone, F.local((x, y, z) => { const t = Math.atan2(y - h * 0.9, x), R = r * 0.98, e = Math.hypot(x / R, (y - h * 0.9) / o.handle); return Math.max(Math.hypot((e - 1) * Math.min(R, o.handle), z) - 0.0095, h * 0.8 - y) + 0.0016 * Math.sin(t * 60); }));
    p.prop(-1, bone, F.local((x, y, z) => Math.max(Math.hypot(x, z) - r, -y, y - h)), true);
  },
  bucket(p, c, r, h, bone, hand) {
    p.prop(MAT.wood, bone, (x, y, z) => { const e = y - c[1], q = Math.hypot(x - c[0], z - c[2]), a = Math.atan2(x - c[0], z - c[2]), R = r * (0.88 + 0.12 * (e / h)); return Math.min(Math.max(Math.abs(q - R) - 0.009 - 0.0012 * Math.cos(a * 14), -e, e - h), Math.max(q - R, Math.abs(e - 0.01) - 0.010)); });
    p.prop(MAT.iron, bone, (x, y, z) => { const e = y - c[1], q = Math.hypot(x - c[0], z - c[2]); let d = 9; for (const t of [0.18, 0.78]) d = Math.min(d, Math.max(Math.abs(q - r * (0.88 + 0.12 * t) - 0.009) - 0.0075, Math.abs(e - h * t) - 0.013)); return d; });
    p.prop(MAT.water, bone, (x, y, z) => Math.max(Math.hypot(x - c[0], z - c[2]) - r * 0.95, Math.abs(y - c[1] - h * 0.84) - 0.012));
    for (const k of [-1, 1]) things.stick(p, add(c, [k * r * 0.94, h * 0.98, 0]), add(c, [0, h + 0.20, 0]), 0.0080, bone, { mat: MAT.cord }); things.stick(p, add(c, [0, h + 0.20, 0]), hand, 0.0085, bone, { mat: MAT.cord });
  },
  jug(p, c, k, bone) {
    const body = egg(add(c, [0, 0.085 * k, 0]), [0.076 * k, 0.092 * k, 0.076 * k]), neck = rod(add(c, [0, 0.155 * k, 0]), 0.036 * k, add(c, [0, 0.225 * k, 0]), 0.042 * k), lip = egg(add(c, [0, 0.226 * k, 0.034 * k]), [0.020 * k, 0.013 * k, 0.024 * k]);
    p.prop(MAT.food, bone, (x, y, z) => { const e = y - c[1]; let d = smin(body(x, y, z), neck(x, y, z), 0.03); d = smin(d, lip(x, y, z), 0.01); d = Math.max(d, -e, e - 0.232 * k); return Math.min(d, Math.max(Math.hypot(Math.hypot(e - 0.135 * k, z - c[2] + 0.068 * k) - 0.052 * k, x - c[0]) - 0.0095 * k, z - c[2] + 0.030 * k)); });
  },
  /* loaves, a purse and so on: an egg with a skin */
  lump(p, mat, bone, c, r, rough, solid) { const f = egg(c, r); p.prop(mat, bone, (x, y, z) => f(x, y, z) + (rough || 0) * noise(x * 35, y * 35, z * 35), solid); },
  purse(p, side, k) { const c = [side * 0.105 * k, p.belt - 0.105, 0]; let z = 0.30; while (z > 0.05 && p.trunk(c[0], p.belt - 0.01, z) > 0.012) z -= 0.004; c[2] = z + 0.050; const bag = egg(c, [0.046, 0.058, 0.030]), neck = rod(add(c, [0, 0.050, 0]), 0.017, add(c, [0, 0.092, -0.006]), 0.022); p.prop(MAT.leather, p.wTorso, (x, y, zz) => smin(bag(x, y, zz), neck(x, y, zz), 0.03) + 0.003 * Math.sin((x - c[0]) * 260) * smooth(c[1] - 0.02, c[1] + 0.05, y), true); },
  tassels(p, bone, a, b, r) { things.stick(p, a, b, r, bone, { mat: MAT.cord, knots: 0.002 }); },
};
/* A plait: three strands down a line of points. */
function plait(p, pts, r) {
  p.item('head', MAT.hair, (x, y) => [BONE.chest, BONE.head, smooth(pts[0][1] - 0.16, pts[0][1], y)], (x, y, z) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], v = sub(b, a), l2 = dot(v, v), t = Math.max(0, Math.min(1, dot(sub([x, y, z], a), v) / l2)), q = lerp(a, b, t), s = (i + t), w = r * (1 - 0.45 * (s / (pts.length - 1))); for (let k = 0; k < 3; k++) { const f = s * 7.5 + (k * Math.PI * 2) / 3, e = Math.hypot(x - q[0] - Math.sin(f) * w * 0.75, y - q[1], z - q[2] - Math.sin(f * 2) * w * 0.38) - w * 0.74; d = smin(d, e, 0.004); } } return d; });
}
const furHem = (from) => ({ trim: (u, v, m) => (v > from ? MAT.fur : m), puff: (u, v) => (v > from - 0.02 ? 0.016 * smooth(from - 0.02, from + 0.02, v) : 0) });
const ragged = (seed, deep) => (u, v) => Math.max(v - 1 + deep * (0.45 + 0.55 * noise(u * 26, seed, 1) + 0.45 * noise(u * 61, seed, 2)), 0.25 * (noise(u * 16, v * 11, seed) - 0.80 - 0.6 * smooth(0.62, 0.45, v))); // torn from the hem up, whole on the shoulders

// ---- The women ---------------------------------------------------------------------------------------------
const PEOPLE = [];
const put = (o) => PEOPLE.push(Object.assign(o, { face: Object.assign({}, o.face, HEADS[o.id]) })), woman = (o) => put(Object.assign({ man: false, feet: STAND }, o)), man = (o) => put(Object.assign({ man: true, feet: STAND }, o));

{ // a wife in a long kirtle, a white wimple under a veil, a mantle held together at the breast
  const H = 1.62, k = H / 1.72;
  woman({ id: 'wife', H, age: 0.40, face: { w: 1.0, fat: 0.3, nose: [0.98, 0.95, 0] }, wear: ['wimple'], veil: { wide: 0.86, long: 0.62, front: 0.006 }, belt: { h: 0.012 },
    skirt: { hem: 0.035, width: 2.75, gather: 1.25, seed: 3 }, mantle: { length: 1.14, turn: 2.7, open: 0.70 }, seed: 3,
    hands: { L: { at: [0.030, 1.055 * k, 0.185], dir: [-0.95, 0.10, 0.28], palm: [0.10, 0.10, -1], curl: 0.35, pole: [0.8, -0.5, -0.3] }, R: { at: [-0.035, 1.045 * k, 0.205], dir: [0.95, 0.12, 0.20], palm: [0, 0.1, -1], curl: 0.40, pole: [-0.8, -0.5, -0.3] } },
    dyes: dyes('fair', 'brown', { 1: WOOL.madder, 2: WOOL.sky }) });
}
{ // a washerwoman, broad, sleeves rolled, her hair in a cloth, a basket of linen on her hip, the gown tucked up over the shift
  const H = 1.60, k = H / 1.72, m = [0.300, 0.955 * k, 0.050];
  woman({ id: 'washer', H, age: 0.50, wide: 1.10, girth: 0.45, hipsWide: 1.2, look: -0.10, face: { w: 1.05, fat: 0.55, jaw: 0.95, nose: [0.95, 1.12, 0] }, wear: [['kerchief', MAT.linen]], hair: 'none',
    top: { cuff: 0.52, roll: 1, sleeve: [0.018, 0.022, 0.02] }, arms: [0.050, 0.043, 0.027], belt: { h: 0.014, mat: MAT.cord, cord: true }, feet: { L: [0.100, 0.02, 0.25], R: [-0.105, -0.01, -0.30] },
    skirt: [{ mat: MAT.under, hem: 0.075, width: 2.2, gather: 1.1, seed: 5 }, { hem: 0.330, width: 2.35, gather: 1.35, seed: 6, uneven: 0.10 }], seed: 5,
    hands: { L: { at: [0.440, 0.985 * k, 0.215], dir: [0.10, 0.10, 1], palm: [-1, -0.15, 0], curl: 0.45, pole: [0.9, -0.2, -0.6] }, R: onHip(-1, k) },
    props: (p) => things.basket(p, m, 0.205, 0.170, [0.22, 1, 0.05], BONE.chest, { lumps: MAT.linen, size: [0.085, 0.050, 0.075], n: 6, soft: 0.05 }),
    dyes: dyes('ruddy', 'brown', { 1: WOOL.grey, 3: WOOL.flax }) });
}
{ // a fishwife: apron, a flat basket of fish on her head, one hand up to steady it, the other on her hip
  const H = 1.58, k = H / 1.72, top = 1.58 + 0.035;
  woman({ id: 'fishwife', H, age: 0.60, wide: 1.02, girth: 0.25, nod: -0.02, face: { w: 0.98, thin: 0.35, nose: [1.05, 1.0, 0.1], brow: 0.2 }, wear: [['kerchief', MAT.under]],
    top: { cuff: 0.80, sleeve: [0.017, 0.018, 0.016] }, arms: [0.046, 0.039, 0.025], belt: { h: 0.013, mat: MAT.cord, cord: true }, apron: { hemY: 0.30, half: 1.05 }, skirt: { hem: 0.115, width: 2.3, gather: 1.25, seed: 9 }, seed: 9,
    hands: { L: onHip(1, k), R: { at: [-0.262, top + 0.030, 0.050], dir: [0.12, 0.93, 0.20], palm: [0.96, -0.15, -0.05], curl: 0.35, pole: [-1, 0.0, 0.15] } },
    props: (p) => { p.item('props', MAT.linen, () => [BONE.head, BONE.head, 0], (x, y, z) => { const q = Math.hypot(x - p.J.head[0], z - p.J.head[2] + 0.01); return Math.hypot(q - 0.058, (y - top + 0.012) * 1.1) - 0.024 + 0.003 * Math.sin(Math.atan2(x, z) * 14); });
      things.basket(p, [p.J.head[0], top, p.J.head[2] - 0.01], 0.270, 0.075, [0.03, 1, 0.02], BONE.head); const c = [p.J.head[0], top + 0.070, p.J.head[2] - 0.01];
      p.item('props', MAT.iron, () => [BONE.head, BONE.head, 0], (x, y, z) => { let d = 9; for (let i = 0; i < 9; i++) { const a = i * 0.72 - 0.3, ox = ((i % 3) - 1) * 0.120 + 0.02 * Math.sin(i * 4), oz = (Math.floor(i / 3) - 1) * 0.115, F = [c[0] + ox, c[1] + 0.012 + 0.010 * (i % 2), c[2] + oz], u = [Math.sin(a), 0, Math.cos(a)], l = (x - F[0]) * u[0] + (z - F[2]) * u[2], q = Math.hypot((x - F[0]) * u[2] - (z - F[2]) * u[0], (y - F[1]) * 1.25), r = l > 0.075 ? 0.004 + (l - 0.075) * 0.75 : 0.026 * Math.sqrt(Math.max(0, 1 - ((l + 0.015) / 0.092) ** 2)); d = Math.min(d, Math.max(q - r, Math.abs(l) - 0.108) * 0.7); } return d; }); },
    dyes: dyes('olive', 'black', { 1: WOOL.woad, 3: WOOL.ochre, 10: [0.22, 0.24, 0.26] }) });
}
{ // an old woman bent under a shawl, a stick
  const H = 1.56, tip = [-0.235, 0.012, 0.500];
  woman({ id: 'crone', H, age: 1.0, stoop: 0.62, wide: 0.94, sag: 1, nod: 0.16, face: { w: 0.97, thin: 1, nose: [1.06, 1.05, 0.2], brow: 0.3, chin: 1.03, lips: 0.7 }, wear: [['shawl', MAT.over]], hair: 'drawn',
    skirt: { hem: 0.040, width: 2.35, gather: 1.3, seed: 12 }, mantle: { length: 0.60, turn: 3.5, open: 0.30, r: 0.098, y: 1.262, back: 0.18, bind: 'chest' }, seed: 12, feet: { L: [0.080, 0.045, 0.12], R: [-0.080, 0.0, -0.15] }, drop: 0.02,
    hands: { L: { at: [0.030, 0.985, 0.330], dir: [-0.80, 0.42, 0.10], palm: [0, -0.1, -1], curl: 0.85, pole: [0.7, -0.6, -0.2] }, R: { at: [-0.215, 0.800, 0.490], dir: [0.10, -0.42, 0.90], palm: [0.98, 0.0, 0.0], curl: 0.95, pole: [-0.7, -0.3, -0.7] } },
    props: (p) => things.stick(p, [-0.212, 0.850, 0.485], tip, 0.0125, BONE.foreR, { knots: 0.004 }),
    dyes: dyes('grey', 'white', { 1: WOOL.dark, 2: WOOL.moss, 3: WOOL.undyed }) });
}
{ // a young woman, a plait down her back, a yoke with two buckets
  const H = 1.65, k = H / 1.72;
  woman({ id: 'maid', H, age: 0.05, wide: 0.98, nod: 0.02, face: { w: 0.96, jaw: 0.82, fat: 0.30, nose: [0.90, 0.86, -0.5], lips: 1.25 }, hair: 'drawn', feet: { L: [0.090, 0.06, 0.12], R: [-0.090, -0.05, -0.15] },
    more: { props: 2.4 }, top: { cuff: 0.92, sleeve: [0.011, 0.010, 0.010], neck: 0.082 }, belt: { h: 0.012 }, skirt: { hem: 0.150, width: 2.35, gather: 1.2, seed: 15 }, seed: 15,
    hands: { L: { at: [0.545, 1.115 * k, 0.040], dir: [0.20, 0.35, 0.90], palm: [-0.95, 0.1, 0.2], curl: 0.95, pole: [0.2, -1, -0.4] }, R: { at: [-0.545, 1.115 * k, 0.040], dir: [-0.20, 0.35, 0.90], palm: [0.95, 0.1, 0.2], curl: 0.95, pole: [-0.2, -1, -0.4] } },
    props: (p) => { const y = p.J.neck[1] - 0.018, z = p.J.neck[2] - 0.035; p.prop(MAT.wood, BONE.chest, (x, yy2, zz) => { const a = Math.abs(x), h = y + 0.018 * Math.cos(Math.min(1, a / 0.60) * 2.2) + 0.012, w = 0.030 - 0.015 * smooth(0.15, 0.55, a); return Math.max(Math.hypot((yy2 - h) * 1.35, zz - z) - w, a - 0.605) * 0.8; }, true);
      for (const [n, sd, sw] of [['L', 1, 'swingA'], ['R', -1, 'swingB']]) { const c = [sd * 0.560, 0.365, z + 0.055]; p.swing[sw] = [sd * 0.560, y, z + 0.02]; things.bucket(p, c, 0.135, 0.245, BONE[sw], [sd * 0.565, y - 0.01, z + 0.010]); } const hd = p.J.head, nk = p.J.neck, down = (y, x) => { let z2 = 0.32; while (z2 > 0 && p.trunk(x, nk[1] + y, z2) > 0.012) z2 -= 0.004; return [x, nk[1] + y, z2]; }; // over the left shoulder and down in front
      plait(p, [[0.020, hd[1] - 0.045, hd[2] - 0.095], [0.066, nk[1] + 0.046, nk[2] - 0.030], [0.092, nk[1] + 0.012, nk[2] + 0.050], down(-0.10, 0.088), down(-0.21, 0.080), down(-0.33, 0.084)], 0.023); },
    dyes: dyes('pale', 'red', { 1: WOOL.moss, 3: WOOL.linen }) });
}
{ // a merchant's wife: linen crown and net, a blue gown with a fur edge that touches the ground, a lantern
  const H = 1.67, k = H / 1.72;
  woman({ id: 'lady', H, age: 0.45, look: 0.05, face: { w: 0.99, fat: 0.15, nose: [1.0, 0.88, 0.1], brow: 0.05 }, hair: 'none', wear: [['net', MAT.hair], ['fillet', MAT.linen]], top: { neck: 0.096, sleeve: [0.012, 0.011, 0.012] }, belt: { h: 0.011, mat: MAT.iron },
    skirt: Object.assign({ hem: 0.004, width: 3.1, gather: 1.15, slack: 1.05, seed: 18 }, furHem(0.945)), mantle: { mat: MAT.over, length: 1.02, turn: 2.5, open: 0.95, r: 0.115, y: 1.415, seed: 21, trim: (u, v, m) => (u < 0.028 || u > 0.972 || v < 0.05 ? MAT.fur : m), puff: (u, v) => (u < 0.04 || u > 0.96 || v < 0.06 ? 0.012 : 0) }, seed: 18,
    hands: { R: { at: [-0.265, 1.080 * k, 0.165], dir: [0.10, -0.05, 1], palm: [0.15, -1, 0], curl: 0.30, pole: [-0.5, -0.9, -0.4] }, L: { at: [0.250, 1.010 * k, 0.250], dir: [-0.15, -0.15, 1], palm: [-0.95, -0.2, 0], curl: 0.95, pole: [0.4, -0.9, -0.3] } },
    props: (p) => { const c = [0.250, 0.770, 0.262]; p.swing.swingA = [0.250, 1.010 * k, 0.255]; things.lantern(p, c, 1.15, BONE.swingA, [0.250, 1.010 * k, 0.257]); p.lamp = c; },
    dyes: dyes('pale', 'chestnut', { 1: WOOL.woad, 2: WOOL.plum, 13: [0.23, 0.17, 0.12] }) });
}
{ // an alewife, stout, sleeves to the elbow, a jug on her arm and a white apron
  const H = 1.57, k = H / 1.72;
  woman({ id: 'alewife', H, age: 0.55, wide: 1.13, girth: 1.0, hipsWide: 1.28, look: 0.06, face: { w: 1.08, fat: 1.1, jaw: 1.02, nose: [0.90, 1.15, -0.3], lips: 1.1 }, wear: [['coif', MAT.linen]], hair: 'none', headSize: 1.02, more: { props: 1.7 },
    top: { cuff: 0.60, roll: 1, sleeve: [0.020, 0.024, 0.02] }, arms: [0.055, 0.047, 0.028], belt: { h: 0.014, mat: MAT.linen }, apron: { hemY: 0.22, half: 1.15, bib: 0.03 }, skirt: { hem: 0.070, width: 2.7, gather: 1.2, seed: 24 }, seed: 24, feet: { L: [0.110, 0.01, 0.30], R: [-0.110, 0.0, -0.28] },
    hands: { L: { at: [0.150, 1.130 * k, 0.330], dir: [-0.55, 0.05, 0.80], palm: [-0.6, 0.30, -0.6], curl: 0.40, pole: [0.8, -0.6, -0.4] }, R: hang(-1, k, 0.075, 0.09) },
    props: (p) => { things.jug(p, [0.085, 1.085 * k, 0.335], 1.10, BONE.foreL); },
    dyes: dyes('ruddy', 'fair', { 1: WOOL.ochre, 3: WOOL.flax, 14: CLAY }) });
}
{ // a nun: black over white, hands in her sleeves
  const H = 1.70, k = H / 1.72;
  woman({ id: 'nun', H, age: 0.60, wide: 0.95, nod: 0.12, face: { w: 0.95, thin: 0.6, nose: [1.06, 0.88, 0.1], lips: 0.85 }, wear: ['wimple'], veil: { wide: 0.98, long: 0.86, front: 0.0, mat: MAT.over, y: 0.074, off: 0.014 }, top: { bell: 0.075, sleeve: [0.024, 0.030, 0.030], ease: 0.018 },
    skirt: { hem: 0.020, width: 2.55, gather: 1.15, seed: 27 }, seed: 27, feet: { L: [0.070, 0.03, 0.10], R: [-0.070, 0.0, -0.10] },
    hands: { L: { at: [-0.055, 1.085 * k, 0.190], dir: [-0.98, 0.0, 0.10], palm: [0, 0.1, -1], curl: 0.4, pole: [0.8, -0.6, -0.1], hidden: true }, R: { at: [0.055, 1.080 * k, 0.215], dir: [0.98, 0.0, 0.05], palm: [0, 0.1, -1], curl: 0.4, pole: [-0.8, -0.6, -0.1], hidden: true } },
    dyes: dyes('pale', 'grey', { 1: WOOL.black, 2: [0.026, 0.025, 0.028] }) });
}
{ // a woman in a hooded cloak, a covered basket on her arm
  const H = 1.63, k = H / 1.72;
  woman({ id: 'cloaked', H, age: 0.30, look: 0.08, face: { w: 0.96, jaw: 0.84, nose: [0.95, 0.9, -0.1] }, hair: 'drawn', wear: [['hood', MAT.over, { peak: 0.02 }]], belt: { h: 0.012 }, skirt: { hem: 0.050, width: 2.4, gather: 1.15, seed: 30 }, seed: 30, feet: WALK,
    mantle: { length: 1.06, turn: 3.1, open: 0.34, r: 0.112, y: 1.405, seed: 31 },
    hands: { L: { at: [0.115, 1.075 * k, 0.285], dir: [-0.75, 0.10, 0.62], palm: [-0.3, 0.2, -0.9], curl: 0.6, pole: [0.8, -0.7, -0.3] }, R: hang(-1, k, 0.0, 0.05) },
    props: (p) => { const e = lerp(p.J.elbowL, p.J.wristL, 0.42); things.basket(p, [e[0] + 0.010, e[1] - 0.215, e[2] + 0.020], 0.150, 0.120, [0, 1, 0.04], BONE.foreL, { lumps: MAT.linen, size: [0.080, 0.036, 0.072], n: 5, soft: 0.05, handle: 0.125 }); },
    dyes: dyes('fair', 'chestnut', { 1: WOOL.rose, 2: WOOL.green }) });
}
{ // a market woman with a tall pannier of cabbages on her back, a straw-coloured veil tied behind
  const H = 1.61, k = H / 1.72;
  woman({ id: 'market', H, age: 0.70, stoop: 0.24, wide: 1.04, girth: 0.2, look: -0.05, nod: 0.02, face: { w: 1.0, thin: 0.5, nose: [1.05, 1.05, 0.2], brow: 0.2, lips: 0.9 }, wear: [['kerchief', MAT.over]], belt: { h: 0.014 }, top: { cuff: 0.93, sleeve: [0.016, 0.015, 0.014] },
    apron: { mat: MAT.under, hemY: 0.34, half: 0.95 }, skirt: { hem: 0.130, width: 2.2, gather: 1.25, seed: 33 }, seed: 33, feet: WALK,
    hands: { L: { at: [0.120, 1.200 * k, 0.165], dir: [-0.15, 0.95, 0.10], palm: [-0.2, 0, -1], curl: 0.92, pole: [0.8, -0.6, 0.0] }, R: { at: [-0.120, 1.205 * k, 0.165], dir: [0.15, 0.95, 0.10], palm: [0.2, 0, -1], curl: 0.92, pole: [-0.8, -0.6, 0.0] } },
    props: (p) => { const c = p.J.chest; things.basket(p, [0, 0.905 * k, c[2] - 0.300], 0.200, 0.520, [0, 1, -0.16], BONE.chest, { lumps: MAT.food, size: [0.088, 0.078, 0.086], n: 7, soft: 0.012 }); for (const sd of [-1, 1]) { const a = p.J['shoulder' + (sd > 0 ? 'L' : 'R')]; p.prop(MAT.leather, BONE.chest, (x, y, z) => Math.max(Math.abs(p.trunk(x, y, z) - 0.0035) - 0.0075, Math.abs(x - sd * 0.105 - (y - a[1]) * 0.03 * sd) - 0.017, 1.10 * k - y)); } },
    dyes: dyes('brown', 'grey', { 1: WOOL.russet, 2: WOOL.weld, 3: WOOL.undyed, 14: [0.085, 0.150, 0.050] }) });
}

// ---- The men ------------------------------------------------------------------------------------------------
{ // a merchant: a long gown with fur at the neck, a coif under a felt cap, a purse; his left arm is offered
  const H = 1.74, k = H / 1.72;
  man({ id: 'merchant', H, age: 0.60, wide: 1.06, girth: 1.05, look: -0.06, face: { w: 1.06, fat: 0.9, jaw: 1.05, nose: [1.02, 1.12, 0.1] }, wear: ['coif', ['felt', MAT.over]], beard: 'short', top: { ease: 0.016, sleeve: [0.020, 0.020, 0.018] }, belt: { h: 0.019 },
    skirt: Object.assign({ hem: 0.110, width: 2.55, gather: 1.12, seed: 36 }, furHem(0.955)), seed: 36, feet: { L: [0.105, 0.02, 0.30], R: [-0.105, 0.0, -0.30] },
    hands: { L: { at: [0.140, 1.085 * k, 0.285], dir: [-0.70, 0.06, 0.70], palm: [-0.3, -0.7, -0.5], curl: 0.45, pole: [1, -0.5, -0.5] }, R: { at: [-0.225, 1.150 * k, 0.300], dir: [0.20, 0.35, 0.90], palm: [0.45, 0.85, -0.2], curl: 0.22, spread: 0.6, pole: [-0.5, -0.9, -0.3] } },
    props: (p) => { things.purse(p, -1, k); p.item('props', MAT.fur, p.wTorso, (() => { const n = p.J.neck; return (x, y, z) => { const dx = x - n[0], dz = z - n[2] - 0.010, a = Math.atan2(dx, dz), r = Math.hypot(dx / 1.22, dz), y0 = n[1] - 0.010 - 0.055 * (0.5 + 0.5 * Math.cos(a)); return Math.hypot(r - 0.090, y - y0) - 0.029 + 0.005 * noise(x * 60, y * 60, z * 60); }; })()); },
    dyes: dyes('ruddy', 'grey', { 1: WOOL.plum, 2: WOOL.dark, 13: [0.20, 0.13, 0.08] }) });
}
{ // a porter under a sack, bent, both hands at its neck, bare calves
  const H = 1.71, k = H / 1.72;
  man({ id: 'porter', H, age: 0.35, stoop: 0.40, wide: 1.12, look: 0.05, nod: 0.0, face: { w: 1.02, jaw: 1.05, nose: [0.98, 1.1, 0], brow: 0.8 }, hair: 'crop', beard: 'short', top: { cuff: 0.62, roll: 1, sleeve: [0.017, 0.017, 0.017] }, arms: [0.058, 0.050, 0.030], belt: { cord: true, mat: MAT.cord },
    skirt: { hem: 0.560, width: 1.75, gather: 1.15, seed: 39, uneven: 0.05 }, seed: 39, feet: { L: [0.110, 0.14, 0.15], R: [-0.110, -0.10, -0.20] }, drop: 0.035,
    hands: { L: { at: [0.115, 1.440 * k, 0.225], dir: [-0.30, 0.75, -0.40], palm: [-0.4, -0.2, -0.8], curl: 0.9, pole: [0.9, -0.6, 0.5] }, R: { at: [-0.075, 1.415 * k, 0.245], dir: [0.30, 0.75, -0.40], palm: [0.4, -0.2, -0.8], curl: 0.9, pole: [-0.9, -0.6, 0.5] } },
    props: (p) => { const c = p.J.chest, n = p.J.neck, a = [c[0] - 0.02, c[1] - 0.10, c[2] - 0.250], b = [n[0] + 0.03, n[1] + 0.115, n[2] - 0.190], m = [0.10, n[1] + 0.090, n[2] + 0.020], f = rod(a, 0.190, b, 0.165), g = rod(b, 0.125, m, 0.050), h = rod(m, 0.045, [0.030, 1.440 * k, 0.215], 0.030); p.prop(MAT.sack, BONE.chest, (x, y, z) => { let d = smin(f(x, y, z), g(x, y, z), 0.12); d = smin(d, h(x, y, z), 0.05); return d + 0.010 * Math.sin((y * 0.8 + x * 0.6) * 34 + noise(x * 6, y * 6, z * 6) * 4) + 0.006 * noise(x * 18, y * 18, z * 18); }, true); },
    dyes: dyes('brown', 'black', { 1: WOOL.undyed, 5: WOOL.brown }) });
}
{ // a carter: straw hat over a coif, a short tunic, long hose, boots, his goad over the shoulder
  const H = 1.77, k = H / 1.72;
  man({ id: 'carter', H, age: 0.45, wide: 1.02, look: 0.10, face: { w: 0.97, thin: 0.6, jaw: 1.02, chin: 1.05, nose: [1.08, 0.95, 0.2] }, wear: ['coif', ['straw', MAT.wicker]], stubble: 0.9, top: { sleeve: [0.015, 0.014, 0.012] }, belt: { h: 0.018 }, boot: true,
    skirt: { hem: 0.620, width: 1.70, gather: 1.15, seed: 42 }, seed: 42, feet: { L: [0.120, 0.04, 0.30], R: [-0.100, -0.02, -0.20] },
    hands: { R: { at: [-0.155, 1.275 * k, 0.185], dir: [0.55, 0.65, 0.20], palm: [0.4, -0.2, -0.9], curl: 0.95, pole: [-0.9, -0.7, 0.1] }, L: { at: [0.125, 1.020 * k, 0.150], dir: [-0.55, -0.75, 0.15], palm: [-0.3, 0, -1], curl: 0.6, pole: [1, -0.2, -0.5] } },
    props: (p) => things.stick(p, [-0.095, 1.180 * k, 0.225], [-0.400, 1.830 * k, -0.330], 0.0125, BONE.foreR, { thin: 0.6 }),
    dyes: dyes('brown', 'fair', { 1: WOOL.russet, 5: WOOL.grey, 6: [0.070, 0.040, 0.024] }) });
}
{ // a smith: broad, bald, bearded, a leather apron, bare forearms, his hammer
  const H = 1.81, k = H / 1.72;
  man({ id: 'smith', H, age: 0.50, wide: 1.20, girth: 0.35, look: -0.05, headSize: 1.0, handSize: 1.12, face: { w: 1.05, jaw: 1.12, brow: 1.1, nose: [0.98, 1.18, 0.1] }, hair: 'receding', beard: 'full', top: { cuff: 0.50, roll: 1, sleeve: [0.018, 0.020, 0.02] }, arms: [0.066, 0.058, 0.035], belt: { h: 0.016 },
    apron: { mat: MAT.leather, hemY: 0.42, half: 1.10, bib: 0.05, stiff: 0.6, flare: 1.12 }, skirt: { hem: 0.540, width: 1.90, gather: 1.1, seed: 45 }, seed: 45, feet: { L: [0.130, 0.02, 0.28], R: [-0.130, 0.0, -0.30] },
    hands: { L: onHip(1, k), R: Object.assign(hang(-1, k, 0.075, 0.075), { dir: [-0.05, -0.75, 0.65], palm: [1, 0, 0], curl: 0.95, free: 0.45 }) },
    props: (p) => { const q = [-0.312 * k, 0.790 * k, 0.075], d = norm([0.02, -0.62, 0.78]); things.stick(p, add(q, mul(d, -0.10)), add(q, mul(d, 0.27)), 0.0125, BONE.foreR); const h = add(q, mul(d, 0.265)), u = [0, 0.78, 0.62]; p.prop(MAT.iron, BONE.foreR, (x, y, z) => { const v = [x - h[0], y - h[1], z - h[2]], a = Math.abs(dot(v, u)) - 0.062, b = Math.abs(v[0]) - 0.023, c = Math.abs(dot(v, d)) - 0.024; return Math.max(a, b, c); }); },
    dyes: dyes('ruddy', 'black', { 1: WOOL.grey, 5: WOOL.dark, 6: [0.105, 0.058, 0.032] }) });
}
{ // a watchman: an iron hat over a coif, a quilted coat, a spear, a lantern
  const H = 1.78, k = H / 1.72, at = [-0.345, 1.200 * k, 0.215];
  man({ id: 'watchman', H, age: 0.45, wide: 1.08, look: 0.0, face: { w: 1.0, jaw: 1.08, nose: [1.0, 1.02, 0.15], brow: 0.9 }, wear: ['coif', ['kettle', MAT.iron]], beard: 'short', top: { quilt: true, high: true, ease: 0.024, sleeve: [0.026, 0.024, 0.018] }, mitts: true, belt: { h: 0.022 }, boot: true,
    skirt: { hem: 0.600, width: 1.55, gather: 1.0, stiff: 0.35, seed: 48 }, seed: 48, feet: { L: [0.125, 0.03, 0.30], R: [-0.125, 0.0, -0.32] },
    hands: { R: { at, dir: [0.35, 0.05, 0.93], palm: [0.93, 0.0, -0.35], curl: 0.95, pole: [-0.6, -0.8, -0.4] }, L: { at: [0.275, 0.990 * k, 0.220], dir: [-0.10, -0.25, 1], palm: [-0.95, -0.2, 0], curl: 0.95, pole: [0.4, -0.8, -0.5] } },
    props: (p) => { things.stick(p, [at[0], 0.015, at[2]], [at[0], 2.080, at[2]], 0.0150, BONE.foreR, { thin: 0.85 }); const h = [at[0], 2.150, at[2]]; p.prop(MAT.iron, BONE.foreR, (x, y, z) => { const e = y - h[1], w = e > -0.06 ? 0.028 * (1 - (e + 0.06) / 0.225) : 0.028 * (1 + (e + 0.06) / 0.05); return Math.max((Math.abs(x - h[0]) + Math.abs(z - h[2]) * 2.6 - Math.max(w, 0)) * 0.6, Math.abs(e - 0.03) - 0.135, -9); }); p.prop(MAT.iron, BONE.foreR, rod([at[0], 2.02, at[2]], 0.018, [at[0], 2.095, at[2]], 0.012));
      const c = [0.275, 0.745 * k, 0.232]; p.swing.swingA = [0.275, 0.990 * k, 0.228]; things.lantern(p, c, 1.25, BONE.swingA, [0.275, 0.990 * k, 0.228]); p.lamp = c; },
    dyes: dyes('fair', 'brown', { 1: WOOL.undyed, 3: [0.075, 0.045, 0.028], 5: WOOL.madder }) });
}
{ // an old man, white beard to the breast, a staff taller than his shoulder, a long gown under a short mantle
  const H = 1.67, k = H / 1.72, at = [-0.300, 1.080 * k, 0.345];
  man({ id: 'elder', H, age: 1.0, stoop: 0.34, wide: 0.96, sag: 1, nod: 0.08, face: { w: 0.96, thin: 0.9, nose: [1.08, 1.02, 0.25], brow: 1.0, lips: 0.8 }, hair: 'bald', beard: 'long', wear: [], top: { sleeve: [0.018, 0.018, 0.020] }, belt: { h: 0.014 },
    skirt: { hem: 0.090, width: 2.25, gather: 1.2, seed: 51 }, mantle: { length: 0.78, turn: 3.0, open: 0.55, r: 0.10, y: 1.395, seed: 52, off: 0.018 }, seed: 51, feet: { L: [0.085, 0.05, 0.20], R: [-0.090, 0.0, -0.22] },
    hands: { R: { at, dir: [0.20, 0.10, 0.96], palm: [0.96, 0, -0.2], curl: 0.95, pole: [-0.6, -0.8, -0.3] }, L: hang(1, k, -0.01, 0.10) },
    props: (p) => things.stick(p, [at[0] - 0.030, 0.012, at[2] + 0.080], [at[0] + 0.020, 1.560, at[2] - 0.035], 0.0155, BONE.foreR, { knots: 0.005, thin: 1.15 }),
    dyes: dyes('grey', 'white', { 1: WOOL.grey, 2: WOOL.brown }) });
}
{ // a beggar on a crutch, one leg bound and held up, a torn hood and cape, a bowl held out
  const H = 1.68, k = H / 1.72;
  man({ id: 'beggar', H, age: 0.70, stoop: 0.26, wide: 0.98, look: 0.05, roll: 0.05, face: { w: 0.95, thin: 1, nose: [1.04, 1.0, 0.1], brow: 0.7, lips: 0.85 }, beard: 'full', wear: [['hood', MAT.over, { peak: 0.05 }]], top: { cuff: 0.85, sleeve: [0.014, 0.015, 0.016] }, belt: { cord: true, mat: MAT.cord }, bareLeg: 'R',
    skirt: { hem: 0.440, width: 1.75, gather: 1.15, seed: 54, cut: ragged(3, 0.16) }, mantle: { length: 0.50, turn: 4.4, open: 0.10, r: 0.105, y: 1.40, closed: true, seed: 55, cut: ragged(9, 0.26), bind: 'chest' }, seed: 54, shift: 0.02, feet: { L: [0.060, 0.03, 0.15], R: [-0.125, -0.155, -0.10, 0.150] },
    hands: { R: { at: [-0.285, 0.935 * k, 0.085], dir: [0.05, -0.30, 0.95], palm: [0.98, 0, 0], curl: 0.95, pole: [-0.5, -0.2, -1] }, L: { at: [0.135, 1.080 * k, 0.400], dir: [-0.15, 0.10, 1], palm: [0, 1, -0.1], curl: 0.45, pole: [0.5, -0.9, -0.2] } },
    props: (p) => { const s = p.J.shoulderR, a = [-0.262, s[1] - 0.085, s[2] + 0.005], b = [-0.330, 0.012, 0.115]; things.stick(p, a, b, 0.0155, BONE.chest, { knots: 0.004 }); things.stick(p, add(a, [0, 0.005, -0.075]), add(a, [0, 0.005, 0.085]), 0.018, BONE.chest); things.stick(p, [-0.285, 0.935 * k, 0.020], [-0.285, 0.935 * k, 0.140], 0.0110, BONE.chest);
      const c = [0.135, 1.112 * k, 0.405]; p.prop(MAT.wood, BONE.foreL, (x, y, z) => { const e = egg(c, [0.068, 0.050, 0.068])(x, y, z); return Math.max(Math.abs(e) - 0.006, y - c[1] - 0.004); }); const kn = p.J.kneeR, an = p.J.ankleR, f = rod(lerp(kn, an, 0.18), 0.055, lerp(kn, an, 0.95), 0.047); p.item('body', MAT.linen, (x, y) => [BONE.shinR, BONE.shinR, 0], (x, y, z) => f(x, y, z) + 0.0045 * Math.sin(y * 190 + x * 60) + 0.003 * noise(x * 30, y * 30, z * 30)); },
    dyes: dyes('grey', 'grey', { 1: WOOL.brown, 2: WOOL.undyed, 5: WOOL.dark, 4: [0.27, 0.235, 0.18] }) });
}
{ // a grey friar: shaven crown, hood back, a knotted rope, bare feet
  const H = 1.72, k = 1;
  man({ id: 'friar', H, age: 0.50, girth: 0.55, wide: 1.0, nod: 0.10, face: { w: 1.02, fat: 0.4, nose: [0.96, 1.05, 0], brow: 0.5 }, hair: 'ring', wear: [['hoodBack', MAT.gown]], stubble: 0.3, bare: true, top: { bell: 0.060, sleeve: [0.024, 0.026, 0.028], ease: 0.020 }, belt: { cord: true, mat: MAT.cord },
    skirt: { hem: 0.075, width: 2.40, gather: 1.2, seed: 57 }, seed: 57, feet: { L: [0.090, 0.05, 0.18], R: [-0.090, 0.0, -0.20] },
    hands: { L: { at: [0.028, 1.120, 0.245], dir: [-0.80, 0.30, 0.45], palm: [-0.2, 0, -1], curl: 0.55, pole: [0.9, -0.6, -0.1] }, R: { at: [-0.028, 1.110, 0.265], dir: [0.80, 0.30, 0.45], palm: [0.2, 0, -1], curl: 0.60, pole: [-0.9, -0.6, -0.1] } },
    props: (p) => { let z = 0.35; while (z > 0.05 && p.trunk(0.075, p.belt, z) > 0.012) z -= 0.004; things.tassels(p, p.wHang, [0.075, p.belt, z], [0.090, p.belt - 0.46, z + 0.055], 0.0078); things.tassels(p, p.wHang, [0.090, p.belt, z - 0.004], [0.122, p.belt - 0.38, z + 0.050], 0.0078); for (const t of [0.35, 0.55, 0.75]) things.lump(p, MAT.cord, p.wHang, lerp([0.075, p.belt, z], [0.090, p.belt - 0.46, z + 0.055], t), [0.0135, 0.016, 0.0135]); },
    dyes: dyes('fair', 'brown', { 1: WOOL.grey, 15: WOOL.linen }) });
}
{ // a baker: floury cap and apron, a board of loaves on his shoulder
  const H = 1.69, k = H / 1.72;
  man({ id: 'baker', H, age: 0.40, girth: 0.7, wide: 1.04, look: 0.12, roll: 0.06, face: { w: 1.05, fat: 0.7, nose: [0.93, 1.1, -0.3], brow: 0.3 }, hair: 'crop', wear: [['floury', MAT.linen]], stubble: 0.15, top: { cuff: [0.60, 0.62], roll: 1, sleeve: [0.018, 0.018, 0.018], mat: MAT.gown }, belt: { mat: MAT.linen, h: 0.012 },
    apron: { hemY: 0.34, half: 1.20, bib: 0.02 }, skirt: { hem: 0.520, width: 1.80, gather: 1.1, seed: 60 }, seed: 60, feet: { L: [0.105, 0.05, 0.24], R: [-0.105, 0.0, -0.26] },
    hands: { R: { at: [-0.265, 1.620 * k, 0.185], dir: [0.10, 0.40, -0.90], palm: [0.15, 0.95, 0.35], curl: 0.25, pole: [-0.7, -0.6, 0.5] }, L: hang(1, k, 0.02, 0.06) },
    props: (p) => { const y = 1.655 * k, x0 = -0.268; p.prop(MAT.wood, BONE.chest, (x, yy, z) => Math.max(Math.abs(yy - y) - 0.011, Math.abs(x - x0) - 0.125, Math.abs(z - 0.04) - 0.46) - 0.002, false); for (let i = 0; i < 8; i++) things.lump(p, MAT.food, BONE.chest, [x0 + (i % 2 ? 0.062 : -0.062), y + 0.046, -0.340 + Math.floor(i / 2) * 0.245], [0.061, 0.044, 0.098], 0.006); },
    dyes: dyes('pale', 'fair', { 1: WOOL.flax, 5: WOOL.undyed, 4: [0.47, 0.45, 0.41] }) });
}
{ // a young man: a short red hood with its cape, a short blue tunic, close hose, a dagger at his belt; he rests an arm
  const H = 1.79, k = H / 1.72;
  man({ id: 'youth', H, age: 0.10, wide: 1.0, look: -0.12, roll: 0.03, shift: 0.035, lean: 0.03, face: { w: 0.96, jaw: 0.95, nose: [0.97, 0.9, -0.1], brow: 0.35, lips: 1.1 }, hair: 'bob', wear: [['hood', MAT.over, { peak: 0.09 }]], stubble: 0.25, top: { ease: 0.009, sleeve: [0.010, 0.009, 0.008] }, belt: { h: 0.015 },
    skirt: { hem: 0.690, width: 1.42, gather: 1.1, seed: 63 }, mantle: { length: 0.285, turn: 5.0, closed: true, r: 0.088, y: 1.565, step: 0.020, seed: 64, bind: 'chest', dip: 0.02 }, seed: 63, feet: { L: [0.085, -0.02, 0.12], R: [-0.150, 0.11, -0.45] },
    hands: { L: { at: [0.430, 0.935, 0.120], dir: [0.10, -0.10, 1], palm: [-0.1, -1, -0.1], curl: 0.28, pole: [0.7, -0.2, -0.8] }, R: { at: [-0.145, 1.010 * k, 0.140], dir: [0.50, -0.80, 0.15], palm: [0.3, 0, -1], curl: 0.65, pole: [-1, -0.1, -0.5] } },
    props: (p) => { let z = 0.30; while (z > 0.02 && p.trunk(0.02, p.belt, z) > 0.008) z -= 0.004; const a = [-0.055, p.belt + 0.025, z + 0.022], b = [0.105, p.belt - 0.215, z + 0.040]; things.stick(p, a, b, 0.0135, p.wTorso, { mat: MAT.leather, thin: 0.55 }); things.stick(p, a, add(a, mul(norm(sub(a, b)), 0.105)), 0.0100, p.wTorso, { mat: MAT.wood }); const g = norm(cross(sub(a, b), [0, 0, 1])); things.stick(p, add(a, mul(g, 0.036)), add(a, mul(g, -0.036)), 0.0070, p.wTorso, { mat: MAT.iron }); },
    dyes: dyes('fair', 'chestnut', { 1: WOOL.woad, 2: WOOL.madder, 5: WOOL.moss }) });
}
{ // a tall man in a long hooded cloak, the edge held in one hand
  const H = 1.84, k = H / 1.72;
  man({ id: 'traveller', H, age: 0.50, wide: 1.10, look: 0.05, face: { w: 1.0, jaw: 1.05, nose: [1.06, 1.0, 0.2], brow: 0.9 }, beard: 'full', wear: [['hood', MAT.over, { deep: 0.012, peak: 0.03 }]], belt: { h: 0.018 }, boot: true, skirt: { hem: 0.420, width: 2.1, gather: 1.15, seed: 66 }, mantle: { length: 1.16, turn: 3.1, open: 0.36, r: 0.115, y: 1.560, seed: 67 }, seed: 66, feet: { L: [0.110, 0.09, 0.15], R: [-0.110, -0.06, -0.18] },
    hands: { L: { at: [0.060, 1.215 * k, 0.215], dir: [-0.75, 0.40, 0.20], palm: [-0.1, 0, -1], curl: 0.85, pole: [0.8, -0.7, -0.1] }, R: hang(-1, k, -0.012, -0.015) },
    dyes: dyes('fair', 'brown', { 1: WOOL.moss, 2: WOOL.brown }) });
}

// ---- The drinkers in the tavern: only what the window shows, from the table up -----------------------------
/* Seated: hips low, knees ahead. The table top is .835 over the floor they stand on. */
const SIT = { inside: true, cutLow: 0.52, drop: 0.405, feet: { L: [0.115, 0.36, 0.1], R: [-0.115, 0.38, -0.1] } }, TOP = 0.835;
const mug = (p, c, bone) => p.prop(MAT.wood, bone, (x, y, z) => { const e = y - c[1], q = Math.hypot(x - c[0], z - c[2]); return Math.min(Math.max(q - 0.044 + 0.05 * Math.max(0, e - 0.02) * 0.2, -e, e - 0.118, 0.034 - q - Math.max(0, 0.10 - e) * 9), Math.max(Math.hypot(Math.hypot(e - 0.062, z - c[2] - 0.050) - 0.030, x - c[0]) - 0.0075, 0.036 - q)); });
const onTable = (side, x, z, turn) => ({ at: [side * x, TOP + 0.045, z], dir: [-side * (turn || 0.35), -0.05, 1], palm: [-side * 0.25, -1, 0], curl: 0.25, pole: [side * 0.8, -0.75, -0.35] });
{ // he lifts his cup, an elbow on the table
  const H = 1.74, c = [-0.085, 1.045, 0.285];
  man(Object.assign({ id: 'cup', H, age: 0.40, wide: 1.06, look: -0.10, nod: 0.02, face: { w: 1.02, jaw: 1.05, nose: [1.0, 1.08, 0.1], brow: 0.8 }, hair: 'bob', beard: 'short', top: { cuff: [1, 0.86], sleeve: [0.018, 0.018, 0.016] }, belt: { h: 0.018 }, seed: 71,
    hands: { L: onTable(1, 0.17, 0.33, 0.6), R: { at: [-0.090, 1.095, 0.225], dir: [0.45, 0.10, 0.85], palm: [0.80, 0, -0.45], curl: 0.72, pole: [-0.75, -0.75, 0.10] } },
    props: (p) => mug(p, c, BONE.foreR), dyes: dyes('ruddy', 'chestnut', { 1: WOOL.russet }) }, SIT));
}
{ // he stands over the table and leans on both hands
  const H = 1.80;
  man({ id: 'over', inside: true, cutLow: 0.52, H, age: 0.50, stoop: 0.42, wide: 1.12, girth: 0.6, look: 0.18, face: { w: 1.05, jaw: 1.06, fat: 0.5, nose: [1.0, 1.12, 0] }, wear: ['coif'], stubble: 0.7, top: { cuff: 0.70, roll: 1, sleeve: [0.018, 0.018, 0.017] }, arms: [0.058, 0.049, 0.030], belt: { h: 0.018 }, seed: 73,
    hands: { L: { at: [0.250, TOP + 0.050, 0.500], dir: [-0.10, -0.25, 1], palm: [0, -1, -0.25], curl: 0.2, spread: 0.5, pole: [0.8, 0.0, -0.8] }, R: { at: [-0.250, TOP + 0.050, 0.480], dir: [0.15, -0.25, 1], palm: [0, -1, -0.25], curl: 0.2, spread: 0.5, pole: [-0.8, 0.0, -0.8] } },
    dyes: dyes('fair', 'brown', { 1: WOOL.moss }) });
}
{ // she serves: a cloth round her hair, a jug in her hand
  const H = 1.63, k = H / 1.72;
  woman({ id: 'serve', inside: true, cutLow: 0.52, H, age: 0.25, look: -0.15, nod: 0.10, face: { w: 0.97, fat: 0.4 }, wear: [['kerchief', MAT.linen]], top: { cuff: 0.66, roll: 1, neck: 0.092, sleeve: [0.017, 0.018, 0.016] }, belt: { h: 0.012, mat: MAT.linen }, apron: { hemY: 0.40, half: 1.0, bib: 0.02 }, skirt: { hem: 0.35, width: 1.9, gather: 1.2, seed: 75 }, seed: 75,
    hands: { R: { at: [-0.175, 1.150 * k, 0.325], dir: [0.25, 0.10, 0.95], palm: [0.90, 0, -0.3], curl: 0.90, pole: [-0.8, -0.7, -0.2] }, L: onHip(1, k) },
    props: (p) => things.jug(p, [-0.105, 0.960 * k, 0.365], 1.0, BONE.foreR), dyes: dyes('pale', 'fair', { 1: WOOL.madder, 14: CLAY }) });
}
{ // an old one, both hands round his mug, his hood back
  const H = 1.68, c = [0.000, TOP + 0.005, 0.355];
  man(Object.assign({ id: 'mug', H, age: 0.95, stoop: 0.22, wide: 1.0, look: 0.10, nod: 0.16, face: { w: 0.98, thin: 0.8, nose: [1.06, 1.05, 0.2], brow: 0.9 }, hair: 'receding', beard: 'full', wear: [['hoodBack', MAT.over]], top: { sleeve: [0.019, 0.019, 0.018] }, belt: { h: 0.018 }, seed: 77,
    hands: { L: { at: [0.062, TOP + 0.062, 0.320], dir: [-0.42, 0.0, 0.90], palm: [-0.90, 0, -0.40], curl: 0.62, pole: [0.9, -0.6, -0.2] }, R: { at: [-0.062, TOP + 0.066, 0.320], dir: [0.42, 0.0, 0.90], palm: [0.90, 0, -0.40], curl: 0.62, pole: [-0.9, -0.6, -0.2] } },
    props: (p) => mug(p, c, BONE.chest), dyes: dyes('fair', 'grey', { 1: WOOL.grey, 2: WOOL.brown }) }, SIT));
}
{ // he tells a story: one hand up and open, the other flat on the board
  const H = 1.76;
  man(Object.assign({ id: 'tale', H, age: 0.60, wide: 1.05, girth: 0.8, look: 0.05, face: { w: 1.04, fat: 0.6, nose: [0.96, 1.12, -0.2], brow: 0.5 }, wear: [['felt', MAT.over]], hair: 'crop', beard: 'short', top: { sleeve: [0.019, 0.019, 0.018] }, belt: { h: 0.018 }, seed: 79,
    hands: { R: onTable(-1, 0.19, 0.34, 0.5), L: { at: [0.265, 1.185, 0.330], dir: [0.10, 0.80, 0.55], palm: [-0.55, 0.30, -0.6], curl: 0.22, spread: 0.7, pole: [0.75, -0.9, 0.0] } },
    dyes: dyes('ruddy', 'brown', { 1: WOOL.woad, 2: WOOL.madder }) }, SIT));
}

module.exports = { PEOPLE, DYE, WOOL, SKIN, HAIRS };
