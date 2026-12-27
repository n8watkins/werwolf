const test = require('node:test'), assert = require('node:assert'), B = require('./guards.bots.js'), { geo, sim } = WW, { hypot, atan2, cos, sin, PI, abs, max, min } = Math, G = WW.GUARD;
const run = (s, secs, inp, log) => { for (let i = 0; i < secs * 60 && !s.over; i++) { s.player.hunger = 0; sim.step(s, typeof inp === 'function' ? inp(i / 60, s) : inp || {}); if (log) for (const f of s.fx) log.push(f.k); } return s; };
const put = (o, x, y, z, a) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = z || 0; if (a !== undefined) o.heading = a; };
const has = (log, ...k) => k.forEach((n) => assert.ok(log.includes(n), n + ' in ' + [...new Set(log)].join(' ')));
/* One guard awake d away to the east of you in an open street, turned to you, who will not strike for a while. */
const face = (kind, d, o) => { const s = B.arena(4, [kind || 'bill'], { r: d || 60, a: 0, ...o }), g = s.guards[0], p = s.player; put(p, 8600, 6005, 0, 0); put(g, 8600 + (d || 60), 6005, 0, PI); g.rest = 9; g.last = { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, t: 0 }; return [s, g, p]; };
/* Straight harm, as a claw or a bite would do it, from where the player stands. */
const claw = (s, g, n, o) => { s.player.attack = { k: 'claw', n: 0, t: 0 }; s.fx.length = 0; WW.hurt(s, g, n || 22, o || {}); s.player.attack = null; return s.fx.map((f) => f.k); };

