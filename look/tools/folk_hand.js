/* The hands of the people of the lane: hands that work, open, half closed or shut round a thing. Built like the man's
 * (tools/man_hand.js), only that these close as far as they are told. Millimetres in the hand's own axes: along (from the
 * wrist to the fingers), to the thumb, and out from the back of the hand. Used by tools/folk_body.js. */
'use strict';
const { add, sub, mul, dot, norm, cross, mix, lerp, smooth, ball, cord, clay } = require('./man_shape.js');

/* first joint, spread (degrees to the thumb), the three bones, half widths at root, middle joint, last joint, tip */
const FINGERS = [
  { at: [87, 26, 1.5], spread: 4, bones: [41, 24.5, 20], r: [10.0, 9.1, 8.0, 6.9] }, { at: [90, 7.5, 4], spread: 1, bones: [46, 28, 21], r: [10.2, 9.3, 8.1, 7.0] },
  { at: [86, -11, 3], spread: -3, bones: [42.5, 26, 21], r: [9.6, 8.8, 7.7, 6.7] }, { at: [79, -27.5, -0.5], spread: -8, bones: [33.5, 20, 18], r: [8.6, 7.7, 6.8, 6.0] },
];
const THUMB = { open: [[18, 23, -7], [50, 42, -14], [79, 55, -19], [98, 61, -22]], shut: [[18, 23, -8], [46, 38, -30], [69, 30, -49], [82, 15, -58]], r: [14, 11, 9.9, 8.3] };
const turn = (d, n, deg) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [add(mul(d, c), mul(n, -s)), add(mul(n, c), mul(d, s))]; };

/* One finger: p the places of its joints, n the way its back looks at each bone. -> its flesh and its nail */
function finger(p, n, side, r, bony) {
  const S = clay(9), last = p.length - 1; S.add(cord(p.map((q, i) => [...q, r[i] * (i && i < last ? 1 + 0.05 * bony : 1 - 0.03 * bony)]), { flat: n[1], sq: 0.94, n: 1 }), 0.1);
  for (let i = 0; i < last; i++) { // flesh on the inner side of each bone, the joint a little broader than what lies between
    const m = mix(p[i], p[i + 1], 0.52), d = norm(sub(p[i + 1], p[i])), l = Math.hypot(...sub(p[i + 1], p[i])); S.add(ball(add(m, mul(n[i], -r[i + 1] * 0.32)), [l * 0.42, r[i + 1] * 0.96, r[i + 1] * 0.86], d, side), 4);
    if (i) S.add(ball(add(p[i], mul(n[i], r[i] * (0.28 + 0.12 * bony))), [r[i] * 0.95, r[i] * 1.0, r[i] * 0.82], d, side), 3.5);
  }
  const d = norm(sub(p[last], p[last - 1])), N = n[last - 1], e = p[last], R = r[last]; S.add(ball(add(e, add(mul(d, -R * 0.45), mul(N, -R * 0.22))), [R * 1.55, R * 1.04, R * 0.92], d, side), 3);
  return { flesh: S, nail: ball(add(e, add(mul(d, -R * 0.12), mul(N, R * 0.46))), [R * 1.0, R * 0.80, R * 0.68], d, side) };
}

/* side: 1 his left, -1 his right. h: { at: middle of the palm, or of the thing held, dir: the way the fingers point,
 * palm: the way the palm looks, curl: 0 flat .. 1 a fist, spread, hold: half the thickness of a thing held (m) }. k: how big. bony 0..1.
 * -> { shape, nails: fields in metres, wrist, d, n, t } */
