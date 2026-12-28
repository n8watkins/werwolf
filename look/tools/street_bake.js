/* The people of the lane, made once and committed: hooded walkers and the drinkers of the tavern.
 *   node look/tools/street_bake.js        writes look/js/street_folk.js
 * Each is a distance field of cloth and limbs, turned into triangles by surface nets. Plain Node, one thread.
 * Figure space: metres, x right, y up from the floor, z forward. Each vertex carries its part (PART below) and
 * how open it is to the light. The page moves them by part and height (street.js, FIG_VS). */
const fs = require('fs'), path = require('path');
const PART = { cloak: 0, leg: 1, skin: 2, dark: 3, tunic: 4, hair: 5, leather: 6, pewter: 7 };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const smin = (a, b, k) => { const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * 0.25; };
/* a round cone from a (radius ra) to b (radius rb); sz below 1 flattens it front to back */
const cone = (p, a, ra, b, rb, sz) => {
  const k = sz || 1, px = p[0] - a[0], py = p[1] - a[1], pz = (p[2] - a[2]) / k, dx = b[0] - a[0], dy = b[1] - a[1], dz = (b[2] - a[2]) / k;
  const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
  return (Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t)) * Math.min(1, k);
};
const oval = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };

/* A figure is a list of [part, distance function]; the nearest one names the part. */
const figure = (list, cut) => ({
  field: (p) => { let d = 9; for (const [, f] of list) d = Math.min(d, f(p)); return cut ? cut(p, d) : d; },
  part: (p) => { let d = 9, k = 0; for (const [n, f] of list) { const e = f(p); if (e < d) { d = e; k = n; } } return k; },
});

/* A walker in the street. o: stoop, step, hem (height of the cloak's foot), flare, broad, arms (how far out),
 * hood (false: bare head), staff, bundle, seed. */
