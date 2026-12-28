/* The houses one can walk into: is there room for the wolf, does everybody find in and out, and what happens to those who sit there when it comes? */
const { test } = require('node:test'), assert = require('node:assert/strict');
for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require(`../js/${f}.js`);
const { WW } = globalThis, { geo, sim } = WW, { cos, sin, hypot, abs, atan2, max, min, PI } = Math, w = WW.buildWorld(7), P = WW.mod.crowd.plan(); geo.use(w);
const at = (r, u, v) => [r.x + u * cos(r.a) - v * sin(r.a), r.y + u * sin(r.a) + v * cos(r.a)], step = (d, k) => [d.x + cos(d.a) * k, d.y + sin(d.a) * k], inn = w.rooms.find((r) => r.id === 'tavern'), home = w.rooms.find((r) => r.id === 'home'), upper = w.rooms.find((r) => r.id === 'steward'), cold = w.rooms.find((r) => r.id === 'kitchen');
/* Once round between the furniture, in the measures of each room. */
const ROUND = { home: [[-25, 35], [-70, 12], [0, 0], [66, 3], [20, -30]], tavern: [[0, 62], [-36, 75], [-62, 0], [-34, -75], [10, -40], [14, 14], [87, 16], [87, -45], [87, 16], [36, 72], [0, 30]], steward: [[36, 40], [30, -10], [-10, -20], [-46, -40], [-10, -20], [30, -10]], kitchen: [[42, 30], [40, 0], [-14, 0], [40, 0]] }, tight = { home: (i) => i < 4, tavern: (i) => i > 3 && i < 7, steward: () => true, kitchen: () => true };
/* The way in from the street: up the stair if there is one. The first place is well outside. */
const enter = (d) => (d.way ? [...d.way, step(d, -34)] : [step(d, geo.clear(...step(d, 110), 26, 0, 60) ? 110 : 72), step(d, 45), step(d, -34)]), doors = (r) => r.doors.filter((d) => !d.window);
const put = (s, x, y, a) => { const p = s.player; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = geo.world.ground(x, y); p.vx = p.vy = p.vz = p.speed = 0; p.heading = a || 0; p.ground = true; p.state = 'free'; };
const empty = (form) => { const s = sim.newGame(5, { form, mode: 'night' }); s.people = []; s.guards = []; s.animals = []; s.bosses = []; s.strays = []; s.carts = []; return s; };

