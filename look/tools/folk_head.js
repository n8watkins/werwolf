/* The heads of the people of the lane. All are one head, sculpted once with lids, lips, nostrils and ears
 * (tools/man_head.js), thinned and laid flat, and then drawn out to somebody else for everybody: long, round, heavy,
 * thin, old, a woman's. Because the net is the same, two small pictures serve them all: what the net cannot hold of
 * the form, once as it is and once more for the lines of age, and where there is blood, shade, beard, brow and lip.
 * Millimetres in the head's own axes: x to his left, y up from the line of the pupils, z out of the face.
 * Used by tools/street_bake.js. Needs ffmpeg for the pictures. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const S = require('./man_shape.js'), { add, sub, mul, dot, len, norm, cross, clamp, smooth, lerp, noise, normals } = S, N = require('./man_net.js'), H = require('./man_head.js'), { ordered } = require('./folk_mesh.js');

const NET = { near: 2900, far: 430 }, FORM = 1024, SKIN = 512; // triangles; the size of the two pictures
const EYE = [31.5, 0, 76.5], EYE_R = 12.1, FLOOR = -186; // how far down the neck goes
const bell = (q, c, r) => Math.exp(-(((Math.abs(q[0]) - c[0]) / r[0]) ** 2 + ((q[1] - c[1]) / r[1]) ** 2 + ((q[2] - c[2]) / r[2]) ** 2));

// ---- The one head ---------------------------------------------------------------------------------------
/* Only head and neck, as a fine net. */
function fine(cell) {
  const m = H.mesh(cell, H.AT[1] + (FLOOR - 8) / 1000), n = m.P.length / 3, P = new Float64Array(m.P.length);
  for (let i = 0; i < n; i++) { const q = H.into(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); P[i * 3] = -q[0]; P[i * 3 + 1] = q[1]; P[i * 3 + 2] = q[2]; }
  const keep = (v) => P[v * 3 + 1] > FLOOR + 3 && (P[v * 3 + 1] > -150 || Math.hypot(P[v * 3], P[v * 3 + 2] + 30) < 72);
  const map = new Int32Array(n).fill(-1), V = [], F = []; for (let t = 0; t < m.F.length; t += 3) { const f = [m.F[t], m.F[t + 1], m.F[t + 2]]; if (!f.every(keep)) continue; for (const v of f) { if (map[v] < 0) { map[v] = V.length / 3; V.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } F.push(map[v]); } }
  return { P: Float64Array.from(V), F: Int32Array.from(F) };
}
/* Where the net has to be close: lids, nose, lips, ears; least where hair and cloth lie. */
const dear = (x, y, z) => { const q = [x, y, z]; return 0.35 + 16 * bell(q, [31, 0, 84], [19, 9, 16]) + 5 * bell(q, [6, -44, 106], [18, 15, 18]) + 6 * bell(q, [8, -74, 98], [26, 10, 16]) + 1.0 * bell(q, [78, -14, -6], [18, 34, 26]) + 1.6 * smooth(45, 75, z) * smooth(-130, -110, y); };
/* Face, ear, throat, skull, and how many texels each gets. */
const region = (p) => (p[2] > 28 && p[1] > -120 && p[1] < 74 ? 0 : Math.abs(p[0]) > 66 && p[1] > -55 && p[1] < 26 && p[2] > -40 ? 1 : p[1] < -90 && p[2] > -30 ? 2 : 3), SHARE = [1, 0.62, 0.42, 0.24];

