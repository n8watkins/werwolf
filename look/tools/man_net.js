/* What the man's bake needs to know about nets of triangles: thinning (open edges stay in place), asking what a ray
 * meets, and which bones carry a point. Plain Node, no dependencies. */
'use strict';
const { clamp, smooth, dot, sub, add, norm, len } = require('./man_shape.js');
const { J, B, UPPER, FORE } = require('./man_body.js');

/* Thins { P, F } to `target` triangles: always the edge whose loss is seen least. dear(x, y, z): how much a place matters. */
function thin(m, target, dear) {
  const n = m.P.length / 3, P = Float64Array.from(m.P), F = Int32Array.from(m.F), nt = F.length / 3, Q = new Float64Array(n * 10), W = new Float64Array(n), ver = new Int32Array(n), gone = new Uint8Array(n), dead = new Uint8Array(nt), rimmed = new Uint8Array(n), of = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) W[i] = dear ? dear(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) : 1;
  const plane = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += a * a * w; Q[q + 1] += a * b * w; Q[q + 2] += a * c * w; Q[q + 3] += a * d * w; Q[q + 4] += b * b * w; Q[q + 5] += b * c * w; Q[q + 6] += b * d * w; Q[q + 7] += c * c * w; Q[q + 8] += c * d * w; Q[q + 9] += d * d * w; };
  const N = [0, 0, 0], cr = (a, b, c) => { const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az; N[0] = uy * vz - uz * vy; N[1] = uz * vx - ux * vz; N[2] = ux * vy - uy * vx; return Math.sqrt(N[0] * N[0] + N[1] * N[1] + N[2] * N[2]); };
  const E = new Map();
  for (let t = 0; t < nt; t++) {
    const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2], l = cr(a, b, c); of[a].push(t); of[b].push(t); of[c].push(t); if (l < 1e-14) continue; const x = N[0] / l, y = N[1] / l, z = N[2] / l, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    for (const v of [a, b, c]) plane(v, x, y, z, d, l);
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * 4e6 + v : v * 4e6 + u, e = E.get(k); if (e) e.n++; else E.set(k, { u, v, n: 1, x, y, z }); }
  }
  for (const e of E.values()) if (e.n === 1) { // an open edge is held by a wall that stands on it
    const a = e.u * 3, b = e.v * 3; let dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]; const l2 = dx * dx + dy * dy + dz * dz; let x = dy * e.z - dz * e.y, y = dz * e.x - dx * e.z, z = dx * e.y - dy * e.x; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const d = -(x * P[a] + y * P[a + 1] + z * P[a + 2]); plane(e.u, x, y, z, d, l2 * 20); plane(e.v, x, y, z, d, l2 * 20); rimmed[e.u] = rimmed[e.v] = 1;
  }
  // a heap of [cost, a, b, how old both were]
  let cap = E.size * 2 + 1024, H = new Float64Array(cap), Ha = new Int32Array(cap), Hb = new Int32Array(cap), Hv = new Int32Array(cap), hn = 0; const best = [0, 0, 0];
  const cost = (a, b) => {
    const i = a * 10, j = b * 10, q = (k) => Q[i + k] + Q[j + k], q0 = q(0), q1 = q(1), q2 = q(2), q3 = q(3), q4 = q(4), q5 = q(5), q6 = q(6), q7 = q(7), q8 = q(8), q9 = q(9); let bc = Infinity;
    for (let s = 0; s < 3; s++) { const u = s === 0 ? 0.5 : s === 1 ? 0 : 1, x = P[a * 3] + (P[b * 3] - P[a * 3]) * u, y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * u, z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * u, c = q0 * x * x + 2 * q1 * x * y + 2 * q2 * x * z + 2 * q3 * x + q4 * y * y + 2 * q5 * y * z + 2 * q6 * y + q7 * z * z + 2 * q8 * z + q9; if (c < bc) { bc = c; best[0] = x; best[1] = y; best[2] = z; } }
    const l = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2; return (Math.max(bc, 0) + l * l * 0.02) * Math.max(W[a], W[b]);
  };
  const push = (a, b) => {
    const c = cost(a, b); if (hn === cap) { cap *= 2; const g = (A, T) => { const o = new T(cap); o.set(A); return o; }; H = g(H, Float64Array); Ha = g(Ha, Int32Array); Hb = g(Hb, Int32Array); Hv = g(Hv, Int32Array); }
    let i = hn++; const v = ver[a] + ver[b]; while (i) { const p = (i - 1) >> 1; if (H[p] <= c) break; H[i] = H[p]; Ha[i] = Ha[p]; Hb[i] = Hb[p]; Hv[i] = Hv[p]; i = p; } H[i] = c; Ha[i] = a; Hb[i] = b; Hv[i] = v;
  };
  for (const e of E.values()) push(e.u, e.v);
  const pop = () => { const a = Ha[0], b = Hb[0], v = Hv[0]; hn--; if (hn) { const c = H[hn], ca = Ha[hn], cb = Hb[hn], cv = Hv[hn]; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= hn) break; if (k + 1 < hn && H[k + 1] < H[k]) k++; if (H[k] >= c) break; H[i] = H[k]; Ha[i] = Ha[k]; Hb[i] = Hb[k]; Hv[i] = Hv[k]; i = k; } H[i] = c; Ha[i] = ca; Hb[i] = cb; Hv[i] = cv; } return [a, b, v]; };
  const mark = new Int32Array(n), near = []; let stamp = 0, live = nt;
  while (live > target && hn) {
    const [a, b, v] = pop(); if (gone[a] || gone[b] || ver[a] + ver[b] !== v) continue;
    stamp++; let faces = 0, shared = 0; for (const t of of[a]) for (let k = 0; k < 3; k++) mark[F[t * 3 + k]] = stamp; for (const t of of[a]) if (F[t * 3] === b || F[t * 3 + 1] === b || F[t * 3 + 2] === b) faces++;
    const seen = new Set(); for (const t of of[b]) for (let k = 0; k < 3; k++) { const u = F[t * 3 + k]; if (u !== a && u !== b && mark[u] === stamp && !seen.has(u)) { seen.add(u); shared++; } }
    if (shared !== faces || !faces || (faces === 2 && rimmed[a] && rimmed[b])) continue;
    cost(a, b); if (rimmed[a] !== rimmed[b]) { const r = rimmed[a] ? a : b; best[0] = P[r * 3]; best[1] = P[r * 3 + 1]; best[2] = P[r * 3 + 2]; } const x = best[0], y = best[1], z = best[2]; let bad = false;
    for (const w of [a, b]) { const ox = P[w * 3], oy = P[w * 3 + 1], oz = P[w * 3 + 2]; for (const t of of[w]) { const f0 = F[t * 3], f1 = F[t * 3 + 1], f2 = F[t * 3 + 2], o = w === a ? b : a; if (f0 === o || f1 === o || f2 === o) continue; const l0 = cr(f0, f1, f2), nx = N[0], ny = N[1], nz = N[2]; P[w * 3] = x; P[w * 3 + 1] = y; P[w * 3 + 2] = z; const l1 = cr(f0, f1, f2); P[w * 3] = ox; P[w * 3 + 1] = oy; P[w * 3 + 2] = oz; if (nx * N[0] + ny * N[1] + nz * N[2] <= 0.3 * l0 * l1) { bad = true; break; } } if (bad) break; }
    if (bad) continue;
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; gone[b] = 1; ver[a]++; W[a] = Math.max(W[a], W[b]); if (rimmed[b]) rimmed[a] = 1;
    for (const t of of[b]) { const k = t * 3; if (F[k] === a || F[k + 1] === a || F[k + 2] === a) { dead[t] = 1; live--; for (let c = 0; c < 3; c++) { const u = F[k + c]; if (u !== b) of[u].splice(of[u].indexOf(t), 1); } } else { for (let c = 0; c < 3; c++) if (F[k + c] === b) F[k + c] = a; of[a].push(t); } }
    of[b] = []; near.length = 0; stamp++; for (const t of of[a]) for (let k = 0; k < 3; k++) { const u = F[t * 3 + k]; if (u !== a && mark[u] !== stamp) { mark[u] = stamp; near.push(u); } } for (const u of near) push(a, u);
  }
  const map = new Int32Array(n).fill(-1), Pn = [], Fn = []; for (let t = 0; t < nt; t++) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = F[t * 3 + k]; if (map[v] < 0) { map[v] = Pn.length / 3; Pn.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } Fn.push(map[v]); }
  return { P: Float64Array.from(Pn), F: Int32Array.from(Fn) };
}

