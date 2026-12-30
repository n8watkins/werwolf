/* The state of a game and the order things happen in, 60 times a second. The state is plain data and can be saved.
 * Every other rules file adds { init(s), step(s, inp) } to WW.mod; night.js also has late(s, inp), after all the others. Nothing here draws. */
(function (root) {
  const WW = (root.WW = root.WW || {}), C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap, dist } = WW.m, DT = WW.DT, { cos, sin, atan2, hypot, abs, max, min, exp } = Math;
  WW.mod = WW.mod || {};
  /* LANE: what runs while s.lane is set (lane.js). The rest of the town stands still. */
  const ORDER = ['night', 'body', 'fight', 'moves', 'crowd', 'guards', 'boss', 'animals', 'tempt', 'lead', 'scent', 'aloud'], LANE = ['lane', 'body', 'fight', 'moves'], VERSION = 19;
  const emit = (s, k, o) => { s.fx.push(Object.assign({ k }, o)); };

  function newGame(seed, opt) {
    const o = opt || {}, W = geo.world, S = W.spots[o.at] || W.spots.start, s = {
      v: VERSION, seed, rng: (seed * 2654435761) >>> 0 || 1, time: 0, frame: 0, next: 1, mode: o.mode || 'night', night: { t: 0, length: C.night.length, n: o.night || 1 }, over: null, fx: [], noises: [], routes: 0, story: null, /* which part of the story is played, story.js */
      dead: [], saw: [], /* who died tonight, and who has seen the wolf */ before: o.before || [], /* the dead of the nights before, each with its night, story.js */ lost: o.lost || 0, /* how many people he has eaten from, in all his nights: each takes a piece of what he knows of his son */ had: o.growth || 0, /* the strength he had won when this night began (growth points): a night he does not live through gives him no more than that */ voice: o.voice || null, /* what the wolf says to him, tempt.js */ lead: o.lead || null, /* the one he follows, lead.js */ instincts: o.instincts || null, /* what he has learnt and what is closed, instincts.js */ nags: o.nags || [], /* horses that died last night, with their carts, crowd.js */ people: [], guards: [], bosses: [], carts: [], animals: [], said: [], stains: [], prev: {},
      player: { x: S.x, y: S.y, z: 0, px: S.x, py: S.y, pz: 0, vx: 0, vy: 0, vz: 0, heading: S.a || 0, form: o.form || 'man', change: 0, r: C.man.r, tall: C.man.tall, low: 0, speed: 0, turn: 0, brake: 0, ground: true, on: 0, state: 'free', t: 0, climb: null, stamina: 100, wait: 0, tired: false, charge: 0, hp: C.man.hp, hurt: 0, stun: 0, safe: 0, attack: null, combo: 0, comboT: 0, buffer: 0, eat: null, hunger: o.hunger === undefined ? C.hunger.start : o.hunger, starve: 0, raw: 0, heart: 0, growth: o.growth || 0, might: o.might === undefined ? WW.mightOf(o.growth || 0) : o.might, monster: o.monster ? 1 : 0, build: o.build || null, /* only in a free hunt: how many talents of each path he has */ hidden: false, dogs: o.dogs > 0 ? +o.dogs : 0, seen: 0, wet: false, airFrom: 0, coyote: 0, crouch: 0 },
    };
    if (s.player.form === 'wolf') WW.become(s, 'wolf');
    for (const k of ORDER) if (WW.mod[k] && WW.mod[k].init) WW.mod[k].init(s); if (WW.village) WW.village(s); s.people = s.people.filter((o) => !o.wild || !s.before.some((q) => q.look === o.look)); /* those out in the wood have no names: one knows them by their faces */ return s;
  }
  /* Changing keeps the share of health you had: a wounded wolf is a wounded man. */
  WW.become = (s, form) => { const p = s.player, w = form === 'wolf', part = p.form0 ? min(1, p.hp / WW.maxHp(p)) : 1; p.form = form; p.change = w ? 1 : 0; p.r = w ? C.wolf.r : C.man.r; p.tall = w ? C.wolf.tall : C.man.tall; const m = WW.maxHp(p); p.hp = p.form0 === form ? min(p.hp, m) : max(1, m * part); p.form0 = form; };
  /* Which of the four steps so many growth points are. */
  WW.mightOf = (growth) => { let k = 0; C.wolf.grow.forEach((at, i) => { if (growth > at - 1e-6) k = i; }); return k; };
  /* How strong he is now: every number of C.wolf, and those of his step (C.steps). How fast, how high, how far and how long he can is asked here and nowhere else. */
  const STEPS = [0, 1, 2, 3].map((i) => { const o = Object.assign({}, C.wolf); for (const k in C.steps) o[k] = C.steps[k][i]; return o; }), MONSTER = Object.assign({}, STEPS[3], C.monster); /* and in a free hunt, by how many of the hunter's four he has */ HUNTER = [0, 1, 2, 3, 4].map((n) => { const o = Object.assign({}, C.wolf), at = (n / 4) * 3, i = min(2, Math.floor(at)); for (const k in C.steps) o[k] = C.steps[k][i] + (C.steps[k][i + 1] - C.steps[k][i]) * (at - i); return o; });
  WW.strength = (p) => (p.monster ? MONSTER : p.build ? HUNTER[p.build[1]] : STEPS[p.might]);
  /* From how far off he is seen and heard, as a share of the usual. */
  WW.shade = (p) => (p.build && p.form === 'wolf' ? 1 - (1 - C.build.shade) * p.build[2] / 4 : 1);
  WW.maxHp = (p) => (p.form !== 'wolf' ? C.man.hp : p.build ? C.wolf.hp[0] + (C.wolf.hp[3] - C.wolf.hp[0]) * p.build[0] / 4 : C.wolf.hp[p.might]);

  /* inp: x, y (where to go, world axes, length 0 to 1), run, jump, drop, use (held), attack, heavy, dodge, change (just pressed), aim (heading of the camera). */
  function step(s, inp) {
    s.fx.length = 0; s.routes = 2; s.frame++; s.time += DT; if (s.over) { s.over.t += DT; if (WW.hunt && s.sense && s.sense.k > 0) WW.hunt.step(s); /* it goes out, and the morning is seen as it is */ return; } if (s.story && s.story.end) return;
    for (const l of [[s.player], s.people, s.guards, s.bosses, s.animals]) for (const o of l) { o.px = o.x; o.py = o.y; o.pz = o.z; }
    for (const c of s.carts) { c.px = c.x; c.py = c.y; c.pa = c.a; }
    const i = Object.assign({ x: 0, y: 0 }, inp), m = hypot(i.x, i.y); if (m > 1) { i.x /= m; i.y /= m; }
    s.noises = s.noises.filter((n) => (n.t -= DT) > 0); s.said = s.said.filter((n) => (n.t -= DT) > 0); s.stains = s.stains.filter((n) => (n.t -= DT) > 0);
    if (s.town && geo.moving.town && geo.moving.town !== s.carts && WW.mod.crowd && WW.mod.crowd.parts) WW.mod.crowd.parts(s); // another game was played in between: what drives about is in geo, not in s, and a copy of a game has to go on like the game itself
    for (const k of s.lane ? LANE : s.story ? WW.story.runs(s, ORDER) : ORDER) if (WW.mod[k]) { WW.mod[k].step(s, i); if (k === 'lane' && WW.mod.crowd && WW.mod.crowd.parts) WW.mod.crowd.parts(s); } // his carriage is solid where it stands now, and nothing is where no cart is any more
    if (s.lane) s.tip = null; const last = WW.mod[s.lane ? 'lane' : s.story ? 'story' : 'night']; if (last && last.late) last.late(s, i); if (s.lane && s.over && WW.sum) WW.sum(s); /* in the lane only lane.js says what to press */ const k = inp || i; s.prev = { jump: !!k.jump, use: !!k.use, any: !!(k.x || k.y || k.run || k.jump || k.use || k.drop || k.attack || k.heavy || k.dodge || k.change || k.stance || k.howl || k.rush || k.claw) }; // what your fingers hold, not what the rules made of it
  }
  /* A sound others may hear. Kinds: step, land, crash, scream, howl, fight, shout. */
  const noise = (s, x, y, r, kind, by) => { if (by === 'player' && (kind === 'step' || kind === 'land')) r *= WW.shade(s.player); s.noises.push({ x, y, r, kind, by, t: 0.1 }); };
  /* Somebody says something over their head. */
  const say = (s, who, text, t) => { s.said = s.said.filter((q) => q.id !== who.id); s.said.push({ id: who.id, text, t: t || 2.2 }); };
  /* Who that is, for the morning: his name if he has one, and what he is. */
  const TRADE = { clerk: 'a clerk', porter: 'a porter', carter: 'a carter', smith: 'a smith', monk: 'a monk', beggar: 'a beggar', drunk: 'a drunk', baker: 'a baker', fishwife: 'a fishwife', merchant: 'a merchant', wife: 'a goodwife', burner: 'a charcoal burner', poacher: 'a poacher' };
  const WATCH = { bill: 'a man of the watch', bow: 'a crossbowman of the watch', captain: 'a captain of the watch', lantern: 'a lantern bearer of the watch' };
  function who(o) { if (o.group === 'boss') { const [name, what] = o.name.split(', '); return { id: o.id, name, what: what || '' }; } return { id: o.id, name: o.name || '', what: o.group === 'guard' ? WATCH[o.kind] : o.job === 'watch' ? 'a night watchman' : TRADE[o.kind] || 'one of the townspeople' }; }
  /* Can `o` see the player? 0 no, up to 1 plainly. */
  function sight(s, o, range, half) {
    const p = s.player, dx = p.x - o.x, dy = p.y - o.y, d = hypot(dx, dy, (p.z - o.z) * 0.7); if (d > range || p.hidden) return 0; const near = d < 70, off = abs(wrap(atan2(dy, dx) - o.heading)); if (!near && off > half) return 0;
    if (!geo.sees(o.x, o.y, o.z + 62, p.x, p.y, p.z + (p.low ? 30 : 58))) return 0; return clamp(1.15 - d / range, 0.12, 1) * (off > half * 0.6 ? 0.6 : 1);
  }

  /* What a rule is worth: yes if he has learnt that instinct (instincts.js), no if not. The numbers are in C.instincts. */
  WW.knack = (s, id, yes, no) => (s.instincts && s.instincts.has.includes(id) ? yes : no);
  /* Is he running? Whoever asks, asks here. The wolf's trot and the pace at which he fights do not count, nor does a man's hurry; a sprint does at every step of strength, also when he is out of breath, and so does a leap. What is a run for a weak wolf is less than one for a strong wolf. */
  WW.running = (p) => p.speed > (p.form === 'wolf' ? WW.strength(p).tired - 10 : 230);

  // ---- Walking for everybody who is not you ------------------------------------
  /* Moves o toward a point. Far from the player it takes the short way out and ignores small obstacles. Returns the distance left. */
  function walk(s, o, x, y, speed, dt, turn) {
    const dx = x - o.x, dy = y - o.y, d = hypot(dx, dy); o.speed = d > 4 ? speed : 0; if (d < 4) return d; const want = atan2(dy, dx), a = wrap(want - o.heading), k = (turn || 7) * dt; o.heading = wrap(o.heading + clamp(a, -k, k));
    const v = min(speed * max(0.15, cos(min(abs(a), 1.5))), d / dt); o.x += cos(o.heading) * v * dt; o.y += sin(o.heading) * v * dt; settle(s, o); return d;
  }
  /* Where his feet are. Far from the player nobody is pushed out of walls; there geo.level names the floor, by his own height or that of the next point of his way, whichever is higher. */
  function settle(s, o) { const p = s.player; if (abs(o.x - p.x) + abs(o.y - p.y) < 2600) { const q = geo.push(o.x, o.y, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; o.z = geo.floorAt(o.x, o.y, o.z); } else { const q = o.path, t = q && q.l && q.l[q.i]; o.z = geo.level(o.x, o.y, max(o.z, (t && t[2]) || 0)); } }
  /* Follows a found way to a point. Returns true when there, null when there is none. z: how high the point is, or undefined for the street. */
  function go(s, o, x, y, speed, dt, near, z) {
    if (hypot(x - o.x, y - o.y) < (near || 24) && (z === undefined || abs(z - o.z) < 60)) { o.path = null; o.speed = 0; return true; }
    if (!o.path || hypot(o.path.x - x, o.path.y - y) > 90 || abs((o.path.z || 0) - (z || 0)) > 40) { if (geo.walkable(o.x, o.y, x, y, o.z, z)) o.path = { x, y, z: z || 0, i: 0, l: [[x, y, z || 0]] }; else { if (s.routes <= 0) { if (!o.path) { o.speed = 0; return false; } } else { s.routes--; const l = geo.route(o.x, o.y, x, y, 9000, o.z, z); if (!l) return null; o.path = { x, y, z: z || 0, i: 0, l }; } } }
    const q = o.path, t = q.l[q.i], left = walk(s, o, t[0], t[1], speed, dt); if (q.i < q.l.length - 1) { if (left < 26) q.i++; return false; } if (hypot(t[0] - o.x, t[1] - o.y) < (near || 24)) { o.path = null; return true; } return false;
  }
  /* How often somebody this far away is moved: [move now?, seconds to move by]. */
  function pace(s, o, i) { const d = max(abs(o.x - s.player.x), abs(o.y - s.player.y)), n = d < 1500 ? 1 : d < 3200 ? 4 : 12; return (s.frame + i) % n === 0 ? n * DT : 0; }

  WW.sim = { DT, VERSION, newGame, step, emit, noise, say, who, sight, walk, go, settle, pace };
})(typeof globalThis !== 'undefined' ? globalThis : window);
