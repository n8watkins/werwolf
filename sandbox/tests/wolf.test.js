/* The wolf's skeleton: paws that hold, bones that keep their length, and nothing that jumps, whatever the wolf is doing.
 * The rules it needs are played by the stand-ins in bodies_film.js. */
const test = require('node:test'), assert = require('node:assert'), { WW, RIG, play, fours, grab, blows, man, dead, ACT } = require('./bodies_film.js'), { BONE } = WW.bones;
const { hypot, sin, cos, abs, max, min, PI } = Math, SUB = 4, E = { x: 1, y: 0 }, R = { x: 1, y: 0, run: true }, S = { x: 0.35, y: 0 }, once = (t, a) => abs(t - a) < 0.005, sized = (n) => (s) => { s.player.size = n; WW.become(s, 'wolf'); };
const ring = (v, w) => (t) => ({ x: cos(t * w) * v, y: sin(t * w) * v, run: v === 1 }), corner = (t) => [R, { x: 0, y: 1, run: true }, { x: -1, y: 0, run: true }, { x: 0, y: -1, run: true }][((t / 0.8) | 0) % 4];

// ---- Paws that hold ----------------------------------------------------------------
/* Plays a take and says how far a paw that is down strays from where it was put, and when each paw came down. */
function paws(o, from) {
  const at = [null, null, null, null], out = { worst: 0, why: '', land: [[], [], [], []] };
  play(o, (t, p) => { if (t < from) return; RIG.feet.forEach((f, i) => { const J = RIG.J[i]; if (!f.on || f.free) { at[i] = null; return; } if (!at[i]) { at[i] = [f.x, f.h, f.y]; out.land[i].push(t); } const d = hypot(J[9] - at[i][0], J[10] - at[i][1], J[11] - at[i][2]); if (d > out.worst) { out.worst = d; out.why = `paw ${i} at ${t.toFixed(2)}`; } }); });
  return out;
}
const GAITS = { walk: () => S, trot: () => E, gallop: () => R, 'walk in a circle': ring(0.35, 1.4), 'trot in a circle': ring(0.6, 2.4), 'gallop in a circle': ring(1, 2.4), 'right angles': corner, 'there and back': (t) => (((t / 0.9) | 0) % 2 ? { x: -1, y: 0, run: true } : R), 'stop and go': (t) => (t % 1.6 < 0.9 ? R : {}) };
for (const n of [0, 2]) for (const k in GAITS) test(`all fours: paws do not slide, ${k}${n ? ', grown' : ''}`, () => { const o = paws({ secs: 8, start: sized(n), inp: GAITS[k], after: fours() }, 0.6); assert.ok(o.worst < 2, `${o.worst.toFixed(2)}, ${o.why}`); for (const l of o.land) assert.ok(l.length > 2, 'every paw steps'); });

/* When a paw comes down, as a part of the stride of the left hind paw. */
function beat(inp) { const { land } = paws({ secs: 5, inp, after: fours() }, 1.5), a = land[0], L = (a[a.length - 1] - a[0]) / (a.length - 1), t0 = a[1]; return land.map((l) => { const t = l.find((x) => x >= t0 - 1e-6); return ((t - t0) / L) % 1; }); }
const apart = (a, b) => { const d = abs(a - b) % 1; return min(d, 1 - d); };
test('the walk has four beats', () => { const b = beat(GAITS.walk); for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(apart(b[i], b[j]) > 0.12, `paws ${j} and ${i}: ${b.map((v) => v.toFixed(2))}`); });
test('the trot goes in diagonal pairs', () => { const b = beat(GAITS.trot); assert.ok(apart(b[0], b[3]) < 0.12 && apart(b[1], b[2]) < 0.12 && apart(b[0], b[1]) > 0.35, `${b.map((v) => v.toFixed(2))}`); });
test('the gallop gathers and stretches the back', () => { let lo = 9, hi = -9; play({ secs: 3, inp: () => R, after: fours() }, (t) => { if (t < 1.5) return; const a = RIG.H[10] - RIG.C[10]; lo = min(lo, a); hi = max(hi, a); }); assert.ok(hi - lo > 0.5, `${(hi - lo).toFixed(2)}`); });

