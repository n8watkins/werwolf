/* node tests/bodies_film.js <what,what|all> [columns] [scale] : strips of pictures of the wolf doing something, into shots/.
 * Left limbs are painted warm and right limbs cool, so that a gait can be read.
 * It also holds the stand-ins that tests/wolf.test.js uses: they write on s.player what the rules write (the names are in BUILD.md),
 * so the skeleton can be tried without them. */
const { WW, geo, sim, G, flat, shot, rods } = require('./bodies_pic.js'), F = WW.makeFigures(G), RIG = F.beast, dir = __dirname + '/../shots/', PI = Math.PI, DT = 1 / 60, { sin, cos, min, max, abs, floor } = Math;
const lerp = (a, b, t) => a + (b - a) * t, sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), near = (a, b, t) => a + max(-t, min(t, b - a)), PARTS = WW.parts.NAMES;

/* See-through triangles, which only the trail of the claws uses: kept apart from the body, and the pale ones drawn as thin lines. */
G.tris = []; G.tri = (a, b, c, ca, cb, cc) => { G.tris.push([[...a], [...b], [...c], [ca[3], cb[3], cc[3]], ca[0] > 0.5]); }; const wipe = G.clear; G.clear = () => { wipe.call(G); G.tris = []; };
const glass = () => G.tris.filter((t) => t[4]).flatMap(([a, b, c, e]) => [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t), q = e[0] + (e[1] - e[0]) * t, w = Math.max(q, e[2]) * 0.8 + 0.1; return [...p, ...c, 0.3, 0.3, [w, w, w * 0.95], 1, Math.max(q, e[2])]; }).filter((l) => l[10] > 0.12).map((l) => l.slice(0, 10)));

// ---- Playing a take ----------------------------------------------------------
/* A take is { secs, parts, opt, start(s), inp(t, s), after(p, t, s), rules }. after writes on the player when the rules are done; with rules: false it is all there is.
 * only: the one thing he does of his own accord when he has stood long enough. each(t, p, s) is called with the body drawn: once a step, or sub times a step with the place between two steps, as on a fast screen. */
