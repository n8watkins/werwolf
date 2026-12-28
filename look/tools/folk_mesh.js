/* Triangles for the people of the lane: surface nets over a distance field, thinning by quadric error (open
 * edges and borders between materials are kept), shade from the open sky, a compact packing, and a plain picture
 * drawn without a graphics card. Used by tools/street_bake.js. Plain Node, no dependencies. */
'use strict';
const zlib = require('zlib');

// ---- Surface nets -----------------------------------------------------------------------------------
/* field(x, y, z): distance, below 0 inside. slack: how much steeper than a true distance it may be. */
function nets(field, lo, hi, cell, slack) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 2), nx = n[0], nxy = n[0] * n[1];
  const val = new Float32Array(nxy * n[2]), S = 4, reach = cell * S * 0.87 * (slack || 1.6);
  for (let bz = 0; bz < n[2]; bz += S) for (let by = 0; by < n[1]; by += S) for (let bx = 0; bx < n[0]; bx += S) {
    const c = field(lo[0] + (bx + 1.5) * cell, lo[1] + (by + 1.5) * cell, lo[2] + (bz + 1.5) * cell), far = Math.abs(c) > reach;
    for (let z = bz; z < Math.min(bz + S, n[2]); z++) for (let y = by; y < Math.min(by + S, n[1]); y++) for (let x = bx; x < Math.min(bx + S, n[0]); x++) val[x + nx * y + nxy * z] = far ? c : field(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  }
  const id = new Int32Array(val.length).fill(-1), P = [], F = [], v = new Float64Array(8), off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const base = x + nx * y + nxy * z; let inside = 0;
    for (let i = 0; i < 8; i++) { v[i] = val[base + off[i]]; if (v[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let i = 0; i < 8; i++) for (let bit = 1; bit <= 4; bit <<= 1) {
      if (i & bit) continue; const j = i | bit; if ((v[i] < 0) === (v[j] < 0)) continue;
      const t = v[i] / (v[i] - v[j]); m++;
      sx += (i & 1) + t * ((j & 1) - (i & 1)); sy += ((i >> 1) & 1) + t * (((j >> 1) & 1) - ((i >> 1) & 1)); sz += (i >> 2) + t * ((j >> 2) - (i >> 2));
    }
    id[base] = P.length / 3; P.push(lo[0] + (x + sx / m) * cell, lo[1] + (y + sy / m) * cell, lo[2] + (z + sz / m) * cell);
  }
  const step = [1, nx, nxy];
  const d2 = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const base = x + nx * y + nxy * z, v0 = val[base];
    for (let a = 0; a < 3; a++) {
      const v1 = val[base + step[a]]; if ((v0 < 0) === (v1 < 0)) continue;
      const u = step[(a + 1) % 3], w = step[(a + 2) % 3]; let q = [id[base - u - w], id[base - w], id[base], id[base - u]];
      if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) continue;
      if (v0 >= 0) q.reverse();
      if (d2(q[0], q[2]) <= d2(q[1], q[3])) F.push(q[0], q[1], q[2], q[0], q[2], q[3]); else F.push(q[0], q[1], q[3], q[1], q[2], q[3]);
    }
  }
  return { P: Float64Array.from(P), F: Int32Array.from(F) };
}

// ---- Thinning ---------------------------------------------------------------------------------------
/* mesh: { P, F, tag: material per face }. weight(x, y, z): how dear a point there is. Returns to(count), which may be
 * called again with smaller numbers. Open edges and material borders keep their course. */
