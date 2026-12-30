/* The light at every hour. Colours are linear; directions point at the sun or the moon. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, { sin } = Math;
  /* sunC sun or moon, sky and gnd light from above and below, fog the far haze, zen the top of the sky, disc the sun or moon itself, halo its glow, rim light on edges, east the glow where the sun will come up,
   * cloud, fogD how thick the haze, mist low over the river and in the wood, near a little extra sight close to you, dull how much colour moonlight takes away, glow windows and lamps,
   * dark how much of the light of the sky corners and alleys lose, tell how far whoever moves stands out from the ground.
   * By day the sun is six times as strong as the sky: that is what makes shade dark. More sky makes everything flat. */
  const MOOD = {
    day:     { sunC: [2.72, 2.24, 1.60], sky: [0.200, 0.275, 0.425], gnd: [0.115, 0.096, 0.073], fog: [0.56, 0.66, 0.76], zen: [0.13, 0.29, 0.62], disc: [6, 5.4, 4.2], rim: [0.085, 0.105, 0.150], east: [0, 0, 0], cloud: [1.05, 1.06, 1.08], fogD: [1 / 10500], stars: [0], glow: [0], discR: [0.9996], mist: [0.08], dull: [0], halo: [0.42, 0.40, 0.34], near: [0], dark: [1], tell: [0.35] },
    evening: { sunC: [2.10, 1.02, 0.42], sky: [0.25, 0.24, 0.37], gnd: [0.13, 0.095, 0.090], fog: [0.58, 0.32, 0.22], zen: [0.10, 0.13, 0.31], disc: [8, 3.6, 1.2], rim: [0.22, 0.13, 0.08], east: [0, 0, 0], cloud: [0.85, 0.42, 0.32], fogD: [1 / 5200], stars: [0], glow: [0.7], discR: [0.9994], mist: [0.35], dull: [0], halo: [0.80, 0.36, 0.12], near: [0.1], dark: [0.9], tell: [0.4] },
    dusk:    { sunC: [0.34, 0.46, 0.78], sky: [0.085, 0.105, 0.215], gnd: [0.034, 0.036, 0.062], fog: [0.066, 0.062, 0.120], zen: [0.011, 0.017, 0.052], disc: [2.4, 2.45, 2.3], rim: [0.30, 0.40, 0.62], east: [0, 0, 0], cloud: [0.075, 0.070, 0.120], fogD: [1 / 5600], stars: [0.5], glow: [1], discR: [0.9990], mist: [0.55], dull: [0.45], halo: [0.060, 0.085, 0.150], near: [0.55], dark: [0.8], tell: [0.7] },
    night:   { sunC: [0.40, 0.55, 0.92], sky: [0.058, 0.090, 0.180], gnd: [0.021, 0.027, 0.048], fog: [0.021, 0.034, 0.070], zen: [0.0045, 0.0085, 0.026], disc: [2.7, 2.75, 2.5], rim: [0.34, 0.46, 0.70], east: [0, 0, 0], cloud: [0.028, 0.040, 0.075], fogD: [1 / 6000], stars: [1.1], glow: [1], discR: [0.9990], mist: [0.72], dull: [0.62], halo: [0.050, 0.080, 0.150], near: [0.75], dark: [0.75], tell: [1] },
    dawn:    { sunC: [0.62, 0.46, 0.52], sky: [0.25, 0.24, 0.36], gnd: [0.11, 0.095, 0.12], fog: [0.34, 0.25, 0.29], zen: [0.085, 0.115, 0.27], disc: [1.5, 1.3, 1.3], rim: [0.30, 0.26, 0.32], east: [0.95, 0.40, 0.17], cloud: [0.62, 0.34, 0.33], fogD: [1 / 5200], stars: [0.12], glow: [0.7], discR: [0.9990], mist: [0.9], dull: [0.15], halo: [0.10, 0.09, 0.11], near: [0.2], dark: [0.85], tell: [0.4] },
    morning: { sunC: [2.10, 1.45, 0.90], sky: [0.29, 0.34, 0.46], gnd: [0.16, 0.135, 0.12], fog: [0.62, 0.56, 0.52], zen: [0.21, 0.33, 0.56], disc: [7, 4.8, 3.0], rim: [0.05, 0.05, 0.05], east: [0.5, 0.26, 0.10], cloud: [1.0, 0.80, 0.68], fogD: [1 / 6500], stars: [0], glow: [0.15], discR: [0.9994], mist: [0.8], dull: [0], halo: [0.70, 0.46, 0.27], near: [0], dark: [0.95], tell: [0.35] },
  };
  const DIR = { day: [0.44, 0.67, 0.60], low: [-0.80, 0.26, 0.40], late: [-0.66, 0.40, 0.42], last: [-0.86, 0.14, 0.30], moon0: [0.62, 0.66, 0.36], moon1: [0.10, 0.78, 0.60], morning: [0.86, 0.30, -0.24] }; // the day's sun stands at 42 degrees: a shadow is a little longer than the thing is high
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), KEYS = Object.keys(MOOD.day);
  // One light, kept and filled in again each time. wet and rain: see air(). feet: who stands where, for the dark spot under each
  // moon: where the moon is seen, lower than its light falls from and over the end of the great street, or no street and hardly a roof would ever show it. LOW: how high it stands, TURN: which way, both from dusk to dawn
  const LOW = [0.25, 0.44], TURN = [-0.055, 0.30]; const L = { sun: [0, 1, 0], moon: null, cover: [0], lamps: [], wet: 0, rain: 0, feet: [], rooms: [], open: [0, 0, 0], exposure: 1 }; for (const k of KEYS) L[k] = MOOD.day[k].slice();
  const put = (a) => { for (const k of KEYS) for (let i = 0; i < L[k].length; i++) L[k][i] = a[k][i]; };
  const mix = (b, t) => { if (t > 0) for (const k of KEYS) for (let i = 0; i < L[k].length; i++) L[k][i] += (b[k][i] - L[k][i]) * t; };
  const scale = (a, n) => { for (let i = 0; i < a.length; i++) a[i] *= n; };
  const aim = (a, b, t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, l = Math.hypot(x, y, z); L.sun[0] = x / l; L.sun[1] = y / l; L.sun[2] = z / l; };

  // ---- Night turns to day and back: not at once, but through a low sun. `k` is 0 at night and 1 by day.
  const was = { k: null, s: null, mode: '', at: 0, time: 0, x: 0, y: 0, eye: 0, gone: 0 }, sky = { fog: 0, storm: 0, rain: 0, wet: 0 };
  function turn(s) {
    const now = performance.now() / 1000, p = s.player, goal = s.mode === 'day' ? 1 : 0, swap = was.s !== s && was.mode && was.mode !== s.mode && was.time > 0.3 && Math.hypot(p.x - was.x, p.y - was.y) < 60 && s.time < 3; // the same place in a fresh state, and the old one had been played (the title has not): somebody pressed the button
    const gone = Math.max(Math.min(0.12, now - was.at), was.s === s ? Math.min(3, s.time - was.time) : 0); if (was.k === null || (was.s !== s && !swap)) { was.k = goal; air(s, 99); } else { const d = goal - was.k; was.k += clamp(d, -gone / 2.6, gone / 2.6); air(s, gone); }
    was.gone = was.s === s || swap ? gone : 99; was.s = s; was.mode = s.mode; was.at = now; was.time = s.time; was.x = p.x; was.y = p.y; return was.k;
  }
  /* What is in the air: fog, storm and rain each come and go in at least two seconds, so nothing jumps when one turns into another. The rules say how wet the ground is; where they do not, it is as wet as it rains. */
  function air(s, dt) {
    const W = (s.mode === 'night' && s.night.weather) || {}, to = (k, v, t) => { sky[k] += clamp(v - sky[k], -dt / t, dt / t); }; for (const k of ['fog', 'storm', 'rain']) to(k, W.kind === k ? clamp(W.k || 0, 0, 1) : 0, 2);
    L.rain = Math.min(1, sky.storm + sky.rain); to('wet', clamp(W.wet === undefined ? L.rain : W.wet, 0, 1), 2.6); L.wet = sky.wet; if (WW.still) L.rain *= 0.4;
  }
  /* 0 a clear moon, 1 a cloud right over it: for half a minute, every two minutes or so. */
  const cloud = (t) => ease(clamp((0.5 + 0.5 * Math.sin(t * 0.052 + 4.2 + 1.6 * Math.sin(t * 0.017)) - 0.70) / 0.26, 0, 1));

  /* With the new look (js/street_look.js) night, dusk, day and evening have other numbers. */
  const NEW = {}, fresh = () => !!(WW.look && WW.look.on), of = (k) => (fresh() && WW.look.moods[k] ? NEW[k] || (NEW[k] = Object.assign({}, MOOD[k], WW.look.moods[k])) : MOOD[k]);
  const MOON = [0, 1, 0];
  function night(s) {
    const n = s.night, left = n.length - n.t, dawn = ease(clamp(1 - left / C.night.warn, 0, 1)); put(of('night')); mix(of('dusk'), 1 - ease(clamp(n.t / 70, 0, 1))); mix(MOOD.dawn, dawn); if (fresh()) { L.look = 1 - dawn; scale(L.stars, Math.max(0, 1 - 3 * L.rain)); L.wet = Math.max(L.wet, WW.look.damp * (1 - dawn)); }
    aim(DIR.moon0, DIR.moon1, Math.round(clamp(n.t / n.length, 0, 1) * 140) / 140); // in small steps, so that shadows hold still in between
    { const u = clamp(n.t / n.length, 0, 1), e = LOW[0] + (LOW[1] - LOW[0]) * u, a = TURN[0] + (TURN[1] - TURN[0]) * u; MOON[0] = Math.cos(a) * Math.cos(e); MOON[1] = Math.sin(e); MOON[2] = Math.sin(a) * Math.cos(e); L.moon = MOON; }
    const c = cloud(n.t) * (1 - dawn); L.cover[0] = c; scale(L.sunC, 1 - 0.62 * c); scale(L.sky, 1 + 0.12 * c); scale(L.halo, 1 - 0.3 * c);
    if (s.over && s.over.why === 'dawn') { const u = clamp(s.over.t / 7, 0, 1), k = Math.abs(u * 2 - 1); mix(MOOD.morning, ease(u)); if (u > 0.5) { aim(DIR.morning, DIR.morning, 0); L.moon = null; } scale(L.sunC, k); scale(L.disc, k); scale(L.halo, k); }
  }
  /* Fog off the river, a storm with lightning, or plain rain: that one keeps most of the moon and only a thin veil. haze: how thick, to: its colour, then what is left of moon, disc and glow, and how much cloud. */
  const SKY = { fog: { haze: 1 / 620, to: [0.1, 0.12, 0.15], moon: 0.4, disc: 0.15, glow: 0.4, cover: 0.8 }, storm: { haze: 1 / 1500, to: [0.02, 0.03, 0.05], moon: 0.4, disc: 0.15, glow: 0.4, cover: 0.8 }, rain: { haze: 1 / 3800, to: [0.024, 0.037, 0.068], moon: 0.68, disc: 0.5, glow: 0.7, cover: 0.55 } };
  function weather(s) {
    for (const n in SKY) { const k = sky[n], q = n === 'rain' && fresh() ? NEW.rain || (NEW.rain = Object.assign({}, SKY.rain, WW.look.rain)) : SKY[n]; if (!(k > 0)) continue; L.fogD[0] += (q.haze - L.fogD[0]) * k; for (let i = 0; i < 3; i++) { L.fog[i] += (q.to[i] - L.fog[i]) * k; L.zen[i] += (L.fog[i] - L.zen[i]) * k * 0.9; } scale(L.sunC, 1 - (1 - q.moon) * k); scale(L.disc, 1 - (1 - q.disc) * k); scale(L.halo, 1 - (1 - q.glow) * k); L.cover[0] = Math.max(L.cover[0], k * q.cover); }
    const f = s.night.weather && sky.storm > 0 && !WW.still ? s.night.weather.flash : 0; if (f > 0) for (let i = 0; i < 3; i++) { L.sky[i] += 0.9 * f; L.fog[i] += 0.25 * f; } // WW.still: the player asked for less motion, so no flashes
  }

  /* A soft dark spot on the floor under you and everybody near, as wide as they are. In the shade nothing else ties their feet to the ground. It pales as somebody leaves the floor, by a leap, on the wing or in the wolf's hand. `a` is how far the picture is between two steps. */
  const REACH = 1000, LIFT = 70; // LIFT: this high above the floor nothing is left of it
  let spots = 0;
  function spot(o, a, r, dark) {
    const geo = WW.geo && WW.geo.world ? WW.geo : null, x = o.px + (o.x - o.px) * a, y = o.py + (o.y - o.py) * a, z = o.pz === undefined ? o.z || 0 : o.pz + (o.z - o.pz) * a, g = geo ? geo.world.ground(x, y) : 0;
    const f = geo && z > g + 1 ? geo.floorAt(x, y, z) : g, k = 1 - Math.max(0, z - f) / LIFT; if (k <= 0) return; // most stand on the bare ground: only for the others it is worth asking what is below
    const q = L.feet[spots] || (L.feet[spots] = { x: 0, y: 0, z: 0, r: 0, k: 0 }); spots++; q.x = x; q.y = y; q.z = f; q.r = r * 2.1 + 3; q.k = dark * k; q.lx = q.ly = 0;
    if (f > g + 1 && geo.on && geo.on.roof && geo.on.roof !== 'flat') { const at = (dx, dy) => { const h = geo.floorAt(x + dx, y + dy, f + 14) - f; return Math.abs(h) < 13 ? h / 6 : null; }, two = (a, b) => (a === null ? (b === null ? 0 : -b) : b === null ? a : (a - b) / 2); q.lx = two(at(6, 0), at(-6, 0)); q.ly = two(at(0, 6), at(0, -6)); } // on a roof it lies along the roof
  }
  /* By day also what stands on the ground outside the walls: posts, tubs, troughs, whatever nothing else ties to the earth. [x, y, how wide], once for every world. */
  const STANDS = { barrel: 1, tun: 1, trough: 1, stool: 1, block: 1, table: 1, bench: 1, logs: 1, cords: 1, well: 1, grave: 1, rock: 0.8, stone: 0.8 }, NEAR = 700, MOST = 40; let stands = null, whose = null;
  function standing() {
    const w = WW.geo && WW.geo.world; if (!w || whose === w) return stands || []; whose = w; stands = [];
    for (const q of w.parts || []) { if (!(q.x < 6150) || (q.base || 0) > 4) continue; const c = Math.cos(q.a || 0), d = Math.sin(q.a || 0); if (q.kind === 'fence') { const n = Math.max(1, Math.round(q.hw / 21)); for (let i = 0; i <= n; i++) { const u = -q.hw + 3 + ((2 * q.hw - 6) * i) / n; stands.push([q.x + u * c, q.y + u * d, 7]); } } else if (STANDS[q.kind]) { const r = Math.min(q.hw || 8, q.hd || q.hw || 8), l = Math.max(q.hw || 8, q.hd || q.hw || 8), n = Math.max(1, Math.round(l / r)), f = (q.hw || 0) >= (q.hd || 0) ? [c, d] : [-d, c]; for (let i = 0; i < n; i++) { const u = n > 1 ? (l - r) * ((2 * i) / (n - 1) - 1) : 0; stands.push([q.x + u * f[0], q.y + u * f[1], r * STANDS[q.kind]]); } } }
    for (const q of w.lamps || []) if (q.x < 6150 && !q.on) stands.push([q.x, q.y, 6]); return stands;
  }
  function feet(s, a, day) {
    const p = s.player, w = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0; spots = 0; if (!/^(climb|hang|pull)$/.test(p.state)) /* on a wall or an edge he stands on nothing */ spot(p, a, C.man.r + (C.wolf.r - C.man.r) * w, 0.5);
    for (const l of [s.people, s.guards, s.bosses, s.animals, s.strays]) if (l) for (let i = 0; i < l.length; i++) {
      const o = l[i], d = Math.abs(o.x - p.x) + Math.abs(o.y - p.y); if (d > REACH || o.mode === 'gone' || o.mode === 'in' || o.sunk) continue;
      const flat = o.mode === 'dead' || o.mode === 'down'; spot(o, a, (o.r || 10) * (flat ? 1.24 : 1), (flat ? 0.36 : 0.46) * Math.min(1, (REACH - d) / 350));
    }
    if (day > 0) { // under the open sky the dark is deepest right where a foot stands
      const bodies = spots; for (let i = 0; i < bodies; i++) { const f = L.feet[i], q = L.feet[spots] || (L.feet[spots] = { x: 0, y: 0, z: 0, r: 0, k: 0 }); if (f.k < 0.1) continue; spots++; q.x = f.x; q.y = f.y; q.z = f.z; q.r = f.r * 0.56; q.k = f.k * 0.80 * day; f.r *= 1 + 0.25 * day; }
      if (p.x < 6150 + NEAR) { let n = 0; for (const [x, y, r] of standing()) { const d = Math.abs(x - p.x) + Math.abs(y - p.y); if (d > NEAR || n >= MOST) continue; n++; const q = L.feet[spots] || (L.feet[spots] = { x: 0, y: 0, z: 0, r: 0, k: 0 }); spots++; q.x = x; q.y = y; q.z = WW.geo.world.ground(x, y); q.r = r * 2 + 5; q.k = 0.52 * day * Math.min(1, (NEAR - d) / 250); } }
    }
    L.feet.length = spots;
  }

  // ---- In the houses: the few rooms round you have their own light (js/gfx.js draws it). It takes this many rooms, and of each this many doors and lamps
  const ROOMS = 3, DOORS = 3, LAMPS = 6, FAR = 1600, HEARTH = [2.7, 1.2, 0.42], CANDLE = [0.9, 0.52, 0.22];
  /* Slowly, and only a little. */
  const flicker = (t, i) => (WW.still ? 1 : 1 + 0.06 * sin(t * 2.3 + i * 7) * sin(t * 1.1 + i * 3) + 0.025 * sin(t * 6.1 + i * 5));
  function houses(s, k) {
    const p = s.player, all = (WW.geo && WW.geo.world && [...(WW.geo.world.rooms || []), ...(WW.geo.world.cellars || [])]) || [], near = all.map((r) => [Math.hypot(r.x - p.x, r.y - p.y), r]).filter((q) => q[0] < FAR).sort((a, b) => a[0] - b[0]).slice(0, ROOMS), night = 1 - k;
    for (let i = 0; i < 3; i++) L.open[i] = L.sky[i] * 1.3 + L.gnd[i] * 0.6 + L.sunC[i] * 0.16; // what comes in at an open door: the day, or the moon
    L.rooms = near.map(([, r]) => {
      // the fire burns by day too, but beside the day it is not much
      const lamps = r.lamps.slice(0, LAMPS).map((q, i) => { const hearth = q.r >= 200, c = hearth ? HEARTH : CANDLE, f = flicker(s.time, i) * (hearth ? 0.55 + 0.45 * night : 0.4 + 0.6 * night); return { x: q.x, y: q.y, z: q.z, r: q.r, c: [c[0] * f, c[1] * f, c[2] * f] }; }), sum = [0, 1, 2].map((i) => lamps.reduce((a, q) => a + q.c[i], 0));
      return { id: r.id, x: r.x, y: r.y, a: r.a, hw: r.hw, hd: r.hd, floor: r.floor, ceil: r.ceil, doors: r.doors.filter((d) => d.open).slice(0, DOORS), lamps,
        fill: sum.map((v, i) => v * 0.05 + L.open[i] * 0.16), spill: sum.map((v) => v * 1.1 * night) }; // what has gone round the room, and at night what falls out of the door
    });
    // the eye gets used to the dark in about a second, and to the light again when he goes out
    const goal = p.room ? 1 : 0; was.eye += clamp(goal - was.eye, -was.gone, was.gone); L.exposure = 1 + ease(was.eye) * (0.15 + 0.55 * k);
  }

  /* s.mode is 'day' or 'night'; the last part of the night turns to dawn. alpha: how far the picture is between two steps of the rules, 0..1. */
  WW.moodOf = function (s, alpha, eye) {
    const k = turn(s); L.moon = null; L.cover[0] = 0; L.lamps = []; feet(s, alpha === undefined ? 1 : alpha, WW.look ? k : 0); light(s, k); houses(s, k < 1 ? k : 1 - 0.85 * Math.max(0, late(s))); if (eye && WW.dive) { const l = WW.geo.world.water(eye[0], eye[2]); if (l !== null && l !== undefined && eye[1] < l) WW.dive.murk(L, l - eye[1], k < 0.5); } return L;
  };
  /* How late it is in a part of the story that is played in the evening: 0 a low sun, 0.9 dusk. -1 in every other. */
  const late = (s) => { const part = s.story && WW.story && WW.story.parts[s.story.part]; return part && part.light === 'evening' ? clamp((s.evening && s.evening.dusk) || 0, 0, 0.9) : -1; };
  /* The last evening in the new look: late autumn in England under a lid of cloud. The sky gives most of the light, grey and cold; the sun is low, pale and behind haze, and hardly warms an edge. Warm are only the fires and the windows, and more so as it gets dark. */
  const EVE = [
    { at: 0, dir: [-0.93, 0.29, 0.05], sunC: [2.30, 2.16, 1.74], sky: [0.790, 0.860, 0.965], gnd: [0.235, 0.235, 0.228], fog: [0.420, 0.450, 0.480], zen: [0.185, 0.215, 0.260], disc: [2.6, 2.5, 2.1], rim: [0.10, 0.10, 0.09], cloud: [0.520, 0.552, 0.595], fogD: [1 / 6600], glow: [0.14], halo: [0.300, 0.285, 0.225], mist: [0.36], dark: [1] }, // as he comes home it is still out, thin and white, and soon it is gone
    { at: 0.16, dir: [-0.93, 0.27, 0.08], sunC: [1.35, 1.24, 1.06], sky: [0.900, 0.975, 1.085], gnd: [0.250, 0.250, 0.240], fog: [0.400, 0.435, 0.475], zen: [0.185, 0.215, 0.260], disc: [1.6, 1.5, 1.3], rim: [0.08, 0.08, 0.08], cloud: [0.500, 0.535, 0.585], fogD: [1 / 6200], glow: [0.16], halo: [0.200, 0.180, 0.145], mist: [0.40], dark: [1] },
    { at: 0.45, dir: [-0.95, 0.19, 0.18], sunC: [1.10, 0.86, 0.62], sky: [0.500, 0.560, 0.680], gnd: [0.150, 0.150, 0.152], fog: [0.250, 0.272, 0.315], zen: [0.095, 0.115, 0.155], disc: [1.3, 1.0, 0.7], rim: [0.09, 0.09, 0.10], cloud: [0.290, 0.305, 0.345], fogD: [1 / 5000], glow: [0.60], halo: [0.210, 0.150, 0.100], mist: [0.55], dark: [1] },
    { at: 0.9, dir: [-0.94, 0.10, 0.30], sunC: [0.16, 0.14, 0.14], sky: [0.145, 0.168, 0.245], gnd: [0.050, 0.050, 0.057], fog: [0.088, 0.097, 0.128], zen: [0.022, 0.030, 0.056], disc: [0.5, 0.35, 0.28], rim: [0.10, 0.10, 0.14], cloud: [0.092, 0.096, 0.122], fogD: [1 / 4400], glow: [1], halo: [0.095, 0.062, 0.046], mist: [0.75], dark: [0.95] },
  ];
  const LID = 2; // the whole sky closed. 0 to 1 is a cloud over the moon, what is over 1 closes the sky by day (js/gfx.js, F_SKY)
  function sunset(u) {
    let i = 0; while (i < EVE.length - 2 && u > EVE[i + 1].at) i++; const a = EVE[i], b = EVE[i + 1], t = clamp((u - a.at) / (b.at - a.at), 0, 1); L.eve = 1; L.cover[0] = LID; aim(a.dir, b.dir, Math.round(t * 30) / 30);
    for (const k of KEYS) if (a[k]) for (let j = 0; j < L[k].length; j++) L[k][j] = a[k][j] + (b[k][j] - a[k][j]) * ease(t);
  }
  function light(s, k) {
    if (WW.look) L.eve = 0;
    if (k >= 1) { const u = late(s); put(of('day')); if (WW.look) L.look = L.eve = 0; if (u < 0) { aim(DIR.day, DIR.day, 0); if (fresh()) { L.eve = 1; L.cover[0] = LID; } return; } if (WW.look) { sunset(u); return; } const down = ease(clamp((u - 0.5) / 0.4, 0, 1)); mix(MOOD.evening, 0.55 + 0.45 * ease(clamp(u / 0.45, 0, 1))); mix(MOOD.dusk, 0.8 * down); aim(DIR.late, DIR.last, Math.round(u * 60) / 60); for (const c of [L.sunC, L.disc, L.halo]) scale(c, 1 - 0.7 * down); return; }
    night(s); weather(s); if (k <= 0) return; if (k >= 0.28) L.moon = null; if (fresh()) { L.look *= 1 - k; L.eve = k; L.cover[0] += (LID - L.cover[0]) * k; }
    // on the way: the moon goes out, a low sun comes up and climbs (or the other way round)
    const u = clamp((k - 0.28) / 0.72, 0, 1), dim = k < 0.28 ? 1 - k / 0.28 : clamp(u * 4, 0, 1); mix(of('evening'), ease(clamp(k / 0.45, 0, 1))); mix(of('day'), ease(clamp((k - 0.45) / 0.55, 0, 1))); if (k >= 0.28) aim(DIR.low, DIR.day, ease(u)); scale(L.sunC, dim); scale(L.disc, dim); scale(L.halo, dim);
  }
  WW.MOOD = MOOD;
})(window);
