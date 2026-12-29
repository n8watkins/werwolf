/* The lead (lead.js) and the people followed (marks.js) together: asked by day, followed at night, and what the next day makes of it. */
const { test, assert, WW, sim, put, run } = require('./crowd.sim.js');
for (const f of ['marks', 'talks', 'tempt', 'story', 'evening', 'lead']) require('../js/' + f + '.js');
const { keep, lead } = WW, ID = WW.MARKS.clerk.id;
const alone = (s) => { s.guards = []; s.bosses = []; s.player.hp = WW.maxHp(s.player); s.player.hunger = 20; };
/* He asks a porter or a carter as a player does, and hears him out. */
const told = () => {
  const s = sim.newGame(5, Object.assign({ mode: 'day', form: 'man', at: 'market' }, keep.opt(keep.blank()))); run(s, 1);
  const o = s.people.find((q) => q.mode === 'walk' && q.name && /porter|carter/.test(q.kind) && q.job !== 'watch' && !q.tour && !q.his && !q.wild); assert.ok(o);
  for (let i = 0; i < 12 && !s.talk; i++) { put(s.player, o.x + Math.cos(o.heading) * 36, o.y + Math.sin(o.heading) * 36); s.player.heading = o.heading + Math.PI; sim.step(s, {}); sim.step(s, { use: true }); }
  assert.ok(s.talk, 'he answers'); assert.deepEqual(s.talk.lines, WW.MARKS.clerk.hint.lines, 'once, and nothing else'); assert.equal(s.lead, null);
  for (let i = 0; i < 60 * 40 && s.talk; i++) sim.step(s, { use: i % 60 === 0 }); return s;
};
/* The night after that, with the clerk on his way and the wolf far off. */
const night = (q) => { const s = sim.newGame(5, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(q))); const far = () => { alone(s); put(s.player, 1900, 7300); }; run(s, 115, far); const o = WW.marks.where(s); assert.ok(o, 'he is on his way'); assert.equal(o.id, ID); assert.equal(s.lead.id, ID); assert.equal(s.lead.state, 'out'); return { s, o, far }; };
const dawn = (s) => { WW.finish(s, 'dawn'); return keep.after(s); };

test('a porter tells of the clerk, and that is the lead for the night', () => { const s = told(); assert.ok(s.lead); assert.deepEqual([s.lead.mark, s.lead.state, s.lead.knows], ['clerk', 'known', 'all']); const q = keep.after(s); assert.equal(q.lead.mark, 'clerk'); night(q); });
test('taken without a bite he says all he knows, runs home when he is let go, and it counts as talked', () => {
  const { s, o, far } = night(keep.after(told())), p = s.player; put(p, o.x - Math.cos(o.heading) * 40, o.y - Math.sin(o.heading) * 40); p.pin = { id: o.id, t: 0 }; const x = o.x, y = o.y, said = new Set();
  run(s, 25, () => { alone(s); put(p, x - 30, y); for (const l of s.said) if (l.id === o.id) said.add(l.text || l.line || l.what); }); assert.equal(s.lead.state, 'held'); assert.equal(s.lead.told, 1); assert.ok(said.size >= 3);
  p.pin = null; run(s, 60, far); assert.equal(WW.marks.where(s), null, 'he is home'); assert.deepEqual([s.lead.state, s.lead.end], ['over', 'talked']); const q = dawn(s); assert.equal(q.lead.last.end, 'talked'); assert.ok(lead.good(q.lead)); const n = sim.newGame(5, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(q))); run(n, 100, () => alone(n)); assert.ok(!n.people.some((v) => v.id === ID && v.mark), 'and does not go out again');
});
test('dead he is the clerk by name, and he is not followed a second time', () => {
  const { s, o } = night(keep.after(told())); put(s.player, o.x + 30, o.y); WW.hurt(s, o, 9999, { heavy: true }); run(s, 1, () => alone(s)); assert.deepEqual([s.lead.state, s.lead.end], ['over', 'killed']); const d = s.dead.find((v) => v.id === ID); assert.equal(d.name, 'Ingram'); assert.equal(d.what, 'a clerk'); const q = dawn(s); assert.equal(q.lead.last.end, 'killed'); assert.ok(lead.good(q.lead));
});
test('who has seen the wolf and got away is warned the next night, and has somebody with him', () => {
  const { s, o, far } = night(keep.after(told())); o.mark.saw = 1; run(s, 200, far); assert.deepEqual([s.lead.state, s.lead.end], ['over', 'away']); const q = dawn(s); assert.deepEqual([q.lead.mark, q.lead.state, q.lead.warned], ['clerk', 'known', 1]); const n = night(q); assert.equal(n.s.people.filter((v) => v.mark).length, 2);
});
test('never followed, nothing has changed the next day', () => { const { s, far } = night(keep.after(told())); run(s, 200, far); const q = dawn(s); assert.deepEqual([q.lead.mark, q.lead.state, q.lead.warned], ['clerk', 'known', 0]); });
test('carried off and set down again he runs home', () => {
  const { s, o, far } = night(keep.after(told())), p = s.player; put(p, o.x - Math.cos(o.heading) * 34, o.y - Math.sin(o.heading) * 34); p.hold = { id: o.id, t: 0 }; o.held = 1; o.mode = 'down'; run(s, 1, () => alone(s)); assert.ok(p.hold); assert.equal(o.mark.held, 1); assert.match(s.tip.text, /C to let go/); p.hold = p.pin = null; o.held = 0; o.t = 0; o.stagger = 0.8; far(); run(s, 6, far); assert.equal(o.mark.leg, 'home'); run(s, 60, far); assert.equal(WW.marks.where(s), null);
});
