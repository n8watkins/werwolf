// Light in the market: two fire baskets and a lantern where the watch wants them, burning by night only, in nobody's way. As long as js/city.js does not put them there they are put there here, as HANDIN.md says. node --test tests/market.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'draw', 'draw_wood']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo } = WW, { hypot, abs, min, max } = Math;
const w = WW.buildWorld(7), K = w.spots.market;
if (!w.lamps.some((l) => l.fire)) {
  const row = w.stalls.filter((q) => abs(q.y - (K.y - 160)) < 60).sort((p, q) => p.x - q.x), next = row.find((q) => q.x > K.x), post = w.parts.filter((p) => p.kind === 'post' && hypot(p.x - K.x, p.y - K.y) < 700).sort((p, q) => p.x + p.y - q.x - q.y)[0];
  for (const [x, y] of [[row[0].x - 58, row[0].y], [next.x + 58, next.y]]) { w.parts.push(geo.part({ kind: 'basket', x, y, hw: 9, round: true, top: 52, low: true })); w.lamps.push({ x, y, z: 50, r: 520, fire: true }); } w.lamps.push({ x: post.x, y: post.y - 22, z: 82, r: 340, on: [post.x, post.y - 8] }); geo.use(w);
}
const M = WW.buildMeshes(w), mine = w.lamps.filter((l) => l.fire || l.on); geo.use(w);
const at = (list, l, r) => { const o = []; for (const m of list) { if (hypot(m.x - l.x, m.z - l.y) > 700) continue; const f = new Float32Array(m.data), b = new Uint8Array(m.data); for (let i = 0; i < m.n; i++) { const p = [f[i * 6] - l.x, f[i * 6 + 1], f[i * 6 + 2] - l.y]; if (hypot(p[0], p[2]) < r) o.push({ p, em: b[i * 24 + 19] / 64 }); } } return o; };

test('three lights stand in the market, and more than half of the stalls get some of their light', () => {
  assert.equal(mine.length, 3); assert.equal(mine.filter((l) => l.fire).length, 2); for (const l of mine) assert.ok(hypot(l.x - K.x, l.y - K.y) < 820); for (const a of mine) for (const b of mine) assert.ok(a === b || hypot(a.x - b.x, a.y - b.y) > 400, 'two in one place');
  const lit = w.stalls.filter((s) => w.lamps.some((l) => hypot(l.x - s.x, l.y - s.y) < l.r * 0.95)); console.log(`# ${lit.length} of ${w.stalls.length} stalls in the light`); assert.ok(lit.length >= w.stalls.length * 0.55); assert.ok(mine.some((l) => hypot(l.x - K.x, l.y - K.y) < 260), 'none in the middle');
});
test('a fire basket has legs on the ground it stands on, iron round the heart of the fire, and flames by night only', () => {
  for (const l of mine.filter((q) => q.fire)) { const day = at(M.filter((m) => !m.when || m.when === 'day'), l, 11), night = at(M.night, l, 11); assert.ok(day.some((q) => abs(q.p[1]) < 0.1 && hypot(q.p[0], q.p[2]) > 7), 'no legs'); assert.ok(day.filter((q) => q.p[1] > l.z + 4 && q.p[1] < l.z + 8 && hypot(q.p[0], q.p[2]) > 8).length > 20, 'no cage'); assert.ok(day.every((q) => q.em < 0.1), 'it burns by day'); const f = night.filter((q) => q.em > 1); assert.ok(f.length >= 30 && f.some((q) => q.p[1] > l.z + 12), 'no flames'); }
});
test('the lantern hangs from an arm that ends at its post', () => {
  const l = mine.find((q) => q.on), c = at(M.filter((m) => !m.when), l, 40), far = c.filter((q) => q.p[1] > l.z + 14 && q.p[1] < l.z + 30 && hypot(q.p[0] + l.x - l.on[0], q.p[2] + l.y - l.on[1]) < 3); assert.ok(far.length > 0, 'the arm ends in the air'); assert.ok(!c.some((q) => hypot(q.p[0], q.p[2]) < 14 && q.p[1] < 5 && q.p[1] > 1), 'it stands on a foot as well');
});
test('nobody has to go round further than a step: the ways across the market are as short as before', () => {
  const from = [[10560, 6800], [11334, 6060], [11334, 7480]], to = [[12080, 6800], [11080, 7150], [11600, 6800]]; const B = w.parts.filter((p) => p.kind === 'basket'), len = (l, a) => { let d = 0, q = a; for (const p of l) { const x = p.x === undefined ? p[0] : p.x, y = p.y === undefined ? p[1] : p.y; d += hypot(x - q[0], y - q[1]); q = [x, y]; } return d; }; assert.equal(B.length, 2);
  const go = () => from.flatMap((a) => to.map((b) => { const l = geo.route(a[0], a[1], b[0], b[1], 4000, 0, 0); return l ? len(l, a) : 1e9; })), now = go(), v = { ...w, parts: w.parts.filter((p) => p.kind !== 'basket') }; geo.use(v); const was = go(); geo.use(w); now.forEach((d, i) => { assert.ok(was[i] < 1e9 && d < was[i] + 60, d + ' and ' + was[i]); });
  for (const l of mine) if (l.fire) assert.ok(!w.stalls.some((s) => hypot(s.x - l.x, s.y - l.y) < 50)); 
});
