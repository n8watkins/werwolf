/* The detailed wolf: a distance field of muscles, bones, sinews and folds, as fine as one cares to sample it.
 * tools/wolf_bake.js samples it into the drawn mesh and bakes what the mesh cannot hold into pictures.
 * Model space: x right, y up, forward is -z. The bind pose is half way between the two postures, and the
 * hands and feet are bound exactly as they are when planted, so they are sculpted as they stand on the stones. */
'use strict';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* right, up, forward -> model space */
const F = (r, u, f) => [r, u, -f];

// ---- The skeleton in the bind pose ------------------------------------------------------------------
const J = {
  pelvis: F(0, 0.90, -0.27), waist: F(0, 1.09, -0.11), chest: F(0, 1.25, 0.03), neck: F(0, 1.45, 0.19), head: F(0, 1.53, 0.475),
  headTip: F(0, 1.515, 0.72), jaw: F(0, 1.475, 0.495), jawTip: F(0, 1.43, 0.69),
  tail0: F(0, 0.90, -0.39), tail1: F(0, 0.80, -0.55), tail2: F(0, 0.65, -0.66), tail3: F(0, 0.50, -0.72),
};
const HAND = 0.16, FINGER = 0.19, FOOT = 0.30, TOE = 0.15;
for (const [s, e] of [['L', -1], ['R', 1]]) {
  const wrist = F(e * 0.535, 0.40, 0.18), knuckle = add(wrist, mul(norm(F(e * 0.08, -0.45, 0.89)), HAND));
  const ball = F(e * 0.262, 0.052, -0.09), up = norm(F(e * 0.02, 0.74, -0.67));
  Object.assign(J, {
    ['ear' + s]: F(e * 0.082, 1.615, 0.435), ['earTip' + s]: F(e * 0.140, 1.732, 0.398),
    ['shoulder' + s]: F(e * 0.285, 1.355, 0.10), ['elbow' + s]: F(e * 0.455, 0.90, 0.05), ['wrist' + s]: wrist,
    ['knuckle' + s]: knuckle, ['tip' + s]: add(knuckle, mul(norm(F(e * 0.10, -0.56, 0.82)), FINGER)),
    ['hip' + s]: F(e * 0.16, 0.89, -0.27), ['knee' + s]: F(e * 0.23, 0.55, 0.01), ['hock' + s]: add(ball, mul(up, FOOT)),
    ['ball' + s]: ball, ['toe' + s]: add(ball, mul(norm(F(e * 0.06, -0.19, 1)), TOE)),
  });
}
/* name, from, to, the direction its own z axis leans to (fixes the twist) */
const BONES = [
  ['pelvis', 'pelvis', 'waist', F(0, 0, -1)], ['spine', 'waist', 'chest', F(0, 0, -1)], ['chest', 'chest', 'neck', F(0, 0, -1)], ['neck', 'neck', 'head', F(0, 1, 0)],
  ['head', 'head', 'headTip', F(0, 1, 0)], ['jaw', 'jaw', 'jawTip', F(0, 1, 0)], ['earL', 'earL', 'earTipL', F(0, 0, 1)], ['earR', 'earR', 'earTipR', F(0, 0, 1)],
];
for (const s of ['L', 'R']) BONES.push(['clav' + s, 'chest', 'shoulder' + s, F(0, 1, 0)], ['upper' + s, 'shoulder' + s, 'elbow' + s, F(0, 0, -1)], ['fore' + s, 'elbow' + s, 'wrist' + s, F(0, 0, -1)], ['hand' + s, 'wrist' + s, 'knuckle' + s, F(0, 1, 1)], ['finger' + s, 'knuckle' + s, 'tip' + s, F(0, 1, 1)]);
for (const s of ['L', 'R']) BONES.push(['thigh' + s, 'hip' + s, 'knee' + s, F(0, 0, 1)], ['shin' + s, 'knee' + s, 'hock' + s, F(0, 0, 1)], ['foot' + s, 'hock' + s, 'ball' + s, F(0, 1, 0)], ['toe' + s, 'ball' + s, 'toe' + s, F(0, 1, 0)]);
BONES.push(['tail1', 'tail0', 'tail1', F(0, 1, 0)], ['tail2', 'tail1', 'tail2', F(0, 1, 0)], ['tail3', 'tail2', 'tail3', F(0, 1, 0)]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// ---- Primitives -------------------------------------------------------------------------------------
/* A sculpture is a list of groups. Inside a group forms melt by their own small radius k, which is what
 * leaves a sharp valley between two muscles; groups melt into each other by the group's radius. */
function Sculpt() {
  const groups = [];
  let g = null;
  const S = {
    groups,
    group(name, join) { g = { name, join, prims: [] }; groups.push(g); return g; },
    push(p) { p.lo = p.lo.map((v) => v - p.k); p.hi = p.hi.map((v) => v + p.k); g.prims.push(p); return p; },
  };
  /* The exact distance to a round cone (a ball of radius r1 at a swept to one of r2 at b). */
  function roundCone(ax, ay, az, bx, by, bz, r1, r2) {
    const x = bx - ax, y = by - ay, z = bz - az, l2 = x * x + y * y + z * z || 1e-12, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, sr = Math.sign(rr) * rr * rr;
    if (a2 <= 0) { const big = r1 > r2, cx = big ? ax : bx, cy = big ? ay : by, cz = big ? az : bz, r = Math.max(r1, r2); return (px, py, pz) => Math.sqrt((px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2) - r; }
    return (px, py, pz) => {
      const qx = px - ax, qy = py - ay, qz = pz - az, t = qx * x + qy * y + qz * z, u = t - l2;
      const wx = qx * l2 - x * t, wy = qy * l2 - y * t, wz = qz * l2 - z * t, x2 = wx * wx + wy * wy + wz * wz, y2 = t * t * l2, z2 = u * u * l2, k = sr * x2;
      if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
    };
  }
  /* Space stretched along q, so that what is round there comes out flattened here to `sq` of its width. */
  const flatten = (q, sq) => { const n = norm(q), k = 1 / sq - 1; return (p) => add(p, mul(n, dot(p, n) * k)); };
  /* A round cone from a to b. o: { q: direction flattened, sq: to how much of it, sub: cut away } */
  S.cone = (bone, a, ra, b, rb, k, o) => {
    o = o || {};
    return chain(bone, [a, b], [ra, rb], k, o.q ? { sub: o.sub, flat: o.q, sq: o.sq } : o);
  };
  /* An ellipsoid at c, radii [across, along, deep], with `along` turned to axis. o.pow > 2 flattens its faces. */
  S.blob = (bone, c, r, axis, k, o) => {
    o = o || {};
    const y = norm(axis || [0, 1, 0]); let x = cross(y, [0, 0, 1]); if (len(x) < 0.2) x = cross(y, [0, 1, 0]); x = norm(x); if (x[0] < 0) x = mul(x, -1); const z = norm(cross(x, y));
    const R = Math.max(...r), i0 = 1 / r[0], i1 = 1 / r[1], i2 = 1 / r[2], mr = Math.min(...r);
    return S.push({ bone: B[bone], k, sub: !!o.sub, lo: [0, 1, 2].map((i) => c[i] - R), hi: [0, 1, 2].map((i) => c[i] + R), d(px, py, pz) {
      const vx = px - c[0], vy = py - c[1], vz = pz - c[2];
      const a = (vx * x[0] + vy * x[1] + vz * x[2]) * i0, b = (vx * y[0] + vy * y[1] + vz * y[2]) * i1, d = (vx * z[0] + vy * z[1] + vz * z[2]) * i2;
      const k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.sqrt(a * a * i0 * i0 + b * b * i1 * i1 + d * d * i2 * i2);
      return k1 < 1e-9 ? -mr : (k0 * (k0 - 1)) / k1;
    } });
  };
  /* A curve through points with a radius at each (a tendon, a lip, a brow, a vein or, with sub, a groove). */
  S.cord = (bone, pts, radii, k, o) => {
    o = o || {};
    const n = 10, P = [], R = [];
    // Catmull-Rom through the points, so that a bent cord has no corner
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (pts.length - 1), j = Math.min(Math.floor(u), pts.length - 2), t = u - j;
      const p0 = pts[Math.max(j - 1, 0)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(j + 2, pts.length - 1)];
      P.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)));
      const rj = typeof radii === 'number' ? radii : radii[j] + (radii[j + 1] - radii[j]) * t; R.push(rj);
    }
    return chain(bone, P, R, k, o);
  };
  /* A muscle: a spindle from a through m to b, thickest at `peak`, `r` there; flattened toward `flat` to `sq` of it.
   * ends is how thick it still is where it becomes tendon, as a share of r. */
  S.muscle = (bone, a, m, b, r, k, o) => {
    o = o || {};
    const n = 10, P = [], R = [], peak = o.peak || 0.42, ends = o.ends === undefined ? 0.28 : o.ends;
    const c = [0, 1, 2].map((i) => 2 * m[i] - (a[i] + b[i]) / 2); // the curve passes through m half way
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = 1 - t;
      P.push([0, 1, 2].map((j) => s * s * a[j] + 2 * s * t * c[j] + t * t * b[j]));
      const u = t < peak ? (t / peak) * 0.5 : 0.5 + ((t - peak) / (1 - peak)) * 0.5;
      R.push(r * (ends + (1 - ends) * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.75)));
    }
    return chain(bone, P, R, k, o);
  };
  function chain(bone, P, R, k, o) {
    const sq = o.flat ? o.sq || 1 : 1, warp = o.flat ? flatten(o.flat, sq) : null, ms = Math.min(1, sq), rmax = Math.max(...R) * Math.max(1, sq);
    const W = warp ? P.map(warp) : P, segs = [];
    for (let i = 0; i + 1 < P.length; i++) segs.push(roundCone(...W[i], ...W[i + 1], R[i], R[i + 1]));
    const n = o.flat ? norm(o.flat) : null, stretch = 1 / sq - 1;
    return S.push({ bone: B[bone], k, sub: !!o.sub, lo: [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i])) - rmax), hi: [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i])) + rmax), d(x, y, z) {
      if (n) { const c = (x * n[0] + y * n[1] + z * n[2]) * stretch; x += n[0] * c; y += n[1] * c; z += n[2] * c; }
      let best = segs[0](x, y, z);
      for (let i = 1; i < segs.length; i++) { const d = segs[i](x, y, z); if (d < best) best = d; }
      return best * ms;
    } });
  }
  /* The current group drawn larger or smaller about c. */
  S.scale = (c, s) => {
    for (const p of g.prims) {
      const d0 = p.d;
      p.d = (x, y, z) => d0(c[0] + (x - c[0]) / s, c[1] + (y - c[1]) / s, c[2] + (z - c[2]) / s) * s;
      p.lo = p.lo.map((v, i) => c[i] + (v - c[i]) * s); p.hi = p.hi.map((v, i) => c[i] + (v - c[i]) * s);
    }
  };
  return S;
}

