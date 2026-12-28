/* Cloth and leather for the man: a surface that lies off his body, cut open where a garment is open, and then settled as
 * cloth settles. What makes the folds is what makes them on anybody: there is a little more cloth than there is room
 * for it, it is held at some places, its weight pulls, and the body is in the way.
 *   cut(mesh, side)       keeps the part where side(x, y, z) is above 0, with a clean edge
 *   settle(mesh, o)       lets it fall; returns the mesh, R holds where each point lay before
 *   thick(mesh, w, back)  gives it a second side and an edge
 * Plain Node, no dependencies. */
'use strict';
const { lerp, dice, normals, rings, smooth } = require('./man_shape.js');

/* A field read into blocks, for asking it millions of times: d(x, y, z) and its slope into out. */
function solid(f, lo, hi, cell) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), nx = n[0], nxy = nx * n[1], V = new Float32Array(nxy * n[2]), iv = 1 / cell;
  for (let z = 0, i = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < nx; x++, i++) V[i] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  return (px, py, pz, g) => {
    let x = (px - lo[0]) * iv, y = (py - lo[1]) * iv, z = (pz - lo[2]) * iv;
    x = x < 0 ? 0 : x > nx - 1.001 ? nx - 1.001 : x; y = y < 0 ? 0 : y > n[1] - 1.001 ? n[1] - 1.001 : y; z = z < 0 ? 0 : z > n[2] - 1.001 ? n[2] - 1.001 : z;
    const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, b = i + nx * j + nxy * k;
    const a0 = V[b], a1 = V[b + 1], a2 = V[b + nx], a3 = V[b + nx + 1], a4 = V[b + nxy], a5 = V[b + nxy + 1], a6 = V[b + nxy + nx], a7 = V[b + nxy + nx + 1];
    const c0 = a0 + (a1 - a0) * u, c1 = a2 + (a3 - a2) * u, c2 = a4 + (a5 - a4) * u, c3 = a6 + (a7 - a6) * u, d0 = c0 + (c1 - c0) * v, d1 = c2 + (c3 - c2) * v;
    if (g) {
      const e0 = a1 - a0 + (a3 - a2 - a1 + a0) * v, e1 = a5 - a4 + (a7 - a6 - a5 + a4) * v; g[0] = e0 + (e1 - e0) * w; g[1] = c1 - c0 + (c3 - c2 - c1 + c0) * w; g[2] = d1 - d0;
      const l = 1 / (Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1); g[0] *= l; g[1] *= l; g[2] *= l;
    }
    return d0 + (d1 - d0) * w;
  };
}

