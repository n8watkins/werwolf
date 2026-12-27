/* In the houses: which room he is in (js/body.js), and where the camera is, inside, in the doorways and on the first morning (js/camera.js). */
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'body', 'camera']) require('../js/' + f + '.js');
const WW = globalThis.WW, { geo, sim } = WW;

// ---- In the houses: which room he is in, and where the camera is ----------------------
const town = WW.buildWorld(7), { cos, sin, atan2, PI } = Math, far = Math.hypot;
const inRoom = (r, u, v) => [r.x + u * cos(r.a) - v * sin(r.a), r.y + u * sin(r.a) + v * cos(r.a)];
const game = (form) => { geo.use(town); const s = sim.newGame(5, { form, mode: 'night' }); s.people = []; s.guards = []; s.animals = []; s.bosses = []; s.strays = []; s.carts = []; return s; };
const stand = (s, x, y, a, z = 0) => { const p = s.player; Object.assign(p, { x, y, z, px: x, py: y, pz: z, vx: 0, vy: 0, vz: 0, heading: a, ground: true }); };
const low = town.rooms.filter((r) => r.floor < 20), high = town.rooms.filter((r) => r.floor >= 20); // rooms one walks into, and the one upstairs, which one climbs into
const me = (p) => ({ x: p.x, y: p.y, z: p.z });
/* In a wall, a piece of furniture, the lid or the board over a door (that one is thin to eyes, not to the camera). */
const buried = (e) => geo.solid(e[0], e[2], e[1], 3) || geo.near(e[0], e[2], 3).some((q) => { if (!(q.room && q.thin) || e[1] <= q.base - 3 || e[1] >= q.peak + 3) return false; const [u, v] = geo.local(q, e[0], e[2]); return Math.abs(u) < q.hw + 3 && Math.abs(v) < q.hd + 3; });

test('p.room is the room he is in or null, written by every step, also while he can do nothing', () => {
  const s = game('man'), p = s.player;
  for (const r of town.rooms) {
    const [x, y] = inRoom(r, 0, 0); stand(s, x, y, 0, r.floor); sim.step(s, {}); assert.equal(p.room, r.id);
    for (const d of r.doors) { stand(s, d.x + cos(d.a) * 60, d.y + sin(d.a) * 60, 0); sim.step(s, {}); assert.equal(p.room, null, 'before the door of the ' + r.id); }
    if (r.floor >= 20) { stand(s, x, y, 0); sim.step(s, {}); assert.equal(p.room, null, 'under the ' + r.id); }
    p.state = 'stun'; p.t = 0; stand(s, x, y, 0, r.floor); sim.step(s, {}); assert.equal(p.room, r.id, 'stunned');
    p.state = 'walk';
  }
});

