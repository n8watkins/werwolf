/* The wolf: one size, about 2 m on two legs. A skinned body with its baked pictures, claws, teeth and eyes
 * (js/wolf_mesh.js, made by tools/wolf_bake.js), fur in shells and long strands and torn cloth, on a skeleton
 * moved by code whose hands and feet stay where they are put. Keeps the contract in LOOK.md. */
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
  let thrust = 0, push = 0, pushV = 0; // how hard he speeds up (m/s2); and what his body makes of it, late and swinging: 1 driving off, -1 pulling up
  /* Hands 0 1, feet 2 3; left first. at is where the tip of the middle finger or the ball of the foot is, t how
   * far through the air it is (1 on the ground), from where it left the ground as he has it. */
  const limbs = [0, 1, 2, 3].map((i) => ({ i, side: i % 2 ? 1 : -1, hand: i < 2, at: [0, 0, 0], from: [0, 0, 0], t: 1, lift: 0, miss: 0 }));
  state.limbs = limbs;
  const world = (r, u, f) => { const s = Math.sin(state.heading), c = Math.cos(state.heading); return [state.x + r * c + f * s, u, state.z + r * s - f * c]; };
  const dir = (r, u, f) => { const s = Math.sin(state.heading), c = Math.cos(state.heading); return [r * c + f * s, u, r * s - f * c]; };
  /* A place in the world as he has it: metres to his right, up, ahead. */
  const local = (p) => { const s = Math.sin(state.heading), c = Math.cos(state.heading), x = p[0] - state.x, z = p[2] - state.z; return [x * c + z * s, p[1], x * s - z * c]; };

  /* How he goes, by speed (m/s): how far a stride carries him, the share of it a limb stands, how high hands and
   * feet are lifted, and when in the stride each comes down (hands left, right, feet left, right). On all fours: a
   * walk, one limb after another; a springing trot, the diagonal pairs together; a lope; and from about 8 m/s the
   * gallop: hind pair, long flight stretched out, hands, flight gathered up. Between two rows it is mixed. */
  const FOUR = [
    { v: 0.4, stride: 0.75, duty: 0.70, hand: 0.09, foot: 0.09, off: [0.25, 0.75, 0, 0.50] },
    { v: 1.6, stride: 1.20, duty: 0.60, hand: 0.11, foot: 0.11, off: [0.27, 0.77, 0, 0.50] },
    { v: 3.2, stride: 1.80, duty: 0.44, hand: 0.17, foot: 0.17, off: [0.46, 0.96, 0, 0.50] },
    { v: 4.6, stride: 2.20, duty: 0.35, hand: 0.20, foot: 0.20, off: [0.48, 0.96, 0, 0.48] },
    { v: 7.0, stride: 3.10, duty: 0.25, hand: 0.24, foot: 0.24, off: [0.45, 0.74, 0, 0.26] },
    { v: 9.0, stride: 3.80, duty: 0.195, hand: 0.27, foot: 0.27, off: [0.42, 0.56, 0, 0.12] },
    { v: 11.5, stride: 4.40, duty: 0.18, hand: 0.30, foot: 0.30, off: [0.42, 0.53, 0, 0.10] },
  ];
  const TWO = [
    { v: 0.4, stride: 0.80, duty: 0.70, foot: 0.08 }, { v: 2.1, stride: 1.50, duty: 0.60, foot: 0.13 },
    { v: 3.4, stride: 2.05, duty: 0.44, foot: 0.20 }, { v: 5.4, stride: 2.90, duty: 0.32, foot: 0.30 },
  ];
  function gait() {
    const two = state.upright > 0.5, rows = two ? TWO : FOUR, v = clamp(state.speed, rows[0].v, rows[rows.length - 1].v);
    let i = 0; while (i < rows.length - 2 && v > rows[i + 1].v) i++;
    const a = rows[i], b = rows[i + 1], t = (v - a.v) / (b.v - a.v), mixed = (k) => lerp(a[k], b[k], t);
    return { stride: mixed('stride'), duty: mixed('duty'), hand: two ? 0 : mixed('hand'), foot: mixed('foot'), off: two ? [0, 0, 0, 0.5] : a.off.map((x, j) => lerp(x, b.off[j], t)) };
  }
  const going = () => clamp(state.speed / 1.2, 0, 1), gallop = () => smooth(5.0, 8.6, state.speed);
  const brake = () => Math.max(0, -push), drive = () => Math.max(0, push);
  /* Where a hand or a foot rests under him, as he has it. Standing, the hands are planted wide and far forward;
   * going, they come in under the shoulder. Pulling up he sets all four out ahead of him; setting off, behind. */
  function rest(l) {
    const w = going(), g = gallop(), k = state.upright, set = 0.20 * brake() - 0.08 * drive();
    if (l.hand) return [l.side * lerp(0.40, lerp(0.29, 0.20, g), w), 0, lerp(0.62, lerp(0.30, 0.37, g), w) + set];
    return [l.side * lerp(lerp(0.205, lerp(0.16, 0.19, g), w), lerp(0.235, 0.15, w), k), 0, lerp(lerp(-0.36, lerp(-0.46, -0.52, g), w), 0.05, k) + set];
  }
  const home = (l) => world(...rest(l));
  function stepLimbs(dt) {
    const g = gait(), moving = state.speed > 0.15, swing = 1 - g.duty;
    // the stride is measured in ground covered; from rest it begins with the hind feet driving and a hand reaching out
    if (moving && !state.went) state.phase = 0;
    state.went = moving;
    const beat = moving ? (state.speed * dt) / g.stride : 0;
    state.phase = frac(state.phase + beat);
    const lifted = limbs.some((l) => l.t < 1);
    for (const l of limbs) {
      if (l.hand && state.upright > 0.5) { l.at = home(l); l.t = 1; continue; } // off the ground
      const r = rest(l), now = frac(state.phase - g.off[l.i]);
      if (l.t >= 1) {
        const h = local(l.at), err = Math.hypot(h[0] - r[0], h[2] - r[2]);
        // a limb the body has run out of reach of lifts at once rather than hang in the air or slide
        if (moving ? (now >= g.duty && now < g.duty + swing * 0.6) || l.miss > 0.03 : !state.hold && !lifted && err > 0.12) {
          l.t = 0; l.from = h; l.miss = 0; l.lift = (l.hand ? g.hand : g.foot) * (moving ? 1 : clamp(err / 0.3, 0.5, 1));
        }
      }
      if (l.t < 1) {
        const due = now >= g.duty ? (now - g.duty) / swing : 1; // where in its swing the beat wants it
        l.t = Math.min(1, moving ? Math.min(Math.max(due, l.t + beat * 0.5), l.t + beat / swing + 7 * dt) : l.t + dt / 0.26);
        /* In the air it is led as the body has it: off the ground it trails, is drawn through under him and comes
         * back a little to meet the ground at the ground's own pace. */
        const t = l.t, ahead = moving ? g.stride * (g.duty / 2 - (now < g.duty ? now : 0)) : 0, pull = moving ? Math.min(g.stride * swing, l.hand ? 0.65 : 1.5) : 0;
        const e = t * t * (3 - 2 * t), h1 = t * (1 - t) * (1 - t) - t * t * (1 - t);
        l.at = world(lerp(l.from[0], r[0], e), t < 1 ? Math.sin(Math.PI * Math.pow(t, 0.85)) * l.lift : 0, lerp(l.from[2], r[2] + ahead, e) - h1 * pull);
      }
    }
  }

  function pose() {
    const k = state.upright, K = smooth(0, 1, k), Q = 1 - K, comp = (state.comp || 0) * Q, J = rig.J, B = rig.bones, I = rig.index, t = state.t, v = state.speed, run = runK;
    const moving = going(), bit = (at, beats) => Math.cos(Math.PI * 2 * (beats || 1) * (state.phase - at)); // 1 at that moment of the stride
    const breath = Math.sin(t * (1.8 + 3.5 * pant)), b = brake(), d = drive();
    // how much of each way of going there is in him now
    const gal = gallop() * Q, trot = smooth(1.4, 3.2, v) * (1 - gallop()) * Q, walk = moving * (1 - smooth(1.4, 3.2, v)) * Q, jog = smooth(2.4, 4.6, v) * K, step = moving * K * (1 - smooth(2.4, 4.6, v));
    const weight = Math.sin(t * 0.55) * 0.012 * (1 - moving);
    /* The gallop: gathered up in the flight after the hands (flex 1), stretched out in the flight after the feet
     * (-1). The hips are low as the feet land and high over the standing hands; the chest the other way round. */
    const flex = gal * bit(0.88);
    const hipU = lerp(0.80 - 0.010 * trot - 0.020 * gal - 0.12 * b - 0.05 * d, 1.085 - 0.055 * step - 0.10 * jog - 0.05 * b, K) - comp * 0.01
      + walk * 0.012 * bit(0.1, 2) + trot * 0.026 * bit(0.43, 2) + gal * 0.055 * bit(0.62) + step * 0.015 * bit(0.30, 2) + jog * 0.034 * bit(0.41, 2);
    const tilt = Q * (13 * b - 6 * d) - K * (15 * jog + 7 * d - 9 * b) + gal * (7 * bit(0.20) - 3) + trot * 2.2 * bit(0.18);
    // the trunk, bone by bone from the hips: how steeply it rises, in degrees. Four: the back climbs to the hump; two: a stooped back
    const rise = [lerp(26.7 + 9.3 * comp + 36 * flex - 6 * gal, 91.4, K), lerp(28.4 + 4.8 * comp + 6 * flex - 8 * gal, 84.8, K), lerp(11.8 - 2.3 * comp - 20 * flex - 8 * gal, 72.9, K) + breath * 0.6].map((a) => ((a + tilt) * Math.PI) / 180);
    // into a turn he bends his whole length and lies over
    const bend = clamp(turnRate * 0.055, -0.16, 0.16), roll = clamp(turnRate * v * 0.012, -0.20, 0.20), twist = trot * 0.05 * bit(0.2) + walk * 0.07 * bit(0.35) + step * 0.05 * bit(0.05);
    const aim = [twist - bend, 0, bend - twist], over = (p) => [p[0] + p[1] * Math.sin(roll), p[1] * Math.cos(roll), p[2]];
    const names = ['pelvis', 'spine', 'chest'], lies = names.map((n, i) => mul([Math.cos(rise[i]) * Math.sin(aim[i]), Math.sin(rise[i]), Math.cos(rise[i]) * Math.cos(aim[i])], B[I[n]].length));
    const pel = [weight, hipU, lerp(-0.115 - lies[0][2] - lies[1][2] + 0.04 * flex - 0.05 * b, -0.045 - 0.07 * jog - 0.05 * b, K)];
    const chain = [pel]; for (let i = 0; i < 3; i++) chain.push(add(chain[i], lies[i]));
    for (let i = 0; i < 3; i++) setBone(names[i], world(...over(chain[i])), dir(...over(lies[i])), dir(...over([0, lies[i][2], -lies[i][1]]))); // leaning to the back
    // neck and head: thrust forward, turned where he looks. On all fours the head keeps its height, whatever the back does
    const neck = over(chain[3]), yaw = clamp(state.head + bend, -1.1, 1.1), pitch = headPitch + lerp(-0.34 + 0.08 * gal, -0.12 + 0.10 * jog, K) + 0.02 * bit(0.1, 2) * (walk + step);
    const level = clamp((lerp(0.955, 0.90, gal) + trot * 0.008 * bit(0.43, 2) + gal * 0.016 * bit(0.20) + 0.05 * b - 0.04 * d + comp * 0.03 - neck[1]) / B[I.neck].length, -0.72, 0.62);
    const nd = norm([Math.sin(yaw * 0.45) * 0.8, lerp(level, 0.55 - 0.12 * jog, K), lerp(Math.sqrt(1 - level * level), 0.84, K)]);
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
      const s = l.side < 0 ? 'L' : 'R', e = l.side, chest = B[I.chest], w = smooth(0.15, 0.85, k), long = B[I['upper' + s]].length + B[I['fore' + s]].length - 0.004;
      let sh = carry('chest', J['shoulder' + s]);
      const ahead = local(l.at)[2] - local(sh)[2], fold = l.t < 1 ? Math.sin(Math.PI * Math.min(1, Math.pow(l.t, 0.8) / 0.86)) * Q : 0;
      // the shoulder blade slides after the hand
      sh = add(sh, dir(-e * 0.010 * Q, breath * 0.006 - 0.015 * Q, (0.02 + clamp(ahead * 0.10, -0.045, 0.05) * moving) * Q));
      setBone('clav' + s, carry('chest', J.chest), sub(sh, carry('chest', J.chest)), qrot(chest.skin, B[I['clav' + s]].ref));
      /* On the ground: fingers down to the stones, wrist up and back; as the body goes over it the hand rolls up onto
       * the fingers and off, in the air it folds under and opens again. Degrees below the level, forward. */
      let bh = 27 + 58 * smooth(0.20, -0.45, ahead) * moving + 78 * fold, bf = 34 + 20 * smooth(0.0, -0.45, ahead) * moving + 100 * fold;
      const at = (deg, r) => dir(e * r, -Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180));
      const wristOf = (h) => { const p = sub(sub(l.at, mul(at(bf, 0.10), B[I['finger' + s]].length)), mul(at(h, 0.08), B[I['hand' + s]].length)); p[1] = Math.max(p[1] + 0.012, 0.05 + l.at[1]); return p; };
      let gw = wristOf(bh);
      if (k < 0.5) for (let i = 0; i < 9 && len(sub(gw, sh)) > long; i++) { const a = wristOf(bh + 8), c = wristOf(bh - 8), more = len(sub(a, sh)) < len(sub(c, sh)); bh += more ? 8 : -8; gw = more ? a : c; } // out of reach: the wrist gives first
      const gHand = norm(at(bh, 0.08)), gFinger = norm(at(bf, 0.10));
      // in the air: arms hang a little out from the body and swing against the legs, at a run bent and wide
      const swing = Math.sin(Math.PI * 2 * state.phase + (e > 0 ? 0 : Math.PI)) * (step * 0.17 + jog * 0.34);
      const aw = add(sh, dir(e * (0.17 - 0.05 * step), -0.735 + 0.16 * jog + Math.abs(swing) * 0.35 + breath * 0.004, 0.06 + swing + 0.12 * jog + 0.10 * b));
      const lift = clamp(swing, 0, 1) * 0.9, aHand = dir(e * 0.02, -0.96 + lift, 0.27 + lift), aFinger = dir(-e * 0.14, -0.80 + lift * 0.4, 0.58);
      const wrist = mix(gw, aw, w), hand = norm(mix(gHand, aHand, w)), finger = norm(mix(gFinger, aFinger, w));
      const back = (deg) => norm(mix(dir(0, Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)), dir(e, 0.1, 0.45), w));
      const pole = dir(e * lerp(lerp(0.95, 0.50, gal), 0.30, K), lerp(0.25, 0, K), -1); // upright the arm hangs outward in one line, the elbow behind it
      const [el, end] = joint(sh, wrist, B[I['upper' + s]].length, B[I['fore' + s]].length, pole);
      l.miss = len(sub(end, wrist)) * (1 - w);
      setBone('upper' + s, sh, sub(el, sh), dir(e * 0.22, 0, -1));
      setBone('fore' + s, el, sub(end, el), dir(e * 0.22, 0, -1));
      setBone('hand' + s, end, hand, back(bh));
      setBone('finger' + s, add(end, mul(hand, B[I['hand' + s]].length)), finger, back(bf));
    }
    // hind legs: thigh forward, hock back, up on the toes
    for (const l of limbs.slice(2)) {
      const s = l.side < 0 ? 'L' : 'R', e = l.side, hip = carry('pelvis', J['hip' + s]), foot = B[I['foot' + s]].length, long = B[I['thigh' + s]].length + B[I['shin' + s]].length - 0.004;
      const ahead = local(l.at)[2] - local(hip)[2], fold = l.t < 1 ? Math.sin(Math.PI * Math.min(1, Math.pow(l.t, 0.75) / 0.88)) : 0;
      const ball = [l.at[0], 0.052 + l.at[1], l.at[2]];
      const shown = e > 0 ? comp : 0; // the opening view: the near hind foot stands high and broad
      /* How far the foot leans back from the ball to the hock, in degrees: low and flat as it takes the ground, over
       * the toes as it drives off, folded up behind him in the air. */
      let lies = lerp(42.2, 36.9, K) - 14 * shown + moving * (ahead > 0 ? 12 * Math.min(ahead / 0.45, 1) : 46 * Math.max(ahead / 0.5, -1.25)) - 64 * fold;
      const upOf = (deg) => norm(dir(e * 0.02 + shown * 0.10, Math.cos((deg * Math.PI) / 180), -Math.sin((deg * Math.PI) / 180))), far = (deg) => len(sub(add(ball, mul(upOf(deg), foot)), hip));
      for (let i = 0; i < 9 && far(lies) > long; i++) lies += far(lies + 8) < far(lies - 8) ? 8 : -8; // out of reach: the foot rolls to it first
      const up = upOf(lies), hock = add(ball, mul(up, foot));
      const [knee, end] = joint(hip, hock, B[I['thigh' + s]].length, B[I['shin' + s]].length, dir(e * 0.14, 0.1, 1));
      setBone('thigh' + s, hip, sub(knee, hip), dir(0, 0, 1));
      setBone('shin' + s, knee, sub(end, knee), dir(0, 0, 1));
      const b1 = add(end, mul(up, -foot));
      l.miss = len(sub(b1, ball));
      const toe = (11 + 62 * fold) * Math.PI / 180; // flat on the stones, hanging in the air
      setBone('foot' + s, end, sub(b1, end), dir(0, Math.sin((lies * Math.PI) / 180), Math.cos((lies * Math.PI) / 180)));
      setBone('toe' + s, b1, dir(e * 0.06 + shown * 0.22, -Math.sin(toe), Math.cos(toe)), dir(0, Math.cos(toe), Math.sin(toe)));
    }
    state.breath = breath;
  }

  // ---- Light on him -----------------------------------------------------------------------------------
  /* He is lit as the picture lights him: warm lamps and windows from the sides and behind model his forms and
   * catch his edges, the cold sky and moon only what faces up, his own limbs and body shade him, and nothing
   * grey comes along with the viewer. uKeyDir/uKeyCol are three lights of his own, set on the processor
   * (keyLights): the two sides of the lane where the lamps are, and a warm light behind him that edges him.
   * uCap are his limbs and body as rounded rods (from, radius; to), for the shade they throw on each other. */
  const CAPS = [['upperL', 'shoulderL', 'elbowL'], ['upperR', 'shoulderR', 'elbowR'], ['foreL', 'elbowL', 'wristL'], ['foreR', 'elbowR', 'wristR'],
    ['thighL', 'hipL', 'kneeL'], ['thighR', 'hipR', 'kneeR'], ['shinL', 'kneeL', 'hockL'], ['shinR', 'kneeR', 'hockR'],
    ['pelvis', 'pelvis', 'waist'], ['spine', 'waist', 'chest'], ['chest', 'chest', 'neck'], ['head', 'head', 'headTip']];
  const LIT = `
    uniform vec4 uCap[24];
    uniform vec3 uKeyDir[3], uKeyCol[3];
    /* 0 to 1: how much of a light from l reaches P past his own limbs. */
    float capShade(vec3 P, vec3 l) {
      float lit = 1.;
      for (int i = 0; i < 12; i++) {
        vec4 A = uCap[i * 2]; vec3 a = A.xyz, ab = uCap[i * 2 + 1].xyz - a, w = P - a; float r = A.w;
        float own = length(w - ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.));
        float free = smoothstep(r * 1.05, r * 1.7, own); // the rod a point lies on does not shade it
        if (free <= 0.) continue;
        float b = dot(ab, l), c = dot(ab, ab), d = dot(w, l), e = dot(w, ab), den = c - b * b;
        float s = clamp((e - b * d) / max(den, 1e-4), 0., 1.), t = max(b * s - d, 0.);
        float gap = length(w + l * t - ab * s);
        lit *= 1. - free * (1. - clamp((gap - r * .65) / (r * .5 + t * .22), 0., 1.)) * step(.02, t);
      }
      return lit;
    }
    /* 0 to 1: how open the sky and the street are to P among his own limbs. */
    float capOpen(vec3 P, vec3 N) {
      float open = 1.;
      for (int i = 0; i < 12; i++) {
        vec4 A = uCap[i * 2]; vec3 a = A.xyz, ab = uCap[i * 2 + 1].xyz - a, w = P - a; float r = A.w;
        vec3 to = ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.) - w; float d = length(to);
        float free = smoothstep(r * 1.05, r * 1.7, d);
        open *= 1. - free * min(r * r / (d * d + 1e-4), 1.) * clamp(dot(N, to / max(d, 1e-3)) * .8 + .2, 0., 1.) * .85;
      }
      return open;
    }
    /* The cold of the sky lies only on what faces up; under him a little warm comes back off the wet stones. */
    vec3 ambient(vec3 N) {
      float up = max(N.y, 0.);
      return uSkyAmb.rgb * (up * up * 2.3 + .16) + uGndAmb.rgb * (max(-N.y, 0.) * 1.4 + .25);
    }
  `;
  const keyData = { dir: new Float32Array(9), col: new Float32Array(9), side: null }, capData = new Float32Array(12 * 8);
  let capR = null; // radius of each rod, measured on the body
  /* The warm lights at him: what the lamps left and right of the lane's middle give, never wholly nothing, and
   * one behind him as the viewer sees it. Followed gently, so that nothing flips as he walks. */
  function keyLights(cam, lamps, dt) {
    const c = [state.x, lerp(0.95, 1.25, state.upright), state.z], eye = cam.eye;
    const V = norm([eye[0] - c[0], 0, eye[2] - c[2]]), R = [V[2], 0, -V[0]]; // to the viewer, and to the viewer's right
    const side = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (const l of lamps) {
      const d = sub([l.x, l.y, l.z], c), r2 = dot(d, d), w = clamp(1 - (r2 / (l.radius * l.radius)) ** 2, 0, 1), e = (l.r * w * w) / (r2 + 1);
      const u = norm(d), s = side[dot(u, R) > 0 ? 1 : 0];
      for (let k = 0; k < 3; k++) s[k] += u[k] * e;
      s[3] += e;
    }
    const want = [];
    for (let i = 0; i < 2; i++) {
      const s = side[i], n = i ? 1 : -1;
      // a painted direction (high on its side, a little behind him) pulled toward where the lamps of that side are
      const base = norm(add(add(mul(R, n * 0.8), [0, i ? 0.50 : 0.48, 0]), mul(V, i ? 0.02 : 0.05)));
      const real = s[3] > 0.01 ? norm(s) : base, d = norm(mix(base, [real[0], Math.max(real[1], 0.2), real[2]], 0.35));
      const e = (i ? 1.35 : 1.75) + clamp(s[3], 0, 1.2) * 0.45;
      want.push([d, i ? [e, e * 0.60, e * 0.38] : [e, e * 0.70, e * 0.56]]);
    }
    want.push([norm(add(add(mul(V, -0.85), [0, 0.6, 0]), mul(R, -0.45))), [2.7, 1.45, 0.82]]); // the edge along back and haunch
    const k = dt > 0 ? 1 - Math.exp(-3 * dt) : 1;
    want.forEach(([d, col], i) => { for (let j = 0; j < 3; j++) { keyData.dir[i * 3 + j] += (d[j] - keyData.dir[i * 3 + j]) * k; keyData.col[i * 3 + j] += (col[j] - keyData.col[i * 3 + j]) * k; } });
  }
  function placeCaps() {
    CAPS.forEach(([bone, a, b], i) => {
      const p = carry(bone, rig.J[a]), q = carry(bone, rig.J[b]);
      capData.set([p[0], p[1], p[2], capR[i], q[0], q[1], q[2], 0], i * 8);
    });
  }
  /* How thick each rod is: the middle distance of the body's points on that bone from its line. */
  function measureCaps(m) {
    const names = rig.bones.map((b) => b.name);
    return CAPS.map(([bone, a, b]) => {
      const A = rig.J[a], d = sub(rig.J[b], A), l2 = dot(d, d), far = [];
      for (let i = 0; i < m.pos.length / 3; i++) {
        if (names[m.bone[i * 4]] !== bone) continue;
        const w = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], A), t = clamp(dot(w, d) / l2, 0, 1);
        if (t > 0.1 && t < 0.9) far.push(len(sub(w, mul(d, t))));
      }
      far.sort((x, y) => x - y);
      return far.length ? far[far.length >> 1] : 0.08;
    });
  }

  // ---- Shaders ----------------------------------------------------------------------------------------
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
    layout(location=6) in vec2 aUV;
    out vec3 vP, vN, vRest, vFlow, vRFlow, vNb, vRx, vRy; out vec4 vM; out vec2 vUV;
    void main() {
      bones();
      vec3 n = turn(aNor), p = place(restPos()) + n * (aCoat.x * .064 * uInflate + uOffset);
      vP = p; vN = n; vRest = aPos; vRFlow = aFlow.xyz; vFlow = turn(aFlow.xyz); vM = vec4(aBone.w, aWt.w, aCoat.x * .064, aCoat.y);
      vNb = aNor; vRx = turn(vec3(1., 0., 0.)); vRy = turn(vec3(0., 1., 0.)); vUV = aUV; // the baked normals are in the bind pose's axes
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  /* The hide: the detailed form from the baked pictures. normal: how the sculpted surface leans away from the
   * mesh's, detail: occlusion, cover of fur, tone. Bare hide is wet grey-brown leather: dark in the folds,
   * a small wet shine on the ridges. */
  const BODY_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT}
    uniform sampler2D uNormalMap, uDetailMap; uniform float uMapped;
    in vec3 vP, vN, vRest, vFlow, vRFlow, vNb, vRx, vRy; in vec4 vM; in vec2 vUV; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN), Ng = N, f = normalize(vRFlow), d = vec3(1., 0., .5);
      if (uMapped > .5) {
        vec3 nb = normalize(normalize(vNb) + (texture(uNormalMap, vUV).xyz * 2. - 1.) * 1.15), x = normalize(vRx), y = normalize(vRy - x * dot(vRy, x));
        N = normalize(x * nb.x + y * nb.y + cross(x, y) * nb.z);
        d = texture(uDetailMap, vUV).xyz;
      }
      int m = int(vM.x + .5);
      float fur = d.y, tone = d.z, ao = (vM.y * vM.y * .6 + .4) * (d.x * d.x * .85 + .15);
      // wet leather: near black in the folds, grey-brown, ashen on the ridges, blotched; the fur's skin is near black
      vec3 albedo = mix(vec3(.019, .0135, .0130), vec3(.082, .064, .060), smoothstep(.20, .86, tone));
      albedo = mix(albedo, vec3(.075, .056, .058), smoothstep(.5, .8, vnoise(vRest * 15.)) * .1);
      albedo *= .86 + .28 * vnoise(vRest * 61.);
      // hairs drawn out along each axis and mixed by the lie: drawing out along the lie itself swirls where it turns
      vec3 w = f * f * f * f, q = vRest * vec3(150.); w /= w.x + w.y + w.z;
      float hairs = dot(w, vec3(vnoise(q * vec3(.10, 1., 1.)), vnoise(q * vec3(1., .10, 1.)), vnoise(q * vec3(1., 1., .10))));
      albedo = mix(albedo, mix(vec3(.006, .0045, .004), vec3(.034, .025, .022), smoothstep(.3, .8, hairs)), fur);
      vec3 fromHead = vRest - vec3(${rig.J.head.map((v) => v.toFixed(3)).join(', ')});
      albedo *= mix(.55, 1., smoothstep(.17, .30, length(fromHead + vec3(0., .02, .08))));
      float rough = mix(.36 + .20 * smoothstep(.3, .75, vnoise(vRest * 140.)), .52, fur), f0 = mix(.040, .022, fur), gloss = 1.;
      if (m == 2) { albedo = vec3(.008, .006, .006); rough = .17; f0 = .05; gloss = 2.; }
      else if (m == 3) { albedo = vec3(.070, .014, .013); rough = .2; f0 = .03; ao *= .5; }
      vec3 V = normalize(uCam.xyz - vP);
      float open = capOpen(vP, Ng), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.), drop = smoothstep(.74, .9, vnoise(vRest * 260.));
      // the faintest light from where one stands, so that the side toward the viewer is never a hole
      vec3 c = albedo * (ambient(N) * open + vec3(.11, .085, .075) * max(dot(N, V), 0.)) * ao, rim = vec3(0.);
      float ml = dot(N, uMoonDir.xyz), sh = moonShadow(vP, N);
      c += uMoonCol.rgb * sh * (albedo * max(ml, 0.) + min(ggx(N, V, uMoonDir.xyz, rough, f0), 1.) * gloss * .5);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld);
        float lit = capShade(vP, Ld) * mix(1., ao, .55);
        float soft = clamp((nl + .12) / 1.12, 0., 1.);
        if (i < 2) c += uKeyCol[i] * lit * (albedo * soft * soft * 1.05 + min(ggx(N, V, Ld, rough, f0), .2) * gloss * 1.3 * (1. + 1.2 * drop) * .36);
        rim += uKeyCol[i] * clamp(nl * .9 + .25, 0., 1.) * (.25 + .75 * max(dot(-V, Ld), 0.)) * lit;
      }
      for (int i = 0; i < lampCount(); i++) { vec3 Lp; vec3 E = lampAt(i, vP, Lp); float nl = dot(N, Lp); if (nl > 0.) c += E * (albedo * nl * .45 + min(ggx(N, V, Lp, rough, f0), 2.) * gloss * .5) * ao * open; }
      // warm light off the wet stones under him, on his feet and shins
      c += vec3(.55, .33, .20) * albedo * ao * open * (.4 + .6 * max(-N.y, 0.)) * smoothstep(.95, .1, vP.y);
      c += rim * edge * (.20 + .18 * (1. - fur)) * mix(1., ao, .5);
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, 1.);
    }`;

  /* Locks of wet fur: pointed clumps rooted where the coat says, lying back and hanging, dark at the root and
   * lit toward the tips. Lit where their vertices are: many cards over the same pixels must stay cheap. */
  const LOCK_VS = () => `${L.FRAME} ${L.NOISE} ${SKIN} ${LIT}
    layout(location=6) in vec4 aS; // how far along, which side, random, half width
    uniform vec3 uSway; uniform float uWide;
    out vec3 vP, vN, vDiff, vRim, vGloss; out vec4 vM; out float vAo;
    void main() {
      bones();
      float t = aS.x, l = aCoat.z * .16, lift = aCoat.w, r = aS.z;
      vec3 n = turn(aNor), fl = turn(aFlow.xyz), root = place(restPos()) - n * .006;
      vec3 d = normalize(fl * (1. - lift * .35) + n * (.10 + lift * .70));
      float tw = uCam.w * 2.1 + r * 40.;
      vec3 bend = vec3(0., -1., 0.) * (.95 - .65 * lift) + fl * (.25 * lift) + uSway + vec3(sin(tw), 0., cos(tw * .8)) * .04;
      vec3 p = root + (d * t + bend * (t * t * .55)) * l, along = normalize(d + bend * (t * 1.1));
      vec3 side = normalize(cross(along, uCam.xyz - p) + 1e-5);
      // broad at the root, drawn to a point
      p += side * aS.y * aS.w * uWide * (1. - t) * (1. + t * .6);
      vec3 V = normalize(uCam.xyz - p), N = normalize(n + along * .25 + V * .12);
      float open = capOpen(p, n), ao = aWt.w * .7 + .3;
      vDiff = ambient(N) * open; vRim = vec3(0.); vGloss = uMoonCol.rgb * pow(max(dot(N, normalize(uMoonDir.xyz + V)), 0.), 18.) * .05;
      vDiff += uMoonCol.rgb * max(dot(N, uMoonDir.xyz), 0.) * .8;
      float edge = pow(1. - clamp(dot(n, V), 0., 1.), 2.);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(p, Ld);
        float th = dot(along, normalize(Ld + V)), sheen = pow(sqrt(max(1. - th * th, 0.)), 60.) * clamp(nl + .3, 0., 1.);
        if (i < 2) { vDiff += uKeyCol[i] * clamp((nl + .25) / 1.25, 0., 1.) * lit; vGloss += uKeyCol[i] * sheen * .014 * lit; }
        vRim += uKeyCol[i] * clamp(dot(n, Ld) * .8 + .35, 0., 1.) * (.2 + .8 * max(dot(-V, Ld), 0.)) * lit * edge;
      }
      for (int i = 0; i < int(uWet.z); i++) {
        vec3 to = uLampPos[i].xyz - p; float r2 = dot(to, to), R = uLampPos[i].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.);
        vDiff += uLampCol[i].rgb * (w * w / (r2 + 1.)) * clamp(dot(N, to * inversesqrt(r2 + 1e-4)), 0., 1.) * .35 * open;
      }
      vRim += (uSkyAmb.rgb * 1.6 + uMoonCol.rgb * .25) * max(n.y, 0.) * pow(1. - clamp(dot(n, V), 0., 1.), 1.5) * open;
      vP = p; vN = n; vM = vec4(t, aS.y, r, l); vAo = ao;
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const LOCK_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform float uCover;
    in vec3 vP, vN, vDiff, vRim, vGloss; in vec4 vM; in float vAo; out vec4 o;
    void main() {
      clipMirror(vP);
      float t = vM.x, x = vM.y, r = vM.z;
      // one clump of hairs: ribs along it, its end split into two or three points
      float hair = vnoise(vec3(x * 3.5 + r * 57., t * 1.6, r * 13.)), fine = vnoise(vec3(x * 9. + r * 31., t * 3., r * 7.));
      float cover = clamp((hair - mix(-.2, .52, smoothstep(.35, 1., t))) * 5. + .5, 0., 1.) * (1. - smoothstep(.75, 1., abs(x)));
      if (cover < (uCover > .5 ? .35 : .08)) discard;
      vec3 albedo = mix(vec3(.0045, .0035, .0032), vec3(.038, .028, .026), t * t) * (.55 + .9 * r) * (.45 + 1.1 * fine);
      float deep = mix(.45, 1., t) * vAo;
      vec3 c = albedo * vDiff * deep * 1.3 + vGloss * smoothstep(.3, .9, t) * (.1 + 1.6 * fine * fine) * vAo
        + vRim * smoothstep(.4, 1., t) * (.02 + .17 * fine * r) * vAo;
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, cover);
    }`;

  /* The wrap: one cloth, simulated on the processor, its torn hem and slits cut here. uv: round him and down. */
  const CLOTH_VS = () => `${L.FRAME}
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aU; // u, v, length (m)
    out vec3 vP, vN; out vec3 vU;
    void main() { vP = aPos; vN = aNor; vU = aU.xyz; gl_Position = uViewProj * vec4(aPos, 1.); }`;
  /* How far above the torn hem (metres): long tongues and notches, a few slits and holes. */
  const TORN = `
    float torn(vec3 U) {
      float u = U.x, v = U.y;
      float n1 = vnoise(vec3(u * 17., 3.1, 0.)), n2 = vnoise(vec3(u * 41., 9.7, v * 2.)), n3 = vnoise(vec3(u * 130., v * 9., 4.));
      float hem = .62 + .55 * n1 * n1 + .34 * (n2 - .5) + .09 * (n3 - .5);
      float left = (min(hem, 1.) - v) * U.z;
      float slit = vnoise(vec3(u * 75., v * 3.5, 7.));
      if (v > .55 && slit > .86 - .10 * v) left = min(left, (.86 - .10 * v - slit) * .1);
      if (v > .4 && vnoise(vec3(u * 40., v * 14., 12.)) > .91) left = -1.;
      return left;
    }
  `;
  const CLOTH_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT} ${TORN}
    in vec3 vP, vN; in vec3 vU; out vec4 o;
    void main() {
      clipMirror(vP);
      float left = torn(vU);
      if (left < 0.) discard;
      vec3 V = normalize(uCam.xyz - vP), N = normalize(vN); float inner = 0.;
      if (dot(N, V) < 0.) { N = -N; inner = 1.; }
      float u = vU.x, v = vU.y, down = v * vU.z;
      float sash = 1. - smoothstep(.095, .105, down + .012 * sin(u * 37.));
      vec3 rest = vec3(u * 2., down, 0.);
      float weave = vnoise(rest * vec3(420., 120., 1.)) * .5 + vnoise(rest * vec3(120., 420., 1.)) * .5, dirt = vnoise(rest * vec3(9., 11., 1.)), crease = vnoise(rest * vec3(34., 9., 1.) + 2. * vnoise(rest * 8.));
      // fine creases on top of the big folds of the sheet; the sash is wound, so it wrinkles along
      float wr = sash > .5 ? vnoise(rest * vec3(6., 130., 1.)) - .5 : crease - .5;
      vec3 side = normalize(cross(N, vec3(0., 1., 0.)) + 1e-4);
      N = normalize(N + (sash > .5 ? vec3(0., wr * 1.6, 0.) : side * wr * .9));
      vec3 albedo = mix(vec3(.054, .036, .027), vec3(.033, .0062, .0056), sash) * (.55 + .9 * weave) * (.45 + 1.1 * dirt) * (1. - .45 * inner);
      float thin = 1. - smoothstep(.0, .05, left), deep = (.55 + .9 * smoothstep(.25, .75, crease)) * capOpen(vP, N);
      deep *= .5 + .5 * smoothstep(.09, .13, down + sash); // shade under the sash
      vec3 c = albedo * ambient(N) * deep + uMoonCol.rgb * albedo * max(dot(N, uMoonDir.xyz), 0.) * moonShadow(vP, N) * deep;
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(vP, Ld), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.), back = max(dot(-V, Ld), 0.);
        float soft = clamp((nl + .1) / 1.1, 0., 1.);
        if (i < 2) c += uKeyCol[i] * albedo * soft * soft * deep * 1.05 * lit;
        c += uKeyCol[i] * edge * clamp(nl + .4, 0., 1.) * (.3 + back) * lit * .028;
        // light through the worn thin edge
        c += uKeyCol[i] * thin * (.02 + .14 * back) * (albedo * 6.) * (.4 + 1.2 * weave) * (i == 2 ? 1. : .35);
      }
      for (int i = 0; i < lampCount(); i++) { vec3 Lp; vec3 E = lampAt(i, vP, Lp); c += E * albedo * clamp((dot(N, Lp) + .2) / 1.2, 0., 1.) * deep * .35; }
      c *= mix(1., vnoise(vec3(u * 900., down * 90., 0.)) > .5 ? 1.8 : .45, 1. - smoothstep(.0, .012, left)); // frayed threads
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, 1.);
    }`;
  const CLOTH_DEPTH_FS = () => `${L.NOISE} ${TORN} in vec3 vP, vN; in vec3 vU; void main() { if (torn(vU) < 0.) discard; }`;

  /* Teeth, claws, tongue, eyes. */
  const BIT_VS = () => `${L.FRAME} ${SKIN}
    uniform float uClaw; // how much of a finger claw is drawn in; aFlow.xyz reaches from the point back to its root
    out vec3 vP, vN, vRest; out float vKind; out float vT;
    void main() {
      bones();
      vec3 p = place(aPos + aFlow.xyz * uClaw); vP = p; vN = turn(aNor); vRest = aPos; vKind = aBone.w; vT = aCoat.x;
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const BIT_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT}
    in vec3 vP, vN, vRest; in float vKind; in float vT; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN), V = normalize(uCam.xyz - vP); int k = int(vKind + .5);
      if (k == 6) { // the eye: a small ember, a dark upright slit and a wet glint
        float iris = smoothstep(.2, .7, vT);
        vec3 c = mix(vec3(3.4, .8, .04), vec3(11., 5., .7), smoothstep(.75, .96, vT)) * iris * (.75 + .4 * vnoise(vRest * 700.));
        c *= 1. - .9 * smoothstep(.988, .998, vT);
        c += vec3(1.3, 1.15, .95) * pow(max(dot(reflect(-V, N), normalize(uMoonDir.xyz + vec3(0., .6, 0.))), 0.), 90.);
        o = vec4(c, 1.); return;
      }
      vec3 albedo; float rough, f0, ao = 1.;
      if (k == 4) { albedo = mix(vec3(.15, .08, .045), vec3(.52, .42, .27), vT) * (.7 + .5 * vnoise(vRest * 400.)); rough = .16; f0 = .045; ao = .5 + .5 * vT; }
      else if (k == 5) { albedo = mix(vec3(.040, .028, .020), vec3(.010, .008, .008), vT) * (.7 + .6 * vnoise(vRest * vec3(500., 60., 500.))); rough = .2; f0 = .045; }
      else { albedo = vec3(.11, .020, .020); rough = .16; f0 = .035; ao = .6; }
      vec3 c = albedo * ambient(N) * ao + uMoonCol.rgb * moonShadow(vP, N) * (albedo * max(dot(N, uMoonDir.xyz), 0.) + min(ggx(N, V, uMoonDir.xyz, rough, f0), 1.));
      float edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(vP, Ld);
        if (i < 2) c += uKeyCol[i] * lit * ao * (albedo * clamp(nl, 0., 1.) + min(ggx(N, V, Ld, rough, f0), 1.4));
        c += uKeyCol[i] * edge * clamp(nl + .3, 0., 1.) * lit * .05;
      }
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, 1.);
    }`;

  // ---- Building what is drawn -------------------------------------------------------------------------
  const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  function unpack(m) {
    return { pos: Float32Array.from(new Int16Array(bytes(m.pos).buffer), (v) => v / 10000), nor: Float32Array.from(new Int8Array(bytes(m.nor).buffer), (v) => v / 127),
      bone: bytes(m.bone), wt: bytes(m.wt), coat: bytes(m.coat), flow: Float32Array.from(new Int8Array(bytes(m.flow).buffer), (v) => v / 127),
      uv: m.uv ? new Uint16Array(bytes(m.uv).buffer) : null, idx: new (m.big ? Uint32Array : Uint16Array)(bytes(m.idx).buffer) };
  }
  let data = null; // unpacked once: it outlives a lost context
  const attribs = (gl, m) => [
    { loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone, type: gl.UNSIGNED_BYTE }, { loc: 3, size: 4, data: m.wt, type: gl.UNSIGNED_BYTE, normalized: true },
    { loc: 4, size: 4, data: m.coat, type: gl.UNSIGNED_BYTE, normalized: true }, { loc: 5, size: 4, data: m.flow },
  ];

  let seed = 1;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  /* Where the long fur grows and how long, on top of what the bake says: a mane that makes the outline from
   * skull to mid back, tufts at the elbows, locks behind forearms, thighs and along the belly. */
  function growCoat(m) {
    const names = rig.bones.map((b) => b.name), J = rig.J;
    for (let i = 0; i < m.pos.length / 3; i++) {
      const bone = names[m.bone[i * 4]], kind = bone.replace(/[LR]$/, ''), side = /L$/.test(bone) ? 'L' : 'R';
      const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
      let tuft = m.coat[i * 4 + 1] / 255, tl = (m.coat[i * 4 + 2] / 255) * 0.16, lift = m.coat[i * 4 + 3] / 255;
      const front = n[2] * -1, back = n[2]; // the bind pose faces -z
      const more = (t, length, up) => { if (t > 0.05) { if (t >= tuft * 0.8) { tl = Math.max(tl, length); if (up !== undefined) lift = up; } tuft = Math.max(tuft, t); } };
      if (kind === 'chest' || kind === 'neck') {
        const ridge = smooth(0.25, 0.85, back * 0.8 + n[1] * 0.6) * smooth(1.2, 1.4, p[1]);
        more(ridge, 0.14 + 0.02 * ridge, 0.22 + 0.25 * ridge * smooth(1.35, 1.6, p[1]));
        if (kind === 'neck') more(0.6, 0.11);
      }
      if (kind === 'spine') more(smooth(0.3, 0.9, back) * 0.85, 0.11, 0.2);
      if (kind === 'pelvis') more(smooth(0.3, 0.9, back) * 0.6, 0.09, 0.1);
      if (/^(spine|pelvis|chest)$/.test(kind)) more(smooth(0.4, 0.9, front) * smooth(0.17, 0.05, Math.abs(p[0])) * smooth(1.35, 1.1, p[1]) * 0.7, 0.08, 0.02);
      if (kind === 'upper' || kind === 'fore') {
        const elbow = smooth(0.13, 0.04, len(sub(p, J['elbow' + side])));
        more(elbow * smooth(-0.2, 0.6, back), 0.13, 0.05);
        if (kind === 'fore') more(smooth(0.2, 0.75, back) * smooth(0.25, 0.1, len(sub(p, J['elbow' + side])) - 0.1) * 0.8, 0.10, 0.0);
      }
      // the coat comes down over the shoulder: the bare arm starts below it
      if (kind === 'upper' || kind === 'clav') more(smooth(-0.1, 0.6, n[1]) * smooth(0.26, 0.08, len(sub(p, J['shoulder' + side]))), 0.13, 0.08);
      if (kind === 'thigh') more(smooth(0.25, 0.8, back) * 0.85, 0.11, 0.02);
      if (kind === 'head') { tl = Math.min(tl, 0.075); }
      m.coat[i * 4 + 1] = Math.round(clamp(tuft, 0, 1) * 255); m.coat[i * 4 + 2] = Math.round(clamp(tl / 0.16, 0, 1) * 255); m.coat[i * 4 + 3] = Math.round(clamp(lift, 0, 1) * 255);
    }
  }

  /* The locks, rooted on the coarse body where its tuft says. */
  const SEG = 4, LOCKV = (SEG + 1) * 2, LOCKS = 7000;
  function strands(m) {
    seed = 911;
    const tris = m.idx.length / 3, weight = new Float32Array(tris); let total = 0;
    const P = (i) => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
    for (let t = 0; t < tris; t++) {
      const [a, b, c] = [m.idx[t * 3], m.idx[t * 3 + 1], m.idx[t * 3 + 2]], tuft = (m.coat[a * 4 + 1] + m.coat[b * 4 + 1] + m.coat[c * 4 + 1]) / 765;
      const long = (m.coat[a * 4 + 2] + m.coat[b * 4 + 2] + m.coat[c * 4 + 2]) / 765 * 0.16;
      total += weight[t] = tuft < 0.22 ? 0 : len(cross(sub(P(b), P(a)), sub(P(c), P(a)))) * 0.5 * tuft * (0.4 + long * 8);
    }
    const roots = [];
    let acc = 0, next = 0.5 * total / LOCKS;
    for (let t = 0; t < tris; t++) {
      acc += weight[t];
      while (next < acc) {
        next += total / LOCKS;
        let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        roots.push([t, 1 - u - v, u, v]);
      }
    }
    for (let i = roots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [roots[i], roots[j]] = [roots[j], roots[i]]; } // any first part of the list is an even share
    const n = Math.min(roots.length, LOCKS);
    const o = { pos: new Float32Array(n * LOCKV * 3), nor: new Float32Array(n * LOCKV * 3), bone: new Uint8Array(n * LOCKV * 4), wt: new Uint8Array(n * LOCKV * 4), coat: new Uint8Array(n * LOCKV * 4), flow: new Float32Array(n * LOCKV * 4), s: new Float32Array(n * LOCKV * 4), idx: new Uint32Array(n * SEG * 6) };
    for (let r = 0; r < n; r++) {
      const [t, wa, wb, wc] = roots[r], ids = [m.idx[t * 3], m.idx[t * 3 + 1], m.idx[t * 3 + 2]], ws = [wa, wb, wc];
      const near = ids[ws.indexOf(Math.max(...ws))];
      const lerp3 = (arr, size, k) => ws[0] * arr[ids[0] * size + k] + ws[1] * arr[ids[1] * size + k] + ws[2] * arr[ids[2] * size + k];
      const vary = 0.6 + 0.6 * rnd(), rv = rnd();
      const flow = [lerp3(m.flow, 4, 0), lerp3(m.flow, 4, 1), lerp3(m.flow, 4, 2)], root = [lerp3(m.pos, 3, 0), lerp3(m.pos, 3, 1), lerp3(m.pos, 3, 2)];
      const cell = root.map((v) => Math.floor(v / 0.06)), odd = (k) => frac(Math.sin(cell[0] * 127.1 + cell[1] * 311.7 + cell[2] * 74.7 + k * 19.19) * 43758.5453);
      // the locks of one patch lean to its middle and share a turn: wet fur hangs in points
      const jit = [0, 1, 2].map((k) => flow[k] + (rnd() - 0.5) * 0.30 + (odd(k) - 0.5) * 0.7 + ((cell[k] + 0.5) * 0.06 - root[k]) * 14);
      const length = Math.min(1, (lerp3(m.coat, 4, 2) / 255) * vary * (0.65 + 0.8 * odd(5))), width = (0.0045 + 0.0060 * rnd()) * (0.45 + 0.8 * length);
      for (let s = 0; s <= SEG; s++) for (let e = 0; e < 2; e++) {
        const v = r * LOCKV + s * 2 + e;
        for (let k = 0; k < 3; k++) { o.pos[v * 3 + k] = lerp3(m.pos, 3, k); o.nor[v * 3 + k] = lerp3(m.nor, 3, k); }
        for (let k = 0; k < 4; k++) { o.bone[v * 4 + k] = m.bone[near * 4 + k]; o.wt[v * 4 + k] = m.wt[near * 4 + k]; o.coat[v * 4 + k] = m.coat[near * 4 + k]; }
        o.coat[v * 4 + 2] = Math.round(length * 255);
        o.flow.set([...norm(jit), m.flow[near * 4 + 3]], v * 4);
        o.s.set([s / SEG, e * 2 - 1, rv, width], v * 4);
      }
      for (let s = 0; s < SEG; s++) { const a = r * LOCKV + s * 2; o.idx.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], (r * SEG + s) * 6); }
    }
    o.count = n;
    return o;
  }

  // ---- The wrap ---------------------------------------------------------------------------------------
  /* One broad torn cloth round his hips, wound with a dull red sash at its top: a ring of points tied to the
   * body where the sash lies and columns that fall from it over rump and thighs. Moved on the processor. */
  const NC = 36, NR = 10, FC = NC * 2, FR = NR * 2 - 1;
  /* Where the sash lies on the bind pose: its height round him. */
  const sashY = (x, z) => 1.075 + x * 0.10 + z * 0.60; // square to the spine, which leans in the bind pose
  function wrapAnchors(m) {
    const names = rig.bones.map((b) => b.name), out = [];
    for (let c = 0; c < NC; c++) {
      const a = (c / NC) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a); // 0 is his back (+z in the bind pose)
      let best = -1, far = 0;
      for (let i = 0; i < m.pos.length / 3; i++) {
        const bone = names[m.bone[i * 4]]; if (!/^(pelvis|spine|thigh[LR])$/.test(bone)) continue;
        const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2] - rig.J.pelvis[2];
        if (Math.abs(y - sashY(x, z)) > 0.05) continue;
        const r = Math.hypot(x, z); if (r < 0.02 || (x * sa + z * ca) / r < 0.96) continue;
        if (r > far) { far = r; best = i; }
      }
      out.push(best);
    }
    for (let c = 0; c < NC; c++) if (out[c] < 0) out[c] = out[(c + NC - 1) % NC] < 0 ? 0 : out[(c + NC - 1) % NC];
    return out;
  }
  let wrapS = null;
  function wrapMake(m) {
    const at = wrapAnchors(m), length = [], p = new Float32Array(NC * NR * 3), q = new Float32Array(NC * NR * 3);
    seed = 4177;
    for (let c = 0; c < NC; c++) {
      const a = (c / NC) * Math.PI * 2, back = 0.5 + 0.5 * Math.cos(a), left = Math.max(0, -Math.sin(a));
      length.push(0.40 + 0.28 * back * back + 0.12 * left + 0.14 * (rnd() - 0.5) + 0.09 * Math.sin(a * 5 + 1));
    }
    const n = FC * FR, idx = [], wrapPos = new Float32Array((FC + 1) * FR * 3);
    for (let r = 0; r < FR - 1; r++) for (let c = 0; c < FC; c++) { const a = r * (FC + 1) + c, b = a + FC + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const nor = new Float32Array((FC + 1) * FR * 3), u = new Float32Array((FC + 1) * FR * 4);
    for (let r = 0; r < FR; r++) for (let c = 0; c <= FC; c++) {
      const i = c / 2, i0 = Math.floor(i) % NC, i1 = (i0 + 1) % NC;
      u.set([c / FC, r / (FR - 1), lerp(length[i0], length[i1], i - Math.floor(i)), 0], (r * (FC + 1) + c) * 4);
    }
    return { at, length, p, q, pos: wrapPos, nor, u, idx: Uint16Array.from(idx), count: n };
  }
  /* A point of a body mesh where it is now, and which way it faces. */
  function skinnedOn(m, i) {
    const v = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]];
    let p = [0, 0, 0], q = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const w = m.wt[i * 4 + k] / 255, b = rig.bones[m.bone[i * 4 + k]];
      p = add(p, mul(add(qrot(b.skin, v), b.t), w)); q = add(q, mul(qrot(b.skin, n), w));
    }
    return { p, n: norm(q) };
  }
  function stepWrap(dt) {
    const w = wrapS, P = w.p, Q = w.q;
    const hipAt = carry('pelvis', rig.J.pelvis);
    if (!clothFresh && w.last) { const m = sub(hipAt, w.last); for (let i = 0; i < NC * NR * 3; i++) { P[i] += m[i % 3] * 0.94; Q[i] += m[i % 3] * 0.94; } }
    w.last = hipAt;
    // the rods of the body, a little fatter than it: hips, thighs, shins, belly
    const rods = [[8, 1.02], [4, 1.18], [5, 1.18], [6, 1.20], [7, 1.20], [9, 1.05]].map(([i, fat]) => {
      const o = i * 8, p = [capData[o], capData[o + 1], capData[o + 2]], d = sub([capData[o + 4], capData[o + 5], capData[o + 6]], p);
      return { p, d, l2: dot(d, d) || 1e-6, r: capData[o + 3] * fat + 0.012, side: i === 4 ? -1 : i === 5 ? 1 : 0 }; // a thigh's side: the cloth lies outside it
    });
    const top = [], outw = [];
    for (let c = 0; c < NC; c++) { const s = skinnedOn(data.near, w.at[c]); top.push(add(s.p, mul(s.n, 0.016))); outw.push(s.n); }
    const tail = norm(sub(carry('pelvis', rig.J.pelvis), carry('spine', rig.J.chest))); // from the chest back to the rump
    const fall = norm(add([0, -1, 0], mul(tail, 0.6 * (1 - state.upright))));
    if (clothFresh) for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
      const p = add(add(top[c], mul(fall, (w.length[c] * r) / (NR - 1))), mul(outw[c], 0.05 * r)); P.set(p, (r * NC + c) * 3); Q.set(p, (r * NC + c) * 3);
    }
    const ringRest = [];
    for (let c = 0; c < NC; c++) ringRest.push(len(sub(top[(c + 1) % NC], top[c])));
    const steps = clothFresh ? 70 : Math.min(3, Math.max(1, Math.round(dt * 60))), h = 1 / 60;
    const tie = (i, j, rest, k, fi, fj) => {
      const a = i * 3, b = j * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, fix = ((d - rest) / d) * k;
      const wa = fi ? 0 : fj ? 1 : 0.5, wb = fj ? 0 : fi ? 1 : 0.5;
      P[a] += dx * fix * wa; P[a + 1] += dy * fix * wa; P[a + 2] += dz * fix * wa; P[b] -= dx * fix * wb; P[b + 1] -= dy * fix * wb; P[b + 2] -= dz * fix * wb;
    };
    const across = dir(1, 0, 0); // toward his right
    for (let s = 0; s < steps; s++) {
      for (let i = NC; i < NC * NR; i++) {
        const o = i * 3, wind = Math.sin(state.t * 1.9 + i * 0.7) * 0.25;
        for (let k = 0; k < 3; k++) { const x = P[o + k], v = (x - Q[o + k]) * 0.80; Q[o + k] = x; P[o + k] = x + v + (k === 1 ? -9.0 : wind * (k === 0 ? 1 : 0.5)) * h * h; }
      }
      for (let c = 0; c < NC; c++) P.set(top[c], c * 3);
      for (let it = 0; it < 3; it++) {
        for (let r = 1; r < NR; r++) {
          const flare = 1 + 0.28 * (r / (NR - 1));
          for (let c = 0; c < NC; c++) {
            const i = r * NC + c, j = r * NC + ((c + 1) % NC), seg = w.length[c] / (NR - 1);
            tie(i - NC, i, seg, 1, r === 1, false);
            tie(i, j, ringRest[c] * flare, 0.6, false, false);
            tie(i, r * NC + ((c + 2) % NC), (ringRest[c] + ringRest[(c + 1) % NC]) * flare, 0.2, false, false);
            tie(i - NC, j, Math.hypot(seg, ringRest[c] * flare), 0.12, r === 1, false);
            if (r > 1) tie(i - 2 * NC, i, seg * 2, 0.12, r === 2, false);
          }
        }
        for (let i = NC; i < NC * NR; i++) {
          const o = i * 3;
          for (const rod of rods) {
            const t = clamp(((P[o] - rod.p[0]) * rod.d[0] + (P[o + 1] - rod.p[1]) * rod.d[1] + (P[o + 2] - rod.p[2]) * rod.d[2]) / rod.l2, 0, 1);
            const dx = P[o] - rod.p[0] - rod.d[0] * t, dy = P[o + 1] - rod.p[1] - rod.d[1] * t, dz = P[o + 2] - rod.p[2] - rod.d[2] * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
            // on a thigh's own side of him, what is caught between it and the body comes out over it
            if (rod.side && rod.side * Math.sin(((i % NC) / NC) * Math.PI * 2) > 0.25 && d < rod.r * 2.2) {
              const ax = across[0] * rod.side, az = across[2] * rod.side, out = dx * ax + dz * az, off = d * d - out * out;
              if (off < rod.r * rod.r && out > -rod.r * 1.6) { const need = Math.sqrt(rod.r * rod.r - off) - out; if (need > 0) { P[o] += ax * need; P[o + 2] += az * need; continue; } }
            }
            if (d < rod.r && d > 1e-5) { const k = (rod.r - d) / d; P[o] += dx * k; P[o + 1] += dy * k; P[o + 2] += dz * k; }
          }
          const high = top[i % NC][1] + 0.07; // heavy with rain: it never flies
          if (P[o + 1] > high) P[o + 1] = high;
          if (P[o + 1] < 0.02) P[o + 1] = 0.02;
        }
      }
    }
    // drawn finer than it is moved: a smooth sheet with deep folds pressed into it, then its normals
    const at = (r, c) => { const o = (clamp(r, 0, NR - 1) * NC + ((c + NC) % NC)) * 3; return [P[o], P[o + 1], P[o + 2]]; };
    const spline = (a, b, c, d) => [0, 1, 2].map((k) => (-a[k] + 9 * b[k] + 9 * c[k] - d[k]) / 16);
    const fine = w.fine || (w.fine = new Float32Array(FC * FR * 3));
    for (let r = 0; r < FR; r++) for (let c = 0; c < FC; c++) {
      const rr = r >> 1, cc = c >> 1;
      const col = (x) => (r & 1 ? spline(at(rr - 1, x), at(rr, x), at(rr + 1, x), at(rr + 2, x)) : at(rr, x));
      fine.set(c & 1 ? spline(col(cc - 1), col(cc), col(cc + 1), col(cc + 2)) : col(cc), (r * FC + c) * 3);
    }
    const get = (r, c) => { const o = (r * FC + ((c + FC) % FC)) * 3; return [fine[o], fine[o + 1], fine[o + 2]]; };
    const hips = carry('pelvis', rig.J.pelvis);
    const nrm = (r, c, g) => {
      const n = norm(cross(sub(g(Math.min(r + 2, FR - 1), c), g(Math.max(r - 2, 0), c)), sub(g(r, c + 2), g(r, c - 2))));
      return n;
    };
    // which way is out, judged once at the sash for the whole sheet
    let turnOut = 0;
    for (let c = 0; c < FC; c += 4) turnOut += dot(nrm(2, c, get), sub(get(2, c), hips));
    const flip = turnOut < 0 ? -1 : 1;
    const out = w.out || (w.out = new Float32Array(FC * FR * 3));
    for (let r = 0; r < FR; r++) {
      const v = r / (FR - 1);
      for (let c = 0; c < FC; c++) {
        const a = (c / FC) * Math.PI * 2;
        const fold = Math.sin(a * 9 + 1.6 * Math.sin(a * 3 + 1) + v * 1.5) * 0.75 + Math.sin(a * 14 + v * 3 + 2) * 0.25;
        // the sash bulges where it is wound, with a twist in it
        const band = r < 3 ? 0.018 + 0.008 * Math.sin(a * 23 + r * 2.1) : 0;
        const amp = 0.038 * smooth(0.08, 0.5, v) + 0.005;
        out.set(add(get(r, c), mul(nrm(r, c, get), flip * (fold * amp + amp * 0.7 + band))), (r * FC + c) * 3);
      }
    }
    const bent = (r, c) => { const o = (r * FC + ((c + FC) % FC)) * 3; return [out[o], out[o + 1], out[o + 2]]; };
    for (let r = 0; r < FR; r++) for (let c = 0; c <= FC; c++) {
      const v = r * (FC + 1) + c;
      w.pos.set(bent(r, c), v * 3); w.nor.set(mul(nrm(r, c, bent), flip), v * 3);
    }
    clothFresh = false;
  }

  /* Under the cloth no locks grow. */
  function press(m) {
    const names = rig.bones.map((b) => b.name);
    for (let i = 0; i < m.pos.length / 3; i++) {
      const bone = names[m.bone[i * 4]].replace(/[LR]$/, '');
      if (!/^(pelvis|thigh|spine)$/.test(bone)) continue;
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2] - rig.J.pelvis[2], below = sashY(x, z) - y;
      if (below > -0.04 && below < 0.34) { m.coat[i * 4] = 0; m.coat[i * 4 + 1] = 0; }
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
      if (aQ.y > .5) for (int i = 0; i < int(uWet.z); i++) { vec3 t = uLampPos[i].xyz - aP.xyz; float r2 = dot(t, t), R = uLampPos[i].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.); l += uLampCol[i].rgb * (w * w / (r2 + 1.)) * .3; }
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
  const skinned = (i) => skinnedOn(data.coarse, i), furAt = (i) => (data.coarse.coat[i * 4] / 255) * 0.064;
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
      const pick = Math.floor(rnd() * count), s = skinned(pick);
      if (s.n[1] < 0.62 || puffs.length >= AIR_MAX) continue;
      puffs.push({ kind: 1, p: add(s.p, mul(s.n, furAt(pick) * 0.9 + 0.006)), v: [0, 0.12, 0], age: 0, life: 0.07 + 0.08 * rnd(), seed: rnd() });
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
      capR = measureCaps(near);
      growCoat(coarse); press(coarse);
      data = { near, coarse, strands: strands(coarse), bits: unpack(LOOK.wolfMesh.bits), bitsFar: unpack(LOOK.wolfMesh.bitsFar) };
      // the two baked pictures, decoded once; they are inside the script, so that the page opens from disk
      const maps = LOOK.wolfMesh.maps;
      if (maps && typeof Image !== 'undefined') data.pictures = [maps.normal, maps.detail].map((src) => { const i = new Image(); i.src = src; return i; });
      wrapS = wrapMake(near);
    }
    const d = data, mesh = (m, more) => G.mesh({ attribs: attribs(gl, m).concat(more || []), index: m.idx });
    const prog = (name, vs, fs) => G.program(name, vs, fs);
    card = {
      near: mesh(d.near, d.near.uv ? [{ loc: 6, size: 2, data: d.near.uv, type: gl.UNSIGNED_SHORT, normalized: true }] : []), coarse: mesh(d.coarse), bits: mesh(d.bits), bitsFar: mesh(d.bitsFar), maps: null,
      strands: mesh(d.strands, [{ loc: 6, size: 4, data: d.strands.s }]),
      wrap: G.mesh({ attribs: [{ loc: 0, size: 3, data: wrapS.pos, dynamic: true }, { loc: 1, size: 3, data: wrapS.nor, dynamic: true }, { loc: 2, size: 4, data: wrapS.u }], index: wrapS.idx }),
      body: prog('wolf body', BODY_VS(), BODY_FS()), bodyDepth: prog('wolf body depth', BODY_VS(), L.DEPTH_FS),
      strand: prog('wolf locks', LOCK_VS(), LOCK_FS()),
      cloth: prog('wolf cloth', CLOTH_VS(), CLOTH_FS()), clothDepth: prog('wolf cloth depth', CLOTH_VS(), CLOTH_DEPTH_FS()),
      bit: prog('wolf bits', BIT_VS(), BIT_FS()), bitDepth: prog('wolf bits depth', BIT_VS(), L.DEPTH_FS), G,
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
    if (p.u.uCap) gl.uniform4fv(p.u.uCap, capData);
    if (p.u.uKeyDir) { gl.uniform3fv(p.u.uKeyDir, keyData.dir); gl.uniform3fv(p.u.uKeyCol, keyData.col); }
    return p;
  }
  /* The baked pictures go to the card as soon as the browser has decoded them; until then the mesh's own normals serve. */
  function mapsReady() {
    if (card.maps || !data.pictures || !data.pictures.every((i) => i.complete && i.naturalWidth)) return !!card.maps;
    const size = LOOK.wolfMesh.maps.size;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    card.maps = data.pictures.map((img) => {
      const t = card.G.texture(size, size, gl.RGBA8, { mips: true });
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    });
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    return true;
  }
  function draw(pass, frame) {
    const scene = pass === 'scene', shadow = pass === 'shadow', q = frame.quality;
    const share = q.name === 'low' ? 0.45 : q.name === 'mid' ? 0.75 : 1;
    if (scene) drawContact();
    if (pass === 'shadow') { // once a picture, before anything is drawn with them
      keyLights(frame.camera, LOOK.street.lamps, frame.dt);
      card.wrap.update(0, wrapS.pos); card.wrap.update(1, wrapS.nor);
    }
    const body = use(shadow ? card.bodyDepth : card.body);
    // away from the eye the fur is only a thicker hide
    gl.uniform1f(body.u.uInflate, scene ? 0 : 0.6); gl.uniform1f(body.u.uOffset, 0);
    if (!shadow) {
      const mapped = scene && mapsReady();
      if (mapped) { card.G.bind(3, card.maps[0]); card.G.bind(4, card.maps[1]); }
      gl.uniform1i(body.u.uNormalMap, 3); gl.uniform1i(body.u.uDetailMap, 4); gl.uniform1f(body.u.uMapped, mapped ? 1 : 0);
    }
    (scene ? card.near : card.coarse).draw();
    gl.disable(gl.CULL_FACE); use(shadow ? card.clothDepth : card.cloth); card.wrap.draw(); gl.enable(gl.CULL_FACE);
    gl.disable(gl.CULL_FACE); const b = use(shadow ? card.bitDepth : card.bit); gl.uniform1f(b.u.uClaw, 0.3 * smooth(0, 1, state.upright)); (scene ? card.bits : card.bitsFar).draw(); gl.enable(gl.CULL_FACE);
    if (shadow) return;
    const soft = scene && q.samples > 0;
    if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const h = use(card.strand);
    gl.uniform1f(h.u.uWide, scene ? (soft ? 1 : 1.1) / Math.sqrt(share) : 1.8); gl.uniform1f(h.u.uCover, soft ? 0 : 1);
    gl.disable(gl.CULL_FACE);
    const whole = card.strands.count;
    card.strands.count = Math.floor(data.strands.count * (scene ? share : 0.3)) * SEG * 6; // the strands are shuffled: a part is an even share
    card.strands.draw(); card.strands.count = whole; gl.enable(gl.CULL_FACE);
    if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }

  const STANCE = { head: 0.34, pitch: -0.10 };
  // ---- Moving -----------------------------------------------------------------------------------------
  /* The game's own pace, m/s: on all fours and upright, at ease and flat out; and m/s2: setting off, off the hind
   * legs into a run, pulling up. */
  const PACE = { walk: 4.1, run: 11.5, walkUp: 2.1, runUp: 5.4, force: 9.5, launch: 16, stop: 13 };
  /* composed: the stance of the opening view, one hand set forward and the head low, held until he is driven. */
  function place(x, z, heading, composed) {
    Object.assign(state, { x, z, heading, speed: 0, upright: 0, phase: 0, t: 0, head: 0.3, breath: 0 });
    headPitch = 0; turnRate = 0; runK = 0; pant = 0; thrust = push = pushV = 0; sway = [0, 0, 0]; lastPos = [x, 0, z]; foc = [x, 0.73, z]; clothFresh = true;
    for (const l of limbs) { l.at = home(l); l.t = 1; l.miss = 0; }
    // stood a little unevenly, as something alive does
    limbs[0].at = world(-0.42, 0, 0.69); limbs[1].at = world(0.37, 0, 0.56); limbs[2].at = world(-0.27, 0, -0.45); limbs[3].at = world(0.23, 0, -0.29);
    state.hold = !!composed; state.comp = composed ? 1 : 0; state.went = false; puffs.length = 0;
    if (composed) {
      state.head = STANCE.head; headPitch = STANCE.pitch; pant = 0.55; state.t = 1.1;
      limbs[0].at = world(-0.43, 0, 0.82); limbs[1].at = world(0.40, 0, 0.81); limbs[2].at = world(-0.30, 0, -0.62); limbs[3].at = world(0.12, 0, -0.38);
    }
    if (rig) { pose(); placeCaps(); if (wrapS) stepWrap(0); }
    keyData.col.fill(0); keyData.dir.fill(0);
  }
  /* input: { move: [x, z], run, upright, camYaw }. world: LOOK.street. */
  function update(dt, input, street) {
    state.t += dt;
    const target = input.upright ? 1 : 0;
    state.upright += clamp((target - state.upright) * (1 - Math.exp(-6 * dt)), -2.2 * dt, 2.2 * dt);
    const amount = Math.hypot(input.move[0], input.move[1]), up = state.upright, before = state.speed;
    const off = amount > 0.05 ? wrap(Math.atan2(input.move[0], -input.move[1]) - state.heading) : 0;
    // turns heavy: his weight takes time to come round, and what lies far off his way he must slow down for
    const most = lerp(5.6, 2.6, clamp(before / PACE.run, 0, 1)), force = lerp(34, 17, clamp(before / PACE.run, 0, 1)), ask = clamp(off * 7, -most, most);
    turnRate += clamp(ask - turnRate, -force * dt, force * dt);
    state.heading = wrap(state.heading + turnRate * dt);
    const top = input.run ? lerp(PACE.run, PACE.runUp, up) : lerp(PACE.walk, PACE.walkUp, up), want = amount * top * clamp(1.35 - Math.abs(off) * 0.6, 0.15, 1);
    // off the hind legs into a run he drives hardest; the force comes and goes within a tenth of a second
    const force_ = want > before ? (input.run && up < 0.5 ? lerp(PACE.launch, PACE.force, smooth(5, 9.5, before)) : PACE.force) : -lerp(9, PACE.stop, clamp(before / 8, 0, 1));
    thrust += (force_ - thrust) * (1 - Math.exp(-28 * dt));
    if (want > before ? thrust > 0 : thrust < 0) state.speed = want > before ? Math.min(want, before + thrust * dt) : Math.max(want, before + thrust * dt);
    if (state.speed === want) thrust = 0;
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
    // the body gives way to the force late and swings past it once
    const pull = clamp((state.speed - before) / Math.max(dt, 1e-3) / (state.speed > before ? PACE.launch : PACE.stop), -1, 1);
    pushV += ((pull - push) * 150 - pushV * 13) * dt; push += pushV * dt;
    runK += (smooth(lerp(4.6, 2.5, up), lerp(8.2, 4.8, up), state.speed) - runK) * (1 - Math.exp(-6 * dt));
    pant += ((runK > 0.5 ? 1 : 0.12) - pant) * (1 - Math.exp(-(runK > 0.5 ? 0.8 : 0.18) * dt));
    stepLimbs(dt);
    // the head: standing he looks about him, going he looks where the viewer does
    const idle = state.speed < 0.2;
    const look = idle ? 0.34 + 0.46 * Math.sin(state.t * 0.41) * Math.sin(state.t * 0.13 + 1.4) + 0.25 * Math.sin(state.t * 0.23) : clamp(wrap(input.camYaw - state.heading), -0.7, 0.7) * 0.6 + turnRate * 0.12;
    if (amount > 0.05 || input.upright) state.hold = false;
    state.comp += ((state.hold ? 1 : 0) - state.comp) * (1 - Math.exp(-4 * dt));
    state.head += (clamp(state.hold ? STANCE.head + 0.07 * Math.sin(state.t * 0.5) : look, -0.95, 0.95) - state.head) * (1 - Math.exp(-3 * dt));
    headPitch += ((state.hold ? STANCE.pitch : idle ? -0.06 + 0.12 * Math.sin(state.t * 0.29 + 2) : 0.03) - headPitch) * (1 - Math.exp(-2.5 * dt));
    // hair and cloth trail behind him
    for (const k of [0, 2]) sway[k] += (clamp(-vel[k] * 0.09, -0.55, 0.55) - sway[k]) * (1 - Math.exp(-5 * dt));
    foc = [state.x, lerp(0.73, 0.90, smooth(0, 1, up)), state.z];
    if (rig) { pose(); placeCaps(); stepWrap(dt); stepAir(dt); }
  }
  const focus = () => foc.slice();

  /* For tools/wolf_clay.js, which draws him without a card: the meshes and where the bones are now. */
  const inside = () => ({ near: data.near, coarse: data.coarse, bits: data.bits, rig, boneData, breath: state.breath || 0, claw: 0.3 * smooth(0, 1, state.upright),
    square() { state.head = 0; headPitch = 0; pose(); placeCaps(); } }); // looking straight ahead, for measuring
  LOOK.wolf = { state, init, place, update, draw, drawAir, focus, inside };
})(window);
