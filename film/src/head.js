// The one face of the film, as a relief: the left half is Tom, the right half is the wolf. Same skull, same eyes, same scar.
// Worked out once for each opening of the mouth: which way every point looks and what the two lights reach. The painting is done in nine.js.
import { clamp, fbm, mix, noise } from './tools.js';

const { sqrt, min, max, abs, hypot, sin, cos } = Math;
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ball = (x, y, z, a, b, c, r) => hypot(x - a, y - b, z - c) - r;
const egg = (x, y, z, a, b, c, p, q, r) => { const u = (x - a) / p, v = (y - b) / q, w = (z - c) / r, k = hypot(u, v, w), g = hypot(u / p, v / q, w / r); return g > 1e-6 ? k * (k - 1) / g : -min(p, q, r); };
const stick = (x, y, z, ax, ay, az, bx, by, bz, r, s) => { const ux = bx - ax, uy = by - ay, uz = bz - az, h = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz)); return hypot(x - ax - ux * h, y - ay - uy * h, z - az - uz * h) - mix(r, s, h); };

export const EYE = [0.33, 0.02, 0.8]; // the same on both sides
/* x is always taken from the middle outwards. */
function man(x, y, z, open) {
  let d = egg(x, y, z, 0, 0.42, -0.1, 0.76, 0.76, 0.92);
  d = smin(d, egg(x, y, z, 0, -0.25, 0.16, 0.6, 0.76, 0.64), 0.2); d = smin(d, egg(x, y, z, 0, 0.05, -0.08, 0.7, 0.6, 0.68), 0.12);
  d = smin(d, stick(x, y, z, 0.6, -0.36, 0.0, 0.18, -0.93, 0.52, 0.13, 0.13), 0.22); // the jaw
  d = smin(d, egg(x, y, z, 0, -0.96, 0.56, 0.2, 0.14, 0.16), 0.14);
  d = smin(d, egg(x, y, z, 0.47, -0.2, 0.56, 0.17, 0.1, 0.18), 0.2); // cheekbone
  d = smax(d, -egg(x, y, z, 0.54, -0.56, 0.74, 0.16, 0.26, 0.2), 0.24); // hollow cheek
  d = smin(d, stick(x, y, z, 0.08, 0.19, 0.86, 0.5, 0.19, 0.64, 0.075, 0.07), 0.13); // brow
  d = smax(d, -egg(x, y, z, EYE[0], EYE[1] - 0.01, 1.0, 0.2, 0.13, 0.24), 0.13);
  d = smin(d, stick(x, y, z, 0, 0.14, 0.86, 0, -0.32, 1.12, 0.07, 0.085), 0.09); // nose
  d = smin(d, ball(x, y, z, 0, -0.35, 1.13, 0.1), 0.07); d = smin(d, ball(x, y, z, 0.105, -0.39, 1.0, 0.066), 0.05);
  d = smax(d, -ball(x, y, z, 0.06, -0.47, 1.05, 0.035), 0.03);
  d = smin(d, egg(x, y, z, 0, -0.62, 0.68, 0.3, 0.22, 0.2), 0.14);
  d = smin(d, stick(x, y, z, 0, -0.6, 0.89, 0.2, -0.645, 0.77, 0.036, 0.012), 0.045); d = smin(d, stick(x, y, z, 0, -0.715, 0.87, 0.17, -0.675, 0.78, 0.045, 0.014), 0.05);
  d = smax(d, -stick(x, y, z, 0, -0.655, 0.95, 0.21, -0.665, 0.82, 0.016, 0.01), 0.02);
  d = smin(d, egg(x, y, z, 0.74, -0.06, -0.02, 0.06, 0.2, 0.13), 0.06); // ear
  d = smin(d, stick(x, y, z, 0.12, -0.7, -0.1, 0.2, -1.8, -0.15, 0.4, 0.44), 0.14); d = smin(d, stick(x, y, z, 0.0, -1.85, -0.2, 1.3, -1.95, -0.3, 0.4, 0.34), 0.3);
  return d;
}
function wolf(x, y, z, open) {
  let d = egg(x, y, z, 0, 0.42, -0.1, 0.84, 0.74, 0.92);
  d = smin(d, egg(x, y, z, 0, -0.2, 0.12, 0.72, 0.7, 0.66), 0.25);
  d = smin(d, egg(x, y, z, 0.62, -0.42, 0.0, 0.42, 0.66, 0.4), 0.25); // the ruff
  d = smin(d, stick(x, y, z, 0.07, 0.2, 0.9, 0.54, 0.31, 0.6, 0.105, 0.09), 0.13); // brow, drawn up at the outside
  d = smax(d, -egg(x, y, z, EYE[0], EYE[1] - 0.01, 1.0, 0.2, 0.12, 0.24), 0.12);
  d = smin(d, egg(x, y, z, 0.46, -0.2, 0.55, 0.18, 0.12, 0.2), 0.2);
  d = smin(d, stick(x, y, z, 0, 0.1, 0.78, 0, -0.26, 1.42, 0.17, 0.155), 0.16); // the bridge of the muzzle
  d = smin(d, stick(x, y, z, 0.12, -0.4, 0.7, 0.1, -0.42, 1.36, 0.24, 0.15), 0.12); // the lip hangs over
  d = smin(d, egg(x, y, z, 0, -0.27, 1.6, 0.145, 0.095, 0.09), 0.04); d = smax(d, -ball(x, y, z, 0.085, -0.3, 1.68, 0.045), 0.03); d = smax(d, -stick(x, y, z, 0, -0.33, 1.7, 0, -0.52, 1.6, 0.014, 0.014), 0.03);
  d = smin(d, stick(x, y, z, 0.05, -0.66 - open * 0.12, 0.5, 0.03, -0.66 - open * 0.17, 1.24, 0.17, 0.115), 0.05); // lower jaw
  d = smax(d, -stick(x, y, z, 0, -0.575 - open * 0.05, 1.6, 0.32, -0.55 - open * 0.03, 0.86, 0.018 + open * 0.05, 0.012), 0.03);
  d = smin(d, stick(x, y, z, 0.165, -0.53, 1.36, 0.16, -0.655, 1.38, 0.03, 0.006), 0.012); // one tooth
  const e = stick(x, y, z, 0.52, 0.86, -0.12, 0.72, 1.46, -0.2, 0.22, 0.03); d = smin(d, smax(e, -stick(x, y, z, 0.54, 0.92, 0.1, 0.71, 1.36, -0.1, 0.13, 0.02), 0.04), 0.12); // ear
  d = smin(d, stick(x, y, z, 0.12, -0.7, -0.1, 0.25, -1.8, -0.2, 0.62, 0.8), 0.25); d = smin(d, stick(x, y, z, 0, -1.8, -0.25, 1.5, -1.85, -0.35, 0.5, 0.46), 0.3);
  return d;
}
const TILT = 0.1, CT = cos(TILT), ST = sin(TILT);
export function solid(x, y0, z0, open) { // the head is lowered a little
  const y = y0 * CT + z0 * ST, z = z0 * CT - y0 * ST;
  if (x < -0.07) return man(-x, y, z, open); if (x > 0.07) return wolf(x, y, z, open);
  const k = (x + 0.07) / 0.14, u = k * k * (3 - 2 * k), a = sqrt(x * x + 0.0004); return mix(man(a, y, z, open), wolf(a, y, z, open), u);
}
const EYEZ = 7; // how far off the eye that looks at him
export const SPAN = { x0: -1.4, x1: 1.4, y0: 1.8, y1: -1.75 };
/* Where a point of the head falls in the picture: 0..1 both ways. */
export const seen = (x, y, z) => { const v = y * CT - z * ST, w = z * CT + y * ST, k = EYEZ / (EYEZ - w); return [(x * k - SPAN.x0) / (SPAN.x1 - SPAN.x0), (v * k - SPAN.y0) / (SPAN.y1 - SPAN.y0)]; };

