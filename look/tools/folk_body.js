/* The bodies of the people of the lane as distance fields: heads with a face each, hands, limbs, shoes, the close
 * clothes, hats, hair and what they carry. Garments that hang free are cloth, in tools/folk_cloth.js.
 * Figure space: metres, y up from the ground, z the way he faces, so x is toward his left hand. Plain Node. */
'use strict';
const { hand } = require('./folk_hand.js');

// ---- Small tools ------------------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a + (b - a) * t, lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const hash = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, z) => { // smooth, -1..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = (p, q, r) => hash(i + p, j + q, k + r);
  return 2 * mix(mix(mix(a(0, 0, 0), a(1, 0, 0), u), mix(a(0, 1, 0), a(1, 1, 0), u), v), mix(mix(a(0, 0, 1), a(1, 0, 1), u), mix(a(0, 1, 1), a(1, 1, 1), u), v), w) - 1;
};

/* A rod from a (radius ra) to b (radius rb); flat below 1 squeezes it front to back. */
function rod(a, ra, b, rb, flat) {
  const k = flat || 1, ax = a[0], ay = a[1], az = a[2], dx = b[0] - ax, dy = b[1] - ay, dz = (b[2] - az) / k, dd = dx * dx + dy * dy + dz * dz || 1, m = Math.min(1, k);
  return (x, y, z) => { const px = x - ax, py = y - ay, pz = (z - az) / k; let t = (px * dx + py * dy + pz * dz) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t; return (Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t)) * m; };
}
function egg(c, r) {
  const [cx, cy, cz] = c, [rx, ry, rz] = r, low = Math.min(rx, ry, rz);
  return (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, d = (z - cz) / rz, k0 = Math.sqrt(a * a + b * b + d * d); if (k0 < 1e-6) return -low; const p = a / rx, q = b / ry, s = d / rz, k1 = Math.sqrt(p * p + q * q + s * s); return (k0 * (k0 - 1)) / k1; };
}
/* A frame: origin, axes u v w (unit), scale. local(f) evaluates f in it. */
function frame(o, u, v, w, k) {
  k = k || 1;
  return {
    o, u, v, w, k,
    out: (p) => [o[0] + (u[0] * p[0] + v[0] * p[1] + w[0] * p[2]) * k, o[1] + (u[1] * p[0] + v[1] * p[1] + w[1] * p[2]) * k, o[2] + (u[2] * p[0] + v[2] * p[1] + w[2] * p[2]) * k],
    dir: (p) => [u[0] * p[0] + v[0] * p[1] + w[0] * p[2], u[1] * p[0] + v[1] * p[1] + w[1] * p[2], u[2] * p[0] + v[2] * p[1] + w[2] * p[2]],
    local: (f) => (x, y, z) => { const a = (x - o[0]) / k, b = (y - o[1]) / k, c = (z - o[2]) / k; return f(a * u[0] + b * u[1] + c * u[2], a * v[0] + b * v[1] + c * v[2], a * w[0] + b * w[1] + c * w[2]) * k; },
  };
}
/* Turned about x by pitch (forward is down), then y by yaw (toward his left), then leaned by roll. */
function turnedFrame(o, pitch, yaw, roll, k) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll || 0), sr = Math.sin(roll || 0);
  const R = (p) => { let [x, y, z] = p; [x, y] = [x * cr - y * sr, x * sr + y * cr]; [y, z] = [y * cp - z * sp, y * sp + z * cp]; [x, z] = [x * cy + z * sy, -x * sy + z * cy]; return [x, y, z]; };
  return frame(o, R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1]), k);
}

// ---- Hair, beards and what is worn on the head, all in the head's frame ------------------------------
/* In metres: the line of the pupils is y 0, z out of the face, chin at about -.12, crown at .114. The heads themselves
 * come from tools/folk_head.js. S: somebody's own skull: S(x, y, z) is [how far off it, beard, hair], the last two 0 to 1
 * by where they grow. */
