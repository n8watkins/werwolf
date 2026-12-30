/* The shape of the world: what is solid, how high it is, what can be seen past it, and the way round it.
 * 40 units are one metre. x runs east, y runs SOUTH, z is height. Nothing in here moves or decides anything. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const { sin, cos, min, max, abs, hypot, floor, ceil, sign, PI } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const wrap = (a) => { a = (a + PI) % (2 * PI); return a < 0 ? a + PI : a - PI; };
  const dist = (a, b) => hypot(a.x - b.x, a.y - b.y), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  WW.m = { clamp, lerp, wrap, dist, smooth };
  WW.U = 40; WW.DT = 1 / 60;
  const STEP = 14, CELL = 400; // the highest step taken without jumping, and the size of a cell in the index of parts

  /* Dice that fall the same way every time: one set for building the world, one kept inside a game. */
  const roll = (n) => { let t = n; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  WW.dice = (seed) => { let n = (seed >>> 0) || 1; return () => roll((n = (n + 0x6d2b79f5) >>> 0)); };
  WW.rnd = (s) => roll((s.rng = (s.rng + 0x6d2b79f5) >>> 0));

  WW.newWorld = (seed) => ({
    seed, W: 16000, H: 12000, parts: [], rooms: [], streets: { nodes: [], edges: [] }, spots: {}, places: [], hides: [], lamps: [], dress: [], trees: [],
    ground: () => 0, water: () => null,
  });

  /* Something solid. (x, y) is its middle, hw and hd half its length and depth, a the heading of its length.
   * It stands from `base` to `top`; a roof adds up to `rise` above that. */
  function part(o) {
    const p = Object.assign({ kind: 'block', x: 0, y: 0, hw: 10, hd: 10, a: 0, base: 0, top: 40, roof: 'flat', rise: 0, run: 0, climb: false, low: false, soft: false, round: false }, o);
    if (p.round) p.hd = p.hw; if (p.roof === 'hip' && !p.run) p.run = min(p.hw, p.hd);
    return turn(p);
  }
  /* Call after changing a part's place, heading or height. */
  function turn(p) { p.c = cos(p.a); p.s = sin(p.a); p.r = p.round ? p.hw : hypot(p.hw, p.hd); p.peak = p.top + (p.roof === 'flat' ? 0 : p.rise); return p; }

  /* The height of its upper side at a place given in its own measures: u along its length, v across. */
  function topAt(p, u, v) {
    switch (p.roof) {
      case 'gable': return p.top + p.rise * (1 - min(1, abs(v) / p.hd));
      case 'hip': return p.top + p.rise * clamp(min(p.hw - abs(u), p.hd - abs(v)) / p.run, 0, 1);
      case 'lean': return p.top + p.rise * clamp((v + p.hd) / (2 * p.hd), 0, 1);
      default: return p.top;
    }
  }
  const local = (p, x, y) => [(x - p.x) * p.c + (y - p.y) * p.s, (y - p.y) * p.c - (x - p.x) * p.s];
  const world = (p, u, v) => [p.x + u * p.c - v * p.s, p.y + u * p.s + v * p.c];

  let W = null, nx = 0, ny = 0, cells = [], stamp = 0;
  const found = [], NONE = [];
  function use(w) {
    W = geo.world = WW.world = w; nx = ceil(w.W / CELL); ny = ceil(w.H / CELL); cells = Array.from({ length: nx * ny }, () => []);
    w.parts.forEach((p, i) => { p.id = i; p.q = 0; insert(p); });
    geo.moving = []; for (const r of w.rooms || []) r.nav = null; nw = floor(w.W / N); nh = floor(w.H / N); due = squares(); asks = 0; boards = w.parts.filter((p) => p.plain); geo.walks = walks; return w;
  }
  function insert(p) {
    const x0 = clamp(floor((p.x - p.r) / CELL), 0, nx - 1), x1 = clamp(floor((p.x + p.r) / CELL), 0, nx - 1), y0 = clamp(floor((p.y - p.r) / CELL), 0, ny - 1), y1 = clamp(floor((p.y + p.r) / CELL), 0, ny - 1);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) cells[j * nx + i].push(p);
  }
  /* Every part within r of a point, carts included. The list is used again by the next call: copy it to keep it. */
  function near(x, y, r) {
    found.length = 0; stamp++;
    const x0 = max(0, floor((x - r) / CELL)), x1 = min(nx - 1, floor((x + r) / CELL)), y0 = max(0, floor((y - r) / CELL)), y1 = min(ny - 1, floor((y + r) / CELL));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const p of cells[j * nx + i]) {
      if (p.q === stamp) continue; p.q = stamp; const d = r + p.r, dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy < d * d) found.push(p);
    }
    for (const p of geo.moving) { const d = r + p.r, dx = p.x - x, dy = p.y - y; if (dx * dx + dy * dy < d * d) found.push(p); }
    return found;
  }

  /* What is underfoot for somebody whose feet are at z. geo.on is the part, or null for the ground. */
  function floorAt(x, y, z, pad) {
    if (pad === undefined) pad = 5;
    let best = W.ground(x, y); geo.on = null;
    for (const p of near(x, y, pad)) {
      if (p.base > z + STEP) continue;
      const dx = x - p.x, dy = y - p.y, u = dx * p.c + dy * p.s, v = dy * p.c - dx * p.s;
      if (p.round ? u * u + v * v > (p.hw + pad) * (p.hw + pad) : abs(u) > p.hw + pad || abs(v) > p.hd + pad) continue;
      const t = p.round ? p.top : topAt(p, clamp(u, -p.hw, p.hw), clamp(v, -p.hd, p.hd));
      if (t <= z + STEP && t > best) { best = t; geo.on = p; }
    }
    return best;
  }

  /* The house over a cellar is hollow, but whoever stands in the street (z is 0) finds it as solid as any other. */
  const hollow = (x, y) => { if (W.cellars) for (const { house: h } of W.cellars) { const [u, v] = local(h, x, y); if (abs(u) < h.hw && abs(v) < h.hd) return h; } return null; };
  /* Push an upright cylinder (radius r, feet at z, this tall) out of everything. The answer is used again by the next call. */
  const out = { x: 0, y: 0, nx: 0, ny: 0, hit: null, hits: [] };
  function push(x, y, r, z, tall) {
    let list = near(x, y, r + 60); if (z === 0 && W.cellars) for (const { shell, solid } of W.cellars) if (list.some((p) => shell.includes(p))) list = [solid, ...list.filter((p) => !shell.includes(p))]; out.hits.length = 0; out.hit = null; out.nx = out.ny = 0;
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (const p of list) {
        if (p.base >= z + tall || p.peak <= z + STEP) continue;
        const dx = x - p.x, dy = y - p.y, u = dx * p.c + dy * p.s, v = dy * p.c - dx * p.s; let nu, nv, over;
        if (p.round) { const d = hypot(u, v); over = r + p.hw - d; if (over <= 1e-4 || p.top <= z + STEP) continue; nu = d > 1e-6 ? u / d : 1; nv = d > 1e-6 ? v / d : 0; }
        else {
          const cu = clamp(u, -p.hw, p.hw), cv = clamp(v, -p.hd, p.hd), du = u - cu, dv = v - cv, d = hypot(du, dv);
          if (d >= r - 1e-4 || topAt(p, cu, cv) <= z + STEP) continue;
          if (d > 1e-6) { nu = du / d; nv = dv / d; over = r - d; }
          else { if (p.lid && p.base > z + STEP) continue; const eu = p.hw - abs(u), ev = p.hd - abs(v); if (eu < ev) { nu = sign(u) || 1; nv = 0; over = eu + r; } else { nu = 0; nv = sign(v) || 1; over = ev + r; } }
        }
        const wx = nu * p.c - nv * p.s, wy = nu * p.s + nv * p.c; x += wx * over; y += wy * over; moved = true; out.nx = wx; out.ny = wy; out.hit = p; if (!out.hits.includes(p)) out.hits.push(p);
      }
      x = clamp(x, r, W.W - r); y = clamp(y, r, W.H - r); if (!moved) break;
    }
    out.x = x; out.y = y; return out;
  }
  /* Is there room to stand here? */
  function clear(x, y, r, z, tall) {
    if (x < r || y < r || x > W.W - r || y > W.H - r || (z === 0 && hollow(x, y))) return false;
    for (const p of near(x, y, r)) {
      if (p.base >= z + tall || p.peak <= z + STEP) continue; const dx = x - p.x, dy = y - p.y, u = dx * p.c + dy * p.s, v = dy * p.c - dx * p.s;
      if (p.round) { if (hypot(u, v) < r + p.hw && p.top > z + STEP) return false; continue; }
      const cu = clamp(u, -p.hw, p.hw), cv = clamp(v, -p.hd, p.hd); if (hypot(u - cu, v - cv) < r && topAt(p, cu, cv) > z + STEP) return false;
    }
    return true;
  }

  /* How far along a straight line the first solid thing is: 0 to 1, and 1 means nothing in the way. geo.met is what it met
   * (null for the ground). Low things such as fences and stalls count only when `low` is true. */
  function ray(x0, y0, z0, x1, y1, z1, low) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = hypot(dx, dy) || 1e-6, zl = min(z0, z1), zh = max(z0, z1); let best = 1; geo.met = null; stamp++;
    const test = (p) => {
      if (p.q === stamp) return; p.q = stamp; if ((p.low && !low) || zl >= p.peak || zh <= p.base) return;
      const ox = x0 - p.x, oy = y0 - p.y, k = clamp(-(ox * dx + oy * dy) / (L * L), 0, 1); if (hypot(ox + dx * k, oy + dy * k) > p.r) return;
      const u = ox * p.c + oy * p.s, v = oy * p.c - ox * p.s, du = dx * p.c + dy * p.s, dv = dy * p.c - dx * p.s; let a = 0, b = best;
      if (p.round) { const A = du * du + dv * dv, B = u * du + v * dv, D = B * B - A * (u * u + v * v - p.hw * p.hw); if (D <= 0 || A < 1e-9) return; const q = Math.sqrt(D); a = max(a, (-B - q) / A); b = min(b, (-B + q) / A); }
      else for (const [o, d, h] of [[u, du, p.hw], [v, dv, p.hd]]) { if (abs(d) < 1e-9) { if (abs(o) >= h) return; } else { const m = (-h - o) / d, n = (h - o) / d; a = max(a, min(m, n)); b = min(b, max(m, n)); } }
      if (a >= b) return;
      const n = p.rise && p.roof !== 'flat' ? max(2, ceil((b - a) * L / 16)) : 0;
      if (n) { const m = abs(dz) > 1e-9 ? (p.base - z0) / dz : -1; if (m >= a && m <= b && p.base < topAt(p, u + du * m, v + dv * m)) b = m; for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n, z = z0 + dz * t; if (z > p.base - 1e-6 && z < topAt(p, u + du * t, v + dv * t)) { best = t; geo.met = p; return; } } return; }
      if (abs(dz) < 1e-9) { if (z0 <= p.base || z0 >= p.top) return; } else { const m = (p.base - z0) / dz, q = (p.top - z0) / dz; a = max(a, min(m, q)); b = min(b, max(m, q)); if (a >= b) return; }
      best = a; geo.met = p;
    };
    let i = clamp(floor(x0 / CELL), 0, nx - 1), j = clamp(floor(y0 / CELL), 0, ny - 1); const i1 = clamp(floor(x1 / CELL), 0, nx - 1), j1 = clamp(floor(y1 / CELL), 0, ny - 1), si = sign(dx), sj = sign(dy);
    let tx = dx ? ((si > 0 ? i + 1 : i) * CELL - x0) / dx : Infinity, ty = dy ? ((sj > 0 ? j + 1 : j) * CELL - y0) / dy : Infinity; const ax = dx ? CELL / abs(dx) : Infinity, ay = dy ? CELL / abs(dy) : Infinity;
    for (let n = 0; n < 200; n++) { for (const p of cells[j * nx + i]) test(p); if ((i === i1 && j === j1) || min(tx, ty) > best) break; if (tx < ty) { i += si; tx += ax; } else { j += sj; ty += ay; } if (i < 0 || j < 0 || i >= nx || j >= ny) break; }
    for (const p of geo.moving) { p.q = 0; test(p); }
    if (zl < 260) for (let k = 1, n = ceil(L / 90); k <= n; k++) { const t = k / n; if (t >= best) break; if (z0 + dz * t < W.ground(x0 + dx * t, y0 + dy * t) - 1) { best = t; geo.met = null; break; } }
    return best;
  }
  const sees = (x0, y0, z0, x1, y1, z1) => ray(x0, y0, z0, x1, y1, z1) === 1;
  /* How hidden a place is, 0 to 1: 0 on a street, under a lamp or in plain sight of a street close by, 1 where no street and no lamp sees him and walls stand round him; above 0.6 one is out of sight there with somebody. z: his feet. Remembered for every square of 12, so it may be asked at every step. */
  function dark(x, y, z) {
    if (z === undefined) z = W.ground(x, y); const m = W.darks || (W.darks = new Map()), key = ((x / 12) | 0) * 4e6 + ((y / 12) | 0) * 4e2 + ((z / 40) | 0) + 50, was = m.get(key); if (was !== undefined) return was;
    const kept = geo.moving; geo.moving = NONE; let v = 1; if (room(x, y, z)) v = 0.9; else {
      for (const l of W.lamps) { const d = hypot(l.x - x, l.y - y); if (d < l.r && sees(l.x, l.y, l.z, x, y, z + 40)) v = min(v, d / l.r); }
      const N = W.streets.nodes; for (const e of W.streets.edges) {
        const a = N[e.a], b = N[e.b], L = hypot(b.x - a.x, b.y - a.y), c = (b.x - a.x) / L, s = (b.y - a.y) / L, t = clamp((x - a.x) * c + (y - a.y) * s, 0, L), d = hypot(x - a.x - c * t, y - a.y - s * t); if (d > 700 || !v) continue; if (d < e.w / 2) { v = 0; break; }
        for (let k = -8; k <= 8; k++) { const q = t + k * 70, X = a.x + c * q, Y = a.y + s * q, far = hypot(X - x, Y - y); if (q < 0 || q > L || far > 700 || far / 700 >= v) continue; if (sees(X, Y, W.ground(X, Y) + 64, x, y, z + 40)) v = far / 700; }
      }
      let n = 0; for (let k = 0; k < 8 && v; k++) if (!sees(x, y, z + 45, x + cos((k * PI) / 4) * 130, y + sin((k * PI) / 4) * 130, z + 45)) n++; v *= 0.4 + 0.1 * min(6, n);
    }
    geo.moving = kept; m.set(key, v); return v;
  }
  /* Is this point inside something? For the camera. Trees do not count: it looks through them. */
  function solid(x, y, z, pad) {
    if (z < W.ground(x, y) + pad) return true;
    for (const p of near(x, y, pad)) {
      if (p.thin || p.kind === 'tree' || z >= p.peak + pad || z <= p.base - pad) continue; const dx = x - p.x, dy = y - p.y, u = dx * p.c + dy * p.s, v = dy * p.c - dx * p.s;
      if (p.round ? hypot(u, v) < p.hw + pad && z < p.top + pad : abs(u) < p.hw + pad && abs(v) < p.hd + pad && z < topAt(p, clamp(u, -p.hw, p.hw), clamp(v, -p.hd, p.hd)) + pad) return true;
    }
    return false;
  }

  /* The side of a part nearest to a point: the way it faces and how far off it is. */
  function face(p, x, y) {
    const [u, v] = local(p, x, y); if (p.round) { const d = hypot(u, v) || 1; return { nx: (x - p.x) / d, ny: (y - p.y) / d, d: d - p.hw }; }
    const du = abs(u) - p.hw, dv = abs(v) - p.hd, k = du > dv, a = k ? sign(u) || 1 : 0, b = k ? 0 : sign(v) || 1; return { nx: a * p.c - b * p.s, ny: a * p.s + b * p.c, d: max(du, dv) };
  }
  /* The height of a part's upper side at a place, or the nearest place on it. */
  const topOf = (p, x, y) => { const [u, v] = local(p, x, y); return topAt(p, clamp(u, -p.hw, p.hw), clamp(v, -p.hd, p.hd)); };

  /* Every ledge within r of a place whose upper side lies between z and `up` above it, the highest first. part.ledges[] is { f, z, a, b, out }: f the side in the part's
   * own measures (0 +u, 1 -u, 2 +v, 3 -v), z the height of its upper side, a..b from where to where along that side, out how far it sticks out.
   * Each answer is { p, l, x, y, z, nx, ny, t, d }: the nearest place on its rim, the way it faces, where along the side that is, and how far away. */
  function ledges(x, y, z, r, up) {
    const list = []; for (const p of near(x, y, r + 12)) if (p.ledges) { const [u, v] = local(p, x, y); for (const l of p.ledges) {
      if (l.z < z || l.z > z + up) continue; const s = l.f % 2 ? -1 : 1, side = l.f < 2, rim = s * ((side ? p.hw : p.hd) + l.out), t = clamp(side ? v : u, l.a, l.b), d = side ? hypot(u - rim, v - t) : hypot(u - t, v - rim); if (d > r || s * (side ? u : v) < abs(rim) - l.out - 16) continue; // behind the wall; a little less, for a storey that hangs over him
      const [wx, wy] = side ? world(p, rim, t) : world(p, t, rim); list.push({ p, l, x: wx, y: wy, z: l.z, nx: side ? s * p.c : -s * p.s, ny: side ? s * p.s : s * p.c, t, d }); } }
    return list.sort((a, b) => b.z - a.z || a.d - b.d);
  }

  /* The room a point is in, or null. With `wide` its walls and doorways count too. Without a height only rooms on the ground count: under one upstairs there is a house. */
  function room(x, y, z, wide) { for (const r of W.rooms || []) if ((z === undefined ? r.floor < STEP : z > r.floor - STEP && z < r.ceil) && over(r, x, y, wide || 0)) return r; if (z < 80 && W.cellars) for (const r of W.cellars) if (z > r.floor - STEP && z < r.ceil && over(r, x, y, wide || 0)) return r; return null; }
  const over = (r, x, y, e) => { const dx = x - r.x, dy = y - r.y, c = cos(r.a), s = sin(r.a); return abs(dx * c + dy * s) < r.hw + e && abs(dy * c - dx * s) < r.hd + e; };
  /* The open door of a room whose middle is within r of a point, or null. Without a height only doors on the ground count. */
  function door(x, y, r, z) { for (const q of W.rooms || []) if (z === undefined ? q.floor < STEP : abs(z - q.floor) < 60) for (const d of q.doors) if (d.open && abs(d.x - x) < r && abs(d.y - y) < r && hypot(d.x - x, d.y - y) < r) return d; return null; }
  const WALL = 16;
  // ---- The way there, on foot: squares one metre wide ---------------------------
  /* Which squares can be walked on takes a while to find out, and a town is taken into use a dozen times while it is built. So use() only says that it is due, and it is done once: a row at a time where there is a picture to
   * keep moving (walks, load.js), and otherwise at once when somebody asks for a way. Whoever only asks about a place or two while it is due (one) gets those alone. Always as if it had been done in use(): the carts that
   * have come since do not count, and nobody else's list of near() is lost by it. */
  const N = 40; let nav = null, slip = null, nw = 0, nh = 0, cost, came, mark, run = 0, due = null, asks = 0, boards = []; const heap = [];
  const aside = (f) => { const m = geo.moving, l = found.slice(); geo.moving = NONE; try { return f(); } finally { geo.moving = m; found.length = 0; for (const p of l) found.push(p); } };
  const barred = (i, j) => { const x = (i + 0.5) * N, y = (j + 0.5) * N; return boards.some((p) => { const R = max(p.hw, p.hd) + 3 * N; return abs(p.x - x) < R && abs(p.y - y) < R; }); }; // what stands there hangs on the squares around it: see bar
  const row = () => aside(() => { if (due.next().done) due = null; }), ready = () => { while (due) row(); }, one = (i, j) => { if (++asks > 4000 || barred(i, j)) { ready(); return nav[j * nw + i]; } return aside(() => (stands(i, j) && !(W.holes || []).some((q) => pit(q, i, j)) ? 1 : 0)); };
  const stands = (i, j) => { const x = (i + 0.5) * N, y = (j + 0.5) * N, w = W.water(x, y); return (w === null || w === undefined || w < W.ground(x, y)) && !room(x, y, undefined, WALL) && clear(x, y, 13, W.ground(x, y), 60) && !flight(x, y); }, pit = (q, i, j) => abs((i + 0.5) * N - q.x) < q.hw + 9 && abs((j + 0.5) * N - q.y) < q.hd + 9;
  function* walks() { while (due) { row(); yield; } }
  function* squares() {
    nav = new Uint8Array(nw * nh); cost = new Float32Array(nw * nh); came = new Int32Array(nw * nh); mark = new Uint32Array(nw * nh); run = 0;
    for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) { if (stands(i, j)) nav[j * nw + i] = 1; if (i === nw - 1) yield; }
    for (const q of W.holes || []) for (let j = max(0, floor((q.y - q.hd) / N) - 1); j <= min(nh - 1, floor((q.y + q.hd) / N) + 1); j++) for (let i = max(0, floor((q.x - q.hw) / N) - 1); i <= min(nw - 1, floor((q.x + q.hw) / N) + 1); i++) if (pit(q, i, j)) nav[j * nw + i] = 0; // nobody is led into a pit
    for (const p of boards) bar(p); yield;
    slip = new Uint8Array(nw * nh); for (let j = 1; j < nh; j++) for (let i = 1; i < nw; i++) { const k = j * nw + i, a = nav[k - nw - 1], b = nav[k - nw], c = nav[k - 1], d = nav[k]; if (a && d && !b && !c) slip[k] = lane(i, j, 1); else if (b && c && !a && !d) slip[k] = lane(i, j, -1); if (i === nw - 1 && j % 8 === 0) yield; }
  }
  /* Boards and stacks of wood in an alley are thinner than a square, and two free squares may lie on either side of one: there the square nearer to it is shut, so that no straight way leads through. */
  function bar(p) {
    const R = max(p.hw, p.hd) + N, i0 = max(0, floor((p.x - R) / N)), i1 = min(nw - 2, floor((p.x + R) / N)), j0 = max(1, floor((p.y - R) / N)), j1 = min(nh - 2, floor((p.y + R) / N)), at = (i, j) => local(p, (i + 0.5) * N, (j + 0.5) * N), off = (q) => abs(q[1]) + max(0, abs(q[0]) - p.hw);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const k = j * nw + i, l = k + b * nw + a; if (!nav[k] || !nav[l]) continue; const A = at(i, j), B = at(i + a, j + b); if (A[1] * B[1] >= 0) continue; const t = A[1] / (A[1] - B[1]); if (abs(A[0] + (B[0] - A[0]) * t) < p.hw + 20) nav[off(A) < off(B) ? k : l] = 0; }
  }
  /* The ground right beside the lowest flight of an outdoor stair: whoever runs past there would climb it by mistake. */
  const flight = (x, y) => near(x, y, 14).some((p) => { if (p.kind !== 'ramp' || p.base >= W.ground(x, y)) return false; const [u, v] = local(p, x, y); return abs(u) < p.hw + 14 && abs(v) < p.hd + 14; });
  /* A narrow alley that runs aslant can lie so that two squares of it touch only at a corner (slip, at the square below and right of it). There one gets through if the line from middle to middle is clear. */
  const lane = (i, j, s) => { for (let k = -4; k <= 4; k++) { const x = i * N + k * 5, y = j * N + k * 5 * s; if (!clear(x, y, 13, W.ground(x, y), 60)) return 0; } return 1; };
  /* An open hatch in the floor of a room, { x, y, c, s, r }: nobody is led over it. */
  const gapes = (r, x, y) => { const q = r.open; if (!q) return false; const [u, v] = local(q, x, y); return max(abs(u), abs(v)) < q.r + 8; };
  const free = (x, y, R) => { const r = R || (W.rooms && room(x, y, undefined, WALL)); if (r) return over(r, x, y, WALL) && clear(x, y, 13, r.floor, 60) && !gapes(r, x, y); const i = floor(x / N), j = floor(y / N); return i >= 0 && j >= 0 && i < nw && j < nh && (due ? one(i, j) : nav[j * nw + i]) === 1; };
  function nearest(x, y) { // the closest free square
    if (due) ready();
    const ci = floor(x / N), cj = floor(y / N);
    for (let r = 0; r < 14; r++) { let best = -1, bd = 1e9; for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { if (max(abs(i - ci), abs(j - cj)) !== r || i < 0 || j < 0 || i >= nw || j >= nh || !nav[j * nw + i]) continue; const d = hypot((i + 0.5) * N - x, (j + 0.5) * N - y); if (d < bd) { bd = d; best = j * nw + i; } } if (best >= 0) return best; }
    return -1;
  }
  const straight = (x0, y0, x1, y1, R) => { const n = ceil(hypot(x1 - x0, y1 - y0) / 16); for (let k = 0; k <= n; k++) if (!free(lerp(x0, x1, k / n), lerp(y0, y1, k / n), R)) return false; return true; };
  /* Can one walk straight there? With the heights az and bz never from one floor to another, nor off the edge of a stair. */
  function walkable(ax, ay, bx, by, az, bz) {
    const A = indoors(ax, ay, az), B = indoors(bx, by, bz), up = (P) => P && P.r.floor >= STEP; if (!up(A) && !up(B)) return straight(ax, ay, bx, by);
    return !!A && !!B && A.r === B.r && (A.d ? A.d === B.d && A.k === B.k : !B.d && straight(ax, ay, bx, by, A.r));
  }
  /* Where somebody at a height is who does not stand in the street: in a room { r }, or on the way up to one { r, d, k }: its door, and which piece of the way he is on. Otherwise null. */
  function indoors(x, y, z) {
    const r = W.rooms && room(x, y, z, WALL); return r ? { r } : z === undefined || z < W.ground(x, y) + STEP ? null : climb(x, y, z, 90);
  }
  /* Which stair he is on, no more than `over` above it, with the height f of its floor there. The corners of a landing count. */
  function climb(x, y, z, over) {
    let best = null, e = 50; for (const r of W.rooms || []) for (const d of r.doors) if (d.way) for (let k = d.way.length - 1; k >= 0; k--) { const [px, py] = d.way[k], [qx, qy] = d.way[k + 1] || step(d, -1), X = qx - px, Y = qy - py, t = clamp(((x - px) * X + (y - py) * Y) / (X * X + Y * Y), 0, 1), l = hypot(px + X * t - x, py + Y * t - y); if (l >= e) continue; const f = floorAt(px + X * t, py + Y * t, r.floor); if (z > f - 30 && z < f + over) { best = { r, d, k, f }; e = l; } }
    return best;
  }
  /* The floor for somebody who is moved in long strides far from the player: that of a room upstairs, or of the stair to it, and otherwise the ground. z is his height, or that of the next point of his way if it is higher. */
  function level(x, y, z) { const g = W.ground(x, y); if (!(z > g + STEP)) return g; const r = room(x, y, z, WALL), q = r ? null : climb(x, y, z, 1e9); return r && r.floor >= STEP ? r.floor : q ? q.f : g; }
  /* The way between two places of the same room or its stair. */
  function through(A, ax, ay, B, bx, by) {
    if (A.d && B.d) return (A.d !== B.d ? [] : A.k < B.k ? A.d.way.slice(A.k + 1, B.k + 1) : A.d.way.slice(B.k + 1, A.k + 1).reverse()).concat([[bx, by]]); if (A.d) { const q = step(A.d, -1), l = within(A.r, ...q, bx, by); return l && [...A.d.way.slice(A.k + 1), q, ...l]; }
    if (B.d) { const l = within(A.r, ax, ay, ...step(B.d, -1)); return l && [...l, ...B.d.way.slice(B.k + 1).reverse(), [bx, by]]; } return within(A.r, ax, ay, bx, by);
  }
  /* Out of such a place by one of its doors, up to the last point before the street, and in again. */
  const leave = (P, x, y, d) => { if (P.d) return d.way.slice(1, P.k + 1).reverse(); const l = within(P.r, x, y, ...step(d, -1)); return l && l.concat(outside(d).slice(1).reverse()); };
  const enter = (P, x, y, d) => { if (P.d) return [...d.way.slice(1, P.k + 1), [x, y]]; const l = within(P.r, ...step(d, -1), x, y); return l && [...outside(d).slice(1), step(d, -1), ...l]; };
  /* A list of [x, y] to walk through, or null. It looks at no more than `limit` squares. Whoever is upstairs, or wants to go there, gives the heights az and bz as well: then the way leads
   * up the stair and every point of it that is not on the ground carries its height, [x, y, z]. */
  function route(ax, ay, bx, by, limit, az, bz) {
    const A = indoors(ax, ay, az), B = indoors(bx, by, bz), high = (l, P) => { if (P && P.r.floor >= STEP) for (const q of l) q[2] = floorAt(q[0], q[1], P.r.floor); return l; }; if (!A && !B) return streets(ax, ay, bx, by, limit);
    if (A && B && A.r === B.r) { const l = through(A, ax, ay, B, bx, by); return l && high([[ax, ay], ...l.map((q) => q.slice())], A); }
    let best = null, bl = 1e9; for (const d of A ? A.d ? [A.d] : A.r.doors : [0]) for (const e of B ? B.d ? [B.d] : B.r.doors : [0]) { if (d.window || e.window) continue; // by the door that makes the shortest way
      const p = d ? outside(d)[0].slice() : [ax, ay], q = e ? outside(e)[0].slice() : [bx, by], l = hypot(p[0] - q[0], p[1] - q[1]) + (d ? hypot(p[0] - ax, p[1] - ay) : 0) + (e ? hypot(q[0] - bx, q[1] - by) : 0); if (l >= bl) continue;
      const a = d ? leave(A, ax, ay, d) : [], b = e ? enter(B, bx, by, e) : []; if (!a || !b) continue; best = [a, p, q, b]; bl = l; }
    if (!best) return null; const [a, p, q, b] = best, m = streets(p[0], p[1], q[0], q[1], limit), copy = (l, P) => high(l.map((v) => v.slice()), P); if (!m) return null; const out = A ? copy([[ax, ay], ...a], A) : []; if (A) m.unshift(p); if (!B) return out.concat(m);
    const e = m[m.length - 1]; if (hypot(e[0] - q[0], e[1] - q[1]) > 60) return out.concat(m); if (e[0] !== q[0] || e[1] !== q[1]) m.push(q); return out.concat(m, copy(b, B)); // does not reach the door: as far as it goes
  }
  /* A pace out of a door (1) or into the room (-1), and the way from the street to the door: that pace, or from the foot of a stair up to the landing. */
  const outside = (d) => d.way || [step(d, 1)], step = (d, k) => [d.x + cos(d.a) * 34 * k, d.y + sin(d.a) * 34 * k];
  /* Inside a room: squares of half a metre that lie along its walls. */
  const M = 20;
  function within(r, ax, ay, bx, by) {
    if (straight(ax, ay, bx, by, r)) return [[bx, by]]; const R = r.rn || (r.rn = { c: cos(r.a), s: sin(r.a), n: 2 * floor((r.hw - 13) / M) + 1, m: 2 * floor((r.hd - 13) / M) + 1 }), { c, s, n, m } = R, pt = (k) => { const u = (k % n - (n - 1) / 2) * M, v = (((k / n) | 0) - (m - 1) / 2) * M; return [r.x + u * c - v * s, r.y + u * s + v * c]; };
    if (!r.nav) { r.nav = new Uint8Array(n * m); for (let k = 0; k < n * m; k++) { const p = pt(k); r.nav[k] = clear(p[0], p[1], 13, r.floor, 60) && !gapes(r, p[0], p[1]) ? 1 : 0; } }
    const close = (x, y) => { let b = -1, bd = 1e9; for (let k = 0; k < n * m; k++) if (r.nav[k]) { const p = pt(k), d = hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = k; } } return b; }, from = close(ax, ay), to = close(bx, by); if (from < 0) return null;
    const came = new Int32Array(n * m).fill(-2), list = [from]; came[from] = -1; for (let h = 0; h < list.length && came[to] === -2; h++) { const k = list[h], i = k % n, j = (k / n) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + di, y = j + dj, q = y * n + x; if (x < 0 || y < 0 || x >= n || y >= m || !r.nav[q] || came[q] !== -2 || (di && dj && (!r.nav[j * n + x] || !r.nav[y * n + i]))) continue; came[q] = k; list.push(q); } }
    if (came[to] === -2) return null; const line = []; for (let k = to; k >= 0; k = came[k]) line.push(pt(k)); line.reverse(); if (free(bx, by, r)) line.push([bx, by]);
    const path = [line[0]]; for (let i = 0; i < line.length - 1;) { let k = line.length - 1; while (k > i + 1 && !straight(line[i][0], line[i][1], line[k][0], line[k][1], r)) k--; path.push(line[k]); i = k; } return path;
  }
  function streets(ax, ay, bx, by, limit) {
    const from = nearest(ax, ay), to = nearest(bx, by); if (from < 0 || to < 0) return null;
    const ti = to % nw, tj = (to / nw) | 0, h = (c) => { const x = abs((c % nw) - ti), y = abs(((c / nw) | 0) - tj); return max(x, y) + 0.414 * min(x, y); };
    run++; heap.length = 0; cost[from] = 0; mark[from] = run; came[from] = -1; put(from, h(from)); let left = limit || 14000, close = from, cd = h(from);
    while (heap.length && left-- > 0) {
      const c = take(); if (c === to) { close = to; break; } const hc = h(c); if (hc < cd) { cd = hc; close = c; } const ci = c % nw, cj = (c / nw) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= nw || j >= nh) continue; const k = j * nw + i; if (!nav[k] || (di && dj && (!nav[cj * nw + i] || !nav[j * nw + ci]) && !slip[max(cj, j) * nw + max(ci, i)])) continue;
        const g = cost[c] + (di && dj ? 1.414 : 1); if (mark[k] === run && cost[k] <= g) continue; mark[k] = run; cost[k] = g; came[k] = c; put(k, g + h(k));
      }
    }
    if (close === from && from !== to) return null;
    const line = []; for (let c = close; c >= 0; c = came[c]) line.push([((c % nw) + 0.5) * N, (((c / nw) | 0) + 0.5) * N]); line.reverse();
    const path = [line[0]]; for (let i = 0; i < line.length - 1;) { let k = min(line.length - 1, i + 24); while (k > i + 1 && !straight(line[i][0], line[i][1], line[k][0], line[k][1])) k--; path.push(line[k]); i = k; }
    if (close === to && free(bx, by)) path[path.length - 1] = [bx, by]; return path;
  }
  function put(c, f) { let i = heap.length; heap.push([f, c]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } }
  function take() { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[i][0] <= heap[l][0]) break; const t = heap[l]; heap[l] = heap[i]; heap[i] = t; i = l; } } return top[1]; }

  /* "by the well", for what people say and for the map. The smallest named place wins. */
  function placeName(x, y) { let best = null, r = 1e9; for (const p of W.places) if (p.r < r && hypot(x - p.x, y - p.y) < p.r) { best = p.name; r = p.r; } return best || (x < 5400 ? 'in the wood' : 'in the back lanes'); }

  /* What the others ask as geo.free: may somebody be set down here, or stroll here? A room that is `apart` is no place for that. Who has business in there is sent by a route, and that leads in. */
  const byChance = (x, y, R) => { if (!R) for (const r of W.rooms || []) if (r.apart && over(r, x, y, WALL)) return false; return free(x, y, R); };
  const geo = (WW.geo = { STEP, CELL, world: null, moving: NONE, on: null, met: null, part, turn, topAt, topOf, face, local, at: world, use, near, floorAt, push, clear, ray, sees, dark, solid, free: byChance, route, walkable, indoors, level, room, door, placeName, ledges });
})(typeof globalThis !== 'undefined' ? globalThis : window);
