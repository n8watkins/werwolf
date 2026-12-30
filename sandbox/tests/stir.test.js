// What his paws hold in a pull up, and what they throw up: the rules and the drawn body together, without a card. node --test tests/stir.test.js
const test = require('node:test'), assert = require('node:assert'), { WW, G, RIG, play } = require('./bodies_film.js'); if (!WW.makeStir) require('../js/stir.js'); const { geo } = WW, { hypot, abs, max, tan, PI, cos, sin } = Math;

const roof = (deg, off) => ({ kind: 'house', roof: 'gable', hw: 240, hd: 110, rise: 110 * tan(deg * PI / 180), a: 0, x: 2340, y: 2000 + off, top: 130 - (off ? 50 * tan(deg * PI / 180) : 0), climb: true }), eaves = (deg) => ({ kind: 'house', roof: 'gable', hw: 240, hd: 110, rise: 110 * tan(deg * PI / 180), a: PI / 2, x: 2210, y: 2000, top: 130, climb: true });
const EDGES = { flat: [{ x: 2400, y: 2000, hw: 300, hd: 300, top: 150, climb: true }], 'eaves of 35 degrees': [eaves(35)], 'gable of 25 degrees': [roof(25, 60)], 'gable of 42 degrees': [roof(42, 60)], 'a ridge': [{ ...roof(35, 0), top: 150 - 77 }], 'a step': [{ x: 2400, y: 1850, hw: 300, hd: 150, top: 150, climb: true }, { x: 2400, y: 2150, hw: 300, hd: 150, top: 162, climb: true }], 'a limb': [{ kind: 'bough', x: 2111, y: 2000, hw: 50, hd: 10, a: PI / 2, base: 145, top: 150, climb: true, low: true, thin: true }] };
test('in a pull up every paw that is still lies on what he climbs, on a flat edge, a slanted one, a ridge, a step and a limb', () => {
  WW.CONFIG.climb.ledges = 1; const said = []; for (const k in EDGES) {
    let was = null, worst = 0, n = 0, over = false, apart = 0; const still = [0, 0]; play({ secs: 3, sub: 4, parts: EDGES[k].map((p) => ({ ...p })), start: (s) => Object.assign(s.player, { x: 2045, px: 2045, z: 62, pz: 62, ground: false, vx: 150, vz: 330, speed: 150, launch: 200, airFrom: 62, low: 0, heading: 0 }), inp: () => ({ x: 1, y: 0 }) }, (t, p) => {
      if (p.state !== 'pull' || !p.grab || p.grab.over) return; over = true; const at = [2, 3].map((i) => [RIG.J[i][9], RIG.J[i][10], RIG.J[i][11]]);
      if (was) at.forEach(([x, h, y], i) => { still[i] = hypot(x - was[i][0], h - was[i][1], y - was[i][2]) < 0.12 ? still[i] + 1 : 0; if (still[i] < 7 || p.grab.phase !== 'legs' && p.grab.phase !== 'swing' && p.grab.phase !== 'kick') return; const tops = geo.world.parts.filter((o) => { const [u, v] = geo.local(o, x, y); return abs(u) < o.hw + 0.3 && abs(v) < o.hd + 0.3; }).map((o) => geo.topOf(o, x, y)); if (!tops.length) return; n++; worst = max(worst, abs(h - max(...tops))); }); if (still[0] > 6 && still[1] > 6) apart = max(apart, abs(at[0][1] - at[1][1])); was = at; });
    assert.ok(over && n > 10, k + ': he goes over it, ' + n); assert.ok(worst < 2, `${k}: ${(worst / 40).toFixed(3)} m off`); if (/gable|step/.test(k)) assert.ok(apart > 5, `${k}: one paw higher than the other, ${apart.toFixed(1)}`); said.push(`${k} ${(worst / 40).toFixed(3)}`); }
  console.log('# metres off at most: ' + said.join(', '));
});

test('a brute and a runner hold the same edge with the same hands: on their arms, and never in the roof', () => {
  const { F } = require('./bodies_film.js'), K = require('./bodies_pic.js').flesh(F).K, J = K.J, off = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); WW.CONFIG.climb.ledges = 1;
  for (const [name, build] of [['the first wolf', [0, 0, 0]], ['a brute', [4, 0, 0]], ['a runner', [0, 4, 0]], ['everything', [4, 4, 4]]]) for (const k of ['gable of 42 degrees', 'eaves of 35 degrees']) {
    let gap = 0, low = 9, n = 0; play({ secs: 3, parts: EDGES[k].map((p) => ({ ...p })), start: (s) => Object.assign(s.player, { build, x: 2045, px: 2045, z: 62, pz: 62, ground: false, vx: 150, vz: 330, speed: 150, launch: 200, airFrom: 62, low: 0, heading: 0 }), inp: () => ({ x: 1, y: 0 }) }, (t, p) => {
      if (p.state !== 'pull' || !p.grab || p.grab.over) return; for (const s of ['L', 'R']) { gap = max(gap, off(K.carry('fore' + s, J['wrist' + s]), K.carry('hand' + s, J['wrist' + s]))); if (p.grab.phase !== 'legs') continue; const [x, h, y] = K.carry('hand' + s, J['knuckle' + s]), on = geo.world.parts.filter((o) => { const [u, v] = geo.local(o, x, y); return abs(u) < o.hw && abs(v) < o.hd; }).map((o) => geo.topOf(o, x, y)); if (on.length) { n++; low = Math.min(low, h - max(...on)); } } });
    assert.ok(n > 5, `${name}, ${k}: ${n}`); assert.ok(gap < 0.1, `${name}, ${k}: his hand comes off his arm, ${gap.toFixed(2)}`); assert.ok(low > 0, `${name}, ${k}: his hand is in the roof, ${low.toFixed(2)}`); }
});

