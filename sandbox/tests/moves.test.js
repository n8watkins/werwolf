const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'sim', 'night', 'body', 'fight', 'moves']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo, sim } = WW, M = WW.MOVES, { hypot } = Math;
/* Bare ground, and dummies that only stand: the watch is not loaded, so nobody moves or strikes by himself. */
WW.GUARD = { bill: { block: 0, wear: 40 }, captain: { block: 1, wear: 26 } };
const flat = (parts, size) => { const w = WW.newWorld(1); w.parts = (parts || []).map(geo.part); w.spots.start = { x: 2000, y: 2000, a: 0 }; geo.use(w); const s = sim.newGame(1, { form: 'wolf' }), p = s.player; if (size) { p.size = size; WW.become(s, 'wolf'); p.hp = WW.maxHp(p); } p.hunger = 0; return s; };
let id = 100;
const body = (group, kind, x, y, r, hp, more) => Object.assign({ id: ++id, group, kind, x, y, z: 0, px: x, py: y, pz: 0, r, tall: 60, heading: Math.PI, hp, max: hp, mode: 'walk', t: 0, speed: 0 }, more);
const guard = (s, dx, dy, more) => { const g = body('guard', 'bill', 2000 + dx, 2000 + (dy || 0), 11, 500, Object.assign({ mode: 'chase', aware: 100, wind: 0, rest: 0, open: 0, wear: 0, stagger: 0 }, more)); s.guards.push(g); return g; };
const person = (s, dx) => { const o = body('person', 'monk', 2000 + dx, 2000, 10, 18); s.people.push(o); return o; };
const animal = (s, dx) => { const o = body('animal', 'deer', 2000 + dx, 2000, 15, 30); s.animals.push(o); return o; };
/* One step, and what happened in it: every blow with the attack's own clock. */
const step = (s, inp) => { const p = s.player, x = p.x, y = p.y, was = [...s.guards, ...s.people, ...s.animals].map((o) => [o, o.x, o.y]); sim.step(s, Object.assign({ aim: 0 }, inp)); const a = p.attack; if (a) s.seen.add(a.k);
  s.far = Math.max(s.far, hypot(p.x - x, p.y - y)); for (const [o, ox, oy] of was) if (o.held) s.far = Math.max(s.far, hypot(o.x - ox, o.y - oy)); for (const f of s.fx) s.log.push(Object.assign({ at: a ? a.t : null, atk: a ? a.k : null }, f)); };
const run = (s, secs, inp) => { if (!s.log) Object.assign(s, { log: [], seen: new Set(), far: 0 }); for (let i = 0; i < Math.round(secs * 60); i++) step(s, typeof inp === 'function' ? inp(i, s) : inp || {}); return s; };
const tap = (s, secs, more) => run(s, secs, (i) => (i === 0 ? Object.assign({ attack: true }, more) : {}));
const bite = (s, secs, more) => run(s, secs, (i) => (i === 0 ? Object.assign({ heavy: true }, more) : {}));
/* Hold the button this long, then let go and watch. */
const charged = (s, hold, secs, more) => { run(s, hold, (i) => Object.assign({ claw: true, attack: i === 0 }, more)); return run(s, secs === undefined ? 2 : secs, {}); };
const events = (s, k) => s.log.filter((f) => f.k === k), hits = (s, o) => s.log.filter((f) => f.k === 'hit' && (!o || f.id === o.id));
const inTime = (f, k) => { const m = k === 'both' ? M.claw.both : M[k]; assert.ok(f.at >= m.wind - 1e-9 && f.at <= m.over + 0.02, k + ' landed at ' + f.at + ', not between ' + m.wind + ' and ' + m.over); };
const done = (s, k) => { assert.ok(s.seen.has(k), k + ' never started: ' + [...s.seen]); assert.equal(s.player.attack, null, k + ' did not end'); assert.ok(s.far <= 800 / 60 + 0.01, k + ' moved ' + s.far * 60 + ' a second'); };
/* A real hop, by Q and a direction (none hops back), run on until a blow can come out of it. */
const hop = (s, x, y, secs) => { run(s, 1 / 60, { dodge: true, x: x || 0, y: y || 0 }); return run(s, secs === undefined ? 0.1 : secs, {}); };
/* Two claws that land, so that a finisher is open. */
const two = (s) => { tap(s, 0.35); tap(s, 0.35); assert.equal(s.player.combo, 2); return s; };

