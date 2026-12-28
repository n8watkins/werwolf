/* The wolf's head: skull, muzzle, brow, ears, jaw and mouth as one distance field, sculpted with the mouth half
 * open, so that the skin at its corner can both stretch and fold when the jaw turns on its joint (js/wolf.js).
 * It is a mesh of its own with pictures of its own, finer than the body's; its neck reaches back into the body's.
 * Places are metres right, up and forward of the head joint: h(r, u, f). The lower jaw is given as it lies when the
 * mouth is shut, from the jaw's joint: j(r, u, f), which turns it open by GAPE. The nose points along f. */
'use strict';
const { J, B, F, add, sub, mul, dot, len, norm, cross, mix, clamp, smooth, Sculpt, neckForm, h, j, GAPE, EAR } = require('./wolf_sculpt.js');

/* What a form is made of; tools/wolf_coat.js and the pictures ask matter() for it. */
const HIDE = 0, NOSE = 1, LIP = 2, MOUTH = 3, GUM = 4, LID = 5, EARIN = 6;

const EYE = { at: [0.0415, 0.0515, 0.0845], r: 0.0128, look: [0.50, 0.02, 0.865] };
const eyeOf = (e) => ({ at: h(e * EYE.at[0], EYE.at[1], EYE.at[2]), look: norm(F(e * EYE.look[0], EYE.look[1], EYE.look[2])), r: EYE.r });

// ---- Ears -------------------------------------------------------------------------------------------
/* A hollow leaf: how wide it is along its length, how deep it is cupped, and where its edge is torn. */
const EAR_WIDE = [[0, 0.038], [0.18, 0.0445], [0.38, 0.0430], [0.58, 0.0345], [0.76, 0.0220], [0.90, 0.0100], [1, 0.0015]];
const TORN = { '-1': [[1, 0.52, 0.050, 0.24], [-1, 0.76, 0.040, 0.18]], 1: [[1, 0.66, 0.055, 0.30], [1, 0.42, 0.030, 0.12]] }; // side, where, how long, how deep
const table = (rows, t) => { let i = 0; while (i < rows.length - 2 && t > rows[i + 1][0]) i++; const [a, x] = rows[i], [b, y] = rows[i + 1], u = clamp((t - a) / (b - a), 0, 1); return x + (y - x) * u * u * (3 - 2 * u) * 0.5 + (y - x) * u * 0.5; };
function earFrame(e) {
  const a = h(e * EAR[0][0], EAR[0][1], EAR[0][2]), t = h(e * EAR[1][0], EAR[1][1], EAR[1][2]), L = len(sub(t, a)), ax = mul(sub(t, a), 1 / L), want = F(e * 0.80, 0.05, 0.62), face = norm(sub(want, mul(ax, dot(want, ax)))), across = mul(cross(ax, face), -e);
  /* along 0..1, across (positive toward the outer, rear edge), out of the hollow; metres but for the first */
  const at = (p) => { const q = sub(p, a); return [dot(q, ax) / L, dot(q, across), dot(q, face)]; };
  return { a, t, L, ax, face, across, at, wide: (u) => table(EAR_WIDE, clamp(u, 0, 1)) };
}
function ear(S, e) {
  const s = e < 0 ? 'L' : 'R', E = earFrame(e), { a, t, L, ax, face, across } = E;
  S.group('ear' + s, 0.016); S.tag = EARIN; // told from its furred back by matter()
  const reach = 0.05, lo = [0, 1, 2].map((i) => Math.min(a[i], t[i]) - reach), hi = [0, 1, 2].map((i) => Math.max(a[i], t[i]) + reach);
  S.push({ bone: B['ear' + s], k: 0.010, sub: false, lo, hi, d(x, y, z) {
    const qx = x - a[0], qy = y - a[1], qz = z - a[2], u = (qx * ax[0] + qy * ax[1] + qz * ax[2]) / L, w = qx * across[0] + qy * across[1] + qz * across[2], v = qx * face[0] + qy * face[1] + qz * face[2];
    const c = clamp(u, -0.15, 1); let wide = table(EAR_WIDE, Math.max(c, 0));
    for (const [side, at, long, deep] of TORN[e]) { const m = 1 - Math.abs(c - at) / long; if (m > 0 && w * side > 0) wide *= 1 - deep * smooth(0, 1, m); }
    const cup = 0.024 * smooth(1.05, 0.1, c), k = clamp(w / wide, -1.15, 1.15), bend = -cup * (1 - k * k) + 0.006 * k * smooth(0.9, 0.2, c), slope = (2 * cup * k) / wide;
    const thick = 0.0024 + 0.0030 * (1 - k * k) * smooth(1, 0.2, c) + 0.0010 * smooth(0.75, 1, Math.abs(k)); // a rounded rim
    const sheet = Math.abs(v - bend) / Math.sqrt(1 + slope * slope) - thick, edge = Math.abs(w) - wide + thick, end = (u - 1) * L + thick, foot = (-0.15 - u) * L, out = Math.max(edge * 0.9, end, foot);
    return (sheet > 0 && out > 0 ? Math.hypot(sheet, out) : Math.max(sheet, out)) * 0.85;
  } });
  const on = (u, w, v) => add(add(add(a, mul(ax, u * L)), mul(across, w)), mul(face, v));
  // the root: a sleeve of gristle and muscle that the leaf grows out of, folded in front
  S.blob('ear' + s, on(-0.06, 0.000, -0.012), [0.034, 0.030, 0.026], ax, 0.016);
  S.cord('ear' + s, [on(-0.10, -0.034, 0.004), on(0.10, -0.034, 0.008), on(0.30, -0.033, 0.003)], [0.010, 0.0075, 0.0035], 0.010);
  S.cord('ear' + s, [on(-0.12, 0.030, -0.002), on(0.06, 0.035, 0.006), on(0.20, 0.037, 0.003)], [0.010, 0.0070, 0.0035], 0.010);
  S.cord('ear' + s, [on(0.02, -0.010, -0.018), on(0.22, -0.006, -0.018), on(0.46, 0.000, -0.012)], [0.0045, 0.0038, 0.0020], 0.006); // ridges of gristle inside
  S.cord('ear' + s, [on(0.02, 0.012, -0.018), on(0.20, 0.014, -0.016), on(0.40, 0.013, -0.010)], [0.0040, 0.0032, 0.0018], 0.006);
  S.muscle('ear' + s, on(-0.10, 0.000, 0.012), on(0.02, 0.001, 0.000), on(0.22, 0.002, -0.006), 0.014, 0.008, { sub: true, ends: 0.35 }); // the way in
}

