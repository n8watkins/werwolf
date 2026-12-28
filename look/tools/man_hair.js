/* The man's hair: thick, dark, wavy, to the nape, with locks that fall into his forehead; a short full beard, brows and
 * lashes. Every strip is a narrow band that carries a dozen hairs (js/man.js draws them); the locks of the head are
 * grown first as a few hundred leading hairs that lie off the skull, and the strips gather round them.
 * Millimetres in the head's own axes (tools/man_head.js). Plain Node, no dependencies. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, dice } = require('./man_shape.js');
const H = require('./man_head.js'), G = require('./man_hand.js'), paint = require('./man_paint.js');

function hair(mesh, arms) {
  const rnd = dice(41), form = H.head(), gap = (p) => { const q = H.uneven(p[0], p[1], p[2]); return form.d(Math.abs(q[0]), q[1], q[2]); }, slope = (p) => { const e = 0.6, d = gap(p); return norm([gap([p[0] + e, p[1], p[2]]) - d, gap([p[0], p[1] + e, p[2]]) - d, gap([p[0], p[1], p[2] + e]) - d]); };
  // places on the skin, evenly by surface
  const nt = mesh.F.length / 3, V = (i) => H.into(mesh.P[i * 3], mesh.P[i * 3 + 1], mesh.P[i * 3 + 2]), sum = new Float64Array(nt + 1), tri = (t) => [V(mesh.F[t * 3]), V(mesh.F[t * 3 + 1]), V(mesh.F[t * 3 + 2])];
  const pick = (grow, count, apart) => {
    for (let t = 0; t < nt; t++) { const [a, b, c] = tri(t), g = grow([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]); sum[t + 1] = sum[t] + (g > 0.05 ? g * len(cross(sub(b, a), sub(c, a))) : 0); }
    const o = [], cell = new Map(), key = (p) => p.map((v) => Math.floor(v / (apart || 1))).join(); let tries = 0;
    while (o.length < count && tries++ < count * 30) {
      const r = rnd() * sum[nt]; let lo = 0, hi = nt; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= r) lo = m; else hi = m; } const [a, b, c] = tri(lo); let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const p = add(a, add(mul(sub(b, a), u), mul(sub(c, a), v)));
      if (apart) { const k = p.map((q) => Math.floor(q / apart)); let bad = false; for (let x = -1; x < 2 && !bad; x++) for (let y = -1; y < 2 && !bad; y++) for (let z = -1; z < 2 && !bad; z++) for (const q of cell.get([k[0] + x, k[1] + y, k[2] + z].join()) || []) if (len(sub(p, q)) < apart) { bad = true; break; } if (bad) continue; const kk = key(p); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push(p); }
      o.push(p);
    }
    return o;
  };
  const ROWS = 14, SHORT = 4, long = [], short = [];

  // ---- the head ----
  const guide = (p, i) => {
    const [x, y, z] = p, part = 12 + 6 * noise(z * 0.05, 1, 1), sx = (Math.sign(x - part + (rnd() - 0.5) * 26 * smooth(70, 100, y)) || 1) * lerp(1.3 * rnd() - 0.4, 1, smooth(3, 22, Math.abs(x - part))), n0 = slope(p), front = smooth(38, 74, z) * smooth(36, 56, y), fall = front > 0.12 && rnd() < 0.62, top = smooth(48, 84, y), back = smooth(-30, -62, z), side = (1 - top) * (1 - back);
    const L = fall ? lerp(66, 122, Math.pow(rnd(), 1.3)) : lerp(62, 84, rnd()) + 42 * top + 26 * back * smooth(-60, 40, y) + 14 * side * smooth(0, 50, y) + 48 * smooth(20, -60, y) * smooth(0, -30, z) - 18 * side * smooth(20, 0, y) * smooth(-10, 20, z), layer = lerp(2.5, 18, Math.pow(rnd(), 0.9)) * (0.34 + 0.66 * smooth(-10, 82, y)) * lerp(1, 0.62, smooth(38, 62, Math.abs(x)) * smooth(-75, -45, z)), curly = smooth(-15, -55, z) * smooth(50, -10, y), wave = fall ? lerp(3, 7.5, rnd()) : lerp(3.5, 9.5, rnd()), long_ = lerp(48, 82, rnd()) * lerp(1, 0.68, curly), ph = rnd() * 6.28, curl = rnd() < 0.5 ? 1 : -1, aside = lerp(0.12, 0.85, rnd()), flick = rnd() < 0.62 * smooth(-5, -40, z) + 0.14 ? lerp(0.3, 1.0, rnd()) : 0; // short waves in the nape, where it reaches the collar
    let d = norm(add(mul(n0, 0.75), fall ? [sx * 0.45, 0.55, 0.5] : [sx * 0.35 * top, 0.35 * front, -0.45])), q = add(p, mul(n0, -1.2)); const step = L / (ROWS - 1), path = [q];
    for (let s = 1; s < ROWS; s++) {
      const u = s / (ROWS - 1), [cx, cy, cz] = q; let f = fall ? [sx * aside * lerp(1, 0.25, smooth(0.1, 0.7, u)), lerp(0.1, -1, smooth(0.05, 0.42, u)), lerp(0.5, -0.05, u)] : add(add(mul([sx * 0.62, -0.05, -0.72], smooth(45, 85, cy)), mul(mix([sx * 0.12, -0.75, -0.60], [sx * 0.16, -0.36, -1.0], smooth(-22, 12, cz)), (1 - smooth(45, 85, cy)) * smooth(-55, 0, cz))), mul([Math.sign(cx) * -0.08, -1, -0.12], (1 - smooth(45, 85, cy)) * (1 - smooth(-55, 0, cz))));
      const over = smooth(-38, -78, cz) * smooth(-20, 40, cy); f = add(f, [0, -0.55 * u - 1.1 * over, 0.30 * over]); /* over the back of the head it falls */ if (!fall && flick) f = add(f, mul(slope(q), flick * smooth(0.62, 1, u))); d = norm(add(mul(d, 0.50), mul(norm(f), 0.50))); const n = slope(q); let nq = add(q, mul(d, step)); const sideways = norm(cross(n, d)), a = (s * step) / long_ * 6.283 + ph, amp = wave * smooth(0.05, 0.5, u) * (1 + 0.5 * u) * (step / long_) * 6.283;
      nq = add(nq, add(mul(sideways, Math.cos(a) * amp * 0.72), mul(n, Math.sin(a) * amp * 0.45 * curl))); const want = layer * smooth(0, 0.34, u) + 0.8 + 21 * smooth(-122, -150, nq[1]) * smooth(30, 0, nq[2]), g = gap(nq); // below, it lies on his collar if (g < want) nq = add(nq, mul(slope(nq), (want - g) * (g < 0.8 ? 1 : 0.65))); else if (g > want + 5 && !fall) nq = add(nq, mul(slope(nq), -(g - want - 5) * lerp(0.65, 0.42, u)));
      if (fall && nq[1] < 16) nq[2] += 1.5; const e = sub(nq, q); d = norm(e); q = add(q, mul(d, step)); if (gap(q) < 0.8) q = add(q, mul(slope(q), 0.8 - gap(q))); path.push(q);
    }
    return { p, path, tone: 0.3 + 0.7 * rnd(), fall, i, deep: fall ? 0 : clamp(1 - (layer - 2) / 19, 0, 1) };
  };
  const onEar = (q) => Math.abs(q[0]) > 62 && ((q[2] + 7) / 20) ** 2 + ((q[1] + 14) / 27) ** 2 < 1, inFace = (q) => q[2] > 42 && Math.abs(q[0]) < 63 && q[1] < 4 && q[1] > -90;
  const guides = pick(paint.scalp, 520, 6.2).map(guide), roots = pick(paint.scalp, 6000, 0.9);
  for (const p of roots) {
    const near = guides.map((g) => [len(sub(g.p, p)) * (g.fall ? 1.25 : 1), g]).sort((a, b) => a[0] - b[0]).slice(0, 3), g = rnd() < 0.72 ? near[0][1] : near[1][1], off = sub(p, g.p), wild = rnd() < 0.13, cut = lerp(0.78, 1.06, rnd()), spread = lerp(0.12, 0.62, rnd()), w = (wild ? lerp(0.35, 0.6, rnd()) : lerp(0.8, 1.7, rnd())) * lerp(0.4, 1, smooth(0.2, 0.95, paint.scalp(p))), r1 = rnd() * 6.28, amp = wild ? lerp(4, 8, rnd()) : 1.6, turns = wild ? lerp(6, 10, rnd()) : 5;
    const grow = (cut) => g.path.map((_, s) => { const u = (s / (ROWS - 1)) * cut, t = Math.min(u * (ROWS - 1), ROWS - 1.001), k = Math.floor(t), c = mix(g.path[k], g.path[k + 1], t - k); let q = add(c, mul(off, lerp(1, spread, smooth(0, 0.8, u)))); q = add(q, [amp * u * Math.sin(r1 + u * turns), amp * u * Math.cos(r1 * 1.7 + u * turns * 0.8), amp * u * Math.sin(r1 * 2.3 + u * turns * 0.9)]); const d = gap(q); if (s && d < 0.6) q = add(q, mul(slope(q), 0.6 - d)); return [...q, w * (0.55 + 0.45 * smooth(0, 0.25, u)) * (1 - 0.82 * smooth(0.55, 1.0, u))]; });
    const bad = (q) => inFace(q) || onEar(q); let row = grow(cut), k = cut; for (let i = 0; i < 6; i++) { const at = row.findIndex(bad); if (at < 0) break; k *= Math.max(0.2, (at - 1.2) / (ROWS - 1)); row = grow(k); } if (k < 0.45 * cut || row.some(bad) || (p[2] > 12 && p[1] < 16)) continue; // no lock lies over his eyes or his cheek, few over his ears
    long.push({ row, tone: clamp(g.tone * 0.6 + rnd() * 0.4, 0, 1), kind: 0, deep: wild ? 0 : g.deep });
  }

  // ---- beard, brows, lashes ----
  const strip = (p, flow, L, w, lift, kind, tone, deep) => { const n = slope(p); let d = norm(add(mul(flow, 1 - lift), mul(n, lift))), q = add(p, mul(n, -0.5)); const row = [[...q, w]], step = L / (SHORT - 1); for (let s = 1; s < SHORT; s++) { d = norm(add(mul(d, 0.62), mul(flow, 0.38))); q = add(q, mul(d, step)); const g = gap(q); if (g < 0.5 && kind < 3) q = add(q, mul(slope(q), 0.5 - g)); row.push([...q, w * (1 - 0.75 * (s / (SHORT - 1)) ** 2)]); } short.push({ row, tone, kind, deep: deep || 0 }); };
  // short hairs where the hair of the head begins: at the temples, over the forehead, in the nape
  for (const p of pick((q) => { const s = paint.scalp(q); return s < 0.12 || onEar(q) ? 0 : 4 * s * (1.12 - s); }, 1500, 0.8)) { const s = paint.scalp(p), [, y, z] = p, front = smooth(30, 48, y) * smooth(20, 50, z), nape = Math.max(smooth(-20, -50, y) * smooth(10, -10, z), 0.9 * smooth(26, 8, y) * smooth(5, 18, z)), flow = norm(add(mix(mix([0, -0.55, -0.80], [Math.sign(p[0]) * 0.35, 0.45, -0.55], front), [0, -1, -0.10], nape), [(rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.5])); strip(p, flow, lerp(4, 13, rnd()) * lerp(0.5, 1.1, s), lerp(0.35, 0.8, rnd()) * lerp(0.6, 1, s), lerp(0.05, 0.16, rnd()), s > 0.6 ? 0 : 1, rnd() * 0.8, 1 - s); }
  for (const p of pick(paint.beard, 8600, 0.68)) {
    const [x, y, z] = p, a = Math.abs(x), e = Math.sign(x) || 1, lipTop = y > -68 && z > 82 && a < 30, chin = smooth(-84, -112, y) * smooth(50, 90, z), jaw = smooth(-50, -95, y), few = smooth(0.1, 0.95, paint.beard(p)), jit = () => (rnd() - 0.5) * lerp(1.3, 0.85, few), under = smooth(-92, -112, y);
    const flow = norm(add(lipTop ? [e * lerp(0.45, 0.9, smooth(2, 20, a)), -0.75, 0.15] : [x * 0.004, -0.92 + 0.35 * under, 0.10 + 0.30 * chin + 0.12 * smooth(30, 70, z) - 0.75 * under], [jit(), jit() * 0.6, jit()])), L = (lipTop ? lerp(5.5, 9, rnd()) : lerp(4.5, 9, rnd()) + 3.5 * chin * (1 - under) + 1.5 * jaw) * lerp(0.22, 1, few);
    strip(p, flow, L, lerp(0.45, 0.85, rnd()) * lerp(0.55, 1, few), (lipTop ? 0.22 : lerp(0.12, 0.34, rnd()) + 0.10 * chin) * (1 - 0.6 * under), 1, rnd(), 1 - few);
  }
  for (const p of pick(paint.brow, 520, 0.45)) { const a = Math.abs(p[0]), e = Math.sign(p[0]), in_ = smooth(20, 9, a); strip(p, norm([e * (1 - 0.6 * in_), (paint.browLine(a + 2) - paint.browLine(a - 2)) / 4 + 0.62 * in_ + (paint.browLine(a) - p[1]) * 0.06, -0.25 * smooth(30, 55, a) + (rnd() - 0.5) * 0.3]), lerp(4.5, 8.5, rnd()) * lerp(0.55, 1, paint.brow(p)), lerp(0.32, 0.65, rnd()), 0.10, 2, rnd(), 1 - paint.brow(p)); }
  for (const e of [1, -1]) for (const [n, up] of [[34, 1], [20, 0]]) for (let i = 0; i < n; i++) {
    const a = lerp(18.5, 45, (i + rnd() * 0.6) / n), [hi, lo] = H.lidLines(a), y = up ? hi + 0.1 : lo - 0.1, dx = a - H.EYE[0], z = H.EYE[2] + Math.sqrt(Math.max(1, 13.6 ** 2 - dx * dx - y * y)) + 0.1, out = (a - 31) / 14, L = up ? lerp(6, 8.5, rnd()) : lerp(3, 4.6, rnd()); let d = norm([e * out * 0.5, up ? -0.18 : -0.35, 1]), q = [e * a, y, z]; const row = [[...q, up ? 0.20 : 0.12]]; for (let s = 1; s < SHORT; s++) { q = add(q, mul(d, L / (SHORT - 1))); d = norm(add(d, [0, up ? 0.42 : -0.1, 0])); row.push([...q, (up ? 0.17 : 0.10) * (1 - 0.8 * s / (SHORT - 1))]); } short.push({ row, tone: 0.1, kind: e > 0 ? 3 : 4, deep: 0 });
  }
  // ---- the forearms: sparse hairs on their outer side, lying toward the hand and the little finger ----
  const arm = []; (arms || []).forEach((m, side) => {
    const nt_ = m.F.length / 3, P = (i) => [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]], into = (p) => G.into(Math.abs(p[0]), p[1], p[2]), s = new Float64Array(nt_ + 1), e = side ? -1 : 1;
    for (let t = 0; t < nt_; t++) { const [a, b, c] = [0, 1, 2].map((k) => P(m.F[t * 3 + k])), q = into(a), g = (0.12 + 0.88 * smooth(-12, 14, q[2])) * smooth(8, -50, q[0]) * smooth(-236, -205, q[0]) + 0.10 * smooth(4, 12, q[2]) * smooth(60, 20, q[0]) * smooth(-20, 5, q[0]); s[t + 1] = s[t] + g * len(cross(sub(b, a), sub(c, a))); }
    const rows = [0, 1, 2].map((k) => { const o = into([0.4, 1, 0]), d = [0.4, 1, 0]; d[k] += 0.1; return sub(into(d), o).map((v) => v / 100); }), world = (d) => [dot(rows[0], d) * e, dot(rows[1], d), dot(rows[2], d)]; // from the hand's own axes to his
    for (let i = 0; i < 1100; i++) {
      const r = rnd() * s[nt_]; let lo = 0, hi = nt_; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (s[k] <= r) lo = k; else hi = k; } const [a, b, c] = [0, 1, 2].map((k) => P(m.F[lo * 3 + k])); let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const n = norm(cross(sub(b, a), sub(c, a)));
      let q = add(a, add(mul(sub(b, a), u), mul(sub(c, a), v))), d = norm(add(world([0.8, -0.45 + (rnd() - 0.5) * 0.7, 0]), mul(n, 0.30))); q = sub(q, mul(n, 0.0004)); const L = lerp(0.006, 0.014, rnd()), w = lerp(0.00008, 0.00016, rnd()), row = [[...q, w]]; for (let j = 1; j < SHORT; j++) { q = add(q, mul(d, L / (SHORT - 1))); d = norm(sub(d, mul(n, 0.16))); row.push([...q, w]); }
      arm.push({ row: row.map(([x, y, z, k]) => [x, y - 1.05, -z, k]), tone: rnd(), kind: side ? 6 : 5, deep: 0 });
    }
  });
  for (const l of [long, short]) l.sort((a, b) => Math.floor(a.row[0][1] / 6) - Math.floor(b.row[0][1] / 6) || a.row[0][0] - b.row[0][0]); // neighbours together: fewer bytes
  const sets = [[long, ROWS, 20, { unit: 5e-5 }], [short, SHORT, 50, { unit: 2e-5 }], [arm, SHORT, 50000, { at: [0, 1.05, 0], unit: 2e-5 }]].map(([list, rows, fine, more]) => { const data = new Int16Array(list.length * rows * 4), look = new Uint8Array(list.length * 4); list.forEach((s, i) => { s.row.forEach((r, j) => { for (let k = 0; k < 4; k++) data[(i * rows + j) * 4 + k] = Math.round(r[k] * fine); }); look[i * 4] = Math.round(s.tone * 255); look[i * 4 + 1] = s.kind; look[i * 4 + 2] = Math.floor(rnd() * 256); look[i * 4 + 3] = Math.round((s.deep || 0) * 255); }); return { rows, strips: list.length, data, look, ...more }; });
  void dot; return sets;
}
module.exports = { hair };
