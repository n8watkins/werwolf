const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'sim', 'night', 'body', 'fight', 'wary', 'moves']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo, sim } = WW, M = WW.MOVES, { hypot } = Math;
/* Bare ground, and dummies that only stand: the watch is not loaded, so nobody moves or strikes by himself. */
WW.GUARD = { bill: { block: 0, wear: 40 }, captain: { block: 1, wear: 26 } };
const flat = (parts, might) => { const w = WW.newWorld(1); w.parts = (parts || []).map(geo.part); w.spots.start = { x: 2000, y: 2000, a: 0 }; geo.use(w); const s = sim.newGame(1, { form: 'wolf' }), p = s.player; if (might) { p.might = might; p.hp = WW.maxHp(p); } p.hunger = 0; return s; };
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
/* A real hop, by Q and a direction (none goes straight ahead), run on until a blow can come out of it. */
const hop = (s, x, y, secs) => { run(s, 1 / 60, { dodge: true, x: x || 0, y: y || 0 }); return run(s, secs === undefined ? 0.1 : secs, {}); };
/* Two claws that land, so that a finisher is open. */
const two = (s) => { tap(s, 0.47); tap(s, 0.47); assert.equal(s.player.combo, 2); return s; };

test('every attack in the table has its times in order and says what it does', () => {
  for (const k of ['claw', 'lunge', 'spin', 'slam', 'bite', 'shake', 'throw', 'pounce', 'drop', 'back', 'shred', 'reap', 'uproot']) for (const m of k === 'claw' ? [M.claw, M.claw.both] : [M[k]]) { assert.ok(m, k); assert.ok(m.wind >= 0 && m.wind < m.over && m.over <= m.end, k + ' ' + m.wind + ' ' + m.over + ' ' + m.end); for (const f of ['dmg', 'reach', 'arc', 'hits']) assert.ok(Number.isFinite(m[f]), k + ' ' + f); assert.equal(typeof m.down, 'boolean'); assert.equal(typeof m.heavy, 'boolean'); assert.ok(m.body); }
});
test('a tap claws on the very step it is pressed, lands once, and never charges', () => {
  const s = flat(), g = guard(s, 60); run(s, 1 / 60, { attack: true, claw: true }); const a = s.player.attack; assert.equal(a.k, 'claw'); assert.deepEqual([a.n, a.wind, a.over, a.end, a.hit, a.id], [0, M.claw.wind, M.claw.over, M.claw.end, false, g.id]); run(s, 0.6, {}); assert.equal(hits(s, g).length, 1); inTime(hits(s)[0], 'claw'); assert.equal(g.max - g.hp, M.claw.dmg); assert.equal(s.player.fury, M.claw.fury); assert.equal(events(s, 'level').length, 0); done(s, 'claw');
});
test('the third claw is both paws: it hits three at once and knocks the first down', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), a = s.guards[0], x = s.player.x - 2000, b = guard(s, x + 45, 30), c = guard(s, x + 45, -30); s.player.fury = 0; const before = hits(s).length; tap(s, 0.8); const l = hits(s).slice(before); assert.equal(l.length, 3); assert.equal(new Set(l.map((f) => f.id)).size, 3); for (const f of l) inTime(f, 'both'); assert.equal(l.filter((f) => f.down).length, 1); assert.equal(s.player.combo, 0); assert.ok([a, b, c].every((o) => o.hp < o.max)); done(s, 'claw');
});
test('holding on past the claw charges through three levels, walking and using stamina', () => {
  const s = flat(), p = s.player, at = []; run(s, 2.4, (i) => { if (events(s, 'level').length > at.length) at.push(i / 60); return { claw: true, attack: i === 0, x: 1, y: 0 }; }); assert.deepEqual(events(s, 'level').map((f) => f.n), [1, 2, 3]); assert.equal(p.level, 3); assert.equal(p.power, 1); assert.ok(at[0] < at[1] && at[1] < at[2], at.join()); assert.ok(p.speed > 75 && p.speed <= 120, 'walking ' + p.speed); assert.ok(p.stamina < 75, 'stamina ' + p.stamina); assert.equal(p.attack, null); assert.equal(s.tip.text, 'Let go to slam');
});
/* Clicking this often for some seconds, already on the way: his speed, and how much it changed in one step. */
const clicking = (inp, every, dress, might) => { const s = flat(), p = s.player; p.might = might || 0; if (dress) dress(s); run(s, 1, inp); const x = p.x, y = p.y; let jolt = 0, vx = p.vx, vy = p.vy, slow = 1e9; run(s, 4, (i) => { if (i) { jolt = Math.max(jolt, hypot(p.vx - vx, p.vy - vy)); slow = Math.min(slow, hypot(p.x - p.px, p.y - p.py) * 60); } vx = p.vx; vy = p.vy; return Object.assign({ attack: i % every === 0 }, inp); }); return { s, p, mean: hypot(p.x - x, p.y - y) / 4, jolt, slow }; };
test('clawing slows him and does not stop him: fast clicks at a sprint and at a trot', () => {
  for (const every of [4, 6, 9, 12]) { for (const might of [0, 3]) { const a = clicking({ x: 1, y: 0, run: true }, every, null, might), W = WW.strength(a.p); assert.ok(a.mean > W.run * 0.4 && a.mean < W.run * 0.7, 'sprint, a click every ' + every + ' steps: ' + a.mean); assert.ok(a.slow > 100, 'slowest ' + a.slow); assert.ok(a.p.stamina < 75, 'it still costs breath'); } const b = clicking({ x: 1, y: 0 }, every); assert.ok(b.mean > 0.4 * 225 && b.mean < 160, 'trot: ' + b.mean); assert.ok(b.slow > 80, 'slowest ' + b.slow); assert.ok(b.jolt <= 14000 / 60 + 1, 'jolt ' + b.jolt); }
});
test('running past people and hammering on the button meets some of them and misses others, and he runs on', () => {
  const r = clicking({ x: 1, y: 0, run: true }, 6, (s) => { for (let i = 0; i < 6; i++) { const o = person(s, 700 + i * 160); o.y += i % 2 ? 26 : -26; } }), hit = new Set(hits(r.s).map((f) => f.id)); assert.ok(hit.size >= 1 && hit.size <= 4, 'hit ' + hit.size); assert.ok(r.mean > 130, 'mean ' + r.mean);
});
test('he turns with the stick while he claws, his paws where his body points, and never at a jump', () => {
  const s = flat(), p = s.player; let most = 0, was = p.heading; run(s, 0.5, { x: 1, y: 0 }); run(s, 1.5, (i) => { most = Math.max(most, Math.abs(WW.m.wrap(p.heading - was))); was = p.heading; if (p.speed > 60) assert.ok(Math.abs(WW.m.wrap(Math.atan2(p.vy, p.vx) - p.heading)) < 0.35, 'slides'); return { x: 0, y: 1, attack: i % 6 === 0 }; }); assert.ok(Math.abs(p.heading - Math.PI / 2) < 0.1, 'heading ' + p.heading); assert.ok(most < 0.3, 'turned ' + most + ' in a step'); assert.ok(p.y > 2130, 'went on to ' + p.y);
});
test('up against a guard he claws and sidesteps, and does not walk through him', () => {
  const s = flat(), p = s.player, g = guard(s, 80, 0, { hp: 5000, max: 5000 }); g.kind = 'captain'; g.mode = 'attack'; g.firm = 9; g.wind = 5; let near = 99; run(s, 1.2, (i) => { near = Math.min(near, hypot(g.x - p.x, g.y - p.y)); return { x: 1, y: 0, attack: i % 6 === 0 }; }); assert.ok(near > p.r + g.r - 8, 'stood in him: ' + near); const y = p.y; run(s, 0.8, (i) => ({ x: 0, y: 1, attack: i % 6 === 0 })); assert.ok(p.y - y > 25, 'round him ' + (p.y - y));
});
test('every swing is another swipe, hit or miss', () => {
  for (const near of [0, 1]) { const s = flat(), v = []; if (near) guard(s, 60, 0, { hp: 9000 }); let was = null; run(s, 3, (i) => { const a = s.player.attack; if (a && a !== was && a.k === 'claw') v.push(a.v); was = a; return { attack: i % 5 === 0 }; }); assert.ok(v.length > 4, v.join()); assert.deepEqual([...new Set(v)].sort(), [0, 1, 2, 3]); for (let i = 1; i < v.length; i++) assert.notEqual(v[i], v[i - 1]); }
});
test('both paws end the chain also when they miss: he does not flail on with them at nobody', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), n = []; s.guards = []; run(s, 0.1, {}); let was = null; run(s, 3, (i) => { const a = s.player.attack; if (a && a !== was) n.push(a.n); was = a; return { attack: i % 6 === 0, x: 1, y: 0 }; }); assert.deepEqual(n.slice(0, 4), [2, 0, 0, 0], n.join());
});
test('a claw winds up where one can see it, the third is heavier, and a press during one comes the moment it ends', () => {
  assert.ok(M.claw.wind >= 0.12 && M.claw.end <= 0.5, 'one claw takes ' + M.claw.end); assert.ok(M.claw.both.end > M.claw.end && M.claw.both.end < 0.7 && M.claw.both.dmg > M.claw.dmg); const s = flat(); guard(s, 60); run(s, 1 / 60, { attack: true }); const first = s.player.attack; run(s, 0.25, (i) => ({ attack: i === 14 })); assert.equal(s.player.attack, first); run(s, M.claw.end - 0.25 + 0.02, {}); assert.ok(s.player.attack && s.player.attack !== first, 'the second is under way');
});
test('the charge waits a moment after the claw, and he keeps his speed until then', () => {
  const s = flat(), p = s.player; let at = 0; run(s, 1, { x: 1, y: 0 }); const end = M.claw.end + 0.14; run(s, 1, (i) => { if (!at && p.charging) at = i / 60; return { x: 1, y: 0, claw: true, attack: i === 0 }; }); assert.ok(at > end + 0.13 && at < end + 0.22, 'began at ' + at);
  const t = flat(), q = t.player; run(t, 1, { x: 1, y: 0 }); let slow = 999, on = 0; run(t, 1, (i) => { if (i > 1) slow = Math.min(slow, hypot(q.x - q.px, q.y - q.py) * 60); on = on || q.charging; return { x: 1, y: 0, claw: i / 60 < end + 0.08, attack: i === 0 }; }); assert.equal(on, 0, 'a slow click is no charge'); assert.ok(slow > 80, 'slowest ' + slow);
});
test('letting go before the first level does nothing more', () => { const s = charged(flat(), 0.45, 1); assert.equal(s.player.power, 0); assert.deepEqual([...s.seen], ['claw']); });
test('level one is a biting lunge straight ahead, some four metres and no more', () => {
  const far = flat(), h = guard(far, 330); charged(far, 1.25); assert.ok(far.seen.has('lunge')); assert.equal(h.hp, h.max, 'too far off');
  const s = flat(), g = guard(s, 170); charged(s, 1.25); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'lunge'); inTime(l[0], 'lunge'); assert.equal(g.max - g.hp, M.lunge.dmg); assert.ok(s.player.x > 2095, 'crossed ' + s.player.x); done(s, 'lunge');
});
test('level two is a spin that hits everyone around, each once', () => {
  const s = flat(); run(s, 1.7, (i) => ({ claw: true, attack: i === 0 })); const x = s.player.x - 2000, l = [guard(s, x + 60), guard(s, x - 60), guard(s, x, 62), guard(s, x, -62)]; assert.equal(s.player.level, 2); run(s, 1.5, {}); for (const g of l) { assert.equal(hits(s, g).length, 1, 'guard at ' + g.x + ',' + g.y); inTime(hits(s, g)[0], 'spin'); } done(s, 'spin');
});
test('level three is a long leap and a slam that knocks a group down and breaks blocks', () => {
  const s = flat(); run(s, 2.15, (i) => ({ claw: true, attack: i === 0 })); const x = s.player.x - 2000, l = [guard(s, x + 190), guard(s, x + 230, 40), guard(s, x + 230, -40, { kind: 'captain' })]; l[2].heading = Math.PI; assert.equal(s.player.level, 3); run(s, 2, {}); for (const g of l) { assert.equal(hits(s, g).length, 1); assert.equal(g.mode, 'down'); inTime(hits(s, g)[0], 'slam'); } assert.equal(events(s, 'broken').length, 1); assert.equal(events(s, 'slam').length, 1); assert.ok(s.player.x > 2150, 'leapt ' + s.player.x); done(s, 'slam');
});
test('a slam that misses leaves him open for a moment', () => {
  const s = flat(); run(s, 2.15, (i) => ({ claw: true, attack: i === 0 })); let end = 0; run(s, 2, (i, q) => { if (q.player.attack) end = Math.max(end, q.player.attack.end); return {}; }); assert.ok(end >= M.slam.end + M.slam.open - 1e-9, 'ended at ' + end); done(s, 'slam');
});
test('being hit hard ends a charge, a stone does not', () => {
  for (const [dmg, on] of [[19, false], [7, true]]) { const s = flat(), p = s.player; run(s, 1.1, (i) => ({ claw: true, attack: i === 0 })); assert.ok(p.level > 0); WW.hurtPlayer(s, dmg, null, {}); run(s, 0.1, { claw: true }); assert.equal(p.level > 0, on, dmg + ' damage'); run(s, 1, {}); assert.equal(s.seen.has('spin') || s.seen.has('lunge'), on); }
});
test('bite on a man who can still fight takes hold; press again to shake him', () => {
  const s = flat(), p = s.player, g = guard(s, 60); bite(s, 1); let l = hits(s, g); assert.equal(l.length, 1); inTime(l[0], 'bite'); assert.equal(g.max - g.hp, M.bite.dmg); assert.ok(p.hold && g.held && g.bitten); assert.equal(p.attack, null); assert.equal(s.tip.text, 'Click to shake, move to throw'); assert.ok(hypot(g.x - p.x, g.y - p.y) < p.r + 12); s.log = []; tap(s, 1); l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'shake'); inTime(l[0], 'shake'); assert.ok(p.hold, 'still held'); done(s, 'shake');
});
test('move and press to throw him', () => {
  const s = flat(), p = s.player, g = guard(s, 60); bite(s, 1); run(s, 1.5, (i) => (i === 0 ? { attack: true, x: 0, y: 1 } : {})); assert.equal(events(s, 'throw').length, 1); assert.ok(!p.hold && !g.held && !g.bitten && !g.air); assert.ok(g.y > 2150, 'thrown to ' + g.y); done(s, 'throw');
});
test('right click breaks a block, and heavy is gone', () => { const s = flat(), g = guard(s, 60, 0, { kind: 'captain' }); bite(s, 0.7); assert.equal(events(s, 'broken').length, 1); assert.ok(g.hp < g.max - 40); assert.ok(!s.seen.has('heavy')); });
test('a person is chomped: clamp, shake, rip, dead', () => {
  const s = flat(), p = s.player, o = person(s, 60); run(s, 0.4, (i) => ({ heavy: i === 0 })); const a = p.attack; assert.ok(a && a.k === 'bite' && a.chomp === true); assert.ok(Math.abs(a.end - a.at - 1.9) < 1e-9); assert.equal(o.bitten, 1); assert.equal(o.hp, 18, 'nothing lost before the shaking'); run(s, 0.4, {}); assert.ok(hypot(o.x - p.x, o.y - p.y) < p.r + 10, 'at the jaws'); run(s, 1, {}); assert.ok(p.attack && o.hp >= 1, 'alive until the end'); run(s, 0.5, {}); assert.deepEqual(events(s, 'chomp').map((f) => f.beat), ['clamp', 'shake', 'rip']); for (const f of events(s, 'chomp')) assert.ok(f.id === o.id && Number.isFinite(f.x + f.y + f.z)); assert.equal(o.mode, 'dead'); assert.ok(!o.bitten && !o.held); assert.equal(hits(s, o).length, 1); assert.equal(p.eat, null); done(s, 'bite');
});
test('a tap of E during the chomp goes straight on into eating, holding it into dragging', () => {
  const s = flat(), o = person(s, 60); run(s, 2.3, (i) => ({ heavy: i === 0, use: i > 60 && i < 66 })); assert.ok(s.player.eat && s.player.eat.id === o.id); run(s, 10, {}); assert.deepEqual([o.mode, o.done, o.eaten], ['dead', 1, 1], 'the body stays');
  const t = flat(), q = person(t, 60); run(t, 2.3, (i) => ({ heavy: i === 0, use: i > 60 })); assert.equal(q.mode, 'dead'); assert.ok(t.player.drag && t.player.drag.id === q.id && !t.player.eat);
});
/* In the jaws and shaken: runs until the shaking begins, then on with this input, and gives back every whip as it began. */
const shaken = (s, inp, secs) => { const p = s.player, l = []; if (!p.jaws) run(s, 0.4, (i) => ({ heavy: i === 0 })); for (let i = 0; i < 90 && !(p.attack && p.attack.whip); i++) run(s, 1 / 60, inp(-1)); let was = -1; run(s, secs === undefined ? 3 : secs, (i) => { const w = p.attack && p.attack.whip; if (w) { assert.equal(p.attack.beat, 'shake'); assert.ok(w.t >= 0 && w.t <= 1 && Math.abs(w.side) === 1); if (w.n !== was) l.push({ n: w.n, side: w.side, at: i }); was = w.n; } return inp(i); }); return l; };
test('ripped open he falls in front of him, so that the leg is there to take; against a wall or at an edge he stays where he is', () => {
  const dead = (parts, z) => { const s = flat(parts), p = s.player, o = person(s, 50); p.z = p.pz = o.z = o.pz = z || 0; bite(s, 0.3); let jolt = 0; run(s, 2.4, () => { jolt = Math.max(jolt, hypot(o.x - o.px, o.y - o.py)); return {}; }); assert.equal(o.mode, 'dead'); assert.ok(jolt < 13.4); return [hypot(o.x - p.x, o.y - p.y) - p.r, o, p]; };
  assert.ok(dead()[0] > 28, 'in front'); const [d, o] = dead([{ x: 2090, y: 2000, hw: 10, hd: 200, top: 200 }]); assert.ok(d < 28 && o.x < 2080 - o.r - 8, 'clear of the wall, at ' + o.x);
  const [, q] = dead([{ x: 1900, y: 2000, hw: 160, hd: 300, top: 200 }], 200); assert.ok(q.z === 200 && q.x < 2050, 'on the roof, at ' + q.x);
});
test('he is shaken from side to side, each whip hurts, is heard, and he lives until the end', () => {
  const s = flat(), p = s.player, o = person(s, 60); let least = 99; const l = shaken(s, () => { if (p.attack && p.attack.chomp && o.held) least = Math.min(least, o.hp); return {}; }); assert.deepEqual(l.map((w) => w.n), [0, 1]); assert.deepEqual(l.map((w) => w.side * l[0].side), [1, -1]); assert.equal(events(s, 'whip').length, 2); for (const f of events(s, 'whip')) assert.ok(f.id === o.id && Number.isFinite(f.x + f.y + f.z) && Math.sign(f.y - 2000) === f.side, 'over to that side'); assert.ok(least >= 1 && least < 12, 'left ' + least); assert.equal(o.mode, 'dead'); assert.ok(events(s, 'scream').length >= 1); const end = s.log.findIndex((f) => f.k === 'kill'); assert.ok(end > s.log.findIndex((f) => f.beat === 'rip')); assert.ok(s.far <= 800 / 60 + 0.01);
});
test('people near the shaking hear it as screams', () => { const s = flat(); person(s, 60); let r = 0; shaken(s, () => { for (const n of s.noises) if (n.kind === 'scream') r = Math.max(r, n.r); return {}; }, 1); assert.ok(r >= 400, 'heard as far as ' + r); });
test('holding the bite or the claw button keeps the shaking going, up to one and a half seconds', () => {
  const took = (inp) => { const s = flat(); person(s, 60); let n = 0; run(s, 5, (i) => { if (s.player.attack) n = i; return Object.assign({ heavy: i === 0 }, inp); }); return [n / 60, events(s, 'whip').length]; }, [plain, a] = took({}), [bite, b] = took({ bite: true }), [claw, c] = took({ claw: true });
  assert.ok(plain > 2.1 && plain < 2.3, 'plain ' + plain); assert.ok(bite - plain > 1.1 && bite - plain < 1.6, 'held ' + bite); assert.equal(claw, bite); assert.ok(a === 2 && b >= a + 3 && b === c, a + ' whips, then ' + b);
  const s = flat(); person(s, 60); let end = 0; run(s, 5, (i) => { if (s.player.attack) end = i; return { heavy: i === 0, bite: i < 122 }; }); assert.ok(end / 60 > plain + 0.2 && end / 60 < bite - 0.4, 'let go in the middle: ' + end / 60);
});
test('pushing to a side drives the body there: the first whip, a faster one, more harm, and he turns', () => {
  for (const y of [1, -1]) { const s = flat(), p = s.player; person(s, 60); const l = shaken(s, () => ({ x: 0, y, bite: true }), 1.6); assert.equal(l[0].side, y); assert.ok(Math.sign(p.heading) === y && Math.abs(p.heading) > 0.3, 'turned ' + p.heading); const [there, back] = [l[1].at - l[0].at, l[2].at - l[1].at]; assert.ok(back < there * 0.8, there + ' steps, then ' + back); }
  const left = (inp) => { const s = flat(), g = guard(s, 60, 0, { mode: 'down', stagger: 1 }); shaken(s, () => inp, 0.5); return g.hp; }; assert.ok(left({ x: 0, y: 1 }) < left({}) - 5);
});
test('a body whipped into somebody knocks him down, but not through a wall', () => {
  for (const wall of [false, true]) { const s = flat(wall ? [{ x: 2060, y: 2036, hw: 200, hd: 3, top: 200 }] : []), o = person(s, 60); run(s, 0.4, (i) => ({ heavy: i === 0 })); assert.ok(s.player.jaws === o.id); const g = guard(s, 40, 52), far = guard(s, 40, -150); shaken(s, () => ({}), 1); assert.equal(g.mode === 'down', !wall, 'wall ' + wall); assert.equal(events(s, 'crash').length, wall ? 0 : 1, 'only the first time: he lies there now'); assert.equal(far.hp, far.max); }
});
test('a dodge ends the shaking at once: he lives if there is life left in him', () => {
  for (const [secs, lives] of [[0.25, true], [1.4, false]]) { const s = flat(), p = s.player, o = person(s, 60); shaken(s, () => ({ bite: true }), secs); assert.ok(p.attack.whip && o.hp < 18, 'in the middle of it'); run(s, 1 / 60, { dodge: true, x: -1, y: 0 }); assert.equal(p.state, 'dodge'); assert.ok(!p.attack && !o.held && !o.bitten && !p.jaws); assert.equal(o.hp > 0, lives, 'after ' + secs); assert.equal(events(s, 'kill').length, lives ? 0 : 1); }
});
test('a guard who only flinched from a claw is not chomped: he is held, and shaken twice', () => {
  const s = flat(), g = guard(s, 60); tap(s, 0.3); bite(s, 0.25); g.stagger = 0.22; run(s, 0.7, {}); assert.equal(events(s, 'chomp').length, 0); assert.ok(s.player.hold && g.bitten); tap(s, 1); const l = events(s, 'whip'); assert.equal(l.length, 2); assert.equal(l[0].side, -l[1].side); assert.ok(s.player.hold, 'still held');
});
test('a guard who is down, reeling, unaware or nearly dead is chomped too', () => {
  for (const [name, more] of [['down', { mode: 'down', stagger: 1 }], ['reeling', { stagger: 0.4 }], ['unaware', { mode: 'post', aware: 0 }], ['nearly dead', { hp: 100 }]]) { const s = flat(), g = guard(s, 60, 0, more); if (name === 'nearly dead') g.max = 500; bite(s, 2.4); assert.equal(events(s, 'chomp').length, 3, name); assert.equal(g.mode, 'dead', name); }
});
test('an animal gets a shorter chomp', () => { const s = flat(), o = animal(s, 60); run(s, 0.4, (i) => ({ heavy: i === 0 })); assert.ok(Math.abs(s.player.attack.end - s.player.attack.at - 0.8) < 1e-9); run(s, 0.8, {}); assert.equal(events(s, 'whip').length, 2); assert.equal(events(s, 'chomp').length, 3); assert.equal(o.mode, 'dead'); done(s, 'bite'); });
test('being hit hard breaks a chomp and he lives', () => { const s = flat(), p = s.player, o = person(s, 60); run(s, 0.5, (i) => ({ heavy: i === 0 })); assert.ok(p.attack.chomp); WW.hurtPlayer(s, 19, null, {}); run(s, 1.5, {}); assert.equal(p.attack, null); assert.ok(!o.bitten && !o.held && o.hp === 18); });
test('a hop out of a chomp lets him go', () => { const s = flat(), o = person(s, 60); run(s, 0.5, (i) => ({ heavy: i === 0 })); run(s, 1.5, (i) => ({ dodge: i === 0 })); assert.ok(!o.bitten && !o.held && o.hp === 18); });
test('a press while sprinting pounces', () => {
  const s = flat(), p = s.player; run(s, 1, { x: 1, y: 0, run: true }); assert.ok(p.speed > 300); const g = guard(s, p.x - 2000 + 150); run(s, 1.2, (i) => ({ attack: i === 0 })); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'pounce'); inTime(l[0], 'pounce'); assert.equal(g.mode, 'down'); done(s, 'pounce');
});
test('a press above somebody drops on him, and from high up kills', () => {
  for (const [z, dead] of [[75, false], [260, true]]) { const s = flat(), p = s.player, g = guard(s, 30); p.z = p.airFrom = z; p.ground = false; tap(s, 1.3); const l = hits(s, g); assert.equal(l.length, 1, 'from ' + z); assert.equal(l[0].atk, 'drop'); inTime(l[0], 'drop'); assert.equal(g.hp === 0, dead); done(s, 'drop'); }
});
test('somebody close behind and nobody in front: the blow goes back', () => {
  const s = flat(), p = s.player, g = guard(s, -45); tap(s, 0.6); const l = hits(s, g); assert.equal(l.length, 1); assert.equal(l[0].atk, 'back'); inTime(l[0], 'back'); assert.ok(Math.abs(p.heading) > 3); assert.equal(events(s, 'back').length, 1); done(s, 'back');
  const t = flat(); guard(t, -45); guard(t, 60); tap(t, 0.6); assert.ok(t.seen.has('claw') && !t.seen.has('back'));
});
test('click, click, hold: shred tears at one man and spends fury', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player, g = s.guards[0], other = guard(s, 55, 45); assert.equal(p.fury, 30); assert.equal(p.next.key, 'Hold click'); assert.deepEqual(p.known, ['shred']); run(s, 1 / 60, { attack: true, claw: true }); run(s, 0.68, { claw: true }); assert.equal(p.attack.k, 'shred'); assert.equal(p.fury, 30 + hits(s).filter((f) => f.atk === 'claw').slice(2).length * M.claw.fury - M.shred.cost, 'what the double claw gave, and then it is paid for'); s.log = []; const hp = g.hp, o = other.hp; run(s, 1.2, { claw: true }); assert.equal(hits(s, g).length, M.shred.ticks); for (const f of hits(s, g)) inTime(f, 'shred'); assert.equal(hits(s, other).length, 0); assert.equal(other.hp, o); assert.ok(hp - g.hp > 90); assert.equal(p.level, 0, 'no charge after it'); assert.equal(events(s, 'level').length, 0); done(s, 'shred');
});
test('without the fury it ends in the plain double claw', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; p.fury = 0; run(s, 0.05, {}); assert.deepEqual(p.next, { key: 'Click', text: 'Click: both claws' }); run(s, 1 / 60, { attack: true, claw: true }); assert.equal(p.attack.n, 2); run(s, 0.8, { claw: true }); assert.ok(!s.seen.has('shred')); assert.equal(p.fury, M.claw.fury, 'only what the claw gave'); run(s, 1.5, {}); done(s, 'claw');
});
test('click, click, hop aside, click: reap goes round and rakes from behind', () => {
  const s = two((() => { const s = flat(undefined, 1); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; p.fury = 80; assert.deepEqual(p.known, ['shred', 'reap']); hop(s, 0, 1); assert.equal(p.next.text, 'Click to reap'); s.log = []; run(s, 1 / 60, { attack: true }); assert.equal(p.attack.k, 'reap'); assert.equal(p.fury, 80 - M.reap.cost); run(s, 1, {}); const l = hits(s, g); assert.equal(l.length, 1); inTime(l[0], 'reap'); assert.ok(p.x > g.x, 'past him ' + p.x + ' ' + g.x); assert.equal(events(s, 'combo').length, 1); done(s, 'reap');
});
test('click, click, Space: uproot rips him up and slams him down', () => {
  const s = two((() => { const s = flat(undefined, 2); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; g.hp = g.max = 900; p.fury = 80; assert.deepEqual(p.known, ['shred', 'reap', 'uproot']); s.log = []; let high = 0, mine = 0; run(s, 2, (i) => { high = Math.max(high, g.z); mine = Math.max(mine, p.z); return { jump: i < 6 }; }); assert.ok(s.seen.has('uproot')); const l = hits(s, g).filter((f) => f.atk === 'uproot'); assert.equal(l.length, 2); for (const f of l) inTime(f, 'uproot'); assert.ok(high > 50 && mine > 50, 'up ' + high + ' ' + mine); assert.equal(g.z, 0); assert.equal(p.z, 0); assert.equal(p.charge, 0, 'no jump of his own'); assert.equal(p.fury, 80 - M.uproot.cost); done(s, 'uproot');
});
test('a weak wolf has not learned reap or uproot', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; p.fury = 100; run(s, 1, (i) => ({ jump: i < 6 })); assert.ok(!s.seen.has('uproot'), 'he only jumps'); assert.equal(p.fury, 100);
});
test('being hit breaks a combo', () => {
  const s = two((() => { const s = flat(); guard(s, 55); return s; })()), p = s.player; WW.hurtPlayer(s, 5, null, {}); run(s, 0.05, {}); assert.equal(p.combo, 0); assert.equal(p.next, null); run(s, 1 / 60, { attack: true, claw: true }); assert.equal(p.attack.n, 0);
});
test('a combo left alone closes by itself', () => { const s = two((() => { const s = flat(); guard(s, 55); return s; })()); run(s, 1.2, {}); assert.equal(s.player.combo, 0); assert.equal(s.player.next, null); });
test('out of a hop: aside rakes, forward bites, and after hopping back a press lunges in', () => {
  const out = (x, y, dist) => { const s = flat(), g = guard(s, dist); run(s, 0.2, {}); hop(s, x, y); return [s, g]; };
  let [s, g] = out(0, 1, 55); tap(s, 0.8, { x: g.x - s.player.x, y: g.y - s.player.y }); assert.equal(hits(s, g).length, 1); assert.equal(g.max - g.hp, M.claw.rake.dmg); assert.ok(s.seen.has('claw')); done(s, 'claw');
  [s, g] = out(1, 0, 110); tap(s, 1.2); assert.ok(s.seen.has('bite')); assert.equal(hits(s, g).length, 1); inTime(hits(s, g)[0], 'bite'); done(s, 'bite');
  [s, g] = out(-1, 0, 70); run(s, 0.25, {}); tap(s, 0.8); assert.ok(s.seen.has('lunge'), [...s.seen].join()); assert.equal(hits(s, g).length, 1); done(s, 'lunge');
});
test('a blow goes where he aims, also out of a hop: nobody beside him is looked for', () => {
  for (const y of [1, -1]) { const s = flat(), g = guard(s, 62); run(s, 0.2, {}); hop(s, 0, y); run(s, 0.8, (i) => ({ attack: i === 0, x: 0, y: i < 12 ? y : 0 })); assert.ok(s.seen.has('claw')); assert.equal(hits(s, g).length, 0, 'into the empty street, hopping ' + y); }
  for (const off of [1.5, -1.5]) for (const press of [tap, bite]) { const s = flat(), g = guard(s, 60 * Math.cos(off), 60 * Math.sin(off)); press(s, 0.2); assert.ok(Math.abs(s.player.heading) < 0.01 && s.player.attack.aim === 0, 'he is not turned to him'); run(s, 1.1, {}); assert.equal(hits(s, g).length, 0, 'he stands to the side'); assert.equal(g.hp, g.max); }
});
test('no blow carries him to somebody: he takes one step, and whoever is further off is missed', () => {
  for (const [press, k, most] of [[tap, 'claw', 45], [bite, 'bite', 62]]) for (const d of [130, 170, 210]) { const s = flat(), g = guard(s, d); press(s, 1.4); assert.ok(s.seen.has(k)); assert.equal(hits(s, g).length, 0, k + ' from ' + d); assert.ok(s.player.x - 2000 < most && s.player.x > 2010, k + ' went ' + (s.player.x - 2000)); }
  const s = flat(), g = guard(s, 66, 24); tap(s, 0.8); assert.equal(hits(s, g).length, 1, 'whoever is in reach is met'); const t = flat(); guard(t, 66, 30); tap(t, 1 / 60); assert.ok(Math.abs(t.player.attack.aim - 0.3) < 1e-9, 'with a little help, ' + t.player.attack.aim);
});
test('a miss leaves him open longer than a hit, and says so', () => {
  const secs = (press, there) => { const s = flat(); if (there) guard(s, 58, 0, { hp: 9000, max: 9000 }); let n = 0; press(s, 1 / 60); while (s.player.attack && n++ < 200) run(s, 1 / 60, {}); return [n / 60, events(s, 'whiff').length]; };
  for (const press of [tap, bite]) { const [hit, a] = secs(press, true), [miss, b] = secs(press, false); assert.ok(miss > hit + 0.1, hit + ' ' + miss); assert.deepEqual([a, b], [0, 1]); }
});
test('a leap goes straight on: whoever steps out of its way is missed, and he has to catch himself', () => {
  const s = flat(), p = s.player; run(s, 1, { x: 1, y: 0, run: true }); const g = guard(s, p.x - 2000 + 150), x = p.x; run(s, 0.15, (i) => ({ attack: i === 0 })); g.y += 110; let on = 0; run(s, 1.5, () => { if (p.ground && p.attack) on++; return {}; }); assert.equal(hits(s, g).length, 0); assert.ok(Math.abs(p.y - 2000) < 45, 'bent by ' + (p.y - 2000)); assert.ok(on > 20, 'caught himself for ' + on); assert.ok(p.x - x > 120 && p.x - x < 330, 'leapt ' + (p.x - x)); done(s, 'pounce');
});
test('blows cost breath, and without any they are worth about half', () => {
  const s = flat(), p = s.player, g = guard(s, 60, 0, { hp: 9000, max: 9000 }), was = p.stamina; bite(s, 0.35); assert.ok(p.stamina < was - 8, 'left ' + p.stamina); const t = flat(), h = guard(t, 60, 0, { hp: 9000, max: 9000 }); t.player.stamina = 1; tap(t, 0.4); assert.equal(hits(t, h).length, 1); assert.ok(Math.abs(h.max - h.hp - M.claw.dmg * 0.55) < 0.01, 'took ' + (h.max - h.hp)); assert.ok(g.hp <= g.max);
});
test('running away from a guard and clicking does not turn him back to him', () => {
  for (const [x, y] of [[1, 0], [0.8, 0.6], [0.6, -0.8]]) for (const quick of [false, true]) { const s = flat(), p = s.player; guard(s, -70); run(s, 0.5, { x, y, run: quick }); let least = 1; run(s, 1.5, (i) => { least = Math.min(least, Math.cos(p.heading) * x + Math.sin(p.heading) * y); return { x, y, run: quick, attack: i % 11 === 0 }; }); assert.ok(least > 0.9, 'turned to ' + least + ', running ' + x + ' ' + y); assert.ok((p.x - 2000) * x + (p.y - 2000) * y > 170, 'and gets away'); }
});
test('a blow out of a hop starts on the ground: under a low ceiling it does not throw him out to the side', () => {
  const s = flat(), p = s.player; run(s, 1, (i) => ({ stance: i === 0 })); geo.world.parts = [geo.part({ x: 2000, y: 2000, hw: 200, hd: 200, base: p.tall + 5, top: 300 })]; geo.use(geo.world); hop(s, 1, 0); assert.ok(p.z > 5, 'in the middle of the hop, ' + p.z); let far = 0; run(s, 0.6, (i) => { if (i) far = Math.max(far, hypot(p.x - p.px, p.y - p.py)); if (i === 1) assert.equal(p.z, 0); return { attack: i === 0 }; }); assert.ok(far < 13.4, 'moved ' + far + ' in one step');
});
test('one press of Q is one hop, two presses are two', () => {
  for (const [second, want] of [[-1, 1], [10, 2], [3, 2]]) { const s = flat(); run(s, 1.5, (i) => ({ dodge: i === 0 || i === second })); assert.equal(events(s, 'hop').length, want, 'second press at ' + second); assert.ok(Number.isFinite(s.player.x + s.player.y + s.player.lungeT)); assert.equal(s.player.again, null); }
});
test('claw, claw, Q aside, click reaps at every moment after the second hit', () => {
  const bad = [];
  for (const way of [1, -1]) for (let q = 0; q <= 45; q += 3) for (let c = 0; c <= 27; c += 3) {
    const s = flat(undefined, 1), p = s.player, g = guard(s, 55); tap(s, 0.47); run(s, 1 / 60, { attack: true }); for (let i = 0; i < 30 && hits(s, g).length < 2; i++) run(s, 1 / 60, {}); assert.equal(hits(s, g).length, 2); assert.equal(p.combo, 2, 'counted as it lands'); p.fury = 80; run(s, q / 60, {}); run(s, 1.2, (i) => ({ dodge: i === 0, attack: i === c, x: 0, y: i === 0 ? way : 0 }));
    if (!s.seen.has('reap') || hits(s, g).filter((f) => f.atk === 'reap').length !== 1) bad.push('way ' + way + ' Q ' + q + ' click ' + c);
  }
  assert.deepEqual(bad, [], bad.length + ' of 320: ' + bad.slice(0, 12));
});
test('a claw is counted once, however its recovery goes', () => { const s = flat(), g = guard(s, 55); tap(s, 0.6); assert.equal(s.player.combo, 1); assert.ok(g.hp < g.max); });
test('a perfect dodge back leaves a finisher open', () => {
  const s = flat(), p = s.player, g = guard(s, 60); run(s, 0.2, {}); Object.assign(g, { mode: 'attack', move: 'stab', wind: 0.1 }); hop(s, -1, 0, 0.4); assert.equal(events(s, 'perfect').length, 1); assert.ok(p.x < 1950, 'hopped back'); assert.equal(p.combo, 2); assert.ok(p.next, 'a button to show');
  p.fury = 80; tap(s, 0.75); assert.ok(s.seen.has('lunge'), 'back in'); assert.equal(p.combo, 2, 'still open'); run(s, 1 / 60, { attack: true, claw: true }); run(s, 1.5, { claw: true }); assert.ok(s.seen.has('shred'), [...s.seen].join()); assert.ok(g.hp < g.max);
});
test('no attack goes through a wall', () => {
  const wall = [{ x: 2040, y: 2000, hw: 4, hd: 600, top: 300 }], edge = 2036;
  const tries = { claw: (s) => tap(s, 0.9), bite: (s) => bite(s, 1.3), lunge: (s) => charged(s, 1.25), spin: (s) => charged(s, 1.7), slam: (s) => charged(s, 2.15), pounce: (s) => { s.player.sprint = 1; return tap(s, 1.5); }, hop: (s) => { hop(s, 1, 0); return tap(s, 1.3); } };
  for (const k in tries) { const s = flat(wall), g = guard(s, 75), o = person(s, 90); run(s, 0.02, {}); let most = 0; tries[k](s); most = s.player.x; assert.ok(most <= edge - s.player.r + 1, k + ' went to ' + most); assert.equal(g.hp, g.max, k + ' reached through'); assert.equal(o.hp, 18, k); assert.equal(s.player.attack, null, k); }
  for (const k of ['shred', 'reap', 'uproot']) { const s = two((() => { const s = flat(undefined, 2); guard(s, 55); return s; })()), p = s.player, g = s.guards[0]; geo.world.parts = wall.map(geo.part); geo.use(geo.world); g.x = 2075; p.x = 2000; p.fury = 100; const hp = g.hp; if (k === 'reap') hop(s, 0, 1, 0.1); run(s, 1.5, (i) => (k === 'shred' ? { attack: i === 0, claw: true } : k === 'uproot' ? { jump: i < 6 } : { attack: i === 0 })); assert.ok(p.x <= edge - p.r + 1, k + ' went to ' + p.x); assert.equal(g.hp, hp, k + ' reached through'); }
});
test('a finisher already under way stops at a wall', () => {
  const s = two((() => { const s = flat(undefined, 1); guard(s, 55); return s; })()), p = s.player, g = s.guards[0], x = g.x + g.r + 6; geo.world.parts = [geo.part({ x: x + 4, y: 2000, hw: 4, hd: 600, top: 300 })]; geo.use(geo.world); p.fury = 80; hop(s, 0, 1); let most = 0; run(s, 1, (i, q) => { most = Math.max(most, q.player.x); return { attack: i === 0 }; }); assert.ok(s.seen.has('reap')); assert.ok(most <= x - p.r + 0.01, 'went to ' + most); done(s, 'reap');
});
test('a man thrown beside a wall stays on this side of it, and never jumps', () => {
  const s = flat([{ x: 2050, y: 2000, hw: 4, hd: 600, top: 300 }]), p = s.player, g = guard(s, 40); p.x = 1990; bite(s, 1); assert.ok(p.hold); p.x = 2046 - p.r; run(s, 0.1, {}); run(s, 1.5, (i) => (i === 0 ? { attack: true, x: 1, y: 0 } : {})); assert.equal(events(s, 'throw').length, 1); assert.ok(g.x <= 2046 - g.r + 0.01, 'at ' + g.x); assert.ok(s.far <= 800 / 60 + 0.01);
});
// ---- By the leg -----------------------------------------------------------------------
/* Somebody lying there, dead unless said otherwise. */
const lying = (s, dx, dy, more) => { const o = body('person', 'monk', 2000 + dx, 2000 + (dy || 0), 10, 18, Object.assign({ hp: 0, mode: 'dead', max: 18 }, more)); s.people.push(o); return o; };
const between = (o, g) => hypot(o.x - g.x, o.y - g.y);
/* Holds E and goes this way for so long, and looks at every step: how long the rope gets, how far he jumps, whether he is ever inside something. */
const drags = (s, o, secs, inp) => { const p = s.player, out = { long: 0, jump: 0, deep: 0, up: 0, fast: 0 }; run(s, 0.25, { use: true }); assert.ok(p.drag && p.drag.id === o.id, 'he has the leg'); run(s, secs, (i) => { if (i && p.drag) { out.jump = Math.max(out.jump, hypot(o.x - o.px, o.y - o.py)); out.up = Math.max(out.up, Math.abs(o.z - o.pz)); out.long = Math.max(out.long, between(o, o.grip)); out.fast = Math.max(out.fast, hypot(p.x - p.px, p.y - p.py) * 60); const q = geo.push(o.x, o.y, o.r - 1, o.z, 24); out.deep = Math.max(out.deep, hypot(q.x - o.x, q.y - o.y)); } return Object.assign({ use: true }, typeof inp === 'function' ? inp(i) : inp); }); return out; };
test('a tap of E eats, and he goes for it on the very step it is pressed', () => {
  for (const alive of [false, true]) { const s = flat(), p = s.player, o = lying(s, 50, 0, alive ? { hp: 1, mode: 'crawl', maim: 1 } : {}); run(s, 1 / 60, { use: true }); assert.ok(p.eat && p.eat.id === o.id, 'at once'); assert.equal(o.hp, alive ? 1 : 0, 'nothing is decided yet'); run(s, 0.1, (i) => ({ use: i < 3 })); assert.ok(p.eat && !p.drag && !p.pick); assert.equal(o.hp, 0); assert.ok(p.eat.t > 0.08, 'the first moment counts'); run(s, 10, {}); assert.deepEqual([o.mode, o.done, o.eaten], ['dead', 1, 1], 'the body stays'); assert.equal(events(s, 'drag').length, 0); }
});
test('holding E takes him by the leg after a fifth of a second, dead or alive, person or guard', () => {
  for (const [name, make] of [['dead', (s) => lying(s, 50)], ['crawling', (s) => lying(s, 50, 0, { hp: 1, maim: 1, mode: 'crawl' })], ['down', (s) => lying(s, 50, 0, { hp: 9, mode: 'down' })], ['a guard', (s) => guard(s, 50, 0, { mode: 'down', stagger: 1.5 })]]) {
    const s = flat(), p = s.player, o = make(s); let at = 0; run(s, 0.5, (i) => { if (!at && p.drag) at = i / 60; return { use: true }; }); assert.ok(at > 0.15 && at < 0.22, name + ' at ' + at); assert.equal(p.eat, null); assert.deepEqual([o.dragged, o.held], [1, 1]); assert.ok(Number.isFinite(o.grip.x + o.grip.y + o.grip.z)); assert.equal(events(s, 'drag').length, 1); assert.equal(events(s, 'kill').length, 0, name + ' is not killed'); assert.ok(between(o.grip, p) < p.r + 12, 'the grip is at his jaws'); run(s, 0.1, {}); assert.equal(p.drag, null); if (name === 'down') { assert.equal(p.hold && p.hold.id, o.id, 'somebody whole he still has, in his paws'); assert.deepEqual([o.dragged, o.grip], [0, null]); } else assert.deepEqual([o.dragged, o.held, o.grip], [0, 0, null]); assert.equal(events(s, 'letgo').length, 1); assert.equal(events(s, 'letgo')[0].id, o.id);
  }
  const s = flat(), o = body('animal', 'hare', 2040, 2000, 6, 5, { hp: 0, mode: 'dead' }); s.animals.push(o); run(s, 0.3, { use: true }); assert.ok(s.player.eat && !s.player.drag, 'a mouthful is eaten, not dragged');
});
test('he reaches somebody crawling when he is near his flank and not from further off', () => {
  for (const [more, want] of [[42, true], [62, false]]) { const s = flat(), p = s.player; lying(s, p.r + more, 0, { hp: 1, mode: 'crawl' }); run(s, 1 / 60, { use: true }); assert.equal(!!p.eat, want, more + ' from his flank'); }
});
test('while it is not clear yet whether he eats or drags he does not climb onto him, and a tap goes on to the meal', () => {
  for (const dx of [50, 34]) { const s = flat(), p = s.player, o = lying(s, dx); let near = 1e9; run(s, 0.18, () => { near = Math.min(near, between(o, p)); return { use: true }; }); assert.ok(near >= Math.min(dx, p.r + 32), 'came as near as ' + near + ' from ' + dx); run(s, 0.2, { use: true }); assert.ok(p.drag, 'has the leg'); }
  const s = flat(), p = s.player, o = lying(s, 60); run(s, 0.8, (i) => ({ use: i < 5 })); assert.ok(p.eat && between(o, p) < p.r + 12, 'over his meal, ' + between(o, p));
});
test('a body pushed off a wall comes to the jaws no faster than anything else', () => {
  for (let y = -75; y <= 75; y += 5) for (const dx of [40, 60, 66, 72]) { const s = flat([{ x: 2075, y: 2000, hw: 12, hd: 60, top: 46 }]), o = person(s, dx); o.mode = 'down'; o.y = o.py = 2000 + y; s.player.y = 2000 + y; bite(s, 2.5); assert.ok(s.far <= 800 / 60 + 0.01, 'at ' + dx + ' ' + y + ' moved ' + s.far); }
});
test('E held down on the way to him counts: he takes the leg as he gets there, once', () => {
  const s = flat(), p = s.player, o = lying(s, 250); run(s, 1.4, { use: true, x: 1, y: 0 }); assert.ok(p.drag && p.drag.id === o.id, 'has him'); assert.equal(events(s, 'eat').length, 0, 'and did not bite first'); run(s, 0.6, (i) => ({ use: true, dodge: i === 0, x: -1, y: 0 })); assert.ok(!p.drag, 'a hop lets go, and the same press does not take him again'); assert.equal(events(s, 'drag').length, 1);
  const t = flat(); lying(t, 250); run(t, 1.4, (i) => ({ use: i < 20, x: 1, y: 0 })); assert.ok(!t.player.drag && !t.player.eat, 'let go again long before'); const u = flat(), q = person(u, 200); run(u, 1.2, { use: true, x: 1, y: 0 }); assert.ok(u.player.hold && u.player.hold.id === q.id, 'and somebody on his feet is grabbed');
});
test('shaken to death in the jaws he drops to the ground and is let go of', () => {
  const s = flat(), p = s.player, g = guard(s, 60, 0, { hp: 70, max: 70, kind: 'captain' }); bite(s, 0.8); assert.ok(p.hold && g.hp > 0, 'held, with ' + g.hp + ' left'); let least = 0; run(s, 2.5, (i) => { if (i) least = Math.max(least, Math.abs(g.z - g.pz)); return { attack: i % 40 === 0 }; }); assert.equal(g.mode, 'dead'); assert.deepEqual([g.held, g.bitten, p.hold, g.z], [0, 0, null, 0]); assert.ok(least < 10, 'fell ' + least + ' in a step');
});
test('he trails behind at the length of a leg, wherever the wolf goes, slowly and never at a jump', () => {
  const s = flat(), p = s.player, o = lying(s, 40), r = drags(s, o, 6, (i) => { const a = i / 60; return { x: Math.cos(a * 1.1), y: Math.sin(a * 1.1), run: i % 100 > 50 }; }); assert.ok(p.drag, 'still has him'); assert.ok(r.long < 41, 'rope ' + r.long); assert.ok(r.jump < 6, 'jumped ' + r.jump); assert.ok(r.fast < 170, 'as fast as ' + r.fast); assert.ok(p.sprint < 0.1); assert.ok(p.drag.gone > 400, 'came ' + p.drag.gone); assert.deepEqual(Object.keys(p.drag).slice(0, 4), ['id', 't', 'back', 'v']);assert.ok(Math.abs(WW.m.wrap(o.heading - Math.atan2(o.y - o.grip.y, o.x - o.grip.x))) < 0.4, 'his head away from the wolf');
});
test('running while he drags or charges does not carry him past the pace, and he slows down to it smoothly', () => {
  for (const [what, most] of [['drag', WW.CONFIG.fight.drag], ['charge', 121]]) {
    const s = flat(), p = s.player; if (what === 'drag') { lying(s, 45); run(s, 0.3, { use: true }); } else run(s, 0.8, (i) => ({ claw: true, attack: i === 0 })); let top = 0; run(s, 2, () => { top = Math.max(top, p.speed); return { x: 1, y: 0, run: true, use: what === 'drag', claw: what !== 'drag' }; }); assert.ok(what === 'drag' ? p.drag : p.charging); assert.ok(top <= most + 45, what + ' as fast as ' + top); // body.js gives its push of one step before the pace is kept
  }
  const s = flat(), p = s.player; run(s, 1.5, { x: 1, y: 0, run: true }); let was = 0, first = 0; run(s, 3, (i) => { if (p.charging) { if (!first) first = was = p.speed; assert.ok(was - p.speed < 60, 'no jerk: ' + was + ' to ' + p.speed); was = p.speed; } return { x: 1, y: 0, run: true, claw: i >= 36, attack: i === 0 || i === 36 }; }); assert.ok(first > 200 && was < 165, 'from ' + first + ' down to ' + was);
});
test('round a corner and through a gap he comes along, and is never inside a wall', () => {
  const corner = [{ x: 2200, y: 2110, hw: 100, hd: 60, top: 300 }]; let s = flat(corner), o = lying(s, 40), r = drags(s, o, 6, (i) => (s.player.x < 2325 ? { x: 1, y: 0 } : { x: -0.1, y: 1 })); assert.ok(s.player.drag, 'still has him'); assert.ok(o.y > 2130 && o.x > 2290, 'round the corner: ' + o.x + ', ' + o.y); assert.ok(r.deep < 1.1, 'inside by ' + r.deep); assert.ok(r.jump < 13.4, 'jumped ' + r.jump);
  const hook = [{ x: 2150, y: 2040, hw: 150, hd: 4, top: 300 }]; s = flat(hook); o = lying(s, 60); r = drags(s, o, 7, () => { const p = s.player; return p.x < 2330 && p.y < 2041 ? { x: 1, y: p.y > 2005 ? -0.2 : 0 } : p.y < 2085 ? { x: 0, y: 1 } : { x: -1, y: 0 }; }); assert.ok(s.player.drag && s.player.x < 2250, 'back on the other side of a thin wall, at ' + s.player.x); assert.ok(o.y > 2050, 'and he with him, at ' + o.y); assert.ok(r.deep < 1.1 && r.jump < 13.4, 'inside by ' + r.deep + ', jumped ' + r.jump);
});
test('down steps and up again he keeps to the ground', () => {
  const steps = [0, 1, 2, 3].map((i) => ({ x: 1900 + i * 30, y: 2000, hw: 15, hd: 200, top: 48 - i * 12 })).concat([{ x: 1700, y: 2000, hw: 185, hd: 200, top: 48 }]), s = flat(steps), p = s.player; p.x = p.px = 1800; p.z = p.pz = 48; const o = lying(s, -160, 0, { z: 48 }), r = drags(s, o, 3, { x: 1, y: 0 }); assert.ok(p.drag, 'still has him'); assert.equal(o.z, 0); assert.ok(r.up < 7, 'fell ' + r.up + ' in a step'); const back = drags2(s, o, 3.5, { x: -1, y: 0 }); assert.equal(o.z, 48); assert.ok(back.up < 7, 'rose ' + back.up);
});
/* The same without taking hold first. */
function drags2(s, o, secs, inp) { let up = 0; run(s, secs, () => { up = Math.max(up, Math.abs(o.z - o.pz)); return Object.assign({ use: true }, inp); }); return { up }; }
test('letting go of E, a hop, a blow and a click let him go; a stone does not', () => {
  const on = (f, still) => { const s = flat(), p = s.player, o = lying(s, 45, 0, { hp: 1, maim: 1, mode: 'crawl' }); run(s, 0.6, { use: true }); assert.ok(p.drag); f(s); assert.equal(!!p.drag, !!still); assert.equal(!!o.dragged, !!still); return [s, o]; };
  on((s) => run(s, 1 / 60, {})); on((s) => { run(s, 1 / 60, { use: true, dodge: true }); assert.equal(s.player.state, 'dodge'); run(s, 0.6, { use: true }); }); on((s) => { WW.hurtPlayer(s, 5, null, {}); run(s, 0.3, { use: true }); }); on((s) => { WW.hurtPlayer(s, 2, null, { light: true }); run(s, 1 / 60, { use: true }); }, true); const [s, o] = on((s) => run(s, 0.3, (i) => ({ use: true, attack: i === 0 }))); assert.ok(s.seen.has('claw')); assert.equal(o.hp, 0, 'and the claw is for him');
  const t = flat(), q = t.player; lying(t, 45); run(t, 0.6, { use: true }); q.z = q.airFrom = 900; q.ground = false; run(t, 0.7, { use: true }); assert.ok(q.drag, 'in a short fall he keeps his hold'); run(t, 0.2, { use: true }); assert.equal(q.drag, null, 'but not in a long one');
});
test('off a ledge or a roof he pulls him over the edge after him, and let go of in the air he falls all the way', () => {
  for (const top of [25, 60, 140]) for (const alive of [false, true]) for (let cut = 40; cut <= 160; cut += 6) {
    const s = flat([{ x: 1900, y: 2000, hw: 100, hd: 100, top }]), p = s.player; Object.assign(p, { x: 1950, z: top, pz: top, heading: Math.PI }); const o = lying(s, -94, 0, Object.assign({ z: top }, alive ? { hp: 18, mode: 'down' } : {})); let gap = 0, above = 0, fall = 0; const say = 'ledge ' + top + (alive ? ', alive' : ', dead') + ', let go after ' + cut;
    run(s, cut / 60, (i) => { if (p.drag) { gap = Math.max(gap, o.z - p.z); if (o.z - p.z > 60) above++; } return { use: true, x: i > 16 ? 1 : 0, y: 0 }; }); assert.ok(p.drag, 'still has him, ' + say); assert.ok(gap <= Math.min(top, 125) && above <= 24, gap + ' above him, and far above for ' + above + ' steps, ' + say); run(s, 1.2, () => { fall = Math.max(fall, Math.abs(o.z - o.pz)); return {}; }); assert.equal(o.z, geo.floorAt(o.x, o.y, o.z), 'lies on something, ' + say); assert.ok(fall < 12, 'fell ' + fall + ' in a step, ' + say); if (cut === 160) assert.equal(o.z, 0, 'came down with him, ' + say);
  }
});
/* Up a house with somebody by the leg: E held all the way, Space held for `hold` seconds, and then on to the wall. */
const upWith = (top, more = {}) => { const s = flat([{ x: 2300, y: 2000, hw: 200, hd: 300, top, climb: true, ...more.part }]), p = s.player; p.might = more.might || 0; const o = lying(s, 45, 0, more.o), out = { s, p, o, jump: 0, tight: 0, up: 0, deep: 0 }; run(s, 0.5, { use: true }); assert.ok(p.drag, 'has the leg'); run(s, more.secs || 9, (i) => {
  if (i) { out.jump = Math.max(out.jump, hypot(o.x - o.px, o.y - o.py, o.z - o.pz)); if (p.drag && p.drag.borne && p.state !== 'free') { out.up++; out.tight = Math.max(out.tight, hypot(o.x - o.grip.x, o.y - o.grip.y, o.z + 8 - o.grip.z)); } if (o.z < top - 16) out.deep = Math.max(out.deep, Math.min(200 - Math.abs(o.x - 2300), 300 - Math.abs(o.y - 2000)) + o.r); }
  const on = p.ground && p.z > top - 5 && p.x > 2200; return { use: more.let === undefined || i < more.let * 60, jump: i < (more.hold || 0.8) * 60, x: on ? 0.0 : 1, y: 0 }; }); return out; };
test('with somebody by the leg he leaps and climbs onto a roof, pulls him up after him and goes on dragging there', () => {
  for (const [top, might] of [[150, 0], [300, 0], [420, 3]]) { const q = upWith(top, { might }), { s, p, o } = q, say = `roof at ${top}: he at ${p.z.toFixed(0)}, the body at ${o.z.toFixed(0)}, ${p.state}`; assert.ok(p.z >= top - 1 && p.ground, say); assert.ok(p.drag && !p.drag.borne && p.drag.id === o.id, 'still has him: ' + say); assert.ok(Math.abs(o.z - p.z) < 6, say); assert.ok(q.jump < 16, 'jumped ' + q.jump); assert.ok(q.tight < 64, 'let him hang ' + q.tight + ' away'); assert.ok(q.deep < 3, 'inside the wall by ' + q.deep); assert.equal(p.learnt.bear, 1);
    const x = o.x; run(s, 1.5, { use: true, x: 1, y: 0 }); assert.ok(p.drag && o.x > x + 60 && Math.abs(o.z - top) < 2, 'and drags him over the roof: ' + (o.x - x)); run(s, 0.5, {}); assert.ok(!p.drag && !o.held && !o.dragged && Math.abs(o.z - top) < 2, 'and leaves him there'); }
});
test('up a pitched roof with him, and over its ridge', () => { const q = upWith(200, { part: { roof: 'gable', rise: 160, a: Math.PI / 2, hw: 300, hd: 200 }, secs: 8 }), { s, p, o } = q; assert.ok(p.drag && p.z > 195, 'up there with him: ' + p.z + ' ' + p.state); let far = 0; run(s, 5, () => { far = Math.max(far, hypot(o.x - p.x, o.y - p.y, o.z - p.z)); return { use: true, x: p.x < 2400 ? 1 : 0, y: 0 }; }); assert.ok(p.drag && p.x > 2330, 'over the ridge: ' + p.x); assert.ok(far < 90, 'he stays with him: ' + far); assert.ok(Math.abs(o.z - geo.floorAt(o.x, o.y, o.z + 10)) < 6, 'and lies on the tiles'); });
test('nobody in the street sees who lies up there, only whoever is up there too', () => { const { s, o } = upWith(300); run(s, 0.5, {}); assert.equal(o.z, 300); for (const [x, y] of [[2050, 2000], [1900, 2100], [2000, 1900]]) assert.ok(!geo.sees(x, y, 62, o.x, o.y, o.z + 16), 'seen from ' + x); assert.ok(geo.sees(o.x + 120, o.y, 362, o.x, o.y, o.z + 16)); });
test('whoever lets go on the way lets him fall, and a guard who lives is too heavy for that', () => {
  const q = upWith(420, { let: 2.2, secs: 5 }); assert.ok(!q.p.drag && !q.o.held && !q.o.dragged); assert.equal(q.o.z, 0, 'he lies in the street'); assert.ok(q.up > 10, 'after he was on the wall with him');
  const u = flat(), p = u.player; guard(u, 45, 0, { mode: 'down', stagger: 1.5 }); run(u, 0.5, { use: true }); assert.ok(p.drag); run(u, 0.5, { use: true, jump: true }); assert.ok(p.ground && !(p.drag && p.drag.borne), 'not with a guard who lives');
});
test('the living scream while they are dragged, slow him down and stay down; a guard kicks himself free', () => {
  const s = flat(), p = s.player, o = lying(s, 45, 0, { hp: 9, mode: 'down' }); let loud = 0; run(s, 5, (i) => { for (const n of s.noises) if (n.kind === 'scream') loud = Math.max(loud, n.r); return { use: true, x: i > 20 ? 1 : 0, y: 0 }; }); assert.ok(p.drag); assert.equal(o.mode, 'down'); assert.equal(o.hp, 9); assert.ok(loud > 400, 'heard ' + loud); const n = events(s, 'scream').length + events(s, 'plea').length; assert.ok(n >= 3 && n <= 5, n + ' screams'); const alive = p.x;
  const t = flat(); lying(t, 45); run(t, 5, (i) => ({ use: true, x: i > 20 ? 1 : 0, y: 0 })); assert.ok(t.player.x > alive + 40, 'the dead do not pull'); assert.equal(events(t, 'scream').length, 0);
  const u = flat(), g = guard(u, 45, 0, { mode: 'down', stagger: 1.5 }); let end = 0; run(u, 7, (i) => { if (u.player.drag) end = i / 60; return { use: true }; }); assert.ok(end > 4 && end < 5.2, 'free after ' + end); assert.ok(!g.held && g.hp === g.max);
});
test('let go of in a hiding place he is pushed right in, and stays there unseen', () => {
  const s = flat(), p = s.player, o = lying(s, 45); geo.world.hides.push({ x: 2260, y: 2000, r: 50, kind: 'hay' }); run(s, 0.3, { use: true }); assert.equal(s.tip.text, 'Hide them in the hay'); for (let i = 0; i < 400 && hypot(o.x - 2260, o.y - 2000) > 42; i++) run(s, 1 / 60, { use: true, x: 1, y: 0 }); run(s, 0.05, { use: true }); assert.equal(s.tip.text, 'Let go to hide them'); assert.ok(!o.stash); run(s, 1, {}); assert.equal(o.stash, 1); assert.ok(hypot(o.x - 2260, o.y - 2000) < 14, 'right in it'); assert.ok(s.far <= 800 / 60 + 0.01);
  p.x = o.x + 40; p.y = o.y; run(s, 0.5, { use: true }); assert.ok(p.drag); assert.ok(!o.stash, 'out again'); run(s, 0.5, {}); assert.equal(o.stash, 1);
  const t = flat(), q = lying(t, 45, 0, { hp: 9, mode: 'down' }); geo.world.hides.push({ x: 2045, y: 2000, r: 50, kind: 'hay' }); run(t, 0.5, { use: true }); run(t, 0.5, {}); assert.ok(!q.stash, 'the living are not hidden');
  const u = flat(), c = lying(u, 45); geo.world.hides.push({ x: 2045, y: 2000, r: 50, kind: 'hay', cart: 3 }); run(u, 0.5, { use: true }); run(u, 0.5, {}); assert.ok(!c.stash, 'a cart drives away');
});
test('close beside a hiding place he swings round with the leg in his jaws and slings him in; made to let go there, he does not', () => {
  for (const kind of ['hay', 'bush']) { const s = flat(), p = s.player, o = lying(s, 45); geo.world.hides.push({ x: 1880, y: 2000, r: 50, kind }); run(s, 0.4, { use: true }); assert.equal(s.tip.text, kind === 'hay' ? 'Hide them in the hay' : 'Hide them in the bushes'); for (let i = 0; i < 300 && s.tip.text !== 'Let go to hide them'; i++) run(s, 1 / 60, { use: true, x: -1, y: 0 }); assert.ok(hypot(o.x - 1880, o.y - 2000) > 60, 'he is not in it yet'); let up = 0, jump = 0, turn = 0, h = p.heading, near = 99, leg = 0, held = 0; run(s, 1.1, (i) => { if (i) { up = Math.max(up, o.z); jump = Math.max(jump, hypot(o.x - o.px, o.y - o.py)); turn = Math.max(turn, Math.abs(WW.m.wrap(p.heading - h))); if (p.drag) { held++; near = Math.min(near, between(o, p)); leg = Math.max(leg, between(o, o.grip)); if (held > 3) assert.equal(s.tip, null); } } h = p.heading; return {}; }); assert.ok(s.seen.has('throw')); assert.ok(held > 20 && held < 40, 'swings for ' + held); assert.ok(near > p.r + o.r + 8, 'through him ' + near); assert.ok(leg < 48, 'the leg ' + leg); assert.ok(Math.abs(p.heading) > 2.6, 'faces the place'); assert.ok(up > 20 && up < 60, 'over an arc ' + up); assert.ok(jump < 9, 'jumped ' + jump); assert.ok(turn < 0.25, 'snapped round ' + turn); assert.equal(o.z, 0); assert.ok(hypot(o.x - 1880, o.y - 2000) < 14); assert.deepEqual([o.stash, !!o.sunk], [1, kind === 'hay']); assert.equal(events(s, 'letgo')[0].hidden, true); }
  const s = flat(), o = lying(s, 45); geo.world.hides.push({ x: 1880, y: 2000, r: 50, kind: 'hay' }); run(s, 0.4, { use: true }); for (let i = 0; i < 300 && s.tip.text !== 'Let go to hide them'; i++) run(s, 1 / 60, { use: true, x: -1, y: 0 }); run(s, 1, (i) => ({ use: true, dodge: i === 0, x: 0, y: 1 })); assert.ok(!o.stash && !s.player.drag);
  const t = flat([{ x: 1950, y: 2000, hw: 4, hd: 300, top: 300 }]), q = lying(t, -36); geo.world.hides.push({ x: 1880, y: 2000, r: 60, kind: 'bush' }); run(t, 0.4, { use: true }); assert.ok(t.player.drag); run(t, 0.5, {}); assert.ok(!q.stash, 'not through a wall');
});
test('backing right up against the hay is near enough, and the hint says so before', () => {
  for (const y of [0, 25]) { const s = flat([{ x: 1800, y: 2000, hw: 46, hd: 46, top: 44 }]), p = s.player, o = lying(s, 55); geo.world.hides.push({ x: 1800, y: 2000 + y, r: 60, kind: 'hay' }); run(s, 0.4, { use: true }); assert.ok(p.drag); assert.equal(s.tip.text, 'Hide them in the hay'); let still = 0; for (let i = 0; i < 400 && still < 5; i++) { run(s, 1 / 60, { use: true, x: -1, y: 0 }); still = p.x === p.px ? still + 1 : 0; } assert.equal(still, 5, 'stopped by it'); assert.equal(s.tip.text, 'Let go to hide them'); run(s, 1.2, {}); assert.equal(o.stash, 1); assert.ok(hypot(o.x - 1800, o.y - 2000 - y) < 20 && s.far <= 800 / 60 + 0.01); }
});
test('the dead are not cleared away out of his jaws', () => { const s = flat(), o = lying(s, 45, 0, { t: 78 }); drags(s, o, 5, { x: 1, y: 0 }); assert.ok(s.player.drag && o.t < 25, 'dead for ' + o.t); });
test('dragging leaves small faint marks now and then, and no more', () => { const s = flat(), o = lying(s, 45); drags(s, o, 5, { x: 1, y: 0 }); const n = s.stains.length, d = s.player.drag.gone; assert.ok(n >= 3 && n <= d / 40, n + ' marks over ' + d); for (const m of s.stains) assert.ok(m.r <= 6 && m.a < 0.5 && m.t <= 30); });
test('E on somebody he carries: a tap eats him, holding puts him down and drags him', () => {
  for (const hold of [false, true]) { const s = flat(), p = s.player, o = person(s, 30); run(s, 0.4, (i) => ({ use: i < 2 })); assert.ok(p.hold && p.hold.id === o.id, 'in his grip'); run(s, 0.3, (i) => ({ use: hold || i < 3 })); assert.equal(p.hold, null); assert.equal(!!p.drag, hold); assert.equal(!!p.eat, !hold); assert.equal(o.hp > 0, hold); assert.equal(o.z, 0); }
});
test('the hints teach one new thing at a time', () => {
  const s = flat(), p = s.player; let o = lying(s, 45); run(s, 0.1, {}); assert.equal(s.tip.text, 'E to eat'); run(s, 10, (i) => ({ use: i < 4 })); assert.equal(o.done, 1); s.people = []; o = lying(s, p.x - 2000 + 45); run(s, 0.1, {}); assert.deepEqual(s.tip, { key: 'Hold E', text: 'Hold E: drag them', act: 'drag' }); run(s, 0.5, { use: true }); assert.equal(s.tip.text, 'Let go to drop them'); run(s, 1, { use: true }); assert.equal(s.tip, null); run(s, 0.1, {}); assert.equal(s.tip.text, 'E to eat', 'both are known now');
  const t = flat(), tips = []; for (let i = 0; i < 5; i++) { person(t, t.player.x - 2000 + 60); run(t, 0.6, (j) => ({ heavy: j === 0 })); tips.push(t.tip.text); run(t, 2.5, {}); t.people = []; } assert.deepEqual(tips, [...Array(3).fill('Hold the bite: shake them'), 'E to eat them', 'E to eat them']);
});
test('a slam off a roof lands before it is over', () => {
  const s = flat(), p = s.player; run(s, 2.15, (i) => ({ claw: true, attack: i === 0 })); p.z = p.airFrom = 500; p.ground = false; p.vz = 0; const g = guard(s, 100); p.state = 'free'; run(s, 1 / 60, { claw: true }); assert.equal(p.level, 0, 'no charge in the air'); p.z = 0; p.ground = true; run(s, 0.02, {}); run(s, 2.15, (i) => ({ claw: true, attack: i === 0 })); run(s, 2 / 60, {}); assert.equal(p.attack.k, 'slam'); p.z = 600; s.log = []; run(s, 2.5, {}); assert.equal(events(s, 'slam').length, 1); done(s, 'slam');
});
test('what he carries at the jaws never ends up inside a wall', () => {
  const s = flat([{ x: 2100, y: 2000, hw: 4, hd: 600, top: 300 }]), o = person(s, 70); run(s, 0.6, (i) => ({ heavy: i === 0 })); assert.ok(o.bitten && o.x <= 2096 - o.r + 0.01, 'at ' + o.x);
});
test('the state is plain data in the middle of anything, and goes on the same from a copy', () => {
  const s = flat(); guard(s, 200); person(s, -300); person(s, 90).id = 999; const inp = (i) => ({ claw: i < 100, attack: i === 0, heavy: i === 180 || i === 400, use: i > 440 && i < 640, x: i > 560 && i < 660 ? 1 : 0, y: 0 }); run(s, 0, {}); let copy = null; for (let i = 0; i < 680; i++) { if (i % 40 === 20) { const q = JSON.parse(JSON.stringify(s)); delete q.seen; copy = JSON.parse(JSON.stringify(q)); step(s, inp(i)); sim.step(copy, Object.assign({ aim: 0 }, inp(i))); assert.deepEqual(JSON.parse(JSON.stringify(copy.player)), JSON.parse(JSON.stringify(s.player)), 'step ' + i); } else step(s, inp(i)); }
});
// ---- What thread a found while it wrote the morning ----------------------------------
test('nobody turns on a child: no blow looks for him, no hold takes him and nobody runs him over', () => {
  const s = flat(), o = person(s, 50); o.look = 'child'; o.hp = o.max = 18; tap(s, 0.6); assert.equal(o.hp, 18); assert.equal(s.player.attack, null); assert.equal(hits(s, o).length, 0); run(s, 0.6, (i) => ({ use: i < 20 })); assert.ok(!s.player.hold && !s.player.drag && !o.held);
  const q = flat(), c = person(q, 300); c.look = 'child'; run(q, 1.4, { x: 1, y: 0, run: true }); assert.equal(events(q, 'bowl').length, 0); assert.equal(c.hp, 18); assert.ok(q.player.x > 2300, 'he ran past');
});
test('a body eaten empty does not take E from the man beside it', () => {
  const s = flat(), empty = person(s, 34), o = person(s, 40); Object.assign(empty, { hp: 0, mode: 'dead', done: true, eaten: 1 }); run(s, 0.5, (i) => ({ use: i < 2 })); assert.ok(s.player.hold && s.player.hold.id === o.id || s.player.eat && s.player.eat.id === o.id, 'he goes for the living one');
});
test('whoever is bitten to death stands in the list as bitten', () => { const s = flat(), o = person(s, 50); bite(s, 3); assert.ok(o.hp <= 0); assert.deepEqual(s.dead.filter((d) => d.id === o.id).map((d) => d.how), ['bite']); });
test('a drop from high up kills the one under him and not everybody round about', () => {
  const s = flat(), p = s.player, l = [guard(s, 30, 0), guard(s, 45, 24), guard(s, 45, -24)]; p.z = p.airFrom = 260; p.ground = false; tap(s, 1.3); assert.equal(hits(s).length, 3, 'all three are hit'); assert.deepEqual(l.map((g) => g.hp <= 0).sort(), [false, false, true], l.map((g) => g.hp).join());
});
test('let go of over an edge he falls, and is not at the bottom at once', () => {
  const s = flat([{ x: 1900, y: 2000, hw: 120, hd: 200, top: 200 }]), p = s.player, o = person(s, 60); p.x = p.px = 2010; p.z = p.pz = 200; o.z = o.pz = 200; o.x = o.px = 2035; run(s, 0.1, {}); assert.ok(p.z > 190, 'he stands up there: ' + p.z); let most = 0, z = o.z; run(s, 3, (i) => { most = Math.max(most, z - o.z); z = o.z; return { heavy: i === 0 }; }); assert.ok(most < 30, 'at most so much in one step: ' + most);
});
test('the one he follows does not die by accident: neither under his landing nor by the E that would hold them', () => {
  for (const mine of [true, false]) {
    const s = flat(), p = s.player, o = person(s, 22); if (mine) s.lead = { id: o.id }; p.z = p.airFrom = 200; p.ground = false; run(s, 1.2, {}); assert.equal(o.hp > 0, mine, 'landed beside them: ' + o.hp);
    const q = flat(), l = person(q, 34); Object.assign(l, { mode: 'down', t: 0 }); if (mine) q.lead = { id: l.id }; run(q, 0.4, (i) => ({ use: i < 2 })); assert.equal(!!q.player.hold || !!q.player.pin, mine, 'E at one who lies there: ' + JSON.stringify([q.player.hold, q.player.eat])); if (mine) assert.ok(l.hp > 0);
  }
});
