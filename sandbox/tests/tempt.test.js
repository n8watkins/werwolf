/* What the wolf says to him (js/tempt.js): when, how often, and that it is true. */
const test = require('node:test'), assert = require('node:assert'); const { put, hush } = require('./boss.sim.js'); require('../js/tempt.js'); const { sim } = globalThis.WW, WW = globalThis.WW, { LINES, REST } = WW.tempt, H = WW.CONFIG.hunger, { hypot } = Math;
const X = 8601, Y = 6005, OTHERS = ['crowd', 'guards', 'animals', 'boss'], all = [].concat(...Object.values(LINES).map((l) => [].concat(...l)));
/* A street with nobody in it but those the test puts there, who do nothing by themselves. He is not hungry, and the voice may speak at once. */
function quiet(f, o) { const own = OTHERS.map((k) => WW.mod[k].step), s = hush(sim.newGame(5, Object.assign({ form: 'wolf' }, o))); s.bosses = []; put(s.player, X, Y, 0); OTHERS.forEach((k) => { WW.mod[k].step = () => {}; }); s.voice.wait = -999; s.player.hunger = 10; try { return f(s, s.player); } finally { OTHERS.forEach((k, i) => { WW.mod[k].step = own[i]; }); } }
const body = (s, x, y, o) => { const q = sim.newGame(5, { form: 'wolf' }).people.find((v) => !v.wild && !v.inside); s.people.push(Object.assign(q, { id: s.next++, x, y, px: x, py: y, z: 0, pz: 0, mode: 'walk', hp: 18, maim: 0, door: null, held: 0 }, o)); return q; };
const run = (s, secs, inp, f) => { const l = []; for (let i = 0; i < secs * 60 && !s.over; i++) { sim.step(s, typeof inp === 'function' ? inp(i) : inp || {}); for (const e of s.fx) if (e.k === 'word') l.push({ t: s.time, k: s.voice.last, text: s.voice.word.text }); if (f) f(s, i); } return l; };

