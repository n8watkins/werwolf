/* The tools the man is modelled with (tools/man_bake.js): vectors, distance fields that melt into each other, a
 * surface drawn through measured points, and turning a field into an even net of triangles.
 * Model space as for the wolf: metres, x to his right, y up, forward is -z. Plain Node, no dependencies. */
'use strict';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => add(a, mul(sub(b, a), t)), lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- Noise ------------------------------------------------------------------------------------------
function hash(i, j, k) { let n = (i * 374761393 + j * 668265263 + k * 1440662683) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
/* Smooth, 0 to 1. */
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = hash(i, j, k), b = hash(i + 1, j, k), c = hash(i, j + 1, k), d = hash(i + 1, j + 1, k), e = hash(i, j, k + 1), f = hash(i + 1, j, k + 1), g = hash(i, j + 1, k + 1), h = hash(i + 1, j + 1, k + 1);
  const x0 = a + (b - a) * u, x1 = c + (d - c) * u, x2 = e + (f - e) * u, x3 = g + (h - g) * u, y0 = x0 + (x1 - x0) * v, y1 = x2 + (x3 - x2) * v;
  return y0 + (y1 - y0) * w;
}
/* The same numbers every time. */
function dice(seed) { let s = seed; return () => ((s = (s * 48271) % 2147483647) / 2147483647); }

// ---- Distance fields --------------------------------------------------------------------------------
/* A form is { d(x, y, z), lo, hi }: a signed distance (inside below 0) and the box it lies in. */
const smin = (a, b, k) => { const h = k - Math.abs(a - b); return h <= 0 ? Math.min(a, b) : Math.min(a, b) - (h * h) / (4 * k); };
const smax = (a, b, k) => -smin(-a, -b, k);
const box = (pts, r) => ({ lo: [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - r), hi: [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + r) });