// ---- Skull, muzzle, jaw -----------------------------------------------------------------------------
/* A form with a top, a bottom and a half width at each place forward: rows of [f, half width, top, bottom, height of its widest line]. */
const along = (S, bone, o, turn, rows, k, opt) => S.loft(bone, { o, v: turn(0, 1), x: [1, 0, 0], y: turn(1, 0) }, rows.map(([f, w, top, bottom, mid]) => [f, w, top - mid, mid - bottom, 0, mid]), k, opt);

function skullAndJaw(S) {
  S.group('head', 0.03); S.tag = HIDE;
  neckForm(S, 0.42, 1.10, 0.004, 0.03); // the neck that reaches back into the body's
  const flat = (u, f) => F(0, u, f), open = (u, f) => sub(j(0, u, f), J.jaw);
  const skull = along(S, 'head', J.head, flat, [
    [-0.115, 0.052, 0.050, -0.022, 0.018], [-0.080, 0.070, 0.070, -0.044, 0.018], [-0.040, 0.080, 0.080, -0.052, 0.020], [0.000, 0.083, 0.083, -0.050, 0.022], [0.036, 0.077, 0.081, -0.046, 0.024], [0.066, 0.063, 0.075, -0.040, 0.022],
  ], 0.026, { e: 2.2, caps: [0.024, 0.018] });
  /* The muzzle: long, deep, square, its bridge one straight line from the stop to the nose. */
  const muzzle = along(S, 'head', J.head, flat, [
    [0.050, 0.060, 0.076, -0.036, 0.016], [0.085, 0.0535, 0.0680, -0.032, 0.012], [0.112, 0.0470, 0.0600, -0.029, 0.008], [0.145, 0.0465, 0.0585, -0.034, 0.004], [0.178, 0.0450, 0.0550, -0.035, 0.002], [0.206, 0.0410, 0.0510, -0.034, 0.002], [0.226, 0.0330, 0.0455, -0.028, 0.004],
  ], 0.022, { e: 2.7, caps: [0.02, 0.012] });
  S.cord('head', [h(0, 0.0565, 0.098), h(0, 0.0500, 0.150), h(0, 0.0420, 0.212)], [0.0150, 0.0145, 0.0135], 0.016, {}); // the bone of the nose under it
  // brow: the frown between the eyes, a furrow up the forehead, the crest of the skull behind it
  S.cord('head', [h(0, 0.076, 0.020), h(0, 0.084, -0.030), h(0, 0.068, -0.095)], [0.018, 0.017, 0.016], 0.034);
  S.cord('head', [h(0, 0.074, 0.106), h(0, 0.089, 0.074), h(0, 0.096, 0.030)], [0.0030, 0.0050, 0.0030], 0.022, { sub: true });
  for (const e of [-1, 1]) {
    const s = e < 0 ? 'L' : 'R', on = (t, deg, lift) => muzzle(t, e > 0 ? deg : 180 - deg, lift);
    // the brow: a heavy shelf that comes down toward the middle and throws its shade over the eye
    S.cord('head', [h(e * 0.0140, 0.0660, 0.1060), h(e * 0.0300, 0.0725, 0.1010), h(e * 0.0500, 0.0785, 0.0860), h(e * 0.0660, 0.0755, 0.0600), h(e * 0.0740, 0.0640, 0.0300)], [0.0070, 0.0105, 0.0115, 0.0110, 0.0090], 0.018);
    S.blob('head', h(e * 0.0290, 0.0740, 0.0560), [0.0270, 0.0320, 0.0180], F(0, 0.45, -0.89), 0.030); // the boss of the forehead
    S.muscle('head', h(e * 0.050, 0.074, 0.030), h(e * 0.060, 0.070, -0.010), h(e * 0.052, 0.058, -0.070), 0.032, 0.026, { ends: 0.5 }); // the muscle of the bite on the temple
    // cheekbone: from under the eye out and back to the ear, a shallow hollow under it
    S.cord('head', [h(e * 0.040, 0.0270, 0.1100), h(e * 0.058, 0.0235, 0.0860), h(e * 0.0790, 0.0250, 0.0480), h(e * 0.0890, 0.0320, 0.0050), h(e * 0.0840, 0.0400, -0.0350)], [0.0080, 0.0130, 0.0170, 0.0160, 0.0130], 0.020);
    // the cheek: the great muscle from there down to the angle of the jaw, and the flesh behind it that runs into the neck
    S.muscle('head', h(e * 0.074, 0.018, 0.022), h(e * 0.080, -0.026, 0.008), j(e * 0.056, -0.056, 0.026), 0.034, 0.024, { ends: 0.6 });
    S.muscle('head', h(e * 0.066, 0.000, -0.012), h(e * 0.074, -0.020, -0.050), h(e * 0.062, -0.030, -0.110), 0.045, 0.036, { ends: 0.65 });
    // the pad of the whiskers, that swells the front of the muzzle over the fang
    S.blob('head', h(e * 0.0275, 0.001, 0.2060), [0.0175, 0.0230, 0.0310], F(0, 1, 0.1), 0.010);
    S.cord('head', [h(e * 0.036, -0.006, 0.185), h(e * 0.0440, -0.004, 0.150), h(e * 0.0505, -0.008, 0.112)], [0.0100, 0.0100, 0.0090], 0.012);
    // the snarl: folds drawn up along the muzzle from the lip toward the eye, with creases between them
    for (const [a, b, c, r] of [[-20, 2, -10, 0.0046], [-2, 20, 6, 0.0044], [15, 37, 22, 0.0042], [33, 53, 38, 0.0038]]) S.cord('head', [on(0.202, a, -0.0044), on(0.178, (a + b) / 2 + 4, -0.0026), on(0.150, b, -0.0024), on(0.122, c, -0.0046)], [r * 0.6, r, r, r * 0.6], 0.009);
    for (const [a, b, c] of [[-10, 11, -2], [7, 28, 14], [25, 45, 30]]) S.cord('head', [on(0.196, a, 0.0040), on(0.174, (a + b) / 2 + 4, 0.0030), on(0.146, (b * 3 + c) / 4, 0.0042)], [0.0005, 0.0013, 0.0004], 0.009, { sub: true });
    // from the inner corner of the eye down along the bridge
    S.cord('head', [h(e * 0.0240, 0.0480, 0.1080), h(e * 0.0300, 0.0360, 0.1260), h(e * 0.0330, 0.0270, 0.1480)], [0.0024, 0.0024, 0.0012], 0.012, { sub: true });
    // the bag under the eye
    S.cord('head', [h(e * 0.0300, 0.0360, 0.1070), h(e * 0.0480, 0.0345, 0.0970), h(e * 0.0650, 0.0420, 0.0760)], [0.0040, 0.0055, 0.0040], 0.007);
    // the flesh behind the lips, above and below, that hides the gums
    S.cord('head', [h(e * 0.0415, -0.0150, 0.1650), h(e * 0.0465, -0.0175, 0.1300), h(e * 0.0520, -0.0220, 0.1020), h(e * 0.0600, -0.0300, 0.0800)], [0.0060, 0.0075, 0.0085, 0.0110], 0.010);
    S.cord('jaw', [j(e * 0.0540, -0.0290, 0.0780), j(e * 0.0480, -0.0320, 0.0960), j(e * 0.0390, -0.0360, 0.1200), j(e * 0.0330, -0.0375, 0.1500), j(e * 0.0275, -0.0370, 0.1820)], [0.0110, 0.0080, 0.0072, 0.0068, 0.0060], 0.010);
    // the skin of the cheek behind the corner of the mouth, which closes it when the jaw drops
    S.blob('head', mix(h(e * 0.0555, -0.0400, 0.0780), j(e * 0.0555, -0.0220, 0.0780), 0.5), [0.0085, 0.0400, 0.0210], F(0, 1, 0.25), 0.014);
    // the lip, drawn up off the fang and hanging again behind it to the corner of the mouth
    S.tag = LIP;
    S.cord('head', [h(e * 0.0060, -0.0180, 0.2350), h(e * 0.0265, -0.0185, 0.2260), h(e * 0.0405, -0.0145, 0.1990), h(e * 0.0455, -0.0180, 0.1700), h(e * 0.0478, -0.0235, 0.1380), h(e * 0.0508, -0.0272, 0.1180), h(e * 0.0550, -0.0325, 0.1040)], [0.0042, 0.0046, 0.0044, 0.0046, 0.0048, 0.0050, 0.0052], 0.0060);
    // its corner, one fold from the upper lip round to the lower
    S.cord('head', [h(e * 0.0545, -0.0320, 0.1060), h(e * 0.0580, -0.0390, 0.0940), mix(h(e * 0.0590, -0.0470, 0.0880), j(e * 0.0590, -0.0180, 0.0880), 0.5), j(e * 0.0550, -0.0210, 0.0960), j(e * 0.0480, -0.0225, 0.1110)], [0.0052, 0.0060, 0.0064, 0.0058, 0.0048], 0.0070);
    S.cord('jaw', [j(e * 0.0480, -0.0225, 0.1090), j(e * 0.0425, -0.0248, 0.1260), j(e * 0.0345, -0.0270, 0.1500), j(e * 0.0290, -0.0265, 0.1840), j(e * 0.0180, -0.0275, 0.2060), j(e * 0.0040, -0.0290, 0.2140)], [0.0047, 0.0045, 0.0044, 0.0044, 0.0044, 0.0042], 0.0055);
    const E = eyeOf(e), R = E.r, la = E.look, side = norm(cross([0, 1, 0], la)), out = side[0] * e > 0 ? side : mul(side, -1), up = norm(cross(la, out)), upE = up[1] > 0 ? up : mul(up, -1);
    /* a point just over the eyeball: degrees toward the outer corner, degrees up */
    const over = (x, y, lift) => { const a = (x * Math.PI) / 180, b = (y * Math.PI) / 180; return add(E.at, mul(add(add(mul(la, Math.cos(a) * Math.cos(b)), mul(out, Math.sin(a) * Math.cos(b))), mul(upE, Math.sin(b))), R + lift)); };
    S.eyes = S.eyes || {}; S.eyes[s] = { over, out, up: upE };
    S.tag = HIDE;
    S.blob('head', add(E.at, mul(la, 0.0070)), [0.0140, 0.0085, 0.0130], add(upE, mul(out, -0.25)), 0.005, { sub: true }); // the socket
  }
  /* The lower jaw: strong, deep, its chin square. */
  along(S, 'jaw', J.jaw, open, [
    [-0.020, 0.060, 0.004, -0.062, -0.026], [0.020, 0.062, -0.004, -0.078, -0.036], [0.060, 0.0530, -0.0200, -0.080, -0.046], [0.100, 0.0435, -0.0270, -0.0790, -0.050], [0.140, 0.0375, -0.0290, -0.0760, -0.050], [0.175, 0.0335, -0.0285, -0.0750, -0.050], [0.198, 0.0280, -0.0285, -0.0720, -0.048], [0.212, 0.0180, -0.0300, -0.0620, -0.044],
  ], 0.014, { e: 2.5, caps: [0.02, 0.009] });
  S.blob('jaw', j(0, -0.0610, 0.1960), [0.0210, 0.0170, 0.0195], F(0, 1, 0), 0.012); // chin
  for (const e of [-1, 1]) S.cord('jaw', [j(e * 0.056, -0.046, 0.010), j(e * 0.045, -0.068, 0.070), j(e * 0.029, -0.066, 0.150)], [0.017, 0.013, 0.010], 0.014); // its lower edge
  S.muscle('head', h(0, -0.052, -0.060), h(0, -0.080, -0.020), j(0, -0.060, 0.090), 0.044, 0.030, { flat: [0, 1, 0], sq: 0.6, ends: 0.55 }); // the floor of the mouth, down into the throat
  /* The mouth: a hollow between the rows of teeth above, one below round the tongue, and the dark behind. */
  S.tag = MOUTH;
  S.cord('head', [h(0, -0.036, 0.040), h(0, -0.0300, 0.090), h(0, -0.0290, 0.140), h(0, -0.0280, 0.190), h(0, -0.0290, 0.214)], [0.0400, 0.0330, 0.0255, 0.0215, 0.0140], 0.004, { sub: true });
  S.cord('jaw', [j(0, -0.0180, 0.040), j(0, -0.0230, 0.090), j(0, -0.0260, 0.140), j(0, -0.0270, 0.176), j(0, -0.0270, 0.194)], [0.0370, 0.0290, 0.0215, 0.0175, 0.0120], 0.004, { sub: true });
  S.blob('head', add(mix(h(0, -0.040, 0.052), j(0, -0.018, 0.052), 0.5), [0, 0, 0]), [0.0475, 0.0260, 0.0460], F(0, 1, 0), 0.004, { sub: true });
  S.muscle('head', h(0, -0.040, 0.050), h(0, -0.050, 0.010), h(0, -0.070, -0.030), 0.026, 0.006, { sub: true, ends: 0.5 }); // the throat
}

