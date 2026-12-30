// Limbs to stand on, from tree to tree, and the slide where he comes down on a roof, all played through the rules. node --test tests/limbs.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'draw', 'wood', 'draw_wood', 'sim', 'night', 'body', 'fight', 'wary', 'moves']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo, sim } = WW, { hypot, abs, cos, sin, atan2, min, max, PI } = Math;
WW.CONFIG.climb.ledges = 1; const w = WW.buildWorld(7); geo.use(w); const T = w.trees.filter((t) => t.limbs), top = (t) => t.stand || t.z + t.h;
/* A wolf on his first night, alone. */
const FIRST = sim.newGame(1, { form: 'wolf' }); Object.assign(FIRST, { people: [], guards: [], animals: [], carts: [], bosses: [], strays: [] }); const plain = JSON.stringify(FIRST);
const wolf = (x, y, z) => { const s = JSON.parse(plain), p = s.player; p.hunger = 0; p.might = 0; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.stamina = 100; return s; }, rest = (s, n, inp) => { for (let i = 0; i < n; i++) sim.step(s, inp || {}); return s.player; };
/* Holds Space toward (x, y) until the mark lies where he wants to come down, lets go and waits until he stands. */
function leap(s, x, y, fits) {
  const p = s.player, a = atan2(y - p.y, x - p.x), dir = { x: cos(a), y: sin(a) }; let ok = false; rest(s, 20); for (let i = 0; i < 60 && !ok; i++) { sim.step(s, { ...dir, jump: true }); const e = p.arc && p.arc.end; ok = !!(e && fits(e)); } if (!ok) return false;
  sim.step(s, dir); for (let i = 0; i < 150; i++) { sim.step(s, p.state === 'free' ? {} : dir); if (p.ground && p.state === 'free' && i > 5) break; } rest(s, 20); return true;
}

test('the trees of the wood have limbs: long enough, off the ground, with room for him, and the town keeps its own trees', () => {
  assert.ok(T.length > 900, T.length + ' trees'); let n = 0; for (const t of T) for (const b of t.limbs) { n++; const x = t.x + cos(b.a) * (b.len - 10), y = t.y + sin(b.a) * (b.len - 10); assert.ok(b.len >= 38 && b.len < t.crown, 'length ' + b.len); assert.ok(b.top - w.ground(x, y) > 70, 'height'); geo.floorAt(x, y, b.top + 5, 0.3); assert.ok(geo.on && geo.topOf(geo.on, x, y) >= b.top - 0.01, 'something to stand on'); }
  assert.equal(w.parts.filter((p) => p.live).length, n); for (const t of w.trees) assert.ok(!(t.limbs && t.boughs)); console.log(`# ${T.length} trees, ${n} limbs`);
});

test('left alone on a limb he lies down along its middle, walking he stays on it, and still among the leaves nobody sees him', () => {
  let hid = 0, leafy = 0, n = 0; for (const t of T.filter((_, i) => i % 40 === 0)) { const b = t.limbs[0], d = b.len * 0.6, s = wolf(t.x + cos(b.a) * d - sin(b.a) * 6, t.y + sin(b.a) * d + cos(b.a) * 6, b.top), p = rest(s, 60), h = w.parts[p.perch - 1]; n++;
    assert.ok(p.ground && h && h.kind === 'bough', 'on it'); assert.ok(abs(geo.local(h, p.x, p.y)[1]) < 1, 'in its middle'); assert.ok(abs(sin(p.heading - b.a)) < 0.1, 'along it'); if (h.leaf) { leafy++; if (p.hidden) hid++; } else assert.ok(!p.hidden, 'a bare tree hides nobody');
    for (let i = 0; i < 30; i++) { sim.step(s, { x: -cos(b.a + 0.2) * 0.4, y: -sin(b.a + 0.2) * 0.4 }); if (p.z < b.top - 20) break; } assert.ok(p.z > b.top - 20, 'he walks along it and does not fall off'); }
  assert.ok(leafy > n / 2 && hid === leafy, `${hid} of ${leafy} hidden`);
});

test('he comes over the edge of a trunk at a run, lets go of the stick and does not run off the other side', () => {
  let off = 0, n = 0; for (const t of T.filter((_, i) => i % 40 === 0)) { const a = t.limbs[0].a + 1.3, s = wolf(t.x + cos(a) * 4, t.y + sin(a) * 4, top(t)), p = s.player; Object.assign(p, { speed: 230, vx: cos(t.limbs[0].a) * 230, vy: sin(t.limbs[0].a) * 230, heading: t.limbs[0].a }); rest(s, 40); n++; if (!p.ground || p.z < top(t) - 14) off++; }
  assert.ok(n > 20); assert.equal(off, 0);
});

