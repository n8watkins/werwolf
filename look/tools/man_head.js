/* The man's head, neck and the bit of chest that his open shirt shows, sculpted by measure.
 * Everything here is in millimetres in the head's own axes: x to his right, y up from the line of the pupils, z
 * forward from the ears. The big form runs through measured points (POINTS), as one would set pins into clay: they are
 * the measures of a long lean grown man's face, corrected against the owner's three pictures. Lids, nostrils, lips
 * and ears are then worked into it. Both halves are the same but for a slight turn that no real face is without. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, noise, smin, smax, ball, cord, clay, drawn, net, rings } = require('./man_shape.js');
const { EYES, body } = require('./man_body.js');

const AT = [0, EYES, -0.018]; // where the head's own axes lie on him
const out = (p) => [AT[0] + p[0] / 1000, AT[1] + p[1] / 1000, AT[2] - p[2] / 1000], into = (x, y, z) => [(x - AT[0]) * 1000, (y - AT[1]) * 1000, (AT[2] - z) * 1000];
const EYE = [31.5, 0, 76.5], EYE_R = 12.1, IRIS = 5.9;

/* Half of him: [across, up, forward]. Row by row from the crown down. */
const POINTS = [
  // the skull
  [0, 114, 4], [0, 110, 38], [0, 97, 64], [0, 109, -32], [0, 91, -64], [0, 62, -86], [0, 28, -97], [0, -4, -95], [0, -30, -84], [0, -52, -74],
  [30, 107, 4], [28, 101, 40], [28, 101, -34], [52, 90, 4], [46, 84, 44], [48, 83, -38], [67, 66, 6], [60, 62, 40], [62, 60, -36], [36, 62, -76], [58, 28, -68], [34, 26, -90], [73, 38, 0], [74, 26, -26], [70, 0, -42], [48, -4, -76], [28, -6, -89], [56, -30, -58], [30, -36, -78],
  // the forehead, broad and upright, and the hollow of the temple
  [0, 80, 84], [0, 62, 92], [0, 46, 96.5], [24, 78, 78], [22, 60, 90], [20, 44, 95.5], [42, 66, 70], [40, 48, 84], [54, 48, 60], [57, 30, 60], [64, 34, 38], [69, 16, 26],
  // the brow, strong and straight, and the root of the nose between the eyes
  [0, 31, 98.5], [0, 16, 103], [0, 7, 100], [0, 0, 96], [13, 13.5, 104.6], [26, 12.6, 103.6], [38, 12, 98], [48, 9.4, 86.8], [54.5, 4, 73], [10, 5, 96], [9.5, -1, 91],
  // round the eye: the hollow above the lid, the inner corner, the bone at its outer side, the hollow below
  [24, 6, 90], [34, 6.5, 88.5], [44, 4, 80.5], [16, 1, 84], [50.5, -2, 71], [18, -8, 84.5], [27, -14, 85.5], [38, -14, 82.5], [47, -10, 76], [57, -5, 60.5],
  // the cheekbone, high and clear, and the hollow under it
  [32, -24, 88], [44, -24, 83.5], [54.5, -21.5, 73], [63, -17, 56], [68.5, -12, 36], [71.5, -8, 16], [20, -26, 87], [57.2, -35, 60.5], [61.5, -33, 40], [65.5, -30, 18], [46.4, -42, 70.6], [54, -50, 48], [32, -39, 82],
  // the jaw
  [61, -57, 24], [58.5, -78, 12], [52, -60, 50], [48.5, -76, 50], [53.5, -91, 18], [46.5, -98, 38], [41, -86, 66], [39.5, -104, 55], [30, -114, 69], [32, -94, 79], [37, -63, 74],
  // mouth and chin
  [22, -54, 91], [28, -68, 85], [0, -54, 103.5], [10, -56, 101.5], [0, -62, 104.5], [12, -64, 101], [23, -70, 91], [0, -71, 102.5], [14, -74, 97.5], [0, -84, 100], [14, -86, 97], [0, -92, 98], [15, -98, 97], [0, -104, 103], [14, -108, 99.5], [0, -115, 100], [0, -122, 91], [16, -119.5, 87],
  // under the jaw, the throat, the neck
  [0, -120, 72], [18, -115, 62], [0, -115, 48], [24, -108, 44], [0, -115, 34], [36, -99, 28], [0, -126, 24], [22, -122, 20], [40, -112, 8], [52, -98, -4], [60, -72, -18], [0, -150, 23], [24, -150, 16], [44, -146, -4], [54, -140, -28], [50, -140, -52], [28, -142, -72], [0, -140, -76], [0, -96, -72], [30, -96, -70], [54, -96, -46], [0, -178, 16], [26, -178, 10], [50, -176, -10], [60, -172, -36], [52, -172, -62], [28, -172, -82], [0, -170, -86],
];
/* The nose is a form of its own: bridge, tip, wings. */
const NOSE = [[0, 9, 91, 8.4], [0, 0, 90.5, 8.8], [0, -10, 96.5, 9.0], [0, -19, 101.5, 9.0], [0, -29, 104.5, 9.0], [0, -39, 107, 9.2]];

