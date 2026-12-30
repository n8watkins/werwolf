/* Strangers who have seen him. Whoever has not is an easy kill, and that is what stalking is for. Whoever has gets out of the way of a blow, pulls himself out of the jaws, and strong men come to help.
 * All of it is hardest on the first night and wears off as he grows stronger (p.might). moves.js, fight.js and crowd.js ask here.
 * And what comes after that: dragged off alive by the leg, struggling, and what fear does to everybody who has seen him (the two parts at the end). */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, DT = WW.DT, { emit, noise } = WW.sim, { hypot, max, min, atan2, cos, sin, abs } = Math;
  /* The numbers of this file. Lists go by his strength. */
  const W = {
    duck: [0.55, 0.45, 0.34, 0.22], again: 5, clear: 0.35, side: 380, // how often somebody throws himself aside, not again for so many seconds, so long no blow finds him, and how hard he throws himself
    dull: { beggar: 0.4, drunk: 0.3, monk: 0.6 },  // who is slower at it
    runs: [0.8, 0.7, 0.55, 0.4],                   // how many of those who are clawed as they run keep their feet
    grip: [1, 0.8, 0.6, 0.42], stout: 1.45, bite: 0.24, breath: 5, spent: 0.4, // in the jaws: how much of his grip is gone in a second, how much faster a strong man gets out, what biting down gives back, the breath it takes, and what it is still worth without any
    arms: [2.4, 3, 3.8, 5.5],                      // held in the paws: seconds until he has kicked himself free
    kick: 4, dazed: 0.25,                          // a strong man hurts him getting loose, and for so long he can do nothing
    nerve: 0.5, near: 380, most: 2, rests: 25,     // who comes to help, from how far, how many at once, and seconds until the same one dares again
    dim: [0.55, 0.45],                             // away from every lamp he is made out by night from this share of the distance only, unless he runs; and how lit he is there (guards.js)
    reach: 30, wind: 0.5, over: 0.95, hit: 8, blows: 2, waits: 1.5, long: 10, // his staff: how near he comes, when it lands, when he can strike again, what it does, how often he strikes, and how long he stays when nobody needs him any more, or at all
  };
  const STOUT = ['smith', 'porter', 'carter'], stout = (o) => STOUT.includes(o.kind);
  /* Has he seen the wolf, and does he still have his wits and his legs? */
  const saw = (s, o) => o.group === 'person' && o.hp > 0 && !o.maim && !o.cut && !o.wild && !o.his && !o.mark && !s.lane && o.look !== 'child' && !o.gen && (o.mode === 'flee' ? !LOST.includes(o.fear) : o.mode === 'startle' && o.t > 0.3);
  /* From how far off people make him out, as a share of what a lamp shows them: they have no better eyes in the dark than the watch has. */
  const plain = (s) => { const p = s.player, [k, l0] = W.dim; return s.mode === 'day' || p.lit === undefined || WW.running(p) ? 1 : k + (1 - k) * max(0, min(1, (p.lit - l0) / (1 - l0))); };
  /* Is this a night in which he follows somebody? Then strangers and the watch are not sure of what they have only glimpsed (crowd.js, guards.js). A free hunt is as it always was. */
  const stalks = (s) => s.mode === 'night' && !!s.lead && !s.free && !s.story && !s.lane;
  /* A blow is about to land on him: true if he is no longer there. */
  function duck(s, o, k) {
    const p = s.player, t = o.ducked === undefined ? 1e9 : s.time - o.ducked; if (t < W.clear) return !!o.aside; if (k === 'drop' || k === 'spin' || k === 'slam' || t < W.again || !saw(s, o)) return false;
    o.ducked = s.time; o.aside = 0; if (WW.rnd(s) >= W.duck[p.might] * (W.dull[o.kind] || 1)) return false;
    const a = atan2(o.y - p.y, o.x - p.x), first = o.id % 2 ? 1 : -1, to = [first, -first].map((k) => a + k * 1.25).find((b) => geo.clear(o.x + cos(b) * 46, o.y + sin(b) * 46, o.r, o.z || 0, 40)); if (to === undefined) return false; // with his back to a wall he cannot
    o.aside = 1; o.kx = cos(to) * W.side; o.ky = sin(to) * W.side; o.path = null; emit(s, 'dodge', { x: o.x, y: o.y, z: (o.z || 0) + 30, id: o.id }); return true;
  }
  /* How hard somebody will pull when the jaws close on him; 0: not at all. */
  const fights = (s, o) => (saw(s, o) ? W.grip[s.player.might] * (stout(o) ? W.stout : 1) / WW.knack(s, 'jaws', C.instincts.jaws.held, 1) : 0);
  /* One step of that. a.grip is what is left of his hold, 1 to 0; every press bites down again. True: he is out. */
  function wrest(s, a, inp) {
    const p = s.player; a.grip -= a.fight * DT; if (inp.attack || inp.heavy) { a.grip = min(1, a.grip + W.bite * (p.stamina > W.breath ? 1 : W.spent)); WW.mod.body.spend(p, W.breath); } return a.grip <= 0;
  }
  /* He is out of the jaws, bleeding, or out of the paws, whole, and runs. */
  function loose(s, o, bitten) {
    const p = s.player; if (o.hp <= 0) return; o.stagger = 0; o.held = 0; o.fear = 'run'; o.from = [p.x, p.y]; o.gen = 0; o.door = null; o.ducked = s.time; o.aside = 1; if (!o.air) { o.mode = 'flee'; o.act = 'run'; o.t = 0; } if (bitten) { o.hp = min(o.hp, 5); o.cut = max(s.time, 0.01); s.stains.push({ x: o.x, y: o.y, z: o.z || 0, r: 7, t: 60 }); }
    emit(s, 'loose', { x: o.x, y: o.y, z: (o.z || 0) + 40, id: o.id, bitten: !!bitten }); emit(s, 'scream', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id }); noise(s, o.x, o.y, 520, 'scream', o.id);
    if (stout(o)) WW.hurtPlayer(s, W.kick, o, { push: 90, stun: W.dazed }); else p.stun = max(p.stun || 0, W.dazed);
  }
  /* Whom he has in his jaws or paws, or eats: somebody to come and help. */
  function busy(s) { const p = s.player, id = p.attack && p.attack.chomp ? p.attack.id : p.eat ? p.eat.id : p.hold ? p.hold.id : p.drag ? p.drag.id : 0; return id ? s.people.find((o) => o.id === id) || s.guards.find((o) => o.id === id) || null : null; }
  /* Does this one take heart, snatch up a staff and come? */
  function comes(s, o, d) {
    if (d > W.near || (s.frame + o.id) % 10 || !stout(o) || o.nerve < W.nerve || !saw(s, o) || o.stood > s.time - W.rests || s.player.might > 2) return false; const v = busy(s); if (!v || v === o) return false;
    let n = 0; for (const q of s.people) if (q.fear === 'stand' && q.mode === 'flee') n++; return n < W.most && geo.sees(o.x, o.y, (o.z || 0) + 60, s.player.x, s.player.y, s.player.z + 40);
  }
  /* One step of his courage. go(speed) lets him run to the wolf; false: it has left him. */
  function stand(s, o, dt, d, go) {
    const p = s.player; o.alone = busy(s) ? 0 : (o.alone || 0) + dt; if (o.swing === undefined) o.swing = -1;
    if (o.swing < 0) { if (o.blows >= W.blows || o.alone > W.waits || o.t > W.long || d > W.near * 1.5 || abs((o.z || 0) - p.z) > 50) { o.stood = s.time; o.swing = undefined; return false; } if (d > p.r + o.r + W.reach) { o.act = 'run'; go(C.people.run); return true; } o.swing = 0; }
    o.speed = 0; const was = o.swing; o.swing += dt; o.act = o.swing < W.wind ? 'aim' : 'throw';
    if (was < W.wind && o.swing >= W.wind) { o.blows = (o.blows || 0) + 1; if (d < p.r + o.r + W.reach + 24 && WW.hurtPlayer(s, W.hit, o, { push: 110, small: 0.34 /* the third blow frees somebody he only holds: one man strikes twice at most, so it takes two */ })) noise(s, o.x, o.y, 420, 'fight', o.id); } if (o.swing > W.over) o.swing = -1; return true;
  }

  // ---- Dragged off alive --------------------------------------------------------------
  /* The numbers of that. moves.js moves the two of them; here is how long somebody can be kept, and how far it is heard. */
  const D = {
    slip: [6.5, 8, 10, 13.5], tired: 1.8, weak: 0.4,  // seconds until somebody has struggled free, by his strength; so much sooner once he is out of breath; and what the struggling of somebody badly hurt is still worth
    breath: [6, 2], yields: 0.45,                     // what it costs him a second, going and standing; and pressed to the ground this much of his hold comes back a second
    pace: [0.62, 0.16], pull: 0.3,                    // how fast he gets on with somebody who fights it, and how that goes up and down; so long after taking hold E still held means: come along
    shake: [2, 2.6], blow: [5, 4.5], least: 2,        // one shake and one blow: what it does to them, and for how long they hang still. Neither ever kills
    cry: 460, inside: 240, hidden: 0.4, alley: 0.55, dark: 0.6, // how far somebody dragged is heard, within a room, and what is left of it in a hiding place or in an alley as dark as this (geo.dark)
  };
  const odd = (o, n) => (o.id * 0.618034 + n * 0.37) % 1, sound = (o) => o.group === 'person' && o.hp > 0 && !o.maim && !o.cut && o.look !== 'child';
  /* How much of a cry gets out from here: 1 in the open street, less in the hay, in the reeds, or in an alley where nobody sees him (geo.dark). Looked up twice a second for each. */
  function hush(s, o) {
    if (o.hushed > s.time && o.hushed < s.time + 1) return o.hush; o.hushed = s.time + 0.5; const { x, y } = o, z = o.z || 0;
    if (geo.world.hides.some((h) => !h.cart && h.kind !== 'crown' && abs(h.x - x) < h.r + 40 && abs(h.y - y) < h.r + 40 && hypot(h.x - x, h.y - y) < h.r + 40)) return (o.hush = D.hidden);
    return (o.hush = !geo.room(x, y, z) && geo.dark(x, y, z) > D.dark ? D.alley : 1);
  }
  /* How far a cry goes that would go r in the open. */
  const carries = (s, o, r) => (geo.room(o.x, o.y, o.z || 0) ? min(r, D.inside) : r * hush(s, o));
  /* One step of pulling somebody along. d is p.drag, d.will what is left of his hold, 1 to 0. True: they are loose. */
  function pull(s, d, o) {
    const p = s.player; if (d.will === undefined) d.will = 1; d.calm = max(0, (d.calm || 0) - DT); WW.mod.body.spend(p, D.breath[p.speed > 20 ? 0 : 1] * DT);
    if (sound(o) && !d.calm) d.will -= (DT / D.slip[p.might] / WW.knack(s, 'jaws', C.instincts.jaws.held, 1)) * (stout(o) ? W.stout : 1) * (p.stamina < 1 ? D.tired : 1) * (D.weak + (1 - D.weak) * min(1, o.hp / C.people.hp)); return d.will <= 0;
  }
  /* He shakes them, or strikes: they hang still for a while, and it costs them. */
  function tame(s, d, o, hard) {
    const [n, secs] = hard ? D.blow : D.shake; o.hp = max(min(o.hp, D.least), o.hp - n); o.hurt = 0.25; d.calm = secs; d.will = min(1, d.will + (hard ? 1 : 0.6)); d.jerk = 0.42; if (hard) s.stains.push({ x: o.x, y: o.y, z: o.z || 0, r: 5, t: 40 });
    emit(s, 'yank', { x: o.x, y: o.y, z: (o.z || 0) + 14, id: o.id, hard: !!hard }); noise(s, o.x, o.y, carries(s, o, hard ? 380 : 300), 'scream', o.id);
  }
  /* What somebody says who is held: rarely, and never over one who has something to tell (lead.js). what: which of the lists in crowd.js. */
  function begs(s, o, what) {
    if (o.look === 'child' || s.time < (o.begged || 0) || (s.lead && s.lead.id === o.id) || !WW.mod.crowd) return; const n = (o.asks = (o.asks || 0) + 1), l = WW.mod.crowd.WORDS.VICTIM; o.begged = s.time + 2.6 + odd(o, n) * 1.6 + min(n, 6) * 0.3; if (n > 9) return; // his voice is gone
    const own = l.of[kindOf(o)], q = own && n % 3 === 2 ? own : l[what]; WW.sim.say(s, o, q[(o.id + n) % q.length], 2.1); emit(s, n % 3 ? 'plea' : 'sob', { x: o.x, y: o.y, z: (o.z || 0) + 30, id: o.id });
  }
  /* Who he is, for what he says: a name of the town is known by its age. */
  const kindOf = (o) => { const F = WW.mod.crowd.plan().folk, q = F && F.at && F.at(o.id); return q && q.age > 56 && o.kind !== 'monk' ? 'old' : o.kind; };

  // ---- What fear does to people --------------------------------------------------------
  /* Whoever has seen the wolf (o.gen 0) and runs. Everybody has a way of his own of being afraid (trait), and one thing leads to the next: he runs and looks round, falls, crawls away backwards, begs. crowd.js calls feel() in every step of somebody's flight and gives it what it moves people with.
   * New in o.fear: 'back' away from him on hands and heels, 'plead' on his knees, 'sob', 'hammer' at a door, 'towed' by somebody else (o.tow; that one has o.pulls). o.did: what he has been through on this flight. */
  const A = {
    near: 430, trip: [0.7, 1.5], back: [1.8, 2.2], creep: 34, safe: 340, // so near he falls over his own feet, after so long; how long he crawls backwards, how fast, and further off than this he gets up and runs
    beg: 135, kneel: [2.6, 3], stays: 9, gone: 260,   // so near he goes down on his knees, for how long, at most, and how far off the wolf has to be before he dares get up
    sob: [2.5, 3.5], after: 420,                      // when it is over he weeps, for so long, once the wolf is this far away
    hammer: [1.4, 1.8], every: 0.34, bars: 0.35, // at a barred door: how long, how often, and how many doors stay shut. It calls nobody of the watch: his scream has done that already
    once: 60,                                         // whoever has screamed at the sight of him does not scream at it again for so long
    tow: 170, behind: 27, slower: 0.82, look: 2.3, round: 0.75, // so near somebody who cannot move is pulled along, how far behind, how much slower the two are; and every so often he looks over his shoulder, for so long
    freed: 2.4,                                       // let go, so long he crawls away before he gets up
  };
  const TRAITS = ['runs', 'falls', 'begs', 'stiff', 'pulls', 'hammers'], trait = (o) => TRAITS[(odd(o, 5) * TRAITS.length) | 0], LOST = ['cower', 'freeze', 'back', 'plead', 'sob', 'towed'], KEEPS = ['cower', 'freeze', 'throw', 'stand', 'back', 'plead', 'sob', 'hammer'];
  /* Does he stay where he is, and nobody has to help him round a corner? */
  const still = (o) => KEEPS.includes(o.fear);
  const into = (o, fear, act, secs) => { o.fear = fear; o.act = act; o.t = 0; o.lasts = secs; o.speed = 0; o.path = null; }, off = (o) => { o.fear = 'run'; o.act = 'run'; o.t = 0; o.door = null; o.seek = 0.3; };
  const list = (what) => WW.mod.crowd.WORDS.VICTIM[what];
  /* Backwards, his face to the wolf, one hand and one heel after the other; along a wall when he has one at his back. */
  function creep(s, o, dt, from) {
    const a = atan2(from[1] - o.y, from[0] - o.x), v = A.creep * (0.55 + 0.45 * sin((s.time + o.id) * 7)); o.heading = WW.m.wrap(o.heading + max(-3 * dt, min(3 * dt, WW.m.wrap(a - o.heading)))); let to = o.heading + Math.PI; for (const k of [0, 0.7, -0.7, 1.3, -1.3]) if (geo.clear(o.x + cos(to + k) * 22, o.y + sin(to + k) * 22, o.r - 1, o.z, 40)) { to += k; break; }
    const x = o.x + cos(to) * v * dt, y = o.y + sin(to) * v * dt, q = geo.push(x, y, o.r, o.z, o.tall), z = geo.floorAt(q.x, q.y, o.z); if (abs(z - o.z) < 12) { o.x = q.x; o.y = q.y; o.z = z; } o.act = 'backs'; o.speed = 0; o.gaze = 0;
  }
  /* X: { move, tell, face, goIn, fresh } out of crowd.js. True: this step is done. */
  function feel(s, o, dt, d, scary, X) {
    if (o.look === 'child') return false; const p = s.player, near = dt < 0.02, line = (l, r) => { if (d < 700 && (r || s.said.length < 4)) X.tell(s, o, X.fresh(s, l)); }, beside = d < A.beg && abs(p.z - o.z) < 50;
    if (o.freed) { o.freed = 0; if (o.fear !== 'throw' && o.fear !== 'fetch') o.fear = 'run'; o.resume = o.fear; into(o, 'back', 'backs', A.freed); o.did |= 3; line(list('freed'), 1); }
    if (o.fear === 'towed') { const l = s.people.find((q) => q.id === o.tow); if (l && l.mode === 'in' && l.pulls === o.id && l.door !== null) { o.door = l.door; l.pulls = 0; X.goIn(s, o); return true; } if (!l || l.hp <= 0 || l.held || l.mode !== 'flee' || l.pulls !== o.id || LOST.includes(l.fear)) { if (l && l.pulls === o.id) l.pulls = 0; off(o); return false; } const x = l.x - cos(l.heading) * A.behind, y = l.y - sin(l.heading) * A.behind, e = hypot(x - o.x, y - o.y); o.act = 'towed'; if (e > 4) X.move(s, o, x, y, min(C.people.run * 1.05, 60 + e * 7), dt); else { o.speed = l.speed; X.face(o, l.heading, dt); } if (e > 150 || o.t > 25) { l.pulls = 0; off(o); } return true; }
    if (o.fear === 'back') { creep(s, o, dt, o.from); if (o.t < o.lasts) return true; if (o.resume) { o.fear = o.resume; o.resume = null; o.act = 'run'; o.t = 0; return false; } if (scary && beside) { o.did |= 2; into(o, 'plead', 'pleads', A.kneel[0] + odd(o, 6) * A.kneel[1]); line(list('beg'), 1); return true; } off(o); return false; }
    if (o.fear === 'plead') { o.speed = 0; o.act = 'pleads'; X.face(o, atan2(o.from[1] - o.y, o.from[0] - o.x), dt, 5); if (near && (s.frame + o.id) % 150 === 0) { line(list('beg')); emit(s, 'plea', { x: o.x, y: o.y, z: o.z + 40, id: o.id }); } if (scary && d < A.gone && o.t < (d < A.beg ? A.stays : o.lasts)) return true; if ((!scary || d > A.gone) && odd(o, 8) < 0.6) { into(o, 'sob', 'sobs', A.sob[0] + odd(o, 9) * A.sob[1]); return true; } off(o); return false; }
    if (o.fear === 'sob') { o.speed = 0; o.act = 'sobs'; if (near && (s.frame + o.id * 7) % 130 === 0) { emit(s, 'sob', { x: o.x, y: o.y, z: o.z + 30, id: o.id }); if (odd(o, s.frame % 7) < 0.5) line(list('sob')); } if (o.t < o.lasts && !(scary && d < A.gone * 0.7)) return true; off(o); return false; }
    if (o.fear === 'hammer') { return beats(s, o, dt, d, scary, X, line); }
    if (o.fear === 'cower' && !o.gen && !o.corpse && !o.his && !(o.did & 32) && (o.t > 3 && !scary || o.t > 5 + o.nerve * 20 && d > A.after) && odd(o, 8) < 0.6) { o.did |= 32; into(o, 'sob', 'sobs', A.sob[0] + odd(o, 9) * A.sob[1]); return true; }
    if (o.fear !== 'run' || !scary || o.gen || !near || o.cut || o.his || o.wild) { if (o.gaze && o.fear !== 'cower') o.gaze *= max(0, 1 - 6 * dt); return false; }
    // He runs, and looks over his shoulder
    const T = trait(o), u = (o.t + odd(o, 2) * A.look) % A.look, a = WW.m.wrap(atan2(p.y - o.y, p.x - o.x) - o.heading), g = u < A.round && d < 700 ? max(-1.35, min(1.35, a)) : 0; o.gaze = (o.gaze || 0) + (g - (o.gaze || 0)) * min(1, dt * 9);
    if (!geo.room(o.x, o.y, o.z, 10)) {
      if ((T === 'falls' || T === 'runs' && odd(o, 8) < 0.4) && !(o.did & 1) && d < A.near && o.t > A.trip[0] + odd(o, 4) * A.trip[1]) { o.did |= 1; o.fell = 1; o.tripped = 1; o.clumsy = false; o.mode = 'down'; o.act = 'down'; o.t = 0.7; o.speed = 0; emit(s, 'bump', { x: o.x, y: o.y, z: 10 }); return true; }
      if (o.tripped) { o.tripped = 0; if (d < A.safe) { into(o, 'back', 'backs', A.back[0] + odd(o, 3) * A.back[1]); line(list('fallen'), 1); emit(s, 'plea', { x: o.x, y: o.y, z: o.z + 20, id: o.id }); return true; } }
      if (T === 'begs' && !(o.did & 2) && beside && o.t > 0.25) { o.did |= 2; into(o, 'plead', 'pleads', A.kneel[0] + odd(o, 6) * A.kneel[1]); line(list('beg'), 1); emit(s, 'plea', { x: o.x, y: o.y, z: o.z + 40, id: o.id }); return true; }
      if (T === 'stiff' && !(o.did & 4) && o.t < 0.1 && d < 520) { o.did |= 4; o.fear = 'freeze'; o.act = 'stiff'; o.t = 0; return false; }
      if (T === 'pulls' && !o.pulls && !(o.did & 8) && d > 90 && (s.frame + o.id) % 12 === 0) { let b = null, bd = A.tow; for (const q of s.people) if (q !== o && q.mode === 'flee' && (q.fear === 'cower' || q.fear === 'freeze' || q.fear === 'sob') && q.look !== 'child' && !q.held && q.hp > 0 && !q.cut && !q.his && !q.wild && abs(q.z - o.z) < 24 && hypot(q.x - p.x, q.y - p.y) > 90) { const e = hypot(q.x - o.x, q.y - o.y); if (e < bd && geo.walkable(o.x, o.y, q.x, q.y)) { bd = e; b = q; } } if (b) { if (bd > 34) { X.move(s, o, b.x, b.y, C.people.run, dt); o.goes = b.id; } else o.goes = 0; if (bd <= 34) { o.did |= 8; o.pulls = b.id; b.tow = o.id; into(b, 'towed', 'towed', 0); line(list('pulls'), 1); } } else o.goes = 0; }
      if (o.goes) { const q = s.people.find((v) => v.id === o.goes); if (q && q.mode === 'flee' && LOST.includes(q.fear) && !q.held && d > 80) { X.move(s, o, q.x, q.y, C.people.run, dt); o.act = 'run'; return true; } o.goes = 0; }
    }
    return false;
  }
  /* He has come to a door: does he have to beat on it? Then he is at it for a while, and it is opened to him, or not. */
  function barred(s, o, q, scary, shut) { if (o.did & 16 || o.gen || o.cut || o.pulls || !scary || !(trait(o) === 'hammers' || shut && odd(o, 7) < 0.12)) return false; o.did |= 16; into(o, 'hammer', 'hammers', A.hammer[0] + odd(o, 6) * A.hammer[1]); o.beat = 0; o.slab = [q.dx, q.dy]; return true; }
  function beats(s, o, dt, d, scary, X, line) {
    o.speed = 0; o.act = 'hammers'; o.gaze = 0; X.face(o, atan2(o.slab[1] - o.y, o.slab[0] - o.x), dt, 9); if (scary && d < 85) { o.door = null; if (odd(o, 8) < 0.6) { o.did |= 2; into(o, 'plead', 'pleads', A.kneel[0]); line(list('beg'), 1); return true; } off(o); return false; }
    if (o.t > o.beat) { if (!o.beat) line(list('hammer'), 1); o.beat = o.t + A.every * (0.85 + 0.3 * odd(o, (o.t * 9) | 0)); emit(s, 'hammer', { x: o.slab[0], y: o.slab[1], z: 50, id: o.id }); }
    if (o.t < o.lasts) return true; if (odd(o, 9) < A.bars) { line(list('locked'), 1); off(o); o.seek = 4; return false; } o.fear = 'run'; X.goIn(s, o); return true;
  }
  WW.wary = { stalks, W, D, A, TRAITS, plain, saw, stout, duck, fights, wrest, loose, busy, comes, stand, sound, hush, carries, pull, tame, begs, trait, still, creep, feel, barred };
})(typeof window === 'undefined' ? globalThis : window);
