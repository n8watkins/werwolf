/* The man's forearms and hands: hands that have worked for twenty years. Five fingers, each with its joints, the
 * knuckles, the cords on the back, the ball of the thumb, nails set into their beds. They hang as hands hang: a little
 * closed, more towards the little finger. Millimetres in the hand's own axes: along (from the wrist to the fingers),
 * to the thumb, and out from the back of the hand. */
'use strict';
const { add, sub, mul, dot, norm, cross, mix, smooth, ball, cord, clay } = require('./man_shape.js');
const { J, limbs } = require('./man_body.js');

const W = J.wristR, A = norm(sub(J.knuckleR, W)), T0 = [-0.24, 0, -1], T = norm(sub(T0, mul(A, dot(T0, A)))), O0 = cross(A, T), O = O0[0] < 0 ? mul(O0, -1) : O0; // the thumb lies to the front, the back of the hand looks out
const into = (x, y, z) => { const p = [(x - W[0]) * 1000, (y - W[1]) * 1000, (z - W[2]) * 1000]; return [dot(p, A), dot(p, T), dot(p, O)]; };
const out = (p) => add(W, mul(add(add(mul(A, p[0]), mul(T, p[1])), mul(O, p[2])), 0.001));

/* first joint, spread (degrees to the thumb), the three bones, half widths at root, middle joint, last joint, tip; how far each joint is closed */
const FINGERS = [
  { at: [97, 28, 2], spread: 5, bones: [44, 26, 21], r: [10.4, 9.5, 8.3, 7.2], bend: [20, 27, 13] },
  { at: [100, 8, 4.5], spread: 1, bones: [49, 30, 22], r: [10.6, 9.7, 8.4, 7.3], bend: [25, 31, 15] },
  { at: [95, -12, 3.5], spread: -3.5, bones: [45, 28, 22], r: [10.0, 9.2, 8.0, 7.0], bend: [30, 35, 17] },
  { at: [87, -30, 0], spread: -9, bones: [35, 21, 19], r: [8.9, 8.0, 7.1, 6.2], bend: [33, 36, 18] },
];
const turn = (d, n, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [add(mul(d, c), mul(n, -s)), add(mul(n, c), mul(d, s))]; };

/* One finger from its joints: p the places of the joints, n the way its back looks at each bone. */
function finger(p, n, side, r) {
  const S = clay(9), last = p.length - 1;
  S.add(cord(p.map((q, i) => [...q, r[i]]), { flat: n[1], sq: 0.94, n: 1 }), 0.1);
  for (let i = 0; i < last; i++) { // flesh on the inner side of each bone, the joint a little broader than what lies between
    const m = mix(p[i], p[i + 1], 0.52), d = norm(sub(p[i + 1], p[i])), l = Math.hypot(...sub(p[i + 1], p[i]));
    S.add(ball(add(m, mul(n[i], -r[i + 1] * 0.32)), [l * 0.42, r[i + 1] * 0.96, r[i + 1] * 0.86], d, side), 4);
    if (i) S.add(ball(add(p[i], mul(n[i], r[i] * 0.26)), [r[i] * 0.95, r[i] * 0.98, r[i] * 0.80], d, side), 4);
    if (i) S.cut(cord([-1, -0.4, 0.4, 1].map((u) => [...add(p[i], add(mul(side, u * r[i] * 0.95), mul(norm(add(n[i], n[i - 1])), -r[i] * (1.18 - 0.42 * u * u)))), 0.5]), { n: 3 }), 2.2); // the crease under the joint
  }
  // the pad and the nail
  const d = norm(sub(p[last], p[last - 1])), N = n[last - 1], e = p[last], R = r[last];
  S.add(ball(add(e, add(mul(d, -R * 0.45), mul(N, -R * 0.22))), [R * 1.55, R * 1.04, R * 0.92], d, side), 3);
  const nail = add(e, add(mul(d, -R * 0.30), mul(N, R * 0.36))), shape = [R * 1.02, R * 0.84, R * 0.60];
  const big = R > 8; S.cut(ball(add(nail, mul(N, R * (big ? 0.24 : 0.13))), shape.map((v) => v + (big ? 0.15 : 0.35)), d, side), big ? 1.6 : 0.7); // a thumb's bed is shallow, or it tears
  S.add(ball(add(nail, add(mul(d, R * 0.10), mul(N, R * 0.02))), shape, d, side), 0.5);
  return S;
}