// ---- The animal -------------------------------------------------------------------------------------
const spine = norm(sub(J.neck, J.pelvis));
let frontT = norm(cross([1, 0, 0], spine)); if (dot(frontT, F(0, -1, 1)) < 0) frontT = mul(frontT, -1);
const backT = mul(frontT, -1);
/* A point of the trunk: side metres right of the middle, along the spine from a joint, out of the chest. */
const on = (j, side, along, out) => add(add(J[j], [side, 0, 0]), add(mul(spine, along), mul(frontT, out)));

function trunk(S) {
  S.group('trunk', 0);
  // the cage: deep and broad at the chest, drawn in hard below the ribs
  S.blob('chest', on('chest', 0, 0.055, -0.015), [0.232, 0.252, 0.192], spine, 0.04);
  S.blob('spine', on('chest', 0, -0.085, -0.035), [0.198, 0.19, 0.158], spine, 0.04);
  S.cone('spine', on('waist', 0, -0.01, -0.045), 0.146, on('chest', 0, -0.1, -0.035), 0.158, 0.045, { q: [1, 0, 0], sq: 1.22 });
  S.cone('pelvis', on('pelvis', 0, 0.02, -0.04), 0.134, on('waist', 0, 0.02, -0.055), 0.130, 0.045);
  S.blob('pelvis', on('pelvis', 0, 0.0, -0.035), [0.182, 0.15, 0.128], spine, 0.04);
  // the hump: a mound of muscle behind the neck, the highest thing on his back
  S.blob('chest', on('neck', 0, -0.105, -0.135), [0.20, 0.20, 0.140], add(spine, [0, 0.1, 0]), 0.06);
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', X = (v) => v * e;
    // trapezius: two thick slopes from the skull's base over the hump to the middle of the back
    S.muscle('chest', on('neck', X(0.045), 0.07, -0.07), on('neck', X(0.085), -0.07, -0.19), on('chest', X(0.025), -0.03, -0.19), 0.078, 0.014, { flat: backT, sq: 0.62, ends: 0.35 });
    S.muscle('clav' + s, on('neck', X(0.06), 0.03, -0.09), on('neck', X(0.155), -0.055, -0.13), J['shoulder' + s].map((v, i) => v + [X(0.0), 0.085, 0.035][i]), 0.082, 0.016, { flat: backT, sq: 0.7, ends: 0.5 });
    S.blob('clav' + s, on('neck', X(0.15), -0.085, -0.105), [0.07, 0.085, 0.065], spine, 0.04);
    // shoulder blade: a flat plane with an edge that stands out
    S.muscle('chest', on('neck', X(0.10), -0.05, -0.165), on('chest', X(0.15), 0.07, -0.17), on('chest', X(0.075), -0.05, -0.155), 0.068, 0.010, { flat: backT, sq: 0.42, ends: 0.3 });
    S.cord('chest', [on('neck', X(0.06), -0.08, -0.225), on('chest', X(0.14), 0.12, -0.21), on('chest', X(0.215), 0.11, -0.12)], [0.012, 0.022, 0.014], 0.012);
    // lats: the broad wing from the armpit down to the small of the back
    S.muscle('chest', on('chest', X(0.22), 0.09, -0.05), on('chest', X(0.185), -0.06, -0.09), on('waist', X(0.05), 0.0, -0.135), 0.085, 0.014, { flat: [e, 0, 0.5], sq: 0.45, peak: 0.3 });
    // chest: two hard slabs with a furrow down the middle
    S.muscle('chest', on('chest', X(0.012), 0.10, 0.105), on('chest', X(0.125), 0.10, 0.135), on('chest', X(0.255), 0.12, 0.035), 0.100, 0.022, { flat: add(frontT, [0, 0.2, 0]), sq: 0.36, ends: 0.55, peak: 0.45 });
    // neck into chest: the two cords from behind the ear to the breastbone
    S.cord('neck', [add(J.head, F(X(0.09), -0.015, -0.05)), add(J.neck, F(X(0.07), -0.085, 0.035)), on('neck', X(0.015), -0.1, 0.035)], [0.026, 0.031, 0.02], 0.012);
    // ribs: ridges round the flank, fading toward the belly
    for (let i = 0; i < 5; i++) {
      const a = 0.035 - i * 0.055, wide = 1 - i * 0.055;
      S.cord(i < 3 ? 'chest' : 'spine', [on('chest', X(0.15 * wide), a + 0.035, -0.160), on('chest', X(0.224 * wide), a - 0.012, -0.035), on('chest', X(0.14 * wide), a - 0.05, 0.090)], [0.005, 0.010, 0.005], 0.02);
    }
    // the saw of small muscles over the ribs, under the arm
    for (let i = 0; i < 4; i++) S.blob(i < 2 ? 'chest' : 'spine', on('chest', X(0.175 - i * 0.008), 0.055 - i * 0.05, 0.055), [0.035, 0.02, 0.045], add(spine, [e * 0.6, -0.5, 0]), 0.009);
    S.muscle('spine', on('chest', X(0.105), -0.035, -0.06), on('waist', X(0.098), 0.02, -0.04), on('pelvis', X(0.11), 0.07, -0.03), 0.075, 0.03, { ends: 0.7 });
    // belly: flank muscle and the blocks of the abdomen
    S.muscle('spine', on('chest', X(0.13), -0.10, 0.02), on('waist', X(0.105), 0.02, 0.0), on('pelvis', X(0.135), 0.05, 0.05), 0.062, 0.016, { flat: [e, 0, 0], sq: 0.6 });
    for (let i = 0; i < 4; i++) S.blob(i < 2 ? 'spine' : 'chest', on('waist', X(0.036), 0.015 + i * 0.062, 0.040 + i * i * 0.0105), [0.033, 0.029, 0.022], spine, 0.008);
    // the crest of the hip bone and the buttock under it
    S.cord('pelvis', [on('pelvis', X(0.05), 0.11, -0.10), on('pelvis', X(0.155), 0.075, -0.045), on('pelvis', X(0.14), 0.01, 0.07)], [0.017, 0.028, 0.015], 0.014);
    S.muscle('pelvis', on('pelvis', X(0.055), 0.09, -0.11), add(J['hip' + s], F(X(0.02), 0.01, -0.095)), add(J['hip' + s], F(X(0.06), -0.15, -0.035)), 0.078, 0.012, { peak: 0.45, ends: 0.3 });
    // the furrow of the spine between the two long back muscles
    S.muscle('spine', on('chest', X(0.038), -0.02, -0.145), on('waist', X(0.036), 0.02, -0.125), on('pelvis', X(0.035), 0.04, -0.115), 0.036, 0.012, { ends: 0.6 });
  }
  // the knobs of the spine, from the hump to the tail
  for (let i = 0; i < 11; i++) {
    const t = i / 10, p = mix(on('pelvis', 0, 0.0, -0.138), on('neck', 0, -0.06, -0.243), t), bulge = Math.sin(Math.PI * t) * -0.012;
    S.blob(i < 2 ? 'pelvis' : i < 6 ? 'spine' : 'chest', add(p, mul(frontT, 0.012 + (t > 0.3 && t < 0.62 ? -0.018 : bulge))), [0.014, 0.022, 0.015], spine, 0.018);
  }
  // breastbone and collar bones
  for (const e of [-1, 1]) S.cord('chest', [on('neck', e * 0.02, -0.095, 0.03), on('neck', e * 0.12, -0.07, 0.02), add(J['shoulder' + (e < 0 ? 'L' : 'R')], F(-e * 0.02, 0.07, 0.03))], [0.016, 0.014, 0.018], 0.012);
  S.cord('chest', [on('neck', 0, -0.10, 0.02), on('chest', 0, 0.07, 0.125), on('chest', 0, -0.04, 0.085)], [0.008, 0.007, 0.006], 0.008, { sub: true });

  // neck: short, thick, with the mane muscle on top
  S.group('neck', 0.035);
  S.cone('neck', mix(J.chest, J.neck, 0.72), 0.142, mix(J.neck, J.head, 0.75), 0.098, 0.03);
  S.muscle('neck', on('neck', 0, -0.05, -0.155), add(J.neck, F(0, 0.085, 0.06)), add(J.head, F(0, 0.05, -0.065)), 0.088, 0.03, { flat: [1, 0, 0], sq: 1.35, ends: 0.45 });
  S.cone('neck', on('neck', 0, -0.035, -0.01), 0.075, add(J.jaw, F(0, 0.01, -0.035)), 0.05, 0.03);

  // tail
  S.group('tail', 0.03);
  S.cone('pelvis', J.pelvis, 0.062, J.tail0, 0.055, 0.02);
  S.cone('tail1', J.tail0, 0.060, J.tail1, 0.066, 0.03); S.cone('tail2', J.tail1, 0.066, J.tail2, 0.058, 0.02); S.cone('tail3', J.tail2, 0.058, J.tail3, 0.028, 0.025);
}

