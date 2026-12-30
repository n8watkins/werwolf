/* The hunt on the page, without a browser: the key, the pad and the finger that begin it, when it is taught, and what reaches the picture (js/hunt_look.js with a stand-in for the card). */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'city', 'sim', 'night', 'hunt', 'body', 'fight', 'wary', 'moves', 'names', 'talks', 'crowd', 'guards', 'boss', 'animals', 'tempt', 'wood']) require('../js/' + f + '.js');
const WW = globalThis.WW, { sim, hunt: H } = WW; WW.buildWorld(7);
const put = (o, x, y, a) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = 0; if (a !== undefined) o.heading = a; return o; };
/* The hunt's own part of the page has to be there before main.js makes the view, as in index.html. */
const page = (o) => { const make = require('./page.js'); if (!WW.huntLook) { make(); require('../js/hunt_look.js'); } const look = WW.huntLook; WW.huntLook = null; let P; try { P = make(o); } finally { WW.huntLook = look; } P.frames(20); P.press('Enter'); P.release('Enter'); P.frames(10); assert.ok(WW.game.started); return P; };
const scene = (o) => { const s = (WW.game.state = sim.newGame(5, Object.assign({ form: 'wolf' }, o))), p = s.player, q = s.people.find((v) => v.mode !== 'in' && !v.wild); s.people = [q]; s.guards = []; s.carts = []; s.animals = []; s.bosses = []; s.traps = []; put(p, 8601, 6005, 0); Object.assign(put(q, 8601, 6605), { mode: 'walk', plan: 'hold', stay: 1e9 }); return s; };

test('G, LB and the button on the glass each switch it on and off again', () => {
  const P = page({ touch: true, box: { 'werwolf-learnt': '{"walk":1,"scent":1}' } }); let s = scene(); const on = () => !!(s.sense && s.sense.on), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const ways = { G: (up) => (up ? P.release('KeyG') : P.press('KeyG')), LB: (up) => { P.pads[0] = pad; pad.buttons[4] = { pressed: !up, value: up ? 0 : 1 }; }, finger: (up) => P.button('hunt', up) };
  for (const k in ways) { s = scene(); if (k === 'LB') { P.pads[0] = pad; P.padOn(); P.frames(3); } const tap = () => { ways[k](); P.frames(4); ways[k](true); P.frames(4); }; assert.ok(!on()); tap(); assert.ok(on(), k + ' begins it'); P.frames(40); assert.ok(on() && s.sense.k === 1, k + ' held or let go changes nothing more'); tap(); assert.ok(!on(), k + ' ends it'); }
});

/* Plays on until the line about the hunt stands on the card, or for so many seconds. Returns when, or null. */
const told = (P, s, secs, each) => { for (let i = 0; i < secs * 60; i++) { if (each) each(s, i); P.frames(1); const c = P.view.teach.card(s); if (c && c.id === 'scent') return i / 60; } return null; };
test('it is taught as soon as he can walk, also while the gold mark waits for him, and once', () => {
  const P = page({ box: { 'werwolf-learnt': '{"walk":1}' } }), s = scene(), at = told(P, s, 5); assert.ok(at !== null && at < 2.5, 'told after ' + at); const c = P.view.teach.card(s); assert.deepEqual(c.parts[0], { do: 'hunt' }); assert.match(c.parts[1], /hearts, and the scent they leave/);
  P.press('KeyG'); P.frames(3); P.release('KeyG'); assert.ok(s.sense.on); assert.equal(P.view.teach.card(s).good, true, 'it says that he has it'); P.frames(150); const d = P.view.teach.card(s); assert.ok(!d || d.id !== 'scent'); assert.equal(JSON.parse(P.box['werwolf-learnt']).scent, 1); assert.equal(told(P, scene(), 8), null, 'and not again');
});
test('before he can walk it is not said, nor with nobody to hear, nor to the man', () => {
  let P = page({ box: {} }); assert.equal(told(P, scene(), 4, (s) => put(s.player, 8601, 6005)), null, 'one thing at a time'); P = page({ box: { 'werwolf-learnt': '{"walk":1}' } }); let s = scene(); s.people = []; const own = H.hearts; H.hearts = () => []; try { assert.equal(told(P, s, 4), null, 'nobody there'); } finally { H.hearts = own; } assert.equal(told(P, scene({ form: 'man' }), 4), null, 'the man');
});
test('whoever is hunted from the first minute on is told as well, in between, long enough to read it', () => {
  const P = page({ box: { 'werwolf-learnt': '{"walk":1,"dodge":1,"run":1,"lose":1}' } }), s = scene(), busy = (q) => { q.player.hp = 100; }, own = WW.mod.guards.step; WW.mod.guards.step = (q, inp) => { own(q, inp); q.player.hunted = 1; }; try { const at = told(P, s, 60, busy); assert.ok(at > 20 && at < 45, 'told after ' + at); let n = 0; while (n < 1200 && (P.view.teach.card(s) || {}).id === 'scent') { busy(s); P.frames(1); n++; } assert.ok(n > 240 && n < 540, n / 60 + ' s on the screen'); assert.equal(told(P, s, 30, busy), null, 'then it lets him be for a while'); } finally { WW.mod.guards.step = own; }
});
test('a blow on its way comes before it', () => {
  { const P = page({ box: { 'werwolf-learnt': '{"walk":1}', 'werwolf-set': '{"signs":true}' } }), s = scene(); assert.equal(told(P, s, 4, () => { P.view.threat = true; }), null); }
  const P = page({ box: { 'werwolf-learnt': '{"walk":1}' } }), s = scene(), g = sim.newGame(5, { form: 'wolf' }).guards.find((q) => q.kind === 'bill'), near = () => { s.player.hp = 100; Object.assign(put(g, s.player.x + 100, s.player.y), { mode: 'attack', wind: 0.4, aware: 100 }); }; s.guards = [g]; near(); assert.equal(told(P, s, 4, near), null, 'nor without signs, while a man of the watch draws back'); assert.ok(['', 'hello'].includes((P.view.teach.card(s) || { id: '' }).id), 'and no other lesson'); });

