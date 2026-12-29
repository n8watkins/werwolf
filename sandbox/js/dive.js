/* The wolf under water. In water deep enough he goes down for as long as C is held and comes up by himself when it is let go, faster with Space. His air is his breath, the same
 * bar as on the run: it goes down all the time, twice as fast when he swims hard. Nothing is taken out of his hands: without air he rises, and what is over him can keep him down.
 * p.sub: 1 while he is under. p.dive: how far under, 0..1. p.breath: how much air is left, 0..1. Under water nobody sees or smells him (p.hidden). */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { cos, sin, atan2, hypot, max, min } = Math, T = C.stamina;
  const D = { float: 44 /* how deep he lies at the surface */, room: 14 /* so much more water he needs below him to go down */, air: 18 /* seconds */, hard: 2, start: 12 /* less breath than this and he stays up */, speed: 135, sprint: 215, push: 330, turn: 3.6,
    down: 100, up: 44, kick: 165, heave: 420, harm: 6, every: 0.7, slip: 55, edge: 40 /* so far away the open water may be */ };
  const near = (a, b, t) => a + clamp(b - a, -t, t);
  const level = (p) => { const l = geo.world.water(p.x, p.y); return l === undefined ? null : l; };
  /* Is there room under him to go down? */
  const deep = (p) => { const l = level(p); return p.form === 'wolf' && l !== null && p.z < l - D.float + 8 && l - D.float - geo.floorAt(p.x, p.y, l - D.float) >= D.room; };

  /* The nearest way out from under what is over him, as a direction, or null when it is too wide. */
  function out2(p, z, low) { for (let d = 8; d <= D.edge; d += 8) for (let k = 0; k < 12; k++) { const a = p.heading + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * (Math.PI / 6), x = p.x + cos(a) * d, y = p.y + sin(a) * d; if (level({ x, y }) !== null && geo.clear(x, y, p.r * 0.6, z, low) && geo.clear(p.x + cos(a) * d / 2, p.y + sin(a) * d / 2, p.r * 0.5, p.z, low)) return [cos(a), sin(a)]; } return null; }

  /* One step under water. True as long as this file moves him. */
  function step(s, p, inp, m) {
    if (!p.sub) {
      p.dive = 0; p.breath = p.stamina / T.max; if (!inp.drop || !p.wet || !p.ground || p.state !== 'free' || p.attack || p.hold || p.drag || p.eat || p.charge > 0 || p.tired || p.stamina < D.start || !deep(p)) return false;
      p.sub = 1; p.vz = -60; p.gasp = 0; p.stance = 0; p.leap = p.reach = p.arc = p.gather = null; p.strafe = p.glide = p.slip = p.brake = p.burst = 0; WW.sim.emit(s, 'dive', { x: p.x, y: p.y, z: p.z }); if (p.learnt) p.learnt.dive = (p.learnt.dive || 0) + 1;
    }
    const l = level(p); if (p.form !== 'wolf' || p.state !== 'free' || l === null) { out(p); p.ground = false; p.airFrom = p.z; return false; }
    const hard = m > 0.1 && inp.run && p.stamina > 0, low = C.wolf.low, ia = m > 0.1 ? atan2(inp.y, inp.x) : p.heading, was = p.heading;
    p.low = near(p.low, 1, DT * 6); p.crouch = near(p.crouch, 0, DT * 7); p.sprint = near(p.sprint, hard ? 1 : 0, DT * 3); p.jumpT = p.dodgeT = 0; p.charge = 0; p.attack = null;
    p.stamina = max(0, p.stamina - (T.max / D.air) * (hard ? D.hard : 1) * DT); p.wait = T.wait; p.breath = p.stamina / T.max;
    // He has weight in the water too: he turns, and glides on when he stops pulling
    p.heading = wrap(p.heading + clamp(wrap(ia - p.heading), -D.turn * DT, D.turn * DT)); p.turn += (wrap(p.heading - was) / DT - p.turn) * 0.25;
    const goal = m * (hard ? D.sprint : D.speed) * max(0.25, cos(wrap(ia - p.heading))), k = min(1, (D.push * DT) / (hypot(cos(p.heading) * goal - p.vx, sin(p.heading) * goal - p.vy) || 1));
    p.vx += (cos(p.heading) * goal - p.vx) * k; p.vy += (sin(p.heading) * goal - p.vy) * k; p.x += p.vx * DT; p.y += p.vy * DT;
    const q = geo.push(p.x, p.y, p.r, p.z, low); p.x = q.x; p.y = q.y; if (q.hits.length) { const into = p.vx * q.nx + p.vy * q.ny; if (into < 0) { p.vx -= q.nx * into; p.vy -= q.ny * into; } } p.speed = hypot(p.vx, p.vy);
    const empty = p.stamina <= 0, want = inp.jump ? D.kick : empty ? D.kick * 0.8 : inp.drop ? -D.down : D.up; p.vz = near(p.vz, want, D.heave * DT);
    const z = p.z + p.vz * DT, lid = p.vz > 0 && !geo.clear(p.x, p.y, p.r * 0.5, z, low); p.over = lid ? 1 : 0; if (lid) { p.vz = 0; const w = out2(p, z, low); if (w) { p.x += w[0] * D.slip * DT; p.y += w[1] * D.slip * DT; } } else p.z = z; // something is over him: from under a narrow one he slides out, under a wide one he has to swim
    const f = geo.floorAt(p.x, p.y, p.z) + 2; if (p.z < f) { p.z = f; p.vz = max(0, p.vz); } p.ground = true; p.on = 0; p.wet = true;
    p.dive = clamp((l - D.float - p.z) / 30, 0, 1); p.hidden = p.dive > 0.5;
    if (empty) { p.gasp += DT; if (p.gasp > D.every) { p.gasp = 0; p.safe = 0; WW.hurtPlayer(s, D.harm, null, { light: true }); } }
    if (p.z >= l - D.float && !(inp.drop && !empty)) { p.z = l - D.float; WW.sim.emit(s, 'surface', { x: p.x, y: p.y, z: p.z, gasp: p.breath < 0.35 ? 1 : 0 }); out(p); }
    return true;
  }
  function out(p) { p.sub = p.dive = p.over = 0; p.vz = 0; p.hidden = false; p.gasp = 0; }

  /* The light for an eye that is `under` units below the surface: green and near, and nothing left of the sky. L is the light of mood.js, filled anew for each picture. */
  function murk(L, under, night) {
    const k = clamp(under / 6, 0, 1), to = night ? [0.010, 0.030, 0.034] : [0.055, 0.150, 0.130], dim = night ? 0.8 : 0.45; if (k <= 0) return; L.fogD[0] += ((night ? 1 / 330 : 1 / 420) - L.fogD[0]) * k;
    for (let i = 0; i < 3; i++) { L.fog[i] += (to[i] - L.fog[i]) * k; L.zen[i] += (to[i] * 1.3 - L.zen[i]) * k; L.halo[i] *= 1 - k; L.disc[i] *= 1 - k; L.sunC[i] *= 1 - (1 - dim * [0.45, 0.9, 0.85][i]) * k; L.sky[i] *= 1 + ([0.6, 1.5, 1.2][i] - 1) * k; } L.stars[0] *= 1 - k; L.mist[0] *= 1 - k; L.rain *= 1 - k; L.wet *= 1 - k;
  }
  WW.dive = { D, step, deep, murk };
})(typeof globalThis !== 'undefined' ? globalThis : window);
