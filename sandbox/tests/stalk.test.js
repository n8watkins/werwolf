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
