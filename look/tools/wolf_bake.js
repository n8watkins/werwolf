/* Makes the wolf's body and writes look/js/wolf_mesh.js. Run again after any change here:
 *   node look/tools/wolf_bake.js
 * The body is a distance field of bones and muscles, turned into triangles (surface nets), thinned twice
 * (quadric error) into a near mesh and a coarse one for fur shells and shadows, then given skin weights,
 * baked occlusion and the lie, length and tufting of the fur. Model space: x right, y up, forward is -z. */
'use strict';
const fs = require('fs'), path = require('path');

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* right, up, forward -> model space */
const F = (r, u, f) => [r, u, -f];

// ---- The bind pose: half way between the two postures, arms held away from the body --------------
const J = {
  pelvis: F(0, 0.90, -0.27), waist: F(0, 1.09, -0.11), chest: F(0, 1.25, 0.03), neck: F(0, 1.45, 0.19), head: F(0, 1.53, 0.40),
  headTip: F(0, 1.51, 0.65), jaw: F(0, 1.475, 0.42), jawTip: F(0, 1.435, 0.64),
  tail0: F(0, 0.90, -0.39), tail1: F(0, 0.80, -0.55), tail2: F(0, 0.65, -0.66), tail3: F(0, 0.50, -0.72),
};
for (const [s, e] of [['L', -1], ['R', 1]]) {
  Object.assign(J, {
    ['ear' + s]: F(e * 0.068, 1.605, 0.375), ['earTip' + s]: F(e * 0.125, 1.775, 0.335),
    ['shoulder' + s]: F(e * 0.285, 1.355, 0.10), ['elbow' + s]: F(e * 0.455, 0.90, 0.05), ['wrist' + s]: F(e * 0.535, 0.40, 0.18),
    ['knuckle' + s]: F(e * 0.56, 0.27, 0.265), ['tip' + s]: F(e * 0.572, 0.13, 0.318),
    ['hip' + s]: F(e * 0.16, 0.89, -0.27), ['knee' + s]: F(e * 0.23, 0.55, 0.01), ['hock' + s]: F(e * 0.25, 0.27, -0.27),
    ['ball' + s]: F(e * 0.26, 0.065, -0.09), ['toe' + s]: F(e * 0.26, 0.035, 0.07),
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

// ---- Flesh: round cones and ellipsoids, each owned by a bone, melted together --------------------
const BODY = [], JAW = [];
/* a to b with radii ra, rb; k melt radius; sq squashes across direction q (sq < 1 is thinner that way) */
function cone(list, bone, a, ra, b, rb, k, q, sq) {
  const ab = sub(b, a), L2 = dot(ab, ab) || 1e-9, r = Math.max(ra, rb);
  const lo = [0, 1, 2].map((i) => Math.min(a[i], b[i]) - r - k), hi = [0, 1, 2].map((i) => Math.max(a[i], b[i]) + r + k);
  const qn = q ? norm(q) : null;
  list.push({ bone: B[bone], k, lo, hi, d(p) {
    let v = sub(p, a); const t = clamp(dot(v, ab) / L2, 0, 1); v = sub(v, mul(ab, t));
    if (qn) { const c = dot(v, qn); v = add(v, mul(qn, c / sq - c)); return (len(v) - (ra + (rb - ra) * t)) * Math.min(1, sq * 1.2); }
    return len(v) - (ra + (rb - ra) * t);
  } });
}
/* centre c, radii [across, along, deep], with `along` turned to `axis` */
function blob(list, bone, c, r, axis, k) {
  const y = norm(axis || [0, 1, 0]); let x = cross(y, [0, 0, 1]); if (len(x) < 0.2) x = cross(y, [0, 1, 0]); x = norm(x); if (x[0] < 0) x = mul(x, -1); const z = norm(cross(x, y));
  const R = Math.max(...r);
  list.push({ bone: B[bone], k, lo: [0, 1, 2].map((i) => c[i] - R - k), hi: [0, 1, 2].map((i) => c[i] + R + k), d(p) {
    const v = sub(p, c), a = dot(v, x), b = dot(v, y), d = dot(v, z);
    const k0 = Math.hypot(a / r[0], b / r[1], d / r[2]), k1 = Math.hypot(a / (r[0] * r[0]), b / (r[1] * r[1]), d / (r[2] * r[2]));
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  } });
}
const spine = norm(sub(J.neck, J.pelvis)), frontT = norm(cross([1, 0, 0], spine)); // frontT: out of the chest
if (dot(frontT, F(0, -1, 1)) < 0) frontT.forEach((v, i) => (frontT[i] = -v));
const back = mul(frontT, -1);
const on = (j, side, along, out) => add(add(J[j], [side, 0, 0]), add(mul(spine, along), mul(frontT, out)));
// trunk
blob(BODY, 'chest', on('chest', 0, 0.07, -0.005), [0.235, 0.25, 0.18], spine, 0.05);
blob(BODY, 'chest', on('neck', 0, -0.14, -0.115), [0.215, 0.20, 0.17], spine, 0.08);   // the hump of muscle over the shoulders
blob(BODY, 'spine', on('chest', 0, -0.09, 0.0), [0.175, 0.185, 0.14], spine, 0.06);
cone(BODY, 'spine', J.waist, 0.135, J.chest, 0.162, 0.06);
cone(BODY, 'pelvis', J.pelvis, 0.14, J.waist, 0.128, 0.05);
blob(BODY, 'pelvis', on('pelvis', 0, -0.01, -0.02), [0.185, 0.145, 0.14], spine, 0.05);
for (let i = 0; i < 4; i++) for (const e of [-1, 1]) blob(BODY, i < 2 ? 'spine' : 'chest', on('waist', e * 0.043, 0.035 + i * 0.068, 0.108 + i * 0.012), [0.036, 0.03, 0.022], spine, 0.018); // belly
for (let i = 0; i < 9; i++) blob(BODY, i < 2 ? 'pelvis' : i < 5 ? 'spine' : 'chest', mix(on('pelvis', 0, 0, -0.115), on('neck', 0, -0.03, -0.17), i / 8), [0.022, 0.035, 0.02], spine, 0.035); // the ridge of the spine
for (const e of [-1, 1]) {
  const s = e < 0 ? 'L' : 'R', S = J['shoulder' + s], E = J['elbow' + s], W = J['wrist' + s], K = J['knuckle' + s], T = J['tip' + s];
  blob(BODY, 'chest', on('chest', e * 0.10, 0.11, 0.118), [0.155, 0.10, 0.030], add(spine, [e * 0.75, 0, 0]), 0.085);             // chest muscle: a flat slab, not a round one
  blob(BODY, 'chest', on('chest', e * 0.165, -0.01, -0.06), [0.085, 0.17, 0.08], add(spine, [e * 0.25, 0, 0]), 0.035);            // flank
  blob(BODY, 'chest', on('chest', e * 0.11, 0.09, -0.125), [0.095, 0.13, 0.062], add(spine, [e * -0.2, 0, 0]), 0.025);            // shoulder blade
  cone(BODY, 'clav' + s, on('neck', e * 0.03, 0.02, -0.05), 0.085, add(S, [-e * 0.03, 0.045, 0]), 0.062, 0.05);                  // neck to shoulder
  blob(BODY, 'clav' + s, add(S, [e * 0.012, -0.01, 0]), [0.142, 0.175, 0.152], sub(E, S), 0.028);
  // arm: the heaviest thing on him after the hump
  cone(BODY, 'upper' + s, S, 0.122, E, 0.068, 0.03);
  blob(BODY, 'upper' + s, add(mix(S, E, 0.52), F(0, 0, 0.045)), [0.090, 0.160, 0.100], sub(E, S), 0.016);
  blob(BODY, 'upper' + s, add(mix(S, E, 0.40), F(e * 0.018, 0, -0.048)), [0.092, 0.180, 0.098], sub(E, S), 0.016);
  blob(BODY, 'fore' + s, add(E, F(0, 0, -0.022)), [0.052, 0.065, 0.052], sub(W, E), 0.02);
  cone(BODY, 'fore' + s, E, 0.074, W, 0.052, 0.022);
  blob(BODY, 'fore' + s, add(mix(E, W, 0.25), F(e * 0.02, 0, 0.012)), [0.078, 0.17, 0.082], sub(W, E), 0.026);
  blob(BODY, 'fore' + s, add(mix(E, W, 0.33), F(-e * 0.018, 0, -0.012)), [0.064, 0.17, 0.068], sub(W, E), 0.022);
  // hand: a broad palm, four long fingers and a thumb
  cone(BODY, 'hand' + s, W, 0.068, mix(W, K, 0.75), 0.120, 0.025, F(0, 1, 1), 0.64);
  const spread = [-0.100, -0.034, 0.034, 0.100], reach = [0.9, 1.06, 1.1, 0.96];
  for (let i = 0; i < 4; i++) {
    const a = add(K, [spread[i] * 0.85, 0, 0]), tip = add(mix(K, T, reach[i]), [spread[i] * 1.55, 0, 0]), mid = add(mix(a, tip, 0.52), F(0, 0.012, 0.018));
    cone(BODY, 'hand' + s, mix(W, a, 0.3), 0.038, a, 0.050, 0.012);
    cone(BODY, 'finger' + s, a, 0.046, mid, 0.037, 0.006);
    blob(BODY, 'finger' + s, mid, [0.048, 0.042, 0.048], null, 0.005);
    cone(BODY, 'finger' + s, mid, 0.039, tip, 0.025, 0.005);
  }
  const th0 = add(mix(W, K, 0.2), [-e * 0.035, 0, 0]), th1 = add(mix(W, K, 0.95), [-e * 0.085, -0.005, 0]), th2 = add(mix(K, T, 0.65), [-e * 0.11, 0, 0]);
  cone(BODY, 'hand' + s, th0, 0.050, th1, 0.037, 0.015); cone(BODY, 'hand' + s, th1, 0.037, th2, 0.021, 0.008);
  // hind leg: a dog's
  const H = J['hip' + s], N = J['knee' + s], O = J['hock' + s], Ba = J['ball' + s], Tt = J['toe' + s];
  blob(BODY, 'pelvis', add(H, F(-e * 0.01, 0.0, -0.07)), [0.135, 0.155, 0.142], spine, 0.035);                                    // haunch
  cone(BODY, 'thigh' + s, H, 0.162, N, 0.086, 0.035);
  blob(BODY, 'thigh' + s, add(mix(H, N, 0.4), F(e * 0.016, 0.012, 0.022)), [0.136, 0.24, 0.165], sub(N, H), 0.022);
  blob(BODY, 'thigh' + s, add(mix(H, N, 0.45), F(0, -0.01, -0.055)), [0.093, 0.20, 0.097], sub(N, H), 0.018);
  blob(BODY, 'shin' + s, N, [0.066, 0.072, 0.072], sub(O, N), 0.022);
  cone(BODY, 'shin' + s, N, 0.074, O, 0.045, 0.022);
  blob(BODY, 'shin' + s, add(mix(N, O, 0.3), F(0, 0.006, -0.028)), [0.072, 0.14, 0.085], sub(O, N), 0.022);
  cone(BODY, 'shin' + s, add(mix(N, O, 0.45), F(0, 0, -0.03)), 0.02, add(O, F(0, 0.012, -0.022)), 0.016, 0.014);                    // the cord to the hock
  blob(BODY, 'foot' + s, add(O, F(0, 0.004, -0.006)), [0.043, 0.05, 0.048], sub(Ba, O), 0.015);
  cone(BODY, 'foot' + s, O, 0.050, Ba, 0.062, 0.02);
  const toes = [-0.056, -0.019, 0.019, 0.056];
  for (let i = 0; i < 4; i++) {
    const inner = i === 1 || i === 2, a = add(Ba, [toes[i] * 0.8, 0.004, inner ? -0.012 : 0.01]), t = add(Tt, [toes[i] * 1.45, -0.004, inner ? -0.014 : 0.028]), mid = add(mix(a, t, 0.55), [0, 0.022, 0]);
    cone(BODY, 'toe' + s, a, 0.048, mid, 0.040, 0.008); cone(BODY, 'toe' + s, mid, 0.040, t, 0.027, 0.006);
  }
}
// neck and head
cone(BODY, 'neck', mix(J.chest, J.neck, 0.75), 0.155, mix(J.neck, J.head, 0.8), 0.102, 0.05);
cone(BODY, 'neck', on('neck', 0, -0.03, 0.02), 0.085, add(J.jaw, F(0, 0.01, -0.03)), 0.055, 0.04);
const H = J.head, h = (r, u, f) => add(H, F(r, u, f));
blob(BODY, 'head', h(0, 0.015, -0.005), [0.108, 0.098, 0.122], [0, 1, 0], 0.035);
cone(BODY, 'head', h(0, -0.006, 0.06), 0.082, h(0, -0.018, 0.220), 0.052, 0.022);                      // muzzle: deep and broad
cone(BODY, 'head', h(0, 0.028, 0.09), 0.042, h(0, 0.010, 0.232), 0.031, 0.018);                        // bridge of the nose
blob(BODY, 'head', h(0, 0.008, 0.248), [0.046, 0.033, 0.033], [0, 1, 0], 0.008);                       // nose
for (const [f, u, w] of [[0.128, 0.060, 0.030], [0.158, 0.052, 0.027], [0.188, 0.044, 0.023]])         // the snarl gathered into folds
  for (const e of [-1, 1]) cone(BODY, 'head', h(0, u + 0.002, f + 0.008), 0.009, h(e * w * 1.5, u - 0.022, f - 0.012), 0.007, 0.005);
for (const e of [-1, 1]) {
  cone(BODY, 'head', h(e * 0.018, 0.047, 0.098), 0.022, h(e * 0.080, 0.062, 0.050), 0.026, 0.012);    // brow: low inside, a shelf over the eye
  blob(BODY, 'head', h(e * 0.050, 0.058, 0.074), [0.028, 0.046, 0.036], [e, 0.3, -0.3], 0.010);
  blob(BODY, 'head', h(e * 0.068, -0.030, 0.02), [0.050, 0.060, 0.072], [0, 1, 0], 0.025);           // cheek and the muscle of the jaw
  cone(BODY, 'head', h(e * 0.042, -0.034, 0.10), 0.030, h(e * 0.026, -0.038, 0.218), 0.024, 0.010);  // upper lip
  const s = e < 0 ? 'L' : 'R', a = J['ear' + s], t = J['earTip' + s];
  cone(BODY, 'ear' + s, a, 0.046, mix(a, t, 0.55), 0.034, 0.016, F(e * 0.3, 0, 1), 0.42);
  cone(BODY, 'ear' + s, mix(a, t, 0.55), 0.034, t, 0.006, 0.008, F(e * 0.3, 0, 1), 0.42);
}
/* cut away: eye sockets, the hollows of the ears, the nostrils and the flat of the upper jaw */
const CUTS = [];
for (const e of [-1, 1]) {
  CUTS.push({ c: h(e * 0.052, 0.020, 0.097), r: 0.019, k: 0.008 }, { c: h(e * 0.021, 0.010, 0.283), r: 0.011, k: 0.003 });
  const s = e < 0 ? 'L' : 'R'; for (const [t, r] of [[0.25, 0.022], [0.45, 0.019], [0.62, 0.012]]) CUTS.push({ c: add(mix(J['ear' + s], J['earTip' + s], t), F(e * 0.006, 0, 0.026)), r, k: 0.006 });
}
// lower jaw, on its own so that it can open
cone(JAW, 'jaw', add(J.jaw, F(0, -0.028, -0.02)), 0.058, add(J.jaw, F(0, -0.046, 0.09)), 0.042, 0.015, [0, 1, 0], 0.68);
cone(JAW, 'jaw', add(J.jaw, F(0, -0.046, 0.09)), 0.042, add(J.jaw, F(0, -0.044, 0.205)), 0.027, 0.012, [0, 1, 0], 0.70);
for (const e of [-1, 1]) cone(JAW, 'jaw', add(J.jaw, F(e * 0.060, -0.010, -0.02)), 0.026, add(J.jaw, F(e * 0.026, -0.038, 0.17)), 0.016, 0.014);
// tail
cone(BODY, 'tail1', J.tail0, 0.052, J.tail1, 0.040, 0.04); cone(BODY, 'tail2', J.tail1, 0.040, J.tail2, 0.032, 0.02); cone(BODY, 'tail3', J.tail2, 0.032, J.tail3, 0.008, 0.015);
cone(BODY, 'pelvis', J.pelvis, 0.075, J.tail0, 0.062, 0.04);

const smin = (a, b, k) => { const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * 0.25; };
function field(list, cuts, p) {
  let d = 1;
  for (const s of list) {
    const lo = s.lo, hi = s.hi, m = Math.max(lo[0] - p[0], p[0] - hi[0], lo[1] - p[1], p[1] - hi[1], lo[2] - p[2], p[2] - hi[2]);
    if (m > 0 && m >= d) continue;
    d = smin(d, s.d(p), s.k);
  }
  if (cuts) for (const c of cuts) { const s = c.r - Math.hypot(p[0] - c.c[0], p[1] - c.c[1], p[2] - c.c[2]); if (s > d - c.k) d = -smin(-d, -s, c.k); }
  return d;
}

// ---- Surface nets -------------------------------------------------------------------------------
function nets(list, cuts, cell) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of list) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], s.lo[i]); hi[i] = Math.max(hi[i], s.hi[i]); }
  for (let i = 0; i < 3; i++) { lo[i] -= cell * 2.3; hi[i] += cell * 2; }
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), at = (x, y, z) => x + n[0] * (y + n[1] * z);
  const val = new Float32Array(n[0] * n[1] * n[2]).fill(NaN), STEP = 6, half = cell * STEP * 0.87;
  const pos = (x, y, z) => [lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell];
  for (let bz = 0; bz < n[2]; bz += STEP) for (let by = 0; by < n[1]; by += STEP) for (let bx = 0; bx < n[0]; bx += STEP) {
    const c = field(list, cuts, pos(bx + STEP / 2, by + STEP / 2, bz + STEP / 2)), far = Math.abs(c) > half * 1.7;
    for (let z = bz; z < Math.min(bz + STEP, n[2]); z++) for (let y = by; y < Math.min(by + STEP, n[1]); y++) for (let x = bx; x < Math.min(bx + STEP, n[0]); x++) val[at(x, y, z)] = far ? Math.sign(c) : field(list, cuts, pos(x, y, z));
  }
  const vid = new Int32Array(n[0] * n[1] * n[2]).fill(-1), verts = [], faces = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let inside = 0; const v = [];
    for (let i = 0; i < 8; i++) { v.push(val[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]); if (v[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    const sum = [0, 0, 0]; let m = 0;
    for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
      if (i & bit) continue; const j = i | bit; if ((v[i] < 0) === (v[j] < 0)) continue;
      const t = v[i] / (v[i] - v[j]); m++;
      for (let k = 0; k < 3; k++) sum[k] += ((i >> k) & 1) + t * (((j >> k) & 1) - ((i >> k) & 1));
    }
    vid[at(x, y, z)] = verts.length; verts.push(pos(x + sum[0] / m, y + sum[1] / m, z + sum[2] / m));
  }
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) for (let a = 0; a < 3; a++) {
    const d = axes[a], v0 = val[at(x, y, z)], v1 = val[at(x + d[0], y + d[1], z + d[2])];
    if ((v0 < 0) === (v1 < 0)) continue;
    const u = axes[(a + 1) % 3], w = axes[(a + 2) % 3];
    const q = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([i, j]) => vid[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)]);
    if (q.some((i) => i < 0)) continue;
    if (v0 >= 0) q.reverse();
    faces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
  }
  return { verts, faces };
}

