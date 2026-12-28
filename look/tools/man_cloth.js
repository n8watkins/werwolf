/* What the man wears, worn and mended: a coarse linen shirt open at the neck with its sleeves rolled to the elbow, a
 * leather vest closed with wooden pegs, a belt with an iron buckle and a pouch, dark woollen trousers turned up over
 * his boots. Each piece starts as a surface a little off his body and is then settled as cloth (tools/man_sheet.js).
 * Every piece is { name, P, F, R }: R is where a point lay before it settled, by which seams, hems, patches and weave
 * are placed (tools/man_paint.js). */
'use strict';
const S = require('./man_shape.js'), C = require('./man_sheet.js');
const { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, smin, smax, ball, cord, loft, clay, net } = S;
const { J, body, limbs, square } = require('./man_body.js');

const bump = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));
const LO = [-0.62, -0.02, -0.34], HI = [0.62, 1.62, 0.26];
let figure = null; // his body and his boots, read into blocks once
function him() { if (!figure) { const b = body(), k = boots(); figure = C.solid((x, y, z) => { const d = b.d(x, y, z); return y < 0.45 ? Math.min(d, k.d(x, y, z)) : d; }, LO, HI, 0.008); } return figure; }

// ---- Boots -----------------------------------------------------------------------------------------
/* One boot is modelled standing at 0 with its toe to the front; both are the same but turned out a little. */
const BOOT = { x: 0.113, turn: 0.13 };
let bootForm = null;
function boot() {
  if (bootForm) return bootForm;
  const B = clay(0.02), up = { o: [0, 0, 0], v: [0, 1, 0], x: [1, 0, 0], y: [0, 0, -1] }, on = { o: [0, 0, 0.062], v: [0, 0, -1], x: [1, 0, 0], y: [0, 1, 0] };
  // the shaft: t is the height; the foot: t runs from the heel to the toe
  B.add(loft(up, [[0.020, 0.036, 0.048, 0.042, 0, -0.014], [0.070, 0.037, 0.056, 0.041, 0, -0.014], [0.110, 0.039, 0.050, 0.043, 0, -0.017], [0.160, 0.044, 0.046, 0.049, 0, -0.018], [0.230, 0.052, 0.050, 0.060, 0, -0.020], [0.300, 0.058, 0.055, 0.066, 0, -0.021], [0.395, 0.061, 0.058, 0.068, 0, -0.022]], 2.15, [0.01, 0.006]), 0.001);
  B.add(loft(on, [[-0.006, 0.031, 0.042, 0.040, 0, 0.045], [0.030, 0.035, 0.050, 0.040, 0, 0.045], [0.080, 0.036, 0.052, 0.040, 0.001, 0.044], [0.130, 0.040, 0.041, 0.040, 0.003, 0.042], [0.180, 0.0460, 0.028, 0.036, 0.004, 0.036], [0.222, 0.042, 0.021, 0.030, 0.000, 0.032], [0.252, 0.030, 0.015, 0.022, -0.005, 0.029]], 2.12, [0.012, 0.021]), 0.026);
  B.keep({ d: (x, y, z) => 0.012 - y, lo: [-1, -1, -1], hi: [1, 1, 1] }, 0.004);
  // the leather folds where the foot bends, and sinks a little round the ankle
  const crease = (y, z0, z1, r, k, tilt) => { const p = []; for (let i = 0; i <= 14; i++) { const a = ((i / 14) * 2 - 1) * 2.5, s = Math.sin(a), c = Math.cos(a); p.push([s * 0.045, y - c * tilt + noise(i * 0.7, y * 90, 3) * 0.006, 0.016 + (c > 0 ? -c * z0 : -c * z1), r * (0.5 + 0.7 * noise(i * 0.5, y * 60, 9))]); } B.cut(cord(p, { n: 2 }), k); };
  crease(0.106, 0.060, 0.044, 0.0042, 0.012, -0.010); crease(0.128, 0.054, 0.046, 0.0042, 0.012, 0.008); crease(0.152, 0.049, 0.050, 0.0036, 0.012, -0.005); crease(0.182, 0.049, 0.054, 0.0030, 0.012, 0.010); crease(0.216, 0.051, 0.058, 0.0026, 0.012, -0.006); crease(0.262, 0.054, 0.063, 0.0022, 0.012, 0.008);
  for (const [z, r] of [[-0.098, 0.0024], [-0.112, 0.0020], [-0.086, 0.0016]]) B.cut(cord([[-0.043, 0.040, z + 0.014, r * 0.4], [-0.022, 0.067, z, r], [0.012, 0.071, z - 0.003, r], [0.044, 0.044, z + 0.010, r * 0.4]], { n: 5 }), 0.007);
  // toe cap and heel cap, laid on
  B.swell({ lo: [-0.06, 0, -0.24], hi: [0.06, 0.12, -0.12] }, (x, y, z) => 0.0016 * smooth(-0.1455, -0.1475, z - 1.6 * x * x));
  B.swell({ lo: [-0.06, 0, 0.0], hi: [0.06, 0.13, 0.09] }, (x, y, z) => 0.0015 * smooth(0.0310, 0.0330, z - (y - 0.03) * 0.25) * smooth(0.098, 0.096, y));
  // the sole and the heel under it
  const sole = { lo: [-0.06, 0, -0.225], hi: [0.06, 0.03, 0.085], d(x, y, z) {
    const t = (0.066 - z) / 0.272, w = S.lerp(0.036, 0.0405, smooth(0.25, 0.5, t)) + 0.0105 * bump(0.45, 0.70, 0.72, 0.98, t) - 0.004 * bump(0.25, 0.4, 0.42, 0.6, t), cx = 0.004 * bump(0.4, 0.7, 0.75, 1, t) - 0.004 * smooth(0.8, 1, t), end = Math.max(0, Math.abs(t - 0.5) - 0.5 + 0.13) / 0.13, a = Math.sqrt(Math.max(0, 1 - end * end));
    const side = end >= 1 ? 0.02 : Math.abs(x - cx) - w * a, tall = Math.max(y - 0.0185, (z > 0.012 ? 0 : 0.005 + 0.006 * smooth(-0.13, -0.21, z)) - y); return smax(side * 0.8, tall, 0.004);
  } };
  B.add(sole, 0.0012);
  // two straps with a small iron buckle, and the pull of the leather between them
  for (const [y, tilt] of [[0.176, 0.05], [0.262, -0.03]]) B.swell({ lo: [-0.09, y - 0.03, -0.11], hi: [0.09, y + 0.03, 0.11] }, (x, h, z) => { const q = Math.abs(h - y - z * tilt - x * 0.04) - 0.0095; return 0.0030 * smooth(0.0010, -0.0008, q) - 0.0016 * bump(0.0, 0.002, 0.004, 0.014, q); });
  for (const [y, z] of [[0.176, -0.026], [0.262, -0.034]]) { const n = norm([1, 0, -0.30]), o = reach(B, [0, y, z + 0.03], n, 0.0012, 0.02), t = norm([-0.30, 0, -1]), q = [0, 1, 0], c = (u, v) => [...add(o, add(mul(t, u), mul(q, v))), 0.0021]; B.add(cord([c(-0.011, -0.013), c(0.011, -0.013), c(0.011, 0.013), c(-0.011, 0.013), c(-0.011, -0.013)], { n: 1 }), 0.0006); }
  // the edge at the top
  B.add({ lo: [-0.08, 0.38, -0.1], hi: [0.08, 0.41, 0.1], d: (x, y, z) => 1 }, 0.001);
  bootForm = B; return B;
}
function boots() {
  const f = boot(), c = Math.cos(BOOT.turn), s = Math.sin(BOOT.turn);
  return { lo: [-0.24, 0, -0.26], hi: [0.24, 0.41, 0.12], one: (x, y, z) => { const a = Math.abs(x) - BOOT.x; return [a * c + z * s, y, -a * s + z * c]; }, d(x, y, z) { const a = Math.abs(x) - BOOT.x; return f.d(a * c + z * s, y, -a * s + z * c); } };
}

