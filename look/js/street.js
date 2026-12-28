/* The world of the preview: one bend of a narrow lane at night in the rain. See LOOK.md, "The contract".
 * Everything is made here by code: the houses, the tavern with the room behind its windows, the things in the
 * street, the church and the town beyond, the people (their shapes baked by tools/street_bake.js), the baked
 * surface pictures, the wet cobbles, the rain and the sky. */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const { sub, cross, norm } = LOOK.gl.v;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  // ---- The lane: metres, y up, walking down it is toward -z. One bend to the right. --------------
  const BEND_AT = -14, BEND = 0.012;
  const PAVE = 4.6; // metres to one tile of the baked paving
  const LEFT = 3.5, RIGHT = 3.15; // from the middle of the lane to the house fronts
  const center = (z) => (z < BEND_AT ? (z - BEND_AT) * (z - BEND_AT) * BEND : 0);
  const halfWidth = () => 2.9; // beyond it lie the walls' own things
  const ground = () => 0;
  const FAR_END = -24.4; // he stops short of the carriage
  /* The raised walk on the right: its kerb, from the middle of the lane. It runs close under the tavern. */
  const kerb = (z) => (z > -2 ? 1.92 : z > -6 ? mix(1.92, 1.55, (-2 - z) / 4) : z > -10 ? mix(1.55, 2.75, (-6 - z) / 4) : 2.75);
  function wall_(x, z, r) {
    const zz = clamp(z, FAR_END, 7.5), c = center(zz);
    const right = zz > -6 && zz < 1.9 ? Math.min(1.95, kerb(zz) + 0.1) : zz > -10 && zz <= -6 ? mix(1.65, 2.8, (-6 - zz) / 4) : 2.8;
    return [clamp(x, c - 3.05 + r, c + right - r * 0.8), zz];
  }
  function collide(x, z, r) {
    let [xx, zz] = wall_(x, z, r);
    for (const w of walkers) {
      const dx = xx - w.x, dz = zz - w.z, d = Math.hypot(dx, dz), min = r + 0.3;
      if (d < min && d > 1e-4) [xx, zz] = wall_(w.x + (dx / d) * min, w.z + (dz / d) * min, r);
    }
    return [xx, zz];
  }

  // ---- The opening view, so that things can be stood where the concept picture has them -----------
  /* The eye and lens of the wide opening view (main.js, HERO): pixels of a 1672 x 941 picture. */
  const EYE = [0.46, 0.6, 2.44], YAW = -0.14, FOCAL = 1108.4, MIDDLE = 836, HORIZON = 565;
  /* The point d metres ahead of that eye that shows at pixel (sx, sy). */
  function at(sx, sy, d) {
    const k = ((sx - MIDDLE) / FOCAL) * d, s = Math.sin(YAW), c = Math.cos(YAW);
    return [EYE[0] + s * d + c * k, EYE[1] + ((HORIZON - sy) / FOCAL) * d, EYE[2] - c * d + s * k];
  }

  // ---- Lights and places that move --------------------------------------------------------------
  const lamps = [], drips = [], fumes = [], fills = [];
  const lamp = (x, y, z, col, strength, radius, flicker, halo) => lamps.push({ x, y, z, r: col[0] * strength, g: col[1] * strength, b: col[2] * strength, radius, flicker, halo });
  /* A light that is painted into the walls once, for places the sixteen live lamps cannot reach: no cost, no popping. */
  const fill = (x, y, z, col, strength, radius) => fills.push([x, y, z, col[0] * strength, col[1] * strength, col[2] * strength, radius]);

  // ---- Geometry ---------------------------------------------------------------------------------
  /* material: what the fragment program makes of a surface. lit: its colour is already the light that leaves it. */
  const MAT = { plaster: 0, timber: 1, slate: 2, flag: 3, room: 4, stone: 5, glow: 6, iron: 7, stave: 8, cloth: 9, sign: 10, plank: 11, glass: 12, dot: 13, rose: 15, lit: 16 };
  let out = null, seed = 7;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const span = (a, b) => a + (b - a) * rnd();
  const C = {
    plaster: [0.34, 0.32, 0.29], plaster2: [0.24, 0.23, 0.22], timber: [0.012, 0.009, 0.008], plank: [0.050, 0.030, 0.018],
    slate: [0.034, 0.037, 0.047], stone: [0.082, 0.072, 0.066], flag: [0.062, 0.060, 0.064], iron: [0.016, 0.016, 0.019],
    stave: [0.056, 0.040, 0.028], sack: [0.075, 0.055, 0.035], red: [0.040, 0.007, 0.006], coach: [0.020, 0.010, 0.010],
  };
  const X0 = [0, 0, 0, 1];
  function vert(p, n, col, mat, uv, x) { out.p.push(p[0], p[1], p[2]); out.n.push(n[0], n[1], n[2]); out.c.push(col[0], col[1], col[2], mat); out.u.push(uv[0], uv[1]); out.x.push(x[0], x[1], x[2], x[3]); }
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
    else if (lit) { const p = H.W(uc, yc, d + 0.5); fill(p[0], p[1], p[2], L.PAL.window, 0.55, 2.4); } // it warms the wall round it
  }

  // ---- Slates ------------------------------------------------------------------------------------
  /* f(a, t) -> world point on the roof, a along the eave 0..1, t up the slope 0..1. Every slate is its own piece,
   * its lower edge standing up off the one under it. size: how large a slate, far off they may be larger. */
  function slates(f, lenA, lenT, o) {
    o = o || {};
    const rows = Math.max(3, Math.round(lenT / (0.17 * (o.size || 1)))), per = Math.max(3, Math.round(lenA / (0.23 * (o.size || 1))));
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
    slates((a, t) => pt(mix(a0, a1, a), t), a1 - a0, slope, { drips: H.z0 > -16, size: H.z0 < -16 ? 1.6 : 1 });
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
    return pt;
  }
  /* A gable turned to the lane: timbered triangle, ridge running back from the street. */
  function roofGable(H, u0, u1, eave, rise, d, o) {
    const um = (u0 + u1) / 2 + span(-0.25, 0.25), over = o.over || 0.34, back = 3.2, hw = (u1 - u0) / 2;
    const apex = eave + rise;
    for (const [ua, ub] of [[u0 - 0.24, um], [u1 + 0.24, um]]) {
      const k = 0.24 / hw, ye = eave - rise * k * 0.85;
      const f = (a, t) => H.W(mix(ua, ub, t), mix(ye, apex, t) - 0.10 * Math.sin(Math.PI * t) - 0.05 * Math.sin(Math.PI * a) + 0.05, mix(d + over, -back, a));
      slates(f, d + over + back, Math.hypot(ub - ua, apex - ye), { size: H.z0 < -16 ? 1.6 : 1 });
      for (let i = 0; i < 4; i++) { const t0 = i / 4, t1 = (i + 1) / 4; rod(f(0, t0), f(0, t1), 0.075, C.timber, MAT.timber); }
      for (let i = 0; i < 10; i++) { const q = f(rnd() * 0.3, 0); drips.push(q[0], q[1] - 0.05, q[2], rnd()); }
    }
    const tri3 = (a, b, c, col) => { const A = H.W(...a), B = H.W(...b), Cc = H.W(...c); if (H.side > 0) tri(B, A, Cc, col, MAT.plaster, [b[0], b[1]], [a[0], a[1]], [c[0], c[1]], [0, 0, 0, 0.85]); else tri(A, B, Cc, col, MAT.plaster, [a[0], a[1]], [b[0], b[1]], [c[0], c[1]], [0, 0, 0, 0.85]); };
    tri3([u0, eave, d], [um, eave, d], [um, apex, d], o.col); tri3([um, eave, d], [u1, eave, d], [um, apex, d], o.col);
    beam(H, u0, eave, um, apex - 0.08, 0.13, d - 0.02, d + 0.07); beam(H, u1, eave, um, apex - 0.08, 0.13, d - 0.02, d + 0.07);
    beam(H, u0, eave + 0.02, u1, eave + 0.02, 0.15, d - 0.02, d + 0.08);
    beam(H, um, eave, um, apex - 0.15, 0.12, d - 0.02, d + 0.055);
    beam(H, mix(u0, um, 0.5), eave + rise * 0.5, mix(u1, um, 0.5), eave + rise * 0.5, 0.11, d - 0.02, d + 0.05);
    beam(H, mix(u0, um, 0.15), eave, um, eave + rise * 0.48, 0.09, d - 0.02, d + 0.042); beam(H, mix(u1, um, 0.15), eave, um, eave + rise * 0.48, 0.09, d - 0.02, d + 0.042);
    if (o.lit !== undefined && rise > 1.5) window_(H, um + 0.02, eave + 0.55, 0.3, 0.32, d + 0.06, { lit: o.lit, kind: 1, people: false });
    rod(H.W(um, apex, d + over), H.W(um, apex + 0.45, d + over), 0.03, C.iron, MAT.iron); // the finial
  }
  /* A small gabled window standing out of a roof. pt is the roof (from roofAlong). */
  function dormer(H, pt, u, lit) {
    const base = pt(u, 0.16), y = base[1], d = (H.face - Math.abs(base[0] - center(base[2]))) + 0.04, w = 0.42, h = 0.78;
    wall(H, u - w, u + w, y, y + h, d, [[u - 0.24, u + 0.24, y + 0.14, y + 0.66]], C.plaster2, MAT.plaster, 0.95, 0.7);
    window_(H, u, y + 0.40, 0.24, 0.26, d, { lit, kind: 1, people: false });
    for (const k of [-1, 1]) {
      H.q([u + k * w, y, d], [u + k * w, y, d - 0.9], [u + k * w, y + h, d - 0.9], [u + k * w, y + h, d], C.plaster2, MAT.plaster, null, [0, 0, 0, 0.6]);
      slates((a, t) => H.W(u + k * (w + 0.14) * (1 - t), y + h - 0.06 + t * 0.5, d + 0.18 - a * 1.2), 1.3, 0.72, {});
      rod(H.W(u + k * (w + 0.14), y + h - 0.06, d + 0.2), H.W(u, y + h + 0.45, d + 0.2), 0.045, C.timber, MAT.timber);
    }
    tri(H.W(u - w, y + h, d), H.W(u + w, y + h, d), H.W(u, y + h + 0.4, d), C.plaster2, MAT.plaster, [0, 0], [1, 0], [0.5, 0.5], X0);
  }
  function chimney(H, u, y, d, h) {
    const p = H.W(u, y + h / 2, d);
    box(p[0], p[1], p[2], 0.26, h / 2, 0.34, 0.03, [C.stone[0] * 0.8, C.stone[1] * 0.6, C.stone[2] * 0.55], MAT.stone);
    box(p[0], y + h + 0.06, p[2], 0.32, 0.07, 0.40, 0.03, C.stone, MAT.stone);
    for (const k of [-0.14, 0.14]) lathe([p[0], y + h + 0.1, p[2] + k], [[0.1, 0], [0.07, 0.32], [0.09, 0.34]], 8, [0.07, 0.025, 0.015], MAT.stone);
    if (rnd() < 0.6) fumes.push(p[0], y + h + 0.5, p[2], 1.0);
  }

  // ---- A whole house -----------------------------------------------------------------------------
  /* o: z0 (near end), len, side, and whatever is to differ from chance. ups: the upper windows, floor by floor,
   * as [u, hw, hh, lit]. */
  function house(o) {
    const side = o.side, len = o.len, face = (side < 0 ? LEFT : RIGHT) + (o.set === undefined ? span(0, 0.18) : o.set);
    const H = frame(side, o.z0, len, face, o.lean === undefined ? span(-0.028, 0.018) : o.lean, span(0, 6));
    const g = o.g || span(2.35, 2.7), floors = o.floors || (rnd() < 0.45 ? 2 : 1), jet = o.jet === undefined ? span(0.24, 0.42) : o.jet;
    const stoneFoot = o.stone === undefined ? rnd() < 0.4 : o.stone;
    const tone = span(0.8, 1.2), pc = (rnd() < 0.5 ? C.plaster : C.plaster2).map((v) => v * tone);
    // ground floor: openings first, then the wall round them
    const holes = [], wins = o.windows || [];
    if (!o.windows) {
      if (rnd() < 0.9) wins.push({ u: len * span(0.55, 0.72), y: span(1.3, 1.5), hw: span(0.4, 0.75), hh: span(0.34, 0.48), lit: rnd() < 0.65, kind: rnd() < 0.5 ? 1 : 0, people: false });
    }
    for (const w of wins) holes.push([w.u - w.hw, w.u + w.hw, w.y - w.hh, w.y + w.hh]);
    const door = o.door === undefined ? { u: len * span(0.14, 0.3), w: 0.5, h: span(1.9, 2.1) } : o.door;
    if (door) holes.push([door.u - door.w, door.u + door.w, 0, door.h]);
    const foot = stoneFoot ? 1.0 : 0.32;
    wall(H, 0, len, 0, foot, 0.06, holes, C.stone, MAT.stone, 0.55, 0.9);
    wall(H, 0, len, foot, g, 0, holes, stoneFoot ? pc : [pc[0] * 0.85, pc[1] * 0.8, pc[2] * 0.76], MAT.plaster, 0.95, 0.5);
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
      const h = f === 0 ? o.h1 || span(2.0, 2.5) : o.h2 || span(1.7, 2.2), dn = d + (f === 0 ? jet : jet * 0.6);
      for (let u = 0.12; u < len; u += span(0.42, 0.55)) beam(H, u, y - 0.02, u, y - 0.02 + 0.001, 0.13, d - 0.05, dn + 0.05); // joist ends
      for (const u of [0.1, len - 0.1, len * 0.5]) rod(H.W(u, y - 0.55, d + 0.05), H.W(u, y - 0.04, dn), 0.055, C.timber, MAT.timber); // braces
      const up = [], uh = [];
      const put = (u, hw, hh, lit) => { const yy = y + h * 0.52 + span(-0.05, 0.1); up.push({ u, y: yy, hw, hh, lit, kind: rnd() < 0.6 ? 1 : 0, people: false }); uh.push([u - hw, u + hw, yy - hh, yy + hh]); };
      if (o.ups && o.ups[f]) for (const w of o.ups[f]) put(...w);
      else {
        const n = o.upper && f === 0 ? o.upper : len > 3.8 && rnd() < 0.7 ? 2 : 1;
        for (let i = 0; i < n; i++) put((len * (i + 0.5)) / n + span(-0.25, 0.25), span(0.3, 0.5), span(0.32, 0.46), rnd() < (o.litUp === undefined ? (f === 0 ? 0.3 : 0.2) : o.litUp));
      }
      wall(H, 0, len, y, y + h, dn, uh, pc, MAT.plaster, 0.95, f === floors - 1 ? 0.7 : 0.6);
      // the underside of the jetty, cut as the walls are so that it meets their crooked tops
      for (let i = 0, n = Math.ceil(len / 0.7); i < n; i++) { const a = (len * i) / n, b = (len * (i + 1)) / n; H.q([a, y, d - 0.12], [b, y, d - 0.12], [b, y, dn + 0.02], [a, y, dn + 0.02], C.timber, MAT.plank, [[a, 0], [b, 0], [b, dn - d], [a, dn - d]], [0, 0, 0, 0.45]); }
      for (const u of [0, len]) H.q([u, y, u ? dn : -3], [u, y, u ? -3 : dn], [u, y + h, u ? -3 : dn], [u, y + h, u ? dn : -3], pc, MAT.plaster, [[0, y], [3, y], [3, y + h], [0, y + h]], [0, 0, 0, 0.7]);
      for (const w of up) window_(H, w.u, w.y, w.hw, w.hh, dn, w);
      beam(H, -0.03, y + 0.09, len + 0.03, y + 0.09, 0.22, dn - 0.03, dn + 0.09);
      beam(H, -0.03, y + h - 0.07, len + 0.03, y + h - 0.07, 0.17, dn - 0.03, dn + 0.07);
      const posts = [0.08, len - 0.08];
      for (let u = span(0.6, 0.9); u < len - 0.45; u += span(0.55, 0.85)) if (!uh.some((q) => u > q[0] - 0.14 && u < q[1] + 0.14)) posts.push(u);
      for (const w of uh) posts.push(w[0] - 0.14, w[1] + 0.14);
      posts.sort((a, b) => a - b);
      for (const u of posts) beam(H, u, y + 0.1, u + span(-0.05, 0.05), y + h - 0.1, span(0.11, 0.17), dn - 0.02, dn + 0.042);
      for (let i = 0; i < posts.length - 1; i++) { // braces and rails between the posts
        const a = posts[i], b = posts[i + 1]; if (b - a < 0.35 || uh.some((q) => a < q[1] && b > q[0])) continue;
        const r = rnd();
        if (r < 0.4) beam(H, a, y + 0.14, b, y + h - 0.14, 0.11, dn - 0.02, dn + 0.03);
        else if (r < 0.75) beam(H, a, y + h - 0.14, b, y + 0.14, 0.11, dn - 0.02, dn + 0.03);
        else beam(H, a, y + h * 0.5, b, y + h * 0.5 + span(-0.06, 0.06), 0.11, dn - 0.02, dn + 0.033);
      }
      y += h; d = dn;
    }
    // the roof
    const rise = o.rise || span(1.6, 2.5);
    if (o.gable !== undefined ? o.gable : rnd() < 0.42) roofGable(H, 0, len, y, Math.min(rise + 0.4, len * 0.66), d, { col: pc, lit: rnd() < 0.5, over: o.over });
    else {
      const pt = roofAlong(H, 0, len, y, rise, d + 0.42, 2.4);
      for (const u of o.dormers || []) dormer(H, pt, u, rnd() < 0.7);
    }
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
    const s = k || 1, r = 0.27 * s, h = 0.82 * s, y0 = y || 0, col = C.stave.map((v) => v * span(0.8, 1.15)), bulge = (t) => r * (1 + 0.17 * Math.sin(Math.PI * t));
    // stave by stave, so that each catches the light on its own and a dark line lies between
    const staves = 20, turn = span(0, 1);
    for (let i = 0; i < staves; i++) {
      const tone = span(0.7, 1.3), c = col.map((v) => v * tone), a0 = ((i + turn + 0.04) / staves) * 6.2832, a1 = ((i + turn + 0.96) / staves) * 6.2832;
      const P = (a, t) => [x + Math.cos(a) * bulge(t), y0 + t * h, z + Math.sin(a) * bulge(t)];
      for (let j = 0; j < 7; j++) {
        const t0 = j / 7, t1 = (j + 1) / 7;
        const v = [[a0, t0], [a1, t0], [a1, t1], [a0, t1]].map(([a, t]) => ({ p: P(a, t), n: norm([Math.cos(a), -0.17 * r * Math.PI * Math.cos(Math.PI * t) / h, Math.sin(a)]), uv: [t * h, a * r] }));
        for (const k2 of [0, 2, 1, 0, 3, 2]) vert(v[k2].p, v[k2].n, c, MAT.timber, v[k2].uv, X0);
      }
    }
    lathe([x, y0, z], [[bulge(0) - 0.012, 0.0], [bulge(0.5) - 0.014, h * 0.5], [bulge(1) - 0.012, h]], 20, col.map((v) => v * 0.15), MAT.stave);
    lathe([x, y0 + h - 0.04, z], [[r * 0.96, 0], [0.001, 0.0]], 20, col.map((v) => v * 0.6), MAT.stave);
    for (const t of [0.05, 0.24, 0.76, 0.95]) { const rr = bulge(t) + 0.009; lathe([x, y0 + t * h - 0.024, z], [[rr - 0.006, 0], [rr + 0.004, 0.008], [rr + 0.004, 0.04], [rr - 0.006, 0.048]], 20, C.iron.map((v) => v * 3), MAT.iron); }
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
    const h = 0.16, w = 0.105, wallX = x + dir * reach, I = C.iron, glow = [L.PAL.lamp[0] * 5.0, L.PAL.lamp[1] * 3.9, L.PAL.lamp[2] * 2.8];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod([x + a * w * 0.75, y - h, z + b * w * 0.75], [x + a * w, y + h, z + b * w], 0.011, I, MAT.iron);
    for (const [yy, ww] of [[y - h, w * 0.75], [y + h, w]]) for (const a of [-1, 1]) { rod([x - ww, yy, z + a * ww], [x + ww, yy, z + a * ww], 0.014, I, MAT.iron); rod([x + a * ww, yy, z - ww], [x + a * ww, yy, z + ww], 0.014, I, MAT.iron); }
    lathe([x, y + h, z], [[w * 1.6, 0], [w * 0.9, 0.07], [w * 0.3, 0.1], [w * 0.34, 0.14], [0.001, 0.17]], 4, I, MAT.iron);
    lathe([x, y - h, z], [[0.001, -0.09], [0.028, -0.05], [w * 0.8, 0]], 4, I, MAT.iron);
    lathe([x, y - h * 0.7, z], [[0.001, 0], [0.035, 0.04], [0.04, 0.1], [0.018, 0.17], [0.001, 0.21]], 8, glow, MAT.glow);
    rod([x, y - h, z], [x, y - h * 0.7, z], 0.016, [0.3, 0.2, 0.1], MAT.plaster);
    // the horn panes: thin glowing sides seen as a soft wash behind the flame
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) {
      const lo = (q) => [x + q[0] * w * 0.72, y - h * 0.96, z + q[1] * w * 0.72], hi = (q) => [x + q[0] * w * 0.97, y + h * 0.96, z + q[1] * w * 0.97];
      quad(lo(a), lo(b), hi(b), hi(a), [L.PAL.lamp[0] * 1.0, L.PAL.lamp[1] * 0.9, L.PAL.lamp[2] * 0.9], MAT.glow);
    }
    rod([x, y + h + 0.17, z], [x, y + 0.45, z], 0.008, I, MAT.iron);
    rod([x - dir * 0.05, y + 0.45, z], [wallX, y + 0.45, z], 0.022, I, MAT.iron);
    rod([x + dir * reach * 0.35, y + 0.45, z], [wallX, y + 0.12, z], 0.014, I, MAT.iron);
    for (let i = 0; i < 9; i++) { const t0 = (i / 9) * 4.6, t1 = ((i + 1) / 9) * 4.6, r = (t) => 0.1 * (1 - t / 7), p = (t) => [x + dir * reach * 0.62 - dir * Math.sin(t) * r(t), y + 0.34 + Math.cos(t) * r(t), z]; rod(p(t0), p(t1), 0.01, I, MAT.iron); }
    lamp(x, y - 0.02, z, L.PAL.lamp, strength || 4.6, 9, 0.11, 1.0);
  }
  /* A painted banner on a long iron arm from the wall, swaying a little: a black beast on old ochre. */
  function hangingSign(x, y, z, dir, reach, s) {
    const wallX = x + dir * reach, I = C.iron, top = y + 0.40 * s, arm = top + 0.14;
    rod([x - dir * 0.55 * s, arm, z], [wallX, arm, z], 0.035, I, MAT.iron);
    rod([x + dir * 0.2, arm, z], [wallX, arm - 0.5, z], 0.022, I, MAT.iron);
    lathe([x - dir * 0.58 * s, arm - 0.035, z], [[0.001, 0], [0.055, 0.035], [0.001, 0.09]], 8, I, MAT.iron);
    const sway = [arm, 0.05, 1.3, 1];
    for (const k of [-0.26, 0.26]) rod([x + k * s, arm, z], [x + k * s, top, z], 0.01, I, MAT.iron, sway);
    const w = 0.33, pts = [[-w, 0.40], [-w, -0.22], [-w * 0.55, -0.36], [0, -0.46], [w * 0.55, -0.36], [w, -0.22], [w, 0.40]].map(([a, b]) => [a * s, b * s]);
    for (const side of [-1, 1]) {
      const P = pts.map(([a, b]) => [x + a, y + b, z + side * 0.025]), col = [0.050, 0.034, 0.018];
      for (let i = 1; i < pts.length - 1; i++) { const a = P[0], b = P[i], c = P[i + 1], uv = (p) => [(p[0] - x) * 0.55 / s, (p[1] - y) * 0.55 / s]; if (side > 0) tri(a, b, c, col, MAT.sign, uv(a), uv(b), uv(c), sway); else tri(a, c, b, col, MAT.sign, uv(a), uv(c), uv(b), sway); }
    }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; rod([x + a[0], y + a[1], z], [x + b[0], y + b[1], z], 0.032, C.stave.map((v) => v * 0.7), MAT.timber, sway); }
    fill(x - dir * 0.2, y, z + 0.9, L.PAL.lamp, 0.35, 1.7);
  }
  function carriage(x, z, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, y, b) => [x + a * c - b * s, y, z + a * s + b * c];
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

  // ---- The tavern on the right: a wide front of windows and a real room behind them -------------
  /* The room is lit once, into its colours: candles on the tables, a lamp under the beams and the hearth.
   * The drinkers are lit by the same lights in their shader (ROOM below). */
  const ROOM = [ // x, y, z, r, g, b
    [3.22, 1.5, -3.34, 1.6, 0.76, 0.3], [4.1, 1.7, -4.75, 2.6, 1.35, 0.58], [5.15, 2.35, -3.9, 4.2, 2.2, 0.98],
    [5.0, 1.1, -0.9, 3.0, 1.15, 0.36], [4.4, 2.3, 0.5, 2.0, 1.0, 0.42], [5.15, 2.3, -2.2, 2.6, 1.34, 0.6], [5.05, 1.9, -3.05, 3.2, 1.65, 0.72],
  ];
  const ROOM_AMB = [0.12, 0.052, 0.018];
  /* The front stands a little turned toward whoever comes down the lane, as in the picture: everything built for it
   * square to the lane is leaned over by this, x by z. */
  const TURN = 0.2;
  const turned = (x, z) => x + TURN * (z + 2.5) - 0.02;
  function roomLight(p, n, al) {
    let r = ROOM_AMB[0], g = ROOM_AMB[1], b = ROOM_AMB[2];
    for (const [x, y, z, cr, cg, cb] of ROOM) {
      const dx = x - p[0], dy = y - p[1], dz = z - p[2], r2 = dx * dx + dy * dy + dz * dz;
      const k = (Math.max(0, (dx * n[0] + dy * n[1] + dz * n[2]) / Math.sqrt(r2 + 1e-6)) * 0.82 + 0.18) / (0.3 + r2 * 1.5);
      r += cr * k; g += cg * k; b += cb * k;
    }
    return [al[0] * r, al[1] * g, al[2] * b];
  }
  /* Give everything emitted since `from` the light of the room. */
  function lit(from) {
    for (let v = from / 3; v < out.p.length / 3; v++) {
      const p = out.p.slice(v * 3, v * 3 + 3); let n = out.n.slice(v * 3, v * 3 + 3);
      if (n[0] * (3.2 - p[0]) + n[1] * (1.7 - p[1]) < 0 && out.x[v * 4 + 3] > 0.99) n = [-n[0], -n[1], -n[2]]; // toward the window
      const blot = 0.82 + 0.45 * Math.sin(p[2] * 4.3 + p[1] * 2.1) * Math.sin(p[2] * 1.7 - p[1] * 3.9) + 0.18 * Math.sin(p[2] * 11.0 + p[1] * 7.0 + p[0] * 5.0);
      const c = roomLight(p, n, [out.c[v * 4], out.c[v * 4 + 1], out.c[v * 4 + 2]]).map((q) => q * blot), ao = out.x[v * 4 + 3];
      out.c[v * 4] = c[0] * ao; out.c[v * 4 + 1] = c[1] * ao; out.c[v * 4 + 2] = c[2] * ao; out.c[v * 4 + 3] = MAT.lit;
    }
  }
  /* A flat face cut fine, so that the light painted on it has a soft edge. */
  function grid(a, b, d, nu, nv, col) {
    const P = (i, j) => [0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i) / nu + ((d[k] - a[k]) * j) / nv);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, MAT.plank);
    }
  }
  const flame = (x, y, z, k) => {
    lathe([x, y - 0.13, z], [[0.03, 0], [0.022, 0.008], [0.014, 0.01], [0.012, 0.1], [0.001, 0.11]], 8, [0.75, 0.5, 0.2], MAT.glow);
    lathe([x, y - 0.015, z], [[0.001, 0], [0.014, 0.018], [0.009, 0.045], [0.001, 0.075]], 8, [11 * k, 6.4 * k, 2.1 * k], MAT.glow);
  };
  const FACE_X = RIGHT, ROOM_Z = [-5.12, 1.9], FLOOR = 0.45;
  const OPENINGS = [[-4.92, -3.98], [-3.74, -1.72], [-1.45, -0.3], [-0.06, 1.6]], SILL = 0.98, HEAD = 2.74;
  /* The eave over the tavern climbs toward its far corner. */
  const eaveY = (z) => mix(3.0, 3.75, clamp((0.5 - z) / 6.0, 0, 1));
  function interior() {
    const from = out.p.length, back = 5.55, [z1, z0] = ROOM_Z;
    const plaster = [0.34, 0.215, 0.135], wood = [0.16, 0.072, 0.026], dark = [0.07, 0.034, 0.015];
    grid([back, FLOOR, z0], [back, FLOOR, z1], [back, 2.95, z0], 60, 18, plaster);
    for (const z of [z1, z0]) grid([FACE_X + 0.2, FLOOR, z], [back, FLOOR, z], [FACE_X + 0.2, 2.95, z], 10, 12, plaster);
    grid([FACE_X + 0.1, 2.9, z0], [back, 2.9, z0], [FACE_X + 0.1, 2.9, z1], 8, 50, wood);
    grid([FACE_X + 0.2, FLOOR, z0], [back, FLOOR, z0], [FACE_X + 0.2, FLOOR, z1], 8, 40, dark);
    // the back wall: studs and rails, shelves with jugs and bottles, hams and herbs from the beams
    for (let z = z1 + 0.5; z < z0; z += 0.92) box(back - 0.05, 1.7, z, 0.05, 1.3, 0.055, 0, dark, MAT.timber);
    for (const y of [1.18, 2.62]) box(back - 0.06, y, (z0 + z1) / 2, 0.05, 0.06, (z0 - z1) / 2, 0, dark, MAT.timber);
    for (const [za, zb, y] of [[-4.9, -3.2, 1.7], [-4.9, -3.2, 2.2], [-2.7, -1.6, 1.85], [-3.9, -2.3, 2.4], [-0.6, 1.0, 1.9]]) {
      box(back - 0.17, y, (za + zb) / 2, 0.13, 0.022, (zb - za) / 2, 0, wood, MAT.plank);
      for (let z = za + 0.1; z < zb - 0.05; z += span(0.14, 0.24)) {
        const h = span(0.12, 0.3), r = span(0.035, 0.085), col = [[0.3, 0.12, 0.05], [0.08, 0.07, 0.035], [0.2, 0.17, 0.12], [0.06, 0.03, 0.02]][Math.floor(rnd() * 4)];
        lathe([back - 0.17, y + 0.02, z], [[0.001, 0], [r, 0.01], [r * 1.05, h * 0.5], [r * 0.45, h * 0.72], [r * 0.4, h], [0.001, h]], 8, col, MAT.plank);
      }
    }
    for (let z = z1 + 0.6; z < z0; z += 1.15) box((FACE_X + back) / 2 + 0.1, 2.82, z, (back - FACE_X) / 2 - 0.05, 0.075, 0.07, 0, dark, MAT.timber);
    for (const [x, z] of [[4.3, -4.7], [4.6, -2.9], [4.4, -0.3], [4.1, -2.2]]) { rod([x, 2.85, z], [x, 2.62, z], 0.008, dark, MAT.plank); lathe([x, 2.3, z], [[0.001, 0], [0.075, 0.06], [0.085, 0.17], [0.03, 0.3], [0.001, 0.32]], 8, [0.05, 0.025, 0.012], MAT.plank); }
    // posts inside, and the hearth with its stone hood
    for (const z of [-5.0, -0.62]) box(FACE_X + 0.42, 1.65, z, 0.06, 1.25, 0.06, 0, dark, MAT.timber);
    box(back - 0.28, 0.85, -0.9, 0.26, 0.55, 0.62, 0, [0.05, 0.03, 0.02], MAT.stone);
    box(back - 0.28, 2.1, -0.9, 0.3, 0.55, 0.7, 0, plaster, MAT.plaster);
    // tables on their trestles, benches, mugs, plates and bread
    const table = (x, z, hx, hz) => {
      box(x, 1.25, z, hx, 0.035, hz, 0, wood.map((v) => v * 1.5), MAT.plank);
      for (const k of [-1, 1]) box(x, 0.85, z + k * (hz - 0.14), hx * 0.6, 0.4, 0.035, 0, dark, MAT.plank);
    };
    const mug = (x, z, y) => {
      lathe([x, y, z], [[0.001, 0], [0.044, 0.004], [0.039, 0.115], [0.046, 0.12], [0.001, 0.12]], 9, [0.2, 0.17, 0.14], MAT.plank);
      for (const [a, b] of [[[0.04, 0.095], [0.075, 0.085]], [[0.075, 0.085], [0.072, 0.04]], [[0.072, 0.04], [0.038, 0.028]]]) rod([x, y + a[1], z + a[0]], [x, y + b[1], z + b[0]], 0.009, [0.2, 0.17, 0.14], MAT.plank);
    };
    table(3.56, -3.34, 0.24, 0.55); table(3.75, 0.25, 0.3, 0.6);
    for (const [x, z] of [[3.44, -3.62], [3.68, -3.05], [3.45, -2.98], [3.62, 0.05], [3.9, 0.5], [3.3, -1.3]]) mug(x, z, z === -1.3 ? SILL + 0.03 : 1.29);
    for (const [x, z] of [[3.6, -3.18], [3.7, 0.4]]) { lathe([x, 1.29, z], [[0.001, 0], [0.12, 0.008], [0.14, 0.022], [0.001, 0.012]], 12, [0.22, 0.16, 0.1], MAT.plank); lathe([x, 1.305, z], [[0.001, 0], [0.085, 0.01], [0.07, 0.06], [0.001, 0.08]], 10, [0.34, 0.16, 0.05], MAT.plank); }
    for (const z of [-3.85, -2.85, 0.9]) { box(4.05, 0.68, z, 0.16, 0.03, 0.4, 0, wood, MAT.plank); box(4.05, 0.56, z, 0.04, 0.12, 0.3, 0, dark, MAT.plank); }
    lit(from);
    // the flames themselves, over the painted light
    flame(3.75, 1.52, 0.2, 0.8);
    // the candle by the glass
    box(3.36, 1.3, -3.35, 0.05, 0.015, 0.05, 0, C.iron, MAT.iron); flame(3.36, 1.44, -3.35, 1.7);
    for (let i = 0; i < 5; i++) { const z = -0.9 + span(-0.3, 0.3), h = span(0.1, 0.28); lathe([back - 0.55, 0.62, z], [[0.001, 0], [0.05, 0.05], [0.025, h * 0.7], [0.001, h]], 6, [5.5, 2.0, 0.4], MAT.glow); }
    for (const [x, y, z, k] of [[3.75, 1.82, -4.85, 1], [4.6, 2.3, -3.2, 1], [4.4, 2.28, 0.5, 0.8]]) { // lamps under the beams
      lathe([x, y - 0.09, z], [[0.001, 0], [0.055, 0.03], [0.07, 0.12], [0.04, 0.17], [0.001, 0.18]], 8, [5 * k, 2.7 * k, 0.9 * k], MAT.glow);
      rod([x, y + 0.08, z], [x, 2.85, z], 0.006, C.iron, MAT.iron); lathe([x, y + 0.08, z], [[0.09, 0], [0.001, 0.07]], 6, C.iron, MAT.iron);
    }
  }
  /* Lead cames: thin lines across an opening at x, not quite straight, a few panes cracked across. */
  function leading(x, za, zb) {
    const lead = [0.010, 0.006, 0.004], j = (k) => span(-k, k);
    const casements = Math.max(2, Math.round((zb - za) / 0.82)), w = (zb - za) / casements;
    for (let c = 0; c < casements; c++) {
      const a = za + c * w, b = a + w;
      for (let z = a + w / 3; z < b - 0.05; z += w / 3) rod([x, SILL, z + j(0.008)], [x, HEAD, z + j(0.008)], 0.005, lead, MAT.plank);
      for (let y = SILL + 0.3; y < HEAD - 0.1; y += 0.31) for (let k = 0; k < 3; k++) rod([x, y + j(0.012), a + (k * w) / 3], [x, y + j(0.012), a + ((k + 1) * w) / 3], 0.005, lead, MAT.plank);
      for (let i = 0; i < 4; i++) { const z = a + span(0, 0.66) * w, y = span(SILL, HEAD - 0.3); rod([x, y, z], [x, y + span(0.16, 0.3), z + (rnd() < 0.5 ? 1 : -1) * w / 3], 0.004, lead, MAT.plank); }
      // the casement's own oak frame
      for (const z of [a + 0.016, b - 0.016]) box(x, (SILL + HEAD) / 2, z, 0.02, (HEAD - SILL) / 2, 0.016, 0, C.timber, MAT.timber);
    }
    box(x, 2.2, (za + zb) / 2, 0.03, 0.028, (zb - za) / 2, 0, C.timber, MAT.timber);
  }
  function tavern() {
    const X = FACE_X, [z1, z0] = ROOM_Z, wallC = C.plaster2.map((v) => v * 0.55);
    const start = out.p.length, firstLamp = lamps.length, firstDrip = drips.length;
    interior();
    // the front, round the openings
    const face = (za, zb, ya, yb, col, mat) => quad([X, ya, za], [X, ya, zb], [X, yb, zb], [X, yb, za], col, mat, [[za, ya], [zb, ya], [zb, yb], [za, yb]]);
    face(z1, z0, 0, SILL, C.timber.map((v) => v * 1.3), MAT.plank);
    face(z1, z0, HEAD, 2.95, C.timber, MAT.plank);
    let z = z1;
    for (const [a, b] of [...OPENINGS, [z0, z0]]) { if (a > z) face(z, a, SILL, HEAD, C.timber, MAT.plank); z = b; }
    for (const [a, b] of OPENINGS) {
      leading(X + 0.03, a, b);
      const inner = [0.075, 0.032, 0.010]; // the reveals take the room's light
      for (const y of [SILL, HEAD]) quad([X, y, a], [X, y, b], [X + 0.13, y, b], [X + 0.13, y, a], inner, MAT.lit);
      for (const zz of [a, b]) quad([X, SILL, zz], [X + 0.13, SILL, zz], [X + 0.13, HEAD, zz], [X, HEAD, zz], inner, MAT.lit);
    }
    // boards under the windows, the counter ledge they stand on, and the head beam
    for (let zz = z1 + 0.1; zz < z0; zz += 0.21) box(X - 0.025, 0.66, zz, 0.025, 0.42, 0.092, 0, C.stave.map((v) => v * span(0.2, 0.42)), MAT.timber);
    box(X - 0.05, 0.14, (z0 + z1) / 2, 0.09, 0.14, (z0 - z1) / 2, 0, C.stone, MAT.stone);
    for (let zz = z1; zz < z0 - 0.1; zz += 1.48) { const len = Math.min(1.46, z0 - zz); box(X - 0.12, SILL - 0.045, zz + len / 2, 0.17, 0.045, len / 2, span(-0.006, 0.006), C.stave.map((v) => v * span(0.45, 0.65)), MAT.timber); }
    box(X - 0.04, SILL - 0.16, (z0 + z1) / 2, 0.05, 0.05, (z0 - z1) / 2, 0, C.timber, MAT.timber);
    box(X - 0.05, HEAD + 0.09, (z0 + z1) / 2, 0.08, 0.09, (z0 - z1) / 2, 0, C.timber.map((v) => v * 1.5), MAT.timber);
    // posts between the windows, crooked, with brackets to the eave
    for (const zz of [-5.06, -3.86, -1.58, -0.18, 1.75]) {
      const top = eaveY(zz) - 0.12;
      rod([X - 0.02, 0.1, zz + span(-0.02, 0.02)], [X - 0.02, top, zz + span(-0.03, 0.03)], 0.066, C.timber.map((v) => v * 1.4), MAT.timber);
      rod([X - 0.08, HEAD + 0.2, zz], [X - 0.62, top, zz], 0.06, C.timber, MAT.timber);
      rod([X, top, zz], [X - 0.72, top, zz], 0.07, C.timber, MAT.timber);
    }
    // the gallery above the windows: plaster and braces up to the eave
    for (let za = z1; za < z0 - 0.1; za += 0.62) {
      const zb = Math.min(z0, za + 0.62);
      quad([X, 2.95, za], [X, 2.95, zb], [X, eaveY(zb) + 0.3, zb], [X, eaveY(za) + 0.3, za], C.timber, MAT.plank);
      rod([X - 0.02, 2.9, za], [X - 0.02, eaveY(za), za], 0.055, C.timber, MAT.timber);
    }
    // the deep eave and the steep slates above it
    const roof = (a, t) => { const zz = mix(z1 - 0.35, z0 + 0.4, a); return [mix(2.38, 5.3, t), eaveY(zz) + t * 2.5 - 0.1 * Math.sin(Math.PI * a) - 0.12 * Math.sin(Math.PI * t), zz]; };
    slates(roof, z0 - z1 + 0.75, 3.8, { drips: true });
    for (let i = 0; i < 14; i++) {
      const a = roof(i / 14, 0), b = roof((i + 1) / 14, 0); rod([a[0], a[1] - 0.06, a[2]], [b[0], b[1] - 0.06, b[2]], 0.075, C.timber.map((v) => v * 1.3), MAT.timber);
      const c = roof(i / 14, 0.34), d = roof((i + 1) / 14, 0.34);
      quad([a[0], a[1] - 0.04, a[2]], [b[0], b[1] - 0.04, b[2]], [d[0], d[1] - 0.04, d[2]], [c[0], c[1] - 0.04, c[2]], C.timber, MAT.plank, null, [0, 0, 0, 0.5]);
    }
    for (let zz = z1; zz < z0; zz += 0.52) rod([X - 0.02, eaveY(zz) + 0.05, zz], [2.42, eaveY(zz) - 0.1, zz], 0.045, C.timber, MAT.timber);
    // the carved end of the beam at the far corner, and the bargeboard up the gable
    for (let i = 0; i < 8; i++) { const a = roof(0, i / 8), b = roof(0, (i + 1) / 8); rod([a[0], a[1] - 0.04, a[2]], [b[0], b[1] - 0.04, b[2]], 0.09, C.timber.map((v) => v * 1.4), MAT.timber); }
    lathe([2.38, eaveY(z1) - 0.62, z1 - 0.35], [[0.001, 0], [0.07, 0.07], [0.045, 0.16], [0.085, 0.3], [0.1, 0.55]], 8, C.timber.map((v) => v * 1.3), MAT.timber);
    tri([X, 2.95, z1], [5.3, 2.95, z1], [5.3, eaveY(z1) + 2.4, z1], wallC, MAT.plaster, [0, 0], [2, 0], [2, 3], X0);
    quad([X, 2.95, z1], [5.6, 2.95, z1], [5.6, 5.2, z1], [X, eaveY(z1), z1], wallC, MAT.plaster);
    quad([X + 0.2, 0, z1 - 0.02], [5.6, 0, z1 - 0.02], [5.6, 2.95, z1 - 0.02], [X + 0.2, 2.95, z1 - 0.02], wallC, MAT.plaster);
    // what the windows throw into the street
    lamp(2.55, 1.72, -4.4, L.PAL.window, 1.6, 4.6, 0.07, 0.22);
    lamp(2.55, 1.72, -2.0, L.PAL.window, 1.8, 4.6, 0.08, 0.2);
    lamp(2.55, 1.72, 0.5, L.PAL.window, 1.25, 4.5, 0.06, 0.0);
    lean(start, firstLamp, firstDrip);
    // the banner on its arm from the corner post, and the lantern under it
    const corner = turned(X - 0.02, -5.08);
    hangingSign(1.95, 2.2, -5.1, 1, corner - 1.95, 0.9);
    lantern(1.95, 1.5, -5.4, 1, corner - 1.95, 2.6);
    // the light off the wet street on the barrels' near sides
    fill(1.1, 1.1, -0.2, L.PAL.window, 0.8, 2.4); fill(1.2, 1.3, -2.6, L.PAL.window, 0.85, 2.6); fill(0.9, 1.3, -4.4, L.PAL.window, 0.7, 2.6);
  }

  /* Lean what was built square to the lane, from these marks on. */
  function lean(from, lamp0, drip0) {
    for (let i = from; i < out.p.length; i += 3) {
      out.p[i] = turned(out.p[i], out.p[i + 2]);
      const n = norm([out.n[i], out.n[i + 1], out.n[i + 2] - TURN * out.n[i]]); out.n[i] = n[0]; out.n[i + 1] = n[1]; out.n[i + 2] = n[2];
    }
    for (let i = lamp0; i < lamps.length; i++) lamps[i].x = turned(lamps[i].x, lamps[i].z);
    for (let i = drip0; i < drips.length; i += 4) drips[i] = turned(drips[i], drips[i + 2]);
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
    const H = house({ side: -1, z0: -4.6, len: 4.2, set: 0.0, lean: 0.012, g: 2.45, h1: 1.95, h2: 1.7, floors: 2, jet: 0.3, stone: false, gable: true, rise: 2.1, litUp: 0.55, door: { u: 1.8, w: 0.46, h: 1.92 }, windows: [{ u: 3.25, y: 1.38, hw: 0.36, hh: 0.34, lit: true, kind: 1, light: 1.3, people: false }] });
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
  const EDGE = [0.085, 0.125, 0.21]; // stone that the moon catches, brighter than the haze it stands in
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
    const col = [L.PAL.window[0] * glow * 2.4, L.PAL.window[1] * glow * 2.1, L.PAL.window[2] * glow * 1.9], top = y + h + w * 1.7;
    quad([x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z], col, MAT.glow);
    tri([x - w, y + h, z], [x + w, y + h, z], [x, top, z], col, MAT.glow, [0, 0], [1, 0], [0.5, 1], X0);
    rod([x, y, z + 0.04], [x, top - 0.25, z + 0.04], 0.055, C.iron, MAT.iron);
    for (let yy = y + 0.7; yy < y + h; yy += 0.7) rod([x - w, yy, z + 0.04], [x + w, yy, z + 0.04], 0.04, C.iron, MAT.iron);
    const S = [0.05, 0.055, 0.07];
    for (const k of [-1, 1]) { rod([x + k * (w + 0.09), y - 0.1, z + 0.08], [x + k * (w + 0.09), y + h, z + 0.08], 0.09, S, MAT.stone); rod([x + k * (w + 0.09), y + h, z + 0.08], [x, top + 0.18, z + 0.08], 0.09, S, MAT.stone); }
    box(x, y - 0.18, z + 0.1, w + 0.25, 0.09, 0.14, 0, S, MAT.stone);
    rod([x + w + 0.2, y + h, z + 0.14], [x, top + 0.34, z + 0.14], 0.028, EDGE, MAT.glow);
  }
  /* A buttress in steps, each shallower than the one below, each with a sloped cap the moon catches. */
  function buttress(x, z, w, deep, steps) {
    let y = 0;
    steps.forEach((top, i) => {
      const d = deep * (1 - i * 0.2), B = [0.050, 0.054, 0.068];
      box(x, (y + top) / 2, z + d / 2, w * (1 - i * 0.08), (top - y) / 2, d / 2, 0, B, MAT.stone);
      quad([x - w, top, z + d + 0.06], [x + w, top, z + d + 0.06], [x + w, top + 0.55, z + d * 0.55], [x - w, top + 0.55, z + d * 0.55], B, MAT.slate);
      rod([x - w - 0.04, top, z + d + 0.09], [x + w + 0.04, top, z + d + 0.09], 0.05, EDGE, MAT.glow);
      rod([x + w * 0.96, y + 0.1, z + d + 0.02], [x + w * 0.96, top, z + d + 0.02], 0.028, EDGE.map((v) => v * 0.6), MAT.glow);
      y = top;
    });
    return y;
  }
  function church() {
    const x = 2.3, z = -74, S = [0.030, 0.032, 0.042], S2 = [0.022, 0.024, 0.032];
    box(x, 11.5, z, 3.3, 11.5, 3.0, 0, S, MAT.stone); box(x, 24.4, z, 2.7, 2.4, 2.5, 0, S, MAT.stone);
    for (const [y, w] of [[5.2, 3.6], [9.4, 3.55], [15.6, 3.5], [19.4, 3.55], [23, 3.6], [26.8, 3.05]]) {
      const d = w - 0.3;
      box(x, y, z, w, 0.2, d, 0, S, MAT.stone); rod([x - w, y + 0.2, z + d + 0.02], [x + w, y + 0.2, z + d + 0.02], 0.055, EDGE, MAT.glow);
      for (let i = -w + 0.35; i < w - 0.2; i += 0.55) box(x + i, y - 0.33, z + d - 0.14, 0.09, 0.14, 0.14, 0, S2, MAT.stone); // corbels
    }
    for (let i = -2.5; i <= 2.5; i += 0.62) box(x + i, 27.3, z + 2.65, 0.13, 0.32, 0.13, 0, S, MAT.stone); // the parapet
    for (const a of [-1, 1]) {
      const top = buttress(x + a * 3.15, z + 2.7, 0.55, 1.7, [7.5, 13.5, 18.6]);
      spire(x + a * 3.15, top + 0.3, z + 3.2, 0.55, 5.2, S);
      box(x + a * 2.5, 25.5, z + 2.4, 0.4, 2.6, 0.4, 0, S, MAT.stone); spire(x + a * 2.5, 28, z + 2.4, 0.5, 4.2, S);
      spire(x + a * 3.3, 23.3, z + 2.2, 0.28, 2.8, S);
      rod([x + a * 2.9, 23.2, z + 2.8], [x + a * 2.9, 28, z + 2.8], 0.03, EDGE.map((v) => v * 0.7), MAT.glow);
      box(x + a * 3.6, 9, z - 3.0, 0.55, 9, 0.55, 0, S, MAT.stone); spire(x + a * 3.6, 18, z - 3.0, 0.62, 5.2, S);
    }
    for (const a of [-1.5, -0.75, 0.75, 1.5]) spire(x + a, 27.0, z + 2.55, 0.2, 1.7, S);
    spire(x, 27, z, 1.5, 9.5, S);
    for (const a of [-1, 1]) spire(x + a * 1.25, 27, z + 1.0, 0.6, 5.6, S);
    for (const a of [-0.95, 0.95]) lancet(x + a, 15.2, z + 3.2, 0.6, 3.6, 1.15);
    // the gable over the clock
    for (const a of [-1, 1]) rod([x + a * 2.1, 23.2, z + 3.05], [x, 25.9, z + 3.05], 0.11, S, MAT.stone), rod([x + a * 2.1, 23.34, z + 3.1], [x, 26.04, z + 3.1], 0.03, EDGE, MAT.glow);
    for (const a of [-1.3, -0.45, 0.45, 1.3]) lancet(x + a, 24.5, z + 2.56, 0.23, 1.3, Math.abs(a) < 1 ? 0.3 : 0.14); // the bells
    // the clock, lit from behind like a rose
    const rz = z + 3.1, R = 1.4, N = 32, ry = 21.6;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832, p = (a, r, k) => [x + Math.cos(a) * r, ry + Math.sin(a) * r, rz + (k || 0)];
      tri([x, ry, rz], p(a0, R), p(a1, R), L.PAL.window.map((v) => v * 0.8), MAT.rose, [0, 0], [Math.cos(a0), Math.sin(a0)], [Math.cos(a1), Math.sin(a1)], X0);
      rod(p(a0, R), p(a1, R), 0.17, S, MAT.stone); rod(p(a0, R + 0.32, 0.1), p(a1, R + 0.32, 0.1), 0.1, S, MAT.stone);
      if (a0 < 3.14) rod(p(a0, R + 0.42, 0.14), p(a1, R + 0.42, 0.14), 0.03, EDGE, MAT.glow);
    }
    rod([x, ry, rz + 0.12], [x + 0.55, ry + 0.45, rz + 0.12], 0.07, C.iron, MAT.iron); rod([x, ry, rz + 0.12], [x - 0.1, ry + 1.1, rz + 0.12], 0.05, C.iron, MAT.iron);
    // tiers of windows down the face of the tower: the great lit ones low, where the eye comes to rest
    for (const a of [-2.0, -0.68, 0.68, 2.0]) lancet(x + a, 10.3, z + 3.05, 0.42, 3.5, Math.abs(a) < 1 ? 0.95 : 0.5);
    for (const a of [-1.8, -0.6, 0.6, 1.8]) lancet(x + a, 6.1, z + 3.05, 0.28, 1.8, a > 1 ? 0.3 : 0.08);
    // the nave and its roof, with flying buttresses
    box(x - 11, 6, z - 1, 8, 6, 4, 0, S2, MAT.stone);
    slates((a, t) => [x - 19 + a * 16, 12 + t * 7, z + 3.2 - t * 4.2], 16, 8.2, { size: 3 });
    rod([x - 19, 19.05, z - 1], [x - 3, 19.05, z - 1], 0.07, EDGE, MAT.glow); rod([x - 19, 12, z + 3.3], [x - 3.4, 12, z + 3.3], 0.06, EDGE, MAT.glow);
    for (let i = 0; i < 5; i++) {
      const bx = x - 17.5 + i * 3.2, top = buttress(bx, z + 3.0, 0.34, 1.5, [6, 10]);
      spire(bx, top + 0.2, z + 3.6, 0.4, 4, S);
      rod([bx, 8.5, z + 4.2], [bx, 11.8, z + 3.0], 0.12, S, MAT.stone); rod([bx, 8.62, z + 4.25], [bx, 11.9, z + 3.05], 0.03, EDGE, MAT.glow);
      lancet(bx + 1.6, 4, z + 3.05, 0.5, 4, i % 2 ? 0.22 : 0.07);
    }
    // the towers and turrets of the town to the right of it, one behind the other
    for (const [sx, top, d, r, lit_] of [[1087, 250, 72, 0.9, 0.3], [1128, 280, 82, 1.0, 0.18], [1178, 300, 90, 1.1, 0.0], [1062, 300, 80, 0.7, 0.0], [938, 262, 84, 0.8, 0.2], [906, 300, 92, 0.9, 0.0]]) {
      const p = at(sx, top, d), h = r * 6, base = p[1] - h;
      box(p[0], base / 2, p[2], r, base / 2, r, 0, S2, MAT.stone); spire(p[0], base, p[2], r * 1.15, h, S);
      for (const a of [-1, 1]) spire(p[0] + a * r, base - 1.4, p[2] + r, r * 0.28, 3.0, S);
      if (lit_) lancet(p[0], base - 3.6, p[2] + r + 0.05, r * 0.3, 1.5, lit_);
    }
  }
  /* What was built at its distance in the picture, drawn in toward the opening view's eye: the same shapes there. */
  function nearer(from, k) { for (let i = from; i < out.p.length; i++) out.p[i] = EYE[i % 3] + (out.p[i] - EYE[i % 3]) * k; }
  /* Houses far off: a body, a steep roof, timbers and a light or two on the front, which faces `to` (+1 or -1 in z). */
  function farHouse(x, z, h, w, lit_, gabled, to) {
    const col = C.plaster2.map((v) => v * 0.6), rise = span(1.6, 3.2), f = to || 1, fz = z + f * 2.02;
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
    for (const k of [-1, -0.45, 0.3, 1]) rod([x + k * (w - 0.06), 0, fz], [x + k * (w - 0.06) + span(-0.08, 0.08), h, fz], span(0.07, 0.11), C.timber, MAT.timber);
    for (const y of [0.5, h * 0.55, h]) rod([x - w, y + span(-0.06, 0.06), fz + f * 0.02], [x + w, y + span(-0.06, 0.06), fz + f * 0.02], 0.11, C.timber, MAT.timber);
    for (const k of [-1, 1]) rod([x + k * w * 0.95, h * 0.56, fz], [x + k * w * 0.35, h * 0.97, fz], 0.06, C.timber, MAT.timber);
    // a plank door, and a few windows: some lit, most shut and dark
    const dx = x + span(-0.5, 0.5) * w;
    front([dx - 0.45, 0, fz + f * 0.05], [dx + 0.45, 0, fz + f * 0.05], [dx + 0.45, 1.9, fz + f * 0.05], [dx - 0.45, 1.9, fz + f * 0.05], C.plank, MAT.plank);
    const spots = [[-0.6, h * 0.72], [0.55, h * 0.74], [-0.05, h * 0.32], [0.62, h * 0.28], [-0.65, h * 0.3]];
    let left = lit_;
    for (const [k, y] of spots) {
      const wx = x + k * w, on = left > 0 && rnd() < 0.55; if (on) left--;
      const glow = on ? span(0.4, 0.9) : 0, cc = on ? L.PAL.window.map((v) => v * glow) : [0.008, 0.01, 0.016], zz = fz + f * 0.06;
      front([wx - 0.24, y - 0.28, zz], [wx + 0.24, y - 0.28, zz], [wx + 0.24, y + 0.28, zz], [wx - 0.24, y + 0.28, zz], cc, on ? MAT.dot : MAT.plank);
      for (const e of [-1, 0, 1]) rod([wx + e * 0.25, y - 0.3, zz], [wx + e * 0.25, y + 0.3, zz], 0.025, C.timber, MAT.timber);
      for (const e of [-1, 0.1, 1]) rod([wx - 0.27, y + e * 0.29, zz], [wx + 0.27, y + e * 0.29, zz], 0.025, C.timber, MAT.timber);
      if (on) fill(wx, y, zz + f * 0.8, L.PAL.window, 1.6, 4);
    }
    if (rnd() < 0.5) { box(x + span(-w, w) * 0.6, h + rise, z, 0.3, 0.9, 0.3, 0, col, MAT.stone); }
  }
  /* The first thing already built that the eye sees at pixel (sx, sy): how far off and which way it faces. */
  function seen(sx, sy) {
    const o = EYE, e = at(sx, sy, 1), d = sub(e, o), p = out.p;
    let best = 1e9, normal = null;
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2], e1x = p[i + 3] - ax, e1y = p[i + 4] - ay, e1z = p[i + 5] - az, e2x = p[i + 6] - ax, e2y = p[i + 7] - ay, e2z = p[i + 8] - az;
      const qx = d[1] * e2z - d[2] * e2y, qy = d[2] * e2x - d[0] * e2z, qz = d[0] * e2y - d[1] * e2x, det = e1x * qx + e1y * qy + e1z * qz;
      if (det > -1e-9 && det < 1e-9) continue;
      const tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, u = (tx * qx + ty * qy + tz * qz) / det; if (u < 0 || u > 1) continue;
      const rx = ty * e1z - tz * e1y, ry = tz * e1x - tx * e1z, rz = tx * e1y - ty * e1x, v = (d[0] * rx + d[1] * ry + d[2] * rz) / det; if (v < 0 || u + v > 1) continue;
      const t = (e2x * rx + e2y * ry + e2z * rz) / det; if (t > 0.5 && t < best) { best = t; normal = [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x]; }
    }
    return normal && { d: best, n: norm(normal) };
  }
  /* The small lights that lead the eye down the lane to the church: [pixel x, pixel y, width, height, strength,
   * 'w' a window or 'l' a lantern]. Each is put on whatever wall stands at that pixel. */
  const BEACONS = [
    [872, 432, 15, 40, 1.3, 'w'], [894, 436, 9, 34, 0.9, 'w'], [858, 385, 10, 30, 0.7, 'w'], [884, 355, 7, 22, 0.8, 'w'],
    [924, 498, 9, 13, 2.2, 'l'], [908, 470, 8, 20, 0.8, 'w'], [948, 478, 11, 26, 1.0, 'w'], [966, 478, 8, 26, 0.6, 'w'],
    [915, 540, 16, 18, 0.9, 'w'], [952, 535, 9, 14, 1.0, 'w'], [976, 516, 7, 10, 2.0, 'l'], [1000, 532, 8, 12, 1.0, 'w'],
    [1022, 522, 6, 9, 1.8, 'l'], [1040, 540, 9, 13, 1.1, 'w'], [1060, 512, 6, 14, 0.8, 'w'], [1082, 527, 16, 18, 1.3, 'w'],
    [1096, 500, 5, 9, 1.8, 'l'], [1112, 505, 6, 11, 1.0, 'w'], [1136, 515, 9, 20, 1.2, 'w'], [1150, 462, 6, 16, 0.8, 'w'],
    [1166, 430, 7, 18, 0.6, 'w'], [1176, 522, 7, 10, 2.0, 'l'], [1192, 500, 8, 18, 1.0, 'w'], [938, 432, 6, 16, 0.7, 'w'],
    [1086, 478, 6, 14, 0.6, 'w'], [842, 300, 8, 22, 0.6, 'w'], [1204, 470, 8, 22, 0.7, 'w'],
    // high on the left, near
    [400, 62, 40, 76, 0.55, 'w'], [455, 40, 26, 66, 0.4, 'w'], [768, 150, 14, 38, 0.7, 'w'],
  ];
  function beacons() {
    // found first, built after: a light must not be put on another light
    const spots = BEACONS.map((b) => ({ b, hit: seen(b[0], b[1]) }));
    for (const { b, hit } of spots) {
      const [sx, sy, wp, hp, k, kind] = b, d = hit ? Math.min(hit.d, 60) : 60;
      const P = at(sx, sy, d - 0.12), w = (wp / 2 / FOCAL) * d, h = (hp / 2 / FOCAL) * d;
      let n = hit ? hit.n : [0, 0, 1];
      if (n[0] * (EYE[0] - P[0]) + n[2] * (EYE[2] - P[2]) < 0) n = [-n[0], -n[1], -n[2]];
      const flat = Math.hypot(n[0], n[2]) > 0.3 ? norm([n[0], 0, n[2]]) : [0, 0, 1];
      const t = [flat[2], 0, -flat[0]], wide = w / Math.max(0.45, Math.abs(flat[2] * 0.99 - flat[0] * 0.14));
      const Q = (a, c, off) => [P[0] + t[0] * a * wide + flat[0] * off, P[1] + c * h, P[2] + t[2] * a * wide + flat[2] * off];
      if (kind === 'l') {
        lathe([P[0], P[1] - h, P[2]], [[0.001, 0], [w * 0.8, h * 0.3], [w, h * 1.6], [0.001, h * 2]], 6, L.PAL.lamp.map((v) => v * 3.5 * k), MAT.glow);
        lathe([P[0], P[1] + h, P[2]], [[w * 1.4, 0], [0.001, h * 0.7]], 4, C.iron, MAT.iron);
        lamp(P[0], P[1], P[2] + 0.2, L.PAL.lamp, 2.2, 6, 0.1, 1.0);
      } else {
        const glow = L.PAL.window.map((v) => v * k * 2.2);
        quad(Q(-1, -1, 0.05), Q(1, -1, 0.05), Q(1, 1, 0.05), Q(-1, 1, 0.05), glow, MAT.dot, [[0, 0], [0.4, 0], [0.4, 0.6], [0, 0.6]]);
        const bar = Math.max(0.018, d * 0.0007);
        for (const e of [-1.08, 0, 1.08]) rod(Q(e, -1.1, 0.08), Q(e, 1.1, 0.08), bar, C.timber, MAT.timber);
        for (const e of [-1.08, 0.2, 1.08]) rod(Q(-1.15, e, 0.08), Q(1.15, e, 0.08), bar, C.timber, MAT.timber);
      }
      fill(P[0] + flat[0] * 0.9, P[1], P[2] + flat[2] * 0.9, L.PAL.window, 1.1 * k, 2.2 + d * 0.05);
    }
  }

  // ---- The people ---------------------------------------------------------------------------------
  /* Shapes are baked (js/street_folk.js). Walkers: [kind, scale, x, z, turn, walking speed, how far to and fro,
   * looks at the wolf]. Where they stand two seconds in is where the concept picture has them. */
  const PEOPLE = [
    // the near group of the picture, coming up the lane
    [0, 1.06, -1.42, -8.9, 0.05, 0.22, 1.6, 1], [1, 1.0, -0.86, -11.0, -0.1, 0.2, 1.8, 0], [0, 0.95, -0.18, -13.6, 0.12, 0.3, 2.5, 0],
    [1, 1.03, -2.5, -14.3, 0.4, 0, 0, 1], [4, 0.97, -1.95, -14.8, -1.9, 0, 0, 0],
    // on the right, by the kerb and under the eaves
    [0, 1.04, 2.72, -11.4, 0.55, 0, 0, 1], [3, 0.96, 3.0, -9.3, -0.4, 0, 0, 0], [1, 0.98, 3.1, -17.0, 0.7, 0, 0, 0], [2, 1.0, 2.55, -17.6, -2.3, 0, 0, 1],
    [3, 1.0, 2.6, -20.2, 0.0, 0.4, 3.0, 0],
    // farther off, going about in the mist
    [2, 0.98, 0.2, -23.8, Math.PI, 0.3, 3.0, 0], [4, 1.02, -1.6, -26.0, 0.2, 0.35, 3.0, 0], [1, 0.96, 1.6, -27.5, 0.0, 0, 0, 0], [0, 1.0, 2.2, -28.0, -0.8, 0, 0, 0],
    [3, 1.0, 1.0, -31.0, Math.PI, 0.45, 4.0, 0], [0, 0.97, 3.6, -31.5, 0.1, 0.3, 3.0, 0], [4, 1.0, 1.9, -34.0, 1.3, 0, 0, 0], [1, 1.0, 2.8, -34.4, -1.4, 0, 0, 0],
    [2, 1.0, 5.0, -38.0, 0.0, 0.3, 3.0, 0], [0, 1.0, 3.4, -41.0, Math.PI, 0.4, 3.0, 0], [3, 0.95, 6.5, -43.0, 0.3, 0.3, 2.0, 0], [1, 1.05, 2.0, -44.0, 0.0, 0.25, 3.0, 0],
    // by the left wall, close: going the other way
    [0, 1.0, -3.05, -1.5, Math.PI - 0.25, 0.0, 0, 0],
  ];
  /* Drinkers: [kind, x, z, turn, dye]. turn: 0 faces +z, pi/2 faces the window. */
  const DRINK = [
    // where the window shows them from the lane: a man standing over the table, two sitting at it, two beyond
    [1, 4.1, -4.1, 1.3, 3], [0, 3.5, -3.7, 0.4, 0], [3, 3.55, -3.0, Math.PI - 0.55, 1],
    [4, 3.55, -4.88, 0.9, 2], [2, 3.5, -4.3, 2.0, 1],
    [2, 3.5, -0.9, 2.2, 2], [0, 3.6, -0.15, 0.2, 1], [3, 3.7, 1.0, Math.PI - 0.2, 2],
  ];
  const DYES = [[0.030, 0.022, 0.018], [0.075, 0.030, 0.016], [0.040, 0.038, 0.022], [0.016, 0.014, 0.018]];
  const walkers = []; // where the people are now, for whoever walks into them
  let clock = -1;
  const wolfAt = [0, 0, 100];
  function people() {
    walkers.length = 0; clock = -1;
    let s = 97;
    const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    for (const [kind, scale, x, z, turn, speed, range, looks] of PEOPLE) {
      const dye = [[0.020, 0.017, 0.019], [0.030, 0.021, 0.015], [0.022, 0.021, 0.018], [0.030, 0.015, 0.012]][Math.floor(r() * 4)], t = 0.75 + 0.5 * r();
      walkers.push({ kind, scale, x0: x, z0: z, x, z, turn0: turn, turn, speed, range, looks, dye: dye.map((v) => v * t), phase: r() * 6.28, seed: r() * 6.28, ox: 0, oz: 0, walk: 0, look: 0 });
    }
    move(0, 0);
  }
  /* Everyone to where they are at `time`. Walkers go to and fro along the lane; all step out of each other's way and
   * out of the wolf's. */
  function move(dt, time) {
    if (time < clock) for (const w of walkers) w.ox = w.oz = 0;
    clock = time;
    for (const w of walkers) {
      let z = w.z0, facing = w.turn0, going = 0, dist = 0;
      if (w.speed) {
        const u = ((time - 2) * w.speed) / w.range, saw = (2 / Math.PI) * Math.asin(Math.sin(u)), rate = clamp(Math.cos(u) * 4, -1, 1);
        const ahead = Math.cos(w.turn0) >= 0 ? 1 : -1;
        z = w.z0 + saw * w.range * ahead; going = Math.abs(rate); facing = w.turn0 + (rate < 0 ? Math.PI * Math.min(1, -rate) : 0);
        dist = (time - 2) * w.speed;
      }
      const x = w.x0 + (w.speed ? center(z) - center(w.z0) : 0);
      // room for him, and for each other
      let px = 0, pz = 0;
      const dx = x + w.ox - wolfAt[0], dz = z + w.oz - wolfAt[2], d = Math.hypot(dx, dz);
      if (d < 1.35 && d > 1e-3) { px += (dx / d) * (1.35 - d) * 3; pz += (dz / d) * (1.35 - d) * 1.5; }
      for (const o of walkers) {
        if (o === w) continue;
        const ex = w.x - o.x, ez = w.z - o.z, e = Math.hypot(ex, ez);
        if (e < 0.68 && e > 1e-3) { px += (ex / e) * (0.68 - e) * 2; pz += (ez / e) * (0.68 - e) * 2; }
      }
      const back = Math.exp(-0.5 * dt);
      w.ox = w.ox * (px ? 1 : back) + px * dt; w.oz = w.oz * (pz ? 1 : back) + pz * dt;
      [w.x, w.z] = wall_far(x + w.ox, z + w.oz);
      w.turn = facing; w.walk = going; w.gait = w.phase + dist * 4.6;
      // some turn their heads to him
      let look = Math.sin(time * 0.31 + w.seed * 3) * 0.3;
      if (w.looks) {
        const want = Math.atan2(-(wolfAt[0] - w.x), wolfAt[2] - w.z) - facing;
        const a = Math.atan2(Math.sin(want), Math.cos(want));
        if (Math.abs(a) < 2.0) look = clamp(a, -1.0, 1.0);
      }
      w.look = dt ? w.look + (look - w.look) * Math.min(1, 2.5 * dt) : look;
    }
  }
  const wall_far = (x, z) => (z > FAR_END && z < 7 ? [wall_(x, z, 0.3)[0], z] : [x, z]);
  const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  /* Widen packed triples to fours: cards under Windows cannot read three bytes or three shorts, and the driver
   * would then rewrite the whole shape on every picture. */
  const fours = (a, size) => { const out = new a.constructor((a.length / size) * 4); for (let i = 0, j = 0; i < a.length; i += size, j += 4) for (let k = 0; k < size; k++) out[j + k] = a[i + k]; return out; };
  /* One mesh per shape, drawn once for all who have it: where each is goes into buffers written every picture. */
  function figureMeshes() {
    const make = (shape, who, drinker) => {
      const n = who.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3);
      who.forEach((w, i) => c.set(w.dye, i * 3));
      const mesh = G.mesh({
        attribs: [
          { loc: 0, size: 4, type: gl.SHORT, data: fours(new Int16Array(bytes(shape.p)), 3) }, { loc: 1, size: 4, type: gl.BYTE, normalized: true, data: fours(new Int8Array(bytes(shape.n)), 3) },
          { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, data: fours(new Uint8Array(bytes(shape.k)), 2) },
          { loc: 3, size: 4, data: a, divisor: 1, dynamic: true }, { loc: 4, size: 4, data: b, divisor: 1, dynamic: true }, { loc: 5, size: 3, data: c, divisor: 1 },
        ],
        index: new Uint16Array(bytes(shape.i)),
      });
      return { mesh, who, a, b, neck: shape.neck, drinker };
    };
    const sets = [];
    LOOK.folkData.walkers.forEach((shape, k) => { const who = walkers.filter((w) => w.kind === k); if (who.length) sets.push(make(shape, who, false)); });
    LOOK.folkData.drinkers.forEach((shape, k) => {
      const who = DRINK.filter((d) => d[0] === k).map(([, x, z, turn, dye], i) => ({ x, z, turn, scale: 1, dye: DYES[dye], seed: x * 7 + z * 3 + i, gait: 0, walk: 0, look: 0 }));
      if (who.length) sets.push(make(shape, who, true));
    });
    return sets;
  }
  function placeFigures(time) {
    for (const set of folkSets) {
      set.who.forEach((w, i) => {
        if (set.drinker) { w.look = 0.45 * Math.sin(time * 0.37 + w.seed) * Math.sin(time * 0.13 + w.seed * 2); w.gait = w.seed; }
        set.a.set([set.drinker ? turned(w.x, w.z) : w.x, set.drinker ? FLOOR : 0, w.z, w.turn], i * 4);
        set.b.set([w.scale, set.drinker ? w.seed : w.gait, w.walk, w.look], i * 4);
      });
      set.mesh.update(3, set.a); set.mesh.update(4, set.b);
    }
  }

  // ---- Everything, in one go ---------------------------------------------------------------------
  function build() {
    out = { p: [], n: [], c: [], u: [], x: [] }; seed = 11; lamps.length = 0; fills.length = 0; drips.length = 0; fumes.length = 0;
    // nearest things first, so that what hides others is drawn before what it hides
    tavern();
    mender();
    // the left side: tall fronts, jutting out, gable after gable
    house({ side: -1, z0: 2.4, len: 7.0, floors: 2, g: 2.6, h1: 2.15, h2: 1.9, jet: 0.3, stone: true, gable: false, rise: 2.0, set: 0.02, lean: 0.004, door: { u: 1.2, w: 0.5, h: 2.05 }, windows: [{ u: 3.2, y: 1.55, hw: 0.4, hh: 0.42, lit: true, kind: 1, light: 0.8, people: false }], ups: [[[2.4, 0.38, 0.42, true], [5.35, 0.34, 0.44, true]], [[1.6, 0.34, 0.4, false], [4.3, 0.3, 0.4, true], [6.3, 0.34, 0.4, true]]], dormers: [3.4] });
    house({ side: -1, z0: 8.4, len: 6.0, stone: true, litUp: 0.4 }); house({ side: -1, z0: 13.8, len: 5.4 });
    house({ side: -1, z0: -8.8, len: 4.6, floors: 2, g: 2.45, h1: 1.9, h2: 1.65, jet: 0.42, gable: true, rise: 2.5, set: 0.5, over: 0.55, litUp: 0.6 });
    house({ side: -1, z0: -13.4, len: 4.4, floors: 2, g: 2.6, h1: 2.3, h2: 2.0, jet: 0.45, gable: false, rise: 2.6, set: -0.25, litUp: 0.55, dormers: [1.2, 3.2] });
    let z = -17.8, i = 0;
    while (z > -34) { const len = span(3.2, 4.2); house({ side: -1, z0: z, len, floors: z > -23 ? 2 : 1, h1: span(2.0, 2.5), h2: span(1.8, 2.4), set: i % 2 ? -0.3 : 0.45, over: 0.55, jet: span(0.35, 0.5), gable: i % 2 === 0, rise: span(2.2, 3.0), litUp: 0.55, dormers: i % 2 ? [len * 0.5] : [] }); z -= len; i++; }
    // the right side beyond the tavern: lower, so that the sky and the church stand over it
    house({ side: 1, z0: -6.5, len: 2.6, floors: 1, g: 2.3, h1: 1.6, gable: false, rise: 1.2, set: 0.25, litUp: 0.9, stone: true });
    z = -8.7; i = 0;
    while (z > -33) { const len = span(3.3, 4.4); house({ side: 1, z0: z, len, floors: 1, g: span(2.3, 2.5), h1: span(1.7, 2.0), gable: i % 3 === 1, rise: span(1.2, 1.7), set: i ? span(0.0, 0.2) : 0.2, litUp: 0.55, stone: i % 2 === 0 }); z -= len; i++; }
    house({ side: 1, z0: 7.3, len: 5.6 }); house({ side: 1, z0: 13.1, len: 5.8 });
    // the town closing the far end, and behind the start
    for (const [sx, d, h, w] of [[870, 41, 4.4, 2.0], [940, 45, 3.6, 1.7], [1000, 47, 3.3, 1.6], [1066, 43, 3.3, 1.7], [1140, 40, 3.2, 1.8], [1225, 44, 4.0, 2.2], [800, 50, 6.2, 2.6], [900, 54, 5.6, 2.2], [1105, 52, 5.0, 2.2]]) { const p = at(sx, HORIZON, d); farHouse(p[0], p[2] - 2, h, w, 3, true); }
    farHouse(-4.4, 16.5, 4.6, 2.3, 2, true, -1); farHouse(0.3, 17.2, 5.4, 2.4, 2, true, -1); farHouse(5.0, 16.3, 4.2, 2.2, 1, true, -1);
    lamp(-1.6, 2.6, 13.6, L.PAL.window, 0.72, 4.5, 0.08, 0.6);

    // the raised walk on the right behind its kerb, and a low edge on the left
    for (let zz = 9; zz > -31; zz -= span(0.55, 0.9)) {
      const zm = zz - 0.36, slope = Math.atan(center(zm - 0.5) + kerb(zm - 0.5) - center(zm + 0.5) - kerb(zm + 0.5));
      const k = center(zm) + kerb(zm), w = center(zm) + (zm > -5.1 && zm < 1.9 ? turned(RIGHT, zm) : RIGHT) + 0.15;
      box(k + 0.1, 0.055 + span(-0.008, 0.008), zm, 0.12, 0.075, 0.355, slope + span(-0.02, 0.02), C.flag.map((v) => v * span(1.0, 1.7)), MAT.flag);
      for (let xx = k + 0.23; xx < w - 0.05;) { const wide = Math.min(w - xx, span(0.28, 0.55)); box(xx + wide / 2, 0.04 + span(-0.008, 0.008), zm, wide / 2 - 0.008, 0.06, 0.36, slope + span(-0.015, 0.015), C.flag.map((v) => v * span(0.6, 1.2)), MAT.flag); xx += wide; }
      box(center(zm) - 3.28 + span(-0.02, 0.02), 0.02, zm, 0.22, 0.04, 0.38, Math.atan(center(zm - 0.5) - center(zm + 0.5)) + span(-0.04, 0.04), C.flag.map((v) => v * span(0.6, 1.1)), MAT.flag);
    }

    // barrels about the tavern's door, as they stand in the picture
    barrel(2.2, -1.05, 0.86, 0.09); barrel(2.34, -4.6, 0.98, 0.09); barrel(2.02, -5.45, 0.9, 0.09); barrel(2.85, 0.45, 1.0, 0.09); barrel(2.9, -0.15, 0.8, 0.09);
    // the left side's things
    wheel([-3.28, 0.6, -3.1], norm([1, 0.2, 0.1]), 0.56);
    barrel(-3.15, -3.9, 0.95); crate(-3.25, 0, -11.4, 0.5, 0.15); crate(-3.27, 0.5, -11.45, 0.36, -0.3); barrel(-3.1, -12.1, 1.0); sack(-3.1, 0, -9.2, 1.1); sack(-3.2, 0, -8.7, 0.85);
    for (let k = 0; k < 16; k++) { const a = k % 5, b = Math.floor(k / 5); if (a + b < 5) rod([-3.5, 0.09 + b * 0.14, 1.3 - a * 0.17 - b * 0.08], [-3.05 + span(-0.06, 0.06), 0.09 + b * 0.14, 1.3 - a * 0.17 - b * 0.08], 0.07, C.plank.map((v) => v * span(0.8, 1.6)), MAT.plank); }
    for (const [bx, bz, k] of [[2.9, -12.6, 1.05], [2.95, -13.3, 0.85], [-3.05, -17.5, 1], [2.9, -20.5, 1]]) barrel(bx + center(bz), bz, k);
    crate(center(-10.4) + 3.0, 0.1, -10.4, 0.55, 0.4); sack(center(-16) - 3.05, 0, -16, 1.1);

    lantern(-3.08, 2.22, -2.05, -1, 0.42, 1.5);
    lantern(center(-8.6) - 2.9, 2.5, -8.6, -1, 0.6, 3.4);
    lantern(center(-13.2) - 2.85, 2.6, -13.2, -1, 0.65, 3.6);
    lantern(center(-17) + 2.55, 2.45, -17, 1, 0.65, 3.6);
    lantern(center(-23) - 2.8, 2.6, -23, -1, 0.75, 4.2);
    lantern(center(-28) + 2.5, 2.6, -28, 1, 0.75, 4.2);
    lantern(2.1, 2.5, 6.4, 1, 1.0, 2.4);
    lamp(2.25, 1.25, 2.3, L.PAL.window, 1.1, 6, 0.06, 0.0); // a low window behind the viewer: the light along his flank
    // the open sky over the start of the lane: a thin cold light on whatever faces up there
    lamp(0.4, 2.7, -0.6, L.PAL.moon, 4.6, 5, 0, 0.0);
    lamp(0.55, 1.9, 1.5, L.lin('#948cb0'), 2.2, 4, 0, 0.0); // and a grey-violet of the same sky on the side of him that is looked at
    lamp(1.15, 1.35, -0.75, L.PAL.window, 0.7, 3.4, 0.05, 0.0); // and the warm spill of the lane along his face and arm
    carriage(center(-27.5) + 2.0, -27.5, -0.32);
    // straw and grit along the walls
    for (let k = 0; k < 700; k++) { const zz = span(-22, 6), s = rnd() < 0.5 ? -1 : 1, x = center(zz) + (s > 0 ? span(1.5, 1.9) : -span(2.4, 3.3)), a = span(0, 6.28), l = span(0.03, 0.09); rod([x, 0.006, zz], [x + Math.cos(a) * l, 0.009, zz + Math.sin(a) * l], 0.0022, [0.05, 0.036, 0.018], MAT.cloth); }

    { const from = out.p.length; church(); nearer(from, 0.7); }
    for (let k = 0; k < 46; k++) { const x = span(-42, 46), zz = -span(46, 80); if (Math.abs(x - 2) < 11) continue; farHouse(x, zz, span(3, 7.5), span(1.8, 3.4), rnd() < 0.7 ? 2 : 0); }
    for (let k = 0; k < 12; k++) { const x = span(-50, 50), zz = -span(84, 110), h = span(12, 24); if (Math.abs(x) < 16) continue; box(x, h / 2, zz, 1.2, h / 2, 1.2, 0, C.stone, MAT.stone); spire(x, h, zz, 1.5, span(4, 9), C.slate); }

    // the glow that lies over the far end of the lane and up its walls
    const MIST = [0.55, 0.50, 0.55]; // the pale light that hangs in the wet air down the lane
    for (let zz = -10; zz > -50; zz -= 5.5) { fill(center(zz) - 0.4, 3.6, zz, MIST, 1.3, 7.5); fill(center(zz) + 0.8, 1.6, zz - 2.7, L.PAL.window, 0.9, 5.5); }
    // and the street's own light on the near fronts
    for (const [x, y, zz, k, R] of [[-1.3, 2.6, -1.0, 0.15, 4.5], [-1.4, 4.6, -4.2, 0.35, 4.0], [-1.6, 2.4, -10.0, 0.8, 4.5], [1.2, 3.6, -3.0, 0.4, 3.2]]) fill(x, y, zz, L.PAL.window, k, R);
    for (const [x, y, zz, k, R] of [[-0.6, 4.6, -2.6, 0.3, 5.5], [-0.4, 5.2, -9.0, 1.0, 6.5], [0.0, 5.5, -17.0, 1.1, 7.0]]) fill(x, y, zz, MIST, k, R);

    beacons();
    const a = (k) => new Float32Array(out[k]), d = { p: a('p'), n: a('n'), c: a('c'), u: a('u'), x: a('x'), g: glows() };
    out = null; return d;
  }
  /* What the painted lights give each point of the walls. */
  function glows() {
    const P = out.p, N = out.n, g = new Float32Array(P.length);
    for (const [x, y, z, r, gg, b, R] of fills) {
      const R2 = R * R;
      for (let i = 0; i < P.length; i += 3) {
        const dx = x - P[i]; if (dx > R || dx < -R) continue;
        const dz = z - P[i + 2]; if (dz > R || dz < -R) continue;
        const dy = y - P[i + 1], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= R2) continue;
        const q = r2 / R2, w = (1 - q * q) * (1 - q * q), face = Math.abs(dx * N[i] + dy * N[i + 1] + dz * N[i + 2]) / Math.sqrt(r2 + 1e-6);
        const k = (w * (0.3 + 0.7 * face)) / (r2 * 0.35 + 1);
        g[i] += r * k; g[i + 1] += gg * k; g[i + 2] += b * k;
      }
    }
    return g;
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
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU; layout(location=4) in vec4 aX; layout(location=5) in vec3 aG;
    out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU; out vec4 vX; out vec3 vG;
    void main() {
      vec3 p = aP; int m = int(aC.a + .5);
      // things that hang or stand and move: x the height they hang from, y how far, z their own time
      if ((m == 9 || m == 10 || m == 1 || m == 7) && aX.y > 0.) {
        float k = max(0., aX.x - p.y);
        float w = sin(uCam.w * 1.3 + aX.z) + .45 * sin(uCam.w * 3.1 + aX.z * 2. + p.x * 4.);
        p.z += w * aX.y * k;
      }
      vP = p; vN = aN; vC = aC; vU = aU; vX = aX; vG = aG; gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform sampler2D uPlaster, uWood, uStone;
    in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vU; in vec4 vX; in vec3 vG; out vec4 o;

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
      int m = int(vC.a + .5); vec3 V = normalize(uCam.xyz - vP);
      vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N; // thin things are seen from either side
      if (m == 6) { float f = .92 + .08 * sin(uCam.w * 13. + vP.x * 7.) * sin(uCam.w * 7.7 + vP.z * 3.); o = vec4(vC.rgb * f, 1.); return; }
      if (m == 16) { // the tavern's room: its light is painted in; grain, and a flicker
        float g = .72 + .56 * texture(uNoise, vec2(vP.x + vP.z, vP.y) * .9).r, f = .94 + .06 * sin(uCam.w * 11. + vP.z * 2.) * sin(uCam.w * 6.3 + vP.y * 3.);
        o = vec4(vC.rgb * g * f, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return; }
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
      c += s.albedo * vG * (uMoonDir.w > .5 ? 1. : mix(.6, 1.4, clamp(dot(s.N, normalize(N + vec3(0., .35, 0.))), 0., 1.)));
      // the edge of things catches the cold sky
      float e = pow(1. - max(dot(s.N, V), 0.), 4.); c += skyBase(reflect(-V, s.N)) * e * wet * .10 * s.ao;
      o = vec4(c, 1.);
    }`;

  /* People: one shape drawn for each who has it. walk below 0 does not occur; drinkers have their own fragments. */
  const FIG_VS = () => `${L.FRAME}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aK;
    layout(location=3) in vec4 aA; // x, floor, z, turn
    layout(location=4) in vec4 aB; // scale, gait or own time, how much walking, head turned
    layout(location=5) in vec3 aDye;
    uniform float uNeck, uDrinker; uniform vec3 uHide; // where the wolf is: whoever stands between him and the eye is faded out
    out vec3 vP; out vec3 vN; out vec3 vC; out float vAo; out float vGone; flat out int vPart;
    void main() {
      vec3 p = aP * .001, n = aN; int part = int(aK.x + .5);
      float side = p.x < 0. ? 3.14159 : 0., t = uCam.w;
      // legs swing from the hip, the forward foot lifting
      if (part == 1 && p.y < .88) { float a = sin(aB.y + side) * .38 * aB.z, r = .88 - p.y; p.z += sin(a) * r; p.y += (1. - cos(a)) * r + max(0., cos(aB.y + side)) * .07 * aB.z * clamp(r, 0., 1.); }
      // the cloak sways after them, and everyone breathes and shifts
      float low = clamp((1.1 - p.y) / .8, 0., 1.);
      if (uDrinker < .5) {
        if (part != 1) p.z += sin(aB.y * 2. + p.x * 7.) * .02 * low * aB.z + sin(t * 1.1 + aB.y + p.x * 5.) * .006 * low;
        p.y += abs(cos(aB.y)) * .03 * aB.z * step(.2, p.y);
        p.x += sin(t * .7 + aB.y) * .012 * p.y * (1. - aB.z);
      } else {
        float up = clamp((p.y - .62) / .6, 0., 1.);
        p.z += sin(t * .63 + aB.y) * .035 * up * up; p.x += sin(t * .47 + aB.y * 2.) * .025 * up * up; p.y += sin(t * 1.9 + aB.y) * .004 * up;
      }
      // the head turns on the neck
      float w = smoothstep(uNeck - .03, uNeck + .08, p.y), c = cos(aB.w * w), s = sin(aB.w * w);
      p.x -= 0.; vec2 q = vec2(p.x, p.z); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); p.xz = mix(p.xz, q, step(.001, w)); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
      float cs = cos(aA.w), sn = sin(aA.w);
      p *= aB.x;
      vP = vec3(aA.x + p.x * cs - p.z * sn, aA.y + p.y, aA.z + p.x * sn + p.z * cs);
      vN = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);
      vC = part == 1 ? vec3(.012, .008, .006) : part == 2 ? (uDrinker < .5 ? vec3(.13, .078, .056) : vec3(.20, .10, .062)) : part == 3 ? vec3(.001) : part == 4 ? aDye * 1.35 + .004
         : part == 5 ? vec3(.028, .015, .008) : part == 6 ? vec3(.050, .026, .012) : part == 7 ? vec3(.16, .14, .12) : aDye;
      vAo = aK.y / 255.; vPart = part; vGone = 0.;
      if (uDrinker < .5) {
        vec2 a = uCam.xz, ab = uHide.xz - a, to = aA.xz - a;
        float u = clamp(dot(to, ab) / max(dot(ab, ab), 1e-3), 0., 1.), off = length(to - ab * u);
        vGone = max(smoothstep(2.1, 1.6, length(to)), smoothstep(1.25, .85, off) * smoothstep(.97, .85, u));
      }
      gl_Position = uViewProj * vec4(vP, 1.);
    }`;
  const FIG_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform float uDrinker; in vec3 vP; in vec3 vN; in vec3 vC; in float vAo; in float vGone; flat in int vPart; out vec4 o;
    void main() {
      clipMirror(vP);
      if (vGone > 0. && vGone > hash12(gl_FragCoord.xy)) discard;
      vec3 V = normalize(uCam.xyz - vP), N = normalize(vN); if (dot(N, V) < 0.) N = normalize(N - 2. * dot(N, V) * V);
      float weave = texture(uNoise, vec2(vP.x + vP.z, vP.y) * 1.9).r;
      vec3 albedo = vC * (vPart == 2 ? .9 + .2 * weave : .55 + .9 * weave);
      if (uDrinker > .5) { // by candle, lamp and hearth: the same lights that are painted on the room
        vec3 c = albedo * vec3(${ROOM_AMB.join(', ')}) * vAo * .7;
        float flick = .93 + .07 * sin(uCam.w * 11.) * sin(uCam.w * 6.3);
        float e = pow(1. - max(dot(N, V), 0.), 2.6);
        ${ROOM.map((l) => `{ vec3 t = vec3(${turned(l[0], l[2]).toFixed(2)}, ${l[1].toFixed(2)}, ${l[2].toFixed(2)}) - vP; float r2 = dot(t, t); vec3 Ld = t * inversesqrt(r2 + 1e-4), E = vec3(${l[3].toFixed(2)}, ${l[4].toFixed(2)}, ${l[5].toFixed(2)}) / (.3 + r2 * 1.5) * flick;
          c += albedo * E * clamp(dot(N, Ld) * .9 + .1, 0., 1.) * (.3 + .7 * vAo) * (vPart == 2 ? 1. : .8);
          c += E * e * clamp(dot(N, Ld) * .7 + .45, 0., 1.) * clamp(-dot(V, Ld) + .55, 0., 1.) * (.02 + albedo * .5) * vAo; }`).join('\n        ')}
        o = vec4(c, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return;
      }
      Surf s; s.P = vP; s.N = N; s.albedo = albedo; s.rough = vPart == 7 ? .35 : .72; s.f0 = vPart == 2 ? .018 : .012; s.ao = vAo * (.5 + .5 * smoothstep(0., 1.3, vP.y)); s.rim = .045;
      vec3 c = shade(s);
      // a warm edge from the windows along the lane, on the side of each that is turned to them
      c += vec3(.028, .012, .0045) * pow(1. - max(dot(N, V), 0.), 2.5) * (.4 + .6 * abs(N.x)) * vAo;
      o = vec4(c, 1.);
    }`;

  const GROUND_VS = () => `${L.FRAME} layout(location=0) in vec3 aP; out vec3 vP; void main() { vP = aP; gl_Position = uViewProj * vec4(aP, 1.); }`;
  const GROUND_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform sampler2D uCobble, uReflect;
    in vec3 vP; out vec4 o;
    const float TILE = ${PAVE.toFixed(1)}, DEEP = .018;
    float centre(float z) { float k = min(z - ${BEND_AT.toFixed(1)}, 0.); return k * k * ${BEND.toFixed(4)}; }
    /* the foot of the kerb on the right, as kerb() has it */
    float kerbAt(float z) { return z > -2. ? 1.92 : z > -6. ? mix(1.92, 1.55, (-2. - z) / 4.) : z > -10. ? mix(1.55, 2.75, (-6. - z) / 4.) : 2.75; }
    /* The mirror picture drawn out up and down into a long streak, narrow across. Squares are averaged, so that
     * a small bright window stays a bright streak and does not melt into the dark round it. */
    vec3 mirrored(vec2 uv, float len, float lod) {
      vec3 c = vec3(0.); float w = 0.;
      float jit = hash12(gl_FragCoord.xy) - .5;
      int reach = uMoonCol.w > .5 ? 8 : 4;
      for (int i = -reach; i <= reach; i++) {
        float f = (float(i) + jit) / float(reach), k = 1. - abs(f) * .8;
        vec3 t = textureLod(uReflect, uv + vec2(f * len * .03, f * len), lod + abs(f) * 1.2).rgb;
        k = max(k, 0.); c += t * t * k; w += k;
      }
      return sqrt(c / w);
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
      // water: a film over everything, standing in broad shallow puddles and running in the two gutters
      float lie = texture(uNoise, w * .052 + .11).r * .62 + texture(uNoise, w * .17 + .4).g * .38;
      float rut = exp(-pow((abs(rel - .1) - .95) / .26, 2.));
      float toKerb = rel - (kerbAt(vP.z) - .2), toLeft = rel + 2.95;
      float gutR = smoothstep(.17, .05, abs(toKerb)), gutL = smoothstep(.17, .05, abs(toLeft)), gut = max(gutR, gutL);
      float level = smoothstep(.42, .62, lie + rut * .09) * .70 + .30;
      level = max(level, gut * 1.2) * uWet.x;
      float water = smoothstep(-.02, .045, level - h);
      vec2 slope = (t.rg - .5) * .75;
      float grit = texture(uNoise, w * 2.9).a, fine = texture(uNoise, w * 8.3).b, broad = texture(uNoise, w * .9 + .3).r;
      slope += vec2(fine - .5, grit - .5) * .34 + (vec2(texture(uNoise, w * .8).g, texture(uNoise, w * .8 + .5).b) - .5) * .22;
      slope *= (1. - water);
      slope.x -= (toKerb * gutR + toLeft * gutL) * 1.3 * (1. - water);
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
      // wind over the standing water, and the run of it in the gutters
      vec2 wind = vec2(texture(uNoise, w * .9 + uCam.w * vec2(.02, .05)).r, texture(uNoise, w * .9 + .5 - uCam.w * vec2(.04, .01)).g) - .5;
      vec2 flow = vec2(texture(uNoise, vec2(w.x * 3., w.y * .8 - uCam.w * .5)).r - .5, 0.) * gut;
      slope += (ripple * .10 + wind * .02 + flow * .22) * water;
      slope += ripple * .04 * (1. - water);

      vec3 N = normalize(vec3(slope.x, 1., slope.y)), P = vec3(vP.x, 0., vP.z);
      float tone = t.a, worn = smoothstep(.5, .9, h), joint = smoothstep(.12, .34, h);
      vec3 albedo = mix(vec3(.010, .009, .011), vec3(.050, .038, .034), smoothstep(.15, .9, tone)) * (.45 + 1.1 * grit) * (.7 + .6 * fine);
      albedo = mix(vec3(.006, .005, .005), albedo, joint) * mix(1., .4, water);
      float ao = mix(mix(.3, 1., joint), 1., water) * mix(1., .5, smoothstep(2.2, 3.1, abs(rel)));
      // the middle of the lane, where the sky and the moon can be seen from the stones
      float middle = exp(-pow((rel - .25) / 1.5, 2.));
      vec3 c = albedo * mix(uGndAmb.rgb, uSkyAmb.rgb, .85) * ao;
      // the moon: small cold glints, not a sheet
      float nl = dot(N, uMoonDir.xyz), sh = moonShadow(P, N);
      float spark = smoothstep(.46, .74, texture(uNoise, w * 1.9 + .7).g * .6 + fine * .4);
      if (nl > 0.) c += uMoonCol.rgb * sh * (albedo * nl * .8 + min(ggx(N, V, uMoonDir.xyz, mix(.24, .1, water), .018), 3.) * middle * spark * joint * 1.0);
      // lamps and windows: their light on the stone, and a long streak of each running toward the viewer
      vec3 R = reflect(-V, normalize(vec3(slope.x * .42, 1., slope.y * .55)));
      vec2 Rf = normalize(R.xz + 1e-5); float Ry = R.y / max(length(R.xz), .05);
      float fres = .025 + .975 * pow(1. - max(dot(N, V), 0.), 5.);
      float polish = mix(.25 + 1.3 * smoothstep(.2, .85, tone), .9, water) * mix(.12, 1., max(joint, water));
      vec3 streak = vec3(0.);
      for (int i = 0; i < lampCount(); i++) {
        vec3 to = uLampPos[i].xyz - P; float flat_ = max(length(to.xz), .05), r2 = dot(to, to), Rm = uLampPos[i].w, x = r2 / (Rm * Rm);
        vec3 col = uLampCol[i].rgb;
        float d = dot(N, to) * inversesqrt(r2);
        float win = clamp(1. - x * x, 0., 1.);
        if (d > 0.) c += col * (win * win / (r2 + 1.)) * albedo * d * ao;
        if (dot(Rf, to.xz) <= 0.) continue;
        float off = (Rf.x * to.z - Rf.y * to.x) / (.085 + .012 * flat_), el = (Ry - to.y / flat_) / (.07 + .22 * to.y / flat_);
        streak += col * exp(-off * off - el * el) / (1. + flat_ * flat_ * .006);
      }
      c += streak * vec3(.95, .82, .80) * polish * (.08 + fres * .9) * uWet.x;
      if (uMoonDir.w < .5) {
        // the mirror under the street, pushed about by the lean of each stone
        vec2 push = slope * mix(vec2(.05, .085), vec2(.018, .03), water);
        float len = mix(.075 + .03 * (1. - worn), .05, water) + .02 * smoothstep(2., 12., dist);
        vec3 r = mirrored(gl_FragCoord.xy * uRes.zw + push, len, mix(2.2, .8, water));
        float warm = clamp((r.r - r.b * 1.15) * 5., 0., 1.), lum = dot(r, vec3(.3, .5, .2));
        // the dull sky hardly shows; lamps and windows carry far on the wet
        vec3 refl = r * mix(.10 + .42 * middle * smoothstep(.38, .72, broad) + .12 * water, 1.5 + 2.2 * smoothstep(.04, .5, lum), warm);
        refl *= mix(vec3(1.), vec3(.92, .80, .80), warm) / (1. + max(refl.r - .5, 0.) * .5); // old amber, not gold
        float amount = clamp(mix(fres * 1.7 + .05, fres * 2.0 + .10, water), 0., .8);
        // the joints stay dark lines even under the film, and tear the streaks into pieces
        c += refl * amount * polish * mix(.4, 1., smoothstep(.05, .45, h)) * uWet.x * mix(1., .55, smoothstep(2.4, 3.2, abs(rel)));
        // the cold of the sky lying on the wet crowns of the stones down the middle
        float sheen = middle * joint * (1. - .6 * water) * smoothstep(.34, .70, broad * .7 + tone * .5) * (.35 + .65 * spark);
        c += (uHorizon.rgb * .85 + uMoonCol.rgb * .25) * (.18 + fres * 2.6) * sheen * sh * uWet.x;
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
  /* The paving: uneven courses across the lane of broad worn slabs and rounded stones, some of them two small
   * ones where one was lost, pitted, tilted and here and there cracked. One tile is PAVE metres, 10 courses. */
  const COBBLE = `${BAKE_HEAD}
    const float ROWS = 10., SIZE = ${PAVE.toFixed(1)};
    float course(float i, float u) { float r = mod(i, ROWS); return (i + (h2(vec2(r, 3.)).x - .5) * .6 + (vn(vec2(u * 11., r), vec2(11., ROWS)) - .5) * .36) / ROWS; }
    float side(float j, float n, float r, float v) { float c = mod(j, n); return j + (h2(vec2(c, r + 7.)).x - .5) * .62 + (vn(vec2(v * 48., c + r * 13.), vec2(48., 997.)) - .5) * .22; }
    vec2 paving(vec2 uv) {
      uv += (vec2(fbm(uv, vec2(17.)), fbm(uv + .37, vec2(17.))) - .5) * .012;
      float i = floor(uv.y * ROWS); float lo = course(i, uv.x), hi = course(i + 1., uv.x);
      if (uv.y < lo) { i -= 1.; hi = lo; lo = course(i, uv.x); } else if (uv.y >= hi) { i += 1.; lo = hi; hi = course(i + 1., uv.x); }
      float r = mod(i, ROWS), n = 5. + floor(h2(vec2(r, 11.)).y * 4.), x = uv.x * n + h2(vec2(r, 5.)).x;
      float j = floor(x), a = side(j, n, r, uv.y), b = side(j + 1., n, r, uv.y);
      if (x < a) { j -= 1.; b = a; a = side(j, n, r, uv.y); } else if (x >= b) { j += 1.; a = b; b = side(j + 1., n, r, uv.y); }
      vec2 id = vec2(mod(j, n), r), k = h2(id + 3.), k2 = h2(id + 19.);
      float px = (x - a) / n, qx = (b - x) / n, py = uv.y - lo, qy = hi - uv.y;
      if (k2.x > .85) { // two small ones
        float m = (lo + hi) * .5 + (k2.y - .5) * .02 + (vn(uv * vec2(40.), vec2(40.)) - .5) * .012;
        if (uv.y < m) { qy = m - uv.y; id += 31.; } else { py = uv.y - m; id += 57.; }
        k = h2(id + 3.);
      }
      vec2 half_ = vec2(px + qx, py + qy) * .5 * SIZE, q = vec2(px - qx, py - qy) * .5 * SIZE;
      float round_ = min(half_.x, half_.y) * mix(.2, .85, k.x * k.x);
      vec2 d = abs(q) - (half_ - round_);
      float e = round_ - length(max(d, 0.)) - min(max(d.x, d.y), 0.) - .009 + (fbm(uv, vec2(64.)) - .5) * .035;
      float grit = fbm(uv, vec2(150.));
      float tone = clamp(h2(id + 5.).x * .85 + (fbm(uv, vec2(30.)) - .5) * .8 + .08, 0., 1.);
      if (e <= 0.) return vec2(.04 + .2 * grit, tone * .5);
      vec2 s = q / max(half_, vec2(.02));
      float h = .34 + .40 * pow(smoothstep(0., mix(.02, .055, k.y), e), .55) + .02 * (1. - dot(s, s) * .5) + dot(s, h2(id + 9.) - .5) * .08;
      h += (fbm(uv, vec2(44.)) - .5) * .30 + (grit - .5) * .10;
      if (k.y > .7) h -= .22 * smoothstep(.006, 0., abs(dot(q, normalize(h2(id + 23.) - .5)) + (fbm(uv, vec2(36.)) - .5) * .07));
      return vec2(clamp(h, 0., 1.), tone);
    }
    void main() {
      float e = 3. / 1024.; vec2 c = paving(vUV); // the lean from one side only: the bake is three looks, not five
      float dx = paving(vUV + vec2(e, 0.)).x - c.x, dy = paving(vUV + vec2(0., e)).x - c.x;
      o = vec4(clamp(.5 - vec2(dx, dy) * 1.9, 0., 1.), c);
    }`;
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
      vec3 m = normalize(vec3(.142, .4395, -1.030)), c = skyBase(d) * vec3(.50, .54, .57); // where the disc is seen: clear of the church, to its upper right
      float a = max(dot(d, m), 0.);
      vec2 p = d.xz / (max(d.y, 0.) + .2); p.y *= 1.5;
      vec2 wind = uCam.w * vec2(.0021, .0006);
      vec2 warp = vec2(fbm(p * .23 + wind), fbm(p * .23 + .41 + wind * 1.4)) - .5;
      float n = fbm(p * .15 + warp * .34 + wind);
      float torn = fbm(p * .52 + warp * .8 + wind * 2.6);
      float cover = smoothstep(.39, .66, n + (torn - .5) * .75) * smoothstep(-.02, .14, d.y);
      float thick = smoothstep(.50, .78, n + (torn - .5) * .3);
      // the moon
      vec3 rx = normalize(cross(m, vec3(0., 1., 0.))), ry = cross(rx, m); vec2 md = vec2(dot(d - m, rx), dot(d - m, ry)) / .047; float r = length(md);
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
      vec3 moon = vec3(.97, 1.04, 1.13) * (.74 + .26 * limb) * mix(vec3(1.), vec3(.38, .44, .55), mare) * (.90 + .26 * texture(uNoise, md * .9).b - .12 * crater + .25 * ray);
      c = mix(c * .72, moon * .72, disc);
      c += vec3(.19, .26, .36) * (exp(-max(r - 1., 0.) * 2.6) * .2 + exp(-max(r - 1., 0.) * .55) * .12 + pow(a, 30.) * .03) * (1. - disc) * step(0., dot(d, m));
      // clouds: dark bellies, edges lit where they pass near the moon
      vec3 belly = uZenith.rgb * .45 + uHorizon.rgb * .05;
      float near_ = pow(a, 14.), edge = 1. - thick;
      vec3 cloud = belly * (.35 + 1.5 * torn * torn) + uMoonCol.rgb * (near_ * edge * .42 + edge * edge * .03 * torn + .003);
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
  const BY_TAVERN = `float byTavern(vec3 p) { return 1. - .5 * step(1.2, p.x) * step(-6., p.z) * step(p.z, 2.6); }`;
  const LAMPLIGHT = `vec3 lampsOn(vec3 p) { vec3 l = vec3(0.); for (int n = 0; n < int(uWet.z); n++) { vec3 t = uLampPos[n].xyz - p; float r2 = dot(t, t), R = uLampPos[n].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.); l += uLampCol[n].rgb * (w * w / (r2 + .6)); } return l; }`;
  const RAIN_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT}
    out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float i = float(gl_InstanceID);
      vec3 h = vec3(hash12(vec2(i, 1.)), hash12(vec2(i, 2.)), hash12(vec2(i, 3.))), size = vec3(15., 9., 20.);
      vec3 p = h * size; p.y -= uCam.w * (8.0 + 3.5 * h.x); p.x += uCam.w * 1.1;
      vec3 mid = uCam.xyz + vec3(0., 1.5, -7.);
      p = mod(p - mid + size * .5, size) - size * .5 + mid;
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 fall = normalize(vec3(.18 + .025 * h.z, -1., .03)), across = normalize(cross(fall, p - uCam.xyz));
      float d = length(p - uCam.xyz);
      // long hair-thin lines: a drop is seen as the whole way it falls while the eye looks
      float len = .14 + .20 * h.y;
      float thin = .0011 + .0001 * d, wide = max(thin, d * 1.1 * uRes.w); // never thinner than a pixel, or it breaks into dots
      vec3 v = p + fall * (k.y - .5) * len + across * (k.x - .5) * wide;
      vec3 lit = lampsOn(p); vK = k;
      float glow = dot(lit, vec3(.33));
      // cool everywhere; before a lamp or a window brighter and only a little warmer
      vC = uHorizon.rgb * 2.2 + uMoonCol.rgb * .16 + mix(vec3(glow) * vec3(.92, .96, 1.08), lit, .22) * .8;
      vA = (.016 + .035 * h.z * h.z) * smoothstep(2.0, 5.5, d) * (1. - .45 * smoothstep(10., 19., d)) * uWet.y * step(0., v.y) * sqrt(thin / wide);
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const RAIN_FS = 'in float vA; in vec2 vK; in vec3 vC; out vec4 o; void main() { float a = vA * sin(3.14159 * vK.y) * (1. - abs(vK.x * 2. - 1.) * .6); o = vec4(vC * a, a * .12); }';
  const DRIP_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT} ${BY_TAVERN}
    layout(location=0) in vec4 aD; out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float T = .75 + .9 * fract(aD.w * 7.13), t = fract(uCam.w / T + aD.w) * T, fall = 4.9 * max(t - .18, 0.) * max(t - .18, 0.);
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 p = aD.xyz; p.y = max(p.y - fall, .01);
      float len = .025 + min(fall * .09, .2);
      vec3 across = normalize(cross(vec3(0., 1., 0.), p - uCam.xyz));
      vec3 v = p + vec3(0., (k.y - .5) * len, 0.) + across * (k.x - .5) * .008;
      vC = uHorizon.rgb * .9 + uMoonCol.rgb * .1 + lampsOn(p) * .55; vK = k; vA = .55 * byTavern(p) * step(fall, aD.y) * uWet.y * smoothstep(.8, 2.6, length(p - uCam.xyz));
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const SPLASH_VS = () => `${L.FRAME} ${L.NOISE} ${LAMPLIGHT} ${BY_TAVERN}
    out float vA; out vec2 vK; out vec3 vC;
    void main() {
      float i = float(gl_InstanceID), T = .26 + .2 * hash12(vec2(i, 9.)), n = floor(uCam.w / T + hash12(vec2(i, 4.))), ph = fract(uCam.w / T + hash12(vec2(i, 4.)));
      vec2 h = vec2(hash12(vec2(i, n)), hash12(vec2(n, i + 7.)));
      vec3 p = vec3(uCam.x + (h.x - .5) * 7.5, .0, uCam.z - .8 - h.y * h.y * 11.);
      // two in three fall where a lamp will show them
      int lampsN = int(uWet.z);
      if (lampsN > 0 && gl_InstanceID % 3 > 0) { vec4 at = uLampPos[(gl_InstanceID / 3) % lampsN]; p.xz = at.xz + (h - .5) * vec2(2.6, 2.6); }
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      vec3 across = normalize(cross(vec3(0., 1., 0.), p - uCam.xyz));
      float wide = .014 + .04 * ph, up = .03 * sin(3.14159 * min(ph * 1.3, 1.));
      vec3 v = p + across * (k.x - .5) * wide + vec3(0., k.y * up, 0.);
      vec3 lit = lampsOn(p + vec3(0., .1, 0.));
      vC = uHorizon.rgb * 2.6 + uMoonCol.rgb * .3 + mix(vec3(dot(lit, vec3(.33))), lit, .5) * 1.4; vK = k; vA = .10 * byTavern(p) * (1. - ph) * uWet.y;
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

  let gl = null, G = null, mesh = null, folkSets = [], floorMesh = null, dripMesh = null, fumeMesh = null, tex = null, prog = null;
  const PUFFS = 14;

  function init(ctx) {
    G = ctx.G; gl = ctx.gl;
    people();
    const d = build();
    mesh = G.mesh({ attribs: [{ loc: 0, size: 3, data: d.p }, { loc: 1, size: 3, data: d.n }, { loc: 2, size: 4, data: d.c }, { loc: 3, size: 2, data: d.u }, { loc: 4, size: 4, data: d.x }, { loc: 5, size: 3, data: d.g }] });
    folkSets = figureMeshes();
    floorMesh = G.mesh({ attribs: [{ loc: 0, size: 3, data: floor_() }] });
    dripMesh = G.mesh({ attribs: [{ loc: 1, size: 1, data: new Float32Array(4) }, { loc: 0, size: 4, data: new Float32Array(drips), divisor: 1 }] }); // four corners, one drop each
    // smoke at the chimneys, and mist lying in the far part of the lane
    const src = fumes.slice();
    for (const z of [-9, -14, -19, -25, -31]) src.push(center(z) + (z % 2 ? 1 : -1), 0.1, z, 0);
    const v = []; for (let i = 0; i < src.length; i += 4) for (let k = 0; k < PUFFS * 6; k++) v.push(src[i], src[i + 1], src[i + 2], src[i + 3]);
    fumeMesh = G.mesh({ attribs: [{ loc: 0, size: 4, data: new Float32Array(v) }] });
    prog = {
      lit: G.program('street', VS(), FS()), depth: G.program('street depth', VS(), L.DEPTH_FS), folk: G.program('people', FIG_VS(), FIG_FS()), folkDepth: G.program('people depth', FIG_VS(), L.DEPTH_FS), ground: G.program('street ground', GROUND_VS(), GROUND_FS()),
      sky: G.program('sky', SKY_VS, SKY_FS()), rain: G.program('rain', RAIN_VS(), RAIN_FS), drip: G.program('drips', DRIP_VS(), RAIN_FS),
      splash: G.program('splashes', SPLASH_VS(), SPLASH_FS), fume: G.program('smoke', FUME_VS(), FUME_FS),
    };
    tex = { cobble: G.bake(1024, 1024, COBBLE, 'cobble'), plaster: G.bake(512, 512, PLASTER, 'plaster'), wood: G.bake(512, 512, WOOD, 'wood'), stone: G.bake(512, 512, STONE, 'stone') };
    // the stones are seen at a glancing angle: sharpen them along the road
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) for (const k in tex) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex[k]); gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, k === 'cobble' ? 8 : 4); }
  }
  /* pass: 'shadow', 'mirror' or 'scene'. */
  function draw(pass, frame) {
    const p = pass === 'shadow' ? prog.depth : prog.lit; p.use();
    wolfAt[0] = frame.focus[0]; wolfAt[2] = frame.focus[2];
    if (pass === 'shadow') placeFigures(frame.time); // once a picture, before the first pass
    if (pass !== 'shadow') {
      G.bind(3, tex.plaster); G.bind(4, tex.wood); G.bind(5, tex.stone);
      gl.uniform1i(p.u.uPlaster, 3); gl.uniform1i(p.u.uWood, 4); gl.uniform1i(p.u.uStone, 5);
    }
    gl.disable(gl.CULL_FACE); mesh.draw();
    const f = pass === 'shadow' ? prog.folkDepth : prog.folk; f.use();
    if (f.u.uHide) gl.uniform3fv(f.u.uHide, frame.focus);
    for (const set of folkSets) {
      if (set.drinker && pass === 'shadow') continue; // the moon does not reach them
      if (f.u.uNeck) gl.uniform1f(f.u.uNeck, set.neck);
      if (f.u.uDrinker) gl.uniform1f(f.u.uDrinker, set.drinker ? 1 : 0);
      set.mesh.draw(set.who.length);
    }
    gl.enable(gl.CULL_FACE);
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
    door: { x: -3.2, z: -6.4, facing: Math.PI / 2 }, carriage: { x: center(-27.5) + 2.0, z: -27.5 },
    init, draw, drawSky, drawRain, update: move,
  };
})(window);
