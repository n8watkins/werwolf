/* The detailed wolf: a distance field of limbs, muscles, bones and sinews, as fine as one cares to sample it.
 * tools/wolf_bake.js samples it into the drawn mesh and bakes what the mesh cannot hold into pictures.
 * Every limb, the trunk, neck and head is first a form with measured sections (loft): that is his outline, and
 * tools/wolf_measure.js holds it against the picture. The muscles lie on it as long low bands that rise a few
 * millimetres and run out into tendons, so none of them can stand out as a ball.
 * Model space: x right, y up, forward is -z. The bind pose is half way between the two postures, and the
 * hands and feet are bound exactly as they are when planted, so they are sculpted as they stand on the stones. */
'use strict';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => add(a, mul(sub(b, a), t));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* right, up, forward -> model space */
const F = (r, u, f) => [r, u, -f];

// ---- The skeleton in the bind pose ------------------------------------------------------------------
/* Metres. Upright he is 2 m to the crest: hips at 1.08, shoulders at 1.60, the head an eighth of him. */
const SPINE = 0.645, SHOULDER = 0.520, UPPER = 0.455, FORE = 0.460, HAND = 0.16, FINGER = 0.19, THIGH = 0.455, SHIN = 0.450, FOOT = 0.25, TOE = 0.15, NECK = 0.19;
const spine = norm(F(0, 0.79, 0.61)), frontT = norm(F(0, -0.61, 0.79)), backT = mul(frontT, -1);
const pelvis = F(0, 0.925, -0.25);
/* A point of the trunk: metres right of the middle, along the spine from the hips, out of the chest. */
const T = (side, s, out) => add(add(pelvis, [side, 0, 0]), add(mul(spine, s), mul(frontT, out)));
const J = { pelvis, waist: T(0, 0.20, 0), chest: T(0, 0.40, 0), neck: T(0, SPINE, 0) };
J.head = add(J.neck, mul(norm(F(0, 0.15, 0.99)), NECK));
/* The head is sculpted in its own measures and grown about its joint by GROW (across, up, along: broader and
 * higher, no longer); h(right, up, forward) is a place on it. HEAD is for what is as thick one way as the other. */
const HEAD = 1.12, GROW = [1.12, 1.12, 1.0], h = (r, u, f) => add(J.head, F(r * GROW[0], u * GROW[1], f * GROW[2]));
Object.assign(J, { headTip: h(0, -0.008, 0.20), jaw: h(0, -0.046, 0.012), jawTip: h(0, -0.085, 0.165) });
const EAR = [[0.064, 0.058, -0.046], [0.124, 0.118, -0.118]]; // root and tip, short and half laid back
for (const [s, e] of [['L', -1], ['R', 1]]) {
  const shoulder = T(e * 0.240, SHOULDER, -0.005), elbow = add(shoulder, mul(norm(F(e * 0.24, -1, -0.08)), UPPER)), wrist = add(elbow, mul(norm(F(e * 0.10, -1, 0.30)), FORE));
  const knuckle = add(wrist, mul(norm(F(e * 0.08, -0.45, 0.89)), HAND));
  const hip = add(pelvis, F(e * 0.090, -0.005, 0)), knee = add(hip, mul(norm(F(e * 0.14, -0.96, 0.24)), THIGH)); // bent half as far as when he crouches, or the seat folds when he stands
  // the foot stands on the ground, as far back as the shin reaches
  const up = norm(F(e * 0.02, 0.74, -0.67)), r = 0.195, u = 0.052 + up[1] * FOOT, back = Math.sqrt(SHIN * SHIN - (knee[1] - u) ** 2 - (r - Math.abs(knee[0])) ** 2);
  const hock = [e * r, u, knee[2] + back], ball = sub(hock, mul(up, FOOT));
  Object.assign(J, {
    ['ear' + s]: h(e * EAR[0][0], EAR[0][1], EAR[0][2]), ['earTip' + s]: h(e * EAR[1][0], EAR[1][1], EAR[1][2]),
    ['shoulder' + s]: shoulder, ['elbow' + s]: elbow, ['wrist' + s]: wrist, ['knuckle' + s]: knuckle, ['tip' + s]: add(knuckle, mul(norm(F(e * 0.10, -0.56, 0.82)), FINGER)),
    ['hip' + s]: hip, ['knee' + s]: knee, ['hock' + s]: hock, ['ball' + s]: ball, ['toe' + s]: add(ball, mul(norm(F(e * 0.06, -0.19, 1)), TOE)),
  });
}
/* name, from, to, the direction its own z axis leans to (fixes the twist) */
const BONES = [
  ['pelvis', 'pelvis', 'waist', F(0, 0, -1)], ['spine', 'waist', 'chest', F(0, 0, -1)], ['chest', 'chest', 'neck', F(0, 0, -1)], ['neck', 'neck', 'head', F(0, 1, 0)],
  ['head', 'head', 'headTip', F(0, 1, 0)], ['jaw', 'jaw', 'jawTip', F(0, 1, 0)], ['earL', 'earL', 'earTipL', F(0, 0, 1)], ['earR', 'earR', 'earTipR', F(0, 0, 1)],
];
for (const s of ['L', 'R']) BONES.push(['clav' + s, 'chest', 'shoulder' + s, F(0, 1, 0)], ['upper' + s, 'shoulder' + s, 'elbow' + s, F(0, 0, -1)], ['fore' + s, 'elbow' + s, 'wrist' + s, F(0, 0, -1)], ['hand' + s, 'wrist' + s, 'knuckle' + s, F(0, 1, 1)], ['finger' + s, 'knuckle' + s, 'tip' + s, F(0, 1, 1)]);
for (const s of ['L', 'R']) BONES.push(['thigh' + s, 'hip' + s, 'knee' + s, F(0, 0, 1)], ['shin' + s, 'knee' + s, 'hock' + s, F(0, 0, 1)], ['foot' + s, 'hock' + s, 'ball' + s, F(0, 1, 0)], ['toe' + s, 'ball' + s, 'toe' + s, F(0, 1, 0)]);
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i]));

// ---- Primitives -------------------------------------------------------------------------------------
/* A sculpture is a list of groups. Inside a group forms melt by their own small radius k, which is what
 * leaves a valley between two muscles; groups melt into each other by the group's radius. */
