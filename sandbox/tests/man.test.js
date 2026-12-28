/* Tom's real body on the cones of the game's man, without a graphics card, played by the real rules: every number is one, boots that stand do not slide and come down where the rules have them, hands that hold are where they hold, knees and elbows bend the right way, no bone changes its length by more than a tenth.
 * The rules only say where he is; his boots and hands are where man() in js/figures.js puts them, so that is what he is measured by. */
const test = require('node:test'), assert = require('node:assert'), { WW, G, flat, person, flesh } = require('./bodies_pic.js'), { sin, cos, hypot, abs, max, min, PI } = Math, DT = 1 / 60, F = WW.makeFigures(G), TOM = person(F), BEAST = flesh(F), K = TOM.K, J = K.J, U = WW.body.UNITS;
const SIDES = ['L', 'R'], add = (a, b, t) => a.map((v, i) => v + b[i] * (t === undefined ? 1 : t)), sub = (a, b) => add(a, b, -1), gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => a.map((v) => v / hypot(...a)), mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), finite = (...lists) => lists.every((a) => { for (const v of a) if (!Number.isFinite(v)) return false; return true; });
let told = null; const show = TOM.show; TOM.show = (b, dt, o) => { told = o; show(b, dt, o); }; // what js/wolf.js asks of him in this picture
/* take: { secs, inp(t), parts, at: [x, y], a, before(s, p), after(p, t, s) after the rules, form }. see(p, t, s) is called with his bones where they would be drawn. */
function play(take, see) {
  const s = flat(take.parts || [], { form: take.form || 'man' }), p = s.player; s.people = []; if (take.at) { p.x = take.at[0]; p.y = take.at[1]; } if (take.before) take.before(s, p); F.reset();
  for (let i = 0; i < take.secs * 60; i++) { const t = i * DT; WW.sim.step(s, take.inp ? take.inp(t, p) : {}); if (take.after) take.after(p, t, s); G.clear(); told = null; F.player(s, { x: p.x, y: p.y, z: p.z }, DT, 0); see(p, t, s); } return s;
}
const E = { x: 1, y: 0 }, R = { x: 1, y: 0, run: true }, wall = (top) => ({ parts: [{ x: 2300, y: 2000, hw: 200, hd: 300, top, climb: true }], at: [2050, 2000], secs: 3, up: true, inp: (t) => (t < 2.2 ? { x: 1, y: 0, run: t > 0.1, jump: t > 0.3 && t < 1.2 } : {}) }), kill = (when) => (p, t, s) => { if (t > when && !s.over) { p.hp = 0; s.over = { why: 'dead', t: 0 }; } };
const TAKES = {
  'standing': { secs: 12, steady: true }, 'walking': { secs: 5, inp: () => E, steady: true }, 'running': { secs: 4, inp: () => R, steady: true }, 'sneaking': { secs: 5, inp: (t) => ({ x: t < 3.5 ? 1 : 0, y: 0, drop: t > 0.2 && t < 4.2 }) },
  'start and stop': { secs: 6, inp: (t) => (t % 2 < 1 ? E : {}) }, 'run and halt': { secs: 6, inp: (t) => (t % 2 < 1.2 ? R : {}) }, 'about turn': { secs: 5, inp: (t) => ({ x: t % 2 < 1 ? 1 : -1, y: 0, run: t > 2.5 }) }, 'round a corner': { secs: 4, inp: (t) => ({ x: cos(t * 2), y: sin(t * 2), run: t > 2 }) },
  'a jump': { secs: 2.4, inp: (t) => ({ jump: t > 0.4 && t < 0.6 }) }, 'a jump as he runs': { secs: 3, inp: (t) => ({ ...R, jump: t > 0.9 && t < 1.1 }) }, 'over a low wall': wall(40), 'up a wall': wall(78), 'up a higher wall': wall(96),
  'struck': { secs: 2, after: (p, t) => { p.stun = t > 0.4 && t < 1.2 ? 1.2 - t : 0; p.hurt = t > 0.4 ? max(0, 0.7 - t) : 0; } }, 'struck as he runs': { secs: 2, inp: (t) => (t < 0.8 ? R : {}), after: (p, t) => { p.stun = t > 0.8 && t < 1.5 ? 1.5 - t : 0; } },
  'dead': { secs: 4, after: kill(0.4) }, 'dead as he runs': { secs: 4, inp: (t) => (t < 1 ? R : {}), after: kill(1) }, 'dead in the air': { secs: 4, inp: (t) => ({ ...R, jump: t > 0.6 && t < 0.8 }), after: kill(0.9) },
};
const HANGS = [['pelvis', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ...SIDES.flatMap((s) => [['thigh', 'shin'], ['shin', 'foot'], ['foot', 'toe'], ['clav', 'upper'], ['upper', 'fore'], ['fore', 'hand'], ['hand', 'finger'], ['finger', 'ends']].map((l) => l.map((n) => n + s)))];
/* What goes wrong at worst while a take is played: the worst of each thing, and when. */
function worst(take) {
  const w = {}, most = (k, v, t, n) => { if (!(k in w) || v > w[k].v) w[k] = { v, at: `${n || ''} at ${t.toFixed(2)}`.trim() }; }; let was = null, feet = 0, slid = 0, held = 0;
  play(take, (p, t, s) => {
    assert.equal(G.list.length, 0, 'nothing of him is drawn from round pieces any more'); if (!finite(K.data, K.more, K.from)) assert.fail(`not a number at ${t.toFixed(2)}`);
    for (const b of K.bones) { most('longer', b.grow, t, b.name); most('shorter', 1 / b.grow, t, b.name); assert.ok(abs(hypot(...b.skin) - 1) < 1e-6, 'a turn does not stretch: ' + b.name); } for (const [a, b] of HANGS) most('apart', gap(K.end(a), K.bone(b).at), t, a);
    const dead = !!s.over, C = WW.person.read(F.cones), P = TOM.posture, on = [cos(F.P.a), 0, sin(F.P.a)], now = SIDES.map((e, i) => {
      const at = (n) => K.bone(n + e).at, hip = at('thigh'), ankle = at('foot'), ball = at('toe'), sh = at('upper'), wrist = at('hand'), hand = K.bone('hand' + e), f = P.feet.f[i], stands = f.on && !told.loose;
      most('leg', gap(hip, ankle) / P.leg, t, e); if (p.state !== 'pull') most('in the ground', p.z - (ball[1] - P.foot.ball), t, e); else if (told.steps && told.steps[i].w === 1 && ball[1] < p.grab.z - 1) most('in the wall', ball[0] - P.foot.ball - 2100, t, e);
      if (!dead) { const thigh = unit(sub(at('shin'), hip)), shin = unit(sub(ankle, at('shin'))), across = WW.body.q.qrot(K.bone('pelvis').skin, [1, 0, 0]); most('knee wrong', dot([thigh[1] * shin[2] - thigh[2] * shin[1], thigh[2] * shin[0] - thigh[0] * shin[2], thigh[0] * shin[1] - thigh[1] * shin[0]], across), t, e); const arm = sub(wrist, sh); if (arm[1] < -0.5 * hypot(...arm)) most('elbow before', dot(sub(at('fore'), mid(sh, wrist)), on), t, e); }
      if (take.steady && t > 1 && was && stands && !was[i].stands) most('comes down off', hypot(ball[0] - C.legs[i].ball[0], ball[2] - C.legs[i].ball[2]), t, e); if (take.steady && t > 1 && !stands) most('in the air off', hypot(ball[0] - C.legs[i].ball[0], ball[2] - C.legs[i].ball[2]), t, e);
      if (told.hold && told.hold[i].w > 0.999) { held++; const h = told.hold[i]; most('holds off', gap(add(add(wrist, h.dir, hand.long * 0.8), h.back, -0.9), h.at), t, e); } return { ball, stands };
    });
    if (was) now.forEach((o, i) => { if (o.stands && was[i].stands) { const v = hypot(o.ball[0] - was[i].ball[0], o.ball[2] - was[i].ball[2]); feet++; if (v > 0.4) slid++; most('slides', v, t, SIDES[i]); if (take.steady && t > 1) most('slides on the way', v, t, SIDES[i]); } }); was = now;
  }); w.slid = { v: slid / max(1, feet), at: `of ${feet} pictures` }; w.held = { v: held, at: 'pictures' }; return w;
}
for (const k in TAKES) test('his body is hung on the bones of the game: ' + k, () => {
  const take = TAKES[k], w = worst(take), v = (n) => (w[n] ? w[n].v : 0); console.log('# ' + k + ': ' + Object.entries(w).map(([n, o]) => `${n} ${o.v.toFixed(3)} (${o.at})`).join(', '));
  assert.ok(v('longer') <= 1.1 && v('shorter') <= 1.1, 'no bone longer or shorter than a tenth'); assert.ok(v('leg') < 1.03, 'no leg stretched'); assert.ok(v('apart') < 1, 'his limbs hang together'); assert.ok(v('in the ground') < 0.1, 'no boot in the ground');
  assert.ok(v('in the wall') < 1, 'no boot in the wall'); if (w['knee wrong']) assert.ok(v('knee wrong') < 0.02, 'a shin only bends back against its thigh'); if (w['elbow before']) assert.ok(v('elbow before') < 0.5, 'elbows bend back, or the arm is straight');
  // at a run a boot is drawn along for the last picture before it leaves the ground, because his leg does not reach it any more: one unit is two and a half centimetres
  assert.ok(v('slid') < 0.04, 'boots do not slide'); assert.ok(v('slides') < 1.1, 'and none jumps'); if (take.steady) { assert.ok(v('comes down off') < 2, 'boots come down where the cones have them'); assert.ok(v('slides on the way') < 0.8, 'and lie still'); }
  if (take.up) { assert.ok(v('held') >= 10, 'he holds on to the edge'); assert.ok(v('holds off') < 2, 'hands are where they hold'); }
});

test('in deep water he stands to his chest in it and wades, both hands at the top of it', () => {
  let n = 0; play({ secs: 4, inp: (t) => (t > 1.5 ? E : {}), before: (s) => { WW.geo.world.water = () => 0; WW.geo.world.ground = () => -90; WW.geo.world.floorAt = undefined; s.player.z = -44; } }, (p, t) => { if (!p.wet || t < 1) return; n++; const top = WW.geo.world.water(p.x, p.y), high = K.carry('head', J.headEnd)[1]; assert.ok(high - top > 20 && high - top < 36, `his head ${(high - top).toFixed(0)} over the water`); for (const s of SIDES) { const h = K.end('hand' + s)[1] - top; assert.ok(abs(h) < 7, `a hand ${h.toFixed(1)} from it at ${t.toFixed(2)}`); } }); assert.ok(n > 100, 'he was in it: ' + n);
});

/* How far a bone leans forward from upright, radians. */
const leans = (n) => { const u = WW.body.q.qrot(K.bone(n).skin, [0, 1, 0]); return Math.atan2(u[0] * cos(F.P.a) + u[2] * sin(F.P.a), u[1]); };
test('what happens to him is seen in his posture: struck he doubles up with an arm across his belly, sneaking he goes low, over an edge he bends down to it', () => {
  const most = (take, from, to, f) => { let m = -Infinity; play(take, (p, t) => { if (t >= from && t <= to) m = max(m, f(p, t)); }); return m; }, chest = () => leans('chest'), low = (p) => -(K.bone('head').at[1] - p.z);
  assert.ok(most(TAKES.standing, 1, 9, chest) < 0.15, 'upright when he stands'); assert.ok(most(TAKES.struck, 0.6, 1.2, chest) > 0.45, 'struck'); assert.ok(most(TAKES.struck, 1.8, 2, chest) < 0.2, 'and up again');
  const aside = (p) => { const q = K.end('handL'); return -abs((q[0] - p.x) * -sin(F.P.a) + (q[2] - p.y) * cos(F.P.a)); }, hangs = -most(TAKES.standing, 1, 9, aside), held = -most(TAKES.struck, 0.9, 1.1, aside); console.log(`# his left hand hangs ${hangs.toFixed(1)} from his middle, struck ${held.toFixed(1)}`); assert.ok(held < 5 && hangs > 7, 'a hand before his belly'); assert.ok(most(TAKES.sneaking, 1, 3, chest) > 0.4, 'sneaking'); const down = -most(TAKES.sneaking, 1, 3, low), tall = -most(TAKES.standing, 1, 9, low); console.log(`# his head stands ${tall.toFixed(1)} high, sneaking ${down.toFixed(1)}`); assert.ok(down < tall * 0.85 && down > tall * 0.55, 'lower, but not on his knees'); assert.ok(most(TAKES['up a wall'], 0.5, 3, (p) => (p.state === 'pull' ? chest() : -9)) > 0.8, 'over an edge');
});

test('dead he lies on the ground, not over it and not in it', () => {
  const m = TOM.data.far, skin = (p) => { const low = {}; for (let v = 0; v < m.n; v++) { const at = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]; let y = 0, w = 0; for (let c = 0; c < 3; c++) { const k = m.wt[v * 4 + c]; if (k) { y += K.carry(m.bone[v * 4 + c], at)[1] * k; w += k; } } const n = K.bones[m.bone[v * 4]].name; low[n] = min(n in low ? low[n] : 1e9, y / w - p.z); } return low; };
  for (const k of ['dead', 'dead as he runs']) { let end = null; play(TAKES[k], (p, t) => { if (t > 3.9) end = skin(p); }); console.log(`# ${k}, his skin over the ground: ` + Object.entries(end).map(([n, y]) => n + ' ' + y.toFixed(1)).join(', ')); for (const n of ['chest', 'pelvis', 'handL', 'handR', 'footL', 'footR']) assert.ok(end[n] < 1, n + ' lies ' + end[n].toFixed(1) + ' over the ground'); assert.ok(end.head < 1.5, 'his head too, on its hair'); for (const n in end) assert.ok(end[n] > -0.9, n + ' is in the ground'); }
});

