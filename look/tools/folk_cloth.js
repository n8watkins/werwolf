/* Clothes that hang free, for the people of the lane: sheets of points held together by threads, let fall on the body
 * until they lie still. Skirts and gowns (tube), mantles, shawls and capes (mantle), veils (veil), aprons (panel).
 * Used by tools/street_bake.js. Plain Node, no dependencies, the same result every time. */
'use strict';
const { clamp, noise, smooth } = require('./folk_body.js');

// ---- What the cloth falls on ----------------------------------------------------------------------------
/* A distance field sampled on a grid, with its slope: quick to ask. */
class Solid {
  constructor(field, lo, hi, cell) {
    this.lo = lo; this.cell = cell; this.n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1); const [a, b, c] = this.n; this.v = new Float32Array(a * b * c);
    for (let z = 0; z < c; z++) for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) this.v[x + a * (y + b * z)] = field(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
    this.g = [0, 0, 0];
  }
  /* The distance at a point; this.g becomes the way out. */
  at(x, y, z) {
    const { lo, cell, n, v, g } = this, a = n[0], ab = a * n[1]; let fx = (x - lo[0]) / cell, fy = (y - lo[1]) / cell, fz = (z - lo[2]) / cell;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= n[0] - 1 || fy >= n[1] - 1 || fz >= n[2] - 1) { g[0] = 0; g[1] = 1; g[2] = 0; return 9; }
    const i = fx | 0, j = fy | 0, k = fz | 0; fx -= i; fy -= j; fz -= k; const o = i + a * j + ab * k;
    const c000 = v[o], c100 = v[o + 1], c010 = v[o + a], c110 = v[o + a + 1], c001 = v[o + ab], c101 = v[o + ab + 1], c011 = v[o + ab + a], c111 = v[o + ab + a + 1];
    const x00 = c000 + (c100 - c000) * fx, x10 = c010 + (c110 - c010) * fx, x01 = c001 + (c101 - c001) * fx, x11 = c011 + (c111 - c011) * fx, y0 = x00 + (x10 - x00) * fy, y1 = x01 + (x11 - x01) * fy;
    g[2] = y1 - y0; g[1] = (x10 - x00) * (1 - fz) + (x11 - x01) * fz;
    g[0] = ((c100 - c000) * (1 - fy) + (c110 - c010) * fy) * (1 - fz) + ((c101 - c001) * (1 - fy) + (c111 - c011) * fy) * fz;
    const l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l;
    return y0 + (y1 - y0) * fz;
  }
  /* Whatever lies round the upright through (cx, cz) nearer than this cloth is solid from now on: the next layer
   * lies on it. Directions in which there is no cloth stay as they are. */
  wear(sheet, cx, cz) {
    const A = 144, H = 0.02, rows = Math.ceil(2.1 / H), far = new Float32Array(A * rows), { P, nu, nv, loop } = sheet;
    const put = (x, y, z) => { const j = Math.floor(y / H); if (j < 0 || j >= rows) return; const i = Math.floor(((Math.atan2(x - cx, z - cz) / (Math.PI * 2) + 1) % 1) * A) % A, r = Math.hypot(x - cx, z - cz); if (r > far[i + A * j]) far[i + A * j] = r; };
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < (loop ? nu : nu - 1); i++) {
      const a = (i + nu * j) * 3, b = (((i + 1) % nu) + nu * j) * 3, c = (i + nu * (j + 1)) * 3, d = (((i + 1) % nu) + nu * (j + 1)) * 3;
      for (let s = 0; s < 4; s++) for (let t = 0; t < 4; t++) { const u = s / 4, w = t / 4, q = (k) => (P[a + k] * (1 - u) + P[b + k] * u) * (1 - w) + (P[c + k] * (1 - u) + P[d + k] * u) * w; put(q(0), q(1), q(2)); }
    }
    this.layer = this.layer || []; this.layer.push({ far, A, H, rows, cx, cz });
    const [a, b, c] = this.n;
    for (let z = 0; z < c; z++) for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) {
      const X = this.lo[0] + x * this.cell, Y = this.lo[1] + y * this.cell, Z = this.lo[2] + z * this.cell, j = Math.floor(Y / H); if (j < 0 || j >= rows) continue;
      const f = ((Math.atan2(X - cx, Z - cz) / (Math.PI * 2) + 1) % 1) * A, i = Math.floor(f) % A, r = far[i + A * j]; if (!r) continue;
      const d = (Math.hypot(X - cx, Z - cz) - r) * 0.85, o = x + a * (y + b * z); if (d < this.v[o]) this.v[o] = d;
    }
  }
  /* Is this point well behind cloth that goes all the way round? */
  hidden(x, y, z, deep) { for (const { far, A, H, rows, cx, cz } of this.layer || []) { const j = Math.floor(y / H); if (j < 0 || j >= rows) continue; const r = far[Math.floor(((Math.atan2(x - cx, z - cz) / (Math.PI * 2) + 1) % 1) * A) % A + A * j]; if (r && Math.hypot(x - cx, z - cz) < r - deep) return true; } return false; }
}