// ---- Trousers --------------------------------------------------------------------------------------
const HEM = 0.297, BELT = 1.000; // to the middle of the calf
function legsForm() {
  const F = clay(0.05); F.add(loft({ o: [0, 0, 0], v: [0, 1, 0], x: [1, 0, 0], y: [0, 0, -1] }, [[0.86, 0.150, 0.092, 0.112], [0.91, 0.174, 0.104, 0.128], [0.96, 0.178, 0.108, 0.126, 0, 0.002], [1.02, 0.170, 0.110, 0.108, 0, 0.004], [1.06, 0.163, 0.110, 0.098, 0, 0.004]], 2.35, [0.03, 0.03]), 0.001);
  for (const e of [-1, 1]) F.add(loft({ o: [e * 0.088, 0.96, 0.002], v: [e * 0.026, -0.62, 0.010], x: [e, 0, 0], y: [0, 0, -1] }, [[0, 0.084, 0.098, 0.118], [0.15, 0.086, 0.099, 0.110], [0.35, 0.077, 0.089, 0.091], [0.58, 0.064, 0.072, 0.075], [0.72, 0.060, 0.069, 0.067], [0.84, 0.063, 0.061, 0.076], [0.98, 0.066, 0.063, 0.077], [1.14, 0.062, 0.060, 0.073]], 2.15, [0.04, 0.02]), 0.016);
  return F;
}
function trousers() {
  const form = legsForm(); let m = net(form, 0.0095, { lo: [-0.25, 0.26, -0.17], hi: [0.25, 1.05, 0.17] });
  m = C.cut(C.cut(m, (x, y) => y - HEM), (x, y) => 1.022 - y);
  const grow = (x, y, z, dx, dy, dz) => {
    const e = x > 0 ? 1 : -1, lean = 0.75 * bump(0.72, 0.80, 0.90, 0.96, y) * (z < 0 ? 1 : 0.6) + 1.3 * (noise(x * 14 + 9, y * 11, z * 14) - 0.5), q = (dy + dx * e * lean) / Math.sqrt(1 + lean * lean), some = clamp(2.4 * noise(x * 11 + 3, y * 12 + 5, z * 11) - 0.45, 0.1, 1.6);
    return 1 + q * q * some * (0.012 + 0.110 * bump(0.44, 0.49, 0.55, 0.64, y) * (z > 0 ? 1.4 : 0.9) + 0.150 * (1 - smooth(0.35, 0.47, y)) + 0.055 * bump(0.80, 0.85, 0.91, 0.95, y)) + 0.004;
  };
  const hold = (x, y) => (y > 0.984 || y < HEM + 0.012 ? 1 : 0.035), push = (x, y, z, t) => [Math.sin(y * 31 + (x > 0 ? 2 : 0)) * 4 * (1 - t), 0, Math.cos(y * 23 + (x > 0 ? 0.7 : 0)) * 4 * (1 - t)];
  m = C.settle(m, { grow, hold, push, body: him(), off: 0.004, bend: 4e-5, weight: 1.5, steps: 800, dt: 1 / 300 });
  m = C.settle(C.finer(m), { grow, hold, body: him(), off: 0.004, bend: 6e-6, weight: 1.5, steps: 700, dt: 1 / 420 });
  return Object.assign(C.iron(C.finer(m), 8), { name: 'trousers' });
}

