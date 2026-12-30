/* What his talents make of the wolf's body (wolf_body.js, MADE): how much there is round the same bones, his mane and his coat. Never a taller wolf, never a hand or a jaw in another place, and his rags cover him in every shape. */
const test = require('node:test'), assert = require('node:assert'), { WW, F, RIG, play, fours, blows } = require('./bodies_film.js'), { flesh } = require('./bodies_pic.js'), { hypot, abs, max, min } = Math;
const BODY = flesh(F), K = BODY.K, D = BODY.data, U = WW.body.UNITS, NETS = ['near', 'head', 'coarse', 'far', 'worn', 'wornFar'], first = NETS.map((k) => D[k].pos.slice());
const STYLES = { first: [0, 0, 0], runner: [1, 4, 0], brute: [4, 1, 0], shadow: [0, 1, 4], full: [4, 4, 4], monster: [4, 4, 4, 1] };
const wolf = (n) => { const [a, b, c, m] = STYLES[n]; return { build: [a, b, c], monster: m || 0 }; }, made = (n) => WW.wolfBody.build(K, WW.wolfMade(wolf(n)));
/* Has his body made anew, as a night that begins does, and plays on. */
const as = (n, take, each) => play(Object.assign({}, take, { start(s) { if (take.start) take.start(s); Object.assign(s.player, wolf(n)); } }), each || (() => {}));
const over = (m, re) => { const l = []; for (let i = 0; i < m.n; i++) { let w = 0; for (let k = 0; k < 3; k++) if (re.test(K.bones[m.bone[i * 4 + k]].name)) w += m.wt[i * 4 + k]; if (w > 250) l.push(i); } return l; };
const far = (a, b, i) => hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2]);
const wide = (m, l) => { let a = 9, b = -9; for (const i of l) { a = min(a, m.pos[i * 3]); b = max(b, m.pos[i * 3]); } return b - a; };

test('each kind of wolf has a body of his own, and the first night leaves him as he was sculpted', () => {
  const plain = made('first'); assert.ok(plain.girth.every((g) => g === 1) && plain.pelt.every((g) => g === 1) && plain.wide === 0);
  const g = (n, bone) => made(n).girth[K.bone(bone).i]; for (const b of ['chest', 'neck', 'upperL', 'upperR']) assert.ok(g('brute', b) > 1.2 && g('runner', b) < 1 && g('shadow', b) < 1, b);
  assert.ok(g('runner', 'spine') < 0.8, 'a runner is narrow in the waist'); assert.ok(g('full', 'chest') > 1.1 && g('monster', 'chest') > g('full', 'chest')); const p = (n) => made(n).pelt;
  assert.ok(p('brute')[0] > 1.4 && p('runner')[0] < 0.75, 'the mane'); assert.ok(p('shadow')[2] < 0.25 && p('runner')[2] > 1.8, 'the coat');
});

test('in the story he gets broader and shaggier with every step, never another colour of wolf, and both sides are alike', () => {
  let was = { g: 0, m: 0 }; for (const might of [0, 1, 2, 3]) { const m = WW.wolfMade({ build: null, might }), b = WW.wolfBody.build(K, m), g = b.girth[K.bone('chest').i]; assert.ok(g > was.g && b.pelt[0] > was.m, 'step ' + might); assert.deepEqual(m.slice(1), [0, 0, 0]); was = { g, m: b.pelt[0] }; }
  for (const n in STYLES) for (const b of K.bones) if (/L$/.test(b.name)) assert.equal(made(n).girth[b.i], made(n).girth[K.bone(b.name.replace(/L$/, 'R')).i], n + ' ' + b.name);
});

