/* The village's own animals: a cow to a pen, cats on the thatch, rats and birds, and nothing big out of the wood. */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require('../js/' + f + '.js');
const WW = globalThis.WW, { geo, sim } = WW, { hypot } = Math; WW.buildWorld(7); const w = geo.world, V = w.spots.village, pens = w.dress.filter((d) => d.k === 'mire');
const game = (mode, x, y, form, seed) => { const s = sim.newGame(seed || 5, { mode, form: form || 'man' }), p = s.player; p.x = p.px = x; p.y = p.py = y; s.animals = []; WW.mod.animals.init(s); return s; }, run = (s, secs, each) => { for (let i = 0; i < secs * 60; i++) { sim.step(s, {}); s.guards = []; s.bosses = []; s.player.hunger = 0; s.player.hp = 100; if (each) each(i); } };
/* The night begins where he stands. */
test('the village has animals of its own, by day and by night', () => {
  for (const mode of ['day', 'night']) { const kinds = {}; let big = 0, n = 0; for (const seed of [5, 8, 9]) /* in one night of five no cat and no rat comes by in the first minute */ { const s = game(mode, V.x, V.y, 'man', seed); run(s, 10); run(s, 60, (i) => { if (i % 60) return; n++; for (const o of s.animals) if (o.hp > 0 && o.mode !== 'gone' && w.village.inside(o.x, o.y)) { kinds[o.kind] = (kinds[o.kind] || 0) + 1; if (o.kind === 'deer' || o.kind === 'boar') big++; } }); } console.log('# ' + mode + ' ' + JSON.stringify(kinds)); assert.ok(kinds.cow && (kinds.cat || 0) + (kinds.rat || 0) > 0 && (kinds.bird || 0) + (kinds.crow || 0) > 0, JSON.stringify(kinds)); assert.ok(big < n * 0.2, 'deer in the street: ' + big); }
});
/* Red, green and blue were thrown each for themselves once, and Tom's goat came out mint green. */
test('an animal is lighter or darker than its kind, never of another colour', () => {
  let n = 0; const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), off = (a, b) => { const q = a.map((v, i) => v / b[i]); return Math.max(...q) / Math.min(...q) - 1; };
  for (let seed = 1; seed < 9; seed++) { const s = game('day', V.x, V.y, 'man', seed); run(s, 20); for (const o of s.animals) if (o.tone && Math.max(...o.tone) < 1) { n++; const d = Math.min(...WW.ANIMAL[o.kind].tones.map((t) => off(o.tone, hex(t)))); assert.ok(d < 0.07, o.kind + ' is off its colour by ' + d.toFixed(3)); } } assert.ok(n > 20, 'only ' + n);
});
test('each pen has one cow, and it stays there', () => {
  assert.equal(pens.length, 2); const s = game('day', V.x, V.y); let far = 0; run(s, 90, () => { for (const o of s.animals) if (o.pen && o.alert < 0.3 && o.mode === 'idle') far = Math.max(far, hypot(o.x - pens[o.pen - 1].x, o.y - pens[o.pen - 1].y)); }); assert.deepEqual(s.animals.filter((o) => o.pen).map((o) => o.pen).sort(), [1, 2]); assert.ok(far < 90, 'went ' + far);
});
test('a cow that was killed is not replaced this night', () => {
  const s = game('night', V.x, V.y); run(s, 3); const o = s.animals.find((q) => q.pen === 1); WW.hurt(s, o, 999, { heavy: true }); run(s, 80); s.player.x = 3000; s.player.y = 3000; run(s, 5); s.player.x = V.x; s.player.y = V.y; run(s, 10); assert.ok(!s.animals.some((q) => q.pen === 1 && q.hp > 0)); assert.equal(JSON.stringify(JSON.parse(JSON.stringify(s.wild))), JSON.stringify(s.wild), 'plain data');
});
test('a dead cow and a dead deer lie where they fell for as long as the night lasts, a mouse does not', () => {
  const s = game('night', V.x, V.y, 'man'); run(s, 5); const L = s.animals.filter((o) => o.kind === 'cow').slice(0, 1), like = (kind) => { const o = Object.assign(JSON.parse(JSON.stringify(L[0])), { id: s.next++, kind, breed: undefined, pen: null }); s.animals.push(o); return o; }; assert.ok(L.length); L.push(like('deer'), like('mouse'));
  const at = L.map((o) => { WW.hurt(s, o, 9999, { heavy: true }); return [o.x, o.y]; }); assert.ok(L.every((o) => o.mode === 'dead')); run(s, 150); for (const i of [0, 1]) { assert.ok(s.animals.includes(L[i]), L[i].kind + ' is gone'); assert.equal(L[i].mode, 'dead'); assert.ok(hypot(L[i].x - at[i][0], L[i].y - at[i][1]) < 60); } assert.ok(!s.animals.includes(L[2]), 'the mouse');
});
