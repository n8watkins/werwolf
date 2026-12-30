// The sculpted Black Knight (js/knight.js) on the poses of his fight: node --test tests/knight.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs');
const film = require('./knight_film.js'), { WW, G, F, scene, play, step, pieces } = film; require('../js/folk.js'); require('../js/knight.js'); require('../js/knight_mesh.js');
const net = WW.body.atOnce(WW.knight.unpack(WW.knightMesh)), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), BLOWS = WW.BOSS.knight.moves.map((m) => m.k), BIG = WW.BOSS.knight.size, old = { boss: F.boss, reset: F.reset }, own = WW.makeFigures(G); own.lord.take(net); G.bodies = [];
const clear = G.clear; G.clear = () => { clear.call(G); G.bodies = []; };
const as = (f) => { F.boss = f.boss; F.reset = f.reset; F.reset(); }, him = () => G.bodies[G.bodies.length - 1], at = (P, v) => { const u = P.F.near, p = [u.pos[v * 3], u.pos[v * 3 + 1], u.pos[v * 3 + 2]], q = [0, 0, 0]; for (let i = 0; i < 3; i++) { const w = u.wt[v * 4 + i] / 255; if (w) P.K.carry(u.bone[v * 4 + i], p).forEach((c, j) => { q[j] += c * w; }); } return q; };

test('he is whole, and small enough to be loaded behind the game', () => {
  assert.ok(fs.statSync(__dirname + '/../js/knight_mesh.js').size < 700 * 1024); for (const k of ['near', 'far']) { const u = net[k]; assert.ok(u.n > 1000 && u.n < 65536); for (const i of u.idx) assert.ok(i < u.n); for (let v = 0; v < u.n; v++) { assert.equal(u.wt[v * 4] + u.wt[v * 4 + 1] + u.wt[v * 4 + 2], 255); for (let i = 0; i < 3; i++) assert.ok(u.bone[v * 4 + i] < WW.knightMesh.bones.length); } }
});
test('his sword and his shield are where the fight has them, in every blow', () => {
  for (const k of [...BLOWS, 'guard', 'tired', 'reel', 'idle']) {
    const want = []; as(old); play(scene(), k, () => { const w = pieces({ o: { heading: 0, x: 0, y: 0, z: 0 } }).w; want.push([w.hilt, w.tip, w.shield]); }, 0.6);
    let i = 0, far = 0, wide = 0, whole = 0; as(own); play(scene(), k, () => { const [hilt, tip, board] = want[i++], P = him(); assert.ok(P, k + ': he is drawn'); const d = tip.map((v, c) => v - hilt[c]), l = Math.hypot(...d), point = P.K.carry('sword', [0, 2.1 * BIG, 0]), to = point.map((v, c) => v - hilt[c]), on = (to[0] * d[0] + to[1] * d[1] + to[2] * d[2]) / l; far = Math.max(far, Math.sqrt(Math.max(0, Math.hypot(...to) ** 2 - on * on))); if (l > 75 * BIG /* the whole blade, not one that is in the ground */) { whole++; far = Math.max(far, len(point, tip) - 1.5); } wide = Math.max(wide, len(P.K.bone('shield').at, board)); for (const v of P.K.data) assert.ok(Number.isFinite(v), k); }, 0.6);
    assert.ok(i > 30, k); if (k !== 'tired') assert.ok(whole > 10, `${k}: the whole blade is seen in ${whole} pictures`); assert.ok(far < 2.5, `${k}: the point is ${far.toFixed(1)} off`); assert.ok(wide < 8 * BIG /* his fist is behind it, and his elbow is his own */, `${k}: the shield is ${wide.toFixed(1)} off`);
  }
});
test('his hands are on the grip, and dead he lies on the ground', () => {
  as(own); const sc = scene(); play(sc, 'sweep', () => { const P = him(); assert.ok(len(P.K.carry('foreR', P.F.J.palmR), P.grip) < 4.5, 'the hand is at the sword'); }); sc.o.mode = 'dead'; sc.o.hp = 0; for (let i = 0; i < 180; i++) step(sc);
  const P = him(); assert.ok(P.lies + P.own > 0.95); let lo = 1e9, hi = -1e9; for (let v = 0; v < P.F.near.n; v += 5) { const m = P.F.near.bone[v * 4 + 3]; if (m === 1 || m === 5) { const h = at(P, v)[1]; lo = Math.min(lo, h); hi = Math.max(hi, h); } } assert.ok(lo > -3 && lo < 3 && hi < 22, `iron and leather lie between ${lo.toFixed(1)} and ${hi.toFixed(1)}`); assert.equal(P.light[2], 0); as(old);
});
test('he falls from where he stood, on his face over his own shield, with his cloak on his back', () => {
  for (const from of ['guard', 'slam', 'lunge']) {
    as(own); const sc = scene(), names = ['hips', 'chest', 'head', 'handR', 'handL', 'footL', 'footR', 'shield']; let was = null, jump = 0, on = ''; play(sc, from, () => {}, 0.2); sc.o.mode = 'dead'; sc.o.hp = 0;
    for (let i = 0; i < 200; i++) { step(sc); const P = him(), now = names.map((n) => P.K.bone(n).at.slice()); if (was) now.forEach((v, j) => { const d = len(v, was[j]); if (d > jump) { jump = d; on = names[j] + ' at ' + (i / 60).toFixed(2); } }); was = now; }
    assert.ok(jump < 9, `${from}: ${on} jumps ${jump.toFixed(1)}`); const P = him(), K = P.K, z = sc.o.z, mid = K.bone('chest').at, board = K.bone('shield').at; assert.ok(Math.hypot(mid[0] - board[0], mid[2] - board[2]) < 26 && board[1] < mid[1], from + ': his shield is under him'); assert.ok(K.carry('chest', [0, 1.4, -1])[1] < K.carry('chest', [0, 1.4, 1])[1], 'he lies on his face');
    for (let i = 0; i < 3; i++) { const e = K.carry('cape' + i + 'b', P.F.J['cape' + i + '2']), h = K.bone('hips').at; assert.ok(Math.hypot(e[0] - h[0], e[2] - h[2]) < 46 && e[1] - z < 30, `${from}: strip ${i} of his cloak lies on him`); }
  } as(old);
});
test('until he is there he is drawn as before', () => { const f = WW.makeFigures(G); as(f); play(scene(), 'guard', () => { assert.equal(G.bodies.length, 0); assert.ok(G.caps.length > 20); }, 0.2); as(old); });