/* The first place outwards from c along r where the form lies `off` below. */
function reach(form, c, r, off, from) { let s = from || 0.02; for (let i = 0; i < 60; i++) { const d = form.d(c[0] + r[0] * s, c[1] + r[1] * s, c[2] + r[2] * s) - off; if (d > -1e-5) break; s -= d * 0.8; } return add(c, mul(r, s)); }
/* A rolled band round a limb. at(a, h): the place on its middle line, a from 0 to 1 round it, h along it from 0 to 1, and out(a, h) the way out. */
function band(at, out, w, nu, nv, fat) {
  return C.plane((u, v) => { // v runs up the outer side and down the inner one
    const t = v * 2, q = t < 1 ? t : 2 - t, side = t < 1 ? 1 : -1, e = Math.min(q, 1 - q) * nv * 0.5, near = clamp(e / fat, 0, 1), half = w * Math.sqrt(1 - (1 - near) * (1 - near)), p = at(u, q), o = out(u, q);
    return add(p, mul(o, side * half));
  }, nu, nv, true, true);
}

// ---- The shirt -------------------------------------------------------------------------------------
const upper = body(true);
const ARM = {}; for (const [s, e] of [['L', -1], ['R', 1]]) { const o = J['shoulder' + s], u = norm(sub(J['elbow' + s], o)), f = norm(sub(J['wrist' + s], J['elbow' + s])); ARM[s] = { e, o, u, f, elbow: J['elbow' + s] }; }
/* Where on the arm: t metres from the shoulder (past the elbow it goes on), r how far from its middle line. */
function onArm(x, y, z) { const a = x > 0 ? ARM.R : ARM.L, p = [x - a.o[0], y - a.o[1], z - a.o[2]], q = [x - a.elbow[0], y - a.elbow[1], z - a.elbow[2]], tu = dot(p, a.u), tf = dot(q, a.f); return tf > 0 ? { t: 0.296 + tf, r: len(sub(q, mul(a.f, tf))), a } : { t: tu, r: len(sub(p, mul(a.u, tu))), a }; }
const CUFF = 0.296 + 0.030;
const OPENS = 1.352, slit = (y) => 0.004 + 0.040 * smooth(OPENS, 1.54, y); // buttoned to the breast, open above
const neckline = (x, y, z) => 1.500 + 0.24 * z + 0.044 * smooth(0.025, 0.080, Math.abs(x)) - y;
const shirtSide = (x, y, z) => { const k = onArm(x, y, z); let s = Math.min(y - 1.008, k.t > 0.2 && k.r < 0.12 ? CUFF - k.t : 1); if (Math.abs(x) < 0.10 && y > 1.40) s = Math.min(s, neckline(x, y, z)); if (z < 0 && y > OPENS - 0.012) s = Math.min(s, Math.abs(x + 0.004) - Math.min(slit(y), (y - OPENS + 0.012) * 0.4)); return s; };
function shirt() {
  const ease = (x, y, z) => { const k = onArm(x, y, z), on = (1 - smooth(0.085, 0.12, k.r)) * smooth(-0.01, 0.10, k.t); return 0.0055 + on * (0.0075 + 0.005 * smooth(0.10, 0.28, k.t)); };
  const form = { lo: upper.lo, hi: upper.hi, d: (x, y, z) => upper.d(x, y, z) - ease(x, y, z) };
  let m = C.cut(net(form, 0.0085, { lo: [-0.52, 0.98, -0.18], hi: [0.52, 1.58, 0.18] }), shirtSide);
  const under = (x, y, z) => { const k = onArm(x, y, z); return !(k.t > 0.03 && k.r < 0.12) && vestSide(x, y, z) > 0.03; };
  const grow = (x, y, z, dx, dy, dz) => {
    const k = onArm(x, y, z); if (k.t < 0.03 || k.r > 0.12) return 1.0 + 0.03 * Math.abs(dy) * (1 - smooth(1.02, 1.10, y));
    const g = dx * k.a.u[0] + dy * k.a.u[1] + dz * k.a.u[2], some = clamp(2.2 * noise(x * 13 + 1, y * 13, z * 13 + 4) - 0.35, 0.15, 1.6), lean = noise(x * 9, y * 9 + 7, z * 9) - 0.5, q = g * g * (1 - Math.abs(lean));
    return 1.012 + some * (q * (0.055 + 0.150 * smooth(0.17, 0.27, k.t)) + (1 - g * g) * (0.045 + 0.02 * lean));
  };
  const hold = (x, y, z) => { const k = onArm(x, y, z); return under(x, y, z) || (k.t > CUFF - 0.012 && k.r < 0.12) ? 1 : k.t > 0.05 && k.r < 0.12 ? 0.02 : 0.12; };
  const push = (x, y, z, t) => [Math.sin(y * 40) * 3 * (1 - t), 0, Math.cos(y * 33 + x * 10) * 3 * (1 - t)];
  m = C.settle(m, { grow, hold, push, body: him(), off: 0.004, bend: 6e-5, weight: 3, steps: 700, dt: 1 / 300 });
  m = C.settle(C.finer(m), { grow, hold, body: him(), off: 0.003, bend: 9e-6, weight: 2.5, steps: 600, dt: 1 / 420 });
  return Object.assign(C.thick(C.iron(C.finer(m), 2), 0.0016, 12), { name: 'shirt' });
}
/* The sleeves rolled up: a thick soft ring at each elbow. */
function sleeves() {
  return ['R', 'L'].map((s, n) => {
    const a = ARM[s], limb = limbs['fore' + s], X = norm(sub([a.e, 0, 0], mul(a.f, a.f[0] * a.e))), Y = cross(a.f, X), turn = n ? 1.3 : 0, h0 = -0.012, h1 = 0.058;
    const c = (h) => add(a.elbow, mul(a.f, lerp(h0, h1, h))), ray = (u) => add(mul(X, Math.cos(u * 6.28319)), mul(Y, Math.sin(u * 6.28319)));
    const slack = (u, h) => 0.0135 + 0.0035 * Math.sin(u * 6.28 * 2 + turn) + 0.003 * noise(u * 5 + n * 7, h * 2, 3), at = (u, h) => { const tilt = 0.006 * Math.cos(u * 6.283 + turn), o = add(c(h), mul(a.f, tilt)); return reach(limb, o, ray(u), slack(u, h) + 0.004 * h, 0.03); };
    let m = band(at, ray, 0.0046, 132, 56, 3.5); if (dot(sub([m.P[0], m.P[1], m.P[2]], m.P.slice(3, 6)), [0, 0, 0]) !== 0) m = m;
    m = facing(m, c(0.5), a.f);
    const along = (dx, dy, dz) => Math.abs(dx * a.f[0] + dy * a.f[1] + dz * a.f[2]);
    const inner = (x, y, z) => { const p = sub([x, y, z], a.elbow), t = dot(p, a.f), r = len(sub(p, mul(a.f, t))), g = ray(0), mid = reach(limb, add(a.elbow, mul(a.f, t)), norm(sub(p, mul(a.f, t))), 0, 0.03); void g; return r - len(sub(mid, add(a.elbow, mul(a.f, t)))) < 0.0125 ? 1 : 0; };
    const grow = (x, y, z, dx, dy, dz) => { const g = along(dx, dy, dz), some = clamp(2.2 * noise(x * 19, y * 19, z * 19) - 0.4, 0, 1.6); return 1.0 + some * (0.10 * g * g + 0.065 * (1 - g * g)); };
    m = C.settle(m, { grow, hold: (x, y, z) => (inner(x, y, z) ? 1 : 0.02), body: him(), off: 0.003, bend: 8e-6, weight: 2, steps: 500, dt: 1 / 300, seed: 5 + n });
    m = C.settle(C.finer(m), { grow, hold: (x, y, z) => (inner(x, y, z) ? 1 : 0.02), body: him(), off: 0.003, bend: 1.2e-6, weight: 2, steps: 300, dt: 1 / 420 });
    // it is rolled twice: the edge of the first turn shows as a step
    m = C.raise(C.iron(C.finer(m), 2), (x, y, z) => { const p = sub([x, y, z], a.elbow), t = dot(p, a.f), w = Math.atan2(dot(p, Y), dot(p, X)); return 0.0026 * smooth(0.0015, -0.0015, t - 0.021 - 0.008 * Math.sin(w + n * 2.2) - 0.004 * noise(w * 2, n, 1)) * smooth(-0.011, -0.004, t); });
    return Object.assign(m, { name: 'sleeve' + s });
  });
}
/* Turned so that its triangles look away from a middle line (a closed ring round the line through c along d). */
function facing(m, c, d) { let s = 0; const N = S.normals(m.P, m.F), v = m.P.length / 3; let top = 0, best = -1; for (let i = 0; i < v; i++) { const p = [m.P[i * 3] - c[0], m.P[i * 3 + 1] - c[1], m.P[i * 3 + 2] - c[2]], r = sub(p, mul(d, dot(p, d))), l = len(r); if (l > best) { best = l; top = i; s = dot([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], r); } } void top; return s < 0 ? C.flip(m) : m; }

