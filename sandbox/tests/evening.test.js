/* The last quiet evening (js/evening.js): it comes to its end in whatever order he does things, and when he does nothing at all. */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood', 'evening']) require('../js/' + f + '.js');
const WW = globalThis.WW, { geo, sim } = WW, { hypot, atan2, cos, sin, abs, max } = Math; WW.buildWorld(7); const EV = WW.evening, H = EV.where(), W = EV.WORDS, crowd = WW.mod.crowd;
const own = (s, k) => s.people.find((o) => o.eve === k), goat = (s) => s.animals.find((o) => o.led), far = (s, x, y) => hypot(x - s.player.x, y - s.player.y);

/* Somebody who plays it. `log` keeps what was said, what he could do and what happened, each with its second. */
function game(opt = {}) {
  const s = sim.newGame(opt.seed || 7, { mode: 'day', form: 'man', at: 'home' }); s.guards = []; s.bosses = []; EV.start(s, opt); const p = s.player, log = { said: [], tips: new Set(), fx: [], heads: [], cut: [] }, seen = new Set(), now = new Map(); let was = '';
  const step = (inp) => {
    sim.step(s, Object.assign({ aim: p.heading }, inp)); for (const f of s.fx) log.fx.push([s.time, f.k]); if (s.tip) log.tips.add(s.tip.text); const c = s.talk, k = c ? c.id + ':' + c.eve + c.i + c.lines[c.i] : ''; if (k !== was) { was = k; if (c) log.said.push([s.time, c.name, c.lines[c.i], c.eve]); }
    for (const q of s.said) { const o = s.people.find((v) => v.id === q.id); if (o && o.eve && !seen.has(q.id + q.text)) { seen.add(q.id + q.text); log.heads.push([s.time, o.name, q.text]); } }
    /* A line over a head that nobody could read: she says the next one too soon, or a talk hides it all the time. */
    for (const o of s.people) if (o.eve) { const q = s.said.find((v) => v.id === o.id), n = now.get(o.id); if (n && (!q || q.text !== n[0])) { if (n[1] < 1.2 && (q || n[2] === n[3]) && !s.evening.rang) log.cut.push(n[0] + ' ' + n[1].toFixed(1) + ' s, then ' + (q && q.text)); now.delete(o.id); } if (q) { const v = now.get(o.id) || now.set(o.id, [q.text, 0, 0, 0]).get(o.id); v[3]++; if (s.talk) v[2]++; else v[1] += 1 / 60; } }
  };
  const over = () => !!s.evening.over, until = (f, secs = 60, inp) => { for (let i = 0; i < secs * 60 && !f() && !over(); i++) step(Object.assign({ aim: p.heading + (i % 2) * 0.03 }, inp)); return !!f(); }, wait = (secs) => until(() => false, secs);
  /* Along the streets to a point, and there he stands. */
  const walk = ([x, y], near = 16, run) => { let l = null, i = 0; for (let n = 0; n < 60 * 60 && far(s, x, y) > near && !over(); n++) { if (n % 90 === 0) { l = geo.walkable(p.x, p.y, x, y) ? [[x, y]] : geo.route(p.x, p.y, x, y, 6000) || [[x, y]]; i = 0; } while (i < l.length - 1 && far(s, ...l[i]) < 14) i++; const a = atan2(l[i][1] - p.y, l[i][0] - p.x); step({ x: cos(a), y: sin(a), run, aim: a }); } return far(s, x, y) <= near; };
  /* He presses E once it says so. */
  const press = (act, secs = 20) => { const ok = until(() => s.tip && s.tip.act === act, secs); assert.ok(ok, 'he could ' + act + ' at ' + s.time.toFixed(1) + ', ' + [p.x | 0, p.y | 0] + ' ' + JSON.stringify(s.tip)); step({ use: true }); step({}); };
  const E = s.evening, table = [H.table[0] - 45, H.table[1]], G = { s, p, E, log, step, until, wait, walk, press, over, table };
  G.goat = () => { const g = goat(s); assert.ok(walk([g.x, g.y], 50), 'to the goat'); press('goat'); assert.equal(E.goat, 'with'); assert.ok(walk(H.front, 60), 'home with her'); assert.ok(until(() => E.goat === 'home', 60), 'she is in her pen'); };
  G.sum = () => { assert.ok(walk(table, 14), 'to the table'); assert.ok(until(() => E.sum === 2, 80), 'the sum'); }; G.stick = () => { assert.ok(walk(H.stick, 60)); press('stick'); assert.equal(E.stick, 'hand'); assert.ok(walk(H.nail, 25)); press('nail'); assert.equal(E.stick, 'nail'); };
  G.horse = (secs) => { assert.ok(walk(H.beside, 22), 'to the step'); assert.ok(until(() => E.horse === 2, 60), 'the horse'); if (secs) { press('sit'); wait(secs); assert.ok(E.seat && E.seat.at === 'step', 'he still sits'); until(() => !E.seat, 5, { x: 1 }); } };
  G.eat = () => { assert.ok(walk(H.over.tom, 18), 'to the bench'); if (!E.seat) press('sit'); assert.ok(until(over, 200), 'and it ends'); };
  return G;
}
/* What holds however it was played. */
function whole(G, name) {
  const { s, E, log } = G, at = (k) => (log.fx.find((f) => f[1] === k) || [0])[0]; assert.ok(EV.done(s), name + ': it is over'); for (const k of ['goat', 'sum', 'bowls', 'bell', 'light']) assert.ok(E.seen.includes(k), name + ': ' + k + ' of ' + E.seen); assert.ok(at('bell') > 0 && log.fx.filter((f) => f[1] === 'bell').length === 1, name + ': one bell');
  assert.deepEqual(log.cut, [], name + ': every line can be read'); const b = log.heads.filter((q) => q[2] === W.wat.cut[0]); assert.ok(b.length === 1 && at('bell') - b[0][0] < 2, name + ': the bell rings into what Wat is saying'); assert.equal(E.goat, 'home'); assert.equal(E.stick, 'nail'); assert.ok(E.glare === 1 && E.hooves === 1); const w = own(s, 'wat'), a = own(s, 'agnes'); for (const o of [w, a]) assert.equal(geo.room(o.x, o.y, o.z), H.home, name + ': ' + o.name + ' is at home'); assert.equal(w.act, 'sit'); assert.ok(E.bowls[2] > 0.6, 'she has gone on filling it: ' + E.bowls);
  assert.ok(s.people.every((o) => o.hp > 0 && !o.maim && o.mode !== 'down'), 'nobody is hurt'); assert.equal(s.guards.length + s.bosses.length, 0); assert.equal(s.player.form, 'man'); assert.ok(s.player.hp > 0 && !s.over);
  console.log('# ' + name + ': ' + s.time.toFixed(0) + ' s, ' + E.seen.join(' ') + ', ' + (log.said.length + log.heads.length) + ' lines');
}