// ---- Thinning by quadric error ------------------------------------------------------------------
function thinner(mesh, weightOf) {
  const V = mesh.verts.map((v) => v.slice()), Fc = mesh.faces.map((f) => f.slice()), Q = V.map(() => new Float64Array(10)), VF = V.map(() => new Set()), ver = new Int32Array(V.length), W = V.map(weightOf);
  let live = Fc.length;
  const fnorm = (a, b, c) => cross(sub(b, a), sub(c, a));
  Fc.forEach((f, i) => {
    const n0 = fnorm(V[f[0]], V[f[1]], V[f[2]]), area = len(n0), n = mul(n0, 1 / (area || 1)), d = -dot(n, V[f[0]]), p = [n[0], n[1], n[2], d];
    const q = [p[0] * p[0], p[0] * p[1], p[0] * p[2], p[0] * p[3], p[1] * p[1], p[1] * p[2], p[1] * p[3], p[2] * p[2], p[2] * p[3], p[3] * p[3]];
    for (const v of f) { VF[v].add(i); for (let k = 0; k < 10; k++) Q[v][k] += q[k] * area; }
  });
  const cost = (q, p) => { const [x, y, z] = p; return q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9]; };
  const heap = [];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].c <= e.c) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= e.c) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const edge = (a, b) => {
    const q = Q[a].map((v, k) => v + Q[b][k]);
    let best = null, bc = Infinity;
    for (const p of [mix(V[a], V[b], 0.5), V[a], V[b]]) { const c = cost(q, p); if (c < bc) { bc = c; best = p; } }
    const l = len(sub(V[a], V[b]));
    push({ c: (Math.max(bc, 0) + l * l * l * l * 0.02) * Math.max(W[a], W[b]), a, b, va: ver[a], vb: ver[b], p: best });
  };
  const seen = new Set();
  for (const f of Fc) for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3], key = Math.min(a, b) * 1e7 + Math.max(a, b); if (!seen.has(key)) { seen.add(key); edge(a, b); } }
  const gone = new Uint8Array(V.length), dead = new Uint8Array(Fc.length);
  const ring = (v) => { const s = new Set(); for (const i of VF[v]) for (const u of Fc[i]) if (u !== v) s.add(u); return s; };
  return function to(target) {
    while (live > target && heap.length) {
      const e = pop(), { a, b, p } = e;
      if (gone[a] || gone[b] || ver[a] !== e.va || ver[b] !== e.vb) continue;
      const ra = ring(a), rb = ring(b); let shared = 0; for (const u of ra) if (rb.has(u)) shared++;
      if (shared !== 2) continue;
      let flip = false;
      for (const v of [a, b]) for (const i of VF[v]) {
        const f = Fc[i]; if (f.includes(a) && f.includes(b)) continue;
        const old = fnorm(V[f[0]], V[f[1]], V[f[2]]), np = f.map((u) => (u === a || u === b ? p : V[u])), nw = fnorm(np[0], np[1], np[2]);
        if (dot(old, nw) <= 0.2 * len(old) * len(nw)) { flip = true; break; }
      }
      if (flip) continue;
      V[a] = p; for (let k = 0; k < 10; k++) Q[a][k] += Q[b][k]; gone[b] = 1; ver[a]++; W[a] = Math.max(W[a], W[b]);
      for (const i of VF[b]) {
        const f = Fc[i];
        if (f.includes(a)) { dead[i] = 1; live--; for (const u of f) if (u !== b) VF[u].delete(i); }
        else { f[f.indexOf(b)] = a; VF[a].add(i); }
      }
      VF[b].clear();
      for (const u of ring(a)) edge(a, u);
    }
    const map = new Int32Array(V.length).fill(-1), verts = [], faces = [];
    Fc.forEach((f, i) => { if (!dead[i]) faces.push(f.map((v) => { if (map[v] < 0) { map[v] = verts.length; verts.push(V[v]); } return map[v]; })); });
    return { verts, faces };
  };
}