/* The collar: it stands round the neck and falls over the vest, longer to its two points. */
function collar() {
  const c = [0, 0, 0.016], a1 = 2.80, foot = (a) => { let y = 1.50; const r = [Math.sin(a), 0, Math.cos(a)]; let p; for (let i = 0; i < 6; i++) { p = reach(upper, [c[0], y, c[2]], r, 0.0065, 0.03); y = p[1] + neckline(p[0], p[1], p[2]) - 0.003; } return [p, r]; };
  const at = (u, v) => {
    const a = (u * 2 - 1) * a1, [p, r] = foot(a), front = smooth(0.55, 1, Math.abs(u * 2 - 1)), up = norm(add([0, 1, 0], mul(r, 0.05 - 0.25 * front))), h = 0.028 - 0.008 * front, L = 0.034 + 0.024 * front, S0 = 0.40;
    if (v < S0) return add(p, mul(up, (h * v) / S0));
    const s = ((v - S0) / (1 - S0)) * L, w = norm(add([0, -1, 0], mul(r, 0.62 + 0.25 * front))), side = [Math.cos(a), 0, -Math.sin(a)], top = add(p, mul(up, h)), over = Math.min(s, 0.006);
    return add(add(add(top, mul(r, over * 0.9)), mul(up, over * (1 - over / 0.006) * 0.6)), add(mul(w, Math.max(0, s - 0.004)), mul(side, -Math.sign(a) * front * s * 0.30)));
  };
  let m = C.plane(at, 110, 26); const first = sub([m.P[3], m.P[4], m.P[5]], [m.P[0], m.P[1], m.P[2]]); void first;
  const leaf = new Float64Array(m.P.length / 3).fill(0.004); for (let i = 0; i < leaf.length; i++) if (Math.floor(i / 111) > 13) leaf[i] = 0.0215;
  const outer = new Map(); for (let i = 0; i < leaf.length; i++) outer.set(i, leaf[i]);
  const hold = (x, y, z) => (Math.abs(neckline(x, y, z)) < 0.0065 ? 1 : 0), grow = (x, y, z) => 1.012 + 0.03 * noise(x * 40, y * 40, z * 40);
  m = C.settle(m, { hold, grow, body: him(), off: (i) => leaf[i], bend: 1.5e-6, weight: 5, steps: 500, dt: 1 / 300 });
  // both of its sides show: a sheet with a front, a back and an edge
  m = C.iron(C.finer(C.finer(m)), 2);
  const N = S.normals(m.P, m.F), n = m.P.length / 3; let s = 0; for (let i = 0; i < n; i++) if (m.R[i * 3 + 2] > 0.07) s += N[i * 3 + 2] * (m.R[i * 3 + 1] < 1.52 ? 1 : 0); if (s < 0) C.flip(m);
  return Object.assign(C.thick(m, 0.0024, 400), { name: 'collar' });
}