test('in the order it was written', () => {
  const G = game(); G.goat(); G.sum(); G.stick(); G.horse(45); G.eat(); whole(G, 'as written'); const { E, log } = G; assert.deepEqual(E.seen, ['home', 'goat', 'sum', 'horse', 'bowls', 'bell', 'light']); assert.ok(G.s.time > 150 && G.s.time < 330, 'about four minutes: ' + G.s.time);
  const talk = (k) => log.said.filter((q) => q[3] === k).map((q) => q[2]), bare = (l) => l.map((q) => q.replace(/^\w+: /, '')); assert.deepEqual(talk('sum'), bare(W.agnes.sum)); assert.deepEqual(talk('show'), bare(W.wat.show)); assert.ok(talk('step').length >= 4, 'the two on the step talk'); assert.deepEqual(talk('eat'), bare(W.bowls.eat.flat())); assert.ok(log.fx.some((f) => f[1] === 'whistle'));
  for (const t of ['Take her home', 'Take the stick', 'Hang it on the nail', 'Sit down']) assert.ok(log.tips.has(t), t); const heads = log.heads.map((q) => q[2]); assert.ok(heads.filter((q) => W.greet.first.includes(q)).length >= 1); assert.ok(heads.some((q) => W.neighbour.near.includes(q)) && heads.some((q) => W.neighbour.taken.includes(q)) && heads.some((q) => W.greet.goat.includes(q)));
});
test('first the small horse, then the sum, and the goat last', () => { const G = game(); G.horse(20); G.sum(); G.stick(); G.goat(); G.eat(); whole(G, 'goat last'); assert.ok(G.log.heads.some((q) => W.greet.round.includes(q[2])), 'one hears where the steward has been'); });
test('he runs home, goes straight to the table and sits down: everything comes to him there', () => {
  const G = game(); assert.ok(G.walk(H.front, 40, true)); G.walk(H.over.tom, 18); G.press('sit'); const { E } = G; assert.ok(G.until(() => G.over(), 260)); whole(G, 'straight to the table'); assert.ok(G.log.heads.some((q) => W.bowls.goat.includes(q[2])), 'the goat came by herself'); assert.ok(E.seen.indexOf('sum') < E.seen.indexOf('horse') && E.horse === 2, 'the horse came to the table: ' + E.seen); assert.ok(G.log.heads.some((q) => W.agnes.self.includes(q[2])), 'she has hung up the stick');
});
test('he walks off in the middle of the sum, comes back, never touches the stick and leaves the goat where she is', () => {
  const G = game({ seed: 3 }), { E, s } = G; assert.ok(G.walk(G.table, 14)); assert.ok(G.until(() => s.talk && s.talk.eve === 'sum' && s.talk.i === 3, 40)); G.walk([H.front[0] + 160, H.front[1]], 20); const at = E.k; assert.ok(!s.talk && E.sum === 1 && at >= 3, 'it has broken off'); assert.ok(!E.seen.includes('sum')); G.wait(3); G.walk(G.table, 14);
  assert.ok(G.until(() => s.talk && s.talk.eve === 'sum', 20)); assert.equal(s.talk.i, at, 'she goes on where she was'); assert.ok(G.until(() => E.sum === 2, 60)); G.horse(0); assert.ok(G.until(() => E.stick === 'nail', 60), 'she hangs it up herself'); G.eat(); whole(G, 'he walks off');
});
test('he talks to everybody, brings the goat only half the way, and gets up in the middle of the meal', () => {
  const G = game({ seed: 11 }), { E, s, p } = G; let n = 0; for (const o of s.people.filter((q) => q.eve === 'villager').sort((a, b) => far(s, a.x, a.y) - far(s, b.x, b.y)).slice(0, 4)) { G.walk([o.x, o.y], 46); if (G.until(() => s.tip && s.tip.text === 'Talk to ' + o.name, 4)) { G.step({ use: true }); G.step({}); n++; G.until(() => !s.talk, 20); } } assert.ok(n >= 3, n + ' talks');
  const g = goat(s); G.walk([g.x, g.y], 50); G.press('goat'); G.wait(2); G.walk([p.x + 40, p.y + 330], 40, true); G.walk(H.front, 40, true); assert.ok(E.goat === 'with' || E.goat === 'comes' || E.goat === 'home'); G.sum(); G.stick(); G.horse(0); if (E.goat === 'with') { G.walk([g.x, g.y], 60); G.walk(H.front, 40); } assert.ok(G.until(() => E.goat === 'home', 60)); G.walk(H.over.tom, 18); G.press('sit');
  assert.ok(G.until(() => E.meal && E.meal.at === 'eat', 60)); G.until(() => !E.seat, 5, { y: 1 }); G.walk(H.front, 30); G.wait(5); assert.ok(!G.over() && E.meal.at === 'eat', 'they wait for him'); G.eat(); whole(G, 'gets up from the table');
});
test('he does nothing at all: it goes on without him to its end, and he is not left waiting', () => {
  const s = sim.newGame(7, { mode: 'day', form: 'man', at: 'home' }); s.guards = []; s.bosses = []; EV.start(s, {}); const p = s.player, x = p.x, y = p.y, said = new Set(); let came = 0; for (let i = 0; i < 60 * 400 && !EV.done(s); i++) { sim.step(s, {}); if (s.evening.came === 2) came = 1; for (const q of s.said) said.add(q.text); }
  assert.ok(EV.done(s)); assert.ok(s.time < 300, s.time + ' s'); assert.ok(hypot(p.x - x, p.y - y) < 30, 'he stands where he stood'); assert.ok(came && W.wat.comes.every((q) => said.has(q)), 'Wat came to look for him'); assert.ok(s.evening.bowls[1] > 0.8, 'his bowl waits for him: ' + s.evening.bowls); for (const k of ['wat', 'agnes']) { const o = own(s, k); assert.equal(geo.room(o.x, o.y, o.z), H.home); } console.log('# nothing at all: ' + s.time.toFixed(0) + ' s');
});

