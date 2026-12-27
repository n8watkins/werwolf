/* PLACEHOLDER wolf that keeps the contract in LOOK.md: the builder of the wolf replaces the inside of this file.
 * Round-ended cones on a small procedural skeleton: no fur and no cloth yet, but the right size and the right two postures. */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const wrap = (a) => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;
  const state = { x: 0, z: 0, heading: 0, speed: 0, upright: 0, phase: 0, t: 0, head: 0 };

  // ---- Skeleton: points in his own frame, [right, up, forward], metres. Row 0 on all fours, row 1 on two legs. ----
  const POSE = {
    hips: [[0, 0.86, -0.52], [0, 1.00, -0.02]], waist: [[0, 0.99, -0.22], [0, 1.22, 0.00]], chest: [[0, 1.00, 0.18], [0, 1.50, 0.08]],
    hump: [[0, 1.17, 0.14], [0, 1.66, 0.01]], neck: [[0, 1.06, 0.45], [0, 1.73, 0.18]], head: [[0, 0.99, 0.68], [0, 1.83, 0.30]],
    shoulder: [[0.27, 1.03, 0.25], [0.34, 1.60, 0.06]], hip: [[0.17, 0.84, -0.52], [0.16, 0.98, -0.02]],
    hand: [[0.30, 0.07, 0.62], [0.47, 0.72, 0.26]], foot: [[0.24, 0.05, -0.52], [0.24, 0.05, 0.04]],
  };
  const CAPS = 200, inst = new Float32Array(CAPS * 12); let n = 0;
  function cap(a, ra, b, rb, color, mat) { const o = n++ * 12; inst.set([a[0], a[1], a[2], ra, b[0], b[1], b[2], rb, color[0], color[1], color[2], mat || 0], o); }
  /* The middle joint of a limb of two bones from a to c, bending toward pole. */
  function joint(a, c, l1, l2, pole) {
    const d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], D = clamp(Math.hypot(...d), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), u = d.map((v) => v / (Math.hypot(...d) || 1));
    const k = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], p = pole.map((v, i) => v - u[i] * k), pl = Math.hypot(...p) || 1;
    const e = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - e * e));
    return a.map((v, i) => v + u[i] * e + (p[i] / pl) * h);
  }
  const FUR = [0.030, 0.024, 0.022], FUR2 = [0.055, 0.042, 0.035], SKIN = [0.075, 0.045, 0.036], CLAW = [0.35, 0.30, 0.24], CLOTH = [0.11, 0.075, 0.052], EYE = [1.0, 0.42, 0.06];

  function pose() {
    const k = state.upright, run = clamp((state.speed - 2.2) / 3, 0, 1), going = clamp(state.speed / 0.8, 0, 1), ph = state.phase * Math.PI * 2;
    const s = Math.sin(state.heading), c = Math.cos(state.heading);
    const world = (p) => [state.x + p[0] * c + p[2] * s, p[1], state.z + p[0] * s - p[2] * c];
    const breath = Math.sin(state.t * 1.9) * 0.012, bob = going * (0.035 + 0.05 * run) * Math.abs(Math.sin(ph));
    const at = (name, side) => { const p = POSE[name], q = [0, 1, 2].map((i) => lerp(p[0][i], p[1][i], k)); if (side) q[0] *= side; return q; };
    const lift = (p, v) => [p[0], p[1] + v, p[2]];
    const hips = lift(at('hips'), bob), waist = lift(at('waist'), bob + breath), chest = lift(at('chest'), bob + breath * 1.6), hump = lift(at('hump'), bob + breath * 2), neck = lift(at('neck'), bob + breath);
    const turn = state.head, h0 = lift(at('head'), bob + breath), head = [h0[0] + Math.sin(turn) * 0.16, h0[1], h0[2] - (1 - Math.cos(turn)) * 0.16];
    const fw = [Math.sin(turn), -0.22, Math.cos(turn)], rt = [Math.cos(turn), 0, -Math.sin(turn)];
    const H = (r, u, f) => [head[0] + rt[0] * r + fw[0] * f, head[1] + u + fw[1] * f, head[2] + rt[2] * r + fw[2] * f];
    n = 0;
    const C = (a, ra, b, rb, col, mat) => cap(world(a), ra, world(b), rb, col, mat);
    C(hips, 0.19, waist, 0.17, FUR); C(waist, 0.18, chest, 0.30, FUR); C(chest, 0.29, hump, 0.26, FUR); C(hump, 0.24, neck, 0.17, FUR2); C(neck, 0.18, head, 0.14, FUR);
    for (let i = 0; i < 7; i++) { const u = i / 6, base = [0, lerp(hips[1], neck[1], u) + 0.2 + 0.08 * Math.sin(u * 3), lerp(hips[2], neck[2], u) - 0.06]; C(base, 0.10, [0, base[1] + 0.09 + 0.06 * u, base[2] - 0.12], 0.012, FUR2); }
    C(H(0, 0, 0), 0.135, H(0, -0.015, 0.14), 0.095, FUR); C(H(0, -0.02, 0.14), 0.080, H(0, -0.045, 0.34), 0.048, FUR2); C(H(0, -0.03, 0.35), 0.035, H(0, -0.03, 0.36), 0.033, [0.008, 0.006, 0.006]);
    C(H(0, -0.10, 0.08), 0.055, H(0, -0.14, 0.29), 0.030, FUR);
    for (const e of [-1, 1]) {
      C(H(e * 0.085, 0.09, -0.01), 0.055, H(e * 0.13, 0.27, -0.06), 0.008, FUR2); C(H(e * 0.067, 0.035, 0.11), 0.017, H(e * 0.067, 0.035, 0.125), 0.015, EYE, 2);
      // hind leg: thigh forward, hock back
      const hp = lift(at('hip', e), bob), ft = at('foot', e), step = state.phase + (e > 0 ? 0.5 : 0) + (run > 0.5 ? (e > 0 ? -0.4 : 0.1) : 0);
      const stride = (lerp(0.34, 0.75, run)) * going, sw = Math.sin(step * Math.PI * 2);
      ft[2] += sw * stride; ft[1] += Math.max(0, Math.cos(step * Math.PI * 2)) * going * (0.10 + 0.16 * run);
      const hock = [ft[0], ft[1] + 0.27, ft[2] - 0.17], knee = joint(hp, hock, 0.46, 0.44, [e * 0.35, 0, 1]);
      C(hp, 0.17, knee, 0.095, FUR); C(knee, 0.095, hock, 0.055, FUR); C(hock, 0.055, [ft[0], ft[1] + 0.04, ft[2] + 0.02], 0.052, SKIN);
      for (let t = -1; t <= 1; t++) { const toe = [ft[0] + t * 0.065 * 1.1, ft[1] + 0.03, ft[2] + 0.17]; C([ft[0], ft[1] + 0.045, ft[2]], 0.05, toe, 0.028, SKIN); C(toe, 0.022, [toe[0], ft[1] + 0.005, toe[2] + 0.07], 0.004, CLAW); }
      // arm: long, elbow out and back
      const sh = lift(at('shoulder', e), bob + breath * 2), hd = at('hand', e), arm = state.phase + (e > 0 ? 0 : 0.5) + (run > 0.5 ? (e > 0 ? 0.1 : -0.4) : 0);
      const sa = Math.sin(arm * Math.PI * 2);
      hd[2] += sa * going * lerp(lerp(0.34, 0.7, run), 0.22, k); hd[1] += Math.max(0, Math.cos(arm * Math.PI * 2)) * going * lerp(0.12 + 0.2 * run, 0.05, k);
      const wrist = [hd[0], hd[1] + 0.13, hd[2] - 0.05], el = joint(sh, wrist, 0.54, 0.55, [e * lerp(0.7, 0.5, k), 0.1, -1]);
      C(chest, 0.16, sh, 0.17, FUR); C(sh, 0.16, el, 0.085, FUR); C(el, 0.095, wrist, 0.058, FUR2); C(wrist, 0.058, hd, 0.062, SKIN);
      for (let t = -1; t <= 2; t++) { const a = t - 0.5, tip = [hd[0] + a * 0.05 * 1.3, hd[1] - 0.02 - 0.08 * k, hd[2] + 0.13 - 0.06 * k]; C(hd, 0.035, tip, 0.020, SKIN); C(tip, 0.017, [tip[0], tip[1] - 0.04, tip[2] + 0.055], 0.003, CLAW); }
      // torn cloth at the hips
      for (let t = 0; t < 4; t++) { const top = [e * (0.05 + t * 0.045), hips[1] + 0.08, hips[2] + 0.14 - t * 0.09], sway = Math.sin(state.t * 2.3 + t + e) * 0.02 - going * 0.1; C(top, 0.065, [top[0] * 1.5, top[1] - 0.34 - 0.08 * ((t * 7 + e + 3) % 3), top[2] + sway], 0.012, CLOTH, 1); }
    }
    C([-0.16, hips[1] + 0.06, hips[2]], 0.15, [0.16, hips[1] + 0.06, hips[2]], 0.15, CLOTH, 1);
    const tail = [0, hips[1], hips[2] - 0.16], t2 = [Math.sin(state.t * 1.3) * 0.08, hips[1] - 0.14, hips[2] - 0.44]; C(tail, 0.07, t2, 0.085, FUR); C(t2, 0.085, [t2[0] * 1.6, t2[1] - 0.22, t2[2] - 0.22], 0.012, FUR2);
  }

  // ---- Drawing ----------------------------------------------------------------------------------------
  const VS = () => `${L.FRAME}
    layout(location=0) in vec4 aU; // unit direction and which end
    layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec4 iC;
    out vec3 vP; out vec3 vN; out vec4 vC;
    void main() {
      vec3 d = iB.xyz - iA.xyz; float l = length(d); d = l > 1e-4 ? d / l : vec3(0., 1., 0.);
      vec3 x = normalize(cross(abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), d)), z = cross(x, d);
      vec3 n = x * aU.x + d * aU.y + z * aU.z, p = mix(iA.xyz, iB.xyz, aU.w) + n * mix(iA.w, iB.w, aU.w);
      vP = p; vN = n; vC = iC; gl_Position = uViewProj * vec4(p, 1.);
    }`;
  const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    in vec3 vP; in vec3 vN; in vec4 vC; out vec4 o;
    void main() {
      clipMirror(vP);
      if (vC.a > 1.5) { o = vec4(vC.rgb * 5., 1.); return; }
      Surf s; s.P = vP; s.N = normalize(vN);
      float g = vnoise(vP * vec3(60., 14., 60.)), g2 = vnoise(vP * 9.);
      if (vC.a < .5) s.N = normalize(s.N + (vec3(vnoise(vP * 34.), vnoise(vP * 34. + 7.), vnoise(vP * 34. + 13.)) - .5) * .35);
      s.albedo = vC.rgb * (.45 + .8 * g + .4 * g2); s.rough = .65; s.f0 = .02; s.ao = .55 + .45 * smoothstep(0., 1.1, vP.y); s.rim = vC.a < .5 ? .5 : .2;
      o = vec4(shade(s), 1.);
    }`;
  /* A capsule of radius 1: two half balls, the second moved to the far end. */
  function capsule() {
    const seg = 14, rings = 6, p = [], idx = [];
    for (let h = 0; h < 2; h++) for (let r = 0; r <= rings; r++) {
      const a = (h + r / rings - 1) * (Math.PI / 2);
      for (let s = 0; s <= seg; s++) { const b = (s / seg) * Math.PI * 2; p.push(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b), h); }
    }
    for (let r = 0; r < rings * 2 + 1; r++) for (let s = 0; s < seg; s++) { const i = r * (seg + 1) + s, j = i + seg + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
    return { p: new Float32Array(p), i: new Uint16Array(idx) };
  }

  let gl = null, mesh = null, lit = null, depth = null;
  function init(ctx) {
    gl = ctx.gl; const G = ctx.G, c = capsule();
    const at = (loc, offset) => ({ loc, size: 4, data: inst, stride: 48, offset, divisor: 1, dynamic: true });
    mesh = G.mesh({ attribs: [{ loc: 0, size: 4, data: c.p }, at(1, 0), at(2, 16), at(3, 32)], index: c.i });
    lit = G.program('wolf', VS(), FS());
    depth = G.program('wolf depth', VS(), L.DEPTH_FS);
    pose();
  }
  function place(x, z, heading) { Object.assign(state, { x, z, heading, speed: 0, upright: 0, phase: 0, t: 0, head: 0 }); if (mesh) pose(); }
  /* input: { move: [x, z], run, upright, camYaw }. world: LOOK.street. */
  function update(dt, input, world) {
    state.t += dt;
    state.upright += ((input.upright ? 1 : 0) - state.upright) * (1 - Math.exp(-4.5 * dt));
    const amount = Math.hypot(input.move[0], input.move[1]), up = state.upright;
    const top = input.run ? lerp(7, 3.8, up) : lerp(1.7, 1.4, up), want = amount * top;
    state.speed += clamp(want - state.speed, -9 * dt, 4.5 * dt);
    if (amount > 0.05) {
      const to = Math.atan2(input.move[0], -input.move[1]), d = wrap(to - state.heading), rate = lerp(7, 4.5, clamp(state.speed / 7, 0, 1));
      state.heading = wrap(state.heading + clamp(d, -rate * dt, rate * dt));
    }
    const nx = state.x + Math.sin(state.heading) * state.speed * dt, nz = state.z - Math.cos(state.heading) * state.speed * dt;
    [state.x, state.z] = world.collide(nx, nz, 0.45);
    state.phase = (state.phase + (state.speed * dt) / lerp(1.3, 2.6, clamp((state.speed - 1.7) / 5, 0, 1))) % 1;
    const idle = state.speed < 0.2, look = idle ? Math.sin(state.t * 0.43) * Math.sin(state.t * 0.17 + 1) * 0.9 : clamp(wrap(input.camYaw - state.heading), -0.5, 0.5) * 0.4;
    state.head += (look - state.head) * (1 - Math.exp(-3 * dt));
    pose();
  }
  function draw(pass) { const p = pass === 'shadow' ? depth : lit; p.use(); mesh.update(1, inst); mesh.update(2, inst); mesh.update(3, inst); gl.disable(gl.CULL_FACE); mesh.draw(n); gl.enable(gl.CULL_FACE); }
  /* Where the camera looks: a little above the middle of him. */
  const focus = () => [state.x, lerp(0.92, 1.25, state.upright), state.z];

  LOOK.wolf = { state, init, place, update, draw, focus };
})(window);