/* Asks a mesh for the nearest triangle a ray meets. cast(...) gives how far (or Infinity) and sets hit.t (triangle), hit.u, hit.v. */
function tree(P, F) {
  const nt = F.length / 3, id = new Int32Array(nt), mid = new Float32Array(nt * 3), lo = [], hi = [], kid = [], from = [], many = [];
  for (let t = 0; t < nt; t++) { id[t] = t; for (let c = 0; c < 3; c++) mid[t * 3 + c] = (P[F[t * 3] * 3 + c] + P[F[t * 3 + 1] * 3 + c] + P[F[t * 3 + 2] * 3 + c]) / 3; }
  const build = (a, b) => {
    const me = kid.length; kid.push(0); from.push(a); many.push(b - a); const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (let i = a; i < b; i++) { const t = id[i]; for (let c = 0; c < 3; c++) { for (let k = 0; k < 3; k++) { const v = P[F[t * 3 + k] * 3 + c]; if (v < l[c]) l[c] = v; if (v > h[c]) h[c] = v; } const m = mid[t * 3 + c]; if (m < cl[c]) cl[c] = m; if (m > ch[c]) ch[c] = m; } }
    lo.push(...l); hi.push(...h); if (b - a <= 4) return me;
    const s = [ch[0] - cl[0], ch[1] - cl[1], ch[2] - cl[2]], ax = s[0] > s[1] ? (s[0] > s[2] ? 0 : 2) : s[1] > s[2] ? 1 : 2, cutAt = (cl[ax] + ch[ax]) / 2; let i = a, j = b - 1;
    while (i <= j) { if (mid[id[i] * 3 + ax] < cutAt) i++; else { const q = id[i]; id[i] = id[j]; id[j] = q; j--; } } if (i === a || i === b) i = (a + b) >> 1;
    many[me] = 0; build(a, i); kid[me] = build(i, b); return me;
  };
  build(0, nt);
  const L = Float32Array.from(lo, (v) => v - 1e-6), H = Float32Array.from(hi, (v) => v + 1e-6), K = Int32Array.from(kid), A = Int32Array.from(from), M = Int32Array.from(many), stack = new Int32Array(96), hit = { t: -1, u: 0, v: 0 };
  function cast(ox, oy, oz, dx, dy, dz, far, any, front) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0, best = far; hit.t = -1; stack[sp++] = 0;
    while (sp) {
      const n = stack[--sp], k = n * 3; let a = (L[k] - ox) * ix, b = (H[k] - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a; a = (L[k + 1] - oy) * iy; b = (H[k + 1] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b; a = (L[k + 2] - oz) * iz; b = (H[k + 2] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t0 > t1 || t1 < 0 || t0 > best) continue;
      if (!M[n]) { stack[sp++] = K[n]; stack[sp++] = n + 1; continue; }
      for (let i = A[n]; i < A[n] + M[n]; i++) {
        const t = id[i] * 3, p = F[t] * 3, q = F[t + 1] * 3, r = F[t + 2] * 3, ax = P[p], ay = P[p + 1], az = P[p + 2], ux = P[q] - ax, uy = P[q + 1] - ay, uz = P[q + 2] - az, vx = P[r] - ax, vy = P[r + 1] - ay, vz = P[r + 2] - az;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (front ? det * front < 1e-16 : det > -1e-16 && det < 1e-16) continue; const iv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * iv; if (u < 0 || u > 1) continue;
        const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * iv; if (v < 0 || u + v > 1) continue; const s = (vx * qx + vy * qy + vz * qz) * iv; if (s > 1e-7 && s < best) { best = s; hit.t = id[i]; hit.u = u; hit.v = v; if (any) return s; }
      }
    }
    return hit.t < 0 ? Infinity : best;
  }
  return { cast, hit };
}

// ---- Bones ------------------------------------------------------------------------------------------
const ARMS = {}; for (const [s, e] of [['L', -1], ['R', 1]]) { const g = (a, b) => norm(sub(J[b + s], J[a + s])), u = g('shoulder', 'elbow'), f = g('elbow', 'wrist'), h = g('wrist', 'knuckle'), k = g('knuckle', 'middle'), t = g('middle', 'tip'); ARMS[s] = { e, elbow: J['elbow' + s], wrist: J['wrist' + s], knuckle: J['knuckle' + s], middle: J['middle' + s], ue: norm(add(u, f)), ew: norm(add(f, h)), wk: norm(add(h, k)), km: norm(add(k, t)) }; }
/* How much each bone has of a place on him, as he is modelled: a list by bone. kind: 'skin', 'hand', or cloth. */
function weights(x, y, z, kind, thumb) {
  const w = new Float64Array(B.toeR + 8), a = Math.abs(x), s = x > 0 ? 'R' : 'L', A = ARMS[s], put = (n, v) => { w[B[n]] += v; }, p = [x, y, z];
  if (kind === 'head') { const h = smooth(-0.028, 0.030, y - (1.572 + 0.35 * z)); if (h > 0) put('head', h); const n = smooth(1.475, 1.535, y - 0.25 * z) * (1 - h); put('neck', n); put('chest', 1 - h - n); return w; }
  // arm or trunk
  const low = smooth(1.36, 1.29, y), wide = 0.050 - 0.034 * low, f = a - (0.176 + 0.012 * low + 0.30 * Math.max(0, 1.345 - y)), arm = kind === 'hand' ? 1 : kind === 'rest' ? 0 : y > 0.6 ? smooth(-wide, wide, f) : 0; let rest = 1 - arm;
  if (arm > 0) {
    const d = (c, n) => dot(sub(p, c), n), fore = smooth(-0.036, 0.036, d(A.elbow, A.ue)), hand = smooth(-0.022, 0.022, d(A.wrist, A.ew)), fin = thumb ? 0 : smooth(-0.011, 0.011, d(A.knuckle, A.wk)), end = thumb ? 0 : smooth(-0.008, 0.008, d(A.middle, A.km));
    put('upper' + s, arm * (1 - fore)); put('fore' + s, arm * fore * (1 - hand)); put('hand' + s, arm * fore * hand * (1 - fin)); put('finger' + s, arm * fore * hand * fin * (1 - end)); put('ends' + s, arm * fore * hand * fin * end);
  }
  if (rest <= 0) return w;
  const leg = kind === 'rest' ? 0 : smooth(-0.065, 0.065, a * 0.63 - (y - 0.845) * 0.77 - 0.018);
  if (leg > 0) { const seam = 0.002 + 0.020 * smooth(0.74, 0.87, y), side = kind === 'turnupR' ? 1 : kind === 'turnupL' ? 0 : smooth(-seam, seam, x), shin = smooth(0.560, 0.468, y), foot = smooth(0.150, 0.095, y), toe = foot * smooth(-0.095, -0.135, z); for (const [q, v] of [['R', side], ['L', 1 - side]]) { const l = rest * leg * v; put('thigh' + q, l * (1 - shin)); put('shin' + q, l * shin * (1 - foot)); put('foot' + q, l * foot * (1 - toe)); put('toe' + q, l * toe); } }
  rest *= 1 - leg; const sp = smooth(1.03, 1.13, y), ch = smooth(1.13, 1.27, y), clav = 0.75 * smooth(0.055, 0.150, a) * smooth(1.35, 1.45, y), neck = kind === 'collar' ? 0.25 * smooth(1.50, 1.55, y) * (1 - clav) : 0;
  put('pelvis', rest * (1 - sp)); put('spine', rest * sp * (1 - ch)); put('chest', rest * ch * (1 - clav - neck)); put('neck', rest * ch * neck); put('clav' + s, rest * ch * clav); return w;
}
void clamp; void len; void UPPER; void FORE;

module.exports = { thin, tree, weights };
