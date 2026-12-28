/* What each point of the wolf is: how much fur and how long, where long wet locks hang and how they stand, which
 * way it lies, bare hide or nose or mouth. He is a furred animal with some bare places: muzzle, palms, fingers,
 * toes, chest and belly are bare or thin, everything else has a dense short coat, and long locks on top make the
 * mane, the ruff and the fringes along the backs of his limbs.
 * After a change: node look/tools/wolf_bake.js --coat (seconds) shows it, the whole bake once it is right. */
'use strict';
const { NOSE, GROW, J, F, add, sub, mul, dot, len, norm, clamp, smooth, spine, backT } = require('./wolf_sculpt.js');
const MAT = { FUR: 0, SKIN: 1, NOSE: 2, MOUTH: 3 };
const LOCK = 0.20; // metres: the longest lock there can be (tl is packed as a share of it)

/* p, n: bind position and normal; bone: the name of the bone that holds it most.
 * Returns fur (length of the short coat, m; 12 mm and more hides the skin), tuft (how many long locks, 0..1), tl
 * (their length, m), lift (how they stand up, 0..1), mat, flow, breath, veins (for the pictures). */
function coat(p, n, bone) {
  const kind = bone.replace(/[LR]$/, ''), side = /L$/.test(bone) ? 'L' : 'R', e = side === 'L' ? -1 : 1;
  const u = p[1], top = dot(n, backT), front = -top;
  let fur = 0.02, tuft = 0, tl = 0.05, lift = 0.10, mat = MAT.FUR, breath = 0, veins = 0, flow = mul(spine, -1);
  const along = (a, b) => norm(sub(J[b], J[a]));
  /* how far down the limb a point lies, 0 at its joint to 1 at the next */
  const down = (a, b) => { const d = sub(J[b], J[a]); return dot(sub(p, J[a]), d) / dot(d, d); };
  /* 1 on the back of the limb, -1 on its front */
  const backness = (a, b) => { const d = along(a, b), bk = norm(sub(F(0, 0, -1), mul(d, dot(F(0, 0, -1), d)))); return dot(n, bk); };
  const outer = n[0] * e; // 1 on the side away from his middle
  /* A limb's coat: on its front `thin` of it, long locks as many and as long as said for its back, its outside and its front. */
  const limb = (b, back, out, fore, thin) => {
    const kb = smooth(0.05, 0.75, b), ko = smooth(0.0, 0.8, outer) * (1 - kb), kf = 1 - Math.min(1, kb + ko);
    fur = 0.018 * (1 - (1 - thin) * smooth(-0.1, -0.75, b) * smooth(0.5, -0.4, outer));
    tuft = kb * back[0] + ko * out[0] + kf * fore[0]; tl = (kb * back[1] + ko * out[1] + kf * fore[1]) / (kb + ko + kf); lift = kb * 0.16 + ko * 0.10 + kf * 0.05;
  };
  if (kind === 'chest' || kind === 'spine' || kind === 'pelvis' || kind === 'clav') {
    breath = kind === 'chest' ? 1 : kind === 'spine' ? 0.6 : 0;
    const ragged = 0.13 * (Math.sin(u * 47 + p[0] * 29) + Math.sin(u * 71 - p[2] * 37 + p[0] * 13)); // no straight edge between fur and hide
    const high = smooth(1.02, 1.32, u), ridge = smooth(0.70, 0.96, top) * smooth(0.13, 0.03, Math.abs(p[0])), back = smooth(0.0, 0.7, top), flank = smooth(-0.62, -0.15, top + ragged) * (1 - back);
    // the mane from the shoulders to the small of the back, standing in spikes along the ridge; the flanks shaggy; the lower edge of the flank hangs in points
    fur = 0.020 * smooth(-0.66, -0.24, top + ragged) + 0.0035;
    tuft = Math.max(back * lerp(0.70, 1, high), flank * 0.55); lift = 0.10 * back + ridge * lerp(0.36, 0.50, high);
    // short enough on the sides that the ribs and shoulder blades read through it
    tl = lerp(0.065, 0.088, back) + (0.030 * high + 0.012) * smooth(0.18, 0.06, Math.abs(p[0])) * back + 0.055 * ridge;
    if (kind === 'clav') {
      const over = smooth(0.92, 0.45, front + ragged - 0.5 * n[1]); fur = 0.0035 + 0.018 * over; tuft = 0.9 * over; tl = 0.080 + 0.030 * back; lift = 0.13;
      flow = norm(add(mul(along('chest', 'shoulder' + side), 0.9), mul(spine, -0.55))); // out over the shoulder, so that it parts from the mane at the neck and not in a star on the shoulder
    }
    // the ruff runs out in a point down the breastbone; the rest of chest and belly has a few thin hairs
    const ruff = smooth(0.05 + 0.55 * Math.max(0, u - 1.16), 0.0, Math.abs(p[0])) * smooth(0.2, 0.6, front) * smooth(1.10, 1.34, u + ragged * 0.2); if (ruff > 0.04) { fur = Math.max(fur, 0.017 * ruff); tuft = Math.max(tuft, 0.85 * ruff); tl = Math.max(tl * (tuft > 0.3 ? 1 : 0), 0.045 + 0.055 * ruff); }
    veins = 0.12 * smooth(0.3, 0.7, front);
  } else if (kind === 'neck') {
    const crest = smooth(0.35, 0.95, n[1]) * smooth(0.09, 0.02, Math.abs(p[0]));
    fur = 0.024; tuft = 1; tl = 0.110 + 0.040 * smooth(-0.2, 0.8, n[1]) + 0.040 * crest; lift = 0.14 + 0.16 * smooth(0.1, 0.9, n[1]) + 0.26 * crest; flow = norm(sub(J.chest, J.head));
  } else if (kind === 'head' || kind === 'jaw') {
    const rel = sub(p, J.head).map((v, i) => v / GROW[i]), hf = -rel[2], hu = rel[1], hr = Math.abs(rel[0]);
    flow = F(0, -0.15, -1); fur = 0.012; lift = 0.1;
    if (hf > 0.02) { fur = 0.002 + 0.010 * smooth(0.110, 0.030, hf); if (hf > NOSE - 0.002 && hu > -0.012) { mat = MAT.NOSE; fur = 0; } else if (hu < -0.016 && hf > 0.064) { mat = MAT.SKIN; fur = 0; } }
    if (hr < 0.070 && hu > 0.004 && hu < 0.042 && hf > 0.054 && hf < 0.108) { fur = 0.002; mat = MAT.SKIN; } // round the eye
    // the mane begins at the brow, short, and lengthens over the crown; the cheeks run into the ruff
    const cheek = smooth(0.040, 0.075, hr) * smooth(0.076, 0.0, hf) * smooth(0.040, -0.034, hu), crown = smooth(0.062, -0.030, hf) * smooth(0.0, 0.050, hu), jowl = smooth(0.034, -0.026, hu) * smooth(0.020, -0.042, hf);
    tuft = Math.max(cheek * 0.95, crown, jowl * 0.9); tl = 0.026 + 0.062 * crown * smooth(0.05, -0.05, hf) + 0.050 * cheek + 0.055 * jowl; lift = 0.06 + crown * 0.28;
    if (kind === 'jaw') { mat = n[1] > 0.45 ? MAT.MOUTH : hf > 0.062 ? MAT.SKIN : MAT.FUR; fur = mat === MAT.FUR ? 0.014 : 0; tuft = mat === MAT.FUR ? smooth(0.045, -0.010, hf) * smooth(0.2, -0.4, n[1]) : 0; tl = 0.065; }
    else if (hf > 0.024 && n[1] < -0.55 && hu < -0.022) { mat = MAT.MOUTH; fur = 0; tuft = 0; }
    if (hf > 0.042 && hf < 0.182 && hr < 0.032 && hu < -0.036 && hu > -0.080 && n[1] < -0.45 && kind === 'head') { mat = MAT.MOUTH; fur = 0; } // the roof of the mouth, not the lip in front of it
  } else if (kind === 'ear') {
    flow = along('ear' + side, 'earTip' + side); const inside = dot(n, F(e * 0.75, 0.10, 0.62)) > 0.45; fur = inside ? 0.002 : 0.010; if (inside) mat = MAT.SKIN;
    tuft = inside ? 0 : 0.35 * smooth(0.5, 0.1, down('ear' + side, 'earTip' + side)); tl = 0.035; lift = 0.2;
  } else if (kind === 'upper') {
    flow = norm(add(along('shoulder' + side, 'elbow' + side), mul(along('chest', 'shoulder' + side), 0.7 * smooth(0.35, -0.10, down('shoulder' + side, 'elbow' + side))))); // on from the shoulder's own lie
    const t = down('shoulder' + side, 'elbow' + side), b = backness('shoulder' + side, 'elbow' + side), cap = smooth(0.80, 0.0, t) * smooth(-0.7, 0.1, n[1] + outer * 0.6);
    limb(b, [1, 0.105 + 0.045 * smooth(0.55, 1, t)], [0.75, 0.080], [0.30, 0.050], 0.45);
    fur = Math.max(fur, 0.020 * cap); tuft = Math.max(tuft, cap * 0.95); tl = Math.max(tl, 0.050 + 0.045 * cap); lift = Math.max(lift, 0.12 * cap); // the mane runs out over the shoulder
    veins = 0.4 * smooth(0.2, 0.5, t) * smooth(0.0, -0.6, b);
  } else if (kind === 'fore') {
    flow = along('elbow' + side, 'wrist' + side);
    const t = clamp(down('elbow' + side, 'wrist' + side), 0, 1), b = backness('elbow' + side, 'wrist' + side);
    limb(b, [1, 0.150 - 0.060 * t], [0.55, 0.070 - 0.015 * t], [0.14, 0.040], 0.40); lift = Math.max(lift, 0.22 * smooth(0.25, 0, t) * smooth(0.2, 0.8, b));
    fur *= smooth(1.12, 0.80, t); tuft *= smooth(1.10, 0.88, t);
    veins = 0.5 * smooth(-0.1, 0.25, t) * smooth(0.0, -0.6, b);
  } else if (kind === 'hand' || kind === 'finger') {
    flow = along('wrist' + side, 'knuckle' + side); if (kind === 'finger') flow = along('knuckle' + side, 'tip' + side);
    // the hair of the forearm runs out on the back of the hand
    const t = down('wrist' + side, 'knuckle' + side), over = kind === 'hand' ? smooth(0.65, 0.0, t) * smooth(-0.1, 0.5, n[1]) : 0;
    mat = over > 0.05 ? MAT.FUR : MAT.SKIN; fur = 0.013 * over; tuft = 0.5 * over; tl = 0.045; veins = kind === 'hand' ? 0.6 * smooth(-0.1, 0.4, n[1]) : 0;
  } else if (kind === 'thigh') {
    flow = along('hip' + side, 'knee' + side);
    const b = backness('hip' + side, 'knee' + side);
    limb(b, [0.95, 0.105], [0.75, 0.085], [0.45, 0.060], 0.85); veins = 0;
  } else if (kind === 'shin') {
    flow = along('knee' + side, 'hock' + side);
    const t = clamp(down('knee' + side, 'hock' + side), 0, 1), b = backness('knee' + side, 'hock' + side);
    limb(b, [1, 0.120 - 0.015 * t], [0.70, 0.075], [0.40, 0.050], 0.85); lift = Math.max(lift, 0.18 * smooth(0.2, 0.8, b));
  } else if (kind === 'foot') {
    flow = along('hock' + side, 'ball' + side);
    const t = clamp(down('hock' + side, 'ball' + side), 0, 1), behind = smooth(-0.1, 0.6, n[2]);
    // covered down to the toes: long behind the hock, a fall of short points over the roots of the toes
    fur = 0.016 * smooth(1.15, 0.75, t) * lerp(smooth(-0.5, 0.0, n[1] - n[2] * 0.6), 1, behind); tuft = Math.max(behind * smooth(0.9, 0.3, t), 0.55 * smooth(1.05, 0.8, t)); tl = lerp(0.050, 0.105 - 0.045 * t, behind); lift = 0.10 * behind;
    veins = 0.4 * smooth(-0.1, 0.4, n[1]) * smooth(0.5, 0.9, t);
  } else if (kind === 'toe') {
    flow = F(0, 0, 1); const over = smooth(0.35, 0.0, down('ball' + side, 'toe' + side)) * smooth(0.0, 0.6, n[1]); fur = 0.011 * over; tuft = 0.4 * over; tl = 0.035; mat = over > 0.05 ? MAT.FUR : MAT.SKIN;
  }
  if (mat !== MAT.FUR) { tuft = 0; if (mat === MAT.SKIN && kind !== 'head') fur = 0; }
  flow = norm(add(flow, [0, -0.3, 0]));
  let t = sub(flow, mul(n, dot(flow, n))); t = len(t) < 0.15 ? norm(add(flow, mul(n, 0.2))) : norm(t);
  return { fur, tuft: clamp(tuft, 0, 1), tl: clamp(tl, 0, LOCK), lift: clamp(lift, 0, 1), mat, flow: t, breath, veins: clamp(veins, 0, 1) };
}
const lerp = (a, b, t) => a + (b - a) * t;

module.exports = { coat, MAT, LOCK };