// ---- The sheet ------------------------------------------------------------------------------------------
/* s: { nu, nv, loop, P: start, across(j), along(i, j): rest lengths, pins: [[index, x, y, z]], stiff (bending, 0..1), off (how
 * far it lies off the body), wind: [x, y, z], seconds, floor }. Changes s.P and returns s. */
function settle(s, solid) {
  const { nu, nv, loop } = s, n = nu * nv, x = Float64Array.from(s.P), p = Float64Array.from(s.P), free = new Uint8Array(n).fill(1), I = [], K = [], R = [], S = [];
  const id = (i, j) => (loop ? (i + nu) % nu : i) + nu * j, ok = (i, j) => (loop || (i >= 0 && i < nu)) && j >= 0 && j < nv, tie = (a, b, r, k) => { I.push(a); K.push(b); R.push(r); S.push(k); };
  // the share of an error that a thread takes back in one of 840 small steps a second: 0.05 is already as stiff as paper
  const across = s.across, along = s.along, stiff = (s.stiff === undefined ? 0.05 : s.stiff) * 0.16, shear = 0.022, give = s.give || 0.012;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (ok(i + 1, j)) tie(id(i, j), id(i + 1, j), across(j, i), 0.95);
    if (ok(i, j + 1)) tie(id(i, j), id(i, j + 1), along(i, j), 1);
    if (ok(i + 1, j + 1)) { const w = (across(j, i) + across(j + 1, i)) / 2, d = Math.hypot(w, along(i, j)); tie(id(i, j), id(i + 1, j + 1), d, shear); tie(id(i + 1, j), id(i, j + 1), d, shear); }
    if (ok(i + 2, j)) tie(id(i, j), id(i + 2, j), across(j, i) * 2, stiff);
    if (ok(i, j + 2)) tie(id(i, j), id(i, j + 2), along(i, j) * 2, stiff);
    if (ok(i + 4, j)) tie(id(i, j), id(i + 4, j), across(j, i) * 4, stiff * 0.4);
    if (ok(i, j + 5)) tie(id(i, j), id(i, j + 5), along(i, j) * 5, stiff * 0.7);
  }
  const A = Int32Array.from(I), B = Int32Array.from(K), L = Float64Array.from(R), W = Float64Array.from(S), m = A.length;
  for (const [i, a, b, c] of s.pins || []) { free[i] = 0; x[i * 3] = p[i * 3] = a; x[i * 3 + 1] = p[i * 3 + 1] = b; x[i * 3 + 2] = p[i * 3 + 2] = c; }
  const SUB = 14, h = 1 / 60 / SUB, steps = Math.round((s.seconds || 2.4) * 60 * SUB), off = s.off || 0.009, wind = s.wind || [0, 0, 0], floor = s.floor === undefined ? 0.006 : s.floor;
  const near = 0.62 * Math.min(across(nv - 1, 0), along(0, 0)), cell = Math.max(near, 0.012), HN = 16384, head = new Int32Array(HN), next = new Int32Array(n), g = solid.g;
  for (let t = 0; t < steps; t++) {
    const late = t / steps, damp = late < 0.75 ? 0.9975 : 0.985, gy = -9.8 * h * h, gust = 1 + 0.35 * Math.sin(t * h * 7);
    for (let i = 0; i < n; i++) { if (!free[i]) continue; const o = i * 3; for (let k = 0; k < 3; k++) { const v = (x[o + k] - p[o + k]) * damp; p[o + k] = x[o + k]; x[o + k] += v + wind[k] * gust * h * h; } x[o + 1] += gy; }
    for (let q = 0; q < m; q++) {
      const c = t & 1 ? m - 1 - q : q, a = A[c] * 3, b = B[c] * 3, wa = free[A[c]], wb = free[B[c]]; if (!(wa + wb)) continue;
      const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, e = ((l - L[c]) / l) * (l < L[c] && W[c] > 0.5 ? give : W[c]) / (wa + wb); // threads pull hard and push softly, or cloth crinkles like paper
      if (wa) { x[a] += dx * e; x[a + 1] += dy * e; x[a + 2] += dz * e; } if (wb) { x[b] -= dx * e; x[b + 1] -= dy * e; x[b + 2] -= dz * e; }
    }
    if (s.selfOff !== true && t % 4 === 0) { // folds do not pass through each other
      head.fill(-1); const key = (a, b, c) => ((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) >>> 0) % HN;
      for (let i = 0; i < n; i++) { const k = key(Math.floor(x[i * 3] / cell), Math.floor(x[i * 3 + 1] / cell), Math.floor(x[i * 3 + 2] / cell)); next[i] = head[k]; head[k] = i; }
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(x[i * 3] / cell), cy = Math.floor(x[i * 3 + 1] / cell), cz = Math.floor(x[i * 3 + 2] / cell), ci = i % nu, cj = (i / nu) | 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (let j = head[key(cx + a, cy + b, cz + c)]; j >= 0; j = next[j]) {
          if (j <= i) continue; let di = Math.abs((j % nu) - ci); if (loop) di = Math.min(di, nu - di); if (di <= 2 && Math.abs(((j / nu) | 0) - cj) <= 2) continue;
          const dx = x[j * 3] - x[i * 3], dy = x[j * 3 + 1] - x[i * 3 + 1], dz = x[j * 3 + 2] - x[i * 3 + 2], l2 = dx * dx + dy * dy + dz * dz; if (l2 >= near * near || l2 < 1e-12) continue;
          const l = Math.sqrt(l2), e = ((near - l) / l) * 0.25; if (free[i]) { x[i * 3] -= dx * e; x[i * 3 + 1] -= dy * e; x[i * 3 + 2] -= dz * e; } if (free[j]) { x[j * 3] += dx * e; x[j * 3 + 1] += dy * e; x[j * 3 + 2] += dz * e; }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue; const o = i * 3, d = solid.at(x[o], x[o + 1], x[o + 2]);
      if (d < off) { const e = Math.min(off - d, 0.02); x[o] += g[0] * e; x[o + 1] += g[1] * e; x[o + 2] += g[2] * e; for (let k = 0; k < 3; k++) p[o + k] += (x[o + k] - p[o + k]) * 0.35; }
      if (x[o + 1] < floor) { x[o + 1] = floor; p[o] += (x[o] - p[o]) * 0.6; p[o + 2] += (x[o + 2] - p[o + 2]) * 0.6; }
    }
  }
  // the last trembling smoothed away
  for (let r = 0; r < 2; r++) { const y = x.slice(); for (let j = 1; j < nv - 1; j++) for (let i = loop ? 0 : 1; i < (loop ? nu : nu - 1); i++) { const o = id(i, j); if (!free[o]) continue; for (let k = 0; k < 3; k++) y[o * 3 + k] = x[o * 3 + k] * 0.6 + 0.1 * (x[id(i - 1, j) * 3 + k] + x[id(i + 1, j) * 3 + k] + x[id(i, j - 1) * 3 + k] + x[id(i, j + 1) * 3 + k]); } x.set(y); }
  s.P = x; return s;
}
/* Its triangles, looking away from the upright through (cx, cz). cut(u, v): above 0 where there is a hole or a torn hem; the
 * triangles are cut along the line where it is 0. */