test('four rooms: the names everybody asks for, high and wide enough, and geo knows who is inside', () => {
  assert.deepEqual(w.rooms.map((r) => r.kind).sort(), ['home', 'kitchen', 'steward', 'tavern']); assert.equal(new Set(w.rooms.map((r) => r.id)).size, 4);
  for (const r of w.rooms) {
    const F = r.floor; assert.ok(r.ceil - F >= 112 && r.name && r.lamps.length > (r === cold ? 0 : 1) && r.doors.length === (r === cold ? 1 : 2) && doors(r).length > 0, r.id); assert.equal(geo.room(r.x, r.y, F + 5), r); assert.equal(geo.room(r.x, r.y, r.ceil + 40), null, 'on the roof'); assert.equal(geo.room(...at(r, r.hw + 30, 0), F + 5), null);
    for (const d of r.doors) { const z = F + (d.window ? 12 : 0); assert.ok(d.w >= 48 && d.open); assert.equal(geo.door(d.x, d.y, 20, F), d); assert.equal(geo.door(d.x, d.y, 20), F ? null : d, 'in the street under a window nobody stands in a door'); const [ix, iy] = step(d, -40), [ox, oy] = step(d, 40); assert.equal(geo.room(ix, iy, F + 5), r); assert.equal(geo.room(ox, oy, F + 5), null); for (const k of [-24, 0, 24]) for (const m of [-6, 0, 6]) { const x = d.x + cos(d.a) * m - sin(d.a) * k, y = d.y + sin(d.a) * m + cos(d.a) * k; assert.ok(geo.floorAt(x, y, z + 5) < z + 3 && geo.clear(x, y, 1, z, 91), 'the door is 48 wide and 91 high'); } }
    for (const l of r.lamps) assert.equal(geo.room(l.x, l.y, l.z), r, 'a light stands inside');
    const l = ROUND[r.kind], wide = F || r === cold ? 25 : 17; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; for (let k = 0; k <= 8; k++) { const q = at(r, a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8); if (tight[r.id](i)) assert.ok(geo.clear(...q, wide, F, 90), `${r.id} is too narrow near ${a}`); } }
  }
  assert.ok(home.x === w.houses[w.village.home].x); assert.ok(hypot(inn.x - 5650, inn.y - 6080) < 420, 'the tavern stands on the west road');
});
test('the lid keeps the rain and the eye out, and a roof is still a roof', () => { for (const r of w.rooms) { const F = r.floor; assert.ok(!geo.sees(r.x, r.y, F + 400, r.x, r.y, F + 40)); assert.ok(geo.floorAt(r.x, r.y, 900) > F + 180); assert.equal(geo.floorAt(r.x, r.y, F + 60), F); const d = r.doors[0], [x, y] = step(d, r === cold ? 60 : 120); assert.ok(geo.sees(x, y, F + 50, d.x - cos(d.a) * 30, d.y - sin(d.a) * 30, F + 50), 'through the open door'); assert.ok(!geo.sees(...at(r, r.hw + 200, 10), F + 50, r.x, r.y, F + 50), 'not through the wall'); } });
test('the steward’s house: from the street one looks up at the window, the yard behind is open, and the store below stays shut', () => {
  const S = w.spots, h = w.houses.find((q) => q.upper === 'steward'), win = upper.doors.find((d) => d.window), len = (l) => l.reduce((n, q, i) => (i ? n + hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0); assert.ok(win && hypot(h.x - upper.x, h.y - upper.y) < 1);
  for (const [k, d] of [['steward', win], ['kitchen', cold.doors[0]]]) { const p = S[k], a = atan2(d.y - p.y, d.x - p.x); assert.ok(hypot(p.x - d.x, p.y - d.y) < 90 && cos(a - p.a) > 0.9, k + ': he faces it'); assert.equal(geo.room(p.x, p.y, 5), null); } assert.ok(geo.sees(S.steward.x, S.steward.y, 60, win.x - cos(win.a) * 20, win.y - sin(win.a) * 20, upper.floor + 40), 'the window can be seen from below');
  const l = geo.route(S.steward.x, S.steward.y, S.kitchen.x, S.kitchen.y, 90000); assert.ok(l && len(l) < 800, 'round the corner into the yard'); assert.ok(hypot(h.x - 9560, h.y - 6830) < 900, 'near the end of Lantern Alley'); assert.ok(!geo.clear(h.x, h.y, 5, 0, 60), 'below it is shut'); assert.ok(geo.free(...h.door));
  for (const [r, k, n] of [[upper, 'table', 1], [cold, 'hearth', 1], [cold, 'barrel', 3]]) assert.equal(w.parts.filter((p) => p.room === r.id && p.kind === k).length, n, k);
});

test('by day he starts in front of his own door, and the whole village is there', () => { const s = sim.newGame(5, { mode: 'day', form: 'man', at: 'home' }), p = s.player, d = geo.door(p.x, p.y, 80); assert.ok(d && home.doors.includes(d)); assert.equal(geo.room(p.x, p.y, p.z + 5), null, 'outside'); assert.ok(geo.free(p.x, p.y)); for (let i = 0; i < 30; i++) sim.step(s, { x: cos(d.a), y: sin(d.a) }); assert.ok(hypot(p.x - d.x, p.y - d.y) > 50, 'nothing in his way'); });

/* Along a list of places; what became of it. */
function drive(s, l, run, limit, slow) { // slow: this near to the next place he no longer runs
  const p = s.player, r = { t: 0, z: 0, still: 0, held: 0 }; let i = 0; while (r.t < limit) {
    const [x, y] = l[i], d = hypot(x - p.x, y - p.y); if (d < 15) { if (++i === l.length) { r.ok = true; return r; } r.held = 0; continue; } const a = atan2(y - p.y, x - p.x), x0 = p.x, y0 = p.y; sim.step(s, { x: cos(a), y: sin(a), run: run && d > (slow || 60) }); r.t += 1 / 60; r.z = max(r.z, p.z); r.held = hypot(p.x - x0, p.y - y0) < 0.25 ? r.held + 1 / 60 : 0; r.still = max(r.still, r.held); if (r.held > 1.2) break;
  } r.at = [p.x | 0, p.y | 0, p.z | 0, p.state, 'on the way to ' + i].join(' '); return r;
}
test('the wolf on all fours, upright and running, and the man: in by every door, once round, and out by the other', () => {
  let n = 0, worst = 0; for (const r of w.rooms) for (const how of ['man', 'man runs', 'four legs', 'upright', 'wolf runs']) { const all = /man/.test(how) ? doors(r) : r.doors; for (const [i, d] of all.entries()) {
    const s = empty(/man/.test(how) ? 'man' : 'wolf'), p = s.player, e = all[(i + 1) % all.length], [start, ...come] = enter(d), go = enter(e).reverse(), l = [...come, ...ROUND[r.kind].slice(i ? 2 : 0).map((q) => at(r, ...q)), ...go]; put(s, ...start, atan2(come[0][1] - start[1], come[0][0] - start[0])); if (p.form === 'wolf') { p.stance = how === 'upright' ? 1 : 0; p.low = how === 'upright' ? 0 : 1; }
    const q = drive(s, l, / runs/.test(how), 40, r === upper ? 75 : 60); /* on the landing he turns: whoever sprints against the wall beside the door goes up it */ assert.ok(q.ok, `${how} in the ${r.id} by door ${i}: ${q.at}`); assert.ok(q.z < r.floor + 60, `${how} in the ${r.id}: up to ${q.z | 0}`); assert.ok(p.z < 30, 'back on the ground'); n++; worst = max(worst, q.still);
  } } console.log(`# ${n} ways through, longest halt ${worst.toFixed(2)} s`); assert.ok(n >= 32);
});
test('he can change his shape in every room, wherever he stands in it, as man and as wolf, and walks out by the door as the other', () => {
  let n = 0; for (const mode of ['night', 'day']) for (const r of w.rooms) for (const form of ['man', 'wolf']) for (const [i, d] of doors(r).entries()) for (const spot of ROUND[r.kind]) {
    const s = empty(form), p = s.player, [start, ...come] = enter(d), k = ROUND[r.kind].indexOf(spot), say = `${form} in the ${r.id}, door ${i}, at ${spot}, by ${mode}`; s.mode = mode; put(s, ...start, atan2(come[0][1] - start[1], come[0][0] - start[0]));
    assert.ok(drive(s, [...come, ...ROUND[r.kind].slice(0, k + 1).map((q) => at(r, ...q))], false, 40).ok, 'in: ' + say); assert.equal(geo.room(p.x, p.y, p.z + 5), r, say);
    for (const to of [form === 'man' ? 'wolf' : 'man', form]) { sim.step(s, { change: true }); assert.equal(p.state, 'change', say); for (let j = 0; j < 60 * 1.5; j++) { sim.step(s, {}); assert.equal(geo.room(p.x, p.y, p.z + 5), r, 'he stays inside: ' + say); assert.ok(p.z < r.floor + 30, 'and on the floor: ' + say); } assert.equal(p.form, to, say); assert.equal(p.state, 'free', say); assert.ok(geo.clear(p.x, p.y, p.r - 3, p.z, 46), 'in nothing: ' + say); if (to !== form && (k + i) % 2) break; } // half of them go out as they came in, half as the other
    const o = drive(s, [...ROUND[r.kind].slice(0, k).reverse().map((q) => at(r, ...q)), ...enter(d).reverse()], false, 40); assert.ok(o.ok, 'out: ' + say + ' ' + o.at); n++;
  } console.log(`# ${n} changes of shape indoors`); assert.ok(n > 100);
});
test('there is a way from the street to every place in there and back out, and it goes through a door', () => {
  const S = w.spots.start; for (const r of w.rooms) for (const [u, v] of ROUND[r.kind]) { const F = r.floor, [x, y] = at(r, u, v), l = geo.route(S.x, S.y, x, y, 90000, 0, F), b = geo.route(x, y, S.x, S.y, 90000, F, 0); for (const [k, q, e] of [['in', l, [x, y]], ['out', b, [S.x, S.y]]]) { assert.ok(q, k); const z = q[q.length - 1]; assert.ok(hypot(z[0] - e[0], z[1] - e[1]) < 50, `${k}: ${z}`); let through = 0; for (let i = 1; i < q.length; i++) { const n = 1 + (hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) / 6 | 0); for (let j = 0; j < n; j++) { const X = q[i - 1][0] + (q[i][0] - q[i - 1][0]) * j / n, Y = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * j / n; if (geo.room(X, Y, F + 5, 7) && !geo.room(X, Y, F + 5)) { const d = geo.door(X, Y, 46, F); assert.ok(d && !d.window, `${k}: through a wall of the ${r.id}`); through = 1; } } } assert.ok(through); } }
  assert.equal(geo.room(upper.x, upper.y), null, 'whoever gives no height means the ground, and there stands a house'); assert.ok(!geo.free(upper.x, upper.y));
});