function thinner(mesh, weight) {
  const nv = mesh.P.length / 3, nf = mesh.F.length / 3, P = Float64Array.from(mesh.P), F = Int32Array.from(mesh.F), tag = mesh.tag;
  const Q = new Float64Array(nv * 10), W = new Float64Array(nv), ver = new Int32Array(nv), VF = Array.from({ length: nv }, () => []);
  for (let i = 0; i < nv; i++) W[i] = weight ? weight(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) : 1;
  const plane = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += a * a * w; Q[q + 1] += a * b * w; Q[q + 2] += a * c * w; Q[q + 3] += a * d * w; Q[q + 4] += b * b * w; Q[q + 5] += b * c * w; Q[q + 6] += b * d * w; Q[q + 7] += c * c * w; Q[q + 8] += c * d * w; Q[q + 9] += d * d * w; };
  const nrm = [0, 0, 0];
  const fnorm = (ax, ay, az, bx, by, bz, cx, cy, cz) => { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; nrm[0] = uy * vz - uz * vy; nrm[1] = uz * vx - ux * vz; nrm[2] = ux * vy - uy * vx; return Math.hypot(nrm[0], nrm[1], nrm[2]); };
  const edges = new Map();
  for (let i = 0; i < nf; i++) {
    const a = F[i * 3], b = F[i * 3 + 1], c = F[i * 3 + 2], A = fnorm(P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2], P[c * 3], P[c * 3 + 1], P[c * 3 + 2]) || 1e-12;
    const x = nrm[0] / A, y = nrm[1] / A, z = nrm[2] / A, d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    for (const v of [a, b, c]) { VF[v].push(i); plane(v, x, y, z, d, A * 0.5); }
    for (const [u, v] of [[a, b], [b, c], [c, a]]) { const k = u < v ? u * nv + v : v * nv + u, e = edges.get(k); if (e) e.push(i); else edges.set(k, [i]); }
  }
  // walls along open edges and borders, so that hems and collars stay where they are
  for (const [k, fs] of edges) {
    const open = fs.length === 1, seam = fs.length === 2 && tag && tag[fs[0]] !== tag[fs[1]]; if (!open && !seam) continue;
    const u = Math.floor(k / nv), v = k % nv, i = fs[0], a = F[i * 3], b = F[i * 3 + 1], c = F[i * 3 + 2];
    fnorm(P[a * 3], P[a * 3 + 1], P[a * 3 + 2], P[b * 3], P[b * 3 + 1], P[b * 3 + 2], P[c * 3], P[c * 3 + 1], P[c * 3 + 2]); const fx = nrm[0], fy = nrm[1], fz = nrm[2];
    const ex = P[v * 3] - P[u * 3], ey = P[v * 3 + 1] - P[u * 3 + 1], ez = P[v * 3 + 2] - P[u * 3 + 2]; let x = ey * fz - ez * fy, y = ez * fx - ex * fz, z = ex * fy - ey * fx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const d = -(x * P[u * 3] + y * P[u * 3 + 1] + z * P[u * 3 + 2]), w = (ex * ex + ey * ey + ez * ez) * (open ? 3 : 1); plane(u, x, y, z, d, w); plane(v, x, y, z, d, w);
  }
  const border = new Uint8Array(nv); for (const [k, fs] of edges) if (fs.length !== 2) { border[Math.floor(k / nv)] = 1; border[k % nv] = 1; }
  const heap = [];
  const push = (e) => { let i = heap.length; heap.push(e); while (i) { const p = (i - 1) >> 1; if (heap[p].c <= e.c) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= e.c) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const q = new Float64Array(10);
  const edge = (a, b) => {
    for (let k = 0; k < 10; k++) q[k] = Q[a * 10 + k] + Q[b * 10 + k];
    let bc = Infinity, bx = 0, by = 0, bz = 0;
    for (const t of border[a] && !border[b] ? [0] : border[b] && !border[a] ? [1] : [0.5, 0, 1]) {
      const x = P[a * 3] * (1 - t) + P[b * 3] * t, y = P[a * 3 + 1] * (1 - t) + P[b * 3 + 1] * t, z = P[a * 3 + 2] * (1 - t) + P[b * 3 + 2] * t;
      const c = q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
      if (c < bc) { bc = c; bx = x; by = y; bz = z; }
    }
    const l2 = (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2;
    push({ c: (Math.max(bc, 0) + l2 * l2 * 0.012) * Math.max(W[a], W[b]), a, b, va: ver[a], vb: ver[b], x: bx, y: by, z: bz });
  };
  for (const k of edges.keys()) edge(Math.floor(k / nv), k % nv);
  const gone = new Uint8Array(nv), dead = new Uint8Array(nf); let live = nf;
  const ring = (v) => { const s = new Set(); for (const i of VF[v]) for (let k = 0; k < 3; k++) { const u = F[i * 3 + k]; if (u !== v) s.add(u); } return s; };
  let bold = 0.3; // how far a triangle may turn when an edge goes; less strict when nothing else is left
  return function to(target) {
    for (;;) {
      if (live <= target) break;
      if (!heap.length) { if (bold < -0.5) break; bold = bold > 0 ? -0.2 : -1; for (let i = 0; i < nf; i++) if (!dead[i]) for (let k = 0; k < 3; k++) { const a = F[i * 3 + k], b = F[i * 3 + ((k + 1) % 3)]; if (a < b) edge(a, b); } if (!heap.length) break; }
      const e = pop(), { a, b } = e; if (gone[a] || gone[b] || ver[a] !== e.va || ver[b] !== e.vb) continue;
      const ra = ring(a), rb = ring(b); let shared = 0; for (const u of ra) if (rb.has(u)) shared++;
      let both = 0; for (const i of VF[a]) if (F[i * 3] === b || F[i * 3 + 1] === b || F[i * 3 + 2] === b) both++;
      if (shared !== both || (border[a] && border[b] && both !== 1)) continue;
      let flip = false;
      for (const v of [a, b]) { for (const i of VF[v]) {
        const f0 = F[i * 3], f1 = F[i * 3 + 1], f2 = F[i * 3 + 2]; if ((f0 === a || f1 === a || f2 === a) && (f0 === b || f1 === b || f2 === b)) continue;
        const l0 = fnorm(P[f0 * 3], P[f0 * 3 + 1], P[f0 * 3 + 2], P[f1 * 3], P[f1 * 3 + 1], P[f1 * 3 + 2], P[f2 * 3], P[f2 * 3 + 1], P[f2 * 3 + 2]), ox = nrm[0], oy = nrm[1], oz = nrm[2];
        const g = (f, k) => (f === v ? (k === 0 ? e.x : k === 1 ? e.y : e.z) : P[f * 3 + k]);
        const l1 = fnorm(g(f0, 0), g(f0, 1), g(f0, 2), g(f1, 0), g(f1, 1), g(f1, 2), g(f2, 0), g(f2, 1), g(f2, 2));
        if (ox * nrm[0] + oy * nrm[1] + oz * nrm[2] < bold * l0 * l1) { flip = true; break; }
      } if (flip) break; }
      if (flip) continue;
      P[a * 3] = e.x; P[a * 3 + 1] = e.y; P[a * 3 + 2] = e.z; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; gone[b] = 1; ver[a]++; W[a] = Math.max(W[a], W[b]); if (border[b]) border[a] = 1;
      for (const i of VF[b]) {
        const f0 = F[i * 3], f1 = F[i * 3 + 1], f2 = F[i * 3 + 2];
        if (f0 === a || f1 === a || f2 === a) { dead[i] = 1; live--; for (const u of [f0, f1, f2]) if (u !== b) VF[u].splice(VF[u].indexOf(i), 1); }
        else { F[i * 3 + (f0 === b ? 0 : f1 === b ? 1 : 2)] = a; VF[a].push(i); }
      }
      VF[b] = []; for (const u of ring(a)) edge(a, u);
    }
    const map = new Int32Array(nv).fill(-1), V = [], out = [], t = [];
    for (let i = 0; i < nf; i++) { if (dead[i]) continue; for (let k = 0; k < 3; k++) { const v = F[i * 3 + k]; if (map[v] < 0) { map[v] = V.length / 3; V.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } out.push(map[v]); } t.push(tag ? tag[i] : 0); }
    return { P: Float64Array.from(V), F: Int32Array.from(out), tag: t };
  };
}

// ---- Normals of a plain mesh -------------------------------------------------------------------------
function normals(P, F) {
  const N = new Float64Array(P.length);
  for (let i = 0; i < F.length; i += 3) {
    const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  return N;
}

// ---- Shade -------------------------------------------------------------------------------------------
/* A grid of what is filled, from meshes; open(p, n) is how much of the sky round n a point there sees (0..1). */
function shadeGrid(meshes, lo, hi, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), full = new Uint8Array(n[0] * n[1] * n[2]);
  const at = (x, y, z) => { const i = Math.floor((x - lo[0]) / cell), j = Math.floor((y - lo[1]) / cell), k = Math.floor((z - lo[2]) / cell); return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : i + n[0] * (j + n[1] * k); };
  for (const { P, F } of meshes) for (let i = 0; i < F.length; i += 3) {
    const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, m = Math.ceil(Math.max(Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]), Math.hypot(P[a] - P[c], P[a + 1] - P[c + 1], P[a + 2] - P[c + 2]), Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2])) / (cell * 0.7)) || 1;
    for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, r = 1 - s - t, k = at(P[a] * r + P[b] * s + P[c] * t, P[a + 1] * r + P[b + 1] * s + P[c + 1] * t, P[a + 2] * r + P[b + 2] * s + P[c + 2] * t); if (k >= 0) full[k] = 1; }
  }
  const dirs = []; for (let i = 0; i < 40; i++) { const y = 1 - (i + 0.5) / 20, r = Math.sqrt(1 - y * y), f = i * 2.39996; dirs.push([Math.cos(f) * r, y, Math.sin(f) * r]); }
  return (x, y, z, nx, ny, nz) => {
    let got = 0, all = 0; const sx = x + nx * cell * 1.6, sy = y + ny * cell * 1.6, sz = z + nz * cell * 1.6;
    for (const [dx, dy, dz] of dirs) {
      const w = dx * nx + dy * ny + dz * nz; if (w < 0.12) continue; all += w; let t = 0, hit = 0;
      for (t = cell * 0.5; t < 0.42; t += cell * 0.8) { const k = at(sx + dx * t, sy + dy * t, sz + dz * t); if (k >= 0 && full[k]) { hit = 1; break; } }
      got += w * (hit ? Math.min(1, t / 0.42) * 0.75 : 1);
    }
    return all ? got / all : 1;
  };
}

