/* Being hit, flying through the air, and eating. Everybody's harm goes through WW.hurt or WW.hurtPlayer.
 * What the player does to others is in moves.js. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sqrt, PI } = Math, F = C.fight, G = C.jump.gravity, { emit, noise } = WW.sim;
  /* The numbers of this file. */
  const N = {
    flinch: 0.22, down: 1.9, broken: 1.3, // seconds: stopped by a claw, knocked down, block broken
    set: 0.3,                          // this close to landing, a claw no longer stops his blow
    eat: 56, thrown: 32,               // reach of a meal, and how hard a thrown man lands on another
  };
  const all = (s) => [s.guards, s.bosses, s.people, s.animals, s.strays || []], up = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone';
  const byId = (s, id) => { if (!id) return null; for (const g of all(s)) for (const o of g) if (o.id === id) return o; return null; };
  const guardHot = (o) => o.mode === 'chase' || o.mode === 'attack';
  /* He has no idea you are there. */
  const blind = (o) => o.group === 'guard' && !guardHot(o) && o.mode !== 'down' && !(o.stagger > 0) && o.aware < 100 && !(o.see > 0.45);
  const helpless = (o) => o.group === 'guard' && o.hp > 0 && (o.mode === 'down' && o.stagger > 0.15 && !o.air);
  /* Everything alive within r of a point, nearest first. */
  WW.around = function (s, x, y, r, ok) { const l = []; for (const g of all(s)) for (const o of g) { if (!up(o) || abs(o.x - x) > r + 40 || abs(o.y - y) > r + 40) continue; const d = hypot(o.x - x, o.y - y) - o.r; if (d < r && (!ok || ok(o))) l.push([d, o]); } return l.sort((a, b) => a[0] - b[0]).map((q) => q[1]); };

  /* Harm somebody. o: { down: knocked off the feet, heavy: breaks a block, quiet } */
  WW.hurt = function (s, t, n, o) {
    const q = o || {}, p = s.player; if (t.hp <= 0) return; const g = t.group === 'guard', a = atan2(t.y - p.y, t.x - p.x), B = g && WW.GUARD ? WW.GUARD[t.kind] : null, un = blind(t); let broke = false;
    if (g) {
      if (un) n *= 3; else if (t.mode === 'down') n *= 1.5; if (t.open > 0) n *= 1.8;
      const front = guardHot(t) && t.mode !== 'attack' && !(t.open > 0) && !(t.stagger > 0.05) && abs(wrap(a + PI - t.heading)) < 1.3;
      if (front && B && B.block && !q.fall && (t.block > 0 || WW.rnd(s) < B.block)) {
        if (!q.heavy) { t.block = 0.45; t.wear = (t.wear || 0) + B.wear; t.kx = cos(a) * 90; t.ky = sin(a) * 90; if (t.wear < 100) { t.rest = min(t.rest, 0.12); t.firm = 1.2; emit(s, 'clang', { x: t.x, y: t.y, z: t.z + 50, id: t.id }); noise(s, t.x, t.y, 420, 'fight', 'player'); return; } n *= 0.5; }
        broke = true; t.wear = 0; t.block = 0; t.open = N.broken; emit(s, 'broken', { x: t.x, y: t.y, z: t.z + 50, id: t.id });
      }
    }
    if (t.group === 'boss' && t.block > 0 && !q.heavy && abs(wrap(a + PI - t.heading)) < 1.3) { t.block = 0.25; emit(s, 'clang', { x: t.x, y: t.y, z: t.z + 50, id: t.id }); return; } // the knight's guard: go round him, or bite
    const tough = g && t.mode === 'attack' && !q.heavy && !(t.open > 0) && (t.firm > 0 || t.kind === 'captain' || t.wind < N.set); // set on his blow: only a bite or a dodge helps now
    t.hp -= n; t.hurt = 0.25; const push = tough ? 60 : q.down ? 290 : 170; t.kx = cos(a) * push; t.ky = sin(a) * push;
    emit(s, 'hit', { x: t.x, y: t.y, z: (t.z || 0) + 45, n, who: t.group, heavy: !!q.heavy, down: !!q.down, id: t.id }); noise(s, t.x, t.y, un ? 130 : 420, 'fight', 'player');
    if (t.group !== 'boss' && !tough) { t.wind = 0; if (t.mode === 'attack') t.mode = 'chase'; t.stagger = max(t.stagger || 0, q.down ? N.down : broke ? N.broken : t.group === 'guard' ? N.flinch : 0.4); if (g && t.up && q.down && t.z > 90) t.up = null; }
    if (t.hp <= 0) {
      t.hp = 0; t.mode = 'dead'; t.t = 0; t.path = null; t.found = 0; emit(s, 'kill', { x: t.x, y: t.y, z: t.z || 0, who: t.group, id: t.id, quiet: un }); s.stains.push({ x: t.x, y: t.y, z: t.z || 0, r: 20, t: 90 });
      if (t.group === 'person' && !q.quiet) noise(s, t.x, t.y, 520, 'scream', t.id); if (t.group === 'boss') WW.points(s, 'boss', C.points.boss, t.x, t.y, 100, t.name); if (g && !un && WW.trouble) WW.trouble(s, 16);
    } else if (q.down && !tough && t.group !== 'boss') { t.mode = 'down'; t.t = 0; emit(s, 'down', { x: t.x, y: t.y, z: t.z || 0, id: t.id, who: t.group }); }
  };
  /* o: { push, stun, light: a stone, which does not knock you off a wall } */
  WW.hurtPlayer = function (s, n, from, o) {
    const p = s.player, q = o || {}; if (p.safe > 0 || s.over || p.state === 'change') { emit(s, 'miss', { x: p.x, y: p.y, z: p.z + 40 }); return false; } p.hp -= n; p.hurt = 0.4; p.safe = 0.25; if (!q.light) { if (p.attack && p.attack.k === 'claw' && !p.attack.hit) p.attack = null; p.eat = null; WW.moves.release(s); } if (q.stun) { p.stun = q.stun; p.attack = null; }
    if ((p.state === 'climb' || p.state === 'hang') && !q.light) { p.state = 'free'; p.climb = null; p.airFrom = p.z; } if (from && !q.light) { const a = atan2(p.y - from.y, p.x - from.x), k = q.push || 120; p.vx = cos(a) * k; p.vy = sin(a) * k; if (q.stun) p.speed = 0; }
    emit(s, 'hurt', { n, ax: from ? from.x : undefined, ay: from ? from.y : undefined, x: from ? from.x : p.x, y: from ? from.y : p.y, z: p.z + 40 }); if (p.hp <= 0) { p.hp = 0; WW.finish(s, 'dead'); s.over.by = from ? from.name || from.kind : ''; } return true;
  };
  const food = (s) => { const p = s.player; let b = null, bd = 1e9; for (const g of all(s)) for (const o of g) if (o.hp <= 0 && o.mode === 'dead' && !o.air && abs(o.x - p.x) < 90 && abs(o.y - p.y) < 90) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < N.eat && abs((o.z || 0) - p.z) < 50 && d < bd) { bd = d; b = o; } } return b; };
  WW.food = food; WW.worth = (o) => (o.group === 'person' ? 'person' : o.group === 'guard' ? 'guard' : o.group === 'boss' ? 'boss' : o.kind);
  /* A guard who is down can be eaten where he lies. */
  function fallen(s) { const p = s.player; let b = null, bd = N.eat + 14; for (const o of s.guards) if (helpless(o)) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < bd && abs(o.z - p.z) < 50) { bd = d; b = o; } } return b; }

  /* Through the air after a throw or a fall. */
  function fly(s, o) {
    const a = o.air; a.vz -= G * DT; const q = geo.push(o.x + a.vx * DT, o.y + a.vy * DT, o.r, o.z, 40), wall = q.hits.length > 0 && hypot(a.vx, a.vy) > 200; o.x = q.x; o.y = q.y; o.z += a.vz * DT; o.t = 0; const f = geo.floorAt(o.x, o.y, o.z); if (o.hp > 0 && o.mode !== 'down') o.mode = 'down';
    if (a.own) for (const l of [s.guards, s.people, s.bosses]) for (const v of l) if (v !== o && up(v) && !v.air && !v.held && abs(v.x - o.x) < 34 && abs(v.y - o.y) < 34 && abs((v.z || 0) - o.z) < 66) { a.own = 0; a.vx *= 0.3; a.vy *= 0.3; WW.hurt(s, v, N.thrown, { down: true, heavy: true }); emit(s, 'crash', { x: o.x, y: o.y, z: o.z + 20 }); break; }
    if (wall) { a.vx *= -0.2; a.vy *= -0.2; if (a.own) { a.own = 0; a.hard = 1; emit(s, 'crash', { x: o.x, y: o.y, z: o.z + 20 }); } } if (o.z > f || a.vz > 0) return;
    o.z = f; o.air = null; const fall = a.from - f, n = (fall > 130 ? (fall - 130) * 0.7 : 0) + (a.hard ? 20 : 0) + (a.vx || a.vy ? 14 : 0); emit(s, 'thud', { x: o.x, y: o.y, z: o.z, id: o.id }); if (o.hp <= 0) return; if (n) WW.hurt(s, o, n, { down: true, heavy: true, fall: true }); else o.stagger = max(o.stagger || 0, 0.9); o.kx = o.ky = 0;
  }

  // ---- Eating -------------------------------------------------------------------
  function bite(s, o) {
    const p = s.player; if (o.hp > 0) { o.hp = 0; o.mode = 'dead'; o.t = 0; o.path = null; o.stagger = 0; o.up = null; emit(s, 'kill', { x: o.x, y: o.y, z: o.z || 0, who: o.group, id: o.id, quiet: true }); s.stains.push({ x: o.x, y: o.y, z: o.z || 0, r: 20, t: 90 }); if (o.group === 'guard' && s.guards.some(guardHot)) WW.trouble(s, 16); }
    p.eat = { id: o.id, t: 0, total: C.eat.time * (o.group === 'animal' && o.r < 8 ? 0.4 : o.group === 'boss' ? 5 / 3 : 1) }; p.attack = null; p.heading = atan2(o.y - p.y, o.x - p.x); emit(s, 'eat', { x: o.x, y: o.y, z: o.z || 0, id: o.id, who: o.group });
  }
  function eating(s, inp) { const p = s.player, e = p.eat, o = byId(s, e.id); e.t += DT; if (!o || (e.t > 0.3 && (inp.dodge || hypot(inp.x, inp.y) > 0.5))) { p.eat = null; return; } const d = hypot(o.x - p.x, o.y - p.y), k = p.r + 8; if (d > k) { const v = min(d - k, 420 * DT), q = geo.push(p.x + ((o.x - p.x) / d) * v, p.y + ((o.y - p.y) / d) * v, p.r * 0.8, p.z, 46); p.x = q.x; p.y = q.y; } if (s.frame % 14 === 0) emit(s, 'bite', { x: o.x, y: o.y, z: o.z || 0 }); if (e.t < e.total) return; const what = WW.worth(o); o.mode = 'gone'; o.t = 0; p.eat = null; WW.feed(s, what); WW.points(s, what, C.points[what] || 20, o.x, o.y, (o.z || 0) + 50); }

  function step(s, inp) {
    for (const g of all(s)) for (const o of g) {
      if (o.hurt > 0) o.hurt = max(0, o.hurt - DT); if (o.block > 0) o.block = max(0, o.block - DT); if (o.air) { fly(s, o); continue; }
      if (o.kx || o.ky) { const q = geo.push(o.x + o.kx * DT, o.y + o.ky * DT, o.r, o.z || 0, 50); o.x = q.x; o.y = q.y; if (o.group !== 'animal' && o.z > 24 && o.z - geo.floorAt(o.x, o.y, o.z) > 24) { o.air = { vx: o.kx * 0.7, vy: o.ky * 0.7, vz: 40, from: o.z, own: 0 }; o.up = null; if (o.hp > 0) o.mode = 'down', (o.t = 0); } o.kx *= 0.86; o.ky *= 0.86; if (abs(o.kx) + abs(o.ky) < 5) o.kx = o.ky = 0; }
    }
    if (s.player.eat && !s.player.hold) eating(s, inp);
  }
  WW.fight = { all, up, byId, guardHot, blind, helpless, food, fallen, bite }; // for moves.js
  WW.mod.fight = { step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
