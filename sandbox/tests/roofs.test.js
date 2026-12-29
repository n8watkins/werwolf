// The edges of the roofs and the chimneys as they are drawn: a row of slates that ends in a line, a gutter under it, ridge tiles, worn chimneys, and nothing further from the solid roof than a claw is long. No card is needed. node --test tests/roofs.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'draw', 'draw_wood']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo } = WW, { hypot, abs, min, max } = Math;
/* What WW.mesh draws between two corners, as triangles of [u, up, v]. */
const faces = (m, make) => { const n = m.count; make(); const d = m.done(), f = new Float32Array(d.data), b = new Uint8Array(d.data), g = new Int8Array(d.data), l = []; for (let i = n; i < d.n; i += 3) { const o = i * 24; l.push({ p: [0, 1, 2].map((k) => [f[(i + k) * 6], f[(i + k) * 6 + 1], f[(i + k) * 6 + 2]]), n: [g[o + 12], g[o + 13], g[o + 14]].map((v) => v / 127), mat: b[o + 15] }); } return l; };
const w = WW.buildWorld(7), M = WW.buildMeshes(w).filter((m) => !m.when); geo.use(w);

test('the slates of an eave lie on the roof and end in an uneven line over a gutter that is open above and goes no further out than it may', () => {
  const hw = 90, hd = 60, eave = 200, rise = 60, o = 4, c = (i) => Math.sin(i * 12.9), l = faces(WW.mesh(), () => 0); assert.equal(l.length, 0); const m = WW.mesh().frame(0, 0, 0, 0), q = faces(m, () => m.eaves(hw, hd, eave, rise, o, [0.5, 0.3, 0.2], [0.3, 0.2, 0.1], [0, 1, 0, 0], c)), roof = (v) => eave + (rise / hd) * (hd - abs(v));
  assert.ok(q.length > 0 && q.every((t) => t.p.every((p) => p[2] > 0)), 'the other eave is hidden and drawn all the same'); assert.ok(q.every((t) => t.p.every((p) => p[2] <= hd + o + 1e-3 && abs(p[0]) <= hw + o + 1e-3)), 'too far out');
  const slate = q.filter((t) => t.mat === 4), ends = new Set(slate.flatMap((t) => t.p.filter((p) => p[2] > hd).map((p) => p[2].toFixed(2)))); assert.ok(ends.size >= 2, 'a line as if drawn with a rule'); for (const t of slate) { assert.ok(t.n[1] > 0.3); for (const p of t.p) assert.ok(p[1] > roof(p[2]) && p[1] < roof(p[2]) + 4, 'off the roof by ' + (p[1] - roof(p[2]))); }
  const wood = q.filter((t) => t.mat === 10); assert.ok(wood.some((t) => t.n[1] > 0 && t.n[2] < 0) && wood.some((t) => t.n[1] < 0 && t.n[2] > 0), 'no inside or no outside of a gutter'); const out = max(...slate.flatMap((t) => t.p.map((p) => p[2]))), rim = max(...wood.flatMap((t) => t.p.map((p) => p[2]))); assert.ok(rim > out + 1, 'the water would run past the gutter');
});
/* All corners drawn close to a chimney, in its own frame. */
const cells = new Map(); for (const m of M) { const f = new Float32Array(m.data); for (let i = 0; i < f.length; i += 6) { const k = ((f[i] / 100) | 0) * 1000 + ((f[i + 2] / 100) | 0); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f[i], f[i + 1], f[i + 2]); } }
const near = (p, far) => { const l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = cells.get((((p.x / 100) | 0) + a) * 1000 + ((p.y / 100) | 0) + b) || []; for (let i = 0; i < c.length; i += 3) { const [u, v] = geo.local(p, c[i], c[i + 2]); if (abs(u) < far && abs(v) < far) l.push([u, c[i + 1], v]); } } return l; };
test('chimneys are worn, no two alike, and stand where one bumps into them', () => {
  const all = w.parts.filter((p) => p.kind === 'chimney'), looks = new Set(); let beside = 0; for (const p of all) {
    const top = near(p, 24).filter((c) => c[1] > p.top - 12 && c[1] < p.top + 0.1), crown = top.filter((c) => c[1] > p.top - 4.2 && hypot(c[0], c[2]) > 14); assert.ok(crown.length >= 4, 'a chimney without a crown'); if (crown.some((c) => abs(c[0]) > p.hw + 4 || abs(c[2]) > p.hd + 4)) { beside++; continue; } /* the corner of a taller neighbour, or its own, too far out */ assert.ok(max(...crown.map((c) => c[1])) > p.top - 0.2 && min(...crown.map((c) => c[1])) < p.top - 3.5, 'no corner is gone');
    looks.add(crown.map((c) => c.map((v) => v.toFixed(1)).join()).sort().join(' ').replaceAll(String(p.top.toFixed(1)), '') + p.top.toFixed(0)); }
  console.log(`# ${all.length} chimneys, ${looks.size} looks, ${beside} beside a neighbour`); assert.ok(all.length > 100 && beside < all.length * 0.03 && looks.size > all.length * 0.5);
});
test('a tiled ridge is a row of tiles, not one bar', () => {
  let n = 0, rough = 0; for (const h of w.houses) { if (!h.tile || h.roof !== 'gable' || h.village || h.room || h.upper || h.hw < 45) continue; const r = h.eave + h.rise, high = new Set(); for (let u = -h.hw; u <= h.hw; u += 30) { const [x, y] = geo.at(h, u, 0); for (const c of near({ x, y, c: h.c, s: h.s }, 16)) if (abs(c[2]) < 5 && c[1] > r + 1 && c[1] < r + 8) high.add(c[1].toFixed(1)); } n++; if (high.size > 2) rough++; }
  console.log(`# ${rough} of ${n} ridges`); assert.ok(n > 200 && rough > n * 0.95);
});
