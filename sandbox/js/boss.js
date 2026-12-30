/* Three things in the region that can kill you: a knight at the keep, a bear in the pit, and a huntsman in the clearing.
 *
 * Every blow has the same shape: a wind-up you can read (o.due runs down to 0), the blow, then a moment in which it stands open.
 * For the figures: o.act is what it is doing, o.k how far through the wind-up it is (0 to 1), o.open when it can be hit freely, o.reel of o.reelOf when it staggers.
 * For the ground (drawn only with WW.signs): o.tell is where the blow that is coming will hurt, and nowhere else: { shape: arc|line|disc|ring, x, y, a, half, r, w, k, key: dodge|jump|go }.
 *   A wolf whose middle is inside it when it lands is hit, one whose middle is outside is not (WW.within). The last LOCK seconds it no longer moves.
 * o.soon is how many seconds until harm reaches you, or 9: what a player sees coming, for the bots that fight in tests/. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, ceil, PI } = Math, { emit, noise, say, sight, walk, go } = WW.sim;
  const FAR = 9, LOCK = 0.3, GRACE = 0.6, PROUD = 1.3, MOST = 0.6, STUB = 0.4; // GRACE: after a hit nothing else touches you for this long, so nobody beats a wolf that is still flying back; PROUD: and he stands open for this long, looking at what he has done; MOST: no single blow takes more of a full health than this; STUB: every hit since the wolf last hopped aside makes the next one this much harder (three at most), so one button alone does not win
  const LEAST = [0.55, 0.5], HEAVY = 0.85;   // no warning is shorter: phase 1, phase 2, and heavy blows

  /* shape: what it covers on the ground. wind: seconds of warning. reach: how far from him (a disc ahead of him: its size), always plus the wolf's own body. half: angle to each side. wide: half the width of a line. The knight's are what his steel goes through and no more (tests/knight.test.js holds them against the sword that is seen).
   * step: how far he comes forward in the last moment. after: how long it stands open. big: only against a wolf this strong or stronger. */
  WW.BOSS = {
    /* size: how much greater he is than he was sculpted (js/knight.js, js/figures.js): 2.6 m to the top of the helm. What he can reach goes with it. */
    knight: { name: 'The Black Knight', at: 'keep', hp: 1150, size: 1.25, r: 20, tall: 104, high: 88, walk: 88, run: 185, turn: 2.3, arena: 390, see: 420, poise: 190, half: 0.5, moves: [
      { k: 'sweep', shape: 'arc', key: 'dodge', wind: 0.72, reach: 128, half: 1.6, dmg: 25, push: 300, after: 0.35, step: 46 },
      { k: 'back', shape: 'arc', key: 'dodge', wind: 0.64, reach: 128, half: 1.6, dmg: 21, push: 300, after: 0.4, step: 46 },
      { k: 'slam', shape: 'line', key: 'dodge', heavy: 1, wind: 1.0, ahead: 97, reach: 156, wide: 4, dmg: 38, push: 420, stun: 0.5, after: 1.0 }, // `ahead`: where the edge meets the stone. Only the steel hurts: beside it nothing happens to you
      { k: 'shove', shape: 'line', key: 'dodge', wind: 0.56, reach: 78, wide: 30, dmg: 8, push: 460, after: 0.3 },
      { k: 'spin', shape: 'disc', key: 'go', heavy: 1, wind: 1.0, reach: 144, dmg: 26, push: 380, after: 0.8 },
      { k: 'lunge', shape: 'line', key: 'dodge', wind: 0.8, reach: 224, wide: 11, dmg: 28, push: 340, after: 0.85, step: 100, big: 2 },
      { k: 'hurl', shape: 'line', key: 'dodge', wind: 0.9, reach: 560, wide: 6, dmg: 12, push: 110, after: 0.6, fly: 820 }] },
    bear: { name: 'Old Martin, the pit bear', at: 'pit', hp: 1600, r: 30, tall: 90, high: 92, walk: 95, run: 250, turn: 2.8, arena: 336, see: 420, poise: 230, half: 0.45, moves: [
      { k: 'swipe', shape: 'arc', key: 'dodge', wind: 0.62, reach: 82, half: 1.1, dmg: 23, push: 320, after: 0.3, step: 50 },
      { k: 'other', shape: 'arc', key: 'dodge', wind: 0.6, reach: 82, half: 1.1, dmg: 21, push: 320, after: 0.6, step: 50 },
      { k: 'charge', shape: 'line', key: 'dodge', heavy: 1, wind: 0.98, reach: 700, wide: 36, dmg: 31, push: 560, stun: 0.45, dash: 700, after: 0.7 },
      { k: 'rise', shape: 'disc', key: 'dodge', heavy: 1, wind: 1.0, ahead: 56, reach: 58, dmg: 34, push: 480, after: 1.5, wave: 190 },
      { k: 'roar', shape: 'disc', key: 'go', heavy: 1, wind: 1.0, reach: 170, high: 280, dmg: 3, push: 430, after: 0.6 }] },
    hunter: { name: 'The Huntsman', at: 'clearing', hp: 1200, r: 13, tall: 74, high: 72, walk: 100, run: 255, turn: 5, arena: 520, see: 460, poise: 120, half: 0.5, moves: [
      { k: 'thrust', shape: 'line', key: 'dodge', wind: 0.62, reach: 104, wide: 9, dmg: 22, push: 220, after: 0.8, step: 100 },
      { k: 'net', shape: 'line', key: 'dodge', wind: 0.85, reach: 440, wide: 20, dmg: 0, push: 0, after: 0.5, fly: 660 },
      { k: 'shoot', shape: 'line', key: 'dodge', wind: 0.78, reach: 620, wide: 6, dmg: 14, push: 90, after: 0.4, fly: 1050 },
      { k: 'whistle', wind: 0.6, reach: 0, dmg: 0, push: 0, after: 0.3 }] },
  };
  /* How hard they fight by how strong the wolf is when the fight begins: health, harm, and the time between two blows. They do not shrink to fit a weak wolf: on the first step somebody who ducks most blows loses two fights in three, on the last he wins three in four.
   * mood: how much of the harm there is right after he has hurt you, and after twelve seconds in which he has not. */
  WW.BOSS.knight.cold = true; // no heart beats in him: a starving wolf does not turn his head for him (WW.heart in night.js), and he has no scent. The same field on anybody else says the same of him
  WW.BOSS.knight.match = { hp: [1.05, 1.4, 1.75, 2.1], harm: [1.45, 1.56, 1.7, 1.9], rest: [1, 0.85, 0.75, 0.65], mood: [0.55, 1.65] };
  WW.BOSS.bear.match = { hp: [1.05, 1.45, 1.7, 2.1], harm: [1.4, 1.4, 1.55, 1.7], rest: [1, 0.85, 0.75, 0.65], mood: [0.55, 1.65] };
  WW.BOSS.hunter.match = { hp: [0.64, 1.05, 1.45, 1.65], harm: [1.5, 1.64, 1.88, 2], rest: [1, 0.85, 0.75, 0.65], mood: [0.7, 1.5] };
  const HOUND = { n: 2, hp: 44, r: 10, tall: 30, run: 330, wind: 0.62, lock: 0.2, dmg: 9, leap: 166, speed: 520 }, TRAPS = 6, RING = 28, WAVE = 480;
  const MOVE = {}; for (const k in WW.BOSS) for (const m of WW.BOSS[k].moves) MOVE[k + m.k] = m;
  /* Is a point inside the place a blow will hurt? */
  const within = (WW.within = (T, x, y, more) => { const e = more || 0, dx = x - T.x, dy = y - T.y, d = hypot(dx, dy); if (T.shape === 'line') { const u = dx * cos(T.a) + dy * sin(T.a); return u > -e && u < T.r + e && abs(dy * cos(T.a) - dx * sin(T.a)) < T.w / 2 + e; } if (T.shape === 'ring') return abs(d - T.r) < T.w / 2 + e; return d < T.r + e && (T.shape === 'disc' || abs(wrap(atan2(dy, dx) - T.a)) < T.half + (e ? 0.4 : 0)); });

  function init(s) {
    s.traps = []; s.nets = [];
    for (const k in WW.BOSS) {
      const B = WW.BOSS[k], S = geo.world.spots[B.at]; if (!S || s.before.some((o) => o.who === 'boss' && B.name.startsWith(o.name))) continue; /* killed in a night before, he stays dead */ const z = geo.world.ground(S.x, S.y);
      s.bosses.push({ id: s.next++, group: 'boss', kind: k, name: B.name, x: S.x, y: S.y, px: S.x, py: S.y, z, pz: z, home: [S.x, S.y], r: B.r, tall: B.tall, heading: 1.6, hp: B.hp, max: B.hp, was: B.hp, mode: 'idle', act: 'stand', k: 0, phase: 1, big: 0, t: 0, wind: 0, due: 0, len: 0, soon: FAR, dash: 0, end: '', after: 0, fly: 0, rest: 0, stagger: 0, poise: 0, firm: 0, reel: 0, reelOf: 0, hop: 0, back: 0, swings: 0, landed: 0, clangs: 0, out: 0, up: 0, jam: 0, round: 0, clear: true, open: false, openOf: 0, wave: null, tell: null, lead: 0, rear: 0, row: 0, speed: 0, move: null, then: null, trick: 0, fought: 0, sore: 0, ran: 0, sees: false, lost: 0 });
      if (k === 'hunter') for (let i = 0; i < TRAPS; i++) { const a = (i + 0.2 + WW.rnd(s) * 0.6) / TRAPS * 2 * PI, d = 170 + WW.rnd(s) * 230, x = S.x + cos(a) * d, y = S.y + sin(a) * d; s.traps.push({ x, y, z: geo.world.ground(x, y), r: 13, set: true, t: 0 }); }
    }
  }

  function step(s, inp) {
    const p = s.player, hurt = s.fx.some((f) => f.k === 'hurt'); wounds(s, p);
    for (const o of s.bosses) {
      if (hurt && (o.mode === 'fight' || o.mode === 'strike')) { p.safe = max(p.safe, GRACE); if (o.shot > 0) o.sore = 0; } o.shot = max(0, (o.shot || 0) - DT); // an arrow or a stone of his is moved by guards.js
      o.t += DT; if (o.mode === 'dead' || o.mode === 'gone') { if (o.act !== 'dead') { quiet(o); o.act = 'dead'; o.t = 0; } continue; } // also when it dies in the middle of a blow: the blow is gone
      if (o.mode === 'idle' && abs(p.x - o.x) + abs(p.y - o.y) > 2600) { o.hp = min(o.max, o.hp + 8 * DT); o.was = o.hp; o.speed = 0; if (hypot(o.home[0] - o.x, o.home[1] - o.y) > 60) { o.x = o.px = o.home[0]; o.y = o.py = o.home[1]; o.z = o.pz = geo.world.ground(o.x, o.y); } continue; }
      think(s, o, WW.BOSS[o.kind], p); if (o.wave) ripple(s, o, p); hold(o, WW.BOSS[o.kind]);
    }
    hounds(s, p); things(s, p, inp || {}); coach(s, p); if (WW.sum) WW.sum(s);
  }

  /* Changing shape and back closes no wounds in the middle of one of these fights, nor for a minute after: p.cut is how whole the wolf was when it last was one. */
  function wounds(s, p) {
    const c = p.cut, on = s.bosses.some((o) => o.hp > 0 && (o.mode === 'fight' || o.mode === 'strike')), m = WW.maxHp(p); if (p.form !== 'wolf') { if (c) c.man = 1; return; }
    if (c && c.man) p.hp = min(p.hp, max(1, m * min(1, c.k + (s.time - c.t) / 60))); p.cut = on || (c && s.time - c.on < 60) ? { k: p.hp / m, t: s.time, on: on ? s.time : c.on, man: 0 } : null;
  }

  // ---- What all three share -------------------------------------------------------
  function quiet(o) { o.tell = o.wave = o.then = null; o.wind = o.due = o.dash = o.after = o.fly = o.block = o.back = o.reel = o.speed = 0; o.open = false; o.soon = FAR; }
  /* A blow winds up. o.move is a copy, so that its wind is the real length this time. */
  function begin(s, o, k, then) { const M = MOVE[o.kind + k], len = max(M.heavy ? HEAVY : LEAST[o.phase > 1 ? 1 : 0], M.wind * (o.phase > 1 ? 0.88 : 1)); o.move = Object.assign({}, M, { wind: len }); o.mode = 'strike'; o.act = k; o.due = o.wind = o.len = len; o.k = 0; o.after = 0; o.dash = 0; o.lead = 0; o.end = ''; o.open = false; o.block = 0; o.speed = 0; o.path = null; o.then = then || null; mark(s, o, s.player); emit(s, 'windup', { id: o.id, kind: k, x: o.x, y: o.y, z: 80, boss: true, t: len, heavy: !!M.heavy }); }
  const stand = (o, secs, act) => { quiet(o); o.mode = 'strike'; o.act = act; o.after = o.openOf = secs; o.open = true; };
  /* Nobody leaves their ground. Says whether it was at the edge. */
  function hold(o, B) { const dx = o.x - o.home[0], dy = o.y - o.home[1], d = hypot(dx, dy); if (d <= B.arena || o.mode === 'idle') return false; o.x = o.home[0] + dx / d * B.arena; o.y = o.home[1] + dy / d * B.arena; return true; }
  function shift(o, a, v) { const q = geo.push(o.x + cos(a) * v * DT, o.y + sin(a) * v * DT, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; o.z = geo.floorAt(o.x, o.y, o.z); return q; }
  const face = (o, a, rate) => { o.heading = wrap(o.heading + clamp(a, -rate * DT, rate * DT)); };
  /* To you, round whatever stands between: straight while he gets on, by a found way for a while when he does not. */
  function chase(s, o, x, y, v, turn) {
    if (s.frame % 12 === 0) o.clear = geo.walkable(o.x, o.y, x, y) || hypot(x - o.x, y - o.y) < 150; const X = o.x, Y = o.y; o.round = max(0, o.round - DT);
    if (o.round > 0) { if (go(s, o, x, y, v, DT, 60) !== false) o.round = 0; } else walk(s, o, x, y, v, DT, turn);
    o.jam = max(0, o.jam + (hypot(o.x - X, o.y - Y) < v * DT * 0.3 ? DT : -DT)); if (o.jam > (o.clear ? 0.6 : 0.25)) { o.jam = 0; o.round = 1.6; o.path = null; }
  }

  /* The place where the blow that is coming will hurt. It follows him and you until the last moment, then it lies still. */
  function mark(s, o, p) {
    const M = o.move; if (!M.shape) { o.tell = null; return; } const a = o.heading, c = cos(a), n = sin(a), d = hypot(p.x - o.x, p.y - o.y); o.lead = M.step ? clamp(d - o.r - p.r - 8, 0, M.step) : 0;
    const T = { shape: M.shape, x: o.x + c * (o.lead + (M.ahead || 0)), y: o.y + n * (o.lead + (M.ahead || 0)), a, half: M.shape === 'arc' ? M.half : M.shape === 'disc' ? PI : 0, r: M.reach + p.r, w: 0, k: o.k, key: M.key };
    if (M.shape === 'line') { T.w = 2 * (M.wide + p.r); T.x = o.x; T.y = o.y; T.r = M.dash ? lane(o, a, M.reach) : M.fly ? M.reach * geo.ray(o.x, o.y, o.z + 46, o.x + c * M.reach, o.y + n * M.reach, o.z + 46 + (p.z - o.z) * M.reach / max(60, d)) : M.reach + o.lead + p.r; } o.tell = T;
  }
  /* Where a blow into the ground gives the stone the most: the middle of a disc, and `ahead` of him along a line. */
  const heart = (T, M) => { const u = T.shape === 'line' ? M.ahead || 0 : 0; return [T.x + cos(T.a) * u, T.y + sin(T.a) * u]; };
  /* How far it can run that way, and what stops it: o.end is 'wall', 'edge' (the end of its chain, or of its ground) or ''. */
  function lane(o, a, len) {
    const c = cos(a), n = sin(a), A = WW.BOSS[o.kind].arena; let x = o.x, y = o.y, r = 0; o.end = '';
    while (r < len) { x += c * 20; y += n * 20; if (hypot(x - o.home[0], y - o.home[1]) > A) { o.end = 'edge'; break; } const q = geo.push(x, y, o.r, o.z, o.tall); if (q.hits.length && -(q.nx * c + q.ny * n) > 0.35) { o.end = 'wall'; break; } x = q.x; y = q.y; r += 20; }
    return r + o.r + 14;
  }
  /* The longer you go untouched the harder he hits, and the first blow after that lets it out of him. */
  const temper = (o) => { const q = WW.BOSS[o.kind].match.mood; return q[0] + (q[1] - q[0]) * o.sore / 12; };
  /* Harm from one of them, or from what he throws or keeps. */
  function harm(s, o, n, from, M) { const p = s.player, q = o ? WW.BOSS[o.kind].match.harm[o.big] * temper(o) * (1 + STUB * clamp(o.row - 1, 0, 3)) : 1; if (!WW.hurtPlayer(s, min(n * q, WW.maxHp(p) * MOST), from, M)) return false; if (!s.over) p.safe = max(p.safe, GRACE); if (o) { o.landed++; o.row += M && M.wind ? 1 : 0.5; o.sore = 0; o.rest += 0.4; } return true; }
  /* The blow lands. Never through a wall, and only as high as he reaches. */
  const level = (o, p, high) => abs(p.z - o.z) < high, bare = (o, p) => geo.sees(o.x, o.y, o.z + 50, p.x, p.y, p.z + 40);

  function think(s, o, B, p) {
    const d = hypot(p.x - o.x, p.y - o.y), a = wrap(atan2(p.y - o.y, p.x - o.x) - o.heading), beast = p.form === 'wolf' && !s.over, got = max(0, o.was - o.hp), flat = level(o, p, B.high); o.was = o.hp; o.soon = o.fly > 0 ? (o.fly -= DT) : FAR; o.rest = max(0, o.rest - DT);
    if (o.mode === 'idle') {
      const far = hypot(o.home[0] - o.x, o.home[1] - o.y); o.act = 'stand'; o.open = false; o.k = 0; o.hp = min(o.max, o.hp + 14 * DT); o.was = o.hp; if (o.hp === o.max) o.phase = 1;
      if (far > 60) go(s, o, o.home[0], o.home[1], B.walk, DT); else { o.speed = 0; o.heading = wrap(o.heading + sin(o.t * 0.4) * 0.3 * DT); }
      if (beast && (got > 0 || (d < B.see && hypot(p.x - o.home[0], p.y - o.home[1]) < B.arena + 120 && sight(s, o, B.see, 2.2)))) { match(o, B, p); o.mode = 'fight'; o.t = 0; o.out = o.up = o.row = o.rear = o.sore = o.swings = o.landed = o.poise = o.jam = o.round = 0; o.rest = 0.7; o.path = null; emit(s, 'boss', { id: o.id, kind: o.kind, x: o.x, y: o.y, z: 80 }); if (o.kind === 'hunter') begin(s, o, 'whistle'); }
      return;
    }
    // Enough harm in a short time and it reels: that is what a small wolf is after
    o.fought += DT; if (p.state === 'dodge') o.row = 0; o.sore = min(12, o.sore + DT); o.reel = max(0, o.reel - DT); o.firm = max(0, o.firm - DT); o.poise = max(0, o.poise - 16 * DT) + got; if (o.poise > B.poise * WW.BOSS[o.kind].match.hp[o.big] && !(o.firm > 0)) { o.poise = 0; o.firm = 5; o.swings = 0; stand(o, 1.5, 'reel'); o.reel = o.reelOf = 1.5; emit(s, 'stagger', { id: o.id, x: o.x, y: o.y, z: 70 }); }
    if (o.phase === 1 && o.hp < o.max * B.half && !(o.after > 0 && o.open) && !(o.dash > 0)) { o.phase = 2; o.swings = 0; o.wave = null; emit(s, 'phase', { id: o.id, kind: o.kind, x: o.x, y: o.y, z: 90 }); noise(s, o.x, o.y, 500, 'shout', o.id); begin(s, o, { knight: 'spin', bear: 'roar', hunter: 'whistle' }[o.kind]); }
    if (o.mode === 'strike') { o.kx = o.ky = 0; strike(s, o, B, p, d, a); return; } // in the middle of a blow nothing moves it from the place it marked
    const outside = hypot(p.x - o.home[0], p.y - o.home[1]) > B.arena + 170; o.out = outside || !beast ? o.out + DT : max(0, o.out - DT * 2); o.up = p.z - o.z >= B.high ? o.up + DT : max(0, o.up - DT * 3);
    if (o.out > (beast ? 4 : 1.2) || d > 1500 || (o.up > 14 && !bare(o, p))) { quiet(o); o.mode = 'idle'; o.t = 0; o.path = null; return; }
    o.act = 'watch'; o.k = 0; o.open = false; o.rear = abs(a) > 1.5 && d < 170 ? o.rear + DT : max(0, o.rear - DT); if (!o.wave) o.tell = null; if (o.up > 1.2 && o.kind !== 'hunter') beyond(s, o, B, p, d, a); else MIND[o.kind](s, o, B, p, d, a, flat, outside);
  }
  /* Seconds until he may strike again: long after he has hurt you, short when he has not touched you for a while. */
  const pause = (s, o) => (0.4 + WW.rnd(s) * 0.6) * WW.BOSS[o.kind].match.rest[o.big] * (1.6 - 1.1 * o.sore / 12);
  /* The stronger the wolf, the more it takes. Settled once, when the fight begins. */
  function match(o, B, p) { const k = o.hp / o.max; o.big = clamp(p.might | 0, 0, 3); o.max = Math.round(B.hp * WW.BOSS[o.kind].match.hp[o.big]); o.hp = o.was = o.max * k; }

  /* From the wind-up through the blow to the opening after it. */
  function strike(s, o, B, p, d, a) {
    const M = o.move, T = o.tell, high = (M && M.high) || B.high;
    if (o.due > 0) {
      if (o.due > LOCK) { face(o, a, B.turn * (M.dash ? 1.4 : 1)); mark(s, o, p); } o.due -= DT; o.wind = max(0, o.due); o.k = clamp(1 - o.due / o.len, 0, 1); const t = o.tell; if (t) { t.k = o.k; const u = (p.x - o.x) * cos(t.a) + (p.y - o.y) * sin(t.a); if (within(t, p.x, p.y, 24) && (M.fly || level(o, p, high + 30))) o.soon = o.wind + (M.fly ? max(0, u) / M.fly : M.dash ? max(0, u - o.r - p.r) / M.dash : 0); }
      if (M.fly && o.kind === 'hunter' && d < 62 + p.r && level(o, p, 40)) { stand(o, 1.9, 'fumble'); o.trick++; o.hop = 0; say(s, o, 'Keep off!', 1.6); emit(s, 'clack', { x: o.x, y: o.y, z: o.z + 30, id: o.id }); return; } // too close to aim: he drops it
      if (o.lead > 0 && o.due < LOCK) shift(o, o.heading, o.lead / LOCK); if (o.due > 0) return;
      if (t) t.k = 1; emit(s, 'strike', { id: o.id, kind: M.k, x: o.x, y: o.y, z: 60, boss: true }); if (M.k !== 'shove' && M.k !== 'hurl') o.swings++;
      if (M.dash) { o.dash = M.reach / M.dash; o.ran = 0; noise(s, o.x, o.y, 400, 'crash', o.id); return; } let hit = false;
      if (M.k === 'net') throwNet(s, o, p); else if (M.fly) shoot(s, o, p); else if (M.k === 'whistle') callHounds(s, o);
      else if (t && within(t, p.x, p.y) && level(o, p, high) && bare(o, p)) hit = harm(s, o, M.dmg, o, M);
      if (M.ahead) { const [x, y] = heart(t, M); if (M.wave) o.wave = { x, y, r: 20, to: M.wave, hit }; emit(s, 'crash', { x, y, z: o.z, r: M.wave || M.reach, boss: true }); noise(s, o.x, o.y, 500, 'crash', o.id); }
      o.tell = null; o.after = o.openOf = hit ? max(PROUD, M.after) : M.after; o.open = true; if (hit) o.then = null; return;
    }
    if (o.dash > 0) { // straight along the line it showed, to its end
      const c = cos(T.a), n = sin(T.a), u = (p.x - T.x) * c + (p.y - T.y) * n, x = o.x, y = o.y; o.dash -= DT; o.heading = T.a; o.speed = M.dash; shift(o, T.a, M.dash); o.ran += (o.x - x) * c + (o.y - y) * n; const gap = u - o.ran - o.r - p.r, inn = within(T, p.x, p.y) && level(o, p, 60);
      if (inn && gap > -2 * o.r) o.soon = max(0, gap) / M.dash;
      if (inn && gap < 6 && gap > -2 * o.r - p.r && harm(s, o, M.dmg, o, M)) { quiet(o); o.after = o.openOf = max(PROUD, M.after); o.open = true; }
      else if (o.ran > T.r - o.r - 20 || o.dash <= 0 || (o.x - x) * c + (o.y - y) * n < M.dash * DT * 0.3) {
        emit(s, o.end === 'edge' ? 'clang' : 'crash', { x: o.x + c * o.r, y: o.y + n * o.r, z: o.z + 40, boss: true }); noise(s, o.x, o.y, 600, 'crash', o.id);
        if (o.end === 'edge') stand(o, 1.6, o.phase > 1 ? 'pant' : 'choke'); else { stand(o, o.phase > 1 ? 2.1 : 2.4, 'stun'); o.trick++; o.hurt = 0.25; const was = o.hp; o.hp = max(1, o.hp - o.max * 0.04); o.was = o.hp; emit(s, 'hit', { x: o.x, y: o.y, z: o.z + 60, n: was - o.hp, who: 'boss', id: o.id }); } // its own weight against the wall
      }
      return;
    }
    if (o.after > 0) { o.after -= DT; o.speed = 0; o.block = 0; if (M && o.act === M.k && o.after < M.after * 0.4) o.k = 0; if (o.after > 0) return; }
    o.open = false; if (o.then && o.then.length) { const l = o.then; begin(s, o, l[0], l.slice(1)); } else { o.mode = 'fight'; o.act = 'watch'; o.then = null; o.rest = pause(s, o); }
  }
  /* A blow into the ground runs outward. In the air it passes under you. */
  function ripple(s, o, p) {
    const w = o.wave; w.r += WAVE * DT; if (w.r > w.to) { o.wave = null; if (o.tell && o.tell.shape === 'ring') o.tell = null; return; } const d = hypot(p.x - w.x, p.y - w.y), low = p.z - geo.world.ground(p.x, p.y) < 16; if (!(o.due > 0)) o.tell = { shape: 'ring', x: w.x, y: w.y, a: 0, half: PI, r: w.r, w: RING, k: w.r / w.to, key: 'jump' };
    if (w.hit || !low || !bare(o, p) || !geo.sees(w.x, w.y, o.z + 30, p.x, p.y, p.z + 30)) return; if (d > w.r && d < w.to + 10) o.soon = min(o.soon, max(0, d - w.r - RING / 2) / WAVE); if (abs(d - w.r) < RING / 2) { w.hit = true; if (harm(s, o, 9, { x: w.x, y: w.y, name: o.name }, { push: 260 })) emit(s, 'trip', { x: p.x, y: p.y, z: p.z }); }
  }
  /* You are up somewhere he cannot reach: he comes out from under you, and the knight throws stones, and the bear roars until you fall. Nobody is worn down from a wall. */
  function beyond(s, o, B, p, d, a) {
    const see = bare(o, p); if (o.up > 4) { o.hp = min(o.max, o.hp + o.max * 0.012 * DT); o.was = o.hp; } o.swings = min(o.swings, 2);
    if (o.kind === 'bear') { if (d < 200 && o.rest <= 0) { begin(s, o, 'roar'); return; } if (d > 170) chase(s, o, p.x, p.y, B.run, B.turn); else { o.speed = 0; face(o, a, B.turn); } return; }
    if (see && d > 130 && d < 540 && o.rest <= 0 && abs(a) < 0.5) { begin(s, o, 'hurl'); o.rest = 1; return; }
    if (d < 170 || !see) { const h = hypot(o.home[0] - p.x, o.home[1] - p.y), b = h > 200 ? atan2(o.home[1] - p.y, o.home[0] - p.x) : atan2(o.y - p.y, o.x - p.x), r = see ? 230 : 260 + (o.t % 6) * 20; chase(s, o, p.x + cos(b) * r, p.y + sin(b) * r, B.run, 5); } else { o.speed = 0; face(o, a, B.turn * 1.5); }
  }

  // ---- The knight: slow, wide, safe behind his shield, and out of breath after every third blow
  const DRAG = (WW.DRAG = 165); // walking on you from further off than this he lets the sword hang and pulls its point over the stone (js/figures.js draws it so), and that is heard at every step
  const drags = (s, o, d) => { if (d > DRAG && s.frame % 42 === 0) emit(s, 'stalk', { id: o.id, x: o.x, y: o.y, z: o.z }); };
  const MIND = {
    knight(s, o, B, p, d, a, flat, outside) {
      if (o.swings >= 3) { const clean = !o.landed; stand(o, (o.phase > 1 ? 2.3 : 2.7) + (clean ? 0.6 : 0), 'tired'); o.swings = o.landed = 0; o.trick++; emit(s, 'tired', { id: o.id, x: o.x, y: o.y, z: 80 }); return; } // none of the three touched you: he is slower to get his breath back
      if (abs(a) < 1.05) { if (o.block > 0.2) o.clangs++; o.block = 0.12; o.act = 'guard'; } else { o.block = 0; }
      const R = MOVE.knightsweep.reach; if (o.rear > 0.7 && flat && d < R - 4 + p.r) { o.rear = 0; begin(s, o, 'spin'); return; } // you keep to his back: he goes all the way round
      if (o.clangs > 24 && d < R - 14) { o.clangs = 0; begin(s, o, 'shove'); return; } // you keep beating on the shield
      if (o.rest <= 0 && flat && abs(a) < 1.3) {
        if (d < R + p.r - 8) { const r = WW.rnd(s), left = 2 - o.swings; if (o.phase > 1 && r < 0.25) begin(s, o, 'spin'); else if (r < 0.62) begin(s, o, 'sweep', left > 0 && WW.rnd(s) < 0.6 ? ['back'] : null); else begin(s, o, 'slam'); return; }
        if (d < 270 && abs(a) < 0.5) { if (o.big >= MOVE.knightlunge.big && WW.rnd(s) < 1.6 * DT) { begin(s, o, 'lunge'); return; } if (d < MOVE.knightslam.reach + p.r + 10 && WW.rnd(s) < 0.6 * DT) { begin(s, o, 'slam'); return; } }
      }
      if (outside && d > 200) { o.speed = 0; face(o, a, B.turn); return; }
      if (d > R - 26 + p.r) { if (d < 300) drags(s, o, d); chase(s, o, p.x, p.y, d > 300 ? B.run : B.walk * (o.phase > 1 ? 1.3 : 1), B.turn); } else { o.speed = 0; face(o, a, B.turn); }
    },
    // ---- The bear: charges in a straight line. Get a wall behind you, step aside, and it is yours for two seconds
    bear(s, o, B, p, d, a, flat, outside) {
      chain(s, o, p); const near = d < 74 + p.r + 6;
      if (o.back > 0) { o.back -= DT; o.act = 'step'; o.speed = 330; face(o, a, 6); const q = shift(o, o.heading + PI, 330); if (q.hits.length || o.back <= 0) { o.back = 0; begin(s, o, 'charge'); } return; } // makes room for a run
      if (o.rest <= 0 && abs(a) < 0.9) {
        if (near && flat) { const r = WW.rnd(s); if (r < 0.2 && p.z - o.z >= 60) begin(s, o, 'roar'); /* up on the wall: a run would go under you */ else if (r < 0.2) { o.back = 0.5; o.act = 'step'; } else if (r < 0.45) begin(s, o, 'rise'); else begin(s, o, 'swipe', WW.rnd(s) < (o.phase > 1 ? 0.75 : 0.45) ? (o.big > 1 && WW.rnd(s) < 0.5 ? ['other', 'rise'] : ['other']) : null); return; }
        if (d > 150 && !outside && p.z - o.z < 60 && WW.rnd(s) < (o.phase > 1 ? 3 : 1.6) * DT) { begin(s, o, 'charge'); return; }
      }
      if (outside && hypot(o.x - o.home[0], o.y - o.home[1]) > B.arena * 0.8) { o.speed = 0; face(o, a, B.turn); return; }
      if (!near) chase(s, o, p.x, p.y, d > 200 ? B.run : B.walk * 1.5, B.turn); else { o.speed = 0; face(o, a, B.turn); }
    },
    // ---- The huntsman: keeps you at a distance. Get close while he takes aim, and he drops what he was going to throw
    hunter(s, o, B, p, d, a, flat, outside) {
      if (o.back > 0) { o.back -= DT; o.act = 'step'; o.speed = 400; face(o, a, 9); const q = shift(o, atan2(o.y - p.y, o.x - p.x) + (o.id % 2 ? 0.35 : -0.35), 400); if (q.hits.length) o.back = 0; if (o.back <= 0) { o.rest = 0; begin(s, o, flat && WW.rnd(s) < 0.4 ? 'net' : 'shoot'); } return; }
      if (s.frame % 6 === 0) { o.sees = sight(s, o, 620, 1.2) > 0 && geo.ray(o.x, o.y, o.z + 46, p.x, p.y, p.z + 40) > 0.98; o.lost = o.sees ? 0 : (o.lost || 0) + 0.1; } // a stone between you: he comes round it
      const busy = s.animals.some((h) => h.own && h.hp > 0 && (h.due > 0 || h.dash > 0)); // one of them at a time
      if (o.rest <= 0 && !busy && o.fly <= 0 && abs(a) < 0.8) {
        if (d < 104 + p.r && flat) { if (o.hop <= 0 && WW.rnd(s) < 0.42) { o.back = 0.34; o.hop = 4.5; emit(s, 'dodge', { x: o.x, y: o.y, z: 0, id: o.id }); return; } begin(s, o, 'thrust', (o.phase > 1 || o.big > 2) && WW.rnd(s) < 0.5 ? ['thrust'] : null); return; }
        if (d > 130 && o.sees) { const r = WW.rnd(s); if (r < 1.6 * DT && d < 430 && flat) { begin(s, o, 'net'); return; } if (r < 3 * DT) { begin(s, o, 'shoot', o.phase > 1 || o.big > 1 ? ['shoot'] : null); return; } }
      }
      o.hop = max(0, (o.hop || 0) - DT); const want = p.stun > 0 ? 60 : 190; if (outside && d > 300) { o.speed = 0; face(o, a, B.turn); return; }
      if (d > want + 60 || (o.lost > 0.5 && d > 80 + p.r)) chase(s, o, p.x, p.y, p.stun > 0 ? B.run : B.walk * 1.5, B.turn); else { const side = o.id % 2 ? 1 : -1; o.speed = B.walk * 0.6; face(o, a, B.turn); shift(o, o.heading + side * 1.6, B.walk * 0.6); }
    },
  };
  /* The bear's chain runs from the post in the middle to its collar. Run across it on the ground while it is tight and you go down. */
  function chain(s, o, p) { const [hx, hy] = o.home, L = hypot(o.x - hx, o.y - hy); o.taut = L > 150; if (!o.taut || o.phase > 1 || p.stun > 0 || !p.ground || !WW.running(p) || p.z - o.z > 12 || o.tripT > s.time) return; const ux = (o.x - hx) / L, uy = (o.y - hy) / L, u = (p.x - hx) * ux + (p.y - hy) * uy, v = abs((p.y - hy) * ux - (p.x - hx) * uy); if (u > 30 && u < L - 60 && v < 10) { o.tripT = s.time + 3; if (WW.hurtPlayer(s, 3, null, { stun: 0.6 })) { p.safe = max(p.safe, GRACE); p.speed = 0; emit(s, 'trip', { x: p.x, y: p.y, z: p.z }); } } }

  // ---- What the huntsman throws, leaves and whistles for ------------------------------
  /* Both fly along the line he showed and no wider. */
  function throwNet(s, o, p) { const T = o.tell, v = o.move.fly, c = cos(T.a), n = sin(T.a), u = max(30, (p.x - o.x) * c + (p.y - o.y) * n); if (within(T, p.x, p.y, 24)) o.fly = u / v; s.nets.push({ x: o.x, y: o.y, z: o.z + 46, vx: c * v, vy: n * v, vz: (p.z - o.z) / max(0.2, u / v), r: 8, t: T.r / v, line: { shape: 'line', x: T.x, y: T.y, a: T.a, half: 0, r: T.r, w: T.w }, gone: 0, by: o.id }); }
  function shoot(s, o, p) { const T = o.tell, v = o.move.fly, c = cos(T.a), n = sin(T.a), u = max(30, (p.x - o.x) * c + (p.y - o.y) * n), h = 46; o.shot = T.r / v + 0.1; if (within(T, p.x, p.y, 24)) o.fly = u / v; if (!s.bolts) s.bolts = []; s.bolts.push({ x: o.x + c * 20, y: o.y + n * 20, z: o.z + h, vx: c * v, vy: n * v, vz: (p.z + 34 - o.z - h) / (u / v), t: T.r / v, dmg: o.move.dmg * WW.BOSS[o.kind].match.harm[o.big] * temper(o), kind: o.move.k === 'hurl' ? 'stone' : 'shot', name: o.name, line: { shape: 'line', x: T.x, y: T.y, a: T.a, half: 0, r: T.r, w: T.w } }); emit(s, o.move.k === 'hurl' ? 'throw' : 'shoot', { x: o.x, y: o.y, z: o.z + h, id: o.id }); }
  function callHounds(s, o) {
    const l = s.animals.filter((h) => h.master === o.id && h.hp > 0); for (let i = l.length; i < HOUND.n + (o.big > 2 ? 1 : 0); i++) { const a = WW.rnd(s) * 6.28, x = o.home[0] + cos(a) * 470, y = o.home[1] + sin(a) * 470, q = geo.push(x, y, HOUND.r, geo.world.ground(x, y), 30), z = geo.world.ground(q.x, q.y); s.animals.push({ id: s.next++, group: 'animal', kind: 'boar', breed: 'hound', own: true, master: o.id, look: i, x: q.x, y: q.y, z, px: q.x, py: q.y, pz: z, home: [q.x, q.y, z], r: HOUND.r, tall: HOUND.tall, hp: HOUND.hp * (1 + 0.5 * o.big), heading: a + PI, mode: 'hunt', act: 'run', t: 0, speed: 0, vz: 0, due: 0, dash: 0, rest: 0.6 + i * 1.1, lie: 0, stagger: 0.25, tell: null }); }
    noise(s, o.x, o.y, 700, 'shout', o.id);
  }
  /* The hounds run rings around you and come in one at a time, never while he is about to strike. animals.js leaves them alone: they are moved here. */
  function hounds(s, p) {
    let busy = false, gone = false; for (const h of s.animals) if (h.own && h.hp > 0 && (h.due > 0 || h.dash > 0)) busy = true;
    for (const h of s.animals) {
      if (!h.own) continue; if (h.mode === 'gone') { gone = true; continue; } if (h.hp <= 0) { h.t = max(h.t, 0) + DT; h.tell = null; continue; }
      const m = s.bosses.find((o) => o.id === h.master); if (h.stagger > 0.26) h.lie = max(h.lie, h.stagger); h.stagger = 0.25; h.t += DT; h.rest = max(0, h.rest - DT); h.act = 'run';
      if (!m || m.hp <= 0 || m.mode === 'idle' || p.form !== 'wolf') { h.mode = 'hunt'; h.due = h.dash = 0; h.tell = null; if (h.t > 25 || hypot(h.home[0] - h.x, h.home[1] - h.y) < 40) { h.mode = 'gone'; gone = true; } else walk(s, h, h.home[0], h.home[1], 200, DT, 6); continue; }
      h.t = 0; if (h.lie > 0) { h.lie -= DT; h.speed = 0; h.due = h.dash = 0; h.tell = null; h.act = 'down'; continue; }
      const d = hypot(p.x - h.x, p.y - h.y), a = atan2(p.y - h.y, p.x - h.x), T = h.tell;
      if (h.due > 0) {
        h.act = 'crouch'; h.speed = 0; if (h.due > HOUND.lock) h.heading = a; h.tell = houndLine(h, p, 1 - h.due / HOUND.wind); if (within(h.tell, p.x, p.y, 20)) m.soon = min(m.soon, h.due + max(0, d - h.r - p.r) / HOUND.speed); h.due -= DT;
        if (h.due <= 0) { h.dash = HOUND.leap / HOUND.speed; h.ran = 0; h.tell.k = 1; h.vx = cos(h.heading) * HOUND.speed; h.vy = sin(h.heading) * HOUND.speed; emit(s, 'strike', { id: h.id, kind: 'hound', x: h.x, y: h.y, z: 20 }); } continue; }
      if (h.dash > 0 && T) {
        h.dash -= DT; h.act = 'leap'; h.speed = HOUND.speed; const q = geo.push(h.x + h.vx * DT, h.y + h.vy * DT, h.r, h.z, 28); h.x = q.x; h.y = q.y; h.z = geo.floorAt(h.x, h.y, h.z); h.ran += HOUND.speed * DT; const u = (p.x - T.x) * cos(T.a) + (p.y - T.y) * sin(T.a), low = abs(p.z - h.z) < 34, inn = low && within(T, p.x, p.y); if (low && within(T, p.x, p.y, 24) /* he may still run into it */ && u > h.ran - 20) m.soon = min(m.soon, max(0, u - h.ran - h.r - p.r) / HOUND.speed);
        if (inn && abs(u - h.ran) < h.r + p.r + 4) { harm(s, m, HOUND.dmg, { x: h.x, y: h.y, name: 'the huntsman’s hounds' }, { push: 90 }); h.dash = 0; } if (h.dash <= 0) { h.tell = null; h.rest = 2 + WW.rnd(s) * 1.6; } continue; }
      h.tell = null; if (h.rest <= 0 && !busy && d < 175 && p.z - h.z < 40 && !(m.due > 0) && !(m.fly > 0) && !(m.then && m.then.length) && !(m.back > 0) && p.safe <= 0) { h.due = HOUND.wind; busy = true; m.rest = max(m.rest, HOUND.wind + 0.35); emit(s, 'windup', { id: h.id, kind: 'hound', x: h.x, y: h.y, z: 30, t: HOUND.wind }); continue; }
      const ring = a + PI + (h.look % 2 ? 0.75 : -0.75) * (h.look > 1 ? 2.4 : 1); walk(s, h, p.x + cos(ring) * 150, p.y + sin(ring) * 150, HOUND.run * (d < 200 ? 0.8 : 1), DT, 8);
      const e = hypot(h.x - m.home[0], h.y - m.home[1]); if (e > WW.BOSS.hunter.arena + 80) { h.x = m.home[0] + (h.x - m.home[0]) / e * (WW.BOSS.hunter.arena + 80); h.y = m.home[1] + (h.y - m.home[1]) / e * (WW.BOSS.hunter.arena + 80); }
    }
    if (gone) s.animals = s.animals.filter((h) => !(h.own && h.mode === 'gone'));
  }
  const houndLine = (h, p, k) => ({ shape: 'line', x: h.x, y: h.y, a: h.heading, half: 0, r: HOUND.leap + h.r + p.r, w: 2 * (h.r + p.r), k, key: 'dodge' });
  /* Nets in the air, traps in the grass, and tearing yourself out of either: press anything, quickly. */
  function things(s, p, inp) {
    if (!s.nets) s.nets = []; if (!s.traps) s.traps = [];
    if (s.nets.length) { for (const n of s.nets) { n.t -= DT; n.r = min(26, n.r + 60 * DT); n.x += n.vx * DT; n.y += n.vy * DT; n.z = max(geo.world.ground(n.x, n.y) + 20, n.z + n.vz * DT); if (within(n.line, p.x, p.y) && hypot(p.x - n.x, p.y - n.y) < p.r + 26 && n.z > p.z - 20 && n.z < p.z + p.tall + 14) { n.t = 0; if (p.safe <= 0 && WW.hurtPlayer(s, 1, null, { stun: 1.25 })) { p.safe = GRACE; p.caught = 'net'; p.speed = p.vx = p.vy = 0; emit(s, 'net', { x: p.x, y: p.y, z: p.z }); } } } s.nets = s.nets.filter((n) => n.t > 0); }
    if (p.x < 5400 && p.form === 'wolf' && p.ground && p.state === 'free') for (const q of s.traps) { if (!q.set || abs(q.x - p.x) > 30 || hypot(q.x - p.x, q.y - p.y) > q.r + p.r * 0.5 || abs(p.z - q.z) > 12) continue; if (WW.hurtPlayer(s, 7, { x: q.x, y: q.y, name: 'a trap in the grass' }, { push: 0, stun: 1 })) { q.set = false; q.t = 0; p.caught = 'trap'; p.x = q.x; p.y = q.y; p.speed = p.vx = p.vy = 0; p.safe = max(p.safe, 0.9); /* he does not strike a wolf that cannot move */ emit(s, 'trap', { x: q.x, y: q.y, z: q.z }); } }
    if (s.frame % 60 === 0) for (const q of s.traps) if (!q.set && (q.t += 1) > 45 && hypot(q.x - p.x, q.y - p.y) > 500) q.set = true;
    if (!p.caught) return; if (p.stun <= 0 || s.over) { p.caught = null; return; }
    const key = (inp.x || inp.y ? 1 + ((atan2(inp.y, inp.x) * 2) | 0) : 0) + (inp.jump ? 20 : 0) + (inp.attack || inp.dodge || inp.heavy ? 40 + (s.frame % 2) : 0); if (key && key !== p.caughtKey) { p.stun -= 0.14; emit(s, 'tear', { x: p.x, y: p.y, z: p.z }); } p.caughtKey = key; s.tip = { key: 'any', text: 'tear free' };
  }
  /* One line of advice: what each of them cannot help, until you have made it happen twice, and the moment when it does. */
  const HELP = { knight: ['After three blows he is spent', 'He is spent. Now'], bear: ['Step aside and let it run into the wall', 'It is dazed. Now'], hunter: ['Get close while he takes aim', 'He has dropped it. Now'] };
  function coach(s, p) {
    if (p.caught || s.over || p.form !== 'wolf') return; const o = s.bosses.find((b) => b.hp > 0 && (b.mode === 'fight' || b.mode === 'strike') && abs(b.x - p.x) + abs(b.y - p.y) < 900); if (!o) return;
    const T = o.tell; if (T && T.key !== 'dodge' && o.fought < 40 && within(T, p.x, p.y, T.key === 'jump' ? 130 : 0) && !(o.wave && o.wave.hit)) { s.tip = T.key === 'jump' ? { key: 'Space', text: 'Jump over it', act: 'wave' } : { key: 'Shift', text: 'Get out of the ring', act: 'ring' }; return; }
    if (o.open && o.openOf > 1.2 && o.after > 0.25 && o.trick < 4) s.tip = { key: 'Click', text: /tired|stun|fumble/.test(o.act) ? HELP[o.kind][1] : 'It is open. Now', act: 'open' }; else if (o.trick < 2 && o.fought > 5 && o.fought % 14 < 6) s.tip = { key: '', text: HELP[o.kind][0], act: 'trick' };
  }

  // ---- Drawing what only this file knows: where a blow will hurt, the wave it sends out, the bear's post and chain, nets and traps ----
  /* One line in view.js calls it. Heights go in the middle, as everywhere in the drawing. Warm: get out of the way. Pale: jump over it. Gold: it is open, go in. */
  const HOT = [1, 0.42, 0.12], COLD = [0.7, 0.86, 1], GOLD = [1, 0.8, 0.36], A = [0, 0, 0], Q = [0, 0, 0], R = [0, 0, 0], S = [0, 0, 0], c0 = [0, 0, 0, 0], c1 = [0, 0, 0, 0];
  let top = null; const soil = (P, x, y) => { P[0] = x; P[2] = y; P[1] = top === null ? geo.world.ground(x, y) + 2.4 : top; };
  /* Four corners lying on the ground, colour strength k0 along the first side and k1 along the second. */
  function sheet(G, ax, ay, bx, by, cx, cy, dx, dy, c, k0, k1) { soil(A, ax, ay); soil(Q, bx, by); soil(R, cx, cy); soil(S, dx, dy); for (let i = 0; i < 3; i++) c0[i] = c1[i] = c[i]; c0[3] = k0; c1[3] = k1; G.tri(A, Q, R, c0, c0, c1); G.tri(A, R, S, c0, c1, c1); }
  /* Part of a ring from r0 to r1, half an angle to each side of a. */
  function band(G, x, y, a, half, r0, r1, c, k0, k1) { const n = max(4, ceil(half * 9)), rough = x < 5400 ? max(1, ceil((r1 - r0) / 45)) : 1; for (let j = 0; j < rough; j++) { const e = j / rough, f = (j + 1) / rough, q0 = r0 + (r1 - r0) * e, q1 = r0 + (r1 - r0) * f, m0 = k0 + (k1 - k0) * e, m1 = k0 + (k1 - k0) * f; let u = a - half, cu = cos(u), su = sin(u); for (let i = 1; i <= n; i++) { const v = a - half + 2 * half * i / n, cv = cos(v), sv = sin(v); sheet(G, x + cu * q0, y + su * q0, x + cv * q0, y + sv * q0, x + cv * q1, y + sv * q1, x + cu * q1, y + su * q1, c, m0, m1); cu = cv; su = sv; } } }
  /* A strip along a heading, from u0 to u1, and across it from v0 to v1. Strength k0 at v0 and k1 at v1, or with `long` from u0 to u1. */
  function strip(G, x, y, a, u0, u1, v0, v1, c, k0, k1, long) { const C = cos(a), N = sin(a), n = x < 5400 ? max(1, ceil((u1 - u0) / 45)) : 1, at = (u, v) => [x + C * u - N * v, y + N * u + C * v]; for (let i = 0; i < n; i++) { const e = u0 + (u1 - u0) * i / n, f = u0 + (u1 - u0) * (i + 1) / n, p = at(e, v0), q = at(e, v1), r = at(f, v1), t = at(f, v0); if (long) sheet(G, p[0], p[1], q[0], q[1], r[0], r[1], t[0], t[1], c, k0 + (k1 - k0) * i / n, k0 + (k1 - k0) * (i + 1) / n); else sheet(G, p[0], p[1], t[0], t[1], r[0], r[1], q[0], q[1], c, k0, k1); } }
  /* Its edge is where the harm ends. The light inside runs out toward the edge and gets there with the blow. */
  function show(G, T, night, far) {
    if (!T || !(T.r > 0) || !/^(arc|line|disc|ring)$/.test(T.shape) || !isFinite(T.x + T.y + T.a + T.w)) return; const k = clamp(T.k || 0, 0, 1), c = T.key === 'jump' ? COLD : HOT, m = far * (night ? 1 : 1.5), last = k > 0.62 ? 1 : 0, ed = (0.4 + 0.35 * k + 0.15 * last) * m, b0 = 0.1 * m, f0 = 0.06 * m, f1 = (0.26 + 0.2 * k) * m, w = 3.4 + 2 * last;
    if (T.shape === 'ring') { const h = T.w / 2, e = (0.75 - 0.35 * k) * m; band(G, T.x, T.y, 0, PI, max(1, T.r - h), T.r, c, 0.1 * m, e); band(G, T.x, T.y, 0, PI, T.r, T.r + h, c, e, 0.05 * m); return; }
    if (T.shape === 'line') { const h = T.w / 2, r = T.r; strip(G, T.x, T.y, T.a, 0, r, -h, h, c, b0, b0); strip(G, T.x, T.y, T.a, 0, r * k, -h, h, c, f0, f1, 1); for (const v of [-1, 1]) { strip(G, T.x, T.y, T.a, 0, r, v * h, v * (h - w), c, ed, 0); strip(G, T.x, T.y, T.a, 0, r, v * h, v * (h + 2), c, ed, 0); } strip(G, T.x, T.y, T.a, r - w, r, -h, h, c, 0, ed, 1); return; }
    const g = T.shape === 'disc' ? PI : T.half || 1; band(G, T.x, T.y, T.a, g, 0, T.r, c, b0, b0); if (k > 0.02) band(G, T.x, T.y, T.a, g, 0, T.r * k, c, f0, f1); band(G, T.x, T.y, T.a, g, T.r - w, T.r, c, 0, ed); band(G, T.x, T.y, T.a, g, T.r, T.r + 2, c, ed, 0);
    if (g < PI) for (const v of [-1, 1]) { strip(G, T.x, T.y, T.a + v * g, 12, T.r, 0, -v * w, c, ed, 0); strip(G, T.x, T.y, T.a + v * g, 12, T.r, 0, v * 2, c, ed, 0); }
  }
  /* On a wall, a stone or a heap of hay the light on the ground is out of sight: then the place under its own feet glows. */
  function foot(G, o, p, night, far) { const T = o.tell, B = WW.BOSS[o.kind], M = o.move; if (!T || !B || T.shape === 'ring' || !p.ground || p.z - geo.world.ground(p.x, p.y) < 12 || !within(T, p.x, p.y) || !level(o, p, (M && M.high) || B.high)) return; const k = clamp(T.k || 0, 0, 1), m = far * (night ? 1 : 1.5), r = p.r + 12; top = p.z + 2; band(G, p.x, p.y, 0, PI, 0, r * k, HOT, 0.1 * m, 0.45 * m); band(G, p.x, p.y, 0, PI, r - 5, r, HOT, 0, (0.5 + 0.4 * k) * m); top = null; }
  WW.signs = false; // "Signs in a fight" in the settings (main.js): marked ground, rings, words and light on a weapon that say what is coming. Off, only the body of whoever strikes says it. The rules never ask
  WW.bossArt = function (G, s, me, night) {
    const signs = WW.signs, iron = WW.ironC || (WW.ironC = WW.hex('#7f868e')), rope = WW.ropeC || (WW.ropeC = WW.hex('#b9a57c')), oak = WW.oakC || (WW.oakC = WW.hex('#4a3826')), dust = [0.55, 0.48, 0.4], breath = night ? [0.62, 0.68, 0.8] : [0.95, 0.96, 1];
    for (const o of s.bosses) {
      const D = abs(o.x - me.x) + abs(o.y - me.y); if (D > 2600) continue; const far = clamp((2000 - D) / 800, 0, 1), M = o.move;
      if (o.hp > 0 && far > 0) {
        if (signs) show(G, o.tell, night, far); if (signs) foot(G, o, s.player, night, far); if (signs && o.tell && o.due > 0 && M && M.wave) band(G, ...heart(o.tell, M), 0, PI, M.wave - 4, M.wave, COLD, 0, (0.15 + 0.4 * o.k) * far * (night ? 1 : 1.5)); // as far as the wave will run
        if (signs && o.open && o.openOf > 0.7 && o.after > 0) { const q = clamp(o.after / o.openOf, 0, 1), r = (o.r || 16) + 12 + 44 * q, e = 0.55 * far * (night ? 1 : 1.4); band(G, o.x, o.y, 0, PI, r - 7, r, GOLD, 0, e); band(G, o.x, o.y, 0, PI, r, r + 3, GOLD, e, 0); } // closes as the moment passes
        if (signs && o.kind === 'knight' && (o.swings > 0 || o.act === 'tired')) { const n = o.act === 'tired' ? 3 : min(2, o.swings), c = cos(o.heading), v = sin(o.heading); for (let i = 0; i < 2 + 2 * n; i++) { const t = (o.t * (0.35 + 0.2 * n) + i / (2 + 2 * n)) % 1, w = sin(i * 2.4) * 7 * t; const a = o.heading + PI + (i - n - 0.5) * 0.62, r = 9 + 26 * t * t; G.sprite(o.x + cos(a) * r - v * w, o.z + 4 + 50 * (1 - t) * (1 - t), o.y + sin(a) * r + c * w, (9 + 5 * n) * (0.45 + t), breath, min(1, t * 5) * (1 - t) * (0.16 + 0.08 * n) * far, 0); } } // he has no breath: it is the cold that comes off his shoulders and sinks to the ground, and it shows how many blows he has left in him: thin, thicker, and then he has none
      }
      if (o.wave) { const w = o.wave, n = 22, f = 1 - w.r / w.to; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, x = w.x + cos(a) * w.r, y = w.y + sin(a) * w.r; G.sprite(x, geo.world.ground(x, y) + 6 + 10 * f, y, 14 + 10 * f, dust, 0.6 * f + 0.12, 0); } }
      if (o.kind === 'bear') { const [hx, hy] = o.home, z = geo.world.ground(hx, hy); G.cap(hx, z, hy, hx, z + 44, hy, 7, 6, oak); if (o.phase === 1 && o.mode !== 'gone') { const n = 9, L = hypot(o.x - hx, o.y - hy), sag = max(0, 1 - L / 240) * 22; let q = [hx, z + 26, hy]; for (let i = 1; i <= n; i++) { const t = i / n, r = [hx + (o.x - hx) * t, max(z + 2, z + 26 + (o.z + 38 - z - 26) * t - sin(t * PI) * (sag + 12)), hy + (o.y - hy) * t]; G.cap(q[0], q[1], q[2], r[0], r[1], r[2], 1.7, 1.7, iron); q = r; } } else G.cap(hx, z + 26, hy, hx + 26, z + 2, hy + 14, 1.7, 1.7, iron); }
    }
    if (signs) for (const h of s.animals) if (h.own && h.tell && h.hp > 0) show(G, h.tell, night, clamp((2000 - abs(h.x - me.x) - abs(h.y - me.y)) / 800, 0, 1));
    if (signs) for (const l of [s.bolts, s.nets]) for (const n of l || []) if (n.line) show(G, Object.assign({}, n.line, { k: 1 }), night, 0.6); // until it has flown
    for (const n of s.nets || []) web(G, n.x, n.z, n.y, n.r, 0.4, rope);
    if (s.player.caught === 'net') web(G, me.x, me.z + 40, me.y, 30, 1.1, rope);
    for (const q of s.traps || []) { if (abs(q.x - me.x) + abs(q.y - me.y) > 900) continue; for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI, b = a + PI / 4, r = q.r, x = q.x + cos(a) * r, y = q.y + sin(a) * r; G.cap(x, q.z + 1.6, y, q.x + cos(b) * r, q.z + 1.6, q.y + sin(b) * r, 1.3, 1.3, iron, 0.12); G.cap(x, q.z + 1.6, y, q.x + cos(a) * r * (q.set ? 1.05 : 0.3), q.z + (q.set ? 7 : 11), q.y + sin(a) * r * (q.set ? 1.05 : 0.3), 1.1, 0.3, iron, 0.12); } }
  };
  function web(G, x, h, y, r, deep, c) { for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI, b = a + 2 * PI / 7; for (let k = 0; k < 3; k++) { const e = [r, r * 0.8, r * 0.42][k], z = h + [-r * deep, 0, r * deep * 0.6][k], e2 = [r * 0.8, r * 0.42, 0][k], z2 = h + [0, r * deep * 0.6, r * deep * 0.85][k]; G.cap(x + cos(a) * e, z, y + sin(a) * e, x + cos(b) * e, z, y + sin(b) * e, 0.8, 0.8, c); G.cap(x + cos(a) * e, z, y + sin(a) * e, x + cos(a) * e2, z2, y + sin(a) * e2, 0.8, 0.8, c); } } }
  WW.mod.boss = { init, step, begin };
})(typeof globalThis !== 'undefined' ? globalThis : window);
