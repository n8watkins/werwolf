/* The camera sits behind whoever you are. It never goes through a wall: it pulls in at once and eases back out. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap, smooth } = WW.m, { cos, sin, asin, exp } = Math;

  WW.makeCamera = function () {
    const K = C.camera, c = { yaw: 0, pitch: K.pitch, dist: K.man, room: K.man, h: K.manHeight, fov: K.fov, x: 0, y: 0, z: 0, quiet: 9, over: 0, rise: 0, back: 0, lift: 0, shake: 0, eye: [0, 0, 0], at: [0, 0, 0], ready: false, near: 0 };
    /* Mouse, finger or arrow keys, in radians. */
    c.look = (dx, dy) => { if (!dx && !dy) return; c.yaw = wrap(c.yaw + dx); c.pitch = clamp(c.pitch + dy, -K.up, 0.95); c.quiet = 0; };
    c.snap = (s) => { c.yaw = s.player.heading; c.pitch = K.pitch; c.ready = false; c.quiet = 9; };
    c.kick = (v) => { c.shake = Math.max(c.shake, v); };
    /* World direction for keys pressed: ahead is where the camera points. */
    c.steer = (side, ahead) => { const a = cos(c.yaw), b = sin(c.yaw), x = a * ahead - b * side, y = b * ahead + a * side, m = Math.hypot(x, y); return m > 1 ? [x / m, y / m] : [x, y]; };

    c.update = function (s, me, dt, follow) {
      const p = s.player, w = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, e = (r) => 1 - exp(-r * dt), speed = Math.hypot(p.vx, p.vy), wall = p.state === 'climb' || p.state === 'hang' || p.state === 'pull' || !!(p.leap && p.leap.n), sprint = WW.still ? 0 : p.sprint || 0; // whoever wants it still gets no pulling back and widening on the run
      const wantH = lerp(K.manHeight, K.wolfHeight * lerp(1, 0.8, p.low), w) + K.peek * lerp(0.6, 1, w) * clamp(p.charge * 3, 0, 1) /* while he gathers it rises a little: over his back you see where he will land. Not for a tap */ - (p.eat ? 9 : 0) /* at a meal it comes down behind his back */, wantD = lerp(K.man, lerp(K.wolf, K.run, sprint), w) * (p.eat ? 0.66 : 1) * (1 - 0.12 * p.charge);
      if (!c.ready) { c.x = me.x; c.y = me.y; c.z = me.z; c.h = wantH; c.dist = c.room = wantD; c.ready = true; }
      // Sideways it keeps up; upward it is a little late, so that a jump reads as a jump
      c.x += (me.x - c.x) * e(26); c.y += (me.y - c.y) * e(26); const top = p.state === 'pull' && p.grab ? Math.max(me.z, p.grab.z) : me.z; c.z += (top - c.z) * e(p.ground || wall ? 9 : 6.5); // while he pulls himself up it is over the edge before he is
      c.h += (wantH - c.h) * e(3); c.dist += (wantD - c.dist) * e(2.2);
      c.quiet += dt;
      if (follow && c.quiet > 0.9 && speed > 40 && !wall) { // swings in behind, unless you are coming toward it
        const d = wrap((p.glide ? Math.atan2(p.vy, p.vx) : p.heading) - c.yaw); if (Math.abs(d) < 2.2) c.yaw = wrap(c.yaw + d * e(K.follow * clamp(speed / 160, 0.3, 1.3) * (p.glide ? 0.5 : 1))); // sliding round a corner he is seen a little from the side: it goes the way he goes, not the way he looks if (c.quiet > 1.6) c.pitch += (K.pitch - c.pitch) * e(0.8);
      }
      const rush = w * sprint; c.fov += (K.fov + K.runFov * rush - c.fov) * e(5);
      // The point over his head that it looks from is never inside a wall or a roof: it goes the shortest way out, back, up or (with a wall behind him) forward, and returns softly
      const out = (k, n) => !geo.solid(c.x - cos(c.yaw) * k, c.y - sin(c.yaw) * k, c.z + c.h + n, 7); let [back, rise] = [c.back * exp(-5 * dt), c.rise * exp(-5 * dt)]; if (Math.abs(back) < 0.5) back = 0; if (rise < 0.5) rise = 0;
      if (!out(back, rise) && out(c.back, c.rise)) { back = c.back; rise = c.rise; } /* where it was is still good: it does not creep into the wall and jump out again */ if (!out(back, rise)) for (let d = 0; d <= 120; d += 6) { const way = [[back + d, rise], [back, rise + d], [back - d, rise]].find(([k, n]) => Math.abs(k) <= 120 && n <= 120 && out(k, n)); if (way) { [back, rise] = way; break; } } c.back = back; c.rise = rise;
      const px = c.x - cos(c.yaw) * c.back, pz = c.z + c.h + c.rise, py = c.y - sin(c.yaw) * c.back;
      // Looking up it sinks no lower than just over the ground he stands on. From there it slides in close behind him and only the point it looks at goes on rising
      const far = lerp(c.dist, Math.min(c.dist, K.close), smooth(0.1, K.up, -c.pitch)), sink = (pitch) => Math.max(pitch, -asin(clamp((c.h - 12) / far, 0, 1)));
      const way = (pitch) => [-cos(c.yaw) * cos(pitch), sin(pitch), -sin(c.yaw) * cos(pitch)], bad = (q, d, x, y) => geo.solid(px + x + q[0] * d, py + y + q[2] * d, pz + q[1] * d, 7);
      const reach = (pitch, x = 0, y = 0) => { const q = way(pitch); for (let d = 2; d <= far; d += 5) if (bad(q, d, x, y)) { let a = d - 5, b = d; for (let i = 0; i < 3; i++) { const m = (a + b) / 2; if (bad(q, m, x, y)) b = m; else a = m; } return Math.max(1, a); } return far; }; // with a wall right behind his head it stays at his head, where he is faded out anyway, and not in the wall
      // The same, but no further than he can be seen from: both his sides, with no corner of a roof in front of him
      const side = (q, d, k) => geo.ray(px + q[0] * d, py + q[2] * d, pz + q[1] * d, me.x - sin(c.yaw) * k, me.y + cos(c.yaw) * k, me.z + 14) === 1 || (geo.met && (geo.met.thin || geo.met.kind === 'tree')), wide = p.r + 24 /* the eaves stick out */, sight = (pitch) => { const q = way(pitch); let d = reach(pitch); while (d > 90 && !(side(q, d, wide) && side(q, d, -wide))) d -= 8; return d; };
      // With its back to a wall it goes up a little and looks over your shoulder, never straight down
      let up = 0; const base = sink(c.pitch), now = reach(base); if (now < far * 0.62 && c.pitch > -0.3) { let best = now; for (let k = 0.12; base + k < 0.72; k += 0.12) { const r2 = sight(base + k); if (r2 > best + 12) { best = r2; up = k; } if (best > far * 0.7) break; } up *= smooth(-0.3, 0.2, c.pitch); } // the less, the further up he looks
      c.over += (up - c.over) * e(up > c.over ? 7 : 2.2);
      const high = Math.min(0.95, base + c.over), eye = way(high), [dx, dy, dz] = way(Math.min(0.95, c.pitch + c.over)), free = reach(high); let good = c.over > 0.03 ? Math.min(free, sight(high)) : free; // where the eye goes from his head, and which way it looks
      for (const t of [0.1, 0.2, 0.3]) { const x = p.vx * t, y = p.vy * t; if (speed < 60 || geo.solid(px + x, py + y, pz, 7)) break; good = Math.min(good, reach(high, x, y)); } // a corner he is about to pass: it starts to come in before it has to
      c.room = free < c.room ? free : c.room + Math.max((good - c.room) * e(good < c.room ? 9 : 3.2), -800 * dt);
      const D = c.room, X = px + eye[0] * D, Y = py + eye[2] * D, H = pz + eye[1] * D, L = D + 60, most = 30 * clamp(1 - D / (far * 0.7), 0, 1); c.near = clamp((58 - D) / 40, 0, 1);
      let lift = 0; while (lift < most && !geo.solid(X, Y, H + lift + 5, 4)) lift += 3; c.lift = lift = Math.min(lift, most, c.lift + 120 * dt); // near him it looks down on him a little, unless there are eaves above
      c.shake *= exp(-9 * dt); const j = c.shake > 0.05 ? c.shake * 0.35 : 0, r = () => (Math.random() - 0.5) * j;
      c.eye = [X + r(), Math.max(geo.world.ground(X, Y) + 5, H + lift + r()), Y + r()]; c.at = [X - dx * L, H + lift * 0.4 - dy * L, Y - dz * L];
      return c;
    };
    return c;
  };
})(window);
