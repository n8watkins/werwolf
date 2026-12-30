/* How you move. He has weight: getting going, stopping and turning take time, and the faster he goes the wider he turns. Paws and feet grip, and he goes where his
 * body points; only when he is thrown round a corner flat out do they lose their hold, and he glides on the old way until they have it again (glide).
 * The names written on the player for the skeleton and the screen are listed in BUILD.md. All of them are plain data. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { cos, sin, atan2, hypot, abs, max, min, sqrt, sign, PI } = Math, { emit, noise } = WW.sim, J = C.jump, K = C.climb, T = C.stamina, H = C.hop;
  const PHASE = ['catch', 'swing', 'kick', 'chest', 'legs'], DEEP = 44, GRIP = 200; // the parts of going over an edge, how deep he sinks in water, and how fast he may still be rising when his claws take a wall
  const spend = (p, n) => { p.stamina = max(0, p.stamina - n * (p.monster ? C.monster.toil : 1)); p.wait = T.wait; if (p.stamina <= 0) p.tired = true; };
  const near = (a, b, t) => a + clamp(b - a, -t, t);
  /* How tall he is right now: it follows how far down he is. */
  const height = (p) => (p.form === 'wolf' ? lerp(p.tall, C.wolf.low, p.low) : p.tall);
  const least = (p) => (p.form === 'wolf' ? C.wolf.low : p.tall - 2); // and how low he can get

  function init(s) { const p = s.player; where(p); Object.assign(p, { stance: 0, low: p.form === 'wolf' ? 1 : 0, rear: 0, sprint: 0, burst: 0, arc: null, leap: null, grab: null, reach: null, hop: null, hopT: 0, chain: 0, foe: 0, strafe: 0, deaf: 0, slip: 0, glide: 0, graze: 0, gather: null, jumpT: 0, coyote: 0, dodgeT: 0, dodgeA: null, lock: 0, blind: 0, howl: 0 }); }
  /* A press that comes a moment too early is kept: a dodge until his paws are on the ground again, a jump until he lands or his claw or his hop is done.
   * A jump key that is still down has not had its jump yet, so it is kept for as long as it is down: only the leap itself, or the blow that Space is for, uses it up. */
  function remember(s, p, inp, m) {
    if (inp.dodge) { p.dodgeT = H.keep; p.dodgeA = m > 0.1 ? atan2(inp.y, inp.x) : null; } else p.dodgeT = max(0, p.dodgeT - DT);
    const k = p.attack && p.attack.k; p.jumpT = k === 'uproot' ? 0 : inp.jump && !s.prev.jump ? J.early : k === 'claw' || p.state === 'dodge' ? p.jumpT : max(inp.jump && p.jumpT > 0 ? 1e-3 : 0, p.jumpT - DT);
  }

  /* p.room: the room he is in, or null. Half of a doorway counts as inside, so rain and light change in the middle of the wall. */
  const where = (p) => { const r = geo.room(p.x, p.y, p.z + 5, 7); p.room = r ? r.id : null; };
  function step(s, inp) { if (WW.hunt) WW.hunt.step(s, inp); move(s, inp); where(s.player); if (WW.instincts) WW.instincts.passes(s); }
  function move(s, inp) {
    const p = s.player, wolf = p.form === 'wolf', m = hypot(inp.x, inp.y); if (p.stance === undefined) init(s); p.t += DT; p.hurt = max(0, p.hurt - DT); p.safe = max(0, p.safe - DT); p.deaf = max(0, p.deaf - DT); p.hopT = max(0, p.hopT - DT);
    p.wait -= DT; if (p.wait <= 0) p.stamina = min(T.max, p.stamina + (wolf ? WW.strength(p).back : T.back) * DT); if (p.stamina > T.tired) p.tired = false;
    if (p.state !== 'free') { p.slide = null; p.perch = 0; } if (p.state !== 'pull' && p.state !== 'hang') p.grab = null; if (p.state !== 'free' || !p.charge) p.arc = p.gather = null; if (p.state !== 'free') p.strafe = 0; if (p.state !== 'free' && p.state !== 'climb') p.reach = null; if (p.state !== 'dodge') p.hop = null; remember(s, p, inp, m);
    if (inp.stance && wolf && !p.sub && p.state !== 'change') { p.stance = p.stance ? 0 : 1; emit(s, 'stance', { to: p.stance }); } if (inp.lock) lock(s, p, inp, wolf); else if (inp.swap && p.lock) other(s, p, inp.swap); if (inp.howl) howl(s, p, wolf); p.howl = max(0, (p.howl || 0) - DT); if (s.frame % 6 === 0) { held(s, p, wolf); watch(s, p, wolf); }
    if (inp.change && !p.sub) change(s); if (p.state === 'change') { p.sprint = 0; p.vx *= 0.9; p.vy *= 0.9; p.change = clamp(p.to === 'wolf' ? p.t / 1.3 : 1 - p.t / 1.3, 0, 1); if (p.t >= 1.3) { WW.become(s, p.to); p.state = 'free'; emit(s, 'changed', { to: p.to }); if (p.to === 'wolf') noise(s, p.x, p.y, 900, 'howl', 'player'); } gravity(s, p); return; }
    if (p.stun > 0) { p.stun -= DT; if (p.state !== 'free') fall(p, p.vx, p.vy); p.vx *= 0.88; p.vy *= 0.88; p.speed = hypot(p.vx, p.vy); p.charge = p.sprint = 0; p.arc = null; if (!p.ground) { p.deaf = 0.35; if (p.vz > 0) p.vz *= 0.88; } /* hurt in the air he falls, and takes hold of nothing on the way */ shift(s, p); gravity(s, p); return; }
    if (p.state === 'climb') { cling(s, p, inp, m); return; } if (p.state === 'hang') { hanging(s, p, inp, m); return; } if (p.state === 'pull') { pull(s, p, inp, m); return; }
    if (p.state === 'dodge') { hopping(s, p); return; }
    if (WW.dive && WW.dive.step(s, p, inp, m)) return; // under water, dive.js
    if (dodge(s, p)) return;
    free(s, p, inp, m, wolf);
  }

  /* Somebody by the leg and going backwards with him. While he leaps and climbs with him (d.borne, moves.js) his own legs are free. */
  const hauling = (p) => !!p.drag && !p.drag.borne;
  /* Up or down on the legs. A sprint is always on all fours, a blow may rise (p.rear), and under a low roof he stays down. */
  function stand(p, wolf) {
    let want = !wolf ? 0 : p.sprint > 0.05 || p.drag ? 1 : p.stance ? 0 : 1; if (wolf) want = min(want, 1 - (p.rear || 0));
    if (want < p.low && !geo.clear(p.x, p.y, p.r * 0.7, p.z, p.tall)) want = p.low; p.low = near(p.low, want, DT * C.wolf.stand * (p.rear > 0 ? 2 : 1));
  }

  function free(s, p, inp, m, wolf) {
    const Q = wolf ? WW.strength(p) : C.man, still = p.attack || p.eat, haste = m > 0.1 && inp.run && !still && !p.drag, run = haste && !p.tired, walk = wolf ? lerp(Q.walk, p.foe ? Q.fight : Q.trot, p.low) : Q.walk, slow = p.wet || p.crouch ? 0.5 : 1, v = p.speed, was = p.heading, ia = m > 0.1 ? atan2(inp.y, inp.x) : 0;
    const top = still || (p.gather && p.gather.still) ? 0 : m * (run ? Q.run : haste ? Q.tired : walk) * (wolf && WW.hunt ? WW.hunt.speed(s) : 1) * slow; // on a trail he is faster (hunt.js); out of breath he still lopes, and gets it back meanwhile
    if (run && p.ground) { if (wolf && p.sprint < 0.05 && !p.burst) { p.burst = 0.35; spend(p, T.burst); emit(s, 'sprint'); } spend(p, (wolf ? Q.spend * (WW.hunt ? WW.hunt.effort(s) : 1) : T.runMan) * DT); } if (run) p.wait = max(p.wait, 0.2); p.burst = run ? max(1e-3, p.burst - DT) : 0;
    if (p.ground || !haste) p.sprint = near(p.sprint, !wolf || !haste ? 0 : run ? 1 : 0.4, DT * (run ? 2.6 : p.ground ? 3.5 : 1.2));
    p.crouch = near(p.crouch, inp.drop && p.ground ? 1 : 0, DT * 7); stand(p, wolf);
    if (p.ground) {
      const foe = wolf && !haste && !still && p.foe ? find(s, p.foe) : null, fa = foe ? atan2(foe.y - p.y, foe.x - p.x) : 0, far = foe ? hypot(foe.x - p.x, foe.y - p.y) : 1e9, on = p.strafe ? 1.15 : 1, on1 = foe && p.lock, round = !p.charge && far < (on1 ? 520 : Q.circle * on) && m > 0.1 && (on1 || abs(wrap(ia - fa)) < 1.6 * on), eyes = far < Q.face || on1 ? fa : p.heading; // locked on, he goes backwards too with his face to him
      if (hauling(p)) haul(p, ia, m);
      else if (round) circle(p, Q, ia, fa, top, v);
      else if (abs(p.strafe) > 0.12 && !still) circle(p, Q, m > 0.1 ? ia : atan2(p.vy, p.vx), m > 0.1 ? ia : eyes, top, v); // out of the sideways step without losing his speed: only the body turns
      else {
        if (p.strafe) { p.speed *= max(0.2, cos(atan2(p.vy, p.vx) - p.heading)); p.strafe = 0; }
        const want = m > 0.1 && !still ? ia : v < 60 && !still ? eyes : p.heading, off = wrap(want - p.heading), F = grips(s, Q), way = v > 60 && !still && !p.graze ? wrap(atan2(p.vy, p.vx) - p.heading) : 0;
        if (wolf && !still && (p.glide || (v > Q.slide && (abs(way) > 0.2 || (m > 0.1 && abs(off) > Q.sharp && !p.gather))))) glide(s, p, Q, F, m, ia, top);
        else {
          if (abs(way) > 0.01) p.speed *= max(0.2, cos(way)); // he came down, or out of a blow, pointing another way than he goes
          const stop = min(Q.brake, F * 0.7); let goal = top, rate = v < top ? (p.burst > 0.01 && wolf ? Q.burst * min(1, 0.4 + (0.35 - p.burst) * 6) : lerp(Q.push, Q.accel, min(1, v / (Q.trot || Q.walk)))) : lerp(Q.push, Q.coast, min(1, v / Q.run)); // he loads his hind legs before they throw him forward
          const back = m > 0.1 && abs(off) > 1.9 && wolf && v > Q.fight * 1.1; if (back) { goal = 0; rate = stop; } else if (m > 0.1 && abs(off) > 0.8 && !p.gather) goal = min(goal, top * max(0.3, 1.25 - abs(off) * 0.45)); if (!m && v > (Q.fight || Q.walk) * 1.1) rate = stop;
          const sit = wolf && v > 90 && (back || (!m && (p.brake > 0 || v > Q.fight * 1.1))) ? 1 : 0; p.brake = near(p.brake, sit, DT * (sit ? 11 : 6));
          const t = min(Q.turn, F / max(1, v)) * (back ? 0.6 : 1) * DT; p.heading = wrap(p.heading + clamp(off, -t, t)); p.speed = still ? p.speed * 0.8 : near(p.speed, goal, rate * DT);
          if (!p.attack) { p.vx = cos(p.heading) * p.speed; p.vy = sin(p.heading) * p.speed; } p.slip = 0;
        }
      }
      if (p.brake > 0.5 && s.frame % 5 === 0) emit(s, 'skid', { x: p.x, y: p.y, z: p.z, v: min(1, p.speed / Q.run), wet: wets(s) }); if (haste && wolf && p.speed > Q.slide) bowl(s, p);
    } else { // in the air it keeps its way, and comes down where the mark was: what was held when he leapt changes nothing. Another way, held a moment, steers a little
      p.brake = p.strafe = p.glide = p.slip = 0; const L = p.leap; if (L) { const q = m < 0.1 ? 0 : L.a === null ? 9 : wrap(ia - L.a); if (abs(q) > 0.6) L.off += DT; else { L.off = 0; if (q) L.a = wrap(L.a + clamp(q, -7 * DT, 7 * DT)); } if (L.off > 0.07 || still) p.leap = null; } let to = null, k = 4; // when the camera swings in behind him the same key points another way bit by bit: that is not steering
      if (p.leap) { if (p.leap.n) { to = atan2(-p.leap.n[1], -p.leap.n[0]); k = 14; } else if (p.speed > 60) { to = atan2(p.vy, p.vx); k = 9; } } else if (m > 0.1) { p.vx += inp.x * J.air * DT; p.vy += inp.y * J.air * DT; to = ia; } if (to !== null) p.heading = wrap(p.heading + clamp(wrap(to - p.heading), -k * DT, k * DT)); const cap = max(p.launch || 0, Q.walk * 1.2), q = hypot(p.vx, p.vy); if (q > cap) { p.vx *= cap / q; p.vy *= cap / q; } p.speed = hypot(p.vx, p.vy);
    }
    p.turn += (wrap(p.heading - was) / DT - p.turn) * 0.25;
    jumping(s, p, inp, m, wolf, still);
    if (p.ground && haste && wolf && v > 240 && !p.charge && !p.hold) spring(s, p, ia);
    if (p.slide) { sliding(s, p, inp, m); if (p.state !== 'free') return; } if (wolf && p.ground && p.perch) settle(p, inp, m);
    const wall = shift(s, p), hits = wall.hits.slice(); p.graze = hits.length ? 1 : 0; if (p.glide && p.graze && m > 0.1 && inp.x * wall.nx + inp.y * wall.ny < (p.speed < 140 ? -0.2 : -0.75) * m) p.glide = p.slip = 0; gravity(s, p, inp); // he slid to the very wall he wants to go at: there he has his feet again
    const paws = !hauling(p) && !p.gather /* while he gathers the stick only aims: he does not climb what he leans on or runs past, and what is right in his way makes him leap */ && (!still || (!p.ground && !p.eat && loose(s, p.attack))); if (p.ground) { p.leap = null; p.reach = null; } else if (paws && air(s, p, inp, m)) { p.attack = null; return; }
    const way = !paws || !hits.length || p.glide /* a wall he slides into only bumps him */ ? null : p.leap && p.speed > 40 ? { x: p.vx / p.speed, y: p.vy / p.speed } : m > 0.1 ? { x: inp.x / m, y: inp.y / m } : null; // on a leap he takes the wall he flies at
    if (way) { meet(s, p, hits, way, haste, wolf, inp, m); if (p.state !== 'free') { p.attack = null; return; } if (p.ground) sidle(s, p, hits, way); } else p.press = 0;
    const w = geo.world.water(p.x, p.y), wet = w !== null && w !== undefined && p.z < w - 22; if (wet && !p.wet) emit(s, 'splash', { x: p.x, y: p.y }); p.wet = wet; if (wet && p.z < w - DEEP) { p.z = w - DEEP; p.vz = max(0, p.vz); p.ground = true; } if (p.charge > 0 && p.gather) mark(p, wolf);
    p.hidden = (wolf ? p.sprint < 0.1 : p.speed < 200) && p.ground && !p.attack && (p.perch > 0 && p.speed < 60 && !!under(p).leaf /* up in the leaves of any tree, as in the crowns */ || geo.world.hides.some((h) => h.kind === 'crown' ? p.z >= h.z && p.z < h.z + h.h && p.speed < 60 && hypot(h.x - p.x, h.y - p.y) < h.r : h.kind !== 'hatch' && abs(h.x - p.x) < h.r && abs(h.y - p.y) < h.r && hypot(h.x - p.x, h.y - p.y) < h.r * (p.crouch > 0.5 || h.kind === 'hay' ? 1 : 0.5) && p.z < 90 + geo.world.ground(h.x, h.y)));
    if (p.ground && WW.running(p) && s.frame % 20 === 0) noise(s, p.x, p.y, 260, 'step', 'player');
  }

  /* How wet the ground is, 0 to 1, and what paws and feet hold on it. */
  const wets = (s) => (s.night && s.night.weather && s.night.weather.wet) || 0, grips = (s, Q) => lerp(Q.grip, Q.wet || Q.grip, wets(s));
  /* Thrown round a corner flat out: his nose swings to where he wants to go, but his weight goes on the old way, and his paws scrabble for hold. They turn that way
   * toward his nose as fast as they grip, and what goes into braking is not there for turning. His nose never gets further ahead than Q.slip, so he cannot spin, and
   * the slower he gets and the longer it lasts the better they hold, so it always ends. p.slip: how far his nose is ahead of the way he goes, p.glide: for how many seconds. */
  function glide(s, p, Q, F, m, ia, top) {
    const v = max(1, hypot(p.vx, p.vy)), way = atan2(p.vy, p.vx), was = wrap(p.heading - way), keen = m > 0.1; let off = keen ? wrap(ia - way) : 0; if (abs(off) > 2.6 && off * was < 0) off = -off; // sent right back he goes on round the way he has begun
    const hard = clamp((abs(off) - 0.5) / 1.4, 0, 1), most = Q.slip * clamp((2 - p.glide) * 2, 0.1, 1), aim = clamp(off, -most, most), slip = near(was, aim, (abs(was) > Q.slip ? 14 : keen ? Q.swing : 4) * DT), drag = keen ? Q.brake * hard : Q.brake, hold = F * (1 + 2 * max(0, p.glide - 1)), G = off * was < 0 ? 0 : sqrt(max(hold * hold * 0.25, hold * hold - drag * drag)) * min(1, abs(slip) / 0.4), t = min(Q.turn, G / v) * DT, on = way + clamp(off, -t, t), turn = clamp(wrap(on + slip - p.heading), -Q.turn * DT, Q.turn * DT);
    p.speed = hard > 0 || !keen ? max(min(v, 60), v - drag * DT) : near(v, top, Q.accel * 0.6 * DT); p.vx = cos(on) * p.speed; p.vy = sin(on) * p.speed; p.heading = wrap(p.heading + turn); p.slip = wrap(p.heading - on); p.brake = near(p.brake, 0, DT * 6);
    const say = { x: p.x, y: p.y, z: p.z, v: min(1, (v / Q.run) * (0.3 + abs(slip) / Q.slip)), wet: wets(s) }; if (!p.glide || s.frame % 4 === 0) emit(s, 'skid', { ...say, slip }); if (s.frame % 20 === 0) noise(s, p.x, p.y, 320, 'step', 'player'); p.glide += DT;
    if (p.glide > 0.1 && (v < 40 /* stopped by a wall */ || (abs(p.slip) < 0.08 && (abs(off) < 0.15 || v < 120 || p.glide > 1.5)))) { p.glide = p.slip = 0; emit(s, 'grip', say); }
  }

  /* A leap at nobody, or at somebody who is dead by now, is still a leap: the paws take an edge on the way, and that ends the blow. */
  const loose = (s, a) => { if (!a || (a.k !== 'pounce' && a.k !== 'drop') || a.hit) return false; const o = a.id && WW.fight ? WW.fight.byId(s, a.id) : null; return !(o && o.hp > 0); };

  // ---- Foes, and people in the way ------------------------------------------------
  const find = (s, id) => { for (const l of [s.guards, s.bosses]) for (const o of l) if (o.id === id) return o; return null; };
  const hostile = (o) => o.hp > 0 && (o.group === 'boss' ? o.mode !== 'idle' && o.mode !== 'dead' : o.mode === 'chase' || o.mode === 'attack');
  /* The one enemy he keeps his eyes on: the nearest one who is after him, and he does not change his mind for a small difference. */
  function watch(s, p, wolf) {
    if (p.lock) { p.foe = p.lock; return; } let best = null, bd = C.wolf.notice; if (wolf) for (const l of [s.guards, s.bosses]) for (const o of l) { const mine = o.id === p.foe, d = hypot(o.x - p.x, o.y - p.y) - (mine ? 80 : 0); if (d < bd && abs((o.z || 0) - p.z) < 90 && (hostile(o) || mine && o.hp > 0 && o.mode === 'down')) { bd = d; best = o; } } p.foe = best ? best.id : 0;
  }
  /* Locked on (the middle mouse button): he keeps his eyes on one enemy, and the camera with him, until the button is pressed again, the enemy is dead, or he has not been seen for a while.
   * LOCK: from how near one can be picked, how far off he is lost, how far to the side of the view he may stand, how long he may be out of sight, and how near the next one must be who takes the place of the dead. */
  const LOCK = { near: 760, far: 1000, wide: 0.95, blind: 2.5, next: 420 };
  const seen = (p, o) => geo.sees(p.x, p.y, p.z + 45, o.x, o.y, (o.z || 0) + 45), fights = (o) => o.hp > 0 && o.mode !== 'gone' && o.mode !== 'in' && !o.held;
  function lockable(s, p, far) { const l = []; for (const g of [s.guards, s.bosses]) for (const o of g) { const d = hypot(o.x - p.x, o.y - p.y); if (fights(o) && d < far && abs((o.z || 0) - p.z) < 260 && seen(p, o)) l.push({ o, d, a: atan2(o.y - p.y, o.x - p.x) }); } return l; }
  function lock(s, p, inp, wolf) {
    if (p.lock) { p.lock = 0; p.foe = 0; emit(s, 'lock', { id: 0 }); return; } const yaw = inp.look ? inp.look.yaw : p.heading; let b = null, bv = 1e9;
    if (wolf) for (const q of lockable(s, p, LOCK.near)) { const off = abs(wrap(q.a - yaw)); if (off > LOCK.wide && q.d > 120) continue; const v = q.d * (1 + 1.8 * off) * (hostile(q.o) ? 0.7 : 1); if (v < bv) { bv = v; b = q.o; } }
    if (b) take(s, p, b); else emit(s, 'nolock');
  }
  function take(s, p, o) { p.lock = p.foe = o.id; p.blind = 0; emit(s, 'lock', { id: o.id }); }
  /* The next one to the right (1) or to the left (-1) of the one he is locked on to, as he sees them. */
  function other(s, p, way) {
    const now = find(s, p.lock); if (!now) return; const a = atan2(now.y - p.y, now.x - p.x); let b = null, bv = 9; for (const q of lockable(s, p, LOCK.near)) { if (q.o === now) continue; const v = wrap(q.a - a) * way; if (v > 0 && v < bv) { bv = v; b = q.o; } } if (b) take(s, p, b);
  }
  function held(s, p, wolf) {
    if (!p.lock) return; const o = find(s, p.lock), d = o ? hypot(o.x - p.x, o.y - p.y) : 1e9; if (wolf && o && fights(o) && d < LOCK.far) { p.blind = seen(p, o) ? 0 : p.blind + 6 * DT; if (p.blind < LOCK.blind) return; }
    const dead = wolf && o && !(o.hp > 0); let b = null, bd = LOCK.next; if (dead) for (const q of lockable(s, p, LOCK.next)) if (hostile(q.o) && q.d < bd) { bd = q.d; b = q.o; } p.lock = p.foe = 0; if (b) take(s, p, b); else emit(s, 'lock', { id: 0 });
  }
  /* He howls (F): the head goes back, and half the town hears it. Who hears it does what: guards.js, crowd.js. */
  const HOWL = { secs: 2.6, rest: 5, far: 1500 };
  function howl(s, p, wolf) { if (!wolf || p.sub || !p.ground || p.attack || p.eat || p.hold || p.drag || p.state !== 'free' || s.time < (p.called || 0)) return; p.howl = HOWL.secs; p.called = s.time + HOWL.rest; emit(s, 'howl', { x: p.x, y: p.y, z: p.z + 60 }); noise(s, p.x, p.y, HOWL.far, 'howl', 'player'); }

  /* Round a foe: the paws step sideways and the head stays on him. */
  function circle(p, Q, ia, fa, top, v) {
    const t = Q.turn * DT; p.heading = wrap(p.heading + clamp(wrap(fa - p.heading), -t, t)); const off = wrap(ia - p.heading), side = sin(off), goal = min(top, lerp(top, Q.side, max(abs(side), -cos(off)))), dx = cos(ia) * goal - p.vx, dy = sin(ia) * goal - p.vy, k = min(1, (Q.step * DT) / (hypot(dx, dy) || 1));
    p.brake = near(p.brake, 0, DT * 6); p.glide = p.slip = 0; p.vx += dx * k; p.vy += dy * k; p.speed = hypot(p.vx, p.vy); p.strafe = near(p.strafe, side * min(1, p.speed / Q.side), DT * 8);
  }
  /* A leg in his jaws and a body on it: slow, and backwards with his face to it. Only when he is sent past the body does he turn round and pull it along behind him.
   * He goes where his spine points either way, and stops before he changes from the one to the other. */
  function haul(p, ia, m) {
    const D = p.drag, back = D.back === undefined ? 1 : D.back, off = wrap(ia - p.heading), rear = D.will !== undefined /* somebody alive: always backwards, his eyes on them */ || (m > 0.1 ? abs(off) > (back > 0.5 ? 1.1 : 2) : back > 0.5), same = rear === back > 0.5, t = 3.2 * DT, turn = m > 0.1 ? wrap(off + (rear ? PI : 0)) : 0, goal = m > 0.1 && same ? (C.fight.drag || 95) * m * max(0.2, cos(turn)) : 0;
    p.brake = p.strafe = 0; p.heading = wrap(p.heading + clamp(turn, -t, t)); p.speed = near(p.speed, goal, 700 * DT); D.back = same || p.speed < 12 ? near(back, rear ? 1 : 0, DT * 3.5) : back; D.v = p.speed; const v = D.back > 0.5 ? -p.speed : p.speed; p.vx = cos(p.heading) * v; p.vy = sin(p.heading) * v;
  }
  /* Flat out into somebody: bystanders go down, guards stumble, and it costs him some speed. */
  function bowl(s, p) {
    const a = atan2(p.vy, p.vx), c = cos(a), n = sin(a), k = C.wolf.bump;
    for (const l of [s.people, s.guards]) for (const o of l) {
      const dx = o.x - p.x, dy = o.y - p.y; if (abs(dx) > 60 || abs(dy) > 60 || o.hp <= 0 || o.held || o.air || o.look === 'child' || o.mode === 'in' || o.mode === 'gone' || o.mode === 'down' || abs((o.z || 0) - p.z) > 40) continue; const f = dx * c + dy * n; if (f < 0 || f > p.r + o.r + 8 || abs(dy * c - dx * n) > p.r + o.r) continue;
      if (o.group === 'guard') { if (o.stagger > 0.05) continue; o.stagger = 0.7; o.wind = 0; if (o.mode === 'attack') o.mode = 'chase'; o.kx = c * 230; o.ky = n * 230; noise(s, o.x, o.y, 260, 'crash', 'player'); } else if (WW.hurt) WW.hurt(s, o, 6, { down: true });
      p.speed *= k; p.vx *= k; p.vy *= k; emit(s, 'bowl', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, who: o.group });
    }
  }

  // ---- The dash ---------------------------------------------------------------------
  /* Where he is pushed, or where he looks. Straight at an enemy too: nothing hits him on the way, and he comes out behind him. As soon as he stands, out of a blow or a meal too. Out of breath he cannot, and that is said out loud. True when he hops. */
  function dodge(s, p) {
    if (!p.ground || !(p.dodgeT > 0)) return false; const a = p.dodgeA; p.dodgeT = 0; p.dodgeA = null;
    if (hop(s, p, a === null ? p.heading : a)) return true; emit(s, 'spent', { x: p.x, y: p.y, z: p.z }); return false;
  }
  /* Quick and low. He keeps facing his foe. Each one in a row costs more, so that two or three empty him. */
  function hop(s, p, a) {
    const n = p.hopT > 0 ? p.chain + 1 : 1, cost = T.dodge + T.chain * (n - 1); if (p.stamina < (n > 1 ? cost : 8)) return false; const foe = p.foe ? find(s, p.foe) : null, b = foe ? atan2(foe.y - p.y, foe.x - p.x) : a, off = wrap(a - b), v = cos(off) > 0.5 ? H.ahead : H.speed; if (!foe) p.heading = a; // nobody to keep an eye on: he turns the way he goes
    spend(p, cost); p.chain = n; p.state = 'dodge'; p.t = 0; p.safe = max(p.safe, H.safe); p.attack = p.eat = null; p.charge = p.sprint = p.brake = 0; p.arc = p.gather = null; p.hop = { side: sin(off), ahead: cos(off), n, z: 0 }; p.vx = cos(a) * v; p.vy = sin(a) * v; p.speed = v; emit(s, 'dodge'); emit(s, 'hop', { n, x: p.x, y: p.y, z: p.z }); return true;
  }
  function hopping(s, p) {
    if (!p.hop) p.hop = { side: 0, ahead: 0, n: 1, z: 0 }; p.hopT = H.chain; p.safe = max(p.safe, 0.05); const foe = p.foe ? find(s, p.foe) : null; if (foe) p.heading = wrap(p.heading + clamp(wrap(atan2(foe.y - p.y, foe.x - p.x) - p.heading), -14 * DT, 14 * DT));
    const u = p.t / H.time; if (u >= 1) p.vx = p.vy = p.speed = 0; p.z -= p.hop.z; shift(s, p); gravity(s, p); if (!p.ground) { p.z += p.hop.z; p.state = 'free'; p.launch = H.speed * 0.6; return; } // hopped off an edge
    p.hop.z = u < 1 ? 4 * H.high * u * (1 - u) : 0; p.z += p.hop.z; stand(p, p.form === 'wolf'); if (u >= 1 && dodge(s, p)) return; // the next one starts where this one lands
    if (p.t < H.time + H.rest) return; p.state = 'free'; p.hop = null;
  }

  // ---- On a limb, and down a roof -----------------------------------------------------
  const under = (p) => (p.perch ? geo.world.parts[p.perch - 1] : null), wood = (h) => (h && h.id !== undefined && (LIMB[h.kind] || h.kind === 'tree') ? h.id + 1 : 0);
  /* A limb is narrower than he is. Left alone up there he comes off the top of the trunk onto the limb he looks along, and lies down along it; walking along it he keeps to the middle. Whoever runs, turns off it or gathers for a leap is held by nothing. */
  function settle(p, inp, m) {
    const h = under(p); if (!h || p.charge > 0 || p.drag || p.foe || p.sprint > 0.3) return; let g = h, still = m < 0.1; if (still && p.speed > 40) { const k = max(0, 1 - 1800 * DT / p.speed); p.speed *= k; p.vx *= k; p.vy *= k; return; } /* let go of the stick up there and his claws stop him in the bark */
    if (h.kind === 'tree') { if (!still) return; let b = 0.2; g = null; for (const q of geo.near(p.x, p.y, 12)) { const k = LIMB[q.kind] ? cos(p.heading - q.a) + 1.3 : 0; if (k > b && hypot(q.x - q.c * q.hw - h.x, q.y - q.s * q.hw - h.y) < h.hw + 6) { b = k; g = q; } } if (!g) return; }
    const [u, v] = geo.local(g, p.x, p.y), end = max(0, g.hw - 8), a = still ? 0 : wrap(atan2(inp.y, inp.x) - g.a); if (!still && abs(sin(a)) > 0.56) return;
    const to = still ? clamp(u, min(26 - g.hw, end), end) : u, k = still ? 70 : 45, du = clamp(to - u, -k * DT, k * DT), dv = clamp(-v, -k * DT, k * DT), x = p.x + g.c * du - g.s * dv, y = p.y + g.s * du + g.c * dv; if (geo.clear(x, y, p.r * 0.5, p.z, 40)) { p.x = x; p.y = y; }
    if (still) { const w = wrap(g.a - p.heading), t = abs(w) > PI / 2 ? wrap(w + PI) : w; p.heading = wrap(p.heading + clamp(t, -4 * DT, 4 * DT)); }
  }
  /* How steep a roof is at a place, and which way it goes down: [k, x, y]. */
  function tilt(h, x, y) { const gx = (geo.topOf(h, x + 6, y) - geo.topOf(h, x - 6, y)) / 12, gy = (geo.topOf(h, x, y + 6) - geo.topOf(h, x, y - 6)) / 12, k = hypot(gx, gy); return k > 1e-6 ? [k, -gx / k, -gy / k] : [0, 0, 0]; }
  const straw = (h) => { const o = h.kind === 'house' && geo.world.houses ? geo.world.houses[h.h] : null; return /barn|shed|awning/.test(h.kind) || (o && !o.tile); };
  /* He has come down on something slanted: part of his fall and his way carry him on, down the slope, until the claws hold. Whoever pushes him on (inp) the way he flew runs on, and only slips. */
  function skate(s, p, v, on, inp) {
    if (p.form !== 'wolf' || !on || on.key || !on.roof || on.roof === 'flat' || p.attack || p.drag) return; let [k, dx, dy] = tilt(on, p.x, p.y); if (k < 0.12 && p.speed > 40) [k, dx, dy] = tilt(on, p.x + p.vx / p.speed * 12, p.y + p.vy / p.speed * 12); /* right on the ridge: the side he goes to counts */ if (k < 0.12) return;
    const Q = C.slide, w = wets(s), q = (straw(on) ? Q.straw : 1) * (1 + 0.5 * w), fall = v * (k / hypot(1, k)) * Q.down, on1 = inp && inp.x * p.vx + inp.y * p.vy > 0.3 * p.speed && p.speed > 40, go = on1 ? 0 : Q.along; let x = (dx * fall + p.vx * go) * q, y = (dy * fall + p.vy * go) * q; const l = hypot(x, y); if (l < Q.least && (on1 || p.speed < 60)) return; if (l > Q.most) { x *= Q.most / l; y *= Q.most / l; }
    p.slide = { x, y, k, id: on.id, t: 0 }; if (!on1) p.speed = p.vx = p.vy = 0;
  }
  /* One step of that slide. Against it he brakes harder. It never carries him off the roof: slow at the eaves he stops, fast he goes over them and has the edge in his paws. */
  function sliding(s, p, inp, m) {
    const S = p.slide, h = geo.world.parts[S.id], Q = C.slide, v = hypot(S.x, S.y); if (!p.ground || !h || v < 12 || p.attack || p.state !== 'free') { p.slide = null; return; }
    const dx = S.x / v, dy = S.y / v, back = m > 0.1 ? max(0, -(inp.x * dx + inp.y * dy) / m) : 0, brake = lerp(Q.dry, Q.wet, wets(s)) * (1 - 0.3 * min(1, S.k)) * (1 + 0.8 * back), n = max(0, v - brake * DT), x = p.x + S.x * DT, y = p.y + S.y * DT; S.t += DT; p.brake = max(p.brake, min(1, v / 110));
    if (p.z - geo.floorAt(x + dx * 5, y + dy * 5, p.z + 10) > geo.STEP + 2 + 8 * S.k || p.z - geo.floorAt(x, y, p.z) > geo.STEP + 2) {
      if (v > Q.over) for (const f of sides(h, x, y)) { const e = edge(h, x, y, f.side), g = -K.hang; if (e.nx * dx + e.ny * dy < 0.5 || hypot(e.x - p.x, e.y - p.y) > 24 || e.z - geo.floorAt(e.x + e.nx * p.r, e.y + e.ny * p.r, e.z + g) < K.hang + 30 || !geo.clear(e.x + e.nx * p.r, e.y + e.ny * p.r, p.r * 0.7, e.z + g, K.hang - 4)) continue; p.slide = null; p.ground = false; p.brake = 0; hang(p, e); emit(s, 'grab', { x: e.x, y: e.y, z: e.z, slid: 1 }); return; }
      p.slide = null; emit(s, 'grip', { x: p.x, y: p.y, z: p.z, v: 0.4, wet: wets(s) }); return;
    }
    p.x = x; p.y = y; S.x = dx * n; S.y = dy * n; if (s.frame % 4 === 0) emit(s, 'skid', { x: p.x, y: p.y, z: p.z, v: min(1, v / 260), wet: wets(s), roof: 1, dx, dy });
  }

  /* One step along his way, and out of whatever stands in it. Along a wall he only brushes it, and that costs him little. */
  function shift(s, p) { p.x += p.vx * DT; p.y += p.vy * DT; if (p.on) { const c = geo.moving.find((o) => o.key === p.on); if (c && p.ground) { p.x += (c.vx || 0) * DT; p.y += (c.vy || 0) * DT; } } const q = geo.push(p.x, p.y, p.r, p.z, height(p)); p.x = q.x; p.y = q.y; if (q.hits.length && (p.ground || !q.nx)) { const into = p.vx * q.nx + p.vy * q.ny; if (into < 0) { const v = p.speed; p.vx -= q.nx * into; p.vy -= q.ny * into; p.speed = min(v, max(60, hypot(p.vx, p.vy), -into < v * 0.5 && !p.glide ? v + 2 * into * DT : 0)); } } return q; }
  /* Beside a row of houses one front stands out a hand's breadth, or a stone stands in his way by its very end: the wall beside him would hold him in that nook. He steps round it,
   * when no more than ROUND to the side is missing, there is room there and beyond, and the ground goes on. */
  const ROUND = 30;
  function sidle(s, p, hits, w) {
    for (const h of hits) { if (h.round) continue; for (const f of sides(h, p.x, p.y)) {
      const need = p.r + 1 - f.past; if (need <= 0 || need > ROUND || -(w.x * f.nx + w.y * f.ny) < 0.55) continue;
      const [u, v] = geo.local(h, p.x, p.y), e = f.side === 1 ? sign(v) || 1 : sign(u) || 1, tx = f.side === 1 ? -e * h.s : e * h.c, ty = f.side === 1 ? e * h.c : e * h.s, tall = height(p);
      const free = (d) => { const x = p.x + tx * need - f.nx * d, y = p.y + ty * need - f.ny * d; return geo.clear(x, y, p.r - 1, p.z, tall) && abs(geo.floorAt(x, y, p.z) - p.z) <= geo.STEP; };
      if (hits.some((g) => g !== h && !g.round && sides(g, p.x, p.y).some((q) => q.past < p.r * 0.8 && q.nx * tx + q.ny * ty > 0.7))) p.nook = s.time + 0.3; // a wall beside him holds him: what he begins now he ends, also when he has left that wall
      if (w.x * tx + w.y * ty < -0.12 && !(p.nook > s.time)) continue; // he wants the other way, and nothing keeps him from it: a door, say
      if (!free(0) || !free(p.r) || !free(p.r * 2)) continue; const go = min(need, clamp(p.speed, 90, 220) * DT); p.x += tx * go; p.y += ty * go; return;
    } }
  }
  function gravity(s, p, inp) {
    if (p.ground) { const f = geo.floorAt(p.x, p.y, p.z), on = geo.on; if (p.z - f > geo.STEP + 4) { p.ground = false; p.vz = 0; p.airFrom = p.z; p.launch = p.speed; p.perch = 0; p.slide = null; } else { p.z = f; p.on = on && on.key ? on.key : 0; p.perch = wood(on); } return; }
    const l = sink(p); if (!l || l.v < 90) return; const { v, soft } = l, drop = p.airFrom - p.z, on = geo.on; p.perch = wood(on); emit(s, 'land', { v, x: p.x, y: p.y, z: p.z, soft, perch: p.perch }); if (on && LIMB[on.kind] && p.form === 'wolf') { const along = (p.vx * on.c + p.vy * on.s) * (inp && hypot(inp.x || 0, inp.y || 0) > 0.1 ? 0.7 : 0.2); p.vx = on.c * along; p.vy = on.s * along; p.speed = abs(along); } /* across a limb his claws hold at once, along it he may run on */ if (!soft && p.state === 'free') skate(s, p, v, on, inp);
    if (v > 420) noise(s, p.x, p.y, soft ? 60 : 340, 'land', 'player'); const safe = p.form === 'wolf' ? 520 : 170; if (drop > safe && !soft) { const h = (drop - safe) * (p.form === 'wolf' ? 0.1 : 0.35); p.hp = max(1, p.hp - h); p.hurt = 0.4; p.stun = p.form === 'wolf' ? 0.25 : 0.8; emit(s, 'hurt', { n: h }); }
  }
  /* One step of falling, for him and for a leap worked out ahead: how hard he comes down and on what, or null while he is in the air. */
  function sink(p) {
    const f = geo.floorAt(p.x, p.y, p.z), on = geo.on; p.vz -= J.gravity * DT; if (p.vz > 0 && !geo.clear(p.x, p.y, p.r * 0.5, p.z + p.vz * DT, height(p)) && geo.clear(p.x, p.y, p.r * 0.5, p.z, height(p))) p.vz = 0; // his head meets something
    p.z += p.vz * DT; if (p.z > f) return null; if (p.vz > 0 && p.leap && p.leap.kind && p.z + (p.vz * p.vz) / (2 * J.gravity) > f) { p.z = min(f, p.z + 5); return null; } // still rising: a roof that climbs faster or a rail under his paws lifts him along and does not end the leap
    const v = -p.vz; p.z = f; p.vz = 0; p.ground = true; p.on = on && on.key ? on.key : 0; return { v, soft: on && on.soft };
  }
  /* Lets go of whatever he holds. A jump is no longer his to make. */
  function fall(p, vx, vy) { p.state = 'free'; p.climb = p.grab = p.reach = p.leap = null; p.coyote = p.jumpT = 0; p.ground = false; p.vx = vx; p.vy = vy; p.vz = 0; p.airFrom = p.z; p.launch = 200; p.speed = hypot(vx, vy); }
  /* Flat along a wall he fits under an arch he is too tall for upright: coming off it he stays down, or it shoves him aside. */
  function duck(p) { if (p.form === 'wolf' && !geo.clear(p.x, p.y, p.r * 0.7, p.z, height(p))) p.low = 1; }
  /* C at a wall: lets go, and does not catch hold again at once. */
  function letGo(s, p, c) { fall(p, c.nx * 40, c.ny * 40); duck(p); p.deaf = 0.4; emit(s, 'drop'); }

  // ---- Jumping --------------------------------------------------------------------
  /* A tap hops. Holding crouches and puts stamina into a high leap, and shows from the first moment where it would land; letting go springs.
   * With the ground gone from under him, or with something in his way, he springs with what he has: a leap half ready is never thrown away. */
  function jumping(s, p, inp, m, wolf, still) {
    p.coyote = p.ground ? J.coyote : still ? 0 : max(0, p.coyote - DT); const wait = p.struck && rips(p); p.struck = !!still; if (still || hauling(p)) { p.charge = 0; p.arc = p.gather = null; return; }
    if (!(p.charge > 0)) { if (!(p.jumpT > 0) || !(p.ground || p.coyote > 0) || wait) return; p.charge = 1e-4; p.held = 0; gather(p, inp, m); } else swing(p, inp, m);
    if (!p.ground) { if (p.z - geo.floorAt(p.x, p.y, p.z) < 45 ? inp.jump || p.coyote <= 0 : false) return; leap(s, p, m, inp, wolf); return; } // only a step down: he goes on gathering when he is down it
    const stop = inp.jump ? blocked(p, wolf) : ''; if (stop === 'wall' && p.charge < 0.2) p.gather.still = true; else if (!inp.jump || stop) { leap(s, p, m, inp, wolf); return; } // little gathered yet and already at the wall: he gathers on at the foot of it
    p.held += DT; p.wait = max(p.wait, 0.2); const was = p.charge, want = clamp((p.held - J.tap) / J.charge, 1e-4, p.drag ? J.laden : 1), cost = (want - was) * T.leap * (p.monster ? C.monster.toil : 1); if (cost > 0 && p.stamina >= cost) { p.charge = want; p.stamina -= cost; } if (was < 0.02 && p.charge >= 0.02) emit(s, 'charge');
  }
  /* The leap as it would be from here, made when the step is over: letting go makes this very leap, so that he lands on the mark that was shown.
   * from is where it ended a step ago, for the pictures in between. */
  function mark(p, wolf) { const l = plan(p, wolf), was = p.arc; p.arc = { pts: l.pts, end: l.end, from: was && was.kind === l.kind ? was.end : l.end, kind: l.kind, n: l.n, edge: l.kind === 'edge', v: hypot(l.vx, l.vy), a: p.gather.a, vx: l.vx, vy: l.vy, vz: l.vz, launch: l.launch }; }
  /* After two claws Space rips: that comes first, right after the claw. */
  const rips = (p) => p.jumped > 0 && p.combo >= 2 && p.known.includes('uproot') && p.fury >= WW.MOVES.uproot.cost;
  /* Which way the leap will go (a) and how far the stick is pushed (m). From standing he stays where he is and turns to where the stick points. On the run
   * he keeps running, and the stick points the leap a little to the side of that. Neither ever jumps, so that the mark on the ground can be followed. */
  function gather(p, inp, m) { const v = hypot(p.vx, p.vy), still = v < 25; p.gather = { a: m > 0.1 && still ? atan2(inp.y, inp.x) : v > 5 ? atan2(p.vy, p.vx) : p.heading, m, still, bend: 0, next: 0, hold: null, rest: 0, was: null, stick: m > 0.1 ? atan2(inp.y, inp.x) : null }; p.gather.was = p.gather.stick; } // was: where the stick pointed a step ago. That is what he held on to when he lets go
  function swing(p, inp, m) {
    const g = p.gather, v = hypot(p.vx, p.vy); g.was = g.stick; g.stick = m > 0.1 ? atan2(inp.y, inp.x) : null; if (v < 12) g.still = true; g.m = near(g.m, m, 20 * DT); const run = v > 5 ? atan2(p.vy, p.vx) : p.heading, to = m > 0.1 ? atan2(inp.y, inp.x) : g.still ? g.a : run;
    g.a = g.still ? wrap(g.a + clamp(wrap(to - g.a), -14 * DT, 14 * DT)) : wrap(run + clamp(near(wrap(g.a - run), clamp(wrap(to - run), -J.swing, J.swing), 6 * DT), -J.swing, J.swing));
  }
  /* What is just ahead of him: 'low' for something his paws would take, 'wall' for a wall, or nothing. The leap would be lost there. */
  function blocked(p, wolf) {
    const v = hypot(p.vx, p.vy); if (p.gather.still || v < 60) return ''; const c = p.vx / v, n = p.vy / v; let z = p.z; // z goes with the ground: a roof he runs up is not in his way
    for (let i = 1; i < 6; i++) { const x = p.x + p.vx * DT * i, y = p.y + p.vy * DT * i; if (i === 2) { const hits = geo.push(x, y, p.r, z, height(p)).hits.slice(); if (hits.length && faces(p, hits, { x: c, y: n })) return 'wall'; } if (i % 2 && seek(p, x, y, z, c, n, wolf ? K.step : K.manStep, 0.55)) return 'low'; z = max(z - geo.STEP, geo.floorAt(x, y, z)); } return '';
  }
  /* Off he goes. p.leap keeps where it comes down (end, kind, n, pts) and which way the stick pointed (a), for the way through the air and for the mark. */
  function leap(s, p, m, inp, wolf) {
    if (!p.arc) mark(p, wolf); const k = p.charge < 0.02 ? 0 : p.charge, l = p.arc, ia = atan2(inp.y, inp.x), g = p.gather, a = g.was === null ? l.a : g.was; p.vx = l.vx; p.vy = l.vy; p.vz = l.vz; p.speed = hypot(p.vx, p.vy); p.leap = { z: l.kind === 'edge' ? l.end[2] : null, a: m > 0.1 && abs(wrap(ia - a)) < 1.2 ? ia : g.was !== null || p.speed > 60 ? a : null, off: 0, end: l.end, kind: l.kind, n: l.n, pts: l.pts };
    p.wait = max(p.wait, T.wait); p.ground = false; p.coyote = p.jumpT = p.charge = 0; p.arc = p.gather = null; p.airFrom = p.z; p.launch = l.launch; emit(s, 'jump', { high: k });
  }
  /* The leap he would make now. When it falls short of an edge it is bent a little: [to the side, faster, higher], the smallest change first. An edge above him
   * will do, and one of about his own height across a gap (that one a little further to the side too), but nothing that stands about in the street below. He tries
   * a few ways a step, and the edge he has he keeps for as long as a little is enough to reach it, so that the mark stays calm. */
  const BEND = [[0, 1, 1.05], [0, 1.12, 1], [0.12, 1, 1], [-0.12, 1, 1], [0, 1.12, 1.06], [0, 1.25, 1.05], [0, 0.88, 1.06], [0.13, 1.12, 1.06], [-0.13, 1.12, 1.06], [0.26, 1.12, 1.06], [-0.26, 1.12, 1.06]], aside = (p, e) => (e.z > p.z + 40 ? 0.15 : 0.28);
  function plan(p, wolf) {
    const g = p.gather, k = p.charge < 0.02 ? 0 : p.charge, S = WW.strength(p), top = wolf ? S.high : J.manHigh, vz = lerp(wolf ? J.hop : J.manHop, top, k), A = wolf ? [J.ahead, S.far] : J.manAhead, v = max(hypot(p.vx, p.vy), lerp(A[0], A[1], sqrt(k)) * g.m), launch = max(v, wolf ? C.wolf.trot : C.man.walk * 1.25);
    const go = ([a, f, u]) => { const x = cos(g.a + a) * v * f, y = sin(g.a + a) * v * f; return Object.assign(fly(p, x, y, vz * u), { vx: x, vy: y, vz: vz * u, launch: launch * f }); };
    const plain = go([0, 1, 1]), end = plain.end[2], old = g.hold; g.bend = 0; g.hold = null; if (k < J.help || v < 60 || (plain.kind === 'floor' && end > p.z + 40)) return plain; const take = (l, b) => { g.hold = keep(l.edge); g.bend = b; return l; };
    const soon = g.still ? p : { ...p, x: p.x + p.vx * 0.15, y: p.y + p.vy * 0.15 }, better = (l, a) => { const e = l.edge; return e && abs(a) < aside(p, e) && e.z > end + 40 && (e.z > p.z + 40 || (e.z > p.z - J.drop && !e.h.key && e.z - geo.world.ground(e.x, e.y) > 110)) && (g.still || bend(soon, g.a, e, v, min(vz + (wolf ? 80 : 20), top))); }; // not one he is about to run past
    if (old) { const e = again(old), b = e && bend(p, g.a, e, v, vz), l = b && go(b); if (l && l.edge && l.edge.h === e.h && (l.edge.led || 0) === (e.led || 0)) return take(l, 1); if (l && l.kind === 'floor' && l.end[2] > e.z - geo.STEP) { g.hold = old; g.bend = 1; return l; } g.rest = 9; } if (plain.edge) return take(plain, 0); // up on it is as good as hanging from it
    if (g.rest > 0) { g.rest--; return plain; } for (let i = 0; i < 3; i++) { const b = BEND[(g.next = (g.next + 1) % BEND.length)], l = go(b); if (!better(l, b[0])) continue; const c = bend(p, g.a, l.edge, v, vz), q = c && go(c); if (q && q.edge && q.edge.h === l.edge.h) return take(q, 1); } return plain; // only one he can keep: an edge that is there for one step would flash
  }
  /* The smallest bend that brings his paws to the edge e where the way he aims (a) crosses it, or null when it would take more than a little. */
  function bend(p, a, e, v, vz) {
    const c = cos(a), n = sin(a), face = -(c * e.nx + n * e.ny), d = (p.x - e.x) * e.nx + (p.y - e.y) * e.ny, most = grasp(p); if (face < 0.4 || d < p.r + 4) return null;
    if (!e.h.round) { const k = (p.y + (n * d) / face - e.y) * e.nx - (p.x + (c * d) / face - e.x) * e.ny, U = max(0, e.h.hw - 10), V = max(0, e.h.hd - 10); e = e.led ? led(e.h, e.led - 1, e.nu ? e.v + e.nu * k : e.u - e.nv * k) : place({ ...e, u: e.nu ? e.u : clamp(e.u - e.nv * k, -U, U), v: e.nu ? clamp(e.v + e.nu * k, -V, V) : e.v }); }
    const X = e.x + e.nx * (p.r + 3) - p.x, Y = e.y + e.ny * (p.r + 3) - p.y, D = hypot(X, Y), to = wrap(atan2(Y, X) - a), off = clamp(to, -aside(p, e), aside(p, e)); if (abs(to - off) * D > 6 + p.r * 0.6) return null;
    for (let i = 0; i <= 50; i++) { const f = 1 + (i % 2 ? 0.005 * (i + 1) : -0.005 * i), t = D / (v * f), z = p.z + vz * t - (J.gravity * t * t) / 2, low = e.z - most * 0.85; if (f < 0.88 || z + vz * 0.06 * t < low || z > e.z - 8) continue; return [off, f, clamp(1 + (low - z) / (vz * t), 1, 1.06)]; } return null;
  }
  /* A flight worked out ahead of time, step by step as it will be: points along it, where it ends, and on what: the floor, an edge his paws take, or a wall
   * his claws take (n is the way that faces). The paws come first: at a wall he waits for an edge that is still in reach. t: how long he flies, at: where he is then. */
  function fly(p, vx, vy, vz, leap, slip) {
    const o = Object.assign({}, p, { vx, vy, vz, ground: false, on: 0, leap: leap || { kind: 'plan' }, reach: null }), v = hypot(vx, vy), n = leap && leap.n, w = n ? { x: -n[0], y: -n[1] } : v > 40 ? { x: vx / v, y: vy / v } : { x: cos(p.heading), y: sin(p.heading) }, most = grasp(p), pts = [[p.x, p.y, p.z]]; let wall = null, i = 1;
    const done = (kind, end, n, edge) => { pts.push(end); return { pts, kind, end, n, edge: edge || null, t: i * DT, at: [o.x, o.y, o.z] }; }, claw = () => { pts.length = wall.k; i = wall.i; [o.x, o.y, o.z] = wall.end; return done('wall', wall.end, wall.n); };
    for (; i < 170; i++) {
      const hits = shift(null, o).hits.slice(), down = sink(o); if (down) return wall && o.z < wall.end[2] + geo.STEP ? claw() : done('floor', [o.x, o.y, o.z], null); const sea = geo.world.water(o.x, o.y); if (sea !== null && sea !== undefined && o.z < sea - DEEP) return done('floor', [o.x, o.y, sea - DEEP], null);
      o.deaf = max(0, o.deaf - DT); const e = o.deaf > 0 ? null : holds(o, o.x, o.y, o.z, o.vz, w.x, w.y, most, n ? 0.35 : v > 40 ? 0.4 : 0.6); if (e) return done('edge', [e.x, e.y, e.z], [e.nx, e.ny], e); if (wall && i > wall.i + 25) return claw();
      if (!wall && !slip && v > 40 && o.vz <= GRIP && hits.length && !(o.deaf > 0) && p.form === 'wolf' && p.stamina >= 4 && faces(o, hits, w)) { const c = grip(o, w); if (c) wall = { i, k: pts.length, end: [o.x, o.y, o.z], n: [c.nx, c.ny] }; } if (i % 4 === 0) pts.push([o.x, o.y, o.z]);
    }
    return wall ? claw() : done('floor', [o.x, o.y, o.z], null);
  }
  /* The rest of the flight he is in, as it will be if nobody changes it. Only the skeleton asks, and it changes nothing. slip: he slides down the wall he is at and does not take hold of it. Stunned he takes hold of nothing. */
  const falls = (p, slip) => fly(p.stun > 0 ? Object.assign({}, p, { deaf: max(p.deaf || 0, p.stun) }) : p, p.vx, p.vy, p.vz, p.leap && p.leap.n ? p.leap : null, slip);
  /* Sprinting at something low: up off the ground just before it, so that the paws can take it on the way over. A fallen tree he is already on he just runs up. */
  function spring(s, p, a) {
    geo.floorAt(p.x, p.y, p.z); if (geo.on && geo.on.low) return; const c = cos(p.heading), n = sin(p.heading); for (const d of [14, 28, 42]) { const e = seek(p, p.x + c * d, p.y + n * d, p.z, c, n, K.step, 0.6); if (!e || !e.h.low || e.z - p.z < 18) continue; p.vz = sqrt(2 * J.gravity * max(16, e.z - p.z - 14)); p.ground = false; p.coyote = 0; p.airFrom = p.z; p.launch = p.speed; p.leap = { z: e.z, a, off: 0 }; emit(s, 'jump', { high: 0 }); return; }
  }

  // ---- Edges ----------------------------------------------------------------------
  /* The place on the edge of a part nearest to (x, y). u and v are in the part's own measures, so that it stays put on a moving cart. */
  function edge(h, x, y, side) {
    const [u, v] = geo.local(h, x, y); if (h.round) { const d = hypot(u, v) || 1, a = u / d, b = v / d; return place({ h, u: a * h.hw, v: b * h.hw, nu: a, nv: b, wide: 99, deep: 2 * h.hw }); }
    const k = side ? side === 1 : abs(u) - h.hw > abs(v) - h.hd, clip = (a, b) => { b = max(0, b - 8); return clamp(a, -b, b); }, a = k ? sign(u) || 1 : 0, b = k ? 0 : sign(v) || 1; return place({ h, u: k ? a * h.hw : clip(u, h.hw), v: k ? clip(v, h.hd) : b * h.hd, nu: a, nv: b, wide: k ? h.hd : h.hw, deep: 2 * (k ? h.hw : h.hd) });
  }
  /* A place on ledge i of a part, t along it: an edge like any other, only that nobody can stand on it. */
  const led = (h, i, t) => { const l = h.ledges[i], g = l.f % 2 ? -1 : 1, k = l.f < 2, rim = g * ((k ? h.hw : h.hd) + l.out), q = clamp(t, l.a + 6, l.b - 6); return place({ h, led: i + 1, u: k ? rim : q, v: k ? q : rim, nu: k ? g : 0, nv: k ? 0 : g, wide: 99, deep: 0 }); };
  function place(e) { const h = e.h, [x, y] = geo.at(h, e.u, e.v); e.x = x; e.y = y; e.z = e.led ? h.ledges[e.led - 1].z : geo.topAt(h, e.u, e.v); e.nx = e.nu * h.c - e.nv * h.s; e.ny = e.nu * h.s + e.nv * h.c; return e; }
  /* The sides of a part he is in front of: one, or two at a corner. Each has the way it faces, how far off he is (d) and how far past its end (past). */
  function sides(h, x, y) {
    const [u, v] = geo.local(h, x, y); if (h.round) { const f = geo.face(h, x, y); f.past = -99; f.side = 0; return [f]; }
    const du = abs(u) - h.hw, dv = abs(v) - h.hd, a = sign(u) || 1, b = sign(v) || 1, U = { nx: a * h.c, ny: a * h.s, d: du, past: dv, side: 1 }, V = { nx: -b * h.s, ny: b * h.c, d: dv, past: du, side: 2 };
    return du > 0 && dv > 0 ? [U, V] : [du > dv ? U : V];
  }
  /* What claws can climb: trees and masts. The old way: everything but a chimney, a beam or a fence, and not the smooth foot of a wall. */
  const CLAWED = { tree: 1, oak: 1, oakstem: 1, mast: 1, post: 1, crosspost: 1 }, climbs = (h) => K.ledges ? !!CLAWED[h.kind] : !h.thin && !h.low && h.kind !== 'chimney' && (h.climb !== false || h.base >= 1);
  /* What to remember of an edge, and the edge again from that: carts have a key, everything else its number. */
  const keep = (e) => ({ id: e.h.key ? -1 : e.h.id, key: e.h.key || 0, kind: e.h.kind, u: e.u, v: e.v, nu: e.nu, nv: e.nv, nx: e.nx, ny: e.ny, led: e.led || 0 });
  function again(c) { const h = c.key ? geo.moving.find((o) => o.key === c.key && o.kind === c.kind) : geo.world.parts[c.id]; return h ? place({ h, led: c.led || 0, u: c.u, v: c.v, nu: c.nu, nv: c.nv, wide: 99, deep: 2 * (h.round || c.nu ? h.hw : h.hd) }) : null; }
  const LIMB = { limb: 1, bough: 1 };
  /* Where he comes to stand when he goes over an edge, or null when there is no room. Narrow low things are gone over and not stood on. */
  function ends(p, e, fast) {
    const lid = geo.room(p.x, p.y, p.z + 5); if (lid && e.z > lid.ceil - 4) return null; // nobody pulls himself up through a ceiling
    const thin = e.deep < 2 * p.r, at = (d) => [e.x - e.nx * d, e.y - e.ny * d];
    if (e.h.low && !e.h.soft && !LIMB[e.h.kind] /* on a limb he stays */ && (thin || (fast && e.deep <= 70))) { const d = e.deep + p.r * 1.1, [x, y] = at(d), [mx, my] = at(e.deep / 2); if (geo.clear(mx, my, p.r * 0.7, e.z + 2, least(p)) && geo.clear(x, y, p.r * 0.8, max(e.z - 34, geo.world.ground(x, y)), 60)) return { d, z: e.z + 3, over: true }; if (thin) return null; }
    for (const d of e.perch ? [1] : [min(p.r + 6, e.deep / 2), p.r * 0.65]) { const [x, y] = at(d), top = geo.topOf(e.h, x, y), z = geo.floorAt(x, y, top + 4); if (z > top - 6 && geo.clear(x, y, p.r * 0.7, z + 2, least(p))) return { d, z, over: false }; } return null; // well in from the edge, or just on it
  }
  /* The same edge, or with something in the way up there (a chimney, a turret) the nearest place along it where he gets over, up to `to` away;
   * `way` is the way he is already going along it, 1 or -1. When there is none he may perch on the very edge of it. */
  function room(p, e, to, way) {
    if (ends(p, e)) return e; const h = e.h, most = h.round ? 0 : (e.nu ? h.hd : h.hw) - 8, one = (j) => { const t = (e.nu ? e.v : e.u) + j; if (abs(t) > most) return null; const g = place({ ...e, u: e.nu ? e.u : t, v: e.nu ? t : e.v, way: sign(j) }); return ends(p, g) && geo.clear(g.x + g.nx * p.r, g.y + g.ny * p.r, p.r - 2, p.z, max(20, g.z - p.z)) ? g : null; };
    if (way) for (let k = 5; k <= to; k += 5) { const g = one(k * way); if (g) return g; } for (let k = 10; k <= to; k += 10) { const g = one(k) || one(-k); if (g) return g; }
    const g = { ...e, perch: true }; return ends(p, g) ? g : null;
  }
  /* The edge his paws can take from (x, y, z), if he wants to go that way (wx, wy). `most` is how high above the feet they get. */
  function seek(p, x, y, z, wx, wy, most, want) {
    let best = null, bd = 1e9; const n = p.leap && p.leap.n ? p.leap : null, not = (z) => n && ((p.vz > -260 && z < n.z - 6) || z > n.top); /* on the way to a hold he takes that one or a better one */ for (const h of geo.near(x, y, p.r + K.out).slice()) {
      if (h.peak <= z + geo.STEP || h.top > z + most) continue;
      for (const f of sides(h, x, y)) {
        const e = edge(h, x, y, f.side), rise = e.z - z, dx = x - e.x, dy = y - e.y, d = dx * e.nx + dy * e.ny, far = d - e.z * 0.01;
        if (rise <= geo.STEP || rise > most || d < p.r * 0.4 || d > p.r + K.out || abs(dy * e.nx - dx * e.ny) > 8 + p.r * 0.7 || e.wide < 10 || -(wx * e.nx + wy * e.ny) < want || far >= bd || not(e.z)) continue; const g = room(p, e, 30); if (g) { bd = far; best = g; }
      }
    }
    if (K.ledges && !best && !p.ground && p.form === 'wolf') for (const q of geo.ledges(x, y, z + geo.STEP + 1, p.r + K.out, most - geo.STEP - 1)) {
      const d = (x - q.x) * q.nx + (y - q.y) * q.ny, h = K.hang, X = q.x + q.nx * p.r, Y = q.y + q.ny * p.r; if (d < -p.r * 0.35 || -(wx * q.nx + wy * q.ny) < want || not(q.z) || !geo.clear(X, Y, p.r * 0.7, max(q.z - h, geo.floorAt(X, Y, z)), h)) continue; best = led(q.p, q.p.ledges.indexOf(q.l), q.t); break;
    }
    return best;
  }
  /* The same in the air: he takes hold only while he is not about to sail over it, and not in a wild fall. */
  function holds(p, x, y, z, vz, wx, wy, most, want) { if (vz > 150 || vz < -K.fast) return null; const e = seek(p, x, y, z, wx, wy, most, want); return e && !(vz > 0 && z + (vz * vz) / (2 * J.gravity) > e.z - geo.STEP + 2) ? e : null; }
  const grasp = (p) => (p.form === 'wolf' ? K.reach : K.manReach);

  /* In the air: catch an edge the paws reach, and look a moment ahead so that the arms go out in time. */
  function air(s, p, inp, m) {
    if (p.deaf > 0 || inp.drop) { p.reach = null; return false; } const v = hypot(p.vx, p.vy), most = grasp(p); let wx = cos(p.heading), wy = sin(p.heading), want = 0.6; if (p.leap && p.leap.n) { wx = -p.leap.n[0]; wy = -p.leap.n[1]; want = 0.35; } else if (m > 0.1 && !p.leap) { wx = inp.x / m; wy = inp.y / m; want = 0.35; } else if (v > 40) { wx = p.vx / v; wy = p.vy / v; want = 0.4; }
    const e = holds(p, p.x, p.y, p.z, p.vz, wx, wy, most, want); if (e) { grab(s, p, e, 0); return true; }
    if (p.reach) p.reach.t = max(0, p.reach.t - DT); if (s.frame % 3 && p.reach) return false;
    let x = p.x, y = p.y, z = p.z, vz = p.vz, got = null, t = 0; const tall = height(p); while (t < 0.42 && !got) { for (let i = 0; i < 3; i++) { x += p.vx * DT; y += p.vy * DT; vz -= J.gravity * DT; z += vz * DT; } t += 3 * DT; const q = geo.push(x, y, p.r, z, tall); x = q.x; y = q.y; got = holds(p, x, y, z, vz, wx, wy, most, want); } p.reach = got ? { x: got.x, y: got.y, z: got.z, t } : null; return false;
  }

  // ---- Over the edge --------------------------------------------------------------
  /* Takes hold of an edge. The way of the body is a smooth line through a few places, measured from the point between the paws:
   * how far out from the wall, how far along it, and how high. `first` is the phase it begins with: 0 from the air or the wall, 2 from hanging. */
  function grab(s, p, e, first) {
    ease(p); const wolf = p.form === 'wolf', r = p.r, rise = e.z - p.z, into = max(0, -(p.vx * e.nx + p.vy * e.ny)), fast = into > 200, low = !e.led && first === 0 && (rise < 40 || (rise <= K.step && (p.ground || !!e.h.low || fast))), end = e.led ? { d: 0, z: e.z, over: false } : ends(p, e, fast), dx = p.x - e.x, dy = p.y - e.y, o = dx * e.nx + dy * e.ny, a = dy * e.nx - dx * e.ny, u = -rise, hang = max(-K.hang, min(u, geo.floorAt(p.x, p.y, p.z) - e.z));
    const wait = (low ? K.low : K.phase).map((t) => t * (fast ? K.leap : 1) * (!wolf ? K.man : low ? 1 : WW.strength(p).heave)), pace = end.over ? clamp(into * 0.75, 110, 330) : fast ? 230 : wolf ? 130 : 60;
    const way = low ? [[min(o, r + 4), a * 0.6, u * 0.85], [r, a * 0.25, u * 0.65], [r * 0.8, 0, u * 0.36], [end.over ? -r * 0.35 : r * 0.1, 0, end.over ? 4 : -3]] : [[lerp(o, r, 0.6), a * 0.6, lerp(u, hang, 0.35)], [r, a * 0.25, hang],[r * 0.95, 0, hang * 0.52], [r * 0.12, 0, -7]];
    if (end.over) wait[4] = max(wait[4], (end.d - r * 0.35) / 420); const pts = [[o, a, u], ...way.slice(first), [-end.d, 0, end.z - e.z]], at = [0]; for (let i = first; i < 5; i++) at.push(at[at.length - 1] + wait[i]);
    const roof = (d) => geo.topOf(e.h, e.x - e.nx * d, e.y - e.ny * d), slope = end.over ? 0 : clamp(roof(end.d + 1) - roof(end.d), -1, 1.2), x1 = e.x - e.nx * end.d, y1 = e.y - e.ny * end.d;
    p.climb = Object.assign(keep(e), { first, pts, at, v0: [-into * 0.35, 0, first ? 0 : clamp(p.vz, -420, 160)], v1: [-pace, 0, end.over ? -40 : slope * pace], over: end.over, duck: !geo.clear(x1, y1, r * 0.7, end.z + 2, p.tall), pace, x0: p.x, y0: p.y, z0: p.z, x1, y1, z1: end.z });
    p.state = 'pull'; p.t = 0; p.ground = false; p.vx = p.vy = p.vz = 0; p.charge = p.press = p.on = p.coyote = 0; p.arc = p.leap = p.reach = null; p.grab = { phase: PHASE[first], t: 0, x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny, low, over: end.over };
    if (first) emit(s, 'kick', { x: p.x, y: p.y, z: p.z }); else { emit(s, 'catch', { x: e.x, y: e.y, z: e.z }); emit(s, 'grab', { x: e.x, y: e.y, z: e.z }); }
  }
  /* A smooth line through the places, one number at a time. */
  function along(c, t, j) {
    const P = c.pts, A = c.at, n = P.length - 1; let i = 0; while (i < n - 1 && t >= A[i + 1]) i++; const d = A[i + 1] - A[i], u = clamp((t - A[i]) / d, 0, 1), v = (q) => (q === 0 ? c.v0[j] : q === n ? c.v1[j] : (P[q + 1][j] - P[q - 1][j]) / (A[q + 1] - A[q - 1])), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * P[i][j] + (u3 - 2 * u2 + u) * d * v(i) + (3 * u2 - 2 * u3) * P[i + 1][j] + (u3 - u2) * d * v(i + 1);
  }
  /* Moves him toward a place, never faster than the limit. */
  function toward(p, x, y, z, most) { const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = hypot(dx, dy, dz), k = d > most * DT ? (most * DT) / d : 1; p.x += dx * k; p.y += dy * k; p.z += dz * k; }
  /* A fall and a push out of a wall in the same step may add up: the first step on a wall is no longer than any other. */
  function ease(p) { const { x, y, z } = p; if (hypot(x - p.px, y - p.py, z - p.pz) > 60) return; p.x = p.px; p.y = p.py; p.z = p.pz; toward(p, x, y, z, K.speed); }
  const face = (p, nx, ny) => { p.heading = wrap(p.heading + clamp(wrap(atan2(-ny, -nx) - p.heading), -14 * DT, 14 * DT)); };
  function pull(s, p, inp, m) {
    const c = p.climb, g = p.grab, e = c && again(c); if (!e || !g) { fall(p, 0, 0); return; } const n = c.at.length - 1, t = min(p.t, c.at[n]); let i = 0; while (i < n - 1 && t >= c.at[i + 1]) i++; const ph = c.first + i, was = PHASE.indexOf(g.phase);
    if (inp.drop && ph < 3) { letGo(s, p, e); return; } g.phase = PHASE[ph]; g.t = clamp((t - c.at[i]) / (c.at[i + 1] - c.at[i]), 0, 1); g.x = e.x; g.y = e.y; g.z = e.z; g.nx = c.nx = e.nx; g.ny = c.ny = e.ny; p.brake = 0; if (p.form === 'wolf' && (!g.low || c.duck)) p.low = near(p.low, c.duck && ph > 1 ? 1 : ph < 4 || p.stance ? 0 : 1, DT * 5);
    if (was < 2 && ph >= 2) { if (e.led || p.form === 'wolf' && !g.low && !(K.ledges && inp.jump && m < 0.1) && (m < 0.1 || -(inp.x * e.nx + inp.y * e.ny) / m < 0.3)) { hang(p, e); return; } emit(s, 'kick', { x: p.x, y: p.y, z: p.z }); } if (was < 3 && ph >= 3) emit(s, 'over', { x: e.x, y: e.y, z: e.z });
    const o = along(c, t, 0), a = along(c, t, 1), x0 = p.x, y0 = p.y, z0 = p.z; toward(p, e.x + e.nx * o - e.ny * a, e.y + e.ny * o + e.nx * a, e.z + along(c, t, 2), K.speed); if (ph < 2) p.z = max(p.z, min(geo.floorAt(p.x, p.y, p.z), z0 + 8));
    p.speed = hypot(p.x - x0, p.y - y0) / DT; if (!c.over) p.sprint = near(p.sprint, 0, DT * 3); face(p, e.nx, e.ny); if (p.t < c.at[n]) return;
    p.state = 'free'; p.climb = p.grab = null; p.speed = c.pace; p.vx = -e.nx * c.pace; p.vy = -e.ny * c.pace; p.vz = c.over ? -40 : 0; p.airFrom = p.z; p.launch = max(c.pace, 180); if (c.over) p.deaf = 0.15; else { const f = geo.floorAt(p.x, p.y, p.z + 4); if (abs(f - p.z) < 14) { p.ground = true; p.z = f; p.on = geo.on && geo.on.key ? geo.on.key : 0; } } emit(s, 'up');
  }

  // ---- Walls ----------------------------------------------------------------------
  /* Pushing against something: over it when it is low, or dig the claws in. An edge higher up is for the paws: leap for it or climb. */
  function meet(s, p, hits, w, run, wolf, inp, m) {
    if (!faces(p, hits, w)) { p.press = 0; return; } p.press = (p.press || 0) + DT;
    if (p.ground && (run || p.press > 0.18)) { const e = seek(p, p.x, p.y, p.z, w.x, w.y, wolf ? K.step : K.manStep, 0.55); if (e) { grab(s, p, e, 0); return; } if (K.ledges && wolf && run && !(p.deaf > 0) && p.stamina > WW.strength(p).cost && !geo.door(p.x, p.y, 60, p.z) /* beside a door he means the door, not the roof */) { const f = front(p, hits, w); if (f && scale(s, p, inp, m, f.nx, f.ny, p.z)) return; } } if (!wolf || p.deaf > 0 || p.stamina < 4 || !(p.ground ? run || p.press > 0.3 : true)) return;
    const flat = p.leap && p.leap.kind === 'wall'; if (flat ? p.vz > GRIP : p.reach || (p.leap && p.vz > -60)) return; // a leap that ends at the wall carries him up it first; any other is let go on as long as it rises
    const c = grip(p, w); if (c) claws(s, p, c, clamp(p.vz, 60, 260), 0);
  }
  /* Does he go (w) right at one of the things he touched, and not just along it? */
  const faces = (p, hits, w) => hits.some((h) => sides(h, p.x, p.y).some((f) => f.past < p.r * 0.8 && -(w.x * f.nx + w.y * f.ny) >= 0.55));
  /* The side of those he goes most straight at. */
  function front(p, hits, w) { let b = null, most = 0.55; for (const h of hits) for (const f of sides(h, p.x, p.y)) { const k = -(w.x * f.nx + w.y * f.ny); if (f.past < p.r * 0.8 && k >= most) { most = k; b = f; } } return b; }

  // ---- From hold to hold ----------------------------------------------------------
  /* The next hold above `from` on a wall that faces (nx, ny): the highest one he gets to in one leap and has room to fly to, straight up or a little to the side.
   * The answer is that edge and the leap that brings his paws to it. */
  function higher(p, nx, ny, from) {
    const most = grasp(p) * 0.86, top = p.z + most + (K.spring * K.spring) / (2 * J.gravity), far = p.r + 40, list = [], same = (f) => f.nx * nx + f.ny * ny > 0.7;
    for (const q of geo.ledges(p.x, p.y, from + geo.STEP, far, top - from - geo.STEP)) if (same(q)) list.push(led(q.p, q.p.ledges.indexOf(q.l), q.t));
    for (const h of geo.near(p.x, p.y, far).slice()) { if (h.peak <= from) continue; let e = rim(h, p.x, p.y, nx, ny); if (e && e.z > top && h.roof !== 'flat') e = lower(p, e, top); if (!e || e.wide < 10 || e.z <= from + 2 || e.z > top) continue; const out = (e.x - p.x) * nx + (e.y - p.y) * ny; if (out < -far || (out > 2 && (h.base < p.z + 40 || geo.face(h, p.x, p.y).d > p.r))) continue; const g = room(p, e, 40); if (g) list.push(g); } // one that sticks out over him too: a gallery
    const good = (e) => { const to = abs((e.x - p.x) * ny - (e.y - p.y) * nx); return e.z - to * 0.4 - (to > 24 ? 300 : 0); }; list.sort((a, b) => good(b) - good(a)); /* straight up first: a low roof over his head before the taller house beside it */ const shoved = (x, y, z) => { const q = geo.push(x, y, p.r, z, p.tall * 0.55); return hypot(q.x - x, q.y - y) > 5; }; // not into a gap that is too narrow for him
    for (const over of [16, -8]) for (const e of list) for (const j of SIDEWAYS) { // first a way with room for his head too
      const t = j ? slide(p, e, j) : e; if (!t) continue; const X = t.x + t.nx * (p.r + 1) - p.x, Y = t.y + t.ny * (p.r + 1) - p.y; if (hypot(X, Y) > 95 || !geo.clear(p.x + X, p.y + Y, p.r * 0.6, p.z + 6, t.z - p.z + over) || shoved(p.x + X, p.y + Y, t.z - K.hang) || shoved(p.x + X, p.y + Y, p.z + 6)) continue;
      const vz = sqrt(2 * J.gravity * max(16, t.z - most - p.z)), T = max(0.13, (vz - 150) / J.gravity + 0.03); return { e: t, vx: X / T, vy: Y / T, vz };
    } return null;
  }
  const SIDEWAYS = [0, 16, -16, 34, -34, 54, -54, 72, -72], slide = (p, e, j) => { const t = (e.nu ? e.v : e.u) + j; if (e.led) return led(e.h, e.led - 1, t); if (e.h.round || abs(t) > (e.nu ? e.h.hd : e.h.hw) - 8) return null; const g = place({ ...e, u: e.nu ? e.u : t, v: e.nu ? t : e.v }); return ends(p, g) ? g : null; };
  /* Where a gable falls away to the side it comes within his reach, though its middle is too high. */
  const lower = (p, e, top) => { for (const j of SIDEWAYS) { const g = j && !e.h.round && slide(p, e, j); if (g && g.z <= top) return g; } return null; };
  /* The upper edge of a part on the side that faces (nx, ny), wherever he is, also under it. */
  function rim(h, x, y, nx, ny) {
    if (h.round) { const f = geo.face(h, x, y); return f.nx * nx + f.ny * ny > 0.7 ? edge(h, x, y) : null; } const a = nx * h.c + ny * h.s, b = ny * h.c - nx * h.s, [u, v] = geo.local(h, x, y), k = abs(a) > 0.7, most = max(0, (k ? h.hd : h.hw) - 8), t = k ? v : u; if (!k && abs(b) <= 0.7 || abs(t) > most + 8 + 17) return null;
    return place({ h, u: k ? sign(a) * h.hw : clamp(t, -most, most), v: k ? clamp(t, -most, most) : sign(b) * h.hd, nu: k ? sign(a) : 0, nv: k ? 0 : sign(b), wide: k ? h.hd : h.hw, deep: 2 * (k ? h.hw : h.hd) });
  }
  /* Up to it. p.leap.n is the wall he keeps his face to, z and top the lowest and the highest hold he will take on the way. True when he went. */
  function scale(s, p, inp, m, nx, ny, from) {
    const t = higher(p, nx, ny, from); if (!t) return false; if (!t.e.led && p.state === 'hang' && t.e.z - p.z < grasp(p) && hypot(t.e.x + t.e.nx * p.r - p.x, t.e.y + t.e.ny * p.r - p.y) < 20) { grab(s, p, t.e, 0); return true; } /* the roof is in reach from here */ ease(p); fall(p, t.vx, t.vy); duck(p); p.vz = t.vz; p.launch = max(300, hypot(t.vx, t.vy)); p.charge = p.press = 0; p.arc = p.gather = null; p.leap = { z: t.e.z, top: 1e9, a: m > 0.1 ? atan2(inp.y, inp.x) : null, off: 0, n: [nx, ny] }; spend(p, WW.strength(p).cost * (p.drag ? 1.5 : 1)); emit(s, 'jump', { high: 0.2 }); return true;
  }
  /* Hanging from a wall that claws do not take. Space, or a sprint, goes on up to the next hold, back lets him down to the one below, Space with a way to the side or
   * back pushes him off. Out of breath he hangs there until he has some. True when he did any of it. */
  function onward(s, p, inp, m, c, e, up, side) {
    const S = WW.strength(p), rest = p.drag && !WW.knack(s, 'carrier', 1, 0) ? K.laden : S.rest, fresh = inp.jump && !s.prev.jump && !(p.drag && p.t < rest), on = p.t > rest && (inp.jump || inp.run) && up > 0.3, { nx, ny } = e; if (fresh && (up < -0.3 || (abs(side) > 0.55 && up < 0.3))) { if (!kickOff(s, p, inp, c, up, side, true)) return false; if (up >= -0.3) p.leap = { z: -1e9, top: 1e9, a: atan2(inp.y, inp.x), off: 0, n: [nx, ny] }; return true; }
    if (fresh || on) { const g = e.led ? null : room(p, e, 80, c.way); if (g) { if (m < 0.1 && hypot(g.x - e.x, g.y - e.y) < 12) { grab(s, p, g, 2); return true; } } else if (p.stamina <= S.cost) { if (fresh) emit(s, 'spent', { x: p.x, y: p.y, z: p.z }); } else if (scale(s, p, inp, m, nx, ny, e.z)) return true; }
    if (up < -0.4 && p.t > 0.15) { if (p.z <= geo.floorAt(p.x, p.y, p.z) + 2) { stood(p, p.z); return true; } const q = geo.ledges(p.x, p.y, e.z - 160, p.r + 30, 160 - 2 * geo.STEP).find((o) => o.nx * nx + o.ny * ny > 0.7); if (!q) { letGo(s, p, c); return true; } fall(p, 0, 0); duck(p); p.leap = { z: q.z, top: e.z - geo.STEP, a: atan2(inp.y, inp.x), off: 0, n: [nx, ny] }; emit(s, 'drop'); return true; }
    return false;
  }
  /* Paw over paw along a ledge, to the end of it. */
  function shuffle(p, e, w) { const b = led(e.h, e.led - 1, (e.nu ? e.v + e.nu * w * DT : e.u - e.nv * w * DT)), X = b.x - e.x, Y = b.y - e.y; if (X * X + Y * Y < 1e-9) return null; const q = geo.push(p.x + X * 3, p.y + Y * 3, p.r - 1, p.z, p.tall * 0.8); return (q.x - p.x) * X + (q.y - p.y) * Y > 0 ? b : null; }

  /* The wall his claws would take from here, or null. */
  const grip = (p, w) => { const b = hold(p, p.x, p.y, { nx: -w.x, ny: -w.y }, 0, w, 0.55), c = b && { id: b.h.id, nx: b.f.nx, ny: b.f.ny }; return b && b.t - p.z >= geo.STEP && leads(p, b, c, w) ? c : null; };
  /* Is there any use in climbing this wall: not when a floor is right above his head with no way round it, or when he reaches the edge from here and cannot get over. */
  function leads(p, b, c, w) {
    const o = lid(p, p.x, p.y, p.z + 36); if (o && !round(p, c, o)) return false; if (b.t - p.z > K.hang + 20) return true;
    const e = edge(b.h, p.x, p.y, b.f.side), far = hold(p, p.x, p.y, c, p.r * 2, w, 0.35); return !!(room(p, e, 80) || above(p, e) || (far && far.h !== b.h));
  }
  /* Claws into the wall. `far` is how much deeper than the body reaches they may look for it: behind the edge of a low wing there may be a taller wall. */
  function claws(s, p, c, vz, far) { ease(p); p.state = 'climb'; p.t = 0; p.climb = { id: c.id, nx: c.nx, ny: c.ny, k: 0, n: 0, far }; p.vz = vz; p.ground = false; p.charge = p.press = p.coyote = 0; p.arc = p.leap = p.grab = null; emit(s, 'grab', { x: p.x, y: p.y, z: p.z + 50 }); }
  /* Off the wall: away from it, up it, or sideways. Returns true when he jumped. */
  function kickOff(s, p, inp, c, up, side, hang) {
    if (!inp.jump || s.prev.jump) return false; const { nx, ny } = c, away = up < -0.3 || (abs(side) < 0.4 && !hang && up < 0.3), k = p.stamina > 12; if (away) fall(p, nx * 330, ny * 330); else fall(p, -ny * side * 300 + nx * 12, nx * side * 300 + ny * 12); duck(p); p.vz = away ? 330 : k ? 430 : 250; if (away) p.heading = atan2(ny, nx); p.launch = 380; p.deaf = 0.12; spend(p, 10); emit(s, 'jump', { high: 0.3 }); return true;
  }
  /* The wall within reach of the body that the claws take. Of all the sides he touches it is the one he pushes into (w), and he keeps
   * the one he has (c) when it makes little difference. `alike` is how nearly it must face the same way, unless he pushes into it. */
  function hold(p, x, y, c, far, w, alike) {
    const q = geo.push(x, y, p.r, p.z, p.tall * 0.8), qx = q.x, qy = q.y, over = K.hang; let best = null, most = -1e9;
    for (const h of geo.near(qx, qy, p.r + 14 + far)) {
      if (!climbs(h) || h.base > p.z + over * 1.15) continue; const t = geo.topOf(h, qx, qy); if (t < p.z + (far ? over + 2 : 8)) continue;
      for (const f of sides(h, qx, qy)) {
        const same = f.nx * c.nx + f.ny * c.ny, into = w ? -(w.x * f.nx + w.y * f.ny) : 0; if (f.past > p.r + (h.id === c.id ? 8 : 2) || f.d > p.r + 12 + far || (same < alike && (into < 0.5 || f.d > p.r + 12))) continue;
        const v = 50 * (max(0, into) + (same > 0.9 ? 0.25 : 0)) - f.d - max(0, f.past) * 0.5 + min(t - p.z, 300) * 0.01; if (v > most) { most = v; best = { h, f, t, x: qx, y: qy }; }
      }
    }
    return best;
  }
  /* A wall that goes on right above this edge: an upper floor that sticks out, or a parapet. */
  function above(p, e) { for (const h of geo.near(e.x, e.y, 24)) if (h !== e.h && climbs(h) && h.base <= e.z + 6 && geo.topOf(h, e.x, e.y) > e.z + geo.STEP && geo.face(h, e.x, e.y).d < 4) return h; return null; }

  /* How far a part goes on from (x, y) in a direction. */
  const reach = (o, x, y, dx, dy) => (o.round ? o.hw : o.hw * abs(dx * o.c + dy * o.s) + o.hd * abs(dy * o.c - dx * o.s)) - ((x - o.x) * dx + (y - o.y) * dy);
  /* A floor or a stair over his head that he must climb round: the part, or null. A small step out is left to the wall itself. */
  function lid(p, x, y, z) {
    let best = null, most = 20; for (const o of geo.near(x, y, p.r)) {
      if (o.base <= p.z + 8 || o.base >= z + p.tall * 0.8) continue; const [u, v] = geo.local(o, x, y), du = abs(u) - o.hw, dv = abs(v) - o.hd, d = o.round ? hypot(u, v) - o.hw : du > 0 || dv > 0 ? hypot(max(0, du), max(0, dv)) : max(du, dv); if (p.r - d > most) { most = p.r - d; best = o; }
    } return best;
  }
  /* The way round it along its underside: out or to the side, whichever is shorter, or null. To the side it goes past everything that joins on to it,
   * or he would go back and forth where a stair meets its landing. */
  function round(p, c, h) {
    const W = geo.world.parts[c.id], out = (h, px, py, x, y) => { const [u, v] = geo.local(h, px, py), a = x * h.c + y * h.s, b = y * h.c - x * h.s, r = p.r + 0.5; if (h.round) return reach(h, px, py, x, y) + r; return min(a ? (sign(a) * (h.hw + r) - u) / a : 1e9, b ? (sign(b) * (h.hd + r) - v) / b : 1e9); }; let best = null;
    for (const [x, y, side] of [[c.nx, c.ny, 0], [-c.ny, c.nx, 1], [c.ny, -c.nx, 1]]) {
      let t = out(h, p.x, p.y, x, y); if (side) for (let o = h; t < 240 && (o = lid(p, p.x + x * t, p.y + y * t, p.z + 2)); ) t += max(1, out(o, p.x + x * t, p.y + y * t, x, y));
      if (t > (side ? 240 : 100) || (best && t >= best.t) || (side && (!W || reach(W, p.x, p.y, x, y) < t - p.r * 0.4)) || geo.push(p.x + x * t, p.y + y * t, p.r - 3, p.z, h.base - p.z - 0.1).hits.length) continue;
      const deck = !side && !climbs(h) ? seek(p, p.x + x * t, p.y + y * t, max(p.z, h.base - p.tall * 0.8 - 1), -x, -y, grasp(p), 0.35) : null; if (side || climbs(h) || (deck && deck.h === h)) best = { x, y, t, v: side ? 150 : 240, deck };
    }
    return best;
  }
  /* On the wall with something over his head: round it (true while he goes), or no higher when there is no way. */
  function jetty(s, p, c) {
    const h = lid(p, p.x, p.y, p.z + p.vz * DT); if (!h) return false; const b = round(p, c, h); p.vz = 0; p.reach = null; if (!b) return false;
    p.vx = b.x * b.v; p.vy = b.y * b.v; p.x += p.vx * DT; p.y += p.vy * DT; p.speed = b.v; if (b.deck) { if (b.t <= b.v * DT + 1) grab(s, p, b.deck, 0); } else if (b.v === 240) c.id = h.id; return true;
  }

  /* One claw after the other. Ahead is up, sideways is sideways, back is down. At an edge the paws take over. */
  function cling(s, p, inp, m) {
    const c = p.climb; if (!c) { fall(p, 0, 0); return; } const sx = -c.ny, sy = c.nx, up = m ? -(inp.x * c.nx + inp.y * c.ny) : 0, side = m ? inp.x * sx + inp.y * sy : 0, over = K.hang; p.brake = p.sprint = p.charge = 0; p.low = near(p.low, 0, DT * 6);
    if (inp.drop || p.stamina <= 0) { letGo(s, p, c); return; } if (kickOff(s, p, inp, c, up, side, false)) return;
    const go = abs(up) + abs(side) > 0.2, beat = clawing(p, c, go); spend(p, T.climb * DT * (go ? 1 : 0.4) * (p.drag ? 1.4 : 1)); p.vz = near(p.vz, up > 0.25 ? WW.strength(p).up * up * beat * (p.drag ? WW.knack(s, 'carrier', C.instincts.carrier.climb, 0.7) : 1) : up < -0.25 ? K.down * up : 0, 1100 * DT); if (p.vz > 0 && jetty(s, p, c)) return; p.z += p.vz * DT;
    const w = m > 0.1 ? { x: inp.x / m, y: inp.y / m } : null, at = (q, alike) => hold(p, p.x + sx * q * DT - c.nx * 3, p.y + sy * q * DT - c.ny * 3, c, c.far || 0, w, alike), mid = (b) => sign((b.x - b.h.x) * b.f.ny - (b.y - b.h.y) * b.f.nx); // mid: which way along the wall is its middle
    let v = abs(side) > 0.3 ? side * K.side * beat : 0, b = at(v, 0.35); if (v && (!b || (b.f.past > -2 && mid(b) * v < 0))) { v = 0; b = at(0, 0.35); } if (!b) b = at(0, -0.1); // the end of the wall stops him; right on a corner the other side will do
    if (!b) { fall(p, 0, 0); if (up <= 0) duck(p); return; } const f = b.f, gap = f.past > 0 ? p.r - f.d : min(0, p.r - f.d), in0 = f.past > -8 && !v ? mid(b) * K.side * DT : 0, x = b.x + f.nx * gap, y = b.y + f.ny * gap, fits = in0 && !lid(p, x - f.ny * in0, y + f.nx * in0, p.z + 8) && !geo.push(x - f.ny * in0, y + f.nx * in0, p.r - 1, p.z, p.tall * 0.8).hits.length, q = geo.push(fits ? x - f.ny * in0 : x, fits ? y + f.nx * in0 : y, p.r, p.z, p.tall * 0.8);
    toward(p, q.x, q.y, p.z, 420); if (c.far && f.d < p.r + 12) c.far = 0; // half past a corner: in, until the claws have wall under them
    p.vx = sx * v; p.vy = sy * v; p.speed = hypot(v, p.vz); c.id = b.h.id; c.nx = f.nx; c.ny = f.ny; face(p, c.nx, c.ny); const e = edge(b.h, p.x, p.y, f.side), left = e.z - p.z, on = m ? -(inp.x * c.nx + inp.y * c.ny) : 0; p.reach = on > 0.25 && left < over + 34 ? { x: e.x, y: e.y, z: e.z, t: max(0, left - over) / WW.strength(p).up } : null;
    if (left <= over + 2 && on >= -0.25) {
      const g = on > 0.25 ? room(p, e, 80) : ends(p, e) && e; if (g) { p.vz = min(p.vz, 120); if (on > 0.25 && hypot(g.x - p.x, g.y - p.y) < p.r + 24) grab(s, p, g, 0); else hang(p, on > 0.25 ? e : g); return; } // room above: over it, or hang there, or hang and go along to it
      if (!c.far && on > 0.25 && hold(p, p.x, p.y, c, p.r * 2, w, 0.35)) c.far = p.r * 2; if (!c.far && !above(p, e)) { hang(p, e); return; } // a taller wall behind this edge: on up that one
    }
    const floor = geo.floorAt(p.x + c.nx * 2, p.y + c.ny * 2, p.z); if (p.vz <= 0 && p.z <= floor + 1) stood(p, floor);
  }
  const stood = (p, f) => { p.z = f; p.state = 'free'; p.climb = p.reach = p.grab = null; p.ground = true; p.airFrom = p.z; p.vx = p.vy = p.vz = p.speed = 0; };
  /* Which claw is moving (c.n) and how far it is (c.k). The answer is how fast the body goes with it: it stops between two pulls. */
  function clawing(p, c, go) { if (go) { c.k += DT / WW.strength(p).claw; if (c.k >= 1) { c.k -= 1; c.n = c.n ? 0 : 1; } } return 0.35 + 1.3 * sin(PI * c.k) ** 2; }

  /* Hanging by the paws. Sideways goes along the edge, ahead pulls him up, back climbs down, C lets go. */
  function hang(p, e) { p.state = 'hang'; p.t = 0; p.climb = Object.assign(keep(e), { k: 0, n: 0 }); p.grab = { phase: 'swing', t: 1, x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny, low: false }; p.vx = p.vy = p.vz = p.speed = 0; p.reach = null; }
  function hanging(s, p, inp, m) {
    const c = p.climb; let e = c && again(c); if (!e || !p.grab) { fall(p, 0, 0); return; } const side = m ? inp.y * e.nx - inp.x * e.ny : 0, up = m ? -(inp.x * e.nx + inp.y * e.ny) : 0; c.nx = e.nx; c.ny = e.ny; p.brake = p.sprint = p.charge = 0; p.low = near(p.low, 0, DT * 6);
    if (inp.drop) { letGo(s, p, c); return; } const held = K.ledges && p.form === 'wolf' && !climbs(e.h); if (held ? onward(s, p, inp, m, c, e, up, side) : kickOff(s, p, inp, c, up, side, true)) return; const g = up > 0.4 && p.t > 0.12 && !e.led ? room(p, e, 80, c.way) : null; if (g && hypot(g.x - e.x, g.y - e.y) < 12) { grab(s, p, g, 2); return; }
    const go = g ? sign((g.y - e.y) * e.nx - (g.x - e.x) * e.ny) : abs(side) > 0.3 ? side : 0; let v = 0; c.way = g ? g.way : 0; // something in the way up there: along to where he gets over
    if (go) { const w = go * K.side * clawing(p, c, true), b = e.led ? shuffle(p, e, w) : next(p, e, w); if (b) { e = b; v = w; Object.assign(c, keep(b)); } else if (g) { grab(s, p, g, 2); return; } }
    Object.assign(p.grab, { x: e.x, y: e.y, z: e.z, nx: e.nx, ny: e.ny }); toward(p, e.x + e.nx * p.r, e.y + e.ny * p.r, e.z - K.hang, 260); const f = geo.floorAt(p.x, p.y, p.z); if (p.z < f) p.z = near(p.z, f, 8); p.vx = -e.ny * v; p.vy = e.nx * v; p.speed = abs(v); face(p, e.nx, e.ny); if (held) return;
    if (up > 0.4 && p.t > 0.12) { if (g || p.stamina < 4) return; const far = hold(p, p.x, p.y, c, p.r * 2, null, 0.35) ? p.r * 2 : 0; if (far || above(p, e)) claws(s, p, c, 60, far); } // up and over, or on up the wall behind
    else if (up < -0.4) { if (p.z <= f + 2) stood(p, p.z); else if (e.h.climb === false || p.stamina < 4) letGo(s, p, c); else claws(s, p, c, -80, 0); }
  }
  /* Paw over paw to the next hold, also onto the edge of the next house when it is level enough. */
  function next(p, e, w) {
    const dx = -e.ny * w * DT, dy = e.nx * w * DT, x = e.x + dx, y = e.y + dy; let b = null, bd = 9;
    for (const h of geo.near(x, y, 10).slice()) { if (h.thin || h.peak < e.z - 24) continue; const g = edge(h, x + e.nx * p.r, y + e.ny * p.r), d = hypot(g.x - x, g.y - y) + abs(g.z - e.z) * 0.3; if (g.wide < 10 || abs(g.z - e.z) > 24 || g.nx * e.nx + g.ny * e.ny < 0.35 || d >= bd || (g.x - e.x) * dx + (g.y - e.y) * dy <= 1e-6 || (h !== e.h && above(p, g))) continue; bd = d; b = g; }
    if (!b) return null; const q = geo.push(p.x + dx * 3, p.y + dy * 3, p.r - 1, p.z, p.tall * 0.8); return (q.x - p.x) * dx + (q.y - p.y) * dy > 0 ? b : null;
  }

  function change(s) { const p = s.player; if (p.state === 'change' || p.eat || p.attack || p.stun > 0) return; if (p.state === 'climb' || p.state === 'hang' || p.state === 'pull') fall(p, 0, 0); p.to = p.form === 'wolf' ? 'man' : 'wolf'; p.state = 'change'; p.t = 0; p.charge = 0; p.arc = null; p.low = 0; p.stance = 0; emit(s, 'change', { to: p.to }); }
  WW.mod.body = { init, step, spend, falls, foes: (s) => lockable(s, s.player, LOCK.near).length > 0 };
})(typeof globalThis !== 'undefined' ? globalThis : window);