/* The part of a mesh where side(x, y, z) > 0. */
function cut(m, side) {
  const P = Array.from(m.P), n = P.length / 3, s = new Float64Array(n), F = [], made = new Map();
  for (let i = 0; i < n; i++) s[i] = side(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  // a point that lies nearly on the line is put on it
  for (let t = 0; t < m.F.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = m.F[t + k], b = m.F[t + ((k + 1) % 3)]; if (!(s[a] * s[b] < 0)) continue; const q = s[a] / (s[a] - s[b]);
    const v = q < 0.25 ? a : q > 0.75 ? b : -1; if (v < 0) continue; const o = v === a ? b : a, r = s[v] / (s[v] - s[o]); for (let c = 0; c < 3; c++) P[v * 3 + c] = lerp(P[v * 3 + c], P[o * 3 + c], r); s[v] = 0;
  }
  const on = (a, b) => { const k = a < b ? a * 4e6 + b : b * 4e6 + a; let v = made.get(k); if (v === undefined) { const q = s[a] / (s[a] - s[b]); v = P.length / 3; for (let c = 0; c < 3; c++) P.push(lerp(P[a * 3 + c], P[b * 3 + c], q)); made.set(k, v); } return v; };
  for (let t = 0; t < m.F.length; t += 3) {
    const f = [m.F[t], m.F[t + 1], m.F[t + 2]], keep = f.map((v) => s[v] >= 0), c = keep.filter(Boolean).length; if (f.every((v) => s[v] <= 0)) continue;
    if (c === 3) F.push(...f); else if (c === 1) { const k = keep.indexOf(true), a = f[k], b = f[(k + 1) % 3], d = f[(k + 2) % 3]; F.push(a, on(a, b), on(a, d)); } else if (c === 2) { const k = keep.indexOf(false), a = f[k], b = f[(k + 1) % 3], d = f[(k + 2) % 3], ab = on(a, b), ad = on(a, d); F.push(ab, b, d, ab, d, ad); }
  }
  return tidy(pack({ P: Float64Array.from(P), F: Int32Array.from(F) }));
}
/* Splinters along a cut are taken out: an edge much shorter than the others is drawn together into one point. */
function tidy(m) {
  let { P, F } = m; const l2 = (a, b) => (P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2; let sum = 0; for (let t = 0; t < F.length; t += 3) sum += Math.sqrt(l2(F[t], F[t + 1])); const least = ((sum / (F.length / 3)) * 0.42) ** 2;
  for (let round = 0; round < 6; round++) {
    const E = edgesOf(F), n = P.length / 3, edge = new Uint8Array(n), R = rings(n, F), done = new Uint8Array(n), to = Int32Array.from({ length: n }, (_, i) => i); let any = 0;
    for (const e of E.values()) if (e.length === 3) edge[e[0]] = edge[e[1]] = 1;
    for (const e of [...E.values()].filter((q) => l2(q[0], q[1]) < least).sort((a, b) => l2(a[0], a[1]) - l2(b[0], b[1]))) {
      let [a, b] = e; if (done[a] || done[b]) continue; const open = e.length === 3; if (edge[a] && edge[b] && !open) continue; if (edge[b] && !edge[a]) [a, b] = [b, a];
      let both = 0; const s = new Set(R[a]); for (const j of R[b]) if (s.has(j)) both++; if (both !== (open ? 1 : 2)) continue;
      if (!edge[a] || edge[b]) for (let c = 0; c < 3; c++) P[a * 3 + c] = (P[a * 3 + c] + P[b * 3 + c]) / 2; to[b] = a; any++; done[a] = done[b] = 1; for (const j of R[a]) done[j] = 1; for (const j of R[b]) done[j] = 1;
    }
    if (!any) break; const G = []; for (let t = 0; t < F.length; t += 3) { const a = to[F[t]], b = to[F[t + 1]], c = to[F[t + 2]]; if (a !== b && b !== c && c !== a) G.push(a, b, c); } F = Int32Array.from(G);
  }
  const o = pack({ P, F }); return iron(o, 2);
}
function pack(m) {
  const map = new Int32Array(m.P.length / 3).fill(-1), from = [], F = new Int32Array(m.F.length); for (let i = 0; i < F.length; i++) { const v = m.F[i]; if (map[v] < 0) { map[v] = from.length; from.push(v); } F[i] = map[v]; }
  const take = (A) => { const o = new Float64Array(from.length * 3); from.forEach((v, i) => { o[i * 3] = A[v * 3]; o[i * 3 + 1] = A[v * 3 + 1]; o[i * 3 + 2] = A[v * 3 + 2]; }); return o; };
  return { P: take(m.P), F, R: m.R ? take(m.R) : undefined };
}
const edgesOf = (F) => { const E = new Map(); for (let t = 0; t < F.length; t += 3) for (let k = 0; k < 3; k++) { const a = F[t + k], b = F[t + ((k + 1) % 3)], c = F[t + ((k + 2) % 3)], key = a < b ? a * 4e6 + b : b * 4e6 + a, e = E.get(key); if (e) e.push(c); else E.set(key, [a, b, c]); } return E; };
/* The points on an open edge. */
function rim(m) { const o = new Uint8Array(m.P.length / 3); for (const e of edgesOf(m.F).values()) if (e.length === 3) o[e[0]] = o[e[1]] = 1; return o; }
/* How many steps from the nearest open edge, up to `most`. */
function fromRim(m, most) { const n = m.P.length / 3, d = new Int32Array(n).fill(most), R = rings(n, m.F); let list = []; rim(m).forEach((v, i) => { if (v) { d[i] = 0; list.push(i); } }); for (let q = 1; q < most && list.length; q++) { const next = []; for (const i of list) for (const j of R[i]) if (d[j] > q) { d[j] = q; next.push(j); } list = next; } return d; }

/* Smoothed without shrinking; open edges only along themselves. how: 0 to 1 for each point (optional). */
function iron(m, rounds, how, which) {
  const n = m.P.length / 3, R = rings(n, m.F), edge = rim(m), near = R.map((r, i) => (edge[i] ? r.filter((j) => edge[j]) : r)), key = which || 'P'; let P = m[key];
  for (let q = 0; q < rounds * 2; q++) { const Q = new Float64Array(P.length); for (let i = 0; i < n; i++) { const r = near[i], w = (q % 2 ? -0.53 : 0.5) * (how ? how[i] : 1); for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < r.length; j++) s += P[r[j] * 3 + c]; Q[i * 3 + c] = P[i * 3 + c] + (r.length ? s / r.length - P[i * 3 + c] : 0) * w; } } P = Q; }
  m[key] = P; return m;
}
/* Every triangle in four, and the new points drawn into the curve. */
function finer(m) {
  const P = Array.from(m.P), R = m.R ? Array.from(m.R) : null, mid = new Map(), F = [], at = (a, b) => { const k = a < b ? a * 4e6 + b : b * 4e6 + a; let v = mid.get(k); if (v === undefined) { v = P.length / 3; for (let c = 0; c < 3; c++) { P.push((P[a * 3 + c] + P[b * 3 + c]) / 2); if (R) R.push((R[a * 3 + c] + R[b * 3 + c]) / 2); } mid.set(k, v); } return v; };
  for (let t = 0; t < m.F.length; t += 3) { const a = m.F[t], b = m.F[t + 1], c = m.F[t + 2], ab = at(a, b), bc = at(b, c), ca = at(c, a); F.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  return { P: Float64Array.from(P), F: Int32Array.from(F), R: R ? Float64Array.from(R) : undefined };
}

/* Lets a sheet settle. m: { P, F, R? }. o:
 *   grow(x, y, z, dx, dy, dz)  how much longer the cloth is there than the room it lies in, for a thread that runs that way
 *   hold(x, y, z)              1: this point is held where it is; 0: free; between: held softly
 *   body(x, y, z, slope)       what is in the way (from solid()), off: how far it stays from it
 *   bend                       how little it minds a bend (more: softer, smaller folds), steps, weight, push(x, y, z, t) */
function settle(m, o) {
  const n = m.P.length / 3, R = m.R || m.P.slice(), P = m.P.slice(), V = new Float64Array(n * 3), E = [...edgesOf(m.F).values()], rnd = dice(o.seed || 7), dt = o.dt || 1 / 400, w = new Float64Array(n), T = m.T || P.slice(), g = [0, 0, 0], off = new Float64Array(n);
  for (let i = 0; i < n; i++) off[i] = typeof o.off === 'function' ? o.off(i) : o.off === undefined ? 0.002 : o.off;
  for (let i = 0; i < n; i++) w[i] = 1 - (o.hold ? o.hold(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]) : 0);
  const long = (a, b) => { const dx = R[b * 3] - R[a * 3], dy = R[b * 3 + 1] - R[a * 3 + 1], dz = R[b * 3 + 2] - R[a * 3 + 2], l = Math.hypot(dx, dy, dz) || 1e-9; return l * (o.grow ? o.grow((R[a * 3] + R[b * 3]) / 2, (R[a * 3 + 1] + R[b * 3 + 1]) / 2, (R[a * 3 + 2] + R[b * 3 + 2]) / 2, dx / l, dy / l, dz / l) : 1); };
  const list = [];
  for (const e of E) {
    const [a, b, c, d] = e, L = long(a, b); list.push([a, b, L, 0]);
    if (d === undefined) continue; // across the edge: as far apart as when both triangles lie flat
    const h = (p) => { const u = long(a, p), v = long(b, p), x = (u * u - v * v + L * L) / (2 * L); return [x, Math.sqrt(Math.max(u * u - x * x, 1e-12))]; }, s = h(c), t = h(d); list.push([c, d, Math.hypot(s[0] - t[0], s[1] + t[1]), 1]);
  }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), q = list[i]; list[i] = list[j]; list[j] = q; }
  const m0 = list.length, A = new Int32Array(m0), B = new Int32Array(m0), L = new Float64Array(m0), C = new Float64Array(m0), soft = [(o.give || 0) / (dt * dt), (o.bend || 2e-6) / (dt * dt)]; list.forEach((q, i) => { A[i] = q[0] * 3; B[i] = q[1] * 3; L[i] = q[2]; C[i] = soft[q[3]]; });
  const steps = o.steps || 600, W = o.weight === undefined ? 9.8 : o.weight, Q = P.slice(); for (let i = 0; i < n * 3; i++) if (w[(i / 3) | 0] > 0) P[i] += (rnd() - 0.5) * 0.0006;
  for (let s = 0; s < steps; s++) {
    const calm = s > steps * 0.8 ? 0.90 : 0.985, u = s / steps;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      if (!w[i]) continue; Q[j] = P[j]; Q[j + 1] = P[j + 1]; Q[j + 2] = P[j + 2]; if (o.push) { const f = o.push(R[j], R[j + 1], R[j + 2], u); V[j] += f[0] * dt; V[j + 1] += f[1] * dt; V[j + 2] += f[2] * dt; }
      V[j + 1] -= W * dt; for (let c = 0; c < 3; c++) P[j + c] += V[j + c] * dt;
    }
    for (let q = 0; q < m0; q++) {
      const a = A[q], b = B[q], wa = w[a / 3], wb = w[b / 3], ws = wa + wb; if (!ws) continue;
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, k = (l - L[q]) / (l * (ws + C[q]));
      P[a] += dx * k * wa; P[a + 1] += dy * k * wa; P[a + 2] += dz * k * wa; P[b] -= dx * k * wb; P[b + 1] -= dy * k * wb; P[b + 2] -= dz * k * wb;
    }
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      if (!w[i]) continue;
      if (w[i] < 1) { const k = (1 - w[i]) * 0.2; for (let c = 0; c < 3; c++) P[j + c] += (T[j + c] - P[j + c]) * k; }
      if (o.body) { const d = o.body(P[j], P[j + 1], P[j + 2], g) - off[i]; if (d < 0) { P[j] -= g[0] * d; P[j + 1] -= g[1] * d; P[j + 2] -= g[2] * d; Q[j] += (P[j] - Q[j]) * 0.4; Q[j + 1] += (P[j + 1] - Q[j + 1]) * 0.4; Q[j + 2] += (P[j + 2] - Q[j + 2]) * 0.4; } } // it drags where it touches
      if (o.under) { const d = o.under(P[j], P[j + 1], P[j + 2], g); if (d > 0) { P[j] -= g[0] * d; P[j + 1] -= g[1] * d; P[j + 2] -= g[2] * d; } }
      for (let c = 0; c < 3; c++) { let v = ((P[j + c] - Q[j + c]) / dt) * calm; V[j + c] = v > 2 ? 2 : v < -2 ? -2 : v; }
    }
  }
  return { P, F: m.F, R };
}

