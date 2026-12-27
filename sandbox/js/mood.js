/* The light at every hour. Colours are linear; directions point at the sun or the moon. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, { norm } = WW.vec;
  /* sunC sun or moon, sky and gnd light from above and below, fog the far haze, zen the top of the sky, disc the sun or moon itself, halo its glow, rim light on edges, east the glow where the sun will come up,
   * cloud, fogD how thick the haze, mist low over the river and in the wood, near a little extra sight close to you, dull how much colour moonlight takes away, glow windows and lamps. */
  const MOOD = {
    day:     { sunC: [2.25, 2.00, 1.60], sky: [0.50, 0.60, 0.76], gnd: [0.34, 0.30, 0.23], fog: [0.56, 0.66, 0.76], zen: [0.13, 0.29, 0.62], disc: [6, 5.4, 4.2], rim: [0, 0, 0], east: [0, 0, 0], cloud: [1.05, 1.06, 1.08], fogD: [1 / 10500], stars: [0], glow: [0], discR: [0.9996], mist: [0.16], dull: [0], halo: [0.42, 0.40, 0.34], near: [0] },
    evening: { sunC: [2.10, 1.02, 0.42], sky: [0.32, 0.29, 0.42], gnd: [0.18, 0.13, 0.12], fog: [0.58, 0.32, 0.22], zen: [0.10, 0.13, 0.31], disc: [8, 3.6, 1.2], rim: [0.22, 0.13, 0.08], east: [0, 0, 0], cloud: [0.85, 0.42, 0.32], fogD: [1 / 5200], stars: [0], glow: [0.7], discR: [0.9994], mist: [0.35], dull: [0], halo: [0.80, 0.36, 0.12], near: [0.1] },
    dusk:    { sunC: [0.34, 0.46, 0.78], sky: [0.085, 0.105, 0.215], gnd: [0.034, 0.036, 0.062], fog: [0.066, 0.062, 0.120], zen: [0.011, 0.017, 0.052], disc: [2.4, 2.45, 2.3], rim: [0.30, 0.40, 0.62], east: [0, 0, 0], cloud: [0.075, 0.070, 0.120], fogD: [1 / 5600], stars: [0.5], glow: [1], discR: [0.9990], mist: [0.55], dull: [0.45], halo: [0.060, 0.085, 0.150], near: [0.55] },
    night:   { sunC: [0.40, 0.55, 0.92], sky: [0.058, 0.090, 0.180], gnd: [0.021, 0.027, 0.048], fog: [0.021, 0.034, 0.070], zen: [0.0045, 0.0085, 0.026], disc: [2.7, 2.75, 2.5], rim: [0.34, 0.46, 0.70], east: [0, 0, 0], cloud: [0.028, 0.040, 0.075], fogD: [1 / 6000], stars: [1.1], glow: [1], discR: [0.9990], mist: [0.72], dull: [0.62], halo: [0.050, 0.080, 0.150], near: [0.75] },
    dawn:    { sunC: [0.62, 0.46, 0.52], sky: [0.25, 0.24, 0.36], gnd: [0.11, 0.095, 0.12], fog: [0.34, 0.25, 0.29], zen: [0.085, 0.115, 0.27], disc: [1.5, 1.3, 1.3], rim: [0.30, 0.26, 0.32], east: [0.95, 0.40, 0.17], cloud: [0.62, 0.34, 0.33], fogD: [1 / 5200], stars: [0.12], glow: [0.7], discR: [0.9990], mist: [0.9], dull: [0.15], halo: [0.10, 0.09, 0.11], near: [0.2] },
    morning: { sunC: [2.00, 1.45, 0.95], sky: [0.44, 0.49, 0.60], gnd: [0.26, 0.23, 0.20], fog: [0.62, 0.56, 0.52], zen: [0.21, 0.33, 0.56], disc: [7, 4.8, 3.0], rim: [0.05, 0.05, 0.05], east: [0.5, 0.26, 0.10], cloud: [1.0, 0.80, 0.68], fogD: [1 / 6500], stars: [0], glow: [0.15], discR: [0.9994], mist: [0.8], dull: [0], halo: [0.70, 0.46, 0.27], near: [0] },
  };
  const DIR = { day: [0.34, 0.80, 0.46], low: [-0.80, 0.26, 0.40], moon0: [0.62, 0.66, 0.36], moon1: [0.10, 0.78, 0.60], morning: [0.86, 0.30, -0.24] };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), KEYS = Object.keys(MOOD.day);
  // One light, kept and filled in again each time
  const L = { sun: [0, 1, 0], cover: [0], lamps: [] }; for (const k of KEYS) L[k] = MOOD.day[k].slice();
  const put = (a) => { for (const k of KEYS) for (let i = 0; i < L[k].length; i++) L[k][i] = a[k][i]; };
  const mix = (b, t) => { if (t > 0) for (const k of KEYS) for (let i = 0; i < L[k].length; i++) L[k][i] += (b[k][i] - L[k][i]) * t; };
  const scale = (a, n) => { for (let i = 0; i < a.length; i++) a[i] *= n; };
  const aim = (a, b, t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, l = Math.hypot(x, y, z); L.sun[0] = x / l; L.sun[1] = y / l; L.sun[2] = z / l; };

  // ---- Night turns to day and back: not at once, but through a low sun. `k` is 0 at night and 1 by day.
  const was = { k: null, s: null, mode: '', at: 0, time: 0, x: 0, y: 0 };
  function turn(s) {
    const now = performance.now() / 1000, p = s.player, goal = s.mode === 'day' ? 1 : 0, swap = was.s !== s && was.mode && was.mode !== s.mode && was.time > 0.3 && Math.hypot(p.x - was.x, p.y - was.y) < 60 && s.time < 3; // the same place in a fresh state, and the old one had been played (the title has not): somebody pressed the button
    if (was.k === null || (was.s !== s && !swap)) was.k = goal; else { const dt = Math.max(Math.min(0.12, now - was.at), was.s === s ? Math.min(3, s.time - was.time) : 0), d = goal - was.k; was.k += clamp(d, -dt / 2.6, dt / 2.6); }
    was.s = s; was.mode = s.mode; was.at = now; was.time = s.time; was.x = p.x; was.y = p.y; return was.k;
  }
  /* 0 a clear moon, 1 a cloud right over it: for half a minute, every two minutes or so. */
  const cloud = (t) => ease(clamp((0.5 + 0.5 * Math.sin(t * 0.052 + 4.2 + 1.6 * Math.sin(t * 0.017)) - 0.70) / 0.26, 0, 1));

  function night(s) {
    const n = s.night, left = n.length - n.t, dawn = ease(clamp(1 - left / C.night.warn, 0, 1)); put(MOOD.night); mix(MOOD.dusk, 1 - ease(clamp(n.t / 70, 0, 1))); mix(MOOD.dawn, dawn);
    aim(DIR.moon0, DIR.moon1, Math.round(clamp(n.t / n.length, 0, 1) * 140) / 140); // in small steps, so that shadows hold still in between
    const c = cloud(n.t) * (1 - dawn); L.cover[0] = c; scale(L.sunC, 1 - 0.62 * c); scale(L.sky, 1 + 0.12 * c); scale(L.halo, 1 - 0.3 * c);
    if (s.over && s.over.why === 'dawn') { const u = clamp(s.over.t / 7, 0, 1), k = Math.abs(u * 2 - 1); mix(MOOD.morning, ease(u)); if (u > 0.5) aim(DIR.morning, DIR.morning, 0); scale(L.sunC, k); scale(L.disc, k); scale(L.halo, k); }
  }
  /* Fog off the river, or a storm with lightning, for an hour of the night. WW.still: the player asked for less motion, so no flashes. */
  function weather(s) {
    const W = s.night.weather; if (!W || !(W.k > 0)) return; const fog = W.kind === 'fog', to = fog ? [0.1, 0.12, 0.15] : [0.02, 0.03, 0.05]; L.fogD[0] += ((fog ? 1 / 620 : 1 / 1500) - L.fogD[0]) * W.k;
    for (let i = 0; i < 3; i++) { L.fog[i] += (to[i] - L.fog[i]) * W.k; L.zen[i] += (L.fog[i] - L.zen[i]) * W.k * 0.9; } scale(L.sunC, 1 - 0.6 * W.k); scale(L.disc, 1 - 0.85 * W.k); scale(L.halo, 1 - 0.6 * W.k); L.cover[0] = Math.max(L.cover[0], W.k * 0.8);
    if (W.flash > 0 && !WW.still) for (let i = 0; i < 3; i++) { L.sky[i] += 0.9 * W.flash; L.fog[i] += 0.25 * W.flash; }
  }

  /* s.mode is 'day' or 'night'; the last part of the night turns to dawn. */
  WW.moodOf = function (s) {
    const k = turn(s); L.cover[0] = 0; L.lamps = [];
    if (k >= 1) { put(MOOD.day); aim(DIR.day, DIR.day, 0); return L; }
    night(s); weather(s); if (k <= 0) return L;
    // on the way: the moon goes out, a low sun comes up and climbs (or the other way round)
    const u = clamp((k - 0.28) / 0.72, 0, 1), dim = k < 0.28 ? 1 - k / 0.28 : clamp(u * 4, 0, 1); mix(MOOD.evening, ease(clamp(k / 0.45, 0, 1))); mix(MOOD.day, ease(clamp((k - 0.45) / 0.55, 0, 1))); if (k >= 0.28) aim(DIR.low, DIR.day, Math.round(ease(u) * 48) / 48); scale(L.sunC, dim); scale(L.disc, dim); scale(L.halo, dim); return L;
  };
  WW.MOOD = MOOD;
})(window);
