/* Tom and the people he walks into: he does not stand inside them, nobody is thrown, and nobody shuts him in. */
const { test, assert, WW, geo, sim, hypot, max, M, game, put, run, H, one, atHome, alone1 } = require('./crowd.sim.js');
const apart = (o, p) => hypot(o.x - p.x, o.y - p.y), full = (o, p) => o.r + p.r + 1, moved = (o) => hypot(o.x - o.px, o.y - o.py);
/* He walks or runs at somebody for so many seconds, wherever they go, and they have nothing else to do meanwhile. inside: for how long he stood in them; jump: the furthest either came in one step; shake: how often a step of his went against the one before, or of theirs at home, where nobody else pushes them. */
function walks(s, o, secs, fast) {
  const p = s.player, r = { near: 1e9, inside: 0, jump: 0, shake: 0 }; let was = null;
  run(s, secs, () => { alone1(s); if (o.group === 'guard') s.guards = [o]; if (o.his) o.t = 0; const d = apart(o, p); r.near = Math.min(r.near, d); if (d < full(o, p) - 6) r.inside += 1 / 60; r.jump = max(r.jump, moved(p), moved(o)); const l = [p, o].map((q) => [q.x - q.px, q.y - q.py]); if (was) for (const i of o.his ? [0, 1] : [0]) if (hypot(...l[i]) > 0.8 && hypot(...was[i]) > 0.8 && l[i][0] * was[i][0] + l[i][1] * was[i][1] < 0) r.shake++; was = l; }, () => { const a = Math.atan2(o.y - p.y, o.x - p.x); return { x: Math.cos(a), y: Math.sin(a), aim: a, run: fast }; }); return r;
}
const say = (r) => `${r.near.toFixed(1)} apart, ${r.inside.toFixed(1)} s inside, ${r.jump.toFixed(1)}, ${r.shake}`;
/* From where he can walk straight at them: every place there is, all round. */
const round = (o, d) => { const l = []; for (let i = 0; i < 24; i++) { const c = Math.cos(i * 0.2618), n = Math.sin(i * 0.2618); let ok = geo.room(o.x + c * d, o.y + n * d, 0) === geo.room(o.x, o.y, 0); for (let e = 12; ok && e <= d; e += 6) ok = geo.clear(o.x + c * e, o.y + n * e, 10, 0, 60); if (ok) l.push([o.x + c * d, o.y + n * d]); } return l; };
/* One of the two at home, alone with him, at work at this place: number i of what they do in a day. */
const works = (s, job, x, y, i) => { run(s, 2, () => alone1(s)); s.people = s.people.filter((q) => q.his); const o = one(s, job); s.people = [o]; o.seat = null; o.come = 0; s.town.his.away = 0; const q = geo.push(x, y, o.r, 0, o.tall); put(o, q.x, q.y); o.path = null; o.i = i; o.t = 0; o.there = 1; return o; };
const AT = [['agnes', 5356, 8586, 1], ['wat', 5343, 8680, 0], ['wat', H.fire[0], H.fire[1], 2]];