const norm = (v) => { const l = hypot(...v); return v.map((a) => a / l); };
export const FIRE = norm([-0.93, -0.3, 0.14]), MOON = norm([0.92, 0.42, 0.06]);
const kept = new Map(), FIELDS = ['hit', 'warm', 'cold', 'hole', 'x', 'y', 'z'];
/* Only the wolf's lower face moves when he speaks; everything else is taken from the shut mouth. */
const moves = (u, v) => u > -0.12 && u < 0.75 && v < -0.3 && v > -1.25;
/* {w, h, hit, warm, cold, hole, fur}: each a field over the picture. */
export function relief(open, N = 900) {
  const key = Math.round(open * 4); if (kept.has(key)) return kept.get(key); const first = key ? relief(0, N) : null, o = key / 4, w = N, h = Math.round(N * (SPAN.y0 - SPAN.y1) / (SPAN.x1 - SPAN.x0)), F = () => new Float32Array(w * h), R = { key, w, h, hit: F(), warm: F(), cold: F(), hole: F(), x: F(), y: F(), z: F() }; if (first) for (const n of FIELDS) R[n].set(first[n]);
  /* The outermost point of the head to the right in a row, to the top in a column. */
  R.right = (row) => { let i = w - 1; while (i > 0 && !R.hit[row * w + i]) i--; return i; }; R.top = (col) => { let j = 0; while (j < h - 1 && !R.hit[j * w + col]) j++; return j; };
  const reach = (px, py, pz, l) => { let t = 0.05, s = 1; for (let i = 0; i < 22 && t < 1.7; i++) { const d = solid(px + l[0] * t, py + l[1] * t, pz + l[2] * t, o); if (d < 0.002) return 0; s = min(s, (9 * d) / t); t += clamp(d, 0.03, 0.2); } return s; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = mix(SPAN.x0, SPAN.x1, (i + 0.5) / w), v = mix(SPAN.y0, SPAN.y1, (j + 0.5) / h); if (first && !moves(u, v)) continue; const l = hypot(u, v, EYEZ), dx = u / l, dy = v / l, dz = -EYEZ / l; let t = 4.9, d = 1, n = 0; for (; n < 110 && t < 8.6; n++) { d = solid(dx * t, dy * t, EYEZ + dz * t, o); if (d < 0.0015) break; t += d * 0.85; }
    const k = j * w + i; if (d > 0.012) { R.hit[k] = 0; continue; } const x = dx * t, y = dy * t, z = EYEZ + dz * t, e = 0.004;
    let nx = solid(x + e, y, z, o) - solid(x - e, y, z, o), ny = solid(x, y + e, z, o) - solid(x, y - e, z, o), nz = solid(x, y, z + e, o) - solid(x, y, z - e, o); const m = hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    const a = nx * FIRE[0] + ny * FIRE[1] + nz * FIRE[2], b = nx * MOON[0] + ny * MOON[1] + nz * MOON[2], q = 0.012;
    R.hit[k] = 1; R.x[k] = x; R.y[k] = y; R.z[k] = z; R.warm[k] = a > 0 ? a * reach(x + nx * q, y + ny * q, z + nz * q, FIRE) : 0; R.cold[k] = b > 0 ? b * reach(x + nx * q, y + ny * q, z + nz * q, MOON) : 0;
    R.hole[k] = clamp(0.35 + 0.65 * (solid(x + nx * 0.1, y + ny * 0.1, z + nz * 0.1, o) / 0.1)) * clamp(0.4 + 0.6 * (solid(x + nx * 0.25, y + ny * 0.25, z + nz * 0.25, o) / 0.25));
  }
  kept.set(key, R); return R;
}