/* The lids, apart from the skull so that its socket is not cut out of them: the upper one drawn down straight over the
 * iris, the slit rising to its outer corner. */
function lids(S) {
  S.group('lids', 0.004); S.tag = LID;
  for (const s of ['L', 'R']) {
    const { over } = S.eyes[s];
    S.cord('head', [over(-66, -20, 0.0012), over(-36, 18, 0.0018), over(2, 35, 0.0022), over(40, 38, 0.0018), over(72, 20, 0.0004)], [0.0026, 0.0044, 0.0052, 0.0048, 0.0032], 0.0040);
    S.cord('head', [over(-66, -24, 0.0012), over(-28, -37, 0.0010), over(10, -36, 0.0010), over(46, -18, 0.0010), over(72, 17, 0.0004)], [0.0026, 0.0040, 0.0044, 0.0040, 0.0030], 0.0040);
  }
}

/* The nose: a broad wet pad with wings, two nostrils that open forward and run out in a slit to the side, and the
 * groove down to the lip. */
const NOSE_K = 1.12, noseAt = (r, u, f) => h(r * NOSE_K, 0.0275 + (u - 0.0185) * 1.05, 0.2335 + (f - 0.2300) * 1.05); // sculpted at one size, set a little bigger and proud of the bridge
function nose(S) {
  const h = noseAt, big = (r) => r.map((v) => v * NOSE_K);
  S.group('nose', 0.0055); S.tag = NOSE;
  S.blob('head', h(0, 0.0185, 0.2300), big([0.0220, 0.0165, 0.0170]), F(0, 1, 0.22), 0.006);
  S.blob('head', h(0, 0.0285, 0.2330), big([0.0165, 0.0100, 0.0125]), F(0, 1, -0.3), 0.008); // no farther back than a nose is: longer, and from the front it is a bear's
  for (const e of [-1, 1]) {
    S.cord('head', [h(e * 0.0070, 0.0240, 0.2430), h(e * 0.0188, 0.0200, 0.2380), h(e * 0.0234, 0.0085, 0.2280)], big([0.0048, 0.0058, 0.0046]), 0.006); // the wing
    S.cord('head', [h(e * 0.0055, 0.0055, 0.2465), h(e * 0.0125, 0.0008, 0.2430), h(e * 0.0195, 0.0005, 0.2320)], big([0.0040, 0.0042, 0.0034]), 0.005);
    S.cone('head', h(e * 0.0100, 0.0128, 0.2540), 0.0074, h(e * 0.0142, 0.0105, 0.2310), 0.0041, 0.0030, { sub: true });
    S.cord('head', [h(e * 0.0120, 0.0092, 0.2480), h(e * 0.0196, 0.0058, 0.2420), h(e * 0.0258, 0.0072, 0.2290)], big([0.0034, 0.0025, 0.0016]), 0.0022, { sub: true });
  }
  S.cord('head', [h(0, 0.0160, 0.2540), h(0, 0.0000, 0.2510), h(0, -0.0140, 0.2440), h(0, -0.0240, 0.2380)], [0.0012, 0.0019, 0.0021, 0.0018], 0.004, { sub: true });
}