function walker(o) {
  const t = o.stoop || 0, B = o.broad || 1, out = o.arms === undefined ? 1 : o.arms;
  const chest = [0, 1.30 - t * 0.12, t * 0.45], head = [0, 1.625 - t * 0.45, 0.02 + t * 1.15];
  const low = (p) => Math.min(1, Math.max(0, (1.12 - p[1]) / 0.8));
  const ang = (p) => Math.atan2(p[0], p[2] - t * 0.2);
  const legs = (p) => {
    let d = 9;
    for (const k of [-1, 1]) {
      const f = k * o.step, hip = [k * 0.09, 0.86, f * 0.1], knee = [k * 0.12, 0.48, f * 0.6 + 0.01], ankle = [k * 0.15, 0.09, f];
      d = Math.min(d, cone(p, hip, 0.09, knee, 0.066), cone(p, knee, 0.072, ankle, 0.052), cone(p, [k * 0.15, 0.16, f - 0.01], 0.064, [k * 0.15, 0.075, f - 0.02], 0.07), cone(p, [k * 0.15, 0.07, f - 0.045], 0.074, [k * 0.19, 0.04, f + 0.16], 0.046));
    }
    return Math.max(d, -p[1]);
  };
  const cloak = (p) => {
    const a = ang(p), l = low(p);
    let d = cone(p, [0, 1.04, t * 0.22], 0.19 * B, [0, o.hem - 0.10, t * 0.05], o.flare, 0.66);
    d -= l * (0.032 * Math.sin(a * 7 + o.seed * 2.1) + 0.016 * Math.sin(a * 13 + p[1] * 3 + o.seed)); // folds that open toward the foot
    d = smin(d, cone(p, [0, 1.0, t * 0.24], 0.17 * B, chest, 0.195 * B, 0.7), 0.07);
    // the cloak hanging from the shoulders, behind the arms and past them
    d = smin(d, cone(p, [0, chest[1] + 0.02, chest[2] - 0.09], 0.22 * B, [0, o.hem + 0.05, -0.13 + t * 0.1], o.flare * 0.95, 0.5), 0.05);
    d = smin(d, oval(p, [0, chest[1] + 0.085, chest[2] - 0.015], [0.255 * B, 0.10, 0.145]), 0.06); // the shoulders
    d = smin(d, oval(p, [0, chest[1] + 0.08, chest[2] - 0.075], [0.16, 0.16, 0.115]), 0.06);
    // the short cape over them, its edge cut in points
    d = smin(d, Math.max(oval(p, [0, chest[1] + 0.02, chest[2] - 0.02], [0.30 * B, 0.23, 0.20]), chest[1] - 0.10 + 0.022 * Math.abs(Math.sin(a * 4.5 + o.seed)) - p[1]), 0.03);
    d += 0.034 * Math.max(0, 1 - Math.abs(p[1] - 1.02) / 0.11); // drawn in at the belt
    return Math.max(d, o.hem + 0.05 * Math.sin(a * 5 + o.seed * 3) + 0.035 * Math.abs(Math.sin(a * 11.5 + o.seed)) - p[1]);
  };
  const hand = (k) => (o.staff && k > 0 ? [0.34, 1.02 - t * 0.2, 0.28 + t * 0.3] : [k * (0.215 + 0.04 * out) * B, 0.83 - t * 0.2 + 0.03 * Math.sin(o.seed * k), 0.05 + t * 0.4 + k * o.step * -0.5]);
  const arms = (p) => {
    let d = 9;
    for (const k of [-1, 1]) {
      const shoulder = [k * 0.22 * B, chest[1] + 0.08, chest[2]], h = hand(k), elbow = [k * (0.245 + 0.03 * out) * B, 1.10 - t * 0.15, -0.02 + t * 0.2];
      d = Math.min(d, cone(p, shoulder, 0.078, elbow, 0.058), cone(p, elbow, 0.058, [h[0], h[1] + 0.06, h[2]], 0.05));
    }
    return d;
  };
  const hands = (p) => Math.min(oval(p, hand(-1), [0.038, 0.062, 0.043]), oval(p, hand(1), [0.038, 0.062, 0.043]));
  const face = [head[0], head[1] - 0.025, head[2] + 0.035];
  const open = [head[0], head[1] - 0.035, head[2] + 0.14];
  const hood = (p) => {
    let h = oval(p, head, [0.14, 0.162, 0.16]);
    h = smin(h, cone(p, [head[0], head[1] + 0.07, head[2]], 0.085, [head[0], head[1] + 0.09, head[2] + 0.115], 0.018), 0.05);
    h = smin(h, cone(p, [head[0], head[1] + 0.05, head[2] - 0.02], 0.10, [head[0], head[1] + 0.17, head[2] - 0.085], 0.02), 0.055); // the peak
    h = smin(h, cone(p, [head[0], head[1] + 0.01, head[2] - 0.05], 0.09, [head[0], head[1] - 0.20, head[2] - 0.19], 0.014), 0.05);
    h = smin(h, cone(p, [head[0], head[1] - 0.08, head[2] - 0.035], 0.095, [0, chest[1] + 0.09, chest[2]], 0.20, 0.75), 0.055);
    return Math.max(h, -oval(p, open, [0.08, 0.115, 0.115]));
  };
  const list = [[PART.cloak, cloak], [PART.tunic, arms], [PART.leg, legs], [PART.skin, hands]];
  if (o.hood !== false) {
    list.push([PART.cloak, hood]);
    list.push([PART.dark, (p) => oval(p, [face[0], face[1], face[2] - 0.02], [0.074, 0.10, 0.08])]); // a face in the shadow of the cowl
  } else {
    list.push([PART.skin, (p) => Math.min(oval(p, head, [0.092, 0.116, 0.105]), cone(p, [0, head[1] - 0.14, head[2] - 0.02], 0.055, [0, head[1] - 0.04, head[2]], 0.055), cone(p, [0, head[1], head[2] + 0.09], 0.022, [0, head[1] - 0.04, head[2] + 0.125], 0.013))]);
    list.push([PART.hair, (p) => Math.max(oval(p, [0, head[1] + 0.022, head[2] - 0.018], [0.108, 0.122, 0.122]), -oval(p, [0, head[1] - 0.04, head[2] + 0.11], [0.10, 0.12, 0.09]))]);
    list.push([PART.hair, (p) => oval(p, [0, head[1] - 0.06, head[2] - 0.055], [0.086, 0.085, 0.062])]); // down to the nape
    list.push([PART.tunic, (p) => cone(p, [0, chest[1] + 0.12, chest[2] - 0.01], 0.125, [0, head[1] - 0.105, head[2] - 0.03], 0.072)]); // a high collar
  }
  list.push([PART.leather, (p) => Math.max(cone(p, [0, 1.04, t * 0.22], 0.17 * B, [0, 0.98, t * 0.2], 0.178 * B, 0.68), Math.abs(p[1] - 1.01) - 0.03)]);
  if (o.staff) list.push([PART.leather, (p) => cone(p, [0.40, 0.02, 0.44], 0.02, [0.33, 1.45, 0.25], 0.017)]);
  if (o.bundle) list.push([PART.leather, (p) => smin(oval(p, [0.05, chest[1] + 0.03, chest[2] - 0.25], [0.19, 0.17, 0.15]), oval(p, [-0.1, chest[1] - 0.1, chest[2] - 0.2], [0.13, 0.13, 0.12]), 0.04)]);
  return Object.assign(figure(list), { lo: [-0.62, -0.01, -0.52], hi: [0.62, 1.84, 0.62], cell: 0.027, neck: head[1] - 0.14 });
}

