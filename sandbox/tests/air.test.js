/* A hundred jumps by the real rules, no two alike: at each of his four strengths, from standing, at a trot and at full gallop, tapped and held, on the level, down from something and up on to something, whatever way he faces.
 * How they look is for tests/air.look.js; here is what must be true of every one of them. SAY=1 prints the numbers. */
const test = require('node:test'), assert = require('node:assert'), { RIG, play, WW } = require('./bodies_film.js'), { geo } = WW, { hypot, sin, cos, max, min, PI } = Math, SUB = 4, PAW = ['left hind', 'right hind', 'left front', 'right front'];

/* The same ones every time: which way, how fast, how long he holds the key and what he comes down on. */
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, some = (a, b) => a + (b - a) * rnd();
function jump(n) {
  const a = some(-PI, PI), pace = n % 4, held = n % 3 ? some(0.03, 0.1) : some(0.2, 0.8), kind = n % 5, might = (n >> 2) % 4, at = pace ? 0.7 : 0.2, parts = [], on = (d, half, top) => parts.push({ x: 2000 + cos(a) * d, y: 2000 + sin(a) * d, hw: half, hd: 260, a, top });
  if (kind === 1 || kind === 3) on(-240, 500, some(30, 260)); else if (kind === 2) on(260 + (pace === 3 ? 520 : 200), 260, some(10, 34)); // off the end of it, or on to it
  const go = (t) => (pace || t > at + held ? { x: cos(a), y: sin(a), run: pace > 1 } : { x: 0, y: 0 });
  return { a, up: at + held, secs: at + held + 2, sub: SUB, start(s) { const p = s.player; p.might = might; p.heading = a; p.z = p.pz = geo.floorAt(p.x, p.y, 900); }, inp: (t) => ({ ...go(t), jump: t > at && t < at + held }), say: `jump ${n}, strength ${might + 1}, ${['standing', 'trotting', 'running', 'running'][pace]}, key ${held.toFixed(2)} s, ${['level', 'down', 'up', 'down', 'level'][kind]}` };
}
/* How far the middle one of three joints is out of the straight line between the other two, seen from his side: to the front of a leg that hangs down, and so to the underside of one that is stretched out behind. */
function bow(J, i, a) { const f = (k) => J[k] * cos(a) + J[k + 2] * sin(a), x = f(i + 3) - f(i - 3), h = J[i + 4] - J[i - 2], u = f(i) - f(i - 3), v = J[i + 1] - J[i - 2]; return (v * x - u * h) / (hypot(x, h) || 1); }
const BENDS = [[3, 1, 'knee'], [6, -1, 'hock']], high = (J, z) => J[10] - geo.floorAt(J[9], J[11], z + 20);

/* Where he is drawn: up to a step behind the rules, so he is down when he is down here. */
const me = [0, 0, 0], solve = RIG.solve; RIG.solve = function (a, ...more) { me[0] = a.x; me[1] = a.z; me[2] = a.y; return solve.call(this, a, ...more); };

