/* Strangers who have seen the wolf: they throw themselves aside, pull out of his jaws, and strong men come with a staff. Whoever has not seen him is as easy as ever. */
const { test, assert, WW, sim, put } = require('./crowd.sim.js');
const HP = WW.CONFIG.people.hp, X = 8601, Y = 6005;
/* The wolf in the open with one stranger before him who has seen him (or not), and nobody else. */
function meet(o) {
  const q = Object.assign({ gap: 48, seen: 1, kind: 'wife', might: 0, seed: 5 }, o), s = sim.newGame(q.seed, { mode: 'night', form: 'wolf' }), p = s.player; put(p, X, Y); p.heading = 0; p.might = q.might; s.guards = []; s.bosses = []; s.animals = []; s.carts = [];
  const v = s.people.find((k) => !k.wild && !k.name && !k.inside) || s.people[0]; s.people = [v]; put(v, X + q.gap, Y);
  Object.assign(v, { id: 900, kind: q.kind, job: 'walker', hp: HP, maim: 0, cut: 0, held: 0, mode: q.seen ? 'startle' : 'walk', fear: null, act: q.seen ? 'gasp' : 'walk', gen: 0, t: 0.35, stay: 0.36, from: [X, Y], heading: 0, nerve: 0.5, door: null, path: null, seat: null, plan: q.seen ? 'street' : 'hold', clumsy: false, seek: 9, kx: 0, ky: 0, speed: 0 }); return { s, p, v };
}
/* Plays on; the log of what happened. */
const go = (s, secs, inp) => { const l = []; for (let i = 0; i < secs * 60 && !s.over; i++) { sim.step(s, inp ? inp(i) : {}); for (const f of s.fx) l.push(f.k + (f.id === s.player.id ? '' : ':' + f.id)); } return l; };
/* He has just had his one chance to throw himself aside. */
const spentHop = (s, v) => { v.ducked = s.time; v.aside = 0; };