function play(o, each) {
  const s = flat(o.parts, o.opt), n = o.sub || 1, was = [0, 0, 0]; if (o.start) o.start(s); F.reset(); RIG.only = o.only || null; RIG.acts = 0; RIG.past = [];
  for (let i = 0; i <= o.secs * 60 + 0.5; i++) {
    const t = i / 60, p = s.player; was[0] = p.x; was[1] = p.y; was[2] = p.z; if (o.rules === false) { s.frame++; s.time += DT; s.fx.length = 0; p.t += DT; } else sim.step(s, o.inp ? o.inp(t, s) : {});
    if (o.after) o.after(p, t, s); for (let j = 1; j <= n; j++) { const q = j / n; G.clear(); F.player(s, { x: lerp(was[0], p.x, q), y: lerp(was[1], p.y, q), z: lerp(was[2], p.z, q) }, DT / n, 0); if (each) each(t + (q - 1) * DT, p, s, () => { for (const q of s.people) if (q.mode !== 'gone') F.person(s, q, { x: q.x, y: q.y, z: q.z }, DT, false, 0); for (const q of s.guards) F.guard(s, q, { x: q.x, y: q.y, z: q.z }, DT, false, 0, []); }); }
  }
  return s;
}
/* Somebody to bite, on his feet or dead. */
const man = (o) => ({ id: 900, group: 'person', kind: 'porter', look: 12, x: 2040, y: 2000, z: 0, r: 10, tall: 66, heading: PI, hp: 10, mode: 'walk', t: 0, speed: 0, ...o }), dead = (o) => man({ hp: 0, mode: 'dead', heading: 1.5, ...o });
/* On all fours unless it stands up: stands in for body.js until that does it. */
const fours = (up) => { let low = 1; return (p, t) => { if (p.form !== 'wolf' || p.state === 'climb' || p.state === 'hang' || p.state === 'change') { low = p.low; return; } low = near(low, up && up(t) ? 0 : 1, DT * 5); if (p.stance === undefined || up) p.low = low; }; };
/* A leap that catches the edge of a wall at x = 2100, and goes over it. hang: seconds it stays hanging, along: and goes sideways. low: a short wall, run at. */
const PH = ['catch', 'swing', 'kick', 'chest', 'legs'];
function grab(o) {
  const wx = 2100, top = o.top || 170, T0 = o.wait || 0.35, r = 17, low = !!o.low, air = low ? 0 : 0.42, len = low ? [0.05, 0.05, 0.06, 0.1, 0.12] : [0.08, 0.2, 0.22, 0.2, 0.2], x1 = wx - r - 2, x0 = low ? x1 - 260 * T0 : 1965, z1 = low ? 0 : top - 62, vz = air ? (z1 + 500 * air * air) / air : 0, T1 = T0 + air, hang = o.hang || 0;
  const g = { phase: 'catch', t: 0, x: wx, y: 2000, z: top, nx: -1, ny: 0, low }, H = low ? [[0, 6], [6, 14], [14, 24], [24, top - 4], [top - 4, top]] : [[z1, top - 60], [top - 60, top - 58], [top - 58, top - 44], [top - 44, top - 10], [top - 10, top]]; let was = 'free';
  return { rules: false, wx, top, T0, T1, secs: T1 + len.reduce((a, b) => a + b) + hang + 0.5, parts: [{ x: wx + 300, y: 2000, hw: 300, hd: 300, top, climb: true }], start(s) { s.player.x = x0; },
    after(p, t) {
      const to = (st) => { if (st !== was) { p.state = was = st; p.t = 0; } }; p.heading = 0; p.stance = 0; p.low = 1; p.reach = null; p.vx = p.vy = p.vz = 0;
      if (t < T0) { p.ground = true; p.charge = low ? 0 : t / T0; p.speed = low ? 260 : 0; p.x = x0 + (low ? 260 * t : 0); return; } p.charge = 0; p.ground = false; let u = t - T0;
      if (u < air) { p.x = lerp(x0, x1, u / air); p.z = vz * u - 500 * u * u; p.vx = (x1 - x0) / air; p.vz = vz - 1000 * u; p.speed = p.vx; if (u > air - 0.25) p.reach = { x: wx, y: 2000, z: top, t: u / air }; return; } u -= air; p.speed = 0;
      let i = 0; for (; i < 5; i++) {
        if (i === 2 && hang) { if (u < hang) { to('hang'); p.grab = g; g.phase = 'swing'; g.t = 1; p.climb = { id: geo.world.parts[0].id, nx: -1, ny: 0 }; p.x = x1; p.z = top - 58; if (o.along) { const v = u > 0.3 && u < hang - 0.3 ? 110 : 0; p.vy = v; p.speed = v; p.y += v * DT; g.y = p.y; } return; } u -= hang; }
        if (u < len[i]) break; u -= len[i];
      }
      if (i > 4) { to('free'); p.grab = null; p.climb = null; p.ground = true; p.z = top; p.x = wx + r + 4; return; }
      to('pull'); p.grab = g; g.phase = PH[i]; const q = (g.t = u / len[i]); p.z = lerp(H[i][0], H[i][1], q); p.x = i < 3 ? x1 : i === 3 ? lerp(x1, wx - 6, q) : lerp(wx - 6, wx + r + 4, q);
    } };
}
/* One blow after another, each timed by its own numbers: wind, over, end. */
const SWIPES = [['claw', 0, 0], ['claw', 1, 1], ['claw', 0, 2], ['claw', 1, 3], ['claw', 2]]; // the four swipes by p.attack.v, and both paws
const ACT = { claw: [0.05, 0.13, 0.22], claw2: [0.07, 0.16, 0.42], lunge: [0.08, 0.4, 0.6], spin: [0.12, 0.48, 0.72], slam: [0.5, 0.8, 1.1], bite: [0.18, 0.3, 0.6], shake: [0.12, 0.4, 0.5], throw: [0, 0.09, 0.42], pounce: [0.05, 1.5, 1.6], drop: [0.05, 1.5, 1.6], back: [0.1, 0.2, 0.44], shred: [0.08, 0.68, 0.95], reap: [0.22, 0.4, 0.7], uproot: [0.1, 0.95, 1.25] }; // the seconds of js/moves.js
const REARS = new Set(['slam', 'shred', 'uproot']), GO = { lunge: 330, pounce: 420, slam: 160, claw: 60, bite: 90 }, UP = { spin: 240, slam: 290, pounce: 225, uproot: 460 }; // which stand him up, how fast they carry him and how fast up
function blows(list, o) {
  const q = o || {}, gap = q.gap === undefined ? 0.35 : q.gap, plan = []; let t0 = 0.4; for (const e of list) { const [k, n, w] = Array.isArray(e) ? e : [e, 0], T = ACT[k === 'claw' && n === 2 ? 'claw2' : k]; plan.push({ k, n, w, t0, T }); t0 += T[2] + gap; }
  let rear = 0; return { rules: false, plan, secs: t0 + 0.1, start(s) { if (q.foe) s.people = [q.foe]; }, after(p, t, s) {
    const a = plan.find((b) => !b.done && t >= b.t0 - 1e-6 && t < b.t0 + b.T[2]); p.vz = 0; p.ground = true; p.z = 0; p.stance = 0; p.power = 0; p.level = 0; let v = 0; if (plan[0] && plan[0].k === 'drop' && t < plan[0].t0) { p.z = 150; p.ground = false; }
    if (a) {
      const u = t - a.t0, f = a.T[1]; if (!p.attack || p.attack.on !== a.t0) p.attack = { k: a.k, n: a.n, v: a.w, t: 0, wind: a.T[0], over: f, end: a.T[2], hit: false, id: 0, on: a.t0 }; p.attack.t = u; if (q.foe) p.attack.id = q.foe.id; if (u > a.T[0] * 0.5 && u < f) v = GO[a.k] || 0;
      const w = u - (a.k === 'uproot' ? a.T[0] : 0), g0 = UP[a.k]; if (g0 && w > 0) { p.vz = g0 - 1000 * w; p.z = g0 * w - 500 * w * w; if (a.k === 'uproot' && u > 0.56) { const y = u - 0.56; p.vz = -320 - 1000 * y; p.z = 105.8 - 320 * y - 500 * y * y; } p.ground = p.z <= 0; p.z = max(0, p.z); if (p.ground) { p.vz = 0; if (a.k === 'pounce') a.done = true; v = 0; } } if (a.k === 'drop') { p.z = max(0, 150 - 500 * u * u); p.ground = p.z === 0; p.vz = p.ground ? 0 : -1000 * u; if (p.ground) p.attack.hit = true; if (p.ground && u > 0.65) a.done = true; } if (a.done) p.attack = null;
    } else { p.attack = null; const b = q.power && plan.find((c) => t < c.t0); if (b && b.t0 - t < q.power) { p.power = 1 - (b.t0 - t) / q.power; p.level = floor(p.power * 3.01); } }
    rear = near(rear, a && REARS.has(a.k) ? 1 : 0, DT * (a ? 14 : 4)); p.rear = rear; p.low = 1 - rear; const o = q.foe; if (o && v && o.x - p.x < 39) v = 0; if (q.pace) v = max(v, q.pace); p.speed = v; p.vx = v; p.x += v * DT; if (q.hold) { p.hold = { id: o.id, t }; o.mode = 'down'; o.x = p.x + 26; o.y = p.y + 34; o.z = p.z + 26; o.heading = -PI / 2; }
  } };
}

