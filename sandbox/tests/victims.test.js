/* The living: pulled along by the leg, held, shaken, let go; and what fear does to whoever has seen the wolf. All of it through sim.step. */
const { test, assert, WW, geo, sim, put, hypot, max } = require('./crowd.sim.js');
const { D, A, TRAITS, trait, hush } = WW.wary, HP = WW.CONFIG.people.hp, X = 8601, Y = 6005, VICTIM = WW.mod.crowd.WORDS.VICTIM;
/* The wolf in the open street, one stranger before him, and nobody else. */
function meet(o) {
  const q = Object.assign({ gap: 34, kind: 'wife', might: 0, seed: 5, at: [X, Y] }, o), s = sim.newGame(q.seed, { mode: 'night', form: 'wolf' }), p = s.player, [x, y] = q.at; put(p, x, y); p.heading = 0; p.might = q.might; s.guards = []; s.bosses = []; s.animals = []; s.carts = []; s.strays = [];
  const v = s.people.find((k) => !k.wild && !k.name && !k.inside) || s.people[0]; s.people = [v]; put(v, x + q.gap, y);
  Object.assign(v, { id: 900, kind: q.kind, job: 'walker', hp: HP, maim: 0, cut: 0, held: 0, mode: 'walk', fear: null, act: 'walk', gen: 0, t: 0.35, stay: 0.36, from: [x, y], heading: 0, nerve: 0.5, door: null, path: null, seat: null, plan: 'hold', clumsy: false, seek: 9, kx: 0, ky: 0, speed: 0 }, q.more); return { s, p, v };
}
/* Plays on and writes down what happened: [seconds, event]. */
const go = (q, secs, inp, each) => { const l = q.log || (q.log = []); for (let i = 0; i < secs * 60 && !q.s.over; i++) { q.n = (q.n || 0) + 1; sim.step(q.s, Object.assign({ aim: 0 }, typeof inp === 'function' ? inp(i) : inp)); q.s.guards = []; for (const f of q.s.fx) l.push([q.n / 60, f.k, f]); if (each) each(i); } return q; };
const has = (q, k) => q.log.filter((e) => e[1] === k), circle = (i) => ({ use: true, x: Math.cos(i / 90), y: Math.sin(i / 90) }); // round and round, so that nothing is in the way
const taken = (o) => { const q = go(meet(o), 0.9, (i) => ({ use: true, x: i > 25 ? 1 : 0, y: 0 })); assert.ok(q.p.drag && q.p.drag.id === q.v.id, 'he has them by the leg'); return q; };