/* One jump: how high his front paws are when he comes down and when each paw is down, seconds after; and the worst of it from take-off until he runs again. */
function fly(o) {
  const at = new Float64Array(63), was = new Float64Array(63), hips = [0, 0, 0], stood = [0, 0, 0], r = { ...o, flown: 0, high: null, down: [null, null, null, null], step: 0, stepAt: '', speed: 0, speedAt: '', bent: 0, bentAt: '', ok: true }; let first = true, t0 = 0;
  play(o, (t, p) => {
    if (r.high && t > t0 + 0.6) return; if (p.state !== 'free' || (r.high && !p.ground)) r.ok = false; if (!r.high && !p.ground) r.flown += 1 / 60 / SUB; if (!r.high && p.ground && r.flown > 0.1 && me[1] < p.z + 0.5) { t0 = t; r.high = [high(RIG.J[2], p.z), high(RIG.J[3], p.z)]; if (t < o.up) r.ok = false; }
    if (r.high) RIG.J.forEach((J, i) => { if (r.down[i] === null && high(J, p.z) < 1) r.down[i] = t - t0; });
    RIG.J.forEach((J, i) => at.set(J, i * 15)); at.set(RIG.C.subarray(0, 3), 60); const { H } = RIG, when = ` at ${t.toFixed(3)}, ${r.high ? 'down' : r.flown ? 'in the air' : 'before'}`;
    if (!first && r.flown > 0) {
      for (let i = 0; i < 63; i += 3) { const d = hypot(at[i] - was[i] - H[0] + hips[0], at[i + 1] - was[i + 1] - H[1] + hips[1], at[i + 2] - was[i + 2] - H[2] + hips[2]); if (d > r.step) { r.step = d; r.stepAt = `${PAW[(i / 15) | 0] || 'chest'} ${(i / 3) % 5}${when}`; } }
      for (let i = 0; i < 4; i++) { const k = i * 15 + 9, x = at[k] - was[k], h = at[k + 1] - was[k + 1], y = at[k + 2] - was[k + 2], v = min(hypot(x, h, y), hypot(x - me[0] + stood[0], h - me[1] + stood[1], y - me[2] + stood[2])) * 60 * SUB; if (v > r.speed) { r.speed = v; r.speedAt = PAW[i] + when; } }
      if (r.flown > 1.5 / 60) /* the first picture is still the crouch he leaps out of */ RIG.J.forEach((J, i) => { for (const [k, way, name] of i > 1 ? [[3, -1, 'elbow']] : BENDS) { const d = -way * bow(J, k, o.a); if (d > r.bent) { r.bent = d; r.bentAt = `${PAW[i]} ${name}${when}`; } } });
    }
    was.set(at); for (let i = 0; i < 3; i++) { hips[i] = H[i]; stood[i] = me[i]; } first = false;
  });
  r.say += `, ${r.flown.toFixed(2)} s in the air`; if (process.env.SAY) console.log(`${r.ok && r.high ? '' : 'NOT COUNTED '}${r.say}: front ${r.high && r.high.map((h) => h.toFixed(1))} up, down at ${r.down.map((d) => (d === null ? '-' : d.toFixed(2)))}, step ${r.step.toFixed(1)} ${r.stepAt}, ${r.speed.toFixed(0)}/s ${r.speedAt}, bent ${r.bent.toFixed(1)} ${r.bentAt}`); return r.ok && r.high ? r : null;
}
const jumps = []; for (let n = 0; jumps.length < 100 && n < 220; n++) { const r = fly(jump(n)); if (r) jumps.push(r); }
const worst = (f) => jumps.reduce((a, b) => (f(b) > f(a) ? b : a));

test('a hundred jumps, short and long', () => { const l = jumps.map((j) => j.flown); assert.strictEqual(jumps.length, 100); assert.ok(min(...l) < 0.65 && max(...l) > 1.3, `${min(...l).toFixed(2)} to ${max(...l).toFixed(2)} s`); for (const w of ['strength 1', 'strength 2', 'strength 3', 'strength 4', 'standing', 'trotting', 'running', 'level', 'down', 'up']) assert.ok(jumps.filter((j) => j.say.includes(w)).length > 9, w); });
test('when he comes down both front paws are at the ground they come down on', () => { const j = worst((q) => max(...q.high)); assert.ok(max(...j.high) < 6, `${j.high.map((h) => h.toFixed(1))}: ${j.say}`); });
test('the front paws take hold first, one shortly after the other, and the hind ones after them', () => { for (const j of jumps) { const [a, b, c, d] = j.down, s = `${j.down.map((x) => x && x.toFixed(2))}: ${j.say}`; assert.ok(!j.down.includes(null), s); assert.ok(min(c, d) < 0.005 && max(c, d) > 0.01 && max(c, d) < 0.12 && max(c, d) < min(a, b) && min(a, b) > 0.1 && max(a, b) < 0.4, s); } });
test('no knee, hock or elbow bends the wrong way', () => { const j = worst((q) => q.bent); assert.ok(j.bent < 1.5, `${j.bent.toFixed(1)} ${j.bentAt}: ${j.say}`); });
test('no paw is faster than a paw can be', () => { const j = worst((q) => q.speed); assert.ok(j.speed < 1310, `${j.speed.toFixed(0)} ${j.speedAt}: ${j.say}`); });
test('no joint jumps from one step to the next', () => { const j = worst((q) => q.step); assert.ok(j.step < 12, `${j.step.toFixed(1)} ${j.stepAt}: ${j.say}`); });