/* Someone in the tavern. o: seated or standing, lean (forward), hands [[x,y,z] left, right], mug (which hand or none),
 * head 'hair' | 'cap' | 'coif' | 'bald', broad, tilt of the head. The floor is at y 0, the table top at 0.72. */
function drinker(o) {
  const lean = o.lean || 0, B = o.broad || 1, up = o.stand ? 0.37 : 0;
  const hip = [0, 0.56 + up * 0.9, -0.04], chest = [0, 0.98 + up - lean * 0.12, lean * 0.62], neck = [0, 1.11 + up - lean * 0.2, lean * 0.85];
  const head = [o.tilt || 0, 1.27 + up - lean * 0.26, 0.02 + lean * 1.0];
  const trunk = (p) => {
    let d = cone(p, hip, 0.14 * B, chest, 0.165 * B, 0.72);
    d = smin(d, cone(p, [-0.15 * B, chest[1] + 0.07, chest[2] - 0.01], 0.085, [0.15 * B, chest[1] + 0.07, chest[2] - 0.01], 0.085), 0.07); // shoulders
    d = smin(d, cone(p, [0, chest[1] + 0.09, chest[2] - 0.01], 0.085, neck, 0.05), 0.04);
    if (o.stand) d = smin(d, cone(p, hip, 0.155, [0, 0.45, -0.04], 0.2, 0.7), 0.05); // the skirt of the coat
    else d = smin(d, Math.min(cone(p, [-0.09, 0.55, -0.02], 0.09, [-0.11, 0.55, 0.3], 0.07), cone(p, [0.09, 0.55, -0.02], 0.09, [0.11, 0.55, 0.3], 0.07)), 0.05); // thighs on the bench
    return Math.max(d, 0.45 - p[1]);
  };
  const shoulder = (k) => [k * 0.205 * B, chest[1] + 0.075, chest[2] - 0.01];
  const elbow = (k) => { const s = shoulder(k), h = o.hands[k < 0 ? 0 : 1]; return [k * (0.27 * B + 0.04), Math.min((s[1] + h[1]) / 2 - 0.07, s[1] - 0.2), (s[2] + h[2]) / 2 - 0.04]; };
  const arms = (p) => {
    let d = 9;
    for (const k of [-1, 1]) { const h = o.hands[k < 0 ? 0 : 1], e = elbow(k); d = Math.min(d, cone(p, shoulder(k), 0.07, e, 0.052), cone(p, e, 0.054, [h[0] - (h[0] - e[0]) * 0.18, h[1] - (h[1] - e[1]) * 0.18, h[2] - (h[2] - e[2]) * 0.18], 0.037)); }
    return d;
  };
  const hands = (p) => {
    let d = 9;
    for (const k of [-1, 1]) { const h = o.hands[k < 0 ? 0 : 1], e = elbow(k), v = norm(sub(h, e)); d = Math.min(d, cone(p, [h[0] - v[0] * 0.05, h[1] - v[1] * 0.05, h[2] - v[2] * 0.05], 0.028, [h[0] + v[0] * 0.035, h[1] + v[1] * 0.035, h[2] + v[2] * 0.035], 0.023)); }
    return d;
  };
  const [hx, hy, hz] = head;
  const skin = (p) => {
    let d = oval(p, [hx, hy + 0.01, hz], [0.080, 0.103, 0.094]);
    d = smin(d, oval(p, [hx, hy - 0.052, hz + 0.028], [0.060, 0.052, 0.062]), 0.025); // jaw and chin
    d = smin(d, cone(p, [hx, hy + 0.022, hz + 0.088], 0.012, [hx, hy - 0.022, hz + 0.112], 0.015), 0.012); // the nose
    d = smin(d, cone(p, [hx - 0.045, hy + 0.035, hz + 0.075], 0.016, [hx + 0.045, hy + 0.035, hz + 0.075], 0.016), 0.015); // the brow
    for (const k of [-1, 1]) { d = Math.min(d, oval(p, [hx + k * 0.082, hy - 0.005, hz], [0.014, 0.028, 0.02])); d = Math.max(d, -oval(p, [hx + k * 0.031, hy + 0.012, hz + 0.092], [0.02, 0.012, 0.018])); }
    return smin(d, cone(p, neck, 0.05, [hx, hy - 0.05, hz - 0.01], 0.047), 0.015);
  };
  const faceCut = (p) => oval(p, [hx, hy - 0.035, hz + 0.105], [0.09, 0.105, 0.085]);
  const hair = {
    hair: (p) => Math.max(smin(oval(p, [hx, hy + 0.028, hz - 0.012], [0.096, 0.108, 0.108]), oval(p, [hx, hy - 0.035, hz - 0.05], [0.082, 0.07, 0.062]), 0.03), -faceCut(p)),
    cap: (p) => Math.min(Math.max(oval(p, [hx, hy + 0.015, hz - 0.015], [0.092, 0.104, 0.104]), -faceCut(p)), oval(p, [hx, hy + 0.092, hz + 0.005], [0.115, 0.045, 0.128])),
    coif: (p) => Math.max(smin(oval(p, [hx, hy + 0.012, hz - 0.012], [0.105, 0.128, 0.112]), cone(p, [hx, hy - 0.03, hz - 0.06], 0.07, [hx, hy - 0.2, hz - 0.11], 0.05), 0.05), -oval(p, [hx, hy - 0.015, hz + 0.1], [0.082, 0.108, 0.09])),
    bald: (p) => Math.max(oval(p, [hx, hy - 0.01, hz - 0.022], [0.093, 0.062, 0.095]), -faceCut(p)),
  }[o.head];
  const list = [[PART.cloak, trunk], [PART.tunic, arms], [PART.skin, hands], [PART.skin, skin], [PART.hair, hair]];
  if (o.beard) list.push([PART.hair, (p) => Math.max(oval(p, [hx, hy - 0.066, hz + 0.045], [0.062, 0.062, 0.055]), -oval(p, [hx, hy - 0.04, hz + 0.11], [0.035, 0.012, 0.03]))]);
  // a collar or the open neck of a shirt
  list.push([PART.leather, (p) => Math.max(cone(p, [0, neck[1] - 0.075, neck[2] - 0.025], 0.098, [0, neck[1] - 0.02, neck[2] - 0.01], 0.064), Math.abs(p[1] - (neck[1] - 0.04)) - 0.022)]);
  if (o.mug !== undefined) {
    const h = o.hands[o.mug], m = [h[0] + (o.mug ? -0.01 : 0.01), h[1] + 0.02, h[2] + 0.045];
    list.push([PART.pewter, (p) => Math.min(cone(p, [m[0], m[1] - 0.052, m[2]], 0.04, [m[0], m[1] + 0.062, m[2]], 0.037), Math.max(Math.abs(Math.hypot(p[1] - m[1], p[2] - m[2] - 0.042) - 0.032) - 0.009, Math.abs(p[0] - m[0]) - 0.009))]);
  }
  return Object.assign(figure(list), { lo: [-0.46, 0.44, -0.36], hi: [0.46, 1.50 + up, 0.66], cell: 0.0168, neck: neck[1] });
}

