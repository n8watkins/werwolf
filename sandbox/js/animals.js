/* What lives in the wood, on the farm and over the roofs, and the small hunt for birds in the air.
 * Every animal is made from numbers: o.k its size, o.tone its colour, o.fast its legs, o.nerve how close it lets you come (1 is usual).
 * They notice by sight and by noise. o.alert goes from 0 to 1: past 0.35 it stops and looks at you, at 1 it is off.
 * Birds, herds and packs belong to a group in s.flocks. New animals appear out of sight and those left far behind are dropped, so there are always some near. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap, lerp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, exp, floor, sqrt, PI } = Math, { emit, walk, settle, noise } = WW.sim, TAU = PI * 2;
  // ---- Numbers ---------------------------------------------------------------------
  /* see: how far it makes you out when you walk toward it. fly: how fast it flies. eat: only for kinds config.js does not have. */
  const KIND = {
    squirrel: { r: 5, tall: 12, hp: 1, run: 255, walk: 95, see: 270, tones: ['#a4552a', '#8f4a28', '#b5683a', '#6e4a34', '#5a5552'] },
    hare: { r: 7, tall: 20, hp: 1, run: 365, walk: 60, see: 330, tones: ['#8d7455', '#7b6449', '#a08a68', '#6d5b47'] },
    deer: { r: 15, tall: 60, hp: 30, run: 395, walk: 44, see: 470, tones: ['#9a6a40', '#8a5c38', '#a97a4e', '#7d5838'] },
    boar: { r: 16, tall: 38, hp: 90, run: 420, walk: 40, see: 330, tones: ['#3f342c', '#4a3b30', '#332c28'] },
    fox: { r: 8, tall: 24, hp: 1, run: 350, walk: 92, see: 420, eat: 24, tones: ['#b8602c', '#a65227', '#c4753a', '#8a4a2c'] },
    mouse: { r: 3, tall: 5, hp: 1, run: 150, walk: 50, see: 110, eat: 3, tones: ['#7a6a5a', '#63564a'] },
    bird: { r: 6, tall: 11, hp: 1, fly: 215, see: 215, tones: ['#6b5a44', '#8a4a36', '#54606e', '#857a5c', '#3a3634'] },
    crow: { r: 8, tall: 16, hp: 1, fly: 225, see: 330, eat: 9, tones: ['#1e1f25', '#26262b', '#17181c'] },
    pigeon: { r: 7, tall: 13, hp: 1, fly: 235, see: 200, eat: 9, tones: ['#7f8894', '#6d7480', '#9a978f', '#a9a39a', '#5a5f6a'] },
    owl: { r: 9, tall: 22, hp: 1, fly: 185, see: 230, tones: ['#a58a63', '#8a7354', '#b9a584', '#75614a'] },
    duck: { r: 8, tall: 14, hp: 1, fly: 240, walk: 34, see: 290, eat: 14, tones: ['#6d5c46', '#7f7768', '#5b5148'] },
    cow: { r: 20, tall: 56, hp: 60, run: 150, walk: 30, see: 150, tones: ['#7a5238', '#8f6a4a', '#4a3a30', '#a08a72'] },
    horse: { r: 20, tall: 62, hp: 90, run: 330, walk: 72, see: 0, eat: 60, tones: ['#5a4030', '#6e4c34', '#3a2c26', '#8a6f55'] }, // in the shafts (crowd.js) or in a stable: she does not live wild
    goat: { r: 10, tall: 34, hp: 30, run: 240, walk: 50, see: 0, eat: 40, tones: ['#b9ad98'] },
    rat: { r: 4, tall: 6, hp: 1, run: 215, walk: 85, see: 190, eat: 6, tones: ['#57493e', '#463c35', '#6a5a4c'] },
    cat: { r: 6, tall: 16, hp: 1, run: 330, walk: 48, see: 260, eat: 12, tones: ['#3a3532', '#8f7a5c', '#9a968c', '#a5602f', '#1f1d1d'] },
  };
  const NEAR = 1500, KEEP = 2700, MOST = 120, AIR = { reach: 25, high: 33, sure: 1.25, luck: 0.12, lead: [0.03, 0.14, 0.25], see: 0.24, lost: 0.3, learn: 3, streak: 14, push: 130, least: 280, turn: 1.3, wide: 1.25, sight: 0.5, keep: 0.3, bend: 700 }; // how wide and how high the jaws snap, how much wider for the bird in the ring, and wider still for each leap in a row that got nothing (up to 4), how long before the last moment the ring turns gold, how long it is white first, how long it stays with a bird that got away, catches until the hint goes, seconds before a hunt is over
  /* How many of each there should be round you, by the kind of country. A group counts as its members. */
  const WANT = { wood: { squirrel: 6, hare: 4, deer: 4, bird: 6, owl: 2, boar: 1, fox: 1, mouse: 3 }, open: { hare: 3, crow: 4, bird: 5 }, pond: { duck: 5 }, farm: { cow: 6, crow: 4 }, village: { bird: 5, crow: 4, cat: 2, rat: 3, mouse: 2 }, town: { pigeon: 12, rat: 4, cat: 2, crow: 3 } }, GROUP = { deer: [3, 6], bird: [4, 7], crow: [3, 5], pigeon: [5, 8], duck: [3, 5], cow: [5, 7], hare: [1, 2], mouse: [1, 2] };
  const RARE = { deer: { name: 'The white hart!', tone: [0.93, 0.92, 0.88] }, owl: { name: 'The golden owl!', tone: [1, 0.78, 0.25] }, fox: { name: 'The black fox!', tone: [0.09, 0.09, 0.11] } };
  const FLYER = { bird: 1, crow: 1, pigeon: 1, owl: 1, duck: 1 }, SMALL = (o) => o.r * 1 < 10.5 && o.kind !== 'boar', TONES = {}, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const coat = (c, light, warm, cold) => c.map((v, i) => clamp(v * light * (1 + ([warm, 1, cold][i] - 1) * 0.25), 0, 1)); // one lighter, one darker, hardly one of another colour: with red, green and blue each for themselves a goat came out mint green
  for (const k in KIND) { TONES[k] = KIND[k].tones.map(hex); if (C.eat[k] === undefined) C.eat[k] = KIND[k].eat; }

  // ---- The country -------------------------------------------------------------------
  let forW = null, treeGrid = null, roofGrid = null, wells = [], roofs = [], yards = [], pens = [];
  /* Trees by squares of 260 units, and roofs to sit on. Worked out once for each world. */
  function learn() { const w = geo.world; if (forW === w) return; forW = w; treeGrid = new Map(); for (const t of w.trees) { const k = floor(t.x / 260) * 4096 + floor(t.y / 260), l = treeGrid.get(k); if (l) l.push(t); else treeGrid.set(k, [t]); } pens = (w.dress || []).filter((d) => d.k === 'mire'); roofs = (w.houses || []).map((h) => [h.x, h.y, h.a, h.hw]); roofGrid = new Map(); for (const h of roofs) { const k = floor(h[0] / 300) * 4096 + floor(h[1] / 300), l = roofGrid.get(k); if (l) l.push(h); else roofGrid.set(k, [h]); } wells = (w.wood && w.wood.burrows) || []; yards = squares(w); }
  /* Where flocks of pigeons walk about in the town: twice on the market, in the church yard, and on the quay. Each has a list of open spots. */
  function squares(w) {
    const S = w.spots || {}, N = (w.streets && w.streets.nodes) || [], P = roofs.length && WW.mod.crowd && WW.mod.crowd.plan ? WW.mod.crowd.plan() : null, l = [], lane = (c) => { let b = 1e9; for (const q of (P && P.drive) || []) { const u = clamp((c[0] - q.x) * q.ux + (c[1] - q.y) * q.uy, 0, q.L); b = min(b, hypot(q.x + q.ux * u - c[0], q.y + q.uy * u - c[1])); } return b; }, add = (x, y, r) => { const at = []; for (let i = -r; i <= r; i += 62) for (let j = -r; j <= r; j += 62) if (hypot(i, j) <= r && geo.free(x + i, y + j) && geo.clear(x + i, y + j, 64, w.ground(x + i, y + j) + 2, 60)) at.push([x + i, y + j]); const off = at.map((c) => [lane(c), c]).sort((a, b) => b[0] - a[0]), n = off.filter((c) => c[0] > 150).length; if (at.length > 3) l.push({ x, y, at: off.slice(0, max(6, n)).map((c) => c[1]) }); }; // clear of the carts, where there is room
    if (S.market) { add(S.market.x - 170, S.market.y - 130, 330); add(S.market.x + 190, S.market.y + 170, 330); } if (S.church) add(S.church.x, S.church.y, 520); const q = P && P.landing ? P.landing.map((i) => N[i]).filter(Boolean).sort((a, b) => a.x - b.x) : []; for (const k of [0.4, 0.75]) if (q.length) { const n = q[(q.length * k) | 0]; add(n.x, n.y, 260); } return l;
  }
  function trees(x, y, r, f) { for (let i = floor((x - r) / 260); i <= floor((x + r) / 260); i++) for (let j = floor((y - r) / 260); j <= floor((y + r) / 260); j++) { const l = treeGrid.get(i * 4096 + j); if (l) for (const t of l) { const d = hypot(t.x - x, t.y - y); if (d < r) f(t, d); } } }
  const copy = (t) => ({ x: t.x, y: t.y, r: t.r, h: t.h, z: t.z || 0 });
  const land = (x, y) => { const L = WW.LAND, w = geo.world; if (!L) return 'open'; if (x > L.WEST && x < L.EAST && y > L.NORTH && y < L.QUAY) return 'town'; if (y > L.QUAY - 40 || x > L.WEST - 90) return 'none'; if (w.spots.farm && hypot(x - w.spots.farm.x + 170, y - w.spots.farm.y + 260) < 700) return 'farm'; if (w.village && w.village.inside(x, y)) return 'village'; if (w.POND && hypot(x - w.POND.x, y - w.POND.y) < w.POND.r) return 'pond'; if (x > L.WOOD || (w.CLEAR && hypot(x - w.CLEAR.x, y - w.CLEAR.y) < w.CLEAR.r)) return 'open'; return 'wood'; };
  const R = (s, a, b) => a + (b - a) * WW.rnd(s), pick = (s, l) => l[(WW.rnd(s) * l.length) | 0], inMap = (v, m) => clamp(v, 130, m - 130);

  // ---- Making one, and making some ----------------------------------------------------
  function make(s, kind, x, y, z, grp) {
    const K = KIND[kind], k = kind === 'deer' || kind === 'cow' ? R(s, 0.84, 1.16) : R(s, 0.8, 1.26), o = { id: s.next++, group: 'animal', kind, look: (WW.rnd(s) * 1e6) | 0, x, y, z, px: x, py: y, pz: z, r: K.r * (0.5 + 0.5 * k), tall: K.tall * k, hp: Math.ceil(K.hp * k), heading: R(s, 0, 6.28), mode: 'idle', t: R(s, 0, 4), speed: 0, vz: 0, k, tone: coat(pick(s, TONES[kind]), R(s, 0.88, 1.12), R(s, 0.88, 1.12), R(s, 0.88, 1.12)),fast: R(s, 0.88, 1.12), nerve: R(s, 0.75, 1.45), alert: 0, los: 0, home: [x, y, z], grp: grp || 0 };
    const q = RARE[kind]; if (q && s.wild.rare <= 0) { s.wild.rare = R(s, 70, 150); o.rare = q.name; o.tone = q.tone.slice(); o.fast = 1.12; o.nerve = 0.8; o.k = o.k > 1 ? o.k : 2 - o.k; } s.animals.push(o); return o;
  }
  /* A place for this kind near (x, y): [x, y, z] or null. */
  function spot(s, kind, x, y) {
    const w = geo.world, c = land(x, y), g = w.ground(x, y);
    if (kind === 'pigeon' || kind === 'cat' || (kind === 'crow' && c === 'town')) { let b = null, bd = 300; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const h of roofGrid.get((floor(x / 300) + i) * 4096 + floor(y / 300) + j) || []) { const d = hypot(h[0] - x, h[1] - y); if (d < bd && WW.rnd(s) < 0.7) { bd = d; b = h; } } return b ? [b[0], b[1], geo.floorAt(b[0], b[1], 900), b[2], b[3]] : null; }
    if (kind === 'owl') { const low = WW.rnd(s) < 0.6, W = w.wood; let b = null, c = null, n = 0, m = 0; if (W) for (const q of W.perches) { if (abs(q[0] - x) > 260 || abs(q[1] - y) > 260) continue; const h = q[2] - w.ground(q[0], q[1]); if (h < 180) continue; if (h < 310 === low) { if (WW.rnd(s) * ++n < 1) b = q; } else if (WW.rnd(s) * ++m < 1) c = q; } b = b || c; if (b) return [b[0], b[1], b[2]]; trees(x, y, 260, (t) => { if (t.h > 340 && WW.rnd(s) * ++n < 1) b = [t.x, t.y, t.z + t.h]; }); return b; } // more often on a low branch, where a held leap gets it
    if (kind === 'duck') return c === 'pond' && g < -34 ? [x, y, w.water(x, y) - 2] : null; if (kind === 'cow') return c === 'farm' && geo.free(x, y) ? [x, y, g] : null; if (kind === 'rat') return (c === 'town' || c === 'village') && geo.free(x, y) && !geo.free(x + 44, y) ? [x, y, g] : null;
    if (c === 'town' || c === 'none' || c === 'pond' || !geo.free(x, y)) return null; if (kind === 'crow') return c === 'wood' ? null : [x, y, g]; if (kind === 'hare' || kind === 'bird') return [x, y, g]; return c === 'wood' || (c === 'village' && kind === 'mouse') ? [x, y, g] : null;
  }
  /* Out of sight of you: something in between, or well behind your back. */
  const unseen = (s, x, y, z) => { const p = s.player, d = hypot(x - p.x, y - p.y); return d > 1950 || (d > 520 && !geo.sees(p.x, p.y, p.z + 85, x, y, z + 14)); };
  function some(s, kind, at, far, many) {
    const g = many || GROUP[kind], n = g ? Math.round(R(s, g[0], g[1])) : 1, flock = n > 1 || FLYER[kind] ? { id: s.next++, kind, x: at[0], y: at[1], z: at[2], mode: 'down', t: 0, dir: WW.rnd(s) < 0.5 ? 1 : -1, ring: R(s, 190, 270), guard: 0, stay: 9 } : null; if (flock) s.flocks.push(flock);
    for (let i = 0; i < n; i++) { const q = seat(s, kind, at, i, n), o = make(s, kind, q[0], q[1], q[2], flock ? flock.id : 0); o.heading = q[3] === undefined ? o.heading : q[3]; if (kind === 'squirrel' || kind === 'fox') { let b = null, bd = 400; trees(o.x, o.y, 400, (t, d) => { if (d < bd) { bd = d; b = t; } }); if (b) o.tree = copy(b); } if (far && FLYER[kind] && kind !== 'owl') { const a = R(s, 0, TAU); o.home = [q[0], q[1], q[2]]; o.x = o.px = inMap(s.player.x + cos(a) * 1960, geo.world.W); o.y = o.py = inMap(s.player.y + sin(a) * 1960, geo.world.H); o.z = o.pz = q[2] + 180; o.mode = 'fly'; o.way = 'land'; o.heading = a + PI; } } if (far && flock) flock.mode = 'land'; return n;
  }
  /* Where number i of n sits, feeds or stands. */
  function seat(s, kind, at, i, n) {
    const w = geo.world; if (at.length > 3) { const u = clamp((i - (n - 1) / 2) * R(s, 20, 30), -at[4] * 0.85, at[4] * 0.85), x = at[0] + cos(at[3]) * u, y = at[1] + sin(at[3]) * u; return [x, y, geo.floorAt(x, y, 900), at[3] + (WW.rnd(s) < 0.5 ? 1 : -1) * PI / 2]; }
    if (n < 2) return [at[0], at[1], at[2]]; const wide = { deer: 130, cow: 330, duck: 70, hare: 60, yard: 84 }[at.yard ? 'yard' : kind] || 52; for (let j = 0; j < 6; j++) { const a = R(s, 0, TAU), d = wide * sqrt(WW.rnd(s)) + 12, x = at[0] + cos(a) * d, y = at[1] + sin(a) * d; if (kind === 'duck') { if (w.ground(x, y) < -30) return [x, y, at[2]]; } else if (geo.free(x, y) && !shy({ kind }, x, y)) return [x, y, w.ground(x, y)]; } return [at[0] + i * 9 - n * 4, at[1] + (i % 2) * 12, at[2]];
  }
  /* Every square and yard near you has its own pigeons on the ground. Eaten or gone, others come after a while. */
  function yard(s) {
    const p = s.player, Y = s.wild.yard || (s.wild.yard = yards.map(() => 0)); for (let i = 0; i < yards.length; i++) { const q = yards[i], d = hypot(q.x - p.x, q.y - p.y); if (d > 1700) continue; if (s.flocks.some((f) => f.yard === i + 1)) { Y[i] = s.time + 45; continue; } if (s.time < Y[i] || s.animals.length > MOST - 12) continue; const c = pick(s, q.at), z = geo.world.ground(c[0], c[1]), hid = unseen(s, c[0], c[1], z), at = [c[0], c[1], z]; at.yard = 1; some(s, 'pigeon', at, !hid && s.time > 1, [7, 10]); const f = s.flocks[s.flocks.length - 1]; f.yard = i + 1; f.ring *= 0.72; for (const o of s.animals) if (o.grp === f.id) { o.yard = 1; o.nerve *= 1.5; } return; } // town birds are used to people
  }
  /* The village is poor: one cow to a pen. One that was killed is not replaced this night. */
  function penned(s, first) {
    const lost = s.wild.lost || (s.wild.lost = []); pens.forEach((q, i) => { const o = s.animals.find((v) => v.pen === i + 1); if (o) { if (o.hp <= 0) lost[i] = 1; return; } const z = geo.world.ground(q.x, q.y); if (lost[i] || hypot(q.x - s.player.x, q.y - s.player.y) > 2300 || !(first || unseen(s, q.x, q.y, z))) return; const dice = s.rng; s.rng = (s.seed * 7919 + i * 104729) >>> 0; const c = make(s, 'cow', q.x, q.y, z, 0); s.rng = dice; c.pen = i + 1; }); // dice of their own: the same two cows all night, and nobody else's luck changes
  }
  /* Five times a second: drop what is far away, and if something is missing round you, put it where you cannot see it. */
  function people(s, tries) {
    const p = s.player, L = s.animals; if (L.length > MOST * 0.6) { const n = L.length; s.animals = L.filter((o) => !(o.mode === 'gone' && !(o.hole > 0) && o.t > 1) && (hypot(o.x - p.x, o.y - p.y) < KEEP || o.rare || o.led)); if (s.animals.length < n) s.flocks = s.flocks.filter((f) => s.animals.some((o) => o.grp === f.id)); } else if (L.some((o) => o.mode === 'gone' && !(o.hole > 0) && o.t > 1)) s.animals = L.filter((o) => !(o.mode === 'gone' && !(o.hole > 0) && o.t > 1));
    if (pens.length) penned(s, tries > 9); if (yards.length && p.x > 5900) yard(s); if (s.animals.length >= MOST) return; const have = {}; for (const o of s.animals) if (o.hp > 0 && !o.yard && !o.pen && abs(o.x - p.x) < NEAR + 300 && hypot(o.x - p.x, o.y - p.y) < (o.way === 'land' ? 2100 : NEAR)) have[o.kind] = (have[o.kind] || 0) + 1;
    if (s.wild.rare <= 0 && p.x < 5300 && !s.animals.some((o) => o.rare && o.hp > 0)) { const kind = pick(s, ['deer', 'deer', 'owl', 'fox']), a = R(s, 0, TAU), d = R(s, 700, 1300), q = spot(s, kind, p.x + cos(a) * d, p.y + sin(a) * d); if (q && unseen(s, q[0], q[1], q[2])) some(s, kind, q); }
    for (let n = 0; n < tries; n++) { const a = R(s, 0, TAU), lead = min(500, p.speed), d = R(s, 560, 1380), x = p.x + cos(a) * d + p.vx * lead / 900, y = p.y + sin(a) * d + p.vy * lead / 900; if (x < 150 || y < 150 || x > geo.world.W - 150 || y > geo.world.H - 150) continue; const c = land(x, y), want = WANT[c]; if (!want) continue; const l = Object.keys(want).filter((k) => (have[k] || 0) < want[k] * (k === 'rat' || k === 'mouse' ? (s.mode === 'night' ? 1 : 0.5) : 1) && ((have[k] || 0) === 0 || !GROUP[k] || GROUP[k][0] < 3 || (have[k] || 0) <= want[k] - GROUP[k][0])); if (!l.length) continue; const kind = pick(s, l), at = spot(s, kind, x, y); if (!at) continue; const hid = unseen(s, at[0], at[1], at[2]); if (!hid && !(FLYER[kind] && kind !== 'owl' && kind !== 'duck' && tries < 9)) continue; have[kind] = (have[kind] || 0) + some(s, kind, at, !hid); if (tries < 9) return; }
  }
  function init(s) {
    s.flocks = []; s.wild = { rare: 25, t: 0 }; s.ring = null; s.hunt = { n: 0, t: 0, best: 0, leap: 0, total: 0, miss: 0, up: 0 }; learn(); const w = geo.world, p = s.player; if (!w.trees.length && !roofs.length) return; people(s, 60);
    /* One lot of everything by the wood road, so that the wood is alive when you first look in. */
    const lot = (kind, x, y, r) => { for (let i = 0; i < 40; i++) { const a = R(s, 0, TAU), d = R(s, 0, r), q = spot(s, kind, x + cos(a) * d, y + sin(a) * d); if (q && hypot(q[0] - p.x, q[1] - p.y) > 500) { some(s, kind, q); return; } } }; if (w.spots.farm) { lot('cow', w.spots.farm.x - 430, w.spots.farm.y - 330, 260); lot('crow', w.spots.farm.x - 300, w.spots.farm.y - 200, 500); } for (const k of ['squirrel', 'squirrel', 'squirrel', 'hare', 'deer', 'bird', 'owl', 'boar', 'fox', 'mouse']) lot(k, 4300, 6300, 900); if (w.POND) lot('duck', w.POND.x, w.POND.y, w.POND.r * 0.6); if (WW.woodFolk) WW.woodFolk(s);
  }

  // ---- What it makes of you -------------------------------------------------------------
  /* Seeing needs a clear line and depends on how you move; a noise goes round corners. */
  function wary(s, o, K, dt, d) {
    const p = s.player, wolf = p.form === 'wolf', v = p.speed, range = K.see * (o.guard ? 1.35 : 1) * (s.mode === 'night' ? 0.92 : 1) * (p.hidden ? 0.15 : p.ground ? (WW.running(p) ? 1.5 : v < 15 ? 0.32 : p.crouch > 0.5 ? 0.42 : 0.8 * WW.knack(s, 'paws', C.instincts.paws.beast, 1)) : 1.25) * (wolf ? WW.shade(p) : 0.6); let up = 0;
    if (d < range) { if ((s.frame + o.id) % 8 === 0 || !o.los) o.los = geo.sees(o.x, o.y, o.z + o.tall * 0.8, p.x, p.y, p.z + (p.low > 0.5 ? 34 : 56)) ? 2 : 1; const behind = abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) > 2.2 && !FLYER[o.kind] ? 0.45 : 1; if (o.los === 2) up = 3.2 * (1 - d / range) * behind + 0.25; } else o.los = 0;
    for (const n of s.noises) { const q = hypot(n.x - o.x, n.y - o.y), r = n.kind === 'step' ? n.r * 1.1 : n.r * 0.8; if (q < r) up += 7 * (1 - q / r); }
    if (d < 34 + o.r && p.speed > 60) up += 5; o.alert = up > 0 ? min(1.2, o.alert + (up / o.nerve) * dt) : max(0, o.alert - 0.4 * dt); return o.alert >= 1;
  }
  const away = (s, o) => atan2(o.y - s.player.y, o.x - s.player.x);
  /* A heading that keeps off the edges of the map, the river and the town. */
  function keepIn(o, a) { const L = WW.LAND, w = geo.world, x = o.x + cos(a) * 420, y = o.y + sin(a) * 420, e = L && o.x < L.WEST ? L.WEST - 140 : w.W - 160, b = L ? L.QUAY - 120 : w.H - 160; if (x > 160 && y > 160 && x < e && y < b) return a; const c = atan2(clamp(y, 700, b - 600) - o.y, clamp(x, 700, e - 600) - o.x); return a + clamp(wrap(c - a), -1.5, 1.5); }
  const look = (s, o, dt) => { const a = wrap(atan2(s.player.y - o.y, s.player.x - o.x) - o.heading); o.heading = wrap(o.heading + clamp(a, -5 * dt, 5 * dt)); o.speed = 0; };
  /* A leap from here to there: tree to tree, roof to roof, or a fox on a mouse. */
  const spring = (o, x, y, z, v, up) => { const d = hypot(x - o.x, y - o.y); o.hop = { x0: o.x, y0: o.y, z0: o.z, x, y, z, t: 0, T: max(0.28, d / v), up: up || 26 }; o.heading = atan2(y - o.y, x - o.x); };
  function springing(o, dt) { const h = o.hop; h.t += dt; const k = min(1, h.t / h.T); o.x = lerp(h.x0, h.x, k); o.y = lerp(h.y0, h.y, k); o.z = lerp(h.z0, h.z, k) + 4 * h.up * k * (1 - k); o.speed = hypot(h.x - h.x0, h.y - h.y0) / h.T; o.vz = 0; if (k < 1) return true; o.hop = null; return false; }

  // ---- One step -------------------------------------------------------------------------
  function step(s, inp) {
    learn(); const p = s.player, H = s.hunt, night = s.mode === 'night'; s.wild.rare -= p.x < 5600 ? DT : 0; if (s.frame % (WW.running(p) ? 6 : 12) === 0 && (treeGrid.size || roofs.length)) people(s, 8); /* twice as often while you run, or you leave them all behind */ if (WW.woodFolkStep) WW.woodFolkStep(s); if (s.evening) s.said = s.said.filter((q) => !s.people.some((o) => o.wild && o.id === q.id)); /* nobody hears them out there on the last quiet evening */
    if (H.t > 0 && (H.t -= DT) <= 0) { H.n = 0; H.t = 0; } if (!p.ground) { if (s.ring && s.ring.air) H.up = 1; } else { if (H.up) { H.miss = H.leap ? 0 : min(4, (H.miss || 0) + 1); H.up = 0; } H.leap = 0; }
    for (const f of s.flocks) if ((s.frame + f.id) % 3 === 0) group(s, f, DT * 3); stable(s);
    for (const o of s.animals) { if (o.own || o.led) continue; // boss.js moves the hounds, and evening.js the goat
      const ad = max(abs(o.x - p.x), abs(o.y - p.y)), n = ad < 900 ? 1 : ad < 1700 ? 2 : 10; if ((s.frame + o.id) % n) continue; const dt = n * DT; o.t += dt; if (o.mode === 'gone') { if (o.hole > 0 && (o.hole -= dt) <= 0) come(s, o); else paid(s, o); continue; }
      if (o.mode === 'dead') { o.speed = 0; o.up = 0; if (o.fell && !p.ground && p.form === 'wolf' && o.t < 0.3) { snatch(s, o); continue; } const f = geo.floorAt(o.x, o.y, o.z); if (o.z > f) { o.vz -= 900 * dt; o.z = max(f, o.z + o.vz * dt); } if (o.eaten > 0) paid(s, o); if (o.t > 60 && !WW.fight.pulls(o)) { o.mode = 'gone'; o.t = 0; o.paid = true; } /* what he swallows whole is lost in the grass, the others lie where they fell, as people do */ continue; }
      const K = KIND[o.kind], d = hypot(p.x - o.x, p.y - o.y, (p.z - o.z) * 0.6); o.fell = o.mode === 'fly' || !!o.hop; if (o.stagger > 0) { o.stagger -= dt; o.speed = 0; if (o.stagger <= 0 && o.mode === 'down') o.mode = 'idle'; o.alert = 1; continue; } if (o.mode === 'down') o.mode = 'idle';
      const off = d < K.see * 2.2 || s.noises.length ? wary(s, o, K, dt, d) : ((o.alert = max(0, o.alert - 0.4 * dt)), false); if (o.hop) springing(o, dt); else WAYS[o.kind](s, o, K, dt, d, off, p, night); if (p.form === 'wolf' && !p.ground && p.state === 'free' && d < 90 && o.hp > 0 && SMALL(o)) bite(s, o, p);
    }
    if (!p.ground && p.form === 'wolf') leap(s, p, inp); const sure = s.ring && s.ring.sure; s.ring = aim(s, p, inp); if (sure && s.ring && s.ring.air) s.ring.sure = 1; teach(s);
  }

  // ---- Catching ---------------------------------------------------------------------------
  /* What the mark is for: birds in the air, and owls also where they sit. */
  const prize = (o) => o.hp > 0 && (o.mode === 'fly' || (o.kind === 'owl' && o.mode === 'idle'));
  /* Anything small that comes near your jaws or your claws while you are off the ground. */
  function bite(s, o, p) { const cx = cos(p.heading), cy = sin(p.heading), dx = o.x - p.x, dy = o.y - p.y, u = clamp(dx * cx + dy * cy, -8, 16), k = s.ring && s.ring.id === o.id ? AIR.sure + AIR.luck * (s.hunt.miss || 0) : 1; if (hypot(dx - cx * u, dy - cy * u) < AIR.reach * k + o.r * 0.5 && abs(o.z + o.tall * 0.4 - p.z - p.tall * 0.6) < AIR.high * k) snatch(s, o); }
  /* Caught in the jaws in mid-air and eaten at once. Out of the air catches that follow each other make a hunt. */
  function snatch(s, o) {
    const H = s.hunt, sat = !o.fell && prize(o) && o.z > geo.world.ground(o.x, o.y) + 120, air = o.fell || sat; o.hp = 0; o.mode = 'gone'; o.t = 0; o.paid = true; o.hop = null; WW.feed(s, o.kind);
    if (air) { H.leap++; H.n = H.t > 0 ? H.n + 1 : 1; H.t = AIR.streak; H.total++; H.best = max(H.best, H.n); emit(s, 'hunt', { n: H.n, best: H.best, leap: H.leap, x: o.x, y: o.y, z: o.z }); }
    if (o.rare) emit(s, 'rare', { name: o.rare, x: o.x, y: o.y, z: o.z }); emit(s, 'snatch', { x: o.x, y: o.y, z: o.z, kind: o.kind, air }); const f = s.flocks.find((q) => q.id === o.grp); if (f) startle(s, f);
  }
  /* A rare one eaten on the ground pays its extra here. */
  function paid(s, o) { if (!o.rare || o.paid) return; o.paid = true; if (o.hp <= 0) emit(s, 'rare', { name: o.rare, x: o.x, y: o.y, z: o.z }); }
  /* Where a flying thing will be in t seconds, if it goes on as it is. */
  const at = [0, 0, 0]; function ahead(o, t) { const w = o.turn || 0, h = o.heading, v = o.speed; if (abs(w) > 0.05) { at[0] = o.x + (v / w) * (sin(h + w * t) - sin(h)); at[1] = o.y - (v / w) * (cos(h + w * t) - cos(h)); } else { at[0] = o.x + cos(h) * v * t; at[1] = o.y + sin(h) * v * t; } const g = o.alt === undefined ? o.z : o.alt; at[2] = g + (o.z - g) * exp(-1.9 * t) + (o.tall || 10) * 0.4; return at; }
  /* If you jump after `wait` seconds with vz upward, can you be where the bird is? Gives the way (a), the speed over the ground (v) and when (t), or null. */
  function meet(o, p, wait, vz, k, far) {
    const g = C.jump.gravity, T = (2 * vz) / g, jz = p.z + p.tall * 0.6, most = swift(p, p.ground ? p.charge : clamp((vz - C.jump.hop) / (WW.strength(p).high - C.jump.hop), 0, 1)) * (far || 1); let best = null, bv = 9; for (let t = 0.1; t < T; t += 0.06) { const b = ahead(o, t + wait), dz = abs(b[2] - (jz + vz * t - 0.5 * g * t * t)) / (AIR.high * k); if (dz > 0.9) continue; const x = b[0] - p.x - (p.vx || 0) * wait, y = b[1] - p.y - (p.vy || 0) * wait, d = hypot(x, y), v = max(0, d - 12) / t, a = atan2(y, x); if (v > most || (d > 30 && abs(wrap(a - p.heading)) > AIR.turn)) continue; const m = dz + t * 0.3 + (v / most) * 0.3; if (m < bv) { bv = m; best = { a, v, t }; } } return best;
  }
  /* s.ring is the mark on a bird: the one nearest to where you look, and it sits on the bird itself. White, and gold while a leap now would catch it (let go now, if you are holding).
   * The bird keeps its line while it is gold, so that the mark keeps its word. why = 'high': no leap can reach it from here, climb something first. hold: only a held leap gets that high, need says how far. */
  const swift = (p, k) => max(p.speed + AIR.push, k < 0.02 ? AIR.least : lerp(C.jump.ahead, WW.strength(p).far, k) + AIR.push); // the fastest your legs can throw you at it
  /* How far from the middle of your look a bird is, in radians. inp.look: yaw, pitch (up is positive), and the eye it looks from. Without it the wolf's nose counts. */
  function aside(p, o, l) { const e = l && l.x !== undefined, dx = o.x - (e ? l.x : p.x), dy = o.y - (e ? l.y : p.y), a = abs(wrap(atan2(dy, dx) - (l ? l.yaw : p.heading))); return hypot(a, l ? abs(atan2(o.z + (o.tall || 10) * 0.4 - (e ? l.z : p.z + p.tall * 0.8), hypot(dx, dy)) - l.pitch) * 0.5 : 0); }
  function aim(s, p, inp) {
    if (p.form !== 'wolf' || p.eat || s.over || p.hold || p.stun > 0 || !(p.state === 'free' || p.state === 'dodge')) return null; const old = s.ring, H = C.jump, most = WW.strength(p).high, reach = (most * most) / (2 * H.gravity) + 23 /* how much higher than his jaws are now a leap brings them */, look = inp && inp.look, held = p.charge >= 0.02, mark = (o, more) => { const c = ahead(o, 0); return Object.assign({ x: c[0], y: c[1], z: c[2], r: AIR.reach, ready: false, id: o.id, kind: o.kind, hold: false, need: 0, t: 0, soon: 0 }, more); };
    const had = old && s.animals.find((q) => q.id === old.id && prize(q)); if (!p.ground) { if (!had || old.why) return null; had.steady = 0.2; return mark(had, { hold: old.hold, need: old.need, t: old.t, air: true, sure: old.sure }); } // off the ground there is nothing more to press
    let o = null, bv = 9; for (const q of s.animals) { if (!prize(q) || abs(q.x - p.x) > 640 || abs(q.y - p.y) > 640 || q.z < p.z - 60 || q.z > p.z + 620) continue; const e = hypot(q.x - p.x, q.y - p.y); if (e > 70 && abs(wrap(atan2(q.y - p.y, q.x - p.x) - (look ? look.yaw : p.heading))) > AIR.wide) continue; const up = q.z - p.z - p.tall * 0.6, v = aside(p, q, look) + e * 0.0003 + (up > reach ? 0.4 : 0) - (q === had ? AIR.keep : 0); if (v < bv && (q === had && s.frame % 15 || geo.sees(p.x, p.y, p.z + p.tall, q.x, q.y, q.z + 6))) { bv = v; o = q; } }
    if (!o) { const l = old ? (old.lost || 0) + DT : 9; return had && l < AIR.lost && !old.why ? mark(had, { hold: old.hold, need: old.need, t: old.t, lost: l }) : null; }
    const c = ahead(o, 0.45), up = c[2] - p.z - p.tall * 0.6; if (up > reach + (o.mode === 'fly' ? 23 : 0)) return dim(s, mark(o, { need: 1, why: 'high' }));
    const need = up < 92 ? 0 : clamp((sqrt(2 * H.gravity * max(0, up - 30)) - H.hop) / (most - H.hop), 0.05, 1), vz = held ? lerp(H.hop, most, p.charge) : H.hop, same = old && old.id === o.id && !old.why, gold = same && old.ready, can = (l) => meet(o, p, l, vz, gold ? 1.3 : 1, gold ? 1.3 : 1), ok = gold ? AIR.lead.some(can) : AIR.lead.every(can); // it turns gold when a leap now and one a quarter of a second later would both do, and stays gold as long as any would
    const m = mark(o, { hold: ok ? held : need > 0, need, t: same ? old.t + DT : 0, soon: ok ? 0 : AIR.see }); if (ok && m.t >= AIR.see) { m.ready = true; o.steady = 0.35; } return m;
  }
  /* You leapt while the mark was gold: the leap goes for that bird, as fast as it needs, but only if you were looking at it. In the air it still bends a little. */
  function leap(s, p, inp) {
    const m = s.ring, o = m && s.animals.find((q) => q.id === m.id && prize(q)); if (!o) return; if (m.air) { if (!m.sure) return; const x = o.x + cos(o.heading) * o.speed * 0.08 - p.x, y = o.y + sin(o.heading) * o.speed * 0.08 - p.y, d = hypot(x, y); if (d > 6 && d < 170) { const k = min(AIR.bend * DT, d * 4) / d; p.vx += x * k; p.vy += y * k; p.speed = hypot(p.vx, p.vy); p.launch = max(p.launch || 0, p.speed); p.heading = wrap(p.heading + clamp(wrap(atan2(y, x) - p.heading), -5 * DT, 5 * DT)); } return; }
    if (!m.ready || !s.fx.some((f) => f.k === 'jump') || aside(p, o, inp && inp.look) > (p.leap && p.leap.kind === 'edge' ? 0.2 : AIR.sight)) return; const q = meet(o, p, 0, p.vz, 1.4, 1.35); if (!q) return; p.vx = cos(q.a) * q.v; p.vy = sin(q.a) * q.v; p.speed = q.v; p.launch = max(p.launch || 0, q.v); p.heading = q.a; p.leap = null; o.steady = q.t + 0.1; m.sure = 1;
  }
  /* The ring of an owl that is too high: five seconds, then it leaves you alone for twenty, unless you hold for a leap all the same. */
  function dim(s, h) { const w = s.wild; if (!h) return null; if (w.dim === undefined || s.time > w.dim + 25) w.dim = s.time; return s.time < w.dim + 5 || s.player.charge > 0.1 ? h : null; }
  /* Until you have caught a few, the card says what the mark is for. */
  function teach(s) { const m = s.ring, q = s.player, busy = q.drag || q.hold || q.attack || q.eat, on = s.tip && s.tip.hunt; if (m && !busy && !m.air && !m.why && s.hunt.total < AIR.learn && !(m.lost > 0)) { if (!s.tip || on) s.tip = { key: 'Space', text: m.hold ? 'hold, let go when the mark turns gold' : 'when the mark turns gold', act: 'jump', hunt: 1 }; } else if (on) s.tip = null; }

  // ---- Groups ------------------------------------------------------------------------------
  const mates = []; const of = (s, f) => { mates.length = 0; for (const o of s.animals) if (o.grp === f.id && o.hp > 0 && o.mode !== 'gone') mates.push(o); return mates; };
  function group(s, f, dt) {
    f.t += dt; const l = of(s, f); if (!l.length) { f.gone = true; if (s.frame % 60 < 3) s.flocks = s.flocks.filter((q) => !q.gone); return; }
    if (!FLYER[f.kind]) { // a herd: one stands guard, and when it goes they all go
      if (f.kind !== 'deer') return; if (f.t > 9 || !l.some((o) => o.guard)) { f.t = 0; f.guard++; l.forEach((o, i) => { o.guard = i === f.guard % l.length; }); } const off = l.find((o) => o.alert >= 1 && o.mode === 'run'); if (off) for (const o of l) if (o.mode !== 'run' && !(o.fright > 0)) { o.alert = 1; o.fright = R(s, 0.05, 0.35); } let x = 0, y = 0; for (const o of l) { x += o.x; y += o.y; } f.x = x / l.length; f.y = y / l.length; return; }
    if (f.kind === 'owl') return; const p = s.player;
    if (f.mode === 'down') { if (l.some((o) => o.alert >= 1) || (f.yard && rushed(s, f, l))) startle(s, f); else if (f.t > 34 && f.kind !== 'duck' && WW.rnd(s) < 0.004) startle(s, f, true); }
    else if (f.mode === 'up') { const d = hypot(p.x - f.x, p.y - f.y); f.x += (f.x - p.x) / (d || 1) * 16 * dt; f.y += (f.y - p.y) / (d || 1) * 16 * dt; if (f.t > f.stay) { let to = f.yard ? field(s, f) : null; for (let i = 0; i < 9 && !to; i++) { const a = R(s, 0, TAU), r = R(s, 260, 760), q = spot(s, f.kind, inMap(f.x + cos(a) * r, geo.world.W), inMap(f.y + sin(a) * r, geo.world.H)); if (q && hypot(q[0] - p.x, q[1] - p.y) > (i < 6 ? 380 : 200)) to = q; } if (!to && f.kind === 'duck' && geo.world.POND) to = spot(s, 'duck', geo.world.POND.x + R(s, -160, 160), geo.world.POND.y + R(s, -160, 160)); if (to) { f.x = to[0]; f.y = to[1]; f.z = to[2]; f.mode = 'land'; f.t = 0; f.to = to.length > 3 ? to : null; l.forEach((o, i) => { o.way = 'land'; const q = seat(s, f.kind, to, i, l.length); o.home = [q[0], q[1], q[2]]; }); } else f.t = f.stay - 2; } }
    else if (f.mode === 'land') { if (l.every((o) => o.mode !== 'fly')) { f.mode = 'down'; f.t = 0; } else if (hypot(p.x - f.x, p.y - f.y) < 190 && f.t > 1) { f.mode = 'up'; f.t = f.stay - 4; for (const o of l) if (o.mode === 'fly') o.way = 'round'; } else if (f.t > 16) startle(s, f); }
  }
  /* Somebody runs through the flock, or a cart comes: up they go. Whoever only walks makes them step aside. */
  function rushed(s, f, l) {
    f.mind = null; const near = (o, r) => abs(o.x - f.x) < r && abs(o.y - f.y) < r; for (const c of s.carts) if (abs(c.v || 0) > 40 && near(c, 120)) return true; for (const b of s.bosses) if ((b.speed || 0) > 120 && near(b, 130)) return true;
    for (const L of [s.people, s.guards]) for (const q of L) if (q.speed > 20 && q.hp > 0 && near(q, 120)) for (const o of l) { const d = hypot(q.x - o.x, q.y - o.y); if (q.speed > 125 && d < 60) return true; if (d < 26 && !o.hop && o.mode === 'idle') { const a = atan2(o.y - q.y, o.x - q.x) + ((o.id % 3) - 1) * 0.7, x = o.x + cos(a) * 34, y = o.y + sin(a) * 34; f.mind = [q.x, q.y]; if (geo.free(x, y)) { spring(o, x, y, geo.world.ground(x, y), 95, 9); o.goal = null; o.home = [x, y, o.hop.z]; } } } return false;
  }
  /* Where a flock comes down again on its own square: open, and not at your feet. */
  function field(s, f) { const p = s.player, q = yards[f.yard - 1]; if (!q) return null; let b = null, bv = -1; for (let i = 0; i < 6; i++) { const c = pick(s, q.at), v = min(420, hypot(c[0] - p.x, c[1] - p.y)) + WW.rnd(s) * 120; if (v > bv) { bv = v; b = c; } } if (hypot(b[0] - p.x, b[1] - p.y) < 210) return null; const at = [b[0], b[1], geo.world.ground(b[0], b[1])]; at.yard = 1; return at; }
  /* Up they go, all at once and every which way, then round and round over the place. */
  function startle(s, f, calm) { const p = s.player, l = of(s, f); if (f.mode !== 'up') { f.stay = f.yard ? R(s, 6, 10) : R(s, 9, 14); f.t = 0; } f.mode = 'up'; let n = 0; for (const o of l) { if (o.mode === 'fly') { o.way = 'round'; continue; } n++; o.fright = calm ? R(s, 0, 0.8) : R(s, 0, 0.32); o.mode = 'off'; } if (n && !calm) { const a = atan2(f.y - p.y, f.x - p.x); f.x += cos(a) * 60; f.y += sin(a) * 60; emit(s, 'flap', { x: l[0].x, y: l[0].y, z: l[0].z, n }); noise(s, l[0].x, l[0].y, 260, 'flap', l[0].id); } }

  // ---- Flying --------------------------------------------------------------------------------
  function wing(s, o, dt, want, alt, v, sharp) {
    if (o.steady > 0 && !o.dodge) { o.steady -= dt; want = o.heading + (o.turn || 0) / 2.6; alt = o.alt === undefined ? alt : o.alt; sharp = 5; } const T = o.turn || 0; let w = clamp(wrap(want - o.heading) * 2.6, -(sharp || 2.3), sharp || 2.3); if ((s.frame + o.id) % 5 === 0 && o.z < 420) { o.dodge = 0; const cx = cos(o.heading), cy = sin(o.heading); trees(o.x + cx * 60, o.y + cy * 60, 85, (t) => { const dx = t.x - o.x, dy = t.y - o.y, u = dx * cx + dy * cy, q = dy * cx - dx * cy; if (u > 0 && abs(q) < t.r + 16 && o.z < t.z + t.h) o.dodge = q > 0 ? -2.6 : 2.6; }); } if (o.dodge) w = o.dodge;
    o.turn = T + (w - T) * min(1, dt * 7); o.heading = wrap(o.heading + o.turn * dt); o.alt = alt; o.vz += (clamp((alt - o.z) * 1.9, -170, 210) - o.vz) * min(1, dt * 7); const g = geo.world.ground(o.x, o.y); o.z = max(g + 14, o.z + o.vz * dt); o.speed = v; o.x = clamp(o.x + cos(o.heading) * v * dt, 90, geo.world.W - 90); o.y = clamp(o.y + sin(o.heading) * v * dt, 90, geo.world.H - 90);
  }
  function take(s, o, K) { const p = s.player; o.mode = 'fly'; o.way = 'burst'; o.t = 0; o.heading = away(s, o) + R(s, -0.9, 0.9); o.vz = 185; o.turn = 0; o.speed = K.fly; o.up = 0; void p; }
  function flockBird(s, o, K, dt, d, off, p) {
    const f = s.flocks.find((q) => q.id === o.grp);
    if (o.mode === 'off') { o.speed = 0; if ((o.fright -= dt) <= 0) take(s, o, K); return; }
    if (o.mode === 'fly') {
      o.glide = o.kind !== 'bird' && (o.glide ? o.vz < 12 : o.vz < -25); const v = K.fly * o.fast, base = f ? f.z : o.home[2]; if (o.yard && f && o.way !== 'land' && (s.frame + o.id) % 6 === 0) o.wall = geo.floorAt(o.x + cos(o.heading) * 95, o.y + sin(o.heading) * 95, 900) > o.z - 6; if (!f || (f.mode === 'down' && o.way !== 'land')) { o.way = 'land'; } if (o.way === 'burst') { wing(s, o, dt, o.wall && f ? atan2(f.y - o.y, f.x - o.x) : o.heading, base + 95 + (o.id % 5) * 16, v, o.wall ? 4 : 1); if (o.t > 0.75) o.way = 'round'; return; }
      if (o.way === 'land') { const h = o.home, dx = h[0] - o.x, dy = h[1] - o.y, dh = hypot(dx, dy), slow = clamp(dh / 130, 0.35, 1); wing(s, o, dt, atan2(dy, dx), h[2] + min(150, dh * 0.42), v * slow, dh < 130 ? 5 : 2.6); if (dh < 16 || (dh < 40 && o.z < h[2] + 16)) { o.x = h[0]; o.y = h[1]; o.z = h[2]; o.mode = 'idle'; o.t = 0; o.speed = 0; o.vz = 0; o.turn = 0; o.alert = min(o.alert, 0.3); } return; }
      /* Round the place on a ring, rising and dipping: the dips are your chance. */
      if (o.yard && o.wall) { wing(s, o, dt, atan2(f.y - o.y, f.x - o.x), base + 120, v, 4.5); return; } const dx = o.x - f.x, dy = o.y - f.y, q = hypot(dx, dy), ring = f.ring * (0.8 + (o.id % 4) * 0.13), a = atan2(dy, dx) + f.dir * (PI / 2 + clamp((q - ring) / ring, -1, 1) * 1.2); const easy = s.hunt.total < 2; wing(s, o, dt, a, easy ? base + 56 + (o.id % 4) * 14 + 22 * sin(f.t * 0.9 + o.id * 1.3) : base + 66 + (o.id % 4) * 26 + 46 * sin(f.t * 0.9 + o.id * 1.3), easy ? v * 0.88 : v); return; // the first ones anybody hunts fly lower and slower
    }
    if (off && f && f.mode === 'down') { startle(s, f); return; } if (o.kind === 'duck') { swim(s, o, K, dt, d); return; } if (o.alert > 0.35) { look(s, o, dt); o.goal = null; return; } if (o.goal) { const dx = o.goal[0] - o.x, dy = o.goal[1] - o.y, q = hypot(dx, dy), v = o.kind === 'crow' ? 26 : 20; o.heading = wrap(o.heading + clamp(wrap(atan2(dy, dx) - o.heading), -7 * dt, 7 * dt)); if (q < 2.5 || o.t > 3) { o.goal = null; o.speed = 0; o.t = R(s, 0, 1); } else { const m = min(q, v * dt); o.x += (dx / q) * m; o.y += (dy / q) * m; o.z = geo.world.ground(o.x, o.y); o.speed = v; } return; }
    o.speed = 0; if (o.t > 1.3) { o.t = R(s, 0, 0.9); if (WW.rnd(s) < 0.5) o.heading += R(s, -1.4, 1.4); else if (o.z < geo.world.ground(o.x, o.y) + 12) { const walks = o.kind !== 'bird', a = hypot(o.x - o.home[0], o.y - o.home[1]) > 60 ? atan2(o.home[1] - o.y, o.home[0] - o.x) : o.heading + R(s, -0.8, 0.8), r = walks ? R(s, 10, 38) : 15, x = o.x + cos(a) * r, y = o.y + sin(a) * r; if (geo.free(x, y)) { if (walks) { o.goal = [x, y]; o.t = 0; } else spring(o, x, y, geo.world.ground(x, y), 70, 5); } else o.heading += 2.4; } }
  }
  function swim(s, o, K, dt, d) { const w = geo.world, P = w.POND; if (o.t > 3.5 || o.goal === undefined) { o.t = R(s, 0, 2); const a = R(s, 0, TAU), r = P.r * 0.62 * sqrt(WW.rnd(s)); o.goal = [P.x + cos(a) * r, P.y + sin(a) * r]; } let a = atan2(o.goal[1] - o.y, o.goal[0] - o.x), v = K.walk; if (o.alert > 0.35) { a = away(s, o); v = K.walk * 2.4; if (hypot(o.x + cos(a) * 60 - P.x, o.y + sin(a) * 60 - P.y) > P.r * 0.72) a = atan2(P.y - o.y, P.x - o.x); } o.heading = wrap(o.heading + clamp(wrap(a - o.heading), -2 * dt, 2 * dt)); const x = o.x + cos(o.heading) * v * dt, y = o.y + sin(o.heading) * v * dt; if (w.ground(x, y) < -28) { o.x = x; o.y = y; } o.speed = v; o.z = w.water(o.x, o.y) - 2; void d; }
  /* Owls watch you with their whole face. When one leaves its branch it often drops and glides low between the trunks (o.deep), then up to the next: that is your chance. By night they come down without a sound for mice. */
  function owl(s, o, K, dt, d, off, p, night) {
    if (o.mode === 'fly') {
      const h = o.to || o.home, prey = o.prey ? s.animals.find((q) => q.id === o.prey && q.mode !== 'gone' && q.hp > 0) : null; o.glide = !(o.t < 0.8); if (prey) { const dh = hypot(prey.x - o.x, prey.y - o.y); wing(s, o, dt, atan2(prey.y - o.y, prey.x - o.x), prey.z + 8 + min(330, max(0, dh - 60) * 0.8), K.fly * 1.15, 3); if (dh < 26 && o.z < prey.z + 40) { prey.hp = 0; prey.mode = 'gone'; prey.t = 0; prey.paid = true; o.prey = 0; o.t = 0; } if (o.t > 14 || d < 260) o.prey = 0; return; } o.prey = 0;
      const dx = h[0] - o.x, dy = h[1] - o.y, dh = hypot(dx, dy), g = geo.world.ground(o.x, o.y); wing(s, o, dt, atan2(dy, dx), dh < (o.deep ? 330 : 220) ? h[2] + dh * 0.16 : o.deep ? g + 150 + (o.id % 4) * 14 : max(g + 372, h[2] - 26), K.fly * o.fast * clamp(dh / 110, 0.4, 1), dh < 150 ? 5 : 1.5); if (dh < 18 || (dh < 44 && abs(o.z - h[2]) < 26)) { o.x = h[0]; o.y = h[1]; o.z = h[2]; o.home = h; o.to = null; o.mode = 'idle'; o.speed = 0; o.vz = 0; o.turn = 0; o.t = 0; o.alert = 0; o.wait = R(s, 9, 22); } return;
    }
    const go = (near) => { let b = null; for (let i = 0; i < 8 && !b; i++) { const a = near ? away(s, o) + R(s, -1.1, 1.1) : R(s, 0, TAU), r = R(s, 420, 950), q = spot(s, 'owl', inMap(o.x + cos(a) * r, 5400), inMap(o.y + sin(a) * r, 10700)); if (q && hypot(q[0] - o.x, q[1] - o.y) > 240) b = q; } if (!b) return false; o.to = b; o.mode = 'fly'; o.t = 0; o.deep = WW.rnd(s) < 0.65; o.vz = o.deep ? -20 : 40; o.turn = 0; o.heading = atan2(b[1] - o.y, b[0] - o.x); return true; };
    o.speed = 0; if (o.steady > 0) { o.steady -= dt; return; } if (off) { if (!go(true)) o.alert = 0.8; return; } if (d < 620 && s.time % 7 < 5) look(s, o, dt * 0.4); if (o.t > (o.wait || 12)) { o.t = 0; o.wait = R(s, 9, 22); if (night && d > 420 && WW.rnd(s) < 0.75) { let b = null, bd = 760; for (const q of s.animals) if (q.kind === 'mouse' && q.hp > 0 && q.mode !== 'gone') { const e = hypot(q.x - o.x, q.y - o.y); if (e < bd && hypot(q.x - p.x, q.y - p.y) > 380) { bd = e; b = q; } } if (b && go(false)) { o.prey = b.id; return; } } if (WW.rnd(s) < 0.6) go(false); else emit(s, 'hoot', { x: o.x, y: o.y, z: o.z }); }
  }

  // ---- On four feet ----------------------------------------------------------------------------
  /* Deer and boars do not stay among houses. */
  const shy = (o, x, y) => (o.kind === 'deer' || o.kind === 'boar') && land(x, y) === 'village';
  function forage(s, o, K, dt, wide, rest) { if (o.t > (o.rest || 2)) { o.t = 0; o.rest = R(s, 0.6, rest); if (WW.rnd(s) < 0.62) { const a = R(s, 0, TAU), r = R(s, 20, wide), x = o.home[0] + cos(a) * r, y = o.home[1] + sin(a) * r; o.goal = geo.free(x, y) && !shy(o, x, y) ? [x, y] : null; } else o.goal = null; } if (o.goal && walk(s, o, o.goal[0], o.goal[1], K.walk * o.fast, dt, 6) > 10) return; o.goal = null; o.speed = 0; }
  const nerves = (s, o, dt) => { if (o.fright > 0 && (o.fright -= dt) > 0) { look(s, o, dt); return true; } o.fright = 0; return false; };
  function flee(s, o, K, dt, d, twist, calm) { if (o.mode !== 'run') { o.mode = 'run'; o.t = 0; o.bend = 0; } if (d > calm && o.alert < 0.9 && !(o.t < 12 && shy(o, o.x, o.y))) { if (o.t > 1.6) { o.mode = 'idle'; o.t = 0; o.home = [o.x, o.y, o.z]; o.goal = null; return; } } else if (d < calm) o.t = min(o.t, 1); const a = keepIn(o, away(s, o) + twist); walk(s, o, o.x + cos(a) * 200, o.y + sin(a) * 200, K.run * o.fast, dt, 10); if (geo.world.water(o.x, o.y) !== null && geo.world.ground(o.x, o.y) < -34) o.speed *= 0.6; }

  const bark = (T, z) => T.r * lerp(0.93, 0.45, clamp((z - T.z) / T.h - 0.12, 0, 0.88) / 0.88) + 3; // as thick as the trunk is drawn up there

  const WAYS = {
    bird: flockBird, crow: flockBird, pigeon: flockBird, duck: flockBird, owl,
    /* It feeds near its tree, sits up when it hears you, and is round the back of the trunk before you are there. */
    squirrel(s, o, K, dt, d, off, p) {
      const T = o.tree; if (!T) { o.speed = 0; return; } const top = T.z + T.h, side = atan2(p.y - T.y, p.x - T.x);
      if (o.mode === 'up') {
        o.up = 1; const goal = min(top - 14, T.z + 120 + (o.id % 5) * 26 + (p.z > T.z + 60 && d < 260 ? 120 : 0)), climbing = o.z < goal - 2, a = wrap(side + PI - o.ang); o.ang = wrap(o.ang + (climbing && o.t < 0.9 ? 5.5 * (o.id % 2 ? 1 : -1) : clamp(a * 3, -3.4, 3.4)) * dt); if (climbing) o.z = min(goal, o.z + 170 * o.fast * dt); o.speed = climbing ? 150 : 0; o.x = T.x + cos(o.ang) * bark(T, o.z); o.y = T.y + sin(o.ang) * bark(T, o.z); o.heading = o.ang + PI;
        const near = d < 135 && (p.z > T.z + 40 || !p.ground), play = d > 260 && o.alert < 0.3 && o.t > 3 && WW.rnd(s) < dt * 0.25; if ((near || play) && o.z > T.z + 70) { let b = null, bv = 1e9; trees(T.x, T.y, 300, (t, q) => { if (q < 30) return; const v = q + (near ? max(0, 260 - hypot(t.x - p.x, t.y - p.y)) : WW.rnd(s) * 160); if (v < bv) { bv = v; b = t; } }); if (b) { const e = atan2(T.y - b.y, T.x - b.x), z = clamp(o.z + R(s, -30, 14), b.z + 60, b.z + b.h - 14); o.tree = copy(b); o.ang = e; spring(o, b.x + cos(e) * bark(o.tree, z), b.y + sin(e) * bark(o.tree, z), z, 260, 30); o.t = 1; emit(s, 'scurry', { x: o.x, y: o.y, z: o.z }); return; } }
        if (o.alert > 0.2) o.t = min(o.t, 1.5); if (o.t > 6) { o.mode = 'come'; o.t = 0; } return;
      }
      if (o.mode === 'come') { o.up = -1; if (o.alert > 0.5) { o.mode = 'up'; o.t = 1; return; } const g = geo.world.ground(o.x, o.y); o.z = max(g, o.z - 95 * dt); o.x = T.x + cos(o.ang) * bark(T, o.z); o.y = T.y + sin(o.ang) * bark(T, o.z); o.speed = 90; if (o.z <= g + 1) { o.mode = 'idle'; o.up = 0; o.home = [o.x, o.y, g]; o.t = 0; } return; }
      o.up = 0; if (off || o.mode === 'run') {
        if (o.mode !== 'run') { o.mode = 'run'; let b = null, bv = 1e9; trees(o.x, o.y, 420, (t, q) => { const v = q + max(0, 190 - hypot(t.x - p.x, t.y - p.y)) * 1.6 + (cos(atan2(t.y - o.y, t.x - o.x) - away(s, o)) < -0.3 ? 220 : 0); if (v < bv) { bv = v; b = t; } }); if (b) o.tree = copy(b); emit(s, 'scurry', { x: o.x, y: o.y, z: o.z }); return; }
        const q = hypot(T.x - o.x, T.y - o.y); if (q < T.r + 14) { o.mode = 'up'; o.t = 0; o.ang = atan2(o.y - T.y, o.x - T.x); return; } const a = atan2(T.y - o.y, T.x - o.x), v = K.run * o.fast; o.heading = a + sin(o.t * 14) * 0.25; o.x += cos(a) * v * dt; o.y += sin(a) * v * dt; o.z = geo.world.ground(o.x, o.y); o.speed = v; return;
      }
      if (o.alert > 0.35) { look(s, o, dt); return; } if (o.t > (o.rest || 1)) { o.t = 0; o.rest = R(s, 0.5, 2.2); const a = R(s, 0, TAU), r = T.r + R(s, 24, 130); o.goal = WW.rnd(s) < 0.06 ? null : [T.x + cos(a) * r, T.y + sin(a) * r]; if (!o.goal && d > 300) { o.mode = 'run'; return; } } if (o.goal && walk(s, o, o.goal[0], o.goal[1], K.walk * o.fast * (o.t % 0.5 < 0.32 ? 1.3 : 0), dt, 12) < 10) o.goal = null;
    },
    /* It lies flat until its nerve goes, then runs in sharp corners, and if there is a burrow it is gone. */
    hare(s, o, K, dt, d, off, p) {
      if (off || o.mode === 'run') {
        if (o.mode !== 'run') { o.jink = 0; o.bend = WW.rnd(s) < 0.5 ? 1 : -1; o.hole0 = null; let bd = 1000; for (const b of wells) { const q = hypot(b[0] - o.x, b[1] - o.y); if (q < bd && q > 60 && abs(wrap(atan2(b[1] - o.y, b[0] - o.x) - away(s, o))) < 1.7) { bd = q; o.hole0 = b; } } emit(s, 'scurry', { x: o.x, y: o.y, z: o.z }); }
        const b = o.hole0, q = b ? hypot(b[0] - o.x, b[1] - o.y) : 1e9; if (q < 18) { o.mode = 'gone'; o.t = 0; o.hole = R(s, 9, 20); o.x = b[0]; o.y = b[1]; return; } if ((o.jink -= dt) <= 0) { o.jink = R(s, 0.26, 0.58); o.bend = (o.bend > 0 ? -1 : 1) * R(s, 0.45, 1.15); }
        if (b) { const a = atan2(b[1] - o.y, b[0] - o.x) + (q > 130 ? o.bend * 0.75 : 0); o.mode = 'run'; walk(s, o, o.x + cos(a) * 150, o.y + sin(a) * 150, K.run * o.fast, dt, 13); if (d > 900) { o.mode = 'idle'; o.home = [o.x, o.y, o.z]; } } else flee(s, o, K, dt, d, o.bend, 560); return;
      } if (o.alert > 0.3) { look(s, o, dt); return; } forage(s, o, K, dt, 120, 4); void p;
    },
    /* The one with its head up sees you first. Then they go together. */
    deer(s, o, K, dt, d, off) { if (off || o.mode === 'run') { if (o.mode !== 'run' && nerves(s, o, dt)) return; const f = s.flocks.find((q) => q.id === o.grp), side = f ? clamp(wrap(atan2(f.y - o.y, f.x - o.x) - o.heading), -1, 1) * min(0.5, hypot(f.x - o.x, f.y - o.y) / 700) : 0; if (o.mode !== 'run' && o.guard) emit(s, 'snort', { x: o.x, y: o.y, z: o.z + 50 }); flee(s, o, K, dt, d, side + sin(o.t * 2 + o.id) * 0.16, 820); return; } if (o.alert > 0.3) { look(s, o, dt); return; } if (o.guard) { o.speed = 0; if (o.t > 2.5) { o.t = 0; o.turnTo = o.heading + R(s, -1.6, 1.6); } if (o.turnTo !== undefined) o.heading = wrap(o.heading + clamp(wrap(o.turnTo - o.heading), -1.6 * dt, 1.6 * dt)); return; } forage(s, o, K, dt, 170, 6); },
    /* It scrapes the ground, then comes straight at you. It cannot turn: let it run into a tree. */
    boar(s, o, K, dt, d, off, p) {
      o.rest = max(0, (o.rest || 0) - dt); if (o.mode === 'paw') { look(s, o, dt * 0.8); if ((o.wind -= dt) <= 0) { o.mode = 'charge'; o.t = 0; o.hitYou = false; } return; }
      if (o.mode === 'charge') {
        const v = K.run * o.fast * min(1, 0.45 + o.t * 1.6), x = o.x, y = o.y; if (o.t < 0.45) o.heading = wrap(o.heading + clamp(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading), -0.8 * dt, 0.8 * dt)); o.x += cos(o.heading) * v * dt; o.y += sin(o.heading) * v * dt; const q = geo.push(o.x, o.y, o.r, o.z, o.tall), hit = q.hit && cos(o.heading) * q.nx + sin(o.heading) * q.ny < -0.42 && !q.hit.low; o.x = q.x; o.y = q.y; o.z = geo.floorAt(o.x, o.y, o.z); o.speed = v;
        if (hit) { o.stagger = 2.6; o.mode = 'down'; o.rest = 1.2; o.dazed = true; o.speed = 0; emit(s, 'crash', { x: o.x, y: o.y, z: o.z + 20, who: 'boar' }); noise(s, o.x, o.y, 300, 'crash', o.id); return; } if (!o.hitYou && d < p.r + o.r + 14 && abs(p.z - o.z) < 42) { o.hitYou = true; WW.hurtPlayer(s, 13, { x: o.x, y: o.y, name: 'a boar' }, { push: 380 }); } if (o.t > 1.5 || hypot(o.x - x, o.y - y) < v * dt * 0.3) { o.mode = 'idle'; o.rest = R(s, 0.7, 1.3); o.speed = 0; } return;
      }
      if ((s.frame + o.id) % 8 === 0) o.sees = d < 300 && (o.alert > 0.35 || d < 120) && !p.hidden && geo.sees(o.x, o.y, o.z + 30, p.x, p.y, p.z + 40); const cross = (p.form === 'wolf' && o.sees && d < 300 && abs(p.z - o.z) < 60) || o.hp < K.hp * o.k * 0.98; if (cross && d < 700 && o.rest <= 0 && !p.hidden) { o.mode = 'paw'; o.wind = 0.75; o.goal = null; emit(s, 'snort', { x: o.x, y: o.y, z: o.z + 30 }); return; } if (cross && d < 700) { look(s, o, dt); return; } if (o.hp < K.hp * 0.95 && d > 900) o.hp = Math.ceil(K.hp * o.k); forage(s, o, K, dt, 190, 5); void off;
    },
    /* Always on its way somewhere. It stops to look at you, and it pounces on mice. */
    fox(s, o, K, dt, d, off) { if (off || o.mode === 'run') { if (o.mode !== 'run') emit(s, 'scurry', { x: o.x, y: o.y, z: o.z }); flee(s, o, K, dt, d, sin(o.t * 3 + o.id) * 0.4, 760); return; } if (o.alert > 0.35) { look(s, o, dt); return; } if ((s.frame + o.id) % 20 === 0) for (const q of s.animals) if (q.kind === 'mouse' && q.hp > 0 && q.mode !== 'gone' && hypot(q.x - o.x, q.y - o.y) < 120) { q.hp = 0; q.mode = 'gone'; q.t = 0; q.paid = true; spring(o, q.x, q.y, q.z, 210, 34); return; } forage(s, o, K, dt, 460, 1.6); if (o.goal && hypot(o.goal[0] - o.x, o.goal[1] - o.y) < 40) o.home = [o.x, o.y, o.z]; },
    mouse(s, o, K, dt, d, off) { if (off || o.mode === 'run') { flee(s, o, K, dt, d, sin(o.t * 9 + o.id) * 0.8, 190); return; } forage(s, o, K, dt, 60, 2.4); },
    cow(s, o, K, dt, d, off) { if (off || o.mode === 'run') { flee(s, o, K, dt, d, sin(o.id) * 0.4, 330); return; } if (o.alert > 0.4) { look(s, o, dt * 0.4); return; } forage(s, o, K, dt, o.pen ? 30 : 150, 9); },
    /* Along the walls, and into a hole. */
    rat(s, o, K, dt, d, off) { if (off || o.mode === 'run') { if (o.mode !== 'run') { let b = null, bd = 420; for (const h of geo.near(o.x, o.y, 160)) if (!h.low && h.base < 5 && h.kind !== 'tree') { const f = geo.face(h, o.x, o.y); if (f.d < bd) { bd = f.d; b = [o.x - f.nx * f.d, o.y - f.ny * f.d]; } } o.mode = 'run'; o.t = 0; o.goal = b; } if (!o.goal || o.t > 3) { if (o.t > 3) { o.mode = 'idle'; o.alert = 0.5; } else flee(s, o, K, dt, d, sin(o.t * 8) * 0.6, 260); return; } if (walk(s, o, o.goal[0], o.goal[1], K.run * o.fast, dt, 12) < 14) { o.mode = 'gone'; o.t = 0; o.hole = R(s, 10, 22); } return; } forage(s, o, K, dt, 110, 1.8); },
    /* The ridge of a roof is its road. Too close, and it is on the next one. */
    cat(s, o, K, dt, d, off) { const h = o.home; if (h[3] === undefined) { let b = null, bd = 90; for (const q of roofs) { const e = hypot(q[0] - o.x, q[1] - o.y); if (e < bd) { bd = e; b = q; } } h[3] = b ? b[2] : 0; h[4] = b ? b[3] * 0.8 : 10; h[0] = b ? b[0] : o.x; h[1] = b ? b[1] : o.y; o.u = 0; } if (off && !(o.rest > 0)) { let b = null, bv = 1e9; for (const q of roofs) { const e = hypot(q[0] - o.x, q[1] - o.y); if (e < 80 || e > 520) continue; const v = e + max(0, 420 - hypot(q[0] - s.player.x, q[1] - s.player.y)) * 1.5; if (v < bv) { bv = v; b = q; } } if (b) { const z = geo.floorAt(b[0], b[1], 900); o.home = [b[0], b[1], z, b[2], b[3] * 0.8]; o.u = 0; spring(o, b[0], b[1], z, K.run, 60); o.rest = 0.8; emit(s, 'scurry', { x: o.x, y: o.y, z: o.z }); } return; } o.rest = max(0, (o.rest || 0) - dt); if (o.alert > 0.35) { look(s, o, dt); return; } if (o.t > 5) { o.t = R(s, 0, 3); o.goal = R(s, -1, 1) * h[4]; } if (typeof o.goal === 'number' && abs(o.goal - o.u) > 3) { const k = o.goal > o.u ? 1 : -1; o.u += k * K.walk * dt; o.heading = h[3] + (k < 0 ? PI : 0); o.speed = K.walk; o.x = h[0] + cos(h[3]) * o.u; o.y = h[1] + sin(h[3]) * o.u; o.z = geo.floorAt(o.x, o.y, h[2] + 20); } else o.speed = 0; },
  };
  /* Out of the hole again, by another door, when you are not standing over it. */
  function come(s, o) { const p = s.player, l = o.kind === 'hare' ? wells.filter((b) => hypot(b[0] - o.x, b[1] - o.y) < 620) : [], b = l.length ? pick(s, l) : [o.x, o.y]; if (hypot(b[0] - p.x, b[1] - p.y) < 380) { o.hole = 4; return; } const q = geo.push(b[0], b[1], o.r + 2, geo.world.ground(b[0], b[1]), o.tall); o.x = o.px = q.x; o.y = o.py = q.y; o.z = o.pz = geo.world.ground(q.x, q.y); o.home = [o.x, o.y, o.z]; o.hole = 0; o.mode = 'idle'; o.alert = 0; o.t = 0; o.goal = null; }

  /* The goat of his own yard, with dice of her own. evening.js leads her. */
  function goat(s, x, y, a) { const dice = s.rng; s.rng = (s.seed * 7919 + 77) >>> 0; const o = make(s, 'goat', x, y, geo.world.ground(x, y), 0); s.rng = dice; Object.assign(o, { led: 1, heading: a, look: 2, k: 1, r: KIND.goat.r, tall: KIND.goat.tall, mode: 'graze' }); return o; }

  // ---- Horses ------------------------------------------------------------------------
  /* led: the step above leaves her alone. Her number is not one of the game's own, and no dice are thrown for her: whoever comes after her is the same with her and without her. */
  const HORSE = { ear: 1800 /* how far she is heard, 45 m */, again: 1.3, near: 270 };
  function horse(s, id, look, x, y, a) { const z = geo.floorAt(x, y, 900), K = KIND.horse, o = { id, group: 'animal', kind: 'horse', look, x, y, z, px: x, py: y, pz: z, r: K.r, tall: K.tall, hp: K.hp, max: K.hp, heading: a, mode: 'graze', t: 0, speed: 0, vz: 0, k: 1, tone: TONES.horse[look % 4], alert: 0, home: [x, y, z], led: 1, sore: K.hp, call: 0 }; s.animals.push(o); return o; }
  /* She screams. The street looks round and the watch pricks up its ears, but nobody runs from a horse. */
  function neigh(s, o, x, y, key) { if (o.call > s.time) return false; o.call = s.time + HORSE.again; WW.sim.noise(s, x, y, HORSE.ear, 'neigh', o.id); emit(s, 'neigh', { x, y, z: 70, key, id: o.id, hurt: 1 }); return true; }
  /* Those who stand in a stable (geo.world.spots.stable.horses: [x, y, heading] each). They stay in their stalls, and when one of them screams the others do so too. */
  function stable(s) {
    const S = geo.world.spots.stable; if (!S || !S.horses || s.evening) return; const p = s.player, beast = p.form === 'wolf' && !p.hidden;
    S.horses.forEach((q, i) => {
      const id = -7000 - i; let o = s.animals.find((v) => v.id === id); if (!o) o = horse(s, id, i, q[0], q[1], q[2]); o.t += DT; if (o.hp <= 0) { if (o.mode === 'gone') o.mode = 'dead'; if (!o.over) { o.over = 1; o.call = 0; cry(s, o, S); } return; }
      if (!o.held) { o.x = o.px = q[0]; o.y = o.py = q[1]; o.heading = q[2]; o.kx = o.ky = o.stagger = 0; }
      const hit = o.hp < o.sore, d = hypot(p.x - o.x, p.y - o.y), smells = beast && d < HORSE.near && abs(p.z - o.z) < 90 && (d < 110 || p.speed > WW.knack(s, 'paws', C.instincts.paws.horse, 130) && !(p.crouch > 0.5)); o.sore = o.hp; o.alert = hit || smells || o.held ? 1 : max(0, o.alert - 0.15 * DT); if (!o.held) o.mode = o.alert > 0.4 ? 'startle' : 'graze';
      if (hit || o.held) cry(s, o, S); else if (smells && neigh(s, o, o.x, o.y, id)) o.call = s.time + 5; if (o.echo && o.echo <= s.time) { o.echo = 0; o.alert = 1; neigh(s, o, o.x, o.y, id); }
    });
  }
  function cry(s, o, S) { if (neigh(s, o, o.x, o.y, o.id)) S.horses.forEach((q, i) => { const v = s.animals.find((w) => w.id === -7000 - i); if (v && v !== o && v.hp > 0 && !v.echo) v.echo = s.time + 0.3 + 0.35 * (((i + 1) * 0.618) % 1); }); }

  WW.mod.animals = { init, step }; WW.ANIMAL = KIND; WW.wild = { goat, horse, neigh, land, ahead, aim, some, spot, yards: () => (learn(), yards) };
  void settle;
})(typeof globalThis !== 'undefined' ? globalThis : window);
