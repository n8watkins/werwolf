const test = require('node:test'), assert = require('node:assert/strict');
const { night, run, eat } = require('./load.js');
const { sim, geo, map, CONFIG: C } = WW;

/* Seconds into the night until frenzy, or null if dawn comes first. */
function frenzyTime(meals) {
  const s = night({ cows: true, people: true });
  for (const v of s.villagers) v.mode = 'inside', (v.scared = true);
  for (const id of meals) eat(s, id);
  s.cows = []; s.player.x = 100; s.player.y = 800;
  while (s.phase === 'night') { sim.step(s, { x: 0, y: 0 }); if (s.player.frenzy) return s.t; }
  return null;
}
test('hunger table: nothing 2:00, one cow 3:15, two cows or one human not before dawn', () => {
  assert.ok(Math.abs(frenzyTime([]) - 120) < 0.1);
  assert.ok(Math.abs(frenzyTime(['cow0']) - 195) < 0.1);
  assert.equal(frenzyTime(['cow0', 'cow1']), null);
  assert.equal(frenzyTime(['smith']), null);
});
test('hunger rises one point every three seconds even standing still, and never goes below zero', () => {
  const s = night({ people: true });
  run(s, 30); assert.ok(Math.abs(s.player.hunger - 70) < 0.05);
  s.player.hunger = 10; eat(s, 'baker'); assert.ok(s.player.hunger >= 0 && s.player.hunger < 0.1);
});
test('growth: cow 1, human 2; sizes at 0, 2 and 4 points; clothes go with size', () => {
  const s = night({ cows: true, people: true }), p = s.player;
  eat(s, 'cow0'); assert.deepEqual([p.points, p.size, p.clothes], [1, 1, 'whole']);
  eat(s, 'cow1'); assert.deepEqual([p.points, p.size, p.clothes], [2, 2, 'torn']);
  p.x = 100; p.y = 800; eat(s, 'smith'); assert.deepEqual([p.points, p.size, p.clothes], [4, 3, 'gone']);
  assert.equal(p.hp, C.health.max[2]);
});
test('frenzy lasts ten seconds; catching nothing sets hunger back to 70', () => {
  const s = night(); s.player.hunger = 99.99; run(s, 0.2); assert.ok(s.player.frenzy);
  run(s, 9.6); assert.ok(s.player.frenzy); run(s, 0.4); assert.equal(s.player.frenzy, null);
  assert.ok(Math.abs(s.player.hunger - 70) < 0.2);
  assert.equal(s.events.filter((e) => /Eaten/.test(e.type)).length, 0);
});
test('frenzy hunts by itself, and whoever it catches is a recorded, real victim', () => {
  const s = night({ people: true }), v = s.villagers.find((n) => n.id === 'widow');
  v.mode = 'route'; v.scared = false; v.x = 420; v.y = 800; s.player.hunger = 99.99;
  run(s, 6, { x: -1, y: 0 }); // the player pulls away the whole time
  assert.equal(v.alive, false);
  const e = s.events.find((q) => q.type === 'humanEaten');
  assert.equal(e.victim, 'widow'); assert.equal(e.frenzy, true);
});
test('alleys: narrow takes size 1 only, lanes take sizes 1 and 2, the gate takes all', () => {
  const through = (size, x, y, dx, dy) => {
    const s = night(), p = s.player; p.size = size; p.points = C.growth.at[size - 1]; p.r = C.wolf.r[size - 1]; p.x = x; p.y = y; p.heading = Math.atan2(dy, dx);
    run(s, 2.5, { x: dx, y: dy }); return Math.hypot(p.x - x, p.y - y) > 220;
  };
  assert.deepEqual([1, 2, 3].map((z) => through(z, 1308, 735, 0, -1)), [true, false, false], 'narrow alley');
  assert.deepEqual([1, 2, 3].map((z) => through(z, 1628, 735, 0, -1)), [true, true, false], 'lane');
  assert.deepEqual([1, 2, 3].map((z) => through(z, 940, 780, 1, 0)), [true, true, true], 'gate');
  assert.deepEqual([1, 2, 3].map((z) => through(z, 930, 173, 1, 0)), [true, false, false], 'breach');
});
test('growing inside an alley never traps or teleports the wolf', () => {
  const s = night({ people: true }), p = s.player; p.x = 1308; p.y = 600;
  eat(s, 'baker'); assert.equal(p.size, 2); run(s, 0.5); assert.ok(p.r < 18.1);
  run(s, 3, { x: 0, y: 1 }); assert.ok(p.y > 700); assert.equal(p.r, C.wolf.r[1]);
});
test('each size is faster in a line and worse at turning; the man is instant', () => {
  const top = [1, 2, 3].map((z) => { const s = night(), p = s.player; p.size = z; p.r = C.wolf.r[z - 1]; p.y = 860; p.heading = 0; run(s, 2.4, { x: 1, y: 0 }); return Math.hypot(p.vx, p.vy); });
  assert.ok(top[0] < top[1] && top[1] < top[2], String(top));
  assert.ok(C.wolf.turn[0] > C.wolf.turn[1] && C.wolf.turn[1] > C.wolf.turn[2]);
  const w = night(); w.player.heading = 0; run(w, 1, { x: 1, y: 0 }); const vx = w.player.vx; run(w, 0.1, { x: 0, y: 0 }); assert.ok(w.player.vx > vx * 0.6, 'wolf carries momentum');
  const m = sim.newGame(1); run(m, 0.5, { x: -1, y: 0 }); const x = m.player.x; run(m, 0.2); assert.equal(m.player.x, x);
});
test('size 3 breaks stalls, smaller sizes do not', () => {
  for (const [z, want] of [[1, false], [2, false], [3, true]]) {
    const s = night(), p = s.player; p.size = z; p.r = C.wolf.r[z - 1]; p.x = 1660; p.y = 715; p.heading = Math.PI; run(s, 1.2, { x: -1, y: 0 });
    assert.equal(!!s.broken.stall5, want); assert.equal(s.events.some((e) => e.type === 'stallBroken'), want);
  }
});
test('dusk: 12 s if you give in, 20 s if you resist, steerable throughout', () => {
  const len = (resist) => { const s = sim.skipTo(sim.newGame(1), 'dusk'); s.villagers = []; s.watchmen = []; const x = s.player.x; let n = 0; while (s.phase === 'dusk') { sim.step(s, { x: -1, y: 0, resist }); n++; } assert.ok(x - s.player.x > 400); return n / 60; };
  assert.ok(Math.abs(len(false) - 12) < 0.05); assert.ok(Math.abs(len(true) - 20) < 0.05);
});
test('the farmer wakes exactly where the wolf came to rest', () => {
  for (const at of [[1308, 600], [2080, 560], [330, 420], [2736, 1190]]) {
    const s = night(), p = s.player; p.x = at[0]; p.y = at[1]; s.t = C.time.night - 0.5;
    while (s.phase !== 'morning') { sim.step(s, { x: 0, y: 1 }); }
    const w = { ...s.wakePos }; run(s, 0.5); assert.deepEqual({ x: p.x, y: p.y }, w);
    assert.ok(Math.hypot(w.x - at[0], w.y - at[1]) < 260);
  }
});
test('waking naked anywhere puts reachable clothes nearby, and there is a way home', () => {
  const s = night(), list = geo.solids({}); let n = 0;
  for (let x = 80; x < map.W; x += 190) for (let y = 60; y < map.H; y += 95) {
    if (!geo.isClear(list, x, y, 15)) continue;
    const q = night(); q.player.x = x; q.player.y = y; q.player.clothes = 'gone'; q.t = C.time.night - 1 / 60;
    while (q.phase !== 'morning') sim.step(q);
    assert.ok(q.outfit && sim.dist(q.outfit, q.player) < 135, `outfit at ${x},${y}`);
    assert.ok(geo.findPath(q.player.x, q.player.y, ...map.spots.home, 9, {}), `home from ${x},${y}`); n++;
  }
  assert.ok(n > 60, String(n));
});
test('the watchman hits for 20 with a second between blows; death then a clean retry', () => {
  const s = night({ watch: true, people: true }), p = s.player, w = s.watchmen[0];
  eat(s, 'baker'); p.x = 500; p.y = 780; w.x = 560; w.y = 780; w.dir = Math.PI;
  const hits = []; let hp = p.hp;
  while (s.phase === 'night') { sim.step(s); if (p.hp < hp) { hits.push(s.time); assert.equal(hp - p.hp, 20); hp = p.hp; } }
  assert.equal(s.phase, 'dead'); assert.equal(hits.length, 7);
  assert.ok(hits.slice(1).every((t, i) => t - hits[i] > 1));
  const r = sim.retry(s);
  assert.deepEqual([r.phase, r.t, r.player.hp, r.player.size, r.player.hunger, r.events.length, r.attempts], ['night', 0, 100, 1, 60, 0, 2]);
  assert.ok(r.villagers.every((v) => v.alive));
  assert.equal(sim.retry(r).attempts, 3);
});
test('the five tells: stop-start, limp, double cough, steady hum, always homeward', () => {
  const s = sim.skipTo(sim.newGame(5), 'night'), p = s.player; s.watchmen = [];
  p.x = 60; p.y = 60; p.hunger = 0;
  const speed = {}, rings = { smith: [], widow: [] }, wife = [];
  for (let i = 0; i < 60 * 60; i++) {
    sim.step(s); p.hunger = 0;
    for (const v of s.villagers) (speed[v.id] = speed[v.id] || []).push(Math.round(Math.hypot(v.x - v.px, v.y - v.py) * 60));
    for (const f of s.fx) if (f.k === 'cough') rings.smith.push(s.time); else if (f.k === 'hum') rings.widow.push(s.time);
    const w = s.villagers.find((v) => v.id === 'wife'); if (w.mode === 'route' && w.path) wife.push(w.goal);
  }
  const stops = (a) => a.filter((v, i) => i && v === 0 && a[i - 1] > 0).length;
  assert.ok(stops(speed.baker) > 15); assert.ok(stops(speed.smith) < 8);
  const kinds = new Set(speed.beggar.filter((v) => v > 5)); assert.ok(Math.min(...kinds) < 25 && Math.max(...kinds) > 110);
  const gaps = rings.smith.slice(1).map((t, i) => t - rings.smith[i]); assert.ok(gaps.some((g) => g < 0.4) && gaps.some((g) => g > 4));
  assert.ok(rings.widow.slice(1).every((t, i) => Math.abs(t - rings.widow[i] - C.tells.humEvery) < 0.05));
  assert.ok(wife.length && wife.every((g) => g[0] === map.spots.home[0] && g[1] === map.spots.home[1]));
});