/* Surface nets over the field in a box, with the normal and the shade of each point. */
function nets({ field, part, lo, hi, cell }) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1);
  const at = (x, y, z) => x + n[0] * (y + n[1] * z), pos = (x, y, z) => [lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell];
  const val = new Float32Array(n[0] * n[1] * n[2]);
  const B = 4, far = cell * B * 1.1; // blocks that the surface is nowhere near are only marked in or out
  for (let bz = 0; bz < n[2]; bz += B) for (let by = 0; by < n[1]; by += B) for (let bx = 0; bx < n[0]; bx += B) {
    const mid = field(pos(bx + 1.5, by + 1.5, bz + 1.5));
    for (let z = bz; z < Math.min(bz + B, n[2]); z++) for (let y = by; y < Math.min(by + B, n[1]); y++) for (let x = bx; x < Math.min(bx + B, n[0]); x++) val[at(x, y, z)] = Math.abs(mid) > far ? Math.sign(mid) : field(pos(x, y, z));
  }
  const vid = new Int32Array(val.length).fill(-1), P = [], N = [], K = [], AO = [], F = [];
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const v = []; let inside = 0;
    for (let i = 0; i < 8; i++) { v.push(val[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))]); if (v[i] < 0) inside++; }
    if (!inside || inside === 8) continue;
    const sum = [0, 0, 0]; let m = 0;
    for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) {
      if (i & bit) continue; const j = i | bit; if ((v[i] < 0) === (v[j] < 0)) continue;
      const t = v[i] / (v[i] - v[j]); m++;
      for (let k = 0; k < 3; k++) sum[k] += ((i >> k) & 1) + t * (((j >> k) & 1) - ((i >> k) & 1));
    }
    const p = pos(x + sum[0] / m, y + sum[1] / m, z + sum[2] / m), e = 0.004;
    const nn = norm([0, 1, 2].map((i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return field(a) - field(b); }));
    let open = 0; for (const [d, w] of [[0.025, 0.4], [0.07, 0.35], [0.16, 0.25]]) open += w * Math.min(1, Math.max(0, field([p[0] + nn[0] * d, p[1] + nn[1] * d, p[2] + nn[2] * d]) / d));
    vid[at(x, y, z)] = P.length; P.push(p); N.push(nn); K.push(part(p)); AO.push(0.2 + 0.8 * open);
  }
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) for (let a = 0; a < 3; a++) {
    const d = axes[a], v0 = val[at(x, y, z)], v1 = val[at(x + d[0], y + d[1], z + d[2])];
    if ((v0 < 0) === (v1 < 0)) continue;
    const u = axes[(a + 1) % 3], w = axes[(a + 2) % 3];
    const q = [[1, 1], [0, 1], [0, 0], [1, 0]].map(([i, j]) => vid[at(x - u[0] * i - w[0] * j, y - u[1] * i - w[1] * j, z - u[2] * i - w[2] * j)]);
    if (q.some((i) => i < 0)) continue;
    if (v0 >= 0) q.reverse();
    F.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  return { P, N, K, AO, F };
}