function Sculpt() {
  const groups = [];
  let g = null;
  const S = {
    groups,
    group(name, join) { g = { name, join, prims: [] }; groups.push(g); return g; },
    push(p) { p.lo = p.lo.map((v) => v - p.k); p.hi = p.hi.map((v) => v + p.k); g.prims.push(p); return p; },
  };
  /* The exact distance to a round cone (a ball of radius r1 at a swept to one of r2 at b). */
  function roundCone(ax, ay, az, bx, by, bz, r1, r2) {
    const x = bx - ax, y = by - ay, z = bz - az, l2 = x * x + y * y + z * z || 1e-12, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, sr = Math.sign(rr) * rr * rr;
    if (a2 <= 0) { const big = r1 > r2, cx = big ? ax : bx, cy = big ? ay : by, cz = big ? az : bz, r = Math.max(r1, r2); return (px, py, pz) => Math.sqrt((px - cx) ** 2 + (py - cy) ** 2 + (pz - cz) ** 2) - r; }
    return (px, py, pz) => {
      const qx = px - ax, qy = py - ay, qz = pz - az, t = qx * x + qy * y + qz * z, u = t - l2;
      const wx = qx * l2 - x * t, wy = qy * l2 - y * t, wz = qz * l2 - z * t, x2 = wx * wx + wy * wy + wz * wz, y2 = t * t * l2, z2 = u * u * l2, k = sr * x2;
      if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
    };
  }
  /* Space stretched along q, so that what is round there comes out flattened here to `sq` of its width. */
  const flatten = (q, sq) => { const n = norm(q), k = 1 / sq - 1; return (p) => add(p, mul(n, dot(p, n) * k)); };
  /* A form turned from measured sections along a line. ax: { o: where t is 0, v: from there to t = 1, x: its
   * sideways axis, y: its front }. st: rows of [t, half width, front, back, shift sideways, shift to the front]
   * in metres, joined by a curve without overshoot. o: { e: 2 oval, more is squarer; caps: [m, m] how far the
   * ends round out; bones: [[name, from t, to t], ...] when more than one bone carries it }.
   * Returns at(t, degrees, lift): the point of its surface that way (0 outward, 90 the front, -90 the back). */
  S.loft = (bone, ax, st, k, o) => {
    o = o || {};
    const L = len(ax.v), d = mul(ax.v, 1 / L), X = ax.x, Y = ax.y, e = o.e || 2.2, N = 256, first = st[0][0], last = st[st.length - 1][0], tab = new Float64Array((N + 1) * 5);
    for (let c = 0; c < 5; c++) {
      const x = st.map((r) => r[0]), y = st.map((r) => r[c + 1] || 0), n = x.length, s = [], m = [];
      for (let i = 0; i + 1 < n; i++) s.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
      for (let i = 0; i < n; i++) m.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]));
      for (let i = 0, j = 0; i <= N; i++) {
        const t = first + ((last - first) * i) / N; while (j < n - 2 && t > x[j + 1]) j++;
        const h = x[j + 1] - x[j], u = (t - x[j]) / h, u2 = u * u, u3 = u2 * u;
        tab[i * 5 + c] = (2 * u3 - 3 * u2 + 1) * y[j] + (u3 - 2 * u2 + u) * h * m[j] + (3 * u2 - 2 * u3) * y[j + 1] + (u3 - u2) * h * m[j + 1];
      }
    }
    const row = (t, c) => { const u = clamp((t - first) / (last - first), 0, 1) * N, i = Math.min(u | 0, N - 1), f = u - i; return tab[i * 5 + c] * (1 - f) + tab[i * 5 + 5 + c] * f; };
    const end = (t) => 0.8 * Math.min(row(t, 0), row(t, 1), row(t, 2)), c0 = o.caps ? o.caps[0] : end(first), c1 = o.caps ? o.caps[1] : end(last);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i <= N; i++) {
      const t = first + ((last - first) * i) / N, c = add(add(ax.o, mul(ax.v, t)), add(mul(X, row(t, 3)), mul(Y, row(t, 4)))), r = Math.max(row(t, 0), row(t, 1), row(t, 2), i === 0 ? c0 : 0, i === N ? c1 : 0);
      for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], c[j] - r); hi[j] = Math.max(hi[j], c[j] + r); }
    }
    const p = S.push({ bone: B[bone], k, sub: !!o.sub, lo, hi, d(x, y, z) {
      const qx = x - ax.o[0], qy = y - ax.o[1], qz = z - ax.o[2], t = (qx * d[0] + qy * d[1] + qz * d[2]) / L;
      const u = clamp((t - first) / (last - first), 0, 1) * N, i = Math.min(u | 0, N - 1), f = u - i, j = i * 5, g1 = 1 - f;
      const a = tab[j] * g1 + tab[j + 5] * f, px = qx * X[0] + qy * X[1] + qz * X[2] - (tab[j + 3] * g1 + tab[j + 8] * f), py = qx * Y[0] + qy * Y[1] + qz * Y[2] - (tab[j + 4] * g1 + tab[j + 9] * f);
      const R = py > 0 ? tab[j + 1] * g1 + tab[j + 6] * f : tab[j + 2] * g1 + tab[j + 7] * f, c = t < first ? c0 : c1, w = t < first ? (first - t) * L : t > last ? (t - last) * L : 0;
      const A = Math.abs(px) / a, V = Math.abs(py) / R, W = w / c, s = Math.pow(A, e) + Math.pow(V, e) + (W > 0 ? Math.pow(W, e) : 0);
      if (s < 1e-6) return -Math.min(a, R);
      const m = Math.pow(s, (e - 1) / e), ga = Math.pow(A, e - 1) / a, gv = Math.pow(V, e - 1) / R, gw = W > 0 ? Math.pow(W, e - 1) / c : 0;
      return ((Math.pow(s, 1 / e) - 1) * m) / Math.sqrt(ga * ga + gv * gv + gw * gw);
    } });
    const bones = (x, y, z) => { const t = dot(sub([x, y, z], ax.o), d) / L; return o.bones.map(([n, a, b]) => [B[n], Math.max(0, a - t, t - b) * L * 0.25]); };
    if (o.bones) p.bones = bones;
    const at = (t, deg, lift) => {
      const co = Math.cos((deg * Math.PI) / 180), si = Math.sin((deg * Math.PI) / 180), a = row(t, 0), R = si > 0 ? row(t, 1) : row(t, 2), q = 2 / e;
      const px = a * Math.sign(co) * Math.pow(Math.abs(co), q), py = R * Math.sign(si) * Math.pow(Math.abs(si), q), n = norm([co / a, si / R, 0]);
      return add(add(ax.o, mul(ax.v, t)), add(mul(X, px + row(t, 3) + n[0] * (lift || 0)), mul(Y, py + row(t, 4) + n[1] * (lift || 0))));
    };
    at.bones = bones;
    return at;
  };
  /* A muscle lying on a loft: `path` is points [t, degrees] of its surface, r half its width, h how far its belly
   * stands out (its ends dive under). o: { sq: thickness as a share of the width, peak: where the belly is, ends:
   * width left at the ends, he: how the ends stand } */
  S.band = (bone, at, path, r, h, k, o) => {
    o = o || {};
    const n = 18, P = [], R = [], sq = o.sq || 0.5, peak = o.peak || 0.45, ends = o.ends === undefined ? 0.3 : o.ends, he = o.he === undefined ? -0.004 : o.he;
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = u * (path.length - 1), j = Math.min(Math.floor(x), path.length - 2), p = [Math.max(j - 1, 0), j, j + 1, Math.min(j + 2, path.length - 1)].map((q) => path[q]);
      const t = cr(p[0][0], p[1][0], p[2][0], p[3][0], x - j), deg = cr(p[0][1], p[1][1], p[2][1], p[3][1], x - j);
      const w = Math.pow(Math.sin(Math.PI * (u < peak ? (u / peak) * 0.5 : 0.5 + ((u - peak) / (1 - peak)) * 0.5)), 0.8), rr = r * (ends + (1 - ends) * w);
      P.push(at(t, deg, he + (h - he) * w - rr * sq)); R.push(rr);
    }
    const m = Math.round(peak * n), x = peak * (path.length - 1), j = Math.min(Math.floor(x), path.length - 2), t = path[j][0] + (path[j + 1][0] - path[j][0]) * (x - j), deg = path[j][1] + (path[j + 1][1] - path[j][1]) * (x - j);
    return chain(bone, P, R, k, { flat: sub(at(t, deg, 0.01), at(t, deg, 0)), sq, sub: o.sub, m });
  };
  /* A round cone from a to b. o: { q: direction flattened, sq: to how much of it, sub: cut away } */
  S.cone = (bone, a, ra, b, rb, k, o) => {
    o = o || {};
    return chain(bone, [a, b], [ra, rb], k, o.q ? { sub: o.sub, flat: o.q, sq: o.sq } : o);
  };
  /* An ellipsoid at c, radii [across, along, deep], with `along` turned to axis. */
  S.blob = (bone, c, r, axis, k, o) => {
    o = o || {};
    const y = norm(axis || [0, 1, 0]); let x = cross(y, [0, 0, 1]); if (len(x) < 0.2) x = cross(y, [0, 1, 0]); x = norm(x); if (x[0] < 0) x = mul(x, -1); const z = norm(cross(x, y));
    const R = Math.max(...r), i0 = 1 / r[0], i1 = 1 / r[1], i2 = 1 / r[2], mr = Math.min(...r);
    return S.push({ bone: B[bone], k, sub: !!o.sub, lo: [0, 1, 2].map((i) => c[i] - R), hi: [0, 1, 2].map((i) => c[i] + R), d(px, py, pz) {
      const vx = px - c[0], vy = py - c[1], vz = pz - c[2];
      const a = (vx * x[0] + vy * x[1] + vz * x[2]) * i0, b = (vx * y[0] + vy * y[1] + vz * y[2]) * i1, d = (vx * z[0] + vy * z[1] + vz * z[2]) * i2;
      const k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.sqrt(a * a * i0 * i0 + b * b * i1 * i1 + d * d * i2 * i2);
      return k1 < 1e-9 ? -mr : (k0 * (k0 - 1)) / k1;
    } });
  };
  /* A curve through points with a radius at each (a tendon, a lip, a brow, a vein or, with sub, a groove). */
  S.cord = (bone, pts, radii, k, o) => {
    o = o || {};
    const n = 10, P = [], R = [];
    // Catmull-Rom through the points, so that a bent cord has no corner
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * (pts.length - 1), j = Math.min(Math.floor(u), pts.length - 2), t = u - j;
      const p0 = pts[Math.max(j - 1, 0)], p1 = pts[j], p2 = pts[j + 1], p3 = pts[Math.min(j + 2, pts.length - 1)];
      P.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)));
      const rj = typeof radii === 'number' ? radii : radii[j] + (radii[j + 1] - radii[j]) * t; R.push(rj);
    }
    return chain(bone, P, R, k, o);
  };
  /* A muscle between two forms: a spindle from a through m to b, thickest at `peak`, `r` there; flattened toward
   * `flat` to `sq` of it. ends is how thick it still is where it becomes tendon, as a share of r. */
  S.muscle = (bone, a, m, b, r, k, o) => {
    o = o || {};
    const n = 18, P = [], R = [], peak = o.peak || 0.42, ends = o.ends === undefined ? 0.28 : o.ends;
    const c = [0, 1, 2].map((i) => 2 * m[i] - (a[i] + b[i]) / 2); // the curve passes through m half way
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = 1 - t;
      P.push([0, 1, 2].map((j) => s * s * a[j] + 2 * s * t * c[j] + t * t * b[j]));
      const u = t < peak ? (t / peak) * 0.5 : 0.5 + ((t - peak) / (1 - peak)) * 0.5;
      R.push(r * (ends + (1 - ends) * Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), 0.75)));
    }
    return chain(bone, P, R, k, o);
  };
  function chain(bone, P, R, k, o) {
    const sq = o.flat ? o.sq || 1 : 1, warp = o.flat ? flatten(o.flat, sq) : null, ms = Math.min(1, sq), rmax = Math.max(...R) * Math.max(1, sq);
    const W = warp ? P.map(warp) : P, m = P.length;
    const n = o.flat ? norm(o.flat) : null, stretch = 1 / sq - 1, box = { bone: B[bone], k, sub: !!o.sub, lo: [0, 1, 2].map((i) => Math.min(...P.map((p) => p[i])) - rmax), hi: [0, 1, 2].map((i) => Math.max(...P.map((p) => p[i])) + rmax) };
    if (m === 2) {
      const cone = roundCone(...W[0], ...W[1], R[0], R[1]);
      return S.push(Object.assign(box, { d(x, y, z) { if (n) { const c = (x * n[0] + y * n[1] + z * n[2]) * stretch; x += n[0] * c; y += n[1] * c; z += n[2] * c; } return cone(x, y, z) * ms; } }));
    }
    /* The nearest place on a smooth curve through the points, found on the straight pieces and drawn onto the curve
     * in two steps: a chain of straight cones would show its joints as ribs on a broad flat muscle. */
    const C = Float64Array.from(W.flatMap((p, i) => [p[0], p[1], p[2], R[i]])), l2 = W.slice(1).map((p, i) => dot(sub(p, W[i]), sub(p, W[i])) || 1e-12);
    return S.push(Object.assign(box, { d(x, y, z) {
      if (n) { const c = (x * n[0] + y * n[1] + z * n[2]) * stretch; x += n[0] * c; y += n[1] * c; z += n[2] * c; }
      let u = 0, near = 1e9;
      for (let i = 0, j = 0; i + 1 < m; i++, j += 4) {
        const ax = C[j], ay = C[j + 1], az = C[j + 2], dx = C[j + 4] - ax, dy = C[j + 5] - ay, dz = C[j + 6] - az, qx = x - ax, qy = y - ay, qz = z - az;
        let t = (qx * dx + qy * dy + qz * dz) / l2[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dr = C[j + 7] - C[j + 3], ex = qx - dx * t, ey = qy - dy * t, ez = qz - dz * t, off = Math.sqrt(ex * ex + ey * ey + ez * ez);
        t += (off * dr) / l2[i]; t = t < 0 ? 0 : t > 1 ? 1 : t; // the surface lies nearer where the muscle is thicker
        const gx = qx - dx * t, gy = qy - dy * t, gz = qz - dz * t, d = Math.sqrt(gx * gx + gy * gy + gz * gz) - C[j + 3] - dr * t; if (d < near) { near = d; u = i + t; }
      }
      let ex = 0, ey = 0, ez = 0, r = 0;
      for (let step = 0; step < 5; step++) {
        const i = Math.min(u | 0, m - 2), t = u - i, a = (i ? i - 1 : 0) * 4, b = i * 4, c = b + 4, d = Math.min(i + 2, m - 1) * 4, t2 = t * t, t3 = t2 * t;
        const wa = -0.5 * t + t2 - 0.5 * t3, wb = 1 - 2.5 * t2 + 1.5 * t3, wc = 0.5 * t + 2 * t2 - 1.5 * t3, wd = -0.5 * t2 + 0.5 * t3;
        ex = C[a] * wa + C[b] * wb + C[c] * wc + C[d] * wd - x; ey = C[a + 1] * wa + C[b + 1] * wb + C[c + 1] * wc + C[d + 1] * wd - y; ez = C[a + 2] * wa + C[b + 2] * wb + C[c + 2] * wc + C[d + 2] * wd - z;
        r = C[a + 3] * wa + C[b + 3] * wb + C[c + 3] * wc + C[d + 3] * wd;
        if (step === 4) break;
        const ua = 2 - 3 * t, ub = 9 * t - 5, uc = 4 - 9 * t, ud = 3 * t - 1, bend = ex * (C[a] * ua + C[b] * ub + C[c] * uc + C[d] * ud) + ey * (C[a + 1] * ua + C[b + 1] * ub + C[c + 1] * uc + C[d + 1] * ud) + ez * (C[a + 2] * ua + C[b + 2] * ub + C[c + 2] * uc + C[d + 2] * ud);
        const va = -0.5 + 2 * t - 1.5 * t2, vb = -5 * t + 4.5 * t2, vc = 0.5 + 4 * t - 4.5 * t2, vd = -t + 1.5 * t2;
        const vx = C[a] * va + C[b] * vb + C[c] * vc + C[d] * vd, vy = C[a + 1] * va + C[b + 1] * vb + C[c + 1] * vc + C[d + 1] * vd, vz = C[a + 2] * va + C[b + 2] * vb + C[c + 2] * vc + C[d + 2] * vd;
        const v2 = vx * vx + vy * vy + vz * vz + 1e-12, away = Math.sqrt(ex * ex + ey * ey + ez * ez), dr = C[a + 3] * va + C[b + 3] * vb + C[c + 3] * vc + C[d + 3] * vd;
        u = clamp(u + clamp((away * dr - ex * vx - ey * vy - ez * vz) / Math.max(v2 + bend, v2 * 0.4), -0.5, 0.5), 0, m - 1);
      }
      return (Math.sqrt(ex * ex + ey * ey + ez * ez) - r) * ms;
    } }));
  }
  /* The forms of the current group, grown about a point by [x, y, z]. */
  S.grow = (o, by) => {
    const [ox, oy, oz] = o, [bx, by_, bz] = by, m = Math.min(...by), a = Math.cbrt(bx * by_ * bz);
    g.join *= a;
    for (const p of g.prims) { const d = p.d; p.d = (x, y, z) => m * d(ox + (x - ox) / bx, oy + (y - oy) / by_, oz + (z - oz) / bz); p.k *= m; p.lo = p.lo.map((v, i) => o[i] + (v - o[i]) * by[i]); p.hi = p.hi.map((v, i) => o[i] + (v - o[i]) * by[i]); }
  };
  /* The forms of the current group that hang on one of `names` belong to several bones instead: which(x, y, z)
   * gives [[bone, how far off its stretch], ...]. */
  S.carry = (names, which) => { for (const p of g.prims) if (names.includes(BONES[p.bone][0])) p.bones = which; };
  /* Two bones that meet at `at`, the skin parted square to the bend. */
  S.bend = (a, da, b, db, at) => { const n = norm(add(norm(da), norm(db))); S.carry([a, b], (x, y, z) => { const t = (x - at[0]) * n[0] + (y - at[1]) * n[1] + (z - at[2]) * n[2]; return [[B[a], Math.max(0, t) * 0.25], [B[b], Math.max(0, -t) * 0.25]]; }); };
  return S;
}

