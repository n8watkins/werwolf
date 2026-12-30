/* The Black Knight, sculpted: a man of about 1247 in mail to the hands and feet, a great helm, a long torn surcoat and a cloak.
 * Model space as for the wolf and the townspeople: metres, x to his right, y up, forward is -z. He stands 2.14 m tall and is made to the measures of the cones in the
 * game (man() in js/figures.js, 1.24 times a grown man), so that his hands and feet go where the rules put them.
 * Two ways of making a form: cloth, mail, straps and the blade are sheets laid out over two numbers (sheet), which gives threads and rings a direction for nothing;
 * helm and hands are fields (solid), thinned afterwards.
 * Shield and sword are sculpted round their own middle, because each has a bone of its own. Used by tools/knight_bake.js. Plain Node, no dependencies. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, dice, smin, smax, ball, cord } = require('./man_shape'), { nets, thinner } = require('./folk_mesh');
const { sin, cos, abs, max, min, sqrt, pow, sign, PI, hypot, round, floor, exp } = Math, TAU = PI * 2;

// ---- His joints and bones ------------------------------------------------------------------------------
const J = {
  seat: [0, 1.035, 0], waist: [0, 1.16, 0], neck: [0, 1.775, 0.015], nape: [0, 1.80, 0.01], crown: [0, 2.13, 0], chin: [0, 1.80, -0.05],
  shoulderR: [0.255, 1.675, 0.005], elbowR: [0.335, 1.305, 0.025], wristR: [0.385, 0.965, -0.065], hipR: [0.108, 1.035, 0], kneeR: [0.120, 0.565, -0.045], ankleR: [0.130, 0.102, 0.020], ballR: [0.140, 0.055, -0.135],
};
for (const k of ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle', 'ball']) J[k + 'L'] = [-J[k + 'R'][0], J[k + 'R'][1], J[k + 'R'][2]];
const AHEAD = [0, 0, -1], FORE = { R: norm(sub(J.wristR, J.elbowR)), L: norm(sub(J.wristL, J.elbowL)) }, PALM = 0.092; // PALM: from the wrist to the middle of what the fist holds
/* A fist: Y along what it holds, toward the thumb; D on from the forearm; C to the back of the hand. */
const FIST = {}; for (const s of ['L', 'R']) { const D = FORE[s], Y = norm(sub(AHEAD, mul(D, dot(AHEAD, D)))), C = mul(cross(D, Y), s === 'R' ? 1 : -1); FIST[s] = { O: add(J['wrist' + s], mul(D, PALM)), Y, D, C }; J['palm' + s] = FIST[s].O; J['thumb' + s] = add(FIST[s].O, mul(Y, 0.1)); }
/* The cloak hangs in three columns of two lengths, as the game moves it. */
const CAPE = [-1, 0, 1].map((i) => [[i * 0.161, 1.64, 0.149], [i * 0.2225, 1.051, 0.272], [i * 0.309, 0.457, 0.344]]); CAPE.forEach((c, i) => c.forEach((p, j) => { J['cape' + i + j] = p; }));
Object.assign(J, { veil: [0, 1.99, 0.145], veilEnd: [0, 1.62, 0.25], glove: add(J.wristR, [0.036, -0.012, 0]), gloveEnd: add(J.wristR, [0.036, -0.18, 0]), shield: [0, 0, 0], shieldUp: [0, 0.4, 0], sword: [0, 0, 0], swordUp: [0, 1, 0] });
/* name, from, to, which way it leans. The first seventeen are those of js/folk.js in the same order. */
const BONES = [['hips', 'seat', 'waist', AHEAD], ['chest', 'waist', 'neck', AHEAD], ['head', 'nape', 'crown', AHEAD], ['armL', 'shoulderL', 'elbowL', [0, 0, 1]], ['foreL', 'elbowL', 'wristL', [0, 0, 1]], ['armR', 'shoulderR', 'elbowR', [0, 0, 1]], ['foreR', 'elbowR', 'wristR', [0, 0, 1]],
  ['thighL', 'hipL', 'kneeL', AHEAD], ['shinL', 'kneeL', 'ankleL', AHEAD], ['footL', 'ankleL', 'ballL', [0, 1, 0]], ['thighR', 'hipR', 'kneeR', AHEAD], ['shinR', 'kneeR', 'ankleR', AHEAD], ['footR', 'ankleR', 'ballR', [0, 1, 0]], ['skirtL', 'hipL', 'kneeL', AHEAD], ['skirtR', 'hipR', 'kneeR', AHEAD], ['lapL', 'kneeL', 'ankleL', AHEAD], ['lapR', 'kneeR', 'ankleR', AHEAD],
  ['handL', 'palmL', 'thumbL', FIST.L.D], ['handR', 'palmR', 'thumbR', FIST.R.D], ['sword', 'sword', 'swordUp', AHEAD], ['shield', 'shield', 'shieldUp', AHEAD], ['cape0a', 'cape00', 'cape01', [0, 0, 1]], ['cape1a', 'cape10', 'cape11', [0, 0, 1]], ['cape2a', 'cape20', 'cape21', [0, 0, 1]], ['cape0b', 'cape01', 'cape02', [0, 0, 1]], ['cape1b', 'cape11', 'cape12', [0, 0, 1]], ['cape2b', 'cape21', 'cape22', [0, 0, 1]], ['veil', 'veil', 'veilEnd', [0, 0, 1]], ['glove', 'glove', 'gloveEnd', AHEAD], ['mantL', 'shoulderL', 'elbowL', [0, 0, 1]], ['mantR', 'shoulderR', 'elbowR', [0, 0, 1]]]; // mant: the cloak over his shoulders, which follows his arms only a little way
const B = {}; BONES.forEach(([n], i) => { B[n] = i; });
/* What it is made of: the numbers js/knight.js knows. */
const IRON = 1, MAIL = 2, COAT = 3, WOOL = 4, HIDE = 5, STEEL = 6, PAINT = 7, WOOD = 8, SKIN = 9, VOID = 10, RAG = 11, WIDE = 4; // WIDE: metres that the two numbers of a point span