function faces(s, cx, cz, cut) {
  const { nu, nv, loop } = s, P = Array.from(s.P), F = [], mid = [], spot = []; let out = 0;
  const id = (i, j) => (i % nu) + nu * j, gone = new Map(), edge = new Map(), lost = (v) => { if (!gone.has(v)) gone.set(v, cut((v % nu) / nu, Math.floor(v / nu) / (nv - 1))); return gone.get(v); };
  const between = (a, b) => { const k = Math.min(a, b) * 1e6 + Math.max(a, b); if (!edge.has(k)) { const t = lost(a) / (lost(a) - lost(b)), n = P.length / 3; for (let q = 0; q < 3; q++) P.push(P[a * 3 + q] + (P[b * 3 + q] - P[a * 3 + q]) * t); const at = (v) => [(v % nu) / nu, Math.floor(v / nu) / (nv - 1)], [ua, va] = at(a), [ub, vb] = at(b); spot[n] = [Math.abs(ua - ub) > 0.5 ? ua : ua + (ub - ua) * t, va + (vb - va) * t]; edge.set(k, n); } return edge.get(k); };
  const put = (w, a, b, c) => {
    if (!cut) { F.push(a, b, c); mid.push(w); return; } const f = [a, b, c], k = f.map((v) => lost(v) <= 0), n = k.filter(Boolean).length; if (!n) return; if (n === 3) { F.push(a, b, c); mid.push(w); return; }
    const o = k.indexOf(n === 1), [p, q, r] = [f[o], f[(o + 1) % 3], f[(o + 2) % 3]], x = between(p, q), y = between(p, r); if (n === 1) { F.push(p, x, y); mid.push(w); } else { F.push(x, q, r, x, r, y); mid.push(w, w); }
  };
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < (loop ? nu : nu - 1); i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1), w = [(i + 0.5) / nu, (j + 0.5) / (nv - 1)]; if ((i + j) & 1) { put(w, a, b, c); put(w, a, c, d); } else { put(w, a, b, d); put(w, b, c, d); } }
  for (let k = 0; k < F.length; k += 3) { const a = F[k] * 3, b = F[k + 1] * 3, c = F[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; out += (uy * vz - uz * vy) * (P[a] - cx) + (ux * vy - uy * vx) * (P[a + 2] - cz) + (uz * vx - ux * vz) * 0.15; }
  if (out < 0) for (let k = 0; k < F.length; k += 3) { const t = F[k + 1]; F[k + 1] = F[k + 2]; F[k + 2] = t; }
  // only the points that are used
  const map = new Int32Array(P.length / 3).fill(-1), V = [], G = [], uv = []; for (const v of F) { if (map[v] < 0) { map[v] = V.length / 3; V.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); uv.push(...(spot[v] || [(v % nu) / nu, Math.floor(v / nu) / (nv - 1)])); } G.push(map[v]); }
  return { P: Float64Array.from(V), F: Int32Array.from(G), uv, mid };
}