// ---- On an ordinary screen, and flights that do not end on a floor --------------------
/* How far the joints of all four legs are bent the wrong way, the worst of them. */
const wrong = (a) => max(...RIG.J.map((J, i) => (i > 1 ? max(0, bow(J, 3, a)) : max(0, -bow(J, 3, a), bow(J, 6, a)))));
for (const [sub, rate] of [[1, 60], [2, 120]]) test(`the joints bend the right way at ${rate} pictures a second too`, () => { let w = 0, why = ''; for (const j of jumps) { let up = false; play({ ...j, sub }, (t, p) => { up = up || !p.ground; if (!up || p.state !== 'free' || t > j.up + j.flown + 0.6) return; const d = wrong(j.a); if (d > w) { w = d; why = `${d.toFixed(1)} at ${t.toFixed(3)}: ${j.say}`; } }); } assert.ok(w < 1.5, why); });
test('he jumps off his hind legs, whatever moment of the stride the key comes in', () => { for (let i = 0; i < 20; i++) { const at = 0.8 + i * 0.02, on = [0, 0, 0, 0]; let t0 = 0; play({ secs: 1.5, sub: SUB, inp: (t) => ({ x: 1, y: 0, run: true, jump: t > at && t < at + 0.05 }) }, (t, p) => { if (p.ground || t < at) return; t0 = t0 || t; if (t < t0 + 0.2) RIG.feet.forEach((f, n) => { if (f.on) on[n] = t - t0; }); }); assert.ok(t0 && max(on[0], on[1]) > max(on[2], on[3]), `key at ${at.toFixed(2)}: ${on.map((x) => x.toFixed(3))}`); } });
for (const might of [0, 1, 2, 3]) test(`at a wall his paws take hold on it and not in it, and no joint jumps when they do, strength ${might + 1}`, () => {
  let deep = 0, step = 0, held = false, first = true; const was = new Float64Array(60), H = [0, 0, 0];
  play({ secs: 1.6, sub: SUB, parts: [{ x: 2470, y: 2000, hw: 300, hd: 400, top: 900, climb: true }], start(s) { s.player.heading = 0; s.player.might = might; }, inp: (t) => ({ x: 1, y: 0, jump: t > 0.2 && t < 0.8 }) }, (t, p) => {
    held = held || p.state === 'climb'; RIG.J.forEach((J, i) => { deep = max(deep, J[9] - 2170); for (let k = 0; k < 15; k += 3) { const d = hypot(J[k] - was[i * 15 + k] - RIG.H[0] + H[0], J[k + 1] - was[i * 15 + k + 1] - RIG.H[1] + H[1], J[k + 2] - was[i * 15 + k + 2] - RIG.H[2] + H[2]); if (!first && !p.ground) step = max(step, d); } was.set(J, i * 15); }); for (let k = 0; k < 3; k++) H[k] = RIG.H[k]; first = false;
  }); assert.ok(held, 'he has to get there'); assert.ok(deep < 5, `${deep.toFixed(1)} into the wall`); assert.ok(step < 12, `a step of ${step.toFixed(1)}`);
});
for (const might of [0, 1, 2, 3]) test(`a wall he reaches and does not take is not where he lands: his paws are at the ground, strength ${might + 1}`, () => {
  const wall = (x) => ({ x, y: 2000, hw: 300, hd: 400, top: 900, climb: true }); let off = false, down = null;
  play({ secs: 3.4, sub: SUB, parts: [wall(2400), wall(1540)], start(s) { s.player.heading = 0; s.player.x = 1880; s.player.might = might; }, inp: (t) => (t < 1.5 ? { x: 1, y: 0, run: true } : t > 1.53 && t < 1.6 ? { jump: true, x: 0, y: 0 } : {}) }, (t, p) => { off = off || (t > 1.45 && p.state === 'free' && !p.ground); if (off && !down && p.ground && me[1] < p.z + 0.5) down = [high(RIG.J[2], p.z), high(RIG.J[3], p.z)]; });
  assert.ok(down && max(...down) < 6, `${down && down.map((h) => h.toFixed(1))}`);
});
test('in a hop no joint bends the wrong way, wherever he goes', () => { let w = 0, why = ''; for (let k = 0; k < 16; k++) for (const x of [0, 1]) { const b = (k * PI) / 8; play({ secs: 1.3, sub: 1, start(s) { s.player.heading = 0; }, inp: (t) => (t < 0.8 ? { x, y: 0 } : t < 0.83 ? { x: cos(b), y: sin(b), dodge: true } : {}) }, (t, p) => { if (p.state !== 'dodge') return; const d = wrong(Math.atan2(RIG.C[2] - RIG.H[2], RIG.C[0] - RIG.H[0])); /* he turns into the dash: along his back, wherever that points now */ if (d > w) { w = d; why = `${d.toFixed(1)} at ${(t - 0.8).toFixed(3)}, ${(k * 22.5).toFixed(0)} degrees, ${x ? 'trotting' : 'standing'}`; } }); } assert.ok(w < 3, why); });
test('to draw him changes nothing in the rules', () => { const { sim, flat } = require('./bodies_pic.js'); for (const j of jumps.slice(0, 12)) { const seen = play({ ...j, sub: 2 }), s = flat(j.parts, j.opt); j.start(s); for (let i = 0; i <= j.secs * 60 + 0.5; i++) sim.step(s, j.inp(i / 60, s)); assert.strictEqual(JSON.stringify(s.player), JSON.stringify(seen.player), j.say); } });
