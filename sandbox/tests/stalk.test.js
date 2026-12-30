/* Following somebody by night has to be fair (js/wary.js stalks, js/crowd.js peers and shies): who only half sees him goes home and calls nobody. Each rule played through sim.step. */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'sim', 'night', 'hunt', 'dive', 'body', 'fight', 'wary', 'moves', 'names', 'talks', 'crowd', 'marks', 'instincts', 'guards', 'boss', 'animals', 'tempt', 'story', 'evening', 'lead', 'scent', 'aloud']) require('../js/' + f + '.js');
const WW = globalThis.WW; WW.buildWorld(7); const { sim, geo, keep } = WW, { hypot, atan2 } = Math, T = WW.mod.crowd.TUNE.peer;
const put = (o, x, y) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = geo.floorAt(x, y, 20); o.vx = o.vy = o.vz = o.speed = 0; };
const lead = () => ({ mark: 'clerk', state: 'known', t: 0, end: null, warned: 0, knows: 'all', last: null, answer: [], thing: 0 });
/* One stranger in a dark street, d away from him and looking at him, and nobody else about. */
function street(d) {
  const s = sim.newGame(7, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(Object.assign(keep.blank(), { lead: lead() })))); alone(s); const o = s.people.find((q) => q.mode === 'walk' && !q.wild && !q.his && !q.mark && !WW.kin(q) && q.name && q.look !== 'child' && q.job !== 'watch' && !q.tour);
  const A = geo.world.streets; for (const e of A.edges) { const a = A.nodes[e.a], b = A.nodes[e.b], L = hypot(b.x - a.x, b.y - a.y); if (L < d + 160 || !geo.sees(a.x, a.y, 50, b.x, b.y, 50)) continue; const u = (b.x - a.x) / L, v = (b.y - a.y) / L, x = a.x + u * 60, y = a.y + v * 60; if (geo.world.lamps.some((l) => hypot(l.x - x, l.y - y) < l.r + 60)) continue; Object.assign(o, { path: null, act: 'walk', nervy: 0, knows: 0 }); return { s, o, p: s.player, at: [x, y], to: [x + u * d, y + v * d], face: atan2(-v, -u) }; } throw new Error('no dark street');
}
const alone = (s) => { const p = s.player; s.guards = []; s.bosses = []; s.carts = []; s.animals = []; s.strays = []; p.hp = WW.maxHp(p); p.hunger = 20; };
/* So many seconds in his sight, and then what became of it: how long they stood and looked, whether they screamed, what they said. */
function seen(d, how) {
  const q = Object.assign({ secs: 4, inp: { drop: true } }, how), g = street(d), { s, o, p } = g, r = { stood: 0, fright: -1, shied: -1, screams: 0, warned: 0, g }; if (q.set) q.set(s);
  for (let i = 0; i < q.secs * 60 && !(q.until && r.shied >= 0); i++) { alone(s); s.people = [o]; if (o.mode === 'walk') { put(p, ...g.at); put(o, ...g.to); o.heading = g.face; if (q.lit) p.lit = 1; if (q.fast) p.speed = 400; } sim.step(s, q.inp); if (o.peer && o.peer[2] && o.mode === 'walk') r.stood++; if (o.mode === 'startle' && r.fright < 0) r.fright = i / 60; if (s.fx.some((f) => f.k === 'shy') && r.shied < 0) r.shied = i / 60; r.screams += s.noises.filter((n) => n.kind === 'scream').length; }
  r.warned = Object.keys(s.watch.warned || {}).length; return r;
}
/* Four of the watch at their posts in open streets, each so far from a place, and the wolf at the other end of the town. */
function posts(free, ds) {
  const g = street(300), { s, p } = g; if (free) s.free = 1; put(p, 1900, 1200); sim.step(s, {}); const all = sim.newGame(7, { mode: 'night', form: 'wolf' }).guards.filter((q) => q.kind === 'bill').slice(0, 4), [x, y] = g.to; const spots = []; for (const d of ds) for (let i = 0; i < 64; i++) { const u = x + Math.cos(i / 10.2) * d, v = y + Math.sin(i / 10.2) * d; if (geo.free(u, v) && !geo.room(u, v, 0) && geo.floorAt(u, v, 20) < 5 && spots.every((q) => hypot(q[0] - u, q[1] - v) > 60)) { spots.push([u, v]); break; } }
  assert.equal(spots.length, ds.length); s.people = []; s.guards = all.slice(0, ds.length); s.guards.forEach((o, i) => { put(o, ...spots[i]); Object.assign(o, { mode: 'post', post: [...spots[i], 0], aware: 0, called: 0, path: null }); }); s.bosses = []; s.watch.warned = {}; return Object.assign(g, { x, y });
}
const come = (s) => s.guards.filter((o) => o.mode === 'search').length;
const say = (r) => JSON.stringify(Object.assign({}, r, { g: 0 }));