/* He goes in, sits down and lets it come. */
const sits = (opt) => { const G = game(opt), { s, E } = G; if (!E.seat) { G.walk(H.front, 40, true); G.walk(H.over.tom, 18); G.press('sit'); } assert.ok(G.until(G.over, 260), JSON.stringify(opt) + ' ends: ' + JSON.stringify([E.step, E.seen, E.meal, s.time])); return G; };
for (const half of [0, 1]) test('every step can be left out, ' + (half ? 'the later ones' : 'the earlier ones'), () => {
  for (const k of half ? ['bowls', 'bell', 'light'] : ['home', 'goat', 'sum', 'horse']) {
    const { s, E, log } = sits({ without: [k] }), said = log.said.map((q) => q[3]); assert.ok(!E.seen.includes(k), k + ' is out: ' + E.seen); for (const v of EV.STEPS) if (v !== k) assert.ok(E.seen.includes(v), 'without ' + k + ' there is still ' + v + ': ' + E.seen); assert.equal(said.includes('sum'), k !== 'sum'); assert.equal(said.includes('show'), k !== 'horse'); assert.equal(said.includes('eat'), k !== 'bowls'); assert.equal(log.fx.some((f) => f[1] === 'bell'), k !== 'bell'); assert.equal(E.glare, k === 'light' ? 0 : 1);
    if (k === 'home') assert.ok(log.fx.length && s.time < 200); if (k === 'goat') { assert.ok(!log.tips.has('Take her home')); assert.ok(!log.heads.some((q) => W.neighbour.near.concat(W.bowls.goat, W.wat.goat).includes(q[2]))); } if (k === 'sum') assert.ok(!log.tips.has('Take the stick') && E.stick === 'nail'); console.log('# without ' + k + ': ' + s.time.toFixed(0) + ' s');
  }
});
test('it can begin at every step, and what was done before is done', () => {
  for (const [i, k] of EV.STEPS.entries()) { const { s, E, log } = sits({ from: k }); for (const v of EV.STEPS.slice(0, i)) assert.ok(E.seen.indexOf(v) < i, k + ': ' + v); const said = log.said.map((q) => q[3]); assert.equal(said.includes('sum'), i <= 2, k); assert.equal(said.includes('eat'), i <= 4, k); assert.equal(log.fx.some((f) => f[1] === 'bell'), i <= 5, k); assert.equal(E.glare, 1); console.log('# from ' + k + ': ' + s.time.toFixed(0) + ' s'); }
  const s = game({ from: 'horse', seen: { home: 1, sum: 1 } }).s; assert.deepEqual(s.evening.seen, ['home', 'sum']); assert.equal(s.evening.goat, 'out', 'the goat he has not brought is still out');
});
test('he gets up from the table and does not come back: they eat without him, and it ends', () => {
  const G = game({ from: 'bowls' }), { s, E, p } = G; G.walk(H.over.tom, 18); G.press('sit'); assert.ok(G.until(() => E.meal && E.meal.at === 'eat', 60)); G.until(() => !E.seat, 5, { y: 1 }); assert.equal(p.crouch, 0); G.walk([H.front[0] + 300, H.front[1]], 20); const t = s.time; assert.ok(G.until(G.over, 200)); assert.ok(s.time - t < 140 && s.time - t > 30); for (const k of ['wat', 'agnes']) { const o = own(s, k); assert.equal(geo.room(o.x, o.y, o.z), H.home); }
});
test('while the bell rings everybody stands still for one breath, only Agnes goes on filling the third bowl', () => {
  const G = game({ from: 'bowls' }), { s, E } = G; G.walk(H.over.tom, 18); G.press('sit'); G.until(() => E.rang > 0, 200); assert.ok(E.rang > 0 && !E.lit); assert.ok(E.bowls[2] < 0.6, 'the third is not full: ' + E.bowls); const k = E.bowls[2], l = s.people.filter((o) => o.mode === 'walk' && !o.wild && o.eve !== 'agnes' && far(s, o.x, o.y) < 1500), at = l.map((o) => [o.x, o.y]), dusk = E.dusk; assert.ok(l.length > 6, l.length + ' in the street'); G.wait(crowd.TUNE.sign.breath - 0.2);
  l.forEach((o, i) => assert.ok(hypot(o.x - at[i][0], o.y - at[i][1]) < 0.01 && !o.speed, (o.name || o.job) + ' goes on')); assert.ok(E.bowls[2] > k + 0.1, 'and she fills it'); assert.ok(E.dusk >= dusk && !E.glare); G.wait(1.6); assert.ok(E.glare > 0 && E.hooves > 0, 'then the light and the hooves');
});
test('whoever asks Wat before anything else is shown the horse, and on the way he has other things to say', () => {
  const G = game(), { s, E, log } = G, w = own(s, 'wat'); E.horse = 0; G.walk(H.front, 40); s.player.x = w.x + 30; s.player.y = w.y; s.player.heading = Math.PI; w.t = 0; G.press('talk', 4); assert.equal(s.talk.eve, 'show'); assert.ok(G.until(() => E.horse === 2, 60)); assert.deepEqual(log.said.map((q) => q[2]), W.wat.show.map((q) => q.replace(/^\w+: /, '')));
  const Q = game(); assert.ok(Q.until(() => Q.E.came === 2, 120), 'he has come up the street'); Q.press('talk', 6); assert.ok(!Q.s.talk && Q.log.heads.some((q) => W.wat.road.includes(q[2]))); assert.ok(!Q.log.said.length);
});
test('she counts it once through and then not for a while, and not at all while the two sit on the step', () => {
  const G = game({ from: 'horse', seen: { home: 1, goat: 1, horse: 1 } }), { E, log } = G; assert.equal(E.sum, 0); const on = (secs) => G.until(() => false, secs, { run: true }); G.walk(H.front, 24); on(50); const l = log.heads.filter((q) => W.agnes.count.includes(q[2])); assert.ok(l.length === 8, l.length + ' lines'); on(8); assert.equal(E.said['agnes.count'], 8); G.walk(H.beside, 22); G.press('sit'); G.wait(60); assert.equal(E.said['agnes.count'], 8); assert.ok(E.seat && log.said.length > 3);
});
test('he is about at home and the goat is still out: they say what is missing, she comes by herself in the end, and he gets his supper', () => {
  const G = game({ from: 'sum', seen: { home: 1 } }), { s, E, log } = G; G.sum(); G.stick(); G.horse(0); const t = s.time, to = [G.table, H.front]; for (let i = 0; i < 160 && E.goat !== 'home' && !E.meal; i++) G.walk(to[i % 2], 24); assert.equal(E.goat, 'home'); assert.ok(s.time - t < 170, (s.time - t).toFixed()); const l = log.heads.map((q) => q[2]).filter((q) => W.miss.goat.concat(W.miss.burr).includes(q)); assert.ok(l.length >= 2 && new Set(l).size === l.length, l.join(' ')); assert.ok(G.until(() => E.meal, 60, {}));
});
test('what is shown and said is for him: nothing of it goes on through a wall, and it goes on where it was when he comes back', () => {
  for (const seed of [1, 7]) { const G = game({ seed }), { s, E, log } = G; G.walk(H.front, 24, true); G.walk(G.table, 14, true); assert.ok(E.horse < 2 && !log.said.filter((q) => q[3] === 'show').slice(1).length, 'he has run past Wat'); assert.ok(G.until(() => s.talk && s.talk.eve === 'sum' && s.talk.i === 2, 40)); G.walk(H.beside, 22); G.until(() => !s.talk || s.talk.eve !== 'sum', 3); assert.ok(E.sum === 1 && E.k >= 2, 'the sum has broken off'); assert.ok(G.until(() => E.horse === 2, 60)); G.walk(G.table, 14); assert.ok(G.until(() => E.sum === 2, 60)); assert.deepEqual(log.cut, []); }
});
test('she hangs the stick up at the nail and nowhere else, and Wat comes to the bench without walking through him, whether he sits or stands there', () => {
  for (const [from, sit] of [['sum', 1], ['bowls', 1], ['bowls', 0]]) {
    const G = game({ from }), { s, E, p } = G, a = own(s, 'agnes'), w = own(s, 'wat'); G.walk(H.front, 40); G.walk(H.over.tom, 12); if (sit) G.press('sit'); let hung = null, least = 1e9, was = E.stick; const secs = sit ? 90 : 25;
    for (let i = 0; i < secs * 60 && !(E.meal && E.meal.wat); i++) { G.step({}); if (E.stick === 'nail' && was !== 'nail') hung = hypot(a.x - H.peg[0], a.y - H.peg[1]); was = E.stick; if (E.meal && !w.sits) least = Math.min(least, far(s, w.x, w.y)); if (w.sits && w.act === 'walk') least = Math.min(least, far(s, w.x, w.y)); }
    assert.ok(E.meal && E.meal.wat, from + sit + ': Wat sits'); if (from === 'sum') assert.ok(hung !== null && hung < 45, 'she was ' + hung + ' from the nail'); console.log('# ' + from + sit + ': the nail ' + (hung && hung.toFixed()) + ', Wat as near as ' + least.toFixed(1)); if (sit) assert.ok(least > 16, 'Wat was ' + least);
  }
});
test('E at the bench and on the step sits him down though he is still walking, and one who holds the key for long gets up again', () => {
  for (const [at, from] of [[H.over.tom, 'bowls'], [H.beside, 'bowls']]) { const G = game({ from }), { s, E, p } = G; G.walk(H.front, 40); assert.ok(G.walk(at, 30)); const a = atan2(at[1] - p.y, at[0] - p.x), on = { x: cos(a), y: sin(a) }; let i = 0; while (i++ < 90 && !(s.tip && s.tip.act === 'sit')) G.step(on); assert.ok(s.tip && s.tip.act === 'sit', 'he may sit down'); G.step(Object.assign({ use: true }, on)); for (let k = 0; k < 12; k++) G.step(on); assert.ok(E.seat, 'he sits down'); G.wait(1); assert.ok(E.seat && E.seat.k === 1); G.step(on); G.until(() => !E.seat, 2, on); assert.ok(!E.seat, 'and gets up'); G.wait(0.5); G.walk(at, 26); G.press('sit'); }
});
test('nothing of it from the top of the table or the roof', () => { const G = game({ from: 'bowls' }), { s, p } = G; G.walk(H.front, 40); G.walk(H.over.tom, 14); assert.ok(G.until(() => s.tip && s.tip.act === 'sit', 4)); p.x = H.table[0] + (H.stick[0] - H.table[0]) * 0.6; p.y = H.stick[1]; p.x = H.stick[0]; p.z = p.pz = H.top; p.vz = 0; for (let i = 0; i < 20; i++) G.step({}); assert.ok(p.z > 14, 'he stands on it: ' + p.z); assert.ok(!s.tip || s.tip.act !== 'sit', JSON.stringify(s.tip)); });
test('supper waits for him for as long as he is about', () => {
  const G = game({ from: 'bowls' }), { s, E } = G; G.walk(H.over.tom, 18); G.press('sit'); assert.ok(G.until(() => E.meal, 20)); G.until(() => !E.seat, 5, { y: 1 }); G.until(() => false, 200, { run: true }); assert.ok(E.meal.at === 'lay' && !E.meal.alone && !E.rang, JSON.stringify(E.meal)); assert.ok(G.log.heads.some((q) => W.bowls.wait.includes(q[2]))); G.eat(); assert.ok(E.bowls[2] > 0.6);
});
test('nobody out in the wood is heard that evening', () => { const G = game({ seed: 2 }), { s } = G; G.walk(H.front, 40, true); s.player.x -= 260; let n = 0; const o = s.people.find((q) => q.wild); for (let i = 0; i < 60 * 40; i++) { if (i % 300 === 0) sim.say(s, o, 'Mind the smoke.'); G.step({}); if (s.said.some((q) => s.people.some((v) => v.wild && v.id === q.id))) n++; } assert.equal(n, 0); });
test('nobody in the village stands in a wall, on the way of another or in his way, and all of them have something to do', () => {
  for (const seed of [1, 7, 23]) { const { s } = game({ seed }), l = s.people.filter((o) => o.eve); assert.ok(l.length >= 10, seed + ': ' + l.length); assert.equal(new Set(l.map((o) => o.id)).size, l.length); assert.ok(l.some((o) => o.fence), 'one stands at the fence'); for (const o of l) { assert.ok(geo.clear(o.x, o.y, o.r - 1, 0, o.tall - 2), o.name + ' stands in something'); for (const q of l) if (q !== o) assert.ok(hypot(o.x - q.x, o.y - q.y) > 20, o.name + ' and ' + q.name); assert.ok(o.act, o.name); } assert.ok(!s.people.some((o) => !o.eve && o.x > H.front[0] - 700 && o.x < H.front[0] + 500 && abs(o.y - H.front[1]) < 700), 'nobody else is about'); }
});
test('a copy of the game goes on in the same way, from the middle of it', () => {
  const G = game(), { s } = G; G.walk(H.front, 40, true); G.walk(G.table, 14); G.until(() => s.talk, 20); const c = JSON.parse(JSON.stringify(s)); assert.deepEqual(c.evening, s.evening); const go = (q) => { for (let i = 0; i < 60 * 25; i++) sim.step(q, { x: i > 900 ? 0.5 : 0, aim: 1 }); return JSON.stringify([q.evening, q.talk, q.player.x, q.people.filter((o) => o.eve).map((o) => [o.x, o.y, o.act])]); }; assert.equal(go(c), go(s));
});
test('the words: short and plain, each only once, and none of what nobody knows yet', () => {
  const never = /vampir|undead|wol(f|ves)|curse|spell|magic|moon|monster|beast|\bblood|\blords?\b|\bfear|afraid|scared|\bdead\b|\bdied?\b|\bkill|danger|\bnight watch|\btax(es)?\b|okay|kids?\b|minutes?\b|seconds?\b|sorry/i, long = new Set(['talk', 'show', 'sit', 'whistle', 'more', 'sum', 'eat']), all = [];
  for (const g in W) for (const k in W[g]) for (const q of W[g][k].flat()) { const l = q.replace(/^(Tom|Agnes|Wat): /, ''); assert.ok(l.length <= (long.has(k) ? 70 : 48), l.length + ': ' + l); assert.match(l, /^[A-Z“]/); if (k === 'cut') assert.match(l, /\w$/, 'the bell rings into this one'); else assert.match(l, /[.?!”]$/); assert.ok(!/['"]|--|[–—]|  /.test(l), l); assert.ok(!never.test(l), l); all.push(l); }
  assert.equal(new Set(all).size, all.length); assert.ok(all.length > 120); for (const k of ['more', 'sit', 'eat', 'whistle']) for (const g in W) if (W[g][k]) for (const l of W[g][k]) assert.ok(l.length >= 1 && l.length <= 4);
});
test('a step stays quick', () => { const G = game(); G.wait(3); const t = process.hrtime.bigint(); G.walk(H.front, 40); const ms = Number(process.hrtime.bigint() - t) / 1e6 / (60 * 25); console.log('# ' + ms.toFixed(2) + ' ms a step'); assert.ok(ms < 1.5, ms + ' ms'); });
