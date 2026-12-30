/* Being hit, flying through the air, and eating. Everybody's harm goes through WW.hurt or WW.hurtPlayer.
 * What the player does to others is in moves.js. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, round, floor, PI } = Math, F = C.fight, G = C.jump.gravity, { emit, noise, who } = WW.sim;
  /* The numbers of this file. */
  const N = {
    flinch: 0.32, firm: 2, down: 1.9, broken: 1.3, reel: 1, // seconds: stopped by a claw, how long after that no claw stops his blow, knocked down, guard broken, stumbling back
    set: [0.5, 0.52, 0.55, 0.6],      // this close to landing, a claw no longer stops his blow; against a strong wolf they stand firmer
    raise: 0.2, front: 1.15, stay: 0.45, // a guard stops nothing before it has been up and seen this long; how far round it covers him; how long it stays up after a parry
    wide: 1.8, dazed: 1.25,            // how much harder it hits a man whose guard is broken or whose blow you dodged, and one who only stumbles
    tired: 14,                         // how fast the harm that makes him stagger is forgotten, a second
    left: 5,                           // the life a torn townsperson runs on with
    eat: 52, still: 0.25,              // reach of a meal, and the seconds in which a direction still held down does not end it
    pull: 1.1, gives: 0.55,            // a meal goes in pulls: how long one lasts, and the moment in it (0 to 1) at which it gives way
    lie: 24,                           // so many bodies lie about at most
    tear: 50, clamp: 0.45, ripe: 4,    // a healthy man is bitten this hard and tears himself free, this long into a chomp; how long a thrown or broken man may be eaten
    wrench: 0.7, grace: 0.25, back: 0.55, // so long a healthy man who saw you coming can be held, but never less than this from when your jaws are free to do something with him; and how hard he hits as he gets loose, as a share of his blow
    thrown: 34, bowl: 3, land: 20, wall: 32, stout: 2.6, high: 250, // a man thrown: what he does to whoever he hits, how many, what landing and a wall do to him, how much more all of that is for a man in mail, and the fall that kills
  };
  /* How many pulls there are in somebody. Whoever is not in this list (a bird, a squirrel, a rat, a mouse) he swallows whole. */
  const PULLS = { person: 8, guard: 8, boss: 10, deer: 6, cow: 6, horse: 8, boar: 6, hound: 4, dog: 4, fox: 3, hare: 2, cat: 2 }, pulls = (o) => PULLS[o.breed || WW.worth(o)] || 0;
  const all = (s) => [s.guards, s.bosses, s.people, s.animals, s.strays || []], up = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone';
  const byId = (s, id) => { if (!id) return null; for (const g of all(s)) for (const o of g) if (o.id === id) return o; return null; };
  const guardHot = (o) => o.mode === 'chase' || o.mode === 'attack';
  /* He has no idea you are there. */
  const blind = (o) => o.group === 'guard' && !guardHot(o) && o.mode !== 'down' && !(o.stagger > 0) && o.aware < 100 && !(o.see > 0.45);
  /* May he be eaten at once? Nearly dead, never saw you, or just thrown, or his guard broken (o.ripe). Anybody else is bitten and tears himself free. */
  const edible = (o) => { const B = o.group === 'guard' && WW.GUARD ? WW.GUARD[o.kind] : null; return !B || !B.weak || o.hp <= o.max * B.weak || o.ripe > 0 || !!(o.held && o.un); };
  /* On the ground and not yet getting up: E eats him where he lies. */
  const maimed = (o) => o.group === 'person' && o.hp > 0 && o.maim > 0 && (o.mode === 'down' || o.mode === 'crawl') && !o.air && !o.held;
  /* Already running when the first claw reaches him: about every second one keeps his feet. Who that is lies in his number, not in the dice. */
  const fleet = (o, might) => o.group === 'person' && o.mode === 'flee' && ['run', 'hurry', 'fetch'].includes(o.fear) && !o.maim && !o.cut && !o.wild && !o.his && o.hp >= C.people.hp && (o.id * 0.618034) % 1 < (WW.wary ? WW.wary.W.runs[might] : 0.5);
  const helpless = (o) => maimed(o) || o.group === 'guard' && o.hp > 0 && (o.mode === 'down' && o.stagger > 0.25 && !o.air) && edible(o);
  /* Everything alive within r of a point, nearest first. */
  WW.around = function (s, x, y, r, ok) { const l = []; for (const g of all(s)) for (const o of g) { if (!up(o) || abs(o.x - x) > r + 40 || abs(o.y - y) > r + 40) continue; const d = hypot(o.x - x, o.y - y) - o.r; if (d < r && (!ok || ok(o))) l.push([d, o]); } return l.sort((a, b) => a[0] - b[0]).map((q) => q[1]); };

  /* A sprint or a pounce straight onto a bill that stands planted: it throws you back. */
  function impale(s, o) { const B = WW.GUARD[o.kind]; o.block = max(o.block, 0.5); emit(s, 'clang', { x: o.x, y: o.y, z: (o.z || 0) + 50, id: o.id }); emit(s, 'braced', { x: o.x, y: o.y, z: (o.z || 0) + 50, id: o.id }); WW.hurtPlayer(s, B.dmg + 3, o, { push: 300, stun: 0.45 }); }
  const planted = (s, o) => o.act === 'brace' && !(o.set < N.raise) && abs(wrap(atan2(s.player.y - o.y, s.player.x - o.x) - o.heading)) < 0.8;

  // ---- The dead -----------------------------------------------------------------
  /* Whoever dies stays dead: one line in s.dead for each, for the whole night. how: claw, bite, fall, throw or trap. The body lies where he fell until somebody carries it off. */
  const JAWS = ['bite', 'lunge', 'shake'], LEAPS = ['pounce', 'drop', 'slam', 'spin', 'lunge'];
  function die(s, o, how, quiet) {
    o.hp = 0; o.mode = 'dead'; o.t = 0; o.path = null; o.found = o.stash = o.eaten = o.done = 0; emit(s, 'kill', { x: o.x, y: o.y, z: o.z || 0, who: o.group, id: o.id, quiet }); s.stains.push({ x: o.x, y: o.y, z: o.z || 0, r: 12 /* a meal spreads it */, t: s.night.length });
    if (o.group !== 'animal') { s.dead.push(Object.assign(who(o), { who: o.group, x: round(o.x), y: round(o.y), z: round(o.z || 0), how, eaten: 0, t: s.time, found: null, by: null }, o.wild ? { look: o.look } : null)); clear(s); if (!quiet && WW.warn) WW.warn(s, o.x, o.y); }
  }
  /* Too many lie about: the one furthest away goes, first of all one that nobody has found, and nobody near him while there is another. What s.dead says of him stays. */
  function clear(s) {
    const p = s.player, l = [...s.people, ...s.guards].filter((o) => o.hp <= 0 && o.mode === 'dead'); if (l.length <= N.lie) return; const mine = [p.eat, p.drag, p.tuck, p.hold, p.attack].map((q) => q && q.id); let b = null, bd = -1;
    for (const o of l) { if (mine.includes(o.id) || o.air) continue; const k = s.dead.find((q) => q.id === o.id), f = hypot(o.x - p.x, o.y - p.y), d = f + (f < 900 ? 0 : k && k.found !== null ? 1e6 : 2e6); if (d > bd) { bd = d; b = o; } } if (b) b.mode = 'gone';
  }
  /* Somebody has come upon the body o, which may have been dragged since. by: whoever that is. crowd.js and guards.js say so here. */
  WW.foundDead = (s, o, by) => { const l = s.dead.find((q) => q.id === o.id && q.found === null); if (l) { const w = who(by); l.found = s.time; l.by = w.name || w.what; l.x = round(o.x); l.y = round(o.y); l.z = round(o.z || 0); } };

  /* Harm somebody. o: { down: knocked off the feet, heavy: breaks a guard, quiet, raw: exactly n, how: what he died of, if it was not the blow itself } */
  WW.hurt = function (s, t, n, o) {
    let q = o || {}; const p = s.player; if (t.hp <= 0 || t.look === 'child') return; /* no child is ever hurt, whoever strikes */ const g = t.group === 'guard', a = atan2(t.y - p.y, t.x - p.x), B = g && WW.GUARD ? WW.GUARD[t.kind] : null, un = blind(t), k = p.attack ? p.attack.k : '', raw = n; let broke = false, reel = false;
    if (g && k === 'pounce' && planted(s, t)) { impale(s, t); return; }
    if (q.down && k === 'claw' && B && p.might < B.stands && !un && t.mode !== 'down' && !(t.open > 0) && !(t.stagger > 0.2)) q = Object.assign({}, q, { down: false }); // both paws do not yet throw a man in mail off his feet: they only add to what makes him stumble
    if (g) {
      if (!q.raw) { if (un) n *= 3; else if (t.mode === 'down') n *= 1.5; if (t.open > 0) n *= t.dazed > s.time ? N.dazed : N.wide; }
      const ready = guardHot(t) && t.mode !== 'attack' && !(t.open > 0) && !(t.stagger > 0.05) && B && !q.fall, off = abs(wrap(a + PI - t.heading));
      if (ready && (t.block > 0 ? !(t.set < N.raise) : off < N.front && B.block > 0 && WW.rnd(s) < B.block)) { // B.block: some may parry without raising a guard first. The watch never does
        if (off < N.front) {
          if (!q.heavy) { t.block = max(t.block || 0, N.stay); t.parried = 1; t.wear = (t.wear || 0) + B.wear * (o && o.down ? WW.knack(s, 'shield', C.instincts.shield.wear, 1) : 1); t.kx = cos(a) * 90; t.ky = sin(a) * 90; if (t.wear < 100) { t.firm = 1.2; emit(s, 'clang', { x: t.x, y: t.y, z: t.z + 50, id: t.id }); noise(s, t.x, t.y, 420, 'fight', 'player'); return; } n *= 0.5; }
          broke = true; t.wear = 0; t.block = 0; t.open = N.broken; if (!q.heavy) t.ripe = N.ripe; /* worn down by claws he is done for; one bite through his guard only leaves him open */ emit(s, 'broken', { x: t.x, y: t.y, z: t.z + 50, id: t.id });
        } else { reel = true; emit(s, 'flanked', { x: t.x, y: t.y, z: t.z + 50, id: t.id }); } // round his guard: it is no use to him, and he stands open
      }
    }
    if (t.group === 'boss' && t.block > 0 && !q.heavy && !(q.down && WW.knack(s, 'shield', 1, 0)) && abs(wrap(a + PI - t.heading)) < 1.3) { t.block = 0.25; emit(s, 'clang', { x: t.x, y: t.y, z: t.z + 50, id: t.id }); return; } // the knight's guard: go round him, or bite
    if (B && B.poise && !un && !q.down && !q.raw && !broke && !(t.open > 0) && t.mode !== 'down') { t.poise = (t.poise || 0) + raw; if (t.poise >= (B.poise[p.might] || B.poise)) reel = true; } // harm adds up until he stumbles
    if (k === 'claw' && !q.heavy && !q.down && !q.fall && !q.quiet && !q.raw && !s.lane && fleet(t, p.might)) { // torn, but he keeps his feet and runs on, and bleeds: crowd.js says how far he gets. The next claw fells him
      t.hp = N.left; t.cut = max(s.time, 0.01); t.hurt = 0.25; t.kx = cos(a) * 170; t.ky = sin(a) * 170; t.path = null; s.stains.push({ x: t.x, y: t.y, z: t.z || 0, r: 7, t: 60 });
      emit(s, 'hit', { x: t.x, y: t.y, z: (t.z || 0) + 45, n, who: 'person', heavy: false, down: false, id: t.id }); emit(s, 'scream', { x: t.x, y: t.y, z: (t.z || 0) + 60, id: t.id }); noise(s, t.x, t.y, 620, 'scream', t.id); return;
    }
    if (t.group === 'person' && !t.maim && t.mode !== 'down' && (!q.heavy || p.might < 2 && (k === 'pounce' || k === 'lunge') && WW.wary && WW.wary.saw(s, t)) && !q.fall && !q.quiet && k !== 'bite' && t.hp - n <= 0) { // the first claw never kills one of the townspeople who still stands: he goes down, and crawls. Whoever lies there already is finished by it. Whatever would have thrown him flat kills him at once, but not while the wolf is weak and he saw the leap coming
      t.maim = 1; t.hp = 1; t.hurt = 0.25; if (t.cut) t.cut = t.ran = 0; t.kx = cos(a) * 200; t.ky = sin(a) * 200; t.wind = t.stagger = 0; t.path = null; t.mode = 'down'; t.t = 0; s.stains.push({ x: t.x, y: t.y, z: t.z || 0, r: 9, t: 60 });
      emit(s, 'hit', { x: t.x, y: t.y, z: (t.z || 0) + 45, n, who: 'person', heavy: false, down: true, id: t.id }); emit(s, 'down', { x: t.x, y: t.y, z: t.z || 0, id: t.id, who: 'person' }); emit(s, 'maim', { x: t.x, y: t.y, z: (t.z || 0) + 20, id: t.id }); noise(s, t.x, t.y, 620, 'scream', t.id); return;
    }
    const tough = g && t.mode === 'attack' && !q.heavy && !reel && !(t.open > 0) && (t.firm > 0 || t.kind === 'captain' || t.wind < N.set[p.might]); // set on his blow: only a bite or a dodge helps now
    const met = g && q.down && !q.fall && !broke && guardHot(t) && !(t.open > 0) && !(t.stagger > 0.05) && LEAPS.includes(k) && hypot(t.x - p.x, t.y - p.y) < B.reach + p.r + 14; // he saw you leap at him and stood firm
    t.hp -= n; t.hurt = 0.25; const push = tough ? 60 : q.down ? 290 : reel ? 250 : 170; t.kx = cos(a) * push; t.ky = sin(a) * push;
    emit(s, 'hit', { x: t.x, y: t.y, z: (t.z || 0) + 45, n, who: t.group, heavy: !!q.heavy, down: !!q.down, id: t.id }); noise(s, t.x, t.y, un ? 130 : 420, 'fight', 'player');
    if (t.group !== 'boss' && !tough) { t.wind = 0; if (t.mode === 'attack') t.mode = 'chase'; t.stagger = max(t.stagger || 0, q.down ? N.down : broke ? N.broken : reel ? N.reel : t.group === 'guard' ? N.flinch : 0.4); if (g && t.up && q.down && t.z > 90) t.up = null; if (q.down || broke || reel) { t.block = t.poise = 0; } else if (g && !(t.open > 0) && !un) t.firm = max(t.firm || 0, N.firm); }
    if (reel && t.hp > 0) { t.open = max(t.open || 0, N.reel); t.dazed = s.time + N.reel; emit(s, 'stagger', { x: t.x, y: t.y, z: (t.z || 0) + 60, id: t.id, who: 'guard' }); }
    if (met && !edible(t)) answer(s, t); // down he goes, but not before he has struck
    if (t.hp <= 0) {
      die(s, t, q.how || (JAWS.includes(k) ? 'bite' : k || !q.fall ? 'claw' : 'fall'), un);
      if (t.group === 'person' && !q.quiet) noise(s, t.x, t.y, 520, 'scream', t.id); if (g && !un && WW.trouble) WW.trouble(s, 16);
    } else if (q.down && !tough && t.group !== 'boss') { t.mode = 'down'; t.t = 0; emit(s, 'down', { x: t.x, y: t.y, z: t.z || 0, id: t.id, who: t.group }); }
  };
  /* o: { push, stun, light: a stone, which does not knock you off a wall } */
  WW.hurtPlayer = function (s, n, from, o) {
    const p = s.player, q = WW.instincts ? WW.instincts.blow(s, from, o || {}) : o || {}; if (p.safe > 0 || s.over || p.state === 'change') { emit(s, 'miss', { x: p.x, y: p.y, z: p.z + 40 }); return false; } if (p.monster && p.form === 'wolf') n *= C.monster.takes; p.hp -= n; p.hurt = 0.4; p.safe = 0.25; if (!q.light) { if (p.attack && p.attack.k === 'claw' && !p.attack.hit) p.attack = null; p.eat = null; const h = q.small && (p.hold && !p.hold.bit ? p.hold : p.drag && p.drag.will !== undefined ? p.drag : null); if (h) { h.shook = (h.shook || 0) + q.small; if (h.arms) h.kicks = (h.kicks || 0) + h.arms * q.small; } if (!h || h.shook >= 1) WW.moves.release(s); } /* small: a stone or a staff only loosens his hold on somebody alive, by so much */ if (q.stun) { p.stun = q.stun; p.attack = null; }
    if ((p.state === 'climb' || p.state === 'hang') && !q.light) { p.state = 'free'; p.climb = null; p.airFrom = p.z; } if (from && !q.light) { const a = atan2(p.y - from.y, p.x - from.x), k = q.push || 120; p.vx = cos(a) * k; p.vy = sin(a) * k; if (q.stun) p.speed = 0; }
    emit(s, 'hurt', { n, ax: from ? from.x : undefined, ay: from ? from.y : undefined, x: from ? from.x : p.x, y: from ? from.y : p.y, z: p.z + 40 }); if (p.hp <= 0) { p.hp = 0; WW.finish(s, 'dead'); s.over.by = from ? (from.group === 'guard' ? from.kind : from.name || from.kind) : ''; } return true;
  };
  /* The nearest body within reach. ok: whom it may be. WW.food is only who can still be eaten, moves.js gets everybody who can be eaten or dragged, and rather one to eat. */
  const body = (s, ok) => { const p = s.player; let b = null, bd = 1e9; for (const g of all(s)) for (const o of g) if (o.hp <= 0 && o.mode === 'dead' && !o.air && abs(o.x - p.x) < 90 && abs(o.y - p.y) < 90 && ok(o)) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < N.eat && abs((o.z || 0) - p.z) < 50 && d < bd) { bd = d; b = o; } } return b; };
  const food = (WW.food = (s) => body(s, (o) => !o.done)), lies = (s) => food(s) || body(s, (o) => o.group !== 'boss' && !(o.group === 'animal' && o.r < 8)); WW.worth = (o) => (o.group === 'person' ? 'person' : o.group === 'guard' ? 'guard' : o.group === 'boss' ? 'boss' : o.kind);
  /* Whoever is down can be eaten where he lies: a guard, or one of the townspeople you have clawed. */
  function fallen(s) { const p = s.player; let b = null, bd = N.eat + 14; for (const l of [s.guards, s.people]) for (const o of l) if ((l === s.guards || o.maim) && helpless(o)) { const d = hypot(o.x - p.x, o.y - p.y) - o.r; if (d < bd && abs((o.z || 0) - p.z) < 50) { bd = d; b = o; } } return b; }

  /* Through the air after a throw or a fall. A thrown man bowls over up to three others on his way. */
  function fly(s, o) {
    const a = o.air, g = o.group === 'guard'; a.vz -= G * DT; const q = geo.push(o.x + a.vx * DT, o.y + a.vy * DT, o.r, o.z, 40), v = hypot(a.vx, a.vy), wall = q.hits.length > 0 && v > 200; o.x = q.x; o.y = q.y; o.z += a.vz * DT; o.t = 0; const f = geo.floorAt(o.x, o.y, o.z); if (o.hp > 0 && o.mode !== 'down') o.mode = 'down'; if (a.own) { if (g && !a.flung && o.hp > 0 && !o.un && !edible(o)) answer(s, o); a.flung = 1; } if (g && a.own) { o.ripe = N.ripe; a.by = 1; }
    if (a.own) for (const l of [s.guards, s.people, s.bosses]) for (const m of l) if (a.own && m !== o && up(m) && m.mode !== 'down' && !m.air && !m.held && abs(m.x - o.x) < 34 && abs(m.y - o.y) < 34 && abs((m.z || 0) - o.z) < 66) { a.hit = (a.hit || 0) + 1; a.vx *= 0.6; a.vy *= 0.6; if (a.hit >= N.bowl || m.group === 'boss') a.own = 0; WW.hurt(s, m, N.thrown * (m.group === 'guard' ? N.stout : 1), { down: true, heavy: true, fall: true, how: 'throw' }); emit(s, 'crash', { x: o.x, y: o.y, z: o.z + 20 }); }
    if (wall) { a.vx *= -0.2; a.vy *= -0.2; if (a.by || a.own) { a.own = a.by = 0; a.hard = 1; emit(s, 'crash', { x: o.x, y: o.y, z: o.z + 20 }); } } if (o.z > f || a.vz > 0) return;
    o.z = f; o.air = null; const fall = a.from - f, w = geo.world.water(o.x, o.y), deep = g && w !== null && w !== undefined && f < w - 44, n = ((fall > 130 ? (fall - 130) * 0.9 : 0) + (a.hard ? N.wall : 0) + (a.vx || a.vy ? (g ? N.land : 14) : 0)) * (g ? N.stout : 1); emit(s, 'thud', { x: o.x, y: o.y, z: o.z, id: o.id }); if (deep) emit(s, 'splash', { x: o.x, y: o.y }); if (o.hp <= 0) return;
    if (n || deep) WW.hurt(s, o, g && (deep || fall > N.high) ? 999 : n, { down: true, heavy: true, fall: true, raw: true, how: a.flung ? 'throw' : 'fall' }); else o.stagger = max(o.stagger || 0, 0.9); o.kx = o.ky = 0; // nobody swims in mail
  }

  // ---- Eating -------------------------------------------------------------------
  /* Loose again, he hits back with whatever he has in his hands. */
  function answer(s, o) { const B = (WW.GUARD && WW.GUARD[o.kind]) || {}, h = B.hard || [1.13, 1.13, 1.4, 1.85]; o.rest = max(o.rest || 0, 0.5); WW.hurtPlayer(s, (B.dmg || 16) * h[s.player.might] * N.back, o, { push: 220 }); }
  /* Held, but strong enough and with his eyes on you: he is out of your jaws before you can do much with him. Be quick, or do not let him see you come. */
  function wrench(s) {
    const p = s.player, h = p.hold || p.drag; if (!h || p.attack && p.attack.k !== 'shake') return; h.free = (h.free || 0) + DT; if (h.t < N.wrench * WW.knack(s, 'jaws', C.instincts.jaws.held, 1) || h.free < N.grace) return; const o = byId(s, h.id); if (!o || o.group !== 'guard' || o.hp <= 0 || !o.held || o.un || edible(o)) return;
    WW.moves.release(s); emit(s, 'torn', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id }); const f = geo.floorAt(o.x, o.y, (o.z || 0) + 4); if (o.z - f > 60) return; // over an edge, or high up in a leap: he falls
    o.air = null; o.stagger = 0; o.mode = 'chase'; o.t = 0; o.aware = 100; o.z = f; answer(s, o);
  }
  /* A healthy man is bitten hard, and then he is loose again: out of the jaws he falls, out of the paws he stumbles away. */
  function tear(s, o, jaws) {
    const p = s.player, wide = o.open > 0, n = N.tear * (wide ? N.wide : 1); if (!jaws) { o.mode = 'chase'; o.stagger = 0; } o.open = 0; WW.hurt(s, o, n, { heavy: true, fall: true, raw: true, how: 'bite' }); o.held = 0; if (!jaws) o.bitten = 0; emit(s, 'torn', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id }); if (o.hp <= 0) return;
    if (!jaws) { p.attack = p.eat = null; o.stagger = 0.75; o.z = geo.floorAt(o.x, o.y, (o.z || 0) + 4); } const a = atan2(o.y - p.y, o.x - p.x); o.kx = cos(a) * 260; o.ky = sin(a) * 260; if (o.group === 'guard' && !(jaws && wide)) answer(s, o);
  }
  /* A meal: he bites in, braces himself and tears back, again and again. n counts the pulls behind him, from 0, and k runs from 0 to 1 through the one he is at.
   * Every pull that gives way feeds him, so he can stop after any of them. o.eaten (0 to 1) stays on the body, and a meal that was broken off goes on where it stopped. At 1 there is nothing left worth having (o.done). */
  const meal = (o) => { const n = pulls(o) || 1, at = round((o.eaten || 0) * n); return { id: o.id, t: at * N.pull, total: n * N.pull, on: 0, n: at, k: 0 }; };
  function bite(s, o) {
    const p = s.player; if (o.hp > 0 && !edible(o)) { tear(s, o); return; } if (o.hp > 0) { o.stagger = 0; o.up = null; die(s, o, 'bite', true); if (o.group === 'guard' && s.guards.some(guardHot)) WW.trouble(s, 16); }
    p.eat = meal(o); if (!o.done && o.tore) p.eat.t -= max(0, (1 - N.gives) * N.pull - (s.time - o.tore)); p.attack = null; p.heading = atan2(o.y - p.y, o.x - p.x); if (!o.done) emit(s, 'eat', { x: o.x, y: o.y, z: o.z || 0, id: o.id, who: o.group });
  }
  function eating(s, inp) {
    const p = s.player, e = p.eat, o = byId(s, e.id), was = given(e.t), over = !!o && !!o.done && e.t >= e.total - 1e-9; if (o && !e.on && p.z - (o.z || 0) > 50) o.z = geo.floorAt(o.x, o.y, p.z + 40); /* out of his jaws onto the roof he stands on */ e.on = (e.on || 0) + DT; if (!o || abs((o.z || 0) - p.z) > 60 || (over && !p.pick) || inp.dodge || (e.on > N.still && hypot(inp.x, inp.y) > 0.5)) { p.eat = null; return; }
    const d = hypot(o.x - p.x, o.y - p.y), near = p.r + 8; if (d > near) { const v = min(d - near, 150 * DT), q = geo.push(p.x + ((o.x - p.x) / d) * v, p.y + ((o.y - p.y) / d) * v, p.r * 0.8, p.z, 46); p.x = q.x; p.y = q.y; }
    if (over) return; // nothing left to eat: he only leans over him till it is clear whether he drags him (moves.js)
    e.t += DT; e.n = floor(e.t / N.pull + 1e-9); e.k = clamp(e.t / N.pull - e.n, 0, 1); if (o.hp > 0) return; // he still lives: the same, till it is clear whether it is to be a meal
    o.t = min(o.t, 20); /* crowd.js and animals.js do not clear him away meanwhile */ if (given(e.t) > was) tug(s, o, given(e.t)); if (e.t < e.total - 1e-9) return; p.eat = null; if (pulls(o)) emit(s, 'fed', { x: o.x, y: o.y, z: o.z || 0, id: o.id });
  }
  /* So many pulls have given way after t seconds of a meal. */
  const given = (t) => floor(t / N.pull + 1 - N.gives + 1e-9);
  function tug(s, o, n) {
    const of = pulls(o) || 1, l = s.dead.find((q) => q.id === o.id), was = o.eaten || 0; if (n > of) return; o.eaten = n / of; o.done = n === of ? 1 : 0; o.tore = s.time; if (l) l.eaten = o.eaten; emit(s, 'tug', { x: o.x, y: o.y, z: o.z || 0, id: o.id, n: n - 1 });
    if ((o.group === 'person' || o.group === 'guard') && was < 0.5 && o.eaten >= 0.5) { if (WW.instincts) WW.instincts.eaten(s, o); emit(s, 'lost', { n: ++s.lost }); } // half of somebody: that costs him a piece of what he knows of his son (night.js says which)
    if (!pulls(o)) { o.mode = 'gone'; o.t = 0; } WW.feed(s, WW.worth(o), 1 / of, o);
  }

  function step(s, inp) {
    for (const f of s.fx) if (f.k === 'bowl' && f.who === 'guard') { const o = byId(s, f.id); if (o && planted(s, o)) { o.stagger = 0; o.kx = o.ky = 0; impale(s, o); } } // body.js ran into him in this very step
    const c = s.player.attack; if (c && c.chomp && c.t - c.at > N.clamp) { const o = byId(s, c.id); if (o && o.hp > 0 && !edible(o)) tear(s, o, true); } // moves.js lets go of him when he is no longer held
    wrench(s);
    for (const g of all(s)) for (const o of g) {
      if (o.hurt > 0) o.hurt = max(0, o.hurt - DT); if (o.block > 0) { o.block = max(0, o.block - DT); if (o.set < 9) o.set += DT; } if (o.air) { fly(s, o); continue; }
      if (g === s.guards && !o.held) { o.un = blind(o); if (o.ripe > 0) o.ripe -= DT; if (o.poise > 0) o.poise = max(0, o.poise - N.tired * DT); }
      if (o.kx || o.ky) { const q = geo.push(o.x + o.kx * DT, o.y + o.ky * DT, o.r, o.z || 0, 50); o.x = q.x; o.y = q.y; if (o.group !== 'animal' && o.z > 24 && o.z - geo.floorAt(o.x, o.y, o.z) > 24) { o.air = { vx: o.kx * 0.7, vy: o.ky * 0.7, vz: 40, from: o.z, own: 0 }; o.up = null; if (o.hp > 0) o.mode = 'down', (o.t = 0); } else if (o.group !== 'animal' && !o.air) o.z = geo.floorAt(o.x, o.y, o.z || 0); /* down a stair with him */ o.kx *= 0.86; o.ky *= 0.86; if (abs(o.kx) + abs(o.ky) < 5) o.kx = o.ky = 0; }
    }
    if (s.player.eat && !s.player.hold) eating(s, inp);
  }
  WW.fight = { all, up, byId, guardHot, blind, helpless, edible, food: lies, fallen, bite, meal, die, pulls }; // for moves.js and night.js
  WW.FN = N; WW.mod.fight = { step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
