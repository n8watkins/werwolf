/* Nobody counts points. Whoever dies stays dead and is written down by name, somebody finds him or he is missing, and whoever saw the wolf remembers it. */
const test = require('node:test'), assert = require('node:assert');
for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require('../js/' + f + '.js');
const { sim, geo } = WW; if (!geo.world || !geo.world.houses) WW.buildWorld(7);
const game = (n, o) => { const s = sim.newGame(n || 5, Object.assign({ form: 'wolf' }, o)); sim.step(s, {}); return s; }, line = (s, o) => s.dead.find((l) => l.id === o.id);
/* The wolf far away from everybody, so that nobody dies or is seen but by what the test does. */
const apart = (s) => { const p = s.player; p.x = p.px = 1200; p.y = p.py = 9400; p.z = p.pz = geo.world.ground(p.x, p.y); s.animals = []; s.bosses.forEach((b) => { b.mode = 'idle'; }); return s; };

test('there is no score, no chain and no goal anywhere, and what still asks for points gets nothing', () => {
  const s = game(); for (const k of ['score', 'goals']) assert.ok(!(k in s), k); assert.ok(!('bonus' in s.night)); const was = JSON.stringify(s); assert.equal(WW.points(s, 'person', 100, 0, 0, 0, 'x'), undefined); assert.equal(JSON.stringify(s), was);
  const log = new Set(); for (let i = 0; i < 60 * 20; i++) { sim.step(s, { x: 1, y: 0, run: true, attack: i % 14 === 0 }); for (const f of s.fx) log.add(f.k); } for (const k of ['score', 'chain', 'chainlost', 'goal', 'goalstep']) assert.ok(!log.has(k), k);
});
test('every man of the watch has a name, and no name is there twice in one night', () => {
  for (let n = 1; n < 25; n++) { const s = game(n), seen = new Map(), look = () => { for (const l of [s.guards, s.night.off]) for (const o of l) { assert.match(o.name, /^[A-Z][a-z]+ [A-Z][a-z]+$/); assert.ok(!seen.has(o.name) || seen.get(o.name) === o.id, o.name + ' twice, night ' + n); seen.set(o.name, o.id); } }; look(); s.night.t = 119.9; for (let i = 0; i < 60 * 4; i++) { s.player.safe = 1; sim.step(s, {}); } look(); s.watch.alarm = 20; s.watch.waves = 3; assert.ok(seen.size > 40, 'men ' + seen.size); }
});
test('whoever dies is written down once: who he was, how, where and when', () => {
  const s = apart(game()), p = s.player, [a, b, c, d] = s.people.filter((o) => o.mode !== 'in'), g = s.guards[0], k = s.bosses.find((o) => o.kind === 'knight'), D = s.dead; assert.deepEqual(D, []);
  WW.hurt(s, a, 999, { heavy: true }); WW.hurt(s, a, 999, { heavy: true }); assert.equal(D.length, 1); assert.deepEqual([D[0].id, D[0].who, D[0].how, D[0].found, D[0].by, D[0].eaten, D[0].t], [a.id, 'person', 'claw', null, null, 0, s.time]); assert.ok(Math.hypot(D[0].x - a.x, D[0].y - a.y) < 2);
  p.attack = { k: 'lunge' }; WW.hurt(s, g, 9999, { heavy: true }); p.attack = null; assert.equal(line(s, g).how, 'bite'); assert.equal(line(s, g).name, g.name); assert.match(line(s, g).what, /of the watch$/); WW.hurt(s, k, 99999, { heavy: true }); assert.equal(line(s, k).name, 'The Black Knight');
  WW.hurt(s, c, 999, { fall: true, heavy: true }); assert.equal(line(s, c).how, 'fall'); d.x = d.px = 8601; d.y = d.py = 6005; d.z = 400; d.mode = 'down'; d.air = { vx: 0, vy: 0, vz: 0, from: 900, own: 1 }; for (let i = 0; i < 90 && d.hp > 0; i++) sim.step(s, {}); assert.equal(line(s, d) && line(s, d).how, 'throw');
  const e = s.animals.length; WW.hurt(s, { group: 'animal', kind: 'hare', hp: 1, x: 0, y: 0, z: 0 }, 9, {}); assert.equal(e, s.animals.length); assert.ok(!D.some((l) => l.who === 'animal'), 'no line for a hare'); assert.deepEqual(JSON.parse(JSON.stringify(D)), D);
});
test('a man of the watch who comes upon a body says so in the list, with his name and the place where it lies now', () => {
  const s = apart(game(7)), o = s.people.find((q) => q.mode !== 'in'), g = s.guards.find((q) => q.kind === 'bill'); s.people = [o]; s.guards = [g]; s.carts = []; WW.hurt(s, o, 999, { heavy: true }); const was = [line(s, o).x, line(s, o).y]; o.x = o.px = 8700; o.y = o.py = 6005; o.z = 0; Object.assign(g, { x: 8560, y: 6005, px: 8560, py: 6005, z: 0, pz: 0, heading: 0, mode: 'post', post: [8560, 6005, 0] }); const p = s.player; p.x = p.px = 9900; p.y = p.py = 6900; p.z = p.pz = 0;
  for (let i = 0; i < 60 * 3 && line(s, o).found === null; i++) { p.hidden = true; sim.step(s, {}); } const l = line(s, o); assert.ok(l.found > l.t); assert.equal(l.by, g.name); assert.ok(Math.hypot(l.x - 8700, l.y - 6005) < 30 && Math.hypot(l.x - was[0], l.y - was[1]) > 30); const t = l.found; WW.foundDead(s, o, { group: 'person', kind: 'smith', name: 'Alice' }); assert.deepEqual([l.found, l.by], [t, g.name], 'found once');
});
test('who saw the wolf is remembered, who saw him change is known for it, and the dead tell nothing', () => {
  const s = apart(game(3)), p = s.player, [a, b, c] = s.people.filter((o) => o.mode !== 'in'), g = s.guards[2]; s.saw.length = 0; sim.emit(s, 'gasp', { id: a.id }); sim.emit(s, 'gasp', { id: a.id }); sim.emit(s, 'spotted', { id: g.id }); sim.emit(s, 'gasp', { id: b.id }); assert.deepEqual(s.saw.map((o) => o.id), [a.id, g.id, b.id]);
  p.form = 'man'; sim.emit(s, 'gasp', { id: c.id }); assert.equal(s.saw.length, 3, 'a man is only a man'); c.knows = s.time + 50; sim.emit(s, 'changed', { to: 'man' }); p.form = 'wolf'; assert.equal(s.saw.length, 4); WW.hurt(s, b, 999, { heavy: true });
  WW.finish(s, 'dawn'); const M = WW.morning(s); assert.equal(M.saw.length, 3); assert.equal(M.saw[0].face, 1); assert.match(M.saw[0].text, /saw you change$/); assert.ok(M.saw.some((q) => q.name === g.name));
});
test('the morning says who is dead, who of them was found and by whom, and who is only missing', () => {
  let s = apart(game(4)); WW.finish(s, 'dawn'); let M = WW.morning(s); assert.equal(M.head, 'Morning.'); assert.equal(M.sum, 'Nobody died by your hand.'); assert.deepEqual([M.found, M.missing], [[], []]);
  s = apart(game(4)); const [a, b, c] = s.people.filter((o) => o.mode !== 'in'), g = s.guards[1]; a.name = 'Alice Webb'; for (const o of [a, b, c, g]) WW.hurt(s, o, 9999, { heavy: true }); s.time += 5; WW.foundDead(s, g, s.guards[3]); s.time += 5; WW.foundDead(s, a, s.guards[4]); WW.finish(s, 'dead'); s.over.by = 'bow'; WW.sum(s); M = WW.morning(s);
  assert.equal(M.head, 'They killed the wolf.'); assert.match(M.how, /^Killed by a crossbow, /); assert.equal(M.sum, 'Four died by your hand.'); assert.deepEqual(M.found.map((l) => l.name), [g.name, 'Alice Webb'], 'in the order they were found'); assert.ok(M.found[0].text.endsWith(' by ' + s.guards[3].name) && / found (in|by|at|on|under|outside) /.test(' ' + M.found[0].text), M.found[0].text); assert.equal(M.missing.length, 2); assert.ok(M.missing.every((l) => /^A[n]? /.test(l.name) && l.text === ''));
  assert.ok(!/undefined|NaN|null|\[object/.test(JSON.stringify(M)));
});
test('killed by one of the watch: the morning says what killed him, and a night from before the names says nothing about them', () => {
  for (const [kind, text] of [['bill', /^Killed by a guard with a bill, /], ['captain', /^Killed by the captain of the watch, /], ['lantern', /^Killed by a lantern bearer, /]]) { const s = apart(game(6)), g = s.guards[0]; g.kind = kind; s.player.safe = 0; assert.ok(WW.hurtPlayer(s, 9999, g)); WW.sum(s); assert.match(WW.morning(s).how, text); }
  const r = WW.summary(apart(game(6)), 'left'); assert.match(WW.nightText([r]), /Dead: 0, found: 0/); delete r.dead; delete r.found; delete r.saw; assert.ok(!/Dead|undefined/.test(WW.nightText([r])));
});
test('health, breath and hunger are on the screen only while they matter', () => {
  const el = () => ({}); if (!globalThis.document) Object.defineProperty(globalThis, 'document', { value: { getElementById: el, querySelector: el }, configurable: true, writable: true }); if (!globalThis.window) globalThis.window = globalThis; if (!WW.makeBars) require('../js/view.js'); const s = apart(game()), p = s.player; let bars = WW.makeBars(); p.hunger = 20; s.guards = []; const see = (secs, taught) => { let v; for (let i = 0; i <= secs * 60; i++) v = bars(s, 1 / 60, taught); return Object.keys(v).filter((k) => v[k]).join(' '); };
  assert.equal(see(1), '', 'well, rested and fed: nothing'); p.stamina = 60; assert.equal(see(0), 'breath'); p.stamina = 100; assert.equal(see(1), 'breath', 'it does not flicker'); assert.equal(see(1), ''); p.hp -= 10; assert.equal(see(0), 'health'); assert.equal(see(3), 'health'); assert.equal(see(2), '', 'a scratch is forgotten'); p.hp = WW.maxHp(p) * 0.4; assert.equal(see(20), 'health', 'badly hurt it stays'); p.hp = WW.maxHp(p); see(9); p.hunted = 2; assert.equal(see(1), 'health'); p.hunted = 0; see(9);
  p.hunger = 55; assert.equal(see(10), 'hunger'); p.hunger = 10; assert.equal(see(1), 'hunger', 'after a meal you see what it did'); assert.equal(see(6), ''); assert.equal(see(1, true), 'hunger'); s.mode = 'day'; p.hunger = 90; assert.equal(see(0), '', 'by day nobody is hungry');
});