// ---- Making forms ---------------------------------------------------------------------------------------
/* Numbers between the rows [t, a, b, ...], smooth and without overshooting. */
function table(rows) {
  const n = rows.length, w = rows[0].length - 1, M = [];
  for (let c = 1; c <= w; c++) { const s = []; for (let i = 0; i + 1 < n; i++) s.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0])); M.push(rows.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])))); }
  return (t) => { t = clamp(t, rows[0][0], rows[n - 1][0]); let j = 0; while (j < n - 2 && t > rows[j + 1][0]) j++; const h = rows[j + 1][0] - rows[j][0], u = (t - rows[j][0]) / h, u2 = u * u, u3 = u2 * u, o = []; for (let c = 0; c < w; c++) o.push((2 * u3 - 3 * u2 + 1) * rows[j][c + 1] + (u3 - 2 * u2 + u) * h * M[c][j] + (3 * u2 - 2 * u3) * rows[j + 1][c + 1] + (u3 - u2) * h * M[c][j + 1]); return o; };
}
/* Round a body: a is 0 in front, a quarter turn at his right, half a turn behind. half: half as wide; front, back: how deep; e: 2 an oval, more is squarer. */
const about = (a, half, front, back, e) => { const s = sin(a), c = cos(a), q = e || 2.3, d = c > 0 ? front : back, r = pow(pow(abs(s) / half, q) + pow(abs(c) / d, q), -1 / q); return [r * s, -r * c]; };
/* A smooth curve through points, t from 0 to 1. */
function curve(P) { const n = P.length - 1; return (t) => { const x = clamp(t, 0, 1) * n, j = min(floor(x), n - 1), u = x - j, a = P[max(j - 1, 0)], b = P[j], c = P[j + 1], d = P[min(j + 2, n)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); }; }
/* Cloth in folds: between 0 and 1, round on the back of a fold and narrower in the valleys. */
const fold = (x) => { const c = 0.5 + 0.5 * cos(x + 0.35 * sin(x)); return 1 - pow(1 - c, 1.7); }, wave = (x, y, z) => noise(x + 31.7, y + 11.3, (z || 0) + 5.1) * 2 - 1;
/* The three bones that carry most of a point, their shares together one. */
function shares(l) { const m = new Map(); for (const [b, w] of l) if (w > 0.004) m.set(b, (m.get(b) || 0) + w); const s = [...m].sort((a, b) => b[1] - a[1]).slice(0, 3), t = s.reduce((q, [, w]) => q + w, 0); return s.map(([b, w]) => [b, w / t]); }
/* A sheet over u and v, both 0 to 1. f(u, v): { p, uv, w: shares, m: made of }; out(p, u, v): roughly which way is outside. */
function sheet(nu, nv, f, out, ways) {
  const P = [], N = [], uv = [], W = [], M = [], F = [], E = 1e-3, { us, vs } = ways || {}, U = (i) => (us ? us(i / nu) : i / nu), V = (j) => (vs ? vs(j / nv) : j / nv);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = U(i), v = V(j), q = f(u, v), gu = 0.35 / nu, gv = 0.35 / nv, du = sub(f(u + gu, v).p, f(u - gu, v).p), dv = sub(f(u, v + gv).p, f(u, v - gv).p); let n = cross(du, dv); const o = out(q.p, u, v); if (len(n) < E * E * 1e-4) n = o; n = norm(n); if (dot(n, o) < 0) n = mul(n, -1);
    P.push(...q.p); N.push(...n); uv.push(clamp(q.uv[0] / WIDE, 0, 1), clamp(q.uv[1] / WIDE, 0, 1)); W.push(shares(q.w)); M.push(q.m);
  }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1, near = (x, y) => (P[x * 3] - P[y * 3]) ** 2 + (P[x * 3 + 1] - P[y * 3 + 1]) ** 2 + (P[x * 3 + 2] - P[y * 3 + 2]) ** 2; if (near(a, d) < near(b, c)) F.push(a, b, d, a, d, c); else F.push(a, b, c, b, d, c); }
  return tidy({ P, N, uv, W, M, F });
}
/* Triangles without a face go, and all look the way their points do. */
function tidy(m) {
  const F = [], at = (i) => m.P.slice(i * 3, i * 3 + 3), up = (i) => m.N.slice(i * 3, i * 3 + 3);
  for (let t = 0; t < m.F.length; t += 3) { const [a, b, c] = m.F.slice(t, t + 3), n = cross(sub(at(b), at(a)), sub(at(c), at(a))); if (len(n) < 1e-9) continue; if (dot(n, add(add(up(a), up(b)), up(c))) < 0) F.push(a, c, b); else F.push(a, b, c); }
  m.F = F; return m;
}
/* A field turned into a net of `tris` triangles. more(p, n): { uv, w, m }. */
function solid(field, lo, hi, cell, tris, more, weight) {
  const raw = nets(field, lo, hi, cell, 1.8), t = thinner({ P: raw.P, F: raw.F }, weight)(tris), n = t.P.length / 3, m = { P: [...t.P], N: [], uv: [], W: [], M: [], F: [...t.F] }, e = cell * 0.8;
  for (let i = 0; i < n; i++) { const p = m.P.slice(i * 3, i * 3 + 3), [x, y, z] = p, g = norm([field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)]), q = more(p, g); m.N.push(...g); m.uv.push(clamp(q.uv[0] / WIDE, 0, 1), clamp(q.uv[1] / WIDE, 0, 1)); m.W.push(shares(q.w)); m.M.push(q.m); }
  return tidy(m);
}
/* A tube along a curve: at(t) its middle, r(t, a) how thick it is there; x: which way a is 0. */
function tube(nu, nv, at, x, r, more, ways) {
  const f = (u, v) => { const t = clamp(v, 0, 1), o = at(t), d = norm(sub(at(min(1, t + 0.01)), at(max(0, t - 0.01)))), X = norm(sub(x, mul(d, dot(x, d)))), Y = cross(d, X), a = u * TAU, q = r(t, a), p = add(o, add(mul(X, cos(a) * q[0]), mul(Y, sin(a) * q[1]))); return Object.assign({ p }, more(t, a, p, u)); };
  return sheet(nu, nv, f, (p, u, v) => sub(p, at(clamp(v, 0, 1))), ways);
}

