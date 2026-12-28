/* The man's skin and stuffs: what is too fine to be modelled (pores, furrows, creases in leather, seams, stitches,
 * patches) as a height in metres, and the colour of every place with how much it shines. A piece is asked by name; r is
 * the place on the cloth before it settled, p the place as it lies. Plain Node, no dependencies. */
'use strict';
const { noise, smooth, clamp, lerp, len, sub, add, mul, dot, norm } = require('./man_shape.js');
const H = require('./man_head.js'), K = require('./man_cloth.js'), G = require('./man_hand.js');

const lin = (r, g, b) => [r, g, b].map((v) => Math.pow(v / 255, 2.2)), mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], bump = K.bump;
const cloud = (p, s, o) => 0.55 * noise(p[0] * s + o, p[1] * s, p[2] * s) + 0.29 * noise(p[0] * s * 2.1, p[1] * s * 2.1 + o, p[2] * s * 2.1) + 0.16 * noise(p[0] * s * 4.3, p[1] * s * 4.3, p[2] * s * 4.3 + o);
const ridge = (p, s, o) => 1 - Math.abs(2 * noise(p[0] * s + o, p[1] * s + o, p[2] * s) - 1); // sharp where the noise turns
/* How near to a broken line (0 on it), in its own units. */
function line(p, l) { let best = 1e9; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], d = sub(l[i + 1], a), q = sub(p, a), t = clamp(dot(q, d) / dot(d, d), 0, 1), e = len(sub(q, mul(d, t))); if (e < best) best = e; } return best; }

