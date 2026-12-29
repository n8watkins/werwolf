// What is shut toward the street: the boards of a barred house. No card is needed, the boxes are written down. node --test tests/shutters.test.js
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'draw']) require('../js/' + f + '.js'); const WW = globalThis.WW, { geo } = WW, { hypot, abs, min, max } = Math;
const w = WW.buildWorld(7), M = WW.buildMeshes(w); geo.use(w);
/* Every box WW.boards draws for these houses, its middle and half its measures (G.box is given the whole ones). away: a place in the frame of the house, [along the front, out]. */
const DARK = [[0x2b, 0x2a, 0x2c], [0x15, 0x11, 0x0d]], end = (h) => h.front === 2, away = (h, x, y) => { const [u, v] = geo.local(h, x, y); return end(h) ? [v, u] : [u, v]; };
const boards = (shut, see) => { const l = [], G = { box: (x, z, y, X, Y, Z) => l.push({ x, y, z, k: hypot(...X) / 2, up: Y[1] / 2, thick: hypot(...Z) / 2 }) }; WW.boards(G, { time: 100, town: { shut } }, see || (() => 500)); return l; };
/* The windows and shops in the front of a house as they lie in the picture: glass that is lit (material 5) or dark (the colour PANE, in a cottage GAP, which its door has too). */
const cells = new Map(); for (const m of M) { const f = new Float32Array(m.data), b = new Uint8Array(m.data); for (let i = 0; i + 5 < m.n; i += 3) { const o = i * 24; if ([0, 1, 2].some((k) => f[i * 6 + k] !== f[(i + 3) * 6 + k] || f[(i + 2) * 6 + k] !== f[(i + 4) * 6 + k])) continue; /* the two halves of one pane */ const lit = b[o + 15] === 5, dark = b[o + 15] === 0 && DARK.some((c) => c.every((v, k) => abs(b[o + 16 + k] - v) < 2)); if (!lit && !dark) continue; const at = (k) => (f[i * 6 + k] + f[(i + 2) * 6 + k]) / 2, k = ((at(0) / 400) | 0) + ',' + ((at(2) / 400) | 0); if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ x: at(0), y: at(2), z: at(1), n: [(b[o + 12] << 24) >> 24, (b[o + 14] << 24) >> 24], lit }); } }
const glass = (h) => { const l = [], i = (h.x / 400) | 0, j = (h.y / 400) | 0, F = end(h) ? h.hw : h.hd, L = end(h) ? h.hd : h.hw, out = end(h) ? [h.c, h.s] : [-h.s, h.c]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cells.get(i + a + ',' + (j + b)) || []) { const [t, d] = away(h, q.x, q.y); if (abs(t) < L && d > F - 46 && d < F + 14 && q.z < h.eave && (q.n[0] * out[0] + q.n[1] * out[1]) / 127 > 0.9 && !(h.village && abs(t - h.doorT) < 3)) l.push({ ...q, t, d }); } return l; };
const plain = w.houses.filter((h) => !h.room && !h.upper && h.front >= 0);

test('a barred house has a board and a bar before every window of its front, close to the wall, and one bar across its door', () => {
  let n = 0, most = 0, lean = 0; const open = []; for (const h of plain) {
    const l = boards({ [w.houses.indexOf(h)]: 1e9 }).map((q) => ({ ...q, at: away(h, q.x, q.y) })), g = glass(h); most = max(most, l.length); n += g.length; if (h.lean) lean++;
    for (const q of g) { const over = l.filter((b) => abs(b.at[0] - q.t) < b.k + 1 && abs(b.z - q.z) < b.up + 1 && b.at[1] - b.thick > q.d && b.at[1] - q.d < 16); if (over.length < 2 && w.houses.indexOf(h) !== w.spots.perkin.house) /* his own shutter is shut already, and light comes through it */ open.push([w.houses.indexOf(h), q.t | 0, q.z | 0, over.length].join(' ')); }
    const u = h.doorT, D = l.filter((b) => abs(b.at[0] - u) < 2 && abs(b.k - 21) < 0.1 && b.z < 45); if (!h.gap || h.leg > 40) assert.equal(D.length, 1, 'no bar at the door of house ' + w.houses.indexOf(h));
    for (const b of l) if (!D.includes(b)) assert.ok(g.some((q) => abs(b.at[0] - q.t) < b.k + 3 && abs(b.z - q.z) < 8 && b.at[1] - q.d < 16), 'a board before a bare wall at house ' + w.houses.indexOf(h));
  }
  console.log(`# ${n} windows in ${plain.length} fronts, ${lean} of them leaning, at most ${most} boxes for one house`); assert.ok(n > 2500 && lean > 50); assert.deepEqual(open.slice(0, 5), [], open.length + ' windows still open'); assert.ok(most <= 60);
});
test('the boards are there as long as the house is barred and not a moment longer, and only where somebody can see them', () => {
  const i = w.houses.indexOf(plain[40]); assert.ok(boards({ [i]: 101 }).length); assert.equal(boards({ [i]: 100 }).length, 0); assert.equal(boards({}).length, 0); assert.equal(boards({ [i]: 101 }, () => 0).length, 0); WW.boards({}, { time: 1 }, () => 1); // the lane has no town
  const asked = []; boards({ [i]: 101 }, (o, r) => { asked.push(o, r); return 0; }); assert.equal(asked[0], w.houses[i]);
});
test('the window the wolf climbs in by is never boarded up', () => { const l = w.houses.filter((h) => h.upper || h.room); assert.ok(l.length > 8); for (const h of l) { const b = boards({ [w.houses.indexOf(h)]: 1e9 }); assert.equal(b.length, h.upper ? 1 : 0); for (const q of b) assert.ok(q.z < 45 && h.inside.floor > 80, 'only the street door'); } });
test('every door that a fright or the lead can bar belongs to the house of that number, and one sees it there', () => {
  for (const f of ['sim', 'night', 'body', 'fight', 'wary', 'moves', 'names', 'talks', 'crowd']) require('../js/' + f + '.js'); let n = 0; for (const d of WW.mod.crowd.plan().doors) { const h = w.houses[d.h]; assert.ok(hypot(h.door[0] - d.dx, h.door[1] - d.dy) < 1); assert.ok(boards({ [d.h]: 1e9 }).some((b) => hypot(b.x - h.door[0], b.y - h.door[1]) < 60), 'nothing to see at house ' + d.h); n++; } assert.ok(n > 1000);
});
