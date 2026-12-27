/* The wolf: one size, about 2 m on two legs. A skinned body (js/wolf_mesh.js, made by tools/wolf_bake.js),
 * fur in shells and long strands, torn cloth, teeth, claws and eyes, on a skeleton moved by code whose hands
 * and feet stay where they are put. Keeps the contract in LOOK.md. */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2, frac = (x) => x - Math.floor(x);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // ---- Quaternions ------------------------------------------------------------------------------------
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
  const qaxis = (axis, a) => { const n = norm(axis), s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
  /* The turn that takes the model's axes to a bone lying along dir, leaning to ref. */
  function basis(dir, ref) {
    const y = norm(dir), z = norm(sub(ref, mul(y, dot(ref, y)))), x = cross(y, z);
    const [m00, m10, m20] = x, [m01, m11, m21] = y, [m02, m12, m22] = z, tr = m00 + m11 + m22;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
    if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
  }

  // ---- The skeleton -----------------------------------------------------------------------------------
  let rig = null; // from the baked data: joints, bones, bind frames, lengths
  const boneData = new Float32Array(32 * 8);
  function makeRig(d) {
    const J = d.joints, names = d.bones.map((b) => b[0]), index = Object.fromEntries(names.map((n, i) => [n, i]));
    const bones = d.bones.map(([name, a, b, ref]) => ({ name, head: J[a], tail: J[b], ref, q: basis(sub(J[b], J[a]), ref), length: len(sub(J[b], J[a])), skin: [0, 0, 0, 1], t: [0, 0, 0] }));
    return { J, bones, index };
  }
  /* Put a bone at `head`, turned by q (bind to world). */
  function setQ(name, head, q) {
    const i = rig.index[name], b = rig.bones[i], t = sub(head, qrot(q, b.head));
    b.skin = q; b.t = t; b.at = head;
    const d = qmul([t[0], t[1], t[2], 0], q), o = i * 8;
    boneData[o] = q[0]; boneData[o + 1] = q[1]; boneData[o + 2] = q[2]; boneData[o + 3] = q[3];
    boneData[o + 4] = d[0] / 2; boneData[o + 5] = d[1] / 2; boneData[o + 6] = d[2] / 2; boneData[o + 7] = d[3] / 2;
  }
  function setBone(name, head, dir, ref) { const b = rig.bones[rig.index[name]]; const c = b.q, q = qmul(basis(dir, ref), [-c[0], -c[1], -c[2], c[3]]); setQ(name, head, q); return q; }
  /* A bind point carried by a bone. */
  const carry = (name, p) => { const b = rig.bones[rig.index[name]]; return add(qrot(b.skin, p), b.t); };
  /* The middle joint of a limb of two bones from a toward c, bending toward pole; returns the joint and where the end comes to. */
  function joint(a, c, l1, l2, pole) {
    const d = sub(c, a), D0 = len(d), D = clamp(D0, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 2e-3), u = mul(d, 1 / (D0 || 1));
    const p = norm(sub(pole, mul(u, dot(pole, u)))), e = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - e * e));
    return [add(add(a, mul(u, e)), mul(p, h)), add(a, mul(u, D))];
  }

  // ---- What he is doing -------------------------------------------------------------------------------
  const state = { x: 0, z: 0, heading: 0, speed: 0, upright: 0, phase: 0, t: 0, head: 0 };
  let headPitch = 0, turnRate = 0, runK = 0, pant = 0, foc = [0, 1, 0], clothFresh = true, sway = [0, 0, 0], lastPos = [0, 0, 0];
  /* Hands 0 1, feet 2 3; left first. at is where the tip of the middle finger or the ball of the foot is. */
  const limbs = [0, 1, 2, 3].map((i) => ({ i, side: i % 2 ? 1 : -1, hand: i < 2, at: [0, 0, 0], from: [0, 0, 0], t: 1, dur: 0.3, lift: 0, last: 0 }));
  state.limbs = limbs;
  const world = (r, u, f) => { const s = Math.sin(state.heading), c = Math.cos(state.heading); return [state.x + r * c + f * s, u, state.z + r * s - f * c]; };
  const dir = (r, u, f) => { const s = Math.sin(state.heading), c = Math.cos(state.heading); return [r * c + f * s, u, r * s - f * c]; };
  /* Where a hand or a foot rests under him. */
  // standing, the hands are planted wide and far forward; going, they come in to where the arms can hold the stride
  const going = () => clamp(state.speed / 1.2, 0, 1);
  const home = (l) => (l.hand ? world(l.side * (0.40 - 0.05 * going()), 0, 0.62 - 0.11 * going() - 0.15 * runK) : world(l.side * lerp(0.235, 0.255, state.upright), 0, lerp(-0.36, 0.05, state.upright)));

  function gait() {
    const up = state.upright > 0.5, run = runK;
    if (up) return { stride: lerp(1.25, 2.2, run), duty: lerp(0.62, 0.42, run), off: [null, null, 0.0, 0.5], lift: lerp(0.10, 0.22, run) };
    // on all fours: a walk that sets down one limb after another, opening into a bound with the hind pair together
    return run < 0.5 ? { stride: lerp(1.0, 1.5, run * 2), duty: 0.64, off: [0.25, 0.75, 0.0, 0.5], lift: 0.11 }
      : { stride: lerp(1.9, 2.6, (run - 0.5) * 2), duty: lerp(0.30, 0.17, (run - 0.5) * 2), off: [0.50, 0.62, 0.0, 0.10], lift: 0.24 };
  }
  function stepLimbs(dt, vel) {
    const g = gait(), moving = state.speed > 0.15, T = clamp(g.stride / Math.max(state.speed, 0.7), 0.26, 1.2);
    if (moving) state.phase = frac(state.phase + dt / T);
    const swinging = limbs.filter((l) => l.t < 1).length;
    for (const l of limbs) {
      if (l.hand && state.upright > 0.5) { l.at = home(l); l.t = 1; continue; } // off the ground
      const off = g.off[l.i], h = home(l);
      if (l.t >= 1) {
        const err = Math.hypot(h[0] - l.at[0], h[2] - l.at[2]);
        let go = false, dur = (1 - g.duty) * T;
        if (moving && off !== null) { const now = frac(state.phase - off); go = now >= g.duty && l.last < g.duty; l.last = now; }
        // a limb the body has run out of reach of lifts at once rather than hang in the air or slide
        if (!go && ((moving && l.miss > 0.04) || (!state.hold && err > (moving ? lerp(0.5, 0.95, runK) : 0.13) && (moving || !swinging)))) { go = true; dur = moving ? 0.16 : 0.24; l.miss = 0; }
        if (go && err > 0.04) { l.from = l.at.slice(); l.t = 0; l.dur = dur; l.lift = g.lift * clamp(err / 0.3, 0.35, 1); }
      }
      if (l.t < 1) {
        l.t = Math.min(1, l.t + dt / l.dur);
        const left = (1 - l.t) * l.dur, ahead = left + (moving ? g.duty * T * 0.5 : 0), to = [h[0] + vel[0] * ahead, 0, h[2] + vel[2] * ahead], e = l.t * l.t * (3 - 2 * l.t);
        l.at = [lerp(l.from[0], to[0], e), Math.sin(Math.PI * l.t) * l.lift, lerp(l.from[2], to[2], e)];
        if (l.t >= 1) l.at[1] = 0;
      }
    }
  }

  function pose() {
    const k = state.upright, K = smooth(0, 1, k), J = rig.J, B = rig.bones, I = rig.index, t = state.t, run = runK;
    const moving = clamp(state.speed / 1.2, 0, 1), ph = state.phase * Math.PI * 2;
    const breath = Math.sin(t * (1.8 + 3.5 * pant)), bound = smooth(0.5, 0.9, run) * (1 - K);
    // the back arches as the hind legs come through and stretches as they drive
    const arch = Math.sin(ph - 0.4) * bound, bob = moving * (bound ? 0 : 1) * (0.022 * Math.cos(ph * 2)) + bound * 0.075 * Math.sin(ph + 0.9);
    const weight = Math.sin(t * 0.55) * 0.012 * (1 - moving);
    const lean = clamp(turnRate * 0.04, -0.09, 0.09);
    const S = (four, two, r, u, f) => [lerp(four[0], two[0], K) + r, lerp(four[1], two[1], K) + u, lerp(four[2], two[2], K) + f]; // [r, u, f]
    const pel = S([0, 0.86, -0.46], [0, 0.97, -0.09], weight, bob - arch * 0.03, arch * 0.09);
    const chain = [pel];
    const want = [S([0, 0.965, -0.24], [0, 1.205, -0.11], weight * 0.7 + lean * 0.3, bob + arch * 0.07, 0), S([0, 1.035, -0.035], [0, 1.41, -0.055], lean, bob + breath * 0.006 + arch * 0.03, -arch * 0.04),
      S([0, 1.085, 0.215], [0, 1.65, 0.055], lean * 1.4, bob + breath * 0.010 - arch * 0.04, -arch * 0.05)];
    const lens = [B[I.pelvis].length, B[I.spine].length, B[I.chest].length];
    for (let i = 0; i < 3; i++) chain.push(add(chain[i], mul(norm(sub(want[i], chain[i])), lens[i])));
    const names = ['pelvis', 'spine', 'chest'];
    for (let i = 0; i < 3; i++) {
      const d = sub(chain[i + 1], chain[i]);
      setBone(names[i], world(...chain[i]), dir(...d), dir(0, d[2], -d[1])); // leaning to the back
    }
    // neck and head: thrust forward, turned where he looks
    const neck = chain[3], yaw = state.head, pitch = headPitch + lerp(-0.38, -0.20, K) +Math.sin(ph * 2) * 0.03 * moving;
    const nd = norm([Math.sin(yaw * 0.45) * 0.8, lerp(-0.55, 0.52, K) + run * 0.12 * (1 - K), lerp(0.93, 0.80, K)]);
    const headAt = add(neck, mul(nd, B[I.neck].length));
    setBone('neck', world(...neck), dir(...nd), dir(0, nd[2], -nd[1]));
    const hd = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const qh = setBone('head', world(...headAt), dir(...hd), dir(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)));
    const headR = dir(Math.cos(yaw), 0, -Math.sin(yaw));
    const snarl = smooth(0.86, 0.99, Math.sin(t * 0.37 + 2.0)) * (1 - moving);
    const open = 0.10 + 0.11 * pant * (0.6 + 0.4 * breath) + 0.04 * moving + 0.08 * run + 0.16 * snarl; // at rest the teeth show
    // the model's x is his right: turning about it by a positive angle lifts the nose, so the jaw opens by a negative one
    setQ('jaw', carry('head', J.jaw), qmul(qaxis(headR, -open), qh));
    for (const [n, e] of [['earL', -1], ['earR', 1]]) {
      const flick = smooth(0.9, 1, Math.sin(t * 1.7 + e * 2.1) * Math.sin(t * 0.9 + e)) * 0.35;
      setQ(n, carry('head', J[n]), qmul(qaxis(headR, run * 0.7 + snarl * 0.5 + flick), qh));
    }
    // arms: long, elbows out, hands flat on the stones or hanging with the claws in
    for (const l of limbs.slice(0, 2)) {
      const s = l.side < 0 ? 'L' : 'R', e = l.side, chest = B[I.chest];
      let sh = carry('chest', J['shoulder' + s]);
      const reach = l.t < 1 ? Math.sin(Math.PI * l.t) : 0;
      sh = add(sh, dir(e * 0.012 * (1 - K), 0.045 * K + breath * 0.006 - reach * 0.02, 0));
      setBone('clav' + s, carry('chest', J.chest), sub(sh, carry('chest', J.chest)), qrot(chest.skin, B[I['clav' + s]].ref));
      // on the ground: fingers down to the stones, wrist up and back
      const gHand = dir(e * 0.08, -0.45, 0.89), gFinger = dir(e * 0.10, -0.56, 0.82);
      const contact = l.at, gk = sub(contact, mul(gFinger, B[I['finger' + s]].length)), gw = sub(gk, mul(gHand, B[I['hand' + s]].length));
      gw[1] = Math.max(gw[1] + 0.012, 0.05 + l.at[1]);
      // in the air: arms hang a little out from the body and swing against the legs
      const swing = Math.sin(ph + (e > 0 ? 0 : Math.PI)) * moving * (0.20 + 0.14 * run);
      const aw = world(e * (0.50 - 0.04 * moving), 0.875 + Math.abs(swing) * 0.3 + breath * 0.008 + bob, 0.21 + swing);
      const aHand = dir(e * 0.02, -0.96, 0.27), aFinger = dir(-e * 0.14, -0.80, 0.58);
      const w = smooth(0.15, 0.85, k), wrist = mix(gw, aw, w), hand = norm(mix(gHand, aHand, w)), finger = norm(mix(gFinger, aFinger, w));
      const back = norm(mix(dir(0, 1, 0.2), dir(e, 0.1, 0.45), w));
      const pole = dir(e * lerp(0.95, 0.75, K), lerp(0.25, 0, K), -1);
      const [el, end] = joint(sh, wrist, B[I['upper' + s]].length, B[I['fore' + s]].length, pole);
      l.miss = len(sub(end, wrist)) * (1 - w);
      setBone('upper' + s, sh, sub(el, sh), dir(e * 0.22, 0, -1));
      setBone('fore' + s, el, sub(end, el), dir(e * 0.22, 0, -1));
      setBone('hand' + s, end, hand, back);
      // in a swing the fingers curl under and then spread to take the ground
      const curl = reach * 0.9 * (1 - w);
      setBone('finger' + s, add(end, mul(hand, B[I['hand' + s]].length)), norm(sub(finger, mul(back, curl))), back);
    }
    // hind legs: thigh forward, hock back, up on the toes
    for (const l of limbs.slice(2)) {
      const s = l.side < 0 ? 'L' : 'R', e = l.side, hip = carry('pelvis', J['hip' + s]);
      const lifted = l.t < 1 ? Math.sin(Math.PI * l.t) : 0;
      const ball = [l.at[0], 0.052 + l.at[1], l.at[2]];
      const up = norm(dir(e * 0.02, lerp(0.74, 0.80, K) - lifted * 0.45, -lerp(0.67, 0.60, K) - lifted * 0.15));
      const hock = add(ball, mul(up, B[I['foot' + s]].length));
      const [knee, end] = joint(hip, hock, B[I['thigh' + s]].length, B[I['shin' + s]].length, dir(e * lerp(0.42, 0.22, K), 0.1, 1));
      setBone('thigh' + s, hip, sub(knee, hip), dir(0, 0, 1));
      setBone('shin' + s, knee, sub(end, knee), dir(0, 0, 1));
      const b = add(end, mul(up, -B[I['foot' + s]].length));
      l.miss = len(sub(b, ball));
      setBone('foot' + s, end, sub(b, end), dir(0, 1, 0));
      setBone('toe' + s, b, dir(e * 0.06, -0.19 - lifted * 0.7, 1), dir(0, 1, 0));
    }
    // tail: hangs, lifts with speed, swings slowly
    let at = carry('pelvis', J.tail0);
    for (let i = 1; i <= 3; i++) {
      const wag = Math.sin(t * 1.25 - i * 0.7) * 0.16 * i * 0.6 - turnRate * 0.05 * i, lift = run * 0.45 + 0.1 * (1 - K);
      const d = norm(dir(wag, -0.55 - i * 0.14 + lift + Math.sin(ph * 2 - i) * 0.08 * moving, -0.75 + i * 0.1));
      setBone('tail' + i, at, d, dir(0, 1, 0)); at = add(at, mul(d, B[I['tail' + i]].length));
    }
    state.breath = breath;
  }

  // ---- Shaders ----------------------------------------------------------------------------------------
  /* Light that goes with the viewer, for him alone, so that he stands off the wall behind him wherever he is:
   * rim is a cold line along his back and head from the moon's side, fill a weak shaping light from the upper
   * right of the eye. */
  const VIEWLIGHT = `
    void viewLight(vec3 P, vec3 N, out vec3 rim, out vec3 fill) {
      vec3 V = normalize(uCam.xyz - P), R = normalize(cross(vec3(0., 1., 0.), V));
      float edge = pow(1. - clamp(dot(N, V), 0., 1.), 2.2);
      rim = uMoonCol.rgb * edge * smoothstep(-.05, .85, dot(N, normalize(vec3(0., 1., 0.) - V * .4 + uMoonDir.xyz * .5)));
      float f = clamp(dot(N, normalize(R * .85 + vec3(0., .55, 0.) + V * .2)), 0., 1.);
      fill = vec3(.48, .43, .43) * f * f;
    }
  `;
  const SKIN = `
    uniform vec4 uBone[64];
    uniform float uBreath;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNor;
    layout(location=2) in vec4 aBone;  // three bones and the material
    layout(location=3) in vec4 aWt;    // their weights and the baked shade
    layout(location=4) in vec4 aCoat;  // fur length, tuft, tuft length, lift
    layout(location=5) in vec4 aFlow;  // lie of the hair, how much it breathes
    vec4 qr, qd;
    void bones() {
      int a = int(aBone.x + .5) * 2, b = int(aBone.y + .5) * 2, c = int(aBone.z + .5) * 2;
      vec4 r0 = uBone[a];
      float wb = aWt.y * (dot(r0, uBone[b]) < 0. ? -1. : 1.), wc = aWt.z * (dot(r0, uBone[c]) < 0. ? -1. : 1.);
      qr = r0 * aWt.x + uBone[b] * wb + uBone[c] * wc; qd = uBone[a + 1] * aWt.x + uBone[b + 1] * wb + uBone[c + 1] * wc;
      float l = length(qr); qr /= l; qd /= l;
    }
    vec3 turn(vec3 v) { return v + 2. * cross(qr.xyz, cross(qr.xyz, v) + qr.w * v); }
    vec3 place(vec3 p) { return turn(p) + 2. * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz)); }
    vec3 restPos() { return aPos + aNor * (aFlow.w * uBreath * .011); }
  `;
  const BODY_VS = () => `${L.FRAME} ${SKIN}
    uniform float uInflate, uOffset;
    out vec3 vP, vN, vRest, vFlow, vRFlow; out vec4 vM;
    void main() {
      bones();
      vec3 n = turn(aNor), p = place(restPos()) + n * (aCoat.x * .064 * uInflate + uOffset);
      vP = p; vN = n; vRest = aPos; vRFlow = aFlow.xyz; vFlow = turn(aFlow.xyz); vM = vec4(aBone.w, aWt.w, aCoat.x * .064, aCoat.y);
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const PATTERN = `
    /* Value noise that is long along the hair. */
    float streak(vec3 p, vec3 flow, float fine, float longer) { vec3 q = p - flow * dot(p, flow) * (1. - 1. / longer); return vnoise(q / fine); }
  `;
  const BODY_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${PATTERN} ${VIEWLIGHT}
    in vec3 vP, vN, vRest, vFlow, vRFlow; in vec4 vM; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN), f = normalize(vRFlow), fw = normalize(vFlow);
      int m = int(vM.x + .5);
      Surf s; s.P = vP; s.ao = vM.y * vM.y * .8 + .2;
      if (m == 0) { // the coat under the fur: dark, streaked the way the hair lies
        float a = streak(vRest, f, .004, 5.), b = streak(vRest, f, .016, 3.);
        s.N = normalize(N + (vec3(a, b, streak(vRest.zxy, f.zxy, .006, 4.)) - .5) * .7);
        s.albedo = vec3(.017, .0145, .0145) * (.35 + 1.1 * a + .5 * b); s.rough = .55; s.f0 = .02; s.rim = .2;
      } else if (m == 1) { // bare hide: wet, lined, with the sinews showing
        float a = vnoise(vRest * 190.), b = vnoise(vRest * 60.), c = streak(vRest, f, .011, 6.);
        s.N = normalize(N + (vec3(a, vnoise(vRest * 190. + 9.), c) - .5) * .42 + (vec3(b, vnoise(vRest * 60. + 5.), vnoise(vRest * 60. + 11.)) - .5) * .28);
        s.albedo = mix(vec3(.016, .018, .022), vec3(.060, .064, .072), smoothstep(.3, .8, c * .6 + b * .4)) * (.7 + .6 * a); s.rough = .52; s.f0 = .035; s.rim = .18;
      } else if (m == 2) {
        s.N = normalize(N + (vec3(vnoise(vRest * 330.), vnoise(vRest * 330. + 3.), vnoise(vRest * 330. + 8.)) - .5) * .5);
        s.albedo = vec3(.008, .006, .006); s.rough = .35; s.f0 = .04; s.rim = .15;
      } else {
        s.N = N; s.albedo = vec3(.09, .018, .016); s.rough = .2; s.f0 = .03; s.rim = .1; s.ao *= .6;
      }
      vec3 rim, fill; viewLight(vP, s.N, rim, fill);
      o = vec4(shade(s) + (s.albedo * fill * 3.6 + rim * .13) * s.ao, 1.);
    }`;

  /* Fur is lit where its vertices are: many layers over the same pixels must stay cheap. */
  const FURLIGHT = `
    out vec3 vDiff, vMoon, vSpec, vRim, vMoonX, vGlint;
    ${VIEWLIGHT}
    void furLight(vec3 P, vec3 N, vec3 T) {
      vec3 V = normalize(uCam.xyz - P), M = uMoonDir.xyz;
      vDiff = mix(uGndAmb.rgb, uSkyAmb.rgb, N.y * .5 + .5) * 1.7; // the cold fill keeps his side from going to a black hole
      vSpec = vec3(0.); vRim = uSkyAmb.rgb * pow(1. - abs(dot(N, V)), 2.) * .25;
      float wetMoon = dot(T, normalize(M + V));
      vGlint = uMoonCol.rgb * pow(sqrt(max(1. - wetMoon * wetMoon, 0.)), 260.) * .06 * clamp(dot(N, M) + .35, 0., 1.);
      float edge = pow(1. - clamp(dot(N, V), 0., 1.), 2.);
      float th = dot(T, normalize(M + V)), ml = dot(N, M);
      vMoon = uMoonCol.rgb * clamp((ml + .25) / 1.25, 0., 1.);
      vMoonX = uMoonCol.rgb * (pow(sqrt(max(1. - th * th, 0.)), 40.) * .05 * clamp(ml + .35, 0., 1.) + edge * (.10 + .9 * pow(max(dot(-V, M), 0.), 2.)) * clamp(ml * .8 + .5, 0., 1.) * .08);
      for (int i = 0; i < int(uWet.z); i++) {
        vec3 d = uLampPos[i].xyz - P; float r2 = dot(d, d), R = uLampPos[i].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.);
        if (w <= 0.) continue;
        vec3 l = d * inversesqrt(max(r2, 1e-4)), E = uLampCol[i].rgb * (w * w / (r2 + 1.));
        float nl = dot(N, l), h = dot(T, normalize(l + V));
        // wet dark hair takes little of a lamp's colour: only its thin rim stays warm
        vec3 dull = mix(vec3(dot(E, vec3(.33))), E, .4);
        vDiff += dull * clamp((nl + .25) / 1.25, 0., 1.) * .45;
        vSpec += dull * pow(sqrt(max(1. - h * h, 0.)), 36.) * clamp(nl + .35, 0., 1.) * .045;
        vGlint += dull * pow(sqrt(max(1. - h * h, 0.)), 260.) * clamp(nl + .35, 0., 1.) * .20;
        vRim += E * edge * (.25 + pow(max(dot(-V, l), 0.), 2.)) * clamp(nl * .8 + .55, 0., 1.) * .45;
      }
      vec3 rim, fill; viewLight(P, N, rim, fill);
      vRim += rim * .09; vDiff += fill * 2.6;
    }`;
  const FUR_TINT = `
    in vec3 vDiff, vMoon, vSpec, vRim, vMoonX, vGlint;
    /* h: 0 at the root, 1 at the tip. */
    vec3 furColor(vec3 P, vec3 N, float h, float ao, float tint) {
      vec3 albedo = mix(vec3(.0075, .0078, .0092), vec3(.031, .031, .036), h * h) * (.45 + 1.1 * tint);
      float sh = moonShadow(P, N), deep = mix(.30, 1., h) * (ao * .8 + .2);
      return albedo * (vDiff * 1.15 + vMoon * sh) * deep * 1.1 + (vSpec + vMoonX * sh) * smoothstep(.15, 1., h) * (.35 + 1.3 * tint) * deep + vRim * (.15 + .85 * h) * (.6 + .8 * tint)
        + vGlint * smoothstep(.6, .95, h) * smoothstep(.45, .85, tint) * deep; // water on the tips
    }`;

  const SHELL_VS = () => `${L.FRAME} ${SKIN} ${FURLIGHT}
    uniform float uLayers; uniform vec3 uSway;
    out vec3 vP, vN, vRest, vRFlow; out vec4 vM;
    void main() {
      bones();
      float h = (uLayers - float(gl_InstanceID)) / uLayers, l = aCoat.x * .064;
      vec3 n = turn(aNor), fl = turn(aFlow.xyz);
      vec3 p = place(restPos()) + (n * .62 + fl * (.35 + .65 * h) + vec3(0., -.35 * h, 0.) + uSway * h * .5) * (l * h);
      vP = p; vN = n; vRest = aPos; vRFlow = aFlow.xyz; vM = vec4(h, aWt.w, l, aBone.w);
      furLight(p, n, normalize(fl + n * .55));
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const SHELL_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${PATTERN} ${FUR_TINT}
    uniform float uGrain, uCover;
    in vec3 vP, vN, vRest, vRFlow; in vec4 vM; out vec4 o;
    void main() {
      clipMirror(vP);
      float h = vM.x;
      if (vM.z < .0035 || vM.w > .5) discard;
      vec3 f = normalize(vRFlow), q = vRest - f * dot(vRest, f) * .80;
      // wet hair gathers into points: toward the tips each clump closes on its middle
      vec3 cell = floor(q / .021), mid = (cell + .5 + (vec3(hash13(cell), hash13(cell + 7.1), hash13(cell + 13.7)) - .5) * .7) * .021;
      q += (q - mid) * h * h * 1.1;
      float a = vnoise(q / uGrain), clump = hash13(cell + 3.3);
      float need = mix(.02, .66 + .22 * (1. - clump), h);
      float cover = clamp((a - need) / .13 + .5, 0., 1.);
      if (cover < (uCover > .5 ? .5 : .06)) discard;
      o = vec4(furColor(vP, normalize(vN), h, vM.y, a * .5 + clump * .6 - .05), cover);
    }`;

  const STRAND_VS = () => `${L.FRAME} ${SKIN} ${FURLIGHT}
    layout(location=6) in vec4 aS; // how far along, which side, random, width
    uniform vec3 uSway; uniform float uWide;
    out vec3 vP, vN; out vec4 vM; out float vAo;
    void main() {
      bones();
      float t = aS.x, l = aCoat.z * .16, lift = aCoat.w, r = aS.z;
      vec3 n = turn(aNor), fl = turn(aFlow.xyz), root = place(restPos()) + n * (aCoat.x * .064 * .35);
      vec3 d = fl * (1. - lift * .45) + n * (.05 + lift * .45);
      d = normalize(d);
      float tw = uCam.w * 2.3 + r * 40.;
      vec3 bend = vec3(0., -1., 0.) * (.80 - .35 * lift)+ fl * (.35 * lift) + uSway + vec3(sin(tw), 0., cos(tw * .8)) * .05;
      vec3 p = root + (d * t + bend * (t * t * .6)) * l, along = normalize(d + bend * (t * 1.2));
      vec3 side = normalize(cross(along, uCam.xyz - p));
      p += side * aS.y * aS.w * uWide * (1. - t * .75);
      vP = p; vN = n; vM = vec4(t, aS.y, r, l); vAo = aWt.w;
      furLight(p, normalize(n + d * .35), along);
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const STRAND_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${FUR_TINT}
    uniform float uCover;
    in vec3 vP, vN; in vec4 vM; in float vAo; out vec4 o;
    void main() {
      clipMirror(vP);
      float t = vM.x, x = vM.y, r = vM.z;
      // a lock of several hairs that part toward the tip
      float a = vnoise(vec3(x * (2.2 + t * .8) + r * 57., t * 1.4, r * 13.));
      float cover = clamp((a - mix(.08, .55, t)) * 4. + .5, 0., 1.) * (1. - smoothstep(.55, 1., abs(x))) * (1. - smoothstep(.85, 1., t));
      if (cover < (uCover > .5 ? .34 : .06)) discard;
      o = vec4(furColor(vP, normalize(vN), .2 + .7 * t, vAo, a * .5 + r * .3 - .08) * .92, cover);
    }`;

  /* Cloth that lies on the body: the same skin pushed out, with torn edges cut into it. */
  const WRAP_VS = () => `${L.FRAME} ${SKIN}
    layout(location=6) in vec2 aC; // how far inside the piece, which cloth
    out vec3 vP, vN, vRest; out vec3 vM;
    void main() {
      bones();
      vec3 n = turn(aNor);
      float fold = sin(aPos.x * 61. + aPos.y * 23.) * sin(aPos.z * 47. - aPos.y * 17.);
      vec3 p = place(restPos()) + n * (aCoat.x * .064 * .5 + .018 + aC.y * .004 + (aC.y < .5 ? .022 : 0.) + fold * .022);
      vP = p; vN = n; vRest = aPos; vM = vec3(aC, aWt.w);
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const CLOTH_SHADE = `
    vec3 cloth(vec3 P, vec3 N, vec3 rest, float kind, float ao) {
      float weave = vnoise(rest * vec3(190., 45., 190.)) * .5 + vnoise(rest * vec3(45., 190., 45.)) * .5, dirt = vnoise(rest * 14.), fold = vnoise(rest * vec3(38., 9., 38.));
      vec3 base = kind < .5 ? vec3(.135, .130, .120) : kind < 1.5 ? vec3(.040, .036, .036) : vec3(.030, .015, .014); // dirty linen, dun wool, old madder
      float crease = smoothstep(.28, .62, vnoise(rest * vec3(46., 13., 46.) + 3. * vnoise(rest * 11.)));
      N = normalize(N + (vec3(fold, vnoise(rest * 30. + 4.), vnoise(rest * vec3(9., 38., 38.) + 8.)) - .5) * .7);
      vec3 albedo = base * (.25 + 1.2 * weave) * (.3 + 1.3 * dirt * dirt), V = normalize(uCam.xyz - P), M = uMoonDir.xyz;
      float deep = ao * (.30 + .55 * fold + .60 * crease) * (.25 + 1.5 * smoothstep(.2, .8, vnoise(rest * vec3(52., 5., 52.) + 2. * vnoise(rest * 9.)))), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
      vec3 c = albedo * mix(uGndAmb.rgb, uSkyAmb.rgb, N.y * .5 + .5) * deep * 1.3;
      c += uMoonCol.rgb * albedo * (max(dot(N, M), 0.) + edge * max(dot(-V, M), 0.) * 1.4) * moonShadow(P, N) * deep;
      for (int i = 0; i < lampCount(); i++) {
        vec3 L; vec3 E = lampAt(i, P, L);
        c += E * albedo * (clamp((dot(N, L) + .3) / 1.3, 0., 1.) + edge * max(dot(-V, L), 0.) * 1.2) * deep;
      }
      vec3 rim, fill; viewLight(P, N, rim, fill);
      c += (albedo * fill * 2.0 + rim * .04) * ao;
      if (uMoonDir.w > .5) c = haze(c, P);
      return c;
    }`;
  const WRAP_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${VIEWLIGHT} ${CLOTH_SHADE}
    in vec3 vP, vN, vRest; in vec3 vM; out vec4 o;
    void main() {
      clipMirror(vP);
      float rag = vnoise(vRest * 23.) * .5 + vnoise(vRest * vec3(75., 9., 75.)) * .9 + vnoise(vRest * 61.) * .3 - .85;
      float tear = vM.y < .5 ? .05 : .15;
      if (vM.x + rag * tear < 0.) discard;
      if (vnoise(vRest * vec3(34., 11., 34.) + 20.) > .88 && vM.y < 1.5) discard; // holes and slits
      float hem = 1. - smoothstep(.0, .016, vM.x + rag * tear); // the torn edge: frayed threads, then the shadow under them
      o = vec4(cloth(vP, normalize(vN), vRest, vM.y, vM.z * .8 + .2) * mix(1., vnoise(vRest * vec3(260., 40., 260.)) > .5 ? 1.7 : .35, hem), 1.);
    }`;
  /* Loose rags: moved on the processor, drawn from both sides. */
  const RAG_VS = () => `${L.FRAME}
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aU;
    out vec3 vP, vN; out vec4 vU;
    void main() { vP = aPos; vN = aNor; vU = aU; gl_Position = uViewProj * vec4(aPos, 1.); }`;
  const RAG_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${VIEWLIGHT} ${CLOTH_SHADE}
    in vec3 vP, vN; in vec4 vU; out vec4 o;
    void main() {
      clipMirror(vP);
      float u = vU.x, v = vU.y, r = vU.w;
      // ragged: the sides fray, the end is torn into tongues
      float side = min(u, 1. - u) - (vnoise(vec3(v * 15., r * 9., u)) - .35) * .34 * (.35 + v);
      float end = 1. - v - vnoise(vec3(u * 6. + r * 30., r, 0.)) * .42 - vnoise(vec3(u * 19., v * 4., r * 3.)) * .12 + .08;
      if (side < 0. || end < 0.) discard;
      vec3 N = normalize(vN); if (dot(N, uCam.xyz - vP) < 0.) N = -N;
      o = vec4(cloth(vP, N, vec3(u * .13 + r, v * .5, r * 3.), vU.z, .9), 1.);
    }`;
  /* Teeth, claws, tongue, eyes. */
  const BIT_VS = () => `${L.FRAME} ${SKIN}
    uniform float uClaw; // how much of a finger claw is drawn in; aFlow.xyz reaches from the point back to its root
    out vec3 vP, vN, vRest; out float vKind; out float vT;
    void main() {
      bones();
      vec3 p = place(aPos + aFlow.xyz * uClaw); vP = p; vN = turn(aNor); vRest = aPos; vKind = aBone.w; vT = aCoat.x;
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const BIT_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    in vec3 vP, vN, vRest; in float vKind; in float vT; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN); int k = int(vKind + .5);
      Surf s; s.P = vP; s.N = N; s.ao = 1.; s.rim = .2;
      if (k == 4) { s.albedo = mix(vec3(.16, .09, .05), vec3(.50, .42, .28), vT) * (.7 + .5 * vnoise(vRest * 400.)); s.rough = .22; s.f0 = .04; s.ao = .55 + .45 * vT; }
      else if (k == 5) { s.albedo = mix(vec3(.035, .024, .018), vec3(.012, .009, .009), vT) * (.7 + .6 * vnoise(vRest * vec3(500., 60., 500.))); s.rough = .24; s.f0 = .04; s.rim = .22; }
      else if (k == 7) { s.albedo = vec3(.12, .022, .022); s.rough = .18; s.f0 = .03; s.ao = .6; }
      else { // the eye: amber, lit from inside a little, a dark upright pupil and a wet glint
        vec3 V = normalize(uCam.xyz - vP);
        float iris = smoothstep(.25, .75, vT);
        vec3 c = vec3(1.0, .40, .045) * iris * 1.4 * (.65 + .55 * vnoise(vRest * 700.));
        c *= 1. - .85 * smoothstep(.985, .997, vT);
        c += vec3(1.3, 1.15, .95) * pow(max(dot(reflect(-V, N), normalize(uMoonDir.xyz + vec3(0., .6, 0.))), 0.), 90.);
        o = vec4(c, 1.); return;
      }
      o = vec4(shade(s), 1.);
    }`;

  // ---- Building what is drawn -------------------------------------------------------------------------
  const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  function unpack(m) {
    return { pos: Float32Array.from(new Int16Array(bytes(m.pos).buffer), (v) => v / 10000), nor: Float32Array.from(new Int8Array(bytes(m.nor).buffer), (v) => v / 127),
      bone: bytes(m.bone), wt: bytes(m.wt), coat: bytes(m.coat), flow: Float32Array.from(new Int8Array(bytes(m.flow).buffer), (v) => v / 127), idx: new Uint16Array(bytes(m.idx).buffer) };
  }
  let data = null; // unpacked once: it outlives a lost context
  const attribs = (gl, m) => [
    { loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone, type: gl.UNSIGNED_BYTE }, { loc: 3, size: 4, data: m.wt, type: gl.UNSIGNED_BYTE, normalized: true },
    { loc: 4, size: 4, data: m.coat, type: gl.UNSIGNED_BYTE, normalized: true }, { loc: 5, size: 4, data: m.flow },
  ];

  let seed = 1;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  /* Long locks for the mane, neck, elbows, belly and tail: rooted on the coarse body where its tuft says. */
  function strands(m) {
    seed = 911;
    const tris = m.idx.length / 3, weight = new Float32Array(tris); let total = 0;
    const P = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    for (let t = 0; t < tris; t++) {
      const [a, b, c] = [m.idx[t * 3], m.idx[t * 3 + 1], m.idx[t * 3 + 2]], tuft = (m.coat[a * 4 + 1] + m.coat[b * 4 + 1] + m.coat[c * 4 + 1]) / 765;
      const long = (m.coat[a * 4 + 2] + m.coat[b * 4 + 2] + m.coat[c * 4 + 2]) / 765 * 0.16;
      total += weight[t] = len(cross(sub(P(b), P(a)), sub(P(c), P(a)))) * 0.5 * tuft * tuft * (0.5 + long * 6);
    }
    const count = 9500, roots = [];
    let acc = 0, next = 0.5 * total / count;
    for (let t = 0; t < tris; t++) {
      acc += weight[t];
      while (next < acc) {
        next += total / count;
        let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        roots.push([t, 1 - u - v, u, v]);
      }
    }
    for (let i = roots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [roots[i], roots[j]] = [roots[j], roots[i]]; } // any first part of the list is an even share
    const SEG = 4, V = (SEG + 1) * 2, n = Math.min(roots.length, 9500);
    const o = { pos: new Float32Array(n * V * 3), nor: new Float32Array(n * V * 3), bone: new Uint8Array(n * V * 4), wt: new Uint8Array(n * V * 4), coat: new Uint8Array(n * V * 4), flow: new Float32Array(n * V * 4), s: new Float32Array(n * V * 4), idx: new Uint32Array(n * SEG * 6) };
    for (let r = 0; r < n; r++) {
      const [t, wa, wb, wc] = roots[r], ids = [m.idx[t * 3], m.idx[t * 3 + 1], m.idx[t * 3 + 2]], ws = [wa, wb, wc];
      const near = ids[ws.indexOf(Math.max(...ws))];
      const lerp3 = (arr, size, k) => ws[0] * arr[ids[0] * size + k] + ws[1] * arr[ids[1] * size + k] + ws[2] * arr[ids[2] * size + k];
      const vary = 0.75 + 0.45 * rnd(), rv = rnd(), width = 0.0030 + 0.0034 * rnd();
      const flow = [lerp3(m.flow, 4, 0), lerp3(m.flow, 4, 1), lerp3(m.flow, 4, 2)], root = [lerp3(m.pos, 3, 0), lerp3(m.pos, 3, 1), lerp3(m.pos, 3, 2)];
      const cell = root.map((v) => Math.floor(v / 0.055)), odd = (k) => frac(Math.sin(cell[0] * 127.1 + cell[1] * 311.7 + cell[2] * 74.7 + k * 19.19) * 43758.5453);
      // the hairs of one patch lean to its middle and share a turn: wet fur hangs in points
      const jit = [0, 1, 2].map((k) => flow[k] + (rnd() - 0.5) * 0.28 + (odd(k) - 0.5) * 0.75 + ((cell[k] + 0.5) * 0.055 - root[k]) * 18);
      for (let s = 0; s <= SEG; s++) for (let e = 0; e < 2; e++) {
        const v = r * V + s * 2 + e;
        for (let k = 0; k < 3; k++) { o.pos[v * 3 + k] = lerp3(m.pos, 3, k); o.nor[v * 3 + k] = lerp3(m.nor, 3, k); }
        for (let k = 0; k < 4; k++) { o.bone[v * 4 + k] = m.bone[near * 4 + k]; o.wt[v * 4 + k] = m.wt[near * 4 + k]; o.coat[v * 4 + k] = m.coat[near * 4 + k]; }
        o.coat[v * 4 + 2] = Math.min(255, lerp3(m.coat, 4, 2) * vary * (0.7 + 0.65 * odd(5)));
        o.flow.set([...norm(jit), m.flow[near * 4 + 3]], v * 4);
        o.s.set([s / SEG, e * 2 - 1, rv, width], v * 4);
      }
      for (let s = 0; s < SEG; s++) { const a = r * V + s * 2; o.idx.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], (r * SEG + s) * 6); }
    }
    o.count = n;
    return o;
  }

  /* What he still wears: f says how far inside a piece a point of the body is (metres). Positions are in the bind pose. */
  const PIECES = [
    // what is left of the breeches: a short torn wrap round the hips, longer on the left thigh
    { kind: 1, f(p, bone) { if (!/^(pelvis|thigh|spine)$/.test(bone)) return -1; return Math.min(1.03 - p[1], p[1] - (p[0] < 0 ? 0.78 : 0.90) + p[2] * 0.10); } },
    // the belt cloth, dark red, wound over it and hanging lower on one side
    { kind: 2, f(p, bone) { if (!/^(pelvis|thigh|spine)$/.test(bone)) return -1; const mid = 0.985 + p[0] * 0.12 + p[2] * 0.14; return 0.033 - Math.abs(p[1] - mid); } },
    // what is left of the shirt: one strip of dirty linen still over the left shoulder
    { kind: 0, f(p, bone) {
      if (!/^(chest|spine|clav)$/.test(bone)) return -1;
      const band = 0.055 - Math.abs((p[1] - 1.29) + (p[0] + 0.09) * 0.95);
      return Math.min(band, 0.05 - p[0], p[0] + 0.30, 1.45 - p[1], p[2] + 0.06);
    } },
  ];

  /* Pieces of cloth lying on the near body: each says for a point how far inside it is (metres) and its cloth. */
  function wraps(m) {
    const nv = m.pos.length / 3, names = rig.bones.map((b) => b.name);
    const kindOf = (i) => names[m.bone[i * 4]].replace(/[LR]$/, '');
    const o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], c: [], idx: [] };
    for (const piece of PIECES) {
      const value = new Float32Array(nv), map = new Int32Array(nv).fill(-1);
      for (let i = 0; i < nv; i++) value[i] = piece.f([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], kindOf(i));
      for (let t = 0; t < m.idx.length; t += 3) {
        const ids = [m.idx[t], m.idx[t + 1], m.idx[t + 2]];
        if (Math.max(...ids.map((i) => value[i])) < -0.04 || Math.min(...ids.map((i) => value[i])) < -0.5) continue;
        for (const i of ids) {
          if (map[i] < 0) {
            map[i] = o.pos.length / 3;
            for (let k = 0; k < 3; k++) { o.pos.push(m.pos[i * 3 + k]); o.nor.push(m.nor[i * 3 + k]); }
            for (let k = 0; k < 4; k++) { o.bone.push(m.bone[i * 4 + k]); o.wt.push(m.wt[i * 4 + k]); o.coat.push(m.coat[i * 4 + k]); o.flow.push(m.flow[i * 4 + k]); }
            o.c.push(Math.max(value[i], -0.2), piece.kind);
          }
          o.idx.push(map[i]);
        }
      }
    }
    return { pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), bone: Uint8Array.from(o.bone), wt: Uint8Array.from(o.wt), coat: Uint8Array.from(o.coat), flow: Float32Array.from(o.flow), c: Float32Array.from(o.c), idx: Uint32Array.from(o.idx) };
  }

  /* Under cloth the fur is pressed flat and grows no locks. */
  function press(m, piece, names) {
    for (let i = 0; i < m.pos.length / 3; i++) {
      const bone = names[m.bone[i * 4]].replace(/[LR]$/, ''), v = piece.f([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], bone);
      const ridge = bone === 'chest' && m.nor[i * 3 + 2] * 0.7 + m.nor[i * 3 + 1] * 0.7 > 0.55; // the top of the back
      if (v > -0.01 && !ridge) { m.coat[i * 4] *= 0.3; m.coat[i * 4 + 1] *= v > 0.02 ? 0 : 0.35; }
    }
  }

  /* Teeth, claws, tongue and eyes, each fixed to one bone. */
  function bits() {
    const J = rig.J, o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], idx: [] };
    const F = (r, u, f) => [r, u, -f], H = J.head, h = (r, u, f) => add(H, F(r, u, f)), jw = (r, u, f) => add(J.jaw, F(r, u, f));
    const vert = (p, n, bone, kind, t) => { o.pos.push(...p); o.nor.push(...n); o.bone.push(rig.index[bone], 0, 0, kind); o.wt.push(255, 0, 0, 255); o.coat.push(Math.round(t * 255), 0, 0, 0); o.flow.push(0, 0, 0, 0); return o.pos.length / 3 - 1; };
    /* A horn from a, along d, curving toward c; radius r at the root. */
    function horn(a, d, c, length, r, bone, kind, draws) {
      const from = o.pos.length / 3;
      const R = 5, S = 6, rows = [];
      let p = a.slice(), t = norm(d);
      for (let i = 0; i <= R; i++) {
        const u = i / R, x = norm(cross(t, Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, t), rad = r * Math.pow(1 - u, 0.8) + 0.0004, row = [];
        for (let s = 0; s < S; s++) { const g = (s / S) * Math.PI * 2, n = add(mul(x, Math.cos(g)), mul(z, Math.sin(g))); row.push(vert(add(p, mul(n, rad)), n, bone, kind, u)); }
        rows.push(row);
        p = add(p, mul(t, length / R)); t = norm(add(t, mul(c, 0.42)));
      }
      for (let i = 0; i < R; i++) for (let s = 0; s < S; s++) { const a0 = rows[i][s], a1 = rows[i][(s + 1) % S], b0 = rows[i + 1][s], b1 = rows[i + 1][(s + 1) % S]; o.idx.push(a0, a1, b0, b0, a1, b1); }
      if (draws) for (let v = from; v < o.pos.length / 3; v++) for (let k = 0; k < 3; k++) o.flow[v * 4 + k] = a[k] - o.pos[v * 3 + k];
    }
    function ball(c, r, bone, kind, look, scale) {
      const R = 8, S = 12, rows = [], sc = scale || [1, 1, 1];
      for (let i = 0; i <= R; i++) {
        const a = (i / R - 0.5) * Math.PI, row = [];
        for (let s = 0; s < S; s++) { const g = (s / S) * Math.PI * 2, n = [Math.cos(a) * Math.cos(g), Math.sin(a), Math.cos(a) * Math.sin(g)]; row.push(vert(add(c, [n[0] * r * sc[0], n[1] * r * sc[1], n[2] * r * sc[2]]), n, bone, kind, look ? clamp(dot(n, look), 0, 1) : 0.5)); }
        rows.push(row);
      }
      for (let i = 0; i < R; i++) for (let s = 0; s < S; s++) { const a0 = rows[i][s], a1 = rows[i][(s + 1) % S], b0 = rows[i + 1][s], b1 = rows[i + 1][(s + 1) % S]; o.idx.push(a0, b0, a1, a1, b0, b1); }
    }
    for (const e of [-1, 1]) {
      const s = e < 0 ? 'L' : 'R';
      ball(h(e * 0.047, 0.022, 0.084), 0.009, 'head', 6, norm(F(e * 0.55, 0.05, 0.83)));
      // upper teeth along the lip, the fangs near the front
      for (let i = 0; i < 6; i++) { const u = i / 5, a = h(e * lerp(0.050, 0.028, u), lerp(-0.056, -0.064, u), lerp(0.115, 0.228, u)); horn(a, F(e * 0.15, -1, 0.05), F(0, 0, -0.3), i === 4 ? 0.050 : 0.015 + (i % 2) * 0.005, i === 4 ? 0.0090 : 0.0048, 'head', 4); }
      for (let i = 0; i < 3; i++) horn(h(e * (0.005 + i * 0.008), -0.066, 0.250 - i * 0.003), F(0, -1, 0.1), F(0, 0, -0.2), 0.013, 0.0036, 'head', 4);
      for (let i = 0; i < 5; i++) { const u = i / 4, a = jw(e * lerp(0.040, 0.018, u), lerp(-0.006, -0.026, u), lerp(0.08, 0.196, u)); horn(a, F(e * 0.1, 1, 0.1), F(0, 0, -0.3), i === 4 ? 0.040 : 0.013 + (i % 2) * 0.004, i === 4 ? 0.0078 : 0.0042, 'jaw', 4); }
      // claws: hooked, one on each finger, the thumb and each toe
      const W = J['wrist' + s], K = J['knuckle' + s], T = J['tip' + s];
      const spread = [-0.100, -0.034, 0.034, 0.100], reach = [0.9, 1.06, 1.1, 0.96];
      for (let i = 0; i < 4; i++) {
        const a = add(K, [spread[i] * 0.85, 0, 0]), tip = add(mix(K, T, reach[i]), [spread[i] * 1.55, 0, 0]), d = norm(sub(tip, a));
        horn(add(tip, mul(d, 0.006)), add(d, F(0, 0.30, 0.30)), F(0, -0.75, -0.3), 0.115, 0.020, 'finger' + s, 5, true);
      }
      const th1 = add(mix(W, K, 0.95), [-e * 0.085, -0.005, 0]), th2 = add(mix(K, T, 0.65), [-e * 0.11, 0, 0]);
      horn(th2, add(norm(sub(th2, th1)), F(0, 0.2, 0.2)), F(0, -0.7, -0.3), 0.085, 0.015, 'hand' + s, 5, true);
      const Ba = J['ball' + s], Tt = J['toe' + s], toes = [-0.056, -0.019, 0.019, 0.056];
      for (let i = 0; i < 4; i++) { const inner = i === 1 || i === 2, t = add(Tt, [toes[i] * 1.45, -0.004, inner ? -0.014 : 0.028]), a = add(Ba, [toes[i] * 0.8, 0.004, 0]); horn(t, add(norm(sub(t, a)), F(0, 0.45, 0)), F(0, -0.62, 0), 0.082, 0.018, 'toe' + s, 5); }
    }
    ball(jw(0, -0.020, 0.10), 1, 'jaw', 7, null, [0.026, 0.008, 0.085]); // tongue
    return { pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), bone: Uint8Array.from(o.bone), wt: Uint8Array.from(o.wt), coat: Uint8Array.from(o.coat), flow: Float32Array.from(o.flow), idx: Uint16Array.from(o.idx) };
  }

  // ---- Loose rags -------------------------------------------------------------------------------------
  const ROWS = 8;
  /* bone and bind point of the two top corners, how long, which cloth */
  function ragList() {
    const J = rig.J, F = (r, u, f) => [r, u, -f], out = [];
    const rag = (bone, a, b, length, kind) => out.push({ bone, a, b, length, kind, r: (out.length * 0.618) % 1, p: new Float32Array(ROWS * 6), q: new Float32Array(ROWS * 6) });
    const P = J.pelvis, at = (r, u, f) => add(P, F(r, u, f));
    // round the belt: (angle from the front, length, cloth)
    for (const [ang, length, kind] of [[-0.30, 0.46, 1], [0.12, 0.40, 1],[0.55, 0.34, 1], [1.15, 0.38, 1], [1.80, 0.44, 1], [2.45, 0.36, 1], [2.95, 0.50, 0], [-2.90, 0.42, 1], [-2.35, 0.52, 1], [-1.75, 0.34, 0], [-1.05, 0.44, 1]]) {
      const c = (a) => at(Math.sin(a) * 0.235, 0.07, Math.cos(a) * 0.215);
      rag('pelvis', c(ang - 0.42), c(ang + 0.42), length + 0.13, kind);
    }
    // two tatters of the shirt hanging from the strip on the shoulder
    const S = J.shoulderL;
    rag('clavL', add(S, F(0.02, 0.07, -0.13)), add(S, F(0.11, 0.06, -0.14)), 0.34, 0);
    rag('clavL', add(S, F(-0.11, 0.03, -0.03)), add(S, F(-0.08, 0.06, -0.11)), 0.30, 0);
    // the torn ends that make his outline: over the loins, and down each hip
    rag('pelvis', add(P, F(-0.14, 0.15, -0.12)), add(P, F(-0.05, 0.15, -0.14)), 0.44, 1);
    rag('pelvis', add(P, F(0.03, 0.15, -0.14)), add(P, F(0.11, 0.15, -0.12)), 0.32, 1);
    rag('pelvis', add(P, F(-0.24, 0.11, -0.10)), add(P, F(-0.24, 0.12, 0.00)), 0.44, 1);
    rag('pelvis', add(P, F(0.24, 0.12, 0.02)), add(P, F(0.24, 0.10, -0.10)), 0.48, 2);
    return out;
  }
  let rags = null, ragVerts = null;
  /* Capsules the rags may not pass into: [bone, from, bone, to, radius]. */
  const HARD = [['thighL', 'hipL', 'shinL', 'kneeL', 0.168], ['thighR', 'hipR', 'shinR', 'kneeR', 0.168], ['shinL', 'kneeL', 'footL', 'hockL', 0.095], ['shinR', 'kneeR', 'footR', 'hockR', 0.095],
    ['pelvis', 'pelvis', 'spine', 'waist', 0.225], ['spine', 'waist', 'chest', 'chest', 0.17], ['chest', 'chest', 'neck', 'neck', 0.245]];
  function stepRags(dt) {
    const caps = HARD.map(([ba, a, bb, b, r]) => { const p = carry(ba, rig.J[a]), q = carry(bb, rig.J[b]); return { p, d: sub(q, p), l2: dot(sub(q, p), sub(q, p)) || 1e-6, r }; });
    const steps = clothFresh ? 90 : Math.min(3, Math.max(1, Math.round(dt * 60))), h = 1 / 60;
    for (const g of rags) {
      const top = [carry(g.bone, g.a), carry(g.bone, g.b)], seg = g.length / (ROWS - 1), width = len(sub(g.b, g.a));
      const P = g.p, Q = g.q;
      if (clothFresh) for (let r = 0; r < ROWS; r++) for (let c = 0; c < 2; c++) { const p = add(top[c], [0, -seg * r, 0]); P.set(p, (r * 2 + c) * 3); Q.set(p, (r * 2 + c) * 3); }
      for (let n = 0; n < steps; n++) {
        for (let i = 2; i < ROWS * 2; i++) {
          const o = i * 3, wind = Math.sin(state.t * 2.1 + g.r * 20 + i * 0.3) * 0.35;
          for (let k = 0; k < 3; k++) { const x = P[o + k], v = (x - Q[o + k]) * 0.84; Q[o + k] = x; P[o + k] = x + v + (k === 1 ? -8.0 : wind * (k === 0 ? 1 : 0.4)) * h * h; }
        }
        for (let c = 0; c < 2; c++) P.set(top[c], c * 3);
        for (let it = 0; it < 3; it++) {
          const tie = (i, j, rest) => {
            const a = i * 3, b = j * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6, fix = (d - rest) / d;
            const wa = i < 2 ? 0 : j < 2 ? 1 : 0.5, wb = j < 2 ? 0 : i < 2 ? 1 : 0.5;
            P[a] += dx * fix * wa; P[a + 1] += dy * fix * wa; P[a + 2] += dz * fix * wa; P[b] -= dx * fix * wb; P[b + 1] -= dy * fix * wb; P[b + 2] -= dz * fix * wb;
          };
          for (let r = 1; r < ROWS; r++) { const w = width * (1 - 0.35 * r / ROWS); tie((r - 1) * 2, r * 2, seg); tie((r - 1) * 2 + 1, r * 2 + 1, seg); tie(r * 2, r * 2 + 1, w); tie((r - 1) * 2, r * 2 + 1, Math.hypot(seg, w)); }
          for (let i = 2; i < ROWS * 2; i++) {
            const o = i * 3;
            for (const c of caps) {
              const t = clamp(((P[o] - c.p[0]) * c.d[0] + (P[o + 1] - c.p[1]) * c.d[1] + (P[o + 2] - c.p[2]) * c.d[2]) / c.l2, 0, 1);
              const dx = P[o] - c.p[0] - c.d[0] * t, dy = P[o + 1] - c.p[1] - c.d[1] * t, dz = P[o + 2] - c.p[2] - c.d[2] * t, d = Math.hypot(dx, dy, dz);
              if (d < c.r && d > 1e-5) { const k = (c.r - d) / d; P[o] += dx * k; P[o + 1] += dy * k; P[o + 2] += dz * k; }
            }
            // wet wool is heavy: it never flies out flat from where it hangs
            const lowest = top[i & 1][1] - seg * (i >> 1) * 0.6;
            if (P[o + 1] > lowest) P[o + 1] = lowest;
            if (P[o + 1] < 0.015) P[o + 1] = 0.015;
          }
        }
      }
    }
    clothFresh = false;
    // the two columns are drawn as three, the middle one pushed out into a fold
    let v = 0;
    for (const g of rags) {
      const P = g.p, at = (r, c) => [P[(r * 2 + c) * 3], P[(r * 2 + c) * 3 + 1], P[(r * 2 + c) * 3 + 2]];
      for (let r = 0; r < ROWS; r++) {
        const a = at(r, 0), b = at(r, 1), u = at(Math.max(r - 1, 0), 0), d = at(Math.min(r + 1, ROWS - 1), 0);
        const n = norm(cross(sub(b, a), sub(d, u))), fold = mul(n, Math.sin(r * 2.3 + g.r * 11) * 0.085 * (r / ROWS));
        for (let c = 0; c < 3; c++) {
          const p = c === 1 ? add(mix(a, b, 0.5), fold) : c === 0 ? a : b;
          ragVerts.pos.set(p, v * 3); ragVerts.nor.set(n, v * 3); ragVerts.u.set([c / 2, r / (ROWS - 1), g.kind, g.r], v * 4); v++;
        }
      }
    }
  }

  // ---- On the stones and in the air -------------------------------------------------------------------
  /* The wet ground is darkest right under him and under each hand and foot: soft flat patches that only darken. */
  const BLOB_VS = () => `${L.FRAME}
    uniform vec4 uBlob[5]; uniform vec4 uAxis[5];  // xz of the middle, half length, half width; heading (sin, cos), strength
    out vec2 vK; out float vA;
    void main() {
      vec4 b = uBlob[gl_InstanceID], a = uAxis[gl_InstanceID];
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., f = vec2(a.x, -a.y), r = vec2(a.y, a.x);
      vec2 p = b.xy + f * k.y * b.z + r * k.x * b.w;
      vK = k; vA = a.z;
      gl_Position = uViewProj * vec4(p.x, .006, p.y, 1.);
    }`;
  const BLOB_FS = 'in vec2 vK; in float vA; out vec4 o; void main() { float d = dot(vK, vK); o = vec4(0., 0., 0., vA * pow(max(1. - d, 0.), 1.6)); }';
  const AIR_VS = () => `${L.FRAME}
    layout(location=0) in float aC; layout(location=1) in vec4 aP; layout(location=2) in vec4 aQ; // place and size; strength, kind, seed
    out vec2 vK; out vec4 vQ; out vec3 vC;
    void main() {
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
      vec3 to = normalize(uCam.xyz - aP.xyz), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt);
      vec3 p = aP.xyz + (rt * k.x + up * k.y * (aQ.y > .5 ? .55 : 1.)) * aP.w;
      vec3 l = uSkyAmb.rgb * 1.3 + uMoonCol.rgb * .16;
      // breath takes the colour of the cold sky; only water thrown off his back catches the lamps
      if (aQ.y > .5) for (int i = 0; i < int(uWet.z); i++) { vec3 t = uLampPos[i].xyz - aP.xyz; float r2 = dot(t, t), R = uLampPos[i].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.); l += uLampCol[i].rgb * (w * w / (r2 + 1.)) * .9; }
      vK = k; vQ = aQ; vC = l;
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const AIR_FS = `${L.FRAME} ${L.NOISE}
    in vec2 vK; in vec4 vQ; in vec3 vC; out vec4 o;
    void main() {
      float r = length(vK), a;
      if (vQ.y > .5) { float x = vK.x; a = vQ.x * smoothstep(.45, 0., abs(vK.y - (.9 * abs(x) - .35))) * (1. - smoothstep(.6, 1., abs(x))); o = vec4(vC * a * .9, a * .15); return; }
      float n = vnoise(vec3(vK * 2.2 + vQ.z * 31., uCam.w * .9 + vQ.z * 7.));
      a = vQ.x * smoothstep(1., .1, r) * smoothstep(.2, .85, n);
      o = vec4(vC * a, a * .7);
    }`;
  const AIR_MAX = 96, puffs = [], airP = new Float32Array(AIR_MAX * 4), airQ = new Float32Array(AIR_MAX * 4);
  let breathDue = 0, dropDue = 0, lastBreath = 0;
  /* A point of the coarse body where it is now, and which way it faces. */
  function skinned(i) {
    const m = data.coarse, v = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
    let p = [0, 0, 0], q = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const w = m.wt[i * 4 + k] / 255, b = rig.bones[m.bone[i * 4 + k]];
      p = add(p, mul(add(qrot(b.skin, v), b.t), w)); q = add(q, mul(qrot(b.skin, n), w));
    }
    return { p, n: norm(q), fur: (m.coat[i * 4] / 255) * 0.064 };
  }
  function stepAir(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const a = puffs[i]; a.age += dt;
      if (a.age >= a.life) { puffs.splice(i, 1); continue; }
      a.p = add(a.p, mul(a.v, dt)); a.v = mul(a.v, Math.exp(-1.6 * dt)); if (a.kind === 0) a.v[1] += 0.09 * dt;
    }
    // breath goes out while the chest falls
    const out = (state.breath || 0) < lastBreath; lastBreath = state.breath || 0;
    breathDue = out ? breathDue + dt * (16 + 14 * pant) : 0;
    while (breathDue >= 1 && puffs.length < AIR_MAX) {
      breathDue--;
      const nose = carry('head', rig.J.headTip), d = norm(sub(nose, carry('head', rig.J.head)));
      const v = add(mul(d, 0.38 + 0.3 * rnd() + 0.25 * pant), [(rnd() - 0.5) * 0.1, -0.02 + rnd() * 0.08, (rnd() - 0.5) * 0.1]);
      puffs.push({ kind: 0, p: add(nose, mul(d, 0.02)), v, age: 0, life: 0.9 + 0.7 * rnd(), seed: rnd() });
    }
    dropDue += dt * 70;
    const count = data.coarse.pos.length / 3;
    for (; dropDue >= 1; dropDue--) {
      const s = skinned(Math.floor(rnd() * count));
      if (s.n[1] < 0.62 || puffs.length >= AIR_MAX) continue;
      puffs.push({ kind: 1, p: add(s.p, mul(s.n, s.fur * 0.9 + 0.006)), v: [0, 0.12, 0], age: 0, life: 0.07 + 0.08 * rnd(), seed: rnd() });
    }
  }
  function drawContact() {
    const k = smooth(0, 1, state.upright), h = state.heading, blob = new Float32Array(20), axis = new Float32Array(20);
    const set = (i, x, z, long, wide, strength) => { blob.set([x, z, long, wide], i * 4); axis.set([Math.sin(h), Math.cos(h), strength, 0], i * 4); };
    const c = world(0, 0, lerp(0.02, 0.03, k));
    set(0, c[0], c[2], lerp(1.05, 0.55, k), lerp(0.62, 0.55, k), 0.72);
    limbs.forEach((l, i) => set(i + 1, l.at[0] + Math.sin(h) * 0.04, l.at[2] - Math.cos(h) * 0.04, l.hand ? 0.24 : 0.26, l.hand ? 0.21 : 0.17, l.hand && state.upright > 0.5 ? 0 : 0.88 * (1 - clamp(l.at[1] / 0.22, 0, 1))));
    const p = card.blob; p.use(); gl.uniform4fv(p.u.uBlob, blob); gl.uniform4fv(p.u.uAxis, axis);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 5);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  }
  /* Scene only, with premultiplied blend on and depth writes off. */
  function drawAir() {
    let n = 0;
    for (const a of puffs) {
      const u = a.age / a.life;
      airP.set([a.p[0], a.p[1], a.p[2], a.kind ? 0.003 + 0.007 * u : 0.02 + 0.10 * u], n * 4);
      airQ.set([a.kind ? 0.14 * (1 - u) : 0.13 * (1 - u) * Math.min(1, u * 6), a.kind, a.seed, 0], n * 4);
      n++;
    }
    if (!n) return;
    card.air.update(1, airP); card.air.update(2, airQ); card.airProg.use(); card.air.draw(n, gl.TRIANGLE_STRIP);
  }

  // ---- The card ---------------------------------------------------------------------------------------
  let gl = null, card = null;
  function init(ctx) {
    gl = ctx.gl; const G = ctx.G;
    if (!LOOK.wolfMesh) throw new Error('js/wolf_mesh.js is missing: run node look/tools/wolf_bake.js');
    if (!data) {
      rig = makeRig(LOOK.wolfMesh);
      const near = unpack(LOOK.wolfMesh.near), coarse = unpack(LOOK.wolfMesh.coarse);
      const cloths = wraps(near), names = rig.bones.map((b) => b.name); // cut before the fur under it is pressed, so that it lies on top
      for (const piece of PIECES) { press(near, piece, names); press(coarse, piece, names); }
      data = { near, coarse, strands: strands(coarse), wraps: cloths, bits: bits() };
      rags = ragList();
      const n = rags.length * ROWS * 3, idx = [];
      for (let g = 0; g < rags.length; g++) for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < 2; c++) { const a = (g * ROWS + r) * 3 + c; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
      ragVerts = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), u: new Float32Array(n * 4), idx: Uint16Array.from(idx) };
    }
    const d = data, mesh = (m, more) => G.mesh({ attribs: attribs(gl, m).concat(more || []), index: m.idx });
    const prog = (name, vs, fs) => G.program(name, vs, fs);
    card = {
      near: mesh(d.near), coarse: mesh(d.coarse), bits: mesh(d.bits),
      strands: mesh(d.strands, [{ loc: 6, size: 4, data: d.strands.s }]), wraps: mesh(d.wraps, [{ loc: 6, size: 2, data: d.wraps.c }]),
      rags: G.mesh({ attribs: [{ loc: 0, size: 3, data: ragVerts.pos, dynamic: true }, { loc: 1, size: 3, data: ragVerts.nor, dynamic: true }, { loc: 2, size: 4, data: ragVerts.u, dynamic: true }], index: ragVerts.idx }),
      body: prog('wolf body', BODY_VS(), BODY_FS()), bodyDepth: prog('wolf body depth', BODY_VS(), L.DEPTH_FS),
      shell: prog('wolf shells', SHELL_VS(), SHELL_FS()), strand: prog('wolf strands', STRAND_VS(), STRAND_FS()),
      wrap: prog('wolf wraps', WRAP_VS(), WRAP_FS()), wrapDepth: prog('wolf wraps depth', WRAP_VS(), L.DEPTH_FS),
      rag: prog('wolf rags', RAG_VS(), RAG_FS()), ragDepth: prog('wolf rags depth', RAG_VS(), L.DEPTH_FS),
      bit: prog('wolf bits', BIT_VS(), BIT_FS()),
      blob: prog('wolf contact', BLOB_VS(), BLOB_FS), airProg: prog('wolf air', AIR_VS(), AIR_FS),
      air: G.mesh({ attribs: [{ loc: 0, size: 1, data: new Float32Array(4) }, { loc: 1, size: 4, data: airP, divisor: 1, dynamic: true }, { loc: 2, size: 4, data: airQ, divisor: 1, dynamic: true }] }),
    };
    clothFresh = true;
  }

  function use(p) {
    p.use();
    if (p.u.uBone) gl.uniform4fv(p.u.uBone, boneData.subarray(0, rig.bones.length * 8));
    if (p.u.uBreath) gl.uniform1f(p.u.uBreath, state.breath || 0);
    if (p.u.uSway) gl.uniform3f(p.u.uSway, sway[0], sway[1], sway[2]);
    return p;
  }
  function draw(pass, frame) {
    const scene = pass === 'scene', shadow = pass === 'shadow', q = frame.quality;
    const share = q.name === 'low' ? 0.42 : q.name === 'mid' ? 0.72 : 1;
    if (scene) drawContact();
    card.rags.update(0, ragVerts.pos); card.rags.update(1, ragVerts.nor); card.rags.update(2, ragVerts.u);
    const body = use(shadow ? card.bodyDepth : card.body);
    // away from the eye the fur is only a thicker hide
    gl.uniform1f(body.u.uInflate, scene ? 0 : 0.6); gl.uniform1f(body.u.uOffset, 0);
    (scene ? card.near : card.coarse).draw();
    use(shadow ? card.wrapDepth : card.wrap); card.wraps.draw();
    gl.disable(gl.CULL_FACE); use(shadow ? card.ragDepth : card.rag); card.rags.draw(); gl.enable(gl.CULL_FACE);
    if (shadow) return;
    gl.disable(gl.CULL_FACE); const b = use(card.bit); gl.uniform1f(b.u.uClaw, (1 - 0.08 / 0.115) * smooth(0, 1, state.upright)); card.bits.draw(); gl.enable(gl.CULL_FACE);
    const soft = scene && q.samples > 0;
    if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (scene) {
      const s = use(card.shell);
      gl.uniform1f(s.u.uLayers, q.shells); gl.uniform1f(s.u.uGrain, q.name === 'high' ? 0.0050 : q.name === 'mid' ? 0.0062 : 0.0080); gl.uniform1f(s.u.uCover, soft ? 0 : 1);
      card.coarse.draw(q.shells);
    }
    const h = use(card.strand);
    gl.uniform1f(h.u.uWide, scene ? (soft ? 1 : 1.35) / Math.sqrt(share) : 2.2); gl.uniform1f(h.u.uCover, soft ? 0 : 1);
    gl.disable(gl.CULL_FACE);
    const whole = card.strands.count;
    card.strands.count = Math.floor(data.strands.count * (scene ? share : 0.25)) * 24; // the strands are shuffled: a part is an even share
    card.strands.draw(); card.strands.count = whole; gl.enable(gl.CULL_FACE);
    if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }

  const STANCE = { head: 0.34, pitch: -0.10 };
  // ---- Moving -----------------------------------------------------------------------------------------
  /* composed: the stance of the opening view, one hand set forward and the head low, held until he is driven. */
  function place(x, z, heading, composed) {
    Object.assign(state, { x, z, heading, speed: 0, upright: 0, phase: 0, t: 0, head: 0.3, breath: 0 });
    headPitch = 0; turnRate = 0; runK = 0; pant = 0; sway = [0, 0, 0]; lastPos = [x, 0, z]; foc = [x, 0.73, z]; clothFresh = true;
    for (const l of limbs) { l.at = home(l); l.t = 1; l.last = 0; }
    // stood a little unevenly, as something alive does
    limbs[0].at = world(-0.42, 0, 0.69); limbs[1].at = world(0.37, 0, 0.56); limbs[2].at = world(-0.27, 0, -0.45); limbs[3].at = world(0.23, 0, -0.29);
    state.hold = !!composed; puffs.length = 0;
    if (composed) {
      state.head = STANCE.head; headPitch = STANCE.pitch; pant = 0.55; state.t = 1.1;
      limbs[0].at = world(-0.43, 0, 0.80); limbs[1].at = world(0.39, 0, 0.56); limbs[2].at = world(-0.29, 0, -0.56); limbs[3].at = world(0.25, 0, -0.16);
    }
    if (rig) { pose(); if (rags) stepRags(0); }
  }
  /* input: { move: [x, z], run, upright, camYaw }. world: LOOK.street. */
  function update(dt, input, street) {
    state.t += dt;
    const target = input.upright ? 1 : 0;
    state.upright += clamp((target - state.upright) * (1 - Math.exp(-6 * dt)), -2.2 * dt, 2.2 * dt);
    const amount = Math.hypot(input.move[0], input.move[1]), up = state.upright;
    const top = input.run ? lerp(6.2, 3.8, up) : lerp(1.45, 1.35, up), want = amount * top;
    state.speed += clamp(want - state.speed, -8 * dt, (state.speed < 1.5 ? 3.2 : 4.5) * dt);
    let turned = 0;
    if (amount > 0.05) {
      const to = Math.atan2(input.move[0], -input.move[1]), d = wrap(to - state.heading), rate = lerp(5.5, 3.6, clamp(state.speed / 6, 0, 1));
      turned = clamp(d, -rate * dt, rate * dt); state.heading = wrap(state.heading + turned);
    }
    turnRate += (turned / Math.max(dt, 1e-3) - turnRate) * (1 - Math.exp(-6 * dt));
    const nx = state.x + Math.sin(state.heading) * state.speed * dt, nz = state.z - Math.cos(state.heading) * state.speed * dt;
    let [cx, cz] = street.collide(nx, nz, 0.45);
    // a second look at chest and rump, so that nobody stands inside him: on two legs he is short from front to back
    for (const reach of [lerp(0.62, 0.2, up), lerp(-0.45, -0.15, up)]) {
      const px = cx + Math.sin(state.heading) * reach, pz = cz - Math.cos(state.heading) * reach, [ox, oz] = street.collide(px, pz, 0.27);
      cx += ox - px; cz += oz - pz;
    }
    [cx, cz] = street.collide(cx, cz, 0.45);
    const vel = [(cx - state.x) / Math.max(dt, 1e-3), 0, (cz - state.z) / Math.max(dt, 1e-3)];
    state.x = cx; state.z = cz;
    // stopped by a wall or a person, he stops striding; sliding along one, he keeps the pace he really makes
    const made = Math.hypot(vel[0], vel[2]); if (made < state.speed * 0.6) state.speed = made + 0.02;
    runK += (clamp((state.speed - lerp(1.6, 1.5, up)) / 3.2, 0, 1) - runK) * (1 - Math.exp(-5 * dt));
    pant += ((runK > 0.5 ? 1 : 0.12) - pant) * (1 - Math.exp(-(runK > 0.5 ? 0.8 : 0.18) * dt));
    stepLimbs(dt, vel);
    // the head: standing he looks about him, going he looks where the viewer does
    const idle = state.speed < 0.2;
    const look = idle ? 0.34 + 0.46 * Math.sin(state.t * 0.41) * Math.sin(state.t * 0.13 + 1.4) + 0.25 * Math.sin(state.t * 0.23) : clamp(wrap(input.camYaw - state.heading), -0.7, 0.7) * 0.6 + turnRate * 0.12;
    if (amount > 0.05 || input.upright) state.hold = false;
    state.head += (clamp(state.hold ? STANCE.head + 0.07 * Math.sin(state.t * 0.5) : look, -0.95, 0.95) - state.head) * (1 - Math.exp(-3 * dt));
    headPitch += ((state.hold ? STANCE.pitch : idle ? -0.06 + 0.12 * Math.sin(state.t * 0.29 + 2) : 0.03) - headPitch) * (1 - Math.exp(-2.5 * dt));
    // hair and cloth trail behind him
    for (const k of [0, 2]) sway[k] += (clamp(-vel[k] * 0.09, -0.55, 0.55) - sway[k]) * (1 - Math.exp(-5 * dt));
    foc = [state.x, lerp(0.73, 0.90, smooth(0, 1, up)), state.z];
    if (rig) { pose(); stepRags(dt); stepAir(dt); }
  }
  const focus = () => foc.slice();

  LOOK.wolf = { state, init, place, update, draw, drawAir, focus };
})(window);