test('at the table, by the fire and at the door at home he is stopped by whoever stands there, and does not stand in them', () => {
  for (const [job, x, y, i] of AT) for (const fast of [false, true]) { const from = round(works(atHome(), job, x, y, i), 50); assert.ok(from.length, 'a place to come from'); const all = from.map((b) => { const s = atHome(), o = works(s, job, x, y, i); put(s.player, ...b); return walks(s, o, 5, fast); }), t = `${job} ${x | 0} ${fast ? 'run' : 'walk'}: ` + all.map(say).join(' | '); assert.ok(all.every((r) => r.inside < 0.1), t); assert.ok(all.every((r) => r.jump < 7), 'nobody is thrown: ' + t); assert.ok(all.every((r) => r.shake < 8), 'nobody shakes: ' + t); }
});
test('in the street as well', () => {
  for (const fast of [false, true]) { const met = {}; for (let j = 0; j < 80; j += 3) { const s = game('day', 'man', M.x, M.y); run(s, 2, () => alone1(s)); const o = s.people.filter((q) => q.mode === 'walk' && !q.his && q.look !== 'child')[j], b = o && round(o, 60)[0]; if (!b) continue; put(s.player, ...b); const r = walks(s, o, 2.5, fast), t = `${j} ${fast} ${o.plan} ${o.act} ${o.seat ? 'sits' : ''} ${say(r)}`; if (o.mode !== 'walk' || s.over || s.talk) continue; met[o.plan] = (met[o.plan] || 0) + 1; assert.ok(r.inside < 0.15, t); assert.ok(r.jump < 7, t); assert.ok(r.shake < 8, t); } assert.ok(met.street > 3 && met.hold > 3, JSON.stringify(met)); }
});
test('when they are in the very same place they part, bit by bit, to a side that is free', () => {
  for (const [job, x, y, i] of AT) { const s = atHome(), o = works(s, job, x, y, i), p = s.player; put(p, o.x, o.y); let jump = 0; run(s, 1.5, () => { alone1(s); o.t = 0; jump = max(jump, moved(p), moved(o)); }); assert.ok(apart(o, p) > full(o, p) - 2, job + ' ' + apart(o, p)); assert.ok(jump < 7, job + ' ' + jump); assert.ok(geo.clear(p.x, p.y, p.r - 1, 0, 60)); }
});
test('nobody shuts him in: whoever stands in his only way out goes aside within a second', () => {
  const R = geo.world.rooms.find((q) => q.kind === 'home'), at = (u, v) => [R.x + u * Math.cos(R.a) - v * Math.sin(R.a), R.y + u * Math.sin(R.a) + v * Math.cos(R.a)]; let n = 0;
  for (let u = -150; u <= 150; u += 10) for (let v = -110; v <= 110; v += 10) {
    const [x, y] = at(u, v); if (n > 11 || geo.room(x, y, 0) !== R || !geo.clear(x, y, 12, 0, 60)) continue; const ways = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => geo.clear(x + Math.cos(i * 0.785) * 26, y + Math.sin(i * 0.785) * 26, 11, 0, 60)); if (!ways.length || ways.length > 3) continue; const a = ways[ways.length >> 1] * 0.785, out = [x + Math.cos(a) * 90, y + Math.sin(a) * 90]; let ok = true; for (let e = 10; e < 90; e += 8) ok = ok && geo.clear(x + Math.cos(a) * e, y + Math.sin(a) * e, 11, 0, 60); if (!ok) continue; n++; // a corner, and she stands in the way out of it
    const s = atHome(), o = works(s, 'agnes', x + Math.cos(a) * 26, y + Math.sin(a) * 26, 1), p = s.player; put(p, x, y); let t = -1; const line = []; run(s, 4, (i) => { alone1(s); o.t = 0; if (t < 0 && hypot(p.x - x, p.y - y) > 60) t = i / 60; if (i % 20 === 0) line.push(`${(p.x - x) | 0},${(p.y - y) | 0}/${(o.x - x) | 0},${(o.y - y) | 0}`); }, () => { const g = Math.atan2(out[1] - p.y, out[0] - p.x); return { x: Math.cos(g), y: Math.sin(g), aim: g }; }); assert.ok(t >= 0 && t < 2.4, `out of ${u},${v} after ${t}: ${line.join(' ')}`);
  } assert.ok(n > 3, 'corners: ' + n);
  for (const D of R.doors.filter((q) => !q.window)) for (const way of [1, -1]) { const c = Math.cos(D.a) * way, m = Math.sin(D.a) * way, s = atHome(), o = works(s, 'agnes', D.x, D.y, 1), p = s.player, g = geo.push(D.x - c * 34, D.y - m * 34, 11, 0, 60); put(p, g.x, g.y); let t = -1; run(s, 4, (i) => { alone1(s); o.t = 0; if (t < 0 && (p.x - D.x) * c + (p.y - D.y) * m > 40) t = i / 60; }, () => { const a = Math.atan2(D.y + m * 90 - p.y, D.x + c * 90 - p.x); return { x: Math.cos(a), y: Math.sin(a), aim: a }; }); assert.ok(t >= 0 && t < 2.6, `she stands in the door ${D.x | 0},${D.y | 0}, ${way > 0 ? 'out' : 'in'}: ${t}`); } // 74 units at 70 a second, and a second for her
});
test('by day he does not stand inside the men of the watch either, at their posts or on their rounds, and whoever was pushed off his post goes back to it', () => {
  const met = {}; for (const fast of [false, true]) for (let j = 0; j < 14; j++) {
    const s = game('day', 'man', M.x, M.y), o = s.guards[j], keep = () => { alone1(s); s.guards = [o]; }; if (!o) continue; run(s, 1, keep); if (o.z > 20 || !['post', 'patrol'].includes(o.mode)) continue; const kind = o.mode, b = round(o, 60)[0]; if (!b) continue; put(s.player, ...b); const r = walks(s, o, 3, fast), t = `${j} ${o.kind} ${kind} ${fast} ${say(r)}`;
    assert.ok(['post', 'patrol', 'back', 'wary'].includes(o.mode), 'he does not take it for an attack: ' + t + ' ' + o.mode); met[kind] = (met[kind] || 0) + 1; assert.ok(r.inside < 0.15, t); assert.ok(r.jump < 7, t); assert.ok(r.shake < 8, t);
    if (kind === 'post') { put(s.player, M.x, M.y); run(s, 8, keep); assert.equal(o.mode, 'post', t); assert.ok(hypot(o.x - o.post[0], o.y - o.post[1]) < 41, t + ', from his post ' + hypot(o.x - o.post[0], o.y - o.post[1])); }
  } assert.ok(met.post > 5 && met.patrol > 3, JSON.stringify(met));
});
