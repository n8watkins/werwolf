/* The player: the farmer, the wolf, and everything between. Nobody else is drawn here.
 * The skeleton is WolfRig in beast.js; the list of body parts and the man come from figures.js. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, hex = WW.hex, { clamp, lerp, wrap } = WW.m, { sin, cos, max, min, abs, exp, hypot, atan2, PI } = Math, TAU = PI * 2;
  const { NAMES, N, I, EAR, EYE, CHEEK, UARM, FARM, HAND, THIGH, SHIN, META, TOE, DELT, C1, C2, C3, buf, seg, bone, paint, dress, man, memo, arm, ease } = WW.parts;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, pale = hex('#8f8778'), CLAW = hex('#e6dfcf'), RED = [0.42, 0.08, 0.06];

  function fur(b, R, k) {
    const { H, C: Q, N: K, D, J } = R, e = R.ear, jw = R.jaw * 0.95, z = 1 - 0.1 * R.low;
    seg(b, I.pelvis, H, 0, 0, -3 * k, 6.6 * k, H, 0, 0, 7 * k, 6.7 * k); seg(b, I.belly, H, 0, -1 * k, 5 * k, 6.3 * k, Q, 0, -2 * k, 4 * k, 8 * k); seg(b, I.ribs, Q, 0, -2 * k, 3 * k, 8.6 * k, Q, 0, -3 * k, 14 * k, 10.6 * k); seg(b, I.hackle, Q, 0, 3 * k, 1 * k, 6.6 * k, Q, 0, 4.6 * k, 15 * k, 8.8 * k);
    seg(b, I.yoke, Q, -7.6 * z * k, 0.5 * k, 15 * k, 7.6 * k, Q, 7.6 * z * k, 0.5 * k, 15 * k, 7.6 * k); seg(b, I.neck, Q, 0, 1.5 * k, 17 * k, 9 * k, K, 0, 0.5 * k, 9 * k, 6.4 * k); seg(b, I.cowl, Q, 0, 6 * k, 14 * k, 7.6 * k, D, 0, 3.6 * k, -1.5 * k, 5.2 * k);
    seg(b, I.skull, D, 0, 1.8 * k, 2.6 * k, 5.4 * k, D, 0, 1.3 * k, 7 * k, 4.2 * k); seg(b, I.cap, D, 0, 4.2 * k, 1 * k, 3.7 * k, D, 0, 3.3 * k, 6 * k, 3 * k); seg(b, I.muzzle, D, 0, -0.2 * k, 9 * k, 3.1 * k, D, 0, -1 * k, 17.6 * k, 2 * k); seg(b, I.nose, D, 0, -0.1 * k, 19 * k, 1.3 * k, D, 0, -0.1 * k, 19.5 * k, 1.1 * k);
    const cj = cos(jw), sj = sin(jw); seg(b, I.jaw, D, 0, -3.2 * k, 6 * k, 2.6 * k, D, 0, (-3.2 - 10.5 * sj) * k, (6 + 10.5 * cj) * k, 1.4 * k);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, L = J[i], A = J[i + 2]; seg(b, EAR[i], D, 3.2 * s * k, 5 * k, 2 * k, 2.3 * k, D, (4.8 + e * 0.8) * s * k, (13.5 - e * 4) * k, (1 - e * 7) * k, 0.35 * k); seg(b, EYE[i], D, 2.5 * s * k, 2.9 * k, 9.4 * k, 0.75 * k, D, 2.4 * s * k, 2.8 * k, 10 * k, 0.75 * k); seg(b, CHEEK[i], D, 3.4 * s * k, -1 * k, 3.4 * k, 3.7 * k, K, 4.2 * s * k, -3 * k, 5 * k, 4.6 * k);
      bone(b, THIGH[i], L, 0, 3, 7 * k, 3.7 * k); bone(b, SHIN[i], L, 3, 6, 4 * k, 2.3 * k); bone(b, META[i], L, 6, 9, 2.3 * k, 2.2 * k); bone(b, TOE[i], L, 9, 12, 2.9 * k, 2.1 * k);
      const o = DELT[i] * 8; bone(b, DELT[i], A, 0, 3, 6.6 * k * z, 4.4 * k); for (let j = 4; j < 7; j++) b[o + j] = b[o + j - 4] + (b[o + j] - b[o + j - 4]) * 0.5; bone(b, UARM[i], A, 0, 3, 5.4 * k * z, 3.7 * k); bone(b, FARM[i], A, 3, 6, 4 * k, 2.4 * k); bone(b, HAND[i], A, 6, 9, 2.4 * k, 2.9 * k);
      // three claws, spread when the hand is free
      const dx = A[12] - A[9], dh = A[13] - A[10], dy = A[14] - A[11], lx = Q[3], lh = Q[4], ly = Q[5], open = R.feet[i + 2].free ? 1 : 0.35, len = 0.75 + open * 1.1, sp = (1.5 + open) * k;
      for (let c = 0; c < 3; c++) { const g = (c === 0 ? C1 : c === 1 ? C2 : C3)[i] * 8, v = (c - 1) * sp, u = v * (1 + open * 0.5); b[g] = A[9] + lx * v * 0.8 + dx * 0.4; b[g + 1] = A[10] + lh * v * 0.8 + dh * 0.4; b[g + 2] = A[11] + ly * v * 0.8 + dy * 0.4; b[g + 3] = 1.7 * k; b[g + 4] = A[9] + lx * u + dx * (0.6 + len); b[g + 5] = A[10] + lh * u + dh * (0.6 + len) - open * 0.8 * k; b[g + 6] = A[11] + ly * u + dy * (0.6 + len); b[g + 7] = 0.2 * k; }
    }
    const t = R.tail; for (let i = 0; i < 3; i++) { const o = I['tail' + (i + 1)] * 8; for (let j = 0; j < 3; j++) { b[o + j] = t[i * 3 + j]; b[o + 4 + j] = t[i * 3 + 3 + j]; } b[o + 3] = [2.4, 3.6, 3.8][i] * k; b[o + 7] = [3.6, 3.8, 0.9][i] * k; }
    b[I.cloth * 8 + 3] = b[I.cloth * 8 + 7] = 0.05; for (let j = 0; j < 3; j++) b[I.cloth * 8 + j] = b[I.cloth * 8 + 4 + j] = H[j]; return b;
  }
  const FUR = paint(hex('#2c2d33'), { ribs: hex('#2b2c31'), belly: hex('#34353b'), hackle: hex('#1b1c20'), cowl: hex('#1d1e22'), yoke: hex('#232429'), delt: hex('#222328'), cap: hex('#202126'), tail: hex('#232429'), uarm: hex('#27282d'), farm: hex('#212226'), hand: hex('#1a1b1f'), thigh: hex('#27282d'), shin: hex('#212226'), meta: hex('#1c1d21'), toe: hex('#1a1b1f'), muzzle: hex('#37383e'), jaw: hex('#45464c'), cheek: hex('#393a40'), nose: hex('#0a0a0c'), eye: hex('#ffd75e'), ear: hex('#1f2024'), c1: pale, c2: pale, c3: pale });
  const FARMER = dress(hex('#b8792a'), hex('#54483a'), hex('#51371f'));

  WW.makeWolf = function (G, emit) {
    const A = buf(), B1 = buf(), B2 = buf(), RIG = new WW.WolfRig();
    const P = { a: 0, vis: 1, speed: 0, last: null, change: 0, howl: 0, called: 0, look: 0, was: '', whirl: 0, fly: 0, vz: 0, land: 0 };
    // ---- The player: man, wolf, or somewhere between ---------------------------------------
    const ACT = { x: 0, y: 0, z: 0, a: 0, k: 1, speed: 0, turn: 0, moved: 0, go: [0, 0, 0], mode: 'ground', low: 0, brake: 0, charge: 0, crouch: 0, vz: 0, atk: null, wd: 17, edge: 0, ex: 0, ey: 0, t: 0, change: 0, howl: 0, stun: 0, side: 0, look: 0, ride: null, dir: 0, on: true, rear: 0, power: 0, level: 0, sprint: 0, eat: null, grip: false, drag: null, ease: 0, prey: null, g: null, reach: null, hop: null, claw: -1 }, RIDE = [0, 0], PREY = [0, 0, 0], me2 = memo(0, 0), STEP = { catch: 0, swing: 1, kick: 2, chest: 3, legs: 4 }; let victim = null, vid = 0, vs = null;
    /* Whoever has this id, looked up once. */
    function who(s, id) { if (vid !== id || vs !== s) { vid = id; vs = s; victim = null; if (id) for (const g of [s.people, s.guards, s.animals, s.bosses, s.strays || []]) for (const o of g) if (o.id === id) victim = o; } return victim; }
    /* Where the jaws should go: the middle of somebody lying down, the shoulder of somebody standing, the near end of somebody carried. Null when there is nobody. */
    function preyAt(s, p, me) {
      if (p.drag) { const o = who(s, p.drag.id), g = o && o.grip, f = p.r + 8, b = P.a + (p.drag.back > 0.5 ? 0 : 2.4); if (g) { PREY[0] = g.x; PREY[1] = g.z; PREY[2] = g.y; } else { PREY[0] = me.x + cos(b) * f; PREY[1] = me.z + 12; PREY[2] = me.y + sin(b) * f; } return PREY; } // the ankle he drags somebody by
      const h = p.hold, o = who(s, h ? h.id : p.eat ? p.eat.id : p.attack && p.attack.id || 0); if (!o || hypot(o.x - me.x, o.y - me.y) > 120) return null; const z = o.z || 0, flat = o.hp <= 0 || o.mode === 'down', small = o.group === 'animal', big = o.group === 'boss';
      if (h) { const f = p.r + 9; PREY[0] = me.x + cos(P.a) * f; PREY[1] = z + 7; PREY[2] = me.y + sin(P.a) * f; return PREY; }
      const d = hypot(o.x - me.x, o.y - me.y) || 1, q = flat ? 0 : min(o.r * 0.5, d) / d; PREY[0] = o.x + (me.x - o.x) * q; PREY[2] = o.y + (me.y - o.y) * q; PREY[1] = z + (flat ? (small ? min(10, 2 + o.r * 0.5) : big ? 13 : 9) : (o.tall || 66) * (small ? 0.6 : 0.72)); return PREY;
    }
    const morph = NAMES.map((n) => (/^(pelvis|belly|ribs|hackle|yoke|thigh|shin|meta|toe|delt)/.test(n) ? [0.05, 0.70] : /^(uarm|farm|hand|cowl|neck)/.test(n) ? [0.16, 0.80] : /^c\d/.test(n) ? [0.55, 0.92] : /^tail/.test(n) ? [0.45, 0.95] : [0.32, 0.95])), blendC = NAMES.map(() => [0, 0, 0]);
    let zNow = 0; const floorAt = (x, y) => geo.floorAt(x, y, zNow + 16), low3 = (x, y) => { const f = geo.floorAt(x, y, zNow + 16); return f < zNow - 26 ? zNow - 26 : f; }; // a paw over an edge does not reach for the street
    function player(s, me, dt, fade) {
      const p = s.player, w0 = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, now = s.time, sc = C.wolf.scale[p.size]; let jumped = false;
      if (!P.last || hypot(P.last[0] - me.x, P.last[1] - me.y) > 90) { P.last = [me.x, me.y, me.z]; RIG.reset(); P.a = p.heading; P.speed = 0; P.vis = sc; me2.fresh = true; me2.v = 0; me2.x = me.x; me2.y = me.y; jumped = true; trail[0].n = trail[1].n = 0; } zNow = me.z;
      const cart = p.on && geo.moving && p.ground ? geo.moving.find((q) => q.key === p.on) : null, rx = cart ? (cart.vx || 0) * dt : 0, ry = cart ? (cart.vy || 0) * dt : 0, dx = me.x - P.last[0] - rx, dy = me.y - P.last[1] - ry, dz = me.z - P.last[2], moved = hypot(dx, dy); P.last[0] = me.x; P.last[1] = me.y; P.last[2] = me.z; if (dt > 0) { P.speed += (moved / dt - P.speed) * (1 - exp(-30 * dt)); P.vis += (sc - P.vis) * (1 - exp(-3 * dt)); }
      // the body turns the way it goes, a little later than the rules do when they turn at once
      let want = p.heading; if (p.state === 'dodge' && !p.hop && p.t < 0.2) want = P.a; if (p.eat) { const o = who(s, p.eat.id); if (o && hypot(o.x - p.x, o.y - p.y) > 5) want = atan2(o.y - p.y, o.x - p.x); } if (p.state === 'pull' && p.grab) want = atan2(-p.grab.ny, -p.grab.nx); const bk = p.attack; if (bk && bk.k === 'back' && bk.to !== undefined && bk.t < bk.over) want = bk.to + PI; /* a kick backwards: his tail is to him until it has landed */ const da = wrap(want - P.a), sharp = p.attack || p.state !== 'free' || p.eat; if (bk && bk.k === 'back') P.whirl = 0.4; else if (P.whirl > 0) P.whirl -= dt; const top = P.whirl > 0 ? 13 * dt : 9; /* and then he comes round, not in one frame */ P.a = dt > 0 ? wrap(P.a + max(-top, min(top, da * (1 - exp(-(sharp ? 24 : abs(da) > 0.35 ? 26 : 70) * dt))))) : P.a;
      if (p.state === 'change' && p.to === 'wolf') P.was = 'wolf'; else if (P.was) { if (p.form === 'wolf') P.howl = 0.75; P.was = ''; } const call = p.howl || 0; if (call > P.called + 0.01) P.howl = 0.9; P.called = call; P.howl = max(0, P.howl - dt * (P.speed > 30 || p.attack || !p.ground ? 5 : 1)); const dead = s.over && s.over.why === 'dead';
      if (w0 > 0) {
        const wall = p.state === 'climb', hang = p.state === 'hang', q = ACT, c = p.climb, g = p.grab || null, e = 1 - exp(-6 * dt); P.look += ((P.speed < 20 && !p.attack && p.low < 0.5 ? sin(now * 0.7) * 0.35 * sin(now * 0.23) : 0) - P.look) * e; q.x = me.x; q.y = me.y; q.z = me.z; q.a = P.a; q.k = P.vis; q.speed = P.speed; q.turn = p.turn; q.moved = moved; q.low = p.low; q.brake = p.brake; q.charge = p.charge; q.crouch = max(p.crouch, p.stalk || 0); q.vz = p.vz; q.atk = p.attack; q.stun = p.stun; q.howl = sm(0, 0.35, P.howl); q.side = 0; q.wd = p.r; q.look = P.look; q.change = p.change;
        q.on = p.ground; q.rear = p.rear || 0; q.power = p.power || 0; q.level = p.level || 0; q.sprint = p.sprint || 0; q.eat = p.hold ? null : p.eat; q.grip = !!(p.hold || p.drag); q.drag = p.drag || null; q.prey = p.hold || p.drag || p.eat || (p.attack && p.attack.id) ? preyAt(s, p, me) : null;
        // may he do something of his own accord? Not while a key is down, nor when he is hidden, seen or hunted, in a rage, on a cart, or with something close over his head
        const key = s.prev && (s.prev.any || s.prev.use || s.prev.jump); q.ease = !key && p.state === 'free' && p.ground && p.form === 'wolf' && !dead && P.speed < 6 && !p.attack && !p.eat && !p.hidden && !(p.hunted > 0) && !((p.seen || 0) > 25) && !p.rage && !(p.rush > 0) && !p.on && !p.drag && !p.hold && !p.stalk && !(p.hurt > 0) && geo.clear(p.x, p.y, p.r * 0.7, p.z, p.tall || 80 * sc) ? (WW.still ? 1 : 2) : 0; q.g = g; q.reach = p.reach || null; q.hop = p.hop || null; q.dir = (p.foe || p.strafe || p.drag) && moved > 0.02 && p.state === 'free' ? wrap(atan2(dy, dx) - P.a) : 0; q.t = 0;
        q.ride = cart ? RIDE : null; RIDE[0] = rx; RIDE[1] = ry; q.mode = dead ? 'dead' : p.state === 'change' ? 'change' : wall ? 'wall' : hang ? 'hang' : p.state === 'pull' ? (g ? (g.over ? 'vault' : 'grab') : 'pull') : p.state === 'dodge' ? 'dodge' : p.eat ? 'eat' : !p.ground ? 'air' : 'ground';
        if (q.mode === 'dodge') { q.side = p.hop ? p.hop.side : sin(wrap(atan2(p.vy, p.vx) - P.a)); q.t = clamp(p.t / (C.hop ? C.hop.time : C.fight.dodge), 0, 1); } if ((wall || hang) && c) { const v = hypot(p.vx, p.vy, p.vz); q.a = P.a; q.speed = v; q.moved = hypot(moved, dz); q.go[0] = v > 1 ? p.vx / v : 0; q.go[1] = v > 1 ? p.vz / v : 0; q.go[2] = v > 1 ? p.vy / v : 0; const h = geo.world.parts[c.id]; q.edge = h ? geo.topOf(h, p.x, p.y) : me.z + 58; q.side = (-sin(P.a) * p.vx + cos(P.a) * p.vy) / C.climb.side; q.turn = 0; }
        q.claw = wall && c && c.k !== undefined ? ((c.n || 0) + c.k) / 2 : -1; if (g && (hang || q.mode === 'grab')) { q.wd = (me.x - g.x) * g.nx + (me.y - g.y) * g.ny; q.edge = g.z; if (!hang) { q.speed = 0; q.turn = 0; } }
        if (q.mode === 'pull' && c) { // the old way over, for rules that do not say where the paws are
          const d = hypot(c.x1 - c.x0, c.y1 - c.y0) - p.r * 0.9 - 4; q.ex = c.x0 - c.nx * (d + 2); q.ey = c.y0 - c.ny * (d + 2); q.edge = c.z1; q.t = clamp(p.t / C.climb.pull, 0, 1); q.wd = d; q.speed = 0; }
        RIG.solve(q, dt, low3); fur(B1, RIG, P.vis);
      }
      if (w0 < 1) {
        const m = me2, c = p.state === 'change' ? p.change : 0, pull = p.state === 'pull', air = !p.ground && !pull, pain = c > 0 ? sin(now * 23) * 0.08 * sin(PI * c) : 0; if (jumped) m.fresh = true; m.v = P.speed; m.len = m.v < 60 ? lerp(34, 56, clamp(m.v / 45, 0, 1)) : lerp(56, 112, clamp((m.v - 60) / 130, 0, 1)); // in the air he takes one long stride, on the foot he left the ground with, and brings the legs together for the landing
        const z = (P.fly += ((air ? 1 : 0) - P.fly) * (jumped ? 1 : 1 - exp(-15 * dt))), up = sm(-190, 90, p.vz); if (air) { const o = 0.98 - m.ph; m.ph = (m.ph + (o - Math.round(o * 2) / 2) * (1 - exp(-12 * dt)) + 1) % 1; P.vz = p.vz; } else { m.ph = (m.ph + moved / m.len) % 1; if (P.vz < 0) P.land = clamp(-P.vz / 620, 0, 1); P.vz = 0; } P.land = max(0, P.land - dt * 3.4); if (z > 0.01) { m.v = lerp(m.v, lerp(15, 38, up), z); m.len = lerp(m.len, lerp(76, 112, up), z); }
        m.x = me.x; m.y = me.y; m.z = me.z; m.a = P.a; m.t = now; m.hem = 23; m.hair = 3.6; if (dead) m.v = 0;
        arm(m, 0, 1, -21.5, 2, 1); arm(m, 1, 1, -21.5, 2, 1); let lean = 0.04 + 0.3 * P.land, crouch = max(p.stun > 0 ? 0.7 : 0, p.crouch * 0.75, P.land * 0.85), nod = 0; if (p.charge > 0.02) { const q = sm(0, 0.25, p.charge) * (0.6 + 0.4 * p.charge); lean = 0.44 * q; crouch = max(crouch, 0.9 * q); nod = -0.3 * q; arm(m, 0, 6, -11, -14); arm(m, 1, 6, -11, -14); }
        if (air) { const s = m.ph > 0.25 && m.ph < 0.75 ? 0 : 1, f = lerp(4, 11, up); crouch = lerp(0.34, 0.08, up); lean = lerp(0.02, 0.24, up); nod = lerp(0.12, -0.12, up); arm(m, s, lerp(13, 5, up), lerp(4, 9, up), f); arm(m, 1 - s, lerp(13, 9, up), lerp(1, -7, up), lerp(5, -9, up)); } if (pull) { const u = p.grab ? clamp((STEP[p.grab.phase] + p.grab.t - 1) / 4, 0, 1) : clamp(p.t / C.climb.pull, 0, 1); arm(m, 0, 3, lerp(17, -14, u), 14); arm(m, 1, 3, lerp(17, -14, u), 14); lean = 0.45 * u; crouch = 0.7 * u; } if (c > 0) { const h = sin(PI * min(1, c * 1.3)); arm(m, 0, -4, -9 + pain * 30, 12); arm(m, 1, -4, -7 - pain * 30, 12); lean = 0.95 * h + pain; crouch = 0.75 * h; nod = 0.5 * h; } if (p.stun > 0) lean = -0.2;
        ease(m, 'fall', dead ? -PI / 2 : 0, 7, dt); m.roll = clamp(p.turn * m.v * 0.0006, -0.2, 0.2) * (air ? 0 : 1); ease(m, 'lean', lean, 13, dt); ease(m, 'crouch', crouch, 15, dt); ease(m, 'nod', nod, 10, dt); m.turn = clamp(p.turn * 0.07, -0.5, 0.5); m.gape = c > 0.1 ? 1 : 0; man(A, m, dt, 14); m.v = P.speed;
      }
      let b = w0 === 0 ? A : B1, c = w0 === 0 ? FARMER : FUR; if (w0 > 0 && w0 < 1) { b = B2; c = blendC; for (let i = 0; i < N; i++) { const z = morph[i], k = sm(z[0], z[1], w0), o = i * 8, puls = 1 + 0.06 * sin(now * 11 + i * 1.3) * sin(PI * w0), kc = sm(z[0] + 0.05, z[1], w0); for (let j = 0; j < 8; j++) B2[o + j] = lerp(A[o + j], B1[o + j], k) * (j % 4 === 3 ? puls : 1); for (let j = 0; j < 3; j++) blendC[i][j] = lerp(FARMER[i][j], FUR[i][j], kc); } }
      const red = p.rage || p.rush > 0; if (red) eyeC(c, ANGRY); const full = w0 === 1 ? RIG.full : 0, snap = w0 === 1 ? RIG.snap : 0; /* the sign of a full charge: a glint runs over his back and his eyes light up */ emit(b, c, w0 * 0.9 + 1.3 * snap * snap, fade, 5 * w0 + 3 * full + 5 * snap, false, p.hurt > 0 ? min(0.4, p.hurt * 1.2) : 0, RED); if (red) eyeC(c, FUR0); if (w0 === 1) claws(dt, p, me, fade); return P;
    }
    const ANGRY = hex('#ff4a26'), FUR0 = FUR[EYE[0]], eyeC = (c, v) => { c[EYE[0]] = c[EYE[1]] = v; };
    /* Three pale crescents behind the claws, so that a blow can be read: a sharp edge outside, nothing inside. They hang in the air along the way the claws went, come along with him for the most part, and are gone LAST seconds after the claws have passed.
     * One trail for each paw: where the claws were and which way the arm pointed, the newest first, no closer together than GAP. */
    const LAST = 0.17, GAP = 1 / 80, MANY = 18, LONG = 7, trail = [0, 1].map(() => ({ q: new Float64Array(MANY * LONG), n: 0, since: 0, up: 0, on: false })), at = new Float64Array(MANY * 3 * 8), va = [0, 0, 0], vb = [0, 0, 0], vc = [0, 0, 0], vd = [0, 0, 0], ca = [0, 0, 0, 0], cb = [0, 0, 0, 0], cc = [0, 0, 0, 0], cd = [0, 0, 0, 0], away = [0, 0, 0];
    function claws(dt, p, me, fade) {
      const R = RIG, tab = p.attack && R.tab, live = !!(tab && tab.hands && !tab.prey && R.tau > 0.92 && R.tau < 2.2), gx = (me.x - away[0]) * 0.82, gh = (me.z - away[1]) * 0.82, gy = (me.y - away[2]) * 0.82; away[0] = me.x; away[1] = me.z; away[2] = me.y;
      for (let i = 0; i < 2; i++) {
        const T = trail[i], q = T.q, J = R.J[i + 2], on = live && !(tab.one && (i ? 1 : -1) !== R.side); if (dt > 0) {
          for (let n = 0; n < T.n; n++) { const o = n * LONG; q[o] += gx; q[o + 1] += gh; q[o + 2] += gy; q[o + 6] += dt; } while (T.n && q[(T.n - 1) * LONG + 6] > LAST) T.n--;
          if (on) { if (!T.on) { T.n = T.up = 0; T.since = 1; } T.since += dt; if (T.since >= GAP) { q.copyWithin(LONG, 0, (MANY - 1) * LONG); T.n = min(MANY, T.n + 1); T.since = 0; } for (let j = 0; j < 3; j++) { q[j] = J[12 + j] + (J[12 + j] - J[9 + j]) * 0.9; q[3 + j] = q[j] - J[j]; } q[6] = 0; } T.on = on;
        } if (T.n > 2 && G.tri) crescent(T, 1 - 0.7 * (fade || 0));
      }
    }
    function crescent(T, strength) {
      const { q, n } = T, sub = n > 9 ? 1 : n > 5 ? 2 : 3, m = (n - 1) * sub + 1, k = P.vis; // a smooth line through the places: x, h, y, across x, h, y, age
      for (let i = 0; i < m; i++) { const j = min(n - 2, (i / sub) | 0), u = i / sub - j, a = max(0, j - 1) * LONG, b = j * LONG, c = (j + 1) * LONG, d = min(n - 1, j + 2) * LONG, u2 = u * u, u3 = u2 * u, w0 = (2 * u2 - u - u3) / 2, w1 = (3 * u3 - 5 * u2 + 2) / 2, w2 = (4 * u2 + u - 3 * u3) / 2, w3 = (u3 - u2) / 2, o = i * 8; for (let e = 0; e < 3; e++) { at[o + e] = q[a + e] * w0 + q[b + e] * w1 + q[c + e] * w2 + q[d + e] * w3; at[o + 3 + e] = lerp(q[b + 3 + e], q[c + 3 + e], u); } at[o + 6] = lerp(q[b + 6], q[c + 6], u); }
      const mid = (m >> 1) * 8, tm = at[mid] - at[mid + 8], tn = at[mid + 2] - at[mid + 10], up = T.up || (T.up = tn * at[mid + 3] - tm * at[mid + 5] < 0 ? -1 : 1); // the sharp edge is the upper one, and stays it
      for (let i = 0; i < m; i++) { // across: at right angles to the way of the claws and to the arm, turned a little along the arm so that it is never seen edge on
        const o = i * 8, a = max(0, i - 1) * 8, b = min(m - 1, i + 1) * 8, tx = at[a] - at[b], th = at[a + 1] - at[b + 1], ty = at[a + 2] - at[b + 2], rx = at[o + 3], rh = at[o + 4], ry = at[o + 5]; let x = th * ry - ty * rh, h = ty * rx - tx * ry, y = tx * rh - th * rx; const l = hypot(x, h, y) || 1, r = 0.45 / (hypot(rx, rh, ry) || 1); at[o + 3] = (x / l) * up + rx * r; at[o + 4] = (h / l) * up + rh * r; at[o + 5] = (y / l) * up + ry * r;
      }
      for (let g = -1; g < 2; g++) for (let i = 0; i < m; i++) {
        const o = i * 8, u = i / (m - 1), fat = Math.sqrt(sin(PI * min(1, 0.06 + 0.94 * (1 - u) ** 0.8))), life = clamp(1 - at[o + 6] / LAST, 0, 1), s = g * 5.6 * k * (0.62 + 0.38 * sin(PI * u)), w = (g ? 4.6 : 6) * k * fat * (0.35 + 0.65 * life), e = strength * life * (g ? 0.62 : 0.85) * min(1, 0.25 + u * 5);
        for (let j = 0; j < 3; j++) { const c = at[o + j], d = at[o + 3 + j]; vc[j] = c + d * (s + w * 0.5); vd[j] = c + d * (s - w * 0.5); cc[j] = CLAW[j]; cd[j] = CLAW[j]; } cc[3] = e; cd[3] = e * 0.06;
        if (i) { G.tri(va, vb, vc, ca, cb, cc); G.tri(vb, vd, vc, cb, cd, cc); } for (let j = 0; j < 3; j++) { va[j] = vc[j]; vb[j] = vd[j]; } for (let j = 0; j < 4; j++) { ca[j] = cc[j]; cb[j] = cd[j]; }
      }
    }
    return { player, P, beast: RIG, reset() { P.last = null; } };
  };
})(window);
