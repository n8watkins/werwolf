/* Scripted players for Perkin's lane, by keys alone: the five ways, somebody clumsy, somebody idle, somebody who hammers, and somebody who tries to break it.
 *   node tests/lane.bots.js          plays them all and prints what became of each
 * lane.test.js takes the same hands from here. */
for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood', 'lane']) require('../js/' + f + '.js');
const WW = globalThis.WW, { geo, sim } = WW, { hypot } = Math, T = WW.lane.TUNE;
if (!geo.world || !geo.world.houses) WW.buildWorld(7);

// ---- Hands ----------------------------------------------------------------------
const logs = new WeakMap(), log = (s) => logs.get(s) || (logs.set(s, []), logs.get(s));
const step = (s, inp) => { sim.step(s, inp || {}); for (const f of s.fx) log(s).push(Object.assign({ at: s.time }, f)); return s; };
const run = (s, secs, inp) => { for (let i = 0; i < Math.round(secs * 60); i++) step(s, typeof inp === 'function' ? inp(i, s) : inp); return s; };
/* Until something is so; false when it never was. */
const until = (s, ok, secs, inp) => { for (let i = 0; i < Math.round(secs * 60); i++) { if (ok(s)) return true; step(s, typeof inp === 'function' ? inp(i, s) : inp); } return !!ok(s); };
const man = (s) => s.people.find((o) => o.id === s.lane.man);
const far = (p, o) => hypot(o.x - p.x, o.y - p.y);
const toward = (s, x, y, more) => { const p = s.player, d = hypot(x - p.x, y - p.y) || 1; return Object.assign({ x: (x - p.x) / d, y: (y - p.y) / d }, more); };
/* Walks there along the streets. */
function goto(s, x, y, more, near, secs) {
  const p = s.player, way = geo.walkable(p.x, p.y, x, y) ? [[x, y]] : geo.route(p.x, p.y, x, y, 9000) || [[x, y]]; let i = 0;
  return until(s, () => far(p, { x, y }) < (near || 20), secs || 30, () => { while (i < way.length - 1 && hypot(way[i][0] - p.x, way[i][1] - p.y) < 30) i++; return toward(s, way[i][0], way[i][1], more); });
}
/* Somewhere else at once, for a test that begins in the middle. */
const put = (s, x, y, heading) => { const p = s.player; p.x = p.px = x; p.y = p.py = y; p.z = p.pz = geo.floorAt(x, y, geo.world.ground(x, y) + 8); if (heading !== undefined) p.heading = heading; p.vx = p.vy = p.speed = 0; };
const place = (o, x, y) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = geo.floorAt(x, y, geo.world.ground(x, y) + 8); };
const face = (s, o) => { const p = s.player; p.heading = Math.atan2(o.y - p.y, o.x - p.x); };
const tapE = (s) => { run(s, 0.1, (i) => ({ use: i === 0 })); run(s, 0.05); return s; };
const click = (s, more) => run(s, 0.4, (i) => (i === 0 ? Object.assign({ attack: true }, more) : {}));

// ---- The day ----------------------------------------------------------------------
/* Up to him, a talk, and off again. */
function talk(s) {
  const p = s.player, o = man(s), was = s.lane.talks, lines = [];
  if (p.x < 9000) goto(s, 9020, 6932); goto(s, o.x - 55, o.y + 8, {}, 20);
  for (let i = 0; i < 8 && s.lane.talks === was; i++) { tapE(s); if (s.talk) lines.push((s.talk.name ? s.talk.name + ': ' : '') + s.talk.lines[s.talk.i]); run(s, 0.4); }
  return lines;
}
const walkOff = (s) => goto(s, 8850, 6937, {}, 20);
function day(s, talks) { const lines = []; for (let i = 0; i < (talks === undefined ? 3 : talks); i++) { if (i) walkOff(s); lines.push(talk(s)); } return lines; }
/* The day with all its talks (or fewer), until the wolf stands in the night. */
function night(seed, talks) { const s = WW.lane.start(seed || 7); day(s, talks); until(s, () => s.lane.phase === 'night', 100, {}); return s; }

