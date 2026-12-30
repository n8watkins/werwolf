/* What the hunt looks like. The rules are in js/hunt.js; here the world goes dark and cold, every living heart shows inside its chest, and the way each of them went hangs in the air behind them as a band of scent.
 * It hangs itself around the drawing of the view (js/view.js) only while he hunts: with the sense off nothing here costs anything. Drawing uses x, height, y.
 * A heart sits where the figure's chest really is: while somebody is drawn, the cone that is his chest is noted. Whoever is not drawn, because he is behind a wall or asleep in a house, gets the place the rules give him. */
(function (root) {
  const WW = root.WW, { hypot, min, max, abs, sin, cos, exp, PI } = Math, { clamp, lerp } = WW.m, ease = (k) => k * k * (3 - 2 * k), small = (id) => { const v = sin((id || 1) * 78.233) * 43758.5453; return v - Math.floor(v); };

  // ---- Where the chest is ----------------------------------------------------------
  /* Those of the animals whose first cone is the whole body. All others that go on four legs have the hips first and the chest second. */
  const LUMP = /^(rat|mouse|squirrel)$/, lump = (o) => LUMP.test(o.kind) || !!(WW.ANIMAL && WW.ANIMAL[o.kind] && WW.ANIMAL[o.kind].fly);
  /* Notes the cones while one figure is drawn and says which of them is the chest: { x, h, y the heart, u the way from the hips to the neck, r half as wide as the ribs }. */
  const cone = [new Float64Array(8), new Float64Array(8), new Float64Array(8)];
  function chestOf(G, beast, o, draw) {
    const cap = G.cap; let n = 0, thick = 0, plain = false;
    G.cap = (ax, ay, az, bx, by, bz, ra, rb, c, em, mat, rim, fade) => {
      if (n < 3) { const q = cone[G.low && !beast ? 2 : n]; if (n === 0) plain = G.low; if (!plain || beast || max(ra, rb) > thick) { thick = max(ra, rb); q[0] = ax; q[1] = ay; q[2] = az; q[3] = bx; q[4] = by; q[5] = bz; q[6] = ra; q[7] = rb; } n++; }
      cap.call(G, ax, ay, az, bx, by, bz, ra, rb, c, em, mat, rim, fade);
    };
    G.note = (b) => { const { I } = WW.parts; [I.pelvis, I.belly, I.ribs].forEach((k, i) => { [0, 1, 2, 4, 5, 6, 3, 7].forEach((from, j) => { cone[i][j] = b[k * 8 + from]; }); }); n = 3; plain = false; }; // somebody sculpted (js/folk.js) draws no cones, but stands on them
    try { draw(); } finally { G.cap = cap; G.note = null; } if (!n) return null;
    // near: hips, belly, ribs. Far off, drawn with a few shapes: the thickest of them is the body
    const q = beast ? cone[!plain && !lump(o) && n > 1 ? 1 : 0] : n > 2 || plain ? cone[2] : cone[0], x = q[3] - q[0], h = q[4] - q[1], y = q[5] - q[2], l = hypot(x, h, y) || 1, far = plain && !beast, r = far ? 7.4 : max(q[6], q[7]), t = beast ? (plain ? 0.72 : 0.55) : far ? (abs(h) > abs(x) + abs(y) ? max(0.4, 1 - 8 / l) : 0.62) : 0.6;
    return { x: q[0] + x * t, h: q[1] + h * t - (beast && !lump(o) ? r * 0.25 : 0), y: q[2] + y * t, u: [x / l, h / l, y / l], r };
  }
  WW.chestOf = chestOf;

  /* How far a heart is moved towards the eye before it is asked what stands before it: over the ribs and a hand held to the breast, and with a beast seen from before or behind over the length of its trunk. */
  const along = (c, E) => { const x = E[0] - c.x, h = E[1] - c.h, y = E[2] - c.y; return (x * c.u[0] + h * c.u[1] + y * c.u[2]) / (hypot(x, h, y) || 1); }, pull = (c, E, beast) => c.r * 1.5 + (beast ? 5 + c.r * 2.6 * abs(along(c, E)) : 11);
  /* A beast seen from before holds its head in front of its chest. The heart is then seen lower, in the breast; and what shines through things begins only before the head (front), or the skull itself would be red. Returns the place, the pull and whether it is so. */
  function beastly(c, E) { const u = along(c, E), front = u > 0.35; return { c: u > 0 ? { x: c.x, y: c.y, h: c.h - c.r * 0.8 * u * u, u: c.u, r: c.r } : c, pull: pull(c, E, true), front }; }
  WW.heartBeast = beastly;
  /* 1, or less where one of the cold stands before that heart: nothing shines through him, so his own chest stays dark whoever is behind him. */
  function shade(cold, c, E) {
    let v = 1; const x = c.x - E[0], h = c.h - E[1], y = c.y - E[2], l = x * x + y * y;
    for (const o of cold) { const t = ((o.x - E[0]) * x + (o.y - E[2]) * y) / l; if (t <= 0 || t > 1) continue; const at = E[1] + h * t - (o.z || 0); if (at < -10 || at > (o.tall || 68) + 14) continue; v = min(v, ease(clamp((hypot(E[0] + x * t - o.x, E[2] + y * t - o.y) - (o.r || 12) - 4) / 9, 0, 1))); }
    return v;
  }
  WW.heartShade = shade;

  /* One beat: two thuds close together, then nothing. phase: 0..1 of the beat; a fast heart has less room between the two. */
  const thud = (t) => (t <= 0 ? 0 : (t / 0.06) * exp(1 - t / 0.06)), beat = (phase, rate) => { const t = phase / max(0.2, rate); return min(1, thud(t) + 0.55 * thud(t - min(0.3, 0.36 / max(0.2, rate)))); };
  WW.heartBeat = beat;

  // ---- The key, and the one time it is taught ------------------------------------------
  if (WW.KEYS) { WW.KEYS.key.hunt = 'G'; WW.KEYS.pad.hunt = 'LB'; WW.KEYS.touch.hunt = 'Hunt'; }
  /* The teacher of js/view.js with one more line, for the wolf by night as soon as he can walk and somebody is near enough to be heard. It comes before the gold mark and the lessons that can wait.
   * Many are hunted from the first minute to the last: whoever has waited LONG for a quiet moment is told in between, and it stays long enough to be read. Only what helps this very moment comes before it: a blow on its way, a meal, somebody in his jaws. */
  const WAITS = ['', 'hunt', 'run', 'jump', 'leap', 'climb', 'change', 'claw'], URGENT = ['walk', 'dodge', 'bite', 'eat', 'hunger'], FIRST = 0.6, LONG = 30, READ = 6;
  const make = WW.makeTeach; if (make) WW.makeTeach = (V) => {
    const T = make(V), DT = WW.DT; let on = false, wait = FIRST, since = 0, good = 0, owed = 0; const may = (s) => { const p = s.player; return p.form === 'wolf' && s.mode === 'night' && !s.lane && !s.over && T.known.walk && !URGENT.includes(T.now) && !V.threat && !p.eat && !p.hold && !p.drag && !(s.tip && s.tip.text && s.tip.key === 'E'); }, quiet = (s) => !s.player.hunted && WAITS.includes(T.now);
    return Object.create(T, {
      step: { value(s, fx) {
        T.step(s, fx); const S = s.sense; if (!S || T.known.scent) { good -= DT; if (good <= 0) on = false; return; }
        if (S.on) { T.known.scent = 1; try { localStorage.setItem('werwolf-learnt', JSON.stringify(T.known)); } catch (e) { /* remembered while the page is open */ } if (on) good = 1.4; return; }
        const ok = may(s); if (T.known.walk) owed += DT; if (on) { since += DT; if (!ok || since > 20 || (since > READ && !quiet(s))) { on = false; wait = since > READ ? 45 : 1; } } else if (ok && (quiet(s) || owed > LONG)) { wait -= DT; if (wait <= 0) { on = WW.hunt.hearts(s).length > 0; since = 0; wait = 1; } }
      } },
      card: { value(s) { const c = T.card(s); return on ? { id: 'scent', parts: V.device === 'touch' ? ['Tap ', { do: 'hunt' }, 'to hunt: hearts, and the scent they leave. Run along it: you get faster.'] : [{ do: 'hunt' }, 'to hunt: hearts, and the scent they leave. Run along it: you get faster.'], good: good > 0, k: good > 0 ? 1 : 0 } : c; } },
      reset: { value() { on = false; wait = FIRST; good = owed = 0; T.reset(); } },
    });
  };

  // ---- The programs ------------------------------------------------------------------
  /* All of it stands in the picture after everything else. uPull: so far a heart is moved towards the eye before it is asked whether something stands before it, or its own ribs would hide it. */
  const V_HEART = `layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; uniform vec3 uR, uU; uniform vec2 uSize; uniform float uWall; out vec2 vQ; flat out vec4 vB; flat out float vS; // uWall: 1 what stands behind something, wider and softer. iA: place, half a chest. iB: up in the body, beat. iC: strength, his left hand against the picture's right, pull (-1 for a sleeper: no more than a soft glow on the wall), how much of it comes through a wall, and 2 more for a beast seen from before (beastly)
    void main() { vec3 c = iA.xyz, e = uEye.xyz - c; float d = length(e), front = step(1.5, iC.w), thru = iC.w - 2. * front, r = max(iA.w * (1. + 1.1 * uWall), uSize.x * (1. + 1.1 * uWall * thru) * d); vec2 u = vec2(dot(iB.xyz, uR), dot(iB.xyz, uU)); float l = length(u); u = l > .25 ? u / l : vec2(0., 1.);
      vQ = aP * 1.7; vS = iA.w / (uSize.x * d); vB = vec4(iB.w, iC.x * smoothstep(30., 90., d) * mix(1., thru * mix(.4, 1., smoothstep(120., 400., d)), uWall), iC.y, step(iC.z, -.5)); vec2 q = (vec2(u.y, -u.x) * aP.x + u * aP.y) * r * 1.7; vec3 p = c + uR * q.x + uU * q.y; gl_Position = uVP * vec4(p, 1.);
      vec4 n = uVP * vec4(c + e / d * min(iC.z * (1. + 1.4 * front * uWall), d * .5), 1.); gl_Position.z = n.z / n.w * gl_Position.w; }`;
  const F_HEART = `in vec2 vQ; flat in vec4 vB; flat in float vS; uniform float uWall; out vec4 o;
    void main() {
      vec2 p = vQ; float B = vB.x, k = vB.y; vec2 off = vec2(.12 * vB.z, .02);
      if (uWall > .5) { vec2 q = p - off; float e = dot(q, q); vec3 c = vec3(.66, .024, .018) * (exp(-e * 2.6) * (.12 + .40 * B) + exp(-e * 9.) * (.18 + .50 * B) * (1. - .85 * vB.w)) * 1.05 * k * smoothstep(1.7, 1.1, length(p)); o = vec4(c, c.r * .6); return; }
      // the fist: a blunt cone that leans to his left, with the root of the great vessels at its upper end
      vec2 c = p - off; c.x *= vB.z < 0. ? -1. : 1.; c = mat2(.84, .54, -.54, .84) * c / (1. + .13 * B); float a = length(c * vec2(1.22, .90) + vec2(0., .02)) - .31, b = length(c - vec2(-.10, .27)) - .16, h = clamp(.5 + .5 * (b - a) / .13, 0., 1.), d = mix(b, a, h) - .13 * h * (1. - h);
      float w = max(fwidth(d), .02), m = smoothstep(w, -w, d), near = smoothstep(2.2, 6., vS);
      // ribs before it, bent downwards at the sides, and the breastbone
      float side = abs(p.x), bar = smoothstep(.30, .72, .5 + .5 * cos((p.y + .30 * p.x * p.x) * 13.5 + 1.2)) * smoothstep(.06, .30, side), bone = max(bar, smoothstep(.13, .05, side) * .42) * smoothstep(1.25, .9, length(p * vec2(1., .8))) * near;
      vec3 n = normalize(vec3(c * 2.6, .55)); float lamp = .35 + .65 * max(0., dot(n, normalize(vec3(-.4, .6, .7)))), wet = pow(max(0., dot(n, normalize(vec3(-.25, .42, .87)))), 26.) * near;
      vec3 meat = (vec3(.19, .008, .008) + vec3(.55, .030, .018) * B) * lamp + vec3(.9, .5, .42) * wet * (.10 + .34 * B); float g = exp(-max(d, 0.) * 3.1) * (.05 + .46 * B) * smoothstep(1.30, .45, length(p * vec2(1.10, .84)));
      vec3 air = vec3(.72, .036, .020) * g * (1. - .62 * bone); float A = m * .92 * k * (1. - .30 * bone); o = vec4(air * k * (1. - m * .7) + meat * A, max(A, g * .30 * k));
    }`;
  /* kind 0 scent, 1 blood in the air, 2 drops on the ground, 3 what his own eyes throw back. */
  const V_AIR = `layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; uniform vec3 uR, uU; out vec2 vQ; out vec3 vW; flat out vec4 vK; // iA: place on the ground, half as wide. iB: strength, kind, a number of its own, half as high
    void main() { vec3 c = iA.xyz, p; vQ = aP; vK = iB; float d = length(uEye.xyz - c); if (iB.y > 2.5) p = c + (uR * aP.x + uU * aP.y) * iA.w + (uEye.xyz - c) / d * 1.6; else if (iB.y > 1.5) p = c + vec3(aP.x, 0., aP.y) * iA.w; else { p = c + vec3(0., iB.w * .82, 0.) + uR * aP.x * iA.w + normalize(vec3(0., 1., 0.) + uU) * aP.y * iB.w; vK.x *= smoothstep(50., 170., d); }
      vW = vec3(p.x, p.y - c.y, p.z); gl_Position = uVP * vec4(p, 1.); if (iB.y > 1.5 && iB.y < 2.5) gl_Position.z -= 26. / gl_Position.w; }`;
  const F_AIR = `in vec2 vQ; in vec3 vW; flat in vec4 vK; uniform sampler2D uPuff; uniform float uTime; out vec4 o;
    float h(float n) { return fract(sin(n * 78.233 + vK.z * 41.7) * 4375.85); }
    void main() {
      if (vK.y > 2.5) { float r = length(vQ), a = (exp(-r * r * 30.) + .09 * exp(-r * r * 5.) * smoothstep(1., .6, r)) * vK.x; o = vec4(vec3(.86, .040, .014) * a, a * .8); return; }
      if (vK.y > 1.5) { float a = 0., s = 0.; for (float i = 0.; i < 5.; i++) { vec2 q = vQ - (vec2(h(i), h(i + 9.)) * 1.5 - .75); float r = mix(.05, .21, h(i + 17.) * h(i + 5.)); q *= mat2(cos(i), sin(i), -sin(i), cos(i)); float e = length(q * vec2(1., 1.45)) / r; a = max(a, smoothstep(1., .72, e)); s = max(s, smoothstep(.5, .1, length(q / r - vec2(-.3, .35)))); }
        a *= vK.x; if (a < .01) discard; o = vec4((vec3(.30, .010, .008) + vec3(.30, .10, .09) * s) * a, a * .9); return; }
      vec2 u = vec2(vW.x + vW.z * .55, vW.y * 1.7 + (vW.z - vW.x) * .35) * .0052; float n = texture(uPuff, u + vec2(uTime * .012, -uTime * .007)).r * .62 + texture(uPuff, u * 2.7 - vec2(uTime * .017, uTime * .004) + vK.z).r * .38;
      float a = exp(-dot(vQ, vQ) * 2.6) * smoothstep(1., .72, max(abs(vQ.x), abs(vQ.y))) * smoothstep(0., 7., vW.y) * vK.x; if (a < .003) discard;
      if (vK.y < .5) { a *= smoothstep(.40, .80, n); o = vec4(vec3(.62, .66, .60) * a, a * .55); } else { a *= smoothstep(.28, .72, n); o = vec4(vec3(.50, .016, .012) * a, a * .85); }
    }`;
  /* A way through the air: a band of smoke hung from one thing somebody left behind to the next, bent through four of them so that it never has a corner. It lies towards the eye, and light runs along it the way they went.
   * iA, iB, iC, iD: the four places, the band goes from the second to the third. iA.w how much he is after this one (0..1, 2 and more for the one of the night, 4 and more for the way a thing of theirs leads him: that one is broader, and slow light runs along it towards them), iB.w and iC.w how strong it is at either end, iD.w the number of the second. uWall: 1 what lies behind something. */
  const STEPS = 8, V_WAY = `layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; layout(location=7) in vec4 iD; uniform float uTime, uWall; out vec4 vQ; out vec3 vW; out float vK; flat out float vM, vG;
    void main() { vG = step(3.5, iA.w); float t = float(gl_VertexID / 2) / ${STEPS}., side = float(gl_VertexID % 2) * 2. - 1., t2 = t * t, t3 = t2 * t; vec3 a = iA.xyz, b = iB.xyz, c = iC.xyz, d = iD.xyz;
      vec3 p = .5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t2 + (3. * b - a - 3. * c + d) * t3), v = .5 * ((c - a) + 2. * (2. * a - 5. * b + 4. * c - d) * t + 3. * (3. * b - a - 3. * c + d) * t2) + vec3(1e-3, 0., 0.);
      float n = iD.w + t, heat = min(iA.w, 1.), mark = step(1.5, iA.w); if (mark > .5) heat = fract(iA.w * .5) * 2.; vM = mark; p.y += 3. * sin(n * .9 + uTime * .35); vec3 e = uEye.xyz - p; float l = length(e); vec3 s = normalize(cross(normalize(v), e / l)); float w = (mix(13., 18., max(heat, mark)) + 7. * vG) * smoothstep(4., 74., length(v));
      p += s * side * w; vQ = vec4(side, n, heat, 0.); vW = p; vK = mix(iB.w, iC.w, t) * smoothstep(70., 340., l); gl_Position = uVP * vec4(p, 1.); }`;
  const F_WAY = `in vec4 vQ; in vec3 vW; in float vK; flat in float vM, vG; uniform sampler2D uPuff; uniform float uTime, uWall; out vec4 o;
    void main() {
      float v = vQ.x, n = vQ.y, heat = vQ.z, a = 0.; vec2 u = vec2(n * .17 - uTime * (.03 + .05 * heat), v * .13 + vW.y * .002); float smoke = texture(uPuff, u).r, fine = texture(uPuff, u * vec2(2.3, 3.1) + .37).r;
      { float c = .30 * sin(n * .61 - uTime * .22) + (fine - .5) * .7, w = mix(.13, .17, heat); a = exp(-(v - c) * (v - c) / (w * w)) * (.35 + .65 * smoothstep(.25, .7, smoke)); }
      float body = exp(-v * v * 3.4) * smoothstep(.30, .72, smoke), edge = smoothstep(1., .55, abs(v));
      vec3 cold = vec3(.50, .036, .026), warm = vec3(.60, .040, .026), mark = vec3(.62, .044, .028), c = mix(mix(cold, mark, vM), warm, heat);
      float s = (body * (.62 + .10 * heat) + a * (.52 + .12 * heat)) * edge * vK * mix(1., .16 + .22 * max(heat, vM), uWall); s *= 1. + vG * (.10 + .55 * pow(.5 + .5 * sin(n * .42 - uTime * 1.9), 3.)); if (s < .003) discard; o = vec4(c * s, s * .55);
    }`;
  const V_ALL = 'out vec2 vQ; void main() { vQ = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(vQ, 0., 1.); }', F_ALL = 'in vec2 vQ; uniform vec2 uK; out vec4 o; void main() { float e = length(vQ * vec2(.86, 1.)); o = vec4(mix(vec3(1.), vec3(.44, .58, .72) * (1. - (.66 + .20 * uK.y) * smoothstep(.45 - .16 * uK.y, 1.45 - .22 * uK.y, e)), uK.x), 1.); }';

  /* A small cloud that repeats without a seam, for the smoke. */
  function cloud(n) {
    const out = new Uint8Array(n * n), dice = (x, y, m, k) => small((((x % m) + m) % m) * 7.13 + (((y % m) + m) % m) * 131.7 + k * 17.9 + 1.3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, w = 0.54; for (let o = 0, m = 4; o < 4; o++, m *= 2, w *= 0.5) { const u = (x / n) * m, t = (y / n) * m, i = Math.floor(u), j = Math.floor(t), a = ease(u - i), b = ease(t - j); v += w * lerp(lerp(dice(i, j, m, o), dice(i + 1, j, m, o), a), lerp(dice(i, j + 1, m, o), dice(i + 1, j + 1, m, o), a), b); } out[y * n + x] = clamp(v, 0, 1) * 255; }
    return out;
  }

  // ---- Around the view ---------------------------------------------------------------
  const MOST = { low: [130, 60], mid: [300, 140], high: [520, 220] }; // so many pieces of scent and stains of blood are drawn, the nearest to him first
  const FEW = 5; // so many ways hang in the air besides the one he follows and the one of the night: more than that is a tangle nobody can read
  const SWAY = 46; // so far the way a thing leads him drifts to either side
  const AHEAD = 24; // so many pieces, 80 units each, are drawn of the way a thing leads him (scent.js)
  const WAVE = 1150, RING = 28; // when he begins, what there is comes up from him outwards, this fast, with a ring of light running before it
  WW.huntLook = function (V) {
    const G = V.G, F = V.F, gl = G.gl, hearts = new Float32Array(80 * 12), air = new Float32Array((2 * 220 + 2) * 8), ways = new Float32Array((520 + RING + AHEAD) * 16), heats = new Map(), drawn = new Map(), left = new Map(); let lead = 0, led = 0, P = null, made = -1, was = 0, look = null;

    function start() { made = G.made; P = { heart: G.begin(V_HEART, F_HEART), air: G.begin(V_AIR, F_AIR), way: G.begin(V_WAY, F_WAY), all: G.begin(V_ALL, F_ALL), ready: false }; }
    function ready() {
      if (P.ready) return; for (const k of ['heart', 'air', 'way', 'all']) P[k] = G.finish(P[k]); P.ready = true;
      const buf = (d, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, use); return b; }, quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const set = (data, n, bare) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); if (!bare) { gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); } const b = buf(data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(4 + i); gl.vertexAttribDivisor(4 + i, 1); } return { vao, b, n, size: n * 16 }; };
      P.hearts = set(hearts, 3); P.puffs = set(air, 2); P.ways = set(ways, 4, true); P.none = gl.createVertexArray(); gl.bindVertexArray(null);
      P.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, P.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, cloud(128)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
    }
    const from = (q, first) => { gl.bindVertexArray(q.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q.b); for (let i = 0; i < q.n; i++) gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, q.size, first * q.size + i * 16); }, send = (q, d, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * q.n * 4); }, some = (n, v) => { if (n > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, v || 4, n); };

    /* The world through his eyes: lamps small, no colour, and far off nothing. L is filled in anew for every picture.
     * Fog and storm have taken most of the light already, and a small screen shows less of it: there he keeps more, or he would not see his own paws. */
    function dim(L, k, night, W) {
      const thick = night && W && W.kind === 'fog' ? W.k : 0, murk = max(thick, night && W && W.kind === 'storm' ? W.k : 0, G.quality === 'low' ? 1 : 0);
      const f = (a, v) => { for (let i = 0; i < a.length; i++) a[i] *= lerp(1, v, k); }; L.exposure *= lerp(1, night ? lerp(0.70, 0.94, murk) : 0.34, k); L.dull[0] = lerp(L.dull[0], 1, k * 0.92); f(L.glow, 0.34); f(L.fog, 0.32); f(L.halo, 0.45); f(L.disc, 0.5); f(L.stars, 0.3); f(L.fogD, lerp(2.2, 1.2, thick)); f(L.mist, 0.25); if (!night) { f(L.sunC, 0.45); f(L.zen, 0.35); f(L.cloud, 0.4); }
      L.near[0] = lerp(L.near[0], 0.95, k); if (L.lamps) for (const q of L.lamps) q.r *= lerp(1, 0.62, k);
    }

    /* Every heart as numbers for the card. A heart that has just stopped sinks into the dark for a moment more. */
    function gather(s, alpha, dt, k) {
      const cold = s.bosses.concat(s.people).filter((o) => WW.hunt.cold(o) && o.mode !== 'gone');
      let n = 0; const put = (c, e, b, v, beast) => { let far = e.lies ? -1 : 0, front = false; if (!e.wall) { if (beast) ({ c, pull: far, front } = beastly(c, G.eye)); else far = pull(c, G.eye); } if (cold.length) v *= shade(cold, c, G.eye); if (n >= 80 || v <= 0) return; const a = e.a || 0, o = n++ * 12; hearts[o] = c.x; hearts[o + 1] = c.h; hearts[o + 2] = c.y; hearts[o + 3] = c.r; hearts[o + 4] = c.u[0]; hearts[o + 5] = c.u[1]; hearts[o + 6] = c.u[2]; hearts[o + 7] = b; hearts[o + 8] = v; hearts[o + 9] = clamp((sin(a) * G.right[0] - cos(a) * G.right[2]) * 2, -1, 1); hearts[o + 10] = far; hearts[o + 11] = (c.r < 4 ? 0.3 : 1) + (front ? 2 : 0); };
      const now = new Set(); for (const e of look) {
        const o = e.o; let c = drawn.get(e.id); now.add(e.id);
        if (!c && o) { const flat = o.hp > 0 && (o.mode === 'down' || o.act === 'sleep'), x = lerp(o.px === undefined ? o.x : o.px, o.x, alpha), y = lerp(o.py === undefined ? o.y : o.py, o.y, alpha), beast = o.group === 'animal'; c = { x, y, h: e.z + (beast ? 14 : flat ? 8 : 49), u: flat || beast ? [cos(e.a), 0, sin(e.a)] : [0, 1, 0], r: beast ? 5 : 7.4 }; }
        else if (!c) { const q = e.cart, x = q ? lerp(q.px, q.x, alpha) - q.x : 0, y = q ? lerp(q.py, q.y, alpha) - q.y : 0; c = { x: e.x + x, y: e.y + y, h: e.z, u: e.lies || e.horse ? [cos(e.a), 0, sin(e.a)] : [0, 1, 0], r: e.horse ? 10 : 7.4 }; }
        put(c, e, beat(e.beat, e.rate), e.k * k, e.horse || (o && o.group === 'animal')); if (o) left.set(e.id, { o, c, e, v: e.k, t: 0 });
      }
      for (const [id, q] of left) { if (now.has(id)) continue; q.t += dt; if (q.o.hp > 0 || q.t > 2.2) { left.delete(id); continue; } put(drawn.get(id) || q.c, q.e, 0, q.v * k * (1 - ease(q.t / 2.2)), q.o.group === 'animal'); }
      return n;
    }
    /* The way a thing leads him drifts from side to side, as a smell does: straight ahead of him his own back would hide it. Only where there is room, and each point stays where it is once it has been seen. Drawn so, never a rule. */
    const sway = new Map(); let laid = null; function drift(T, i) {
      if (laid !== T.since) { laid = T.since; sway.clear(); } const m = T.n + i, old = sway.get(m), q = T.l[i]; if (old && old[2] === q[0] && old[3] === q[1]) return old; if (sway.size > 400) sway.clear();
      const a = T.l[max(0, i - 1)], b = T.l[min(T.l.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], d = hypot(x, y) || 1, v = SWAY * (sin(m * 0.75) + 0.35 * sin(m * 1.9 + 1)); let r = [q[0], q[1], q[0], q[1]]; for (const k of [1, 0.5]) { const u = q[0] - (y / d) * v * k, w = q[1] + (x / d) * v * k; if (WW.geo.clear(u, w, 12, 0, 60)) { r = [u, w, q[0], q[1]]; break; } } sway.set(m, r); return r;
    }
    /* The ways: every two things somebody left one after the other are joined, and the last of them to where that somebody is now. Returns how many pieces. */
    function scents(s, k, alpha, dt) {
      const S = s.sense, p = s.player, r = WW.hunt.nose(s, WW.hunt.reach(p)), N = WW.hunt.N, old = WW.hunt.life(s), most = (MOST[G.quality] || MOST.mid)[0], E = G.eye, by = new Map(), age = s.time - (S.since || 0), front = age * WAVE, mark = s.lead && s.lead.id, l = []; let n = 0; const T = s.trail, on = T && S.trail === (s.lead.id || -7) && WW.scent.on(s); lead = (lead || 0) + ((on ? 0.35 + 0.65 * S.chase : 0) - (lead || 0)) * (1 - exp(-4 * dt));
      if (T && T.l.length > 1) { // it comes first in the list, so that it can be left out of what is seen through walls
        const a = max(0, T.k - 2), e = min(T.l.length - 1, a + AHEAD), v = WW.scent.strength(T) * clamp((s.time - T.since) / 0.8, 0, 1) * k, w = (i) => { const d = hypot(T.l[i][0] - p.x, T.l[i][1] - p.y); return v * min(1, (i - a) / 2 + 0.25) * (e < T.l.length - 1 ? min(1, (e - i) / 6) : 1) * clamp((front - d) / 160, 0, 1); }, at = (o, i, w) => { const q = drift(T, clamp(i, 0, T.l.length - 1)), z = WW.geo.world.ground ? WW.geo.world.ground(q[0], q[1]) : 0; ways[o] = q[0]; ways[o + 1] = z + 22; ways[o + 2] = q[1]; ways[o + 3] = w; };
        for (let i = a; i < e; i++) { const o = n++ * 16; at(o, i - 1, 4 + clamp(lead, 0.6, 0.98)); at(o + 4, i, w(i)); at(o + 8, i + 1, w(i + 1)); at(o + 12, i + 2, T.n + i); }
      } led = n;
      for (const q of S.scent) { let a = by.get(q[0]); if (!a) by.set(q[0], (a = [])); a.push(q); }
      for (const g of [s.people, s.guards, s.bosses, s.animals, s.strays]) if (g) for (const o of g) { const a = by.get(o.id); if (!a || o.hp <= 0 || o.held || o.mode === 'in' || o.mode === 'gone') continue; const q = a[a.length - 1], x = lerp(o.px === undefined ? o.x : o.px, o.x, alpha), y = lerp(o.py === undefined ? o.y : o.py, o.y, alpha), d = hypot(x - q[1], y - q[2]); a.beast = o.group === 'animal'; if (d > 8 && d < 200) a.push([o.id, x, y, o.z || 0, s.time, q[5] + min(1, d / N.step)]); }
      const close = [...by].map(([id, a]) => [id === mark || S.trail === id ? -1 : min(...a.map((q) => hypot(q[1] - p.x, q[2] - p.y))), id]).sort((u, v) => u[0] - v[0]); let few = FEW; const show = new Set(); for (const [d, id] of close) if (d < 0 || few-- > 0) show.add(id);
      for (const [id, a] of by) {
        if (!show.has(id) && !heats.has(id)) continue; let h = heats.get(id) || 0; h = clamp(h + ((S.trail === id ? 0.35 + 0.65 * S.chase : 0) - h) * (1 - exp(-4 * dt)), 0, 1); if (h > 0.01) heats.set(id, h); else heats.delete(id);
        for (let i = 0; i + 1 < a.length; i++) { const b = a[i], c = a[i + 1]; if (c[5] - b[5] > 1.01 || hypot(c[1] - b[1], c[2] - b[2]) > 230) continue; const x = (b[1] + c[1]) / 2, y = (b[2] + c[2]) / 2, d = hypot(x - p.x, y - p.y); if (d > r || (x - E[0]) * G.fwd[0] + (y - E[2]) * G.fwd[2] < -90) continue; l.push([d - (h > 0 || id === mark ? 1e4 : 0), a, i, h]); }
      }
      for (const id of heats.keys()) if (!by.has(id)) heats.delete(id); l.sort((u, v) => u[0] - v[0]); if (l.length > most) l.length = most;
      const high = 24, hold = (q) => { const t = s.time - q[4], d = hypot(q[1] - p.x, q[2] - p.y), lit = clamp((front - d) / 160, 0, 1) + (age < 2 ? 1.6 * exp(-(((front - d) / 150) ** 2)) : 0); return (1 - (t / old) ** 1.6) * clamp((r - d) / (r * 0.3), 0, 1) * lit * k; }, put = (o, q, w) => { ways[o] = q[1]; ways[o + 1] = q[3] + high; ways[o + 2] = q[2]; ways[o + 3] = w; };
      for (const [, a, i, h] of l) { const o = n++ * 16, b = a[i], c = a[i + 1], A = a[i - 1] && b[5] - a[i - 1][5] < 1.01 ? a[i - 1] : b, D = a[i + 2] && a[i + 2][5] - c[5] < 1.01 ? a[i + 2] : c, own = a.beast ? 0.5 : 1, v = own * (1 + 0.9 * h), bend = (A, B, C) => { const x = B[1] - A[1], y = B[2] - A[2], u = C[1] - B[1], w = C[2] - B[2], l = hypot(x, y) * hypot(u, w); return l < 30 ? 0 : clamp(0.35 + 0.8 * (x * u + y * w) / l, 0, 1); }; /* where somebody turned on his heel the band thins out: it cannot be folded */ put(o, A, a[0][0] === mark ? 2 + min(h, 0.98) : min(h, 1)); put(o + 4, b, max(0, hold(b)) * v * (A !== b ? bend(A, b, c) : 0)); put(o + 8, c, max(0, hold(c)) * v * (D !== c ? bend(b, c, D) : 0)); put(o + 12, D, b[5]); }
      if (age < 1.3 && !WW.still) { const v = (1 - age / 1.3) ** 1.2 * 1.6 * k, at = (i) => { const a = (i / RING) * 2 * PI; return [0, p.x + cos(a) * front, p.y + sin(a) * front, p.z, 0, i]; }; for (let i = 0; i < RING; i++) { const o = n++ * 16; put(o, at(i - 1), 0); put(o + 4, at(i), v); put(o + 8, at(i + 1), v); put(o + 12, at(i + 2), i); } }
      return n;
    }
    /* What bled hangs in the air and lies on the ground: blood in the air, then its drops, and last his own eyes. Returns how many of each. */
    function trails(s, k) {
      const S = s.sense, p = s.player, r = WW.hunt.reach(p), N = WW.hunt.N, most = MOST[G.quality] || MOST.mid, E = G.eye, seen = (q) => { const x = q[1] - E[0], y = q[2] - E[2]; return x * G.fwd[0] + y * G.fwd[2] > -90; }; let n = 0;
      const pick = (l, R, m) => { const a = []; for (const q of l) { const d = hypot(q[1] - p.x, q[2] - p.y); if (d < R && seen(q)) a.push([d, q]); } if (a.length > m) { a.sort((u, v) => u[0] - v[0]); a.length = m; } return a; }, put = (x, h, y, w, v, kind, own, high) => { const o = n++ * 8; air[o] = x; air[o + 1] = h; air[o + 2] = y; air[o + 3] = w; air[o + 4] = v; air[o + 5] = kind; air[o + 6] = own; air[o + 7] = high; };
      const R = r * N.blood, l = pick(S.blood, R, most[1]); for (const [d, q] of l) { const t = s.time - q[4], own = small(q[0] * 1.7 + q[4]), f = (1 - 0.7 * min(1, t / 100)) * min(1, (N.stain - t) / 30) * clamp((R - d) / (R * 0.3), 0, 1); if (f > 0) put(q[1] + sin(own * 9 + s.time * 0.21) * 5, q[3], q[2], 34 + min(18, t * 0.4), 0.90 * f * k, 1, own, 13 + own * 6); }
      const two = n; for (const [, q] of l) { const t = s.time - q[4], own = small(q[0] * 1.7 + q[4]); put(q[1], q[3] + 0.9, q[2], 11 + 7 * own, min(1, (N.stain - t) / 30) * k, 2, own * 6 + q[4] % 1, 0); }
      const three = n, D = F.beast && F.beast.D; if (D && p.hp > 0 && !(V.cam.near > 0.3)) for (let i = -1; i < 2; i += 2) { // his eyes: seen from before him, as a night animal's are
        const x = D[0] + D[3] * 2.45 * i + D[6] * 2.85 + D[9] * 9.9, h = D[1] + D[4] * 2.45 * i + D[7] * 2.85 + D[10] * 9.9, y = D[2] + D[5] * 2.45 * i + D[8] * 2.85 + D[11] * 9.9, d = hypot(E[0] - x, E[1] - h, E[2] - y) || 1, see = ((E[0] - x) * (D[9] + D[3] * i * 0.5) + (E[1] - h) * (D[10] + D[4] * i * 0.5) + (E[2] - y) * (D[11] + D[5] * i * 0.5)) / d, open = 1 - (F.body && F.body.face && F.body.face.blink || 0);
        if (see > 0.05) put(x, h, y, max(1.9, d * 0.007), ease(clamp((see - 0.05) / 0.6, 0, 1)) * open * 0.85 * k, 3, i, 0);
      }
      return [0, two, three - two, n - three];
    }

    function paint(s, alpha, dt, k) {
      if (gl.isContextLost()) return; ready(); const high = G.quality !== 'low', n = gather(s, alpha, dt, k), [a, b, c, e] = trails(s, k), w = scents(s, k, alpha, dt), eye = (p) => { gl.useProgram(p.p); gl.uniform3f(p.u.uR, G.right[0], G.right[1], G.right[2]); gl.uniform3f(p.u.uU, G.up[0], G.up[1], G.up[2]); };
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); gl.useProgram(P.all.p); gl.uniform2f(P.all.u.uK, k, ease(clamp(s.sense.chase, 0, 1))); gl.bindVertexArray(P.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
      if (w) { gl.useProgram(P.way.p); send(P.ways, ways, w); from(P.ways, 0); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, P.tex); gl.uniform1i(P.way.u.uPuff, 7); gl.uniform1f(P.way.u.uTime, s.time % 1000); if (high) { gl.uniform1f(P.way.u.uWall, 1); gl.depthFunc(gl.GREATER); from(P.ways, led); some(w - led, 2 * STEPS + 2); from(P.ways, 0); gl.depthFunc(gl.LEQUAL); } gl.uniform1f(P.way.u.uWall, 0); some(w, 2 * STEPS + 2); gl.activeTexture(gl.TEXTURE0); }
      if (a + b + c + e) { eye(P.air); send(P.puffs, air, a + b + c + e); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, P.tex); gl.uniform1i(P.air.u.uPuff, 7); gl.uniform1f(P.air.u.uTime, s.time % 1000); from(P.puffs, a + b); some(c); from(P.puffs, 0); some(a + b); if (e) { from(P.puffs, a + b + c); some(e); } gl.activeTexture(gl.TEXTURE0); }
      if (n) { eye(P.heart); send(P.hearts, hearts, n); from(P.hearts, 0); gl.uniform2f(P.heart.u.uSize, (2 * G.tan * (high ? 4.6 : 4)) / G.h, 0); gl.uniform1f(P.heart.u.uWall, 1); gl.depthFunc(gl.GREATER); some(n); gl.uniform1f(P.heart.u.uWall, 0); gl.depthFunc(gl.LEQUAL); some(n); }
      gl.depthMask(true); gl.bindVertexArray(null);
    }

    start(); const draw0 = V.draw; V.hunt = { get stats() { return { hearts: look ? look.length : 0, drawn: drawn.size }; }, numbers: hearts, paint, trails, scents, ways, gather };
    V.draw = function (s, alpha, dt, raw, quiet) {
      if (made !== G.made && !gl.isContextLost()) start(); const S = s.sense, p = s.player; if (!S || !(S.k > 0) || p.form !== 'wolf') { if (was) { was = 0; left.clear(); drawn.clear(); heats.clear(); } return draw0.call(V, s, alpha, dt, raw, quiet); } was = 1;
      const k = ease(clamp(S.k, 0, 1)), night = s.mode === 'night', own = {}, body = F.body, show = body && body.show, G0 = { draw: G.draw, sprite: G.sprite, cap: G.cap, box: G.box }, parts = WW.parts, stray = parts && parts.animal; look = WW.hunt.heard(s); const want = new Set(); for (const e of look) if (e.o) want.add(e.id); for (const [id] of left) want.add(id); drawn.clear();
      /* Clothes and hides lose their colour as well: nothing but blood is red. What shines by itself stays as it is, only dimmer. */
      const T = [0, 0, 0], w = 0.78 * k, low = 1 - 0.3 * k, grey = (c) => { const v = c[0] * 0.32 + c[1] * 0.53 + c[2] * 0.15; T[0] = (c[0] + (v - c[0]) * w) * low; T[1] = (c[1] + (v - c[1]) * w) * low; T[2] = (c[2] + (v - c[2]) * w) * low; return T; };
      G.cap = (ax, ay, az, bx, by, bz, ra, rb, c, em, mat, rim, fade) => G0.cap.call(G, ax, ay, az, bx, by, bz, ra, rb, em > 0 ? c : grey(c), em > 0 ? em * (1 - 0.4 * k) : em, mat, rim, fade); G.box = (x, h, y, X, Y, Z, c, em, mat, rim, fade) => G0.box.call(G, x, h, y, X, Y, Z, em > 0 ? c : grey(c), em > 0 ? em * (1 - 0.55 * k) : em, mat, rim, fade);
      const note = (f, beast) => (st, o, ...a) => { if (!want.has(o.id)) return f(st, o, ...a); const c = chestOf(G, beast, o, () => f(st, o, ...a)); if (c) drawn.set(o.id, c); };
      for (const n of ['person', 'guard', 'boss', 'animal']) { own[n] = F[n]; F[n] = note(own[n], n === 'animal'); } if (stray) parts.animal = note(stray, true);
      G.sprite = (x, y, z, size, c, a, kind, flat, through, width) => G0.sprite.call(G, x, y, z, size, c, !kind && c[0] > 0.9 && c[2] < 0.6 ? a * lerp(1, 0.34, k) : a, kind, flat, through, width); // the glow round a lamp
      if (F.folk) F.folk.grey = k; if (show) body.show = (R, d, o) => { if (k > 0.3) o.red = true; o.rim *= 1 + 0.5 * k; return show.call(body, R, d, o); };
      G.draw = (L, c) => { dim(L, k, night, s.night.weather); G0.draw.call(G, L, c); paint(s, alpha, dt, k); };
      const fov = V.cam.fov; V.cam.fov += (WW.still ? 0 : 7) * ease(clamp(S.chase, 0, 1)) * k; // on a trail the street opens before him
      try { return draw0.call(V, s, alpha, dt, raw, quiet); } finally { V.cam.fov = fov; Object.assign(F, own); Object.assign(G, G0); if (stray) parts.animal = stray; if (show) body.show = show; if (F.folk) F.folk.grey = 0; }
    };
    return V;
  };
})(typeof window === 'undefined' ? globalThis : window);
