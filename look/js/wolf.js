/* The wolf: one size, about 2 m on two legs. A skinned body with its baked pictures, claws, teeth and eyes
 * (js/wolf_mesh.js, made by tools/wolf_bake.js), a short coat with long locks over it and torn cloth, on a
 * skeleton moved by code whose hands and feet stay where they are put. Keeps the contract in LOOK.md. */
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
  const GAPE = 0.34; // how far the jaw is open as he is sculpted, radians, as in tools/wolf_sculpt.js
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
  let headPitch = 0, turnRate = 0, runK = 0, pant = 0, foc = [0, 1, 0], clothFresh = true;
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
    const snarl = smooth(0.90, 0.99, Math.sin(t * 0.37 + 2.0)) * (1 - moving);
    const neck = over(chain[3]), yaw = clamp(state.head + bend, -1.1, 1.1), pitch = headPitch + lerp(-0.34 + 0.08 * gal, -0.12 + 0.10 * jog, K) + 0.02 * bit(0.1, 2) * (walk + step) + 0.20 * snarl;
    const level = clamp((lerp(0.955, 0.90, gal) + trot * 0.008 * bit(0.43, 2) + gal * 0.016 * bit(0.20) + 0.05 * b - 0.04 * d + comp * 0.03 - neck[1]) / B[I.neck].length, -0.72, 0.62);
    const nd = norm([Math.sin(yaw * 0.45) * 0.8, lerp(level, 0.55 - 0.12 * jog, K), lerp(Math.sqrt(1 - level * level), 0.84, K)]);
    const headAt = add(neck, mul(nd, B[I.neck].length));
    setBone('neck', world(...neck), dir(...nd), dir(0, nd[2], -nd[1]));
    const hd = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const qh = setBone('head', world(...headAt), dir(...hd), dir(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)));
    const headR = dir(Math.cos(yaw), 0, -Math.sin(yaw));
    const open = state.jaw !== undefined ? state.jaw : 0.12 + 0.09 * pant * (0.6 + 0.4 * breath) + 0.04 * moving + 0.08 * run + 0.44 * snarl; // at rest the teeth show; when he roars it stands wide open
    // the model's x is his right: turning about it by a positive angle lifts the nose, so the jaw opens by a negative one; it is bound half open
    setQ('jaw', carry('head', J.jaw), qmul(qaxis(headR, GAPE - open), qh));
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
  function measureCaps(meshes) {
    const names = rig.bones.map((b) => b.name);
    return CAPS.map(([bone, a, b]) => {
      const A = rig.J[a], d = sub(rig.J[b], A), l2 = dot(d, d), far = [];
      for (const m of meshes) for (let i = 0; i < m.pos.length / 3; i++) {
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
   * mesh's, detail: occlusion and tone (its middle channel is not used). Bare hide is wet dark leather: near black in the folds,
   * a small wet shine on the ridges. The head has a third picture, its colours (squared, a fifth of full), and the
   * middle channel of its detail is how wet it is: nose, lips and gums shine, the skin under the hair does not. */
  const BODY_FS = (head) => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT} ${FUR}
    uniform sampler2D uNormalMap, uDetailMap, uColourMap; uniform float uMapped;
    in vec3 vP, vN, vRest, vFlow, vRFlow, vNb, vRx, vRy; in vec4 vM; in vec2 vUV; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN), Ng = N, f = normalize(vRFlow), d = vec3(1., 0., .5);
      if (uMapped > .5) {
        vec3 nb = normalize(normalize(vNb) + (texture(uNormalMap, vUV).xyz * 2. - 1.) * 1.15), x = normalize(vRx), y = normalize(vRy - x * dot(vRy, x));
        N = normalize(x * nb.x + y * nb.y + cross(x, y) * nb.z);
        d = texture(uDetailMap, vUV).xyz;
      }
      ${head ? `
      float ao = (vM.y * vM.y * .6 + .4) * (d.x * d.x * .92 + .08), wet = uMapped > .5 ? d.y : 0., fur = 1. - wet, face = 1.;
      vec3 albedo = texture(uColourMap, vUV).rgb; albedo = uMapped > .5 ? albedo * albedo * .2 * (.7 + .6 * d.z) * (1. + .5 * fur) : vec3(.02);
      float rough = mix(.62, .30, wet), f0 = mix(.018, .045, wet), gloss = mix(.12, .9, wet * wet);` : `
      int m = int(vM.x + .5);
      float tone = d.z, ao = (vM.y * vM.y * .6 + .4) * (d.x * d.x * .85 + .15);
      // hairs drawn out along each axis and mixed by the lie: drawing out along the lie itself swirls where it turns
      vec3 w = f * f * f * f, q = vRest * vec3(190.); w /= w.x + w.y + w.z;
      float hairs = dot(w, vec3(vnoise(q * vec3(.10, 1., 1.)), vnoise(q * vec3(1., .10, 1.)), vnoise(q * vec3(1., 1., .10))));
      // under the coat the hide is as dark as the roots of the hair; the coat thins out in streaks, not at an edge
      float fur = smoothstep(.25, .75, max(smoothstep(.0015, .0115, vM.z), smoothstep(.15, .55, vM.w)) + (hairs - .5) * .9);
      // the bare hide: dark wet leather, near black in the folds, a little ashen on the ridges, one even colour
      vec3 albedo = mix(vec3(.010, .0074, .0070), vec3(.048, .036, .032), smoothstep(.15, .95, tone)) * (.92 + .16 * vnoise(vRest * 38.));
      albedo = mix(albedo, furColour(.22 + .55 * hairs * hairs, .6), fur);
      float face = 0., rough = mix(.44 + .18 * smoothstep(.3, .75, vnoise(vRest * 140.)), .60, fur), f0 = mix(.036, .020, fur), gloss = 1. - .85 * fur;
      if (m == 2) { albedo = vec3(.008, .006, .006); rough = .17; f0 = .05; gloss = 2.; }
      else if (m == 3) { albedo = vec3(.070, .014, .013); rough = .2; f0 = .03; ao *= .5; }`}
      vec3 V = normalize(uCam.xyz - vP);
      float open = capOpen(vP, Ng), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.), drop = smoothstep(.74, .9, vnoise(vRest * 260.));
      // the faintest light from where one stands, so that the side toward the viewer is never a hole
      vec3 c = albedo * (ambient(N) * open + vec3(.11, .085, .075) * (1. + 1.2 * face) * max(dot(N, V), 0.)) * ao, rim = vec3(0.);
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
      c += rim * edge * mix(.38, mix(.05, .30, face), fur) * mix(1., ao, .5); // between the locks nothing shines
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, 1.);
    }`;

  /* What wet fur is by itself: nearly black at the root, slate on the mane and grey-brown on the limbs toward the
   * tips. tint: 0 mane, 1 limb, 2 the pale of muzzle and cheeks. */
  const FUR = `
    vec3 furColour(float t, float tint) { return mix(vec3(.0052, .0044, .0040), mix(mix(vec3(.0085, .0090, .0112), vec3(.042, .032, .0255), min(tint, 1.)), vec3(.112, .100, .089), max(tint - 1., 0.)), t); }
  `;
  /* The two coats (plant, below): strips of hair rooted on him, always turned to the viewer about their own length.
   * The short one lies on him; the long one leaves his skin a little and then hangs by its weight, trails behind
   * the bone it grows on (uLag) and never sinks into him. Lit where their vertices are: many of them lie over
   * the same pixels, so a pixel must stay cheap. */
  const LOCK_VS = () => `${L.FRAME} ${SKIN} ${LIT}
    layout(location=6) in vec4 aLook;  // which clump of the picture, tint, how it curls, 1 long
    layout(location=7) in vec2 aK;     // how far along, which side
    uniform vec4 uLag[32]; uniform float uWide;
    out vec3 vP, vDiff, vRim, vGloss; out vec4 vM; out vec2 vUV;
    void main() {
      bones();
      float t = aK.x, l = aCoat.x, lift = aCoat.y, r = aCoat.w, long_ = aLook.w;
      vec3 n = turn(aNor), fl = turn(aFlow.xyz), root = place(restPos()) - n * min(.004, l * .15);
      vec3 d = normalize(fl * (1. - lift * .5) + n * (.05 + lift));
      float tw = uCam.w * 2.1 + r * 40.;
      vec3 b = mix(vec3(0., -.12, 0.) + uLag[int(aBone.x + .5)].xyz * .25,
                   vec3(0., -1.05 + 1.05 * min(lift, 1.), 0.) + uLag[int(aBone.x + .5)].xyz + vec3(sin(tw), 0., cos(tw * .8)) * .05, long_) + cross(n, fl) * aLook.z;
      // bent by weight and wind, but no longer than it is; lying on him where it would go into him
      vec3 end = d + b; float stretch = max(1., length(end) * .92);
      vec3 off = (d * t + b * t * t) / mix(1., stretch, t);
      float low = dot(off, n) * l, over = mix(min(l * .26, .007) + min(l * .15, .004) * r, .010 + .014 * r, long_) * t; if (low < over) off += n * (over - low) / l;
      vec3 p = root + off * l, along = normalize(d + b * (2. * t) + n * .001);
      vec3 V = normalize(uCam.xyz - p), side = normalize(cross(along, V) + 1e-5);
      p += side * aK.y * aCoat.z * uWide * (1. - .30 * t);
      /* Its light: the form of the body under it, so that the coat reads as one; and the two shines of a hair, one
       * the colour of the light, one deeper in the hair's own. */
      vec3 N = normalize(n + V * .10 + along * .10);
      float open = capOpen(p, n), ao = aWt.w * .75 + .25, edge = pow(1. - clamp(dot(n, V), 0., 1.), 2.);
      vDiff = ambient(N) * open + vec3(.20, .155, .135) * max(dot(n, V), 0.) + uMoonCol.rgb * max(dot(N, uMoonDir.xyz), 0.) * .8;
      vec3 Hm = normalize(uMoonDir.xyz + V); float mh = dot(along, Hm);
      vGloss = uMoonCol.rgb * pow(max(1. - mh * mh, 0.), 40.) * clamp(dot(N, uMoonDir.xyz) + .35, 0., 1.) * .11 + uSkyAmb.rgb * max(N.y, 0.) * .06 * open;
      vRim = vec3(0.);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(p, Ld), th = dot(along, normalize(Ld + V));
        if (i < 2) { vDiff += uKeyCol[i] * clamp((nl + .22) / 1.22, 0., 1.) * lit; vGloss += uKeyCol[i] * pow(max(1. - th * th, 0.), 34.) * clamp(nl + .25, 0., 1.) * .125 * lit; }
        vRim += uKeyCol[i] * 1.5 * clamp(dot(n, Ld) * .8 + .35, 0., 1.) * (.2 + .8 * max(dot(-V, Ld), 0.)) * lit * edge;
      }
      for (int i = 0; i < int(uWet.z); i++) {
        vec3 to = uLampPos[i].xyz - p; float r2 = dot(to, to), R = uLampPos[i].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.);
        vDiff += uLampCol[i].rgb * (w * w / (r2 + 1.)) * clamp(dot(N, to * inversesqrt(r2 + 1e-4)) * .9 + .1, 0., 1.) * .35 * open;
      }
      vRim += (uSkyAmb.rgb * 4.2 + uMoonCol.rgb * 1.) * vec3(.52, 1.02, 1.30) * max(n.y + .15, 0.) * pow(1. - clamp(dot(n, V), 0., 1.), 4.) * open;
      vP = p; vM = vec4(t, aLook.y, mix(.38 + .25 * r, r, long_), ao); // the short coat is even; the locks over it differ
      vUV = vec2(aLook.x + (aK.y * .5 + .5) * .125, .004 + t * .490 + (1. - long_) * .5); // clear of the other coat's half, or its roots show as specks past the tips
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const LOCK_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${FUR}
    uniform sampler2D uHair; uniform float uSoft;
    in vec3 vP, vDiff, vRim, vGloss; in vec4 vM; in vec2 vUV; out vec4 o;
    void main() {
      clipMirror(vP);
      vec4 h = texture(uHair, vUV);
      float t = vM.x, tint = min(vM.y, 1.), a = clamp((h.r * smoothstep(0., .10, t) - .40) / clamp(fwidth(h.r), .12, .70) + .5, 0., 1.);
      if (a < (uSoft > .5 ? .1 : .5)) discard;
      float ao = vM.w * mix(mix(.55, .75, tint) + .2 * max(vM.y - 1., 0.), 1., smoothstep(0., .45, t)), wet = h.g * h.g, low = step(.5, vUV.y); // low: the short coat, duller, a ground for the locks
      vec3 c = furColour(smoothstep(mix(-.35, -.8, tint), .9, t) * (1. - .06 * low), vM.y) * (1. + .30 * low * tint) * (.30 + 1.4 * h.g) * mix(.50 + .95 * vM.z, .72 + .55 * vM.z, tint) * vDiff * ao;
      c += vGloss * (1. - .6 * low) * wet * (.3 + 1.4 * h.b) * smoothstep(.08, .5, t) * ao + vRim * smoothstep(.45, 1., t) * (.01 + .30 * wet) * ao; // the edge of light is on the tips, so that the mane stays dark under it
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, a);
    }`;

  /* His cloth: what lies on him is carried by his bones, the strips are moved on the processor; one way of drawing
   * for both. vU: metres across and down, what it is made of (and 8 times which strip), metres to the torn edge. */
  const STRIP_VS = () => `${L.FRAME}
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aU;
    out vec3 vP, vN; out vec4 vU; out float vA;
    void main() { vP = aPos; vN = aNor; vU = aU; vA = 1.; gl_Position = uViewProj * vec4(aPos, 1.); }`;
  const WORN_VS = () => `${L.FRAME} ${SKIN}
    out vec3 vP, vN; out vec4 vU; out float vA;
    void main() { bones(); vP = place(restPos()); vN = turn(aNor); vU = aCoat; vA = aWt.w; gl_Position = uViewProj * vec4(vP, 1.); }`;
  /* How far from the torn edge, m: tongues and frays, longest at the end of a strip. */
  const TORN = `
    float torn(vec4 U) {
      float id = floor(U.z / 8.), far = id > 0. ? smoothstep(.12, .45, U.y) : 1.;
      float tongue = vnoise(vec3(U.x * 30., U.y * 5. + id * 7., id * 3.)), nick = vnoise(vec3(U.x * 18., U.y * 26., id * 5.)), fray = vnoise(vec3(U.x * 170., U.y * 70., id));
      float amp = id > 0. ? mix(.004, .11, far * far) : .095; if (id > 0. && mod(U.z, 8.) > 2.5) return U.w;
      return U.w - amp * tongue * tongue * (id > 0. ? 1. : step(U.w, .049)) - (id > 0. ? .022 * smoothstep(.45, .8, nick) : 0.) - .005 * fray + (id > 0. ? .002 : .022);
    }
  `;
  const CLOTH_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT} ${TORN}
    uniform float uSoft;
    in vec3 vP, vN; in vec4 vU; in float vA; out vec4 o;
    void main() {
      clipMirror(vP);
      float left = torn(vU), a = clamp(left / max(fwidth(left), 1e-5) + .5, 0., 1.);
      if (a < (uSoft > .5 ? .1 : .5)) discard;
      vec3 V = normalize(uCam.xyz - vP), N = normalize(vN); float inner = 0.;
      if (dot(N, V) < 0.) { N = -N; inner = 1.; }
      float id = floor(vU.z / 8.); int kind = int(mod(vU.z, 8.) + .5);
      vec3 rest = vec3(vU.x + id * 3.7, vU.y, id * 1.3);
      float weave = vnoise(rest * vec3(520., 130., 1.)) * .5 + vnoise(rest * vec3(130., 520., 1.)) * .5, dirt = vnoise(rest * vec3(11., 9., 1.)), crease = vnoise(rest * vec3(46., 7., 1.) + 2. * vnoise(rest * 9.));
      vec3 albedo = vec3(.031, .0275, .0275); float rough = .62, gloss = .35, bump = .8;
      if (kind == 1) { albedo = vec3(.028, .0112, .0102); }
      else if (kind == 2) { albedo = vec3(.066, .053, .041); }
      else if (kind == 3) { albedo = vec3(.020, .0125, .0090); rough = .36; gloss = 1.; bump = .15; }
      else if (kind == 4) { albedo = vec3(.050, .046, .040); rough = .30; gloss = 6.; bump = 0.; }
      else if (kind == 5) { albedo = vec3(.019, .0162, .0160); bump = 1.; }
      // the sash is wound, so it wrinkles along; everything else creases down its length
      vec3 side = normalize(cross(N, vec3(0., 1., 0.)) + 1e-4);
      if (kind == 1 && id < .5) { float along = vnoise(vec3(vU.x * 11., vU.y * 95. + 9. * vnoise(vec3(vU.x * 14., 0., 5.)), 2.)); N = normalize(N + vec3(0., (along - .5) * .9, 0.)); crease = along; }
      else N = normalize(N + side * (crease - .5) * bump);
      if (kind != 4) albedo *= (.60 + .8 * weave) * (.55 + .9 * dirt) * (1. - .4 * inner);
      float deep = (.55 + .8 * smoothstep(.25, .75, crease)) * capOpen(vP, N) * (.4 + .6 * vA);
      if (kind == 3 || kind == 4) deep = capOpen(vP, N);
      if (id > 0.) deep *= mix(.35, 1., smoothstep(.015, .09, vU.y)); // shade under the sash
      if (kind == 5) deep *= mix(.45, 1., smoothstep(.0, .16, left));
      vec3 c = albedo * (ambient(N) + vec3(.20, .155, .135) * max(dot(N, V), 0.)) * deep + uMoonCol.rgb * moonShadow(vP, N) * deep * (albedo * max(dot(N, uMoonDir.xyz), 0.) + min(ggx(N, V, uMoonDir.xyz, rough, .03), 1.) * gloss * .3);
      float thin = 1. - smoothstep(0., .02, left);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(vP, Ld), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.), back = max(dot(-V, Ld), 0.), soft = clamp((nl + .1) / 1.1, 0., 1.);
        if (i < 2) c += uKeyCol[i] * lit * deep * (albedo * soft * soft * 1.05 + min(ggx(N, V, Ld, rough, .03), .5) * gloss * .22);
        c += uKeyCol[i] * edge * clamp(nl + .4, 0., 1.) * (.3 + back) * lit * .022;
        if (id > 0.) c += uKeyCol[i] * albedo * (.05 + .5 * thin) * back * (.4 + 1.2 * weave) * (i == 2 ? 1. : .35); // light through the worn cloth
      }
      for (int i = 0; i < lampCount(); i++) { vec3 Lp; vec3 E = lampAt(i, vP, Lp); c += E * deep * (albedo * clamp((dot(N, Lp) + .1) / 1.1, 0., 1.) * .40 + min(ggx(N, V, Lp, rough, .03), 1.) * gloss * .15); }
      if (kind < 3 || kind == 5) c *= mix(1., vnoise(vec3(rest.x * 700., vU.y * 60., id)) > .5 ? 1.7 : .45, 1. - smoothstep(0., .006, left)); // frayed threads
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, a);
    }`;
  const CLOTH_DEPTH_FS = () => `${L.NOISE} ${TORN} in vec3 vP, vN; in vec4 vU; in float vA; void main() { if (torn(vU) < 0.) discard; }`;

  /* Teeth, claws, tongue, eyes. */
  const BIT_VS = () => `${L.FRAME} ${SKIN}
    uniform float uClaw; // how much of a finger claw is drawn in; aFlow.xyz reaches from the point back to its root
    out vec3 vP, vN, vRest; out float vKind; out vec3 vT;
    void main() {
      bones();
      vec3 p = place(aPos + aFlow.xyz * uClaw); vP = p; vN = turn(aNor); vRest = aPos; vKind = aBone.w; vT = aCoat.xyz;
      gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const BIT_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT}
    in vec3 vP, vN, vRest, vT; in float vKind; out vec4 o;
    void main() {
      clipMirror(vP);
      vec3 N = normalize(vN), V = normalize(uCam.xyz - vP); int k = int(vKind + .5); float t = vT.x;
      if (k == 6) { // the eye: an amber iris that glows a little, streaked, dark at its rim, in the shade of the lid above; a pupil; a wet glint
        vec2 q = vT.yz * 2. - 1.; float a = t * 3.14159, soft = fwidth(a) + .01, spin = atan(q.y, q.x);
        float streak = vnoise(vec3(cos(spin), sin(spin), 0.) * 7. + vec3(0., 0., a * 2.)) * .6 + vnoise(vec3(cos(spin), sin(spin), 0.) * 17. + vec3(0., 0., a * 3.)) * .4;
        vec3 c = mix(vec3(1., .46, .06), vec3(.80, .20, .012), smoothstep(.20, .58, a)) * (.45 + 1.1 * streak) * (1. - .85 * smoothstep(.52, .66, a));
        c *= mix(.30, 1., smoothstep(.42, -.10, q.y)) * 1.5 * (1. - smoothstep(.66 - soft, .66 + soft, a));
        c = mix(c, vec3(.004), 1. - smoothstep(.19 - soft, .19 + soft, length(q * vec2(1.22, .92))));
        c += vec3(.030, .014, .010) * smoothstep(.64, .70, a);
        for (int i = 0; i < 2; i++) c += uKeyCol[i] * pow(max(dot(reflect(-V, N), normalize(uKeyDir[i] + V * .4)), 0.), 220.) * 1.6;
        c += vec3(1.3, 1.3, 1.3) * pow(max(dot(reflect(-V, N), normalize(uMoonDir.xyz + vec3(0., .6, 0.))), 0.), 160.);
        o = vec4(c, 1.); return;
      }
      vec3 albedo; float rough, f0, ao = 1.;
      if (k == 4) { albedo = mix(vec3(.16, .085, .042), vec3(.50, .41, .27), smoothstep(.05, .75, t)) * (.7 + .5 * vnoise(vRest * 400.)); rough = .20; f0 = .045; ao = .45 + .55 * t; }
      else if (k == 5) { albedo = mix(vec3(.040, .028, .020), vec3(.010, .008, .008), t) * (.7 + .6 * vnoise(vRest * vec3(500., 60., 500.))); rough = .2; f0 = .045; }
      else { vec3 q = vRest * 620.; float bud = vnoise(q), spot = vnoise(vRest * 90.); albedo = mix(vec3(.125, .040, .037), vec3(.105, .050, .046), spot) * (.55 + .7 * bud) * (1. - .55 * exp(-pow((vT.y - .5) * 9., 2.))); rough = .42; f0 = .035; ao = .06 + .80 * smoothstep(.20, .85, t); N = normalize(N + (vec3(bud, vnoise(q + 31.), vnoise(q + 67.)) - .5) * .5); }
      vec3 c = albedo * (ambient(N) + vec3(.11, .085, .075) * max(dot(N, V), 0.)) * ao + uMoonCol.rgb * moonShadow(vP, N) * (albedo * max(dot(N, uMoonDir.xyz), 0.) + min(ggx(N, V, uMoonDir.xyz, rough, f0), 1.));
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
      bone: bytes(m.bone), wt: bytes(m.wt), coat: bytes(m.coat), flow: Float32Array.from(new Int8Array(bytes(m.flow).buffer), (v) => v / 127), tone: m.tone ? bytes(m.tone) : null,
      uv: m.uv ? new Uint16Array(bytes(m.uv).buffer) : null, idx: new (m.big ? Uint32Array : Uint16Array)(bytes(m.idx).buffer) };
  }
  /* Two meshes as one. */
  function joined(a, b) {
    const o = {}, both = (x, y) => { const z = new x.constructor(x.length + y.length); z.set(x); z.set(y, x.length); return z; }; for (const k of ['pos', 'nor', 'bone', 'wt', 'coat', 'flow']) o[k] = both(a[k], b[k]);
    const from = a.pos.length / 3; o.uv = null; o.idx = new (from + b.pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(a.idx.length + b.idx.length); o.idx.set(a.idx); o.idx.set(b.idx.map((i) => i + from), a.idx.length); return o;
  }
  let data = null; // unpacked once: it outlives a lost context
  const attribs = (gl, m) => [
    { loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone, type: gl.UNSIGNED_BYTE }, { loc: 3, size: 4, data: m.wt, type: gl.UNSIGNED_BYTE, normalized: true },
    { loc: 4, size: 4, data: m.coat, type: gl.UNSIGNED_BYTE, normalized: true }, { loc: 5, size: 4, data: m.flow },
  ];

  let seed = 1;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  /* Two coats, planted on the body where tools/wolf_coat.js says: a dense short one that lies along him and hides
   * the hide, and long wet locks over it; and the same two for the head, of finer hair, as light as its place says.
   * One row of numbers a lock; the card draws the same strip for each. */
  const LOCK = 0.20; // the longest lock, m, as in tools/wolf_coat.js
  const COATS = { short: { count: 26000, seg: 2, seed: 5501 }, long: { count: 11500, seg: 5, seed: 911 }, face: { count: 26000, seg: 2, seed: 71, head: true }, ruff: { count: 5000, seg: 5, seed: 3313, head: true } };
  function plant(m, which) {
    const long = which === 'long' || which === 'ruff', { count, seg, head } = COATS[which]; seed = COATS[which].seed;
    const names = rig.bones.map((b) => b.name), tris = m.idx.length / 3, weight = new Float32Array(tris), V = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]];
    let total = 0;
    for (let t = 0; t < tris; t++) {
      const a = m.idx[t * 3], b = m.idx[t * 3 + 1], c = m.idx[t * 3 + 2], mean = (k) => (m.coat[a * 4 + k] + m.coat[b * 4 + k] + m.coat[c * 4 + k]) / 765;
      const thick = long ? mean(1) * (0.45 + 0.55 * mean(2) * LOCK / 0.1) : head ? smooth(0.001, 0.006, mean(0) * 0.064) * Math.min(1.6, 0.010 / Math.max(0.004, mean(0) * 0.064)) : Math.min(1, (mean(0) * 0.064) / 0.016) ** 2; // the shorter the hair of the face, the denser
      if (thick < 0.02) continue;
      const p = V(m.pos, a), q = V(m.pos, b), r = V(m.pos, c);
      total += weight[t] = len(cross(sub(q, p), sub(r, p))) * 0.5 * thick;
    }
    const roots = []; let acc = 0, next = 0.5 * total / count;
    for (let t = 0; t < tris; t++) for (acc += weight[t]; next < acc; next += total / count) { let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } roots.push([t, u, v]); }
    for (let i = roots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), r = roots[i]; roots[i] = roots[j]; roots[j] = r; } // any first part of the list is an even share
    const n = Math.min(roots.length, count), o = { n, seg, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), bone: new Uint8Array(n * 4), wt: new Uint8Array(n * 4), shape: new Float32Array(n * 4), flow: new Float32Array(n * 4), look: new Float32Array(n * 4) };
    for (let r = 0; r < n; r++) {
      const [t, u, v] = roots[r], w = 1 - u - v, a = m.idx[t * 3], b = m.idx[t * 3 + 1], c = m.idx[t * 3 + 2], near = w > u && w > v ? a : u > v ? b : c;
      const on = (arr, size, k) => w * arr[a * size + k] + u * arr[b * size + k] + v * arr[c * size + k], kind = names[m.bone[near * 4]].replace(/[LR]$/, '');
      const root = [on(m.pos, 3, 0), on(m.pos, 3, 1), on(m.pos, 3, 2)], nor = norm([on(m.nor, 3, 0), on(m.nor, 3, 1), on(m.nor, 3, 2)]);
      // the locks of one patch lean to its middle and share a turn: wet fur gathers in points
      const size = (long ? 0.050 : 0.022) * (head ? 0.55 : 1), cell = root.map((x) => Math.floor(x / size)), odd = (k) => frac(Math.sin(cell[0] * 127.1 + cell[1] * 311.7 + cell[2] * 74.7 + k * 19.19) * 43758.5453);
      const full = on(m.coat, 4, 2) / 255 * LOCK, close = on(m.coat, 4, 0) / 255 * 0.064;
      const length = long ? full * (0.60 + 0.40 * rnd()) * (0.70 + 0.6 * odd(5)) : (head ? close * 1.5 : 0.027) * (0.7 + 0.6 * rnd());
      const astray = head && !long ? 0.4 : 1; // on the face it lies close and even
      const lie = norm([0, 1, 2].map((k) => on(m.flow, 4, k) + (rnd() - 0.5) * 0.16 + ((odd(k) - 0.5) * (long ? 0.45 : 0.35) + ((cell[k] + 0.5) * size - root[k]) * Math.min(16, 0.9 / length)) * astray));
      const half = long ? (0.0032 + 0.0036 * rnd()) * (0.55 + 4.5 * length) * (head ? 0.70 : 1) : (head ? 0.0008 + 0.060 * length : 0.0056) * (0.75 + 0.5 * rnd());
      // the mane is nearly black, the limbs browner, in patches; the head as its place says
      const dark = { neck: 0.05 + 0.45 * smooth(0.055, 0.11, Math.abs(root[0])), chest: 0.10, clav: 0.35, spine: 0.15 }[kind], tint = head ? clamp(on(m.tone, 1, 0) / 255 * 2 + (odd(7) - 0.5) * 0.30 + (rnd() - 0.5) * 0.35, 0, 2) : clamp((dark === undefined ? 0.80 : dark + 0.45 * smooth(0.10, 0.26, Math.abs(root[0]))) + (odd(7) - 0.5) * 0.35 + (rnd() - 0.5) * 0.25, 0, 1);
      o.pos.set(root, r * 3); o.nor.set(nor, r * 3);
      for (let k = 0; k < 4; k++) { o.bone[r * 4 + k] = m.bone[near * 4 + k]; o.wt[r * 4 + k] = m.wt[near * 4 + k]; }
      o.shape.set([length, on(m.coat, 4, 3) / 255, half, 0.65 * odd(6) + 0.35 * rnd()], r * 4); o.flow.set([lie[0], lie[1], lie[2], m.flow[near * 4 + 3]], r * 4);
      o.look.set([Math.floor(rnd() * 8) / 8, tint, (rnd() - 0.5) * (long ? 0.5 : 0.2), long ? 1 : 0], r * 4);
    }
    return o;
  }
  /* A picture of hair, made once: eight long wet clumps above, eight short tufts below, 64 dots wide each, root at
   * the top. Red is where hair is, green how light each hair is, blue a number of its own for its shine. */
  function hairPicture() {
    const W = 512, H = 512, CELL = 64, ROW = 256, px = new Uint8Array(W * H * 4), cover = new Float32Array(W * H), tone = new Float32Array(W * H).fill(0.3), own = new Float32Array(W * H).fill(0.5);
    seed = 77;
    for (let row = 0; row < 2; row++) for (let cell = 0; cell < 8; cell++) {
      const long = row === 0, ends = long ? 1 + (cell % 2) : 4, many = long ? 40 : 26, points = []; // where its hairs gather at the end, and how far down
      for (let i = 0; i < ends; i++) points.push([((i + 0.5) / ends) * 0.62 + 0.19 + (rnd() - 0.5) * 0.12, i === 0 && long ? 1 : (long ? 0.68 : 0.55) + (long ? 0.32 : 0.45) * rnd()]);
      for (let h = 0; h < many; h++) {
        const from = 0.10 + 0.80 * rnd(), to = points[Math.min(points.length - 1, Math.floor(from * points.length))], stray = rnd() < 0.12;
        const end = stray ? clamp(from + (rnd() - 0.5) * 0.4, 0.08, 0.92) : to[0] + (rnd() - 0.5) * 0.09, reach = to[1] * (stray ? 0.45 + 0.35 * rnd() : 0.66 + 0.34 * Math.sqrt(rnd()));
        const light = 0.18 + 0.82 * Math.pow(rnd(), 1.3), wide = (long ? 1.7 : 1.5) * (0.7 + 0.7 * rnd()), wave = rnd() * 6.3, id = rnd();
        for (let y = 0; y < reach * ROW; y++) {
          const u = y / (reach * ROW), x = (lerp(from, end, smooth(0, 1.05, u)) + Math.sin(u * 4 + wave) * 0.012) * CELL, half = wide * Math.pow(1 - u, 0.5) + 0.25;
          for (let i = Math.max(1, Math.floor(x - half - 1)); i <= Math.min(CELL - 2, Math.ceil(x + half + 1)); i++) {
            const d = Math.abs(i + 0.5 - x), c = clamp(half + 0.5 - d, 0, 1); if (c <= 0) continue;
            const at = (row * ROW + y) * W + cell * CELL + i;
            cover[at] = Math.max(cover[at], c * (long && u > 0.9 ? 0.9 : 1)); tone[at] = lerp(tone[at], light * (1 - 0.4 * (d / half) ** 2), c); own[at] = lerp(own[at], id, c);
          }
        }
      }
    }
    for (let i = 0; i < W * H; i++) { px[i * 4] = cover[i] * 255; px[i * 4 + 1] = clamp(tone[i], 0, 1) * 255; px[i * 4 + 2] = own[i] * 255; px[i * 4 + 3] = 255; }
    return { size: W, px };
  }

  // ---- What is left of his clothes --------------------------------------------------------------------
  /* Three things. The rest of a pair of breeches, skin-tight, torn off above the knee: the body's own surface a few
   * millimetres out, so it can neither puff nor gape, and he is decent whatever he does. A belt with a dull red
   * sash wound under it, made on his hips and carried by the same bones. And long narrow torn strips that hang from
   * it by their weight: two rails of points each, moved on the processor, lying on the body where it is in their way.
   * Angles go round him: 0 his back, a quarter turn his right, half a turn his front. */
  const GREY = 0, RED = 1, PALE = 2, HIDE = 3, METAL = 4, BREECH = 5;
  /* angle, width, length, what of, layer (the upper ones lie over the lower) */
  const STRIPS = [
    [0.00, 0.18, 0.46, GREY, 0], [0.62, 0.17, 0.40, GREY, 0], [-0.62, 0.17, 0.44, GREY, 0], [1.25, 0.16, 0.42, GREY, 0], [-1.25, 0.16, 0.37, GREY, 0], [1.85, 0.14, 0.44, GREY, 0], [-1.85, 0.15, 0.40, GREY, 0],
    [2.40, 0.13, 0.42, GREY, 0], [-2.40, 0.13, 0.43, GREY, 0], [3.14, 0.20, 0.55, GREY, 0],
    [0.30, 0.09, 0.57, GREY, 1], [-0.32, 0.08, 0.36, PALE, 1], [-0.90, 0.10, 0.54, GREY, 1], [0.88, 0.09, 0.36, RED, 1], [1.95, 0.13, 0.43, RED, 1], [2.36, 0.15, 0.50, RED, 1], [2.94, 0.065, 0.31, PALE, 2],
    [-2.44, 0.075, 0.58, RED, 1], [-2.72, 0.050, 0.40, GREY, 2], [-1.95, 0.09, 0.57, GREY, 1], [-3.08, 0.036, 0.25, HIDE, 2],
  ];
  const SN = 8, SR = SN * 2 - 1, SC = 5; // points down a rail; rows and columns of a strip as it is drawn
  const HEM = 0.56; // how far down the thigh the breeches reach before they are torn
  /* Where the belt lies on the bind pose: its height round him, square to the spine, which leans there. */
  const beltY = (x, z) => 1.070 + x * 0.06 + (z - rig.J.pelvis[2]) * 0.60;
  /* How far under the belt's middle the sash ends: deeper over his right hip. */
  const sashLow = (a) => 0.100 + 0.050 * Math.exp(-((wrap(a - 2.1) / 0.75) ** 2)) + 0.012 * Math.sin(a * 2 + 1);
  /* How far a point of the bind pose is inside the breeches, in metres from their torn hem and from the belt. */
  function inBreech(p, kind, side) {
    const top = beltY(p[0], p[2]) + 0.01 - p[1];
    if (kind === 'pelvis' || kind === 'spine') return Math.min(top, 0.2);
    if (kind !== 'thigh') return -1;
    const h = rig.J['hip' + side], k = sub(rig.J['knee' + side], h), l2 = dot(k, k);
    return Math.min(top, (HEM - dot(sub(p, h), k) / l2) * Math.sqrt(l2));
  }
  /* Under the cloth no locks grow, and the hide lies a little deeper. */
  function press(m) {
    const names = rig.bones.map((b) => b.name);
    for (let i = 0; i < m.pos.length / 3; i++) {
      const bone = names[m.bone[i * 4]], e = inBreech([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], bone.replace(/[LR]$/, ''), bone.slice(-1));
      if (e <= -0.01) continue;
      m.coat[i * 4] = 0; if (e > 0.03) m.coat[i * 4 + 1] = 0; // at the torn hem the locks come out over it
      for (let k = 0; k < 3; k++) m.pos[i * 3 + k] -= m.nor[i * 3 + k] * 0.0025 * smooth(0.01, 0.04, e);
    }
  }
  /* The surface of his hips at an angle round him and a height d above the belt's middle, out by `off`; and which bones carry it. */
  const HIP = [0, 0.14];
  function hipsOf(m) {
    const names = rig.bones.map((b) => b.name), AT = 31, cells = Array.from({ length: 12 * AT }, () => []); // sorted by height and by angle, so that only what lies near is looked at
    const rowOf = (d) => Math.floor((d + 0.34) / 0.035), colOf = (a) => Math.floor(frac(a / (Math.PI * 2)) * AT) % AT;
    for (let i = 0; i < m.pos.length / 3; i++) {
      if (!/^(pelvis|spine|thigh[LR])$/.test(names[m.bone[i * 4]])) continue;
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], d = y - beltY(x, z); if (d < -0.34 || d > 0.07) continue;
      const a = Math.atan2(x - HIP[0], z - HIP[1]); cells[rowOf(d) * AT + colOf(a)].push([a, d, Math.hypot(x - HIP[0], z - HIP[1]), i]);
    }
    return (a, d, off) => {
      let sum = 0, r = 0, n = [0, 0, 0]; const share = {};
      for (let from = d; sum < 0.5 && from < 0.05; from += 0.01) for (let row = Math.max(0, rowOf(from) - 1); row <= Math.min(11, rowOf(from) + 1); row++) for (let col = -1; col <= 1; col++) for (const v of cells[row * AT + (colOf(a) + col + AT) % AT]) { // between the legs there is nothing: there it goes on as it was above
        const dd = v[1] - from; if (dd > 0.035 || dd < -0.035) continue;
        const da = wrap(v[0] - a), vr = v[2], i = v[3]; if (da > 0.2 || da < -0.2) continue;
        const w = Math.exp(-da * da / 0.0045 - dd * dd / 0.00018); sum += w; r += vr * w;
        for (let k = 0; k < 3; k++) { n[k] += m.nor[i * 3 + k] * w; const b = m.bone[i * 4 + k]; share[b] = (share[b] || 0) + w * m.wt[i * 4 + k]; }
      }
      r = r / sum; n = norm(n);
      const x = HIP[0] + Math.sin(a) * r, z = HIP[1] + Math.cos(a) * r, best = Object.entries(share).sort((p, q) => q[1] - p[1]).slice(0, 3), all = best.reduce((s, b) => s + b[1], 0);
      while (best.length < 3) best.push([best[0][0], 0]);
      return { p: add([x, beltY(x, z) + d, z], mul(n, off || 0)), n, r, bone: best.map((b) => +b[0]), wt: best.map((b) => b[1] / all) };
    };
  }
  const heldAt = (h) => { let p = [0, 0, 0]; for (let k = 0; k < 3; k++) { const b = rig.bones[h.bone[k]]; p = add(p, mul(add(qrot(b.skin, h.p), b.t), h.wt[k])); } return p; };

  /* Breeches, sash, belt, buckle and knot as one skinned mesh. coat holds: metres across and down, what it is made of, metres to the torn edge. */
  function garment(m, hips) {
    const o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], idx: [] }, names = rig.bones.map((b) => b.name);
    const put = (p, n, bone, wt, u) => { o.pos.push(...p); o.nor.push(...n); o.bone.push(...bone, 0); o.wt.push(...wt.map((w) => Math.round(w * 255)), 255); o.coat.push(...u); o.flow.push(0, -1, 0, 0); return o.pos.length / 3 - 1; };
    // the breeches: the triangles of the body that they cover
    const at = new Int32Array(m.pos.length / 3).fill(-1), edge = new Float32Array(at.length);
    for (let i = 0; i < at.length; i++) { const b = names[m.bone[i * 4]]; edge[i] = inBreech([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], b.replace(/[LR]$/, ''), b.slice(-1)); }
    for (let t = 0; t < m.idx.length; t += 3) {
      const tri = [m.idx[t], m.idx[t + 1], m.idx[t + 2]]; if (Math.max(...tri.map((i) => edge[i])) < -0.05 || Math.min(...tri.map((i) => edge[i])) < -0.4) continue;
      for (const i of tri) {
        if (at[i] < 0) {
          const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], side = p[0] < 0 ? -1 : 1;
          at[i] = put(add(p, mul(n, 0.0085 - 0.0045 * smooth(0.10, 0.0, Math.max(edge[i], 0)))), n, [m.bone[i * 4], m.bone[i * 4 + 1], m.bone[i * 4 + 2]], [m.wt[i * 4] / 255, m.wt[i * 4 + 1] / 255, m.wt[i * 4 + 2] / 255],
            [Math.atan2(p[0] - side * 0.12, p[2] - 0.2) * 0.1 + side, -p[1], BREECH, edge[i]]);
          o.wt[at[i] * 4 + 3] = m.wt[i * 4 + 3];
        }
        o.idx.push(at[i]);
      }
    }
    /* A band round him: rows of [height, how far out], given for each angle. */
    const band = (cols, rows, kind, row, torn) => {
      const first = o.pos.length / 3, grid = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
        const a = (c / cols) * Math.PI * 2, [d, off] = row(r / (rows - 1), a), h = hips(a, d, off); grid.push(h.p);
        put(h.p, h.n, h.bone, h.wt, [a * 0.19, -d, kind, torn ? Math.min(0.03, (1 - r / (rows - 1)) * 0.10) : 0.05]);
      }
      const g = (r, c) => grid[clamp(r, 0, rows - 1) * (cols + 1) + ((c + cols) % cols)];
      for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) {
        const i = first + r * (cols + 1) + c, was = [o.nor[i * 3], o.nor[i * 3 + 1], o.nor[i * 3 + 2]]; let n = norm(cross(sub(g(r, c + 1), g(r, c - 1)), sub(g(r + 1, c), g(r - 1, c)))); if (dot(n, was) < 0) n = mul(n, -1);
        for (let k = 0; k < 3; k++) o.nor[i * 3 + k] = n[k];
        if (r < rows - 1 && c < cols) o.idx.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2);
      }
    };
    // what is left of a wrap over them, torn off high on the thigh, longer behind and at his right
    band(64, 14, GREY, (v, a) => {
      const top = 0.030 - sashLow(a), low = 0.215 + 0.035 * Math.cos(a) + 0.030 * Math.cos(a - 1.4) + 0.012 * Math.sin(a * 5 + 1);
      return [top - v * (low + top), 0.008 + (0.001 + 0.008 * v) * (1 + Math.sin(a * 15 + 2.2 * Math.sin(a * 3) + v * 1.5))];
    }, true);
    // the sash: wound three times, a little askew, deeper over his right hip; each turn lies over the next
    band(72, 13, RED, (v, a) => {
      const turn = v * 2.4 + 0.45 * Math.sin(a + 0.6), roll = Math.pow(Math.abs(Math.sin(turn * Math.PI)), 0.7);
      return [0.012 - v * (sashLow(a) + 0.012), 0.009 + smooth(0, 0.3, v) * (0.006 + 0.009 * roll) + 0.002 * Math.sin(a * 11 + v * 9)];
    }, true);
    const across = [1, 0.93, 0.76, -0.76, -0.93, -1], thick = [0.009, 0.0155, 0.0170, 0.0170, 0.0155, 0.009];
    band(72, 6, HIDE, (v, a) => [0.022 * across[Math.round(v * 5)] + 0.004 * Math.sin(a + 2), thick[Math.round(v * 5)] + 0.001 * Math.sin(a * 5)], false);
    /* Something small put on the belt: a ball or a ring of points in the belt's own directions. */
    const blob = (a, d, off, kind, nu, nv, shape) => {
      const h = hips(a, d, off), e = hips(a + 0.08, d, off), across = norm(sub(e.p, h.p)), up = norm(cross(h.n, across)), first = o.pos.length / 3, sign = up[1] < 0 ? -1 : 1, pts = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = shape((i / nu) * Math.PI * 2, j / nv); pts.push(add(add(add(h.p, mul(across, s[0])), mul(up, s[1] * sign)), mul(h.n, s[2]))); }
      const g = (i, j) => pts[((i + nu) % nu) * (nv + 1) + clamp(j, 0, nv)];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const s = shape((i / nu) * Math.PI * 2, j / nv), out = norm(add(add(mul(across, s[3]), mul(up, s[4] * sign)), mul(h.n, s[5])));
        const v = put(g(i, j), out, h.bone, h.wt, [i * 0.004, j * 0.004, kind, 0.05]); if (i < nu && j < nv) o.idx.push(v, v + nv + 1, v + 1, v + 1, v + nv + 1, v + nv + 2);
      }
      return first;
    };
    blob(3.02, 0, 0.026, METAL, 28, 8, (u, v) => { const q = v * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u), k = Math.pow(cu ** 4 + su ** 4, -0.25), t = 0.0036; return [cu * k * 0.027 + cu * Math.cos(q) * t, su * k * 0.026 + su * Math.cos(q) * t, Math.sin(q) * t, cu * Math.cos(q), su * Math.cos(q), Math.sin(q)]; });
    blob(3.05, 0, 0.026, METAL, 8, 6, (u, v) => [(v - 0.45) * 0.050, Math.cos(u) * 0.0026, Math.sin(u) * 0.0026 + 0.002, 0, Math.cos(u), Math.sin(u)]);
    blob(-2.53, -0.040, 0.020, RED, 14, 9, (u, v) => { const q = v * Math.PI, b = 1 + 0.16 * Math.sin(u * 3 + q * 4), x = Math.sin(q) * Math.cos(u), y = Math.cos(q), z = Math.sin(q) * Math.sin(u); return [x * 0.026 * b, y * 0.031 * b, z * 0.020 * b, x, y, z]; });
    return { pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), bone: Uint8Array.from(o.bone), wt: Uint8Array.from(o.wt), coat: Float32Array.from(o.coat), flow: Float32Array.from(o.flow), idx: Uint32Array.from(o.idx) };
  }

  /* How far the body reaches out from each bone the cloth can lie on: by angle round the bone and by length along it. */
  const HA = 20, HL = 12;
  function measureHulls(m) {
    return ['pelvis', 'spine', 'thighL', 'thighR', 'shinL', 'shinR'].map((name) => {
      const id = rig.index[name], b = rig.bones[id], back = [-b.q[0], -b.q[1], -b.q[2], b.q[3]], pts = []; let lo = 9, hi = -9;
      for (let i = 0; i < m.pos.length / 3; i++) {
        let w = 0; for (let k = 0; k < 3; k++) if (m.bone[i * 4 + k] === id) w += m.wt[i * 4 + k] / 255;
        if (w < (name === 'pelvis' ? 0.15 : 0.4)) continue; // the hip bone's reaches down to where only the legs' swelling fills it
        const v = qrot(back, sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], b.head)); if (w >= 0.4) pts.push(v); lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]);
      }
      const R = new Float32Array(HA * HL);
      for (const v of pts) {
        const a = ((Math.atan2(v[0], v[2]) / (Math.PI * 2) + 1) % 1) * HA, y = ((v[1] - lo) / (hi - lo)) * (HL - 1), r = Math.hypot(v[0], v[2]);
        for (const i of [Math.floor(a), Math.floor(a) + 1]) for (const j of [Math.floor(y), Math.floor(y) + 1]) if (j < HL) { const c = j * HA + (i % HA); R[c] = Math.max(R[c], r); }
      }
      for (let pass = 0; pass < HA; pass++) for (let c = 0; c < HA * HL; c++) if (!R[c]) { const j = Math.floor(c / HA), i = c % HA, l = R[j * HA + ((i + HA - 1) % HA)], r = R[j * HA + ((i + 1) % HA)]; R[c] = l && r ? (l + r) / 2 : Math.max(l, r); }
      return { bone: b, R, rest: R.slice(), most: name === 'pelvis' ? 0.34 : Math.max(...R), lo, hi, m: new Float32Array(9), o: [0, 0, 0] }; // most: no point of it reaches further out
    });
  }

  /* Lays one point of `arr` on a bone's surface if it is inside it; `laid` is how far it was moved. */
  const laid = [0, 0, 0];
  function layOn(u, arr, o, thick) {
    const M = u.m, x = arr[o] - u.o[0], y = arr[o + 1] - u.o[1], z = arr[o + 2] - u.o[2], ly = M[3] * x + M[4] * y + M[5] * z; if (ly < u.lo || ly > u.hi) return false;
    const lx = M[0] * x + M[1] * y + M[2] * z, lz = M[6] * x + M[7] * y + M[8] * z, r = Math.sqrt(lx * lx + lz * lz); if (r > u.most + thick || r < 1e-4) return false;
    const fa = (Math.atan2(lx, lz) / (Math.PI * 2) + 1) * HA, fy = ((ly - u.lo) / (u.hi - u.lo)) * (HL - 1), a0 = Math.floor(fa), y0 = Math.min(HL - 2, Math.floor(fy)), ta = fa - a0, ty = fy - y0, c0 = a0 % HA, c1 = (a0 + 1) % HA, T = u.R;
    const need = (T[y0 * HA + c0] * (1 - ta) + T[y0 * HA + c1] * ta) * (1 - ty) + (T[(y0 + 1) * HA + c0] * (1 - ta) + T[(y0 + 1) * HA + c1] * ta) * ty + thick;
    if (r >= need) return false;
    const g = (need - r) / r, nx = lx * g, nz = lz * g;
    for (let c = 0; c < 3; c++) { laid[c] = M[c] * nx + M[6 + c] * nz; arr[o + c] += laid[c]; }
    return true;
  }
  /* Behind, where thigh and hip meet, the body swells when a leg is drawn up: some of its points there, and what they
   * add to the hip bone's surface now. Moved as the card moves them. */
  function softPoints(m) {
    const names = rig.bones.map((b) => b.name), all = [];
    for (let i = 0; i < m.pos.length / 3; i++) {
      if (m.nor[i * 3 + 2] < 0.25) continue;
      let hip = 0, leg = 0; for (let k = 0; k < 3; k++) { const n = names[m.bone[i * 4 + k]], w = m.wt[i * 4 + k] / 255; if (n === 'pelvis') hip += w; else if (/^thigh/.test(n)) leg += w; }
      if (hip > 0.08 && leg > 0.08) all.push({ p: [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], bone: [0, 1, 2].map((k) => m.bone[i * 4 + k] * 8), wt: [0, 1, 2].map((k) => m.wt[i * 4 + k] / 255) });
    }
    const every = Math.max(1, all.length / 360); return all.filter((_, i) => Math.floor(i / every) !== Math.floor((i - 1) / every));
  }
  const dq = new Float32Array(8);
  function swell(C) {
    const u = C.hulls[0], M = u.m, B = boneData; u.R.set(u.rest);
    for (const s of C.soft) {
      const a = s.bone[0]; dq.fill(0);
      for (let k = 0; k < 3; k++) { const b = s.bone[k], w = s.wt[k] * (B[a] * B[b] + B[a + 1] * B[b + 1] + B[a + 2] * B[b + 2] + B[a + 3] * B[b + 3] < 0 ? -1 : 1); for (let i = 0; i < 8; i++) dq[i] += B[b + i] * w; }
      const l = Math.hypot(dq[0], dq[1], dq[2], dq[3]); for (let i = 0; i < 8; i++) dq[i] /= l;
      const q = [dq[0], dq[1], dq[2], dq[3]], d = [dq[4], dq[5], dq[6]], p = add(qrot(q, s.p), mul(add(sub(mul(d, q[3]), mul(q, dq[7])), cross(q, d)), 2));
      const x = p[0] - u.o[0], y = p[1] - u.o[1], z = p[2] - u.o[2], ly = M[3] * x + M[4] * y + M[5] * z, fy = ((ly - u.lo) / (u.hi - u.lo)) * (HL - 1); if (fy < 0 || fy > HL - 1) continue;
      const lx = M[0] * x + M[1] * y + M[2] * z, lz = M[6] * x + M[7] * y + M[8] * z, r = Math.min(0.30, Math.sqrt(lx * lx + lz * lz)), a0 = Math.floor((Math.atan2(lx, lz) / (Math.PI * 2) + 1) * HA), y0 = Math.floor(fy);
      for (let j = y0; j <= Math.min(HL - 1, y0 + 1); j++) for (let i = a0; i <= a0 + 1; i++) { const c = j * HA + (i % HA), out = Math.min(r, u.rest[c] ? u.rest[c] + 0.05 : 0.17); if (u.R[c] < out) u.R[c] = out; }
    }
  }

  let cloth = null;
  function makeCloth(m, hips) {
    const n = STRIPS.length, u = new Float32Array(n * SR * SC * 4), idx = [];
    const strips = STRIPS.map(([a, width, length, kind, layer], s) => {
      const d = 0.022 - sashLow(a), off = 0.009 + 0.004 * layer, r = hips(a, d, 0).r, half = Math.min(width / 2 / r, 0.6), hold = [hips(a - half, d, off), hips(a + half, d, off)], under = [hips(a - half, d - 0.04, off), hips(a + half, d - 0.04, off)];
      const lie = under.map((q, i) => norm(sub(q.p, hold[i].p)));
      const fold = new Float32Array(SR * SC), bend = ((s * 7) % 5) / 4 - 0.5; // how far each point stands off the line between the two rails; the upper strips stand clear of the lower
      for (let row = 0; row < SR; row++) for (let c = 0; c < SC; c++) {
        const v = row / (SR - 1), x = c / (SC - 1);
        fold[row * SC + c] = Math.sin(x * Math.PI) * (0.004 + width * 0.11 * smooth(0.05, 0.6, v)) * (1 + 0.5 * Math.sin(v * 5 + s)) + Math.sin(x * Math.PI * 2 + s) * width * 0.05 * bend * v + layer * 0.013 * smooth(0, 0.4, v);
        const taper = 1 - smooth(0.45, 1.05, v) * (0.35 + 0.35 * frac(s * 0.618)); // the tatters narrow downward
        u.set([(x - 0.5) * width, v * length, kind + 8 * (s + 1), Math.min(Math.min(x, 1 - x) * width - (width / 2) * (1 - taper), (1 - v) * length)], ((s * SR + row) * SC + c) * 4);
        if (row < SR - 1 && c < SC - 1) { const i = (s * SR + row) * SC + c; idx.push(i, i + SC, i + 1, i + 1, i + SC, i + SC + 1); }
      }
      return { hold, lie, width, seg: length / (SN - 1), thick: off + 0.002, layer, fold };
    });
    return { strips, p: new Float32Array(n * 2 * SN * 3), q: new Float32Array(n * 2 * SN * 3), pos: new Float32Array(n * SR * SC * 3), nor: new Float32Array(n * SR * SC * 3), u, idx: Uint16Array.from(idx), hulls: measureHulls(m), soft: softPoints(m), at: null, v: [0, 0, 0], h: 1 / 60 };
  }
  function stepCloth(dt) {
    const C = cloth, P = C.p, Q = C.q, at = carry('pelvis', rig.J.pelvis), n = C.strips.length;
    for (const h of C.hulls) {
      const b = h.bone, turn = qmul(b.skin, b.q), x = qrot(turn, [1, 0, 0]), y = qrot(turn, [0, 1, 0]), z = qrot(turn, [0, 0, 1]); h.o = b.at; h.m.set([...x, ...y, ...z]);
    }
    swell(C);
    // they go with his hips; the wind of his way and his starts and stops pull at them
    let wind = [0, 0, 0];
    if (C.at && !clothFresh) {
      const go = sub(at, C.at), t = Math.max(dt, 1e-3), v = mul(go, 1 / t), far = len(go) > 0.9;
      for (let i = 0; i < P.length; i++) { P[i] += go[i % 3]; Q[i] += go[i % 3]; }
      if (!far && dt > 0) { const fast = len(v), force = sub(mul(v, -(0.30 + 0.055 * fast)), mul(sub(v, C.v), 0.30 / t)), l = len(force); wind = mul(force, Math.min(1, 24 / (l || 1))); }
      C.v = far ? [0, 0, 0] : v;
    }
    C.at = at;
    const pelvis = rig.bones[rig.index.pelvis], tops = [], lies = [], winds = [];
    for (const s of C.strips) for (let e = 0; e < 2; e++) {
      tops.push(heldAt(s.hold[e])); lies.push(qrot(pelvis.skin, s.lie[e]));
      // what presses a strip against him is mostly borne by him: it stays on that side of him and is not driven through between his legs
      const out = qrot(pelvis.skin, s.hold[e].n), flat = Math.hypot(out[0], out[2]) || 1, into = Math.min(0, (wind[0] * out[0] + wind[2] * out[2]) / flat) * 0.8;
      winds.push([wind[0] - into * out[0] / flat, wind[1], wind[2] - into * out[2] / flat]);
    }
    if (clothFresh) C.strips.forEach((s, k) => { for (let e = 0; e < 2; e++) for (let i = 0; i < SN; i++) { const o = ((k * 2 + e) * SN + i) * 3, p = add(add(tops[k * 2 + e], mul(lies[k * 2 + e], s.seg * Math.min(i, 2))), [0, -s.seg * Math.max(0, i - 2), 0]); P.set(p, o); Q.set(p, o); } });
    const steps = clothFresh ? 90 : dt > 0 ? clamp(Math.ceil(dt * 60 - 0.05), 1, 3) : 0, h = clothFresh ? 1 / 60 : dt / (steps || 1);
    /* Draws two points to their distance; wa and wb say how much each gives. */
    const tie = (a, b, rest, k, wa, wb) => {
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = ((d - rest) / d) * k;
      P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa; P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb;
    };
    for (let step = 0; step < steps; step++) {
      const keep = Math.pow(0.93, h * 60) * (h / C.h), hh = h * h; C.h = h;
      for (let k = 0; k < n * 2; k++) for (let i = 0; i < SN; i++) {
        const o = (k * SN + i) * 3;
        if (!i) { for (let c = 0; c < 3; c++) Q[o + c] = P[o + c] = tops[k][c]; continue; }
        const flap = Math.sin(state.t * 2.3 + k * 1.7 + i * 0.4) * (0.35 + 0.10 * len(wind)), a0 = winds[k][0] + flap * 0.6, a1 = winds[k][1] * 0.6 - 9.8, a2 = winds[k][2] + flap * 0.4;
        let x = P[o]; P[o] += (x - Q[o]) * keep + a0 * hh; Q[o] = x;
        x = P[o + 1]; P[o + 1] += (x - Q[o + 1]) * keep + a1 * hh; Q[o + 1] = x;
        x = P[o + 2]; P[o + 2] += (x - Q[o + 2]) * keep + a2 * hh; Q[o + 2] = x;
      }
      for (let round = 0; round < 3; round++) for (let k = 0; k < n; k++) {
        const s = C.strips[k], L = k * 2 * SN * 3, R = L + SN * 3;
        for (let e = 0; e < 2; e++) { // tucked in: it leaves the belt the way the belt lies
          const o = (e ? R : L) + 3, t = tops[k * 2 + e], w = lies[k * 2 + e]; for (let c = 0; c < 3; c++) P[o + c] += (t[c] + w[c] * s.seg - P[o + c]) * 0.30;
        }
        for (let i = 1; i < SN; i++) {
          const a = L + i * 3, b = R + i * 3, first = i === 1 ? 0 : 0.5, wide = s.width * (1 - 0.18 * (i / (SN - 1)));
          tie(a - 3, a, s.seg, 1, first, 1 - first); tie(b - 3, b, s.seg, 1, first, 1 - first); tie(a, b, wide, 0.6, 0.5, 0.5);
          const slant = Math.sqrt(s.seg * s.seg + wide * wide); tie(a - 3, b, slant, 0.12, first, 1 - first); tie(b - 3, a, slant, 0.12, first, 1 - first);
          if (i > 1) { const f = i === 2 ? 0 : 0.5; tie(a - 6, a, s.seg * 2, 0.06, f, 1 - f); tie(b - 6, b, s.seg * 2, 0.06, f, 1 - f); }
        }
        for (let i = 1; i < SN; i++) for (let e = 0; e < 2; e++) {
          const o = (e ? R : L) + i * 3;
          for (const u of C.hulls) {
            if (!layOn(u, P, o, s.thick)) continue;
            for (let c = 0; c < 3; c++) { Q[o + c] += laid[c]; Q[o + c] += (P[o + c] - Q[o + c]) * 0.10; } // it is laid there, not thrown off, and wet cloth sticks
          }
          if (P[o + 1] < 0.02) P[o + 1] = 0.02;
        }
      }
    }
    if (steps || clothFresh) drawnStrips(at);
    clothFresh = false;
  }
  /* The strips as they are drawn: finer than they are moved, a soft fold down each. */
  const rowL = new Float32Array(SR * 3), rowR = new Float32Array(SR * 3), rowN = new Float32Array(SR * 3);
  function drawnStrips(hip) {
    const C = cloth, P = C.p, X = C.pos, N = C.nor, L = rowL, R = rowR, W = rowN, SW = SC * 3;
    const fine = (from, out) => {
      for (let r = 0; r < SR; r++) {
        const i = r >> 1, b = from + i * 3, a = i > 0 ? b - 3 : b, c = i < SN - 1 ? b + 3 : b, d = i < SN - 2 ? b + 6 : c;
        for (let k = 0; k < 3; k++) out[r * 3 + k] = r & 1 ? (9 * (P[b + k] + P[c + k]) - P[a + k] - P[d + k]) / 16 : P[b + k];
      }
    };
    /* The normal between two directions, written to `to`. */
    const square = (ax, ay, az, bx, by, bz, to, o, flip) => {
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = flip / (Math.sqrt(x * x + y * y + z * z) || 1); to[o] = x * l; to[o + 1] = y * l; to[o + 2] = z * l;
    };
    C.strips.forEach((s, k) => {
      const base = k * SR * SW; fine(k * 2 * SN * 3, L); fine((k * 2 + 1) * SN * 3, R); let out = 0;
      for (let r = 0; r < SR; r++) {
        const o = r * 3, u = r > 0 ? o - 3 : o, d = r < SR - 1 ? o + 3 : o;
        square(R[o] - L[o], R[o + 1] - L[o + 1], R[o + 2] - L[o + 2], L[d] + R[d] - L[u] - R[u], L[d + 1] + R[d + 1] - L[u + 1] - R[u + 1], L[d + 2] + R[d + 2] - L[u + 2] - R[u + 2], W, o, 1);
        out += W[o] * (L[o] - hip[0]) + W[o + 1] * (L[o + 1] - hip[1]) + W[o + 2] * (L[o + 2] - hip[2]);
      }
      const flip = out < 0 ? -1 : 1;
      for (let r = 0; r < SR; r++) for (let c = 0; c < SC; c++) {
        const x = c / (SC - 1), fold = s.fold[r * SC + c] * flip, o = base + r * SW + c * 3;
        for (let i = 0; i < 3; i++) { const a = L[r * 3 + i]; X[o + i] = a + (R[r * 3 + i] - a) * x + W[r * 3 + i] * fold; }
        if (r && c && c < SC - 1) { layOn(C.hulls[0], X, o, s.thick); layOn(C.hulls[2], X, o, s.thick); layOn(C.hulls[3], X, o, s.thick); } // hips and thighs are round between its two edges
      }
      for (let r = 0; r < SR; r++) for (let c = 0; c < SC; c++) {
        const o = base + r * SW + c * 3, a = c < SC - 1 ? o + 3 : o, b = c > 0 ? o - 3 : o, d = r < SR - 1 ? o + SW : o, u = r > 0 ? o - SW : o;
        square(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2], X[d] - X[u], X[d + 1] - X[u + 1], X[d + 2] - X[u + 2], N, o, flip);
      }
    });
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
  /* A point of the coarse body where it is now, and which way it faces. */
  function skinned(i) {
    const m = data.coarse, v = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], n = [m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]], b = rig.bones[m.bone[i * 4]];
    return { p: add(qrot(b.skin, v), b.t), n: qrot(b.skin, n) };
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
      const pick = Math.floor(rnd() * count), s = skinned(pick);
      if (s.n[1] < 0.62 || puffs.length >= AIR_MAX) continue;
      puffs.push({ kind: 1, p: add(s.p, mul(s.n, 0.02)), v: [0, 0.12, 0], age: 0, life: 0.07 + 0.08 * rnd(), seed: rnd() });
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
      const near = unpack(LOOK.wolfMesh.near), head = unpack(LOOK.wolfMesh.head), coarse = joined(unpack(LOOK.wolfMesh.coarse), unpack(LOOK.wolfMesh.headFar));
      capR = measureCaps([near, head]);
      press(near); press(coarse);
      data = { near, head, coarse, coats: { short: plant(near, 'short'), long: plant(near, 'long'), face: plant(head, 'face'), ruff: plant(head, 'ruff') }, hair: hairPicture(), bits: unpack(LOOK.wolfMesh.bits), bitsFar: unpack(LOOK.wolfMesh.bitsFar) };
      // the baked pictures, decoded once; they are inside the script, so that the page opens from disk
      const maps = LOOK.wolfMesh.maps, face = LOOK.wolfMesh.headMaps;
      if (maps && face && typeof Image !== 'undefined') data.pictures = [maps.normal, maps.detail, face.normal, face.detail, face.colour].map((src, k) => { const i = new Image(); i.src = src; return { i, size: k < 2 ? maps.size : face.size }; });
      const hips = hipsOf(near); data.worn = garment(near, hips); data.wornFar = garment(coarse, hips); cloth = makeCloth(near, hips);
    }
    const d = data, mesh = (m, more) => G.mesh({ attribs: attribs(gl, m).concat(more || []), index: m.idx });
    const prog = (name, vs, fs) => G.program(name, vs, fs);
    /* A coat: one strip of a few steps, drawn once for each lock. */
    const coat = (c) => {
      const strip = new Float32Array((c.seg + 1) * 4); for (let i = 0; i <= c.seg; i++) strip.set([i / c.seg, -1, i / c.seg, 1], i * 4);
      const each = (loc, size, data, bytes, unit) => ({ loc, size, data, divisor: 1, type: bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, normalized: !!unit });
      return G.mesh({ attribs: [{ loc: 7, size: 2, data: strip }, each(0, 3, c.pos), each(1, 3, c.nor), each(2, 4, c.bone, true), each(3, 4, c.wt, true, true), each(4, 4, c.shape), each(5, 4, c.flow), each(6, 4, c.look)] });
    };
    const worn = (m) => G.mesh({ attribs: attribs(gl, m).map((a) => (a.loc === 4 ? { loc: 4, size: 4, data: m.coat } : a)), index: m.idx });
    const hair = G.texture(d.hair.size, d.hair.size, gl.RGBA8, { mips: true });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, d.hair.size, d.hair.size, gl.RGBA, gl.UNSIGNED_BYTE, d.hair.px); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); // smaller, and neighbouring clumps run together
    const mapped = (m) => mesh(m, m.uv ? [{ loc: 6, size: 2, data: m.uv, type: gl.UNSIGNED_SHORT, normalized: true }] : []);
    card = { hair, coats: Object.fromEntries(Object.entries(d.coats).map(([k, c]) => [k, coat(c)])),
      near: mapped(d.near), head: mapped(d.head), coarse: mesh(d.coarse), bits: mesh(d.bits), bitsFar: mesh(d.bitsFar), maps: null,
      strips: G.mesh({ attribs: [{ loc: 0, size: 3, data: cloth.pos, dynamic: true }, { loc: 1, size: 3, data: cloth.nor, dynamic: true }, { loc: 2, size: 4, data: cloth.u }], index: cloth.idx }), worn: worn(d.worn), wornFar: worn(d.wornFar),
      body: prog('wolf body', BODY_VS(), BODY_FS(false)), face: prog('wolf head', BODY_VS(), BODY_FS(true)), bodyDepth: prog('wolf body depth', BODY_VS(), L.DEPTH_FS),
      strand: prog('wolf locks', LOCK_VS(), LOCK_FS()),
      strip: prog('wolf strips', STRIP_VS(), CLOTH_FS()), stripDepth: prog('wolf strips depth', STRIP_VS(), CLOTH_DEPTH_FS()), dress: prog('wolf cloth', WORN_VS(), CLOTH_FS()), dressDepth: prog('wolf cloth depth', WORN_VS(), CLOTH_DEPTH_FS()),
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
    if (p.u.uLag) gl.uniform4fv(p.u.uLag, lagData);
    if (p.u.uCap) gl.uniform4fv(p.u.uCap, capData);
    if (p.u.uKeyDir) { gl.uniform3fv(p.u.uKeyDir, keyData.dir); gl.uniform3fv(p.u.uKeyCol, keyData.col); }
    return p;
  }
  /* The baked pictures go to the card as soon as the browser has decoded them; until then the mesh's own normals serve. */
  function mapsReady() {
    if (card.maps || !data.pictures || !data.pictures.every(({ i }) => i.complete && i.naturalWidth)) return !!card.maps;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    card.maps = data.pictures.map(({ i: img, size }) => {
      const t = card.G.texture(size, size, gl.RGBA8, { mips: true });
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    });
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    return true;
  }
  function draw(pass, frame) {
    const scene = pass === 'scene', shadow = pass === 'shadow', q = frame.quality;
    const share = q.name === 'low' ? 0.35 : q.name === 'mid' ? 0.7 : 1;
    if (scene) drawContact();
    if (pass === 'shadow') { // once a picture, before anything is drawn with them
      keyLights(frame.camera, LOOK.street.lamps, frame.dt);
      card.strips.update(0, cloth.pos); card.strips.update(1, cloth.nor);
    }
    const mapped = scene && mapsReady();
    // the near body and the near head, each with its pictures; away from the eye one coarse mesh, where the fur is only a thicker hide
    for (const [p, m, first] of scene ? [[card.body, card.near, 0], [card.face, card.head, 2]] : [[shadow ? card.bodyDepth : card.body, card.coarse, 0]]) {
      const b = use(p); gl.uniform1f(b.u.uInflate, scene ? 0 : 0.6); gl.uniform1f(b.u.uOffset, 0);
      if (!shadow) {
        if (mapped) for (let k = 0; k < (first ? 3 : 2); k++) card.G.bind(3 + k, card.maps[first + k]);
        gl.uniform1i(b.u.uNormalMap, 3); gl.uniform1i(b.u.uDetailMap, 4); if (b.u.uColourMap) gl.uniform1i(b.u.uColourMap, 5); gl.uniform1f(b.u.uMapped, mapped ? 1 : 0);
      }
      m.draw();
    }
    gl.disable(gl.CULL_FACE);
    const b = use(shadow ? card.bitDepth : card.bit); gl.uniform1f(b.u.uClaw, 0.3 * smooth(0, 1, state.upright)); (scene ? card.bits : card.bitsFar).draw();
    // frayed cloth and hair have soft edges where the picture is drawn with several samples
    const soft = scene && q.samples > 0;
    if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    for (const [p, m] of [[shadow ? card.stripDepth : card.strip, card.strips], [shadow ? card.dressDepth : card.dress, scene ? card.worn : card.wornFar]]) { use(p); if (p.u.uSoft) gl.uniform1f(p.u.uSoft, soft ? 1 : 0); m.draw(); }
    if (shadow) { gl.enable(gl.CULL_FACE); return; }
    const h = use(card.strand); card.G.bind(3, card.hair); gl.uniform1i(h.u.uHair, 3); gl.uniform1f(h.u.uSoft, soft ? 1 : 0);
    // the locks are shuffled, so the first of them are an even share; fewer are drawn wider. In the mirror the long ones do
    for (const [name, part] of scene ? [['short', share], ['face', share], ['long', Math.sqrt(share)], ['ruff', Math.sqrt(share)]] : [['long', 0.35], ['ruff', 0.35]]) {
      gl.uniform1f(h.u.uWide, 1 / Math.sqrt(part)); card.coats[name].draw(Math.floor(data.coats[name].n * part), gl.TRIANGLE_STRIP);
    }
    gl.enable(gl.CULL_FACE);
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
    headPitch = 0; turnRate = 0; runK = 0; pant = 0; thrust = push = pushV = 0; lagData.fill(0); lagV.fill(0); foc = [x, 0.73, z]; clothFresh = true;
    for (const l of limbs) { l.at = home(l); l.t = 1; l.miss = 0; }
    // stood a little unevenly, as something alive does
    limbs[0].at = world(-0.42, 0, 0.69); limbs[1].at = world(0.37, 0, 0.56); limbs[2].at = world(-0.27, 0, -0.45); limbs[3].at = world(0.23, 0, -0.29);
    state.hold = !!composed; state.comp = composed ? 1 : 0; state.went = false; puffs.length = 0;
    if (composed) {
      state.head = STANCE.head; headPitch = STANCE.pitch; pant = 0.55; state.t = 1.1;
      limbs[0].at = world(-0.43, 0, 0.82); limbs[1].at = world(0.40, 0, 0.81); limbs[2].at = world(-0.30, 0, -0.62); limbs[3].at = world(0.12, 0, -0.38);
    }
    if (rig) { pose(); placeCaps(); stepCloth(0); }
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
    foc = [state.x, lerp(0.73, 0.90, smooth(0, 1, up)), state.z];
    if (rig) { pose(); placeCaps(); trail(dt); stepCloth(dt); stepAir(dt); }
  }
  /* The fur of each bone is held back by the wind of its own way and swings after it, late: a spring to each. */
  const lagData = new Float32Array(32 * 4), lagV = new Float32Array(32 * 3), lagAt = new Float32Array(32 * 3);
  function trail(dt) {
    const h = Math.min(dt, 1 / 30); if (h <= 0) return;
    rig.bones.forEach((b, i) => {
      const at = carry(b.name, b.tail); let v = [0, 1, 2].map((k) => (at[k] - lagAt[i * 3 + k]) / dt); const fast = len(v);
      if (fast > 40) v = [0, 0, 0]; // he has just been put somewhere
      for (let k = 0; k < 3; k++) {
        const s = i * 3 + k, want = (-v[k] * 1.15) / Math.max(12, fast);
        lagV[s] += ((want - lagData[i * 4 + k]) * 190 - lagV[s] * 9) * h; lagData[i * 4 + k] += lagV[s] * h; lagAt[s] = at[k];
      }
    });
  }
  const focus = () => foc.slice();

  /* For tools/wolf_clay.js, which draws him without a card: the meshes and where the bones are now. */
  const inside = () => ({ near: data.near, head: data.head, coarse: data.coarse, bits: data.bits, rig, boneData, breath: state.breath || 0, claw: 0.3 * smooth(0, 1, state.upright),
    square() { state.head = 0; headPitch = 0; pose(); placeCaps(); } }); // looking straight ahead, for measuring
  LOOK.wolf = { state, init, place, update, draw, drawAir, focus, inside };
})(window);
