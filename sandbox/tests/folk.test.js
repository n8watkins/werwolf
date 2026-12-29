// The sculpted townspeople (js/folk.js) on the movements of the game: node --test tests/folk.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs');
const { WW, geo, sim, G, flat } = require('./bodies_pic.js'); require('../js/folk.js'); require('../js/folk_mesh.js'); require('../js/hunt.js'); require('../js/hunt_look.js');
const ALL = WW.body.atOnce(WW.folk.unpack(WW.folkMesh)), F = WW.makeFigures(G), { I } = WW.parts, IDS = Object.keys(ALL), SIDES = ['L', 'R'], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); F.folk.take(ALL);
const WOMEN = ['wife', 'washer', 'fishwife', 'crone', 'maid', 'lady', 'alewife', 'nun', 'cloaked', 'market'], made = [], make = F.folk.make, fit = F.folk.fit; let force = null; F.folk.make = (f, own) => { const P = make(f, own); made.push(P); return P; }; F.folk.fit = (o, age) => (force ? { is: force, dye: {}, carry: WW.folk.CARRIES[force] } : fit(o, age));
/* One of them for some seconds of the game. step(o, t) changes him. Gives his figure. */
function act(is, step, o, secs = 1) { force = is; const s = flat(); s.player.x = 1700; F.reset(); made.length = 0; o = Object.assign({ id: 50, group: 'person', kind: 'porter', look: 12, x: 2000, y: 2000, z: 0, r: 10, tall: 66, heading: 0.4, hp: 18, mode: 'walk', act: 'walk', v: 0 }, o); for (let i = 0; i <= secs * 60; i++) { s.time = i / 60; if (step) step(o, s.time); o.x += (Math.cos(o.heading) * o.v) / 60; o.y += (Math.sin(o.heading) * o.v) / 60; G.clear(); F.person(s, o, o, 1 / 60, false, 0); } force = null; return made[0]; }
/* Where point v of a net is now. */
const at = (K, u, v) => { const p = [u.pos[v * 3], u.pos[v * 3 + 1], u.pos[v * 3 + 2]], q = [0, 0, 0]; for (let i = 0; i < 3; i++) { const w = u.wt[v * 4 + i] / 255; if (w) { const c = K.carry(u.bone[v * 4 + i], p); for (let j = 0; j < 3; j++) q[j] += c[j] * w; } } return q; };
const range = (K, u) => { let lo = 1e9, hi = -1e9; for (let v = 0; v < u.n; v += 3) { const h = at(K, u, v)[1]; lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; };

test('the packed figures are whole, and small enough', () => {
  assert.equal(IDS.length, 21); assert.ok(fs.statSync(__dirname + '/../js/folk_mesh.js').size < 3.4e6);
  for (const id of IDS) for (const k of ['near', 'far', 'load', 'farLoad', 'locks']) {
    const u = ALL[id][k]; if (!u) { assert.ok(!['near', 'far'].includes(k), id + ' ' + k); continue; } assert.ok(u.n < (k === 'near' ? 7000 : k === 'far' ? 1300 : 9000), `${id} ${k} ${u.n}`);
    for (const i of u.idx) assert.ok(i < u.n); for (let v = 0; v < u.n; v++) { assert.equal(u.wt[v * 4] + u.wt[v * 4 + 1] + u.wt[v * 4 + 2], 255); for (let i = 0; i < 3; i++) assert.ok(u.bone[v * 4 + i] < WW.folkMesh.bones.length); }
  }
});
test('whoever stands stands on the ground, as tall as he was made', () => { for (const id of IDS) { const P = act(id), [lo, hi] = range(P.K, P.F.near), tall = P.F.f.tall * 40; assert.ok(lo > -2.5 && lo < 1.5, `${id} soles at ${lo.toFixed(2)}`); assert.ok(hi > tall * 0.88 /* some stoop, or bend their heads under a sack */ && hi < tall * 1.09 + 4, `${id} ${hi.toFixed(1)} of ${tall}`); } });
test('arms and legs keep their length and nothing flies apart, whatever he does', () => {
  const DO = { walk: { v: 50 }, run: { mode: 'flee', act: 'run', fear: 'run', v: 200 }, cower: { mode: 'flee', act: 'cower', fear: 'cower' }, sit: { act: 'sit' }, lift: { act: 'lift' }, buy: { act: 'buy' }, beg: { act: 'beg', talk: 1 }, startle: { mode: 'startle' }, dead: { die: true }, eaten: { die: true, eaten: 0.7 } };
  for (const id of IDS) for (const k in DO) {
    const P = act(id, DO[k].die ? (o, t) => { if (t > 0.3) { o.hp = 0; o.mode = 'dead'; } } : null, DO[k], DO[k].die ? 1.6 : 0.7), { K, F: Q } = P;
    for (const v of K.data) assert.ok(Number.isFinite(v), id + ' ' + k);
    SIDES.forEach((s, i) => { for (const [a, b, l] of [['shoulder', 'elbow', Q.arm[i][0]], ['elbow', 'wrist', Q.arm[i][1]], ['hip', 'knee', Q.leg[i][0]], ['knee', 'ankle', Q.leg[i][1]]]) { const bone = { shoulder: 'arm', elbow: 'fore', hip: 'thigh', knee: 'shin' }[a] + s, d = len(K.carry(bone, Q.J[a + s]), K.carry(bone, Q.J[b + s])); assert.ok(Math.abs(d - l) < 0.1, `${id} ${k} ${bone} ${d.toFixed(2)} for ${l.toFixed(2)}`); }
      for (const [a, b, j] of [['arm', 'fore', 'elbow'], ['thigh', 'shin', 'knee'], ['shin', 'foot', 'ankle']]) assert.ok(len(K.carry(a + s, Q.J[j + s]), K.carry(b + s, Q.J[j + s])) < 0.2, `${id} ${k} comes apart at the ${j}`); });
    const u = Q.near, c = K.from; for (let v = 0; v < u.n; v += 7) assert.ok(len(at(K, u, v), c) < 85, `${id} ${k}: a point ${len(at(K, u, v), c).toFixed(0)} off`);
    if (DO[k].die) assert.ok(range(K, u)[1] < 45, `${id} ${k} lies`);
  }
});
test('a hand belongs to its own arm, so it does not stay behind when the arm goes', () => {
  for (const id of ['porter', 'market', 'baker', 'smith']) { const P = act(id, null, { mode: 'startle' }), u = P.F.near; for (let v = 0; v < u.n; v++) { const m = u.bone[v * 4 + 3] & 31, p = [u.pos[v * 3], u.pos[v * 3 + 1], u.pos[v * 3 + 2]]; if (m !== 18 && m !== 20) continue; for (const s of SIDES) { const d = len(p, P.F.J['wrist' + s]); if (d < 0.12 && u.wt[v * 4] > 200 && u.bone[v * 4] === (s === 'L' ? 3 : 5)) assert.fail(`${id}: a point of the hand hangs on the upper arm`); } } }
});
test('what he carries is his as long as he carries it, and gone when he runs, works or falls', () => {
  for (const id of IDS.filter((k) => ALL[k].load)) { assert.ok(ALL[id].farLoad, id + ' has it far off too'); assert.equal(act(id, null, { v: 50 }).carry, true, id); for (const o of [{ mode: 'flee', act: 'run' }, { act: 'lift' }, { hp: 0, mode: 'dead' }, { carry: 'broom' }, { carry: '' }]) assert.equal(act(id, null, o).carry, false, id + ' ' + JSON.stringify(o)); }
});
test('hands hold what they were sculpted holding, and hang when it is not there', () => {
  const reach = (P, s) => len(P.K.carry('fore' + s, P.F.J['wrist' + s]), P.K.carry('chest', P.F.J['wrist' + s])); for (const s of SIDES) { assert.ok(reach(act('porter'), s) < 0.3); assert.ok(reach(act('porter', null, { carry: '' }), s) > 10, 'no hands at a sack that is not there'); }
});
test('trades and figures fit: women as women, men as men, no child, and always the same clothes for the same person', () => {
  geo.use(WW.newWorld(1)); for (const [kind, lists] of Object.entries(WW.folk.TRADE)) for (const l of lists) for (const id of l) { assert.ok(ALL[id], id); assert.equal(WOMEN.includes(id), ['wife', 'fishwife'].includes(kind), kind + ' ' + id); }
  for (let look = 0; look < 400; look++) for (const kind in WW.folk.TRADE) { const a = fit({ kind, look }), b = fit({ kind, look }); assert.deepEqual(a, b); assert.ok(ALL[a.is]); for (const c of Object.values(a.dye)) assert.ok(c && c.length === 3 && c.every((v) => v > 0 && v < 1)); }
  assert.equal(fit({ kind: 'child', look: 'child' }), null); const watch = ['bill', 'bow', 'lantern', 'captain'].map((kind) => fit({ kind, look: 3 })); for (const a of watch) { assert.equal(a.is, 'watchman'); assert.equal(a.carry, 'arms'); } assert.equal(new Set(watch.map((a) => JSON.stringify(a.dye))).size, 4, 'each kind of man of the watch has colours of his own'); for (const kind of ['knight', 'bear', 'hunter']) assert.equal(fit({ kind, look: 3 }), null); const wives = new Set(Array.from({ length: 60 }, (_, i) => fit({ kind: 'wife', look: 7919 * i }).is)); assert.ok(wives.size >= 6, 'many kinds of women');
});
test('the hunt finds the heart of a sculpted person where it was', () => {
  const s = flat(), o = { id: 50, group: 'person', kind: 'wife', look: 12, x: 2000, y: 2000, z: 0, r: 10, tall: 66, heading: 0.4, hp: 18, mode: 'walk', act: 'walk' }, plain = (() => { const M = WW.makeFolk; WW.makeFolk = null; const f = WW.makeFigures(G); WW.makeFolk = M; return f; })(); s.player.x = 1700; F.reset();
  const look = (f) => { let c; for (let i = 0; i < 30; i++) { G.clear(); c = WW.chestOf(G, false, o, () => f.person(s, o, o, 1 / 60, false, 0)); } return c; }, a = look(F), b = look(plain); assert.ok(a && b && Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h) < 5, JSON.stringify([a, b])); assert.equal(G.note, null);
});
