/* The people of the lane and the drinkers in the tavern: who stands where, how they walk, talk and look, their bones,
 * their meshes and their shaders. Their shapes are baked (js/street_folk.js, written by tools/street_bake.js).
 * js/street.js makes them with LOOK.people(town) and calls init, update and draw. See LOOK.md, "The people". */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BONES = 18, LIGHTS = 6;

  // ---- Wool and skin: what the variants wear instead of the baked colours (linear) ------------------------
  const W = {
    undyed: [0.175, 0.145, 0.105], grey: [0.120, 0.118, 0.115], dark: [0.040, 0.034, 0.030], brown: [0.075, 0.046, 0.028], russet: [0.150, 0.066, 0.034], madder: [0.190, 0.040, 0.026], rose: [0.200, 0.085, 0.062],
    woad: [0.042, 0.072, 0.130], sky: [0.090, 0.125, 0.165], weld: [0.235, 0.165, 0.045], ochre: [0.190, 0.115, 0.040], moss: [0.068, 0.082, 0.032], green: [0.045, 0.085, 0.042], linen: [0.420, 0.390, 0.330], flax: [0.290, 0.250, 0.185], plum: [0.085, 0.032, 0.045],
  };
  const BASE = [[0.34, 0.195, 0.130], W.undyed, W.brown, W.flax, W.linen, W.dark, [0.055, 0.032, 0.020], [0.050, 0.030, 0.018], [0.120, 0.075, 0.042], [0.200, 0.135, 0.070], [0.140, 0.140, 0.145], [0.190, 0.145, 0.090], [1, 0.62, 0.28], [0.120, 0.085, 0.060], [0.300, 0.190, 0.090], [0.240, 0.200, 0.140], [0.03, 0.04, 0.05]];

  /* Who is out tonight, as they are two seconds in, when the opening view is looked at.
   * is: which figure. lat: from the middle of the lane to the right, z: down it is negative.
   * Standing: turn (0 faces up the lane toward the first view, positive turns him to its left). talk: with whom.
   * Walking: go 1 up the lane or -1 down it, at speed (m/s), between ends. arm: walks on that one's left arm.
   * looks: turns the head to the wolf. dye: other colours by material (1 gown, 2 over it, 3 under it, 5 hose, 7 hair). */
  const LANE = [-57, 10.5];
  const PEOPLE = [
    // the middle distance of the opening view, seen beside the wolf's head
    { is: 'merchant', lat: -0.45, z: -7.96, go: 1, speed: 0.50, looks: 1 }, { is: 'lady', arm: 0, side: 0.58, looks: 1 },
    { is: 'crone', lat: -1.89, z: -11.06, go: 1, speed: 0.34, looks: 1 }, { is: 'fishwife', lat: -1.78, z: -14.56, go: 1, speed: 0.85 },
    { is: 'smith', lat: 0.84, z: -10.85, turn: -0.95, talk: 5, looks: 1 }, { is: 'alewife', lat: 1.40, z: -11.45, turn: 0.75, talk: 4 },
    { is: 'youth', lat: 1.44, z: -5.52, turn: 0.10, looks: 1, dye: { 2: [0.105, 0.038, 0.026] } }, // his hand on the barrel under the inn's sign
    { is: 'watchman', lat: 0.32, z: -15.56, go: 1, speed: 0.55, looks: 1 }, { is: 'friar', lat: 0.0, z: -21.56, go: 1, speed: 0.60 },
    // by the wall on the left: nearest, and at the mender's door
    { is: 'wife', lat: -2.50, z: -4.75, turn: -0.62, looks: 1 }, { is: 'baker', lat: -2.42, z: -6.55, turn: 1.35 }, { is: 'beggar', lat: -2.45, z: -8.0, turn: -0.75, looks: 1 },
    // farther down, in twos and alone
    { is: 'cloaked', lat: -1.95, z: -17.4, turn: -0.95, talk: 13 }, { is: 'elder', lat: -1.15, z: -17.7, turn: 1.1, talk: 12 },
    { is: 'maid', lat: -1.05, z: -20.4, go: 1, speed: 0.70 }, { is: 'porter', lat: 1.35, z: -17.4, go: -1, speed: 0.80 }, { is: 'washer', lat: 0.95, z: -19.6, go: 1, speed: 0.72 }, { is: 'carter', lat: -0.60, z: -25.5, go: 1, speed: 1.05 },
    { is: 'market', lat: 0.35, z: -29.5, go: 1, speed: 0.72 }, { is: 'nun', lat: 1.10, z: -23.0, go: -1, speed: 0.62 }, { is: 'traveller', lat: -0.2, z: -34.0, go: 1, speed: 0.80, looks: 1 },
    { is: 'baker', lat: -1.75, z: -31.2, turn: -0.9, talk: 22, dye: { 1: W.grey, 5: W.brown, 7: [0.02, 0.016, 0.014] }, scale: 1.03 }, { is: 'wife', lat: -0.98, z: -31.4, turn: 1.2, talk: 21, dye: { 1: W.ochre, 2: W.russet }, scale: 1.02 },
    { is: 'porter', lat: -0.6, z: -40.0, go: 1, speed: 0.75, dye: { 1: W.russet, 11: [0.12, 0.10, 0.07] }, scale: 0.97 }, { is: 'cloaked', lat: 0.8, z: -45.0, go: 1, speed: 0.80, dye: { 1: W.grey, 2: W.plum }, scale: 1.0 },
    { is: 'carter', lat: 0.7, z: -38.0, go: -1, speed: 0.95, dye: { 1: W.sky, 5: W.russet }, scale: 0.96 }, { is: 'washer', lat: -0.9, z: -50.0, go: 1, speed: 0.70, dye: { 1: W.moss, 3: W.undyed }, scale: 1.02 }, { is: 'friar', lat: 0.1, z: -54.0, go: 1, speed: 0.65, dye: { 1: W.brown }, scale: 1.02 },
  ];
  /* Things that stand in the lane: [from its middle, z, half width]. */
  const THINGS = [[2.2, -1.05, 0.45], [2.34, -4.6, 0.42], [2.02, -5.45, 0.34], [2.9, -0.15, 0.4], [2.85, 0.45, 0.45], [-3.15, -3.9, 0.4], [-3.28, -3.1, 0.35], [-3.1, -9.2, 0.35], [-3.2, -8.7, 0.35], [-3.25, -11.4, 0.45], [-3.1, -12.1, 0.4], [3.0, -10.4, 0.45], [2.9, -12.6, 0.4], [2.95, -13.3, 0.4], [-3.05, -16.0, 0.35], [-3.05, -17.5, 0.4], [2.9, -20.5, 0.4], [2.0, -26.6, 1.15], [2.0, -28.4, 1.15]];
  /* Drinkers: [figure, x, z, turn, other colours]. turn: 0 faces up the lane, -pi/2 the back of the room, pi/2 the window. */
  const DRINK = [
    ['serve', 4.12, -4.02, 1.15], ['tale', 3.62, -4.22, 0.55], ['cup', 3.62, -2.55, Math.PI - 0.45], ['over', 4.35, -3.05, 1.5], ['mug', 3.50, -4.98, 0.6],
    ['cup', 3.65, -1.05, 1.9, { 1: W.grey, 7: [0.02, 0.016, 0.014] }], ['mug', 3.75, -0.62, 0.35, { 1: W.madder, 2: W.dark }], ['tale', 3.85, 1.12, Math.PI - 0.3, { 1: W.ochre, 2: W.brown }],
  ];

  // ---- The baked shapes, unpacked --------------------------------------------------------------------------
  /* A shape as tools/folk_mesh.js packs it: points in half millimetres and what goes with them. */
  function unpack(p, codes) {
    const s = atob(p.d), n = p.n; let i = 0;
    const num = () => { let v = 0, m = 1, b; do { b = s.charCodeAt(i++); v += (b & 127) * m; m *= 128; } while (b & 128); return v; }, step = () => { const v = num(); return v & 1 ? -(v + 1) / 2 : v / 2; };
    const pos = new Int16Array(n * 4), nrm = new Int8Array(n * 4), key = new Uint8Array(n * 4), index = new Uint16Array(p.t * 3); let x = 0, y = 0, z = 0;
    for (let k = 0; k < n; k++) { x += step(); y += step(); z += step(); pos[k * 4] = x; pos[k * 4 + 1] = y; pos[k * 4 + 2] = z; }
    for (let k = 0; k < n; k++) {
      let a = (s.charCodeAt(i++) / 255) * 2 - 1, b = (s.charCodeAt(i++) / 255) * 2 - 1; const c = 1 - Math.abs(a) - Math.abs(b);
      if (c < 0) { const o = a; a = (1 - Math.abs(b)) * (o < 0 ? -1 : 1); b = (1 - Math.abs(o)) * (b < 0 ? -1 : 1); }
      const l = 127 / Math.hypot(a, b, c); nrm[k * 4] = Math.round(a * l); nrm[k * 4 + 1] = Math.round(b * l); nrm[k * 4 + 2] = Math.round(c * l);
    }
    for (let k = 0; k < n; k++) key[k * 4 + 3] = s.charCodeAt(i++);
    for (let k = 0; k < n;) { const c = codes[num()]; for (let r = num(); r--; k++) { pos[k * 4 + 3] = c[0]; key[k * 4] = c[1]; key[k * 4 + 1] = c[2]; } }
    for (let k = 0; k < n;) { const w = num(); for (let r = num(); r--; k++) key[k * 4 + 2] = w; }
    let high = 0; for (let k = 0; k < index.length; k++) { index[k] = high - num(); if (index[k] === high) high++; }
    return { pos, nrm, key, index };
  }

  // ---- Bones: 3 x 4 matrices, row after row ----------------------------------------------------------------
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const mul = (a, b) => { const o = new Array(12); for (let r = 0; r < 12; r += 4) { for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c]; o[r + 3] += a[r + 3]; } return o; };
  const on = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  const pitch = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }; // what is up goes forward
  const yaw = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0]; }; // as `turn` does
  const roll = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
  /* The turn m about the point p, which ends up at q. */
  const about = (p, m, q) => { const t = on(m, p), o = m.slice(), e = q || p; o[3] = e[0] - t[0]; o[7] = e[1] - t[1]; o[11] = e[2] - t[2]; return o; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* The shortest turn from direction a to direction b (both unit). */
  const swingTo = (a, b) => { const v = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(c, -0.999)); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], 0, v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], 0, v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k, 0]; };
  const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* town: { center(z), wall(x, z, r), farEnd, turned(x, z), floor, room, roomAmb, lamps, fills } from js/street.js. */
  LOOK.people = function (town) {
    const { center, turned, lamps, fills } = town;
    let gl = null, G = null, prog = null, shapes = null, drinkers = [], clock = -1;
    const walkers = [], wolfAt = [0, 0, 100]; // walkers: everybody in the lane, for whoever walks into them

    // ---- Everybody, put where they start -------------------------------------------------------------------
    const bed = (d) => { const o = {}; for (const k in d.joints) o[k] = d.joints[k].map((v) => v / 1000); return o; };
    function person(p, i) {
      const d = LOOK.folkData[p.is], J = bed(d), H = d.H / 1000, dye = new Float32Array(17 * 3);
      BASE.forEach((b, m) => { const c = (p.dye && p.dye[m]) || d.dyes[m] || b, grey = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]; dye.set(c.map((v) => mix(v, grey, !m ? 0.24 : m < 6 ? 0.26 : 0)), m * 3); }); // wool that has been worn for years, faces at night
      const swings = {}; for (const k of ['swingA', 'swingB']) if (d.swing[k]) { const q = d.swing[k].map((v) => v / 1000), nearTo = (n) => len(sub(q, J['wrist' + n])) < 0.22; swings[k] = { at: q, by: nearTo('L') ? 4 : nearTo('R') ? 6 : 1, x: 0, z: 0, vx: 0, vz: 0 }; }
      const w = { p, d, J, i, H, dye, free: d.free, speaks: d.free.R ? 'R' : d.free.L || J.wristL[1] > J.wristR[1] ? 'L' : 'R', swings, scale: p.scale || 1, seed: (i * 2.399) % TAU, bones: new Float32Array(BONES * 12), at: new Float32Array(4), light: new Float32Array(LIGHTS * 4), glow: new Float32Array(LIGHTS * 4), rest: new Float32Array(3), stoop: J.chest[2] - J.hips[2] > 0.09 ? 1 : 0, long: d.hem === null ? 0 : smooth(0.34, 0.16, d.hem / 1000) };
      w.leg = { L: [len(sub(J.kneeL, J.hipL)), len(sub(J.ankleL, J.kneeL))], R: [len(sub(J.kneeR, J.hipR)), len(sub(J.ankleR, J.kneeR))] };
      w.stride = (p.speed ? clamp(0.62 + 0.62 * p.speed, 0.6, 1.35) : 1) * (H / 1.72) * (d.face.age > 0.8 ? 0.72 : 1);
      if (d.lamp) { w.flame = d.lamp.map((v) => v / 1000); const k = 1.25; w.lamp = { x: 0, y: 1, z: 0, r: L.PAL.lamp[0] * k, g: L.PAL.lamp[1] * k, b: L.PAL.lamp[2] * k, radius: 5, flicker: 0.09, halo: 0.45 }; }
      return w;
    }
    function start(w) {
      const p = w.p; w.dir = p.go || 0; w.lat = p.lat || 0; w.z = (p.z || 0) - 2 * (p.go || 0) * (p.speed || 0); w.x = center(w.z) + w.lat; w.aim = w.lat; w.turn = p.go ? (p.go > 0 ? 0 : Math.PI) : p.turn || 0; w.speed = p.go ? 1 : 0; w.walk = p.go ? 1 : 0;
      w.gait = (w.seed / TAU + 0.31 * w.i) % 1; w.pause = 0; w.wait = 0; w.look = 0; w.nod = 0; w.lagL = w.lagR = 0; w.say = 0; w.dx = w.dz = 0; for (const k in w.swings) Object.assign(w.swings[k], { x: 0, z: 0, vx: 0, vz: 0 });
    }

    // ---- Going about ------------------------------------------------------------------------------------------
    /* How far right of the middle one may be at z, and how far left. */
    const room = (z) => (z > 1.9 ? [-2.35, 2.2] : z > -6 ? [-2.35, 1.35] : z > -10 ? [-2.35, mix(1.35, 2.1, (-6 - z) / 4)] : [-2.3, 2.1]);
    /* The middle and the half width of one, or of the two who go arm in arm. */
    const middle = (w) => w.lat + (w.mate ? w.dir * w.mate.p.side * 0.5 : 0), half = (w) => 0.31 + (w.mate ? 0.30 : 0) + (w.p.is === 'maid' ? 0.36 : 0);
    /* One step for one who walks: along the lane, round whoever stands or comes, back at the ends. He weighs thirteen
     * places across the lane and goes for the one with most room that is least out of his way. */
    function go(w, dt) {
      const p = w.p; let want = 1;
      if (w.pause > 0) { // at the end of his way he stands a moment and turns
        w.pause -= dt; want = 0; if (w.pause <= 0) w.dir = -w.dir;
      } else if (w.dir > 0 ? w.z > LANE[1] : w.z < LANE[0]) w.pause = 2.5;
      const own = half(w), at = middle(w), near = [];
      const note = (lat, z, r, v) => { // something r wide at that place, coming along with him at v
        const ahead = (z - w.z) * w.dir, close = p.speed - v; if (ahead < -0.7 || (close < 0.05 && ahead > 0.9)) return; const reach = 1.3 + 2.6 * Math.max(close, 0.2); if (ahead < reach) near.push([lat, ahead, r + own + 0.10, reach, v]);
      };
      for (const t of THINGS) note(t[0], t[1], t[2] * 0.9, 0);
      for (const o of walkers) if (o !== w && o !== w.mate && o.p.arm === undefined) note(middle(o), o.z, half(o), o.p.go && o.pause <= 0 ? o.dir * w.dir * o.speed * o.p.speed : 0);
      note(wolfAt[0] - center(wolfAt[2]), wolfAt[2], 0.95, 0);
      const ends = [w.z - 1, w.z, w.z + 1].map(room), lo = Math.max(...ends.map((l) => l[0])) + own - 0.31, hi = Math.min(...ends.map((l) => l[1])) - own + 0.31; let best = at, least = 1e9;
      for (let i = 0; i < 13; i++) {
        const c = lo + ((hi - lo) * i) / 12; let cost = 0.35 * Math.abs(c - p.lat - (at - w.lat)) + 0.30 * Math.abs(c - w.aim);
        for (const [lat, ahead, g, reach] of near) {
          const off = Math.abs(c - lat); if (off < g) cost += (1.2 + 3 * (1 - Math.max(ahead, 0) / reach)) * (0.35 + 0.65 * (1 - off / g));
          if (w.wait < 2 && ahead < 1.0 && ahead > -0.5 && (lat - at) * (lat - c) < 0) cost += 3; // not across somebody who is beside him already
        }
        if (cost < least) { least = cost; best = c; }
      }
      w.aim = best;
      for (const [lat, ahead, g, , v] of near) if (ahead > 0.05 && Math.abs(lat - at) < g * 0.80) want = Math.min(want, clamp((ahead - 0.62) / 0.8 + Math.max(v, 0) / p.speed, 0, 1)); // too near before him: he waits
      w.speed += (want - w.speed) * Math.min(1, 3.5 * dt); w.wait = w.speed < 0.15 && w.pause <= 0 ? w.wait + dt : 0; if (w.wait > 7) { w.dir = -w.dir; w.wait = 0; } // no way through: back he goes
      w.z += w.dir * w.speed * p.speed * dt; w.lat += clamp((best - at) * 1.8, -0.55, 0.55) * Math.min(1, w.speed + 0.35) * dt; w.x = center(w.z) + w.lat;
    }
    /* On somebody's arm: his step, his pace. */
    const beside = (w) => { const o = walkers[w.p.arm], c = Math.cos(o.turn), s = Math.sin(o.turn); w.x = o.x + c * w.p.side + s * 0.03; w.z = o.z + s * w.p.side - c * 0.03; w.lat = w.x - center(w.z); w.turn = o.turn - 0.03; w.gait = (o.gait + 0.5) % 1; w.walk = o.walk; w.speed = o.speed; w.dir = o.dir; w.stride = o.stride; };
    /* Nobody stands in anybody: who walks is pushed off whoever and whatever is too near. */
    function apart() {
      for (let n = 0; n < 3; n++) for (const w of walkers) if (w.p.go) {
        const push = (dx, dz, r) => { const d = Math.hypot(dx, dz); if (d >= r) return; const k = (r - d) / (d || 1); w.lat += (d ? dx : 1) * k * 0.9; w.z += dz * k * 0.6; };
        const side = w.mate ? w.mate.p.side : 0, mx = Math.cos(w.turn) * side, mz = Math.sin(w.turn) * side; // where the one on his arm is, also while he turns
        for (const [m, q] of w.mate ? [[0, 0], [mx, mz]] : [[0, 0]]) {
          for (const o of walkers) if (o !== w && o !== w.mate) push(w.lat + m - (o.x - center(o.z)), w.z + q - o.z, 0.62);
          for (const t of THINGS) push(w.lat + m - t[0], w.z + q - t[1], t[2] + 0.24);
        }
        const [lo, hi] = room(w.z), m = mx; w.lat = clamp(w.lat, lo - Math.min(m, 0), hi - Math.max(m, 0)); w.x = center(w.z) + w.lat; if (w.mate) beside(w.mate);
      }
    }
    /* The way he has really gone turns him and moves his feet. */
    function follow(w, x0, z0, dt) {
      const dx = w.x - x0, dz = w.z - z0, far = Math.hypot(dx, dz), v = far / dt, base = w.dir > 0 ? 0 : Math.PI, aim = w.pause > 0 ? base + Math.PI : base + (v > 0.12 ? clamp(wrap(Math.atan2(-dx, dz) - base), -0.7, 0.7) : 0);
      w.turn += clamp(wrap(aim - w.turn), -1.6 * dt, 1.6 * dt); w.gait = (w.gait + far / (w.stride * w.scale)) % 1; w.walk += (clamp(v / w.p.speed, 0, 1) - w.walk) * Math.min(1, 6 * dt);
    }
    /* Everybody to where they are after dt seconds; time tells when it all began anew. */
    function move(dt, time) {
      if (time < clock || !dt) for (const w of walkers) start(w);
      clock = time;
      if (dt) {
        const from = walkers.map((w) => [w.x, w.z]); for (const w of walkers) if (w.p.go) go(w, dt);
        apart(); walkers.forEach((w, i) => { if (w.p.go) follow(w, from[i][0], from[i][1], dt); });
      }
      for (const w of walkers) if (w.p.arm !== undefined) beside(w);
      else if (!w.p.go) { // who stands makes room for the wolf and comes back afterwards
        const dx = w.x - wolfAt[0], dz = w.z - wolfAt[2], d = Math.hypot(dx, dz) || 1, push = Math.max(0, 1.15 - d) * 2.4 * dt, back = Math.exp(-0.5 * dt);
        w.dx = w.dx * (push ? 1 : back) + (dx / d) * push; w.dz = w.dz * (push ? 1 : back) + (dz / d) * push;
        const z = w.p.z + w.dz, x = center(z) + w.p.lat + w.dx; [w.x, w.z] = push && z > town.farEnd && z < 7 ? [town.wall(x, z, 0.2)[0], z] : [x, z];
      }
      for (const w of walkers) {
        // heads: to the wolf, to the one they talk to, or idly about
        const say = (o) => smooth(0.05, 0.35, Math.sin(time * 0.55 + o.seed * 2 + (o.i % 2) * Math.PI));
        let look = 0.22 * Math.sin(time * 0.31 + w.seed * 3) * Math.sin(time * 0.17 + w.seed), nod = 0.03 * Math.sin(time * 0.43 + w.seed), rate = 1.6;
        const face = (x, z) => wrap(Math.atan2(-(x - w.x), z - w.z) - w.turn), wolf = face(wolfAt[0], wolfAt[2]), off = Math.hypot(wolfAt[0] - w.x, wolfAt[2] - w.z);
        if (w.p.talk !== undefined) { const o = walkers[w.p.talk]; look = clamp(face(o.x, o.z), -0.9, 0.9) * 0.75 + 0.06 * Math.sin(time * 1.3 + w.seed); nod += 0.05 * Math.sin(time * 2.3 + w.seed) * say(w); }
        if ((w.p.looks || off < 2.6) && off < 16 && Math.abs(wolf) < 1.9 && !(w.p.talk !== undefined && Math.sin(time * 0.23 + w.seed) > 0.2)) { const most = w.p.is === 'crone' ? 0.3 : 1.05; look = clamp(wolf, -most, most); nod = 0.02; rate = 2.6; } // her shawl does not turn with her head
        const k = dt ? Math.min(1, rate * dt) : 1; w.look += (look - w.look) * k; w.nod += (nod - w.nod) * k; w.say += ((w.p.talk !== undefined ? say(w) : 0) - w.say) * (dt ? Math.min(1, 2.5 * dt) : 1);
        pose(w, dt, time); w.at[0] = w.x; w.at[1] = 0; w.at[2] = w.z; w.at[3] = w.turn;
        if (w.lamp) { const m = w.bones, q = w.flame, a = 16 * 12, c = Math.cos(w.turn), s = Math.sin(w.turn), k2 = w.scale, x = (m[a] * q[0] + m[a + 1] * q[1] + m[a + 2] * q[2] + m[a + 3]) * k2, y = (m[a + 4] * q[0] + m[a + 5] * q[1] + m[a + 6] * q[2] + m[a + 7]) * k2, z = (m[a + 8] * q[0] + m[a + 9] * q[1] + m[a + 10] * q[2] + m[a + 11]) * k2; w.lamp.x = w.x + x * c - z * s; w.lamp.y = y; w.lamp.z = w.z + x * s + z * c; }
      }
    }

    // ---- The body in motion ---------------------------------------------------------------------------------------
    const CARRY = 0.62; // share of a step in which a foot stands
    /* Where a foot is at phase q of its step: [forward, up, toe down], A: how far ahead it lands. */
    function step(q, A, lift) {
      if (q < CARRY) { const u = q / CARRY, up = smooth(0.66, 1, u); return [A * (1 - 2 * u), 0.050 * up, 0.50 * up - 0.24 * (1 - smooth(0, 0.16, u))]; }
      const u = (q - CARRY) / (1 - CARRY), e = u * u * (3 - 2 * u); return [A * (2 * e - 1), 0.050 * (1 - u) * (1 - u) + lift * Math.sin(Math.PI * u), 0.50 * (1 - smooth(0, 0.55, u)) - 0.24 * smooth(0.6, 1, u)];
    }
    function pose(w, dt, time) {
      const { J, bones } = w, a = w.walk, A = w.stride * 0.31 * a, ph = TAU * w.gait, idle = 1 - a, s = w.H / 1.72, sd = w.seed, put = (b, m) => bones.set(m, b * 12), old = w.d.face.age > 0.8;
      const rise = (old ? 0.022 : 0.045) * a, feet = {}; // the feet first: they do not slide
      for (const [n, q] of [['L', w.gait], ['R', (w.gait + 0.5) % 1]]) { const f = step(q, A, rise), k = J['ankle' + n]; feet[n] = { to: [k[0] * mix(1, 0.86, a), k[1] + f[1] * a, k[2] * mix(1, 0.15, a) + f[0]], tip: f[2] * a * (old ? 0.55 : 1) }; }
      const sway = 0.018 * a * Math.cos(ph - TAU * 0.31) + idle * 0.014 * Math.sin(time * 0.47 + sd);
      let down = 0; for (const n of ['L', 'R']) { const h = J['hip' + n], t = feet[n].to, r = (w.leg[n][0] + w.leg[n][1]) * 0.9965, dx = t[0] - h[0] - sway, dz = t[2] - h[2], top = t[1] + Math.sqrt(Math.max(0.01, r * r - dx * dx - dz * dz)); down = Math.min(down, top - h[1]); }
      const hipYaw = 0.10 * a * Math.cos(ph), tilt = 0.030 * a * Math.cos(ph - TAU * 0.31) + idle * 0.012 * Math.sin(time * 0.47 + sd);
      const hips = about(J.hips, mul(yaw(-hipYaw), roll(tilt)), [J.hips[0] + sway, J.hips[1] + down, J.hips[2]]); put(0, hips);
      const mid = [mix(J.hips[0], J.chest[0], 0.4), mix(J.hips[1], J.chest[1], 0.4), mix(J.hips[2], J.chest[2], 0.4)], breath = Math.sin(time * 1.5 + sd);
      const chest = mul(hips, about(mid, mul(yaw(hipYaw * 1.7 + w.look * 0.22), mul(pitch(0.035 * a * (1 - w.stoop) + 0.006 * breath + 0.012 * a * Math.cos(2 * ph)), roll(-tilt * 1.2))))); put(1, chest);
      const neck = [J.neck[0], J.neck[1] + 0.03, J.neck[2]]; put(2, mul(chest, about(neck, mul(yaw(w.look * 0.78 - hipYaw * 0.7), pitch(w.nod - 0.012 * a * Math.cos(2 * ph))))));
      const arm = {};
      for (const [n, b, sg] of [['L', 3, 1], ['R', 5, -1]]) {
        const S = J['shoulder' + n], E = J['elbow' + n], loose = w.free[n], c = Math.cos(ph); let up = loose ? sg * 0.34 * a * c + 0.03 * idle * Math.sin(time * 0.6 + sd + sg) : sg * 0.035 * a * c + 0.012 * breath, bend = loose ? 0.16 * a + 0.12 * a * Math.max(0, -sg * c) : 0.02 * a * Math.sin(ph * 2), out = 0;
        if (w.say > 0.01 && n === w.speaks) { // the hand that speaks: one that hangs is raised, one that is up already only beats time
          const beat = Math.sin(time * 3.1 + sd) * 0.6 + Math.sin(time * 5.3 + sd * 2) * 0.4, k = w.say * loose;
          if (loose) { up -= k * (0.32 + 0.10 * beat); bend += k * (1.18 + 0.26 * beat); out = k * 0.16; } else if (w.d.lamp === null) bend += w.say * 0.14 * beat;
        }
        arm[n] = mul(chest, about(S, mul(roll(sg * out), pitch(up)))); put(b, arm[n]); arm[n + 'f'] = mul(arm[n], about(E, pitch(-bend))); put(b + 1, arm[n + 'f']);
      }
      for (const [n, b, lag] of [['L', 7, 'lagL'], ['R', 10, 'lagR']]) {
        const h0 = J['hip' + n], k0 = J['knee' + n], a0 = J['ankle' + n], [l1, l2] = w.leg[n], h = on(hips, h0), t = feet[n].to, way = sub(t, h), d0 = len(way), d = Math.min(d0, (l1 + l2) * 0.9994), dir = unit(way), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        const m0 = sub(k0, h0), ax = unit(sub(a0, h0)), bent = sub(m0, ax.map((v) => v * dot(m0, ax))), pole0 = [bent[0] * 4 + (n === 'L' ? 0.02 : -0.02), bent[1] * 4, bent[2] * 4 + 0.22], pd = dot(pole0, dir), pole = unit([pole0[0] - dir[0] * pd, pole0[1] - dir[1] * pd, pole0[2] - dir[2] * pd]);
        const k = [h[0] + dir[0] * x + pole[0] * r, h[1] + dir[1] * x + pole[1] * r, h[2] + dir[2] * x + pole[2] * r], foot = [h[0] + dir[0] * d, h[1] + dir[1] * d, h[2] + dir[2] * d];
        const th = unit(sub(k, h)), th0 = unit(m0); put(b, about(h0, swingTo(th0, th), h)); put(b + 1, about(k0, swingTo(unit(sub(a0, k0)), unit(sub(foot, k))), k)); put(b + 2, about(a0, pitch(feet[n].tip), foot));
        const lead = Math.atan2(th[2], -th[1]) - Math.atan2(th0[2], -th0[1]), line = Math.atan2(dir[2], -dir[1]) - Math.atan2(ax[2], -ax[1]); // a short skirt goes with the thigh, a long one with the line from hip to ankle
        const want = mix(lead * (lead > 0 ? 1.06 : 0.86), line, 0.7 * w.long); w[lag] += (want - w[lag]) * (dt ? Math.min(1, 14 * dt) : 1);
        put(b === 7 ? 13 : 14, mul(hips, about(h0, mul(pitch(-w[lag]), roll((n === 'L' ? 1 : -1) * 0.012 * a + 0.006 * Math.sin(time * 1.1 + sd + b))))));
      }
      put(15, I); put(16, I); put(17, I);
      for (const [k, b] of [['swingA', 16], ['swingB', 17]]) { // what hangs from a hand or a yoke swings after it
        const o = w.swings[k]; if (!o) continue; const by = o.by === 4 ? arm.Lf : o.by === 6 ? arm.Rf : chest, q = on(by, o.at), kick = a * 0.9 * Math.cos(2 * ph + b), h = Math.min(dt, 0.04);
        if (dt) { o.vx += (-26 * o.x - 1.6 * o.vx + kick * 0.8 + 0.25 * Math.sin(time * 1.3 + sd)) * h; o.x += o.vx * h; o.vz += (-26 * o.z - 1.6 * o.vz + a * 0.8 * Math.sin(ph) + 0.2 * Math.sin(time * 0.9 + sd)) * h; o.z += o.vz * h; }
        put(b, about(o.at, mul(pitch(o.x), roll(o.z)), q));
      }
    }

    // ---- Light on each one: the few lamps that matter to him, wherever he is ------------------------------------
    /* The sixteen lamps of the picture are those round the wolf. Whoever is far off is lit by his own nearest ones, and by
     * the windows that are painted on the walls near him. */
    function light(w, time) {
      const x = w.at[0], y = 1.25, z = w.at[2], found = [], add = (lx, ly, lz, r, g, b, R, k) => { const d2 = (lx - x) ** 2 + (ly - y) ** 2 + (lz - z) ** 2, q = d2 / (R * R); if (q >= 1) return; const e = ((1 - q * q) ** 2 / (d2 + 1)) * (0.35 * r + 0.5 * g + 0.15 * b) * k; if (e > 0.0004) found.push([e, lx, ly, lz, R, r * k, g * k, b * k]); };
      lamps.forEach((l, i) => { const f = l.flicker ? 1 + l.flicker * (0.6 * Math.sin(time * 9.1 + i * 2.3) * Math.sin(time * 5.3 + i) + 0.4 * Math.sin(time * 23 + i * 5)) : 1; add(l.x, l.y, l.z, l.r, l.g, l.b, l.radius * 1.25, f); });
      for (const f of fills) add(f[0], f[1], f[2], f[3], f[4], f[5], f[6] * 1.2, 1);
      found.sort((a, b) => b[0] - a[0]); const least = found[LIGHTS] ? found[LIGHTS][0] : 0; w.rest.fill(0); w.light.fill(0); w.glow.fill(0);
      found.forEach((f, i) => { const k = i < LIGHTS ? 1 - least / f[0] : 0, left = (1 - k) * f[0]; for (let c = 0; c < 3; c++) w.rest[c] += (f[5 + c] / (0.35 * f[5] + 0.5 * f[6] + 0.15 * f[7])) * left; if (i < LIGHTS) { w.light.set([f[1], f[2], f[3], f[4]], i * 4); w.glow.set([f[5] * k, f[6] * k, f[7] * k, 0], i * 4); } }); // no lamp goes on or off with a jump
    }

    // ---- Shaders ------------------------------------------------------------------------------------------------------
    const VS = () => `${L.FRAME}
      layout(location=0) in vec4 aP;  // where at rest, in half millimetres; what it is made of
      layout(location=1) in vec4 aN;
      layout(location=2) in vec4 aK;  // two bones, share of the second of 63, how open to the sky
      uniform vec4 uBone[${BONES * 3}]; uniform vec4 uAt; uniform float uScale; uniform vec3 uDye[17];
      uniform vec4 uHead[3];
      out vec3 vP; out vec3 vN; out vec3 vR; out vec3 vH; out vec3 vC; out float vAo; flat out int vMat;
      void take(int b, float k, inout vec4 x, inout vec4 y, inout vec4 z) { x += uBone[b * 3] * k; y += uBone[b * 3 + 1] * k; z += uBone[b * 3 + 2] * k; }
      void bone(int b, float k, float left, inout vec4 x, inout vec4 y, inout vec4 z) { if (b == 15) { take(13, k * left, x, y, z); take(14, k * (1. - left), x, y, z); } else take(b, k, x, y, z); }
      void main() {
        vec4 p = vec4(aP.xyz * .0005, 1.); float w = aK.z / 63., left = smoothstep(-.14, .14, p.x); vec4 x = vec4(0.), y = x, z = x;
        bone(int(aK.x + .5), 1. - w, left, x, y, z); bone(int(aK.y + .5), w, left, x, y, z);
        vec3 q = vec3(dot(x, p), dot(y, p), dot(z, p)) * uScale, n = vec3(dot(x.xyz, aN.xyz), dot(y.xyz, aN.xyz), dot(z.xyz, aN.xyz));
        float c = cos(uAt.w), s = sin(uAt.w);
        vP = vec3(uAt.x + q.x * c - q.z * s, uAt.y + q.y, uAt.z + q.x * s + q.z * c); vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
        vR = p.xyz; vMat = int(aP.w + .5); vC = uDye[vMat]; vAo = aK.w / 255.; vH = vec3(dot(uHead[0], p), dot(uHead[1], p), dot(uHead[2], p));
        gl_Position = uViewProj * vec4(vP, 1.);
      }`;
    /* What everything is made of, and the face: the same for the lane and for the tavern. */
    const STUFF = `
      in vec3 vP; in vec3 vN; in vec3 vR; in vec3 vH; in vec3 vC; in float vAo; flat in int vMat; out vec4 o;
      uniform vec4 uFace;  // man, age, stubble, own number
      uniform vec4 uEyes;  // where he looks: right, up; how far the lids are open; how wide the head is
      uniform vec3 uHair;
      struct Stuff { vec3 c; vec3 N; float rough, f0, fuzz, ao; vec3 own; };
      /* The face, painted on in the head's own metres: x to his left, y up from the line of the eyes. */
      void face(inout Stuff s, vec3 q) {
        float man = uFace.x, age = uFace.y, bx = abs(q.x), sx = sign(q.x), aa = clamp(length(fwidth(q.xy)) * .7, .0004, .006), front = smoothstep(.030, .055, q.z);
        vec3 base = s.c; float n = texture(uNoise, q.xy * 9. + uFace.w).g - .5, fine = texture(uNoise, q.xy * 60.).r - .5;
        s.c *= 1. + n * .22 + fine * .10;
        // blood in the cheeks, the nose and the ears, shade in the sockets and beside the nose
        float cheek = exp(-dot(vec2(bx - .043, q.y + .034), vec2(bx - .043, q.y + .034)) / .00042), nose = exp(-dot(vec2(q.x, q.y + .042), vec2(q.x, q.y + .042)) / .00016) * smoothstep(.09, .10, q.z);
        s.c *= mix(vec3(1.), vec3(1.10, .76, .70), clamp((cheek * .50 + nose * .55) * front + smoothstep(.070, .080, bx) * .5, 0., 1.));
        s.c *= 1. - front * .34 * exp(-dot(vec2((bx - .030) * .75, q.y + .001), vec2((bx - .030) * .75, q.y + .001)) / .00016);
        // a day's beard
        float jaw = smoothstep(-.046, -.064, q.y + .25 * max(bx - .03, 0.)) + smoothstep(.0075, .003, abs(q.y + .0590)) * smoothstep(.030, .022, bx) * step(.06, q.z); s.c = mix(s.c, s.c * .52 + uHair * .10, clamp(jaw, 0., 1.) * uFace.z * (.62 + fine) * step(-.128, q.y));
        if (front > 0.) {
          // years: brow lines, crow's feet, bags, the folds from the nose down
          float line = (.5 + .5 * sin(q.y * 620. + n * 5. + bx * 22.)); line = smoothstep(.75, 1., line) * smoothstep(.034, .046, q.y) * smoothstep(.085, .070, q.y) * smoothstep(.046, .030, bx);
          float feet = smoothstep(.72, 1., .5 + .5 * sin(atan(q.y + .001, bx - .040) * 9.)) * smoothstep(.046, .051, bx) * smoothstep(.066, .056, bx) * smoothstep(.018, .008, abs(q.y));
          float bag = exp(-pow((q.y + .0125 + (bx - .031) * (bx - .031) * 9.) / .0024, 2.)) * smoothstep(.016, .010, abs(bx - .031));
          vec2 a0 = vec2(.0195, -.046), a1 = vec2(.0335, -.080), f = vec2(bx, q.y) - a0, g = a1 - a0; float fold = length(f - g * clamp(dot(f, g) / dot(g, g), 0., 1.)); fold = smoothstep(.0045, .0008, fold);
          s.c *= 1. - clamp((line * .40 + feet * .40 + bag * .34) * age + fold * (.10 + .34 * age) * mix(.62, 1., man), 0., .6) * front;
          // the eye: lids, white, iris, a dark line of lashes
          float ex = bx - .0312, arc = 1. - (ex / .0142) * (ex / .0142), ey = q.y + .0006, open = uEyes.z, up = .0066 * open * arc, lo = -.0044 * arc, in_ = smoothstep(-aa, aa, min(up - ey, ey - lo)) * step(0., arc);
          vec2 iris = vec2(ex - sx * uEyes.x * .0045, ey - .0006 - uEyes.y * .003); float r = length(iris);
          vec3 white = vec3(.34, .30, .265) * (1. - .35 * smoothstep(.006, .013, abs(ex))), col = mix(vec3(.050, .026, .012), vec3(.060, .082, .090), step(.55, fract(uFace.w * 7.13)));
          vec3 eye = mix(white, col, smoothstep(.0060 + aa, .0060 - aa, r)); eye = mix(eye, vec3(.004), smoothstep(.0027 + aa, .0027 - aa, r)); eye *= .45 + .55 * smoothstep(.0, .0045, up - ey);
          s.c = mix(s.c, eye, in_ * front); s.rough = mix(s.rough, .14, in_ * front); s.f0 = mix(s.f0, .04, in_ * front); s.fuzz *= 1. - in_;
          float wLash = .0011 + aa * .5, lash = exp(-pow((ey - max(up, lo + .0008)) / wLash, 2.)) * smoothstep(-.12, .15, arc); s.c = mix(s.c, uHair * .25 + .003, lash * mix(.80, .62, man) * front * .0011 / wLash * 1.25 * step(aa, .004) + lash * front * .25);
          s.c *= 1. - .30 * front * exp(-pow((ey - up - .0046) / .0013, 2.)) * step(0., arc) - .14 * front * exp(-pow((ey - lo) / .0014, 2.)) * step(0., arc);
          // brows
          float by = .0212 - man * .0014 + .0035 * smoothstep(.010, .036, bx) - .0070 * smoothstep(.036, .054, bx), th = mix(.0036, .0015, smoothstep(.016, .052, bx)) * mix(.62, 1.10, man) + aa * .4;
          float brow = smoothstep(th + aa, th * .4, abs(q.y - by)) * smoothstep(.008, .014, bx) * smoothstep(.055, .047, bx) * (.72 + .8 * fine); s.c = mix(s.c, uHair * .8 + base * .05, clamp(brow, 0., 1.) * mix(.62, .85, man) * front);
          // nostrils and mouth
          float hole = smoothstep(1.25, .6, length(vec2((bx - .0068) / .0038, (q.y + .0530) / .0026))) * step(.082, q.z); s.c *= 1. - mix(.36, .74, man) * hole * smoothstep(.0036, .0012, aa);
          float my = -.0707 - bx * bx * 2.4 + .0010 * smoothstep(.006, .0, bx), wide = .0245, top = my + .0072 * (1. - pow(bx / wide, 2.)) * (1. - .25 * smoothstep(.006, .0, bx)), low = my - .0092 * (1. - pow(bx / (wide * .92), 2.));
          float lips = smoothstep(-aa, aa * 1.5, min(top - q.y, q.y - low)) * step(bx, wide) * step(.066, q.z); s.c = mix(s.c, base * vec3(1.0, .42, .40), lips * mix(.85, .42, man) * (1. - .45 * age)); s.rough = mix(s.rough, .36, lips);
          float wm = .0011 + aa * .5, cut = exp(-pow((q.y - my) / wm, 2.)) * smoothstep(.0270, .0215, bx) * step(.066, q.z); s.c *= 1. - mix(.66, .82, man) * cut * min(1., .0016 / wm);
        }
      }
      Stuff stuff() {
        Stuff s; vec3 N = normalize(vN); s.ao = vAo; s.own = vec3(0.); if (!gl_FrontFacing) { N = -N; s.ao *= .42; } // the inner side of cloth lies in its own shade
        vec2 uv = vec2(vR.x + vR.z * .8, vR.y); vec3 big = texture(uNoise, uv * 1.7 + uFace.w).rgb - .5, weave = texture(uNoise, uv * vec2(11., 7.)).rgb - .5;
        s.N = N; s.rough = .78; s.f0 = .020; s.fuzz = .30; s.c = vC;
        if (vMat == 0) { s.rough = .46; s.f0 = .030; s.fuzz = .10; if (vH.z > .012 && vH.y > -.14) face(s, vH); else { s.c *= 1. + big.r * .3; s.c *= mix(vec3(1.), vec3(1.06, .84, .80), clamp(.5 + weave.g * 2., 0., 1.) * .5); } return s; }
        if (vMat <= 5 || vMat == 13) { // wool and linen: threads, folds that have worn pale, wet from the shoulders and from the hem
          s.c *= 1. + big.r * .55 + weave.r * .5; vec3 thread = texture(uNoise, uv * vec2(52., 38.)).rgb - .5; s.c *= 1. + thread.r * .55; s.N = normalize(N + (weave - N * dot(weave, N)) * (vMat == 13 ? 1.1 : .30) + (thread - N * dot(thread, N)) * .38); if (vMat == 13) { s.c *= .6 + 1.3 * (weave.g + .5); s.fuzz = .8; }
          float hem = smoothstep(.55, .02, vP.y - .12 * big.g), wet = clamp(hem + smoothstep(.35, .95, N.y) * .8 + big.b * .5, 0., 1.); s.c *= mix(1., .52, wet) * mix(vec3(1.), vec3(.86, .78, .68), hem * .7); s.rough = mix(.88, .66, wet); s.f0 = mix(.012, .022, wet); return s;
        }
        if (vMat == 7) { // hair: strands that fall from the parting, darker where it parts and between the locks
          float top = smoothstep(.02, .09, vH.y), across = mix(atan(vH.x, vH.z + .012) * .085, vH.z, top * .85), lock = texture(uNoise, vec2(across * 9., vH.y * .8 + vH.x * .5)).r - .5, hair = texture(uNoise, vec2(across * 62., vH.y * 1.6 + abs(vH.x) * 1.5)).g - .5, part = exp(-vH.x * vH.x / .000010) * smoothstep(.06, .09, vH.y) * (1. - uFace.x);
          s.c *= (1. + lock * 1.3 + hair * 1.5) * (1. - .55 * part); s.N = normalize(N + vec3(hair * .5 + lock * .5, 0., hair * .6 + lock * .4)); s.rough = .50; s.f0 = .035; s.fuzz = .35; return s;
        }
        if (vMat == 6) { s.c *= 1. + big.r * .8 + weave.r * .4; s.N = normalize(N + (big - N * dot(big, N)) * .22); s.rough = .40 + big.g * .2; s.f0 = .040; s.fuzz = .05; return s; }
        if (vMat == 9) { float a = sin(vR.y * 330.), b = sin((vR.x - vR.z) * 210.), k = a * b; s.c *= .72 + .38 * k + big.r * .7; s.N = normalize(N + (vec3(b, a, -b) * k) * .16); s.rough = .6; s.fuzz = .1; return s; } // withies and straw
        if (vMat == 10) { s.c *= 1. + big.r * .8; s.N = normalize(N + (weave - N * dot(weave, N)) * .12); s.rough = .32 + big.g * .2; s.f0 = .30; s.fuzz = 0.; return s; }
        if (vMat == 12) { float up = clamp(.5 + .5 * N.y, 0., 1.); s.own = vec3(5.2, 2.7, .95) * (.75 + .5 * big.r) * (1. - .35 * up); s.c = vec3(.1); s.fuzz = 0.; return s; }
        if (vMat == 16) { s.rough = .07; s.f0 = .03; s.N = normalize(N + big * .12); s.fuzz = 0.; return s; }
        if (vMat == 8) { float g = texture(uNoise, vec2((vR.x + vR.z) * 14., vR.y * 1.6)).r - .5; s.c *= 1. + g * 1.2; s.rough = .55; s.f0 = .030; s.fuzz = .05; return s; }
        s.c *= 1. + big.r * .5 + weave.r * .6; s.N = normalize(N + (weave - N * dot(weave, N)) * .22); s.rough = .7; return s; // sacking, bread, cord
      }`;
    const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${STUFF}
      uniform vec4 uBy[${LIGHTS}]; uniform vec4 uGlow[${LIGHTS}]; uniform vec3 uRest; uniform float uGone;
      void main() {
        clipMirror(vP); if (uGone > 0. && uGone > hash12(gl_FragCoord.xy)) discard;
        Stuff s = stuff(); vec3 V = normalize(uCam.xyz - vP), N = s.N; float round_ = vMat == 0 ? .60 : .30; if (vMat == 0) s.ao = mix(1., s.ao, .55); // light goes a little way through skin and round it
        float nv = max(dot(N, V), 0.), edge = pow(1. - nv, 3.), deep = s.ao * mix(.62, 1., smoothstep(0., 1.1, vP.y));
        vec3 c = s.c * mix(uGndAmb.rgb, uSkyAmb.rgb, N.y * .5 + .5) * deep + s.own;
        c += s.c * uRest * (.55 + .25 * N.y) * deep; // all the light that comes from too many places to count
        float nl = dot(N, uMoonDir.xyz); if (nl > 0.) { float sh = moonShadow(vP, N); c += uMoonCol.rgb * sh * (s.c * nl + min(ggx(N, V, uMoonDir.xyz, s.rough, s.f0), .5) * s.ao); }
        for (int i = 0; i < ${LIGHTS}; i++) {
          vec3 d = uBy[i].xyz - vP; float r2 = dot(d, d), x = r2 / (uBy[i].w * uBy[i].w + 1e-3), w = clamp(1. - x * x, 0., 1.); if (w <= 0. || uBy[i].w <= 0.) continue;
          vec3 Ld = d * inversesqrt(max(r2, 1e-4)), E = uGlow[i].rgb * (w * w / (r2 + 1.)); float l = dot(N, Ld), soft = clamp((l + round_) / (1. + round_), 0., 1.);
          c += E * (s.c * soft * soft * mix(1., deep, .75) + (l > 0. ? min(ggx(N, V, Ld, s.rough, s.f0), s.f0 > .1 ? 3. : 1.) : 0.) * mix(1., s.ao, .8) + (s.c * .8 + .012) * s.fuzz * edge * clamp(l + .55, 0., 1.) * s.ao);
        }
        float e = pow(1. - nv, 4.); c += .045 * e * (uMoonCol.rgb * max(dot(-V, uMoonDir.xyz), 0.) + uSkyAmb.rgb * .5) * s.ao; // the sky along his edge
        if (uMoonDir.w > .5) c = haze(c, vP);
        o = vec4(c, 1.);
      }`;
    /* The drinkers: by candle, lamp and hearth, the same lights that are painted on the room. */
    const ROOM_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${STUFF}
      void main() {
        clipMirror(vP); Stuff s = stuff(); vec3 V = normalize(uCam.xyz - vP), N = s.N; float edge = pow(1. - max(dot(N, V), 0.), 2.6), flick = .93 + .07 * sin(uCam.w * 11.) * sin(uCam.w * 6.3);
        vec3 c = s.c * vec3(${town.roomAmb.join(', ')}) * s.ao * 1.1;
        ${town.room.map((l) => `{ vec3 t = vec3(${turned(l[0], l[2]).toFixed(2)}, ${l[1].toFixed(2)}, ${l[2].toFixed(2)}) - vP; float r2 = dot(t, t); vec3 Ld = t * inversesqrt(r2 + 1e-4), E = vec3(${l[3].toFixed(2)}, ${l[4].toFixed(2)}, ${l[5].toFixed(2)}) / (.3 + r2 * 1.5) * flick;
          c += s.c * E * clamp(dot(N, Ld) * .85 + .15, 0., 1.) * (.3 + .7 * s.ao) + E * min(ggx(N, V, Ld, s.rough, s.f0), 2.) * s.ao * step(0., dot(N, Ld)) * .6;
          c += E * edge * clamp(dot(N, Ld) * .7 + .45, 0., 1.) * clamp(-dot(V, Ld) + .55, 0., 1.) * (.02 + s.c * .5) * s.ao; }`).join('\n        ')}
        if (uMoonDir.w > .5) c = haze(c, vP);
        o = vec4(c, 1.);
      }`;

    // ---- Drawing ------------------------------------------------------------------------------------------------------------
    function makeShapes() {
      const out = {}; for (const id in LOOK.folkData) { const d = LOOK.folkData[id], make = (p) => { const u = unpack(p, d.codes); return G.mesh({ attribs: [{ loc: 0, size: 4, type: gl.SHORT, data: u.pos }, { loc: 1, size: 4, type: gl.BYTE, normalized: true, data: u.nrm }, { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, data: u.key }], index: u.index }); }; out[id] = { near: make(d.near), far: make(d.far) }; }
      return out;
    }
    const seen = (m, x, z, wide) => { const cx = m[0] * x + m[4] + m[8] * z + m[12], cw = m[3] * x + m[7] + m[11] * z + m[15]; return cw > -1 && Math.abs(cx) < cw + wide; };
    function one(f, w, mesh, pass) {
      const u = f.u, d = w.d; gl.uniform4fv(u.uBone, w.bones); gl.uniform4fv(u.uAt, w.at); gl.uniform1f(u.uScale, w.scale);
      if (pass !== 'shadow') {
        const k = 1 / d.face.k, h = d.face.at.map((v) => v / 1000), blink = Math.sin(w.now * 0.9 + w.seed * 5) * Math.sin(w.now * 0.37 + w.seed * 3) > 0.93 ? 0.1 : 1;
        w.head = w.head || new Float32Array([d.face.u, d.face.v, d.face.w].flatMap((a) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, h) * k]));
        gl.uniform4fv(u.uHead, w.head); gl.uniform3fv(u.uDye, w.dye); gl.uniform3f(u.uHair, w.dye[21], w.dye[22], w.dye[23]);
        gl.uniform4f(u.uFace, d.face.man, d.face.age, d.face.stubble, w.seed); gl.uniform4f(u.uEyes, clamp(w.look * 0.5, -0.7, 0.7) + 0.25 * Math.sin(w.now * 0.7 + w.seed), 0.0, (d.face.age > 0.8 ? 0.62 : 0.80) * blink, d.face.wide);
      }
      mesh.draw();
    }
    function paint(list, pass, sharp) {
      const p = prog.folk; p.use();
      for (const w of list) {
        if (!w.shown || w.gone >= 1) continue; gl.uniform4fv(p.u.uBy, w.light); gl.uniform4fv(p.u.uGlow, w.glow); gl.uniform3fv(p.u.uRest, w.rest); gl.uniform1f(p.u.uGone, w.gone);
        one(p, w, pass === 'scene' && w.off < sharp ? shapes[w.p.is].near : shapes[w.p.is].far, pass);
      }
    }
    return LOOK.folk = { // also for the tools
      near: walkers,
      init(ctx) {
        G = ctx.G; gl = ctx.gl; shapes = makeShapes(); walkers.length = 0; clock = -1;
        PEOPLE.forEach((p, i) => walkers.push(person(p, i))); for (const w of walkers) { if (w.p.arm !== undefined) walkers[w.p.arm].mate = w; if (w.lamp) lamps.push(w.lamp); }
        drinkers = DRINK.map(([is, x, z, turn, dye], i) => { const w = person({ is, dye }, i + 40); start(w); w.gait = 0.31; w.at.set([turned(x, z), town.floor, z, turn]); return w; });
        prog = { folk: G.program('people', VS(), FS()), room: G.program('drinkers', VS(), ROOM_FS()), depth: G.program('people depth', VS(), L.DEPTH_FS) }; move(0, 0);
      },
      update: move,
      /* pass: 'shadow', 'mirror' or 'scene'. Culling is off while this is called. */
      draw(pass, frame) {
        const f = frame.focus, eye = frame.camera.eye, vp = frame.camera.viewProj, time = frame.time, sharp = frame.quality.name === 'low' ? 6.5 : 11; wolfAt[0] = f[0]; wolfAt[2] = f[2];
        const flat = (x, z) => Math.hypot(x - eye[0], z - eye[2]);
        if (pass === 'shadow') { // once a picture, before the first pass
          for (const w of walkers) {
            w.now = time; w.off = flat(w.at[0], w.at[2]); w.shown = seen(vp, w.at[0], w.at[2], 1.9 * Math.max(frame.camera.proj[0], 0.5)); if (w.shown) light(w, time);
            const ax = f[0] - eye[0], az = f[2] - eye[2], tx = w.at[0] - eye[0], tz = w.at[2] - eye[2], u = clamp((tx * ax + tz * az) / Math.max(ax * ax + az * az, 1e-3), 0, 1), off = Math.hypot(tx - ax * u, tz - az * u);
            w.gone = Math.max(1 - smooth(1.2, 1.7, w.off), (1 - smooth(0.80, 1.15, off)) * (1 - smooth(0.85, 0.97, u))); // whoever stands between the wolf and the eye fades out
          }
          for (const w of drinkers) { w.now = time; const s = w.seed; w.look = 0.42 * Math.sin(time * 0.37 + s) * Math.sin(time * 0.13 + s * 2); w.nod = 0.05 * Math.sin(time * 0.51 + s); w.off = flat(w.at[0], w.at[2]); w.say = w.p.is === 'tale' ? 1 : 0; pose(w, 0, time); w.shown = seen(vp, w.at[0], w.at[2], 1.9); }
          prog.depth.use(); for (const w of walkers) if (Math.hypot(w.at[0] - f[0], w.at[2] - f[2]) < 15 && w.gone < 0.5) one(prog.depth, w, shapes[w.p.is].far, pass);
          return;
        }
        paint(walkers, pass, sharp);
        prog.room.use(); for (const w of drinkers) if (w.shown) one(prog.room, w, pass === 'scene' && w.off < sharp ? shapes[w.p.is].near : shapes[w.p.is].far, pass);
      },
      /* For tools/people_stage.html: one figure put somewhere, and a list of them drawn with whatever light they were given. */
      stand(q) {
        const like = PEOPLE.find((p) => p.is === q.id) || {}, w = person({ is: q.id, speed: like.speed }, 7); start(w); w.walk = q.walk || 0; w.gait = q.gait || 0; w.look = q.look || 0; w.say = q.say || 0; w.now = q.time || 1;
        for (let i = 0; i < 30; i++) pose(w, 1 / 30, w.now); w.at.set([q.at[0], q.at[1], q.at[2], q.turn || 0]); return w;
      },
      show(list) { paint(list, 'scene', 50); },
      /* For tools/people_shot.js check: who stands too close to whom or to what, and by how much. */
      crowded() {
        const bad = []; walkers.forEach((a, i) => {
          walkers.forEach((b, k) => { if (k <= i || a.p.arm === k || b.p.arm === i) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.5) bad.push([a.p.is + i + '/' + b.p.is + k, d]); });
          for (const t of THINGS) { const d = Math.hypot(a.x - center(t[1]) - t[0], a.z - t[1]) - t[2]; if (d < 0.17) bad.push([a.p.is + i + '/thing at ' + t[1], d]); }
          const lat = a.x - center(a.z); if (lat < -2.8 || lat > 2.75) bad.push([a.p.is + i + '/wall', 2.75 - Math.abs(lat)]);
        }); return bad;
      },
    };
  };
})(window);
