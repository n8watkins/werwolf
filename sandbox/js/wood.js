/* The wood as a place: paths, old oaks to climb about in, fallen trunks, hollows, stones over the brook, the pond's edge, the burners' camp,
 * the poacher's shelter, and rock faces where the map ends. WW.dressWood(world) runs once, just before geo.use(world).
 * It leaves what it made in world.wood for the animals and for drawing. Then the few people who live out here. */
(function (root) {
  const WW = root.WW, geo = WW.geo, { clamp, lerp, smooth, wrap } = WW.m, { sin, cos, abs, hypot, atan2, max, min, PI, ceil } = Math;
  const CAMP = { x: 4480, y: 8560, r: 300 }, DEN = { x: 2520, y: 1180 }, SIDE = 6150; // the camp, the poacher, and how far east any of this goes
  const HOLLOWS = [[2300, 5150, 260, 64], [4700, 4350, 230, 52], [900, 5900, 280, 70], [DEN.x, DEN.y, 270, 62], [5000, 7500, 210, 46], [1250, 9100, 290, 72], [4650, 1500, 250, 58], [2750, 8650, 220, 50], [900, 1500, 240, 56]];
  /* Old oaks stand in rows, close enough to go from branch to branch: [x, y, heading of the row, how many]. */
  const ROWS = [[4760, 5960, PI + 0.42, 6], [2450, 6420, -PI / 2 - 0.25, 6], [3900, 7450, 1.45, 3], [1750, 8350, 0.25, 6], [4050, 2850, 1.9, 5], [1050, 4350, 1.35, 5], [3050, 10050, 0.05, 4]];
  const LONE = [[2280, 3650], [5150, 9650], [700, 7300], [3900, 900], [1400, 2350], [5250, 2100], [650, 10150]], WALLSIDE = [[5965, 2700], [5965, 4350], [5965, 8650]];

  WW.dressWood = function (w) {
    const L = WW.LAND, rnd = WW.dice(w.seed * 31 + 17), R = (a, b) => a + (b - a) * rnd(), pick = (l) => l[(rnd() * l.length) | 0], g0 = w.ground, sx = w.streamX, P = w.POND, K = w.CLEAR, F = { x: 5480, y: 5480 };
    const W = (w.wood = { trails: [], oaks: [], logs: [], burrows: [], perches: [], reeds: [], ferns: [], stones: [], camp: CAMP, den: DEN, fire: null, smoke: [], hollows: HOLLOWS });

    // ---- The ground: hollows, a level place for the camp, and a far bank to the river
    const campZ = g0(CAMP.x, CAMP.y);
    const lie = (x, y) => {
      let z = g0(x, y); if (y > L.QUAY) return y < 11560 ? z : z + 178 * smooth(11580, 11860, y) * smooth(6880, 6300, x); if (x > 5700) return z;
      for (const h of HOLLOWS) z -= h[3] * smooth(h[2], h[2] * 0.3, hypot(x - h[0], y - h[1])); const c = hypot(x - CAMP.x, y - CAMP.y); return c < 460 ? lerp(z, campZ, smooth(460, 300, c)) : z;
    };
    /* Out here the ground is kept on a grid of 80 units, cut into the very triangles that are drawn, so that paws stand on what you see. It is also much quicker to ask. */
    const S = 80, nx = 76, ny = 151, grid = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid[j * nx + i] = lie(i * S, j * S);
    w.ground = (x, y) => {
      if (x >= 6000) return x < 6900 ? lie(x, y) : g0(x, y); const fx = clamp(x, 0, 5999.9) / S, fy = clamp(y, 0, 11999.9) / S, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * nx + i, a = grid[k], c = grid[k + nx + 1];
      return u > v ? a + (grid[k + 1] - a) * u + (c - grid[k + 1]) * v : a + (c - grid[k + nx]) * u + (grid[k + nx] - a) * v;
    };
    const G = w.ground, wet = (x, y, m) => abs(x - sx(y)) < 95 + (m || 0) || hypot(x - P.x, y - P.y) < P.r + (m || 0);

    // ---- Paths. Each goes from somewhere to somewhere
    const N = w.streets.nodes, wood = N.find((n) => abs(n.x - 4300) < 5 && abs(n.y - 6500) < 5) || { x: 4300, y: 6500 }, ford = (y) => [sx(y), y];
    const trail = (name, wide, pts) => { const l = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = hypot(b[0] - a[0], b[1] - a[1]), n = ceil(d / 120), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d, k = R(-46, 46) * min(1, d / 700); for (let j = 1; j <= n; j++) { const t = j / n, v = sin(t * PI) * k + sin(t * PI * 3 + i) * 14 * (j < n); l.push([lerp(a[0], b[0], t) + nx * v, lerp(a[1], b[1], t) + ny * v]); } } W.trails.push({ name, w: wide, l }); return l; };
    trail('the pond path', 62, [[K.x, K.y - 560], [1780, 5700], [1620, 4700], [P.x + 90, P.y + P.r + 40]]);
    trail('the burners’ path', 70, [[wood.x, wood.y], [4560, 7250], [4330, 7900], [CAMP.x - 40, CAMP.y - 230]]);
    trail('the low path', 54, [[CAMP.x - 150, CAMP.y + 230], [4100, 9330], ford(9400), [2700, 9480], [1850, 9000], [K.x + 60, K.y + 560]]);
    trail('the north path', 58, [[wood.x, wood.y], [4430, 5300], [4230, 4100], [3900, 3050], ford(2350), [2700, 2250], [P.x + 430, P.y - 330]]);
    trail('the wall path', 50, [[5650, 6080], [5905, 5200], [5880, 4000], [5870, 2700], [5880, 1500], [5960, 330]]);
    trail('the lower wall path', 50, [[5650, 6080], [5890, 7200], [5880, 8700], [5760, 10300], [5600, 10700]]);
    trail('the poacher’s path', 34, [[2700, 2250], [2560, 1800], [DEN.x, DEN.y + 90]]);
    const offTrail = (x, y) => { let d = 1e9; for (const t of W.trails) for (let i = 1; i < t.l.length; i++) { const a = t.l[i - 1], b = t.l[i]; if (abs(x - a[0]) > 400 || abs(y - a[1]) > 400) continue; const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); d = min(d, hypot(x - a[0] - dx * k, y - a[1] - dy * k) - t.w / 2); } return d; };
    const offRoad = (x, y) => { let d = 1e9; for (const e of w.streets.edges) { const a = N[e.a], b = N[e.b]; if (min(a.x, b.x) > 5700) continue; const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1); d = min(d, hypot(x - a.x - dx * k, y - a.y - dy * k) - e.w / 2); } return d; };

    // ---- New solid things. Everything made here carries wood: true, so that draw_wood.js draws it and draw.js does not have to
    const made = [], clear = [[CAMP.x, CAMP.y, CAMP.r], [DEN.x, DEN.y, 130]], add = (o) => { const p = geo.part(Object.assign({ wood: true }, o)); made.push(p); return p; };
    const open = (x, y, r) => clear.push([x, y, r]), apart = (x, y, m) => W.oaks.every((o) => hypot(o.x - x, o.y - y) > m);
    /* An old oak: a thick trunk you climb, a broad fork to stand on, long level branches, and a second storey above it. */
    function oak(x, y, aim, n) {
      const z = G(x, y), r = R(47, 57), h = R(196, 226), h2 = h + R(165, 185), o = { x, y, z, r, h, h2, limbs: [], crown: R(150, 190), n: W.oaks.length }; add({ kind: 'oak', x, y, hw: r, round: true, base: z - 40, top: z + h, climb: true });
      add({ kind: 'oakstem', x, y, hw: 12, round: true, base: z + h - 4, top: z + h2, climb: true });
      const limb = (a, len, hd, top, from) => { const d = from + len / 2, p = add({ kind: 'limb', x: x + cos(a) * d, y: y + sin(a) * d, hw: len / 2, hd, a, base: top - hd * 1.5, top, climb: true, low: true, thin: true }); o.limbs.push({ a, len, hd, top, from, x: p.x, y: p.y }); W.perches.push([x + cos(a) * (from + len - 12), y + sin(a) * (from + len - 12), top]); };
      const k = n || 5, turn = aim === undefined ? R(0, 6) : aim; for (let i = 0; i < k; i++) limb(wrap(turn + (i / k) * 2 * PI + (i ? R(-0.16, 0.16) : 0)), i === 0 && aim !== undefined ? 190 : R(130, 185), R(12, 15), z + h - (i % 2) * 7, r * 0.7);
      for (let i = 0; i < 3; i++) limb(wrap(turn + 0.6 + (i / 3) * 2 * PI + R(-0.2, 0.2)), R(85, 120), 10, z + h2 - (i % 2) * 6, 10);
      open(x, y, 225); W.oaks.push(o); return o;
    }
    for (const [x0, y0, a, n] of ROWS) { let x = x0, y = y0, b = a; for (let i = 0; i < n; i++) { const next = b + R(-0.3, 0.3), d = R(385, 430); if (!wet(x, y, 60) && offRoad(x, y) > 70 && offTrail(x, y) > 62) oak(x, y, i < n - 1 ? next : next + PI, i % 2 ? 4 : 5); x += cos(next) * d; y += sin(next) * d; b = next; } }
    for (const [x, y] of LONE) if (!wet(x, y, 60) && offTrail(x, y) > 60) oak(x, y); for (const [x, y] of WALLSIDE) oak(x, y, 0, 5); // these three reach over to the wall walk

    /* A dead tree that came down against an old oak: run up it and you are in the branches, no climbing. It comes up between two of the oak's limbs.
     * Four pieces, each no thicker than the trunk, so that there is room to pass under the high end. Its own dice, so that nothing else moves. */
    const turnOf = WW.dice(w.seed * 77 + 5); W.leaners = [];
    function leaner(o) {
      const low = o.limbs.filter((l) => l.hd > 11).map((l) => l.a).sort((a, b) => a - b), ways = low.map((a, i) => { const b = i + 1 < low.length ? low[i + 1] : low[0] + 2 * PI; return [(a + b) / 2, b - a]; }).filter((q) => q[1] > 1.05), first = (turnOf() * ways.length) | 0;
      for (let i = 0; i < ways.length; i++) {
        const a = ways[(first + i) % ways.length][0], c = cos(a), s = sin(a), d0 = o.r + 370, d1 = o.r * 0.9, at = (d) => [o.x + c * d, o.y + s * d], [fx, fy] = at(d0), z0 = G(fx, fy) + 5, z1 = o.z + o.h + 7, high = (d) => lerp(z0, z1, (d0 - d) / (d0 - d1)); let ok = fx > 260 && fy > 260 && fy < L.QUAY - 350 && (z1 - z0) / (d0 - d1) < 0.565 && [70, 35, -35].every((d) => abs(G(...at(d0 + d)) - G(fx, fy)) < 16);
        for (let d = o.r + 20; ok && d < d0 + 60; d += 25) { const [x, y] = at(d), h = high(d) - 30 - G(x, y); ok = !wet(x, y, 34) && offRoad(x, y) > 40 && (offTrail(x, y) > 34 || h > 90) && W.oaks.every((q) => q === o || hypot(q.x - x, q.y - y) > 215) && (d > d0 - 40 || h > -40); } if (!ok) continue;
        for (let k = 0; k < 4; k++) { const da = lerp(d0, d1, k / 4) + (k ? 18 : 0), db = lerp(d0, d1, (k + 1) / 4), [x, y] = at((da + db) / 2), za = high(da), zb = high(db); add({ kind: 'leaner', x, y, hw: 15, hd: (da - db) / 2, a: atan2(c, -s), base: k ? za - 26 : min(za, G(x, y)) - 30, top: za, roof: 'lean', rise: zb - za, climb: false, low: true, thin: true }); } // each begins a little inside the one before: no lip to trip on. climb: false keeps a climber's claws on the oak
        for (let d = o.r + 60; d < d0 + 30; d += 60) open(...at(d), 56); W.leaners.push({ x0: fx, y0: fy, z0, x1: at(d1)[0], y1: at(d1)[1], z1, a, oak: o.n }); return true;
      } return false;
    }
    const offLean = (x, y) => { let d = 1e9; for (const q of W.leaners) { const dx = q.x0 + cos(q.a) * 80 - q.x1, dy = q.y0 + sin(q.a) * 80 - q.y1, k = clamp(((x - q.x1) * dx + (y - q.y1) * dy) / (dx * dx + dy * dy), 0, 1); d = min(d, hypot(x - q.x1 - dx * k, y - q.y1 - dy * k)); } return d; };
    W.oaks.forEach((o) => { if (o.x < 5600 && W.leaners.every((q) => hypot(q.x1 - o.x, q.y1 - o.y) > 700)) leaner(o); });

    /* Fallen trunks to run along. */
    function log(x, y, a, hw, hd, up) { const zs = [-1, -0.5, 0, 0.5, 1].map((k) => G(x + cos(a) * hw * k, y + sin(a) * hw * k)), top = max(...zs) + (up || R(26, 38)), p = add({ kind: 'log', x, y, a, hw, hd, base: min(...zs) - 8, top, low: true, climb: true }); W.logs.push({ x, y, a, hw, hd, top, base: p.base }); for (let k = -1; k <= 1; k += 0.5) open(x + cos(a) * hw * k, y + sin(a) * hw * k, 58); return p; }
    for (const y of [4180, 5650, 8150]) { const a = atan2(1, (sx(y + 40) - sx(y - 40)) / 80) + PI / 2 + R(-0.12, 0.12); log(sx(y), y, a, 185, 17, 12); } // three of them over the brook
    for (let i = 0, n = 0; i < 900 && n < 40; i++) { const x = R(320, 5350), y = R(320, L.QUAY - 420), hw = R(95, 180), a = R(0, PI), ok = [-1, -0.5, 0, 0.5, 1].every((k) => { const u = x + cos(a) * hw * k, v = y + sin(a) * hw * k; return !wet(u, v, 40) && offRoad(u, v) > 40 && offLean(u, v) > 80 && offTrail(u, v) > 40 && hypot(u - CAMP.x, v - CAMP.y) > 330 && hypot(u - F.x, v - F.y + 100) > 700 && hypot(u - K.x, v - K.y) > K.r - 60 && apart(u, v, 90); }); if (!ok) continue; if (n > 12 && offTrail(x, y) > 380) continue; const z = [-1, 0, 1].map((k) => G(x + cos(a) * hw * k, y + sin(a) * hw * k)); if (max(...z) - min(...z) > 30) continue; log(x, y, a, hw, R(14, 20)); n++; }

    /* Stones across the brook where there is no ford, and round the pond a rim of rocks, reeds and an old landing stage. */
    for (const y of [1250, 3150, 4900, 6150, 7450, 8900, 10150]) for (let i = -2; i <= 2; i++) { const yy = y + R(-10, 10), x = sx(yy) + i * 39 + R(-5, 5), r = R(14, 19); add({ kind: 'step', x, y: yy, hw: r, round: true, base: -90, top: R(-8, 2) }); }
    for (let i = 0; i < 46; i++) { const a = (i / 46) * 2 * PI + R(-0.04, 0.04); if (abs(wrap(a - PI / 2)) < 0.32 || abs(wrap(a + 0.7)) < 0.2) continue; const d = P.r - R(34, 70), x = P.x + cos(a) * d, y = P.y + sin(a) * d; if (i % 5 === 0) { add({ kind: 'step', x, y, hw: R(20, 34), round: true, base: -90, top: R(4, 26), climb: true }); continue; } W.reeds.push([x, y, R(30, 48)]); }
    for (let i = 0; i < 40; i++) { const y = R(300, L.QUAY - 300), k = pick([-1, 1]), x = sx(y) + k * R(74, 92); if (offTrail(x, y) > 40 && offRoad(x, y) > 40) W.reeds.push([x, y, R(18, 34)]); }
    add({ kind: 'stage', x: P.x + 40, y: P.y + P.r - 90, hw: 120, hd: 24, a: PI / 2, base: -14, top: 4 }); for (const r of W.reeds) if (r[2] > 28) w.hides.push({ x: r[0], y: r[1], r: r[2] + 14, kind: 'reeds' });

    /* The camp: two earth clamps that smoke, a turf hut, cut wood, a fire. */
    const C = CAMP, cz = campZ; for (const [dx, dy, r] of [[-120, 60, 74], [70, 150, 62]]) { add({ kind: 'clamp', x: C.x + dx, y: C.y + dy, hw: r * 0.86, round: true, base: cz - 20, top: cz + 34, climb: true }); add({ kind: 'clamp2', x: C.x + dx, y: C.y + dy, hw: r * 0.5, round: true, base: cz + 34, top: cz + 60, climb: true }); W.smoke.push([C.x + dx, C.y + dy, cz + 62]); }
    add({ kind: 'hut', x: C.x + 160, y: C.y - 60, hw: 62, hd: 54, a: 0.5, base: cz - 10, top: cz + 26, roof: 'gable', rise: 82, climb: true }); add({ kind: 'cords', x: C.x - 180, y: C.y - 90, hw: 70, hd: 20, a: 1.2, base: cz - 6, top: cz + 42, climb: true }); add({ kind: 'cords', x: C.x + 200, y: C.y + 90, hw: 58, hd: 18, a: 0.3, base: cz - 6, top: cz + 54, climb: true }); add({ kind: 'cords', x: C.x - 60, y: C.y + 200, hw: 64, hd: 18, a: -0.2, base: cz - 6, top: cz + 38, climb: true }); add({ kind: 'block', x: C.x - 30, y: C.y - 130, hw: 14, round: true, base: cz - 6, top: cz + 24, low: true });
    W.fire = { x: C.x + 20, y: C.y - 20, z: cz }; w.lamps.push({ x: C.x + 60, y: C.y + 30, z: cz + 82, r: 420 }); w.places.push({ name: 'at the charcoal burners’ camp', x: C.x, y: C.y, r: 420 });

    /* The ring of stones gets a slab in its middle and two gates of three stones. */
    /* The flat stone lies to one side: the middle is kept free, a boss lives there. */
    const lx = K.x + cos(2.47) * 165, ly = K.y + sin(2.47) * 165, kz = G(lx, ly); add({ kind: 'slab', x: lx, y: ly, hw: 52, hd: 30, a: 2.47 + PI / 2, base: kz - 10, top: kz + 32, climb: true }); for (const a of [0.9, 0.9 + PI]) { const x = K.x + cos(a) * 185, y = K.y + sin(a) * 185, z = G(x, y); for (const k of [-1, 1]) add({ kind: 'menhir', x: x - sin(a) * 52 * k, y: y + cos(a) * 52 * k, hw: 17, hd: 14, a: a + PI / 2, base: z - 20, top: z + 140, climb: true }); add({ kind: 'menhir', x, y, hw: 78, hd: 17, a: a + PI / 2, base: z + 140, top: z + 164, climb: true }); W.stones.push([x, y, z + 164, a + PI / 2]); }

    /* The poacher's shelter down in its hollow, and a few old stumps and boulders to leap from. */
    const dz = G(DEN.x, DEN.y); add({ kind: 'leanto', x: DEN.x, y: DEN.y - 40, hw: 60, hd: 36, a: 0.15, base: dz, top: dz + 14, roof: 'lean', rise: 58, climb: true }); w.places.push({ name: 'at the poacher’s shelter', x: DEN.x, y: DEN.y, r: 260 });
    for (let i = 0, n = 0; i < 500 && n < 34; i++) { const x = R(300, 5300), y = R(300, L.QUAY - 400); if (wet(x, y, 60) || offRoad(x, y) < 60 || offTrail(x, y) < 90 || hypot(x - C.x, y - C.y) < 360 || hypot(x - K.x, y - K.y) < K.r || hypot(x - F.x, y - F.y + 100) < 680 || !apart(x, y, 130) || offLean(x, y) < 150) continue; const z = G(x, y), r = R(34, 74), big = add({ kind: 'boulder', x, y, hw: r, round: true, base: z - 40, top: z + r * R(0.75, 1.15), climb: true }); if (n % 2) add({ kind: 'boulder', x: x + cos(n) * r * 1.1, y: y + sin(n) * r * 1.1, hw: r * 0.55, round: true, base: z - 40, top: z + r * 0.45, climb: true }); open(x, y, big.hw + 46); n++; }

    /* Burrows, a few together in a bank. */
    for (let i = 0, n = 0; i < 500 && n < 14; i++) { const x = R(350, 5200), y = R(350, L.QUAY - 450); if (wet(x, y, 120) || offRoad(x, y) < 90 || offTrail(x, y) < 60 || hypot(x - C.x, y - C.y) < 420 || !W.burrows.every((b) => hypot(b[0] - x, b[1] - y) > 750)) continue; for (let j = 0; j < 3; j++) { const a = j * 2.1 + R(0, 1), bx = x + cos(a) * R(90, 200), by = y + sin(a) * R(90, 200); W.burrows.push([bx, by]); open(bx, by, 40); } n++; }

    /* Where the map ends there is rock, not thin air. Sheer: nothing can get a claw into it. */
    const edge = (x0, y0, x1, y1) => { const D = hypot(x1 - x0, y1 - y0), a = atan2(y1 - y0, x1 - x0), n = Math.round(D / 230); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = lerp(x0, x1, k), y = lerp(y0, y1, k), z = min(G(clamp(x, 60, 15900), clamp(y, 60, 11900)), 0); add({ kind: 'crag', /* far higher than the hill drawn over it: nobody leaps out of a tree on to it and stands in the air */ x, y, hw: D / n / 2 + 12, hd: R(48, 92), a: a + R(-0.07, 0.07), base: z - 60, top: G(clamp(x, 60, 15900), clamp(y, 60, 11900)) + R(330, 520) + 600, climb: false }); } };
    edge(24, 0, 24, 11990); edge(0, 24, SIDE, 24); edge(0, 11975, 6880, 11975);

    // ---- Clear trees, rocks and bushes out of the way, and set the rest down on the new ground
    const inWay = (x, y, r) => x < 5700 && (clear.some((c) => abs(c[0] - x) < c[2] + r && abs(c[1] - y) < c[2] + r && hypot(c[0] - x, c[1] - y) < c[2] + r) || offTrail(x, y) < 24 + r), hay = w.hides.map((h) => (h.part === undefined ? null : w.parts[h.part])), gone = new Set();
    w.trees = w.trees.filter((t) => { if (t.x < 5700 && (t.x < 150 || t.y < 150 || inWay(t.x, t.y, t.r))) { gone.add(t.x + ',' + t.y); return false; } if (t.x < 5700) { t.z = G(t.x, t.y); if (!apart(t.x, t.y, 400)) t.crown = min(t.crown, 84); } return true; }); // near an old oak the crowns are kept small, so that you can see along its branches
    w.parts = w.parts.filter((p) => { if (p.kind === 'tree' && p.x < 5700) { if (gone.has(p.x + ',' + p.y)) return false; const z = G(p.x, p.y); p.top += z + 20 - 20 - (p.base + 20); p.base = z - 20; geo.turn(p); } else if (p.kind === 'rock' && p.x < 5700) { if (inWay(p.x, p.y, p.hw)) return false; const z = G(p.x, p.y); p.top += z - 30 - p.base; p.base = z - 30; geo.turn(p); } return true; });
    w.hides.forEach((h, i) => { if (hay[i]) h.part = w.parts.indexOf(hay[i]); }); w.hides = w.hides.filter((h) => h.kind !== 'bush' || h.x > 5700 || !inWay(h.x, h.y, 10)); w.parts.push(...made);
    for (let i = 0, n = 0; i < 700 && n < 80; i++) { const x = R(200, 5300), y = R(200, L.QUAY - 300); if (wet(x, y, 30) || offRoad(x, y) < 30 || offTrail(x, y) < 30 || hypot(x - K.x, y - K.y) < K.r - 80 || hypot(x - F.x, y - F.y + 100) < 600 || hypot(x - C.x, y - C.y) < 330 || !apart(x, y, 80)) continue; const r = R(46, 84); W.ferns.push([x, y, r]); w.hides.push({ x, y, r, kind: 'fern' }); n++; }

    for (let i = 0; i < 60; i++) { const x = R(5420, 6080), y = R(260, L.QUAY - 250); if (offRoad(x, y) < 60 || offTrail(x, y) < 26 || hypot(x - F.x, y - F.y + 100) < 640 || !apart(x, y, 110)) continue; w.hides.push({ x, y, r: R(38, 60), kind: 'bush' }); }

    /* The parapet of the west wall is the wall's own outer face, so claws that reach the top can come over it. */
    for (const p of w.parts) if (p.kind === 'parapet' && p.x < L.WEST && p.climb === false) { p.base = 0; p.climb = true; p.x -= 1; geo.turn(p); }
    return w;
  };

  // ---- Who lives out here ----------------------------------------------------------------
  const TALK = { burner: ['The clamp must not go out.', 'Mind the smoke.', 'Three days yet, this one.', 'Something is out there.'], poacher: ['Quiet, now.', 'You never saw me.', 'Two hares and a duck.'] };
  WW.woodFolk = function (s) {
    const W = geo.world.wood, sim = WW.sim; if (!W || !geo.world.streets.edges.length) return; const E = geo.world.streets.edges, edge = max(0, E.findIndex((e) => e.name === 'the wood path')), one = (kind, x, y, look, spots) => { const o = { id: s.next++, group: 'person', kind, look, x, y, z: geo.world.ground(x, y), r: 10, tall: 66, heading: WW.rnd(s) * 6, hp: WW.CONFIG.people.hp, mode: 'stand', t: 0, speed: 0, pacek: 1, edge, to: E[edge].a, off: 0, home: [x, y], wild: { spots, i: 0, t: WW.rnd(s) * 5 } }; o.px = o.x; o.py = o.y; o.pz = o.z; s.people.push(o); };
    const c = W.camp, d = W.den; one('burner', c.x - 30, c.y + 40, 23114, [[c.x - 40, c.y - 10], [c.x - 60, c.y - 100], [c.x - 40, c.y + 110]]); one('burner', c.x + 60, c.y + 60, 70519, [[c.x + 80, c.y + 60], [c.x + 160, c.y + 130], [c.x + 20, c.y + 60]]); one('burner', c.x + 70, c.y - 70, 41277, [[c.x + 66, c.y - 40], [c.x - 10, c.y - 90]]);
    const b = W.burrows; one('poacher', d.x + 40, d.y + 70, 88802, [[d.x + 30, d.y + 60], [2560, 1800], [2700, 2250], b.length ? [b[0][0] + 30, b[0][1]] : [d.x, d.y + 100]]);
  };
  /* They go about between a few places near home. After a fright they come back to it. */
  WW.woodFolkStep = function (s) {
    const sim = WW.sim, p = s.player; for (const o of s.people) { const q = o.wild; if (!q || o.hp <= 0) continue; if (o.mode === 'walk' || o.mode === 'in') { o.mode = 'stand'; q.i = 0; o.path = null; } if (o.mode !== 'stand') continue; const near = abs(o.x - p.x) + abs(o.y - p.y) < 2600; if (!near && (s.frame + o.id) % 12) continue; const dt = near ? WW.DT : WW.DT * 12; q.t -= dt; if (q.t > 0) { o.speed = 0; continue; }
      const g = q.spots[q.i % q.spots.length], r = sim.go(s, o, g[0], g[1], 46, dt, 26); if (r === false) continue; q.i++; q.t = 4 + WW.rnd(s) * 9; o.path = null; if (hypot(o.x - p.x, o.y - p.y) < 700 && WW.rnd(s) < 0.5) { const l = TALK[o.kind]; sim.say(s, o, l[(WW.rnd(s) * l.length) | 0]); } }
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