test('he is a grown man of one size, whatever he does', () => {
  const long = K.bones.map((b) => b.long); let low = 1e9, high = 0; play({ secs: 8 }, (p, t) => { if (t < 1) return; const top = K.carry('head', J.headEnd)[1] - p.z; low = min(low, top); high = max(high, top); }); assert.ok(low > 1.72 * U && high < 1.86 * U, `standing ${(low / U).toFixed(2)} to ${(high / U).toFixed(2)} m`);
  play({ secs: 3, inp: (t) => ({ ...R, jump: t > 1 && t < 1.2 }) }, () => {}); assert.deepEqual(K.bones.map((b) => b.long), long);
});

test('whatever keys are pressed, he stays a body: a minute of all of them at once', () => {
  let seed = 5; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), key = {}; let next = 0, seen = new Set(); play({ secs: 60, parts: [{ x: 2300, y: 2000, hw: 120, hd: 300, top: 78, climb: true }, { x: 1700, y: 2000, hw: 100, hd: 200, top: 40, climb: true }, { x: 2000, y: 2320, hw: 400, hd: 60, top: 140, climb: true }], inp: (t) => { if (t >= next) { next = t + 0.1 + rnd() * 0.6; const a = rnd() * 6.3, go = rnd() < 0.8 ? 1 : 0; Object.assign(key, { x: cos(a) * go, y: sin(a) * go, run: rnd() < 0.6, jump: rnd() < 0.4, drop: rnd() < 0.15, change: rnd() < 0.10 }); } return key; } }, (p, t) => {
    seen.add(p.state + (p.ground ? '' : ' in the air') + ' ' + p.form); for (const b of [TOM, BEAST]) assert.ok(finite(b.K.data, b.K.more, b.K.from), `a number at ${t.toFixed(2)}`); if (p.form === 'man' && p.state !== 'change') { for (const b of K.bones) assert.ok(b.grow <= 1.1 && b.grow >= 0.9, `${b.name} ${b.grow.toFixed(2)} at ${t.toFixed(2)}`); for (const [a, b] of HANGS) assert.ok(gap(K.end(a), K.bone(b).at) < 1, `${a} hangs on at ${t.toFixed(2)}`); }
  }); console.log('# he was: ' + [...seen].join(', ')); assert.ok(seen.size > 6, 'and he did all sorts of things');
});

