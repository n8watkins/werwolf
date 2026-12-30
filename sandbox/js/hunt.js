/* The hunt: the wolf's own way of seeing, switched on and off with one key. These are the rules of it: whose heart he hears, how fast each one beats, what hangs in the air where they went, and how a trail draws him on.
 * js/hunt_look.js draws it. body.js calls step() here, so it runs by day and by night, but nothing of it works for the man.
 * All of it is plain data in s.sense: { on, k, since, chase, red, trail, near, beat: {id: 0..1}, scent: [[id, x, y, z, t, n]], blood: [[id, x, y, z, t, n]] }; n counts what each of them has left, so that a way can be drawn from one to the next. No dice are thrown: a number out of the id does. */
(function (root) {
  const WW = (root.WW = root.WW || {}), C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { hypot, abs, min, max, atan2, cos, sin, round, floor } = Math;
  /* The numbers of this file. Lengths in units, 40 to a metre; times in seconds. */
  const N = {
    reach: [600, 1700], starving: 100,  // how far he hears a heart: with a full belly, hungry, and what the last hunger adds
    blood: 2.2,                         // whoever bleeds is noticed this many times as far
    on: 0.45, off: 0.8,                 // how long it takes to come and to go
    most: 44, behind: 18,               // so many hearts at once, and so many of them behind walls
    beds: 8, near: 0.5, dull: 0.45,     // of those so many asleep, only within this share of his reach, and this much weaker: a sleeper hardly stirs the air
    every: 12, step: 80, drop: 36, same: 20, pace: 25, // each of them is looked at every so many steps, and leaves something after this way: scent, blood; not twice where a drop of his own lies this near and is still fresh; and whoever walks to and fro on one spot leaves no knot there for so long
    scent: 75, stain: 240,              // how long it hangs in the air, how long blood lasts
    air: 900, red: 220,                 // the most of each that is kept
    follow: 130, quick: 0.35, gain: 2, lose: 1.6, ease: 0.5, // this near a trail, of blood or of scent, he is on it; so much faster he gets, after so long, and how soon that is gone; and so much less breath the running costs him then
    kin: [330, 620], home: [420, 760],  // near his own, and near their door, it goes out: gone, and not yet touched
  };
  const small = (n) => { const v = (n * 0.6180339887) % 1; return v < 0 ? v + 1 : v; }, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  // ---- Who counts ------------------------------------------------------------------
  /* His wife, his son and every child: no heart, no scent and no blood of theirs is ever shown. */
  const kin = (o) => !!(o.his || o.look === 'child' || o.kind === 'child' || (o.group !== 'animal' && /^Agnes\b/.test(o.name || '')));
  /* Whose chest is empty. A kind of boss (js/boss.js), or a field on anybody at all. Nothing on the screen says so. */
  const cold = (o) => !!(o.cold || (o.group === 'boss' && WW.BOSS && WW.BOSS[o.kind] && WW.BOSS[o.kind].cold));
  const about = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && o.mode !== 'dead', warm = (o) => !cold(o) && !kin(o);
  const whole = (o) => o.max || (o.group === 'person' ? C.people.hp : WW.ANIMAL && WW.ANIMAL[o.kind] ? Math.ceil(WW.ANIMAL[o.kind].hp * (o.k || 1)) : 0);
  /* Does he bleed? The watch and the great ones wear something, they do not at the first scratch. */
  const bleeds = (o) => o.hp > 0 && warm(o) && (o.maim > 0 || o.hp < whole(o) * (o.group === 'guard' || o.group === 'boss' ? 0.8 : 0.999));
  const hunger = (p) => (WW.hunger ? WW.hunger(p) : clamp((p.hunger || 0) / 100, 0, 1)), starving = (p) => (WW.starving ? WW.starving(p) : 0);
  const reach = (p) => lerp(N.reach[0], N.reach[1], hunger(p)) + N.starving * starving(p);

  // ---- How fast a heart beats ------------------------------------------------------
  /* Beats a second: at rest, and as fast as it goes. The smaller the animal, the faster. */
  const BEAST = { deer: [0.95, 3.4], boar: [1.3, 3.1], fox: [1.9, 4], hare: [3.2, 5.2], squirrel: [4.2, 6.4], mouse: [6.5, 9], rat: [5.4, 8], cat: [2.3, 4.2], cow: [0.95, 1.9], dog: [1.5, 3.2], hound: [1.4, 3.3], bird: [5.5, 8], crow: [4.6, 7], pigeon: [4.2, 6.5], owl: [3.6, 5.5], duck: [3.4, 5.6], horse: [0.62, 2.1], bear: [0.9, 2.2] };
  const AWAY = { flee: 1, startle: 0.9, run: 1, chase: 1, attack: 1, fly: 0.8, bark: 0.6, charge: 1 };
  function rate(s, o) {
    if (o.hp <= 0 || !warm(o)) return 0; const own = 0.94 + 0.12 * small(o.id || 1);
    if (o.group === 'animal') { const B = BEAST[o.breed] || BEAST[o.kind] || [1.6, 3.4], u = o.held ? 1 : max(AWAY[o.mode] || 0, clamp(((o.speed || 0) - 60) / 240, 0, 1), 0.55 * clamp(o.alert || 0, 0, 1), bleeds(o) ? 0.6 : 0); return lerp(B[0], B[1], u) * own; }
    if (o.maim > 0 && !o.held) { const u = clamp(((o.cries || 0) + (o.mode === 'crawl' ? 1 : 0)) / 7, 0, 1); return (o.dragged ? 2.8 : lerp(2.7, 0.85, ease(u))) * own; } // it races, and then it has less and less to drive
    if (o.held || o.dragged || o.air) return 2.9 * own; if (o.asleep || o.act === 'sleep') return 0.82 * own;
    if (o.group === 'guard' || o.group === 'boss') { const hot = { chase: 2.5, attack: 2.75, fight: 2.3, strike: 2.6, search: 1.8, wary: 1.65, down: 2.4 }[o.mode] || 1.15; return max(hot, 1.1 + clamp((o.aware || 0) / 100, 0, 1) * 0.7, 1.1 + (o.speed || 0) / 260) * (o.kind === 'captain' ? 0.88 : 1) * (o.hp < whole(o) * 0.4 ? 1.1 : 1) * own; }
    if (o.mode === 'startle') return 2.9 * own; if (o.mode === 'flee') return (o.fear === 'hurry' ? 2.1 : o.fear === 'cower' || o.fear === 'freeze' || o.fear === 'plead' || o.fear === 'sob' ? 2.65 : 2.95) * own; if (o.mode === 'down') return 2.4 * own;
    return (1.12 + min(0.5, (o.speed || 0) / 260) + (o.carry === 'barrow' || o.carry === 'sack' || o.carry === 'barrel' ? 0.3 : 0) + (o.nervy > s.time || o.knows > s.time ? 0.5 : 0)) * own;
  }

  // ---- Those behind the walls ------------------------------------------------------
  /* The people who live here (names.js) and are neither about tonight nor lost sleep in their beds, each night in the same one. Of a small one nothing is there at all.
   * Whoever ran into a house stands behind its door, and does not sleep. The sleepers are looked up twice a second.
   * In a house one can walk into nobody is put: there it would be seen that nobody lies in the bed. */
  const bedOf = (h, id, i) => { const two = i >> 1, up = h.floors > 1 ? 1 + (floor(small(h.h) * 7) + two) % (h.floors - 1) : 0, own = h.x * 0.37 + h.y * 0.71 + two * 0.29, side = (small(own + 3) < 0.5 ? -1 : 1) * (two & 1 ? -1 : 1), v = 2 * small(own * 1.9) - 1, [x, y] = geo.at(h, side * max(4, h.hw * (0.86 - 0.4 * small(own * 5)) - 14), (h.hd - 26) * v + (i & 1 ? 11 : 0) * (v < 0 ? 1 : -1)); return { x, y, z: (up ? h.g + (up - 1) * h.fh : geo.world.ground(x, y)) + 17 + 8 * small(own * 3) }; };
  /* The door behind which somebody has just gone, or null. */
  const ranIn = (s, P, o) => (o.mode === 'in' && o.hp > 0 && !(o.maim > 0) && warm(o) && o.door !== null && o.door !== undefined && o.until > s.time && P.doors[o.door]) || null;
  let beds = { s: null, at: -1, l: [] };
  function asleep(s, P, r) {
    if (beds.s === s && s.frame - beds.at < 30 && s.frame >= beds.at) return beds.l; const l = [], p = s.player; beds = { s, at: s.frame, l }; if (s.mode !== 'night' || !P.folk) return l;
    const out = new Set(s.town.hurt || []); for (const q of s.dead) out.add(q.id); for (const q of s.before || []) out.add(q.id); for (const c of s.carts) if (c.man) out.add(c.man); for (const o of s.people) if (o.mode !== 'in' || ranIn(s, P, o)) out.add(o.id);
    for (const d of P.doors) { if (abs(d.x - p.x) > r + 480 || abs(d.y - p.y) > r + 480) continue; const h = geo.world.houses[d.h]; if (!h || !h.hw) continue; P.folk.of(d.i).forEach((id, i) => { const f = P.folk.at(id); if (!f || f.trade === 'gone' || f.trade === 'story' || out.has(id) || kin(f)) return; const b = bedOf(h, id, i); if (!geo.room(b.x, b.y, b.z)) l.push({ id, x: b.x, y: b.y, z: b.z, a: h.a, lies: 1, rate: 0.82 * (0.9 + 0.2 * small(id)), d: hypot(b.x - p.x, b.y - p.y) }); }); }
    l.sort((a, b) => a.d - b.d); if (l.length > 3 * N.beds) l.length = 3 * N.beds; return l; // he may run on for half a second: some more than he hears
  }
  function indoors(s, r) {
    const P = s.town && WW.mod.crowd ? WW.mod.crowd.plan() : null; if (!P || !P.doors) return []; const l = asleep(s, P, r).slice();
    for (const o of s.people) { const d = ranIn(s, P, o); if (!d) continue; const shut = s.town.shut && s.town.shut[d.h] > s.time; const x = d.dx - cos(d.out) * 26, y = d.dy - sin(d.out) * 26, z = geo.world.ground(x, y) + 47; if (!geo.room(x, y, z)) l.push({ id: o.id, x, y, z, a: d.out, lies: 0, rate: (shut ? lerp(2.8, 1.5, clamp((o.t || 0) / 30, 0, 1)) : 1.2) * (0.94 + 0.12 * small(o.id)) }); }
    return l;
  }

  /* Every heart he hears now, the nearest first: { id, o (or null behind a wall), x, y, z, a, lies, rate, k: how strongly 0..1, beat: 0..1, red: bleeds }. x, y, z of somebody who is about are his feet; for the others it is the heart itself.
   * One who bleeds is heard further off. */
  function hearts(s) {
    const p = s.player, r = reach(p), l = [], S = s.sense, away = (x, y, z) => hypot(x - p.x, y - p.y, (z - p.z) * 0.6), add = (e, d, R) => { if (d < R) { e.k = ease((R - d) / (R * 0.4)); e.d = d; l.push(e); } };
    for (const g of [s.people, s.guards, s.bosses, s.animals, s.strays]) if (g) for (const o of g) { if (!about(o) || abs(o.x - p.x) > r * N.blood || abs(o.y - p.y) > r * N.blood || !warm(o)) continue; const red = bleeds(o), d = away(o.x, o.y, o.z || 0), tiny = o.group === 'animal' && (o.r || 0) < 9 ? 0.5 : 1 /* a bird or a rat is heard only from near */; if (red || d < r) add({ id: o.id, o, x: o.x, y: o.y, z: o.z || 0, a: o.heading || 0, lies: 0, rate: rate(s, o), red }, d, tiny * (red ? r * N.blood : r)); }
    for (const c of s.carts) { // the horse in the shafts, or torn loose, and whoever sits on the board. Of anybody inside a closed carriage there is nothing to hear
      if (c.hx === undefined || abs(c.hx - p.x) > r || abs(c.hy - p.y) > r) continue; const q = c.loose, x = q ? q.x : c.hx, y = q ? q.y : c.hy, wild = q || c.fright > 0, a = q ? q.a || 0 : c.ha; add({ id: -2 * c.key, o: null, cart: c, x: x + cos(a) * 14, y: y + sin(a) * 14, z: geo.world.ground(x, y) + 45, a, horse: 1, lies: 0, rate: wild ? BEAST.horse[1] : lerp(BEAST.horse[0], 1.2, clamp((c.v || 0) / 120, 0, 1)) }, away(x, y, 0), r);
      if (!q && c.driver !== false) { const f = c.kind === 'carriage' ? 50 : 42, u = c.x + cos(c.a) * f, v = c.y + sin(c.a) * f; add({ id: -2 * c.key - 1, o: null, cart: c, x: u, y: v, z: 68, a: c.a, lies: 0, rate: wild ? 2.7 : 1.2 }, away(u, v, 40), r); }
    }
    l.sort((a, b) => a.d - b.d); if (l.length > N.most) l.length = N.most; const m = []; for (const e of indoors(s, r * N.near)) { const d = away(e.x, e.y, e.z), R = e.lies ? r * N.near : r; if (d < R) m.push({ id: e.id, o: null, wall: 1, x: e.x, y: e.y, z: e.z, a: e.a, lies: e.lies, rate: e.rate, k: ease((R - d) / (R * 0.5)) * (e.lies ? N.dull : 1), d }); }
    m.sort((a, b) => a.d - b.d); let n = 0, beds = 0; for (const e of m) if (n < N.behind && (!e.lies || beds++ < N.beds)) { l.push(e); n++; } l.sort((a, b) => a.d - b.d); for (const e of l) { const b = S && S.beat[e.id]; e.beat = e.lies ? (small(e.id * 7 + 1) + e.rate * s.time) % 1 : b === undefined ? small(e.id * 7 + 1) : b; } return l; // a sleeper's goes by the clock
  }

  /* What the last step heard, for the picture: it need not listen again. */
  let now = { s: null, at: -1, l: [] }; const heard = (s) => (now.s === s && s.frame - now.at < 2 && s.frame >= now.at ? now.l : hearts(s));

  // ---- What they leave behind --------------------------------------------------------
  /* With a long nose (instincts.js) a scent hangs longer, and he smells it from further off. r is how far he hears a heart. The picture asks here as well. */
  const NOSE = WW.CONFIG.instincts.nose, life = (s) => N.scent * WW.knack(s, 'nose', NOSE.life, 1), nose = (s, r) => r * WW.knack(s, 'nose', NOSE.far, 1);
  const last = (l, id) => { for (let i = l.length - 1; i >= 0; i--) if (l[i][0] === id) return l[i]; return null; };
  /* When there is too much of it, what is both far off and old goes first: near him it hangs there for its whole time however many people are about, and of the far ones the fresh is left. */
  function thin(l, most, p, r, old, now) { while (l.length > most) { let b = 0, bv = -1; for (let i = 0; i < l.length; i++) { const q = l[i], x = q[1] - p.x, y = q[2] - p.y, v = Math.sqrt(x * x + y * y) / r + (now - q[4]) / old; if (v > bv) { bv = v; b = i; } } l.splice(b, 1); } }
  function leave(s, S) {
    const p = s.player, n = s.frame, r = reach(p), R = r * N.blood, near = nose(s, r) + 400, far = max(1700, R) + 400, t = round(s.time * 10) / 10, put = (l, o, gap) => { const q = last(l, o.id); if (q && hypot(o.x - q[1], o.y - q[2]) < gap && abs((o.z || 0) - q[3]) < 60) return; l.push([o.id, round(o.x), round(o.y), round(o.z || 0), t, q ? q[5] + 1 : 0]); }, been = (o) => S.blood.some((q) => q[0] === o.id && t - q[4] < 20 && hypot(o.x - q[1], o.y - q[2]) < N.same && abs((o.z || 0) - q[3]) < 60);
    for (const g of [s.people, s.guards, s.bosses, s.animals, s.strays]) if (g) for (const o of g) { if ((n + (o.id || 0)) % N.every || !about(o) || o.held) continue; const d = max(abs(o.x - p.x), abs(o.y - p.y)); if (d > far || !warm(o) || (o.group === 'animal' && (o.mode === 'fly' || (o.r || 0) < 6))) continue; if (bleeds(o)) { if (!been(o)) put(S.blood, o, N.drop); } else if (d < near && !S.scent.some((q) => q[0] === o.id && t - q[4] < N.pace && t > q[4] && hypot(o.x - q[1], o.y - q[2]) < N.step * 0.7)) put(S.scent, o, N.step); }
    thin(S.scent, N.air, p, r, life(s), s.time); thin(S.blood, N.red, p, R, N.stain, s.time);
    if (n % 30 === 0) { S.scent = S.scent.filter((q) => s.time - q[4] < life(s)); S.blood = S.blood.filter((q) => s.time - q[4] < N.stain); }
  }

  // ---- On a trail --------------------------------------------------------------------
  /* Is he running after blood? Near a drop, toward where whoever left it went on, or straight at the one who bleeds. */
  function trailing(s, S) {
    const p = s.player; if (p.speed < 120) return false; const to = (x, y) => cos(wrap(atan2(y - p.y, x - p.x) - p.heading)); let b = null, bd = N.follow; for (const q of S.blood) { const d = hypot(q[1] - p.x, q[2] - p.y); if (d < bd + 1e-9 && abs(q[3] - p.z) < 200) { bd = d; b = q; } }
    if (b) { let on = null; for (const q of S.blood) if (q[0] === b[0] && q[4] >= b[4] && hypot(q[1] - p.x, q[2] - p.y) > 44 && (!on || q[4] < on[4])) on = q; if (on) return to(on[1], on[2]) > 0.45; }
    const r = min(reach(p) * N.blood, 1500); for (const g of [s.people, s.guards, s.bosses, s.animals]) for (const o of g) if (about(o) && abs(o.x - p.x) < r && abs(o.y - p.y) < r && bleeds(o)) { const d = hypot(o.x - p.x, o.y - p.y); if (d < r && d > 1 && (o.id === (b && b[0]) || d < 700) && to(o.x, o.y) > 0.8) return true; } return false;
  }
  /* Whose scent he is running after, or 0: he is on it, and goes the way they went. The one he is after already comes first, then the one of the night (js/lead.js), then whichever lies nearest. */
  function scenting(s, S) {
    const p = s.player; if (p.speed < 120) return 0; const to = (x, y) => cos(wrap(atan2(y - p.y, x - p.x) - p.heading)), near = new Map(), mark = s.lead ? s.lead.id : null, by = N.follow * WW.knack(s, 'nose', NOSE.near, 1);
    for (const q of S.scent) { const x = q[1] - p.x, y = q[2] - p.y; if (abs(x) > by || abs(y) > by || abs(q[3] - p.z) > 200) continue; const d = hypot(x, y), b = near.get(q[0]); if (d < by && (!b || d < b.d)) near.set(q[0], { d, q }); }
    let best = 0, bv = 1e9; for (const [id, { d, q }] of near) {
      const v = d - (id === S.trail ? 300 : 0) - (id === mark ? 150 : 0); if (v >= bv) continue; let on = null; for (const w of S.scent) if (w[0] === id && w[5] >= q[5] && hypot(w[1] - p.x, w[2] - p.y) > 60 && (!on || w[5] < on[5])) on = w;
      if (on ? to(on[1], on[2]) > 0.45 : ahead(s, id, to)) { best = id; bv = v; }
    }
    return best;
  }
  /* The trail ends here: is whoever left it before him? */
  const ahead = (s, id, to) => { const p = s.player; for (const g of [s.people, s.guards, s.bosses, s.animals, s.strays]) if (g) for (const o of g) if (o.id === id) return about(o) && hypot(o.x - p.x, o.y - p.y) < 500 && to(o.x, o.y) > 0.7; return false; };
  /* How much faster he runs. Only while he hunts. */
  const speed = (s) => { const S = s.sense; return S && S.chase > 0 && S.k > 0 ? 1 + N.quick * ease(S.chase) : 1; };

  /* How much of his breath the running costs him: on a trail he forgets that he is tired. */
  const effort = (s) => { const S = s.sense; return S && S.chase > 0 && S.k > 0 ? 1 - N.ease * ease(S.chase) : 1; };

  // ---- On and off --------------------------------------------------------------------
  /* Only the wolf, only in the open game: not in the lane, not while he changes, not when it is over. */
  const can = (s) => { const p = s.player; return p.form === 'wolf' && p.state !== 'change' && !s.lane && !s.over; };
  /* 1 far from his own, 0 beside them or before the door behind which they sleep. */
  function peace(s) {
    const p = s.player; let k = 1; const near = (x, y, [a, b]) => { const d = hypot(x - p.x, y - p.y); if (d < b) k = min(k, clamp((d - a) / (b - a), 0, 1)); }; for (const o of s.people) if (o.hp > 0 && kin(o)) near(o.x, o.y, N.kin);
    const H = WW.mod.crowd && geo.world.town && geo.world.town.his; if (H) near(H.x, H.y, N.home); return k;
  }
  const fresh = () => ({ on: false, k: 0, since: 0, chase: 0, red: 0, trail: 0, near: 0, beat: {}, scent: [], blood: [] });
  function init(s) { s.sense = fresh(); }
  function step(s, inp) {
    const S = s.sense || (s.sense = fresh()), p = s.player, emit = WW.sim.emit; if (s.lane) { S.on = false; S.k = S.chase = 0; return; }
    const ok = can(s); if (inp && inp.hunt && ok) { S.on = !S.on; if (S.on) S.since = s.time; emit(s, 'hunt', { on: S.on, x: p.x, y: p.y, z: p.z }); }
    let want = 0; if (S.on) { want = ok ? peace(s) : 0; if (!ok || want <= 0) { S.on = false; want = 0; emit(s, 'hunt', { on: false, soft: true, x: p.x, y: p.y, z: p.z }); } }
    S.k = S.k < want ? min(want, S.k + DT / N.on) : max(want, S.k - DT / N.off); leave(s, S); if (S.k <= 0) { S.k = S.chase = S.red = S.trail = S.near = 0; if (s.frame % 60 === 0) S.beat = {}; return; }
    if (s.frame % 6 === 0) { S.red = trailing(s, S) ? 1 : 0; const id = scenting(s, S) || (WW.scent && WW.scent.on(s) ? s.lead.id || -7 : 0); /* on what somebody left, or on the way the thing leads him (scent.js) */ if (id && id !== S.trail) emit(s, 'trail', { id, x: p.x, y: p.y, z: p.z }); if (id || S.chase <= 0) S.trail = id; S.lost = !id; } const on = S.red || S.trail && !S.lost; if (on) S.stay = S.chase > 0.5 ? WW.knack(s, 'run', WW.CONFIG.instincts.run.stays, 0) : 0; else S.stay = max(0, (S.stay || 0) - DT); S.chase = clamp(S.chase + (on ? DT / N.gain : S.stay > 0 ? 0 : -DT / N.lose), 0, 1);
    /* Every heart goes on at its own pace, and the nearest one is heard. */
    const l = hearts(s), first = l[0]; now = { s, at: s.frame, l }; S.near = first ? first.id : 0; if (s.frame % 60 === 0) { const b = {}; for (const e of l) if (!e.lies) b[e.id] = e.beat; S.beat = b; }
    for (const e of l) { const b = e.beat + e.rate * DT; if (b >= 1 && e === first && S.k > 0.3) emit(s, 'pulse', { x: e.x, y: e.y, z: e.z + (e.o ? 40 : 0), id: e.id, rate: e.rate, v: e.k * S.k }); if (!e.lies) S.beat[e.id] = round((b % 1) * 1e4) / 1e4; }
  }

  WW.hunt = { N, life, nose, init, step, hearts, heard, rate, reach, speed, effort, can, peace, kin, cold, bleeds, trailing, scenting };
})(typeof globalThis !== 'undefined' ? globalThis : window);