// ---- Every movement: no jump, no stretched bone --------------------------------------
const LONG = [[BONE.thigh, BONE.shin, BONE.foot], [BONE.arm, BONE.fore, BONE.paw]];
/* The furthest a joint goes in 1/240 s next to the hips, and the most a bone is too long. Both in units of a wolf of the first size. */
function whole(o) {
  const was = new Float64Array(81), now = new Float64Array(81), out = { jump: 0, when: '', long: 0, bone: '' }; let first = true, mode = '';
  play({ ...o, sub: SUB }, (t, p) => {
    const k = [1, 1.14, 1.3][p.size], H = RIG.H; let n = 0; const put = (a, i, b) => { now[n++] = a[i] - b[0]; now[n++] = a[i + 1] - b[1]; now[n++] = a[i + 2] - b[2]; };
    for (const f of [RIG.C, RIG.N, RIG.D]) put(f, 0, H); put(RIG.mouth, 0, H); for (const J of RIG.J) for (let i = 0; i < 15; i += 3) put(J, i, H); for (let i = 3; i < 12; i += 3) put(RIG.tail, i, H);
    for (let i = 0; i < n; i += 3) { assert.ok(Number.isFinite(now[i] + now[i + 1] + now[i + 2]), `a number, joint ${i / 3} at ${t}`); const d = hypot(now[i] - was[i], now[i + 1] - was[i + 1], now[i + 2] - was[i + 2]) / k; if (!first && d > out.jump) { out.jump = d; out.when = `joint ${i / 3} at ${t.toFixed(3)} ${p.state} ${p.attack ? p.attack.k : ''} ${mode}`; } } was.set(now); first = false;
    RIG.J.forEach((J, i) => { for (let b = 0; b < 3; b++) { const q = b * 3, l = hypot(J[q + 3] - J[q], J[q + 4] - J[q + 1], J[q + 5] - J[q + 2]) / k - LONG[i >> 1][b]; if (l > out.long) { out.long = l; out.bone = `limb ${i} bone ${b} at ${t.toFixed(3)}`; } } });
  });
  return out;
}
const wall = [{ x: 2300, y: 2000, hw: 120, hd: 300, top: 290, climb: true }], hop = (side, ahead) => ({ rules: false, secs: 1.2, after(p, t) { p.low = 1; const u = t - 0.4, on = u >= 0 && u < 0.3; p.state = on ? 'dodge' : 'free'; p.t = max(0, u); p.hop = on ? { side, ahead, n: 1 } : null; p.speed = on ? 560 : 0; p.vx = ahead * p.speed; p.vy = side * p.speed; p.x += p.vx / 60; p.y += p.vy / 60; } });
const TAKES = {
  'standing still': { secs: 8, after: fours() }, 'every speed and back': { secs: 6, inp: (t) => { const v = 1 - abs(t - 3) / 3; return { x: max(0.05, min(1, v * 1.6)), y: 0, run: v > 0.6 }; }, after: fours() }, 'gallop and stop': { secs: 3, inp: (t) => (t < 1.2 ? R : {}), after: fours() }, 'right angles': { secs: 5, inp: corner, after: fours() }, 'there and back': { secs: 4, inp: GAITS['there and back'], after: fours() },
  'up and down standing': { secs: 5, after: fours((t) => t % 2 > 1) }, 'up and down walking': { secs: 5, inp: () => E, after: fours((t) => t % 1.7 > 0.8) }, 'a sprint': { secs: 2, inp: () => R, after: ((f) => (p, t) => { f(p, t); p.sprint = min(1, t * 2); })(fours()) }, 'a charged jump': { secs: 3.2, inp: (t) => ({ x: t > 0.7 ? 1 : 0, y: 0, jump: t < 1 }), after: fours() }, 'a jump on the run': { secs: 2.5, inp: (t) => ({ ...R, jump: t > 1 && t < 1.05 }), after: fours() },
  'climbing and over, the old way': { secs: 3.5, parts: wall, inp: () => R, after: fours() }, 'crouching': { secs: 2, inp: (t) => ({ drop: t > 0.4 && t < 1.4, x: t > 0.8 ? 1 : 0, y: 0 }), after: fours() },
  'a meal': { secs: 3.4, start(s) { s.people = [dead({ x: 2030 })]; }, inp: (t) => ({ use: t > 0.2 && t < 2.4 }), after: fours() }, 'over the edge': grab({}), 'hanging, then over': grab({ hang: 1 }), 'hanging, sideways, then over': grab({ hang: 1.6, along: true }), 'over a short wall': grab({ low: true, top: 56, wait: 0.7 }), 'over the edge, grown': grab({ size: 2 }),
  'hop left': hop(-1, 0), 'hop right': hop(1, 0), 'hop back': hop(0, -1), 'hop ahead': hop(0, 1), 'circling': { rules: false, secs: 3, after(p, t) { p.low = 1; const d = t % 1.5 < 0.75 ? 1 : -1; p.strafe = d; p.speed = 90; p.vy = 90 * d; p.y += p.vy / 60; } },
  'three claws': blows([['claw', 0], ['claw', 1], ['claw', 2]], { gap: 0.02 }), 'charged': blows(['slam'], { power: 0.39 }), 'blow after blow': blows(['shred', 'uproot', 'lunge', 'reap', 'back', 'spin', 'pounce'], { gap: 0 }), 'grown blows': blows(['spin', 'slam', 'bite'], { size: 2, gap: 0.05 }), 'bite, shake and throw': blows(['shake', 'throw'], { hold: true, foe: man(), gap: 0.1 }),
};
for (const k in ACT) if (k !== 'claw' && k !== 'claw2') TAKES[k] = blows([k], /lunge|bite|pounce/.test(k) ? { foe: man({ x: 2060 }) } : {});
const JUMP = 9, LIMIT = 0.75; // a claw at 9 units in 1/240 s is the fastest thing it does
for (const k in TAKES) test(`no part jumps and no bone stretches: ${k}`, () => { const o = whole(TAKES[k]); if (process.env.SAY) console.log(`# ${k}: ${o.jump.toFixed(2)} ${o.when}; long ${o.long.toFixed(2)} ${o.bone}`); assert.ok(o.jump < JUMP, `jump ${o.jump.toFixed(2)}, ${o.when}`); assert.ok(o.long < LIMIT, `stretched ${o.long.toFixed(2)}, ${o.bone}`); });