const strands = (x, y, z, k, a) => { const t = Math.atan2(x, z + 0.012); return a * (Math.sin(t * k + noise(x * 40, y * 22, z * 40) * 2.2) * 0.6 + noise(t * k * 0.7, y * 12, 3) * 0.7); };
const scalpOf = (w, g) => { const a = egg([0, 0.026, -0.006], [0.0755 * w + g, 0.088 + g, 0.092 + g]), b = egg([0, 0.045, 0.018], [0.0640 * w + g, 0.067 + g, 0.077 + g]); return (x, y, z) => smin(a(x, y, z), b(x, y, z), 0.012); };
/* Hair that lies on the skull where hair grows: thick(x, y, z, how much grows there) in metres. */
const grown = (S, thick, low = -0.125) => (x, y, z) => { const q = S(x, y, z), t = q[0] > 0.05 ? 0 : thick(x, y, z, q); return Math.max(low - y, q[0] > 0.05 ? q[0] - 0.02 : q[0] + 0.0042 - t * 1.12 - 0.0024 * smooth(0, 0.004, t)); }; // nothing below `low`
const HAIR = {
  /* to the nape and over the ears, a fringe on the brow: how men of the town wear it */
  bob: (f, S) => { const cap = scalpOf(f.w, 0.012), low = egg([0, -0.026, -0.026], [0.088 * f.w, 0.070, 0.074]), roll = egg([0, -0.080, -0.048], [0.070 * f.w, 0.026, 0.048]), face = egg([0, -0.043, 0.098], [0.0665 * f.w, 0.094, 0.086]), own = grown(S, (x, y, z, q) => 0.009 * q[2]);
    return (x, y, z) => { let d = smin(cap(x, y, z), low(x, y, z), 0.03); d = smin(d, roll(x, y, z), 0.03); d += strands(x, y, z, 34, 0.0022); d = smax(d, -face(x, y, z) + 0.003 * Math.sin(x * 220), 0.006); return Math.min(d, own(x, y, z)); }; },
  crop: (f, S) => grown(S, (x, y, z, q) => 0.0085 * q[2] + strands(x, y, z, 40, 0.0014) * q[2]),
  receding: (f, S) => grown(S, (x, y, z, q) => { const m = q[2] * (1 - smooth(-0.020, 0.035, z + 0.35 * Math.max(0, Math.abs(x) - 0.02) + 0.9 * Math.min(0, y - 0.060))); return 0.0090 * m + strands(x, y, z, 34, 0.0018) * m; }),
  ring: (f, S) => grown(S, (x, y, z, q) => { const m = Math.max(q[2], smooth(0.036, 0.046, y)) * (1 - smooth(0.066, 0.074, y)); return 0.0110 * m + strands(x, y, z, 36, 0.0018) * m; }), // the friar's crown
  bald: (f, S) => grown(S, (x, y, z, q) => { const m = q[2] * (1 - smooth(0.030, 0.056, y)) * (1 - smooth(-0.002, 0.018, z)); return 0.0150 * m + strands(x, y, z, 26, 0.0030) * m; }),
  /* parted in the middle and drawn back to a plait or a knot */
  drawn: (f, S) => { const low = egg([0, -0.030, -0.030], [0.0800 * f.w, 0.056, 0.066]), face = egg([0, -0.058, 0.088], [0.0800 * f.w, 0.118, 0.094]), own = grown(S, (x, y, z, q) => q[2] * (0.0120 - 0.0011 * Math.sin(Math.abs(x) * 260 + z * 45 + y * 70) - 0.0045 * Math.exp(-(x * x) / 0.00002) * smooth(0.0, 0.05, y))); return (x, y, z) => smin(own(x, y, z), smax(low(x, y, z), -face(x, y, z), 0.006), 0.01); },
};
/* Beards stand on the skin where a beard grows, and hang from the chin. */
const beardOf = (S, long, c, chin) => { const lip = [-1, 1].map((s) => rod([s * 0.004, -0.0615, 0.1045], 0.0042 + 0.10 * long, [s * 0.030, -0.080, 0.0875], 0.0040 + 0.16 * long)), own = grown(S, (x, y, z, q) => q[1] * (long * (1 + 0.7 * smooth(-0.060, -0.105, y)) + 0.0016 * Math.sin(x * 420 + y * 130) + 0.0020 * noise(x * 130, y * 50, z * 130)), -0.160);
  return (x, y, z) => { let d = own(x, y, z); d = smin(d, Math.min(lip[0](x, y, z), lip[1](x, y, z)) + 0.0012 * Math.sin(x * 900 + y * 300), 0.006); if (chin) d = smin(d, chin(x, y, z) + 0.0026 * Math.sin(x * 300 + noise(x * 50, y * 18, 1) * 3) + 0.0024 * noise(x * 100, y * 30, z * 100), 0.018); void c; return d; }; };