// ---- The vest --------------------------------------------------------------------------------------
const PEGS = [1.292, 1.251, 1.210, 1.169, 1.128, 1.088];
/* Above 0 on the vest: how far from its edge, in metres: armholes, neck, hem. */
function vestParts(x, y, z) {
  const a = Math.abs(x), n = norm([0.90, 0.10, 0]), hole = smax(0.168 - 0.040 * smooth(1.49, 1.36, y) - (a * n[0] + (y - 1.48) * n[1]), Math.min((1.318 + 0.9 * Math.pow(Math.abs(z - 0.012), 1.5) - y) * 0.9, 0.207 - a), 0.030);
  const v = z < 0.02 ? (y > 1.312 ? (a - (y - 1.312) * 0.52) * 0.89 : Math.hypot(a * 0.89, 1.312 - y) + 0.0006) : 1, neck = y > 1.42 && a < 0.16 ? Math.min(v, neckline(x, y, z) - 0.002) : v;
  const front = smooth(0.02, -0.03, z), low = lerp(1.040, 1.052 - 0.034 * bump(0.0, 0.045, 0.05, 0.12, a) , front), hem = y - Math.max(low, front > 0.5 ? 1.012 + (0.047 - a) * 1.5 : 0);
  return { hole, neck, hem };
}
const vestSide = (x, y, z) => { const p = vestParts(x, y, z); return Math.min(p.hole, p.neck, p.hem); };
const lap = (x, y, z) => (z < 0 ? x + 0.013 - 0.004 * noise(y * 20, 1, 1) : 1); // the edge of the half that lies on top
function vest() {
  const form = { lo: upper.lo, hi: upper.hi, d: (x, y, z) => upper.d(x, y, z) - 0.0165 };
  let m = C.cut(net(form, 0.0085, { lo: [-0.30, 0.98, -0.20], hi: [0.30, 1.58, 0.20] }), vestSide);
  const grow = (x, y, z, dx, dy, dz) => { const some = clamp(2.4 * noise(x * 10 + 2, y * 13, z * 10 + 8) - 0.5, 0, 1.6), lean = 0.9 * (z > 0 ? -1 : 1) * Math.sign(x) * bump(1.30, 1.36, 1.42, 1.48, y), q = (dy + dx * lean) / Math.sqrt(1 + lean * lean); return 1.001 + q * q * some * (0.002 + 0.036 * bump(1.06, 1.10, 1.15, 1.21, y) + 0.016 * bump(1.28, 1.33, 1.38, 1.44, y)) + (1 - q * q) * some * 0.003; };
  const hold = (x, y, z) => (y > 1.485 && Math.abs(x) < 0.11 ? 1 : 0.03), push = (x, y, z, t) => [0, 0, Math.sin(y * 45 + x * 9) * 3 * (1 - t)];
  m = C.settle(m, { grow, hold, push, body: him(), off: 0.0125, bend: 5e-6, weight: 3, steps: 600, dt: 1 / 300 });
  m = C.settle(C.finer(m), { grow, hold, body: him(), off: 0.0125, bend: 5e-7, weight: 3, steps: 500, dt: 1 / 420 });
  m = C.raise(C.iron(C.finer(m), 14), (x, y, z) => {
    const p = vestParts(x, y, z), e = Math.min(p.hole, p.neck, p.hem), l = lap(x, y, z);
    let h = 0.0011 * smooth(0.0105, 0.0090, e) - 0.0006 * bump(0.0085, 0.0095, 0.0105, 0.012, e); // the edge is turned in and sewn
    if (l < 0.6) h += 0.0036 * smooth(-0.0007, 0.0007, l) * smooth(0.075, 0.012, l) + 0.0009 * bump(0, 0.001, 0.008, 0.0095, l) - 0.0008 * bump(-0.004, -0.001, 0, 0.001, l);
    const seam = z > 0.02 ? Math.min(Math.abs(x), Math.abs(y - 1.405 - 0.25 * Math.max(0, 0.11 - Math.abs(x)) * 0.8)) : Math.abs(y - 1.452 + 0.10 * (Math.abs(x) - 0.1)); // back seam, yoke
    h += -0.0013 * smooth(0.0026, 0.0, seam) + 0.0007 * bump(0.002, 0.004, 0.006, 0.009, seam); const side = Math.abs(z - 0.022); if (Math.abs(x) > 0.12) h += -0.0012 * smooth(0.0024, 0, side) + 0.0006 * bump(0.002, 0.004, 0.006, 0.009, side);
    return h;
  });
  return Object.assign(C.thick(m, 0.0034, 12), { name: 'vest' });
}
/* The point of a mesh that lies furthest to the front (or the way w) near a line. */
function onto(m, p, w, r) { let best = -1e9, q = null; for (let i = 0; i < m.P.length; i += 3) { const d = [m.P[i] - p[0], m.P[i + 1] - p[1], m.P[i + 2] - p[2]], a = dot(d, w), o = len(sub(d, mul(w, a))); if (o < r && a > best) { best = a; q = [m.P[i], m.P[i + 1], m.P[i + 2]]; } } return q; }
/* Wooden pegs in loops of thong, one missing and tied up instead. */
function pegs(v) {
  const f = [0, 0, -1], out = [], K = clay(0.006); let lo = [1e9, 1e9, 1e9], hi = lo.map((q) => -q);
  PEGS.forEach((y, i) => {
    const o = onto(v, [-0.004, y, 0], f, 0.006), tip = (i % 3) * 0.003 - 0.003, c = add(o, [0, 0, -0.0042]), G = clay(0.004);
    if (i !== 3) G.add(cord([[c[0] - 0.0135, c[1] - tip, c[2] + 0.0008, 0.0026], [c[0] - 0.005, c[1], c[2] - 0.0006, 0.0040], [c[0] + 0.006, c[1], c[2] - 0.0006, 0.0040], [c[0] + 0.0145, c[1] + tip, c[2] + 0.0010, 0.0024]], { n: 4 }), 0.0005);
    const L = (x, h) => { const q = onto(v, [x, y + h, 0], f, 0.005) || o; return [q[0], q[1], q[2] - 0.0008, 0.00135]; };
    G.add(cord([L(0.031, 0.002), L(0.018, 0.005), [c[0] + 0.004, y + 0.0040, c[2] - 0.0022, 0.0013], [c[0] - 0.001, y, c[2] - 0.0046, 0.0013], [c[0] + 0.004, y - 0.0040, c[2] - 0.0022, 0.0013], L(0.018, -0.004), L(0.031, -0.001)], { n: 5 }), 0.0006);
    G.add(cord([[c[0], y, c[2] + 0.001, 0.0015], L(-0.016, 0.001), L(-0.026, 0)], { n: 5 }), 0.0006);
    if (i === 3) { G.add(ball([c[0], y, c[2] + 0.001], [0.0052, 0.0044, 0.0040]), 0.001); G.add(cord([[c[0], y, c[2], 0.0014], [c[0] - 0.007, y - 0.012, c[2] + 0.0014, 0.0013], [c[0] - 0.009, y - 0.031, c[2] + 0.002, 0.0011]], { n: 5 }), 0.0008); G.add(cord([[c[0], y, c[2], 0.0014], [c[0] + 0.006, y - 0.010, c[2] + 0.0010, 0.0013], [c[0] + 0.005, y - 0.024, c[2] + 0.002, 0.0011]], { n: 5 }), 0.0008); }
    out.push(Object.assign(net(G, 0.00085), { name: i === 3 ? 'thong' : 'peg' }));
  });
  void K; void lo; void hi; return out;
}