// ---- What is too fine for a net ----------------------------------------------------------------------------
const lipsAt = (q) => Math.hypot(q[0] / 25, (q[1] + 74.4 + 0.0045 * q[0] * q[0]) / (q[1] > -73.8 - 0.0045 * q[0] * q[0] ? 5.2 : 8.0)); // 1 at their edge
function line(q, l) { let best = 1e9; for (let i = 0; i + 1 < l.length; i++) { const a = l[i], d = sub(l[i + 1], a), t = clamp(dot(sub(q, a), d) / dot(d, d), 0, 1), e = len(sub(sub(q, a), mul(d, t))); if (e < best) best = e; } return best; }
const groove = (d, w) => Math.exp(-((d / w) ** 2));
/* Everybody's skin, in millimetres: unevenness, the grain of the lips, faint lines. */
function young(q) {
  const a = Math.abs(q[0]), l = lipsAt(q); let h = (noise(q[0] * 0.33, q[1] * 0.33, q[2] * 0.33) - 0.5) * 0.22;
  if (l < 1.1 && q[2] > 70) h -= 0.24 * Math.max(0, Math.sin(q[0] * 2.6 + 3 * noise(q[0] * 0.4, q[1] * 0.3, 1))) * smooth(1.05, 0.7, l);
  h -= 0.30 * groove(line([a, q[1], q[2]], [[18, -40, 96], [25.5, -52, 92], [31, -64, 87]]), 2.2);
  return h;
}
/* What seventy years draw: the brow, the corners of the eyes, the bags, nose to mouth, mouth to chin, over the lip, the cheeks, the throat. */
function old(q) {
  const x = q[0], a = Math.abs(x), y = q[1], z = q[2], p = [a, y, z], front = smooth(40, 75, z); let h = 0;
  if (y > 22 && y < 78) for (const [at, d] of [[30, 0.55], [39, 1], [49, 1.1], [59, 0.9], [68, 0.5]]) { const l = at - 0.0026 * a * a + 3 * (noise(a * 0.10, at, x > 0 ? 1 : 5) - 0.5); h -= 0.85 * d * groove(y - l, 1.5) * smooth(50, 30, a) * front * (0.45 + 1.1 * noise(x * 0.12, at, 2)); }
  for (const e of [1, -1]) h -= 0.7 * groove(line(q, [[5.5 * e, 26, 100], [6.5 * e, 14, 106], [9 * e, 8, 100]]), 1.4); // the frown
  if (a > 45 && y < 26 && y > -30) { const w = Math.atan2(y + 1, a - 38); for (const [k, d] of [[-0.95, 0.7], [-0.60, 1], [-0.26, 1], [0.08, 0.9], [0.42, 0.7]]) h -= 0.75 * d * groove((w - k + 0.05 * Math.sin(a * 0.4)) * (a - 38), 1.25) * smooth(46, 51, a) * smooth(70, 58, a); }
  if (a > 13 && a < 50 && y < -8) { for (const [dy, d] of [[-13.5, 1], [-18.5, 0.75], [-23, 0.4]]) h -= 0.70 * d * groove(y - dy - 0.012 * (a - 31) ** 2, 1.3) * smooth(13, 20, a) * smooth(50, 41, a); h += 0.55 * groove(y + 11 - 0.012 * (a - 31) ** 2, 2.6) * smooth(14, 22, a) * smooth(48, 40, a); }
  h -= 1.6 * groove(line(p, [[18, -38, 96], [25.5, -51, 92], [31.5, -63, 87], [35, -78, 81]]), 2.3);
  h -= 1.15 * groove(line(p, [[28, -78, 88], [31, -89, 83], [31.5, -102, 78]]), 1.9);
  if (y < -57 && y > -72 && a < 25 && z > 80) h -= 0.42 * Math.max(0, Math.sin(x * 1.55 + 2 * noise(x * 0.3, 1, 1))) * smooth(-72, -67, y) * smooth(-56, -61, y);
  for (const [l, d] of [[[[52, -30, 76], [55, -48, 62], [53, -66, 56]], 0.55], [[[45, -36, 80], [48, -56, 68], [46, -76, 64]], 0.45], [[[60, -34, 60], [60, -56, 44]], 0.4]]) h -= 1.1 * d * groove(line(p, l), 1.7);
  if (y < -112) { for (const at of [-124, -138, -153, -168]) h -= 1.0 * groove(y - at + 0.09 * a + 3 * (noise(a * 0.1, at, 1) - 0.5), 1.7) * smooth(-40, 5, z); h -= 0.6 * Math.max(0, Math.sin(x * 0.42 + 2 * noise(x * 0.05, y * 0.04, 2))) * smooth(0, 14, z); }
  return h + (noise(q[0] * 0.3, q[1] * 0.3, q[2] * 0.3) - 0.5) * 0.4 * front;
}
/* Blood, 0.4 is even; beard, 0 to 1; brow (above a half) or lip (below). */
function stain(q, paint) {
  const p = [-q[0], q[1], q[2]], a = Math.abs(q[0]), l = q[2] > 70 ? lipsAt(q) : 9, lid = bell(q, [31, 0, 84], [18, 7, 14]) > 0.2 ? Math.abs(H.opening(a, q[1])) : 9;
  const blood = 0.40 + 0.34 * bell(q, [4, -41, 112], [15, 13, 14]) + 0.26 * bell(q, [45, -30, 78], [19, 16, 24]) + 0.34 * bell(q, [80, -14, -8], [14, 30, 26]) + 0.10 * bell(q, [0, -108, 98], [16, 10, 14]) + 0.22 * bell(q, [30, -9, 88], [16, 5, 14]) + 0.10 * bell(q, [30, 7, 88], [16, 5, 12]) - 0.14 * bell(q, [20, 52, 92], [44, 26, 40]) + 0.24 * (noise(q[0] * 0.07, q[1] * 0.07, q[2] * 0.07) - 0.5) + 0.14 * (noise(q[0] * 0.25, q[1] * 0.25, q[2] * 0.25) - 0.5) + 0.30 * smooth(1.6, 0.2, lid);
  const lip = 0.5 * smooth(1.10, 0.90, l) * (0.80 + 0.20 * smooth(0.4, 2.0, Math.abs(q[1] + 73.6 + 0.0045 * a * a)));
  return [clamp(blood, 0, 1), paint.beard(p), clamp(0.5 + 0.5 * paint.brow(p) - lip, 0, 1)];
}

// ---- Laying it flat, writing the pictures ---------------------------------------------------------------------
/* Of which frame the turn of a normal n is told: along the level, and up. */
const level = (n) => { const l = Math.hypot(n[0], n[2]) || 1, t = l < 1e-3 ? [1, 0, 0] : [n[2] / l, 0, -n[0] / l]; return [t, cross(n, t)]; };
const DIRS = (n) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });

