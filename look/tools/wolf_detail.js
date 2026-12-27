/* What is too fine for triangles, as a height over the sculpted surface: pores and leather, folds along the
 * limbs, veins, the creases at every joint, and the wet locks where fur grows. Only the baked pictures see it. */
'use strict';
const { J, sub, add, mul, dot, len, norm, mix, clamp, smooth, FINGERS, THUMB, TOES, P, h } = require('./wolf_sculpt.js');

const fract = (x) => x - Math.floor(x);
function hash(i, j, k) { let n = (i * 374761393 + j * 668265263 + k * 1440662683) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k), e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), hh = hash(i + 1, j + 1, k + 1);
  const x0 = a + (b - a) * u, x1 = c + (d - c) * u, x2 = e + (f - e) * u, x3 = g + (hh - g) * u, y0 = x0 + (x1 - x0) * v, y1 = x2 + (x3 - x2) * v;
  return y0 + (y1 - y0) * w;
}
/* 1 on the winding lines where the noise passes its middle, falling to 0 within `wide`. */
const vein = (x, y, z, wide) => { const t = 1 - Math.abs(noise(x, y, z) - 0.5) / wide; return t > 0 ? t * t * (3 - 2 * t) : 0; };

/* Creases: rings of folds across a joint. { c, n: along the limb, r: reach, gap, depth } */
const CREASES = [];
const crease = (c, n, r, gap, depth) => CREASES.push({ c, n: norm(n), r, gap, depth });
for (const e of [-1, 1]) {
  const s = e < 0 ? 'L' : 'R', W = J['wrist' + s], Ba = J['ball' + s];
  for (const d of [...FINGERS, THUMB]) for (const i of [1, 2]) { const p = d.pts.map((q) => P(W, e, ...q)); crease(add(p[i], [0, d.r * 0.5, 0]), sub(p[i + 1], p[i - 1]), d.r * 1.25, 0.0095, 0.0022); }
  for (const d of TOES) for (const i of [1, 2]) { const p = d.pts.map((q) => P(Ba, e, ...q)); crease(add(p[i], [0, d.r * 0.5, 0]), sub(p[i + 1], p[i - 1]), d.r * 1.25, 0.011, 0.0022); }
  crease(W, sub(J['knuckle' + s], J['elbow' + s]), 0.062, 0.014, 0.0022);
  crease(add(J['elbow' + s], [0, 0, -0.035]), sub(J['wrist' + s], J['shoulder' + s]), 0.075, 0.017, 0.0022);
  crease(add(J['elbow' + s], [0, 0, 0.055]), sub(J['wrist' + s], J['shoulder' + s]), 0.065, 0.022, 0.0018);
  crease(add(J['hock' + s], [0, 0.0, -0.035]), sub(J['ball' + s], J['knee' + s]), 0.075, 0.015, 0.0026);
  crease(add(Ba, [0, 0.055, -0.02]), sub(J['toe' + s], J['hock' + s]), 0.085, 0.017, 0.0022);
  crease(add(J['knee' + s], [0, 0, -0.07]), sub(J['hock' + s], J['hip' + s]), 0.085, 0.020, 0.0024);
  crease(h(e * 0.052, 0.052, 0.118), [0, 1, 0.3], 0.04, 0.010, 0.0018);    // over the eye
  crease(h(e * 0.080, 0.012, 0.085), [0, 0.6, 1], 0.035, 0.009, 0.0015);   // from the corner of the eye
  crease(h(e * 0.035, 0.012, 0.165), [0, 0.45, 1], 0.05, 0.0105, 0.0022);  // the wrinkled muzzle
}

