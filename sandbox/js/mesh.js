/* Builds fixed shapes out of triangles, packed small: 24 bytes a corner.
 * Everything is given in the measures of the current frame: u along, h up, v across. frame(x, y, z, a) sets where that is in the world. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const { sin, cos, sqrt, PI } = Math;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  WW.hex = hex; WW.mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); WW.dim = (c, k) => c.map((v) => Math.min(1, v * k));

  /* Surfaces: 0 plain, 1 ground, 2 plaster, 3 thatch or tile, 4 stone, 5 window, 6 animal, 7 leaves, 8 trunk, 9 water, 10 timber. */
  WW.mesh = function () {
    let cap = 6144, n = 0, buf = new ArrayBuffer(cap * 24), f = new Float32Array(buf), b = new Uint8Array(buf), X = 0, Y = 0, Z = 0, c = 1, s = 0;
    function vert(x, h, y, nx, nh, ny, col, mat, em) {
      if (n === cap) { cap *= 2; const old = b; buf = new ArrayBuffer(cap * 24); f = new Float32Array(buf); b = new Uint8Array(buf); b.set(old); }
      const o = n * 6, q = n * 24; n++; f[o] = x; f[o + 1] = h; f[o + 2] = y; b[q + 12] = nx * 127; b[q + 13] = nh * 127; b[q + 14] = ny * 127; b[q + 15] = mat;
      b[q + 16] = col[0] * 255; b[q + 17] = col[1] * 255; b[q + 18] = col[2] * 255; b[q + 19] = Math.min(255, (em || 0) * 64);
    }
    const m = {
      get count() { return n; },
      frame(x, y, z, a) { X = x; Y = y; Z = z || 0; c = cos(a || 0); s = sin(a || 0); return m; },
      /* Corners are [u, h, v]; `hint` is roughly the way it faces, also in the frame. col may be one colour or three. */
      tri(p, q, r, col, mat, hint, em) {
        const P = [p, q, r].map((t) => [X + t[0] * c - t[2] * s, Z + t[1], Y + t[0] * s + t[2] * c]), a = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], d = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        let nx = a[1] * d[2] - a[2] * d[1], nh = a[2] * d[0] - a[0] * d[2], ny = a[0] * d[1] - a[1] * d[0]; const l = sqrt(nx * nx + nh * nh + ny * ny) || 1; nx /= l; nh /= l; ny /= l;
        if (hint) { const hx = hint[0] * c - hint[2] * s, hy = hint[0] * s + hint[2] * c; if (nx * hx + nh * hint[1] + ny * hy < 0) { nx = -nx; nh = -nh; ny = -ny; } } else if (nh < 0) { nx = -nx; nh = -nh; ny = -ny; }
        const many = Array.isArray(col[0]); for (let i = 0; i < 3; i++) vert(P[i][0], P[i][1], P[i][2], nx, nh, ny, many ? col[i] : col, mat || 0, em);
      },
      quad(p, q, r, t, col, mat, hint, em) { const many = Array.isArray(col[0]); m.tri(p, q, r, many ? [col[0], col[1], col[2]] : col, mat, hint, em); m.tri(p, r, t, many ? [col[0], col[2], col[3]] : col, mat, hint, em); },
      /* skip: letters of the faces to leave out, from n s w e t b (n is the -v side, w the -u side). */
      box(u0, h0, v0, u1, h1, v1, col, mat, em, skip) {
        const k = skip || (h0 <= 0.5 ? 'b' : ''), no = (x) => k.includes(x);
        if (!no('n')) m.quad([u0, h0, v0], [u1, h0, v0], [u1, h1, v0], [u0, h1, v0], col, mat, [0, 0, -1], em); if (!no('s')) m.quad([u0, h0, v1], [u1, h0, v1], [u1, h1, v1], [u0, h1, v1], col, mat, [0, 0, 1], em);
        if (!no('w')) m.quad([u0, h0, v0], [u0, h0, v1], [u0, h1, v1], [u0, h1, v0], col, mat, [-1, 0, 0], em); if (!no('e')) m.quad([u1, h0, v0], [u1, h0, v1], [u1, h1, v1], [u1, h1, v0], col, mat, [1, 0, 0], em);
        if (!no('t')) m.quad([u0, h1, v0], [u1, h1, v0], [u1, h1, v1], [u0, h1, v1], col, mat, [0, 1, 0], em); if (!no('b')) m.quad([u0, h0, v0], [u1, h0, v0], [u1, h0, v1], [u0, h0, v1], col, mat, [0, -1, 0], em);
      },
      /* From one rectangle [u0, v0, u1, v1] at height ha to another at hb. */
      taper(a, ha, d, hb, col, mat, top) {
        const p = (r, h) => [[r[0], h, r[1]], [r[2], h, r[1]], [r[2], h, r[3]], [r[0], h, r[3]]], A = p(a, ha), T = p(d, hb), H = [[0, 0.4, -1], [1, 0.4, 0], [0, 0.4, 1], [-1, 0.4, 0]];
        for (let i = 0; i < 4; i++) m.quad(A[i], A[(i + 1) % 4], T[(i + 1) % 4], T[i], col, mat, H[i]); if (top !== false) m.quad(T[0], T[1], T[2], T[3], col, mat, [0, 1, 0]);
      },
      /* A pitched roof over [-hw..hw] x [-hd..hd], ridge along u, hanging over by `o`. wall: colour of the two ends. */
      gable(hw, hd, eave, rise, o, col, mat, wall, wmat) {
        const lo = eave - (rise * o) / hd, e = o * 0.7; m.quad([-hw - e, lo, -hd - o], [hw + e, lo, -hd - o], [hw + e, eave + rise, 0], [-hw - e, eave + rise, 0], col, mat, [0, 1, -1]); m.quad([-hw - e, lo, hd + o], [hw + e, lo, hd + o], [hw + e, eave + rise, 0], [-hw - e, eave + rise, 0], col, mat, [0, 1, 1]);
        if (wall) for (const k of [-1, 1]) m.tri([k * hw, eave, -hd], [k * hw, eave, hd], [k * hw, eave + rise, 0], wall, wmat || 2, [k, 0, 0]);
      },
      /* A lumpy ball of n by k faces. */
      blob(u, h, v, ru, rh, rv, col, nn, k, mat) {
        const at = (i, j) => { const a = (i / nn) * 2 * PI, e = (j / k - 0.5) * PI, w = 1 + 0.16 * sin(i * 12.9 + j * 78.2 + u + X); return [u + cos(a) * cos(e) * ru * w, h + sin(e) * rh, v + sin(a) * cos(e) * rv * w]; };
        for (let j = 0; j < k; j++) for (let i = 0; i < nn; i++) { const a = at(i, j), d = at((i + 1) % nn, j), e = at((i + 1) % nn, j + 1), g = at(i, j + 1), t = [(a[0] + e[0]) / 2 - u, (a[1] + e[1]) / 2 - h, (a[2] + e[2]) / 2 - v]; if (j) m.tri(a, d, e, col, mat, t); if (j < k - 1) m.tri(a, e, g, col, mat, t); }
      },
      /* A round post from radius r0 at height h0 to r1 at h1. */
      trunk(u, v, h0, r0, h1, r1, col, mat, sides) { const k = sides || 7; for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI, d = ((i + 1) / k) * 2 * PI, p = (q, r, h) => [u + cos(q) * r, h, v + sin(q) * r]; m.quad(p(a, r0, h0), p(d, r0, h0), p(d, r1, h1), p(a, r1, h1), col, mat === undefined ? 8 : mat, [cos((a + d) / 2), 0.1, sin((a + d) / 2)]); } },
      done() { return { data: buf.slice(0, n * 24), n }; },
    };
    return m;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
