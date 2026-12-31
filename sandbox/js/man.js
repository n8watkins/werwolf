/* People with a skin, clothes and hair. The first of them is Tom, the player as a man (js/man_mesh.js); anybody else with a net of the same kind can be hung on the same bones: WW.makePerson(G, which mesh, where it is).
 * The game's man leads: man() in js/figures.js still says how he stands, walks, falls and reaches, by filling a body of cones. read() takes from both ends of each cone where his hips, chest, head, hands and boots are, and Posture hangs the sculpted bones on them.
 * man() stands with bent knees and has a shorter leg; here he stands up straight, so from the hips up everything is up to four units higher than the cones. Boots stay on the spot where the rules have them, and a hand that holds something is where it holds.
 * Spaces and bones: see js/hero.js. Sculpted in metres, forward is -z; on the map a place is (x, height, y) in units, 40 to a metre. */
(function (root) {
  const WW = root.WW, { UNITS, Skeleton, joint, placeRods, thick, numbers, work, v: { add, sub, mul, dot, len, norm, cross, mix, across, clamp, lerp, smooth }, q: { qmul, qrot, qaxis, basis } } = WW.body, { I, THIGH, SHIN, META, TOE, UARM, FARM, EAR, EYE } = WW.parts;
  const { sin, cos, max, min, abs, floor, sqrt, PI, exp, hypot, atan2 } = Math, UP = [0, 1, 0], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], SIDES = ['L', 'R'], wrap = (a) => a - Math.round(a / (PI * 2)) * PI * 2;
  let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), all = (...q) => q.reduce(qmul), away = (q) => [-q[0], -q[1], -q[2], q[3]];
  /* How a body is turned that points up along `up` and has its right along `right`. */
  const frame = (up, right) => basis(up, cross(right, up)), between = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, q = a.map((v, i) => v * (1 - t) + b[i] * s), l = 1 / hypot(...q); return q.map((v) => v * l); };

  // ---- What the cones say ------------------------------------------------------------------------------
  /* b: a body of cones as man() fills it. Gives frames (which way hips, chest and head are turned) and for legs and arms the joints. k: how big he is, 1 for a grown man. */
  function read(b) {
    const P = (part, end) => { const o = part * 8 + (end ? 4 : 0); return [b[o], b[o + 1], b[o + 2]]; }, way = (part) => sub(P(part, 1), P(part, 0)), side = (up, right) => norm(across(right, up));
    const hu = norm(way(I.pelvis)), cu = norm(way(I.hackle)), dr = norm(sub(P(EAR[1], 0), P(EAR[0], 0))), skull = P(I.skull, 0), eyes = mix(P(EYE[0], 0), P(EYE[1], 0), 0.5), du = norm(across(add(mul(way(I.skull), 3.5), mul(sub(eyes, skull), 0.4)), dr)); // up in his head: the cone of the skull leans back a little, the eyes lie before it
    const legs = [0, 1].map((i) => { const hip = P(THIGH[i], 0), knee = P(THIGH[i], 1), ankle = P(SHIN[i], 1), ball = P(META[i], 1), toe = P(TOE[i], 1); return { hip, knee, ankle, ball, toe, long: len(sub(knee, hip)) + len(sub(ankle, knee)) }; });
    const arms = [0, 1].map((i) => { const shoulder = P(UARM[i], 0), elbow = P(UARM[i], 1), wrist = P(FARM[i], 1); return { shoulder, elbow, wrist, long: len(sub(elbow, shoulder)) + len(sub(wrist, elbow)) }; });
    return { hips: mix(legs[0].hip, legs[1].hip, 0.5), up: hu, qh: frame(hu, side(hu, sub(legs[1].hip, legs[0].hip))), qc: frame(cu, side(cu, way(I.yoke))), qd: frame(du, dr), eyes, legs, arms, k: legs[0].long / 33 };
  }

  // ---- Boots -------------------------------------------------------------------------------------------
  /* A boot that stands does not move. The feet of man() go with his pace, which is right as long as he walks on; where he starts, stops or turns on the spot they would slide. So a boot stays where it came down until the cones lift it, or until it is too far from where they
   * want it: then it takes a short step of its own, one foot after the other. Places are where the ball of the foot touches the ground. */
  class Feet {
    constructor() { this.fresh = true; this.f = [0, 1].map(() => ({ at: [0, 0, 0], a: 0, on: true, off: [0, 0, 0], twist: 0, u: 1, secs: 0.3, tall: 0, from: [0, 0, 0], froma: 0, out: [0, 0, 0], outa: 0, lift: 0, was: [0, 0, 0], flat: 0 })); }
    /* legs: from read(). o: { floor, floorAt(x, y), loose: he does not stand on his feet, speed }. Of each boot: out, where its ball is on the ground, outa, which way it points, lift, how high it is over that, on: it stands. */
    step(legs, k, dt, o) {
      const F = this.f, fresh = this.fresh, still = o.speed < 12; this.fresh = false;
      const wants = legs.map((l, i) => { const d = sub(l.toe, l.ball), a = hypot(d[0], d[2]) > 0.8 * k ? atan2(d[2], d[0]) : F[i].outa, high = max(0, l.ball[1] - 1.8 * k - o.floor), at = [l.ball[0], o.loose ? l.ball[1] - 1.8 * k - high : o.floor /* the cones may press a foot into the ground */, l.ball[2]], f = F[i], v = fresh || !(dt > 0) ? 0 : hypot(at[0] - f.was[0], at[2] - f.was[2]) / dt; f.was = at.slice(); f.flat = high < 0.55 * k ? f.flat + dt : 0; if (o.floorAt && !o.loose) at[1] += clamp(o.floorAt(at[0], at[2]) - o.floor, -7, 7); return { at, a, high, down: high < 0.55 * k && (v < max(16, o.speed * 0.5) || f.flat > 0.12) }; }); // down: it is at the ground and has come to rest there
      const miss = F.map((f, i) => { const w = wants[i], far = hypot(f.at[0] - w.at[0], f.at[2] - w.at[2]), turn = abs(wrap(f.a - w.a)); return { far, turn, all: far + 6 * turn }; }), late = miss[0].all > miss[1].all ? 0 : 1;
      for (const i of [late, 1 - late]) {
        const f = F[i], w = wants[i], m = miss[i], other = F[1 - i], free = () => { f.on = false; f.off = sub(f.at, w.at); f.off[1] = 0; f.twist = wrap(f.a - w.a); }; let high = w.high;
        const stride = () => { const far = hypot(f.out[0] - w.at[0], f.out[2] - w.at[2]); f.on = false; f.u = 0; f.from = f.out; f.froma = f.outa; f.low = f.lift; f.secs = clamp(0.18 + 0.011 * far, 0.2, 0.36); f.tall = (1.4 + 0.10 * far) * k; };
        if (fresh || o.loose) { if (f.on && !fresh) free(); const e = fresh ? 0 : exp(-14 * dt); f.off = mul(f.off, e); f.twist *= e; f.on = fresh && !o.loose; f.u = 1; f.out = add(w.at, f.off); f.outa = w.a + f.twist; f.at = f.out; f.a = f.outa; f.lift = high; continue; }
        if (f.on && !still && (high > 0.55 * k || f.short || m.far > 15 * k || m.turn > 1.1)) free(); // the cones lift it, or his leg does not reach it any more
        f.short = false;
        if (f.on && other.on && (still ? m.far > 2.2 * k || m.turn > 0.38 : m.far > 8 * k || m.turn > 0.7)) stride();
        else if (still && !f.on && f.u >= 1) stride(); // he has stopped with this one in the air
        if (f.u < 1) {
          f.u = min(1, f.u + dt / f.secs); const s = smooth(0, 1, f.u); f.out = mix(f.from, w.at, s); f.outa = f.froma + wrap(w.a - f.froma) * s; f.lift = max(sin(PI * f.u) * f.tall, f.low * (1 - s), still ? 0 : high * s); if (f.u === 1) { f.at = f.out; f.a = f.outa; f.off = [0, 0, 0]; f.twist = 0; f.on = still || w.down; if (f.on) f.lift = 0; }
        } else if (!f.on) { const e = exp(-(9 + o.speed * 0.07) * dt); /* the faster he goes, the sooner it has caught up */ f.off = mul(f.off, e); f.twist *= e; f.out = add(w.at, f.off); f.outa = w.a + f.twist; const far = hypot(f.off[0], f.off[2]); f.lift = max(high, 0.4 * k, min(2.6 * k, far * 0.3)); if (w.down && far < 1.6 * k) { f.on = true; f.at = f.out; f.a = f.outa; f.lift = 0; } }
        else { f.out = f.at; f.outa = f.a; f.lift = 0; }
      }
      return F;
    }
  }

  // ---- The posture -------------------------------------------------------------------------------------
  /* STRAIGHT: how far his knees are stretched when he simply stands. MOST: how far a leg may be stretched at all. HEEL, BALL: where the sole touches the ground, metres behind and before the ankle. */
  const STRAIGHT = 0.985, MOST = 0.998, HEEL = 0.040;
  class Posture {
    constructor(K) {
      const J = K.J; this.K = K; this.feet = new Feet(); this.sunk = 0; this.fresh = true; this.loose = 0; this.leg = K.bone('thighR').long + K.bone('shinR').long; this.mid = mix(J.thighL, J.thighR, 0.5);
      const a = J.shinREnd, b = J.toeR; this.foot = { ahead: abs(a[2] - b[2]) * UNITS, high: a[1] * UNITS, ball: b[1] * UNITS }; // the ankle over the ground, and the ball of the foot
    }
    /* b: the cones. o: { floor, floorAt, loose: true in the air, at an edge or dead, speed, a: which way he goes, breath: -1 to 1, look: [to his right, up], gaze: the same for the eyes, over the head's, blink, curl: how far his fingers are drawn in, arms: 0 to 1, they have nothing to do,
     * hold: [left, right] null or { at, dir, back, w }: a hand that lies with its palm at a place, fingers along dir, its back to `back`; steps: the same for his boots, { at: where the ball touches, dir: the toes, up: away from what it stands on, pitch: heel up, wall: 0 to 1 it stands against a wall, w }, while he is loose; kneel, fold: 0 to 1, down on his knees and doubled over; belly: 0 to 1, his left hand held to it; lie: 0 to 1, fallen on his back }. */
    step(b, dt, o) {
      const { K, foot } = this, J = K.J, T = read(b), k = T.k, fresh = this.fresh, B = (n) => K.bone(n), kneel = o.kneel || 0, fold = o.fold || 0, lie = smooth(0.35, 0.95, o.lie || 0), ahead = [cos(o.a), 0, sin(o.a)], right = [-sin(o.a), 0, cos(o.a)], on = (f, h, r) => [o.at[0] + ahead[0] * f + right[0] * r, o.floor + h, o.at[2] + ahead[2] * f + right[2] * r]; this.fresh = false;
      this.loose += ((o.loose ? 1 : 0) - this.loose) * (fresh ? 1 : 1 - exp(-18 * dt)); const F = this.feet.step(T.legs, k, dt, o), loose = this.loose;

      // hips, chest and head. The game's man bends at the waist only; here the hips take their part of it
      let qp = between(T.qh, T.qc, 0.30), qc = T.qc, qd = T.qd; const lean = (by) => frame(add(mul(ahead, sin(by)), [0, cos(by), 0]), right);
      if (fold > 0) { qp = between(qp, lean(0.62), fold); qc = between(qc, lean(1.28 + 0.03 * o.breath), fold); qd = between(qd, lean(1.80), fold); }
      if (lie > 0) qd = all(qd, qaxis(Y, 0.55 * lie), qaxis(X, 0.42 * lie)); // his head has fallen back and rolled to one side
      const look = o.look || [0, 0], calm = 1 - fold; qc = all(qc, qaxis(Y, -look[0] * 0.14 * calm), qaxis(X, 0.012 * o.breath)); qd = all(qd, qaxis(Y, -look[0] * calm), qaxis(X, look[1] * calm));
      const rise = STRAIGHT * this.leg + foot.high - 1.012 * T.legs[0].long; const fast = smooth(90, 170, o.speed); let hips = add(add(T.hips, mul(T.up, rise)), mul(ahead, lerp(3.4 * smooth(10, 60, o.speed), 6.5, fast))); /* his weight goes ahead of his feet: the boot comes down under him, not far in front */ if (kneel > 0) hips = mix(hips, on(-4, 19.2, 0), kneel); if (lie > 0) hips[1] -= 1.3 * lie; /* he is not as thick as the game's man: down to the ground with his back */
      const hipOf = (i) => add(hips, mul(qrot(qp, sub(J['thigh' + SIDES[i]], this.mid)), UNITS));

      // boots: where each touches the ground, how it is turned, and how far the heel is up
      const feet = T.legs.map((l, i) => {
        const f = F[i], e = i ? 1 : -1, td = norm(sub(l.toe, l.ball)), back = sub(l.ankle, l.ball), tn = norm(across(back, td)), flat = [cos(f.outa), 0, sin(f.outa)], w = clamp(kneel * 1.45 - (i ? 0 : 0.45), 0, 1), s = smooth(0, 1, w);
        let fd = loose > 0.001 ? norm(mix(flat, td, loose)) : flat, up = loose > 0.001 ? norm(across(mix(UP, tn, loose), fd)) : UP, at = add([f.out[0], f.out[1], f.out[2]], mul(up, f.lift)), pitch = clamp(atan2(dot(back, tn), -dot(back, td)) - 0.2915, 0, 1.2);
        const far = dot(sub(at, hips), ahead), walk = clamp(o.speed / 60, 0, 1) * (1 - loose) * (1 - 0.55 * smooth(90, 170, o.speed)); if (walk > 0) pitch -= 0.34 * walk * (f.on ? smooth(12, 19, far) : smooth(4, 14, far)); // the heel comes down first
        const q = o.steps && o.steps[i], sw = q ? q.w : 0; if (sw > 0) { at = mix(at, q.at, sw); fd = norm(mix(fd, q.dir, sw)); up = norm(across(mix(up, q.up, sw), fd)); pitch = lerp(pitch, q.pitch, sw); f.off = sub(at, sub(f.out, f.off)); f.off[1] = 0; f.out = at; if (hypot(fd[0], fd[2]) > 0.5) { const a = atan2(fd[2], fd[0]); f.twist = wrap(a - f.outa + f.twist); f.outa = a; } } // from there he goes on when it is over
        if (s > 0) { at = mix(at, on(-15.5, 0, e * 4.6), s); at[1] += sin(PI * w) * 1.6; fd = norm(mix(fd, ahead, s)); up = norm(across(mix(up, UP, s), fd)); pitch = lerp(pitch, 1.15, s); }
        return { at, fd, up, pitch, on: f.on && loose < 0.5 || s > 0.5, low: smooth(2.6 * k, 0.3 * k, f.lift) * (1 - loose), e, held: sw, wall: q ? q.wall : 0 };
      });
      /* Where ankle and ball of a boot are when it is tipped: over the ball with the heel up, or over the heel with the toes up. */
      const tip = (f) => { const p = f.pitch, c = cos(p), s = sin(p), A = foot.ahead, H = foot.high - foot.ball, nose = add(mul(f.fd, c), mul(f.up, -s)), top = add(mul(f.up, c), mul(f.fd, s)); if (p >= 0) { f.ball = add(f.at, mul(f.up, foot.ball)); f.ankle = add(f.ball, add(mul(nose, -A), mul(top, H))); } else { const heel = add(f.at, mul(f.fd, -A - HEEL * UNITS)); f.ankle = add(heel, add(mul(nose, HEEL * UNITS), mul(top, foot.high))); f.ball = add(f.ankle, add(mul(nose, A), mul(top, -H))); } f.nose = nose; };
      const most = this.leg * MOST; let need = 0; for (const f of feet) tip(f);
      if (lie > 0) feet.forEach((f, i) => { const flat = norm([-T.up[0], 0, -T.up[2]]), out = mul(right, f.e), h = hipOf(i), ankle = add(h, add(mul(flat, this.leg * (i ? 0.985 : 0.93)), mul(out, i ? 2.2 : 5))), nose = norm(add(add(mul(UP, 0.80), mul(out, i ? 0.62 : 0.80)), mul(flat, 0.18))); ankle[1] = o.floor + HEEL * UNITS + 0.7; f.ankle = mix(f.ankle, ankle, lie); f.ball = mix(f.ball, add(ankle, add(mul(nose, foot.ahead), mul(flat, foot.high - foot.ball))), lie); f.up = norm(mix(f.up, mul(flat, -1), lie)); f.fd = norm(mix(f.fd, nose, lie)); f.pitch *= 1 - lie; }); // dead he lies on his back, one leg straight, one a little drawn up, his boots fallen outward
      hips = sub(hips, mul(UP, this.sunk)); // first the heel of the hind foot rises, then the hips sink, at once as far as they must and up again in their own time
      feet.forEach((f, i) => { if (loose > 0.5 || kneel > 0.5) return; const h = hipOf(i); while (f.pitch < 1.05 && dot(sub(f.ankle, h), ahead) < 0 && len(sub(f.ankle, h)) > most) { f.pitch += 0.03; tip(f); } }); hips = add(hips, mul(UP, this.sunk));
      feet.forEach((f, i) => { if (loose > 0.5 || !f.on) return; const v = sub(f.ankle, hipOf(i)), flat = hypot(v[0], v[2]), over = -v[1] - sqrt(max(4, most * most - flat * flat)); if (len(v) > most) need = max(need, min(over, 4)); if (over > 2.5) F[i].short = true; });
      this.sunk = fresh ? need : need > this.sunk ? lerp(this.sunk, need, 1 - exp(-40 * dt)) : need + (this.sunk - need) * exp(-9 * dt); hips = sub(hips, mul(UP, this.sunk));
      const pel = add(hips, mul(qrot(qp, sub(J.pelvis, this.mid)), UNITS)); K.from = pel; K.turn('pelvis', pel, qp); K.turn('spine', K.carry('pelvis', J.spine), between(qp, qc, 0.5)); K.turn('chest', K.carry('spine', J.chest), qc);
      K.turn('neck', K.carry('chest', J.neck), between(qc, qd, 0.45)); K.turn('head', K.carry('neck', J.head), qd); const gaze = o.gaze || [0, 0]; for (const s of SIDES) { K.turn('lid' + s, K.carry('head', J['lid' + s]), qmul(qd, qaxis(X, -0.62 * (o.blink || 0) + gaze[1] * 0.5))); K.turn('eye' + s, K.carry('head', J['eye' + s]), all(qd, qaxis(Y, -gaze[0]), qaxis(X, gaze[1]))); }

      feet.forEach((f, i) => {
        const s = SIDES[i], hip = K.carry('pelvis', J['thigh' + s]), l = T.legs[i], thigh = B('thigh' + s), shin = B('shin' + s); let v = sub(f.ankle, hip), d = len(v); if (d > most * (f.on ? 1.02 : 1)) { const by = mul(v, most / d - 1); f.ankle = add(f.ankle, by); f.ball = add(f.ball, by); d = most; } // a leg in the air is only so long: the boot comes along
        const bent = across(sub(l.knee, l.hip), norm(sub(l.ankle, l.hip))), front = norm(add(mul(bent, clamp(len(bent) / 3, 0, 1) / (len(bent) || 1)), add(mul(f.fd, 0.45), add(mul(ahead, 0.35 + kneel), mul(right, f.e * (0.08 + 0.9 * lie)))))), pole = f.held ? norm(mix(front, norm(add(cross(right, norm(v)), mul(right, f.e * (0.15 + 0.55 * f.wall)))), f.held)) : front /* over an edge a leg goes every way, and his knee turns with it */, g = clamp(d / (this.leg - 0.02), 1, 1.09), knee = joint(hip, f.ankle, thigh.long * g, shin.long * g, pole), hind = mul(norm(across(pole, norm(sub(f.ankle, hip)))), -1);
        K.set('thigh' + s, hip, sub(knee, hip), hind, g); K.set('shin' + s, knee, sub(f.ankle, knee), hind, g); K.set('foot' + s, f.ankle, sub(f.ball, f.ankle), f.up); const give = f.pitch <= 0 || !f.on ? (f.pitch <= 0 ? 1 : 0.55) : 0; K.set('toe' + s, f.ball, give ? add(mul(f.fd, cos(f.pitch * give)), mul(f.up, -sin(f.pitch * give))) : f.fd, f.up); f.knee = knee;
      });
      this.arms(T, o, { qp, qc, ahead, right, fold, on, lie }); return T;
    }
    arms(T, o, { qp, qc, ahead, right, fold, on, lie }) {
      const { K } = this, J = K.J, chest = K.bone('chest').at, pel = K.bone('pelvis').at, drawn = K.melt ? smooth(0.12, 0.50, K.melt.far) : 0; // while he goes over into the wolf he draws the hand on the ground in to his breast: left out there it would be the last of him, a hand without a man
      for (let i = 0; i < 2; i++) {
        const s = SIDES[i], e = i ? 1 : -1, A = T.arms[i], up = K.bone('upper' + s), fore = K.bone('fore' + s), hand = K.bone('hand' + s), L = up.long + fore.long, goes = norm(sub(A.wrist, A.shoulder)), clav = K.carry('chest', J['clav' + s]); let h = o.hold && o.hold[i];
        const belly = max(fold, o.belly || 0); if (i ? fold > 0 : belly > 0) h = i ? { at: mix(on(18, 1.0, 7.5), on(9, 21, 4), drawn), dir: norm(add(mul(ahead, 0.9 - 0.7 * drawn), mul(right, 0.35 - 0.9 * drawn))), back: norm(mix(UP, ahead, drawn)), w: fold } : { at: K.carry('spine', [0.075, 1.170, -0.195]), dir: qrot(K.bone('spine').skin, norm([1, -0.18, 0.12])), back: qrot(K.bone('spine').skin, norm([-0.1, 0.1, -1])), w: belly }; // one hand on the ground, the other arm round his belly
        const w = h ? h.w : 0; if (h) h = { at: h.at, dir: h.dir, back: norm(across(h.back, h.dir)) };
        // the shoulder goes up with an arm that is raised, and forward with one that reaches
        const palmAt = (S) => sub(add(h.at, mul(h.back, 0.9)), mul(h.dir, hand.long * 0.80)), to = w ? norm(mix(goes, norm(sub(palmAt(), K.carry('chest', J['upper' + s]))), w)) : goes, high = smooth(-0.35, 1, dot(to, qrot(qc, Y))), reach = max(0, -dot(to, qrot(qc, Z)));
        const qk = all(qc, qaxis(Y, e * (0.05 + 0.30 * reach)), qaxis(Z, e * (0.55 * high + 0.018 * o.breath - 0.03))); K.turn('clav' + s, clav, qk); const sh = K.carry('clav' + s, J['upper' + s]);
        let to0 = mul(sub(A.wrist, A.shoulder), L / A.long); if (o.arms > 0) { // arms with nothing to do: walking they swing nearly straight, running with the elbow at a right angle, the hand between hip and breast
          const f = dot(to0, ahead), out = dot(to0, right), run = smooth(110, 180, o.speed) * o.arms, walk = smooth(5, 45, o.speed) * o.arms, th = atan2(f, -to0[1]), l = L * lerp(0.985, 0.945, smooth(-0.3, 0.6, th)), t = clamp((f + 4) / 24, 0, 1), way = (a, h) => add(add(mul(ahead, a), mul(right, out)), [0, h, 0]);
          to0 = mix(mix(to0, way(sin(th) * l, -cos(th) * l), walk), way(lerp(-3, 14, t), lerp(-16.5, -9, t * t)), run); if (run > 0) to0 = add(to0, mul(right, -e * 4 * t * run)); }
        let wrist = add(sh, to0), pole = across(sub(A.elbow, A.shoulder), goes); pole = add(pole, mul(qrot(qc, [e * 0.25, -0.1, 1]), 0.6));
        { const p = mul(qrot(away(qp), sub(wrist, pel)), 1 / UNITS), side = e * p[0], wide = 0.265 * smooth(0.24, 0.02, p[1]) * smooth(-0.34, -0.14, p[2]) * smooth(0.30, 0.12, p[2]); if (side < wide) wrist = add(wrist, mul(qrot(qp, X), e * (wide - side) * UNITS)); } // clear of hips, belt and pouch
        if (lie > 0) { const low = add(sh, add(mul([-T.up[0], 0, -T.up[2]], L * (i ? 0.80 : 0.50)), mul(right, e * L * (i ? 0.45 : 0.66)))); low[1] = o.floor + 1.9; wrist = mix(wrist, low, lie); pole = mix(norm(pole), norm(add(mul(right, e), [0, -0.25, 0])), lie); }
        if (w) { wrist = mix(wrist, palmAt(), w); pole = mix(norm(pole), norm(add(mul(right, e * 0.9), add(mul(ahead, -0.5), [0, -0.5, 0]))), w); }
        const v = sub(wrist, sh), d = len(v), g = clamp(d / (L - 0.03), 1, 1.09); if (d > L * 1.09) wrist = add(sh, mul(v, (L * 1.09) / d)); const el = joint(sh, wrist, up.long * g, fore.long * g, pole), way = norm(sub(wrist, sh)), hinge = norm(across(pole, way));
        K.set('upper' + s, sh, sub(el, sh), K.lean('chest', 'upper' + s, sub(el, sh), hinge, 0.55), g); const fd = norm(sub(wrist, el)); K.set('fore' + s, el, fd, hinge, g);
        // a free hand hangs on from the forearm, a little bent, the palm to his thigh; its ref is the side of the little finger
        const small = norm(across(hinge, fd)), inward = mul(cross(fd, small), e); let hd = norm(add(fd, add(mul(small, 0.05), mul(inward, 0.10)))), ref = norm(add(mul(small, 0.95), mul(inward, 0.28))), curl = o.curl === undefined ? 0.28 : o.curl; if (w) { const r = cross(mul(h.back, -e), h.dir); hd = norm(mix(hd, h.dir, w)); ref = norm(mix(ref, r, w)); curl = lerp(curl, 0.12, w); } if (lie > 0) { hd = norm([hd[0], hd[1] * (1 - lie), hd[2]]); curl *= 1 - 0.6 * lie; } // on the ground a hand lies flat and open
        K.set('hand' + s, wrist, hd, ref); ref = norm(across(ref, hd)); const palm = mul(cross(hd, ref), e), bend = (c) => add(mul(hd, cos(c)), mul(palm, sin(c))); K.set('finger' + s, K.end('hand' + s), bend(curl), ref); K.set('ends' + s, K.end('finger' + s), bend(curl * 2.1), ref);
      }
    }
  }

  // ---- His face ----------------------------------------------------------------------------------------
  /* He looks about him when he stands, and where he goes when he goes. The eyes are there in a twentieth of a second and the head comes after them; he blinks every few seconds and often as he looks elsewhere. All to his right and up, radians. */
  class Face {
    constructor() { Object.assign(this, { t: 0, aim: [0.1, -0.06], due: 1.2, age: 1, look: [0, 0], gaze: [0, 0], stray: [0, 0], strayDue: 0, blink: 0, blinkDue: 1.4, breath: 0, pant: 0.05, phase: 0, out: false }); }
    /* o: { still, turn: how he turns, fast: 0 to 1, see: null or [right, up] to somebody he looks at, shut: 0 to 1, hard: he labours }. */
    step(dt, o) {
      this.t += dt; this.due -= dt; this.age += dt; const slow = (rate) => 1 - exp(-rate * dt);
      if (o.see) { if (abs(o.see[0] - this.aim[0]) > 0.25) this.age = 0; this.aim = [clamp(o.see[0], -1.1, 1.1), clamp(o.see[1], -0.45, 0.35)]; this.due = 1; }
      else if (!o.still) { this.aim = [clamp(o.turn * 0.16, -0.7, 0.7), -0.05 + 0.04 * o.fast]; this.age = 1; this.due = min(this.due, 1); }
      else if (this.due < 0) { const far = rnd() < 0.3; this.aim = [clamp((rnd() - 0.5) * (far ? 1.9 : 0.9), -0.85, 0.85), -0.07 + 0.16 * (rnd() - 0.5) - (rnd() < 0.15 ? 0.16 : 0)]; this.due = 1.8 + 4.5 * rnd(); this.age = 0; if (rnd() < 0.7) this.blinkDue = min(this.blinkDue, 0.04); }
      const come = smooth(0.08, 0.35, this.age); this.look = [this.look[0] + (this.aim[0] * 0.87 - this.look[0]) * slow(3.6 * come), this.look[1] + (this.aim[1] * 0.9 - this.look[1]) * slow(3.2 * come)];
      if ((this.strayDue -= dt) < 0) { this.stray = [(rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.05]; this.strayDue = 0.25 + 1.3 * rnd(); } const at = [0, 1].map((i) => clamp(this.aim[i] - this.look[i] + this.stray[i], i ? -0.28 : -0.55, i ? 0.22 : 0.55)); this.gaze = this.gaze.map((v, i) => v + (at[i] - v) * slow(55));
      this.blinkDue -= dt; const lid = this.blinkDue < 0 ? sin(PI * clamp(-this.blinkDue / 0.17, 0, 1)) : 0; if (this.blinkDue < -0.17) this.blinkDue = 1.6 + 3.4 * rnd(); this.blink = max(lid, o.shut || 0);
      const hard = max(o.fast > 0.5 ? 1 : 0.05, o.hard || 0); this.pant += (hard - this.pant) * slow(hard > 0.5 ? 0.9 : 0.16); this.phase += dt * (1.7 + 4.6 * this.pant); const was = this.breath; this.breath = sin(this.phase) * (o.dead ? 0 : 1) * (0.8 + 0.5 * this.pant); this.out = this.breath < was && !o.dead;
    }
  }

  // ---- What he is made of --------------------------------------------------------------------------------
  /* 0 skin, 1 linen, 2 wool, 3 leather, 4 iron, 5 wood, 6 the eyes (uv: which way of the ball). His pictures: how the sculpted surface leans away from the net's; his colours, as roots; how deep a place lies and how smooth it is.
   * What is finer than the pictures, threads and pores, is reckoned out, and gone where it would flicker. */
  const BODY = {
    vertex: `uniform vec4 uSway; layout(location=6) in vec2 aUV; out vec3 vRest, vNb, vRx, vRy; out vec2 vUV; flat out int vKind; // uSway: how the air of his own way pulls at loose cloth, units; w: his breath
      vec3 rest() { return aPos; }
      void more(inout vec3 p, vec3 n) {
        int k = int(aBone.w + .5); float arm = smoothstep(.22, .30, abs(aPos.x)), loose = k == 1 ? .35 * smoothstep(1.49, 1.54, aPos.y) + arm * (.25 + .35 * smoothstep(1.32, 1.20, aPos.y)) : k == 2 ? .30 * smoothstep(.46, .38, aPos.y) : 0.;
        p += uSway.xyz * loose * (.6 + .4 * sin(aPos.y * 40. + aPos.x * 25.)); if (k == 1 || k == 3 || k == 5) p += turn(vec3(0., .25, -1.)) * (uSway.w * .14 * smoothstep(1.08, 1.32, aPos.y) * smoothstep(1.52, 1.40, aPos.y) * (1. - arm));
        vRest = aPos; vNb = aNor; vRx = turn(vec3(1., 0., 0.)); vRy = turn(vec3(0., 1., 0.)); vUV = aUV; vKind = k; }`,
    matter: `uniform sampler2D uNormalMap, uColourMap, uDetailMap; uniform float uMapped, uTexels; uniform vec4 uFace[6]; in vec3 vRest, vNb, vRx, vRy; in vec2 vUV; flat in int vKind;
      /* The bridge of his nose and his two brows throw shadows on his face that no map of the whole street can hold: three rods, from the body's middle, units. */
      float faceShade(vec3 P, vec3 l) {
        float lit = 1.; if (distance(P, uFace[0].xyz) > 6.4) return lit;
        for (int i = 0; i < 3; i++) {
          vec4 A = uFace[i * 2]; vec3 a = A.xyz, ab = uFace[i * 2 + 1].xyz - a, w = P - a; float r = A.w, own = length(w - ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.)), free = smoothstep(r * .95, r * 1.35, own);
          float b = dot(ab, l), c = dot(ab, ab), d = dot(w, l), e = dot(w, ab), den = c - b * b, s = clamp((e - b * d) / max(den, 1e-5), 0., 1.), t = max(b * s - d, 0.), gap = length(w + l * t - ab * s);
          lit *= 1. - free * (1. - clamp((gap - r * .50 + t * .16) / (r * .45 + t * .42), 0., 1.)) * smoothstep(0., .16, t);
        }
        return lit;
      }
      void made(inout vec3 N, vec3 V, inout Matter s, inout vec3 glow, inout float a) {
        int k = vKind;
        if (k == 6) { // a moist ball in the shade of the upper lid: white with a little red, a dark brown iris with streaks, the pupil
          vec2 q = vUV * 2. - 1.; float r = length(q), soft = fwidth(r) + .012, spin = atan(q.y, q.x), streak = vnoise(vec3(cos(spin), sin(spin), 0.) * 9. + r * 2.) * .6 + vnoise(vec3(cos(spin), sin(spin), 0.) * 23.) * .4;
          vec3 white = mix(vec3(.46, .40, .345), vec3(.36, .18, .135), smoothstep(.55, 1., r) * .75 + .25 * smoothstep(.62, .8, vnoise(vec3(q * 9., 1.)))), iris = mix(vec3(.080, .040, .019), vec3(.020, .011, .007), smoothstep(.26, .47, r)) * (.45 + 1.1 * streak), c = mix(vec3(.004), mix(iris, white, smoothstep(.485 - soft, .485 + soft, r)), smoothstep(.19 - soft, .19 + soft, r));
          float lid = smoothstep(.34, -.02, q.y) * .80 + .20; s = Matter(c * smoothstep(1.15, .55, r), .10, .040, 1., lid * .9); gVeil = faceShade(vP - uFrom, uSun.xyz) * lid; return;
        }
        vec3 Ng = N, d = vec3(1., .2, .5), c = k == 0 ? vec3(.40, .22, .14) : k == 1 ? vec3(.42, .34, .22) : vec3(.05, .036, .026);
        if (uMapped > .5) { vec3 nb = normalize(normalize(vNb) + (texture(uNormalMap, vUV).xyz * 2. - 1.) * 1.05), x = normalize(vRx), y = normalize(vRy - x * dot(vRy, x)); N = normalize(x * nb.x + y * nb.y + cross(x, y) * nb.z); d = texture(uDetailMap, vUV).xyz; c = texture(uColourMap, vUV).rgb; c *= c; }
        vec2 m = vUV / uTexels; float wide = length(fwidth(m)), fine = smoothstep(.0011, .00035, wide), grain = 0., gl = d.y, noon = smoothstep(.9, 1.8, uSunC.g); findRoom(vP); if (gRoom > 0.) noon = 0.; s.ao = d.x * d.x * .55 + d.x * .45; // noon: by day, out of doors, the bright ground throws light back at him, into folds and hollows and on the side away from the sun; without it his dark clothes run together into one black shape
        if (k == 1) { float near = smoothstep(.00046, .00020, wide); vec2 t = sin(m * 5712.) * .5 + .5; grain = (t.x * t.y - .25) * near + .35 * (vnoise(vec3(m * 420., 1.)) - .5) * fine; c *= 1. + grain * .55; }
        else if (k == 2) { grain = (vnoise(vec3(m * vec2(1900., 1100.), 2.)) + sin((m.x + m.y) * 3700.) * .25 - .5) * fine; c *= 1.5 + grain * 1.2; s.ao = mix(s.ao, 1., .35 * noon) * (1. + 1.7 * noon); }
        else if (k == 0) { float p = vnoise(vec3(m * 1050., 3.)), q = vnoise(vec3(m * 2100., 5.)), old = vnoise(vec3(m * 260., 8.)) * .6 + vnoise(vec3(m * 560., 6.)) * .4; grain = ((p - .5) * 1.5 + (q - .5)) * fine; c *= 1. + vec3(.12, .20, .23) * grain - .30 * smoothstep(.66, .90, p) * fine; c *= 1. + vec3(.24, .33, .36) * (old - .5); grain += (old - .5) * .9 * fine; } // skin that has seen weather
        else { grain = (vnoise(vec3(m * 1300., 3.)) - .5) * fine; c *= (k == 3 ? 1.4 : 1.) + grain * .5; s.ao = mix(s.ao, 1., .35 * noon) * (1. + 1.2 * noon); }
        N = normalize(N + (vRx * grain + vRy * (vnoise(vec3(m * (k == 0 ? 1050. : 1500.), 7.)) - .5) * fine) * (k == 0 ? .42 : .22));
        float rain = max(uWet.x, uWet.y); // how wet it is tonight: a dry day leaves him dry
        if (k == 0) { // light goes into skin, red farthest: red sees the broad form, blue every pore
          float beads = rain * smoothstep(.62, .80, vnoise(vRest * vec3(210., 120., 210.))) * smoothstep(-.3, .5, N.y) * fine; gl = clamp(max(gl * (.55 + .9 * vnoise(vec3(m * 420., 9.))), beads), 0., 1.); s.rough = mix(mix(.60, .33, gl), .17, beads * .8); s.f0 = .028; s.gloss = .35 + .65 * gl; gSoak = vec3(.225, .175, .155); gBroad = Ng; gVeil = mix(faceShade(vP - uFrom + Ng * .04, uSun.xyz), 1., .35 * noon); s.ao = mix(s.ao, 1., .35 * noon) * (1. + .45 * noon);
        } else if (k == 1) { float damp = mix(.12, 1., rain) * smoothstep(-.10, .62, Ng.y + (vnoise(vRest * 21.) - .5)) * smoothstep(1.18, 1.40, vRest.y); c *= mix(vec3(.92), vec3(.52, .45, .40), damp); s.rough = mix(.85, .42, damp); s.f0 = .02 + .015 * damp; s.gloss = .15 + .6 * damp; } // rain has soaked his shoulders
        else if (k == 2) { s.rough = .9; s.f0 = .02; s.gloss = .12; } else if (k == 3) { s.rough = mix(.72, .36, gl); s.f0 = .04; s.gloss = .3 + .6 * gl; } else if (k == 4) { s.rough = mix(.6, .28, gl); s.f0 = .45; s.gloss = .5 + .5 * gl; c *= .35; } else { s.rough = .55; s.f0 = .04; s.gloss = .5; }
        s.c = c;
      }`,
  };
  /* His hair: each lock is a line of seven places with a width, drawn as one strip that turns to the viewer; many hairs are in its picture. Lit at its corners as the wolf's coat is, for the locks lie over each other. */
  const LOCK = {
    corner: `uniform vec4 uBone[64], uGrow[64], uLook, uSway; uniform vec3 uFrom, uMid; uniform int uHeld[7]; uniform float uWide, uPixel; // uHeld: which bone each kind of hair grows on; uMid: the middle of his skull, sculpted; uPixel: how wide a dot of the picture is at a distance of 1
      layout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC; layout(location=3) in vec4 aD; layout(location=4) in vec4 aE; layout(location=5) in vec4 aF; layout(location=6) in vec4 aG;
      layout(location=7) in vec2 aK;    // how far along, which side
      layout(location=8) in vec4 aLook; // how light; 0 head, 1 beard, 2 brow, 3 and 4 lashes, 5 and 6 forearms; which picture; how deep under others
      out vec3 vP, vDiff, vSun, vGloss, vSoft, vSheen, vRim, vK; flat out vec4 vL; vec4 qr, qd;
      vec3 turn(vec3 v) { return v + 2. * cross(qr.xyz, cross(qr.xyz, v) + qr.w * v); }
      vec3 place(vec3 p, int b) { p *= 40.; vec4 g = uGrow[b], h = uGrow[b + 1]; p += g.xyz * (g.w * clamp(dot(p, g.xyz) - h.x, 0., h.y)); return turn(p) + 2. * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz)); }
      void main() {
        int k = int(aLook.y + .5), b = uHeld[k] * 2, n = min(int(aK.x * 6.), 5); qr = uBone[b]; qd = uBone[b + 1]; float t = aK.x, f = t * 6. - float(n); vec4 c[7] = vec4[7](aA, aB, aC, aD, aE, aF, aG), p0 = c[max(n - 1, 0)], p1 = c[n], p2 = c[n + 1], p3 = c[min(n + 2, 6)];
        vec4 u = p2 - p0, v = 2. * p0 - 5. * p1 + 4. * p2 - p3, w = 3. * p1 - p0 - 3. * p2 + p3, at = .5 * (2. * p1 + (u + (v + w * f) * f) * f); vec3 T = normalize(turn(u.xyz + (2. * v.xyz + 3. * w.xyz * f) * f) + 1e-6), p = place(at.xyz, b), from = turn(at.xyz - uMid);
        if (k == 0) { vec3 mid = place(uMid, b), q = p + uSway.xyz * t * t - mid; p = mid + q * max(1., length(p - mid) / max(length(q), .01)); } // it swings, and never into his head
        vec3 V = uEye.xyz - uFrom - p; float D = length(V); V /= D; vec3 S = normalize(cross(T, V) + 1e-6); float wide = at.w * 40. * (k == 0 ? uWide : sqrt(uWide)), least = D * uPixel * .5; p += S * aK.y * max(wide, least); // never thinner than a dot, but fainter
        vP = uFrom + p; gl_Position = uVP * vec4(vP, 1.); vK = vec3(aK.y, t, min(wide / least, 1.)); vL = vec4(aLook.x, float(k), aLook.z, aLook.w);
        vec3 N = normalize((k > 4 ? V + vec3(0., .4, 0.) : normalize(from)) + V * .25), L = uSun.xyz; float o = among(p, N) * mix(.55, 1., smoothstep(0., .4, t)) * (1. - .72 * aLook.w), noon = smoothstep(.9, 1.8, uSunC.g), tl = dot(T, L), tv = dot(T, V), sl = sqrt(max(1. - tl * tl, 0.)), sv = sqrt(max(1. - tv * tv, 0.)), e = pow(1. - clamp(dot(N, V), 0., 1.), 2.6), su = sqrt(max(1. - T.y * T.y, 0.)); findRoom(vP); if (gRoom <= 0.) o *= 1. + .9 * noon; // see noon in BODY
        vec3 sun = uSunC.rgb * (clamp(dot(N, L) * .6 + .4, 0., 1.) * min(o, 1.)); vSun = sun * sl; vGloss = sun * pow(max(sl * sv - tl * tv, 0.), 60.); vSoft = sun * pow(max(sl * sv - (tl + .12) * tv, 0.), 14.); vec3 l = lamps(vP, N) * mix(.4, 1., o);
        if (gRoom > 0.) { vDiff = within(vP, N) * .9 * o + l; vSheen = l * .10 + within(vP, N) * .03 * o; vRim = uRim.rgb * uLook.x * e * .05; }
        else { vec2 q = open(vP, vec2(0.)); vDiff = mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * q.x * (1.05 + uLand.w * exp(-D / 420.)) * o + l + spill(vP, N); su *= su; su *= su; vSheen = l * .10 + uSky.rgb * (su * su * smoothstep(-.1, .9, N.y) * .09 * q.x * min(o, 1.) * (1. - .5 * noon)); vSun *= mix(.3, 1., q.y); vRim = uRim.rgb * uLook.x * e * (.10 + .90 * max(N.y, 0.)) * mix(.4, 1., o); }
      }`,
    dot: `uniform sampler2D uHair; uniform float uSoft; uniform vec4 uLook, uHurt; in vec3 vP, vDiff, vSun, vGloss, vSoft, vSheen, vRim, vK; flat in vec4 vL; out vec4 o;
      void main() {
        float edge = melt(vP); if (edge < 0. || uLook.y > 0. && uLook.y > ign(gl_FragCoord.xy)) discard;
        float t = vK.y; int k = int(vL.y + .5); vec2 uv = vec2((vL.z + (k > 0 ? 4. : 0.) + clamp(vK.x * .5 + .5, .02, .98)) * .125, clamp(t * .96 + .02, .02, .98)), far = fwidth(uv * vec2(1024., 256.)); vec4 q = texture(uHair, uv); float lod = log2(max(max(far.x, far.y), 1.)), tone = vL.x; // small pictures of hair are thin: made up for
        bool one = k > 2; /* a single hair, not a lock */ float own = k == 0 ? .30 + 1.15 * tone : 1.; // each lock light or dark for itself, or his head is a smooth cap from some way off
        float a = k > 4 ? .50 - .28 * t : one ? 1. : q.a * (1. + lod * .22) * smoothstep(0., k == 0 ? .09 : .16, t); if (uSoft > .5) { a *= vK.z; if (a < .06) discard; } else if (a < .42) discard;
        vec3 c = mix(vec3(.0060, .0046, .0037), vec3(.0170, .0122, .0095), tone * .55 + q.r * .5) * (mix(.45, 1.1, smoothstep(0., .45, t)) * own); if (k == 1) c = mix(vec3(.0100, .0072, .0054), vec3(.0430, .0290, .0200), tone * tone * .75 + q.r * .3) * mix(.6, 1.15, t); if (k == 2) c = mix(vec3(.0070, .0052, .0042), vec3(.018, .0125, .0092), tone); if (one) c = k > 4 ? vec3(.042, .027, .018) : vec3(.0060, .0045, .0038);
        c = mix(c, uHurt.rgb, uHurt.a); vec3 z = (uSM * vec4(vP + uSun.xyz * 1.2, 1.)).xyz; vec2 g = abs(z.xy - .5); float s = max(g.x, g.y) < .49 ? soft(uShadow, z, uMap.z) : 1.;
        c = c * (vDiff + vSun * (1.4 * s)) + (vGloss * .05 + c * vSoft * 2.) * ((.2 + q.r) * s) + vSheen * (.10 + .55 * q.r) * (k == 0 ? 1. : .4); c = c * dim(edge) + vRim * (.35 + .8 * q.r) * (.5 * own * own);
        vec3 v = vP - uEye.xyz; float d = length(v); findRoom(vP); o = show(gRoom > 0. ? c : air(c, vP, v / d, d)); o.a = uSoft > .5 ? smoothstep(.10, .62, a) : 1.;
      }`,
  };
  const KINDS = { body: BODY, lock: LOCK };
  /* Eight pictures side by side, root at the top. The first four: a lock of the head, many fine hairs that draw together. The last four: a tuft of beard, half a dozen coarse hairs that part. r: how light, g: how it leans, a: where hair is. */
  function* hairPicture() {
    const W = 1024, H = 256, px = new Uint8Array(W * H * 4), one = W / 8; seed = 7; for (let i = 0; i < W * H; i++) { px[i * 4] = 110; px[i * 4 + 1] = 128; }
    for (let b = 0; b < 8; b++) for (let i = 0, coarse = b > 3, many = coarse ? 6 : 30; i < many; i++) {
      if (!(i & 7)) yield; const x0 = coarse ? one * (0.5 + (rnd() - 0.5) * 0.80) : 5 + rnd() * (one - 10), end = coarse ? 0.55 + 0.45 * rnd() : 0.60 + 0.40 * rnd(), wide = coarse ? 2.2 + 1.6 * rnd() : 1.5 + 2.3 * rnd(), light = 40 + 200 * rnd(), bend = (rnd() - 0.5) * (coarse ? 26 : 22), ph = rnd() * 6, meet = coarse ? (x0 - one / 2) * (rnd() - 0.55) * 0.7 : (one / 2 - x0) * (0.10 + 0.40 * rnd());
      for (let y = 0; y < H; y++) { const t = y / H; if (t > end) break; const x = x0 + (coarse ? bend * t * t : bend * sin(t * 3 + ph) * t) + meet * t * t, w = wide * (1 - 0.8 * smooth(end - 0.40, end, t)) * (0.7 + 0.3 * smooth(0, 0.1, t)); for (let c = floor(x - w - 1); c <= x + w + 1; c++) { if (c < 1 || c >= one - 1) continue; const a = clamp(w - abs(c - x) + 0.5, 0, 1), o = (y * W + b * one + c) * 4; if (a * 255 > px[o + 3]) { px[o + 3] = a * 255; px[o] = light; px[o + 1] = clamp(128 + ((c - x) / w) * 90, 0, 255); } } }
    }
    return { px, w: W, h: H };
  }
  const POINTS = 7;
  /* Where his beard ends on the cheek it does not end like a carpet. For the tufts there: how close to the edge each one is, 0 to 1, and where beyond it a thin one or two stand alone, as ways from the tuft along the skin (net). */
  function* cheeks(n, look, spot, net) {
    const R = 0.011, cells = new Map(), key = (p) => floor(p[0] / R) * 1e6 + floor(p[1] / R) * 1e3 + floor(p[2] / R), all = [], out = new Map(); for (let i = 0; i < n; i++) if (look[i * 4 + 1] === 1) { const p = spot(i, 0), k = key(p); all.push([i, p]); if (cells.has(k)) cells.get(k).push(p); else cells.set(k, [p]); } if (!all.length) return null; yield;
    const skin = []; for (let v = 0; v < net.n; v++) { const x = net.pos[v * 3], y = net.pos[v * 3 + 1], z = net.pos[v * 3 + 2]; if (net.bone[v * 4 + 3] === 0 && y > 1.60 && y < 1.72 && abs(x) > 0.028 && z < 0.01) skin.push(v); } yield; let done = 0;
    for (const [i, p] of all) {
      if (!(++done & 127)) yield; if (abs(p[0]) < 0.034) continue; let m = 0, c = [0, 0, 0]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (const q of cells.get(key([p[0] + a * R, p[1] + b * R, p[2] + d * R])) || []) { const w = sub(q, p); if (len(w) < R) { m++; c = add(c, w); } }
      const off = mul(c, -1 / (m * R)), edge = smooth(0.06, 0.34, len(off)); if (edge < 0.05 || off[1] < 0.25 * len(off)) continue; const way = norm(off), stray = []; // the middle of its neighbours lies away from the edge
      for (let k = 0; k < 2; k++) { if (rnd() > 0.45 * edge) continue; const to = add(add(p, mul(way, 0.0015 + 0.0075 * rnd() * rnd())), [0, (rnd() - 0.5) * 0.004, (rnd() - 0.5) * 0.004]); let best = 1, at = -1; for (const v of skin) { const d = hypot(net.pos[v * 3] - to[0], net.pos[v * 3 + 1] - to[1], net.pos[v * 3 + 2] - to[2]); if (d < best) { best = d; at = v; } } if (best > 0.008) continue; const N = [net.nor[at * 3], net.nor[at * 3 + 1], net.nor[at * 3 + 2]], h = dot(sub(to, [net.pos[at * 3], net.pos[at * 3 + 1], net.pos[at * 3 + 2]]), N); stray.push(sub(sub(to, mul(N, h - 0.0002)), p)); }
      out.set(i, { edge, stray });
    }
    return out;
  }
  /* The locks of one part of him, one row of numbers each, shuffled: any first part of them is an even share. They are packed as places from `at`, forward positive, each less than the two before it lead one to expect. */
  function* locks(h, at, net) {
    const r = h.rows, unit = h.unit, P = yield* numbers(Int16Array, h.data, h.strips * r, 4), look = yield* numbers(Uint8Array, h.look, h.strips, 4), first = P.slice(0, 4); at = h.at || at;
    for (let v = 1, i = 4; v < h.strips * r; v++) for (let c = 0; c < 4; c++, i++) P[i] = P[i - 4] + P[i] - first[c]; yield; seed = 11;
    const spot = (i, j) => { const o = (i * r + j) * 4; return [at[0] + P[o] * unit, at[1] + P[o + 1] * unit, at[2] - P[o + 2] * unit]; }, order = []; // of each lock to be: which one it is made of, how broad, how long, how much lighter, where to, how far it leaves its place at root and tip
    const thin = yield* cheeks(h.strips, look, spot, net); for (let i = 0; i < h.strips; i++) {
      const kind = look[i * 4 + 1], p = spot(i, 0), tip = spot(i, r - 1); if (kind === 2 && abs(p[0]) >= 0.045 + 0.006 * rnd()) continue; // his brows end where the bone does, not at the temples
      if (kind === 0 && tip[2] < -0.080 && tip[1] < 1.772) { const e = norm([-(p[2] + 0.03), 0, p[0]]), w = abs(P[(i * r + (r >> 1)) * 4 + 3]) * unit; for (let j = -1; j < 2; j++) order.push({ i, wide: 0.34 + 0.12 * rnd(), long: 0.72 + 0.28 * rnd(), light: 0.04 + 0.16 * rnd(), way: e, root: w * 0.6 * j, tip: w * (1.5 * j + 1.6 * (rnd() - 0.5)) }); continue; } // over his forehead each lock parts into three thin ones
      const t = thin && thin.get(i); if (!t) { order.push({ i, wide: 1, long: 1, light: 0 }); continue; } if (rnd() > 0.8 * t.edge) order.push({ i, wide: 1 - 0.55 * t.edge, long: 1 - 0.35 * t.edge, light: 0.2 * t.edge }); for (const s of t.stray) order.push({ i, wide: 0.45 + 0.15 * rnd(), long: 0.5 + 0.3 * rnd(), light: 0.3, way: s, root: 1, tip: 1 });
    }
    const n = order.length, at7 = Array.from({ length: POINTS }, () => new Float32Array(n * 4)), L = new Float32Array(n * 4); for (let i = n - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)), o = order[i]; order[i] = order[j]; order[j] = o; }
    for (let i = 0; i < n; i++) {
      if (!(i & 255)) yield; const O = order[i], s = O.i * r, g = (j, c) => P[(s + clamp(j, 0, r - 1)) * 4 + c];
      for (let q = 0; q < POINTS; q++) { const u = q / (POINTS - 1), x = u * (r - 1) * O.long, off = O.way ? mul(O.way, lerp(O.root, O.tip, u)) : [0, 0, 0], j = min(r - 2, floor(x)), f = x - j, p = [0, 1, 2, 3].map((c) => { const a = g(j - 1, c), b = g(j, c), d = g(j + 1, c), e = g(j + 2, c); return 0.5 * (2 * b + (d - a + (2 * a - 5 * b + 4 * d - e + (3 * b - a - 3 * d + e) * f) * f) * f) * unit; }); at7[q].set([at[0] + p[0] + off[0], at[1] + p[1] + off[1], at[2] - p[2] + off[2], max(0, p[3]) * O.wide], i * 4); }
      const o = O.i * 4; L.set([min(1, look[o] / 255 + O.light), look[o + 1], look[o + 2] >> 6, look[o + 3] / 255], i * 4);
    }
    return { n, r, at: at7, look: L };
  }
  /* His limbs and body as rods, for the shade they throw on each other; and his face, for the shade of nose and brows: from, to, how thick, in the head's own thousandths of a metre. */
  const RODS = ['upperL', 'upperR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR', 'pelvis', 'spine', 'chest', 'head'].map((n) => [n, n, n + 'End']), FACE = [[[0, 4, 96], [0, -40, 107], 8.5], [[11, 15, 99], [48, 10, 83], 7.5], [[-11, 15, 99], [-48, 10, 83], 7.5]];

  /* Everything that is made once from the packed data. */
  function* unpack(m) {
    const K = new Skeleton(m), n = m.n, P = yield* numbers(Uint16Array, m.pos, n, 4), N = yield* numbers(Int8Array, m.nor, n, 4), near = { n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3) }; near.bone = yield* numbers(Uint8Array, m.bone, n, 4); near.wt = yield* numbers(Uint8Array, m.wt, n, 4); near.uv = yield* numbers(Uint16Array, m.uv, n, 2); near.idx = yield* numbers(Uint16Array, m.idx, m.tri, 3);
    for (let i = 0; i < n; i++) { if (!(i & 8191)) yield; for (let c = 0; c < 3; c++) { near.pos[i * 3 + c] = m.lo[c] + (P[i * 4 + c] / 65535) * m.size; near.nor[i * 3 + c] = N[i * 4 + c] / 127; } near.bone[i * 4 + 3] = P[i * 4 + 3]; near.wt[i * 4 + 3] = 255; }
    const idx = yield* numbers(Uint16Array, m.far.idx, m.far.tri, 3), to = new Int32Array(n).fill(-1), keep = []; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (to[v] < 0) to[v] = keep.push(v) - 1; idx[i] = to[v]; } yield; // the coarse net has its own, shorter list of corners
    const far = { n: keep.length, idx }; for (const [k, size] of [['pos', 3], ['nor', 3], ['bone', 4], ['wt', 4], ['uv', 2]]) { const a = near[k], b = (far[k] = new a.constructor(keep.length * size)); keep.forEach((v, i) => { for (let c = 0; c < size; c++) b[i * size + c] = a[v * size + c]; }); yield; }
    const rods = yield* thick(K, RODS, [near]), hair = []; for (const h of m.hair.sets) hair.push(yield* locks(h, m.hair.at, near)); return { K, near, far, rods, hair, mid: [0, m.hair.at[1] + 0.012, m.hair.at[2] - 0.012], at: m.hair.at, texels: m.texels, picture: yield* hairPicture() };
  }

  // ---- All of him ------------------------------------------------------------------------------------------
  /* G: the renderer; without a card (tests) he has bones but is not drawn. mesh: the name under WW of the data, src: the file it comes from. */
  WW.makePerson = function (G, mesh, src) {
    const gl = G.gl, E = gl ? WW.makeBodies(G) : null, W = { ready: false, data: null, failed: null, face: new Face(), show, reset() { fresh = true; }, get K() { return W.data && W.data.K; }, get posture() { return posture; } }; let card = null, posture = null, progs = null, fresh = true, tries = 0, came = 0, cold = false, puffs = [], due = 0; // cold: all is on the card, but nothing has been drawn with it yet
    const look = { K: null, rods: new Float32Array(RODS.length * 8), breath: 0, rim: 0, fade: 0, hurt: [0, 0, 0, 0], glow: 0 }, faceRods = new Float32Array(FACE.length * 8), sway = { at: [0, 0, 0], v: [0, 0, 0], was: null, wasV: [0, 0, 0] }, box = { cx: 0, cy: 0, cz: 0, hx: 32, hy: 48, hz: 32 }, low = () => G.quality === 'low';
    /* His data comes when the page already stands, and is unpacked piece by piece behind the title. */
    function load() { const go = () => work(unpack(WW[mesh]), (d) => take(d), (e) => { W.failed = e; console.error(e); }); if (WW[mesh]) return go(); const s = document.createElement('script'); s.src = src + (tries ? '?again=' + tries : ''); s.onload = go; s.onerror = () => { s.remove(); if (++tries < 8) setTimeout(load, 500 * tries); else { W.failed = new Error(src + ' is missing'); console.error(W.failed); } }; document.body.append(s); }
    function take(d) { W.data = d; look.K = d.K; posture = new Posture(d.K); fresh = true; if (E) { progs = E.programs(KINDS); wait(); } }
    /* Ready is he when the card has his programs and his pictures too and he has been drawn once: all of it while the title stands. */
    function wait() { if (gl.isContextLost()) return setTimeout(wait, 200); if (!card || card.made !== G.made) upload(); if (progs.ready() && card.maps) { progs.set; cold = true; came = performance.now(); } else setTimeout(wait, 16); }
    /* Called for every picture in which he is not to be seen: the first of them draws him, unseen (see E.unseen). */
    W.warm = () => { if (cold) G.bodies.push(FIRST); }; const FIRST = { cast: (to) => E.unseen(() => W.cast(to)), draw: (lamps) => E.unseen(() => paint(lamps, 1e4)) };
    function upload() {
      const d = W.data, M = WW[mesh].maps, made = G.made, less = low(), solid = (m) => E.mesh([{ loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone }, { loc: 3, size: 4, data: m.wt, unit: 1 }, { loc: 6, size: 2, data: m.uv, unit: 1 }], m.idx); E.forget();
      const strip = (seg) => { const k = new Float32Array((seg + 1) * 4); for (let i = 0; i <= seg; i++) k.set([i / seg, -1, i / seg, 1], i * 4); return k; }, hair = (h) => E.mesh([{ loc: 7, size: 2, data: strip(h.r > 4 ? 10 : 3) }, ...h.at.map((data, loc) => ({ loc, size: 4, data, each: 1 })), { loc: 8, size: 4, data: h.look, each: 1 }]);
      card = { made, maps: null, near: less ? null : solid(d.near), far: solid(d.far), hair: d.hair.map(hair), locks: E.texture(d.picture.w, d.picture.h, d.picture.px, 4) }; const mine = card, gone = () => gl.isContextLost() || mine.made !== G.made;
      E.pictures([M.normal, M.colour, M.detail], less ? 512 : 0, gone).then((on) => { if (on) mine.maps = on; }).catch((e) => { console.error(e); mine.maps = []; });
    }

    /* Once a picture, after man() has filled the cones b. o: { x, y, a, floor, floorAt, speed, turn, loose, dead, hold, steps, kneel, fold, belly, see: a place he looks at or null, curl, hard: 0 to 1 he labours, cold: how much his breath smokes, air: the colour of smoke in this light, rim, fade, hurt: [r, g, b, how much] }. */
    function show(b, dt, o) {
      if (!W.data) return; const d = W.data, K = d.K, F = W.face, still = fresh, u = o.pose || (o.pose = {}); if (still) { posture.fresh = posture.feet.fresh = true; posture.sunk = 0; sway.was = null; puffs = []; }
      let see = null; if (o.see && !o.dead) { const at = add(K.bone('head').at, [0, 2, 0]), v = still ? [1, 0, 0] : sub(o.see, at), r = wrap(atan2(v[2], v[0]) - o.a); if (abs(r) < 1.9) see = [r, atan2(v[1], hypot(v[0], v[2]))]; }
      F.step(still ? 0.02 : dt, { still: o.speed < 8, turn: o.turn || 0, fast: smooth(110, 180, o.speed), see, shut: o.dead ? 0.8 : max(0.9 * (o.fold || 0), 0), hard: o.hard, dead: o.dead });
      Object.assign(u, { at: [o.x, o.floor, o.y], a: o.a, floor: o.floor, floorAt: o.floorAt, loose: o.loose, speed: o.speed, breath: F.breath, look: o.dead ? [0, 0] : F.look, gaze: o.dead ? [0, 0] : F.gaze, blink: F.blink, curl: o.curl === undefined ? 0.26 + 0.05 * sin(F.t * 0.7) + 0.55 * smooth(110, 180, o.speed) : o.curl, arms: o.arms || 0, hold: o.hold, steps: o.steps, kneel: o.kneel, fold: o.fold, belly: o.belly, lie: o.lie }); posture.step(b, still ? 0 : dt, u);
      placeRods(K, RODS, d.rods, look.rods); FACE.forEach(([p, q, r], i) => { [p, q].forEach((v, e) => { const at = sub(K.carry('head', [d.at[0] + v[0] / 1000, d.at[1] + v[1] / 1000, d.at[2] - v[2] / 1000]), K.from); faceRods.set([at[0], at[1], at[2], e ? 0 : (r / 1000) * UNITS], (i * 2 + e) * 4); }); });
      // hair and loose cloth come a little after his head, and hang down when he bends
      const top = K.end('head'), h = min(dt, 1 / 30), v = sway.was && dt > 0 ? mul(sub(top, sway.was), 1 / dt) : [0, 0, 0], down = sub([0, -1, 0], qrot(K.bone('head').skin, [0, -1, 0])), jump = len(v) > 1600; for (let c = 0; c < 3; c++) { const push = jump || !sway.was ? 0 : clamp((v[c] - sway.wasV[c]) / max(dt, 1e-3), -1000, 1000); sway.v[c] += (-push * 0.30 - (jump ? 0 : v[c]) * 0.35 + down[c] * 110 - sway.at[c] * 160 - sway.v[c] * 12) * h; sway.at[c] = still ? down[c] * 0.6 : clamp(sway.at[c] + sway.v[c] * h, -0.9, 0.9); sway.wasV[c] = jump ? 0 : v[c]; } sway.was = top; fresh = false;
      look.breath = F.breath; look.rim = o.rim; look.fade = E ? max(o.fade, 1 - (performance.now() - came) / 400) : o.fade; for (let i = 0; i < 4; i++) look.hurt[i] = o.hurt[i]; const c = K.bone('spine').at; box.cx = c[0]; box.cy = c[1]; box.cz = c[2]; smoke(dt, o); if (E) G.bodies.push(W);
    }
    /* His breath smokes in the cold, thin and grey, more of it when he labours. */
    function smoke(dt, o) {
      const F = W.face, K = W.data.K, m = W.data.at; puffs = puffs.filter((q) => (q.t += dt) < q.life); for (const q of puffs) { const s = exp(-1.6 * dt); for (let c = 0; c < 3; c++) { q.v[c] *= s; q.at[c] += q.v[c] * dt; } q.v[1] += 4 * dt; }
      due = F.out && o.cold > 0 && dt > 0 ? due + dt * (9 + 16 * F.pant) : 0; while (due >= 1 && puffs.length < 40) { due--; const d = qrot(K.bone('head').skin, [0, -0.25, -1]), by = 11 + 11 * rnd() + 12 * F.pant; puffs.push({ at: K.carry('head', [m[0], m[1] - 0.074, m[2] - 0.150]), v: [d[0] * by + (rnd() - 0.5) * 3, d[1] * by, d[2] * by + (rnd() - 0.5) * 3], t: 0, life: 0.7 + 0.6 * rnd(), k: o.cold }); }
      if (G.sprite && o.air) for (const q of puffs) { const x = q.t / q.life; G.sprite(q.at[0], q.at[1], q.at[2], 1.0 + 4.6 * x, o.air, 0.16 * q.k * (1 - x) * min(1, x * 4), 0); }
    }
    function use(name) {
      const p = E.tell(progs.set[name], look), u = p.u, d = W.data; if (u.uSway) gl.uniform4f(u.uSway, sway.at[0], sway.at[1], sway.at[2], look.breath); if (u.uFace) gl.uniform4fv(u.uFace, faceRods); if (u.uTexels) gl.uniform1f(u.uTexels, d.texels); if (u.uMid) gl.uniform3f(u.uMid, d.mid[0], d.mid[1], d.mid[2]);
      if (u.uHeld) gl.uniform1iv(u.uHeld, ['head', 'head', 'head', 'lidR', 'lidL', 'foreR', 'foreL'].map((n) => d.K.index[n])); if (u.uPixel) gl.uniform1f(u.uPixel, (2 * G.tan) / G.h); return p;
    }
    const whole = () => { if (!(W.ready || cold) || gl.isContextLost()) return false; if (card.made !== G.made) { W.ready = cold = false; wait(); return false; } return true; };
    W.again = () => { whole(); }; // the card is back: he is made anew at once, also when he is not to be seen just now
    W.cast = (to) => { if (!whole()) return; const p = use('body depth'); gl.uniformMatrix4fv(p.u.uTo, false, to); card.far.draw(); };
    W.draw = (lamps) => paint(lamps, (G.h * 40) / (G.tan * max(hypot(box.cx - G.eye[0], box.cy - G.eye[1], box.cz - G.eye[2]), 20)));
    /* px: how tall 80 units are in the picture where he stands. */
    function paint(lamps, px) {
      if (!whole()) return; const d = W.data, on = card.maps.length > 0, p = use('body'); lamps(p, box); gl.uniform1f(p.u.uMapped, on ? 1 : 0); E.bind(p.u.uNormalMap, 5, on ? card.maps[0] : card.locks); E.bind(p.u.uColourMap, 6, on ? card.maps[1] : card.locks); E.bind(p.u.uDetailMap, 7, on ? card.maps[2] : card.locks);
      (card.near && !low() && px > (G.quality === 'high' ? 240 : 420) ? card.near : card.far).draw();
      // the first locks are an even share of all; fewer are drawn wider. The hairs of his forearms only show from close by
      const share = clamp(px / 420, 0.4, 1) * { low: 0.4, mid: 0.75, high: 1 }[G.quality], soft = E.soft(), h = use('lock'); lamps(h, box); E.bind(h.u.uHair, 5, card.locks); gl.uniform1f(h.u.uWide, 1 / sqrt(share)); gl.disable(gl.CULL_FACE); if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      d.hair.forEach((q, i) => { if (i === 2 && (px < 900 || !soft)) return; card.hair[i].draw(floor(q.n * share)); }); if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE); if (cold) { cold = false; W.ready = true; }
    }
    if (gl && typeof document !== 'undefined') load(); W.take = take; return W;
  };
  WW.person = { read, unpack, Feet, Posture, Face, RODS, KINDS };
})(typeof window !== 'undefined' ? window : globalThis);