// ---- The parts -------------------------------------------------------------------------------------------
const RING = 0.0085, rings = (r) => round((TAU * r) / RING) * RING; // a whole number of rings goes round, so that no seam shows
/* Hips, belly, chest and shoulders in the surcoat: height, half as wide, front, back. */
const TRUNK = table([[1.04, 0.196, 0.150, 0.160], [1.12, 0.182, 0.138, 0.142], [1.20, 0.160, 0.122, 0.118], [1.225, 0.158, 0.121, 0.116], [1.28, 0.182, 0.148, 0.136], [1.38, 0.212, 0.164, 0.152], [1.50, 0.236, 0.168, 0.164], [1.60, 0.256, 0.156, 0.164], [1.655, 0.266, 0.146, 0.156], [1.700, 0.258, 0.124, 0.140], [1.728, 0.218, 0.108, 0.126], [1.748, 0.165, 0.103, 0.116], [1.768, 0.118, 0.098, 0.106]]);
const mid = (a, b) => (y) => smooth(a, b, y);
/* The surcoat above the belt. It is wide and pulled in, so it bags over the belt and lies in long folds that come from the shoulders. */
function torso(q) {
  return sheet(round(76 * q), round(34 * q), (u, v) => {
    const a = u * TAU, y = lerp(1.766, 1.195, v), [h, f, b] = TRUNK(y), low = smooth(1.62, 1.28, y), gather = exp(-(((y - 1.255) / 0.05) ** 2)), s = sin(a), c = cos(a);
    const long = (fold(a * 5 + 1.6 * wave(s * 1.4, y * 2.4, c * 1.4) + (y - 1.3) * s * 3) - 0.5) * 0.034 * low, small = (fold(a * 21 + 2.5 * wave(s * 4, y * 5, c * 4)) - 0.5) * 0.015 * gather, sag = (fold(y * 19 + abs(s) * 5 + 2.4 * wave(s * 2, y * 2.5, c * 2)) - 0.5) * 0.013 * smooth(1.70, 1.56, y) * smooth(1.27, 1.36, y) * (0.35 + 0.65 * abs(c)), g = long + small + sag; const [x, z] = about(a, h + g, f + g, b + g, 2.45);
    return { p: [x, y - 0.012 * gather, z + 0.004], uv: [1 + (a / TAU) * 1.4, 2 + y - 1.2], w: [[B.chest, smooth(1.15, 1.29, y)], [B.hips, 1 - smooth(1.15, 1.29, y)]].concat(abs(s) > 0.75 ? [[s > 0 ? B.armR : B.armL, 0.28 * smooth(0.75, 1, abs(s)) * smooth(1.48, 1.60, y) * smooth(1.74, 1.69, y)]] : []), m: COAT };
  }, (p) => [p[0], 0, p[2]]);
}
/* Below the belt it is open before and behind, so that he can ride: two halves, each going with its own leg. The hem is torn, wet and never even. */
function skirts(q) {
  const list = [];
  for (const k of [-1, 1]) {
    const R = dice(k > 0 ? 71 : 29), rips = Array.from({ length: 5 }, () => [0.25 + 2.6 * R(), 0.04 + 0.05 * R(), 0.05 + 0.13 * R()]), hem = (a) => 0.300 + 0.035 * wave(a * 1.7, k * 3, 2) + 0.018 * wave(a * 6, k, 9) + rips.reduce((s, [c, w, d]) => s + d * exp(-(((a - c) / w) ** 2)), 0);
    const f = (u, v) => {
      const t = clamp(v, -0.02, 1), gap = 0.03 + 0.15 * pow(max(t, 0), 1.6), a = lerp(gap, PI - gap * 0.8, u), y1 = hem(a), y = lerp(1.213, y1, t), s = smooth(1.24, 0.34, y);
      const half = lerp(0.166, 0.272, pow(s, 0.55)), front = lerp(0.126, 0.238, pow(s, 0.68)), back = lerp(0.120, 0.262, pow(s, 0.62)), fall = a * 8.2 + 1.9 * wave(a * 1.3 + k * 9, y * 0.9, 4) + k * 1.3, deep = 0.010 + 0.050 * pow(s, 0.85), g = (fold(fall) - 0.55) * deep + (fold(a * 19 + 2 * wave(a * 2, y * 1.5, k)) - 0.5) * 0.007 * (1 - 0.4 * s) + wave(a * 3, y * 6, k * 4) * 0.004;
      const edge = max(0, 1 - u * 22) + max(0, 1 - (1 - u) * 22), [x, z] = about(a, half + g, front + g + edge * 0.010 * s, back + g + edge * 0.012 * s, 2.2), side = k > 0 ? 'R' : 'L', up = smooth(1.16, 0.96, y), low = smooth(0.68, 0.44, y);
      return { p: [k * x, y, z], uv: [1 + a * 0.24, max(0, y - y1)], w: [[B.hips, 1 - up], [B['skirt' + side], up * (1 - low)], [B['lap' + side], up * low]], m: COAT };
    };
    list.push(sheet(round(52 * q), round(24 * q), f, (p) => [p[0], 0, p[2]]));
  }
  return list;
}
/* The mail shirt under it comes to his knees. It is seen where the coat is open and torn. */
function shirt(q) {
  const n = rings(0.20);
  return sheet(round(34 * q), round(12 * q), (u, v) => { const a = u * TAU, y = lerp(1.18, 0.615, v), s = smooth(1.18, 0.62, y), g = (fold(a * 7 + 1.3 * wave(sin(a) * 1.5, y * 2, cos(a) * 1.5)) - 0.5) * 0.020 * s, [x, z] = about(a, lerp(0.140, 0.190, s) + g, lerp(0.105, 0.160, s) + g, lerp(0.100, 0.165, s) + g, 2.2), r = smooth(-0.05, 0.05, x), up = smooth(1.12, 0.94, y), low = 0.6 * smooth(0.66, 0.60, y); return { p: [x, y, z], uv: [1 + u * n, 2 + y], w: [[B.hips, 1 - up], [B.skirtR, up * r * (1 - low)], [B.skirtL, up * (1 - r) * (1 - low)], [B.lapR, up * r * low], [B.lapL, up * (1 - r) * low]], m: MAIL }; }, (p) => [p[0], 0, p[2]]);
}
/* Legs in mail, and feet: mail over the instep, a leather sole. A strap under the knee keeps it from sagging, which it does all the same. */
function legs(q) {
  const list = []; for (const S of ['L', 'R']) {
    const h = add(J['hip' + S], [0, 0.03, 0]), K = J['knee' + S], A = add(J['ankle' + S], [0, -0.035, 0.002]), k = S === 'R' ? 1 : -1, at = curve([h, mix(h, K, 0.5), add(K, [0, 0, 0.004]), add(mix(K, A, 0.42), [0, 0, 0.014]), A]), R = table([[0, 0.066, 0.084], [0.25, 0.068, 0.082], [0.42, 0.064, 0.072], [0.50, 0.064, 0.069], [0.56, 0.061, 0.066], [0.68, 0.066, 0.074], [0.82, 0.057, 0.061], [0.93, 0.049, 0.053], [1, 0.053, 0.058]]), n = rings(0.066);
    list.push(tube(round(22 * q), round(34 * q), at, [1, 0, 0], (t, a) => { const [x, z] = R(t), g = (fold(t * 74 + 1.4 * wave(sin(a) * 1.3, cos(a) * 1.3, k)) - 0.5) * 0.007 * (smooth(0.30, 0.44, t) * smooth(0.62, 0.52, t) + smooth(0.80, 0.95, t)) + wave(sin(a) * 2, t * 11, cos(a) * 2) * 0.004, tie = -0.006 * exp(-(((t - 0.575) / 0.012) ** 2)); return [x + g + tie, z + g + tie]; }, (t, a, p, u) => { const y = p[1], b = smooth(0.63, 0.50, y), f = smooth(0.125, 0.07, y); return { uv: [1 + u * n, 1 + t], w: [[B['thigh' + S], 1 - b], [B['shin' + S], b * (1 - f)], [B['foot' + S], b * f]], m: MAIL }; }));
    const x = J['ankle' + S][0], foot = curve([[x, 0.050, 0.088], [x, 0.056, 0.055], [x + k * 0.002, 0.060, -0.01], [x + k * 0.006, 0.046, -0.085], [x + k * 0.010, 0.032, -0.135], [x + k * 0.007, 0.024, -0.185], [x + k * 0.004, 0.019, -0.216]]), Q = table([[0, 0.0004, 0.0004], [0.06, 0.028, 0.034], [0.2, 0.038, 0.050], [0.4, 0.038, 0.052], [0.6, 0.045, 0.039], [0.78, 0.043, 0.028], [0.93, 0.024, 0.017], [1, 0.0004, 0.0004]]);
    const sole = tube(round(18 * q), round(16 * q), foot, [1, 0, 0], (t) => Q(t), (t, a, p, u) => ({ uv: [1 + u * rings(0.045), 1 + t * 0.34], w: [[B['foot' + S], 1]], m: p[1] < 0.014 ? HIDE : MAIL })); for (let i = 1; i < sole.P.length; i += 3) sole.P[i] = max(sole.P[i], 0.002); list.push(sole);
    list.push(ribbon(q, 26, (a) => { const [x1, z1] = R(0.575), o = at(0.575); return [o[0] + cos(a) * (x1 + 0.002), o[1] + 0.004 * sin(a + k), o[2] + sin(a) * (z1 + 0.002)]; }, 0.011, 0.003, () => [[B['shin' + S], 1]]));
  } return list;
}
/* A strap round something: at(a) its middle, `tall` half as high, `thick`. */
function ribbon(q, n, at, tall, thick, w, m) { const c = [0, 0, 0]; for (let i = 0; i < 12; i++) { const p = at((i / 12) * TAU); for (let k = 0; k < 3; k++) c[k] += p[k] / 12; } return sheet(max(10, round(n * q)), 4, (u, v) => { const a = u * TAU, p = at(a), o = norm([p[0] - c[0], 0, p[2] - c[2]]), s = v * 2 - 1, lift = thick * (1 - s ** 4); return { p: [p[0] + o[0] * lift, p[1] + s * tall, p[2] + o[2] * lift], uv: [1 + u * 0.8, 1 + s * tall], w: w(p), m: m || HIDE }; }, (p) => [p[0] - c[0], 0, p[2] - c[2]]); }
/* The belt, lower on his left, with the end of it hanging down. */
function belt(q) {
  const at = (a) => { const y = 1.212 + 0.010 * sin(a) + 0.004 * cos(a), [h, f, b] = TRUNK(1.215), [x, z] = about(a, h + 0.016, f + 0.017, b + 0.016, 2.4); return [x, y, z]; }, list = [ribbon(q, 44, at, 0.0185, 0.0055, () => [[B.hips, 0.7], [B.chest, 0.3]])], o = at(0.30), d = norm([o[0], 0, o[2]]), s = [d[2], 0, -d[0]];
  const tail = curve([add(o, mul(d, 0.010)), add(add(o, mul(d, 0.018)), [0, -0.05, 0]), add(add(o, mul(d, 0.034)), [0.004, -0.20, 0]), add(add(o, mul(d, 0.050)), [0.010, -0.36, 0.004])]);
  list.push(sheet(2, round(12 * q), (u, v) => ({ p: add(tail(v), mul(s, (u - 0.5) * 0.030 * (1 - 0.9 * smooth(0.95, 1, v)))), uv: [1 + u * 0.03, 1 + v * 0.36], w: [[B.hips, 1 - smooth(0.05, 0.5, v)], [B.skirtR, smooth(0.05, 0.5, v)]], m: HIDE }), () => d));
  const frame = (a) => add(o, add(mul(d, 0.011), add(mul(s, 0.024 * sign(cos(a)) * pow(abs(cos(a)), 0.5)), [0, 0.027 * sign(sin(a)) * pow(abs(sin(a)), 0.5), 0]))); list.push(tube(5, round(20 * q), (t) => frame(t * TAU), d, () => [0.0042, 0.0042], () => ({ uv: [1, 1], w: [[B.hips, 0.7], [B.chest, 0.3]], m: IRON }))); return list;
}
/* Sleeves of mail over a quilted coat. They sag above the elbow and before the wrist. The right one ends open: the hand that comes out of it is too thin for it. */
function sleeves(q) {
  const list = []; for (const S of ['L', 'R']) {
    const k = S === 'R' ? 1 : -1, s = J['shoulder' + S], e = J['elbow' + S], w = J['wrist' + S], open = S === 'R', end = add(w, mul(FORE[S], open ? 0.004 : 0.012)), at = curve([add(s, [-k * 0.085, -0.020, 0]), add(s, [k * 0.004, -0.036, 0]), mix(s, e, 0.52), e, mix(e, end, 0.5), end]), n = rings(0.075);
    const R = table([[0, 0.044, 0.056], [0.10, 0.070, 0.082], [0.20, 0.079, 0.089], [0.34, 0.073, 0.080], [0.50, 0.063, 0.069], [0.60, 0.060, 0.066], [0.72, 0.060, 0.064], [0.88, 0.050, 0.053], [0.97, 0.045, 0.048], [1, open ? 0.050 : 0.043, open ? 0.053 : 0.046]]);
    const r = (t, a) => { const [x, z] = R(t), g = (fold(t * 92 + 1.7 * wave(sin(a) * 1.4, cos(a) * 1.4, k * 2)) - 0.5) * 0.014 * (smooth(0.40, 0.54, t) * smooth(0.70, 0.62, t) + 0.9 * smooth(0.78, 0.90, t)) + wave(sin(a) * 1.8, t * 8, cos(a) * 1.8 + k) * 0.006 * smooth(0.1, 0.3, t); return [x + g, z + g]; };
    list.push(tube(round(24 * q), round(38 * q), at, [1, 0, 0], r, (t, a, p, u) => { const d = dot(sub(p, s), norm(sub(e, s))), l = len(sub(e, s)), b = smooth(-0.07, 0.05, d + (abs(p[0]) - 0.25) * 0.6), f = smooth(l - 0.055, l + 0.055, dot(sub(at(t), s), norm(sub(e, s))) + (t > 0.62 ? 0.1 : 0)); return { uv: [1 + u * n, 1 + t * 0.80], w: [[B.chest, 1 - b], [B['arm' + S], b * (1 - f)], [B['fore' + S], b * f]], m: MAIL }; }, open ? { vs: (v) => min(1, v * 1.0) } : undefined));
  } return list;
}
/* What a fist is told in, for the fields of both hands. */
const inFist = (S) => { const { O, Y, D, C } = FIST[S]; return (x, y, z) => { const p = [x - O[0], y - O[1], z - O[2]]; return [dot(p, Y), dot(p, D), dot(p, C)]; }; }, reachOf = (S, r) => ({ lo: FIST[S].O.map((v, i) => min(v, J['wrist' + S][i]) - r), hi: FIST[S].O.map((v, i) => max(v, J['wrist' + S][i]) + r) });
/* The right hand, bare. Everything is there that belongs to a hand, but nothing over the bones except skin. Somebody who looks twice sees that it is too thin and too long; it is no skeleton. */
function hand(tris) {
  const L = inFist('R'), G = 0.0245, parts = [], P = (l, k) => parts.push([cord(l, { n: 5 }), k]), ring = (d) => [G * sin((d * PI) / 180), G * cos((d * PI) / 180)]; // the grip in the fist is 16 mm thick
  [[0.033, 1.00, 0], [0.0125, 1.08, 2], [-0.0085, 1.03, -1], [-0.0285, 0.88, 1]].forEach(([a, l, lean]) => {
    const k0 = [a * 1.02, 0.020 * l + 0.006, 0.0285], j1 = ring(62 * l + 14), j2 = ring(118 * l + 10), tip = ring(176 * l + 14), a2 = a * 0.94;
    P([[a * 0.45, -0.080, 0.012, 0.0068], [a * 0.80, -0.035, 0.0235, 0.0058], [...k0, 0.0098]], 0.007); // the bone in the back of the hand, up to the knuckle
    P([[...k0, 0.0094], [a, (k0[1] + j1[0]) / 2 + 0.004, (k0[2] + j1[1]) / 2 + 0.002, 0.0076], [a2, j1[0] + 0.002, j1[1], 0.0084]], 0.003);
    P([[a2, j1[0] + 0.002, j1[1], 0.0082], [a2, (j1[0] + j2[0]) / 2 + 0.003, (j1[1] + j2[1]) / 2 - 0.002, 0.0070], [a2 + lean * 5e-4, j2[0], j2[1], 0.0074]], 0.002);
    P([[a2 + lean * 5e-4, j2[0], j2[1], 0.0072], [a2, (j2[0] + tip[0]) / 2, (j2[1] + tip[1]) / 2 - 0.002, 0.0062], [a2, tip[0], tip[1] - 0.001, 0.0044]], 0.002);
  });
  P([[0.012, -0.088, 0.004, 0.0085], [0.034, -0.052, -0.004, 0.0072], [0.044, -0.018, -0.014, 0.0092]], 0.008); P([[0.044, -0.018, -0.014, 0.0088], [0.043, 0.004, -0.024, 0.0060], [0.034, 0.018, -0.029, 0.0076]], 0.003); P([[0.034, 0.018, -0.029, 0.0074], [0.020, 0.028, -0.029, 0.0064], [0.006, 0.033, -0.026, 0.0046]], 0.002); // the thumb, over the fingers
  const flesh = ball([0.002, -0.028, 0.0120], [0.037, 0.060, 0.0165]), wrist = cord([[0.002, -0.066, 0.008, 0.0165], [0, -0.092, 0.004, 0.0175], [0, -0.130, 0.002, 0.0185], [0, -0.185, 0, 0.0225]], { flat: [0, 0, 1], sq: 0.72, n: 4 }), knob = ball([-0.017, -0.100, 0.011], [0.0088, 0.0088, 0.0088]);
  const f = (x, y, z) => { const [a, b, c] = L(x, y, z); let d = smin(flesh.d(a, b, c), wrist.d(a, b, c), 0.014); d = smin(d, knob.d(a, b, c), 0.007); for (const [q, k] of parts) d = smin(d, q.d(a, b, c), k); return d; }, r = reachOf('R', 0.085);
  return solid(f, r.lo, r.hi, 0.0030, tris, (p) => { const [a, b, c] = L(...p), w = smooth(-0.115, -0.080, b); return { uv: [1 + a, 1 + b], w: [[B.handR, w], [B.foreR, 1 - w]], m: SKIN }; });
}
/* The left one in its mitten of mail, with leather in the palm. */
function mitten(tris) {
  const L = inFist('L'), body = ball([-0.002, 0.004, 0.006], [0.052, 0.043, 0.041]), back = ball([0, -0.032, 0.016], [0.043, 0.055, 0.026]), cuff = cord([[0, -0.060, 0.010, 0.040], [0, -0.092, 0.004, 0.0435], [0, -0.125, 0, 0.047]], { flat: [0, 0, 1], sq: 0.86, n: 4 }), thumb = cord([[0.024, -0.060, -0.004, 0.019], [0.046, -0.024, -0.020, 0.0175], [0.040, 0.010, -0.036, 0.0165], [0.018, 0.026, -0.040, 0.0135]], { n: 5 });
  const f = (x, y, z) => { const [a, b, c] = L(x, y, z); let d = smin(body.d(a, b, c), back.d(a, b, c), 0.016); d = smin(d, cuff.d(a, b, c), 0.018); d = smin(d, thumb.d(a, b, c), 0.008); return d - 0.0022 * wave(a * 26, b * 44, c * 30); }, r = reachOf('L', 0.085);
  return solid(f, r.lo, r.hi, 0.0048, tris, (p) => { const [a, b, c] = L(...p), w = smooth(-0.125, -0.075, b); return { uv: [1 + Math.atan2(a, c) * 0.07035, 1 + b * 1.45], w: [[B.handL, w], [B.foreL, 1 - w]], m: MAIL }; });
}
/* The right one's mitten: slipped off through the slit in its palm, it hangs from the cuff. */
function glove(q) {
  const o = J.glove, at = curve([add(o, [-0.010, 0.030, 0]), add(o, [0, -0.005, 0.002]), add(o, [0.006, -0.060, 0.004]), add(o, [0.004, -0.120, 0.002]), add(o, [0, -0.165, -0.002])]), R = table([[0, 0.008, 0.022], [0.25, 0.009, 0.028], [0.55, 0.014, 0.036], [0.85, 0.012, 0.031], [1, 0.002, 0.008]]), n = rings(0.048);
  return tube(round(16 * q), round(12 * q), at, [1, 0, 0], (t, a) => { const [x, z] = R(t), g = wave(a, t * 7, 3) * 0.005; return [x + g, z + g]; }, (t, a, p, u) => ({ uv: [1 + u * n, 1 + t * 0.29], w: [[B.glove, smooth(0, 0.3, t)], [B.foreR, 1 - smooth(0, 0.3, t)]], m: MAIL }));
}
/* Mail round his neck, from under the helm into the coat. */
function throat(q) { const n = rings(0.11); return sheet(round(30 * q), round(8 * q), (u, v) => { const a = u * TAU, y = lerp(1.86, 1.728 - 0.012 * cos(u * TAU), v), s = smooth(1.825, 1.728, y), g = (fold(a * 9 + 1.5 * wave(sin(a) * 1.5, y * 9, cos(a) * 1.5)) - 0.5) * 0.012 * s, [x, z] = about(a, lerp(0.086, 0.186, s ** 1.4) + g, lerp(0.092, 0.140, s) + g, lerp(0.090, 0.142, s) + g, 2.2), h = smooth(1.75, 1.83, y); return { p: [x, y, z + 0.002], uv: [1 + u * n, 1 + y - 1.7], w: [[B.head, h], [B.chest, 1 - h]], m: MAIL }; }, (p) => [p[0], 0, p[2]]); }

