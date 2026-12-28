/* The man's skeleton and the body under his clothes: Tom, 1.80 m, about thirty-five, strong from work and lean, seven and a
 * half heads high. Nobody sees this body: his clothes are laid on it (tools/man_cloth.js) and every point of him takes
 * its share of the bones from it. He stands as he is modelled: upright, his arms held out from him a little.
 * Metres, x to his right, y up, forward is -z; the ground is at 0 and he has his boots on. */
'use strict';
const { add, sub, mul, dot, len, norm, cross, mix, ball, cord, loft, clay } = require('./man_shape.js');

// ---- Joints -----------------------------------------------------------------------------------------
const UPPER = 0.296, FORE = 0.262, HAND = 0.098, FINGER = 0.050, EYES = 1.687;
const J = { pelvis: [0, 0.975, 0.004], waist: [0, 1.095, 0.002], chest: [0, 1.255, 0.010], neck: [0, 1.515, 0.026], head: [0, 1.648, -0.012], headTip: [0, 1.80, -0.022] };
for (const [s, e] of [['L', -1], ['R', 1]]) {
  const shoulder = [e * 0.182, 1.462, 0.016], elbow = add(shoulder, mul(norm([e * 0.60, -0.80, 0.035]), UPPER)), down = norm([e * 0.52, -0.82, -0.24]), wrist = add(elbow, mul(down, FORE));
  const along = norm([e * 0.47, -0.86, -0.20]), knuckle = add(wrist, mul(along, HAND));
  Object.assign(J, {
    ['shoulder' + s]: shoulder, ['elbow' + s]: elbow, ['wrist' + s]: wrist, ['knuckle' + s]: knuckle, ['middle' + s]: add(knuckle, mul(norm([e * 0.30, -0.90, -0.12]), FINGER)), ['tip' + s]: add(knuckle, mul(norm([e * 0.15, -0.97, -0.10]), 0.098)),
    ['hip' + s]: [e * 0.090, 0.945, 0.002], ['knee' + s]: [e * 0.102, 0.512, -0.006], ['ankle' + s]: [e * 0.110, 0.100, 0.026], ['ball' + s]: [e * 0.122, 0.030, -0.118], ['toe' + s]: [e * 0.128, 0.026, -0.196],
  });
}
/* name, from, to, the way its own z axis leans (fixes the twist) */
const BONES = [['pelvis', 'pelvis', 'waist', [0, 0, 1]], ['spine', 'waist', 'chest', [0, 0, 1]], ['chest', 'chest', 'neck', [0, 0, 1]], ['neck', 'neck', 'head', [0, 0, 1]], ['head', 'head', 'headTip', [0, 0, 1]]];
for (const s of ['L', 'R']) BONES.push(['clav' + s, 'chest', 'shoulder' + s, [0, 1, 0]], ['upper' + s, 'shoulder' + s, 'elbow' + s, [0, 0, 1]], ['fore' + s, 'elbow' + s, 'wrist' + s, [0, 0, 1]], ['hand' + s, 'wrist' + s, 'knuckle' + s, [0, 0, 1]], ['finger' + s, 'knuckle' + s, 'middle' + s, [0, 0, 1]], ['ends' + s, 'middle' + s, 'tip' + s, [0, 0, 1]]);
for (const s of ['L', 'R']) BONES.push(['thigh' + s, 'hip' + s, 'knee' + s, [0, 0, 1]], ['shin' + s, 'knee' + s, 'ankle' + s, [0, 0, 1]], ['foot' + s, 'ankle' + s, 'ball' + s, [0, 1, 0]], ['toe' + s, 'ball' + s, 'toe' + s, [0, 1, 0]]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

/* The two ways square to a limb's line: out from the body, and to the front. */
function square(d, e) { const o = norm(sub([e, 0, 0], mul(d, d[0] * e))); let f = norm(cross(d, o)); if (f[2] > 0) f = mul(f, -1); return [o, f]; }

// ---- The forms --------------------------------------------------------------------------------------
/* t is the height; then half width, how far to the front, to the back, sideways, and where the middle lies. */
const TRUNK = [
  [0.850, 0.150, 0.088, 0.098, 0, 0.000], [0.910, 0.167, 0.098, 0.116, 0, 0.000], [0.960, 0.171, 0.102, 0.118, 0, 0.000], [1.020, 0.163, 0.103, 0.100, 0, 0.002], [1.085, 0.152, 0.104, 0.086, 0, 0.004], [1.150, 0.151, 0.108, 0.087, 0, 0.002],
  [1.230, 0.160, 0.115, 0.098, 0, 0.000], [1.310, 0.166, 0.121, 0.106, 0, -0.003], [1.380, 0.172, 0.118, 0.113, 0, -0.007], [1.440, 0.164, 0.098, 0.115, 0, -0.012], [1.490, 0.128, 0.070, 0.098, 0, -0.018], [1.540, 0.075, 0.050, 0.072, 0, -0.022],
];
const trunk = loft({ o: [0, 0, 0], v: [0, 1, 0], x: [1, 0, 0], y: [0, 0, -1] }, TRUNK, 2.35, [0.05, 0.03]);
const limbs = {};
for (const [s, e] of [['L', -1], ['R', 1]]) {
  const line = (a, b) => { const v = sub(J[b + s], J[a + s]), [x, y] = square(norm(v), e); return { o: J[a + s], v, x, y }; };
  limbs['upper' + s] = loft(line('shoulder', 'elbow'), [[-0.05, 0.046, 0.050, 0.050], [0.12, 0.050, 0.056, 0.055], [0.35, 0.049, 0.056, 0.054], [0.58, 0.046, 0.053, 0.050], [0.82, 0.041, 0.043, 0.042], [1.03, 0.040, 0.037, 0.038]], 2.1);
  limbs['fore' + s] = loft(line('elbow', 'wrist'), [[-0.05, 0.041, 0.037, 0.037], [0.12, 0.049, 0.043, 0.041, 0.002, 0.002], [0.30, 0.050, 0.043, 0.041, 0.002, 0.002], [0.55, 0.042, 0.036, 0.034], [0.80, 0.033, 0.026, 0.026], [1.02, 0.030, 0.021, 0.021]], 2.2);
  limbs['thigh' + s] = loft(line('hip', 'knee'), [[-0.10, 0.070, 0.082, 0.085], [0.06, 0.080, 0.090, 0.095], [0.22, 0.080, 0.092, 0.090], [0.45, 0.074, 0.085, 0.080], [0.70, 0.064, 0.070, 0.068], [0.90, 0.056, 0.058, 0.058], [1.02, 0.054, 0.057, 0.054]], 2.15, [0.05, 0.05]);
  limbs['shin' + s] = loft(line('knee', 'ankle'), [[-0.04, 0.053, 0.056, 0.053], [0.10, 0.053, 0.050, 0.060], [0.27, 0.056, 0.046, 0.072], [0.45, 0.050, 0.042, 0.064], [0.68, 0.038, 0.036, 0.046], [0.88, 0.032, 0.033, 0.038], [1.02, 0.033, 0.036, 0.036]], 2.1);
}
/* The body, melted together: all of it, or only down to the thighs. */
function body(upper) {
  const S = clay(); S.add(trunk);
  for (const [s, e] of [['L', -1], ['R', 1]]) {
    const Sh = J['shoulder' + s], El = J['elbow' + s], X = (v) => v * e, d = norm(sub(El, Sh)), [o, f] = square(d, e), arm = (t, out, fw) => add(mix(Sh, El, t), add(mul(o, out), mul(f, fw)));
    // the slope from the neck to the shoulder, the blades, the breast, the shoulder's cap, the wing under the arm
    S.add(cord([[X(0.028), 1.580, 0.030, 0.026], [X(0.074), 1.522, 0.034, 0.034], [X(0.150), 1.482, 0.022, 0.034]], {}), 0.050);
    S.add(ball([X(0.090), 1.370, 0.072], [0.070, 0.090, 0.028], [e, 0, -0.30]), 0.050);
    S.add(ball([X(0.082), 1.390, -0.086], [0.088, 0.060, 0.027], [e, 0.14, 0.32]), 0.040);
    S.add(limbs['upper' + s], 0.035);
    S.add(ball(arm(0.07, 0.008, 0), [0.052, 0.098, 0.060], o, d), 0.030);
    S.add(cord([[X(0.150), 1.375, 0.030, 0.034], [X(0.145), 1.270, 0.026, 0.030], [X(0.118), 1.150, 0.030, 0.018]], { flat: [1, 0, 0.5], sq: 0.6 }), 0.040);
    S.add(limbs['fore' + s], 0.016);
    // seat and thigh
    S.add(ball([X(0.076), 0.915, 0.058], [0.074, 0.088, 0.060]), 0.045);
    if (upper) continue;
    S.add(limbs['thigh' + s], 0.030);
    S.add(limbs['shin' + s], 0.020);
    S.add(cord([[...J['ankle' + s].map((v, i) => v + [0, -0.02, 0.018][i]), 0.040], [...J['ball' + s].map((v, i) => v + [0, 0.018, 0][i]), 0.040], [...J['toe' + s].map((v, i) => v + [0, 0.004, 0][i]), 0.026]], {}), 0.020);
  }
  return S;
}

module.exports = { J, BONES, B, EYES, trunk, limbs, body, square, UPPER, FORE, HAND, FINGER };