test('a guard stops nothing before it has been seen for a moment, then claws ring on it and wear it down', () => {
  const [s, g] = face('bill'); g.block = 1; g.set = 0; const hp = g.hp; has(claw(s, g), 'hit'); assert.ok(g.hp < hp, 'too early to stop anything'); g.hp = hp; g.stagger = 0; g.poise = 0; g.open = 0;
  g.block = 1; g.set = 0.3; let n = 0, l; do { l = claw(s, g); n++; } while (l.includes('clang') && n < 20); assert.equal(n, Math.ceil(100 / G.bill.wear)); has(l, 'broken'); assert.ok(g.open > 1 && g.ripe > 3 && g.hp > hp - 40);
});
test('a heavy blow breaks a guard at once, and from the side it is no use to him', () => {
  const [s, g, p] = face('captain'); g.block = 1; g.set = 1; has(claw(s, g, 40, { heavy: true }), 'broken', 'hit'); assert.ok(g.open > 1);
  const [s2, g2, p2] = face('captain'); g2.block = 1; g2.set = 1; put(p2, g2.x, g2.y + 60); const l = claw(s2, g2); has(l, 'flanked', 'stagger'); assert.ok(!l.includes('clang') && g2.open > 0 && g2.stagger > 0.8 && !(g2.block > 0));
});
test('harm adds up until he stumbles back wide open, and he forgets it when you wait', () => {
  const [s, g] = face('bill', 60), x = g.x; let l = claw(s, g, 46); assert.ok(!l.includes('stagger')); g.stagger = 0; l = claw(s, g, 46); has(l, 'stagger'); let most = 0, act = 0; run(s, 0.3, () => { most = max(most, g.reel); act = max(act, g.reelOf); return {}; });
  assert.ok(most > 0.6 && act >= most && g.open > 0, most + ' of ' + act); assert.ok(g.x > x + 15, 'back ' + (g.x - x)); run(s, 1, () => { g.rest = 9; return {}; }); assert.equal(g.reel, 0); assert.equal(g.mode, 'chase');
  const [s2, g2, p2] = face('bill', 60); claw(s2, g2, 46); put(p2, p2.x - 200, p2.y); run(s2, 2.2, () => { g2.rest = 9; put(p2, 8400, 6005); return {}; }); put(p2, g2.x - 60, g2.y); g2.stagger = 0; g2.block = 0; g2.mode = 'chase'; assert.ok(!claw(s2, g2, 46).includes('stagger'));
});
test('a planted bill throws back a sprint and a pounce from the front, not one from the side', () => {
  const go = (inp, turn) => { const [s, g, p] = face('bill', 430), log = []; let act = 0, up = 0, x = 0; run(s, 2.2, (t) => { g.rest = 9; if (turn && g.act === 'brace') g.heading = turn; if (g.act === 'brace' && !log.includes('braced')) { act++; up = g.block; } return log.includes('braced') || t > 2 ? {} : inp(t, g, p, s); }, log); return { log, act, up, g, p }; };
  const a = go(() => ({ x: 1, y: 0, run: true })); has(a.log, 'braced', 'hurt'); assert.ok(a.act > 12 && a.up > 0, 'seen for ' + a.act + ' steps'); assert.ok(a.p.x < a.g.x - 60 && a.g.hp === a.g.max && a.g.mode !== 'down');
  const b = go((t, g, p) => ({ x: 1, y: 0, run: true, aim: 0, attack: p.speed > 320 && g.x - p.x < 230 && g.x - p.x > 100 && p.ground })); has(b.log, 'swing', 'braced'); assert.equal(b.g.hp, b.g.max);
  const c = go(() => ({ x: 1, y: 0, run: true }), PI / 2); assert.ok(!c.log.includes('braced') && c.log.includes('bowl'), 'he looked the other way');
});
test('a healthy man bitten by surprise tears himself free, a weak, thrown or broken one is eaten', () => {
  for (const [name, set, eaten] of [['healthy', () => {}, false], ['weak', (g) => { g.hp = g.max * 0.38; }, true], ['thrown', (g) => { g.ripe = 4; }, true]]) {
    for (const how of ['down', 'open']) { const [s, g, p] = face('bill', 46), log = []; set(g); if (how === 'down') { g.mode = 'down'; g.stagger = 1.9; } else g.stagger = g.open = 1.6; const hp = g.hp; if (how === 'down') { run(s, 0.05, { aim: 0 }); assert.equal(!!(s.tip && s.tip.text === 'E to eat'), eaten, name + ' the word on the screen'); assert.equal(WW.fight.helpless(g), eaten); }
      run(s, 2.6, (t) => ({ heavy: t < 0.02, aim: 0 }), log); if (eaten) assert.ok(g.hp <= 0, name + ' ' + how); else { has(log, 'torn'); assert.ok(g.hp > 0 && g.hp < hp - 45 && !g.held, name + ' ' + how + ' ' + g.hp); } }
  }
  const [s, g, p] = face('captain', 60), log = []; run(s, 1.2, () => ({ heavy: !p.attack && !p.hold && !log.includes('grabbed'), aim: 0, use: !!p.hold && p.hold.t > 0.25 && !s.prev.use }), log); has(log, 'grabbed', 'torn'); assert.ok(g.hp > 0 && !p.hold && !g.held);
});
test('the captain cuts back when he parries, and you can see it coming', () => {
  const [s, g, p] = face('captain', 60), log = []; g.block = 2; g.set = 1; let at = 0, full = 0; run(s, 1.6, (t) => { if (g.mode === 'attack' && !at) { at = t; full = g.full; } return { attack: t < 0.02, aim: 0 }; }, log); has(log, 'clang', 'windup'); assert.ok(at > 0 && at < 0.5, 'at once: ' + at); assert.ok(full >= 0.45 && full < 0.6, 'after ' + full);
  const [s2, g2] = face('bill', 60), log2 = []; g2.block = 1; g2.set = 1; run(s2, 0.7, (t) => { g2.rest = max(g2.rest, 1); return { attack: t < 0.02, aim: 0 }; }, log2); has(log2, 'clang'); assert.ok(!log2.includes('windup'), 'a bill man does not');
});
test('a thrown man bowls over whoever he hits, walls hurt him, a high fall and the river kill him', () => {
  const s = B.arena(4, ['bill', 'bill', 'bill', 'bill'], { r: 100, a: 0 }), l = s.guards; put(s.player, 8600, 6005); l.forEach((g, i) => { put(g, 8800 + i * 45, 6005 + (i % 2) * 8, 0, PI); g.rest = 9; g.mode = 'patrol'; g.aware = 0; }); const o = l[0], log = []; o.mode = 'down'; o.z = 30; o.air = { vx: 620, vy: 0, vz: 120, from: 30, own: 1 }; run(s, 1, {}, log); has(log, 'crash', 'thud');
  assert.ok(l.slice(1).filter((g) => g.hp < g.max).length >= 2, 'hit ' + l.map((g) => g.hp | 0)); assert.ok(o.hp < o.max - 15 && o.ripe > 0);
  const [s2, a] = face('captain', 60), h = geo.world.houses.find((q) => q.floors === 2 && q.x > 7000 && q.y > 3000); a.mode = 'down'; put(a, h.door[0] + h.out[0] * 70, h.door[1] + h.out[1] * 70, 30); a.air = { vx: -h.out[0] * 700, vy: -h.out[1] * 700, vz: 60, from: 30, own: 1 }; const hp = a.hp; run(s2, 1); assert.ok(a.hp <= hp - 45, 'wall ' + (hp - a.hp));
  const [s3, b] = face('captain', 60); b.mode = 'down'; put(b, 8600, 6100, 330); b.air = { vx: 40, vy: 0, vz: 0, from: 330, own: 1 }; run(s3, 2); assert.ok(b.hp <= 0, 'a fall of 8 metres'); const [s4, c] = face('captain', 60), log4 = []; c.mode = 'down'; put(c, 9500, 10960, 20); c.air = { vx: 0, vy: 200, vz: 60, from: 20, own: 1 }; run(s4, 2, {}, log4); assert.ok(c.hp <= 0); has(log4, 'splash');
});
test('they jump aside when a man comes flying, and whoever stands elsewhere does not', () => {
  const s = B.arena(4, ['bill', 'bill', 'bill'], { r: 100, a: 0 }), p = s.player, [a, b, c] = s.guards, log = []; put(p, 8600, 6005, 0, 0); put(a, 8644, 6005, 0, 0); put(b, 8880, 6045, 0, PI); put(c, 8600, 5800, 0, PI / 2); a.mode = 'post'; a.post = [a.x, a.y, 0]; a.aware = 0; a.last = null; let dive = 0, other = 0, y = 0;
  run(s, 0.9, (t) => { for (const g of [b, c]) { g.rest = 9; g.press = 0; if (t < 0.4) { put(g, g === b ? 8880 : 8600, g === b ? 6045 : 5800); y = b.y; } } dive = max(dive, b.dive || 0); other = max(other, c.dive || 0); return { use: t < 0.02, attack: t > 0.4 && t < 0.42, aim: 0 }; }, log); has(log, 'grabbed', 'throw'); assert.ok(dive > 0.3 && b.y > y + 25, 'aside ' + (b.y - y) + ' ' + dive); assert.equal(other, 0);
});
test('a man knocked down gets up over the last half second, and a mate stands before him meanwhile', () => {
  const s = B.arena(4, ['bill', 'bill', 'bill'], { r: 100, a: 0 }), p = s.player, [a, b, c] = s.guards; put(p, 8600, 6005, 0, 0); put(a, 8700, 6005, 0, PI); put(b, 8790, 6060, 0, PI); put(c, 8400, 5900, 0, 0); for (const g of s.guards) { g.rest = 9; g.last = { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, t: 0 }; } a.mode = 'down'; a.stagger = 1.9;
  const rise = []; let cover = 0, between = 0; run(s, 2.2, () => { if (a.mode === 'down') rise.push(a.rise || 0); for (const g of [b, c]) { g.rest = 9; g.press = 0; if (g.act === 'cover') { cover++; if (g.d < a.d && g.block > 0) between++; } } return {}; });
  const up = rise.filter((v) => v > 0); assert.ok(up.length >= 26 && up.length <= 32, up.length + ' steps'); assert.ok(up.every((v, i) => !i || v >= up[i - 1]) && up[up.length - 1] > 0.9 && rise[10] === 0); assert.equal(a.rise, 0); assert.equal(a.mode, 'chase'); assert.ok(cover > 50 && between > 30, cover + ' ' + between);
});
test('clicking does not save you: a claw stops his blow once, not twice in a row', () => { const [s, g, p] = face('bill', 60), log = []; g.mode = 'attack'; g.wind = g.full = 0.55; g.move = 'swing'; claw(s, g, 22); assert.ok(g.mode === 'chase' && !g.wind && g.firm > 1, 'the first one stops him'); g.stagger = 0; g.mode = 'attack'; g.wind = g.full = 0.55; claw(s, g, 22); assert.ok(g.mode === 'attack' && g.wind > 0.5, 'the second one does not'); claw(s, g, 60, { heavy: true }); assert.notEqual(g.mode, 'attack', 'a bite does'); void p; void log; });