// ---- Belt, buckle, pouch -----------------------------------------------------------------------------
const hips = legsForm();
function belt() {
  const mid = 0.9985, half = 0.0205, at0 = (a, y, off) => { const r = [Math.sin(a), 0, -Math.cos(a)]; return reach(hips, [0, y, 0.004], r, off, 0.06); }, sag = (a) => -0.004 * Math.cos(a) + 0.0015 * Math.sin(a * 3);
  const m = band((u, h) => at0(u * 6.28319, mid + sag(u * 6.28319) + (h * 2 - 1) * half, 0.0058 + 0.0006 * Math.sin(u * 40)), (u) => [Math.sin(u * 6.28319), 0, -Math.cos(u * 6.28319)], 0.0024, 360, 40, 3);
  const out = [Object.assign(facing(m, [0, mid, 0.004], [0, 1, 0]), { name: 'belt' })];
  // its end, put through the buckle and tucked under a loop
  const over = C.plane((u, v) => { const t = u * 1, a = -0.02 - t * 0.62, h = (v * 2 - 1) * half * 0.93 * Math.min(1, Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.90) / 0.10), 2))) + 0.02); return at0(a, mid + sag(a) + h - 0.004 * t * t, 0.0100 + 0.0012 * Math.sin(t * 3)); }, 90, 12);
  const N = S.normals(over.P, over.F); if (N[(over.P.length / 3 | 0) / 2 * 3 | 0] !== undefined) { const i = ((over.P.length / 6) | 0) * 3; if (dot([N[i], N[i + 1], N[i + 2]], [over.P[i], 0, over.P[i + 2]]) < 0) C.flip(over); }
  out.push(Object.assign(C.thick(Object.assign(C.finer(over), {}), 0.0036, 400), { name: 'belt' }));
  const c = at0(0, mid + sag(0), 0.0135), G = clay(0.006), w = 0.0225, h = 0.0265, z = c[2], q = (x, y, r, d) => [c[0] + x, c[1] + y, z + (d || 0) + Math.abs(x) * Math.abs(x) * 6, r];
  G.add(cord([q(-w, -h + 0.006, 0.0028), q(-w + 0.004, -h, 0.0030), q(w - 0.004, -h, 0.0030), q(w, -h + 0.006, 0.0028), q(w, h - 0.006, 0.0028), q(w - 0.004, h, 0.0030), q(-w + 0.004, h, 0.0030), q(-w, h - 0.006, 0.0028), q(-w, -h + 0.006, 0.0028)], { n: 3 }), 0.0008);
  G.add(cord([q(w, 0, 0.0030), q(0.004, 0.0004, 0.0023, -0.0022), q(-w - 0.002, 0.0002, 0.0018, -0.0026)], { n: 4 }), 0.0016); out.push(Object.assign(net(G, 0.0009), { name: 'iron' }));
  const loop = clay(0.004), a = -0.30, p = (y, off, r) => [...at0(a, mid + sag(a) + y, off), r]; loop.add(cord([p(-half - 0.003, 0.004, 0.0024), p(-half - 0.002, 0.012, 0.0026), p(0, 0.0145, 0.0026), p(half + 0.002, 0.012, 0.0026), p(half + 0.003, 0.004, 0.0024)], { flat: [Math.cos(a), 0, Math.sin(a)], sq: 2.6, n: 5 }), 0.0005); out.push(Object.assign(net(loop, 0.0011), { name: 'strap' }));
  return out;
}
function pouch() {
  const a = 1.02, r = [Math.sin(a), 0, -Math.cos(a)], s = [Math.cos(a), 0, Math.sin(a)], o = reach(hips, [0, 0.930, 0.004], r, 0.021, 0.06), P = (u, v, w) => add(o, add(add(mul(s, u), [0, v, 0]), mul(r, w)));
  const rough = (x, y, z) => { const p = sub([x, y, z], o); return [dot(p, s), p[1], dot(p, r)]; };
  const G = { lo: [o[0] - 0.09, o[1] - 0.085, o[2] - 0.09], hi: [o[0] + 0.09, o[1] + 0.115, o[2] + 0.09], d(x, y, z) {
    const [u, v, w] = rough(x, y, z), t = clamp((v + 0.055) / 0.10, 0, 1), wide = 0.040 + 0.006 * Math.sin((1 - t) * 2.4), deep = 0.010 + 0.011 * Math.pow(Math.sin(clamp(0.18 + (1 - t) * 0.72, 0, 1) * Math.PI), 0.8);
    const bag = (Math.pow(Math.pow(Math.abs(u) / wide, 3.4) + Math.pow(Math.abs(w) / deep, 2.6) + Math.pow(Math.abs(v + 0.006) / 0.053, 4.5), 1 / 3.2) - 1) * 0.012 + 0.0016 * Math.sin(u * 160 + v * 60) * smooth(0.03, 0.0, v + 0.01) * smooth(-0.05, -0.02, v);
    const edge = v + 0.010 - 0.012 * Math.min(1, (u / 0.042) ** 2), flap = smax((Math.pow(Math.pow(Math.abs(u) / (wide + 0.0025), 3.4) + Math.pow(Math.abs(w) / (deep + 0.0032), 2.6) + Math.pow(Math.abs(v + 0.004) / 0.057, 4.5), 1 / 3.2) - 1) * 0.012, Math.max(-edge, -w - 0.004), 0.0012);
    return Math.min(bag, flap);
  } };
  const out = [Object.assign(net(G, 0.0016, { slack: 1.6 }), { name: 'pouch' })];
  const T = clay(0.004); for (const e of [-1, 1]) T.add(cord([[...P(e * 0.025, 0.034, 0.010), 0.0030], [...P(e * 0.025, 0.050, -0.004), 0.0028], [...P(e * 0.025, 0.070, -0.0055), 0.0028], [...P(e * 0.025, 0.089, -0.0075), 0.0028], [...P(e * 0.025, 0.094, -0.018), 0.0026]], { flat: s, sq: 2.8, n: 5 }), 0.0005);
  out.push(Object.assign(net(T, 0.0011), { name: 'strap' }));
  const K = clay(0.004); K.add(cord([[...P(-0.010, -0.004, 0.0262), 0.0028], [...P(0.010, -0.0055, 0.0262), 0.0028]], {}), 0.0005); K.add(cord([[...P(0, 0.012, 0.0235), 0.0013], [...P(0, -0.004, 0.0290), 0.0014], [...P(0.002, -0.026, 0.0250), 0.0012]], { n: 5 }), 0.0006); out.push(Object.assign(net(K, 0.0009), { name: 'peg' }));
  return out;
}