test('a stranger who has only glimpsed him from far off stands and looks, and then goes home: no scream, no street warned', () => {
  for (const [name, how, least] of [['upright in the dark', { inp: {} }, T.long[1]], ['low in the light of a lamp', { lit: 1 }, T.lit]]) { const r = seen(T.sure + 40, how); assert.ok(r.stood >= least * 60 - 3, name + ', he has a moment to be gone: ' + say(r)); assert.ok(r.shied >= least - 0.05, name + ': ' + say(r)); assert.equal(r.fright, -1, name + ': ' + say(r)); assert.equal(r.screams, 0, name); assert.equal(r.warned, 0, name); assert.ok(r.g.o.mode === 'in' || r.g.o.fear === 'hurry', name + ', home: ' + r.g.o.mode); }
});
test('from close by they see what he is, in the light and in the dark, and are frightened', () => {
  for (const lit of [0, 1]) { const r = seen(T.sure - 30, { lit }); assert.ok(r.fright > 0, say(r)); assert.equal(r.shied, -1, say(r)); } const r = seen(T.near - 20, {}); assert.ok(r.fright >= 0 && r.fright < 0.5 && !r.stood, 'and at once when he is beside them: ' + say(r));
});
test('nobody only wonders at him when he strikes, or in a free hunt', () => {
  const strikes = seen(T.sure + 40, { lit: 1, inp: { attack: true, claw: true } }); assert.ok(strikes.fright >= 0 && strikes.fright < 0.5 && strikes.shied < 0, say(strikes)); const free = seen(T.sure + 40, { lit: 1, set: (s) => { s.free = 1; } }); assert.ok(free.fright >= 0 && free.fright < 0.5 && !free.stood && free.shied < 0, 'as it always was: ' + say(free));
});
test('and when he comes near to somebody who hurries home, they see the wolf after all', () => {
  const { g } = seen(T.sure + 40, { lit: 1, until: 'shied' }), { s, o, p } = g; assert.equal(o.fear, 'hurry'); let t = -1; for (let i = 0; i < 60 && t < 0; i++) { alone(s); s.people = [o]; for (const a of [0, 0.5, -0.5, 1, -1]) { const x = o.x + Math.cos(o.heading + a) * 90, y = o.y + Math.sin(o.heading + a) * 90; if (geo.free(x, y) && geo.sees(o.x, o.y, o.z + 62, x, y, 58)) { put(p, x, y); break; } } sim.step(s, {}); if (o.mode === 'startle') t = i; } assert.ok(t >= 0, o.mode + ' ' + o.fear);
});
test('for a scream one man comes while he follows somebody, two in a street that is warned; in a free hunt two and three, as before', () => {
  const N = WW.GN, scream = (free, warned) => { const { s, x, y } = posts(free, [620, 680, 740, 800]); if (warned) WW.warn(s, x, y); sim.step(s, {}); sim.noise(s, x, y, 480, 'scream', 0); s.noises[s.noises.length - 1].gen = 1; sim.step(s, {}); sim.step(s, {}); return come(s); };
  assert.deepEqual([scream(0, 0), scream(0, 1)], N.one); assert.deepEqual([scream(1, 0), scream(1, 1)], N.come);
});
test('whoever runs for the watch tells one man where he saw the wolf, and nobody where the wolf is now', () => {
  const tells = (free) => { const { s, o, x, y } = posts(free, [150, 170, 520]), g = s.guards[0], p = s.player, off = [700, 850, 1000].flatMap((r) => Array.from({ length: 24 }, (_, i) => [x + Math.cos(i / 3.82) * r, y + Math.sin(i / 3.82) * r])).find(([a, b]) => geo.free(a, b) && !geo.room(a, b, 0) && geo.floorAt(a, b, 20) < 5 && [o, ...s.guards].every((q) => !geo.sees(q === o ? x : q.x, q === o ? y : q.y, 62, a, b, 58))); assert.ok(off, 'a place out of sight'); put(p, ...off); s.people = [o]; put(o, x, y); Object.assign(o, { mode: 'flee', fear: 'fetch', act: 'run', gen: 0, t: 1, guard: g.id, from: [x + 40, y], spied: [x - 300, y], yell: 1e9, tells: 0, corpse: false, door: null, path: null }); p.hp = 1e3; for (let i = 0; i < 3; i++) sim.step(s, {}); return { n: come(s), at: g.last && [Math.round(g.last.x - x), Math.round(g.last.y - y)] }; };
  assert.deepEqual(tells(0), { n: 1, at: [-300, 0] }); assert.deepEqual(tells(1).at, [40, 0], 'in a free hunt he knows where it is, as before');
});
/* One man looks for him, d away and in his sight, and the wolf stands there in the light: when he calls out, and when he goes at him. */
function comes(d, free, near) {
  const { s, p, at, to, face } = street(d), g = sim.newGame(7, { mode: 'night', form: 'wolf' }).guards.find((q) => q.kind === 'bill'), r = { hail: -1, said: '', stood: 0, chase: -1, moved: 0 }; if (free) s.free = 1; s.people = []; put(g, ...to); g.heading = face; Object.assign(g, { mode: 'search', aware: 95, t: 0, path: null, spot: null, been: [], pause: 0, hurry: 1, last: { x: at[0], y: at[1], z: 0, vx: 0, vy: 0, t: s.time } });
  for (let i = 0; i < 60 * 5 && r.chase < 0; i++) { s.people = []; s.bosses = []; s.carts = []; s.animals = []; s.strays = []; s.guards = [g]; put(p, ...at); p.lit = 1; p.hunger = 20; if (near && r.hail >= 0) put(g, at[0] + (to[0] - at[0]) * near / d, at[1] + (to[1] - at[1]) * near / d); const x = g.x, y = g.y; sim.step(s, {}); if (s.fx.some((f) => f.k === 'hail')) { r.hail = i / 60; r.said = (s.said.find((q) => q.id === g.id) || {}).text; } if (r.hail >= 0 && g.mode === 'search') { r.stood++; r.moved += hypot(g.x - x, g.y - y); } if (g.mode === 'chase' || g.mode === 'attack') r.chase = i / 60; }
  return r;
}
test('a man who comes to look and makes him out from afar stands and calls before he goes at him, and that can be heard and read', () => {
  const N = WW.GN, r = comes(480), t = JSON.stringify(r); assert.ok(r.hail >= 0 && r.hail < 1, t); assert.ok(WW.WATCH.hail.includes(r.said), t); assert.ok(r.chase - r.hail >= N.hail[1] - 0.1 && r.chase - r.hail < N.hail[1] + 0.6, t); assert.ok(r.moved < 20, 'he stands there: ' + t);
  const near = comes(480, 0, N.hail[0] - 60); assert.ok(near.chase - near.hail < 0.6, 'once he is close he does not wait: ' + JSON.stringify(near)); const close = comes(N.hail[0] - 40); assert.ok(close.hail < 0 && close.chase >= 0 && close.chase < 1, JSON.stringify(close)); const free = comes(480, 1); assert.ok(free.hail < 0 && free.chase >= 0 && free.chase < 1, 'in a free hunt as before: ' + JSON.stringify(free));
});

