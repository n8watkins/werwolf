/* The light at every hour. Colours are linear; directions point at the sun or the moon. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, { norm } = WW.vec;
  const MOOD = {
    day:     { sunC: [2.15, 1.95, 1.6], sky: [0.48, 0.57, 0.70], gnd: [0.30, 0.27, 0.21], fog: [0.60, 0.66, 0.70], zen: [0.20, 0.34, 0.58], disc: [6, 5.4, 4.2], rim: [0, 0, 0], fogD: [1 / 9000], stars: [0], glow: [0.05], discR: [0.9996] },
    evening: { sunC: [2.2, 1.12, 0.48], sky: [0.36, 0.31, 0.42], gnd: [0.20, 0.14, 0.12], fog: [0.62, 0.34, 0.22], zen: [0.13, 0.15, 0.32], disc: [8, 3.6, 1.2], rim: [0.22, 0.13, 0.08], fogD: [1 / 3600], stars: [0], glow: [0.7], discR: [0.9994] },
    night:   { sunC: [0.42, 0.55, 0.84], sky: [0.085, 0.12, 0.20], gnd: [0.035, 0.042, 0.062], fog: [0.030, 0.045, 0.080], zen: [0.008, 0.013, 0.032], disc: [2.6, 2.7, 2.5], rim: [0.34, 0.44, 0.62], fogD: [1 / 4200], stars: [1], glow: [1], discR: [0.9990] },
    dawn:    { sunC: [0.95, 0.56, 0.50], sky: [0.27, 0.25, 0.36], gnd: [0.12, 0.10, 0.12], fog: [0.40, 0.28, 0.31], zen: [0.11, 0.13, 0.26], disc: [2, 1.6, 1.5], rim: [0.30, 0.26, 0.32], fogD: [1 / 4200], stars: [0.25], glow: [0.7], discR: [0.9990] },
    morning: { sunC: [1.75, 1.42, 1.08], sky: [0.46, 0.50, 0.58], gnd: [0.25, 0.23, 0.20], fog: [0.62, 0.60, 0.58], zen: [0.30, 0.40, 0.55], disc: [6, 4.6, 3.2], rim: [0.05, 0.05, 0.05], fogD: [1 / 2300], stars: [0], glow: [0.2], discR: [0.9994] },
  };
  const DIR = { day: [0.32, 0.80, 0.46], evening: [-0.78, 0.30, 0.34], night: [0.70, 0.60, 0.36], morning: [0.84, 0.36, 0.26] };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = mixA(a[k], b[k], t); return o; };
  /* From one light in the sky to another: the first goes down before the second comes up. */
  function over(m, a, b, t, da, db) { const u = blend(m[a] || a, m[b] || b, t), k = Math.abs(t * 2 - 1); u.sun = norm(t < 0.5 ? da : db); u.sunC = (t < 0.5 ? (m[a] || a) : (m[b] || b)).sunC.map((v) => v * k); u.disc = (t < 0.5 ? (m[a] || a) : (m[b] || b)).disc.map((v) => v * k); return u; }

  /* s.mode is 'day' or 'night'; the last part of the night turns to dawn. */
  WW.moodOf = function (s) {
    const n = s.night, left = n.length - n.t, warn = C.night.warn; let L;
    if (s.mode === 'day') { L = blend(MOOD.day, MOOD.day, 0); L.sun = norm(DIR.day); }
    else { const t = clamp((warn - left) / warn, 0, 1); L = blend(MOOD.night, MOOD.dawn, t); L.sun = norm(mixA([0.70, 0.60, 0.36], [0.30, 0.66, 0.60], clamp(n.t / n.length, 0, 1))); }
    L.lamps = []; return L;
  };
  WW.MOOD = MOOD;
})(window);