// ---- The animal -------------------------------------------------------------------------------------
/* The two axes square to a limb's line: out from the body, and to the front. */
function square(d, e) { const o = norm(sub([e, 0, 0], mul(d, d[0] * e))); let f = norm(cross(d, o)); if (f[2] > 0) f = mul(f, -1); return [o, f]; }

function trunk(S) {
  S.group('trunk', 0);
  // t is metres up the spine from the hips. A deep broad cage, a clear V into a drawn-in waist, lean hips.
  const body = (e) => ({ o: pelvis, v: spine, x: [e, 0, 0], y: frontT });
  const SECTIONS = [
    [-0.020, 0.146, 0.106, 0.056], [0.000, 0.157, 0.111, 0.059], [0.060, 0.193, 0.128, 0.077], [0.120, 0.202, 0.128, 0.092],
    [0.180, 0.211, 0.122, 0.098], [0.270, 0.223, 0.138, 0.120], [0.360, 0.249, 0.160, 0.142], [0.440, 0.262, 0.172, 0.156], [0.520, 0.250, 0.150, 0.164], [0.590, 0.198, 0.092, 0.152], [0.650, 0.128, 0.050, 0.120],
  ];
  const carried = { bones: [['pelvis', -1, 0.12], ['spine', 0.12, 0.32], ['chest', 0.32, 1]], caps: [0.066, 0.05] };
  let at = S.loft('chest', body(1), SECTIONS, 0.03, carried);
  const rumps = {}, mirror = (e) => (t, deg, lift) => { const p = at(t, deg, lift); return e > 0 ? p : [-p[0], p[1], p[2]]; };
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', on = mirror(e), Sh = J['shoulder' + s], hip = J['hip' + s], X = (v) => v * e;
    const arm = (t, out, fw) => { const d = norm(sub(J['elbow' + s], Sh)), [o, f] = square(d, e); return add(mix(Sh, J['elbow' + s], t), add(mul(o, out), mul(f, fw))); };
    // trapezius: from the skull's base out to the point of the shoulder, and down as a kite to the middle of the back
    S.muscle('clav' + s, T(X(0.030), 0.690, -0.055), T(X(0.105), 0.618, -0.080), T(X(0.190), 0.562, -0.058), 0.060, 0.028, { flat: add(backT, mul(spine, 0.8)), sq: 0.70, ends: 0.45 });
    S.band('chest', on, [[0.60, -60], [0.48, -72], [0.30, -86]], 0.060, 0.008, 0.020, { sq: 0.34, peak: 0.35, ends: 0.3 });
    // the blade of the shoulder and the muscles that fill it, running out to the arm
    S.muscle('chest', on(0.43, -70, -0.022), on(0.49, -48, -0.012), arm(0.06, -0.02, -0.050), 0.068, 0.036, { flat: backT, sq: 0.40, ends: 0.40, peak: 0.55 });
    S.muscle('chest', on(0.34, -56, -0.028), on(0.41, -32, -0.010), arm(0.18, -0.02, -0.050), 0.058, 0.036, { flat: add(backT, [e * 0.8, 0, 0]), sq: 0.46, ends: 0.40, peak: 0.55 });
    // lats: the broad wing from the armpit down to the small of the back, the outer line of the V
    S.muscle('chest', arm(0.18, -0.045, -0.030), on(0.370, -16, -0.014), on(0.18, -40, -0.046), 0.086, 0.050, { flat: [e, 0, 0.8], sq: 0.36, peak: 0.36, ends: 0.30 });
    // chest: two hard slabs from the breastbone to the arm, the lower edge clear
    S.muscle('chest', on(0.500, 84, -0.026), on(0.510, 54, 0.000), arm(0.12, -0.020, 0.062), 0.064, 0.024, { flat: frontT, sq: 0.44, ends: 0.55, peak: 0.5 });
    S.muscle('chest', on(0.425, 83, -0.022), on(0.428, 57, 0.004), arm(0.20, -0.025, 0.060), 0.068, 0.016, { flat: frontT, sq: 0.46, ends: 0.50, peak: 0.42 });
    // the saw of small muscles over the ribs, and the ribs under them, faint
    for (let i = 0; i < 4; i++) S.band(i < 2 ? 'chest' : 'spine', on, [[0.405 - i * 0.042, 2], [0.385 - i * 0.042, 26], [0.362 - i * 0.040, 46]], 0.021, 0.005, 0.018, { sq: 0.5, ends: 0.3 });
    // flank: the slanting muscle from the ribs to the hip bone; the line of the groin under it
    S.band('spine', on, [[0.300, 22], [0.200, 14], [0.085, 28]], 0.052, 0.006, 0.020, { sq: 0.35, ends: 0.5 });
    S.band('pelvis', on, [[0.115, -20], [0.095, 14], [0.030, 48]], 0.018, 0.004, 0.018, { sq: 0.7, ends: 0.4 });
    // belly: a long flat pair with shallow steps
    S.band('spine', on, [[0.375, 79], [0.200, 79], [0.010, 82]], 0.034, 0.004, 0.012, { sq: 0.40, ends: 0.7, peak: 0.4 });
    for (let i = 0; i < 4; i++) S.blob(i < 1 ? 'pelvis' : i < 3 ? 'spine' : 'chest', on(0.128 + i * 0.062, 79.5, -0.0095), [0.037, 0.034, 0.0140], spine, 0.016);
    // the two long muscles beside the spine, with its furrow between them
    S.band('spine', on, [[0.50, -78], [0.32, -74], [0.12, -80]], 0.036, 0.006, 0.032, { sq: 0.45, ends: 0.10, peak: 0.45, he: -0.006 });
    // rump: small, flat and hard, running straight on into the thigh, which takes its lower half along
    rumps[s] = S.muscle('pelvis', on(0.080, -64, -0.040), add(hip, F(X(-0.008), -0.006, -0.040)), add(hip, F(X(0.012), -0.200, 0.020)), 0.063, 0.060, { flat: F(X(0.45), 0.25, -1), sq: 0.46, peak: 0.50, ends: 0.45 });
    // collar bone
    S.cord('chest', [T(X(0.022), 0.552, 0.070), T(X(0.11), 0.582, 0.062), T(X(0.215), 0.570, 0.030)], [0.009, 0.010, 0.012], 0.022);
  }
  // the knobs of the spine, faint
  for (let i = 2; i < 9; i++) S.blob(i < 5 ? 'spine' : 'chest', at(0.06 + i * 0.052, -90, -0.0085), [0.013, 0.031, 0.010], spine, 0.030);
  // breastbone: a furrow between the slabs
  S.cord('chest', [at(0.505, 90, 0.016), at(0.45, 90, 0.013), at(0.375, 90, 0.010)], [0.002, 0.007, 0.003], 0.030, { sub: true });
  S.carry(['pelvis', 'spine', 'chest'], at.bones); // a long muscle bends with the back it lies on
  for (const s of ['L', 'R']) { const hip = J['hip' + s], d = norm(sub(J['knee' + s], hip)); rumps[s].bones = (x, y, z) => { const t = dot(sub([x, y, z], hip), d) + 0.03; return [[B.pelvis, Math.max(0, t) * 0.25], [B['thigh' + s], Math.max(0, -t) * 0.25]]; }; }

  // neck: short and thick, running into skull and shoulders
  S.group('neck', 0.045);
  const nv = sub(J.head, J.neck), ny = norm(cross([1, 0, 0], mul(nv, 1))), up = ny[1] > 0 ? ny : mul(ny, -1);
  const neck = S.loft('neck', { o: J.neck, v: nv, x: [1, 0, 0], y: up }, [[-0.50, 0.118, 0.104, 0.108], [0.0, 0.103, 0.104, 0.118], [0.45, 0.091, 0.096, 0.114], [0.85, 0.086, 0.090, 0.102], [1.10, 0.080, 0.078, 0.082]], 0.03,
    { bones: [['chest', -2, -0.15], ['neck', -0.15, 0.85], ['head', 0.85, 2]] });
  S.band('neck', neck, [[1.05, 90], [0.4, 90], [-0.45, 90]], 0.060, 0.010, 0.030, { ends: 0.6 }); // the crest of the nape
  for (const e of [-1, 1]) {
    const on = (t, deg, lift) => neck(t, e > 0 ? deg : 180 - deg, lift);
    S.band('neck', on, [[1.0, -4], [0.35, -38], [-0.45, -74]], 0.026, 0.010, 0.014, { sq: 0.7, ends: 0.55 }); // the cord from behind the ear to the breastbone
    S.band('neck', on, [[0.95, 34], [0.3, 22], [-0.35, 14]], 0.036, 0.006, 0.020, { ends: 0.5 });
  }
  S.band('neck', neck, [[0.95, -90], [0.35, -90], [-0.2, -90]], 0.030, 0.006, 0.018, { ends: 0.6 }); // windpipe
}