/* A meal of so many seconds, from: how much of him was eaten before. It stops short at till. */
const LAID = { person: { x: 2032, r: 10 }, animal: { x: 2026, r: 7, group: 'animal', kind: 'hare', tall: 14 }, boss: { x: 2040, r: 22, group: 'boss', kind: 'bear', tall: 60 } };
function meal(total, o) {
  const q = o || {}, d = dead({ id: q.id || 900, ...LAID[q.who || 'person'] }), t0 = 0.4, from = (q.from || 0) * total, till = q.till || total;
  return { rules: false, t0, secs: t0 + till - from + 0.6, start(s) { s[q.who === 'animal' ? 'animals' : q.who === 'boss' ? 'bosses' : 'people'] = [d]; }, after(p, t) { p.low = 1; p.ground = true; p.vx = p.vy = p.vz = p.speed = 0; const u = t - t0 + from; p.eat = u >= from && u < till ? { id: d.id, t: u, total } : null; d.eaten = sat(u / total); } };
}
/* The jaws on somebody, shaken for so many whips of so many seconds: the real chomp, with the whip laid on by hand. */
function whips(n, each, o) {
  const q = o || {}, foe = man({ x: 2040, hp: 20, max: 20, mode: 'down', held: 1, bitten: 1, heading: 0 }), t0 = 0.4, hold = 0.5, end = hold + n * each + 0.55;
  return { rules: false, t0, hold, each, n, secs: t0 + end + 0.4, start(s) { s.people = [foe]; }, after(p, t) {
    p.low = 1; p.ground = true; p.vx = p.vy = p.vz = p.speed = 0; const u = t - t0, i = floor((u - hold) / each + 1e-6); foe.x = p.x + p.r + 6; foe.z = 22 * sat(u * 5); const gone = u - hold - n * each - 0.15; foe.hp = gone < 0 ? 20 : 0; if (!foe.hp) { foe.z = max(0, foe.z - 500 * gone * gone); foe.bitten = 0; } // out of his jaws he falls like anything else
    p.attack = u < 0 || u >= end ? null : { k: 'heavy', chomp: true, id: 900, n: 0, wind: 0, over: end, at: 0, t: u, end, hit: true, beat: u < hold ? 'clamp' : i < n ? 'shake' : 'rip', whip: u >= hold && i < n ? { side: i & 1 ? -1 : 1, n: i, t: sat((u - hold) / each - i) } : null };
  } };
}
/* Somebody dragged by the ankle: backwards with his face to the body, then round and away with it behind him. */
function drags(o) {
  const q = o || {}, foe = man({ x: 2080, hp: 0, mode: 'dead', dragged: 1 }), V = 62; let a = 0;
  return { rules: false, foe, secs: 5, start(s) { a = 0; s.people = [foe]; }, after(p, t) {
    const on = t > 0.3 && t < 4.7, back = t < 2.2, turn = sat((t - 2.2) / 0.9); p.low = 1; p.ground = true; p.vz = 0; a = back ? 0 : PI * turn * turn * (3 - 2 * turn); const v = !on || t < 0.6 ? 0 : V * min(1, (t - 0.6) * 4), dir = back ? PI : a; p.heading = a; p.speed = back || turn >= 1 ? v : v * 0.5; p.vx = cos(dir) * p.speed; p.vy = sin(dir) * p.speed; p.x += p.vx * DT; p.y += p.vy * DT;
    p.drag = on ? { id: 900, t: t - 0.3, back: back ? 1 : 1 - turn, v: p.speed } : null; const r = p.r + 9, gx = p.x + r * cos(a - 2.1 * turn), gy = p.y + r * sin(a - 2.1 * turn); foe.grip = on ? { x: gx, y: gy, z: p.z + 13 } : null; const dx = foe.x - gx, dy = foe.y - gy, l = Math.hypot(dx, dy) || 1; if (on) { foe.x = gx + (dx / l) * 40; foe.y = gy + (dy / l) * 40; foe.heading = Math.atan2(dy, dx); }
  } };
}

/* Left alone until he does something of his own accord. inp and more: whatever else the take needs, a key that breaks it off for one. */
const REST = ['rear', 'nose', 'scratch', 'shiver', 'stretch', 'moon', 'lick', 'listen'], resting = (only, more) => ({ secs: 14.5, only, after: fours(), ...more });