/* e -1 left, 1 right. */
function arm(S, e) {
  const s = e < 0 ? 'L' : 'R', Sh = J['shoulder' + s], El = J['elbow' + s], W = J['wrist' + s];
  const d1 = norm(sub(El, Sh)), d2 = norm(sub(W, El));
  /* frames of the two arm bones: out (away from the body) and fw (to the front), square to the bone */
  const frame = (d) => { const o = norm(sub([e, 0, 0], mul(d, d[0] * e))); let f = norm(cross(d, o)); if (f[2] > 0) f = mul(f, -1); return [o, f]; };
  const [o1, f1] = frame(d1), [o2, f2] = frame(d2);
  const U = (t, out, fw) => add(mix(Sh, El, t), add(mul(o1, out), mul(f1, fw))), L = (t, out, fw) => add(mix(El, W, t), add(mul(o2, out), mul(f2, fw)));
  const up = 'upper' + s, fo = 'fore' + s;

  S.group('arm' + s, 0.022);
  // shoulder: the deltoid caps it, in three heads with seams between them
  S.blob('clav' + s, add(Sh, F(-e * 0.015, -0.005, 0)), [0.092, 0.11, 0.098], d1, 0.02);
  S.muscle(up, add(Sh, F(-e * 0.045, 0.085, 0.0)), U(0.13, 0.085, 0.004), U(0.55, 0.035, 0.008), 0.084, 0.018, { peak: 0.38, ends: 0.2 });
  S.muscle(up, add(Sh, F(-e * 0.075, 0.075, 0.06)), U(0.12, 0.04, 0.075), U(0.46, 0.055, 0.022), 0.070, 0.014, { peak: 0.4, ends: 0.25 });
  S.muscle('clav' + s, add(Sh, F(-e * 0.085, 0.055, -0.075)), U(0.11, 0.05, -0.068), U(0.46, 0.05, -0.012), 0.070, 0.014, { peak: 0.4, ends: 0.25 });
  // the bone and what lies close on it
  S.cone(up, Sh, 0.062, El, 0.046, 0.016);
  // biceps: a tight ball on the front, with a tendon into the crook
  S.muscle(up, U(0.08, -0.01, 0.035), U(0.52, -0.012, 0.074), U(0.90, 0.0, 0.035), 0.068, 0.008, { peak: 0.55, ends: 0.18 });
  S.cord(up, [U(0.8, -0.01, 0.042), U(1.0, 0.0, 0.043), L(0.14, 0.004, 0.038)], [0.016, 0.012, 0.012], 0.008);
  // brachialis on the outer side, and the three-headed triceps behind
  S.muscle(up, U(0.42, 0.045, 0.015), U(0.70, 0.062, 0.012), U(1.02, 0.028, 0.02), 0.038, 0.007);
  S.muscle(up, U(0.10, -0.035, -0.05), U(0.45, -0.012, -0.082), U(0.90, -0.01, -0.038), 0.066, 0.008, { peak: 0.42 });
  S.muscle(up, U(0.22, 0.05, -0.042), U(0.50, 0.063, -0.05), U(0.93, 0.012, -0.042), 0.05, 0.007, { peak: 0.45 });
  S.cord(up, [U(0.66, 0.004, -0.085), U(0.86, 0.0, -0.07), U(1.0, 0.0, -0.062)], [0.022, 0.018, 0.017], 0.012);
  // elbow: the point of the bone, standing out behind
  S.blob(fo, add(El, add(mul(f1, -0.048), mul(d1, 0.012))), [0.027, 0.032, 0.03], d1, 0.012);
  S.blob(fo, L(0.0, 0.043, -0.008), [0.022, 0.028, 0.024], d2, 0.012);
  // forearm: thick near the elbow with two great masses, then lean, cords over bone
  S.cone(fo, El, 0.05, W, 0.036, 0.012, { q: f2, sq: 0.8 });
  S.muscle(fo, U(0.93, 0.035, 0.0), L(0.24, 0.052, 0.038), L(0.78, 0.022, 0.026), 0.064, 0.009, { peak: 0.45, ends: 0.16 }); // brachioradialis
  S.muscle(fo, L(0.0, 0.048, -0.02), L(0.28, 0.056, -0.022), L(0.82, 0.02, -0.014), 0.046, 0.006, { peak: 0.38, ends: 0.18 }); // extensors
  S.muscle(fo, L(-0.02, -0.02, 0.028), L(0.26, -0.047, 0.022), L(0.76, -0.018, 0.016), 0.058, 0.007, { peak: 0.4, ends: 0.16 }); // flexors
  S.muscle(fo, L(0.02, -0.02, -0.022), L(0.3, -0.032, -0.038), L(0.8, -0.014, -0.018), 0.046, 0.006, { peak: 0.4, ends: 0.18 });
  for (const [a, b, r] of [[-0.022, 0.018, 0.0085], [0.004, 0.030, 0.0095], [0.028, 0.016, 0.008], [-0.028, -0.012, 0.0075], [0.020, -0.024, 0.0075]]) // cords running to the wrist
    S.cord(fo, [L(0.45, a * 1.5, b * 1.5), L(0.78, a * 1.15, b * 1.05), L(1.03, a, b)], [r * 0.7, r, r * 0.85], 0.006);
  S.blob(fo, L(0.93, 0.032, -0.012), [0.016, 0.022, 0.018], d2, 0.007); // wrist bones
  S.blob(fo, L(0.96, -0.028, -0.006), [0.015, 0.018, 0.016], d2, 0.007);
}

