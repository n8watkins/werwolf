/* Hunger, rage, the great bell and the diary of the night.
 * node tests/night.test.js bots [nights] [seed0] [skill] [tough] : whole nights by scripted players of three skills, as a table to set the numbers by. */
if (!globalThis.WW || !WW.mod || !WW.mod.night) for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require('../js/' + f + '.js');
const { geo, sim } = WW; if (!geo.world || !geo.world.houses) WW.buildWorld(7); const W = geo.world, { hypot, abs, atan2, cos, sin, min, max, PI } = Math, { runner } = require('./guards.bots.js');

/* duck: how often a blow is dodged. want: how hungry it is before it goes for food on purpose. eats: how often it stays to eat what it killed. dawdle: seconds of standing about after each thing done.
 * walk: the share of the way it walks. brave: how many guards it stands up to. flee: the share of health at which it runs. boss: goes for the great ones once it has grown. hand: seconds between two clicks. dares: this hungry it eats even with guards behind it. */
const SKILL = {
  careless: { duck: 0.25, want: 62, eats: 0.6, dawdle: 9, walk: 0.7, brave: 1, flee: 0.3, boss: false, hand: 0.6, dares: 101 },
  middling: { duck: 0.55, want: 45, eats: 0.85, dawdle: 4, walk: 0.35, brave: 2, flee: 0.45, boss: false, hand: 0.38, dares: 75 },
  good: { duck: 0.85, want: 0, eats: 1, dawdle: 0.8, walk: 0, brave: 3, flee: 0.5, boss: true, hand: 0.25, dares: 50 },
};
function hunter(kind, seed) {
  const K = SKILL[kind], R = WW.dice(seed * 97 + 13); let way = null, wt = 0, goal = null, idle = 2, will = {}, left = new Set(), slow = false, cool = 0, turn = 1, stuck = 0, lx = 0, ly = 0, n = 0, hung = 0, off = 0; const say = { boss: 0 };
  /* Along the streets to a point, straight there when nothing is between. */
  const go = (s, x, y, run) => { const p = s.player, inp = {}; wt -= 1 / 60; if (n % 60 === 0) { stuck = hypot(p.x - lx, p.y - ly) < 30 ? stuck + 1 : 0; lx = p.x; ly = p.y; } if (p.state !== 'free' && p.state !== 'dodge') return p.climb ? { x: -p.climb.nx, y: -p.climb.ny, run: true } : {};
    if (stuck > 1) { const a = atan2(y - p.y, x - p.x) + (stuck % 2 ? 1.5 : -1.5); return { x: cos(a), y: sin(a), run: true, jump: n % 50 < 3 }; }
    if (!way || wt <= 0 || hypot(way.x - x, way.y - y) > 120) { wt = 0.8; way = { x, y, i: 0, l: geo.walkable(p.x, p.y, x, y) || p.z > 60 ? [[x, y]] : geo.route(p.x, p.y, x, y, 9000) || [[x, y]] }; } let t = way.l[min(way.i, way.l.length - 1)]; if (hypot(t[0] - p.x, t[1] - p.y) < 50 && way.i < way.l.length - 1) t = way.l[++way.i];
    const a = atan2(t[1] - p.y, t[0] - p.x); inp.x = cos(a); inp.y = sin(a); inp.run = run && !p.tired; return inp; };
  const f = (s) => {
    const p = s.player; n++; cool -= 1 / 60; const tip = s.tip; hung = p.state === 'hang' ? hung + 1 : 0; if (hung > 50) { off = 45; hung = 0; } // nothing to pull up on to here: let go, and away from the wall
    if (off > 0 && !p.rage) { off--; if (p.climb) return { drop: true }; const a = p.heading + PI + 0.9; return { x: cos(a), y: sin(a), run: true }; }
    if (p.rage) { if (!tip || tip.key !== 'Space') { will.r = null; return {}; } if (will.r == null) will.r = R() < K.duck; if (will.r) { will.r = false; return { dodge: true }; } return {}; }
    if (tip && tip.key === 'any') return { attack: n % 12 === 0 }; if (p.stun > 0 || p.state === 'change') return {}; if (p.form !== 'wolf') return { change: n % 90 === 0 };
    // A blow is coming
    for (const l of [s.guards, s.bosses]) for (const o of l) if (o.hp > 0 && o.wind > 0 && o.wind < 0.24 && (o.mode === 'attack' || o.mode === 'strike') && hypot(o.x - p.x, o.y - p.y) < (o.move === 'shot' ? 600 : 170)) { const id = o.id + ':' + ((s.time + o.wind) * 4 | 0); if (will.id !== id) { will.id = id; will.go = R() < K.duck; } if (will.go && p.stamina > 10) { will.go = false; const a = atan2(o.y - p.y, o.x - p.x) + (turn = -turn) * 1.8; return { x: cos(a), y: sin(a), dodge: true }; } }
    if (p.eat) return {}; const hot = s.guards.filter((g) => g.hp > 0 && (g.mode === 'chase' || g.mode === 'attack') && hypot(g.x - p.x, g.y - p.y) < 900), hurt = p.hp / WW.maxHp(p);
    const bite = (o, r) => { const d = hypot(o.x - p.x, o.y - p.y), a = atan2(o.y - p.y, o.x - p.x), i = d > p.r + o.r + 34 ? go(s, o.x, o.y, d > 120 && !(slow && d > 320)) : { x: 0, y: 0 }; i.aim = a; if (d < (r || 130) && abs((o.z || 0) - p.z) < 80 && cool <= 0) { if (o.block > 0 || o.kind === 'captain' || (o.open && o.group === 'boss')) { i.heavy = true; cool = 0.5; } else { i.attack = true; cool = K.hand * (0.8 + R() * 0.4); } } return i; };
    // The great ones, for those who dare
    const B = K.boss && s.bosses.find((b) => b.hp > 0 && (b.mode !== 'idle' || say.boss === b.id)); if (B && say.boss && hurt > 0.25) { if (B.act === 'guard' && hypot(B.x - p.x, B.y - p.y) < 120) { const a = atan2(B.y - p.y, B.x - p.x) + turn * 1.1; return { x: cos(a), y: sin(a), run: true, aim: a, heavy: n % 40 === 0 }; } return bite(B, 150); }
    const must = p.hunger >= K.dares && hurt > 0.12; if (!must && (hot.length > K.brave || (hot.length && hurt < K.flee) || (p.hunted && hurt < K.flee))) { goal = null; return runner(s); }
    // What lies there is eaten, or not
    const meal = [...s.bosses, ...s.people, ...s.guards, ...s.animals].filter((o) => o.mode === 'dead' && !o.air && !left.has(o.id) && hypot(o.x - p.x, o.y - p.y) < 420 && abs((o.z || 0) - p.z) < 60).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
    if (meal && (must || !hot.some((g) => hypot(g.x - p.x, g.y - p.y) < 200))) { if (will.meal !== meal.id) { will.meal = meal.id; if (R() > K.eats && p.hunger < 74) { left.add(meal.id); return {}; } idle = R() * K.dawdle; will.t = 0; } if ((will.t += 1 / 60) > 9) left.add(meal.id); return hypot(meal.x - p.x, meal.y - p.y) < meal.r + 40 ? { use: true } : go(s, meal.x, meal.y, true); }
    if (hot.length && !must) return bite(hot.sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]);
    if (idle > 0 && !must) { idle -= 1 / 60; return p.z > 60 ? { drop: true } : {}; }
    // Hungry enough to go and look for somebody
    if (p.hunger >= K.want) { if (!goal || !goal.o || goal.o.hp <= 0 || goal.o.mode === 'in' || (goal.t += 1 / 60) > 14) { slow = R() < K.walk; const l = [...s.people, ...(p.x < 5600 ? s.animals.filter((o) => /deer|boar|cow/.test(o.kind)) : s.guards.filter((g) => K.duck > 0.8 && !must && p.hp > WW.maxHp(p) * 0.6))].filter((o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && !(goal && goal.o === o) && !o.held); let b = null, bd = 1e9; for (const o of l) { const d = hypot(o.x - p.x, o.y - p.y) * (0.8 + R() * 0.4) + (o.group === 'guard' ? 260 : 0); if (d < bd) { bd = d; b = o; } }
        const G = K.boss && !say.boss && p.size > 0 && hurt > 0.8 && p.hunger < 55 && s.night.length - s.night.t > 80 && s.bosses.filter((o) => o.hp > 0).sort((a, q) => hypot(a.x - p.x, a.y - p.y) - hypot(q.x - p.x, q.y - p.y))[0]; if (G && f.boss) { say.boss = G.id; return {}; } goal = b ? { o: b, t: 0 } : null; } if (goal) return bite(goal.o); }
    // Otherwise it looks about
    if (!goal || goal.o || hypot(goal.x - p.x, goal.y - p.y) < 90 || (goal.t += 1 / 60) > 20) { const q = W.streets.nodes[(R() * min(42, W.streets.nodes.length)) | 0]; goal = { x: q.x, y: q.y, t: 0 }; slow = R() < K.walk; idle = R() * K.dawdle; } return go(s, goal.x, goal.y, !slow);
  };
  f.done = (s) => { if (say.boss && !s.bosses.some((b) => b.id === say.boss && b.hp > 0)) say.boss = 0; }; f.boss = true; return f;
}
/* One night from beginning to end, and what became of it. tough: blows do not kill, so that only hunger is measured. */
function night(kind, seed, o) {
  const q = o || {}, s = sim.newGame(seed, { form: 'wolf' }), p = s.player, f = hunter(kind, seed), at = [], grew = []; f.boss = q.boss !== false; let sum = 0, worst = 0, i = 0;
  for (; !s.over && i < 60 * (q.secs || 425); i++) { if (q.tough && !p.rage) p.hp = max(p.hp, WW.maxHp(p) * 0.35); sim.step(s, f(s)); f.done(s); if (!p.rage) { sum += p.hunger; worst = max(worst, p.hunger); } for (const e of s.fx) { if (e.k === 'rage') at.push(s.night.t | 0); if (e.k === 'grow') grew.push(s.night.t | 0); if (q.on) q.on(e, s); } }
  return Object.assign(WW.summary(s), { kind, seed, at, grew, hunger: sum / i, worst, s });
}
module.exports = { hunter, night, SKILL };