test('E held on somebody alive: still, he presses them down; as he goes on they come along; let go, they are in his paws', () => {
  const q = go(meet(), 0.9, { use: true }); assert.ok(q.p.pin && q.p.hold && !q.p.drag, 'still: pressed down'); const x = q.p.x; go(q, 1.6, { use: true, x: 1, y: 0 }); assert.ok(q.p.drag && !q.p.hold && !q.p.pin, 'going on: dragged'); assert.ok(q.p.x > x + 30, 'and they get on'); assert.equal(q.v.mode, 'down'); assert.ok(hypot(q.v.x - q.p.x, q.v.y - q.p.y) < 90);
  go(q, 0.8, { use: true }); assert.ok(q.p.pin && q.p.hold && !q.p.drag, 'he stops: pressed down again'); go(q, 0.6, { use: true, x: 1, y: 0 }); assert.ok(q.p.drag); go(q, 0.3, { x: 1, y: 0 }); assert.ok(q.p.hold && !q.p.drag, 'E let go: he keeps them'); assert.equal(q.v.hp, HP, 'and nothing of this hurts'); JSON.parse(JSON.stringify(q.s.player));
});
test('they struggle and tear loose: later the stronger he is, sooner once he is out of breath, and then they run', () => {
  const lasts = (o, spent, knack) => { const q = taken(o); if (knack) q.s.instincts = Object.assign({}, q.s.instincts, { has: [knack] }); q.p.stamina = 100; let at = 0; go(q, 24, circle, () => { q.p.stamina = spent ? 0 : 100; if (!at && has(q, 'loose').length) at = q.n / 60; }); assert.ok(at, 'they never got loose'); return [at, q]; };
  const [weak, q] = lasts({}), [strong] = lasts({ might: 3 }), [tired] = lasts({}, true), [smith] = lasts({ kind: 'smith' }), [jaws] = lasts({}, false, 'jaws'); assert.ok(jaws > weak * 1.4, 'the instinct that holds longer counts here too: ' + jaws); console.log('# loose after ' + [weak, strong, tired, smith].map((v) => v.toFixed(1)).join(', ') + ' s: on the first night, at his strongest, out of breath, a smith');
  assert.ok(weak > 5 && weak < 10); assert.ok(strong > weak * 1.5); assert.ok(tired < weak * 0.75); assert.ok(smith < weak); assert.ok(!q.p.drag && q.v.hp === HP && !q.v.held && !q.v.dragged); assert.ok(has(q, 'scream').length > 2);
});
test('a click shakes them and a right click strikes: they hang still and come along longer, and neither ever kills', () => {
  const plain = taken(), shaken = taken(); let a = 0, b = 0; go(plain, 16, circle, () => { plain.p.stamina = 100; if (!a && !plain.p.drag) a = plain.n / 60; }); go(shaken, 30, (i) => Object.assign(circle(i), { attack: i % 240 === 120 }), () => { shaken.p.stamina = 100; if (!b && !shaken.p.drag) b = shaken.n / 60; }); assert.ok(a && (!b || b > a * 1.6), 'loose after ' + a + ', shaken after ' + b); assert.ok(has(shaken, 'yank').length >= 3);
  const hit = taken(); go(hit, 12, (i) => Object.assign(circle(i), { heavy: i % 50 === 10 }), () => { hit.p.stamina = 100; }); assert.ok(hit.v.hp >= D.least && hit.v.hp < HP, 'left with ' + hit.v.hp); assert.ok(has(hit, 'yank').some((e) => e[2].hard)); assert.ok(!has(hit, 'kill').length);
});
test('somebody alive is slower to drag than a body, and costs breath', () => {
  const way = (dead) => { const q = taken(); if (dead) { q.v.hp = 0; q.v.mode = 'dead'; } let l = 0, x = q.p.x, y = q.p.y; q.p.stamina = 80; go(q, 4, { use: true, x: -1, y: 0 }, () => { l += hypot(q.p.x - x, q.p.y - y); x = q.p.x; y = q.p.y; }); assert.ok(q.p.drag); return [l / 4, q.p.stamina]; }, [live, left] = way(false), [dead, rest] = way(true); console.log(`# ${live.toFixed(0)} a second with the living, ${dead.toFixed(0)} with the dead; breath 80 to ${left.toFixed(0)} and ${rest.toFixed(0)}`); assert.ok(live < dead * 0.9 && live > dead * 0.4); assert.ok(left < 70 && rest > left + 10);
});
test('everybody near hears them, and in a hiding place or a dark alley far fewer', () => {
  const W = geo.world, open = meet(), far = (at) => { const q = taken({ at }); let r = 0; go(q, 3, (i) => ({ use: true, x: Math.cos(i / 9), y: Math.sin(i / 9) }), () => { for (const n of q.s.noises) if (n.by === q.v.id && n.kind === 'scream') r = max(r, n.r); }); return [r, q]; };
  assert.equal(hush(open.s, open.v), 1, 'Cheap Street is no hiding place'); const [loud] = far([X, Y]); assert.ok(loud > 400, 'heard ' + loud);
  const h = W.hides.find((v) => !v.cart && v.kind !== 'crown' && v.kind !== 'crate' && [0, 1, 2, 3].every((k) => geo.clear(v.x + Math.cos(k * 1.57) * 70, v.y + Math.sin(k * 1.57) * 70, 18, geo.floorAt(v.x, v.y, 20), 60))), v = open.v; if (h) { put(v, h.x, h.y); v.hushed = 0; assert.equal(hush(open.s, v), D.hidden, 'in the ' + h.kind); }
  const at = (x, y) => { put(v, x, y); v.hushed = 0; return hush(open.s, v); }, n = { [D.hidden]: 0, [D.alley]: 0, 1: 0 }; for (const a of W.alleys) if (a.room) assert.equal(at(...a.room[1]), D.hidden, 'the corner for two at ' + a.l[0]); for (const a of W.alleys) for (const q of a.l.slice(1)) n[at(...q)]++; let streets = 0; for (const e of W.streets.edges) { if (e.village) continue; const a = W.streets.nodes[e.a], b = W.streets.nodes[e.b]; if (at((a.x + b.x) / 2, (a.y + b.y) / 2) === D.alley) streets++; }
  console.log('# in the alleys: ' + JSON.stringify(n) + ', dark streets ' + streets); assert.ok(n[D.alley] > 2 && n[D.hidden] > 20 && n[1] > 20, 'and where the street looks in it is as loud as there'); assert.equal(streets, 0, 'a street is a street');
});
test('let go of by his own will they crawl away backwards, get up, and run', () => {
  const q = taken(); go(q, 0.4, { x: 1, y: 0 }); assert.ok(q.p.hold); const d0 = hypot(q.v.x - q.p.x, q.v.y - q.p.y), saw = []; go(q, 0.1, { drop: true }); go(q, 9, {}, () => { const k = q.v.mode === 'flee' ? q.v.fear : q.v.mode; if (saw[saw.length - 1] !== k) saw.push(k); }); console.log('# let go: ' + saw.join(', ')); const b = saw.indexOf('back'); assert.ok(b >= 0 && b < 4, 'he crawls'); assert.ok(!saw.slice(0, b).includes('walk')); assert.ok(saw.slice(b).some((k) => k === 'run' || k === 'in'), 'and runs'); assert.equal(q.v.hp, HP); assert.ok(q.v.mode === 'in' || hypot(q.v.x - q.p.x, q.v.y - q.p.y) > d0 + 60);
});
test('whichever way he goes with somebody alive he goes backwards, his eyes on them', () => {
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, q = go(meet(), 0.9, { use: true }), x = q.p.x, y = q.p.y; let worst = 9; go(q, 2, { use: true, x: Math.cos(a), y: Math.sin(a) }, (i) => { if (!q.p.drag) return; assert.ok(q.p.drag.back > 0.5, 'he turns his back, way ' + k); if (i > 80) worst = Math.min(worst, Math.cos(Math.atan2(q.v.y - q.p.y, q.v.x - q.p.x) - q.p.heading)); }); assert.ok(worst > 0.7, 'they lie before him, way ' + k + ': ' + worst.toFixed(2)); assert.ok((q.p.x - x) * Math.cos(a) + (q.p.y - y) * Math.sin(a) > 60, 'way ' + k); }
});
test('whoever never takes fright gets up again all the same when he is let go', () => {
  const q = go(meet({ more: { wash: 1 } }), 0.9, { use: true }); assert.ok(q.p.hold); go(q, 0.1, { drop: true }); let up = 0; go(q, 6, {}, () => { if (!up && q.v.mode !== 'down') up = q.n / 60; }); assert.ok(up, 'he lies there for good');
});
test('a stone or a staff only loosens his hold on somebody alive, held or dragged; the third blow of a staff, which takes two men, or one of the watch ends it', () => {
  const blow = (q, n, small) => { q.p.safe = 0; WW.hurtPlayer(q.s, n, { x: q.p.x + 60, y: q.p.y }, { push: 50, small }); };
  for (const drag of [false, true]) {
    const q = drag ? taken() : go(meet(), 0.9, { use: true }), has1 = () => !!(q.p.hold || q.p.drag); blow(q, 3, 0.2); assert.ok(has1(), 'a stone'); q.p[q.p.drag ? 'drag' : 'hold'].shook = 0; blow(q, 8, 0.34); assert.ok(has1(), 'the first blow'); go(q, 0.5, { use: true, x: drag ? 0 : 1, y: 0 }); assert.ok(has1()); blow(q, 8, 0.34); assert.ok(has1(), 'the second'); go(q, 0.5, { use: true, x: drag ? 1 : 0, y: 0 }); assert.ok(has1(), 'and they are not forgotten when he takes them another way'); blow(q, 8, 0.34); assert.ok(!has1(), 'the third');
    const w = drag ? taken() : go(meet(), 0.9, { use: true }); blow(w, 16); assert.ok(!w.p.hold && !w.p.drag, 'a blow of the watch');
  }
});
test('E takes the one he follows before anybody nearer and before a body, and whoever kneels or crawls there last', () => {
  const second = (q, more) => { const w = Object.assign(JSON.parse(JSON.stringify(q.v)), { id: 901 }, more); put(w, q.p.x + 22, q.p.y + 14); put(q.v, q.p.x + 38, q.p.y - 6); q.s.people.push(w); return w; }, E = (q) => go(q, 0.2, (i) => ({ use: i < 3 })).p, id = (p) => (p.hold || p.drag || p.eat || {}).id;
  assert.equal(id(E((() => { const q = meet({ gap: 44 }); second(q); return q; })())), 901, 'the nearer one, as ever'); assert.equal(id(E((() => { const q = meet({ gap: 44 }); second(q, { mode: 'flee', fear: 'plead', act: 'pleads', lasts: 9, did: 63 }); return q; })())), 900, 'not the one on his knees');
  const lead = (q) => { q.s.lead = { id: 900, mark: 'clerk', state: 'over', end: null, t: 0, answer: [], door: null }; return q; }; assert.equal(id(E((() => { const q = lead(meet({ gap: 44 })); second(q); return q; })())), 900, 'the one he follows');
  const body = (q) => { const w = second(q); WW.hurt(q.s, w, 999, { from: q.p }); return q; }; assert.equal(id(E(body(meet({ gap: 44 })))), 901, 'a body goes before the living'); assert.equal(id(E(lead(body(meet({ gap: 44 }))))), 900, 'but not before the one he follows');
});
test('whoever stays in the street for fear does not bring the watch twice: no second scream at the sight of him within the minute, and none for beating on a door', () => {
  let first = 0, again = 0, doors = 0; for (let seed = 1; seed <= 60; seed++) { const q = meet({ seed, gap: 200 }), at = () => has(q, 'scream').length, see = () => { Object.assign(q.v, { mode: 'startle', act: 'gasp', gen: 0, t: 0, stay: 0.1, shock: false }); go(q, 0.3, {}); }; see(); const n = at(); if (!n) continue; first++; see(); if (at() > n) again++; q.s.time += A.once; see(); if (at() > n) doors++; }
  assert.ok(first > 20, 'they do scream: ' + first); assert.equal(again, 0); assert.ok(doors > 5, 'and after a minute they may again: ' + doors);
  const q = meet({ gap: 200 }); q.s.noises = []; Object.assign(q.v, { mode: 'flee', fear: 'hammer', act: 'hammers', t: 0, beat: 0, lasts: 2, did: 63, slab: [q.v.x, q.v.y + 40] }); go(q, 1.5, {}); assert.ok(has(q, 'hammer').length > 2, 'one hears it'); assert.ok(!q.s.noises.some((n) => n.by === 900), 'the watch is not called by it');
});
test('whoever only heard of it, or found a body with no wolf about, does not go on to weep for himself: only who has seen the wolf', () => {
  const wept = (more) => { let n = 0; for (let id = 900; id < 930; id++) { const q = meet({ gap: 200 }); q.p.form = 'man'; Object.assign(q.v, { id, mode: 'flee', fear: 'cower', act: 'cower', t: 2.9, did: 0, lasts: 0, from: [X, Y] }, more); let w = 0; go(q, 2, {}, () => { if (q.v.fear === 'sob') w = 1; }); n += w; } return n; };
  assert.ok(wept({ gen: 0, corpse: false }) > 8, 'who has seen it'); assert.equal(wept({ gen: 1, corpse: false }), 0, 'who has only heard'); assert.equal(wept({ gen: 0, corpse: true }), 0, 'who has found a body');
});
test('nobody drags a child, and none of this happens to one', () => {
  const q = go(meet({ more: { look: 'child', gen: 0 } }), 3, (i) => ({ use: true, x: i > 25 ? 1 : 0, y: 0 })); assert.ok(!(q.p.drag && q.p.drag.id === q.v.id) || !WW.wary.sound(q.v)); assert.equal(q.v.hp, HP); assert.equal(WW.wary.feel(q.s, q.v, 1 / 60, 50, true, {}), false);
});