/* e -1 left, 1 right. */
function arm(S, e) {
  const s = e < 0 ? 'L' : 'R', Sh = J['shoulder' + s], El = J['elbow' + s], W = J['wrist' + s];
  const d1 = norm(sub(El, Sh)), d2 = norm(sub(W, El)), [o1, f1] = square(d1, e), [o2, f2] = square(d2, e);
  const U = (t, out, fw) => add(mix(Sh, El, t), add(mul(o1, out), mul(f1, fw))), L = (t, out, fw) => add(mix(El, W, t), add(mul(o2, out), mul(f2, fw)));
  const up = 'upper' + s, fo = 'fore' + s;

  S.group('arm' + s, 0.030);
  // t runs from joint to joint
  const upper = S.loft(up, { o: Sh, v: sub(El, Sh), x: o1, y: f1 }, [[-0.05, 0.072, 0.084, 0.082], [0.14, 0.080, 0.098, 0.098], [0.32, 0.081, 0.102, 0.103], [0.52, 0.077, 0.099, 0.101], [0.72, 0.068, 0.084, 0.086], [0.90, 0.061, 0.066, 0.070], [1.02, 0.060, 0.058, 0.063]], 0.018);
  // shoulder: the deltoid caps it in three heads, broad above, drawn to a point half way down the arm
  S.blob('clav' + s, U(-0.02, -0.008, 0), [0.082, 0.092, 0.086], d1, 0.026);
  S.muscle(up, U(-0.17, -0.004, 0.0), U(0.14, 0.066, 0.002), U(0.60, 0.056, 0.010), 0.082, 0.014, { flat: o1, sq: 0.60, peak: 0.42, ends: 0.22 });
  S.muscle(up, U(-0.13, -0.042, 0.056), U(0.14, 0.024, 0.080), U(0.58, 0.058, 0.028), 0.064, 0.012, { flat: add(f1, mul(o1, 0.5)), sq: 0.58, peak: 0.42, ends: 0.25 });
  S.muscle('clav' + s, U(-0.12, -0.044, -0.068), U(0.13, 0.026, -0.080), U(0.57, 0.056, -0.006), 0.064, 0.012, { flat: add(mul(f1, -1), mul(o1, 0.5)), sq: 0.58, peak: 0.42, ends: 0.25 });
  // biceps before, the triceps behind in two long heads that run into one flat sinew, the brachialis between
  S.band(up, upper, [[0.16, 108], [0.54, 98], [0.95, 88]], 0.056, 0.015, 0.011, { sq: 0.60, peak: 0.52, ends: 0.2 });
  S.band(up, upper, [[0.42, 28], [0.72, 32], [1.02, 48]], 0.034, 0.006, 0.010, { sq: 0.6 });
  S.band(up, upper, [[0.10, -124], [0.44, -116], [0.90, -98]], 0.054, 0.012, 0.010, { sq: 0.58, peak: 0.45, ends: 0.22 });
  S.band(up, upper, [[0.16, -36], [0.44, -46], [0.88, -78]], 0.050, 0.013, 0.010, { sq: 0.60, peak: 0.42, ends: 0.22 });
  S.cord(up, [U(0.84, 0.0, 0.054), U(0.99, 0.0, 0.049), L(0.12, -0.002, 0.053)], [0.012, 0.012, 0.010], 0.012);
  // elbow: the point of the bone behind, a knob on either side
  S.blob(fo, add(El, add(mul(f1, -0.053), mul(d1, 0.010))), [0.026, 0.038, 0.027], d1, 0.022);
  S.blob(fo, L(0.0, 0.042, -0.006), [0.022, 0.032, 0.026], d2, 0.022);
  // forearm: heavy below the elbow, then lean, with cords over bone
  const fore = S.loft(fo, { o: El, v: sub(W, El), x: o2, y: f2 }, [[-0.05, 0.058, 0.058, 0.060], [0.08, 0.079, 0.072, 0.068, 0.002, 0.002], [0.24, 0.089, 0.079, 0.072, 0.004, 0.003], [0.44, 0.081, 0.071, 0.065, 0.002, 0.002], [0.66, 0.064, 0.055, 0.052], [0.86, 0.051, 0.042, 0.041], [1.02, 0.048, 0.036, 0.036]], 0.014);
  S.muscle(fo, U(0.70, 0.048, 0.026), L(0.19, 0.067, 0.048), L(0.78, 0.040, 0.032), 0.046, 0.012, { flat: add(o2, f2), sq: 0.7, peak: 0.5, ends: 0.22 });
  S.band(fo, fore, [[0.0, -6], [0.28, -10], [0.88, 12]], 0.039, 0.010, 0.009, { peak: 0.38, ends: 0.24 });
  S.band(fo, fore, [[0.02, -48], [0.30, -50], [0.92, -34]], 0.032, 0.009, 0.009, { peak: 0.38, ends: 0.24 });
  S.band(fo, fore, [[-0.02, 150], [0.26, 158], [0.86, 122]], 0.050, 0.013, 0.010, { peak: 0.38, ends: 0.2 });
  S.band(fo, fore, [[0.02, -152], [0.30, -150], [0.90, -160]], 0.036, 0.009, 0.010, { peak: 0.4, ends: 0.24 });
  S.band(fo, fore, [[-0.02, -96], [0.42, -86], [0.97, -56]], 0.015, 0.003, 0.018, { sq: 0.8, ends: 0.7, he: 0.001 }); // the edge of the bone
  for (const deg of [100, 74, 44, 14, 152]) S.band(fo, fore, [[0.50, deg], [0.78, deg - 2], [1.04, deg - 4]], 0.0072, 0.0048, 0.006, { sq: 1, ends: 0.6, he: 0.001, peak: 0.6 }); // cords running to the wrist
  S.blob(fo, L(0.95, 0.034, -0.010), [0.014, 0.024, 0.017], d2, 0.012); // wrist bone
  S.bend(up, d1, fo, d2, El);
}

