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
/* What the player sees: the camera behind the wolf, who looks down x: what has a larger x stands nearer to the camera. */
const seen = () => { globalThis.window = globalThis; if (!WW.makeCamera) require('../js/camera.js'); const s = flat(), p = s.player; Object.assign(p, { x: 8400, y: 6012, z: 0, heading: PI }); const c = WW.makeCamera(); c.snap(s); for (let i = 0; i < 60; i++) c.update(s, p, 1 / 60, false); return { s, p, c, back: Math.hypot(c.eye[0] - p.x, c.eye[2] - p.y) }; };
test('whoever stands between the camera and the wolf and covers him counts as in the way, and nobody else', () => {
  const { p, c, back } = seen(), on = (ahead, side, z, r = 20, tall = 104) => WW.covers(c.eye, p, { x: p.x + ahead, y: p.y + side, z: z || 0 }, r, tall); assert.ok(back > 200, 'the camera is behind him: ' + back);
  for (const d of [48, 80, 125, 180]) { assert.ok(on(d, 0), 'the knight, ' + d + ' behind him'); assert.ok(on(d, 0, 0, 11, 70) || d > 125, 'one of the watch, ' + d); assert.ok(on(d, 0, 0, 30, 90), 'the bear, ' + d); }
  assert.ok(!on(-60, 0) && !on(-125, 0), 'before him: the wolf is nearer to the camera'); assert.ok(!on(0, 45) && !on(20, -60), 'at his side'); assert.ok(!on(100, 75) && !on(100, -75), 'beside the line'); assert.ok(!on(back + 60, 0), 'behind the camera'); assert.ok(!on(125, 0, -110), 'down in a cellar'); assert.ok(!on(125, 0, 160), 'up on a roof'); assert.ok(!on(190, 0, 0, 10, 30), 'a hound that far back: it is seen over');
});
test('he thins out in a fifth of a second, never past 70 in 100, and comes back as softly; the dead stay as they are', () => {
  const { p, c } = seen(), o = { id: 5, hp: 100, r: 20, tall: 104 }, mid = { x: p.x + 110, y: p.y, z: 0 }, off = { x: p.x - 110, y: p.y, z: 0 }, l = []; assert.equal(c.thin(o, off, p, 1 / 60), 0); for (let i = 0; i < 60; i++) l.push(c.thin(o, mid, p, 1 / 60));
  for (let i = 1; i < 60; i++) assert.ok(l[i] >= l[i - 1] && l[i] - l[i - 1] < 0.08, 'no jump'); const full = l.findIndex((v) => v === l[59]) / 60; assert.ok(full > 0.12 && full < 0.25, 'there after ' + full); assert.ok(l[59] >= 0.6 && l[59] <= 0.7, 'most: ' + l[59]);
  const b = []; for (let i = 0; i < 30; i++) b.push(c.thin(o, off, p, 1 / 60)); assert.ok(b[0] > 0.55 && b[5] > 0.2 && b[5] < 0.5, 'softly: ' + b[5]); assert.equal(b[29], 0); assert.equal(c.thin({ ...o, id: 6, hp: 0 }, mid, p, 1 / 60), 0, 'the dead'); assert.ok(c.thin({ ...o, id: 7 }, mid, p, 1 / 60) < 0.08, 'each for himself');
});
test('locked on, the camera has the knight and the wolf both in the picture, at every distance, and he does not cover him', () => {
  for (const d of [50, 70, 110, 180, 300]) for (const from of [0, 0.5, -0.5, PI]) { const { s, p, c } = seen(), b = { id: 77, x: p.x - Math.cos(from) * d, y: p.y + Math.sin(from) * d, z: 0, r: 20, tall: 104, hp: 100 }; s.bosses = [b]; p.lock = 77; for (let i = 0; i < 150; i++) c.update(s, p, 1 / 60, false);
    const e = c.eye, f = [0, 1, 2].map((i) => c.at[i] - e[i]), l = hypot(...f), F = f.map((v) => v / l), h = hypot(F[0], F[2]), side = [-F[2] / h, 0, F[0] / h], up = [side[1] * F[2] - side[2] * F[1], side[2] * F[0] - side[0] * F[2], side[0] * F[1] - side[1] * F[0]], t = Math.tan((c.fov * PI) / 360), put = (x, y, z) => { const v = [x - e[0], z - e[1], y - e[2]], dot = (q) => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], n = dot(F); assert.ok(n > 5); return [dot(side) / n / t, dot(up) / n / t]; };
    for (const [who, q] of [['his helm', put(b.x, b.y, 104)], ['his feet', put(b.x, b.y, 0)], ['the wolf', put(p.x, p.y, 74)], ['his paws', put(p.x, p.y, 0)]]) assert.ok(abs(q[1]) < 0.95 && abs(q[0]) < 0.45 /* an upright phone too */, `${who} at ${d}, from ${from}: ${q.map((v) => v.toFixed(2))}`); assert.ok(!WW.covers(e, p, b, b.r, b.tall), 'not covered at ' + d); }
});
test('who has eaten a dog is feared by all of them, howl or not, and that is kept', () => {
  const s = flat(), p = s.player; WW.feed(s, 'dog'); assert.equal(p.dogs, 1); const o = dog(s, 8150, 6012); s.time = 50; run(s, 2.5, () => { s.guards = []; s.people = []; return {}; }); assert.ok(hypot(o.x - p.x, o.y - p.y) > 330, 'ran ' + hypot(o.x - p.x, o.y - p.y)); assert.ok(all(s, 'whimper').length > 0);
  s.over = { why: 'dawn', t: 0 }; const q = WW.keep.read(JSON.stringify(WW.keep.after(s))).run; assert.equal(q.dogs, 1); assert.equal(WW.sim.newGame(7, WW.keep.opt(q)).player.dogs, 1); assert.equal(WW.sim.newGame(7, WW.keep.opt(WW.keep.blank())).player.dogs, 0);
});