/* A second side w metres behind the first, joined at the open edges; of the second only what lies near an edge
 * (`back` steps). */
function thick(m, w, back) {
  const n = m.P.length / 3, N = normals(m.P, m.F), d = fromRim(m, back + 1), P = Array.from(m.P), R = m.R ? Array.from(m.R) : null, F = Array.from(m.F), twin = new Int32Array(n).fill(-1);
  const other = (i) => { if (twin[i] < 0) { twin[i] = P.length / 3; for (let c = 0; c < 3; c++) { P.push(m.P[i * 3 + c] - N[i * 3 + c] * w); if (R) R.push(m.R[i * 3 + c]); } } return twin[i]; };
  for (let t = 0; t < m.F.length; t += 3) { const a = m.F[t], b = m.F[t + 1], c = m.F[t + 2]; if (Math.min(d[a], d[b], d[c]) < back) F.push(other(a), other(c), other(b)); }
  for (const e of edgesOf(m.F).values()) if (e.length === 3) { const [a, b] = e; F.push(b, a, other(a), b, other(a), other(b)); }
  return { P: Float64Array.from(P), F: Int32Array.from(F), R: R ? Float64Array.from(R) : undefined };
}
/* Points moved along the normals by h(rest x, y, z, i, normal). */
function raise(m, h) { const N = normals(m.P, m.F), P = m.P.slice(), R = m.R || m.P; for (let i = 0; i < P.length; i += 3) { const d = h(R[i], R[i + 1], R[i + 2], i / 3, [N[i], N[i + 1], N[i + 2]]); for (let c = 0; c < 3; c++) P[i + c] += N[i + c] * d; } m.P = P; return m; }

/* A net over a rectangle: at(u, v) gives the place, u and v from 0 to 1; round: the sides that close on themselves. */
function plane(at, nu, nv, roundU, roundV) {
  const P = [], F = [], U = roundU ? nu : nu + 1, Q = roundV ? nv : nv + 1; for (let j = 0; j < Q; j++) for (let i = 0; i < U; i++) P.push(...at(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + U * j, b = ((i + 1) % U) + U * j, c = i + U * ((j + 1) % Q), d = ((i + 1) % U) + U * ((j + 1) % Q); if ((i + j) % 2) F.push(a, b, d, a, d, c); else F.push(a, b, c, b, d, c); }
  return { P: Float64Array.from(P), F: Int32Array.from(F) };
}
/* Looks the other way round. */
function flip(m) { for (let t = 0; t < m.F.length; t += 3) { const a = m.F[t + 1]; m.F[t + 1] = m.F[t + 2]; m.F[t + 2] = a; } return m; }

module.exports = { solid, cut, settle, thick, raise, iron, finer, rim, fromRim, plane, flip, pack, smooth };
