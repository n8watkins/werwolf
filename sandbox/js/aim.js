/* Where a leap comes down: a ring lying on the ground or the roof, a paw hooked over an edge he will catch, claw marks where he will hang on a wall,
 * and a thin line of the way there. body.js works it out (p.arc while he gathers, p.leap in the air). Here it is only drawn, and kept calm. */
(function (root) {
  const WW = root.WW, geo = WW.geo, { clamp, lerp } = WW.m, { cos, sin, hypot, exp, max, min, abs, PI } = Math;
  const INK = [0.98, 0.95, 0.87], GOLD = [1, 0.82, 0.3], DARK = [0.03, 0.03, 0.05], N = 26, FAR = 70; // the parts of a ring, and how far a mark may slide before it is a new one
  let marks = [], of = null, last = null;

  /* One mark follows the leap; one that no longer holds fades where it is while the next comes up, so that nothing jumps about.
   * On the run the way he goes is not lag: a mark on the ground moves along with him and also keeps the pace at which it runs ahead. */
  function follow(s, me, dt, alpha) {
    const p = s.player, a = p.rage ? null : p.arc && p.arc.end ? p.arc : p.leap && p.leap.end && !p.ground ? p.leap : null, t = clamp(dt, 0.002, 0.08); if (of !== s) { of = s; marks = []; last = null; }
    const run = p.arc === a && a && a.kind === 'floor', dx = last ? me.x - last[0] : 0, dy = last ? me.y - last[1] : 0; last = [me.x, me.y]; let now = null;
    if (a) {
      const b = a.from || a.end, k = hypot(a.end[0] - b[0], a.end[1] - b[1]) < FAR ? alpha : 1, x = lerp(b[0], a.end[0], k), y = lerp(b[1], a.end[1], k), z = a.end[2]; for (const m of marks) if (m.kind === a.kind) { if (m.run && run && hypot(dx, dy) < 60) { m.x += dx; m.y += dy; } if (!now && hypot(x - m.x, y - m.y) < FAR && abs(z - m.z) < 40) now = m; }
      if (!now) { now = { kind: a.kind, x, y, z, vx: 0, vy: 0, k: marks.length ? 0.05 : 0.45, n: a.n }; marks.push(now); } const g = exp(-24 * t), rx = x - now.x - now.vx * t, ry = y - now.y - now.vy * t, h = (1 - g) * (1 - g); // catches up without falling behind
      now.x += now.vx * t + rx * (1 - g * g); now.y += now.vy * t + ry * (1 - g * g); now.vx = run ? now.vx + (h * rx) / t : 0; now.vy = run ? now.vy + (h * ry) / t : 0; now.run = run; now.z = z; now.r = p.r; now.tall = p.tall; now.n = a.n; now.pts = a.pts; now.from = p.arc === a; now.dx = me.x - p.x; now.dy = me.y - p.y;
    }
    for (const m of marks) m.k = m === now ? min(1, m.k + t * 9) : m.k - t * 9; marks = marks.filter((m) => m.k > 0); if (marks.length > 4) marks.splice(0, marks.length - 4);
  }

  // ---- Drawing --------------------------------------------------------------------
  /* Toward the eye by a hair: it covers the same spot in the picture and never sinks into the ground. */
  const over = (e, x, h, y) => { const dx = e[0] - x, dy = e[1] - h, dz = e[2] - y, d = hypot(dx, dy, dz) || 1, k = min(0.5, (3 + d * 0.008) / d); return [x + dx * k, h + dy * k, y + dz * k]; };
  const four = (G, a, b, c, d, ca, cb) => { G.tri(a, b, c, ca, cb, ca); G.tri(c, b, d, ca, cb, cb); }; // a and c have the first colour, b and d the second
  const ink = (c, k) => [c[0], c[1], c[2], k];
  /* A ring: a dark one that fades to both sides, so that it reads on bright stone, a light one on it and a little shade inside. put(u, v) lays the flat
   * sign on whatever it is on. wide(u, v) makes it thicker where it is seen from low down, or the far side and the near side of it would be hairlines. */
  function ring(G, put, R, w0, c, k, wide) {
    const A = [], B = [], D = [], E = []; for (let i = 0; i <= N; i++) { const u = cos((i / N) * 2 * PI), v = sin((i / N) * 2 * PI), w = w0 * (wide ? wide(u, v) : 1), at = (r) => put(u * r, v * r); A.push(at(max(0, R - w * 3.6))); B.push(at(max(0, R - w))); D.push(at(R + w)); E.push(at(R + w * 4)); }
    const mid = put(0, 0), in0 = ink(DARK, 0.05 * k), in1 = ink(DARK, 0.18 * k), dark = ink(DARK, 0.85 * k), out = ink(DARK, 0), light = ink(c, k); for (let i = 0; i < N; i++) { const j = i + 1; G.tri(mid, A[i], A[j], in0, in1, in1); four(G, A[i], B[i], A[j], B[j], in1, dark); four(G, B[i], D[i], B[j], D[j], light, light); four(G, D[i], E[i], D[j], E[j], dark, out); }
  }
  /* A stroke from a to b on the flat sign, thick at the start and thin at the end. */
  function stroke(G, put, a, b, wa, wb, q0, q1) { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; four(G, put(a[0] - nx * wa, a[1] - ny * wa), put(b[0] - nx * wb, b[1] - ny * wb), put(a[0] + nx * wa, a[1] + ny * wa), put(b[0] + nx * wb, b[1] + ny * wb), q0, q1); }

  function sign(G, m) {
    const e = G.eye, d = hypot(e[0] - m.x, e[1] - m.z, e[2] - m.y), R = max(m.r * 1.15, d * (m.kind === 'floor' ? 0.05 : 0.036)), w = max(1.3, d * 0.0034), k = m.k; // far off it is bigger, or nobody would see it
    if (m.kind === 'floor') { // lies on what is there; past the end of a roof it goes on level with it
      const f = (x, y) => geo.floorAt(x, y, m.z + 12), c = f(m.x, m.y), z = abs(c - m.z) < 40 ? c : m.z, slope = (x, y) => { if (m.level) return 0; const a = f(m.x + x, m.y + y) - z, b = z - f(m.x - x, m.y - y), A = abs(a) < 12, B = abs(b) < 12; return (A && B ? (a + b) / 2 : A ? a : B ? b : 0) / 9; }, gx = slope(9, 0), gy = slope(0, 9);
      const ex = (e[0] - m.x) / d, ey = (e[2] - m.y) / d, face = max(0.16, abs((e[1] - z) / d - ex * gx - ey * gy) / hypot(1, gx, gy)), long = min(1, hypot(ex, ey)), wide = (u, v) => 1 + (min(3.2, 1 / face) - 1) * 0.7 * abs(u * ex + v * ey) * long; // how squarely he looks at the ground there
      ring(G, (u, v) => { const x = m.x + u, y = m.y + v, plane = z + u * gx + v * gy, h = f(x, y); return over(e, x, (!m.level && abs(h - plane) < 9 ? h : plane) + 1, y); }, R, w, INK, k, wide); return;
    }
    const [nx, ny] = m.n;
    if (m.kind === 'edge') { // u along the edge, v down the front of it, above 0 on the top
      const back = geo.floorAt(m.x - nx * 10, m.y - ny * 10, m.z + 14), up = abs(back - m.z) < 14 ? (back - m.z) / 10 : 0, put = (u, v) => (v > 0 ? over(e, m.x - ny * u + nx * 1.5, m.z - v, m.y + nx * u + ny * 1.5) : over(e, m.x - ny * u + nx * v, m.z + 1 - v * up, m.y + nx * u + ny * v)), claws = [-0.62, 0, 0.62].map((q) => [[q * R, 0], [q * R * 1.08, R * 0.95]]);
      for (const [c, a, g] of [[DARK, 0.6, 1.9], [GOLD, 1, 1]]) { const q = ink(c, a * k), o = ink(c, a * k * (c === DARK ? 0 : 0.85)); stroke(G, put, [-R * 1.15 * g ** 0.15, w * 1.2 * g], [R * 1.15 * g ** 0.15, w * 1.2 * g], w * 1.2 * g, w * 1.2 * g, q, q); stroke(G, put, [-R * 1.15 * g ** 0.15, -w * 1.4 * g], [R * 1.15 * g ** 0.15, -w * 1.4 * g], w * 1.4 * g, w * 1.4 * g, q, q); for (const l of claws) stroke(G, put, l[0], [l[1][0], l[1][1] * g ** 0.2], w * 1.8 * g, w * 0.5 * g, q, o); } return;
    }
    const x = m.x - nx * (m.r - 1.5), y = m.y - ny * (m.r - 1.5), z = m.z + m.tall * 0.6, put = (u, v) => over(e, x - ny * u, z - v, y + nx * u); ring(G, put, R, w, INK, k, null); // on the wall, upright, with the marks of three claws in it
    for (const [c, a, g] of [[DARK, 0.55, 1.9], [INK, 1, 1]]) for (const q of [-0.36, 0, 0.36]) stroke(G, put, [(q + 0.08) * R, -R * 0.5], [(q - 0.1) * R, R * 0.55], w * 0.95 * g, w * 0.4 * g, ink(c, a * k), ink(c, a * k * 0.7));
  }
  /* The way there, a thin line that starts clear of his body and gets clearer toward the end. In the air only what is left of it. */
  function line(G, m, me) {
    const l = m.pts, n = l.length - 1, e = G.eye, c = m.kind === 'edge' ? GOLD : INK, step = n > 22 ? 2 : 1, Q = [], S = []; if (n < 1) return; const end = m.kind === 'wall' ? [m.x - m.n[0] * m.r * 0.7, m.y - m.n[1] * m.r * 0.7, m.z + m.tall * 0.6] : [m.x, m.y, m.z + 1], ox = end[0] - l[n][0], oy = end[1] - l[n][1], oz = end[2] - l[n][2];
    for (let i = 0; i <= n; i += step) { if (i + step > n) i = n; const k = i / n, lift = m.tall * 0.42 * (1 - k); Q.push([l[i][0] + m.dx * (1 - k) * (m.from ? 1 : 0) + ox * k, l[i][2] + lift + oz * k, l[i][1] + m.dy * (1 - k) * (m.from ? 1 : 0) + oy * k]); const ahead = hypot(Q[Q.length - 1][0] - me.x, Q[Q.length - 1][1] - me.z - m.tall * 0.4, Q[Q.length - 1][2] - me.y); S.push(clamp((ahead - 34) / 70, 0, 1) * (0.35 + 0.5 * k) * m.k); }
    let from = 0; if (!m.from) { let best = 1e9; Q.forEach((q, i) => { const d = hypot(q[0] - me.x, q[2] - me.y, (q[1] - me.z - m.tall * 0.4) * 0.5); if (d < best) { best = d; from = i; } }); }
    const side = Q.map((q, i) => { const a = Q[max(0, i - 1)], b = Q[min(Q.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], X = e[0] - q[0], Y = e[1] - q[1], Z = e[2] - q[2], u = y * Z - z * Y, v = z * X - x * Z, w = x * Y - y * X, d = hypot(X, Y, Z), f = d / (hypot(u, v, w) || 1); return [u * f, v * f, w * f]; });
    const at = (i, w) => [Q[i][0] + side[i][0] * w, Q[i][1] + side[i][1] * w, Q[i][2] + side[i][2] * w];
    for (let i = from; i < Q.length - 1; i++) { const a = S[i], b = S[i + 1]; if (a + b <= 0) continue; for (const [w, q, j] of [[0.0042, DARK, 0.5], [0.0015, c, 1]]) { const [p0, p1, r0, r1] = [at(i, -w), at(i + 1, -w), at(i, w), at(i + 1, w)]; four(G, p0, p1, r0, r1, ink(q, a * j), ink(q, b * j)); } }
  }

  /* A ridge or a wall in front of the ring does not take it away: there it shows through, fainter. (The upright signs do not: they would seem to be on that wall.)
   * It is the same ring once more, pulled toward the eye until it is just in front of what hides it: in the picture that is the same place and the same size.
   * It stays beyond him, or it would look like a belt round him. */
  function through(G, m, me, dt) {
    const e = G.eye, x = m.x - e[0], y = m.z + 8 - e[1], z = m.y - e[2], hit = geo.ray(e[0], e[2], e[1], e[0] + x * 0.96, e[2] + z * 0.96, e[1] + y * 0.96); if (hit < 1) m.near = min(hit * 0.9, max(hit * 0.55, (hypot(me.x - e[0], me.z + m.tall / 2 - e[1], me.y - e[2]) + m.tall * 0.6) / (hypot(x, y, z) || 1))); m.hid = clamp((m.hid || 0) + (hit < 1 ? 1 : -1) * dt * 9, 0, 1); if (m.hid <= 0) return;
    const to = (p) => p.map((v, i) => e[i] + (v - e[i]) * m.near), thin = (c) => ink(c, c[3] * m.hid * 0.7); sign({ eye: e, tri: (p, q, r, cp, cq, cr) => G.tri(to(p), to(q), to(r), thin(cp), thin(cq), thin(cr)) }, { ...m, level: true }); // level: on the far slope of a roof it would be seen from the edge, a mere line
  }

  /* Before G.draw, once a picture. me is where he is drawn, alpha how far that is between the last two steps. */
  function draw(G, s, me, dt, alpha) { follow(s, me, dt, alpha === undefined ? 1 : alpha); if (!G.eye) return; for (const m of marks) line(G, m, me); for (const m of marks) { sign(G, m); if (m.kind === 'floor') through(G, m, me, clamp(dt, 0.002, 0.08)); } }
  WW.aim = { draw, get marks() { return marks; } };
})(typeof window === 'undefined' ? globalThis : window);