/* A game with him in or near the tavern. */
const evening = (seed, mode, form, x, y) => { const s = sim.newGame(seed, { mode, form }), p = s.player; put(s, x, y); p.hp = 1e9; s.guards = []; s.bosses = []; sim.step(s, {}); return s; }, inside = (s) => s.people.filter((o) => !o.wild && !o.inside && o.hp > 0 && (o.mode === 'walk' || o.mode === 'flee' || o.mode === 'startle') && geo.room(o.x, o.y, o.z + 1) === inn);
test('people sit in the tavern at night and talk, a few by day, and the keeper stands behind his counter', () => {
  const n = { day: 0, night: 0 }; let talks = 0, sat = 0; for (const mode of ['day', 'night']) for (let seed = 1; seed <= 4; seed++) {
    const s = evening(seed, mode, 'man', ...step(inn.doors[0], 90)); for (let i = 0; i < 60 * 25; i++) { sim.step(s, {}); if (s.town.chat && s.town.chat.who.some((id) => { const o = s.people.find((q) => q.id === id); return o && !o.wild && o.post !== null && P.posts[o.post].room; })) talks++; }
    const l = inside(s); n[mode] += l.length; assert.equal(l.filter((o) => o.job === 'keeper').length, 1, 'one keeper'); for (const o of l) if (o.act === 'sit') { sat++; const q = P.posts[o.post]; assert.ok(hypot(o.x - q.x, o.y - q.y) < 2 && o.z === 0 && abs(Math.sin((o.heading - q.a) / 2)) < 0.2, 'on his bench, his face to the table'); assert.ok(w.parts.some((b) => b.kind === 'bench' && b.room === 'tavern' && abs(geo.local(b, o.x, o.y)[0]) < b.hw && abs(geo.local(b, o.x, o.y)[1]) < b.hd)); }
  } console.log(`# in the tavern: ${(n.day / 4).toFixed(1)} by day, ${(n.night / 4).toFixed(1)} at night, ${sat} on benches`); assert.ok(n.night / 4 > 6 && n.day < n.night * 0.75 && sat > 12 && talks > 60 * 5);
});
test('guests come in by the door, find a seat, and go home again', () => {
  let came = 0, left = 0; const bad = []; for (let seed = 1; seed <= 3; seed++) {
    const s = evening(seed, 'night', 'man', ...at(inn, 14, 14)), was = new Map(); for (const o of s.people) if (!o.wild && o.post !== null && P.posts[o.post].job === 'guest') o.stay = Math.min(o.stay, 5 + (o.id % 9)); for (let i = 0; i < 60 * 70; i++) { sim.step(s, {}); for (const o of s.people) { if (o.wild || o.inside || o.hp <= 0) continue; const r = o.mode === 'in' ? null : geo.room(o.x, o.y, o.z + 1), b = was.get(o); if (b && b.id === o.id && b.on && o.mode !== 'in' && r !== b.r) { if (!geo.door(o.x, o.y, 42)) bad.push(`seed ${seed}: ${o.x | 0} ${o.y | 0} ${o.plan} ${o.act}`); else if (r) came++; else left++; } was.set(o, { id: o.id, r, on: o.mode !== 'in' }); } }
  } console.log(`# ${came} came in, ${left} went out`); assert.deepEqual(bad.slice(0, 4), []); assert.ok(came > 3 && left > 10);
});
test('the wolf comes in: they jump up and run out by the other door, or cower, and nobody goes through a wall', () => {
  let ran = 0, stayed = 0, all = 0, far = 0; const bad = []; for (let seed = 1; seed <= 6; seed++) for (const k of [0, 1]) {
    const d = inn.doors[k], s = evening(seed, 'night', 'man', ...step(d, 70)); for (let i = 0; i < 60; i++) sim.step(s, {}); const l = inside(s), was = new Map(l.map((o) => [o, inn])), by = new Map(); all += l.length; s.player.form = 'wolf'; WW.become && WW.become(s, 'wolf'); put(s, ...step(d, -20), d.a + PI); s.player.hp = 1e9;
    for (let i = 0; i < 60 * 14; i++) { sim.step(s, {}); for (const o of l) { const r = o.mode === 'in' ? null : geo.room(o.x, o.y, o.z + 1); if (o.mode !== 'in' && r !== was.get(o)) { const e = geo.door(o.x, o.y, 42); if (!e) bad.push(`seed ${seed}: ${geo.local({ ...inn, c: cos(inn.a), s: sin(inn.a) }, o.x, o.y).map(Math.round)} ${o.mode} ${o.fear}`); else if (!r) by.set(o, e); was.set(o, r); } } }
    for (const o of l) if (by.has(o)) { ran++; if (by.get(o) !== d) far++; } else stayed++;
  } console.log(`# ${all} guests: ${ran} got out, ${far} of them by the other door, ${stayed} still in there after 14 s`); assert.deepEqual(bad.slice(0, 4), []); assert.ok(ran > all * 0.6 && far > ran * 0.85);
});