// ---- What each point of skin is -------------------------------------------------------------------
const MAT = { FUR: 0, SKIN: 1, NOSE: 2, MOUTH: 3 };
function normalAt(list, cuts, p) {
  const e = 0.004, g = [0, 1, 2].map((i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return field(list, cuts, a) - field(list, cuts, b); });
  return norm(g);
}
function occlusion(list, cuts, p, n) {
  let o = 0, w = 1, s = 0;
  for (const d of [0.012, 0.028, 0.055, 0.10, 0.17]) { o += w * clamp((d - field(list, cuts, add(p, mul(n, d)))) / d, 0, 1); s += w; w *= 0.72; }
  return clamp(1 - o / s * 1.35, 0, 1);
}
/* Skin weights: how near each bone's own flesh is. */
function weights(list, p, n) {
  const near = new Array(BONES.length).fill(1e9);
  for (const s of list) { const m = Math.max(s.lo[0] - p[0], p[0] - s.hi[0], s.lo[1] - p[1], p[1] - s.hi[1], s.lo[2] - p[2], p[2] - s.hi[2]); if (m > 0.04) continue; near[s.bone] = Math.min(near[s.bone], s.d(p)); }
  const dmin = Math.min(...near), w = near.map((d) => (d > 1e8 ? 0 : Math.exp(-(d - dmin) / 0.011)));
  const t = w.reduce((a, b) => a + b, 0) || 1; return w.map((v) => v / t);
}
function smoothWeights(mesh, W, rounds) {
  const nb = mesh.verts.map(() => new Set());
  for (const f of mesh.faces) for (let k = 0; k < 3; k++) { nb[f[k]].add(f[(k + 1) % 3]); nb[f[(k + 1) % 3]].add(f[k]); }
  for (let r = 0; r < rounds; r++) W = W.map((w, i) => { const o = w.map((v) => v * 1.2); for (const j of nb[i]) for (let k = 0; k < o.length; k++) o[k] += W[j][k] / nb[i].size; return o.map((v) => v / 2.2); });
  return W;
}

