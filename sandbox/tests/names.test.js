/* Everybody in the town: a name of his own, a home, and people who are his. */
const test = require('node:test'), assert = require('node:assert/strict'); for (const f of ['config', 'geo', 'mesh', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'names']) require('../js/' + f + '.js');
const { WW } = globalThis, N = WW.names, fs = require('fs'), path = require('path'), homes = []; for (let i = 0; i < 1100; i++) homes.push({ door: i, village: i > 1088 }); const make = (seed) => N.make(seed, { homes, stalls: 21 }), T = make(7), F = T.folk, SEEDS = [1, 2, 3, 7, 5, 99, 4711].map((k) => [k, make(k)]);

test('the same seed gives the same people, another one gives others', () => { assert.deepEqual(make(7).folk, F); assert.notDeepEqual(make(8).folk.map((f) => f.name), F.map((f) => f.name)); });
test('no name is there twice, not even one of the small ones or one of the watch', () => {
  for (const [k, t] of SEEDS) { const all = t.folk.map((f) => f.name).concat(t.houses.flatMap((h) => h.kids.map((c) => c.first + ' ' + h.name))); assert.equal(new Set(all).size, all.length, 'seed ' + k); }
  const src = fs.readFileSync(path.join(__dirname, '../js/guards.js'), 'utf8'), last = eval(/LAST = (\[[^\]]*\])/.exec(src)[1]); assert.ok(last.length > 20); for (const l of last) assert.ok(!N.LAST.includes(l), l);
});
test('the names of the story belong to the story', () => { for (const n of ['Tom', 'Thomas', 'Agnes', 'Kester', 'Walter', 'Osbert', 'Gervase', 'Warin', 'Hawise', 'Perkin', 'Joan']) assert.ok(!N.MEN.includes(n) && !N.WOMEN.includes(n), n); assert.ok(!N.LAST.includes('Attwood')); for (const l of [N.MEN, N.WOMEN, N.LAST, N.BROTHERS]) assert.equal(new Set(l).size, l.length); });
test('everybody is found by his number, and by his door', () => {
  for (const f of F) { assert.equal(T.at(f.id), f); assert.match(f.name, /^[A-Z][a-z]+ [A-Za-z ]+$/); assert.ok(f.age >= 15 && f.age < 100, f.name + ' ' + f.age); if (f.home !== null) { assert.ok(T.of(f.home).includes(f.id)); assert.equal(T.houses[f.house].door, f.home); } }
  assert.equal(T.at(1), null); assert.deepEqual(T.of(99999), []); for (const h of T.houses) { assert.ok(h.folk.length > 0 && h.folk.length < 5); assert.deepEqual(T.of(h.door), h.folk); }
});
test('whoever is somebody’s kin has him for kin too, and the words fit both', () => {
  const back = { wife: ['husband'], husband: ['wife'], mother: ['son', 'daughter'], father: ['son', 'daughter'], son: ['mother', 'father'], daughter: ['mother', 'father'], brother: ['brother', 'sister'], sister: ['brother', 'sister'], 'husband’s mother': ['son’s wife'], 'son’s wife': ['husband’s mother'] }; let n = 0;
  for (const [, t] of SEEDS) for (const f of t.folk) { assert.equal(f.kin.length, f.as.length); assert.equal(new Set(f.kin).size, f.kin.length); f.kin.forEach((id, i) => { const o = t.at(id), k = o.kin.indexOf(f.id); assert.notEqual(o, f); assert.ok(k >= 0, f.name); assert.ok(back[f.as[i]].includes(o.as[k]), f.as[i] + ' / ' + o.as[k]); assert.equal(o.sex, /wife|mother$|sister|daughter/.test(f.as[i]) ? 'f' : 'm', f.as[i]); if (/^(mother|father)$/.test(f.as[i])) assert.ok(o.age > f.age + 14, f.name + ' ' + f.age + ', ' + o.name + ' ' + o.age); n++; }); }
  assert.ok(F.filter((f) => f.home !== null && f.kin.length).length > F.length * 0.75); assert.ok(n > 5000);
});
test('there are enough of every trade for a whole night, whoever dies', () => { const n = {}; for (const f of F) if (!f.trade) n[f.kind] = (n[f.kind] || 0) + 1; for (const [k, m] of Object.entries({ porter: 150, carter: 150, smith: 120, merchant: 100, baker: 100, drunk: 80, wife: 300, fishwife: 200, monk: 45, beggar: 30, burner: 6, poacher: 5 })) assert.ok(n[k] >= m, k + ' ' + n[k]); for (const f of F) assert.equal(f.sex === 'f', ['wife', 'fishwife'].includes(f.kind) || (f.kind === 'beggar' && f.sex === 'f'), f.name + ' ' + f.kind); });
test('a stall, the counter and the steps of the cross each belong to one of them', () => { for (const [k, t] of SEEDS) { const l = [...t.stalls, t.keeper, t.preacher]; assert.equal(t.stalls.length, 21); assert.equal(new Set(l).size, l.length, 'seed ' + k); t.stalls.forEach((id, i) => { assert.equal(t.at(id).trade, 'stall ' + i); assert.ok(!t.at(id).village); }); assert.equal(t.at(t.keeper).trade, 'keeper'); assert.ok(t.at(t.keeper).village); assert.equal(t.at(t.preacher).kind, 'monk'); } });
test('some were told that their boy is well placed, one that her husband has paid, and the small ones are only names', () => {
  for (const [k, t] of SEEDS) {
    const l = t.houses.filter((h) => h.placed); assert.ok(l.length > 30 && l.length < t.houses.length / 5, 'seed ' + k + ' ' + l.length); assert.ok(l.some((h) => h.village)); assert.ok(l.some((h) => h.folk.some((id) => /^stall/.test(t.at(id).trade)))); for (const h of l) assert.ok(h.kids.some((c) => c.first === h.placed && c.sex === 'm'));
    const p = t.houses.filter((h) => h.paid); assert.equal(p.length, 1); assert.ok(p[0].village && !p[0].placed); const w = t.at(p[0].folk[0]); assert.equal(p[0].folk.length, 1); assert.equal(w.kind, 'wife'); assert.equal(w.kin.length, 0); const m = t.folk.filter((f) => f.trade === 'gone'); assert.equal(m.length, 1); assert.equal(m[0].name, p[0].paid + ' ' + p[0].name); assert.equal(m[0].home, null);
  }
});
test('it holds for the town as it stands, and costs next to nothing', () => {
  const w = WW.buildWorld(7); WW.geo.use(w); const P = WW.mod.crowd.plan(), t0 = performance.now(), t = N.make(w.seed, { homes: P.doors.map((d) => ({ door: d.i, village: P.edges[d.e].village })), stalls: P.stalls.length }), ms = performance.now() - t0; assert.ok(ms < 250, ms + ' ms'); assert.equal(t.houses.length, P.doors.length); assert.equal(t.houses.filter((h) => h.paid).length, 1); assert.ok(t.keeper); assert.equal(t.stalls.filter(Boolean).length, P.stalls.length); assert.ok(t.houses.some((h) => h.village && h.placed));
  const names = t.folk.map((f) => f.name); assert.equal(new Set(names).size, names.length); for (const k of ['knight', 'bear', 'hunter']) assert.ok(!names.includes(WW.BOSS[k].name)); assert.doesNotThrow(() => structuredClone(t.folk));
});
