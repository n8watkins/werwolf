/* The morning after: what people say of the one he followed in the night (lead.js, marks.js), and of a horse that lies dead in a lane. */
const { test, assert, WW, geo, sim, put, run, ask, F } = require('./crowd.sim.js');
for (const f of ['marks', 'talks', 'tempt', 'story', 'lead']) require('../js/' + f + '.js');
const { keep } = WW, KEYS = ['clerk', 'carter', 'kitchen'], MARK = WW.MARKS, need = (id) => (WW.talks.TALKS.find((t) => t[0] === id) || [id, ''] /* who tells of a mark, marks.js */)[1].split(/[ |]/);
/* The night with the one of `key` in it, and what comes of it: end(s, o) does it. The day after, as the game makes it. */
const after = (key, end) => {
  const q = Object.assign(keep.blank(), { n: 2, lead: { mark: key, state: 'known', t: 0, end: null, warned: 0, knows: 'all', last: null } }), s = sim.newGame(7, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(q))), calm = () => { s.guards = []; s.bosses = []; s.player.hp = WW.maxHp(s.player); s.player.hunger = 20; };
  run(s, 115, () => { calm(); put(s.player, 1900, 7300); }); const o = WW.marks.where(s); assert.ok(o && o.id === MARK[key].id, key + ' is on his way'); end(s, o, calm); run(s, 0.5, calm); WW.finish(s, 'dawn'); return keep.after(s);
};
const day = (q) => { const s = sim.newGame(7, Object.assign({ mode: 'day', form: 'man', at: 'market' }, keep.opt(q))); run(s, 1); s.guards = []; return s; };
/* What the first few whom he asks begin with. Each time somebody else, and whoever is nearest. */
const hear = (s, n = 5) => { const l = [], had = new Set(); for (let i = 0; i < 40 && l.length < n; i++) { const p = s.player, o = s.people.filter((v) => v.mode === 'walk' && !v.train && !v.tour && !v.his && !v.wash && !v.wild && !v.sets && v.name && !had.has(v.id) && F.at(v.id) && F.at(v.id).trade !== 'story').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (!o) break; had.add(o.id); const r = ask(s, o); had.add(r.by); if (r.heard && !/^mark-/.test(r.which)) l.push({ id: r.which, lines: r.heard }); run(s, 0.3); } return l; };
const kill = (found) => (s, o) => { put(s.player, o.x + 30, o.y); WW.hurt(s, o, 9999, { heavy: true }); run(s, 0.1); const d = s.dead.find((v) => v.id === o.id); d.found = found ? s.time : null; }, let1 = (told) => (s) => { Object.assign(s.lead, { told, near: 99 }); };

test('dead and found, dead and not found, let go, or got away: of each of the three it is spoken by name', () => {
  for (const key of KEYS) for (const [tag, end, how] of [['dead', 'killed', kill(true)], ['lost', 'killed', kill(false)], ['letgo', 'talked', let1(1)], ['ranhome', 'away', let1(0)]]) {
    const q = after(key, how), want = tag === 'dead' || tag === 'lost' ? (key === 'kitchen' ? 'cook' : key) + tag : tag; assert.equal(q.lead.last && q.lead.last.end, end, key + ' ' + tag); if (end === 'killed') { const v = q.before.find((w) => w.id === MARK[key].id); q.lead.last.found = tag === 'dead'; v.found = tag === 'dead' ? 1 : null; }
    const s = day(q), l = hear(s), mine = l.filter((t) => need(t.id).includes(want)); assert.ok(mine.length > 0, key + ' ' + want + ': ' + l.map((t) => t.id)); assert.ok(mine.some((t) => t.lines.join(' ').includes(MARK[key].name)), key + ' ' + want); for (const t of l) assert.ok(!/[{}]|undefined/.test(t.lines.join(' ')), t.id);
    const two = day(Object.assign({}, q, { n: q.n + 1 })); for (const t of hear(two)) assert.ok(!need(t.id).includes(want), 'two days later nobody begins with it: ' + t.id);
  }
});
test('a dead horse is spoken of by the name of him whose she was, and where she lies', () => {
  const at = geo.world.spots.market, man = F.folk.find((f) => f.kind === 'carter' && f.trade !== 'story'), nag = { kind: 'cart', load: 0, look: 0, tone: 1, man: man.id, at: [at.x - 900, at.y, 0], lies: [at.x - 800, at.y, 0], eaten: 0.3 }, s = day(keep.blank()); s.nags = [nag];
  const l = hear(s), mine = l.filter((t) => need(t.id).includes('nag')); assert.ok(mine.length > 0); assert.equal(s.town.talked.filter((id) => need(id).includes('nag')).length, 3, 'all three are said, once each: ' + s.town.talked); const all = mine.map((t) => t.lines.join(' ')).join(' '); assert.ok(all.includes(man.first), all); assert.ok(all.includes(geo.placeName(...nag.lies.slice(0, 2))), all); assert.ok(!/[{}]|undefined/.test(all));
  const d = day(keep.blank()); d.nags = [nag]; d.before = [{ id: man.id, who: 'person', name: man.name, night: 1, found: 1, x: 0, y: 0 }]; assert.ok(!hear(d).some((t) => need(t.id).includes('nag')), 'nobody stands beside her who is dead himself'); const e = day(keep.blank()); e.nags = [null, { lies: [1, null], man: man.id }]; assert.ok(!hear(e).some((t) => need(t.id).includes('nag')), 'what is damaged is left out');
});