/* fur length (m), tuft density, tuft length (m), how far the tuft stands up, lie of the hair, material, breathing */
function coat(p, n, w) {
  const bone = BONES[w.indexOf(Math.max(...w))][0], kind = bone.replace(/[LR]$/, ''), side = /L$/.test(bone) ? 'L' : 'R';
  const u = p[1], f = -p[2], top = dot(n, back), front = -top;
  let fur = 0.024, tuft = 0, tl = 0.05, lift = 0.15, mat = MAT.FUR, breath = 0, flow = mul(spine, -1);
  const along = (a, b) => norm(sub(J[b], J[a]));
  if (kind === 'chest' || kind === 'spine' || kind === 'pelvis' || kind === 'clav') {
    const hump = smooth(0.05, 0.75, top) * smooth(1.0, 1.28, u);
    breath = kind === 'chest' ? 1 : kind === 'spine' ? 0.6 : 0;
    fur = 0.016 + 0.024 * smooth(0, 0.6, top) - 0.004 * smooth(0.3, 0.8, front);
    tuft = Math.max(hump, smooth(0.45, 0.95, top) * 0.45, smooth(0.5, 0.9, -n[1]) * 0.25);
    const ridge = smooth(0.55, 0.95, top);
    tl = 0.050 + 0.095 * hump + 0.05 * ridge; lift = 0.08 + 0.30 * smooth(0.3, 0.9, top) + 0.34 * ridge; tuft = Math.max(tuft, ridge * (kind === 'pelvis' ? 0.3 : 0.85));
    if (front > 0.3 && u > 0.95) { tuft = Math.max(tuft, 0.6 * smooth(0.13, 0.02, Math.abs(p[0])) + 0.25); tl = 0.085; fur = 0.024; } // a ruff down the breastbone
    if (kind === 'clav') { tuft = Math.max(tuft, 0.5 * smooth(0, 0.7, top + n[1])); tl = Math.max(tl, 0.075); }
    if (kind === 'pelvis' && front < 0) tuft = Math.max(tuft, 0.12);
  } else if (kind === 'neck') { fur = 0.034; tuft = 0.55 + 0.45 * smooth(-0.3, 0.6, n[1]); tl = 0.075 + 0.07 * smooth(-0.2, 0.8, n[1]); lift = 0.1 + 0.28 * smooth(0.1, 0.9, n[1]); flow = norm(sub(J.chest, J.head)); }
  else if (kind === 'head' || kind === 'jaw') {
    const rel = sub(p, J.head), hf = -rel[2], hu = rel[1], hr = Math.abs(rel[0]);
    flow = F(0, -0.1, -1); fur = 0.016; lift = 0.1;
    if (hf > 0.075) { fur = 0.0025 + 0.009 * smooth(0.135, 0.075, hf); if (hf > 0.222 && hu > -0.022) { mat = MAT.NOSE; fur = 0; } else if (hu < -0.042 && hf > 0.11) { mat = MAT.SKIN; fur = 0.002; } } // short hair to the nose, bare lips
    if (hr < 0.085 && hu > 0.0 && hu < 0.048 && hf > 0.06 && hf < 0.125) { fur = 0.003; mat = MAT.SKIN; } // round the eyes
    const cheek = smooth(0.045, 0.085, hr) * smooth(0.11, 0.02, hf) * smooth(0.04, -0.03, hu), crown = smooth(0.05, -0.06, hf) * smooth(0.0, 0.07, hu);
    tuft = Math.max(cheek * 0.45, crown * 0.9); tl = 0.030 + 0.050 * crown + 0.008 * cheek; lift = 0.05 + crown * 0.25; // the face stays hard, the hair is behind it
    if (kind === 'jaw') { mat = n[1] > 0.4 ? MAT.MOUTH : MAT.FUR; fur = mat === MAT.MOUTH ? 0 : 0.008; tuft = mat === MAT.MOUTH ? 0 : smooth(0.1, -0.02, hf) * smooth(0.2, -0.4, n[1]); tl = 0.045; }
    else if (hf > 0.04 && n[1] < -0.6 && hu < -0.035) { mat = MAT.MOUTH; fur = 0; tuft = 0; }
  } else if (kind === 'ear') { flow = along('ear' + side, 'earTip' + side); fur = dot(n, F(0, 0, 1)) > 0.45 ? 0.003 : 0.013; if (fur < 0.005) mat = MAT.SKIN; const t = smooth(0.11, 0.165, len(sub(p, J['ear' + side]))); tuft = t * 0.6; tl = 0.035; lift = 0.6; }
  else if (kind === 'upper') { flow = along('shoulder' + side, 'elbow' + side); fur = 0.010; const b = smooth(-0.2, 0.7, n[2]), low = smooth(0.35, 0.85, dot(sub(p, J['shoulder' + side]), flow) / 0.47); tuft = b * (0.15 + 0.75 * low); tl = 0.05 + 0.045 * low; if (u > 1.28) { tuft = Math.max(tuft, 0.4 * smooth(0, 0.8, n[1])); tl = 0.08; } }
  else if (kind === 'fore') { flow = along('elbow' + side, 'wrist' + side); const t = dot(sub(p, J['elbow' + side]), flow) / 0.53, b = smooth(-0.35, 0.6, n[2]); fur = 0.013 - 0.008 * smooth(0.72, 1, t); tuft = b * smooth(0.95, 0.55, t) * 0.9; tl = 0.075 - 0.040 * clamp(t, 0, 1); lift = 0.05; }
  else if (kind === 'hand' || kind === 'finger') { flow = along('wrist' + side, 'tip' + side); mat = MAT.SKIN; fur = kind === 'hand' && dot(n, F(0, 1, 1)) > 0.2 ? 0.009 : 0.003; }
  else if (kind === 'thigh') { flow = along('hip' + side, 'knee' + side); fur = 0.015; const b = smooth(-0.2, 0.7, n[2]); tuft = b * 0.65; tl = 0.065; }
  else if (kind === 'shin') { flow = along('knee' + side, 'hock' + side); const t = dot(sub(p, J['knee' + side]), flow) / 0.4; fur = 0.013 - 0.007 * smooth(0.5, 1, t); tuft = smooth(0.0, 0.7, n[2]) * smooth(0.9, 0.4, t) * 0.55; tl = 0.055; }
  else if (kind === 'foot') { flow = along('hock' + side, 'ball' + side); const t = dot(sub(p, J['hock' + side]), flow) / 0.28; fur = 0.011 * (1 - smooth(0.6, 1, t)) + 0.002; if (t > 0.6 || n[1] < -0.5) mat = MAT.SKIN; tuft = smooth(0.2, 0.8, n[2]) * smooth(0.5, 0, t) * 0.5; tl = 0.05; }
  else if (kind === 'toe') { flow = F(0, 0, 1); fur = 0.002; mat = MAT.SKIN; }
  else if (kind.startsWith('tail')) { flow = along('tail0', 'tail3'); fur = 0.032; tuft = 0.55; tl = 0.055 + (kind === 'tail3' ? 0.03 : 0); lift = 0.3; }
  // the front of each arm is bare: muscle and cord show, the hair hangs from the back edge only
  if (kind === 'upper' || kind === 'fore') {
    const facing = -n[2]; // how far it looks forward
    fur *= 1 - 0.85 * smooth(-0.35, 0.15, facing);
    if (facing > -0.1 && u < 1.30) { mat = MAT.SKIN; fur = Math.min(fur, 0.002); }
  }
  if (mat === MAT.SKIN || mat === MAT.NOSE) tuft = 0;
  flow = norm(add(flow, [0, -0.45, 0]));
  let t = sub(flow, mul(n, dot(flow, n))); t = len(t) < 0.15 ? norm(add(flow, mul(n, 0.2))) : norm(t);
  return { fur, tuft: clamp(tuft, 0, 1), tl, lift: clamp(lift, 0, 1), mat, flow: t, breath };
}

