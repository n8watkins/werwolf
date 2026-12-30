/* The village and the wood as they are really played, with the new look on. wood.draw.test.js measures the old shapes only: it does not load js/country.js. */
const test = require('node:test'), assert = require('node:assert'), { WW, town } = require('./bodies_pic.js');
for (const f of ['crowd', 'guards', 'boss', 'animals', 'wood']) if (!(WW.ANIMAL && f === 'animals')) require('../js/' + f + '.js');
for (const f of ['street_look', 'country', 'draw', 'draw_wood']) require('../js/' + f + '.js');
town(); const l = WW.buildMeshes(WW.buildWorld(7)), all = l.concat(l.night), both = all.flatMap((c) => (c.far ? [c, c.far] : [c])), size = (q) => q.data.byteLength + (q.cards ? q.cards.byteLength : 0);

test('town and wood with their leaves stay inside the memory they may take', () => {
  assert.ok(WW.look && WW.country, 'the new look is on'); const MB = both.reduce((a, q) => a + size(q), 0) / 1e6, near = all.reduce((a, c) => a + c.n, 0) / 3, cards = both.reduce((a, q) => a + (q.cards ? q.cards.length / 24 : 0), 0);
  console.log('# ' + MB.toFixed(2) + ' MB, ' + Math.round(near) + ' triangles near, ' + cards + ' cards'); assert.ok(cards > 50000, 'the leaves are there'); assert.ok(MB <= 50, 'town and wood together take ' + MB.toFixed(2) + ' MB, 50 is the most'); assert.ok(near < 675000);
});
/* The people are drawn before the ground and bind the pictures of their skin and cloth themselves. In a slot that the ground reads from too, the ground lost its paths as soon as a villager was in the picture. */
test('the pictures of the ground have slots that no body uses', () => {
  const fs = require('fs'), dir = require('path').join(__dirname, '../js/'), taken = new Map(); for (const f of ['folk', 'knight', 'man', 'wolf_body']) for (const q of fs.readFileSync(dir + f + '.js', 'utf8').matchAll(/\bbind\([\w.]+, (\d+),/g)) taken.set(+q[1], f + '.js');
  assert.ok(taken.size > 3, 'the slots of the bodies are found'); const units = { ...WW.look.units, ...WW.country.units }; assert.strictEqual(new Set(Object.values(units)).size, Object.keys(units).length, 'each has its own'); for (const k in units) assert.ok(!taken.has(units[k]), k + ' shares slot ' + units[k] + ' with ' + taken.get(units[k]));
});
/* What one sees of a cottage is crooked, what stops him and carries him is not (js/city.js): so nothing may stand out far from it. */
test('the crooked roofs and worn corners of the village stay on the smooth ones he climbs', () => {
  let roofs = 0, walls = 0, uneven = 0; const w = WW.geo.world;
  for (const h of w.houses) { if (!(h.x < WW.country.EAST) || h.room) continue; const lu = ((h.seed % 7) - 3) * 0.013, lv = ((h.seed % 5) - 2) * 0.012, c = Math.cos(h.a), s = Math.sin(h.a), sl = h.rise / h.hd, eave = new Set();
    for (const q of all) { const f = new Float32Array(q.data), b = new Int32Array(q.data); for (let i = 0; i < q.n; i++) { const o = i * 6, m = b[o + 3] >>> 24, x = f[o] - h.x, y = f[o + 2] - h.y, z = f[o + 1]; if ((m !== 3 && m !== 2) || Math.abs(x) > 200 || Math.abs(y) > 200) continue; const u = x * c + y * s - lu * z, v = y * c - x * s - lv * z; if (Math.abs(u) > h.hw + 9 || Math.abs(v) > h.hd + 9) continue;
      if (m === 3) { roofs++; assert.ok(z < h.eave + sl * (h.hd - Math.abs(v)) + (Math.abs(v) < 12 ? 7 : 4), 'straw stands ' + (z - h.eave - sl * (h.hd - Math.abs(v))).toFixed(1) + ' above the roof'); if (Math.abs(v) > h.hd + 2) eave.add(Math.round(z * 2)); } else { walls++; assert.ok(Math.abs(u) < h.hw + 1.5 && Math.abs(v) < h.hd + 1.5, 'daub stands out of the wall'); } } }
    if (eave.size > 6) uneven++; }
  console.log('# ' + roofs + ' corners of straw, ' + walls + ' of daub, ' + uneven + ' roofs with an uneven edge'); assert.ok(roofs > 500 && walls > 300 && uneven > 5);
});
/* He leaps from tree to tree, so a crown is seen from above and from the next one. Its heart may not lie bare as a dark dome, a bough may not end in a square stump. */
test('leaves lie over the heart of every crown he can hide in, and its boughs run out to a point', () => {
  let n = 0, low = 1e9; for (const t of WW.geo.world.trees.filter((q) => q.boughs && q.x < WW.country.EAST)) { n++; const m = WW.mesh(4000); WW.country.tree(m, t); const d = m.done(), f = new Float32Array(d.data), b = new Uint32Array(d.data), c = new DataView(d.cards.buffer, d.cards.byteOffset, d.cards.byteLength), top = t.z + t.h;
    let over = 0; for (let i = 0; i < d.cards.byteLength; i += 24) if (Math.hypot(c.getFloat32(i, true) - t.x, c.getFloat32(i + 8, true) - t.y) < t.crown * 0.6 && c.getFloat32(i + 4, true) > top + t.crown * 0.3) over++; low = Math.min(low, over); assert.ok(over >= 8, 'only ' + over + ' sprays over the heart of the tree at ' + (t.x | 0) + ',' + (t.y | 0));
    for (const o of t.boughs) { const cs = Math.cos(o.a), sn = Math.sin(o.a), at = []; for (let i = 0; i < d.n; i++) { const x = f[i * 6] - t.x, y = f[i * 6 + 2] - t.y, z = f[i * 6 + 1]; if (b[i * 6 + 3] >>> 24 === 8 && Math.abs(y * cs - x * sn) < 9 && Math.abs(z - o.top) < 9.5) at.push([x * cs + y * sn, y * cs - x * sn, z]); }
      const far = Math.max(...at.map((q) => q[0])), end = at.filter((q) => q[0] > far - 1); assert.ok(far > o.len + 20, 'the bough stops where he stops'); for (const e of end) assert.ok(Math.abs(e[1] - end[0][1]) < 0.5 && Math.abs(e[2] - end[0][2]) < 0.5, 'the bough at ' + (t.x | 0) + ',' + (t.y | 0) + ' ends in a stump'); } }
  console.log('# ' + n + ' crowns, at least ' + low + ' sprays over each heart'); assert.ok(n > 80);
});
/* Fallen leaves lie where wind and feet bring them: against walls, beside the ruts, under trees. Where people walk hardly one is left. */
test('the trodden way is nearly free of fallen leaves, and they lie in drifts against the walls', () => {
  const w = WW.geo.world, map = WW.country.wear(w), on = [0, 0], wall = [0, 0], open = [0, 0], /* the foot of a wall belongs to the wall, also where the way goes right up to it */ which = (x, y) => (near(x, y) ? wall : map.at(x, y) > 0.47 ? on : open), houses = w.houses.filter((h) => h.x < WW.country.EAST), near = (x, y) => houses.some((h) => { const c = Math.cos(h.a), s = Math.sin(h.a), u = Math.abs((x - h.x) * c + (y - h.y) * s) - h.hw, v = Math.abs((y - h.y) * c - (x - h.x) * s) - h.hd, d = Math.max(u, v); return d > 0 && d < 30; }), inside = (x, y) => x > 5150 && x < 5900 && y > 7300 && y < 9000;
  for (const q of all) if (q.cards) { const f = new DataView(q.cards.buffer, q.cards.byteOffset, q.cards.byteLength); for (let i = 0; i < q.cards.byteLength; i += 24) if (f.getUint8(i + 15) === WW.country.TILE.litter) { const x = f.getFloat32(i, true), y = f.getFloat32(i + 8, true); if (!inside(x, y)) continue; which(x, y)[0]++; } }
  for (let y = 7302; y < 9000; y += 8) for (let x = 5152; x < 5900; x += 8) which(x, y)[1]++;
  const [a, b, c] = [on, wall, open].map((q) => (q[0] / q[1]) * 1000); console.log('# fallen leaves to the same ground: ' + a.toFixed(1) + ' on the way, ' + b.toFixed(1) + ' against walls, ' + c.toFixed(1) + ' elsewhere'); assert.ok(on[1] > 500 && wall[1] > 500, 'there is a way and there are walls'); assert.ok(a < b * 0.03, 'the way is swept by feet'); assert.ok(b > c * 3, 'they gather at the walls');
});
/* What carries him in a crown is a plain block in the world. Drawn as well, it lay on the bough as a pale plank, in the village and in the town. */
test('no tree shows the block he stands on', () => {
  let n = 0; for (const t of WW.geo.world.trees) for (const o of t.boughs || []) { n++; const c = Math.cos(o.a), s = Math.sin(o.a); for (const q of all) { if (Math.hypot(q.x - t.x, q.z - t.y) > 1500) continue; const f = new Float32Array(q.data), b = new Uint32Array(q.data); for (let i = 0; i < q.n; i++) { const x = f[i * 6] - t.x, y = f[i * 6 + 2] - t.y, m = b[i * 6 + 3] >>> 24; if (m !== 7 && m !== 8 && Math.abs(f[i * 6 + 1] - o.top) < 0.2 && Math.abs(y * c - x * s) < 12 && x * c + y * s > 0 && x * c + y * s < o.len + 12) assert.fail('a block lies in the tree at ' + (t.x | 0) + ',' + (t.y | 0)); } } }
  console.log('# ' + n + ' boughs without a block'); assert.ok(n > 300);
});
test('no square of leaves is left out because it has nothing solid in it', () => { for (const c of all) if (c.cards && c.cards.length) assert.ok(c.n > 0, 'js/gfx.js leaves out a square without a triangle'); });
test('the leaves end at the town, so its streets keep the look that was approved', () => {
  let most = 0; for (const q of both) if (q.cards) { const f = new DataView(q.cards.buffer, q.cards.byteOffset, q.cards.byteLength); for (let i = 0; i < q.cards.byteLength; i += 24) if (f.getFloat32(i + 8, true) < 10800) most = Math.max(most, f.getFloat32(i, true)); } /* south of 10860 is the far bank of the river */
  console.log('# the last leaf stands at ' + Math.round(most) + ', the town begins at ' + WW.country.EAST); assert.ok(most > 5400 && most < WW.country.EAST + 400);
});
