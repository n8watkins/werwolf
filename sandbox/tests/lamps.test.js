// The lamps of the town as things: a frame round the flame, a little roof, and a hook on the wall or a foot on the ground. Read from the faces, no card is needed. node --test tests/lamps.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'draw', 'draw_wood']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo } = WW, { hypot, abs, min, max } = Math;
const w = WW.buildWorld(7), M = WW.buildMeshes(w); geo.use(w); const always = M.filter((m) => !m.when), day = M.filter((m) => m.when === 'day');
/* The triangles of a list near a lamp, each as three corners [x, up, y] measured from the flame, and its colour. */
const round = (list, l, far) => { const r = []; for (const m of list) { if (hypot(m.x - l.x, m.z - l.y) > 720) continue; const f = new Float32Array(m.data), b = new Uint8Array(m.data); for (let i = 0; i < m.n; i += 3) { const p = [0, 1, 2].map((k) => [f[(i + k) * 6] - l.x, f[(i + k) * 6 + 1] - l.z, f[(i + k) * 6 + 2] - l.y]); if (p.every((q) => hypot(q[0], q[2]) < far)) r.push({ p, ink: [b[i * 24 + 16], b[i * 24 + 17], b[i * 24 + 18]] }); } } return r; };
const IRON = [0x33, 0x32, 0x3a], iron = (t) => t.ink.every((v, k) => abs(v - IRON[k]) < 2), some = w.lamps.filter((l, i) => !l.fire && (i % 6 === 0 || l.z !== 82 || l.on)); // the baskets in the market: tests/market.test.js

test('every lamp has a plate, four bars, a roof with a point and horn in its sides by day, and leaves the flame in the middle free', () => {
  for (const l of some) {
    const t = round(always, l, 9.7), own = t.filter(iron), at = own.flatMap((q) => q.p), name = `lamp at ${l.x | 0}, ${l.y | 0}`; assert.ok(own.length >= 40, name + ' has no frame');
    assert.ok(at.some((q) => q[1] > 11 && q[1] < 16 && hypot(q[0], q[2]) < 0.1), name + ' has no point on its roof'); assert.ok(own.some((q) => q.p.every((c) => abs(c[1] - 5.4) < 0.01 && hypot(c[0], c[2]) > 9)), name + ' has no roof');
    const bars = new Set(at.filter((q) => abs(q[1] + 5) < 0.01 && abs(hypot(q[0], q[2]) - 7.07) < 0.8).map((q) => Math.round(Math.atan2(q[2], q[0]) / (Math.PI / 4) * 2))); assert.ok(bars.size >= 4, name + ' has no bars');
    for (const q of t) assert.ok(!q.p.some((c) => hypot(c[0], c[2]) < 3.5 && abs(c[1]) < 4.5), name + ': something stands in the flame'); assert.ok(round(day, l, 9.7).filter((q) => q.p.every((c) => abs(c[1]) < 5.5)).length >= 8, name + ' is empty by day');
  }
});
test('every lamp hangs from an arm that goes into a wall, or stands on a post with a foot', () => {
  let arms = 0, feet = 0; for (const l of some) {
    const low = w.ground(l.x, l.y) - l.z, all = round(always, l, 60), post = all.filter((q) => q.p.every((c) => hypot(c[0], c[2]) < 4) && min(...q.p.map((c) => c[1])) < low + 1 && max(...q.p.map((c) => c[1])) > -7), foot = all.filter((q) => q.p.every((c) => hypot(c[0], c[2]) < 14 && c[1] > low - 4 && c[1] < low + 6)); if (post.length && foot.length > 12) { feet++; continue; }
    const hook = all.filter((q) => iron(q) && q.p.every((c) => hypot(c[0], c[2]) < 1) && max(...q.p.map((c) => c[1])) > 19); assert.ok(hook.length, `lamp at ${l.x | 0}, ${l.y | 0} hangs from nothing`); const top = max(...hook.flatMap((q) => q.p.map((c) => c[1])));
    assert.ok(all.some((q) => q.p.some((c) => abs(c[1] - top) < 4.5 && hypot(c[0], c[2]) > 12 && geo.near(l.x + c[0], l.y + c[2], 0).some((p) => (p.kind === 'house' || (l.on && p.kind === 'post')) && l.z + c[1] > p.base && l.z + c[1] < p.top))), `the arm of the lamp at ${l.x | 0}, ${l.y | 0} ends in the air`); arms++;
  }
  console.log(`# of ${some.length} lamps ${arms} hang and ${feet} stand`); assert.ok(arms > feet && feet > 0); // how many stand is up to where the houses are
});
test('no awning of a shop runs through a lamp', () => { for (const l of w.lamps) for (const q of round(always, l, 700)) { const h = q.p.map((c) => Math.round(c[1] + l.z)); if (!h.every((v) => v === 82 || v === 70) || !h.includes(82) || !h.includes(70)) continue; const x = q.p.map((c) => c[0]), y = q.p.map((c) => c[2]), s = [0, 1, 2].map((i) => { const j = (i + 1) % 3; return (x[j] - x[i]) * -y[i] - (y[j] - y[i]) * -x[i]; }); assert.ok(!(s.every((v) => v > 0) || s.every((v) => v < 0)), `lamp at ${l.x | 0}, ${l.y | 0}`); } });
test('the lantern hung out for a while has a plate, bars, a cap and an arm to its wall, and leaves its flame free', () => {
  const box = [], cap = [], G = { box: (x, z, y, X, Y, Z) => box.push([x, z, y, hypot(...X) / 2, hypot(...Y) / 2, hypot(...Z) / 2]), cap: (...a) => cap.push(a) }; WW.lantern(G, { x: 100, y: 200, z: 70, wall: [84, 200] }); assert.ok(box.length + cap.length < 14);
  for (const b of box) assert.ok(!(abs(b[0] - 100) < b[3] + 2 && abs(b[1] - 70) < b[4] + 3 && abs(b[2] - 200) < b[5] + 2), 'in the flame'); assert.ok(box.some((b) => b[1] < 67) && box.some((b) => b[1] > 73)); assert.equal(box.filter((b) => b[4] > 3.5).length, 4); assert.ok(cap.some((c) => c[3] === 84 || c[0] === 84));
});
