/* What each point of the wolf is: how much fur and how long, where long wet locks hang and how they stand, which
 * way it lies, bare hide or nose or mouth. He is a furred animal with some bare places: palms, fingers, toes,
 * chest and belly are bare or thin, and nose, lips, rims of the eyes and the hollow of the ears; everything else has
 * a dense short coat, and long locks on top make the mane, the ruff and the fringes along the backs of his limbs.
 * After a change: node look/tools/wolf_bake.js --coat (seconds) shows it, the whole bake once it is right. */
'use strict';
const { J, F, add, sub, mul, dot, len, norm, cross, clamp, smooth, spine, backT, GAPE } = require('./wolf_sculpt.js');
const H = require('./wolf_head.js');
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
    fur = (0.0085 + 0.0095 * smooth(0.0, 0.8, b)) * (1 - (1 - thin) * smooth(-0.1, -0.75, b) * smooth(0.5, -0.4, outer)); // close as velvet over the swell of the muscles, so that they show
    tuft = kb * back[0] + ko * out[0] + kf * fore[0]; tl = (kb * back[1] + ko * out[1] + kf * fore[1]) / (kb + ko + kf); lift = kb * 0.07 + ko * 0.03 + kf * 0.01;
  };
  if (kind === 'chest' || kind === 'spine' || kind === 'pelvis' || kind === 'clav') {
    breath = kind === 'chest' ? 1 : kind === 'spine' ? 0.6 : 0;
    const ragged = 0.13 * (Math.sin(u * 47 + p[0] * 29) + Math.sin(u * 71 - p[2] * 37 + p[0] * 13)); // no straight edge between fur and hide
    const high = smooth(1.02, 1.32, u), ridge = smooth(0.70, 0.96, top) * smooth(0.13, 0.03, Math.abs(p[0])), back = smooth(0.0, 0.7, top), flank = smooth(-0.62, -0.15, top + ragged) * (1 - back);
    // the mane from the shoulders to the small of the back, standing in spikes along the ridge; the flanks shaggy; the lower edge of the flank hangs in points
    fur = 0.020 * smooth(-0.66, -0.24, top + ragged) + 0.0035;
    tuft = Math.max(back * lerp(0.70, 1, high), flank * 0.42); lift = 0.10 * back + ridge * lerp(0.22, 0.30, high);
    // short enough on the sides that the ribs and shoulder blades read through it
    tl = lerp(0.048, 0.088, back) + (0.030 * high + 0.012) * smooth(0.18, 0.06, Math.abs(p[0])) * back + 0.055 * ridge;
    if (kind === 'clav') {
      const over = smooth(1.30, 0.75, front + ragged - 0.5 * n[1]); fur = 0.0035 + 0.013 * over; tuft = over * (0.32 + 0.60 * back); tl = 0.052 + 0.072 * back; lift = 0.08 + 0.18 * back; // the mane ends where the shoulder begins
      flow = norm(add(mul(along('chest', 'shoulder' + side), 0.9), mul(spine, -0.55))); // out over the shoulder, so that it parts from the mane at the neck and not in a star on the shoulder
    }
    // the ruff runs out in a point down the breastbone; the rest of chest and belly has a few thin hairs
    const ruff = smooth(0.05 + 0.55 * Math.max(0, u - 1.16), 0.0, Math.abs(p[0])) * smooth(0.2, 0.6, front) * smooth(1.10, 1.34, u + ragged * 0.2); if (ruff > 0.04) { fur = Math.max(fur, 0.017 * ruff); tuft = Math.max(tuft, 0.85 * ruff); tl = Math.max(tl * (tuft > 0.3 ? 1 : 0), 0.045 + 0.055 * ruff); }
    veins = 0.12 * smooth(0.3, 0.7, front);
  } else if (kind === 'neck') {
    const crest = smooth(0.35, 0.95, n[1]) * smooth(0.09, 0.02, Math.abs(p[0])), bare = smooth(0.62, 0.50, down('neck', 'head')); // farther up it lies inside the head's own neck
    fur = 0.024 * bare; tuft = bare; tl = 0.130 + 0.045 * smooth(-0.2, 0.8, n[1]) + 0.025 * crest; lift = 0.13 + 0.08 * smooth(0.1, 0.9, n[1]) + 0.08 * crest; flow = norm(sub(J.chest, J.head));
  } else if (kind === 'upper') {
    flow = norm(add(along('shoulder' + side, 'elbow' + side), mul(along('chest', 'shoulder' + side), 0.7 * smooth(0.35, -0.10, down('shoulder' + side, 'elbow' + side))))); // on from the shoulder's own lie
    const t = down('shoulder' + side, 'elbow' + side), b = backness('shoulder' + side, 'elbow' + side), cap = smooth(0.80, 0.0, t) * smooth(-0.7, 0.1, n[1] + outer * 0.6);
    limb(b, [1, 0.100 + 0.045 * smooth(0.55, 1, t)], [0.36, 0.048], [0.22, 0.038], 0.72);
    const high = cap * smooth(0.30, 0.95, n[1]) * smooth(0.45, 0.10, t); fur = Math.max(fur, 0.011 * cap, 0.016 * high); tuft = Math.max(tuft, cap * 0.40, high * 0.95); tl = Math.max(tl, 0.040 + 0.014 * cap + 0.046 * high); lift = Math.max(lift, 0.04 * cap + 0.12 * high); // the mane runs out over the top of the shoulder
    veins = 0.4 * smooth(0.2, 0.5, t) * smooth(0.0, -0.6, b);
  } else if (kind === 'fore') {
    flow = along('elbow' + side, 'wrist' + side);
    const t = clamp(down('elbow' + side, 'wrist' + side), 0, 1), b = backness('elbow' + side, 'wrist' + side);
    limb(b, [1, 0.150 - 0.050 * t], [0.34, 0.046 - 0.010 * t], [0.12, 0.032], 0.60); lift = Math.max(lift, 0.22 * smooth(0.35, 0, t) * smooth(0.2, 0.8, b));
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
    limb(b, [1, 0.115], [0.46, 0.056], [0.26, 0.044], 0.85); veins = 0;
  } else if (kind === 'shin') {
    flow = along('knee' + side, 'hock' + side);
    const t = clamp(down('knee' + side, 'hock' + side), 0, 1), b = backness('knee' + side, 'hock' + side);
    limb(b, [1, 0.065 + 0.025 * smooth(0.45, 1, t)], [0.42, 0.052], [0.26, 0.040], 0.85); lift *= 0.5; // long, but lying close down the calf to a fringe at the hock: standing off, from behind his leg is a feather boa
  } else if (kind === 'foot') {
    flow = along('hock' + side, 'ball' + side);
    const t = clamp(down('hock' + side, 'ball' + side), 0, 1), behind = smooth(-0.1, 0.6, n[2]);
    // covered down to the toes: long behind the hock, a fall of short points over the roots of the toes
    fur = 0.016 * smooth(1.15, 0.75, t) * lerp(smooth(-0.5, 0.0, n[1] - n[2] * 0.6), 1, behind); tuft = Math.max(behind * smooth(0.9, 0.3, t), 0.55 * smooth(1.05, 0.8, t)); tl = lerp(0.050, 0.105 - 0.045 * t, behind); lift = 0.10 * behind;
    veins = 0.4 * smooth(-0.1, 0.4, n[1]) * smooth(0.5, 0.9, t);
  } else if (kind === 'toe') {
    flow = F(0, 0, 1); const over = smooth(0.35, 0.0, down('ball' + side, 'toe' + side)) * smooth(0.0, 0.6, n[1]); fur = 0.011 * over; tuft = 0.4 * over; tl = 0.035; mat = over > 0.05 ? MAT.FUR : MAT.SKIN;
  }
  if (mat !== MAT.FUR) { tuft = 0; if (mat === MAT.SKIN) fur = 0; }
  return { fur, tuft: clamp(tuft, 0, 1), tl: clamp(tl, 0, LOCK), lift: clamp(lift, 0, 1), mat, flow: laid(add(flow, [0, -0.3, 0]), n), breath, veins: clamp(veins, 0, 1) };
}
const lerp = (a, b, t) => a + (b - a) * t;
/* A direction laid down on the skin. */
function laid(flow, n) { flow = norm(flow); const t = sub(flow, mul(n, dot(flow, n))); return len(t) < 0.15 ? norm(add(flow, mul(n, 0.2))) : norm(t); }

