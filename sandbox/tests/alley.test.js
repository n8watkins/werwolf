/* Lantern Alley, where LANE.md plays: Perkin's step, his shutter and his bench, the ground he walks up and down on, the way over the low roofs behind his back, and the room for the closed carriage. */
const { test } = require('node:test'), assert = require('node:assert/strict');
for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require(`../js/${f}.js`);
const { WW } = globalThis, { geo, sim } = WW, { cos, sin, hypot, abs, atan2, min, max, PI } = Math, w = WW.buildWorld(7), Q = w.spots.perkin, h = w.houses[Q.house]; geo.use(w);
/* The places LANE.md names. */
const WEST = [8720, 6937], STEP = [9160, 6895], BEAT = [[9200, 6899], [9330, 6874]], CARRIAGE = [9560, 6830], far = (a, x, y) => hypot(a.x - x, a.y - y), wall = (o) => geo.local(h, o.x, o.y)[0] - h.hw;
const empty = (form, x, y, z) => { const s = sim.newGame(5, { form, mode: 'night' }), p = s.player; for (const k of ['people', 'guards', 'animals', 'bosses', 'strays', 'carts']) s[k] = []; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = p.airFrom = z; return s; };
const drive = (s, l, run, limit, each) => { const p = s.player; let i = 0; for (let t = 0; t < limit * 60 && i < l.length; t++) { const d = hypot(l[i][0] - p.x, l[i][1] - p.y); if (d < 26) { i++; continue; } const a = atan2(l[i][1] - p.y, l[i][0] - p.x); sim.step(s, { x: cos(a), y: sin(a), run }); if (each) each(p); } return i === l.length; };