/* An ellipsoid at c with radii r along ax, along ay (as nearly as it can be square to ax) and across both. */
function ball(c, r, ax, ay, az) {
  const X = norm(ax || [1, 0, 0]), y0 = ay || [0, 1, 0], Y = norm(sub(y0, mul(X, dot(X, y0)))), Z = az || cross(X, Y), i0 = 1 / r[0], i1 = 1 / r[1], i2 = 1 / r[2], least = Math.min(...r), most = Math.max(...r);
  return { lo: c.map((v) => v - most), hi: c.map((v) => v + most), d(x, y, z) {
    const vx = x - c[0], vy = y - c[1], vz = z - c[2], a = (vx * X[0] + vy * X[1] + vz * X[2]) * i0, b = (vx * Y[0] + vy * Y[1] + vz * Y[2]) * i1, e = (vx * Z[0] + vy * Z[1] + vz * Z[2]) * i2;
    const k0 = Math.sqrt(a * a + b * b + e * e), k1 = Math.sqrt(a * a * i0 * i0 + b * b * i1 * i1 + e * e * i2 * i2);
    return k1 < 1e-9 ? -least : (k0 * (k0 - 1)) / k1;
  } };
}
/* Points on a smooth curve through pts (Catmull-Rom), each row [x, y, z, r, ...]: n steps between two of them. */
function through(pts, n) {
  const out = [], m = pts.length;
  for (let j = 0; j + 1 < m; j++) for (let i = 0; i < n || (j + 2 === m && i === n); i++) {
    const t = i / n, a = pts[Math.max(j - 1, 0)], b = pts[j], c = pts[j + 1], d = pts[Math.min(j + 2, m - 1)];
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  return out;
}
/* A cord through pts, rows of [x, y, z, radius]. o: { flat: direction, sq: how thick it is that way as a share, n } */
function cord(pts, o) {
  o = o || {};
  const P = pts.length > 2 || o.n ? through(pts, o.n || 6) : pts, m = P.length, sq = o.flat ? o.sq || 0.5 : 1, N = o.flat ? norm(o.flat) : null, k = 1 / sq - 1, C = new Float64Array(m * 4), most = Math.max(...P.map((p) => p[3]));
  P.forEach((p, i) => { let q = p; if (N) { const s = dot(p, N) * k; q = [p[0] + N[0] * s, p[1] + N[1] * s, p[2] + N[2] * s, p[3]]; } C.set([q[0], q[1], q[2], q[3]], i * 4); });
  const least = Math.min(1, sq);
  return Object.assign(box(P, most * Math.max(1, sq)), { d(x, y, z) {
    if (N) { const s = (x * N[0] + y * N[1] + z * N[2]) * k; x += N[0] * s; y += N[1] * s; z += N[2] * s; }
    let best = 1e9;
    for (let i = 0, j = 0; i + 1 < m; i++, j += 4) {
      const dx = C[j + 4] - C[j], dy = C[j + 5] - C[j + 1], dz = C[j + 6] - C[j + 2], qx = x - C[j], qy = y - C[j + 1], qz = z - C[j + 2];
      let t = (qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz || 1e-12); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = qx - dx * t, ey = qy - dy * t, ez = qz - dz * t, d = Math.sqrt(ex * ex + ey * ey + ez * ez) - C[j + 3] - (C[j + 7] - C[j + 3]) * t; if (d < best) best = d;
    }
    return best * least;
  } });
}
/* A limb or a trunk turned from measured sections. ax: { o: start, v: to the end, x: its sideways axis, y: its front }; st: rows
 * of [t, half width, front, back, shift sideways, shift to the front]; e: 2 an oval, more is squarer. Its at(t, degrees,
 * lift) is the place on it that way: 0 along x, 90 the front, 270 the back. */
function loft(ax, st, e, cap) {
  const L = len(ax.v), D = mul(ax.v, 1 / L), X = ax.x, Y = ax.y, E = e || 2.2, N = 200, first = st[0][0], last = st[st.length - 1][0], T = new Float64Array((N + 1) * 5);
  for (let c = 0; c < 5; c++) {
    const x = st.map((r) => r[0]), y = st.map((r) => r[c + 1] || 0), n = x.length, s = [], m = [];
    for (let i = 0; i + 1 < n; i++) s.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 && c < 3 ? 0 : c < 3 ? (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]) : (s[i - 1] + s[i]) / 2);
    for (let i = 0, j = 0; i <= N; i++) {
      const t = first + ((last - first) * i) / N; while (j < n - 2 && t > x[j + 1]) j++;
      const h = x[j + 1] - x[j], u = (t - x[j]) / h, u2 = u * u, u3 = u2 * u;
      T[i * 5 + c] = (2 * u3 - 3 * u2 + 1) * y[j] + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * y[j + 1] + (u3 - u2) * h * m[j + 1];
    }
  }
  const row = (t, c) => { const u = clamp((t - first) / (last - first), 0, 1) * N, i = Math.min(u | 0, N - 1), f = u - i; return T[i * 5 + c] * (1 - f) + T[i * 5 + 5 + c] * f; };
  const round = (t) => 0.7 * Math.min(row(t, 0), row(t, 1), row(t, 2)), c0 = cap ? cap[0] : round(first), c1 = cap ? cap[1] : round(last), pts = []; let most = 0;
  for (let i = 0; i <= 20; i++) { const t = first + ((last - first) * i) / 20; pts.push(add(add(ax.o, mul(ax.v, t)), add(mul(X, row(t, 3)), mul(Y, row(t, 4))))); most = Math.max(most, row(t, 0), row(t, 1), row(t, 2)); }
  const f = Object.assign(box(pts, most), { d(x, y, z) {
    const qx = x - ax.o[0], qy = y - ax.o[1], qz = z - ax.o[2], t = (qx * D[0] + qy * D[1] + qz * D[2]) / L, u = clamp((t - first) / (last - first), 0, 1) * N, i = Math.min(u | 0, N - 1), g = u - i, j = i * 5, h = 1 - g;
    const a = T[j] * h + T[j + 5] * g, px = qx * X[0] + qy * X[1] + qz * X[2] - (T[j + 3] * h + T[j + 8] * g), py = qx * Y[0] + qy * Y[1] + qz * Y[2] - (T[j + 4] * h + T[j + 9] * g), R = py > 0 ? T[j + 1] * h + T[j + 6] * g : T[j + 2] * h + T[j + 7] * g;
    const c = t < first ? c0 : c1, w = t < first ? (first - t) * L : t > last ? (t - last) * L : 0, A = Math.abs(px) / a, V = Math.abs(py) / R, W = w / c, s = Math.pow(A, E) + Math.pow(V, E) + (W > 0 ? Math.pow(W, E) : 0);
    if (s < 1e-6) return -Math.min(a, R);
    const m = Math.pow(s, (E - 1) / E), ga = Math.pow(A, E - 1) / a, gv = Math.pow(V, E - 1) / R, gw = W > 0 ? Math.pow(W, E - 1) / c : 0;
    return ((Math.pow(s, 1 / E) - 1) * m) / Math.sqrt(ga * ga + gv * gv + gw * gw);
  } });
  f.at = (t, deg, lift) => {
    const co = Math.cos((deg * Math.PI) / 180), si = Math.sin((deg * Math.PI) / 180), a = row(t, 0), R = si > 0 ? row(t, 1) : row(t, 2), q = 2 / E, n = norm([co / a, si / R, 0]);
    return add(add(ax.o, mul(ax.v, t)), add(mul(X, a * Math.sign(co) * Math.pow(Math.abs(co), q) + row(t, 3) + n[0] * (lift || 0)), mul(Y, R * Math.sign(si) * Math.pow(Math.abs(si), q) + row(t, 4) + n[1] * (lift || 0))));
  };
  return f;
}
/* Forms put together one after the other: add(form, k) melts one in over k metres, cut(form, k) takes one away,
 * swell(box, h) raises the surface by h(x, y, z). As a form itself. room: how far off a form is still asked, at least
 * as far as this clay is melted into other things. */
