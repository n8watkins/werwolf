/* Builds fixed shapes out of triangles, packed small: 24 bytes a corner.
 * Everything is given in the measures of the current frame: u along, h up, v across. frame(x, y, z, a) sets where that is in the world. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const { sin, cos, sqrt, hypot, PI } = Math;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  WW.hex = hex; WW.mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); WW.dim = (c, k) => c.map((v) => Math.min(1, v * k));

  /* The fewest triangles for a square of land, given as n by n fields with [height, r, g, b] at every corner, row after row. A field folds from its first corner to its last,
   * as the ground under one's feet does. Nowhere is it further than `slack` off the height or `tone` off the colour, at the corners and in the middle of every field.
   * Corners are put in one by one where it is worst, and the triangles round them turned so that they stay plump. The rim depends on the rim alone: the next square finds
   * the same corners on it, so nothing gapes. Answers a list of corners, three to a triangle. */
  WW.land = function (n, V, slack, tone) {
    const M = n + 1, X = (p) => p % M, Y = (p) => (p / M) | 0, area = (a, b, c) => (X(b) - X(a)) * (Y(c) - Y(a)) - (X(c) - X(a)) * (Y(b) - Y(a)), { abs, max, min } = Math, used = new Set([0, n, n * M, M * M - 1]);
    const off = (P, a, b, c, u, v, q) => { const A = V[a], B = V[b], C = V[c]; let e = abs(P[0] - u * A[0] - v * B[0] - q * C[0]) / slack; for (let k = 1; k < 4; k++) e = max(e, abs(P[k] - u * A[k] - v * B[k] - q * C[k]) / tone); return e; }, mid = (p) => V[p].map((v, k) => (v + V[p + M + 1][k]) / 2);
    /* A triangle, with the corner of a field that helps most where it is furthest off, once somebody asks. */
    const tri = (a, b, c) => ({ a, b, c, p: -1, e: -1 }), worst = (t) => { const { a, b, c } = t, A = area(a, b, c), x0 = X(a), y0 = Y(a), x1 = X(b) - x0, y1 = Y(b) - y0, x2 = X(c) - x0, y2 = Y(c) - y0; t.e = 0;
      for (let y = min(y0, Y(b), Y(c)), Y1 = max(y0, Y(b), Y(c)); y <= Y1; y++) for (let x = min(x0, X(b), X(c)), X1 = max(x0, X(b), X(c)); x <= X1; x++) for (const h of [0, 0.5]) { const dx = x + h - x0, dy = y + h - y0, v = dx * y2 - x2 * dy, q = x1 * dy - dx * y1, u = A - v - q; if (u < 0 || v < 0 || q < 0) continue; let p = y * M + x; if (h ? x === n || y === n : used.has(p)) continue; const e = off(h ? mid(p) : V[p], a, b, c, u / A, v / A, q / A); if (e <= t.e) continue; if (h) p = [p, p + 1, p + M, p + M + 1].find((k) => !used.has(k)); if (p !== undefined) { t.e = e; t.p = p; } } };
    const round = ({ a, b, c }, p) => { const ax = X(a) - X(p), ay = Y(a) - Y(p), bx = X(b) - X(p), by = Y(b) - Y(p), cx = X(c) - X(p), cy = Y(c) - Y(p); return (ax * ax + ay * ay) * (bx * cy - cx * by) - (bx * bx + by * by) * (ax * cy - cx * ay) + (cx * cx + cy * cy) * (ax * by - bx * ay) > 0; }; // does p lie in the circle through its corners?
    let T = [tri(0, n, M * M - 1), tri(0, M * M - 1, n * M)]; const put = (p) => { const rim = new Map(), keep = []; used.add(p); for (const t of T) { if (!round(t, p)) { keep.push(t); continue; } for (const [a, b] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) if (rim.has(b * M * M + a)) rim.delete(b * M * M + a); else rim.set(a * M * M + b, [a, b]); } for (const [a, b] of rim.values()) if (area(a, b, p) > 0) keep.push(tri(a, b, p)); T = keep; };
    const line = (from, step) => { const cut = (i, j) => { let e = 1, m = -1; for (let k = i + 1; k < j; k++) { const w = off(V[from + k * step], from + i * step, from + j * step, 0, (j - k) / (j - i), (k - i) / (j - i), 0); if (w > e) { e = w; m = k; } } if (m > 0) { put(from + m * step); cut(i, m); cut(m, j); } }, h = n >> 1; if (n % 2) cut(0, n); else { put(from + h * step); cut(0, h); cut(h, n); } }; // the middle of a long side always, a smaller square may end there
    line(0, 1); line(n * M, 1); line(0, M); line(n, M);
    for (;;) { let w = null; for (const t of T) { if (t.e < 0 || used.has(t.p)) worst(t); if (t.e > 1 && (!w || t.e > w.e)) w = t; } if (!w) break; put(w.p); }
    /* Where a field is drawn as two halves, they fold the right way. */
    const half = ({ a, b, c }) => { const x = min(X(a), X(b), X(c)), y = min(Y(a), Y(b), Y(c)), p = y * M + x; return area(a, b, c) === 1 && max(X(a), X(b), X(c)) === x + 1 && max(Y(a), Y(b), Y(c)) === y + 1 && [a, b, c].includes(p + 1) && [a, b, c].includes(p + M) ? ([a, b, c].includes(p) ? p : p + 0.5) : -1; }, halves = new Set(T.map(half));
    return T.flatMap((t) => { const h = half(t), p = h | 0; return h >= 0 && halves.has(p) && halves.has(p + 0.5) ? (h === p ? [p, p + 1, p + M + 1] : [p, p + M + 1, p + M]) : [t.a, t.b, t.c]; });
  };

  /* Surfaces: 0 plain, 1 ground, 2 plaster, 3 thatch or tile, 4 stone, 5 window, 6 animal, 7 leaves, 8 trunk, 9 water, 10 timber. */
  WW.mesh = function (room) {
    const dim = WW.dim;
    let cap = room || 3072, n = 0, buf = new ArrayBuffer(cap * 24), f = new Float32Array(buf), b = new Uint32Array(buf), X = 0, Y = 0, Z = 0, c = 1, s = 0, lu = 0, lv = 0, nor = 0, ink = 0;
    let cards = 0, leaf = new Uint8Array(0), place = null, turned = null; // the cards of leaves, in a list of their own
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
      /* One face of something round: P its three corners, N the way the round thing faces at each of them, C a colour for each. */
      bent(P, N, C, mat, em) { for (let i = 0; i < 3; i++) { const [x, h, y] = N[i], l = 1 / (sqrt(x * x + h * h + y * y) || 1); face((x * c - y * s) * l, h * l, (x * s + y * c) * l, mat || 0); paint(C[i], em || 0); put(P[i][0], P[i][1], P[i][2]); } },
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
      /* A beam on a wall, sticking out from `at` to `to`. ends: draw its two ends as well. less: more faces to leave out, t or b, where it lies against something. One on the ground has no underside. */
      beam(k, at, to, t0, t1, h0, h1, col, mat, ends, less) {
        const skip = (k === 0 ? 'n' : k === 1 ? 's' : k === 2 ? 'w' : 'e') + (ends ? '' : k < 2 ? 'we' : 'ns') + (less || (h0 <= 0.5 ? 'b' : '')); if (k === 0) m.box(t0, h0, at, t1, h1, to, col, mat, 0, skip); else if (k === 1) m.box(t0, h0, -to, t1, h1, -at, col, mat, 0, skip); else if (k === 2) m.box(at, h0, t0, to, h1, t1, col, mat, 0, skip); else m.box(-to, h0, t0, -at, h1, t1, col, mat, 0, skip);
      },
      /* A ledge to hold on to: its upper side at h, worn pale. ends: which of its two ends show. */
      ledge(k, at, to, t0, t1, h, thick, col, pale, mat, ends) {
        const two = k < 2 ? 'we' : 'ns', skip = (k === 0 ? 'n' : k === 1 ? 's' : k === 2 ? 'w' : 'e') + (ends ? (ends[0] ? '' : two[0]) + (ends[1] ? '' : two[1]) : two), top = 'nswebt'.replace('t', ''), b = k === 0 ? [t0, at, t1, to] : k === 1 ? [t0, -to, t1, -at] : k === 2 ? [at, t0, to, t1] : [-to, t0, -at, t1]; m.box(b[0], h - thick, b[1], b[2], h, b[3], col, mat, 0, skip + 't'); m.box(b[0], h - thick, b[1], b[2], h, b[3], pale, mat, 0, top);
      },
      /* From one rectangle [u0, v0, u1, v1] at height ha to another at hb. */
      taper(a, ha, d, hb, col, mat, top) {
        const p = (r, h) => [[r[0], h, r[1]], [r[2], h, r[1]], [r[2], h, r[3]], [r[0], h, r[3]]], A = p(a, ha), T = p(d, hb), H = [[0, 0.4, -1], [1, 0.4, 0], [0, 0.4, 1], [-1, 0.4, 0]];
        for (let i = 0; i < 4; i++) m.quad(A[i], A[(i + 1) % 4], T[(i + 1) % 4], T[i], col, mat, H[i]); if (top !== false) m.quad(T[0], T[1], T[2], T[3], col, mat, [0, 1, 0]);
      },
      /* A pitched roof over [-hw..hw] x [-hd..hd], ridge along u, hanging over by `o`. wall: colour of the two ends. low: colour toward the eaves. hide: which of the two ends nobody sees, numbered like the walls of a pane. */
      gable(hw, hd, eave, rise, o, col, mat, wall, wmat, low, hide) {
        const lo = eave - (rise * o) / hd, e = o * 0.7, d = low || col, C = [d, d, col, col]; for (const k of [-1, 1]) m.quad([-hw - e, lo, k * (hd + o)], [hw + e, lo, k * (hd + o)], [hw + e, eave + rise, 0], [-hw - e, eave + rise, 0], C, mat, [0, 1, k]);
        if (wall) for (const k of [-1, 1]) if (!hide || !hide[k > 0 ? 2 : 3]) m.tri([k * hw, eave, -hd], [k * hw, eave, hd], [k * hw, eave + rise, 0], wall, wmat || 2, [k, 0, 0]);
      },
      /* The edge of a pitched roof, where paws take hold: a pale worn strip on top, a board in front and its underside. It ends `o` past the wall, no further,
       * because the hold is at the wall. thick: how deep the board hangs. hide: which of the four sides nobody sees, numbered like the walls of a pane. */
      brim(hw, hd, eave, rise, o, thick, pale, front, mat, hide, straw, top) { // straw: the roof itself is seen from below as well, so the board needs no underside. top: the surface of the strip, when it is not that of the board
        const sl = rise / hd, lo = eave - sl * o, U = hw + o, V = hd + o, r = eave + rise, dark = WW.dim(front, 0.6), up = 0.5, w = 4;
        for (const k of [0, 1]) { if (hide && hide[k]) continue; const s = k ? -1 : 1; m.quad([-U, lo + up, s * V], [U, lo + up, s * V], [U, eave + sl * w + up, s * (hd - w)], [-U, eave + sl * w + up, s * (hd - w)], pale, mat, [0, 1, s]); m.quad([-U, lo - thick, s * V], [U, lo - thick, s * V], [U, lo + up, s * V], [-U, lo + up, s * V], front, mat, [0, 0, s]); if (!straw) m.quad([-U, lo - thick, s * (hd - 0.5)], [U, lo - thick, s * (hd - 0.5)], [U, lo - thick, s * V], [-U, lo - thick, s * V], dark, mat, [0, -1, 0]); }
        for (const k of [2, 3]) { if (hide && hide[k]) continue; const s = k === 3 ? -1 : 1; for (const q of [-1, 1]) { m.quad([s * U, lo + up, q * V], [s * U, r + up, 0], [s * (hw - w), r + up, 0], [s * (hw - w), lo + up, q * V], pale, top || mat, [0, 1, q]); m.quad([s * U, lo - thick, q * V], [s * U, lo + up, q * V], [s * U, r + up, 0], [s * U, r - thick - 1, 0], front, mat, [s, 0, 0]); } }
      },
      /* The two eaves of a tiled roof: the lowest row of slates lies on the others and ends in a line, each piece of it a little further out or in, and under it hangs a wooden gutter, open above, no further out than `o`. crook(i): a number from -1 to 1. */
      eaves(hw, hd, eave, rise, o, col, wood, hide, crook) {
        const sl = rise / hd, U = hw + o, rim = eave - sl * o + 0.5, at = (v) => eave + sl * (hd - v), n = Math.max(1, Math.round(hw / 45)), edge = WW.dim(col, 0.6), wet = WW.dim(wood, 0.45);
        for (const k of [0, 1]) { if (hide && hide[k]) continue; const s = k ? -1 : 1, V = s * (hd + o); m.quad([-U, rim, V], [U, rim, V], [U, rim - 5.5, s * (hd + 0.6)], [-U, rim - 5.5, s * (hd + 0.6)], wood, 10, [0, -0.4, s]); m.quad([-U, rim, V], [U, rim, V], [U, rim - 3, s * (hd + 0.4)], [-U, rim - 3, s * (hd + 0.4)], wet, 10, [0, 1, -s]);
          for (let i = 0; i < n; i++) { const a = -U + (2 * U * i) / n, b = -U + (2 * U * (i + 1)) / n, v = hd + 1.6 + crook(i + k * 9) * 0.9, h = at(v) + 2.2 + crook(i + k * 9 + 3) * 0.5, c = n > 1 ? WW.dim(col, 1 + crook(i + k * 5) * 0.12) : col; m.quad([a, h, s * v], [b, h, s * v], [b, at(hd - 9) + 0.7, s * (hd - 9)], [a, at(hd - 9) + 0.7, s * (hd - 9)], c, 4, [0, 1, s]); m.quad([a, h - 3, s * v], [b, h - 3, s * v], [b, h, s * v], [a, h, s * v], edge, 0, [0, 0, s]); } }
      },
      /* A roof falling to all four sides; with run === hd it comes to a point on a square. */
      hip(hw, hd, eave, rise, run, o, col, mat, low) {
        const lo = eave - (rise * o) / run, d = low || col, W = hw + o, D = hd + o, w = Math.max(0, hw - run), e = Math.max(0, hd - run), t = eave + rise, C = [d, d, col, col];
        for (const k of [-1, 1]) { if (w) m.quad([-W, lo, k * D], [W, lo, k * D], [w, t, k * e], [-w, t, k * e], C, mat, [0, 1, k]); else m.tri([-W, lo, k * D], [W, lo, k * D], [0, t, k * e], [d, d, col], mat, [0, 1, k]); if (e) m.quad([k * W, lo, -D], [k * W, lo, D], [k * w, t, e], [k * w, t, -e], C, mat, [k, 1, 0]); else m.tri([k * W, lo, -D], [k * W, lo, D], [k * w, t, 0], [d, d, col], mat, [k, 1, 0]); }
      },
      /* A lumpy ball of n by k faces. low: colour of its underside. into: a bigger ball [u, h, v, ru, rh, rv] it grows out of, what lies inside that one is not drawn. flat: closed below by a level floor instead of a point, for a third fewer faces there. */
      blob(u, h, v, ru, rh, rv, col, nn, k, mat, low, into, flat) {
        const B = ball; let q = 0; for (let j = 0; j <= k; j++) { const e = (j / k - 0.5) * PI, ce = cos(e), se = flat && j === 1 ? -0.72 : sin(e); for (let i = 0; i <= nn; i++) { const a = ((i % nn) / nn) * 2 * PI, w = 1 + 0.16 * sin((i % nn) * 12.9 + j * 78.2 + u + X); B[q++] = u + cos(a) * ce * ru * w; B[q++] = h + se * rh; B[q++] = v + sin(a) * ce * rv * w; } }
        const C = []; for (let j = 0; j <= k; j++) C.push(low ? WW.mixc(low, col, j / k) : col); const deep = (q) => into && B[q + 1] > into[1] - into[4] * 0.45 && hypot((B[q] - into[0]) / into[3], (B[q + 1] - into[1]) / into[4], (B[q + 2] - into[2]) / into[5]) < 0.8, half = (a, d, e, ca, cd, ce) => { if (deep(a) && deep(d) && deep(e)) return; // seen from outside the corners always run the same way round
          const au = B[d] - B[a], ah = B[d + 1] - B[a + 1], av = B[d + 2] - B[a + 2], du = B[e] - B[a], dh = B[e + 1] - B[a + 1], dv = B[e + 2] - B[a + 2], x = av * dh - ah * dv, y = au * dv - av * du, z = ah * du - au * dh, l = 1 / (sqrt(x * x + y * y + z * z) || 1); face((x * c - z * s) * l, y * l, (x * s + z * c) * l, mat); paint(ca, 0); put(B[a], B[a + 1], B[a + 2]); if (cd !== ca) paint(cd, 0); put(B[d], B[d + 1], B[d + 2]); if (ce !== cd) paint(ce, 0); put(B[e], B[e + 1], B[e + 2]); };
        for (let j = 0; j < k; j++) for (let i = 0; i < nn; i++) { const a = (j * (nn + 1) + i) * 3, d = a + 3, g = a + (nn + 1) * 3, e = g + 3; if (j) half(a, d, e, C[j], C[j], C[j + 1]); if (flat && j === 0) { if (i > 0 && i < nn - 1) half((nn + 1) * 3, e, g, C[1], C[1], C[1]); } else if (j < k - 1) half(a, e, g, C[j], C[j + 1], C[j + 1]); }
      },
      /* A tuft of leaves with few faces: a ring of n corners below, a smaller one above it, turned by half a step, and flat between them. low and into as in a blob: the bigger ball may be flat below. */
      tuft(u, h, v, ru, rh, rv, col, n, mat, low, into) {
        const ring = (y, r, t) => Array.from({ length: n }, (_, i) => { const a = ((i + t) / n) * 2 * PI, w = r * (1 + 0.16 * sin(i * 12.9 + y * 78.2 + u + X)); return [u + cos(a) * ru * w, h + rh * (y + 0.12 * sin(i * 7.1 + X)), v + sin(a) * rv * w]; }), L = ring(-0.45, 0.98, 0), U = ring(0.6, 0.72, 0.5), lo = low || dim(col, 0.8), up = [0, 1, 0], down = [0, -1, 0];
        const deep = (p) => into && p[1] > into[1] - into[4] * 0.45 && hypot((p[0] - into[0]) / into[3], (p[1] - into[1]) / into[4], (p[2] - into[2]) / into[5]) < 0.8, f = (p, q, r, c, d) => { if (!(deep(p) && deep(q) && deep(r))) m.tri(p, q, r, c, mat, d || [p[0] + q[0] + r[0] - 3 * u, 0.3 * ru, p[2] + q[2] + r[2] - 3 * v]); };
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; f(L[i], L[j], U[i], [lo, lo, col]); f(U[i], L[j], U[j], [col, lo, col]); if (i > 1) { f(U[0], U[i - 1], U[i], col, up); f(L[0], L[i - 1], L[i], lo, down); } }
      },
      /* A round post from radius r0 at height h0 to r1 at h1. With r1 0 it runs to a point, for half the triangles: good where the thin end is out of sight. cap: close the top. */
      trunk(u, v, h0, r0, h1, r1, col, mat, sides, cap2) { const k = sides || 7; for (let i = 0; i < k; i++) { const a = (i / k) * 2 * PI, d = ((i + 1) / k) * 2 * PI, ca = cos(a), sa = sin(a), cd = cos(d), sd = sin(d), A = [u + ca * r1, h1, v + sa * r1], D = [u + cd * r1, h1, v + sd * r1], P = [u + ca * r0, h0, v + sa * r0], Q = [u + cd * r0, h0, v + sd * r0], n = [cos((a + d) / 2), 0.1, sin((a + d) / 2)], q = mat === undefined ? 8 : mat; if (r1) m.quad(P, Q, D, A, col, q, n); else m.tri(P, Q, A, col, q, n); if (cap2) m.tri([u, h1, v], A, D, col, mat, [0, 1, 0]); } },
      /* A thin round limb between two places, for branches, poles and ropes. */
      limb(p, q, r0, r1, col, mat, sides) {
        const dx = q[0] - p[0], dh = q[1] - p[1], dy = q[2] - p[2], l = sqrt(dx * dx + dh * dh + dy * dy) || 1, up = Math.abs(dh / l) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let ax = up[1] * dy - up[2] * dh, ah = up[2] * dx - up[0] * dy, ay = up[0] * dh - up[1] * dx; const g = sqrt(ax * ax + ah * ah + ay * ay) || 1; ax /= g; ah /= g; ay /= g; const bx = (dh * ay - dy * ah) / l, bh = (dy * ax - dx * ay) / l, by = (dx * ah - dh * ax) / l, k = sides || 4;
        for (let i = 0; i < k; i++) { const a = ((i + 0.5) / k) * 2 * PI, d = ((i + 1.5) / k) * 2 * PI, w = (o, r, t) => [o[0] + (ax * cos(t) + bx * sin(t)) * r, o[1] + (ah * cos(t) + bh * sin(t)) * r, o[2] + (ay * cos(t) + by * sin(t)) * r], e = (a + d) / 2, n = [ax * cos(e) + bx * sin(e), ah * cos(e) + bh * sin(e), ay * cos(e) + by * sin(e)]; if (r1) m.quad(w(p, r0, a), w(p, r0, d), w(q, r1, d), w(q, r1, a), col, mat, n); else m.tri(w(p, r0, a), w(p, r0, d), q, col, mat, n); }
      },
      /* One card with a picture of leaves on it (js/country.js, TILE), `size` wide and high round its middle; grass and herbs stand on it. face: which way it looks, along: where the right side of the picture points, level when left out. light: which way it counts as facing for the light, up to `face`. */
      card(u, h, v, size, tile, face, along, light, col) {
        if (cards === leaf.length / 24) { const old = leaf; leaf = new Uint8Array(old.length * 2 || 6144); leaf.set(old); place = new Float32Array(leaf.buffer); turned = new Int8Array(leaf.buffer); }
        let [a0, a1, a2] = face, [x0, x1, x2] = along || [a2, 0, -a0]; if (hypot(x0, x1, x2) < 1e-3) x0 = 1; let y0 = a1 * x2 - a2 * x1, y1 = a2 * x0 - a0 * x2, y2 = a0 * x1 - a1 * x0; let l = hypot(y0, y1, y2); if (l < 1e-3) { y0 = 0; y1 = 1; y2 = 0; l = 1; } y0 /= l; y1 /= l; y2 /= l; l = hypot(a0, a1, a2) || 1; a0 /= l; a1 /= l; a2 /= l; x0 = y1 * a2 - y2 * a1; x1 = y2 * a0 - y0 * a2; x2 = y0 * a1 - y1 * a0;
        [x0, x2, y0, y2, a0, a2] = [x0 * c - x2 * s, x0 * s + x2 * c, y0 * c - y2 * s, y0 * s + y2 * c, a0 * c - a2 * s, a0 * s + a2 * c]; const t = x0 + y1 + a2; let q; // three axes to one quaternion
        if (t > 0) { const k = sqrt(t + 1) * 2; q = [(y2 - a1) / k, (a0 - x2) / k, (x1 - y0) / k, k / 4]; } else if (x0 > y1 && x0 > a2) { const k = sqrt(1 + x0 - y1 - a2) * 2; q = [k / 4, (y0 + x1) / k, (a0 + x2) / k, (y2 - a1) / k]; } else if (y1 > a2) { const k = sqrt(1 + y1 - x0 - a2) * 2; q = [(y0 + x1) / k, k / 4, (a1 + y2) / k, (a0 - x2) / k]; } else { const k = sqrt(1 + a2 - x0 - y1) * 2; q = [(a0 + x2) / k, (a1 + y2) / k, k / 4, (x1 - y0) / k]; }
        const o = cards++ * 24, g = light || face; place[o / 4] = X + u * c - v * s; place[o / 4 + 1] = Z + h; place[o / 4 + 2] = Y + u * s + v * c; turned[o + 12] = (g[0] * c - g[2] * s) * 127; turned[o + 13] = g[1] * 127; turned[o + 14] = (g[0] * s + g[2] * c) * 127; turned[o + 15] = tile; for (let i = 0; i < 3; i++) leaf[o + 16 + i] = Math.min(255, col[i] * 255); leaf[o + 19] = Math.max(1, Math.min(255, Math.round(size / 4))); for (let i = 0; i < 4; i++) turned[o + 20 + i] = q[i] * 127;
      },
      get cards() { return cards; },
      done() { const r = { data: buf.slice(0, n * 24), n }; if (cards) r.cards = leaf.slice(0, cards * 24); return r; },
      /* Start again in the same room. */
      clear() { n = cards = 0; return m; },
    };
    return m;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