function hand(side, h, k, bony, slim) {
  const d = norm(h.dir), n = norm(sub(h.palm, mul(d, dot(h.palm, d)))), t = mul(cross(d, n), -side), c = h.curl, grip = c > 0.55, b = bony || 0, wrist = sub(sub(h.at, mul(d, 0.078 * k)), mul(n, (grip ? 0.024 : 0.010) * k)), fat = (slim || 1);
  const palm = clay(14), sharp = clay(9), nails = []; palm.add(cord([[-24, 1, 0, 17.5], [-10, 1, 0, 18], [6, 2, 0, 18.5]], { flat: [0, 0, 1], sq: 0.76, n: 5 }), 1);
  FINGERS.forEach((f, i) => {
    const a = ((f.spread * (1 + 2.2 * (h.spread || 0)) + (1.5 - i) * 5 * (h.spread || 0)) * Math.PI) / 180, side0 = [-Math.sin(a), Math.cos(a), 0], more = [1, 0.96, 1.02, 1.10][i], bend = [7 + 72 * c, 5 + 82 * c, 4 + 48 * c].map((v) => v * more), r = f.r.map((v) => v * fat); let u = [Math.cos(a), Math.sin(a), 0], v = [0, 0, 1]; const p = [f.at], ns = [];
    for (let j = 0; j < 3; j++) { [u, v] = turn(u, v, bend[j]); ns.push(v); p.push(add(p[j], mul(u, j === 2 ? f.bones[j] - r[3] : f.bones[j]))); }
    const g = finger(p, ns, side0, r, b); sharp.add(g.flesh, 0.9); nails.push(g.nail);
    palm.add(cord([[4, [9, 3, -3, -8][i], 1, 11], [44, f.at[1] * 0.72, f.at[2] + 1.5, 10.2], [f.at[0], f.at[1], f.at[2] - 1.5, r[0] + 0.5]], { n: 5 }), i ? 10 : 8);
    palm.add(ball([f.at[0] - 1, f.at[1], f.at[2] + r[0] * (0.44 + 0.14 * b + 0.10 * c)], [r[0] * 1.10, r[0] * 0.84, r[0] * 0.78], [1, 0, 0]), 4.5); // the knuckle
    palm.add(cord([[13, f.at[1] * 0.28, 11.6, 0.9 + 0.7 * b], [47, f.at[1] * 0.68, 11.8 + f.at[2] * 0.4, 1.3 + 0.8 * b], [f.at[0] - 9, f.at[1], f.at[2] + r[0] - 0.6, 1.3 + 0.8 * b]], { n: 5 }), 4.2); // the cord to it
  });
  palm.add(ball([36, -20, -7], [32, 12.5, 12], [1, -0.10, 0]), 9); palm.add(ball([31, 20, -9 - 4 * c], [30, 13.5, 13.5], [1, 0.42, -0.16 - 0.3 * c], [0, 1, 0]), 10); // the outer heel, the ball of the thumb
  palm.add(cord([[65, 27, -7, 7.6], [69, 9, -8.5, 7.6], [67, -11, -8, 7.6], [62, -25, -6, 7.2]], { n: 5 }), 7); palm.add(ball([40, 2, -4.5], [31, 18, 8]), 9); palm.cut(ball([43, 2, -22], [21, 12.5, 8.5]), 9);
  const s = smooth(0.30, 0.75, c), P = THUMB.open.map((q, i) => [0, 1, 2].map((a) => lerp(q[a], THUMB.shut[i][a], s))), tn = []; for (let i = 0; i < 3; i++) { const e = norm(sub(P[i + 1], P[i])), w = norm([0.05 + 0.5 * s, 0.70, 0.72 - 0.9 * s]); tn.push(norm(sub(w, mul(e, dot(w, e))))); }
  const th = finger(P, tn, norm(cross(norm(sub(P[2], P[1])), tn[1])), THUMB.r.map((v) => v * fat), b); nails.push(th.nail); palm.add(cord([[52, 20, -6, 6.4], [59, 31, -8 - 6 * s, 6], [64, 36, -11 - 10 * s, 4.6]], { n: 4 }), 11); // and the web to the first finger
  const all = clay(16); all.add(palm, 1); all.add(sharp, 5.5); all.add(th.flesh, 8); all.add(ball([-5, -15.5, 9], [7.5, 6.5, 6.5 + b]), 7); // the bone at the outer side of the wrist
  const m = 1000 / k, local = (f) => (x, y, z) => { const a = (x - wrist[0]) * m, e = (y - wrist[1]) * m, g = (z - wrist[2]) * m; return f(a * d[0] + e * d[1] + g * d[2], a * t[0] + e * t[1] + g * t[2], -(a * n[0] + e * n[1] + g * n[2])) / m; };
  return { shape: local((x, y, z) => all.d(x, y, z)), nails: local((x, y, z) => { let e = 1e3; for (const q of nails) e = Math.min(e, q.d(x, y, z)); return e; }), wrist, d, n, t };
}
module.exports = { hand };