/* -> { near: { P, F, uv }, far: { P, F, uv }, pictures: { form, skin } }. P in millimetres, uv 0 to 1. */
function template(quick, say, plain) { // plain: only the nets
  say = say || (() => {}); const { unwrap } = require('./wolf_mesher.js'), paint = require('./man_paint.js'), raw = fine(quick ? 0.0016 : 0.0011), Nf = normals(raw.P, raw.F); say('one head: ' + raw.F.length / 3 + ' triangles');
  const scale = (m, k) => ({ P: m.P.map((v) => v * k), F: m.F }), mid = N.thin(raw, 60000, dear), last = N.thin(mid, NET.near, dear), few = N.thin(last, NET.far, dear), Nl = normals(last.P, last.F);
  // the face, the ears and the rest are cut from each other first, so that each gets as many texels as it deserves
  const verts = [], nor = [], own = [], cut = new Map(), faces = Array.from({ length: last.F.length / 3 }, (_, t) => {
    const f = [0, 1, 2].map((k) => last.F[t * 3 + k]), m = [0, 1, 2].map((c) => (last.P[f[0] * 3 + c] + last.P[f[1] * 3 + c] + last.P[f[2] * 3 + c]) / 3), part = region(m);
    return f.map((v) => { const key = v * 4 + part; if (!cut.has(key)) { cut.set(key, verts.length); verts.push([last.P[v * 3], last.P[v * 3 + 1], last.P[v * 3 + 2]]); nor.push([Nl[v * 3], Nl[v * 3 + 1], Nl[v * 3 + 2]]); own.push([v, part]); } return cut.get(key); });
  });
  const parts = new Map(verts.map((p, i) => [p.map((v) => v * 0.001).join(), own[i][1]])); // a place on a cut counts for the part that was seen last: the pieces are weighed as a whole
  const flat = unwrap({ verts: verts.map((p) => mul(p, 0.001)), faces }, nor, (p) => SHARE[parts.get(p.join())], FORM); say('laid flat in ' + flat.charts + ' pieces, ' + (flat.scale / 1000).toFixed(2) + ' texels a millimetre');
  const near = { P: Float64Array.from(flat.from.flatMap((v) => verts[v])), F: Int32Array.from(flat.faces.flat()), uv: Float64Array.from(flat.uv.flat(), (v) => v / FORM), weld: Int32Array.from(flat.from, (v) => own[v][0]) }, Nn = flat.from.map((v) => nor[v]);

  // the pictures: for every texel the fine form over the thin one
  void scale; const T = N.tree(raw.P, raw.F), Tm = N.tree(mid.P, mid.F), D = DIRS(quick ? 14 : 40), form = new Float32Array(FORM * FORM * 4).fill(0.5), skin = new Float32Array(SKIN * SKIN * 4), cover = new Uint8Array(FORM * FORM), had = new Uint8Array(SKIN * SKIN), E4 = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], E = 0.35, q8 = (v) => clamp(0.5 + v * 0.5, 0, 1);
  const slope = (h, p) => { let g = [0, 0, 0]; for (const e of E4) g = add(g, mul(e, h(add(p, mul(e, E))))); return mul(g, 1 / (4 * E)); }, k2 = FORM / SKIN;
  for (let t = 0; t < (plain ? 0 : near.F.length); t += 3) {
    const [a, b, c] = [near.F[t], near.F[t + 1], near.F[t + 2]], U = (v) => [near.uv[v * 2] * FORM, near.uv[v * 2 + 1] * FORM], [ua, va] = U(a), [ub, vb] = U(b), [uc, vc] = U(c), det = (vb - vc) * (ua - uc) + (uc - ub) * (va - vc); if (Math.abs(det) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ua, ub, uc) - 3)), x1 = Math.min(FORM - 1, Math.ceil(Math.max(ua, ub, uc) + 2)), y0 = Math.max(0, Math.floor(Math.min(va, vb, vc) - 3)), y1 = Math.min(FORM - 1, Math.ceil(Math.max(va, vb, vc) + 2));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5; let wa = ((vb - vc) * (px - uc) + (uc - ub) * (py - vc)) / det, wb = ((vc - va) * (px - uc) + (ua - uc) * (py - vc)) / det, wc = 1 - wa - wb; const inside = wa >= 0 && wb >= 0 && wc >= 0, i = y * FORM + x; if (cover[i] === 2) continue;
      if (!inside) { if (cover[i]) continue; const f = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - ax - dx * k, py - ay - dy * k); }; if (Math.min(f(ua, va, ub, vb), f(ub, vb, uc, vc), f(uc, vc, ua, va)) > 2.6) continue; wa = Math.max(0, wa); wb = Math.max(0, wb); wc = Math.max(0, wc); const s = wa + wb + wc; wa /= s; wb /= s; wc /= s; }
      cover[i] = inside ? 2 : 1; const on = (v) => [near.P[v * 3], near.P[v * 3 + 1], near.P[v * 3 + 2]], p = add(add(mul(on(a), wa), mul(on(b), wb)), mul(on(c), wc)), n = norm(add(add(mul(Nn[a], wa), mul(Nn[b], wb)), mul(Nn[c], wc)));
      const s = T.cast(p[0] + n[0] * 4, p[1] + n[1] * 4, p[2] + n[2] * 4, -n[0], -n[1], -n[2], 9, false, 1), h = T.hit; let w = p, g = n;
      if (s < Infinity) { const f = h.t * 3, k = 1 - h.u - h.v, get = (X, c_) => X[raw.F[f] * 3 + c_] * k + X[raw.F[f + 1] * 3 + c_] * h.u + X[raw.F[f + 2] * 3 + c_] * h.v; w = [get(raw.P, 0), get(raw.P, 1), get(raw.P, 2)]; g = norm([get(Nf, 0), get(Nf, 1), get(Nf, 2)]); if (dot(g, n) < -0.1) g = n; }
      const bend = (h_, by) => { const v = slope(h_, w), al = dot(v, g); return mul(sub(v, mul(g, al)), -by); }, f1 = norm(add(g, bend(young, 1))), f2 = bend(old, 1), [tx, bx] = level(n), d1 = sub(f1, n);
      form.set([q8(dot(d1, tx)), q8(dot(d1, bx)), q8(dot(f2, tx)), q8(dot(f2, bx))], i * 4);
      const j = Math.floor(y / k2) * SKIN + Math.floor(x / k2); if (had[j] === 2 || (had[j] && !inside)) continue; had[j] = inside ? 2 : 1;
      const [ta, ba] = level(g), o = add(w, mul(g, 1.5)); let open = 0; for (const v of D) { const d = add(add(mul(ta, v[0]), mul(ba, v[1])), mul(g, v[2])), l = Tm.cast(o[0], o[1], o[2], d[0], d[1], d[2], 130, false); open += l === Infinity ? 1 : Math.pow(l / 130, 0.75) * 0.75; }
      const st = stain(w, paint); skin.set([st[0], open / D.length, st[1], st[2]], j * 4);
    }
  }
  // a little farther than the edge, so that nothing foreign shines in where the picture is made smaller
  const spread = (img, size, c, rounds) => { for (let r = 0; r < rounds; r++) { const n = c.slice(); for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const i = y * size + x; if (c[i]) continue; let m = 0; const s = [0, 0, 0, 0]; for (const j of [i - 1, i + 1, i - size, i + size]) if (c[j]) { m++; for (let k = 0; k < 4; k++) s[k] += img[j * 4 + k]; } if (m) { for (let k = 0; k < 4; k++) img[i * 4 + k] = s[k] / m; n[i] = 1; } } c.set(n); } };
  for (let i = 0; i < SKIN * SKIN; i++) if (!had[i]) skin.set([0.4, 0.8, 0, 0.5], i * 4); spread(form, FORM, cover, 5); spread(skin, SKIN, had, 4);

  // the thin net for far off: every triangle looks up its place in the piece of the near one that lies nearest
  const chartOf = new Int32Array(near.F.length / 3).fill(-1), byV = Array.from({ length: near.P.length / 3 }, () => []); near.F.forEach((v, i) => byV[v].push(Math.floor(i / 3))); let charts = 0;
  for (let t = 0; t < chartOf.length; t++) { if (chartOf[t] >= 0) continue; const list = [t]; chartOf[t] = charts; for (const u of list) for (let k = 0; k < 3; k++) for (const o of byV[near.F[u * 3 + k]]) if (chartOf[o] < 0) { chartOf[o] = charts; list.push(o); } charts++; }
  const Tn = N.tree(near.P, near.F), nf = normals(few.P, few.F), farP = [], farF = [], farUv = [], seen = new Map();
  const at = (t, p) => { const V = (k) => [near.P[near.F[t * 3 + k] * 3], near.P[near.F[t * 3 + k] * 3 + 1], near.P[near.F[t * 3 + k] * 3 + 2]], A = V(0), e1 = sub(V(1), A), e2 = sub(V(2), A), d = sub(p, A), a11 = dot(e1, e1), a12 = dot(e1, e2), a22 = dot(e2, e2), b1 = dot(d, e1), b2 = dot(d, e2), q = a11 * a22 - a12 * a12 || 1; return [(b1 * a22 - b2 * a12) / q, (b2 * a11 - b1 * a12) / q, len(sub(p, A))]; };
  for (let t = 0; t < few.F.length; t += 3) {
    const v3 = [0, 1, 2].map((k) => few.F[t + k]), P3 = v3.map((v) => [few.P[v * 3], few.P[v * 3 + 1], few.P[v * 3 + 2]]), m = mul(add(add(P3[0], P3[1]), P3[2]), 1 / 3), n = norm(cross(sub(P3[1], P3[0]), sub(P3[2], P3[0]))), s = Tn.cast(m[0] + n[0] * 14, m[1] + n[1] * 14, m[2] + n[2] * 14, -n[0], -n[1], -n[2], 30, false, 1), ch = s < Infinity ? chartOf[Tn.hit.t] : 0;
    v3.forEach((v, k) => { const key = v + ':' + ch; let i = seen.get(key); if (i === undefined) { i = farP.length / 3; seen.set(key, i); let best = null, bd = 1e9; for (let u = 0; u < chartOf.length; u++) { if (chartOf[u] !== ch) continue; const q = at(u, P3[k]), a = clamp(q[0], 0, 1), b = clamp(q[1], 0, 1 - a), V = (j) => [near.P[near.F[u * 3 + j] * 3], near.P[near.F[u * 3 + j] * 3 + 1], near.P[near.F[u * 3 + j] * 3 + 2]], e = len(sub(P3[k], add(V(0), add(mul(sub(V(1), V(0)), a), mul(sub(V(2), V(0)), b))))); if (e < bd) { bd = e; best = [u, a, b]; } } const [u, a, b] = best, g = (j, c) => near.uv[near.F[u * 3 + j] * 2 + c]; farP.push(...P3[k]); for (const c of [0, 1]) farUv.push(g(0, c) + (g(1, c) - g(0, c)) * a + (g(2, c) - g(0, c)) * b); } farF.push(i); });
  }
  void nf; const weld = new Map(), farWeld = Int32Array.from({ length: farP.length / 3 }, (_, i) => { const key = farP.slice(i * 3, i * 3 + 3).join(); if (!weld.has(key)) weld.set(key, weld.size); return weld.get(key); });
  say('near ' + near.F.length / 3 + ' triangles, ' + near.P.length / 3 + ' points; far ' + farF.length / 3 + ', ' + farP.length / 3);
  // neighbours follow each other, for the card and for the packing
  const tidy = (n) => { const { F, back } = ordered({ F: Array.from(n.F), count: n.P.length / 3 }), take = (X, s) => { const o = new X.constructor(back.length * s); back.forEach((v, i) => { for (let k = 0; k < s; k++) o[i * s + k] = X[v * s + k]; }); return o; }, w = take(n.weld, 1), first = new Map(); w.forEach((v, i) => { if (!first.has(v)) first.set(v, i); }); return { P: take(n.P, 3), F: Int32Array.from(F), uv: take(n.uv, 2), weld: w.map((v) => first.get(v)) }; };
  return { near: withEyes(tidy(near), 7), far: withEyes(tidy({ P: Float64Array.from(farP), F: Int32Array.from(farF), uv: Float64Array.from(farUv), weld: farWeld }), 3), pictures: plain ? null : { form: webp(form, FORM, quick ? 60 : 82), skin: webp(skin, SKIN, quick ? 60 : 84) } };
}
/* Four values a texel as four grey pictures in one, twice as wide and high: colour would be blurred, grey is not. */
function webp(img, size, quality) {
  const w = size * 2, px = Buffer.alloc(w * w); for (let c = 0; c < 4; c++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) px[(y + (c >> 1) * size) * w + x + (c & 1) * size] = Math.round(clamp(img[(y * size + x) * 4 + c], 0, 1) * 255);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folk-')), raw = path.join(dir, 'a.gray'), out = path.join(dir, 'a.webp'); fs.writeFileSync(raw, px);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'gray', '-s', w + 'x' + w, '-i', raw, '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6', out], { stdio: 'inherit', timeout: 120000 });
  const b = fs.readFileSync(out).toString('base64'); fs.unlinkSync(raw); fs.unlinkSync(out); fs.rmdirSync(dir); return b;
}

