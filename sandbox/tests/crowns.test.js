// Trees to hide in: he gets up into every crown, leaps from a roof into one and on to the next roof, and cannot be seen in there from the street. node --test tests/crowns.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'draw', 'wood', 'draw_wood', 'sim', 'night', 'body', 'fight', 'wary', 'moves']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo, sim } = WW, { hypot, min, max, abs, cos, sin, atan2, PI } = Math;
const w = WW.buildWorld(7), T = w.trees.filter((t) => t.boughs), H = w.hides.filter((h) => h.kind === 'crown'), top = (t) => t.z + t.h;
/* A wolf on his first night, alone. */
geo.use(w); const FIRST = sim.newGame(1, { form: 'wolf' }); Object.assign(FIRST, { people: [], guards: [], animals: [], carts: [], bosses: [], strays: [] }); const plain = JSON.stringify(FIRST);
const wolf = (x, y, z) => { const s = JSON.parse(plain), p = s.player; p.hunger = 0; p.might = 0; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.stamina = 100; return s; };
/* Holds Space toward (x, y) until the mark lies where he wants to come down, lets go and waits until he stands. Null if it never does. */
function leap(s, x, y, fits) {
  const p = s.player, a = atan2(y - p.y, x - p.x), dir = { x: cos(a), y: sin(a) }; let up = false; for (let i = 0; i < 20; i++) sim.step(s, {});
  for (let i = 0; i < 60; i++) { sim.step(s, { ...dir, jump: true }); const e = p.arc && p.arc.end; if (e && fits(e)) { up = true; break; } } if (!up) return null;
  sim.step(s, dir); for (let i = 0; i < 150; i++) { sim.step(s, p.state === 'free' ? {} : dir); if (p.ground && p.state === 'free' && i > 5) break; } for (let i = 0; i < 20; i++) sim.step(s, {}); return p;
}
test('about 150 trees have two or three boughs and a crown, all near where a night leads past, and the others stay as they were', () => {
  assert.ok(T.length >= 135 && T.length <= 160, T.length + ' trees'); assert.equal(H.length, T.length); for (const h of H) { const t = w.trees[h.tree]; assert.ok(t.boughs.length >= 2 && t.boughs.length <= 3); assert.ok(hypot(h.x - t.x, h.y - t.y) < 1 && h.r >= 55 && h.z < top(t) && h.z + h.h > top(t) + 46, 'he fits in lying down'); assert.ok(t.crown > h.r + 35); }
  for (const b of w.parts.filter((p) => p.kind === 'bough')) assert.ok(b.base > w.ground(b.x, b.y) + 92, 'nobody knocks his head on it'); console.log(`# ${T.length} crowns, ${T.filter((t) => t.x > 6100).length} of them in the town`);
});
test('he climbs up into every one of them and stands on every bough', () => {
  const bad = []; let first = 0, n = 0; T.forEach((t, i) => { let up = false; for (let q = 0, k = 0; q < 4 && !up; q++) { const a = i * 2.4 + q * PI / 2, x = t.x + cos(a) * 60, y = t.y + sin(a) * 60, z = w.ground(x, y); if (!geo.clear(x, y, 18, z, 80)) continue; const s = wolf(x, y, z), p = s.player; for (let j = 0; j < 600 && !up; j++) { const d = atan2(t.y - p.y, t.x - p.x); sim.step(s, { x: cos(d), y: sin(d), run: true }); up = p.ground && p.state === 'free' && p.z > top(t) - 12; } if (!k++) { n++; if (up) first++; } } if (!up) bad.push(`${t.x | 0},${t.y | 0} h ${t.h | 0}`);
    for (const b of t.boughs) { const d = b.len - 14, s = wolf(t.x + cos(b.a) * d, t.y + sin(b.a) * d, b.top), p = s.player; for (let k = 0; k < 30; k++) sim.step(s, {}); if (!p.ground || abs(p.z - b.top) > 8) bad.push(`${t.x | 0},${t.y | 0} bough: ${p.z | 0} not ${b.top | 0}`); } }); console.log(`# up at the first try: ${first} of ${n}`); assert.deepEqual(bad.slice(0, 12), [], bad.length + ' in all'); assert.ok(first > n * 0.95);
});
test('from a roof into a crown and on to another roof, in at least twelve places', () => {
  const said = []; for (const t of T) { const z = top(t), at = new Map(); for (const p of geo.near(t.x, t.y, 420).slice()) if (p.kind === 'house' && p.top > 90) { const [u, v] = geo.local(p, t.x, t.y), q = geo.at(p, max(-p.hw + 24, min(p.hw - 24, u)), max(-p.hd + 24, min(p.hd - 24, v))), g = geo.floorAt(q[0], q[1], 900), d = hypot(q[0] - t.x, q[1] - t.y), o = at.get(p.h); if (g > 90 && (!o || o.d > d)) at.set(p.h, { h: p.h, x: q[0], y: q[1], z: g, d }); }
    const l = [...at.values()].sort((a, b) => a.d - b.d).slice(0, 5); let done = null; for (const from of l) { if (done) break; const s = wolf(from.x, from.y, from.z), p = leap(s, t.x, t.y, (e) => hypot(e[0] - t.x, e[1] - t.y) < 60 && e[2] > z - 12 && e[2] < z + 14); if (!p || abs(p.z - z) > 14 || hypot(p.x - t.x, p.y - t.y) > t.crown) continue;
      for (const to of l) { if (to.h === from.h) continue; const r = wolf(p.x, p.y, p.z), q = leap(r, to.x, to.y, (e) => e[2] > 90 && hypot(e[0] - to.x, e[1] - to.y) < 90) ; if (q && q.ground && q.z > 90 && hypot(q.x - t.x, q.y - t.y) > 60 && geo.near(q.x, q.y, 20).some((o) => o.kind === 'house' && o.h === to.h)) { done = [from, to]; break; } } }
    if (done) said.push(`${t.x | 0},${t.y | 0}`); }
  console.log(`# ${said.length} places: ${said.join(' ')}`); assert.ok(said.length >= 12, said.length + ' places');
});
test('from the street nobody sees him in there, and he looks out through gaps', () => {
  let most = 0, least = 1, wide = 0, n = 0; const L = [[0.3, 0.4, 0.2], [0.4, 0.5, 0.2], [0.2, 0.3, 0.1]]; for (const t of T.filter((_, i) => i % 9 === 0)) {
    const m = WW.mesh(4000); m.frame(t.x, t.y, 0, t.x); WW.crowned(m, t, L, L[0]); const { data, n: k } = m.done(), f = new Float32Array(data), b = new Int8Array(f.buffer); wide = max(wide, k / 3);
    /* Is there anything between two places? Bark and the dark heart are drawn from the outside only (material 8). */
    const hit = (a, e) => { const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; for (let i = 0; i < k; i += 3) { const o = i * 6; if (b[i * 24 + 15] === 8 && d[0] * b[i * 24 + 12] + d[1] * b[i * 24 + 13] + d[2] * b[i * 24 + 14] >= 0) continue; const x = [f[o + 6] - f[o], f[o + 7] - f[o + 1], f[o + 8] - f[o + 2]], y = [f[o + 12] - f[o], f[o + 13] - f[o + 1], f[o + 14] - f[o + 2]], p = [d[1] * y[2] - d[2] * y[1], d[2] * y[0] - d[0] * y[2], d[0] * y[1] - d[1] * y[0]], q = x[0] * p[0] + x[1] * p[1] + x[2] * p[2]; if (abs(q) < 1e-6) continue; const r = [a[0] - f[o], a[1] - f[o + 1], a[2] - f[o + 2]], u = (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) / q; if (u < 0 || u > 1) continue; const g = [r[1] * x[2] - r[2] * x[1], r[2] * x[0] - r[0] * x[2], r[0] * x[1] - r[1] * x[0]], v = (d[0] * g[0] + d[1] * g[1] + d[2] * g[2]) / q; if (v < 0 || u + v > 1) continue; const z = (y[0] * g[0] + y[1] * g[1] + y[2] * g[2]) / q; if (z > 0.001 && z < 0.999) return true; } return false; };
    let seen = 0, all = 0; for (const o of t.boughs) for (const off of [16, 40]) for (const [along, up] of [[-38, 14], [0, 10], [0, 40], [40, 30]]) for (let j = 0; j < 8; j++) for (const far of [90, 260, 700]) { const a = j * 0.785 + far, eye = [t.x + cos(a) * far, w.ground(t.x, t.y) + 62, t.y + sin(a) * far], he = [t.x + cos(o.a) * (off + along), o.top + up, t.y + sin(o.a) * (off + along)]; if (hypot(he[0] - t.x, he[2] - t.y) > w.hides.find((h) => h.kind === 'crown' && w.trees[h.tree] === t).r + 30) continue; all++; if (!hit(eye, he)) seen++; }
    let open = 0, looks = 0; for (let j = 0; j < 40; j++) for (const e of [-0.6, -0.35, -0.1, 0.15]) { looks++; const a = j * 0.157, q = [t.x + cos(a) * 12, top(t) + 44, t.y + sin(a) * 12]; if (!hit(q, [q[0] + cos(a) * cos(e) * 300, q[1] + sin(e) * 300, q[2] + sin(a) * cos(e) * 300])) open++; }
    most = max(most, seen / all); least = min(least, open / looks); n++; }
  console.log(`# ${n} crowns: at most ${(most * 100).toFixed(1)}% of him is seen from the street, at least ${(least * 100).toFixed(0)}% of what lies round him is open to him, ${wide | 0} triangles at most`); assert.ok(most < 0.03, 'seen ' + most); assert.ok(least > 0.25, 'open ' + least);
});
test('lying still in a crown he is hidden, on the ground below it and while he moves he is not', () => {
  const bad = []; for (const t of T.filter((_, i) => i % 5 === 0)) {
    const b = t.boughs[0], d = min(b.len - 14, 40), s = wolf(t.x + cos(b.a) * d, t.y + sin(b.a) * d, b.top), p = s.player; for (let k = 0; k < 40; k++) sim.step(s, {}); if (!p.hidden) bad.push(`${t.x | 0},${t.y | 0} up`); p.speed = 200; const h = H.find((q) => w.trees[q.tree] === t); assert.ok(p.z >= h.z && p.z < h.z + h.h);
    const r = wolf(t.x + 45, t.y, w.ground(t.x + 45, t.y)), q = r.player; for (let k = 0; k < 40; k++) sim.step(r, {}); if (q.hidden && !w.hides.some((o) => o.kind !== 'crown' && hypot(o.x - q.x, o.y - q.y) < o.r)) bad.push(`${t.x | 0},${t.y | 0} below`); }
  assert.deepEqual(bad, []);
});
