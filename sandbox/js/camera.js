/* The camera sits behind whoever you are. It never goes through a wall: it pulls in at once and eases back out. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap, smooth } = WW.m, { abs, cos, sin, asin, exp } = Math;

  /* Inside a house. WALL: how much of the walls round a room still counts as in it. */
  const WALL = 14, TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75], ROUND = TURNS.slice(0, 9), ABOUT = TURNS.concat(2.1, -2.1, 2.45, -2.45, 2.8, -2.8, 3.1);
  /* Is the point in something? As geo.solid, and the board over a door too: that one is thin, so that eyes see past it, but the camera may not sit in it. */
  function solid(x, y, z, pad) {
    if (geo.solid(x, y, z, pad)) return true;
    for (const p of geo.near(x, y, pad)) if (p.room && p.thin && z > p.base - pad && z < p.peak + pad) { const [u, v] = geo.local(p, x, y); if (Math.abs(u) < p.hw + pad && Math.abs(v) < p.hd + pad) return true; }
    return false;
  }
  /* How near he is to going through a door, 0..1: in line with it and close on either side. Not from up on the roof over it, and outside only when he is heading through, not running by. */
  const BEFORE = new WeakMap();
  /* How far before a door it begins to come down to it: 100 where there is room, less in a narrow yard, where it stays up and looks over the wall behind him for longer. */
  const reachOf = (d) => { if (!BEFORE.has(d)) { let k = 30; while (k < 160 && geo.ray(d.x + cos(d.a) * 24, d.y + sin(d.a) * 24, 60, d.x + cos(d.a) * k, d.y + sin(d.a) * k, 60) === 1) k += 10; BEFORE.set(d, k < 160 ? Math.max(40, k * 0.5) : 100); } return BEFORE.get(d); };
  function doorway(x, y, z, heading) {
    let most = 0; for (const r of geo.world.rooms || []) for (const d of r.doors) { const dx = x - d.x, dy = y - d.y; if (!d.open || z > r.floor + 92 || z < r.floor - 40 || Math.abs(dx) > 170 || Math.abs(dy) > 170) continue; const out = dx * cos(d.a) + dy * sin(d.a), side = Math.abs(dy * cos(d.a) - dx * sin(d.a)); const through = geo.room(x, y, z + 5, WALL) ? 1 : smooth(0.35, 0.75, Math.abs(cos(heading - d.a))); most = Math.max(most, (1 - smooth(20, out > 0 ? reachOf(d) : 100, Math.abs(out))) * (1 - smooth(d.w / 2, d.w / 2 + 45, side)) * through); }
    return most;
  }
  /* Does the way from his head back to where the camera would hang go into a house? */
  const behind = (x, y, z, yaw, pitch, far, also) => { for (let d = 4; d <= far + 10; d += 6) { const u = x - cos(yaw) * cos(pitch) * d, v = y - sin(yaw) * cos(pitch) * d, h = z + sin(pitch) * d; if (geo.room(u, v, h, WALL + 6) || (also && solid(u, v, h, 7))) return true; } return false; };

  /* The least turn from the way he faces that leaves the camera out of the house behind him and the picture open: no wall across one side of it. */
  function openWay(x, y, z, yaw, pitch, h, far) {
    let best = 0, most = -1e9;
    for (let k = -33; k <= 33; k++) {
      const o = k * 0.05, q = yaw + o; if (behind(x, y, z + h, q, pitch, 105, true)) continue;
      const ex = x - cos(q) * cos(pitch) * far, ey = y - sin(q) * cos(pitch) * far, open = [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((side) => geo.ray(ex, ey, z + h, ex + cos(q + side) * 700, ey + sin(q + side) * 700, z + 60)); // across the whole width of the picture
      const see = (300 * open.reduce((a, b) => a + b, 0)) / open.length + 500 * Math.min(...open) - abs(o) * 90;
      if (see > most) { most = see; best = o; }
    }
    return best;
  }

  /* Is he in one of the places where two can hide? */
  const corner = (me) => (geo.world.hides || []).some((h) => h.two && Math.hypot(h.x - me.x, h.y - me.y) < 70 && Math.abs(me.z - geo.world.ground(h.x, h.y)) < 40);

  /* Does somebody at q (r wide, tall high) stand between the eye and whoever you are, so that he covers him in the picture? Well inside the round that between() in gfx.js melts away. more: a little wider. */
  WW.covers = (eye, me, q, r, tall, more) => {
    const ax = me.x - eye[0], ay = me.y - eye[2], az = me.z + 34 - eye[1], D = Math.hypot(ax, ay, az), bx = q.x - eye[0], by = q.y - eye[2]; if (D < 30 || bx * bx + by * by > (D + r) * (D + r)) return false;
    const flat = Math.hypot(ax, ay) || 1, u = (bx * ax + by * ay) / flat, side = Math.max(0, abs(bx * ay - by * ax) / flat - r), near = u - r; if (near > flat - 20 || u + r < 0) return false; // beside or beyond him, or behind the camera
    const k = clamp(u / flat, 0, 1), h = eye[1] + az * k, over = Math.max(0, h - q.z - tall, q.z - h), t = Math.max(k * D, 1); return Math.hypot(side, over) / t < 0.09 + (more || 0); // half the wolf is as wide as that
  };
  const MOST = 0.68, SOFT = 0.2; // how much of him goes at most, and how long that takes, s

  WW.makeCamera = function () {
    const K = C.camera, c = { yaw: 0, foe: null, over1: 1, pitch: K.pitch, dist: K.man, room: K.man, h: K.manHeight, fov: K.fov, x: 0, y: 0, z: 0, quiet: 9, over: 0, rise: 0, back: 0, lift: 0, shake: 0, eye: [0, 0, 0], at: [0, 0, 0], ready: false, near: 0, inn: 0, door: 0, side: 0, swing: 0, aim: 0, held: null, under: 0, nook: 0, to: null };
    /* Mouse, finger or arrow keys, in radians. */
    c.look = (dx, dy) => { if (!dx && !dy) return; c.to = null; c.yaw = wrap(c.yaw + dx); c.pitch = clamp(c.pitch + dy, -K.up, 0.95); c.quiet = 0; };
    c.snap = (s) => { c.yaw = s.player.heading; c.pitch = K.pitch; c.ready = false; c.quiet = 9; };
    /* It comes round behind him by itself, this once: nobody was there to lock on to. */
    c.turn = (yaw) => { c.to = yaw; };
    c.kick = (v) => { c.shake = Math.max(c.shake, v); };
    /* World direction for keys pressed: ahead is where the camera points, also when it has gone round him in the street. */
    c.steer = (side, ahead) => { const q = c.foe !== null ? c.foe /* locked on: ahead is toward him, aside is round him */ : c.yaw + c.swing * (1 - Math.max(c.inn, c.nook)), a = cos(q), b = sin(q), x = a * ahead - b * side, y = b * ahead + a * side, m = Math.hypot(x, y); return m > 1 ? [x / m, y / m] : [x, y]; };

    /* How much of o, who is drawn at q, is thinned out in this picture: 0, or on the way to MOST and back while he stands before whoever you are. The dead cover nobody. */
    const thins = new Map(); c.thin = (o, q, me, dt) => { const was = thins.get(o.id) || 0, on = o.hp > 0 && WW.covers(c.eye, me, q, o.r || 13, o.tall || 78, was ? 0.04 : 0); if (!on && !was) return 0; const k = clamp(was + (on ? dt : -dt) / SOFT, 0, 1); if (k) thins.set(o.id, k); else thins.delete(o.id); return MOST * k; };
    c.update = function (s, me, dt, follow) {
      const p = s.player, w = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, e = (r) => 1 - exp(-r * dt), room = geo.room(me.x, me.y, me.z + 5, WALL), gate = doorway(me.x, me.y, me.z, p.heading), speed = Math.hypot(p.vx, p.vy), wall = p.state === 'climb' || p.state === 'hang' || p.state === 'pull' || !!(p.leap && p.leap.n), sprint = WW.still ? 0 : p.sprint || 0; // whoever wants it still gets no pulling back and widening on the run
      const wantH = lerp(K.manHeight, K.wolfHeight * lerp(1, 0.8, p.low), w) + K.peek * lerp(0.6, 1, w) * clamp(p.charge * 3, 0, 1) /* while he gathers it rises a little: over his back you see where he will land. Not for a tap */ - (p.eat ? 9 : 0) /* at a meal it comes down behind his back */, wantD = lerp(K.man, lerp(K.wolf, K.run, sprint), w) * (p.eat ? 0.66 : 1) * (1 - 0.12 * p.charge);
      // In a house it comes closer and lower and a little to one side, and near a door it lines up with the doorway and stays under the board over it
      const inn = room ? 1 : gate, first = !c.ready; c.inn += (inn - c.inn) * (first ? 1 : e(4)); c.door += (gate - c.door) * (first ? 1 : e(6)); if (c.inn < 1e-3) c.inn = 0;
      const lowH = lerp(60, lerp(66, 58, p.low), w), inD = lerp(120, lerp(135, 160, sprint), w), sub = p.sub ? 1 : 0, tight = sub && [0, 45, 90, 135].some((d) => solid(me.x - cos(c.yaw) * d, me.y - sin(c.yaw) * d, me.z + 68, 8)), H0 = sub ? (tight ? 34 : 62) : lerp(wantH, Math.min(wantH, lowH), c.inn), D0 = sub ? 165 : lerp(wantD, Math.min(wantD, inD), c.inn); // under water it is close behind him
      if (first) {
        c.x = me.x; c.y = me.y; c.z = me.z; c.h = H0; c.dist = c.room = D0; c.side = c.swing = 0; c.held = null; c.ready = true;
        // the first picture: he stands outside a house with his back to it. It does not look out of the dark inside, it goes round to the side, the way with more to see
        if (!room && behind(me.x, me.y, me.z + H0, c.yaw, c.pitch, D0)) c.yaw = wrap(c.yaw + openWay(me.x, me.y, me.z, c.yaw, c.pitch, H0, D0));
      }
      // Sideways it keeps up; upward it is a little late, so that a jump reads as a jump
      c.x += (me.x - c.x) * e(26); c.y += (me.y - c.y) * e(26); const top = p.state === 'pull' && p.grab ? Math.max(me.z, p.grab.z) : me.z; c.z += (top - c.z) * e(p.ground || wall ? 9 : 6.5); // while he pulls himself up it is over the edge before he is
      c.h += (H0 - c.h) * e(3 + 4 * c.inn); c.dist += (D0 - c.dist) * e(2.2 + 4 * c.inn);
      c.quiet += dt; const goal = p.lock && w > 0.5 ? s.guards.find((o) => o.id === p.lock) || s.bosses.find((o) => o.id === p.lock) : null;
      if (goal) { const dx = goal.x - me.x, dy = goal.y - me.y, d = Math.hypot(dx, dy), t = Math.atan2(dy, dx); c.to = null; c.quiet = 0; const off = wrap(c.yaw - t), by = 0.34 * smooth(460, 110, d); if (Math.abs(off) > 0.06) c.over1 = off < 0 ? -1 : 1; c.foe = t; if (d > 26) c.yaw = wrap(c.yaw + clamp(wrap(t + c.over1 * by - c.yaw) * e(7), -5 * dt, 5 * dt)); /* past his shoulder, on the side where it already is: straight behind him he would cover whom he looks at */ c.pitch += (clamp(K.pitch + 0.10 * smooth(300, 60, d) - Math.atan2((goal.z || 0) - me.z, Math.max(d, 60)) * 0.6, -0.3, 0.7) - c.pitch) * e(2.4); } // the enemy stands beyond him
      else c.foe = null; if (!goal && c.to !== null) { const d = wrap(c.to - c.yaw); c.yaw = wrap(c.yaw + d * e(9)); if (Math.abs(d) < 0.02) c.to = null; c.quiet = 0; }
      if (follow && c.quiet > 0.9 && speed > 40 && !wall) { // swings in behind, unless you are coming toward it
        const d = wrap((p.glide ? Math.atan2(p.vy, p.vx) : p.heading) - c.yaw); if (Math.abs(d) < 2.2) c.yaw = wrap(c.yaw + d * e(K.follow * clamp(speed / 160, 0.3, 1.3) * (p.glide ? 0.5 : 1))); /* sliding round a corner he is seen a little from the side: it goes the way he goes, not the way he looks */
        if (c.quiet > 1.6) c.pitch += (K.pitch - c.pitch) * e(0.8); // and it levels out again
      }
      const rush = w * sprint; c.fov += (K.fov + K.runFov * rush - c.fov) * e(5);
      // The point over his head that it looks from is never inside a wall or a roof: it goes the shortest way out, back, up or (with a wall behind him) forward, and returns softly
      const out = (k, n) => !solid(c.x - cos(c.yaw) * k, c.y - sin(c.yaw) * k, c.z + c.h + n, 7); let [back, rise] = [c.back * exp(-5 * dt), c.rise * exp(-5 * dt)]; if (Math.abs(back) < 0.5) back = 0; if (Math.abs(rise) < 0.5) rise = 0;
      if (!out(back, rise) && out(c.back, c.rise)) { back = c.back; rise = c.rise; } /* where it was is still good: it does not creep into the wall and jump out again */ if (!out(back, rise)) for (let d = 0; d <= 120; d += 6) { const way = [[back + d, rise], [back, rise + d], [back - d, rise], [back, rise - d] /* under a long upper floor there is only down */].find(([k, n]) => Math.abs(k) <= 120 && Math.abs(n) <= 120 && out(k, n)); if (way) { [back, rise] = way; break; } } c.back = back; c.rise = rise;
      let px = c.x - cos(c.yaw) * c.back, py = c.y - sin(c.yaw) * c.back; const pz = c.z + c.h + c.rise, tip = Math.min(c.pitch, lerp(c.pitch, 0.08, c.door));
      // Looking up it sinks no lower than just over the ground he stands on. From there it slides in close behind him and only the point it looks at goes on rising
      // With his back to a wall indoors it goes round him, the least turn that gives room; so it does in the street in the middle of a fight, when a wall or a carriage stands right behind him. Away from doors it looks past one shoulder
      const fight = !!p.foe && w > 0.5 && !wall, nook = !fight && !wall && c.inn <= 0.5 && corner(me); /* a corner of an alley is as tight as a room, and he hides there with somebody: he has to be seen */ let turn = 0; if (c.inn > 0.5 || fight || nook) { const need = Math.min(c.dist, c.inn > 0.5 ? 100 : 150), clear = (o) => { const q = c.yaw + o, x = -cos(q) * cos(tip), y = -sin(q) * cos(tip), z = sin(tip); let d = 6; while (d <= need && !solid(px + x * d, py + y * d, pz + z * d, 7)) d += 6; d = Math.min(d - 6, need); return nook && geo.ray(px + x * d, py + y * d, pz + z * d, me.x, me.y, me.z + 30) < 1 ? d - 90 /* the palings he hides behind: rather from his own side of them */ : d; }; let best = -1e9; for (const o of c.inn > 0.5 ? TURNS : nook && speed < 30 ? ABOUT /* all the way only while he keeps still there */ : ROUND) { const q = clear(o) - Math.abs(o) * 22 + (Math.abs(o - c.aim) < 0.01 ? 8 : 0); if (q > best) { best = q; turn = o; } } }
      c.aim = turn; c.swing += clamp((turn - c.swing) * e(6), -3 * dt, 3 * dt); const yaw = c.yaw + c.swing;
      let lean = 24 * c.inn * (1 - c.door); for (const k of [1, 0.6, 0.3, 0]) if (k === 0 || !solid(px - sin(yaw) * lean * k, py + cos(yaw) * lean * k, pz, 9)) { lean *= k; break; }
      c.side += (lean - c.side) * e(lean < c.side ? 14 : 4); px -= sin(yaw) * c.side; py += cos(yaw) * c.side;
      const far = lerp(c.dist, Math.min(c.dist, K.close), smooth(0.1, K.up, -c.pitch)), sink = (pitch) => Math.max(pitch, -asin(clamp((c.h - 12) / far, 0, 1)));
      const way = (pitch) => [-cos(yaw) * cos(pitch), sin(pitch), -sin(yaw) * cos(pitch)], bad = (q, d, x, y) => solid(px + x + q[0] * d, py + y + q[2] * d, pz + q[1] * d, 7);
      const reach = (pitch, x = 0, y = 0) => { const q = way(pitch); for (let d = 2; d <= far; d += 5) if (bad(q, d, x, y)) { let a = d - 5, b = d; for (let i = 0; i < 3; i++) { const m = (a + b) / 2; if (bad(q, m, x, y)) b = m; else a = m; } return Math.max(1, a); } return far; }; // with a wall right behind his head it stays at his head, where he is faded out anyway, and not in the wall
      // The same, but no further than he can be seen from: both his sides, with no corner of a roof in front of him
      const side = (q, d, k) => geo.ray(px + q[0] * d, py + q[2] * d, pz + q[1] * d, me.x - sin(c.yaw) * k, me.y + cos(c.yaw) * k, me.z + 14) === 1 || (geo.met && (geo.met.thin || geo.met.kind === 'tree')), wide = p.r + 24 /* the eaves stick out */, sight = (pitch) => { const q = way(pitch); let d = reach(pitch); while (d > 90 && !(side(q, d, wide) && side(q, d, -wide))) d -= 8; return d; };
      // With its back to a wall it goes up a little and looks over your shoulder, never straight down
      let up = 0; const base = sink(tip), now = reach(base); if (now < far * 0.62 && c.pitch > -0.3) { let best = now; for (let k = 0.12; base + k < 0.72; k += 0.12) { const r2 = sight(base + k); if (r2 > best + 12) { best = r2; up = k; } if (best > far * 0.7) break; } up *= smooth(-0.3, 0.2, c.pitch); } // the less, the further up he looks
      c.over += (up - c.over) * e(up > c.over ? 7 : 2.2);
      const high = Math.min(0.95, base + c.over), eye = way(high), [dx, dy, dz] = way(Math.min(0.95, tip + c.over)), free = reach(high); let good = c.over > 0.03 ? Math.min(free, sight(high)) : free; // where the eye goes from his head, and which way it looks
      for (const t of [0.1, 0.2, 0.3]) { const x = p.vx * t, y = p.vy * t; if (speed < 60 || solid(px + x, py + y, pz, 7)) break; good = Math.min(good, reach(high, x, y)); } // a corner he is about to pass: it starts to come in before it has to
      c.room = free < c.room ? free : c.room + Math.max((good - c.room) * e(good < c.room ? 9 : 3.2), -800 * dt);
      const D = c.room, X = px + eye[0] * D, Y = py + eye[2] * D, H = pz + eye[1] * D, L = D + 60, most = 30 * clamp(1 - D / (far * 0.7), 0, 1) * (1 - smooth(0.1, 0.6, c.door)) /* it goes in under the lintel, not down at it */; c.near = Math.min(clamp((lerp(58, 44, c.inn) - D) / 40, 0, 1), fight ? 0.4 : 1); /* in a fight he is never lost from sight */
      let lift = 0; while (lift < most && !solid(X, Y, H + lift + 5, 4)) lift += 3; c.lift = lift = Math.min(lift, most, c.lift + 120 * dt); // near him it looks down on him a little, unless there are eaves above
      // About a house it does not leap: what is left of the way to its place it takes over a few pictures, as long as nothing is in between
      // His own turn of the mouse is not held back: what is remembered turns with it
      let ex = X, ey = Y, eh = H + lift; const was = c.held;
      if (was) { const q = wrap(c.yaw - was.yaw), u = was.x - was.mx, v = was.y - was.my; was.x = was.mx + u * cos(q) - v * sin(q); was.y = was.my + u * sin(q) + v * cos(q); }
      c.nook = Math.max(nook ? 1 : 0, c.nook - dt * 2); if (was && (c.inn > 0.01 || c.nook > 0)) { const gx = ex - was.x - (me.x - was.mx), gy = ey - was.y - (me.y - was.my), gh = eh - was.h - (me.z - was.mz), gap = Math.hypot(gx, gy, gh), most2 = 420 * dt; if (gap > most2) { const k = most2 / gap, x = ex - gx * (1 - k), y = ey - gy * (1 - k), h = eh - gh * (1 - k); if (!solid(x, y, h, 5) && geo.ray(x, y, h, me.x, me.y, me.z + 30) === 1) { ex = x; ey = y; eh = h; } } }
      c.held = { yaw: c.yaw, x: ex, y: ey, h: eh, mx: me.x, my: me.y, mz: me.z };
      c.shake *= exp(-9 * dt); const j = c.shake > 0.05 ? c.shake * 0.35 : 0, r = () => (Math.random() - 0.5) * j;
      c.under += ((p.dive > 0.3 ? 1 : 0) - c.under) * e(9); const wave = geo.world.water(ex, ey); if (wave !== null && wave !== undefined) { if (p.sub && c.under > 0.01) eh = Math.min(eh, lerp(eh, wave - 9, c.under)); else if (eh < wave + 5) eh = wave + 5; } // never half in and half out
      c.eye = [ex + r(), Math.max(geo.world.ground(ex, ey) + 5, eh + r()), ey + r()]; c.at = [ex - dx * L, eh - lift * 0.6 - dy * L, ey - dz * L];
      return c;
    };
    return c;
  };
})(window);