// ---- Somebody's own head -----------------------------------------------------------------------------------------
/* f: man, age 0 to 1, and round 1: w (width), jaw, chin (length), nose [length, width, bridge -1..1], lips, eye (size), mouth
 * (width); round 0: long, brow, fat, thin, cheek, fore (how far the forehead falls back), tip, bent, ear, neck, tilt (of
 * the brows and lids), one (how unlike his two sides are). base: the pit of the neck in the head's axes, metres. */
const faceOf = (o) => { const man = o.man !== false, age = o.age === undefined ? 0.3 : o.age; return Object.assign({ w: 1, jaw: 1, chin: 1, nose: [1, 1, 0], lips: 1, brow: man ? 0.5 : 0, fat: 0.3 }, o.face, { man, age }); };
function shape(f, base) {
  const [nl, nw, nb] = f.nose, get = (k) => f[k] || 0, age = f.age, W = f.man ? 0 : 1, [bx, by, bz] = base.map((v) => v * 1000), eye = (f.eye || 1) * (1 + 0.07 * W), fat = get('fat'), thin = get('thin'), long = get('long'), cheek = get('cheek'), one = get('one');
  const brow = (f.man ? f.brow : f.brow * 0.5 - 0.12) - 1, jaw = f.jaw * (1 - 0.15 * W) - 1, chin = f.chin * (1 - 0.065 * W) - 1, wing = nw * (1 - 0.18 * W) - 1, nose = nl * (1 - 0.10 * W) - 1, lips = f.lips * (1 - 0.28 * age) * (1 + 0.14 * W) - 1, mouth = (f.mouth || 1) * (1 - 0.05 * W) - 1, thick = (f.neck || 1) * (0.93 - 0.13 * W) * (1 + 0.12 * fat - 0.06 * thin);
  const move = (q, still) => { // still: what moves an eyeball, without the size of the eye
    const x0 = q[0], a = Math.abs(x0), e = x0 < 0 ? -1 : 1, y0 = q[1], z0 = q[2], B = (c, r) => bell(q, c, r), front = smooth(40, 75, z0); let a1 = a, y = y0, z = z0, x = 0;
    // the ridge over the eyes, the forehead over it, how deep the root of the nose lies
    const ridge = B([27, 27, 104], [38, 15, 24]); z += brow * 7.0 * ridge; y -= brow * -2.5 * B([30, 24, 100], [30, 12, 24]); z += brow * 2.5 * B([0, 12, 103], [14, 14, 16]);
    z += 3.5 * W * B([0, 60, 90], [44, 24, 30]) - get('fore') * 11 * smooth(20, 95, y0) * smooth(0, 60, z0); a1 *= 1 + 0.02 * W * smooth(30, 60, y0);
    // the nose: longer from its root, the lip under it gives way; bridge, tip, wings, bent
    const root = smooth(12, -6, y0) * smooth(30, 17, a) * smooth(78, 92, z0), under = y0 > -55 ? 1 : smooth(-72, -55, y0), n = root * under; y += (Math.max(y0, -55) - 4) * (nose + 0.05 * age) * n; a1 *= 1 + wing * 1.1 * smooth(-12, -40, y0) * smooth(26, 18, a) * under * smooth(80, 92, z0);
    z += nb * 6.0 * B([0, -12, 104], [10, 14, 18]) + (nose * 34 - 1.5 * W) * B([0, -40, 112], [14, 13, 18]); y += (get('tip') * 4.0 - 2.2 * age + 1.2 * W) * B([0, -43, 112], [14, 12, 16]); x += get('bent') * 4.2 * Math.sin(clamp((y0 + 50) / 58, 0, 1) * Math.PI) * smooth(22, 8, a) * smooth(84, 96, z0);
    // cheekbones, the hollow under them, jaw, chin
    const cb = B([54, -20, 66], [18, 14, 28]); a1 += (cheek * 4.0 + 1.6 * thin - 1.5 * W) * cb; z += cheek * 2.5 * cb;
    const low = smooth(-25, -82, y0) * smooth(100, 40, z0) * smooth(-45, 0, z0); a1 *= 1 + jaw * 1.05 * low; a1 *= 1 - 0.20 * W * smooth(-80, -112, y0) * smooth(50, 80, z0); y -= Math.max(0, nose) * 34 * smooth(-45, -68, y0) * smooth(-150, -125, y0) * smooth(20, 66, z0); y -= chin * 105 * smooth(-74, -112, y0) * smooth(-150, -125, y0) * smooth(20, 66, z0); z += (chin * 30 - 2.5 * W) * B([0, -106, 98], [26, 18, 26]);
    if (fat) { const g = B([50, -52, 60], [21, 25, 34]); a1 += 9.0 * fat * g; z += 5.0 * fat * g; const u = B([18, -116, 44], [44, 18, 44]); y -= 9 * Math.max(0, fat - 0.25) * u; a1 += 7 * Math.max(0, fat - 0.25) * B([52, -90, 26], [18, 26, 36]); z += 1.6 * fat * B([31, -20, 84], [18, 9, 14]); y -= 1.0 * fat * B([34, 8, 88], [16, 6, 12]); }
    if (thin) { const g = B([50, -48, 62], [15, 21, 28]); a1 -= 6.0 * thin * g; z -= 4.0 * thin * g; a1 -= 3.5 * thin * B([64, 26, 42], [14, 22, 24]); z -= 2.6 * thin * B([31, -16, 86], [15, 8, 12]); }
    // years: what is soft sinks, the eye lies deeper, the lid hangs over it, the ear grows
    if (age > 0.05) { const j = B([42, -95, 52], [16, 15, 28]); a1 += 4.5 * age * j; y -= 6.5 * age * j; y -= 1.9 * age * B([38, 8.5, 87], [15, 5, 12]); z += 2.4 * age * B([31, -11.5, 88], [15, 4.5, 10]) - 2.0 * age * B([31, -19, 87], [14, 5, 12]); a1 -= 3.0 * age * B([63, 26, 44], [13, 22, 22]); z -= 2.4 * age * B([20, 4, 88], [10, 9, 12]); z += 4 * age * smooth(-112, -135, y0) * B([0, -132, 20], [12, 24, 20]); z -= 2.6 * Math.max(0, age - 0.6) * 2.5 * B([0, -72, 96], [24, 15, 16]); }
    if (W) z -= 7 * B([0, -143, 26], [15, 18, 18]); // no apple
    // the mouth
    const ym = -73.8 - 0.0045 * a * a, m = y0 - ym, lw = smooth(34, 22, a) * smooth(70, 84, z0); y += m * lips * 0.9 * Math.exp(-((m / 9.5) ** 2)) * lw; z += lips * 5.5 * Math.exp(-((m / 8) ** 2)) * smooth(26, 10, a) * lw; a1 *= 1 + mouth * Math.exp(-((m / 14) ** 2)) * smooth(80, 86, z0) * smooth(44, 28, a); y += (1.3 + 2.0 * W - 1.6 * age + get('smile') * 1.5) * B([24, -76, 90], [10, 8, 13]);
    y += (get('tilt') - 0.35 - 0.95 * W) * 3.0 * clamp((a - 30) / 14, -1.6, 1.2) * B([26, 17, 94], [24, 12, 22]); y += 2.6 * W * B([32, 23, 98], [24, 9, 20]); y += ((0.5 + 0.9 * W) * (1 - age) - 0.2 * W) * B([31, 6.2, 88], [13, 3.6, 10]);
    // his two sides
    if (one) { x += one * 1.7 * Math.sin(y0 * 0.022 + one * 3) * smooth(40, 80, z0) * smooth(-140, -120, y0); y += one * e * (1.8 * B([28, 16, 100], [22, 11, 18]) - 1.8 * B([22, -75, 94], [11, 8, 14]) + 0.9 * B([31, 0, 82], [18, 12, 18])); a1 += one * e * 2.0 * B([50, -80, 45], [20, 26, 34]); }
    if (!still && eye !== 1) { const d = [a - EYE[0], y0 - EYE[1], z0 - EYE[2]], k = (eye - 1) * smooth(30, 17, len(d)); a1 += d[0] * k; y += d[1] * k; z += d[2] * k; }
    if (a > 64) { const ear = smooth(66, 76, a) * smooth(-62, -40, y0) * smooth(36, 10, y0) * smooth(-50, -30, z0) * smooth(26, 10, z0); a1 += get('ear') * 8 * ear * smooth(8, -26, z0); y += (y0 + 14) * (0.12 * age - 0.08 * W) * ear; if (f.flat) a1 = lerp(a1, Math.min(a1, 66.5 + 0.12 * (a - 66)), smooth(65, 69, a) * smooth(-70, -50, y0) * smooth(40, 20, y0) * smooth(-56, -36, z0) * smooth(30, 14, z0)); } // flat: pressed on by a cap
    // the whole: wide or long, and the neck from the skull to where it stands
    void front; a1 *= f.w * (1 - 0.02 * W); y *= y0 < 0 ? 1 + 0.085 * long : 1 + 0.03 * long;
    const nk = smooth(-62, -112, y0) * (y0 < -128 ? 1 : 1 - smooth(18, 42, z0)); if (nk > 0) { const cz = -29 - 0.05 * (-140 - y0), s = lerp(1, thick, nk); a1 *= s; z = cz + (z - cz) * s; }
    const t = clamp((-66 - y0) / (-66 - by), 0, 1.5) * (y0 < -128 ? 1 : 1 - smooth(20, 66, z0)); return [e * a1 + x + bx * t, y, z + (bz + 33) * t];
  };
  return { move, eyes: [1, -1].map((s) => move([s * EYE[0], EYE[1], EYE[2]], true)), r: EYE_R * eye };
}
/* What is seen of an eyeball: a cap of rows x rows points, 60 degrees to each side; uv: how far from its middle, in radii. */
function cap(rows) {
  const P = [], F = [], uv = []; for (let j = 0; j < rows; j++) for (let i = 0; i < rows; i++) { const u = (i / (rows - 1)) * 2 - 1, v = (j / (rows - 1)) * 2 - 1, a = u * Math.sqrt(1 - v * v / 2) * 0.90, b = v * Math.sqrt(1 - u * u / 2) * 0.90, l = Math.min(1, a * a + b * b), z = Math.sqrt(1 - l), lift = 1 + 0.04 * smooth(0.27, 0.12, l); P.push([a * lift, b * lift, z * lift]); uv.push(a, b); }
  for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < rows; i++) { const a = j * rows + i; F.push(a, a + 1, a + rows + 1, a, a + rows + 1, a + rows); }
  const first = [...new Set(F)]; return { P: first.map((v) => P[v]), F: F.map((v) => first.indexOf(v)), uv: first.flatMap((v) => [uv[v * 2], uv[v * 2 + 1]]) }; // numbered as they come up, as the packing wants it
}
/* The net with both eyes at its end; where on the pictures is for an eye how far from its middle. */
function withEyes(net, rows) {
  const n = net.P.length / 3, c = cap(rows), m = c.P.length, P = new Float64Array((n + 2 * m) * 3), uv = new Float64Array((n + 2 * m) * 2), F = [...net.F]; P.set(net.P); uv.set(net.uv);
  for (const k of [0, 1]) { c.P.forEach((p, i) => { P.set(add([(k ? -1 : 1) * EYE[0], EYE[1], EYE[2]], mul(p, EYE_R)), (n + k * m + i) * 3); uv.set([0.5 + 0.5 * c.uv[i * 2], 0.5 + 0.5 * c.uv[i * 2 + 1]], (n + k * m + i) * 2); }); for (const v of c.F) F.push(v + n + k * m); }
  return { P, uv, F: Int32Array.from(F), weld: Int32Array.from({ length: n + 2 * m }, (_, i) => (i < n ? net.weld[i] : i)), eyes: n };
}
/* Somebody's head on such a net, millimetres in the head's axes. */
function person(net, s) {
  const P = new Float64Array(net.P.length), n = net.eyes, m = (P.length / 3 - n) / 2, get = (i) => [net.P[i * 3], net.P[i * 3 + 1], net.P[i * 3 + 2]]; for (let i = 0; i < n; i++) P.set(s.move(get(i)), i * 3);
  s.eyes.forEach((e, k) => { for (let i = n + k * m; i < n + (k + 1) * m; i++) P.set(add(e, mul(sub(get(i), [(k ? -1 : 1) * EYE[0], EYE[1], EYE[2]]), s.r / EYE_R)), i * 3); }); return P;
}
/* Normals of a net whose points are doubled where it is cut: weld names the points that are one. */
function welded(P, F, weld) {
  const N = new Float64Array(P.length), O = new Float64Array(P.length); for (let t = 0; t < F.length; t += 3) { const [a, b, c] = [F[t] * 3, F[t + 1] * 3, F[t + 2] * 3], n = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); for (const v of [a, b, c]) for (let k = 0; k < 3; k++) N[weld[v / 3] * 3 + k] += n[k]; }
  for (let i = 0; i < weld.length; i++) O.set(norm([N[weld[i] * 3], N[weld[i] * 3 + 1], N[weld[i] * 3 + 2]]), i * 3); return O;
}
/* Somebody's head as a field in metres, for what is worn on it: [how far off, beard, hair of the head] at a place in the
 * head's frame. P: the points of the near net as `person` gives them. */