/* Somebody on foot, moved the way the rules move him: near the player in short strides, pushed out of walls; far away in long ones, on the floor that geo.level names. */
function walks(o, l, speed, far) {
  const dt = far ? 0.2 : 1 / 60; let i = 0, drop = 0; for (let t = 0; t < 120; t += dt) {
    const q = l[i], d = hypot(q[0] - o.x, q[1] - o.y), z = o.z; if (i === l.length - 1 ? d < 24 : d < 26) { if (++i === l.length) return { t, drop }; continue; }
    const k = min(speed * dt, d) / d; o.x += (q[0] - o.x) * k; o.y += (q[1] - o.y) * k; if (far) o.z = geo.level(o.x, o.y, max(o.z, q[2] || 0)); else { const p = geo.push(o.x, o.y, 11, o.z, 70); o.x = p.x; o.y = p.y; o.z = geo.floorAt(o.x, o.y, o.z); } drop = max(drop, abs(o.z - z));
  } return null;
}
const up = w.rooms.filter((r) => r.floor > geo.STEP), stairs = up.flatMap((r) => r.doors.filter((d) => d.way).map((d) => ({ r, d })));
test('a guard or a guest walks up to a room and down again, near you and far away, slowly and at a run', () => {
  assert.ok(up.length && stairs.length); const from = [[w.spots.start.x, w.spots.start.y], [w.spots.kitchen.x, w.spots.kitchen.y], at(w.rooms.find((r) => r.kind === 'tavern'), ...ROUND.tavern[0])];
  for (const r of up) for (const [u, v] of ROUND[r.kind]) for (const [sx, sy] of from) for (const far of [0, 1]) for (const speed of [46, 130, 250]) {
    const [x, y] = at(r, u, v), o = { x: sx, y: sy, z: 0 }, say = `${r.id} ${far ? 'far' : 'near'} ${speed}`, a = geo.route(sx, sy, x, y, 90000, 0, r.floor); assert.ok(a.slice(-2).every((q) => q[2] === r.floor), 'the points upstairs carry their height');
    if (hypot(sx - x, sy - y) > 2000) { const q = a.findIndex((k) => k[2] !== undefined); assert.ok(q > 0); [o.x, o.y] = a[q - 1]; a.splice(0, q); } // the long way through the town is not what is tried here
    const go = walks(o, a, speed, far); assert.ok(go, 'gets there: ' + say); assert.equal(o.z, r.floor, say); assert.ok(geo.room(o.x, o.y, o.z) === r, say); assert.ok(go.drop <= (far ? 40 : geo.STEP), 'by the stair, no leap: ' + go.drop);
    const b = geo.route(o.x, o.y, w.spots.kitchen.x, w.spots.kitchen.y, 90000, o.z, 0), back = walks(o, b, speed, far); assert.ok(back, 'and back: ' + say); assert.ok(abs(o.z) < 1 && hypot(o.x - w.spots.kitchen.x, o.y - w.spots.kitchen.y) < 30, say); assert.ok(back.drop <= (far ? 40 : 20), 'down by the stair, no fall: ' + back.drop); } // at a run he may leave its last step sideways
});
test('whoever turns round halfway up a stair keeps to it, and nobody takes the short way off its edge', () => {
  for (const { r, d } of stairs) { const line = [...d.way, [d.x, d.y]], inside = at(r, ...ROUND[r.kind][0]), foot = d.way[0], out = [foot[0] + (foot[0] - d.way[1][0]) * 0.5, foot[1] + (foot[1] - d.way[1][1]) * 0.5]; let n = 0;
    for (let k = 0; k < line.length - 1; k++) for (const t of [0.2, 0.5, 0.8]) { const x = line[k][0] + (line[k + 1][0] - line[k][0]) * t, y = line[k][1] + (line[k + 1][1] - line[k][1]) * t, z = geo.floorAt(x, y, r.floor), p = geo.indoors(x, y, z); if (z < 20) continue; n++; assert.ok(p && p.r === r, 'known to be on his way to the room');
      for (const [ex, ey, ez] of [[...inside, r.floor], [...out, 0]]) for (const back of [0, 1]) { const l = back ? geo.route(ex, ey, x, y, 90000, ez, z) : geo.route(x, y, ex, ey, 90000, z, ez), o = back ? { x: ex, y: ey, z: ez } : { x, y, z }, go = walks(o, l, 130, 0); assert.ok(go && go.drop <= geo.STEP, `${k} ${t} ${back}`); assert.ok(abs(o.z - (back ? z : ez)) < 20, `${o.z}`); } }
    assert.ok(n > 2); const board = w.parts.find((p) => p.kind === 'landing' && hypot(p.x - d.way[1][0], p.y - d.way[1][1]) < 10); for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) { const [x, y] = geo.at(board, u * (board.hw + 3), v * (board.hd + 3)); if (!geo.clear(x, y, 11, r.floor, 60)) continue; const p = geo.indoors(x, y, r.floor); assert.ok(p && p.r === r, 'also in a corner of the landing');
      const o = { x, y, z: r.floor }, go = walks(o, geo.route(x, y, ...out, 90000, r.floor, 0), 130, 0); assert.ok(go && go.drop <= 20 && o.z < 1, 'down from its corner: ' + (go && go.drop)); }
    const [lx, ly] = d.way[d.way.length - 1]; for (let i = 0; i < 16; i++) { const x = lx + cos(i * PI / 8) * 130, y = ly + sin(i * PI / 8) * 130; if (geo.free(x, y)) { assert.ok(!geo.walkable(lx, ly, x, y, r.floor, 0), 'down from the landing'); assert.ok(!geo.walkable(x, y, lx, ly, 0, r.floor), 'and up to it'); } }
    assert.ok(!geo.walkable(...inside, ...out, r.floor, 0)); const q = at(r, ...ROUND[r.kind][1]); assert.equal(geo.walkable(...inside, ...q, r.floor, r.floor), geo.route(...inside, ...q, 0, r.floor, r.floor).length === 2, 'in the room itself as anywhere'); }
});
test('far away nobody is lifted who walks by at the foot of a stair or under a room', () => {
  for (const { r, d } of stairs) { for (let i = 0; i < 400; i++) { const x = r.x + ((i * 37) % 400) - 200, y = r.y + ((i * 91) % 400) - 200; assert.equal(geo.level(x, y, 0), w.ground(x, y)); } assert.equal(geo.level(r.x, r.y, r.floor), r.floor); assert.equal(geo.level(d.way[1][0], d.way[1][1], r.floor), geo.floorAt(d.way[1][0], d.way[1][1], r.floor)); assert.equal(geo.level(r.x + 600, r.y + 600, r.floor), w.ground(r.x + 600, r.y + 600)); }
});