/* The trousers turned up over the boots. */
function turnups() {
  const form = legsForm();
  return [1, -1].map((e, n) => {
    const h0 = HEM - 0.012, h1 = HEM + 0.046, c = (h) => [e * 0.1125, lerp(h1, h0, h), 0.011], ray = (u) => [Math.cos(u * 6.28319), 0, Math.sin(u * 6.28319)];
    const at = (u, h) => { const o = c(h); o[1] += 0.004 * Math.sin(u * 6.283 + n * 2) + 0.003 * Math.sin(u * 12.6 + n); const y = Math.max(o[1], HEM + 0.004), q = reach(form, [o[0], y, o[2]], ray(u), 0.0085 + 0.0035 * noise(u * 5 + n * 9, h * 2, 5) + 0.003 * h, 0.03); return [q[0], o[1], q[2]]; };
    let m = facing(band(at, ray, 0.0042, 168, 52, 3.5), c(0.5), [0, 1, 0]);
    const grow = (x, y, z, dx, dy, dz) => { const some = clamp(2.2 * noise(x * 17, y * 17 + n * 5, z * 17) - 0.5, 0, 1.6); return 1 + some * (0.09 * dy * dy + 0.040 * (1 - dy * dy)); };
    const inner = (x, y, z) => form.d(x, Math.max(y, HEM + 0.008), z) < 0.0085, hold = (x, y, z) => (inner(x, y, z) ? 1 : 0.02);
    m = C.settle(m, { grow, hold, body: him(), off: 0.003, bend: 8e-6, weight: 2, steps: 500, dt: 1 / 300, seed: 15 + n }); m = C.settle(C.finer(m), { grow, hold, body: him(), off: 0.003, bend: 1.2e-6, weight: 2, steps: 300, dt: 1 / 420 });
    return Object.assign(C.iron(C.finer(m), 2), { name: 'turnup' + (e > 0 ? 'R' : 'L') });
  });
}

module.exports = { him, boots, boot, BOOT, trousers, turnups, shirt, sleeves, collar, vest, vestParts, vestSide, lap, pegs, belt, pouch, onArm, shirtSide, slit, neckline, ARM, PEGS, bump, HEM, BELT, onto };
