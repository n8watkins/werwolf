/* What is too fine for triangles, as a height over the sculpted surface: pores and leather, folds along the
 * limbs, veins, the creases at every joint, and the wet locks where fur grows. Only the baked pictures see it. */
'use strict';
const { J, sub, add, mul, norm, clamp, smooth, FINGERS, THUMB, TOES, P } = require('./wolf_sculpt.js');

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
  // few and shallow: rings of folds all along a finger make a hose of it
  for (const d of [...FINGERS, THUMB]) for (const i of [1, 2]) { const p = d.pts.map((q) => P(W, e, ...q)); crease(add(p[i], [0, d.r * 0.75, 0]), sub(p[i + 1], p[i - 1]), d.r * 0.80, 0.0085, 0.0013); }
  for (const d of TOES) for (const i of [1, 2]) { const p = d.pts.map((q) => P(Ba, e, ...q)); crease(add(p[i], [0, d.r * 0.75, 0]), sub(p[i + 1], p[i - 1]), d.r * 0.80, 0.0100, 0.0014); }
  crease(W, sub(J['knuckle' + s], J['elbow' + s]), 0.050, 0.014, 0.0012);
  crease(add(J['elbow' + s], [0, 0, -0.035]), sub(J['wrist' + s], J['shoulder' + s]), 0.060, 0.017, 0.0014);
  crease(add(J['elbow' + s], [0, 0, 0.050]), sub(J['wrist' + s], J['shoulder' + s]), 0.050, 0.020, 0.0010);
  crease(add(J['hock' + s], [0, 0.0, -0.030]), sub(J['ball' + s], J['knee' + s]), 0.058, 0.015, 0.0015);
  crease(add(Ba, [0, 0.045, -0.02]), sub(J['toe' + s], J['hock' + s]), 0.060, 0.017, 0.0012);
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
    let s = (aniso(52, 0.16, 0) - 0.5) * 0.0024 - ridge(32, 0.16, 0.085, 3) * 0.0007 + (aniso(120, 0.25, 7) - 0.5) * 0.0008;
    // leather: a net of fine cracks, and pores
    s -= vein(x * 72, y * 72, z * 72, 0.10) * 0.0003;
    s += (noise(x * 180, y * 180, z * 180) - 0.5) * 0.0003;
    if (veins > 0) {
      const wob = noise(x * 30, y * 30, z * 30) * 1.2;
      s += veins * (ridge(30, 0.35, 0.060, wob) * 0.0013 * smooth(0.42, 0.66, noise(x * 9 + 5, y * 9, z * 9)) + ridge(52, 0.35, 0.050, wob + 7) * 0.0006);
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

/* The head's own relief, by what it is made of (tools/wolf_head.js): hair lying close, the cobbles of the nose, lips
 * creased across, ridges over the palate, veins in the ear. */
const H = require('./wolf_head.js');
/* How far to the nearest of the points strewn one to a cell, and to the next: cobbles. */
function cobbles(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    const X = i + dx, Y = j + dy, Z = k + dz, d = Math.hypot(X + hash(X, Y, Z) - x, Y + hash(Y + 7, Z, X) - y, Z + hash(Z, X + 3, Y) - z); if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
function headHeight(x, y, z, tag, flow) {
  if (tag === H.NOSE) return -0.00022 * smooth(0.28, 0.0, cobbles(x * 430, y * 430, z * 430));
  if (tag === H.LIP) return (noise(x * 160, y * 160, z * 330) - 0.5) * 0.0011 - vein(x * 120, y * 120, z * 210, 0.12) * 0.0004;
  if (tag === H.GUM) return (noise(x * 240, y * 240, z * 240) - 0.5) * 0.0005;
  if (tag === H.MOUTH) { const f = J.head[2] - z, wave = Math.sin((f + 0.10 * Math.abs(x)) * 900 + noise(x * 60, y * 60, z * 60) * 2); return (y > J.jaw[1] - f * 0.17 ? wave * 0.0007 : 0) + (noise(x * 190, y * 190, z * 190) - 0.5) * 0.0006; }
  if (tag === H.LID) return (noise(x * 260, y * 420, z * 260) - 0.5) * 0.0009;
  if (tag === H.EARIN) return vein(x * 34 + 3, y * 24, z * 34, 0.10) * 0.0008 + (noise(x * 200, y * 90, z * 200) - 0.5) * 0.0006;
  return (streaks(x, y, z, flow, 230, 0.16) - 0.5) * 0.0011 + (streaks(x, y, z, flow, 420, 0.16) - 0.5) * 0.0006;
}

module.exports = { height, headHeight, noise, vein, streaks };
