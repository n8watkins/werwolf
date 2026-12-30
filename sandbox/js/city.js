/* Lays out the whole region from one number: the walled quarter, the river, the farm outside the gate and the wood.
 * It only decides what is where. Drawing is somebody else's job; what is solid is world.parts and nothing else.
 * Besides the parts it leaves lists for the drawing: houses, wings (back parts of houses, without a door), trees and dress (flat or thin things nobody can touch). */
(function (root) {
  const WW = (root.WW = root.WW || {}), geo = WW.geo, { clamp, lerp, smooth, wrap } = WW.m, { sin, cos, abs, hypot, atan2, max, min, sign, round, PI } = Math;
  const WEST = 6200, EAST = 15750, NORTH = 520, QUAY = 10860, WOOD = 5400;
  const BOARD = 300, SQUARES = 400, NX = 41, NY = 31; // the longest board from roof to roof; squares for looking things up
  /* The town is laid out with low storeys, and which gaps get a board, a washing line or nothing is chosen by those heights and the dice. Only then the houses grow to their real height (grow): so they can be made higher or lower without anything moving.
   * STOREY and ROOF: how much higher a storey and a roof really are. MOST: no house has more storeys than that, and no tower, so that the church stands above them all. COTTAGE: the same for the walls in the village. */
  const STOREY = 1.26, ROOF = 1.15, MOST = [4, 6], COTTAGE = 1.2;
  WW.LAND = { WEST, EAST, NORTH, QUAY, WOOD };
  /* The village outside the west wall, between the mill and the wood. The ground is level from x0 on, between y0 and y1. ways: its street from the farm down to the chapel, and a lane out to the fields.
   * cottages: [which way, how far along it, side, step back from it, wide, deep, height of the wall, height of the roof above that, how crooked it stands]. */
  const VILLAGE = {
    x0: 5130, y0: 7240, x1: 5860, y1: 9330, x: 5500, y: 8190, wide: [104, 100],
    ways: [[[5745, 6560], [5738, 7160], [5650, 7640], [5540, 8040], [5500, 8190], [5470, 8440], [5425, 8820], [5440, 9060], [5492, 9165]], [[5500, 8190], [5290, 8235], [5070, 8345]]],
    cottages: [[0, 885, -1, 18, 186, 124, 88, 88, 0.03], [0, 1130, 1, 16, 150, 108, 74, 80, -0.05], [0, 1250, -1, 22, 168, 116, 79, 84, 0.06], [0, 1375, 1, 24, 176, 114, 72, 82, 0.05], [1, 150, -1, 16, 148, 108, 71, 78, -0.05], [1, 232, 1, 18, 160, 112, 76, 80, 0.06], [0, 1880, 1, 18, 158, 116, 77, 84, -0.04], [0, 2110, -1, 20, 232, 172, 102, 104, 0.02], [0, 2120, 1, 20, 170, 112, 70, 82, 0.06], [0, 2410, -1, 16, 156, 118, 76, 86, -0.06], [0, 2345, 1, 26, 150, 106, 72, 78, 0.03]],
    home: 7, mill: 0, tavern: { x: 5440, y: 6395, out: -1.872, r: 215 }, // on the west road, just before the village street leaves it
  };
  /* The houses one can walk into. hw, hd: half of the room inside. doors: [how far along the long side, 1 the front and -1 the back, width]. put: what stands in it, [kind, u, v, hw, hd, height].
   * lamps: the hearth first, then candles, [u, v, z, r]. The wolf has to get round in there on all fours and upright: nowhere less than 52 between two things, the doors 92 high, the lid at 114. */
  /* The rooms one can walk into, in their own measures. doors: how far along, in front (1) or behind (-1), how wide, the sill if it is a window, and 'hatch' if it is only for goods and no way for people. put: kind, u, v, hw, hd, top. */
  const THICK = 14, LID = 114, HEAD = 92, OVER = 10, INSIDE = {
    home: { name: 'his home', hw: 105, hd: 75, rise: 112, doors: [[-25, 1, 60], [20, -1, 56]], lamps: [[72, -49, 26, 260], [92, 66, 40, 90]], put: [['hearth', 91, -49, 14, 26, LID], ['bed', -65, -56, 40, 19, 22], ['chest', -85, 64, 20, 11, 24], ['table', 79, 60, 26, 15, 30], ['bench', 79, 36, 24, 7, 18]] },
    tavern: { name: 'the tavern', hw: 115, hd: 105, rise: 145, doors: [[0, 1, 60], [-10, -1, 56]], lamps: [[-82, 0, 26, 330], [-87, -75, 40, 130], [-87, 75, 40, 130], [87, 75, 40, 130], [49, -90, 44, 120]], put: [['hearth', -101, 0, 14, 30, LID], ...[[-87, -75], [-87, 75], [87, 75]].flatMap(([u, v]) => [['table', u, v, 28, 14, 30], ['bench', u, v - 21, 26, 7, 18], ['bench', u, v + 21, 26, 7, 18]]), ['counter', 49, -60, 10, 45, 34], ['barrel', 74, -93, 11, 11, 34], ['barrel', 99, -93, 11, 11, 34]] },
    steward: { name: 'the steward’s room', floor: 84, over: 0, hw: 73.7, hd: 77.6, rise: 66, doors: [[36, 1, 60, 12], [-46, -1, 52]], lamps: [[-30, 26, 40, 170], [66, -10, 78, 110]], put: [['table', -44, 28, 28, 15, 30], ['bench', -44, 54, 24, 7, 18], ['chest', -64, -1, 9, 13, 24]] },
    // Upstairs, over what is there already (LOFTS): how wide, how deep and how high they lie comes from their houses. The press stands out from the wall, and behind it nobody sees him from the door
    clerk: { name: 'the clerk’s room', doors: [[52, -1, 52], [-46, 1, 60, 12]], lamps: [[-60, -32, 40, 130]], put: [['press', 51, 22, 26, 7, 52], ['table', -61, -48, 14, 28, 30], ['bench', -38, -48, 7, 22, 18], ['chest', -4, -70, 17, 11, 24]], dark: [48, 56], cover: [58, 43], seat: [-38, -48] },
    weaver: { name: 'the weaver’s room', doors: [[-67, -1, 52], [-62, 1, 60, 12]], lamps: [[84, 51, 40, 92]], put: [['press', 20, -52, 7, 21, 52], ['table', 72.5, 45, 24, 14, 30], ['bench', 80, 24, 16, 7, 18], ['bed', 10, 53, 38, 19, 22]], dark: [62, -46], cover: [0, -60], seat: [80, 24] },
    cooper: { name: 'the cooper’s room', doors: [[-42, -1, 52], [-38, 1, 60, 12]], lamps: [[58, 59, 40, 98]], put: [['press', 14, -49, 6, 19, 52], ['table', 46, 54, 24, 13, 30], ['bench', 58, 30, 12, 7, 18], ['barrel', 4, 54, 12, 12, 34]], dark: [46, -42], cover: [-5, -54], seat: [55, 30] },
    widow: { name: 'the widow’s room', doors: [[-24, -1, 52], [-38, 1, 60, 12]], lamps: [[60, 24, 33, 74]], put: [['press', 14, -57, 5, 26, 52], ['bed', 32, 63, 40, 19, 22], ['stool', 60, 24, 9, 9, 23]], dark: [46, -56], cover: [-4, -64], seat: [62, 52] },
    carder: { name: 'the wool carder’s room', doors: [[98, -1, 52], [-16, 1, 60, 12]], lamps: [[111, 66, 40, 135]], put: [['press', 30, -60, 7, 26, 52], ['table', 98, 60, 26, 14, 30], ['bench', 98, 38, 24, 7, 18], ['bed', -86, 67, 40, 19, 22], ['crates', -53, -70, 17, 17, 38], ['chest', -108, 14, 18, 11, 24]], dark: [-102, -52], cover: [8, -64], seat: [98, 38] },
    kitchen: { name: 'the cold kitchen', hw: 72, hd: 58, rise: 78, doors: [[42, 1, 56]], lamps: [[66, 14, 60, 110]], put: [['hearth', -58, 0, 14, 32, LID], ['barrel', 0, -43, 13, 13, 34], ['barrel', 29, -44, 13, 13, 34], ['barrel', 57, -42, 13, 13, 34], ['table', -14, 42, 24, 13, 30]] },
    store: { name: 'the salt store', hw: 76, hd: 62, rise: 74, doors: [[44, 1, 56], [30, -1, 60, 12, 'hatch']], lamps: [[-64, -50, 40, 80]], put: [['press', -16, 34, 7, 28, 52], ['table', -63, -50, 13, 12, 30], ['barrel', 63, -49, 12, 12, 34]], dark: [-50, 38], cover: [-38, 22], seat: [34, 0] },
  };
  /* What gets built where. floors: how likely one, two, three... storeys are. */
  const KIND = {
    rich: { floors: [0, 0.1, 0.42, 0.36, 0.12], sty: ['plaster', 'lime', 'ochre', 'rose', 'red', 'stone'], tile: 0.92, wide: [120, 235], deep: [200, 310], jet: 0.8, shop: 0.6, end: 0.6, chimney: 0.85 },
    plain: { floors: [0.16, 0.44, 0.32, 0.08], sty: ['plaster', 'plaster', 'ochre', 'sage', 'grey', 'board', 'rose'], tile: 0.4, wide: [115, 235], deep: [170, 270], jet: 0.65, shop: 0.22, end: 0.5, chimney: 0.6 },
    smith: { floors: [0.2, 0.45, 0.3, 0.05], sty: ['stone', 'grey', 'grey', 'board'], tile: 0.6, wide: [140, 240], deep: [180, 260], jet: 0.3, shop: 0.7, end: 0.4, chimney: 1 },
    poor: { floors: [0.46, 0.46, 0.08], sty: ['board', 'grey', 'sage', 'plaster'], tile: 0.06, wide: [105, 185], deep: [130, 200], jet: 0.45, shop: 0.06, end: 0.5, chimney: 0.3, lean: 0.022 },
    tan: { floors: [0.6, 0.4], sty: ['board', 'board', 'grey'], tile: 0.1, wide: [170, 300], deep: [140, 210], jet: 0.1, shop: 0, end: 0.25, chimney: 0.3 },
    ware: { floors: [0, 0.35, 0.45, 0.2], sty: ['board', 'stone', 'brown', 'stone'], tile: 0.75, wide: [170, 250], deep: [230, 320], jet: 0, shop: 0, end: 1, chimney: 0, hoist: 1 },
    back: { floors: [0.4, 0.42, 0.18], sty: ['plaster', 'grey', 'board', 'sage', 'ochre'], tile: 0.25, wide: [100, 175], deep: [110, 180], jet: 0.4, shop: 0.04, end: 0.5, chimney: 0.4, lean: 0.016 },
  };

  /* The town in steps, with a rest after each for whoever builds it beside something else (js/main.js); WW.buildWorld does it at once. Nothing may be done with geo in between. */
  const atOnce = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
  WW.buildWorld = (seed) => atOnce(WW.buildWorld.steps(seed));
  WW.buildWorld.steps = function* (seed) {
    const w = WW.newWorld(seed), rnd = WW.dice(seed * 7 + 11), R = (a, b) => a + (b - a) * rnd(), pick = (l) => l[(rnd() * l.length) | 0];
    Object.assign(w, { houses: [], wings: [], stalls: [], blocks: [] });
    const add = (o) => { const p = geo.part(o); w.parts.push(p); return p; }, dress = (k, o) => w.dress.push(Object.assign({ k }, o)), place = (name, x, y, r) => w.places.push({ name, x, y, r });

    yield;
    // ---- The lie of the land: flat in town, hills, a stream and a pond in the wood
    const streamX = (y) => 3350 + 420 * sin(y / 1300 + 0.6) + 130 * sin(y / 470), POND = { x: 1450, y: 3300, r: 430 }, CLEAR = { x: 1900, y: 7300, r: 620 }, V = VILLAGE;
    const flat = (x, y) => min(smooth(130, 520, abs(x - streamX(y))), smooth(POND.r, POND.r + 420, hypot(x - POND.x, y - POND.y)), 0.25 + 0.75 * smooth(CLEAR.r, CLEAR.r + 500, hypot(x - CLEAR.x, y - CLEAR.y)), smooth(0, 380, hypot(max(0, V.x0 - x), max(0, V.y0 - y, y - V.y1))), smooth(V.tavern.r, V.tavern.r + 260, hypot(x - V.tavern.x, y - V.tavern.y)));
    const level = (x, y) => smooth(100, 300, hypot(max(0, abs(x - 5540) - 230), max(0, abs(y - 5120) - 110))); // one walks into the big barn of the farm
    w.fords = [2350, 6890, 9400];
    w.ground = (x, y) => {
      if (y > QUAY) return -100 * (x > WEST ? smooth(QUAY, QUAY + 22, y) : smooth(QUAY, QUAY + 70, y)) - 94 * smooth(QUAY + 150, QUAY + 400, y) * smooth(QUAY + 720, QUAY + 520, y); // a step deep at the quay, four metres in the middle
      if (x > 5700) return 0;
      const h = smooth(5700, 4300, x) * (72 + 62 * sin(x / 640 + 1) * cos(y / 830) + 40 * sin(x / 290 + y / 430)) * smooth(QUAY, QUAY - 700, y) * flat(x, y) * level(x, y), d = abs(x - streamX(y)), q = hypot(x - POND.x, y - POND.y); let ford = 1; for (const f of w.fords) ford = min(ford, smooth(60, 150, abs(y - f)));
      return h - 46 * smooth(95, 40, d) * ford - 116 * smooth(POND.r, POND.r - 190, q);
    };
    w.water = (x, y) => (y > QUAY ? -34 : x < 5700 && (abs(x - streamX(y)) < 95 || hypot(x - POND.x, y - POND.y) < POND.r) ? -16 : null);
    Object.assign(w, { streamX, POND, CLEAR });

    yield;
    // ---- Streets: a loose grid with bends. Row 3 is the high street from the west gate, column 2 runs from the north gate to the bridge
    const CX = [6900, 8550, 10450, 12250, 13900, 15280], RY = [1180, 2850, 4450, 6000, 7700, 9150, 10560], nodes = [], edges = [], id = (c, r) => r * CX.length + c, node = (x, y) => nodes.push({ x, y }) - 1;
    const NAMES = ['Wall Lane', 'Tanner Row', 'Candle Street', 'Cheap Street', 'Fish Street', 'Rope Walk', 'the Quay'], DOWN = ['Westwall', 'Cow Lane', 'Bridge Street', 'Smith Street', 'Silver Lane', 'Eastwall'];
    RY.forEach((y, r) => CX.forEach((x, c) => node(x + (c === 2 || c === 0 || c === 5 ? R(-40, 40) : R(-170, 170)), y + (r === 3 || r === 6 ? R(-25, 25) : R(-150, 150)))));
    const gate = node(WEST, nodes[id(0, 3)].y), north = node(nodes[id(2, 0)].x, NORTH), farm = node(5650, 6080), wood = node(4300, 6500), clearing = node(CLEAR.x + 200, CLEAR.y - 120), south = node(nodes[id(2, 6)].x, 11850), SPECIAL = ['2,3', '1,2', '4,0', '3,5'], midH = {}, midV = {};
    /* A street of two straight pieces that meet at a bend. */
    const bent = (a, b, wide, name, k) => { const A = nodes[a], B = nodes[b], L = hypot(B.x - A.x, B.y - A.y), o = k * (rnd() < 0.5 ? -1 : 1), t = R(0.42, 0.58), m = node(lerp(A.x, B.x, t) - ((B.y - A.y) / L) * o, lerp(A.y, B.y, t) + ((B.x - A.x) / L) * o); edges.push({ a, b: m, w: wide, name }, { a: m, b, w: wide, name }); return m; };
    for (let r = 0; r < RY.length; r++) for (let c = 0; c < CX.length; c++) {
      const calm = (l) => l.some((q) => SPECIAL.includes(q));
      if (c < CX.length - 1) midH[c + ',' + r] = bent(id(c, r), id(c + 1, r), r === 3 ? 250 : r === 6 ? 210 : R(112, 172), NAMES[r], r === 3 ? R(20, 50) : r === 6 ? 14 : calm([c + ',' + r, c + ',' + (r - 1)]) ? 40 : R(80, 190));
      if (r < RY.length - 1) midV[c + ',' + r] = bent(id(c, r), id(c, r + 1), c === 2 ? 220 : R(108, 164), DOWN[c], c === 0 || c === 5 ? 35 : c === 2 ? R(25, 60) : calm([c + ',' + r, c - 1 + ',' + r]) ? 40 : R(80, 190));
    }
    edges.push({ a: gate, b: id(0, 3), w: 250, name: 'Cheap Street' }, { a: north, b: id(2, 0), w: 220, name: 'Bridge Street' }, { a: farm, b: gate, w: 200, name: 'the west road' }, { a: wood, b: farm, w: 130, name: 'the wood road' }, { a: clearing, b: wood, w: 90, name: 'the wood path' }, { a: id(2, 6), b: south, w: 150, name: 'the bridge' });
    w.streets = { nodes, edges };

    yield;
    // ---- What may go where
    const cells = () => Array.from({ length: NX * NY }, () => []), ci = (v, n) => clamp((v / SQUARES) | 0, 0, n - 1), roads = cells(), taken = cells();
    const lay = (g, o, x0, y0, x1, y1) => { for (let j = ci(y0, NY); j <= ci(y1, NY); j++) for (let i = ci(x0, NX); i <= ci(x1, NX); i++) g[j * NX + i].push(o); };
    const road = (e) => { const a = nodes[e.a], b = nodes[e.b], m = e.w / 2 + 130, dx = b.x - a.x, dy = b.y - a.y; lay(roads, { e, x: a.x, y: a.y, dx, dy, q: dx * dx + dy * dy, h: e.w / 2 }, min(a.x, b.x) - m, min(a.y, b.y) - m, max(a.x, b.x) + m, max(a.y, b.y) + m); };
    edges.forEach(road);
    /* How far a place is from the edge of the nearest street. Only true for streets close by. */
    const offStreet = (x, y, skip) => { let d = 1e9; const l = roads[ci(y, NY) * NX + ci(x, NX)]; for (let i = 0; i < l.length; i++) { const r = l[i]; if (r.e === skip) continue; const px = x - r.x, py = y - r.y, k = clamp((px * r.dx + py * r.dy) / r.q, 0, 1), u = px - r.dx * k, w2 = py - r.dy * k, v = Math.sqrt(u * u + w2 * w2) - r.h; if (v < d) d = v; } return d; };
    const RIM = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0], [0.5, -1], [-0.5, -1], [0.5, 1], [-0.5, 1]];
    const box = (x, y, hw, hd, a) => ({ x, y, hw, hd, a, c: cos(a), s: sin(a), r: hypot(hw, hd) }); // a footprint to try
    const reach = (o, c, s) => o.hw * abs(o.c * c + o.s * s) + o.hd * abs(o.c * s - o.s * c);
    const apart = (p, q, gap) => { const dx = q.x - p.x, dy = q.y - p.y, far = p.r + q.r + gap; if (dx * dx + dy * dy > far * far) return true; return abs(dx * p.c + dy * p.s) > p.hw + reach(q, p.c, p.s) + gap || abs(dy * p.c - dx * p.s) > p.hd + reach(q, -p.s, p.c) + gap || abs(dx * q.c + dy * q.s) > q.hw + reach(p, q.c, q.s) + gap || abs(dy * q.c - dx * q.s) > q.hd + reach(p, -q.s, q.c) + gap; };
    const take = (p, open) => { const q = { x: p.x, y: p.y, hw: p.hw, hd: p.hd, c: p.c, s: p.s, r: p.r, open: !!open }; lay(taken, q, p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r); return p; };
    const bare = (p, gap) => { for (let j = ci(p.y - p.r - gap, NY); j <= ci(p.y + p.r + gap, NY); j++) for (let i = ci(p.x - p.r - gap, NX); i <= ci(p.x + p.r + gap, NX); i++) for (const q of taken[j * NX + i]) if (!apart(p, q, q.open ? 0 : gap)) return false; return true; };
    const onLand = (p, gap, off, skip) => { for (let i = 0; i < RIM.length; i++) { const u = RIM[i][0], v = RIM[i][1], x = p.x + u * p.hw * p.c - v * p.hd * p.s, y = p.y + u * p.hw * p.s + v * p.hd * p.c; if (x < WEST + 62 || x > EAST - 62 || y < NORTH + 62 || y > QUAY - 90 || offStreet(x, y, skip) <= off) return false; } return true; };
    const fits = (p, gap, off, skip) => bare(p, gap) && onLand(p, gap, off, skip), reserve = (x, y, hw, hd, a) => take(geo.part({ x, y, hw, hd, a: a || 0 }), true);
    const block = (c, r) => { const q = [id(c, r), id(c + 1, r), id(c + 1, r + 1), id(c, r + 1)].map((i) => nodes[i]), t = nodes[midH[c + ',' + r]], b = nodes[midH[c + ',' + (r + 1)]], l = nodes[midV[c + ',' + r]], e = nodes[midV[c + 1 + ',' + r]], x0 = max(q[0].x, q[3].x, l.x) + 130, x1 = min(q[1].x, q[2].x, e.x) - 130, y0 = max(q[0].y, q[1].y, t.y) + 130, y1 = min(q[2].y, q[3].y, b.y) - 130; return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2, x0, x1, y0, y1 }; };

    yield;
    // ---- The wall, its towers and gates
    const wallRun = (x0, y0, x1, y1, inX, inY) => {
      const L = hypot(x1 - x0, y1 - y0), a = atan2(y1 - y0, x1 - x0), n = round(L / 420), ox = -inX, oy = -inY;
      for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = lerp(x0, x1, k), y = lerp(y0, y1, k); add({ kind: 'wall', x, y, hw: L / n / 2, hd: 38, a, top: 230, climb: true }); add({ kind: 'parapet', x: x + ox * 32, y: y + oy * 32, hw: L / n / 2, hd: 7, a, base: 0, top: 266, climb: true }); }
      for (let i = 0; i <= n; i += 4) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); add({ kind: 'tower', x, y, hw: 96, round: true, top: 330, climb: true }); reserve(x, y, 104, 104); if (i % 8 === 0) add({ kind: 'cap', x, y, hw: 58, hd: 58, base: 330, top: 380, roof: 'hip', rise: 90, climb: true }); }
    };
    const G = nodes[gate], N = nodes[north];
    wallRun(WEST, NORTH, WEST, G.y - 260, 1, 0); wallRun(WEST, G.y + 260, WEST, QUAY - 20, 1, 0); wallRun(WEST, NORTH, N.x - 260, NORTH, 0, 1); wallRun(N.x + 260, NORTH, EAST, NORTH, 0, 1); wallRun(EAST, NORTH, EAST, QUAY - 20, -1, 0);
    for (const [x, y, a] of [[G.x, G.y, PI / 2], [N.x, N.y, 0]]) { for (const k of [-1, 1]) add({ kind: 'gatetower', x: x + cos(a) * 190 * k, y: y + sin(a) * 190 * k, hw: 82, hd: 100, a, top: 420, climb: true }); reserve(x, y, a ? 118 : 290, a ? 290 : 118); add({ kind: 'lintel', x, y, hw: 110, hd: 70, a, base: 170, top: 300, climb: true }); }
    for (const [x, y, a] of [[WEST + 60, G.y - 700, 0], [WEST + 60, G.y + 900, 0], [N.x - 900, NORTH + 60, PI / 2], [EAST - 60, 5000, PI]]) { add({ kind: 'stair', x, y, hw: 24, hd: 230, a, top: 0, roof: 'lean', rise: 230 }); reserve(x, y, 40, 262, a); }

    /* Boards that zigzag up a wall: two lanes, a landing at every turn. (x, y) is on the wall, out points away from it. */
    const scaffold = (x, y, ox, oy, L, n, step) => {
      const ax = -oy, ay = ox, at = (t, d) => ({ x: x + ax * t + ox * d, y: y + ay * t + oy * d }), a = atan2(ay, ax);
      for (let i = 0; i < n; i++) { const dir = i % 2 ? -1 : 1, d = i % 2 ? 72 : 25, q = at(0, d), z = i * step; add({ kind: 'ramp', x: q.x, y: q.y, hw: 21, hd: L / 2, a: atan2(-ax * dir, ay * dir), base: z - 6, top: z, roof: 'lean', rise: step, thin: true }); const e = at(dir * (L / 2 + 24), 48); add({ kind: 'deck', x: e.x, y: e.y, hw: 24, hd: 46, a, base: z + step - 6, top: z + step, thin: true, climb: true }); }
      const p = at(0, 48), foot = geo.part({ x: p.x, y: p.y, hw: L / 2 + 50, hd: 52, a }); take(foot); dress('poles', { x: p.x, y: p.y, a, hw: L / 2 + 46, hd: 48, h: n * step + 50, step }); return foot;
    };
    const hay = (x, y, a, hw, hd, h, o) => { const p = add(Object.assign({ kind: 'hay', x, y, a, hw, hd, top: h, soft: true, low: true }, o)); w.hides.push({ x, y, r: max(hw, hd) + 14, kind: 'hay', part: w.parts.length - 1 }); return p; };

    yield;
    // ---- Special places
    const sq = block(2, 3), ch = block(1, 2), kp = block(4, 0), bp = block(3, 5), gh = block(3, 3);
    reserve(sq.x, sq.y, sq.hw + 80, sq.hd + 80); w.spots.market = { x: sq.x, y: sq.y }; place('in the market', sq.x, sq.y, 820); dress('paving', { x: sq.x, y: sq.y, hw: sq.hw + 60, hd: sq.hd + 60, a: 0 });
    add({ kind: 'cross', x: sq.x, y: sq.y - 116, hw: 60, round: true, top: 13 }); add({ kind: 'cross', x: sq.x, y: sq.y - 116, hw: 40, round: true, top: 26 }); add({ kind: 'crosspost', x: sq.x, y: sq.y - 116, hw: 13, round: true, top: 190, climb: true }); add({ kind: 'well', x: sq.x0 + 230, y: sq.y1 - 190, hw: 34, round: true, top: 34, low: true });
    // The weigh house stands on posts: you can walk under it, and its roof is the way from the stalls to the rooftops
    const mh = { x: sq.x + 330, y: sq.y + sq.hd - 210, hw: 190, hd: 92 }; for (let i = 0; i < 4; i++) for (const k of [-1, 1]) add({ kind: 'post', x: mh.x + lerp(-172, 172, i / 3), y: mh.y + k * 76, hw: 9, round: true, top: 106, climb: true });
    add({ kind: 'weighhouse', ...mh, base: 104, top: 205, roof: 'gable', rise: 96, climb: true }); add({ kind: 'turretlet', x: mh.x, y: mh.y, hw: 24, hd: 24, base: 280, top: 350, roof: 'hip', rise: 50, climb: true });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = lerp(sq.x0 + 120, sq.x1 - 120, c / 5) + R(-14, 14), y = lerp(sq.y0 + 110, sq.y1 - 110, r / 3) + R(-14, 14); if (hypot(x - sq.x, y - sq.y) < 200 || (abs(x - mh.x) < mh.hw + 90 && abs(y - mh.y) < mh.hd + 80) || rnd() < 0.08) continue; const n = w.stalls.length, p = add({ kind: 'stall', x, y, hw: 46, hd: 28, a: R(-0.08, 0.08), top: 36, low: true, n }); add({ kind: 'awning', x, y, hw: 50, hd: 34, a: p.a, base: 84, top: 92, low: true, thin: true, soft: true, n }); w.stalls.push({ x, y, a: p.a, n }); }

    reserve(ch.x, ch.y, ch.hw + 20, ch.hd + 20); w.spots.church = { x: ch.x, y: ch.y + 350 }; place('by the church', ch.x, ch.y, 800);
    { const x = ch.x + 60, y = ch.y; add({ kind: 'nave', x, y, hw: 400, hd: 130, top: 290, roof: 'gable', rise: 170, climb: true }); for (const k of [-1, 1]) add({ kind: 'aisle', x, y: y + k * 178, hw: 380, hd: 50, a: k > 0 ? PI : 0, top: 130, roof: 'lean', rise: 70, climb: true }); add({ kind: 'transept', x: x + 170, y, hw: 290, hd: 92, a: PI / 2, top: 270, climb: true, roof: 'gable', rise: 130 });
      const T = x - 500; add({ kind: 'belltower', x: T, y, hw: 112, hd: 112, top: 700, climb: true }); add({ kind: 'spire', x: T, y, hw: 74, hd: 74, base: 700, top: 716, roof: 'hip', rise: 400, climb: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) add({ kind: 'pinnacle', x: T + a * 100, y: y + b * 100, hw: 12, hd: 12, base: 700, top: 760, climb: true });
      add({ kind: 'porch', x: x - 210, y: y + 262, hw: 46, hd: 34, a: PI / 2, top: 96, roof: 'gable', rise: 44, climb: true }); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) if (i !== 1 && i !== 4) add({ kind: 'buttress', x: x - 330 + i * 130, y: y + k * 240, hw: 12, hd: 16, top: 122, climb: true });
      scaffold(T - 112, y - 10, -1, 0, 170, 4, 112);
      for (let i = 0; i < 46; i++) { const gx = R(ch.x0 + 60, ch.x1 - 60), gy = pick([-1, 1]) * R(330, ch.hd - 40) + ch.y; if (abs(gx - ch.x) < 60 && gy > ch.y) continue; add({ kind: 'grave', x: gx, y: gy, hw: 12, hd: 4, a: PI / 2 + R(-0.15, 0.15), top: R(22, 34), low: true }); }
      for (const [dx, dy] of [[-0.86, -0.78], [0.86, -0.8], [0.88, 0.8], [-0.3, -0.86], [0.35, 0.86]]) { const tx = ch.x + dx * ch.hw, ty = ch.y + dy * ch.hd, h = R(130, 190); add({ kind: 'tree', x: tx, y: ty, hw: 12, round: true, top: h, climb: true }); w.trees.push({ x: tx, y: ty, r: 12, h, crown: R(70, 100), kind: 'yew', z: 0 }); }
      dress('paving', { x: ch.x - 150, y: ch.y + 335, hw: 26, hd: max(20, ch.hd - 330), a: 0 }); dress('green', { x: ch.x, y: ch.y, hw: ch.hw + 40, hd: ch.hd + 40, a: 0 }); }

    reserve(kp.x, kp.y, kp.hw + 20, kp.hd + 20); w.spots.keep = { x: kp.x, y: kp.y + 330 }; place('at the keep', kp.x, kp.y, 760); dress('paving', { x: kp.x, y: kp.y + 210, hw: kp.hw - 60, hd: kp.hd - 240, a: 0 });
    { const x = kp.x, y = kp.y - 170; add({ kind: 'keep', x, y, hw: 260, hd: 220, top: 620, climb: true }); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { add({ kind: 'turret', x: x + a * 250, y: y + b * 210, hw: 48, hd: 48, top: 730, climb: true }); } add({ kind: 'turretlet', x: x - 250, y: y - 210, hw: 30, hd: 30, base: 730, top: 770, roof: 'hip', rise: 110, climb: true }); dress('flag', { x: x + 250, y: y - 210, z: 730, h: 190, c: 0 });
      add({ kind: 'forehouse', x: x + 330, y: y + 40, hw: 70, hd: 130, top: 210, climb: true }); add({ kind: 'stair', x: x + 330, y: y + 330, hw: 34, hd: 158, a: PI, top: 0, roof: 'lean', rise: 210 });
      const ye = kp.y1 - 20; for (const k of [-1, 1]) { add({ kind: 'yardwall', x: x + k * (kp.hw / 2 + 70), y: ye, hw: kp.hw / 2 - 70, hd: 14, top: 120, climb: true }); add({ kind: 'yardwall', x: x + k * kp.hw, y: kp.y, hw: kp.hd - 20, hd: 14, a: PI / 2, top: 120, climb: true }); add({ kind: 'gatetower', x: x + k * 118, y: ye, hw: 44, hd: 44, top: 230, climb: true }); add({ kind: 'turret', x: x + k * kp.hw, y: ye, hw: 40, hd: 40, top: 200, climb: true }); add({ kind: 'turret', x: x + k * kp.hw, y: kp.y0 + 20, hw: 40, hd: 40, top: 200, climb: true }); }
      add({ kind: 'lintel', x, y: ye, hw: 74, hd: 26, base: 150, top: 214, climb: true }); add({ kind: 'yardwall', x, y: kp.y0 + 20, hw: kp.hw - 40, hd: 14, top: 120, climb: true });
      add({ kind: 'shed', x: x - kp.hw + 72, y: kp.y + 180, hw: 150, hd: 50, a: PI / 2, top: 74, roof: 'lean', rise: 40, climb: true }); hay(x - kp.hw + 190, kp.y + 250, 0.2, 52, 40, 52); add({ kind: 'well', x: x + 190, y: kp.y1 - 150, hw: 30, round: true, top: 34, low: true }); }

    reserve(bp.x, bp.y, bp.hw, bp.hd); w.spots.pit = { x: bp.x, y: bp.y }; place('at the bear pit', bp.x, bp.y, 620); dress('sand', { x: bp.x, y: bp.y, r: 372 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 2 * PI; if (i === 0 || i === 9) { for (const k of [-1, 1]) add({ kind: 'post', x: bp.x + cos(a) * 400, y: bp.y + sin(a) * 400 + k * 78, hw: 9, round: true, top: 210, climb: true }); add({ kind: 'beam', x: bp.x + cos(a) * 400, y: bp.y, hw: 92, hd: 9, a: PI / 2, base: 192, top: 206, low: true, thin: true, climb: true }); continue; } add({ kind: 'pitwall', x: bp.x + cos(a) * 370, y: bp.y + sin(a) * 370, hw: 66, hd: 12, a: a + PI / 2, top: 70, climb: true }); if (i % 2) { add({ kind: 'bench', x: bp.x + cos(a) * 415, y: bp.y + sin(a) * 415, hw: 60, hd: 22, a: a + PI / 2, top: 36, low: true }); add({ kind: 'bench', x: bp.x + cos(a) * 462, y: bp.y + sin(a) * 462, hw: 72, hd: 22, a: a + PI / 2, top: 66, climb: true }); } else if (i % 4 === 2) dress('flag', { x: bp.x + cos(a) * 470, y: bp.y + sin(a) * 470, z: 0, h: 260, c: i % 6 }); }
    for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { const x = bp.x + u * (bp.hw - 110), y = bp.y + v * (bp.hd - 90); if (u * v > 0) add({ kind: 'shed', x, y, hw: 90, hd: 55, a: v > 0 ? 0 : PI, top: 78, roof: 'lean', rise: 36, climb: true }); else hay(x, y, 0.4, 56, 46, 58); }

    const hall = take(add({ kind: 'hall', x: gh.x0 + 210, y: gh.y, hw: 300, hd: 150, a: PI / 2, top: 330, roof: 'gable', rise: 210, climb: true })); w.spots.hall = { x: hall.x - 330, y: hall.y }; place('by the guildhall', hall.x, hall.y, 420); add({ kind: 'turretlet', x: hall.x, y: hall.y, hw: 34, hd: 34, base: 490, top: 620, roof: 'hip', rise: 130, climb: true });
    scaffold(hall.x + 150, hall.y + 40, 1, 0, 200, 3, 110);

    yield;
    // ---- Alleys through the blocks, small courts where they meet, and houses with a way under them
    const ALLEY = ['Cat Alley', 'Needle Lane', 'Goose Passage', 'Pudding Yard', 'Lantern Alley', 'Ship Alley', 'Bell Yard', 'Turnagain Lane', 'Crooked Row', 'Dark Entry', 'Hook Alley', 'Plum Court'], arches = [], courts = []; let inns = 0;
    const sides = []; for (const e of edges.slice(0, edges.length - 4)) for (const k of [-1, 1]) sides.push([e, k]); const main = sides.length;
    for (let r = 0; r < RY.length - 1; r++) for (let c = 0; c < CX.length - 1; c++) {
      const b = block(c, r); if (SPECIAL.includes(c + ',' + r)) continue; const hallBlock = c === 3 && r === 3, inn = !hallBlock && inns < 4 && ((c === 0 && r === 3) || (c === 2 && r === 1) || (c === 3 && r === 4) || (c === 1 && r === 5)), M = { t: midH[c + ',' + r], b: midH[c + ',' + (r + 1)], l: midV[c + ',' + r], r: midV[c + 1 + ',' + r] };
      const k = rnd(), arms = inn || hallBlock ? ['t', 'b'] : k < 0.26 ? ['t', 'b'] : k < 0.48 ? ['l', 'r'] : k < 0.62 ? ['t', 'b', 'l'] : k < 0.76 ? ['t', 'b', 'r'] : k < 0.86 ? ['l', 'r', 't'] : ['l', 'r', 't', 'b'], name = ALLEY[(r * 5 + c) % ALLEY.length], width = R(60, 84);
      const C = node(inn ? (nodes[M.t].x + nodes[M.b].x) / 2 : b.x + (hallBlock ? 190 : R(-1, 1) * b.hw * 0.2), b.y + R(-1, 1) * b.hd * 0.2), P = nodes[C]; let kind = inn ? 'inn' : arms.length > 2 || rnd() < 0.35 ? pick(['well', 'tree', 'cross', 'garden', 'well', 'tree']) : null; if (hallBlock) kind = null;
      if (kind) { const hw = inn ? 178 : R(110, 160), hd = inn ? 210 : R(105, 150), z = reserve(P.x, P.y, hw, hd); courts.push({ x: P.x, y: P.y, hw: z.hw, hd: z.hd, kind, name, c, r }); if (inn) inns++; }
      for (const q of arms) {
        const m = nodes[M[q]], n = q === 't' || q === 'b' ? [0, q === 't' ? 1 : -1] : [q === 'l' ? 1 : -1, 0], through = inn ? q === 't' : rnd() < 0.36, o = edges.find((e) => e.a === M[q]) || edges.find((e) => e.b === M[q]); let to = M[q];
        if (through) { const deep = R(150, 200), d = o.w / 2 + deep + 60; to = node(m.x + n[0] * d, m.y + n[1] * d); const e = { a: M[q], b: to, w: width, name }; edges.push(e); road(e); arches.push({ m, n, deep, w: width, e, street: o }); }
        const e = { a: to, b: C, w: width, name }; edges.push(e); road(e); for (const s of [-1, 1]) sides.push([e, s, C]);
      }
      w.blocks.push({ c, r, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 });
    }

    yield;
    // ---- Houses
    const storeys = (k) => { let v = rnd(); for (let i = 0; i < k.floors.length; i++) if ((v -= k.floors[i]) < 0) return i + 1; return 2; };
    /* Puts up a house. o: x, y (its middle), out [x, y] (toward the street), wide (along it), deep, k (a KIND), floors, sty, end (gable to the street), flat, gap (half the width of a way under it), gallery. */
    const riders = [], ride = (h, p) => riders.push([h, p]); // what stands on a house or leans against it, and grows with it
    const raise = (o) => {
      const [ox, oy] = o.out, end = !!o.end, k = o.k, n = o.floors, sty = o.sty || pick(k.sty), a = end ? atan2(oy, ox) : atan2(-ox, oy), hw = (end ? o.deep : o.wide) / 2, hd = (end ? o.wide : o.deep) / 2, g = R(94, 101), fh = R(80, 91), eave = g + (n - 1) * fh, h = w.houses.length, seedling = (rnd() * 1e6) | 0;
      const flatTop = !!o.flat, rise = flatTop ? 0 : min(hd * R(0.8, 1.1), 165), roof = flatTop ? 'flat' : 'gable', jet = n > 1 && sty !== 'stone' && !o.gap && !o.gallery && rnd() < k.jet ? R(8, 11.5) : 0, steps = jet ? min(2, n - 1) : 0, lev = [], common = { kind: 'house', h, a, climb: true };
      const solid = [], body = (z0, z1, cut, level, last) => { lev.push({ z0, z1, cut }); solid.push(add({ ...common, x: o.x - (ox * cut) / 2, y: o.y - (oy * cut) / 2, hw: hw - (end ? cut / 2 : 0) + level * 0.2, hd: hd - (end ? 0 : cut / 2) + level * 0.2, /* a hair wider than the one below, so that a climber's claws pass on to it */ base: z0, top: z1, level, ...(last ? { roof, rise } : {}) })); };
      let along = 0; if (o.gap) { const leg = o.wide / 2 - o.gap; for (const s of [-1, 1]) { const d = s * (o.gap + leg / 2); add({ ...common, x: o.x - oy * d, y: o.y + ox * d, a: atan2(ox, -oy), hw: leg / 2, hd: o.deep / 2, top: g, level: 0 }); if (s > 0) along = d; } body(g - 2, eave, 0, 1, true); } else for (let i = 0; i <= steps; i++) body(i ? g + (i - 1) * fh : 0, i === steps ? eave : g + i * fh, (steps - i) * jet, i, i === steps);
      if (!o.gap && o.wide > 130) along = R(-0.28, 0.28) * o.wide; const fx = o.x + (ox * o.deep) / 2 - oy * along, fy = o.y + (oy * o.deep) / 2 + ox * along;
      const q = { h, x: o.x, y: o.y, a, hw, hd, c: cos(a), s: sin(a), end, floors: n, g, fh, eave, rise, roof, jet, lev, sty, tile: rnd() < k.tile, door: [fx + ox * 16, fy + oy * 16], doorT: end ? along : -along, out: [ox, oy], front: end ? 2 : 0, wide: o.wide, deep: o.deep, gap: o.gap || 0, leg: o.gap ? o.wide / 2 - o.gap : 0, shop: rnd() < k.shop && !o.gap && !o.gallery, forge: k === KIND.smith, hoist: !!k.hoist && n > 1, lean: (k.lean || 0) * R(0.3, 1) * (n > 1 ? 1 : 0.6), lit: rnd(), seed: seedling, solid, gallery: !!o.gallery };
      w.houses.push(q); if (!o.quiet) take(geo.part({ x: o.x, y: o.y, hw, hd, a }));
      if (!flatTop && rnd() < k.chimney) { const [cx, cy] = geo.at(q, hw * R(-0.62, 0.62), hd * 0.34 * (end && rnd() < 0.5 ? -1 : 1) * (end ? 1 : -1)); ride(q, add({ kind: 'chimney', x: cx, y: cy, hw: 13, hd: 13, a, base: eave, top: eave + rise + R(16, 44), climb: true })); }
      if (o.gallery) { const d = o.deep / 2 + 22.5; ride(q, add({ kind: 'gallery', x: o.x + ox * d, y: o.y + oy * d, hw: o.wide / 2 - 3, hd: 22, a: atan2(-ox, oy), base: g - 7, top: g, climb: true, thin: true })); if (o.steps) for (const s of [o.steps, -o.steps]) { const e = o.deep / 2 + 45 + 21, f = geo.part({ kind: 'ramp', x: o.x + ox * e - oy * s * (o.wide / 2 - 118), y: o.y + oy * e + ox * s * (o.wide / 2 - 118), hw: 20, hd: 112, a: atan2(oy * s, ox * s), base: 0, top: 0, roof: 'lean', rise: g, thin: true, foot: true }); if (RIM.some(([u, v]) => offStreet(...geo.at(f, u * f.hw, v * f.hd)) < 4)) continue; w.parts.push(f); ride(q, f); break; } }
      return q;
    };
    for (const o of arches) { // the houses over the alley mouths come first, and the row closes up against them
      const leg = R(48, 78), k = o.street.w > 200 ? KIND.rich : KIND.plain; for (let d = o.street.w / 2 + 8 + o.deep / 2; d < o.street.w / 2 + 70 + o.deep / 2; d += 10) { const x = o.m.x + o.n[0] * d, y = o.m.y + o.n[1] * d, wide = o.w + 8 + leg * 2, f = geo.part({ x, y, hw: wide / 2, hd: o.deep / 2, a: atan2(o.n[0], -o.n[1]) }); if (!fits(f, 1, 2, o.e)) continue; raise({ x, y, out: [-o.n[0], -o.n[1]], wide, deep: o.deep, k, floors: 2 + ((rnd() * 2.4) | 0), end: rnd() < 0.3, gap: o.w / 2 + 4 }); break; }
    }
    for (const t of courts) if (t.kind === 'inn') { // an inn: two long wings with galleries round a yard, stairs up to them
      place('in the inn yard', t.x, t.y, 260); dress('paving', { x: t.x, y: t.y, hw: t.hw - 8, hd: t.hd - 10, a: 0 }); for (const s of [-1, 1]) { const deep = 140, wide = 330, x = t.x + s * (t.hw + 3 + deep / 2), f = geo.part({ x, y: t.y, hw: deep / 2, hd: wide / 2 }); if (fits(f, 1, 2)) { const q = raise({ x, y: t.y, out: [-s, 0], wide, deep, k: KIND.plain, floors: 3, sty: 'plaster', gallery: true, steps: s }); q.tile = true; q.inn = s > 0; } }
      add({ kind: 'well', x: t.x + 72, y: t.y + 66, hw: 25, round: true, top: 32, low: true }); hay(t.x - 63, t.y + 110, 0, 25, 40, 54); add({ kind: 'barrel', x: t.x - 66, y: t.y - 60, hw: 14, round: true, top: 34, low: true });
    }
    const towers = [], district = (e, x, y, alley) => (y > 9350 && x < 10300 ? (e.name === 'the Quay' ? 'ware' : 'tan') : e.name === 'the Quay' ? 'ware' : alley ? (y < 2900 || y > 8800 || x < 7900 ? 'poor' : 'back') : e.w > 200 || e.name === 'Silver Lane' ? 'rich' : e.name === 'Smith Street' ? 'smith' : ['Wall Lane', 'Westwall', 'Eastwall', 'Rope Walk'].includes(e.name) ? 'poor' : 'plain');
    sides.sort((p, q) => q[0].w - p[0].w || 0);
    for (const [e, side, court] of sides) {
      yield;
      const A = nodes[e.a], B = nodes[e.b], L = hypot(B.x - A.x, B.y - A.y), tx = (B.x - A.x) / L, ty = (B.y - A.y) / L, nx = -ty * side, ny = tx * side, alley = court !== undefined; let t = 14, last = 0;
      while (t < L - 40) {
        const name = district(e, A.x + tx * t, A.y + ty * t, alley), k = KIND[name], w0 = R(...k.wide), d0 = R(...k.deep), tall = (name === 'rich' || name === 'ware') && rnd() < 0.16 && towers.every((q) => hypot(q[0] - A.x - tx * t, q[1] - A.y - ty * t) > 1050); let done = 0;
        for (const s of tall ? [0, 1, 0.75, 0.56] : [1, 0.75, 0.56]) {
          const wide = s ? max(92, w0 * s) : R(130, 160), deep = s ? max(100, d0 * (s < 0.6 ? 0.72 : 1)) : R(150, 175), back = e.w / 2 + R(4, alley ? 8 : 15), m = t + wide / 2, x = A.x + tx * m + nx * (back + deep / 2), y = A.y + ty * m + ny * (back + deep / 2), f = box(x, y, wide / 2, deep / 2, atan2(ty, tx)); if (!fits(f, 1.5, 3)) continue;
          if (!s) { const n = 5 + ((rnd() * 3) | 0); raise({ x, y, out: [-nx, -ny], wide, deep, k, floors: n, sty: 'stone', flat: true }).tower = true; towers.push([x, y]); last = n; const q = w.houses[w.houses.length - 1]; if (rnd() < 0.6) { ride(q, add({ kind: 'turretlet', x, y, hw: 44, hd: 44, base: q.eave, top: q.eave + 40, a: q.a, roof: 'hip', rise: 90, climb: true })); } else { dress('flag', { x, y, z: q.eave, h: 130, c: n }); ride(q, w.dress[w.dress.length - 1]); } }
          else { let n = storeys(k); if (n === last && rnd() < 0.6) n = clamp(n + (rnd() < 0.5 ? -1 : 1), 1, k.floors.length); if (wide < 104) n = min(n, 3); raise({ x, y, out: [-nx, -ny], wide, deep, k, floors: n, sty: n === 1 ? pick(['plaster', 'board', 'grey', 'sage']) : undefined, end: wide < deep * 1.25 && rnd() < k.end }); last = n; }
          done = wide; break;
        }
        t += done ? done + (rnd() < 0.05 ? R(56, 84) : rnd() < 0.2 ? R(6, 22) : 2) : 22;
      }
    }

    yield;
    // ---- Behind the street: wings, cottages, sheds against the walls, stacks, gardens and trees
    const free = (o, gap, off) => { const p = box(o.x, o.y, o.hw, o.round ? o.hw : o.hd, o.a || 0); return fits(p, gap, off === undefined ? 20 : off) ? p : null; }, small = (o, gap, off) => (free(o, gap, off) ? take(add(o)) : null);
    const fronts = w.houses.length; for (let i = 0; i < fronts; i++) { yield; const h = w.houses[i], [ox, oy] = h.out, bx = h.x - (ox * h.deep) / 2, by = h.y - (oy * h.deep) / 2; if (h.tower || h.gap) continue;
      if (rnd() < 0.4 && h.wide > 125) { const wd = R(84, min(150, h.wide * 0.62)), len = R(80, 170), s = rnd() < 0.5 ? -1 : 1, al = h.end ? 0 : (s * (h.wide - wd)) / 2, cx = bx - oy * al - (ox * (len + 3)) / 2, cy = by + ox * al - (oy * (len + 3)) / 2, f = geo.part({ x: cx, y: cy, hw: len / 2 - 1, hd: wd / 2, a: atan2(-oy, -ox) });
        if (fits(f, 1.5, 16)) { take(f); const n = max(1, h.floors - (h.end || rnd() < 0.5 ? 1 : 0)), lap = h.end ? 2 : h.deep / 2 - 4, hw = (len + lap) / 2, eave = n === h.floors ? h.eave - 3 : h.g + (n - 1) * h.fh, x = bx - oy * al - (ox * (len - lap)) / 2, y = by + ox * al - (oy * (len - lap)) / 2, a = atan2(-oy, -ox), rise = min((wd / 2) * R(0.8, 1), h.end ? 165 : h.eave + h.rise - eave - 6), p = add({ kind: 'house', h: h.h, x, y, a, hw, hd: wd / 2, top: eave, roof: 'gable', rise, climb: true, level: 0 }); w.wings.push({ h: h.h, x, y, a, c: cos(a), s: sin(a), hw, hd: wd / 2, end: true, floors: n, g: h.g, fh: h.fh, eave, rise, roof: 'gable', lap, sty: rnd() < 0.7 ? h.sty : 'board', tile: h.tile, seed: h.seed + 1, front: -1, lev: [{ z0: 0, z1: eave, cut: 0 }], lean: 0, solid: [p] }); continue; } }
      if (rnd() < 0.09) { const f = free({ x: bx - ox * 44, y: by - oy * 44, a: h.a, hw: 42, hd: 40 }, 3, 16); if (f) { take(f); hay(f.x, f.y, f.a, h.end ? 40 : 46, h.end ? 46 : 40, R(46, 62)); continue; } }
      if (rnd() < 0.55) { const hw = min(h.wide * 0.46, R(40, 80)), hd = R(24, 34), al = R(-1, 1) * (h.wide / 2 - hw), f = small({ kind: 'shed', x: bx - oy * al - ox * (hd + 1.8), y: by + ox * al - oy * (hd + 1.8), a: atan2(-ox, oy), hw, hd, top: R(48, 64), roof: 'lean', rise: R(18, 30), climb: true }, 1.2, 16); if (f && rnd() < 0.5) small({ kind: 'crates', x: f.x - oy * (hw + 20), y: f.y + ox * (hw + 20), a: f.a, hw: 17, hd: 17, top: 34, low: true }, 1, 16); }
    }
    const tree = (x, y, h, crown, kind, gap) => { const p = small({ kind: 'tree', x, y, hw: R(8, 13), round: true, top: h, climb: true }, gap === undefined ? 58 : gap); if (p) w.trees.push({ x, y, r: p.hw, h, crown, kind, z: 0 }); return p; };
    for (const t of courts) { if (t.kind === 'inn') continue; place('in ' + t.name, t.x, t.y, 230); const off = R(0, 6), cx = t.x + cos(off) * 62, cy = t.y + sin(off) * 62; dress(t.kind === 'garden' ? 'green' : 'paving', { x: t.x, y: t.y, hw: t.hw - 14, hd: t.hd - 14, a: 0 });
      const put = (o) => { const p = geo.part(o); if (offStreet(p.x, p.y) > p.r + 2) { w.parts.push(p); return p; } return null; };
      if (t.kind === 'well') { if (put({ kind: 'well', x: cx, y: cy, hw: 27, round: true, top: 33, low: true })) dress('paving', { x: cx, y: cy, hw: 44, hd: 44, a: 0 }); } else if (t.kind === 'cross') { if (put({ kind: 'cross', x: cx, y: cy, hw: 30, round: true, top: 13 })) add({ kind: 'crosspost', x: cx, y: cy, hw: 8, round: true, top: 120, climb: true }); } else { const h = R(140, 200); if (put({ kind: 'tree', x: cx, y: cy, hw: 13, round: true, top: h, climb: true })) w.trees.push({ x: cx, y: cy, r: 13, h, crown: R(80, 110), kind: 'oak', z: 0 }); }
      for (let i = 0; i < 5; i++) { const x = t.x + R(-1, 1) * (t.hw - 40), y = t.y + R(-1, 1) * (t.hd - 40); if (hypot(x - cx, y - cy) < 85 || offStreet(x, y) < 40) continue; if (i === 0) hay(x, y, R(0, 3), 40, 32, R(44, 54)); else if (i < 3) add({ kind: 'barrel', x, y, hw: 13, round: true, top: 32, low: true }); }
    }
    for (const { c, r } of w.blocks) { yield; const b = block(c, r), turn = R(-0.12, 0.12), tan = r === 5 && c < 2;
      const plot = (x, y, a) => { const hw = R(56, 110), hd = R(40, 70), p = free({ x, y, a, hw, hd }, 24, 14); if (!p) return false; take(p); dress('garden', { x, y, a, hw: hw - 6, hd: hd - 6, n: (rnd() * 4) | 0 }); for (const s of [-1, 1]) add({ kind: 'fence', x: x - p.s * s * hd, y: y + p.c * s * hd, a, hw, hd: 3, top: 40, low: true }); add({ kind: 'fence', x: x + p.c * hw, y: y + p.s * hw, a: a + PI / 2, hw: hd, hd: 3, top: 40, low: true }); return true; };
      for (let i = 0, g = 0, t = 0, n = 0; i < 24; i++) { const x = R(b.x0, b.x1), y = R(b.y0, b.y1); if (g < 1 && plot(x, y, turn)) g++; else if (t < 2 && tree(x, y, R(130, 240), R(65, 105), pick(['oak', 'fruit', 'oak']))) t++; else if (n < 2) { const p = free({ x, y, a: turn, hw: 48, hd: 38 }, 5); if (p) { take(p); hay(x, y, turn, 48, 38, R(44, 60)); n++; } } }
      if (tan) for (let i = 0; i < 90; i++) { const x = R(b.x0 - 40, b.x1 + 40), y = R(b.y0 - 40, b.y1 + 40), a = turn + (i % 3 ? 0 : PI / 2); if (i % 5 > 1) { if (small({ kind: 'vat', x, y, hw: R(24, 33), round: true, top: R(26, 34), low: true }, 16)) small({ kind: 'vat', x: x + 78, y: y + R(-8, 8), hw: R(24, 33), round: true, top: R(26, 34), low: true }, 8); } else { const p = free({ x, y, a, hw: 72, hd: 14 }, 22); if (p) { take(p); dress('hides', { x, y, a, hw: 66 }); add({ kind: 'beam', x, y, a, hw: 70, hd: 5, base: 92, top: 98, low: true, thin: true, climb: true }); } } }
      for (let i = 0; i < (tan ? 16 : 46); i++) { const x = R(b.x0, b.x1), y = R(b.y0, b.y1), k = tan ? KIND.tan : r === 0 || r === 5 ? KIND.poor : KIND.back, s = i < 20 ? 1 : 0.8, wide = R(...k.wide) * s, deep = R(...k.deep) * s, d = pick([0, 1, 2, 3]) * (PI / 2) + turn, out = [cos(d), sin(d)], f = box(x, y, wide / 2, deep / 2, d + PI / 2); if (fits(f, i < 20 ? 52 : 44, 24)) raise({ x, y, out, wide, deep, k, floors: storeys(k), end: rnd() < 0.5 }); }
      for (let i = 0; i < 70; i++) { const x = R(b.x0 - 60, b.x1 + 60), y = R(b.y0 - 60, b.y1 + 60), k = rnd(), a = turn + pick([0, 1, 2, 3]) * (PI / 2) + R(-0.1, 0.1);
        if (k < 0.2) { const p = free({ x, y, a, hw: R(34, 60), hd: R(30, 44) }, 26); if (p) { take(p); hay(x, y, a, p.hw, p.hd, R(42, 60)); } }
        else if (k < 0.36) { const p = small({ kind: 'crates', x, y, a, hw: 22, hd: 22, top: 36, low: true }, 26); if (p && rnd() < 0.5) add({ kind: 'crates', x, y, a: a + 0.3, hw: 15, hd: 15, base: 36, top: 66 }); }
        else if (k < 0.5) tree(x, y, R(120, 230), R(60, 100), pick(['oak', 'fruit', 'fruit', 'oak']));
        else if (k < 0.72) plot(x, y, a);
        else if (k < 0.86) small({ kind: 'logs', x, y, a, hw: R(28, 50), hd: 15, top: R(26, 38), low: true }, 26);
        else small({ kind: 'barrel', x, y, hw: 13, round: true, top: 32, low: true }, 14, 6); }
    }

    yield;
    // ---- The river front: the paved quay, jetties, cranes, moored cogs with a mast to climb, and the bridge with houses on it
    const bx = nodes[south].x, MOOR = [7300, 8700, 12100, 13500, 14900]; for (let x = WEST - 40; x < EAST + 30; x += 640) { const x1 = min(x + 640, EAST + 40); add({ kind: 'quaywall', x: (x + x1) / 2, y: 10840, hw: (x1 - x) / 2, hd: 42, base: -110, top: 3 }); }
    dress('paving', { x: (WEST + EAST) / 2, y: 10738, hw: (EAST - WEST) / 2 - 40, hd: 62, a: 0 });
    MOOR.forEach((x, i) => { const s = x + 190; add({ kind: 'jetty', x, y: 11075, hw: 200, hd: 44, a: PI / 2, base: -30, top: 3 }); add({ kind: 'ship', x: s, y: 11130, hw: 175, hd: 74, a: PI / 2, base: -70, top: 26, climb: true }); add({ kind: 'bow', x: s, y: 10935, hw: 24, hd: 40, a: PI / 2, base: -60, top: 40, climb: true }); add({ kind: 'castle', x: s, y: 11300, hw: 56, hd: 70, a: PI / 2, base: -60, top: 84, climb: true }); add({ kind: 'mast', x: s, y: 11110, hw: 9, round: true, base: 26, top: 470, climb: true }); add({ kind: 'nest', x: s, y: 11110, hw: 30, round: true, base: 380, top: 392, climb: true, thin: true }); add({ kind: 'beam', x: s, y: 11110, hw: 130, hd: 7, base: 300, top: 312, low: true, thin: true, climb: true, yard: true }); dress('rigging', { x: s, y: 11110, i });
      if (i % 2 === 0) { const cx = x - 130; add({ kind: 'crane', x: cx, y: 10770, hw: 34, hd: 34, top: 190, climb: true }); add({ kind: 'beam', x: cx + 6, y: 10838, hw: 118, hd: 9, a: PI / 2, base: 190, top: 206, low: true, thin: true, climb: true }); dress('crane', { x: cx, y: 10770, i }); }
      for (let j = 0; j < 7; j++) { const px = x + R(-330, 420), py = R(10710, 10790), v = rnd(); if (abs(px - x + 130) < 80 || abs(px - bx) < 260 || px < WEST + 90) continue; if (v < 0.4) small({ kind: 'barrel', x: px, y: py, hw: 14, round: true, top: 34, low: true }, 8, 24); else if (v < 0.8) { const p = small({ kind: 'crates', x: px, y: py, a: R(-0.2, 0.2), hw: 24, hd: 22, top: 40, low: true }, 8, 24); if (p && rnd() < 0.6) add({ kind: 'crates', x: px + 3, y: py, a: 0.2, hw: 17, hd: 16, base: 40, top: 72 }); } else small({ kind: 'sacks', x: px, y: py, a: R(0, 3), hw: 30, hd: 20, top: 26, low: true, soft: true }, 8, 24); } });
    add({ kind: 'bridge', x: bx, y: 11438, hw: 572, hd: 132, a: PI / 2, base: -30, top: 4 }); for (let i = 0; i < 4; i++) add({ kind: 'pier', x: bx, y: 11000 + i * 280, hw: 176, hd: 40, base: -196, top: -26 });
    for (const [y, fl, dp] of [[11080, 3, 190], [11460, 4, 230]]) { const q = raise({ x: bx, y, out: [0, -1], wide: 300, deep: dp, k: KIND.rich, floors: fl, sty: fl > 3 ? 'red' : 'plaster', end: false, gap: 82, quiet: true }); q.tile = true; }
    for (const [y0, y1] of [[10872, 10984], [11176, 11344], [11576, 11690]]) for (const k of [-1, 1]) add({ kind: 'rail', x: bx + k * 126, y: (y0 + y1) / 2, hw: (y1 - y0) / 2, hd: 6, a: PI / 2, base: 4, top: 40, low: true });
    for (const k of [-1, 1]) add({ kind: 'gatetower', x: bx + k * 105, y: 11760, hw: 52, hd: 66, top: 420, climb: true }); add({ kind: 'lintel', x: bx, y: 11760, hw: 54, hd: 44, base: 0, top: 330, climb: true, shut: true }); place('on the bridge', bx, 11400, 420); place('on the quay', 8000, 10800, 1500); place('on the quay', 13500, 10800, 1700); place('by the tanneries', 8300, 9900, 900); place('in Cheap Street', 7600, 6000, 700); place('in Cheap Street', 14000, 6000, 900); place('at the west gate', WEST, G.y, 420); place('at the north gate', N.x, NORTH, 420);

    yield;
    // ---- The farm outside the west gate
    const F = { x: 5480, y: 5480 }; w.spots.farm = { x: F.x + 170, y: F.y + 260 }; place('at the farm', F.x, F.y, 600); dress('field', { x: 5560, y: 4480, hw: 420, hd: 330, a: 0.05 });
    add({ kind: 'barn', x: F.x, y: F.y, hw: 170, hd: 100, top: 100, roof: 'gable', rise: 100, climb: true }); add({ kind: 'barn', x: F.x + 60, y: F.y - 360, hw: 230, hd: 110, top: 130, roof: 'gable', rise: 130, climb: true }); for (const [dx, dy] of [[-300, 120], [-320, 260]]) hay(F.x + dx, F.y + dy, 0, 46, 46, 80, { round: true });
    for (const [dx, dy, hw, a] of [[-430, -205, 325, PI / 2], [-190, -530, 240, 0]]) add({ kind: 'fence', x: F.x + dx, y: F.y + dy, hw, hd: 3, a, top: 44, low: true });
    { const x = 5560, y = 7150, z = w.ground(x, y); add({ kind: 'mill', x, y, hw: 74, round: true, base: z - 20, top: 300, climb: true }); add({ kind: 'cap', x, y, hw: 62, hd: 62, base: 300, top: 318, roof: 'hip', rise: 80, climb: true }); dress('sails', { x, y, z: 318, a: -0.35 }); reserve(x, y, 260, 260); place('by the mill', x, y, 400); }

    yield;
    // ---- Roofs: boards, washing and flags across the gaps, so that you can run from one end of the town to the other
    const tops = [...w.houses, ...w.wings], spots = cells(); for (const h of tops) { h.r = hypot(h.hw, h.hd); lay(spots, h, h.x - h.r - BOARD, h.y - h.r - BOARD, h.x + h.r + BOARD, h.y + h.r + BOARD); }
    const over = (x, y, z, a, b) => { for (const h of spots[ci(y, NY) * NX + ci(x, NX)]) { if (h === a || h === b) continue; const dx = x - h.x, dy = y - h.y, u = abs(dx * h.c + dy * h.s), v = abs(dy * h.c - dx * h.s); if (u < h.hw + 22 && v < h.hd + 22 && h.eave + (h.rise * max(0, h.hd - v)) / h.hd > z - 24) return true; } return false; }, used = new Map(), links = [], lead = new Map(), head = (h) => { let i = h; while (lead.has(i)) i = lead.get(i); return i; }, join = (a, b) => { const p = head(a), q = head(b); if (p === q) return false; lead.set(p, q); return true; };
    for (const h of tops) { yield; const edge = []; if (h.roof === 'gable') { for (const s of [-1, 1]) edge.push([s * h.hw, 0, s, 0, h.eave + h.rise]); for (const s of [-1, 1]) for (const u of [-0.5, 0, 0.5]) edge.push([u * h.hw, s * h.hd, 0, s, h.eave]); } else for (const s of [-1, 1]) edge.push([0, s * h.hd, 0, s, h.eave], [s * h.hw, 0, s, 0, h.eave]);
      for (const [u, v, nu, nv, z] of edge) { const x = h.x + u * h.c - v * h.s, y = h.y + u * h.s + v * h.c, dx = nu * h.c - nv * h.s, dy = nu * h.s + nv * h.c; let best = null;
        for (const o of spots[ci(y, NY) * NX + ci(x, NX)]) { if (o === h || o.h === h.h) continue; const ox = x - o.x, oy = y - o.y, pu = ox * o.c + oy * o.s, pv = oy * o.c - ox * o.s, du = dx * o.c + dy * o.s, dv = dy * o.c - dx * o.s; // straight out from the edge until it meets the other roof's edge
          if (ox * ox + oy * oy > (o.r + BOARD) * (o.r + BOARD) || ox * dx + oy * dy > o.r) continue; const long = abs(dv) > 0.93; if (!long && abs(du) < 0.93) continue; const p = long ? pv : pu, d = long ? dv : du, lim = long ? o.hd : o.hw, q = long ? pu : pv, e = long ? du : dv, ql = long ? o.hw : o.hd, g = (-sign(d) * lim - p) / d, at = q + e * g; if (g > -14 && g < 34 && abs(at) < ql) join(h.h, o.h); if (g < 34 || g > BOARD || (best && g > best.g) || abs(at) > (long || o.roof !== 'gable' ? ql - 18 : 13)) continue; best = { o, g, z: long || o.roof === 'flat' ? o.eave : o.eave + o.rise * (1 - abs(at) / ql) }; }
        if (best && abs(best.z - z) < best.g * 0.55 && min(z, best.z) > 92) links.push({ a: h, b: best.o, x, y, dx, dy, g: best.g, z0: z, z1: best.z }); } }
    links.sort((p, q) => ((p.a.seed * 31 + (p.x | 0)) % 997) - ((q.a.seed * 31 + (q.x | 0)) % 997)); w.boards = [];
    /* A board must not shut a third roof (or shed) that it only passes. A climber is 34 wide and needs 50 of height where he comes to stand, 23 in from the edge.
     * piece: the longest free piece of one side of h (0, 1 the ends, 2, 3 the long sides), as it is, with the boards already laid beside it, or with a board b there as well. A sloping board is in the way from its lower end up, all along. */
    const WAY = 56, laid = [], crosses = (b, x, y, z) => { const u = (x - b.x) * b.dx + (y - b.y) * b.dy; return abs((y - b.y) * b.dx - (x - b.x) * b.dy) < b.hw + 17 && u > -17 && u < b.g + 17 && min(b.z0, b.z1) < z; }, sheds = w.parts.filter((p) => p.kind === 'shed').map((p) => ({ x: p.x, y: p.y, c: p.c, s: p.s, r: p.r, hw: p.hw, hd: p.hd, eave: p.top + p.rise, rise: 0 }));
    const piece = (h, k, on) => { const long = k < 2 ? h.hd : h.hw, d = (k % 2 ? -1 : 1) * ((k < 2 ? h.hw : h.hd) + 18); let from = null, best = 0;
      for (let t = -long; t <= long; t += 4) { const [x, y] = k < 2 ? geo.at(h, d, t) : geo.at(h, t, d), z = h.eave + h.rise * (k < 2 ? 1 - abs(t) / long : min(1, 23 / h.hd)) + 54;
        const shut = on.some((b) => crosses(b, x, y, z)) || spots[ci(y, NY) * NX + ci(x, NX)].some((o) => { if (o === h) return false; const [p, q] = geo.local(o, x, y); return abs(p) < o.hw + 17 && abs(q) < o.hd + 17; });
        if (shut) from = null; else { if (from === null) from = t; best = max(best, min(long, t + 17) - max(-long, from - 17)); } } return best; };
    const shuts = (l, s, hw) => { const b = { ...l, x: l.x - l.dy * s, y: l.y + l.dx * s, hw }, old = laid.filter((q) => hypot(q.x - b.x, q.y - b.y) < 3 * BOARD), all = [...old, b], mx = b.x + (l.dx * l.g) / 2, my = b.y + (l.dy * l.g) / 2, by = (h) => h !== l.a && h !== l.b && hypot(h.x - mx, h.y - my) < h.r + l.g / 2 + 40 && [0, 1, 2, 3].some((k) => piece(h, k, all) < WAY && piece(h, k, old) >= WAY); return spots[ci(my, NY) * NX + ci(mx, NX)].some(by) || sheds.some(by); };
    /* Can it lie s further along: both ends on an eave, away from the corners, and nothing in its way? */
    const lies = (l, s) => [[l.a, 0], [l.b, l.g]].every(([h, g]) => { const [u, v] = geo.local(h, l.x + l.dx * g - l.dy * s, l.y + l.dy * g + l.dx * s); return abs(abs(v) - h.hd) < 3 ? abs(u) < h.hw - 18 : h.roof === 'flat' && abs(v) < h.hd - 18; }) && ![0.2, 0.5, 0.8].some((t) => over(l.x + l.dx * l.g * t - l.dy * s, l.y + l.dy * l.g * t + l.dx * s, lerp(l.z0, l.z1, t), l.a, l.b));
    for (const l of links) { yield; const n = max(used.get(l.a.h) || 0, used.get(l.b.h) || 0), mx = l.x + (l.dx * l.g) / 2, my = l.y + (l.dy * l.g) / 2, wide = offStreet(mx, my) < -50, z = min(l.z0, l.z1), at = (t) => [l.x + l.dx * l.g * t, l.y + l.dy * l.g * t, lerp(l.z0, l.z1, t)]; if (n > 2 || (wide && z < 150) || w.boards.some((q) => hypot(q.x - mx, q.y - my) < 70) || [0.2, 0.5, 0.8].some((t) => over(...at(t), l.a, l.b))) continue; if (!join(l.a.h, l.b.h) && rnd() < 0.86) continue;
      used.set(l.a.h, n + 1); used.set(l.b.h, n + 1); const board = !(wide && l.g > 230 && rnd() < 0.5); w.boards.push({ x: mx, y: my });
      if (!board || rnd() < 0.2) { l.cloth = [wide ? 'flags' : 'wash', (rnd() * 1000) | 0]; if (!board || rnd() < 0.5) continue; }
      l.hw = R(11, 16); }
    yield; grow(w, links, riders); yield;
    for (const l of links) { yield; const mx = l.x + (l.dx * l.g) / 2, my = l.y + (l.dy * l.g) / 2, dz = l.z1 - l.z0, up = dz >= 0 ? 1 : -1, low = min(l.z0, l.z1), hw = l.hw; if (l.cloth) dress(l.cloth[0], { x: l.x, y: l.y, z0: l.z0 - 16, dx: l.dx, dy: l.dy, g: l.g, z1: l.z1 - 16, n: l.cloth[1] });
      if (!hw || [0.2, 0.5, 0.8].some((t) => over(l.x + l.dx * l.g * t, l.y + l.dy * l.g * t, lerp(l.z0, l.z1, t), l.a, l.b))) continue; const off = shuts(l, 0, hw) ? [12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 72, -72].find((s) => lies(l, s) && !shuts(l, s, hw)) : 0; if (off === undefined) continue; laid.push({ ...l, x: l.x - l.dy * off, y: l.y + l.dx * off }); // it slides along both eaves, or is not laid
      add({ kind: 'plank', x: mx - l.dy * off, y: my + l.dx * off, a: atan2(-l.dx * up, l.dy * up), hw, hd: l.g / 2 + 1, base: low - 4, top: low + 1.5, roof: abs(dz) > 3 ? 'lean' : 'flat', rise: abs(dz) > 3 ? abs(dz) : 0, low: true, thin: true }); }
    // How much of every wall is covered by a neighbour, so that nothing is drawn where nobody can see it
    const probe = (h, u, v) => { const x = h.x + u * h.c - v * h.s, y = h.y + u * h.s + v * h.c; let t = 0; for (const o of spots[ci(y, NY) * NX + ci(x, NX)]) { if (o === h || o.eave <= t) continue; const dx = x - o.x, dy = y - o.y; if (dx * dx + dy * dy > o.r * o.r + 60 * o.r) continue; const a = abs(dx * o.c + dy * o.s), b = abs(dy * o.c - dx * o.s); if (a < o.hw + 1 && b < o.hd + 1) t = max(t, o.eave); } return t; };
    yield; for (const h of tops) h.hid = [0, 1, 2, 3].map((k) => { const f = k < 2, s = k % 2 ? -1 : 1; return h.gap && k !== h.front && k !== (h.front ^ 1) ? 0 : [0, -0.8, 0.8].reduce((v, t) => (v <= 0 ? 0 : min(v, f ? probe(h, t * h.hw, s * (h.hd + 9)) : probe(h, s * (h.hw + 9), t * h.hd))), 1e9); });
    for (const t of towers) for (let i = 0, n = 0; i < 12 && n < 1; i++) { const a = R(0, 2 * PI), p = free({ x: t[0] + cos(a) * 140, y: t[1] + sin(a) * 140, a, hw: 46, hd: 38 }, 3, 6); if (p) { take(p); hay(p.x, p.y, a, 46, 38, 60); n++; } }
    w.houses.forEach((h, i) => { if (i % 5 === 0 && h.y < QUAY && offStreet(h.door[0], h.door[1]) > -40) w.lamps.push({ x: h.door[0] + h.out[1] * 34, y: h.door[1] - h.out[0] * 34, z: 82, r: 300 }); });

    yield;
    // ---- The wood
    place('by the pond', POND.x, POND.y, 700); place('in the clearing', CLEAR.x, CLEAR.y, 640); w.spots.clearing = { x: CLEAR.x, y: CLEAR.y };
    const grid = new Map(), key = (x, y) => ((x / 110) | 0) * 1000 + ((y / 110) | 0);
    for (let i = 0; i < 9000 && w.trees.length < 1750; i++) {
      if (!(i & 63)) yield;
      const x = R(60, WOOD), y = R(60, QUAY - 120), edge = smooth(WOOD, WOOD - 900, x); if (rnd() > 0.25 + 0.75 * edge || hypot(x - CLEAR.x, y - CLEAR.y) < CLEAR.r || hypot(x - POND.x, y - POND.y) < POND.r + 50 || abs(x - streamX(y)) < 130 || offStreet(x, y) < 40 || hypot(x - F.x, y - F.y + 100) < 640 || (x > 5080 && y < 4900 && y > 4100)) continue;
      let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) { const q = grid.get(key(x + a * 110, y + b * 110)); if (q && hypot(q[0] - x, q[1] - y) < 105) ok = false; } if (!ok) continue; grid.set(key(x, y), [x, y]);
      const z = w.ground(x, y), v = rnd(), pine = v < 0.35, birch = v > 0.86, h = pine ? R(320, 520) : R(190, 380), r = pine ? R(9, 14) : birch ? R(7, 10) : R(11, 22), crown = pine ? R(60, 90) : birch ? R(60, 85) : R(80, 150); add({ kind: 'tree', x, y, hw: r, round: true, base: z - 20, top: z + h, climb: true }); w.trees.push({ x, y, r, h, crown, kind: pine ? 'pine' : birch ? 'birch' : 'oak', z });
    }
    for (let i = 0; i < 260; i++) { const x = R(80, WOOD), y = R(80, QUAY - 150); if (offStreet(x, y) < 50 || hypot(x - CLEAR.x, y - CLEAR.y) < CLEAR.r - 60 || abs(x - streamX(y)) < 110 || hypot(x - POND.x, y - POND.y) < POND.r) continue; w.hides.push({ x, y, r: R(40, 66), kind: 'bush' }); }
    for (let i = 0; i < 40; i++) { const x = R(100, WOOD), y = R(100, QUAY - 200), z = w.ground(x, y); if (offStreet(x, y) < 60) continue; const r = R(22, 60); add({ kind: 'rock', x, y, hw: r, round: true, base: z - 30, top: z + r * R(0.5, 1), climb: true }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * PI; add({ kind: 'stone', x: CLEAR.x + cos(a) * 330, y: CLEAR.y + sin(a) * 330, hw: 22, hd: 13, a: a + PI / 2, base: -10, top: w.ground(CLEAR.x + cos(a) * 330, CLEAR.y + sin(a) * 330) + R(90, 130), climb: true }); }

    w.spots.start = { x: nodes[id(1, 3)].x, y: nodes[id(1, 3)].y, a: 0 }; w.spots.gate = { x: G.x, y: G.y }; w.spots.north = { x: N.x, y: N.y };
    yield; if (WW.dressWood) WW.dressWood(w); yield; village(w); yield;
    /* Light in the market, where the watch wants to see who comes: an iron basket with a fire in it beside the first stall on the side of the west gate, another in the middle, at the stall next to the cross, and a lantern at a post of the weigh house, over against the stalls. */
    const row = w.stalls.filter((q) => abs(q.y - (sq.y - 160)) < 60).sort((p, q) => p.x - q.x), next = row.find((q) => q.x > sq.x), fires = [[row[0].x - 58, row[0].y], [next.x + 58, next.y]].map(([x, y]) => { add({ kind: 'basket', x, y, hw: 9, round: true, top: 52, low: true }); return { x, y, z: 54, r: 520, fire: true }; }).concat({ x: mh.x - 172, y: mh.y - 76 - 22, z: 82, r: 340, on: [mh.x - 172, mh.y - 76 - 8] });
    geo.use(w); yield; w.lamps = w.lamps.filter((l) => geo.clear(l.x, l.y, 3, 0, 80)).concat(fires);
    const bars = yield* allLedges(w); if (bars.size) { const was = w.parts; w.parts = was.filter((p) => !bars.has(p)); for (const h of w.hides) if (h.part !== undefined) h.part = w.parts.indexOf(was[h.part]); for (const p of w.parts) delete p.ledges; geo.use(w); yield; yield* allLedges(w); } yield* hiding(w); for (const f of [steward, alley, yards, washing, evening, neighbour, lofts, crowns, trade, passages, deep]) { yield; f(w); } yield; if (w.narrowed) { for (const h of w.narrowed) for (const p of h.solid) delete p.ledges; ledges(w, w.narrowed); for (const h of w.narrowed) for (const p of h.solid) for (const l of p.ledges || []) if (h.hid[l.f ^ 2] > l.z) h.hid[l.f ^ 2] = 0; /* it shows now */ delete w.narrowed; } return w;
  };

  // ---- Rooms
  /* Walls with a door in front and one behind, a lid that carries the roof, and what stands inside. All of them ordinary parts. */
  function enclose(w, add, h, id, I = INSIDE[id]) {
    const F = I.floor || 0, O = I.over === undefined ? OVER : I.over, T = THICK / 2, at = (u, v) => geo.at(h, u, v), part = (kind, u, v, hw, hd, base, top, o) => { const [x, y] = at(u, v); return add(Object.assign({ kind, x, y, hw, hd, a: h.a, base: F + base, top: F + top, room: id }, o)); }, doors = [], ways = [];
    for (const k of [1, -1]) {
      const v = k * (I.hd + T), d = I.doors.find((q) => q[1] === k); if (!d) { h.solid.push(part('roomwall', 0, v, I.hw, T, 0, LID)); continue; }
      const [u, , wide, sill, kind] = d, l = u - wide / 2, r = u + wide / 2, [x, y] = at(u, v), door = { x, y, a: atan2(k * h.c, -k * h.s), w: wide, open: true }; h.solid.push(part('roomwall', (l - I.hw) / 2, v, (l + I.hw) / 2, T, 0, LID), part('roomwall', (r + I.hw) / 2, v, (I.hw - r) / 2, T, 0, LID)); part('roomlintel', u, v, wide / 2, T, HEAD + (sill || 0), LID, { thin: true }); if (sill) { part('roomsill', u, v, wide / 2, T, 0, sill, { low: true, thin: true }); door.window = true; } if (!kind) doors.push(door); ways.push({ x, y, z: F + (sill || 0), a: door.a, w: wide, h: HEAD, kind: kind || (sill ? 'shutter' : 'door') });
    }
    for (const k of [-1, 1]) h.solid.push(part('roomwall', k * (I.hw + T), 0, T, I.hd + THICK, 0, LID)); h.solid.push(part('roomroof', 0, 0, h.hw + O, h.hd + O, LID, LID + 8, { roof: 'gable', rise: I.rise, lid: true, h: h.h }));
    for (const [kind, u, v, hw, hd, top] of I.put) part(kind, u, v, hw, hd, 0, top, { low: top < 40, soft: kind === 'bed', round: kind === 'barrel' || kind === 'stool', face: -sign(u) });
    h.inside = Object.assign({ lid: LID, head: HEAD }, I, { floor: F, over: O }); const room = { id, kind: id, name: I.name, x: h.x, y: h.y, a: h.a, hw: I.hw, hd: I.hd, floor: F, ceil: F + LID, doors, ways, lamps: I.lamps.map(([u, v, z, r]) => { const [x, y] = at(u, v); return { x, y, z: F + z, r }; }) }; for (const k of ['dark', 'cover', 'seat']) if (I[k]) { const [x, y] = at(...I[k]); room[k] = { x, y, z: F }; } w.rooms.push(room); return room;
  }
  /* Takes parts out of the town and puts others in at the end. Whatever remembers a part by its number (`part`) gets its new one. */
  const swap = (w, gone, made) => { change(w, gone, made); geo.use(w); }, change = (w, gone, made) => { const { home, neighbour } = w.spots, who = [...w.hides, home && home.table, ...((neighbour && neighbour.things) || [])].filter((q) => q && q.part !== undefined), kept = who.map((q) => w.parts[q.part]); w.parts = w.parts.filter((p) => !gone.has(p)).concat(made); who.forEach((q, i) => { q.part = w.parts.indexOf(kept[i]); }); };
  /* A room of its own in the yard behind a house, on the ground, with mud walls, u and v measured from that house. */
  function hut(w, add, h, id, ku, kv, list) { // list: houses, or wings for a shed that nobody lives in or perches on
    const at = (u, v) => geo.at(h, u, v), [x, y] = at(ku, kv), K = INSIDE[id], hw = K.hw + THICK, hd = K.hd + THICK, du = K.doors[0][0], k = { h: w.houses.length, x, y, a: h.a, hw, hd, c: h.c, s: h.s, r: hypot(hw, hd), end: false, floors: 1, g: LID, fh: 80, eave: LID, rise: K.rise, roof: 'gable', jet: 0, lev: [{ z0: 0, z1: LID, cut: 0 }], sty: 'mud', tile: false, door: at(ku + du, kv + hd + 16), doorT: du, out: h.out, front: 0, wide: 2 * hw, deep: 2 * hd, gap: 0, leg: 0, shop: false, forge: false, hoist: false, lean: 0, lit: 1, seed: h.seed + (id === 'kitchen' ? 1 : 2), solid: [], gallery: false, hid: [0, 0, 0, 0], held: [0, 0, 0, 0], room: id }; (list || w.houses).push(k); enclose(w, add, k, id); return k;
  }
  /* The steward's house in Fish Street, two houses' lengths from the end of Lantern Alley: below, the store with the blue hoods, which stays shut; above it their room, with a broad window on the street
   * and a stair down into the yard; and across the yard the cold kitchen. It takes the place of a house that stands in the one town the game is played in, runs after everything else and throws no dice, so nothing else moves. */
  const STEWARD = { seed: 7, house: 845, kitchen: [-108, -304], stair: 72, wide: 26, landing: [-46, 30] };
  function steward(w) {
    const Q = STEWARD; if (w.seed !== Q.seed) return w; const h = w.houses[Q.house], F = INSIDE.steward.floor, made = [], add = (o) => { const p = geo.part(o); made.push(p); return p; }, at = (u, v) => geo.at(h, u, v), [store] = h.solid;
    // The old upper floor goes, and so do the fences of the garden and the shed that shut the yard off from the street
    const gone = new Set(h.solid.slice(1)); for (const p of w.parts) { const [u, v] = geo.local(h, p.x, p.y); if ((p.kind === 'fence' && u > -200 && u < 0 && v > -410 && v < -270) || (p.kind === 'shed' && hypot(u - 155, v + 57) < 9)) gone.add(p); } w.dress = w.dress.filter((d) => d.k !== 'garden' || hypot(...geo.local(h, d.x, d.y).map((q, i) => q - [-102, -339][i])) > 9);
    const was = h.eave, cut = h.lev[0].cut; h.g = F; h.fh = LID + 8; h.eave = F + h.fh; h.rise = INSIDE.steward.rise; h.lev = [{ z0: 0, z1: F, cut }, { z0: F, z1: h.eave, cut: 0 }]; h.upper = 'steward';
    store.top = F - 10; geo.turn(store); h.solid = [store, add({ kind: 'house', h: h.h, x: h.x, y: h.y, a: h.a, hw: h.hw, hd: h.hd, base: F - 10, top: F, climb: true, level: 1 })];
    const room = enclose(w, add, h, 'steward'), [front] = h.solid.slice(2), side = h.solid[h.solid.length - 2]; front.ledges = [{ f: 2, z: F + 22, a: -front.hw, b: front.hw, out: 5 }]; side.ledges = [F + 22, h.eave - 6].map((z) => ({ f: 0, z, a: -side.hd, b: side.hd, out: 5 }));
    // The stair along the back wall: a landing before the door, then down past the corner of the house
    const B = -h.hd - Q.wide, [lu, lw] = Q.landing, put = (kind, u, v, o) => { const [x, y] = at(u, v); return add(Object.assign({ kind, x, y, a: h.a }, o)); }; put('landing', lu, B, { hw: lw, hd: Q.wide, top: F, climb: true }); put('steps', lu + lw + Q.stair, B, { hw: Q.wide, hd: Q.stair, a: h.a + PI / 2, top: 0, roof: 'lean', rise: F, climb: true }); room.doors[1].way = [at(lu + lw + 2 * Q.stair + 26, B), at(lu, B)];
    // The chimney goes up with the roof. A board that rested on the old eave is laid anew, but one across the yard would hang in the way on the stair
    const own = (p, s, z) => { const [u, v] = geo.local(h, ...geo.at(p, 0, s * p.hd)); return abs(u) < h.hw + 4 && abs(v) < h.hd + 4 && abs(z - was) < 8 ? v : 0; };
    for (const p of w.parts) if (p.kind === 'chimney' && own(p, 1, p.base)) { p.base = h.eave; p.top += h.eave - was; geo.turn(p); } else if (p.kind === 'plank') { const low = own(p, -1, p.top), high = own(p, 1, p.top + p.rise), here = h.eave + 1.5, there = p.top + (low ? p.rise : 0); if (low + high < 0) gone.add(p); if (low + high <= 0) continue; if (here > there === low > 0) p.a += PI; Object.assign(p, { top: min(here, there), base: min(here, there) - 5.5, rise: abs(here - there), roof: 'lean' }); geo.turn(p); }
    // The kitchen stands by itself, for fear of fire
    const [ku, kv] = Q.kitchen, { hd } = hut(w, add, h, 'kitchen', ku, kv), du = INSIDE.kitchen.doors[0][0];
    const spot = (u, v) => { const [x, y] = at(u, v); return { x, y, a: atan2(-h.out[1], -h.out[0]) }; }; w.spots.steward = spot(INSIDE.steward.doors[0][0], h.hd + 62); w.spots.kitchen = spot(ku + du + 10, kv + hd + 50); w.places.push({ name: 'at the steward’s house', x: h.x, y: h.y, r: 190 });
    swap(w, gone, made);
    const next = [...w.houses, ...w.wings].filter((q) => q !== h && !q.room && hypot(q.x - h.x, q.y - h.y) < 420); for (const q of next) for (const p of q.solid) delete p.ledges; ledges(w, next); return w; // the neighbours have other room to climb now
  }

  /* The clerk's room over the way into an alley, and four ordinary houses that lie between the places of the chain. Each is the upper floor of a house of two storeys that stands there anyway; below, whoever lives there goes on living behind a shut door, so nobody's door or name changes.
   * The roof stays as high as it was, the floor lies so far under it that the room fits. A door at the back with a stair down into the yard, and a broad window on the street, where the wolf gets in. stair: where the landing lies along the back wall, half its length, which way the stair goes down (1 or -1 along the wall, 0 straight out), and how steep it is if the yard is short. shut: what stood in the way of it. */
  /* Over the cupboard a cloth hangs from a rod: nobody at the door looks into the corner behind it. Thin, and not of the room, so that the camera is not held up by it as by a wall. */
  const curtain = (add, made, id) => { const box = made.find((p) => p.kind === 'press' && p.room === id), flat = box.hw > box.hd; add({ kind: 'curtain', x: box.x, y: box.y, a: box.a, hw: flat ? box.hw : 1.5, hd: flat ? 1.5 : box.hd, base: box.top, top: box.base + 88, thin: true }); };
  const LOFTS = { seed: 7, slope: 0.58, wide: 26, clerk: { house: 6, stair: [61, 37, 1], shut: 'shed' }, weaver: { house: 507, stair: [-67, 26, 0, 0.7] }, cooper: { house: 719, stair: [-42, 26, 0] }, widow: { house: 704, stair: [-24, 26, 0, 0.7], shut: 'shed' }, carder: { house: 1162, stair: [98, 26, -1, 0.72], shut: 'shed' } };
  function lofts(w) {
    const Q = LOFTS; if (w.seed !== Q.seed) return w; const made = [], gone = new Set(), add = (o) => { const p = geo.part(o); made.push(p); return p; }, done = [];
    for (const id of ['clerk', 'weaver', 'cooper', 'widow', 'carder']) {
      const q = Q[id], h = w.houses[q.house], at = (u, v) => geo.at(h, u, v), F = h.eave - LID - 8, [lu, lw, along, steep] = q.stair, B = -h.hd - Q.wide, half = F / (steep || Q.slope) / 2, old = w.parts.filter((p) => p.kind === 'house' && p.h === h.h);
      // What is below stays, as high as the floor; the upper storey and a wing against the back wall go
      const wings = w.wings.filter((o) => o.h === h.h), wing = new Set(wings.flatMap((o) => o.solid)); w.wings = w.wings.filter((o) => o.h !== h.h); const under = h.gap ? old.filter((p) => !h.solid.includes(p)) : [h.solid[0]]; for (const p of old) if (!under.includes(p) || wing.has(p)) gone.add(p);
      for (const p of under) { delete p.ledges; Object.assign(p, { top: F - 10, roof: 'flat', rise: 0 }); geo.turn(p); } const cut = h.lev[0].cut; h.lev = [{ z0: 0, z1: F, cut }, { z0: F, z1: h.eave, cut: 0 }]; h.g = F; h.fh = LID + 8; h.lean = 0; h.upper = id;
      h.solid = [...under, add({ kind: 'house', h: h.h, x: h.x, y: h.y, a: h.a, hw: h.hw, hd: h.hd, base: F - 10, top: F, climb: true, level: 1 })]; const from = h.solid.length, room = enclose(w, add, h, id, { ...INSIDE[id], floor: F, over: 0, hw: h.hw - THICK, hd: h.hd - THICK, rise: h.rise });
      for (const p of h.solid.slice(from)) if (p.kind === 'roomwall') { const [u, v] = geo.local(h, p.x, p.y), f = abs(v) > h.hd - THICK ? (v > 0 ? 2 : 3) : u > 0 ? 0 : 1; if (f !== 3) p.ledges = [F + 16, h.eave - 6].map((z) => ({ f, z, a: f < 2 ? -p.hd : -p.hw, b: f < 2 ? p.hd : p.hw, out: 5 })); }
      const put = (kind, u, v, o) => { const [x, y] = at(u, v); return add(Object.assign({ kind, x, y, a: h.a }, o)); }, su = lu + along * (lw + half), sv = along ? B : B - Q.wide - half; put('landing', lu, B, { hw: lw, hd: Q.wide, base: h.gap ? F - 8 : 0, top: F, climb: true }); put('steps', su, sv, { hw: Q.wide, hd: half, a: h.a + (along * PI) / 2, top: 0, roof: 'lean', rise: F, climb: true });
      curtain(add, made, id);
      const out = half + 40; room.doors.find((d) => !d.window).way = [along ? at(su + along * out, sv) : at(su, sv - out), at(lu, B)];
      if (q.shut) for (const p of w.parts) if (p.kind === q.shut || p.kind === 'crates') { const [u, v] = geo.local(h, p.x, p.y); if (abs(u - su) < p.hw + (along ? half : Q.wide) + 34 && abs(v - sv) < p.hd + (along ? Q.wide : half) + 34) gone.add(p); }
      w.places.push({ name: 'at ' + INSIDE[id].name.replace('room', 'house'), x: h.x, y: h.y, r: 150 }); done.push(h);
    }
    swap(w, gone, made);
    // Where one stands at the foot of the stair and looks up it
    for (const h of done) { const [[x, y], [lx, ly]] = w.rooms.find((r) => r.id === h.upper).doors.find((d) => d.way).way, a = atan2(ly - y, lx - x), [sx, sy] = [[-18, 0], [-10, 30], [-10, -30], [0, 45], [0, -45], [-40, 0], [6, 0]].map(([f, l]) => [x + cos(a) * f - sin(a) * l, y + sin(a) * f + cos(a) * l]).find(([q, r]) => geo.clear(q, r, 34, 0, 90) && geo.free(q, r)) || [x, y]; w.spots[h.upper] = { x: sx, y: sy, a: atan2(ly - sy, lx - sx) }; }
    const next = [...w.houses, ...w.wings].filter((q) => !q.room && !q.upper && done.some((h) => hypot(q.x - h.x, q.y - h.y) < 420)); for (const q of next) for (const p of q.solid) delete p.ledges; ledges(w, next); return w;
  }

  /* Trees to hide in: all that stand in the town and in the churchyard, and the nearest ones along the village street, the roads and the river. Pines and the willow have no crown for it, and near the old oaks one shall see along the branches.
   * Each gets three boughs at the top of its trunk, the first two toward the nearest roofs, and a crown wide enough for him to lie in. most: how many trees, wide: the least a crown measures, long: how much of it a bough reaches, half: half as wide as a bough.
   * The boughs lie a little above the top of the trunk: any lower, and he knocks his head on one before his paws reach the edge. */
  const CROWNS = { seed: 7, most: 150, low: 118, high: 380, wide: 104, long: 0.74, half: 11, lie: 0.55, tall: 90 };
  function crowns(w) {
    const Q = CROWNS; if (w.seed !== Q.seed) return w; const N = w.streets.nodes, { oaks, trails } = w.wood || { oaks: [], trails: [] }, line = (l, half) => l.slice(1).map((b, i) => [{ x: l[i][0], y: l[i][1] }, { x: b[0], y: b[1] }, half]);
    const ways = [...w.streets.edges.filter((e) => e.name !== 'the wood path').map((e) => [N[e.a], N[e.b], e.w / 2]), ...w.village.ways.flatMap((l) => line(l, 60)), ...trails.filter((t) => /wall|washing|short cut/.test(t.name)).flatMap((t) => line(t.l, t.w / 2))];
    const off = (x, y) => { let d = 1e9; for (const [a, b, half] of ways) { const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1); d = min(d, hypot(x - a.x - dx * k, y - a.y - dy * k) - half); } return d; };
    const bank = (x, y) => { let d = 1e9; for (let k = 60; k <= 420 && d > 1e8; k += 60) if (w.water(x, y + k) !== null) d = k; return d; };
    const good = (t) => !/pine|willow/.test(t.kind) && t.h >= Q.low && t.h <= Q.high && oaks.every((o) => hypot(o.x - t.x, o.y - t.y) > 400), near = (t) => (t.x > 6100 ? 0 : min(off(t.x, t.y), bank(t.x, t.y)));
    const list = w.trees.filter(good).map((t) => [near(t), t]).filter((q) => q[0] < 700).sort((a, b) => a[0] - b[0]).slice(0, Q.most).map((q) => q[1]);
    for (const t of list) {
      const z = t.z + t.h, roofs = []; t.crown = max(t.crown, Q.wide); for (const p of geo.near(t.x, t.y, 330)) if (p.kind === 'house' && p.top > z - 90) { const [u, v] = geo.local(p, t.x, t.y), [x, y] = geo.at(p, clamp(u, -p.hw, p.hw), clamp(v, -p.hd, p.hd)), d = hypot(x - t.x, y - t.y), o = roofs.find((r) => r.h === p.h); if (!o) roofs.push({ h: p.h, d, a: atan2(y - t.y, x - t.x) }); else if (d < o.d) { o.d = d; o.a = atan2(y - t.y, x - t.x); } }
      roofs.sort((a, b) => a.d - b.d); t.boughs = []; const from = t.r * 0.7, turn = (t.x * 7 + t.y * 13) % 6, apart = (a) => t.boughs.every((b) => abs(wrap(b.a - a)) > 1.1), long = (a) => reach(t, a, z, Q.half, t.crown * Q.long);
      const wish = roofs.map((r) => r.a).concat(Array.from({ length: 16 }, (_, i) => turn + (i % 4) * PI / 2 + i * 0.13)); for (const a0 of wish) for (const e of [0, 0.25, -0.25]) { const a = wrap(a0 + e); if (t.boughs.length > 2 || !apart(a)) continue; const l = long(a); if (l > 46) t.boughs.push({ a, len: l, top: z + 8 - (t.boughs.length % 2) * 2 }); }
      if (t.boughs.length < 2) { delete t.boughs; continue; }
      for (const b of t.boughs) { const l = (b.len - from) / 2, d = from + l; w.parts.push(geo.part({ kind: 'bough', x: t.x + cos(b.a) * d, y: t.y + sin(b.a) * d, hw: l, hd: Q.half, a: b.a, base: b.top - 5, top: b.top, climb: true, low: true, thin: true })); }
      w.hides.push({ x: t.x, y: t.y, r: t.crown * Q.lie, z: z - 6, h: Q.tall, kind: 'crown', tree: w.trees.indexOf(t) });
    }
    limbs(w, reach); geo.use(w); return w;
    function reach(t, a, z, half, to) { let l = 0; for (let d = t.r + 16; d <= to && geo.clear(t.x + cos(a) * d, t.y + sin(a) * d, half, z - 2, 60); d += 4) l = d; return l; }
  }
  /* Every other tree of the wood that carries him gets two or three limbs to stand on, where its trunk ends for him, the first ones toward the trees he can leap to. In a pine that is well below the tip, where the trunk still bears.
   * They are parts of kind `bough` with `live`: js/stir.js draws them near him, so that they can give under his weight, and they cost the drawn world nothing. leaf: 1 where leaves hide him, 0 in a bare tree (the same dice as js/country.js throws). far: how far off a tree counts as a neighbour. */
  const LIMBS = { low: 118, pine: 0.7, half: 10, least: 38, far: 360, long: { oak: 0.66, birch: 0.76, pine: 0.62, fruit: 0.8 } };
  function limbs(w, reach) {
    const Q = LIMBS, near = new Map(), key = (x, y) => Math.floor(x / 400) * 4096 + Math.floor(y / 400), part = new Map(), more = []; for (const p of w.parts) if (p.kind === 'tree') part.set(p.x + ',' + p.y, p); for (const t of w.trees) { const k = key(t.x, t.y); if (!near.has(k)) near.set(k, []); near.get(k).push(t); }
    const L = w.trees.filter((t) => !t.boughs && Q.long[t.kind] && t.h >= Q.low && part.has(t.x + ',' + t.y)); for (const t of L) { t.stand = t.z + t.h * (t.kind === 'pine' ? Q.pine : 1); part.get(t.x + ',' + t.y).top = t.stand; } const high = (t) => t.stand || t.z + t.h;
    for (const t of L) {
      const z = t.stand, l = [], N = []; let s = (abs(Math.round((t.x * 3 + t.y) * 13.7)) % 2147483000) + 11, v = 0; for (let i = 0; i < 9; i++) v = (s = (s * 48271) % 2147483647) / 2147483647; const leaf = t.kind === 'oak' && v < 0.16 ? 0 : 1;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of near.get(key(t.x + i * 400, t.y + j * 400)) || []) { const d = hypot(o.x - t.x, o.y - t.y); if (o !== t && d < Q.far && abs(high(o) - z) < 130) N.push([d, atan2(o.y - t.y, o.x - t.x)]); }
      N.sort((a, b) => a[0] - b[0]); const turn = (t.x * 7 + t.y * 13) % 6, wish = N.map((n) => n[1]).concat([0, 1, 2, 3, 4, 5, 6, 7].map((i) => turn + (i * 5 % 8) * PI / 4)), most = t.kind === 'oak' ? 3 : 2, from = t.r * 0.7;
      for (const a0 of wish) { const a = wrap(a0); if (l.length >= most) break; if (l.some((b) => abs(wrap(b.a - a)) < 1.2)) continue; const len = reach(t, a, z, Q.half, t.crown * Q.long[t.kind]); if (len >= Q.least) l.push({ a, len, top: z + 8 - (l.length % 2) * 2 }); }
      const trunk = part.get(t.x + ',' + t.y); trunk.leaf = leaf; if (!l.length) continue; t.limbs = l; for (const b of l) { const h = (b.len - from) / 2, d = from + h; more.push(geo.part({ kind: 'bough', live: 1, leaf, x: t.x + cos(b.a) * d, y: t.y + sin(b.a) * d, hw: h, hd: Q.half, a: b.a, base: b.top - 5, top: b.top, climb: true, low: true, thin: true })); }
    }
    w.parts.push(...more);
  }

  /* The last two places of the people the wolf follows (seed 7). Beside the cold kitchen, over the yard, the store where the salt lies: a door toward the kitchen and at the back a broad hatch for the sacks.
   * And the big barn of the farm outside the west gate is the carter's stable now. It is as big and as high as before, but one goes in: a door for the carriage in the east end, room for the carriage behind it, two stalls at the far end with a stack of hay beside them, and over them a loft with a hatch in the gable. Two broad treads on posts lead up to it.
   * u runs from the far end to the door, v across it. bay: where the closed carriage stands, its front to the door. Whoever stands outside sees neither behind the one hay nor behind the other; one pace in at the door he sees all but the nook at the far end. A truss of hay lies on the edge of the loft. */
  const TRADE = {
    seed: 7, store: [-112, -612], stable: { x: 5540, y: 5120, hw: 230, hd: 110, top: 130, rise: 130, wall: 8, strips: 10 }, door: { w: 120, h: 118 }, hatch: { w: 56, z: 134, h: 92 }, loft: { from: -222, to: -40, base: 112, top: 118 },
    stalls: [75, 17], walls: [46, -11.5], stall: [-160, 45, 52], manger: [-212, 10, 34], bay: [100, -4, 0], treads: [[40, 40], [-13, 79]], tread: [46, 26, 12], hays: [[-134, -84.5, 12, 17.5, 64], [172, -73, 16, 20, 64]], truss: [-60, -8, 14, 26, 158], put: [['table', 172, 84, 26, 13, 30], ['bench', 172, 60, 24, 7, 18], ['barrel', 20, -88, 13, 13, 34]], lamp: [172, 84, 40, 240], dark: [-174, -76], cover: [-170, -80], seat: [172, 60],
  };
  function trade(w) {
    const Q = TRADE; if (w.seed !== Q.seed) return w; const made = [], add = (o) => { const p = geo.part(o); made.push(p); return p; }, near = w.houses[STEWARD.house], [su, sv] = Q.store, shop = hut(w, add, near, 'store', su, sv, w.wings); curtain(add, made, 'store');
    { const du = INSIDE.store.doors[0][0], [x, y] = geo.at(near, su + du + 10, sv + shop.hd + 42); w.spots.store = { x, y, a: atan2(-near.out[1], -near.out[0]) }; }

    const B = Q.stable, { hw: U, hd: V, top: E, rise: R, wall } = B, T = wall / 2, D = Q.door, H = Q.hatch, L = Q.loft, barn = w.parts.find((p) => p.kind === 'barn' && p.x === B.x && p.y === B.y), slope = (v) => E + R * (1 - abs(v) / V), at = (u, v) => [B.x + u, B.y + v], put = (kind, u, v, hw, hd, base, top, o) => { const [x, y] = at(u, v); return add({ kind, x, y, hw, hd, base, top, room: 'stable', ...o }); };
    for (const k of [-1, 1]) {
      put('stablewall', 0, k * (V - T), U, T, 0, E, { climb: true });
      for (let i = 0, d = V / B.strips; i < B.strips; i++) put('stableroof', 0, k * (V - (i + 0.5) * d) - (i === B.strips - 1 ? k : 0), U, d / 2 + (i === B.strips - 1 ? 1 : 0), E + (i * R) / B.strips - 6, E + (i * R) / B.strips, { a: k > 0 ? PI : 0, roof: 'lean', rise: R / B.strips, climb: true }); // boards and thatch in strips, hollow below
      // The gable ends, with the big door in one and the hatch in the other
      for (const [u, w2] of [[U - T, D.w / 2], [T - U, H.w / 2]]) { const m = (V + w2) / 2; put('stablewall', u, k * m, T, V - m, 0, E, { a: k > 0 ? PI : 0, roof: 'lean', rise: slope(w2) - E, climb: true }); }
    }
    put('stablewall', U - T, 0, T, D.w / 2, D.h, slope(D.w / 2), { roof: 'gable', rise: E + R - slope(D.w / 2), climb: true, a: PI / 2 }); put('stablewall', T - U, 0, T, H.w / 2, 0, H.z, { climb: true }); put('stablewall', T - U, 0, T, H.w / 2, H.z + H.h, slope(H.w / 2), { climb: true });
    put('loft', (L.from + L.to) / 2, 0, (L.to - L.from) / 2, V - wall, L.base, L.top, { climb: true }); const [mu, mw, mt] = Q.manger, [wu, ww, wt] = Q.stall; put('manger', mu, 0, mw, V - wall, 0, mt, { low: true }); for (const v of Q.walls) put('stall', wu, v, ww, 2.5, 0, wt, { climb: true }); for (const [u, z] of Q.treads) put('tread', u, Q.tread[0], Q.tread[1], Q.tread[2], z - 6, z, { climb: true }); for (const [u, v, hw, hd, z] of Q.hays) put('hay', u, v, hw, hd, 0, z, { soft: true, climb: false }); { const [u, v, hw, hd, z] = Q.truss; put('truss', u, v, hw, hd, L.top, z, { soft: true, climb: true }); } for (const [kind, u, v, hw, hd, top] of Q.put) put(kind, u, v, hw, hd, 0, top, { low: true, round: kind === 'barrel' });
    const spot = ([u, v], z, a) => { const [x, y] = at(u, v); return { x, y, z: z || 0, ...(a === undefined ? {} : { a }) }; }, gate = { ...spot([U - T, 0], 0, 0), w: D.w }, [lu, lv, lz, lr] = Q.lamp;
    w.rooms.push({ id: 'stable', kind: 'stable', name: 'the carter’s stable', x: B.x, y: B.y, a: 0, hw: U - wall, hd: V - wall, floor: 0, ceil: E + R - 6, doors: [{ x: gate.x, y: gate.y, a: 0, w: D.w, open: true }], ways: [{ ...gate, h: D.h, kind: 'door' }, { ...spot([T - U, 0], H.z, PI), w: H.w, h: H.h, kind: 'hatch' }], lamps: [{ ...spot([lu, lv], lz), r: lr }], dark: spot(Q.dark), cover: spot(Q.cover), seat: spot(Q.seat) });
    w.spots.stable = { ...spot([U + 60, 0], 0, PI), bay: spot(Q.bay, 0, 0), stalls: Q.stalls.map((v) => spot([wu, v], 0, PI)), horses: Q.stalls.map((v) => { const q = spot([wu, v], 0, PI); return [q.x, q.y, q.a]; }), loft: spot([(L.from + L.to) / 2, 0], L.top) }; w.dress.push({ k: 'stable', x: B.x, y: B.y, a: 0, h: E + R, ...B, door: D, hatch: H, loft: L, stalls: Q.stalls, lamp: Q.lamp });
    for (const r of w.rooms) if (r.id === 'store' || r.id === 'stable') r.apart = true; w.places.push({ name: 'at the carter’s stable', x: B.x, y: B.y, r: 260 }, { name: 'behind the cold kitchen', x: shop.x, y: shop.y, r: 110 }); swap(w, new Set([barn]), made); return w;
  }

  /* Water deep enough to dive in (seed 7): what lies on the ground of the river and the pond, posts to hide between, and three ways into the town under water, all in `spots.waters`: { name, x, y, a, z, to, way }.
   * x, y, a, z is where one goes under and which way, `to` where one comes up, `way` every corner between them, `room` the room it ends in.
   * The ditch of the tanners is only deep enough now to be under water in it. In the east wall there is a water gate: a cut from the river along the foot of the wall, and a small dock behind it. The bars go down to the ground, one is missing, and a beam lies at the surface, so nobody gets through who does not dive.
   * The third begins in the shaft where the steward's people draw water. From there it goes under the back wall into the cellar, and from the cellar through a hatch into their room. */
  const DEEP = {
    seed: 7, piles: [-180, -108, -36, 36, 108, 180], wharf: { x: 11400, y: 10914, hw: 300, hd: 32 }, wreck: [11620, 11330, 0.35], stones: 46, weeds: 120, level: -34, deep: 110,
    gate: { x: 15750, y: 10600, hw: 44, gap: 26, beam: -46 }, holes: { cut: [15816, 10556, 15884, 10884], way: [15694, 10556, 15816, 10644], dock: [15580, 10532, 15694, 10668] },
    steps: [[15590, 10600, 10, 60, -36], [15874, 10800, 10, 34, -36], [9822, 7395, 5, 21, -50]],
    cellar: { box: [9776, 7492, 9900, 7634], floor: -40, level: -50, deep: 142, lid: -84, shaft: [9817, 7374, 9863, 7416], pool: 7545, hatch: [46, -38, 24], barrels: [[9792, 7618], [9792, 7590], [9819, 7618]], crates: [9880, 7612, 18, 18, 30] },
  };
  function deep(w) {
    w.bed = (x, y) => { const l = w.water(x, y), g = w.ground(x, y); return l === null || g >= l ? null : g; };
    const Q = DEEP; if (w.seed !== Q.seed) return w; const made = [], gone = new Set(), rnd = WW.dice(w.seed * 101 + 9), R = (a, b) => a + (b - a) * rnd(), add = (o) => { const p = geo.part(o); made.push(p); return p; }, hole = ([x0, y0, x1, y1], deep, level) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2, deep, level });
    // side: which way the boards are seen from. They keep whoever is in the water off the ground beside it
    const line = (x0, y0, x1, y1, side, base, top, o) => add({ kind: 'lining', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: x0 === x1 ? 2 : (x1 - x0) / 2, hd: x0 === x1 ? (y1 - y0) / 2 : 2, base, top, climb: true, side, ...o });
    const wet = ([x0, y0, x1, y1], deep, level, o) => w.dress.push({ k: 'dock', x: (x0 + x1) / 2, y: (y0 + y1) / 2, hw: (x1 - x0) / 2, hd: (y1 - y0) / 2, z0: -deep, level, ...o });

    // ---- The water gate
    const H = Q.holes, G = Q.gate, C = Q.cellar, B = -Q.deep - 2, [cx0, cy0, cx1, cy1] = C.box, [sx0, sy0, sx1, sy1] = C.shaft, pool = [sx0, cy0, sx1, C.pool], under = [sx0, sy1, sx1, cy0];
    dig(w, Object.values(H).map((q) => hole(q, Q.deep, Q.level))); dig(w, [...[C.shaft, under, pool].map((q) => hole(q, C.deep, C.level)), hole(C.box, -C.floor, null)]); for (const k in H) wet(H[k], Q.deep, Q.level);
    { const [a0, b0, a1, b1] = H.cut, [p0, q0, p1, q1] = H.way, [d0, e0, d1, e1] = H.dock, K = TANNERS.ditch.kerb; for (const l of [[a1 + 2, b0, a1 + 2, b1, -1], [a0 - 2, q1, a0 - 2, b1, 1], [a0, b0 - 2, a1, b0 - 2, 1], [p0, q0 - 2, p1, q0 - 2, 1], [p0, q1 + 2, p1, q1 + 2, -1], [d0 - 2, e0, d0 - 2, e1, 1], [d0, e0 - 2, d1, e0 - 2, 1], [d0, e1 + 2, d1, e1 + 2, -1], [d1 + 2, e0, d1 + 2, q0, -1], [d1 + 2, q1, d1 + 2, e1, -1]]) line(...l, B, K); }
    for (const k of [-1, 1]) add({ kind: 'grille', x: G.x, y: G.y + (k * (G.hw + G.gap)) / 2, hw: 3, hd: (G.hw - G.gap) / 2, base: B, top: 0 }); add({ kind: 'grille', x: G.x, y: G.y, hw: 4, hd: G.hw, base: G.beam, top: 0, beam: true });

    // Whoever is no wolf gets out over a step that hangs at the surface
    for (const [x, y, hw, hd, l] of Q.steps) add({ kind: 'staging', x, y, hw, hd, base: l - 18, top: l, climb: true });

    // ---- The steward's cellar: his shut store is hollow now. The walls of the house stay, inside them stand walls of stone
    const h = w.houses[STEWARD.house], [store, slab] = h.solid, [hu, hv, hr] = C.hatch, T = 4, cell = (x0, y0, x1, y1, side, base, top = store.top) => line(x0, y0, x1, y1, side, base, top, { kind: 'cellarwall', climb: false }), D = -C.deep - 2, room = w.rooms.find((r) => r.id === 'steward'), at = (u, v) => geo.at(h, u, v);
    const piece = (p, u, v, hw, hd) => { const [x, y] = geo.at(p, u, v), q = { ...p, x, y, hw, hd }; delete q.ledges; return add(q); }, shell = [[0, store.hd - T, store.hw, T], [0, T - store.hd, store.hw, T], [store.hw - T, 0, T, store.hd - 2 * T], [T - store.hw, 0, T, store.hd - 2 * T]].map((q) => piece(store, ...q));
    const U = slab.hw, V = slab.hd, floor = [[(hu - hr - U) / 2, 0, (hu - hr + U) / 2, V], [(hu + hr + U) / 2, 0, (U - hu - hr) / 2, V], [hu, (hv - hr - V) / 2, hr, (hv - hr + V) / 2], [hu, (hv + hr + V) / 2, hr, (V - hv - hr) / 2]].map((q) => piece(slab, ...q)); for (const p of [store, slab]) gone.add(p); h.solid.splice(0, 2, ...shell, ...floor); h.inside.hatch = C.hatch;
    line(sx0, sy0 - 2, sx1, sy0 - 2, 1, D, TANNERS.ditch.kerb); for (const [x, k] of [[sx0 - 2, 1], [sx1 + 2, -1]]) { line(x, sy0, x, sy1, k, D, TANNERS.ditch.kerb); line(x, sy1, x, cy0, k, D, C.lid); } line(sx0, sy1 + 2, sx1, sy1 + 2, -1, 0, TANNERS.ditch.kerb);
    add({ kind: 'vault', x: (sx0 + sx1) / 2, y: (sy1 + cy0) / 2, hw: (sx1 - sx0) / 2 + T, hd: (cy0 - sy1) / 2, base: C.lid, top: 0, climb: true });
    cell(cx0 - 2, cy0, cx0 - 2, cy1, 1, C.floor - 2); cell(cx1 + 2, cy0, cx1 + 2, cy1, -1, C.floor - 2); cell(cx0, cy1 + 2, cx1, cy1 + 2, -1, C.floor - 2); cell(cx0, cy0 - 2, sx0, cy0 - 2, 1, C.floor - 2); cell(sx0, cy0 - 2, sx1, cy0 - 2, 1, C.lid); cell(sx1, cy0 - 2, cx1, cy0 - 2, 1, C.floor - 2);
    line(sx0 - 2, cy0, sx0 - 2, C.pool, 1, D, C.floor + 2); line(sx1 + 2, cy0, sx1 + 2, C.pool, -1, D, C.floor + 2); line(sx0, C.pool + 2, sx1, C.pool + 2, -1, D, C.floor + 2); wet(C.shaft, C.deep, C.level); wet(under, C.deep, null); wet(pool, C.deep, C.level); w.dress.push({ k: 'cellar', x: (cx0 + cx1) / 2, y: (cy0 + cy1) / 2, hw: (cx1 - cx0) / 2, hd: (cy1 - cy0) / 2, floor: C.floor, top: store.top, pool, hatch: [...at(hu, hv), hr, h.a], h: store.top });
    const [kx, ky] = at(hu, hv), things = { room: 'cellar', base: C.floor }; for (const [x, y] of C.barrels) add({ kind: 'cask', x, y, hw: 13, round: true, ...things, top: C.floor + 34, low: true }); { const [x, y, hw, hd, up] = C.crates; add({ kind: 'bale', x, y, hw, hd, ...things, top: C.floor + up, low: true }); }
    const lid = { x: kx, y: ky, a: h.a, w: 2 * hr, h: 2 * hr, kind: 'hatch' }; room.ways.push({ ...lid, z: room.floor }); room.open = { x: kx, y: ky, c: h.c, s: h.s, r: hr }; w.cellars = [{ house: h, shell: [...shell, ...made.filter((p) => p.kind === 'cellarwall')], solid: store, id: 'cellar', kind: 'cellar', name: 'the steward’s cellar', x: (cx0 + cx1) / 2, y: (cy0 + cy1) / 2, a: 0, hw: (cx1 - cx0) / 2, hd: (cy1 - cy0) / 2, floor: C.floor, ceil: store.top, doors: [], ways: [{ x: (sx0 + sx1) / 2, y: cy0, z: -C.deep, a: PI / 2, w: sx1 - sx0, h: C.deep + C.lid, kind: 'water' }, { ...lid, z: store.top }], lamps: [{ x: cx1 - 12, y: cy1 - 40, z: C.floor + 56, r: 130 }], dark: { x: 9800, y: 7560, z: C.floor } }];

    // ---- What lies on the ground, and the posts
    for (const j of w.parts.filter((p) => p.kind === 'jetty')) for (const u of Q.piles) for (const s of [-1, 1]) { const [x, y] = geo.at(j, u, s * (j.hd - 6)); add({ kind: 'pile', x, y, hw: 6, round: true, base: w.ground(x, y) - 4, top: j.top - 9 }); }
    { const { x, y, hw, hd } = Q.wharf; add({ kind: 'wharf', x, y, hw, hd, base: -8, top: 3, climb: true }); for (let u = -hw + 14; u <= hw; u += 52) for (const s of [-1, 1]) add({ kind: 'pile', x: x + u, y: y + s * (hd - 7), hw: 6, round: true, base: w.ground(x + u, y + s * (hd - 7)) - 4, top: -8 }); }
    { const [x, y, a] = Q.wreck, z = w.ground(x, y); for (const k of [-1, 1]) { const [px, py] = geo.at({ x, y, c: cos(a), s: sin(a) }, 0, k * 27); add({ kind: 'strake', x: px, y: py, a, hw: 84, hd: 5, base: z - 3, top: z + 38, climb: true, side: k }); } }
    const P = w.POND, open = (x, y, r) => w.bed(x, y) !== null && !w.parts.concat(made).some((p) => p.base < -20 && hypot(p.x - x, p.y - y) < r + max(p.hw, p.hd)), pick = (i) => { if (i % 5 === 0) { const a = R(0, 2 * PI), d = R(0.1, 0.72) * P.r; return [P.x + cos(a) * d, P.y + sin(a) * d]; } return [R(300, w.W - 200), R(11040, 11540)]; };
    for (let i = 0, n = 0; n < Q.stones && i < 900; i++) { const [x, y] = pick(i), r = R(16, 34); if (!open(x, y, r + 30)) continue; const z = w.ground(x, y); add({ kind: 'sunk', x, y, a: R(0, 6), hw: r, round: true, base: z - 6, top: z + r * R(0.9, 1.3) }); n++; }
    for (let i = 0, n = 0; n < Q.weeds && i < 900; i++) { const [x, y] = pick(i); if (!open(x, y, 12)) continue; w.dress.push({ k: 'weed', x, y, z: w.ground(x, y), h: min(-Q.level + 60, (w.water(x, y) - w.ground(x, y)) * 0.8), n: i }); n++; }

    const way = (name, l, z, o) => ({ name, x: l[0][0], y: l[0][1], a: atan2(l[1][1] - l[0][1], l[1][0] - l[0][0]), z, to: { x: l[l.length - 1][0], y: l[l.length - 1][1], z: o.up }, way: l, room: o.room || null }), S = TANNERS.ditch, mx = sx1 - 18, dock = H.dock;
    w.spots.waters = [way('tanners', [[S.x, S.y1 + 38], [S.x, S.low.y + S.low.ramp]], -S.low.deep, { up: -S.deep }), way('gate', [[(H.cut[0] + H.cut[2]) / 2, G.y + 100], [(H.cut[0] + H.cut[2]) / 2, G.y], [G.x, G.y], [(dock[0] + dock[2]) / 2, G.y]], -Q.deep, { up: 0 }), way('cellar', [[mx, (sy0 + sy1) / 2], [mx, (cy0 + C.pool) / 2]], -C.deep, { up: C.floor, room: 'cellar' })];
    w.places.push({ name: 'at the water gate', x: (dock[0] + dock[2]) / 2, y: G.y, r: 200 }); swap(w, gone, made); return w;
  }

  /* Lantern Alley, by LANE.md, in the same town: Perkin the lantern mender lives in the low house halfway along it. In front of it a step of two stones, beside the door a shutter that is never opened, and a low bench under it, no deeper than what people walking by leave free: a wider one narrows the whole alley for them.
   * The far end stays empty, a closed carriage waits there. u is how far out from the middle of his house, v along its front with the east at -v. */
  const PERKIN = { seed: 7, house: 876, step: [[16.5, 20, 5], [9.5, 17, 10]], bench: [-39, 14], shutter: [-38, 12, 34, 62], stand: [91, 6], carriage: [9560, 6830, -0.186] };
  function alley(w) {
    const Q = PERKIN; if (w.seed !== Q.seed) return w; const h = w.houses[Q.house], add = (o) => w.parts.push(geo.part(o)), at = (u, v) => geo.at(h, u, v), a = atan2(h.out[1], h.out[0]), spot = (u, v, o) => { const [x, y] = at(u, v); return Object.assign({ x, y, a }, o); }, U = h.hw;
    for (const [deep, half, top] of Q.step) add({ kind: 'doorstep', ...spot(U + deep, h.doorT), hw: deep, hd: half, a: h.a, top, low: true }); const [bv, bl] = Q.bench; add({ kind: 'bench', ...spot(U + 4.5, bv), a: h.a + PI / 2, hw: bl, hd: 4, top: 13, low: true });
    w.dress.push({ k: 'perkin', x: h.x, y: h.y, a: h.a, h: 80, u: U, lean: h.lean, shutter: Q.shutter }); const [cx, cy, ca] = Q.carriage, [sv, , z0, z1] = Q.shutter;
    w.spots.perkin = spot(Q.stand[0], Q.stand[1], { house: Q.house, seat: spot(U + 17, h.doorT, { z: Q.step[1][2] }), bench: spot(U + 4.5, bv, { z: 13 }), shutter: spot(U, sv, { z: (z0 + z1) / 2 }), carriage: { x: cx, y: cy, a: ca } });
    for (const [x, y] of [[8860, 6936], [9280, 6884]]) w.places.push({ name: 'in Lantern Alley', x, y, r: 240 }); geo.use(w); return w;
  }

  /* Holes in level ground: { x, y, hw, hd, deep, level, ramp }, level is where the water in it stands (null: it is dry), ramp how far its bottom slopes down from the end with the smaller y, where it is `from` deep. The ground and the water know them,
   * nobody finds a way through them, and w.plain is the land as it lies without them. */
  function dig(w, holes) {
    const { ground, water } = w, slope = (q, y) => (q.ramp ? lerp(q.from || 0, q.deep, clamp((y - q.y + q.hd) / q.ramp, 0, 1)) : q.deep), x0 = min(...holes.map((q) => q.x - q.hw)), x1 = max(...holes.map((q) => q.x + q.hw)), y0 = min(...holes.map((q) => q.y - q.hd)), y1 = max(...holes.map((q) => q.y + q.hd));
    const at = (x, y) => { if (x >= x0 && x <= x1 && y >= y0 && y <= y1) for (const q of holes) if (abs(x - q.x) <= q.hw && abs(y - q.y) <= q.hd) return q; return null; };
    w.holes = (w.holes || []).concat(holes); w.plain = w.plain || { ground, water }; w.water = (x, y) => { const q = at(x, y); return q ? q.level : water(x, y); }; w.ground = (x, y) => { const q = at(x, y), z = ground(x, y); return q ? min(z, -slope(q, y)) : z; };
  }
  /* The tanners’ yards, in the corner between the west wall, the river and the backs of the houses in Westwall, where nothing stood: a gate on the quay side, where whoever watches the yard has to stand, six pits with boards over them,
   * hides laced into frames, a shed that shuts the yard off in the north, and between it and the pits a heap of rubbish to lie behind. The ditch begins beside the heap, runs down along the wall and out under the quay into the river: a grown man in it is under the ground up to his eyes, and out of sight when he crouches.
   * The pits are no deeper than a step, or whoever steps in while he hunts somebody would never get out again; under the liquor nobody sees that. A kerb of beams along the ditch keeps people from walking into it. Its north end lies open, that is the way in and out.
   * The table by the gate is where the hides are counted. In front of it is free ground for whoever is laid there. */
  const TANNERS = {
    seed: 7, ditch: { x: 6318, y0: 9860, y1: 10882, hw: 28, deep: 60, level: -34, ramp: 130, kerb: 17, river: 10800, low: { y: 10640, deep: 110, ramp: 60 } }, pits: { x: [6436, 6536], y: [10080, 10190, 10300], hw: 34, hd: 38, deep: 12, level: -6 }, heap: [6432, 9950, 88, 38, 0.03], bark: [6690, 9768, 34, 40, 0.06], shed: [6405, 9716, 85, 30],
    palings: [[6278, 9700, 40, 0], [6634, 10465, 40, PI / 2], [6634, 10750, 130, PI / 2], [6607, 10502, 27, 0], [6607, 10623, 27, 0]], posts: [[6634, 10504], [6634, 10621]],
    frames: [[6402, 10406, 0.05], [6498, 10408, -0.06], [6374, 10492, 1.52], [6374, 10668, 1.62], [6556, 9792, 0.12], [6536, 9750, 0.02]], barrels: [[6646, 9986], [6640, 10020], [6664, 10048], [6470, 9772]], table: [6500, 10672], stool: [6500, 10697],
    places: { wake: [6440, 9872, 1.32], watch: [6598, 10590, -2.6], clerk: [6500, 10697, -PI / 2], sheet: [6446, 10578, 0.2] }, gate: [6700, 10562, PI], out: [[6440, 9872], [6552, 9880], [6552, 10010], [6604, 10070], [6604, 10380], [6560, 10470], [6584, 10540], [6634, 10556], [6700, 10562]], wet: [[6440, 9872], [6318, 9852], [6318, 10900], [6270, 10930], [6110, 10930], [6080, 10830]],
  };
  function yards(w) {
    const Q = TANNERS; if (w.seed !== Q.seed) return w; const add = (o) => { const p = geo.part(o); w.parts.push(p); return p; }, spot = ([x, y, a]) => ({ x, y, a }), D = Q.ditch, P = Q.pits, pits = P.y.flatMap((y) => P.x.map((x) => ({ x, y, hw: P.hw, hd: P.hd, deep: P.deep, level: P.level })));
    dig(w, [{ x: D.x, y: (D.y0 + D.low.y) / 2, hw: D.hw, hd: (D.low.y - D.y0) / 2, deep: D.deep, level: D.level, ramp: D.ramp }, { x: D.x, y: (D.low.y + D.y1) / 2, hw: D.hw, hd: (D.y1 - D.low.y) / 2, from: D.deep, deep: D.low.deep, level: D.level, ramp: D.low.ramp }, ...pits]);
    // The ditch goes out through the quay wall, and the paving begins outside the yard
    const quay = w.parts.find((p) => p.kind === 'quaywall' && abs(p.x - D.x) < p.hw), west = quay.x - quay.hw, east = quay.x + quay.hw, gap = D.hw + 4; quay.hw = (east - D.x - gap) / 2; quay.x = east - quay.hw; quay.open = 'e'; geo.turn(quay); add({ ...quay, x: (west + D.x - gap) / 2, hw: (D.x - gap - west) / 2, open: 'w' });
    const paved = w.dress.find((d) => d.k === 'paving' && d.hd === 62), end = paved.x + paved.hw; paved.hw = (end - 6640) / 2; paved.x = end - paved.hw; w.mud = [{ x: 6430, y: 10250, hw: 230, hd: 600, k: 0.8 }, { x: 6600, y: 9760, hw: 130, hd: 80, k: 0.7 }];
    for (let y = D.y0; y < D.y1 - 1; ) { const to = [D.y0 + D.ramp, D.low.y, D.low.y + D.low.ramp, D.y1].map((t) => (t > y ? t : 1e9)).reduce((a, b) => min(a, b), y + 270), hd = (to - y) / 2, z = (t) => -D.deep * min(1, (t - D.y0) / D.ramp) - (D.low.deep - D.deep) * clamp((t - D.low.y) / D.low.ramp, 0, 1); for (const k of [-1, 1]) add({ kind: 'lining', x: D.x + k * (D.hw + 2), y: y + hd, hw: 2, hd, base: min(-D.deep, z(to)) - 2, top: D.kerb, climb: true, side: -k }); w.dress.push({ k: 'ditch', x: D.x, y: y + hd, hw: D.hw, hd, z0: z(y), z1: z(to), level: D.level, end: min(to, D.river) - y - hd }); y = to; }
    pits.forEach((q, i) => { for (const k of [-1, 1]) { add({ kind: 'lining', x: q.x + k * (q.hw + 2), y: q.y, hw: 2, hd: q.hd + 4, base: -q.deep - 2, top: 2, climb: true, side: -k }); add({ kind: 'lining', x: q.x, y: q.y + k * (q.hd + 2), hw: 2, hd: q.hw, a: PI / 2, base: -q.deep - 2, top: 2, climb: true, side: -k }); } w.dress.push({ k: 'liquor', x: q.x, y: q.y, hw: q.hw, hd: q.hd, level: q.level, n: i }); });
    P.y.forEach((y, i) => { for (const [k, x, hw] of [[-1, 6486, 96], [1, i % 2 ? 6536 : 6436, 46]]) for (const e of i === 2 && k > 0 ? [0, 1] : [0]) add({ kind: 'board', x, y: y + k * 15 + e * 16, hw, hd: 7, a: 0.02 * k * (i + 1) - e * 0.03, base: -1, top: 2, climb: true }); });
    const box = (kind, [x, y, hw, hd, a], o) => add({ kind, x, y, hw, hd, a: a || 0, climb: true, ...o }); box('heap', Q.heap, { top: 34, roof: 'hip', rise: 18, soft: true }); box('heap', Q.bark, { top: 40, roof: 'hip', rise: 16, soft: true, bark: true }); box('shed', [...Q.shed, PI], { top: 60, roof: 'lean', rise: 26 });
    for (const [x, y, hw, a] of Q.palings) add({ kind: 'palings', x, y, hw, hd: 2.5, a, top: 82, climb: true, thin: true }); for (const [x, y] of Q.posts) add({ kind: 'post', x, y, hw: 5, round: true, top: 104, climb: true }); for (const [x, y, a] of Q.frames) add({ kind: 'frame', x, y, a, hw: 40, hd: 3, top: 90, climb: true, thin: true });
    for (const [x, y] of Q.barrels) add({ kind: 'barrel', x, y, hw: 13, round: true, top: 32, low: true }); add({ kind: 'trestle', x: Q.table[0], y: Q.table[1], hw: 27, hd: 13, top: 30, low: true }); add({ kind: 'stool', x: Q.stool[0], y: Q.stool[1], hw: 8, round: true, top: 17, low: true });
    const way = (l, k) => ({ x: l[k][0], y: l[k][1], a: atan2(l[k + 1][1] - l[k][1], l[k + 1][0] - l[k][0]), way: l }); w.spots.tanners = spot(Q.gate); for (const k in Q.places) w.spots.tanners[k] = spot(Q.places[k]); w.spots.tanners.ways = [way(Q.out, 7), way(Q.wet, 1)];
    for (const y of [9930, 10300, 10660]) w.places.push({ name: 'in the tanners’ yards', x: 6440, y, r: 230 }); geo.use(w); const next = [...w.houses, ...w.wings].filter((h) => h.x < 6900 && h.y > 9500 && h.y < 10500); for (const h of next) for (const p of h.solid) delete p.ledges; ledges(w, next); return w;
  }

  /* The washing place, on the bank below the end of the west wall: steps worn hollow, two planks at the edge of the water, a line between two posts, a bush and an old willow. The path under the wall is led on to the steps, and a short cut from it comes out just before the west gate.
   * steps: from y to y and how high, down into the water. Post, line and bush are only drawn, because crowd.js still keeps this ground for its own. */
  const WASH = { seed: 7, x: 5820, y: 10750, edge: 10896, willow: [5590, 10836, 15, 124, 92], stair: [5660, 26], steps: [[10800, 10822, 2], [10822, 10844, -3.5], [10844, 10866, -9], [10866, 10888, -15], [10888, 10908, -25], [10908, 10930, -36], [10930, 10952, -50], [10952, 10974, -64], [10974, 10996, -77], [10996, 11018, -90]], planks: [5750, 5842],
    paths: [['the way to the washing place', [[5665, 10610], [5652, 10690], [5654, 10755], [5660, 10806]]], ['the short cut to the west gate', [[6040, 6060], [6034, 6240], [5985, 6420], [5900, 6600], [5826.7, 6745]]]] };
  function washing(w) {
    const Q = WASH; if (w.seed !== Q.seed) return w; const add = (o) => w.parts.push(geo.part(o)), { x, y, edge } = Q, [tx, ty, r, h, crown] = Q.willow, tz = w.ground(tx, ty), top = w.ground(x - 70, edge) + 30;
    add({ kind: 'tree', x: tx, y: ty, hw: r, round: true, base: tz - 20, top: tz + h, climb: true }); w.trees.push({ x: tx, y: ty, r, h, crown, kind: 'willow', z: tz });
    for (const [a, b, t] of Q.steps) add({ kind: 'washstep', x: Q.stair[0], y: (a + b) / 2, hw: Q.stair[1], hd: (b - a) / 2, base: -120, top: t, low: true, climb: false }); for (const u of Q.planks) add({ kind: 'washplank', x: u, y: edge, hw: 27.5, hd: 8.5, base: -80, top, low: true, climb: false });
    const S = (w.spots.wash = { x, y, a: 0, edge, scrub: [x - 70, edge - 24, PI / 2], wring: [x - 70, edge - 40, PI], hang: [x - 70, y + 16, -PI / 2], line: [x - 130, y, x + 118, y - 8], clothes: [x + 84, y + 8], bush: [x + 160, y - 4], wake: [x + 206, y - 14, PI], top }), [ax, ay, bx, by] = S.line;
    w.dress.push({ k: 'line', x: (ax + bx) / 2, y: (ay + by) / 2, a: atan2(by - ay, bx - ax), hw: hypot(bx - ax, by - ay) / 2 }, { k: 'bush', x: S.bush[0], y: S.bush[1], a: 0 }); w.places.push({ name: 'at the washing place', x, y: y + 60, r: 260 }); if (w.wood) for (const [name, l] of Q.paths) w.wood.trails.push({ name, w: 44, l }); geo.use(w); return w;
  }

  // ---- His home in the evening
  /* What the last quiet evening needs round his house: a pen for the goat, the fence where she stands when she has got out, a stool so that three can sit, a nail for the sticks, and room for whoever comes.
   * Everything is in the measures of the house: u runs along its front to the north, v out to the street. The places are tried out, and a few units matter: a rail between two squares of the way-finding would be walked through, and nearer to the back door the pen gets into the picture.
   * boards: the door from its hinge on, with the cracks between them. way: where the horse of the closed carriage goes, past the door, round on the open ground by the chapel, because before the house there is no room to turn, and back. */
  const EVENING = { seed: 7, rails: [[-170, -130, 47, 1], [-103.5, -174, 69.5, 0], [-48, -97, 8, 1], [-48, -168.5, 8.5, 1], [-144.5, -86, 25.5, 0]], pen: [-109, -131, 61, 43], gate: [-48, -132.5], trough: [-112, -163, 17, 5], fence: [-114, 235, 22], goat: [-114, 207], beside: [-92, 204], stool: [60, 64, 7] /* pushed under the table: Agnes stands at its end */, nail: [104.5, -8, 54], under: [88, -8], seats: [[94, 36], [72, 36], [49, 64]], hearth: [64, -49],
    door: [-25, 82], boards: [[0, 10.6], [11.8, 22.2], [23.9, 34.4], [35.5, 46], [47.3, 58]], torch: [-71.2, 121, 72], riders: [[-110, 120], [110, 120]], coach: [-60, 186], step: [-60, 148], way: [[5478, 8380], [5489, 8507], [5431, 8905], [5436, 9115], [5225, 9257], [5257, 9412], [5401, 9446], [5490, 9347], [5467, 9156], [5455, 9054], [5446, 8951], [5443, 8907], [5445, 8846], [5457, 8744], [5477, 8602]] };
  /* A bent line through some points, eight pieces from one to the next. */
  const bent = (l) => l.flatMap((b, i) => { const c = l[i + 1]; if (!c) return [b]; const a = l[i - 1] || b, d = l[i + 2] || c; return Array.from({ length: 8 }, (_, k) => [0, 1].map((j) => { const t = k / 8; return 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); })); });
  function evening(w) {
    const E = EVENING; if (w.seed !== E.seed) return w; const h = w.houses[w.village.home], add = (o) => { const p = geo.part(o); w.parts.push(p); return p; }, at = (u, v) => geo.at(h, u, v), spot = ([u, v], a, o) => { const [x, y] = at(u, v); return { x, y, a: WW.m.wrap(h.a + a), ...o }; }, rail = ([u, v, hw, across]) => add({ kind: 'fence', ...spot([u, v], across ? PI / 2 : 0), hw, hd: 3, top: 38, low: true }), N = 0, S = PI, OUT = PI / 2;
    E.rails.forEach(rail); rail(E.fence); add({ kind: 'trough', ...spot(E.trough, 0), hw: E.trough[2], hd: E.trough[3], top: 9, low: true, climb: false }); add({ kind: 'stool', ...spot(E.stool, 0), hw: E.stool[2], round: true, top: 17, low: true, room: 'home' }).piece = 'stool';
    const table = w.parts.find((p) => p.room === 'home' && p.kind === 'table'), [x, y, z] = [...at(E.torch[0], E.torch[1]), E.torch[2]]; table.piece = 'table'; h.leaf = true; w.dress.push({ k: 'pen', ...spot(E.pen, 0), hw: E.pen[2], hd: E.pen[3] }, { k: 'sticks', ...spot(E.nail, 0), z: E.nail[2] }, { k: 'leaf', ...spot(E.door, 0), room: 'home', piece: 'door', boards: E.boards });
    Object.assign(w.spots.home, { pen: spot(E.pen, N, { hw: E.pen[2], hd: E.pen[3], gate: spot(E.gate, S) }), fence: spot(E.goat, OUT, { beside: spot(E.beside, S) }), nail: spot(E.nail, N, { z: E.nail[2], under: spot(E.under, N) }), table: { x: table.x, y: table.y, a: table.a, key: 'table', part: w.parts.indexOf(table) }, seats: E.seats.map((q, i) => spot(q, i < 2 ? OUT : N, { z: i < 2 ? 18 : 17 })), hearth: spot(E.hearth, N),
      crack: spot(E.door, OUT, { w: 60, h: HEAD, boards: E.boards, torch: [x, y, z] }), riders: E.riders.map((q, i) => spot(q, i ? S : N)), carriage: spot(E.coach, N, { step: spot(E.step, OUT + PI), way: bent(E.way) }) });
    geo.use(w); return w;
  }

  // ---- The neighbour's door
  /* The end of it: a cottage across the street from his own, where children still live. Its back has a second door on to the green under the town wall, the only wide and level ground near his home; no door that anybody uses is touched.
   * door, toys: in the measures of the house, along its back wall and out from it. The two things are 74 and 78 high on purpose: whoever is thrown from the ground flies over anything lower. A few units matter: between the wagon and the well a deer must not get stuck, and no way may lead through a corner of the tun. */
  const COTTER = { seed: 7, house: 1180, door: -38, stand: 42, child: 19.5, between: 92, fight: [5800, 8230, 390], from: [5980, 7780, 2.02], things: [['wagon', 5712, 8188, 60, 28, 0.12 + PI / 2, 78], ['tun', 5776, 8440, 20, 20, 0, 74]],
    toys: [['shoes', -15, 6, 0.3], ['horse', 4, 29, 0.9], ['hoop', 17, 2, 0], ['doll', -62, 4, 0.2], ['cart', -68, 40, 2.2], ['sword', 32, 2, 0]] };
  function neighbour(w) {
    const Q = COTTER; if (w.seed !== Q.seed) return w; const h = w.houses[Q.house], a = atan2(-h.out[1], -h.out[0]), at = (u, out, turn) => { const [x, y] = geo.at(h, u, -h.hd - out); return { x, y, a: WW.m.wrap(a + (turn || 0)) }; };
    const things = Q.things.map(([kind, x, y, hw, hd, A, top]) => { const p = geo.part({ kind, x, y, hw, hd, a: A, top, round: hw === hd, climb: true }); p.piece = kind; w.parts.push(p); return { kind, x, y, a: A, hw, hd, top, key: kind, part: w.parts.length - 1 }; });
    w.dress.push({ k: 'backdoor', x: h.x, y: h.y, a: h.a, house: Q.house, u: Q.door }, ...Q.toys.map(([toy, u, out, turn]) => ({ k: 'toy', toy, ...at(u, out, turn) })));
    w.spots.neighbour = { ...at(Q.door, Q.stand), house: Q.house, door: at(Q.door, 0), child: at(Q.door, Q.child), between: at(Q.door, Q.between), fight: { x: Q.fight[0], y: Q.fight[1], r: Q.fight[2] }, from: { x: Q.from[0], y: Q.from[1], a: Q.from[2] }, things };
    geo.use(w); return w;
  }

  // ---- The village outside the walls
  /* A place `t` along a line of points, `side` to the left of it: [x, y, the way it runs]. */
  const along = (l, t, side) => { for (let i = 1; ; i++) { const [a, b] = l[i - 1], [c, d] = l[i], L = hypot(c - a, d - b); if (t > L && i < l.length - 1) { t -= L; continue; } const u = (c - a) / L, v = (d - b) / L; return [a + u * t + v * side, b + v * t - u * side, atan2(v, u)]; } };
  const beside = (l, x, y) => { let q = 1e9; for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], dx = l[i][0] - a, dy = l[i][1] - b, k = clamp(((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy), 0, 1); q = min(q, hypot(x - a - dx * k, y - b - dy * k)); } return q; };
  /* Comes after the wood, on a finished town and with its own dice, so that nothing else moves: it clears its ground and puts everything on the end of the lists. */
  function village(w) {
    const V = VILLAGE, rnd = WW.dice(w.seed * 57 + 3), R = (a, b) => a + (b - a) * rnd(), N = w.streets.nodes, W = w.wood, made = [], add = (o) => { const p = geo.part(o); made.push(p); return p; }, hides = [], dress = (k, o) => w.dress.push(Object.assign({ k }, o));
    const field = { x: 5000, y: 8790, hw: 128, hd: 400 }, out = (x, y, m) => (x > V.x0 - 40 - m && x < V.x1 + 40 && y > V.y0 - 40 - m && y < V.y1 + m) || (abs(x - field.x) < field.hw + 40 + m && abs(y - field.y) < field.hd + 40 + m) || hypot(x - V.tavern.x, y - V.tavern.y) < V.tavern.r + m || V.ways.some((l, i) => beside(l, x, y) < V.wide[i] / 2 + 14 + m);
    w.village = { x: V.x, y: V.y, ways: V.ways, inside: (x, y) => out(x, y, 0), cottages: [] };

    // Nothing of the wood is left standing here
    const kept = w.hides.map((h) => (h.part === undefined ? null : w.parts[h.part])), WILD = { tree: 1, rock: 1, boulder: 1, log: 1 };
    w.trees = w.trees.filter((t) => !out(t.x, t.y, t.crown * 0.6)); w.parts = w.parts.filter((p) => !(WILD[p.kind] && out(p.x, p.y, p.kind === 'tree' ? 0 : p.r))); const stand = new Set(w.trees.map((t) => t.x + ',' + t.y)); w.parts = w.parts.filter((p) => p.kind !== 'tree' || stand.has(p.x + ',' + p.y));
    w.hides.forEach((h, i) => { if (kept[i]) h.part = w.parts.indexOf(kept[i]); }); w.hides = w.hides.filter((h) => !(/bush|fern/.test(h.kind) && out(h.x, h.y, h.r))); if (W) { W.ferns = W.ferns.filter((f) => !out(f[0], f[1], f[2])); W.burrows = W.burrows.filter((b) => !out(b[0], b[1], 60)); W.logs = W.logs.filter((l) => !out(l.x, l.y, hypot(l.hw, l.hd))); }

    // The street, which leaves the west road at the farm, and the lane to the fields
    const from = N.findIndex((n) => n.x === 5650 && n.y === 6080), at = new Map(); V.ways.forEach((l, k) => { let last = k ? undefined : from; for (const [x, y] of l) { const q = x + ',' + y; if (!at.has(q)) at.set(q, N.push({ x, y }) - 1); const n = at.get(q); if (last !== undefined) w.streets.edges.push({ a: last, b: n, w: V.wide[k], name: k ? 'the field lane' : 'the village street', village: true }); last = n; } });

    // Cottages: one room of mud and sticks under old thatch, and none of them straight. Whoever knows the room inside (`id`) gets walls to walk between instead of a block
    const build = (x, y, o, wide, deep, eave, rise, d, id) => {
      const ox = cos(o), oy = sin(o), a = atan2(-ox, oy), hw = wide / 2, hd = deep / 2, h = w.houses.length, fx = x + ox * hd - oy * d, fy = y + oy * hd + ox * d;
      const q = { h, x, y, a, hw, hd, c: cos(a), s: sin(a), r: hypot(hw, hd), end: false, floors: 1, g: eave, fh: 80, eave, rise, roof: 'gable', jet: 0, lev: [{ z0: 0, z1: eave, cut: 0 }], sty: 'mud', tile: false, door: [fx + ox * 16, fy + oy * 16], doorT: -d, out: [ox, oy], front: 0, wide, deep, gap: 0, leg: 0, shop: false, forge: false, hoist: false, lean: 0, lit: rnd(), seed: (rnd() * 1e6) | 0, solid: [], gallery: false, hid: [0, 0, 0, 0], village: true };
      if (id) enclose(w, add, Object.assign(q, { room: id }), id); else q.solid.push(add({ kind: 'house', h, x, y, a, hw, hd, top: eave, roof: 'gable', rise, climb: true, level: 0 })); w.houses.push(q); w.village.cottages.push(h); return q;
    };
    w.rooms = []; const of = (id) => [2 * (INSIDE[id].hw + THICK), 2 * (INSIDE[id].hd + THICK), LID, INSIDE[id].rise];
    const cottage = ([way, t, side, gap, wide, deep, eave, rise, turn], i) => { const id = i === V.home ? 'home' : '', d = R(-0.16, 0.16) * wide; if (id) [wide, deep, eave, rise] = of(id); else { eave *= COTTAGE; rise *= ROOF; } const [x, y, run] = along(V.ways[way], t, side * (V.wide[way] / 2 + gap + deep / 2)); return build(x, y, run + (side * PI) / 2 + turn, wide, deep, eave, rise, id ? -INSIDE[id].doors[0][0] : d, id); };
    const C = V.cottages.map(cottage), back = (h, u, o) => [h.x - h.out[0] * (h.deep / 2 + o) - h.out[1] * u, h.y - h.out[1] * (h.deep / 2 + o) + h.out[0] * u]; w.village.home = C[V.home].h; C[V.home].home = true; C[V.mill].mill = true;
    { const h = C[V.home]; w.spots.home = { x: h.door[0] + h.out[0] * 32, y: h.door[1] + h.out[1] * 32, a: atan2(h.out[1], h.out[0]) }; w.spots.village = { x: V.x, y: V.y }; }

    // The tavern: a lamp by the door, a bench along the wall, empty barrels, and the wood for its fire behind
    { const q = V.tavern, h = build(q.x, q.y, q.out, ...of('tavern'), 0, 'tavern'), front = (u, o) => [h.x + h.out[0] * (h.hd + o) + h.c * u, h.y + h.out[1] * (h.hd + o) + h.s * u], put = (kind, [x, y], o) => add(Object.assign({ kind, x, y, a: h.a }, o)); w.village.tavern = h.h; w.spots.tavern = { x: h.door[0] + h.out[0] * 40, y: h.door[1] + h.out[1] * 40, a: atan2(-h.out[1], -h.out[0]) };
      { const [x, y] = geo.at(h, h.inside.put[0][1], h.inside.put[0][2]); add({ kind: 'chimney', x, y, a: h.a, hw: 13, hd: 13, base: LID + 60, top: LID + h.rise + 34, climb: true }); }
      put('bench', front(-84, 11), { hw: 28, hd: 7, top: 18, low: true }); put('barrel', front(108, 16), { hw: 11, round: true, top: 32, low: true }); put('barrel', front(132, 22), { hw: 11, round: true, top: 32, low: true }); const [x, y] = back(h, 78, 17); add({ kind: 'logs', x, y, a: h.a, hw: 34, hd: 14, top: 28, low: true });
      const [lx, ly] = front(-48, 20); w.lamps.push({ x: lx, y: ly, z: 60, r: 260 }); w.places.push({ name: 'at the tavern', x: h.x, y: h.y, r: 230 }); }

    // The well on the green, the chapel with its graves, and what stands about between the cottages
    const [wx, wy] = along(V.ways[0], 1700, 118); add({ kind: 'well', x: wx, y: wy, hw: 26, round: true, top: 32, low: true });
    { const x = 5662, y = 9172; add({ kind: 'chapel', x, y, hw: 112, hd: 58, a: 0.02, top: 118, roof: 'gable', rise: 78, climb: true }); add({ kind: 'bellcote', x: x - 88, y: y - 2, hw: 10, hd: 17, a: 0.02, base: 168, top: 236, roof: 'gable', rise: 14, climb: true }); for (let i = 0; i < 9; i++) add({ kind: 'grave', x: x - 96 + i * 26 + R(-7, 7), y: y + (i % 2 ? 104 : -100) + R(-12, 12), hw: 9, hd: 3, a: PI / 2 + R(-0.25, 0.25), top: R(16, 26), low: true }); }
    const rail = (x, y, hw, a) => add({ kind: 'fence', x, y, a, hw, hd: 3, top: 38, low: true });
    for (const [i, u, o, hw, hd] of [[2, 6, 74, 78, 56], [9, -3, 72, 68, 52]]) { const h = C[i], [x, y] = back(h, u, o), c = h.c, s = h.s; for (const k of [-1, 1]) rail(x + c * hw * k, y + s * hw * k, hd, h.a + PI / 2); rail(x + s * hd, y - c * hd, hw, h.a); rail(x - s * hd - c * 30, y + c * hd - s * 30, hw - 30, h.a); dress('mire', { x, y, a: h.a, hw: hw - 4, hd: hd - 4 }); add({ kind: 'shed', x: x + s * (hd - 24) + c * (hw - 42), y: y - c * (hd - 24) + s * (hw - 42), a: h.a + PI, hw: 32, hd: 18, top: 34, roof: 'lean', rise: 14, climb: true }); } // two pens, open at one corner
    for (const i of [4, 5, 8]) { const h = C[i], [x, y] = back(h, (i % 2 ? 1 : -1) * h.wide * 0.18, 17); add({ kind: 'logs', x, y, a: h.a, hw: 34, hd: 14, top: 28, low: true }); }
    for (const [i, u, o] of [[10, -20, 44], [8, 0, 96], [0, 36, 44]]) { const h = C[i], [x, y] = back(h, u, o), p = add({ kind: 'hay', x, y, a: h.a, hw: 40, hd: 32, top: R(44, 52), soft: true, low: true, old: true }); hides.push([p, { x, y, r: 54, kind: 'hay' }]); }
    // Trees between the cottages. The last four make ways for the wolf from the wood over the village, tree, tree, roof (tests/limbs.test.js): off the street and the field, before no door, and none on the neighbour's ground (spots.neighbour.fight) or in the way of the closed carriage, which turns round the last one
    for (const [x, y, h, crown, kind, r] of [[5212, 8036, 128, 66], [5740, 8560, 140, 70], [5298, 9138, 120, 62], [5392, 7236, 184, 104, 'oak', 13], [5058, 8204, 206, 108, 'oak', 14], [5160, 8418, 152, 88], [5400, 9260, 150, 88]]) { add({ kind: 'tree', x, y, hw: r || 9, round: true, base: -20, top: h, climb: true }); w.trees.push({ x, y, r: r || 9, h, crown, kind: kind || 'fruit', z: 0 }); }
    dress('field', { ...field, a: 0, n: 15, m: 3, poor: true }); dress('field', { x: 6032, y: 7820, hw: 86, hd: 470, a: 0, n: 18, m: 1, poor: true });
    w.parts.push(...made); for (const [p, h] of hides) { h.part = w.parts.indexOf(p); w.hides.push(h); }
    for (const [i, r] of [[V.mill, 230], [6, 220]]) { const h = C[i]; w.lamps.push({ x: h.door[0] + h.out[1] * 30, y: h.door[1] - h.out[0] * 30, z: 60, r }); } w.places.unshift({ name: 'by the chapel', x: 5640, y: 9170, r: 260 }); w.places.push({ name: 'in the village', x: 5480, y: 7760, r: 690 }, { name: 'in the village', x: 5400, y: 8760, r: 780 }, { name: 'on the west road', x: 5790, y: 6300, r: 390 });
  }

  // ---- Alleys: ways under houses and between them, out of sight of the street
  /* Seen from no street, lit by no lamp and on nobody's beat: from nearly everywhere in a street one of these places lies within 12 m, and each has room for the wolf and somebody he holds. Found once by a search over the finished town and written down, so nothing is thrown here.
   * under [house, side, kind]: the ground floor gives way on one side (1 or -1 along the front), the floors above stay. Kind d ends at a wall, s goes straight through to the yard, z leaves at the other back corner. In every one a stack of wood or a wall of boards hides a corner behind the front from the street.
   * More letters: w a wall of its own beside the way, p a post at the back corner, b boards where there is no depth for wood, t the door moves, c the hatch in front of it goes.
   * pair [house, side, kind, next house, how much]: the same, but part of the way lies under the next house, or beside it (n: that one is only made narrower).
   * gap [house, next house, how much of the one, of the other]: an open alley 96 wide. pen [x, y, heading]: three walls of boards on open ground, their backs to the street. */
  const WAYS = { seed: 7, wide: 94, back: 22, gap: 96,
    under: [[29, -1, 'sptc'], [35, -1, 'zt'], [39, 1, 'dbt'], [41, 1, 'zpt'], [43, 1, 'zwp'], [45, 1, 'dwbt'], [46, 1, 'dw'], [57, 1, 'zt'], [63, -1, 'dwt'], [67, 1, 'dwbt'], [70, -1, 'dwt'], [74, 1, 'dt'], [79, 1, 'dw'], [80, -1, 'dwt'], [88, 1, 'd'], [91, -1, 'dt'], [100, 1, 'dwbt'], [104, 1, 'dt'], [107, -1, 'dbt'], [111, -1, 's'], [113, -1, 'dwt'], [116, 1, 'dwbt'], [117, -1, 'd'], [119, 1, 'dw'], [122, -1, 'dwt'], [138, -1, 'dbt'], [140, 1, 'zwpc'], [146, 1, 'zwbt'], [148, -1, 'zwbt'], [152, 1, 'dw'], [154, -1, 'dwb'], [156, -1, 'zpt'], [164, -1, 'zwpt'], [165, 1, 'zwbt'], [166, -1, 'spt'], [169, 1, 'dwbtc'], [170, -1, 'dwc'], [172, 1, 'spt'], [173, -1, 'd'], [175, -1, 'dw'], [177, 1, 'zwt'], [181, 1, 'spt'], [190, -1, 'sbt'], [204, 1, 'dbt'], [210, -1, 'dwt'], [216, 1, 'dwbt'], [221, 1, 'zpt'], [223, -1, 'swt'], [230, -1, 'swbt'], [236, -1, 'dwbt'], [241, -1, 'dbt'], [242, 1, 'zwpbt'], [253, -1, 'zw'], [261, 1, 'dbt'], [269, -1, 'dt'], [278, 1, 'dwbt'], [299, 1, 'zt'], [312, 1, 'dbt'], [326, 1, 'dbt'], [331, 1, 'dwbt'], [348, 1, 'dwbt'], [349, -1, 'dwt'], [354, 1, 'dwt'], [355, -1, 'dbt'], [364, -1, 'dwbt'], [378, -1, 'dbt'], [380, -1, 'dwt'], [389, 1, 'dt'], [404, -1, 'dbt'], [409, 1, 'dwt'], [419, 1, 'dwbt'], [421, 1, 'dwbt'], [425, -1, 'dwbt'], [426, -1, 'dw'], [430, 1, 'dbt'], [440, 1, 'dbt'], [460, -1, 'dbt'], [470, 1, 'dwbt'], [474, 1, 'dwbt'], [480, 1, 'dwbt'], [503, 1, 'dwb'], [506, 1, 'swt'], [509, -1, 'dwbt'], [521, -1, 'dwbt'], [526, -1, 'dw'], [532, -1, 'swt'], [536, -1, 'dwbt'], [551, -1, 'sbt'], [553, 1, 'dwbt'], [572, 1, 'sbt'], [578, -1, 'dbt'], [589, -1, 'dbt'], [609, -1, 'zwt'], [613, 1, 'dwt'], [615, -1, 'dwbt'], [621, 1, 'spbt'], [633, 1, 'dwt'], [634, -1, 'dt'], [653, -1, 'zw'], [656, 1, 'zwpb'], [661, -1, 'dwbt'], [670, -1, 'zwt'], [675, 1, 'dwb'], [702, -1, 'dwbtc'], [707, -1, 'dwbt'], [709, 1, 'dw'], [710, -1, 'dwt'], [723, -1, 'dwbt'], [728, 1, 'dbt'], [734, -1, 'swbt'], [739, 1, 'db'], [746, 1, 'sbt'], [750, -1, 'swbt'], [761, 1, 'dwbt'], [765, -1, 'st'], [773, 1, 'sbt'], [779, -1, 'dwbtc'], [780, 1, 'zwbt'], [784, -1, 'spt'], [795, 1, 'dbt'], [805, 1, 'db'], [816, -1, 'dwt'], [819, 1, 'dwbt'], [839, -1, 'dw'], [847, -1, 'dwbt'], [848, 1, 'dw'], [854, 1, 'st'], [856, 1, 'zwpbt'], [949, -1, 'dbt'], [955, 1, 'dbt'], [971, -1, 'dbtc'], [1161, 1, 'dwt']],
    pair: [[25, -1, 'st', 26, 24], [36, 1, 'd', 37, 24], [48, -1, 'zbt', 49, 33], [51, -1, 'dbtu', 52, 43], [53, -1, 'dt', 54, 24], [59, 1, 'zt', 60, 24], [77, 1, 'zbt', 78, 27], [83, 1, 's', 84, 24], [86, 1, 'dtc', 85, 24], [108, 1, 'd', 109, 24], [120, 1, 'zbtu', 121, 46], [124, -1, 'dbtc', 123, 42], [127, 1, 'z', 126, 24], [250, -1, 'd', 249, 24], [259, -1, 'dc', 258, 24], [264, 1, 'dtn', 263, 24], [276, -1, 'dbt', 275, 47], [302, -1, 'db', 301, 24], [329, -1, 'dtn', 330, 24], [340, 1, 'sbtu', 339, 46], [366, -1, 'd', 365, 24], [397, 1, 'dbu', 396, 60], [410, -1, 'sbtn', 411, 30], [422, 1, 'sbtn', 423, 31], [446, -1, 'dbt', 445, 36], [450, 1, 'dbtu', 449, 42], [471, -1, 'dbtu', 472, 50], [484, -1, 'dbtu', 483, 36], [515, -1, 'dbt', 516, 40], [556, 1, 'dbt', 555, 40], [561, -1, 'dbtn', 562, 43], [601, -1, 'dbt', 602, 33], [604, -1, 'd', 603, 24], [645, 1, 'dbtn', 646, 24], [664, -1, 'dbn', 663, 24], [674, -1, 's', 673, 24], [679, 1, 'dbtn', 680, 57], [687, 1, 'dbtn', 688, 24], [697, -1, 'dbtu', 696, 39], [770, 1, 'dbt', 769, 44], [822, 1, 'db', 821, 33], [830, 1, 'sn', 829, 24], [837, -1, 'dbtu', 838, 49], [849, -1, 'dbu', 850, 70], [858, 1, 's', 857, 24], [1057, -1, 'dbtn', 1058, 32]],
    gaps: [[71, 72, 75, 19], [133, 132, 54, 40], [142, 141, 48, 46], [195, 194, 62, 32], [197, 198, 55, 39], [203, 202, 51, 43], [205, 206, 47, 47], [209, 208, 47, 47], [228, 229, 47, 47], [254, 255, 47, 47], [280, 279, 30, 64], [320, 319, 60, 34], [335, 336, 47, 47], [342, 343, 47, 47], [352, 353, 47, 47], [381, 382, 58, 36], [388, 387, 47, 47], [390, 391, 17, 77], [447, 448, 47, 47], [490, 491, 47, 47], [511, 512, 47, 47], [544, 543, 39, 55], [742, 743, 40, 54], [751, 752, 41, 53], [907, 908, 58, 36], [940, 941, 63, 31], [1091, 1092, 45, 49], [1102, 1103, 61, 33], [1146, 1147, 67, 27]],
    pens: [[11280, 7510, 3.16], [12300, 9820, 4.64], [13620, 9730, 1.49], [15420, 10600, -0.01], [15450, 1150, 3.17], [6990, 10690, -0.01], [7680, 10690, 0.02], [9000, 4630, 0.11], [9390, 5860, 3.18], [9570, 4690, 0.03]],
  };
  /* Along the front of a house (t) and out from its middle toward the street (d). */
  const onHouse = (h, t, d) => [h.x + h.out[0] * d - h.out[1] * t, h.y + h.out[1] * d + h.out[0] * t], alongHouse = (h, x, y) => (y - h.y) * h.out[0] - (x - h.x) * h.out[1];
  /* What stands on the ground of a house with a way under it, as [from, to along the front, from, to out from the middle]: in front the piece with the door, the wall behind, and the stack that hides the corner. give: how much of the way lies outside the house. */
  function undercroft(h, m, kind, give) {
    const W = h.wide / 2, D = h.deep / 2, F = D - h.lev[0].cut, e = /w/.test(kind) ? 8 : 0, S = min(WAYS.wide - give, h.wide - e - 52), face = h.deep - h.lev[0].cut > 176 ? 42 : 30, B = W - e - S, far = /z/.test(kind), len = min(84, F + D - face - (far ? 60 : WAYS.back + 58)), thick = /b/.test(kind) ? 2.5 : 15, K = WAYS.back - D, turn = ([a, b, c, d]) => (m > 0 ? [a, b, c, d] : [-b, -a, c, d]);
    const legs = [[-W, B, F - face, F], far ? [WAYS.wide - W, W, -D, K] : /s/.test(kind) ? [-W, B, -D, K] : [-W, W, -D, K]]; if (e) legs.push([W - e, W, K, F]); if (/p/.test(kind)) { const x = far ? -W : W - 12; legs.push([x, x + 12, -D, 12 - D]); }
    return { legs: legs.map(turn), stack: turn([B - 2 * thick, B, F - face - len, F - face]), thick, front: turn(legs[0]), mid: m * (B + (S + give) / 2), room: [(m * (B - 2 * thick - W)) / 2, F - face - 26], by: F - face - len - 28, back: m * (far ? WAYS.wide / 2 - W : B + (S + give) / 2), F, D };
  }
  function passages(w) {
    const Q = WAYS; w.alleys = []; if (w.seed !== Q.seed) return w; const made = [], gone = new Set(), changed = new Set(), add = (o) => { const p = geo.part(o); made.push(p); return p; };
    const box = (h, [t0, t1, d0, d1], o) => { const [x, y] = onHouse(h, (t0 + t1) / 2, (d0 + d1) / 2), t = (t1 - t0) / 2, d = (d1 - d0) / 2; return { x, y, a: h.a, hw: h.end ? d : t, hd: h.end ? t : d, ...o }; };
    /* Where on its front the door of a house is; what hangs beside it goes with it, on the side away from the way (m), over the wall between from and to. */
    const door = (h, t, m, from, to) => { const was = h.door, [x, y] = onHouse(h, t, h.deep / 2 + 16), l = w.lamps.find((q) => hypot(q.x - was[0], q.y - was[1]) < 36); if (l) { const k = clamp(t + (m ? -m * 28 : -34), from + 7, to - 7) - t; l.x = x - h.out[1] * k; l.y = y + h.out[0] * k; } h.door = [x, y]; h.doorT = h.end ? t : -t; };
    /* The ground floor becomes legs: h.legs in the frame of the house, for the drawing. */
    const open = (h, legs) => {
      const c = h.lev[0].cut, all = h.solid; if (all.length > 1) gone.add(all.shift()); else { all[0].base = h.g; geo.turn(all[0]); h.lev = [{ z0: 0, z1: h.g, cut: c }, { z0: h.g, z1: h.eave, cut: c }]; }
      for (const l of legs) add({ kind: 'house', h: h.h, level: 0, climb: true, ...box(h, l, { base: 0, top: h.g }) }); h.legs = legs.map(([a, b, d, e]) => (h.end ? [d, a, e, b] : [-b, d, -a, e])); h.gap = 1; h.leg = 41; h.shop = false;
    };
    const bare = (h, m) => { h.hid[h.end ? (m > 0 ? 0 : 1) : m > 0 ? 3 : 2] = 0; }; // nothing covers that side any more
    /* A house gets narrower by a on side m. */
    const narrow = (h, m, a) => {
      const t = alongHouse(h, ...h.door), k = h.end ? 'hd' : 'hw', dx = (h.out[1] * m * a) / 2, dy = (-h.out[0] * m * a) / 2; for (const o of [h, ...h.solid]) { o[k] -= a / 2; o.x += dx; o.y += dy; if (o !== h) geo.turn(o); delete o.ledges; } h.wide -= a; h.r = hypot(h.hw, h.hd); bare(h, m); changed.add(h);
      const e = h.wide / 2 - 24, T = clamp(t + (m * a) / 2, -e, e); door(h, T, T === t + (m * a) / 2 ? 0 : m, -h.wide / 2, h.wide / 2); for (const p of w.parts) if (p.kind === 'chimney' && hypot(p.x - h.x, p.y - h.y) < h.r + a && p.base === h.eave) { const [u, v] = geo.local(h, p.x, p.y), [x, y] = geo.at(h, clamp(u, 16 - h.hw, h.hw - 16), clamp(v, 16 - h.hd, h.hd - 16)); p.x = x; p.y = y; }
    };
    const nook = (kind, x, y, r) => w.hides.push({ x, y, r, kind, z: 0, two: 1 }), low = (h, l, o) => add({ low: true, ...box(h, l, o) });
    const way = (h, m, kind, o, b, slot) => {
      const q = undercroft(h, m, kind, o ? b + slot : 0), W = h.wide / 2, at = (t, d) => onHouse(h, t, d), wood = q.thick > 10; open(h, q.legs); { const [a, z] = q.front; door(h, /t/.test(kind) ? (a + z) / 2 : alongHouse(h, ...h.door), m, a, z); }
      if (o && /n/.test(kind)) { narrow(o, -m, b); bare(h, m); } else if (o) { const O = o.wide / 2, l = m > 0 ? [b - O, O] : [-O, O - b]; open(o, [[...l, -o.deep / 2, o.deep / 2 - o.lev[0].cut]]); door(o, /u/.test(kind) ? (l[0] + l[1]) / 2 : alongHouse(o, ...o.door), -m, ...l); }
      if (/c/.test(kind)) for (const x of [h, o]) if (x) for (const i of w.hides.filter((i) => i.kind === 'hatch' && abs(alongHouse(x, i.x, i.y)) < x.wide / 2 && hypot(i.x - x.x, i.y - x.y) < x.deep / 2 + 40)) { gone.add(w.parts[i.part]); w.hides.splice(w.hides.indexOf(i), 1); }
      const s = q.stack, turned = h.a + (h.end ? 0 : PI / 2), [sx, sy] = at((s[0] + s[1]) / 2, (s[2] + s[3]) / 2); add({ kind: wood ? 'logs' : 'palings', x: sx, y: sy, a: turned, hw: (s[3] - s[2]) / 2, hd: q.thick, top: wood ? 50 : 70 /* over it a body can be slung */, climb: true, low: wood, thin: !wood, plain: 1 });
      const [rx, ry] = at(...q.room), l = [at(q.mid, q.D + 34), at(q.mid, q.by)]; if (!/d/.test(kind)) l.push(...(/z/.test(kind) ? [at(q.back, q.by)] : []), at(q.back, -q.D - 40)); nook(wood ? 'woodpile' : 'passage', rx, ry, clamp(s[3] - s[2] - 26, 30, 50)); w.alleys.push({ kind: /d/.test(kind) ? 'dead' : /z/.test(kind) ? 'crooked' : 'through', house: h.h, w: Q.wide, l, room: [at(q.room[0], q.by), [rx, ry]] });
      // What stands in it: a rain butt in the corner of a dead end, sacks by the wood
      if (/d/.test(kind) && h.h % 5 === 0) { const [x, y] = at(m * (abs(q.mid) + Q.wide / 2 - 14), Q.back - q.D + 13); add({ kind: 'barrel', x, y, hw: 11, round: true, top: 38, low: true }); }
    };
    for (const [h, m, kind] of Q.under) way(w.houses[h], m, kind); for (const [h, m, kind, o, b] of Q.pair) { const A = w.houses[h], B = w.houses[o]; way(A, m, kind, B, b, abs(alongHouse(A, B.x, B.y)) - (A.wide + B.wide) / 2); }
    for (const [h, o, a, b] of Q.gaps) {
      const A = w.houses[h], B = w.houses[o]; narrow(A, 1, a); narrow(B, -1, b); const t = A.wide / 2 + Q.gap / 2, deep = min(A.deep, B.deep) / 2 - 24; w.alleys.push({ kind: 'open', house: h, w: Q.gap, l: [onHouse(A, t, A.deep / 2 + 34), onHouse(A, t, -deep)] });
      const [x0, y0] = onHouse(A, A.wide / 2 + 1, 0), z = min(A.g, B.g) + 34; if (h % 2 && min(A.eave, B.eave) > z + 6) w.dress.push({ k: 'wash', x: x0, y: y0, dx: -A.out[1], dy: A.out[0], g: Q.gap - 2, z0: z, z1: z, n: h });
    }
    for (const [x, y, a] of Q.pens) { const at = (u, v) => [x + u * cos(a) - v * sin(a), y + u * sin(a) + v * cos(a)]; for (const [u, v, hw, k] of [[0, -32, 56, 0], [-54, 0, 32, 1], [54, 0, 32, 1]]) { const [px, py] = at(u, v); add({ kind: 'palings', x: px, y: py, hw, hd: 2.5, a: a + (k * PI) / 2, top: 82, climb: true, thin: true, plain: 1 }); } nook('midden', ...at(0, -4), 40); w.alleys.push({ kind: 'pen', w: 103, l: [at(0, 110), at(0, 58)], room: [at(0, 58), at(0, -4)] }); }
    change(w, gone, made); w.narrowed = [...w.houses, ...w.wings].filter((q) => !q.room && !q.upper && !q.village && [...changed].some((h) => hypot(q.x - h.x, q.y - h.y) < h.r + q.r + 20)); return w; // their neighbours have other room to climb now
  }

  // ---- Places to hide a body, near where people walk
  /* The next one is at most `alley` away along an alley and `wide` along any other street, and two stand at least `apart`. */
  const REACH = { alley: 460, wide: 1100, apart: 300 };
  /* hw, hd: the room it needs, with its back (+v) to a wall. r: how near counts as inside, small for a hatch, because nobody is hidden by standing on one. z: how high somebody lies in it. flat: it lies in the street itself and is walked over. */
  const PLACE = { hatch: { hw: 27, hd: 16, r: 24, z: -70, flat: true }, barrels: { hw: 60, hd: 20, r: 60, z: 0 }, cart: { hw: 70, hd: 24, r: 66, z: 18 }, hay: { hw: 42, hd: 25, r: 66, z: 4 }, bush: { hw: 40, hd: 34, r: 50, z: 0 } };
  /* Runs last, on a finished world and with its own dice, so that the rest of the town stays exactly as it is. New parts and hides only go on the end of the lists. */
  function* hiding(w) {
    const rnd = WW.dice(w.seed * 131 + 29), N = w.streets.nodes, at = N.map(() => []), marks = [], cells = new Map(), key = (x, y) => ((x / 400) | 0) * 100 + ((y / 400) | 0);
    for (const e of w.streets.edges) { // the streets inside the walls, with a mark every 60 along each
      if (e.village || /wood|west road|the bridge/.test(e.name)) continue; const a = N[e.a], b = N[e.b], L = hypot(b.x - a.x, b.y - a.y), q = { a: e.a, b: e.b, w: e.w, x: a.x, y: a.y, L, c: (b.x - a.x) / L, s: (b.y - a.y) / L, alley: e.w < 100, m: [] }; at[e.a].push(q); at[e.b].push(q);
      for (let t = 0; t <= L; t += 60) { const m = { q, t, x: a.x + q.c * t, y: a.y + q.s * t, near: false, n: 0 }; q.m.push(m); marks.push(m); } for (let i = ((min(a.x, b.x) / 400) | 0) - 1; i <= ((max(a.x, b.x) / 400) | 0) + 1; i++) for (let j = ((min(a.y, b.y) / 400) | 0) - 1; j <= ((max(a.y, b.y) / 400) | 0) + 1; j++) { const k = i * 100 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
    }
    /* The nearest street: t along it, d from its middle, off from its edge. */
    const street = (x, y) => { let q = null, t = 0, d = 1e9, off = 1e9; for (const o of cells.get(key(x, y)) || []) { const px = x - o.x, py = y - o.y, u = clamp(px * o.c + py * o.s, 0, o.L), v = hypot(px - o.c * u, py - o.s * u); if (v - o.w / 2 < off) { off = v - o.w / 2; q = o; t = u; d = v; } } return q && { q, t, d, off }; };
    /* Is there a straight way from a street to within r of a place, wide enough for the wolf and what he drags? */
    const way = (o, x, y, r) => { for (const k of [0, -60, 60]) { const t = clamp(o.t + k, 0, o.q.L), X = o.q.x + o.q.c * t, Y = o.q.y + o.q.s * t, d = hypot(x - X, y - Y); let ok = true; for (let u = 16; ok && u < d - r; u += 16) ok = geo.clear(X + ((x - X) * u) / d, Y + ((y - Y) * u) / d, 24, 0, 60); if (ok) return { q: o.q, t, d }; } return null; };
    /* Every mark that has a place near enough in o, from the middle of the street it is reached from and round the corners. */
    const spread = (o, f) => { const best = new Map(), see = (m, d) => { if (d <= (m.q.alley ? REACH.alley : REACH.wide)) f(m); }, go = (n, d) => { if (d > REACH.wide || best.get(n) <= d) return; best.set(n, d); for (const q of at[n]) { const fwd = q.a === n; for (const m of q.m) see(m, d + (fwd ? m.t : q.L - m.t)); go(fwd ? q.b : q.a, d + q.L); } }; for (const m of o.q.m) see(m, abs(m.t - o.t) + o.d); go(o.q.a, o.d + o.t); go(o.q.b, o.d + o.q.L - o.t); };
    let stamp = 0; const gain = (o) => { let n = 0; stamp++; spread(o, (m) => { if (m.n !== stamp) { m.n = stamp; if (!m.near) n += m.q.alley ? 1 : 0.4; } }); return n; }, serve = (o) => spread(o, (m) => { m.near = true; });
    const dress = w.dress.filter((d) => d.k === 'garden' || d.k === 'hides' || d.k === 'poles'), spots = Object.values(w.spots), front = w.houses.filter((h) => h.y < QUAY && !h.village), old = w.hides.filter((h) => h.x > WEST && h.y < QUAY);
    /* Room for it, and doors, lamps, streets and the way past left alone. */
    const fits = (o, K) => {
      const c = cos(o.a), s = sin(o.a), P = (u, v) => [o.x + u * c - v * s, o.y + u * s + v * c], open = (u, v, r) => geo.clear(...P(u, v), r, 0, 70); if (o.x < WEST + 90 || o.x > EAST - 90 || o.y < NORTH + 90 || o.y > QUAY - 190 || !open(0, 0, K.hd - 1) || [-55, 0, 55].some((u) => !open(u, -K.hd - 29, K.flat ? 20 : 27))) return false; // room in front for the biggest wolf to walk past with somebody behind him
      for (const q of spots) if (hypot(q.x - o.x, q.y - o.y) < 260) return false; for (const q of old) if (hypot(q.x - o.x, q.y - o.y) < REACH.apart * 0.7) return false;
      const R = K.hd - 1, n = max(1, Math.ceil((K.hw - R) / R)); for (let i = -n; i <= n; i++) if (i && !open((i / n) * (K.hw - R), 0, R)) return false; for (const u of [-1, 0, 1]) for (const v of [-1, 1]) { if (u && !open(u * (K.hw - 5), v * (K.hd - 5), 4)) return false; if (!K.flat) { const e = street(...P(u * K.hw, v * K.hd)); if (e && e.off < 8) return false; } }
      const by = (x, y, u, v) => abs((x - o.x) * c + (y - o.y) * s) < K.hw + u && abs((y - o.y) * c - (x - o.x) * s) < K.hd + v; for (const l of w.lamps) if (by(l.x, l.y, 8, 8)) return false;
      for (const d of dress) if (abs(d.x - o.x) < 200 && abs(d.y - o.y) < 200) { const [u, v] = [(o.x - d.x) * cos(d.a) + (o.y - d.y) * sin(d.a), (o.y - d.y) * cos(d.a) - (o.x - d.x) * sin(d.a)]; if (abs(u) < d.hw + 34 && abs(v) < (d.hd || 14) + 34) return false; }
      if (K.flat) return true; for (const h of front) if (abs(h.door[0] - o.x) < 140 && abs(h.door[1] - o.y) < 140 && by(h.door[0], h.door[1], 34, 60)) return false; return true;
    };
    /* Would it shut a way? The free squares round it hang together in as many pieces with it as without. */
    const shuts = (o) => {
      const K = PLACE[o.kind], n = 25, c = cos(o.a), s = sin(o.a), free = [], pieces = () => { const seen = new Uint8Array(n * n); let k = 0; for (let i = 0; i < n * n; i++) { if (!free[i] || seen[i]) continue; const l = [i]; seen[i] = 1; for (const q of l) for (const d of [q % n ? q - 1 : -1, q % n < n - 1 ? q + 1 : -1, q - n, q + n]) if (free[d] && !seen[d]) { seen[d] = 1; l.push(d); } if (l.length > 3) k++; } return k; };
      for (let i = 0; i < n * n; i++) free.push(geo.clear(o.x + ((i % n) - 12) * 20, o.y + (((i / n) | 0) - 12) * 20, 17, 0, 60)); const was = pieces(); for (let i = 0; i < n * n; i++) { const x = ((i % n) - 12) * 20, y = (((i / n) | 0) - 12) * 20; if (abs(x * c + y * s) < K.hw + 17 && abs(y * c - x * s) < K.hd + 17) free[i] = false; } return pieces() > was;
    };
    // What could stand where: hatches at the fronts of houses, a good step from the door, and the rest against walls off the street
    const list = [], offer = (kind, x, y, a) => { const K = PLACE[kind], o = { kind, x, y, a }, r = K.flat ? 20 : K.hd + 26, X = x + sin(a) * r, Y = y - cos(a) * r, e = street(X, Y); if (!e || e.d > 300 || (!K.flat && e.off < 8)) return false; if (!fits(o, K)) return false; const q = way(e, X, Y, 0); if (!q) return false; q.d += K.flat ? 10 : 30; list.push(Object.assign(o, q)); return true; };
    for (const h of front) { yield; if (h.gap || h.gallery || h.inn !== undefined) continue; const [ox, oy] = h.out, K = PLACE.hatch, d = h.deep / 2 - h.lev[0].cut + K.hd + 0.5, D = (h.door[1] - h.y) * ox - (h.door[0] - h.x) * oy; for (const k of [-1, 1]) { const a = D + k * (22 + K.hw), b = k * (h.wide / 2 - K.hw - 5); if ((b - a) * k < 0) continue; const u = lerp(a, b, rnd()); offer('hatch', h.x + ox * d - oy * u, h.y + oy * d + ox * u, atan2(ox, -oy)); } }
    const kinds = ['barrels', 'cart', 'hay', 'bush']; for (let i = 0, n = w.parts.length; i < n; i++) { const p = w.parts[i]; if (!(i & 15)) yield; if (p.base > 1 || p.round || p.top < 44 || p.x < WEST || p.y > QUAY || !/^(house|shed|wall|yardwall|barn)$/.test(p.kind)) continue;
      for (let f = 0; f < 4; f++) { const s = f % 2 ? -1 : 1, L = f < 2 ? p.hd : p.hw, D = f < 2 ? p.hw : p.hd, nx = f < 2 ? s * p.c : -s * p.s, ny = f < 2 ? s * p.s : s * p.c, on = (t, o) => (f < 2 ? geo.at(p, s * (D + o), t) : geo.at(p, t, s * (D + o))); if (L < 34) continue;
        for (let n = 0, ok = false; n < 2 && !ok; n++) { const t = (rnd() * 2 - 1) * (L - 24), k0 = (rnd() * 4) | 0; if (!geo.clear(...on(t, 40), 36, 0, 70)) continue; for (let k = 0; k < 4 && !ok; k++) { const kind = kinds[(k0 + k) % 4]; ok = offer(kind, ...on(t, PLACE[kind].hd + 2), atan2(nx, -ny)); } } } }
    for (const h of old) { yield; const e = street(h.x, h.y), q = e && e.d < 330 && way(e, h.x, h.y, h.r + 20); if (q) serve(q); } // what is there already counts as well
    // Mark by mark, the alleys first: of all that could stand near one with nothing yet, the place that serves the most of them. Real things before hatches, and not always the same
    const count = { hatch: 0, barrels: 0, cart: 0, hay: 0, bush: 0 }, put = []; marks.sort((a, b) => b.q.alley - a.q.alley);
    for (let i = 0; i < marks.length; i++) {
      const m = marks[i]; if (m.near) continue; yield; let best = null, bv = 1;
      for (const o of list) { if (abs(o.x - m.x) > REACH.alley || abs(o.y - m.y) > REACH.alley || put.some((q) => hypot(q.x - o.x, q.y - o.y) < REACH.apart)) continue; const v = gain(o) + (o.kind === 'hatch' ? 0 : 6 - count[o.kind] * 0.15); if (v > bv) { bv = v; best = o; } }
      if (best && !PLACE[best.kind].flat && best.kind !== 'bush' && shuts(best)) { list.splice(list.indexOf(best), 1); i--; continue; } m.near = true; if (!best) continue; serve(best); put.push(best); count[best.kind]++;
    }
    for (const o of put) {
      const K = PLACE[o.kind], add = (p) => w.parts.push(geo.part(Object.assign({ a: o.a, hw: K.hw, hd: K.hd, low: true }, p))), at = (u, v) => ({ x: o.x + u * cos(o.a) - v * sin(o.a), y: o.y + u * sin(o.a) + v * cos(o.a) }), h = { x: o.x, y: o.y, r: K.r, kind: o.kind, a: o.a, z: K.z };
      if (o.kind === 'hatch') add({ kind: 'hatch', ...at(0, 0), top: 3, roof: 'lean', rise: 9, thin: true }); else if (o.kind === 'hay') add({ kind: 'hay', ...at(0, 0), top: lerp(44, 56, rnd()), soft: true }); else if (o.kind === 'cart') { add({ kind: 'cart', ...at(-20, 0), hw: 46, hd: K.hd, top: 40, soft: true }); Object.assign(h, at(-20, 0)); }
      else if (o.kind === 'barrels') { for (const k of [-1, 1]) add({ kind: 'cask', ...at(k * 46, 4), hw: 13, round: true, top: 32 }); w.dress.push({ k: 'cover', x: o.x, y: o.y, a: o.a, hw: K.hw, hd: K.hd, h: 34 }); } if (o.kind !== 'bush') h.part = w.parts.length - 1; w.hides.push(h);
    }
    geo.use(w); return w;
  }

  // ---- The houses grow to their real height
  /* STOREY for the walls, ROOF for what is above the eaves. What stands on a house goes with it (riders), and so do the two ends of every gap from roof to roof (links). Nothing moves on the ground, and no dice are thrown. */
  function grow(w, links, riders) {
    const share = (h, z) => (h.rise ? (z - h.eave) / h.rise : 0), was = new Map(), solid = new Set(); for (const l of links) { l.f0 = share(l.a, l.z0); l.f1 = share(l.b, l.z1); }
    for (const h of [...w.houses, ...w.wings]) {
      const of = h.lap === undefined ? null : w.houses[h.h] /* a wing stays under the roof it leans on */, eave = h.eave, up = (z) => (z >= eave ? h.eave : z * STOREY); was.set(h, eave + h.rise); h.floors = min(h.floors, MOST[h.tower ? 1 : 0]); h.g *= STOREY; h.fh *= STOREY; h.lean /= STOREY; // it hangs over the street no further than it did
      h.eave = h.g + (h.floors - 1) * h.fh; h.rise *= ROOF; if (of) { h.eave = min(h.eave, of.eave - 3); if (!of.end) h.rise = min(h.rise, of.eave + of.rise - h.eave - 6); }
      for (const l of h.lev) { l.z0 = up(l.z0); l.z1 = up(l.z1); } for (const p of h.solid) { p.base = up(p.base); p.top = up(p.top); if (p.roof !== 'flat') p.rise = h.rise; geo.turn(p); solid.add(p); }
    }
    for (const p of w.parts) if (p.kind === 'house' && !solid.has(p)) { p.top *= STOREY; geo.turn(p); } // the legs of a house over an alley
    for (const [h, p] of riders) { if (p.k === 'flag') { p.z = h.eave; continue; } if (p.kind === 'ramp') p.rise = h.g; else if (p.kind === 'gallery') { p.top = h.g; p.base = h.g - 7; } else { p.top += h.eave + h.rise - was.get(h); p.base = h.eave; } geo.turn(p); }
    for (const l of links) { l.z0 = l.a.eave + l.f0 * l.a.rise; l.z1 = l.b.eave + l.f1 * l.b.rise; }
  }

  // ---- Ledges: beams, sills and string courses that stick out far enough to hold on to
  const FIRST = 132, NEXT = 118, ROOM = 15, LOW = FIRST - 7, RUNG = NEXT - 19; // the first one above the ground at the highest, from one to the next at the most (a storey), and half the room a climber needs; a plain wall up to LOW needs none, and one row of them serves RUNG more of it
  WW.LEDGE = { FIRST, NEXT };
  /* Heights that lead up a plain wall: the first a good jump above the ground, the others even, the last within reach of the top. */
  const courses = (top) => { if (top <= LOW) return []; const n = Math.ceil((top - LOW) / RUNG - 0.01), d = top / (n + 1.25); return Array.from({ length: n }, (_, i) => d * (1.25 + i)); };
  /* Which buildings have them, besides the houses: how far they stick out, on which sides (0 +u, 1 -u, 2 +v, 3 -v), and the heights where windows or doors set them. */
  const TOWER = [111, 199, 288, 376, 465, 553, 642], COURSE = { keep: [8, null, TOWER.slice(0, 6)], turret: [5], forehouse: [6], belltower: [8], gatetower: [7], wall: [5, [2, 3], [104, 168]], parapet: [5, [2, 3], [104, 168]], hall: [7, null, [106, 204, 286]], weighhouse: [5, null, [115]], aisle: [6, [3], [42]], barn: [5, null, [96]], crane: [5, null, [124]], mill: [7, null, [112, 206]] };
  const spot = (p, f, t, o) => { const d = (f % 2 ? -1 : 1) * ((f < 2 ? p.hw : p.hd) + o); return f < 2 ? geo.at(p, d, t) : geo.at(p, t, d); }; // a place o in front of one side
  const ledges = (w, some) => atOnce(allLedges(w, some));
  function* allLedges(w, some) { // some: only these houses, when something beside them has changed
    /* The stretches of one side of a part where a climber has room to hang from z, each as long as the wall lies open there. */
    const open = (p, f, z, out) => {
      const long = p.round ? p.hw * 0.62 : f < 2 ? p.hd : p.hw, at = (t, o) => spot(p, f, t, o), room = (t) => { const [x, y] = at(t, out + ROOM + 1); return geo.clear(x, y, ROOM, z - 50, 50); }, bare = (t) => { const [x, y] = at(t, 4); return geo.clear(x, y, 3, z - 20, 18); }, l = [];
      const n = Math.ceil((2 * long) / 13), T = (i) => lerp(-long + 1, long - 1, i / n); for (let i = 0, a = -1; i <= n + 1; i++) { const ok = i <= n && room(T(i)); if (ok && a < 0) a = i; if (!ok && a >= 0) { let u = T(a), v = T(i - 1); if (v - u >= 24) { for (let k = 0; k < 14 && u > -long && bare(max(-long + 1, u - 2)); k++) u = max(-long, u - 2); for (let k = 0; k < 14 && v < long && bare(min(long - 1, v + 2)); k++) v = min(long, v + 2); if (v - u >= 40) l.push({ f, z, a: u, b: v, out }); } a = -1; } }
      return l;
    };
    const stand = (p, f, l, z) => { for (const k of [0.5, 0.2, 0.8, 0.05, 0.95]) { const [x, y] = spot(p, f, lerp(l.a, l.b, k), ROOM + 2); if (z - geo.floorAt(x, y, z - 20) <= FIRST && geo.clear(x, y, ROOM, z - 50, 50)) return true; } return false; };
    const near = (a, b, o) => a.a + o < b.b + 40 && b.a < a.b + o + 40;
    /* Only stretches that can be got to from below and that lead on up to the roof are kept: a beam that sticks out always goes somewhere. */
    const keep = (rows, last) => { // rows: from the lowest up, each { p, off, l }; off: where the middle of that part lies along this side
      const get = rows.map(() => []), up = rows.map(() => []); rows.forEach((r, i) => { for (const l of r.l) if (stand(r.p, l.f, l, l.z) || (i && get[i - 1].some((q) => near(q, l, rows[i - 1].off - r.off)))) get[i].push(l); });
      for (let i = rows.length - 1; i >= 0; i--) up[i] = get[i].filter((l) => last(rows[i], l) || (i < rows.length - 1 && up[i + 1].some((q) => near(l, q, rows[i].off - rows[i + 1].off)))); let n = 0; rows.forEach((r, i) => { for (const l of up[i]) { (r.p.ledges = r.p.ledges || []).push(l); n++; } }); return n;
    };
    const bars = new Set(); for (const h of some || [...w.houses, ...w.wings]) { yield; h.held = [0, 0, 0, 0]; if (h.village) continue; /* low enough to jump up to */ for (let k = 0; k < 4; k++) { // k counts the walls as the drawing does; the side of the part is k ^ 2
      const f = k ^ 2, end = k > 1 && h.roof === 'gable', top = h.solid[h.solid.length - 1], front = k === h.front, zs = []; for (let i = front && h.gallery ? 2 : 1; i < h.floors; i++) zs.push(h.g + (i - 1) * h.fh + 3); if (end || h.floors === 1) zs.push(h.eave - 6);
      const rows = zs.map((z) => { const p = h.solid.find((q) => q.base < z - 2 && q.top >= z), tilt = h.lean && h.front >= 0 ? h.lean * z : 0, [u, v] = geo.local(h, p.x, p.y); return { p, off: f < 2 ? v : u, l: open(p, f, z, 5 + (front ? tilt : 0)) }; });
      h.held[k] = keep(rows, (r, l) => { for (let i = 0; i < 9; i++) { const t = lerp(l.a, l.b, i / 8), z = end ? geo.topAt(top, 0, clamp(t + r.off - (f < 2 ? geo.local(h, top.x, top.y)[1] : 0), -top.hd, top.hd)) : h.eave; if (z - l.z <= NEXT && geo.clear(...spot(r.p, f, t, l.out + ROOM + 1), ROOM, z - 46, 40)) return true; } return false; }) ? 1 : 0; }
      if (h.front >= 0 && h.floors > 1 && !h.held[h.front]) for (const p of geo.near(h.x + (h.out[0] * h.deep) / 2, h.y + (h.out[1] * h.deep) / 2, h.wide / 2)) if (p.kind === 'plank') bars.add(p); } // a board that bars the way up a narrow front is taken away
    if (!some) for (const p of w.parts) { const K = COURSE[p.kind]; if (!K || (p.kind === 'barn' && p.top <= LOW)) continue; yield; const zs = p.kind === 'turret' && p.top > 700 ? TOWER : K[2] || courses(p.top); for (const f of K[1] || [0, 1, 2, 3]) if (p.kind !== 'wall' || !geo.near(...spot(p, f, 0, 0), 9).some((q) => q.kind === 'parapet' && abs(geo.local(q, ...spot(p, f, 0, 0))[1]) < 10)) /* its outer face is the parapet's */ keep(zs.map((z) => ({ p, off: 0, l: open(p, f, z, K[0]) })), (r, l) => l.z === zs[zs.length - 1]); }
    return bars;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