if (require.main === module && process.argv[2] === 'bots') {
  if (process.env.NEED) WW.hungerRate = (q) => WW.CONFIG.hunger.rate * +process.env.NEED.split(',')[q.size]; // to try other numbers
  const N = +(process.argv[3] || 8), from = +(process.argv[4] || 1), tough = process.argv[6] === 'tough', t = Date.now();
  for (const kind of process.argv[5] ? process.argv[5].split(',') : Object.keys(SKILL)) { const l = []; for (let i = 0; i < N; i++) { const r = night(kind, from + i, { tough }); l.push(r); console.log(kind.padEnd(9), String(r.seed).padStart(3), r.end.padEnd(7), String(r.secs).padStart(3) + 's', 'rages', r.rages, '[' + r.at + ']', 'size', r.size, '[' + r.grew + ']', 'points', r.points, 'paid', r.paid, 'great', r.great, 'hunger', r.hunger.toFixed(0) + '/' + r.worst.toFixed(0), 'ate', JSON.stringify(r.meals), r.by); }
    const m = (g) => (l.reduce((a, r) => a + g(r), 0) / N).toFixed(1); console.log('== ' + kind, 'rages a night', (l.reduce((a, r) => a + r.rages, 0) / l.reduce((a, r) => a + r.secs / 420, 0)).toFixed(2), ' nights without', l.filter((r) => !r.rages).length + '/' + N, ' points', m((r) => r.points), ' size', m((r) => r.size), ' dead', l.filter((r) => r.end !== 'dawn').length, ' great', m((r) => r.great), ' meals', m((r) => Object.values(r.meals).reduce((a, b) => a + b, 0)), ' hunger', m((r) => r.hunger)); }
  console.log(((Date.now() - t) / 1000).toFixed(1) + ' s');
}

