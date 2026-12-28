/* The tanners' yards, where he wakes on the first morning: a heap to lie behind, the ground for the watch, the clerk and the one under the sheet, the way out past them, and the wet one down the ditch and round the end of the wall. */
const { test } = require('node:test'), assert = require('node:assert/strict');
for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'draw', 'wood', 'draw_wood']) require(`../js/${f}.js`);
const { WW } = globalThis, { geo, sim } = WW, { cos, sin, hypot, abs, atan2, max, PI } = Math, w = WW.buildWorld(7), T = w.spots.tanners, [DRY, WET] = T.ways; geo.use(w);
const LYING = 12, LOW = 28, UP = 58, EYE = 62, sees = (o, x, y, z, h) => geo.sees(o.x, o.y, EYE, x, y, z + h), ditch = w.holes.find((q) => q.ramp), pits = w.holes.filter((q) => !q.ramp);
const empty = (form, x, y, z) => { const s = sim.newGame(5, { form, mode: 'night' }), p = s.player; for (const k of ['people', 'guards', 'animals', 'bosses', 'strays', 'carts']) s[k] = []; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = p.airFrom = z; return s; };
const drive = (s, l, limit, each, more) => { const p = s.player; let i = 0; for (let t = 0; t < limit * 60 && i < l.length; t++) { const d = hypot(l[i][0] - p.x, l[i][1] - p.y); if (d < 26) { i++; continue; } const a = atan2(l[i][1] - p.y, l[i][0] - p.x); sim.step(s, { x: cos(a), y: sin(a), ...more }); if (each) each(p, t); } return i === l.length; };

