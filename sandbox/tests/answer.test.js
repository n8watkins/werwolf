/* What the town does the night after, with the real people of marks.js: lead.js says what, marks.js, guards.js and crowd.js do it. */
const { test, assert, WW, sim, put, run, hypot } = require('./crowd.sim.js');
for (const f of ['marks', 'talks', 'tempt', 'story', 'evening', 'lead']) require('../js/' + f + '.js');
const { keep, lead } = WW, ID = WW.MARKS.clerk.id, last = (mark, end, more) => Object.assign({ mark, end, told: end === 'talked' ? 1 : 0, found: false, night: 1 }, more);
const known = (more) => Object.assign({ mark: 'clerk', state: 'known', t: 0, end: null, warned: 0, knows: 'all', last: null, answer: [] }, more);
const night = (L) => sim.newGame(5, { mode: 'night', form: 'wolf', night: 2, lead: L }), alone = (s) => { s.guards = s.guards.filter((g) => g.post); s.bosses = []; s.player.hp = WW.maxHp(s.player); s.player.hunger = 20; }, far = (s) => { alone(s); put(s.player, 1900, 7300); };
const with0 = (s) => s.people.filter((o) => o.mark && o.mark.of === ID).length;

test('got away twice: two go with the clerk, and the house he goes to is barred, which one hears once', () => {
  const s = night(known({ warned: 2, answer: ['company', 'shutter'], last: last('clerk', 'away') })), q = lead.goal(s.lead); far(s); sim.step(s, {}); assert.notEqual(s.lead.door, null);
  const d = WW.mod.crowd.plan().doors[s.lead.door]; assert.ok(hypot(d.x - q.x, d.y - q.y) < 400); assert.ok(s.town.shut[d.h] > s.time); let falls = 0; put(s.player, d.x, d.y); run(s, 2, () => { alone(s); for (const e of s.fx) if (e.k === 'shut' && e.h === d.h) falls++; }); assert.equal(falls, 1);
  run(s, 100, () => far(s)); assert.ok(WW.marks.where(s)); assert.equal(with0(s), 2);
});
test('got away once: one goes with him, and nothing else is there', () => { const s = night(known({ warned: 1, answer: ['company'], last: last('clerk', 'away') })); run(s, 100, () => far(s)); assert.equal(with0(s), 1); assert.equal(s.lead.door, null); assert.ok(!s.guards.some((g) => g.id > 1.1e6)); });
test('the chain ends after the clerk while nobody comes after him, and goes on the day somebody does', () => {
  const L = { mark: 'clerk', state: 'over', t: 0, end: 'talked', warned: 0, knows: 'all', last: last('clerk', 'talked'), answer: [] }, had = WW.MARKS.carter; try {
    delete WW.MARKS.carter; const a = night(known()); run(a, 95, () => far(a)); a.lead.told = 1; WW.finish(a, 'dawn'); const k = keep.after(a).lead; assert.deepEqual([k.mark, k.state, k.end], ['clerk', 'over', 'talked']); assert.ok(lead.good(k)); assert.equal(night(k).lead.state, 'over');
    WW.MARKS.carter = Object.assign({}, WW.MARKS.clerk, { key: 'carter' }); const n = night(k).lead; assert.deepEqual([n.mark, n.state, n.warned, n.knows, n.answer], ['carter', 'known', 1, 'all', ['company', 'lantern']]);
    const hid = night(Object.assign({}, L, { end: 'killed', last: last('clerk', 'killed') })).lead; assert.deepEqual([hid.mark, hid.warned, hid.knows, hid.answer], ['carter', 0, 'place', []]);
    const seen = night(Object.assign({}, L, { end: 'eaten', last: last('clerk', 'eaten', { found: true }) })).lead; assert.deepEqual([seen.warned, seen.answer], [1, ['company', 'men']]);
  } finally { if (had) WW.MARKS.carter = had; else delete WW.MARKS.carter; }
});
test('the morning page and the pause page speak of the real clerk, of what he said or what he carried', () => {
  const C = WW.MARKS.clerk, out = () => { const s = night(known()); run(s, 95, () => far(s)); assert.ok(WW.marks.where(s)); return s; }, ends = (s) => { WW.finish(s, 'dawn'); return WW.morning(s); };
  assert.deepEqual(lead.says(night(known())), ['“' + C.hint.lines[0] + '”', '“' + C.hint.lines[2] + '”'], 'who, and where and when'); const a = out(); a.lead.told = 1; assert.ok(lead.says(a)[0].endsWith(C.talks[C.talks.length - 1] + '”')); const m = ends(a); assert.match(m.town, /^Ingram, the clerk, lives/); assert.ok(m.got.startsWith('The clerk said: “') && m.got.includes(C.talks[C.talks.length - 1]));
  const b = out(); WW.hurt(b, WW.marks.where(b), 9999, { heavy: true }); run(b, 1, () => { far(b); b.guards = []; /* nobody of the watch comes by and finds him */ }); const l = ends(b); assert.match(l.town, /^Ingram, the clerk, did not come home/); assert.equal(l.got, 'You looked through what the clerk carried. ' + C.carries.line); assert.ok(b.dead.some((q) => q.id === ID)); assert.equal(sim.who(b.people.find((q) => q.id === ID)).what, 'a clerk');
  const c = out(); WW.marks.where(c).mark.saw = 1; run(c, 0.1, () => alone(c)); assert.equal(ends(c).got, 'You have learnt nothing from the clerk.');
});