// ---- Teeth ------------------------------------------------------------------------------------------
/* From the front backward, one side: [f, r, length, half thickness, how broad along the jaw, how far it leans out].
 * The fangs are the long ones; above they stand behind the lower ones, as they do in a dog. */
const UPPER = [[0.2275, 0.0048, 0.0120, 0.0038, 1, 0], [0.2240, 0.0132, 0.0145, 0.0042, 1, 0.05], [0.2160, 0.0208, 0.0210, 0.0050, 1.1, 0.10], [0.1960, 0.0300, 0.0440, 0.0084, 1.15, 0.10],
  [0.1740, 0.0335, 0.0130, 0.0044, 1.35, 0.06], [0.1570, 0.0350, 0.0160, 0.0048, 1.45, 0.06], [0.1380, 0.0370, 0.0185, 0.0052, 1.5, 0.06], [0.1150, 0.0400, 0.0220, 0.0060, 1.6, 0.06], [0.0940, 0.0430, 0.0140, 0.0052, 1.4, 0.04]];
const LOWER = [[0.2075, 0.0042, 0.0110, 0.0035, 1, 0], [0.2050, 0.0112, 0.0125, 0.0038, 1, 0.05], [0.2000, 0.0175, 0.0145, 0.0042, 1.05, 0.10], [0.1900, 0.0255, 0.0370, 0.0078, 1.12, 0.22],
  [0.1660, 0.0275, 0.0115, 0.0040, 1.35, 0.04], [0.1500, 0.0290, 0.0145, 0.0046, 1.45, 0.04], [0.1320, 0.0310, 0.0170, 0.0050, 1.5, 0.04], [0.1110, 0.0345, 0.0205, 0.0058, 1.6, 0.03], [0.0900, 0.0385, 0.0135, 0.0050, 1.4, 0]];
