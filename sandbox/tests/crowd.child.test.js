/* No child is ever hurt, whoever he is and whatever he does. */
const { test, assert, WW, geo, sim, crowd, P, put, run, tap, H, one, kidOf, atHome, alone1, stands, mash, turns } = require('./crowd.sim.js');

test('no child is ever in the street at night, in whatever form he is and wherever he goes', () => {
  for (const seed of [1, 5, 9]) for (const form of ['man', 'wolf']) for (const at of ['home', undefined]) { const s = sim.newGame(seed, { mode: 'night', form, at }); let n = 0; run(s, 25, (i) => { n += kidOf(s).length + s.people.filter((o) => o.his).length; if (i % 300 === 299) put(s.player, ...[[H.x, H.y], H.well, H.step, [P.his.out[0], P.his.out[1]]][((i / 300) | 0) % 4]); }); assert.equal(n, 0); }
  const s = sim.newGame(3, { mode: 'night', form: 'man', at: 'home' }); s.player.hunger = 100; let n = 0; const see = () => { n += kidOf(s).length; }; run(s, 30, see); assert.equal(s.player.form, 'man', 'starving he is still what he wants to be'); run(s, 10, see, (t) => ({ change: t === 0 })); assert.equal(s.player.form, 'wolf'); assert.equal(n, 0, 'nor when he starves');
});
test('no child can be hit, seized, dragged or frightened by the man, with every key there is, right beside him', () => {
  { const s = atHome(); run(s, 12); alone1(s); const w = one(s, 'wat'), hp = w.hp; for (let i = 0; i < 60 * 60; i++) { alone1(s); const inp = mash(s, i, w); sim.step(s, inp); assert.equal(s.player.form, 'man'); const o = one(s, 'wat'); assert.ok(o === w && o.hp === hp && o.mode === 'walk' && !o.held && !o.dragged && !o.air && !o.maim && !o.fear && !(o.hurt > 0) && !(o.stagger > 0), JSON.stringify(o)); assert.ok(!s.player.drag && !s.player.hold); }
    for (const kind of ['scream', 'howl', 'fight', 'crash']) { sim.noise(s, w.x + 20, w.y, 900, kind, 1); run(s, 0.5); assert.ok(w.mode === 'walk' && !w.fear, kind); } crowd.fright(s, w, 0, w.x + 10, w.y); assert.equal(w.mode, 'walk'); }
});
test('no child can be hit, seized, dragged or frightened by the wolf: when he begins to change nobody is there, and they come back later and unhurt', () => turns({ change: true }));
test('nor when he changes with a claw already in the air', () => turns({ change: true, attack: true, claw: true, run: true }));
test('no child is there for a wolf who starts as one, nor in a state saved while he changes', () => {
  { const s = atHome({ form: 'wolf' }); let n = 0; run(s, 20, () => { n += kidOf(s).length; }); assert.equal(n, 0); } { const s = atHome(); run(s, 5); sim.step(s, { change: true }); const c = JSON.parse(JSON.stringify(s)); let n = 0; run(c, 5, () => { n += kidOf(c).length; }); assert.equal(n, 0); }
});
test('nobody whom the wolf can reach is a child, whichever way he asks for prey', () => {
  const s = atHome(), p = s.player; run(s, 5); const w = one(s, 'wat'), a = one(s, 'agnes'); assert.ok(w && a); let n = 0; for (let i = 0; i < 60 * 30; i++) { alone1(s); sim.step(s, { change: i % 200 === 0, attack: i % 5 === 0 }); if (p.form === 'wolf' || p.state === 'change') { for (const q of WW.around(s, p.x, p.y, 3000, () => true)) if (q.his || q.look === 'child') n++; } } assert.equal(n, 0);
});
test('where somebody lies dead they do not come out, and they never come back before his eyes', () => {
  const s = atHome(); run(s, 5); sim.step(s, { change: true }); assert.ok(!one(s, 'wat')); s.town.his.gone = 0; s.player.form = 'man'; s.player.state = 'free'; put(s.player, H.x, H.y); let n = 0; run(s, 3, () => { alone1(s); n += kidOf(s).length; }); if (n) { const w = one(s, 'wat'); assert.ok(!geo.sees(s.player.x, s.player.y, 62, H.out[0], H.out[1], 46), 'in from behind the house'); assert.ok(w); }
  const c = atHome(); run(c, 5); sim.step(c, { change: true }); c.town.his.gone = 0; c.player.form = 'man'; c.player.state = 'free'; const b = c.people.find((o) => !o.wild && !o.his && o.hp > 0); put(b, H.x + 700, H.y); b.hp = 0; b.mode = 'dead'; put(c.player, H.x - 200, H.y + 1500); n = 0; run(c, 5, () => { alone1(c); n += kidOf(c).length; }); assert.equal(n, 0); b.mode = 'gone'; run(c, 5, () => alone1(c)); assert.equal(kidOf(c).length, 1);
  const g = atHome(); run(g, 5); sim.step(g, { change: true }); g.town.his.gone = 0; g.player.form = 'man'; g.player.state = 'free'; put(g.player, H.x - 200, H.y + 1500); const dead = { id: 990001, group: 'guard', kind: 'halberd', name: 'A man of the watch', x: H.x + 200, y: H.y + 150, z: 0, px: 0, py: 0, pz: 0, r: 11, tall: 70, heading: 0, hp: 0, mode: 'dead', t: 0, look: 1 }; n = 0; run(g, 5, () => { g.people = g.people.filter((o) => o.his || o.wild); g.bosses = []; g.guards = [dead]; n += kidOf(g).length; }); assert.equal(n, 0, 'nor beside a dead man of the watch');
});
test('Agnes and Kester in the state: a saved game goes on just as the one it was saved from, down to the last number, and an old state without them goes on too', () => {
  for (const at of [1.3, 7.2, 20.1]) { const s = atHome(); run(s, at); if (at > 20) { const w = one(s, 'wat'); [0, 1, -1, 2].some((a) => stands(s, w, a)); tap(s); assert.ok(s.talk); } assert.ok(s.frame % 30); const c = JSON.parse(JSON.stringify(s)), on = (q) => { crowd.parts(q); run(q, 14, null, (t) => (((t * 60) | 0) % 50 === 1 ? { use: true } : {})); return JSON.parse(JSON.stringify(q)); }, a = on(s), b = on(c); assert.equal(a.rng, b.rng, 'saved after ' + at + ' s'); assert.deepEqual(b, a); }
  const old = atHome(); delete old.town.his; run(old, 2); assert.ok(one(old, 'wat'));
});

test('no name is used for two things in crowd.js: the second would silently take the place of the first', () => { const l = require('fs').readFileSync(require('path').join(__dirname, '../js/crowd.js'), 'utf8').match(/^  function \w+/gm); assert.ok(l.length > 80); assert.deepEqual(l.filter((v, i) => l.indexOf(v) !== i), []); });