test('through every door, in and out, as man and as wolf: the camera goes with him without a jump, never in a wall and never on his neck', () => {
  let n = 0;
  for (const how of ['man', 'man runs', 'four legs', 'upright', 'wolf runs']) for (const r of low) for (const [i, d] of r.doors.entries()) for (const way of ['in', 'out']) for (const slant of [0, i ? -0.45 : 0.45]) {
    const s = game(/man/.test(how) ? 'man' : 'wolf'), p = s.player, at = (k, side) => [d.x + cos(d.a) * k - sin(d.a) * side, d.y + sin(d.a) * k + cos(d.a) * side];
    let k0 = 130; while (k0 > 60 && !geo.clear(...at(k0, slant * k0), 18, 0, 60)) k0 -= 10; // a yard may be small
    const inside = at(-60, slant * -40), outside = at(k0, slant * k0), pts = way === 'in' ? [outside, at(30, slant * 10), at(-30, 0), inside] : [inside, at(-30, 0), at(30, slant * 10), outside];
    stand(s, ...pts[0], atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0])); if (how === 'upright') p.stance = 1; p.low = how === 'four legs' || how === 'wolf runs' ? 1 : 0;
    const c = WW.makeCamera(); c.snap(s); c.update(s, me(p), 1 / 60, true); c.yaw = p.heading; for (let k = 0; k < 90; k++) c.update(s, me(p), 1 / 60, true); // it is behind him, as it is when one walks there
    let k = 1, tight = 0, last = c.eye, was = [p.x, p.y], name = `${how}, ${way} by door ${i} of the ${r.id}, slant ${slant}`;
    for (let t = 0; k < pts.length; t++) {
      assert.ok(t < 900, 'stuck: ' + name); const [x, y] = pts[k]; if (far(x - p.x, y - p.y) < 14) { k++; continue; }
      const a = atan2(y - p.y, x - p.x); sim.step(s, { x: cos(a), y: sin(a), run: / runs/.test(how) }); c.update(s, me(p), 1 / 60, true); const e = c.eye;
      const jump = far(e[0] - last[0], e[1] - last[1], e[2] - last[2]) - far(p.x - was[0], p.y - was[1]); const cut = r.id === 'kitchen' && [1, 2, 3, 4, 5, 6, 7, 8, 9].some((k) => buried(last.map((v, i) => v + ((e[i] - v) * k) / 10))); last = e; was = [p.x, p.y]; // in and out of the narrow yard there is a wall on the straight way to its new place: then it may cut, and only then
      assert.ok(jump < 9 || cut, `${name}: the eye jumps ${jump.toFixed(1)}`); assert.ok(!buried(e), `${name}: the eye is in something`); const near = far(e[0] - p.x, e[2] - p.y, e[1] - p.z - 50); if (near <= 38) tight++; assert.ok(near > (r.id === 'kitchen' ? 18 : 38), `${name}: the eye is on him`); // the yard before the kitchen is two metres deep: there he may fade for a moment
    }
    assert.ok(tight <= 30, `${name}: the eye is close to him for ${tight} pictures`); n++;
  }
  assert.equal(n, 5 * 4 * low.reduce((k, r) => k + r.doors.length, 0));
});

test('standing anywhere in a room and looking any way, the camera is in nothing, and as good as always far enough to show him solid', () => {
  let n = 0, close = 0; const games = { man: game('man'), wolf: game('wolf') };
  for (const r of town.rooms) for (const form of ['man', 'wolf']) for (let u = -r.hw + 18; u <= r.hw - 18; u += 30) for (let v = -r.hd + 18; v <= r.hd - 18; v += 30) for (let k = 0; k < 8; k++) {
    const [x, y] = inRoom(r, u, v), z = r.floor; if (!geo.clear(x, y, form === 'man' ? 10 : 17, z, 60)) continue;
    const s = games[form]; stand(s, x, y, (k * PI) / 4, z); const c = WW.makeCamera(); c.snap(s); for (let i = 0; i < 90; i++) c.update(s, { x, y, z }, 1 / 60, false);
    assert.ok(!buried(c.eye), `${form} at ${u} ${v} of the ${r.id}, looking ${k}: the eye is in something`); n++; if (far(c.eye[0] - x, c.eye[2] - y, c.eye[1] - z - 50) < 55) close++;
  }
  assert.ok(n > 500 && close < n * 0.05, `${close} of ${n} too close`);
});

test('the first picture of a day is the street before his door, not the dark of the house behind him', () => {
  for (const seed of [1, 2, 7]) {
    const w = WW.buildWorld(seed); geo.use(w); const s = sim.newGame(seed, { mode: 'day', form: 'man', at: 'home' }), p = s.player, c = WW.makeCamera(); c.snap(s); for (let i = 0; i < 30; i++) c.update(s, me(p), 1 / 60, true);
    const [ex, eh, ey] = c.eye, [ax, , ay] = c.at, yaw = atan2(ay - ey, ax - ex); assert.equal(geo.room(ex, ey, eh, 14), null, 'seed ' + seed + ': the camera is in a house'); assert.ok(far(ex - p.x, ey - p.y) > 90, 'and far enough to see him');
    for (const [side, open] of [[-0.4, 100], [0, 300], [0.4, 100]]) assert.ok(geo.ray(ex, ey, eh, ex + cos(yaw + side) * open, ey + sin(yaw + side) * open, 60) === 1, `seed ${seed}: a wall across the picture at ${side}`);
  }
  geo.use(town);
});