test('the change: down on his knees, doubled over, one body goes while the other comes, dark in the middle, and nothing glows', () => {
  for (const [from, to] of [['man', 'wolf'], ['wolf', 'man']]) {
    let n = 0, last = null, darkest = 0, down = 0, bent = 0, out = 0, back = 0, start = 0, steam = 0; const spot = G.sprite; G.sprite = (x, h, y, size, c, a) => { steam++; assert.ok(max(...c) < 0.8 && a < 0.5, 'steam and no light'); };
    try { play({ secs: 4, form: from, inp: (t) => ({ change: abs(t - 0.5) < 0.009 }) }, (p, t) => {
      const M = TOM.K.melt, W = BEAST.K.melt; if (p.state !== 'change' || p.change <= 0 || p.change >= 1) { assert.equal(M, null); assert.equal(W, null); if (n && !back) back = t; return; } if (!n++) start = t; assert.ok(M && W, 'both are there while he changes'); assert.equal(M.side, -1); assert.equal(W.side, 1); assert.deepEqual(M.at, W.at, 'it begins at one place'); assert.equal(M.far, W.far);
      assert.ok(finite(K.data, BEAST.K.data, M.at) && gap(M.at, K.bone('chest').at) < 20, 'between his shoulder blades'); darkest = max(darkest, M.dark); if (last !== null) { const d = to === 'wolf' ? M.far - last : last - M.far; assert.ok(d >= 0 && d < 0.06, 'step by step: ' + d); } last = M.far;
      if (M.far > 0.55) out = max(out, ...SIDES.map((s) => gap(K.end('hand' + s), K.bone('spine').at)));
      if (M.far > 0.05 && M.far < 0.9) { down = max(down, ...SIDES.map((s) => K.bone('shin' + s).at[1] - p.z)); bent = max(bent, K.carry('head', J.headEnd)[1] - p.z); }
    }); } finally { G.sprite = spot; }
    assert.ok(n > 60 && n < 90, to + ': pictures ' + n); assert.equal(last, to === 'wolf' ? 1 : 0); assert.ok(darkest > 0.7 && darkest < 0.9, 'dark, and no black hole: ' + darkest); assert.ok(down < 8, `both knees on the ground: ${down.toFixed(1)} units`); assert.ok(bent < 46, `bent over: his head at ${bent.toFixed(0)} units`); assert.ok(steam > 100, 'steam: ' + steam); assert.ok(out < 28, `no hand is left lying out there while the rest of him is gone: ${out.toFixed(1)} units`); console.log(`# to ${to}: hands at most ${out.toFixed(1)} units from his middle,${(back - start).toFixed(2)} s, knees at most ${down.toFixed(1)}, head at most ${bent.toFixed(1)} units up, ${steam} spots of steam`);
  }
});