let made = null;
/* Forearm and hand of his right side. */
function form() {
  if (made) return made;
  const palm = clay(14), tips = [];
  // the wrist and the bones of the back of the hand
  palm.add(cord([[-34, 1, 0, 21], [-10, 1, 0, 20.5], [6, 2, 0, 20]], { flat: [0, 0, 1], sq: 0.74, n: 5 }), 1);
  for (const [i, f] of FINGERS.entries()) palm.add(cord([[4, [9, 3, -3, -8][i], 1, 12], [48, f.at[1] * 0.72, f.at[2] + 1.5, 11], [f.at[0], f.at[1], f.at[2] - 1.5, f.r[0] + 0.6]], { n: 5 }), i ? 11 : 9);
  palm.add(ball([40, -22, -8], [36, 14, 13], [1, -0.10, 0]), 10);                             // the outer heel of the hand
  palm.add(ball([34, 22, -10], [33, 15, 15], [1, 0.42, -0.16], [0, 1, 0]), 11);                // the ball of the thumb
  palm.add(cord([[72, 30, -8, 8.5], [77, 10, -9.5, 8.5], [74, -12, -9, 8.5], [68, -28, -7, 8]], { n: 5 }), 8); // the cushion under the fingers
  palm.add(ball([44, 2, -5], [34, 20, 9]), 10);
  palm.cut(ball([48, 2, -24], [24, 14, 9]), 10);
  palm.cut(cord([[22, 10, -20, 0.8], [40, 9, -17, 1.1], [58, 17, -17.5, 1.1], [68, 30, -14, 0.8]], { n: 5 }), 4);
  palm.cut(cord([[72, -28, -16, 0.8], [66, -8, -18, 1.0], [70, 10, -18.5, 0.8]], { n: 5 }), 3.5);
  // the fingers
  for (const f of FINGERS) {
    const a = (f.spread * Math.PI) / 180, side0 = [-Math.sin(a), Math.cos(a), 0]; let d = [Math.cos(a), Math.sin(a), 0], n = [0, 0, 1]; const p = [f.at], ns = [], dead = [[f.at[0] - 14, f.at[1], f.at[2] - 0.5]];
    for (let i = 0; i < 3; i++) { [d, n] = turn(d, n, f.bend[i]); ns.push(n); p.push(add(p[i], mul(d, i === 2 ? f.bones[i] - f.r[3] : f.bones[i]))); }
    tips.push(finger(p, ns, side0, f.r)); f.p = p; f.n = ns;
    palm.add(ball([f.at[0] - 1, f.at[1], f.at[2] + f.r[0] * 0.42], [f.r[0] * 1.15, f.r[0] * 0.86, f.r[0] * 0.80]), 5);  // the knuckle
    palm.add(cord([[14, f.at[1] * 0.28, 13.2, 1.1], [52, f.at[1] * 0.68, 13.4 + f.at[2] * 0.4, 1.5], [f.at[0] - 10, f.at[1], f.at[2] + f.r[0] - 0.4, 1.5]], { n: 5 }), 4.5); // the cord to it
    void dead;
  }
  const th = { p: [[20, 25, -8], [56, 44, -17], [86, 56, -23], [105, 60, -27]], r: [15, 11.6, 10.4, 8.8] }, tn = [];
  for (let i = 0; i < 3; i++) { const d = norm(sub(th.p[i + 1], th.p[i])), w = [0.05, 0.66, 0.75]; tn.push(norm(sub(w, mul(d, dot(w, d))))); }
  const td = norm(sub(th.p[2], th.p[1])), thumb = finger(th.p, tn, norm(cross(td, tn[1])), th.r); th.n = tn;
  palm.add(cord([[58, 22, -6, 7], [66, 34, -9, 6.5], [72, 40, -13, 5]], { n: 4 }), 12);        // the web between thumb and first finger
  const sharp = clay(9); for (const t of tips) sharp.add(t, 0.9);
  const hand = clay(16); hand.add(palm, 1); hand.add(sharp, 6.5); hand.add(thumb, 9);
  hand.add(ball([-4, -17, 10], [8, 7, 7]), 8);                                                 // the bone at the outer side of the wrist
  for (const s of [-4, 5]) hand.add(cord([[-70, s * 1.2, -13, 2.0], [-30, s, -16.4, 2.4], [0, s, -14.5, 1.6]], { n: 4 }), 6); // the cords inside it
  // the forearm: the loft of the body and the muscles that show on a man who digs and carries
  const all = clay(24); all.add({ lo: [-300, -90, -90], hi: [10, 90, 90], d: (x, y, z) => { const p = out([x, y, z]); return limbs.foreR.d(p[0], p[1], p[2]) * 1000; } }, 1);
  all.add(cord([[-268, 26, 16, 14], [-205, 27, 14, 21], [-140, 24, 8, 14], [-80, 18, 4, 7]], { n: 5 }), 16);
  all.add(cord([[-262, -14, -8, 18], [-205, -16, -9, 23], [-135, -11, -8, 15], [-80, -7, -8, 8]], { n: 5 }), 18);
  all.add(cord([[-250, -8, 22, 10], [-190, -6, 22, 14], [-110, -2, 14, 9], [-40, 0, 11, 6]], { n: 5 }), 14);
  all.add(hand, 14);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of [[-275, -60, -60], [-275, 60, -60], [-275, -60, 60], [-275, 60, 60], [200, -60, -80], [200, 80, -80], [200, -60, 40], [200, 80, 40]]) { const p = out(c); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } }
  made = { lo, hi, thumb: th, fingers: FINGERS, d(x, y, z) { const p = into(x, y, z); return Math.max(all.d(p[0], p[1], p[2]), -272 - p[0]) / 1000; } };
  return made;
}

/* Whether a place (in the hand's millimetres) is nearer to the thumb than to any finger: it does not close with them. */
function onThumb(q) {
  const F = form(), far = (p, r, from) => { let best = 1e9; for (let i = from; i + 1 < p.length; i++) { const d = sub(p[i + 1], p[i]), v = sub(q, p[i]), t = Math.max(0, Math.min(1, dot(v, d) / dot(d, d))), e = Math.hypot(...sub(v, mul(d, t))) - (r[i] + (r[i + 1] - r[i]) * t); if (e < best) best = e; } return best; };
  return far(F.thumb.p, F.thumb.r, 0) < Math.min(...F.fingers.map((f) => far(f.p, f.r, 0)));
}

module.exports = { form, onThumb, into, out, W, A, T, O };