/* The opening between the lids: how far a point (in front of the eye) lies inside it; below 0 outside. gap: 1 as he is. */
const IN = [16.2, -1.6], OUT = [46.3, 0.9];
function lidLines(x) { // the upper and the lower edge at x
  const u = clamp((x - IN[0]) / (OUT[0] - IN[0]), 0, 1), base = lerp(IN[1], OUT[1], u);
  return [base + 2.55 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.82)), 0.72), base - 3.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.16)), 0.86)];
}
function opening(x, y) {
  if (x < IN[0] || x > OUT[0]) return -Math.hypot(x < IN[0] ? IN[0] - x : x - OUT[0], y) ;
  const [a, b] = lidLines(x); return Math.min(a - y, y - b) * 0.86;
}

/* The ear, in its own plane: u back along the head, v up, w out from it. */
function ear() {
  const S = clay(12), o = [72.5, -17, -9], V = norm([0.10, 1, -0.22]), W0 = norm([0.86, -0.06, 0.42]), W = norm(sub(W0, mul(V, dot(W0, V)))), U = cross(V, W).map((v) => -v), at = (u, v, w) => add(o, add(add(mul(U, u), mul(V, v)), mul(W, w)));
  const back = U[2] < 0 ? 1 : -1, P = (u, v, w, r) => [...at(u * back, v, w), r];
  S.add(ball(at(2 * back, 5, 2.0), [15.5, 26, 3.6], U, V), 1);                                        // the plate
  S.add(cord([P(-6, -3, 1, 9), P(-2, 6, -4, 9), P(4, 12, -5, 7)], {}), 5);                              // where it sits on the head
  S.cut(ball(at(1.5 * back, 5, 7.0), [12.0, 21, 5.4], U, V), 2.0);                                      // the shallow dish of it
  S.add(cord([P(-5, 2, 3.5, 2.0), P(-10, 10, 4.5, 2.6), P(-9.5, 21, 5.5, 2.9), P(-2, 30, 6.0, 3.1), P(8.5, 29, 7.0, 3.1), P(16, 19, 8.0, 3.0), P(17.5, 6, 8.0, 2.8), P(13.5, -7, 7.0, 2.7), P(7, -17, 5.0, 3.0)], { n: 5 }), 2.2); // the rim
  S.add(cord([P(2, 23, 4.0, 2.0), P(7.5, 14, 6.0, 2.6), P(9.5, 4, 6.8, 2.9), P(6.5, -6, 6.2, 2.9), P(0.5, -11, 5.4, 2.6)], { n: 5 }), 2.4); // the inner fold
  S.add(cord([P(9.5, 22.5, 5.0, 1.7), P(8.5, 14, 6.0, 2.2)], {}), 2.2);
  S.add(ball(at(1.5 * back, -20, 4.0), [7.8, 9.0, 4.0], U, V), 3.5);                                    // the lobe
  S.cut(ball(at(-0.5 * back, 1.0, 5.0), [8.0, 10.5, 7.5], U, V), 2.0);                                  // the bowl
  S.add(ball(at(-9.0 * back, -2.0, 4.0), [3.4, 6.0, 3.6], U, V), 2.2);                                  // the flap before the hole
  return S;
}

/* The big form alone, before it is drawn through the points. */
function rough() {
  const skull = ball([0, 24, -2], [74, 90, 97]), face = ball([0, -46, 46], [57, 76, 55]), neck = cord([[0, -60, -26, 57], [0, -140, -28, 55], [0, -260, -36, 60]], {});
  return { lo: [-90, -200, -125], hi: [90, 135, 135], d: (x, y, z) => smin(smin(skull.d(x, y, z), face.d(x, y, z), 45), neck.d(x, y, z), 40) };
}