// ---- The helm -----------------------------------------------------------------------------------------------
const SLIT = 2.012, BROW = 2.094; // how high he looks out; where the flat top begins
/* How far a place is from the wall of the helm, without holes. Flat on top, straight at the sides, before his face a blunt keel that comes lower than behind. */
function shell(x, y, z) {
  const low = 1.772 + 0.034 * smooth(-0.11, 0.12, z), top = 2.137 - 0.004 * hypot(x, z) / 0.12, eye = smooth(2.030, 2.137, y), chin = smooth(1.99, 1.775, y), half = 0.1165 - 0.0185 * eye - 0.0105 * chin, front = 0.1540 - 0.0250 * eye - 0.0080 * chin, back = 0.1360 - 0.0130 * eye - 0.0060 * chin;
  const keel = 1 - 0.120 * min(1, abs(x) / 0.090) * smooth(0, -0.08, z), R = (z < 0 ? front : back) * keel, X = abs(x) / half, Z = abs(z) / R, e = z < 0 ? 2.35 : 2.5, s = pow(X, e) + pow(Z, e), k = pow(s, 1 / e), g = hypot(pow(X, e - 1) / half, pow(Z, e - 1) / R) / (pow(s, (e - 1) / e) || 1), d = s < 1e-6 ? -min(half, R) : (k - 1) / max(g, 1);
  return smax(smax(d, y - top, 0.007), low - y, 0.006);
}
/* Blows it has taken: middle, how wide, how deep. */
const DENTS = [[[0.095, 1.955, -0.085], 0.050, 0.0085], [[-0.070, 2.118, -0.070], 0.040, 0.0080], [[-0.104, 1.88, -0.020], 0.046, 0.0070], [[0.050, 2.140, 0.050], 0.055, 0.0070], [[0.030, 1.86, -0.140], 0.034, 0.0040], [[0.060, 1.95, 0.110], 0.050, 0.0070]];
/* One long cut from above, across the plate beside his left eye. */
const SCAR = [[-0.035, 2.085, -0.142], [-0.088, 1.935, -0.105]];
function helmField(x, y, z) {
  let d = shell(x, y, z); const front = smooth(0.016, 0.010, z);
  d -= 0.0030 * smooth(BROW - 0.0018, BROW + 0.0018, y); // the rim of the top plate goes over the walls,
  d -= 0.0028 * front * (1 - smooth(BROW - 0.004, BROW, y)); // the front plate over the back one,
  d -= 0.0030 * front * smooth(0.016, 0.011, abs(y - SLIT)) * smooth(-0.012, -0.022, z); // and a strip is riveted round the slit
  d -= 0.0022 * smooth(1.797, 1.792, y - 0.030 * smooth(-0.10, 0.12, z)); // the lower edge is turned over
  for (const [c, w, h] of DENTS) { const r = hypot(x - c[0], y - c[1], z - c[2]) / w; if (r < 1) d += h * (1 - r * r) ** 2; }
  { const [a, b] = SCAR, v = sub(b, a), t = clamp(dot(sub([x, y, z], a), v) / dot(v, v), 0, 1), q = sub([x, y, z], add(a, mul(v, t))), r = len([q[0], q[1] * 0.9, q[2]]); d += 0.0045 * exp(-((r / 0.0042) ** 2)) * smooth(0, 0.12, t) * smooth(1, 0.8, t); }
  d += (noise(x * 34, y * 34, z * 34) - 0.5) * 0.0022;
  const wall = shell(x, y, z), cut = max(abs(y - SLIT - 0.004 * smooth(0.02, 0.10, abs(x))) - 0.0078, -(wall + 0.046), z + 0.030, abs(x) - 0.104); return smax(d, -cut, 0.0022);
}
function helm(tris) {
  const e = 0.0075; return solid(helmField, [-0.13, 1.755, -0.17], [0.13, 2.155, 0.155], 0.0040, tris, (p) => { const [x, y, z] = p, inside = shell(x, y, z) < -0.0055, c = helmField(x, y, z), bend = (helmField(x + e, y, z) + helmField(x - e, y, z) + helmField(x, y + e, z) + helmField(x, y - e, z) + helmField(x, y, z + e) + helmField(x, y, z - e) - 6 * c) / (e * e); return { uv: [clamp(bend / 260, 0, 1) * WIDE, 0], w: [[B.head, 1]], m: inside ? VOID : IRON }; }, (x, y, z) => (z < -0.02 && abs(y - SLIT) < 0.03 ? 9 : 1));
}
/* How far the wall of the helm is from its middle, on the way a at height y. */
function wall(a, y) { let lo = 0.05, hi = 0.20; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (shell(m * sin(a), min(y, 2.10), -m * cos(a)) < 0) lo = m; else hi = m; } return lo; }
/* What is left of a cloth that once hung from the helm to keep the sun off, a long way from here: strips, most of them on his left. */
function rags(q) {
  const R = dice(11), list = [], n = 9;
  for (let i = 0; i < n; i++) {
    const c = -1.75 + (3.05 * (i + 0.5)) / n + (R() - 0.5) * 0.14, w = 0.17 + 0.10 * R(), l = (0.20 + 0.30 * R()) * (c < 0.2 ? 1.15 : 0.62), tilt = (R() - 0.5) * 0.22, off = 0.002 + 0.004 * (i % 3), ph = R() * 9, y0 = 2.084 - 0.010 * R();
    list.push(sheet(max(2, round(5 * q)), max(4, round(13 * q)), (u, v) => {
      const s = u * 2 - 1, t = clamp(v, 0, 1) * l, k = smooth(0.05, 0.42, t), thin = 1 - 0.55 * smooth(0.5, 1, v), a = PI + c + tilt * t * 2.2 + s * w * thin * lerp(1, 0.80, k), y = y0 - t, r = wall(a, y > 1.80 ? y : 1.80), g = off + 0.055 * k * k + (fold(s * 3.4 + ph + 1.6 * wave(t * 5, i, 3)) - 0.3) * 0.016 * smooth(0.02, 0.2, t) + 0.05 * smooth(1.86, 1.62, y), hang = smooth(0.08, 0.34, t);
      return { p: [(r + g) * sin(a), y, -(r + g) * cos(a)], uv: [1 + i * 0.12 + s * 0.05, (1 - v) * l], w: [[B.head, 1 - hang], [B.veil, hang]], m: RAG };
    }, (p) => [p[0], 0, p[2]]));
  }
  list.push(sheet(round(46 * q), 3, (u, v) => { const a = u * TAU, t = clamp(v, 0, 1), y = 2.092 - 0.019 * t, r = wall(a, y) + 0.0040 + 0.0022 * sin(t * PI); return { p: [r * sin(a), y, -r * cos(a)], uv: [1.6, 0], w: [[B.head, 1]], m: IRON }; }, (p) => [p[0], 0, p[2]])); // under a band of iron
  return list;
}