const BEARD = {
  short: (f, S) => beardOf(S, 0.0085, f.under, null),
  full: (f, S) => beardOf(S, 0.0145, f.under, rod([0, -f.under + 0.012, 0.074], 0.033, [0, -f.under - 0.036, 0.074], 0.017, 0.85)),
  long: (f, S) => beardOf(S, 0.0150, f.under, rod([0, -f.under + 0.012, 0.074], 0.034, [0, -f.under - 0.128, 0.066], 0.014, 0.7)),
};
/* The opening of a cloth round the face. */
const faceHole = (w, up, down, side) => egg([0, (up - down) / 2, 0.098], [side * w, (up + down) / 2, 0.082]);
const HEADWEAR = {
  /* a linen cap to the ears, tied under the chin */
  coif: (f) => { const c = f.under, cap = scalpOf(f.w, 0.0085), low = egg([0, -0.026, -0.020], [0.0835 * f.w, 0.064, 0.080]), face = egg([0, -0.046, 0.092], [0.0690 * f.w, 0.102, 0.085]), ties = [-1, 1].map((s) => rod([s * 0.0700 * f.w, -0.060, 0.014], 0.0040, [s * 0.012, -c - 0.0045, 0.052], 0.0040)), knot = egg([0.004, -c - 0.010, 0.052], [0.010, 0.008, 0.008]), end = rod([0.006, -c - 0.012, 0.054], 0.0042, [0.012, -c - 0.062, 0.066], 0.0036);
    return (x, y, z) => { let d = smin(cap(x, y, z), low(x, y, z), 0.025); d += 0.0012 * Math.sin(z * 150 + y * 60) * smooth(0.03, -0.05, y) - 0.0016 * Math.exp(-(x * x) / 0.000012); d = smax(d, -face(x, y, z), 0.004); for (const t of ties) d = Math.min(d, t(x, y, z)); return Math.min(d, knot(x, y, z), end(x, y, z)); }; },
  /* the linen round face, chin and throat, spread on the breast */
  wimple: (f, base, o, S) => { const cap = scalpOf(f.w, 0.0110), jaw = egg([0, -0.050, 0.004], [0.0790 * f.w, 0.078, 0.078]), throat = rod([0, -0.095, 0.010], 0.060, [0, base[1] + 0.012, base[2] + 0.014], 0.084), face = faceHole(f.w, 0.058, f.under - 0.013, 0.0600);
    return (x, y, z) => { let d = smin(cap(x, y, z), jaw(x, y, z), 0.03); d = smin(d, throat(x, y, z), 0.035); d = smin(d, S(x, y, z)[0] - 0.0050, 0.012); const drop = y - 0.35 * x * x / 0.05, low = smooth(-0.105, -0.155, y); d += low * 0.0052 * Math.sin(drop * 210 + noise(x * 14, y * 10, z * 14) * 2.4) * smooth(-0.06, 0.03, z); d += 0.0014 * Math.sin((y - 0.4 * Math.abs(x)) * 260) * (1 - low) * smooth(0.03, -0.02, y); return smax(d, -face(x, y, z), 0.004); }; },
  /* a band under the chin and a stiff linen crown with an open top: a townswoman's best */
  fillet: (f) => { const w = 0.0820 * f.w;
    return (x, y, z) => { // the band is a shell round skull and jaw, cut to a strip; the crown a short cone wall
      const s = egg([0, 0.004, 0.004], [w, 0.121, 0.092])(x, y, z), strip = Math.abs(z - 0.010 + (y - 0.02) * 0.16) - 0.021, band = Math.max(Math.abs(s) - 0.0042, strip);
      const r = Math.hypot(x / (0.0905 * f.w), (z + 0.010) / 0.108), wall = Math.max(Math.abs((r - 1 - (y - 0.06) * 0.9) * 0.095) - 0.0048, Math.abs(y - 0.077) - 0.027 - 0.0022 * Math.sin(Math.atan2(x, z) * 26));
      return Math.min(band, wall); }; },
  /* a net of thread over the hair at the back */
  net: (f) => { const n = egg([0, -0.022, -0.060], [0.084 * f.w, 0.076, 0.066]), cap = scalpOf(f.w, 0.006), face = egg([0, -0.044, 0.062], [0.090, 0.140, 0.084]); return (x, y, z) => { const d = smin(n(x, y, z), cap(x, y, z), 0.02) + 0.0018 * Math.sin((x + y) * 330) * Math.sin((x - y) * 330); return smax(d, -face(x, y, z), 0.005); }; },
  /* a cloth laid over the hair, drawn tight across the brow and tied at the nape, its corner hanging behind */
  kerchief: (f) => { const cap = scalpOf(f.w, 0.0130), back = egg([0, 0.004, -0.066], [0.074 * f.w, 0.076, 0.052]), low = egg([0, -0.022, -0.026], [0.0835 * f.w, 0.050, 0.068]), corner = rod([0, -0.020, -0.092], 0.046, [0.004, -0.128, -0.098], 0.012, 0.42), knot = egg([0.004, -0.070, -0.100], [0.021, 0.014, 0.014]), tails = [rod([0.012, -0.072, -0.102], 0.0090, [0.050, -0.128, -0.104], 0.0055), rod([-0.006, -0.072, -0.102], 0.0090, [-0.036, -0.138, -0.110], 0.0050)], face = egg([0, -0.054, 0.090], [0.0735 * f.w, 0.108, 0.086]);
    return (x, y, z) => { let d = smin(cap(x, y, z), back(x, y, z), 0.03); d = smin(d, low(x, y, z), 0.02); d = smin(d, corner(x, y, z), 0.02); d += 0.0015 * Math.sin((y * 0.55 + z * 0.8 + Math.abs(x) * 0.3) * 175 + noise(x * 18, y * 18, z * 18) * 2) * smooth(0.06, -0.02, z); d = smax(d, -face(x, y, z), 0.004); d = smin(d, knot(x, y, z), 0.006); return Math.min(d, tails[0](x, y, z), tails[1](x, y, z)); }; },
  /* a hood drawn up; its cape is cloth. Its sides reach over the cheekbones and the beard. */
  hood: (f, base, o) => { const deep = o.deep || 0, cap = egg([0, 0.034, -0.012], [0.0990 * f.w, 0.112, 0.118]), brim = rod([0, 0.092, 0.020], 0.050, [0, 0.082, 0.078 + deep], 0.034), peak = rod([0, 0.080, -0.060], 0.070, [0, 0.050 + (o.peak || 0) * 0.5, -0.170 - (o.peak || 0)], 0.022), fall = rod([0, -0.010, -0.050], 0.090, [0, base[1] + 0.03, base[2] - 0.03], 0.098), chin = rod([0, -0.100, 0.020], 0.072, [0, base[1] + 0.02, base[2] + 0.02], 0.094), face = egg([0, -0.028, 0.118 + deep], [0.0640 * f.w, 0.098, 0.100 + deep]), sides = [-1, 1].map((s) => rod([s * 0.049 * f.w, -0.014, 0.036], 0.033, [s * 0.042 * f.w, -0.100, 0.034], 0.038));
    return (x, y, z) => { let d = smin(cap(x, y, z), brim(x, y, z), 0.05); for (const g of sides) d = smin(d, g(x, y, z), 0.03); d = smin(d, peak(x, y, z), 0.05); d = smin(d, fall(x, y, z), 0.05); d = smin(d, chin(x, y, z), 0.05); d += 0.0042 * Math.sin((y * 0.75 - z * 0.7) * 96 + noise(x * 13, y * 13, z * 13) * 3) * smooth(0.10, -0.06, y) + 0.003 * noise(x * 26, y * 26, z * 26); d = smax(d, -face(x, y, z), 0.008); const lip = Math.abs(face(x, y, z)) - 0.004; return smin(d, Math.max(lip, d - 0.006), 0.004); }; },
  /* the same hood pushed back: a soft ring on the neck */
  hoodBack: (f, base) => { const ring = [-1, 1].map((s) => rod([s * 0.070, base[1] + 0.030, base[2] + 0.050], 0.028, [s * 0.066, base[1] + 0.062, base[2] - 0.066], 0.040)), front = rod([-0.062, base[1] + 0.022, base[2] + 0.056], 0.027, [0.062, base[1] + 0.022, base[2] + 0.056], 0.027), bag = egg([0, base[1] + 0.020, base[2] - 0.112], [0.092, 0.072, 0.050]);
    return (x, y, z) => { let d = Math.min(ring[0](x, y, z), ring[1](x, y, z)); d = smin(d, front(x, y, z), 0.03); d = smin(d, bag(x, y, z), 0.05); return d + 0.0052 * Math.sin((y - Math.abs(x) * 0.4 + z * 0.3) * 120 + noise(x * 16, y * 16, z * 16) * 3); }; },
  straw: () => { const crown = egg([0, 0.088, -0.012], [0.094, 0.084, 0.104]); return (x, y, z) => { const r = Math.hypot(x, z + 0.010), a = Math.atan2(x, z), rim = 0.074 + 0.14 * z - Math.max(0, r - 0.085) * 0.26 + 0.007 * Math.sin(a * 2 + 0.6) * smooth(0.10, 0.22, r); const brim = Math.max(Math.abs(y - rim) - 0.0078, r - 0.205 - 0.003 * Math.sin(a * 7)); const top = Math.max(crown(x, y, z), rim - y); return smin(brim, top, 0.014); }; },
  kettle: () => { const bowl = egg([0, 0.058, -0.012], [0.094, 0.088, 0.112]); return (x, y, z) => { const r = Math.hypot(x / 0.94, (z + 0.012) / 1.10), rim = 0.062 - Math.max(0, r - 0.095) * 0.62, brim = Math.max(Math.abs(y - rim) - 0.0045, r - 0.165), top = Math.max(bowl(x, y, z), 0.055 - y), ridge = Math.max(bowl(x, y, z) - 0.004, Math.abs(x) - 0.004, 0.06 - y), band = Math.max(bowl(x, y, z) - 0.0035, Math.abs(y - 0.071) - 0.006); return Math.min(smin(brim, top, 0.010), ridge, band); }; },
  /* a soft baker's cap */
  floury: (f) => { const cap = scalpOf(f.w, 0.0145), puff = egg([0, 0.108, -0.018], [0.100, 0.044, 0.108]), face = egg([0, -0.060, 0.075], [0.110, 0.114, 0.150]), low = egg([0, -0.075, -0.030], [0.120, 0.100, 0.100]); return (x, y, z) => { let d = smin(cap(x, y, z), puff(x, y, z) + 0.004 * Math.sin(Math.atan2(x, z + 0.018) * 11), 0.02); d = smax(d, -face(x, y, z), 0.005); return smax(d, -low(x, y, z), 0.006); }; },
  /* a small round felt cap */
  felt: (f) => { const cap = scalpOf(f.w, 0.0190); return (x, y, z) => { const edge = 0.050 + 0.10 * (z + 0.02) * 0.6, roll = Math.hypot(cap(x, y, z), (y - edge) * 0.8) - 0.0095, stalk = rod([0, 0.130, -0.016], 0.0075, [0.002, 0.139, -0.017], 0.0060)(x, y, z); return Math.min(smin(Math.max(cap(x, y, z), edge - y), roll, 0.006), stalk); }; },
  /* the shawl's upper part, over the head and close round the face */
  shawl: (f, base) => { const cap = scalpOf(f.w, 0.022), fall = rod([0, -0.030, -0.030], 0.094, [0, base[1] + 0.02, base[2] - 0.01], 0.108), face = egg([0, -0.034, 0.120], [0.0670 * f.w, 0.104, 0.108]); return (x, y, z) => { let d = smin(cap(x, y, z), fall(x, y, z), 0.05); d += 0.0045 * Math.sin((y * 0.9 - z * 0.4 + Math.abs(x) * 0.4) * 105 + noise(x * 12, y * 12, z * 12) * 3); return smax(d, -face(x, y, z), 0.007); }; },
};

