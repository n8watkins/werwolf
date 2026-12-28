/* The edges his paws can take, and what is drawn there. For every tall edge with room to hang under it and to stand behind it:
 * how high the drawn thing is just inside the edge, and whether anything drawn still sticks out in front of it.
 * node tests/edges.js [seed] prints a table; city.test.js asks the same. */
if (!globalThis.WW || !globalThis.WW.buildMeshes) for (const f of ['config', 'geo', 'mesh', 'city', 'draw']) require('../js/' + f + '.js');
const WW = globalThis.WW, G = WW.geo, { abs, max, min, floor } = Math, R = 17, TALL = 40, CELL = 40;
/* Every edge of the town that can be held, a place each `step` units: {p, x, y, z, nx, ny, side}. */
function edges(w, step) {
  const l = []; for (const p of w.parts) { if (p.round || p.low || p.thin || !(p.climb || p.kind === 'house') || p.kind === 'tree') continue; for (const [nu, nv, half, d] of [[1, 0, p.hd, p.hw], [-1, 0, p.hd, p.hw], [0, 1, p.hw, p.hd], [0, -1, p.hw, p.hd]]) for (let t = -half + 14; t <= half - 14; t += step) {
    const [x, y] = G.at(p, nu ? nu * d : t, nv ? nv * d : t), z = G.topAt(p, nu ? nu * d : t, nv ? nv * d : t), nx = nu * p.c - nv * p.s, ny = nu * p.s + nv * p.c, k = min(R + 6, d), ex = x - nx * k, ey = y - ny * k; if (z < 60 || z < w.ground(x, y) + 60 || !G.clear(x + nx * (R + 3), y + ny * (R + 3), R * 0.8, z - 40, 60)) continue;
    const top = G.topOf(p, ex, ey), f = G.floorAt(ex, ey, top + 4); if (f > top - 6 && G.clear(ex, ey, R * 0.7, f + 2, TALL)) l.push({ p, x, y, z, nx, ny, side: nv !== 0, t }); } }
  return l;
}
/* The highest drawn thing under (x, y, z). */
function looker(meshes, w, low) {
  const nx = Math.ceil(w.W / CELL), cells = new Map(), T = []; for (const m of meshes) { const f = new Float32Array(m.data); for (let i = 0; i + 17 < f.length; i += 18) { const a = [f[i], f[i + 1], f[i + 2], f[i + 6], f[i + 7], f[i + 8], f[i + 12], f[i + 13], f[i + 14]]; if (max(a[1], a[4], a[7]) < (low === undefined ? 40 : low)) continue; const x0 = floor(min(a[0], a[3], a[6]) / CELL), x1 = floor(max(a[0], a[3], a[6]) / CELL), y0 = floor(min(a[2], a[5], a[8]) / CELL), y1 = floor(max(a[2], a[5], a[8]) / CELL), n = T.push(a) - 1; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = y * nx + x; (cells.get(k) || cells.set(k, []).get(k)).push(n); } } }
  return (x, y, z) => { let best = -1e9; for (const n of cells.get(floor(y / CELL) * nx + floor(x / CELL)) || []) { const [ax, ah, ay, bx, bh, by, cx, ch, cy] = T[n], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (abs(d) < 1e-6) continue; const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, q = 1 - u - v; if (u < -1e-4 || v < -1e-4 || q < -1e-4) continue; const h = u * ah + v * bh + q * ch; if (h <= z && h > best) best = h; } return best; };
}
/* For each edge: `off`, how much higher (+) or lower (-) the drawn top is 3 units inside it, and `lip`, how far the drawn thing sticks out in front of it. */
function measure(w, meshes, list) { const at = looker(meshes, w); return list.map((e) => { const see = (d) => at(e.x + e.nx * d, e.y + e.ny * d, e.z + 22), top = G.topOf(e.p, e.x - e.nx * 3, e.y - e.ny * 3); let lip = 0; for (let d = 2; d <= 22; d += 1) if (see(d) > e.z - 24) lip = d; return { ...e, off: see(-3) - top, lip }; }); }
module.exports = { edges, measure, looker };
if (require.main === module) {
  const w = WW.buildWorld(+(process.argv[2] || 7)), m = WW.buildMeshes(w), l = measure(w, m, edges(w, 31)), by = {}; for (const e of l) { const k = e.p.kind + (e.p.kind === 'house' ? (e.p.roof === 'flat' ? ' flat' : (w.houses[e.p.h] || {}).tile ? ' tiles' : ' thatch') : '') + (e.side ? ', side' : ', end'); (by[k] = by[k] || []).push(e); }
  const mid = (a, q) => a.sort((x, y) => x - y)[min(a.length - 1, floor(a.length * q))].toFixed(1); console.log(l.length + ' edges'); for (const k in by) console.log(k.padEnd(24), String(by[k].length).padStart(5), ' drawn top off by', mid(by[k].map((e) => e.off), 0.05), mid(by[k].map((e) => e.off), 0.5), mid(by[k].map((e) => e.off), 0.95), ' sticks out', mid(by[k].map((e) => e.lip), 0.5), mid(by[k].map((e) => e.lip), 0.95));
}