// ---- Townspeople and meals
/* One of the townspeople d east of you, in the open street, with nobody else about. */
const folk = (d) => { const s = B.arena(4, [], {}), o = sim.newGame(4, { form: 'wolf' }).people.find((q) => q.mode !== 'in'), p = s.player; put(p, 8600, 6005, 0, 0); put(o, 8600 + (d || 50), 6005, 0, 0); Object.assign(o, { mode: 'walk', t: 0, maim: 0, eaten: 0 }); s.people = [o]; return [s, o, p]; };
test('the first claw never kills one of the townspeople: he goes down and cries out, the second blow finishes him', () => {
  const [s, o] = folk(); let l = claw(s, o, 60); has(l, 'hit', 'down', 'maim'); assert.ok(!l.includes('kill')); assert.deepEqual([o.hp, o.maim, o.mode], [1, 1, 'down']); l = claw(s, o, 22); has(l, 'kill'); assert.equal(o.mode, 'dead');
});
test('whatever would have thrown him flat still kills at once, and so do a bite and a fall', () => {
  for (const q of [{ heavy: true }, { heavy: true, down: true }, { fall: true, raw: true }]) { const [s, o] = folk(); claw(s, o, 60, q); assert.equal(o.mode, 'dead', JSON.stringify(q)); } const [s, o] = folk(), log = []; run(s, 2.6, (t) => ({ heavy: t === 0 }), log); has(log, 'chomp', 'kill'); assert.ok(o.hp <= 0 && !o.maim);
});
test('somebody who lies there wounded can be eaten where he lies', () => { const [s, o, p] = folk(); claw(s, o); assert.ok(WW.fight.helpless(o)); o.mode = 'crawl'; assert.ok(WW.fight.helpless(o)); o.mode = 'down'; run(s, 0.1, { use: true }); run(s, 0.1, {}); /* a tap: holding it would drag him */ assert.ok(p.eat && p.eat.id === o.id); assert.equal(o.mode, 'dead'); });
test('a claw finishes whoever lies there already, hurt or only knocked over', () => { const [s, o] = folk(); o.mode = 'down'; const l = claw(s, o, 22); has(l, 'kill'); assert.equal(o.hp, 0); });
test('a meal takes about 3 seconds for a person, 1.2 for a small animal and 5 for a great one', () => {
  const T = (q) => WW.fight.meal(q).total; assert.deepEqual([T({ group: 'person', r: 10 }), T({ group: 'guard', r: 11 }), T({ group: 'animal', r: 6 }), T({ group: 'boss', r: 30 })], [3, 3, 1.2, 5]); assert.ok(T({ group: 'animal', r: 14 }) > 1.2 && T({ group: 'animal', r: 14 }) < 3);
  const [s, o, p] = folk(); o.hp = 0; o.mode = 'dead'; run(s, 0.05, { use: true }); assert.ok(p.eat); let t = 0; const size = p.growth; while (p.eat && t < 9) { sim.step(s, {}); t += 1 / 60; } assert.ok(abs(t - 3) < 0.1, 'took ' + t); assert.equal(o.mode, 'gone'); assert.ok(p.growth > size);
});
test('a meal that was broken off goes on where it stopped', () => {
  const [s, o, p] = folk(); o.hp = 0; o.mode = 'dead'; run(s, 0.05, { use: true }); run(s, 1.5, {}); run(s, 0.1, { x: -1, y: 0 }); assert.equal(p.eat, null); const had = o.eaten; assert.ok(had > 0.45 && had < 0.6, 'eaten ' + had); assert.equal(o.mode, 'dead'); assert.equal(p.growth, 0, 'and a broken-off meal gives nothing yet');
  run(s, 0.5, {}); assert.equal(o.eaten, had, 'nothing goes by itself'); put(p, o.x - 40, o.y, 0, 0); run(s, 0.05, { use: true }); assert.ok(p.eat && p.eat.t / p.eat.total >= had); let t = 0; while (p.eat && t < 9) { sim.step(s, {}); t += 1 / 60; } assert.ok(t < 3 * (1 - had) + 0.1, 'the rest took ' + t); assert.equal(o.mode, 'gone');
});
test('a direction still held when a meal begins does not end it at once, but it does after a quarter of a second', () => { const [s, o, p] = folk(); o.hp = 0; o.mode = 'dead'; o.eaten = 0.5; run(s, 0.05, { use: true }); assert.ok(p.eat); run(s, 0.12, { x: 1, y: 0 }); assert.ok(p.eat, 'still at it'); run(s, 0.2, { x: 1, y: 0 }); assert.equal(p.eat, null); });
test('a dodge ends a meal at once, a direction still held only after a quarter of a second', () => { for (const [inp, n] of [[{ dodge: true, x: 0, y: 1 }, 2], [{ x: 0, y: 1 }, 15]]) { const [s, o, p] = folk(40); o.hp = 0; o.mode = 'dead'; o.t = 0; p.eat = WW.fight.meal(o); let i = 0; while (p.eat && i < 60) { sim.step(s, inp); i++; } assert.ok(i >= n - 1 && i <= n + 2, JSON.stringify(inp) + ' after ' + i + ' steps'); assert.ok(o.eaten < 0.2 && o.mode === 'dead', 'the rest is left'); } });
/* E takes hold of him, E again is the meal. */
const holdThenEat = (kind, seed, un) => { const s = B.arena(seed, [kind], { r: 44, a: 0, calm: un }), g = s.guards[0], p = s.player, l = []; put(p, 8600, 6005, 0, 0); put(g, 8644, 6005, 0, un ? 0 : PI); if (un) { g.mode = 'post'; g.post = [g.x, g.y, 0]; g.aware = 0; } else { g.rest = 3; g.last = { x: p.x, y: p.y, z: 0, vx: 0, vy: 0, t: 0 }; }
  let glued = 0; const step = (inp) => { p.hunger = 0; sim.step(s, Object.assign({ aim: 0 }, inp)); for (const f of s.fx) l.push(f.k); if (p.eat && p.eat.id === g.id && g.hp > 0 && (g.mode === 'chase' || g.mode === 'attack')) glued++; };
  if (un) step({ use: true }); else for (let i = 0; i < 40 && !p.hold; i++) step({ heavy: i < 1 }); const held = !!p.hold; for (let i = 0; i < 90 && p.hold && (p.attack || p.hold.t < 0.25); i++) step(); for (let i = 0; i < 260 && g.mode !== 'gone' && !(l.includes('torn') && i > 60); i++) step({ use: i < 4 }); return { held, torn: l.includes('torn'), eaten: g.mode === 'gone', glued: glued / 60 }; };
test('a guard who never saw you is taken and eaten in silence; one who tears himself loose is no meal any more', () => {
  let loose = 0; for (const kind of ['bill', 'bow', 'lantern', 'captain']) for (const seed of [1, 2, 3]) { const r = holdThenEat(kind, seed, true); assert.ok(r.held && r.eaten && !r.torn, kind + ' unaware ' + JSON.stringify(r)); const q = holdThenEat(kind, seed, false); if (q.torn) loose++; assert.ok(q.glued < 0.1, kind + ' stuck to a living guard for ' + q.glued); } assert.ok(loose > 5, 'torn loose ' + loose);
});
test('a body is not cleared away while he eats it, however long it has lain there', () => {
  const [s, o, p] = folk(); o.hp = 0; o.mode = 'dead'; o.t = 99; run(s, 0.05, { use: true }); assert.ok(p.eat); let t = 0; while (p.eat && t < 9) { sim.step(s, {}); t += 1 / 60; } assert.ok(o.eaten >= 1, 'eaten ' + o.eaten); assert.ok(p.growth > 0, 'and it fed him');
});
