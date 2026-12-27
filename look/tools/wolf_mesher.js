/* Turning the sculpture into triangles: surface nets over the distance field, thinning by quadric error, and
 * unwrapping the thinned mesh into charts on a square for the baked pictures. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix } = require('./wolf_sculpt.js');

// ---- Surface nets -----------------------------------------------------------------------------------
function nets(F, groups, cell) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const g of groups) for (const s of g.prims) if (!s.sub) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], s.lo[i]); hi[i] = Math.max(hi[i], s.hi[i]); }
  for (let i = 0; i < 3; i++) { lo[i] -= cell * 2.3; hi[i] += cell * 2; }
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), nx = n[0], nxy = n[0] * n[1];
  const val = new Float32Array(nxy * n[2]), STEP = 6, half = cell * STEP * 0.87;
  const px = (i) => lo[0] + i * cell, py = (i) => lo[1] + i * cell, pz = (i) => lo[2] + i * cell;
  for (let bz = 0; bz < n[2]; bz += STEP) for (let by = 0; by < n[1]; by += STEP) for (let bx = 0; bx < n[0]; bx += STEP) {
    const c = F(px(bx + STEP / 2), py(by + STEP / 2), pz(bz + STEP / 2)), far = Math.abs(c) > half * 1.8;
    for (let z = bz; z < Math.min(bz + STEP, n[2]); z++) for (let y = by; y < Math.min(by + STEP, n[1]); y++) for (let x = bx; x < Math.min(bx + STEP, n[0]); x++) val[x + nx * y + nxy * z] = far ? Math.sign(c) : F(px(x), py(y), pz(z));
  }
  const cells = new Map(), verts = [], faces = [], v = new Float64Array(8);
  const off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const base = x + nx * y + nxy * z;
    let inside = 0;
    for (let i = 0; i < 8; i++) { v[i] = val[base + off[i]]; if (v[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let i = 0; i < 8; i++) for (let bit = 1; bit <= 4; bit <<= 1) {
      if (i & bit) continue; const j = i | bit; if ((v[i] < 0) === (v[j] < 0)) continue;
      const t = v[i] / (v[i] - v[j]); m++;
      sx += (i & 1) + t * ((j & 1) - (i & 1)); sy += ((i >> 1) & 1) + t * (((j >> 1) & 1) - ((i >> 1) & 1)); sz += (i >> 2) + t * ((j >> 2) - (i >> 2));
    }
    cells.set(base, verts.length); verts.push([px(x + sx / m), py(y + sy / m), pz(z + sz / m)]);
  }
  const step = [1, nx, nxy];
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const base = x + nx * y + nxy * z, v0 = val[base];
    for (let a = 0; a < 3; a++) {
      const v1 = val[base + step[a]];
      if ((v0 < 0) === (v1 < 0)) continue;
      const u = step[(a + 1) % 3], w = step[(a + 2) % 3];
      const q = [cells.get(base - u - w), cells.get(base - w), cells.get(base), cells.get(base - u)];
      if (q.some((i) => i === undefined)) continue;
      if (v0 >= 0) q.reverse();
      // split along the shorter diagonal: no saw teeth along the ridges
      const d02 = len(sub(verts[q[0]], verts[q[2]])), d13 = len(sub(verts[q[1]], verts[q[3]]));
      if (d02 <= d13) faces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]); else faces.push([q[0], q[1], q[3]], [q[1], q[2], q[3]]);
    }
  }
  return { verts, faces };
}

// ---- Thinning by quadric error ----------------------------------------------------------------------
/* weightOf(p): how dear a vertex there is; a higher weight keeps more triangles. */
function thinner(mesh, weightOf) {
  const nv = mesh.verts.length, V = mesh.verts.map((v) => v.slice()), Fc = mesh.faces.map((f) => f.slice()), Q = new Float64Array(nv * 10), VF = V.map(() => []), ver = new Int32Array(nv), W = V.map(weightOf);
  let live = Fc.length;
  const fnorm = (a, b, c) => cross(sub(b, a), sub(c, a));
  Fc.forEach((f, i) => {
    const n0 = fnorm(V[f[0]], V[f[1]], V[f[2]]), area = len(n0), n = mul(n0, 1 / (area || 1)), d = -dot(n, V[f[0]]), p = [n[0], n[1], n[2], d];
    const q = [p[0] * p[0], p[0] * p[1], p[0] * p[2], p[0] * p[3], p[1] * p[1], p[1] * p[2], p[1] * p[3], p[2] * p[2], p[2] * p[3], p[3] * p[3]];
    for (const v of f) { VF[v].push(i); for (let k = 0; k < 10; k++) Q[v * 10 + k] += q[k] * area; }
  });
  const heap = [];
  const push = (e) => { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p].c <= e.c) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= e.c) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const q = new Float64Array(10);
  const edge = (a, b) => {
    for (let k = 0; k < 10; k++) q[k] = Q[a * 10 + k] + Q[b * 10 + k];
    let best = null, bc = Infinity;
    for (const t of [0.5, 0, 1]) {
      const p = t === 0.5 ? mix(V[a], V[b], 0.5) : t === 0 ? V[a] : V[b], x = p[0], y = p[1], z = p[2];
      const c = q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
      if (c < bc) { bc = c; best = p; }
    }
    const l = len(sub(V[a], V[b]));
    push({ c: (Math.max(bc, 0) + l * l * l * l * 0.02) * Math.max(W[a], W[b]), a, b, va: ver[a], vb: ver[b], p: best });
  };
  for (const f of Fc) for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3]; if (a < b) edge(a, b); }
  const gone = new Uint8Array(nv), dead = new Uint8Array(Fc.length);
  const ring = (v) => { const s = new Set(); for (const i of VF[v]) for (const u of Fc[i]) if (u !== v) s.add(u); return s; };
  return function to(target) {
    while (live > target && heap.length) {
      const e = pop(), { a, b, p } = e;
      if (gone[a] || gone[b] || ver[a] !== e.va || ver[b] !== e.vb) continue;
      const ra = ring(a), rb = ring(b); let shared = 0; for (const u of ra) if (rb.has(u)) shared++;
      if (shared !== 2) continue;
      let flip = false;
      for (const v of [a, b]) { for (const i of VF[v]) {
        const f = Fc[i]; if (f.includes(a) && f.includes(b)) continue;
        const old = fnorm(V[f[0]], V[f[1]], V[f[2]]), nw = fnorm(f[0] === a || f[0] === b ? p : V[f[0]], f[1] === a || f[1] === b ? p : V[f[1]], f[2] === a || f[2] === b ? p : V[f[2]]);
        if (dot(old, nw) <= 0.25 * len(old) * len(nw)) { flip = true; break; }
      } if (flip) break; }
      if (flip) continue;
      V[a] = p; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; gone[b] = 1; ver[a]++; W[a] = Math.max(W[a], W[b]);
      for (const i of VF[b]) {
        const f = Fc[i];
        if (f.includes(a)) { dead[i] = 1; live--; for (const u of f) if (u !== b) VF[u].splice(VF[u].indexOf(i), 1); }
        else { f[f.indexOf(b)] = a; VF[a].push(i); }
      }
      VF[b] = [];
      for (const u of ring(a)) edge(a, u);
    }
    const map = new Int32Array(nv).fill(-1), verts = [], faces = [];
    Fc.forEach((f, i) => { if (!dead[i]) faces.push(f.map((v) => { if (map[v] < 0) { map[v] = verts.length; verts.push(V[v]); } return map[v]; })); });
    return { verts, faces };
  };
}

