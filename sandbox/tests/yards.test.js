/* What js/yards.js draws in the yards of the town: it may look like anything, but it has to stay on the block that stops him, carries him and hides him. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { WW, town } = require('./bodies_pic.js');
for (const f of ['crowd', 'guards', 'boss', 'animals', 'wood']) if (!(WW.ANIMAL && f === 'animals')) require('../js/' + f + '.js');
for (const f of ['street_look', 'country', 'yards', 'draw', 'draw_wood']) require('../js/' + f + '.js');
town(); const w = WW.buildWorld(7), Y = WW.yards, EAST = WW.country.EAST, parts = w.parts.filter((p) => p.x > EAST && Y.of(p)), bushes = w.hides.filter((h) => h.kind === 'bush' && h.x > EAST);
/* Every corner of one thing in the frame of its block, with its surface and its glow. */
const built = (p) => { const m = WW.mesh(4000); m.frame(p.x, p.y, 0, p.a); Y.of(p)(m, p); const d = m.done(), f = new Float32Array(d.data), b = new Uint8Array(f.buffer), c = Math.cos(p.a), s = Math.sin(p.a), out = []; for (let i = 0; i < d.n; i++) { const x = f[i * 6] - p.x, y = f[i * 6 + 2] - p.y; out.push({ u: x * c + y * s, v: y * c - x * s, h: f[i * 6 + 1], mat: b[i * 24 + 15], em: b[i * 24 + 19] }); } return out; };

