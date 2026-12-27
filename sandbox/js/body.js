/* How you move. Paws and feet grip: you go where your body points, and turning, stopping and pushing off take effort instead of sliding.
 * p.turn (radians a second), p.brake (0 to 1, sitting back into a stop) and p.low (1 on all fours) are there for the skeleton. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { cos, sin, atan2, hypot, abs, max, min, exp, sqrt } = Math, { emit, noise } = WW.sim, J = C.jump, K = C.climb, T = C.stamina;
  const spend = (p, n) => { p.stamina = max(0, p.stamina - n); p.wait = T.wait; if (p.stamina <= 0) p.tired = true; };
  const near = (a, b, t) => a + clamp(b - a, -t, t);

  function step(s, inp) {
    const p = s.player, wolf = p.form === 'wolf', m = hypot(inp.x, inp.y); p.t += DT; p.hurt = max(0, p.hurt - DT); p.safe = max(0, p.safe - DT);
    p.wait -= DT; if (p.wait <= 0) p.stamina = min(T.max, p.stamina + T.back * DT); if (p.stamina > T.tired) p.tired = false;
    if (inp.change) change(s); if (p.state === 'change') { p.vx *= 0.9; p.vy *= 0.9; p.change = clamp(p.to === 'wolf' ? p.t / 1.3 : 1 - p.t / 1.3, 0, 1); if (p.t >= 1.3) { WW.become(s, p.to); p.state = 'free'; emit(s, 'changed', { to: p.to }); if (p.to === 'wolf') noise(s, p.x, p.y, 900, 'howl', 'player'); } gravity(s, p); return; }
    if (p.stun > 0) { p.stun -= DT; p.vx *= 0.88; p.vy *= 0.88; p.charge = 0; shift(s, p); gravity(s, p); return; }
    if (p.state === 'climb' || p.state === 'hang') { cling(s, p, inp, m); return; } if (p.state === 'pull') { pull(s, p); return; }
    if (p.state === 'dodge') { p.safe = max(p.safe, 0.05); p.speed = hypot(p.vx, p.vy); if (p.t > C.fight.dodge) p.state = 'free'; shift(s, p); gravity(s, p); return; }
    if (inp.dodge && p.ground && p.stamina > 8 && !p.eat) { const a = m ? atan2(inp.y, inp.x) : p.heading + Math.PI; spend(p, T.dodge); p.state = 'dodge'; p.t = 0; p.safe = 0.24; p.attack = null; p.vx = cos(a) * C.fight.dodgeSpeed; p.vy = sin(a) * C.fight.dodgeSpeed; if (m) p.heading = a; emit(s, 'dodge'); return; }
    free(s, p, inp, m, wolf);
  }

  function free(s, p, inp, m, wolf) {
    const Q = wolf ? C.wolf : C.man, still = p.attack || p.eat, run = m > 0.1 && inp.run && !p.tired && !still, slow = p.wet ? 0.5 : p.charge > 0 && !inp.run ? 0.55 : p.crouch ? 0.5 : 1, top = still ? 0 : m * (run ? Q.run : Q.walk) * slow * (wolf ? sqrt(C.wolf.scale[p.size]) : 1), v = p.speed, was = p.heading;
    if (run && p.ground) spend(p, (wolf ? T.run : T.runMan) * DT); if (run) p.wait = max(p.wait, 0.2);
    p.crouch = near(p.crouch, inp.drop && p.ground ? 1 : 0, DT * 7); const low = wolf && (run || (v > C.wolf.walk * 1.35)) ? 1 : 0; p.low = near(p.low, low, DT * 6);
    if (p.ground) {
      const want = m > 0.1 && !still ? atan2(inp.y, inp.x) : p.heading, off = wrap(want - p.heading), fast = wolf ? clamp((v - Q.walk) / (Q.run - Q.walk), 0, 1) : 0; let goal = top, rate = v < top ? (v < Q.walk * 0.7 ? Q.push || Q.accel : Q.accel) : Q.coast || Q.stop;
      const back = m > 0.1 && abs(off) > 1.9 && v > 230; if (back) { goal = 0; rate = Q.brake || Q.stop; } else if (m > 0.1 && abs(off) > 0.8) goal = min(goal, max(120, top * (1.25 - abs(off) * 0.45))); if (!m && v > 250) rate = Q.brake || Q.stop;
      const sit = wolf && v > 90 && (back || (!m && p.brake > 0) || (!m && v > 250)) ? 1 : 0; p.brake = near(p.brake, sit, DT * (sit ? 11 : 6));
      const t = (wolf ? lerp(Q.turn, Q.turnRun, fast) * (back ? 0.35 : 1) : Q.turn) * DT; p.heading = wrap(p.heading + clamp(off, -t, t)); p.speed = still ? p.speed * 0.8 : near(v, goal, rate * DT);
      if (!p.attack) { p.vx = cos(p.heading) * p.speed; p.vy = sin(p.heading) * p.speed; } if (p.brake > 0.5 && s.frame % 5 === 0) emit(s, 'skid', { x: p.x, y: p.y, z: p.z });
    } else { // in the air it keeps its way, with a little steering
      p.brake = 0; if (m > 0.1) { p.vx += inp.x * J.air * DT; p.vy += inp.y * J.air * DT; const a = wrap(atan2(inp.y, inp.x) - p.heading); p.heading = wrap(p.heading + clamp(a, -4 * DT, 4 * DT)); } const cap = max(p.launch || 0, Q.walk * 1.2), q = hypot(p.vx, p.vy); if (q > cap) { p.vx *= cap / q; p.vy *= cap / q; } p.speed = hypot(p.vx, p.vy);
    }
    p.turn += (wrap(p.heading - was) / DT - p.turn) * 0.25;
    // A tap hops. Holding crouches and puts stamina into a high leap; letting go springs.
    p.coyote = p.ground ? J.coyote : p.coyote - DT;
    if (inp.jump && !still && (p.ground || p.coyote > 0)) { if (!s.prev.jump) { p.charge = 1e-4; p.held = 0; } if (p.charge > 0) { p.held += DT; p.wait = max(p.wait, 0.2); const want = clamp((p.held - J.tap) / J.charge, 1e-4, 1), cost = (want - p.charge) * T.leap; if (cost > 0 && p.stamina >= cost) { p.charge = want; p.stamina -= cost; } } }
    else if (p.charge > 0) { if (s.prev.jump && (p.ground || p.coyote > 0) && !still) { const k = p.charge < 0.02 ? 0 : p.charge, hop = wolf ? J.hop : J.manHop, high = wolf ? J.high : J.manHigh; p.vz = lerp(hop, high, k); p.wait = max(p.wait, T.wait); p.ground = false; p.coyote = 0; p.airFrom = p.z; p.launch = max(hypot(p.vx, p.vy), Q.walk * 1.25); if (k > 0.3 && p.speed < 60 && m > 0.1) { p.vx = inp.x * 210; p.vy = inp.y * 210; } emit(s, 'jump', { high: k }); } p.charge = 0; }
    const q = shift(s, p); gravity(s, p); if (q.hits.length && m > 0.1 && !still) meet(s, p, q, inp, m, run, wolf); else p.press = 0;
    const w = geo.world.water(p.x, p.y), wet = w !== null && w !== undefined && p.z < w - 22; if (wet && !p.wet) emit(s, 'splash', { x: p.x, y: p.y }); p.wet = wet; if (wet && p.z < w - 44) { p.z = w - 44; p.vz = max(0, p.vz); p.ground = true; }
    p.hidden = p.speed < 200 && p.ground && !p.attack && geo.world.hides.some((h) => abs(h.x - p.x) < h.r && abs(h.y - p.y) < h.r && hypot(h.x - p.x, h.y - p.y) < h.r * (p.crouch > 0.5 || h.kind === 'hay' ? 1 : 0.5) && p.z < 90 + geo.world.ground(h.x, h.y));
    if (p.ground && p.speed > 300 && s.frame % 20 === 0) noise(s, p.x, p.y, 260, 'step', 'player');
  }
  function shift(s, p) { p.x += p.vx * DT; p.y += p.vy * DT; if (p.on) { const c = geo.moving.find((o) => o.key === p.on); if (c && p.ground) { p.x += (c.vx || 0) * DT; p.y += (c.vy || 0) * DT; } } const q = geo.push(p.x, p.y, p.r, p.z, p.low > 0.5 ? C.wolf.low : p.tall); p.x = q.x; p.y = q.y; if (q.hits.length && (p.ground || !q.nx)) { const into = p.vx * q.nx + p.vy * q.ny; if (into < 0) { p.vx -= q.nx * into; p.vy -= q.ny * into; p.speed = min(p.speed, max(60, hypot(p.vx, p.vy))); } } return q; }
  function gravity(s, p) {
    const f = geo.floorAt(p.x, p.y, p.z), on = geo.on; if (p.ground) { if (p.z - f > geo.STEP + 4) { p.ground = false; p.vz = 0; p.airFrom = p.z; p.launch = p.speed; } else { p.z = f; p.on = on && on.key ? on.key : 0; } return; }
    p.vz -= J.gravity * DT; p.z += p.vz * DT; if (p.z > f) return; const fall = p.airFrom - f, v = -p.vz, soft = on && on.soft; p.z = f; p.vz = 0; p.ground = true; p.on = on && on.key ? on.key : 0; if (v < 90) return; emit(s, 'land', { v, x: p.x, y: p.y, z: p.z, soft });
    if (v > 420) noise(s, p.x, p.y, soft ? 60 : 340, 'land', 'player'); const safe = p.form === 'wolf' ? 520 : 170; if (fall > safe && !soft) { const h = (fall - safe) * (p.form === 'wolf' ? 0.1 : 0.35); p.hp = max(1, p.hp - h); p.hurt = 0.4; p.stun = p.form === 'wolf' ? 0.25 : 0.8; emit(s, 'hurt', { n: h }); }
  }

  // ---- Walls --------------------------------------------------------------------
  /* Pushing against something: step up over it, catch its edge, or dig the claws in. */
  function meet(s, p, q, inp, m, run, wolf) {
    let b = null, bt = -1e9; for (const h of q.hits) { const f = geo.face(h, p.x, p.y), into = -(inp.x * f.nx + inp.y * f.ny) / m; if (into < 0.55) continue; const t = geo.topOf(h, p.x, p.y); if (t > bt) { bt = t; b = { h, f, t }; } } if (!b) { p.press = 0; return; } p.press = (p.press || 0) + DT;
    const up = b.t - p.z, reach = wolf ? K.reach : K.manReach; if (up <= reach && (run || !p.ground || p.press > 0.18) && room(b.h, p, b.t)) { grab(s, p, b, 'pull'); return; } if (!wolf || b.h.climb === false) return;
    if (!p.ground || run || p.press > 0.3) { if (p.stamina < 4) return; p.state = 'climb'; p.t = 0; p.climb = { id: b.h.id, nx: b.f.nx, ny: b.f.ny }; p.vz = max(120, min(p.vz, 320)); p.ground = false; p.charge = 0; p.press = 0; emit(s, 'grab', { x: p.x, y: p.y, z: p.z + 50 }); }
  }
  const room = (h, p, t) => { const f = geo.face(h, p.x, p.y), x = p.x - f.nx * (f.d + p.r + 3), y = p.y - f.ny * (f.d + p.r + 3); return geo.clear(x, y, p.r * 0.7, geo.topOf(h, x, y) + 2, 40); };
  function grab(s, p, b, state) { const f = b.f, x1 = p.x - f.nx * (f.d + p.r * 0.9 + 4), y1 = p.y - f.ny * (f.d + p.r * 0.9 + 4); p.state = state; p.t = 0; p.vx = p.vy = p.vz = 0; p.ground = false; p.charge = 0; p.press = 0; p.heading = atan2(-f.ny, -f.nx); p.climb = { id: b.h.id, nx: f.nx, ny: f.ny, x0: p.x, y0: p.y, z0: p.z, x1, y1, z1: geo.topOf(b.h, x1, y1) }; emit(s, 'grab', { x: p.x, y: p.y, z: p.z + 50 }); }
  function pull(s, p) { const c = p.climb, t = min(1, p.t / K.pull); p.z = lerp(c.z0, c.z1 + 1, min(1, t * 1.5)); const k = clamp((t - 0.35) / 0.65, 0, 1); p.x = lerp(c.x0, c.x1, k); p.y = lerp(c.y0, c.y1, k); if (t < 1) return; p.state = 'free'; p.climb = null; p.speed = p.form === 'wolf' ? 150 : 60; p.vx = cos(p.heading) * p.speed; p.vy = sin(p.heading) * p.speed; p.ground = true; p.airFrom = p.z; p.z = geo.floorAt(p.x, p.y, p.z + 4); emit(s, 'up'); }
  /* Claws in the wall. Ahead is up, sideways is sideways, back is down. At an edge it hangs, and ahead again pulls it up. */
  function cling(s, p, inp, m) {
    const c = p.climb, hang = p.state === 'hang', sx = -c.ny, sy = c.nx, up = m ? -(inp.x * c.nx + inp.y * c.ny) : 0, side = m ? inp.x * sx + inp.y * sy : 0; p.brake = 0; p.low = 0; p.charge = 0;
    if (inp.drop || (p.stamina <= 0 && !hang)) { p.state = 'free'; p.climb = null; p.vx = c.nx * 40; p.vy = c.ny * 40; p.vz = 0; p.airFrom = p.z; p.launch = 200; emit(s, 'drop'); return; }
    if (inp.jump && !s.prev.jump) { const away = up < -0.3 || (abs(side) < 0.4 && !hang && up < 0.3), k = p.stamina > 12; p.state = 'free'; p.climb = null; p.airFrom = p.z; p.launch = 380; spend(p, 10); if (away) { p.vx = c.nx * 330; p.vy = c.ny * 330; p.vz = 330; p.heading = atan2(c.ny, c.nx); } else { p.vx = sx * side * 300 + c.nx * 12; p.vy = sy * side * 300 + c.ny * 12; p.vz = k ? 430 : 250; } p.speed = hypot(p.vx, p.vy); emit(s, 'jump', { high: 0.3 }); return; }
    if (!hang) { spend(p, T.climb * DT * (abs(up) + abs(side) > 0.2 ? 1 : 0.4)); const want = up > 0.25 ? K.up * up : up < -0.25 ? K.down * up : 0; p.vz = near(p.vz, want, 1500 * DT); p.z += p.vz * DT; } else p.vz = 0;
    let v = abs(side) > 0.3 ? side * K.side * (hang ? 0.8 : 1) : 0, best = null, q = null;
    const hold = (w) => { q = geo.push(p.x + sx * w * DT - c.nx * 3, p.y + sy * w * DT - c.ny * 3, p.r, p.z, p.tall * 0.8); best = null; for (const h of geo.near(q.x, q.y, p.r + 14)) { if (h.base > p.z + 58 || h.climb === false || geo.topOf(h, q.x, q.y) < p.z + 8) continue; const f = geo.face(h, q.x, q.y); if (f.d > p.r + 12 || f.nx * c.nx + f.ny * c.ny < 0.35) continue; if (!best || f.d < best.f.d) best = { h, f }; } return best; };
    if (!hold(v) && v) { v = 0; hold(0); } // round a corner there may be nothing to hold: stay where the claws are
    if (!best) { p.state = 'free'; p.climb = null; p.airFrom = p.z; p.launch = 200; return; }
    p.x = q.x + best.f.nx * (p.r - best.f.d) * (best.f.d > p.r ? 1 : 0); p.y = q.y + best.f.ny * (p.r - best.f.d) * (best.f.d > p.r ? 1 : 0); p.vx = sx * v; p.vy = sy * v; p.speed = hypot(v, p.vz); c.id = best.h.id; c.nx = best.f.nx; c.ny = best.f.ny; p.heading = atan2(-c.ny, -c.nx);
    const top = geo.topOf(best.h, p.x, p.y), left = top - p.z; if (hang) { p.z = near(p.z, top - 58, 260 * DT); if (up > 0.4 && p.t > 0.12 && room(best.h, p, top)) grab(s, p, { h: best.h, f: geo.face(best.h, p.x, p.y), t: top }, 'pull'); else if (up < -0.4) { p.state = 'climb'; p.vz = -80; } return; }
    if (left <= 58) { if (up > 0.4 && room(best.h, p, top)) grab(s, p, { h: best.h, f: geo.face(best.h, p.x, p.y), t: top }, 'pull'); else if (up >= -0.25) { p.state = 'hang'; p.t = 0; p.z = min(p.z, top - 50); } }
    const f = geo.floorAt(p.x + c.nx * 2, p.y + c.ny * 2, p.z); if (p.vz <= 0 && p.z <= f + 1) { p.z = f; p.state = 'free'; p.climb = null; p.ground = true; p.airFrom = p.z; }
  }
  function change(s) { const p = s.player; if (p.state === 'change' || p.eat || p.attack || p.rage || p.stun > 0) return; if (p.state !== 'free') { p.state = 'free'; p.climb = null; } p.to = p.form === 'wolf' ? 'man' : 'wolf'; p.state = 'change'; p.t = 0; p.charge = 0; p.low = 0; emit(s, 'change', { to: p.to }); }
  WW.mod.body = { step, spend };
})(typeof globalThis !== 'undefined' ? globalThis : window);
