/* Perkin's lane (LANE.md): one man you have talked to, one night, one morning. s.lane is written here and nowhere else; it and the man are plain data.
 * While s.lane is set, sim.step runs lane, body, fight and moves, then late. step reads what the fingers hold and takes away from it what is not allowed; late settles what the others did.
 * Nothing here draws. What the drawing and the sound may read is listed in BUILD.md. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, ceil, sign, PI } = Math, { emit, say, sight, walk } = WW.sim;
  /* Every number of the piece. 40 units are a metre, times are seconds. */
  const T = {
    start: [8720, 6937], step: [9160, 6895], beat: [[9200, 6899], [9330, 6874]], coach: [9560, 6830], dawn: [9600, 6823], out: 8760, lane: 'Lantern Alley',
    talk: 90, leave: 150, away: 240, far: 300, lost: 900, idle: 90, after: 4, bell: 3,      // day: how near to talk, how far breaks a talk off, how far is a visit of its own, when the bell rings by itself
    hunger: [30, 62, 98], rise: 0.25, hit: 8, levels: [55, 74, 88],                          // by day, at nightfall, at most; a second; from a blow of his pole; the levels of night.js
    pace: 40, listen: 2.5, answer: 1.2, sight: [420, 1.1], see: 0.5, watch: 6, touch: [20, 40], // how near he notices a wolf while he listens: a creeping one, an upright one
    reach: 60, wind: 0.6, rest: 1.4, harm: 6, push: 220, spare: 10,                          // his pole: it never takes the wolf below `spare`
    block: 24, over: 70, side: 70,                                                           // he cannot be passed within `block` along the lane, less than `over` above him
    tap: 0.25, name: [60, 280], calm: 5, hold: 0.6, fright: [60, 200], rear: 1.2, soft: 2.5, dead: 4.5, crawl: 18, up: 1.8,
    coachLeaves: 150, hear: 170, line: 2.5, gone: 4, latest: 240, linger: [30, 4],           // the carriage; how long after it left the morning comes, at the very latest; over a body he got off, before and after the eyes
    draw: 1.5, close: 35, first: 1.5, step1: 1.1, lands: 0.55, back: 22, need: [6, 5, 9],    // the fight: head down, the two kinds of step, the units of one, how many
    swing: 0.8, swings: [2, 4], grace: 0.15, unheld: 0.4, slide: 1.25, fill: [2.5, 2, 1.5], drain: 0.15, freeze: 2, end: 15, pulls: 3,
  };
  const WORDS = {
    talks: [
      ["You've not eaten.", "Here. It's yesterday's.", 'Perkin. Sit a while.', 'No, keep it. You can owe me.'],
      ['Hear that?', "That's my Joan. She knocks back.", "She'll not sleep till she's heard me.", 'Have you one?'],
      ['You look in every doorway. Who is it?', 'My boy. Kester.', "Kester. I'll listen for it.", "I've the watch tonight. The steward takes a notch off my stick for it. They say a beast takes children. Stay in after the bell."],
    ],
    tom: [2, 1], named: 2, // the line that is Tom's (talk, line), and the line of the first talk in which he gives his name
    shout: "Get back. There's a child here.", voices: ['Lantern Alley. One girl.', "And the farmer's boy?", 'He is kept.'],
    nightfall: 'There is a carriage. Listen.', cold: 'He is cold already. We are not.', warm: 'He is still warm.', starving: 'Eat.', name: 'Per... kin.',
    morning: { round: 'Quiet night.', named: 'I dreamed a dog said my name.', fright: 'It stood up like a man.', sleep: 'I slept on watch. They cut the notch back in.' },
  };
  const tip = (key, text, act) => ({ key, text, act });
  const TIP = { talk: tip('E', 'Talk', 'talk'), name: tip('E', 'Say his name', 'use'), fright: tip('E', 'Hold: frighten him', 'use'), choke: tip('E', 'Hold: choke him', 'use'), away: tip('', 'Hold away from him', 'back'), lids: tip('E', 'Close his eyes', 'use'), knock: tip('E', 'Knock back', 'use') };

  // ---- The place ----------------------------------------------------------------
  let at = null; // worked out from the town, the same for every game in it
  function place() {
    const W = geo.world; if (at && at.world === W) return at;
    const S = W.streets, edges = S.edges.filter((e) => e.name === T.lane).map((e) => { const a = S.nodes[e.a], b = S.nodes[e.b], k = a.x < b.x ? 1 : -1, p = k > 0 ? a : b, q = k > 0 ? b : a, len = hypot(q.x - p.x, q.y - p.y); return { x: p.x, y: p.y, ux: (q.x - p.x) / len, uy: (q.y - p.y) / len, len }; });
    const house = W.houses.reduce((b, h) => (h.door && (!b || hypot(h.door[0] - T.step[0], h.door[1] - T.step[1]) < hypot(b.door[0] - T.step[0], b.door[1] - T.step[1])) ? h : b), null), door = { x: house.door[0], y: house.door[1] };
    return (at = { world: W, edges, door, shutter: { x: door.x - house.out[0] * 14, y: door.y - house.out[1] * 14, z: 45 } });
  }
  /* The stretch of the lane a point is by: t along it and n across it, from its west end. ux, uy point east. */
  function by(x, y) {
    let best = null, bd = 1e9; for (const e of place().edges) { const t = clamp((x - e.x) * e.ux + (y - e.y) * e.uy, 0, e.len), d = hypot(x - e.x - e.ux * t, y - e.y - e.uy * t); if (d < bd) { bd = d; best = e; } }
    return { ux: best.ux, uy: best.uy, n: (y - best.y) * best.ux - (x - best.x) * best.uy, d: bd };
  }
  /* The way from the middle of the lane to his shutter. */
  const indoors = (x, y) => { const q = by(x, y), h = place().shutter, k = sign((h.y - y) * q.ux - (h.x - x) * q.uy) || -1; return { x: -q.uy * k, y: q.ux * k }; };
  const floor = (x, y, z) => geo.floorAt(x, y, (z === undefined ? geo.world.ground(x, y) : z) + 8);
  const set = (o, x, y) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = floor(x, y); };
  const man = (s) => s.people.find((o) => o.id === s.lane.man);
  const dist = (p, o) => hypot(o.x - p.x, o.y - p.y);
  const off = (from, to) => abs(wrap(atan2(to.y - from.y, to.x - from.x) - from.heading)); // how far round from his nose

  // ---- Small things everybody does ------------------------------------------------
  function doing(s, o, act, secs) { if (o.act !== act) { o.act = act; o.since = s.time; } o.k = secs ? clamp((s.time - o.since) / secs, 0, 1) : 0; }
  const face = (o, a) => { o.heading = wrap(o.heading + clamp(wrap(a - o.heading), -6 * DT, 6 * DT)); o.face = a; };
  const word = (s, text) => { s.lane.word = { text, t: 3.5 }; emit(s, 'word', { x: s.player.x, y: s.player.y, z: s.player.z + 70 }); };
  function knock(s, who, more) { const h = place().shutter, o = who === 'man' ? man(s) : null, q = who === 'answer' || who === 'tom' ? h : o || s.player; emit(s, 'knock', Object.assign({ x: q.x, y: q.y, z: (q.z || 0) + (who === 'answer' ? 0 : 10), id: o ? o.id : 0, by: who, in: who === 'answer', hand: !!(more && (more.slap || more.weak)) }, more)); } // in and hand: what audio.js listens for
  /* His two knocks, and a moment later the small ones from indoors. */
  function call(s, more) { knock(s, 'man', more); s.lane.answer = T.answer; }
  const phase = (s, name) => { s.lane.phase = name; s.lane.t = 0; };
  /* Whatever his body was in the middle of. */
  function rest(p) { Object.assign(p, { state: 'free', t: 0, climb: null, grab: null, reach: null, leap: null, hop: null, arc: null, gather: null, charge: 0, charging: 0, attack: null, buffer: 0, brew: 0, combo: 0, comboT: 0, eat: null, pick: null, ask: 0, vx: 0, vy: 0, vz: 0, speed: 0, turn: 0, brake: 0, sprint: 0, glide: 0, slip: 0, stun: 0, ground: true, stance: 0, rear: 0 }); }

  // ---- The start ------------------------------------------------------------------
  function start(seed) {
    const s = WW.sim.newGame(seed, { mode: 'day', form: 'man' }); for (const k of ['people', 'guards', 'bosses', 'animals', 'carts', 'strays', 'stones', 'litter', 'traps', 'nets', 'flocks']) s[k] = [];
    init(s); if (WW.mod.crowd) WW.mod.crowd.parts(s); return s; // the carts of the town are gone: none of them stays solid
  }
  function init(s) {
    const P = place(), p = s.player, [x, y] = T.start; rest(p); set(p, x, y); p.heading = 0; p.hunger = T.hunger[0]; p.against = null;
    const o = { id: s.next++, group: 'person', kind: 'porter', job: 'mender', look: (WW.rnd(s) * 1e6) | 0, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, r: 10, tall: 66, heading: PI, face: PI, hp: C.people.hp, max: C.people.hp, mode: 'walk', t: 0, speed: 0, carry: 'lantern', knows: 0, gen: 0, from: null, fear: null, lane: 1, name: 'Perkin', act: 'mend', since: s.time, k: 0, maim: 0, asleep: 0, afraid: 0, stagger: 0, held: 0, bitten: 0, air: null, eaten: 0, done: 0, wind: 0, rest: 0, see: 0, path: null };
    set(o, T.step[0], T.step[1]); s.people.push(o);
    const [cx, cy] = T.coach, q = by(cx, cy), a = atan2(q.uy, q.ux);
    s.carts.push({ key: 1000, kind: 'carriage', edge: 0, to: 0, off: 0, x: cx, y: cy, px: cx, py: cy, pa: a, a, vx: 0, vy: 0, v: 0, load: 0, look: (WW.rnd(s) * 1e6) | 0, who: 'carter', driver: true, alone: 0, scent: 0, fright: 0, way: null, d: 0, node: -1, wait: 0, hx: cx + cos(a) * 104, hy: cy + sin(a) * 104, ha: a, rear: 0, loose: null, tame: 0 });
    s.lane = { phase: 'day', t: 0, clock: 0, man: o.id, talks: 0, away: 0, since: 0, tick: 2, answer: 0, beat: { dir: -1, wait: 0 } /* dir: the end he walks to or waits at, -1 west, 1 east */, side: -1, seen: 0, alarm: 0, called: 0, named: 0, calm: 0, press: -1, rear: 0, fright: 0, jaws: 0, choke: 0, passed: 0, high: 0, heard: 0, left: 0, dead: 0, died: 0, quiet: 0, against: null, lost: 0, pieces: 0, shut: 0, tapped: 0, keep: null, end: null, told: 0, answered: 0, lantern: null, word: null, shutter: P.shutter };
  }

  // ---- The day ----------------------------------------------------------------------
  function talking(s, o, press) {
    const L = s.lane, p = s.player, d = dist(p, o);
    if (s.talk) {
      if (d > T.leave) s.talk = null;
      else { s.talk.t += DT; if (press) { s.talk.i++; s.talk.t = 0; if (s.talk.i >= s.talk.lines.length) { s.talk = null; L.talks++; L.since = 0; L.away = 0; } } }
    } else if (press && d < T.talk && L.talks < 3 && (!L.talks || L.away)) {
      s.talk = { id: o.id, name: '', lines: WORDS.talks[L.talks].slice(), i: 0, t: 0 }; if (L.talks === 1) call(s); // "Hear that?"
    }
    const q = s.talk; if (!q) { o.talk = 0; return; }
    const tom = L.talks === WORDS.tom[0] && q.i === WORDS.tom[1]; q.name = tom ? 'Tom' : L.talks === 0 && q.i < WORDS.named ? '' : 'Perkin'; o.talk = tom ? 0 : 1; // he has no name until he has given it
  }
  function day(s, o, press) {
    const L = s.lane, p = s.player, d = dist(p, o); p.hunger = T.hunger[0]; L.since += DT;
    talking(s, o, press);
    if (d > T.away && L.talks) L.away = 1;
    if (s.talk) { face(o, atan2(p.y - o.y, p.x - o.x)); doing(s, o, 'talk'); return; }
    face(o, PI); if ((L.tick -= DT) <= 0) { L.tick = 12; call(s); doing(s, o, 'knock', 0.7); } else if (o.act === 'knock' && s.time - o.since < 0.7) doing(s, o, 'knock', 0.7); else doing(s, o, 'mend');
    if (L.talks === 3 ? L.since >= T.after : L.talks > 0 && (L.since >= T.idle || p.x - o.x > T.far || d > T.lost)) { phase(s, 'bell'); emit(s, 'bell', { n: 0, x: o.x, y: o.y, z: 200 }); }
  }
  /* The bell: three seconds of dark, and his hands are paws. */
  function nightfall(s) {
    const L = s.lane, p = s.player, o = man(s), [x, y] = T.start; rest(p); if (p.form !== 'wolf') WW.become(s, 'wolf'); p.low = 1; p.change = 1; set(p, x, y); p.heading = 0; p.hunger = T.hunger[1]; p.stamina = C.stamina.max;
    s.mode = 'night'; s.night.t = 0; s.talk = null; L.away = 0; phase(s, 'night'); L.clock = 0; L.side = -1;
    if (o.hp <= 0) return; set(o, T.beat[0][0], T.beat[0][1]); o.talk = 0; L.beat = { dir: -1, wait: T.listen }; o.heading = o.face = atan2(indoors(o.x, o.y).y, indoors(o.x, o.y).x); call(s); doing(s, o, 'knock'); word(s, WORDS.nightfall);
  }

  // ---- The night: him ---------------------------------------------------------------
  /* He is on his feet and his own man. */
  const upright = (o) => o.hp > 0 && o.mode === 'walk' && !o.maim && !o.asleep && !o.held && !o.air;
  /* Is he in the way? Also while he scrambles up after being run into: a sprint does not carry the wolf through him. */
  const stands = (s, o) => o.hp > 0 && (o.mode === 'walk' || o.mode === 'down') && !o.maim && !o.asleep && !o.held && !o.air && !s.lane.fright && !s.lane.left && s.lane.calm <= 0;
  const listening = (L) => L.beat.wait > 0 && L.alarm <= 0;
  /* Does he notice the wolf? While he faces the shutter only one that brushes past him upright, or all but steps on him; and never one that creeps up behind his back. */
  function notices(s, o) {
    const L = s.lane, p = s.player, d = dist(p, o), low = p.crouch > 0.5; if (p.hidden) return false; if (listening(L)) return d < (low ? T.touch[0] : T.touch[1]) && abs(p.z - o.z) < 50;
    if (low && off(o, p) > T.sight[1]) return false; return sight(s, o, T.sight[0], T.sight[1]) > 0;
  }
  function crawl(s, o) {
    const q = place().door, L = s.lane; if (o.t < 1) { doing(s, o, 'down'); return; } o.mode = 'crawl';
    if (hypot(q.x - o.x, q.y - o.y) > 8) { doing(s, o, 'crawl'); walk(s, o, q.x, q.y, T.crawl, DT, 2); o.face = o.heading; return; }
    o.speed = 0; face(o, atan2(L.shutter.y - o.y, L.shutter.x - o.x)); doing(s, o, 'tap'); if ((L.tick -= DT) <= 0) { L.tick = 4; call(s, { weak: 1 }); }
  }
  function lantern(s, o) { if (o.carry) { s.lane.lantern = { x: o.x + cos(o.heading) * 16, y: o.y + sin(o.heading) * 16, z: o.z }; o.carry = null; } }
  function him(s, o) {
    const L = s.lane, p = s.player, d = dist(p, o); if (o.stagger > 0) o.stagger = max(0, o.stagger - DT); o.rest = max(0, o.rest - DT);
    if (o.hp <= 0) { doing(s, o, 'dead'); return; }
    if (o.held) { o.wind = 0; doing(s, o, 'jaws', T.dead); return; }
    if (o.maim) { o.wind = 0; o.afraid = 1; lantern(s, o); if (!o.air) crawl(s, o); return; }
    if (o.asleep) { o.wind = 0; o.speed = 0; o.mode = 'down'; doing(s, o, 'sleep'); return; }
    if (o.mode === 'down') { o.wind = 0; o.speed = 0; doing(s, o, 'down'); if (!o.air && o.t > T.up) { o.mode = 'walk'; o.t = 0; } return; }
    if (o.mode === 'in') { doing(s, o, 'in'); return; }
    if (L.fright || L.left) { // home, and the door barred
      const q = place().door; doing(s, o, L.fright ? 'flee' : 'walk'); if (walk(s, o, q.x, q.y, L.fright ? C.people.run : T.pace, DT) < 8) { o.mode = 'in'; o.speed = 0; emit(s, 'shut', { x: q.x, y: q.y, z: 40 }); } o.face = o.heading; return;
    }
    if (L.calm > 0) { // himself again: he stands aside
      L.calm -= DT; const n = indoors(o.x, o.y), q = by(o.x, o.y), k = 34 - q.n * (n.x * -q.uy + n.y * q.ux); if (k > 2) walk(s, o, o.x + n.x * k, o.y + n.y * k, T.pace, DT); else o.speed = 0; face(o, atan2(p.y - o.y, p.x - o.x)); doing(s, o, 'aside', T.calm); if (L.calm <= 0) { o.carry = 'lantern'; L.lantern = null; } return;
    }
    if (L.lantern && !o.carry) { o.carry = 'lantern'; L.lantern = null; }
    if (notices(s, o)) o.see = min(T.see, o.see + DT); else o.see = max(0, o.see - DT);
    if (o.see >= T.see) { if (L.alarm <= 0) say(s, o, WORDS.shout, 3); L.alarm = T.watch; L.seen = 1; } else L.alarm = max(0, L.alarm - DT); o.afraid = L.alarm > 0 ? 1 : 0;
    if (L.alarm > 0) { // the pole across the lane
      o.speed = 0; face(o, atan2(p.y - o.y, p.x - o.x));
      if (o.wind > 0) { doing(s, o, 'strike', T.wind); o.wind -= DT; if (o.wind <= 0) { o.wind = 0; o.rest = T.rest; if (d <= T.reach + 6 && abs(p.z - o.z) < 60 && off(o, p) < 1 && WW.hurtPlayer(s, clamp(p.hp - T.spare, 0, T.harm), o, { push: T.push })) p.hunger = min(T.hunger[2], p.hunger + T.hit); } return; }
      doing(s, o, 'bar'); if (d <= T.reach && abs(p.z - o.z) < 60 && o.rest <= 0 && off(o, p) < 1) o.wind = T.wind; return;
    }
    o.wind = 0; const B = L.beat;
    if (B.wait > 0) { // facing the shutter, waiting for her
      B.wait -= DT; o.speed = 0; const n = indoors(o.x, o.y); face(o, atan2(n.y, n.x)); if (o.act === 'knock' && s.time - o.since < 0.7) doing(s, o, 'knock', 0.7); else doing(s, o, 'listen', T.listen); if (B.wait <= 0) B.dir = -B.dir; return;
    }
    const [x, y] = T.beat[B.dir > 0 ? 1 : 0]; doing(s, o, 'walk'); if (walk(s, o, x, y, T.pace, DT) < 4) { B.wait = T.listen; o.speed = 0; call(s); doing(s, o, 'knock'); } o.face = o.heading;
  }

  // ---- The night: what E does --------------------------------------------------------
  const free = (p) => p.form === 'wolf' && p.ground && p.state === 'free' && !p.attack && !p.eat && !p.hold && !p.drag;
  const behind = (p, o) => upright(o) && dist(p, o) - o.r < 34 && abs(p.z - o.z) < 40 && off(p, o) < 1.4 && off(o, p) > PI - 1.2;
  const nameable = (s, p, o) => { const d = dist(p, o); return !s.lane.called && s.lane.talks > 0 && upright(o) && !s.lane.fright && d >= T.name[0] && d <= T.name[1] && off(p, o) < 0.6 && geo.sees(p.x, p.y, p.z + 40, o.x, o.y, o.z + 50); };
  const frightens = (s, p, o) => { const d = dist(p, o); return upright(o) && !s.lane.fright && d >= T.fright[0] && d <= T.fright[1] && p.speed < 40 && off(p, o) < 0.6 && geo.sees(p.x, p.y, p.z + 40, o.x, o.y, o.z + 50); };
  /* In the jaws, held in front and not at the side: he makes no sound, and his heart drums. */
  function choke(s, o) {
    const L = s.lane, p = s.player; p.attack = null; p.buffer = p.brew = p.charge = p.charging = p.power = p.level = 0; p.hold = { id: o.id, t: 0, bit: 1 }; Object.assign(o, { held: 1, bitten: 1, mode: 'down', t: 0, path: null, kx: 0, ky: 0, wind: 0, speed: 0, stagger: 0.3 });
    L.jaws = 1; L.choke = 0; L.alarm = 0; o.see = 0; emit(s, 'grabbed', { x: o.x, y: o.y, z: o.z + 40, id: o.id, who: o.group, quiet: true });
  }
  /* The jaws are open again, after so long. */
  function loose(s, o) {
    const L = s.lane; L.jaws = 0; if (o.hp <= 0) return;
    if (L.choke >= T.soft) { o.asleep = 1; o.stagger = 0; lantern(s, o); } else { L.alarm = T.watch; L.seen = 1; o.see = T.see; say(s, o, WORDS.shout, 3); }
  }
  function hands(s, o, inp, press) {
    const L = s.lane, p = s.player;
    if (L.jaws) {
      L.choke += DT; if (L.choke >= T.soft && L.choke - DT < T.soft) emit(s, 'asleep', { x: o.x, y: o.y, z: o.z + 40, id: o.id }); // he goes slack: let go now
      if (L.choke >= T.dead) { WW.hurt(s, o, 99, { raw: true, fall: true, quiet: true, how: 'bite' }); WW.moves.release(s); L.jaws = 0; } else if (!inp.use) { WW.moves.release(s); loose(s, o); }
      return;
    }
    if (press && free(p) && behind(p, o)) { L.press = -1; choke(s, o); return; }
    if (press) L.press = 0; if (L.press < 0) return;
    if (inp.use) {
      L.press += DT; if (L.press >= T.hold && free(p) && frightens(s, p, o)) { L.press = -1; L.fright = 1; L.rear = T.rear; L.alarm = 0; o.wind = 0; p.stance = 1; lantern(s, o); emit(s, 'growl', { level: 2, x: p.x, y: p.y, z: p.z + 50 }); }
      return;
    }
    if (L.press < T.tap && free(p) && nameable(s, p, o)) { L.called = L.named = 1; L.calm = T.calm; L.alarm = 0; o.see = 0; o.wind = 0; lantern(s, o); word(s, WORDS.name); }
    L.press = -1;
  }

  // ---- The carriage -----------------------------------------------------------------
  const leave = (s) => { s.lane.left = DT; };
  function coach(s) {
    const L = s.lane, p = s.player, c = s.carts[0]; if (!c) return; c.px = c.x; c.py = c.y; c.pa = c.a;
    if (!L.left) {
      if (!L.heard && L.phase === 'night' && dist(p, c) < T.hear) { L.heard = 1; s.talk = { id: 0, name: '', lines: WORDS.voices.slice(), i: 0, t: 0 }; } // heard and not read: a woman, a man, the woman
      if (s.talk && s.talk.id === 0) { if ((s.talk.t += DT) >= T.line) { s.talk.t = 0; if (++s.talk.i >= s.talk.lines.length) { s.talk = null; leave(s); } } } else if (L.heard || L.clock >= T.coachLeaves) leave(s);
      return;
    }
    L.left += DT; c.v = min(150, c.v + 50 * DT); const q = by(c.x + cos(c.a) * 60, c.y + sin(c.a) * 60); c.a = wrap(c.a + clamp(wrap(atan2(q.uy, q.ux) - c.a), -0.5 * DT, 0.5 * DT)); c.vx = cos(c.a) * c.v; c.vy = sin(c.a) * c.v; c.x += c.vx * DT; c.y += c.vy * DT; c.hx = c.x + cos(c.a) * 104; c.hy = c.y + sin(c.a) * 104; c.ha = c.a;
    if (c.x > 10300) s.carts.length = 0;
  }

  // ---- The fight with himself ---------------------------------------------------------
  function begin(s, o) {
    const L = s.lane, p = s.player; if (p.hold || p.drag) WW.moves.release(s); rest(p); L.jaws = 0; s.talk = null; s.tip = null;
    const level = T.levels.filter((v) => p.hunger >= v).length, need = clamp(T.need[0] + level - (L.talks > 0 ? 1 : 0), T.need[1], T.need[2]);
    // Where he will stand: a hand from the man, on the side he came from, and from there away along the lane
    const q = by(o.x, o.y), side = (p.x - o.x) * q.ux + (p.y - o.y) * q.uy > 0 ? 1 : -1, ax = q.ux * side, ay = q.uy * side;
    let x = o.x + ax * T.close, y = o.y + ay * T.close; if (q.d < 60 && abs(q.n) > 20) { const k = clamp(q.n, -20, 20) - q.n; x += -q.uy * k; y += q.ux * k; }
    const w = geo.push(x, y, p.r, o.z, 46), way = geo.walkable(p.x, p.y, w.x, w.y) ? null : geo.route(p.x, p.y, w.x, w.y, 6000);
    L.against = { part: 'draw', t: 0, k: 0, n: 0, need, slack: 0, idle: 0, turn: 0, swung: 0, dropped: 0, gap: 0, freeze: 0, knocked: 0, ax, ay, path: [[p.x, p.y], ...(way || []).slice(0, -1)], by: [w.x - o.x, w.y - o.y], z0: p.z };
    p.against = { id: o.id, k: 0, head: 0, swing: 0 }; L.calm = L.rear = 0; L.press = -1; phase(s, 'against'); word(s, level > 2 ? WORDS.starving : WORDS.cold);
  }
  /* A point so far (0..1) along the way there. */
  function along(path, k) {
    const l = []; let sum = 0; for (let i = 1; i < path.length; i++) { const d = hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); l.push(d); sum += d; }
    let d = k * sum; for (let i = 0; i < l.length; i++) { if (d <= l[i] || i === l.length - 1) { const u = l[i] ? min(1, d / l[i]) : 1; return [lerp(path[i][0], path[i + 1][0], u), lerp(path[i][1], path[i + 1][1], u)]; } d -= l[i]; }
    return path[path.length - 1];
  }
  const smooth = (u) => u * u * (3 - 2 * u);
  /* One step of holding himself back. held: the stick is away from the body. */
  function struggle(s, o, held) {
    const L = s.lane, A = L.against, p = s.player, starving = p.hunger >= T.levels[2]; A.t += DT;
    if (A.part === 'draw') { if (A.t >= T.draw - 1e-9) { A.part = 'hold'; A.t = 0; emit(s, 'heave', { x: p.x, y: p.y, z: p.z + 30, swing: 0 }); } return; }
    if (A.part !== 'hold') return;
    A.freeze = max(0, A.freeze - DT);
    if (held) { A.idle = 0; A.slack = max(0, A.slack - T.drain * DT); } else if (!A.freeze) A.slack = min(1, A.slack + DT / T.fill[p.hunger < T.levels[0] ? 0 : p.hunger < T.levels[2] ? 1 : 2]);
    if (A.turn > 0) { // the head swings round to the body: hold and you keep your ground
      A.turn = max(0, A.turn - DT); A.gap = held ? 0 : A.gap + DT; if (A.gap > T.grace && !A.dropped) { A.dropped = 1; A.n = max(0, A.n - 1); }
    } else if (held) {
      if (A.k === 0) emit(s, 'heave', { x: p.x, y: p.y, z: p.z + 30, swing: 0 });
      const was = A.k; A.k += DT / (A.n ? T.step1 : T.first); if (was < T.lands && A.k >= T.lands) emit(s, 'paw', { x: p.x, y: p.y, z: p.z, n: A.n });
      if (A.k >= 1 - 1e-9) {
        A.k = 0; A.n++; if (A.n >= A.need) { A.part = 'won'; A.t = 0; A.slack = 0; L.quiet = s.time; phase(s, 'night'); return; }
        if (T.swings[A.swung] === A.n) { A.swung++; A.turn = T.swing; A.gap = A.dropped = 0; emit(s, 'heave', { x: p.x, y: p.y, z: p.z + 30, swing: 1 }); word(s, starving ? WORDS.starving : WORDS.warm); }
      }
    } else { // letting go: a paw that has not landed comes back, one that has stays planted; then he walks back to the man
      A.k = A.k >= T.lands ? T.lands : 0; A.idle += DT; if (A.idle >= T.unheld + T.slide) { A.idle -= T.slide; A.n = max(0, A.n - 1); A.k = 0; }
    }
    if (!A.knocked && A.turn <= 0 && A.n + A.k >= A.need / 2) { A.knocked = 1; A.freeze = T.freeze; L.word = null; knock(s, 'answer'); }
    if (A.slack >= 1 || A.t >= T.end) lose(s, o);
  }
  function lose(s, o) {
    const L = s.lane, A = L.against, p = s.player; A.part = 'lost'; A.t = 0; A.slack = 1; A.k = 0; L.lost = 1; L.word = null; L.keep = { growth: p.growth, might: p.might }; p.against = null; WW.fight.bite(s, o);
  }
  /* Where the wolf is while the fight goes on: it is not body.js that moves him. */
  function stand(s, o) {
    const L = s.lane, A = L.against, p = s.player; p.vx = p.vy = p.vz = p.speed = p.sprint = p.turn = 0; p.state = 'free'; p.ground = true; p.low = 1; p.stance = p.rear = 0; p.attack = null; p.buffer = 0;
    const end = [o.x + A.by[0], o.y + A.by[1]]; // by the body, which may still be sliding from the blow
    if (A.part === 'draw') { const u = smooth(min(1, A.t / T.draw)); [p.x, p.y] = along([...A.path, end], u); p.z = lerp(A.z0, floor(end[0], end[1], o.z), u); }
    else {
      const d = T.back * (A.n + smooth(clamp((A.k - 0.3) / 0.65, 0, 1))), x = end[0] + A.ax * d, y = end[1] + A.ay * d, dx = x - p.x, dy = y - p.y, k = min(1, (60 * DT) / (hypot(dx, dy) || 1)), q = geo.push(p.x + dx * k, p.y + dy * k, p.r, p.z, 46); p.x = q.x; p.y = q.y; p.z = geo.floorAt(p.x, p.y, p.z + 8);
    }
    p.heading = wrap(p.heading + clamp(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading), -8 * DT, 8 * DT));
    const q = p.against; q.k = A.part === 'hold' ? A.k : 0; q.swing = A.turn > 0 ? 1 - A.turn / T.swing : 0; q.head = A.part === 'draw' ? 0.6 * smooth(min(1, A.t / T.draw)) : clamp(0.4 + 0.6 * A.slack + 0.3 * sin(PI * q.swing), 0, 1);
  }
  /* A meal nobody could stop: three pulls, and then he is whole and full, no stronger than before. */
  function eaten(s) {
    const L = s.lane, p = s.player, K = L.keep; p.growth = K.growth; p.might = K.might; s.fx = s.fx.filter((f) => f.k !== 'grow');
    if (!L.pieces && (!p.eat || p.eat.n >= T.pulls)) L.pieces = 1;
    if (L.pieces) { p.hp = WW.maxHp(p); p.hunger = 0; }
  }

  // ---- The morning -----------------------------------------------------------------------
  const outcome = (L, o) => (o.hp <= 0 ? (L.lost ? 'ate' : 'spared') : o.maim ? 'hurt' : o.asleep ? 'sleep' : L.fright ? 'fright' : L.named ? 'named' : L.passed || L.heard ? 'round' : 'waited');
  function morning(s, o) {
    const L = s.lane, p = s.player, end = (L.end = outcome(L, o)); if (p.hold || p.drag) WW.moves.release(s); rest(p); if (p.form !== 'man') WW.become(s, 'man'); p.low = 0; p.change = 0; if (L.lost) p.hp = WW.maxHp(p); p.against = null; p.stamina = C.stamina.max; set(p, T.dawn[0], T.dawn[1]); p.heading = PI;
    s.mode = 'day'; s.talk = null; s.tip = null; s.said = []; s.carts.length = 0; L.word = null; L.jaws = 0; L.alarm = L.calm = L.rear = 0; L.tick = 3; L.answer = 0; phase(s, 'morning');
    if (o.hp <= 0) { o.sheet = end === 'spared' ? 1 : 0; if (end === 'spared') L.lantern = { x: o.x + cos(o.heading) * 30, y: o.y + sin(o.heading) * 30, z: o.z }; doing(s, o, 'dead'); return; }
    set(o, T.step[0], T.step[1]); o.mode = 'walk'; o.asleep = 0; o.afraid = 0; o.see = 0; o.wind = 0; o.carry = 'lantern'; L.lantern = null; const n = indoors(o.x, o.y); o.heading = o.face = end === 'named' ? atan2(-n.y, -n.x) : 0;
    doing(s, o, { sleep: 'throat', hurt: 'sit', fright: 'stand', named: 'sit' }[end] || 'yawn'); if (end === 'fright') { const q = place().door; set(o, q.x, q.y); o.carry = null; }
  }
  function dawn(s, o, press) {
    const L = s.lane, p = s.player, end = L.end, line = WORDS.morning[end], d = dist(p, o);
    if (o.hp > 0) {
      if (line && !L.told && d < 200) { L.told = 1; say(s, o, line, 4); }
      if (s.talk) { s.talk.t += DT; if (d > T.leave || press) s.talk = null; } else if (press && line && d < T.talk) s.talk = { id: o.id, name: 'Perkin', lines: [line], i: 0, t: 0 };
      if ((L.tick -= DT) <= 0) { L.tick = 7; if (end === 'hurt') { doing(s, o, 'slap'); o.since = s.time; call(s, { slap: 1 }); } else call(s, end === 'fright' ? { weak: 1 } : undefined); }
    } else {
      if (end === 'spared' && !L.answered && press && dist(p, L.shutter) < T.talk) { L.answered = 1; knock(s, 'tom'); }
      if (!L.answered && (L.tick -= DT) <= 0) { L.tick = end === 'ate' ? 3 : 4; knock(s, 'answer'); }
    }
  }

  // ---- One step ---------------------------------------------------------------------------
  const STILL = ['x', 'y', 'run', 'jump', 'drop', 'use', 'claw', 'attack', 'heavy', 'bite', 'dodge', 'change', 'stance', 'howl', 'rush'];
  const still = (inp) => { for (const k of STILL) inp[k] = k === 'x' || k === 'y' ? 0 : false; };
  function step(s, inp) {
    const L = s.lane, p = s.player, o = man(s), press = !!inp.use && !s.prev.use; L.t += DT; o.t += DT; o.talk = 0; if (L.word && (L.word.t -= DT) <= 0) L.word = null; if (L.answer > 0 && (L.answer -= DT) <= 0) { L.answer = 0; knock(s, 'answer'); }
    inp.change = false; coach(s);
    if (L.phase === 'day') day(s, o, press);
    else if (L.phase === 'bell') { if (L.t >= T.bell) nightfall(s); else still(inp); }
    else if (L.phase === 'end') still(inp);
    else if (L.phase === 'morning') { dawn(s, o, press); inp.use = false; }
    else {
      L.clock += DT; s.night.t = L.clock; if (L.rear > 0) { L.rear -= DT; p.stance = L.rear > 0 ? 1 : 0; }
      if (L.phase === 'against') {
        const A = L.against; him(s, o);
        if (A.part === 'lost') { if (p.eat && p.eat.n < T.pulls) still(inp); return; }
        const m = hypot(inp.x || 0, inp.y || 0), held = m > 0.5 && (inp.x * A.ax + inp.y * A.ay) / m > 0.5 - 1e-9; still(inp); struggle(s, o, held); return;
      }
      if (!L.lost) p.hunger = min(T.hunger[2], p.hunger + T.rise * DT);
      if (o.hp > 0) { hands(s, o, inp, press); inp.use = false; if (L.jaws) still(inp); } // E is never the wolf's own while the man lives, and in the jaws nothing else is either
      him(s, o); if (o.hp <= 0 && !L.against) still(inp); // the head goes down by itself
    }
  }
  function late(s, inp) {
    const L = s.lane, p = s.player, o = man(s);
    if (o.hp <= 0 && !L.dead) { L.dead = 1; L.died = s.time; L.jaws = 0; s.talk = null; lantern(s, o); emit(s, 'heartstop', { x: o.x, y: o.y, z: o.z + 20, id: o.id }); }
    if (L.phase === 'night' || L.phase === 'against' || L.phase === 'day' || L.phase === 'bell') {
      if (o.hp <= 0 && !L.against) {
        if (L.phase === 'day' || L.phase === 'bell') nightfall(s); // only force can do this by day
        if (p.drag) WW.moves.release(s); p.eat = p.pick = null; p.ask = p.buffer = 0; s.fx = s.fx.filter((f) => f.id !== o.id || (f.k !== 'drag' && f.k !== 'letgo'));
        if (!o.air && (!p.attack && p.ground || s.time - L.died > 2)) begin(s, o);
      } else if (o.hp <= 0 && !L.lost && p.eat && p.eat.id === o.id && !p.pick) { // E tapped on him: his eyes, never a meal
        p.eat = null; o.eaten = 0; if (!L.shut) { L.shut = 1; L.tapped = L.quiet = s.time; emit(s, 'lids', { x: o.x, y: o.y, z: o.z + 10, id: o.id }); }
      }
      if (o.hp <= 0 && !L.lost) s.fx = s.fx.filter((f) => f.id !== o.id || f.k !== 'eat'); // no meal is heard before there is one
    }
    if (L.tapped && s.time - L.tapped >= 0.8) { L.tapped = 0; knock(s, 'wolf'); }
    if (L.jaws && !p.hold) loose(s, o);
    if (L.against) {
      const A = L.against; if (A.part === 'draw' || A.part === 'hold') stand(s, o); else if (A.part === 'won' && p.against) { p.against.head = max(0, p.against.head - 2 * DT); p.against.k = p.against.swing = 0; if (p.against.head <= 0) p.against = null; }
      if (L.lost) { eaten(s); if (L.phase === 'against' && !p.eat) phase(s, 'night'); }
    }
    if (L.phase === 'night') {
      // He cannot be passed while he stands there watching: not on either side of him, only from a roof or a wall above him, never by a leap from the street
      const q = by(o.x, o.y), rel = (p.x - o.x) * q.ux + (p.y - o.y) * q.uy, near = abs(by(p.x, p.y).n) < T.side && by(p.x, p.y).d < T.side, over = p.z - o.z >= T.over;
      if (p.ground || p.state === 'climb' || p.state === 'hang') L.high = over ? 1 : 0; // what he last stood on or held to
      if (!stands(s, o) || listening(L) || over && L.high || !near || abs(rel) > 200) L.side = sign(rel) || L.side;
      else if (rel * L.side < T.block) { const k = L.side * T.block - rel, w = geo.push(p.x + q.ux * k, p.y + q.uy * k, p.r, p.z, 46), v = p.vx * q.ux + p.vy * q.uy; p.x = w.x; p.y = w.y; if (v * L.side < 0) { p.vx -= q.ux * v; p.vy -= q.uy * v; p.speed = hypot(p.vx, p.vy); } }
      if (upright(o) && !L.left && rel > 40) L.passed = 1;
      // The morning: when the carriage has been gone a while, he has gone in and nothing is in the wolf's jaws, and at the latest at first light
      const home = !(o.hp > 0 && !o.maim && !o.asleep && !L.fright && o.mode !== 'in'), idle = !L.jaws && !p.eat && !p.hold && !p.drag, settled = o.hp > 0 || !!L.against && (L.lost || s.time - L.quiet > T.linger[L.shut]); // after a win there is time to walk back to him
      if (L.left > T.gone && settled && (home && idle || L.clock >= T.latest)) morning(s, o);
    } else if (L.phase === 'morning' && p.x < T.out) { s.talk = null; phase(s, 'end'); }
    s.tip = prompt(s, o); if (WW.mod.crowd) WW.mod.crowd.parts(s);
  }
  /* The one thing worth pressing now, instead of whatever moves.js would say. */
  function prompt(s, o) {
    const L = s.lane, p = s.player, d = dist(p, o);
    if (L.phase === 'day') return s.talk || d < T.talk && L.talks < 3 && (!L.talks || L.away) ? TIP.talk : null;
    if (L.phase === 'against') return L.against.part === 'hold' ? TIP.away : null;
    if (L.phase === 'morning') return o.hp > 0 ? (!s.talk && WORDS.morning[L.end] && d < T.talk ? TIP.talk : null) : L.end === 'spared' && !L.answered && dist(p, L.shutter) < T.talk ? TIP.knock : null;
    if (L.phase !== 'night' || !free(p)) return null;
    if (o.hp <= 0) return !L.lost && !L.shut && d < 66 && abs(p.z - o.z) < 50 ? TIP.lids : null;
    return behind(p, o) ? TIP.choke : nameable(s, p, o) ? TIP.name : frightens(s, p, o) ? TIP.fright : null;
  }

  WW.mod.lane = { init, step, late };
  WW.lane = { start, TUNE: T, WORDS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