/* Found by a search over all trees and roofs: from the ground, the trees one after the other, the roof at the end. */
const ROUTES = [
  ['the village', [4582.9, 7642.2], [[4554.2, 7694.9], [4834.7, 7812.6], [4866.6, 8113.1], [4666, 8188]], [4640, 8500]],
  ['the village, on to the first cottage', [5388.1, 6964.5], [[5328.2, 6960.9], [5392, 7236]], [5557, 7416]],
  ['the village, from the wood to the green', [4809.6, 8094.5], [[4866.6, 8113.1], [5058, 8204]], [5328, 8104]],
  ['the village, on to the tavern', [5118, 8206.1], [[5058, 8204], [5160, 8418]], [5287, 8620]],
  ['the village, on the side of the river', [5723.2, 8366], [[5764, 8322], [5858, 8138]], [5702, 7952]],
  ['the village, by the well', [5682.9, 8541.7], [[5740, 8560], [5764, 8322]], [5601, 8426]],
  ['the village, on to the chapel', [5315.5, 9195.4], [[5298, 9138], [5438, 9318]], [5662, 9172]],
  ['the wood', [4796.1, 6618.8], [[4817.3, 6675], [4940.2, 6813.9], [5206.1, 6950.4], [5328.2, 6960.9]], [5560, 7150]],
  ['the wood, deep in it', [2211.7, 842.9], [[2258.1, 804.9], [2350.7, 697.6], [2548, 922.8], [2339.2, 1027.8]], [2520, 1140]],
];
for (const [name, from, trees, roof] of ROUTES) test(`in ${name} he runs up a tree, leaps over ${trees.length - 1} more and on to a roof, and never touches the ground`, () => {
  const l = trees.map(([x, y]) => w.trees.reduce((a, t) => (hypot(t.x - x, t.y - y) < hypot(a.x - x, a.y - y) ? t : a))), s = wolf(from[0], from[1], w.ground(from[0], from[1])), p = s.player; let i = 0;
  for (; i < 700 && !(p.ground && p.state === 'free' && p.z > top(l[0]) - 14); i++) { const d = atan2(l[0].y - p.y, l[0].x - p.x); sim.step(s, { x: cos(d), y: sin(d), run: true }); } assert.ok(i < 700, 'up the first tree');
  for (const t of l.slice(1)) { assert.ok(leap(s, t.x, t.y, (e) => hypot(e[0] - t.x, e[1] - t.y) < t.crown && e[2] > top(t) - 14), 'the mark lies in the next tree'); assert.ok(p.ground && p.z > top(t) - 14 && hypot(p.x - t.x, p.y - t.y) < t.crown, 'and there he is'); }
  const r = w.parts.filter((q) => q.roof && q.roof !== 'flat').reduce((a, q) => (hypot(q.x - roof[0], q.y - roof[1]) < hypot(a.x - roof[0], a.y - roof[1]) ? q : a)), [u, v] = geo.local(r, p.x, p.y), to = geo.at(r, max(20 - r.hw, min(r.hw - 20, u)), max(20 - r.hd, min(r.hd - 20, v)));
  assert.ok(leap(s, to[0], to[1], (e) => { geo.floorAt(e[0], e[1], e[2] + 8); return geo.on === r; }), 'the mark lies on the roof'); geo.floorAt(p.x, p.y, p.z + 6); assert.ok(p.ground && geo.on === r, 'and he stands on it');
});

/* He comes down on many real roofs and nobody touches the stick. */
function falls(wet, vz, v, N) {
  let q = 9; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647, H = w.parts.filter((p) => p.kind === 'house' && p.roof && p.roof !== 'flat'), far = [], o = { off: 0, caught: 0, stood: 0, far };
  for (let i = 0; i < N; i++) {
    const h = H[(rnd() * H.length) | 0], [x, y] = geo.at(h, (rnd() * 2 - 1) * (h.hw - 14), (rnd() * 2 - 1) * (h.hd - 14)), a = rnd() * 2 * PI, z = geo.topOf(h, x, y); if (geo.floorAt(x, y, z + 5) > z + 2 || !geo.clear(x, y, 18, z + 6, 80)) continue;
    const s = wolf(x, y, z + 6), p = s.player; Object.assign(p, { airFrom: z + 60, ground: false, vx: cos(a) * v, vy: sin(a) * v, speed: v, vz, heading: a, launch: v }); let land = null, end = null;
    for (let j = 0; j < 150 && !end; j++) { s.night.weather = Object.assign(s.night.weather || {}, { wet, k: wet, kind: 'rain' }); sim.step(s, {}); if (!land && p.ground) { geo.floorAt(p.x, p.y, p.z + 4); land = [p.x, p.y, p.z, geo.on && geo.on.roof && geo.on.roof !== 'flat']; } if (!land) continue; if (p.state === 'hang' || p.state === 'pull') end = 'caught'; else if (!p.ground && p.z < land[2] - 60) end = 'off'; else if (p.ground && p.speed < 3 && !p.slide) end = 'stood'; }
    if (!land || !land[3] || !end) continue; o[end]++; if (end === 'stood') far.push(hypot(p.x - land[0], p.y - land[1]) / 40);
  }
  far.sort((a, b) => a - b); o.mid = far[far.length >> 1]; return o;
}
test('he comes down on a slanted roof and slides a little: further when he is fast and when it is wet, and never off it', () => {
  const drop = falls(0, -260, 60, 160), dry = falls(0, -380, 300, 220), wet = falls(1, -380, 300, 220); console.log(`# metres in the middle: a drop ${drop.mid.toFixed(2)}, a leap ${dry.mid.toFixed(2)}, a leap in the rain ${wet.mid.toFixed(2)}; at the eaves he caught himself ${drop.caught + dry.caught + wet.caught} times`);
  assert.equal(drop.off + dry.off + wet.off, 0, 'nobody slides off'); assert.ok(drop.mid > 0.03 && drop.mid < 0.6 && dry.mid > drop.mid && wet.mid > dry.mid && wet.mid < 1.6); assert.ok(dry.caught > 5 && wet.caught > dry.caught * 0.8, 'at the eaves he has the edge in his paws');
});