// ---- The garments ------------------------------------------------------------------------------------------
/* How far from the upright through (cx, cz) the body reaches at height y toward angle a (0 is ahead). */
function reach(solid, cx, cz, y, a, most) { const sx = Math.sin(a), sz = Math.cos(a); let r = most || 0.45; while (r > 0.02 && solid.at(cx + sx * r, y, cz + sz * r) > 0) r -= 0.004; return r; }
/* A ring round the body at height y(a), `ease` off it: nu points at even steps along it, and its length. */
function ring(solid, cx, cz, y, nu, ease, most) {
  const N = 240, pts = []; let r = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; r.push(reach(solid, cx, cz, y(a), a, most) + ease); }
  for (let k = 0; k < 6; k++) r = r.map((v, i) => Math.max(v * 0.5 + (r[(i + N - 1) % N] + r[(i + 1) % N]) * 0.25, v - 0.004)); // over hollows, not into them
  for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; pts.push([cx + Math.sin(a) * r[i % N], y(a), cz + Math.cos(a) * r[i % N]]); }
  const acc = [0]; for (let i = 1; i <= N; i++) acc.push(acc[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  const L = acc[N], out = []; let j = 0; for (let i = 0; i < nu; i++) { const t = (i / nu) * L; while (acc[j + 1] < t) j++; const f = (t - acc[j]) / (acc[j + 1] - acc[j]); out.push(pts[j].map((v, k) => v + (pts[j + 1][k] - v) * f)); }
  return { pts: out, length: L };
}
/* A skirt, or a gown from the armpits down: all the way round. o: { y (height of its top, or a function of the angle), length,
 * hem (how wide in metres), gather (1 plain .. 1.6 in many pleats), ease, nu, stiff, wind, seed, uneven, pinRows, along } */
function tube(solid, cx, cz, o, core) { // core: what its top is tied round, without arms and things
  const nu = o.nu || 132, y = typeof o.y === 'function' ? o.y : () => o.y, top = ring(core || solid, cx, cz, y, nu, o.ease || 0.010, o.most), nv = Math.max(6, Math.round(o.length / (o.step || 0.0235)) + 1), dv = o.length / (nv - 1), P = new Float64Array(nu * nv * 3), pins = [], sd = o.seed || 1;
  const round = (j) => { const t = j / (nv - 1); return j ? top.length * (o.gather || 1) + (o.hem - top.length * (o.gather || 1)) * Math.pow(t, o.curve || 0.95) : top.length; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [px, py, pz] = top.pts[i], dx = px - cx, dz = pz - cz, l = Math.hypot(dx, dz), a = Math.atan2(dx, dz), out = (round(j) - top.length) / 6.283 * 0.92 + 0.018 * noise(a * 5 + sd * 7, j * 0.06, sd) + 0.006 * noise(a * 17, j * 0.1, sd + 3), k = (i + nu * j) * 3;
    P[k] = px + (dx / l) * (j ? out : 0); P[k + 1] = py - j * dv * 0.94; P[k + 2] = pz + (dz / l) * (j ? out : 0); if (!j) pins.push([i, px, py, pz]);
  }
  const len = Array.from({ length: nu }, (_, i) => dv * (1 + (o.uneven || 0.015) * noise(i * 0.11, sd, 2)));
  return settle({ nu, nv, loop: true, P, pins, across: (j) => round(j) / nu, along: (i) => len[i], stiff: o.stiff, wind: o.wind, seconds: o.seconds, off: o.off }, solid);
}
/* Open at the front, laid round neck and shoulders: a mantle, a shawl, the cape of a hood. o: { y: height of the neck, r: its
 * half width, open: half the gap in front (radians), openL: that on his left, if it is thrown back there, length, turn: how much of a circle it is cut from (radians), front, back: how much
 * shorter or longer there, pins: [[u 0..1, v 0..1, [x, y, z]]] } */
function mantle(solid, cx, cz, o) {
  const nu = o.nu || 120, nv = Math.max(6, Math.round(o.length / (o.step || 0.025)) + 1), dv = o.length / (nv - 1), closed = !!o.closed, gap = closed ? 0 : o.open, gapL = closed ? 0 : o.openL || gap, pts = [], P = new Float64Array(nu * nv * 3), pins = [], sd = o.seed || 1;
  for (let i = 0; i < nu; i++) { const t = closed ? i / nu : i / (nu - 1), a = gapL + t * (Math.PI * 2 - gap - gapL), y = o.y - (o.dip || 0.03) * (0.5 + 0.5 * Math.cos(a)), r = o.r || 0.092; pts.push([cx + Math.sin(a) * r * (o.flat || 1.12), y, cz + Math.cos(a) * r, a]); }
  let L = 0; for (let i = 1; i < nu; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  if (closed) L += L / (nu - 1); const r0 = L / o.turn, m = closed ? nu : nu - 1, wide = (j) => ((r0 + j * dv) * o.turn) / m;
  const len = Array.from({ length: nu }, (_, i) => { const a = pts[i][3], f = 0.5 + 0.5 * Math.cos(a); return dv * (1 + (o.front || 0) * f + (o.back || 0) * (1 - f) + (o.uneven || 0.015) * noise(i * 0.13, sd, 5)); });
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const [px, py, pz, a] = pts[i], d = j * dv, k = (i + nu * j) * 3, w = 0.025 * noise(a * 4 + sd * 5, j * 0.05, sd) * Math.min(1, j / 6); const far = Math.min(d, 0.30) * 0.86 + Math.max(0, d - 0.30) * 0.45, low = Math.min(d, 0.30) * 0.42 + Math.max(0, d - 0.30) * 0.88; P[k] = px + Math.sin(a) * (far + w); P[k + 1] = py - low + 0.01; P[k + 2] = pz + Math.cos(a) * (far + w); if (!j) pins.push([i, px, py, pz]); }
  for (const [u, v, q] of o.pins || []) pins.push([Math.round(u * (nu - 1)) + nu * Math.round(v * (nv - 1)), ...q]);
  return settle({ nu, nv, loop: closed, P, pins, across: wide, along: (i) => len[i], stiff: o.stiff === undefined ? 0.012 : o.stiff, wind: o.wind, seconds: o.seconds || 3.4, off: o.off || 0.011 }, solid);
}
/* A cloth laid over the head. frame: the head's; o: { wide, long, front: how far over the brow, y, pins } in metres. */
function veil(solid, frame, o) {
  const nu = o.nu || 72, nv = Math.round((nu * o.long) / o.wide), du = o.wide / (nu - 1), dv = o.long / (nv - 1), P = new Float64Array(nu * nv * 3), pins = [], k = frame.k;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = (i - (nu - 1) / 2) * du, b = j * dv, y0 = 0.142 - Math.abs(a) * 0.25 - Math.max(0, b - 0.10) * 0.20 + 0.004 * noise(i * 0.2, j * 0.2, 7), q = frame.out([a / k, y0, (0.088 + (o.front || 0) - b / k)]); const o3 = (i + nu * j) * 3; P[o3] = q[0]; P[o3 + 1] = q[1]; P[o3 + 2] = q[2]; }
  // held on the brow and at the temples
  const mid = (nu - 1) / 2, hold = o.hold || 0.075; for (let i = 0; i < nu; i++) { const a = ((i - mid) * du) / k; if (Math.abs(a) > hold) continue; const x = 0.0915 * Math.sin(a / 0.0915), y = (o.y === undefined ? 0.066 : o.y) + 0.004 - Math.max(0, Math.abs(a) - 0.03) * 0.22, z = Math.sqrt(Math.max(0, 1 - (x / 0.092) ** 2 - ((y - 0.034) / 0.108) ** 2)) * 0.112 - 0.010; const q = frame.out([x, y, z + 0.004]); pins.push([i, ...q]); }
  return settle({ nu, nv, loop: false, P, pins, across: () => du, along: () => dv, stiff: o.stiff === undefined ? 0.03 : o.stiff, seconds: o.seconds || 2.2, off: o.off || 0.008, wind: o.wind }, solid);
}
/* A panel tied on in front: an apron. o: { y, half: half its width as an angle, length, flare (how much wider below), bib: { y, half } } */
function panel(solid, cx, cz, o, core) { // core: what it is tied to, without arms and things
  const nu = o.nu || 44, nv = Math.max(6, Math.round(o.length / 0.0235) + 1), dv = o.length / (nv - 1), up = o.bib ? Math.round((o.bib.y - o.y) / dv) : 0, rows = nv + up, P = new Float64Array(nu * rows * 3), pins = [], mid = o.mid || 0; let L = 0, last = null;
  for (let j = 0; j < rows; j++) for (let i = 0; i < nu; i++) {
    const t = (i / (nu - 1)) * 2 - 1, v = (j - up) * dv, y = o.y - v, half = j < up ? o.half + (o.bib.half - o.half) * (1 - j / up) : o.half, a = mid + t * half, r = reach(solid, cx, cz, Math.max(y, o.y - 0.02), a) + 0.014 + (v > 0 ? 0.05 + v * 0.10 : 0), k = (i + nu * j) * 3, f = 1;
    P[k] = cx + Math.sin(a) * r * f; P[k + 1] = y; P[k + 2] = cz + Math.cos(a) * r; if (j <= up) { const e = reach(core || solid, cx, cz, y, a) + 0.016; const q = [cx + Math.sin(a) * e, y, cz + Math.cos(a) * e]; pins.push([i + nu * j, ...q]); if (j === up) { if (last) L += Math.hypot(q[0] - last[0], q[2] - last[2]); last = q; } }
  }
  const wide = (j) => (j <= up ? L : L * (1 + ((o.flare || 1.28) - 1) * ((j - up) / (nv - 1)))) / (nu - 1);
  return settle({ nu, nv: rows, loop: false, P, pins, across: wide, along: () => dv, give: 0.05, stiff: o.stiff === undefined ? 0.12 : o.stiff, seconds: o.seconds || 2.0, off: 0.010, wind: o.wind }, solid);
}

module.exports = { Solid, settle, faces, tube, mantle, veil, panel, reach, ring, clamp };