// ---- The face -----------------------------------------------------------------------------------------
const between = (x) => -74.2 + 0.0016 * x * x, lips = (q) => { const v = q[1] - between(q[0]), bow = 1 - 0.16 * Math.exp(-((q[0] / 3.2) ** 2)); return Math.hypot(q[0] / 24, v / (v > 0 ? 6.2 * bow : 8.6)); }; // where they meet; 1 at their edge
/* The beard's edge on the cheek: from the whiskers before the ear down to the jaw. */
const cheekLine = (z) => 6 - 70 * Math.pow(clamp((z - 14) / 60, 0, 1), 0.62);
/* Where the beard grows, 0 to 1 (q in the head's millimetres). */
function beard(q) {
  const a = Math.abs(q[0]), y = q[1], z = q[2], wob = 5 * (noise(z * 0.2, a * 0.1, 3) - 0.5) + 3 * (noise(z * 0.6, a * 0.5, 8) - 0.5);
  const cheek = cheekLine(z) + wob, edge = lerp(cheek, -45 - 0.42 * Math.max(0, a - 13), smooth(76, 88, z) * smooth(36, 28, a)), low = lerp(-80, -121, smooth(2, 62, z)) + wob; // from the whiskers before the ear it falls to the jaw and leaves the cheek bare; below, just under the jaw
  return smooth(13, -20, y - edge) * smooth(0, 15, z + 10 * smooth(-38, -66, y)) * smooth(low - 12, low + 10, y) * smooth(0.94, y > -74 || a > 14 ? 1.10 : 1.20, lips(q)) * lerp(1, 0.55, smooth(5, 2, a) * smooth(-66, -60, y)) * lerp(1, 0.78, smooth(9, 4, Math.hypot((a - 13) / 1.3, y + 90)) * smooth(85, 95, z));
}
/* Where the hair of the head grows. */
function scalp(q) {
  const a = Math.abs(q[0]), y = q[1], z = q[2], front = y - (58 - 0.0056 * a * a + 3 * (noise(a * 0.15, 1, z * 0.1) - 0.5)), low = lerp(-80, 2, smooth(-36, -6, z)), ear = Math.hypot((z + 9) / 17, (y + 13) / 31), side = Math.min((lerp(30, 38, smooth(10, 45, y)) - z) * 0.8, y - low, a > 58 ? (ear - 1) * 20 : 99);
  const ragged = 5 * (noise(y * 0.22, z * 0.22, a * 0.05) - 0.5) + 4 * (noise(y * 0.7, z * 0.7, a * 0.7) - 0.5); // no edge cut with a ruler: the hair thins out over a centimetre
  return smooth(-9, 6, Math.max(z > 15 ? front : -99, side, z <= 15 && y > 40 ? 9 : -99) + ragged);
}
const browLine = (a) => 8.4 + 5.0 * Math.sin(clamp((a - 7) / 50, 0, 1) * 2.4) - 5.5 * smooth(38, 57, a);
function brow(q) { const a = Math.abs(q[0]); if (a < 7 || a > 58 || q[2] < 50) return 0; const y = browLine(a), w = lerp(4.8, 2.3, smooth(24, 57, a)); return smooth(1.45, 0.40, Math.abs(q[1] - y) / w) * smooth(5, 19, a) * smooth(58, 44, a); }
const CUTS = [[[-20, 52, 95], [-31, 44, 91], [-38, 40, 88]], [[14, 66, 90], [22, 58, 91]], [[44, -14, 84], [54, -24, 72], [57, -29, 66]], [[50, -12, 78], [58, -21, 65]], [[-42, -20, 84], [-50, -26, 76]], [[-3, -8, 101], [6, -13, 101]], [[36, 30, 93], [43, 27, 88]], [[40, -118, 24], [46, -134, 6], [47, -146, -4]], [[-34, -150, 14], [-42, -160, -2]]];
const wound = (q) => { let b = 9; CUTS.forEach((c, i) => { const d = line(q, c) / (0.55 + 0.35 * noise(q[0] * 0.5, q[1] * 0.5, i)); if (d < b) b = d; }); return b; };
function faceHeight(p) {
  const q = H.into(p[0], p[1], p[2]), a = Math.abs(q[0]), y = q[1], z = q[2]; let h = 0; const front = smooth(40, 75, z);
  h += (noise(q[0] * 0.9, y * 0.9, z * 0.9) - 0.5) * 0.00010 + (noise(q[0] * 0.33, y * 0.33, z * 0.33) - 0.5) * 0.00022;
  if (y > 25 && y < 75) for (const [at, d] of [[36, 0.8], [45.5, 1], [55.5, 0.9], [64, 0.5]]) { const l = at - 0.0022 * a * a + 2.2 * (noise(a * 0.12, at, q[0] > 0 ? 1 : 5) - 0.5); h -= 0.00042 * d * Math.exp(-(((y - l) / 1.1) ** 2)) * smooth(48, 30, a) * front * (0.5 + noise(q[0] * 0.14, at, 2)); }
  if (a > 45 && Math.abs(y) < 24) { const w = Math.atan2(y + 1, a - 40); for (const k of [-0.75, -0.4, -0.08, 0.26, 0.6]) h -= 0.00034 * Math.exp(-(((w - k) / 0.045) ** 2)) * bump(47, 51, 57, 66, a); }
  if (a > 14 && a < 48 && y < -9 && y > -24) h -= 0.00020 * Math.max(0, Math.sin((y + 0.012 * (a - 30) ** 2) * 2.1 + noise(a * 0.2, 0, 1) * 3)) * bump(14, 22, 38, 48, a);
  const l = lips(q); if (l < 1.1) h -= 0.00026 * Math.max(0, Math.sin(q[0] * 3.4 + 3 * noise(q[0] * 0.4, y * 0.3, 1))) * smooth(1.05, 0.7, l);
  const cutAt = wound(q); h += 0.0002 * Math.exp(-(((cutAt - 1.7) / 0.7) ** 2)) - 0.0002 * Math.exp(-(cutAt * cutAt));
  const b = Math.max(beard(q), scalp(q)); if (b > 0) h += b * 0.0004 * (noise(q[0] * 1.6 + z * 0.4, y * 0.28, z * 1.6) - 0.5);
  if (y < -115) for (const at of [-138, -156]) h -= 0.0004 * Math.exp(-(((y - at + 0.06 * a) / 1.6) ** 2)) * smooth(-30, 5, z);
  return h;
}
const SKIN = lin(143, 111, 92), RED = lin(138, 88, 74), PALE = lin(158, 128, 108), HAIR = lin(27, 21, 17), LIP = lin(92, 58, 52), BLOOD = lin(84, 20, 15), GRIME = lin(82, 63, 49);
function face(p) {
  const q = H.into(p[0], p[1], p[2]), a = Math.abs(q[0]), y = q[1], z = q[2], g = (c, r) => Math.exp(-(((a - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2)), n1 = cloud(p, 45, 3), n2 = cloud(p, 160, 9);
  let c = mixc(SKIN, PALE, 0.55 * g([20, 50, 92], [45, 30, 40]) + 0.25 * (n1 - 0.5)); // sunburnt, uneven
  c = mixc(c, RED, clamp(0.20 * g([4, -40, 112], [15, 14, 14]) + 0.20 * g([46, -26, 78], [20, 14, 22]) + 0.26 * g([80, -14, -8], [14, 30, 26]) + 0.20 * g([30, 6, 88], [16, 6, 12]) + 0.20 * (n1 - 0.42) + 0.14 * smooth(-100, -140, y), 0, 0.7));
  c = mixc(c, lin(100, 64, 56), 0.20 * g([29, -11, 88], [15, 6, 14]) + 0.40 * g([20, 1, 86], [6, 6, 10]) + 0.25 * g([33, 8, 88], [18, 5, 12])); // tired round the eyes
  const l = lips(q); if (z > 70) c = mixc(c, LIP, 0.74 * smooth(1.16, 0.62, l)); if (z > 70 && l < 1.1) c = mixc(c, lin(50, 24, 21), 0.85 * smooth(1.7, 0.2, Math.abs(y - between(a))) * smooth(1.1, 0.9, l)); // no edge drawn round them
  const bd = beard(q), grow = Math.max(bd * 0.56, Math.pow(scalp(q), 1.5) * 0.97, brow(q) * 0.42); c = mixc(c, HAIR, clamp(grow * (0.98 + 0.5 * (noise(q[0] * 1.5, y * 0.4, z * 1.5) - 0.5)), 0, 1));
  const dirt = smooth(0.50, 0.95, cloud([p[0] + p[1] * 0.4, p[1] * 0.45, p[2]], 60, 21)) * 0.40 * smooth(0.30, 0.75, 0.55 * noise(q[0] * 0.55 + y * 0.35, y * 0.20 - q[0] * 0.12, z * 0.30) + 0.45 * noise(q[0] * 1.5, y * 0.8, z * 0.9)) + smooth(0.50, 0.85, n2) * 0.24 + 0.25 * smooth(-112, -150, y) * n1; c = mixc(c, GRIME, clamp(dirt, 0, 0.6) * (1 - grow)); // smeared, not in spots
  if (grow < 0.5) { const m = noise(q[0] * 0.62, y * 0.62, z * 0.62), f = noise(q[0] * 0.27 + 5, y * 0.27, z * 0.27); c = c.map((v, k) => v * (1 + (m - 0.5) * [0.22, 0.34, 0.38][k] + (f - 0.5) * [0.20, 0.32, 0.36][k])); } // blood under it, freckles, weather
  if (z > 10 && y < -20 && y > -128) { const s = 0.6 * noise(q[0] * 3.5, y * 2.2, z * 3.5) + 0.4 * noise(q[0] * 1.3, y * 1.3, z * 1.3); c = mixc(c, HAIR, (0.10 + 0.30 * smooth(0.36, 0.80, s)) * smooth(30, -4, y - cheekLine(z)) * smooth(1.0, 1.15, l) * (1 - grow)); } // stubble above the beard
  const w = wound(q); if (w < 6) c = mixc(mixc(c, RED, 0.35 * smooth(4, 1.2, w)), BLOOD, 0.80 * smooth(0.95, 0.35, w));
  if (g([30, 0, 84], [18, 7, 14]) > 0.2 && Math.abs(H.opening(a, y)) < 1.4) c = mixc(c, lin(72, 34, 28), 0.55 * smooth(1.4, 0.2, Math.abs(H.opening(a, y)))); // the rims of the lids
  const oil = 0.42 + 0.22 * g([0, 45, 95], [40, 30, 30]) + 0.25 * g([0, -25, 108], [12, 30, 20]) + 0.12 * g([46, -20, 78], [16, 12, 18]) - 0.25 * dirt + (l < 1 ? 0.15 : 0); const thin = Math.max(0.42 * g([82, -14, -14], [11, 34, 18]), 0.18 * g([15, -48, 104], [6, 7, 9]), 0.12 * smooth(1.1, 0.7, l)); // where light comes through him: ears, the wings of the nose, lips
  return [...c, clamp(oil * (1 - 0.65 * grow), 0.05, 1), thin * (1 - grow)];
}

// ---- Hands and forearms ---------------------------------------------------------------------------------
const handAt = (p) => G.into(Math.abs(p[0]), p[1], p[2]);
const VEINS = [[[88, -4, 14], [60, -8, 15], [34, 2, 14], [6, 10, 14], [-40, 14, 17]], [[84, 16, 15], [58, 10, 15.5], [34, 2, 14]], [[86, -22, 12], [58, -20, 14], [30, -14, 14], [0, -16, 15], [-60, -10, 24], [-130, 4, 34]], [[-40, 14, 17], [-100, 26, 22], [-170, 30, 28], [-230, 22, 30]]];
const nailAt = (q) => { const F = G.form(); let best = 0, tip = 0; for (const f of [...F.fingers, F.thumb]) { const e = f.p[3], r = f.r[3], n = f.n[2], d = norm(sub(e, f.p[2])), v = sub(q, add(e, add(mul(d, -r * 0.2), mul(n, r * 0.4)))), up = dot(v, n), on = dot(v, d), side = Math.sqrt(Math.max(0, dot(v, v) - up * up - on * on)); if (up > -r * 0.25) best = Math.max(best, smooth(1.12, 0.94, Math.pow(Math.pow(Math.abs(on) / (r * 1.0), 2.6) + Math.pow(side / (r * 0.84), 2.6), 1 / 2.6))); tip = Math.max(tip, Math.exp(-((len(sub(q, e)) / 11) ** 2))); } return [best, tip]; };
function handHeight(p) {
  const q = handAt(p), F = G.form(); let h = (noise(q[0] * 0.8, q[1] * 0.8, q[2] * 0.8) - 0.5) * 0.00016 + (noise(q[0] * 0.3, q[1] * 0.3, q[2] * 0.3) - 0.5) * 0.00030;
  if (q[2] > 2 || q[0] < 0) for (const v of VEINS) { const d = line(q, v); h += 0.0007 * Math.exp(-((d / 1.9) ** 2)) * smooth(2, 9, q[2]); }
  for (const f of [...F.fingers, F.thumb]) for (let i = 1; i < 3; i++) { const v = sub(q, f.p[i]); if (len(v) > 16) continue; const n = norm(add(f.n[i], f.n[i - 1])), d = norm(sub(f.p[i + 1], f.p[i - 1])), on = dot(v, d), up = dot(v, n); if (up > 0) h -= 0.00042 * Math.max(0, Math.cos(on * 1.75)) * smooth(7.5, 3, Math.abs(on)) * smooth(1, 6, up); } // wrinkled skin over the joints
  return h;
}
function hand(p) {
  const q = handAt(p), F = G.form(), n1 = cloud(p, 55, 5), n2 = cloud(p, 190, 2); let c = mixc(SKIN, PALE, 0.30 * n1), red = 0.10 + 0.12 * (n1 - 0.4);
  for (const f of F.fingers) for (let i = 0; i < 3; i++) red += 0.26 * Math.exp(-((len(sub(q, f.p[i])) / 12) ** 2)); c = mixc(c, RED, clamp(red + (q[2] < 0 && q[0] > 0 ? 0.18 : 0), 0, 0.6)); c = mixc(c, lin(140, 112, 104), q[2] > 0 ? 0.25 * Math.exp(-((Math.min(...VEINS.map((v) => line(q, v))) / 2) ** 2)) : 0);
  const [nail, tip] = nailAt(q); let dirt = smooth(0.42, 0.80, cloud(p, 70, 31)) * 0.34 + 0.30 * tip * n2 * 2 + smooth(0.48, 0.85, n2) * 0.16; c = mixc(c, GRIME, clamp(dirt, 0, 0.72)); if (nail > 0) c = mixc(c, mixc(lin(176, 134, 114), GRIME, 0.25 + 0.4 * n2), nail);
  for (const l of [[[-120, 20, 30], [-92, 34, 22]], [[-150, 0, 40], [-128, -12, 36]], [[40, 4, 16], [54, 14, 16]], [[-180, 24, 30], [-170, 34, 22]]]) { const d = line(q, l); if (d < 5 && (p[0] > 0 || l[0][0] < -100)) c = mixc(mixc(c, RED, 0.4 * smooth(4, 1, d)), BLOOD, 0.8 * smooth(1.2, 0.5, d)); }
  return [...c, clamp(0.40 + 0.3 * nail - 0.2 * dirt, 0.05, 1), 0.10 * smooth(60, 120, q[0])];
}

// ---- Cloth and leather ----------------------------------------------------------------------------------
/* A row of stitches along a line: d how far beside it, s how far along it; one every `step` metres. */
const stitch = (d, s, step) => { const k = s / step - Math.floor(s / step); return Math.exp(-((d / 0.0011) ** 2)) * smooth(0.10, 0.22, k) * smooth(0.82, 0.70, k); };
const PATCH = { // laid-on pieces: middle, the way out, half width and height, turned by
  trousers: [{ o: [0.112, 0.545, -0.07], n: [0.1, 0, -1], w: 0.036, h: 0.044, a: 0.16, c: lin(56, 49, 40) }],
  vest: [{ o: [-0.09, 1.20, 0.09], n: [-0.3, 0, 1], w: 0.036, h: 0.040, a: -0.12, c: lin(60, 40, 29) }],
};
function patch(name, r) {
  for (const q of PATCH[name] || []) {
    const v = sub(r, q.o); if (len(v) > 0.085) continue; const n = norm(q.n), s0 = norm([n[2], 0, -n[0]]), up = norm(sub([0, 1, 0], mul(n, n[1]))), co = Math.cos(q.a), si = Math.sin(q.a), a0 = dot(v, s0), b0 = dot(v, up), a = a0 * co + b0 * si, b = b0 * co - a0 * si; if (dot(v, n) < -0.06) continue;
    const wob = 0.011 * (noise(a * 42, b * 42, 4) - 0.5) + 0.0045 * (noise(a * 170, b * 170, 9) - 0.5), da = q.w * (1 + 2.2 * b) - Math.abs(a) + wob, db = q.h * (1 - 1.8 * a) - Math.abs(b) + wob, round = 0.012, m = Math.min(da, db), d = da < round && db < round ? round - Math.hypot(round - da, round - db) : m, s = (da < db ? b : a) + 0.0022 * (noise(a * 210, b * 210, 2) - 0.5); return { d, s, c: q.c }; // cut by eye, frayed, sewn by hand
  }
  return null;
}
const isLeather = { vest: 1, boots: 1, belt: 1, pouch: 1, strap: 1 }, base = (name) => (name.startsWith('sleeve') || name === 'collar' ? 'shirt' : name.startsWith('turnup') ? 'trousers' : name);
/* Seams: how far from the nearest, how far along. */
function seams(name, r, p) {
  const [x, y, z] = r;
  if (name === 'vest') { const q = K.vestParts(x, y, z), e = Math.min(q.hole, q.neck, q.hem), l = K.lap(x, y, z), out = [[Math.abs(e - 0.0072), q.hem < 0.012 ? x : y + z]]; if (l > 0 && l < 0.02 && y < 1.33) out.push([Math.abs(l - 0.0065), y]); if (z > 0.02) { out.push([Math.abs(Math.abs(x) - 0.0062), y]); const yoke = y - 1.405 - 0.25 * Math.max(0, 0.11 - Math.abs(x)) * 0.8; out.push([Math.abs(yoke + 0.0062), x]); } else out.push([Math.abs(y - 1.452 + 0.10 * (Math.abs(x) - 0.1) + 0.0062), x]); return out; }
  if (name === 'trousers') { const out = [[Math.abs(z - 0.004 - 0.007) + (Math.abs(x) < 0.12 ? 1 : 0), y]]; if (y > 0.83) out.push([Math.abs(x - 0.005), y]); if (y < 0.84 && Math.abs(x) < 0.11) out.push([Math.abs(z - 0.010), y]); return out; }
  if (name === 'shirt') { const k = K.onArm(x, y, z), out = []; if (z < 0 && y > 1.29) out.push([Math.abs(Math.abs(x + 0.004) - K.slit(y) - 0.007), y]); if (k.r < 0.12 && k.t > -0.05) out.push([Math.abs(k.t - 0.012), z]); return out; }
  if (name === 'belt') return [[Math.abs(Math.abs(p[1] - 0.9985 + 0.004 * Math.cos(Math.atan2(p[0], -p[2]))) - 0.0165), Math.atan2(p[0], -p[2]) * 0.17]];
  if (name === 'boots') { const b = K.boots().one(p[0], p[1], p[2]), v = b[2] - 1.6 * b[0] * b[0]; return [[Math.abs(v + 0.1435), b[0]], [Math.abs(b[2] - (b[1] - 0.03) * 0.25 - 0.029) + (b[1] > 0.098 ? 1 : 0), b[1]], [Math.abs(b[0] - 0.002) + (b[2] < 0.01 || b[1] < 0.1 ? 1 : 0), b[1]], [Math.abs(b[1] - 0.028) + (Math.abs(b[0]) < 0.02 ? 0 : 0), b[2] + b[0]]]; }
  if (name === 'pouch') return [];
  return [];
}
function stuffHeight(name, r, p) {
  const n = base(name); let h = 0; if (n === 'iron') return (noise(p[0] * 700, p[1] * 700, p[2] * 700) - 0.5) * 0.0002; if (n === 'peg') return (noise(p[0] * 160, p[1] * 900, p[2] * 900) - 0.5) * 0.0004; if (n === 'thong') return 0;
  if (isLeather[n]) { h -= 0.00050 * Math.pow(ridge(p, 95, 2), 7) * (0.4 + noise(p[0] * 22, p[1] * 22, p[2] * 22)) + 0.00032 * Math.pow(ridge(p, 210, 7), 6); h += (noise(p[0] * 330, p[1] * 330, p[2] * 330) - 0.5) * 0.00022; }
  else if (n === 'shirt') h += (cloud(r, 70, 6) - 0.5) * 0.0024 + (ridge([r[0], r[1] * 0.7, r[2]], 110, 1) - 0.5) * 0.0005 + (noise(p[0] * 420, p[1] * 420, p[2] * 420) - 0.5) * 0.00018;
  else h += (cloud(r, 60, 4) - 0.5) * 0.0016 + (noise(p[0] * 380, p[1] * 380, p[2] * 380) - 0.5) * 0.00026;
  for (const [d, s] of seams(n, r, p)) if (d < 0.008) h += -0.0007 * Math.exp(-((d / 0.0016) ** 2)) + 0.0007 * stitch(d, s, n === 'vest' || n === 'boots' ? 0.0062 : 0.0052) + 0.0003 * Math.sin(s * 520) * smooth(0.007, 0.002, d);
  const q = patch(n, r); if (q) h += 0.0013 * smooth(-0.0006, 0.0010, q.d) + 0.0006 * stitch(q.d - 0.0042, q.s, 0.0068) - 0.0004 * Math.exp(-(((q.d - 0.0042) / 0.002) ** 2));
  return h;
}
const STUFF = { shirt: lin(154, 143, 125), trousers: lin(44, 40, 37), vest: lin(47, 38, 32), boots: lin(39, 31, 26), belt: lin(56, 41, 31), pouch: lin(64, 47, 35), strap: lin(42, 32, 26), iron: lin(96, 90, 84), peg: lin(92, 68, 46), thong: lin(84, 64, 46) };
/* open: how much sky a place sees, 0 to 1; out: how far it stands out over its surroundings, about -1 to 1. */
function stuff(name, r, p, open, out) {
  const n = base(name), n1 = cloud(p, 14, 7), n2 = cloud(p, 60, 13), n3 = noise(p[0] * 260, p[1] * 260, p[2] * 260); let c = STUFF[n].slice(), g = 0.12; const y = p[1];
  if (n === 'iron') { c = mixc(c, lin(92, 50, 28), smooth(0.45, 0.7, n2) * 0.8); return [...c, 0.75 - 0.4 * n2]; }
  if (n === 'peg' || n === 'thong') return [...mixc(c, lin(60, 42, 28), 0.5 * n2 + 0.2 * n3), 0.3];
  if (n === 'shirt') {
    c = mixc(c, lin(122, 108, 88), 0.75 * smooth(0.40, 0.72, n1)); c = mixc(c, lin(172, 163, 146), 0.35 * smooth(0.5, 0.2, n1)); c = mixc(c, lin(82, 66, 50), 0.66 * smooth(0.56, 0.78, cloud(p, 24, 40)) + (name.startsWith('sleeve') ? 0.22 : 0) + 0.25 * smooth(0.6, 0.8, n2)); c = c.map((v) => v * (0.90 + 0.22 * n3)); g = 0.06;
  } else if (n === 'trousers') {
    c = mixc(c, lin(66, 58, 50), 0.7 * smooth(0.42, 0.7, n1) * 0.8 + 0.5 * clamp(out, 0, 1)); c = mixc(c, lin(27, 25, 24), 0.6 * smooth(0.52, 0.3, n1)); c = mixc(c, lin(76, 62, 47), smooth(0.62, 0.40, y + 0.12 * (n1 - 0.5)) * (0.14 + 0.52 * smooth(0.45, 0.7, n2))); c = mixc(c, lin(96, 80, 62), 0.30 * Math.exp(-(((y - 0.53) / 0.06) ** 2)) * (p[2] < -0.02 ? 1 : 0)); c = c.map((v) => v * (0.82 + 0.36 * n3)); g = 0.05;
  } else {
    const worn = clamp(0.9 * out + 0.55 * smooth(0.52, 0.75, n2) + 0.25 * (n3 - 0.5), 0, 1); c = mixc(c, lin(33, 25, 20), 0.6 * smooth(0.52, 0.28, n1)); c = mixc(c, n === 'boots' ? lin(74, 58, 45) : lin(94, 74, 57), worn * 0.42); c = mixc(c, lin(26, 19, 15), 0.6 * Math.pow(ridge(p, 95, 2), 7)); g = 0.55 - 0.25 * worn + 0.25 * (n1 - 0.5);
    if (n === 'vest') { const q = K.vestParts(r[0], r[1], r[2]), e = Math.min(q.hole, q.neck, q.hem); c = mixc(c, lin(116, 91, 69), 0.42 * smooth(0.0030, 0.0, e) + 0.12 * smooth(0.012, 0.004, e)); c = mixc(c, lin(98, 76, 57), 0.30 * smooth(0.02, 0.0, Math.abs(r[0] + 0.004)) * (r[2] < 0 ? 1 : 0)); }
    if (n === 'boots') { c = mixc(c, lin(70, 57, 45), smooth(0.13, 0.01, y + 0.10 * (n2 - 0.5)) * (0.25 + 0.6 * smooth(0.4, 0.7, n2))); if (y < 0.022) { c = mixc(c, lin(48, 38, 29), 0.7); g = 0.1; } }
  }
  for (const [d, s] of seams(n, r, p)) if (d < 0.006) { c = c.map((v) => v * (1 - 0.40 * Math.exp(-((d / 0.0022) ** 2)))); c = mixc(c, n === 'shirt' ? lin(120, 104, 78) : lin(132, 112, 84), 0.62 * stitch(d, s, n === 'vest' || n === 'boots' ? 0.0062 : 0.0052)); }
  const q = patch(n, r); if (q && q.d > -0.003) { if (q.d > 0) c = mixc(c, q.c.map((v) => v * (0.75 + 0.5 * n2)), 0.92); else c = c.map((v) => v * 0.55); c = mixc(c, lin(150, 130, 98), 0.75 * stitch(q.d - 0.0042, q.s, 0.0068)); }
  c = c.map((v) => v * lerp(0.72, 1, smooth(0.15, 0.75, open))); return [...c, clamp(g, 0.02, 1)];
}
/* What a piece is, for the shader: 0 skin, 1 linen, 2 wool, 3 leather, 4 iron, 5 wood. */
const kind = (name) => ({ head: 0, handR: 0, handL: 0, shirt: 1, trousers: 2, vest: 3, boots: 3, belt: 3, pouch: 3, strap: 3, iron: 4, peg: 5, thong: 3 })[base(name)];

module.exports = {
  kind, beard, scalp, brow, browLine, under: (p) => { const q = H.into(p[0], p[1], p[2]); return lerp(1, 0.16, scalp(q)) * lerp(1, 0.62, beard(q)) * lerp(1, 0.50, smooth(12, -22, q[2]) * smooth(-150, -118, q[1]) * smooth(-40, -80, q[1])); }, // how much light the hair leaves the skin beneath it
  lips, lin, HAIR,
  height: (name, r, p) => (name === 'head' ? faceHeight(p) : name.startsWith('hand') ? handHeight(p) : stuffHeight(name, r, p)),
  colour: (name, r, p, open, out) => (name === 'head' ? face(p) : name.startsWith('hand') ? hand(p) : stuff(name, r, p, open, out)),
};
