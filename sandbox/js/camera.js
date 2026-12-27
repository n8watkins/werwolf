/* The camera sits behind whoever you are. It never goes through a wall: it pulls in at once and eases back out. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, { cos, sin, exp, PI } = Math;

  WW.makeCamera = function () {
    const K = C.camera, c = { yaw: 0, pitch: K.pitch, dist: K.man, room: K.man, h: K.manHeight, fov: K.fov, x: 0, y: 0, z: 0, quiet: 9, over: 0, shake: 0, eye: [0, 0, 0], at: [0, 0, 0], ready: false, near: 0 };
    /* Mouse, finger or arrow keys, in radians. */
    c.look = (dx, dy) => { if (!dx && !dy) return; c.yaw = wrap(c.yaw + dx); c.pitch = clamp(c.pitch + dy, -0.42, 0.95); c.quiet = 0; };
    c.snap = (s) => { c.yaw = s.player.heading; c.pitch = K.pitch; c.ready = false; c.quiet = 9; };
    c.kick = (v) => { c.shake = Math.max(c.shake, v); };
    /* World direction for keys pressed: ahead is where the camera points. */
    c.steer = (side, ahead) => { const a = cos(c.yaw), b = sin(c.yaw), x = a * ahead - b * side, y = b * ahead + a * side, m = Math.hypot(x, y); return m > 1 ? [x / m, y / m] : [x, y]; };

    c.update = function (s, me, dt, follow) {
      const p = s.player, w = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, e = (r) => 1 - exp(-r * dt), sc = C.wolf.scale[p.size], speed = Math.hypot(p.vx, p.vy), wall = p.state === 'climb' || p.state === 'hang' || p.state === 'pull', sprint = p.sprint || 0;
      const wantH = lerp(K.manHeight, K.wolfHeight * sc * lerp(1, 0.8, p.low), w), wantD = lerp(K.man, lerp(K.wolf, K.run, sprint) * sc ** 0.35, w) /* only a little further off, or a grown wolf would look no bigger */ * (p.eat ? 0.75 : 1) * (1 - 0.12 * p.charge);
      if (!c.ready) { c.x = me.x; c.y = me.y; c.z = me.z; c.h = wantH; c.dist = c.room = wantD; c.ready = true; }
      // Sideways it keeps up; upward it is a little late, so that a jump reads as a jump
      c.x += (me.x - c.x) * e(26); c.y += (me.y - c.y) * e(26); c.z += (me.z - c.z) * e(p.ground || wall ? 9 : 6.5);
      c.h += (wantH - c.h) * e(3); c.dist += (wantD - c.dist) * e(2.2);
      c.quiet += dt;
      if (follow && c.quiet > 0.9 && speed > 40 && !wall) { // swings in behind, unless you are coming toward it
        const d = wrap(p.heading - c.yaw); if (Math.abs(d) < 2.2) c.yaw = wrap(c.yaw + d * e(K.follow * clamp(speed / 160, 0.3, 1.3))); if (c.quiet > 1.6) c.pitch += (K.pitch - c.pitch) * e(0.8);
      }
      const rush = w * sprint; c.fov += (K.fov + K.runFov * rush - c.fov) * e(5);
      const px = c.x, pz = c.z + c.h, py = c.y;
      const reach = (pitch) => { const q = cos(pitch), a = -cos(c.yaw) * q, b = sin(pitch), e2 = -sin(c.yaw) * q; for (let d = 12; d <= c.dist; d += 5) if (geo.solid(px + a * d, py + e2 * d, pz + b * d, 7)) return Math.max(16, d - 5); return c.dist; };
      // With its back to a wall it goes up a little and looks over your shoulder, never straight down
      let up = 0; if (reach(c.pitch) < c.dist * 0.62) { let best = reach(c.pitch); for (let k = 0.12; c.pitch + k < 0.72; k += 0.12) { const r2 = reach(c.pitch + k); if (r2 > best + 12) { best = r2; up = k; } if (best > c.dist * 0.7) break; } }
      c.over += (up - c.over) * e(up > c.over ? 7 : 2.2);
      const pitch = Math.min(0.95, c.pitch + c.over), cp = cos(pitch), dx = -cos(c.yaw) * cp, dy = sin(pitch), dz = -sin(c.yaw) * cp, free = reach(pitch);
      c.room = free < c.room ? free : c.room + (free - c.room) * e(3.2);
      const D = c.room, lift = 30 * clamp(1 - D / (c.dist * 0.7), 0, 1); c.near = clamp((58 - D) / 40, 0, 1);
      c.shake *= exp(-9 * dt); const j = c.shake > 0.05 ? c.shake * 0.35 : 0, r = () => (Math.random() - 0.5) * j;
      c.eye = [px + dx * D + r(), Math.max(geo.world.ground(px + dx * D, py + dz * D) + 5, pz + lift + dy * D + r()), py + dz * D + r()]; c.at = [px - dx * 60, pz + lift * 0.4 - dy * 60, py - dz * 60];
      return c;
    };
    return c;
  };
})(window);
