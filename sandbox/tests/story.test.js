/* The frame of the story (js/story.js): the parts, their steps, what goes on around him meanwhile, and starting in the middle. */
const test = require('node:test'), assert = require('node:assert'); require('./boss.sim.js'); for (const f of ['tempt', 'story', 'lane']) require('../js/' + f + '.js'); const WW = globalThis.WW, { sim, story } = WW;
/* A part of its own for one test; afterwards it is gone again. */
function own(def, f) { story.part('trial', def); try { return f('trial'); } finally { delete story.parts.trial; } }
const run = (s, secs, inp) => { const l = []; for (let i = 0; i < secs * 60; i++) { sim.step(s, typeof inp === 'function' ? inp(i) : inp || {}); for (const e of s.fx) if (e.k === 'part') l.push(e); } return l; };

test('without a part nothing is different: s.story is null and the night goes on', () => {
  const s = sim.newGame(3, { form: 'wolf' }); assert.equal(s.story, null); run(s, 1); assert.ok(s.night.t > 0.9); assert.ok(s.guards.length > 20 && s.bosses.length === 3); assert.equal(story.begin('nothing of the kind'), null);
});
test('the evening is there, empty: Tom at home by day, and nothing ends it', () => {
  assert.deepEqual(story.ORDER, ['evening']); const s = story.begin('evening', { seed: 7 }), p = s.player; assert.deepEqual(s.story, { part: 'evening', step: 'home', t: 0, seen: {} }); assert.equal(s.mode, 'day'); assert.equal(p.form, 'man');
  const h = WW.geo.world.spots.home; assert.ok(Math.hypot(p.x - h.x, p.y - h.y) < 400, 'he is at home'); assert.equal(run(s, 5).length, 0); assert.ok(Math.abs(s.story.t - 5) < 0.05); assert.ok(!s.story.end); assert.equal(story.after('evening'), null);
});
test('while a part is played the night, the watch, the great ones, his hunger and the voice stand still', () => own({}, (name) => {
  const s = story.begin(name, { seed: 4, mode: 'night' }), p = s.player, h = p.hunger; assert.equal(s.guards.length + s.bosses.length, 0); run(s, 20, (i) => ({ x: i % 200 < 100 ? 1 : -1, y: 0 })); assert.equal(s.night.t, 0); assert.equal(p.hunger, h); assert.equal(s.over, null); assert.equal(s.guards.length + s.bosses.length, 0); assert.ok(s.people.length > 0 && s.time > 19, 'the town lives on');
}));
test('a part that needs them has them', () => own({ needs: ['night', 'guards', 'boss'], open: { mode: 'night', form: 'wolf', at: 'start' } }, (name) => {
  const s = story.begin(name, { seed: 4 }), h = s.player.hunger, at = s.guards.map((o) => o.x + ',' + o.y); assert.ok(s.guards.length > 20 && s.bosses.length === 3); run(s, 10); assert.ok(s.night.t > 9.9); assert.ok(s.player.hunger > h); assert.ok(s.guards.some((o, i) => o.x + ',' + o.y !== at[i]), 'the watch walks');
}));
test('he cannot change his shape in a part, unless the part lets him', () => {
  for (const wolf of [false, true]) own({ wolf }, (name) => { const s = story.begin(name, { seed: 2 }); run(s, 4, (i) => ({ change: i === 30 })); assert.equal(s.player.form, wolf ? 'wolf' : 'man'); });
});
test('step by step: each has its own clock and is told, what he did stays, and done ends it once', () => {
  const log = []; own({ steps: ['one', 'two', 'three'], start(s) { log.push('start ' + s.story.step); }, step(s, inp, dt) { assert.equal(dt, sim.DT); const T = s.story; if (T.step === 'one' && inp.use) { assert.ok(story.saw(s, 'pressed')); assert.ok(!story.saw(s, 'pressed')); story.next(s); } else if (T.step === 'two' && T.t > 1) story.go(s, 'three'); }, done: (s) => s.story.step === 'three' && s.story.t > 0.5 }, (name) => {
    const s = story.begin(name); assert.deepEqual(log, ['start one']); assert.equal(run(s, 3).length, 0, 'the next thing waits for him'); const l = run(s, 4, (i) => ({ use: i === 10 })); assert.deepEqual(l.map((e) => [e.step, e.end]), [['two', undefined], ['three', undefined], [undefined, 1]]);
    assert.deepEqual(s.story.seen, { pressed: 1 }); assert.equal(s.story.end, 1); const t = s.story.t, x = JSON.stringify(s.people); run(s, 1); assert.equal(s.story.t, t, 'after the end everything stands still'); assert.equal(JSON.stringify(s.people), x); assert.equal(story.next(s), false); assert.throws(() => story.go(s, 'four'));
  });
});
test('a part can begin at any step, a step that is not there is the first, and a step can be left out', () => {
  const def = { steps: ['one', 'two', 'three'] }; own(def, (name) => { let s = story.begin(name, { step: 'two', seen: { one: 1 } }); assert.equal(s.story.step, 'two'); assert.deepEqual(s.story.seen, { one: 1 }); assert.equal(story.begin(name, { step: 'nine' }).story.step, 'one'); });
  own({ steps: def.steps.filter((q) => q !== 'two') }, (name) => { const s = story.begin(name); story.next(s); assert.equal(s.story.step, 'three'); }); for (const step of story.parts.evening.steps) assert.equal(story.begin('evening', { step }).story.step, step);
});
test('all of it is plain data and goes on from a copy', () => { const s = story.begin('evening', { seed: 7 }); run(s, 3); const c = JSON.parse(JSON.stringify(s)); assert.deepEqual(c.story, s.story); run(c, 3); assert.ok(c.story.t > 5.9 && !c.story.end); });
test('Perkin’s lane stays as it is and is no part of the story', () => { const s = WW.lane.start(7); assert.equal(s.story, null); assert.ok(s.lane); run(s, 1); assert.ok(s.lane); });