test('back as a man he gets up from his knees in his own time, and quicker when he has to run', () => {
  for (const [inp, most] of [[() => ({}), 1.0], [() => R, 0.6]]) { let since = 0, up = 0; play({ secs: 4, form: 'wolf', inp: (t) => (t < 0.5 || t > 0.52 ? (since ? inp() : {}) : { change: true }) }, (p, t) => { if (p.form === 'man' && p.state !== 'change' && !since) since = t; if (since && !up && told.kneel === 0 && told.fold === 0) up = t; }); assert.ok(since && up - since > 0.15 && up - since < most, `up after ${(up - since).toFixed(2)} s`); }
});

test('his eyes blink and move, his head comes after them, and he looks at whoever he talks to', () => {
  let shut = 0, was = 0, far = [0, 0], quick = 0, slow = 0, eye = null, head = null; play({ secs: 40 }, () => { const A = TOM.face; if (A.blink > 0.5 && was <= 0.5) shut++; was = A.blink; far = [min(far[0], A.look[0]), max(far[1], A.look[0])]; if (eye !== null) { quick = max(quick, abs(A.gaze[0] - eye)); slow = max(slow, abs(A.look[0] - head)); } eye = A.gaze[0]; head = A.look[0]; });
  assert.ok(shut >= 8 && shut <= 25, shut + ' blinks in forty seconds'); assert.ok(far[0] < -0.2 && far[1] > 0.2 && far[0] > -0.9 && far[1] < 0.9, 'he looks about, and never like an owl: ' + far); assert.ok(quick > 3 * slow, 'eyes are quicker than the head');
  for (const y of [1960, 2040]) { const foe = { id: 9, x: 2045, y, z: 0, tall: 66 }; let off = 9; play({ secs: 3, before: (s) => { s.people = [foe]; }, after: (p, t, s) => { s.people = [foe]; s.talk = { id: 9 }; } }, (p, t) => { if (t < 2) return; const e = mid(K.bone('eyeL').at, K.bone('eyeR').at), to = unit(sub([foe.x, 66 * 0.92, foe.y], e)), sees = WW.body.q.qrot(K.bone('eyeL').skin, [0, 0, -1]); off = min(off, Math.acos(min(1, dot(to, sees)))); }); assert.ok(off < 0.15, `his eyes are ${off.toFixed(2)} from the other's`); }
});

