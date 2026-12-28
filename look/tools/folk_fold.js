/* Folds that all clothes of the lane share: two square pieces of wool, pushed together on a soft body until they buckle,
 * whose edges meet. One is a sleeve or a hose, too long for its limb: rings and slanting creases. The other lies on a
 * trunk: long folds that hang from the shoulders and run out. js/street_people.js lays them round arms, legs and bodies.
 * -> four values a texel: which way the cloth leans (two for the sleeve, two for the trunk). Used by tools/street_bake.js.
 *   node look/tools/folk_fold.js <folder>       writes them as a plain picture to look at */
'use strict';
const { dice } = require('./man_shape.js');

/* n x n points a texel apart, too long by `more` across [u, v]; `sag`: how much its own weight pulls it down v. */
function buckle(n, more, sag, stiff, rounds, seed, from, first) {
  const N = n * n, X = new Float64Array(N * 3), px = n * (1 - more[0]), py = n * (1 - more[1]), rnd = dice(seed), id = (i, j) => ((i + n) % n) + n * ((j + n) % n);
  if (from) { const m = from.n, at = (i, j, k) => { const a = i / 2, b = j / 2, i0 = Math.floor(a), j0 = Math.floor(b), u = a - i0, v = b - j0, get = (p, q) => from.X[(((p + m) % m) + m * ((q + m) % m)) * 3 + k] + (k === 0 ? Math.floor(p / m) * m * (1 - more[0]) : k === 1 ? Math.floor(q / m) * m * (1 - more[1]) : 0); return 2 * ((get(i0, j0) * (1 - u) + get(i0 + 1, j0) * u) * (1 - v) + (get(i0, j0 + 1) * (1 - u) + get(i0 + 1, j0 + 1) * u) * v); }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) X[(i + n * j) * 3 + k] = at(i, j, k); }
  else for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = (i + n * j) * 3, a = (i / n) * 6.28319, b = (j / n) * 6.28319; X[c] = i * (1 - more[0]); X[c + 1] = j * (1 - more[1]); X[c + 2] = 2.4 + first(a, b) + 0.1 * rnd(); }
  const links = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [a, b, k] of [[1, 0, 0.5], [0, 1, 0.5], [1, 1, 0.12], [1, -1, 0.12], [2, 0, stiff], [0, 2, stiff], [4, 0, stiff * 0.8], [0, 4, stiff * 0.8], [7, 0, stiff * 0.35], [0, 7, stiff * 0.35], [4, 4, stiff * 0.3], [4, -4, stiff * 0.3]]) links.push([(i + n * j) * 3, id(i + a, j + b) * 3, Math.hypot(a, b), k, (i + a >= n ? px : i + a < 0 ? -px : 0), (j + b >= n ? py : j + b < 0 ? -py : 0)]);
  const A = Int32Array.from(links, (l) => l[0]), B = Int32Array.from(links, (l) => l[1]), R = Float64Array.from(links, (l) => l[2]), K = Float64Array.from(links, (l) => l[3]), Ox = Float64Array.from(links, (l) => l[4]), Oy = Float64Array.from(links, (l) => l[5]), order = Int32Array.from({ length: links.length }, (_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
  for (let r = 0; r < rounds; r++) {
    for (let c = 0; c < N * 3; c += 3) { X[c + 1] -= sag * X[c + 2] * 0.01; X[c + 2] *= 0.9985; if (X[c + 2] < 0) X[c + 2] *= 0.5; } // the body under it, and what draws it to the body
    for (const l of order) { const a = A[l], b = B[l], dx = X[b] + Ox[l] - X[a], dy = X[b + 1] + Oy[l] - X[a + 1], dz = X[b + 2] - X[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, k = (K[l] * (d - R[l]) * 0.5) / d; X[a] += dx * k; X[a + 1] += dy * k; X[a + 2] += dz * k; X[b] -= dx * k; X[b + 1] -= dy * k; X[b + 2] -= dz * k; }
  }
  return { n, X, px, py };
}
/* How the cloth leans at every point, where it lay when it was flat: [across, up], -1 to 1. */
function lean(c) {
  const { n, X, px, py } = c, out = new Float32Array(n * n * 2), get = (i, j) => { const k = (((i + n) % n) + n * ((j + n) % n)) * 3; return [X[k] + Math.floor(i / n) * px, X[k + 1] + Math.floor(j / n) * py, X[k + 2]]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = get(i + 1, j), b = get(i - 1, j), p = get(i, j + 1), q = get(i, j - 1), u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1; out[(i + n * j) * 2] = w[0] / l; out[(i + n * j) * 2 + 1] = w[1] / l; }
  return out;
}
/* Wool is thick: no crease in it is sharper than a few texels. */
function soften(x, n, rounds) { for (let r = 0; r < rounds; r++) for (const [di, dj] of [[1, 0], [0, 1]]) { const c = x.slice(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { let s = 0; for (const [d, w] of [[-2, 0.1], [-1, 0.24], [0, 0.32], [1, 0.24], [2, 0.1]]) s += w * c[(((i + di * d + n) % n) + n * ((j + dj * d + n) % n)) * 2 + k]; x[(i + n * j) * 2 + k] = s; } } }
/* -> { size, texels: 0..1, four a texel } */
function folds() {
  const s = Math.sin, make = (more, sag, stiff, seed, first) => lean(buckle(256, more, sag, stiff * 0.8, 30, seed, buckle(128, more, sag, stiff, 160, seed, buckle(64, more, sag, stiff, 900, seed, null, first)))), wide = (x) => 2.2 * s(x) + 0.6 * s(2 * x + 1);
  const a = make([0.022, 0.066], 0.4, 0.6, 5, (a, b) => 0.75 * wide(2 * b + a + 0.9 * s(a + 0.6) + 0.7 * s(b + 2)) + 0.75 * wide(3 * b - a + 1.1 * s(2 * a + b + 3) + 2) * (0.6 + 0.4 * s(a + b))), b = make([0.036, 0.003], 0.1, 0.6, 9, (a, b) => 0.8 * wide(2 * a + 0.6 * s(b + 0.4) + 0.5 * s(a + 1)) * (0.7 + 0.3 * s(b + a)) + 0.8 * wide(3 * a + b + 0.7 * s(b + a + 2) + 1) * (0.5 + 0.5 * s(b + 1))), o = new Float32Array(256 * 256 * 4);
  for (const x of [a, b]) soften(x, 256, 2);
  for (let i = 0; i < 256 * 256; i++) o.set([a[i * 2], a[i * 2 + 1], b[i * 2], b[i * 2 + 1]].map((v) => 0.5 + 0.5 * v), i * 4); return { size: 256, texels: o };
}
module.exports = { folds };
if (require.main === module) {
  const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), t0 = Date.now(), f = folds(), n = f.size, W = n * 4, px = Buffer.alloc(W * n * 2 * 3), dir = process.argv[2], raw = path.join(dir, 'folds.rgb'); fs.mkdirSync(dir, { recursive: true });
  for (let y = 0; y < n * 2; y++) for (let x = 0; x < W; x++) { const k = x < n * 2 ? 0 : 2, i = ((x % n) + n * (n - 1 - (y % n))) * 4 + k, a = f.texels[i] * 2 - 1, b = f.texels[i + 1] * 2 - 1, c = Math.sqrt(Math.max(0, 1 - a * a - b * b)), l = Math.max(0, a * -0.5 + b * 0.55 + c * 0.67); px.fill(Math.round(255 * Math.pow(l * 0.85 + 0.05, 1 / 2.2)), (y * W + x) * 3, (y * W + x) * 3 + 3); }
  fs.writeFileSync(raw, px); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + n * 2, '-i', raw, path.join(dir, 'folds.png')]); fs.unlinkSync(raw); console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s', path.join(dir, 'folds.png'));
}
