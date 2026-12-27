const test = require('node:test'), assert = require('node:assert/strict');
const { play } = require('./load.js');
module.exports = (plan) => {
  for (const seed of [11, 12]) test(`${plan} night, whole loop, seed ${seed}`, () => {
    const { s, log, frenzyAt, wakeCheck } = play(plan, seed), n = (t) => s.events.filter((e) => e.type === t).length;
    assert.equal(s.phase, 'end');
    assert.deepEqual(log.filter((p, i) => p !== 'dead' && !(p === 'night' && log[i - 1] === 'dead')), ['day', 'dusk', 'night', 'revert', 'morning', 'page', 'evening', 'end']);
    assert.deepEqual(s.wakePos, wakeCheck);
    if (plan === 'human') { assert.ok(n('humanEaten') >= 1); assert.equal(frenzyAt, null); }
    if (plan === 'cows') { assert.equal(n('cowEaten'), 2); assert.equal(n('humanEaten'), 0); assert.equal(frenzyAt, null); assert.equal(s.eve.guardPen, true); }
    if (plan === 'none') { assert.ok(Math.abs(frenzyAt - 120) < 0.1); assert.ok(s.events.filter((e) => /Eaten/.test(e.type)).every((e) => e.frenzy)); }
    for (const v of s.villagers) if (!v.alive) assert.ok(s.eve.missing.includes(v.id));
  });
};
