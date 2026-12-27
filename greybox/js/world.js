/* The map, collision, line of sight and path finding. No game rules here. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const W = 3000, H = 1500;
  const blocks = [];
  // low blocks stop bodies but not eyes
  const add = (x0, y0, x1, y1, kind, label, low) =>
    blocks.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, kind: kind || 'house', label: label || '', low: !!low });

  // City wall. Three ways through: a breach (size 1 only), the gate, a postern (sizes 1 and 2).
  add(1000, 0, 1040, 155, 'wall');
  add(1000, 191, 1040, 690, 'wall');
  add(1000, 870, 1040, 1080, 'wall');
  add(1000, 1136, 1040, 1500, 'wall');
  // Edges of town
  add(1040, 0, 3000, 145, 'wall');
  add(1040, 1416, 3000, 1500, 'wall');
  add(2960, 145, 3000, 1416, 'wall');
  // North side of the street
  add(1040, 480, 1290, 690, 'house', 'Smithy');
  add(1326, 480, 1600, 690, 'house', 'Bakehouse');
  add(1656, 480, 1880, 690);
  add(2280, 480, 2530, 690);
  add(2566, 480, 2798, 690);
  add(2854, 480, 2960, 690);
  // Behind them
  add(1040, 201, 1480, 424);
  add(1516, 201, 1880, 424);
  add(1936, 201, 2224, 400, 'house', 'Tavern');
  add(2280, 201, 2700, 424);
  add(2736, 201, 2960, 424);
  // South side of the street
  add(1040, 870, 1240, 1080, 'house', "Widow's house");
  add(1276, 870, 1560, 1080);
  add(1616, 870, 1900, 1080);
  add(1936, 870, 2200, 1080);
  add(2256, 870, 2520, 1080);
  // Behind them
  add(1040, 1136, 1500, 1360);
  add(1536, 1136, 2000, 1360);
  add(2056, 1136, 2520, 1360);
  add(2576, 1240, 2960, 1416);
  add(2610, 960, 2860, 1140, 'church', 'Church');
  // Farm
  add(120, 1080, 330, 1230, 'farm', 'Home');
  add(620, 450, 910, 458, 'fence', '', true);
  add(620, 450, 628, 650, 'fence', '', true);
  add(902, 450, 910, 650, 'fence', '', true);
  add(620, 642, 715, 650, 'fence', '', true);
  add(815, 642, 910, 650, 'fence', '', true);
  // Trees and ricks: somewhere to be out of sight
  add(455, 930, 515, 990, 'tree', 'Oak');
  add(250, 330, 310, 390, 'tree');
  add(345, 265, 405, 325, 'tree');
  add(385, 375, 445, 435, 'tree');
  add(290, 445, 350, 505, 'tree');
  add(660, 1180, 760, 1240, 'tree');
  add(820, 1010, 880, 1070, 'tree');

  const stalls = [
    { id: 'stall1', x: 1935, y: 470, w: 74, h: 34 },
    { id: 'stall2', x: 2150, y: 470, w: 74, h: 34 },
    { id: 'stall3', x: 1935, y: 590, w: 74, h: 34 },
    { id: 'stall4', x: 2150, y: 590, w: 74, h: 34 },
    { id: 'stall5', x: 1440, y: 692, w: 80, h: 32 },
    { id: 'stall6', x: 2330, y: 836, w: 80, h: 32 },
  ].map((s) => Object.assign(s, { kind: 'stall', low: true, label: '' }));

  const spots = {
    penStart: [765, 745], home: [225, 1068],
    smithy: [1165, 702], bakehouse: [1440, 736], widow: [1140, 858],
    tavern: [2080, 412], church: [2735, 948],
    market: [2080, 560], marketW: [1910, 640], marketE: [2250, 640],
  };
  const pen = { x0: 646, y0: 476, x1: 884, y1: 624 };

  const map = { W, H, blocks, stalls, spots, pen, streetY: [690, 870], CELL: 12 };

  function placeName(x, y) {
    if (x < 1000) {
      if (x > 580 && x < 950 && y > 410 && y < 690) return 'by the pen';
      if (x < 420 && y > 980) return 'by the farmhouse';
      if (x > 930 && y > 640 && y < 920) return 'outside the city gate';
      if (x < 500 && y < 560) return 'among the trees';
      if (y > 680 && y < 880) return 'on the farm road';
      return 'in the fields';
    }
    if (x < 1110 && y > 680 && y < 880) return 'at the city gate';
    if (x > 1880 && x < 2280 && y > 390 && y < 690) return 'in the market';
    if (x > 2520 && y >= 870 && y < 1240) return 'in the churchyard';
    if (y >= 680 && y <= 880) return 'on the main street';
    return 'in the back lanes';
  }

  // ---- Collision ---------------------------------------------------------
  const solidCache = {};
  const brokenKey = (broken) => stalls.map((s) => (broken && broken[s.id] ? 1 : 0)).join('');
  function solids(broken) {
    const k = brokenKey(broken);
    return solidCache[k] || (solidCache[k] = blocks.concat(stalls.filter((s) => !(broken && broken[s.id]))));
  }
  const gap = (b, x, y) => {
    const dx = x - Math.max(b.x, Math.min(x, b.x + b.w));
    const dy = y - Math.max(b.y, Math.min(y, b.y + b.h));
    return Math.hypot(dx, dy);
  };
  const isClear = (list, x, y, r) =>
    x >= r && y >= r && x <= W - r && y <= H - r && list.every((b) => gap(b, x, y) >= r - 0.01);

  /* Push a circle out of everything. Returns the blocks touched and whether it fits. */
  function resolve(list, x, y, r) {
    const hits = [];
    let nx = 0, ny = 0;
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (const b of list) {
        const cx = Math.max(b.x, Math.min(x, b.x + b.w)), cy = Math.max(b.y, Math.min(y, b.y + b.h));
        let dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        if (d >= r - 1e-6) continue;
        let push;
        if (d > 1e-9) { dx /= d; dy /= d; push = r - d; }
        else { // centre is inside: leave by the nearest side
          const l = x - b.x, rr = b.x + b.w - x, t = y - b.y, bo = b.y + b.h - y, m = Math.min(l, rr, t, bo);
          dx = m === l ? -1 : m === rr ? 1 : 0; dy = dx ? 0 : m === t ? -1 : 1; push = m + r;
        }
        x += dx * push; y += dy * push; nx = dx; ny = dy; moved = true;
        if (!hits.includes(b)) hits.push(b);
      }
      x = Math.max(r, Math.min(W - r, x)); y = Math.max(r, Math.min(H - r, y));
      if (!moved) break;
    }
    return { x, y, hits, nx, ny, fits: isClear(list, x, y, r - 0.05) };
  }

  // Distance along a ray to the first tall block, or max.
  function rayLength(x, y, dx, dy, max) {
    let best = max;
    for (const b of blocks) {
      if (b.low) continue;
      let t0 = 0, t1 = best;
      if (Math.abs(dx) < 1e-9) { if (x <= b.x || x >= b.x + b.w) continue; }
      else {
        const a = (b.x - x) / dx, c = (b.x + b.w - x) / dx;
        t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      }
      if (Math.abs(dy) < 1e-9) { if (y <= b.y || y >= b.y + b.h) continue; }
      else {
        const a = (b.y - y) / dy, c = (b.y + b.h - y) / dy;
        t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      }
      if (t0 < t1 && t0 < best) best = t0;
    }
    return best;
  }
  function sees(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    return d < 1 || rayLength(x0, y0, dx / d, dy / d, d) >= d - 0.5;
  }

  // ---- Path finding: A* on a grid, then straightened ----------------------
  const C = map.CELL, GW = W / C, GH = H / C;
  const grids = {};
  function grid(r, broken) {
    const k = r + '|' + brokenKey(broken);
    if (grids[k]) return grids[k];
    const list = solids(broken), g = new Uint8Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++)
      g[j * GW + i] = isClear(list, (i + 0.5) * C, (j + 0.5) * C, r) ? 1 : 0;
    return (grids[k] = g);
  }
  function nearestFree(g, x, y) {
    const ci = Math.max(0, Math.min(GW - 1, Math.floor(x / C))), cj = Math.max(0, Math.min(GH - 1, Math.floor(y / C)));
    if (g[cj * GW + ci]) return cj * GW + ci;
    let best = -1, bd = 1e9;
    for (let j = Math.max(0, cj - 5); j <= Math.min(GH - 1, cj + 5); j++)
      for (let i = Math.max(0, ci - 5); i <= Math.min(GW - 1, ci + 5); i++) {
        const d = Math.hypot((i + 0.5) * C - x, (j + 0.5) * C - y);
        if (g[j * GW + i] && d < bd) { bd = d; best = j * GW + i; }
      }
    return best;
  }
  const gScore = new Float32Array(GW * GH), from = new Int32Array(GW * GH);
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  function findPath(x0, y0, x1, y1, r, broken) {
    const g = grid(r, broken), s = nearestFree(g, x0, y0), e = nearestFree(g, x1, y1);
    if (s < 0 || e < 0) return null;
    gScore.fill(Infinity); gScore[s] = 0; from[s] = -1;
    const ei = e % GW, ej = (e / GW) | 0;
    const h = (n) => { const a = Math.abs((n % GW) - ei), b = Math.abs(((n / GW) | 0) - ej); return a + b - 0.5858 * Math.min(a, b); };
    const heap = [[h(s), s]];
    const push = (it) => { let i = heap.push(it) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[i] = heap[p]; i = p; } heap[i] = it; };
    const pop = () => {
      const top = heap[0], it = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= it[0]) break; heap[i] = heap[c]; i = c; }
        heap[i] = it;
      }
      return top;
    };
    let found = false;
    while (heap.length) {
      const [f, n] = pop();
      if (n === e) { found = true; break; }
      if (f > gScore[n] + h(n) + 1e-3) continue;
      const i = n % GW, j = (n / GW) | 0;
      for (const [dx, dy, c] of DIRS) {
        const a = i + dx, b = j + dy;
        if (a < 0 || b < 0 || a >= GW || b >= GH) continue;
        const m = b * GW + a;
        if (!g[m] || (dx && dy && (!g[j * GW + a] || !g[b * GW + i]))) continue;
        const v = gScore[n] + c;
        if (v < gScore[m] - 1e-4) { gScore[m] = v; from[m] = n; push([v + h(m), m]); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let n = e; n >= 0; n = from[n]) cells.push([((n % GW) + 0.5) * C, (((n / GW) | 0) + 0.5) * C]);
    cells.reverse();
    const open = (a, b) => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 5);
      for (let k = 1; k < n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n;
        if (!g[((y / C) | 0) * GW + ((x / C) | 0)]) return false;
      }
      return true;
    };
    const out = [];
    let i = 0;
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 60);
      while (j > i + 1 && !open(cells[i], cells[j])) j--;
      out.push(cells[j]); i = j;
    }
    return out;
  }

  WW.map = map;
  WW.geo = { solids, resolve, isClear, rayLength, sees, findPath, placeName, gap };
})(typeof globalThis !== 'undefined' ? globalThis : window);
