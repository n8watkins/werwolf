/* Lays out the whole region from one number: the walled quarter, the river, the farm outside the gate and the wood.
 * It only decides what is where. Drawing is somebody else's job; what is solid is world.parts and nothing else. */
(function (root) {
  const WW = (root.WW = root.WW || {}), geo = WW.geo, { clamp, lerp, smooth } = WW.m, { sin, cos, abs, hypot, atan2, max, min, PI } = Math;
  const WEST = 6200, EAST = 15750, NORTH = 520, QUAY = 10860, WOOD = 5400;
  WW.LAND = { WEST, EAST, NORTH, QUAY, WOOD };

  WW.buildWorld = function (seed) {
    const w = WW.newWorld(seed), rnd = WW.dice(seed * 7 + 11), R = (a, b) => a + (b - a) * rnd(), pick = (l) => l[(rnd() * l.length) | 0];
    Object.assign(w, { houses: [], stalls: [] });
    const add = (o) => { const p = geo.part(o); w.parts.push(p); return p; };

    // ---- The lie of the land: flat in town, hills, a stream and a pond in the wood
    const streamX = (y) => 3350 + 420 * sin(y / 1300 + 0.6) + 130 * sin(y / 470), POND = { x: 1450, y: 3300, r: 430 }, CLEAR = { x: 1900, y: 7300, r: 620 };
    const flat = (x, y) => min(smooth(130, 520, abs(x - streamX(y))), smooth(POND.r, POND.r + 420, hypot(x - POND.x, y - POND.y)), 0.25 + 0.75 * smooth(CLEAR.r, CLEAR.r + 500, hypot(x - CLEAR.x, y - CLEAR.y)));
    w.ground = (x, y) => {
      if (y > QUAY) return -100 * smooth(QUAY, QUAY + 70, y);
      if (x > 5700) return 0;
      const h = smooth(5700, 4300, x) * (72 + 62 * sin(x / 640 + 1) * cos(y / 830) + 40 * sin(x / 290 + y / 430)) * smooth(QUAY, QUAY - 700, y) * flat(x, y), d = abs(x - streamX(y)), q = hypot(x - POND.x, y - POND.y);
      return h - 46 * smooth(95, 40, d) * min(...w.fords.map((f) => smooth(60, 150, abs(y - f)))) - 70 * smooth(POND.r, POND.r - 190, q);
    };
    w.fords = [2350, 6890, 9400];
    w.water = (x, y) => (y > QUAY ? -34 : x < 5700 && (abs(x - streamX(y)) < 95 || hypot(x - POND.x, y - POND.y) < POND.r) ? -16 : null);
    Object.assign(w, { streamX, POND, CLEAR });

    // ---- Streets: a bent grid. Row 3 is the high street from the west gate, column 2 runs from the north gate to the bridge
    const CX = [6900, 8550, 10450, 12250, 13900, 15280], RY = [1180, 2850, 4450, 6000, 7700, 9150, 10560], nodes = [], edges = [], id = (c, r) => r * CX.length + c;
    const NAMES = ['Wall Lane', 'Tanner Row', 'Candle Street', 'Cheap Street', 'Fish Street', 'Rope Walk', 'the Quay'], DOWN = ['Westwall', 'Cow Lane', 'Bridge Street', 'Smith Street', 'Silver Lane', 'Eastwall'];
    RY.forEach((y, r) => CX.forEach((x, c) => nodes.push({ x: x + (c === 2 || c === 0 || c === 5 ? R(-40, 40) : R(-170, 170)), y: y + (r === 3 || r === 6 ? R(-25, 25) : R(-150, 150)) })));
    for (let r = 0; r < RY.length; r++) for (let c = 0; c < CX.length; c++) {
      if (c < CX.length - 1) edges.push({ a: id(c, r), b: id(c + 1, r), w: r === 3 ? 250 : r === 6 ? 210 : R(115, 170), name: NAMES[r] });
      if (r < RY.length - 1) edges.push({ a: id(c, r), b: id(c, r + 1), w: c === 2 ? 220 : R(110, 160), name: DOWN[c] });
    }
    const gate = nodes.push({ x: WEST, y: nodes[id(0, 3)].y }) - 1, north = nodes.push({ x: nodes[id(2, 0)].x, y: NORTH }) - 1, farm = nodes.push({ x: 5650, y: 6080 }) - 1, wood = nodes.push({ x: 4300, y: 6500 }) - 1, clearing = nodes.push({ x: CLEAR.x + 200, y: CLEAR.y - 120 }) - 1, south = nodes.push({ x: nodes[id(2, 6)].x, y: 11850 }) - 1;
    edges.push({ a: gate, b: id(0, 3), w: 250, name: 'Cheap Street' }, { a: north, b: id(2, 0), w: 220, name: 'Bridge Street' }, { a: farm, b: gate, w: 200, name: 'the west road' }, { a: wood, b: farm, w: 130, name: 'the wood road' }, { a: clearing, b: wood, w: 90, name: 'the wood path' }, { a: id(2, 6), b: south, w: 150, name: 'the bridge' });
    w.streets = { nodes, edges };

    // ---- What may go where
    const seg = (x, y, e) => { const a = nodes[e.a], b = nodes[e.b], dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); return hypot(x - a.x - dx * k, y - a.y - dy * k) - e.w / 2; };
    const offStreet = (x, y) => { let d = 1e9; for (const e of edges) d = min(d, seg(x, y, e)); return d; };
    const corners = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]].map(([u, v]) => geo.at(p, u * p.hw, v * p.hd));
    const taken = [], keep = []; // solid footprints, and open places nothing may be built on
    const apart = (p, q, gap) => { const dx = q.x - p.x, dy = q.y - p.y; if (hypot(dx, dy) > p.r + q.r + gap) return true; for (const [c, s] of [[p.c, p.s], [-p.s, p.c], [q.c, q.s], [-q.s, q.c]]) { const e = (o) => o.hw * abs(o.c * c + o.s * s) + o.hd * abs(-o.s * c + o.c * s); if (abs(dx * c + dy * s) > e(p) + e(q) + gap) return true; } return false; };
    const fits = (p, gap, road) => { const c = corners(p); return c.every(([x, y]) => x > WEST + 70 && x < EAST - 70 && y > NORTH + 70 && y < QUAY - 30 && offStreet(x, y) > road) && taken.every((q) => apart(p, q, gap)) && keep.every((q) => apart(p, q, 0)); };
    const block = (c, r) => { const q = [id(c, r), id(c + 1, r), id(c + 1, r + 1), id(c, r + 1)].map((i) => nodes[i]), x0 = max(q[0].x, q[3].x) + 130, x1 = min(q[1].x, q[2].x) - 130, y0 = max(q[0].y, q[1].y) + 130, y1 = min(q[2].y, q[3].y) - 130; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2, x0, x1, y0, y1 }; };
    const reserve = (b, m) => keep.push(geo.part({ x: b.x, y: b.y, hw: b.hw + (m || 0), hd: b.hd + (m || 0) }));

    // ---- The wall, its towers and gates
    const wallRun = (x0, y0, x1, y1, inX, inY) => {
      const L = hypot(x1 - x0, y1 - y0), a = atan2(y1 - y0, x1 - x0), n = Math.round(L / 420), ox = -inX, oy = -inY;
      for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = lerp(x0, x1, k), y = lerp(y0, y1, k); add({ kind: 'wall', x, y, hw: L / n / 2, hd: 38, a, top: 230, climb: true }); add({ kind: 'parapet', x: x + ox * 31, y: y + oy * 31, hw: L / n / 2, hd: 7, a, base: 230, top: 266 }); }
      for (let i = 0; i <= n; i += 4) add({ kind: 'tower', x: lerp(x0, x1, i / n), y: lerp(y0, y1, i / n), hw: 96, round: true, top: 330, climb: true });
    };
    const G = nodes[gate], N = nodes[north];
    wallRun(WEST, NORTH, WEST, G.y - 260, 1, 0); wallRun(WEST, G.y + 260, WEST, QUAY - 20, 1, 0); wallRun(WEST, NORTH, N.x - 260, NORTH, 0, 1); wallRun(N.x + 260, NORTH, EAST, NORTH, 0, 1); wallRun(EAST, NORTH, EAST, QUAY - 20, -1, 0);
    for (const [x, y, a] of [[G.x, G.y, PI / 2], [N.x, N.y, 0]]) { for (const k of [-1, 1]) add({ kind: 'gatetower', x: x + cos(a) * 190 * k, y: y + sin(a) * 190 * k, hw: 82, hd: 100, a, top: 400, climb: true }); add({ kind: 'lintel', x, y, hw: 110, hd: 70, a, base: 170, top: 300, climb: true }); }
    for (const [x, y, a] of [[WEST + 60, G.y - 700, 0], [WEST + 60, G.y + 900, 0], [N.x - 900, NORTH + 60, PI / 2], [EAST - 60, 5000, PI]]) add({ kind: 'stair', x, y, hw: 24, hd: 230, a, top: 0, roof: 'lean', rise: 230 });

    // ---- Special places
    const sq = block(2, 3), ch = block(1, 2), kp = block(4, 0), bp = block(3, 5), gh = block(3, 3);
    reserve(sq, 80); w.spots.market = { x: sq.x, y: sq.y }; w.places.push({ name: 'in the market', x: sq.x, y: sq.y, r: 820 });
    add({ kind: 'cross', x: sq.x, y: sq.y, hw: 60, round: true, top: 26 }); add({ kind: 'crosspost', x: sq.x, y: sq.y, hw: 13, round: true, top: 190, climb: true }); add({ kind: 'well', x: sq.x0 + 260, y: sq.y1 - 220, hw: 34, round: true, top: 34, low: true });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = lerp(sq.x0 + 120, sq.x1 - 120, c / 5) + R(-14, 14), y = lerp(sq.y0 + 110, sq.y1 - 110, r / 3) + R(-14, 14); if (hypot(x - sq.x, y - sq.y) < 200 || rnd() < 0.12) continue; const p = add({ kind: 'stall', x, y, hw: 46, hd: 28, a: R(-0.08, 0.08), top: 36, low: true, n: w.stalls.length }); add({ kind: 'awning', x, y, hw: 50, hd: 34, a: p.a, base: 84, top: 92, low: true, thin: true, n: w.stalls.length }); w.stalls.push({ x, y, a: p.a, n: w.stalls.length }); }

    reserve(ch, 20); w.spots.church = { x: ch.x, y: ch.y + 330 }; w.places.push({ name: 'by the church', x: ch.x, y: ch.y, r: 800 });
    { const x = ch.x + 60, y = ch.y; add({ kind: 'nave', x, y, hw: 400, hd: 130, top: 270, roof: 'gable', rise: 170, climb: true }); for (const k of [-1, 1]) add({ kind: 'aisle', x, y: y + k * 178, hw: 380, hd: 50, a: k > 0 ? PI : 0, top: 130, roof: 'lean', rise: 70, climb: true }); add({ kind: 'belltower', x: x - 500, y, hw: 112, hd: 112, top: 700, climb: true }); add({ kind: 'transept', x: x + 150, y, hw: 90, hd: 280, top: 230, climb: true, roof: 'flat' });
      for (let i = 0; i < 6; i++) add({ kind: 'buttress', x: x - 330 + i * 130, y: y + 240, hw: 12, hd: 16, top: 110 + (i % 2) * 30, climb: true }); for (let i = 0; i < 34; i++) { const gx = R(ch.x0 + 60, ch.x1 - 60), gy = pick([-1, 1]) * R(330, ch.hd - 40) + ch.y; add({ kind: 'grave', x: gx, y: gy, hw: 12, hd: 4, a: PI / 2 + R(-0.15, 0.15), top: 30, low: true }); } }

    reserve(kp, 20); w.spots.keep = { x: kp.x, y: kp.y + 330 }; w.places.push({ name: 'at the keep', x: kp.x, y: kp.y, r: 760 });
    add({ kind: 'keep', x: kp.x, y: kp.y - 170, hw: 260, hd: 220, top: 620, climb: true }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add({ kind: 'turret', x: kp.x + a * 250, y: kp.y - 170 + b * 210, hw: 48, hd: 48, top: 720, climb: true });
    for (const k of [-1, 1]) add({ kind: 'yardwall', x: kp.x + k * (kp.hw / 2 + 70), y: kp.y1 - 20, hw: kp.hw / 2 - 70, hd: 14, top: 120, climb: true });

    reserve(bp, 0); w.spots.pit = { x: bp.x, y: bp.y }; w.places.push({ name: 'at the bear pit', x: bp.x, y: bp.y, r: 620 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI; if (i === 0 || i === 9) continue; add({ kind: 'pitwall', x: bp.x + cos(a) * 370, y: bp.y + sin(a) * 370, hw: 66, hd: 12, a: a + PI / 2, top: 70, climb: true }); if (i % 2) add({ kind: 'bench', x: bp.x + cos(a) * 415, y: bp.y + sin(a) * 415, hw: 60, hd: 22, a: a + PI / 2, top: 36, low: true }); }

    const hall = add({ kind: 'hall', x: gh.x0 + 190, y: gh.y, hw: 300, hd: 150, a: PI / 2, top: 330, roof: 'gable', rise: 210, climb: true }); taken.push(hall); w.spots.hall = { x: hall.x - 330, y: hall.y };

    // ---- Houses along both sides of every street
    const STY = ['plaster', 'plaster', 'ochre', 'rose', 'grey', 'board', 'stone'];
    const sides = []; for (const e of edges.slice(0, edges.length - 5)) for (const k of [-1, 1]) sides.push([e, k]);
    sides.sort((p, q) => q[0].w - p[0].w);
    for (const [e, side] of sides) {
      const A = nodes[e.a], B = nodes[e.b], L = hypot(B.x - A.x, B.y - A.y), a = atan2(B.y - A.y, B.x - A.x), nx = -sin(a) * side, ny = cos(a) * side, rich = e.w > 200 ? 1 : 0; let t = 60, last = 2;
      while (t < L - 90) {
        const wide = R(150, rich ? 330 : 280), deep = R(190, 330), back = e.w / 2 + R(4, 16), k = t + wide / 2, x = A.x + cos(a) * k + nx * (back + deep / 2), y = A.y + sin(a) * k + ny * (back + deep / 2);
        const end = rnd() < 0.55, foot = geo.part({ x, y, hw: end ? deep / 2 : wide / 2, hd: end ? wide / 2 : deep / 2, a: end ? atan2(-ny, -nx) : side > 0 ? a + PI : a });
        if (!fits(foot, 3, 3)) { t += 28; continue; }
        const roll = rnd(), floors = clamp(roll < 0.16 ? 1 : roll < 0.58 ? 2 : roll < 0.9 ? 3 : 4, 1, rich ? 4 : 4), sty = floors === 1 ? pick(['plaster', 'board', 'grey']) : pick(STY), tower = sty === 'stone' && floors > 2 && rnd() < 0.5, jet = floors > 1 && sty !== 'stone' && rnd() < 0.7 ? R(9, 15) : 0;
        const eave = R(94, 106) + (floors - 1) * R(82, 96), rise = tower ? 0 : foot.hd * R(0.8, 1.15), h = w.houses.length, roof = tower ? 'flat' : 'gable', common = { kind: 'house', h, a: foot.a, x, y, climb: true };
        if (jet) { add({ ...common, hw: foot.hw - jet, hd: foot.hd - (end ? 0 : jet), base: 0, top: 92, level: 0 }); add({ ...common, hw: foot.hw, hd: foot.hd, base: 92, top: eave, roof, rise, level: 1 }); }
        else add({ ...common, hw: foot.hw, hd: foot.hd, top: eave, roof, rise, level: 0 });
        const front = [x - nx * deep / 2, y - ny * deep / 2]; w.houses.push({ h, x, y, a: foot.a, hw: foot.hw, hd: foot.hd, end, floors, eave, rise, roof, jet, sty, tile: rnd() < 0.35 + rich * 0.2, door: [front[0] - nx * 16, front[1] - ny * 16], out: [-nx, -ny], lit: rnd(), seed: (rnd() * 1e6) | 0 });
        if (!tower && rnd() < 0.6) { const [cx, cy] = geo.at(foot, foot.hw * R(-0.6, 0.6), foot.hd * 0.35); add({ kind: 'chimney', x: cx, y: cy, hw: 13, hd: 13, a: foot.a, base: eave, top: eave + rise + R(16, 40), climb: true }); }
        taken.push(foot); t += wide + (rnd() < 0.14 ? R(54, 90) : rnd() < 0.3 ? R(8, 26) : 2); last = floors;
      }
    }
    // ---- Yards behind them: sheds and stacks to climb by, hay to drop into, a tree or two
    const small = (o, gap) => { const p = geo.part(o); if (!fits(p, gap === undefined ? 26 : gap, 20)) return null; w.parts.push(p); taken.push(p); return p; };
    for (let r = 0; r < RY.length - 1; r++) for (let c = 0; c < CX.length - 1; c++) {
      const b = block(c, r); for (let i = 0; i < 90; i++) { const x = R(b.x0, b.x1), y = R(b.y0, b.y1), k = rnd(), a = R(0, PI);
        if (k < 0.34) small({ kind: 'shed', x, y, a, hw: R(50, 95), hd: R(40, 62), top: R(56, 84), roof: 'lean', rise: R(16, 34), climb: true }, 34);
        else if (k < 0.5) { const p = small({ kind: 'hay', x, y, a, hw: R(38, 60), hd: R(34, 48), top: R(40, 58), soft: true, low: true }, 34); if (p) w.hides.push({ x, y, r: 62, kind: 'hay', part: w.parts.length - 1 }); }
        else if (k < 0.74) { const p = small({ kind: 'crates', x, y, a, hw: 22, hd: 22, top: 36, low: true }, 30); if (p && rnd() < 0.5) w.parts.push(geo.part({ kind: 'crates', x, y, a: a + 0.3, hw: 16, hd: 16, base: 36, top: 66 })); }
        else if (k < 0.84) { const h = R(150, 260), p = small({ kind: 'tree', x, y, hw: R(9, 14), round: true, top: h, climb: true }, 60); if (p) w.trees.push({ x, y, r: p.hw, h, crown: R(70, 110), kind: 'oak', z: 0 }); }
        else small({ kind: 'fence', x, y, a, hw: R(60, 120), hd: 3, top: 44, low: true }, 34); }
    }
    w.houses.forEach((h, i) => { if (i % 5 === 0) w.lamps.push({ x: h.door[0] + h.out[1] * 34, y: h.door[1] - h.out[0] * 34, z: 82, r: 300 }); });
    // The river front: jetties, moored cogs with a mast to climb, and the bridge
    const bx = nodes[south].x; add({ kind: 'bridge', x: bx, y: 11420, hw: 590, hd: 100, a: PI / 2, base: -26, top: 6 }); for (let i = 0; i < 4; i++) add({ kind: 'pier', x: bx, y: 11000 + i * 280, hw: 130, hd: 30, base: -100, top: -26 }); for (const k of [-1, 1]) add({ kind: 'rail', x: bx + k * 95, y: 11420, hw: 590, hd: 5, a: PI / 2, base: 6, top: 40, low: true });
    for (const x of [7300, 8700, 12100, 13500, 14900]) { add({ kind: 'jetty', x, y: 11060, hw: 210, hd: 44, a: PI / 2, base: -30, top: 2 }); add({ kind: 'ship', x: x + 190, y: 11130, hw: 230, hd: 74, a: PI / 2, base: -100, top: 30, climb: true }); add({ kind: 'castle', x: x + 190, y: 11320, hw: 50, hd: 68, a: PI / 2, base: 30, top: 80, climb: true }); add({ kind: 'mast', x: x + 190, y: 11110, hw: 9, round: true, base: 30, top: 430, climb: true }); add({ kind: 'nest', x: x + 190, y: 11110, hw: 30, round: true, base: 340, top: 352, climb: true }); }
    // The farm outside the west gate
    const F = { x: 5480, y: 5480 }; w.spots.farm = { x: F.x + 170, y: F.y + 260 }; w.places.push({ name: 'at the farm', x: F.x, y: F.y, r: 600 });
    add({ kind: 'barn', x: F.x, y: F.y, hw: 170, hd: 100, top: 100, roof: 'gable', rise: 100, climb: true }); add({ kind: 'barn', x: F.x + 60, y: F.y - 360, hw: 230, hd: 110, top: 130, roof: 'gable', rise: 130, climb: true }); for (const [dx, dy] of [[-300, 120], [-320, 260]]) { add({ kind: 'hay', x: F.x + dx, y: F.y + dy, hw: 46, round: true, top: 80, soft: true }); w.hides.push({ x: F.x + dx, y: F.y + dy, r: 66, kind: 'hay', part: w.parts.length - 1 }); }
    for (const [dx, dy, hw, a] of [[-430, -180, 300, PI / 2], [-190, -480, 240, 0]]) add({ kind: 'fence', x: F.x + dx, y: F.y + dy, hw, hd: 3, a, top: 44, low: true });

    // ---- The wood
    w.places.push({ name: 'by the pond', x: POND.x, y: POND.y, r: 700 }, { name: 'in the clearing', x: CLEAR.x, y: CLEAR.y, r: 640 }); w.spots.clearing = { x: CLEAR.x, y: CLEAR.y };
    const grid = new Map(), key = (x, y) => ((x / 110) | 0) + ',' + ((y / 110) | 0);
    for (let i = 0; i < 9000 && w.trees.length < 1750; i++) {
      const x = R(60, WOOD), y = R(60, QUAY - 120), edge = smooth(WOOD, WOOD - 900, x); if (rnd() > 0.25 + 0.75 * edge || hypot(x - CLEAR.x, y - CLEAR.y) < CLEAR.r || hypot(x - POND.x, y - POND.y) < POND.r + 50 || abs(x - streamX(y)) < 130 || offStreet(x, y) < 40 || hypot(x - F.x, y - F.y + 100) < 640) continue;
      let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) { const q = grid.get(((x / 110) | 0) + a + ',' + (((y / 110) | 0) + b)); if (q && hypot(q[0] - x, q[1] - y) < 105) ok = false; } if (!ok) continue; grid.set(key(x, y), [x, y]);
      const z = w.ground(x, y), pine = rnd() < 0.35, h = pine ? R(320, 520) : R(190, 380), r = pine ? R(9, 14) : R(11, 22), crown = pine ? R(60, 90) : R(80, 150); add({ kind: 'tree', x, y, hw: r, round: true, base: z - 20, top: z + h, climb: true }); w.trees.push({ x, y, r, h, crown, kind: pine ? 'pine' : 'oak', z });
    }
    for (let i = 0; i < 260; i++) { const x = R(80, WOOD), y = R(80, QUAY - 150); if (offStreet(x, y) < 50 || hypot(x - CLEAR.x, y - CLEAR.y) < CLEAR.r - 60 || abs(x - streamX(y)) < 110 || hypot(x - POND.x, y - POND.y) < POND.r) continue; w.hides.push({ x, y, r: R(40, 66), kind: 'bush' }); }
    for (let i = 0; i < 40; i++) { const x = R(100, WOOD), y = R(100, QUAY - 200), z = w.ground(x, y); if (offStreet(x, y) < 60) continue; const r = R(22, 60); add({ kind: 'rock', x, y, hw: r, round: true, base: z - 30, top: z + r * R(0.5, 1), climb: true }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; add({ kind: 'stone', x: CLEAR.x + cos(a) * 330, y: CLEAR.y + sin(a) * 330, hw: 22, hd: 13, a: a + PI / 2, base: -10, top: w.ground(CLEAR.x + cos(a) * 330, CLEAR.y + sin(a) * 330) + R(90, 130), climb: true }); }

    w.spots.start = { x: nodes[id(1, 3)].x, y: nodes[id(1, 3)].y, a: 0 }; w.spots.gate = { x: G.x, y: G.y }; w.spots.north = { x: N.x, y: N.y };
    return geo.use(w);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