// ---- Packing -----------------------------------------------------------------------------------------
/* Triangles put in an order in which neighbours follow each other, points numbered as they first come up. */
function ordered(m) {
  const nf = m.F.length / 3, nv = m.count, VF = Array.from({ length: nv }, () => []), left = new Int32Array(nv);
  for (let i = 0; i < nf * 3; i++) { VF[m.F[i]].push(Math.floor(i / 3)); left[m.F[i]]++; }
  const done = new Uint8Array(nf), out = [], recent = []; let from = 0, v = 0;
  while (out.length < nf * 3) {
    let next = -1;
    for (const i of VF[v]) { if (done[i]) continue; done[i] = 1; for (let k = 0; k < 3; k++) { const u = m.F[i * 3 + k]; out.push(u); left[u]--; recent.push(u); } }
    for (let k = recent.length - 1; k >= Math.max(0, recent.length - 60) && next < 0; k--) if (left[recent[k]] > 0) next = recent[k];
    if (next < 0) { while (from < nv && !left[from]) from++; next = from; }
    v = next; if (v >= nv) break;
  }
  const map = new Int32Array(nv).fill(-1), back = []; for (let i = 0; i < out.length; i++) { const u = out[i]; if (map[u] < 0) { map[u] = back.length; back.push(u); } out[i] = map[u]; }
  return { F: out, back };
}
const zig = (v) => (v < 0 ? -v * 2 - 1 : v * 2);
function varint(out, v) { while (v > 127) { out.push((v & 127) | 128); v = Math.floor(v / 128); } out.push(v); }
/* m: { P (metres), N, F, code: small number per point, w: 0..255 per point, ao: 0..1 per point, count }.
 * Points in half millimetres, as steps from the point before. Read back by `unpack` in js/street_people.js. */