function head() {
  const pins = POINTS.concat(POINTS.filter((p) => p[0] > 0).map((p) => [-p[0], p[1], p[2]])).map((p) => p.map((v) => v / 100)), r = rough(), unit = { lo: r.lo, hi: r.hi, d: (x, y, z) => r.d(x * 100, y * 100, z * 100) / 100 };
  const F = drawn(unit, pins, 0.0004), form = { lo: r.lo, hi: r.hi, d: (x, y, z) => F.d(x / 100, y / 100, z / 100) * 100 };
  const S = clay(12); S.add(form, 1);
  const lit = (list, r_) => list.map((p) => (p.length > 3 ? p : [...p, r_]));

  // ---- nose ----
  S.add(cord(NOSE, { n: 4 }), 11);
  S.add(ball([0, -42, 107.5], [8.6, 8.2, 10.0]), 6);                                        // the tip
  S.add(ball([4.4, -43, 110.5], [5.0, 5.0, 5.4]), 5);
  S.add(ball([12.4, -45.5, 99.5], [5.2, 7.2, 10.5], [1, 0.05, 0.35], [0, 1, -0.10]), 7);     // the wing
  S.add(cord([[0, -51.0, 113, 3.6], [0, -53.5, 104, 4.2]], {}), 4);                         // between the nostrils
  S.cut(cord([[16.6, -36, 98.5, 1.3], [19.6, -43, 95.5, 2.0], [18.2, -51, 94.5, 1.7]], { n: 5 }), 2.8); // the furrow round the wing
  S.cut(ball([7.4, -53.0, 106.0], [3.3, 6.2, 5.6], [1, 0, -0.32], [0.24, 1, 0.10]), 1.6);     // the nostril

  // ---- mouth ----
  S.cut(cord(lit([[0, -57, 108], [0, -64, 108.5]], 2.6), {}), 4);
  S.add(cord([[22.5, -71.0, 92.6, 0.8], [15.5, -70.4, 97.3, 2.0], [6.5, -69.6, 101.2, 3.1], [0, -70.6, 101.6, 2.7], [-6.5, -69.6, 101.2, 3.1]], { n: 5 }), 3.4);
  S.add(cord([[20, -74.9, 91.8, 0.9], [13, -78.1, 96.6, 2.9], [5.5, -80.0, 99.8, 4.2], [-5.5, -80.0, 99.8, 4.2]], { n: 5 }), 3.4);
  S.cut(cord([[25.0, -73.1, 88.8, 0.9], [19.5, -73.3, 94.8, 1.0], [11, -73.6, 100.4, 1.1], [4, -74.3, 102.8, 1.1], [0, -74.6, 103.2, 1.1], [-4, -74.3, 102.8, 1.1]], { n: 5 }), 1.6);
  S.cut(ball([26.2, -73.2, 88.4], [2.6, 3.6, 3.0]), 6);                                        // the corner

  // ---- the eye ----
  const [ex, ey, ez] = EYE;
  S.add(ball([ex - 0.4, ey, ez], [17.6, 13.9, 14.0]), 5.5);                                   // the lids lie on the ball
  S.cut(cord([[17.5, 3.0, 87.5, 0.8], [24, 6.2, 90.0, 1.1], [32, 7.0, 90.2, 1.1], [41, 5.0, 85.8, 1.0], [48.5, 0.5, 77, 0.7]], { n: 5 }), 1.8); // the crease over the lid
  S.add(cord([[21, 9.8, 92.5, 2.8], [31, 9.4, 93.6, 3.7], [40, 7.4, 89.6, 3.9], [47, 2.8, 80.8, 2.6], [51.5, -1.6, 71.5, 1.2]], { n: 5 }), 6); // the brow's flesh hangs over it, lowest at the outside
  S.cut(cord([[17.5, -5.5, 89.2, 0.8], [23, -12, 91.4, 0.9], [31, -16.0, 91.6, 0.9], [40, -15.6, 87, 0.6]], { n: 5 }), 7);
  S.add(cord([[21, -8.0, 86.6, 1.0], [30, -9.8, 87.8, 1.4], [39, -8.8, 83.8, 1.0]], { n: 5 }), 5); // and the bag over it   // the tired furrow below
  const slit = { lo: [IN[0] - 2, -9, ez], hi: [OUT[0] + 2, 9, ez + 22], d(x, y, z) {
    const a = -opening(x, y), dx = x - ex, dy = y - ey, dz = z - ez, inner = 11.0 - Math.sqrt(dx * dx + dy * dy + dz * dz);
    const e = Math.sqrt((dx / 17.0) ** 2 + (dy / 11.5) ** 2 + (dz / 10.4) ** 2), wet = (1 - e) * 10.4;                 // behind the lids the ball, and at the corners the wet flesh
    return smax(a, Math.max(inner, wet), 0.8);
  } };
  S.cut(slit, 1.1);

  // ---- what the years have drawn: the fold from the nose to the mouth, the frown ----
  S.cut(cord([[20.0, -40, 94, 1.0], [25.5, -51, 92, 2.0], [31, -63, 87, 2.0], [34, -76, 82, 0.9]], { n: 5 }), 6);
  S.cut(cord([[4.4, 24, 104, 0.8], [5.4, 15, 106.4, 1.2], [7.4, 8, 102.5, 0.8]], { n: 4 }), 3.6);

  // ---- the ear ----
  S.add(ear(), 3.5);

  // ---- the neck: the cord from behind the ear to the breastbone, the voice box, collar bones, breast ----
  S.add(cord([[58, -42, -22, 9], [48, -90, -10, 11.5], [34, -140, 6, 11], [18, -186, 17, 8], [10, -206, 21, 6]], { n: 6 }), 14);
  S.add(ball([0, -141, 21.5], [9.5, 12, 8.5]), 9);
  S.add(ball([0, -165, 17], [12, 8, 7]), 9);
  const B = body(); S.add({ lo: [-240, -420, -170], hi: [240, -60, 170], d: (x, y, z) => { const p = out([x, y, z]); return B.raw(p[0], p[1], p[2]) * 1000; } }, 24);
  S.add(cord([[11, -216, 30, 6.5], [40, -207, 39, 6.0], [80, -198, 33, 6.0], [130, -190, 8, 7]], { n: 6 }), 20);
  S.cut(cord([[0, -235, 76, 1.5], [0, -290, 111, 2.5], [0, -340, 116, 2.5]], {}), 20);
  S.cut(ball([0, -209, 42], [9, 8, 10]), 12);                                                  // the hollow of the throat
  S.lo[0] = 0; return S;
}