function clay(room) {
  room = room === undefined ? 0.035 : room;
  const ops = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const put = (kind, f, k) => { ops.push({ kind, d: f.raw || f.d, clay: f.raw ? f : null, k, r: kind ? k * 1.8 : Math.max(k * 1.8, room), x0: f.lo[0], y0: f.lo[1], z0: f.lo[2], x1: f.hi[0], y1: f.hi[1], z1: f.hi[2] }); };
  const S = {
    lo, hi,
    add(f, k) { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], f.lo[i]); hi[i] = Math.max(hi[i], f.hi[i]); } put(0, f, k || 1e-6); return S; },
    cut(f, k) { put(1, f, k || 1e-6); return S; },
    keep(f, k) { put(3, f, k || 1e-6); return S; }, // only what lies in the form stays
    swell(b, h) { put(2, { d: h, lo: b.lo, hi: b.hi }, 0); return S; },
    near: 1e3, // what was left out at the last place asked is at least so far off
    d(x, y, z) { const f = S.raw(x, y, z); return f < S.near ? f : S.near; },
    raw(x, y, z) {
      let f = 1e3, near = 1e3;
      for (let i = 0; i < ops.length; i++) {
        const o = ops[i], dx = Math.max(o.x0 - x, x - o.x1, 0), dy = Math.max(o.y0 - y, y - o.y1, 0), dz = Math.max(o.z0 - z, z - o.z1, 0), off = Math.max(dx, dy, dz);
        if (off > o.r && o.kind !== 3) { if (!o.kind) { const g = Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.9; if (g < near) near = g; } continue; }
        if (o.kind === 2) { f -= o.d(x, y, z); continue; }
        let d = o.d(x, y, z); const t = off / o.r; if (t > 0.56 && o.kind !== 3) d += o.r * (t - 0.56) * 2.4; // it has let go of the rest where it is no longer asked
        f = o.kind === 0 ? smin(f, d, o.k) : o.kind === 1 ? smax(f, -d, o.k) : smax(f, d, o.k);
        if (o.clay && !o.kind && o.clay.near < near) near = o.clay.near;
      }
      S.near = near; return f;
    },
  };
  return S;
}