function pack(m) {
  const { F, back } = ordered(m), b = [], n = back.length;
  for (let c = 0; c < 3; c++) { let h = 0; for (const v of back) { const x = Math.round(m.P[v * 3 + c] * 2000); varint(b, zig(x - h)); h = x; } }
  const oct = []; for (const v of back) { // the normal on an octahedron, two bytes
    let x = m.N[v * 3], y = m.N[v * 3 + 1]; const z = m.N[v * 3 + 2], s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s;
    if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (ox < 0 ? -1 : 1); y = (1 - Math.abs(ox)) * (y < 0 ? -1 : 1); }
    oct.push([Math.round((x * 0.5 + 0.5) * 255), Math.round((y * 0.5 + 0.5) * 255)]);
  }
  for (let c = 0; c < 2; c++) for (const o of oct) b.push(o[c]);
  bytes(b, back.map((v) => m.ao[v]));
  for (const a of [m.code, m.w]) { let i = 0; while (i < n) { let k = i; while (k < n && a[back[k]] === a[back[i]]) k++; varint(b, a[back[i]]); varint(b, k - i); i = k; } }
  let high = 0; for (const i of F) { varint(b, high - i); if (i === high) high++; }
  return Object.assign({ n, t: F.length / 3 }, tight(b));
}
/* 0..1 per point, as steps of a byte that goes round. */
function bytes(b, list) { let h = 0; for (const a of list) { const v = Math.round(Math.min(1, Math.max(0, a)) * 255); b.push((v - h) & 255); h = v; } }
const tight = (b) => ({ s: b.length, d: zlib.deflateRawSync(Buffer.from(Uint8Array.from(b)), { level: 9 }).toString('base64') });
/* The net all heads share: points in eighths of a millimetre, where on the pictures (0 to 8191), triangles, which points are one. */
function packNet(net) {
  let top = 0; for (const i of net.F) { if (i > top) throw new Error('points must be numbered as they come up'); if (i === top) top++; }
  const b = [], n = net.P.length / 3; for (let c = 0; c < 3; c++) { let h = 0; for (let v = 0; v < n; v++) { const x = Math.round(net.P[v * 3 + c] * 8); varint(b, zig(x - h)); h = x; } }
  for (let c = 0; c < 2; c++) { let h = 0; for (let v = 0; v < n; v++) { const x = Math.round(net.uv[v * 2 + c] * 8191); varint(b, zig(x - h)); h = x; } }
  let high = 0; for (const i of net.F) { varint(b, high - i); if (i === high) high++; } net.weld.forEach((w, v) => varint(b, v - w)); return Object.assign({ n, t: net.F.length / 3, eyes: net.eyes }, tight(b));
}
/* One head on that net: how far each point has gone (eighths of a millimetre), shade, and which triangles are hidden. */
function packHead(net, P, ao, hidden) {
  const b = [], n = net.P.length / 3; for (let c = 0; c < 3; c++) { let h = 0; for (let v = 0; v < n; v++) { const x = Math.round(P[v * 3 + c] * 8) - Math.round(net.P[v * 3 + c] * 8); varint(b, zig(x - h)); h = x; } }
  bytes(b, ao); for (let t = 0; t < hidden.length; t += 8) { let v = 0; for (let k = 0; k < 8; k++) if (hidden[t + k]) v |= 1 << k; b.push(v); } return tight(b);
}