/* Everything stir.js draws goes in here. */
const seen = () => { const l = { box: 0, sprite: 0, cap: 0, high: 0 }, on = { eye: [0, 100, 0], fwd: [1, 0, 0], low: false, quality: 'high', box: () => { l.box++; }, sprite: () => { l.sprite++; }, puff: () => { l.sprite++; }, tri: () => {}, cap: () => { l.cap++; } }; return [l, on]; }, LIGHT = { sun: [0.4, 0.7, 0.6], sky: [0.2, 0.2, 0.3], sunC: [0.4, 0.4, 0.5], lamps: [] };
function run(wet, inp, secs, kind) {
  const [l, on] = seen(), S = WW.makeStir(on), was = WW.groundOf; if (kind) WW.groundOf = () => kind; let most = 0, still = 0, slid = 0; try { play({ secs, inp }, (t, p, s) => { if (s.night) s.night.weather = Object.assign(s.night.weather || {}, { wet }); else s.night = { weather: { wet } }; for (const f of s.fx) S.hear(f); S.draw(s, { x: p.x, y: p.y, z: p.z }, 1 / 60, RIG, LIGHT); most = max(most, S.many); if (t < 0.3) still = S.many; if (p.brake > 0.5) slid = max(slid, S.many); }); } finally { WW.groundOf = was; } return { ...l, most, still, slid, left: S.many };
}
const stop = (t) => (t > 0.4 && t < 1.7 ? { x: 1, y: 0, run: true } : {});
test('stopping hard throws up what lies there, standing throws up nothing, it is never too much and it goes away again', () => {
  for (const [kind, wet, what] of [['stone', 1, 'cap'], ['stone', 0, 'sprite'], ['grass', 0, 'box'], ['dirt', 1, 'box'], ['leaves', 0, 'box'], ['thatch', 0, 'box'], ['slate', 0, 'box'], ['water', 0, 'cap']]) { const r = run(wet, stop, 14, kind); assert.equal(r.still, 0, kind); assert.ok(r[what] > 50, `${kind}: ${r[what]} of ${what}`); assert.ok(r.slid > 15 && r.most <= 460, `${kind}: ${r.slid} in the slide, ${r.most} at most`); assert.equal(r.left, 0, kind + ': all gone'); }
  const dry = run(0, stop, 4, 'stone'), rain = run(1, stop, 4, 'stone'); assert.equal(dry.cap, 0, 'no water on a dry street'); assert.equal(rain.box, 0, 'and no dust and chips on a wet one');
});
test('it knows what lies under a paw in the real world', () => {
  const w = WW.buildWorld(7); geo.use(w); const at = (p) => WW.groundOf(p.x, p.y, geo.topOf(p, p.x, p.y)), house = (tile) => w.parts.find((p) => p.kind === 'house' && p.roof === 'gable' && !!w.houses[p.h].tile === tile && geo.floorAt(p.x + 9, p.y + 9, 2000) === geo.topOf(p, p.x + 9, p.y + 9));
  assert.equal(at(house(true)), 'slate'); assert.equal(at(house(false)), 'thatch'); assert.equal(at(w.parts.find((p) => p.live)), 'wood'); assert.equal(WW.groundOf(8480, 6012, 0), 'stone'); assert.equal(WW.groundOf(5240, 4920, w.ground(5240, 4920)), 'grass'); assert.equal(WW.groundOf(4640, 2220, w.ground(4640, 2220)), 'leaves');
});
test('a limb gives under him, more at its end, swings back when he is gone and comes to rest', () => {
  const w = WW.buildWorld(7); geo.use(w); const S = WW.makeStir(seen()[1]), t = w.trees.find((q) => q.limbs), b = t.limbs[0], h = w.parts.find((p) => p.live && hypot(p.x - t.x, p.y - t.y) < b.len && abs(p.a - b.a) < 1e-6), end = [t.x + cos(b.a) * (b.len - 8), t.y + sin(b.a) * (b.len - 8)], s = { player: { ground: true, perch: h.id + 1, x: end[0], y: end[1] } }, me = () => ({ x: end[0], y: end[1], z: b.top });
  let m; for (let i = 0; i < 240; i++) S.give(s, (m = me()), 1 / 60); const down = b.top - m.z, half = WW.giveOf(h, h.x, h.y); assert.ok(down > 3 && down < 8, 'down ' + down); assert.ok(half > 0.5 && half < down / 2); S.dropped(s.player, 600); let deep = 0; for (let i = 0; i < 60; i++) { S.give(s, (m = me()), 1 / 60); deep = max(deep, b.top - m.z); } assert.ok(deep > down + 2 && deep < 15, 'deep ' + deep);
  s.player.ground = false; let up = 0; for (let i = 0; i < 600; i++) { S.give(s, me(), 1 / 60); up = max(up, -WW.giveOf(h, ...end)); } assert.ok(up > 0.5, 'it swings up'); assert.equal(WW.giveOf(h, ...end), 0);
});