/* The head: furred all over but for nose, lips, rims of the eyes and the hollow of the ears. tag: what the place is
 * made of, share: which bones carry it (both from tools/wolf_head.js). The hair starts behind the nose, very short,
 * lies back along the muzzle and up over the brow, parts round the eye, is longer on the cheek and bursts out of
 * it backward into the ruff; from the brow on it stands up into the mane. tone says how light it is, from 0, the
 * black of the mane, over 0.5, the brown of his limbs, to 1, the grey-brown of muzzle and cheeks. */
function coatHead(p, n, tag, share) {
  // where it is while the mouth is shut: what the jaw carries is turned back up
  const q = sub(p, J.jaw), a = GAPE * share.jaw, c = Math.cos(a), s = Math.sin(a), rel = add([q[0], q[1] * c - q[2] * s, q[2] * c + q[1] * s], sub(J.jaw, J.head));
  const side = p[0] < 0 ? -1 : 1, r = Math.abs(rel[0]), u = rel[1], f = -rel[2], jaw = share.jaw, ear = share.earL + share.earR;
  const eye = H.eyeOf(side), away = sub(p, eye.at), near = len(away), round = smooth(0.040, 0.016, near);
  const muzzle = smooth(0.095, 0.145, f), over = smooth(0.042, 0.066, u) * (1 - muzzle), cheek = (1 - over) * (1 - muzzle);
  const under = smooth(0.1, -0.7, n[1]) * smooth(-0.030, -0.052, u), back = smooth(0.050, -0.070, f), low = smooth(0.040, -0.030, u);
  const nape = smooth(-0.005, -0.045, f), upward = smooth(-0.1, 0.8, n[1]); // behind the ears all of it is mane, on into the neck's
  let fur = 0.0065 + 0.005 * smooth(0.21, 0.12, f) + 0.008 * smooth(0.11, 0.02, f) + 0.006 * back, tuft = 0, tl = 0.03, lift = 0.10, mat = MAT.FUR;
  // which way it lies
  let flow = add(add(mul(F(side * 0.10, -0.10, -1), muzzle), mul(F(side * 0.22, 0.75, -1), over)), mul(F(side * 0.50, lerp(-0.10, -0.60, low), -1), cheek));
  flow = add(mul(norm(flow), 1 - 0.55 * round), mul(norm(add(away, F(0, 0, -0.012))), 0.55 * round));
  if (jaw > 0.4) flow = add(flow, F(0, -0.35 * under, 0));
  // how light it is
  const bridge = smooth(0.55, 0.92, n[1]) * smooth(0.028, 0.010, r) * smooth(0.080, 0.105, f), noise = 0.10 * Math.sin(f * 95 + r * 60 + side) * Math.sin(u * 110 - f * 40);
  let tone = lerp(lerp(0.74, 0.26, over), 0.98, muzzle) + noise; // the markings of a wolf: pale muzzle and cheeks, a dark cap; all of one tone he is a bear
  tone = lerp(tone, 0.34, bridge * 0.8); tone = lerp(tone, 0.24, smooth(0.030, 0.014, near)); tone = lerp(tone, 0.30, back * 0.75); tone = lerp(tone, 0.55, 0.6 * under);
  tone = lerp(tone, 0.10, Math.max(over * back, nape * upward)); tone = lerp(tone, 0.28, nape * (1 - upward)); tone = lerp(tone, 0.45, smooth(0.205, 0.222, f) * (1 - jaw));
  // the ruff out of the cheek, the mane from the brow, the beard along the jaw and at the chin
  const ruff = smooth(0.080, 0.030, f) * smooth(0.062, 0.026, u) * smooth(0.035, 0.060, r + 0.05 * under), mane = smooth(0.082, 0.036, f) * smooth(0.048, 0.072, u), beard = jaw * smooth(-0.030, -0.052, u) * smooth(0.012, 0.030, f), chin = jaw * smooth(0.140, 0.180, f) * smooth(-0.045, -0.062, u);
  tuft = Math.max(ruff, mane, beard * 0.55, chin * 0.9, nape);
  if (tuft > 0) {
    const all = ruff + mane + beard + chin + nape + 1e-6;
    tl = (ruff * (0.046 + 0.112 * smooth(0.070, -0.050, f)) + mane * (0.040 + 0.085 * smooth(0.064, -0.010, f)) + beard * (0.024 + 0.034 * smooth(0.120, 0.020, f)) + chin * 0.062 + nape * (0.125 + 0.030 * upward)) / all * lerp(0.60, 1, smooth(0.025, 0.060, len(sub(p, J[side < 0 ? 'earL' : 'earR'])))); // short round the ears, so that they stand clear
    lift = (ruff * 0.34 + mane * (0.36 + 0.02 * back) + beard * 0.16 + chin * 0.30 + nape * (0.14 + 0.08 * upward)) / all; // it closes the gap between the ears and the mane of the neck
    if (chin > 0.2) flow = add(mul(flow, 1 - chin), mul(F(side * 0.1, -1, -0.15), chin));
  }
  if (ear > 0.35) { // the back of the ear: short and close, a fringe at its root
    const s2 = side < 0 ? 'L' : 'R', E = H.earFrame(side), [t] = E.at(p); flow = add(mul(E.ax, 1), mul(sub(J['earTip' + s2], J['ear' + s2]), 0)); fur = 0.0085; tone = 0.26 + 0.14 * t;
    const root = smooth(0.42, 0.10, t); tuft = 0.8 * root; tl = 0.030 + 0.020 * root; lift = 0.22;
  }
  let hair = 0; // hair in the hollow of the ear, from its front edge
  if (tag === H.EARIN) { const E = H.earFrame(side), [t, w] = E.at(p); hair = smooth(0.62, 0.15, t) * smooth(0.034, -0.010, w); flow = add(mul(E.ax, 0.9), mul(E.across, 0.5)); mat = MAT.SKIN; fur = 0; tuft = 0.9 * hair; tl = 0.034; lift = 0.30; tone = 0.62; }
  else if (tag === H.NOSE) mat = MAT.NOSE; else if (tag === H.LIP || tag === H.LID) mat = MAT.SKIN; else if (tag === H.MOUTH || tag === H.GUM) mat = MAT.MOUTH;
  if (mat !== MAT.FUR) { fur = 0; if (!hair) tuft = 0; }
  return { fur, tuft: clamp(tuft, 0, 1), tl: clamp(tl, 0, LOCK), lift: clamp(lift, 0, 1), mat, flow: laid(add(flow, [0, -0.08, 0]), n), breath: 0, veins: 0, tone: clamp(tone, 0, 1) };
}
void cross;

module.exports = { coat, coatHead, MAT, LOCK };