const WALKERS = [
  walker({ stoop: 0.05, step: 0.17, hem: 0.42, flare: 0.38, broad: 1.12, arms: 1.0, seed: 1 }),           // a tall man in a long cloak
  walker({ stoop: 0.09, step: 0.06, hem: 0.38, flare: 0.33, broad: 0.92, arms: 0.3, seed: 2 }),           // a narrow figure, the cloak to the ankles
  walker({ stoop: 0.18, step: 0.11, hem: 0.45, flare: 0.34, broad: 1.0, arms: 0.6, seed: 3, staff: true }), // old, with a staff
  walker({ stoop: 0.14, step: 0.20, hem: 0.55, flare: 0.31, broad: 1.05, arms: 1.0, seed: 4, bundle: true }), // a porter, legs showing
  walker({ stoop: 0.06, step: 0.13, hem: 0.50, flare: 0.33, broad: 1.14, arms: 0.8, seed: 5, hood: false }), // bare-headed, a short coat
];
const T = 0.75; // the table top
const DRINKERS = [
  drinker({ lean: 0.2, hands: [[-0.15, T, 0.42], [0.13, T + 0.03, 0.43]], mug: 1, head: 'hair', beard: true, broad: 1.06 }),  // leaning in over the table
  drinker({ stand: true, lean: 0.07, hands: [[-0.3, 0.9, 0.22], [0.2, 1.08, 0.36]], head: 'hair', broad: 1.14, beard: true }), // standing, holding forth
  drinker({ lean: 0.02, hands: [[-0.2, T + 0.02, 0.36], [0.05, 1.1, 0.19]], mug: 1, head: 'cap' }),                            // drinking
  drinker({ lean: 0.1, hands: [[-0.1, T + 0.01, 0.37], [0.11, T + 0.01, 0.38]], head: 'coif', broad: 0.9 }),                   // a woman in a kerchief
  drinker({ stand: true, lean: 0.02, hands: [[-0.28, 0.98, 0.14], [0.27, 1.35, 0.3]], mug: 0, head: 'bald', broad: 1.08 }),     // the host
];

