// The kerb: flat stones along the foot of the fronts, up to where the paving begins. It is drawn only, so it stays low and leaves the ways through free. node --test tests/kerb.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'draw', 'draw_wood']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo } = WW, { hypot, abs, min, max } = Math;
const w = WW.buildWorld(7), M = WW.buildMeshes(w).filter((m) => !m.when), N = w.streets.nodes; geo.use(w);
/* Level stones between two and four units high: [x, y, height] of their corners, by place. */
const cells = new Map(); for (const m of M) { const f = new Float32Array(m.data), b = new Uint8Array(m.data), g = new Int8Array(m.data); for (let i = 0; i < m.n; i += 3) { const o = i * 24; if (b[o + 15] !== 4 || g[o + 13] < 125) continue; const p = [0, 1, 2].map((k) => [f[(i + k) * 6], f[(i + k) * 6 + 2], f[(i + k) * 6 + 1]]); if (!p.every((c) => c[2] > 2.2 && c[2] < 3.9)) continue; const k = ((p[0][0] / 300) | 0) + ',' + ((p[0][1] / 300) | 0); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); } }
const inside = (p, x, y) => { const s = [0, 1, 2].map((i) => { const a = p[i], b = p[(i + 1) % 3]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); }); return s.every((v) => v >= -1e-3) || s.every((v) => v <= 1e-3); }, stone = (x, y) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of cells.get((((x / 300) | 0) + i) + ',' + (((y / 300) | 0) + j)) || []) if (inside(p, x, y)) return true; return false; };
const paved = (x, y) => { let r = 1e9; for (const e of w.streets.edges) { if (e.village) continue; const a = N[e.a], b = N[e.b], dx = b.x - a.x, dy = b.y - a.y, k = max(0, min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))); r = min(r, hypot(x - a.x - dx * k, y - a.y - dy * k) - e.w / 2); } return r; };
const plain = w.houses.filter((h) => !h.room && !h.upper && !h.village && h.front >= 0), foot = (h, t, o) => [h.x + h.out[0] * (h.deep / 2 + o) - h.out[1] * t, h.y + h.out[1] * (h.deep / 2 + o) + h.out[0] * t];

test('between the wall of a house and the paving before it lie kerb stones, without a gap to either', () => {
  let n = 0, all = 0; for (const h of plain) { if (h.gap) continue; for (const t of [-0.4, 0.4]) { const r = paved(...foot(h, t * h.wide, 0)); if (r > 28) continue; all++; const l = [1, 4, max(5, min(r - 1, 27))]; if (l.every((o) => stone(...foot(h, t * h.wide, o)))) n++; } } console.log(`# ${n} of ${all} places at the foot of a front`); assert.ok(all > 1200 && n > all * 0.97);
});
/* Where along its front a house stands on the ground, as [from, to]; undefined: everywhere. What is left of the ground floor over an alley is in h.legs, in the frame of the house. */
const legs = (h) => h.legs && h.legs.map(([x0, y0, x1, y1]) => (h.front === 2 ? [y0, y1, x1] : [-x1, -x0, y1])).filter((l) => l[2] > h.deep / 2 - h.lev[0].cut - 1);
test('no kerb runs across a way that leads through under a house, and the piece beside it has its own', () => {
  let n = 0, own = 0, all = 0; for (const h of plain) {
    if (!h.gap) continue; const l = legs(h); n++; if (!l) { assert.ok(!stone(...foot(h, 0, 4)), 'house ' + w.houses.indexOf(h)); continue; }
    for (let t = 6 - h.wide / 2; t < h.wide / 2 - 5; t += 8) if (l.every((q) => t < q[0] - 5 || t > q[1] + 5)) assert.ok(!stone(...foot(h, t, 4)), `house ${w.houses.indexOf(h)} at ${t}`);
    for (const q of l) if (q[1] - q[0] > 30 && paved(...foot(h, (q[0] + q[1]) / 2, 0)) < 28) { all++; if (stone(...foot(h, (q[0] + q[1]) / 2, 4))) own++; }
  } console.log(`# ${n} houses over a way, ${own} of ${all} pieces beside one with a kerb`); assert.ok(n > 100 && all > 60 && own > all * 0.95);
});
