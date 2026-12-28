/* The hero as a man: Tom, 1.80 m, about thirty-five, strong from work, tired. LOOK.man has the same calls as LOOK.wolf
 * (see LOOK.md): init, place, update, draw, drawAir, focus, state, and pace for the camera. The body, its pictures and
 * where every hair lies come from js/man_mesh.js (tools/man_bake.js). He walks on planted feet: the heel comes down
 * first, the foot rolls over the ball, the pelvis rides over the standing leg and the arms go against the legs. */
(function (root) {
  'use strict';
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2, frac = (x) => x - Math.floor(x);
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1)), mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // ---- Turning (quaternions x, y, z, w) ---------------------------------------------------------------
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const all = (...q) => q.reduce(qmul), qrot = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
  const turn = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; }, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const between = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, q = a.map((v, i) => lerp(v, b[i] * s, t)), l = Math.hypot(...q); return q.map((v) => v / l); };
  function basis(dir, ref) { // the turn that lays a bone's y along dir with its z toward ref
    const y = norm(dir), z = norm(sub(ref, mul(y, dot(ref, y)))), x = cross(y, z), m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], tr = m00 + m11 + m22; let s;
    if (tr > 0) { s = Math.sqrt(tr + 1) * 2; return [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
    if (m00 > m11 && m00 > m22) { s = Math.sqrt(1 + m00 - m11 - m22) * 2; return [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
    if (m11 > m22) { s = Math.sqrt(1 + m11 - m00 - m22) * 2; return [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
    s = Math.sqrt(1 + m22 - m00 - m11) * 2; return [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
  }

  // ---- The skeleton -----------------------------------------------------------------------------------
  let rig = null; const boneData = new Float32Array(32 * 8), SIDES = [['R', 1], ['L', -1]];
  function makeRig(d) { const by = {}; d.bones.forEach((b, i) => { by[b.n] = { i, a: b.a, b: b.b, q: basis(sub(b.b, b.a), b.z), long: len(sub(b.b, b.a)), skin: [0, 0, 0, 1], t: [0, 0, 0] }; }); return by; }
  /* Puts a bone's start at `head`, turned by q from how he is modelled. */
  function set(name, head, q) { const b = rig[name], t = sub(head, qrot(q, b.a)), d = qmul([t[0], t[1], t[2], 0], q), o = b.i * 8; b.skin = q; b.t = t; for (let k = 0; k < 4; k++) { boneData[o + k] = q[k]; boneData[o + 4 + k] = d[k] / 2; } return q; }
  const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
  const lay = (name, head, dir, ref) => { const c = rig[name].q; return set(name, head, qmul(basis(dir, ref), [-c[0], -c[1], -c[2], c[3]])); };
  const carry = (name, p) => add(qrot(rig[name].skin, p), rig[name].t);
  function joint(a, c, l1, l2, pole) { // the knee between hip a and ankle c
    const d = sub(c, a), D0 = len(d), D = clamp(D0, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), u = mul(d, 1 / (D0 || 1)), p = norm(sub(pole, mul(u, dot(pole, u)))), e = (l1 * l1 - l2 * l2 + D * D) / (2 * D);
    return [add(add(a, mul(u, e)), mul(p, Math.sqrt(Math.max(0, l1 * l1 - e * e)))), add(a, mul(u, D))];
  }

  // ---- What he is doing -------------------------------------------------------------------------------
  /* m/s and m/s2, the man's of the game (sandbox/js/config.js, forty units to the metre: walk 70, run 215, accel 320, brake 420). */
  const PACE = { walk: 1.75, run: 5.375, force: 8, stop: 10.5 };
  const state = { x: 0, z: 0, heading: 0, speed: 0, upright: 1, phase: 0, t: 0, head: 0, breath: 0 };
  let foc = [0, 1.2, 0], turnRate = 0, pitch = 0, runK = 0, walkK = 0, pant = 0, lean = 0, blink = 0, blinkDue = 2, gaze = [0, 0], jitter = [0, 0], gazeDue = 1, look = 0, tilt = 0, aim = [0, -0.08], aimDue = 0, aimAge = 0, rub = 0, rubFor = 0, rubDue = 9, hook = 1;
  /* A foot: where it stands (the ground under the ankle), how far it is through the air (1 on the ground), where it left. */
  const feet = SIDES.map(([s, e], i) => ({ s, e, i, at: [0, 0], yaw: 0, on: true, u: 1, from: [0, 0, 0], fromPitch: 0, fromYaw: 0, ankle: [0, 0.1, 0], pitch: 0 }));
  const ANKLE = 0.100, HEEL = [0, -0.100, 0.062], BALL = [0.012, -0.072, -0.144]; // from the ankle, the foot flat
  const fwd = (h) => [Math.sin(h), 0, -Math.cos(h)], right = (h) => [Math.cos(h), 0, Math.sin(h)], yawQ = (h) => turn(Y, -h);
  const spot = (r, f) => [state.x + Math.cos(state.heading) * r + Math.sin(state.heading) * f, state.z + Math.sin(state.heading) * r - Math.cos(state.heading) * f];
  const stand = (l) => spot(l.e * (l.i ? 0.182 : 0.168), l.i ? 0.060 : -0.045), beat = () => (state.speed < 0.02 ? 0.9 : clamp(0.83 * Math.pow(state.speed, 0.41), 0.55, 1.75)), duty = () => lerp(0.62, 0.36, runK);
  function pivot(l, at, yaw, p) { // where the ankle is when the foot stands at `at` and is pitched by p: over the heel (toes up) or over the ball
    const q = qmul(yawQ(yaw), turn(X, p)), o = p > 0 ? HEEL : [BALL[0] * l.e, BALL[1], BALL[2]], flat = add([at[0], ANKLE, at[1]], qrot(yawQ(yaw), o)); return sub(flat, qrot(q, o));
  }
  let cadence = 0.9, sunk = 0, sinkDt = 0; // steps by twos a second; how far his hips have sunk so that both legs reach the ground
  function stepFeet(dt) {
    const moving = state.speed > 0.12 || Math.abs(turnRate) > 0.9, d = duty(), calm = beat(); cadence = calm > cadence ? calm : cadence + (calm - cadence) * (1 - Math.exp(-2.2 * dt)); // it quickens at once and calms slowly: he brakes in short quick steps
    let far = 0; for (const l of feet) if (l.on) far = Math.max(far, Math.hypot(l.at[0] - state.x, l.at[1] - state.z)); const reach = lerp(0.58, 0.70, runK), f = cadence * (1 + 3.5 * smooth(reach, reach + 0.22, far)), stride = state.speed / cadence; if (moving) state.phase = frac(state.phase + f * dt); /* a leg left too far behind hurries */ const off = add(mul(fwd(state.heading), 1), [0, 0, 0]);
    for (const l of feet) {
      const ph = frac(state.phase + (l.i ? 0.5 : 0)), swing = moving && ph > d, home = stand(l);
      if (l.on && swing && l.u >= 1) { l.on = false; l.u = 0; l.from = l.ankle.slice(); l.fromPitch = l.pitch; l.fromYaw = l.yaw; l.quick = 0; }
      if (l.on && !moving && Math.hypot(home[0] - l.at[0], home[1] - l.at[1]) + 0.12 * Math.abs(wrap(state.heading + l.e * 0.13 - l.yaw - 0.13 * l.e)) > 0.045 && feet[1 - l.i].on) { l.on = false; l.u = 0; l.from = l.ankle.slice(); l.fromPitch = l.pitch; l.fromYaw = l.yaw; l.quick = 1; } // standing, he sets his feet right one by one
      if (!l.on) {
        l.u = l.quick ? Math.min(1, l.u + dt / 0.36) : swing ? Math.max(l.u, Math.min(1, (ph - d) / (1 - d))) : 1; const left = (1 - l.u) * (1 - d) / f, ahead = l.quick ? 0 : state.speed * left + stride * d * lerp(0.41, 0.36, runK), track = l.quick ? null : spot(l.e * lerp(0.095, 0.060, runK) * lerp(1.2, 1, walkK), 0);
        const want = l.quick ? home : [track[0] + off[0] * ahead, track[1] + off[2] * ahead], k = l.u > 0.9 ? 0 : 1 - Math.exp(-30 * dt); if (l.u <= dt * 8) l.at = want; else l.at = [lerp(l.at[0], want[0], k), lerp(l.at[1], want[1], k)]; l.yaw = lerp(l.fromYaw, l.fromYaw + wrap(state.heading - l.fromYaw), smooth(0, 0.8, l.u));
        const land = l.quick ? 0 : lerp(0.34, 0.16, runK) * walkK, to = pivot(l, l.at, l.yaw, land), u = l.u, ease = lerp(u, smooth(0, 1, u), 0.45), high = l.quick ? 0.05 : lerp(0.045, 0.23, runK) * Math.max(0.5, walkK); l.pitch = u < 0.55 ? lerp(l.fromPitch, -0.15 - 0.45 * runK, smooth(0, 0.55, u)) : lerp(-0.15 - 0.45 * runK, land, smooth(0.55, 0.96, u));
        const c = mix(l.from, to, ease); c[1] = lerp(l.from[1], to[1], smooth(0, 1, u)) + high * Math.sin(Math.PI * Math.pow(u, lerp(0.75, 0.72, runK))); l.ankle = c; if (l.u >= 1) { l.on = true; l.pitch = land; l.landed = land; }
      } else {
        const s = moving ? clamp(ph / d, 0, 1) : 0.4; l.pitch = moving ? (l.landed || 0) * (1 - smooth(0, 0.16, s)) - lerp(0.86, 0.98, runK) * walkK * Math.pow(smooth(lerp(0.52, 0.42, runK), 1.06, s), 1.25) : l.pitch * Math.exp(-9 * dt); l.ankle = pivot(l, l.at, l.yaw, l.pitch);
      }
    }
  }
  function pose() {
    const h = state.heading, t = state.t, p = state.phase * Math.PI * 2, go = walkK, r = runK, d = duty(), F = fwd(h), R = right(h), breath = Math.sin(t * lerp(1.45, 4.4, pant)) * lerp(0.6, 1, pant); state.breath = breath;
    // the weight: over the standing leg when he walks, over one hip and slowly shifting when he stands
    const mid = (d / 2) * Math.PI * 2, over = Math.cos(p - mid), idle = 1 - go, rest = Math.tanh(3.2 * Math.sin(t * 0.19 + 0.9)) + 0.12 * Math.sin(t * 0.53), side = go * lerp(0.020, 0.008, r) * over + idle * 0.036 * rest, bob = go * (1 - r) * 0.022 * Math.cos((p - mid) * 2) - go * r * 0.026 * Math.cos((p - mid) * 2);
    let high = rig.pelvis.a[1] - lerp(0.012, 0.050, go) - 0.060 * r + bob + 0.003 * breath * idle; const base = [state.x + R[0] * side + F[0] * lean * 0.02, 0, state.z + R[2] * side + F[2] * lean * 0.02];
    const twist = go * lerp(0.10, 0.16, r) * Math.cos(p - 0.2), drop = go * lerp(0.045, 0.05, r) * over + idle * 0.052 * rest, fore = lerp(0.045, 0.055, go) + 0.17 * r + lean * 0.12; // the leg that swings lets its hip down
    // the pelvis sinks until both legs reach the ground
    const qp = all(yawQ(h + twist), turn(Z, drop), turn(X, -fore * 0.35)), hipAt = (l) => add([base[0], high, base[2]], qrot(qp, sub(rig['thigh' + l.s].a, rig.pelvis.a))), most = (l) => rig['thigh' + l.s].long + rig['shin' + l.s].long - 0.004;
    const free = high; high -= sunk; for (const l of feet) if (l.on && l.pitch <= 0) { const hip = hipAt(l); while (l.pitch > -1.10 && len(sub(l.ankle, hip)) > most(l)) { l.pitch -= 0.03; l.ankle = pivot(l, l.at, l.yaw, l.pitch); } } // first the heel rises
    high = free; const loose = (l) => !l.on && l.u < 0.72; for (let n = 0; n < 3; n++) for (const l of feet) { if (loose(l)) continue; const v = sub(l.ankle, hipAt(l)), flat = Math.hypot(v[0], v[2]), m = most(l); if (len(v) > m) high -= Math.max(0, -v[1] - Math.sqrt(Math.max(0.01, m * m - flat * flat))); }
    const need = free - high; sunk = need > sunk ? need : need + (sunk - need) * Math.exp(-9 * sinkDt); high = free - sunk; /* down as far as he must, up again in his own time */ for (const l of feet) if (loose(l)) { const hip = hipAt(l), v = sub(l.ankle, hip), long = len(v), m = most(l) - 0.004; if (long > m) l.ankle = add(hip, mul(v, m / long)); } // a foot in the air is drawn along
    set('pelvis', [base[0], high, base[2]], qp);
    const qc = all(yawQ(h - twist * lerp(0.75, 0.95, r) + look * 0.14), turn(Z, -drop * 0.55), turn(X, -fore - 0.012 * breath * (0.5 + pant))); set('spine', carry('pelvis', rig.spine.a), between(qp, qc, 0.5)); set('chest', carry('spine', rig.chest.a), qc);
    // the head stays level and looks where he looks
    const qh = all(yawQ(h + look), turn(X, tilt + 0.02 * Math.sin(p * 2) * go * 0.5), turn(Z, 0.03 * Math.sin(t * 0.31 + 2) - look * 0.05)); set('neck', carry('chest', rig.neck.a), between(qc, qh, 0.45)); set('head', carry('neck', rig.head.a), qh);
    for (const [s, e] of SIDES) {
      set('lid' + s, carry('head', rig['lid' + s].a), all(qh, turn(X, -0.62 * blink + gaze[1] * 0.5))); set('eye' + s, carry('head', rig['eye' + s].a), all(qh, turn(Y, -gaze[0]), turn(X, gaze[1])));
      // the arms go against the legs, loose when he walks, bent when he runs
      const w = Math.cos(p - 0.35 + (e > 0 ? Math.PI : 0)), sw = go * (lerp(0.36, 0.66, r) * w + lerp(0.02, -0.14, r)) + idle * (0.045 + 0.02 * Math.sin(t * 0.5 + e)), bend = lerp(idle * 0.16 + go * (0.20 + 0.18 * Math.max(0, w)), 1.45 + 0.30 * w, r), out = lerp(0.355, 0.30, r) - 0.01 * breath * idle;
      const raise = all(turn(Y, e * 0.07 * idle), turn(Z, e * (0.02 * breath + 0.05 * r - 0.035 * idle))), qk = qmul(qc, raise); set('clav' + s, carry('chest', rig['clav' + s].a), qk); let qu = all(qk, turn(X, sw), turn(Z, -e * out), turn(Y, -e * 0.10 * r)), qf; const held = [], sh = carry('clav' + s, rig['upper' + s].a), u = norm(sub(rig['upper' + s].b, rig['upper' + s].a)), inward = [e * -0.22, 0, -1], hinge = norm(cross(u, inward)); qf = all(qu, turn(hinge, bend));
      /* Brings the wrist to a spot before his hips: k how far, pole where the elbow points, along and back how the hand lies. */
      const bring = (k, spot_, pole, along, back) => {
        const to = add(rig.pelvis.t, qrot(qp, add(rig.pelvis.a, spot_))), [elbow, wrist] = joint(sh, to, rig['upper' + s].long, rig['fore' + s].long, qrot(qc, pole)), fd = norm(sub(wrist, elbow)), q1 = qmul(basis(sub(elbow, sh), fd), conj(basis(u, inward))), f0 = qrot(q1, norm(sub(rig['fore' + s].b, rig['fore' + s].a))), ax = cross(f0, fd), al = len(ax), q2 = al > 1e-5 ? qmul(turn(mul(ax, 1 / al), Math.atan2(al, dot(f0, fd))), q1) : q1; qu = between(qu, q1, k); qf = between(qf, q2, k);
        const a0 = norm(sub(rig['hand' + s].b, rig['hand' + s].a)), o0 = norm(sub([e, 0, 0], mul(a0, a0[0] * e))); held.push({ k, q: qmul(basis(qrot(qp, along), qrot(qp, back)), conj(basis(a0, o0))) });
      };
      if (e < 0 && hook > 0.001) bring(smooth(0, 1, hook), [-0.176, 0.098 + 0.002 * breath, -0.098], [-0.95, -0.15, 0.50], [0.34, -0.93, -0.08], [-0.52, 0.02, -0.85]); // standing, one thumb is behind the belt
      if (rub > 0.001) { const stroke = Math.sin(t * 7.5) * 0.5 + Math.sin(t * 3.1) * 0.5; bring(smooth(0, 1, rub), e > 0 ? [0.076 + 0.020 * stroke, 0.168 + 0.012 * stroke, -0.232] : [-0.058, 0.132, -0.196], [e * 0.8, -0.55, 0.35], e > 0 ? [-0.95, -0.30, 0.16] : [0.90, -0.42, -0.10], e > 0 ? [-0.10, 0.55, -0.85] : [0, 0.42, -0.90]); } // one hand rubs the cold out of the other, before the belt
      set('upper' + s, sh, qu); set('fore' + s, carry('upper' + s, rig['fore' + s].a), qf);
      let qhnd = all(qf, turn(norm(cross(norm(sub(rig['fore' + s].b, rig['fore' + s].a)), [0, 0, -1])), -0.06 - 0.10 * go * w * (1 - r))); for (const g of held) qhnd = between(qhnd, g.q, g.k); set('hand' + s, carry('fore' + s, rig['hand' + s].a), qhnd);
      const along = norm(sub(rig['hand' + s].b, rig['hand' + s].a)), palm = norm(cross(along, [0, 0, -1])), curl = lerp(0.10 + 0.05 * Math.sin(t * 0.7 + e) + (e > 0 ? 0.16 : -0.10) * rub, 0.75, r); void palm;
      const axis = norm(sub([0, 0, -1], mul(along, dot([0, 0, -1], along)))), q1 = all(qhnd, turn(axis, e * curl)); set('finger' + s, carry('hand' + s, rig['finger' + s].a), q1); set('ends' + s, carry('finger' + s, rig['ends' + s].a), all(q1, turn(axis, e * curl * 1.1)));
    }
    for (const l of feet) {
      const hip = carry('pelvis', rig['thigh' + l.s].a), pole = add(mul(fwd(lerp(h, l.yaw, 0.5)), 1), mul(R, l.e * 0.10)), [knee, ankle] = joint(hip, l.ankle, rig['thigh' + l.s].long, rig['shin' + l.s].long, pole), back = mul(pole, -1);
      lay('thigh' + l.s, hip, sub(knee, hip), back); lay('shin' + l.s, knee, sub(ankle, knee), back); const qy = yawQ(l.yaw), q = qmul(qy, turn(X, l.pitch)); set('foot' + l.s, ankle, q); set('toe' + l.s, carry('foot' + l.s, rig['toe' + l.s].a), l.pitch < 0 ? qmul(qy, turn(X, l.on ? 0 : l.pitch * 0.55)) : q);
    }
  }

  // ---- Light on him ------------------------------------------------------------------------------------
  /* As the wolf is lit (js/wolf.js): the lamps to both sides and a warm light behind him model him, the cold sky lies on
   * what faces up, and his own limbs shade him. A man's skin and linen are far paler than wet fur, so it is less light. */
  const CAPS = [['upperL', 0.062], ['upperR', 0.062], ['foreL', 0.046], ['foreR', 0.046], ['thighL', 0.086], ['thighR', 0.086], ['shinL', 0.066], ['shinR', 0.066], ['pelvis', 0.140], ['spine', 0.140], ['chest', 0.150], ['head', 0.088]];
  const LIT = `
    uniform vec4 uCap[24]; uniform vec3 uKeyDir[3], uKeyCol[3];
    float capShade(vec3 P, vec3 l) {
      float lit = 1.;
      for (int i = 0; i < 12; i++) {
        vec4 A = uCap[i * 2]; vec3 a = A.xyz, ab = uCap[i * 2 + 1].xyz - a, w = P - a; float r = A.w, own = length(w - ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.)), free = smoothstep(r * 1.25, r * 1.8, own);
        if (free <= 0.) continue;
        float b = dot(ab, l), c = dot(ab, ab), d = dot(w, l), e = dot(w, ab), den = c - b * b, s = clamp((e - b * d) / max(den, 1e-4), 0., 1.), t = max(b * s - d, 0.), gap = length(w + l * t - ab * s);
        lit *= 1. - free * (1. - clamp((gap - r * .65) / (r * .5 + t * .22), 0., 1.)) * step(.02, t);
      }
      return lit;
    }
    float capOpen(vec3 P, vec3 N) {
      float open = 1.;
      for (int i = 0; i < 12; i++) {
        vec4 A = uCap[i * 2]; vec3 a = A.xyz, ab = uCap[i * 2 + 1].xyz - a, w = P - a, to = ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.) - w; float r = A.w, d = length(to), free = smoothstep(r * 1.25, r * 1.8, d);
        open *= 1. - free * min(r * r / (d * d + 1e-4), 1.) * clamp(dot(N, to / max(d, 1e-3)) * .8 + .2, 0., 1.) * .85;
      }
      return open;
    }
    /* The bridge of the nose and the two brows throw their own shadows on the face: rods as above. */
    uniform vec4 uFace[6];
    float faceShade(vec3 P, vec3 l) {
      float lit = 1.; if (distance(P, uFace[0].xyz) > .16) return lit;
      for (int i = 0; i < 3; i++) {
        vec4 A = uFace[i * 2]; vec3 a = A.xyz, ab = uFace[i * 2 + 1].xyz - a, w = P - a; float r = A.w, own = length(w - ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.)), free = smoothstep(r * .95, r * 1.35, own);
        float b = dot(ab, l), c = dot(ab, ab), d = dot(w, l), e = dot(w, ab), den = c - b * b, s = clamp((e - b * d) / max(den, 1e-7), 0., 1.), t = max(b * s - d, 0.), gap = length(w + l * t - ab * s);
        lit *= 1. - free * (1. - clamp((gap - r * .50 + t * .16) / (r * .45 + t * .42), 0., 1.)) * smoothstep(0., .004, t);
      }
      return lit;
    }
    vec3 ambient(vec3 N) { float up = N.y * .5 + .5; return uSkyAmb.rgb * (up * up * .70 + .04) + uGndAmb.rgb * (max(-N.y, 0.) * 1.4 + .3); }
  `;
  const keyData = { dir: new Float32Array(9), col: new Float32Array(9) }, capData = new Float32Array(12 * 8);
  function keyLights(cam, lamps, dt) {
    const c = [state.x, 1.35, state.z], eye = cam.eye, V = norm([eye[0] - c[0], 0, eye[2] - c[2]]), R = [V[2], 0, -V[0]], side = [[0, 0, 0, 0], [0, 0, 0, 0]], want = [], sum = [1e-4, 1e-4, 1e-4];
    for (const l of lamps) { const d = sub([l.x, l.y, l.z], c), r2 = dot(d, d), w = clamp(1 - (r2 / (l.radius * l.radius)) ** 2, 0, 1), e = (l.r * w * w) / (r2 + 1), u = norm(d), s = side[dot(u, R) > 0 ? 1 : 0]; for (let k = 0; k < 3; k++) s[k] += u[k] * e; s[3] += e; const g = e / (l.r || 1); sum[0] += l.r * g; sum[1] += l.g * g; sum[2] += l.b * g; }
    const top = Math.max(...sum), warm = sum.map((v) => Math.pow(v / top, 0.62)), by = (e) => warm.map((v) => v * e); // the colour of the lamps that stand there, a little paler, as an eye sees it that has got used to them
    for (let i = 0; i < 2; i++) { const s = side[i], base = norm(add(add(mul(R, i ? 0.86 : -0.84), [0, i ? 0.45 : 0.62, 0]), mul(V, i ? 0.05 : 0.24))), real = s[3] > 0.01 ? norm(s) : base, d = norm(mix(base, [real[0], Math.max(real[1], 0.2), real[2]], 0.35)), e = (i ? 0.06 : 0.80) + clamp(s[3], 0, 1.2) * 0.18; want.push([d, by(e)]); }
    want.push([norm(add(add(mul(V, -0.85), [0, 0.6, 0]), mul(R, 0.62))), by(1.15)]); const k = dt > 0 ? 1 - Math.exp(-3 * dt) : 1;
    want.forEach(([d, col], i) => { for (let j = 0; j < 3; j++) { keyData.dir[i * 3 + j] += (d[j] - keyData.dir[i * 3 + j]) * k; keyData.col[i * 3 + j] += (col[j] - keyData.col[i * 3 + j]) * k; } });
  }
  const FACE = [[[0, 4, 96], [0, -40, 107], 8.5], [[11, 15, 99], [48, 10, 83], 7.5], [[-11, 15, 99], [-48, 10, 83], 7.5]], faceData = new Float32Array(24); // in the head's own millimetres (tools/man_head.js)
  const placeCaps = () => {
    CAPS.forEach(([n, r], i) => { const p = carry(n, rig[n].a), q = carry(n, rig[n].b); capData.set([p[0], p[1], p[2], r, q[0], q[1], q[2], 0], i * 8); });
    const o = LOOK.manMesh.hair.at, at = (v) => carry('head', [o[0] + v[0] / 1000, o[1] + v[1] / 1000, o[2] - v[2] / 1000]); FACE.forEach(([a, b, r], i) => faceData.set([...at(a), r / 1000, ...at(b), 0], i * 8));
  };

  // ---- Shaders ------------------------------------------------------------------------------------------
  const TURN = `
    uniform vec4 uBone[64]; vec4 qr, qd;
    vec3 turn(vec3 v) { return v + 2. * cross(qr.xyz, cross(qr.xyz, v) + qr.w * v); }
    vec3 place(vec3 p) { return turn(p) + 2. * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz)); }
  `;
  const BODY_VS = () => `${L.FRAME} ${TURN}
    uniform vec4 uBox, uSway; // where the numbers start, and how long they are; how the air pulls at the cloth, and his breath
    layout(location=0) in vec4 aPos; layout(location=1) in vec4 aNor; layout(location=2) in vec4 aBone; layout(location=3) in vec4 aWt; layout(location=4) in vec2 aUV;
    out vec3 vP, vN, vRest, vNb, vRx, vRy; out vec2 vUV; flat out int vKind;
    void main() {
      int a = int(aBone.x + .5) * 2, b = int(aBone.y + .5) * 2, c = int(aBone.z + .5) * 2; vec4 r0 = uBone[a];
      float wb = aWt.y * (dot(r0, uBone[b]) < 0. ? -1. : 1.), wc = aWt.z * (dot(r0, uBone[c]) < 0. ? -1. : 1.);
      qr = r0 * aWt.x + uBone[b] * wb + uBone[c] * wc; qd = uBone[a + 1] * aWt.x + uBone[b + 1] * wb + uBone[c + 1] * wc; float l = length(qr); qr /= l; qd /= l;
      vec3 rest = uBox.xyz + aPos.xyz / 65535. * uBox.w; vP = place(rest); vRest = rest; int kind = int(aPos.w + .5); float arm = smoothstep(.22, .30, abs(rest.x)), loose = kind == 1 ? .35 * smoothstep(1.49, 1.54, rest.y) + arm * (.25 + .35 * smoothstep(1.32, 1.20, rest.y)) : kind == 2 ? .30 * smoothstep(.38, .30, rest.y) : 0.; vP += uSway.xyz * loose * (.6 + .4 * sin(rest.y * 40. + rest.x * 25.)); if (kind == 1 || kind == 3 || kind == 5) vP += turn(vec3(0., .25, -1.)) * uSway.w * .0035 * smoothstep(1.08, 1.32, rest.y) * smoothstep(1.52, 1.40, rest.y) * (1. - arm); vNb = aNor.xyz; vN = turn(aNor.xyz); vRx = turn(vec3(1., 0., 0.)); vRy = turn(vec3(0., 1., 0.)); vUV = aUV; vKind = kind;
      gl_Position = uViewProj * vec4(vP, 1.);
    }`;
  /* kind: 0 skin, 1 linen, 2 wool, 3 leather, 4 iron, 5 wood, 6 the eyes (uv: which way of the ball). */
  const BODY_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT}
    uniform sampler2D uNormalMap, uColourMap, uDetailMap; uniform float uMapped, uTexels, uGrey;
    in vec3 vP, vN, vRest, vNb, vRx, vRy; in vec2 vUV; flat in int vKind; out vec4 o;
    vec3 eye(vec3 N, vec3 V) {
      vec2 q = vUV * 2. - 1.; float a = length(q), soft = fwidth(a) + .012, spin = atan(q.y, q.x), streak = vnoise(vec3(cos(spin), sin(spin), 0.) * 9. + a * 2.) * .6 + vnoise(vec3(cos(spin), sin(spin), 0.) * 23.) * .4;
      vec3 white = mix(vec3(.50, .43, .37), vec3(.42, .20, .15), smoothstep(.55, 1., a) * .75 + .25 * smoothstep(.62, .8, vnoise(vec3(q * 9., 1.)))), iris = mix(vec3(.080, .040, .019), vec3(.020, .011, .007), smoothstep(.26, .47, a)) * (.45 + 1.1 * streak);
      vec3 c = mix(iris, white, smoothstep(.485 - soft, .485 + soft, a)); c = mix(vec3(.004), c, smoothstep(.19 - soft, .19 + soft, a));
      float lid = smoothstep(.36, -.10, q.y) * .84 + .16; c *= lid * smoothstep(1.08, .46, a); // in the shade of the lid and at the corners
      vec3 l = ambient(N) + vec3(.045, .036, .032); for (int i = 0; i < 2; i++) l += uKeyCol[i] * clamp(dot(N, normalize(uKeyDir[i])) * .6 + .4, 0., 1.) * (.25 + .75 * faceShade(vP, normalize(uKeyDir[i]))); c *= l; vec3 Rf = reflect(-V, N);
      for (int i = 0; i < 2; i++) { vec3 h = normalize(V + normalize(normalize(uKeyDir[i]) + V * .9)); c += uKeyCol[i] * pow(max(dot(N, h), 0.), 1100.) * (i == 0 ? 1.6 : 5.); } /* small lights, as on any wet ball */ c += uSkyAmb.rgb * .10 * smoothstep(.2, .9, Rf.y) * lid; return c;
    }
    void main() {
      clipMirror(vP);
      vec3 N = dot(vN, vN) > 1e-8 ? normalize(vN) : vec3(0., 1., 0.), Ng = N, V = normalize(uCam.xyz - vP); int k = vKind; vec3 d = vec3(1., .2, .5), albedo = k == 0 ? vec3(.40, .22, .14) : k == 1 ? vec3(.42, .34, .22) : vec3(.05, .036, .026);
      if (k == 6) { vec3 c = eye(N, V); if (uMoonDir.w > .5) c = haze(c, vP); o = vec4(c, 1.); return; }
      if (uMapped > .5) {
        vec3 nb = normalize((dot(vNb, vNb) > 1e-8 ? normalize(vNb) : vec3(0., 1., 0.)) + (texture(uNormalMap, vUV).xyz * 2. - 1.) * 1.05), x = normalize(vRx), y = normalize(vRy - x * dot(vRy, x)); N = normalize(x * nb.x + y * nb.y + cross(x, y) * nb.z);
        d = texture(uDetailMap, vUV).xyz; albedo = texture(uColourMap, vUV).rgb; albedo *= albedo;
      }
      if (uGrey > .5) albedo = vec3(.20); // for pictures of the form alone
      // what is finer than the pictures: threads, wool, the grain of skin and leather; gone where it would flicker
      vec2 m = vUV / uTexels; float wide = length(fwidth(m)), fine = smoothstep(.0011, .00035, wide), grain = 0.;
      if (k == 1) { float near = smoothstep(.00046, .00020, wide); vec2 t = sin(m * 5712.) * .5 + .5; grain = (t.x * t.y - .25) * near + .35 * (vnoise(vec3(m * 420., 1.)) - .5) * fine; albedo *= 1. + grain * .55; }
      else if (k == 2) { grain = (vnoise(vec3(m * vec2(1900., 1100.), 2.)) + sin((m.x + m.y) * 3700.) * .25 - .5) * fine; albedo *= 1. + grain * .8; }
      else if (k == 0) { float a = vnoise(vec3(m * 1050., 3.)), b = vnoise(vec3(m * 2100., 5.)); grain = ((a - .5) * 1.5 + (b - .5) * 1.0) * fine; float rough_ = vnoise(vec3(m * 260., 8.)) * .6 + vnoise(vec3(m * 560., 6.)) * .4; albedo *= 1. + vec3(.12, .20, .23) * grain - .30 * smoothstep(.66, .90, a) * fine; albedo *= 1. + vec3(.24, .33, .36) * (rough_ - .5); /* skin that has seen weather */ grain += (rough_ - .5) * .9 * fine; }
      else { grain = (vnoise(vec3(m * 1300., 3.)) - .5) * fine; albedo *= 1. + grain * .35; }
      N = normalize(N + (vRx * grain + vRy * (vnoise(vec3(m * (k == 0 ? 1050. : 1500.), 7.)) - .5) * fine) * (k == 0 ? .42 : .22));
      float ao = d.x * d.x * .55 + d.x * .45, gl = d.y, rough, f0, fuzz = 0.; vec3 soak = vec3(0.); // soak: light that comes round the edge through skin
      vec3 Nr = N, Ng_ = N; float thin = 0.;
      if (k == 0) { // light goes into skin, red farthest: red sees the broad form, blue every pore
        rough = mix(.60, .33, gl); f0 = .028; soak = vec3(.225, .175, .155); thin = d.z; Nr = normalize(mix(N, Ng, .50)); Ng_ = normalize(mix(N, Ng, .30));
        float beads = smoothstep(.62, .80, vnoise(vRest * vec3(210., 120., 210.))) * smoothstep(-.3, .5, N.y) * fine; gl *= .55 + .9 * vnoise(vec3(m * 420., 9.)); rough = mix(rough, .17, beads * .8); gl = clamp(max(gl, beads), 0., 1.); // rain on it
      } else if (k == 1) { // rain has soaked the shoulders: darker, smoother, and the skin shows through a little
        float damp = smoothstep(-.10, .62, Ng.y + (vnoise(vRest * 21.) - .5) * 1.0) * smoothstep(1.18, 1.40, vRest.y); albedo *= mix(vec3(.92), vec3(.52, .45, .40), damp); rough = mix(.85, .42, damp); f0 = .02 + .015 * damp; gl = max(gl, damp * .7); fuzz = .07 * (1. - damp); soak = vec3(.10, .09, .07); } else if (k == 2) { rough = .9; f0 = .02; fuzz = .05; } else if (k == 3) { rough = max(mix(.74, .46, gl), .5); f0 = .035; } else if (k == 4) { rough = mix(.6, .28, gl); f0 = .45; albedo *= .35; } else { rough = .55; f0 = .04; }
      float open = capOpen(vP, Ng), edge = pow(1. - clamp(dot(N, V), 0., 1.), 3.), wet = smoothstep(.45, .95, N.y) * (k == 0 ? .25 : k == 3 ? .15 : .5); rough = mix(rough, k == 3 ? .5 : .30, wet * .6);
      vec3 c = albedo * (ambient(N) * open + vec3(.034, .029, .027) * max(dot(N, V), 0.)) * ao, rim = vec3(0.);
      float ml = dot(N, uMoonDir.xyz), sh = moonShadow(vP, N); c += uMoonCol.rgb * sh * (albedo * max(ml, 0.) * .55 + min(ggx(N, V, uMoonDir.xyz, rough, f0), 1.) * (.25 + .5 * wet));
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float nl = dot(N, Ld), lit = capShade(vP, Ld) * mix(1., ao, .6); if (k == 0) lit *= faceShade(vP + Ng * .001, Ld);
        if (i < 2) { vec3 w = clamp((vec3(dot(Nr, Ld), dot(Ng_, Ld), nl) + soak) / (1. + soak), 0., 1.); c += uKeyCol[i] * (thin * .55 * max(-dot(Ng, Ld), 0.) * vec3(1., .20, .08) * albedo * 2.) + uKeyCol[i] * lit * (albedo * w * 1.25 + min(ggx(N, V, Ld, rough, f0), .8) * (.35 + .65 * gl) + (k == 0 ? min(ggx(N, V, Ld, .24, .026), 1.2) * gl * gl * .55 : 0.)); }
        rim += uKeyCol[i] * clamp(nl * .9 + .25, 0., 1.) * (.25 + .75 * max(dot(-V, Ld), 0.)) * lit;
      }
      for (int i = 0; i < lampCount(); i++) { vec3 Lp; vec3 E = lampAt(i, vP, Lp); float nl = dot(N, Lp); if (nl + soak.x > 0.) c += E * (albedo * (clamp((vec3(dot(Nr, Lp), dot(Ng_, Lp), nl) + soak) / (1. + soak), 0., 1.) * .55 + thin * max(-dot(Ng, Lp), 0.) * vec3(1., .20, .08) * .6) + min(ggx(N, V, Lp, rough, f0), 2.) * step(0., nl) * .4) * mix(1., ao, .8) * open; }
      c += vec3(.16, .10, .062) * albedo * ao * open * (.4 + .6 * max(-N.y, 0.)) * smoothstep(1.1, .1, vP.y);
      c += rim * edge * (fuzz + .05 + min(albedo * 1.3, .3)) * mix(1., ao, .6);
      c += (uSkyAmb.rgb * .9 + uMoonCol.rgb * .10) * edge * smoothstep(-.35, .75, N.y) * open * ao * (k == 0 ? .55 : k == 3 ? .15 : .35 + .5 * wet); // the wet edge the cold sky draws
      if (uMoonDir.w > .5) c = haze(c, vP);
      if (!(dot(c, c) < 1e6)) c = vec3(0.); // one false number would grow to a black block in the passes after this
      o = vec4(c, 1.);
    }`;
  /* A strip of hair turns to the viewer; the hairs in it are in the picture hairPicture() makes. */
  const HAIR_VS = () => `${L.FRAME} ${TURN}
    uniform float uWide; uniform vec4 uSway;
    layout(location=0) in vec4 aP; layout(location=1) in vec4 aT; layout(location=2) in vec4 aL; // place, half width; along, how far (0 root); side, tone, kind and eight times which bunch, how deep under others
    out vec3 vP, vT, vN, vK; flat out vec4 vL; // vL: tone, kind, bunch, deep
    void main() {
      int kb = int(aL.z + .5), k = kb & 7, b = (k == 3 ? ${'${LIDR}'} : k == 4 ? ${'${LIDL}'} : k == 5 ? ${'${ARMR}'} : k == 6 ? ${'${ARML}'} : ${'${HEAD}'}) * 2; qr = uBone[b]; qd = uBone[b + 1];
      vec3 p = place(aP.xyz), T = normalize(turn(aT.xyz)), mid = turn(aP.xyz - ${'${MID}'}); if (k == 0) p += uSway.xyz * aT.w * aT.w;
      vec3 V = normalize(uCam.xyz - p), S = normalize(cross(T, V)); float w = aP.w * (k == 0 ? uWide : sqrt(uWide)), least = length(uCam.xyz - p) * uRes.w * .5; p += S * aL.x * max(w, least); // never thinner than a pixel, but fainter
      vP = p; vT = T; vN = k > 4 ? normalize(V + vec3(0., .4, 0.)) : normalize(mid); vK = vec3(aL.x, aT.w, min(w / least, 1.)); vL = vec4(aL.y, float(k), float(kb >> 3), aL.w); gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const HAIR_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${LIT}
    uniform sampler2D uHair; uniform float uSoft, uGrey; in vec3 vP, vT, vN, vK; flat in vec4 vL; out vec4 o;
    void main() {
      clipMirror(vP);
      float t = vK.y; int k = int(vL.y + .5); vec2 uv = vec2((vL.z + (k > 0 ? 4. : 0.) + clamp(vK.x * .5 + .5, .02, .98)) * .125, clamp(t * .96 + .02, .02, .98)); vec4 q = texture(uHair, uv);
      vec2 far = fwidth(uv * vec2(1024., 256.)); float lod = log2(max(max(far.x, far.y), 1.)); // small pictures of hair are thin: made up for
      bool lash = k > 2; /* one hair, not a lock */ float a = k > 4 ? .50 - .28 * t : lash ? 1. : q.a * (1. + lod * .22) * smoothstep(0., k == 0 ? .09 : .16, t) * (k == 1 || k == 2 ? 1. - .62 * vL.w : 1.); /* faint at the rim of beard and brows */ if (uSoft > .5) a *= vK.z; if (a < (uSoft > 1.5 ? .03 : uSoft > .5 ? .30 : .42)) discard;
      vec3 T = normalize(vT + (q.g - .5) * .5 * vN), V = normalize(uCam.xyz - vP), N = normalize(vN + V * .25); float tone = vL.x;
      vec3 base = mix(vec3(.0036, .0029, .0026), vec3(.0112, .0082, .0067), tone * .55 + q.r * .5) * mix(.45, 1.1, smoothstep(0., .45, t)); if (k == 1) base = mix(mix(vec3(.0085, .0058, .0043), vec3(.0240, .0162, .0112), tone * .6 + q.r * .4), vec3(.062, .042, .029), step(.875, fract(tone * 7.3))) * mix(.6, 1.15, t); /* one hair in eight is lighter */ if (k == 2) base = mix(vec3(.0070, .0052, .0042), vec3(.018, .0125, .0092), tone); if (lash) base = k > 4 ? vec3(.042, .027, .018) : vec3(.0060, .0045, .0038); if (uGrey > .5) base = vec3(.10) * mix(.5, 1.2, t);
      float open = capOpen(vP, N) * mix(.55, 1., smoothstep(0., .4, t)) * (k == 0 ? 1. - .72 * vL.w : 1.); vec3 c = base * (ambient(N) * 1.2 + vec3(.05, .042, .038)) * open; float tv = dot(T, V);
      for (int i = 0; i < 3; i++) {
        vec3 Ld = normalize(uKeyDir[i]); float tl = dot(T, Ld), sl = sqrt(max(1. - tl * tl, 0.)), sv = sqrt(max(1. - tv * tv, 0.)), w = clamp(dot(N, Ld) * .6 + .4, 0., 1.), lit = (i < 2 ? capShade(vP + N * .03, Ld) : 1.) * open;
        float s1 = pow(max(sl * sv - tl * tv, 0.), 70.), s2 = pow(max(sl * sv - (tl + .12) * tv, 0.), 14.); c += uKeyCol[i] * lit * w * (base * sl * 1.4 + (vec3(.042, .041, .040) * s1 + base * 2.0 * s2) * (.2 + q.r)) * (i == 2 ? .8 : 1.);
      }
      float ml = clamp(dot(N, uMoonDir.xyz) * .6 + .4, 0., 1.), tm = dot(T, uMoonDir.xyz), sm = sqrt(max(1. - tm * tm, 0.)); c += uMoonCol.rgb * moonShadow(vP, N) * ml * open * (base * sm + vec3(.05) * pow(max(sm * sqrt(max(1. - tv * tv, 0.)) - tm * tv, 0.), 40.) * (.3 + q.r));
      for (int i = 0; i < lampCount(); i++) { vec3 Lp; vec3 E = lampAt(i, vP, Lp); float tl = dot(T, Lp), sl = sqrt(max(1. - tl * tl, 0.)); c += E * open * clamp(dot(N, Lp) * .6 + .4, 0., 1.) * (base * sl * .7 + vec3(.012) * pow(max(sl * sqrt(max(1. - tv * tv, 0.)) - tl * tv, 0.), 40.)); }
      float su = sqrt(max(1. - T.y * T.y, 0.)); c += (uSkyAmb.rgb * .25 + uMoonCol.rgb * .04) * pow(su, 10.) * smoothstep(-.1, .9, N.y) * open * (.10 + .55 * q.r) * (k == 0 ? 1. : .4); // the sky on wet hair
      if (uMoonDir.w > .5) c = haze(c, vP);
      o = vec4(c, uSoft > 1.5 ? min(a * 1.25, 1.) : uSoft > .5 ? smoothstep(.30, .85, a) : 1.);
    }`;
  const BLOB_VS = () => `${L.FRAME}
    uniform vec4 uBlob[3]; uniform vec4 uAxis[3]; out vec2 vK; out float vA; // middle, half length, half width; heading, strength
    void main() { vec4 b = uBlob[gl_InstanceID], a = uAxis[gl_InstanceID]; vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., p = b.xy + vec2(a.x, -a.y) * k.y * b.z + vec2(a.y, a.x) * k.x * b.w; vK = k; vA = a.z; gl_Position = uViewProj * vec4(p.x, .006, p.y, 1.); }`;
  const BLOB_FS = 'in vec2 vK; in float vA; out vec4 o; void main() { float d = dot(vK, vK); o = vec4(0., 0., 0., vA * pow(max(1. - d, 0.), 1.6)); }';
  const AIR_VS = () => `${L.FRAME}
    layout(location=0) in float aC; layout(location=1) in vec4 aP; layout(location=2) in vec4 aQ; out vec2 vK; out vec4 vQ; out vec3 vC;
    void main() { vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec3 to = normalize(uCam.xyz - aP.xyz), rt = normalize(cross(vec3(0., 1., 0.), to)), up = cross(to, rt); vK = k; vQ = aQ; vec3 sky = uSkyAmb.rgb * 1.2 + uMoonCol.rgb * .14; vC = mix(vec3(dot(sky, vec3(.3, .5, .2))), sky, .30) * vec3(1.10, 1.02, .94); gl_Position = uViewProj * vec4(aP.xyz + (rt * k.x + up * k.y) * aP.w, 1.); }`;
  const AIR_FS = `${L.FRAME} ${L.NOISE}
    in vec2 vK; in vec4 vQ; in vec3 vC; out vec4 o;
    void main() { float n = vnoise(vec3(vK * 2.2 + vQ.z * 31., uCam.w * .9 + vQ.z * 7.)), a = vQ.x * smoothstep(1., .1, length(vK)) * smoothstep(.2, .85, n); o = vec4(vC * a, a * .7); }`;

  // ---- What is unpacked once ------------------------------------------------------------------------------
  const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  /* Undoes deflate (RFC 1951): at once and by hand, because the browser's own way answers later, and init() needs it now. */
  function inflate(a, size) {
    const o = new Uint8Array(size); let p = 0, at = 0, hold = 0, n = 0;
    const bits = (c) => { while (n < c) { hold |= a[at++] << n; n += 8; } const v = hold & ((1 << c) - 1); hold >>>= c; n -= c; return v; };
    const book = (lens) => { const count = new Uint16Array(16), next = new Uint16Array(16), sym = new Uint16Array(lens.length); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) next[i] = next[i - 1] + count[i - 1]; lens.forEach((l, i) => { if (l) sym[next[l]++] = i; }); return { count, sym }; };
    const read = (b) => { let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { if (!n) { hold = a[at++]; n = 8; } code |= hold & 1; hold >>>= 1; n--; const c = b.count[l]; if (code - c < first) return b.sym[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } throw new Error('js/man_mesh.js is damaged'); };
    const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    for (let last = 0; !last;) {
      last = bits(1); const kind = bits(2); if (kind === 0) { hold = n = 0; const c = a[at] | (a[at + 1] << 8); at += 4; o.set(a.subarray(at, at + c), p); p += c; at += c; continue; }
      let lit, dist; if (kind === 1) { lit = book(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dist = book(new Array(30).fill(5)); }
      else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = new Array(19).fill(0); for (let i = 0; i < nc; i++) c[order[i]] = bits(3); const b = book(c), l = []; while (l.length < nl + nd) { const s = read(b); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r > 0; r--) l.push(v); } } lit = book(l.slice(0, nl)); dist = book(l.slice(nl)); }
      for (let s; (s = read(lit)) !== 256;) { if (s < 256) { o[p++] = s; continue; } s -= 257; let c = LEN[s] + bits(LX[s]); const d = read(dist), back = FAR[d] + bits(d < 2 ? 0 : (d >> 1) - 1); for (; c > 0; c--, p++) o[p] = o[p - back]; }
    }
    if (p !== size) throw new Error('js/man_mesh.js is damaged'); return o;
  }
  /* The numbers that tools/man_bake.js packed: T their kind, n how many, stride how many belong to one point. */
  function unpackNumbers(T, s, n, stride, twice) {
    const B = T.BYTES_PER_ELEMENT, o = inflate(bytes(s), n * B), a = new T(n), per = n / stride;
    for (let c = 0; c < stride; c++) for (let v = 0, i = c, at = c * per; v < per; v++, i += stride, at++) { const z = B === 2 ? o[at] | (o[n + at] << 8) : o[at], d = (z >>> 1) ^ -(z & 1); a[i] = d + (!v ? 0 : twice && v > 1 ? 2 * a[i - stride] - a[i - 2 * stride] : a[i - stride]); }
    return a;
  }
  let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  /* Eight pictures side by side, root at 0. The first four: a lock of the head, many fine hairs that draw together. The
   * last four: a tuft of beard, half a dozen coarse hairs that part. r: how light, g: how it leans. */
  function hairPicture() {
    const W = 1024, Hh = 256, px = new Uint8Array(W * Hh * 4), one = W / 8; seed = 7; for (let i = 0; i < W * Hh; i++) { px[i * 4] = 110; px[i * 4 + 1] = 128; }
    for (let b = 0; b < 8; b++) for (let i = 0, coarse = b > 3, many = coarse ? 6 : 17; i < many; i++) {
      const x0 = coarse ? one * (0.5 + (rnd() - 0.5) * 0.80) : 5 + rnd() * (one - 10), end = coarse ? 0.55 + 0.45 * rnd() : 0.60 + 0.40 * rnd(), wide = coarse ? 3.0 + 2.6 * rnd() : 2.4 + 3.4 * rnd(), light = 40 + 200 * rnd(), bend = (rnd() - 0.5) * (coarse ? 26 : 22), ph = rnd() * 6, meet = coarse ? (x0 - one / 2) * (rnd() - 0.55) * 0.7 : (one / 2 - x0) * (0.10 + 0.40 * rnd());
      for (let y = 0; y < Hh; y++) { const t = y / Hh; if (t > end) break; const x = x0 + (coarse ? bend * t * t : bend * Math.sin(t * 3 + ph) * t) + meet * t * t, w = wide * (1 - 0.8 * smooth(end - 0.40, end, t)) * (0.7 + 0.3 * smooth(0, 0.1, t)); for (let c = Math.floor(x - w - 1); c <= x + w + 1; c++) { if (c < 1 || c >= one - 1) continue; const a = clamp(w - Math.abs(c - x) + 0.5, 0, 1), o = (y * W + b * one + c) * 4; if (a * 255 > px[o + 3]) { px[o + 3] = a * 255; px[o] = light; px[o + 1] = clamp(128 + (c - x) / w * 90, 0, 255); } } }
    }
    return { px, w: W, h: Hh };
  }
  let data = null;
  function strands(set, at) {
    const unit = set.unit || 1e-5; at = set.at || at; // hair of the head in hundredths of a millimetre from its middle; that of the arms coarser, from its own place
    const n = set.strips, r = set.rows, P = unpackNumbers(Int16Array, set.data, n * r * 4, 4, true), K = unpackNumbers(Uint8Array, set.look, n * 4, 4), order = Array.from({ length: n }, (_, i) => i), p = new Float32Array(n * r * 2 * 4), t = new Float32Array(n * r * 2 * 4), l = new Float32Array(n * r * 2 * 4), idx = new (n * r * 2 > 65535 ? Uint32Array : Uint16Array)(n * (r - 1) * 6); let q = 0;
    seed = 11; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } // shuffled: the first of them are an even share
    order.forEach((s, i) => { const g = (j, k) => P[(s * r + j) * 4 + k]; for (let j = 0; j < r; j++) { const a = Math.max(0, j - 1), b = Math.min(r - 1, j + 1), T = norm([g(b, 0) - g(a, 0), g(b, 1) - g(a, 1), -(g(b, 2) - g(a, 2))]); for (let e = 0; e < 2; e++) { const o = (i * r + j) * 2 + e; p.set([at[0] + g(j, 0) * unit, at[1] + g(j, 1) * unit, at[2] - g(j, 2) * unit, g(j, 3) * unit], o * 4); t.set([T[0], T[1], T[2], j / (r - 1)], o * 4); l.set([e * 2 - 1, K[s * 4] / 255, K[s * 4 + 1] + 8 * (K[s * 4 + 2] >> 6), K[s * 4 + 3] / 255], o * 4); } if (j < r - 1) { const o = (i * r + j) * 2; idx.set([o, o + 1, o + 2, o + 2, o + 1, o + 3], q); q += 6; } } });
    return { p, t, l, idx, each: (r - 1) * 6 };
  }
  function unpack() {
    const m = LOOK.manMesh, N = m && m.verts; if (!m) throw new Error('js/man_mesh.js is missing: run node look/tools/man_bake.js'); rig = makeRig(m);
    data = { m, pos: unpackNumbers(Uint16Array, m.pos, N * 4, 4), nor: unpackNumbers(Int8Array, m.nor, N * 4, 4), uv: unpackNumbers(Uint16Array, m.uv, N * 2, 2), bone: unpackNumbers(Uint8Array, m.bone, N * 4, 4), wt: unpackNumbers(Uint8Array, m.weight, N * 4, 4), idx: unpackNumbers(Uint16Array, m.index, m.tri, 3), hair: m.hair.sets.map((s) => strands(s, m.hair.at)), picture: hairPicture(),
      pictures: ['normal', 'colour', 'detail'].map((k) => { const i = new Image(); i.src = m.maps[k]; return i; }) };
  }

  // ---- The card -------------------------------------------------------------------------------------------
  let gl = null, card = null, grey = false; const AIR_MAX = 48, puffs = [], airP = new Float32Array(AIR_MAX * 4), airQ = new Float32Array(AIR_MAX * 4); let breathDue = 0, lastBreath = 0, sway = [0, 0, 0], swayV = [0, 0, 0], headAt = null, headV = [0, 0, 0];
  function init(ctx) {
    gl = ctx.gl; const G = ctx.G; if (!data) unpack(); const d = data;
    const at = d.m.hair.at, fill = (s) => s.replace(/\$\{LIDR\}/g, rig.lidR.i).replace(/\$\{LIDL\}/g, rig.lidL.i).replace(/\$\{HEAD\}/g, rig.head.i).replace(/\$\{ARMR\}/g, rig.foreR.i).replace(/\$\{ARML\}/g, rig.foreL.i).replace(/\$\{MID\}/g, `vec3(0., ${(at[1] + 0.012).toFixed(4)}, ${(at[2] - 0.012).toFixed(4)})`);
    const hair = G.texture(d.picture.w, d.picture.h, gl.RGBA8, { mips: true }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, d.picture.w, d.picture.h, gl.RGBA, gl.UNSIGNED_BYTE, d.picture.px); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    card = { G, hair, maps: null,
      body: G.mesh({ attribs: [{ loc: 0, size: 4, data: d.pos, type: gl.UNSIGNED_SHORT }, { loc: 1, size: 4, data: d.nor, type: gl.BYTE, normalized: true }, { loc: 2, size: 4, data: d.bone, type: gl.UNSIGNED_BYTE }, { loc: 3, size: 4, data: d.wt, type: gl.UNSIGNED_BYTE, normalized: true }, { loc: 4, size: 2, data: d.uv, type: gl.UNSIGNED_SHORT, normalized: true }], index: d.idx }),
      strands: d.hair.map((h) => G.mesh({ attribs: [{ loc: 0, size: 4, data: h.p }, { loc: 1, size: 4, data: h.t }, { loc: 2, size: 4, data: h.l }], index: h.idx })),
      man: G.program('man', BODY_VS(), BODY_FS()), depth: G.program('man depth', BODY_VS(), L.DEPTH_FS), locks: G.program('man hair', fill(HAIR_VS()), HAIR_FS()), blob: G.program('man contact', BLOB_VS(), BLOB_FS), airProg: G.program('man air', AIR_VS(), AIR_FS),
      air: G.mesh({ attribs: [{ loc: 0, size: 1, data: new Float32Array(4) }, { loc: 1, size: 4, data: airP, divisor: 1, dynamic: true }, { loc: 2, size: 4, data: airQ, divisor: 1, dynamic: true }] }) };
    pose(); placeCaps();
  }
  function use(p) {
    p.use(); if (p.u.uBone) gl.uniform4fv(p.u.uBone, boneData); if (p.u.uBox) gl.uniform4f(p.u.uBox, data.m.lo[0], data.m.lo[1], data.m.lo[2], data.m.size); if (p.u.uSway) gl.uniform4f(p.u.uSway, sway[0], sway[1], sway[2], state.breath); if (p.u.uCap) gl.uniform4fv(p.u.uCap, capData); if (p.u.uFace) gl.uniform4fv(p.u.uFace, faceData); if (p.u.uKeyDir) { gl.uniform3fv(p.u.uKeyDir, keyData.dir); gl.uniform3fv(p.u.uKeyCol, keyData.col); } if (p.u.uGrey) gl.uniform1f(p.u.uGrey, grey ? 1 : 0); return p;
  }
  function mapsReady() {
    if (card.maps || !data.pictures.every((i) => i.complete && i.naturalWidth)) return !!card.maps; gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    card.maps = data.pictures.map((img) => { const t = card.G.texture(img.naturalWidth, img.naturalHeight, gl.RGBA8, { mips: true }); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); return t; }); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); return true;
  }
  /* Whether his pictures are on the card: before that he is plain. */
  const ready = () => !!data && data.pictures.every((i) => i.complete && i.naturalWidth);
  function drawContact() {
    const blob = new Float32Array(12), axis = new Float32Array(12), put = (i, x, z, l, w, h, a) => { blob.set([x, z, l, w], i * 4); axis.set([Math.sin(h), Math.cos(h), a, 0], i * 4); }; put(0, state.x, state.z, 0.42, 0.40, state.heading, 0.55);
    feet.forEach((l, i) => put(i + 1, l.ankle[0] + Math.sin(l.yaw) * 0.07, l.ankle[2] - Math.cos(l.yaw) * 0.07, 0.21, 0.12, l.yaw, 0.85 * (1 - clamp((l.ankle[1] - 0.10) / 0.20, 0, 1)))); const p = card.blob; p.use(); gl.uniform4fv(p.u.uBlob, blob); gl.uniform4fv(p.u.uAxis, axis);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 3); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE);
  }
  function draw(pass, frame) {
    const scene = pass === 'scene', shadow = pass === 'shadow', q = frame.quality, share = !scene ? 0.35 : q.name === 'low' ? 0.5 : q.name === 'mid' ? 0.75 : 1; if (scene) drawContact(); if (shadow) keyLights(frame.camera, LOOK.street.lamps, frame.dt);
    const b = use(shadow ? card.depth : card.man); if (!shadow) { const on = mapsReady(); if (on) card.maps.forEach((t, k) => card.G.bind(3 + k, t)); use(b); gl.uniform1i(b.u.uNormalMap, 3); gl.uniform1i(b.u.uColourMap, 4); gl.uniform1i(b.u.uDetailMap, 5); gl.uniform1f(b.u.uMapped, on ? 1 : 0); gl.uniform1f(b.u.uTexels, data.m.texels); }
    card.body.draw(); if (shadow) return;
    const soft = scene && q.samples > 0; gl.disable(gl.CULL_FACE); if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); const h = use(card.locks); card.G.bind(3, card.hair); gl.uniform1i(h.u.uHair, 3); gl.uniform1f(h.u.uSoft, soft ? 1 : 0); gl.uniform1f(h.u.uWide, 1 / Math.sqrt(share));
    const near = q.samples > 0 && len(sub(frame.camera.eye, foc)) < 4.5, some = (i) => { const s = card.strands[i]; s.count = Math.floor(data.m.hair.sets[i].strips * share) * data.hair[i].each; s.draw(); }; // the first part of them; what one gives to draw() is copies
    some(0); if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (!scene) some(1);
    else { // what is finer than a pixel is laid over it, or it would break up into dots: the rims of his locks, beard, brows, lashes and the hairs of his arms
      gl.uniform1f(h.u.uSoft, 2); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); some(0); some(1); if (near) some(2); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.enable(gl.CULL_FACE);
  }
  function stepAir(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) { const a = puffs[i]; a.age += dt; if (a.age >= a.life) { puffs.splice(i, 1); continue; } a.p = add(a.p, mul(a.v, dt)); a.v = mul(a.v, Math.exp(-1.6 * dt)); a.v[1] += 0.09 * dt; }
    const out = state.breath < lastBreath; lastBreath = state.breath; breathDue = out ? breathDue + dt * (9 + 14 * pant) : 0; const m = data.m.hair.at;
    while (breathDue >= 1 && puffs.length < AIR_MAX) { breathDue--; const p = carry('head', [m[0], m[1] - 0.074, m[2] - 0.150]), d = qrot(rig.head.skin, [0, -0.25, -1]); puffs.push({ p, v: add(mul(d, 0.30 + 0.3 * rnd() + 0.3 * pant), [(rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08]), age: 0, life: 0.8 + 0.6 * rnd(), seed: rnd() }); }
  }
  function drawAir() {
    let n = 0; for (const a of puffs) { const u = a.age / a.life; airP.set([a.p[0], a.p[1], a.p[2], 0.015 + 0.085 * u], n * 4); airQ.set([0.075 * (1 - u) * Math.min(1, u * 3.2), 0, a.seed, 0], n * 4); n++; } if (!n) return;
    card.air.update(1, airP); card.air.update(2, airQ); card.airProg.use(); card.air.draw(n, gl.TRIANGLE_STRIP);
  }

  // ---- Moving ---------------------------------------------------------------------------------------------
  function place(x, z, heading) {
    Object.assign(state, { x, z, heading, speed: 0, phase: 0, t: 0.6, head: 0, breath: 0 }); sunk = 0; cadence = 0.9; turnRate = pitch = runK = walkK = pant = lean = blink = look = tilt = rub = rubFor = 0; rubDue = 7; hook = 1; aim = [0.10, -0.15]; aimDue = 1.4; aimAge = 1; jitter = [0, 0]; puffs.length = 0; gaze = [0, 0]; foc = [x, 1.22, z]; sway = [0, 0, 0]; swayV = [0, 0, 0]; headAt = null; look = 0.10; tilt = -0.10;
    for (const l of feet) { l.at = stand(l); l.yaw = heading; l.on = true; l.u = 1; l.pitch = 0; l.landed = 0; l.ankle = [l.at[0], ANKLE, l.at[1]]; } keyData.col.fill(0); keyData.dir.fill(0); if (rig) { pose(); placeCaps(); }
  }
  /* input: { move: [x, z], run, camYaw }. street: LOOK.street. */
  function update(dt, input, street) {
    state.t += dt; const amount = Math.hypot(input.move[0], input.move[1]), before = state.speed, off = amount > 0.05 ? wrap(Math.atan2(input.move[0], -input.move[1]) - state.heading) : 0, ask = clamp(off * 6, -3.6, 3.6);
    turnRate += clamp(ask - turnRate, -22 * dt, 22 * dt); state.heading = wrap(state.heading + turnRate * dt); const want = amount * (input.run ? PACE.run : PACE.walk) * clamp(1.3 - Math.abs(off) * 0.55, 0.12, 1);
    state.speed = want > before ? Math.min(want, before + PACE.force * dt) : Math.max(want, before - PACE.stop * dt); const nx = state.x + Math.sin(state.heading) * state.speed * dt, nz = state.z - Math.cos(state.heading) * state.speed * dt, [cx, cz] = street.collide(nx, nz, 0.30), made = Math.hypot(cx - state.x, cz - state.z) / Math.max(dt, 1e-3); state.x = cx; state.z = cz; if (made < state.speed * 0.6) state.speed = made + 0.02;
    lean += (clamp((state.speed - before) / Math.max(dt, 1e-3) / 5, -1, 1) - lean) * (1 - Math.exp(-7 * dt)); runK += (smooth(2.1, 3.7, state.speed) - runK) * (1 - Math.exp(-7 * dt)); walkK += (smooth(0.05, 0.9, state.speed) - walkK) * (1 - Math.exp(-9 * dt)); pant += ((runK > 0.5 ? 1 : 0.05) - pant) * (1 - Math.exp(-(runK > 0.5 ? 0.5 : 0.14) * dt));
    // he looks about him when he stands, to where he goes when he goes
    const idle = state.speed < 0.2, to = clamp(wrap(input.camYaw - state.heading), -0.7, 0.7) * 0.5 + turnRate * 0.12; aimDue -= dt; aimAge += dt; if (idle && aimDue < 0) { const far = rnd() < 0.3; aim = [clamp((rnd() - 0.5) * (far ? 1.9 : 0.9), -0.85, 0.85), -0.12 + 0.16 * (rnd() - 0.5) - (rnd() < 0.15 ? 0.18 : 0)]; aimDue = 1.8 + 4.5 * rnd(); aimAge = 0; if (rnd() < 0.7) blinkDue = Math.min(blinkDue, 0.04); } if (!idle) { aim = [clamp(to, -0.9, 0.9), -0.06 + 0.05 * runK]; aimAge = 1; if (aimDue > 1) aimDue = 1; }
    const come = smooth(0.08, 0.35, aimAge), turnTo = aim[0] * (Math.abs(aim[0] - look) < 0.12 ? 0.9 : 0.86); look += (turnTo - look) * (1 - Math.exp(-3.4 * come * dt)); tilt += (aim[1] - tilt) * (1 - Math.exp(-3.0 * come * dt)); state.head = look;
    gazeDue -= dt; if (gazeDue < 0) { jitter = [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.05]; gazeDue = 0.25 + 1.3 * rnd(); } const see = [clamp(aim[0] - look + jitter[0], -0.55, 0.55), clamp(aim[1] - tilt + jitter[1], -0.28, 0.22)], quick = 1 - Math.exp(-55 * dt); gaze = [gaze[0] + (see[0] - gaze[0]) * quick, gaze[1] + (see[1] - gaze[1]) * quick]; // in a twentieth of a second they are there
    rubDue -= dt; if (rubFor > 0) rubFor -= dt; else if (idle && rubDue < 0) { rubFor = 2.6 + 2.2 * rnd(); rubDue = 12 + 14 * rnd(); } rub = clamp(rub + (rubFor > 0 && idle ? dt / 0.9 : -dt / (idle ? 0.9 : 0.35)), 0, 1); hook = clamp(hook + (idle ? dt / 1.4 : -dt / 0.4), 0, 1); blinkDue -= dt; blink = blinkDue < 0 ? Math.sin(Math.PI * clamp(-blinkDue / 0.17, 0, 1)) : 0; if (blinkDue < -0.17) blinkDue = 1.6 + 3.4 * rnd();
    foc = [state.x, 1.22, state.z]; if (!rig) return; sinkDt = dt; stepFeet(dt); pose(); sinkDt = 0; placeCaps(); stepAir(dt);
    // his hair comes a little after his head
    const at = carry('head', rig.head.b), v = headAt ? mul(sub(at, headAt), 1 / Math.max(dt, 1e-3)) : [0, 0, 0], h = Math.min(dt, 1 / 30); headAt = at; for (let k = 0; k < 3; k++) { const acc = clamp((v[k] - headV[k]) / Math.max(dt, 1e-3), -25, 25); swayV[k] += (-acc * 0.35 - v[k] * 0.4 - sway[k] * 160 - swayV[k] * 11) * h; sway[k] = clamp(sway[k] + swayV[k] * h, -0.02, 0.02); headV[k] = v[k]; }
  }
  /* For pictures: holds a moment of his walk (phase 0 to 1, speed in m/s) on the spot. */
  function hold(phase, speed) { state.speed = speed; hook = speed < 0.2 ? 1 : 0; runK = smooth(2.1, 3.7, speed); walkK = smooth(0.05, 0.9, speed); pant = runK; const h = [state.x, state.z]; for (const l of feet) { l.on = true; l.u = 1; } const n = 160, dt = 1 / 120; state.phase = frac(phase - beat() * dt * n); state.x -= Math.sin(state.heading) * speed * dt * n; state.z += Math.cos(state.heading) * speed * dt * n; for (const l of feet) { l.at = stand(l); l.ankle = [l.at[0], ANKLE, l.at[1]]; l.yaw = state.heading; } for (let i = 0; i < n; i++) { state.t += dt; state.x += Math.sin(state.heading) * speed * dt; state.z -= Math.cos(state.heading) * speed * dt; stepFeet(dt); } state.x = h[0]; state.z = h[1]; pose(); placeCaps(); foc = [state.x, 1.22, state.z]; headAt = null; }
  const focus = () => foc.slice(), pace = { walk: PACE.walk, run: PACE.run, runOf: (v) => smooth(2.2, 4.4, v) };
  LOOK.man = { state, init, place, update, draw, drawAir, focus, ready, pace, hold, inside: () => ({ rig, carry, feet, boneData, get blink() { return blink; }, set blink(v) { blink = v; pose(); }, get grey() { return grey; }, set grey(v) { grey = v; }, face() { look = 0; tilt = 0; gaze = [0, 0]; blink = 0; pose(); placeCaps(); } }) };
})(window);
