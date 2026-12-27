/* How you move. Paws and feet grip: you go where your body points, and turning, stopping and pushing off take effort instead of sliding.
 * The names written on the player for the skeleton and the screen are listed in BUILD.md. All of them are plain data. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { cos, sin, atan2, hypot, abs, max, min, sqrt, sign, PI } = Math, { emit, noise } = WW.sim, J = C.jump, K = C.climb, T = C.stamina, H = C.hop;
  const PHASE = ['catch', 'swing', 'kick', 'chest', 'legs'];
  const spend = (p, n) => { p.stamina = max(0, p.stamina - n); p.wait = T.wait; if (p.stamina <= 0) p.tired = true; };
  const near = (a, b, t) => a + clamp(b - a, -t, t), size = (p) => (p.form === 'wolf' ? C.wolf.scale[p.size] : 1);
  /* How tall he is right now: it follows how far down he is. */
  const height = (p) => (p.form === 'wolf' ? lerp(p.tall, C.wolf.low * size(p), p.low) : p.tall);
  const least = (p) => (p.form === 'wolf' ? C.wolf.low * size(p) : p.tall - 2); // and how low he can get

  function init(s) { const p = s.player; Object.assign(p, { stance: 0, low: p.form === 'wolf' ? 1 : 0, rear: 0, sprint: 0, burst: 0, arc: null, leap: null, grab: null, reach: null, hop: null, hopT: 0, chain: 0, again: null, foe: 0, strafe: 0, deaf: 0 }); }

  function step(s, inp) {
    const p = s.player, wolf = p.form === 'wolf', m = hypot(inp.x, inp.y); if (p.stance === undefined) init(s); p.t += DT; p.hurt = max(0, p.hurt - DT); p.safe = max(0, p.safe - DT); p.deaf = max(0, p.deaf - DT); p.hopT = max(0, p.hopT - DT);
    p.wait -= DT; if (p.wait <= 0) p.stamina = min(T.max, p.stamina + T.back * DT); if (p.stamina > T.tired) p.tired = false;
    if (p.state !== 'pull' && p.state !== 'hang') p.grab = null; if (p.state !== 'free' || !p.charge) p.arc = null; if (p.state !== 'free') p.strafe = 0; if (p.state !== 'free' && p.state !== 'climb') p.reach = null; if (p.state !== 'dodge') p.hop = null;
    if (inp.stance && wolf && p.state !== 'change') { p.stance = p.stance ? 0 : 1; emit(s, 'stance', { to: p.stance }); } if (s.frame % 6 === 0) watch(s, p, wolf);
    if (inp.change) change(s); if (p.state === 'change') { p.sprint = 0; p.vx *= 0.9; p.vy *= 0.9; p.change = clamp(p.to === 'wolf' ? p.t / 1.3 : 1 - p.t / 1.3, 0, 1); if (p.t >= 1.3) { WW.become(s, p.to); p.state = 'free'; emit(s, 'changed', { to: p.to }); if (p.to === 'wolf') noise(s, p.x, p.y, 900, 'howl', 'player'); } gravity(s, p); return; }
    if (p.stun > 0) { p.stun -= DT; if (p.state !== 'free') fall(p, p.vx, p.vy); p.vx *= 0.88; p.vy *= 0.88; p.speed = hypot(p.vx, p.vy); p.charge = p.sprint = 0; p.arc = null; shift(s, p); gravity(s, p); return; }
    if (p.state === 'climb') { cling(s, p, inp, m); return; } if (p.state === 'hang') { hanging(s, p, inp, m); return; } if (p.state === 'pull') { pull(s, p, inp, m); return; }
    if (p.state === 'dodge') { hopping(s, p, inp); return; }
    if (inp.dodge && p.ground && !p.eat && hop(s, p, inp, m)) return;
    free(s, p, inp, m, wolf);
  }

  /* Up or down on the legs. A sprint is always on all fours, a blow may rise (p.rear), and under a low roof he stays down. */
  function stand(p, wolf) {
    let want = !wolf ? 0 : p.sprint > 0.05 ? 1 : p.stance ? 0 : 1; if (wolf) want = min(want, 1 - (p.rear || 0));
    if (want < p.low && !geo.clear(p.x, p.y, p.r * 0.7, p.z, p.tall)) want = p.low; p.low = near(p.low, want, DT * C.wolf.stand * (p.rear > 0 ? 2 : 1));
  }

  function free(s, p, inp, m, wolf) {
    const Q = wolf ? C.wolf : C.man, still = p.attack || p.eat, run = m > 0.1 && inp.run && !p.tired && !still, walk = wolf ? lerp(Q.walk, Q.trot, p.low) : Q.walk, slow = p.wet ? 0.5 : p.charge > 0 && !inp.run ? 0.55 : p.crouch ? 0.5 : 1, v = p.speed, was = p.heading;
    const top = still ? 0 : m * (run ? Q.run : walk) * slow * (wolf ? sqrt(size(p)) : 1);
    if (run && p.ground) { if (wolf && p.sprint < 0.05 && !p.burst) { p.burst = 0.35; spend(p, T.burst); emit(s, 'sprint'); } spend(p, (wolf ? T.run : T.runMan) * DT); } if (run) p.wait = max(p.wait, 0.2); p.burst = run ? max(1e-3, p.burst - DT) : 0;
    if (p.ground || !run) p.sprint = near(p.sprint, run && wolf ? 1 : 0, DT * (run ? 2.6 : p.ground ? 3.5 : 1.2));
    p.crouch = near(p.crouch, inp.drop && p.ground ? 1 : 0, DT * 7); stand(p, wolf);
    if (p.ground) {
      const foe = wolf && !run && !still && p.foe && !p.rage ? find(s, p.foe) : null, fa = foe ? atan2(foe.y - p.y, foe.x - p.x) : 0, close = foe && hypot(foe.x - p.x, foe.y - p.y) < Q.circle, ia = m > 0.1 ? atan2(inp.y, inp.x) : 0, round = close && m > 0.1 && abs(wrap(ia - fa)) < 2;
      if (round) circle(p, Q, ia, fa, top, v);
      else {
        if (p.strafe) { p.speed *= max(0.2, cos(atan2(p.vy, p.vx) - p.heading)); p.strafe = 0; }
        const want = m > 0.1 && !still ? ia : close && v < 60 && !still ? fa : p.heading, off = wrap(want - p.heading), fast = wolf ? clamp((v - Q.trot) / (Q.run - Q.trot), 0, 1) : 0; let goal = top, rate = v < top ? (p.burst > 0.01 && wolf ? Q.burst : v < Q.walk * 0.7 ? Q.push || Q.accel : Q.accel) : Q.coast || Q.stop;
        const back = m > 0.1 && abs(off) > 1.9 && v > 230; if (back) { goal = 0; rate = Q.brake || Q.stop; } else if (m > 0.1 && abs(off) > 0.8) goal = min(goal, max(120, top * (1.25 - abs(off) * (run ? 0.3 : 0.45)))); if (!m && v > 230) rate = Q.brake || Q.stop;
        const sit = wolf && v > 90 && (back || (!m && p.brake > 0) || (!m && v > 230)) ? 1 : 0; p.brake = near(p.brake, sit, DT * (sit ? 11 : 6));
        const t = (wolf ? lerp(Q.turn, Q.turnRun, fast) * (back ? 0.45 : 1) : Q.turn) * DT; p.heading = wrap(p.heading + clamp(off, -t, t)); p.speed = still ? p.speed * 0.8 : near(p.speed, goal, rate * DT);
        if (!p.attack) { p.vx = cos(p.heading) * p.speed; p.vy = sin(p.heading) * p.speed; }
      }
      if (p.brake > 0.5 && s.frame % 5 === 0) emit(s, 'skid', { x: p.x, y: p.y, z: p.z }); if (run && wolf && p.speed > 300) bowl(s, p);
    } else { // in the air it keeps its way, with a little steering; a leap bent toward an edge is left alone while you agree with it
      p.brake = p.strafe = 0; const agree = p.leap && (m < 0.1 || abs(wrap(atan2(inp.y, inp.x) - atan2(p.vy, p.vx))) < 0.9); if (!agree) p.leap = null;
      if (m > 0.1 && !agree) { p.vx += inp.x * J.air * DT; p.vy += inp.y * J.air * DT; const a = wrap(atan2(inp.y, inp.x) - p.heading); p.heading = wrap(p.heading + clamp(a, -4 * DT, 4 * DT)); } const cap = max(p.launch || 0, Q.walk * 1.2), q = hypot(p.vx, p.vy); if (q > cap) { p.vx *= cap / q; p.vy *= cap / q; } p.speed = hypot(p.vx, p.vy);
    }
    p.turn += (wrap(p.heading - was) / DT - p.turn) * 0.25;
    jumping(s, p, inp, m, wolf, still);
    if (p.ground && run && wolf && v > 240 && !p.charge && !p.hold) spring(s, p);
    const hits = shift(s, p).hits.slice(); gravity(s, p); const paws = !still || (!p.ground && !p.eat && loose(s, p.attack)); if (p.ground) { p.leap = null; p.reach = null; } else if (paws && air(s, p, inp, m)) { p.attack = null; return; }
    if (hits.length && m > 0.1 && paws) { meet(s, p, hits, inp, m, run, wolf); if (p.state !== 'free') { p.attack = null; return; } } else p.press = 0;
    const w = geo.world.water(p.x, p.y), wet = w !== null && w !== undefined && p.z < w - 22; if (wet && !p.wet) emit(s, 'splash', { x: p.x, y: p.y }); p.wet = wet; if (wet && p.z < w - 44) { p.z = w - 44; p.vz = max(0, p.vz); p.ground = true; }
    p.hidden = (wolf ? p.sprint < 0.1 : p.speed < 200) && p.ground && !p.attack && geo.world.hides.some((h) => abs(h.x - p.x) < h.r && abs(h.y - p.y) < h.r && hypot(h.x - p.x, h.y - p.y) < h.r * (p.crouch > 0.5 || h.kind === 'hay' ? 1 : 0.5) && p.z < 90 + geo.world.ground(h.x, h.y));
    if (p.ground && p.speed > 300 && s.frame % 20 === 0) noise(s, p.x, p.y, 260, 'step', 'player');
  }

  /* A leap at nobody, or at somebody who is dead by now, is still a leap: the paws take an edge on the way, and that ends the blow. */
  const loose = (s, a) => { if (!a || (a.k !== 'pounce' && a.k !== 'drop') || a.hit) return false; const o = a.id && WW.fight ? WW.fight.byId(s, a.id) : null; return !(o && o.hp > 0); };

  // ---- Foes, and people in the way ------------------------------------------------
  const find = (s, id) => { for (const l of [s.guards, s.bosses]) for (const o of l) if (o.id === id) return o; return null; };
  const hostile = (o) => o.hp > 0 && (o.group === 'boss' ? o.mode !== 'idle' && o.mode !== 'dead' : o.mode === 'chase' || o.mode === 'attack');
  /* The one enemy he keeps his eyes on: the nearest one who is after him, and he does not change his mind for a small difference. */
  function watch(s, p, wolf) {
    let best = null, bd = C.wolf.notice; if (wolf) for (const l of [s.guards, s.bosses]) for (const o of l) { const mine = o.id === p.foe, d = hypot(o.x - p.x, o.y - p.y) - (mine ? 80 : 0); if (d < bd && abs((o.z || 0) - p.z) < 90 && (hostile(o) || mine && o.hp > 0 && o.mode === 'down')) { bd = d; best = o; } } p.foe = best ? best.id : 0;
  }
  /* Round a foe: the paws step sideways and the head stays on him. */
  function circle(p, Q, ia, fa, top, v) {
    const t = Q.turn * DT, was = v > 5 ? atan2(p.vy, p.vx) : ia; p.heading = wrap(p.heading + clamp(wrap(fa - p.heading), -t, t)); const off = wrap(ia - p.heading), side = sin(off), goal = min(top, lerp(top, Q.side, abs(side)), cos(off) < 0 ? Q.side * 0.8 : 1e9);
    p.brake = near(p.brake, 0, DT * 6); p.speed = near(v * max(0.3, cos(ia - was)), goal, (v < goal ? Q.accel : Q.coast) * DT); p.vx = cos(ia) * p.speed; p.vy = sin(ia) * p.speed; p.strafe = near(p.strafe, side * min(1, p.speed / Q.side), DT * 8);
  }
  /* Flat out into somebody: bystanders go down, guards stumble, and it costs him some speed. */
  function bowl(s, p) {
    const c = cos(p.heading), n = sin(p.heading), k = C.wolf.bump;
    for (const l of [s.people, s.guards]) for (const o of l) {
      const dx = o.x - p.x, dy = o.y - p.y; if (abs(dx) > 60 || abs(dy) > 60 || o.hp <= 0 || o.held || o.air || o.mode === 'in' || o.mode === 'gone' || o.mode === 'down' || abs((o.z || 0) - p.z) > 40) continue; const f = dx * c + dy * n; if (f < 0 || f > p.r + o.r + 8 || abs(dy * c - dx * n) > p.r + o.r) continue;
      if (o.group === 'guard') { if (o.stagger > 0.05) continue; o.stagger = 0.7; o.wind = 0; if (o.mode === 'attack') o.mode = 'chase'; o.kx = c * 230; o.ky = n * 230; noise(s, o.x, o.y, 260, 'crash', 'player'); } else if (WW.hurt) WW.hurt(s, o, 6, { down: true });
      p.speed *= k; p.vx *= k; p.vy *= k; emit(s, 'bowl', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, who: o.group });
    }
  }

  // ---- Hops -----------------------------------------------------------------------
  /* A quick low hop. He keeps facing his foe. Each one in a row costs more, so that two or three empty him. */
  function hop(s, p, inp, m) {
    const n = p.hopT > 0 ? p.chain + 1 : 1, cost = T.dodge + T.chain * (n - 1); if (p.stamina < (n > 1 ? cost : 8)) return false; const a = m ? atan2(inp.y, inp.x) : p.heading + PI, foe = p.foe ? find(s, p.foe) : null, b = foe ? atan2(foe.y - p.y, foe.x - p.x) : p.heading, off = wrap(a - b);
    spend(p, cost); p.chain = n; p.state = 'dodge'; p.t = 0; p.safe = H.safe; p.attack = null; p.charge = p.sprint = p.brake = 0; p.arc = p.again = null; p.hop = { side: sin(off), ahead: cos(off), n, z: 0 }; p.vx = cos(a) * H.speed; p.vy = sin(a) * H.speed; p.speed = H.speed; emit(s, 'dodge'); emit(s, 'hop', { n, x: p.x, y: p.y, z: p.z }); return true;
  }
  function hopping(s, p, inp) {
    if (!p.hop) p.hop = { side: 0, ahead: 0, n: 1, z: 0 }; p.hopT = H.chain; p.safe = max(p.safe, 0.05); if (inp.dodge && p.t > 0.08) p.again = { x: inp.x, y: inp.y }; const foe = p.foe ? find(s, p.foe) : null; if (foe) p.heading = wrap(p.heading + clamp(wrap(atan2(foe.y - p.y, foe.x - p.x) - p.heading), -14 * DT, 14 * DT));
    const u = p.t / H.time; if (u >= 1) p.vx = p.vy = p.speed = 0; p.z -= p.hop.z; shift(s, p); gravity(s, p); if (!p.ground) { p.z += p.hop.z; p.state = 'free'; p.launch = H.speed * 0.6; return; } // hopped off an edge
    p.hop.z = u < 1 ? 4 * H.high * size(p) * u * (1 - u) : 0; p.z += p.hop.z; stand(p, p.form === 'wolf'); if (p.t < H.time + H.rest) return; p.state = 'free'; p.hop = null;
    if (p.again) { const q = p.again; p.again = null; hop(s, p, q, hypot(q.x, q.y)); }
  }

  function shift(s, p) { p.x += p.vx * DT; p.y += p.vy * DT; if (p.on) { const c = geo.moving.find((o) => o.key === p.on); if (c && p.ground) { p.x += (c.vx || 0) * DT; p.y += (c.vy || 0) * DT; } } const q = geo.push(p.x, p.y, p.r, p.z, height(p)); p.x = q.x; p.y = q.y; if (q.hits.length && (p.ground || !q.nx)) { const into = p.vx * q.nx + p.vy * q.ny; if (into < 0) { p.vx -= q.nx * into; p.vy -= q.ny * into; p.speed = min(p.speed, max(60, hypot(p.vx, p.vy))); } } return q; }
  function gravity(s, p) {
    const f = geo.floorAt(p.x, p.y, p.z), on = geo.on; if (p.ground) { if (p.z - f > geo.STEP + 4) { p.ground = false; p.vz = 0; p.airFrom = p.z; p.launch = p.speed; } else { p.z = f; p.on = on && on.key ? on.key : 0; } return; }
    p.vz -= J.gravity * DT; if (p.vz > 0 && !geo.clear(p.x, p.y, p.r * 0.5, p.z + p.vz * DT, height(p)) && geo.clear(p.x, p.y, p.r * 0.5, p.z, height(p))) p.vz = 0; // his head meets something
    p.z += p.vz * DT; if (p.z > f) return; const drop = p.airFrom - f, v = -p.vz, soft = on && on.soft; p.z = f; p.vz = 0; p.ground = true; p.on = on && on.key ? on.key : 0; if (v < 90) return; emit(s, 'land', { v, x: p.x, y: p.y, z: p.z, soft });
    if (v > 420) noise(s, p.x, p.y, soft ? 60 : 340, 'land', 'player'); const safe = p.form === 'wolf' ? 520 : 170; if (drop > safe && !soft) { const h = (drop - safe) * (p.form === 'wolf' ? 0.1 : 0.35); p.hp = max(1, p.hp - h); p.hurt = 0.4; p.stun = p.form === 'wolf' ? 0.25 : 0.8; emit(s, 'hurt', { n: h }); }
  }
  /* Lets go of whatever he holds. */
  function fall(p, vx, vy) { p.state = 'free'; p.climb = p.grab = p.reach = p.leap = null; p.ground = false; p.vx = vx; p.vy = vy; p.vz = 0; p.airFrom = p.z; p.launch = 200; p.speed = hypot(vx, vy); }
  /* C at a wall: lets go, and does not catch hold again at once. */
  function letGo(s, p, c) { fall(p, c.nx * 40, c.ny * 40); p.deaf = 0.4; emit(s, 'drop'); }

  // ---- Jumping --------------------------------------------------------------------
  /* A tap hops. Holding crouches and puts stamina into a high leap, and shows where it would land; letting go springs. */
  function jumping(s, p, inp, m, wolf, still) {
    p.coyote = p.ground ? J.coyote : p.coyote - DT; const may = !still && (p.ground || p.coyote > 0);
    if (inp.jump && may) {
      if (!s.prev.jump) { p.charge = 1e-4; p.held = 0; } if (!(p.charge > 0)) return;
      p.held += DT; p.wait = max(p.wait, 0.2); const was = p.charge, want = clamp((p.held - J.tap) / J.charge, 1e-4, 1), cost = (want - was) * T.leap; if (cost > 0 && p.stamina >= cost) { p.charge = want; p.stamina -= cost; } if (was < 0.02 && p.charge >= 0.02) emit(s, 'charge');
      if (p.charge >= 0.02 && (!p.arc || s.frame % 4 === 0)) { const l = plan(p, inp, m, wolf); p.arc = { pts: l.pts, edge: !!l.edge, v: hypot(l.vx, l.vy) }; }
    } else if (p.charge > 0) {
      if (s.prev.jump && may) { const k = p.charge < 0.02 ? 0 : p.charge, l = plan(p, inp, m, wolf); p.vx = l.vx; p.vy = l.vy; p.vz = l.vz; p.leap = l.edge ? { z: l.edge.z } : null; if (k && hypot(p.vx, p.vy) > 60) p.heading = atan2(p.vy, p.vx); p.wait = max(p.wait, T.wait); p.ground = false; p.coyote = 0; p.airFrom = p.z; p.launch = l.launch; p.speed = hypot(p.vx, p.vy); emit(s, 'jump', { high: k }); }
      p.charge = 0; p.arc = null;
    }
  }
  /* The leap he would make now. When it would nearly reach an edge it is bent a little: [faster, to the side, higher], the smallest change first. */
  const BEND = [[1, 0, 1.05], [1.12, 0, 1], [1, 0.12, 1], [1, -0.12, 1], [1.12, 0, 1.06], [1.25, 0, 1.05], [0.88, 0, 1.06], [1.12, 0.13, 1.06], [1.12, -0.13, 1.06], [1.12, 0.26, 1.06], [1.12, -0.26, 1.06]];
  function plan(p, inp, m, wolf) {
    const k = p.charge < 0.02 ? 0 : p.charge, vz = lerp(wolf ? J.hop : J.manHop, wolf ? J.high : J.manHigh, k), from = p.speed < 60 && m > 0.1 ? atan2(inp.y, inp.x) : p.speed > 5 ? atan2(p.vy, p.vx) : p.heading; let v = hypot(p.vx, p.vy), launch = max(v, wolf ? C.wolf.trot : C.man.walk * 1.25); if (k && m > 0.1) launch = v = max(v, wolf ? lerp(J.ahead[0], J.ahead[1], k) * m : 180 * k);
    const go = (f, a, u) => { const x = cos(from + a) * v * f, y = sin(from + a) * v * f; return Object.assign(k ? fly(p, x, y, vz * u, 2.6) : { pts: [], edge: null }, { vx: x, vy: y, vz: vz * u, launch: launch * f }); };
    const plain = go(1, 0, 1), end = plain.pts[plain.pts.length - 1]; if (k < J.help || v < 60 || plain.edge || !end || end[2] > p.z + 40) return plain;
    for (const [f, a, u] of BEND) { const l = go(f, a, u); if (l.edge && l.edge.z > p.z + 40) return l; } return plain;
  }
  /* A flight worked out ahead of time: points along it, and the edge it ends on, if any. */
  function fly(p, vx, vy, vz, secs) {
    const pts = [[p.x, p.y, p.z]], tall = height(p), d = hypot(vx, vy), most = grasp(p), wx = d > 40 ? vx / d : cos(p.heading), wy = d > 40 ? vy / d : sin(p.heading); let x = p.x, y = p.y, z = p.z, edge = null, t = 0;
    for (let i = 1; t < secs; i++) { x += vx * DT; y += vy * DT; vz -= J.gravity * DT; z += vz * DT; t += DT; if (i % 2) continue; const q = geo.push(x, y, p.r, z, tall); x = q.x; y = q.y; const f = geo.floorAt(x, y, z); if (z <= f && vz < 0) { pts.push([x, y, f]); break; } edge = holds(p, x, y, z, vz, wx, wy, most, 0.4); if (edge) { pts.push([edge.x, edge.y, edge.z]); break; } if (i % 6 === 0) pts.push([x, y, z]); }
    return { pts, edge };
  }
  /* Sprinting at something low: up off the ground just before it, so that the paws can take it on the way over. */
  function spring(s, p) {
    const c = cos(p.heading), n = sin(p.heading); for (const d of [14, 28, 42]) { const e = seek(p, p.x + c * d, p.y + n * d, p.z, c, n, K.step, 0.6); if (!e || !e.h.low || e.z - p.z < 18) continue; p.vz = sqrt(2 * J.gravity * max(16, e.z - p.z - 14)); p.ground = false; p.airFrom = p.z; p.launch = p.speed; p.leap = { z: e.z }; emit(s, 'jump', { high: 0 }); return; }
  }

  // ---- Edges ----------------------------------------------------------------------
  /* The place on the edge of a part nearest to (x, y). u and v are in the part's own measures, so that it stays put on a moving cart. */
  function edge(h, x, y, side) {
    const [u, v] = geo.local(h, x, y); if (h.round) { const d = hypot(u, v) || 1, a = u / d, b = v / d; return place({ h, u: a * h.hw, v: b * h.hw, nu: a, nv: b, wide: 99, deep: 2 * h.hw }); }
    const k = side ? side === 1 : abs(u) - h.hw > abs(v) - h.hd, clip = (a, b) => { b = max(0, b - 8); return clamp(a, -b, b); }, a = k ? sign(u) || 1 : 0, b = k ? 0 : sign(v) || 1; return place({ h, u: k ? a * h.hw : clip(u, h.hw), v: k ? clip(v, h.hd) : b * h.hd, nu: a, nv: b, wide: k ? h.hd : h.hw, deep: 2 * (k ? h.hw : h.hd) });
  }
  function place(e) { const h = e.h, [x, y] = geo.at(h, e.u, e.v); e.x = x; e.y = y; e.z = geo.topAt(h, e.u, e.v); e.nx = e.nu * h.c - e.nv * h.s; e.ny = e.nu * h.s + e.nv * h.c; return e; }
  /* The sides of a part he is in front of: one, or two at a corner. Each has the way it faces, how far off he is (d) and how far past its end (past). */
  function sides(h, x, y) {
    const [u, v] = geo.local(h, x, y); if (h.round) { const f = geo.face(h, x, y); f.past = -99; f.side = 0; return [f]; }
    const du = abs(u) - h.hw, dv = abs(v) - h.hd, a = sign(u) || 1, b = sign(v) || 1, U = { nx: a * h.c, ny: a * h.s, d: du, past: dv, side: 1 }, V = { nx: -b * h.s, ny: b * h.c, d: dv, past: du, side: 2 };
    return du > 0 && dv > 0 ? [U, V] : [du > dv ? U : V];
  }
  /* What claws can climb: not a chimney, a beam or a fence, and not the smooth foot of a wall. */
  const climbs = (h) => !h.thin && !h.low && h.kind !== 'chimney' && (h.climb !== false || h.base >= 1);
  /* What to remember of an edge, and the edge again from that: carts have a key, everything else its number. */
  const keep = (e) => ({ id: e.h.key ? -1 : e.h.id, key: e.h.key || 0, kind: e.h.kind, u: e.u, v: e.v, nu: e.nu, nv: e.nv, nx: e.nx, ny: e.ny });
  function again(c) { const h = c.key ? geo.moving.find((o) => o.key === c.key && o.kind === c.kind) : geo.world.parts[c.id]; return h ? place({ h, u: c.u, v: c.v, nu: c.nu, nv: c.nv, wide: 99, deep: 2 * (h.round || c.nu ? h.hw : h.hd) }) : null; }
  /* Where he comes to stand when he goes over an edge, or null when there is no room. Narrow low things are gone over and not stood on. */
  function ends(p, e, fast) {
    const thin = e.deep < 2 * p.r, at = (d) => [e.x - e.nx * d, e.y - e.ny * d];
    if (e.h.low && !e.h.soft && (thin || (fast && e.deep <= 70))) { const d = e.deep + p.r * 1.1, [x, y] = at(d), [mx, my] = at(e.deep / 2); if (geo.clear(mx, my, p.r * 0.7, e.z + 2, least(p)) && geo.clear(x, y, p.r * 0.8, max(e.z - 34, geo.world.ground(x, y)), 60)) return { d, z: e.z + 3, over: true }; if (thin) return null; }
    for (const d of e.perch ? [1] : [min(p.r + 6, e.deep / 2), p.r * 0.65]) { const [x, y] = at(d), top = geo.topOf(e.h, x, y), z = geo.floorAt(x, y, top + 4); if (z > top - 6 && geo.clear(x, y, p.r * 0.7, z + 2, least(p))) return { d, z, over: false }; } return null; // well in from the edge, or just on it
  }
  /* The same edge, or with something in the way up there (a chimney, a turret) the nearest place along it where he gets over, up to `to` away;
   * `way` is the way he is already going along it, 1 or -1. When there is none he may perch on the very edge of it. */
  function room(p, e, to, way) {
    if (ends(p, e)) return e; const h = e.h, most = h.round ? 0 : (e.nu ? h.hd : h.hw) - 8, one = (j) => { const t = (e.nu ? e.v : e.u) + j; if (abs(t) > most) return null; const g = place({ ...e, u: e.nu ? e.u : t, v: e.nu ? t : e.v, way: sign(j) }); return ends(p, g) && geo.clear(g.x + g.nx * p.r, g.y + g.ny * p.r, p.r - 2, p.z, max(20, g.z - p.z)) ? g : null; };
    if (way) for (let k = 5; k <= to; k += 5) { const g = one(k * way); if (g) return g; } for (let k = 10; k <= to; k += 10) { const g = one(k) || one(-k); if (g) return g; }
    const g = { ...e, perch: true }; return ends(p, g) ? g : null;
  }
  /* The edge his paws can take from (x, y, z), if he wants to go that way (wx, wy). `most` is how high above the feet they get. */
  function seek(p, x, y, z, wx, wy, most, want) {
    let best = null, bd = 1e9; for (const h of geo.near(x, y, p.r + K.out).slice()) {
      if (h.peak <= z + geo.STEP || h.top > z + most) continue;
      for (const f of sides(h, x, y)) {
        const e = edge(h, x, y, f.side), rise = e.z - z, dx = x - e.x, dy = y - e.y, d = dx * e.nx + dy * e.ny, far = d - e.z * 0.01;
        if (rise <= geo.STEP || rise > most || d < p.r * 0.4 || d > p.r + K.out || abs(dy * e.nx - dx * e.ny) > 8 + p.r * 0.7 || e.wide < 10 || -(wx * e.nx + wy * e.ny) < want || far >= bd) continue; const g = room(p, e, 30); if (g) { bd = far; best = g; }
      }
    }
    return best;
  }
  /* The same in the air: he takes hold only while he is not about to sail over it, and not in a wild fall. */
  function holds(p, x, y, z, vz, wx, wy, most, want) { if (vz > 150 || vz < -K.fast) return null; const e = seek(p, x, y, z, wx, wy, most, want); return e && !(vz > 0 && z + (vz * vz) / (2 * J.gravity) > e.z - geo.STEP + 2) ? e : null; }
  const grasp = (p) => (p.form === 'wolf' ? K.reach : K.manReach) * size(p);

  /* In the air: catch an edge the paws reach, and look a moment ahead so that the arms go out in time. */
  function air(s, p, inp, m) {
    if (p.deaf > 0 || inp.drop) { p.reach = null; return false; } const v = hypot(p.vx, p.vy), most = grasp(p); let wx = cos(p.heading), wy = sin(p.heading), want = 0.6; if (m > 0.1) { wx = inp.x / m; wy = inp.y / m; want = 0.35; } else if (v > 40) { wx = p.vx / v; wy = p.vy / v; want = 0.4; }
    const e = holds(p, p.x, p.y, p.z, p.vz, wx, wy, most, want); if (e) { grab(s, p, e, 0); return true; }
    if (p.reach) p.reach.t = max(0, p.reach.t - DT); if (s.frame % 3 && p.reach) return false;
    let x = p.x, y = p.y, z = p.z, vz = p.vz, got = null, t = 0; const tall = height(p); while (t < 0.42 && !got) { for (let i = 0; i < 3; i++) { x += p.vx * DT; y += p.vy * DT; vz -= J.gravity * DT; z += vz * DT; } t += 3 * DT; const q = geo.push(x, y, p.r, z, tall); x = q.x; y = q.y; got = holds(p, x, y, z, vz, wx, wy, most, want); } p.reach = got ? { x: got.x, y: got.y, z: got.z, t } : null; return false;
  }

  // ---- Over the edge --------------------------------------------------------------
  /* Takes hold of an edge. The way of the body is a smooth line through a few places, measured from the point between the paws:
   * how far out from the wall, how far along it, and how high. `first` is the phase it begins with: 0 from the air or the wall, 2 from hanging. */
  function grab(s, p, e, first) {
    ease(p); const wolf = p.form === 'wolf', k = size(p), r = p.r, rise = e.z - p.z, into = max(0, -(p.vx * e.nx + p.vy * e.ny)), fast = into > 200, low = first === 0 && (rise < 40 || (rise <= K.step * k && (p.ground || !!e.h.low || fast))), end = ends(p, e, fast), dx = p.x - e.x, dy = p.y - e.y, o = dx * e.nx + dy * e.ny, a = dy * e.nx - dx * e.ny, u = -rise, hang = max(-K.hang * k, min(u, geo.floorAt(p.x, p.y, p.z) - e.z));
    const wait = (low ? K.low : K.phase).map((t) => t * (fast ? K.leap : 1) * (wolf ? 1 : K.man)), pace = end.over ? clamp(into * 0.75, 110, 330) : fast ? 230 : wolf ? 130 : 60;
    const way = low ? [[min(o, r + 4), a * 0.6, u * 0.85], [r, a * 0.25, u * 0.65], [r * 0.8, 0, u * 0.36], [end.over ? -r * 0.35 : r * 0.1, 0, end.over ? 4 : -3]] : [[lerp(o, r, 0.6), a * 0.6, lerp(u, hang, 0.35)], [r, a * 0.25, hang],[r * 0.95, 0, hang * 0.52], [r * 0.12, 0, -7]];
    if (end.over) wait[4] = max(wait[4], (end.d - r * 0.35) / 420); const pts = [[o, a, u], ...way.slice(first), [-end.d, 0, end.z - e.z]], at = [0]; for (let i = first; i < 5; i++) at.push(at[at.length - 1] + wait[i]);
    const roof = (d) => geo.topOf(e.h, e.x - e.nx * d, e.y - e.ny * d), slope = end.over ? 0 : clamp(roof(end.d + 1) - roof(end.d), -1, 1.2), x1 = e.x - e.nx * end.d, y1 = e.y - e.ny * end.d;
    p.climb = Object.assign(keep(e), { first, pts, at, v0: [-into * 0.35, 0, first ? 0 : clamp(p.vz, -420, 160)], v1: [-pace, 0, end.over ? -40 : slope * pace], over: end.over, duck: !geo.clear(x1, y1, r * 0.7, end.z + 2, p.tall), pace, x0: p.x, y0: p.y, z0: p.z, x1, y1, z1: end.z });
    p.state = 'pull'; p.t = 0; p.ground = false; p.vx = p.vy = p.vz = 0; p.charge = p.press = p.on = 0; p.arc = p.leap = p.reach = null; p.grab = { phase: PHASE[first], t: 0, x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny, low, over: end.over };
    if (first) emit(s, 'kick', { x: p.x, y: p.y, z: p.z }); else { emit(s, 'catch', { x: e.x, y: e.y, z: e.z }); emit(s, 'grab', { x: e.x, y: e.y, z: e.z }); }
  }
  /* A smooth line through the places, one number at a time. */
  function along(c, t, j) {
    const P = c.pts, A = c.at, n = P.length - 1; let i = 0; while (i < n - 1 && t >= A[i + 1]) i++; const d = A[i + 1] - A[i], u = clamp((t - A[i]) / d, 0, 1), v = (q) => (q === 0 ? c.v0[j] : q === n ? c.v1[j] : (P[q + 1][j] - P[q - 1][j]) / (A[q + 1] - A[q - 1])), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * P[i][j] + (u3 - 2 * u2 + u) * d * v(i) + (3 * u2 - 2 * u3) * P[i + 1][j] + (u3 - u2) * d * v(i + 1);
  }
  /* Moves him toward a place, never faster than the limit. */
  function toward(p, x, y, z, most) { const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = hypot(dx, dy, dz), k = d > most * DT ? (most * DT) / d : 1; p.x += dx * k; p.y += dy * k; p.z += dz * k; }
  /* A fall and a push out of a wall in the same step may add up: the first step on a wall is no longer than any other. */
  function ease(p) { const { x, y, z } = p; if (hypot(x - p.px, y - p.py, z - p.pz) > 60) return; p.x = p.px; p.y = p.py; p.z = p.pz; toward(p, x, y, z, K.speed); }
  const face = (p, nx, ny) => { p.heading = wrap(p.heading + clamp(wrap(atan2(-ny, -nx) - p.heading), -14 * DT, 14 * DT)); };
  function pull(s, p, inp, m) {
    const c = p.climb, g = p.grab, e = c && again(c); if (!e || !g) { fall(p, 0, 0); return; } const n = c.at.length - 1, t = min(p.t, c.at[n]); let i = 0; while (i < n - 1 && t >= c.at[i + 1]) i++; const ph = c.first + i, was = PHASE.indexOf(g.phase);
    if (inp.drop && ph < 3) { letGo(s, p, e); return; } g.phase = PHASE[ph]; g.t = clamp((t - c.at[i]) / (c.at[i + 1] - c.at[i]), 0, 1); g.x = e.x; g.y = e.y; g.z = e.z; g.nx = c.nx = e.nx; g.ny = c.ny = e.ny; p.brake = 0; if (p.form === 'wolf' && (!g.low || c.duck)) p.low = near(p.low, c.duck && ph > 1 ? 1 : ph < 4 || p.stance ? 0 : 1, DT * 5);
    if (was < 2 && ph >= 2) { if (p.form === 'wolf' && !g.low && !p.rage && (m < 0.1 || -(inp.x * e.nx + inp.y * e.ny) / m < 0.3)) { hang(p, e); return; } emit(s, 'kick', { x: p.x, y: p.y, z: p.z }); } if (was < 3 && ph >= 3) emit(s, 'over', { x: e.x, y: e.y, z: e.z });
    const o = along(c, t, 0), a = along(c, t, 1), x0 = p.x, y0 = p.y, z0 = p.z; toward(p, e.x + e.nx * o - e.ny * a, e.y + e.ny * o + e.nx * a, e.z + along(c, t, 2), K.speed); if (ph < 2) p.z = max(p.z, min(geo.floorAt(p.x, p.y, p.z), z0 + 8));
    p.speed = hypot(p.x - x0, p.y - y0) / DT; if (!c.over) p.sprint = near(p.sprint, 0, DT * 3); face(p, e.nx, e.ny); if (p.t < c.at[n]) return;
    p.state = 'free'; p.climb = p.grab = null; p.speed = c.pace; p.vx = -e.nx * c.pace; p.vy = -e.ny * c.pace; p.vz = c.over ? -40 : 0; p.airFrom = p.z; p.launch = max(c.pace, 180); if (c.over) p.deaf = 0.15; else { const f = geo.floorAt(p.x, p.y, p.z + 4); if (abs(f - p.z) < 14) { p.ground = true; p.z = f; p.on = geo.on && geo.on.key ? geo.on.key : 0; } } emit(s, 'up');
  }

  // ---- Walls ----------------------------------------------------------------------
  /* Pushing against something: over it when it is low, or dig the claws in. An edge higher up is for the paws: leap for it or climb. */
  function meet(s, p, hits, inp, m, run, wolf) {
    const w = { x: inp.x / m, y: inp.y / m }; if (!hits.some((h) => sides(h, p.x, p.y).some((f) => f.past < p.r * 0.8 && -(w.x * f.nx + w.y * f.ny) >= 0.55))) { p.press = 0; return; } p.press = (p.press || 0) + DT;
    if (p.ground && (run || p.press > 0.18)) { const e = seek(p, p.x, p.y, p.z, w.x, w.y, wolf ? K.step * size(p) : K.manStep, 0.55); if (e) { grab(s, p, e, 0); return; } } if (!wolf || p.reach || (p.leap && p.vz > -60) || p.deaf > 0 || p.stamina < 4 || !(p.ground ? run || p.press > 0.3 : true)) return;
    const b = hold(p, p.x, p.y, { nx: -w.x, ny: -w.y }, 0, w, 0.55), c = b && { id: b.h.id, nx: b.f.nx, ny: b.f.ny }; if (b && b.t - p.z >= geo.STEP && leads(p, b, c, w)) claws(s, p, c, clamp(p.vz, 60, 260), 0);
  }
  /* Is there any use in climbing this wall: not when a floor is right above his head with no way round it, or when he reaches the edge from here and cannot get over. */
  function leads(p, b, c, w) {
    const o = lid(p, p.x, p.y, p.z + 36); if (o && !round(p, c, o)) return false; if (b.t - p.z > K.hang * size(p) + 20) return true;
    const e = edge(b.h, p.x, p.y, b.f.side), far = hold(p, p.x, p.y, c, p.r * 2, w, 0.35); return !!(room(p, e, 80) || above(p, e) || (far && far.h !== b.h));
  }
  /* Claws into the wall. `far` is how much deeper than the body reaches they may look for it: behind the edge of a low wing there may be a taller wall. */
  function claws(s, p, c, vz, far) { ease(p); p.state = 'climb'; p.t = 0; p.climb = { id: c.id, nx: c.nx, ny: c.ny, k: 0, n: 0, far }; p.vz = vz; p.ground = false; p.charge = p.press = 0; p.arc = p.leap = p.grab = null; emit(s, 'grab', { x: p.x, y: p.y, z: p.z + 50 }); }
  /* Off the wall: away from it, up it, or sideways. Returns true when he jumped. */
  function kickOff(s, p, inp, c, up, side, hang) {
    if (!inp.jump || s.prev.jump) return false; const { nx, ny } = c, away = up < -0.3 || (abs(side) < 0.4 && !hang && up < 0.3), k = p.stamina > 12; if (away) fall(p, nx * 330, ny * 330); else fall(p, -ny * side * 300 + nx * 12, nx * side * 300 + ny * 12); p.vz = away ? 330 : k ? 430 : 250; if (away) p.heading = atan2(ny, nx); p.launch = 380; p.deaf = 0.12; spend(p, 10); emit(s, 'jump', { high: 0.3 }); return true;
  }
  /* The wall within reach of the body that the claws take. Of all the sides he touches it is the one he pushes into (w), and he keeps
   * the one he has (c) when it makes little difference. `alike` is how nearly it must face the same way, unless he pushes into it. */
  function hold(p, x, y, c, far, w, alike) {
    const q = geo.push(x, y, p.r, p.z, p.tall * 0.8), qx = q.x, qy = q.y, over = K.hang * size(p); let best = null, most = -1e9;
    for (const h of geo.near(qx, qy, p.r + 14 + far)) {
      if (!climbs(h) || h.base > p.z + over * 1.15) continue; const t = geo.topOf(h, qx, qy); if (t < p.z + (far ? over + 2 : 8)) continue;
      for (const f of sides(h, qx, qy)) {
        const same = f.nx * c.nx + f.ny * c.ny, into = w ? -(w.x * f.nx + w.y * f.ny) : 0; if (f.past > p.r + (h.id === c.id ? 8 : 2) || f.d > p.r + 12 + far || (same < alike && (into < 0.5 || f.d > p.r + 12))) continue;
        const v = 50 * (max(0, into) + (same > 0.9 ? 0.25 : 0)) - f.d - max(0, f.past) * 0.5 + min(t - p.z, 300) * 0.01; if (v > most) { most = v; best = { h, f, t, x: qx, y: qy }; }
      }
    }
    return best;
  }
  /* A wall that goes on right above this edge: an upper floor that sticks out, or a parapet. */
  function above(p, e) { for (const h of geo.near(e.x, e.y, 24)) if (h !== e.h && climbs(h) && h.base <= e.z + 6 && geo.topOf(h, e.x, e.y) > e.z + geo.STEP && geo.face(h, e.x, e.y).d < 4) return h; return null; }

  /* How far a part goes on from (x, y) in a direction. */
  const reach = (o, x, y, dx, dy) => (o.round ? o.hw : o.hw * abs(dx * o.c + dy * o.s) + o.hd * abs(dy * o.c - dx * o.s)) - ((x - o.x) * dx + (y - o.y) * dy);
  /* A floor or a stair over his head that he must climb round: the part, or null. A small step out is left to the wall itself. */
  function lid(p, x, y, z) {
    let best = null, most = 20; for (const o of geo.near(x, y, p.r)) {
      if (o.base <= p.z + 8 || o.base >= z + p.tall * 0.8) continue; const [u, v] = geo.local(o, x, y), du = abs(u) - o.hw, dv = abs(v) - o.hd, d = o.round ? hypot(u, v) - o.hw : du > 0 || dv > 0 ? hypot(max(0, du), max(0, dv)) : max(du, dv); if (p.r - d > most) { most = p.r - d; best = o; }
    } return best;
  }
  /* The way round it along its underside: out or to the side, whichever is shorter, or null. */
  function round(p, c, h) {
    const W = geo.world.parts[c.id], out = (x, y) => { const [u, v] = geo.local(h, p.x, p.y), a = x * h.c + y * h.s, b = y * h.c - x * h.s, r = p.r + 0.5; if (h.round) return reach(h, p.x, p.y, x, y) + r; return min(a ? (sign(a) * (h.hw + r) - u) / a : 1e9, b ? (sign(b) * (h.hd + r) - v) / b : 1e9); }; let best = null;
    for (const [x, y, side] of [[c.nx, c.ny, 0], [-c.ny, c.nx, 1], [c.ny, -c.nx, 1]]) {
      const t = out(x, y); if (t > 100 || (best && t >= best.t) || (side && (!W || reach(W, p.x, p.y, x, y) < t - p.r * 0.4)) || geo.push(p.x + x * t, p.y + y * t, p.r - 3, p.z, h.base - p.z - 0.1).hits.length) continue;
      const deck = !side && !climbs(h) ? seek(p, p.x + x * t, p.y + y * t, max(p.z, h.base - p.tall * 0.8 - 1), -x, -y, grasp(p), 0.35) : null; if (side || climbs(h) || (deck && deck.h === h)) best = { x, y, t, v: side ? 150 : 240, deck };
    }
    return best;
  }
  /* On the wall with something over his head: round it (true while he goes), or no higher when there is no way. */
  function jetty(s, p, c) {
    const h = lid(p, p.x, p.y, p.z + p.vz * DT); if (!h) return false; const b = round(p, c, h); p.vz = 0; p.reach = null; if (!b) return false;
    p.vx = b.x * b.v; p.vy = b.y * b.v; p.x += p.vx * DT; p.y += p.vy * DT; p.speed = b.v; if (b.deck) { if (b.t <= b.v * DT + 1) grab(s, p, b.deck, 0); } else if (b.v === 240) c.id = h.id; return true;
  }

  /* One claw after the other. Ahead is up, sideways is sideways, back is down. At an edge the paws take over. */
  function cling(s, p, inp, m) {
    const c = p.climb; if (!c) { fall(p, 0, 0); return; } const sx = -c.ny, sy = c.nx, up = m ? -(inp.x * c.nx + inp.y * c.ny) : 0, side = m ? inp.x * sx + inp.y * sy : 0, over = K.hang * size(p); p.brake = p.sprint = p.charge = 0; p.low = near(p.low, 0, DT * 6);
    if (inp.drop || p.stamina <= 0) { letGo(s, p, c); return; } if (kickOff(s, p, inp, c, up, side, false)) return;
    const go = abs(up) + abs(side) > 0.2, beat = clawing(c, go); spend(p, T.climb * DT * (go ? 1 : 0.4)); p.vz = near(p.vz, up > 0.25 ? K.up * up * beat : up < -0.25 ? K.down * up : 0, 1100 * DT); if (p.vz > 0 && jetty(s, p, c)) return; p.z += p.vz * DT;
    const w = m > 0.1 ? { x: inp.x / m, y: inp.y / m } : null, at = (q, alike) => hold(p, p.x + sx * q * DT - c.nx * 3, p.y + sy * q * DT - c.ny * 3, c, c.far || 0, w, alike), mid = (b) => sign((b.x - b.h.x) * b.f.ny - (b.y - b.h.y) * b.f.nx); // mid: which way along the wall is its middle
    let v = abs(side) > 0.3 ? side * K.side * beat : 0, b = at(v, 0.35); if (v && (!b || (b.f.past > -2 && mid(b) * v < 0))) { v = 0; b = at(0, 0.35); } if (!b) b = at(0, -0.1); // the end of the wall stops him; right on a corner the other side will do
    if (!b) { fall(p, 0, 0); return; } const f = b.f, gap = f.past > 0 ? p.r - f.d : min(0, p.r - f.d), in0 = f.past > -8 && !v ? mid(b) * K.side * DT : 0, x = b.x + f.nx * gap, y = b.y + f.ny * gap, fits = in0 && !lid(p, x - f.ny * in0, y + f.nx * in0, p.z + 8) && !geo.push(x - f.ny * in0, y + f.nx * in0, p.r - 1, p.z, p.tall * 0.8).hits.length, q = geo.push(fits ? x - f.ny * in0 : x, fits ? y + f.nx * in0 : y, p.r, p.z, p.tall * 0.8);
    toward(p, q.x, q.y, p.z, 420); if (c.far && f.d < p.r + 12) c.far = 0; // half past a corner: in, until the claws have wall under them
    p.vx = sx * v; p.vy = sy * v; p.speed = hypot(v, p.vz); c.id = b.h.id; c.nx = f.nx; c.ny = f.ny; face(p, c.nx, c.ny); const e = edge(b.h, p.x, p.y, f.side), left = e.z - p.z, on = m ? -(inp.x * c.nx + inp.y * c.ny) : 0; p.reach = on > 0.25 && left < over + 34 ? { x: e.x, y: e.y, z: e.z, t: max(0, left - over) / K.up } : null;
    if (left <= over + 2 && on >= -0.25) {
      const g = on > 0.25 ? room(p, e, 80) : ends(p, e) && e; if (g) { p.vz = min(p.vz, 120); if (on > 0.25 && hypot(g.x - p.x, g.y - p.y) < p.r + 24) grab(s, p, g, 0); else hang(p, on > 0.25 ? e : g); return; } // room above: over it, or hang there, or hang and go along to it
      if (!c.far && on > 0.25 && hold(p, p.x, p.y, c, p.r * 2, w, 0.35)) c.far = p.r * 2; if (!c.far && !above(p, e)) { hang(p, e); return; } // a taller wall behind this edge: on up that one
    }
    const floor = geo.floorAt(p.x + c.nx * 2, p.y + c.ny * 2, p.z); if (p.vz <= 0 && p.z <= floor + 1) stood(p, floor);
  }
  const stood = (p, f) => { p.z = f; p.state = 'free'; p.climb = p.reach = p.grab = null; p.ground = true; p.airFrom = p.z; p.vx = p.vy = p.vz = p.speed = 0; };
  /* Which claw is moving (c.n) and how far it is (c.k). The answer is how fast the body goes with it: it stops between two pulls. */
  function clawing(c, go) { if (go) { c.k += DT / K.claw; if (c.k >= 1) { c.k -= 1; c.n = c.n ? 0 : 1; } } return 0.35 + 1.3 * sin(PI * c.k) ** 2; }

  /* Hanging by the paws. Sideways goes along the edge, ahead pulls him up, back climbs down, C lets go. */
  function hang(p, e) { p.state = 'hang'; p.t = 0; p.climb = Object.assign(keep(e), { k: 0, n: 0 }); p.grab = { phase: 'swing', t: 1, x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny, low: false }; p.vx = p.vy = p.vz = p.speed = 0; p.reach = null; }
  function hanging(s, p, inp, m) {
    const c = p.climb; let e = c && again(c); if (!e || !p.grab) { fall(p, 0, 0); return; } const side = m ? inp.y * e.nx - inp.x * e.ny : 0, up = m ? -(inp.x * e.nx + inp.y * e.ny) : 0; c.nx = e.nx; c.ny = e.ny; p.brake = p.sprint = p.charge = 0; p.low = near(p.low, 0, DT * 6);
    if (inp.drop) { letGo(s, p, c); return; } if (kickOff(s, p, inp, c, up, side, true)) return; const g = up > 0.4 && p.t > 0.12 ? room(p, e, 80, c.way) : null; if (g && hypot(g.x - e.x, g.y - e.y) < 12) { grab(s, p, g, 2); return; }
    const go = g ? sign((g.y - e.y) * e.nx - (g.x - e.x) * e.ny) : abs(side) > 0.3 ? side : 0; let v = 0; c.way = g ? g.way : 0; // something in the way up there: along to where he gets over
    if (go) { const w = go * K.side * clawing(c, true), b = next(p, e, w); if (b) { e = b; v = w; Object.assign(c, keep(b)); } else if (g) { grab(s, p, g, 2); return; } }
    Object.assign(p.grab, { x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny }); toward(p, e.x + e.nx * p.r, e.y + e.ny * p.r, e.z - K.hang * size(p), 260); const f = geo.floorAt(p.x, p.y, p.z); if (p.z < f) p.z = near(p.z, f, 8); p.vx = -e.ny * v; p.vy = e.nx * v; p.speed = abs(v); face(p, e.nx, e.ny);
    if (up > 0.4 && p.t > 0.12) { if (g || p.stamina < 4) return; const far = hold(p, p.x, p.y, c, p.r * 2, null, 0.35) ? p.r * 2 : 0; if (far || above(p, e)) claws(s, p, c, 60, far); } // up and over, or on up the wall behind
    else if (up < -0.4) { if (p.z <= f + 2) stood(p, p.z); else if (e.h.climb === false || p.stamina < 4) letGo(s, p, c); else claws(s, p, c, -80, 0); }
  }
  /* Paw over paw to the next hold, also onto the edge of the next house when it is level enough. */
  function next(p, e, w) {
    const dx = -e.ny * w * DT, dy = e.nx * w * DT, x = e.x + dx, y = e.y + dy; let b = null, bd = 9;
    for (const h of geo.near(x, y, 10).slice()) { if (h.thin || h.peak < e.z - 24) continue; const g = edge(h, x + e.nx * p.r, y + e.ny * p.r), d = hypot(g.x - x, g.y - y) + abs(g.z - e.z) * 0.3; if (g.wide < 10 || abs(g.z - e.z) > 24 || g.nx * e.nx + g.ny * e.ny < 0.35 || d >= bd || (g.x - e.x) * dx + (g.y - e.y) * dy <= 1e-6 || (h !== e.h && above(p, g))) continue; bd = d; b = g; }
    if (!b) return null; const q = geo.push(p.x + dx * 3, p.y + dy * 3, p.r - 1, p.z, p.tall * 0.8); return (q.x - p.x) * dx + (q.y - p.y) * dy > 0 ? b : null;
  }

  function change(s) { const p = s.player; if (p.state === 'change' || p.eat || p.attack || p.rage || p.stun > 0) return; if (p.state === 'climb' || p.state === 'hang' || p.state === 'pull') fall(p, 0, 0); p.to = p.form === 'wolf' ? 'man' : 'wolf'; p.state = 'change'; p.t = 0; p.charge = 0; p.arc = null; p.low = 0; p.stance = 0; emit(s, 'change', { to: p.to }); }
  WW.mod.body = { init, step, spend };
})(typeof globalThis !== 'undefined' ? globalThis : window);
