/* Everything that is alive, built from round-ended cones.
 *
 * The man and the wolf are the same list of parts in two arrangements. That is what lets
 * the change at dusk be a change of shape and not a cut from one body to another. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, hex = WW.hex, mixc = WW.mixc, { clamp, lerp, wrap } = WW.m;
  const { sin, cos, sqrt, abs, max, min, PI } = Math, TAU = PI * 2, M = 40;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const NAMES = ('pelvis belly ribs hackle yoke neck skull muzzle nose jaw earL earR eyeL eyeR cheekL cheekR uarmL uarmR farmL farmR handL handR ' +
    'thighL thighR shinL shinR metaL metaR toeL toeR tail1 tail2 tail3 cloth cap cowl').split(' ');
  const N = NAMES.length, I = Object.fromEntries(NAMES.map((n, i) => [n, i])), buf = () => new Float32Array(N * 8);
  const LR = ['L', 'R'];
  function put(b, name, p, q, ra, rb) { const o = I[name] * 8; b[o] = p[0]; b[o + 1] = p[1]; b[o + 2] = p[2]; b[o + 3] = ra; b[o + 4] = q[0]; b[o + 5] = q[1]; b[o + 6] = q[2]; b[o + 7] = rb; }

  /* Where the middle joint goes, in the plane of up and forward. */
  function bend(u0, f0, u1, f1, l1, l2) {
    let eu = u1 - u0, ef = f1 - f0; const L = sqrt(eu * eu + ef * ef) || 1, D = min(L, (l1 + l2) * 0.998); eu /= L; ef /= L;
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = sqrt(max(0, l1 * l1 - a * a));
    return [u0 + eu * a + ef * h, f0 + ef * a - eu * h, u0 + eu * D, f0 + ef * D];
  }

  /* A person 68 units tall. m: x, y, z, a heading, ph stride phase, amp stride 0..1, len stride length,
   * lean, crouch, fall (quarter turn onto the face, minus for the back), nod, turn, arms, k size, broad, hem, hood */
  function man(b, m) {
    const ca = cos(m.a), sa = sin(m.a), th = m.fall || 0, ct = cos(th), st = sin(th), k = m.k || 1, w = m.broad || 1;
    const ox = m.x - ca * st * 32 * k, oy = m.z + abs(st) * 6.5, oz = m.y - sa * st * 32 * k;
    const W = (r, u, f) => [ox + (-sa * r + ca * st * u + ca * ct * f) * k, oy + (ct * u - st * f) * k, oz + (ca * r + sa * st * u + sa * ct * f) * k];
    const amp = m.amp || 0, A = amp * min(17, (m.len || 56) / TAU), run = clamp(((m.len || 56) - 56) / 54, 0, 1) * amp;
    const uh = 34 - (m.crouch || 0) * 14 - A * A / 62 - run * 1.5 + abs(sin(m.ph)) * amp * 1.2, le = (m.lean || 0) + run * 0.22, cl = cos(le), sl = sin(le);
    const T = (r, u, f) => W(r, uh + 1 + (u - 35) * cl - f * sl, f * cl + (u - 35) * sl);
    const tw = m.turn || 0, no = (m.nod || 0) - le * 0.75, cw = cos(tw), sw = sin(tw), cn = cos(no), sn = sin(no);
    const H = (r, u, f) => { const r1 = r * cw + f * sw, f1 = f * cw - r * sw, d = u - 58; return T(r1, 58 + d * cn - f1 * sn, f1 * cn + d * sn); };
    put(b, 'pelvis', T(0, 34, 0), T(0, 38, 0), 6.3 * k * w, 6.4 * k * w); put(b, 'belly', T(0, 38, 0.2), T(0, 46, 0.6), 6.4 * k * w, 7 * k * w);
    put(b, 'ribs', T(0, 47, 0.5), T(0, 53, 0), 7.5 * k * w, 6.6 * k * w); put(b, 'hackle', T(0, 45, -1.5), T(0, 53, -1.6), 6 * k, 5.6 * k);
    put(b, 'yoke', T(-6.4 * w, 54, -0.4), T(6.4 * w, 54, -0.4), 3.5 * k, 3.5 * k); put(b, 'neck', T(0, 54, 0), H(0, 60, 0.6), 3 * k, 2.8 * k);
    put(b, 'skull', H(0, 62.6, 0.4), H(0, 65, 0), 4.2 * k, 4.3 * k); put(b, 'muzzle', H(0, 62, 2.2), H(0, 61.7, 4.3), 2.7 * k, 1.1 * k); put(b, 'nose', H(0, 62.2, 4.7), H(0, 62.0, 4.9), 0.7 * k, 0.7 * k);
    put(b, 'jaw', H(0, 60.4, 1.2), H(0, 59.8, 2.9), 2.7 * k, 1.9 * k);
    put(b, 'cap', H(0, 64.6, m.hood ? -1.7 : -0.8), H(0, 66.6, -1.5), (m.hood ? 5.2 : 4.55) * k, (m.hood ? 4.6 : 4.0) * k); put(b, 'cowl', H(0, 56.2, -1.4), H(0, 61, -2.6), (m.hood ? 5.4 : 2.6) * k, (m.hood ? 4.7 : 2.4) * k);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, S = LR[i], ph = m.ph + (i ? PI : 0);
      put(b, 'ear' + S, H(4.1 * s, 62.8, 0), H(4.5 * s, 63.8, -0.2), 1 * k, 0.7 * k); put(b, 'eye' + S, H(1.7 * s, 63.4, 3.9), H(1.7 * s, 63.4, 4), 0.55 * k, 0.55 * k); put(b, 'cheek' + S, H(1.7 * s, 61.4, 1.9), H(1.7 * s, 61.4, 1.9), 2.4 * k, 2.4 * k);
      const f = A * sin(ph) + (m.crouch || 0) * (i ? 5 : -3), up = max(0, cos(ph)) * amp * (4 + run * 9), stiff = m.limp && i ? 0.35 : 1, q = bend(uh, 0, 3.3 + up * stiff, f * (m.limp && i ? 0.6 : 1), 17.2, 15.8), r = 3.5 * s;
      put(b, 'thigh' + S, W(r, uh, 0), W(r * 1.05, q[0], q[1]), 3.7 * k * w, 2.7 * k); put(b, 'shin' + S, W(r * 1.05, q[0], q[1]), W(r, q[2], q[3]), 2.9 * k, 1.9 * k);
      const tip = up * 0.35; put(b, 'meta' + S, W(r, q[2] - 0.8, q[3] - 0.8), W(r * 1.1, q[2] - 1.5 - tip, q[3] + 4.8), 2.2 * k, 1.8 * k); put(b, 'toe' + S, W(r * 1.1, q[2] - 1.5 - tip, q[3] + 4.8), W(r * 1.15, q[2] - 1.7 - tip * 1.4, q[3] + 7.6), 1.8 * k, 1.3 * k);
      const arm = m.arms && m.arms[i], a = arm ? arm[0] : -sin(ph) * (0.5 + run * 0.5) * amp, e = arm ? arm[1] : 0.22 + run * 1.2, o = (arm && arm[2] !== undefined ? arm[2] : 0.1) * s, sh = [7.8 * s * w, 54, -0.2];
      const el = [sh[0] + o * 12.4, sh[1] - cos(a) * 12.4 * cos(o), sh[2] + sin(a) * 12.4], o2 = o * 0.4, wr = [el[0] + o2 * 11.4, el[1] - cos(a + e) * 11.4, el[2] + sin(a + e) * 11.4], ha = [wr[0], wr[1] - cos(a + e) * 3, wr[2] + sin(a + e) * 3];
      put(b, 'uarm' + S, T(...sh), T(...el), 2.9 * k * w, 2.3 * k * w); put(b, 'farm' + S, T(...el), T(...wr), 2.3 * k * w, 1.7 * k); put(b, 'hand' + S, T(...wr), T(...ha), 1.9 * k, 1.5 * k);
    }
    const hem = m.hem === undefined ? 23 : m.hem; put(b, 'cloth', T(0, 40, 0), W(0, hem + (uh - 34) * 0.4, A * 0.10 + (m.crouch || 0) * 3), 7.1 * k * w, ((hem < 15 ? 10.4 : 8.5) + A * 0.22 + (m.crouch || 0) * 2) * k * w);
    for (let i = 1; i < 4; i++) put(b, 'tail' + i, T(0, 35, -5), T(0, 35, -5.2), 0.4 * k, 0.4 * k);
    return b;
  }

  /* The wolf, hung on the skeleton. `to` turns metres into places in the town. */
  const q = [0, 0, 0];
  function wolf(b, B, to, tail, thin) {
    const at = (bone, x, y, f) => { B.point(bone, x, y, f, q); return to(q[0] * M, q[1] * M, q[2] * M); }, s = B.size * M, t = thin || 1;
    put(b, 'pelvis', at('hips', 0, 0.80, -0.62), at('loin', 0, 0.84, -0.16), 0.145 * s * t, 0.158 * s * t); put(b, 'belly', at('hips', 0, 0.83, -0.44), at('chest', 0, 0.80, 0.12), 0.148 * s * t, 0.198 * s * t);
    put(b, 'ribs', at('loin', 0, 0.80, -0.06), at('chest', 0, 0.75, 0.38), 0.170 * s * t, 0.212 * s * t); put(b, 'hackle', at('loin', 0, 0.90, -0.12), at('chest', 0, 0.96, 0.40), 0.115 * s * t, 0.180 * s * t);
    put(b, 'yoke', at('chest', -0.11, 0.86, 0.36), at('chest', 0.11, 0.86, 0.36), 0.15 * s * t, 0.15 * s * t); put(b, 'neck', at('chest', 0, 0.90, 0.38), at('neck', 0, 0.89, 0.78), 0.215 * s * t, 0.142 * s * t);
    put(b, 'skull', at('head', 0, 0.885, 0.84), at('head', 0, 0.87, 0.97), 0.122 * s, 0.098 * s); put(b, 'muzzle', at('head', 0, 0.840, 1.00), at('head', 0, 0.812, 1.26), 0.072 * s, 0.045 * s);
    put(b, 'nose', at('head', 0, 0.828, 1.285), at('head', 0, 0.828, 1.300), 0.027 * s, 0.024 * s); put(b, 'jaw', at('jaw', 0, 0.785, 0.93), at('jaw', 0, 0.765, 1.18), 0.055 * s, 0.032 * s);
    put(b, 'cap', at('head', 0, 0.93, 0.80), at('head', 0, 0.92, 0.88), 0.09 * s, 0.09 * s); put(b, 'cowl', at('chest', 0, 1.00, 0.34), at('head', 0, 0.94, 0.80), 0.155 * s * t, 0.098 * s * t);
    for (let i = 0; i < 2; i++) {
      const k = i ? 1 : -1, S = LR[i];
      put(b, 'ear' + S, at('ear' + S, 0.075 * k, 0.965, 0.86), at('ear' + S, 0.112 * k, 1.125, 0.825), 0.045 * s, 0.009 * s); put(b, 'eye' + S, at('head', 0.064 * k, 0.905, 1.035), at('head', 0.060 * k, 0.905, 1.045), 0.0165 * s, 0.0165 * s);
      put(b, 'cheek' + S, at('head', 0.085 * k, 0.83, 0.86), at('neck', 0.12 * k, 0.80, 0.70), 0.085 * s, 0.09 * s * t);
      put(b, 'uarm' + S, at('armF' + S, 0.165 * k, 0.76, 0.36), at('armF' + S, 0.205 * k, 0.46, 0.225), 0.105 * s * t, 0.058 * s); put(b, 'farm' + S, at('foreF' + S, 0.205 * k, 0.46, 0.225), at('foreF' + S, 0.205 * k, 0.115, 0.34), 0.056 * s, 0.036 * s);
      put(b, 'hand' + S, at('pawF' + S, 0.205 * k, 0.095, 0.35), at('pawF' + S, 0.205 * k, 0.045, 0.50), 0.042 * s, 0.045 * s);
      put(b, 'thigh' + S, at('thigh' + S, 0.135 * k, 0.75, -0.50), at('thigh' + S, 0.180 * k, 0.43, -0.365), 0.145 * s * t, 0.072 * s); put(b, 'shin' + S, at('shin' + S, 0.180 * k, 0.43, -0.365), at('foot' + S, 0.180 * k, 0.285, -0.69), 0.066 * s, 0.037 * s);
      put(b, 'meta' + S, at('foot' + S, 0.180 * k, 0.285, -0.69), at('foot' + S, 0.180 * k, 0.05, -0.47), 0.036 * s, 0.034 * s); put(b, 'toe' + S, at('foot' + S, 0.180 * k, 0.045, -0.47), at('foot' + S, 0.180 * k, 0.040, -0.36), 0.040 * s, 0.040 * s);
    }
    let p = at('hips', 0, 0.85, -0.70); const d0 = at('hips', 0, 0.85, -1.20), base = [d0[0] - p[0], d0[1] - p[1], d0[2] - p[2]];
    for (let i = 1; i < 4; i++) { // the tail follows late and hangs
      const e = tail[i - 1], n = [p[0] + base[0] * 0.44 + e[0] * i * 0.5, p[1] + base[1] * 0.44 - s * (0.05 + 0.05 * i) + e[1] * i * 0.4, p[2] + base[2] * 0.44 + e[2] * i * 0.5];
      put(b, 'tail' + i, p, n, [0, 0.055, 0.080, 0.085][i] * s, [0, 0.080, 0.085, 0.022][i] * s); p = n;
    }
    return b;
  }

  // ---- What each part is coloured -------------------------------------------
  const paint = (def, over) => { const o = NAMES.map(() => def); for (const k in over) for (const n of NAMES) if (n === k || n.slice(0, -1) === k) o[I[n]] = over[k]; return o; };
  const skin = hex('#d3a27d'), eye = hex('#1b1410');
  function dress(shirt, hose, head, face, boots) { return paint(shirt, { skull: face || skin, muzzle: face || skin, nose: face || skin, jaw: face || skin, ear: face || skin, cheek: face || skin, neck: face || skin, eye, hand: face || skin, thigh: hose, shin: hose, meta: boots || hex('#3a2c20'), toe: boots || hex('#3a2c20'), cap: head, cowl: head, tail: hose }); }
  const FUR = paint(hex('#2a2b30'), { ribs: hex('#292a2f'), hackle: hex('#1b1c20'), cowl: hex('#1d1e22'), yoke: hex('#222328'), cap: hex('#202126'), tail: hex('#232429'), uarm: hex('#26272c'), farm: hex('#202125'), hand: hex('#1a1b1f'), thigh: hex('#26272c'), shin: hex('#202125'), meta: hex('#1c1d21'), toe: hex('#1a1b1f'), muzzle: hex('#33343a'), jaw: hex('#3f4046'), cheek: hex('#34353b'), nose: hex('#0a0a0c'), eye: hex('#ffd75e'), ear: hex('#1f2024') });
  const hair = hex('#51371f'), hose = hex('#54483a');