// ---- A surface through points -----------------------------------------------------------------------
/* The form `rough` raised or sunk until it passes through the points. How far is asked of the nearest place on the
 * rough form, and spread smoothly between the points (cubes of the distances, and a slope).
 * give: how far it may miss a point to stay smooth. Points should be some tenths to some units apart. */
function drawn(rough, pts, give) {
  const E = 0.004, foot = (x, y, z) => { // the nearest place on the rough form, and how far off it is
    const d = rough.d(x, y, z); const gx = rough.d(x + E, y, z) - d, gy = rough.d(x, y + E, z) - d, gz = rough.d(x, y, z + E) - d; if (d > 0.6 || d < -0.6) return [x, y, z, d]; const k = clamp(d, -0.4, 0.4) / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
    return [x - gx * k, y - gy * k, z - gz * k, d];
  };
  const n = pts.length, m = n + 4, A = Array.from({ length: m }, () => new Float64Array(m + 1)), Q = pts.map((p) => foot(p[0], p[1], p[2]));
  for (let i = 0; i < n; i++) {
    const p = Q[i];
    for (let j = 0; j < n; j++) { const r = len(sub(p, Q[j])); A[i][j] = r * r * r; }
    A[i][i] += give || 0;
    A[i][n] = A[n][i] = 1; for (let c = 0; c < 3; c++) A[i][n + 1 + c] = A[n + 1 + c][i] = p[c];
    A[i][m] = p[3];
  }
  for (let c = 0; c < m; c++) { // solved by elimination, the largest first
    let b = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[b][c])) b = r;
    [A[c], A[b]] = [A[b], A[c]]; const P = A[c], iv = 1 / P[c];
    for (let r = c + 1; r < m; r++) { const f = A[r][c] * iv; if (f) for (let q = c; q <= m; q++) A[r][q] -= f * P[q]; }
  }
  const w = new Float64Array(m); for (let c = m - 1; c >= 0; c--) { let s = A[c][m]; for (let q = c + 1; q < m; q++) s -= A[c][q] * w[q]; w[c] = s / A[c][c]; }
  const X = Float64Array.from(Q.flatMap((q) => q.slice(0, 3)));
  return { lo: rough.lo, hi: rough.hi, d(px, py, pz) {
    const [x, y, z, d] = foot(px, py, pz); if (d > 0.5) return d - 0.15; if (d < -0.5) return d + 0.15;
    let s = w[n] + w[n + 1] * x + w[n + 2] * y + w[n + 3] * z;
    for (let i = 0, j = 0; i < n; i++, j += 3) { const a = x - X[j], b = y - X[j + 1], c = z - X[j + 2], r2 = a * a + b * b + c * c; s += w[i] * r2 * Math.sqrt(r2); }
    return d - (d > 0.25 ? Math.min(s, d * 0.6) : s); // far off, where no point holds it, it may not come up out of nothing
  } };
}

// ---- Fields into triangles --------------------------------------------------------------------------
/* Surface nets. f: a form; cell: metres; o: { lo, hi, slack: more than 1 for a field that overstates distances }.
 * Returns { P: Float64Array of points, F: Int32Array of triangles, looking out }. */