/* ---- The voice knows the watch by smell (js/tempt.js iron) ---- */
const LINE = (n) => WW.script.line('head-iron-' + n), IRON = ['1', '1b', '1c', '3', '3b', '2', '2b', '2c'], clear = (w) => ['2', '2b', '2c'].some((n) => LINE(n) === w);
/* The clerk is on his way, the wolf stands `d` from him, and one man of the watch, who looks away, is as far from the clerk as at(t) says, or not there. Gives every word with its time. */
function iron(q) {
  const s = sim.newGame(5, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(Object.assign(keep.blank(), { lead: lead(), lost: q.lost || 0 })))), p = s.player; if (q.free) s.free = 1; const g0 = s.guards.find((v) => v.kind === 'bill'); alone(s); s.night.t = 91;
  let o = null; for (let i = 0; i < 60 * 40 && !(o && s.lead.state === 'out' && !geo.room(o.x, o.y, o.z) && i > 60 * 14); i++) { alone(s); put(p, 1900, 1200); sim.step(s, {}); o = s.people.find((v) => v.id === s.lead.id); } assert.ok(o, 'the clerk is out');
  const X = o.x, Y = o.y, spot = (d, from) => { for (let i = 0; i < 64; i++) { const x = X + Math.cos(from + i / 10.2) * d, y = Y + Math.sin(from + i / 10.2) * d; if (geo.free(x, y) && !geo.room(x, y, 0) && geo.floorAt(x, y, 20) < 5) return [x, y]; } throw new Error('no room at ' + d); }, me = spot(q.d || 600, 0), l = []; s.voice.quiet = 30; s.voice.did = Object.keys(WW.tempt.TALES); s.voice.tale = null; s.lead.heard = 2; let was = null;
  for (let i = 0; i < (q.secs || 20) * 60; i++) {
    const t = i / 60, a = q.at(t); alone(s); s.people = s.people.filter((v) => v.id === o.id); s.guards = a === null ? [] : [g0]; if (a !== null) { put(g0, ...spot(a, 2.6)); Object.assign(g0, { mode: q.mode || 'post', post: [g0.x, g0.y, 0], aware: q.mode ? 100 : 0, called: 0, path: null, been: [], last: q.mode ? { x: me[0], y: me[1], z: 0, vx: 0, vy: 0, t: s.time } : null, heading: atan2(g0.y - me[1], g0.x - me[0]) }); }
    put(o, X, Y); put(p, ...me); if (q.each) q.each(s, t); sim.step(s, q.inp ? q.inp(t) : { drop: true }); const w = s.voice.word; if (w && w !== was) l.push([w.text, t]); was = w;
  } return { s, l: l.filter((v) => IRON.some((n) => LINE(n) === v[0])), all: l };
}
const words = (r) => JSON.stringify(r.all);
test('near the one he follows the voice tells him of the iron once, in its three ages, and that it is gone when he has waited', () => {
  for (const [lost, warn, gone] of [[0, ['1', '3'], '2'], [2, ['1b', '3b'], '2b'], [5, ['1c'], '2c']]) { const r = iron({ lost, at: (t) => (t < 10 ? 450 : 1500) }); assert.equal(r.l.length, 2, lost + ' ' + words(r)); assert.ok(warn.some((n) => LINE(n) === r.l[0][0]) && r.l[0][1] < 1, words(r)); assert.equal(r.l[1][0], LINE(gone), words(r)); assert.ok(r.l[1][1] > 10 && r.l[1][1] < 13, words(r)); }
});
test('it does not say so when he is far from them, when the iron is far, when they are after him already, or in a free hunt', () => {
  for (const [t, q] of [['far from them', { d: 1000, at: () => 450 }], ['iron far off', { at: () => 1500 }], ['nobody', { at: () => null }], ['he looks for him', { at: () => 450, mode: 'search' }], ['free hunt', { at: () => 450, free: 1 }]]) assert.equal(iron(Object.assign({ secs: 8 }, q)).l.length, 0, t);
});
test('not again within 40 seconds, and then in other words', () => {
  const r = iron({ secs: 60, at: () => 450 }), w = r.l.filter((v) => !clear(v[0])); assert.equal(w.length, 2, words(r)); assert.ok(w[1][1] - w[0][1] >= 40, words(r)); assert.notEqual(w[0][0], w[1][0]); assert.equal(r.l.length, 2, 'and it never says that he is gone while he stands there: ' + words(r));
});
test('whoever did not wait is not told that the iron is gone', () => {
  const r = iron({ at: (t) => (t < 10 ? 450 : 1500), inp: (t) => (t > 5 && t < 6 ? { attack: true } : { drop: true }) }); assert.equal(r.l.length, 1, words(r));
});
test('it speaks over no other line, and what belongs to the trail still comes', () => {
  const r = iron({ secs: 30, at: () => 450, each: (s, t) => { if (t === 0) { s.voice.word = { text: 'x', t: 4.5 }; s.voice.quiet = 0; WW.tempt.tell(s, 'head-find-ingram-1'); } } }), at = (n) => (r.all.find((v) => v[0] === WW.script.line(n)) || [0, -1])[1], first = r.l[0]; assert.ok(first && first[1] >= 4.5, words(r)); assert.ok(at('head-find-ingram-1') > first[1] + 4.5, words(r));
});
test('the words are short and plain: you, then we, then I', () => {
  const all = IRON.map(LINE); assert.equal(new Set(all).size, 8); for (const t of all) { assert.ok(t && t.split(' ').length <= 10 && /^[A-Z].*[.?]$/.test(t) && !/[!0-9]/.test(t), t); assert.ok(!/\b(Tom|Agnes|Kester|Perkin|wolf|beast)\b/i.test(t), t); }
  for (const n of ['1', '3', '2']) assert.ok(!/\b(I|me|my|we|us|our)\b/i.test(LINE(n)), LINE(n)); for (const n of ['1b', '3b', '2b']) assert.ok(!/\b(I|me|my)\b/i.test(LINE(n)), LINE(n)); for (const n of ['1c', '2c']) assert.ok(!/\b(we|us|our)\b/i.test(LINE(n)), LINE(n));
});