/* A hand or foot point: s toward the outer side, up and forward from the joint o. */
const P = (o, e, s, u, f) => add(o, F(e * s, u, f));
/* Digits of hands and feet: joints and thickness, shared with the claws that grow out of them. Hand points are
 * from the wrist (the ground is 0.19 below it), foot points from the ball of the foot (ground 0.052 below). */
const FINGERS = [ // [knuckle, middle joint, end joint, claw root], radius
  { pts: [[-0.058, -0.058, 0.125], [-0.098, -0.066, 0.210], [-0.122, -0.126, 0.260], [-0.130, -0.157, 0.288]], r: 0.033 },
  { pts: [[-0.014, -0.048, 0.142], [-0.026, -0.050, 0.240], [-0.034, -0.112, 0.298], [-0.036, -0.152, 0.326]], r: 0.037 },
  { pts: [[0.032, -0.052, 0.140], [0.052, -0.058, 0.236], [0.066, -0.118, 0.292], [0.072, -0.154, 0.320]], r: 0.0355 },
  { pts: [[0.072, -0.068, 0.118], [0.120, -0.080, 0.190], [0.150, -0.130, 0.232], [0.162, -0.160, 0.258]], r: 0.0315 },
];
const THUMB = { pts: [[-0.048, -0.028, 0.030], [-0.115, -0.070, 0.080], [-0.152, -0.126, 0.126], [-0.164, -0.156, 0.150]], r: 0.037 };
const TOES = [
  { pts: [[-0.062, 0.014, -0.005], [-0.110, 0.022, 0.072], [-0.134, -0.006, 0.122], [-0.142, -0.020, 0.142]], r: 0.040 },
  { pts: [[-0.024, 0.020, 0.012], [-0.040, 0.040, 0.108], [-0.050, 0.002, 0.166], [-0.052, -0.016, 0.190]], r: 0.047 },
  { pts: [[0.026, 0.020, 0.012], [0.044, 0.038, 0.105], [0.056, 0.001, 0.162], [0.060, -0.017, 0.186]], r: 0.045 },
  { pts: [[0.062, 0.010, -0.012], [0.114, 0.016, 0.060], [0.142, -0.010, 0.106], [0.152, -0.022, 0.126]], r: 0.038 },
];
const DEW = { pts: [[-0.030, 0.105, -0.085], [-0.082, 0.092, -0.070], [-0.098, 0.066, -0.040], [-0.100, 0.052, -0.026]], r: 0.026 };