function skull(net, P) {
  const paint = require('./man_paint.js'), C = 4, lo = [-104, -200, -120], n = [53, 86, 66], total = n[0] * n[1] * n[2], S = [], nn = welded(P, net.F, net.weld), at = (X, v) => [X[v * 3], X[v * 3 + 1], X[v * 3 + 2]];
  for (let t = 0; t < net.F.length; t += 3) { const f = [net.F[t], net.F[t + 1], net.F[t + 2]], p = f.map((v) => at(P, v)), b = f.map((v) => at(net.P, v)), g = f.map((v) => at(nn, v)), m = Math.max(1, Math.ceil(Math.max(len(sub(p[0], p[1])), len(sub(p[1], p[2])), len(sub(p[2], p[0]))) / 4)), at3 = (l, i, j) => add(add(mul(l[0], 1 - (i + j) / m), mul(l[1], i / m)), mul(l[2], j / m)); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) S.push([at3(p, i, j), norm(at3(g, i, j)), at3(b, i, j)]); }
  const near = new Int32Array(total).fill(-1), id = (i, j, k) => i + n[0] * (j + n[1] * k), d2 = (s, i, j, k) => { const p = S[s][0]; return (p[0] - lo[0] - i * C) ** 2 + (p[1] - lo[1] - j * C) ** 2 + (p[2] - lo[2] - k * C) ** 2; }, ask = (s, i, j, k) => { if (s < 0) return; const o = id(i, j, k); if (near[o] < 0 || d2(s, i, j, k) < d2(near[o], i, j, k)) near[o] = s; };
  S.forEach(([p], s) => { const c = p.map((v, a) => Math.floor((v - lo[a]) / C)); for (let q = 0; q < 8; q++) { const i = c[0] + (q & 1), j = c[1] + ((q >> 1) & 1), k = c[2] + (q >> 2); if (i >= 0 && j >= 0 && k >= 0 && i < n[0] && j < n[1] && k < n[2]) ask(s, i, j, k); } });
  for (let round = 0; round < 2; round++) for (const w of [1, -1]) for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) { const i = w > 0 ? a : n[0] - 1 - a, j = w > 0 ? b : n[1] - 1 - b, k = w > 0 ? c : n[2] - 1 - c; for (let q = 0; q < 13; q++) { const di = (q % 3) - 1, dj = (Math.floor(q / 3) % 3) - 1, dk = q < 9 ? -1 : 0; const x = i + di * w, y = j + dj * w, z = k + dk * w; if (x >= 0 && y >= 0 && z >= 0 && x < n[0] && y < n[1] && z < n[2]) ask(near[id(x, y, z)], i, j, k); } }
  // which side is out: from above the crown everything is out that can be reached without coming near the skin (the throat is open below)
  const off = new Uint8Array(total), free = (o, j) => !off[o] && lo[1] + j * C > -174 && d2(near[o], o % n[0], j, Math.floor(o / (n[0] * n[1]))) > 11.5, list = [id(0, n[1] - 1, 0)]; off[list[0]] = 1;
  for (const o of list) { const i = o % n[0], j = Math.floor(o / n[0]) % n[1], k = Math.floor(o / (n[0] * n[1])); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + a, y = j + b, z = k + c; if (x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2]) continue; const q = id(x, y, z); if (free(q, y)) { off[q] = 1; list.push(q); } } }
  const V = new Float32Array(total * 3); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { const o = id(i, j, k), [p, g, b] = S[near[o]], v = [lo[0] + i * C - p[0], lo[1] + j * C - p[1], lo[2] + k * C - p[2]], s = dot(v, g), l = len(v); const deep = lo[1] + j * C <= -174; V[o * 3] = (l < 3.4 || deep ? s : (off[o] ? 1 : -1) * Math.max(l - 1, Math.min(l, Math.abs(s)))) / 1000; const q = [-b[0], b[1], b[2]]; V[o * 3 + 1] = paint.beard(q); V[o * 3 + 2] = paint.scalp(q); }
  const top = n.map((v) => v - 1.001), out = [0, 0, 0];
  return (x, y, z) => {
    const g = [(x * 1000 - lo[0]) / C, (y * 1000 - lo[1]) / C, (z * 1000 - lo[2]) / C]; let far = 0; for (let a = 0; a < 3; a++) { const c = clamp(g[a], 0, top[a]); far += (g[a] - c) ** 2; g[a] = c; } far = Math.sqrt(far) * C / 1000;
    const i = Math.floor(g[0]), j = Math.floor(g[1]), k = Math.floor(g[2]), u = g[0] - i, v = g[1] - j, w = g[2] - k, o = id(i, j, k), X = 1, Y = n[0], Z = n[0] * n[1]; for (let c = 0; c < 3; c++) { const e = (q) => V[(o + q) * 3 + c]; out[c] = ((e(0) * (1 - u) + e(X) * u) * (1 - v) + (e(Y) * (1 - u) + e(X + Y) * u) * v) * (1 - w) + ((e(Z) * (1 - u) + e(X + Z) * u) * (1 - v) + (e(Y + Z) * (1 - u) + e(X + Y + Z) * u) * v) * w; } out[0] += far; return out;
  };
}

