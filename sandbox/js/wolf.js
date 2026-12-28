/* The player: Tom, the wolf, and the change between them. Nobody else is drawn here.
 * The wolf's skeleton is WolfRig in beast.js and his body js/wolf_body.js. How Tom moves is man() in figures.js, as for everybody, and his body js/man.js. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, hex = WW.hex, { clamp, lerp, wrap } = WW.m, { sin, cos, max, min, abs, exp, hypot, atan2, PI } = Math, TAU = PI * 2;
  const { buf, man, memo, arm, ease } = WW.parts;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, CLAW = hex('#e6dfcf'), RED = [0.42, 0.08, 0.06], COLD = [0.17, 0.18, 0.21], PALE = [0.46, 0.46, 0.47]; // the colour of breath and steam by night and by day

  WW.makeWolf = function (G) {
    const A = buf(), RIG = new WW.WolfRig(), BODY = WW.makeWolfBody(G), TOM = WW.makePerson(G, 'manMesh', 'js/man_mesh.js'), SHOW = { a: 0, fast: 0, floor: 0, dead: false, angry: 0, red: false, fade: 0, rim: 0, shine: 0, hurt: [...RED, 0] }, HIM = { x: 0, y: 0, a: 0, floor: 0, floorAt: null, speed: 0, turn: 0, loose: false, dead: false, hold: null, kneel: 0, fold: 0, see: null, hard: 0, cold: 0, air: COLD, rim: 0, fade: 0, hurt: [...RED, 0] };
    const P = { a: 0, speed: 0, last: null, change: 0, howl: 0, called: 0, look: 0, was: '', whirl: 0, fly: 0, vz: 0, land: 0, pin: 0, haste: 0, wolf: false, man: false, kneel: 0, fold: 0 }; // wolf, man: which of the two was to be seen a moment ago
    // ---- The player: man, wolf, or somewhere between ---------------------------------------
    const ACT = { x: 0, y: 0, z: 0, a: 0, speed: 0, turn: 0, moved: 0, go: [0, 0, 0], mode: 'ground', low: 0, brake: 0, charge: 0, crouch: 0, vz: 0, atk: null, wd: 17, edge: 0, ex: 0, ey: 0, t: 0, change: 0, howl: 0, stun: 0, side: 0, look: 0, ride: null, dir: 0, on: true, rear: 0, power: 0, level: 0, sprint: 0, eat: null, grip: false, drag: null, ease: 0, prey: null, g: null, reach: null, hop: null, claw: -1, slope: 0, across: 0, up: 0, glide: 0, slip: 0, land: null }, RIDE = [0, 0], PREY = [0, 0, 0], me2 = memo(0, 0), STEP = { catch: 0, swing: 1, kick: 2, chest: 3, legs: 4 }; let victim = null, vid = 0, vs = null;
    /* Whoever has this id, looked up once. */
    function who(s, id) { if (vid !== id || vs !== s) { vid = id; vs = s; victim = null; if (id) for (const g of [s.people, s.guards, s.animals, s.bosses, s.strays || []]) for (const o of g) if (o.id === id) victim = o; } return victim; }
    /* Where the jaws should go: the middle of somebody lying down, the shoulder of somebody standing, the near end of somebody carried. Null when there is nobody. */
    function preyAt(s, p, me) {
      if (p.drag) { const o = who(s, p.drag.id), g = o && o.grip, f = p.r + 8, b = P.a + (p.drag.back > 0.5 ? 0 : 2.4); if (g) { PREY[0] = g.x; PREY[1] = g.z; PREY[2] = g.y; } else { PREY[0] = me.x + cos(b) * f; PREY[1] = me.z + 12; PREY[2] = me.y + sin(b) * f; } return PREY; } // the ankle he drags somebody by
      const h = p.hold, o = who(s, h ? h.id : p.eat ? p.eat.id : p.attack && p.attack.id || 0); if (!o || hypot(o.x - me.x, o.y - me.y) > 120) return null; const z = o.z || 0, flat = o.hp <= 0 || o.mode === 'down', small = o.group === 'animal', big = o.group === 'boss';
      if (h) { const f = p.r + 9; PREY[0] = me.x + cos(P.a) * f; PREY[1] = z + 7; PREY[2] = me.y + sin(P.a) * f; return PREY; }
      const d = hypot(o.x - me.x, o.y - me.y) || 1, q = flat ? 0 : min(o.r * 0.5, d) / d; PREY[0] = o.x + (me.x - o.x) * q; PREY[2] = o.y + (me.y - o.y) * q; PREY[1] = z + (flat ? (small ? min(10, 2 + o.r * 0.5) : big ? 13 : 9) : (o.tall || 66) * (small ? 0.6 : 0.72)); if (P.pin > 0.01) PREY[1] = lerp(PREY[1], me.z + 21, P.pin); return PREY; // in the first grip he is still pressed to the ground, whatever height the rules already hold him at
    }
    /* The ground under a paw. Over an edge it does not reach for the street. On a pitched roof the tiles a step ahead are far above his feet, or far below: there the roof he stands on is asked itself. */
    let zNow = 0, roof = null; const floorAt = (x, y) => geo.floorAt(x, y, zNow + 16), pitched = () => (geo.on && geo.on.roof && geo.on.roof !== 'flat' ? geo.on : null);
    const foot = (x, y, z, r) => { const f = geo.floorAt(x, y, z + 16); if (r) { const [u, v] = geo.local(r, x, y); if (abs(u) < r.hw + 5 && abs(v) < r.hd + 5) return max(f, geo.topOf(r, x, y)); } return f < z - 26 ? z - 26 : f; }, low3 = (x, y) => foot(x, y, zNow, roof);
    /* How steep the roof under him is, that way: 1 is as far up as ahead. */
    function steep(me, a, d) { if (!roof) return 0; const x = cos(a) * d, y = sin(a) * d; return (geo.topOf(roof, me.x + x, me.y + y) - geo.topOf(roof, me.x - x, me.y - y)) / (2 * d); }
    /* How much of a step what is drawn is behind the rules, 0 to 1. */
    function behind(p, me) { const step = hypot(p.x - p.px, p.y - p.py, p.z - p.pz); return step > 0.01 ? min(1, hypot(p.x - me.x, p.y - me.y, p.z - me.z) / step) : 0; }
    /* Where the flight he is in will end, for his paws and his eyes. Looked up again every third step: he steers, carts move, and a wall or an edge may stand in the way.
     * t: seconds from the moment that is drawn. x, y, h: what his paws will take, and z: how high he is himself by then. n: which way an edge or a wall faces; up: 0 to 1 how far he hangs upright there.
     * man: he leaps at somebody and has not met him yet. slope: how steep the ground there goes up ahead of him. near: 0 to 1 how closely he goes over something on the way. floor(x, y): the ground under a paw there. */
    const LAND = { t: 0, x: 0, y: 0, h: 0, z: 0, wall: false, edge: false, man: false, nx: 0, ny: 0, up: 0, slope: 0, near: 0, roof: null, floor: (x, y) => foot(x, y, LAND.z, LAND.roof) }, off = [0, 0, 0]; let asked = -9, ends = 0, night = null;
    function landing(s, p, me) {
      const L = LAND, late = behind(p, me), b = p.attack, o = b && (b.k === 'pounce' || b.k === 'drop') && !b.hit ? who(s, b.id) : null, man = !!o && o.hp > 0;
      if (night !== s || s.frame < asked || s.frame > asked + 2 || man !== L.man) {
        const f = WW.mod.body.falls(p), r = p.reach; if (r && f.kind !== 'edge' && r.t < f.t) Object.assign(f, { kind: 'edge', end: [r.x, r.y, r.z], n: [-cos(p.heading), -sin(p.heading)], t: r.t, at: [p.x + p.vx * r.t, p.y + p.vy * r.t, p.z + p.vz * r.t - 500 * r.t * r.t] }); // the rules look the way he steers too
        const [x, y, h] = f.end, v = hypot(p.vx, p.vy) || 1, ax = (p.vx / v) * 16, ay = (p.vy / v) * 16; if (night !== s || asked < 0) { off[0] = p.x; off[1] = p.y; off[2] = p.z; } const over = max(h, off[2]) + 8; night = s; asked = s.frame; ends = s.frame + f.t * 60;
        L.x = x; L.y = y; L.h = h; L.z = f.at[2]; L.wall = f.kind === 'wall'; L.edge = f.kind === 'edge'; [L.nx, L.ny] = f.n || [0, 0]; L.up = L.wall ? 1 : L.edge ? max(sm(28, 56, h - L.z), sm(0.8, 1.8, (h - off[2]) / (hypot(x - off[0], y - off[1]) + 1))) : 0;
        geo.floorAt(f.at[0], f.at[1], L.z + 4); L.roof = L.up ? null : pitched(); L.slope = L.roof ? (geo.topOf(L.roof, x + ax, y + ay) - geo.topOf(L.roof, x - ax, y - ay)) / 32 : 0;
        L.near = 0; for (const [a, b, c] of f.pts.slice(1, -2)) { const g = geo.floorAt(a, b, c); if (g > over) L.near = max(L.near, 1 - sm(14, 44, c - g)); }
        L.man = man; if (man) { const z = o.z || 0, dx = o.x - p.x, dy = o.y - p.y, d = hypot(dx, dy) || 1, q = max(0, d - o.r) / d, fall = max(0, p.z - z - 30); L.x = p.x + dx * q; L.y = p.y + dy * q; L.h = z + (o.tall || 66) * 0.74; L.up = L.near = 0; ends = min(ends, s.frame + 60 * (fall > 30 ? (p.vz + Math.sqrt(p.vz * p.vz + 2000 * fall)) / 1000 : max(0, d - o.r - p.r - 14) / v)); }
      }
      L.t = max(0, (ends - s.frame + late) / 60); return L;
    }
    function player(s, me, dt, fade) {
      const p = s.player, w0 = p.state === 'change' ? p.change : p.form === 'wolf' ? 1 : 0, now = s.time; let jumped = false;
      if (!P.last || hypot(P.last[0] - me.x, P.last[1] - me.y) > 90) { P.last = [me.x, me.y, me.z]; RIG.reset(); BODY.reset(); TOM.reset(); P.kneel = P.fold = 0; steam.length = 0; P.a = p.heading; P.speed = 0; marks.length = 0; me2.fresh = true; me2.v = 0; me2.x = me.x; me2.y = me.y; jumped = true; trail[0].n = trail[1].n = 0; } zNow = me.z;
      const cart = p.on && geo.moving && p.ground ? geo.moving.find((q) => q.key === p.on) : null, rx = cart ? (cart.vx || 0) * dt : 0, ry = cart ? (cart.vy || 0) * dt : 0, dx = me.x - P.last[0] - rx, dy = me.y - P.last[1] - ry, dz = me.z - P.last[2], moved = hypot(dx, dy); P.last[0] = me.x; P.last[1] = me.y; P.last[2] = me.z; if (dt > 0) { const v = P.speed; P.speed += (moved / dt - v) * (1 - exp(-30 * dt)); P.haste += ((p.ground && !jumped ? clamp((P.speed - v) / dt / 450, -1, 1) : 0) - P.haste) * (1 - exp(-12 * dt)); }
      // the body turns the way it goes, a little later than the rules do when they turn at once
      let want = p.heading; if (p.state === 'dodge' && !p.hop && p.t < 0.2) want = P.a; if (p.eat) { const o = who(s, p.eat.id); if (o && hypot(o.x - p.x, o.y - p.y) > 5) want = atan2(o.y - p.y, o.x - p.x); } if (p.state === 'pull' && p.grab) want = atan2(-p.grab.ny, -p.grab.nx); const bk = p.attack; if (bk && bk.k === 'back' && bk.to !== undefined && bk.t < bk.over) want = bk.to + PI; /* a kick backwards: his tail is to him until it has landed */ const da = wrap(want - P.a), sharp = p.attack || p.state !== 'free' || p.eat; if (bk && bk.k === 'back') P.whirl = 0.4; else if (P.whirl > 0) P.whirl -= dt; const top = (P.whirl > 0 ? 13 : 28) * dt; /* and then he comes round, not in one frame. Nor does he turn faster than a body can when a bite sends him at somebody beside or behind him: the head sits at the far end of it */ P.a = dt > 0 ? wrap(P.a + max(-top, min(top, da * (1 - exp(-(sharp ? 24 : abs(da) > 0.35 ? 26 : 70) * dt))))) : P.a;
      if (p.state === 'change' && p.to === 'wolf') P.was = 'wolf'; else if (P.was) { if (p.form === 'wolf') P.howl = 0.75; P.was = ''; } const call = p.howl || 0; if (call > P.called + 0.01) P.howl = 0.9; P.called = call; P.howl = max(0, P.howl - dt * (P.speed > 30 || p.attack || !p.ground ? 5 : 1)); const dead = s.over && s.over.why === 'dead';
      if (w0 > 0) {
        const under = roof; roof = null; if (p.state === 'free' || p.state === 'dodge') { const f = floorAt(me.x, me.y), o = pitched(); if (o && me.z - f < 14) roof = o; } ACT.slope = steep(me, P.a, 16); ACT.across = steep(me, P.a + PI / 2, 10); ACT.up = roof && roof === under && !jumped ? dz : 0;
        const wall = p.state === 'climb', hang = p.state === 'hang', q = ACT, c = p.climb, g = p.grab || null, e = 1 - exp(-6 * dt); P.look += ((P.speed < 20 && !p.attack && p.low < 0.5 ? sin(now * 0.7) * 0.35 * sin(now * 0.23) : 0) - P.look) * e; q.x = me.x; q.y = me.y; q.z = me.z; q.a = P.a; q.speed = P.speed; q.turn = p.turn; q.moved = moved; q.low = p.low; q.brake = p.brake; q.charge = p.charge; q.crouch = max(p.crouch, p.stalk || 0); q.vz = p.vz; q.atk = p.attack; q.stun = p.stun; q.howl = sm(0, 0.35, P.howl); q.side = 0; q.wd = p.r; q.look = P.look; q.change = p.change;
        q.on = p.ground; q.rear = p.rear || 0; q.power = p.power || 0; q.level = p.level || 0; q.sprint = p.sprint || 0; q.eat = p.hold ? null : p.eat; q.grip = !!(p.hold || p.drag); q.drag = p.drag || null; P.pin += ((p.attack && p.attack.chomp && p.attack.beat === 'clamp' && who(s, p.attack.id) && who(s, p.attack.id).group !== 'animal' ? 1 : 0) - P.pin) * (1 - exp(-22 * dt)); q.prey = p.hold || p.drag || p.eat || (p.attack && p.attack.id) ? preyAt(s, p, me) : null;
        // may he do something of his own accord? Not while a key is down, nor when he is hidden, seen or hunted, in a rage, on a cart, or with something close over his head
        const key = s.prev && (s.prev.any || s.prev.use || s.prev.jump); q.ease = !key && p.state === 'free' && p.ground && p.form === 'wolf' && !dead && P.speed < 6 && !p.attack && !p.eat && !p.hidden && !(p.hunted > 0) && !((p.seen || 0) > 25) && !p.rage && !(p.rush > 0) && !p.on && !p.drag && !p.hold && !p.stalk && !(p.hurt > 0) && geo.clear(p.x, p.y, p.r * 0.7, p.z, p.tall || 80) ? (WW.still ? 1 : 2) : 0; q.g = g; q.reach = p.reach || null; q.hop = p.hop || null; q.dir = (p.foe || p.strafe || p.drag) && moved > 0.02 && p.state === 'free' ? wrap(atan2(dy, dx) - P.a) : 0; q.t = 0;
        q.glide = p.state === 'free' && p.ground ? p.glide || 0 : 0; q.slip = p.slip || 0; q.ride = cart ? RIDE : null; RIDE[0] = rx; RIDE[1] = ry; q.mode = dead ? 'dead' : p.state === 'change' ? 'change' : wall ? 'wall' : hang ? 'hang' : p.state === 'pull' ? (g ? (g.over ? 'vault' : 'grab') : 'pull') : p.state === 'dodge' ? 'dodge' : p.eat ? 'eat' : !p.ground ? 'air' : 'ground';
        if (q.mode === 'dodge') { const all = C.hop ? C.hop.time : C.fight.dodge, left = max(0, all - p.t); q.side = p.hop ? p.hop.side : sin(wrap(atan2(p.vy, p.vx) - P.a)); q.t = clamp((p.t - behind(p, me) / 60) / all, 0, 1); q.go[0] = p.x + p.vx * left - me.x; q.go[2] = p.y + p.vy * left - me.y; } if ((wall || hang) && c) { const v = hypot(p.vx, p.vy, p.vz); q.a = P.a; q.speed = v; q.moved = hypot(moved, dz); q.go[0] = v > 1 ? p.vx / v : 0; q.go[1] = v > 1 ? p.vz / v : 0; q.go[2] = v > 1 ? p.vy / v : 0; const h = geo.world.parts[c.id]; q.edge = h ? geo.topOf(h, p.x, p.y) : me.z + 58; q.side = (-sin(P.a) * p.vx + cos(P.a) * p.vy) / C.climb.side; q.turn = 0; }
        q.claw = wall && c && c.k !== undefined ? ((c.n || 0) + c.k) / 2 : -1; if (g && (hang || q.mode === 'grab')) { q.wd = (me.x - g.x) * g.nx + (me.y - g.y) * g.ny; q.edge = g.z; if (!hang) { q.speed = 0; q.turn = 0; } }
        if (q.mode === 'pull' && c) { // the old way over, for rules that do not say where the paws are
          const d = hypot(c.x1 - c.x0, c.y1 - c.y0) - p.r * 0.9 - 4; q.ex = c.x0 - c.nx * (d + 2); q.ey = c.y0 - c.ny * (d + 2); q.edge = c.z1; q.t = clamp(p.t / C.climb.pull, 0, 1); q.wd = d; q.speed = 0; }
        if (q.mode !== 'air') asked = -9; q.land = q.mode === 'air' ? landing(s, p, me) : null; if (!P.wolf) RIG.reset(); RIG.solve(q, dt, low3); // back from the man: his paws are not where he left them
      }
      if (w0 < 1) {
        const m = me2, pull = p.state === 'pull', air = !p.ground && !pull, still = P.speed < 8 && p.ground && p.state === 'free' && !dead; if (jumped || !P.man) m.fresh = true; m.v = P.speed; m.len = m.v < 60 ? lerp(34, 56, clamp(m.v / 45, 0, 1)) : lerp(56, 112, clamp((m.v - 60) / 130, 0, 1)); // in the air he takes one long stride, on the foot he left the ground with, and brings the legs together for the landing
        const z = (P.fly += ((air ? 1 : 0) - P.fly) * (jumped ? 1 : 1 - exp(-15 * dt))), up = sm(-190, 90, p.vz); if (air) { const o = 0.98 - m.ph; m.ph = (m.ph + (o - Math.round(o * 2) / 2) * (1 - exp(-12 * dt)) + 1) % 1; P.vz = p.vz; } else { m.ph = (m.ph + moved / m.len) % 1; if (P.vz < 0) P.land = clamp(-P.vz / 620, 0, 1); P.vz = 0; } P.land = max(0, P.land - dt * 3.4); if (z > 0.01) { m.v = lerp(m.v, lerp(15, 38, up), z); m.len = lerp(m.len, lerp(76, 112, up), z); }
        m.x = me.x; m.y = me.y; m.z = me.z; m.a = P.a; m.t = now; if (dead) m.v = 0; const sneak = p.crouch || 0; m.len *= 1 - 0.26 * sneak;
        for (let i = 0; i < 2; i++) arm(m, i, lerp(4.2, 3.8, sneak), lerp(-22.4, -17.5, sneak), lerp(2, 7, sneak), lerp(1, 0.55, sneak)); const u = P.haste, heavy = max(0, -u); let lean = 0.04 + 0.3 * P.land + (u > 0 ? 0.2 : 0.17) * u /* he leans into a start and back into a stop */ + 0.50 * sneak, crouch = max(p.stun > 0 ? 0.7 : 0, sneak * 0.62, P.land * 0.85, 0.34 * heavy), nod = -0.1 * u - 0.30 * sneak; if (p.charge > 0.02) { const q = sm(0, 0.25, p.charge) * (0.6 + 0.4 * p.charge); lean = 0.44 * q; crouch = max(crouch, 0.9 * q); nod = -0.3 * q; arm(m, 0, 6, -11, -14); arm(m, 1, 6, -11, -14); }
        if (air) { const s = m.ph > 0.25 && m.ph < 0.75 ? 0 : 1, f = lerp(4, 11, up); crouch = lerp(0.34, 0.08, up); lean = lerp(0.02, 0.24, up); nod = lerp(0.12, -0.12, up); arm(m, s, lerp(13, 5, up), lerp(4, 9, up), f); arm(m, 1 - s, lerp(13, 9, up), lerp(1, -7, up), lerp(5, -9, up)); } if (pull) { const u = p.grab ? clamp((STEP[p.grab.phase] + p.grab.t - 1) / 4, 0, 1) : clamp(p.t / C.climb.pull, 0, 1); arm(m, 0, 3, lerp(17, -14, u), 14); arm(m, 1, 3, lerp(17, -14, u), 14); lean = 0.45 * u; crouch = 0.7 * u; } if (p.stun > 0) lean = -0.2;
        ease(m, 'fall', dead ? -PI / 2 : 0, 7, dt); m.roll = clamp(p.turn * m.v * 0.0006, -0.2, 0.2) * (air ? 0 : 1); ease(m, 'lean', lean, 13, dt); ease(m, 'crouch', crouch, 15, dt); ease(m, 'nod', nod, 10, dt); m.turn = clamp(p.turn * 0.05, -0.4, 0.4); ease(m, 'hip', still && sneak < 0.1 ? 0.75 * Math.tanh(3 * sin(now * 0.31)) : 0, 1.6, dt); /* standing, his weight is on one leg, and now and then he shifts it */ man(A, m, dt, 14); m.v = P.speed;
      }
      const flash = p.hurt > 0 ? min(0.4, p.hurt * 1.2) : 0; melting(w0, me, dt);
      if (w0 > 0) { if (!P.wolf) BODY.reset(); /* back from the man: his hair and rags know nothing of where he was before */ showWolf(p, me, dt, fade, flash, dead, w0); } if (w0 < 1) { if (!P.man) TOM.reset(); showTom(s, p, me, dt, fade, flash, dead, w0); if (w0 > 0 && TOM.K) { const q = TOM.K.carry('chest', SEAM); for (let i = 0; i < 3; i++) MAN.at[i] = q[i]; } }
      P.wolf = w0 > 0; P.man = w0 < 1; if (w0 === 1) { claws(dt, p, me, fade); scratch(dt, p.ground && P.speed > 60 && (RIG.gli ? RIG.gd > 0.6 : RIG.sit >= 0.3)); } else scratch(dt, false); return P;
    }
    function showWolf(p, me, dt, fade, flash, dead, w0) {
      const red = !!(p.rage || p.rush > 0), snap = RIG.snap, S = SHOW; S.a = P.a; S.fast = clamp((P.speed - 90) / 150, 0, 1); S.floor = me.z; S.dead = !!dead; S.angry = dead ? 0 : p.attack || p.hold || red || w0 < 1 ? 1 : p.charge > 0.05 ? 0.8 : p.hunted > 0 ? 0.4 : 0; S.red = red; S.fade = fade || 0; S.hurt[3] = flash;
      S.rim = 0.9 + 1.3 * snap * snap; S.shine = 3 * RIG.full + 5 * snap; /* the sign of a full charge: a glint runs over his back and his eyes light up */ BODY.show(RIG, dt, S);
    }
    /* Tom's own body on the cones that man() has just filled. */
    const HOLD = [0, 1].map(() => ({ at: [0, 0, 0], dir: [1, 0, 0], back: [0, 1, 0], w: 0 })), SEE = [0, 0, 0];
    function showTom(s, p, me, dt, fade, flash, dead, w0) {
      const o = HIM, night = s.mode === 'night' || s.lane && s.lane.phase === 'morning', g = p.state === 'pull' && p.grab, whom = s.talk && s.talk.id ? who(s, s.talk.id) : null; o.x = me.x; o.y = me.y; o.a = P.a; o.floor = me.z; o.floorAt = floorAt; o.speed = dead ? 0 : P.speed; o.turn = p.turn; o.loose = !p.ground || !!dead || p.state === 'pull'; o.dead = !!dead; o.lie = abs(me2.fall) / (PI / 2); o.kneel = P.kneel; o.fold = P.fold; o.arms = p.ground && p.state === 'free' && !dead && !(p.stun > 0) ? 1 - max(p.crouch || 0, min(1, p.charge || 0), P.land) : 0;
      o.see = null; if (whom && !dead) { SEE[0] = whom.x; SEE[1] = (whom.z || 0) + (whom.tall || 66) * 0.92; SEE[2] = whom.y; o.see = SEE; } o.hard = max(P.kneel, p.stun > 0 ? 1 : 0, p.hunted > 0 ? 0.35 : 0); o.cold = night && !p.room ? 1 : 0; o.air = night ? COLD : PALE; o.rim = lerp(0.55, 0.9, w0); o.fade = fade || 0; o.hurt[3] = flash;
      // over an edge his palms lie on top of it, a shoulder's width apart, until he is up
      o.hold = null; if (g) { const u = STEP[g.phase] + g.t, tx = -g.ny, ty = g.nx, along = (me.x - g.x) * tx + (me.y - g.y) * ty, w = sm(0, 0.35, u) * (1 - sm(3.45, 4.1, u)), right = -sin(P.a) * tx + cos(P.a) * ty > 0 ? 1 : -1; for (let i = 0; i < 2; i++) { const h = HOLD[i], v = along + (i ? 7.4 : -7.4) * right; h.at[0] = g.x + tx * v - g.nx * 2.6; h.at[1] = g.z + 0.4; h.at[2] = g.y + ty * v - g.ny * 2.6; h.dir[0] = -g.nx; h.dir[2] = -g.ny; h.w = w; } o.hold = HOLD; }
      TOM.show(A, dt, o);
    }
    /* From one to the other: he goes down on his knees and doubles over, and while he is down the wolf comes through from back and shoulders and the man goes, in clumps, both dark meanwhile, with his breath steaming off him. There he gets up again in his own time, also when the rules let him go already. */
    const SEAM = [0, 1.40, 0.13] /* between his shoulder blades: there it begins */, MAN = { far: 0, side: -1, dark: 0, reach: 54, at: [0, 0, 0] }, WOLF = { far: 0, side: 1, dark: 0, reach: 54, at: MAN.at }, steam = []; let boil = 0, many = 0;
    function melting(w0, me, dt) {
      const down = w0 > 0 && w0 < 1 ? sm(0, 0.32, w0) : 0, over = w0 > 0 && w0 < 1 ? sm(0.03, 0.40, w0) : 0, rise = dt / (P.speed > 20 ? 0.4 : 0.85); P.kneel = w0 === 1 ? 0 : max(down, P.kneel - rise); P.fold = w0 === 1 ? 0 : max(over, P.fold - rise * 1.1);
      const mid = w0 > 0 && w0 < 1; if (BODY.K) BODY.K.melt = mid ? WOLF : null; if (TOM.K) TOM.K.melt = mid ? MAN : null; if (mid) { MAN.far = WOLF.far = clamp((w0 - 0.30) / 0.50, 0, 1); MAN.dark = WOLF.dark = 0.80 * sm(0.04, 0.30, w0) * (1 - sm(0.74, 1, w0)); }
      for (const q of steam) { q.t += dt; q.x += q.vx * dt; q.h += q.vh * dt; q.y += q.vy * dt; } while (steam.length && steam[0].t > steam[0].life) steam.shift();
      boil = mid && dt > 0 ? boil + dt * 30 * sin(PI * clamp((w0 - 0.08) / 0.92, 0, 1)) : 0; while (boil >= 1) { boil--; const n = many++, a = n * 2.4, r = 3 + (n * 7) % 9, f = ((n * 5) % 11) / 11; steam.push({ x: MAN.at[0] - cos(P.a) * 20 * f + cos(a) * r, h: MAN.at[1] - 4 * f, y: MAN.at[2] - sin(P.a) * 20 * f + sin(a) * r, vx: cos(a) * 5, vh: 13 + (n % 4) * 5, vy: sin(a) * 5, t: 0, life: 0.8 + (n % 5) * 0.14, s: 3 + (n % 3) }); } // off his back, as off a horse in winter
      if (G.sprite) for (const q of steam) { const u = q.t / q.life; G.sprite(q.x, q.h, q.y, q.s + 9 * u, HIM.air, 0.15 * (1 - u) * min(1, u * 5), 0); }
    }
    /* Three pale crescents behind the claws, so that a blow can be read: a sharp edge outside, nothing inside, and under each a dark one a little further out, because pale on pale stone is not seen. They hang in the air along the way the claws went, come along with him for the most part, and are gone LAST seconds after the claws have passed.
     * One trail for each paw: where the claws were and which way the arm pointed, the newest first, no closer together than GAP. */
    const LAST = 0.17, GAP = 1 / 80, MANY = 18, LONG = 7, trail = [0, 1].map(() => ({ q: new Float64Array(MANY * LONG), n: 0, since: 0, up: 0, on: false })), at = new Float64Array(MANY * 3 * 8), va = [0, 0, 0], vb = [0, 0, 0], vc = [0, 0, 0], vd = [0, 0, 0], ca = [0, 0, 0, 0], cb = [0, 0, 0, 0], cc = [0, 0, 0, 0], cd = [0, 0, 0, 0], away = [0, 0, 0], SHADE = [0.03, 0.03, 0.05];
    function claws(dt, p, me, fade) {
      const R = RIG, tab = p.attack && R.tab, live = !!(tab && tab.hands && !tab.prey && R.tau > 0.92 && R.tau < 2.2), gx = (me.x - away[0]) * 0.82, gh = (me.z - away[1]) * 0.82, gy = (me.y - away[2]) * 0.82; away[0] = me.x; away[1] = me.z; away[2] = me.y;
      for (let i = 0; i < 2; i++) {
        const T = trail[i], q = T.q, J = R.J[i + 2], on = live && !(tab.one && (i ? 1 : -1) !== R.side); if (dt > 0) {
          for (let n = 0; n < T.n; n++) { const o = n * LONG; q[o] += gx; q[o + 1] += gh; q[o + 2] += gy; q[o + 6] += dt; } while (T.n && q[(T.n - 1) * LONG + 6] > LAST) T.n--;
          if (on) { if (!T.on) { T.n = T.up = 0; T.since = 1; } T.since += dt; if (T.since >= GAP) { q.copyWithin(LONG, 0, (MANY - 1) * LONG); T.n = min(MANY, T.n + 1); T.since = 0; } for (let j = 0; j < 3; j++) { q[j] = J[12 + j] + (J[12 + j] - J[9 + j]) * 0.9; q[3 + j] = q[j] - J[j]; } q[6] = 0; } T.on = on;
        } if (T.n > 2 && G.tri) crescent(T, 1 - 0.7 * (fade || 0));
      }
    }
    /* Where paws slide they leave scratches: three thin dark lines for each touch of a paw, gone after a few seconds. A long one is made of pieces that run on into each other (nx, ny: across it where it begins), thin where the claws go in and where they come out. The newest last. */
    const STAY = 5, SCRATCHES = 26, marks = [], open = [null, null, null, null], pen = [0, 1, 2, 3].map(() => [0, 0, 0]), ink = [[0.13, 0.11, 0.09, 0], [0.13, 0.11, 0.09, 0]], NAIL = [[-2.7, 0.45, 0.7, 5], [-0.2, 0.7, 1, 0], [2.4, 0.55, 0.85, 3]]; // a claw: how far across, how broad, how dark, how much later it goes in
    function scratch(dt, on) {
      for (const m of marks) m.t -= dt; while (marks.length && marks[0].t <= 0) marks.shift();
      for (let i = 0; i < 4; i++) {
        const J = RIG.J[i], x = J[9], y = J[11], h = on ? floorAt(x, y) : 0, m = open[i]; if (!on || !RIG.feet[i].free || J[10] - h > 2.2) { if (m) m.out = true; open[i] = null; continue; }
        if (m && hypot(x - m.x0, y - m.y0) < 28) { m.x1 = x; m.y1 = y; m.h1 = h; m.t = STAY; } else { const on1 = m && hypot(m.x1 - m.x0, m.y1 - m.y0) || 0; marks.push((open[i] = on1 ? { x0: m.x1, y0: m.y1, h0: m.h1, x1: x, y1: y, h1: h, t: STAY, nx: -(m.y1 - m.y0) / on1, ny: (m.x1 - m.x0) / on1, on: true, out: false } : { x0: x, y0: y, h0: h, x1: x, y1: y, h1: h, t: STAY, nx: 0, ny: 0, on: false, out: false })); if (marks.length > SCRATCHES) marks.shift(); }
      }
      if (G.tri) for (const m of marks) {
        const dx = m.x1 - m.x0, dy = m.y1 - m.y0, l = hypot(dx, dy); if (l < (m.on ? 1 : 5)) continue; const nx = -dy / l, ny = dx / l, a = 0.42 * min(1, m.t / 2), [ia, ib] = ink;
        for (const [side, broad, dark, late] of NAIL) {
          ia[3] = a * dark * (m.on ? 1 : 0.2); ib[3] = a * dark * (m.out ? 0.15 : 1);
          for (let j = 0; j < 4; j++) { const e = j > 1, o = side + (j % 2 ? 1 : -1) * broad * (e ? (m.out ? 0.3 : 1) : m.on ? 1 : 0.3), k = e || m.on ? 0 : min(late, l * 0.4) / l, v = pen[j], ax = e || !m.on ? nx : m.nx, ay = e || !m.on ? ny : m.ny; v[0] = (e ? m.x1 : m.x0 + dx * k) + ax * o; v[1] = (e ? m.h1 : m.h0) + 2.4 /* streets and squares are drawn up to 2 above the ground */; v[2] = (e ? m.y1 : m.y0 + dy * k) + ay * o; }
          G.tri(pen[0], pen[1], pen[2], ia, ia, ib); G.tri(pen[1], pen[3], pen[2], ia, ib, ib);
        }
      }
    }
    function crescent(T, strength) {
      const { q, n } = T, sub = n > 9 ? 1 : n > 5 ? 2 : 3, m = (n - 1) * sub + 1; // a smooth line through the places: x, h, y, across x, h, y, age
      for (let i = 0; i < m; i++) { const j = min(n - 2, (i / sub) | 0), u = i / sub - j, a = max(0, j - 1) * LONG, b = j * LONG, c = (j + 1) * LONG, d = min(n - 1, j + 2) * LONG, u2 = u * u, u3 = u2 * u, w0 = (2 * u2 - u - u3) / 2, w1 = (3 * u3 - 5 * u2 + 2) / 2, w2 = (4 * u2 + u - 3 * u3) / 2, w3 = (u3 - u2) / 2, o = i * 8; for (let e = 0; e < 3; e++) { at[o + e] = q[a + e] * w0 + q[b + e] * w1 + q[c + e] * w2 + q[d + e] * w3; at[o + 3 + e] = lerp(q[b + 3 + e], q[c + 3 + e], u); } at[o + 6] = lerp(q[b + 6], q[c + 6], u); }
      const mid = (m >> 1) * 8, tm = at[mid] - at[mid + 8], tn = at[mid + 2] - at[mid + 10], up = T.up || (T.up = tn * at[mid + 3] - tm * at[mid + 5] < 0 ? -1 : 1); // the sharp edge is the upper one, and stays it
      for (let i = 0; i < m; i++) { // across: at right angles to the way of the claws and to the arm, turned a little along the arm so that it is never seen edge on
        const o = i * 8, a = max(0, i - 1) * 8, b = min(m - 1, i + 1) * 8, tx = at[a] - at[b], th = at[a + 1] - at[b + 1], ty = at[a + 2] - at[b + 2], rx = at[o + 3], rh = at[o + 4], ry = at[o + 5]; let x = th * ry - ty * rh, h = ty * rx - tx * ry, y = tx * rh - th * rx; const l = hypot(x, h, y) || 1, r = 0.45 / (hypot(rx, rh, ry) || 1); at[o + 3] = (x / l) * up + rx * r; at[o + 4] = (h / l) * up + rh * r; at[o + 5] = (y / l) * up + ry * r;
      }
      for (const ink of [SHADE, CLAW]) for (let g = -1; g < 2; g++) for (let i = 0; i < m; i++) {
        const o = i * 8, u = i / (m - 1), fat = Math.sqrt(sin(PI * min(1, 0.06 + 0.94 * (1 - u) ** 0.8))), life = clamp(1 - at[o + 6] / LAST, 0, 1), s = g * 5.6 * (0.62 + 0.38 * sin(PI * u)), w = (g ? 3.0 : 3.8) * fat * (0.35 + 0.65 * life), dark = ink === SHADE, out = dark ? 1.1 * fat : 0, inner = dark ? 0.5 * w - 0.5 * fat : -0.5 * w /* the dark one is only an outline, or the two together look like a pipe */, e = strength * life * (g ? 0.50 : 0.72) * min(1, 0.25 + u * 5) * (dark ? 0.7 : 1);
        for (let j = 0; j < 3; j++) { const c = at[o + j], d = at[o + 3 + j]; vc[j] = c + d * (s + w * 0.5 + out); vd[j] = c + d * (s + inner); cc[j] = cd[j] = ink[j]; } cc[3] = e; cd[3] = 0;
        if (i) { G.tri(va, vb, vc, ca, cb, cc); G.tri(vb, vd, vc, cb, cd, cc); } for (let j = 0; j < 3; j++) { va[j] = vc[j]; vb[j] = vd[j]; } for (let j = 0; j < 4; j++) { ca[j] = cc[j]; cb[j] = cd[j]; }
      }
    }
    return { player, P, beast: RIG, body: BODY, man: TOM, cones: A, reset() { P.last = null; } };
  };
})(window);
