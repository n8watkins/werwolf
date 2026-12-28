/* The man's hair: thick, dark, wavy, to the nape, with locks that fall into his forehead; a short full beard, brows and
 * lashes. Every strip is a narrow band that carries a dozen hairs (js/man.js draws them); the locks of the head are
 * grown first as a few hundred leading hairs that lie off the skull, and the strips gather round them.
 * Millimetres in the head's own axes (tools/man_head.js). Plain Node, no dependencies. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, dice } = require('./man_shape.js');
const H = require('./man_head.js'), paint = require('./man_paint.js');

function hair(mesh) {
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
  const ROWS = 11, SHORT = 4, long = [], short = [];

  // ---- the head ----
  const guide = (p, i) => {
    const [x, y, z] = p, part = 12 + 6 * noise(z * 0.05, 1, 1), sx = Math.sign(x - part) || 1, n0 = slope(p), front = smooth(38, 74, z) * smooth(36, 56, y), fall = front > 0.35 && rnd() < 0.42, top = smooth(48, 84, y), back = smooth(-30, -62, z), side = (1 - top) * (1 - back);
    const L = fall ? lerp(64, 96, rnd()) : lerp(62, 84, rnd()) + 42 * top + 26 * back * smooth(-60, 40, y) + 14 * side * smooth(0, 50, y) - 26 * smooth(-10, -70, y) - 18 * side * smooth(20, 0, y) * smooth(-10, 20, z), layer = lerp(4, 25, Math.pow(rnd(), 0.8)) * (0.42 + 0.58 * smooth(-50, 60, y)), wave = lerp(2.5, 7.5, rnd()), long_ = lerp(46, 74, rnd()), ph = rnd() * 6.28, curl = rnd() < 0.5 ? 1 : -1;
    let d = norm(add(mul(n0, 0.75), fall ? [sx * 0.2, 0.5, 0.5] : [sx * 0.35 * top, 0.35 * front, -0.45])), q = add(p, mul(n0, -1.2)); const step = L / (ROWS - 1), path = [q];
    for (let s = 1; s < ROWS; s++) {
      const u = s / (ROWS - 1), [cx, cy, cz] = q; let f = fall ? [sx * lerp(0.55, 0.18, u), lerp(0.1, -1, smooth(0.05, 0.45, u)), lerp(0.55, 0.0, u)] : add(add(mul([sx * 0.62, -0.05, -0.72], smooth(45, 85, cy)), mul([sx * 0.12, -0.75, -0.60], (1 - smooth(45, 85, cy)) * smooth(-55, 0, cz))), mul([Math.sign(cx) * -0.08, -1, -0.12], (1 - smooth(45, 85, cy)) * (1 - smooth(-55, 0, cz))));
      f = add(f, [0, -0.55 * u, 0]); d = norm(add(mul(d, 0.50), mul(norm(f), 0.50))); const n = slope(q); let nq = add(q, mul(d, step)); const sideways = norm(cross(n, d)), a = (s * step) / long_ * 6.283 + ph, amp = wave * smooth(0.08, 0.6, u) * (step / long_) * 6.283;
      nq = add(nq, add(mul(sideways, Math.cos(a) * amp * 0.72), mul(n, Math.sin(a) * amp * 0.45 * curl))); const want = layer * smooth(0, 0.34, u) + 0.8, g = gap(nq); if (g < want) nq = add(nq, mul(slope(nq), (want - g) * (g < 0.8 ? 1 : 0.65))); else if (g > want + 5 && !fall) nq = add(nq, mul(slope(nq), -(g - want - 5) * lerp(0.6, 0.25, u)));
      if (fall && nq[1] < 16) nq[2] += 1.5; const e = sub(nq, q); d = norm(e); q = add(q, mul(d, step)); if (gap(q) < 0.8) q = add(q, mul(slope(q), 0.8 - gap(q))); path.push(q);
    }
    return { p, path, tone: 0.3 + 0.7 * rnd(), fall, i };
  };
  const guides = pick(paint.scalp, 380, 7.5).map(guide), roots = pick(paint.scalp, 3000, 1.3);
  for (const p of roots) {
    const near = guides.map((g) => [len(sub(g.p, p)) * (g.fall ? 1.25 : 1), g]).sort((a, b) => a[0] - b[0]).slice(0, 3), g = rnd() < 0.72 ? near[0][1] : near[1][1], off = sub(p, g.p), wild = rnd() < 0.06, cut = lerp(0.80, 1.05, rnd()), spread = lerp(0.25, 0.75, rnd()), w = wild ? 0.5 : lerp(2.0, 3.6, rnd()), r1 = rnd() * 6.28, amp = wild ? 9 : 2.4;
    const row = g.path.map((_, s) => { const u = (s / (ROWS - 1)) * cut, t = Math.min(u * (ROWS - 1), ROWS - 1.001), k = Math.floor(t), c = mix(g.path[k], g.path[k + 1], t - k); let q = add(c, mul(off, lerp(1, spread, smooth(0, 0.8, u)))); q = add(q, [amp * u * Math.sin(r1 + u * 5), amp * u * Math.cos(r1 * 1.7 + u * 4), amp * u * Math.sin(r1 * 2.3 + u * 4.5)]); const d = gap(q); if (s && d < 0.6) q = add(q, mul(slope(q), 0.6 - d)); return [...q, w * (0.55 + 0.45 * smooth(0, 0.25, u)) * (1 - 0.82 * smooth(0.55, 1.0, u))]; });
    long.push({ row, tone: clamp(g.tone * 0.7 + rnd() * 0.3, 0, 1), kind: 0 });
  }

  // ---- beard, brows, lashes ----
  const strip = (p, flow, L, w, lift, kind, tone) => { const n = slope(p); let d = norm(add(mul(flow, 1 - lift), mul(n, lift))), q = add(p, mul(n, -0.5)); const row = [[...q, w]], step = L / (SHORT - 1); for (let s = 1; s < SHORT; s++) { d = norm(add(mul(d, 0.62), mul(flow, 0.38))); q = add(q, mul(d, step)); const g = gap(q); if (g < 0.5 && kind < 3) q = add(q, mul(slope(q), 0.5 - g)); row.push([...q, w * (1 - 0.75 * (s / (SHORT - 1)) ** 2)]); } short.push({ row, tone, kind }); };
  for (const p of pick(paint.beard, 3000, 1.15)) {
    const [x, y, z] = p, a = Math.abs(x), e = Math.sign(x) || 1, lipTop = y > -68 && z > 82 && a < 30, chin = smooth(-84, -112, y) * smooth(60, 90, z), jit = () => (rnd() - 0.5) * 0.5;
    const flow = norm(add(lipTop ? [e * lerp(0.45, 0.9, smooth(2, 20, a)), -0.75, 0.15] : [x * 0.004, -0.92, 0.10 + 0.30 * chin + 0.12 * smooth(30, 70, z)], [jit(), jit() * 0.6, jit()])), L = lipTop ? lerp(7, 10.5, rnd()) : lerp(6.5, 10, rnd()) + 6.5 * chin - 2.5 * smooth(-60, -25, y);
    strip(p, flow, L, lerp(0.8, 1.35, rnd()), lipTop ? 0.30 : 0.42, 1, clamp(0.35 + 0.65 * rnd() + (chin ? 0.05 : 0), 0, 1));
  }
  for (const p of pick(paint.brow, 420, 0.7)) { const a = Math.abs(p[0]), e = Math.sign(p[0]), in_ = smooth(20, 9, a); strip(p, norm([e * (1 - 0.6 * in_), lerp(-0.18, 0.75, in_) + (17.5 - p[1]) * 0.06, 0.05 + (rnd() - 0.5) * 0.3]), lerp(6.5, 9.5, rnd()), lerp(0.55, 0.95, rnd()), 0.30, 2, rnd() * 0.6); }
  for (const e of [1, -1]) for (const [n, up] of [[34, 1], [20, 0]]) for (let i = 0; i < n; i++) {
    const a = lerp(18.5, 45, (i + rnd() * 0.6) / n), [hi, lo] = H.lidLines(a), y = up ? hi + 0.1 : lo - 0.1, dx = a - H.EYE[0], z = H.EYE[2] + Math.sqrt(Math.max(1, 13.6 ** 2 - dx * dx - y * y)) + 0.1, out = (a - 31) / 14, L = up ? lerp(6, 8.5, rnd()) : lerp(3, 4.6, rnd()); let d = norm([e * out * 0.5, up ? -0.18 : -0.35, 1]), q = [e * a, y, z]; const row = [[...q, up ? 0.55 : 0.35]]; for (let s = 1; s < SHORT; s++) { q = add(q, mul(d, L / (SHORT - 1))); d = norm(add(d, [0, up ? 0.42 : -0.1, 0])); row.push([...q, (up ? 0.5 : 0.3) * (1 - 0.8 * s / (SHORT - 1))]); } short.push({ row, tone: 0.1, kind: e > 0 ? 3 : 4 });
  }
  const sets = [[long, ROWS], [short, SHORT]].map(([list, rows]) => { const data = new Int16Array(list.length * rows * 4), look = new Uint8Array(list.length * 4); list.forEach((s, i) => { s.row.forEach((r, j) => { for (let k = 0; k < 4; k++) data[(i * rows + j) * 4 + k] = Math.round(r[k] * 100); }); look[i * 4] = Math.round(s.tone * 255); look[i * 4 + 1] = s.kind; look[i * 4 + 2] = Math.floor(rnd() * 256); }); return { rows, strips: list.length, data, look }; });
  void dot; return sets;
}
module.exports = { hair };