/* A camera that has come to rest behind him, and how far to the side of the middle of its picture he is, in radians. */
const settled = (s, pitch) => { const c = WW.makeCamera(); c.snap(s); if (pitch !== undefined) c.pitch = pitch; for (let k = 0; k < 90; k++) c.update(s, me(s.player), 1 / 60, false); return c; };
const aside = (c, p) => { const [ex, , ey] = c.eye, [ax, , ay] = c.at; return Math.abs(WW.m.wrap(atan2(p.y - ey, p.x - ex) - atan2(ay - ey, ax - ex))); };

test('a quick half turn of the mouse, in a room or at a door, keeps him in the picture', () => {
  const s = game('man'), p = s.player;
  for (const r of town.rooms) for (const [where, x, y, a, z] of [['in the middle', r.x, r.y, r.a, r.floor], ['before the door', r.doors[0].x + cos(r.doors[0].a) * 30, r.doors[0].y + sin(r.doors[0].a) * 30, r.doors[0].a, 0]]) {
    stand(s, x, y, a, z); const c = settled(s);
    for (let k = 0; k < 90; k++) { if (k < 18) c.look(PI / 18, 0); c.update(s, me(p), 1 / 60, false); assert.ok(aside(c, p) < 0.55, `${where} of the ${r.id}, picture ${k}: he is ${aside(c, p).toFixed(2)} off the middle`); }
  }
});

test('on the roof over a door he can look down: the doorway below is not his', () => {
  const s = game('wolf'), p = s.player;
  for (const r of town.rooms) for (const d of r.doors) for (const back of [0, 30]) {
    const x = d.x - cos(d.a) * back, y = d.y - sin(d.a) * back; stand(s, x, y, d.a + PI); p.z = p.pz = geo.floorAt(x, y, 600); assert.ok(p.z > r.floor + 92, 'a roof over the door of the ' + r.id);
    const c = settled(s, 0.8), [ex, eh, ey] = c.eye, [ax, ah, ay] = c.at, down = atan2(eh - ah, far(ax - ex, ay - ey));
    assert.ok(down > 0.7 && far(ex - x, eh - p.z, ey - y) > 250, `${r.id}: looks down ${down.toFixed(2)} from ${far(ex - x, eh - p.z, ey - y).toFixed(0)}`);
  }
});

test('running along a house front, past the door, the camera neither dips nor comes closer', () => {
  for (const r of low.filter((q) => q.id !== 'kitchen')) for (const off of [30, 60]) { // the kitchen stands in a closed yard
    const s = game('man'), p = s.player, d = r.doors[0], at = (k) => [d.x + cos(d.a) * off - sin(d.a) * k, d.y + sin(d.a) * off + cos(d.a) * k], a = d.a + PI / 2;
    stand(s, ...at(-200), a); const c = WW.makeCamera(); c.snap(s); for (let k = 0; k < 20; k++) c.update(s, me(p), 1 / 60, true);
    for (let k = 0; k < 160; k++) { sim.step(s, { x: cos(a), y: sin(a), run: true }); c.update(s, me(p), 1 / 60, true); const [ex, eh, ey] = c.eye; assert.ok(eh - p.z > 88 && far(ex - p.x, ey - p.y) > 152, `${r.id} at ${off}, picture ${k}: height ${(eh - p.z).toFixed(0)}, distance ${far(ex - p.x, ey - p.y).toFixed(0)}`); }
    assert.ok((p.x - d.x) * cos(a) + (p.y - d.y) * sin(a) > 100, 'he got past the door');
  }
});

test('in the street under a room upstairs the camera knows nothing of its window', () => {
  let n = 0;
  for (const r of high) for (const d of r.doors) for (const off of [40, 80]) {
    const s = game('man'), x = d.x + cos(d.a) * off, y = d.y + sin(d.a) * off; if (!geo.clear(x, y, 12, 0, 60) || low.some((q) => q.doors.some((e) => far(e.x - x, e.y - y) < 200))) continue; stand(s, x, y, d.a + PI); n++;
    const c = settled(s); assert.ok(c.door < 0.01 && c.inn < 0.01, `${r.id}, ${off} before the wall: door ${c.door.toFixed(2)}, inside ${c.inn.toFixed(2)}`);
  }
  assert.ok(n, 'nowhere looked at');
});