const FARMER = dress(hex('#b8792a'), hose, hair), BEAR = paint(hex('#4a3322'), { muzzle: hex('#7a5a3c'), jaw: hex('#6a4e34'), nose: hex('#0a0a0c'), eye: hex('#1b1410'), hand: hex('#2e2016'), toe: hex('#2e2016'), hackle: hex('#3d2a1c') });
  const HATS = ['#e6dfcf', '#5e503e', '#2a2320', '#4b4f66', '#ddd3c0', '#7a4a2a', '#51371f', '#3c4a34'], TOPS = ['#cdbb94', '#6f5f49', '#4f4440', '#3c4056', '#9c4c3a', '#46698f', '#b8792a', '#5a6b46', '#7d5a78', '#a8763e', '#8a3a2c', '#64707c'], LEGS = ['#7a6b58', '#544839', '#3b3430', '#33364a', '#7d3c2e', '#5b5347'], SKIN = ['#d3a27d', '#c48e68', '#e0b48f', '#a8744e', '#8a5a3c'];
  /* Everybody gets their own clothes and build out of one number. */
  function outfit(n) { const p = (l, k) => hex(l[((n / k) | 0) % l.length]), hood = (n >> 3) % 3 === 0; return { c: dress(p(TOPS, 1), p(LEGS, 7), p(HATS, 11), p(SKIN, 13)), hood, hem: [23, 21, 12, 5, 6][(n >> 5) % 5], broad: 0.94 + ((n >> 2) % 7) * 0.05, k: 0.93 + ((n >> 4) % 6) * 0.025, lean: (n >> 6) % 9 === 0 ? 0.3 : 0.02 }; }
  const WATCH = { c: dress(hex('#7c3329'), hex('#3d3a38'), hex('#7d838c')), broad: 1.14, hem: 20 }, BOW = { c: dress(hex('#31506b'), hex('#3d3a38'), hex('#7d838c')), broad: 1.06, hem: 20 };
  const KNIGHT = dress(hex('#23252b'), hex('#1b1c20'), hex('#2f323a'), hex('#2f323a'), hex('#1b1c20')), HUNTER = dress(hex('#3f4a30'), hex('#4a3a28'), hex('#5a4630'));

  WW.makeFigures = function (G) {
    const mem = {}, looks = {}, A = buf(), B1 = buf(), B2 = buf(), from = buf(), shown = buf();
    const beast = new WW.BeastPose({ size: 0.9, seed: 3 }), pit = new WW.BeastPose({ size: 1.25, seed: 9 }), tail = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], still = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    const P = { mode: '', blend: 0, vis: 0.9, head: 0, turn: 0, climbed: 0, last: null, ph: 0, speed: 0 };
    function emit(b, c, o) { const { rim = 0, fade = 0, glow = 0 } = o; for (let i = 0; i < N; i++) { const k = i * 8; if (b[k + 3] < 0.06 && b[k + 7] < 0.06) continue; G.cap(b[k], b[k + 1], b[k + 2], b[k + 4], b[k + 5], b[k + 6], b[k + 3], b[k + 7], c[i], (i === I.eyeL || i === I.eyeR) ? glow : 0, 0, rim, fade); } }
    const hand = (b, S) => { const k = I['hand' + S] * 8; return [b[k + 4], b[k + 5], b[k + 6]]; }, ease = (m, k, to, rate, dt) => { m[k] = (m[k] || 0) + (to - (m[k] || 0)) * (1 - Math.exp(-rate * dt)); };
    function gait(id, x, y, dt) { const m = mem[id] || (mem[id] = { x, y, ph: 0, v: 0, fall: 0, len: 56 }), d = Math.hypot(x - m.x, y - m.y); if (d > 60) { m.x = x; m.y = y; return m; } if (dt > 0) { m.v += (d / dt - m.v) * (1 - Math.exp(-12 * dt)); m.len = lerp(56, 110, clamp((m.v - 60) / 75, 0, 1)); m.ph = (m.ph + (d / m.len) * TAU) % TAU; } m.x = x; m.y = y; return m; }
    /* Somebody far away: four shapes. */
    function speck(at, a, c, down) { G.low = true; const z = at.z, x = at.x, y = at.y; if (down) { G.cap(x, z + 7, y, x + cos(a) * 40, z + 6, y + sin(a) * 40, 7, 5, c[I.ribs]); } else { G.cap(x, z + 4, y, x, z + 30, y, 4.5, 6, c[I.thighL]); G.cap(x, z + 26, y, x, z + 52, y, 8.5, 7, c[I.cloth]); G.cap(x, z + 62, y, x, z + 65, y, 4.6, 4.6, c[I.cap]); } G.low = false; }

    function person(s, o, at, dt, far, night) { const L = looks[o.id] || (looks[o.id] = outfit(o.look)), down = o.hp <= 0 || o.mode === 'down'; if (far) { speck(at, o.heading, L.c, down); return; } const m = gait(o.id, at.x, at.y, dt), scared = o.mode === 'flee', w = sin(s.time * 17 + o.id) * 0.35; ease(m, 'fall', down ? -PI / 2 : 0, down ? 11 : 6, dt); ease(m, 'arms', scared ? 1 : 0, 12, dt); const q = m.arms || 0; man(A, { x: at.x, y: at.y, z: at.z, a: o.heading, ph: m.ph, amp: clamp(m.v / 40, 0, 1), len: m.len, lean: L.lean, fall: m.fall, arms: q > 0.05 ? [[lerp(0, 2.2 + w, q), 0.9, 0.35], [lerp(0, 2 - w, q), 1, 0.35]] : null, broad: L.broad, hem: L.hem, hood: L.hood, k: L.k }); emit(A, L.c, { rim: 0.35 * night }); }
    function guard(s, o, at, dt, far, night, lamps) { const L = o.kind === 'bow' ? BOW : WATCH, down = o.hp <= 0 || o.mode === 'down'; if (far) { speck(at, o.heading, L.c, down); return; } const m = gait(o.id, at.x, at.y, dt), hot = o.mode === 'chase' || o.mode === 'attack', u = o.mode === 'attack' ? 1 - clamp(o.wind / C.guard.wind, 0, 1) : 0; ease(m, 'fall', down ? -PI / 2 : 0, down ? 11 : 5, dt); ease(m, 'arms', hot ? 1 : 0, 10, dt); const jab = o.rest > C.guard.rest - 0.05 ? 1 : 0, thrust = u ? -0.9 * sin(min(1, u * 1.3) * PI / 2) : jab ? 0.9 : 0;
      man(A, { x: at.x, y: at.y, z: at.z, a: o.heading, ph: m.ph, amp: clamp(m.v / 40, 0, 1), len: m.len, lean: m.fall < -0.3 ? 0 : 0.06 + 0.16 * m.arms + jab * 0.25, fall: m.fall, broad: L.broad, hem: L.hem, arms: [[0.75, 1, 0.25], [lerp(0.35, 0.8, m.arms) + thrust, lerp(1, 0.5, m.arms), 0.18]] }); emit(A, o.hurt > 0.1 ? L.c.map((q) => mixc(q, [1, 0.9, 0.8], 0.5)) : L.c, { rim: 0.35 * night });
      const f = [cos(o.heading), sin(o.heading)], k = I.cap * 8, hx = A[k], hy = A[k + 1], hz = A[k + 2], steel = hex('#8e959e'); if (!down) { G.box(hx, hy + 1.5, hz, [15, 0, 0], [0, 1.5, 0], [0, 0, 15], steel, 0, 0, 0.6 * night); G.cap(hx, hy + 2, hz, hx, hy + 5, hz, 5.2, 2.6, steel); } const r = hand(A, 'R');
      if (o.kind === 'bow') { G.cap(r[0], r[1], r[2], r[0] + f[0] * 26, r[1] + 1, r[2] + f[1] * 26, 1.6, 1.2, hex('#5b4630')); G.cap(r[0] + f[0] * 22 - f[1] * 14, r[1] + 1, r[2] + f[1] * 22 + f[0] * 14, r[0] + f[0] * 22 + f[1] * 14, r[1] + 1, r[2] + f[1] * 22 - f[0] * 14, 1, 1, steel); }
      else { const up = lerp(1, 0.12, m.arms), a = [f[0] * sqrt(1 - up * up), up, f[1] * sqrt(1 - up * up)], e = down ? [r[0] + f[1] * 60, at.z + 2, r[2] - f[0] * 60] : [r[0] + a[0] * 52, r[1] + a[1] * 52, r[2] + a[2] * 52], g = down ? [r[0] - f[1] * 25, at.z + 2, r[2] + f[0] * 25] : [r[0] - a[0] * 30, max(at.z + 0.5, r[1] - a[1] * 30), r[2] - a[2] * 30]; G.cap(g[0], g[1], g[2], e[0], e[1], e[2], 1.05, 0.95, hex('#5b4630')); G.cap(e[0], e[1], e[2], e[0] + (e[0] - g[0]) * 0.17, e[1] + (e[1] - g[1]) * 0.17, e[2] + (e[2] - g[2]) * 0.17, 2.1, 0.2, u > 0 ? hex('#ffb070') : steel, u > 0 ? 1.2 : 0); }
      if (!down && night > 0) { const l = hand(A, 'L'), lx = l[0] + f[0] * 2, ly = l[1] - 6, lz = l[2] + f[1] * 2; G.box(lx, ly, lz, [4.4, 0, 0], [0, 6, 0], [0, 0, 4.4], hex('#ffc665'), 3.2 * night); G.sprite(lx, ly, lz, 30, [1, 0.72, 0.36], 0.55 * night, 0); lamps.push({ x: lx + f[0] * 5, y: ly + 4, z: lz + f[1] * 5, r: 620, dx: f[0] * 0.985, dy: -0.17, dz: f[1] * 0.985, cos: 0.6 }); } }
    function boss(s, o, at, dt, night) { const m = gait(o.id, at.x, at.y, dt), u = o.mode === 'strike' && o.wind > 0 ? 1 - clamp(o.wind / o.move.wind, 0, 1) : 0, down = o.hp <= 0; if (o.kind === 'bear') { pit.solve({ x: at.x / M, z: at.y / M, yaw: o.heading + PI / 2, speed: m.v / M, turn: 0, pose: down ? 'sleep' : u ? 'roar' : o.mode === 'fight' ? 'watch' : 'sit', look: [0, 0, 0.5] }, dt, () => at.z / M); wolf(B2, pit, (x, y, z) => [x, y, z], still, 1.45); emit(B2, BEAR, { rim: 0.5 * night, glow: 0 }); return; }
      const K = o.kind === 'knight'; ease(m, 'fall', down ? -PI / 2 : 0, 6, dt); const lift = u ? 2.4 * sin(u * PI / 2) : o.rest > 0.5 ? 0.3 : 0.9; man(A, { x: at.x, y: at.y, z: at.z, a: o.heading, ph: m.ph, amp: clamp(m.v / 40, 0, 1), len: m.len, lean: 0.08, fall: m.fall, broad: K ? 1.4 : 1.15, k: K ? 1.22 : 1.08, hem: K ? 12 : 20, hood: true, arms: [[lift, 0.7, 0.1], [lift, 0.7, 0.1]] }); emit(A, K ? KNIGHT : HUNTER, { rim: 0.9 * night }); const r = hand(A, 'R'), l = hand(A, 'L'), f = [cos(o.heading), sin(o.heading)], a = u ? 1.9 : 0.5, e = [r[0] + f[0] * 70 * sin(a), r[1] - 70 * cos(a) * (u ? 1 : -1), r[2] + f[1] * 70 * sin(a)]; G.cap(r[0], r[1], r[2], e[0], max(at.z + 2, e[1]), e[2], 2.4, 1.2, hex('#aeb6c0'), u ? 0.8 : 0, 0, 1); }
    function animal(s, o, at, dt, far) { const a = o.heading, f = [cos(a), sin(a)], r = [-f[1], f[0]], k = o.r, dead = o.hp <= 0, W = (x, h, z) => [at.x + r[0] * x + f[0] * z, at.z + h, at.y + r[1] * x + f[1] * z], cap = (p, q, ra, rb, c) => G.cap(...W(...p), ...W(...q), ra, rb, c); G.low = true; const t = s.time * 22 + o.id;
      if (o.kind === 'bird' || o.kind === 'owl') { const c = hex(o.kind === 'owl' ? '#a58a63' : ['#4a4f5a', '#6d7480', '#2a2a30'][o.look % 3]), w = o.mode === 'fly' ? sin(t) * 9 : -3, S = o.kind === 'owl' ? 1.7 : 1.1; cap([0, 5 * S, -5 * S], [0, 6 * S, 4 * S], 2.2 * S, 3 * S, c); cap([0, 9 * S, 6 * S], [0, 9 * S, 7 * S], 2.2 * S, 2 * S, c); if (o.mode === 'fly') for (const q of [-1, 1]) cap([q * 2 * S, 7 * S, 0], [q * 13 * S, 7 * S + w * S, -2], 2 * S, 0.7 * S, c); if (o.kind === 'owl') for (const q of [-1, 1]) G.cap(...W(q * 1.6, 15.5, 11), ...W(q * 1.6, 15.5, 11.4), 0.9, 0.9, hex('#ffd75e'), 2); }
      else if (o.kind === 'squirrel') { const c = hex('#a4552a'); cap([0, 4, -4], [0, 5, 3], 3, 2.6, c); cap([0, 8, 5], [0, 7.5, 7], 2.2, 1.4, c); cap([0, 5, -6], [0, 14, -9], 2, 3, c); }
      else { const D = { hare: ['#8d7455', 0.42], deer: ['#9a6a40', 1.15], boar: ['#3f342c', 0.85], cow: ['#7a5238', 1.2] }[o.kind], c = hex(D[0]), q = D[1], h = dead ? 8 : o.kind === 'boar' ? 20 : 30, m = gait(o.id, at.x, at.y, dt), sw = clamp(m.v / 60, 0, 1) * 9; cap([0, h * q, -14 * q], [0, h * q, 13 * q], 8.5 * q, 9 * q, c); const hy = o.kind === 'deer' ? 50 : o.kind === 'cow' ? 38 : o.kind === 'hare' ? 36 : 20; cap([0, (dead ? 8 : h) * q, 13 * q], [0, (dead ? 8 : hy) * q, 24 * q], 6 * q, 4.6 * q, c); cap([0, (dead ? 7 : hy) * q, 24 * q], [0, (dead ? 6 : hy - 3) * q, 32 * q], 4.6 * q, 2.6 * q, c); if (!dead) for (const [x, z, p] of [[-5, 11, 0], [5, 11, PI], [-5, -12, PI * 1.5], [5, -12, PI / 2]]) cap([x * q, (h - 6) * q, z * q], [x * q, 1, (z + sin(m.ph + p) * sw) * q], 3 * q, 1.7 * q, c); if (o.kind === 'hare') for (const x of [-1, 1]) cap([x * 1.6, 17, 10], [x * 2, 24, 8], 1.2, 0.8, c); if (o.kind === 'deer' && o.look % 2) for (const x of [-1, 1]) cap([x * 3, 62, 26], [x * 12, 84, 20], 1.2, 0.6, hex('#c9b79c')); } G.low = false; }
    function cart(s, c, at, dt) { const f = [cos(at.a), sin(at.a)], r = [-f[1], f[0]], oak = hex('#6b5238'), W = (u, h, v) => [at.x + f[0] * u + r[0] * v, h, at.y + f[1] * u + r[1] * v], bx = (u, h, v, l, t, w, col) => G.box(...W(u, h, v), [f[0] * l, 0, f[1] * l], [0, t, 0], [r[0] * w, 0, r[1] * w], col); bx(0, 30, 0, 108, 6, 50, oak); bx(0, 40, 24, 108, 14, 3, oak); bx(0, 40, -24, 108, 14, 3, oak); bx(-52, 40, 0, 3, 14, 48, oak); const m = mem[c.key] || (mem[c.key] = { roll: 0 }); m.roll += (c.v * dt) / 21; for (const v of [-29, 29]) for (let i = 0; i < 6; i++) { const a = m.roll + (i / 6) * TAU, b = a + TAU / 6; G.cap(...W(-8 + cos(a) * 20, 21 + sin(a) * 20, v), ...W(-8 + cos(b) * 20, 21 + sin(b) * 20, v), 1.9, 1.9, hex('#3f3022')); if (i < 3) G.cap(...W(-8 + cos(a) * 19, 21 + sin(a) * 19, v), ...W(-8 - cos(a) * 19, 21 - sin(a) * 19, v), 1.2, 1.2, oak); }
      if (c.load) for (let i = 0; i < 3; i++) G.cap(...W(-30 + i * 28, 42, 0), ...W(-28 + i * 28, 43, 6), 14, 13, hex(['#c9a94a', '#8a6b48', '#b9a883'][c.load - 1])); const hc = hex(['#5a4030', '#8a7458', '#3a3230'][c.key % 3]), q = m.roll * 0.6, sw = clamp(c.v / 60, 0, 1) * 10, cap = (a, b, ra, rb) => G.cap(...W(...a), ...W(...b), ra, rb, hc); cap([84, 48, 0], [120, 49, 0], 11, 12); cap([122, 52, 0], [140, 74, 0], 8, 6); cap([140, 74, 0], [154, 66, 0], 5.5, 3.4); for (const [u, v, p] of [[86, -6, 0], [86, 6, PI], [120, -6, PI * 1.5], [120, 6, PI / 2]]) cap([u, 42, v], [u + sin(q * 3 + p) * sw, 2, v], 4.4, 2.6); for (const v of [-14, 14]) G.cap(...W(54, 32, v), ...W(112, 44, v), 1.4, 1.2, oak); }

    /* The player: man, wolf, or somewhere between. */
    function player(s, me, dt, fade) {
      const p = s.player, w0 = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, now = s.time, sc = C.wolf.scale[p.size];
      if (!P.last || Math.hypot(P.last[0] - me.x, P.last[1] - me.y) > 90) { P.last = [me.x, me.y, me.z]; beast.reset(); P.mode = ''; P.head = p.heading; P.turn = 0; P.speed = 0; }
      const moved = Math.hypot(me.x - P.last[0], me.y - P.last[1]); P.last = [me.x, me.y, me.z]; if (dt > 0) { P.speed += (moved / dt - P.speed) * (1 - Math.exp(-16 * dt)); P.turn = p.turn; P.vis += (0.92 * sc - P.vis) * (1 - Math.exp(-3 * dt)); }
      const wall = p.state === 'climb' || p.state === 'hang', off = !p.ground && !wall && p.state !== 'pull', mode = w0 === 0 ? 'man' : wall ? 'climb' : off ? 'air' : 'ground'; if (mode !== P.mode) { if (P.mode) { for (let i = 0; i < N * 8; i++) from[i] = shown[i]; P.blend = 1; if (P.mode === 'climb' || mode === 'climb') beast.rehome = true; } P.mode = mode; }
      if (w0 > 0) { beast.size = P.vis; const pz = me.z / M, v = P.speed / M; let to = (x, y, z) => [x, y, z]; const pose = s.over && s.over.why === 'dead' ? 'sleep' : p.eat ? 'eat' : p.state === 'pull' ? 'climb' : p.brake > 0.4 ? 'stalk' : p.attack ? 'roar' : p.charge > 0.02 ? 'stalk' : p.low > 0.5 ? 'watch' : 'rear', a = { x: me.x / M, z: me.y / M, yaw: p.heading + PI / 2, speed: p.eat ? 0 : v, turn: P.turn, pose, freq: p.attack ? 4 : 1.8, look: p.eat ? [sin(now * 13) * 0.22, -0.1, 1] : [0, 0, 0.5] };
        if (wall) { const c = p.climb; P.climbed += abs(p.vz) * dt / M; const u0 = P.climbed, R = [-sin(p.heading), cos(p.heading)], bx = me.x - c.nx * p.r, by = me.y - c.ny * p.r; Object.assign(a, { x: 0, z: -u0, yaw: 0, speed: abs(p.vz) / M, turn: 0, pose: 'climb' }); to = (x, y, z) => [bx + R[0] * x + c.nx * y, me.z + 24 * P.vis / 0.9 - z - u0 * M, by + R[1] * x + c.ny * y]; beast.solve(a, dt, () => 0); }
        else { if (off) a.air = clamp(0.5 - p.vz / 700, 0, 1); beast.solve(a, dt, off ? () => pz : (x, z) => clamp(geo.floorAt(x * M, z * M, me.z + 20) / M, pz - 0.55, pz + 0.4)); }
        const sway = clamp(P.turn, -3, 3); for (let i = 0; i < 3; i++) { const l = (i + 1) * 1.7 * P.vis, t = [-sin(p.heading) * -sway * l + sin(now * 2.1 - i) * 1.2 * -sin(p.heading), clamp(P.speed / 40, 0, 5) + clamp(-p.vz / 60, -5, 6), cos(p.heading) * -sway * l + sin(now * 2.1 - i) * 1.2 * cos(p.heading)]; for (let k = 0; k < 3; k++) tail[i][k] += (t[k] - tail[i][k]) * (1 - Math.exp(-(9 - 2 * i) * dt)); } wolf(B1, beast, to, tail, 1); }
      if (w0 < 1) { const v = clamp(P.speed / 45, 0, 1), len = lerp(56, 110, clamp((P.speed - 70) / 130, 0, 1)); if (dt > 0) P.ph = (P.ph + (moved / len) * TAU) % TAU; const c = p.state === 'change' ? p.change : 0, pain = c > 0 ? sin(now * 23) * 0.08 * sin(PI * c) : 0; man(A, { x: me.x, y: me.y, z: me.z, a: p.heading, ph: P.ph, amp: p.ground ? v : 0.4, len, lean: 0.03 + c * 0.75 + pain, crouch: c * 0.55 + (p.stun > 0 ? 0.8 : 0) + p.crouch * 0.6 + p.charge * 0.5, nod: c * 0.4, arms: !p.ground ? [[0.6, 0.5, 0.6], [0.6, 0.5, 0.6]] : c > 0.05 ? [[c * 1.1 + pain * 4, 0.5 + c * 0.6, 0.2], [c - pain * 4, 0.5 + c * 0.6, 0.2]] : null, hem: 23, k: 1 }); }
      const src = w0 === 0 ? A : w0 === 1 ? B1 : B2, col = FARMER; let c = w0 === 0 ? col : FUR; if (w0 > 0 && w0 < 1) { c = []; for (let i = 0; i < N; i++) { const n = NAMES[i], [a, b] = /^(pelvis|belly|ribs|hackle|yoke|thigh|shin|meta|toe)/.test(n) ? [0.05, 0.72] : /^(uarm|farm|hand|cowl|neck)/.test(n) ? [0.18, 0.82] : /^tail/.test(n) ? [0.45, 0.95] : [0.34, 0.97], k = sm(a, b, w0), o = i * 8, puls = 1 + 0.05 * sin(now * 9 + i) * sin(PI * w0); for (let j = 0; j < 8; j++) B2[o + j] = lerp(A[o + j], B1[o + j], k) * (j % 4 === 3 ? puls : 1); c.push(mixc(col[i], FUR[i], sm(a + 0.05, b, w0))); } }
      P.blend = max(0, P.blend - dt / 0.17); const bl = P.blend * P.blend * (3 - 2 * P.blend); for (let i = 0; i < N * 8; i++) { const ax = i % 4, base = ax === 0 ? me.x : ax === 1 ? me.z : ax === 2 ? me.y : 0, rel = src[i] - base; shown[i] = lerp(rel, from[i], bl); B2[i] = shown[i] + base; }
      if (p.rage) { c = c.slice(); c[I.eyeL] = c[I.eyeR] = hex('#ff4a26'); } if (p.hurt > 0) c = c.map((q) => mixc(q, [0.75, 0.12, 0.08], min(1, p.hurt * 1.8))); emit(B2, c, { rim: w0 * 0.9, fade, glow: 5 * w0 }); return P;
    }
    return { person, guard, boss, animal, cart, player, P, beast, reset() { P.last = null; for (const k in mem) delete mem[k]; } };
  };
})(window);