/* One jointed digit: bones thinner than the joints, a pad under each, a sheath the claw comes out of. */
function digit(S, bones, o, e, d, rootR) {
  const p = d.pts.map((q) => P(o, e, q[0], q[1], q[2])), r = d.r;
  S.cone(bones[0], p[0], r * 1.12, p[1], r * 0.90, 0.009);
  S.cone(bones[1], p[1], r * 0.92, p[2], r * 0.80, 0.006);
  S.cone(bones[1], p[2], r * 0.82, p[3], r * rootR, 0.005);
  for (const [i, k] of [[1, 1.02], [2, 0.88]]) S.blob(bones[1], add(p[i], [0, r * 0.08, 0]), [r * k, r * k, r * k * 1.05], null, 0.008); // the joints stand out
  S.blob(bones[1], add(mix(p[1], p[2], 0.55), [0, -r * 0.48, 0]), [r * 0.72, r * 0.95, r * 0.62], sub(p[2], p[1]), 0.004);             // pads
  S.blob(bones[1], add(p[3], [0, -r * 0.34, 0]), [r * 0.66, r * 0.85, r * 0.6], sub(p[3], p[2]), 0.004);
  const dir = norm(sub(p[3], p[2]));
  S.cone(bones[1], add(p[3], mul(dir, -r * 0.5)), r * rootR * 1.06, add(p[3], mul(dir, r * 0.35)), r * rootR * 0.86, 0.002); // the fold round the claw
}

function hand(S, e) {
  const s = e < 0 ? 'L' : 'R', W = J['wrist' + s], h = (a, b, c) => P(W, e, a, b, c), hb = 'hand' + s, fb = 'finger' + s;
  S.group('palm' + s, 0.02);
  S.cone('fore' + s, h(0, 0.012, -0.022), 0.037, h(0, -0.012, 0.022), 0.04, 0.012, { q: [0, 1, 0], sq: 0.75 });
  S.blob(hb, h(0.004, -0.044, 0.068), [0.086, 0.088, 0.040], F(0, -0.45, 0.89), 0.015);                          // the palm, a flat wedge
  S.muscle(hb, h(-0.022, -0.028, 0.015), h(-0.052, -0.066, 0.062), h(-0.048, -0.072, 0.112), 0.04, 0.010);        // ball of the thumb
  S.muscle(hb, h(0.035, -0.034, 0.018), h(0.060, -0.074, 0.068), h(0.058, -0.082, 0.115), 0.031, 0.010);          // heel of the hand
  for (let i = 0; i < 4; i++) { const k = FINGERS[i].pts[0]; S.blob(hb, h(k[0] * 0.8, k[1] - 0.032, k[2] - 0.012), [0.022, 0.026, 0.02], F(0, -0.5, 0.86), 0.008); } // pads under the knuckles
  FINGERS.forEach((d, i) => {
    S.group('finger' + i + s, 0.008);
    const k = d.pts[0];
    S.cone(hb, h(k[0] * 0.42, -0.012, 0.012), 0.021, h(k[0], k[1], k[2]), d.r * 1.02, 0.010);                     // the bone of the hand
    S.cord(hb, [h(k[0] * 0.3, 0.022, -0.04), h(k[0] * 0.62, -0.008, 0.065), h(k[0], k[1] + d.r * 0.86, k[2] - 0.004), h(mix(d.pts[0], d.pts[1], 0.5)[0], mix(d.pts[0], d.pts[1], 0.5)[1] + d.r * 0.8, mix(d.pts[0], d.pts[1], 0.5)[2])], [0.0085, 0.0078, 0.0072, 0.005], 0.005); // its sinew
    S.blob(hb, h(k[0], k[1] + d.r * 0.40, k[2] - 0.006), [d.r * 0.88, d.r * 0.9, d.r * 0.88], null, 0.006);       // the knuckle, hard under the skin
    digit(S, [fb, fb], W, e, d, 0.70);
  });
  S.group('thumb' + s, 0.016);
  S.cone(hb, h(-0.015, -0.012, 0.010), 0.034, h(...THUMB.pts[0].map((v, i) => mix(THUMB.pts[0], THUMB.pts[1], 0.3)[i])), 0.034, 0.010);
  digit(S, [hb, hb], W, e, THUMB, 0.66);
}