test('some thirty lines, ten words at most, plain, without a name or a number, and you becomes we and then I', () => {
  assert.equal(all.length, 36); assert.equal(new Set(all).size, 36); assert.deepEqual(Object.keys(LINES).sort(), ['blood', 'eaten', 'heart', 'refused', 'sinks', 'starves']);
  for (const t of all) { const n = t.split(/\s+/).length; assert.ok(n <= 10, n + ' words: ' + t); assert.match(t, /^[A-Z][^!0-9]*[.?]$/, t); assert.ok(!/Tom|Agnes|Kester\b|Perkin|wolf|beast/i.test(t), t); }
  for (const l of Object.values(LINES)) { assert.equal(l.length, 3); for (const t of l[0]) assert.ok(!/\b(I|me|my|we|us|our)\b/i.test(t), t); for (const t of l[1]) assert.ok(!/\b(I|me|my)\b/i.test(t), t); assert.ok(l[1].some((t) => /\b(we|our)\b/i.test(t))); for (const t of l[2]) assert.ok(!/\b(we|us|our)\b/i.test(t), t); assert.ok(l[2].some((t) => /\bI\b/.test(t))); }
});
test('at most once in five minutes, and what was silent stays silent into the next night', () => quiet((s, p) => {
  const eat = (i) => { if (i % 600 === 0) s.fx.push({ k: 'x' }); return {}; }, step = WW.mod.fight.step; WW.mod.fight.step = (q, i) => { step(q, i); if (q.frame % 600 === 0) sim.emit(q, 'lost', { n: 1 }); p.hunger = 70; }; let l; s.night.length = 1e6; try { l = run(s, 960, eat); } finally { WW.mod.fight.step = step; }
  assert.equal(l.length, 4, l.map((e) => e.t | 0).join()); for (let i = 1; i < l.length; i++) { assert.ok(l[i].t - l[i - 1].t >= REST - 0.1); assert.notEqual(l[i].text, l[i - 1].text); }
  const n = sim.newGame(6, { form: 'wolf', voice: WW.tempt.keep(s) }); assert.ok(Math.abs(n.voice.wait - Math.max(60, s.voice.wait)) < 1e-9 && n.voice.wait > 60); assert.equal(n.voice.last, s.voice.last); assert.equal(n.voice.word, null); assert.equal(sim.newGame(6, { form: 'wolf' }).voice.wait, 60, 'and never in the first minute of a night'); assert.deepEqual(JSON.parse(JSON.stringify(n.voice)), n.voice);
}));
test('blood: somebody who lives bleeds near him, neither beside him nor too far off', () => {
  for (const [x, o, want] of [[400, { maim: 1, hp: 1, mode: 'down' }, 'blood'], [400, {}, ''], [60, { maim: 1, hp: 1, mode: 'down' }, ''], [1500, { maim: 1, hp: 1, mode: 'down' }, ''], [400, { maim: 1, hp: 0, mode: 'dead' }, '']]) quiet((s) => { body(s, X + x, Y, o); const l = run(s, 5); assert.equal(l.map((e) => e.k).join(), want, x + ' ' + JSON.stringify(o)); if (want) assert.ok(LINES.blood[0].includes(l[0].text)); });
});
test('a heart behind a door: only when somebody is in there, and he stands before it or creeps', () => {
  const go = (o, inp, x) => quiet((s) => { body(s, X + (x || 90), Y, o); return run(s, 4, inp).map((e) => e.k).join(); }), inside = { mode: 'in', door: 3 };
  assert.equal(go(inside), 'heart'); assert.equal(go(inside, null, 300), '', 'too far'); assert.equal(go({ mode: 'in', door: null }), '', 'he went in somewhere else'); assert.equal(go({ mode: 'walk', door: 3 }), '', 'he stands in the street'); assert.equal(go(Object.assign({ hp: 0 }, inside)), ''); assert.equal(go(inside, { x: 1, y: 0, run: true }), '', 'he runs by');
  const h = WW.geo.world.houses.find((q) => q.door && q.x > 6000 && WW.geo.free(q.door[0] + q.out[0] * 60, q.door[1] + q.out[1] * 60)), dx = h.door[0] + h.out[0] * 24, dy = h.door[1] + h.out[1] * 24, at = (x, y, z) => quiet((s, p) => { body(s, dx, dy, inside); put(p, x, y, z || 0); p.z = p.pz = z || 0; return run(s, 4).map((e) => e.k).join(); });
  assert.equal(at(dx + h.out[0] * 40, dy + h.out[1] * 40), 'heart', 'before a real door'); const x = h.door[0] - h.out[0] * 50, y = h.door[1] - h.out[1] * 50; assert.equal(at(x, y, WW.geo.floorAt(x, y, 3000)), '', 'on the roof above it');
  let n = 0; for (let i = 0; i < 24; i++) { const c = dx + Math.cos(i / 3.82) * 110, d = dy + Math.sin(i / 3.82) * 110; if (!WW.geo.free(c, d) || WW.geo.sees(c, d, 50, dx, dy, 50)) continue; n++; assert.equal(at(c, d), '', 'round the corner'); } assert.ok(n > 0);
});
test('refused: he had somebody, was hungry, and went away without eating', () => {
  const go = (hunger, eats) => quiet((s, p) => { p.hunger = hunger; const o = body(s, X + 40, Y, { maim: 1, hp: 1, mode: 'down' }); const step = WW.mod.fight.step; WW.mod.fight.step = (q, i) => { step(q, i); WW.fight.die(q, o, 'bite'); }; try { sim.step(s, {}); } finally { WW.mod.fight.step = step; } let l = run(s, 0.5); assert.equal(o.hp, 0); if (eats) { p.eat = WW.fight.meal(o); l = l.concat(run(s, 12)); assert.equal(o.done, 1); p.hunger = hunger; } p.eat = null; put(p, X - 300, Y, 0); return l.concat(run(s, 8)).map((e) => e.k).join(); });
  assert.equal(go(60), 'refused'); assert.equal(go(20), '', 'he was not hungry'); assert.equal(go(60, true), 'eaten');
});
test('refused is his own will: whom he sets down alive counts, not whom the watch knocked out of his jaws or who tore himself loose', () => {
  const go = (f) => quiet((s, p) => { p.hunger = 60; const o = body(s, X + 30, Y); let l = run(s, 0.1); f(s, p, o); l = l.concat(run(s, 0.3)); assert.ok(!p.hold && !p.drag && o.hp > 0); o.held = 0; put(p, X - 300, Y, 0); return l.concat(run(s, 8)).map((e) => e.k).join(); }), grab = (s, p, o) => { p.hold = { id: o.id, t: 0, bit: 1 }; o.held = 1; sim.step(s, {}); assert.ok(p.hold, 'he has him'); };
  assert.equal(go((s, p, o) => { grab(s, p, o); p.hold = null; }), 'refused', 'set down'); assert.equal(go((s, p, o) => { grab(s, p, o); const step = WW.mod.guards.step; WW.mod.guards.step = (q) => { p.hold = null; sim.emit(q, 'hurt', { n: 5 }); }; sim.step(s, {}); WW.mod.guards.step = step; }), '', 'by a blow');
  assert.equal(go((s, p, o) => { grab(s, p, o); p.hold = null; sim.step(s, {}); const step = WW.mod.guards.step; WW.mod.guards.step = () => { p.hunted = 1; }; sim.step(s, {}); WW.mod.guards.step = step; p.hunted = 0; }), '', 'the watch drove him off');
});
test('what it says still holds when it says it: after a meal nobody starves, nobody is full who is hungry, and a cow is nobody', () => {
  const eat = (hunger, o2, pulls) => quiet((s, p) => { p.hunger = hunger; const o = body(s, X + 40, Y, Object.assign({ hp: 0, mode: 'dead' }, o2)); let l = run(s, hunger >= 100 ? 1 : 0.1); p.eat = WW.fight.meal(o); const said = run(s, pulls || 9.5, null, () => { if (p.eat) assert.ok(!s.fx.some((f) => f.k === 'word'), 'not over the meal'); }); p.eat = null; put(p, X - 300, Y, 0); return l.concat(said, run(s, 5)).map((e) => e.k).join(); });
  assert.equal(eat(100), 'eaten', 'he was starving as he began'); assert.equal(eat(40), 'eaten'); assert.equal(eat(60, null, 5.2), 'eaten', 'half is enough'); assert.equal(eat(60, { group: 'animal', kind: 'cow', name: '', r: 24, tall: 50 }), '', 'a cow');
  quiet((s, p) => { p.hunger = 95; sim.emit(s, 'lost', { n: 1 }); const step = WW.mod.fight.step; WW.mod.fight.step = (q, i) => { step(q, i); sim.emit(q, 'lost', { n: 1 }); }; try { sim.step(s, {}); } finally { WW.mod.fight.step = step; } assert.equal(run(s, 8).length, 0, 'he is still hungry after it'); });
  quiet((s, p) => { p.hunger = 100; run(s, 3); p.hunger = 60; assert.equal(run(s, 8).length, 0, 'fed before it could say that he starves'); });
});
test('starving, and once he has eaten: harder with every piece of his son that is gone', () => {
  for (const [lost, at] of [[0, 0], [1, 0], [2, 1], [4, 1], [5, 2], [9, 2]]) quiet((s, p) => { p.hunger = 100; const l = run(s, 9); assert.equal(l.length, 1); assert.equal(l[0].k, 'starves'); assert.ok(LINES.starves[at].includes(l[0].text), lost + ': ' + l[0].text); }, { lost });
  quiet((s, p) => { p.hunger = 95; assert.equal(run(s, 9).length, 0, 'very hungry is not starving'); });
  quiet((s, p) => { p.hunger = 100; const l = run(s, H.deep + 100); assert.ok(l.length >= 3 && l.length <= 4, l.map((e) => e.t | 0).join()); for (let i = 1; i < l.length; i++) assert.ok(l[i].t - l[i - 1].t > 44 && l[i].t - l[i - 1].t < 60, 'harsher, and no torrent'); for (const e of l) assert.equal(e.k, p.starve - (s.time - e.t) > H.deep ? 'sinks' : 'starves'); assert.equal(l[l.length - 1].k, 'sinks'); });
});
test('silent near his wife and near a child, as a man, by day, over a meal, in a talk and with the watch close behind him', () => {
  const go = (f, o) => quiet((s, p) => { p.hunger = 100; const more = f && f(s, p); return run(s, 14, null, more).length; }, o); assert.equal(go(), 1);
  assert.equal(go((s) => { body(s, X + 400, Y, { look: 'child' }); }), 0, 'a child'); assert.equal(go((s) => { body(s, X + 400, Y, { name: 'Agnes Attwood', mode: 'in' }); }), 0, 'his wife, behind a door too'); assert.equal(go((s) => { body(s, X + 900, Y, { look: 'child' }); }), 1, 'far from here');
  assert.equal(go(null, { form: 'man' }), 0, 'as a man'); assert.equal(go(null, { mode: 'day' }), 0, 'by day'); assert.equal(go((s) => () => { s.talk = { id: 1, name: 'x', lines: ['a'], i: 0, t: 0 }; }), 0, 'in a talk');
  assert.equal(go((s) => { const g = sim.newGame(5, { form: 'wolf' }).guards[0]; s.guards = [Object.assign(g, { x: X + 150, y: Y, mode: 'chase' })]; }), 0, 'the watch close behind him');
  quiet((s, p) => { p.hunger = 100; const l = run(s, 5.2); assert.ok(l.length === 1 && s.voice.word); body(s, X + 300, Y, { look: 'child' }); sim.step(s, {}); assert.equal(s.voice.word, null, 'and it breaks off when a child comes near'); });
});
test('it changes nothing else in a night: no dice, no ids', () => {
  const play = (on) => { const own = WW.mod.tempt.step; if (!on) WW.mod.tempt.step = () => {}; try { const s = sim.newGame(9, { form: 'wolf' }); s.player.hunger = 100; s.voice.wait = 0; let n = 0; for (let i = 0; i < 60 * 40; i++) { sim.step(s, { x: Math.cos(i / 200), y: Math.sin(i / 200), attack: i % 50 === 0 }); n += s.fx.some((e) => e.k === 'word'); } s.fx = []; delete s.voice; return [n, JSON.stringify(s)]; } finally { WW.mod.tempt.step = own; } }, a = play(true), b = play(false); assert.equal(a[0], 1); assert.equal(b[0], 0); assert.ok(a[1] === b[1]);
});
