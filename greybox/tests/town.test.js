const test = require('node:test'), assert = require('node:assert/strict');
const { night, eat, run } = require('./load.js');
const { town, sim, PEOPLE } = WW;
const NAMES = { baker: 'Hob', beggar: 'Old Wat', smith: 'Gervase', widow: 'Maud', wife: 'Agnes' };

test('a quiet night has one line and changes nothing', () => {
  const k = town.townKnows([{ id: 1, type: 'frenzy' }, { id: 2, type: 'cameHome' }]), page = town.townPage(k), e = town.evening(k);
  assert.equal(page.length, 1); assert.deepEqual(page[0].from, []);
  assert.deepEqual([e.out.length, e.watchmen, e.guardPen, e.distrust, e.tavernShut], [5, 1, false, false, false]);
});
test('an unwitnessed killing is only an absence', () => {
  const k = town.townKnows([{ id: 1, type: 'humanEaten', victim: 'smith' }]), t = town.townPage(k).map((l) => l.text).join(' ');
  assert.match(t, /Gervase/); assert.doesNotMatch(t, /wolf|beast|dog|bear|dead/i);
});
test('dead witnesses tell nobody', () => {
  const k = town.townKnows([{ id: 1, type: 'wolfSeen', who: 'baker', size: 1, dist: 50, place: 'x' }, { id: 2, type: 'changeSeen', who: 'baker', place: 'x' }, { id: 3, type: 'humanEaten', victim: 'baker' }]);
  assert.deepEqual([k.sightings.length, k.changes.length, k.missing.length], [0, 0, 1]);
});
test('fear of the monster and suspicion of the farmer are separate', () => {
  const beast = town.townKnows([{ id: 1, type: 'wolfSeen', who: 'widow', size: 3, dist: 50, place: 'x' }]);
  const man = town.townKnows([{ id: 1, type: 'farmerSeen', who: 'widow', clothes: 'gone', place: 'x' }]);
  assert.ok(town.fear(beast) > 0 && town.suspicion(beast) === 0); assert.ok(town.fear(man) === 0 && town.suspicion(man) > 0);
});
/* Every mix of events: the page may only name people and things that were recorded. */
test('the page reports only recorded events, across 4000 random nights', () => {
  let r = 1; const rnd = (n) => ((r = (r * 48271) % 2147483647) % n), ids = Object.keys(NAMES), clothes = ['whole', 'torn', 'gone', 'stolen'];
  for (let i = 0; i < 4000; i++) {
    const ev = []; let id = 1; const add = (type, o) => ev.push({ id: id++, type, ...o });
    const dead = ids.filter(() => rnd(4) === 0); dead.forEach((victim) => add('humanEaten', { victim }));
    for (const who of ids.concat('watch0')) {
      if (!rnd(4)) add('wolfSeen', { who, size: 1 + rnd(3), dist: rnd(300), place: 'here', victim: dead.length && !rnd(2) && dead[0] !== who ? dead[0] : undefined });
      if (!rnd(6)) add('changeSeen', { who, place: 'here', dawn: !rnd(2) });
      if (!rnd(5)) add('farmerSeen', { who, clothes: clothes[rnd(4)], place: 'here' });
    }
    for (let c = rnd(4); c--;) add('cowEaten', { cow: 'cow' + c });
    if (!rnd(4)) add('stallBroken', { stall: 'stall1', place: 'here' });
    if (!rnd(5)) add('clothesTaken', { place: 'here' });
    if (!rnd(5)) add('notHome', {});
    const k = town.townKnows(ev), page = town.townPage(k), all = page.map((l) => l.text).join('\n');
    const byId = Object.fromEntries(ev.map((e) => [e.id, e]));
    for (const l of page) {
      if (!l.from.length) { assert.equal(page.length, 1); continue; }
      const src = l.from.map((n) => { assert.ok(byId[n], 'cites a real event'); return byId[n]; });
      const allowed = new Set(src.flatMap((e) => [e.victim, e.who]).filter(Boolean));
      for (const n of ids) if (l.text.includes(NAMES[n])) assert.ok(allowed.has(n), `${n} named without cause: ${l.text}`);
      if (/watchman/i.test(l.text)) assert.ok(allowed.has('watch0'));
      for (const e of src) if (e.who) assert.ok(!dead.includes(e.who), 'the dead do not talk');
    }
    for (const d of dead) assert.ok(all.includes(NAMES[d]), 'every victim is named');
    if (/\bcows? (is|are) missing/i.test(all)) assert.ok(ev.some((e) => e.type === 'cowEaten'));
    const e = town.evening(k);
    assert.ok(!e.out.concat(e.indoors).some((n) => dead.includes(n)), 'the dead stay gone');
    assert.equal(e.guardPen, ev.some((q) => q.type === 'cowEaten'));
  }
});
test('witnesses need line of sight', () => {
  const see = (vx, vy) => { const s = night({ people: true }), p = s.player, v = s.villagers.find((n) => n.id === 'smith'); p.x = 1308; p.y = 600; v.mode = 'route'; v.wait = 5; v.x = vx; v.y = vy; v.dir = Math.atan2(p.y - vy, p.x - vx); run(s, 0.3); return s.events.some((e) => e.type === 'wolfSeen'); };
  assert.equal(see(1308, 730), true); assert.equal(see(1440, 736), false);
});
test('being seen on the way home is recorded once, with what he was wearing', () => {
  const s = night({ people: true }), p = s.player; p.clothes = 'torn'; s.t = 239.99; run(s, 3);
  assert.equal(s.phase, 'morning'); const v = s.villagers.find((n) => n.id === 'widow'); p.x = 600; p.y = 780;
  run(s, 5, () => { v.mode = 'route'; v.wait = 1; v.x = 700; v.y = 780; v.dir = Math.PI; return { x: 0, y: 0 }; });
  const seen = s.events.filter((e) => e.type === 'farmerSeen' && e.who === 'widow'); assert.equal(seen.length, 1); assert.equal(seen[0].clothes, 'torn');
  assert.equal(s.events.filter((e) => e.type === 'wolfSeen').length, 0);
});