// ---- The real rules --------------------------------------------------------------
const BLOCK = (top) => [{ x: 2300, y: 2000, hw: 120, hd: 300, top: top || 290, climb: true }], FENCE = [{ kind: 'fence', x: 2300, y: 2000, hw: 3, hd: 100, top: 44, low: true }], RUN = { x: 1, y: 0, run: true };
/* The jaws on somebody at this angle from his nose, and then the meal; up: he was standing on two legs. */
const round = (a, up) => ({ secs: 5, start(s) { if (up) { s.player.stance = 1; s.player.low = 0; } s.people = [man({ x: 2000 + 62 * cos(a), y: 2000 + 62 * sin(a), max: 18, hp: 18 })]; }, inp: (t) => ({ aim: a, heavy: abs(t - 0.3) < 0.005, use: t > 2.6 && t < 2.7 }) });
/* A button pressed at the given times; claw stays down for hold seconds after the first. */
const press = (k, at, hold, more) => (t) => ({ aim: 0, ...more, [k]: at.some((a) => abs(t - a) < 0.005), claw: !!hold && t >= at[0] - 0.005 && t < at[0] + hold });
/* The same for any buttons: each [from, seconds, { what }], pressed on its first step only when seconds is 0. */
const keys = (l) => (t) => Object.assign({ aim: 0 }, ...l.filter(([a, d]) => (d ? t >= a - 0.005 && t < a + d : abs(t - a) < 0.005)).map((q) => q[2])), foe = (x, more) => (s) => { s.player.fury = 100; s.people = [man({ x, max: 900, hp: 900 })]; if (more) more(s.player); }, held = (s) => { s.guards = [{ ...man({ x: 2060, max: 500, hp: 500 }), group: 'guard', kind: 'bill', mode: 'chase', aware: 100, wind: 0, rest: 9, open: 0, wear: 0, stagger: 0 }]; }, A = { attack: true, claw: true }, TWO = [[0.3, 0, A], [0.65, 0, A]];
const up = (might, top) => ({ secs: 3, parts: BLOCK(top), start: (s) => { s.player.might = might; }, inp: (t) => ({ x: t > 0.9 ? 1 : 0.02, y: 0, jump: t < 0.95 }) });
const REAL = {
  pounce: () => ({ secs: 2.4, start: foe(2560), inp: keys([[0, 0.8, RUN], [0.8, 0, A]]) }), drop: () => ({ secs: 1.6, start: foe(2030, (p) => { p.z = p.airFrom = 200; p.ground = false; }), inp: keys([[0.05, 0, A]]) }), back: () => ({ secs: 1.2, start: foe(1955), inp: keys([[0.3, 0, A]]) }),
  shred: () => ({ secs: 2.6, start: foe(2055), inp: keys([...TWO, [1, 0, A], [1, 1, { claw: true }]]) }), reap: () => ({ secs: 2.4, start: foe(2055, (p) => { p.might = 1; }), inp: keys([...TWO, [0.98, 0, { x: 0, y: 1, dodge: true }], [1.3, 0, A]]) }), uproot: () => ({ secs: 2.8, start: foe(2055, (p) => { p.might = 2; }), inp: keys([...TWO, [1, 0.1, { jump: true }]]) }),
  downed: () => ({ secs: 2.4, start: foe(2055), inp: keys([...TWO, [1, 0, A], [1.5, 0, A], [1.85, 0, A]]) }), // the third claw puts him on the ground, and it goes on there
  shake: () => ({ secs: 2.2, start: held, inp: keys([[0.3, 0, { heavy: true }], [1.1, 0, A]]) }), throw: () => ({ secs: 2.2, start: held, inp: keys([[0.3, 0, { heavy: true }], [1.1, 0, { ...A, x: 0, y: 1 }]]) }), carry: () => ({ secs: 2.4, start: held, inp: keys([[0.3, 0, { heavy: true }], [1, 1.2, { x: 1, y: 0 }]]) }),
  wall: () => ({ secs: 3.6, parts: BLOCK(), inp: () => RUN }), // runs at a house, climbs it, goes over its edge
  leap: () => up(3, 320), 'leap on the first night': () => up(0, 170), // a charged leap from the street to the edge of a roof, as high as he gets at that strength
  fence: () => ({ secs: 1.6, parts: FENCE, inp: () => RUN }), fencetrot: () => ({ secs: 2.4, parts: FENCE, inp: () => ({ x: 1, y: 0 }) }),
  hang: () => { let up = 0; return { secs: 5, parts: BLOCK(), start() { up = 0; }, inp: (t, s) => { const p = s.player; if (p.state === 'hang') up = up || t; return up ? (t - up < 0.6 ? {} : t - up < 1.4 ? { x: 0, y: 1 } : { x: 1, y: 0 }) : p.state === 'pull' ? {} : RUN; } }; },
  chomp: () => ({ secs: 3.4, start(s) { s.people = [man({ x: 2062, max: 18, hp: 18 })]; }, inp: (t) => ({ ...press('heavy', [0.3])(t), use: t > 1 }) }), // the jaws on somebody, then the meal
  'chomp behind him': () => round(3), 'chomp beside him': () => round(-1.6), 'chomp upright': () => round(0, true), 'chomp upright, behind him': () => round(2.8, true),
  claws: () => ({ secs: 1.8, start(s) { s.people = [man({ x: 2060, max: 900, hp: 900 })]; }, inp: press('attack', [0.3, 0.55, 0.8]) }),
  lunge: () => ({ secs: 2.2, start(s) { s.people = [man({ x: 2260, max: 900, hp: 900 })]; }, inp: press('attack', [0.2], 0.85) }), spin: () => ({ secs: 2.6, inp: press('attack', [0.2], 1.25) }), slam: () => ({ secs: 3.4, start(s) { s.people = [man({ x: 2330, max: 900, hp: 900 })]; }, inp: press('attack', [0.2], 1.75) }),
  hops: () => ({ secs: 2.2, start(s) { s.guards = [{ ...man({ x: 2160, max: 900, hp: 900 }), group: 'guard', kind: 'bill', mode: 'chase', aware: 100, wind: 0, rest: 0, open: 0, wear: 0, stagger: 0 }]; }, inp: (t) => ({ x: 0, y: t < 0.4 ? 0 : t < 1.2 ? 1 : -1, dodge: abs(t - 0.5) < 0.005 || abs(t - 1.3) < 0.005 }) }),
  gaits: () => ({ secs: 5, inp: (t) => (t < 0.4 ? {} : t < 1.6 ? { x: 1, y: 0 } : t < 2.8 ? RUN : t < 3.6 ? { x: 0, y: 1, run: true } : {}) }),
};
/* The first second at which something is so. */
const when = (o, is) => { let at = -1; play(o, (t, p, s) => { if (at < 0 && is(p, t, s)) at = t; }); return at; };

