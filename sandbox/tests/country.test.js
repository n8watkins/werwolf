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
test('no square of leaves is left out because it has nothing solid in it', () => { for (const c of all) if (c.cards && c.cards.length) assert.ok(c.n > 0, 'js/gfx.js leaves out a square without a triangle'); });
test('the leaves end at the town, so its streets keep the look that was approved', () => {
  let most = 0; for (const q of both) if (q.cards) { const f = new DataView(q.cards.buffer, q.cards.byteOffset, q.cards.byteLength); for (let i = 0; i < q.cards.byteLength; i += 24) if (f.getFloat32(i + 8, true) < 10800) most = Math.max(most, f.getFloat32(i, true)); } /* south of 10860 is the far bank of the river */
  console.log('# the last leaf stands at ' + Math.round(most) + ', the town begins at ' + WW.country.EAST); assert.ok(most > 5400 && most < WW.country.EAST + 400);
});
