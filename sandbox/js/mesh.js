/* Builds fixed shapes out of triangles, packed small: 24 bytes a corner.
 * Everything is given in the measures of the current frame: u along, h up, v across. frame(x, y, z, a) sets where that is in the world. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const { sin, cos, sqrt, PI } = Math;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  WW.hex = hex; WW.mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); WW.dim = (c, k) => c.map((v) => Math.min(1, v * k));

  /* Surfaces: 0 plain, 1 ground, 2 plaster, 3 thatch or tile, 4 stone, 5 window, 6 animal, 7 leaves, 8 trunk, 9 water, 10 timber. */
  WW.mesh = function (room) {
    let cap = room || 3072, n = 0, buf = new ArrayBuffer(cap * 24), f = new Float32Array(buf), b = new Uint32Array(buf), X = 0, Y = 0, Z = 0, c = 1, s = 0, lu = 0, lv = 0, nor = 0, ink = 0;
    const grow = () => { cap *= 2; const old = b; buf = new ArrayBuffer(cap * 24); f = new Float32Array(buf); b = new Uint32Array(buf); b.set(old); };
    /* What the next corners have in common, packed: the way they face with their surface, and their colour with its glow. */
    const face = (nx, nh, ny, mat) => { nor = ((nx * 127) & 255) | (((nh * 127) & 255) << 8) | (((ny * 127) & 255) << 16) | (mat << 24); }, paint = (col, em) => { ink = (col[0] * 255) | ((col[1] * 255) << 8) | ((col[2] * 255) << 16) | ((em > 3.98 ? 255 : em * 64) << 24); };
    /* A corner given in the frame. */
    function put(u, h, v) { if (n === cap) grow(); u += lu * h; v += lv * h; const o = n++ * 6; f[o] = X + u * c - v * s; f[o + 1] = Z + h; f[o + 2] = Y + u * s + v * c; b[o + 3] = nor; b[o + 4] = ink; }
    const N = [0, 0, 0], ball = new Float64Array(600);
    /* The normal of three corners in the frame, turned to the side of `hint` (up when there is none) and into the world. */
    function side(p, q, r, hint) {
      const au = q[0] - p[0], ah = q[1] - p[1], av = q[2] - p[2], du = r[0] - p[0], dh = r[1] - p[1], dv = r[2] - p[2]; let x = ah * dv - av * dh, h = av * du - au * dv, y = au * dh - ah * du; const l = sqrt(x * x + h * h + y * y) || 1;
      const k = (hint ? x * hint[0] + h * hint[1] + y * hint[2] < 0 : h < 0) ? -1 / l : 1 / l; x *= k; h *= k; y *= k; N[0] = x * c - y * s; N[1] = h; N[2] = x * s + y * c;
    }
    const m = {
      get count() { return n; },
      frame(x, y, z, a) { X = x; Y = y; Z = z || 0; c = cos(a || 0); s = sin(a || 0); lu = lv = 0; return m; },
      /* Everything after this leans: so much along u and v for every unit of height. */
      lean(u, v) { lu = u; lv = v; return m; },
      /* Corners are [u, h, v]; `hint` is roughly the way it faces, also in the frame. col may be one colour or three. */
      tri(p, q, r, col, mat, hint, em) {
        side(p, q, r, hint); const x = N[0], h = N[1], y = N[2], many = typeof col[0] !== 'number'; em = em || 0; face(x, h, y, mat || 0);
        paint(many ? col[0] : col, em); put(p[0], p[1], p[2]); if (many) paint(col[1], em); put(q[0], q[1], q[2]); if (many) paint(col[2], em); put(r[0], r[1], r[2]);
      },
quad(p, q, r, t, col, mat, hint, em) { // flat ones share a normal; bent ones get one for each half
        const many = typeof col[0] !== 'number'; if (many) { m.tri(p, q, r, [col[0], col[1], col[2]], mat, hint, em); m.tri(p, r, t, [col[0], col[2], col[3]], mat, hint, em); return; }
        side(p, q, r, hint); face(N[0], N[1], N[2], mat || 0); paint(col, em || 0); put(p[0], p[1], p[2]); put(q[0], q[1], q[2]); put(r[0], r[1], r[2]); if (mat === 1) { side(p, r, t, hint); face(N[0], N[1], N[2], 1); } put(p[0], p[1], p[2]); put(r[0], r[1], r[2]); put(t[0], t[1], t[2]);
      },
      /* skip: letters of the faces to leave out, from n s w e t b (n is the -v side, w the -u side). */
      box(u0, h0, v0, u1, h1, v1, col, mat, em, skip) {
        const k = skip || (h0 <= 0.5 ? 'b' : ''); mat = mat || 0; paint(col, em || 0);
        const six = (nu, nh, nv, a, b2, d, e, g, h, i, j, l, o, q, r) => { face(nu * c - nv * s, nh, nu * s + nv * c, mat); put(a, b2, d); put(e, g, h); put(i, j, l); put(a, b2, d); put(i, j, l); put(o, q, r); };
        if (!k.includes('n')) six(0, 0, -1, u0, h0, v0, u1, h0, v0, u1, h1, v0, u0, h1, v0); if (!k.includes('s')) six(0, 0, 1, u0, h0, v1, u1, h0, v1, u1, h1, v1, u0, h1, v1);
        if (!k.includes('w')) six(-1, 0, 0, u0, h0, v0, u0, h0, v1, u0, h1, v1, u0, h1, v0); if (!k.includes('e')) six(1, 0, 0, u1, h0, v0, u1, h0, v1, u1, h1, v1, u1, h1, v0);
        if (!k.includes('t')) six(0, 1, 0, u0, h1, v0, u1, h1, v0, u1, h1, v1, u0, h1, v1); if (!k.includes('b')) six(0, -1, 0, u0, h0, v0, u1, h0, v0, u1, h0, v1, u0, h0, v1);
      },
      /* A flat picture on a wall. k is the wall: 0 the +v side, 1 the -v side, 2 the +u side, 3 the -u side; `at` how far out it lies; t runs along the wall. */
      pane(k, at, t0, t1, h0, h1, col, mat, em) {
        const nu = k === 2 ? 1 : k === 3 ? -1 : 0, nv = k === 0 ? 1 : k === 1 ? -1 : 0, w = k === 0 || k === 2 ? at : -at; face(nu * c - nv * s, 0, nu * s + nv * c, mat || 0); paint(col, em || 0);
        if (k < 2) { put(t0, h0, w); put(t1, h0, w); put(t1, h1, w); put(t0, h0, w); put(t1, h1, w); put(t0, h1, w); } else { put(w, h0, t0); put(w, h0, t1); put(w, h1, t1); put(w, h0, t0); put(w, h1, t1); put(w, h1, t0); }
      },
      /* A beam on a wall, sticking out from `at` to `to`. ends: draw its two ends as well. */
      beam(k, at, to, t0, t1, h0, h1, col, mat, ends) {
        const skip = (k === 0 ? 'n' : k === 1 ? 's' : k === 2 ? 'w' : 'e') + (ends ? '' : k < 2 ? 'we' : 'ns'); if (k === 0) m.box(t0, h0, at, t1, h1, to, col, mat, 0, skip); else if (k === 1) m.box(t0, h0, -to, t1, h1, -at, col, mat, 0, skip); else if (k === 2) m.box(at, h0, t0, to, h1, t1, col, mat, 0, skip); else m.box(-to, h0, t0, -at, h1, t1, col, mat, 0, skip);
      },
      /* A ledge to hold on to: its upper side at h, worn pale. */
      ledge(k, at, to, t0, t1, h, thick, col, pale, mat, ends) {
        const skip = (k === 0 ? 'n' : k === 1 ? 's' : k === 2 ? 'w' : 'e') + (ends ? '' : k < 2 ? 'we' : 'ns'), top = 'nswebt'.replace('t', ''), b = k === 0 ? [t0, at, t1, to] : k === 1 ? [t0, -to, t1, -at] : k === 2 ? [at, t0, to, t1] : [-to, t0, -at, t1]; m.box(b[0], h - thick, b[1], b[2], h, b[3], col, mat, 0, skip + 't'); m.box(b[0], h - thick, b[1], b[2], h, b[3], pale, mat, 0, top);
      },
      /* From one rectangle [u0, v0, u1, v1] at height ha to another at hb. */
      taper(a, ha, d, hb, col, mat, top) {
        const p = (r, h) => [[r[0], h, r[1]], [r[2], h, r[1]], [r[2], h, r[3]], [r[0], h, r[3]]], A = p(a, ha), T = p(d, hb), H = [[0, 0.4, -1], [1, 0.4, 0], [0, 0.4, 1], [-1, 0.4, 0]];
        for (let i = 0; i < 4; i++) m.quad(A[i], A[(i + 1) % 4], T[(i + 1) % 4], T[i], col, mat, H[i]); if (top !== false) m.quad(T[0], T[1], T[2], T[3], col, mat, [0, 1, 0]);
      },
      /* A pitched roof over [-hw..hw] x [-hd..hd], ridge along u, hanging over by `o`. wall: colour of the two ends. low: colour toward the eaves. */
      gable(hw, hd, eave, rise, o, col, mat, wall, wmat, low) {
        const lo = eave - (rise * o) / hd, e = o * 0.7, d = low || col, C = [d, d, col, col]; for (const k of [-1, 1]) m.quad([-hw - e, lo, k * (hd + o)], [hw + e, lo, k * (hd + o)], [hw + e, eave + rise, 0], [-hw - e, eave + rise, 0], C, mat, [0, 1, k]);
        if (wall) for (const k of [-1, 1]) m.tri([k * hw, eave, -hd], [k * hw, eave, hd], [k * hw, eave + rise, 0], wall, wmat || 2, [k, 0, 0]);
      },
      /* The edge of a pitched roof, where paws take hold: a pale worn strip on top, a board in front and its underside. It ends `o` past the wall, no further,
       * because the hold is at the wall. thick: how deep the board hangs. hide: which of the four sides nobody sees, numbered like the walls of a pane. */
      brim(hw, hd, eave, rise, o, thick, pale, front, mat, hide, straw) { // straw: the roof itself is seen from below as well, so the board needs no underside
        const sl = rise / hd, lo = eave - sl * o, U = hw + o, V = hd + o, r = eave + rise, dark = WW.dim(front, 0.6), up = 0.5, w = 4;
        for (const k of [0, 1]) { if (hide && hide[k]) continue; const s = k ? -1 : 1; m.quad([-U, lo + up, s * V], [U, lo + up, s * V], [U, eave + sl * w + up, s * (hd - w)], [-U, eave + sl * w + up, s * (hd - w)], pale, mat, [0, 1, s]); m.quad([-U, lo - thick, s * V], [U, lo - thick, s * V], [U, lo + up, s * V], [-U, lo + up, s * V], front, mat, [0, 0, s]); if (!straw) m.quad([-U, lo - thick, s * (hd - 0.5)], [U, lo - thick, s * (hd - 0.5)], [U, lo - thick, s * V], [-U, lo - thick, s * V], dark, mat, [0, -1, 0]); }
        for (const k of [2, 3]) { if (hide && hide[k]) continue; const s = k === 3 ? -1 : 1; for (const q of [-1, 1]) { m.quad([s * U, lo + up, q * V], [s * U, r + up, 0], [s * (hw - w), r + up, 0], [s * (hw - w), lo + up, q * V], pale, mat, [0, 1, q]); m.quad([s * U, lo - thick, q * V], [s * U, lo + up, q * V], [s * U, r + up, 0], [s * U, r - thick - 1, 0], front, mat, [s, 0, 0]); } }
      },
      /* A roof falling to all four sides; with run === hd it comes to a point on a square. */
      hip(hw, hd, eave, rise, run, o, col, mat, low) {
        const lo = eave - (rise * o) / run, d = low || col, W = hw + o, D = hd + o, w = Math.max(0, hw - run), e = Math.max(0, hd - run), t = eave + rise, C = [d, d, col, col];
        for (const k of [-1, 1]) { m.quad([-W, lo, k * D], [W, lo, k * D], [w, t, k * e], [-w, t, k * e], C, mat, [0, 1, k]); m.quad([k * W, lo, -D], [k * W, lo, D], [k * w, t, e], [k * w, t, -e], C, mat, [k, 1, 0]); }
      },
      /* A lumpy ball of n by k faces. low: colour of its underside. */
      blob(u, h, v, ru, rh, rv, col, nn, k, mat, low) {
        const B = ball; let q = 0; for (let j = 0; j <= k; j++) { const e = (j / k - 0.5) * PI, ce = cos(e), se = sin(e); for (let i = 0; i <= nn; i++) { const a = ((i % nn) / nn) * 2 * PI, w = 1 + 0.16 * sin((i % nn) * 12.9 + j * 78.2 + u + X); B[q++] = u + cos(a) * ce * ru * w; B[q++] = h + se * rh; B[q++] = v + sin(a) * ce * rv * w; } }
        const C = []; for (let j = 0; j <= k; j++) C.push(low ? WW.mixc(low, col, j / k) : col); const half = (a, d, e, ca, cd, ce) => { // seen from outside the corners always run the same way round
          const au = B[d] - B[a], ah = B[d + 1] - B[a + 1], av = B[d + 2] - B[a + 2], du = B[e] - B[a], dh = B[e + 1] - B[a + 1], dv = B[e + 2] - B[a + 2], x = av * dh - ah * dv, y = au * dv - av * du, z = ah * du - au * dh, l = 1 / (sqrt(x * x + y * y + z * z) || 1); face((x * c - z * s) * l, y * l, (x * s + z * c) * l, mat); paint(ca, 0); put(B[a], B[a + 1], B[a + 2]); if (cd !== ca) paint(cd, 0); put(B[d], B[d + 1], B[d + 2]); if (ce !== cd) paint(ce, 0); put(B[e], B[e + 1], B[e + 2]); };
        for (let j = 0; j < k; j++) for (let i = 0; i < nn; i++) { const a = (j * (nn + 1) + i) * 3, d = a + 3, g = a + (nn + 1) * 3, e = g + 3; if (j) half(a, d, e, C[j], C[j], C[j + 1]); if (j < k - 1) half(a, e, g, C[j], C[j + 1], C[j + 1]); }
      },
      /* A round post from radius r0 at height h0 to r1 at h1. cap: close the top. */
      trunk(u, v, h0, r0, h1, r1, col, mat, sides, cap2) { const k = sides || 7; for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI, d = ((i + 1) / k) * 2 * PI, ca = cos(a), sa = sin(a), cd = cos(d), sd = sin(d), A = [u + ca * r1, h1, v + sa * r1], D = [u + cd * r1, h1, v + sd * r1]; m.quad([u + ca * r0, h0, v + sa * r0], [u + cd * r0, h0, v + sd * r0], D, A, col, mat === undefined ? 8 : mat, [cos((a + d) / 2), 0.1, sin((a + d) / 2)]); if (cap2) m.tri([u, h1, v], A, D, col, mat, [0, 1, 0]); } },
      /* A thin round limb between two places, for branches, poles and ropes. */
      limb(p, q, r0, r1, col, mat, sides) {
        const dx = q[0] - p[0], dh = q[1] - p[1], dy = q[2] - p[2], l = sqrt(dx * dx + dh * dh + dy * dy) || 1, up = Math.abs(dh / l) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let ax = up[1] * dy - up[2] * dh, ah = up[2] * dx - up[0] * dy, ay = up[0] * dh - up[1] * dx; const g = sqrt(ax * ax + ah * ah + ay * ay) || 1; ax /= g; ah /= g; ay /= g; const bx = (dh * ay - dy * ah) / l, bh = (dy * ax - dx * ay) / l, by = (dx * ah - dh * ax) / l, k = sides || 4;
        for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * 2 * PI, d = ((i + 1.5) / k) * 2 * PI, w = (o, r, t) => [o[0] + (ax * cos(t) + bx * sin(t)) * r, o[1] + (ah * cos(t) + bh * sin(t)) * r, o[2] + (ay * cos(t) + by * sin(t)) * r], e = (a + d) / 2; m.quad(w(p, r0, a), w(p, r0, d), w(q, r1, d), w(q, r1, a), col, mat, [ax * cos(e) + bx * sin(e), ah * cos(e) + bh * sin(e), ay * cos(e) + by * sin(e)]); }
      },
      done() { return { data: buf.slice(0, n * 24), n }; },
      /* Start again in the same room. */
      clear() { n = 0; return m; },
    };
    return m;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