// ---- Filming it ---------------------------------------------------------------
const pale = (c, i) => { const n = PARTS[i] || '', l = c.map((v) => Math.pow(v, 0.72) * 1.6); if (/^(uarm|farm|hand|thigh|shin|meta|toe|delt)L/.test(n)) return [l[0] * 1.7 + 0.08, l[1] * 0.9, l[2] * 0.6]; if (/^(uarm|farm|hand|thigh|shin|meta|toe|delt)R/.test(n)) return [l[0] * 0.55, l[1] * 0.95, l[2] * 1.7 + 0.08]; return l; };
/* Keeps a picture at each of the given seconds. views: camera headings measured from the body (PI / 2 looks from its left), from the world with fix, or from the way he goes with way. */
function film(o, times, w) {
  const out = [], q = w || {}; let n = 0; play({ ...o, secs: max(...times) }, (t, p, s, others) => {
    others(); while (n < times.length && t >= times[n] - 1e-6) { n++; for (const a of q.views || [PI / 2]) out.push({ caps: (p.form === 'wolf' && p.state !== 'change' ? rods(F) : []).concat(G.list).map((c, i) => { const d = c.slice(); d[8] = pale(c[8], i); return d; }).concat(glass()), cam: { x: q.cx === undefined ? p.x : q.cx, y: p.y, z: q.z === undefined ? p.z : q.z, yaw: (q.fix !== undefined ? q.fix : q.way && p.speed > 40 ? Math.atan2(p.vy, p.vx) : p.heading) + a, tilt: q.tilt, v: q.v }, ground: q.ground, solid: q.solid, scale: q.scale }); }
  });
  return out;
}
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1 || 1));
/* A wall seen from the side: its face and its top, behind the body. */
const face = (wx, top) => { const c = [0.3, 0.27, 0.22], y = 2070, l = []; for (let h = 4; h < top - 6; h += 9) l.push([wx + 7, h, y, wx + 170, h, y, 5, 5, c, 0]); l.push([wx + 3, top - 3, y, wx + 170, top - 3, y, 3, 3, [0.55, 0.4, 0.2], 0]); l.push([wx + 2, 0, y, wx + 2, top - 2, y, 2, 2, [0.55, 0.4, 0.2], 0]); return l; };
module.exports = { WW, geo, sim, G, F, RIG, flat, play, film, range, fours, grab, blows, meal, whips, drags, resting, REST, man, dead, ACT, SWIPES, PH, REAL, when };