test('whoever has seen him often throws himself aside, whoever has not never does, and it wears off as he grows', () => {
  const many = (o) => { let n = 0; for (let i = 0; i < 60; i++) { const { s, v } = meet({ ...o, seed: 100 + i }); if (go(s, 0.35, (k) => ({ attack: k === 1, aim: 0 })).includes('dodge:' + v.id)) { n++; assert.equal(v.hp, HP, 'and the claw misses'); } } return n / 60; };
  const weak = many({}), strong = many({ might: 3 }), blind = many({ seen: 0 }); console.log(`# aside: ${weak.toFixed(2)} on the first night, ${strong.toFixed(2)} at his strongest, ${blind} of those who never saw him`); assert.ok(weak > 0.35 && weak < 0.75); assert.ok(strong < weak - 0.1); assert.equal(blind, 0);
});
test('he does it once: the next claws find him', () => { let n = 0; for (let i = 0; i < 40; i++) { const { s, v } = meet({ seed: 300 + i }); v.ducked = s.time - 1; v.aside = 1; assert.ok(!go(s, 0.35, (k) => ({ attack: k === 1, aim: 0 })).includes('dodge:' + v.id)); if (v.hp < HP) n++; } assert.ok(n > 30, n + ' of 40'); });
test('a bite on somebody who saw him has to be held: he pulls out, bleeding, or the wolf bites down and it takes his breath', () => {
  const bite = (o, every) => { const q = meet(o); spentHop(q.s, q.v); q.log = go(q.s, 3.2, (i) => ({ heavy: i === 1, aim: 0, attack: !!every && i > 20 && i % every === 0 })); return q; };
  for (const kind of ['wife', 'smith']) { const { s, v, log } = bite({ kind }, 0); assert.ok(log.includes('loose:' + v.id), kind + ' gets loose'); assert.ok(v.hp > 0 && (v.cut > 0 || v.maim), 'and bleeds'); assert.ok(kind !== 'smith' || s.player.hp < WW.maxHp(s.player), 'a smith hurts him doing it'); }
  for (const kind of ['wife', 'smith']) { const { p, v, log } = bite({ kind }, 11); assert.ok(!log.includes('loose:' + v.id), kind); assert.equal(v.hp, 0, 'held, and killed'); assert.ok(p.stamina < 90, 'breath left ' + p.stamina); }
  assert.equal(bite({ seen: 0 }, 0).v.hp, 0, 'whoever never saw him dies in one bite'); assert.equal(bite({ might: 3 }, 0).v.hp, 0, 'and at his strongest hardly anybody gets out');
});
test('in his paws somebody who saw him kicks himself free after a while, unhurt', () => {
  const { s, p, v } = meet({ gap: 34 }); let at = 0; for (let i = 0; i < 360; i++) { sim.step(s, { use: i === 2, aim: 0, y: i > 5 ? (i % 120 < 60 ? 1 : -1) : 0 }); if (!at && s.fx.some((f) => f.k === 'loose')) at = i / 60; if (i === 30) assert.ok(p.hold, 'he has him'); } assert.ok(at > 1.8 && at < 3.4, 'after ' + at); assert.equal(v.hp, HP);
});
test('standing still he presses them down: nobody kicks free of that, and going on he has them in his arms again', () => {
  const { s, p, v } = meet({ gap: 34 }), said = []; const go = (n, inp) => { for (let i = 0; i < n; i++) { sim.step(s, Object.assign({ aim: 0 }, inp && inp(i))); for (const f of s.fx) if (f.k === 'pin' || f.k === 'unpin' || f.k === 'loose') said.push(f.k + (f.how ? ' ' + f.how : '')); s.guards = []; } };
  go(60, (i) => ({ use: i === 2 })); assert.equal(p.pin && p.pin.id, v.id); assert.ok(p.pin.t > 0.2); assert.ok(p.hold && v.held && !v.bitten); go(360); assert.ok(p.pin && p.pin.t > 6, 'nobody gets out from under him'); assert.equal(v.hp, HP, 'and nobody is hurt by it'); assert.ok(Math.abs((v.z || 0) - p.z) < 3, 'on the ground');
  go(20, () => ({ y: 1 })); assert.equal(p.pin, null); assert.ok(p.hold, 'taken up again'); go(60); assert.ok(p.pin); go(1, () => ({ drop: 1 })); assert.equal(p.pin, null); assert.equal(p.hold, null); assert.equal(v.held, 0); assert.deepEqual(said, ['pin', 'unpin lift', 'pin', 'unpin let']);
});
test('from under his paws he is thrown or eaten like anybody he holds', () => {
  for (const [inp, how] of [[{ attack: 1 }, 'let'], [{ use: 1 }, 'bite']]) { const { s, p } = meet({ gap: 34 }), l = []; for (let i = 0; i < 90; i++) { sim.step(s, Object.assign({ aim: 0, use: i === 2 }, i === 70 ? inp : null)); s.guards = []; for (const f of s.fx) if (f.k === 'unpin') l.push(f.how); if (i === 69) assert.ok(p.pin); } assert.deepEqual(l, [how]); assert.equal(p.pin, null); assert.equal(p.hold, null); }
});
test('while he is weak a pounce on somebody who saw it coming fells him and does not kill', () => {
  const leap = (o) => { const { s, p, v } = meet({ gap: 110, ...o }); p.attack = { k: 'pounce' }; WW.hurt(s, v, 45, { down: true, heavy: true }); return v; }; assert.ok(leap({}).maim && leap({}).hp > 0); assert.equal(leap({ seen: 0 }).hp, 0); assert.equal(leap({ might: 2 }).hp, 0);
});
test('a strong man comes with a staff while the wolf has somebody in his jaws, strikes, and runs again; not everybody dares', () => {
  const help = (kind) => { const { s, p, v } = meet({ seen: 0 }), b = JSON.parse(JSON.stringify(v)); Object.assign(b, { id: 901, kind, nerve: 0.9, mode: 'startle', fear: null, act: 'gasp', gen: 0, t: 0.35, stay: 0.36, plan: 'street', from: [X, Y] }); put(b, X - 230, Y + 40); s.people.push(b); let came = 0, hit = 0; const hp = p.hp; for (let i = 0; i < 480; i++) { sim.step(s, { heavy: i === 1, aim: 0 }); if (b.fear === 'stand') came = 1; if (s.fx.some((f) => f.k === 'hurt')) hit++; } return { came, hit, harm: hp - p.hp, b }; };
  const smith = help('smith'); console.log(`# came ${smith.came}, struck ${smith.hit} times, ${smith.harm.toFixed(0)} harm`); assert.ok(smith.came && smith.hit >= 1 && smith.hit <= 2); assert.notEqual(smith.b.fear, 'stand', 'and then he runs'); const wife = help('wife'); assert.ok(!wife.came && !wife.hit);
});
