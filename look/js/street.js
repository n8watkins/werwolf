/* The world of the preview: one bend of a narrow lane at night in the rain. See LOOK.md, "The contract".
 * Everything is made here by code: the houses, the things in the street, the baked surface pictures, the windows
 * with a room behind them, the wet cobbles, the rain and the sky. */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const { sub, cross, norm } = LOOK.gl.v;
  const mix = (a, b, t) => a + (b - a) * t;

  // ---- The lane: metres, y up, walking down it is toward -z. One bend to the right. --------------
  const BEND_AT = -14, BEND = 0.012, FACE = 2.85; // FACE: from the middle of the lane to the house fronts
  const center = (z) => (z < BEND_AT ? (z - BEND_AT) * (z - BEND_AT) * BEND : 0);
  const halfWidth = () => 2.55; // beyond it lies the raised walk, where the barrels stand
  const ground = () => 0;
  const FAR_END = -24.4; // he stops short of the carriage's shafts: it closes the lane, and the eye never has to go through it
  function wall_(x, z, r) {
    let zz = Math.min(7.5, Math.max(FAR_END, z));
    const c = center(zz), h = halfWidth(zz) - r;
    let xx = Math.min(c + h, Math.max(c - h, x));
    // round the tavern's bay, and round people
    if (zz > BAY.z0 - r && zz < BAY.z1 + r) xx = Math.min(xx, BAY.x0 + Math.max(0, zz - BAY.z0) - r * 0.8);
    return [xx, zz];
  }
  function collide(x, z, r) {
    let [xx, zz] = wall_(x, z, r);
    for (const [px, pz, size] of folk) {
      const dx = xx - px, dz = zz - pz, d = Math.hypot(dx, dz), min = r + size;
      if (d < min && d > 1e-4) [xx, zz] = wall_(px + (dx / d) * min, pz + (dz / d) * min, r);
    }
    return [xx, zz];
  }

  // ---- Lights and places that move --------------------------------------------------------------
  const lamps = [], drips = [], fumes = [];
  const lamp = (x, y, z, col, strength, radius, flicker, halo) => lamps.push({ x, y, z, r: col[0] * strength, g: col[1] * strength, b: col[2] * strength, radius, flicker, halo });

  // ---- Geometry ---------------------------------------------------------------------------------
  /* material: what the fragment program makes of a surface. */
  const MAT = { plaster: 0, timber: 1, slate: 2, flag: 3, room: 4, stone: 5, glow: 6, iron: 7, stave: 8, cloth: 9, sign: 10, plank: 11, glass: 12, dot: 13, figure: 14, rose: 15 };
  let out = null, seed = 7;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const span = (a, b) => a + (b - a) * rnd();
  const C = {
    plaster: [0.219, 0.190, 0.159], plaster2: [0.154, 0.143, 0.131], timber: [0.024, 0.015, 0.010], plank: [0.050, 0.030, 0.018],
    slate: [0.034, 0.037, 0.047], stone: [0.078, 0.070, 0.066], flag: [0.062, 0.060, 0.064], iron: [0.018, 0.018, 0.021],
    stave: [0.085, 0.048, 0.026], sack: [0.075, 0.055, 0.035], red: [0.040, 0.007, 0.006], coach: [0.020, 0.010, 0.010], figure: [0.016, 0.014, 0.016],
  };
  const X0 = [0, 0, 0, 1];
  /* Whose a vertex is: [x, z, 1] of the person it belongs to, so that all of them can be faded at once. */
  const NOBODY = [0, 0, 0];
  let owner = NOBODY;
  function vert(p, n, col, mat, uv, x) { out.p.push(p[0], p[1], p[2]); out.n.push(n[0], n[1], n[2]); out.c.push(col[0], col[1], col[2], mat); out.u.push(uv[0], uv[1]); out.x.push(x[0], x[1], x[2], x[3]); out.f.push(owner[0], owner[1], owner[2]); }
  function tri(a, b, c, col, mat, ua, ub, uc, x) {
    const n = norm(cross(sub(b, a), sub(c, a)));
    vert(a, n, col, mat, ua, x); vert(b, n, col, mat, ub, x); vert(c, n, col, mat, uc, x);
  }
  /* Counter-clockwise seen from the front. uv in metres. x: one [x, y, z, ao] for all four, or four of them. */
  function quad(a, b, c, d, col, mat, uv, x) {
    const n = norm(cross(sub(c, a), sub(d, b))), q = x || X0, four = Array.isArray(q[0]);
    const w = Math.hypot(...sub(b, a)), h = Math.hypot(...sub(d, a)), t = uv || [[0, 0], [w, 0], [w, h], [0, h]], p = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) vert(p[i], n, col, mat, t[i], four ? q[i] : q);
  }
  /* A box from its middle and three half-axes (any three, right-handed). */
  function obox(m, ax, ay, az, col, mat, x) {
    const p = (i, j, k) => [m[0] + i * ax[0] + j * ay[0] + k * az[0], m[1] + i * ax[1] + j * ay[1] + k * az[1], m[2] + i * ax[2] + j * ay[2] + k * az[2]];
    quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), col, mat, null, x); quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), col, mat, null, x);
    quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), col, mat, null, x); quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), col, mat, null, x);
    quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), col, mat, null, x); quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), col, mat, null, x);
  }
  function box(x, y, z, hx, hy, hz, yaw, col, mat, extra) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    obox([x, y, z], [hx * c, 0, hx * s], [0, hy, 0], [-hz * s, 0, hz * c], col, mat, extra);
  }
  /* A square rod from a to b. */
  function rod(a, b, r, col, mat, x) {
    const d = sub(b, a), len = Math.hypot(d[0], d[1], d[2]) || 1e-3, f = [d[0] / len, d[1] / len, d[2] / len];
    const s = norm(cross(Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], f)), t = cross(f, s);
    obox([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [d[0] / 2, d[1] / 2, d[2] / 2], [s[0] * r, s[1] * r, s[2] * r], [t[0] * r, t[1] * r, t[2] * r], col, mat, x);
  }
  /* A turned shape: profile of [radius, height] from the bottom up, about the upright through m. Smooth all round. */
  function lathe(m, profile, sides, col, mat, x, tilt) {
    const at = (i, k) => {
      const [r, y] = profile[k], a = (i / sides) * Math.PI * 2;
      const p = [m[0] + Math.cos(a) * r, m[1] + y, m[2] + Math.sin(a) * r]; if (tilt) p[0] += tilt * y;
      const lo = profile[Math.max(0, k - 1)], hi = profile[Math.min(profile.length - 1, k + 1)], dr = hi[0] - lo[0], dy = hi[1] - lo[1];
      return { p, n: norm([Math.cos(a) * dy, -dr, Math.sin(a) * dy]), uv: [(i / sides) * Math.PI * 2 * 0.3, y] };
    };
    for (let k = 0; k < profile.length - 1; k++) for (let i = 0; i < sides; i++) {
      const a = at(i, k), b = at(i, k + 1), c = at(i + 1, k + 1), d = at(i + 1, k);
      for (const v of [a, b, c, a, c, d]) vert(v.p, v.n, col, mat, v.uv, x || X0);
    }
  }

  // ---- A house front in its own frame: u along the lane, y up, d out into the lane --------------
  function frame(side, z0, len, face, lean, phase) {
    const W = (u, y, d) => {
      const z = z0 - u, wob = 0.035 * Math.sin(u * 1.7 + phase) + 0.028 * Math.sin(y * 2.1 + u * 0.9 + phase * 3) - 0.01 * Math.sin(u * 4.3 + y * 3.7);
      return [center(z) + side * (face - d + lean * y + wob), y, z];
    };
    const flip = side > 0; // on the right the frame is left-handed
    const q = (a, b, c, d, col, mat, uv, x) => {
      const A = W(...a), B = W(...b), Cc = W(...c), D = W(...d);
      if (!flip) return quad(A, B, Cc, D, col, mat, uv, x);
      const sw = (v) => (v && Array.isArray(v[0]) ? [v[1], v[0], v[3], v[2]] : v);
      return quad(B, A, D, Cc, col, mat, sw(uv), sw(x));
    };
    return { side, z0, len, face, lean, W, q };
  }
  /* A piece of wall between depths d0 and d1, cut along u so that it follows the bend and the crookedness. */
  function slab(H, u0, u1, y0, y1, d0, d1, col, mat, o) {
    o = o || {};
    const n = Math.max(1, Math.ceil((u1 - u0) / 0.8)), ao0 = o.ao0 === undefined ? 1 : o.ao0, ao1 = o.ao1 === undefined ? 1 : o.ao1;
    const lo = [0, 0, 0, ao0], hi = [0, 0, 0, ao1];
    for (let i = 0; i < n; i++) {
      const a = mix(u0, u1, i / n), b = mix(u0, u1, (i + 1) / n);
      H.q([a, y0, d1], [b, y0, d1], [b, y1, d1], [a, y1, d1], col, mat, [[a, y0], [b, y0], [b, y1], [a, y1]], [lo, lo, hi, hi]);
      if (!o.noTop) H.q([a, y1, d1], [b, y1, d1], [b, y1, d0], [a, y1, d0], col, mat, [[a, d1], [b, d1], [b, d0], [a, d0]], hi);
      if (!o.noBottom) H.q([a, y0, d0], [b, y0, d0], [b, y0, d1], [a, y0, d1], col, mat, [[a, d0], [b, d0], [b, d1], [a, d1]], [0, 0, 0, ao0 * 0.55]);
    }
    if (o.ends !== false) {
      H.q([u0, y0, d0], [u0, y0, d1], [u0, y1, d1], [u0, y1, d0], col, mat, [[d0, y0], [d1, y0], [d1, y1], [d0, y1]], [lo, lo, hi, hi]);
      H.q([u1, y0, d1], [u1, y0, d0], [u1, y1, d0], [u1, y1, d1], col, mat, [[d1, y0], [d0, y0], [d0, y1], [d1, y1]], [lo, lo, hi, hi]);
    }
  }
  /* A hand-cut timber from (ua, ya) to (ub, yb), standing d1 - d0 proud of the wall: uneven and a little bent. */
  function beam(H, ua, ya, ub, yb, w, d0, d1, col, mat) {
    const len = Math.hypot(ub - ua, yb - ya) || 1e-3, n = Math.max(2, Math.ceil(len / 0.55));
    const pu = -(yb - ya) / len, py = (ub - ua) / len, bow = span(-0.035, 0.035);
    const at = (i) => { const t = i / n, k = Math.sin(t * Math.PI) * bow + (i > 0 && i < n ? span(-0.008, 0.008) : 0), h = (w / 2) * span(0.86, 1.14); return { u: mix(ua, ub, t) + pu * k, y: mix(ya, yb, t) + py * k, h, t: t * len }; };
    let a = at(0); const tone = span(0.75, 1.25), c = [(col || C.timber)[0] * tone, (col || C.timber)[1] * tone, (col || C.timber)[2] * tone], m = mat === undefined ? MAT.timber : mat;
    for (let i = 1; i <= n; i++) {
      const b = at(i), L0 = [a.u + pu * a.h, a.y + py * a.h], R0 = [a.u - pu * a.h, a.y - py * a.h], L1 = [b.u + pu * b.h, b.y + py * b.h], R1 = [b.u - pu * b.h, b.y - py * b.h];
      const ch = 0.012; // a worn edge
      H.q([R0[0] + pu * ch, R0[1] + py * ch, d1], [R1[0] + pu * ch, R1[1] + py * ch, d1], [L1[0] - pu * ch, L1[1] - py * ch, d1], [L0[0] - pu * ch, L0[1] - py * ch, d1], c, m, [[a.t, 0], [b.t, 0], [b.t, w], [a.t, w]]);
      H.q([L0[0] - pu * ch, L0[1] - py * ch, d1], [L1[0] - pu * ch, L1[1] - py * ch, d1], [L1[0], L1[1], d1 - ch], [L0[0], L0[1], d1 - ch], c, m, [[a.t, 0], [b.t, 0], [b.t, ch], [a.t, ch]]);
      H.q([R0[0], R0[1], d1 - ch], [R1[0], R1[1], d1 - ch], [R1[0] + pu * ch, R1[1] + py * ch, d1], [R0[0] + pu * ch, R0[1] + py * ch, d1], c, m, [[a.t, 0], [b.t, 0], [b.t, ch], [a.t, ch]]);
      H.q([L0[0], L0[1], d1 - ch], [L1[0], L1[1], d1 - ch], [L1[0], L1[1], d0], [L0[0], L0[1], d0], c, m, [[a.t, 0], [b.t, 0], [b.t, d1 - d0], [a.t, d1 - d0]]);
      H.q([R0[0], R0[1], d0], [R1[0], R1[1], d0], [R1[0], R1[1], d1 - ch], [R0[0], R0[1], d1 - ch], c, m, [[a.t, 0], [b.t, 0], [b.t, d1 - d0], [a.t, d1 - d0]], [0, 0, 0, 0.6]);
      if (i === 1) H.q([R0[0], R0[1], d0], [R0[0], R0[1], d1], [L0[0], L0[1], d1], [L0[0], L0[1], d0], c, m);
      if (i === n) H.q([R1[0], R1[1], d1], [R1[0], R1[1], d0], [L1[0], L1[1], d0], [L1[0], L1[1], d1], c, m);
      a = b;
    }
  }
  /* A wall face at depth d with rectangular openings [u0, u1, y0, y1]. */
  function wall(H, u0, u1, y0, y1, d, holes, col, mat, ao0, ao1) {
    const cut = (a, b, extra) => {
      const v = [a, b, ...extra.filter((e) => e > a && e < b)].sort((p, q) => p - q), o = [v[0]];
      for (let i = 1; i < v.length; i++) { const from = o[o.length - 1], n = Math.ceil((v[i] - from) / 0.7); for (let k = 1; k <= n; k++) o.push(from + ((v[i] - from) * k) / n); }
      return o;
    };
    const us = cut(u0, u1, holes.flatMap((h) => [h[0], h[1]])), ys = cut(y0, y1, holes.flatMap((h) => [h[2], h[3]]));
    const ao = (y) => { const t = (y - y0) / (y1 - y0); return [0, 0, 0, mix(ao0, ao1, t * t)]; };
    for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const a = us[i], b = us[i + 1], c = ys[j], e = ys[j + 1], mu = (a + b) / 2, my = (c + e) / 2;
      if (holes.some((h) => mu > h[0] && mu < h[1] && my > h[2] && my < h[3])) continue;
      H.q([a, c, d], [b, c, d], [b, e, d], [a, e, d], col, mat, [[a, c], [b, c], [b, e], [a, e]], [ao(c), ao(c), ao(e), ao(e)]);
    }
  }
  /* A window in the wall at depth d: the recess, glass with a room behind it (or dark), frame, mullions and sill.
   * kind: 0 small square panes, 1 diamond panes. */
  function window_(H, uc, yc, hw, hh, d, o) {
    const g = d - 0.13, u0 = uc - hw, u1 = uc + hw, y0 = yc - hh, y1 = yc + hh, lit = o.lit, kind = o.kind || 0, s = span(0, 100);
    const col = lit ? [1, 1, 1] : [0.012, 0.016, 0.026];
    // the glass: uv is metres from the middle, along the direction the viewer's right hand points from outside
    const flip = H.side > 0 ? -1 : 1, x = [hw, hh, s, kind + (o.people === false ? 10 : 0)];
    H.q([u0, y0, g], [u1, y0, g], [u1, y1, g], [u0, y1, g], col, lit ? MAT.room : MAT.glass, [[-hw * flip, -hh], [hw * flip, -hh], [hw * flip, hh], [-hw * flip, hh]], x);
    const rc = C.timber, ao = [0, 0, 0, 0.7];
    H.q([u0, y0, g], [u0, y0, d], [u0, y1, d], [u0, y1, g], rc, MAT.timber, null, ao);
    H.q([u1, y0, d], [u1, y0, g], [u1, y1, g], [u1, y1, d], rc, MAT.timber, null, ao);
    H.q([u0, y0, d], [u0, y0, g], [u1, y0, g], [u1, y0, d], rc, MAT.timber, null, ao);
    H.q([u0, y1, g], [u0, y1, d], [u1, y1, d], [u1, y1, g], rc, MAT.timber, null, ao);
    beam(H, u0 - 0.09, y1 + 0.05, u1 + 0.09, y1 + 0.05, 0.11, d - 0.02, d + 0.07);
    beam(H, u0 - 0.11, y0 - 0.05, u1 + 0.11, y0 - 0.05, 0.10, d - 0.02, d + 0.13);
    beam(H, u0 - 0.04, y0, u0 - 0.04, y1, 0.09, d - 0.02, d + 0.05);
    beam(H, u1 + 0.04, y0, u1 + 0.04, y1, 0.09, d - 0.02, d + 0.05);
    const cols = Math.max(2, Math.round((hw * 2) / 0.46));
    for (let i = 1; i < cols; i++) { const uu = mix(u0, u1, i / cols); beam(H, uu, y0, uu, y1, 0.055, g, g + 0.07); }
    if (hh > 0.4) beam(H, u0, y0 + hh * 1.35, u1, y0 + hh * 1.35, 0.05, g, g + 0.06);
    if (o.light) { const p = H.W(uc, yc, d + 0.55); lamp(p[0], p[1], p[2], L.PAL.window, o.light * 0.65, 4.5, 0.07, 0.22); }
  }

  // ---- Slates ------------------------------------------------------------------------------------
  /* f(a, t) -> world point on the roof, a along the eave 0..1, t up the slope 0..1. Every slate is its own piece,
   * its lower edge standing up off the one under it. */
  function slates(f, lenA, lenT, o) {
    o = o || {};
    const rows = Math.max(3, Math.round(lenT / 0.17)), per = Math.max(3, Math.round(lenA / 0.23));
    for (let r = 0; r < rows; r++) {
      let a = r % 2 ? -0.5 / per : 0;
      while (a < 1) {
        const w = span(0.75, 1.3) / per, a0 = Math.max(0, a + 0.004 / lenA), a1 = Math.min(1, a + w - 0.008 / lenA); a += w;
        if (a1 - a0 < 0.3 / per) continue;
        const t0 = Math.max(-0.02, (r + span(-0.12, 0.08)) / rows), t1 = Math.min(1, (r + 1.5) / rows);
        let p = [f(a0, t0), f(a1, t0 + span(-0.008, 0.008)), f(a1, t1), f(a0, t1)];
        let n = norm(cross(sub(p[2], p[0]), sub(p[3], p[1]))), swap = false;
        if (n[1] < 0) { n = [-n[0], -n[1], -n[2]]; swap = true; }
        const lift = [span(0.024, 0.042), 0.004];
        const up = (q, k) => [q[0] + n[0] * k, q[1] + n[1] * k, q[2] + n[2] * k];
        const low0 = p[0], low1 = p[1];
        p = [up(p[0], lift[0]), up(p[1], lift[0] * span(0.7, 1.3)), up(p[2], lift[1]), up(p[3], lift[1])];
        const tone = span(0.55, 1.45), moss = rnd() < 0.09 ? 1.5 : 1, col = [C.slate[0] * tone, C.slate[1] * tone * moss, C.slate[2] * tone];
        const uv = [[a0 * lenA, t0 * lenT], [a1 * lenA, t0 * lenT], [a1 * lenA, t1 * lenT], [a0 * lenA, t1 * lenT]];
        if (swap) { quad(p[1], p[0], p[3], p[2], col, MAT.slate, uv); quad(low1, low0, p[0], p[1], col, MAT.slate); }
        else { quad(p[0], p[1], p[2], p[3], col, MAT.slate, uv); quad(low0, low1, p[1], p[0], col, MAT.slate); }
      }
    }
    if (o.drips) for (let i = 0; i < lenA * 6; i++) { const q = f(rnd(), 0); drips.push(q[0], q[1] - 0.04, q[2], rnd()); }
  }
  /* A roof with its eave along the lane and its ridge behind, sagging in the middle. */
  function roofAlong(H, u0, u1, eave, rise, over, depth) {
    const sag = span(0.08, 0.22), drop = span(-0.08, 0.08);
    const pt = (u, t) => {
      const a = (u - u0) / (u1 - u0), s = Math.sin(Math.PI * Math.min(1, Math.max(0, a)));
      return H.W(u, eave + t * rise - sag * s * (0.35 + 0.65 * t) + drop * (a - 0.5), mix(over, -depth, t));
    };
    const slope = Math.hypot(rise, over + depth), a0 = u0 - 0.16, a1 = u1 + 0.16;
    slates((a, t) => pt(mix(a0, a1, a), t), a1 - a0, slope, { drips: true });
    const n = Math.ceil((u1 - u0) / 0.6);
    for (let i = 0; i < n; i++) { // the boards under the slates, seen from the street
      const a = mix(u0, u1, i / n), b = mix(u0, u1, (i + 1) / n), dn = (u, t) => { const p = pt(u, t); p[1] -= 0.05; return p; };
      const p = [dn(a, 0), dn(b, 0), dn(b, 0.5), dn(a, 0.5)];
      if (H.side > 0) quad(p[0], p[1], p[2], p[3], C.timber, MAT.plank, null, [0, 0, 0, 0.5]); else quad(p[1], p[0], p[3], p[2], C.timber, MAT.plank, null, [0, 0, 0, 0.5]);
      const r0 = pt(a, 1), r1 = pt(b, 1); rod(r0, r1, 0.06, C.iron, MAT.slate);
    }
    for (let u = u0 + 0.2; u < u1; u += span(0.45, 0.6)) rod(H.W(u, eave - 0.1, 0.05), H.W(u, eave - 0.1 - 0.02, over - 0.04), 0.035, C.timber, MAT.timber);
    for (const u of [u0, u1]) { // the gable walls
      const a = H.W(u, eave, 0), b = H.W(u, eave, -depth), m = pt(u, 1), cc = [C.plaster2[0] * 0.8, C.plaster2[1] * 0.8, C.plaster2[2] * 0.8];
      tri(a, b, m, cc, MAT.plaster, [0, 0], [depth, 0], [depth / 2, rise], X0);
      beam(H, u, eave, u, eave + rise * 0.3, 0.1, -0.02, 0.05);
      rod(pt(u + (u === u0 ? -0.12 : 0.12), 0), pt(u + (u === u0 ? -0.12 : 0.12), 1), 0.045, C.timber, MAT.timber);
    }
  }
  /* A gable turned to the lane: timbered triangle, ridge running back from the street. */
  function roofGable(H, u0, u1, eave, rise, d, o) {
    const um = (u0 + u1) / 2 + span(-0.25, 0.25), over = 0.34, back = 3.2, hw = (u1 - u0) / 2;
    const apex = eave + rise;
    for (const [ua, ub] of [[u0 - 0.24, um], [u1 + 0.24, um]]) {
      const k = 0.24 / hw, ye = eave - rise * k * 0.85;
      const f = (a, t) => H.W(mix(ua, ub, t), mix(ye, apex, t) - 0.10 * Math.sin(Math.PI * t) - 0.05 * Math.sin(Math.PI * a) + 0.05, mix(d + over, -back, a));
      slates(f, d + over + back, Math.hypot(ub - ua, apex - ye), {});
      for (let i = 0; i < 4; i++) { const t0 = i / 4, t1 = (i + 1) / 4; rod(f(0, t0), f(0, t1), 0.055, C.timber, MAT.timber); }
      for (let i = 0; i < 10; i++) { const q = f(rnd() * 0.3, 0); drips.push(q[0], q[1] - 0.05, q[2], rnd()); }
    }
    const tri3 = (a, b, c, col) => { const A = H.W(...a), B = H.W(...b), Cc = H.W(...c); if (H.side > 0) tri(B, A, Cc, col, MAT.plaster, [b[0], b[1]], [a[0], a[1]], [c[0], c[1]], [0, 0, 0, 0.85]); else tri(A, B, Cc, col, MAT.plaster, [a[0], a[1]], [b[0], b[1]], [c[0], c[1]], [0, 0, 0, 0.85]); };
    tri3([u0, eave, d], [um, eave, d], [um, apex, d], o.col); tri3([um, eave, d], [u1, eave, d], [um, apex, d], o.col);
    beam(H, u0, eave, um, apex - 0.08, 0.13, d - 0.02, d + 0.07); beam(H, u1, eave, um, apex - 0.08, 0.13, d - 0.02, d + 0.07);
    beam(H, um, eave, um, apex - 0.15, 0.12, d - 0.02, d + 0.055);
    beam(H, mix(u0, um, 0.5), eave + rise * 0.5, mix(u1, um, 0.5), eave + rise * 0.5, 0.11, d - 0.02, d + 0.05);
    beam(H, mix(u0, um, 0.15), eave, um, eave + rise * 0.48, 0.09, d - 0.02, d + 0.042); beam(H, mix(u1, um, 0.15), eave, um, eave + rise * 0.48, 0.09, d - 0.02, d + 0.042);
    if (o.lit !== undefined && rise > 1.5) window_(H, um + 0.02, eave + 0.55, 0.3, 0.32, d + 0.06, { lit: o.lit, kind: 1, people: false });
  }
  function chimney(H, u, y, d, h) {
    const p = H.W(u, y + h / 2, d);
    box(p[0], p[1], p[2], 0.26, h / 2, 0.34, 0.03, [C.stone[0] * 0.8, C.stone[1] * 0.6, C.stone[2] * 0.55], MAT.stone);
    box(p[0], y + h + 0.06, p[2], 0.32, 0.07, 0.40, 0.03, C.stone, MAT.stone);
    for (const k of [-0.14, 0.14]) lathe([p[0], y + h + 0.1, p[2] + k], [[0.1, 0], [0.07, 0.32], [0.09, 0.34]], 8, [0.07, 0.025, 0.015], MAT.stone);
    if (rnd() < 0.6) fumes.push(p[0], y + h + 0.5, p[2], 1.0);
  }

  // ---- A whole house -----------------------------------------------------------------------------
  /* o: z0 (near end), len, side, and whatever is to differ from chance. */
  function house(o) {
    const side = o.side, len = o.len, face = FACE + (o.set === undefined ? span(0, 0.18) : o.set);
    const H = frame(side, o.z0, len, face, o.lean === undefined ? span(-0.028, 0.018) : o.lean, span(0, 6));
    const g = o.g || span(2.35, 2.7), floors = o.floors || (rnd() < 0.45 ? 2 : 1), jet = o.jet === undefined ? span(0.24, 0.42) : o.jet;
    const stoneFoot = o.stone === undefined ? rnd() < 0.4 : o.stone;
    const tone = span(0.75, 1.2), pc = (rnd() < 0.5 ? C.plaster : C.plaster2).map((v) => v * tone);
    // ground floor: openings first, then the wall round them
    const holes = [], wins = o.windows || [];
    if (!o.windows) {
      if (rnd() < 0.85) wins.push({ u: len * span(0.55, 0.72), y: span(1.3, 1.5), hw: span(0.4, 0.75), hh: span(0.34, 0.48), lit: rnd() < 0.55, kind: rnd() < 0.5 ? 1 : 0 });
    }
    for (const w of wins) holes.push([w.u - w.hw, w.u + w.hw, w.y - w.hh, w.y + w.hh]);
    const door = o.door === undefined ? { u: len * span(0.14, 0.3), w: 0.5, h: span(1.9, 2.1) } : o.door;
    if (door) holes.push([door.u - door.w, door.u + door.w, 0, door.h]);
    const foot = stoneFoot ? 1.0 : 0.32;
    wall(H, 0, len, 0, foot, 0.06, holes, C.stone, MAT.stone, 0.55, 0.9);
    wall(H, 0, len, foot, g, 0, holes, stoneFoot ? pc : [pc[0] * 0.8, pc[1] * 0.75, pc[2] * 0.7], MAT.plaster, 0.95, 0.42);
    slab(H, 0, len, foot - 0.06, foot, 0, 0.09, C.stone, MAT.stone, { noBottom: true });
    for (const u of [0, len]) { H.q([u, 0, u ? 0 : -3], [u, 0, u ? -3 : 0], [u, g, u ? -3 : 0], [u, g, u ? 0 : -3], C.stone, MAT.stone, [[0, 0], [3, 0], [3, g], [0, g]]); }
    for (const w of wins) window_(H, w.u, w.y, w.hw, w.hh, 0.02, w);
    if (door) doorway(H, door);
    // ground floor timbers
    beam(H, 0.08, 0, 0.08 + span(-0.04, 0.04), g, 0.19, -0.02, 0.1); beam(H, len - 0.08, 0, len - 0.08 + span(-0.04, 0.04), g, 0.19, -0.02, 0.1);
    for (let u = 0.9; u < len - 0.5; u += span(0.75, 1.15)) {
      if (holes.some((h) => u > h[0] - 0.16 && u < h[1] + 0.16)) continue;
      beam(H, u, foot, u + span(-0.06, 0.06), g - 0.05, span(0.10, 0.15), -0.02, 0.045);
    }
    if (!stoneFoot) beam(H, 0, foot + 0.02, len, foot + 0.02, 0.13, -0.02, 0.085);
    // the upper floors, each hanging further out over the lane
    let y = g, d = 0;
    for (let f = 0; f < floors; f++) {
      const h = f === 0 ? o.h1 || span(2.0, 2.5) : span(1.7, 2.2), dn = d + (f === 0 ? jet : jet * 0.6);
      for (let u = 0.12; u < len; u += span(0.42, 0.55)) beam(H, u, y - 0.02, u, y - 0.02 + 0.001, 0.13, d - 0.05, dn + 0.05); // joist ends
      for (const u of [0.1, len - 0.1, len * 0.5]) rod(H.W(u, y - 0.55, d + 0.05), H.W(u, y - 0.04, dn), 0.055, C.timber, MAT.timber); // braces
      const n = o.upper && f === 0 ? o.upper : len > 3.8 && rnd() < 0.6 ? 2 : 1, up = [], uh = [];
      for (let i = 0; i < n; i++) {
        const hw = span(0.3, 0.5), hh = span(0.32, 0.46), u = (len * (i + 0.5)) / n + span(-0.25, 0.25), yy = y + h * 0.52 + span(-0.05, 0.12);
        up.push({ u, y: yy, hw, hh, lit: rnd() < (f === 0 ? 0.34 : 0.2) + (H.z0 < -9 ? 0.34 : 0), kind: rnd() < 0.6 ? 1 : 0 });
        uh.push([u - hw, u + hw, yy - hh, yy + hh]);
      }
      wall(H, 0, len, y, y + h, dn, uh, pc, MAT.plaster, 0.95, f === floors - 1 ? 0.6 : 0.5);
      // the underside of the jetty, cut as the walls are so that it meets their crooked tops
      for (let i = 0, n = Math.ceil(len / 0.7); i < n; i++) { const a = (len * i) / n, b = (len * (i + 1)) / n; H.q([a, y, d - 0.12], [b, y, d - 0.12], [b, y, dn + 0.02], [a, y, dn + 0.02], C.timber, MAT.plank, [[a, 0], [b, 0], [b, dn - d], [a, dn - d]], [0, 0, 0, 0.45]); }
      for (const u of [0, len]) H.q([u, y, u ? dn : -3], [u, y, u ? -3 : dn], [u, y + h, u ? -3 : dn], [u, y + h, u ? dn : -3], pc, MAT.plaster, [[0, y], [3, y], [3, y + h], [0, y + h]], [0, 0, 0, 0.7]);
      for (const w of up) window_(H, w.u, w.y, w.hw, w.hh, dn, w);
      beam(H, -0.03, y + 0.09, len + 0.03, y + 0.09, 0.2, dn - 0.03, dn + 0.09);
      beam(H, -0.03, y + h - 0.07, len + 0.03, y + h - 0.07, 0.15, dn - 0.03, dn + 0.07);
      const posts = [0.08, len - 0.08];
      for (let u = span(0.6, 0.9); u < len - 0.45; u += span(0.6, 0.95)) if (!uh.some((q) => u > q[0] - 0.14 && u < q[1] + 0.14)) posts.push(u);
      for (const w of uh) posts.push(w[0] - 0.14, w[1] + 0.14);
      posts.sort((a, b) => a - b);
      for (const u of posts) beam(H, u, y + 0.1, u + span(-0.05, 0.05), y + h - 0.1, span(0.09, 0.14), dn - 0.02, dn + 0.042);
      for (let i = 0; i < posts.length - 1; i++) { // braces and rails between the posts
        const a = posts[i], b = posts[i + 1]; if (b - a < 0.35 || uh.some((q) => a < q[1] && b > q[0])) continue;
        const r = rnd();
        if (r < 0.4) beam(H, a, y + 0.14, b, y + h - 0.14, 0.09, dn - 0.02, dn + 0.03);
        else if (r < 0.75) beam(H, a, y + h - 0.14, b, y + 0.14, 0.09, dn - 0.02, dn + 0.03);
        else beam(H, a, y + h * 0.5, b, y + h * 0.5 + span(-0.06, 0.06), 0.09, dn - 0.02, dn + 0.033);
      }
      y += h; d = dn;
    }
    // the roof
    const rise = o.rise || span(1.6, 2.5);
    if (o.gable !== undefined ? o.gable : rnd() < 0.42) roofGable(H, 0, len, y, Math.min(rise + 0.4, len * 0.62), d, { col: pc, lit: rnd() < 0.3 });
    else roofAlong(H, 0, len, y, rise, d + 0.42, 2.4);
    if (rnd() < 0.55) chimney(H, len * span(0.2, 0.8), y + 0.5, -1.4, span(1.6, 2.4));
    return H;
  }
  /* A plank door in a timber frame, with a stone step. */
  function doorway(H, o) {
    const u0 = o.u - o.w, u1 = o.u + o.w, h = o.h, back = -0.12;
    // dark boards behind, cut in height as the wall is, so that no crooked edge shows the sky through
    for (let y = 0; y < h + 0.22; y += 0.3) slab(H, u0 - 0.2, u1 + 0.2, y, Math.min(h + 0.22, y + 0.3), -0.34, -0.2, C.plank.map((v) => v * 0.3), MAT.plank, { noBottom: true });
    for (let u = u0; u < u1 - 0.01; u += (o.w * 2) / 5) slab(H, u + 0.006, u + (o.w * 2) / 5 - 0.006, 0, h, back - 0.05, back + span(-0.008, 0.008), C.plank.map((v) => v * span(0.7, 1.2)), MAT.plank, { ends: true, noBottom: true, ao0: 0.8, ao1: 0.6 });
    for (const y of [0.34, h - 0.4]) { slab(H, u0 + 0.02, u1 - 0.18, y, y + 0.055, back, back + 0.022, C.iron, MAT.iron); for (let u = u0 + 0.1; u < u1 - 0.2; u += 0.17) slab(H, u, u + 0.03, y + 0.012, y + 0.043, back, back + 0.04, C.iron, MAT.iron); }
    const r = H.W(u1 - 0.14, h * 0.5, back + 0.05); lathe(r, [[0.0, -0.045], [0.035, -0.02], [0.035, 0.02], [0.0, 0.045]], 8, C.iron, MAT.iron);
    beam(H, u0 - 0.07, 0, u0 - 0.07, h + 0.04, 0.15, -0.14, 0.09); beam(H, u1 + 0.07, 0, u1 + 0.07, h + 0.04, 0.15, -0.14, 0.09);
    beam(H, u0 - 0.2, h + 0.1, u1 + 0.2, h + 0.1, 0.19, -0.14, 0.11);
    slab(H, u0 - 0.16, u1 + 0.16, 0, 0.11, -0.12, 0.3, C.flag, MAT.flag, { ao0: 0.7, ao1: 1 });
  }

  // ---- Things in the street ----------------------------------------------------------------------
  function barrel(x, z, k, y) {
    const s = k || 1, r = 0.27 * s, h = 0.82 * s, y0 = y || 0, prof = [], col = C.stave.map((v) => v * span(0.7, 1.2));
    for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push([r * (1 + 0.2 * Math.sin(Math.PI * t)), t * h]); }
    lathe([x, y0, z], prof, 18, col, MAT.stave);
    lathe([x, y0 + h - 0.035, z], [[r * 0.97, 0], [0.001, 0.0]], 18, col.map((v) => v * 0.6), MAT.stave);
    for (const t of [0.07, 0.25, 0.75, 0.93]) { const rr = r * (1 + 0.2 * Math.sin(Math.PI * t)) + 0.008; lathe([x, y0 + t * h - 0.022, z], [[rr - 0.006, 0], [rr, 0.006], [rr, 0.038], [rr - 0.006, 0.044]], 18, C.iron, MAT.iron); }
  }
  /* A spoked wheel about axis n, standing at m. */
  function wheel(m, n, R, col) {
    const a = norm(cross(n, [0, 1, 0])), b = norm(cross(a, n)), at = (t, r) => [m[0] + (a[0] * Math.cos(t) + b[0] * Math.sin(t)) * r, m[1] + (a[1] * Math.cos(t) + b[1] * Math.sin(t)) * r, m[2] + (a[2] * Math.cos(t) + b[2] * Math.sin(t)) * r];
    const seg = 22;
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1.04) / seg) * Math.PI * 2;
      rod(at(t0, R), at(t1, R), R * 0.085, col || C.stave.map((v) => v * 0.55), MAT.plank);
      rod(at(t0, R * 1.09), at(t1, R * 1.09), R * 0.028, C.iron, MAT.iron);
    }
    for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2 + 0.2; rod(at(t, R * 0.12), at(t, R * 0.95), R * 0.042, col || C.stave.map((v) => v * 0.5), MAT.plank); }
    for (const k of [-1, 1]) rod(m, [m[0] + n[0] * 0.09 * k, m[1] + n[1] * 0.09 * k, m[2] + n[2] * 0.09 * k], R * 0.16, C.stave.map((v) => v * 0.4), MAT.plank);
    rod([m[0] - n[0] * 0.13, m[1] - n[1] * 0.13, m[2] - n[2] * 0.13], [m[0] + n[0] * 0.13, m[1] + n[1] * 0.13, m[2] + n[2] * 0.13], R * 0.07, C.iron, MAT.iron);
  }
  function crate(x, y, z, s, yaw) {
    const col = C.plank.map((v) => v * span(0.8, 1.3));
    box(x, y + s / 2, z, s / 2 - 0.015, s / 2 - 0.015, s / 2 - 0.015, yaw, col.map((v) => v * 0.6), MAT.plank);
    const c = Math.cos(yaw), sn = Math.sin(yaw), p = (i, j, k) => [x + (i * c - k * sn) * s / 2, y + s / 2 + j * s / 2, z + (i * sn + k * c) * s / 2];
    for (const i of [-1, 1]) for (const k of [-1, 1]) rod(p(i, -1, k), p(i, 1, k), 0.022, col, MAT.plank);
    for (const j of [-1, 1]) for (const i of [-1, 1]) { rod(p(i, j, -1), p(i, j, 1), 0.022, col, MAT.plank); rod(p(-1, j, i), p(1, j, i), 0.022, col, MAT.plank); }
    for (const i of [-1, 1]) { rod(p(i, -1, -1), p(i, 1, 1), 0.016, col, MAT.plank); rod(p(-1, -1, i), p(1, 1, i), 0.016, col, MAT.plank); }
  }
  /* A full sack: slumped to one side, creased, its neck tied off and flopped over. */
  function sack(x, y, z, s) {
    const col = C.sack.map((v) => v * span(0.6, 0.95)), sides = 18, f1 = span(0, 6), f2 = span(0, 6), lx = span(-0.09, 0.09), lz = span(-0.09, 0.09);
    const prof = [[0.01, 0], [0.20, 0.008], [0.235, 0.07], [0.215, 0.16], [0.185, 0.25], [0.175, 0.33], [0.13, 0.41], [0.055, 0.45], [0.05, 0.47], [0.095, 0.52], [0.06, 0.545], [0.001, 0.52]];
    const at = (i, k) => {
      const a = (i / sides) * 6.2832, [r, h] = prof[k], mid = Math.sin(Math.PI * Math.min(1, h / 0.47));
      const crease = 1 + 0.17 * Math.sin(a * 3 + f1 + h * 9) * mid + 0.10 * Math.sin(a * 7 + f2 - h * 17) + (k > 8 ? 0.35 * Math.sin(a * 4 + f1) : 0);
      const slump = h / 0.5, droop = k > 7 ? (h - 0.45) * 1.6 : 0;
      return [x + (Math.cos(a) * r * crease + lx * slump * slump + droop * Math.sign(lx)) * s, y + Math.max(0, h + 0.022 * Math.sin(a * 2 + f2) * mid - droop * 0.5) * s, z + (Math.sin(a) * r * crease * 0.85 + lz * slump * slump) * s];
    };
    // soft cloth: each point's normal from its neighbours, so that no face shows
    const smooth = (i, k) => {
      const n = norm(cross(sub(at(i, Math.min(prof.length - 1, k + 1)), at(i, Math.max(0, k - 1))), sub(at(i + 1, k), at(i - 1, k))));
      return { p: at(i, k), n, uv: [i * 0.07, prof[k][1] * s] };
    };
    for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < sides; i++) {
      const a = smooth(i, k), b = smooth(i, k + 1), c = smooth(i + 1, k + 1), d = smooth(i + 1, k);
      for (const v of [a, b, c, a, c, d]) vert(v.p, v.n, col, MAT.cloth, v.uv, X0);
    }
  }
  /* An iron lantern hung from a bracket on the wall. dir: +1 the wall is at +x of the lantern. */
  function lantern(x, y, z, dir, reach, strength) {
    const h = 0.16, w = 0.105, wallX = x + dir * reach, I = C.iron, glow = [L.PAL.lamp[0] * 6.5, L.PAL.lamp[1] * 6.5, L.PAL.lamp[2] * 6.5];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod([x + a * w * 0.75, y - h, z + b * w * 0.75], [x + a * w, y + h, z + b * w], 0.011, I, MAT.iron);
    for (const [yy, ww] of [[y - h, w * 0.75], [y + h, w]]) for (const a of [-1, 1]) { rod([x - ww, yy, z + a * ww], [x + ww, yy, z + a * ww], 0.014, I, MAT.iron); rod([x + a * ww, yy, z - ww], [x + a * ww, yy, z + ww], 0.014, I, MAT.iron); }
    lathe([x, y + h, z], [[w * 1.6, 0], [w * 0.9, 0.07], [w * 0.3, 0.1], [w * 0.34, 0.14], [0.001, 0.17]], 4, I, MAT.iron);
    lathe([x, y - h, z], [[0.001, -0.09], [0.028, -0.05], [w * 0.8, 0]], 4, I, MAT.iron);
    lathe([x, y - h * 0.7, z], [[0.001, 0], [0.035, 0.04], [0.04, 0.1], [0.018, 0.17], [0.001, 0.21]], 8, glow, MAT.glow);
    rod([x, y - h, z], [x, y - h * 0.7, z], 0.016, [0.3, 0.2, 0.1], MAT.plaster);
    // the horn panes: thin glowing sides seen as a soft wash behind the flame
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
      const lo = (q) => [x + q[0] * w * 0.72, y - h * 0.96, z + q[1] * w * 0.72], hi = (q) => [x + q[0] * w * 0.97, y + h * 0.96, z + q[1] * w * 0.97];
      quad(lo(a), lo(b), hi(b), hi(a), [L.PAL.lamp[0] * 1.5, L.PAL.lamp[1] * 1.5, L.PAL.lamp[2] * 1.5], MAT.glow);
    }
    rod([x, y + h + 0.17, z], [x, y + 0.45, z], 0.008, I, MAT.iron);
    rod([x - dir * 0.05, y + 0.45, z], [wallX, y + 0.45, z], 0.022, I, MAT.iron);
    rod([x + dir * reach * 0.35, y + 0.45, z], [wallX, y + 0.12, z], 0.014, I, MAT.iron);
    for (let i = 0; i < 9; i++) { const t0 = (i / 9) * 4.6, t1 = ((i + 1) / 9) * 4.6, r = (t) => 0.1 * (1 - t / 7), p = (t) => [x + dir * reach * 0.62 - dir * Math.sin(t) * r(t), y + 0.34 + Math.cos(t) * r(t), z]; rod(p(t0), p(t1), 0.01, I, MAT.iron); }
    lamp(x, y - 0.02, z, L.PAL.lamp, strength || 4.6, 9, 0.11, 1.0);
  }
  /* A painted board on an iron arm, swaying a little. */
  function hangingSign(x, y, z, dir, reach) {
    const wallX = x + dir * reach, I = C.iron, top = y + 0.44;
    rod([x - dir * 0.42, top + 0.12, z], [wallX, top + 0.12, z], 0.03, I, MAT.iron);
    rod([x + dir * 0.1, top + 0.12, z], [wallX, top - 0.42, z], 0.018, I, MAT.iron);
    lathe([x - dir * 0.45, top + 0.09, z], [[0.001, 0], [0.045, 0.03], [0.001, 0.07]], 8, I, MAT.iron);
    const sway = [top + 0.1, 0.07, 1.3, 1];
    for (const k of [-0.24, 0.24]) rod([x + k, top + 0.1, z], [x + k, y + 0.3, z], 0.008, I, MAT.iron, sway);
    const w = 0.34, pts = [[-w, 0.3], [-w, -0.18], [0, -0.40], [w, -0.18], [w, 0.3]];
    for (const s of [-1, 1]) {
      const P = pts.map(([a, b]) => [x + a, y + b, z + s * 0.03]), col = [0.11, 0.055, 0.018];
      for (let i = 1; i < 4; i++) { const a = P[0], b = P[i], c = P[i + 1], uv = (p) => [p[0] - x, p[1] - y]; if (s > 0) tri(a, b, c, col, MAT.sign, uv(a), uv(b), uv(c), sway); else tri(a, c, b, col, MAT.sign, uv(a), uv(c), uv(b), sway); }
    }
    for (let i = 0; i < 5; i++) { const a = pts[i], b = pts[(i + 1) % 5]; rod([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], 0.034, C.timber, MAT.timber, sway); }
  }
  /* An old banner hanging from a rod, moving in the wind: faded in streaks, holed, its foot in tatters. */
  function banner(x, y, z, col) {
    const n = 12, m = 16, w = 0.34, h = 1.55, sway = [y, 0.05, 2.7, 1];
    rod([x - 0.45, y + 0.02, z], [x + 0.45, y + 0.02, z], 0.022, C.timber, MAT.timber);
    const end = Array.from({ length: n }, (_, i) => span(0.66, 1.0) - (i % 3 === 1 ? span(0.05, 0.2) : 0)); // how far each strip still reaches
    const at = (i, t) => [x - w + (2 * w * i) / n + 0.012 * Math.sin(t * 17 + i), y - t * h, z + Math.sin(i * 0.95) * 0.055 * (0.3 + t)];
    for (let i = 0; i < n; i++) {
      const streak = span(0.55, 1.25);
      for (let j = 0; j < m; j++) {
        const t0 = j / m; if (t0 >= end[i]) break;
        if (j > 6 && rnd() < 0.035) continue; // moth and weather
        const t1 = Math.min(end[i], (j + 1) / m), thin = t1 === end[i] ? 0.42 : 0, cc = col.map((v) => v * streak * (0.94 + 0.12 * rnd()) * (1 - 0.35 * t0));
        const a = at(i, t1), b = at(i + 1, t1), c = at(i + 1, t0), d = at(i, t0);
        a[0] += thin * (2 * w) / n; b[0] -= thin * (2 * w) / n;
        quad(a, b, c, d, cc, MAT.cloth, null, sway);
      }
      if (rnd() < 0.6) { const p = at(i + 0.5, end[i]); rod(p, [p[0] + span(-0.02, 0.02), p[1] - span(0.06, 0.18), p[2]], 0.003, col, MAT.cloth, sway); } // a loose thread
    }
  }
  /* People are made as the wolf's body is (tools/wolf_bake.js): a distance field of cloth and limbs, turned into
   * triangles by surface nets. Four kinds, made once when the page starts; every person is one of them, moved and
   * turned. Figure space: x right, y up, z forward. Parts: 0 cloak, 1 boot, 2 hand, 3 the dark inside the hood. */
  const smin = (a, b, k) => { const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * 0.25; };
  /* a round cone from a (radius ra) to b (radius rb); sz below 1 flattens it front to back */
  const cone = (p, a, ra, b, rb, sz) => {
    const k = sz || 1, px = p[0] - a[0], py = p[1] - a[1], pz = (p[2] - a[2]) / k, dx = b[0] - a[0], dy = b[1] - a[1], dz = (b[2] - a[2]) / k;
    const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
    return (Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t)) * Math.min(1, k);
  };
  const oval = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
  /* o: stoop (how far head and shoulders hang forward), step, hem height, flare of the skirt, what is carried */
  const KINDS = [
    { stoop: 0.07, step: 0.04, hem: 0.15, flare: 0.33, seed: 1 },
    { stoop: 0.11, step: 0.16, hem: 0.29, flare: 0.31, seed: 2 },
    { stoop: 0.19, step: 0.08, hem: 0.18, flare: 0.36, seed: 3, staff: true },
    { stoop: 0.16, step: 0.12, hem: 0.23, flare: 0.33, seed: 4, bundle: true },
  ];
  function parts(o) {
    const t = o.stoop, head = [0, 1.585 - t * 0.45, 0.04 + t * 1.15], chest = [0, 1.31 - t * 0.12, t * 0.45];
    const open = [head[0], head[1] - 0.04, head[2] + 0.135];
    const boots = (p) => {
      let d = 9;
      for (const k of [-1, 1]) {
        const f = k * o.step, ankle = [k * 0.115, 0.085, f];
        d = Math.min(d, cone(p, [k * 0.095, 0.62, f * 0.45], 0.082, [k * 0.115, 0.30, f * 0.8], 0.068), cone(p, [k * 0.115, 0.30, f * 0.8], 0.072, ankle, 0.05), cone(p, [k * 0.115, 0.058, f - 0.03], 0.064, [k * 0.14, 0.032, f + 0.17], 0.034));
      }
      return Math.max(d, -p[1]); // flat soles
    };
    const hands = (p) => Math.min(oval(p, [-0.265, 0.80 - t * 0.2, 0.11 + t * 0.4], [0.034, 0.058, 0.04]), oval(p, [0.265, o.staff ? 0.98 : 0.80 - t * 0.2, o.staff ? 0.33 : 0.11 + t * 0.4], [0.034, 0.058, 0.04]));
    const cloth = (p) => {
      const ang = Math.atan2(p[0], p[2] - t * 0.2), low = Math.min(1, Math.max(0, (1.15 - p[1]) / 0.8));
      // the skirt, in deep folds that open toward the hem
      let d = cone(p, [0, 1.05, t * 0.22], 0.195, [0, o.hem - 0.14, t * 0.06], o.flare, 0.72);
      d -= low * (0.030 * Math.sin(ang * 7 + o.seed * 2.1) + 0.014 * Math.sin(ang * 13 + p[1] * 3 + o.seed));
      d = smin(d, cone(p, [0, 1.0, t * 0.24], 0.165, chest, 0.19, 0.72), 0.08);
      d = smin(d, oval(p, [0, chest[1] + 0.085, chest[2] - 0.015], [0.265, 0.115, 0.165]), 0.08); // shoulders
      d = smin(d, oval(p, [0, chest[1] + 0.09, chest[2] - 0.085], [0.17, 0.17, 0.125]), 0.07);    // the bowed back
      for (const k of [-1, 1]) { // arms in wide sleeves
        const shoulder = [k * 0.215, chest[1] + 0.085, chest[2]], elbow = [k * 0.305, 1.065 - t * 0.15, 0.0 + t * 0.2];
        const staffArm = o.staff && k > 0, wrist = [k * 0.265, staffArm ? 1.0 : 0.87 - t * 0.2, staffArm ? 0.3 : 0.09 + t * 0.4];
        d = smin(d, Math.min(cone(p, shoulder, 0.082, elbow, 0.062), cone(p, elbow, 0.064, wrist, 0.052)), 0.028);
      }
      // the mantle over the shoulders, its lower edge cut in points
      const mantle = Math.max(oval(p, [0, chest[1] + 0.02, chest[2] - 0.02], [0.355, 0.30, 0.235]), chest[1] - 0.17 + 0.085 * Math.abs(Math.sin(ang * 4.5 + o.seed)) + 0.02 * Math.sin(ang * 11) - p[1]);
      d = smin(d, mantle, 0.014);
      d = Math.max(d, o.hem + 0.055 * Math.sin(ang * 5 + o.seed * 3) + 0.04 * Math.abs(Math.sin(ang * 11.5 + o.seed)) - 0.02 - p[1]); // ragged hem
      // the hood: a deep cowl with a peak over the face and a tail that falls behind
      let h = oval(p, head, [0.135, 0.16, 0.165]);
      h = smin(h, cone(p, [head[0], head[1] + 0.07, head[2]], 0.09, [head[0], head[1] + 0.085, head[2] + 0.13], 0.018), 0.05);
      h = smin(h, cone(p, [head[0], head[1] + 0.02, head[2] - 0.06], 0.095, [head[0], head[1] - 0.17, head[2] - 0.22], 0.015), 0.06);
      h = smin(h, cone(p, [head[0], head[1] - 0.06, head[2] - 0.03], 0.11, [0, chest[1] + 0.08, chest[2]], 0.20, 0.8), 0.07);
      d = smin(d, h, 0.035);
      if (o.bundle) d = smin(d, smin(oval(p, [0.05, chest[1] + 0.03, chest[2] - 0.25], [0.19, 0.17, 0.15]), oval(p, [-0.1, chest[1] - 0.1, chest[2] - 0.2], [0.13, 0.13, 0.12]), 0.04), 0.02);
      return Math.max(d, -oval(p, open, [0.084, 0.125, 0.125]));
    };
    const field = (p) => Math.min(cloth(p), boots(p), hands(p));
    const part = (p) => {
      const c = cloth(p), b = boots(p), h = hands(p);
      if (b < c && b < h) return 1;
      if (h < c) return 2;
      return oval(p, open, [0.094, 0.135, 0.135]) < 0.008 && oval(p, head, [0.122, 0.148, 0.150]) < 0.002 ? 3 : 0;
    };
    return { field, part };
  }
  /* Surface nets over the field in a box, with the normal and the shade of each point. */
  function nets({ field, part }) {
    const cell = 0.029, lo = [-0.48, -0.02, -0.50], hi = [0.48, 1.80, 0.60], n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
    const at = (x, y, z) => x + n[0] * (y + n[1] * z), pos = (x, y, z) => [lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell];
    const val = new Float32Array(n[0] * n[1] * n[2]);
    // blocks that the surface is nowhere near are only marked in or out: a fifth of the work
    const B = 4, far = cell * B * 1.1;
    for (let bz = 0; bz < n[2]; bz += B) for (let by = 0; by < n[1]; by += B) for (let bx = 0; bx < n[0]; bx += B) {
      const mid = field(pos(bx + 1.5, by + 1.5, bz + 1.5));
      for (let z = bz; z < Math.min(bz + B, n[2]); z++) for (let y = by; y < Math.min(by + B, n[1]); y++) for (let x = bx; x < Math.min(bx + B, n[0]); x++) val[at(x, y, z)] = Math.abs(mid) > far ? Math.sign(mid) : field(pos(x, y, z));
    }
    const vid = new Int32Array(val.length).fill(-1), P = [], N = [], K = [], AO = [], F = [];
    for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
      const v = []; let inside = 0;
      for (let i = 0; i < 8; i++) { v.push(val[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]); if (v[i] < 0) inside++; }
      if (!inside || inside === 8) continue;
      const sum = [0, 0, 0]; let m = 0;
      for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
        if (i & bit) continue; const j = i | bit; if ((v[i] < 0) === (v[j] < 0)) continue;
        const t = v[i] / (v[i] - v[j]); m++;
        for (let k = 0; k < 3; k++) sum[k] += ((i >> k) & 1) + t * (((j >> k) & 1) - ((i >> k) & 1));
      }
      const p = pos(x + sum[0] / m, y + sum[1] / m, z + sum[2] / m), e = 0.006;
      const nn = norm([0, 1, 2].map((i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return field(a) - field(b); }));
      let open = 0; for (const [d, w] of [[0.03, 0.4], [0.08, 0.35], [0.17, 0.25]]) open += w * Math.min(1, Math.max(0, field([p[0] + nn[0] * d, p[1] + nn[1] * d, p[2] + nn[2] * d]) / d));
      vid[at(x, y, z)] = P.length; P.push(p); N.push(nn); K.push(part(p)); AO.push(0.25 + 0.75 * open);
    }
    const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) for (let a = 0; a < 3; a++) {
      const d = axes[a], v0 = val[at(x, y, z)], v1 = val[at(x + d[0], y + d[1], z + d[2])];
      if ((v0 < 0) === (v1 < 0)) continue;
      const u = axes[(a + 1) % 3], w = axes[(a + 2) % 3];
      const q = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([i, j]) => vid[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)]);
      if (q.some((i) => i < 0)) continue;
      if (v0 >= 0) q.reverse();
      F.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    return { P, N, K, AO, F };
  }
  const folk = []; // where people stand, for whoever walks into them
  /* A walker's own light: a small lantern held low. */
  function held(x, z, side) {
    const hx = x + side * 0.33, hz = z + 0.15; owner = [x, z, 1];
    lathe([hx, 0.56, hz], [[0.001, -0.08], [0.05, -0.05], [0.055, 0.06], [0.001, 0.1]], 6, L.PAL.lamp.map((v) => v * 6), MAT.glow);
    rod([hx, 0.66, hz], [x + side * 0.27, 0.80, hz - 0.02], 0.007, C.iron, MAT.iron); // hung from his hand by its ring
    for (const k of [-1, 1]) rod([hx + k * 0.052, 0.51, hz], [hx + k * 0.062, 0.63, hz], 0.007, C.iron, MAT.iron);
    lathe([hx, 0.62, hz], [[0.075, 0], [0.001, 0.05]], 6, C.iron, MAT.iron);
    lamp(hx + side * 0.05, 0.66, hz + 0.08, L.PAL.lamp, 0.9, 4.0, 0.14, 0.45);
    owner = NOBODY;
  }
  let kinds = null; // made once: a lost context builds the street again, not the people
  const crowd = []; // who stands where, filled by person()
  function figures() {
    kinds = kinds || KINDS.map((o) => nets(parts(o)));
    const p = [], n = [], c = [], u = [], x = [], own = [], idx = [];
    for (const who of crowd) {
      const m = kinds[who.kind], base = p.length / 3, cs = Math.cos(who.turn), sn = Math.sin(who.turn), s = who.s;
      const tone = [null, [0.012, 0.008, 0.006], [0.085, 0.048, 0.030], [0.001, 0.001, 0.001]];
      for (let i = 0; i < m.P.length; i++) {
        const q = m.P[i], nn = m.N[i], col = tone[m.K[i]] || who.col;
        p.push(who.x + (q[0] * cs - q[2] * sn) * s, q[1] * s, who.z + (q[0] * sn + q[2] * cs) * s);
        n.push(nn[0] * cs - nn[2] * sn, nn[1], nn[0] * sn + nn[2] * cs);
        c.push(col[0], col[1], col[2], MAT.figure); u.push(q[0] + q[2], q[1]);
        x.push(who.sway[0], who.sway[1], who.sway[2], m.K[i] === 3 ? 0.05 : m.AO[i]);
        own.push(who.x, who.z, 1);
      }
      for (const i of m.F) idx.push(base + i);
    }
    const f = (a) => new Float32Array(a);
    return G.mesh({ attribs: [{ loc: 0, size: 3, data: f(p) }, { loc: 1, size: 3, data: f(n) }, { loc: 2, size: 4, data: f(c) }, { loc: 3, size: 2, data: f(u) }, { loc: 4, size: 4, data: f(x) }, { loc: 5, size: 3, data: f(own) }], index: new Uint32Array(idx) });
  }
  function person(x, z, s, turn) {
    const dye = [C.figure, [0.030, 0.020, 0.013], [0.022, 0.022, 0.016], [0.028, 0.013, 0.011]][Math.floor(rnd() * 4)];
    const col = dye.map((v) => v * span(0.7, 1.3)), sway = [0, 0.005, span(0, 6), 1];
    const kind = crowd.length % KINDS.length;
    folk.push([x, z, 0.3]); crowd.push({ x, z, s, turn, kind, col, sway });
    const cs = Math.cos(turn), sn = Math.sin(turn), at = (r, y, f) => [x + (r * cs - f * sn) * s, y * s, z + (r * sn + f * cs) * s];
    if (KINDS[kind].staff) { owner = [x, z, 1]; rod(at(0.31, 0.02, 0.44), at(0.262, 1.42, 0.31), 0.019, C.plank, MAT.plank); owner = NOBODY; }
  }
  function carriage(x, z, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, y, b) => [x + a * c - b * s, y, z + a * s + b * c];
    for (const b of [-0.75, 0.2, 1.1]) { const p = at(0, 0, b); folk.push([p[0], p[2], 0.85]); } // solid, like the people
    const slabC = (a, y, b, hx, hy, hz, col, mat) => { const p = at(a, y, b); box(p[0], p[1], p[2], hx, hy, hz, yaw, col, mat); };
    slabC(0, 0.95, 0, 0.66, 0.14, 1.0, C.coach, MAT.plank); slabC(0, 1.55, 0, 0.74, 0.5, 1.12, C.coach, MAT.plank);
    for (let i = 0; i < 10; i++) { // a hooped roof of tarred leather
      const t0 = i / 10, t1 = (i + 1) / 10, p = (t, b) => at(mix(-0.8, 0.8, t), 2.05 + 0.3 * Math.sin(Math.PI * t), b), col = C.coach.map((v) => v * 0.8);
      quad(p(t0, 1.18), p(t1, 1.18), p(t1, -1.18), p(t0, -1.18), col, MAT.cloth);
      for (const b of [-1.18, 1.18]) tri(at(0, 2.05, b), p(t0, b), p(t1, b), col, MAT.cloth, [0, 0], [1, 0], [0, 1], X0);
    }
    for (const a of [-1, 1]) for (const b of [-1.12, -0.38, 0.38, 1.12]) rod(at(a * 0.75, 1.06, b), at(a * 0.75, 2.04, b), 0.035, C.iron, MAT.iron);
    for (const a of [-1, 1]) for (const y of [1.06, 1.45, 2.04]) rod(at(a * 0.75, y, -1.12), at(a * 0.75, y, 1.12), 0.025, C.iron, MAT.iron);
    for (const a of [-1, 1]) slabC(a * 0.752, 1.74, 0, 0.012, 0.24, 0.3, [0.05, 0.006, 0.005], MAT.cloth); // drawn curtains
    for (const b of [-1, 1]) slabC(0, 1.74, b * 1.125, 0.3, 0.24, 0.012, [0.05, 0.006, 0.005], MAT.cloth);
    slabC(0, 1.45, 1.35, 0.55, 0.07, 0.22, C.coach, MAT.plank); // the driver's seat, empty
    for (const a of [-1, 1]) { wheel(at(a * 0.86, 0.62, -0.85), [c, 0, s], 0.6); wheel(at(a * 0.86, 0.46, 0.9), [c, 0, s], 0.44); }
    for (const a of [-0.4, 0.4]) rod(at(a, 0.6, 1.1), at(a * 1.3, 0.35, 2.7), 0.04, C.plank, MAT.plank);
    for (const a of [-1, 1]) { const p = at(a * 0.83, 1.7, 1.16); lathe(p, [[0.001, -0.09], [0.055, -0.05], [0.065, 0.05], [0.001, 0.12]], 6, [1.6, 0.55, 0.16], MAT.glow); }
    const p = at(-1.1, 1.7, 1.2); lamp(p[0], p[1], p[2], L.PAL.window, 0.8, 4.5, 0.08, 0.5);
  }

  // ---- The tavern on the right: the big lit room by which he stands -------------------------------
  function tavern() {
    const len = 7.4, z0 = 1.6;
    const H = house({ side: 1, z0, len, set: 0.02, lean: -0.008, g: 2.62, h1: 2.25, floors: 1, jet: 0.12, stone: true, gable: false, rise: 1.8, door: { u: 0.55, w: 0.45, h: 2.0 }, windows: [
      { u: 2.2, y: 1.68, hw: 0.84, hh: 0.72, lit: true, kind: 0 }, { u: 4.1, y: 1.68, hw: 0.84, hh: 0.72, lit: true, kind: 0, light: 2.0 }, { u: 6.0, y: 1.68, hw: 0.84, hh: 0.72, lit: true, kind: 0, light: 1.5 }], upper: 2 });
    for (const u of [1.2, 3.15, 5.05, 7.0]) beam(H, u, 1.0, u + span(-0.02, 0.02), 2.62, 0.17, -0.02, 0.13);
    beam(H, 0.9, 0.9, len - 0.1, 0.9, 0.16, -0.02, 0.17);
    // a low slated hood over the windows
    const pt = (u, t) => H.W(u, mix(2.5, 2.98, t) - 0.07 * Math.sin((Math.PI * (u - 1.0)) / 6.3), mix(0.62, 0.08, t));
    slates((a, t) => pt(mix(1.0, len - 0.05, a), t), len - 1.05, 0.72, { drips: true });
    for (let u = 1.0; u < len - 0.3; u += 0.7) { const a = pt(u, 0), b = pt(u + 0.7 > len ? len : u + 0.7, 0); a[1] -= 0.04; b[1] -= 0.04; rod(a, b, 0.045, C.timber, MAT.timber); }
    for (const u of [1.1, 3.15, 5.05, 7.15]) { rod(H.W(u, 2.05, 0.06), H.W(u, 2.46, 0.55), 0.04, C.timber, MAT.timber); rod(H.W(u, 2.46, 0.03), H.W(u, 2.46, 0.58), 0.04, C.timber, MAT.timber); }
    const l = H.W(2.2, 1.6, 0.5); lamp(l[0], l[1], l[2], L.PAL.window, 1.25, 4.5, 0.08, 0.25);
  }
  /* A bay built out from the tavern and turned toward who comes down the lane, so that the lit room and the
   * people in it are seen face on. BAY: its inner corner, its outer corner at the wall. */
  const BAY = { x0: 1.80, z0: -5.05, x1: 2.90, z1: -3.95 };
  function tavernBay() {
    const len = Math.hypot(BAY.x1 - BAY.x0, BAY.z1 - BAY.z0), ax = (BAY.x1 - BAY.x0) / len, az = (BAY.z1 - BAY.z0) / len;
    const W = (u, y, dd) => [BAY.x0 + ax * u - az * dd, y, BAY.z0 + az * u + ax * dd];
    const H = { side: -1, W, q: (a, b, c, e, col, mat, uv, x) => quad(W(...a), W(...b), W(...c), W(...e), col, mat, uv, x) };
    const uc = len / 2, hw = len / 2 - 0.15, yc = 1.66, hh = 0.70;
    wall(H, 0, len, 0.86, 2.66, 0, [[uc - hw, uc + hw, yc - hh, yc + hh]], C.plaster2, MAT.plaster, 0.9, 0.8);
    slab(H, -0.04, len, 0, 0.86, -0.3, 0.02, C.stone, MAT.stone);
    window_(H, uc, yc, hw, hh, 0, { lit: true, kind: 0 });
    for (const u of [0.03, len - 0.02]) beam(H, u, 0.8, u, 2.68, 0.14, -0.02, 0.11);
    beam(H, -0.06, 0.88, len, 0.88, 0.14, -0.02, 0.16);
    const top = (u, t) => W(u, mix(2.52, 3.05, t), mix(0.36, -0.5, t));
    slates((a, t) => top(mix(-0.2, len + 0.1, a), t), len + 0.3, 1.0, { drips: true });
    rod(top(-0.2, 0), top(len + 0.1, 0), 0.045, C.timber, MAT.timber);
    // its far side, back to the wall
    quad([2.95, 0, BAY.z0 - 0.1], [BAY.x0, 0, BAY.z0], [BAY.x0, 2.7, BAY.z0], [2.95, 2.7, BAY.z0 - 0.1], C.plaster2, MAT.plaster);
    const p = W(uc, 1.6, 0.6); lamp(p[0], p[1], p[2], L.PAL.window, 2.0, 4.5, 0.07, 0.3);
  }
  /* A small lantern hanging from the point p: chain, pointed cap, four posts, horn panes, foot. burn 0 is out. */
  function hungLantern(p, drop, w, h, burn) {
    const I = C.iron.map((v) => v * 2.2), x = p[0], z = p[2], top = p[1] - drop;
    for (let y = p[1]; y > top + 0.02; y -= 0.045) box(x, y - 0.022, z, 0.008, 0.026, 0.003, (y * 90) % 2 > 1 ? 0 : 1.57, I, MAT.iron);
    lathe([x, top - 0.07, z], [[w * 1.45, 0], [w * 0.75, 0.04], [w * 0.2, 0.065], [w * 0.28, 0.085], [0.001, 0.1]], 4, I, MAT.iron);
    const lo = top - 0.07 - h * 2;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod([x + a * w * 0.62, lo, z + b * w * 0.62], [x + a * w * 0.8, top - 0.07, z + b * w * 0.8], 0.009, I, MAT.iron);
    for (const [y, ww] of [[lo, w * 0.66], [top - 0.07, w * 0.84], [lo + h, w * 0.73]]) for (const a of [-1, 1]) { rod([x - ww, y, z + a * ww], [x + ww, y, z + a * ww], 0.008, I, MAT.iron); rod([x + a * ww, y, z - ww], [x + a * ww, y, z + ww], 0.008, I, MAT.iron); }
    lathe([x, lo - 0.05, z], [[0.001, 0], [w * 0.3, 0.015], [w * 0.75, 0.05]], 4, I, MAT.iron);
    const pane = burn ? L.PAL.lamp.map((v) => v * burn) : [0.028, 0.022, 0.014];
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
      if (!burn && a[1] < 0) continue; // a pane is missing: that is why it is here
      const P = (q, k, y) => [x + q[0] * w * k, y, z + q[1] * w * k];
      quad(P(a, 0.6, lo + 0.01), P(b, 0.6, lo + 0.01), P(b, 0.76, top - 0.08), P(a, 0.76, top - 0.08), pane, burn ? MAT.glow : MAT.iron);
    }
  }
  /* The lantern mender's house: the first story scene happens at this door. */
  function mender() {
    const H = house({ side: -1, z0: -3.4, len: 4.2, set: 0.0, lean: 0.012, g: 2.45, floors: 1, jet: 0.34, stone: false, gable: true, door: { u: 1.8, w: 0.46, h: 1.92 }, windows: [{ u: 3.25, y: 1.38, hw: 0.36, hh: 0.34, lit: true, kind: 1, light: 1.3, people: false }] });
    // light from under the door and past its edge: dim, and broken where the boards and the sill are uneven
    const spill = (u0, u1, y0, y1, k) => H.q([u0, y0, -0.093], [u1, y0, -0.093], [u1, y1, -0.093], [u0, y1, -0.093], L.PAL.window.map((v) => v * k), MAT.glow);
    for (let u = 1.37; u < 2.2;) { const w = span(0.03, 0.14); spill(u, Math.min(2.23, u + w), 0.137, 0.137 + span(0.008, 0.026), span(0.10, 0.55)); u += w + (rnd() < 0.3 ? span(0.02, 0.09) : 0); }
    for (let y = 0.17; y < 0.95;) { const h = span(0.05, 0.2); spill(1.362, 1.362 + span(0.003, 0.009), y, y + h, span(0.08, 0.3)); y += h + span(0.02, 0.16); }
    { const p = H.W(1.8, 0.3, 0.25); lamp(p[0], p[1], p[2], L.PAL.window, 0.3, 2.2, 0.1, 0.0); }
    // two worn stone steps out into the lane
    slab(H, 1.16, 2.44, 0, 0.075, 0.28, 0.60, C.stone.map((v) => v * 1.3), MAT.stone, { ao0: 0.7 });
    slab(H, 1.24, 2.36, 0.075, 0.135, -0.1, 0.34, C.stone.map((v) => v * 1.6), MAT.stone, { ao0: 0.8 });
    // the shutter, half open on its hinges, and its fellow swung back against the wall
    for (const [hinge, turn, out_] of [[3.25 - 0.36 - 0.02, 1.15, -1], [3.25 + 0.36 + 0.02, 0.28, 1]]) {
      const at = (r, y) => H.W(hinge + out_ * Math.cos(turn) * r, y, 0.13 + Math.sin(turn) * r);
      for (let i = 0; i < 3; i++) {
        const a = at(0.12 * i, 1.03), b = at(0.12 * (i + 0.94), 1.03), c = at(0.12 * (i + 0.94), 1.73), d = at(0.12 * i, 1.73), col = C.plank.map((v) => v * span(1.2, 1.9));
        quad(a, b, c, d, col, MAT.plank);
      }
      for (const y of [1.14, 1.61]) rod(at(0, y), at(0.35, y), 0.017, C.iron.map((v) => v * 2), MAT.iron);
      rod(at(0.02, 1.16), at(0.34, 1.6), 0.012, C.plank, MAT.plank);
    }
    // his lanterns, hung up to be mended: a rail on iron stays, and each on its own hook and chain
    const I = C.iron.map((v) => v * 2.2), railY = 2.12;
    rod(H.W(0.05, railY, 0.3), H.W(1.14, railY, 0.3), 0.017, I, MAT.iron);
    rod(H.W(2.46, railY, 0.3), H.W(2.98, railY, 0.3), 0.017, I, MAT.iron);
    for (const u of [0.1, 1.1, 2.5, 2.94]) { rod(H.W(u, railY, 0.3), H.W(u, railY, 0.0), 0.014, I, MAT.iron); rod(H.W(u, railY - 0.2, 0.02), H.W(u, railY, 0.24), 0.01, I, MAT.iron); }
    for (const [u, drop, k, burn] of [[0.28, 0.22, 1.05, 0.22], [0.63, 0.40, 0.85, 1.6], [0.98, 0.20, 1.2, 0], [2.62, 0.14, 0.95, 0.3]]) hungLantern(H.W(u, railY, 0.3), drop, 0.11 * k, 0.15 * k, burn);
    { const p = H.W(0.63, 1.62, 0.5); lamp(p[0], p[1], p[2], L.PAL.lamp, 0.45, 2.4, 0.16, 0.35); }
    // a low bench with his tin and horn on it
    slab(H, 0.22, 1.02, 0.44, 0.49, 0.08, 0.42, C.plank.map((v) => v * 1.6), MAT.plank);
    for (const u of [0.27, 0.93]) slab(H, u, u + 0.05, 0, 0.44, 0.1, 0.38, C.plank, MAT.plank);
    { const p = H.W(0.44, 0.49, 0.25); lathe(p, [[0.001, 0], [0.085, 0.005], [0.075, 0.13], [0.001, 0.15]], 6, I, MAT.iron); box(p[0], p[1] + 0.16, p[2], 0.012, 0.03, 0.012, 0, I, MAT.iron); }
    { const p = H.W(0.78, 0.49, 0.27); rod([p[0], p[1] + 0.02, p[2] - 0.09], [p[0] + 0.04, p[1] + 0.02, p[2] + 0.09], 0.016, C.stave, MAT.plank); rod([p[0] - 0.05, p[1] + 0.012, p[2] - 0.05], [p[0] - 0.02, p[1] + 0.012, p[2] + 0.07], 0.008, I, MAT.iron); }
    return H;
  }

  // ---- The church and the town beyond ------------------------------------------------------------
  const EDGE = [0.15, 0.21, 0.33]; // stone that the moon catches, brighter than the haze it stands in
  /* A spire of eight sides with knobs of leaf (crockets) up its edges and a moonlit side. */
  function spire(x, y, z, r, h, col) {
    lathe([x, y, z], [[r, 0], [r * 0.80, h * 0.14], [r * 0.40, h * 0.55], [0.04, h]], 8, col, MAT.slate);
    for (let i = 1; i < 6; i++) {
      const t = i / 6.4, rr = t < 0.14 ? r : t < 0.55 ? mix(r * 0.80, r * 0.40, (t - 0.14) / 0.41) : mix(r * 0.40, 0.04, (t - 0.55) / 0.45), k = 0.06 + r * 0.07;
      for (const side of [-1, 1]) box(x + side * (rr + k * 0.5), y + t * h, z + 0.05, k, k * 0.7, k, 0, col, MAT.slate);
    }
    rod([x + r * 0.9, y + 0.05, z + r * 0.3], [x + 0.06, y + h - 0.1, z + 0.05], 0.022 + r * 0.012, EDGE, MAT.glow);
    rod([x, y + h - 0.2, z], [x, y + h + 0.6, z], 0.05, C.iron, MAT.iron); box(x, y + h + 0.3, z, 0.22, 0.05, 0.05, 0, col, MAT.iron);
  }
  /* A tall pointed window: stone round it, a mullion, bars. glow 0 is a dark one. */
  function lancet(x, y, z, w, h, glow) {
    const col = [L.PAL.window[0] * glow, L.PAL.window[1] * glow, L.PAL.window[2] * glow], top = y + h + w * 1.7;
    quad([x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z], col, MAT.glow);
    tri([x - w, y + h, z], [x + w, y + h, z], [x, top, z], col, MAT.glow, [0, 0], [1, 0], [0.5, 1], X0);
    rod([x, y, z + 0.04], [x, top - 0.25, z + 0.04], 0.055, C.iron, MAT.iron);
    for (let yy = y + 0.7; yy < y + h; yy += 0.7) rod([x - w, yy, z + 0.04], [x + w, yy, z + 0.04], 0.04, C.iron, MAT.iron);
    const S = [0.07, 0.075, 0.092];
    for (const k of [-1, 1]) { rod([x + k * (w + 0.09), y - 0.1, z + 0.08], [x + k * (w + 0.09), y + h, z + 0.08], 0.09, S, MAT.stone); rod([x + k * (w + 0.09), y + h, z + 0.08], [x, top + 0.18, z + 0.08], 0.09, S, MAT.stone); }
    box(x, y - 0.18, z + 0.1, w + 0.25, 0.09, 0.14, 0, S, MAT.stone);
    rod([x + w + 0.2, y + h, z + 0.14], [x, top + 0.34, z + 0.14], 0.028, EDGE, MAT.glow);
  }
  /* A buttress in steps, each shallower than the one below, each with a sloped cap the moon catches. */
  function buttress(x, z, w, deep, steps) {
    let y = 0;
    steps.forEach((top, i) => {
      const d = deep * (1 - i * 0.2), B = [0.066, 0.070, 0.086];
      box(x, (y + top) / 2, z + d / 2, w * (1 - i * 0.08), (top - y) / 2, d / 2, 0, B, MAT.stone);
      quad([x - w, top, z + d + 0.06], [x + w, top, z + d + 0.06], [x + w, top + 0.55, z + d * 0.55], [x - w, top + 0.55, z + d * 0.55], B, MAT.slate);
      rod([x - w - 0.04, top, z + d + 0.09], [x + w + 0.04, top, z + d + 0.09], 0.05, EDGE, MAT.glow);
      rod([x + w * 0.96, y + 0.1, z + d + 0.02], [x + w * 0.96, top, z + d + 0.02], 0.028, EDGE.map((v) => v * 0.6), MAT.glow);
      y = top;
    });
    return y;
  }
  function church() {
    const x = -0.8, z = -74, S = [0.046, 0.049, 0.062], S2 = [0.034, 0.036, 0.047];
    box(x, 11.5, z, 3.3, 11.5, 3.0, 0, S, MAT.stone); box(x, 24.6, z, 2.8, 2.4, 2.6, 0, S, MAT.stone);
    for (const [y, w] of [[5.2, 3.6], [9.4, 3.55], [14.2, 3.5], [18.6, 3.55], [23, 3.6], [27, 3.15]]) {
      const d = w - 0.3;
      box(x, y, z, w, 0.2, d, 0, S, MAT.stone); rod([x - w, y + 0.2, z + d + 0.02], [x + w, y + 0.2, z + d + 0.02], 0.055, EDGE, MAT.glow);
      for (let i = -w + 0.35; i < w - 0.2; i += 0.55) box(x + i, y - 0.33, z + d - 0.14, 0.09, 0.14, 0.14, 0, S2, MAT.stone); // corbels
    }
    for (let i = -2.6; i <= 2.6; i += 0.65) box(x + i, 27.5, z + 2.75, 0.14, 0.3, 0.14, 0, S, MAT.stone); // the parapet
    for (const a of [-1, 1]) {
      const top = buttress(x + a * 3.15, z + 2.7, 0.55, 1.7, [7.5, 13.5, 18.6]);
      spire(x + a * 3.15, top + 0.3, z + 3.2, 0.5, 4.2, S);
      box(x + a * 2.6, 26, z + 2.5, 0.44, 3, 0.44, 0, S, MAT.stone); spire(x + a * 2.6, 29, z + 2.5, 0.55, 4.8, S);
      rod([x + a * 3.02, 23.2, z + 2.9], [x + a * 3.02, 29, z + 2.9], 0.03, EDGE.map((v) => v * 0.7), MAT.glow);
      box(x + a * 3.25, 9, z - 3.0, 0.55, 9, 0.55, 0, S, MAT.stone); spire(x + a * 3.25, 18, z - 3.0, 0.62, 3.4, S);
    }
    for (const a of [-1, 0, 1]) spire(x + a * 1.2, 27.2, z + 2.6, 0.26, 1.9, S);
    spire(x, 27, z, 1.7, 9, S);
    for (const a of [-1.45, -0.5, 0.5, 1.45]) lancet(x + a, 24.15, z + 2.66, 0.27, 1.6, Math.abs(a) < 1 ? 0.55 : 0.3); // the bells
    // the rose
    const rz = z + 3.08, R = 1.75, N = 32, ry = 21.4;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832, p = (a, r, k) => [x + Math.cos(a) * r, ry + Math.sin(a) * r, rz + (k || 0)];
      tri([x, ry, rz], p(a0, R), p(a1, R), L.PAL.window, MAT.rose, [0, 0], [Math.cos(a0), Math.sin(a0)], [Math.cos(a1), Math.sin(a1)], X0);
      rod(p(a0, R), p(a1, R), 0.2, S, MAT.stone); rod(p(a0, R + 0.34, 0.1), p(a1, R + 0.34, 0.1), 0.1, S, MAT.stone);
      if (a0 < 3.14) rod(p(a0, R + 0.45, 0.14), p(a1, R + 0.45, 0.14), 0.03, EDGE, MAT.glow);
    }
    // tiers of lit windows down the face of the tower
    for (const a of [-1.9, -0.65, 0.65, 1.9]) lancet(x + a, 15.2, z + 3.05, 0.3, 2.2, Math.abs(a) < 1 ? 0.42 : 0.16);
    for (const a of [-1.6, 0, 1.6]) lancet(x + a, 10.4, z + 3.05, 0.42, 2.6, a ? 0.24 : 0.5);
    for (const a of [-1.8, -0.6, 0.6, 1.8]) lancet(x + a, 6.1, z + 3.05, 0.28, 1.8, a > 1 ? 0.3 : 0.08);
    // the nave and its roof, with flying buttresses
    box(x - 11, 7, z - 1, 8, 7, 4, 0, S2, MAT.stone);
    slates((a, t) => [x - 19 + a * 16, 14 + t * 6, z + 3.2 - t * 4.2], 16, 7.3, {});
    rod([x - 19, 20.05, z - 1], [x - 3, 20.05, z - 1], 0.07, EDGE, MAT.glow); rod([x - 19, 14, z + 3.3], [x - 3.4, 14, z + 3.3], 0.06, EDGE, MAT.glow);
    for (let i = 0; i < 5; i++) {
      const bx = x - 17.5 + i * 3.2, top = buttress(bx, z + 3.0, 0.34, 1.5, [6, 11.5]);
      spire(bx, top + 0.2, z + 3.6, 0.4, 3, S);
      rod([bx, 9.5, z + 4.2], [bx, 13.6, z + 3.0], 0.12, S, MAT.stone); rod([bx, 9.62, z + 4.25], [bx, 13.7, z + 3.05], 0.03, EDGE, MAT.glow);
      lancet(bx + 1.6, 5, z + 3.05, 0.5, 4, i % 2 ? 0.22 : 0.07);
    }
    box(x + 6.5, 6, z, 3, 6, 3, 0, S2, MAT.stone); spire(x + 6.5, 12, z, 3.4, 7, S);
    for (const a of [-0.9, 0.9]) lancet(x + 6.5 + a, 6.5, z + 3.05, 0.34, 2.4, a < 0 ? 0.25 : 0.06);
    for (const a of [-1, 1]) spire(x + 6.5 + a * 2.8, 10.5, z + 2.8, 0.35, 3, S);
  }
  /* Houses far off: a body, a steep roof, timbers and a light or two on the front, which faces `to` (+1 or -1 in z). */
  function farHouse(x, z, h, w, lit, gabled, to) {
    const col = C.plaster2.map((v) => v * 0.55), rise = span(1.6, 3.2), f = to || 1, fz = z + f * 2.02;
    box(x, h / 2, z, w, h / 2, 2, 0, col, MAT.plaster);
    const front = (a, b, c, d, cc, mat) => (f > 0 ? quad(a, b, c, d, cc, mat) : quad(b, a, d, c, cc, mat));
    if (!gabled && rnd() < 0.5) {
      for (const k of [1, -1]) { const a = [x - w - 0.2, h, z + k * 2.3], b = [x + w + 0.2, h, z + k * 2.3], c = [x + w + 0.2, h + rise, z], d = [x - w - 0.2, h + rise, z]; if (k > 0) quad(a, b, c, d, C.slate, MAT.slate); else quad(b, a, d, c, C.slate, MAT.slate); }
    } else {
      tri([x - w, h, fz - f * 0.02], [x + w, h, fz - f * 0.02], [x, h + rise, fz - f * 0.02], col, MAT.plaster, [0, 0], [w * 2, 0], [w, rise], X0);
      for (const k of [1, -1]) { const a = [x + k * (w + 0.25), h - 0.15, z + 2.2], b = [x + k * (w + 0.25), h - 0.15, z - 2.2], c = [x, h + rise + 0.05, z - 2.2], d = [x, h + rise + 0.05, z + 2.2]; if (k > 0) quad(a, b, c, d, C.slate, MAT.slate); else quad(b, a, d, c, C.slate, MAT.slate); }
      for (const k of [-1, 1]) rod([x + k * (w + 0.2), h - 0.1, z + f * 2.25], [x, h + rise + 0.05, z + f * 2.25], 0.11, C.timber, MAT.timber);
      rod([x, h, fz + f * 0.01], [x, h + rise, fz + f * 0.01], 0.08, C.timber, MAT.timber);
    }
    for (const k of [-1, -0.45, 0.3, 1]) rod([x + k * (w - 0.06), 0, fz], [x + k * (w - 0.06) + span(-0.08, 0.08), h, fz], span(0.06, 0.1), C.timber, MAT.timber);
    for (const y of [0.5, h * 0.55, h]) rod([x - w, y + span(-0.06, 0.06), fz + f * 0.02], [x + w, y + span(-0.06, 0.06), fz + f * 0.02], 0.1, C.timber, MAT.timber);
    for (const k of [-1, 1]) rod([x + k * w * 0.95, h * 0.56, fz], [x + k * w * 0.35, h * 0.97, fz], 0.06, C.timber, MAT.timber);
    // a plank door, and a few windows: some lit, most shut and dark
    const dx = x + span(-0.5, 0.5) * w;
    front([dx - 0.45, 0, fz + f * 0.05], [dx + 0.45, 0, fz + f * 0.05], [dx + 0.45, 1.9, fz + f * 0.05], [dx - 0.45, 1.9, fz + f * 0.05], C.plank, MAT.plank);
    const spots = [[-0.6, h * 0.72], [0.55, h * 0.74], [-0.05, h * 0.32], [0.62, h * 0.28], [-0.65, h * 0.3]];
    let left = lit;
    for (const [k, y] of spots) {
      const wx = x + k * w, on = left > 0 && rnd() < 0.55; if (on) left--;
      const glow = on ? span(0.3, 0.7) : 0, cc = on ? L.PAL.window.map((v) => v * glow) : [0.008, 0.01, 0.016], zz = fz + f * 0.06;
      front([wx - 0.24, y - 0.28, zz], [wx + 0.24, y - 0.28, zz], [wx + 0.24, y + 0.28, zz], [wx - 0.24, y + 0.28, zz], cc, on ? MAT.dot : MAT.plank);
      for (const e of [-1, 0, 1]) rod([wx + e * 0.25, y - 0.3, zz], [wx + e * 0.25, y + 0.3, zz], 0.025, C.timber, MAT.timber);
      for (const e of [-1, 0.1, 1]) rod([wx - 0.27, y + e * 0.29, zz], [wx + 0.27, y + e * 0.29, zz], 0.025, C.timber, MAT.timber);
    }
    if (rnd() < 0.5) { box(x + span(-w, w) * 0.6, h + rise, z, 0.3, 0.9, 0.3, 0, col, MAT.stone); }
  }

  // ---- Everything, in one go ---------------------------------------------------------------------
  function build() {
    out = { p: [], n: [], c: [], u: [], x: [], f: [] }; seed = 11; folk.length = 0; crowd.length = 0; lamps.length = 0; drips.length = 0; fumes.length = 0;
    // nearest things first, so that what hides others is drawn before what it hides
    tavern();
    tavernBay();
    mender();
    house({ side: -1, z0: 2.0, len: 5.4, floors: 1, g: 2.6, jet: 0.3, stone: true, gable: false, set: 0.08, windows: [{ u: 3.9, y: 1.55, hw: 0.45, hh: 0.45, lit: true, kind: 1, light: 1.0, people: false }] });
    house({ side: -1, z0: 8.0, len: 6.0, stone: true }); house({ side: 1, z0: 7.2, len: 5.6 }); house({ side: -1, z0: 13.4, len: 5.4 }); house({ side: 1, z0: 13.0, len: 5.8 });
    house({ side: 1, z0: -5.8, len: 3.6, floors: 2, gable: true, set: 0.1, stone: false });
    let z = -7.6; while (z > -33) { const len = span(3.3, 4.8); house({ side: -1, z0: z, len }); z -= len; }
    z = -9.4; while (z > -33) { const len = span(3.3, 4.8); house({ side: 1, z0: z, len }); z -= len; }
    // across the far end, and behind the start
    const ex = center(-35.5);
    farHouse(ex - 2.4, -35.5, 3.4, 1.9, 2, true); farHouse(ex + 1.5, -36.2, 3.8, 1.8, 3, true); farHouse(ex + 5.2, -35.2, 3.1, 1.7, 2, true); farHouse(ex - 6.2, -36.5, 3.9, 1.9, 2, true);
    lamp(ex - 0.5, 2.6, -32.8, L.PAL.window, 1.05, 4.5, 0.08, 0.7);
    farHouse(-4.4, 16.5, 4.6, 2.3, 2, true, -1); farHouse(0.3, 17.2, 5.4, 2.4, 2, true, -1); farHouse(5.0, 16.3, 4.2, 2.2, 1, true, -1);
    lamp(-1.6, 2.6, 13.6, L.PAL.window, 0.72, 4.5, 0.08, 0.6);

    // the raised walk and kerb on the right, and a lower one on the left
    for (let zz = 9; zz > -31; zz -= span(0.55, 1.1)) {
      const zm = zz - 0.4, slope = Math.atan(center(zm - 0.5) - center(zm + 0.5));
      box(center(zm) + 2.93, 0.045 + span(-0.006, 0.006), zm, 0.32, 0.06, 0.43, slope + span(-0.02, 0.02), C.flag.map((v) => v * span(0.7, 1.25)), MAT.flag);
      box(center(zm) - 2.95 + span(-0.02, 0.02), 0.02, zm, 0.22, 0.04, 0.42, slope + span(-0.04, 0.04), C.flag.map((v) => v * span(0.6, 1.1)), MAT.flag);
    }

    // barrels, crates, sacks and a wheel about the tavern
    barrel(2.62, 0.25, 1.08, 0.1); barrel(2.68, -0.45, 0.82, 0.1); barrel(2.66, -5.35, 1.1, 0.1); barrel(2.62, -6.0, 1.0, 0.1); barrel(2.72, -5.7, 0.7, 1.0);
    barrel(2.56, -1.85, 0.98, 0.1); barrel(2.62, -2.55, 0.82, 0.1);
    wheel([-2.62, 0.6, -2.95], norm([1, 0.24, 0.12]), 0.56);
    crate(2.66, 0.1, -3.0, 0.42, 0.2); sack(2.62, 0.52, -3.0, 0.7); sack(2.6, 0.1, -3.55, 1.0); sack(2.72, 0.1, -3.92, 0.85);
    // the mender's side
    barrel(-2.66, -3.55, 0.9); crate(-2.7, 0, -6.9, 0.5, 0.15); crate(-2.72, 0.5, -6.95, 0.36, -0.3); barrel(-2.62, -7.55, 1.0);
    for (let i = 0; i < 16; i++) { const a = i % 5, b = Math.floor(i / 5); if (a + b < 5) rod([-2.95, 0.09 + b * 0.14, 0.9 - a * 0.17 - b * 0.08], [-2.5 + span(-0.06, 0.06), 0.09 + b * 0.14, 0.9 - a * 0.17 - b * 0.08], 0.07, C.plank.map((v) => v * span(0.8, 1.6)), MAT.plank); }
    for (const [bx, bz, k] of [[-2.6, -11.2, 1], [2.55, -12.6, 1.05], [2.6, -13.3, 0.85], [-2.55, -17.5, 1], [2.55, -20, 1]]) barrel(bx + center(bz), bz, k);
    crate(center(-10.4) + 2.6, 0.1, -10.4, 0.55, 0.4); sack(center(-16) - 2.55, 0, -16, 1.1);
    // a buttress of old stone and the post by it, close on the left
    for (let i = 0; i < 6; i++) box(-2.9 + i * 0.012, 0.16 + i * 0.3, -0.9, 0.3 - i * 0.03, 0.15, 0.34 - i * 0.02, span(-0.04, 0.04), C.stone.map((v) => v * span(0.7, 1.2)), MAT.stone);
    lathe([-2.5, 0, -1.75], [[0.11, 0], [0.09, 0.1], [0.075, 0.72], [0.1, 0.76], [0.06, 0.86], [0.001, 0.88]], 8, C.timber.map((v) => v * 1.6), MAT.timber);

    lantern(-2.3, 2.3, -2.3, -1, 0.68, 3.6);
    lantern(center(-8.6) + 2.2, 2.55, -8.6, 1, 0.7, 4.0);
    lantern(center(-15) - 2.2, 2.5, -15, -1, 0.7, 4.6);
    lantern(-2.32, 2.45, -7.7, -1, 0.66, 3.4);
    lantern(center(-11.8) + 2.2, 2.5, -11.8, 1, 0.7, 3.4);
    lantern(center(-23) + 2.15, 2.6, -23, 1, 0.75, 4.2);
    lantern(center(-30) - 2.0, 2.6, -30, -1, 0.8, 4.0);
    lantern(2.1, 2.5, 6.4, 1, 0.8, 2.4);
    lamp(2.25, 1.25, 2.3, L.PAL.window, 1.5, 6, 0.06, 0.0); // a low window behind the viewer: the light along his flank
    hangingSign(2.1, 2.62, -6.55, 1, 0.82);
    hangingSign(center(-19) + 2.2, 2.7, -19, 1, 0.75);
    banner(-2.32, 3.5, -9.2, C.red);
    banner(center(-18) - 2.3, 3.7, -18, [0.045, 0.029, 0.009]);
    carriage(center(-27.5) + 0.7, -27.5, -0.28);
    owner = [center(-25.5) + 0.4, -25.5, 1]; // the lantern that one holds
    lathe([center(-25.5) + 0.07, 0.82, -25.4], [[0.001, -0.08], [0.05, -0.05], [0.055, 0.06], [0.001, 0.1]], 6, L.PAL.lamp.map((v) => v * 5), MAT.glow);
    owner = NOBODY;
    lamp(center(-25.5) + 0.02, 0.85, -25.2, L.PAL.lamp, 0.9, 4, 0.14, 0.5);
    // by the walls, out of his way: the middle of the lane is his and the camera's
    person(center(-12.2) - 1.95, -12.2, 0.96, 1.2); person(center(-17) + 2.0, -17, 1.0, -1.0); person(center(-17.8) + 2.15, -17.8, 0.9, 0.2);
    person(center(-22.5) - 1.95, -22.5, 1.0, 0.3); person(center(-23.2) - 1.55, -23.2, 0.92, -0.4); person(center(-25.5) + 0.4, -25.5, 1.02, -0.2);
    // going home in the wet
    person(center(-24.5) - 0.9, -24.5, 1.0, 0.2); person(center(-26) - 1.35, -26, 0.93, -0.2); person(center(-29) + 0.9, -29, 0.97, 0.3);
    person(-1.72, -9.3, 1.02, 0.15); held(-1.72, -9.3, 1); person(-2.0, -10.2, 0.92, -0.3); person(1.85, -12.2, 1.0, 0.4);
    person(center(-19) - 1.6, -19, 0.98, 0.1); person(center(-20.2) + 1.65, -20.2, 0.9, -0.2); held(center(-20.2) + 1.65, -20.2, -1); person(1.9, -8.6, 0.97, -0.7);
    person(center(-15.8) - 1.9, -15.8, 1.0, 0.5); person(center(-30.5) - 1.3, -30.5, 1.0, 0); person(center(-32) + 0.2, -32, 0.95, 0.6);
    // straw and grit along the walls
    for (let i = 0; i < 700; i++) { const zz = span(-22, 6), s = rnd() < 0.5 ? -1 : 1, x = center(zz) + s * span(1.9, 2.55), a = span(0, 6.28), l = span(0.03, 0.09); rod([x, 0.006, zz], [x + Math.cos(a) * l, 0.009, zz + Math.sin(a) * l], 0.0025, [0.16, 0.11, 0.045], MAT.cloth); }

    church();
    for (let i = 0; i < 46; i++) { const x = span(-42, 44), zz = -span(44, 76); if (Math.abs(x + 1) < 6 && zz < -55) continue; farHouse(x, zz, span(3, 7.5), span(1.8, 3.4), rnd() < 0.55 ? 1 : 0); }
    for (let i = 0; i < 12; i++) { const x = span(-50, 50), zz = -span(84, 110), h = span(12, 24); if (Math.abs(x) < 14) continue; box(x, h / 2, zz, 1.2, h / 2, 1.2, 0, C.stone, MAT.stone); spire(x, h, zz, 1.5, span(4, 9), C.slate); }
    const a = (k) => new Float32Array(out[k]), d = { p: a('p'), n: a('n'), c: a('c'), u: a('u'), x: a('x'), f: a('f') };
    out = null; return d;
  }
  /* The ground: a ribbon under the whole lane, following the bend. */
  function floor_() {
    const p = [];
    for (let z = 18; z > -44; z -= 1) {
      const a = center(z), b = center(z - 1);
      for (const [x, zz] of [[a - 9, z], [a + 9, z], [b + 9, z - 1], [a - 9, z], [b + 9, z - 1], [b - 9, z - 1]]) p.push(x, 0, zz);
    }
    return new Float32Array(p);
  }

  // ---- Shaders -----------------------------------------------------------------------------------
  const VS = () => `${L.FRAME}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU; layout(location=4) in vec4 aX; layout(location=5) in vec3 aF;
    uniform vec3 uHide; // where the wolf is: whoever stands between him and the eye is faded out
    out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU; out vec4 vX; out float vGone;
    void main() {
      vec3 p = aP; int m = int(aC.a + .5);
      // things that hang or stand and move: x the height they hang from, y how far, z their own time
      if ((m == 9 || m == 10 || m == 1 || m == 7 || m == 14) && aX.y > 0.) {
        float k = max(0., aX.x - p.y); if (m == 14) k = p.y * .8;
        float w = sin(uCam.w * 1.3 + aX.z) + .45 * sin(uCam.w * 3.1 + aX.z * 2. + p.x * 4.);
        if (m == 14) p.x += w * aX.y * k; else p.z += w * aX.y * k;
      }
      vGone = 0.;
      if (aF.z > .5) {
        vec2 a = uCam.xz, b = uHide.xz, ab = b - a, q = aF.xy - a;
        float t = clamp(dot(q, ab) / max(dot(ab, ab), 1e-3), 0., 1.), off = length(q - ab * t);
        vGone = max(smoothstep(2.1, 1.6, length(q)), smoothstep(1.25, .85, off) * smoothstep(.97, .85, t));
      }
      vP = p; vN = aN; vC = aC; vU = aU; vX = aX; gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform sampler2D uPlaster, uWood, uStone;
    in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vU; in vec4 vX; in float vGone; out vec4 o;

    /* A baked surface: rg the lean of it, b how sunk (0 deep), a a tone. Leans N by the screen's own measure of uv. */
    vec3 bump(vec3 N, vec4 t, float k) {
      vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 du1 = dFdx(vU), du2 = dFdy(vU);
      vec3 a = cross(dp2, N), b = cross(N, dp1), T = a * du1.x + b * du2.x, B = a * du1.y + b * du2.y;
      float s = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
      vec2 sl = (t.rg - .5) * 2. * k;
      return normalize(N + (T * sl.x + B * sl.y) * s);
    }

    // ---- the room behind a window --------------------------------------------
    float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
    /* Someone seated or standing: distance to the edge of the shape, in metres. p from between the shoulders. */
    float soft(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
    float body(vec2 p, float turn, float kind) {
      vec2 hp = p - vec2(turn * .045, .165);
      float head = (length(hp * vec2(1.16, .94)) - .092);
      float jaw = length((hp - vec2(turn * .035, -.045)) * vec2(1.25, 1.)) - .062;
      head = min(head, jaw);
      float nose = seg(hp, vec2(turn * .075, .0), vec2(turn * .11, -.022)) - .012; head = min(head, nose);
      if (kind > .66) head = soft(head, seg(p, vec2(-turn * .02, .19), vec2(-turn * .05, .06)) - .105, .03); // a coif or hood
      else if (kind > .33) head = min(head, length((hp - vec2(-turn * .025, .025)) * vec2(.95, 1.15)) - .097); // thick hair
      float neck = seg(p, vec2(turn * .015, .02), vec2(turn * .035, .13)) - .052;
      // shoulders slope away from the neck, the back is round, one arm comes forward to the table
      float sh = seg(p, vec2(-.10, -.085), vec2(.10, -.085)) - .085;
      float trunk = seg(p, vec2(0., -.12), vec2(-turn * .03, -.62)) - .165;
      float arm = seg(p, vec2(turn * .15, -.12), vec2(turn * .22, -.33)) - .052; arm = min(arm, seg(p, vec2(turn * .22, -.33), vec2(turn * .34, -.29)) - .038);
      return soft(soft(soft(head, neck, .02), soft(sh, trunk, .09), .06), arm, .035);
    }
    vec3 room(vec2 at, vec3 ray, float hw, float hh, float sd, bool folk) {
      // ray: x right, y up, z into the room
      vec3 r = ray / max(ray.z, .08);
      vec3 lo = vec3(-hw - .55, -hh - .75, 0.), hi = vec3(hw + .55, hh + .42, 2.3), p0 = vec3(at, 0.);
      vec3 t3 = (mix(lo, hi, step(0., r)) - p0) / (r + vec3(1e-5));
      float t = min(min(t3.x > 0. ? t3.x : 9., t3.y > 0. ? t3.y : 9.), hi.z);
      vec3 q = p0 + r * t;
      float flick = .9 + .1 * sin(uCam.w * 11. + sd) * sin(uCam.w * 6.3 + sd * 3.);
      vec3 candle = vec3((hash12(vec2(sd, 1.)) - .5) * hw, -hh + .34, 1.05);
      vec3 wallc; float n = texture(uNoise, q.xy * .7 + q.z * .53 + sd).r;
      if (q.z > hi.z - .02) { // the back wall: plaster, studs, a shelf with pots
        wallc = vec3(.34, .140, .038) * (.45 + 1.1 * n);
        float stud = smoothstep(.045, .065, abs(fract(q.x * 1.15 + sd) - .5) * .87); wallc *= mix(.22, 1., stud);
        float shelf = q.y - (hh * .28); wallc *= mix(.2, 1., smoothstep(.015, .035, abs(shelf)));
        float cell = floor(q.x * 6.), ph = .05 + .13 * hash12(vec2(cell, sd));
        if (shelf > 0. && shelf < ph && abs(fract(q.x * 6.) - .5) < .28 && hash12(vec2(cell, sd + 3.)) > .4) wallc *= .3;
      } else if (q.y > hi.y - .02) { wallc = vec3(.12, .06, .028) * (.6 + n) * mix(.3, 1., smoothstep(.07, .1, abs(fract(q.z * 2.1) - .5))); }
      else if (q.y < lo.y + .02) wallc = vec3(.07, .038, .018) * (.6 + n);
      else wallc = vec3(.24, .13, .06) * (.45 + n) * mix(.3, 1., smoothstep(.04, .07, abs(fract(q.z * 1.4) - .5)));
      float d2 = dot(q - candle, q - candle);
      vec2 hang = q.xy - vec2(-candle.x, hh * .65);
      vec3 c = wallc * (4.6 / (1. + d2 * 2.4) + 2.2 / (1. + dot(hang, hang) * 5.) + .14) * flick;
      // people and the table, as cards at their own depths, nearest last
      if (folk) {
        for (int i = 0; i < 3; i++) {
          float z = i == 0 ? 1.4 : i == 1 ? .85 : .42, fi = float(i);
          float h = hash12(vec2(sd, fi + 2.)); if (i == 2 && h < .25) continue;
          if (z > t) continue;
          vec3 s = p0 + r * z;
          float x = (i == 0 ? (h - .5) * hw : i == 1 ? hw * .45 : -hw * .5) + .035 * sin(uCam.w * (.4 + h * .5) + h * 20.);
          float yy = -hh + (i == 0 ? .58 : .48) + .02 * sin(uCam.w * (1.1 + h) + h * 9.) + (h - .5) * .12;
          vec2 pp = s.xy - vec2(x, yy); pp.x += pp.y * .12 * sin(uCam.w * .31 + h * 7.) * (i == 2 ? -1. : 1.);
          float e = body(pp * .66, (i == 1 ? -1. : 1.) * (.65 + .35 * sin(uCam.w * .23 + h * 31.)), hash12(vec2(sd + fi, 8.)));
          float inside = 1. - smoothstep(-.004, .004, e);
          float toward = clamp(dot(normalize(candle.xy - s.xy), normalize(pp - vec2(0., .06))), 0., 1.);
          vec3 dark = vec3(.009, .004, .003) * (1. + fi * -.2) + vec3(.62, .26, .085) * smoothstep(-.035, 0., e) * toward * (z > candle.z ? 1. : .35) * flick;
          float turn = (i == 1 ? -1. : 1.) * (.65 + .35 * sin(uCam.w * .23 + h * 31.));
          vec3 dye = hash12(vec2(sd, fi + 5.)) < .34 ? vec3(.16, .030, .018) : hash12(vec2(sd, fi + 5.)) < .67 ? vec3(.060, .055, .022) : vec3(.085, .048, .030);
          dark += dye * .3 * (.25 + .75 * clamp(1. - length(s.xy - candle.xy) * 1.3, 0., 1.)) * (z > candle.z ? 1. : .4) * flick;
          // no faces: only a little warmth on the side of a head or a hand that is turned to the candle
          vec2 hp = pp * .66 - vec2(turn * .045, .165), hand = pp * .66 - vec2(turn * .34, -.29);
          float face = length((hp - vec2(turn * .026, -.016)) * vec2(1.2, .95)) - .064;
          float skin = max(smoothstep(.03, -.04, face), smoothstep(.012, -.012, length(hand) - .030));
          vec3 flesh = vec3(.56, .23, .10) * clamp(.35 + dot(hp, normalize(candle.xy - s.xy + 1e-3)) * 7., 0., 1.) * (z > candle.z ? .8 : .35) * flick;
          dark = mix(dark, flesh, skin * .25);
          c = mix(c, dark, inside);
        }
        if (t > 1.05) { // the table
          vec3 s = p0 + r * 1.0; float top = -hh + .16;
          if (s.y < top && abs(s.x) < hw * .8) c = mix(vec3(.045, .02, .008), vec3(.55, .25, .08) * flick / (1. + abs(s.x - candle.x) * 6.), smoothstep(top - .045, top - .008, s.y));
        }
      }
      // the candle itself
      float tc = candle.z / 1.; if (tc < t + .1) {
        vec2 s = (p0 + r * candle.z).xy - candle.xy; s.x += .004 * sin(uCam.w * 9. + sd) * smoothstep(-.02, .03, s.y);
        float stick = step(abs(s.x), .012) * step(-.17, s.y) * step(s.y, -.02); c = mix(c, vec3(.5, .33, .16), stick);
        float fl = length(s * vec2(2.3, 1.)); c += vec3(11., 6.5, 2.2) * smoothstep(.036, .008, fl) * flick + vec3(.55, .22, .05) * exp(-dot(s, s) * 45.) * flick;
      }
      return c;
    }
    /* Leaded panes: 1 on the lead. Also which pane, for the unevenness of old glass. */
    float leads(vec2 p, float kind, out vec2 cell, out vec2 in_) {
      p += (texture(uNoise, p * .7).rg - .5) * .030 + (texture(uNoise, p * 2.3).ba - .5) * .005; // lead is soft: no line is ruled
      vec2 g = kind > .5 ? vec2(p.x * 1.35 + p.y, -p.x * 1.35 + p.y) / .2 : p / vec2(.15, .2);
      cell = floor(g); in_ = fract(g) - .5;
      vec2 e = .5 - abs(in_), w = fwidth(g) + 1e-4, k = kind > .5 ? vec2(.045) : vec2(.045, .035);
      vec2 l = 1. - smoothstep(k - w * .5, k + w * .5, e);
      return max(l.x, l.y);
    }

    void main() {
      clipMirror(vP);
      if (vGone > 0. && vGone > hash12(gl_FragCoord.xy)) discard;
      int m = int(vC.a + .5); vec3 V = normalize(uCam.xyz - vP);
      vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N; // thin things are seen from either side
      if (m == 6) { float f = .92 + .08 * sin(uCam.w * 13. + vP.x * 7.) * sin(uCam.w * 7.7 + vP.z * 3.); o = vec4(vC.rgb * f, 1.); return; }
      if (m == 13) { // a far window: warm, with glazing bars
        float bars = mix(1., .25, step(.8, fract(vU.x * 5.))) * mix(1., .25, step(.82, fract(vU.y * 3.3)));
        o = vec4(vC.rgb * (.6 + .8 * texture(uNoise, vP.xy * .6).g) * bars, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return; }
      if (m == 15) { float r = length(vU), a = atan(vU.y, vU.x);
        float tracery = max(1. - smoothstep(.05, .08, abs(fract(a * 1.9099) - .5) * r), max(1. - smoothstep(.03, .05, abs(r - .42)), 1. - smoothstep(.03, .05, abs(r - .8 - .07 * cos(a * 12.)))));
        o = vec4(vC.rgb * (2.7 - r) * (1. - .92 * tracery) * (.7 + .5 * hash12(floor(vec2(a * 1.9, r * 3.)))), 1.); return; }
      if (m == 4 || m == 12) {
        float hw = vX.x, hh = vX.y, sd = vX.z, kind = mod(vX.w, 10.); bool folk = vX.w < 9.5;
        vec2 cell, in_; float lead = leads(vU, kind, cell, in_);
        vec2 wob = vec2(hash12(cell + sd), hash12(cell + sd + 5.)) - .5;
        float fres = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 refl = skyBase(reflect(-V, normalize(N + vec3(wob.x, wob.y, wob.x) * .16))) * (.35 + 2.2 * fres);
        if (m == 12) {
          vec3 c = vC.rgb * .4 + refl * .45 * (.5 + hash12(cell + sd + 9.));
          c = mix(c, vec3(.004, .004, .006), lead);
          o = vec4(c, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return;
        }
        vec3 T = normalize(cross(vec3(0., 1., 0.), N)), ray = -V;
        vec3 rl = vec3(dot(ray, T), ray.y, -dot(ray, N));
        rl.x /= 1. + 1.5 * abs(rl.x) / max(rl.z, .1); // looked at along the wall the room still shows who is in it
        rl.xy += wob * .12 + in_ * .07; // uneven glass
        vec3 c = room(vU, rl, hw, hh, sd, folk);
        float grime = texture(uNoise, vU * .8 + sd * .37).g, edge = smoothstep(.0, .1, min(hw - abs(vU.x), hh - abs(vU.y)));
        // every pane its own thickness and tint, the light dying away from where it burns, dirt in the corners
        float thick = hash12(cell + sd + 2.), tint = hash12(cell + sd + 11.);
        c *= (.30 + 1.15 * thick * thick + .25 * thick) * mix(vec3(1.10, .86, .62), vec3(.92, 1.0, .86), tint);
        vec2 from = (vU - vec2((hash12(vec2(sd, 1.)) - .5) * hw, -hh * .45)) / vec2(hw, hh);
        c *= (.34 + .96 * exp(-dot(from, from) * .9)) * (.55 + .9 * texture(uNoise, vU * .55 + sd * .11).r);
        float corner = smoothstep(.34, .68, length(in_) + (grime - .5) * .25);
        c *= mix(vec3(1.), vec3(.40, .30, .20), corner * .8) * mix(vec3(1.), vec3(.72, .58, .40), smoothstep(.45, .75, grime)) * (.45 + .55 * edge);
        c += vec3(.016, .007, .002) * grime; // the glow that hangs in wet horn-yellow glass
        c *= 1.5;
        c = mix(c, vec3(.010, .006, .005), lead * .96) + refl * fres * .3 + uHorizon.rgb * .16 * (1. - lead) * smoothstep(-.3, .9, (vU.x + vU.y * 1.6) / (hw + hh) + (grime - .5) * .8);
        // drops running down the glass
        float col_ = floor(vU.x * 60.), run = fract(vU.y * 1.3 + uCam.w * (.05 + .08 * hash12(vec2(col_, sd))) + hash12(vec2(col_, sd + 1.)) * 7.);
        c += vec3(.12, .10, .09) * step(.83, hash12(vec2(col_, sd + 4.))) * smoothstep(.12, .0, run) * (1. - lead) * smoothstep(.4, .15, abs(fract(vU.x * 60.) - .5));
        o = vec4(c, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return;
      }

      Surf s; s.P = vP; s.albedo = vC.rgb; s.rough = .7; s.f0 = .03; s.ao = vX.w; s.rim = 0.;
      float big = texture(uNoise, vec2(vP.x + vP.z, vP.y) * .11).r, run = texture(uNoise, vec2((vP.x + vP.z) * 1.7, vP.y * .16)).g;
      if (m == 0) { // lime plaster over wattle: cracked, patched, streaked by years of rain
        vec4 t = texture(uPlaster, vU / 1.7); s.N = bump(N, t, 1.0);
        float patch_ = smoothstep(.52, .56, texture(uNoise, vU * .13 + .27).b);
        s.albedo *= (.45 + 1.1 * t.a) * mix(.35, 1., smoothstep(.1, .7, t.b)) * mix(1., .62, patch_) * (.55 + .9 * big);
        s.albedo *= mix(1., .78, smoothstep(.52, .78, run) * smoothstep(.3, .6, big)) * mix(.45, 1., smoothstep(0., .9, vP.y + big * .5));
        // damp: broad dark patches with ragged edges, climbing from the ground and spreading under the eaves
        float soak = texture(uNoise, vec2((vP.x + vP.z) * .058, vP.y * .083) + .63).r * .75 + texture(uNoise, vec2(vP.x + vP.z, vP.y) * .31).g * .25;
        float damp = smoothstep(.47, .60, soak + .10 * smoothstep(1.6, .2, vP.y));
        s.albedo *= mix(vec3(1.), vec3(.42, .46, .46), damp);
        s.rough = mix(.62, .36, damp);
      } else if (m == 1 || m == 11 || m == 8) { // oak: grain, splits, wet sheen
        vec2 uv = m == 8 ? vec2(vU.y, vU.x) : vU;
        vec4 t = texture(uWood, uv / vec2(1.6, .55) + floor(vC.r * 90.) * .137); s.N = bump(N, m == 8 ? vec4(t.g, t.r, t.b, t.a) : t, 1.1);
        s.albedo *= (.3 + 1.45 * t.a) * mix(.25, 1., t.b) * (.6 + .8 * big);
        s.rough = .34 + .3 * t.a; s.f0 = .035;
        if (m == 8) { float stave = abs(fract(vU.x * 9.) - .5); s.albedo *= mix(.3, 1., smoothstep(.5, .43, stave)) * (.7 + .6 * hash12(vec2(floor(vU.x * 9.), 3.))); }
      } else if (m == 2) { // slate
        vec4 t = texture(uStone, vU * .9 + floor(vC.b * 700.) * .31); s.N = bump(N, t, .5);
        s.albedo *= .55 + .9 * t.a; s.rough = .16 + .3 * big; s.f0 = .06;
        s.albedo = mix(s.albedo, vec3(.016, .025, .012), smoothstep(.62, .75, texture(uNoise, vP.xz * .45).a) * .7);
      } else if (m == 5 || m == 3) { // old stone
        vec2 uv = m == 3 ? vP.xz : vU;
        vec4 t = texture(uStone, uv / 1.25);
        s.N = m == 3 ? normalize(N + vec3(t.r - .5, 0., t.g - .5) * .9) : bump(N, t, 1.2);
        float mortar = m == 3 ? 1. : mix(.28, 1., smoothstep(.12, .42, t.b));
        s.albedo *= (.4 + 1.2 * t.a) * mortar * (.6 + .8 * big);
        s.rough = m == 3 ? .2 : .42; s.f0 = .035;
        if (m == 3) s.albedo *= .7;
      } else if (m == 7) { float n = texture(uNoise, vec2(vP.x + vP.z, vP.y) * 2.3).g; s.albedo *= .6 + n; s.albedo = mix(s.albedo, vec3(.05, .018, .006), smoothstep(.55, .75, n) * .6); s.rough = .32; s.f0 = .22; }
      else if (m == 9) { float weave = .85 + .3 * texture(uNoise, vU * 3.7).a; s.albedo *= weave * (.55 + .9 * texture(uNoise, vU * .9).r); s.rough = .8; }
      else if (m == 14) { s.albedo *= .55 + .9 * texture(uNoise, vec2(vP.x * 2., vP.y * 1.3)).r; s.rough = .9; s.f0 = .008; s.rim = .035; }
      else if (m == 10) { // the painted sign: a red hound in a ring on old ochre
        vec2 p = vU - vec2(0., -.01); float r = length(p);
        float ring = smoothstep(.022, .012, abs(r - .215));
        float dog = min(min(length((p - vec2(-.02, -.01)) * vec2(1., 1.9)) - .12, seg(p, vec2(.06, .0), vec2(.13, .09)) - .032), seg(p, vec2(.13, .09), vec2(.175, .065)) - .02);
        dog = min(dog, min(seg(p, vec2(-.08, -.03), vec2(-.12, -.14)) - .017, seg(p, vec2(.04, -.04), vec2(.09, -.14)) - .017));
        dog = min(dog, min(seg(p, vec2(-.12, .01), vec2(-.17, .1)) - .014, seg(p, vec2(.11, .11), vec2(.10, .165)) - .012));
        float paint = max(ring, 1. - smoothstep(-.004, .004, dog));
        float wear = texture(uNoise, vU * 2.3).b; s.albedo = mix(vC.rgb * (.6 + .9 * wear), vec3(.028, .006, .004), paint * smoothstep(.28, .5, wear)); s.rough = .3;
      }
      if (m != 0 && m != 1 && m != 11 && m != 8 && m != 2 && m != 5 && m != 3) s.N = N;
      // wetness: everything out in the rain darkens and takes a sheen, most on what faces up
      float wet = uWet.x * (.45 + .55 * max(s.N.y, 0.));
      s.rough = mix(s.rough, s.rough * .6, wet * max(N.y, 0.));
      s.f0 = mix(s.f0, .05, wet * .5);
      s.ao *= .5 + .5 * smoothstep(0., 1.3, vP.y);
      s.f0 *= smoothstep(.02, .3, dot(s.N, V)); if (dot(s.N, V) < .2) s.rough = max(s.rough, .5);
      vec3 c = shade(s);
      // the edge of things catches the cold sky
      float e = m == 14 ? 0. : pow(1. - max(dot(s.N, V), 0.), 4.); c += skyBase(reflect(-V, s.N)) * e * wet * .10 * s.ao; // not on people: it made them glow round the edge
      o = vec4(c, 1.);
    }`;

  const GROUND_VS = () => `${L.FRAME} layout(location=0) in vec3 aP; out vec3 vP; void main() { vP = aP; gl_Position = uViewProj * vec4(aP, 1.); }`;
  const GROUND_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform sampler2D uCobble, uReflect;
    in vec3 vP; out vec4 o;
    const float TILE = 2.3, DEEP = .04;
    float centre(float z) { float k = min(z - ${BEND_AT.toFixed(1)}, 0.); return k * k * ${BEND.toFixed(4)}; }
    /* The mirror picture, pushed by the lean of the stone and drawn out up and down into long streaks. */
    vec3 mirrored(vec2 uv, vec2 push, float rough, float len) {
      uv += push;
      vec3 c = vec3(0.); float w = 0.;
      float jit = hash12(gl_FragCoord.xy) - .5;
      int reach = uMoonCol.w > .5 ? 5 : 3;
      for (int i = -reach; i <= reach; i++) {
        float f = (float(i) + jit * .8) / float(reach), k = 1. - abs(f) * .72;
        c += textureLod(uReflect, uv + vec2(f * len * .05, f * len), rough * 6.5 + abs(f) * len * 14.).rgb * k; w += k;
      }
      return c / w;
    }
    void main() {
      clipMirror(vP);
      vec3 toEye = uCam.xyz - vP; float dist = length(toEye); vec3 V = toEye / dist;
      float rel = vP.x - centre(vP.z);
      // where the stones are: walk the ray down into the height of them
      vec2 uv = vec2(rel, vP.z) / TILE; vec2 gx = dFdx(uv), gy = dFdy(uv);
      int steps = uMoonCol.w > .5 ? 10 : 4;
      vec2 step_ = -V.xz / max(V.y, .16) * DEEP / TILE / float(steps);
      float lay = 1., dl = 1. / float(steps); float hPrev = 1.;
      vec2 at = uv; float h = textureGrad(uCobble, at, gx, gy).b;
      if (dist < 16.) {
        for (int i = 0; i < 10; i++) {
          if (i >= steps || h >= lay) break;
          hPrev = h; at += step_; lay -= dl; h = textureGrad(uCobble, at, gx, gy).b;
        }
        float after = h - lay, before = hPrev - (lay + dl); at -= step_ * clamp(after / max(after - before, 1e-4), 0., 1.);
      }
      vec4 t = textureGrad(uCobble, at, gx, gy); h = t.b;
      vec2 w = at * TILE; w.x += centre(vP.z); // where the point really is
      // water: a level that rises and falls with the lie of the street, so puddles have broken shores
      float lie = texture(uNoise, w * .052 + .11).r * .62 + texture(uNoise, w * .17 + .4).g * .38;
      float rut = exp(-pow((abs(rel - .1) - .95) / .26, 2.));
      float gut = smoothstep(.2, .1, abs(rel + 1.78 + .06 * sin(vP.z * 1.3)));
      float level = smoothstep(.38, .57, lie + rut * .09) * .80 + .36;
      level = max(level, gut * 1.3);
      level *= uWet.x;
      float water = smoothstep(-.015, .035, level - h);
      vec2 slope = (t.rg - .5) * .50;
      float grit = texture(uNoise, w * 2.9).a, fine = texture(uNoise, w * 8.3).b;
      slope += vec2(fine - .5, grit - .5) * .22;
      slope *= (1. - water);
      slope.x += gut * (rel + 1.78) * -.6 * (1. - water);
      // rings where drops land, two sizes of them
      vec2 ripple = vec2(0.);
      for (int k = 0; k < 2; k++) {
        vec2 g = w * (k == 0 ? 3.4 : 5.6) + float(k) * 17.3; vec2 cid = floor(g);
        for (int j = 0; j < 4; j++) {
          vec2 cc = cid + vec2(j & 1, j >> 1) - step(fract(g), vec2(.5));
          float ph = fract(uCam.w * (1.3 + .5 * hash12(cc + 3.)) + hash12(cc));
          vec2 d = g - cc - .25 - .5 * vec2(hash12(cc + 7.), hash12(cc + 13.)); float r = length(d), q = (r - ph * .55) * 24.;
          ripple += d / max(r, .01) * sin(clamp(q, -3.14, 3.14)) * (1. - ph) * (1. - ph) * step(.3, hash12(cc + floor(uCam.w * 1.3 + hash12(cc))));
        }
      }
      ripple *= uWet.y * smoothstep(14., 4., dist);
      // wind over the standing water, and the run of it in the gutter
      vec2 wind = vec2(texture(uNoise, w * .9 + uCam.w * vec2(.02, .05)).r, texture(uNoise, w * .9 + .5 - uCam.w * vec2(.04, .01)).g) - .5;
      vec2 flow = vec2(texture(uNoise, vec2(w.x * 3., w.y * .8 - uCam.w * .5)).r - .5, 0.) * gut;
      slope += (ripple * .085 + wind * .016 + flow * .22) * water;
      slope += ripple * .03 * (1. - water);

      Surf s; s.P = vec3(vP.x, 0., vP.z); s.P.xz += (vec2(texture(uNoise, w * .31).g, texture(uNoise, w * .29 + .5).b) - .5) * .9 + (h - .5) * .12; s.N = normalize(vec3(slope.x, 1., slope.y));
      float tone = t.a, worn = smoothstep(.55, 1., h);
      vec3 stone = mix(vec3(.024, .023, .030), vec3(.070, .054, .048), smoothstep(.25, .85, tone)) * (.55 + .9 * grit) * (.75 + .5 * fine);
      vec3 mud = vec3(.028, .022, .018) * (.6 + fine);
      s.albedo = mix(mud, stone, smoothstep(.06, .32, h));
      s.albedo = mix(s.albedo, s.albedo * .35, water);
      s.rough = mix(max(.24, mix(.44, .28, worn * (.5 + .5 * tone)) + .14 * grit - .06), .22, water); // a truer mirror than this comes from the mirror picture
      s.f0 = mix(.005, .011, water);
      s.ao = mix(mix(.5, 1., smoothstep(0., .6, h)), 1., water); s.rim = 0.;
      // under the walls it is darker
      s.ao *= mix(1., .45, smoothstep(1.9, 2.8, abs(rel)));
      vec3 c = shade(s);
      if (uMoonDir.w < .5) {
        float nv = max(dot(s.N, V), 0.);
        float fres = .022 + .978 * pow(1. - nv, 5.);
        float joint = smoothstep(.05, .3, h);
        float film = uWet.x * mix(mix(.75, 1., 1. - joint), 1., water) * mix(.55 + .7 * tone, 1., water);
        // flat water mirrors truly; a wet stone throws the picture about
        vec2 push = mix(slope * vec2(.040, .075), slope * vec2(.016, .028), water);
        float len = mix(.04 + .07 * (1. - worn), .012, water) + .025 * smoothstep(2., 12., dist);
        vec3 r = mirrored(gl_FragCoord.xy * uRes.zw, push, s.rough * mix(.75, .12, water), len);
        float amount = clamp(mix(fres * 2.1 + .055, fres * 2.4 + .14, water), 0., .92);
        r *= 1. + 2.6 * clamp((r.r - r.b) * 2., 0., 1.); // lamp and window light carries further on the wet than the eye expects
        r *= mix(.72, 1., clamp((r.r - r.b) * 6. + .2, 0., 1.)); // and the sky less than it would
        c += r * amount * film * mix(1., .6, smoothstep(2.1, 2.9, abs(rel)));
      }
      o = vec4(c, 1.);
    }`;

  // ---- Baked surfaces: rg lean, b height (0 sunk), a tone. All repeat. ---------------------------
  const BAKE_HEAD = `in vec2 vUV; out vec4 o;
    vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float vn(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(h2(mod(i, per)).x, h2(mod(i + vec2(1, 0), per)).x, f.x), mix(h2(mod(i + vec2(0, 1), per)).x, h2(mod(i + vec2(1, 1), per)).x, f.x), f.y); }
    float fbm(vec2 uv, vec2 per) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(uv * per, per); per *= 2.; a *= .5; } return s; }
    /* nearest and second nearest of scattered points: x border distance, y distance to own, zw the cell */
    vec4 cells(vec2 g, vec2 per, float jit) { vec2 i = floor(g), f = fract(g); float a = 9., b = 9.; vec2 id = vec2(0.);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 k = vec2(x, y), c = mod(i + k, per), r = k + .5 + (h2(c) - .5) * jit - f; float d = length(r); if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d; }
      return vec4(b - a, a, id); }`;
  const bakeOf = (height, tone, strength) => `${BAKE_HEAD}
    float H(vec2 uv) { ${height} }
    void main() {
      float e = 1.5 / 1024., h = H(vUV), dx = H(vUV + vec2(e, 0.)) - H(vUV - vec2(e, 0.)), dy = H(vUV + vec2(0., e)) - H(vUV - vec2(0., e));
      float tone; { vec2 uv = vUV; ${tone} }
      o = vec4(clamp(.5 - vec2(dx, dy) * ${strength}, 0., 1.), h, tone);
    }`;
  /* Cobbles: twenty-two courses to the tile, each stone domed, tilted, pitted and worn on top. */
  const COBBLE = bakeOf(
    `vec2 wp = uv + (vec2(fbm(uv, vec2(7.)), fbm(uv + .37, vec2(7.))) - .5) * .045;
     vec4 c = cells(wp * vec2(18., 22.), vec2(18., 22.), .72); vec2 id = c.zw, r = h2(id + 3.);
     float edge = smoothstep(.01, .18 + .08 * r.x, c.x - .012);
     float dome = pow(edge, .45) * (.66 + .22 * r.y) + .06 * (1. - c.y);
     dome += (fbm(uv, vec2(48.)) - .5) * .28 + (fbm(uv, vec2(130.)) - .5) * .10;
     float tilt = dot(fract(wp * vec2(18., 22.)) - .5, (h2(id + 9.) - .5)) * .22;
     float grit = fbm(uv, vec2(90.)) * .2;
     return clamp(mix(.15 + grit * .9, dome + tilt, smoothstep(.0, .1, edge)), 0., 1.);`,
    `vec2 wp = uv + (vec2(fbm(uv, vec2(7.)), fbm(uv + .37, vec2(7.))) - .5) * .045;
     vec4 c = cells(wp * vec2(18., 22.), vec2(18., 22.), .72); tone = clamp(h2(c.zw + 5.).x * .8 + (fbm(uv, vec2(24.)) - .5) * .7 + .1, 0., 1.);`, '1.5');
  const PLASTER = bakeOf(
    `float n = fbm(uv, vec2(5.)), m = fbm(uv + .5, vec2(19.));
     vec4 c = cells((uv + (vec2(n, m) - .5) * .12) * 5., vec2(5.), .9);
     float crack = smoothstep(.0, .035, c.x + (fbm(uv, vec2(40.)) - .5) * .05);
     crack = max(crack, smoothstep(.5, .42, fbm(uv + .2, vec2(3.))));
     return clamp(.45 + n * .45 + m * .3 + fbm(uv, vec2(70.)) * .12 - .2, 0., 1.) * mix(.65, 1., crack);`,
    `tone = clamp(.5 + (fbm(uv, vec2(3.)) - .5) * 1.5 + (fbm(uv + .3, vec2(30.)) - .5) * .7, 0., 1.);`, '1.7');
  const WOOD = bakeOf(
    `float warp = fbm(uv, vec2(3., 4.));
     float g = fbm(vec2(uv.x, uv.y + warp * .22), vec2(3., 22.));
     float grain = abs(fract(g * 7.) - .5) * 2.;
     float split_ = smoothstep(.62, .68, fbm(vec2(uv.x, uv.y + warp * .1), vec2(4., 34.)));
     vec2 p = uv * vec2(6., 3.); vec2 i = floor(p); vec2 q = fract(p) - .25 - .5 * h2(i + 4.);
     float knot = h2(i).x > .72 ? smoothstep(.05, .11, length(q * vec2(.6, 1.))) : 1.;
     return clamp((.55 + grain * .22 + g * .3) * mix(1., .18, split_) * mix(.4, 1., knot), 0., 1.);`,
    `tone = clamp(fbm(vec2(uv.x, uv.y + fbm(uv, vec2(3., 4.)) * .2), vec2(4., 48.)) * 1.3 - .15 + (fbm(uv, vec2(9.)) - .5) * .5, 0., 1.);`, '1.3');
  /* Stone laid in courses, the blocks uneven and their faces pocked. */
  const STONE = bakeOf(
    `vec2 wp = uv + (vec2(fbm(uv, vec2(9.)), fbm(uv + .3, vec2(9.))) - .5) * .035;
     float row = floor(wp.y * 6.), x = wp.x * 3. + h2(vec2(mod(row, 6.), 2.)).x;
     vec2 q = vec2(fract(x), fract(wp.y * 6.)) - .5;
     float e = min((.5 - abs(q.x)) * 2., .5 - abs(q.y));
     float face = smoothstep(.02, .17, e + (fbm(uv, vec2(30.)) - .5) * .12);
     return clamp(face * (.5 + .5 * fbm(uv, vec2(12.)) + (fbm(uv, vec2(60.)) - .5) * .4) + (fbm(uv, vec2(90.)) - .5) * .06, 0., 1.);`,
    `float row = floor(uv.y * 6.), x = uv.x * 3. + h2(vec2(mod(row, 6.), 2.)).x;
     tone = clamp(h2(vec2(mod(floor(x), 3.), mod(row, 6.)) + 7.).x * .55 + fbm(uv, vec2(14.)) * .9 - .25, 0., 1.);`, '1.6');

  // ---- Sky: moon with a face, torn clouds -------------------------------------------------------
  const SKY_VS = 'out vec2 vUV; void main() { vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUV * 2. - 1., .999999, 1.); }';
  const SKY_FS = () => `${L.FRAME} ${L.NOISE} ${L.SKY}
    uniform sampler2D uNoise; in vec2 vUV; out vec4 o;
    float fbm(vec2 p) { float a = .55, s = 0.; for (int i = 0; i < 4; i++) { vec4 t = texture(uNoise, p); s += a * (i == 0 ? t.r : i == 1 ? t.g : i == 2 ? t.b : t.a); p = p * 2.13 + .17; a *= .5; } return s / 1.03; }
    void main() {
      vec4 q = uInvViewProj * vec4(vUV * 2. - 1., .5, 1.); vec3 d = normalize(q.xyz / q.w - uCam.xyz);
      vec3 c = skyBase(d), m = uMoonDir.xyz;
      float a = max(dot(d, m), 0.);
      vec2 p = d.xz / (max(d.y, 0.) + .2); p.y *= 1.5;
      vec2 wind = uCam.w * vec2(.0021, .0006);
      vec2 warp = vec2(fbm(p * .23 + wind), fbm(p * .23 + .41 + wind * 1.4)) - .5;
      float n = fbm(p * .15 + warp * .34 + wind);
      float torn = fbm(p * .52 + warp * .8 + wind * 2.6);
      float cover = smoothstep(.44, .70, n + (torn - .5) * .65) * smoothstep(-.02, .14, d.y);
      float thick = smoothstep(.50, .78, n + (torn - .5) * .3);
      // the moon
      vec3 rx = normalize(cross(m, vec3(0., 1., 0.))), ry = cross(rx, m); vec2 md = vec2(dot(d - m, rx), dot(d - m, ry)) / .044; float r = length(md);
      float aa = max(fwidth(r), .01), disc = (1. - smoothstep(1. - aa, 1. + aa, r)) * step(0., dot(d, m));
      // the seas: the old face in the moon, each with a ragged shore
      vec2 mw = md + (vec2(texture(uNoise, md * .31).r, texture(uNoise, md * .31 + .5).g) - .5) * .50 + (vec2(texture(uNoise, md * 1.1).b, texture(uNoise, md * 1.1 + .5).a) - .5) * .22;
      float mare = 0.;
      for (int i = 0; i < 6; i++) {
        vec4 at = i == 0 ? vec4(-.36, .42, .30, .24) : i == 1 ? vec4(.14, .40, .22, .19) : i == 2 ? vec4(.36, .08, .24, .22)
          : i == 3 ? vec4(-.52, -.04, .22, .42) : i == 4 ? vec4(-.12, -.30, .24, .19) : vec4(.56, .38, .12, .15);
        mare = max(mare, 1. - smoothstep(.55, 1.30, length((mw - at.xy) / at.zw)));
      }
      mare = max(mare, smoothstep(.52, .70, fbm(md * .23 + .62)) * .55);
      float crater = smoothstep(.55, .75, texture(uNoise, md * .46 + .2).a);
      float limb = sqrt(max(0., 1. - r * r));
      float ray = 1. - smoothstep(.04, .30, length(md - vec2(.06, -.66)));
      vec3 moon = vec3(.97, 1.04, 1.13) * (.74 + .26 * limb) * mix(vec3(1.), vec3(.48, .53, .62), mare) * (.90 + .26 * texture(uNoise, md * .9).b - .12 * crater + .25 * ray);
      c = mix(c * .72, moon * 1.08, disc);
      c += vec3(.22, .31, .45) * (exp(-max(r - 1., 0.) * 2.6) * .26 + exp(-max(r - 1., 0.) * .55) * .16 + pow(a, 60.) * .08) * (1. - disc) * step(0., dot(d, m));
      // clouds: dark bellies, edges lit where they pass near the moon
      vec3 belly = uZenith.rgb * .55 + uHorizon.rgb * .08;
      float near_ = pow(a, 14.), edge = 1. - thick;
      vec3 cloud = belly * (.7 + .6 * torn) + uMoonCol.rgb * (near_ * edge * .85 + edge * edge * .045 + .008);
      c = mix(c, cloud, cover * mix(.93, .3, disc));
      // one long thin cloud drawn across the lower part of the moon
      float bx = md.x + uCam.w * .012, tear = texture(uNoise, vec2(bx * .11, md.y * .55) + .3).g;
      float band = 1. - smoothstep(.05, .30, abs(md.y + .34 - md.x * .11 + (tear - .5) * .75 + (texture(uNoise, vec2(bx * .27, md.y * .9)).b - .5) * .3));
      band *= (1. - smoothstep(2.0, 4.6, abs(md.x - .4))) * (.45 + .75 * tear) * step(0., dot(d, m));
      c = mix(c, belly * 1.25 + uMoonCol.rgb * .05 + vec3(.12, .15, .20) * exp(-abs(md.y + .2) * 2.2) * exp(-md.x * md.x * .3), clamp(band, 0., 1.) * .82);
      // smoke of many fires low over the town
      c = mix(c, uFogCol.rgb * .9, smoothstep(.16, .0, d.y) * .5);
      o = vec4(c, 1.);
    }`;

  // ---- Rain, drops off the eaves, splashes and smoke --------------------------------------------
  const LAMPLIGHT = `vec3 lampsOn(vec3 p) { vec3 l = vec3(0.); for (int n = 0; n < int(uWet.z); n++) { vec3 t = uLampPos[n].xyz - p; float r2 = dot(t, t), R = uLampPos[n].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.); l += uLampCol[n].rgb * (w * w / (r2 + .6)); } return l; }`;
  const RAIN_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT}
    out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float i = float(gl_InstanceID);
      vec3 h = vec3(hash12(vec2(i, 1.)), hash12(vec2(i, 2.)), hash12(vec2(i, 3.))), size = vec3(14., 8., 20.);
      vec3 p = h * size; p.y -= uCam.w * (8.0 + 3.5 * h.x); p.x += uCam.w * .55;
      vec3 mid = uCam.xyz + vec3(0., 1., -6.);
      p = mod(p - mid + size * .5, size) - size * .5 + mid;
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 fall = normalize(vec3(.075 + .02 * h.z, -1., .03)), across = normalize(cross(fall, p - uCam.xyz));
      float d = length(p - uCam.xyz);
      // near drops are seen as longer strokes than far ones
      float len = (.09 + .18 * h.y) * mix(1.3, .5, smoothstep(2., 13., d));
      float thin = .0019 + .00022 * d, wide = max(thin, d * 1.1 * uRes.w); // never thinner than a pixel, or it breaks into dots
      vec3 v = p + fall * (k.y - .5) * len + across * (k.x - .5) * wide;
      vec3 lit = lampsOn(p); vK = k;
      vC = uHorizon.rgb * .20 + uMoonCol.rgb * .02 + lit * 1.7;
      vA = (.08 + .15 * h.z * h.z) * (.45 + .55 * clamp(dot(lit, vec3(.9)), 0., 1.)) * smoothstep(.9, 3.5, d) * (1. - .5 * smoothstep(9., 16., d)) * uWet.y * step(0., v.y) * sqrt(thin / wide);
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const RAIN_FS = 'in float vA; in vec2 vK; in vec3 vC; out vec4 o; void main() { float a = vA * sin(3.14159 * vK.y) * (1. - abs(vK.x * 2. - 1.) * .6); o = vec4(vC * a, a * .2); }';
  const DRIP_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT}
    layout(location=0) in vec4 aD; out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float T = .75 + .9 * fract(aD.w * 7.13), t = fract(uCam.w / T + aD.w) * T, fall = 4.9 * max(t - .18, 0.) * max(t - .18, 0.);
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 p = aD.xyz; p.y = max(p.y - fall, .01);
      float len = .025 + min(fall * .09, .2);
      vec3 across = normalize(cross(vec3(0., 1., 0.), p - uCam.xyz));
      vec3 v = p + vec3(0., (k.y - .5) * len, 0.) + across * (k.x - .5) * .008;
      vC = uHorizon.rgb * .9 + uMoonCol.rgb * .1 + lampsOn(p) * 1.3; vK = k; vA = .55 * step(fall, aD.y) * uWet.y * smoothstep(.8, 2.6, length(p - uCam.xyz));
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const SPLASH_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT}
    out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float i = float(gl_InstanceID), T = .26 + .2 * hash12(vec2(i, 9.)), n = floor(uCam.w / T + hash12(vec2(i, 4.))), ph = fract(uCam.w / T + hash12(vec2(i, 4.)));
      vec2 h = vec2(hash12(vec2(i, n)), hash12(vec2(n, i + 7.)));
      vec3 p = vec3(uCam.x + (h.x - .5) * 6.5, .0, uCam.z - 1. - h.y * h.y * 9.);
      // two in three fall where a lamp will show them
      int lampsN = int(uWet.z);
      if (lampsN > 0 && gl_InstanceID % 3 > 0) { vec4 at = uLampPos[(gl_InstanceID / 3) % lampsN]; p.xz = at.xz + (h - .5) * vec2(2.6, 2.6); }
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 across = normalize(cross(vec3(0., 1., 0.), p - uCam.xyz));
      float wide = .012 + .032 * ph, up = .026 * sin(3.14159 * min(ph * 1.3, 1.));
      vec3 v = p + across * (k.x - .5) * wide + vec3(0., k.y * up, 0.);
      vC = uHorizon.rgb * 1.4 + uMoonCol.rgb * .15 + lampsOn(p + vec3(0., .1, 0.)) * 2.0; vK = k; vA = .11 * (1. - ph) * uWet.y;
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const SPLASH_FS = `in float vA; in vec2 vK; in vec3 vC; out vec4 o;
    float dot_(vec2 at, float r) { return smoothstep(r, r * .25, length((vK * vec2(2., 1.) - at) * vec2(1., 1.5))); }
    // a spark where a drop breaks: a bright point and two flung specks
    void main() { float a = vA * min(1., dot_(vec2(1., .22), .30) + .7 * dot_(vec2(.42, .55), .17) + .7 * dot_(vec2(1.55, .68), .15)); o = vec4(vC * a, a * .2); }`;
  const FUME_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT}
    layout(location=0) in vec4 aF; uniform float uPuffs; out float vA; out vec2 vK; out vec3 vC; out float vS;
    void main() {
      float i = float(gl_VertexID / 6), ph = fract(uCam.w * (aF.w > .5 ? .09 : .035) + i / uPuffs + hash12(aF.xz));
      int c = gl_VertexID % 6; vec2 k = vec2(c == 1 || c == 2 || c == 4 ? 1. : 0., c == 2 || c == 4 || c == 5 ? 1. : 0.);
      vec3 p = aF.xyz; float size, a;
      if (aF.w > .5) { p += vec3(ph * ph * 2.2 + .15 * sin(ph * 9. + i), ph * 3.2, ph * .5); size = .25 + ph * 1.5; a = .30 * smoothstep(0., .15, ph) * (1. - ph); }
      else { p += vec3(sin(ph * 6.28 + i * 2.) * .5, .18 + ph * .35, cos(ph * 6.28 + i) * .7); size = 1.3 + ph * .8; a = .085 * sin(3.14159 * ph); }
      vec3 to = normalize(uCam.xyz - p), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt);
      vec3 v = p + rt * (k.x - .5) * size * (aF.w > .5 ? 1. : 1.8) + up * (k.y - .5) * size * (aF.w > .5 ? 1. : .55);
      vC = uFogCol.rgb * (aF.w > .5 ? 1.25 : 1.0) + lampsOn(p) * .07; vK = k; vA = a * uWet.x * smoothstep(1.5, 4., length(uCam.xyz - p)); vS = i + aF.x;
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const FUME_FS = `uniform sampler2D uNoise; in float vA; in vec2 vK; in vec3 vC; in float vS; out vec4 o;
    void main() { float r = length(vK * 2. - 1.), n = texture(uNoise, vK * .33 + vS * .137).r + texture(uNoise, vK * .9 - vS * .21).g * .5; float a = vA * smoothstep(1., .15, r) * smoothstep(.45, 1.0, n); o = vec4(vC * a, a); }`;

  let gl = null, G = null, mesh = null, folkMesh = null, floorMesh = null, dripMesh = null, fumeMesh = null, tex = null, prog = null;
  const PUFFS = 14;

  function init(ctx) {
    G = ctx.G; gl = ctx.gl;
    const d = build();
    mesh = G.mesh({ attribs: [{ loc: 0, size: 3, data: d.p }, { loc: 1, size: 3, data: d.n }, { loc: 2, size: 4, data: d.c }, { loc: 3, size: 2, data: d.u }, { loc: 4, size: 4, data: d.x }, { loc: 5, size: 3, data: d.f }] });
    folkMesh = figures();
    floorMesh = G.mesh({ attribs: [{ loc: 0, size: 3, data: floor_() }] });
    dripMesh = G.mesh({ attribs: [{ loc: 1, size: 1, data: new Float32Array(4) }, { loc: 0, size: 4, data: new Float32Array(drips), divisor: 1 }] }); // four corners, one drop each
    // smoke at the chimneys, and mist lying in the far part of the lane
    const src = fumes.slice();
    for (const z of [-9, -14, -19, -25, -31]) src.push(center(z) + (z % 2 ? 1 : -1), 0.1, z, 0);
    const v = []; for (let i = 0; i < src.length; i += 4) for (let k = 0; k < PUFFS * 6; k++) v.push(src[i], src[i + 1], src[i + 2], src[i + 3]);
    fumeMesh = G.mesh({ attribs: [{ loc: 0, size: 4, data: new Float32Array(v) }] });
    prog = {
      lit: G.program('street', VS(), FS()), depth: G.program('street depth', VS(), L.DEPTH_FS), ground: G.program('street ground', GROUND_VS(), GROUND_FS()),
      sky: G.program('sky', SKY_VS, SKY_FS()), rain: G.program('rain', RAIN_VS(), RAIN_FS), drip: G.program('drips', DRIP_VS(), RAIN_FS),
      splash: G.program('splashes', SPLASH_VS(), SPLASH_FS), fume: G.program('smoke', FUME_VS(), FUME_FS),
    };
    tex = { cobble: G.bake(1024, 1024, COBBLE, 'cobble'), plaster: G.bake(512, 512, PLASTER, 'plaster'), wood: G.bake(512, 512, WOOD, 'wood'), stone: G.bake(512, 512, STONE, 'stone') };
    // the stones are seen at a glancing angle: sharpen them along the road
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) for (const k in tex) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
  }
  /* pass: 'shadow', 'mirror' or 'scene'. */
  function draw(pass, frame) {
    const p = pass === 'shadow' ? prog.depth : prog.lit; p.use();
    if (p.u.uHide) gl.uniform3fv(p.u.uHide, frame.focus);
    if (pass !== 'shadow') {
      G.bind(3, tex.plaster); G.bind(4, tex.wood); G.bind(5, tex.stone);
      gl.uniform1i(p.u.uPlaster, 3); gl.uniform1i(p.u.uWood, 4); gl.uniform1i(p.u.uStone, 5);
    }
    gl.disable(gl.CULL_FACE); mesh.draw(); folkMesh.draw(); gl.enable(gl.CULL_FACE);
    if (pass === 'scene') { // last, so that only the stones which show are shaded
      const g = prog.ground; g.use(); G.bind(6, tex.cobble); gl.uniform1i(g.u.uCobble, 6); gl.uniform1i(g.u.uReflect, 1);
      gl.disable(gl.CULL_FACE); floorMesh.draw(); gl.enable(gl.CULL_FACE);
    }
  }
  function drawSky() { prog.sky.use(); G.full(); }
  function drawRain(frame) {
    gl.bindVertexArray(null);
    prog.fume.use(); gl.uniform1f(prog.fume.u.uPuffs, PUFFS); fumeMesh.draw();
    prog.rain.use(); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, frame.quality.rain);
    prog.drip.use(); dripMesh.draw(drips.length / 4, gl.TRIANGLE_STRIP);
    prog.splash.use(); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, frame.quality.rain >> 2);
  }

  LOOK.street = {
    lamps, center, halfWidth, ground, collide, wall: wall_, farEnd: FAR_END,
    start: { x: -0.35, z: 0, heading: 0.42 },
    door: { x: -2.6, z: -5.2, facing: Math.PI / 2 }, carriage: { x: center(-27.5) + 0.7, z: -27.5 },
    init, draw, drawSky, drawRain, update() {},
  };
})(window);
