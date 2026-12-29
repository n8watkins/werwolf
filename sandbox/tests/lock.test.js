/* The dash, the lock-on, the howl and what the dogs make of it. */
const test = require('node:test'), assert = require('node:assert/strict'), B = require('./guards.bots.js'), { sim } = WW, { hypot, abs, PI } = Math; if (!WW.keep) for (const f of ['lead', 'story']) require('../js/' + f + '.js');
const flat = () => { const s = sim.newGame(7, { form: 'wolf' }); Object.assign(s, { people: [], guards: [], bosses: [], animals: [], strays: [], carts: [] }); Object.assign(s.player, { x: 8400, y: 6012, z: 0, heading: PI, hp: 100, stamina: 100 }); s.log = []; return s; };
const run = (s, secs, inp) => { for (let i = 0, n = Math.max(1, Math.round(secs * 60)); i < n; i++) { sim.step(s, typeof inp === 'function' ? inp(i) : inp || {}); for (const f of s.fx) s.log.push(f); } return s; };
const guard = (s, x, y, o) => { const g = Object.assign(B.arena(4, ['bill'], { r: 300, a: 0 }).guards[0], { id: 900 + s.guards.length, x, y, px: x, py: y, z: 0, pz: 0 }, o); s.guards.push(g); return g; };
const all = (s, k) => s.log.filter((f) => f.k === k), look = (yaw) => ({ yaw, pitch: 0 });

test('Q alone dashes the way he looks, and with a direction there: he turns with it when nobody is after him', () => {
  let s = flat(), p = s.player; run(s, 0.4, (i) => ({ dodge: i === 0 })); assert.ok(p.x < 8400 - 120, 'ahead: ' + (p.x - 8400)); assert.ok(abs(p.y - 6012) < 2);
  s = flat(); p = s.player; run(s, 0.2, (i) => ({ dodge: i === 0, x: 0, y: 1 })); assert.ok(p.y > 6012 + 60, 'aside'); assert.ok(abs(p.heading - PI / 2) < 0.05, 'and he looks there');
});
test('a dash straight at a man who strikes goes past him, and nothing hits', () => {
  const s = flat(), p = s.player, g = guard(s, 8320, 6012, { mode: 'attack', move: 'stab', wind: 0.08, aware: 100, heading: 0 }), hp = p.hp; run(s, 0.02, {}); run(s, 0.32, (i) => ({ dodge: i === 0, x: -1, y: 0 })); assert.equal(p.hp, hp); assert.ok(p.x < g.x, 'behind him: ' + p.x + ' ' + g.x);
});
test('the lock takes the one he looks at, holds him, goes on to the next at a turn of the wheel, and lets go', () => {
  const s = flat(), p = s.player, a = guard(s, 8250, 6012, { mode: 'chase', aware: 100 }), b = guard(s, 8250, 5950, { mode: 'chase', aware: 100 }); run(s, 1 / 60, { lock: true, look: look(PI) }); assert.equal(p.lock, a.id);
  run(s, 1 / 60, { swap: 1 }); assert.equal(p.lock, b.id, 'to the right'); run(s, 1 / 60, { swap: -1 }); assert.equal(p.lock, a.id, 'and back'); run(s, 1 / 60, { lock: true }); assert.equal(p.lock, 0);
  const t = flat(); run(t, 1 / 60, { lock: true, look: look(PI) }); assert.equal(t.player.lock, 0); assert.equal(all(t, 'nolock').length, 1, 'nobody there');
});
test('locked on, he walks backwards with his face to him; when the man dies the lock goes to the next, or ends', () => {
  const s = flat(), p = s.player, a = guard(s, 8250, 6012, { mode: 'chase', aware: 100, hp: 60 }), b = guard(s, 8230, 5960, { mode: 'chase', aware: 100 }); run(s, 1 / 60, { lock: true, look: look(PI) }); assert.equal(p.lock, a.id);
  run(s, 0.5, { x: 1, y: 0 }); const to = Math.atan2(a.y - p.y, a.x - p.x); assert.ok(p.x > 8405, 'back ' + p.x); assert.ok(abs(WW.m.wrap(p.heading - to)) < 0.4, 'facing him'); a.hp = 0; a.mode = 'dead'; run(s, 0.2, {}); assert.equal(p.lock, b.id); b.hp = 0; b.mode = 'dead'; run(s, 0.2, {}); assert.equal(p.lock, 0);
});
const dog = (s, x, y) => { const o = WW.mod.crowd.kit.stray(s, 'dog'); Object.assign(o, { x, y, px: x, py: y, home: [x, y], edge: 0, mode: 'idle' }); s.strays.push(o); return o; };
test('he howls: the town answers, and the dogs near by come, sit down round him and do not bark at him', () => {
  const s = flat(), p = s.player, o = dog(s, 7900, 6012); s.time = 50; run(s, 0.1, (i) => ({ howl: i === 0 })); assert.equal(all(s, 'howl').length, 1); assert.ok(p.howl > 2); run(s, 12, () => { s.guards = []; s.people = []; p.hp = 100; return {}; });
  assert.ok(all(s, 'dogcall').length >= 7, all(s, 'dogcall').length + ' voices'); assert.equal(o.kin, 1); assert.ok(hypot(o.x - p.x, o.y - p.y) < 220, 'came: ' + hypot(o.x - p.x, o.y - p.y)); assert.equal(all(s, 'bark').filter((f) => f.id === o.id).length, 0);
});
test('who has eaten a dog is feared by all of them, howl or not, and that is kept', () => {
  const s = flat(), p = s.player; WW.feed(s, 'dog'); assert.equal(p.dogs, 1); const o = dog(s, 8150, 6012); s.time = 50; run(s, 2.5, () => { s.guards = []; s.people = []; return {}; }); assert.ok(hypot(o.x - p.x, o.y - p.y) > 330, 'ran ' + hypot(o.x - p.x, o.y - p.y)); assert.ok(all(s, 'whimper').length > 0);
  s.over = { why: 'dawn', t: 0 }; const q = WW.keep.read(JSON.stringify(WW.keep.after(s))).run; assert.equal(q.dogs, 1); assert.equal(WW.sim.newGame(7, WW.keep.opt(q)).player.dogs, 1); assert.equal(WW.sim.newGame(7, WW.keep.opt(WW.keep.blank())).player.dogs, 0);
});