/* The elbow between shoulder and wrist: upper and fore arm of the given lengths, bent toward `pole`. */
function elbowOf(S, W, a, b, pole) {
  const v = sub(W, S), l = Math.min(len(v), (a + b) * 0.998), u = norm(v), x = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - x * x)), p = norm(sub(pole, mul(u, dot(pole, u))));
  return add(add(S, mul(u, x)), mul(p, h));
}

// ---- A person -----------------------------------------------------------------------------------------
/* Materials, as js/street_people.js knows them. */
const MAT = { skin: 0, gown: 1, over: 2, under: 3, linen: 4, hose: 5, leather: 6, hair: 7, wood: 8, wicker: 9, iron: 10, sack: 11, glow: 12, fur: 13, food: 14, cord: 15, water: 16, nail: 20 };
const BONE = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, footL: 9, thighR: 10, shinR: 11, footR: 12, skirtL: 13, skirtR: 14, skirt: 15, swingA: 16, swingB: 17 };

/* The joints of somebody `o`: { H height, stoop 0..1, wide shoulders, hips, head size, nod, look, roll, feet, hands }. */
function joints(o) {
  const s = o.H / 1.72, st = o.stoop || 0, man = o.man !== false, J = { s };
  const drop = (o.drop || 0) + st * 0.05, tip = (p, a, v) => add(p, [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)]);
  const lean = o.lean || 0;
  J.hips = [o.shift || 0, 0.955 * s - drop, -0.06 * st - lean * 0.10]; J.waist = tip(J.hips, st * 0.55 + lean * 0.8, [0, 0.115 * s, 0]); J.chest = tip(J.waist, st * 1.05 + lean, [0, 0.215 * s, 0]);
  J.tilt = st * 1.05 + lean; J.neck = tip(J.chest, st * 1.30 + lean, [0, 0.180 * s, -0.018 * s]);
  J.k = (o.headSize || 1) * (man ? 1.0 : 0.985) * (0.45 + 0.55 * s);
  J.head = add(J.neck, [0, (0.138 - st * 0.035) * s, (0.022 + st * 0.070 + lean * 0.05) * s]);
  J.headFrame = turnedFrame(J.head, (o.nod === undefined ? 0.04 : o.nod), o.look || 0, o.roll || 0, J.k);
  const wd = (o.wide || 1) * (man ? 0.182 : 0.149) * s;
  for (const [n, sd] of [['L', 1], ['R', -1]]) {
    J['shoulder' + n] = tip(J.chest, J.tilt, [sd * wd, 0.100 * s - (o.sag || 0) * 0.02, -0.004]);
    const h = o.hands[n], k = (man ? 1.03 : 0.90) * (0.5 + 0.5 * s) * (o.handSize || 1), old = o.age === undefined ? 0.3 : o.age, H = hand(sd, h, k, (man ? 0.35 : 0.05) + 0.65 * old, man ? 1 : 0.92); J['hand' + n] = H; J['wrist' + n] = H.wrist;
    J['elbow' + n] = elbowOf(J['shoulder' + n], H.wrist, 0.292 * s, 0.250 * s, h.pole || [sd * 0.55, -0.55, -0.62]);
    const ft = o.feet[n], ank = [ft[0], (ft[3] || 0) + 0.078 * s, ft[1]], hip = add(J.hips, [sd * 0.088 * s, -0.045 * s, 0]);
    J['hip' + n] = hip; J['ankle' + n] = ank; J['toe' + n] = [Math.sin(ft[2] || 0), 0, Math.cos(ft[2] || 0)]; J['knee' + n] = elbowOf(hip, ank, 0.425 * s, 0.415 * s, add([sd * 0.10 + (ft[2] || 0) * 0.4, 0, 1], [0, 0, 0]));
  }
  return J;
}
/* What the body is under its clothes, as fields; the clothes are put on it. */
function limbs(o, J) {
  const s = J.s, man = o.man !== false, B = o.wide || 1, G = o.girth || 0, H = o.hipsWide || (man ? 1 : 1.10), P = J.hips, W = J.waist, C = J.chest, N = J.neck;
  const tr = [
    [rod(add(P, [0, 0.01, 0]), 0.128 * s * H, W, (man ? 0.122 : 0.108) * s * (0.92 + 0.08 * B), 0.76), 0.05], [rod(W, (man ? 0.120 : 0.104) * s, C, 0.140 * s * B, 0.74), 0.07], [egg(add(C, [0, 0.02 * s, 0.004]), [0.150 * B * s * (man ? 1 : 0.92), 0.165 * s, 0.110 * s]), 0.06],
    [rod(J.shoulderL, 0.046 * s, J.shoulderR, 0.046 * s), 0.07], [rod(add(N, [0, -0.020, -0.016]), 0.047 * s, lerp(N, J.shoulderL, 0.8), 0.040 * s), 0.05], [rod(add(N, [0, -0.020, -0.016]), 0.047 * s, lerp(N, J.shoulderR, 0.8), 0.040 * s), 0.05],
    [egg(add(P, [0, -0.045 * s, -0.035 * s]), [0.150 * s * H, 0.100 * s, 0.098 * s]), 0.06],
  ];
  if (G) tr.push([egg(add(lerp(P, W, 0.75), [0, 0.0, 0.050 * s + 0.02 * G]), [(0.125 + 0.035 * G) * s, (0.135 + 0.02 * G) * s, (0.075 + 0.055 * G) * s]), 0.07]);
  if (!man) for (const k of [-1, 1]) tr.push([egg(add(C, [k * 0.060 * s, 0.012 * s - (o.age > 0.6 ? 0.03 : 0), 0.082 * s]), [0.062 * s, 0.060 * s, 0.052 * s]), 0.055]);
  const torso = (x, y, z) => { let d = tr[0][0](x, y, z); for (let i = 1; i < tr.length; i++) d = smin(d, tr[i][0](x, y, z), tr[i][1]); return d; };
  const arm = (n, a, b, c, puff) => { const S = J['shoulder' + n], E = J['elbow' + n], w = J['wrist' + n], up = rod(S, a, E, b), lo = rod(E, b, w, c), m = egg(lerp(E, w, 0.24), [b * 1.12, b * 1.12, b * 1.12]); void puff; return (x, y, z) => smin(smin(up(x, y, z), lo(x, y, z), 0.02), m(x, y, z), 0.03); };
  const leg = (n, more) => { const h = J['hip' + n], k = J['knee' + n], a = J['ankle' + n], m = (more || 0), th = rod(h, 0.084 * s + m, k, 0.056 * s + m), sh = rod(k, 0.053 * s + m, a, 0.036 * s + m), cf = rod(lerp(k, add(a, [0, 0, -0.03]), 0.18), 0.050 * s + m, lerp(k, add(a, [0, 0, -0.02]), 0.52), 0.047 * s + m); return (x, y, z) => smin(smin(th(x, y, z), sh(x, y, z), 0.02), cf(x, y, z), 0.025); };
  return { torso, arm, leg };
}
/* Shoe or bare foot. */
function foot(J, n, o) {
  const A = J['ankle' + n], f = J['toe' + n], r = [f[2], 0, -f[0]], s = J.s * (o.man === false ? 0.94 : 1.02), y0 = A[1] - 0.078 * J.s, at = (a, y, b) => [A[0] + f[0] * a * s + r[0] * b * s, y0 + y * s, A[2] + f[2] * a * s + r[2] * b * s], out = n === 'L' ? 1 : -1;
  const bits = [rod(at(-0.028, 0.034, 0), 0.0345 * s, at(0.075, 0.036, out * 0.004), 0.0360 * s), rod(at(0.075, 0.034, out * 0.006), 0.0385 * s, at(0.142, 0.026, out * 0.006), 0.0335 * s), rod(at(0.142, 0.024, out * 0.005), 0.0325 * s, at(0.192, 0.018, -out * 0.006), 0.0170 * s), rod(at(0.006, 0.085, 0), 0.0400 * s, at(0.070, 0.050, 0), 0.0330 * s), rod(at(-0.004, 0.060, 0), 0.0400 * s, at(-0.002, 0.108, 0), 0.0430 * s)];
  const top = y0 + (o.boot ? 0.255 : 0.124) * s, up = lerp(A, J['knee' + n], 0.55), boot = o.boot ? rod(at(-0.002, 0.100, 0), 0.047 * s, up, 0.074 * s) : null;
  return (x, y, z) => { let d = bits[0](x, y, z); for (let i = 1; i < 5; i++) d = smin(d, bits[i](x, y, z), 0.022); if (boot) d = smin(d, boot(x, y, z), 0.02); d += 0.0014 * noise(x * 60, y * 60, z * 60); d = smin(d, Math.max(d - 0.0045, Math.abs(y - y0 - 0.008) - 0.007), 0.002); return Math.max(d, y0 + 0.001 - y, y - top + 0.006 * noise(x * 12, 1, z * 12)); };
}

module.exports = { add, sub, mul, dot, len, norm, cross, mix, lerp, clamp, smooth, smin, smax, noise, hash, rod, egg, frame, turnedFrame, HAIR, BEARD, HEADWEAR, hand, elbowOf, MAT, BONE, joints, limbs, foot };