test('there is room for everybody: him behind the heap, the watch by the gate, the clerk on his stool, and one who lies there', () => {
  for (const [k, r] of [['wake', 34], ['watch', 24], ['sheet', 60]]) { const q = T[k]; assert.ok(Number.isFinite(q.a) && geo.clear(q.x, q.y, r, 0, 90), k + ' is free'); assert.ok(geo.route(w.spots.start.x, w.spots.start.y, q.x, q.y, 90000), k + ' can be walked to'); }
  assert.equal(geo.floorAt(T.clerk.x, T.clerk.y, 30), 17, 'on the stool'); const table = w.parts.find((p) => p.kind === 'trestle'); assert.ok(hypot(table.x - T.clerk.x, table.y - T.clerk.y) < 30 && cos(T.clerk.a - atan2(table.y - T.clerk.y, table.x - T.clerk.x)) > 0.99, 'and at the table');
  assert.ok(hypot(T.watch.x - DRY.x, T.watch.y - DRY.y) < 60, 'nobody gets out past the watch without passing close by'); assert.ok(sees(T.watch, T.sheet.x, T.sheet.y, 0, LYING) && sees(T.clerk, T.sheet.x, T.sheet.y, 0, LYING), 'both see who lies there'); assert.equal(geo.placeName(T.wake.x, T.wake.y), 'in the tanners’ yards');
});
test('behind the heap nobody sees him as long as he lies or crouches, and he sees them as soon as he stands', () => {
  for (const [dx, dy] of [[0, 0], [-24, 0], [24, 0], [0, 12]]) for (const o of [T.watch, T.clerk]) for (const h of [LYING, LOW]) assert.ok(!sees(o, T.wake.x + dx, T.wake.y + dy, 0, h)); assert.ok(sees(T.watch, T.wake.x, T.wake.y, 0, UP));
});
test('there are two ways out and no third: with the gate shut one gets only into the ditch, the river and the bank outside the wall', () => {
  const N = 10, key = (x, y) => x + ' ' + y, x0 = round(T.wake.x), y0 = round(T.wake.y), seen = new Set([key(x0, y0)]), l = [[x0, y0]], out = { town: 0, bank: 0, river: 0 }; function round(v) { return Math.round(v / N) * N; }
  while (l.length) { const [x, y] = l.pop(); if (y > 10890) out.river++; else if (x < 6150) out.bank++; else if (x > (y < 10440 ? 6800 : 6650) || y < 9680) out.town++; /* the niches between the houses are blind */
    for (const [dx, dy] of [[N, 0], [-N, 0], [0, N], [0, -N]]) { const u = x + dx, v = y + dy; if (seen.has(key(u, v)) || u < 5980 || u > 7000 || v < 9560 || v > 10940) continue; seen.add(key(u, v)); if (abs(u - DRY.x) < 8 && abs(v - DRY.y) < 66) continue; if (v > 10890 && u > 6400) continue; const q = w.water(u, v), z = max(w.ground(u, v), q === null ? -999 : q - 44); if (geo.clear(u, v, 10, z, 68)) l.push([u, v]); } }
  assert.equal(out.town, 0, 'a hole in the fence'); assert.ok(out.river > 0 && out.bank > 0, 'and yet he gets out by the water');
});
test('the dry way leads past the watch, who sees him on it, and both he and the wolf fit through', () => {
  for (const form of ['man', 'wolf']) { const s = empty(form, T.wake.x, T.wake.y, 0); let seen = 0; assert.ok(drive(s, DRY.way, 40, (p) => { if (sees(T.watch, p.x, p.y, p.z, UP)) seen++; }), form + ' got as far as ' + (s.player.x | 0) + ' ' + (s.player.y | 0)); assert.ok(seen > 60); }
});
test('down the ditch he comes out on the bank outside the wall; crouched nobody sees him, upright they do', () => {
  for (const [form, drop] of [['man', 1], ['man', 0], ['wolf', 0]]) { const s = empty(form, T.wake.x, T.wake.y, 0), p = s.player; let seen = 0, wet = 0; assert.ok(drive(s, WET.way, 60, (q, t) => { if (t > 30 && [T.watch, T.clerk].some((o) => sees(o, q.x, q.y, q.z, drop ? LOW : UP))) seen++; if (q.wet) wet++; }, { drop: !!drop }), form + ' got as far as ' + (p.x | 0) + ' ' + (p.y | 0));
    assert.ok(p.x < 6150 && p.y < 10860 && p.z > -10, 'on the bank, outside'); assert.ok(wet > 60, 'and wet'); if (drop) assert.equal(seen, 0); else if (form === 'man') assert.ok(seen > 60); }
});
test('whoever falls into a pit or into the ditch climbs out again on every side, and nobody is led into one', () => {
  for (const form of ['man', 'wolf']) for (const [x, y, dirs] of [...pits.map((q) => [q.x + 6, q.y - 27, [0, PI / 2, PI, -PI / 2]]), ...[9950, 10200, 10600].map((v) => [ditch.x, v, [0, PI]])]) for (const a of dirs) { const s = empty(form, x, y, w.ground(x, y)), p = s.player; let t = 0; for (; t < 300; t++) { sim.step(s, { x: cos(a), y: sin(a), jump: t % 40 < 12 }); if (p.z > -4) break; } assert.ok(t < 300, `${form} stays in the hole at ${x} ${y} going ${a.toFixed(1)}`); }
  for (const q of w.holes) { assert.equal(geo.free(q.x, q.y), false); assert.ok(w.ground(q.x, q.y + q.hd - 1) < -20 && w.water(q.x, q.y) === q.level); assert.equal(w.plain.ground(q.x, q.y), 0); } const r = geo.route(T.x, T.y, T.wake.x, T.wake.y, 90000); assert.ok(r); for (let i = 1; i < r.length; i++) for (let k = 0; k <= 20; k++) { const x = r[i - 1][0] + (r[i][0] - r[i - 1][0]) * k / 20, y = r[i - 1][1] + (r[i][1] - r[i - 1][1]) * k / 20; assert.ok(w.ground(x, y) > -1, 'into a hole at ' + (x | 0) + ' ' + (y | 0)); }
});
test('the ground is drawn open over the holes and closed everywhere round them', () => {
  const M = WW.buildMeshes(w), faces = []; for (const m of M) { const f = new Float32Array(m.data), b = new Uint32Array(m.data); for (let i = 0; i < m.n; i += 3) { const o = i * 6, mat = b[o + 3] >>> 24; if (mat !== 1) continue; const t = [0, 6, 12].map((k) => [f[o + k], f[o + k + 1], f[o + k + 2]]); if (t.some((p) => p[0] > 6100 && p[0] < 6900 && p[2] > 9600 && p[2] < 10950) && t.every((p) => abs(p[1]) < 2)) faces.push(t); } }
  const over = (x, y) => faces.filter(([a, b, c]) => { const s = (p, q) => (q[0] - p[0]) * (y - p[2]) - (q[2] - p[2]) * (x - p[0]), k = [s(a, b), s(b, c), s(c, a)]; return k.every((v) => v >= -0.01) || k.every((v) => v <= 0.01); }).length;
  for (const q of w.holes) for (const v of [-0.6, 0, 0.6]) assert.equal(over(q.x + 3, q.y + v * q.hd + 1), 0, 'ground over the hole at ' + q.x + ' ' + q.y); for (let x = 6245; x < 6640; x += 13) for (let y = 9705; y < 10790; y += 17) if (!w.holes.some((q) => abs(x - q.x) < q.hw + 1 && abs(y - q.y) < q.hd + 1)) assert.ok(over(x, y) > 0, 'a gap in the ground at ' + x + ' ' + y);
});