/* js/hunt_look.js around a view that draws nothing, with a card that swallows everything. n: how often its programs were made. */
function look(s) {
  page({}); const C = { n: 0, drawn: 0, lost: false }, gl = new Proxy({}, { get: (t, k) => (k === 'isContextLost' ? () => C.lost : k in t ? t[k] : typeof k === 'string' && k === k.toUpperCase() ? 1 : () => ({})), set: (t, k, v) => { t[k] = v; return true; } }); gl.drawArraysInstanced = () => C.drawn++;
  const p = s.player, G = { gl, made: 1, quality: 'high', eye: [p.x - 100, 60, p.y], fwd: [1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], tan: 0.5, h: 720, begin: () => { C.n++; return { u: {} }; }, finish: (q) => q, draw() { C.world = (C.world || 0) + 1; }, sprite() {}, cap() {}, box() {} }, F = { person() {}, guard() {}, boss() {}, animal() {}, body: null };
  const L = { exposure: 1, dull: [0], glow: [1, 1, 1], fog: [1, 1, 1], halo: [1, 1, 1], disc: [1, 1, 1], stars: [1], fogD: [1, 1], mist: [1], sunC: [1, 1, 1], zen: [1, 1, 1], cloud: [1, 1, 1], near: [0], lamps: [{ r: 100 }] }, light = () => JSON.parse(JSON.stringify(L)); const V = { G, F, cam: { near: 0 }, draw() { C.L = light(); G.draw(C.L, []); } }; WW.huntLook(V);
  return { C, G, V, draw: () => { C.drawn = 0; V.draw(s, 1, 1 / 60, 1 / 60, true); return C; }, hearts: () => V.hunt.gather(s, 1, 0, 1) };
}
const hunts = (o) => { page({}); const s = scene(o), p = s.player; s.people = []; s.strays = []; s.sense = null; H.init && H.init(s); H.step(s, { hunt: true }); s.sense.k = 1; p.hunger = 60; return s; };
const person = (s, x, y, o) => { const q = Object.assign({ id: s.next++, group: 'person', kind: 'porter', look: 5, x, y, z: 0, px: x, py: y, pz: 0, r: 10, tall: 66, heading: 0, hp: 18, mode: 'walk', act: 'walk', t: 0, speed: 0, job: 'walker', knows: 0, door: null }, o); s.people.push(q); return q; };