if (require.main === module && process.argv[2] !== 'bots') {
  const test = require('node:test'), assert = require('node:assert'), { rage } = require('./boss.sim.js'), T = W.parts.find((q) => q.kind === 'belltower');
  const game = (n, size) => { const s = sim.newGame(n || 5, { form: 'wolf' }), p = s.player; s.people = []; s.guards = []; s.carts = []; s.animals = []; sim.step(s, {}); p.x = p.px = 8601; p.y = p.py = 6005; if (size) { p.growth = WW.CONFIG.wolf.grow[size] - 0.5; WW.feed(s, 'person'); } return s; };
  const run = (s, secs, inp, log) => { for (let i = 0; i < secs * 60 && !s.over; i++) { sim.step(s, typeof inp === 'function' ? inp(s) : inp || {}); if (log) log.push(...s.fx); } return s; };
  const climb = (s) => { const p = s.player; p.x = p.px = T.x + 200; p.y = p.py = T.y; for (let i = 0; i < 60 * 12 && p.z < 780 && !(s.tip && s.tip.act === 'bell'); i++) sim.step(s, { x: -1, y: 0, run: true }); return s; };

  test('the bigger it is the faster it gets hungry, and one meal lasts between forty and sixty-five seconds', () => { let was = 0; for (let k = 0; k < 4; k++) { const s = game(5, k), p = s.player; assert.equal(p.size, k); s.night.t = 60; p.hunger = 10; run(s, 10); const rate = (p.hunger - 10) / 10; assert.ok(rate > was * 1.08, 'size ' + k + ' ' + rate); assert.ok(abs(rate - WW.hungerRate(p)) < 0.02); assert.ok(45 / rate > 38 && 45 / rate < 65, 'a person lasts ' + 45 / rate); was = rate; } });
  test('the first seconds of a night are easy', () => { const s = game(); s.player.hunger = 30; run(s, 40); assert.ok(s.player.hunger < 48, 'hunger ' + s.player.hunger); });

  test('losing control costs a fifth of the points and the chain, and nothing done in a rage counts', () => {
    const s = game(), p = s.player, q = s.score, log = []; WW.points(s, 'person', 1000, 0, 0, 0); q.chain = 6; q.chainT = 5; const had = q.points; p.hunger = 99.99; run(s, 0.5, {}, log); assert.ok(p.rage); const f = log.find((e) => e.k === 'rage'); assert.equal(q.points, had - f.cost); assert.ok(f.cost >= had * 0.19 && f.cost <= had * 0.21); assert.equal(q.chain, 0);
    const n = q.points, g = p.growth, h = p.hunger; WW.points(s, 'boss', 2000, 0, 0, 0); WW.feed(s, 'boss'); assert.deepEqual([q.points, p.growth, p.hunger], [n, g, h]); assert.equal(WW.summary(s).rages, 1);
  });
  test('winning the fight in a rage leaves it weak, winded, hungry and no bigger, and everybody heard it', () => {
    let r; for (let i = 0; i < 20 && !(r && r.won && !r.dead); i++) r = rage(40 + i, { bare: true, press: 1 }); const s = r.s, p = s.player, m = WW.maxHp(p); assert.equal(p.rage, null); assert.ok(p.hp <= m * 0.46 && p.hp > m * 0.15, 'hp ' + p.hp); assert.equal(p.size, 0); assert.ok(p.hunger > 50 && p.hunger < 60); assert.equal(s.score.points, 0); assert.equal(s.score.great || 0, 0); assert.ok(s.bosses.some((b) => b.mode === 'gone'));
  });
  test('nobody gets healthier by starving on purpose', () => { const s = game(), p = s.player, m = WW.maxHp(p); p.hp = m * 0.1; p.hunger = 99.99; run(s, 0.5); assert.ok(p.rage); const b = s.bosses.find((o) => o.id === p.rage.boss); p.x = p.px = b.x - 60; p.y = p.py = b.y; WW.hurt(s, b, 9999, { heavy: true }); for (let i = 0; i < 60 * 20 && p.rage && !s.over; i++) sim.step(s, {}); assert.ok(!p.rage && !s.over); assert.ok(p.hp <= m * 0.21, 'hp ' + p.hp); });
  test('the same kill under control is the best thing there is: points, a size, and all its health', () => {
    const s = game(), p = s.player, b = s.bosses[0], log = []; p.x = p.px = b.x - 50; p.y = p.py = b.y; p.hp = 20; p.hunger = 70; sim.step(s, {}); WW.hurt(s, b, 9999, { heavy: true }); run(s, 0.3, {}, log); for (let i = 0; i < 60 * 14 && b.mode !== 'gone'; i++) { p.hp = min(p.hp, 60); p.x = b.x - 40; p.y = b.y; sim.step(s, { use: true }); }
    assert.equal(b.mode, 'gone'); assert.ok(s.score.points >= 6000, 'points ' + s.score.points); assert.ok(s.score.moments.every((m) => !/bird/.test(m.text))); assert.ok(p.size >= 1); assert.equal(p.hp, WW.maxHp(p)); assert.ok(p.hunger < 10); assert.equal(s.score.great, 1);
  });

  test('only the biggest wolf is asked to pull down the great bell', () => { for (let k = 0; k < 4; k++) assert.equal(!!game(5, k).deed, k === 3); const s = climb(game(5, 2)); run(s, 3, { use: true }); assert.ok(s.player.z > 600 && !s.deed && !(s.tip && s.tip.act === 'bell')); });
  test('it climbs up, holds the key, the bell comes down, and nobody can call for help any more', () => {
    const s = climb(game(5, 3)), log = [], n = s.score.points; assert.equal(s.tip && s.tip.act, 'bell', 'at ' + s.player.z); run(s, 0.6, { use: true }); assert.ok(s.deed.k > 0.2 && !s.deed.done); run(s, 2, {}); assert.equal(s.deed.k, 0); // letting go undoes it
    run(s, 1.8, { use: true }, log); assert.ok(s.deed.done && log.some((f) => f.k === 'bellfall')); assert.ok(s.score.points - n >= 1500); assert.ok(s.score.moments.some((m) => /great bell/.test(m.text)) && !s.score.moments.some((m) => /bird/.test(m.text))); run(s, 5, {}, log); const b = s.deed.bell; assert.equal(b.vz, null); assert.ok(b.z < 60 && hypot(b.x - T.x, b.y - T.y) > 130, 'on the ground beside it'); assert.ok(WW.summary(s).bell > 0);
    WW.trouble(s, 100); run(s, 1); assert.ok(!(s.watch.alarm > 0)); log.length = 0; s.night.t = 359; for (let i = 0; i < 60 * 40; i++) { s.player.hunger = 10; sim.step(s, {}); log.push(...s.fx); } assert.ok(log.some((f) => f.k === 'lasthour') && !log.some((f) => f.k === 'bell'), 'no bell any more');
  });

  test('the diary is plain data, says the same after a trip through storage, and reads as text', () => {
    const r = night('good', 7, { secs: 70 }), s = r.s, d = WW.summary(s, 'left'); assert.deepEqual(JSON.parse(JSON.stringify(d)), d); assert.equal(d.end, 'left'); assert.equal(d.secs, 70); assert.ok(d.all > 60 && d.first.walk !== undefined && d.first.claw !== undefined, JSON.stringify(d)); assert.ok(d.kill === null || d.kill > 0); assert.deepEqual(JSON.parse(JSON.stringify(s.tally)), s.tally);
    const text = WW.nightText([d, Object.assign({ when: '1247-10-31 22:00', with: 'keys' }, d, { end: 'killed', by: 'bill' })]); assert.ok(/2 nights/.test(text) && /Left after 1:10/.test(text) && /Killed by/.test(text)); assert.ok(!/undefined|NaN|\[object/.test(text), text); assert.doesNotThrow(() => WW.nightText([{ id: 1 }]));
  });
}