// ---- The night ----------------------------------------------------------------------
const waiting = (s, end) => s.lane.beat.wait > 0 && s.lane.alarm <= 0 && (end === undefined || (s.lane.beat.dir > 0) === (end > 0));
const walking = (s, dir) => s.lane.beat.wait <= 0 && s.lane.beat.dir === dir && s.lane.alarm <= 0;
/* Behind his back while he walks east, and past him low while he listens at the far end. */
function creepPast(s) {
  const p = s.player, o = man(s);
  until(s, () => walking(s, 1), 30, {}); until(s, () => waiting(s, 1), 8, () => (far(p, o) > 130 ? toward(s, o.x, o.y) : { drop: true }));
  const side = o.y + 27; goto(s, o.x - 50, o.y + 36, { drop: true }, 14, 3); goto(s, o.x + 20, side - 4, { drop: true }, 14, 4); return goto(s, o.x + 130, o.y - 10, { drop: true }, 20, 4);
}
/* Up the north wall, along the roofs behind his house, and down beyond him. */
function overRoofs(s) {
  const p = s.player; until(s, () => walking(s, 1), 30, {}); goto(s, 9100, 6912, {}, 12, 8);
  until(s, () => p.x > 9420 && p.ground, 9, (i) => (p.z > 80 && p.state === 'free' && p.ground ? { x: 0.98, y: -0.19 } : { x: 0.15, y: -0.99, run: true, jump: i % 30 < 18 }));
  return until(s, () => p.ground && p.z < 40 && p.x > 9420, 8, () => (p.state === 'hang' ? { drop: true } : toward(s, 9450, 6884))); // with ledges he catches the eave on the way down, and lets go
}
/* To the carriage, and stand there till it is gone and the morning comes. */
function carriage(s) { if (s.lane.phase === 'night' && !s.lane.left && !s.lane.heard) goto(s, 9440, 6852, {}, 20, 12); return until(s, () => s.lane.phase === 'morning', 260, {}); }
/* West, past what he did, to the end. */
const home = (s) => { const p = s.player; return until(s, () => s.lane.phase === 'end', 30, () => (p.x > 9000 ? toward(s, 8990, 6937) : { x: -1, y: 0 })); };
/* Up behind him, as close as the jaws reach: after him while he walks east, and in from behind while he listens at the far end. */
function creepBehind(s) {
  const p = s.player, o = man(s); until(s, () => walking(s, 1), 30, {});
  until(s, () => waiting(s, 1), 8, () => (far(p, o) > 110 ? toward(s, o.x, o.y) : {}));
  return until(s, () => s.tip && /choke/.test(s.tip.text), 4, () => toward(s, o.x, o.y + 30, { drop: true }));
}
/* Where he can be got at: up to him from the west, this near. */
function near(s, d) { const p = s.player, o = man(s); until(s, () => walking(s, 1), 30, {}); return until(s, () => far(p, o) <= d, 10, () => toward(s, o.x, o.y)); }
/* The stick as it has to be held in the fight, and the other ways. */
const away = (s) => { const A = s.lane.against; return A ? { x: A.ax, y: A.ay } : {}; };
/* Kills him with two claws and waits till the head is down. */
function kill(s) { const o = man(s); near(s, 55); for (let i = 0; i < 6 && o.hp > 0; i++) { face(s, o); click(s, { x: 0, y: 0 }); } until(s, () => s.lane.against && s.lane.against.part === 'hold', 6, {}); return s; }
/* Holds away until it is over one way or the other. How long it took. */
function hold(s) { const A = s.lane.against, from = s.time; until(s, () => A.part !== 'hold', 20, () => away(s)); return s.time - from; }