/* Skin and fur over the relief, in a few flat steps of light with rough borders. */
const WARM = [[9, 6, 5], [38, 18, 11], [96, 46, 22], [176, 94, 44], [238, 162, 92]], COLD = [[6, 7, 10], [18, 26, 37], [48, 68, 90], [112, 141, 166], [206, 224, 236]];
const worn = new Map();
const texture = (R) => { // stubble and pores to the left, fur that runs away from the nose to the right
  if (worn.has(R.key)) return worn.get(R.key); const T = { t: new Float32Array(R.w * R.h), dark: new Float32Array(R.w * R.h) }, first = R.key ? texture(relief(0)) : null; if (first) { T.t.set(first.t); T.dark.set(first.dark); }
  for (let k = 0; k < T.t.length; k++) {
    if (!R.hit[k] || (first && !moves(mix(SPAN.x0, SPAN.x1, ((k % R.w) + 0.5) / R.w), mix(SPAN.y0, SPAN.y1, (Math.floor(k / R.w) + 0.5) / R.h)))) continue; const x = R.x[k], y = R.y[k], f = clamp((x + 0.04) / 0.08);
    const skin = (fbm(x * 9 + 40, y * 9, 4) - 0.5) * 0.32 + (noise(x * 70, y * 70) - 0.5) * 0.1, beard = clamp((-0.4 - y) * 4) * clamp((0.62 + y + 0.55) * 4), stub = beard * (0.16 + 0.34 * noise(x * 120, y * 46));
    const dx = x, dy = y + 0.12, r = hypot(dx, dy), g = Math.atan2(dx, -dy) + 0.16 * (fbm(x * 3, y * 3, 2) - 0.5), snout = clamp((R.z[k] - 1.45) * 8);
    const fur = ((noise(g * 30, r * 5 + 3) - 0.5) * 0.7 + (noise(g * 78, r * 11) - 0.5) * 0.55) * mix(0.5, 1, clamp(r * 1.4 - 0.3)) * (1 - snout) + snout * (noise(x * 60, y * 60) - 0.5) * 0.35;
    T.t[k] = mix(skin, fur, f); T.dark[k] = mix(1 - stub, snout > 0.5 ? 0.45 : 0.62 + 0.3 * clamp((y - 0.12) * 5) * clamp((0.5 - y) * 5) + 0.16 * clamp((-0.3 - y) * 3), f);
  }
  worn.set(R.key, T); return T;
};
export function skin(c, o) { // o: {open, warm, cold}
  const R = relief(o.open), T = texture(R), img = c.createImageData(R.w, R.h), D = img.data;
  const step = (v) => { const s = (a, w) => { const k = clamp((v - a) / w + 0.5); return k * k * (3 - 2 * k); }; return s(0.07, 0.07) + s(0.26, 0.08) + s(0.5, 0.09) + s(0.77, 0.1); };
  const tone = (P, v, ch) => { const i = min(3, Math.floor(v)); return mix(P[i][ch], P[i + 1][ch], v - i); };
  for (let k = 0; k < R.hit.length; k++) {
    const i = k * 4; if (!R.hit[k]) continue; const h = R.hole[k], n = T.t[k];
    const side = clamp(R.x[k] / 0.07), other = clamp(-R.x[k] / 0.07), a = step(max(0, R.warm[k] * o.warm * T.dark[k] * mix(0.42, 1, h) * 0.92 + n * 0.5 * clamp(R.warm[k] * 5)) * other), b = step(max(0, R.cold[k] * o.cold * T.dark[k] * mix(0.42, 1, h) * 0.98 + n * 0.7 * clamp(R.cold[k] * 5)) * side);
    for (let ch = 0; ch < 3; ch++) D[i + ch] = max(tone(WARM, a, ch), tone(COLD, b, ch), 0) * (0.55 + 0.45 * h);
    D[i + 3] = 255;
  }
  c.putImageData(img, 0, 0); return R;
}