test('every stack, pen, crate, cart and heap of hay in the town has a shape of its own', () => {
  const kinds = {}; for (const p of parts) kinds[p.kind] = (kinds[p.kind] || 0) + 1; for (const p of w.parts) if (p.x > EAST && !p.room && ['hay', 'cart', 'crates', 'logs'].includes(p.kind)) assert.ok(Y.of(p), p.kind + ' at ' + p.x + ',' + p.y + ' is still a plain block');
  console.log('# ' + JSON.stringify(kinds) + ', ' + bushes.length + ' bushes'); assert.ok(kinds.hay > 50 && kinds.crates > 80 && kinds.logs > 70 && kinds.palings > 100 && kinds.cart > 4 && bushes.length > 10);
});
test('nothing stands out of the block he runs into, and what he climbs is as high as it looks', () => {
  const worst = {}; for (const p of parts) { const P = built(p), k = p.kind, over = k === 'hay' ? 9 : k === 'cart' ? 3.5 : 7, short = k === 'logs' && !p.plain ? 8 : 6, solid = P.filter((q) => q.mat !== 1 && !(k === 'hay' && q.mat === 10) && !(k === 'cart' && q.u > p.hw + 1)); /* not the dark earth under it, not the fork in the hay and not the shafts of the cart, which were thin air before too */ let top = 0;
    for (const q of solid) { const o = Math.max(Math.abs(q.u) - p.hw, Math.abs(q.v) - p.hd); worst[k] = Math.max(worst[k] || 0, o); assert.ok(o < over, k + ' at ' + (p.x | 0) + ',' + (p.y | 0) + ' stands ' + o.toFixed(1) + ' out of its block'); assert.ok(q.h > -1 + Math.min(0, p.base), k + ' goes into the ground'); top = Math.max(top, q.h); }
    assert.ok(top < p.top + 9, k + ' is ' + (top - p.top).toFixed(1) + ' higher than what carries him'); if (k !== 'cart') assert.ok(top > p.top - short, k + ' at ' + (p.x | 0) + ',' + (p.y | 0) + ' ends ' + (p.top - top).toFixed(1) + ' below his feet'); if (p.base < 1) assert.ok(Math.min(...solid.map((q) => q.h)) < 0.6, k + ' hovers'); }
  console.log('# out of the block at most ' + JSON.stringify(worst, (k, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));
});
/* The card draws no face from its back: boards with one face are a wall from the one side and open air from the other, though they stop him and hide him all the same. */
test('nobody looks through a pen, a stack or a crate, from whichever side', () => {
  for (const p of parts) if (['palings', 'logs', 'crates'].includes(p.kind)) { const m = WW.mesh(4000); m.frame(0, 0, 0, 0); Y.of(p)(m, Object.assign({}, p, { a: 0 })); const d = m.done(), f = new Float32Array(d.data), way = new Int8Array(f.buffer), seen = [0, 0]; for (let i = 0; i < d.n; i += 3) { if (Math.abs(way[i * 24 + 14]) < 60) continue; const [A, B, C] = [0, 1, 2].map((j) => [f[(i + j) * 6], f[(i + j) * 6 + 1]]), a = ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2; seen[way[i * 24 + 14] > 0 ? 0 : 1] += Math.abs(a); }
    const whole = 2 * p.hw * (p.top - p.base); for (const s of [0, 1]) assert.ok(seen[s] > whole * 0.72, p.kind + ' at ' + (p.x | 0) + ',' + (p.y | 0) + ' is open from ' + (s ? 'behind' : 'in front') + ': ' + Math.round((100 * seen[s]) / whole) + '% closed'); }
});
test('drawing the yards changes nothing in the world he plays in', () => {
  const say = () => JSON.stringify([w.parts, w.hides, w.trees.length, w.houses.length], (k, v) => (k === 'q' ? undefined : v)), before /* q only marks which look-up saw a part last */ = say(); WW.buildMeshes(w); assert.strictEqual(say(), before);
});
/* A bush that hides him has a body: seen from any side leaves lie behind leaves, and it stands on the ground. */
test('a bush of the town stands on stems from one root, and nobody sees through its middle', () => {
  for (const [i, h] of bushes.entries()) { const m = WW.mesh(4000); Y.bush(m, h, 0, i + 3); const d = m.done(), f = new Float32Array(d.data), b = new Uint8Array(f.buffer), c = new DataView(d.cards.buffer, d.cards.byteOffset, d.cards.byteLength), C = []; for (let j = 0; j < d.cards.byteLength; j += 24) { C.push([c.getFloat32(j, true) - h.x, c.getFloat32(j + 4, true), c.getFloat32(j + 8, true) - h.y, d.cards[j + 19] * 2]); assert.strictEqual(d.cards[j + 15], WW.country.TILE.hazel, 'no bare twigs'); }
    let stems = 0; for (let j = 0; j < d.n; j++) if (b[j * 24 + 15] === 8 && f[j * 6 + 1] < 0 && Math.hypot(f[j * 6] - h.x, f[j * 6 + 2] - h.y) < 7) stems++; assert.ok(stems > 6, 'it has a root');
    for (let j = 0; j < 12; j++) { const a = j * TAU12, x = Math.cos(a), y = Math.sin(a); for (const z of [0.25, 0.45, 0.65]) { const n = C.filter((q) => Math.abs(q[2] * x - q[0] * y) < q[3] * 0.6 && Math.abs(q[1] - h.r * z) < q[3] * 0.6).length; assert.ok(n >= 6, 'only ' + n + ' sprays between him and who looks at the bush at ' + (h.x | 0) + ',' + (h.y | 0)); } }
    assert.ok(Math.max(...C.map((q) => Math.hypot(q[0], q[2]))) < h.r * 1.1, 'it is no wider than what hides him'); }
});
const TAU12 = Math.PI / 6;
/* js/gfx.js lays paving on everything flat between 0.35 and 3: earth and turf that lie in there turn into green cobbles. */
test('beds and lawns lie below the paving and run out into the earth round them', () => {
  assert.ok(Y.LOW < 0.35); for (const d of w.dress.filter((q) => q.k === 'garden' && q.x > EAST)) { const m = WW.mesh(4000); m.frame(0, 0, 0, 0); Y.garden(m, d); const q = m.done(), f = new Float32Array(q.data), b = new Int8Array(q.data), far = new Set(); for (let i = 0; i < q.n; i++) if (b[i * 24 + 15] === 1 && b[i * 24 + 13] > 120 && f[i * 6 + 1] < 3) { assert.ok(f[i * 6 + 1] < 0.35, 'a bed lies at ' + f[i * 6 + 1]); far.add(Math.round(10 * Math.max(Math.abs(f[i * 6]) - d.hw, Math.abs(f[i * 6 + 2]) - d.hd))); } assert.ok(far.size > 8, 'its edge is a straight line'); }
});
test('with ?look=old there is nothing of it, and every script finds its way without it', () => {
  const box = { WW: { hex: WW.hex } }; vm.createContext(box); vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/yards.js'), 'utf8'), box); assert.strictEqual(box.WW.yards, null);
  assert.match(fs.readFileSync(path.join(__dirname, '../js/view.js'), 'utf8'), /h\.kind === 'bush' && !WW\.yards/, 'the green ball is only drawn in the old look');
});