/* A hand or foot point: s toward the outer side, up and forward from the joint o. */
const P = (o, e, s, u, f) => add(o, F(e * s, u, f));
/* Digits of hands and feet: joints and thickness, shared with the claws that grow out of them. Hand points are
 * from the wrist (the ground is 0.19 below it), foot points from the ball of the foot (ground 0.052 below). */
const FINGERS = [ // [knuckle, middle joint, end joint, claw root], radius
  { pts: [[-0.050, -0.056, 0.125], [-0.086, -0.066, 0.206], [-0.108, -0.124, 0.256], [-0.115, -0.156, 0.282]], r: 0.0305 },
  { pts: [[-0.013, -0.047, 0.142], [-0.024, -0.050, 0.240], [-0.031, -0.112, 0.298], [-0.033, -0.152, 0.324]], r: 0.0335 },
  { pts: [[0.027, -0.051, 0.138], [0.045, -0.058, 0.232], [0.058, -0.118, 0.288], [0.063, -0.154, 0.314]], r: 0.0325 },
  { pts: [[0.061, -0.066, 0.116], [0.104, -0.080, 0.186], [0.131, -0.130, 0.227], [0.141, -0.160, 0.252]], r: 0.0290 },
];
const THUMB = { pts: [[-0.040, -0.030, 0.030], [-0.096, -0.070, 0.078], [-0.130, -0.126, 0.122], [-0.141, -0.156, 0.145]], r: 0.0335 };
const TOES = [
  { pts: [[-0.056, 0.010, 0.002], [-0.086, 0.022, 0.066], [-0.099, -0.002, 0.109], [-0.103, -0.018, 0.128]], r: 0.0375 },
  { pts: [[-0.024, 0.016, 0.014], [-0.036, 0.038, 0.088], [-0.042, 0.004, 0.138], [-0.044, -0.014, 0.159]], r: 0.0425 },
  { pts: [[0.024, 0.016, 0.014], [0.038, 0.036, 0.086], [0.046, 0.003, 0.134], [0.049, -0.015, 0.155]], r: 0.0415 },
  { pts: [[0.055, 0.008, -0.004], [0.088, 0.018, 0.056], [0.104, -0.006, 0.096], [0.109, -0.020, 0.114]], r: 0.0360 },
];
const DEW = { pts: [[-0.026, 0.094, -0.078], [-0.060, 0.082, -0.066], [-0.074, 0.058, -0.042], [-0.077, 0.044, -0.030]], r: 0.019 };

/* One jointed digit: long bones, the joints a little broader than they are, a pad under each. */
function digit(S, bones, o, e, d, rootR) {
  const p = d.pts.map((q) => P(o, e, q[0], q[1], q[2])), r = d.r, d1 = sub(p[1], p[0]), d2 = sub(p[2], p[1]);
  S.cone(bones[0], p[0], r * 1.10, p[1], r * 0.94, 0.012);
  S.cone(bones[1], p[1], r * 0.95, p[2], r * 0.82, 0.010);
  S.cone(bones[1], p[2], r * 0.84, p[3], r * rootR, 0.008);
  for (const [i, k, a] of [[1, 0.90, add(norm(d1), norm(d2))], [2, 0.80, norm(d2)]]) S.blob(bones[1], add(p[i], [0, r * 0.16, 0]), [r * k * 0.95, r * k * 1.35, r * k], a, 0.012); // the joints, long low knuckles
  S.blob(bones[1], add(mix(p[1], p[2], 0.55), [0, -r * 0.40, 0]), [r * 0.72, r * 1.0, r * 0.62], d2, 0.008);             // pads
  S.blob(bones[1], add(p[3], [0, -r * 0.30, 0]), [r * 0.66, r * 0.85, r * 0.6], sub(p[3], p[2]), 0.006);
  const dir = norm(sub(p[3], p[2]));
  S.cone(bones[1], add(p[3], mul(dir, -r * 0.5)), r * rootR * 1.06, add(p[3], mul(dir, r * 0.35)), r * rootR * 0.86, 0.004); // the fold round the claw
}