// ---- The cloak ------------------------------------------------------------------------------------------------
function cloak(q) {
  const R = dice(17), rips = Array.from({ length: 9 }, () => [R() * 2 - 1, 0.025 + 0.05 * R(), 0.03 + 0.13 * R() * R()]);
  const f = (u, v) => {
    const s = u * 2 - 1, th = s * 1.90, c = cos(th), n = sin(th), a = abs(s), rip = rips.reduce((k, [x, w, d]) => k + d * exp(-(((s - x) / w) ** 2)), 0) + 0.02 * wave(s * 9, 3, 3), hem = 0.275 + 0.05 * a * a + max(0, rip) * 1.0, side = s * 0.345;
    const P = [[0.124 * n, 1.772 + 0.012 * c, 0.012 + 0.126 * max(c, -0.5)], [0.215 * n, 1.752 - 0.004 * a, 0.012 + 0.160 * max(c, -0.55)], [0.322 * sign(n) * abs(n) ** 0.85, 1.728 - 0.040 * abs(c), 0.010 + 0.180 * max(c, -0.50)], [0.378 * sign(n) * abs(n) ** 0.8, 1.600, 0.016 + 0.184 * max(c, -0.42)], [lerp(0.356 * n, side, 0.4), 1.43, 0.066 + 0.140 * max(c, 0) + 0.010 * (1 - a)], [side * 1.02, 1.20, 0.212 - 0.080 * a * a], [side * 1.02, 0.96, 0.246 - 0.062 * a * a], [side * 1.05, 0.66, 0.270 - 0.050 * a * a], [side * 1.10, hem, 0.290 - 0.040 * a * a]];
    const t = clamp(v, 0, 1), p = curve(P)(t), k = smooth(0.18, 0.95, t), o = norm([p[0] * 0.55, 0, max(p[2], 0.05)]), g = (fold(s * 15.5 + 2.1 * wave(s * 1.6, t * 1.5, 8) + 0.6) - 0.55) * lerp(0.010, 0.074, k) + (fold(s * 37 + 2 * wave(s * 4, t * 2.2, 2)) - 0.5) * 0.010 * smooth(0.05, 0.3, t) + wave(s * 4, t * 9, 6) * 0.005; const e = add(p, mul(o, g)), y = e[1], x = clamp(s * 1.32, -1, 1), over = smooth(1.58, 1.30, y), arm = 0.62 * smooth(0.45, 0.85, a) * smooth(0.16, 0.30, t), low = smooth(1.20, 0.90, y), L = max(0, -x), Q = max(0, x), M = 1 - L - Q;
    return { p: e, uv: [1.5 + s * 0.62, max(0, y - hem) + (a > 0.985 ? 0 : 0)], w: [[B.chest, (1 - over) * (1 - arm)], [s > 0 ? B.mantR : B.mantL, (1 - over) * arm], [B.cape0a, over * (1 - low) * L], [B.cape1a, over * (1 - low) * M], [B.cape2a, over * (1 - low) * Q], [B.cape0b, over * low * L], [B.cape1b, over * low * M], [B.cape2b, over * low * Q]], m: WOOL };
  };
  const list = [sheet(round(76 * q), round(40 * q), f, (p, u, v) => (v < 0.42 ? [p[0], 0.4 * (1 - v), p[2] - 0.01] : [p[0] * 0.4, 0, 1]))];
  const l = add(f(0.004, 0.13).p, [0, 0.004, -0.004]), r = add(f(0.996, 0.13).p, [0, 0.004, -0.004]), at = curve([l, [-0.075, 1.690, -0.166], [0, 1.668, -0.186], [0.075, 1.690, -0.166], r]); list.push(tube(6, round(20 * q), at, [0, 1, 0], () => [0.0062, 0.0062], (t, a) => ({ uv: [1 + a * 0.01, 1 + t * 0.4], w: [[B.chest, 1]], m: HIDE }))); // a cord across his chest holds it,
  for (const p of [l, r]) { const d = norm([p[0] * 0.5, 0.45, -1]); list.push(tube(round(14 * q), 5, (t) => add(p, mul(d, -0.004 + 0.012 * t)), [0, 1, 0], (t) => { const w = 0.0195 * sqrt(max(0, 1 - ((t - 0.35) / 0.66) ** 2)) + 1e-4; return [w, w]; }, () => ({ uv: [1, 1], w: [[B.chest, 1]], m: IRON }))); } return list; // from two bosses
}