/* p: the point; flow: the way down the limb or the lie of the hair; fur: 0 bare .. 1 furred; veins: 0..1. */
function height(x, y, z, flow, fur, veins) {
  let out = 0;
  /* Noise drawn out along the flow. Stretched along each of the three axes and mixed by how much the flow runs
   * each way: stretching along the flow itself would swirl wherever the flow turns. */
  let wx = flow[0] * flow[0], wy = flow[1] * flow[1], wz = flow[2] * flow[2];
  wx *= wx; wy *= wy; wz *= wz;
  const ws = wx + wy + wz || 1; wx /= ws; wy /= ws; wz /= ws;
  const rms = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz || 1); // mixing flattens noise: give it back its strength
  const aniso = (freq, k, ox) => 0.5 + rms * (wx * (noise(x * freq * k + ox, y * freq, z * freq) - 0.5) + wy * (noise(x * freq, y * freq * k + ox, z * freq) - 0.5) + wz * (noise(x * freq, y * freq, z * freq * k + ox) - 0.5));
  const ridge = (freq, k, wide, ox) => { const t = 1 - Math.abs(aniso(freq, k, ox) - 0.5) / wide; return t > 0 ? t * t * (3 - 2 * t) : 0; };
  // nothing here is finer than about two texels of the pictures, or it comes out as speckle
  if (fur > 0) {
    // wet fur: locks a finger wide, hairs in them
    out += fur * ((aniso(58, 0.18, 0) - 0.5) * 0.0062 + (aniso(130, 0.14, 4) - 0.5) * 0.0017);
  }
  const bare = 1 - fur;
  if (bare > 0) {
    // long shallow folds of loose wet hide and the fibres under it
    const hx = x - J.head[0], hy = y - J.head[1], hz = z - J.head[2], face = 1 - smooth(0.17, 0.27, Math.sqrt(hx * hx + hy * hy + hz * hz)); // the face is short hair over bone: no coarse hide there
    let s = (1 - face * 0.7) * ((aniso(52, 0.16, 0) - 0.5) * 0.0024 - ridge(32, 0.16, 0.085, 3) * 0.0007) + (aniso(120, 0.25, 7) - 0.5) * 0.0008;
    // leather: a net of fine cracks, and pores
    s -= vein(x * 72, y * 72, z * 72, 0.10) * 0.0003 * (1 - face);
    s += (noise(x * 180, y * 180, z * 180) - 0.5) * 0.0003;
    if (veins > 0) {
      const wob = noise(x * 30, y * 30, z * 30) * 1.2;
      s += veins * (ridge(30, 0.35, 0.060, wob) * 0.0028 * smooth(0.35, 0.6, noise(x * 9 + 5, y * 9, z * 9)) + ridge(52, 0.35, 0.050, wob + 7) * 0.0011);
    }
    out += bare * s;
  }
  for (const c of CREASES) {
    const dx = x - c.c[0], dy = y - c.c[1], dz = z - c.c[2], r2 = dx * dx + dy * dy + dz * dz;
    if (r2 >= c.r * c.r) continue;
    const t = dx * c.n[0] + dy * c.n[1] + dz * c.n[2] + (noise(x * 70, y * 70, z * 70) - 0.5) * c.gap * 0.9;
    const wave = Math.pow(0.5 + 0.5 * Math.cos((t / c.gap) * Math.PI * 2), 5);
    out -= c.depth * wave * (1 - r2 / (c.r * c.r)) * (1 - fur * 0.7);
  }
  return out;
}

/* The same drawn-out noise, for the cover of fur. */
function streaks(x, y, z, flow, freq, k) {
  let wx = flow[0] ** 4, wy = flow[1] ** 4, wz = flow[2] ** 4;
  const ws = wx + wy + wz || 1; wx /= ws; wy /= ws; wz /= ws;
  return 0.5 + (wx * (noise(x * freq * k, y * freq, z * freq) - 0.5) + wy * (noise(x * freq, y * freq * k, z * freq) - 0.5) + wz * (noise(x * freq, y * freq, z * freq * k) - 0.5)) / Math.sqrt(wx * wx + wy * wy + wz * wz || 1);
}

module.exports = { height, noise, vein, streaks };
