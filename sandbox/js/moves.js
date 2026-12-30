/* What the player does to others: choosing a move, carrying it through, charging, combos, holding, throwing, shaking, dragging, hiding, and the hint of what to press.
 * Harm itself is WW.hurt in fight.js. p.attack is { k, n, v, t, wind, over, end, hit, id }; the names are listed in BUILD.md and the skeleton follows them.
 * s.mark is the id of whoever a blow would go to now, and s.tip {key, text, act} is the one obvious thing to press, or null. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { wrap, clamp, lerp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sign, sqrt, PI } = Math, F = C.fight, G = C.jump.gravity, { emit, noise } = WW.sim, { all, up, byId, guardHot, blind, helpless, edible, food, fallen, bite } = WW.fight, live = [];
  /* Every attack. Seconds: it lands between wind and over and is done at end. reach is past the wolf's own body, arc is each side of the nose.
   * hits: how many it can hurt. down: knocks off the feet. heavy: breaks a block. body: how it carries the wolf. cost: fury a finisher spends. */
  const move = (wind, over, end, dmg, reach, arc, hits, down, heavy, body, more) => Object.assign({ wind, over, end, dmg, reach, arc, hits, down, heavy, body }, more);
  const claw = (n) => move(F.wind, F.wind + F.hit, +(F.wind + F.hit + F.rest[n]).toFixed(2), F.claw[n], F.reach, F.arc, n === 2 ? 3 : 1, n === 2, false, 'one step the way he aims, and on where he is pushed');
  const MOVES = (WW.MOVES = {
    claw: Object.assign(claw(0), { both: claw(2), rake: { dmg: 40, arc: 1.6 }, fury: 15 }), // n 2 is both paws; rake is the swipe out of a side hop
    bite: move(0.3, 0.42, 0.8, F.heavy, 30, 0.7, 1, true, true, 'a step in with the jaws', { fury: 10 }),
    shake: move(0.2, 0.62, 0.8, 22, 0, PI, 1, true, true, 'stands and shakes what he holds'),
    throw: move(0, F.hit, 0.42, 0, 0, PI, 0, false, false, 'stands'),
    lunge: move(0.12, 0.42, 0.7, 46, 24, 0.7, 1, true, true, 'springs straight ahead', { speed: 520, fury: 10 }),
    spin: move(0.12, 0.48, 0.72, 40, 72, PI, 8, true, true, 'a leap, turning', { speed: 230, hop: 240, far: 90, fury: 8 }),
    slam: move(0.5, 0.8, 1.1, 70, 96, PI, 8, true, true, 'a long high leap down where he aims', { speed: 760, hop: 290, far: 230, open: 0.55, fury: 8 }),
    pounce: move(0.05, 1.5, 1.6, F.pounce, 22, 0.8, 1, true, true, 'a low leap straight ahead, as fast as he ran', { speed: 520, hop: 190, fury: 12 }),
    drop: move(0.05, 1.5, 1.6, F.pounce, 26, PI, 3, true, true, 'falls on him', { fury: 12 }),
    back: move(0.1, 0.2, 0.44, 34, 58, 1.4, 2, true, true, 'whirls round where he stands', { fury: 12 }),
    shred: move(0.08, 0.68, 0.95, 14, 56, 1.6, 1, true, true, 'clings to one man', { ticks: 6, every: 0.1, cost: 30 }),
    reap: move(0.22, 0.4, 0.7, 68, 58, 1.4, 1, true, true, 'round past him to his back', { cost: 45 }),
    uproot: move(0.1, 0.95, 1.25, 30, 66, 1.6, 1, true, true, 'rips him up, leaps after him, slams him down', { slam: 62, at: 0.56, lift: 420, hop: 460, cost: 60 }),
  });
  /* The numbers of this file. */
  const N = {
    help: 0.3, half: 0.75, step: [150, 130, 230], air: 430, nudge: 260, bend: 2.5, // a blow goes where he aims. Whoever is within its reach anyway, and no further aside than half, it is turned to by this much at most; how fast the one step of a claw, of a bite and of both paws is; from how high he looks for somebody under him, how much he can bend a leap in the air, and how fast the stick turns a blow under way
    miss: { claw: 0.14, both: 0.26, bite: 0.34, lunge: 0.38, pounce: 0.45 }, // a blow that met nobody: so much longer until he can do the next thing
    breath: { claw: 5, both: 8, bite: 13, lunge: 9, pounce: 11 }, faint: 0.55, // what a blow costs of his breath, and what it is worth when he has none left
    ahead: { shred: 46, reap: 120, uproot: 46 }, // so near somebody has to be for a finisher. The one out of a hop aside goes back over the way of that hop, and no further
    late: 0.2, open: 1.6,              // a dodge this close to the blow opens him up, for this long
    drop: 90, kill: 999, leap: 80,     // falling on somebody from this high kills; from a high leap it hurts this much
    deep: 44,                          // held over an edge deeper than this somebody falls, and is not set down there
    grab: 34, before: 1, draw: [160, 2400], throwV: 540, throwUp: 250, // reach of a grab, how far round to the side of his nose, and how fast he draws somebody to him, at first and more every second; and how hard a man is thrown
    press: 0.3, still: 40,             // whoever he holds and does not bite he presses to the ground when he has stood still this long, slower than this
    hold: 3.2,                         // a guard tears himself loose after this long
    full: 1.3, levels: [0.25, 0.6, 1], creep: 120, slow: 1900, cost: 22, brew: 0.15, // charging: seconds to full, where the three levels are, how fast he walks (body.js adds a little), how hard he slows to it, stamina a second, and how long the button is down after a claw before it begins
    pace: 0.6, dash: 0.5, ebb: 1500, gain: 14000, turn: 16, // clawing on the move: this share of his walk or trot, this share of his sprint when he came sprinting, how softly he slows down to that, how quickly a blow may change his speed, and how quickly it turns him
    fresh: 0.35,                       // a press at a sprint leaps when the last blow is this long ago; before that it claws on the run
    hard: 8,                           // losing this much at once ends a charge or a chomp
    chomp: 1.9, snack: 0.8, weak: 0.3, reel: 0.25, // a chomp on a person and on an animal, from when the teeth close, how little health counts as nearly dead, and how long he must still be reeling: more than a claw does
    whip: 0.46, more: 1.5, shaken: 0.3, rip: 0.72, small: [0.25, 0.72], // one throw of the shaking, how much longer holding the button keeps it going, the parts of a chomp after which he shakes and after which he rips, and both for an animal, whose chomp is short
    lands: 0.62,                       // the part of a throw at which the body gets to the other side
    tap: 0.18, ask: 0.25, lies: 54,    // E held this long drags instead of eating; a press of E is remembered this long; how near somebody lies
    over: 0.8, high: 45,               // he keeps his hold when he drops off something, unless he falls longer than this, or the body stays up on the edge as long, this high above him
    leg: 38, room: 24, haul: 300, turned: 2.1, loose: 4.5, jaw: 52, flank: 26, lift: 260, hoist: 0.15, // the length of a leg, how far past his jaws somebody lies while it is not clear yet whether he eats or drags, how fast a body is pulled at most, how far round to the side the head drags, and how long until a living guard kicks himself free; on a wall his jaws are this high above his hind feet and he hangs this far to the side of him, so fast he pulls somebody up over an edge, and so long he has to stand again before he goes on dragging
    mark: 64, beside: 70, touch: 30, sling: 300, // dragged this far he leaves a small mark; how near a hiding place is near enough, for him and for the wolf's own flank, and how fast he is slung in
    chain: 0.7, aside: 0.55, again: 0.35, // a combo stays open; a finisher after a side hop; a lunge back in after a hop back
    top: 800,                          // nothing carries him faster
    hopped: 0.08,                      // a hop gets this far before a blow can come out of it
    hungry: 0.6,                       // from this hunger on he is told that the man in his jaws can be eaten, before how to shake him
  };
  const FINISH = { shred: 0, reap: 1, uproot: 2 }; // how strong he must be for each
  const harder = (p) => (p.attack && p.attack.faint ? N.faint : 1) * (1 + p.might * 0.3) * (p.monster ? C.monster.hits : 1) * (WW.starving(p) ? C.hunger.harder : 1); // a starving wolf strikes harder (night.js)
  const has = (p, k) => p.known.includes(k) && p.fury >= MOVES[k].cost;

  /* Who you mean: near, in front of where you push or look, and rather a guard than a bystander. */
  function target(s, range, aim, half) {
    const p = s.player, air = !p.ground; let best = null, bv = 1e9, foes = 0; live.length = 0;
    for (const g of all(s)) for (const o of g) { if (!up(o) || o.held || o.look === 'child' || abs(o.x - p.x) > range + 40 || abs(o.y - p.y) > range + 40) continue; live.push(o); if (o.group === 'guard' && guardHot(o) || o.group === 'boss' && o.mode !== 'idle') foes = 1; }
    for (const o of live) {
      const dx = o.x - p.x, dy = o.y - p.y, d = hypot(dx, dy) - o.r, dz = p.z - (o.z || 0); if (d > range || dz < -70 || dz > (air ? 700 : 90)) continue; const a = abs(wrap(atan2(dy, dx) - aim)); if (a > (d < 60 && half > 1 ? 2.4 : half)) continue;
      const v = max(20, d) * (1 + a * 1.3) + (o.group === 'animal' ? 60 : 0) + (foes && o.group === 'person' ? 120 : 0) + (o.mode === 'down' || o.mode === 'crawl' ? 40 : 0) - (o.mode === 'attack' ? 12 : 0); if (v < bv && geo.sees(p.x, p.y, p.z + 45, o.x, o.y, (o.z || 0) + 40)) { bv = v; best = o; }
    }
    return best;
  }
  /* Somebody to take hold of: a bystander, a guard who has not seen you, or one who is reeling. */
  /* Whom E takes: the nearest before him. The one he follows goes before all others, and whoever lies or kneels there already comes last. */
  const wanted = (s, o) => !!s.lead && o.id === s.lead.id, LOW = ['backs', 'pleads', 'sobs', 'cower'];
  function prey(s) { const p = s.player; let b = null, bd = 1e9; for (const l of [s.guards, s.people]) for (const o of l) { if (!up(o) || o.air || o.held || o.look === 'child' || abs(o.x - p.x) > 90 || abs(o.y - p.y) > 90 || abs((o.z || 0) - p.z) > 40) continue; if (o.group === 'guard' && !blind(o) && !(o.open > 0) && !helpless(o)) continue; const d = hypot(o.x - p.x, o.y - p.y) - o.r, a = abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)), v = d - (wanted(s, o) ? 100 : 0) + (LOW.includes(o.act) ? 50 : 0); if (d < N.grab && v < bd && a < N.before) { bd = v; b = o; } } return b; }
  /* Can a blow get from the wolf to him? Never through a wall. */
  const clear = (p, o) => geo.sees(p.x, p.y, p.z + 40, o.x, o.y, (o.z || 0) + 36);
  /* Everybody a blow reaches from here, the one meant first. */
  function reached(s, p, M, face, t) {
    const l = WW.around(s, p.x, p.y, p.r + M.reach, (o) => !o.held && !o.air && abs((o.z || 0) - p.z) < 80 && (M.arc >= PI || abs(wrap(atan2(o.y - p.y, o.x - p.x) - face)) < M.arc) && clear(p, o));
    const i = l.indexOf(t); if (i > 0) { l.splice(i, 1); l.unshift(t); } return l;
  }
  /* A blow on somebody. Blows that draw blood fill the fury. */
  function harm(s, o, n, q, fury) { const was = o.hp; WW.hurt(s, o, n, q); if (o.hp < was && fury) s.player.fury = min(100, s.player.fury + fury); }

  function step(s, inp) {
    const p = s.player, press = inp.use && !s.prev.use, lost = (p.hpWas === undefined ? p.hp : p.hpWas) - p.hp; p.hpWas = p.hp;
    if (inp.attack || inp.heavy) { p.buffer = 0.34; p.want = inp.heavy ? 'bite' : 'claw'; } else p.buffer = max(0, p.buffer - DT);
    learn(s, inp, lost);
    if (s.frame % 3 === 0) teach(s, inp); if (p.state === 'dodge' && p.t === 0) { dodged(s, p); p.buffer = inp.attack || inp.heavy ? 0.28 : 0; }
    if (!p.ground) p.top = max(p.top || p.z, p.z); else { if (p.form === 'wolf' && !p.attack) landed(s, p); p.top = p.z; }
    p.idle = p.attack ? 0 : p.idle + DT; if (!p.charging && !p.drag) p.cap = N.top; act(s, inp, press, lost);
    p.rear = p.attack && (p.attack.k === 'slam' || p.attack.k === 'uproot' || p.attack.k === 'shred') || p.level > 1 ? 1 : 0; meter(s, p);
  }
  function act(s, inp, press, lost) {
    const p = s.player; if (p.sub) { p.buffer = p.ask = 0; stopCharge(p); return; } /* under water his paws are for swimming */ if (p.jaws && !(p.attack && p.attack.chomp)) unjaw(s);
    p.ask = press ? N.ask : max(inp.use && p.ask > 0 ? 1e-3 : 0, p.ask - DT); /* E held down on the way to somebody counts until it is used up */ if (p.tuck) tucking(s, p.tuck);
    if (p.attack && p.attack.chomp) { if (lost >= N.hard || p.stun > 0 || p.form !== 'wolf' || p.state === 'change') { unjaw(s); p.attack = null; } else chomping(s, inp, press); return; }
    if (p.hold) { carry(s, inp, press); return; } if (p.drag) { dragging(s, inp); if (p.drag || !(p.buffer > 0)) return; }
    if (p.eat) { stopCharge(p); p.brew = 0; if (p.pick) deciding(s, inp); return; } p.pick = null;
    if (p.charging && charge(s, inp, lost)) return;
    if (p.attack) { attacking(s, inp); if (p.attack || !(p.buffer > 0) || p.jumpT > 0) return; } // a press during a blow becomes the next one the moment it ends
    if (p.brew > 0) brewing(p, inp);
    if (p.form !== 'wolf' || p.stun > 0) { p.buffer = 0; return; }
    if (p.ask > 0 && p.ground && p.state === 'free') { const f = lying(s), c = prey(s), o = f && !f.done && !(c && wanted(s, c)) ? null : c; if (f && !o) { if (inp.use && p.ask <= N.ask - N.tap && !apart(f)) seize(s, f); else stoop(s, f); return; } /* one eaten empty does not take E from somebody he could hold */ if (o) { p.ask = 0; take(s, o); return; } }
    if (p.jumped > 0 && p.combo >= 2 && p.ground && has(p, 'uproot') && finisher(s, 'uproot')) return;
    if (p.buffer > 0 && (p.state === 'free' || p.state === 'dodge' && p.t >= N.hopped)) swing(s, inp);
  }

  // ---- The combo ---------------------------------------------------------------
  /* What is open: the chain of claws, a side hop or a hop back, Space. Being hit breaks it all. */
  function learn(s, inp, lost) {
    const p = s.player, h = p.state === 'dodge' ? p.hop : null, side = h && abs(h.side) >= 0.5 && abs(h.side) >= abs(h.ahead), a = p.attack;
    p.known = Object.keys(FINISH).filter((k) => p.might >= FINISH[k]);
    p.comboT = max(0, p.comboT - DT); p.aside = max(0, p.aside - DT); p.lungeT = max(0, p.lungeT - DT); p.jumped = max(0, p.jumped - DT); if (p.comboT === 0 && !a) p.combo = 0;
    if (side && p.combo >= 2) { p.aside = N.aside; p.comboT = max(p.comboT, N.aside); p.way = sign(h.side); } else if (h && !side) { if (p.t === 0) p.combo = 0; if (h.ahead < -0.5) p.lungeT = N.again; } // only the hop's first step breaks it: a perfect dodge opens it again right after
    if (inp.jump && !s.prev.jump && p.combo >= 2) p.jumped = 0.45;
    if (lost > 0 || p.stun > 0 || p.form !== 'wolf') { p.combo = 0; p.comboT = 0; p.aside = 0; p.jumped = 0; if (a && a.k === 'claw') a.held = a.third = false; }
  }
  /* p.next: the button to show while a combo is open. */
  function meter(s, p) {
    let n = null; const a = p.attack;
    if (p.form === 'wolf' && !p.hold && !p.charging) {
      if (p.aside > 0 && p.combo >= 2 && has(p, 'reap')) n = { key: 'Click', text: 'Click to reap' };
      else if (a && a.third) { if (a.held && has(p, 'shred')) n = { key: 'Hold click', text: 'Keep holding to shred' }; }
      else if (p.combo >= 2 && (!a || a.k === 'claw')) {
        const l = []; if (has(p, 'shred')) l.push(['Hold click', 'Click and hold: shred']); if (has(p, 'reap')) l.push(['Q', 'Q aside: reap']); if (has(p, 'uproot')) l.push(['Space', 'Space: uproot']);
        n = l.length ? { key: l[0][0], text: l.map((q) => q[1]).join(', ') } : { key: 'Click', text: 'Click: both claws' };
      } else if (p.combo === 1 && (!a || a.k === 'claw')) n = { key: 'Click', text: 'Click again' };
    }
    p.next = n;
  }

  // ---- Starting a blow -----------------------------------------------------------
  function start(s, k, o) {
    const p = s.player, M = k === 'claw' && o.n === 2 ? MOVES.claw.both : MOVES[k], a = (p.attack = Object.assign({ k, n: 0, v: 0, t: 0, wind: M.wind, over: M.over, end: M.end, hit: false, id: 0 }, o)); p.idle = 0; p.brew = 0;
    if (k === 'claw') { p.swipe = (p.swipe + 1) % 4; a.v = p.swipe; a.dash = p.sprint; } // another swipe every time, hit or miss
    const cost = N.breath[k === 'claw' && o.n === 2 ? 'both' : k]; if (cost) { if (p.tired || p.stamina < cost) a.faint = 1; WW.mod.body.spend(p, cost); }
    emit(s, 'swing', { kind: k, n: a.n, id: a.id, x: p.x, y: p.y, z: p.z + 40 }); return a;
  }
  /* Off the ground: up this fast, and no further along than speed. */
  function leap(p, vz, speed) { if (p.ground) { p.ground = false; p.vz = vz; p.airFrom = p.top = p.z; p.launch = speed; p.leapt = 0; } else p.leapt = 1; }
  /* From the ground: straight ahead, as fast as he came. In the air he goes on as he flies. */
  function pounce(s, k, t) { const p = s.player, M = MOVES.pounce, v = clamp(p.speed * 1.12, 260, M.speed), up = !p.ground; start(s, k, { id: t ? t.id : 0 }); leap(p, M.hop, v); if (!up) along(p, v); }
  /* The blow takes the body over from the hop, and puts it back on the ground: the height of the hop is only drawn, walls and roofs know nothing of it. */
  function unhop(p) { if (p.state !== 'dodge') return; p.state = 'free'; if (p.hop) { p.z -= p.hop.z; p.hop.z = 0; } }
  /* The way a blow goes: where he is pushed, or where he looks. Whoever stands within its reach anyway is met a little better than that, and nobody else is looked for. */
  function aimed(s, inp, M, far) {
    const p = s.player, on = p.lock ? byId(s, p.lock) : null; if (on && up(on)) { const a = atan2(on.y - p.y, on.x - p.x); return { m: false, aim: a, t: hypot(on.x - p.x, on.y - p.y) - on.r < p.r + M.reach + (far || 0) ? on : null }; } const m = hypot(inp.x, inp.y) > 0.2, aim = m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim, t = target(s, p.r + M.reach + (far || 0), aim, N.half); if (!t) return { m, aim, t };
    return { m, t, aim: wrap(aim + clamp(wrap(atan2(t.y - p.y, t.x - p.x) - aim), -N.help, N.help)) };
  }
  /* Start a blow at whoever is meant. */
  function swing(s, inp) {
    const p = s.player, air = !p.ground, hop = p.state === 'dodge' ? p.hop : null, wantBite = p.want === 'bite', { m, aim, t } = aimed(s, inp, wantBite ? MOVES.bite : MOVES.claw, 26); p.buffer = 0;
    if (!wantBite && !air && p.aside > 0 && p.combo >= 2 && has(p, 'reap') && finisher(s, 'reap')) return;
    const d = t ? hypot(t.x - p.x, t.y - p.y) : 0, face = () => { p.heading = aim; }, id = t ? t.id : 0;
    unhop(p);
    if (air) { const u = target(s, N.air, p.speed > 60 ? atan2(p.vy, p.vx) : aim, 1); if (p.speed < 60) face(); pounce(s, u && p.z - (u.z || 0) > 60 ? 'drop' : 'pounce', u); return; }
    if (hop) {
      const side = abs(hop.side) >= 0.5 && abs(hop.side) >= abs(hop.ahead);
      if (!wantBite && side) { start(s, 'claw', { n: hop.side > 0 ? 1 : 0, id, aim, held: false, hop: 'side' }); return; }
      if (!wantBite && hop.ahead < -0.5) { p.lungeT = 0; lunge(s, aim); return; }
      face(); start(s, 'bite', { id, aim, hop: 'ahead' }); return;
    }
    if (wantBite) { start(s, 'bite', { id, aim }); return; }
    if (p.lungeT > 0) { p.lungeT = 0; lunge(s, aim); return; }
    if ((WW.running(p) || p.sprint > 0.6) && p.idle > N.fresh && (!t || d > 70)) { if (abs(wrap(aim - p.heading)) < 0.6) face(); pounce(s, 'pounce', null); return; }
    const b = behind(s, m, aim); if (b) { start(s, 'back', { id: b.id, to: atan2(b.y - p.y, b.x - p.x) }); emit(s, 'back', { id: b.id, x: p.x, y: p.y, z: p.z + 40 }); return; }
    const n = min(2, p.combo); start(s, 'claw', { n, id, aim, held: !!inp.claw, third: n === 2 });
  }
  /* Somebody close at his back, and nobody in front. */
  function behind(s, pushing, aim) {
    const p = s.player; if (pushing && abs(wrap(aim - p.heading)) > 1.2) return null; let b = null, bd = 62;
    for (const l of [s.guards, s.bosses, s.people]) for (const o of l) { if (!up(o) || o.held || o.air || abs(o.x - p.x) > 170 || abs(o.y - p.y) > 170 || abs((o.z || 0) - p.z) > 60) continue; const d = hypot(o.x - p.x, o.y - p.y) - o.r - p.r, a = abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)); if (a < 1.5 && d < 130) return null; if (a > 2.1 && d < bd && clear(p, o)) { bd = d; b = o; } }
    return b;
  }
  const lunge = (s, aim) => { s.player.heading = aim; return start(s, 'lunge', { aim }); };
  /* shred, reap or uproot, on the man the claws were on. */
  function finisher(s, k) {
    const p = s.player, near = (o) => o && up(o) && !o.held && !o.air && hypot(o.x - p.x, o.y - p.y) - o.r - p.r < N.ahead[k] && abs((o.z || 0) - p.z) < 70 && clear(p, o);
    let t = byId(s, p.last); if (!near(t)) t = target(s, p.r + N.ahead[k], p.heading, 1.6); if (!near(t)) return false;
    p.fury -= MOVES[k].cost; p.combo = 0; p.comboT = 0; p.aside = 0; p.jumped = 0; p.buffer = 0; p.charge = 0; unhop(p);
    p.heading = atan2(t.y - p.y, t.x - p.x); const a = start(s, k, { id: t.id });
    if (k === 'shred') a.done = 0; if (k === 'reap') { a.from = atan2(p.y - t.y, p.x - t.x); a.way = p.way || 1; }
    emit(s, 'combo', { kind: k, id: t.id, x: p.x, y: p.y, z: p.z + 50 }); return true;
  }

  // ---- The charged attack ----------------------------------------------------------
  function stopCharge(p) { p.charging = 0; p.power = 0; p.level = 0; }
  /* Down to this speed, not at once; body.js keeps the way he goes. */
  function slow(p, most) { p.cap = max(most, min(p.cap, p.speed) - N.slow * DT); const v = min(p.speed, p.cap), k = p.speed ? v / p.speed : 1; p.speed = v; p.vx *= k; p.vy *= k; p.sprint = max(0, p.sprint - 6 * DT); } // p.cap remembers how far down he is, however hard he pushes on
  /* The button is still down after a claw: a moment later the charge begins, and until then he is free to go where he likes. */
  function brewing(p, inp) { if (!inp.claw || inp.heavy || p.state !== 'free' || !p.ground || p.form !== 'wolf' || p.stun > 0) p.brew = 0; else if ((p.brew -= DT) <= 0) { p.brew = 0; p.charging = DT; p.power = 0; p.level = 0; } }
  /* Walking while it builds; letting go springs. */
  function charge(s, inp, lost) {
    const p = s.player;
    if (lost >= N.hard || p.stun > 0 || p.form !== 'wolf' || p.state !== 'free' || !p.ground || inp.heavy) { stopCharge(p); return false; }
    if (!inp.claw) {
      const level = p.level; stopCharge(p); if (!level) return true;
      const k = ['', 'lunge', 'spin', 'slam'][level], M = MOVES[k], { m, aim } = aimed(s, inp, M); p.buffer = 0;
      if (k === 'lunge') { lunge(s, aim); return true; }
      p.heading = aim; const a = start(s, k, { aim }), air = (2 * M.hop) / G, v = min(M.speed, (m ? M.far : k === 'slam' ? M.far * 0.7 : 0) / air); // as far as the leap is long, whoever stands there
      leap(p, M.hop, max(v, 60)); p.vx = cos(p.heading) * v; p.vy = sin(p.heading) * v; if (k === 'spin') a.got = []; return true;
    }
    if (p.stamina > 0) { p.charging += DT; WW.mod.body.spend(p, N.cost * DT); }
    p.power = min(1, p.charging / N.full); const level = N.levels.filter((v) => p.power >= v).length; if (level > p.level) { p.level = level; emit(s, 'level', { n: level, x: p.x, y: p.y, z: p.z + 50 }); }
    slow(p, N.creep); return true;
  }

  // ---- Carrying a blow through ---------------------------------------------------
  /* In the air he can bend his way a little towards somebody under him. */
  function steer(p, t) { const h = max(0, p.z - (t.z || 0) - 30), T = max(0.1, (p.vz + sqrt(max(0, p.vz * p.vz + 2 * G * h))) / G), dx = t.x - p.x, dy = t.y - p.y, d = hypot(dx, dy) || 1, v = min(760, max(d / T, 60)); ax = (dx / d) * v - p.vx, ay = (dy / d) * v - p.vy, k = min(1, (N.nudge * DT) / (hypot(ax, ay) || 1)); p.vx += ax * k; p.vy += ay * k; }
  /* body.js moves the wolf and stops it at walls: all that is set here is the speed. */
  const along = (p, v) => { p.vx = cos(p.heading) * v; p.vy = sin(p.heading) * v; };
  const gapTo = (p, t) => hypot(t.x - p.x, t.y - p.y) - t.r - p.r;
  /* The same, but never at a jump. */
  const ease = (p, x, y) => { const dx = x - p.vx, dy = y - p.vy, k = min(1, (N.gain * DT) / (hypot(dx, dy) || 1)); p.vx += dx * k; p.vy += dy * k; p.speed = hypot(p.vx, p.vy); };
  const veer = (p, to) => { p.heading = wrap(p.heading + clamp(wrap(to - p.heading), -N.turn * DT, N.turn * DT)); };
  /* Somebody right before him: he does not walk through them. */
  const wall = (s, p) => { for (const l of [s.guards, s.bosses, s.people]) for (const o of l) if (up(o) && !o.held && !o.air && abs(o.x - p.x) < 90 && abs(o.y - p.y) < 90 && abs((o.z || 0) - p.z) < 60 && o.mode !== 'down' && gapTo(p, o) < 6) { const c = cos(p.heading), n = sin(p.heading), x = o.x - p.x, y = o.y - p.y; if (x * c + y * n > 0 && abs(y * c - x * n) < (o.r + p.r) * 0.7) return o; } return null; };
  /* A claw does not stop him: one step the way he aimed, and on where he is pushed, at a part of his pace. While it is under way the stick turns it only slowly. */
  function onward(s, p, a, inp) {
    const m = min(1, hypot(inp.x, inp.y)), push = m > 0.2, go = atan2(inp.y, inp.x), W = WW.strength(p), o = wall(s, p); p.strafe = 0;
    if (push && inp.run && !p.tired) { p.sprint = a.dash = min(1, a.dash + 2 * DT); WW.mod.body.spend(p, W.spend * DT); } else a.dash = p.sprint;
    if (!p.ground) return; if (a.t <= a.over) { if (push) a.aim = wrap(a.aim + clamp(wrap(go - a.aim), -N.bend * DT, N.bend * DT)); veer(p, a.aim); } else if (push && !o) veer(p, go);
    const run = hypot(p.vx, p.vy) - N.ebb * DT, pace = push ? m * lerp(N.pace * lerp(W.walk, W.trot, p.low), N.dash * W.run, p.sprint) * max(0.25, cos(wrap(go - p.heading))) : 0, v = max(run, pace, a.t < a.over ? N.step[a.n === 2 ? 2 : 0] : 0); let x = cos(p.heading) * v, y = sin(p.heading) * v;
    if (o) { const to = atan2(o.y - p.y, o.x - p.x), side = push ? m * N.pace * W.trot : 0; x = cos(go) * side; y = sin(go) * side; const into = x * cos(to) + y * sin(to); if (into > 0) { x -= cos(to) * into; y -= sin(to) * into; } p.strafe = side ? (y * cos(p.heading) - x * sin(p.heading)) / side : 0; } // round him, or back from him, with sidesteps
    ease(p, x, y);
  }
  /* Straight on, as far as there is nobody in the way. */
  const ahead = (s, p, v) => along(p, v && wall(s, p) ? 0 : v);
  function attacking(s, inp) {
    const p = s.player, a = p.attack, M = a.k === 'claw' && a.n === 2 ? MOVES.claw.both : MOVES[a.k], t = byId(s, a.id), T = t && t.hp > 0 ? t : null, air = a.k === 'pounce' || a.k === 'drop'; a.t += DT;
    const live = a.t >= a.wind && a.t <= a.over + 1e-9, once = live && !a.hit;
    if (a.held && !inp.claw) a.held = false;
    switch (a.k) {
      case 'claw': onward(s, p, a, inp); if (once) blow(s, p, a, M, T); break;
      case 'bite': if (a.t <= a.wind) veer(p, a.aim); ahead(s, p, a.hit || a.t >= a.over ? 0 : N.step[1]); if (once) blow(s, p, a, M, T); break;
      case 'lunge': ahead(s, p, a.hit || a.t >= a.over ? 0 : a.t < a.wind ? 60 : M.speed); if (once) blow(s, p, a, M, T); break;
      case 'pounce': case 'drop': if (a.miss) { along(p, max(110, p.speed - N.slow * 0.5 * DT)); p.speed = hypot(p.vx, p.vy); break; } if (!p.ground && !a.hit && T && a.t < 1.2) steer(p, T); if (once) blow(s, p, a, M, T); break;
      case 'spin': if (live) for (const o of reached(s, p, M, p.heading)) if (!a.got.includes(o.id) && a.got.length < M.hits) { a.got.push(o.id); a.hit = true; harm(s, o, M.dmg * harder(p), { down: true, heavy: true }, M.fury); } if (p.ground) along(p, 0); break;
      case 'slam': slamming(s, p, a, M); break;
      case 'back': p.heading = wrap(p.heading + clamp(wrap(a.to - p.heading), -40 * DT, 40 * DT)); along(p, 0); if (once) blow(s, p, a, M, T, a.to); break;
      case 'shred': shredding(s, p, a, M, T); break;
      case 'reap': reaping(s, p, a, M, T); break;
      case 'uproot': uprooting(s, p, a, M, t); break;
      default: along(p, 0);
    }
    if (p.attack !== a || a.chomp) return;
    if (!a.hit && !a.miss && (air ? p.ground && a.t > 0.12 : a.t > a.over) && N.miss[a.k]) { a.miss = 1; if (air) { a.over = a.t; a.end = a.t; } a.end += N.miss[a.k === 'claw' && a.n === 2 ? 'both' : a.k]; emit(s, 'whiff', { kind: a.k, x: p.x, y: p.y, z: p.z }); } // it met nobody: he has to catch himself
    if (a.t >= a.end || (air && p.ground && a.t > 0.12 && !a.miss) || (a.k === 'uproot' && a.slammed && p.ground && a.t > a.over)) finish(s, p, a, inp);
  }
  /* One blow, landing once: everybody it reaches, up to as many as it can. */
  function blow(s, p, a, M, t, face) {
    let l = reached(s, p, M, face === undefined ? p.heading : face, t); if (WW.wary) l = l.filter((o) => !WW.wary.duck(s, o, a.k)); if (!l.length) return; a.hit = true;
    if (a.k === 'bite') { jaws(s, p, a, M, l[0]); return; }
    const air = a.k === 'pounce' || a.k === 'drop', fell = air ? p.airFrom - p.z : 0, high = air ? (p.top || p.z) - p.z : 0, drop = fell > N.drop, n = (air ? (high > 120 ? N.leap : M.dmg) : a.hop === 'side' ? MOVES.claw.rake.dmg : M.dmg) * harder(p);
    if (drop) emit(s, 'dropkill', { x: l[0].x, y: l[0].y, z: l[0].z || 0, id: l[0].id });
    for (let j = 0; j < l.length && j < M.hits; j++) { const o = l[j]; if (j && o.group === 'person' && l[0].group === 'guard') continue; const d = n * (j ? 0.6 : 1); harm(s, o, drop && !j ? (o.group === 'boss' ? 90 : N.kill) : d, { down: M.down && !(a.k === 'claw' && j), heavy: M.heavy, fall: drop }, M.fury || MOVES.claw.fury); }
    p.last = l[0].id;
    if (a.k === 'claw') { p.combo = a.n === 2 ? 0 : min(2, p.combo + 1); p.comboT = a.n === 2 ? 0 : N.chain; } // counted as it lands: a hop out of the recovery keeps it
  }
  /* The slam lands when his paws do. A miss leaves him open. */
  function slamming(s, p, a, M) {
    if (a.done) { along(p, 0); return; } if (!p.ground && a.t < 3) { a.end = max(a.end, a.t + 0.3); return; } if (a.t < a.wind) { along(p, 0); return; } // a long way down takes as long as it takes
    a.done = 1; a.over = max(a.over, a.t); a.end = max(a.end, a.t + 0.3); along(p, 0); emit(s, 'slam', { x: p.x, y: p.y, z: p.z });
    noise(s, p.x, p.y, 420, 'crash', 'player'); for (const o of reached(s, p, M, p.heading).slice(0, M.hits)) { a.hit = true; harm(s, o, M.dmg * harder(p), { down: true, heavy: true }, M.fury); } if (!a.hit) { a.miss = true; a.end += M.open; }
  }
  function shredding(s, p, a, M, t) {
    if (!t) { along(p, 0); return; }
    p.heading = atan2(t.y - p.y, t.x - p.x); const d = gapTo(p, t); along(p, d > 4 ? min(500, d / 0.05) : 0);
    if (a.done >= M.ticks || a.t < a.wind + a.done * M.every - 1e-9 || a.t > a.over) return; a.done++;
    if (gapTo(p, t) > M.reach || !clear(p, t)) return; a.hit = true; harm(s, t, M.dmg * harder(p), { down: a.done === M.ticks, heavy: true }); if (t.hp <= 0) a.end = min(a.end, a.t + 0.25);
  }
  /* Round him, out of his sight, and the rake comes from behind. */
  function reaping(s, p, a, M, t) {
    if (!t) { along(p, 0); return; }
    if (a.t <= a.wind) { const k = min(1, (a.t + DT) / a.wind), g = a.from + a.way * PI * k, r = t.r + p.r + 8, dx = t.x + cos(g) * r - p.x, dy = t.y + sin(g) * r - p.y, d = hypot(dx, dy), v = min(N.top, d / DT); p.vx = d ? (dx / d) * v : 0; p.vy = d ? (dy / d) * v : 0; } else along(p, 0);
    p.heading = atan2(t.y - p.y, t.x - p.x); if (a.t >= a.wind && a.t <= a.over && !a.hit) blow(s, p, a, M, t);
  }
  /* Up he goes, the wolf after him, and down together. */
  function uprooting(s, p, a, M, t) {
    if (!a.up) {
      if (t && t.hp > 0) { p.heading = atan2(t.y - p.y, t.x - p.x); const d = gapTo(p, t); along(p, d > 8 ? min(600, d / 0.06) : 0); }
      if (a.t < a.wind) return; along(p, 0); if (!t || t.hp <= 0 || gapTo(p, t) > M.reach || !clear(p, t)) { a.end = min(a.end, a.t + 0.35); a.up = a.slammed = 1; return; }
      a.up = 1; a.hit = true; harm(s, t, M.dmg * harder(p), { down: true, heavy: true, fall: true }); if (t.group !== 'boss') { t.kx = t.ky = 0; t.up = null; t.air = { vx: 0, vy: 0, vz: M.lift, from: t.z || 0, own: 0 }; } leap(p, M.hop, 200); return;
    }
    if (a.slammed || !t) return; const d = hypot(t.x - p.x, t.y - p.y); if (d > 1) p.heading = atan2(t.y - p.y, t.x - p.x); along(p, d > t.r + p.r ? min(200, (d - t.r - p.r) / DT) : 0);
    if (a.t < M.at) return; a.slammed = 1; p.vz = min(p.vz, -320); if (d > t.r + p.r + M.reach) return; if (t.air) t.air.vz = -720; harm(s, t, M.slam * harder(p), { down: true, heavy: true, fall: true }); t.kx = t.ky = 0; emit(s, 'slam', { x: t.x, y: t.y, z: t.z || 0, id: t.id }); noise(s, t.x, t.y, 420, 'crash', 'player');
  }
  function finish(s, p, a, inp) {
    p.attack = null; if (a.k !== 'claw') p.speed = min(p.speed, 200);
    if (p.combo && (a.k === 'claw' && a.hit || a.k === 'lunge' && p.combo >= 2)) p.comboT = N.chain; // the chain waits from the end of the blow; lunging back in keeps it open
    if (a.k !== 'claw') return; const held = a.held && inp.claw && p.ground && p.state === 'free';
    if (held && a.third && has(p, 'shred') && finisher(s, 'shred')) return; if (a.n === 2) p.combo = p.comboT = 0; // both paws end the chain, hit or miss: the next claw is a quick one again
    if (held) p.brew = N.brew;
  }
  /* The one he follows tonight: they die only when he means it. */
  const his = (s, o) => !!s.lead && s.lead.id === o.id;
  /* Coming down on somebody without meaning to still knocks him flat. */
  function landed(s, p) { if (!s.fx.some((f) => f.k === 'land' && f.v > 330)) return; for (const o of WW.around(s, p.x, p.y, p.r, (q) => (q.group === 'guard' || q.group === 'person') && abs((q.z || 0) - p.z) < 60)) WW.hurt(s, o, his(s, o) ? 1 : 18, { down: true, heavy: !his(s, o) }); }
  /* The dodge began just before a blow landed: he stumbles past and stands open. */
  function dodged(s, p) {
    for (const l of [s.guards, s.bosses]) for (const o of l) {
      if (o.hp <= 0 || !(o.wind > 0) || o.wind > N.late || (o.mode !== 'attack' && o.mode !== 'strike') || hypot(o.x - p.x, o.y - p.y) > (o.move === 'shot' || o.move === 'stone' ? 700 : 150)) continue;
      if (o.group === 'guard' && o.move !== 'shot' && o.move !== 'stone') { o.mode = 'chase'; o.wind = 0; o.stagger = o.open = N.open; o.wear = 0; } p.safe = max(p.safe, 0.4); p.stamina = min(100, p.stamina + WW.knack(s, 'wind', C.instincts.wind.breath, 20)); p.combo = 2; p.comboT = 1; p.last = o.id; emit(s, 'perfect', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id });
    }
  }

  // ---- The jaws ------------------------------------------------------------------
  /* The bite has him. Somebody who cannot fight back is chomped to death; a guard who can is held. */
  function jaws(s, p, a, M, o) {
    const g = o.group === 'guard', un = blind(o), easy = o.group === 'person' || o.group === 'animal' || g && (o.mode === 'down' || o.stagger > N.reel || o.open > 0 || un || o.hp <= o.max * N.weak); p.last = o.id; a.id = o.id;
    if (o.group === 'boss') { harm(s, o, M.dmg * harder(p), { down: true, heavy: true }, M.fury); return; }
    if (easy) {
      a.chomp = true; a.beat = 'clamp'; a.at = a.t; a.end = a.t + (o.group === 'animal' ? N.snack : N.chomp); a.was = un ? o.mode : ''; a.left = o.hp; a.full = o.max || o.hp; a.more = a.asked = 0; a.whip = null; a.fight = WW.wary ? WW.wary.fights(s, o) : 0; a.grip = 1; p.jaws = o.id; grip(o);
      emit(s, 'chomp', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, beat: 'clamp' }); if (o.group === 'person') noise(s, o.x, o.y, 300, 'scream', o.id); else if (g && !un) noise(s, o.x, o.y, 380, 'fight', 'player'); return;
    }
    harm(s, o, M.dmg * harder(p), { down: true, heavy: true }, M.fury); if (o.hp > 0) { grip(o); o.stagger = 0.3; o.open = 0; p.hold = { id: o.id, t: 0, bit: 1 }; emit(s, 'grabbed', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, who: o.group, quiet: false }); }
  }
  function grip(o) { o.held = 1; o.bitten = 1; o.mode = 'down'; o.t = 0; o.path = null; o.up = null; o.air = null; o.kx = o.ky = 0; o.stagger = 2; o.wind = 0; o.door = null; o.speed = 0; }
  /* Drawn to the jaws (or anywhere else by his side) quickly but never at a jump, and never into a wall. */
  function bring(p, o, ahead, side, z, v = N.top) {
    const c = cos(p.heading), n = sin(p.heading), x = p.x + c * ahead - n * side, y = p.y + n * ahead + c * side, d = hypot(x - o.x, y - o.y), k = min(1, (v * DT) / (d || 1)), q = geo.push(o.x + (x - o.x) * k, o.y + (y - o.y) * k, o.r, o.z || 0, 40), dx = q.x - o.x, dy = q.y - o.y, f = min(1, (N.top * DT) / (hypot(dx, dy) || 1));
    o.x += dx * f; o.y += dy * f; o.z = (o.z || 0) + clamp(z - (o.z || 0), -v * DT, v * DT);
  }
  /* Room this far ahead for somebody to lie, with ground under all of him. */
  function room(p, far, r) { const c = cos(p.heading), n = sin(p.heading), e = far + r; return geo.clear(p.x + c * far, p.y + n * far, r, p.z, 40) && abs(geo.floorAt(p.x + c * e, p.y + n * e, p.z) - p.z) < geo.STEP; }
  function chomping(s, inp, press) {
    const p = s.player, a = p.attack, o = byId(s, a.id); a.t += DT; if (press) a.fed = 1; a.asked = inp.use ? a.asked + DT : 0; if (!o || o.hp <= 0 || !o.held) { unjaw(s); p.attack = null; return; }
    if (a.fight && a.beat !== 'rip' && WW.wary.wrest(s, a, inp)) { unjaw(s); p.attack = null; p.buffer = 0; WW.wary.loose(s, o, true); return; } // he saw it coming, and nobody bit down
    ease(p, 0, 0); o.t = 0; o.stagger = 2; o.kx = o.ky = 0; o.speed = 0; o.aware = 0; o.heading = wrap(p.heading - PI / 2); /* across the jaws */
    if (a.beat === 'rip') { const out = min(N.room, (a.out || 0) + N.room * 4 * DT); if (room(p, p.r + 6 + out, o.r + 26)) a.out = out; } // ripped open he falls in front of him, not between his paws
    bring(p, o, p.r + 6 + (a.out || 0), 0, p.z + (o.group === 'animal' ? 16 : 22));
    const k = (a.t - a.at) / (a.end - a.at), say = (beat) => { a.beat = beat; emit(s, 'chomp', { x: o.x, y: o.y, z: o.z + 20, id: o.id, beat }); }; if (a.beat === 'clamp') { const [from, to] = o.group === 'animal' ? N.small : [N.shaken, N.rip]; if (k >= from) { a.rips = to; say('shake'); shaking(p, a, inp, (to - from) * (a.end - a.at)); } }
    if (a.beat === 'shake') { if (whipping(s, inp, p, a, o)) return; a.whip = null; a.torn = a.t; say('rip'); }
    if (a.t < a.end) return;
    const quiet = a.was; o.spent = 0; unjaw(s); o.stagger = 0; o.mode = quiet || 'down'; p.attack = null; harm(s, o, 9999, { fall: true, how: 'bite' }, MOVES.bite.fury); o.kx = o.ky = 0;
    if (!p.ground || o.air || !(inp.use || a.fed && WW.knack(s, 'back', 0, 1))) return; if (inp.use && a.asked >= N.tap && !apart(o)) seize(s, o); else { stoop(s, o); if (!inp.use) deciding(s, inp); } // E pressed meanwhile: he eats, or drags him off at once
  }
  /* Which way he is pushed across his body: -1 left, 1 right, 0 neither. */
  const across = (p, inp) => { const v = inp.y * cos(p.heading) - inp.x * sin(p.heading); return abs(v) > 0.35 ? sign(v) : 0; };
  /* The shaking begins: as many heavy throws as fit into it, at least two, the first to the side he is pushed to. */
  function shaking(p, a, inp, secs) { a.per = secs / max(2, Math.round(secs / N.whip)); a.whip = { side: across(p, inp) || (a.id % 2 ? 1 : -1), n: 0, t: 0 }; a.lash = 0; }
  /* Whip after whip, each to the other side. Pushing to a side hurries the body over there, throws it harder that way and turns him slowly. A whip is always carried through; false when the last one is. */
  function whipping(s, inp, p, a, o) {
    const w = a.whip, to = across(p, inp), rip = a.at + a.rips * (a.end - a.at), late = a.t - rip; w.t = min(1, w.t + (DT / a.per) * (to && to !== w.side ? 1.5 : 1)); p.heading = wrap(p.heading + to * 1.3 * DT);
    if (!a.lash && w.t >= N.lands) { a.lash = 1; lash(s, p, a, o, w, to === w.side); } if (late > 0) { a.at += late; a.end += late; a.more += late; } // the clock of the chomp waits while the whips go on
    if (w.t < 1) return true; if (a.t >= rip - a.per * 0.5 && !((inp.bite || inp.claw) && a.more + a.per <= N.more + 0.05)) return false;
    if (a.more > 0) p.learnt.shake = 9; w.side = -w.side; w.n++; w.t = 0; a.lash = 0; return true;
  }
  /* The body comes across: it costs him life, everybody near hears it, and whoever stands on that side goes down. While he hangs in the jaws he is never quite dead; dropped now, he may be. */
  function lash(s, p, a, o, w, hard) {
    const c = cos(p.heading), n = sin(p.heading), f = p.r + 10, e = 26 * w.side, x = p.x + c * f - n * e, y = p.y + n * f + c * e, man = o.group === 'person';
    if (a.left !== undefined) { a.left -= (2.5 + a.full * 0.08) * (hard ? 1.6 : 1) * (!a.per ? 1 : o.group === 'animal' ? (a.more > 0 ? 1.3 : 1) : a.per / 0.19) /* fewer throws, each worth more: the harm of a chomp and of holding on stays what it was; small prey has two, as it had */; if (a.left <= 0) o.spent = 1; o.hp = max(1, min(o.hp, a.left)); } o.hurt = 0.25; emit(s, 'whip', { x, y, z: p.z + 26, id: o.id, side: w.side, hard });
    if (man) { noise(s, o.x, o.y, 420, 'scream', o.id); if (!(w.n & 1) && !o.spent) emit(s, 'scream', { x: o.x, y: o.y, z: o.z + 20, id: o.id }); } else if (!a.was) noise(s, o.x, o.y, o.group === 'guard' ? 380 : 160, 'fight', 'player');
    for (const v of WW.around(s, x, y, 24, (v) => v !== o && v.group !== 'animal' && v.mode !== 'down' && !v.held && !v.air && abs((v.z || 0) - p.z) < 50 && clear(p, v))) { WW.hurt(s, v, 9, { down: true, heavy: v.group !== 'person' }); if (v.group !== 'boss') { v.kx = (c * 0.5 - n * w.side) * 280; v.ky = (n * 0.5 + c * w.side) * 280; } emit(s, 'crash', { x: v.x, y: v.y, z: (v.z || 0) + 30 }); }
  }
  /* Let go of whoever the jaws had in a chomp: he drops, dazed, or dead when the shaking has used him up. */
  function unjaw(s) { const p = s.player, o = byId(s, p.jaws); p.jaws = 0; if (!o) return; o.held = 0; o.bitten = 0; o.t = 0; if (o.hp > 0) o.stagger = 0.8; const z = geo.floorAt(o.x, o.y, o.z); if (p.z - z > N.deep) o.air = { vx: 0, vy: 0, vz: 0, from: o.z, own: 0 }; /* over an edge he falls */ else o.z = z; if (o.spent) { o.spent = 0; if (o.hp > 0) { harm(s, o, 9999, { fall: true, how: 'bite' }, MOVES.bite.fury); o.kx = o.ky = 0; } } }

  // ---- Holding and throwing -----------------------------------------------------
  function take(s, o) { const p = s.player, un = blind(o); p.hold = { id: o.id, t: 0, along: 1 }; if (WW.wary && WW.wary.saw(s, o)) p.hold.arms = WW.knack(s, 'jaws', C.instincts.jaws.held, 1) * WW.wary.W.arms[p.might] / (WW.wary.stout(o) ? WW.wary.W.stout : 1); p.attack = null; stopCharge(p); o.held = 1; o.mode = 'down'; o.t = 0; o.path = null; o.up = null; o.kx = o.ky = 0; o.stagger = 0.3; o.door = null; emit(s, 'grabbed', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, who: o.group, quiet: un }); if (o.group === 'person') noise(s, o.x, o.y, 240, 'scream', o.id); else if (!un) noise(s, o.x, o.y, 380, 'fight', 'player'); }
  function release(s) { const p = s.player; letgo(s); if (!p.hold) return; if (p.pin) unpin(s, p.stun > 0 ? 'torn' : 'let'); const o = byId(s, p.hold.id); p.hold = null; if (!o) return; o.held = 0; o.bitten = 0; o.t = 0; if (o.hp > 0) { o.stagger = 0.8; if (!(p.stun > 0) && WW.wary && WW.wary.sound(o)) o.freed = 1; } o.air = { vx: 0, vy: 0, vz: 0, from: o.z, own: 0 }; }
  /* Somebody held and not bitten (p.pin, {id, t}): standing still he presses them to the ground under his paws, where nobody kicks himself free. As soon as he goes on he takes them up again. */
  function press1(s, inp, p, h, o) {
    const can = !h.bit && o.group === 'person' && p.ground && p.state === 'free' && !p.attack; h.still = can && hypot(inp.x || 0, inp.y || 0) < 0.2 && p.speed < N.still ? (h.still || 0) + DT : 0;
    if (p.pin) { p.pin.t += DT; if (!h.still) unpin(s, 'lift'); } else if (h.still > N.press && room(p, p.r + 6, o.r + 8)) { p.pin = { id: o.id, t: 0 }; emit(s, 'pin', { x: o.x, y: o.y, z: o.z || 0, id: o.id }); }
  }
  /* how: let, bite, torn (he got away), or lift: he still has them, and goes on. */
  function unpin(s, how) { const p = s.player, id = p.pin.id, o = byId(s, id) || p; p.pin = null; emit(s, 'unpin', { x: o.x, y: o.y, z: o.z || 0, id, how }); }
  function carry(s, inp, press) {
    const p = s.player, h = p.hold, o = byId(s, h.id); h.t += DT; if (!inp.use) h.along = 0; if (!o || o.hp <= 0 || !o.held) { release(s); return; } /* shaken to death he drops out of the jaws */ if (p.form !== 'wolf' || p.state === 'change' || p.state === 'dodge' || p.stun > 0 || inp.drop && p.ground || (o.group === 'guard' && h.t > N.hold * WW.knack(s, 'jaws', C.instincts.jaws.held, 1))) { release(s); return; }
    if (h.along && !h.bit && o.group === 'person' && h.t > WW.wary.D.pull && p.ground && p.state === 'free' && !p.attack && !(p.buffer > 0) && hypot(inp.x || 0, inp.y || 0) > 0.2 && p.z - geo.floorAt(o.x, o.y, max(p.z, o.z || 0) + 4) < N.deep) { along1(s, p, h, o); return; } // E still held as he goes on: they come along
    press1(s, inp, p, h, o); if (o.group === 'person' && !h.bit) { if (p.pin) { h.will = min(1, (h.will === undefined ? 1 : h.will) + WW.wary.D.yields * DT); if (h.arms) h.kicks = min(h.kicks || 0, h.arms * (1 - h.will)); } if (h.t > 0.7) WW.wary.begs(s, o, 'held'); } if (h.arms && !p.pin && (h.kicks = (h.kicks || 0) + DT) > h.arms && !p.attack) { release(s); o.air = null; WW.wary.loose(s, o); return; }
    const f = p.r + 9;
    if (p.pin) bring(p, o, p.r + 6, 0, p.z, h.eased && h.t < 0.6 ? 260 : N.top); else bring(p, o, h.bit ? p.r + 6 : f, h.bit ? 0 : 34, p.z + (p.low > 0.5 ? 26 : 44), h.bit ? N.top : min(N.top, N.draw[0] + h.t * N.draw[1])); { const to = wrap(p.heading - PI / 2 - o.heading); o.heading = wrap(o.heading + (h.eased && h.t < 0.6 ? clamp(to, -9 * DT, 9 * DT) : to)); } o.mode = 'down'; o.t = 0; o.speed = 0; o.stagger = 0.3; o.aware = 0; o.kx = o.ky = 0;
    const a = p.attack; if (a) {
      if (a.k !== 'shake') { attacking(s, inp); return; } a.t += DT; along(p, 0); const u = min(1.999, (2 * a.t) / a.end), n = u | 0, w = a.whip || (a.whip = { side: a.id % 2 ? 1 : -1, n: 0, t: 0 }); if (n > w.n) { w.n = n; w.side = -w.side; } w.t = u - n; if (w.t >= N.lands && (a.lash || 0) <= n) { a.lash = n + 1; lash(s, p, a, o, w, false); } // once to each side
      if (a.t >= a.wind && a.t <= a.over && !a.hit) { a.hit = true; harm(s, o, MOVES.shake.dmg * harder(p), { heavy: true }); o.kx = o.ky = 0; emit(s, 'shake', { x: o.x, y: o.y, z: o.z, id: o.id }); } if (a.t >= a.end) p.attack = null; return; }
    if (p.buffer > 0) {
      if (p.state !== 'free') { release(s); return; } const m = hypot(inp.x, inp.y) > 0.2, g = m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim; p.buffer = 0;
      if (h.bit && !m) { start(s, 'shake', { id: o.id }); return; }
      if (p.pin) unpin(s, 'let'); p.hold = null; p.heading = g; o.held = 0; o.bitten = 0; const to = atan2(p.y + sin(g) * 200 - o.y, p.x + cos(g) * 200 - o.x); // he flies from where he is, across the line you aimed along
      o.air = { vx: cos(to) * N.throwV, vy: sin(to) * N.throwV, vz: N.throwUp, from: p.z, own: 1 }; start(s, 'throw', { hit: true, id: o.id }); emit(s, 'throw', { x: o.x, y: o.y, z: o.z, id: o.id, who: o.group, by: 'player' }); return;
    }
    if (press && h.t > 0.2 && p.ground) { const z = geo.floorAt(o.x, o.y, max(p.z, o.z || 0) + 4); /* on a slope what he holds may lie higher than his own feet */ if (p.z - z > N.deep) { release(s); return; } if (o.un) o.ripe = 1; if (p.pin) unpin(s, 'bite'); p.hold = null; o.held = 0; o.bitten = 0; o.z = z; stoop(s, o); }
  }

  // ---- Whoever lies there: eaten, or dragged off by the leg ------------------------
  const apart = (o) => o.group === 'boss' || o.kind === 'horse' || (o.group === 'animal' && o.r < 8); // too heavy to drag, or only a mouthful
  /* The nearest who lies within reach, dead or alive. */
  function lying(s) {
    const p = s.player, far = (o) => hypot(o.x - p.x, o.y - p.y) - o.r, f = fallen(s), near = N.lies; let b = food(s); if (f && (!b || b.done || far(f) < far(b))) b = f;
    for (const o of s.people) if (o.hp > 0 && (o.mode === 'down' && (o.maim || !his(s, o)) || o.mode === 'crawl') && !o.held && !o.air && abs(o.x - p.x) < 90 && abs(o.y - p.y) < 90 && abs((o.z || 0) - p.z) < 50 && far(o) < near && (!b || b.done || far(o) < far(b))) b = o; return b;
  }
  /* E pressed: he is on him at once, so that a tap feels like one. Letting go soon means eat; whoever still holds it wants to drag him. */
  function stoop(s, o) {
    const p = s.player; stopCharge(p); p.brew = p.ask = 0; p.pick = { id: o.id, t: 0 }; if (o.hp <= 0) { bite(s, o); return; }
    p.attack = null; p.eat = { id: o.id, t: 0, total: C.eat.time }; p.heading = atan2(o.y - p.y, o.x - p.x); o.t = 0; o.stagger = max(o.stagger || 0, 0.5); // he still lives, and is only killed when it is a meal
  }
  function deciding(s, inp) {
    const p = s.player, k = p.pick, o = byId(s, k.id), e = p.eat; k.t += DT; if (!o || !e || e.id !== k.id) { p.pick = null; return; }
    if (inp.use && k.t < N.tap - 1e-9) { const d = hypot(o.x - p.x, o.y - p.y); if (d < p.r + 9 + N.room && d < hypot(o.x - p.px, o.y - p.py)) { p.x = p.px; p.y = p.py; } return; } // till it is clear he only leans over him: to take a leg he needs him in front, not between his paws
    p.pick = null; if (inp.use && !apart(o)) { p.eat = null; seize(s, o); return; } p.learnt.eat = 1; if (o.hp > 0) { bite(s, o); if (p.eat) p.eat.t += e.t; }
  }
  /* By the ankle. p.drag is { id, t, back, v }, of which body.js keeps back and v: he begins backwards, with his face to him. And for this file: rope, how long it is from the grip to his middle; tight, how far he hangs behind that; off, the way of the jaws to him; bend, corners the grip went round; gone, how far he has come. */
  function seize(s, o) {
    const p = s.player; stopCharge(p); p.eat = p.attack = p.pick = null; p.brew = p.ask = p.buffer = 0; if (p.tuck && p.tuck.id === o.id) p.tuck = null;
    Object.assign(o, { held: 1, dragged: 1, bitten: 0, path: null, up: null, air: null, door: null, kx: 0, ky: 0, wind: 0, speed: 0, stash: 0, sunk: 0, z: o.z || 0, grip: { x: 0, y: 0, z: 0 } }); if (o.hp > 0) { o.mode = 'down'; o.t = 0; }
    const d = (p.drag = { id: o.id, t: 0, back: 1, v: 0, rope: 0, tight: 0, off: clamp(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading), -N.turned, N.turned), bend: [], at: null, gone: 0, mark: 0, n: 0, cry: 0.15, fall: 0, air: 0 }); reach(p, d, o); d.rope = max(leg(o), hypot(o.x - o.grip.x, o.y - o.grip.y)); emit(s, 'drag', { x: o.x, y: o.y, z: o.z, id: o.id, who: o.group });
  }
  /* From the scruff to the leg: E is still held, and he goes. What is left of his hold goes with them. */
  function along1(s, p, h, o) {
    if (p.pin) unpin(s, 'lift'); p.learnt.along = (p.learnt.along || 0) + 1; const will = h.will === undefined ? 1 : h.will; p.hold = null; seize(s, o); Object.assign(p.drag, { shook: h.shook || 0,will: h.arms ? min(will, 1 - (h.kicks || 0) / h.arms) : will, arms: h.arms || 0 });
  }
  /* And back: he stops, or lets go of the leg, and stands over them. From here on it is as if he had just taken hold of them: still, he presses them down. */
  function stands(s, p, d, o, inp) {
    const will = d.will === undefined ? 1 : d.will; p.drag = null; o.dragged = 0; o.grip = null; o.held = 1; o.z = max(o.z || 0, geo.floorAt(o.x, o.y, o.z || 0)); p.hold = { id: o.id, t: 0, along: inp.use ? 1 : 0, eased: 1, will, shook: d.shook || 0,still: d.still || 0 };
    if (d.arms) { p.hold.arms = d.arms; p.hold.kicks = d.arms * (1 - will); } emit(s, 'letgo', { x: o.x, y: o.y, z: o.z, id: o.id, kept: 1 });
  }
  const leg = (o) => (o.group === 'animal' ? o.r * 1.6 + 8 : N.leg);
  /* Where the jaws hold the ankle: in front, to the side, or back past the shoulder, never through a wall. */
  function reach(p, d, o) {
    const b = d.bend[0] || o, g = o.grip; let to = wrap(atan2(b.y - p.y, b.x - p.x) - p.heading); if (abs(to) > N.turned && to * d.off < 0) to = -to; if (hypot(b.x - p.x, b.y - p.y) > 6) d.off += clamp(clamp(to, -N.turned, N.turned) - d.off, -9 * DT, 9 * DT);
    const a = p.heading + d.off + (d.jerk > 0 ? sin(d.jerk * 30) * 0.5 : 0), r = p.r + 9; g.x = p.x + cos(a) * r; g.y = p.y + sin(a) * r; g.z = p.z + 13; if (!geo.sees(p.x, p.y, p.z + 24, g.x, g.y, p.z + 24)) { g.x = p.x + cos(a) * (p.r - 2); g.y = p.y + sin(a) * (p.r - 2); }
  }
  /* Pulling him along. The living pull against it and cry out, and one that is stuck somewhere holds the wolf back. */
  function dragging(s, inp) {
    const p = s.player, d = p.drag, o = byId(s, d.id); if (!o || !o.dragged || o.mode === 'gone') { p.drag = null; return; } const live = o.hp > 0, g = o.group === 'guard', Y = WW.wary, own = live && Y && Y.sound(o); d.t += DT; if (d.jerk > 0) d.jerk -= DT; d.air = p.ground ? 0 : d.air + DT; d.up = p.ground && o.z - p.z > N.high ? (d.up || 0) + DT : 0; // he came down, the body still lies up on the edge
    if (d.borne || p.jumpT > 0 && p.ground && !d.sling && inp.use && light(o)) { bearing(s, inp, p, d, o); return; }
    const made = p.state !== 'free' || d.air > N.over || d.up > N.over || p.form !== 'wolf' || p.stun > 0; if (d.sling && !made) { slinging(s, p, d, o); return; }
    if (own && !made && p.buffer > 0) { p.buffer = 0; if (!(d.jerk > 0)) Y.tame(s, d, o, p.want === 'bite'); } // a click shakes them, a right click is a blow
    if (own && !made && p.ground && abs(o.z - p.z) < 30 && d.tight < 30 && room(p, p.r + 6, o.r + 8)) { d.still = inp.use && d.t > N.press && hypot(inp.x || 0, inp.y || 0) < 0.2 && p.speed < N.still ? (d.still || 0) + DT : 0; if (!inp.use || d.still > N.press) { stands(s, p, d, o, inp); return; } }
    if (own && !made && Y.pull(s, d, o)) { letgo(s, false); o.stagger = 0; if (o.mark) { o.mode = 'walk'; o.act = 'run'; emit(s, 'loose', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id }); p.stun = max(p.stun || 0, Y.W.dazed); } else Y.loose(s, o); return; }
    if (made || !inp.use || p.buffer > 0 || d.tight > 45 || (live && g && d.t > N.loose * WW.knack(s, 'jaws', C.instincts.jaws.held, 1))) { if (made || inp.use || !sling(p, d, o)) letgo(s, !made && !inp.use); return; } if (d.t > 0.8) p.learnt.drag = 1;
    const b = d.bend[0] || o, off = p.vx * (b.x - p.x) + p.vy * (b.y - p.y) < 0; slow(p, F.drag * (g ? 0.88 : 1) * (!live ? 1 : g || !Y || d.calm > 0 ? 0.82 + 0.18 * sin(d.t * 8.5) : Y.D.pace[0] + Y.D.pace[1] * sin(d.t * 8.5)) * (off ? clamp(1.5 - d.tight / 10, 0, 1) : 1));
    reach(p, d, o); trail(p, d, o); o.kx = o.ky = 0; o.speed = 0;
    if (live) { o.mode = 'down'; o.t = 0; o.stagger = 0.8; o.aware = 0; if ((d.cry -= DT) <= 0) { d.n++; d.cry = 1 + 0.6 * ((d.n * 0.618) % 1); if (d.calm > 0) emit(s, 'sob', { x: o.x, y: o.y, z: o.z + 10, id: o.id }); else { noise(s, o.x, o.y, g ? 380 : Y ? Y.carries(s, o, Y.D.cry) : 460, g ? 'fight' : 'scream', g ? 'player' : o.id); emit(s, d.n % 3 ? 'scream' : 'plea', { x: o.x, y: o.y, z: o.z + 10, id: o.id }); } } }
    if (d.gone > d.mark) { d.n++; d.mark = d.gone + N.mark * (0.7 + 0.6 * ((d.n * 0.618) % 1)); s.stains.push({ x: o.x, y: o.y, z: o.z, r: 4 + (d.n % 3), t: 30, a: 0.35 }); } // a small faint mark now and then
  }
  /* Up with him. Space with somebody by the leg: from then on (d.borne) the wolf leaps, climbs and pulls himself over an edge as ever, only slower on the wall and not as high (body.js), and the body hangs from his jaws, swings out from the wall and is pulled up over the edge behind him.
   * As soon as he stands and has him up beside him he goes on dragging. Whoever lets go of E on the way lets him fall. */
  const light = (o) => o.r <= 16 && !(o.group === 'guard' && o.hp > 0);
  function bearing(s, inp, p, d, o) {
    if (!d.borne) { d.borne = 1; d.stood = 0; d.fall = 0; d.side = d.off < 0 ? -1 : 1; d.bend = []; d.at = null; emit(s, 'heave', { x: o.x, y: o.y, z: o.z, id: o.id }); }
    if (!inp.use || p.buffer > 0 || p.stun > 0 || p.form !== 'wolf' || p.state === 'dodge' || p.state === 'change') { letgo(s, false); return; }
    const g = o.grip, c = p.state !== 'free' && (p.climb || p.grab), top = p.state === 'free' && p.ground, under = geo.floorAt(o.x, o.y, max(o.z || 0, p.z)) > p.z - 30; reach(p, d, o); if (c) { g.x = p.x + c.nx * 9 - c.ny * N.flank * d.side; g.y = p.y + c.ny * 9 + c.nx * N.flank * d.side; g.z = p.z + N.jaw; } else if (!p.ground) g.z = p.z + 24;
    d.rope = top && !under ? max(8, d.rope - 90 * DT) : max(leg(o), d.rope - 160 * DT); d.fall += G * DT; if (!top) { const w = hypot(g.x - o.x, g.y - o.y), k = min(7 * DT, 3 / (w || 1)), q = geo.push(o.x + (g.x - o.x) * k, o.y + (g.y - o.y) * k, o.r, o.z || 0, 24); o.x = q.x; o.y = q.y; } /* it swings in under his jaws */ let z = (o.z || 0) - d.fall * DT; const dx = o.x - g.x, dy = o.y - g.y, dz = z + 8 - g.z, l = hypot(dx, dy, dz) || 1;
    if (l > d.rope) { const k = min(l - d.rope, N.top * DT) / l, q = geo.push(o.x - dx * k, o.y - dy * k, o.r, z, 24); o.x = q.x; o.y = q.y; if (dz < 0) { z -= dz * k; d.fall = 0; } if (hypot(o.x - g.x, o.y - g.y, z + 8 - g.z) > d.rope + 1 && z < g.z) z = min(g.z, max(z, (o.z || 0) + N.lift * DT)); } // the wall is in the way: up along it
    const f = geo.floorAt(o.x, o.y, max(z, o.z || 0)); if (z < f) { z = max(z, min(f, (o.z || 0) + 240 * DT)); d.fall = 0; } o.z = z; o.kx = o.ky = o.speed = 0; if (o.hp > 0) { o.mode = 'down'; o.t = 0; o.stagger = 0.8; } if (hypot(o.x - g.x, o.y - g.y) > 8) o.heading = wrap(o.heading + clamp(wrap(atan2(o.y - g.y, o.x - g.x) - o.heading), -9 * DT, 9 * DT));
    d.stood = top && !(p.charge > 0) && !(p.jumpT > 0) && under && o.z - f < 3 && abs(o.z - p.z) < 50 ? d.stood + DT : 0; if (d.stood < N.hoist) return; d.borne = d.air = d.up = d.fall = 0; d.rope = max(leg(o), hypot(o.x - g.x, o.y - g.y)); d.at = null; if (p.z - geo.world.ground(p.x, p.y) > 80) p.learnt.bear = 1;
  }
  /* He trails behind the grip like something on a rope as long as his leg. When a corner comes between them he goes round it the way the grip went. */
  function trail(p, d, o) {
    const g = o.grip, B = d.bend, open = (a, za, b, zb) => geo.sees(a.x, a.y, za + 20, b.x, b.y, zb + 20), end = B[B.length - 1] || o, x0 = o.x, y0 = o.y; if (d.at && B.length < 24 && hypot(d.at.x - end.x, d.at.y - end.y) > 2 && !open(end, B.length ? p.z : o.z, g, p.z)) B.push(d.at);
    while (B.length && (hypot(B[0].x - o.x, B[0].y - o.y) < 5 || open(o, o.z, B[1] || g, p.z))) B.shift(); d.at = { x: g.x, y: g.y };
    const n = B[0] || (d.up > 0.3 ? p : g), long = hypot(n.x - o.x, n.y - o.y); let rest = 0; for (let i = 0; i < B.length; i++) { const q = B[i + 1] || g; rest += hypot(q.x - B[i].x, q.y - B[i].y); } d.rope = max(leg(o), d.rope - 160 * DT); const over = max(0, o.z - p.z - geo.STEP), k = clamp(long + rest + over - d.rope, 0, min(long, N.haul * DT)); // once the wolf is over an edge his weight pulls the other one after him
    if (k > 0) { const q = geo.push(o.x + ((n.x - o.x) / long) * k, o.y + ((n.y - o.y) / long) * k, o.r, o.z, 24), dx = q.x - o.x, dy = q.y - o.y, f = min(1, (N.top * DT) / (hypot(dx, dy) || 1)); o.x += dx * f; o.y += dy * f; } d.tight = max(0, hypot(n.x - o.x, n.y - o.y) + rest - d.rope); d.gone += hypot(o.x - x0, o.y - y0);
    const z = geo.floorAt(o.x, o.y, o.z), a = atan2(o.y - g.y, o.x - g.x); if (o.z > z + 1) { d.fall += G * DT; o.z = max(z, o.z - d.fall * DT); } else { d.fall = 0; o.z = min(z, o.z + 240 * DT); } if (hypot(o.x - g.x, o.y - g.y) > 8) o.heading = wrap(o.heading + clamp(wrap(a - o.heading), -9 * DT, 9 * DT)); // his head away from the wolf
  }
  /* own: he opened his jaws by himself, and was not made to. */
  function letgo(s, own) {
    const p = s.player, d = p.drag; if (!d) return; p.drag = null; const o = byId(s, d.id); if (!o) return; o.held = o.dragged = 0; o.grip = null; if (o.hp > 0) { o.mode = 'down'; o.t = 0; o.stagger = 0.9; } const q = own && !d.sling && within(p, o), h = own ? (d.sling ? d.sling.h : q && q.h) : o.hp <= 0 && cover(o, 0); emit(s, 'letgo', { x: o.x, y: o.y, z: o.z, id: o.id, hidden: !!h }); if (h) hide(s, o, h); else if ((o.z || 0) > geo.floorAt(o.x, o.y, o.z || 0) + 1) o.air = { vx: 0, vy: 0, vz: -d.fall, from: o.z, own: 0 }; // over an edge he falls the rest of the way
  }
  /* The hiding place a dead man ends up in if he lets go of him now, and how far round (way) he swings him to it, on whichever side there is room; way 0: he only slides in.
   * It counts from the wolf as well: backing into the hay, he stands between it and the body, and keeps him away from it. */
  function within(p, o) {
    const h = o.hp <= 0 && cover(o, N.beside, p); if (!h) return null; const a = atan2(o.y - p.y, o.x - p.x), r = hypot(o.x - p.x, o.y - p.y), to = hypot(h.x - p.x, h.y - p.y), gap = hypot(h.x - o.x, h.y - o.y); let way = wrap(atan2(h.y - p.y, h.x - p.x) - a); if (gap < h.r * 0.6 || to < 40 || abs(way) < 0.5) return { h, a, r, way: 0 };
    const open = (w) => [0.3, 0.6, 1].every((k) => geo.sees(p.x, p.y, p.z + 75, p.x + cos(a + w * k) * (r + o.r), p.y + sin(a + w * k) * (r + o.r), p.z + 75)); if (!open(way)) { way -= 2 * PI * sign(way); if (abs(way) > 4.4 || !open(way)) { if (gap > h.r + N.beside) return null; way = 0; } } return { h, a, r, way };
  }
  /* Before he opens his jaws he swings round towards the hiding place with him. */
  function sling(p, d, o) { const q = within(p, o); if (!q || !q.way) return false; const { h, a, r, way } = q; d.sling = { t: 0, secs: clamp((abs(way) * r) / N.sling, 0.15, 0.6), a, way, r, z: o.z, h: { x: h.x, y: h.y, r: h.r, kind: h.kind } }; return true; }
  function slinging(s, p, d, o) {
    const k = d.sling, g = o.grip; k.t = min(1, k.t + DT / k.secs); const u = k.t * k.t * (2 - k.t), a = k.a + k.way * u; o.x = p.x + cos(a) * k.r; o.y = p.y + sin(a) * k.r; o.z = k.z + 26 * u; p.heading = wrap(p.heading + clamp(wrap(a - p.heading), -14 * DT, 14 * DT)); slow(p, 20); reach(p, d, o); o.heading = atan2(o.y - g.y, o.x - g.x); if (k.t === 1) { letgo(s, true); start(s, 'throw', { hit: true, id: o.id }); }
  }
  /* The nearest place where nobody looks, no further from him than this; with p also one the wolf himself is up against. A hay cart is none: it drives away. */
  function cover(o, more, p) {
    const wide = more + (p ? 120 : 0); let b = null, bd = more; for (const h of geo.world.hides) { if (h.cart || h.kind === 'crown' || abs(h.x - o.x) > h.r + wide || abs(h.y - o.y) > h.r + wide) continue; const d = min(hypot(h.x - o.x, h.y - o.y) - h.r, p ? hypot(h.x - p.x, h.y - p.y) - h.r - p.r - N.touch + more : 1e9), z = geo.world.ground(h.x, h.y); if (d < bd && abs((o.z || 0) - z) < 60 && geo.sees(o.x, o.y, z + 75, h.x, h.y, z + 75)) { bd = d; b = h; } } return b;
  }
  /* He flies or slides the last bit, right in, and nobody will find him. Hay is thick, a cellar is deep and a cart has sides: once he lies in one of them (sunk) nothing of him is to be seen. */
  function hide(s, o, h) {
    const p = s.player, d = hypot(h.x - o.x, h.y - o.y) || 1, k = max(0, d - h.r * 0.25) / d, x = o.x + (h.x - o.x) * k, y = o.y + (h.y - o.y) * k, z = o.z || 0, deep = /^(hay|hatch|cart)$/.test(h.kind); o.stash = 1; p.tuck = { id: o.id, t: 0, secs: clamp((d * k) / N.sling, 0.12, 0.45), from: [o.x, o.y, z], to: [x, y, deep ? geo.world.ground(x, y) : geo.floorAt(x, y, geo.world.ground(x, y) + 12)], up: h.kind === 'cart' ? 46 : !geo.sees(o.x, o.y, z + 30, h.x, h.y, z + 30) ? 72 /* over the wood or the boards */ : min(14, d * k * 0.2), deep: deep ? 1 : 0 }; if (h.kind === 'hay' && d < h.r * 0.75) o.sunk = 1;
  }
  function tucking(s, k) {
    const p = s.player, o = byId(s, k.id); if (!o || !o.stash) { p.tuck = null; return; } k.t = min(1, k.t + DT / k.secs); const [x, y, z] = k.from, [X, Y, Z] = k.to, t = k.t; o.x = x + (X - x) * t; o.y = y + (Y - y) * t; o.z = z + (Z - z) * t + k.up * 4 * t * (1 - t); if (t === 1) { o.z = Z; if (k.deep) o.sunk = 1; p.tuck = null; }
  }

  // ---- What to press now --------------------------------------------------------
  const tip = (key, text, act) => ({ key, text, act }), TIP = { sink: tip('Hold C', 'Hold C: dive', 'dive'), rise: tip('Let go', 'Let go to come up', 'dive'), lid: tip('', 'Swim out from under it', 'dive'), dodge: tip('Q', 'Q to dodge', 'dodge'), toss: tip('Click', 'Click to throw, E to eat', 'attack'), have: tip('Click', 'Click to throw, E to eat, C to let go', 'attack'), held: tip('Click', 'Click to shake, move to throw', 'attack'), grip: tip('Click', 'Your grip slips: keep biting down', 'attack'), eat: tip('E', 'E to eat', 'use'), chomped: tip('E', 'E to eat them', 'use'), take: tip('E', 'E to grab them', 'use'), shake: tip('Hold Right click', 'Hold the bite: shake them', 'heavy'), drag: tip('Hold E', 'Hold E: drag them', 'drag'), along: tip('Hold E', 'Hold E and go: drag them with you', 'drag'), yank: tip('Click', 'They tear loose: click to shake them', 'attack'), quiet: tip('Stop', 'Few hear them here: stand still and hold them down', 'drag'), let: tip('Let go', 'Let go to drop them', 'drag'), bear: tip('Space', 'Space: up on the roof with them', 'jump'), cover: tip('Let go', 'Let go to hide them', 'drag'), finish: tip('Right click', 'Right click to finish them', 'heavy'), breaks: tip('Right click', 'Right click bites through', 'heavy'), drop: tip('Click', 'Click to drop on them', 'attack'), claw: tip('Click', 'Click to claw', 'attack'), wolf: tip('T', 'T to become the wolf', 'change'), up: tip('Run at a wall', 'Run at a wall to climb away', 'run'),
    charge: [tip('Hold', 'Keep holding', 'attack'), tip('Let go', 'Let go to lunge', 'attack'), tip('Let go', 'Let go to spin', 'attack'), tip('Let go', 'Let go to slam', 'attack')], into: { hay: tip('', 'Hide them in the hay', 'drag'), bush: tip('', 'Hide them in the bushes', 'drag'), reeds: tip('', 'Hide them in the reeds', 'drag'), fern: tip('', 'Hide them in the ferns', 'drag'), hatch: tip('', 'Hide them in the cellar', 'drag'), barrels: tip('', 'Hide them behind the barrels', 'drag'), cart: tip('', 'Hide them in the cart', 'drag'), woodpile: tip('', 'Hide them behind the wood', 'drag'), passage: tip('', 'Hide them behind the boards', 'drag'), midden: tip('', 'Hide them in the midden', 'drag') } };
  /* What there is to say with somebody by the leg: where he could be hidden, and, the first time, how to let go. */
  function dragTip(s, p) {
    if (p.drag.sling || p.drag.borne) return null; const o = byId(s, p.drag.id), dead = o && o.hp <= 0, d = p.drag; if (o && d.will !== undefined && WW.wary.sound(o)) return d.will < 0.5 && !(d.calm > 0) ? TIP.yank : WW.wary.hush(s, o) < 1 ? TIP.quiet : !p.learnt.drag ? TIP.let : null; /* alive: he says when they tear loose, and where nobody hears them */ if (dead && within(p, o)) return TIP.cover; const h = dead && cover(o, 380); return h ? TIP.into[h.kind] || TIP.into.bush : !p.learnt.drag ? TIP.let : !p.learnt.bear && p.drag.t > 2 && o && light(o) ? TIP.bear : null; }
  function teach(s, inp) {
    const p = s.player, wolf = p.form === 'wolf'; s.tip = null; s.mark = 0; if (s.over || p.state === 'change' || p.eat) return; let foe = 0;
    for (const l of [s.guards, s.bosses]) for (const o of l) { if (o.hp <= 0 || abs(o.x - p.x) > 700 || abs(o.y - p.y) > 700) continue; const d = hypot(o.x - p.x, o.y - p.y); if (guardHot(o)) foe++; if (o.wind > 0 && o.wind < 0.6 && (o.mode === 'attack' || o.mode === 'strike') && d < (o.move === 'shot' ? 700 : o.move === 'stone' ? 0 : 150 + o.r) && abs((o.z || 0) - p.z) < (o.move === 'shot' ? 900 : 80)) { s.tip = TIP.dodge; } }
    for (const b of s.bolts || []) if (!b.g && hypot(b.x - p.x, b.y - p.y) < 330 && (p.x - b.x) * b.vx + (p.y - b.y) * b.vy > 0) s.tip = TIP.dodge; if (p.state !== 'free' && p.state !== 'dodge') { if (p.state !== 'climb' && p.state !== 'hang') return; s.tip = null; return; }
    if (p.sub) { s.tip = p.breath > 0.4 ? null : p.over ? TIP.lid : inp.drop ? TIP.rise : null; return; } if (wolf && p.wet && !((p.learnt.dive || 0) > 1) && WW.dive && WW.dive.deep(p)) { s.tip = TIP.sink; return; }
    if (!wolf) { if (!s.tip && foe) s.tip = TIP.wolf; return; } const m = hypot(inp.x, inp.y) > 0.2, t = target(s, p.ground ? p.r + F.reach + 26 : N.air, m ? atan2(inp.y, inp.x) : inp.aim === undefined ? p.heading : inp.aim, p.ground ? N.half : 1.1); s.mark = t ? t.id : 0; if (s.tip) return;
    if (p.charging) { s.tip = TIP.charge[p.level]; return; } if (p.hold) { const o = byId(s, p.hold.id); s.tip = !p.hold.bit ? (o && o.group === 'person' ? (inp.use && !((p.learnt.along || 0) > 2) ? TIP.along : TIP.have) : TIP.toss) : WW.hunger(p) >= N.hungry && o && edible(o) ? TIP.chomped : TIP.held; return; } if (p.drag) { s.tip = dragTip(s, p); return; }
    if (p.attack && p.attack.chomp) { const a = p.attack; if (a.fight && a.beat !== 'rip') { s.tip = TIP.grip; return; } if (!a.told) { a.told = 1; p.learnt.shake++; } s.tip = p.learnt.shake <= 3 && a.beat !== 'rip' ? TIP.shake : TIP.chomped; return; } // one new thing at a time: first the shaking
    if (p.next) { s.tip = tip(p.next.key, p.next.text, 'attack'); return; }
    if (p.ground) { const o = lying(s); if (o && !o.stash && !(o.done && (p.learnt.drag || prey(s)))) { s.tip = o.done || (p.learnt.eat && !p.learnt.drag && !apart(o)) ? TIP.drag : TIP.eat; return; } } if (!p.ground && t && p.z - (t.z || 0) > 60 && t.group === 'guard') { s.tip = TIP.drop; return; }
    if (foe && p.ground && p.hp < WW.maxHp(p) * 0.3) { s.tip = TIP.up; return; } const g = p.ground && prey(s); if (g && g.group === 'guard' && blind(g)) { s.tip = TIP.take; return; }
    if (t && hypot(t.x - p.x, t.y - p.y) < 130 && t.group !== 'animal') s.tip = t.group === 'guard' && edible(t) ? TIP.finish : (t.wear > 0 && t.block > 0) || (t.kind === 'captain' && guardHot(t)) ? TIP.breaks : TIP.claw;
  }
  function init(s) {
    const p = s.player, fields = { attack: null, hold: null, pin: null, buffer: 0, combo: 0, comboT: 0, fury: 0, next: null, known: ['shred'], power: 0, level: 0, charging: 0, aside: 0, lungeT: 0, jumped: 0, way: 1, last: 0, jaws: 0, rear: 0, sprint: 0, hop: null, swipe: 3, brew: 0, idle: 9, drag: null, pick: null, ask: 0, tuck: null, cap: 9999 };
    for (const k in fields) if (p[k] === undefined) p[k] = fields[k]; if (!p.learnt) p.learnt = { eat: 0, drag: 0, shake: 0 }; p.hpWas = p.hp; // learnt: what he has done or been told, so that the hint goes on to the next thing
  }
  WW.moves = { release }; WW.mod.moves = { init, step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
