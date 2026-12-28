/* What each point of the wolf is: how much fur and how long, where it gathers into long wet locks, which way
 * it lies, bare hide or nose or mouth. The image: limbs, hands and feet are bare leather; the long fur is on
 * the mane, neck and back and hangs from the backs of the limbs. */
'use strict';
const { HS, J, BONES, F, add, sub, mul, dot, len, norm, clamp, smooth, spine, frontT, backT } = require('./wolf_sculpt.js');
const MAT = { FUR: 0, SKIN: 1, NOSE: 2, MOUTH: 3 };

/* p, n: bind position and normal; bone: the name of the bone that holds it most.
 * Returns fur (length, m), tuft (how many long locks), tl (their length), lift (how they stand up), mat, flow,
 * breath, veins (for the pictures). */
function coat(p, n, bone) {
  const kind = bone.replace(/[LR]$/, ''), side = /L$/.test(bone) ? 'L' : 'R', e = side === 'L' ? -1 : 1;
  const u = p[1], f = -p[2], top = dot(n, backT), front = -top;
  let fur = 0.02, tuft = 0, tl = 0.05, lift = 0.15, mat = MAT.FUR, breath = 0, veins = 0, flow = mul(spine, -1);
  const along = (a, b) => norm(sub(J[b], J[a]));
  const backness = (a, b) => { const d = along(a, b); let bk = sub(F(0, 0, -1), mul(d, dot(F(0, 0, -1), d))); bk = norm(bk); return dot(n, bk); };
  if (kind === 'chest' || kind === 'spine' || kind === 'pelvis' || kind === 'clav') {
    const hump = smooth(0.05, 0.75, top) * smooth(1.02, 1.30, u), ridge = smooth(0.6, 0.95, top), ruff = smooth(0.11, 0.02, Math.abs(p[0])) * smooth(0.3, 0.7, front) * smooth(1.05, 1.2, u);
    breath = kind === 'chest' ? 1 : kind === 'spine' ? 0.6 : 0;
    fur = 0.004 + 0.022 * smooth(-0.15, 0.6, top) + 0.010 * hump;
    tuft = Math.max(hump, ridge * (kind === 'pelvis' ? 0.35 : 0.85), smooth(0.45, 0.95, top) * 0.3, ruff * 0.55);
    tl = 0.05 + 0.095 * hump + 0.04 * ridge; lift = 0.06 + 0.30 * smooth(0.3, 0.9, top) + 0.34 * ridge;
    if (kind === 'clav') { tuft = Math.max(tuft, 0.45 * smooth(0.1, 0.8, top + n[1])); tl = Math.max(tl, 0.085); fur = 0.004 + 0.022 * smooth(-0.5, 0.4, top + n[1]); } // the coat covers the shoulder
    if (front > 0.2 && ruff < 0.3 && u < 1.25) { fur = Math.min(fur, 0.004); veins = 0.3; } // a lean bare belly
  } else if (kind === 'neck') {
    fur = 0.012 + 0.024 * smooth(-0.3, 0.5, n[1]); tuft = 0.3 + 0.7 * smooth(-0.3, 0.6, n[1]); tl = 0.07 + 0.085 * smooth(-0.2, 0.8, n[1]); lift = 0.1 + 0.3 * smooth(0.1, 0.9, n[1]); flow = norm(sub(J.chest, J.head));
    if (-n[1] > 0.2 && Math.abs(p[0]) < 0.1) { tuft = 0.6; tl = 0.08; }
  } else if (kind === 'head' || kind === 'jaw') {
    const rel = mul(sub(p, J.head), 1 / HS), hf = -rel[2], hu = rel[1], hr = Math.abs(rel[0]);
    flow = F(0, -0.15, -1); fur = 0.006; lift = 0.1;
    if (hf > 0.02) { fur = 0.001 + 0.004 * smooth(0.125, 0.02, hf); if (hf > 0.214 && hu > -0.020) { mat = MAT.NOSE; fur = 0; } else if (hu < -0.020 && hf > 0.08) { mat = MAT.SKIN; fur = 0; } }
    if (hr < 0.085 && hu > -0.004 && hu < 0.050 && hf > 0.075 && hf < 0.14) { fur = 0.002; mat = MAT.SKIN; }
    const cheek = smooth(0.055, 0.095, hr) * smooth(0.09, 0.0, hf) * smooth(0.04, -0.04, hu), crown = smooth(0.04, -0.06, hf) * smooth(0.0, 0.07, hu), jowl = smooth(0.04, -0.03, hu) * smooth(0.02, -0.05, hf);
    tuft = Math.max(cheek * 0.8, crown * 0.9, jowl * 0.7); tl = 0.028 + 0.050 * crown + 0.028 * cheek + 0.03 * jowl; lift = 0.05 + crown * 0.3;
    if (kind === 'jaw') { mat = n[1] > 0.45 ? MAT.MOUTH : hf > 0.07 ? MAT.SKIN : MAT.FUR; fur = mat === MAT.FUR ? 0.008 : 0; tuft = mat === MAT.FUR ? smooth(0.05, -0.03, hf) * smooth(0.2, -0.4, n[1]) : 0; tl = 0.05; }
    else if (hf > 0.03 && n[1] < -0.55 && hu < -0.02) { mat = MAT.MOUTH; fur = 0; tuft = 0; }
    if (hf > 0.055 && hf < 0.215 && hr < 0.04 && hu < -0.045 && hu > -0.095 && n[1] < -0.45 && kind === 'head') { mat = MAT.MOUTH; fur = 0; } // the roof of the mouth, not the lip in front of it
  } else if (kind === 'ear') {
    flow = along('ear' + side, 'earTip' + side); const inside = dot(n, F(e * 0.35, 0.05, 1)) > 0.4; fur = inside ? 0.002 : 0.011; if (inside) mat = MAT.SKIN;
    const t = smooth(0.09, 0.15, len(sub(p, J['ear' + side]))); tuft = inside ? 0 : t * 0.55; tl = 0.032; lift = 0.6;
  } else if (kind === 'upper') {
    flow = along('shoulder' + side, 'elbow' + side);
    const t = dot(sub(p, J['shoulder' + side]), flow) / 0.49, b = backness('shoulder' + side, 'elbow' + side);
    fur = 0.010 * smooth(0.35, 0.85, b) + 0.024 * smooth(0.45, 0.15, t) * smooth(-0.6, 0.3, n[1]); // the shoulder is furred, the arm below it bare
    tuft = smooth(0.35, 0.85, b) * (0.2 + 0.7 * smooth(0.5, 0.95, t)); tl = 0.05 + 0.055 * smooth(0.55, 1, t); lift = 0.05;
    veins = smooth(0.2, 0.5, t) * smooth(0.2, -0.4, b);
  } else if (kind === 'fore') {
    flow = along('elbow' + side, 'wrist' + side);
    const t = dot(sub(p, J['elbow' + side]), flow) / 0.52, b = backness('elbow' + side, 'wrist' + side);
    fur = 0.009 * smooth(0.3, 0.8, b) * smooth(0.8, 0.45, t);
    tuft = smooth(0.25, 0.8, b) * smooth(0.82, 0.4, t) * 0.95; tl = 0.085 - 0.045 * clamp(t, 0, 1); lift = 0.04;
    veins = smooth(-0.1, 0.25, t) * smooth(0.5, -0.1, b);
  } else if (kind === 'hand' || kind === 'finger') {
    flow = along('wrist' + side, 'knuckle' + side); mat = MAT.SKIN; fur = 0; veins = kind === 'hand' ? smooth(-0.1, 0.4, n[1]) : 0;
    if (kind === 'finger') flow = along('knuckle' + side, 'tip' + side);
  } else if (kind === 'thigh') {
    flow = along('hip' + side, 'knee' + side);
    const t = dot(sub(p, J['hip' + side]), flow) / 0.45, b = backness('hip' + side, 'knee' + side), outer = smooth(0.2, 0.9, n[0] * e);
    fur = 0.014 * Math.max(smooth(0.1, 0.7, b), smooth(0.5, 0.1, t) * 0.8);
    tuft = Math.max(smooth(0.25, 0.8, b) * 0.8, smooth(0.45, 0.05, t) * 0.35 * outer); tl = 0.075; veins = smooth(0.4, -0.3, b) * 0.25;
  } else if (kind === 'shin') {
    flow = along('knee' + side, 'hock' + side);
    const t = dot(sub(p, J['knee' + side]), flow) / 0.41, b = backness('knee' + side, 'hock' + side);
    fur = 0.009 * smooth(0.3, 0.85, b) * smooth(0.75, 0.3, t); tuft = smooth(0.3, 0.85, b) * smooth(0.75, 0.3, t) * 0.7; tl = 0.065; lift = 0.05;
    veins = smooth(0.3, -0.2, b) * 0.8;
  } else if (kind === 'foot') {
    flow = along('hock' + side, 'ball' + side); mat = MAT.SKIN; fur = 0;
    const t = dot(sub(p, J['hock' + side]), flow) / 0.3;
    if (t < 0.15 && n[2] > 0.3) { mat = MAT.FUR; fur = 0.008; tuft = 0.45; tl = 0.05; }
    veins = smooth(-0.1, 0.4, n[1]) * smooth(0.1, 0.4, t);
  } else if (kind === 'toe') { flow = F(0, 0, 1); fur = 0; mat = MAT.SKIN; }
  else if (kind.startsWith('tail')) { flow = along('tail0', 'tail3'); fur = 0.03; tuft = 0.65; tl = 0.06 + (kind === 'tail3' ? 0.04 : 0); lift = 0.3; }
  if (mat !== MAT.FUR) tuft = 0;
  flow = norm(add(flow, [0, -0.3, 0]));
  let t = sub(flow, mul(n, dot(flow, n))); t = len(t) < 0.15 ? norm(add(flow, mul(n, 0.2))) : norm(t);
  return { fur, tuft: clamp(tuft, 0, 1), tl, lift: clamp(lift, 0, 1), mat, flow: t, breath, veins: clamp(veins, 0, 1) };
}

module.exports = { coat, MAT };