function leg(S, e) {
  const s = e < 0 ? 'L' : 'R', H = J['hip' + s], K = J['knee' + s], O = J['hock' + s], Ba = J['ball' + s];
  const th = 'thigh' + s, sh = 'shin' + s;
  const d1 = norm(sub(K, H)), d2 = norm(sub(O, K));
  const frame = (d) => { const o = norm(sub([e, 0, 0], mul(d, d[0] * e))); let f = norm(cross(d, o)); if (f[2] > 0) f = mul(f, -1); return [o, f]; };
  const [o1, f1] = frame(d1), [o2, f2] = frame(d2);
  const T = (t, out, fw) => add(mix(H, K, t), add(mul(o1, out), mul(f1, fw))), N = (t, out, fw) => add(mix(K, O, t), add(mul(o2, out), mul(f2, fw)));

  S.group('leg' + s, 0.022);
  // haunch: a great mass, the quadriceps before, the hamstrings behind, a furrow between
  S.cone(th, H, 0.098, K, 0.056, 0.02);
  S.blob(th, add(H, F(e * 0.015, -0.015, -0.02)), [0.10, 0.125, 0.115], spine, 0.025);
  S.muscle(th, T(-0.05, 0.05, 0.05), T(0.40, 0.042, 0.078), T(0.98, 0.0, 0.048), 0.094, 0.009, { peak: 0.42, ends: 0.22 });
  S.muscle(th, T(0.05, -0.04, 0.052), T(0.55, -0.042, 0.052), T(0.96, -0.02, 0.03), 0.066, 0.008, { peak: 0.6 });
  S.muscle(th, T(0.02, 0.08, -0.04), T(0.42, 0.074, -0.04), T(0.98, 0.035, -0.022), 0.082, 0.009, { peak: 0.4 });
  S.muscle(th, T(-0.02, -0.01, -0.10), T(0.45, 0.012, -0.088), T(1.05, 0.02, -0.048), 0.084, 0.009, { peak: 0.42 });
  S.muscle(th, T(0.08, -0.07, -0.03), T(0.5, -0.055, -0.042), T(1.0, -0.028, -0.026), 0.064, 0.008);
  S.cord(th, [T(0.62, 0.052, -0.05), T(0.9, 0.047, -0.048), N(0.1, 0.035, -0.052)], [0.018, 0.014, 0.012], 0.008); // hamstring cords behind the knee
  S.cord(th, [T(0.62, -0.042, -0.055), T(0.9, -0.034, -0.052), N(0.1, -0.03, -0.052)], [0.018, 0.013, 0.011], 0.008);
  // knee: cap and the knobs of the bone
  S.blob(sh, add(K, add(mul(f2, 0.052), mul(d2, -0.006))), [0.036, 0.046, 0.03], d2, 0.012);
  S.blob(sh, N(0.02, 0.028, 0.008), [0.032, 0.04, 0.035], d2, 0.012);
  S.blob(sh, N(0.02, -0.028, 0.008), [0.030, 0.038, 0.033], d2, 0.012);
  // shin: a hard edge of bone before, the calf high behind, the great tendon free of it down to the heel
  S.cone(sh, K, 0.062, O, 0.042, 0.014);
  S.cord(sh, [N(0.05, 0.0, 0.052), N(0.4, 0.0, 0.040), N(0.95, 0.0, 0.028)], [0.016, 0.012, 0.01], 0.008);
  S.muscle(sh, N(-0.06, 0.025, -0.03), N(0.26, 0.038, -0.058), N(0.66, 0.01, -0.052), 0.074, 0.007, { peak: 0.38, ends: 0.14 });
  S.muscle(sh, N(-0.04, -0.028, -0.03), N(0.24, -0.032, -0.056), N(0.62, -0.008, -0.052), 0.066, 0.007, { peak: 0.38, ends: 0.14 });
  S.muscle(sh, N(0.05, 0.03, 0.022), N(0.32, 0.040, 0.022), N(0.9, 0.012, 0.018), 0.044, 0.007, { peak: 0.35, ends: 0.2 });
  S.muscle(sh, N(0.10, -0.028, 0.0), N(0.4, -0.032, -0.008), N(0.95, -0.012, -0.006), 0.038, 0.007, { ends: 0.2 });
  const heel = add(O, F(0, 0.012, -0.060));
  S.cord(sh, [N(0.55, 0.0, -0.062), N(0.80, 0.0, -0.064), heel], [0.032, 0.022, 0.026], 0.008);
  S.blob('foot' + s, heel, [0.027, 0.036, 0.028], sub(K, O), 0.016);
  S.cone('foot' + s, heel, 0.034, add(O, F(0, -0.012, -0.012)), 0.048, 0.012);
}

function foot(S, e) {
  const s = e < 0 ? 'L' : 'R', O = J['hock' + s], Ba = J['ball' + s], fb = 'foot' + s, tb = 'toe' + s;
  const d = norm(sub(Ba, O)), top = norm(F(0, 0.67, 0.74));
  const M = (t, out, up) => add(mix(O, Ba, t), add([e * out, 0, 0], mul(top, up)));
  const b = (a, u, f) => P(Ba, e, a, u, f);
  S.group('foot' + s, 0.022);
  // the long bone of the foot: broad, flat, ridged with the sinews of the toes
  S.blob(fb, M(0.02, 0.0, 0.0), [0.056, 0.062, 0.056], d, 0.012);
  S.cone(fb, M(0.0, 0, 0), 0.060, M(0.55, 0, -0.004), 0.066, 0.012, { q: top, sq: 0.84 });
  S.cone(fb, M(0.45, 0, -0.004), 0.066, M(0.97, 0, -0.01), 0.078, 0.015, { q: top, sq: 0.70 });
  S.muscle(fb, M(0.3, 0.02, -0.02), M(0.7, 0.042, -0.018), M(1.0, 0.058, -0.02), 0.036, 0.008);
  S.muscle(fb, M(0.3, -0.02, -0.02), M(0.7, -0.042, -0.018), M(1.0, -0.058, -0.02), 0.036, 0.008);
  S.blob(fb, b(0.0, 0.002, -0.018), [0.094, 0.062, 0.048], [0, 1, 0], 0.016);                                      // the pad of the ball
  TOES.forEach((t, i) => {
    const k = t.pts[0];
    S.cord(fb, [M(0.04, k[0] * 0.3, 0.040), M(0.45, k[0] * 0.55, 0.046), M(0.82, k[0] * 0.85, 0.040), b(k[0], k[1] + t.r * 0.72, k[2])], [0.009, 0.011, 0.011, 0.009], 0.008);
  });
  TOES.forEach((t, i) => {
    S.group('toe' + i + s, 0.009);
    const k = t.pts[0];
    S.cone(fb, b(k[0] * 0.55, 0.035, -0.07), 0.026, b(k[0], k[1], k[2]), t.r * 1.05, 0.012);
    S.blob(tb, b(k[0], k[1] + 0.006, k[2] + 0.004), [t.r * 1.02, t.r, t.r], null, 0.008);
    digit(S, [tb, tb], Ba, e, t, 0.68);
  });
  S.group('dew' + s, 0.012);
  digit(S, [fb, fb], Ba, e, DEW, 0.66);
}