function net(f, cell, o) {
  o = o || {};
  const lo = (o.lo || f.lo).map((v) => v - cell * 2.3), hi = (o.hi || f.hi).map((v) => v + cell * 2.1), n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), B = 6, nx = n[0], nxy = nx * n[1], D = f.d, slack = (o.slack || 1.0) * cell * B * 0.87;
  const val = new Float32Array(nxy * n[2]).fill(9), blocks = [], bn = n.map((v) => Math.ceil(v / B)), state = new Uint8Array(bn[0] * bn[1] * bn[2]), at = (x, y, z) => x + bn[0] * (y + bn[1] * z);
  const each_ = (bx, by, bz, fn) => { for (let z = bz * B; z < Math.min(bz * B + B, n[2]); z++) for (let y = by * B; y < Math.min(by * B + B, n[1]); y++) for (let x = bx * B; x < Math.min(bx * B + B, nx); x++) fn(x, y, z, x + nx * y + nxy * z); };
  for (let bz = 0; bz < bn[2]; bz++) for (let by = 0; by < bn[1]; by++) for (let bx = 0; bx < bn[0]; bx++) {
    const c = D(lo[0] + (bx + 0.5) * B * cell, lo[1] + (by + 0.5) * B * cell, lo[2] + (bz + 0.5) * B * cell);
    if (Math.abs(c) < slack) { state[at(bx, by, bz)] = 1; blocks.push([bx, by, bz]); } else if (c < 0) each_(bx, by, bz, (x, y, z, i) => { val[i] = -9; });
  }
  // block by block; where the surface comes near the edge of one, the next one is worked out too, whatever its middle said
  for (let q = 0; q < blocks.length; q++) {
    const [bx, by, bz] = blocks[q], near = [0, 0, 0, 0, 0, 0];
    each_(bx, by, bz, (x, y, z, i) => {
      const v = (val[i] = D(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell)); if (Math.abs(v) > cell * 3) return;
      const a = x - bx * B, b = y - by * B, c = z - bz * B; if (a === 0) near[0] = 1; if (a === B - 1) near[1] = 1; if (b === 0) near[2] = 1; if (b === B - 1) near[3] = 1; if (c === 0) near[4] = 1; if (c === B - 1) near[5] = 1;
    });
    for (let k = 0; k < 6; k++) if (near[k]) { const e = [bx, by, bz]; e[k >> 1] += k & 1 ? 1 : -1; if (e.some((v, i) => v < 0 || v >= bn[i]) || state[at(...e)]) continue; state[at(...e)] = 1; blocks.push(e); }
  }
  const id = new Int32Array(nxy * n[2]).fill(-1), V = [], off = [0, 1, nx, nx + 1, nxy, nxy + 1, nxy + nx, nxy + nx + 1], v = new Float64Array(8);
  const each = (fn) => { for (const [bx, by, bz] of blocks) for (let z = Math.max(1, bz * B - 1); z < Math.min(bz * B + B, n[2] - 1); z++) for (let y = Math.max(1, by * B - 1); y < Math.min(by * B + B, n[1] - 1); y++) for (let x = Math.max(1, bx * B - 1); x < Math.min(bx * B + B, nx - 1); x++) fn(x, y, z, x + nx * y + nxy * z); };
  each((x, y, z, b) => {
    if (id[b] >= 0) return; let inside = 0;
    for (let i = 0; i < 8; i++) { v[i] = val[b + off[i]]; if (v[i] < 0) inside++; }
    if (!inside || inside === 8) return;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let i = 0; i < 8; i++) for (let bit = 1; bit <= 4; bit <<= 1) {
      if (i & bit) continue; const j = i | bit; if (v[i] < 0 === v[j] < 0) continue; const t = v[i] / (v[i] - v[j]); m++;
      sx += (i & 1) + t * ((j & 1) - (i & 1)); sy += ((i >> 1) & 1) + t * (((j >> 1) & 1) - ((i >> 1) & 1)); sz += (i >> 2) + t * ((j >> 2) - (i >> 2));
    }
    id[b] = V.length / 3; V.push(lo[0] + (x + sx / m) * cell, lo[1] + (y + sy / m) * cell, lo[2] + (z + sz / m) * cell);
  });
  const step = [1, nx, nxy], F = [], seen = new Uint8Array(nxy * n[2]), far = (a, b) => (V[a * 3] - V[b * 3]) ** 2 + (V[a * 3 + 1] - V[b * 3 + 1]) ** 2 + (V[a * 3 + 2] - V[b * 3 + 2]) ** 2;
  each((x, y, z, b) => {
    if (seen[b]) return; seen[b] = 1; const v0 = val[b];
    for (let a = 0; a < 3; a++) {
      if (v0 < 0 === val[b + step[a]] < 0) continue;
      const u = step[(a + 1) % 3], w = step[(a + 2) % 3]; let q0 = id[b - u - w], q1 = id[b - w], q2 = id[b], q3 = id[b - u];
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue; if (v0 >= 0) { [q0, q3] = [q3, q0]; [q1, q2] = [q2, q1]; }
      if (far(q0, q2) <= far(q1, q3)) F.push(q0, q1, q2, q0, q2, q3); else F.push(q0, q1, q3, q1, q2, q3);
    }
  });
  return { P: Float64Array.from(V), F: Int32Array.from(F) };
}
/* Normals of a mesh, from its triangles. */
function normals(P, F) {
  const N = new Float64Array(P.length);
  for (let t = 0; t < F.length; t += 3) {
    const a = F[t] * 3, b = F[t + 1] * 3, c = F[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; }
  }
  const none = []; for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (l > 1e-14) { N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } else { N[i] = N[i + 1] = N[i + 2] = 0; none.push(i); } }
  // slivers without a surface give none: such a point takes that of its neighbours, or the shader would divide by nothing
  for (let left = none, q = 0; left.length && q < 8; q++) { const open = new Map(left.map((i) => [i, [0, 0, 0]])); for (let t = 0; t < F.length; t++) { const s = open.get(F[t] * 3); if (s) for (let k = 0; k < 3; k++) { const j = F[t - (t % 3) + k] * 3; for (let e = 0; e < 3; e++) s[e] += N[j + e]; } } left = left.filter((i) => { const s = open.get(i), l = Math.hypot(...s); if (l < 1e-6) return true; for (let e = 0; e < 3; e++) N[i + e] = s[e] / l; return false; }); }
  for (const i of none) if (!(N[i] || N[i + 1] || N[i + 2])) N[i + 1] = 1;
  return N;
}
/* Only the triangles for which keep(middle x, y, z, t) holds, and the points they use; `with_` arrays go along ({ name: [array, size] }). */
function sift(m, keep, with_) {
  const { P, F } = m, map = new Int32Array(P.length / 3).fill(-1), Q = [], G = [], from = [];
  for (let t = 0; t < F.length; t += 3) {
    const a = F[t] * 3, b = F[t + 1] * 3, c = F[t + 2] * 3; if (!keep((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, t)) continue;
    for (const i of [a / 3, b / 3, c / 3]) { if (map[i] < 0) { map[i] = from.length; from.push(i); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } G.push(map[i]); }
  }
  const out = { P: Float64Array.from(Q), F: Int32Array.from(G), from };
  for (const k in with_ || {}) { const [arr, size] = with_[k]; out[k] = Float64Array.from({ length: from.length * size }, (_, i) => arr[from[Math.floor(i / size)] * size + (i % size)]); }
  return out;
}
/* The points round each point. */
function rings(n, F) {
  const s = Array.from({ length: n }, () => new Set()); for (let t = 0; t < F.length; t += 3) { const a = F[t], b = F[t + 1], c = F[t + 2]; s[a].add(b).add(c); s[b].add(a).add(c); s[c].add(a).add(b); }
  return s.map((q) => Int32Array.from(q));
}
/* Several meshes as one list. */
function join(list) {
  const P = new Float64Array(list.reduce((n, m) => n + m.P.length, 0)), F = new Int32Array(list.reduce((n, m) => n + m.F.length, 0)); let p = 0, f = 0;
  for (const m of list) { P.set(m.P, p); for (let i = 0; i < m.F.length; i++) F[f + i] = m.F[i] + p / 3; p += m.P.length; f += m.F.length; }
  return { P, F };
}

module.exports = { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, hash, dice, smin, smax, ball, cord, through, loft, clay, drawn, net, normals, sift, rings, join, box };