// ---- The edge ------------------------------------------------------------------------
for (const [k, o] of Object.entries({ 'first size': {}, 'second size': { size: 1 }, 'grown': { size: 2 }, 'after hanging': { hang: 0.8 }, 'a short wall': { low: true, top: 56, wait: 0.7 } })) test(`both front paws stay on the edge from the catch until the chest is over: ${k}`, () => {
  const g = grab(o); let worst = 0, why = '', seen = 0, deep = 0; play({ ...g, sub: SUB }, (t, p) => {
    const e = p.grab; if (!e || !/catch|swing|kick/.test(e.phase) || (e.phase === 'catch' && e.t < 0.5)) return; seen++; for (const i of [2, 3]) { const J = RIG.J[i], d = hypot((J[9] - e.x) * e.nx + (J[11] - e.y) * e.ny, J[10] - e.z); if (d > worst) { worst = d; why = `paw ${i} in ${e.phase} ${e.t.toFixed(2)}`; } }
    if (e.phase !== 'catch') deep = max(deep, g.wx - RIG.H[0] < 0 ? 99 : 0, RIG.C[1] < g.top - 12 ? RIG.C[0] - g.wx : 0); });
  assert.ok(seen > 20, 'it was seen'); assert.ok(worst <= 2, `${worst.toFixed(2)}, ${why}`); assert.ok(deep <= 0, `the body is ${deep.toFixed(1)} inside the wall`); });
test('the arms go out before the paws arrive', () => { const g = grab({}); let a = 0, b = 0; play(g, (t, p) => { const d = RIG.J[3][9] - RIG.J[3][0]; if (abs(t - (g.T1 - 0.3)) < 0.009) a = d; if (abs(t - (g.T1 - 0.03)) < 0.009) b = d; }); assert.ok(b > 20 && b > a, `${a.toFixed(1)} then ${b.toFixed(1)}`); });

// ---- The jaws ------------------------------------------------------------------------
test('the jaws meet the body: bite, shake and a meal', () => {
  const o = man({ x: 2045 }); let d = 99; play({ ...blows(['bite'], { foe: o }), sub: SUB }, (t, p) => { if (p.attack && p.attack.t > p.attack.wind && p.attack.t < p.attack.over) d = min(d, hypot(RIG.mouth[0] - o.x, RIG.mouth[2] - o.y)); }); assert.ok(d < 14, `bite ${d.toFixed(1)}`);
  const v = dead({ x: 2030 }); let n = 0, open = 0, up = 0, shut = false; play({ secs: 1.7, sub: SUB, start(s) { s.people = [v]; }, inp: () => ({ use: true }), after: fours() }, (t, p) => { if (!p.eat) return; const m = RIG.mouth, near = hypot(m[0] - v.x, m[2] - v.y) < 16 && m[1] < 22; if (near && RIG.jaw < 0.15 && !shut) { shut = true; n++; } if (m[1] > 34) { shut = false; up = max(up, m[1]); } open = max(open, RIG.jaw); });
  assert.ok(n >= 2, `he goes in ${n} times`); assert.ok(open > 0.7, `jaws open ${open.toFixed(2)}`); assert.ok(up > 38, `he rips up to ${up.toFixed(0)}`);
});
test('the shake throws the head from side to side', () => { let a = 0, b = 0, n = 0, last = 0; play(blows(['shake'], { hold: true, foe: man() }), (t, p) => { if (!p.attack) return; const y = RIG.mouth[2] - RIG.C[2]; a = min(a, y); b = max(b, y); if (abs(y) > 4 && Math.sign(y) !== last) { last = Math.sign(y); n++; } }); assert.ok(b - a > 14 && n >= 3, `${(b - a).toFixed(1)} wide, ${n} times`); });
test('every blow has a movement of its own', () => { const at = {}; for (const k in ACT) { const n = k === 'claw2' ? 2 : 0, name = k === 'claw2' ? 'claw' : k; let q = null; play(blows([[name, n]]), (t, p) => { if (p.attack && p.attack.t >= p.attack.wind && !q) { const H = RIG.H; q = []; for (const J of RIG.J) for (let i = 3; i < 12; i++) q.push(J[i] - H[i % 3]); for (let i = 0; i < 3; i++) q.push(RIG.D[i] - H[i]); } }); at[k] = q; } const l = Object.keys(at); for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) assert.ok(max(...at[l[i]].map((v, n) => abs(v - at[l[j]][n]))) > 6, `${l[j]} and ${l[i]}`); });