/* The head in its own frame: r right, u up, f forward from the head joint. */
const h = (r, u, f) => add(J.head, F(r, u, f));
function head(S) {
  S.group('head', 0.028);
  S.blob('head', h(0, 0.016, -0.012), [0.106, 0.096, 0.112], [0, 1, 0], 0.025);
  S.cone('head', h(0, 0.045, 0.085), 0.05, h(0, 0.045, 0.02), 0.07, 0.03);                        // forehead                     // braincase
  S.blob('head', h(0, 0.060, -0.02), [0.03, 0.028, 0.085], [0, 1, 0], 0.016);                     // the crest on top of it
  // upper jaw: short, deep and square, its sides flat
  S.cone('head', h(0, -0.002, 0.06), 0.078, h(0, -0.018, 0.19), 0.056, 0.02, { q: [1, 0, 0], sq: 0.86 });
  S.cone('head', h(0, 0.030, 0.08), 0.046, h(0, 0.008, 0.212), 0.032, 0.02);                     // bridge of the nose
  S.blob('head', h(0, 0.006, 0.228), [0.036, 0.027, 0.028], [0, 1, 0.3], 0.01);                    // nose leather
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R';
    // the brow: a heavy shelf low over the eye, knotted toward the middle
    S.cord('head', [h(e * 0.010, 0.034, 0.134), h(e * 0.052, 0.058, 0.110), h(e * 0.092, 0.048, 0.056)], [0.021, 0.029, 0.019], 0.018);
    S.blob('head', h(e * 0.024, 0.044, 0.112), [0.024, 0.02, 0.026], [e, 0.5, 0], 0.007);
    // cheekbone: a bar from under the eye back to the ear, with a hollow below it
    S.cord('head', [h(e * 0.046, -0.002, 0.118), h(e * 0.086, -0.004, 0.064), h(e * 0.098, 0.008, -0.004)], [0.018, 0.022, 0.018], 0.018);
    S.muscle('head', h(e * 0.092, 0.0, 0.01), h(e * 0.090, -0.042, 0.02), h(e * 0.060, -0.084, 0.052), 0.038, 0.02, { ends: 0.45 });   // the muscle of the bite
    S.cord('head', [h(e * 0.094, -0.042, 0.108), h(e * 0.110, -0.038, 0.07), h(e * 0.120, -0.03, 0.025)], [0.007, 0.011, 0.007], 0.022, { sub: true });
    // temple
    S.muscle('head', h(e * 0.07, 0.05, 0.05), h(e * 0.072, 0.06, -0.02), h(e * 0.05, 0.02, -0.08), 0.038, 0.012);
    // lips drawn back and up, gathered under the nose
    S.cord('head', [h(e * 0.010, -0.030, 0.222), h(e * 0.044, -0.020, 0.182), h(e * 0.047, -0.034, 0.128), h(e * 0.058, -0.058, 0.078)], [0.009, 0.012, 0.010, 0.008], 0.004);
    // the gum line under the lip, and the cheek at the corner of the mouth
    S.cord('head', [h(e * 0.006, -0.048, 0.204), h(e * 0.028, -0.047, 0.180), h(e * 0.033, -0.056, 0.122), h(e * 0.048, -0.066, 0.082)], [0.009, 0.010, 0.010, 0.009], 0.003);
    S.cord('head', [h(e * 0.064, -0.052, 0.078), h(e * 0.066, -0.075, 0.048), h(e * 0.05, -0.092, 0.03)], [0.011, 0.012, 0.010], 0.010);
    // the snarl: folds across the muzzle, drawn up toward the eye
    // top of the muzzle there: u; the folds rise from the bridge toward the eye (the furrows are in the pictures)
    for (const [f, u, w, r] of [[0.132, 0.072, 0.052, 0.0100], [0.165, 0.061, 0.049, 0.0090], [0.194, 0.047, 0.042, 0.0074]])
      S.cord('head', [h(e * 0.006, u - 0.011, f + 0.013), h(e * w * 0.66, u - 0.013, f - 0.004), h(e * w * 1.12, u - 0.044, f - 0.028)], [r * 0.7, r * 1.08, r * 0.6], 0.004);
    S.cord('head', [h(e * 0.028, 0.030, 0.112), h(e * 0.056, -0.002, 0.14), h(e * 0.056, -0.02, 0.19)], [0.006, 0.007, 0.004], 0.006, { sub: true });
    // nostril wings
    S.cord('head', [h(e * 0.012, 0.022, 0.228), h(e * 0.033, 0.012, 0.224), h(e * 0.031, -0.008, 0.214)], [0.007, 0.0085, 0.007], 0.008);
    // eye socket, lids, nostril, mouth roof
    S.blob('head', h(e * 0.052, 0.025, 0.109), [0.0185, 0.0125, 0.022], [e * 0.35, 1, 0], 0.007, { sub: true });
    S.cord('head', [h(e * 0.030, 0.020, 0.116), h(e * 0.048, 0.033, 0.114), h(e * 0.072, 0.032, 0.092)], [0.007, 0.0095, 0.007], 0.006);
    S.cord('head', [h(e * 0.032, 0.015, 0.114), h(e * 0.050, 0.010, 0.109), h(e * 0.071, 0.025, 0.090)], [0.0055, 0.007, 0.005], 0.005);
    S.cone('head', h(e * 0.018, 0.009, 0.255), 0.0068, h(e * 0.024, 0.0, 0.238), 0.0055, 0.003, { sub: true });
    // ears: short, upright, thick at the rim, open to the front
    const a = J['ear' + s], t = J['earTip' + s], m = mix(a, t, 0.52), face = F(e * 0.35, 0.05, 1);
    S.cone('ear' + s, a, 0.054, m, 0.039, 0.012, { q: face, sq: 0.46 });
    S.cone('ear' + s, m, 0.039, t, 0.005, 0.006, { q: face, sq: 0.46 });
    for (const side of [-1, 1]) S.cord('ear' + s, [add(a, F(side * 0.036, 0.004, 0.006)), add(m, F(side * 0.028, 0, 0.008)), add(t, F(0, -0.004, 0.0))], [0.009, 0.0075, 0.0035], 0.004);
    S.muscle('ear' + s, add(mix(a, t, 0.12), F(e * 0.006, 0, 0.026)), add(mix(a, t, 0.45), F(e * 0.008, 0, 0.024)), add(mix(a, t, 0.82), F(0, 0, 0.010)), 0.019, 0.006, { sub: true, ends: 0.2 });
  }
  S.cord('head', [h(0, -0.070, 0.055), h(0, -0.064, 0.13), h(0, -0.054, 0.20)], [0.024, 0.022, 0.015], 0.006, { sub: true }); // the roof of the mouth
  S.scale(J.head, HS);
}

/* The lower jaw is a sculpture of its own, so that it can open. */
const HS = 1.24; // the whole head, jaw, teeth and eyes about the head joint
function jawPart(S) {
  const j = (r, u, f) => add(J.jaw, F(r, u, f));
  S.group('jaw', 0);
  S.cone('jaw', j(0, -0.030, -0.01), 0.058, j(0, -0.054, 0.085), 0.041, 0.012, { q: [0, 1, 0], sq: 0.72 });
  S.cone('jaw', j(0, -0.054, 0.085), 0.041, j(0, -0.045, 0.160), 0.028, 0.008, { q: [0, 1, 0], sq: 0.82 });
  S.blob('jaw', j(0, -0.060, 0.148), [0.032, 0.026, 0.032], [0, 1, 0], 0.01); // chin
  for (const e of [-1, 1]) {
    S.cord('jaw', [j(e * 0.062, 0.0, -0.022), j(e * 0.052, -0.038, 0.035), j(e * 0.024, -0.046, 0.145)], [0.020, 0.023, 0.013], 0.006);
    S.cord('jaw', [j(e * 0.044, -0.022, 0.035), j(e * 0.030, -0.026, 0.10), j(e * 0.022, -0.028, 0.160), j(e * 0.004, -0.026, 0.176)], [0.0085, 0.0085, 0.0075, 0.007], 0.004); // lip
  }
  S.cord('jaw', [j(0, -0.004, 0.0), j(0, -0.014, 0.08), j(0, -0.018, 0.165)], [0.028, 0.022, 0.014], 0.006, { sub: true }); // the floor of the mouth
  S.scale(J.head, HS);
}

