/* The village's own animals: a cow to a pen, cats on the thatch, rats and birds, and nothing big out of the wood. */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require('../js/' + f + '.js');
const WW = globalThis.WW, { geo, sim } = WW, { hypot } = Math; WW.buildWorld(7); const w = geo.world, V = w.spots.village, pens = w.dress.filter((d) => d.k === 'mire');
const game = (mode, x, y, form) => { const s = sim.newGame(5, { mode, form: form || 'man' }), p = s.player; p.x = p.px = x; p.y = p.py = y; s.animals = []; WW.mod.animals.init(s); return s; }, run = (s, secs, each) => { for (let i = 0; i < secs * 60; i++) { sim.step(s, {}); s.guards = []; s.bosses = []; s.player.hunger = 0; s.player.hp = 100; if (each) each(i); } };
/* The night begins where he stands. */
test('the village has animals of its own, by day and by night', () => {
  for (const mode of ['day', 'night']) { const s = game(mode, V.x, V.y), kinds = {}; let big = 0, n = 0; run(s, 10); run(s, 60, (i) => { if (i % 60) return; n++; for (const o of s.animals) if (o.hp > 0 && o.mode !== 'gone' && w.village.inside(o.x, o.y)) { kinds[o.kind] = (kinds[o.kind] || 0) + 1; if (o.kind === 'deer' || o.kind === 'boar') big++; } }); console.log('# ' + mode + ' ' + JSON.stringify(kinds)); assert.ok(kinds.cow && (kinds.cat || 0) + (kinds.rat || 0) > 0 && (kinds.bird || 0) + (kinds.crow || 0) > 0, JSON.stringify(kinds)); assert.ok(big < n * 0.2, 'deer in the street: ' + big); }
});
test('each pen has one cow, and it stays there', () => {
  assert.equal(pens.length, 2); const s = game('day', V.x, V.y); let far = 0; run(s, 90, () => { for (const o of s.animals) if (o.pen && o.alert < 0.3 && o.mode === 'idle') far = Math.max(far, hypot(o.x - pens[o.pen - 1].x, o.y - pens[o.pen - 1].y)); }); assert.deepEqual(s.animals.filter((o) => o.pen).map((o) => o.pen).sort(), [1, 2]); assert.ok(far < 90, 'went ' + far);
});
test('a cow that was killed is not replaced this night', () => {
  const s = game('night', V.x, V.y); run(s, 3); const o = s.animals.find((q) => q.pen === 1); WW.hurt(s, o, 999, { heavy: true }); run(s, 80); s.player.x = 3000; s.player.y = 3000; run(s, 5); s.player.x = V.x; s.player.y = V.y; run(s, 10); assert.ok(!s.animals.some((q) => q.pen === 1 && q.hp > 0)); assert.equal(JSON.stringify(JSON.parse(JSON.stringify(s.wild))), JSON.stringify(s.wild), 'plain data');
});