// ---- Build and write ------------------------------------------------------------------------------
const importance = (p) => {
  if (len(sub(p, J.head)) < 0.16 || len(sub(p, J.jawTip)) < 0.2 || len(sub(p, J.headTip)) < 0.09) return 9;
  if (len(sub(p, J.wristL)) < 0.22 || len(sub(p, J.wristR)) < 0.22 || len(sub(p, J.tipL)) < 0.14 || len(sub(p, J.tipR)) < 0.14) return 3.5;
  if (p[1] < 0.14) return 3;
  if (len(sub(p, J.earTipL)) < 0.13 || len(sub(p, J.earTipR)) < 0.13) return 5;
  return 1;
};
function finish(parts) {
  const out = { pos: [], nor: [], bone: [], wt: [], coat: [], extra: [], flow: [], idx: [] };
  for (const { mesh, list, cuts, smoothing } of parts) {
    const base = out.pos.length / 3;
    const W = smoothWeights(mesh, mesh.verts.map((p) => weights(list, p)), smoothing);
    mesh.verts.forEach((p, i) => {
      const n = normalAt(list, cuts, p), c = coat(p, n, W[i]), ao = occlusion(list, cuts, p, n);
      const top = W[i].map((v, b) => [v, b]).sort((a, b) => b[0] - a[0]).slice(0, 3), t = top.reduce((a, b) => a + b[0], 0);
      out.pos.push(...p); out.nor.push(...n); out.bone.push(...top.map((x) => x[1]), c.mat);
      const w = top.map((x) => Math.round((x[0] / t) * 255)); w[0] = 255 - w[1] - w[2]; out.wt.push(...w, Math.round(ao * 255));
      out.coat.push(Math.round((c.fur / 0.064) * 255), Math.round(c.tuft * 255), Math.round((c.tl / 0.16) * 255), Math.round(c.lift * 255));
      out.flow.push(...c.flow.map((v) => Math.round(v * 127)), Math.round(c.breath * 127));
    });
    for (const f of mesh.faces) out.idx.push(f[0] + base, f[1] + base, f[2] + base);
  }
  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  return { verts: out.pos.length / 3, tris: out.idx.length / 3, pos: b64(Int16Array.from(out.pos, (v) => Math.round(v * 10000))), nor: b64(Int8Array.from(out.nor, (v) => Math.round(v * 127))),
    bone: b64(Uint8Array.from(out.bone)), wt: b64(Uint8Array.from(out.wt)), coat: b64(Uint8Array.from(out.coat)), flow: b64(Int8Array.from(out.flow)), idx: b64(Uint16Array.from(out.idx)) };
}