// ---- What he holds ------------------------------------------------------------------------------------------------
/* The shield, face to -z, its own middle at 0. Half as wide at height y. */
const TOP = 0.400, TIP = -0.690, HALF = 0.300, broad = (y) => HALF * (y > 0.10 ? 1 - 0.02 * ((y - 0.10) / 0.30) ** 2 : max(0, 1 - pow((0.10 - y) / (0.10 - TIP), 1.75)));
/* Bites out of its edge: side, height, how tall, how deep. */
const BITES = [[1, 0.23, 0.022, 0.024], [1, -0.16, 0.030, 0.032], [-1, 0.02, 0.022, 0.018], [-1, -0.33, 0.026, 0.022]], NOTCH = [[-0.12, 0.020, 0.030], [0.17, 0.014, 0.020], [0.05, 0.010, 0.012]];
function shield(q) {
  const list = [], w = [[B.shield, 1]], bow = (x) => 0.075 * (1 - (x / HALF) ** 2), f = (front) => (u, v) => { const s = clamp(u, 0, 1) * 2 - 1, y0 = lerp(TOP, TIP + 0.002, v); let x = s * broad(y0), y = y0 + 0.018 * (1 - s * s) * smooth(0.10, TOP, y0); if (abs(s) > 0.90) for (const [k, h, t, d] of BITES) if (k * s > 0) x -= k * d * exp(-(((y0 - h) / t) ** 2)); if (v < 0.03) for (const [h, t, d] of NOTCH) y -= d * exp(-(((x - h) / t) ** 2)); return { p: [x, y, -bow(x) + 0.038 + (front ? -0.006 : 0.007)], uv: [1 + x, 1 + y], w, m: front ? PAINT : WOOD }; };
  const us = (t) => 0.5 + 0.5 * sign(t - 0.5) * pow(abs(t * 2 - 1), 0.85), vs = (t) => t;
  list.push(sheet(round(24 * q), round(64 * q), f(true), () => [0, 0, -1], { us, vs }), sheet(round(12 * q), round(40 * q), f(false), () => [0, 0, 1], { us, vs }));
  const F = f(true), K = f(false), path = (t) => (t < 0.18 ? [t / 0.18, 0] : t < 0.59 ? [1, (t - 0.18) / 0.41] : [0, 1 - (t - 0.59) / 0.41]);
  list.push(sheet(round(190 * q), 6, (u, v) => { const [a, b] = path(clamp(u, 0, 1)), p = F(a, b).p, m = mix(p, K(a, b).p, 0.5), o = norm(b < 0.004 && a > 0.004 && a < 0.996 ? [0, 1, 0] : [sign(a - 0.5) * (p[1] > 0.1 ? 1 : 0.86), p[1] > 0.1 ? 0 : -0.5, 0]), h = (v - 0.5) * 2, lip = 0.013 * smooth(0.45, 1, abs(h)); return { p: add(m, add(mul(o, 0.0065 * sqrt(max(0, 1 - h ** 4)) - lip), [0, 0, sign(h) * 0.0112 * pow(abs(h), 0.45)])), uv: [1 + p[0], 1 + p[1]], w, m: HIDE }; }, (p, u, v) => { const [a, b] = path(clamp(u, 0, 1)), h = (v - 0.5) * 2, k = 1 - abs(h) ** 1.5; return [b < 0.004 ? 0 : sign(a - 0.5) * k, b < 0.004 ? k : -0.2 * k, h * 1.2]; }));
  for (const [y, l, x0] of [[0.06, 0.10, 0.10], [-0.02, 0.10, -0.13]]) list.push(sheet(3, round(8 * q), (u, v) => ({ p: [x0 + (u - 0.5) * 0.032, y + (v - 0.5) * 2 * l, 0.046 - bow(x0) + 0.050 * sin(v * PI)], uv: [1 + u * 0.03, 1 + v * 0.2], w, m: HIDE }), () => [0, 0, 1])); // the straps his arm goes through
  return list;
}
/* The sword, in the fist at 0, its point 2.1 m up: as long as the rules have it. Plain: a straight guard, a wheel at the end, nothing on it. */
const HILT = 0.080, POINT = 2.100;
function sword(q) {
  const w = [[B.sword, 1]], list = [], wide = (y) => { const t = (y - HILT) / (POINT - HILT); return lerp(0.0385, 0.0265, t) * (t > 0.93 ? sqrt(max(0, 1 - ((t - 0.93) / 0.07) ** 1.7)) : 1); }, thick = (y) => lerp(0.0062, 0.0034, (y - HILT) / (POINT - HILT)), R = dice(3), nick = Array.from({ length: 15 }, () => [HILT + 0.3 + R() * 1.6, R() < 0.5 ? 1 : -1, 0.004 + 0.006 * R(), 0.0015 + 0.003 * R()]);
  const rows = [-1, -0.80, -0.42, 0, 0.42, 0.80, 1], up = [0, 0.62, 1, 0.80, 1, 0.62, 0];
  for (const side of [-1, 1]) list.push(sheet(6, round(34 * q), (u, v) => { const t = clamp(u, 0, 1) * 6, i = min(5, floor(t)), g = t - i, s = lerp(rows[i], rows[i + 1], g), h = lerp(up[i], up[i + 1], g), y = lerp(HILT - 0.004, POINT, clamp(v, 0, 1)); let b = wide(y); for (const [n, k, l, d] of nick) if (k * s > 0) b -= d * exp(-(((y - n) / l) ** 2)); return { p: [side * thick(y) * h * (y > POINT - 0.02 ? (POINT - y) / 0.02 : 1), y, s * b], uv: [1 + s * 0.5, (clamp(v, 0, 1)) * 3.9], w, m: STEEL }; }, () => [side, 0, 0], { vs: (t) => (t < 0.85 ? (t / 0.85) * 0.93 : 0.93 + ((t - 0.85) / 0.15) * 0.07) }));
  list.push(tube(8, round(10 * q), (t) => [0, HILT + 0.001 + 0.004 * (2 * t - 1) ** 2, (t * 2 - 1) * 0.145], [1, 0, 0], (t) => { const e = abs(t * 2 - 1), c = e > 0.995 ? 0.1 : 1; return [(0.0095 - 0.002 * e) * c, (0.0105 + 0.0015 * e ** 6) * c]; }, () => ({ uv: [1.6, 1], w, m: IRON }), { vs: (t) => (t < 0.08 ? t * 0.05 : t > 0.92 ? 1 - (1 - t) * 0.05 : 0.004 + ((t - 0.08) / 0.84) * 0.992) }));
  list.push(tube(round(12 * q), round(26 * q), (t) => [0, lerp(HILT - 0.006, -0.205, t), 0], [1, 0, 0], (t, a) => { const g = 0, s = 1 - 0.18 * t; return [(0.0130 + g) * s, (0.0170 + g) * s]; }, (t, a, p, u) => ({ uv: [1 + u * 0.1, 1 + t * 0.28], w, m: HIDE })));
  list.push(tube(round(26 * q), 12, (t) => [(t * 2 - 1) * 0.0185, -0.228, 0], [0, 1, 0], (t) => { const s = abs(t * 2 - 1), r = s > 0.995 ? 0.0002 : s > 0.86 ? 0.0165 : s > 0.60 ? lerp(0.0325, 0.0175, (s - 0.60) / 0.26) : 0.0345; return [r, r]; }, () => ({ uv: [1.5, 1], w, m: IRON }), { vs: (t) => t }));
  return list;
}

/* All of him. q: 1 near by, less far off. Gives { body, shield, sword }, lists of nets. */
function knight(q) {
  const far = q < 0.8; return { body: [torso(q), ...skirts(q), shirt(far ? 0.4 : q), ...legs(q), ...belt(q), ...sleeves(q), hand(far ? 360 : 2300), mitten(far ? 160 : 760), glove(q), throat(q), helm(far ? 700 : 5200), ...rags(q), ...cloak(q)], shield: shield(q), sword: sword(q) };
}
module.exports = { J, BONES, B, WIDE, knight, helm, hand, mitten, FIST, HILT, POINT, MADE: { IRON, MAIL, COAT, WOOL, HIDE, STEEL, PAINT, WOOD, SKIN, VOID, RAG } };