test('every attack in the table has its times in order and says what it does', () => {
  for (const k of ['claw', 'lunge', 'spin', 'slam', 'bite', 'shake', 'throw', 'pounce', 'drop', 'back', 'shred', 'reap', 'uproot']) for (const m of k === 'claw' ? [M.claw, M.claw.both] : [M[k]]) { assert.ok(m, k); assert.ok(m.wind >= 0 && m.wind < m.over && m.over <= m.end, k + ' ' + m.wind + ' ' + m.over + ' ' + m.end); for (const f of ['dmg', 'reach', 'arc', 'hits']) assert.ok(Number.isFinite(m[f]), k + ' ' + f); assert.equal(typeof m.down, 'boolean'); assert.equal(typeof m.heavy, 'boolean'); assert.ok(m.body); }
});
test('a tap claws on the very step it is pressed, lands once, and never charges', () => {
  const s = flat(), g = guard(s, 60); run(s, 1 / 60, { attack: true, claw: true }); const a = s.player.attack; assert.equal(a.k, 'claw'); assert.deepEqual([a.n, a.wind, a.over, a.end, a.hit, a.id], [0, M.claw.wind, M.claw.over, M.claw.end, false, g.id]); run(s, 0.6, {}); assert.equal(hits(s, g).length, 1); inTime(hits(s)[0], 'claw'); assert.equal(g.max - g.hp, M.claw.dmg); assert.equal(s.player.fury, M.claw.fury); assert.equal(events(s, 'level').length, 0); done(s, 'claw');
});
test('the third claw is both paws: it hits three at once and knocks the first down', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), a = s.guards[0], x = s.player.x - 2000, b = guard(s, x + 45, 30), c = guard(s, x + 45, -30); s.player.fury = 0; const before = hits(s).length; tap(s, 0.6); const l = hits(s).slice(before); assert.equal(l.length, 3); assert.equal(new Set(l.map((f) => f.id)).size, 3); for (const f of l) inTime(f, 'both'); assert.equal(l.filter((f) => f.down).length, 1); assert.equal(s.player.combo, 0); assert.ok([a, b, c].every((o) => o.hp < o.max)); done(s, 'claw');
});
test('holding on past the claw charges through three levels, walking and using stamina', () => {
  const s = flat(), p = s.player, at = []; run(s, 2.2, (i) => { if (events(s, 'level').length > at.length) at.push(i / 60); return { claw: true, attack: i === 0, x: 1, y: 0 }; }); assert.deepEqual(events(s, 'level').map((f) => f.n), [1, 2, 3]); assert.equal(p.level, 3); assert.equal(p.power, 1); assert.ok(at[0] < at[1] && at[1] < at[2], at.join()); assert.ok(p.speed > 100 && p.speed <= 135, 'walking ' + p.speed); assert.ok(p.stamina < 75, 'stamina ' + p.stamina); assert.equal(p.attack, null); assert.equal(s.tip.text, 'Let go to slam');
});
/* Clicking this often for some seconds, already on the way: his speed, and how much it changed in one step. */
const clicking = (inp, every, dress) => { const s = flat(), p = s.player; if (dress) dress(s); run(s, 1, inp); const x = p.x, y = p.y; let jolt = 0, vx = p.vx, vy = p.vy, slow = 1e9; run(s, 4, (i) => { if (i) { jolt = Math.max(jolt, hypot(p.vx - vx, p.vy - vy)); slow = Math.min(slow, hypot(p.x - p.px, p.y - p.py) * 60); } vx = p.vx; vy = p.vy; return Object.assign({ attack: i % every === 0 }, inp); }); return { s, p, mean: hypot(p.x - x, p.y - y) / 4, jolt, slow }; };
test('clawing does not stop him: fast clicks at a sprint and at a trot', () => {
  for (const every of [4, 6, 9, 12]) { const a = clicking({ x: 1, y: 0, run: true }, every); assert.ok(a.mean > 220, 'sprint, a click every ' + every + ' steps: ' + a.mean); assert.ok(a.slow > 200, 'slowest ' + a.slow); assert.ok(a.p.stamina < 75, 'it still costs breath'); const b = clicking({ x: 1, y: 0 }, every); assert.ok(b.mean > 0.55 * 225 && b.mean < 225, 'trot: ' + b.mean); assert.ok(b.slow > 120, 'slowest ' + b.slow); assert.ok(b.jolt <= 14000 / 60 + 1, 'jolt ' + b.jolt); }
});
test('running past people and clawing at them: they are hit, and he runs on', () => {
  const r = clicking({ x: 1, y: 0, run: true }, 6, (s) => { for (let i = 0; i < 6; i++) { const o = person(s, 700 + i * 160); o.y += i % 2 ? 26 : -26; } }), hit = new Set(hits(r.s).map((f) => f.id)); assert.ok(hit.size >= 5, 'hit ' + hit.size); assert.ok(r.mean > 200, 'mean ' + r.mean);
});
test('he turns with the stick while he claws, his paws where his body points, and never at a jump', () => {
  const s = flat(), p = s.player; let most = 0, was = p.heading; run(s, 0.5, { x: 1, y: 0 }); run(s, 1.5, (i) => { most = Math.max(most, Math.abs(WW.m.wrap(p.heading - was))); was = p.heading; if (p.speed > 60) assert.ok(Math.abs(WW.m.wrap(Math.atan2(p.vy, p.vx) - p.heading)) < 0.35, 'slides'); return { x: 0, y: 1, attack: i % 6 === 0 }; }); assert.ok(Math.abs(p.heading - Math.PI / 2) < 0.1, 'heading ' + p.heading); assert.ok(most < 0.3, 'turned ' + most + ' in a step'); assert.ok(p.y > 2130, 'went on to ' + p.y);
});
test('up against a guard he claws and sidesteps, and does not walk through him', () => {
  const s = flat(), p = s.player, g = guard(s, 80, 0, { hp: 5000, max: 5000 }); g.kind = 'captain'; g.mode = 'attack'; g.firm = 9; g.wind = 5; let near = 99; run(s, 1.2, (i) => { near = Math.min(near, hypot(g.x - p.x, g.y - p.y)); return { x: 1, y: 0, attack: i % 6 === 0 }; }); assert.ok(near > p.r + g.r - 8, 'stood in him: ' + near); const y = p.y; run(s, 0.8, (i) => ({ x: 0, y: 1, attack: i % 6 === 0 })); assert.ok(p.y - y > 40, 'round him ' + (p.y - y)); assert.ok(Math.abs(WW.m.wrap(Math.atan2(g.y - p.y, g.x - p.x) - p.heading)) < 0.5, 'eyes on him');
});
test('every swing is another swipe, hit or miss', () => {
  for (const near of [0, 1]) { const s = flat(), v = []; if (near) guard(s, 60, 0, { hp: 9000 }); let was = null; run(s, 3, (i) => { const a = s.player.attack; if (a && a !== was && a.k === 'claw') v.push(a.v); was = a; return { attack: i % 5 === 0 }; }); assert.ok(v.length > 9, v.join()); assert.deepEqual([...new Set(v)].sort(), [0, 1, 2, 3]); for (let i = 1; i < v.length; i++) assert.notEqual(v[i], v[i - 1]); }
});
test('claws are quick: the third is a little heavier, and a press during one comes the moment it ends', () => {
  assert.ok(M.claw.wind <= 0.05 && M.claw.end <= 0.23, 'one claw takes ' + M.claw.end); assert.ok(M.claw.both.end > M.claw.end && M.claw.both.end < 0.36 && M.claw.both.dmg > M.claw.dmg); const s = flat(); run(s, 1 / 60, { attack: true }); const first = s.player.attack; run(s, 0.1, (i) => ({ attack: i === 5 })); assert.equal(s.player.attack, first); run(s, M.claw.end - 0.1 + 0.02, {}); assert.ok(s.player.attack && s.player.attack !== first, 'the second is under way');
});
test('the charge waits a moment after the claw, and he keeps his speed until then', () => {
  const s = flat(), p = s.player; let at = 0; run(s, 1, { x: 1, y: 0 }); run(s, 0.8, (i) => { if (!at && p.charging) at = i / 60; return { x: 1, y: 0, claw: true, attack: i === 0 }; }); assert.ok(at > M.claw.end + 0.13 && at < M.claw.end + 0.22, 'began at ' + at);
  const t = flat(), q = t.player; run(t, 1, { x: 1, y: 0 }); let slow = 999, on = 0; run(t, 1, (i) => { if (i > 1) slow = Math.min(slow, hypot(q.x - q.px, q.y - q.py) * 60); on = on || q.charging; return { x: 1, y: 0, claw: i / 60 < M.claw.end + 0.08, attack: i === 0 }; }); assert.equal(on, 0, 'a slow click is no charge'); assert.ok(slow > 120, 'slowest ' + slow);
});
test('letting go before the first level does nothing more', () => { const s = charged(flat(), 0.45, 1); assert.equal(s.player.power, 0); assert.deepEqual([...s.seen], ['claw']); });
test('level one is a biting lunge across the gap', () => {
  const s = flat(), g = guard(s, 240); charged(s, 0.8); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'lunge'); inTime(l[0], 'lunge'); assert.equal(g.max - g.hp, M.lunge.dmg); assert.ok(s.player.x > 2150, 'crossed ' + s.player.x); done(s, 'lunge');
});
test('level two is a spin that hits everyone around, each once', () => {
  const s = flat(); run(s, 1.2, (i) => ({ claw: true, attack: i === 0 })); const l = [guard(s, 60), guard(s, -60), guard(s, 0, 62), guard(s, 0, -62)]; assert.equal(s.player.level, 2); run(s, 1.5, {}); for (const g of l) { assert.equal(hits(s, g).length, 1, 'guard at ' + g.x + ',' + g.y); inTime(hits(s, g)[0], 'spin'); } done(s, 'spin');
});
test('level three is a long leap and a slam that knocks a group down and breaks blocks', () => {
  const s = flat(); run(s, 1.7, (i) => ({ claw: true, attack: i === 0 })); const l = [guard(s, 250), guard(s, 290, 40), guard(s, 290, -40, { kind: 'captain' })]; l[2].heading = Math.PI; assert.equal(s.player.level, 3); run(s, 2, {}); for (const g of l) { assert.equal(hits(s, g).length, 1); assert.equal(g.mode, 'down'); inTime(hits(s, g)[0], 'slam'); } assert.equal(events(s, 'broken').length, 1); assert.equal(events(s, 'slam').length, 1); assert.ok(s.player.x > 2180, 'leapt ' + s.player.x); done(s, 'slam');
});
test('a slam that misses leaves him open for a moment', () => {
  const s = flat(); run(s, 1.7, (i) => ({ claw: true, attack: i === 0 })); let end = 0; run(s, 2, (i, q) => { if (q.player.attack) end = Math.max(end, q.player.attack.end); return {}; }); assert.ok(end >= M.slam.end + M.slam.open - 1e-9, 'ended at ' + end); done(s, 'slam');
});
test('being hit hard ends a charge, a stone does not', () => {
  for (const [dmg, on] of [[19, false], [7, true]]) { const s = flat(), p = s.player; run(s, 1.1, (i) => ({ claw: true, attack: i === 0 })); assert.ok(p.level > 0); WW.hurtPlayer(s, dmg, null, {}); run(s, 0.1, { claw: true }); assert.equal(p.level > 0, on, dmg + ' damage'); run(s, 1, {}); assert.equal(s.seen.has('spin') || s.seen.has('lunge'), on); }
});
test('bite on a man who can still fight takes hold; press again to shake him', () => {
  const s = flat(), p = s.player, g = guard(s, 60); bite(s, 0.7); let l = hits(s, g); assert.equal(l.length, 1); inTime(l[0], 'bite'); assert.equal(g.max - g.hp, M.bite.dmg); assert.ok(p.hold && g.held && g.bitten); assert.equal(p.attack, null); assert.equal(s.tip.text, 'Click to shake, move to throw'); assert.ok(hypot(g.x - p.x, g.y - p.y) < p.r + 12); s.log = []; tap(s, 0.7); l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'shake'); inTime(l[0], 'shake'); assert.ok(p.hold, 'still held'); done(s, 'shake');
});
test('move and press to throw him', () => {
  const s = flat(), p = s.player, g = guard(s, 60); bite(s, 0.7); run(s, 1.5, (i) => (i === 0 ? { attack: true, x: 0, y: 1 } : {})); assert.equal(events(s, 'throw').length, 1); assert.ok(!p.hold && !g.held && !g.bitten && !g.air); assert.ok(g.y > 2150, 'thrown to ' + g.y); done(s, 'throw');
});
test('right click breaks a block, and heavy is gone', () => { const s = flat(), g = guard(s, 60, 0, { kind: 'captain' }); bite(s, 0.7); assert.equal(events(s, 'broken').length, 1); assert.ok(g.hp < g.max - 40); assert.ok(!s.seen.has('heavy')); });
test('a person is chomped: clamp, shake, rip, dead', () => {
  const s = flat(), p = s.player, o = person(s, 60); run(s, 0.4, (i) => ({ heavy: i === 0 })); const a = p.attack; assert.ok(a && a.k === 'bite' && a.chomp === true); assert.equal(a.end, 1.2); assert.equal(o.bitten, 1); assert.equal(o.hp, 18, 'alive until the end'); run(s, 0.4, {}); assert.ok(hypot(o.x - p.x, o.y - p.y) < p.r + 10, 'at the jaws'); run(s, 0.6, {}); assert.deepEqual(events(s, 'chomp').map((f) => f.beat), ['clamp', 'shake', 'rip']); for (const f of events(s, 'chomp')) assert.ok(f.id === o.id && Number.isFinite(f.x + f.y + f.z)); assert.equal(o.mode, 'dead'); assert.ok(!o.bitten && !o.held); assert.equal(hits(s, o).length, 1); assert.equal(p.eat, null); done(s, 'bite');
});
test('holding E goes straight from the chomp into eating', () => { const s = flat(), o = person(s, 60); run(s, 1.5, (i) => ({ heavy: i === 0, use: true })); assert.ok(s.player.eat && s.player.eat.id === o.id); run(s, 2, {}); assert.equal(o.mode, 'gone'); });
test('a guard who is down, reeling, unaware or nearly dead is chomped too', () => {
  for (const [name, more] of [['down', { mode: 'down', stagger: 1 }], ['reeling', { stagger: 0.4 }], ['unaware', { mode: 'post', aware: 0 }], ['nearly dead', { hp: 100 }]]) { const s = flat(), g = guard(s, 60, 0, more); if (name === 'nearly dead') g.max = 500; bite(s, 1.6); assert.equal(events(s, 'chomp').length, 3, name); assert.equal(g.mode, 'dead', name); }
});
test('an animal gets a shorter chomp', () => { const s = flat(), o = animal(s, 60); run(s, 0.4, (i) => ({ heavy: i === 0 })); assert.equal(s.player.attack.end, 0.7); run(s, 0.5, {}); assert.equal(events(s, 'chomp').length, 3); assert.equal(o.mode, 'dead'); done(s, 'bite'); });
test('being hit hard breaks a chomp and he lives', () => { const s = flat(), p = s.player, o = person(s, 60); run(s, 0.5, (i) => ({ heavy: i === 0 })); assert.ok(p.attack.chomp); WW.hurtPlayer(s, 19, null, {}); run(s, 1.5, {}); assert.equal(p.attack, null); assert.ok(!o.bitten && !o.held && o.hp === 18); });
test('a hop out of a chomp lets him go', () => { const s = flat(), o = person(s, 60); run(s, 0.5, (i) => ({ heavy: i === 0 })); run(s, 1.5, (i) => ({ dodge: i === 0 })); assert.ok(!o.bitten && !o.held && o.hp === 18); });
test('a press while sprinting pounces', () => {
  const s = flat(), p = s.player, g = guard(s, 560); run(s, 0.8, { x: 1, y: 0, run: true }); assert.ok(p.speed > 300); run(s, 1.2, (i) => ({ attack: i === 0 })); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'pounce'); inTime(l[0], 'pounce'); assert.equal(g.mode, 'down'); done(s, 'pounce');
});
test('a press above somebody drops on him, and from high up kills', () => {
  for (const [z, dead] of [[75, false], [260, true]]) { const s = flat(), p = s.player, g = guard(s, 30); p.z = p.airFrom = z; p.ground = false; tap(s, 1.3); const l = hits(s, g); assert.equal(l.length, 1, 'from ' + z); assert.equal(l[0].atk, 'drop'); inTime(l[0], 'drop'); assert.equal(g.hp === 0, dead); done(s, 'drop'); }
});
test('somebody close behind and nobody in front: the blow goes back', () => {
  const s = flat(), p = s.player, g = guard(s, -45); tap(s, 0.6); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'back'); inTime(l[0], 'back'); assert.ok(Math.abs(p.heading) > 3); assert.equal(events(s, 'back').length, 1); done(s, 'back');
  const t = flat(); guard(t, -45); guard(t, 60); tap(t, 0.6); assert.ok(t.seen.has('claw') && !t.seen.has('back'));
});
test('click, click, hold: shred tears at one man and spends fury', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player, g = s.guards[0], other = guard(s, 55, 45); assert.equal(p.fury, 30); assert.equal(p.next.key, 'Hold click'); assert.deepEqual(p.known, ['shred']); run(s, 1 / 60, { attack: true, claw: true }); run(s, 0.36, { claw: true }); assert.equal(p.attack.k, 'shred'); assert.equal(p.fury, 30 + hits(s).filter((f) => f.atk === 'claw').slice(2).length * M.claw.fury - M.shred.cost, 'what the double claw gave, and then it is paid for'); s.log = []; const hp = g.hp, o = other.hp; run(s, 1.2, { claw: true }); assert.equal(hits(s, g).length, M.shred.ticks); for (const f of hits(s, g)) inTime(f, 'shred'); assert.equal(hits(s, other).length, 0); assert.equal(other.hp, o); assert.ok(hp - g.hp > 90); assert.equal(p.level, 0, 'no charge after it'); assert.equal(events(s, 'level').length, 0); done(s, 'shred');
});
test('without the fury it ends in the plain double claw', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; p.fury = 0; run(s, 0.05, {}); assert.deepEqual(p.next, { key: 'Click', text: 'Click: both claws' }); run(s, 1 / 60, { attack: true, claw: true }); assert.equal(p.attack.n, 2); run(s, 0.6, { claw: true }); assert.ok(!s.seen.has('shred')); assert.equal(p.fury, M.claw.fury, 'only what the claw gave'); run(s, 1.5, {}); done(s, 'claw');
});
test('click, click, hop aside, click: reap goes round and rakes from behind', () => {
  const s = two((() => { const s = flat(undefined, 1); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; p.fury = 80; assert.deepEqual(p.known, ['shred', 'reap']); hop(s, 0, 1); assert.equal(p.next.text, 'Click to reap'); s.log = []; run(s, 1 / 60, { attack: true }); assert.equal(p.attack.k, 'reap'); assert.equal(p.fury, 80 - M.reap.cost); run(s, 1, {}); const l = hits(s, g); assert.equal(l.length, 1); inTime(l[0], 'reap'); assert.ok(p.x > g.x, 'past him ' + p.x + ' ' + g.x); assert.equal(events(s, 'combo').length, 1); done(s, 'reap');
});
test('click, click, Space: uproot rips him up and slams him down', () => {
  const s = two((() => { const s = flat(undefined, 2); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; g.hp = g.max = 900; p.fury = 80; assert.deepEqual(p.known, ['shred', 'reap', 'uproot']); s.log = []; let high = 0, mine = 0; run(s, 2, (i) => { high = Math.max(high, g.z); mine = Math.max(mine, p.z); return { jump: i < 6 }; }); assert.ok(s.seen.has('uproot')); const l = hits(s, g).filter((f) => f.atk === 'uproot'); assert.equal(l.length, 2); for (const f of l) inTime(f, 'uproot'); assert.ok(high > 50 && mine > 50, 'up ' + high + ' ' + mine); assert.equal(g.z, 0); assert.equal(p.z, 0); assert.equal(p.charge, 0, 'no jump of his own'); assert.equal(p.fury, 80 - M.uproot.cost); done(s, 'uproot');
});
test('a small wolf has not learned reap or uproot', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; p.fury = 100; run(s, 1, (i) => ({ jump: i < 6 })); assert.ok(!s.seen.has('uproot'), 'he only jumps'); assert.equal(p.fury, 100);
});
test('being hit breaks a combo', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; WW.hurtPlayer(s, 5, null, {}); run(s, 0.05, {}); assert.equal(p.combo, 0); assert.equal(p.next, null); run(s, 1 / 60, { attack: true, claw: true }); assert.equal(p.attack.n, 0);
});
test('a combo left alone closes by itself', () => { const s = two((() => { const s = flat(); guard(s, 55); return s; })()); run(s, 1.2, {}); assert.equal(s.player.combo, 0); assert.equal(s.player.next, null); });
test('out of a hop: aside rakes, forward bites, and after hopping back a press lunges in', () => {
  const out = (x, y, dist) => { const s = flat(), g = guard(s, dist); run(s, 0.2, {}); hop(s, x, y); return [s, g]; };
  let [s, g] = out(0, 1, 55); tap(s, 0.6); assert.equal(hits(s, g).length, 1); assert.equal(g.max - g.hp, M.claw.rake.dmg); assert.ok(s.seen.has('claw')); done(s, 'claw');
  [s, g] = out(1, 0, 110); tap(s, 0.8); assert.ok(s.seen.has('bite')); assert.equal(hits(s, g).length, 1); inTime(hits(s, g)[0], 'bite'); done(s, 'bite');
  [s, g] = out(-1, 0, 70); run(s, 0.25, {}); tap(s, 0.8); assert.ok(s.seen.has('lunge'), [...s.seen].join()); assert.equal(hits(s, g).length, 1); done(s, 'lunge');
});
test('one press of Q is one hop, two presses are two', () => {
  for (const [second, want] of [[-1, 1], [10, 2], [3, 1]]) { const s = flat(); run(s, 1.5, (i) => ({ dodge: i === 0 || i === second })); assert.equal(events(s, 'hop').length, want, 'second press at ' + second); assert.ok(Number.isFinite(s.player.x + s.player.y + s.player.lungeT)); assert.equal(s.player.again, null); }
});
test('claw, claw, Q aside, click reaps at every moment after the second hit', () => {
  const bad = [];
  for (const way of [1, -1]) for (let q = 0; q <= 45; q += 3) for (let c = 0; c <= 27; c += 3) {
    const s = flat(undefined, 1), p = s.player, g = guard(s, 55); tap(s, 0.35); run(s, 1 / 60, { attack: true }); for (let i = 0; i < 30 && hits(s, g).length < 2; i++) run(s, 1 / 60, {}); assert.equal(hits(s, g).length, 2); assert.equal(p.combo, 2, 'counted as it lands'); p.fury = 80; run(s, q / 60, {}); run(s, 1.2, (i) => ({ dodge: i === 0, attack: i === c, x: 0, y: i === 0 ? way : 0 }));
    if (!s.seen.has('reap') || hits(s, g).filter((f) => f.atk === 'reap').length !== 1) bad.push('way ' + way + ' Q ' + q + ' click ' + c);
  }
  assert.deepEqual(bad, []);
});
test('a claw is counted once, however its recovery goes', () => { const s = flat(), g = guard(s, 55); tap(s, 0.6); assert.equal(s.player.combo, 1); assert.ok(g.hp < g.max); });
test('a perfect dodge back leaves a finisher open', () => {
  const s = flat(), p = s.player, g = guard(s, 60); run(s, 0.2, {}); Object.assign(g, { mode: 'attack', move: 'stab', wind: 0.1 }); hop(s, 0, 0, 0.4); assert.equal(events(s, 'perfect').length, 1); assert.ok(p.x < 1950, 'hopped back'); assert.equal(p.combo, 2); assert.ok(p.next, 'a button to show');
  p.fury = 80; tap(s, 0.75); assert.ok(s.seen.has('lunge'), 'back in'); assert.equal(p.combo, 2, 'still open'); run(s, 1 / 60, { attack: true, claw: true }); run(s, 1.5, { claw: true }); assert.ok(s.seen.has('shred'), [...s.seen].join()); assert.ok(g.hp < g.max);
});
test('no attack goes through a wall', () => {
  const wall = [{ x: 2040, y: 2000, hw: 4, hd: 600, top: 300 }], edge = 2036;
  const tries = { claw: (s) => tap(s, 0.8), bite: (s) => bite(s, 0.8), lunge: (s) => charged(s, 0.8), spin: (s) => charged(s, 1.2), slam: (s) => charged(s, 1.7), pounce: (s) => { s.player.sprint = 1; return tap(s, 1.5); }, hop: (s) => { hop(s, 1, 0); return tap(s, 0.8); } };
  for (const k in tries) { const s = flat(wall), g = guard(s, 75), o = person(s, 90); run(s, 0.02, {}); let most = 0; tries[k](s); most = s.player.x; assert.ok(most <= edge - s.player.r + 1, k + ' went to ' + most); assert.equal(g.hp, g.max, k + ' reached through'); assert.equal(o.hp, 18, k); assert.equal(s.player.attack, null, k); }
  for (const k of ['shred', 'reap', 'uproot']) { const s = two((() => { const s = flat(undefined, 2); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; geo.world.parts = wall.map(geo.part); geo.use(geo.world); g.x = 2075; p.x = 2000; p.fury = 100; const hp = g.hp; if (k === 'reap') hop(s, 0, 1, 0.1); run(s, 1.5, (i) => (k === 'shred' ? { attack: i === 0, claw: true } : k === 'uproot' ? { jump: i < 6 } : { attack: i === 0 })); assert.ok(p.x <= edge - p.r + 1, k + ' went to ' + p.x); assert.equal(g.hp, hp, k + ' reached through'); }
});
test('a finisher already under way stops at a wall', () => {
  const s = two((() => { const s = flat(undefined, 1); guard(s, 55); return s; })()), p = s.player, g = s.guards[0], x = g.x + g.r + 6; geo.world.parts = [geo.part({ x: x + 4, y: 2000, hw: 4, hd: 600, top: 300 })]; geo.use(geo.world); p.fury = 80; hop(s, 0, 1); let most = 0; run(s, 1, (i, q) => { most = Math.max(most, q.player.x); return { attack: i === 0 }; }); assert.ok(s.seen.has('reap')); assert.ok(most <= x - p.r + 0.01, 'went to ' + most); done(s, 'reap');
});
test('a man thrown beside a wall stays on this side of it, and never jumps', () => {
  const s = flat([{ x: 2050, y: 2000, hw: 4, hd: 600, top: 300 }]), p = s.player, g = guard(s, 40); p.x = 1990; bite(s, 0.7); assert.ok(p.hold); p.x = 2046 - p.r; run(s, 0.1, {}); run(s, 1.5, (i) => (i === 0 ? { attack: true, x: 1, y: 0 } : {})); assert.equal(events(s, 'throw').length, 1); assert.ok(g.x <= 2046 - g.r + 0.01, 'at ' + g.x); assert.ok(s.far <= 800 / 60 + 0.01);
});
test('a slam off a roof lands before it is over', () => {
  const s = flat(), p = s.player; run(s, 1.7, (i) => ({ claw: true, attack: i === 0 })); p.z = p.airFrom = 500; p.ground = false; p.vz = 0; const g = guard(s, 100); p.state = 'free'; run(s, 1 / 60, { claw: true }); assert.equal(p.level, 0, 'no charge in the air'); p.z = 0; p.ground = true; run(s, 0.02, {}); run(s, 1.7, (i) => ({ claw: true, attack: i === 0 })); run(s, 2 / 60, {}); assert.equal(p.attack.k, 'slam'); p.z = 600; s.log = []; run(s, 2.5, {}); assert.equal(events(s, 'slam').length, 1); done(s, 'slam');
});
test('what he carries at the jaws never ends up inside a wall', () => {
  const s = flat([{ x: 2100, y: 2000, hw: 4, hd: 600, top: 300 }]), o = person(s, 70); run(s, 0.6, (i) => ({ heavy: i === 0 })); assert.ok(o.bitten && o.x <= 2096 - o.r + 0.01, 'at ' + o.x);
});
test('the state is plain data in the middle of anything, and goes on the same from a copy', () => {
  const s = flat(); guard(s, 200); person(s, -300); const inp = (i) => ({ claw: i < 100, attack: i === 0, heavy: i === 180 }); run(s, 0, {}); let copy = null; for (let i = 0; i < 260; i++) { if (i % 40 === 20) { const q = JSON.parse(JSON.stringify(s)); delete q.seen; copy = JSON.parse(JSON.stringify(q)); step(s, inp(i)); sim.step(copy, Object.assign({ aim: 0 }, inp(i))); assert.deepEqual(JSON.parse(JSON.stringify(copy.player)), JSON.parse(JSON.stringify(s.player)), 'step ' + i); } else step(s, inp(i)); }
});
