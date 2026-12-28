/* The wolf's real body on the bones of the rig, without a graphics card: in every posture the rules and the film tool know, his paws, hands and jaws are where the rig has them, no bone changes its length by more than a tenth, and every number is one. */
const test = require('node:test'), assert = require('node:assert'), { WW, G, F, RIG, play, blows, meal, whips, drags, grab, resting, fours, REST, ACT, REAL, man, dead } = require('./bodies_film.js'), { flesh } = require('./bodies_pic.js'), { hypot, max, min, abs } = Math;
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
  // at the end of a push up a wall his foot leaves it a little sooner than the rig's, and stretched out in a leap his feet do not reach quite as far back
  assert.ok(v('paw on a wall') < 5 && w.late.v < 0.05, 'paws on a wall'); assert.ok(v('paw in the air') < 4, 'paws in the air'); assert.ok(w.jaws.v < 2, 'jaws'); assert.ok(w.longer.v <= 1.1 && w.shorter.v <= 1.1, 'no bone longer or shorter than a tenth'); assert.ok(w.apart.v < 2, 'his limbs hang together');
});

test('whoever he drags by the ankle hangs in his jaws: no air between them, backwards, round a corner, dead or alive', () => {
  const gap3 = (c, g) => { const q = [g.x, g.z, g.y], d = [0, 1, 2].map((i) => c[i + 3] - c[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, t = max(0, min(1, d.reduce((s, v, i) => s + (q[i] - c[i]) * v, 0) / l)); return hypot(...d.map((v, i) => c[i] + v * t - q[i])) - (c[6] || 0) * (1 - t) - (c[7] || c[6] || 0) * t; };
  for (const [who, foe] of [['dead', dead({ x: 2044, y: 2006, heading: 0 })], ['alive', man({ x: 2044, y: 2006, heading: 0, hp: 5, mode: 'down' })]]) {
    let n = 0, air = -9, off = 0; play({ secs: 3, start(s) { s.people = [foe]; }, inp: (t) => ({ use: t > 0.2, ...(t < 0.6 ? {} : t < 1.6 ? { x: -1, y: 0 } : { x: -0.5, y: 0.9 }) }) }, (t, p, s, others) => {
      const k = G.list.length; others(); if (!p.drag || p.drag.t < 0.5) return; n++; const g = foe.grip; air = max(air, min(...G.list.slice(k).map((c) => gap3(c, g)))); off = max(off, hypot(RIG.mouth[0] - g.x, RIG.mouth[1] - g.z, RIG.mouth[2] - g.y));
    }); assert.ok(n > 60, who + ': he drags him'); assert.ok(off < 2, `${who}: jaws ${off.toFixed(1)} from the ankle`); assert.ok(air < 1, `${who}: ${air.toFixed(1)} of air between jaws and leg`);
  }
});

test('hanging from an edge his rags hang down past his hips, and do not lie on a floor that is not there', () => {
  let n = 0, low = 9; const C = BODY.data.cloth, SN = C.p.length / 3 / (C.strips.length * 2); play(grab({ hang: 1.2 }), (t, p) => {
    if (p.state !== 'hang' || p.t < 0.6) return; n++; let down = 0; for (let k = 0; k < C.strips.length * 2; k++) down += C.p[k * SN * 3 + 1] - C.p[(k * SN + SN - 1) * 3 + 1]; down /= C.strips.length * 2; low = min(low, down / (C.strips.reduce((s, q) => s + q.seg, 0) / C.strips.length * (SN - 1)));
  }); assert.ok(n > 10, 'he hangs: ' + n); assert.ok(low > 0.7, `on the average only ${(low * 100).toFixed(0)} hundredths of their length below the belt`);
});

test('in deep water he keeps his head out of it', () => {
  const rig = new RIG.constructor(), A = { x: 0, y: 0, z: 0, a: 0, speed: 74, turn: 0, moved: 74 / 60, go: [0, 0, 0], mode: 'ground', low: 1, brake: 0, charge: 0, crouch: 0, vz: 0, atk: null, wd: 17, edge: 0, ex: 0, ey: 0, t: 0, change: 0, howl: 0, stun: 0, side: 0, look: 0, ride: null, dir: 0, on: true, rear: 0, power: 0, level: 0, sprint: 0, eat: null, grip: false, drag: null, ease: 0, prey: null, g: null, reach: null, hop: null, claw: -1, slope: 0, across: 0, up: 0, glide: 0, slip: 0, deep: 44 };
  for (let i = 0; i < 180; i++) { A.x += 74 / 60; rig.solve(A, 1 / 60, () => 0); if (i > 60) assert.ok(rig.mouth[1] > 47, 'his jaws are ' + (rig.mouth[1] - 44).toFixed(1) + ' above the water'); }
});

test('dead he lies flat: every paw, the jaws and the belly on the ground, and he keeps still', () => {
  let was = null, moved = 0, n = 0; play({ secs: 4, after(p, t, s) { if (t > 0.3 && !s.over) { p.hp = 0; s.over = { why: 'dead', t: 0 }; } } }, (t) => {
    if (t < 2.5) return; n++; const at = [...RIG.J.flatMap((J) => [J[9], J[10], J[11]]), ...RIG.mouth]; for (let i = 1; i < 12; i += 3) assert.ok(abs(at[i]) < 4, `a paw ${at[i].toFixed(1)} above the ground`); assert.ok(RIG.mouth[1] < 12 && RIG.mouth[1] > 0, 'his head: ' + RIG.mouth[1].toFixed(1)); assert.ok(RIG.H[1] < 14 && RIG.C[1] < 22, `hips ${RIG.H[1].toFixed(0)}, chest ${RIG.C[1].toFixed(0)}`);
    if (was) moved = max(moved, ...at.map((v, i) => abs(v - was[i]))); was = at;
  }); assert.ok(n > 60 && moved < 0.05, 'he moves ' + moved.toFixed(2));
});

test('no call draws more corners than a card can take', () => {
  const { within, MOST } = WW.body; assert.equal(MOST, 3e7); within(MOST, 1); within(14, 38000); assert.throws(() => within(MOST + 1, 1)); assert.throws(() => within(14, 3e6)); assert.throws(() => within(14, undefined)); assert.throws(() => within(NaN, 1)); // a count that is no number hung a card once
});

/* A card that is none: it notes what it is told. */
function card() {
  const src = new Map(), listen = {}, C = { programs: [], attribs: [], draws: [], lost: false, listen }; C.gl = new Proxy({}, { get(o, k) {
    if (/^[A-Z_0-9]+$/.test(String(k))) return k; if (k === 'createShader') return () => ({}); if (k === 'createProgram') return () => { const p = []; C.programs.push(p); return p; }; if (k === 'shaderSource') return (s, t) => { src.set(s, t); }; if (k === 'attachShader') return (p, s) => { p.push(src.get(s)); };
    if (k === 'vertexAttribPointer') return (loc, size, type) => { C.attribs.push([size, type]); }; if (k === 'drawElements') return (m, n) => { C.draws.push(n); }; if (k === 'drawArraysInstanced') return (m, a, n, i) => { C.draws.push(n * i); };
    if (k === 'getProgramParameter') return (p, q) => (q === 'LINK_STATUS' ? true : 0); if (k === 'getParameter') return () => 0; if (k === 'getExtension') return () => null; if (k === 'isContextLost') return () => C.lost; return () => ({});
  } }); C.G = WW.makeGfx({ width: 1280, height: 720, getContext: () => C.gl, addEventListener: (k, f) => { listen[k] = f; } }); return C;
}
test('on a card: no first half of a program reads a shadow map, no corner carries three bytes or shorts, a change of quality leaves nobody out, and a lost picture is made anew', async () => {
  globalThis.createImageBitmap = async (b, o) => ({ width: 8, height: 8, close() {} }); const until = async (f, what) => { for (let i = 0; i < 400 && !f(); i++) await new Promise((ok) => setTimeout(ok, 10)); assert.ok(f(), what); };
  for (const q of ['low', 'high']) {
    const C = card(), G = C.G; G.setQuality(q); const old = C.programs.length, seen = C.attribs.length, W = WW.makeWolfBody(G), show = () => { G.clear(); W.show(RIG, 1 / 60, { a: 0, fast: 0, floor: 0, dead: false, angry: 0, red: false, rim: 1, fade: 0, shine: 0, hurt: [1, 0, 0, 0] }); }, paint = () => { show(); assert.deepEqual(G.bodies, [W]); C.draws.length = 0; W.cast(new Float32Array(16)); const n = C.draws.length; W.draw(() => {}); return [n, C.draws.length - n]; };
    W.take(BODY.data); await until(() => W.ready, q + ': he gets ready'); const mine = C.programs.slice(old); assert.ok(mine.length >= 9, mine.length + ' programs'); for (const [v, f] of mine) { assert.ok(v && f, 'two halves'); assert.ok(!/uniform\s+(\w+\s+)?sampler\w*Shadow/.test(v), 'reads a shadow map:\n' + v.slice(-600)); }
    for (const [size, type] of C.attribs.slice(seen)) assert.ok(type === 'FLOAT' || size === 4 || size === 2, size + ' of ' + type); const all = paint(); assert.ok(all[0] >= 4 && all[1] >= 6, q + ': his shadow and himself: ' + all); for (const n of C.draws) assert.ok(n > 0 && n <= WW.body.MOST, 'corners in one call: ' + n);
    for (const other of ['mid', 'high', 'low', q]) { G.setQuality(other); assert.ok(paint()[1] >= 6, 'from ' + q + ' to ' + other); }
    C.lost = true; C.listen.webglcontextlost({ preventDefault() {} }); assert.deepEqual(paint(), [0, 0], 'nothing is drawn on a lost card'); C.lost = false; C.listen.webglcontextrestored(); const n = C.programs.length; show(); W.draw(() => {}); assert.ok(!W.ready); await until(() => W.ready, 'he comes back'); assert.ok(C.programs.length >= n + mine.length, 'with new programs'); assert.deepEqual(paint(), all, 'and whole');
  }
  delete globalThis.createImageBitmap;
});

test('he is covered: the breeches lie outside his body from the belt to above the knee, behind, before and between the legs', () => {
  const d = BODY.data, near = d.near, hidden = (i) => { const p = J3(near.pos, i * 3), top = p[1] < 1.04 + (p[2] - 0.25) * 0.6, kind = K.bones[near.bone[i * 4]].name; return top && kind === 'pelvis'; }; let n = 0, bare = 0; const cell = (p) => p.map((v) => Math.round(v * 40)).join(), there = new Set(); for (let i = 0; i < d.worn.n; i++) { const p = J3(d.worn.pos, i * 3); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) there.add(cell([p[0] + a / 40, p[1] + b / 40, p[2] + c / 40])); }
  for (let i = 0; i < near.n; i++) if (hidden(i)) { n++; if (!there.has(cell(J3(near.pos, i * 3)))) bare++; } assert.ok(n > 300 && bare === 0, `${bare} of ${n} points bare`);
});