for (const n of ['runner', 'brute', 'shadow', 'monster']) test('the same height, the same hands, feet and face: ' + n, () => {
  as(n, { secs: 0.1, inp: () => ({}) }); NETS.forEach((k, j) => { const m = D[k], p = m.pos; for (const v of p) assert.ok(Number.isFinite(v)); const l = over(m, /^(hand|finger|foot|toe|head|jaw|ear)/); for (const i of l) assert.ok(far(p, first[j], i) < 0.004, k + ' moved'); });
  const top = (p) => { let h = 0; for (let i = 1; i < p.length; i += 3) h = max(h, p[i]); return h; }; assert.ok(max(top(D.near.pos), top(D.head.pos)) - max(top(first[0]), top(first[1])) < 0.002, 'he is not taller: a thick neck stays under his ears');
  const w = wide(D.near, over(D.near, /^(chest|clav|upper)/)); const m = { pos: first[0] }, w0 = wide(m, over(D.near, /^(chest|clav|upper)/)); assert.ok(n === 'runner' || n === 'shadow' ? w < w0 : w > w0 * 1.04, `shoulders ${w.toFixed(3)} m, sculpted ${w0.toFixed(3)}`);
});

test('from one wolf to another and back: nothing of the last one stays', () => {
  for (const n of ['monster', 'runner', 'brute', 'first']) as(n, { secs: 0.1, inp: () => ({}) }); NETS.forEach((k, j) => { for (let i = 0; i < first[j].length; i++) if (abs(D[k].pos[i] - first[j][i]) > 1e-6) assert.fail(k + ' is not as it was sculpted'); });
});

/* How far each corner of what he wears stands off his hide, along the way the hide looks. */
function off() { const h = D.near, c = D.worn, l = []; for (let i = 0; i < c.n; i += 3) { let b = 9, k = 0; for (let j = 0; j < h.n; j++) { const d = far3(c.pos, i, h.pos, j); if (d < b) { b = d; k = j; } } l.push([0, 1, 2].reduce((s, q) => s + (c.pos[i * 3 + q] - h.pos[k * 3 + q]) * h.nor[k * 3 + q], 0)); } return l; }
const far3 = (a, i, b, j) => { const x = a[i * 3] - b[j * 3], y = a[i * 3 + 1] - b[j * 3 + 1], z = a[i * 3 + 2] - b[j * 3 + 2]; return Math.sqrt(x * x + y * y + z * z); };
test('what he wears covers him in every shape as well as it does on the first night', () => {
  as('first', { secs: 0.1, inp: () => ({}) }); const least = (l) => { l.sort((a, b) => a - b); return [l[0], l[Math.floor(l.length / 50)]]; }, was = least(off());
  for (const n of ['runner', 'brute', 'monster']) { as(n, { secs: 0.1, inp: () => ({}) }); const is = least(off()); assert.ok(is[0] > was[0] - 0.006 && is[1] > was[1] - 0.003, `${n}: his hide comes ${((was[0] - is[0]) * 1000).toFixed(1)} mm further through at the worst place`); }
});

for (const n of ['runner', 'brute', 'monster']) test('he runs, strikes and stays whole: ' + n, () => {
  let hand = 0, foot = 0, k = 0; const look = () => { for (const a of [K.data, K.more, D.cloth.pos, D.cloth.nor]) for (const v of a) if (!Number.isFinite(v)) assert.fail('not a number'); k++; ['L', 'R'].forEach((s, i) => { const J = RIG.J[i + 2]; hand = max(hand, hypot(K.bone('finger' + s).at[0] - J[9], K.bone('finger' + s).at[1] - J[10], K.bone('finger' + s).at[2] - J[11])); }); for (const b of K.bones) { /* a build that is broad in the shoulders has longer collarbones of his own */ const own = /^clav/.test(b.name) ? 1 + (K.wide || 0) / b.long : 1; foot = max(foot, b.grow / own, own / b.grow); } };
  as(n, { secs: 1.6, inp: () => ({ x: 1, y: 0, run: true }), after: fours() }, look); as(n, blows(['claw'], {}), look); assert.ok(k > 100 && hand < 2 && foot <= 1.1, `his hands are ${hand.toFixed(2)} units off, a bone is ${foot.toFixed(3)} times as long`);
});