const t0 = Date.now();
const body = nets(BODY, CUTS, 0.0068), jaw = nets(JAW, null, 0.005);
console.log('surface: body', body.faces.length, 'jaw', jaw.faces.length, 'triangles', (Date.now() - t0) / 1000, 's');
const thinB = thinner(body, importance), thinJ = thinner(jaw, () => 1);
const nearB = thinB(34000), nearJ = thinJ(1100), farB = thinB(10500), farJ = thinJ(260);
const near = finish([{ mesh: nearB, list: BODY, cuts: CUTS, smoothing: 4 }, { mesh: nearJ, list: JAW, cuts: null, smoothing: 0 }]);
const coarse = finish([{ mesh: farB, list: BODY, cuts: CUTS, smoothing: 2 }, { mesh: farJ, list: JAW, cuts: null, smoothing: 0 }]);
const data = { joints: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))])), bones: BONES.map((b) => [b[0], b[1], b[2], b[3]]), near, coarse };
const file = path.join(__dirname, '..', 'js', 'wolf_mesh.js');
fs.writeFileSync(file, '/* AUTO-GENERATED by look/tools/wolf_bake.js: do not edit by hand. */\n(window.LOOK = window.LOOK || {}).wolfMesh = ' + JSON.stringify(data) + ';\n');
console.log('near', near.verts, 'vertices', near.tris, 'triangles; coarse', coarse.verts, coarse.tris, ';', (fs.statSync(file).size / 1024).toFixed(0), 'KB;', (Date.now() - t0) / 1000, 's');