/* Claws and teeth are meshes of their own (hard and sharp), grown from the flesh sculpted above. Each is a
 * horn: a curve root -> mid -> point, `r` thick at the root, `flat` sideways; bone and material. */
function horns() {
  const out = [];
  const horn = (bone, root, mid, tip, r, mat, o) => out.push(Object.assign({ bone: B[bone], root, mid, tip, r, mat, flat: 0.7, draws: false }, o || {}));
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', W = J['wrist' + s], Ba = J['ball' + s];
    /* a claw from the digit's last joint: out along it, then hooking down to the stones */
    const claw = (bone, o, d, long, r, floor, o2) => {
      const p2 = P(o, e, ...d.pts[2]), p3 = P(o, e, ...d.pts[3]), dir = norm(sub(p3, p2)), flatDir = norm([dir[0], 0, dir[2]]);
      const root = add(p3, mul(dir, -r * 0.35));
      const mid = add(add(root, mul(flatDir, long * 0.62)), [0, long * 0.07, 0]);
      const tip = add(add(root, mul(flatDir, long * 0.94)), [0, 0, 0]); tip[1] = Math.max(floor, root[1] - long * 0.56);
      horn(bone, add(root, mul(dir, -r * 1.3)), mid, tip, r, 5, o2); // the root lies deep in the digit, so the claw comes out of the flesh
    };
    FINGERS.forEach((d) => claw('finger' + s, W, d, 0.092, d.r * 0.68, W[1] - 0.19, { draws: true }));
    claw('hand' + s, W, THUMB, 0.084, THUMB.r * 0.66, W[1] - 0.19, { draws: true });
    TOES.forEach((d) => claw('toe' + s, Ba, d, 0.108, d.r * 0.68, 0.002));
    claw('foot' + s, Ba, DEW, 0.095, DEW.r * 0.72, 0.02);
    // upper teeth: a row along the gum with the long fang near the front
    const up = (f, x, y, l0, r0) => { const long = l0 * 1.28, r = r0 * 1.12; horn('head', h(e * x, y + 0.006, f), h(e * (x + 0.002), y - long * 0.55, f + long * 0.06), h(e * (x - 0.001), y - long, f - long * 0.12), r, 4, { flat: 0.75 }); };
    up(0.088, 0.047, -0.064, 0.013, 0.0050); up(0.105, 0.043, -0.061, 0.015, 0.0058); up(0.123, 0.038, -0.058, 0.019, 0.0064); up(0.140, 0.034, -0.056, 0.016, 0.0055);
    up(0.156, 0.032, -0.053, 0.012, 0.0045); up(0.176, 0.030, -0.049, 0.046, 0.0100); up(0.195, 0.022, -0.050, 0.014, 0.0045); up(0.207, 0.012, -0.052, 0.013, 0.0042); up(0.213, 0.004, -0.053, 0.012, 0.004);
    const dn = (f, x, y, l0, r0) => { const long = l0 * 1.28, r = r0 * 1.12, j = (a, b, c) => add(J.jaw, F(e * a, b, c)); horn('jaw', j(x, y - 0.006, f), j(x + 0.002, y + long * 0.55, f + long * 0.05), j(x, y + long, f - long * 0.14), r, 4, { flat: 0.75 }); };
    dn(0.064, 0.038, -0.024, 0.010, 0.0045); dn(0.082, 0.033, -0.024, 0.012, 0.0050); dn(0.100, 0.029, -0.026, 0.013, 0.0052); dn(0.118, 0.026, -0.026, 0.011, 0.0046);
    dn(0.146, 0.026, -0.027, 0.038, 0.0088); dn(0.163, 0.015, -0.027, 0.012, 0.0040); dn(0.171, 0.006, -0.027, 0.011, 0.0038);
  }
  // the head's are drawn larger with it
  const grow = (p) => add(J.head, mul(sub(p, J.head), HS));
  for (const c of out) if (c.bone === B.head || c.bone === B.jaw) { c.root = grow(c.root); c.mid = grow(c.mid); c.tip = grow(c.tip); c.r *= HS; }
  return out;
}

function sculptBody() { const S = Sculpt(); trunk(S); for (const e of [-1, 1]) { arm(S, e); hand(S, e); leg(S, e); foot(S, e); } head(S); return S.groups; }
function sculptJaw() { const S = Sculpt(); jawPart(S); return S.groups; }

// ---- Sampling ---------------------------------------------------------------------------------------
const smin = (a, b, k) => { let t = k - Math.abs(a - b); t = t > 0 ? t / k : 0; return (a < b ? a : b) - t * t * k * 0.25; };
const FAR = 0.2;
/* The field of the groups at (x, y, z), looking only at the primitives of `list` = [[group, prims], ...]. */
function evalList(list, x, y, z) {
  let d = FAR;
  for (let i = 0; i < list.length; i++) {
    const g = list[i], prims = g.prims;
    let v = FAR;
    for (let j = 0; j < prims.length; j++) { const p = prims[j]; if (p.sub) continue; const q = p.d(x, y, z); v = v === FAR && q < FAR ? q : smin(v, q, p.k); }
    for (let j = 0; j < prims.length; j++) { const p = prims[j]; if (!p.sub) continue; const q = -p.d(x, y, z); if (q > v - p.k) v = -smin(-v, -q, p.k); }
    if (v >= FAR) continue;
    d = d >= FAR ? v : g.join > 0 ? smin(d, v, g.join) : Math.min(d, v);
  }
  return d;
}
/* A field with its primitives sorted into cells, so that a sample costs only what lies near it. */
function field(groups, cell, margin) {
  const cache = new Map();
  const near = (x, y, z) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell), k = Math.floor(z / cell), key = (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
    let list = cache.get(key);
    if (list === undefined) {
      const lo = [i * cell - margin, j * cell - margin, k * cell - margin], hi = [(i + 1) * cell + margin, (j + 1) * cell + margin, (k + 1) * cell + margin];
      list = [];
      for (const g of groups) {
        const prims = g.prims.filter((p) => p.lo[0] <= hi[0] && p.hi[0] >= lo[0] && p.lo[1] <= hi[1] && p.hi[1] >= lo[1] && p.lo[2] <= hi[2] && p.hi[2] >= lo[2]);
        if (prims.length) list.push({ join: g.join, prims });
      }
      cache.set(key, list);
    }
    return list;
  };
  const d = (x, y, z) => evalList(near(x, y, z), x, y, z);
  d.near = near;
  return d;
}

module.exports = { HS, J, BONES, B, F, add, sub, mul, dot, len, norm, cross, mix, clamp, smooth, spine, frontT, backT, sculptBody, sculptJaw, horns, field, evalList, smin, FINGERS, THUMB, TOES, DEW, P, h };
