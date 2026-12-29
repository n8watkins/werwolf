/* The wolf under water (js/dive.js): down for as long as C is held, up by himself, the three ways into the town, his air, and that nobody sees him there. */
const { test } = require('node:test'), assert = require('node:assert/strict');
for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'hunt', 'dive', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'draw', 'wood', 'draw_wood']) require(`../js/${f}.js`);
const { WW } = globalThis, { geo, sim, dive } = WW, { cos, sin, hypot, atan2, max, min } = Math, w = WW.buildWorld(7), [ditch, gate, cellar] = w.spots.waters, D = dive.D, BEAM = [15750, 10600]; geo.use(w);
const alone = (form, x, y) => { const s = sim.newGame(5, { form, mode: 'night' }), p = s.player; for (const k of ['people', 'guards', 'animals', 'bosses', 'strays', 'carts']) s[k] = []; p.might = 0; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = p.airFrom = w.water(x, y) - D.float; return s; };
const run = (s, n, o) => { for (let i = 0; i < n; i++) sim.step(s, typeof o === 'function' ? o(i) : o || {}); return s.player; };
const RIVER = [9000, 11390];

test('holding C he goes down to the bottom, letting go he comes up by himself and lies as before', () => {
  const s = alone('wolf', ...RIVER), p = run(s, 60); const top = p.z; assert.equal(p.wet, true); assert.equal(p.sub || 0, 0); run(s, 30, { drop: true }); assert.equal(p.sub, 1); assert.ok(p.z < top - 15 && p.dive > 0.5, 'half a second and he is under ' + p.z);
  run(s, 150, { drop: true }); assert.ok(p.z < w.bed(p.x, p.y) + 4 && p.z >= w.bed(p.x, p.y), 'on the bottom'); assert.equal(p.dive, 1); let up = 0; while (p.sub && up < 400) { run(s, 1); up++; } assert.ok(up < 240, up + ' steps to come up'); run(s, 60); assert.ok(Math.abs(p.z - top) < 1.5 && !p.hidden && p.dive === 0, 'he lies as before');
});
test('Space brings him up faster', () => { const t = (o) => { const s = alone('wolf', ...RIVER), p = s.player; run(s, 20); run(s, 150, { drop: true }); let n = 0; while (p.sub && n < 600) { run(s, 1, o); n++; } return n; }; const slow = t({}), fast = t({ jump: true }); assert.ok(fast < slow * 0.55, `${fast} against ${slow}`); });
test('he dives as the wolf alone, and not where the water is shallow', () => {
  const man = alone('man', ...RIVER); run(man, 20); run(man, 60, { drop: true }); assert.ok(!man.player.sub); const s = alone('wolf', w.POND.x + w.POND.r - 60, w.POND.y); s.player.z = 0; run(s, 40); assert.ok(w.bed(s.player.x, s.player.y) !== null, 'he stands in the pond'); run(s, 60, { drop: true }); assert.ok(!s.player.sub, 'at the edge of the pond');
});
test('along all three ways he gets into the town under water with one breath and without harm', () => {
  for (const q of [ditch, gate, cellar]) {
    const s = alone('wolf', q.way[0][0], q.way[0][1]), p = s.player, hp = p.hp; run(s, 20); run(s, 40, { drop: true }); assert.equal(p.sub, 1, q.name); let i = 0, t = 0;
    while (i < q.way.length && t < 1500) { const [x, y] = q.way[i]; if (hypot(x - p.x, y - p.y) < 14) { i++; continue; } const a = atan2(y - p.y, x - p.x); run(s, 1, { x: cos(a), y: sin(a), drop: true }); t++; }
    console.log(`# ${q.name}: ${(t / 60).toFixed(1)} s, ${Math.round(p.stamina)} of 100 breath left`); assert.ok(t < 1500, `${q.name}: he stays at ${p.x | 0} ${p.y | 0} ${p.z | 0}`); assert.ok(p.stamina > 25 && p.hp >= hp, q.name); let up = 0; while (p.sub && up < 300) { run(s, 1); up++; } assert.ok(!p.sub, q.name + ': he comes up inside');
  }
});
test('what lies over him keeps him down, and he comes up where it ends', () => {
  const s = alone('wolf', BEAM[0] + 60, BEAM[1]), p = s.player, G = BEAM; run(s, 20); run(s, 60, { drop: true }); p.x = G[0]; p.y = G[1]; assert.equal(p.sub, 1); let lid = 0;
  run(s, 240, () => { p.x = G[0]; p.y = G[1]; lid = max(lid, p.over || 0); return {}; }); assert.equal(lid, 1, 'the beam'); assert.equal(p.sub, 1, 'still under it'); let t = 0; while (p.sub && t < 400) { run(s, 1, { x: -1 }); t++; } assert.ok(!p.sub && Math.abs(p.x - G[0]) > 12, 'out from under it');
});
test('from under a plank he slides out by himself, with no key held', () => {
  for (const [x, y] of [[15597, 10600], [15750, 10600], [15592, 10570]]) { const s = alone('wolf', x + 40, y), p = s.player; run(s, 20); run(s, 60, { drop: true }); assert.equal(p.sub, 1); p.x = p.px = x; p.y = p.py = y; let t = 0; while (p.sub && t < 420) { run(s, 1); t++; } assert.ok(t < 420, `he stays under at ${x} ${y}: ${p.x | 0} ${p.y | 0} ${p.z | 0}`); assert.equal(p.hp, 100); }
});
test('his air lasts about 18 seconds, half as long when he swims hard; then he rises, and is hurt only while something keeps him down', () => {
  const last = (o) => { const s = alone('wolf', 6500, 11390), p = s.player; run(s, 20); p.stamina = 100; let n = 0; while (p.stamina > 0 && n < 2000) { run(s, 1, { drop: true, ...o }); n++; } return n / 60; }; const calm = last({}), hard = last({ x: 1, run: true }); assert.ok(calm > 17 && calm < 19.5, calm + ' s'); assert.ok(hard < calm * 0.62, hard + ' s');
  const s = alone('wolf', ...RIVER), p = s.player; run(s, 20); run(s, 200, { drop: true }); p.stamina = 0; const hp = p.hp; let n = 0; while (p.sub && n < 600) { run(s, 1, { drop: true }); n++; } assert.ok(n < 100, 'without air he comes up, whatever is held ' + n); assert.ok(p.hp > hp - 13, `${hp} to ${p.hp}`);
  const u = alone('wolf', BEAM[0] + 60, BEAM[1]), q = u.player; run(u, 20); run(u, 60, { drop: true }); q.stamina = 0; const was = q.hp; run(u, 180, () => { q.x = BEAM[0]; q.y = BEAM[1]; return {}; }); assert.ok(q.hp < was - 15 && q.hp > was - 40, `${was} to ${q.hp}`);
});
test('under water he is neither seen nor smelled, and he can neither strike nor change', () => {
  const s = alone('wolf', ...RIVER), p = s.player; run(s, 20); const o = { x: p.x + 150, y: p.y, z: -20, heading: Math.PI, r: 10 }, before = p.hidden; assert.ok(sim.sight(s, o, 900, 1) > 0, 'at the surface he is seen'); run(s, 90, { drop: true }); assert.equal(before, false); assert.equal(p.hidden, true); assert.equal(sim.sight(s, o, 900, 1), 0);
  run(s, 1, { drop: true, attack: true, use: true, change: true }); run(s, 20, { drop: true }); assert.ok(!p.attack && !p.hold && p.state === 'free' && p.form === 'wolf'); let n = 0; while (p.sub && n < 400) { run(s, 1); n++; } assert.equal(p.hidden, false);
});
test('he turns under water with weight and glides on, and never leaves the water through a wall', () => {
  const s = alone('wolf', ...RIVER), p = s.player; run(s, 20); run(s, 120, { drop: true, x: 1 }); assert.ok(p.speed > 120 && p.speed < 140, p.speed + ''); run(s, 10, { drop: true }); assert.ok(p.speed > 60, 'glides on'); let most = 0, was = p.heading; run(s, 60, () => { most = max(most, Math.abs(WW.m.wrap(p.heading - was))); was = p.heading; return { drop: true, x: -1 }; }); assert.ok(most <= D.turn / 60 + 1e-6);
  const r = (n) => { const q = Math.sin(n * 12.9898) * 43758.5453; return q - Math.floor(q); };
  for (let k = 0; k < 24; k++) { const q = [ditch, gate, cellar][k % 3], g = alone('wolf', ...q.way[0]), P = g.player; run(g, 20); let a = r(k) * 6.28; run(g, 700, (i) => { if (i % 70 === 0) a = r(k * 31 + i) * 6.28; return { x: cos(a), y: sin(a), drop: i % 240 < 170 }; }); assert.ok(Number.isFinite(P.x + P.y + P.z) && P.z >= w.ground(P.x, P.y) - 3, `${q.name} ${k}: ${P.x | 0} ${P.y | 0} ${P.z | 0} over ${w.ground(P.x, P.y) | 0}`); assert.ok(geo.clear(P.x, P.y, min(P.r, 12), P.z + 6, 30), `${q.name} ${k}: in a wall at ${P.x | 0} ${P.y | 0} ${P.z | 0} ${P.state}`); }
});
