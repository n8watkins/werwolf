/* What stands about in the yards of the town in the new look: hay, stacks of logs, crates, sheds, pens, kitchen gardens, bushes and the grass of the greens.
 * Only how it looks. Where it stands, how big it is and what he can do with it is in js/city.js, and every shape here stays on the block that carries him.
 * Boards, the ends of logs and loose straw are painted by yard() in the program of the ground, not built: a face says with a mark in its glow what it is made of (MARK), and costs no more than a plain one.
 * Straw, grass and leaves that stick out are cards, as in js/country.js. With ?look=old there is no WW.yards, and js/draw.js builds the plain blocks. */
(function (root) {
  const WW = (root.WW = root.WW || {}); WW.yards = null; const LAND = WW.country; if (!LAND) return;
  const { max, min, hypot, abs, cos, sin, sqrt, round, asin, PI } = Math, clamp = (v, a, b) => min(b, max(a, v)), TAU = PI * 2, H = (l) => l.map(WW.hex), { TILE, HUE } = LAND, dim = (c, k) => WW.dim(c, k), lerp = (a, b, t) => a + (b - a) * t;
  /* On wood (surface 10): boards that stand, boards that lie, the ends of logs, a stack from the side, the bark of one log. On straw (surface 3): loose, or laid on a roof. */
  const MARK = { stand: 1 / 64, lie: 2 / 64, ends: 3 / 64, rolls: 4 / 64, bark: 5 / 64, loose: 1 / 64, thatch: 2 / 64 };
  const NEW = WW.hex('#9c8a5c'), OLD = WW.hex('#74684a'), DEEP = WW.hex('#1a1612'), WOOD = H(['#7d6a52', '#6f604c', '#87735a', '#756a5a']), CUT = H(['#9a8160', '#86704f', '#7b6a52']), RIND = WW.hex('#5b4c3b'), SACK = H(['#857a66', '#746a58', '#6d705f']), OAK = WW.hex('#4d3c2c'), EARTH = H(['#3c3024', '#463828']), LEAVES = H(['#4c5636', '#5b6140', '#3f4c36', '#5a4b4e']);
  const dice = (p, k) => WW.dice((abs(round(p.x * 13.7 + p.y * 7.3)) % 2147483000) + (k || 0)), one = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };

  /* A card that stands with its foot at p and grows toward n: stalks out of a stack, or a fringe that hangs from an eave when n points down. */
  const stick = (m, p, n, size, tile, col, turn, light) => { const c = cos(turn), s = sin(turn), t = abs(n[1]) > 0.8 ? [1, 0, 0] : one([-n[2], 0, n[0]]), b = one([n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]), a = [t[0] * c + b[0] * s, t[1] * c + b[1] * s, t[2] * c + b[2] * s]; m.card(p[0], p[1], p[2], size, tile, a, [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], light || one([n[0], n[1] * 0.5 + 0.5, n[2]]), col); };
  /* A heap of loose straw over the block U by V by T: a dome that has slid to one side, stalks all over it, and what fell off lies round it. */
  function heap(m, r, U, V, T, z, col, n) {
    const lo = dim(col, 0.62), s = r() < 0.5 ? -1 : 1; m.blob(0, z + T * 0.16, 0, U * 1.02, T * 0.84, V * 1.06, col, 8, 4, 3, lo, null, true, MARK.loose); m.blob(U * 0.5 * s, z + T * 0.06, V * 0.42, U * 0.6, T * 0.5, V * 0.72, dim(col, 0.9), 6, 3, 3, lo, null, true, MARK.loose);
    for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), e = asin(0.02 + 0.96 * ((i + 0.5) / n)), c = [cos(a) * cos(e), sin(e), sin(a) * cos(e)], p = [c[0] * U * 1.0, z + T * (0.16 + 0.82 * c[1]), c[2] * V * 1.02], q = one([c[0] / U, c[1] / T, c[2] / V]), tone = dim(col, 0.85 + 0.5 * r());
      if (i % 3) m.card(p[0], p[1], p[2], 24 + 18 * r(), TILE.straw, one([q[0] + (r() - 0.5) * 0.7, q[1] + (r() - 0.5) * 0.7, q[2] + (r() - 0.5) * 0.7]), [r() - 0.5, -0.6, r() - 0.5], q, tone); else stick(m, [p[0] * 0.9, p[1] - 3, p[2] * 0.9], one([q[0] + (r() - 0.5), q[1] * 0.4 - 0.25 + 0.7 * r(), q[2] + (r() - 0.5)]), 13 + 10 * r(), TILE.dry, tone, r() * TAU, q); }
    for (let i = 0; i < 12; i++) { const a = (i + 0.5 * r()) * TAU / 12, c = cos(a), g = sin(a); fringe(m, r, [c * U * 1.0, z + T * 0.1, g * V * 1.04], [-g, 0, c], [c, 0, g], 20 + 8 * r(), col); } // over the edge at its foot
  }
  /* Broken straw that hangs over an edge; t: along the edge. */
  const fringe = (m, r, p, t, out, size, col) => { const w = (r() - 0.5) * 0.9, c = cos(w), s = sin(w); m.card(p[0], p[1], p[2], size, TILE.straw, [out[0], 0.3, out[2]], [t[0] * c, s, t[2] * c], [out[0], 0.7, out[2]], dim(col, 0.65 + 0.6 * r())); };
  const litter = (m, r, U, V, n, col) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r(), k = 1.02 + 0.25 * r(); LAND.lies(m, cos(a) * U * k, sin(a) * V * k, 0, 26 + 22 * r(), TILE.straw, dim(col, 0.7 + 0.35 * r()), r() * TAU); } };
  function hay(m, p) {
    const r = dice(p), col = dim(p.old ? OLD : NEW, 0.9 + 0.2 * r()); heap(m, r, p.hw, p.hd, p.top, 0, col, 30); litter(m, r, p.hw, p.hd, 9, col);
    if (r() < 0.3) { const a = r() * TAU, c = cos(a), s = sin(a); m.limb([c * p.hw * 0.4, p.top * 0.7, s * p.hd * 0.4], [c * (p.hw * 0.4 + 24), p.top + 38, s * (p.hd * 0.4 + 24)], 1.2, 1, WOOD[2], 10, 4); } // the fork somebody has left in it
  }
  /* One log from p to q with its two ends: they are what one sees of it. */
  function log(m, p, q, R, col, cut, n, hid) { if (!hid) m.limb(p, q, R, R * 0.94, col, 10, n, MARK.bark); const l = hypot(q[0] - p[0], q[2] - p[2]), x = (q[0] - p[0]) / l, y = (q[2] - p[2]) / l; for (const [o, s] of [[p, -1], [q, 1]]) { const at = (i) => { const a = ((i + 0.5) / n) * TAU, r = o === p ? R : R * 0.94, h = cos(a) * r; return [o[0] + y * h, o[1] + sin(a) * r, o[2] - x * h]; }; for (let i = 1; i < n - 1; i++) m.tri(at(0), at(i), at(i + 1), cut, 10, [x * s, 0, y * s]); } }
  /* Firewood against a wall. The logs lie across, so along the stack one sees their ends. Some stacks are open above and uneven, some lie under old straw, some under a few boards. */
  function stack(m, p) {
    const r = dice(p), U = p.hw, V = p.hd - 1, T = p.top, kind = round(p.x + p.y) % 3, n = kind ? 2 : 4, low = kind ? 6 : 8, tops = Array.from({ length: n + 1 }, (_, i) => T - low - (kind ? 3 : 5) * r()), u = (i) => lerp(-U, U, i / n), cut = CUT[(r() * 3) | 0];
    for (let i = 0; i < n; i++) { for (const s of [-1, 1]) m.quad([u(i), 0, s * V], [u(i + 1), 0, s * V], [u(i + 1), tops[i + 1], s * V], [u(i), tops[i], s * V], cut, 10, [0, 0, s], MARK.ends); m.quad([u(i), tops[i], -V], [u(i + 1), tops[i + 1], -V], [u(i + 1), tops[i + 1], V], [u(i), tops[i], V], dim(RIND, 0.6), 10, [0, 1, 0]); }
    for (const s of [-1, 1]) { const t = s < 0 ? tops[0] : tops[n]; m.quad([s * U, 0, -V], [s * U, 0, V], [s * U, t, V], [s * U, t, -V], RIND, 10, [s, 0, 0], MARK.rolls); }
    if (!kind) { for (let i = 0; i < 3; i++) { const q = -U + (i + 0.5 + 0.6 * (r() - 0.5)) * (U / 1.5), R = 4 + 1.4 * r(), g = clamp((q / U + 1) / 2 * n, 0, n - 0.001), z = min(T - R, lerp(tops[g | 0], tops[(g | 0) + 1], g % 1) + R - 0.8); log(m, [q, z, -V - 1 + 3 * r()], [q + r() - 0.5, z, V - 2 + 3 * r()], R, dim(RIND, 0.85 + 0.3 * r()), dim(CUT[i % 3], 0.9), 6); } return; }
    if (kind === 1) { const c = dim(OLD, 0.92), g = T - 1, e = T - 9; for (const s of [-1, 1]) { m.quad([-U - 4, e, s * (V + 4)], [U + 4, e, s * (V + 4)], [U + 3, g, 0], [-U - 3, g, 0], c, 3, [0, 1, s * 0.4], MARK.loose); for (let i = 0, k = round(U / 4.5); i < k; i++) stick(m, [lerp(-U, U, (i + r()) / k), e + 3 + 2 * r(), s * (V + 3)], one([(r() - 0.5) * 0.7, -1, s * (0.15 + 0.5 * r())]), 11 + 11 * r(), TILE.dry, dim(c, 0.8 + 0.5 * r()), (r() - 0.5) * 0.7 + (abs(s) - 1), [0, 0.6, s]); } for (let i = 0; i < 6; i++) m.card(lerp(-U, U, r()), T - 1 + r(), (r() - 0.5) * V, 24 + 14 * r(), TILE.straw, one([(r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.6]), [r() - 0.5, 0, r() - 0.5], [0, 1, 0], dim(c, 0.9 + 0.4 * r())); for (const q of [-0.55, 0.5]) m.box(U * q - 4, T - 3, -V - 6, U * q + 4, T, V + 5, dim(WOOD[1], 0.9), 10, 0, 'b'); return; }
    for (let i = 0; i < 3; i++) { const v = lerp(-V, V, (i + 0.5) / 3), a = -U - 5 * r(), b = U + 7 * r(), h = T - 2.6 * r(); m.box(a, h - 2.6, v - V / 3 + 0.6, b, h, v + V / 3 - 0.4, dim(WOOD[(i + round(p.x)) % 4], 0.8 + 0.35 * r()), 10); }
  }
  /* A pile of logs that lie along the yard, waiting for the saw. */
  function pile(m, p) {
    const r = dice(p), n = max(2, round(p.top / 10)); for (let j = 0; j < n; j++) for (let i = 0; i < 3 - (j % 2); i++) { /* one that lies between others shows only its ends */ const v = -10 + i * 10 + (j % 2) * 5, z = 4.6 + j * 8.7; log(m, [-p.hw + 7 * r(), z, v + r() - 0.5], [p.hw - 7 * r(), z, v + r() - 0.5], 4.6 + 0.7 * r(), dim(RIND, 0.8 + 0.35 * r()), dim(CUT[(r() * 3) | 0], 0.85), 7, i === 1 && j % 2 === 0 && j < n - 1); }
  }
  /* A crate of rough slats. Closed with a lid, with a slat of the lid gone, full of straw, or with a cloth tied over it. */
  function crate(m, p) {
    const r = dice(p), U = p.hw, V = p.hd, a = p.base, T = p.top, c = WOOD[(r() * 4) | 0], k = r(), e = dim(c, 0.72); m.box(-U, a, -V, U, T - 0.6, V, c, 10, MARK.lie, 'bt');
    for (const i of [0, 1]) for (const s of [-1, 1]) m.pane(i, V + 0.9, s < 0 ? -U : U - 4.4, s < 0 ? 4.4 - U : U, a + 0.5, T - 1, e, 10);
    if (k > 0.8) { const q = SACK[(r() * 3) | 0], w = [0, 1, 2, 3].map(() => T - 9 - 7 * r()), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], O = 1.6; m.tri([0, T + 0.4, 0], [A[0] * (U + O), T - 1.4, A[1] * (V + O)], [B[0] * (U + O), T - 1.4, B[1] * (V + O)], dim(q, 0.9 + 0.07 * i), 0, [0, 1, 0]); m.quad([A[0] * (U + O), T - 1.4, A[1] * (V + O)], [B[0] * (U + O), T - 1.4, B[1] * (V + O)], [B[0] * (U + O + 1), w[(i + 1) % 4], B[1] * (V + O + 1)], [A[0] * (U + O + 1), w[i], A[1] * (V + O + 1)], dim(q, 0.72), 0, [A[0] + B[0], 0, A[1] + B[1]]); } return; }
    m.quad([-U + 1, T - 3, -V + 1], [U - 1, T - 3, -V + 1], [U - 1, T - 3, V - 1], [-U + 1, T - 3, V - 1], k > 0.6 ? OLD : DEEP, k > 0.6 ? 3 : 0, [0, 1, 0], k > 0.6 ? MARK.loose : 0);
    if (k > 0.6) { for (let i = 0; i < 7; i++) m.card((r() - 0.5) * U, T - 1.5 + 2 * r(), (r() - 0.5) * V, U * (1 + 0.5 * r()), TILE.straw, one([(r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5]), [r() - 0.5, 0, r() - 0.5], [0, 1, 0], dim(NEW, 0.8 + 0.4 * r())); for (let i = 0; i < 6; i++) { const b = i * 1.05 + r(); stick(m, [cos(b) * U * 0.8, T - 4, sin(b) * V * 0.8], one([cos(b), 0.5 * r(), sin(b)]), 9 + 7 * r(), TILE.dry, dim(NEW, 0.7 + 0.4 * r()), r() * TAU); } return; }
    const gone = k > 0.4 ? 1 + ((r() * 3) | 0) : -1; for (let i = 0; i < 4; i++) { if (i === gone) continue; const v = -V + (i + 0.5) * V / 2, w = V / 4 - 0.45, h = T - 0.9 * r(), x = U + 1.4 * r(), y = U + 1.4 * r(); m.quad([-x, h, v - w], [y, h, v - w], [y, h, v + w], [-x, h, v + w], dim(c, 0.85 + 0.35 * r()), 10, [0, 1, 0]); }
  }
  /* Upright boards nailed to two rails, none as long as the next, a few split and broken. Seen from behind there are the rails and the posts. */
  function pen(m, p) {
    const r = dice(p), U = p.hw, T = p.top, n = max(3, round(U / 4.8)), w = U / n, c = WOOD[(p.x | 0) % 4]; for (let i = 0; i < n; i++) { const u = -U + (2 * i + 1) * w, q = r(), h = q < 0.07 ? T * (0.72 + 0.1 * r()) : T - 1 - 8 * r(), e = (q < 0.07 ? 9 : 2.5) * (r() - 0.5), l = (r() - 0.5) * 1.1, z = r() < 0.4 ? 1 + 2 * r() : 0; m.quad([u - w + 0.4, z, 0.9 * (i % 2)], [u + w - 0.5, z, 0.9 * (i % 2)], [u + w - 0.5 + l, h + e, 0.9 * (i % 2)], [u - w + 0.4 + l, h - e, 0.9 * (i % 2)], dim(c, 0.74 + 0.5 * r()), 10, [0, 0, 1], MARK.stand); }
    for (const z of [T * 0.22, T * 0.72]) m.pane(1, 1.4, -U, U, z + 3 * (r() - 0.5), z + 6, dim(OAK, 1.15), 10); const k = max(1, round(U / 34)); for (let i = 0; i <= k; i++) { const u = lerp(-U + 3, U - 3, i / k); m.pane(1, 2.6, u - 2.8, u + 2.8, 0, T - 5 + 4 * r(), dim(OAK, 0.95), 10); }
  }
  /* The straw of a lean-to does not end in a line: it hangs over the board in front, and here and there at its sides. The roof runs from [-U, a, -V] up to [U, b, V] and stands o over. */
  function eaves(m, p, o) {
    const r = dice(p), U = p.hw + 5, V = p.hd, sl = p.rise / (2 * V), z = (v) => p.top + sl * (v + V), c = dim(OLD, 0.95), k = max(4, round(U / 5.5)); for (let i = 0; i < k; i++) fringe(m, r, [lerp(-U + 3, U - 3, (i + 0.2 + 0.6 * r()) / k), z(-V - o) - 0.5, -V - o - 0.4], [1, 0, 0], [0, 0, -1], 14 + 7 * r(), c);
    for (const s of [-1, 1]) for (let i = 0, q = max(2, round(V / 9)); i < q; i++) { const v = lerp(-V - o, V, (i + 0.2 + 0.6 * r()) / q); fringe(m, r, [s * (U + 0.4), z(v) - 0.5, v], [0, 0, 1], [s, 0, 0], 12 + 6 * r(), c); }
  }
  /* What is left in a garden in November: beds of dug earth, a few rows of kale and leeks, and weeds. */
  function garden(m, d) {
    const r = WW.dice(d.n * 97 + round(d.x)), U = d.hw, V = d.hd, n = max(2, round(V / 13)); m.quad([-U, 0.3, -V], [U, 0.3, -V], [U, 0.3, V], [-U, 0.3, V], dim(EARTH[0], 0.85), 1);
    for (let i = 0; i < n; i++) { const v = lerp(-V + 9, V - 9, i / (n - 1)), a = -U + 5 + 5 * r(), b = U - 5 - 5 * r(), w = 6 + r(), kind = (i + d.n) % 4; m.taper([a, v - w, b, v + w], 0, [a + 4, v - w * 0.45, b - 4, v + w * 0.45], 4 + r(), EARTH[1], 1);
      if (kind === 3 && r() < 0.6) continue; /* dug over already */ for (let u = a + 7; u < b - 5; u += 10 + 5 * r()) { if (r() < 0.16) continue; const s = 11 + 9 * r(), g = dim(LEAVES[kind], 0.8 + 0.45 * r()); LAND.tuft(m, u, v + 2 * (r() - 0.5), 2.5, s, kind === 1 ? TILE.grass : TILE.weed, g, r() * TAU, true); if (kind !== 1) m.card(u, 7, v, s * 0.9, TILE.hazel, [0.3 * (r() - 0.5), 1, 0.3 * (r() - 0.5)], [cos(u), 0, sin(u)], [0, 1, 0], g); } }
    for (let i = 0; i < 14; i++) { const a = i * 0.45, u = (r() * 2 - 1) * U, v = i % 2 ? V - 2 : 2 - V; LAND.tuft(m, u, v, 0, 12 + 11 * r(), i % 3 ? TILE.dry : TILE.weed, HUE.dry[i % 3], a + r()); }
  }
  /* What lies on a cart: loose straw that hangs over its sides. */
  function load(m, p) { const r = dice(p), U = p.hw, V = p.hd; m.frame(p.x, p.y, 0, p.a); heap(m, r, U * 0.92, V * 0.95, p.top - 25, 32, dim(NEW, 0.95), 24); }
  /* Grass on the greens of the town, trodden short where people cut across, long against the stones and walls. */
  function* green(w, d, at) {
    const r = WW.dice(round(d.x + d.y)), near = w.parts.concat(w.houses).filter((q) => q.kind !== 'tree' && abs(q.x - d.x) < d.hw + q.hw + 90 && abs(q.y - d.y) < d.hd + q.hw + 90 && !(q.base > 20)), stones = w.dress.filter((q) => q.k === 'paving' && abs(q.x - d.x) < d.hw + q.hw && abs(q.y - d.y) < d.hd + q.hd), N = w.streets.nodes, ways = w.streets.edges.map((e) => [N[e.a], N[e.b], e.w / 2]).filter(([a, b]) => max(a.x, b.x) > d.x - d.hw - 200 && min(a.x, b.x) < d.x + d.hw + 200 && max(a.y, b.y) > d.y - d.hd - 200 && min(a.y, b.y) < d.y + d.hd + 200);
    const out = (q, x, y) => { const c = cos(q.a || 0), s = sin(q.a || 0), u = (x - q.x) * c + (y - q.y) * s, v = (y - q.y) * c - (x - q.x) * s; return max(abs(u) - q.hw, abs(v) - (q.hd || q.hw)); }, way = (x, y) => ways.some(([a, b, h]) => { const X = b.x - a.x, Y = b.y - a.y, k = min(1, max(0, ((x - a.x) * X + (y - a.y) * Y) / (X * X + Y * Y || 1))); return hypot(x - a.x - X * k, y - a.y - Y * k) < h + 6; }), S = 44;
    for (let y = d.y - d.hd + 12; y < d.y + d.hd - 8; y += S) { yield 1; const row = []; for (let x = d.x - d.hw + 12; x < d.x + d.hw - 8; x += S) { const X = x + (r() - 0.5) * 40, Y = y + (r() - 0.5) * 40, k = 0.5 + 0.5 * sin(X * 0.021 + 2 * sin(Y * 0.013)) * sin(Y * 0.026 + sin(X * 0.017) * 2); let e = 1e9; for (const q of near) e = min(e, out(q, X, Y)); if (e < 1.5 || (e > 22 && r() > 0.25 + 0.8 * k) || way(X, Y) || stones.some((q) => out(q, X, Y) < 4)) continue; row.push([X, Y, (e < 14 ? 17 : 9 + 9 * k) * (0.8 + 0.6 * r()), r()]); }
      for (const [X, Y, s, q] of row) at(X, Y).jobs.push({ x: 0, y: 0, a: 0, make: (m) => LAND.tuft(m, X, Y, w.ground(X, Y) - 0.5, s, q < 0.68 ? TILE.grass : q < 0.9 ? TILE.dry : TILE.weed, q < 0.68 ? dim(HUE.grass[(q * 97) % 4 | 0], 0.9) : HUE.dry[(q * 97) % 3 | 0], q * 40, s > 15) }); }
  }
  /* The bushes he can hide in, as big as they are in js/city.js. */
  const bush = (m, h, z, n) => { m.frame(0, 0, 0, 0); LAND.bush(m, h.x, h.y, z - 3, h.r, n); LAND.bush(m, h.x, h.y, z - 5, h.r * 0.8, n * 7 + 1); };

  const SHAPE = { hay, crates: (p) => (p.room ? null : crate), logs: (p) => (p.room ? null : p.plain ? stack : pile), palings: (p) => (p.plain ? pen : null) }, of = (p) => { const q = SHAPE[p.kind]; return q === hay ? (p.room ? null : hay) : q ? q(p) : null; };

  /* For F_MESH in js/gfx.js, after the walls of js/country.js, whose tools it uses. */
  const glsl = `/* What the things in the yards are made of, in the form of a picture (how light, which way it leans, how it shines), and in gHue the colour of each piece. k: its mark. */
    vec4 yard(vec3 P, vec3 F, int m, int k, float d) {
      float l = log2(max(d, 60.) * .9), t = dot(P.xz, normalize(vec2(-F.z, F.x) + 1e-5)), near = smoothstep(2600., 900., d), soft = .35 + d * .0018; gHue = vec3(1.);
      if (m == 3) {
        float A = nz(P.xz + P.y * .7, .0085, l), B = nz(P.zx - P.y * .5 + 31., .031, l);
        if (k == 2) { vec4 x = straw(P, F, d); gHue = mix(mix(vec3(1.04, 1.01, .93), vec3(.86, .85, .84), smoothstep(.35, .62, A)), vec3(.72, .86, .50), smoothstep(.56, .70, A * .5 + B * .5) * .6); x.r *= mix(.72, 1.12, A * .6 + B * .4) * 1.12; return x; }
        vec2 q = abs(F.y) > .72 ? P.xz : vec2(t, P.y); q = mod(q, 512.) + (vec2(B, A) - .5) * 2.; // stalks lie every way: four layers of them, each over the one before, and dark where one looks between them
        float s = .22 + .25 * B, fine = smoothstep(1100., 380., d); vec2 lean = vec2(0.); for (int i = 0; i < 6; i++) { float a = .5 + float(i) * 1.07, x = cos(a), y = sin(a), w = .95 + .22 * float(i % 3); vec2 p = vec2(x * q.x + y * q.y, x * q.y - y * q.x); p.y += sin(p.x * .11 + float(i)) * .8; float j = floor(p.y / w), e = p.x / 17. + h11(j * 1.7 + float(i) * 31.) * 9., n = h21(vec2(j, floor(e) + float(i) * 57.)), f = fract(p.y / w) * 2. - 1., on = step(.42, n) * smoothstep(1., 1. - .45 - soft * .6, abs(f)) * smoothstep(0., .03, fract(e)) * smoothstep(1., .97, fract(e)); s = mix(s, mix(.55, 1.65, fract(n * 13.7)) * (1. - .28 * f * f), on); lean = mix(lean, vec2(-y, x) * f, on); }
        s = mix(.96 + .3 * (B - .5), s, fine); gHue = mix(mix(vec3(1.06, 1.00, .84), vec3(.88, .87, .84), smoothstep(.36, .62, A)), vec3(.66, .62, .52), smoothstep(16., 2., P.y) * .7); // the skin of a stack goes grey, inside it is still yellow, and at the foot it rots
        return vec4(.5 * s * mix(.74, 1.22, B), clamp(.5 + lean * .16 * fine, .1, .9), .03);
      }
      float side = floor(F.x * 2. + .5) + floor(F.z * 2. + .5) * 3. + 5.;
      if (k == 3) { // the ends of logs: round ones and split ones, bark round them, rings and cracks in them, dark between
        vec2 p = vec2(t + side * 31. + (nz(vec2(t, P.y), .02, l) - .5) * 5., P.y + .8) / 10.4; float j = floor(p.y / .87), i = floor(p.x + .5 * mod(j, 2.)); vec2 id = vec2(i, j + side * 7.), q = vec2(fract(p.x + .5 * mod(j, 2.)) - .5, (fract(p.y / .87) - .5) * .87); q -= (vec2(h21(id), h21(id + 4.)) - .5) * .10;
        float h = h21(id + 9.), r = length(q) + (nz(q * 9. + id * 3.1, .11, l - 3.) - .5) * .10, e = mix(.40, .50, h21(id + 2.)) - r, an = h * 40.; if (h > .5) { vec2 n = vec2(cos(an), sin(an)); e = min(e + .04, dot(q, n) + .16); if (h > .8) e = min(e, dot(q, vec2(-n.y, n.x)) + .20); } // split once, or in four
        float w = soft / 10.4, body = smoothstep(-w * .4, w, e), rind = smoothstep(.035, .075 + w, e), close = smoothstep(900., 260., d), ring = .5 + .5 * sin(r * 88. + h * 20.), crack = smoothstep(.030, .008, abs(sin(atan(q.y, q.x) * 1.5 + an)) * r) * step(r, .34);
        gHue = mix(vec3(.92, .94, .96), vec3(1.13, 1.00, .80), h21(id + 6.)); float tone = mix(.62, 1.42, h21(id + 1.)) * (1. - close * (.20 * ring + .5 * crack)) * mix(.80, 1.14, nz(p * 10., .19, l)); return vec4(.5 * mix(.10, mix(.36, tone, rind), mix(.8, body, near)), .5 + q * .35 * near, .05); }
      if (k == 5) { float g = nz(P.xz + P.y * vec2(.8, -.6), .041, l), h = nz(P.zx * vec2(1., -1.) + P.y * .9, .113, l), a = nz(P.xz + P.y, .017, l); gHue = mix(vec3(1.04, 1., .94), vec3(.80, .92, .68), smoothstep(.55, .75, a) * max(F.y, 0.)); return vec4(.5 * mix(.30, 1.60, smoothstep(.25, .75, g * .6 + h * .4)) * mix(.62, 1.1, F.y * .5 + .5) * mix(.8, 1.15, a), .5 + (g - .5) * .5 * near, .5 + (h - .5) * .5 * near, .03); }
      if (k == 4) { // logs from the side
        float v = (P.y + (nz(vec2(t, 9. + side), .03, l) - .5) * 4.) / 9.05, j = floor(v), f = fract(v) - .5, g = nz(vec2(t * .22 + j * 9., P.y), .16, l), round_ = sqrt(max(1. - f * f * 3.9, 0.)); gHue = mix(vec3(1.05, 1., .9), vec3(.80, .94, .66), smoothstep(.5, .7, nz(vec2(t, P.y) + j * 7., .03, l))); return vec4(.5 * mix(.10, 1.25, round_) * mix(.55, 1.4, g) * mix(.75, 1.2, h11(j + side)), .5, clamp(.5 + f * .8 * near, .1, .9), .03); }
      float W = k == 1 ? 9.4 : 8.6, x = k == 1 ? t + side * 57. : P.y, y = k == 1 ? P.y : t + side * 57., wild = k == 1 ? .56 : .22, u = x / W, j = floor(u), a = j + (h11(j + side) - .5) * wild, b = j + 1. + (h11(j + 1. + side) - .5) * wild; if (u < a) { j -= 1.; b = a; a = j + (h11(j + side) - .5) * wild; } else if (u >= b) { j += 1.; a = b; b = j + 1. + (h11(j + 1. + side) - .5) * wild; }
      float id = j + side * 17., warp = (nz(vec2(y * .5, id * 9.), .05, l) - .5) * .9, e = min(u - a, b - u) * W + warp, h = h11(id + 1.9), g = nz(vec2(y * .055 + id * 9., x), .32, l) * .6 + nz(vec2(y * .04, x + id * 5.), .95, l) * .4, rot = nz(vec2(x, y * .6) + id * 13., .045, l), gap = mix(.12, .60, h11(id + 7.7) * h11(id + 7.7)), body = smoothstep(gap, gap + soft, e);
      float tone = mix(.58, 1.38, h) * mix(.42, 1.52, g) * mix(1.12, .70, smoothstep(.45, .68, rot)); vec2 kn = vec2((x - (a + b) * .5 * W) * 1.5, mod(y + h * 60., 47.) - 23.); tone *= 1. - .5 * smoothstep(2.6, 1.2, length(kn)) * step(.45, h11(id + 3.3)) * near; // a knot
      if (d < 700.) { vec2 n = k == 1 ? vec2(abs(x - (a + b) * .5 * W) - W * .22, abs(P.y - 32.) - 18.) : vec2(mod(y, 23.) - 11.5, x - (a + b) * .5 * W); tone *= 1. - .6 * smoothstep(.62, .3, length(n)) * smoothstep(700., 350., d); } // nails
      gHue = mix(vec3(1.10, .99, .84), vec3(.92, 1.00, 1.05), smoothstep(.2, .8, h11(id + 8.1))); // some still brown, most gone silver
      float foot = smoothstep(13. * h11(id + 6.) + 5., 0., P.y + (g - .5) * 7.); tone *= 1. - .58 * foot; gHue = mix(gHue, vec3(.78, .96, .66), foot * .7); if (k == 1) body *= smoothstep(-.4, soft, P.y - 3.4 * h11(id + 4.4) * h11(id + 4.4) - 1.2 * g + .5); // wet and green at the foot, and eaten away there
      return vec4(.5 * tone * mix(.09, 1., mix(.72, body, near)), .5 + (h11(id + 5.) - .5) * .16 * near, .5 + (g - .5) * .5 * near, .04);
    }\n`;
  WW.yards = { MARK, TURF: WW.hex('#4f4b37'), of, eaves, garden, load, green, bush, glsl };
})(typeof window === 'undefined' ? globalThis : window);