test('what fear does: everybody has a way of his own, and one thing leads to the next', () => {
  const ways = {}, acts = new Set(), next = {}, ev = {}, heard = new Set(), broken = []; let kids = 0, steps = 0;
  for (let k = 0; k < 6; k++) {
    const s = sim.newGame(50 + k, { mode: 'night', form: 'wolf' }), p = s.player, m = geo.world.spots.market, was = new Map(); put(p, m.x, m.y); s.guards = []; s.bosses = []; for (const o of s.people.filter((v) => !v.wild && !v.inside && !v.his && !v.mark)) put(o, m.x + Math.cos(o.id * 2.4) * (90 + ((o.id * 7) % 300)), m.y + Math.sin(o.id * 2.4) * (90 + ((o.id * 7) % 300)));
    for (let i = 0; i < 1300; i++) {
      p.hp = 100; p.hunger = 0; const t = s.people.find((o) => o.hp > 0 && o.mode === 'flee' && hypot(o.x - p.x, o.y - p.y) < 900), a = t ? Math.atan2(t.y - p.y, t.x - p.x) : 0; sim.step(s, t && hypot(t.x - p.x, t.y - p.y) > 60 ? { x: Math.cos(a) * 0.7, y: Math.sin(a) * 0.7 } : {}); steps++; for (const f of s.fx) ev[f.k] = (ev[f.k] || 0) + 1; for (const v of s.said) heard.add(v.text);
      for (const o of s.people) { const f = o.mode === 'flee' ? o.fear : '', w = was.get(o.id); if (f) { acts.add(f); ways[trait(o)] = 1; if (o.look === 'child' && ['back', 'plead', 'sob', 'hammer', 'towed'].includes(f)) kids++; } if (f && w && f !== w[0]) (next[w[0]] || (next[w[0]] = new Set())).add(f); if (f && w && ['back', 'plead', 'sob', 'hammer'].includes(f) && w[0] === f && hypot(o.x - w[1], o.y - w[2]) > 3 && !o.kx && !o.ky && !o.held) broken.push(f); if (o.tow && f === 'towed' && !s.people.some((v) => v.id === o.tow)) broken.push('towed by nobody'); was.set(o.id, [f, o.x, o.y]); }
    }
    JSON.parse(JSON.stringify(s.people));
  }
  console.log('# ' + [...acts].join(' ') + '; ' + Object.entries(next).map(([k, v]) => k + ' > ' + [...v].join('/')).join('; ')); assert.equal(kids, 0); assert.deepEqual(broken, []); assert.equal(Object.keys(ways).length, TRAITS.length); for (const f of ['run', 'back', 'plead', 'sob', 'hammer', 'freeze', 'cower', 'towed']) assert.ok(acts.has(f), 'nobody ever: ' + f);
  for (const k of ['plea', 'sob', 'hammer', 'scream']) assert.ok(ev[k] > 0, 'never heard: ' + k); assert.ok((ev.plea + ev.sob) / steps < 0.2, 'not everybody at once'); const all = Object.values(VICTIM).flatMap((v) => (Array.isArray(v) ? v : Object.values(v).flat())); assert.ok(all.filter((v) => heard.has(v)).length >= 15, 'too few of the lines are ever said');
});
test('one who falls crawls backwards from the wolf, his face to him, and gets up when he is far', () => {
  let n = 0; for (let k = 0; k < 40 && n < 3; k++) { const q = meet({ gap: 150, seed: 60 + k, more: { id: 900 + k, mode: 'flee', act: 'run', fear: 'run', t: 0 } }); if (trait(q.v) !== 'falls') continue; let x = q.p.x, y = q.p.y, back = 0, ahead = 0, d0 = 0, all = 0; go(q, 12, {}, () => { q.v.seek = 9; q.v.door = null; if (!all && hypot(q.v.x - x, q.v.y - y) > 200) { const e = Math.atan2(y - q.v.y, x - q.v.x); x = q.v.x + Math.cos(e) * 200; y = q.v.y + Math.sin(e) * 200; } /* he is never far behind, until they have fallen */ put(q.p, x, y); if (q.v.fear === 'back') all = 1; if (q.v.fear === 'back' && q.v.mode === 'flee') { if (!d0) d0 = hypot(q.v.x - x, q.v.y - y); back++; const e = Math.atan2(y - q.v.y, x - q.v.x); if (Math.cos(q.v.heading - e) > 0.7) ahead++; } }); if (!back) continue; n++; assert.ok(back > 60, back + ' steps'); assert.ok(ahead > back * 0.6, 'he looks at the wolf'); assert.notEqual(q.v.fear, 'back'); } assert.ok(n >= 2, n + ' of them fell');
});
test('what they say: short, plain, enough of it, and never twice the same', () => {
  const all = Object.values(VICTIM).flatMap((v) => (Array.isArray(v) ? v : Object.values(v).flat())); assert.ok(all.length >= 60, all.length + ' lines'); assert.equal(new Set(all).size, all.length); for (const l of all) { assert.ok(l.length <= 44, l); assert.ok(!/[\u2013\u2014"']/.test(l), 'the wrong sign in: ' + l); assert.ok(/[.!?]$/.test(l), l); }
  const q = taken(), said = new Set(); go(q, 9, (i) => Object.assign(circle(i), { attack: i % 200 === 100 }), () => { q.p.stamina = 100; for (const v of q.s.said) if (v.id === q.v.id) said.add(v.text); }); assert.ok(said.size >= 2, 'whoever is dragged speaks: ' + [...said].join(' ')); console.log('# ' + [...said].join(' '));
});