const what = process.argv[2]; if (require.main === module && what) {
  const E = { x: 1, y: 0 }, R = { x: 1, y: 0, run: true }, S = { x: 0.35, y: 0 }, wall = [{ x: 2300, y: 2000, hw: 120, hd: 300, top: 290, climb: true }], at = (t, a) => abs(t - a) < 0.005, four = (o) => ({ after: fours(), ...o }), ring = (v, w) => (t) => ({ x: cos(t * w) * v, y: sin(t * w) * v, run: v === 1 });
  const over = (o, n, a, b) => { const g = grab(o); return film(g, range(g.T1 + a, g.T1 + b, n), { cx: g.wx - 20, fix: 0, z: g.top - 75, v: 0.9, ground: 0, solid: face(g.wx, g.top), tilt: 0.001 }); };
  const hit = (list, o, w) => { const b = blows(list, o), T = []; for (const a of b.plan) { const [i, j, k] = a.T; for (const u of [i * 0.5, i, lerp(i, j, 0.33), lerp(i, j, 0.67), j, lerp(j, k, 0.35), lerp(j, k, 0.8), k + ((o || {}).gap === undefined ? 0.12 : 0)]) T.push(a.t0 + u); } return film(b, T, w); };
  const go = {
    stand: () => film(four({}), [1], { views: [PI / 2, 0, PI, PI * 0.8] }), idle: () => film(four({}), range(0.5, 11, 16)), walk: () => film(four({ inp: () => S }), range(1.5, 1.5 + 1.15, 12)), trot: () => film(four({ inp: () => E }), range(1, 1.55, 12)), gallop: () => film(four({ inp: () => R }), range(1.2, 1.2 + 0.35, 12)), front: () => film(four({ inp: () => S }), range(1.5, 2.6, 8), { views: [PI] }),
    start: () => film(four({ inp: () => R, after: ((f) => (p, t) => { f(p, t); p.sprint = sat(t / 0.5); })(fours()) }), range(0.03, 0.7, 12)), stop: () => film(four({ inp: (t) => (t < 1.2 ? R : {}) }), range(1.2, 2.3, 16)), stopf: () => film(four({ inp: (t) => (t < 1.2 ? R : {}) }), range(1.25, 1.9, 8), { views: [PI * 0.8] }),
    turn: () => film(four({ inp: (t) => (t < 1.1 ? R : { x: 0, y: 1, run: true }) }), range(1.1, 1.65, 8), { views: [PI, PI * 0.5] }), circle: () => film(four({ inp: ring(1, 2.4) }), range(2, 2.4, 6), { views: [PI, PI * 0.5], tilt: 0.4 }), circlew: () => film(four({ inp: ring(0.6, 2.4) }), range(2, 2.7, 6), { views: [PI, PI * 0.5], tilt: 0.7 }), back: () => film(four({ inp: (t) => (t < 1.1 ? R : { x: -1, y: 0, run: true }) }), range(1.1, 2.0, 12), { fix: 0 }),
    rise: () => film({ after: fours((t) => t > 0.6) }, range(0.55, 1.3, 12)), down: () => film({ after: fours((t) => t < 0.8) }, range(0.75, 1.5, 12)), risew: () => film({ inp: () => E, after: fours((t) => t > 1 && t < 1.9) }, range(1, 2.6, 16)), upright: () => film({ inp: () => E, after: fours(() => true) }, range(1, 1.62, 8)), upstand: () => film({ after: fours(() => true) }, [1], { views: [PI / 2, 0, PI, PI * 0.8] }),
    coil: () => film(four({ inp: (t) => ({ jump: t > 0.2 && t < 1.2 }) }), range(0.2, 1.2, 8)), leap: () => film(four({ inp: (t) => ({ x: t > 0.7 ? 1 : 0, y: 0, jump: t < 1 }) }), [0.2, 0.5, 0.95, 1.02, 1.05, 1.1, 1.2, 1.4, 1.75, 2.1, 2.3, 2.45, 2.52, 2.56, 2.65, 2.9]), hop: () => film(four({ inp: (t) => ({ ...R, jump: t > 1 && t < 1.05 }) }), range(1, 1.8, 12)),
    edge: () => over({}, 20, -0.2, 1.3), edgehang: () => over({ hang: 1 }, 16, -0.05, 2.2), edgelow: () => over({ low: true, top: 56, wait: 0.7 }, 12, -0.08, 0.6), edgeback: () => { const g = grab({ hang: 1.6, along: true }); return film(g, range(g.T1 - 0.05, g.T1 + 2.2, 16), { fix: 0, views: [0.5], z: g.top - 75, v: 0.9 }); },
    climb: () => film(four({ parts: wall, inp: () => R }), range(0.6, 1.9, 12)), hang: () => { let up = 0; return film(four({ parts: wall, inp: (t, s) => { const p = s.player; if (p.state === 'hang') up = up || t; return p.state === 'hang' ? (t - up < 0.5 ? {} : t - up < 1.3 ? { x: 0, y: 1 } : E) : p.state === 'climb' && p.z > 215 ? { x: 0.35, y: 0 } : R; } }), range(1.7, 4.2, 16)); },
    claws: () => hit([['claw', 0], ['claw', 1], ['claw', 2]], { gap: 0.02 }, { views: [PI * 0.72] }), clawf: () => hit([['claw', 0], ['claw', 1], ['claw', 2]], { gap: 0.02 }, { views: [PI] }), power: () => film(blows(['slam'], { power: 0.39 }), range(0, 0.4, 8)), strafe: () => film({ rules: false, after(p) { p.low = 1; p.strafe = 1; p.vy = 90; p.speed = 90; p.y += 90 * DT; } }, range(1, 1.8, 8), { views: [PI] }),
    dodge: () => film(four({ inp: (t) => (t < 0.5 ? {} : { x: 0, y: 1, dodge: at(t, 0.5) }) }), range(0.5, 0.95, 8), { fix: 0, views: [0] }),
    change: () => film({ opt: { form: 'man' }, inp: (t) => ({ change: at(t, 0.3) }), after: fours() }, range(0.3, 2.2, 12)), man: () => film({ opt: { form: 'man' }, inp: (t) => (t < 1.2 ? E : R) }, [...range(1, 1.2, 3), ...range(1.8, 2.2, 5)]), crouch: () => film(four({ inp: (t) => ({ drop: true, x: t > 0.6 ? 1 : 0, y: 0 }) }), range(0.5, 1.6, 8)),
    eat: () => film(four({ start(s) { s.people = [dead({ x: 2030 })]; }, inp: () => ({ use: true }) }), range(0.05, 1.8, 24)), eatf: () => film(four({ start(s) { s.people = [dead({ x: 2030 })]; }, inp: () => ({ use: true }) }), range(0.05, 1.8, 24), { views: [PI * 0.8] }), carry: () => film(blows([], { hold: true, foe: man() }), [0.4], { views: [PI / 2, PI, PI * 0.75] }),
  };
  // each swipe on a row of its own: gathered, thrown, across, landed, and the trail going
  const row = (o, w) => { const b = blows(SWIPES, { gap: 0.3, ...o }), T = []; for (const a of b.plan) { const [i, j] = a.T; for (const u of [i * 0.6, i + 0.017, lerp(i, j, 0.5), j - 0.005, j + 0.035, j + 0.085]) T.push(a.t0 + u); } return film(b, T, w); }, OWN = { views: [0], tilt: 0.3, v: 0.72 };
  Object.assign(go, {
    v_side: () => row({}, { views: [PI * 0.62] }), v_own: () => row({}, OWN), v_front: () => row({}, { views: [PI * 0.86] }), v_trot: () => row({ pace: 170 }, { views: [PI * 0.62] }), v_run: () => row({ pace: 420 }, { views: [PI * 0.62] }), v_runown: () => row({ pace: 420 }, OWN), v_foe: () => row({ foe: man({ x: 2060, max: 900, hp: 900 }) }, { views: [PI * 0.62] }),
    m_person: () => film(meal(3.3), range(0.42, 3.7, 32)), m_front: () => film(meal(3.3), range(0.42, 3.7, 32), { views: [PI * 0.8] }), m_animal: () => film(meal(2.2, { who: 'animal' }), range(0.42, 2.8, 16)), m_boss: () => film(meal(5.5, { who: 'boss' }), range(0.42, 5.9, 32)), m_own: () => film(meal(3.3), range(0.42, 3.7, 32), OWN),
    w_side: () => film(whips(3, 0.46), range(0.85, 2.6, 28), { views: [PI * 0.7] }), w_own: () => film(whips(3, 0.46), range(0.9, 2.3, 20), OWN), d_side: () => film(drags(), range(0.2, 4.9, 24), { fix: 0 }), d_own: () => film(drags(), range(0.2, 4.9, 24), { fix: 0, views: [-0.5], tilt: 0.45, v: 0.7 }),
    c_run: () => film(four({ inp: (t) => ({ ...R, jump: t > 1.2 && t < 2.3 }) }), range(1.2, 2.6, 20)), c_trot: () => film(four({ inp: (t) => ({ ...E, jump: t > 1.2 && t < 2.3 }) }), range(1.2, 2.6, 20)), c_stand: () => film(four({ inp: (t) => ({ jump: t > 0.3 && t < 1.6 }) }), range(0.3, 1.75, 16)), c_own: () => film(four({ inp: (t) => ({ jump: t > 0.3 && t < 1.6 }) }), range(0.3, 1.75, 12), OWN), c_man: () => film({ opt: { form: 'man' }, inp: (t) => ({ jump: t > 0.3 && t < 1.2, x: t > 1.1 ? 1 : 0, y: 0 }) }, [...range(0.3, 1.2, 6), ...range(1.22, 2.1, 10)]), c_manrun: () => film({ opt: { form: 'man' }, inp: (t) => ({ ...R, jump: t > 0.8 && t < 1.5 }) }, range(0.8, 2.3, 16)),
  });
  // weight, and the slide round a corner: g for on wet ground. Each from the side and, with an o behind the name, from behind as in play
  const wet = (k) => (s) => { s.night = Object.assign(s.night || {}, { weather: { wet: k } }); }, hair = (k, a) => ({ secs: 4, start: wet(k), inp: (t) => (t < 1.5 ? R : { x: cos(a), y: sin(a), run: true }) }), until = (v) => (t) => (t < 1.5 ? v : {}), pair = (name, o, T, w) => { go['h_' + name] = () => film(o(), T, w); go['h_' + name + 'o'] = () => film(o(), T, { way: true, ...OWN }); };
  pair('start', () => ({ inp: (t) => (t < 0.2 ? {} : R) }), [...range(0.2, 0.55, 12), ...range(0.6, 1.1, 6)]); pair('go', () => ({ inp: (t) => (t < 0.2 ? {} : R) }), range(0.5, 0.85, 12)); pair('walkstart', () => ({ inp: (t) => (t < 0.2 ? {} : S) }), range(0.2, 0.9, 12)); pair('stop', () => ({ inp: until(R) }), range(1.5, 2.7, 16)); pair('trotstop', () => ({ inp: until(E) }), range(1.5, 2, 12)); pair('hair', () => hair(0, 3), [...range(1.5, 1.95, 12), ...range(2, 2.75, 12)], { way: true }); pair('hairi', () => hair(0, 3), [...range(1.5, 1.95, 12), ...range(2, 2.75, 12)], { way: true, views: [-PI / 2] }); pair('hairg', () => hair(1, 3), [...range(1.5, 1.95, 12), ...range(2, 2.9, 12)], { way: true }); pair('corner', () => hair(0, PI / 2), range(1.5, 2.6, 20), { way: true });
  pair('man', () => ({ opt: { form: 'man' }, inp: (t) => (t < 0.2 ? {} : t < 1.4 ? R : {}) }), [...range(0.2, 0.8, 8), ...range(1.4, 2.0, 8)]); pair('manturn', () => ({ opt: { form: 'man' }, inp: (t) => (t < 1.4 ? R : { x: -1, y: 0.1, run: true }) }), range(1.4, 2.3, 12), { fix: 0 });
  /* One resting act by its name, forced. */
  const idle = (name, n, w) => { const T = when(resting(name), () => RIG.doing); return film(resting(name), range(T, T + 4.6, n || 20), w); }; for (const k of REST) { go['i_' + k] = () => idle(k); go['i_' + k + 'f'] = () => idle(k, 20, { views: [PI * 0.78] }); }
  const side = (o, a, n, wx, top) => film(o, a, { cx: wx - 20, fix: 0, z: top - 75, v: 0.9, ground: 0, solid: face(wx, top), tilt: 0.001 }), pulls = (p) => p.state === 'pull';
  Object.assign(go, {
    r_wall: () => { const t = when(REAL.wall(), pulls); return side(REAL.wall(), range(t - 0.2, t + 1.2, 20), 20, 2180, 290); }, r_leap: () => { const t = when(REAL.leap(), pulls); return side(REAL.leap(), range(t - 0.25, t + 1.15, 20), 20, 2180, 352); },
    r_fence: () => { const t = when(REAL.fence(), pulls); return film(REAL.fence(), range(t - 0.1, t + 0.5, 12), { fix: 0 }); }, r_fencetrot: () => { const t = when(REAL.fencetrot(), pulls); return film(REAL.fencetrot(), range(t - 0.1, t + 0.7, 12), { fix: 0 }); }, r_hang: () => { const t = when(REAL.hang(), (p) => p.state === 'hang'); return film(REAL.hang(), range(t - 0.2, t + 2.4, 20), { fix: 0, views: [0.6] }); },
    r_pounce: () => film(REAL.pounce(), range(0.8, 1.7, 12)), r_drop: () => film(REAL.drop(), range(0.05, 1.2, 12)), r_back: () => film(REAL.back(), range(0.3, 1.0, 12), { fix: 0 }), r_downed: () => film(REAL.downed(), range(1.4, 2.3, 16)), r_shred: () => film(REAL.shred(), range(1.0, 2.2, 16)), r_reap: () => film(REAL.reap(), range(0.98, 2.1, 16), { fix: 0 }), r_uproot: () => film(REAL.uproot(), range(1.0, 2.5, 16)), r_shake: () => film(REAL.shake(), range(0.45, 1.75, 16), { views: [PI * 0.75] }), r_throw: () => film(REAL.throw(), range(0.95, 1.75, 12), { views: [PI * 0.75] }), r_carry: () => film(REAL.carry(), range(0.9, 2.0, 12)),
    r_climb: () => film(REAL.wall(), range(1.0, 1.7, 12), { fix: 0 }), r_chomp: () => film(REAL.chomp(), range(0.32, 1.6, 20)), r_chompf: () => film(REAL.chomp(), range(0.32, 1.6, 20), { views: [PI * 0.8] }), r_meal: () => film(REAL.chomp(), range(1.5, 3.2, 20)), r_claws: () => film(REAL.claws(), range(0.3, 1.25, 20), { views: [PI * 0.62] }), r_clawsf: () => film(REAL.claws(), range(0.3, 1.25, 20), { views: [PI * 0.9] }),
    r_lunge: () => film(REAL.lunge(), range(0.5, 1.7, 16)), r_spin: () => film(REAL.spin(), range(1.0, 2.2, 16)), r_slam: () => film(REAL.slam(), range(1.3, 3.1, 20)), r_hops: () => film(REAL.hops(), range(0.45, 1.75, 16), { views: [PI] }), r_gaits: () => film(REAL.gaits(), range(0.4, 4.6, 24)),
  });
  for (const k in ACT) if (k !== 'claw' && k !== 'claw2') go[k] = () => hit([k], /lunge|bite|pounce/.test(k) ? { foe: man({ x: k === 'bite' ? 2045 : 2110 }) } : /shake|throw/.test(k) ? { foe: man(), hold: true } : k === 'drop' ? { foe: man({ x: 2030, mode: 'down' }) } : {}); for (const k of ['spin', 'shake', 'reap', 'throw', 'shred', 'uproot', 'back']) go[k + 'f'] = () => hit([k], /shake|throw/.test(k) ? { foe: man(), hold: true } : {}, { views: [PI] });
  for (const [a, b] of [['hopleft', [-1, 0]], ['hopright', [1, 0]], ['hopback', [0, -1]], ['hopahead', [0, 1]]]) go[a] = () => film({ rules: false, after(p, t) { p.low = 1; const u = t - 0.4, on = u >= 0 && u < 0.3; p.state = on ? 'dodge' : 'free'; p.t = max(0, u); p.hop = on ? { side: b[0], ahead: b[1], n: 1 } : null; p.speed = on ? 560 : 0; p.vx = b[1] * p.speed; p.vy = b[0] * p.speed; p.x += p.vx * DT; p.y += p.vy * DT; } }, range(0.4, 0.95, 8), { views: b[0] ? [PI] : [PI / 2] });
  require('fs').mkdirSync(dir, { recursive: true }); for (const w of what === 'all' ? Object.keys(go) : what.split(',')) { const fr = go[w](); shot(fr, dir + 'f_' + w + '.png', { cols: +(process.argv[3] || 4), w: 300, h: 230, scale: +(process.argv[4] || 1.9) }); }
}