test('he is covered: skin only at face, throat, breast, forearms and hands', () => {
  const m = TOM.data.near; let n = 0; for (let i = 0; i < m.n; i++) { if (m.bone[i * 4 + 3] !== 0) continue; n++; const x = abs(m.pos[i * 3]), y = m.pos[i * 3 + 1]; assert.ok(y > 1.22 || x > 0.30, `skin at ${x.toFixed(2)}, ${y.toFixed(2)}`); } assert.ok(n > 3000, n + ' points of skin');
});

test('no hair grows through his face: nothing of his locks lies under the skin between brow and beard', () => {
  const m = TOM.data.near, cell = (x, y, z) => ((x + 1) * 200 | 0) * 1e6 + (y * 200 | 0) * 1e3 + ((z + 1) * 200 | 0), at = new Map(); for (let i = 0; i < m.n; i++) if (m.pos[i * 3 + 1] > 1.55 && m.bone[i * 4 + 3] === 0) { const k = cell(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
  let n = 0, deep = 0, worst = 0; const [mx, my] = TOM.data.at; for (const h of TOM.data.hair) for (let l = 0; l < h.n; l++) { if (h.look[l * 4 + 1] !== 0) continue; for (let q = 2; q < 7; q++) { const x = h.at[q][l * 4], y = h.at[q][l * 4 + 1], z = h.at[q][l * 4 + 2]; if (abs(x - mx) > 0.055 || y > my + 0.045 || y < my - 0.09 || z > -0.06) continue; let best = 9, over = 0; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (let c = -2; c < 3; c++) for (const i of at.get(cell(x + a / 200, y + b / 200, z + c / 200)) || []) { const d = [x - m.pos[i * 3], y - m.pos[i * 3 + 1], z - m.pos[i * 3 + 2]], r = hypot(...d); if (r < best) { best = r; over = dot(d, [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]]); } } if (best > 0.012) continue; n++; if (over < -0.002) { deep++; worst = min(worst, over); } } }
  console.log(`# ${n} places of locks near his face, ${deep} under the skin, the deepest ${(worst * 1000).toFixed(1)} mm`); assert.ok(deep <= n * 0.02, deep + ' of ' + n + ' under the skin');
});

test('his fringe is thin locks, and his beard thins out on the cheek instead of ending like a carpet', () => {
  const wide = (h, l) => { let w = 0; for (let q = 0; q < 7; q++) w = max(w, h.at[q][l * 4 + 3]); return w; }, middle = (l) => l.sort((a, b) => a - b)[l.length >> 1], [head, beard] = TOM.data.hair, fringe = [], rest = [], cheek = [], under = [], tufts = [];
  for (let l = 0; l < head.n; l++) if (head.look[l * 4 + 1] === 0) (head.at[6][l * 4 + 2] < -0.085 && head.at[6][l * 4 + 1] < 1.765 ? fringe : rest).push(wide(head, l)); assert.ok(fringe.length > 300, fringe.length + ' locks over his forehead'); assert.ok(middle(fringe) < middle(rest) * 0.55, `over his forehead ${middle(fringe)}, elsewhere ${middle(rest)}`);
  for (let l = 0; l < beard.n; l++) if (beard.look[l * 4 + 1] === 1 && abs(beard.at[0][l * 4]) > 0.045) tufts.push([beard.at[0][l * 4], beard.at[0][l * 4 + 1], beard.at[0][l * 4 + 2], wide(beard, l)]);
  for (const p of tufts) { let above = 0, below = 0; for (const q of tufts) if (hypot(p[0] - q[0], p[2] - q[2]) < 0.005) { if (q[1] > p[1] && q[1] < p[1] + 0.010) above++; if (q[1] < p[1] && q[1] > p[1] - 0.010) below++; } if (above < 2 && below > 2) cheek.push(p[3]); else if (above > 6 && below > 6) under.push(p[3]); }
  assert.ok(cheek.length > 15, cheek.length + ' tufts at the edge'); assert.ok(middle(cheek) < middle(under) * 0.45, `at the edge ${middle(cheek)}, within ${middle(under)}`);
});

test('on a card: no first half of a program reads a shadow map, no corner carries three bytes or shorts, no call is too large, a change of quality leaves nobody out, and a lost picture is made anew', async () => {
  globalThis.createImageBitmap = async () => ({ width: 8, height: 8, close() {} }); const until = async (f, what) => { for (let i = 0; i < 400 && !f(); i++) await new Promise((ok) => setTimeout(ok, 10)); assert.ok(f(), what); }, fake = require('./bodies_card.js'); play({ secs: 0.1 }, () => {}); const o = { ...told, pose: undefined }; let counts = {};
  for (const q of ['low', 'high']) {
    const C = fake(WW), D = C.G; D.setQuality(q); const old = C.programs.length, seen = C.attribs.length, W = WW.makePerson(D, 'manMesh', 'js/man_mesh.js'), pose = () => { D.clear(); D.camera([o.x + 60, 60, o.y], [o.x, 50, o.y], 0.8, 1280, 720); W.show(F.cones, DT, o); }, paint = () => { pose(); assert.deepEqual(D.bodies, [W]); C.draws.length = 0; W.cast(new Float32Array(16)); const n = C.draws.length; W.draw(() => {}); return [n, C.draws.length - n]; };
    // behind the title he is drawn once, with everything he has, cut off, and is ready after that
    const warm = () => { D.clear(); W.warm(); const [b] = D.bodies; if (!b) return; assert.ok(b !== W && !W.ready); C.draws.length = 0; b.cast(new Float32Array(16)); b.draw(() => {}); assert.ok(W.ready); D.clear(); W.warm(); assert.equal(D.bodies.length, 0, 'only once'); };
    W.take(TOM.data); await until(() => { warm(); return W.ready; }, q + ': he gets ready'); assert.ok(C.draws.length >= 4, 'his shadow, himself, his hair and his beard: ' + C.draws); const mine = C.programs.slice(old); assert.ok(mine.length >= 3, mine.length + ' programs'); for (const [v, f] of mine) { assert.ok(v && f, 'two halves'); assert.ok(!/uniform\s+(\w+\s+)?sampler\w*Shadow/.test(v), 'reads a shadow map:\n' + v.slice(-600)); }
    for (const [size, type] of C.attribs.slice(seen)) assert.ok(type === 'FLOAT' || size === 4 || size === 2, size + ' of ' + type); const all = paint(); assert.equal(all[0], 1); assert.ok(all[1] >= 3, q + ': himself, his hair and his beard: ' + all); for (const n of C.draws) assert.ok(n > 0 && n <= WW.body.MOST, 'corners in one call: ' + n); counts[q] = C.draws.slice(1).reduce((a, b) => a + b, 0);
    for (const other of ['mid', 'high', 'low', q]) { D.setQuality(other); assert.ok(paint()[1] >= 3, 'from ' + q + ' to ' + other); }
    C.lost = true; C.listen.webglcontextlost({ preventDefault() {} }); assert.deepEqual(paint(), [0, 0], 'nothing is drawn on a lost card'); C.lost = false; C.listen.webglcontextrestored(); const n = C.programs.length; pose(); W.draw(() => {}); assert.ok(!W.ready); await until(() => { pose(); W.draw(() => {}); return W.ready; }, 'he comes back, and as he is seen now he is ready with that'); assert.ok(C.programs.length >= n + mine.length, 'with new programs'); assert.deepEqual(paint(), all, 'and whole');
  }
  console.log('# corners he costs: ' + JSON.stringify(counts)); assert.ok(counts.low < counts.high * 0.5, 'far less of him on low'); delete globalThis.createImageBitmap;
});