// ---- The players ------------------------------------------------------------------
const BOTS = {
  'way 1: past him while he listens': (s) => { creepPast(s); carriage(s); },
  'way 1: over the roofs': (s) => { overRoofs(s); carriage(s); },
  'way 2: frighten him': (s) => { const o = man(s); near(s, 170); face(s, o); run(s, 0.3); face(s, o); run(s, 1, { use: true }); run(s, 3); carriage(s); },
  'way 3: put him to sleep': (s) => { creepBehind(s); run(s, 3, { use: true }); run(s, 2); carriage(s); },
  'way 4: call his name': (s) => { const o = man(s); near(s, 160); face(s, o); tapE(s); run(s, 0.8); goto(s, o.x + 60, o.y + 25, {}, 25, 4); carriage(s); },
  'way 5: kill, hold back': (s) => { kill(s); hold(s); run(s, 1); const o = man(s); goto(s, o.x + s.lane.against.ax * 36, o.y + s.lane.against.ay * 36, {}, 12, 4); face(s, o); tapE(s); run(s, 1.5); carriage(s); },
  'way 5: kill, let go': (s) => { kill(s); run(s, 4); until(s, () => s.player.eat === null, 12, (i, st) => (st.player.eat && st.player.eat.n >= 3 ? { x: -1, y: 0 } : {})); carriage(s); },
  clumsy: (s) => {
    const p = s.player, o = man(s); until(s, () => walking(s, -1), 30, {}); run(s, 5, () => toward(s, o.x, o.y, { run: true })); // straight into him, three times if need be
    for (let i = 0; i < 2 && !o.maim; i++) { goto(s, 8900, 6937, {}, 30, 4); run(s, 2.5, () => toward(s, o.x, o.y, { run: true })); }
    run(s, 1, {}); goto(s, o.x - 36, o.y, {}, 14, 4); for (let i = 0; i < 4 && o.hp > 0; i++) { face(s, o); click(s); } // and once more, without meaning it
    until(s, () => s.lane.against, 8, {});
    until(s, () => s.lane.against && s.lane.against.part === 'hold', 6, {}); run(s, 0.8, { x: 0, y: -1 }); until(s, () => s.lane.against.part !== 'hold', 20, () => away(s)); run(s, 1); carriage(s);
  },
  'does nothing at night': (s) => { until(s, () => s.lane.phase === 'morning', 260, {}); },
  'hammers keys': (s) => {
    let seed = 99; const r = () => ((seed = (seed * 48271) % 2147483647) / 2147483647), B = ['run', 'jump', 'drop', 'use', 'claw', 'attack', 'heavy', 'bite', 'dodge', 'change', 'stance', 'howl', 'rush']; let inp = {};
    until(s, () => s.lane.phase === 'morning', 260, (i) => { if (i % 7 === 0) { inp = { x: r() * 2 - 0.8, y: r() * 2 - 1 }; for (const k of B) inp[k] = r() < 0.25; } return inp; });
    run(s, 10, (i) => ({ use: i % 8 < 4, attack: i % 5 === 0, jump: i % 30 === 0 }));
  },
  'tries to kill him by day': (s) => { carriage(s); }, // what he does by day is dayBreaker, below
  'drags the body away': (s) => { kill(s); hold(s); run(s, 0.5); const o = man(s); goto(s, o.x + 25, o.y, {}, 12, 4); face(s, o); run(s, 0.4, { use: true }); run(s, 6, { use: true, x: -1, y: 0.1 }); carriage(s); },
  'throws him': (s) => { const o = man(s), p = s.player; near(s, 80); face(s, o); o.hp = 5; o.held = 1; o.mode = 'down'; p.hold = { id: o.id, t: 0 }; run(s, 0.3); click(s, { x: 0, y: 1 }); run(s, 3); if (s.lane.against) until(s, () => s.lane.against.part !== 'hold', 20, () => away(s)); carriage(s); },
  'changes shape in the middle': (s) => { run(s, 2, (i) => ({ change: i % 20 === 0 })); kill(s); until(s, () => s.lane.against.part !== 'hold', 20, (i) => Object.assign({ change: i % 20 === 0, howl: i % 15 === 0 }, away(s))); run(s, 1); carriage(s); },
  'climbs off': (s) => { run(s, 1.2, { x: 0, y: -1, run: true }); run(s, 6, (i) => ({ x: -0.3, y: -1, run: true, jump: i % 40 < 20 })); until(s, () => s.lane.phase === 'morning', 260, {}); },
  'lets him see him and waits': (s) => { const o = man(s); until(s, () => walking(s, -1), 30, {}); run(s, 2, () => toward(s, o.x, o.y)); until(s, () => s.lane.phase === 'morning', 260, () => (far(s.player, o) > 90 && o.mode === 'walk' ? toward(s, o.x, o.y) : {})); },
  'comes back after the carriage has left': (s) => { goto(s, 8690, 6937, {}, 20, 5); until(s, () => s.lane.left > 1, 200, {}); goto(s, 9420, 6857, {}, 20, 12); until(s, () => s.lane.phase === 'morning', 100, {}); },
  'starves on the way': (s) => { until(s, () => s.player.hunger >= T.hunger[2], 145, {}); kill(s); hold(s); run(s, 1); carriage(s); },
  'tries to die': (s) => { const p = s.player, o = man(s); p.hp = 14; run(s, 25, () => (far(p, o) > 45 ? toward(s, o.x, o.y) : {})); carriage(s); },
};
/* The day's own breaker: everything a man has, at Perkin. */
function dayBreaker(s) { const o = man(s); goto(s, 9020, 6932); goto(s, o.x - 30, o.y, {}, 20); run(s, 4, (i) => ({ attack: i % 6 === 0, claw: true, heavy: i % 9 === 0, change: i % 40 === 0, howl: i % 25 === 0, jump: i % 50 === 0, x: i % 120 < 60 ? 0.3 : -0.3 })); day(s); until(s, () => s.lane.phase === 'night', 100, {}); }

/* One player from start to end. What became of him. */
function play(name, seed) {
  const bot = BOTS[name]; let s;
  if (name === 'tries to kill him by day') { s = WW.lane.start(seed || 7); dayBreaker(s); } else s = night(seed);
  bot(s); if (s.lane.phase === 'morning') { run(s, 0.5); home(s); }
  const o = man(s), L = s.lane, A = L.against, p = s.player;
  return { name, s, phase: L.phase, end: L.end, night: +L.clock.toFixed(1), fight: A ? A.part + ' of ' + A.need : '-', man: o.hp <= 0 ? 'dead' : o.maim ? 'maimed' : o.asleep ? 'asleep' : 'alive', heard: L.heard, hp: Math.round(p.hp), shut: L.shut };
}
module.exports = { WW, geo, sim, T, BOTS, log, step, run, until, man, far, toward, goto, put, place, face, tapE, click, talk, walkOff, day, night, waiting, walking, creepPast, overRoofs, carriage, home, creepBehind, near, away, kill, hold, play };

if (require.main === module) {
  console.log(['player', 'phase', 'ending', 'night s', 'fight', 'man', 'heard', 'wolf hp'].join(' | '));
  for (const name of Object.keys(BOTS)) { const r = play(name); console.log([r.name, r.phase, r.end, r.night, r.fight, r.man, r.heard, r.hp].join(' | ')); }
  const idle = WW.lane.start(7); run(idle, 300, {}); console.log('touches nothing at all | ' + idle.lane.phase + ' | - (no clock by day: it waits for him)');
}