function hand(S, e) {
  const s = e < 0 ? 'L' : 'R', W = J['wrist' + s], h = (a, b, c) => P(W, e, a, b, c), hb = 'hand' + s, fb = 'finger' + s;
  S.group('palm' + s, 0.022);
  S.cone('fore' + s, h(0, 0.012, -0.022), 0.040, h(0, -0.012, 0.022), 0.043, 0.016, { q: [0, 1, 0], sq: 0.78 });
  S.blob(hb, h(0.002, -0.042, 0.066), [0.080, 0.090, 0.040], F(0, -0.45, 0.89), 0.018);                         // the palm, a flat wedge
  S.muscle(hb, h(-0.020, -0.028, 0.015), h(-0.044, -0.062, 0.060), h(-0.042, -0.070, 0.110), 0.032, 0.014);      // ball of the thumb
  S.muscle(hb, h(0.030, -0.034, 0.018), h(0.050, -0.070, 0.066), h(0.050, -0.080, 0.113), 0.026, 0.014);         // heel of the hand
  for (let i = 0; i < 4; i++) { const k = FINGERS[i].pts[0]; S.blob(hb, h(k[0] * 0.8, k[1] - 0.028, k[2] - 0.012), [0.020, 0.025, 0.018], F(0, -0.5, 0.86), 0.010); } // pads under the knuckles
  FINGERS.forEach((d, i) => {
    S.group('finger' + i + s, 0.009);
    const k = d.pts[0], half = mix(d.pts[0], d.pts[1], 0.5);
    S.cone(hb, h(k[0] * 0.42, -0.012, 0.012), 0.019, h(k[0], k[1], k[2]), d.r * 1.0, 0.014);                     // the bone of the hand
    S.cord(hb, [h(k[0] * 0.3, 0.018, -0.04), h(k[0] * 0.62, -0.010, 0.065), h(k[0], k[1] + d.r * 0.84, k[2] - 0.004), h(half[0], half[1] + d.r * 0.8, half[2])], [0.0070, 0.0068, 0.0062, 0.0045], 0.007); // its sinew
    S.blob(hb, h(k[0], k[1] + d.r * 0.32, k[2] - 0.004), [d.r * 0.86, d.r * 1.05, d.r * 0.82], sub(d.pts[1], d.pts[0]), 0.012); // the knuckle, hard under the skin
    digit(S, [fb, fb], W, e, d, 0.70);
  });
  S.group('thumb' + s, 0.018);
  S.cone(hb, h(-0.013, -0.012, 0.010), 0.029, h(...mix(THUMB.pts[0], THUMB.pts[1], 0.3)), 0.029, 0.012);
  digit(S, [hb, hb], W, e, THUMB, 0.66);
}

function leg(S, e) {
  const s = e < 0 ? 'L' : 'R', H = J['hip' + s], K = J['knee' + s], O = J['hock' + s];
  const th = 'thigh' + s, sh = 'shin' + s;
  const d1 = norm(sub(K, H)), d2 = norm(sub(O, K)), [o1, f1] = square(d1, e), [o2, f2] = square(d2, e);
  const N = (t, out, fw) => add(mix(K, O, t), add(mul(o2, out), mul(f2, fw)));

  S.group('leg' + s, 0.030);
  // thigh: long and strong, never round; before it the great extensor, behind it two hamstrings with their cords
  const thigh = S.loft(th, { o: H, v: sub(K, H), x: o1, y: f1 }, [[-0.10, 0.056, 0.086, 0.026], [0.06, 0.069, 0.112, 0.054], [0.26, 0.078, 0.124, 0.095], [0.52, 0.087,0.118, 0.104], [0.76, 0.080, 0.096, 0.084], [0.94, 0.069, 0.074, 0.066], [1.04, 0.063, 0.064, 0.058]], 0.030, { caps: [0.030, 0.040] });
  S.band(th, thigh, [[-0.06, 76], [0.40, 84], [0.96, 90]], 0.054, 0.012, 0.012, { peak: 0.46, ends: 0.25 });
  S.band(th, thigh, [[0.06, 34], [0.54, 32], [0.95, 58]], 0.054, 0.011, 0.012, { peak: 0.52, ends: 0.2 });
  S.band(th, thigh, [[0.30, 134], [0.70, 128], [0.98, 112]], 0.044, 0.013, 0.012, { peak: 0.60, ends: 0.25 });
  S.band(th, thigh, [[-0.08, 44], [0.36, 122], [1.02, 168]], 0.013, 0.004, 0.012, { sq: 0.8, ends: 0.8, he: 0.000 });
  S.band(th, thigh, [[0.02, -64], [0.45, -58], [1.02, -26]], 0.046, 0.010, 0.012, { peak: 0.42, ends: 0.2 });
  S.band(th, thigh, [[0.02, -112], [0.45, -114], [1.02, -152]], 0.044, 0.010, 0.012, { peak: 0.42, ends: 0.2 });
  S.band(th, thigh, [[-0.05, 176], [0.26, 186], [0.70, 182]], 0.042, 0.004, 0.018, { ends: 0.4 });
  for (const deg of [-30, -150]) S.cord(th, [thigh(0.70, deg - (deg < -90 ? -14 : 14), -0.004), thigh(0.95, deg, 0.001), N(0.10, Math.cos((deg * Math.PI) / 180) * 0.040, -0.034)], [0.009, 0.009, 0.007], 0.012); // the cords behind the knee
  // knee: the cap under its tendon, and the knobs of the bone
  const front = norm(add(f1, f2));
  S.blob(sh, add(K, mul(front, 0.055)), [0.036, 0.048, 0.028], norm(add(d1, d2)), 0.022);
  S.blob(sh, N(0.03, 0.030, 0.006), [0.030, 0.044, 0.038], d2, 0.024);
  S.blob(sh, N(0.03, -0.030, 0.006), [0.029, 0.044, 0.038], d2, 0.024);
  // shin: long and slim, a hard edge of bone before, the calf high behind, the great tendon free of it down to the heel
  const shin = S.loft(sh, { o: K, v: sub(O, K), x: o2, y: f2 }, [[-0.05, 0.059, 0.060, 0.056], [0.10, 0.072, 0.063, 0.080], [0.26, 0.078, 0.061, 0.096], [0.44, 0.070, 0.055, 0.087], [0.64, 0.055, 0.048, 0.065], [0.84, 0.046, 0.043, 0.051], [1.02, 0.049, 0.046, 0.050]], 0.014);
  S.band(sh, shin, [[-0.05, -52], [0.25, -56], [0.64, -80]], 0.048, 0.014, 0.010, { peak: 0.42, ends: 0.2 });
  S.band(sh, shin, [[-0.05, -128], [0.29, -124], [0.68, -100]], 0.048, 0.015, 0.010, { peak: 0.44, ends: 0.2 });
  S.band(sh, shin, [[0.06, 50], [0.32, 54], [0.94, 82]], 0.028, 0.008, 0.010, { peak: 0.36, ends: 0.3 });
  S.band(sh, shin, [[0.08, 4], [0.38, -6], [0.98, -24]], 0.019, 0.006, 0.010, { peak: 0.4, ends: 0.35 });
  S.band(sh, shin, [[0.04, 104], [0.45, 102], [0.96, 98]], 0.009, 0.004, 0.012, { sq: 1, ends: 0.8, he: 0.002 });
  S.cord(sh, [N(0.50, 0.0, -0.070), N(0.76, 0.0, -0.060), add(O, F(0, 0.036, -0.034))], [0.022, 0.020, 0.021], 0.024);
  S.bend(th, d1, sh, d2, K);
}