test('no heart shines through the Black Knight: whoever stands behind him is not drawn, and is when the knight steps aside', () => {
  const s = hunts(), p = s.player, B = sim.newGame(5, { form: 'wolf' }).bosses.find((o) => o.kind === 'knight'); person(s, p.x + 260, p.y); put(B, p.x + 160, p.y); B.mode = 'idle'; B.hp = B.hp || 100; s.bosses = [B]; const own = H.hearts, only = () => H.hearts(s).filter((e) => e.o); assert.equal(only().length, 1);
  H.step(s, {}); const v = look(s); v.draw(); const behind = v.hearts(); put(B, p.x + 160, p.y + 120); H.step(s, {}); v.draw(); assert.equal(v.hearts() - behind, 1); assert.equal(own, H.hearts);
});
test('after the card was lost its programs are made again, once, and nothing is made while it is gone', () => {
  const s = hunts(), v = look(s); person(s, s.player.x + 200, s.player.y); v.draw(); const n = v.C.n; assert.equal(n, 4); v.draw(); assert.equal(v.C.n, n); v.C.lost = true; v.G.made = 2; v.draw(); assert.equal(v.C.n, n); v.C.lost = false; v.draw(); assert.equal(v.C.n, 2 * n); v.draw(); assert.equal(v.C.n, 2 * n);
});
test('when the night is over it goes out within a second, and the morning is seen as it is', () => {
  const s = hunts(), v = look(s); person(s, s.player.x + 200, s.player.y); H.step(s, {}); v.draw(); assert.ok(v.C.drawn > 0 && v.C.L.exposure < 0.9, 'dark while he hunts'); s.people = []; s.night.t = s.night.length - 0.01; for (let i = 0; i < 60 && !s.over; i++) sim.step(s, {}); assert.equal(s.over && s.over.why, 'dawn'); assert.ok(s.sense.k > 0.9);
  let last = s.sense.k; for (let i = 0; i < 60; i++) { sim.step(s, {}); assert.ok(s.sense.k <= last && last - s.sense.k < 0.05, 'softly'); last = s.sense.k; } assert.equal(s.sense.k, 0); v.draw(); assert.equal(v.C.drawn, 0); assert.deepEqual([v.C.L.exposure, v.C.L.dull[0], v.C.L.fogD[0], v.C.L.lamps[0].r], [1, 0, 1, 100]);
});
test('in fog, in a storm and on a small screen he still sees where he is', () => {
  const s = hunts(), light = (kind, quality) => { s.night.weather = Object.assign({}, s.night.weather, { kind, k: 1 }); const v = look(s); v.G.quality = quality || 'high'; return v.draw().L; }, clear = light('clear'); assert.ok(clear.exposure < 0.85 && clear.fogD[0] > 2, 'a clear night goes dark and close'); for (const [k, q] of [['fog'], ['storm'], ['clear', 'low']]) assert.ok(light(k, q).exposure > 0.92, k + ' ' + (q || '')); assert.ok(light('fog').fogD[0] < 1.45, 'the fog is thick enough'); for (const k of ['clear', 'fog', 'storm']) assert.ok(light(k).dull[0] > 0.9 && light(k).lamps[0].r < 70, 'the cost stays: no colour, small lamps');
});
test('from before, a beast has its heart low in the breast and none in its head; from the side and from behind where it was', () => {
  const c = { x: 0, h: 40, y: 0, u: [1, 0, 0], r: 10 }, at = (a) => WW.heartBeast(c, [Math.cos(a) * 200, 40, Math.sin(a) * 200]), f = at(0), side = at(Math.PI / 2), back = at(Math.PI); assert.ok(f.front && f.c.h < 34 && f.c.h > 30, 'under the head, still in the breast: ' + f.c.h); assert.equal(f.c.x, 0); assert.equal(c.h, 40, 'the place that was measured stays as it is'); assert.ok(f.pull > 40 && f.pull < 55, 'out to the breast, not to the head: ' + f.pull); assert.ok(!side.front && Math.abs(side.c.h - 40) < 0.01 && side.pull < 25); assert.ok(!back.front && back.c.h === 40 && back.pull > 35);
  const s = hunts(), p = s.player, v = look(s), a = Object.assign({}, sim.newGame(5, { form: 'wolf' }).animals.find((o) => o.kind === 'deer')); put(a, p.x + 200, p.y, Math.PI); a.mode = 'idle'; s.animals = [a]; const its = () => { H.step(s, {}); v.draw(); const n = v.hearts(), l = v.V.hunt.numbers; for (let i = 0; i < n; i++) if (Math.abs(l[i * 12] - a.x) < 3 && Math.abs(l[i * 12 + 2] - a.y) < 3) return l[i * 12 + 11]; return null; }; assert.ok(its() > 2, 'the card is told that it faces him'); a.heading = 0; assert.equal(its(), 1);
});