function pack(f) {
  const m = nets(f), n = m.P.length;
  if (n > 65535) throw new Error('too many points for 16 bits: ' + n);
  const p = new Int16Array(n * 3), no = new Int8Array(n * 3), k = new Uint8Array(n * 2);
  m.P.forEach((q, i) => { for (let a = 0; a < 3; a++) { p[i * 3 + a] = Math.round(q[a] * 1000); no[i * 3 + a] = Math.round(m.N[i][a] * 127); } k[i * 2] = m.K[i]; k[i * 2 + 1] = Math.round(m.AO[i] * 255); });
  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  return { neck: +f.neck.toFixed(3), points: n, p: b64(p), n: b64(no), k: b64(k), i: b64(new Uint16Array(m.F)) };
}
const data = { walkers: WALKERS.map(pack), drinkers: DRINKERS.map(pack) };
const file = path.join(__dirname, '..', 'js', 'street_folk.js');
fs.writeFileSync(file, '/* AUTO-GENERATED by tools/street_bake.js: do not edit by hand. The people of the lane. */\nwindow.LOOK.folkData = ' + JSON.stringify(data) + ';\n');
console.log('walkers', data.walkers.map((w) => w.points).join(' '), '| drinkers', data.drinkers.map((w) => w.points).join(' '), '|', (fs.statSync(file).size / 1024).toFixed(0), 'KB');
