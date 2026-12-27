/* Claws, bites, grabbing, throwing, being hit, and eating. Everybody's harm goes through WW.hurt or WW.hurtPlayer.
 * s.mark is the id of whoever a blow would go to now, and s.tip {key, text, act} is the one obvious thing to press, or null. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sqrt, PI } = Math, F = C.fight, G = C.jump.gravity, { emit, noise } = WW.sim;
  /* The numbers of this file. */
  const N = {
    look: 210, air: 430,               // how far a blow looks for somebody, on the ground and from the air
    flinch: 0.22, down: 1.9, broken: 1.3, open: 1.6, // seconds: stopped by a claw, knocked down, block broken, dodged at the last moment
    set: 0.3,                          // this close to landing, a claw no longer stops his blow
    late: 0.2,                         // a dodge this close to the blow opens him up
    drop: 90, kill: 999, leap: 80,     // falling on somebody from this high kills; from a high leap it hurts this much
    eat: 56, grab: 34, throwV: 540, throwUp: 250, thrown: 32, // reach of a meal and of a grab, and how hard a man flies and lands
    hold: 3.2,                         // a guard tears himself loose after this long
  };
  const all = (s) => [s.guards, s.bosses, s.people, s.animals], up = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone', live = [];
  const byId = (s, id) => { if (!id) return null; for (const g of all(s)) for (const o of g) if (o.id === id) return o; return null; };
  const guardHot = (o) => o.mode === 'chase' || o.mode === 'attack';
  /* He has no idea you are there. */
  const blind = (o) => o.group === 'guard' && !guardHot(o) && o.mode !== 'down' && !(o.stagger > 0) && o.aware < 100 && !(o.see > 0.45);
  const helpless = (o) => o.group === 'guard' && o.hp > 0 && (o.mode === 'down' && o.stagger > 0.15 && !o.air);
  /* Everything alive within r of a point, nearest first. */
  WW.around = function (s, x, y, r, ok) { const l = []; for (const g of all(s)) for (const o of g) { if (!up(o) || abs(o.x - x) > r + 40 || abs(o.y - y) > r + 40) continue; const d = hypot(o.x - x, o.y - y) - o.r; if (d < r && (!ok || ok(o))) l.push([d, o]); } return l.sort((a, b) => a[0] - b[0]).map((q) => q[1]); };
  /* Who you mean: near, in front of where you push or look, and rather a guard than a bystander. */
  function target(s, range, aim, half) {
    const p = s.player, air = !p.ground; let best = null, bv = 1e9, foes = 0; live.length = 0;
    for (const g of all(s)) for (const o of g) { if (!up(o) || o.held || abs(o.x - p.x) > range + 40 || abs(o.y - p.y) > range + 40) continue; live.push(o); if (o.group === 'guard' && guardHot(o) || o.group === 'boss' && o.mode !== 'idle') foes = 1; }
    for (const o of live) {
      const dx = o.x - p.x, dy = o.y - p.y, d = hypot(dx, dy) - o.r, dz = p.z - (o.z || 0); if (d > range || dz < -70 || dz > (air ? 700 : 90)) continue; const a = abs(wrap(atan2(dy, dx) - aim)); if (a > (d < 60 ? 2.4 : half)) continue;
      const v = max(20, d) * (1 + a * 1.3) + (o.group === 'animal' ? 60 : 0) + (foes && o.group === 'person' ? 120 : 0) + (o.mode === 'down' ? 40 : 0) - (o.mode === 'attack' ? 12 : 0); if (v < bv && geo.sees(p.x, p.y, p.z + 45, o.x, o.y, (o.z || 0) + 40)) { bv = v; best = o; }
    }
    return best;
  }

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
    const p = s.player, q = o || {}; if (p.safe > 0 || s.over || p.state === 'change') { emit(s, 'miss', { x: p.x, y: p.y, z: p.z + 40 }); return false; } p.hp -= n; p.hurt = 0.4; p.safe = 0.25; if (!q.light) { if (p.attack && p.attack.k === 'claw' && !p.attack.hit) p.attack = null; p.eat = null; release(s); } if (q.stun) { p.stun = q.stun; p.attack = null; }
    if ((p.state === 'climb' || p.state === 'hang') && !q.light) { p.state = 'free'; p.climb = null; p.airFrom = p.z; } if (from && !q.light) { const a = atan2(p.y - from.y, p.x - from.x), k = q.push || 120; p.vx = cos(a) * k; p.vy = sin(a) * k; if (q.stun) p.speed = 0; }
    emit(s, 'hurt', { n, x: from ? from.x : p.x, y: from ? from.y : p.y, z: p.z + 40 }); if (p.hp <= 0) { p.hp = 0; WW.finish(s, 'dead'); s.over.by = from ? from.name || from.kind : ''; } return true;
  };
  const food = (s) => { const p = s.player; let b = null, bd = 1e9; for (const g of all(s)) for (const o of g) if (o.hp <= 0 && o.mode === 'dead' && !o.air && abs(o.x - p.x) < 90 && abs(o.y - p.y) < 90) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < N.eat && abs((o.z || 0) - p.z) < 50 && d < bd) { bd = d; b = o; } } return b; };
  WW.food = food; WW.worth = (o) => (o.group === 'person' ? 'person' : o.group === 'guard' ? 'guard' : o.group === 'boss' ? 'boss' : o.kind);
  /* A guard who is down can be eaten where he lies. */
  function fallen(s) { const p = s.player; let b = null, bd = N.eat + 14; for (const o of s.guards) if (helpless(o)) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < bd && abs(o.z - p.z) < 50) { bd = d; b = o; } } return b; }
  /* Somebody to take hold of: a bystander, a guard who has not seen you, or one who is reeling. */
  function prey(s) { const p = s.player; let b = null, bd = N.grab; for (const l of [s.guards, s.people]) for (const o of l) { if (!up(o) || o.air || o.held || abs(o.x - p.x) > 90 || abs(o.y - p.y) > 90 || abs((o.z || 0) - p.z) > 40) continue; if (o.group === 'guard' && !blind(o) && !(o.open > 0) && !helpless(o)) continue; const d = hypot(o.x - p.x, o.y - p.y) - o.r, a = abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)); if (d < bd && a < 1.4) { bd = d; b = o; } } return b; }

  function step(s, inp) {
    const p = s.player, press = inp.use && !s.prev.use; p.comboT = max(0, p.comboT - DT); if (p.comboT === 0) p.combo = 0; p.buffer = max(0, p.buffer - DT); if (inp.attack || inp.heavy) { p.buffer = 0.28; p.want = inp.heavy ? 'heavy' : 'claw'; }
    for (const g of all(s)) for (const o of g) {
      if (o.hurt > 0) o.hurt = max(0, o.hurt - DT); if (o.block > 0) o.block = max(0, o.block - DT); if (o.air) { fly(s, o); continue; }
      if (o.kx || o.ky) { const q = geo.push(o.x + o.kx * DT, o.y + o.ky * DT, o.r, o.z || 0, 50); o.x = q.x; o.y = q.y; if (o.group !== 'animal' && o.z > 24 && o.z - geo.floorAt(o.x, o.y, o.z) > 24) { o.air = { vx: o.kx * 0.7, vy: o.ky * 0.7, vz: 40, from: o.z, own: 0 }; o.up = null; if (o.hp > 0) o.mode = 'down', (o.t = 0); } o.kx *= 0.86; o.ky *= 0.86; if (abs(o.kx) + abs(o.ky) < 5) o.kx = o.ky = 0; }
    }
    if (s.frame % 3 === 0) teach(s, inp); if (p.state === 'dodge' && p.t === 0) dodged(s, p); if (!p.ground) p.top = max(p.top || p.z, p.z); else { if (p.form === 'wolf' && !p.attack) landed(s, p); p.top = p.z; }
    if (p.hold) { carry(s, inp, press); return; } if (p.eat) { eating(s, inp); return; } if (p.attack) { attacking(s); return; } if (p.form !== 'wolf' || p.stun > 0) { p.buffer = 0; return; }
    if (inp.use && p.ground && !p.rage && p.state === 'free') { const f = food(s) || fallen(s); if (f && (press || hypot(inp.x, inp.y) < 0.5)) { bite(s, f); return; } if (press) { const o = prey(s); if (o) { take(s, o); return; } } }
    if (p.buffer > 0 && (p.state === 'free' || p.state === 'dodge')) swing(s, inp);
  }
  /* Start a blow at whoever is meant. */
  function swing(s, inp) {
    const p = s.player, m = hypot(inp.x, inp.y) > 0.2, aim = m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim, air = !p.ground, t = target(s, air ? N.air : N.look + p.speed * 0.25, aim, air ? 1.2 : 1.1); p.buffer = 0; p.heading = t ? atan2(t.y - p.y, t.x - p.x) : aim;
    const d = t ? hypot(t.x - p.x, t.y - p.y) : 0, k = p.want === 'heavy' && !air ? 'heavy' : air || (p.speed > 300 && d > 70) ? 'pounce' : 'claw'; p.attack = { k, t: 0, n: k === 'claw' ? p.combo % 3 : 0, hit: false, id: t ? t.id : 0 };
    if (k === 'pounce') { if (p.ground) { p.ground = false; p.vz = 190; p.airFrom = p.top = p.z; p.launch = 700; p.leapt = 0; } else p.leapt = 1; if (t) steer(p, t); } emit(s, 'swing', { kind: k, n: p.attack.n, id: p.attack.id, x: p.x, y: p.y, z: p.z + 40 });
  }
  /* In the air it bends its way so that it comes down on him. */
  function steer(p, t) { const h = max(0, p.z - (t.z || 0) - 30), T = max(0.1, (p.vz + sqrt(max(0, p.vz * p.vz + 2 * G * h))) / G), dx = t.x - p.x, dy = t.y - p.y, d = hypot(dx, dy) || 1, v = min(760, max(d / T, 60)); p.heading = atan2(dy, dx); p.vx = (dx / d) * v; p.vy = (dy / d) * v; p.launch = max(p.launch || 0, v); }
  function attacking(s) {
    const p = s.player, a = p.attack, t = byId(s, a.id), air = a.k === 'pounce', wind = a.k === 'heavy' ? F.heavyWind : air ? 0.05 : F.wind, over = air ? 1.5 : wind + F.hit, sc = C.wolf.scale[p.size]; a.t += DT;
    if (air) { if (!p.ground && !a.hit && t && t.hp > 0 && a.t < 1.2) steer(p, t); }
    else { const d = t ? hypot(t.x - p.x, t.y - p.y) - t.r - p.r : 99, v = a.t < over ? (t && d > 12 ? min(620, d / 0.09) : t ? 0 : 150) : 0; if (t && !a.hit) p.heading = atan2(t.y - p.y, t.x - p.x); p.vx = cos(p.heading) * v; p.vy = sin(p.heading) * v; }
    if (a.t >= wind && a.t <= over && !a.hit) {
      const l = WW.around(s, p.x, p.y, p.r + F.reach * sc, (o) => !o.held && !o.air && abs((o.z || 0) - p.z) < 80 && abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) < F.arc); if (l.length) {
        a.hit = true; const wide = a.k === 'heavy' || (a.k === 'claw' && a.n === 2), i = l.indexOf(t); if (i > 0) { l.splice(i, 1); l.unshift(t); } const fell = air ? p.airFrom - p.z : 0, leap = air ? (p.top || p.z) - p.z : 0, drop = fell > N.drop, n = (a.k === 'heavy' ? F.heavy : air ? (leap > 120 ? N.leap : F.pounce) : F.claw[a.n]) * (1 + p.size * 0.25);
        if (drop) emit(s, 'dropkill', { x: l[0].x, y: l[0].y, z: l[0].z || 0, id: l[0].id });
        for (let j = 0; j < l.length && j < (wide ? 3 : 1); j++) { const o = l[j]; if (j && o.group === 'person' && l[0].group === 'guard') continue; WW.hurt(s, o, drop ? (o.group === 'boss' ? 90 : N.kill) : n * (j ? 0.6 : 1), { down: a.k !== 'claw' || (a.n === 2 && !j), heavy: a.k !== 'claw', fall: drop }); }
      }
    }
    if (a.t >= over + (a.k === 'claw' ? F.rest[a.n] : a.k === 'heavy' ? 0.26 : 0.1) || (air && p.ground && a.t > 0.12)) { if (a.k === 'claw' && a.hit) { p.combo++; p.comboT = 0.7; } p.attack = null; p.speed = min(p.speed, 200); }
  }
  /* Coming down on somebody without meaning to still knocks him flat. */
  function landed(s, p) { if (!s.fx.some((f) => f.k === 'land' && f.v > 330)) return; for (const o of WW.around(s, p.x, p.y, p.r, (q) => (q.group === 'guard' || q.group === 'person') && abs((q.z || 0) - p.z) < 60)) WW.hurt(s, o, 18, { down: true, heavy: true }); }
  /* The dodge began just before a blow landed: he stumbles past and stands open. */
  function dodged(s, p) {
    for (const l of [s.guards, s.bosses]) for (const o of l) {
      if (o.hp <= 0 || !(o.wind > 0) || o.wind > N.late || (o.mode !== 'attack' && o.mode !== 'strike') || hypot(o.x - p.x, o.y - p.y) > (o.move === 'shot' || o.move === 'stone' ? 700 : 150)) continue;
      if (o.group === 'guard' && o.move !== 'shot' && o.move !== 'stone') { o.mode = 'chase'; o.wind = 0; o.stagger = o.open = N.open; o.wear = 0; } p.safe = max(p.safe, 0.4); p.stamina = min(100, p.stamina + 20); p.combo = 2; p.comboT = 1; emit(s, 'perfect', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id });
    }
  }

  // ---- Holding and throwing -----------------------------------------------------
  function take(s, o) { const p = s.player, un = blind(o); p.hold = { id: o.id, t: 0 }; p.attack = null; o.held = 1; o.mode = 'down'; o.t = 0; o.path = null; o.up = null; o.kx = o.ky = 0; o.stagger = 0.3; o.door = null; emit(s, 'grabbed', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, who: o.group, quiet: un }); if (o.group === 'person') noise(s, o.x, o.y, 240, 'scream', o.id); else if (!un) noise(s, o.x, o.y, 380, 'fight', 'player'); }
  function release(s) { const p = s.player; if (!p.hold) return; const o = byId(s, p.hold.id); p.hold = null; if (!o) return; o.held = 0; o.t = 0; if (o.hp > 0) o.stagger = 0.8; o.air = { vx: 0, vy: 0, vz: 0, from: o.z, own: 0 }; }
  function carry(s, inp, press) {
    const p = s.player, h = p.hold, o = byId(s, h.id); h.t += DT; if (!o || o.hp <= 0 || !o.held) { p.hold = null; return; } if (p.form !== 'wolf' || p.rage || p.state === 'change' || p.state === 'dodge' || p.stun > 0 || inp.drop && p.ground || (o.group === 'guard' && h.t > N.hold)) { release(s); return; }
    const c = cos(p.heading), n = sin(p.heading), f = p.r + 9, side = 34; o.x = p.x + c * f - n * side; o.y = p.y + n * f + c * side; o.z = p.z + (p.low > 0.5 ? 26 : 44) * C.wolf.scale[p.size]; o.heading = wrap(p.heading - PI / 2); o.mode = 'down'; o.t = 0; o.speed = 0; o.stagger = 0.3; o.aware = 0;
    if ((inp.attack || inp.heavy) && p.state !== 'free') { release(s); return; } if (inp.attack || inp.heavy) { const m = hypot(inp.x, inp.y) > 0.2, a = m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim; p.hold = null; p.buffer = 0; p.heading = a; o.held = 0; o.x = p.x + cos(a) * f; o.y = p.y + sin(a) * f; o.air = { vx: cos(a) * N.throwV, vy: sin(a) * N.throwV, vz: N.throwUp, from: p.z, own: 1 }; p.attack = { k: 'claw', t: 0, n: 2, hit: true, id: 0 }; emit(s, 'throw', { x: o.x, y: o.y, z: o.z, id: o.id, who: o.group, by: 'player' }); return; }
    if (press && h.t > 0.2 && p.ground) { p.hold = null; o.held = 0; o.x = p.x + c * f; o.y = p.y + n * f; o.z = p.z; bite(s, o); }
  }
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
    p.eat = { id: o.id, t: 0, total: C.eat.time * (o.group === 'animal' && o.r < 8 ? 0.35 : o.group === 'boss' ? 2 : 1) }; p.attack = null; p.heading = atan2(o.y - p.y, o.x - p.x); emit(s, 'eat', { x: o.x, y: o.y, z: o.z || 0, id: o.id, who: o.group });
  }
  function eating(s, inp) { const p = s.player, e = p.eat, o = byId(s, e.id); e.t += DT; if (!o || (e.t > 0.3 && (inp.dodge || hypot(inp.x, inp.y) > 0.5))) { p.eat = null; return; } const d = hypot(o.x - p.x, o.y - p.y), k = p.r + 8; if (d > k) { const v = min(d - k, 420 * DT), q = geo.push(p.x + ((o.x - p.x) / d) * v, p.y + ((o.y - p.y) / d) * v, p.r * 0.8, p.z, 46); p.x = q.x; p.y = q.y; } if (s.frame % 14 === 0) emit(s, 'bite', { x: o.x, y: o.y, z: o.z || 0 }); if (e.t < e.total) return; const what = WW.worth(o); o.mode = 'gone'; o.t = 0; p.eat = null; WW.feed(s, what); WW.points(s, what, C.points[what] || 20, o.x, o.y, (o.z || 0) + 50); }

  // ---- What to press now --------------------------------------------------------
  const tip = (key, text, act) => ({ key, text, act }), TIP = { dodge: tip('Q', 'Q to dodge', 'dodge'), toss: tip('Click', 'Click to throw, E to eat', 'attack'), eat: tip('E', 'E to eat', 'use'), take: tip('E', 'E to drag him off', 'use'), breaks: tip('Right click', 'Right click breaks his block', 'heavy'), drop: tip('Click', 'Click to drop on him', 'attack'), claw: tip('Click', 'Click to claw', 'attack'), wolf: tip('T', 'T to become the wolf', 'change'), up: tip('Run at a wall', 'Run at a wall to climb away', 'run') };
  function teach(s, inp) {
    const p = s.player, wolf = p.form === 'wolf'; s.tip = null; s.mark = 0; if (s.over || p.state === 'change' || p.eat) return; let foe = 0, close = null, cd = 1e9;
    for (const l of [s.guards, s.bosses]) for (const o of l) { if (o.hp <= 0 || abs(o.x - p.x) > 700 || abs(o.y - p.y) > 700) continue; const d = hypot(o.x - p.x, o.y - p.y); if (guardHot(o)) foe++; if (o.wind > 0 && o.wind < 0.6 && (o.mode === 'attack' || o.mode === 'strike') && d < (o.move === 'shot' ? 700 : o.move === 'stone' ? 0 : 150 + o.r) && abs((o.z || 0) - p.z) < (o.move === 'shot' ? 900 : 80)) { s.tip = TIP.dodge; } if (d < cd) { cd = d; close = o; } }
    for (const b of s.bolts || []) if (!b.g && hypot(b.x - p.x, b.y - p.y) < 330 && (p.x - b.x) * b.vx + (p.y - b.y) * b.vy > 0) s.tip = TIP.dodge; if (p.state !== 'free' && p.state !== 'dodge') { if (p.state !== 'climb' && p.state !== 'hang') return; s.tip = null; return; }
    if (!wolf) { if (!s.tip && foe) s.tip = TIP.wolf; return; } const m = hypot(inp.x, inp.y) > 0.2, t = target(s, p.ground ? N.look * 0.8 : N.air, m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim, 1.1); s.mark = t ? t.id : 0; if (s.tip) return;
    if (p.hold) { s.tip = TIP.toss; return; } if (p.ground && !p.rage && (food(s) || fallen(s))) { s.tip = TIP.eat; return; } if (!p.ground && t && p.z - (t.z || 0) > 60 && t.group === 'guard') { s.tip = TIP.drop; return; }
    if (foe && p.ground && p.hp < WW.maxHp(p) * 0.3) { s.tip = TIP.up; return; } const g = p.ground && prey(s); if (g && g.group === 'guard' && blind(g)) { s.tip = TIP.take; return; }
    if (t && hypot(t.x - p.x, t.y - p.y) < 130 && t.group !== 'animal') s.tip = (t.wear > 0 && t.block > 0) || (t.kind === 'captain' && guardHot(t)) ? TIP.breaks : TIP.claw;
  }
  WW.mod.fight = { step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
