/* Three things in the region that can kill you: a knight at the keep, a bear in the pit, and a huntsman in the clearing.
 *
 * Every blow has the same shape: a wind-up you can read (o.due runs down to 0), the blow, then a moment in which it stands open.
 * For the figures: o.act is what it is doing, o.k how far through the wind-up it is (0 to 1), o.open when it can be hit freely.
 * For the rage: o.soon is how many seconds until harm reaches you, or 9. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, PI } = Math, { emit, noise, sight, walk, go } = WW.sim;
  const FAR = 9, KICK = 0.18; // the last moment of a wind-up no longer follows you, so stepping aside works

  /* wind: seconds of warning. reach and arc: where it hurts. after: how long it stands open. */
  WW.BOSS = {
    knight: { name: 'The Black Knight', at: 'keep', hp: 960, r: 16, tall: 84, high: 72, walk: 88, run: 185, turn: 2.3, arena: 390, see: 420, poise: 190, half: 0.5, moves: [
      { k: 'sweep', wind: 0.72, reach: 104, arc: 1.5, dmg: 25, push: 300, after: 0.3, step: 90 },
      { k: 'back', wind: 0.52, reach: 104, arc: 1.5, dmg: 21, push: 300, after: 0.35, step: 90 },
      { k: 'slam', wind: 1.0, reach: 124, arc: 0.55, dmg: 38, push: 420, stun: 0.5, after: 0.9, wave: 250 },
      { k: 'shove', wind: 0.46, reach: 62, arc: 1.0, dmg: 8, push: 460, after: 0.3 },
      { k: 'spin', wind: 0.85, reach: 118, arc: 9, dmg: 26, push: 380, after: 0.6 }] },
    bear: { name: 'Old Martin, the pit bear', at: 'pit', hp: 1400, r: 30, tall: 90, high: 92, walk: 95, run: 250, turn: 2.8, arena: 336, see: 420, poise: 230, half: 0.45, moves: [
      { k: 'swipe', wind: 0.52, reach: 74, arc: 1.15, dmg: 23, push: 320, after: 0.3, step: 110 },
      { k: 'other', wind: 0.46, reach: 74, arc: 1.15, dmg: 21, push: 320, after: 0.45, step: 110 },
      { k: 'charge', wind: 0.78, reach: 480, arc: 0.6, dmg: 31, push: 560, stun: 0.45, dash: 640, after: 0.5 },
      { k: 'rise', wind: 0.92, reach: 96, arc: 0.95, dmg: 34, push: 480, after: 1.5, wave: 190 },
      { k: 'roar', wind: 0.8, reach: 200, arc: 9, dmg: 3, push: 430, after: 0.5 }] },
    hunter: { name: 'The Huntsman', at: 'clearing', hp: 800, r: 13, tall: 74, high: 72, walk: 100, run: 255, turn: 5, arena: 520, see: 460, poise: 120, half: 0.5, moves: [
      { k: 'thrust', wind: 0.5, reach: 104, arc: 0.4, dmg: 22, push: 220, after: 0.75, step: 260 },
      { k: 'net', wind: 0.72, reach: 440, arc: 9, dmg: 0, push: 0, after: 0.5 },
      { k: 'shoot', wind: 0.7, reach: 620, arc: 9, dmg: 14, push: 90, after: 0.4 },
      { k: 'whistle', wind: 0.6, reach: 0, arc: 0, dmg: 0, push: 0, after: 0.3 }] },
  };
  const FURY = 1.1; // a wolf out of its mind does not cover itself
  const HOUND = { n: 2, hp: 44, r: 10, tall: 30, run: 330, wind: 0.5, dmg: 9 }, TRAPS = 6;
  const MOVE = {}; for (const k in WW.BOSS) for (const m of WW.BOSS[k].moves) MOVE[k + m.k] = m;

  function init(s) {
    s.traps = []; s.nets = [];
    for (const k in WW.BOSS) {
      const B = WW.BOSS[k], S = geo.world.spots[B.at]; if (!S) continue; const z = geo.world.ground(S.x, S.y);
      s.bosses.push({ id: s.next++, group: 'boss', kind: k, name: B.name, x: S.x, y: S.y, px: S.x, py: S.y, z, pz: z, home: [S.x, S.y], r: B.r, tall: B.tall, heading: 1.6, hp: B.hp, max: B.hp, was: B.hp, mode: 'idle', act: 'stand', k: 0, phase: 1, t: 0, wind: 0, due: 0, soon: FAR, dash: 0, after: 0, fly: 0, rest: 0, stagger: 0, poise: 0, reel: 0, hop: 0, back: 0, swings: 0, clangs: 0, out: 0, open: false, wave: null, speed: 0, move: null, then: null });
      if (k === 'hunter') for (let i = 0; i < TRAPS; i++) { const a = (i + 0.2 + WW.rnd(s) * 0.6) / TRAPS * 2 * PI, d = 170 + WW.rnd(s) * 230, x = S.x + cos(a) * d, y = S.y + sin(a) * d; s.traps.push({ x, y, z: geo.world.ground(x, y), r: 13, set: true, t: 0 }); }
    }
  }

  function step(s, inp) {
    const p = s.player;
    for (const o of s.bosses) {
      o.t += DT; if (o.mode === 'dead' || o.mode === 'gone') { if (o.act !== 'dead') { o.act = 'dead'; o.open = false; o.wave = null; o.soon = FAR; o.t = 0; } continue; }
      if (o.mode === 'idle' && abs(p.x - o.x) + abs(p.y - o.y) > 2600) { o.hp = min(o.max, o.hp + 8 * DT); o.was = o.hp; o.speed = 0; if (hypot(o.home[0] - o.x, o.home[1] - o.y) > 60) { o.x = o.px = o.home[0]; o.y = o.py = o.home[1]; o.z = o.pz = geo.world.ground(o.x, o.y); } continue; }
      think(s, o, WW.BOSS[o.kind], p); if (o.wave) ripple(s, o, p); hold(o, WW.BOSS[o.kind]);
    }
    hounds(s, p); things(s, p, inp || {}); if (WW.sum) WW.sum(s);
  }

  // ---- What all three share -------------------------------------------------------
  const quick = (o) => (o.phase > 1 ? 0.88 : 1);
  function begin(s, o, k, then) { const M = MOVE[o.kind + k]; o.move = M; o.mode = 'strike'; o.act = k; o.due = o.wind = max(0.46, M.wind * quick(o)); o.len = o.due; o.k = 0; o.after = 0; o.dash = 0; o.open = false; o.block = 0; o.speed = 0; o.path = null; o.then = then || null; emit(s, 'windup', { id: o.id, kind: k, x: o.x, y: o.y, z: 80, boss: true }); }
  const stand = (o, secs, act) => { o.mode = 'strike'; o.act = act; o.due = o.dash = o.wind = 0; o.after = secs; o.open = true; o.block = 0; o.speed = 0; o.then = null; };
  /* Nobody leaves their ground. Says whether it was at the edge. */
  function hold(o, B) { const dx = o.x - o.home[0], dy = o.y - o.home[1], d = hypot(dx, dy); if (d <= B.arena || o.mode === 'idle') return false; o.x = o.home[0] + dx / d * B.arena; o.y = o.home[1] + dy / d * B.arena; return true; }
  function shift(o, a, v) { const q = geo.push(o.x + cos(a) * v * DT, o.y + sin(a) * v * DT, o.r, o.z, o.tall); o.x = q.x; o.y = q.y; o.z = geo.floorAt(o.x, o.y, o.z); return q; }
  const face = (o, a, rate) => { o.heading = wrap(o.heading + clamp(a, -rate * DT, rate * DT)); };
  const danger = (o, M, p, d, a) => d < M.reach + p.r + 26 && abs(a) < M.arc + 0.5 && M.dmg > 0 && abs(p.z - o.z) < 110;

  function think(s, o, B, p) {
    const d = hypot(p.x - o.x, p.y - o.y), a = wrap(atan2(p.y - o.y, p.x - o.x) - o.heading), beast = p.form === 'wolf' && !s.over, got = max(0, o.was - o.hp), level = abs(p.z - o.z) < B.high; o.was = o.hp; o.soon = o.fly > 0 ? (o.fly -= DT) : FAR; o.rest = max(0, o.rest - DT);
    const hunts = p.rage && p.rage.boss === o.id && d < 460;
    if (o.mode === 'idle') {
      const far = hypot(o.home[0] - o.x, o.home[1] - o.y); o.act = 'stand'; o.open = false; o.k = 0; o.hp = min(o.max, o.hp + 14 * DT); o.was = o.hp; if (o.hp === o.max) o.phase = 1;
      if (far > 60) go(s, o, o.home[0], o.home[1], B.walk, DT); else { o.speed = 0; o.heading = wrap(o.heading + sin(o.t * 0.4) * 0.3 * DT); }
      if (beast && (got > 0 || hunts || (d < B.see && hypot(p.x - o.home[0], p.y - o.home[1]) < B.arena + 120 && sight(s, o, B.see, 2.2)))) { o.mode = 'fight'; o.t = 0; o.out = 0; o.swings = 0; o.poise = 0; o.rest = 0.7; o.path = null; emit(s, 'boss', { id: o.id, kind: o.kind, x: o.x, y: o.y, z: 80 }); if (o.kind === 'hunter') begin(s, o, 'whistle'); }
      return;
    }
    // Enough harm in a short time and it reels: that is what a small wolf is after
    o.poise = max(0, o.poise - 16 * DT) + got; if (o.poise > B.poise && !(o.reel > 0)) { o.poise = 0; o.reel = 5; o.swings = 0; stand(o, 1.5, 'reel'); emit(s, 'stagger', { id: o.id, x: o.x, y: o.y, z: 70 }); } o.reel = max(0, (o.reel || 0) - DT);
    if (o.phase === 1 && o.hp < o.max * B.half && !(o.after > 0 && o.open)) { o.phase = 2; o.swings = 0; emit(s, 'phase', { id: o.id, kind: o.kind, x: o.x, y: o.y, z: 90 }); noise(s, o.x, o.y, 500, 'shout', o.id); begin(s, o, { knight: 'spin', bear: 'roar', hunter: 'whistle' }[o.kind]); }
    if (o.mode === 'strike') { strike(s, o, B, p, d, a); return; }
    const outside = hypot(p.x - o.home[0], p.y - o.home[1]) > B.arena + 170; o.out = outside || !beast ? o.out + DT : max(0, o.out - DT * 2); if (o.out > (beast ? 4 : 1.2) || d > 1500) { o.mode = 'idle'; o.t = 0; o.path = null; o.soon = FAR; return; }
    o.act = 'watch'; o.k = 0; o.open = false; MIND[o.kind](s, o, B, p, d, a, level, outside);
  }

  /* From the wind-up through the blow to the opening after it. */
  function strike(s, o, B, p, d, a) {
    const M = o.move;
    if (o.due > 0) {
      if (o.due > KICK) face(o, a, B.turn * (M.dash ? 1.4 : 1)); o.due -= DT; o.wind = max(0, o.due); o.k = clamp(1 - o.due / o.len, 0, 1); if (danger(o, M, p, d, a) && !M.dash) o.soon = max(0, o.due) + (M.k === 'shoot' ? d / 1050 : 0);
      if (M.step && o.due < 0.22 && d > o.r + p.r + 8) shift(o, o.heading, M.step * 2); if (o.due > 0) return;
      emit(s, 'strike', { id: o.id, kind: M.k, x: o.x, y: o.y, z: 60, boss: true }); o.swings++;
      if (M.dash) { o.dash = 1.15; noise(s, o.x, o.y, 400, 'crash', o.id); return; }
      if (M.k === 'net') throwNet(s, o, p, d); else if (M.k === 'shoot') shoot(s, o, p, d); else if (M.k === 'whistle') callHounds(s, o);
      else if (d < M.reach + p.r && abs(a) < M.arc && abs(p.z - o.z) < B.high) WW.hurtPlayer(s, M.dmg * (p.rage ? FURY : 1), o, M);
      if (M.wave) { o.wave = { x: o.x + (M.k === 'slam' ? cos(o.heading) * 70 : 0), y: o.y + (M.k === 'slam' ? sin(o.heading) * 70 : 0), r: 20, to: M.wave, hit: false }; emit(s, 'crash', { x: o.wave.x, y: o.wave.y, z: o.z, r: M.wave, boss: true }); noise(s, o.x, o.y, 500, 'crash', o.id); }
      o.after = M.after; o.open = true; return;
    }
    if (o.dash > 0) {
      o.dash -= DT; o.speed = M.dash; face(o, a, abs(a) < 1 ? 0.55 : 0); const q = shift(o, o.heading, M.dash); if (abs(a) < 0.5) o.soon = max(0, (d - o.r - p.r) / M.dash);
      if (d < o.r + p.r + 12 && abs(p.z - o.z) < 60) { WW.hurtPlayer(s, M.dmg * (p.rage ? FURY : 1), o, M); o.dash = 0; o.after = M.after; o.open = true; }
      else if (q.hits.length && -(q.nx * cos(o.heading) + q.ny * sin(o.heading)) > 0.35) { emit(s, 'crash', { x: o.x, y: o.y, z: 40, boss: true }); noise(s, o.x, o.y, 600, 'crash', o.id); o.then = o.phase > 1 && WW.rnd(s) < 0.35 ? ['charge'] : null; const t = o.then; stand(o, t ? 1.1 : 2.3, 'stun'); o.then = t; }
      else if (hypot(o.x - o.home[0], o.y - o.home[1]) > B.arena) { emit(s, 'clang', { x: o.x, y: o.y, z: 50 }); stand(o, 1.5, 'choke'); }
      else if (o.dash <= 0) { o.after = M.after; o.open = true; } return;
    }
    if (o.after > 0) { o.after -= DT; o.speed = 0; o.block = 0; if (o.act === M.k && o.after < M.after * 0.4) o.k = 0; if (o.after > 0) return; }
    o.open = false; if (o.then && o.then.length) { const l = o.then; begin(s, o, l[0], l.slice(1)); } else { o.mode = 'fight'; o.act = 'watch'; o.rest = 0.25 + WW.rnd(s) * 0.45; }
  }
  /* A blow into the ground runs outward. In the air it passes under you. */
  function ripple(s, o, p) { const w = o.wave; w.r += 520 * DT; if (w.r > w.to) { o.wave = null; return; } const d = hypot(p.x - w.x, p.y - w.y); if (!w.hit && abs(d - w.r) < 14 + p.r && p.z - geo.world.ground(p.x, p.y) < 16) { w.hit = true; if (WW.hurtPlayer(s, 9, { x: w.x, y: w.y, name: o.name }, { push: 260 })) emit(s, 'trip', { x: p.x, y: p.y, z: p.z }); } }

  // ---- The knight: slow, wide, safe behind his shield, and out of breath after three blows
  const MIND = {
    knight(s, o, B, p, d, a, level, outside) {
      const N = o.phase > 1 ? 4 : 3;
      if (o.swings >= N) { o.swings = 0; stand(o, o.phase > 1 ? 2.4 : 2.9, 'tired'); emit(s, 'tired', { id: o.id, x: o.x, y: o.y, z: 80 }); return; }
      if (abs(a) < 1.05) { if (o.block > 0.2) o.clangs++; o.block = 0.12; o.act = 'guard'; } else { o.block = 0; }
      if (o.clangs > 24 && d < 90) { o.clangs = 0; begin(s, o, 'shove'); o.swings--; return; } // you keep beating on the shield
      if (o.rest <= 0 && level && abs(a) < 1.3) {
        if (d < 104 + p.r - 8) { const r = WW.rnd(s); if (o.phase > 1 && r < 0.25) begin(s, o, 'spin'); else if (r < 0.62) begin(s, o, 'sweep', WW.rnd(s) < 0.6 ? ['back'] : null); else begin(s, o, 'slam'); return; }
        if (d < 190 && WW.rnd(s) < 0.6 * DT) { begin(s, o, 'slam'); return; }
      }
      if (outside && d > 200) { o.speed = 0; face(o, a, B.turn); return; }
      if (d > 78 + p.r) walk(s, o, p.x, p.y, d > 230 ? B.run : B.walk * (o.phase > 1 ? 1.3 : 1), DT, B.turn); else { o.speed = 0; face(o, a, B.turn); }
    },
    // ---- The bear: charges. Get a wall behind you, step aside, and it is yours for two seconds
    bear(s, o, B, p, d, a, level, outside) {
      chain(s, o, p); const near = d < 74 + p.r + 6;
      if (o.back > 0) { o.back -= DT; o.act = 'step'; o.speed = 330; face(o, a, 6); const q = shift(o, o.heading + PI, 330); if (q.hits.length || o.back <= 0) { o.back = 0; begin(s, o, 'charge'); } return; } // makes room for a run
      if (o.rest <= 0 && abs(a) < 0.9) {
        if (near && level) { const r = WW.rnd(s); if (r < 0.2) { o.back = 0.5; o.act = 'step'; } else if (r < 0.45) begin(s, o, 'rise'); else begin(s, o, 'swipe', WW.rnd(s) < (o.phase > 1 ? 0.75 : 0.45) ? ['other'] : null); return; }
        if (d > 150 && !outside && p.z - o.z < 60 && WW.rnd(s) < (o.phase > 1 ? 3 : 1.6) * DT) { begin(s, o, 'charge'); return; }
      }
      if (outside && hypot(o.x - o.home[0], o.y - o.home[1]) > B.arena * 0.8) { o.speed = 0; face(o, a, B.turn); return; }
      if (!near) walk(s, o, p.x, p.y, d > 200 ? B.run : B.walk * 1.5, DT, B.turn); else { o.speed = 0; face(o, a, B.turn); }
    },
    // ---- The huntsman: keeps you at a distance. Get close, and stay close
    hunter(s, o, B, p, d, a, level, outside) {
      if (o.back > 0) { o.back -= DT; o.act = 'step'; o.speed = 400; face(o, a, 9); const q = shift(o, atan2(o.y - p.y, o.x - p.x) + (o.id % 2 ? 0.35 : -0.35), 400); if (q.hits.length) o.back = 0; if (o.back <= 0) { o.rest = 0; begin(s, o, level && WW.rnd(s) < 0.4 ? 'net' : 'shoot'); } return; }
      if (o.rest <= 0 && abs(a) < 0.8) {
        if (d < 104 + p.r && level) { if (o.hop <= 0 && WW.rnd(s) < 0.42) { o.back = 0.34; o.hop = 4.5; emit(s, 'dodge', { x: o.x, y: o.y, z: 0, id: o.id }); return; } begin(s, o, 'thrust', o.phase > 1 && WW.rnd(s) < 0.5 ? ['thrust'] : null); return; }
        if (d > 130 && sight(s, o, 620, 1.2)) { const r = WW.rnd(s); if (r < 1.6 * DT && d < 430 && level) { begin(s, o, 'net'); return; } if (r < 3 * DT) { begin(s, o, 'shoot', o.phase > 1 ? ['shoot'] : null); return; } }
      }
      o.hop = max(0, (o.hop || 0) - DT); const want = p.stun > 0 ? 60 : 190; if (outside && d > 300) { o.speed = 0; face(o, a, B.turn); return; }
      if (d > want + 60) walk(s, o, p.x, p.y, p.stun > 0 ? B.run : B.walk * 1.5, DT, B.turn); else { const side = o.id % 2 ? 1 : -1; o.speed = B.walk * 0.6; face(o, a, B.turn); shift(o, o.heading + side * 1.6, B.walk * 0.6); }
    },
  };
  /* The bear's chain runs from the post in the middle to its collar. Run across it on the ground while it is tight and you go down. */
  function chain(s, o, p) { const [hx, hy] = o.home, L = hypot(o.x - hx, o.y - hy); o.taut = L > 150; if (!o.taut || o.phase > 1 || p.stun > 0 || !p.ground || p.speed < 260 || p.z - o.z > 12 || o.tripT > s.time) return; const ux = (o.x - hx) / L, uy = (o.y - hy) / L, u = (p.x - hx) * ux + (p.y - hy) * uy, v = abs((p.y - hy) * ux - (p.x - hx) * uy); if (u > 30 && u < L - 60 && v < 10) { o.tripT = s.time + 3; if (WW.hurtPlayer(s, 3, null, { stun: 0.6 })) { p.speed = 0; emit(s, 'trip', { x: p.x, y: p.y, z: p.z }); } } }

  // ---- What the huntsman throws, leaves and whistles for ------------------------------
  function throwNet(s, o, p, d) { const t = max(0.12, d / 660), x = p.x + p.vx * t * 0.5, y = p.y + p.vy * t * 0.5, a = atan2(y - o.y, x - o.x); s.nets.push({ x: o.x + cos(a) * 24, y: o.y + sin(a) * 24, z: o.z + 52, vx: cos(a) * 660, vy: sin(a) * 660, vz: (p.z + 26 - o.z - 52) / t, r: 8, t: 0.85 }); }
  function shoot(s, o, p, d) { const h = 58, t = (o.fly = max(0.05, d / 1050)), a = atan2(p.y - o.y, p.x - o.x); if (!s.bolts) s.bolts = []; s.bolts.push({ x: o.x + cos(a) * 24, y: o.y + sin(a) * 24, z: o.z + h, vx: cos(a) * 1050, vy: sin(a) * 1050, vz: (p.z + 36 - o.z - h) / t, t: 0.9, name: o.name }); }
  function callHounds(s, o) {
    const l = s.animals.filter((h) => h.master === o.id && h.hp > 0); for (let i = l.length; i < HOUND.n; i++) { const a = WW.rnd(s) * 6.28, x = o.home[0] + cos(a) * 470, y = o.home[1] + sin(a) * 470, q = geo.push(x, y, HOUND.r, geo.world.ground(x, y), 30), z = geo.world.ground(q.x, q.y); s.animals.push({ id: s.next++, group: 'animal', kind: 'boar', breed: 'hound', own: true, master: o.id, look: i, x: q.x, y: q.y, z, px: q.x, py: q.y, pz: z, home: [q.x, q.y, z], r: HOUND.r, tall: HOUND.tall, hp: HOUND.hp, heading: a + PI, mode: 'hunt', act: 'run', t: 0, speed: 0, vz: 0, due: 0, dash: 0, rest: 0.6 + i * 1.1, lie: 0, stagger: 0.25 }); }
    noise(s, o.x, o.y, 700, 'shout', o.id);
  }
  /* The hounds run rings around you and come in one at a time. animals.js leaves them alone: they are moved here. */
  function hounds(s, p) {
    let busy = false, gone = false;
    for (const h of s.animals) {
      if (!h.own) continue; if (h.mode === 'gone' || (h.hp <= 0 && h.t > 40)) { h.mode = 'gone'; gone = true; continue; } if (h.hp <= 0) { h.t = max(h.t, 0) + DT; continue; }
      const m = s.bosses.find((o) => o.id === h.master); if (h.stagger > 0.26) h.lie = max(h.lie, h.stagger); h.stagger = 0.25; h.t += DT; h.rest = max(0, h.rest - DT); h.act = 'run';
      if (!m || m.hp <= 0 || m.mode === 'idle' || p.form !== 'wolf') { h.mode = 'hunt'; h.due = h.dash = 0; if (h.t > 25 || hypot(h.home[0] - h.x, h.home[1] - h.y) < 40) { h.mode = 'gone'; gone = true; } else walk(s, h, h.home[0], h.home[1], 200, DT, 6); continue; }
      h.t = 0; if (h.lie > 0) { h.lie -= DT; h.speed = 0; h.due = h.dash = 0; h.act = 'down'; continue; }
      const d = hypot(p.x - h.x, p.y - h.y), a = atan2(p.y - h.y, p.x - h.x);
      if (h.due > 0 || h.dash > 0) m.soon = min(m.soon, max(0, h.due) + 0.05);
      if (h.due > 0) { busy = true; h.act = 'crouch'; h.speed = 0; h.heading = a; h.due -= DT; if (h.due <= 0) { h.dash = 0.32; h.vx = cos(a) * 520; h.vy = sin(a) * 520; emit(s, 'strike', { id: h.id, kind: 'hound', x: h.x, y: h.y, z: 20 }); } continue; }
      if (h.dash > 0) { h.dash -= DT; h.act = 'leap'; h.speed = 520; const q = geo.push(h.x + h.vx * DT, h.y + h.vy * DT, h.r, h.z, 28); h.x = q.x; h.y = q.y; h.z = geo.floorAt(h.x, h.y, h.z); if (d < h.r + p.r + 9 && abs(p.z - h.z) < 34) { WW.hurtPlayer(s, HOUND.dmg, { x: h.x, y: h.y, name: 'the huntsman’s hounds' }, { push: 90 }); h.dash = 0; } if (h.dash <= 0) h.rest = 2 + WW.rnd(s) * 1.6; continue; }
      if (h.rest <= 0 && !busy && d < 190 && p.z - h.z < 40) { h.due = HOUND.wind; busy = true; emit(s, 'windup', { id: h.id, kind: 'hound', x: h.x, y: h.y, z: 30 }); continue; }
      const ring = a + PI + (h.look % 2 ? 0.75 : -0.75); walk(s, h, p.x + cos(ring) * 150, p.y + sin(ring) * 150, HOUND.run * (d < 200 ? 0.8 : 1), DT, 8);
      const e = hypot(h.x - m.home[0], h.y - m.home[1]); if (e > WW.BOSS.hunter.arena + 80) { h.x = m.home[0] + (h.x - m.home[0]) / e * (WW.BOSS.hunter.arena + 80); h.y = m.home[1] + (h.y - m.home[1]) / e * (WW.BOSS.hunter.arena + 80); }
    }
    if (gone) s.animals = s.animals.filter((h) => !(h.own && h.mode === 'gone'));
  }
  /* Nets in the air, traps in the grass, and tearing yourself out of either: press anything, quickly. */
  function things(s, p, inp) {
    if (!s.nets) s.nets = []; if (!s.traps) s.traps = [];
    if (s.nets.length) { for (const n of s.nets) { n.t -= DT; n.r = min(26, n.r + 60 * DT); n.x += n.vx * DT; n.y += n.vy * DT; n.z += n.vz * DT; if (hypot(p.x - n.x, p.y - n.y) < p.r + n.r && n.z > p.z - 20 && n.z < p.z + p.tall + 14) { n.t = 0; if (p.safe <= 0 && WW.hurtPlayer(s, 1, null, { stun: 1.25 })) { p.caught = 'net'; p.speed = p.vx = p.vy = 0; emit(s, 'net', { x: p.x, y: p.y, z: p.z }); } } else if (n.z < geo.world.ground(n.x, n.y) + 2) n.t = min(n.t, 0); } s.nets = s.nets.filter((n) => n.t > 0); }
    if (p.x < 5400 && p.form === 'wolf' && p.ground && p.state === 'free') for (const q of s.traps) { if (!q.set || abs(q.x - p.x) > 30 || hypot(q.x - p.x, q.y - p.y) > q.r + p.r * 0.5 || abs(p.z - q.z) > 12) continue; if (WW.hurtPlayer(s, 7, { x: q.x, y: q.y, name: 'a trap in the grass' }, { push: 0, stun: 1 })) { q.set = false; q.t = 0; p.caught = 'trap'; p.x = q.x; p.y = q.y; p.speed = p.vx = p.vy = 0; emit(s, 'trap', { x: q.x, y: q.y, z: q.z }); } }
    if (s.frame % 60 === 0) for (const q of s.traps) if (!q.set && (q.t += 1) > 45 && hypot(q.x - p.x, q.y - p.y) > 500) q.set = true;
    if (!p.caught) return; if (p.stun <= 0 || s.over) { p.caught = null; return; }
    const key = (inp.x || inp.y ? 1 + ((atan2(inp.y, inp.x) * 2) | 0) : 0) + (inp.jump ? 20 : 0) + (inp.attack || inp.dodge || inp.heavy ? 40 + (s.frame % 2) : 0); if (key && key !== p.caughtKey) { p.stun -= 0.14; emit(s, 'tear', { x: p.x, y: p.y, z: p.z }); } p.caughtKey = key; s.tip = { key: 'any', text: 'tear free' };
  }

  /* Drawing for what only this file knows: the ring a blow sends out, the bear's post and chain, nets and traps.
   * One line in view.js calls it. Heights go in the middle, as everywhere in the drawing. */
  WW.bossArt = function (G, s, me, night) {
    const iron = WW.ironC || (WW.ironC = WW.hex('#7f868e')), rope = WW.ropeC || (WW.ropeC = WW.hex('#b9a57c')), oak = WW.oakC || (WW.oakC = WW.hex('#4a3826')), dust = [0.55, 0.48, 0.4];
    for (const o of s.bosses) {
      if (abs(o.x - me.x) + abs(o.y - me.y) > 2600) continue;
      if (o.wave) { const w = o.wave, n = 22, f = 1 - w.r / w.to; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, x = w.x + cos(a) * w.r, y = w.y + sin(a) * w.r; G.sprite(x, geo.world.ground(x, y) + 6 + 10 * f, y, 17 + 14 * f, dust, 0.85 * f + 0.15, 0); } }
      if (o.kind === 'bear') { const [hx, hy] = o.home, z = geo.world.ground(hx, hy); G.cap(hx, z, hy, hx, z + 44, hy, 7, 6, oak); if (o.phase === 1 && o.mode !== 'gone') { const n = 9, L = hypot(o.x - hx, o.y - hy), sag = max(0, 1 - L / 240) * 22; let q = [hx, z + 26, hy]; for (let i = 1; i <= n; i++) { const t = i / n, r = [hx + (o.x - hx) * t, max(z + 2, z + 26 + (o.z + 38 - z - 26) * t - sin(t * PI) * (sag + 12)), hy + (o.y - hy) * t]; G.cap(q[0], q[1], q[2], r[0], r[1], r[2], 1.7, 1.7, iron); q = r; } } else G.cap(hx, z + 26, hy, hx + 26, z + 2, hy + 14, 1.7, 1.7, iron); }
    }
    for (const n of s.nets || []) web(G, n.x, n.z, n.y, n.r, 0.4, rope);
    if (s.player.caught === 'net') web(G, me.x, me.z + 40, me.y, 30, 1.1, rope);
    for (const q of s.traps || []) { if (abs(q.x - me.x) + abs(q.y - me.y) > 900) continue; for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI, b = a + PI / 4, r = q.r, x = q.x + cos(a) * r, y = q.y + sin(a) * r; G.cap(x, q.z + 1.6, y, q.x + cos(b) * r, q.z + 1.6, q.y + sin(b) * r, 1.3, 1.3, iron, 0.12); G.cap(x, q.z + 1.6, y, q.x + cos(a) * r * (q.set ? 1.05 : 0.3), q.z + (q.set ? 7 : 11), q.y + sin(a) * r * (q.set ? 1.05 : 0.3), 1.1, 0.3, iron, 0.12); } }
  };
  function web(G, x, h, y, r, deep, c) { for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI, b = a + 2 * PI / 7; for (let k = 0; k < 3; k++) { const e = [r, r * 0.8, r * 0.42][k], z = h + [-r * deep, 0, r * deep * 0.6][k], e2 = [r * 0.8, r * 0.42, 0][k], z2 = h + [0, r * deep * 0.6, r * deep * 0.85][k]; G.cap(x + cos(a) * e, z, y + sin(a) * e, x + cos(b) * e, z, y + sin(b) * e, 0.8, 0.8, c); G.cap(x + cos(a) * e, z, y + sin(a) * e, x + cos(a) * e2, z2, y + sin(a) * e2, 0.8, 0.8, c); } } }
  WW.mod.boss = { init, step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