function foot(S, e) {
  const s = e < 0 ? 'L' : 'R', O = J['hock' + s], Ba = J['ball' + s], fb = 'foot' + s, tb = 'toe' + s;
  const top = norm(F(0, 0.67, 0.74)), b = (a, u, f) => P(Ba, e, a, u, f);
  S.group('foot' + s, 0.024);
  // the long bone of the foot: behind the hock it is the heel the great tendon pulls at, then slim, broadening to the toes, ridged with their sinews
  const long = S.loft(fb, { o: O, v: sub(Ba, O), x: [e, 0, 0], y: top }, [[-0.20, 0.025, 0.022, 0.026], [-0.10, 0.040, 0.036, 0.044], [0.04, 0.050, 0.047, 0.052], [0.18, 0.053, 0.047, 0.052],[0.45, 0.060, 0.046, 0.052], [0.75, 0.074, 0.046, 0.050], [1.0, 0.086, 0.046, 0.046]], 0.014);
  S.blob(fb, b(0.0, -0.002, -0.014), [0.086, 0.048, 0.054], [0, 1, 0], 0.024);                                     // the pad of the ball
  TOES.forEach((t, i) => {
    const deg = [138, 106, 74, 42][i];
    S.cord(fb, [long(0.05, 90 + (deg - 90) * 0.6, 0.0), long(0.45, 90 + (deg - 90) * 0.8, 0.002), long(0.80, deg, 0.004), b(t.pts[0][0], t.pts[0][1] + t.r * 0.80, t.pts[0][2])], [0.007, 0.009, 0.009, 0.008], 0.010);
  });
  TOES.forEach((t, i) => {
    S.group('toe' + i + s, 0.011);
    const k = t.pts[0];
    S.cone(fb, b(k[0] * 0.60, 0.034, -0.062), 0.024, b(k[0], k[1], k[2]), t.r * 1.04, 0.016);
    S.blob(tb, b(k[0], k[1] + 0.005, k[2] + 0.004), [t.r * 0.94, t.r * 1.15, t.r * 0.94], sub(t.pts[1], t.pts[0]), 0.014);
    digit(S, [tb, tb], Ba, e, t, 0.70);
  });
  S.group('dew' + s, 0.014);
  digit(S, [fb, fb], Ba, e, DEW, 0.70);
}

/* The head in its own measures: r right, u up, f forward from the head joint, before it is grown by HEAD. */
const NOSE = 0.186; // where the nose leather begins; tools/wolf_coat.js colours by these places
function head(S) {
  const h = (r, u, f) => add(J.head, F(r, u, f));
  S.group('head', 0.034);
  // skull and upper jaw in one line: a wedge, a low stop under the brow, a short square muzzle
  const skull = S.loft('head', { o: J.head, v: F(0, 0, 1), x: [1, 0, 0], y: [0, 1, 0] }, [
    [-0.100, 0.052, 0.048, 0.054, 0, 0.012], [-0.066, 0.074, 0.068, 0.066, 0, 0.012], [-0.015, 0.083, 0.078, 0.066, 0, 0.012], [0.030, 0.079, 0.070, 0.060, 0, 0.012], [0.062, 0.070, 0.053, 0.053, 0, 0.007],
    [0.095, 0.055, 0.041, 0.043, 0, 0.000], [0.130, 0.047, 0.034, 0.037, 0, -0.004], [0.162, 0.042, 0.029, 0.033, 0, -0.006], [0.184, 0.035, 0.024, 0.027, 0, -0.005]], 0.02, { e: 2.4, caps: [0.026, 0.014] });
  S.blob('head', h(0, 0.013, 0.190), [0.0235, 0.017, 0.0185], [0, 1, 0.25], 0.008);                       // nose leather
  S.cord('head', [h(0, 0.052, 0.050), h(0, 0.062, -0.012), h(0, 0.050, -0.085)], [0.016, 0.021, 0.018], 0.034); // the crest of the skull, for the muscles of the bite
  S.cord('head', [h(0, 0.052, 0.070), h(0, 0.040, 0.110), h(0, 0.028, 0.165)], [0.018, 0.017, 0.015], 0.020); // the ridge of the nose
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', on = (t, deg, lift) => skull(t, e > 0 ? deg : 180 - deg, lift);
    // the brow: a heavy shelf low over the eye, drawn down toward the middle
    S.cord('head', [h(e * 0.012, 0.043, 0.096), h(e * 0.044, 0.0535, 0.083), h(e * 0.070, 0.047, 0.048), h(e * 0.074, 0.034, 0.006)], [0.014, 0.0175, 0.0145, 0.010], 0.020);
    // cheekbone: a bar from under the eye back to the ear, a hollow under it, then the muscle of the bite
    S.cord('head', [h(e * 0.046, -0.002, 0.092), h(e * 0.074, 0.002, 0.044), h(e * 0.084, 0.018, -0.020)], [0.011, 0.015, 0.012], 0.018);
    S.muscle('head', h(e * 0.073, 0.004, 0.002), h(e * 0.066, -0.036, 0.004), h(e * 0.044, -0.074, 0.030), 0.027, 0.026, { ends: 0.5 });
    S.cord('head', [h(e * 0.064, -0.024, 0.084), h(e * 0.084, -0.022, 0.052), h(e * 0.098, -0.018, 0.026)], [0.006, 0.008, 0.005], 0.022, { sub: true });
    S.band('head', on, [[0.045, 52], [-0.015, 50], [-0.080, 30]], 0.036, 0.005, 0.016, { ends: 0.5 });     // temple
    // jowl: cheek and jaw run back into the neck
    S.muscle('head', h(e * 0.060, -0.022, -0.010), h(e * 0.060, -0.034, -0.055), h(e * 0.052, -0.030, -0.115), 0.040, 0.044, { ends: 0.6 });
    // lips drawn up and back; the gum under them; the corner of the mouth
    S.cord('head', [h(e * 0.008, -0.022, 0.198), h(e * 0.036, -0.022, 0.166), h(e * 0.045, -0.032, 0.116), h(e * 0.056, -0.050, 0.062)], [0.007, 0.0095, 0.0095, 0.008], 0.007);
    S.cord('head', [h(e * 0.005, -0.036, 0.186), h(e * 0.027, -0.036, 0.166), h(e * 0.034, -0.044, 0.112), h(e * 0.046, -0.055, 0.066)], [0.008, 0.009, 0.009, 0.008], 0.004);
    S.cord('head', [h(e * 0.058, -0.048, 0.058), h(e * 0.060, -0.068, 0.034), h(e * 0.048, -0.082, 0.016)], [0.010, 0.011, 0.010], 0.012);
    // the snarl: low folds over the muzzle, drawn up toward the eye
    for (const [f, u, w, r] of [[0.112, 0.036, 0.047, 0.0068], [0.138, 0.030, 0.044, 0.0062], [0.162, 0.024, 0.039, 0.0052]])
      S.cord('head', [h(e * 0.010, u + 0.001, f + 0.010), h(e * w * 0.72, u - 0.012, f - 0.002), h(e * w * 0.98, u - 0.036, f - 0.020)], [r * 0.6, r, r * 0.6], 0.007);
    S.cord('head', [h(e * 0.034, 0.018, 0.100), h(e * 0.050, -0.008, 0.118), h(e * 0.047, -0.018, 0.155)], [0.005, 0.006, 0.004], 0.008, { sub: true });
    // nostril wings and nostrils
    S.cord('head', [h(e * 0.008, 0.024, 0.194), h(e * 0.022, 0.015, 0.192), h(e * 0.020, 0.000, 0.186)], [0.005, 0.006, 0.005], 0.007);
    S.cone('head', h(e * 0.012, 0.010, 0.214), 0.0052, h(e * 0.018, 0.004, 0.198), 0.0042, 0.003, { sub: true });
    // eye socket and lids
    S.blob('head', h(e * 0.047, 0.026, 0.083), [0.0150, 0.0100, 0.018], [e * 0.35, 1, 0], 0.007, { sub: true });
    S.cord('head', [h(e * 0.030, 0.022, 0.091), h(e * 0.045, 0.0335, 0.087), h(e * 0.063, 0.0330, 0.067)], [0.0050, 0.0068, 0.0050], 0.006);
    S.cord('head', [h(e * 0.031, 0.0175, 0.090), h(e * 0.046, 0.0140, 0.084), h(e * 0.062, 0.0265, 0.066)], [0.0040, 0.0052, 0.0040], 0.005);
    // ears: short, broad, lying half back, thick at the rim, open to the side and front
    const a = h(e * EAR[0][0], EAR[0][1], EAR[0][2]), t = h(e * EAR[1][0], EAR[1][1], EAR[1][2]), m = mix(a, t, 0.5), ax = norm(sub(t, a)), want = F(e * 0.75, 0.10, 0.62), face = norm(sub(want, mul(ax, dot(want, ax)))), across = cross(ax, face);
    S.cone('ear' + s, sub(a, mul(ax, 0.012)), 0.046, m, 0.034, 0.014, { q: face, sq: 0.42 });
    S.cone('ear' + s, m, 0.034, t, 0.005, 0.008, { q: face, sq: 0.42 });
    for (const side of [-1, 1]) S.cord('ear' + s, [add(a, add(mul(across, side * 0.034), mul(face, 0.006))), add(m, add(mul(across, side * 0.025), mul(face, 0.007))), t], [0.0085, 0.0065, 0.0032], 0.006);
    S.muscle('ear' + s, add(mix(a, t, 0.06), mul(face, 0.024)), add(mix(a, t, 0.42), mul(face, 0.021)), add(mix(a, t, 0.82), mul(face, 0.009)), 0.018, 0.008, { sub: true, ends: 0.25 });
  }
  S.cord('head', [h(0, -0.062, 0.040), h(0, -0.056, 0.110), h(0, -0.046, 0.172)], [0.024, 0.021, 0.014], 0.006, { sub: true }); // the roof of the mouth
  S.grow(J.head, GROW);
}

