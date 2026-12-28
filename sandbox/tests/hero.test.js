/* The wolf's real body on the bones of the rig, without a graphics card: in every posture the rules and the film tool know, his paws, hands and jaws are where the rig has them, no bone changes its length by more than a tenth, and every number is one. */
const test = require('node:test'), assert = require('node:assert'), { WW, G, F, RIG, play, blows, meal, whips, drags, grab, resting, fours, REST, ACT, REAL } = require('./bodies_film.js'), { flesh } = require('./bodies_pic.js'), { hypot, max, min, abs } = Math;
const BODY = flesh(F), K = BODY.K, J = K.J, U = WW.body.UNITS, gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), J3 = (a, i) => [a[i], a[i + 1], a[i + 2]];
const CHAIN = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ...['L', 'R'].flatMap((s) => [['clav', 'upper'], ['upper', 'fore'], ['fore', 'hand'], ['hand', 'finger'], ['thigh', 'shin'], ['shin', 'foot'], ['foot', 'toe']].map((l) => l.map((n) => n + s)))];
const SOLE = ['L', 'R'].map((s) => [J['ball' + s][0], 0, J['ball' + s][2]]), BITE = J.head.map((v, i) => v + WW.wolfBody.BITE[i]);
/* What goes wrong at worst while a take is played. */
function worst(take) {
  let holds = 0, late = 0; const w = {}, most =(k, v, t, n) => { if (!(k in w) || v > w[k].v) w[k] = { v, at: `${n || ''} at ${t.toFixed(2)}` }; };
  play(take, (t, p) => {
    if (p.form !== 'wolf' || p.state === 'change') return; assert.equal(G.list.length, 0, 'nothing of the wolf is drawn from round pieces any more');
    for (const a of [K.data, K.more, BODY.data.cloth.pos, BODY.data.cloth.nor]) for (const v of a) if (!Number.isFinite(v)) assert.fail(`not a number at ${t.toFixed(2)}`);
    for (const b of K.bones) { most('longer', b.grow, t, b.name); most('shorter', 1 / b.grow, t, b.name); assert.ok(abs(hypot(...b.skin) - 1) < 1e-6, 'a turn does not stretch: ' + b.name); }
    for (const [a, b] of CHAIN) most('apart', gap(K.end(a), K.bone(b).at), t, a); most('jaws', gap(K.carry('head', BITE), RIG.mouth), t);
    ['L', 'R'].forEach((s, i) => {
      const f = RIG.feet[i], v = gap(K.carry('toe' + s, SOLE[i]), J3(RIG.J[i], 9)), wall = p.state === 'climb' || p.state === 'hang' || p.state === 'pull' || !p.ground; if (f.on && !f.free && wall) { holds++; if (v > 2) late++; }
      most(f.on && !f.free ? (wall ? 'paw on a wall' : 'paw') : 'paw in the air', v, t, s); most('hand', gap(K.bone('finger' + s).at, J3(RIG.J[i + 2], 9)), t, s); });
  }); w.late = { v: late / max(1, holds), at: `of ${holds} pictures` }; return w;
}
const TAKES = { ...Object.fromEntries(Object.entries(REAL).map(([k, f]) => [k, f()])), ...Object.fromEntries(Object.keys(ACT).map((k) => ['blow ' + k, blows([k])])), ...Object.fromEntries(REST.map((k) => ['at rest: ' + k, resting(k)])), meal: meal(3), 'whips': whips(6, 0.16), 'dragging': drags(), 'an edge caught': grab({ hang: 0.6 }), 'a low wall': grab({ low: true, top: 60 }), 'standing up': { secs: 3, after: fours((t) => t > 1) }, 'backwards and sideways': { secs: 4, inp: (t) => ({ x: Math.cos(t * 1.5), y: Math.sin(t * 1.5), aim: 0 }) } };
for (const k in TAKES) test('his body is where the rig is: ' + k, () => {
  const w = worst(TAKES[k]); console.log('# ' + k + ': ' + Object.entries(w).map(([n, o]) => `${n} ${o.v.toFixed(2)} (${o.at.trim()})`).join(', ')); const v = (n) => (w[n] ? w[n].v : 0); assert.ok(w.jaws, 'he was there');
  assert.ok(v('paw') < 2, 'paws on the ground'); assert.ok(w.hand.v < 2, 'hands');
  // his trunk sits further forward than the rig's: at the end of a push up a wall his foot leaves it a little sooner, and stretched out in a leap his feet do not reach as far back
  assert.ok(v('paw on a wall') < 10 && w.late.v < 0.25, 'paws on a wall'); assert.ok(v('paw in the air') < 10, 'paws in the air'); assert.ok(w.jaws.v < 2, 'jaws'); assert.ok(w.longer.v <= 1.1 && w.shorter.v <= 1.1, 'no bone longer or shorter than a tenth'); assert.ok(w.apart.v < 2, 'his limbs hang together');
});

test('no call draws more corners than a card can take', () => {
  const { within, MOST } = WW.body; assert.equal(MOST, 3e7); within(MOST, 1); within(14, 38000); assert.throws(() => within(MOST + 1, 1)); assert.throws(() => within(14, 3e6)); assert.throws(() => within(14, undefined)); assert.throws(() => within(NaN, 1)); // a count that is no number hung a card once
});

test('he is covered: the breeches lie outside his body from the belt to above the knee, behind, before and between the legs', () => {
  const d = BODY.data, near = d.near, hidden = (i) => { const p = J3(near.pos, i * 3), top = p[1] < 1.04 + (p[2] - 0.25) * 0.6, kind = K.bones[near.bone[i * 4]].name; return top && kind === 'pelvis'; }; let n = 0, bare = 0; const cell = (p) => p.map((v) => Math.round(v * 40)).join(), there = new Set(); for (let i = 0; i < d.worn.n; i++) { const p = J3(d.worn.pos, i * 3); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) there.add(cell([p[0] + a / 40, p[1] + b / 40, p[2] + c / 40])); }
  for (let i = 0; i < near.n; i++) if (hidden(i)) { n++; if (!there.has(cell(J3(near.pos, i * 3)))) bare++; } assert.ok(n > 300 && bare === 0, `${bare} of ${n} points bare`);
});
