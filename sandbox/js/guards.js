/* The watch: what each guard knows, how they look for you, and how they fight. o.aware runs from 0 to 100 and is the bar over the head.
 * o.last {x, y, z, vx, vy, t} is where he thinks you are. He learns it with his own eyes and ears, from a shout, or from a man he meets. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sign, sqrt, PI } = Math, K = C.guard, { emit, noise, say, walk, settle, pace } = WW.sim;
  /* The numbers of this file. 40 units are a metre. */
  const N = {
    fill: 240, dark: 0.45, still: 0.7, run: 1.5, crouch: 0.5, high: 0.4, crowd: 0.3, // how fast the bar fills, and what slows it
    lose: 2.2, hurry: 0.62,          // seconds without seeing you before a chase becomes a search, and the pace of a search
    ring: 165, gap: 0.28, blows: 2,   // how far the waiting ones circle, time between two blows, and how many may strike at once
    stone: 470, shot: 680,           // how far they throw and shoot
    trouble: 60, alarm: 38, wave: 12, waves: 3, // when the bell is rung, for how long, and how often it brings three more
    calm: 1.6,                       // how fast the town forgets
  };
  /* wind: the time you have to see a blow coming. block: how often it is parried from the front. wear: what a parry costs, out of 100. */
  const KIND = (WW.GUARD = {
    bill: { hp: 1.2, dmg: 19, wind: 0.55, rest: 0.7, reach: 74, block: 0.5, wear: 40 },
    bow: { hp: 0.8, dmg: 16, wind: 0.95, rest: 2.0, reach: 46, block: 0, wear: 100 },
    captain: { hp: 1.8, dmg: 23, wind: 0.5, rest: 0.7, reach: 66, block: 0.85, wear: 26 },
    lantern: { hp: 0.8, dmg: 11, wind: 0.6, rest: 1.4, reach: 50, block: 0.2, wear: 60 },
  });
  const W = {
    see: ['Who goes there?', 'What was that?', 'Something moved.'], got: ['There! The beast!', 'Wolf! To me!', 'Kill it!'], man: ['Halt! It is past curfew.', 'You there! Slow down.'],
    lost: ['Where did it go?', 'I don’t see it any more.', 'It was right here.'], lostUp: ['It went over the roof!', 'It’s on the tiles somewhere!'], quit: ['Gone. Back to it.', 'Must have been a dog.', 'I’m not paid enough.', 'It’s far away by now.'],
    up: ['Up on the roof!', 'It climbs! Get round the house!', 'Stones! Bring it down!'], stair: ['The stairs! Up the wall!'], wall: ['It’s on the wall!', 'Up on the wall!'], ask: ['Did you see it?', 'Which way?'], yes: ['That way!', 'It went down there!'], yesUp: ['Up on the roof!', 'Over the tiles!'], no: ['No. Nothing.', 'Not a hair of it.'],
    hay: ['Check the hay.', 'In the hay?'], stall: ['Behind the stall?'], alley: ['Nothing down here.', 'Not this way.'], roof: ['Watch the roofs.', 'Anything up there?'], found: ['Got you! In here!'], body: ['Murder!', 'God. Look at this.', 'It has killed again!'],
    round: ['Round it! Don’t let it through!'], now: ['Together! Now!'], split: ['Split up! Alleys and roofs!'], alarm: ['Ring the bell!', 'Sound the alarm!'], open: ['Agh!'],
  };
  const pick = (s, l) => l[(WW.rnd(s) * l.length) | 0], hot = (o) => o.mode === 'chase' || o.mode === 'attack', pack = [], seek = [];
  let crowd = 0, stairs = null, stairsOf = null;
  const watch = (s) => s.watch || (s.watch = { trouble: 0, alarm: 0, wave: 0, waves: 0, talk: 0, blows: 0, gap: 0, order: 0, gave: 0, on: '', x: 0, y: 0, z: 0 });
  /* One of them speaks at a time, unless it matters. */
  function talk(s, o, l, now) { const w = watch(s); if (!now && s.time < w.talk) return; w.talk = s.time + 1.1; say(s, o, pick(s, l), 2.4); }
  function mark(o, x, y, z, vx, vy, t) { const l = o.last || (o.last = { x: 0, y: 0, z: 0, vx: 0, vy: 0, t: 0 }); l.x = x; l.y = y; l.z = z; l.vx = vx; l.vy = vy; l.t = t; }
  /* What one man knows, another now knows too, if it is newer. */
  function tell(o, q) { if (!q.last || (o.last && o.last.t >= q.last.t - 0.2)) return false; const l = q.last; mark(o, l.x, l.y, l.z, l.vx, l.vy, l.t); return true; }
  const face = (o, a, k) => { o.heading = wrap(o.heading + clamp(wrap(a - o.heading), -k, k)); };
  WW.trouble = (s, n) => { const w = watch(s); w.trouble = min(100, w.trouble + n); };

  // ---- Who they are and where they stand ----------------------------------------
  function recruit(s, kind, x, y, a) { const B = KIND[kind], hp = K.hp * B.hp; return { id: s.next++, group: 'guard', kind, look: (WW.rnd(s) * 1e6) | 0, r: 11, tall: 70, heading: a, hp, max: hp, mode: 'patrol', t: 0, speed: 0, aware: 0, wind: 0, rest: 0, open: 0, wear: 0, last: null, to: 0, x, y, z: 0, px: x, py: y, pz: 0, d: 9e3 }; }
  const kindOf = (i) => (i % 5 === 4 ? 'bow' : i % 12 === 3 ? 'captain' : i % 6 === 1 ? 'lantern' : 'bill');
  function init(s) {
    watch(s); const w = geo.world, g = w.streets, S = w.spots, posts = [S.gate, S.north, S.market, S.church, S.keep, S.hall].filter(Boolean); if (!g.nodes.length) return;
    for (let i = 0; i < K.count; i++) spread(s, g, posts, i);
  }
  function spread(s, g, posts, i) {
    let to = (WW.rnd(s) * 42) | 0, n = i < 12 && posts.length ? posts[i % posts.length] : g.nodes[to % g.nodes.length], stand = i < 12; const a = WW.rnd(s) * 6;
    if (hypot(n.x - s.player.x, n.y - s.player.y) < 900 && g.nodes.length > 38) { to = 29 + (i % 9); n = g.nodes[to]; stand = false; }
    const o = recruit(s, kindOf(i), n.x + cos(a) * 60, n.y + sin(a) * 60, a); o.to = to; if (stand) { o.mode = 'post'; o.post = [o.x, o.y, a]; } s.guards.push(o); return o;
  }

  // ---- Seeing and hearing -------------------------------------------------------
  /* How well lit you are, 0.45 in the dark to 1. A lantern bearer who turns to you lights you up for everybody. */
  function light(s, p) {
    if (s.mode === 'day') return 1; let l = N.dark; for (const q of geo.world.lamps) { const d = hypot(q.x - p.x, q.y - p.y); if (d < q.r) l = max(l, N.dark + 0.85 * (1 - d / q.r)); }
    if (p.z < 160) for (const o of s.guards) if (o.kind === 'lantern' && o.hp > 0 && o.d < 520 && o.mode !== 'down' && abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < 0.8) return 1; return min(1, l);
  }
  /* How plainly he sees you now: 0 not at all, 1 right in front of him. */
  function notice(s, o, p) {
    const d = o.d, h = hot(o), known = o.knows > s.time; if (p.form !== 'wolf' && !known) return 0; if (p.hidden && !(o.found > s.time) && !(h && d < 60)) return 0;
    const range = (s.mode === 'day' ? K.day : K.night) * (h ? 1.25 : 1) * (o.kind === 'lantern' ? 1.15 : 1), dz = p.z - o.z; if (hypot(d, dz * 0.7) > range) return 0;
    if (p.form !== 'wolf' && crowd >= 4 && d > 150) return 0; // one man among many
    const off = abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)); if (d > 70 && off > (h || o.mode === 'search' ? 1.5 : K.half)) return 0; if (!h && off > 1.7 && p.crouch > 0.5) return 0; // crouched behind his back
    if (!geo.sees(o.x, o.y, o.z + 62, p.x, p.y, p.z + (p.low || p.crouch > 0.5 ? 28 : 58))) return 0; let v = clamp(1 - d / range, 0.07, 1) ** 1.2; if (off > 1.7 && !h && !WW.running(p)) v *= 0.25; else if (off > K.half * 0.6) v *= 0.6; // behind him he only senses you
    if (dz > 80 && !h) v *= o.gaze || (o.last && o.last.z > 60 && o.mode === 'search') ? 0.9 : N.high; return v; // nobody looks up without a reason
  }
  function fill(s, o, p, v, dt) { const busy = p.eat || p.attack || p.hold; let k = N.fill * v * (p.lit || 1) * (o.d < 120 ? 2.5 : 1); k *= busy ? 1.4 : WW.running(p) ? N.run : p.speed < 20 ? N.still : 1; if (p.crouch > 0.5 || p.state === 'hang') k *= N.crouch; if (p.form !== 'wolf' && crowd >= 2) k *= N.crowd; if (s.watch.alarm > 0) k *= 1.25; o.aware = min(100, o.aware + k * dt); }
  const LOUD = { step: 0, land: 36, crash: 40, howl: 50, fight: 62, scream: 58 };
  function hear(s, o, p, dt) {
    for (const n of s.noises) {
      if (n.by === o.id) continue; const e = hypot(n.x - o.x, n.y - o.y), mine = n.by === 'player'; if (e > n.r * (mine && p.z > 120 ? 0.55 : 1)) continue;
      if (n.kind === 'shout') { const q = s.guards.find((g) => g.id === n.by); if (!q) { if (!hot(o)) { mark(o, n.x, n.y, 0, 0, 0, s.time); o.aware = max(o.aware, 88); if (o.mode !== 'search') begin(s, o, 1); } continue; } const news = tell(o, q); if (!hot(o) && (news || o.mode !== 'search')) { if (!o.last) mark(o, n.x, n.y, 0, 0, 0, s.time); o.aware = max(o.aware, 88); if (o.mode !== 'search' || news) begin(s, o, 1); } continue; }
      if (hot(o) || mine && p.form !== 'wolf' && n.kind !== 'howl') continue; if (n.kind === 'step') { o.aware = min(48, max(o.aware, o.aware + 75 * dt)); if (!o.last || o.mode !== 'search') mark(o, n.x, n.y, 0, 0, 0, s.time); continue; }
      const k = LOUD[n.kind] || 45, fresh = !o.last || s.time - o.last.t > 0.5; if (o.aware < k) o.aware = k; if (!fresh) continue; mark(o, n.x, n.y, mine ? p.z : 0, 0, 0, s.time); if (k > 55) begin(s, o, 1); else if (o.mode !== 'search' && o.mode !== 'wary') wary(s, o);
    }
  }
  /* A body in the street. Whoever finds it looks around. */
  function bodies(s, o) { for (const l of [s.people, s.guards]) for (const q of l) { if (q.hp > 0 || q.mode !== 'dead' || q.found || q.stash || abs(q.x - o.x) > 330 || abs(q.y - o.y) > 330 || !geo.sees(o.x, o.y, o.z + 62, q.x, q.y, (q.z || 0) + 14)) continue; if (abs(wrap(atan2(q.y - o.y, q.x - o.x) - o.heading)) > 1.3) continue; q.found = 1; if (hot(o)) continue; mark(o, q.x, q.y, 0, 0, 0, s.time); o.aware = max(o.aware, 72); begin(s, o, 1); talk(s, o, W.body, 1); WW.trouble(s, 9); emit(s, 'found', { x: q.x, y: q.y, z: 20, id: o.id }); noise(s, o.x, o.y, 380, 'shout', o.id); return; } }

  // ---- Getting about ------------------------------------------------------------
  /* Along a found way to a point. true: there. null: cannot. false: still going. */
  function way(s, o, x, y, speed, dt, near) {
    const r = near || 28; if (hypot(x - o.x, y - o.y) < r) { o.path = null; o.speed = 0; return true; } let q = o.path;
    if (!q || hypot(q.x - x, q.y - y) > 80) {
      if (geo.walkable(o.x, o.y, x, y)) q = o.path = { x, y, i: 0, l: [[x, y]] };
      else if (s.routes > 0 && !(o.wait > s.time)) { s.routes--; o.wait = s.time + 0.45; const l = geo.route(o.x, o.y, x, y, 4000); if (!l) { o.path = null; o.speed = 0; return null; } q = o.path = { x, y, i: l.length > 1 ? 1 : 0, l }; } else if (!q) { o.speed = 0; return false; }
    }
    const t = q.l[q.i], x0 = o.x, y0 = o.y, last = q.i === q.l.length - 1, d = walk(s, o, t[0], t[1], speed, dt, 8); if (!last && d < 28) q.i++;
    o.jam = hypot(o.x - x0, o.y - y0) < speed * dt * 0.2 ? (o.jam || 0) + dt : 0; if (o.jam > 0.9) { o.jam = 0; o.path = null; o.wait = 0; return null; }
    if (last && d < r) { o.path = null; if (hypot(x - o.x, y - o.y) < 260) return true; if (d < 5) return null; } return false;
  }
  /* A few steps any way he likes, with his eyes on you. */
  function strafe(s, o, x, y, speed, dt, p) {
    const dx = x - o.x, dy = y - o.y, d = hypot(dx, dy); if (d > 6) { const v = min(speed, d / dt); o.x += (dx / d) * v * dt; o.y += (dy / d) * v * dt; o.speed = v; } else o.speed = 0;
    for (const q of pack) if (q !== o) { const ex = o.x - q.x, ey = o.y - q.y, e = hypot(ex, ey); if (e < 40 && e > 0.1) { o.x += (ex / e) * (40 - e) * 0.2; o.y += (ey / e) * (40 - e) * 0.2; } } face(o, atan2(p.y - o.y, p.x - o.x), 9 * dt); settle(s, o);
  }
  /* The stairs up the town wall: foot, head, and the middle of the walk above. */
  function findStairs() {
    if (stairsOf === geo.world) return stairs; stairsOf = geo.world; stairs = []; const walls = geo.world.parts.filter((p) => p.kind === 'wall');
    for (const p of geo.world.parts) { if (p.kind !== 'stair') continue; const top = geo.at(p, 0, p.hd - 26); let b = null, bd = 90; for (const q of walls) { const f = geo.face(q, top[0], top[1]); if (f.d < bd) { bd = f.d; b = { q, f }; } } if (b) stairs.push({ foot: geo.at(p, 0, -p.hd - 34), low: geo.at(p, 0, -p.hd + 20), top, wall: [top[0] - b.f.nx * (b.f.d + b.q.hd), top[1] - b.f.ny * (b.f.d + b.q.hd)], z: b.q.top, a: b.q.a }); } return stairs;
  }
  /* Up the stairs, along the wall to you, and down again when there is nothing left to do up there. */
  function onWall(s, o, dt, p, v) {
    const U = o.up, S = findStairs()[U.n]; if (!S) { o.up = null; return; } const steps = [S.foot, S.low, S.top, S.wall];
    if (!U.down && U.i >= 3 && (o.lostT > 5 || p.z < S.z - 60)) { U.down = 1; U.i = o.z > S.z - 30 ? 3 : 1; } if (!U.down && U.i < 2 && p.z < 60 && v) { o.up = null; return; }
    if (U.i === 0) { const r = way(s, o, S.foot[0], S.foot[1], K.run, dt, 24); if (r === null) o.up = null; else if (r) { if (U.down) o.up = null; else U.i = 1; } return; }
    if (U.i < 4) { const t = steps[U.i]; if (walk(s, o, t[0], t[1], K.run * 0.7, dt, 12) < 14) { U.i += U.down ? -1 : 1; if (U.down && U.i === 0) o.up = null; } U.t = (U.t || 0) + dt; if (U.t > 14) o.up = null; return; }
    U.t = 0; if (U.down) { U.i = 3; return; } const c = cos(S.a), n = sin(S.a), k = (o.last.x - S.wall[0]) * c + (o.last.y - S.wall[1]) * n, tx = S.wall[0] + c * k, ty = S.wall[1] + n * k, d = hypot(tx - o.x, ty - o.y);
    if (o.d < KIND[o.kind].reach + p.r && abs(p.z - o.z) < 60 && v && o.rest <= 0 && s.watch.blows < N.blows) { start(s, o, 'stab'); return; } if (d > (v ? 50 : 20)) walk(s, o, tx, ty, K.run * 0.8, dt, 10); else { o.speed = 0; face(o, atan2(o.last.y - o.y, o.last.x - o.x), 6 * dt); }
  }

  // ---- What they do -------------------------------------------------------------
  function step(s) {
    const p = s.player, w = watch(s); pack.length = seek.length = 0; w.blows = 0;
    for (const o of s.guards) { o.d = hypot(p.x - o.x, p.y - o.y); if (o.hp <= 0 || o.mode === 'gone' || o.held || o.air) continue; if (hot(o)) { pack.push(o); if (o.mode === 'attack') w.blows++; } else if (o.mode === 'search') seek.push(o); }
    if (pack.length > 1) pack.sort((a, b) => a.d - b.d); if (s.frame % 6 === 0 || p.lit === undefined) p.lit = light(s, p);
    if (s.frame % 10 === 0) { crowd = 0; if (p.form !== 'wolf') for (const q of s.people) if (q.hp > 0 && q.mode !== 'in' && abs(q.x - p.x) < 150 && abs(q.y - p.y) < 150) crowd++; w.on = ''; if (pack.length && p.z > 60) { geo.floorAt(p.x, p.y, p.z + 3); w.on = geo.on ? geo.on.kind : ''; } }
    for (let i = 0; i < s.guards.length; i++) { const o = s.guards[i], dt = pace(s, o, i); if (dt) guard(s, o, dt, p, i); }
    const hunted = pack.length; if (hunted) { p.hunted = hunted; w.trouble = min(100, w.trouble + DT); } else { w.trouble = max(0, w.trouble - N.calm * DT); if (p.hunted && !seek.length) { p.hunted = 0; if (w.gave) { WW.points(s, 'lost', C.points.lost, p.x, p.y, p.z + 90, 'Lost them'); emit(s, 'lost'); } w.gave = 0; } }
    let a = 0; for (const o of s.guards) if (o.hp > 0 && o.aware > a) a = o.aware; p.seen = a; if (pack.length > 1) orders(s, w); alarm(s, w, p); flying(s, p);
    if (s.frame % 200 === 0) { s.guards = s.guards.filter((o) => o.mode !== 'gone' && !(o.mode === 'dead' && o.t > 80)); refill(s, p); }
  }
  function refill(s, p) { const g = geo.world.streets; if (!g.nodes.length || s.guards.length >= K.count * 0.7) return; for (let n = 0; n < 4; n++) { const o = spread(s, g, [], 12 + ((WW.rnd(s) * 30) | 0)); if (hypot(o.x - p.x, o.y - p.y) < 2200) s.guards.pop(); } }

  function guard(s, o, dt, p, i) {
    o.t += dt; if (o.mode === 'dead' || o.mode === 'gone' || o.air || o.held) return; o.rest = max(0, o.rest - dt); o.open = max(0, (o.open || 0) - dt); o.firm = max(0, (o.firm || 0) - dt); o.wear = max(0, (o.wear || 0) - 11 * dt);
    if (o.stagger > 0) { o.stagger -= dt; o.speed = 0; o.aware = 100; if (o.stagger > 0) return; const was = hot(o); if (!was) { o.mode = 'chase'; o.t = 0; o.lostT = 0; o.path = null; o.rest = max(o.rest, 0.35); if (o.d < 320 || !o.last) mark(o, p.x, p.y, p.z, 0, 0, s.time); if (o.d < 320) shout(s, o, p); } }
    const v = notice(s, o, p); o.see = v; if (v) { if (p.state === 'change' && p.to === 'man') o.knows = s.time + 30; if (!hot(o)) fill(s, o, p, v, dt); mark(o, p.x, p.y, p.z, p.vx, p.vy, s.time); }
    else if (!hot(o)) o.aware = max(0, o.aware - dt * (o.mode === 'search' ? 100 / (K.search * (s.watch.alarm > 0 ? 1.35 : 1)) : 13)); if (s.noises.length) hear(s, o, p, dt);
    if (!v && p.form === 'man' && s.mode === 'night' && o.mode !== 'search' && !hot(o) && o.d < 330 && (p.speed > 160 || p.z > 60) && !(o.knows > s.time) && abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < K.half && geo.sees(o.x, o.y, o.z + 62, p.x, p.y, p.z + 50)) { if (o.aware < 31 && o.aware + 60 * dt >= 31) talk(s, o, W.man); o.aware = min(42, o.aware + 60 * dt); mark(o, p.x, p.y, p.z, 0, 0, s.time); }
    if ((s.frame + i * 7) % 42 < dt * 60 - 0.5 && o.d < 1800) bodies(s, o);
    if (o.aware >= 100 && v && !hot(o)) { o.mode = 'chase'; o.t = 0; o.lostT = 0; o.path = o.spot = null; o.gaze = 0; o.pause = 0; o.rest = max(o.rest, 0.3); emit(s, 'spotted', { x: o.x, y: o.y, z: 70, id: o.id }); WW.trouble(s, 8); shout(s, o, p); }
    switch (o.mode) {
      case 'attack': strike(s, o, dt, p); return;
      case 'chase': chase(s, o, dt, p, v); return;
      case 'search': if (o.up) onWall(s, o, dt, p, v); else search(s, o, dt, p); return;
      case 'wary': o.speed = 0; if (o.last) face(o, atan2(o.last.y - o.y, o.last.x - o.x), 4 * dt); if (o.t > 1.3 && o.aware > 45) begin(s, o, 0); else if (o.aware < 5) home(s, o); return;
      case 'back': back(s, o, dt); return;
    }
    if (o.aware > 30 && o.last) { wary(s, o); if (p.form === 'wolf') talk(s, o, W.see); return; }
    if (o.mode === 'post') { o.speed = 0; face(o, o.post[2] + sin(o.t * 0.35 + o.id) * 1.2, dt); return; }
    const g = geo.world.streets, n = g.nodes[o.to % g.nodes.length]; if (n.x < 5900 || n.y > 10800) { o.to = 14; return; }
    if (walk(s, o, n.x + cos(o.id) * 40, n.y + sin(o.id) * 40, K.walk, dt, 4) < 30) { const l = g.edges.filter((e) => e.a === o.to || e.b === o.to), e = l[(WW.rnd(s) * l.length) | 0]; o.to = e.a === o.to ? e.b : e.a; }
  }
  const wary = (s, o) => { o.mode = 'wary'; o.t = 0; o.path = null; o.speed = 0; };
  function shout(s, o, p) { talk(s, o, p.z > 60 ? (watch(s).on === 'wall' ? W.wall : W.up) : W.got, 1); noise(s, o.x, o.y, 620, 'shout', o.id); }
  function home(s, o) { o.mode = 'back'; o.path = o.spot = null; o.t = 0; o.gaze = 0; if (o.post || o.extra) return; let b = 0, bd = 1e9; geo.world.streets.nodes.forEach((n, i) => { const d = hypot(n.x - o.x, n.y - o.y); if (d < bd && n.x > 5900 && n.y < 10800) { bd = d; b = i; } }); o.to = b; }
  function back(s, o, dt) {
    if (o.aware > 30 && o.last) { wary(s, o); return; } const n = geo.world.streets.nodes[o.to], t = o.post || o.extra || (n ? [n.x + cos(o.id) * 40, n.y + sin(o.id) * 40] : [o.x, o.y]);
    if (way(s, o, t[0], t[1], K.walk, dt, 34) === false && o.t < 90) return; if (o.extra) { if (o.d > 800) o.mode = 'gone'; return; } o.mode = o.post ? 'post' : 'patrol'; if (o.post && hypot(o.post[0] - o.x, o.post[1] - o.y) > 80) o.t = 0, (o.mode = 'back');
  }

  // ---- Looking for you ----------------------------------------------------------
  /* First to where you were last seen, a little further the way you were going. Then each man his own places round about. */
  function begin(s, o, hurry) {
    const l = o.last, k = hypot(l.vx, l.vy) > 100 ? 0.45 : 0; o.mode = 'search'; o.t = 0; o.path = null; o.pause = 0; o.hurry = hurry; o.been = []; o.gaze = 0; let x = l.x + l.vx * k, y = l.y + l.vy * k;
    let n = 0; for (const q of seek) if (q !== o && q.spot && q.spot.k === 'last' && hypot(q.spot.x - x, q.spot.y - y) < 150) n++; if (n) { x += cos(o.id * 2.4) * 110; y += sin(o.id * 2.4) * 110; } o.spot = n > 1 ? null : { k: 'last', x, y, a: atan2(l.vy, l.vx) };
  }
  function choose(s, o) {
    const l = o.last, w = geo.world, x = l.x + l.vx * 0.8, y = l.y + l.vy * 0.8; let best = null, bv = 1e9;
    const offer = (k, px, py, a, plus) => {
      const e = hypot(px - x, py - y); if (e > 760) return; for (const b of o.been) if (hypot(b[0] - px, b[1] - py) < 120) return; let v = e + hypot(px - o.x, py - o.y) * 0.5 + WW.rnd(s) * 260 + plus;
      for (const q of seek) if (q !== o && hypot(q.x - o.x, q.y - o.y) < 900) { if (q.spot && hypot(q.spot.x - px, q.spot.y - py) < 190) v += 600; if (q.been) for (const b of q.been) if (hypot(b[0] - px, b[1] - py) < 120) v += 260; } if (v < bv) { bv = v; best = { k, x: px, y: py, a }; }
    };
    for (const h of w.hides) if (abs(h.x - x) < 760 && abs(h.y - y) < 760) offer('hay', h.x, h.y, 0, -60); for (const h of w.stalls || []) if (abs(h.x - x) < 500 && abs(h.y - y) < 500) offer('stall', h.x, h.y - 52, PI / 2, 60);
    for (const h of w.houses || []) if (abs(h.x - x) < 520 && abs(h.y - y) < 520) offer('roof', h.door[0] + h.out[0] * 46, h.door[1] + h.out[1] * 46, atan2(-h.out[1], -h.out[0]), l.z > 60 ? -240 : 120);
    for (const e of w.streets.edges) { const a = w.streets.nodes[e.a], b = w.streets.nodes[e.b]; for (let k = 0; k < 1; k += 0.34) { const px = a.x + (b.x - a.x) * k, py = a.y + (b.y - a.y) * k; if (abs(px - x) < 760 && abs(py - y) < 760) offer('alley', px, py, null, -40); } } return best;
  }
  function search(s, o, dt, p) {
    if (o.aware <= 0) { const w = watch(s); w.gave = 1; home(s, o); talk(s, o, W.quit); emit(s, 'giveup', { x: o.x, y: o.y, z: 80, id: o.id }); return; }
    if (o.t > 1 && (s.frame + o.id) % 60 < dt * 60) meet(s, o); if (!o.spot) { o.spot = choose(s, o); o.path = null; if (!o.spot) { o.speed = 0; o.heading = wrap(o.heading + sin(o.t * 1.6) * 1.5 * dt); return; } } const g = o.spot;
    if (o.pause > 0) {
      o.pause -= dt; o.speed = 0; if (g.k === 'roof' || o.gaze) face(o, g.a + sin(o.t * 1.7) * 0.5, 5 * dt); else o.heading = wrap(o.heading + sin(o.t * 2.1) * 2.4 * dt); if (o.pause > 0) return;
      if (g.k === 'hay' || g.k === 'last') for (const h of geo.world.hides) if (hypot(h.x - g.x, h.y - g.y) < 90) { emit(s, 'poke', { x: h.x, y: h.y, z: 30, id: o.id }); if (p.hidden && hypot(p.x - h.x, p.y - h.y) < h.r + 20) { o.found = s.time + 4; o.aware = 100; mark(o, p.x, p.y, p.z, 0, 0, s.time); talk(s, o, W.found, 1); return; } }
      o.been.push([g.x, g.y]); if (o.been.length > 6) o.been.shift(); o.spot = null; o.gaze = 0; return;
    }
    const r = way(s, o, g.x, g.y, o.hurry ? K.run * 0.92 : o.aware > 40 ? K.run * N.hurry : K.walk * 1.5, dt, g.k === 'hay' ? 78 : 34); if (r === false) return; if (r === null && g.k !== 'last') { o.been.push([g.x, g.y]); o.spot = null; return; }
    o.hurry = 0; o.pause = (g.k === 'hay' ? 1.3 : 1.0) + WW.rnd(s) * 0.9; o.gaze = g.k === 'roof' || (g.k === 'last' && o.last.z > 60) ? 1 : 0; if (o.gaze) { if (g.k === 'last') g.a = atan2(o.last.y - o.y, o.last.x - o.x); emit(s, 'lookup', { x: o.x, y: o.y, z: 80, id: o.id }); }
    if (o.d < 1000) talk(s, o, g.k === 'last' ? (o.last.z > 60 ? W.lostUp : W.lost) : W[g.k]);
  }
  /* Two who meet in the dark tell each other what they saw. */
  function meet(s, o) { for (const q of seek) { if (q === o || hypot(q.x - o.x, q.y - o.y) > 190) continue; const a = tell(o, q), b = !a && tell(q, o); if (!a && !b) continue; if (s.time > s.watch.talk && o.d < 1000) { talk(s, a ? o : q, W.ask, 1); s.watch.talk = 0; talk(s, a ? q : o, o.last.z > 60 ? W.yesUp : W.yes, 1); } const n = a ? o : q; n.spot = null; n.path = null; return; } }

  // ---- Hunting and fighting -----------------------------------------------------
  function chase(s, o, dt, p, v) {
    const w = s.watch, B = KIND[o.kind], d = o.d, l = o.last, up = p.z - o.z > 60; o.aware = 100;
    if (v) { if (o.lostT > 0.7 && o.t > 1) talk(s, o, p.z > 60 ? (w.on === 'wall' ? W.wall : W.up) : W.got); o.lostT = 0; w.x = p.x; w.y = p.y; w.z = p.z; } else { o.lostT = (o.lostT || 0) + dt; if (o.lostT > (o.up ? 6 : N.lose) || (o.lostT > 0.9 && hypot(l.x - o.x, l.y - o.y) < 60)) { lose(s, o, p); return; } }
    if (o.up) { onWall(s, o, dt, p, v); return; }
    if (v && up && (w.on === 'wall' || w.on === 'tower') && (s.frame + o.id) % 30 < dt * 60 && o.kind !== 'bow' && climbers(s) < 2) { const S = findStairs(); let b = -1, bd = 1500; S.forEach((q, i) => { const e = hypot(q.wall[0] - p.x, q.wall[1] - p.y) + hypot(q.foot[0] - o.x, q.foot[1] - o.y) * 0.6; if (e < bd && geo.sees(q.wall[0], q.wall[1], q.z + 40, p.x, p.y, p.z + 40)) { bd = e; b = i; } }); if (b >= 0) { o.up = { n: b, i: 0, down: 0, t: 0 }; o.path = null; talk(s, o, W.stair, 1); emit(s, 'stairs', { x: o.x, y: o.y, z: 70, id: o.id }); return; } }
    if (!v && o.lostT > 0.3) for (const q of pack) if (q.see > 0 && q !== o && hypot(q.x - o.x, q.y - o.y) < 520) { tell(o, q); o.lostT = 0.3; if (up) { above(s, o, dt, p, d, w, 1); return; } break; } // somebody who sees you calls out where you are
    if (!v && l.z - o.z > 60 && hypot(l.x - o.x, l.y - o.y) < 420) { above(s, o, dt, p, d, w, 1); return; } // under the eaves he sees nothing: he steps back
    if (!v) { way(s, o, l.x + l.vx * 0.4, l.y + l.vy * 0.4, K.run, dt, 40); return; }
    if (o.kind === 'bow') { bowman(s, o, dt, p, d, up, w); return; }
    if (up) { above(s, o, dt, p, d, w); return; }
    if (d > 250 || !geo.walkable(o.x, o.y, p.x, p.y)) { way(s, o, p.x, p.y, K.run, dt, 30); return; }
    let n = 0; for (const q of pack) { if (q === o) break; if (q.kind !== 'bow') n++; } const first = n < N.blows && o.kind !== 'lantern' || pack.length === 1; // the nearest two press you, the rest go round
    if (d < B.reach + p.r - 4 && o.rest <= 0 && (first || n < 3) && w.blows < N.blows && s.time >= w.gap && abs(p.z - o.z) < 60) { start(s, o, o.kind === 'captain' || o.kind === 'lantern' ? 'cut' : 'stab'); return; }
    let a = atan2(o.y - p.y, o.x - p.x), push = 0; for (const q of pack) if (q !== o && q.d < 320) { const e = wrap(a - atan2(q.y - p.y, q.x - p.x)); if (abs(e) < 0.95) push += (sign(e) || 1) * (0.95 - abs(e)); } a += clamp(push, -0.7, 0.7) + (first ? 0 : (o.id % 2 ? 0.25 : -0.25));
    const k = first ? (o.rest > 0.45 ? 104 : B.reach * 0.72) : N.ring + (n % 3) * 26; strafe(s, o, p.x + cos(a) * k, p.y + sin(a) * k, first && d > 130 ? K.run : K.walk * (first ? 2.4 : 2), dt, p);
  }
  const climbers = (s) => { let n = 0; for (const o of s.guards) if (o.up && o.hp > 0) n++; return n; };
  function lose(s, o, p) { o.lostT = 0; o.aware = 99; emit(s, 'losing', { x: o.x, y: o.y, z: 70, id: o.id }); talk(s, o, o.last.z > 60 ? W.lostUp : W.lost); if (o.kind === 'captain' && pack.length + seek.length > 2) { talk(s, o, W.split, 1); emit(s, 'order', { x: o.x, y: o.y, z: 80, id: o.id, what: 'split' }); } begin(s, o, 1); o.aware = 99; if (o.up) { o.up.down = 1; o.up.i = o.z > 200 ? 3 : 1; } }
  /* You are up there and they are not: stand round the house, each on his own side, and throw. */
  function above(s, o, dt, p, d, w, blind) {
    let n = 0; for (const q of pack) { if (q === o) break; n++; } if (!blind && o.rest <= 0 && d < N.stone && w.blows < N.blows && s.time >= w.gap && p.state !== 'pull') { start(s, o, 'stone'); return; }
    if (!o.slot || o.slot[3] < s.time || (blind && !o.slot[4]) || hypot(o.slot[0] - o.last.x, o.slot[1] - o.last.y) > 560) { const l = o.last, a = atan2(o.y - l.y, o.x - l.x) + (n < 2 ? 0 : n % 2 ? 1.1 : -1.1) * ((n / 2) | 0); let x = o.x, y = o.y, ok = 0; // a free place on his side from which he can see up there
      for (let k = 0; k < 9 && ok < 2; k++) for (let r = blind ? 300 : 210; r < 460; r += 50) { const b = a + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * 0.42, q = l.x + cos(b) * r, u = l.y + sin(b) * r; if (!geo.free(q, u)) continue; const c = geo.sees(q, u, o.z + 62, l.x, l.y, l.z + 54) ? 2 : 1; if (c > ok) { ok = c; x = q; y = u; } if (ok === 2) break; }
      o.slot = [x, y, a, s.time + 2.5, blind || 0]; }
    if (way(s, o, o.slot[0], o.slot[1], K.run, dt, 34) !== false) { o.speed = 0; face(o, atan2(o.last.y - o.y, o.last.x - o.x), 7 * dt); }
  }
  function bowman(s, o, dt, p, d, up, w) {
    if (d < N.shot && (d > 120 || up) && o.rest <= 0 && w.blows < N.blows && s.time >= w.gap) { let free = true; const c = cos(o.heading), n = sin(o.heading); for (const q of s.guards) if (q !== o && q.hp > 0 && q.d < d) { const u = (q.x - o.x) * c + (q.y - o.y) * n, k = abs((q.y - o.y) * c - (q.x - o.x) * n); if (u > 0 && k < 26) { free = false; break; } } if (free || up) { start(s, o, 'shot'); return; } }
    if (d < 70 && o.rest <= 0.9 && w.blows < N.blows && !up) { start(s, o, 'butt'); return; } const a = atan2(o.y - p.y, o.x - p.x);
    if (up && d < N.shot) { o.speed = 0; face(o, a + PI, 6 * dt); return; }
    if (d > 460) way(s, o, p.x, p.y, K.run * 0.9, dt, 60); else if (d < 210 && !up) strafe(s, o, o.x + cos(a) * 80, o.y + sin(a) * 80, K.run * 0.6, dt, p); else strafe(s, o, p.x + cos(a + 0.3 * (o.id % 2 ? 1 : -1)) * d, p.y + sin(a + 0.3 * (o.id % 2 ? 1 : -1)) * d, K.walk, dt, p);
  }
  const FAR = { shot: 1, stone: 1 };
  /* The windup is the warning. o.full is how long it is in all, so the screen can show how much is left. */
  function start(s, o, move) { const B = KIND[o.kind], w = s.watch; o.mode = 'attack'; o.move = move; o.full = o.wind = move === 'stone' ? 0.8 : move === 'butt' ? 0.5 : B.wind; o.speed = 0; o.path = null; w.blows++; w.gap = s.time + N.gap; emit(s, 'windup', { id: o.id, x: o.x, y: o.y, z: 60, kind: o.kind, move, t: o.wind }); }
  function strike(s, o, dt, p) {
    const B = KIND[o.kind], far = FAR[o.move], a = wrap(atan2(p.y - o.y, p.x - o.x) - o.heading); o.speed = 0; if (o.wind > (far ? 0.12 : 0.18)) o.heading = wrap(o.heading + clamp(a, -5 * dt, 5 * dt));
    if (!far && o.wind < 0.16 && o.d > 46) { o.x += cos(o.heading) * 230 * dt; o.y += sin(o.heading) * 230 * dt; settle(s, o); } o.wind -= dt; if (o.wind > 0) return; o.mode = 'chase'; o.wind = 0; emit(s, 'strike', { id: o.id, kind: o.kind, move: o.move, x: o.x, y: o.y, z: 55 });
    if (far) { o.rest = o.move === 'shot' ? B.rest + WW.rnd(s) * 0.8 : 2.6 + WW.rnd(s) * 2; loose(s, o, p, B); return; } o.rest = B.rest + WW.rnd(s) * 0.7;
    if (o.d < B.reach + p.r + 14 && abs(a) < 0.6 && abs(p.z - o.z) < 60 && WW.hurtPlayer(s, o.move === 'butt' ? 8 : B.dmg, o, { push: 150 })) { WW.trouble(s, 1); if (o.kind === 'captain' && WW.rnd(s) < 0.4) { o.rest = 0; start(s, o, 'cut'); } } else o.rest += 0.35; // a blow that misses leaves him open for longer
  }
  function loose(s, o, p, B) {
    const stone = o.move === 'stone', dzUp = p.z - o.z > 60, v = stone ? 620 : 1150, g = stone ? 700 : 0, z0 = o.z + 60, k = stone ? 16 : 5, t = max(0.06, o.d / v), x = p.x + (stone ? p.vx * t * 0.5 : 0) + (WW.rnd(s) - 0.5) * k, y = p.y + (stone ? p.vy * t * 0.5 : 0) + (WW.rnd(s) - 0.5) * k, a = stone ? atan2(y - o.y, x - o.x) : o.heading;
    s.bolts.push({ x: o.x + cos(a) * 20, y: o.y + sin(a) * 20, z: z0, vx: cos(a) * v, vy: sin(a) * v, vz: (p.z + (p.low > 0.5 || p.crouch > 0.5 ? 26 : dzUp ? 54 : 38) - z0) / t + g * t * 0.5, g, dmg: stone ? 7 : B.dmg, t: 1.6, kind: o.move, name: stone ? 'a stone' : 'crossbow' }); emit(s, stone ? 'throw' : 'shoot', { x: o.x, y: o.y, z: z0, id: o.id });
  }
  function flying(s, p) {
    if (!s.bolts) s.bolts = []; if (!s.bolts.length) return;
    for (const b of s.bolts) { b.t -= DT; b.vz -= (b.g || 0) * DT; const x = b.x + b.vx * DT, y = b.y + b.vy * DT, z = b.z + b.vz * DT; if (hypot(p.x - x, p.y - y) < p.r + 6 && z > p.z && z < p.z + p.tall) { WW.hurtPlayer(s, b.dmg || 14, b, { push: b.g ? 60 : 110, light: !!b.g }); b.t = 0; } else if (geo.ray(b.x, b.y, b.z, x, y, z) < 1) { emit(s, 'thud', { x, y, z }); b.t = 0; } b.x = x; b.y = y; b.z = z; } s.bolts = s.bolts.filter((b) => b.t > 0);
  }
  /* A captain sends two in together. */
  function orders(s, w) { if (s.time < w.order) return; const c = pack.find((o) => o.kind === 'captain' && o.mode === 'chase' && !(o.stagger > 0) && o.d < 500); w.order = s.time + (c ? 5 + WW.rnd(s) * 2 : 1); if (!c || pack.length < 3) return; const now = WW.rnd(s) < 0.6 && s.player.z < 60; talk(s, c, now ? W.now : W.round, 1); emit(s, 'order', { x: c.x, y: c.y, z: 80, id: c.id, what: now ? 'now' : 'round' }); if (now) { let n = 0; for (const o of pack) if (o !== c && o.kind !== 'bow' && n < 2) { o.rest = min(o.rest, 0.25); n++; } } }

  // ---- The bell -----------------------------------------------------------------
  /* Enough trouble and somebody rings for help: three more men every few seconds, sent to where you were last reported. It dies down again. */
  function alarm(s, w, p) {
    if (w.alarm <= 0) { if (w.trouble < N.trouble || !pack.length) return; const c = pack.find((o) => !(o.stagger > 0)), S = geo.world.spots, b = [S.church, S.gate, S.north, S.keep].filter(Boolean).sort((a, q) => hypot(a.x - p.x, a.y - p.y) - hypot(q.x - p.x, q.y - p.y))[0]; if (!c || !b) return; w.alarm = N.alarm; w.waves = N.waves; w.wave = 5; talk(s, c, W.alarm, 1); emit(s, 'alarm', { x: b.x, y: b.y, z: 500 }); return; }
    w.alarm -= DT; if (pack.length) w.alarm = max(w.alarm, w.waves > 0 ? 16 : 6); w.wave -= DT; if (w.wave <= 0 && w.waves > 0 && w.x) { w.wave = N.wave; w.waves--; help(s, w, p); }
    if (w.alarm <= 0) { w.alarm = 0; w.trouble = 12; emit(s, 'quiet', { x: p.x, y: p.y, z: 60 }); }
  }
  function help(s, w, p) {
    const l = geo.world.streets.nodes.filter((n) => { const d = hypot(n.x - p.x, n.y - p.y); return n.x > 5900 && n.y < 10800 && d > 850 && (d > 1500 || !geo.sees(p.x, p.y, p.z + 60, n.x, n.y, 60)); }).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y)); if (!l.length) return; const n = l[(WW.rnd(s) * min(3, l.length)) | 0];
    for (let i = 0; i < 3; i++) { const o = recruit(s, i === 0 && w.waves === 1 ? 'captain' : i === 1 ? 'bow' : i === 2 ? 'lantern' : 'bill', n.x + cos(i * 2.1) * 45, n.y + sin(i * 2.1) * 45, 0); o.extra = [n.x, n.y]; mark(o, w.x, w.y, w.z, 0, 0, s.time); o.aware = 90; s.guards.push(o); begin(s, o, 1); } emit(s, 'help', { x: n.x, y: n.y, z: 60, n: 3 });
  }
  WW.mod.guards = { init, step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