// ---- Unwrapping -------------------------------------------------------------------------------------
/* Cuts the mesh into charts that each look one way, lays them flat and packs them on a square of `size` texels.
 * nor: the vertex normals. weight(p): texels per metre there, relative. Returns the new vertices as
 * { from: [old index], uv: [[u, v] in texels], faces, scale: texels per metre }. */
function unwrap(mesh, nor, weight, size) {
  const faces = mesh.faces, P = mesh.verts, nf = faces.length;
  const fn = faces.map((f) => norm(cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]]))));
  const sn = faces.map((f) => norm(add(add(nor[f[0]], nor[f[1]]), nor[f[2]])));
  const area = faces.map((f) => len(cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]]))) / 2);
  const edges = new Map(), nb = faces.map(() => []);
  faces.forEach((f, i) => { for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3], key = a < b ? a * 1e6 + b : b * 1e6 + a, o = edges.get(key); if (o === undefined) edges.set(key, i); else { nb[i].push(o); nb[o].push(i); } } });
  const chart = new Int32Array(nf).fill(-1), charts = [];
  const order = faces.map((_, i) => i).sort((a, b) => area[b] - area[a]);
  for (const seed of order) {
    if (chart[seed] >= 0) continue;
    const id = charts.length, list = [seed]; chart[seed] = id;
    let sum = mul(sn[seed], area[seed]);
    for (let q = 0; q < list.length; q++) for (const j of nb[list[q]]) {
      if (chart[j] >= 0) continue;
      const avg = norm(sum);
      if (dot(sn[j], avg) < 0.5 || dot(fn[j], avg) < 0.3) continue;
      chart[j] = id; list.push(j); sum = add(sum, mul(sn[j], area[j]));
    }
    charts.push({ list, sum });
  }
  // scraps join a neighbour that does not turn them over
  for (let id = 0; id < charts.length; id++) {
    const c = charts[id];
    if (c.list.length > 6 || !c.list.length) continue;
    let best = -1, bs = 0.15;
    for (const i of c.list) for (const j of nb[i]) {
      const o = chart[j]; if (o === id || !charts[o].list.length) continue;
      const n = norm(charts[o].sum), s = Math.min(...c.list.map((k) => dot(fn[k], n)));
      if (s > bs) { bs = s; best = o; }
    }
    if (best >= 0) { for (const i of c.list) { chart[i] = best; charts[best].list.push(i); } c.list = []; }
  }
  const used = charts.filter((c) => c.list.length);
  for (const c of used) {
    const n = norm(c.sum), t = norm(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = cross(n, t);
    const ids = [...new Set(c.list.flatMap((i) => faces[i]))];
    let w = 0; for (const v of ids) w += weight(P[v]); w /= ids.length;
    const flat = ids.map((v) => [dot(P[v], t) * w, dot(P[v], b) * w]);
    // turned to the smallest box, long side flat
    let bestA = Infinity, out = null;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI / 2, co = Math.cos(a), si = Math.sin(a);
      const r = flat.map(([x, y]) => [x * co - y * si, x * si + y * co]);
      const x0 = Math.min(...r.map((p) => p[0])), x1 = Math.max(...r.map((p) => p[0])), y0 = Math.min(...r.map((p) => p[1])), y1 = Math.max(...r.map((p) => p[1]));
      const A = (x1 - x0) * (y1 - y0);
      if (A < bestA) { bestA = A; out = x1 - x0 >= y1 - y0 ? { pts: r.map((p) => [p[0] - x0, p[1] - y0]), w: x1 - x0, h: y1 - y0 } : { pts: r.map((p) => [p[1] - y0, x1 - p[0]]), w: y1 - y0, h: x1 - x0 }; }
    }
    Object.assign(c, { ids, pts: out.pts, w: out.w, h: out.h });
  }
  used.sort((a, b) => b.h - a.h || b.w - a.w);
  const CELL = 4, cols = size / CELL, PAD = 6;
  const pack = (scale) => {
    const sky = new Int32Array(cols);
    for (const c of used) {
      const w = Math.ceil((c.w * scale + PAD) / CELL), h = Math.ceil((c.h * scale + PAD) / CELL);
      if (w > cols) return false;
      let bx = -1, by = Infinity;
      for (let x = 0; x + w <= cols; x++) { let y = 0; for (let k = x; k < x + w; k++) if (sky[k] > y) { y = sky[k]; if (y >= by) break; } if (y < by) { by = y; bx = x; } }
      if (by + h > cols) return false;
      c.x = bx * CELL + PAD / 2; c.y = by * CELL + PAD / 2;
      sky.fill(by + h, bx, bx + w);
    }
    return true;
  };
  let lo = 100, hi = 4000;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (pack(m)) lo = m; else hi = m; }
  pack(lo);
  const from = [], uv = [], out = faces.map(() => null);
  for (const c of used) {
    const map = new Map();
    c.ids.forEach((v, k) => { map.set(v, from.length); from.push(v); uv.push([c.x + c.pts[k][0] * lo, c.y + c.pts[k][1] * lo]); });
    for (const i of c.list) out[i] = faces[i].map((v) => map.get(v));
  }
  return { from, uv, faces: out, scale: lo, charts: used.length };
}

module.exports = { nets, thinner, unwrap };