/* No face is the same on both sides: the whole is turned and pushed a hair, by up to a millimetre and a half. */
function uneven(x, y, z) {
  const f = smooth(20, 70, z) * smooth(-130, -100, y);
  return [x + f * (0.9 * Math.sin(y * 0.021 + 0.6) - 0.3), y + f * (x > 0 ? 1 : -1) * 0.5 * smooth(8, 26, Math.abs(x)) * Math.sin(y * 0.03 + 1.0), z];
}
/* The head on him, in his own metres. Only the piece the clothes show: down to `low` metres. */
function skin(low) {
  const S = head(), lo = out([-150, 0, 135]), hi = out([150, 122, -125]); lo[1] = low;
  return { lo, hi, d(x, y, z) { const p = uneven(...into(x, y, z)), d = S.d(Math.abs(p[0]), p[1], p[2]) / 1000; return Math.max(d, low - y); } };
}

/* The head as a mesh: what is broad and soft is smoothed once more, lids, lips, nose and ears stay as they were cut. */
function mesh(cell, low) {
  const m = net(skin(low), cell), n = m.P.length / 3, R = rings(n, m.F), soft = new Float32Array(n), near = (p, c, r) => Math.sqrt(((Math.abs(p[0]) - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2);
  for (let i = 0; i < n; i++) {
    const p = into(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]);
    soft[i] = smooth(1, 1.3, near(p, [31.5, -1, 80], [21, 15, 22])) * smooth(1, 1.3, near(p, [8, -47, 104], [16, 11, 18])) * smooth(1, 1.3, near(p, [10, -73, 98], [23, 11, 16])) * smooth(1, 1.25, near(p, [80, -14, -8], [18, 34, 24]));
  }
  let P = m.P; const rounds = Math.round((0.0035 / cell) ** 2 * 1.5) + 4;
  for (let q = 0; q < rounds * 2; q++) {
    const Q = new Float64Array(P.length), w0 = q % 2 ? -0.52 : 0.5;
    for (let i = 0; i < n; i++) { const r = R[i], w = w0 * soft[i]; for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < r.length; j++) s += P[r[j] * 3 + c]; Q[i * 3 + c] = P[i * 3 + c] + (s / r.length - P[i * 3 + c]) * w; } }
    P = Q;
  }
  m.P = P; return m;
}

module.exports = { skin, head, mesh, into, out, EYE, EYE_R, IRIS, lidLines, opening, uneven, AT };