// ---- A plain picture -----------------------------------------------------------------------------------
/* list: [{ P, N, F, color: [r, g, b] per point, 0..1, at: [x, y, z], turn }]. cam: { eye, yaw, pitch, fov, w, h }. */
function picture(list, cam) {
  const S = 2, w = cam.w * S, h = cam.h * S, zb = new Float32Array(w * h).fill(1e9), rgb = new Float32Array(w * h * 3), f = (h / 2) / Math.tan((cam.fov * Math.PI) / 360);
  for (let i = 0; i < w * h; i++) { const t = Math.floor(i / w) / h; rgb[i * 3] = 0.20 - t * 0.06; rgb[i * 3 + 1] = 0.21 - t * 0.06; rgb[i * 3 + 2] = 0.24 - t * 0.07; }
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch || 0), sp = Math.sin(cam.pitch || 0);
  const K = cam.key || [-0.45, 0.62, 0.64];
  for (const m of list) {
    const c = Math.cos(m.turn || 0), s = Math.sin(m.turn || 0), n = m.P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const px = m.P[i * 3], py = m.P[i * 3 + 1], pz = m.P[i * 3 + 2], x = px * c - pz * s + m.at[0] - cam.eye[0], y = py + m.at[1] - cam.eye[1], z = px * s + pz * c + m.at[2] - cam.eye[2];
      const vx = x * cy + z * sy, vz = -(-x * sy + z * cy), vy = y * cp + vz * sp, d = vz * cp - y * sp; X[i] = w / 2 + (vx / d) * f; Y[i] = h / 2 - (vy / d) * f; Z[i] = d;
      const nx = m.N[i * 3] * c - m.N[i * 3 + 2] * s, ny = m.N[i * 3 + 1], nz = m.N[i * 3] * s + m.N[i * 3 + 2] * c, ao = m.ao ? m.ao[i] : 1;
      const e = (0.34 + 0.22 * ny) * ao + 0.85 * Math.max(0, nx * K[0] + ny * K[1] + nz * K[2]) * (0.4 + 0.6 * ao) + 0.18 * Math.max(0, nx * 0.9 - nz * 0.2) * ao;
      for (let k = 0; k < 3; k++) C[i * 3 + k] = Math.pow(Math.max(0, m.color[i * 3 + k] * e), 1 / 2.2);
    }
    for (let i = 0; i < m.F.length; i += 3) {
      const a = m.F[i], b = m.F[i + 1], d = m.F[i + 2]; if (Z[a] < 0.05 || Z[b] < 0.05 || Z[d] < 0.05) continue;
      const area = (X[b] - X[a]) * (Y[d] - Y[a]) - (X[d] - X[a]) * (Y[b] - Y[a]); if (Math.abs(area) < 1e-6) continue; const back = area > 0 ? 0.45 : 1;
      const x0 = Math.max(0, Math.floor(Math.min(X[a], X[b], X[d]))), x1 = Math.min(w - 1, Math.ceil(Math.max(X[a], X[b], X[d]))), y0 = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[d]))), y1 = Math.min(h - 1, Math.ceil(Math.max(Y[a], Y[b], Y[d])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const wb = ((x + 0.5 - X[a]) * (Y[d] - Y[a]) - (X[d] - X[a]) * (y + 0.5 - Y[a])) / area, wd = ((X[b] - X[a]) * (y + 0.5 - Y[a]) - (x + 0.5 - X[a]) * (Y[b] - Y[a])) / area, wa = 1 - wb - wd; if (wa < 0 || wb < 0 || wd < 0) continue;
        const z = Z[a] * wa + Z[b] * wb + Z[d] * wd, k = y * w + x; if (z >= zb[k]) continue; zb[k] = z; for (let j = 0; j < 3; j++) rgb[k * 3 + j] = (C[a * 3 + j] * wa + C[b * 3 + j] * wb + C[d * 3 + j] * wd) * back;
      }
    }
  }
  const raw = Buffer.alloc((cam.w * 3 + 1) * cam.h);
  for (let y = 0; y < cam.h; y++) for (let x = 0; x < cam.w; x++) for (let k = 0; k < 3; k++) { let v = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) v += rgb[((y * S + j) * w + x * S + i) * 3 + k]; raw[y * (cam.w * 3 + 1) + 1 + x * 3 + k] = Math.min(255, Math.round((v / (S * S)) * 255)); }
  return png(cam.w, cam.h, raw);
}
function png(w, h, raw) {
  const table = png.t || (png.t = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { nets, thinner, normals, shadeGrid, ordered, pack, packNet, packHead, picture };