module.exports = { template, faceOf, shape, person, skull, welded, webp };
if (require.main === module) { // node look/tools/folk_head.js <folder> [--quick] [--people a,b --turn 0.5]: the pictures, or a plain drawing of these heads
  const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, who = take('--people'), turn = (take('--turn') || '0.45').split(',').map(Number), dir = args[0], t0 = Date.now(); fs.mkdirSync(dir, { recursive: true });
  if (!who) { const t = template(args.includes('--quick'), (s) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s  ' + s)); console.log('pictures', Math.round(t.pictures.form.length / 1024), Math.round(t.pictures.skin.length / 1024), 'KB'); for (const k in t.pictures) fs.writeFileSync(path.join(dir, k + '.webp'), Buffer.from(t.pictures[k], 'base64')); }
  else {
    const { PEOPLE } = require('./folk_list.js'), M = require('./folk_mesh.js'), raw = fine(0.0016), mid = N.thin(raw, 60000, dear), net = args.includes('--rough') ? N.thin(mid, NET.near, dear) : mid, ids = who === 'all' ? PEOPLE.map((p) => p.id) : who.split(','), c = cap(9), per = Math.min(9, ids.length), rows = Math.ceil(ids.length / per) * turn.length, list = [];
    ids.forEach((id, i) => { const o = PEOPLE.find((p) => p.id === id), s = shape(faceOf(o), [0, -0.150, -0.032]), P = person(net, s, 9), n = net.P.length / 3, F = Int32Array.from([...net.F, ...[0, 1].flatMap((k) => c.F.map((v) => v + n + k * c.P.length))]), Nn = normals(P, F), color = new Float64Array(P.length).fill(0.62); for (let v = n; v < P.length / 3; v++) { const q = c.uv, k = (v - n) % c.P.length, r = Math.hypot(q[k * 2], q[k * 2 + 1]); color.fill(r < 0.24 ? 0.02 : r < 0.5 ? 0.2 : 0.8, v * 3, v * 3 + 3); } turn.forEach((a, r) => list.push({ P: P.map((v) => v / 1000), N: Nn, F, color, at: [((i % per) - (per - 1) / 2) * 0.24, (rows - 1 - Math.floor(i / per) * turn.length - r) * 0.34 - (rows - 1) * 0.17 + 0.03, 0], turn: a })); });
    const w = 1800, h = Math.round((w * rows * 0.34) / (per * 0.24)), fov = 9; fs.writeFileSync(path.join(dir, 'heads.png'), M.picture(list, { eye: [0, 0, (rows * 0.17) / Math.tan((fov * Math.PI) / 360)], yaw: 0, pitch: 0, fov, w, h })); console.log(ids.join(' '), ((Date.now() - t0) / 1000).toFixed(1) + ' s', path.join(dir, 'heads.png'));
  }
}