test('his step, his shutter and the bench under it are at his door, where the page about the lane says', () => {
  assert.ok(far(Q, ...STEP) < 15 && far(Q.seat, ...STEP) < 25 && far(Q.carriage, ...CARRIAGE) < 5); assert.ok(h.floors === 1 && h.eave < 128, 'the lowest house in the row'); assert.ok(cos(Q.a - atan2(h.out[1], h.out[0])) > 0.99, 'he looks into the alley');
  assert.equal(geo.floorAt(Q.seat.x, Q.seat.y, 30), Q.seat.z); assert.ok(Q.seat.z > 6 && Q.seat.z < geo.STEP, 'one walks over it'); assert.equal(geo.floorAt(Q.bench.x, Q.bench.y, 30), Q.bench.z); assert.ok(far(Q.bench, h.door[0], h.door[1]) < 60 && far(Q.bench, Q.shutter.x, Q.shutter.y) < 14, 'his back to the shutter');
  assert.ok(abs(wall(Q.shutter)) < 1 && Q.shutter.z > 36 && Q.shutter.z < 60); for (const [x, y] of [[Q.x, Q.y], BEAT[0]]) assert.ok(geo.sees(x, y, 50, Q.shutter.x + h.out[0] * 6, Q.shutter.y + h.out[1] * 6, Q.shutter.z), 'the shutter is in sight'); assert.ok(far(Q.shutter, ...BEAT[0]) < 60, 'near enough to hear a small knock');
  assert.ok(w.lamps.some((l) => far(l, Q.shutter.x, Q.shutter.y) < 120), 'a lamp stands by'); for (const p of [WEST, STEP, ...BEAT]) assert.equal(geo.placeName(...p), 'in Lantern Alley');
});
test('from the west end to his step, along his beat and on to the carriage there is room for two abreast', () => {
  const l = [WEST, [Q.x, Q.y], ...BEAT, CARRIAGE]; for (let i = 1; i < l.length; i++) { const r = geo.route(...l[i - 1], ...l[i], 20000), n = r && r.reduce((n, q, k) => (k ? n + hypot(q[0] - r[k - 1][0], q[1] - r[k - 1][1]) : 0), 0); assert.ok(r && n < 1.15 * hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) + 20, 'no way round'); }
  for (let k = 0; k <= 20; k++) assert.ok(geo.clear(BEAT[0][0] + (BEAT[1][0] - BEAT[0][0]) * k / 20, BEAT[0][1] + (BEAT[1][1] - BEAT[0][1]) * k / 20, 30, 0, 90), 'his beat is bare'); for (const form of ['man', 'wolf']) { const s = empty(form, ...WEST, 0); assert.ok(drive(s, [[9000, 6933], [Q.x, Q.y], ...BEAT, [9500, 6842]], form === 'wolf', 40), form + ' got as far as ' + (s.player.x | 0) + ' ' + (s.player.y | 0)); }
});
test('step and bench leave people the strip along the houses where they walk', () => {
  const E = WW.mod.crowd.plan().edges.find((e) => e.name === 'Lantern Alley' && e.L > 600 && min(e.ax, e.bx) < 9200 && max(e.ax, e.bx) < 9700); assert.ok(E.side > E.w / 2 - 8, 'they walk ' + E.side.toFixed(0) + ' from the middle of an alley ' + E.w.toFixed(0) + ' wide');
});
test('the closed carriage has its place at the far end and can drive off to Bridge Street', () => {
  /* The box is 112 long and 54 wide, the horse stands 104 ahead of its middle. */
  const free = (x, y, a, front) => { for (let u = -60; u <= front; u += 8) for (let v = -30; v <= 30; v += 10) if (!geo.clear(x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a), 4, 0, 100)) return false; return true; }, { x, y, a } = Q.carriage; assert.ok(free(x, y, a, 142)); assert.ok(free(x, y, a + PI, 142), 'also turned round');
  const N = w.streets.nodes, e = w.streets.edges.filter((q) => q.name === 'Lantern Alley').sort((p, q) => max(N[q.a].x, N[q.b].x) - max(N[p.a].x, N[p.b].x))[0], [p, q] = [N[e.a], N[e.b]].sort((a, b) => a.x - b.x), b = atan2(q.y - p.y, q.x - p.x), L = hypot(q.x - p.x, q.y - p.y); for (let k = 0; k < L - 150; k += 20) assert.ok(free(p.x + cos(b) * k, p.y + sin(b) * k, b, 60), 'the alley narrows at ' + k);
  assert.ok(w.hides.every((o) => o.kind === 'hatch' || far(o, x, y) > 170), 'nothing else stands there');
});
test('the way over the low north roofs is open: up in the west, past him without touching the ground, and down beside the carriage', () => {
  const near = w.houses.filter((o) => o.y < 6860 && o.y > 6650 && o.x > 9000 && o.x < 9480).sort((a, b) => a.x - b.x), low = near.filter((o) => o.eave < 128); assert.ok(low.includes(h) && low.length >= 3, 'low roofs in a row');
  for (const run of [true, false]) { const s = empty('wolf', low[0].x, low[0].y, geo.floorAt(low[0].x, low[0].y, 400)); let least = 1e9; assert.ok(drive(s, low.slice(1).map((o) => [o.x, o.y]), run, 25, (p) => { least = min(least, p.z); }), 'he comes to ' + (s.player.x | 0) + ' ' + (s.player.y | 0)); assert.ok(least > 80, 'down to ' + (least | 0)); assert.ok(s.player.x > BEAT[1][0] + 40, 'past the end of his beat'); assert.ok(drive(s, [[9500, 6842]], false, 12), 'and on to the carriage'); for (let i = 0; i < 60; i++) sim.step(s, {}); assert.ok(s.player.ground && s.player.z < 5, 'and down again'); }
  const s = empty('wolf', low[0].door[0] + low[0].out[0] * 20, low[0].door[1] + low[0].out[1] * 20, 0), p = s.player; let up = 0; for (let i = 0; i < 60 * 8 && !up; i++) { sim.step(s, { x: -low[0].out[0], y: -low[0].out[1], run: true }); if (p.ground && p.z > 90) up = i / 60; } assert.ok(up, 'he gets up there from the alley');
});