/* The lower jaw is a sculpture of its own, so that it can open. */
const j = (r, u, f) => add(J.jaw, F(r * GROW[0], u * GROW[1], f * GROW[2]));
function jawPart(S) {
  const j = (r, u, f) => add(J.jaw, F(r, u, f));
  S.group('jaw', 0);
  S.loft('jaw', { o: J.jaw, v: F(0, 0, 1), x: [1, 0, 0], y: [0, 1, 0] }, [[-0.020, 0.054, 0.016, 0.040, 0, -0.010], [0.030, 0.050, 0.013, 0.038, 0, -0.012], [0.080, 0.039, 0.011, 0.033, 0, -0.014], [0.125, 0.031, 0.010, 0.029, 0, -0.012], [0.150, 0.025, 0.010, 0.025, 0, -0.012]], 0.010, { e: 2.4, caps: [0.02, 0.012] });
  for (const e of [-1, 1]) {
    S.cord('jaw', [j(e * 0.054, -0.004, -0.024), j(e * 0.049, -0.030, 0.022), j(e * 0.024, -0.036, 0.120)], [0.015, 0.015, 0.009], 0.010);
    S.cord('jaw', [j(e * 0.046, -0.010, 0.022), j(e * 0.034, -0.012, 0.080), j(e * 0.024, -0.010, 0.132), j(e * 0.004, -0.008, 0.156)], [0.0075, 0.0075, 0.0068, 0.0065], 0.005); // lip
  }
  S.cord('jaw', [j(0, 0.008, -0.004), j(0, 0.000, 0.065), j(0, -0.002, 0.140)], [0.026, 0.021, 0.013], 0.006, { sub: true }); // the floor of the mouth
  S.grow(J.jaw, GROW);
}

/* Claws and teeth are meshes of their own (hard and sharp), grown from the flesh sculpted above. Each is a
 * horn: a curve root -> mid -> point, `r` thick at the root, `flat` sideways; bone and material. */
function horns() {
  const out = [];
  const horn = (bone, root, mid, tip, r, mat, o) => out.push(Object.assign({ bone: B[bone], root, mid, tip, r, mat, flat: 0.7, draws: false }, o || {}));
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', W = J['wrist' + s], Ba = J['ball' + s];
    /* a claw from the digit's last joint: out along it, then hooking down to the stones */
    const claw = (bone, o, d, long, r, floor, o2) => {
      const p2 = P(o, e, ...d.pts[2]), p3 = P(o, e, ...d.pts[3]), dir = norm(sub(p3, p2)), flatDir = norm([dir[0], 0, dir[2]]);
      const root = add(p3, mul(dir, -r * 0.35));
      const mid = add(add(root, mul(flatDir, long * 0.62)), [0, long * 0.07, 0]);
      const tip = add(add(root, mul(flatDir, long * 0.94)), [0, 0, 0]); tip[1] = Math.max(floor, root[1] - long * 0.56);
      horn(bone, add(root, mul(dir, -r * 1.3)), mid, tip, r, 5, o2); // the root lies deep in the digit, so the claw comes out of the flesh
    };
    FINGERS.forEach((d) => claw('finger' + s, W, d, 0.088, d.r * 0.72, W[1] - 0.19, { draws: true }));
    claw('hand' + s, W, THUMB, 0.080, THUMB.r * 0.68, W[1] - 0.19, { draws: true });
    TOES.forEach((d) => claw('toe' + s, Ba, d, 0.094, d.r * 0.72, 0.002));
    claw('foot' + s, Ba, DEW, 0.062, DEW.r * 0.74, 0.02);
    // upper teeth: a row along the gum with the long fang near the front
    const up = (f, x, y, long, r) => horn('head', h(e * x, y + 0.006, f), h(e * (x + 0.002), y - long * 0.55, f + long * 0.06), h(e * (x - 0.001), y - long, f - long * 0.12), r * HEAD, 4, { flat: 0.75 });
    up(0.066, 0.045, -0.057, 0.014, 0.0050); up(0.082, 0.041, -0.054, 0.016, 0.0056); up(0.098, 0.037, -0.050, 0.019, 0.0060); up(0.114, 0.033, -0.047, 0.016, 0.0052);
    up(0.129, 0.031, -0.044, 0.012, 0.0044); up(0.150, 0.029, -0.041, 0.042, 0.0088); up(0.168, 0.021, -0.040, 0.014, 0.0042); up(0.179, 0.012, -0.041, 0.013, 0.0040); up(0.185, 0.004, -0.042, 0.012, 0.0038);
    const dn = (f, x, y, long, r) => horn('jaw', j(e * x, y - 0.006, f), j(e * (x + 0.002), y + long * 0.55, f + long * 0.05), j(e * x, y + long, f - long * 0.14), r * HEAD, 4, { flat: 0.75 });
    dn(0.050, 0.039, -0.008, 0.011, 0.0044); dn(0.067, 0.035, -0.009, 0.013, 0.0048); dn(0.084, 0.031, -0.010, 0.014, 0.0050); dn(0.101, 0.028, -0.010, 0.012, 0.0044);
    dn(0.128, 0.024, -0.010, 0.036, 0.0080); dn(0.143, 0.014, -0.010, 0.012, 0.0038); dn(0.151, 0.005, -0.010, 0.011, 0.0036);
  }
  return out;
}

function sculptBody() { const S = Sculpt(); trunk(S); for (const e of [-1, 1]) { arm(S, e); hand(S, e); leg(S, e); foot(S, e); } head(S); return S.groups; }
function sculptJaw() { const S = Sculpt(); jawPart(S); return S.groups; }

// ---- Sampling ---------------------------------------------------------------------------------------
const smin = (a, b, k) => { let t = k - Math.abs(a - b); t = t > 0 ? t / k : 0; return (a < b ? a : b) - t * t * k * 0.25; };
const FAR = 0.2;
/* The field of the groups at (x, y, z), looking only at the primitives of `list` = [[group, prims], ...]. */
function evalList(list, x, y, z) {
  let d = FAR;
  for (let i = 0; i < list.length; i++) {
    const g = list[i], prims = g.prims;
    let v = FAR;
    for (let j = 0; j < prims.length; j++) { const p = prims[j]; if (p.sub) continue; const q = p.d(x, y, z); v = v === FAR && q < FAR ? q : smin(v, q, p.k); }
    for (let j = 0; j < prims.length; j++) { const p = prims[j]; if (!p.sub) continue; const q = -p.d(x, y, z); if (q > v - p.k) v = -smin(-v, -q, p.k); }
    if (v >= FAR) continue;
    d = d >= FAR ? v : g.join > 0 ? smin(d, v, g.join) : Math.min(d, v);
  }
  return d;
}
/* A field with its primitives sorted into cells, so that a sample costs only what lies near it. */
function field(groups, cell, margin) {
  const cache = new Map();
  const near = (x, y, z) => {
    const i = Math.floor(x / cell), j = Math.floor(y / cell), k = Math.floor(z / cell), key = (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
    let list = cache.get(key);
    if (list === undefined) {
      const lo = [i * cell - margin, j * cell - margin, k * cell - margin], hi = [(i + 1) * cell + margin, (j + 1) * cell + margin, (k + 1) * cell + margin];
      list = [];
      for (const g of groups) {
        const prims = g.prims.filter((p) => p.lo[0] <= hi[0] && p.hi[0] >= lo[0] && p.lo[1] <= hi[1] && p.hi[1] >= lo[1] && p.lo[2] <= hi[2] && p.hi[2] >= lo[2]);
        if (prims.length) list.push({ join: g.join, prims });
      }
      cache.set(key, list);
    }
    return list;
  };
  const d = (x, y, z) => evalList(near(x, y, z), x, y, z);
  d.near = near;
  return d;
}

module.exports = { J, BONES, B, F, add, sub, mul, dot, len, norm, cross, mix, clamp, smooth, spine, frontT, backT, sculptBody, sculptJaw, horns, field, evalList, smin, FINGERS, THUMB, TOES, DEW, NOSE, HEAD, GROW, P, h, j };