/* No two are alike: each has its own length, lean and place, the left side's and the right side's apart. */
const own = (e, i, k) => { const x = Math.sin((i + 1) * 12.9898 + (e + 2) * 78.233 + k * 37.719) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
const grown = (list, e, k) => list.map(([f, r, long, thick, broad, lean], i) => { const fang = long > 0.03, m = fang ? 0.2 : 1; return [f + 0.0015 * m * own(e, i, k), r + 0.0009 * m * own(e, i, k + 1), long * (1 + (fang ? 0.06 : 0.22) * own(e, i, k + 2)), thick * (1 + 0.10 * m * own(e, i, k + 3)), broad, lean + 0.08 * m * own(e, i, k + 4)]; });
const GUMUP = -0.0205, GUMLOW = -0.0300;
/* The horns of tools/wolf_bits.js: root, middle, point, thickness at the root; `flat`: across as a share of along. */
function teeth() {
  const out = [], tooth = (bone, at, dir, [f, r, long, thick, broad, lean], e, base) => {
    const fang = long > 0.03, back = fang ? 0.16 : 0.10, deep = fang ? 0.008 : 0.005; // the root lies in the gum
    out.push({ bone: B[bone], root: at(e * r, base - dir * deep, f), mid: at(e * (r + lean * long * (fang ? 0.75 : 0.5)), base + dir * long * 0.52, f + long * (fang ? 0.13 : 0.02)), tip: at(e * (r + lean * long * 0.7), base + dir * long, f - long * back), r: thick * broad, mat: 4, flat: 1 / broad, draws: false, fang });
  };
  for (const e of [-1, 1]) { for (const t of grown(UPPER, e, 0)) tooth('head', h, -1, t, e, GUMUP); for (const t of grown(LOWER, e, 7)) tooth('jaw', j, 1, t, e, GUMLOW); }
  return out;
}
function gums(S) {
  S.group('gums', 0.003); S.tag = GUM;
  const row = (bone, at, all, u, r, k) => {
    for (const e of [-1, 1]) {
      const list = grown(all, e, k);
      const pts = list.filter((_, i) => i !== 1).map((t) => at(e * (t[1] - 0.0008), u, t[0] - 0.0005));
      S.cord(bone, pts, pts.map(() => r), 0.004);
      for (const t of list) S.blob(bone, at(e * t[1], u + (u > -0.025 ? -0.0015 : 0.0015), t[0]), [t[3] * 1.18, 0.0058 + (t[2] > 0.03 ? 0.004 : 0), t[3] * t[4] * 1.12], F(0, 1, 0), 0.0025); // each tooth stands in a swelling
    }
  };
  row('head', h, UPPER, GUMUP + 0.0015, 0.0060, 0); row('jaw', j, LOWER, GUMLOW - 0.0015, 0.0056, 7);
}

function sculptHead() { const S = Sculpt(); skullAndJaw(S); lids(S); nose(S); gums(S); for (const e of [-1, 1]) ear(S, e); return S.groups; }

// ---- What a point of it is, and what carries it ------------------------------------------------------
/* How far out the lips are, by the way forward: over the upper teeth, and round the lower ones as the jaw's own places. */
const LIPUP = [[0.100, 0.0560], [0.118, 0.0508], [0.138, 0.0478], [0.170, 0.0455], [0.199, 0.0405], [0.226, 0.0265], [0.236, 0.0060]], LIPLOW = [[0.096, 0.0550], [0.111, 0.0480], [0.126, 0.0425], [0.150, 0.0345], [0.184, 0.0290], [0.206, 0.0180], [0.214, 0.0040]];
/* Of what the form is made that makes the surface at p, whose normal is n; `groups` as field(...).near gives them. */
function matter(groups, p, n) {
  let best = 1e9, tag = HIDE, wet = 1e9;
  for (const g of groups) for (const q of g.prims) {
    if (p[0] < q.lo[0] - 0.01 || p[0] > q.hi[0] + 0.01 || p[1] < q.lo[1] - 0.01 || p[1] > q.hi[1] + 0.01 || p[2] < q.lo[2] - 0.01 || p[2] > q.hi[2] + 0.01) continue;
    const d = Math.abs(q.d(p[0], p[1], p[2])); if (d < best) { best = d; tag = q.tag || HIDE; } if (q.tag === NOSE && !q.sub) wet = Math.min(wet, d);
  }
  if (tag !== NOSE && wet < 0.0022) tag = NOSE; // one clean edge: the bridge comes as near to its surface in places, and hair would grow there in spots
  if (tag === MOUTH || tag === GUM) { // only what lies behind the lips: where the wall of the mouth is thin, the hollow is as near from outside
    const r = Math.abs(p[0]), q = sub(p, J.jaw), c = Math.cos(GAPE), s = Math.sin(GAPE), f = J.head[2] - p[2], u = p[1] - J.head[1], fj = -q[2] * c - q[1] * s, uj = q[1] * c - q[2] * s;
    if ((r > table(LIPUP, f) - 0.001 && u > -0.030) || (fj > 0.08 && uj < -0.024 && r > table(LIPLOW, fj) - 0.001)) tag = HIDE;
  }
  if (tag === HIDE && n && n[0] * Math.sign(p[0]) < -0.2 && Math.abs(p[0]) > 0.012) { // the inner side of cheek and lip has no hair
    const q = sub(p, J.jaw), r = Math.hypot(q[1], q[2]), low = Math.atan2(-q[1], -q[2]); if (r > 0.03 && r < 0.21 && low > 0.04 && low < 0.72) tag = MOUTH;
  }
  if (tag === HIDE && p[2] < J.head[2] - 0.222) { const q = sub(p, noseAt(Math.sign(p[0]) * 0.0125, 0.0115, 0.2400)); if (Math.hypot(q[0], q[1]) < 0.0120) tag = NOSE; } // deep in the nostril
  if (tag === EARIN) { // the hollow side of the leaf, a little in from its rim
    const E = earFrame(p[0] < 0 ? -1 : 1), [u, w, v] = E.at(p), k = clamp(w / E.wide(u), -1, 1), cup = 0.024 * smooth(1.05, 0.1, u);
    if (u < 0.03 || u > 0.985 || Math.abs(k) > 0.93 || v < -cup * (1 - k * k) + 0.006 * k * smooth(0.9, 0.2, u)) tag = HIDE;
  }
  return tag;
}
/* Shares of [neck, head, jaw, earL, earR]. The jaw takes what lies below the opening of the mouth; behind its corner
 * the cheek is parted softly, by the angle at the joint, so that it stretches as one skin; the throat follows a little. */
function carried(p) {
  const q = sub(p, J.jaw), f = -q[2], r = Math.hypot(q[1], f), low = Math.atan2(-q[1], f), front = smooth(0.074, 0.126, r);
  const at = 0.53 - 0.20 * front, soft = 0.50 - 0.44 * front, jaw = smooth(at - soft, at + soft, low) * (1 - smooth(1.05, 2.5, low)) * smooth(0.005, 0.045, r);
  let ears = [0, 0]; [-1, 1].forEach((e, i) => { const E = earFrame(e), [u, w, v] = E.at(p); ears[i] = Math.hypot(w, v) < 0.06 ? smooth(-0.18, 0.16, u) * smooth(0.06, 0.045, Math.hypot(w, v)) : 0; });
  const back = J.head[2] - J.neck[2], t = (p[2] - J.neck[2]) / back, neck = smooth(0.92, 0.45, t), left = 1 - ears[0] - ears[1];
  return { neck: neck * left, head: (1 - neck) * (1 - jaw) * left, jaw: (1 - neck) * jaw * left, earL: ears[0], earR: ears[1] };
}

module.exports = { sculptHead, teeth, matter, carried, eyeOf, earFrame, HIDE, NOSE, LIP, MOUTH, GUM, LID, EARIN };
