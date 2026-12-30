/* The country outside the walls in the new look: what grows there, and the ground it grows on.
 * Leaves, needles, grass and straw are flat cards with a picture cut out of them. A card is 24 bytes in a list of its own (mesh.js, `card`), and one program draws them all.
 * The pictures are drawn here once, out of triangles, onto one sheet of 4 by 4 (TILE). The ground knows its paths from a second picture, painted from the ways, trails and yards of the world, so no strip of colour with a hard edge lies on it.
 * With ?look=old there is no WW.country, and draw.js and draw_wood.js build the trees and paths they always built. The trees inside the walls stay as they are: the night street does not change. */
(function (root) {
  const WW = (root.WW = root.WW || {}); WW.country = null; if (!WW.look) return;
  const { max, min, hypot, abs, cos, sin, sqrt, round, asin, atan2, PI } = Math, TAU = PI * 2, EAST = 6150; // EAST: up to here, on the map, everything is drawn by this file

  /* What is on the sheet. OAK, BIRCH and FIR are whole trees for far away and always turn to whoever looks. From grass to weed a card stands on its lower edge, the last three lie flat or hang freely. */
  const TILE = { oak: 0, birch: 1, fir: 2, hazel: 3, twigs: 4, OAK: 5, BIRCH: 6, FIR: 7, grass: 8, dry: 9, fern: 10, reed: 11, weed: 12, litter: 13, straw: 14, yew: 15 };

  // ---- The sheet: every picture is a list of triangles [x, y, light, brown] in a square from 0 to 1 -------------------------------
  /* light: .5 leaves the colour of the card as it is. brown: how much of the colour of bark is in it. */
  function* draw() { // stops at every `yield`, so that the menu can answer meanwhile
    const out = []; let seed = 7, X = 0, Y = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), R = (a, b) => a + (b - a) * rnd(), put = (p, l, b) => out.push((X + min(0.995, max(0.005, p[0]))) / 4, (Y + min(0.995, max(0.005, p[1]))) / 4, l, b), tri = (p, q, r, l, b) => { put(p, l, b); put(q, l, b); put(r, l, b); };
    const at = (n) => { X = n % 4; Y = (n / 4) | 0; seed = 7 + n * 7919; };
    const twig = (a, b, w0, w1, l, k) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy) || 1, x = -dy / d, y = dx / d; tri([a[0] + x * w0, a[1] + y * w0], [a[0] - x * w0, a[1] - y * w0], [b[0] - x * w1, b[1] - y * w1], l, k); tri([a[0] + x * w0, a[1] + y * w0], [b[0] - x * w1, b[1] - y * w1], [b[0] + x * w1, b[1] + y * w1], l, k); };
    /* One leaf from its stalk on. S: how wide it is at each step along it. The half that turns to the light is lighter. */
    const leaf = (x, y, a, len, wide, S, l, k) => { const c = cos(a), s = sin(a), n = S.length + 1, P = (t, w) => [x + c * len * t - s * wide * w, y + s * len * t + c * wide * w]; for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const w0 = i ? S[i - 1] * e : 0, w1 = i < n - 1 ? S[i] * e : 0, t0 = i / n, t1 = (i + 1) / n, L = l * (e * c > 0 ? 1.12 : 0.84); if (w0) tri(P(t0, 0), P(t0, w0), P(t1, w1), L, k); if (w1) tri(P(t0, 0), P(t1, w1), P(t1, 0), L, k); } };
    const LOBED = [0.8, 0.5, 1, 0.55, 0.7], OVAL = [0.75, 1, 0.7], POINT = [0.95, 0.75, 0.35];
    /* A spray: twigs from the middle outward, and leaves to both sides of them, the lower ones darker. */
    const spray = (n, arms, reach, many, len, wide, S, hang, bare) => {
      at(n); const L = []; for (let i = 0; i < arms; i++) { const a = (i / arms) * TAU + R(-0.35, 0.35), r = reach * R(0.72, 1.08), mid = [0.5 + cos(a) * r * 0.5 + R(-0.03, 0.03), 0.5 + sin(a) * r * 0.5 + R(-0.03, 0.03)], tip = [0.5 + cos(a) * r, 0.5 + sin(a) * r - hang * r]; twig([0.5, 0.5], mid, 0.008, 0.006, 0.36, 1); twig(mid, tip, 0.006, 0.002, 0.40, 1);
        for (const e of [-1, 1, -1, 1]) { const b = a + e * R(0.4, 1.1), q = r * R(0.3, 0.6), end = [mid[0] + cos(b) * q, mid[1] + sin(b) * q - hang * q]; twig(mid, end, 0.003, 0.0012, 0.38, 1); for (let j = 0; j < many * 0.6; j++) { const t = R(0.25, 1.05); L.push([mid[0] + (end[0] - mid[0]) * t, mid[1] + (end[1] - mid[1]) * t, b + (rnd() < 0.5 ? -1 : 1) * R(0.3, 1.2)]); } }
        for (let j = 0; j < many; j++) { const t = R(0.25, 1.08), o = t < 0.5 ? [0.5, 0.5] : mid, z = t < 0.5 ? mid : tip, k = t < 0.5 ? t * 2 : t * 2 - 1; L.push([o[0] + (z[0] - o[0]) * k, o[1] + (z[1] - o[1]) * k, a + (rnd() < 0.5 ? -1 : 1) * R(0.3, 1.15)]); } }
      L.forEach(([x, y, a], i) => { if (rnd() < bare) return; const u = i / L.length, q = R(0.75, 1.15), h = hang ? a * 0.6 - PI * 0.2 : a; leaf(x + R(-0.012, 0.012), y + R(-0.012, 0.012), h, len * q, wide * q * R(0.6, 1), S, 0.30 + 0.24 * u + R(-0.05, 0.10), rnd() < 0.16 ? R(0.3, 0.7) : R(0, 0.16)); });
      if (bare < 0.5) for (let i = 0; i < 11; i++) leaf(0.5 + R(-0.05, 0.05), 0.5 + R(-0.05, 0.05), R(0, TAU), len * R(0.8, 1.2), wide * R(0.7, 1), S, R(0.36, 0.58), R(0, 0.16)); /* over the middle, where bare twigs would meet like the spokes of a wheel */
    };
    spray(TILE.oak, 10, 0.41, 20, 0.056, 0.017, LOBED, 0, 0.10); yield 0; spray(TILE.birch, 9, 0.41, 20, 0.036, 0.012, POINT, 0.35, 0.18); spray(TILE.hazel, 9, 0.40, 14, 0.066, 0.025, OVAL, 0, 0.16); spray(TILE.twigs, 10, 0.44, 8, 0.050, 0.016, LOBED, 0, 0.68);
    yield 0; spray(TILE.yew, 13, 0.42, 26, 0.050, 0.007, OVAL, 0.1, 0); yield 0;
    { /* A bough of a fir, from the trunk at the left to its tip at the right: side twigs that hang a little, needles all round. */
      at(TILE.fir); const line = (t) => [0.02 + 0.95 * t, 0.60 - 0.12 * t + 0.10 * t * t], needles = (a, b, n, len) => { const d = atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + rnd()) / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e = i % 2 ? 1 : -1, h = d + e * R(0.5, 1.0), q = len * R(0.7, 1.1) * (1 - 0.35 * t); twig(p, [p[0] + cos(h) * q, p[1] + sin(h) * q], 0.0042, 0.0012, R(0.30, 0.62), 0); } };
      for (let i = 0; i < 21; i++) { const t = 0.06 + 0.92 * (i / 21), p = line(t), k = Math.pow(sin(PI * min(1, 0.22 + t * 0.80)), 0.8); for (const e of [-1, 1]) { const a = e * R(0.50, 1.20), q = 0.37 * k * R(0.42, 1.12), end = [p[0] + cos(a) * q, p[1] + sin(a) * q * 0.95 - 0.045 * k]; twig(p, end, 0.0045, 0.0015, 0.30, 0.8); needles(p, end, 44, 0.026); for (const o of [0.35, 0.6, 0.8]) { const c = [p[0] + (end[0] - p[0]) * o, p[1] + (end[1] - p[1]) * o], b = a + (rnd() < 0.5 ? -1 : 1) * R(0.4, 0.8), g = q * R(0.18, 0.36), f = [c[0] + cos(b) * g, c[1] + sin(b) * g - 0.02]; twig(c, f, 0.003, 0.001, 0.30, 0.8); needles(c, f, 18, 0.022); } } } for (let i = 0; i < 12; i++) twig(line(i / 12), line((i + 1) / 12), 0.011 * (1 - i / 15), 0.011 * (1 - (i + 1) / 15), 0.34, 1); needles(line(0.2), line(1), 90, 0.028);
    }
    /* Whole trees as one sees them from afar: limbs, and little clumps of leaves on them. */
    const clump = (x, y, r, n, l, len) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), d = r * sqrt(rnd()), h = R(0, TAU), q = len * R(0.7, 1.4); leaf(x + cos(a) * d, y + sin(a) * d * 0.85, h, q, q * 0.36, [1], l * (0.82 + 0.4 * (sin(a) * d / r * 0.5 + 0.5)) + R(-0.05, 0.05), rnd() * 0.2); } };
    const whole = (n, wide, low, top, count, len, pale) => {
      at(n); twig([0.5, 0], [0.5, low + 0.1], 0.026, 0.018, pale ? 0.95 : 0.36, 1); const tips = []; for (let i = 0; i < 13; i++) { const a = PI * (0.06 + 0.88 * ((i + 0.5) / 13)) + R(-0.08, 0.08), from = [0.5, low - 0.02 + 0.16 * sin(a) * rnd()], r = R(0.75, 1), end = [0.5 + cos(a) * wide * r, low + 0.10 + sin(a) * (top - low - 0.16) * r]; twig(from, end, 0.014, 0.003, pale ? 0.7 : 0.33, 1); tips.push(end, [(from[0] + end[0]) / 2 + R(-0.05, 0.05), (from[1] + end[1]) / 2 + R(-0.02, 0.06)]); }
      for (let i = 0; i < 16; i++) { const a = R(0, TAU), d = sqrt(rnd()) * 0.85; tips.push([0.5 + cos(a) * d * wide * 0.9, (low + top) / 2 + 0.05 + sin(a) * d * (top - low) * 0.42]); } tips.sort((p, q) => q[1] - p[1]).reverse(); tips.forEach((p, i) => clump(p[0], p[1], R(0.065, 0.105), count, 0.34 + 0.24 * (p[1] - low) / (top - low) + 0.03 * (i / tips.length), len));
    };
    yield 0; whole(TILE.OAK, 0.41, 0.30, 0.96, 90, 0.019, false); yield 0; whole(TILE.BIRCH, 0.27, 0.32, 0.97, 54, 0.014, true);
    /* The fir from afar: boughs at any height and to any side, those that come toward us short and lighter. Each hangs, and lifts its tip; the needles hang from it in fringes. Boughs at even steps would be a saw. */
    yield 0; { at(TILE.FIR); twig([0.5, 0], [0.5, 0.985], 0.017, 0.002, 0.32, 1); const B = []; for (let i = 0; i < 120; i++) { const t = Math.pow((i + rnd()) / 120, 1.15), a = R(0, TAU); B.push([t, cos(a), sin(a)]); } B.sort((p, q) => p[2] - q[2] || p[0] - q[0]);
      for (const [t, u, front] of B) { const y = 0.13 + 0.85 * t, L = (0.41 * Math.pow(1 - t, 0.86) + 0.012) * (rnd() < 0.16 ? R(0.45, 0.7) : R(0.78, 1.08)), w = u * L, drop = L * (R(0.20, 0.42) + 0.22 * max(0, front)), P = (k) => [0.5 + w * k, y - drop * sin(k * 2.0) / 0.95 * (1 - 0.18 * k * k)], l = 0.30 + 0.14 * front, n = 14 + round(70 * L); for (let j = 0; j < 4; j++) twig(P(j / 4), P((j + 1) / 4), 0.0046 * (1 - j / 5), 0.0046 * (1 - (j + 1) / 5), 0.26, 0.7);
        for (let j = 0; j < n; j++) { const k = 0.10 + 0.92 * (j + rnd()) / n, p = P(k), q = R(0.016, 0.044) * (1 - 0.45 * k) * (0.5 + 0.5 * min(1, L * 5)); twig(p, [p[0] + (u < 0 ? -1 : 1) * q * R(-0.1, 0.9), p[1] - q * R(0.35, 1)], 0.0046, 0.0012, l + R(-0.08, 0.16), 0); } } }
    /* Blades: each bends over to one side and gets thinner. */
    const blade = (x, w, h, lean, l, k) => { let p = [x, 0], a = PI / 2 - lean * 0.3; const n = 4; for (let i = 0; i < n; i++) { const q = [p[0] + cos(a) * h / n, p[1] + sin(a) * h / n]; twig(p, q, w * (1 - i / n), w * (1 - (i + 1) / n), l * (0.62 + 0.14 * (i + 1)), k); p = q; a -= lean * 0.42; } return p; };
    yield 0; at(TILE.grass); for (let i = 0; i < 120; i++) { const x = 0.5 + (rnd() + rnd() - 1) * 0.40; blade(x, R(0.004, 0.008), R(0.35, 0.92) * (1 - 0.7 * abs(x - 0.5)), (x - 0.5) * 2.0 + R(-0.5, 0.5), R(0.30, 0.62), rnd() < 0.3 ? R(0.3, 0.8) : R(0, 0.2)); }
    at(TILE.dry); for (let i = 0; i < 64; i++) { const x = 0.5 + (rnd() + rnd() - 1) * 0.36, l = R(0.42, 0.80), k = R(0.25, 0.8), p = blade(x, R(0.0025, 0.005), R(0.45, 0.98), (x - 0.5) * 1.6 + R(-0.4, 0.4), l, k); if (i % 3 === 0) for (let j = 0; j < 7; j++) leaf(p[0] - 0.003 * j, p[1] - 0.012 * j, PI / 2 + (j % 2 ? 0.35 : -0.35), 0.020, 0.0035, [1], l * 0.9, k); }
    at(TILE.fern); for (let i = 0; i < 9; i++) { const side = (i / 8) * 2 - 1, h = R(0.62, 0.95) * (1 - 0.25 * abs(side)), n = 22; let p = [0.5 + side * 0.03, 0], a = PI / 2 - side * 0.55; const l = R(0.34, 0.58), k = rnd() < 0.4 ? R(0.4, 0.8) : R(0, 0.3); for (let j = 0; j < n; j++) { const q = [p[0] + cos(a) * h / n, p[1] + sin(a) * h / n], t = j / n, w = 0.17 * sin(PI * min(1, 0.12 + t * 0.9)) * (1 - 0.35 * t); twig(p, q, 0.004, 0.003, 0.34, 0.8); if (j > 2) for (const e of [-1, 1]) leaf(q[0], q[1], a + e * 1.15, w, 0.012, [1, 0.6], l * (e > 0 ? 1.08 : 0.86), k); p = q; a -= side * 0.055 + (side >= 0 ? 0.02 : -0.02); } }
    at(TILE.reed); for (let i = 0; i < 46; i++) { const x = 0.5 + (rnd() * 2 - 1) * 0.36, p = blade(x, R(0.005, 0.010), R(0.5, 0.97), R(-0.35, 0.35), R(0.36, 0.66), R(0.2, 0.7)); if (i % 6 === 0) twig([p[0], p[1] - 0.10], p, 0.012, 0.010, 0.28, 1); }
    at(TILE.weed); for (let i = 0; i < 11; i++) { const x = 0.5 + (rnd() * 2 - 1) * 0.30, h = R(0.4, 0.92), lean = R(-0.18, 0.18), k = R(0.1, 0.7), l = R(0.32, 0.55); twig([x, 0], [x + lean * h, h], 0.007, 0.003, 0.32, 0.7); for (let j = 1; j < 9; j++) { const t = j / 9; for (const e of [-1, 1]) leaf(x + lean * h * t, h * t, (e > 0 ? 0 : PI) - e * R(-0.55, 0.15), 0.13 * (1.15 - t), 0.034 * (1.15 - t), OVAL, l * R(0.8, 1.2), k); } }
    /* A leaf that has fallen: a stalk, a rib that bends, deep lobes or a plain edge. curl: one half has rolled up and shows its pale underside. torn: a piece of one half is gone. */
    const DEEP = [0.34, 0.74, 0.40, 1, 0.50, 0.92, 0.42, 0.55], PLAIN = [0.50, 0.86, 1, 0.92, 0.70, 0.36], fallen = (x, y, a, len, S, l, k, curl, torn) => {
      const c = cos(a), s = sin(a), n = S.length + 1, W = len * R(0.26, 0.36), bend = R(-0.16, 0.16), P = (t, w, o) => { const v = bend * len * sin(PI * t) + W * w; return [x + c * len * t - s * v + (o || 0), y + s * len * t + c * v - (o || 0)]; }, foot = P(0, 0); twig([foot[0] - cos(a + bend * 3) * len * 0.34, foot[1] - sin(a + bend * 3) * len * 0.34], foot, 0.0016, 0.0022, l * 0.7, 0.9);
      for (const o of [0.0045, 0]) for (const e of [-1, 1]) { const wide = curl === e ? 0.38 : 1, L = o ? 0.09 : l * (curl === e ? 1.45 : e * c > 0 ? 1.10 : 0.82), q = torn === e ? 2 + ((rnd() * 3) | 0) : -1; for (let i = 0; i < n; i++) { const w = (j) => (j < 1 || j > n - 1 ? 0 : S[j - 1] * e * wide * (j === q || j === q + 1 ? 0.22 : 1)), t0 = i / n, t1 = (i + 1) / n; if (w(i)) tri(P(t0, 0, o), P(t0, w(i), o), P(t1, w(i + 1), o), L, k); if (w(i + 1)) tri(P(t0, 0, o), P(t1, w(i + 1), o), P(t1, 0, o), L, k); } }
      twig(foot, P(0.9, 0), 0.0014, 0.0004, l * 1.3, k); };
    yield 0; at(TILE.litter); for (let i = 0; i < 46; i++) { const a = R(0, TAU), d = 0.44 * Math.pow(rnd(), 0.6), x = 0.5 + cos(a) * d, y = 0.5 + sin(a) * d, h = R(0, TAU), q = R(0.006, 0.016), l = R(0.10, 0.34); tri([x, y], [x + cos(h) * q, y + sin(h) * q], [x + cos(h + 1.3) * q * 0.8, y + sin(h + 1.3) * q * 0.8], l, R(0.4, 1)); if (i % 6 === 0) twig([x, y], [x + cos(h) * q * 7, y + sin(h) * q * 7], 0.0024, 0.0012, 0.26, 1); } // crumbs and twigs lie under them
    yield 0; at(TILE.litter); for (let i = 0; i < 88; i++) { const a = R(0, TAU), d = 0.40 * Math.pow(rnd(), 0.72), z = rnd(), l = z < 0.62 ? R(0.17, 0.30) : z < 0.9 ? R(0.30, 0.44) : R(0.46, 0.62), t = rnd(); fallen(0.5 + cos(a) * d, 0.5 + sin(a) * d, R(0, TAU), 0.044 + 0.066 * rnd() * rnd() + (i % 9 === 0 ? 0.03 : 0), i % 4 ? DEEP : PLAIN, l, R(0.05, 0.95), t < 0.24 ? (t < 0.12 ? 1 : -1) : 0, t > 0.8 ? (t < 0.9 ? 1 : -1) : 0); }
    at(TILE.straw); for (let i = 0; i < 130; i++) { const a = R(0, TAU), d = 0.40 * Math.pow(rnd(), 0.7), h = R(0, TAU), l = R(0.05, 0.16), x = 0.5 + cos(a) * d, y = 0.5 + sin(a) * d; twig([x - cos(h) * l, y - sin(h) * l], [x + cos(h) * l, y + sin(h) * l], 0.0034, 0.0026, R(0.30, 0.78), R(0, 0.5)); }
    return new Float32Array(out);
  }
  const V_SHEET = 'layout(location=0) in vec4 aP; out vec2 vK; void main() { vK = aP.zw; gl_Position = vec4(aP.xy * 2. - 1., 0., 1.); }', F_SHEET = 'in vec2 vK; out vec4 o; void main() { o = vec4(vK, 0., 1.); }';

  // ---- Where the ground is worn ------------------------------------------------------------------------------------------
  /* A dot is STEP units wide. r: how far inside a path (over .5) or outside it, 128 units from end to end. g: how far across the path, for the ruts. b: tilled earth, counted like r. a: mire that stays wet. */
  const STEP = 12, REACH = 6480, kept = new WeakMap();
  const worn = (w) => { let q = kept.get(w); if (!q) kept.set(w, (q = wear(w))); return q; };
  function wear(w) {
    const nx = REACH / STEP, ny = Math.ceil(w.H / STEP), P = new Uint8Array(nx * ny * 4), B = 64; for (let i = 1; i < P.length; i += 4) P[i] = 128;
    const box = (x0, y0, x1, y1, f) => { const a = max(0, Math.floor(x0 / STEP)), b = min(nx - 1, Math.ceil(x1 / STEP)), c = max(0, Math.floor(y0 / STEP)), d = min(ny - 1, Math.ceil(y1 / STEP)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f((i + 0.5) * STEP, (j + 0.5) * STEP, (j * nx + i) * 4); }, of = (d) => max(0, min(255, round((0.5 - d / 128) * 255)));
    const line = (a, b, half) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, l = sqrt(L), m = half + B; box(min(a[0], b[0]) - m, min(a[1], b[1]) - m, max(a[0], b[0]) + m, max(a[1], b[1]) + m, (x, y, o) => { const t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)), d = hypot(x - a[0] - dx * t, y - a[1] - dy * t), v = of(d - half); if (v > P[o]) { P[o] = v; P[o + 1] = max(0, min(255, round(128 + (((x - a[0]) * dy - (y - a[1]) * dx) / l / half) * 90))); } }); };
    const yard = (q, hw, hd, a, more, ch, wet) => { const c = cos(a), s = sin(a), r = hypot(hw, hd) + B + more; box(q.x - r, q.y - r, q.x + r, q.y + r, (x, y, o) => { const dx = x - q.x, dy = y - q.y, u = abs(dx * c + dy * s) - hw, v = abs(dy * c - dx * s) - hd, e = hypot(max(u, 0), max(v, 0)) + min(0, max(u, v)) - more, k = of(e); if (k > P[o + ch]) P[o + ch] = k; if (wet) P[o + 3] = max(P[o + 3], min(255, k * wet)); }); };
    const N = w.streets.nodes; for (const e of w.streets.edges) if (mine(w, e)) line([N[e.a].x, N[e.a].y], [N[e.b].x, N[e.b].y], e.w * (e.village ? 0.54 : 0.36));
    if (w.wood) for (const t of w.wood.trails) for (let i = 1; i < t.l.length; i++) line(t.l[i - 1], t.l[i], t.w * 0.34);
    const V = w.village; if (V) for (const i of [...V.cottages, V.home, V.tavern]) { const h = w.houses[i]; if (!h || h.x > EAST) continue; yard(h, h.hw, h.hd, h.a, 14, 0); /* and the way from its door to the street */
      const u = h.inside ? h.inside.doors[0][0] : h.doorT || 0, at = (p, q) => [h.x + cos(h.a) * p - sin(h.a) * q, h.y + sin(h.a) * p + cos(h.a) * q], D = at(u, h.hd + 20); let best = null, bd = 1e9; for (const l of V.ways) for (let j = 1; j < l.length; j++) { const [ax, ay] = l[j - 1], dx = l[j][0] - ax, dy = l[j][1] - ay, t = max(0, min(1, ((D[0] - ax) * dx + (D[1] - ay) * dy) / (dx * dx + dy * dy))), x = ax + dx * t, y = ay + dy * t, d = hypot(D[0] - x, D[1] - y); if (d < bd) { bd = d; best = [x, y]; } } yard({ x: D[0], y: D[1] }, 20, 20, 0, 14, 0); if (best && bd < 420) line(D, best, 15); }
    for (const p of w.parts) if (p.x < EAST && p.y > 6000 && p.y < 9600) { const k = { mill: 6, well: 40, hay: 16, trough: 26, chapel: 18, wagon: 14, tun: 16, shed: 14 }[p.kind]; if (k) yard(p, p.hw, p.round ? p.hw : p.hd, p.a || 0, k, 0); }
    for (const d of w.dress) if (d.x < EAST) { if (d.k === 'field') yard(d, d.hw, d.hd, d.a || 0, 0, 2); if (d.k === 'mire' || d.k === 'pen') yard(d, d.hw, d.hd, d.a || 0, 0, 0, 0.8); }
    return { data: P, nx, ny, at(x, y, ch) { const i = min(nx - 1, max(0, (x / STEP) | 0)), j = min(ny - 1, max(0, (y / STEP) | 0)); return P[(j * nx + i) * 4 + (ch || 0)] / 255; } };
  }
  /* Is this street one of the earth paths that the ground draws by itself? */
  const mine = (w, e) => { const N = w.streets.nodes; return !!e.village || (e.name !== 'the bridge' && min(N[e.a].x, N[e.b].x) < 5700); };

  // ---- What grows. Everything goes into the frame of `m` and is told apart by a number of its own, never by the dice of the world ------------
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), dim = (c, k) => c.map((v) => min(1, v * k)), H = (l) => l.map(hex);
  /* Late autumn: the oaks are russet and olive, the birches yellow and half bare, only the firs are green. */
  const HUE = { oak: H(['#6b5a2e', '#7a5a2c', '#5b5a30', '#6a4a28', '#505530']), birch: H(['#94803a', '#a08a42', '#7d7a3c']), pine: H(['#2c3f2c', '#34462e', '#273a2c']), fruit: H(['#76693a', '#6a6a38', '#806034']), yew: H(['#25352a', '#2b3a2a']), willow: H(['#7f7f48', '#8a8248']), hazel: H(['#857238', '#6f6a35', '#7c5f30']), grass: H(['#565a34', '#62603a', '#4c5331', '#6d6540']), dry: H(['#8a7a50', '#7b6c46', '#94845a']), fern: H(['#7a5630', '#5f5a30', '#8a6236']), reed: H(['#8f8250', '#7f7a4c']) };
  const BARK = hex('#41372c'), WHITE = hex('#aca89c');
  const dice = (n) => { let s = (abs(round(n * 13.7)) % 2147483000) + 11; const f = () => ((s = (s * 48271) % 2147483647) / 2147483647); f(); f(); return f; };
  const ball = (r) => { const y = r() * 2 - 1, a = r() * TAU, q = sqrt(1 - y * y); return [cos(a) * q, y, sin(a) * q]; }, one = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
  /* A clump of n sprays round one place. mid: the middle of the crown, which gives the light its round shape. */
  function clump(m, p, spread, n, size, tile, col, mid, r) { for (let i = 0; i < n; i++) { const d = ball(r), k = spread * (0.35 + 0.65 * r()), q = [p[0] + d[0] * k, p[1] + d[1] * k * 0.7, p[2] + d[2] * k], out = one([q[0] - mid[0], (q[1] - mid[1]) * 1.1 + 6, q[2] - mid[2]]), f = one([out[0] * 0.7 + d[2] * 0.8, out[1] * 0.7 + d[0] * 0.8 + 0.15, out[2] * 0.7 + d[1] * 0.8]); m.card(q[0], q[1], q[2], size * (0.8 + 0.45 * r()), tile, f, ball(r), one([out[0] + d[0] * 0.35, out[1] + 0.25, out[2] + d[2] * 0.35]), dim(col, (0.72 + 0.38 * (out[1] * 0.5 + 0.5)) * (0.88 + 0.26 * r()))); } }
  const STEM = 8;
  /* Where he lies in a crown. Nobody sees into it, he sees out, and he may come to it from above, from the next tree or from the ground: so it has no solid heart, which from below was a black umbrella, but dark sprays low down between the boughs, and deep leaves on every side, the lighter the higher. The boughs that carry him run out into twigs. h: the top of the trunk. */
  function lair(m, t, h, R, col, bark, tile, mid) {
    const r = dice(t.y * 5 + t.x), thin = tile === TILE.birch, leaf = tile === TILE.twigs ? TILE.oak : thin ? TILE.hazel : tile, N = tile === TILE.yew ? 64 : thin ? 52 : 46;
    for (let i = 0; i < 28; i++) { const a = i * 2.4 + r() * 0.5, d = R * 0.70 * sqrt((i + 0.6) / 28), c = cos(a), s = sin(a); m.card(c * d, h + R * (0.02 - 0.26 * r()), s * d, R * (0.40 + 0.16 * r()), leaf, one([c * 0.5 + r() - 0.5, 0.5 + 0.5 * r(), s * 0.5 + r() - 0.5]), ball(r), one([c * 0.6, 0.2, s * 0.6]), dim(col, 0.40 + 0.22 * r())); }
    for (let i = 0; i < N; i++) { const y = -0.62 + 1.55 * (i + 0.5) / N, a = i * 2.4 + r() * 0.4, q = sqrt(max(0, 1 - y * y)), k = 0.92 + 0.22 * r(), out = [cos(a) * q, y, sin(a) * q], f = one([out[0] + (r() - 0.5) * 0.7, out[1] + 0.25 + (r() - 0.5) * 0.5, out[2] + (r() - 0.5) * 0.7]); m.card(out[0] * R * 0.58 * k, h + R * 0.17 + y * R * 0.42 * k, out[2] * R * 0.58 * k, R * (0.58 + 0.16 * r()), leaf, f, ball(r), one([out[0], out[1] + 0.3, out[2]]), dim(col, (0.46 + 0.34 * max(0, y)) * (0.85 + 0.3 * r()))); }
    for (const b of t.boughs) {
      const c = cos(b.a - t.x), s = sin(b.a - t.x), L = b.len, P = (d, up, off) => [c * d - s * off, b.top + up, s * d + c * off], end = P(L + 30, 7, (r() - 0.5) * 14); m.limb([0, b.top - 16, 0], P(L, -3.2, 0), 9, 3.2, bark, STEM, 5); m.limb(P(L - 1, -3.2, 0), end, 3.2, 0, bark, STEM, 4); m.quad(P(0, 0.3, -4), P(0, 0.3, 4), P(L, 0.2, 1.2), P(L, 0.2, -1.2), dim(bark, 1.25), STEM, [0, 1, 0]);
      for (const [d, o] of [[0.66, 1], [0.86, -1]]) { const q = P(L * d + 24, 2 + 8 * r(), o * (22 + 8 * r())); m.limb(P(L * d, -5, 0), q, 2.2, 0, bark, STEM, 3); clump(m, q, R * 0.08, 2, R * 0.42, tile, dim(col, 0.8), mid, r); } clump(m, end, R * 0.12, 4, R * 0.50, tile, col, mid, r); }
  }
  /* A tree of the land, in the frame of its foot. t: as in w.trees. */
  function tree(m, t) {
    const r = dice(t.x * 3 + t.y), K = HUE[t.kind] || HUE.oak, col = mixc(K[(r() * K.length) | 0], K[(r() * K.length) | 0], r()), bark = t.kind === 'birch' ? WHITE : dim(BARK, 0.85 + r() * 0.4), z = t.z, h = z + t.h, R = t.crown; m.frame(t.x, t.y, 0, t.x);
    if (t.kind === 'pine') return fir(m, z, h + t.h * 0.13, R, t.r, bark, col, r);
    if (t.kind === 'yew' && !t.boughs) { m.trunk(0, 0, z - 18, t.r * 1.2, h, t.r * 0.4, bark, STEM, 6); const mid = [0, z + t.h * 0.7, 0]; for (let i = 0; i < 26; i++) { const a = i * 2.4, e = asin(-0.7 + 1.65 * (i + 0.5) / 26); clump(m, [cos(a) * cos(e) * R * 0.8, mid[1] + sin(e) * t.h * 0.6, sin(a) * cos(e) * R * 0.8], R * 0.2, 2, R * 0.62, TILE.yew, col, mid, r); } return; }
    const hang = t.kind === 'birch' || t.kind === 'willow', wide = t.kind === 'birch' ? 0.72 : 0.96, mid = [0, h + R * (hang ? 0.05 : 0.18), 0], tall = R * (t.kind === 'birch' ? 1.12 : 0.74), top = h + R * (hang ? 0.9 : 0.5), bare = !hang && r() < 0.16 && t.kind !== 'yew', tile = bare ? TILE.twigs : t.kind === 'yew' ? TILE.yew : t.kind === 'oak' ? TILE.oak : hang ? TILE.birch : TILE.hazel;
    const lean = [(r() - 0.5) * R * 0.22, (r() - 0.5) * R * 0.22]; m.limb([0, z - 18, 0], [lean[0] * 0.4, z + t.h * 0.7, lean[1] * 0.4], t.r * 1.2, t.r * 0.82, bark, STEM, 7); m.limb([lean[0] * 0.4, z + t.h * 0.7 - 2, lean[1] * 0.4], [lean[0], top, lean[1]], t.r * 0.82, 0, bark, STEM, 5);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); m.limb([cos(a) * t.r * 0.4, z + 14, sin(a) * t.r * 0.4], [cos(a) * t.r * 2.3, z - 9, sin(a) * t.r * 2.3], t.r * 0.55, 0, bark, STEM, 4); } // roots
    /* Limbs that fork toward the skin of the crown, and at every end a clump of sprays: gaps stay between them, and the sky shows through. */
    const n = t.boughs ? 13 : R > 105 ? 10 : 8; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, e = asin(-0.52 + 1.42 * (i + 0.5) / n), k = 0.72 + 0.14 * r(), tip = [cos(a) * cos(e) * R * wide * k, mid[1] + sin(e) * tall * k, sin(a) * cos(e) * R * wide * k], q = 0.45 + 0.4 * (i / n), from = [lean[0] * q, z + t.h * q + (top - h) * max(0, q - 0.7), lean[1] * q], bend = [(from[0] + tip[0]) / 2, (from[1] + tip[1]) / 2 + R * 0.08, (from[2] + tip[2]) / 2]; if (i < 6) { m.limb(from, bend, t.r * 0.38, t.r * 0.24, bark, STEM, 4); m.limb(bend, tip, t.r * 0.24, 0, bark, STEM, 3); } // the upper ones nobody sees from below
      clump(m, tip, R * 0.30, bare ? 3 : 4, R * (hang ? 0.62 : 0.70), tile, col, mid, r); if (!bare && i % 2) clump(m, bend, R * 0.22, 1, R * 0.6, tile, dim(col, 0.72), mid, r); }
    if (t.boughs) { clump(m, mid, R * 0.62, 14, R * 0.6, tile, dim(col, 0.7), mid, r); lair(m, t, h, R, col, bark, tile, mid); }
    clump(m, [lean[0], top, lean[1]], R * 0.22, 3, R * 0.6, tile, col, mid, r);
  }
  /* A fir: whorls of boughs that hang, long below and short above, not one like the other. */
  function fir(m, z, top, R, r0, bark, col, r) {
    const H = top - z, n = max(5, min(11, round(H / 34))); m.trunk(0, 0, z - 18, r0 * 1.2, top, 0, bark, STEM, 6); for (let i = 0; i < 3; i++) { const a = i * 2.2 + r(); m.limb([0, z + H * (0.10 + 0.05 * i), 0], [cos(a) * R * 0.34, z + H * (0.10 + 0.05 * i) - 6, sin(a) * R * 0.34], 1.6, 0, bark, STEM, 3); } // dead sticks below
    for (let i = 0; i < n; i++) { const t = i / n, y = z + H * (0.20 + 0.76 * Math.pow(t, 0.94)), L = R * 1.18 * Math.pow(1 - t, 0.78) + R * 0.12, k = i < n - 2 ? 6 : 4; for (let j = 0; j < k; j++) { const a = (j / k) * TAU + i * 1.9 + r() * 0.5, d = 0.30 + 0.22 * (1 - t) - 0.55 * max(0, t - 0.75), c = cos(a), s = sin(a), q = L * (0.78 + 0.34 * r()), along = one([c, -d, s]), f = one([c * d, 1, s * d]), roll = (r() - 0.5) * 0.7; m.card(c * q * 0.46, y - d * q * 0.46 + 5, s * q * 0.46, q, TILE.fir, one([f[0] - s * roll, f[1], f[2] + c * roll]), along, one([c * 0.9, 0.55 + t * 0.3, s * 0.9]), dim(col, (0.66 + 0.5 * t) * (0.85 + 0.3 * r()))); } }
    for (let j = 0; j < 3; j++) { const a = j * 1.05; m.card(0, top - R * 0.12, 0, R * 0.42, TILE.fir, [cos(a), 0, sin(a)], [0, 1, 0], [cos(a) * 0.4, 0.8, sin(a) * 0.4], col); }
    m.card(0, z + H * 0.04, 0, H * 0.98, TILE.FIR, [0, 0, 1], null, [0, 1, 0], dim(col, 0.72)); // boughs seen from the side are thin: this one fills the tree from every side
  }
  /* The same trees from afar: one card each. */
  function farTree(f, t) { const r = dice(t.x * 3 + t.y), K = HUE[t.kind] || HUE.oak, col = mixc(K[(r() * K.length) | 0], K[(r() * K.length) | 0], r()), pine = t.kind === 'pine', birch = t.kind === 'birch', top = t.h + t.crown * (pine ? 0 : birch ? 1.0 : 0.86) + (pine ? t.h * 0.15 : 0); f.frame(t.x, t.y, 0, 0); f.card(0, t.z - 12, 0, max(top + 12, pine ? 0 : t.crown * 2.3), pine ? TILE.FIR : birch ? TILE.BIRCH : TILE.OAK, [0, 0, 1], null, [0, 1, 0], dim(col, 0.92)); }
  /* A whole tree of the far kind, for hills at the edge of the map. */
  const stands = (m, x, y, z, h, pine, n) => { const r = dice(n), K = pine ? HUE.pine : HUE.oak; m.frame(x, y, 0, 0); m.card(0, z - 10, 0, h, pine ? TILE.FIR : TILE.OAK, [0, 0, 1], null, [0, 1, 0], dim(K[(r() * K.length) | 0], 0.8 + 0.25 * r())); };
  /* Young trees under the old ones: a small fir, or a hazel with a few stems. */
  function young(m, x, y, z, h, n) {
    const r = dice(n + x); m.frame(x, y, 0, n); if (n % 5 < 2) { fir(m, z, z + h * 1.15, h * 0.42, 2.6, BARK, HUE.pine[n % 3], r); return; } const col = HUE.hazel[n % 3], mid = [0, z + h * 0.5, 0]; for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(), k = h * (0.7 + 0.35 * r()), tip = [cos(a) * k * 0.4, z + k, sin(a) * k * 0.4]; m.limb([cos(a) * 2, z - 3, sin(a) * 2], tip, 1.7, 0, BARK, STEM, 3); clump(m, [tip[0] * 0.85, z + k * 0.8, tip[2] * 0.85], h * 0.17, 3, h * 0.46, r() < 0.3 ? TILE.twigs : TILE.hazel, col, mid, r); }
  }
  const farYoung = (f, x, y, z, h, n) => stands(f, x, y, z, h * 1.15, n % 5 < 2, n + x);
  /* A bush: sprays from the ground on, with twigs sticking out. */
  function bush(m, u, v, z, s, n) { const r = dice(n), col = HUE.hazel[(r() * 3) | 0], mid = [u, z + s * 0.3, v]; for (let i = 0; i < 7; i++) { const a = i * 2.4, k = s * (0.25 + 0.5 * r()); clump(m, [u + cos(a) * k, z + s * (0.22 + 0.45 * r()), v + sin(a) * k], s * 0.2, 3, s * 0.72, i % 3 ? TILE.hazel : TILE.twigs, col, mid, r); } }
  /* Something that stands on the ground, as two cards across each other. */
  const tuft = (m, x, y, z, s, tile, col, a, twice) => { for (let i = 0; i < (twice ? 2 : 1); i++) { const b = a + i * 1.45, f = [cos(b), 0, sin(b)]; m.card(x, z, y, s, tile, f, null, [f[0] * 0.25, 1, f[2] * 0.25], col); } };
  /* What lies on it, tilted as the ground is. */
  const lies = (m, x, y, z, s, tile, col, a, n) => m.card(x, z + 0.8, y, s, tile, n || [0, 1, 0], [cos(a), 0, sin(a)], n || [0, 1, 0], col);
  /* A great oak: the crowns of leaves on the limbs that draw_wood.js has drawn. ends: [place, how wide]. */
  function leaves(m, ends, crown, n) { const r = dice(n), K = HUE.oak, col = mixc(K[(r() * 5) | 0], K[(r() * 5) | 0], r()); m.frame(0, 0, 0, 0); for (const [p, s] of ends) { if (s < 32) { clump(m, p, s * 0.7, 5, s * 1.35, r() < 0.3 ? TILE.twigs : TILE.oak, dim(col, 0.8 + 0.2 * r()), [p[0], p[1] - s * 0.4, p[2]], r); continue; } clump(m, p, s * 0.80, 12, s * 0.98, TILE.oak, dim(col, 0.85 + 0.2 * r()), [p[0], p[1] - s * 0.4, p[2]], r); /* many small ones: a few large ones look like single leaves, seen from the edge */ const c = crown[0], q = [p[0] * 0.72 + c[0] * 0.28, p[1] + s * 0.35, p[2] * 0.72 + c[2] * 0.28]; clump(m, q, s * 0.8, 6, s * 1.05, TILE.oak, dim(col, 0.8), [q[0], q[1] - s * 0.4, q[2]], r); } const [c, R] = crown; for (let i = 0; i < 13; i++) { const a = i * 2.4, e = asin(-0.45 + 1.4 * (i + 0.5) / 13); clump(m, [c[0] + cos(a) * cos(e) * R * 0.82, c[1] + sin(e) * R * 0.55, c[2] + sin(a) * cos(e) * R * 0.82], R * 0.26, 4, R * 0.62, TILE.oak, col, c, r); } }
  function farLeaves(f, ends, crown, n) { const r = dice(n), K = HUE.oak, col = mixc(K[(r() * 5) | 0], K[(r() * 5) | 0], r()); f.frame(0, 0, 0, 0); for (const [p, s] of ends) { clump(f, p, s * 0.5, 3, s * 1.9, TILE.oak, dim(col, 0.85), [p[0], p[1] - s * 0.4, p[2]], r); const c = crown[0]; clump(f, [p[0] * 0.7 + c[0] * 0.3, p[1] + s * 0.3, p[2] * 0.7 + c[2] * 0.3], s * 0.5, 2, s * 1.9, TILE.oak, dim(col, 0.8), [p[0], p[1] - s * 0.4, p[2]], r); } const [c, R] = crown; for (let i = 0; i < 7; i++) { const a = i * 2.4, e = asin(-0.4 + 1.3 * (i + 0.5) / 7); clump(f, [c[0] + cos(a) * cos(e) * R * 0.6, c[1] + sin(e) * R * 0.42, c[2] + sin(a) * cos(e) * R * 0.6], R * 0.15, 2, R * 1.15, TILE.oak, col, c, r); } }

  /* Grass, weeds, old leaves and straw over the whole land: thick by the village and beside the paths, thin in the deep wood. at(x, y): the mesh of that square, in the frame of the world. */
  function* carpet(w, at) {
    const W = worn(w), G = w.ground, r = dice(w.seed * 77 + 5), wet = (x, y) => w.water(x, y) !== null, V = w.village, houses = w.houses.filter((h) => h.x < EAST + 100), parts = w.parts.filter((p) => p.x < EAST + 60 && p.kind !== 'tree' && !p.room && p.hw > 6 && p.base < 20 && p.top > 8), under = w.trees.filter((t) => t.x < EAST), C = 400, near = new Map(), key = (x, y) => ((x / C) | 0) * 1000 + ((y / C) | 0);
    for (const q of [...houses, ...parts]) { const R = hypot(q.hw, q.hd || q.hw) + 10; for (let i = ((q.x - R) / C) | 0; i <= (q.x + R) / C; i++) for (let j = ((q.y - R) / C) | 0; j <= (q.y + R) / C; j++) { const k = i * 1000 + j; if (!near.has(k)) near.set(k, []); near.get(k).push(q); } }
    const full = (x, y, gap) => (near.get(key(x, y)) || []).some((q) => { const c = cos(q.a || 0), s = sin(q.a || 0), dx = x - q.x, dy = y - q.y; return q.round ? hypot(dx, dy) < q.hw + gap : abs(dx * c + dy * s) < q.hw + gap && abs(dy * c - dx * s) < (q.hd || q.hw) + gap; }), tilt = (x, y) => { const z = G(x, y); return one([z - G(x + 24, y), 24, z - G(x, y + 24)]); };
    /* Grass stands in patches: thick and long here, trodden or bare there. 0 to 1, and never the same twice over the land. */
    const thick = (x, y) => { const a = sin(x * 0.0113 + 2.1 * sin(y * 0.0071 + 1.3)) + sin(y * 0.0137 + 1.7 * sin(x * 0.0089)) + 0.8 * sin((x + y) * 0.031 + 2 * sin((x - y) * 0.017)) + 0.5 * sin(x * 0.071 - y * 0.053); return min(1, max(0, 0.5 + a * 0.24)); };
    /* Wind and feet bring the fallen leaves together: against walls, into the ruts beside the trodden way, in hollows of the grass. Where people walk hardly one is left. */
    const drift = (m, x, y, way) => { if (way > 0.47 || r() > (way > 0.12 ? 0.24 : thick(y + 900, x) > 0.62 ? 0.27 : 0)) return; const a = r() * TAU; let d = 0; for (const s of [16, 34, 24, 14]) { const X = x + cos(a) * d + (r() - 0.5) * 14, Y = y + sin(a) * d + (r() - 0.5) * 14; d += s * 0.62; if (r() < 0.25 || wet(X, Y) || full(X, Y, 0) || W.at(X, Y) > 0.47) continue; lies(m, X, Y, G(X, Y), s * (0.8 + 0.5 * r()), TILE.litter, dim(HUE.oak[(r() * 5) | 0], 0.75 + 0.45 * r()), r() * TAU, tilt(X, Y)); } }; /* a string of patches: one alone lies there like a disc */
    const spot = (x, y, dense) => {
      if (x > EAST - 20 || x < 60 || y < 60 || y > w.H - 1200 || wet(x, y) || full(x, y, 3)) return; const way = W.at(x, y), till = W.at(x, y, 2), k = r(), m = at(x, y), z = G(x, y), a = r() * TAU; m.frame(0, 0, 0, 0);
      if (way > 0.47) { if (k < 0.064) lies(m, x, y, z, 30 + 40 * r(), k < 0.06 ? TILE.straw : TILE.litter, k < 0.06 ? HUE.dry[(r() * 3) | 0] : dim(HUE.oak[(r() * 5) | 0], 0.8), a, tilt(x, y)); return; }
      if (full(x, y, 24) && r() < 0.5) lies(m, x, y, z, 26 + 26 * r(), TILE.litter, dim(HUE.oak[(r() * 5) | 0], 0.7 + 0.4 * r()), r() * TAU, tilt(x, y));
      if (till > 0.5) { if (k < 0.30) tuft(m, x, y, z - 1, 14 + 12 * r(), TILE.dry, HUE.dry[(r() * 3) | 0], a); return; }
      const T = thick(x, y), short = (way > 0.30 ? 0.62 : 1) * (0.48 + 0.72 * T) * (0.8 + 0.45 * r()); if (dense && k < 0.76 && r() > 0.06 + 1.3 * T) return; if (k < 0.50) tuft(m, x, y, z - 1.5, (20 + 20 * r()) * short, TILE.grass, dim(HUE.grass[(r() * 4) | 0], 0.85 + 0.35 * r()), a, dense && k < 0.5 * T); else if (k < 0.70) tuft(m, x, y, z - 1.5, (24 + 26 * r()) * short, TILE.dry, dim(HUE.dry[(r() * 3) | 0], 0.8 + 0.3 * r()), a); else if (k < 0.76) tuft(m, x, y, z - 1.5, (24 + 20 * r()) * short, TILE.weed, mixc(HUE.grass[(r() * 4) | 0], HUE.fern[(r() * 3) | 0], r()), a, true); else if (k < 0.92) drift(m, x, y, way);
    };
    if (V) for (let y = 6150; y < 9500; y += 25) { yield 1; for (let x = 4850; x < EAST; x += 25) spot(x + (r() - 0.5) * 26, y + (r() - 0.5) * 26, true); }
    for (let y = 100; y < w.H - 1200; y += 66) { yield 1; for (let x = 100; x < EAST; x += 66) { const X = x + (r() - 0.5) * 60, Y = y + (r() - 0.5) * 60, way = W.at(X, Y), side = way > 0.02 && way < 0.47; if (V && X > 4850 && Y > 6150 && Y < 9500) continue; spot(X, Y); if (side) for (let i = 0; i < 5; i++) spot(X + (r() - 0.5) * 60, Y + (r() - 0.5) * 60); } }
    for (const [i, h] of w.hides.entries()) if (h.kind === 'bush' && h.x < EAST) { yield 1; const m = at(h.x, h.y); m.frame(0, 0, 0, 0); bush(m, h.x, h.y, G(h.x, h.y) - 3, h.r * 1.05, i + 3); }
    for (const t of under) { yield 1; for (let i = 0; i < 7; i++) { const a = i * 2.4 + t.x, d = i < 2 ? t.r * (1.5 + 1.3 * r()) + 6 : t.crown * (0.25 + 0.85 * r()), x = t.x + cos(a) * d, y = t.y + sin(a) * d; if (x > EAST || wet(x, y) || full(x, y, 2) || W.at(x, y) > 0.40) continue; const m = at(x, y); m.frame(0, 0, 0, 0); if (t.kind !== 'pine') { const wide = i < 2 ? 34 + 22 * r() : 48 + 44 * r(), c = dim((HUE[t.kind] || HUE.oak)[(r() * 2) | 0], 0.8 + 0.35 * r()); if (i !== 6) lies(m, x, y, G(x, y), wide, TILE.litter, c, a, tilt(x, y)); /* two against its roots */ } } }
    if (V) for (const i of [...V.cottages, V.home, V.tavern]) { const h = w.houses[i]; if (!h || h.x > EAST) continue; yield 1; const L = (u, v) => [h.x + cos(h.a) * u - sin(h.a) * v, h.y + sin(h.a) * u + cos(h.a) * v], put = (u, v, f) => { const [x, y] = L(u, v); if (!wet(x, y)) f(x, y, G(x, y)); }, D = h.inside ? h.inside.doors.map((q) => [q[0], q[1]]) : [[h.doorT || 0, 1]]; // at the foot of its walls weeds, before its door straw
      for (let k = 0; k < 4; k++) { const half = k < 2 ? h.hw : h.hd, off = (k < 2 ? h.hd : h.hw) + 5; for (let t = -half; t < half; t += 11) { if (r() < 0.35) continue; const s = k % 2 ? -1 : 1, u = k < 2 ? t : s * off, v = k < 2 ? s * off : t; if (D.some((q) => k < 2 && q[1] === s && abs(u - q[0]) < 38)) continue; put(u, v, (x, y, z) => { const m = at(x, y), q = r(); m.frame(0, 0, 0, 0); if (thick(y * 2.3, x * 2.3) > 0.44) { const [X, Y] = L(u + (k < 2 ? 0 : s * (4 + 9 * r())), v + (k < 2 ? s * (4 + 9 * r()) : 0)); lies(m, X, Y, G(X, Y), 22 + 24 * r(), TILE.litter, dim(HUE.oak[(r() * 5) | 0], 0.75 + 0.5 * r()), r() * TAU, tilt(X, Y)); } tuft(m, x, y, z - 1, 13 + 22 * r(), q < 0.5 ? TILE.grass : q < 0.8 ? TILE.dry : TILE.weed, q < 0.5 ? HUE.grass[(r() * 4) | 0] : HUE.dry[(r() * 3) | 0], r() * TAU); }); } }
      for (const [u, s] of D) for (let j = 0; j < 7; j++) put(u + (r() - 0.5) * 70, s * (h.hd + 14 + 50 * r()), (x, y, z) => { if (full(x, y, 0)) return; const m = at(x, y); m.frame(0, 0, 0, 0); lies(m, x, y, z, 34 + 30 * r(), TILE.straw, dim(HUE.dry[(r() * 3) | 0], 0.75 + 0.3 * r()), r() * TAU, tilt(x, y)); }); }
    for (const d of w.dress) if (d.x < EAST && (d.k === 'pen' || d.k === 'mire')) { yield 1; for (let i = 0; i < 16; i++) { const u = (r() * 2 - 1) * (d.hw - 10), v = (r() * 2 - 1) * (d.hd - 10), x = d.x + u * cos(d.a) - v * sin(d.a), y = d.y + u * sin(d.a) + v * cos(d.a), m = at(x, y); m.frame(0, 0, 0, 0); lies(m, x, y, G(x, y), 34 + 34 * r(), TILE.straw, dim(HUE.dry[i % 3], 0.7 + 0.3 * r()), r() * TAU); } }
    for (const p of w.parts) if (p.kind === 'hay' && p.x < EAST) for (let i = 0; i < 16; i++) { const a = i * 0.4, u = cos(a) * (p.hw + 6 + 14 * r()), v = sin(a) * (p.hd + 6 + 14 * r()), x = p.x + u * cos(p.a) - v * sin(p.a), y = p.y + u * sin(p.a) + v * cos(p.a), m = at(x, y); m.frame(0, 0, 0, 0); lies(m, x, y, G(x, y), 34 + 26 * r(), TILE.straw, HUE.dry[i % 3], r() * TAU); }
  }

  // ---- For the programs of js/gfx.js ------------------------------------------------------------------------------------------
  /* The ground outside the walls. c: the colour it had. Gives its colour anew, in gWater how much water stands on it, and in gLean which way it leans. Only what is really ground asks for it: draw.js marks that in its glow (SOIL). */
  const EARTH = `uniform sampler2D uWear; float gWater = 0., gDamp = 0.; /* what stands on it, and how wet it is round that */ vec2 gLean = vec2(0.);
    float nz(vec2 p, float s, float l) { return textureLod(uTex, vec3(p * s, 11.), max(l + log2(s), 0.)).r; }
    vec3 earth(vec3 c, vec3 P, float d) {
      float l = log2(max(d, 60.) * .9), a = nz(P.xz, .0021, l), b = nz(mat2(.809, .588, -.588, .809) * P.zx + 71., .0093, l) * .55 + nz(mat2(.454, -.891, .891, .454) * P.xz + 23., .0061, l) * .45; b = clamp((b - .5) * 1.35 + .5, 0., 1.); /* turned against each other, or their edges make rows across the land */ vec4 f = textureLod(uTex, vec3((P.xz + 13.) * .021, 11.), max(l - 5.57, 0.)); float gr = nz(mat2(.707, .707, -.707, .707) * P.zx + 5., .061, l) * .6 + nz(mat2(.259, -.966, .966, .259) * P.xz, .093, l) * .4, e = clamp(f.r + (gr - .5) * .55, 0., 1.), lum = dot(c, vec3(.30, .55, .15)); vec4 m = textureLod(uWear, P.xz / (vec2(textureSize(uWear, 0)) * ${STEP}.), 0.);
      float rag = (a - .5) * 20. + (b - .5) * 34. + (e - .5) * 24., /* much more, and a way of 2.4 metres falls to pieces */ sd = (.5 - m.r) * 128. + rag, way = 1. - smoothstep(-12., 14., sd), verge = 1. - smoothstep(-6., 58., sd + (e - .5) * 40.), till = 1. - smoothstep(-8., 8., (.5 - m.b) * 128. + rag * .6);
      vec3 g = mix(c, lum * vec3(.94, .99, .64), .8) * mix(.58, 1.26, e) * mix(.80, 1.14, b) * mix(.74, 1.24, gr) * mix(.76, 1.22, a), dry = lum * vec3(1.16, 1.07, .76) * mix(.62, 1.34, e), mud = vec3(.150, .122, .094) * mix(.74, 1.20, b) * mix(.70, 1.26, e);
      g = mix(g, dry, smoothstep(.38, .64, b * .7 + e * .3) * .7); g = mix(g, mud * .60, clamp(verge * .55 * smoothstep(.34, .64, e * .7 + b * .3) + smoothstep(.62, .76, b * .3 + e * .7) * .30, 0., 1.)); // the way is the palest thing on the ground: trodden earth between dark grass
      float lat = m.g * 2.8333 - 1.4222 + (b - .5) * .5, rut = way * exp(-pow((abs(lat) - .46) * 4.6, 2.)), pool = b * .55 + a * .20 + e * .25 + rut * .13 + m.a * .20; // little of the broad pattern a: seen low along the ground it lies in dark bands
      mud *= 1. - .34 * rut; mud = mix(mud, vec3(.196, .164, .128) * mix(.72, 1.24, e), smoothstep(.56, .34, pool) * .75); // dry and paler where it lies high
      { float near = smoothstep(1400., 500., d); mud = mix(mud, vec3(.215, .198, .172), smoothstep(.62, .74, gr) * near * .4) * (1. - .22 * smoothstep(.40, .28, gr) * near); } // small stones trodden into it, and the holes between
      if (till > 0.) { float r = sin(P.z * .24 + (b - .5) * 3.4 + (a - .5) * 6.) * .5 + .5; r = mix(r, .5, smoothstep(900., 2600., d)); vec3 t = mix(vec3(.034, .024, .016), vec3(.098, .070, .045), r) * mix(.6, 1.4, e); t = mix(t, dry * 1.05, smoothstep(.56, .72, e * .4 + a * .6) * r); g = mix(g, t, till * (1. - way)); }
      float here = smoothstep(6290., 6215., P.x); gLean = (f.gb - .5) * (1. - smoothstep(500., 1800., d)) * here; gWater = smoothstep(.615, .650, pool) * smoothstep(.62, .95, way) * here; float damp = max(gWater, smoothstep(.50, .63, pool) * .85); gDamp = damp * way * here; vec3 e2 = mix(g, mix(mud, mud * vec3(.46, .44, .43), damp), way);
      #ifdef LOOK
        e2 *= 1. + (.70 + .40 * way) * uNMirror.w; // by moonlight he must see where the way goes
      #endif
      return mix(c, e2, here);
    }\n`;
  /* What the weather has done to walls and thatch. Mud splashed up the foot, long runs below the eaves, new daub on old, moss on straw. */
  const WALLS = `/* The same inside a house without a chimney worth the name: smoke has browned everything from the lid down, clay has cracked and been mended by hand, the floor is trodden earth with ash and damp in it. */
    vec3 smoked(vec3 c, vec3 P, vec3 F, int m, float d) {
      if (m == 5 || m == 7 || m == 3 || m == 9) return c; float l = max(log2(max(d, 60.) * .9) - 6., 0.), y = dot(c, vec3(.3, .55, .15));
      if (F.y > .7 && P.y < 8. && m == 1) { float a = nz(P.xz, .012, l), b = nz(P.zx + 40., .047, l), k = nz(P.xz + 90., .15, l); vec3 g = y * vec3(.98, .89, .76) * mix(.50, 1.30, a) * mix(.72, 1.24, b) * mix(.86, 1.12, k); g = mix(g, y * vec3(.40, .33, .27), smoothstep(.56, .66, a * .5 + b * .5) * .7); return mix(g, y * vec3(1.02, .98, .94), smoothstep(.60, .70, nz(P.zx + 7., .021, l) * .7 + k * .3) * .45); }
      if (abs(F.y) > .5) return mix(c, y * vec3(.95, .88, .78), .7) * (m == 10 && P.y > 40. ? .55 : .9);
      float t = dot(P.xz, normalize(vec2(-F.z, F.x) + 1e-5)); vec2 q = vec2(t, P.y) + F.zx * 57.; float a = nz(q, .011, l), b = nz(q + 31., .043, l), k = nz(q * vec2(1., .35), .10, l), high = smoothstep(46., 104., P.y + (a - .5) * 60.);
      if (m == 2) { // handfuls of clay, thin cracks, and here and there it has come off and the straw in it shows
        float s = 1. - smoothstep(.0, .022, abs(nz(q + 11., .026, l) - .5)); c = mix(c, y * vec3(1.06, .96, .80), .75) * mix(.74, 1.52, a) * mix(.80, 1.24, b); c *= 1. - .42 * s * smoothstep(.42, .6, b) * smoothstep(500., 150., d); c = mix(c, y * vec3(.56, .43, .28) * mix(.5, 1.5, nz(q * vec2(.3, 1.), .22, l)), smoothstep(.61, .65, a * .55 + b * .45) * .8); }
      else if (m == 4) c = mix(c, y * vec3(1.02, .92, .80), .6) * mix(.48, 1.22, a * .5 + b * .5) * mix(.8, 1.15, k);
      else if (m == 10) c = mix(c, y * vec3(1.02, .92, .79), .80) * mix(.50, 1.32, k) * mix(.8, 1.15, b);
      c *= mix(vec3(1.), vec3(.40, .35, .31), high * (m == 4 ? .9 : .8)); return c * (1. - .45 * smoothstep(20., 0., P.y + (b - .5) * 24.));
    }
    /* Which way one walks along a wall (x) and how high (y). Round the mill it is the way round its middle, or every flat piece of the ring would begin its stones anew. F becomes the side of a real round. */
    vec2 along(vec3 P, inout vec3 F) {
      #ifdef LOOK
        vec2 o = P.xz - uNMill.xy; float r = length(o); if (r < uNMill.z + 9. && dot(o, F.xz) > .93 * r && abs(F.y) < .5) { F = normalize(vec3(o.x / r, F.y, o.y / r)); return vec2(atan(-o.y, -o.x) * uNMill.z, P.y); } /* the first and the last stone of a course meet behind the door */
      #endif
      return vec2(dot(P.xz, normalize(vec2(-F.z, F.x) + 1e-5)), P.y) + F.zx * 57.;
    }
    float h11(float n) { return fract(sin(n * 12.9898) * 4375.8545); } float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
    vec3 gHue = vec3(1.);
    /* Masonry in the form of a picture (how light, which way it leans, how it shines). No two stones are alike: flat ones in rough courses that sag, big ones low down, thin joints of pale mortar, washed out in places. rough: 1 field stones laid by a village, 0 stones cut by a mason. In gHue the colour of each. */
    vec4 stones(vec2 q, float d, float rough) {
      float l = log2(max(d, 60.) * .9), dot_ = d * .0014, chip = nz(q, .13, l) - .5; vec2 g = vec2(nz(q, .0031, l), nz(q.yx + 37., .0031, l)) - .5, k = vec2(nz(q, .019, l), nz(q.yx + 19., .019, l)) - .5; vec2 p = q + g * vec2(6., mix(6., 9., rough)) + k * mix(1., 2.4, rough); p.y *= 1. - .36 * exp(-max(p.y, 0.) / 75.);
      float H = mix(11., 9., rough), v = p.y / H, i = floor(v), lo = i + (h11(i) - .5) * .66, hi = i + 1. + (h11(i + 1.) - .5) * .66; if (v < lo) { i -= 1.; hi = lo; lo = i + (h11(i) - .5) * .66; } else if (v >= hi) { i += 1.; lo = hi; hi = i + 1. + (h11(i + 1.) - .5) * .66; }
      float W = mix(24., 17., rough) * (.62 + .8 * h11(i + 7.3)) * (1. + .5 * exp(-max(i, 0.) * H / 55.)), u = p.x / W + h11(i + 3.1) * 9., j = floor(u), a = j + (h21(vec2(j, i)) - .5) * .74, b = j + 1. + (h21(vec2(j + 1., i)) - .5) * .74; if (u < a) { j -= 1.; b = a; a = j + (h21(vec2(j, i)) - .5) * .74; } else if (u >= b) { j += 1.; a = b; b = j + 1. + (h21(vec2(j + 1., i)) - .5) * .74; }
      vec2 id = vec2(j, i), n = vec2(u - a, v - lo) * vec2(W, H), m = vec2(b - u, hi - v) * vec2(W, H); if (h21(id + 31.) > .80) { float c = (hi - lo) * H * (.36 + .28 * h21(id + 12.)) + k.x * 1.4; if (n.y < c) { m.y = c - n.y; id += .37; } else { n.y -= c; id += .71; } }
      vec2 s = min(n, m); float gone = smoothstep(.52, .68, nz(q + 5., .027, l)) * rough, R = mix(.7, 1.7, rough) * (.5 + h21(id + 2.)), e = s.x < R && s.y < R ? R - length(R - s) : min(s.x, s.y); e -= mix(.14, .30, rough) + .34 * gone + chip * mix(.5, 1.1, rough); float body = smoothstep(-.10 - dot_, .20 + dot_, e), near = smoothstep(2600., 700., d);
      float t = h21(id + 5.), c = h21(id + 9.); vec2 grit = texture(uTex, vec3(q / 74., 2.)).gb - .5, tilt = vec2(h21(id + 14.), h21(id + 23.)) - .5, edge = vec2(n.x < m.x ? -1. : 1., n.y < m.y ? -1. : 1.) * smoothstep(vec2(1.6), vec2(.0), s) * mix(.05, .10, rough);
      float tone = mix(mix(1.03, .66, gone), mix(.86, 1.12, t) * (.90 + .20 * nz(q, .09, l)), mix(.8, body, near)), close = smoothstep(560., 110., d); vec2 rasp = vec2(0.);
      if (close > 0.) { // right before the wall: grain, pits and the marks of the hammer, or the stone would be a painted board
        vec3 f = textureLod(uTex, vec3(q / 21. + id * .37, 11.), max(l - 4.4, 0.)).rgb - .5, o = textureLod(uTex, vec3(q.yx / 5.3 + id * .21, 11.), max(l - 2.4, 0.)).rgb - .5; tone *= 1. + close * (f.r * .46 + o.r * .34); tone *= 1. - close * .20 * smoothstep(.15, .27, f.g * .45 + o.b * .55); rasp = (f.gb * .42 + o.rg * .30) * close; }
      gHue = mix(vec3(1.), mix(vec3(1.05, 1.01, .93), mix(mix(vec3(1.05, 1.00, .93), vec3(.97, 1.00, 1.03), smoothstep(.25, .6, c)), vec3(1.07, .97, .89), smoothstep(.88, .94, c)), body), mix(.6, 1., rough) * mix(.35, 1., near));
      return vec4(.5 * tone, .5 + (grit * .7 + tilt * mix(.08, .17, rough) * body + edge) * near + rasp, .16 * body);
    }
    /* Thatch: bundles of straw a hand wide that lie over each other like the scales of a fish, each a little askew, with its own age and a ragged end that throws a shadow on the one below. t along the eaves, s up the slope. */
    vec4 straw(vec3 P, vec3 F, float d) {
      float l = log2(max(d, 60.) * .9), t = abs(F.x) > abs(F.z) ? P.z : P.x, s = P.y * 1.4, sag = nz(vec2(t * .4, s), .0045, l) - .5; t += sag * 7.;
      float v = s / 15. + (nz(vec2(t, s * .35), .0165, l) - .5) * 1.1, blade = (nz(vec2(t, 3.), .34, l) - .5) * .30 + (nz(vec2(t, 71.), 1.1, l) - .5) * .55, i = floor(v) + 2., c = 0., e = 0., over = 9.; const float W = 8.5;
      for (int n = 0; n < 4; n++) { float u = t / W + h11(i) * 7., f = fract(u) * 2. - 1.; c = floor(u); e = i + (h21(vec2(c, i)) - .5) * .62 + blade * .62 + f * f * .12; if (v >= e) break; over = min(over, e - v); i -= 1.; }
      vec2 id = vec2(c, i); float skew = (h21(id + 3.) - .5) * .26, x = t + skew * (s - i * 15.) + c * 3.7, y = s * .03 + i * 5., a = nz(vec2(x, y), .24, l) * .5 + nz(vec2(x, y + 40.), .62, l) * .5, a2 = nz(vec2(x + .6, y), .24, l) * .5 + nz(vec2(x + .6, y + 40.), .62, l) * .5, b = nz(vec2(x, s * .10 + i * 3.), .075, l), here = smoothstep(2400., 900., d), under = smoothstep(.34, .0, over) * here;
      float tone = (.46 + .62 * a + .46 * b) * mix(1., mix(.80, 1.17, h21(id + 8.)), here) * (1. - .34 * under) * (1. + .14 * here * smoothstep(.34, .06, v - e)); if (d < 420.) tone *= 1. + (nz(vec2(x, s * .05 + i * 9.), 1.7, l) - .5) * .8 * smoothstep(420., 120., d); // every stalk, only from near by
      return vec4(.5 * tone, clamp(.5 + vec2((a - a2) * 1.1 + skew * .25 * here, -.12 * under), .05, .95), .04);
    }
    /* What years of rain do to a wall, big and soft first: whole parts of it darker or paler, the foot damp and green, runs only below some places and no two alike, pale lichen. q: from along(). */
    vec3 rained(vec3 c, vec2 q, float d) {
      float l = log2(max(d, 60.) * .9), y = dot(c, vec3(.3, .55, .15)), A = nz(q, .0023, l), B = nz(q.yx + 61., .0068, l), C = nz(q + 9., .023, l), D = nz(q.yx, .061, l); c *= mix(.62, 1.30, A * .62 + B * .38) * mix(.82, 1.16, C) * mix(.88, 1.12, D);
      c = mix(c, y * vec3(.60, .66, .50) * mix(.6, 1.2, C), smoothstep(64. + 120. * (B - .42) + 60. * (C - .5), -6., q.y) * .72);
      float w = q.x + (nz(q, .011, l) - .5) * 4., r = nz(vec2(w, q.y * .030), .021, l) * .7 + nz(vec2(w + 40., q.y * .04), .057, l) * .3, under = smoothstep(.44, .60, nz(vec2(q.x, q.y * .55) + 27., .0052, l)); c *= 1. - .30 * smoothstep(.50, .74, r) * under;
      return mix(c, y * vec3(1.42, 1.42, 1.24), smoothstep(.62, .70, C * .5 + D * .5) * smoothstep(.40, .62, B) * .42);
    }
    /* The two belts of the mill: is this dot on one? They are boards that lie along the ring, not two alike: as long as the tree gave them, some silver, some still brown, some black with rain. In x their picture. */
    bool belt(vec3 P) {
      #ifdef LOOK
        return min(abs(P.y - 107.5), abs(P.y - 201.5)) < 5.5 && distance(P.xz, uNMill.xy) < uNMill.z + 24.;
      #else
        return false;
      #endif
    }
    void boards(inout vec4 x, vec3 P, vec3 F, float d) {
      #ifdef LOOK
        float l = log2(max(d, 60.) * .9), row = step(150., P.y) * 7., t = atan(P.z - uNMill.y, P.x - uNMill.x) * 86., v = abs(F.y) > .6 ? distance(P.xz, uNMill.xy) : P.y, u = t / 27. + 40., j = floor(u), a = j + (h11(j + row) - .5) * .92, b = j + 1. + (h11(j + 1. + row) - .5) * .92; if (u < a) { j -= 1.; b = a; a = j + (h11(j + row) - .5) * .92; } else if (u >= b) { j += 1.; a = b; b = j + 1. + (h11(j + 1. + row) - .5) * .92; }
        float id = j + row, e = min(u - a, b - u) * 27., k = fract(id * .618 + .1) /* never two alike side by side */, g = nz(vec2(t * .07 + id * 9., v), .30, l) * .6 + nz(vec2(t * .05, v + id * 5.), .85, l) * .4, rot = nz(vec2(t, v * .7) + id * 13., .055, l);
        float tone = mix(.68, 2.05, k * k) * mix(.88, 1.12, h11(id + 1.9)) * mix(.45, 1.50, g) * mix(1.12, .66, smoothstep(.45, .68, rot)) * mix(.25, 1., smoothstep(.15, .15 + .5 + d * .0012, e)); if (abs(F.y) < .6) tone *= mix(.35, 1., smoothstep(0., .7, P.y - (row > 0. ? 103. : 197.) - 1.9 * h11(id + 4.4) - .5 * g)); /* not one as wide as the next */ gHue = mix(vec3(1.04, .98, .88), vec3(.90, 1.04, 1.16), h11(id + 8.1)); if (abs(F.y) > .3) gHue *= vec3(.84, 1.03, 1.30); /* above and below nothing else takes the red out of the oak */ if (F.y < -.6) tone *= 1.75; /* rain never got there: dry and pale, though little light comes to it */ x = vec4(.5 * tone, .5 + (h11(id + 5.) - .5) * .12, .5 + (g - .5) * .5, .04);
      #endif
    }
    vec3 aged(vec3 c, vec3 P, vec3 F, int m, float d) {
      float l = log2(max(d, 60.) * .9), t = abs(F.y) > .97 ? P.x : dot(P.xz, normalize(vec2(-F.z, F.x) + 1e-5)); vec2 u = vec2(t, P.y) + F.zx * 40.; float far = smoothstep(2600., 1400., d);
      if (m == 3) { if (c.r > c.g * 1.9 || c.b > c.r) return c; float a = nz(P.xz + P.y, .0052, l), s = nz(vec2(t, P.y * .45), .085, l), b = nz(vec2(t, P.y * .5), .036, l), k = nz(P.zx + P.y, .017, l), y = dot(c, vec3(.3, .55, .15)); c = mix(c, y * vec3(1.10, 1.03, .92), .80) * mix(.86, 1.12, s) * mix(.82, 1.16, b) * mix(.60, 1.32, a); c = mix(c, y * vec3(.46, .42, .38), smoothstep(.56, .70, a * .4 + k * .6) * .55); /* rotten and wet */ return mix(c, y * vec3(.66, .78, .42), smoothstep(.52, .70, nz(P.xz * .9 - P.y, .0074, l) * .55 + k * .45) * .60); }
      if (m == 1) { float a = nz(P.xz + P.y, .011, l), e = nz(P.zx * .8 + vec2(P.y, t) * .6, .055, l), g = nz(P.xz - P.y, .16, l), y = dot(c, vec3(.3, .55, .15)); c = mix(c, y * vec3(1.12, .98, .72), .6); c = mix(c, y * vec3(.82, .92, .40), smoothstep(.46, .60, a) * max(F.y, 0.) * .7); return c * mix(.55, 1.2, a) * mix(.5, 1.35, e) * mix(.75, 1.25, g) * .85; } // stone, moss and slopes
      if (m == 8 || m == 18) { // bark: furrows that run up and part, moss to the north and at the foot; on a birch short dark marks across. 18: it lies
        c *= 1. + .55 * uNMirror.w; /* by moonlight you must see what you run into */ float y = dot(c, vec3(.3, .55, .15)), a = nz(vec2(t, P.y * .5) + F.xz * 31., .013, l); if (y > .20) { float s = nz(vec2(t * .20, P.y) + F.xz * 9., .13, l), k = nz(vec2(t * .4, P.y) + 50., .031, l); return c * mix(.80, 1.14, a) * (1. - .76 * smoothstep(.52, .62, s * .65 + k * .35) * mix(.35, 1., smoothstep(4600., 600., d))); }
        vec2 q = m == 18 ? vec2(P.y, t) : vec2(t, P.y); float r = nz(vec2(q.x, q.y * .16) + F.xz * 17., .066, l), g = nz(vec2(q.x, q.y * .34) + F.zx * 23., .15, l), ridge = r * .65 + g * .35; c *= mix(.34, 1.62, smoothstep(.36, .64, ridge)) * mix(.80, 1.22, a);
        return mix(c, y * vec3(.78, 1.02, .42) * mix(.6, 1.5, g), smoothstep(.40, .66, a * .7 + max(-F.z, 0.) * .30 + max(F.y, 0.) * .3) * .55); }
      if (abs(F.y) > .3 && !(m == 4 && F.y < 0. && P.x < 6000.) || (m != 2 && m != 4 && m != 10)) return c; // a stone that sticks out below something has a wet side too
      #ifdef LOOK
        float own = m == 4 && P.x > 6000. ? 1. - uNMirror.w : 1.; // the inner side of the wall of the town stands in its streets: by night it stays as it was
      #else
        const float own = 1.;
      #endif
      vec3 G = F, was = c, dirt = vec3(.040, .034, .028); vec2 q = along(P, G);
      if (own > 0.) { float A = nz(q, .0063, l), B = nz(q.yx + 13., .021, l), C = nz(q, .058, l), y = dot(c, vec3(.3, .55, .15));
        if (m == 4) c = rained(c, q, d) * (P.x > 6000. ? .62 : F.y < -.3 ? .76 : .88);
        else if (m == 10) { float s = belt(P) ? .5 : nz(vec2(q.x, q.y * .05), .21, l); c = mix(c, y * vec3(1.04, 1.00, .93), belt(P) ? .66 : .78) * mix(.62, 1.40, s) * mix(.68, 1.30, B); return mix(c, y * vec3(.62, .74, .44), smoothstep(.58, .72, A * .5 + C * .5) * .45) * (1. - .55 * smoothstep(26., 0., P.y + (C - .5) * 22.)); } // oak goes silver in the rain, and black and green where it stays wet
        else { c = mix(c, y * vec3(1.07, 1.00, .86), .62) * 1.32 * mix(.60, 1.34, A) * mix(.80, 1.18, B) * mix(.88, 1.10, C); // clay with chalk in it, washed off here and thick there
          float gone = B * .34 + A * .46 + C * .20, off = smoothstep(.610, .640, gone); c = mix(c, y * vec3(.86, .76, .62) * mix(.55, 1.45, nz(q * vec2(.25, 1.), .21, l)), off * .80); c *= 1. - .26 * smoothstep(.560, .612, gone) * (1. - off); /* where it has come off the straw in it shows, and its rim throws a shadow */
          float ch = abs(C - .5) + abs(nz(q + 40., .023, l) - .5) * .5; c *= 1. - .34 * smoothstep(.030, .008, ch) * far * smoothstep(.56, .66, nz(q.yx + 77., .017, l)); /* cracks, a few and never far */
          float w = q.x + (C - .5) * .5, run = nz(vec2(w, 5.), .052, l) * .65 + nz(vec2(w, 31.), .13, l) * .35, end = 90. - 60. * nz(vec2(w, 63.), .031, l); c *= 1. - .34 * smoothstep(.44, .72, run) * smoothstep(end, 100., q.y) * smoothstep(.36, .60, nz(q * vec2(1., .5) + 90., .040, l) * .5 + A * .5); } // short runs of rain below the eaves, broken, gone before the middle of the wall
        c = mix(c, dirt * mix(.7, 1.5, C), smoothstep(30. + 46. * (A - .3) + 30. * (B - .5), 1., P.y) * .84 * step(-8., P.y)); if (own >= 1.) return c; } vec3 now = c; c = was; float run = nz(vec2(t, P.y * .13), .017, l), pat = nz(u, .0085, l), fine = nz(u, .046, l), grain = nz(u, .17, l); dirt = vec3(.046, .034, .024);
      if (m == 2) { c *= 1.35; c = mix(c, c * vec3(.62, .56, .48), smoothstep(.54, .60, pat * .7 + fine * .3)); float ch = abs(fine - .5) + abs(nz(u + 40., .021, l) - .5) * .5; c *= 1. - .45 * smoothstep(.045, .015, ch) * far; } // new daub on old, and cracks
      c *= mix(1., mix(.66, 1.28, pat) * mix(.78, 1.18, fine) * mix(.84, 1.16, grain), far) * (1. - .34 * smoothstep(.50, .74, run)); if (m == 10) return c;
      return mix(now, mix(c, dirt * mix(.7, 1.4, fine), smoothstep(30. + 26. * (fine - .2) + 24. * (run - .4), 2., P.y) * .82 * step(-8., P.y)), 1. - own);
    }
    /* The bark of the trees in the town. When it is wholly night nothing of this runs. */
    vec3 trunk(vec3 c, vec3 P, vec3 F, float d) {
      #ifdef LOOK
        return uNMirror.w >= 1. ? c : mix(aged(c, P, F, 8, d), c, uNMirror.w);
      #else
        return c;
      #endif
    }
    /* For walls and roofs outside the town, and by day for stone houses inside it: their own stones and straw instead of the picture that repeats. x: that picture. true: it is another one now. */
    bool laid(inout vec4 x, vec3 P, inout vec3 F, vec3 c, int m, float d) {
      gHue = vec3(1.);
      #ifdef LOOK
        if (m == 10) { if (!belt(P)) return false; boards(x, P, F, d); return true; }
        if (m == 3) { if (P.x > uLand.x + 800. || c.r > c.g * 1.9 || c.b > c.r) return false; x = straw(P, F, d); return true; }
        float own = P.x > 6000. ? 1. - uNMirror.w : 1.; if (own <= 0.) return false; if (abs(F.y) > .6 && !(F.y < 0. && F.y > -.9 && P.x < 6000.)) { if (P.x < 6000.) { float a = nz(P.xz, .031, log2(max(d, 60.) * .9)); x = vec4(.30 + .22 * a, .5, .5, .1); } return false; } vec3 G = F; vec2 q = along(P, G); vec4 y = stones(q, d, P.x > 6000. ? .22 : 1.); if (own < 1.) { x = mix(x, y, own); gHue = mix(vec3(1.), gHue, own); return false; } F = G; x = y; return true;
      #else
        return false;
      #endif
    }
    /* What a puddle shows: the closed sky with its clouds, and dark what stands up in the way, as far as the map of heights tells. */
    vec3 pooled(vec3 P, vec3 R, float k) {
      vec2 b = R.xz / (R.y + .22); float n = textureLod(uTex, vec3(b * .085, 11.), 1.).r; vec3 s = mix(uFog.rgb * 1.05, uSky.rgb * .46, clamp(R.y * 1.5, 0., 1.)) * mix(.62, 1.30, n) * k; float hid = 0., e = 26.;
      for (int i = 0; i < 6; i++) { vec3 p = P + R * e; hid = max(hid, smoothstep(6., 40., textureLod(uDim, p.xz * uMap.xy, 0.).a * 1040. - 164. - p.y) * step(26., e)); e *= 1.85; } return mix(s, uGnd.rgb * .16 + uSky.rgb * .035, hid * .85);
    }
    /* What one sees through a hole in the wall of a cottage: dark smoky walls inside, and on them the light of a fire on the floor, which is never still. */
    vec3 hearth(vec3 P, vec3 F, vec3 V, vec3 warm, float d) {
      vec3 T = normalize(vec3(-F.z, 0., F.x)); float into = max(dot(V, F), .14), id = fract(sin(dot(floor(P.xz / 90.), vec2(12.99, 78.23))) * 4375.85), t = uEye.w, k = .84 + .10 * sin(t * 7.1 + id * 40.) * sin(t * 4.3 + id * 9.) + .06 * sin(t * 17. + id * 70.);
      vec2 q = vec2(dot(P, T), P.y) - vec2(dot(V, T), V.y) / into * 30.; float n = nz(q, .034, log2(max(d, 60.) * .9)), e = nz(q + 9., .011, 0.), low = exp(-max(q.y - 4., 0.) / 26.);
      return warm * vec3(1., .74, .52) * (.05 + .85 * low * (.35 + 1.3 * e)) * mix(.45, 1.35, n) * k;
    }\n`;

  /* A card of leaves. aN: the way it faces for the light, and its picture. aC: its colour, and its size in steps of four units. aQ: how it is turned, a quaternion. */
  const V_LEAF = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aQ;
    vec3 turned(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    vec3 place(vec3 eye, vec3 to, out vec2 uv, out vec3 n) {
      int t = int(aN.w + .5); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); float s = aC.a * 1020.; uv = (vec2(t & 3, t >> 2) + mix(vec2(.004), vec2(.996), c)) * .25; n = normalize(aN.xyz);
      if (t > 4 && t < 8) { vec3 f = normalize(vec3(to.x, 0., to.z) + 1e-5), r = vec3(f.z, 0., -f.x); n = normalize(r * (c.x - .5) * 1.7 + vec3(0., (c.y - .35) * 1.3, 0.) + f * .8); return aP + (r * (c.x - .5) * (t == 7 ? .80 : 1.) + vec3(0., c.y, 0.)) * s; }
      bool up = t > 7 && t < 13, low = t == 13 || t == 14; if (up || low) { float d = distance(aP, eye); s *= 1. - smoothstep(.6, 1., d / (1500. + 500. * fract(aP.x * .37))); } vec3 p = aP + turned(normalize(aQ), vec3((c - vec2(.5, up ? 0. : .5)) * s, 0.));
      if (up) p += vec3(.7, 0., .5) * sin(uEye.w * 1.3 + aP.x * .02 + aP.z * .03) * c.y * s * .05; else if (!low) p += vec3(.8, .25, .6) * sin(uEye.w * vec3(1.3, 1.9, 1.1) + p.zxy * .017) * 2.; return p;
    }\n`;
  const V_SEEN = V_LEAF + 'out vec3 vP; out vec3 vN; out vec3 vC; out vec2 vT; flat out int vL; void main() { vL = int(aN.w + .5); vP = place(uEye.xyz, uEye.xyz - aP, vT, vN); vC = pow(aC.rgb, vec3(2.2)); gl_Position = uVP * vec4(vP, 1.); if (vL == 13 || vL == 14) gl_Position.z -= (6. + 9. * fract(aP.x * .37 + aP.z * .73)) / gl_Position.w; }';
  const V_CAST = V_LEAF + 'uniform mat4 uTo; out vec2 vT; void main() { vec3 n; gl_Position = uTo * vec4(place(uEye.xyz, uSun.xyz, vT, n), 1.); int k = int(aN.w + .5); if (k > 7 && k < 15 || (gl_InstanceID & 1) == 1 && (k < 5 || k == 15)) gl_Position = vec4(2., 2., 2., 1.); }'; // grass and what lies there throws none, and of the many sprays of a crown every other one is enough
  /* How much of a leaf is at this dot. From afar the gaps are mixed into the picture and it gets thin, so there it counts for more. */
  const COVER = 'uniform sampler2D uLeaf; float cover(vec4 x, vec2 uv) { vec2 z = vec2(textureSize(uLeaf, 0)), a = dFdx(uv) * z, b = dFdy(uv) * z; return x.a * (1. + max(0., .5 * log2(max(dot(a, a), dot(b, b)) + 1e-6)) * .20); }\n';
  const F_CAST = COVER + 'in vec2 vT; void main() { vec4 x = texture(uLeaf, vT); if (cover(x, vT) < .42) discard; }';
  const F_LEAF = COVER + `float nz3(vec3 p, float d) { return textureLod(uTex, vec3(p.xy * .019 + p.z * vec2(.017, -.011), 11.), max(log2(max(d, 60.) * .9) - 5.7, 0.)).r * .6 + textureLod(uTex, vec3(p.zy * .047 + p.x * .013, 11.), max(log2(max(d, 60.) * .9) - 4.4, 0.)).g * .4; }
    in vec3 vP; in vec3 vN; in vec3 vC; in vec2 vT; flat in int vL; out vec4 o;
    void main() {
      vec3 flat_ = cross(dFdx(vP), dFdy(vP)), V = uEye.xyz - vP; float d = length(V); V /= d; vec4 x = texture(uLeaf, vT); float a = cover(x, vT); a = clamp((a - .42) / max(fwidth(a), .02) + .5, 0., 1.);
      if (vL < 5 || vL == 15) a *= smoothstep(.07, .30, abs(dot(flat_, V)) / max(length(flat_), 1e-9)); else if (vL > 7 && vL < 13) a *= smoothstep(.06, .26, abs(dot(flat_.xz, V.xz)) / max(length(flat_.xz) * length(V.xz), 1e-9)); // seen from its edge a card would be a straight blade
      #if TAPS < 4
        if (a < .5) discard;
      #else
        if (a < .12) discard;
      #endif
            if (vL == 7 && smoothstep(300., 380., distance(uEye.xz, vP.xz)) <= ign(gl_FragCoord.xy)) discard; // the picture of a whole fir is for a distance, near by there are boughs
      float open_ = vL < 13 || vL == 15 ? between(V, d) : 0.; if (uCut.w > 0. && (vL < 8 || vL == 15)) { vec3 h = vP - uCut.xyz, e = normalize(uEye.xyz - uCut.xyz); float f = dot(h, e); open_ = max(open_, (1. - smoothstep(30., 46., length(h - e * f))) * smoothstep(-14., -2., f)); } // sprays right on him count too, or in a crown his back is gone
      if (open_ * 1.01 > ign(gl_FragCoord.xy)) discard;
      vec3 N = normalize(vN), S = uSun.xyz, c = mix(vC, vec3(.075, .056, .040), x.g) * x.r * x.r * 3.6; findRoom(vP); bool crown = vL < 5 && vL != 2;
      #ifdef LOOK
        float day = 1. - uNMirror.w;
      #else
        const float day = 0.;
      #endif
      if (day > 0.) { float y = dot(c, vec3(.3, .55, .15)); c = mix(c, y * (vL > 7 && vL < 13 ? vec3(.99, 1.01, .70) : vL == 2 || vL == 7 || vL == 15 ? vec3(.86, 1.02, .88) : vec3(1.02, .88, .64)), (vL > 7 && vL < 13 ? .72 : .58) * day); if (vL == 13) c *= 1. - .16 * day; // leaves that are nearly done, grass that has been rained on for weeks
        if (crown) { float thin = nz3(vP, d); a -= day * smoothstep(.47, .62, thin) * 1.2; if (a < .12) discard; } } // half of them are down: whole places in a crown are bare, and the sky stands in them
      float walls = (1. - day) * step(uLand.x, vP.x); if (walls > 0.) c = mix(c, dot(c, vec3(.3, .55, .15)) * vec3(.74, .90, .96) * .62, walls * (vL < 5 || vL == 15 ? .85 : 1.)); // by night the trees of the town stay as dark as the street is, and nearly without a colour
      if (gRoom > 0.) { c = mix(c, dot(c, vec3(.3, .55, .15)) * vec3(1.06, .92, .66), .6) * .62; /* old rushes, walked on since Michaelmas */ o = vec4(show(mix(c, pale(c), .25) * within(vP, N) + (uLamps > 0 ? c * lamps(vP, N) : vec3(0.))).rgb, a); return; }
      if (vL < 8 || vL == 15) { float h = textureLod(uTex, vec3((vP.xz + vP.y * vec2(.71, -.62)) * .0105, 11.), max(log2(max(d, 60.) * .9) - 6.6, 0.)).r - .5; c *= clamp(1. + 2.6 * h, .45, 1.6); N = normalize(N + vec3(h, h * .6, -h) * 1.6); } // light and dark through the crown, or from afar each card is one flat patch
      vec2 q = open(vP, vec2(0.)); float nl = dot(N, S), s = shade1(vP + S * 5., q.y), by = max(0., 1. - d / 1200.), thru = max(dot(-V, S), 0.); thru *= thru; thru *= thru; if (vL > 12) c *= 1. - .5 * uWet.x;
      vec3 L = mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * (q.x + q.x * uLand.w * by * by) + uSunC.rgb * s * (max((nl + .35) / 1.35, 0.) * .9 + thru * .8 * vec3(1.05, .95, .45)); if (crown) L += uSky.rgb * q.x * .22 * day * vec3(1.05, 1., .7); // and what is left lets the light of the sky through
      vec3 warm = c * lamps(vP, N);
      #ifdef LOOK
        L *= 1. + .45 * uNMirror.w; warm += c * spill(vP, N); // by night leaves are the palest thing in the wood
      #endif
      o = vec4(show(air(pale(c) * L + warm, vP, -V, d)).rgb, a);
    }`;

  /* On the card: the sheet, and the map of worn ground. */
  function make(gl) {
    const T = gl.TEXTURE_2D, F = gl.FRAMEBUFFER; let sheet = null, map = null, of = null, drawn = null; const bytes = { leaves: 0, wear: 0 }, own = {
      bytes, reset() { sheet = map = of = null; },
      /* Works out the triangles of the sheet while the card is busy with its programs. */
      * ready() { if (!drawn) drawn = yield* draw(); },
      /* Draws the sheet, n dots wide. p: the program for it. */
      paint(p, n) {
        if (sheet && sheet.size === n) return; let d = drawn; drawn = null; if (!d) { const g = draw(); let r; do r = g.next(); while (!r.done); d = r.value; } if (sheet) gl.deleteTexture(sheet.tex); const t = gl.createTexture(), vao = gl.createVertexArray(), vb = gl.createBuffer(), rb = gl.createRenderbuffer(), a = gl.createFramebuffer(), b = gl.createFramebuffer();
        gl.activeTexture(gl.TEXTURE0 + 12); gl.bindTexture(T, t); gl.texStorage2D(T, Math.log2(n) + 1, gl.RGBA8, n, n); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, n, n); /* every card can do four; to ask it held the first visit up for most of a second */ gl.bindFramebuffer(F, a); gl.framebufferRenderbuffer(F, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb); gl.bindFramebuffer(F, b); gl.framebufferTexture2D(F, gl.COLOR_ATTACHMENT0, T, t, 0);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); gl.bindFramebuffer(F, a); gl.viewport(0, 0, n, n); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0.44, 0.15, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.clearColor(0, 0, 0, 1); gl.useProgram(p.p); gl.drawArrays(gl.TRIANGLES, 0, d.length / 4);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(F, null); gl.generateMipmap(T); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MAX_LEVEL, 6], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, k, v);
        gl.bindVertexArray(null); gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(a); gl.deleteFramebuffer(b); sheet = { tex: t, size: n }; bytes.leaves = round((n * n * 4 * 4) / 3);
      },
      /* The map of worn ground of this world. */
      wear(w) {
        if (map && of === w) return; if (map) gl.deleteTexture(map); of = w; const q = w && w.streets && w.streets.nodes && w.houses && w.dress ? worn(w) : { data: new Uint8Array([0, 128, 0, 0]), nx: 1, ny: 1 }; map = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 13); gl.bindTexture(T, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texStorage2D(T, 1, gl.RGBA8, q.nx, q.ny); gl.texSubImage2D(T, 0, 0, 0, q.nx, q.ny, gl.RGBA, gl.UNSIGNED_BYTE, q.data); bytes.wear = q.data.length;
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, k, v);
      },
      /* Slot 11 belongs to the noise in the cloth of the people (js/folk.js, js/knight.js), who are drawn before the ground. */
      bind() { gl.activeTexture(gl.TEXTURE0 + 13); gl.bindTexture(T, map); gl.activeTexture(gl.TEXTURE0 + 12); gl.bindTexture(T, sheet && sheet.tex); },
    }; return own;
  }
  WW.country = { EAST, TILE, HUE, SOIL: 1 / 64, make, draw, wear: worn, mine, tree, farTree, stands, young, farYoung, bush, tuft, lies, leaves, farLeaves, carpet, units: { uWear: 13, uLeaf: 12 }, glsl: { V_SHEET, F_SHEET, EARTH, WALLS, V_SEEN, F_LEAF, V_CAST, F_CAST } };
})(typeof window === 'undefined' ? globalThis : window);
