/* The rules of Perkin's lane (LANE.md), played by keys on the real step. The hands and the players are in lane.bots.js. */
const test = require('node:test'), assert = require('node:assert'), K = require('./lane.bots.js');
const { WW, geo, sim, T, BOTS, log, step, run, until, man, far, toward, goto, put, place, face, tapE, click, talk, walkOff, day, night, waiting, walking, creepPast, overRoofs, carriage, home, creepBehind, near, away, kill, hold, play } = K, { hypot, abs } = Math;
const events = (s, k) => log(s).filter((f) => f.k === k), count = (s, k) => events(s, k).length;
const copy = (s) => JSON.parse(JSON.stringify(s));
/* In the night, he dead and the fight about to be held: the wolf put beside him and the blow given by the rules. */
function fight(o) {
  const q = o || {}, s = night(q.seed || 7, q.talks), p = s.player, m = man(s); if (q.man) place(m, ...q.man); put(s, ...(q.wolf || [m.x - 40, m.y]), 0);
  if (q.hunger) p.hunger = q.hunger; WW.hurt(s, m, 99, { raw: true, heavy: true, fall: true }); assert.equal(m.hp, 0);
  return s;
}
const part = (s) => s.lane.against && s.lane.against.part, holding = (s) => until(s, () => part(s) === 'hold', 6, {});
const over = (s, inp) => until(s, () => part(s) === 'won' || part(s) === 'lost', 22, inp || {});

test('the start: Tom at the west end, one man on his step, and nobody else, ever', () => {
  const s = WW.lane.start(7), p = s.player, o = man(s);
  assert.deepEqual([p.x, p.y, p.form, s.mode, s.lane.phase, p.hunger], [...T.start, 'man', 'day', 'day', 30]);
  assert.deepEqual([s.people.length, o.name, o.lane, o.carry, o.hp], [1, 'Perkin', 1, 'lantern', 18]);
  assert.ok(geo.clear(o.x, o.y, o.r, o.z, o.tall), 'he stands free'); assert.ok(geo.route(p.x, p.y, o.x, o.y, 9000), 'and can be reached');
  run(s, 10, {}); for (const k of ['guards', 'bosses', 'animals', 'strays']) assert.equal(s[k].length, 0, k); assert.equal(s.carts.length, 1); assert.equal(s.carts[0].kind, 'carriage'); assert.equal(s.carts[0].who, 'carter'); assert.equal(geo.moving.length, 2, 'only the carriage and its horse are in the way');
  assert.ok(count(s, 'knock') >= 2); assert.ok(events(s, 'knock').some((f) => f.by === 'answer'), 'she knocks back'); assert.equal(s.lane.phase, 'day', 'no clock by day');
});
test('three talks, each after a walk off and back, by E and not by holding it', () => {
  const s = WW.lane.start(7), lines = day(s, 1);
  assert.deepEqual(lines[0], ["You've not eaten.", "Here. It's yesterday's.", 'Perkin: Perkin. Sit a while.', 'Perkin: No, keep it. You can owe me.']); assert.equal(s.lane.talks, 1);
  tapE(s); assert.equal(s.talk, null, 'not again without going away'); assert.equal(s.tip, null);
  walkOff(s); const o = man(s); goto(s, o.x - 55, o.y + 8); run(s, 3, { use: true }); assert.equal(s.lane.talks, 1); assert.equal(s.talk.i, 0, 'a held E moves nothing on');
  goto(s, 8850, 6937); assert.equal(s.talk, null, 'walking away breaks it off'); assert.equal(s.lane.talks, 1);
  const two = talk(s); assert.deepEqual(two, ['Perkin: Hear that?', "Perkin: That's my Joan. She knocks back.", "Perkin: She'll not sleep till she's heard me.", 'Perkin: Have you one?']);
  walkOff(s); const three = talk(s); assert.equal(three[1], 'Tom: My boy. Kester.'); assert.ok(three[3].endsWith('Stay in after the bell.'));
  until(s, () => s.lane.phase === 'bell', 6, {}); assert.equal(count(s, 'bell'), 1); const rang = s.time; until(s, () => s.lane.phase === 'night', 5, { x: 1 }); assert.ok(abs(s.time - rang - 3) < 0.05, 'three seconds of dark');
  const p = s.player; assert.deepEqual([p.form, s.mode, p.hunger > 61.9], ['wolf', 'night', true]); assert.ok(far(p, { x: T.start[0], y: T.start[1] }) < 1, 'at the west end'); assert.equal(s.lane.word.text, 'There is a carriage. Listen.');
});
test('whoever skips the other talks hears the bell anyway, by waiting or by walking far up the lane', () => {
  for (const skip of [(s) => run(s, T.idle + 1, {}), (s) => goto(s, 9700, 6806, {}, 30, 20)]) { const s = WW.lane.start(7); day(s, 1); assert.equal(s.lane.phase, 'day'); skip(s); assert.notEqual(s.lane.phase, 'day'); }
  const s = WW.lane.start(7); run(s, 200, {}); assert.equal(s.lane.phase, 'day', 'before the first talk time waits');
});
test('a night of nothing: he walks and knocks, the carriage leaves at 150 s, he goes in, and it is morning', () => {
  const s = night(7), t = s.time, p = s.player; let low = 999; assert.ok(until(s, () => (low = Math.min(low, p.hp), s.lane.phase === 'morning'), 200, {}));
  assert.equal(s.lane.end, 'waited'); assert.ok(s.time - t > T.coachLeaves && s.time - t < 175, 'after ' + (s.time - t)); assert.equal(s.player.starve, 0); assert.equal(count(s, 'shut'), 1, 'he barred his door'); assert.ok(low >= T.spare); assert.equal(s.lane.heard, 0); assert.equal(s.over, null);
});
test('he cannot be passed: not walking, not sprinting, on neither side', () => {
  for (const side of [-27, 0, 27]) for (const quick of [false, true]) {
    const s = night(7), p = s.player, o = man(s); until(s, () => walking(s, -1), 30, {}); put(s, o.x - 120, o.y + 20 + side * 0.9);
    let past = -999; const rel = () => (p.x - o.x) * 0.98 - (p.y - o.y) * 0.19; for (let i = 0; i < 90 && o.hp > 0 && !o.maim; i++) { step(s, { x: 0.98, y: -0.19 + side / 200, run: quick }); past = Math.max(past, rel()); }
    assert.ok(past < 0, `${quick ? 'sprinting' : 'walking'} at him (${side}): got ${past | 0} past`); assert.equal(s.lane.passed, 0);
  }
});
test('the shutter wait lets a creeping wolf by, and so do the roofs, with either way of climbing', () => {
  const a = night(7); creepPast(a); assert.ok(a.player.x > man(a).x + 60, 'at ' + a.player.x); assert.equal(a.lane.passed, 1); assert.equal(a.lane.seen, 0); assert.equal(a.player.hp, 100);
  for (const ledges of [0, 1]) { const was = WW.CONFIG.climb.ledges; WW.CONFIG.climb.ledges = ledges; const s = night(7); assert.ok(overRoofs(s), 'down at ' + [s.player.x | 0, s.player.y | 0, s.player.z | 0]); assert.equal(s.lane.passed, 1); assert.equal(s.lane.seen, 0); WW.CONFIG.climb.ledges = was; }
});
test('nor by a leap from the street, running or walking, though it goes over his head', () => {
  for (const quick of [true, false]) {
    const s = night(7), p = s.player, o = man(s); until(s, () => walking(s, -1), 30, {}); put(s, o.x - 140, o.y);
    const rel = () => (p.x - o.x) * 0.98 - (p.y - o.y) * 0.19; let past = -999, high = 0;
    for (let i = 0; i < 200; i++) { step(s, toward(s, o.x + 200, o.y, { run: quick, jump: i % 40 < 30 })); past = Math.max(past, rel()); high = Math.max(high, p.z - o.z); }
    assert.ok(high >= T.over, 'he did leap higher than the man: ' + high); assert.ok(past < 0, `${quick ? 'running' : 'walking'}: got ${past | 0} past`); assert.equal(s.lane.passed, 0);
  }
});
test('seen: the pole across the lane, one shout, a prod that never takes him under 10, and hunger with it', () => {
  const s = night(7), p = s.player, o = man(s); until(s, () => walking(s, -1), 30, {}); put(s, o.x - 40, o.y); const h = p.hunger; run(s, 3, {});
  assert.equal(o.act === 'bar' || o.act === 'strike', true, o.act); assert.equal(s.lane.seen, 1); assert.ok(log(s).some((f) => f.k === 'hurt' && f.n === 6)); assert.ok(p.hunger > h + 8); assert.ok(s.lane.seen);
  assert.equal(s.said.length <= 1, true); p.hp = 13; run(s, 12, () => (far(p, o) > 45 ? toward(s, o.x, o.y) : {})); assert.ok(p.hp >= 10, 'hp ' + p.hp); assert.equal(s.over, null); assert.ok(p.hunger <= 98);
});
test('one claw only puts him down: he crawls for the shutter and taps; the second blow kills', () => {
  const s = night(7), o = man(s); near(s, 55); face(s, o); click(s); assert.deepEqual([o.hp, o.maim], [1, 1]); assert.equal(s.lane.against, null);
  const x = o.x; run(s, 4, {}); assert.equal(o.act === 'crawl' || o.act === 'tap', true, o.act); assert.ok(o.x < x - 20, 'towards his door'); assert.equal(o.hp, 1);
  until(s, () => o.act === 'tap', 20, {}); run(s, 5, {}); assert.ok(events(s, 'knock').some((f) => f.weak));
  put(s, o.x - 36, o.y); face(s, o); click(s); assert.equal(o.hp, 0); assert.equal(count(s, 'heartstop'), 1); assert.ok(until(s, () => !!s.lane.against, 3, {}));
});
test('running him down three times maims him, and does not kill', () => {
  const s = night(7), p = s.player, o = man(s); let n = 0;
  for (let i = 0; i < 6 && !o.maim; i++) { until(s, () => o.mode === 'walk', 5, {}); put(s, o.x - 150, o.y, 0); const b = count(s, 'bowl'); until(s, () => count(s, 'bowl') > b, 3, () => toward(s, o.x, o.y, { run: true })); n += count(s, 'bowl') - b; }
  assert.equal(n, 3); assert.deepEqual([o.hp, o.maim], [1, 1]); assert.equal(s.lane.dead, 0);
});
test('every death starts the fight, and no tug comes before it is decided', () => {
  const ways = {
    chomp: (s, o) => { face(s, o); run(s, 3, (i) => (i === 0 ? { heavy: true } : {})); },
    'chomp with E held': (s, o) => { face(s, o); run(s, 3, (i) => (i === 0 ? { heavy: true } : { use: true })); },
    'chomp with claws mashed': (s, o) => { face(s, o); run(s, 5, (i) => (i === 0 ? { heavy: true } : { attack: i % 5 === 0, claw: true, bite: true })); },
    'two claws': (s, o) => { face(s, o); click(s); face(s, o); click(s); },
    'a charged blow': (s, o) => { put(s, o.x - 250, o.y, 0); run(s, 1.2, (i) => ({ claw: true, attack: i === 0 })); put(s, o.x - 120, o.y, 0); face(s, o); run(s, 2, {}); },
    'the choke': (s, o) => { s.lane.beat.wait = 0; o.heading = 0; put(s, o.x - 36, o.y, 0); run(s, 5, { use: true }); },
    'a throw': (s, o) => { o.hp = 5; o.held = 1; o.mode = 'down'; s.player.hold = { id: o.id, t: 0 }; run(s, 0.3, {}); click(s, { x: 0, y: 1 }); run(s, 1.5, {}); },
  };
  for (const [name, way] of Object.entries(ways)) {
    const s = night(7), o = man(s); near(s, 55); way(s, o); assert.equal(o.hp, 0, name + ': alive'); assert.ok(until(s, () => !!s.lane.against, 4, {}), name + ': no fight'); assert.equal(count(s, 'tug'), 0, name); assert.equal(count(s, 'eat'), 0, name); assert.equal(s.player.eat, null, name); assert.equal(s.player.drag, null, name); assert.equal(s.dead.length, 1, name);
  }
});
test('hands off: the head goes down by itself and he eats, 3 to 4 s after the death, at any hunger', () => {
  for (const [hunger, secs] of [[30, 4], [62, 3.5], [87, 3.5], [88, 3], [98, 3]]) {
    const s = fight({ hunger }), t = s.time; assert.ok(until(s, () => part(s) === 'lost', 8, {})); const took = s.time - t; assert.ok(abs(took - secs) < 0.1, hunger + ': ' + took.toFixed(2)); assert.ok(took >= 3 - 0.05 && took <= 4.05);
    assert.ok(s.player.eat, 'the meal has begun');
  }
});
test('held away: free in 7.5 to 11.9 s, longer when starving, shorter with his name', () => {
  const table = [];
  for (const hunger of [30, 62, 75, 98]) { const t = [3, 0].map((talks) => { const s = fight({ talks: talks || 3, hunger }); if (!talks) s.lane.talks = 0; holding(s); const secs = hold(s); assert.equal(part(s), 'won', hunger + ' lost'); return secs; }); table.push([hunger, ...t]); assert.ok(t[0] < t[1], 'named is shorter at ' + hunger); for (const v of t) assert.ok(v >= 7.4 && v <= 12, hunger + ': ' + v); }
  const want = [[30, 7.5, 8.6], [62, 8.6, 9.7], [75, 9.7, 10.8], [98, 10.8, 11.9]]; table.forEach((r, i) => r.forEach((v, j) => assert.ok(abs(v - want[i][j]) < 0.15, r.join(' '))));
});
test('the head swings round twice, two knocks come halfway, and the wolf speaks only at the swings', () => {
  const s = fight(); holding(s); const A = s.lane.against, words = [], knocks = []; until(s, () => A.part !== 'hold', 20, () => { for (const f of s.fx) { if (f.k === 'word') words.push([A.n, s.lane.word && s.lane.word.text]); if (f.k === 'knock') knocks.push([A.n + A.k, f.by, s.lane.word]); } return away(s); });
  assert.deepEqual(words, [[2, 'He is still warm.'], [4, 'He is still warm.']]); assert.equal(knocks.length, 1); assert.ok(abs(knocks[0][0] - A.need / 2) < 0.05, 'at ' + knocks[0][0]); assert.deepEqual(knocks[0].slice(1), ['answer', null], 'and nothing is said over it');
  assert.equal(count(s, 'paw'), A.need); assert.ok(count(s, 'heave') >= A.need + 2);
  const q = fight({ hunger: 95 }); run(q, 0.1, {}); assert.equal(q.lane.word.text, 'Eat.');
});
test('the wolf steps back from him by held steps, and toward him again when let go', () => {
  const s = fight(), p = s.player, o = man(s); holding(s); const at = far(p, o); assert.ok(at > 27 && at < 48, 'a hand from him: ' + at);
  run(s, 3.9, () => away(s)); const out = far(p, o); assert.ok(out > at + 30, out + ' from ' + at); const n = s.lane.against.n; run(s, 1.9, {}); assert.ok(s.lane.against.n < n); assert.ok(far(p, o) < out - 15);
  assert.equal(part(s), 'hold');
});
test('nothing is won by hammering: taps, toward, sideways and every other key', () => {
  for (const [name, inp] of Object.entries({
    'taps of 0.1 s': (i, s) => (i % 12 < 6 ? away(s) : {}), 'toward him': (i, s) => ({ x: -away(s).x, y: -away(s).y }), sideways: (i, s) => ({ x: -away(s).y, y: away(s).x }),
    'every button': (i) => ({ claw: true, attack: i % 6 === 0, heavy: i % 8 === 0, bite: true, jump: i % 10 === 0, dodge: i % 14 === 0, use: i % 6 < 3, change: i % 20 === 0, howl: i % 9 === 0, run: true, drop: true, rush: true }),
  })) { const s = fight(); holding(s); const p = s.player, A = s.lane.against; over(s, inp); assert.equal(A.part, 'lost', name); assert.equal(A.n, 0, name); assert.equal(p.form, 'wolf'); assert.equal(count(s, 'swing'), 0, name); assert.equal(count(s, 'dodge'), 0, name); }
  const s = fight(); holding(s); const t = s.time; over(s, (i, st) => Object.assign({ claw: true, attack: i % 6 === 0, jump: i % 10 === 0, use: true, change: i % 20 === 0 }, away(st))); assert.equal(part(s), 'won', 'and they spoil nothing'); assert.ok(abs(s.time - t - 8.6) < 0.15);
  const d = fight(); holding(d); over(d, (i, st) => (i % 96 < 54 ? away(st) : {})); assert.equal(part(d), 'lost', 'long presses with long rests run out of time or head'); assert.ok(d.lane.against.t <= T.end + 0.02);
});
test('wherever he lies, it starts and it ends: wall, doorway, roof, far off', () => {
  const places = { 'against the north wall': [9200, 6866], 'in a doorway': [9153, 6872], 'against the south wall': [9220, 6938], 'at the bend': [9000, 6950], 'thrown far': [9540, 6700] };
  for (const [name, at] of Object.entries(places)) for (const dx of [-40, 40]) { const s = fight({ man: at, wolf: [at[0] + dx, at[1]] }); assert.ok(holding(s), name); hold(s); assert.equal(part(s), 'won', name); const p = s.player; assert.ok(Number.isFinite(p.x + p.y + p.z), name); assert.ok(far(p, man(s)) < 320, name); }
  const s = night(7), o = man(s); put(s, o.x - 40, o.y); o.z = o.pz = 100; o.y = o.py = 6830; WW.hurt(s, o, 99, { raw: true, heavy: true }); assert.ok(holding(s), 'on a roof'); over(s); assert.equal(part(s), 'lost');
});
test('lost: three pulls nobody can stop, the fourth can be; he is whole and full and no stronger', () => {
  const s = fight(), p = s.player, o = man(s); p.hp = 40; until(s, () => part(s) === 'lost', 8, {}); const t = s.time;
  run(s, 3.25, (i) => ({ x: -1, y: 0, dodge: i % 20 === 0, jump: i % 25 === 0, attack: i % 15 === 0, use: i % 10 < 5, change: i % 30 === 0 })); assert.ok(p.eat, 'still at it'); assert.equal(count(s, 'tug'), 3); assert.equal(p.form, 'wolf');
  until(s, () => !p.eat, 1, { x: -1, y: 0 }); assert.equal(p.eat, null); assert.ok(s.time - t < 3.5, 'broken off after ' + (s.time - t)); assert.equal(count(s, 'tug'), 3);
  assert.deepEqual([p.hp, p.hunger, p.growth, p.might, s.lane.pieces, s.lane.phase], [100, 0, 0, 0, 1, 'night']); assert.ok(o.eaten > 0.3 && o.eaten < 0.4); assert.equal(o.mode, 'dead', 'the body stays');
  const q = fight(); until(q, () => part(q) === 'lost', 8, {}); run(q, 12, {}); assert.equal(q.player.eat, null); assert.deepEqual([man(q).done, q.player.growth, q.player.might, q.player.hp, q.player.hunger], [1, 0, 0, 100, 0]); assert.equal(count(q, 'grow'), 0);
});
test('won: a tap of E closes his eyes and is never a meal; E held drags him', () => {
  const s = fight(), o = man(s), p = s.player; holding(s); hold(s); run(s, 1.2, {}); assert.equal(p.against, null); assert.equal(s.lane.phase, 'night');
  goto(s, o.x - 36, o.y, {}, 12, 4); face(s, o); assert.equal(s.tip.text, 'Close his eyes'); tapE(s); run(s, 1.5, {}); assert.equal(s.lane.shut, 1); assert.deepEqual([count(s, 'lids'), count(s, 'eat'), count(s, 'tug'), o.eaten], [1, 0, 0, 0]); assert.equal(p.eat, null); assert.ok(events(s, 'knock').some((f) => f.by === 'wolf'));
  tapE(s); run(s, 1, {}); assert.equal(count(s, 'lids'), 1); assert.equal(count(s, 'eat'), 0);
  face(s, o); const x = o.x; run(s, 0.4, { use: true }); assert.ok(p.drag, 'dragged'); run(s, 2, { use: true, x: -1, y: 0 }); assert.ok(o.x < x - 40);
});
test('won after the carriage has gone: the night goes on, he can walk back and close the eyes, and then it is morning', () => {
  const late = () => { const s = night(7); goto(s, 8690, 6937, {}, 20, 5); until(s, () => s.lane.clock > 141, 200, {}); kill(s); hold(s); assert.equal(part(s), 'won'); assert.ok(s.lane.left > 0, 'the carriage went during the fight'); return s; };
  const a = late(), o = man(a), p = a.player; run(a, 8, {}); assert.equal(a.lane.phase, 'night');
  goto(a, o.x - 36, o.y, {}, 12, 6); face(a, o); tapE(a); run(a, 2, {}); assert.equal(a.lane.shut, 1); assert.equal(a.lane.phase, 'night', 'not at once');
  const shut = a.time; assert.ok(until(a, () => a.lane.phase === 'morning', 6, {})); assert.ok(a.time - shut < T.linger[1]); assert.deepEqual([a.lane.end, p.form], ['spared', 'man']);
  const b = late(), won = b.time; assert.ok(until(b, () => b.lane.phase === 'morning', 40, {})); assert.ok(abs(b.time - won - T.linger[0]) < 0.1, 'whoever never goes back: ' + (b.time - won)); assert.equal(b.lane.shut, 0);
});
test('put to sleep: let go early and he wakes shouting, in time and he sleeps, too late and he is dead', () => {
  const held = (secs, extra) => { const s = night(7), o = man(s); assert.ok(creepBehind(s), 'behind him'); run(s, secs, (i) => Object.assign({ use: true }, extra && extra(i))); run(s, 2.5, {}); return [s, o]; };
  let [s, o] = held(2); assert.deepEqual([o.asleep, o.hp, s.lane.seen], [0, 18, 1]); assert.equal(o.mode, 'walk'); assert.ok(s.said.some((q) => q.id === o.id) || s.lane.alarm > 0);
  [s, o] = held(3); assert.deepEqual([o.asleep, o.hp, s.lane.dead], [1, 18, 0]); assert.equal(count(s, 'asleep'), 1); assert.equal(o.mode, 'down'); run(s, 20, {}); assert.equal(o.asleep, 1, 'and stays so');
  [s, o] = held(4.6); assert.deepEqual([o.asleep, o.hp], [0, 0]); assert.ok(s.lane.against, 'the fight'); assert.equal(s.dead[0].how, 'bite');
  [s, o] = held(3, (i) => ({ attack: i % 8 === 0, heavy: i % 11 === 0, claw: true, jump: i % 13 === 0, dodge: i % 17 === 0, drop: true, x: i % 2 ? 1 : -1, y: 1, change: i % 19 === 0 })); assert.deepEqual([o.asleep, o.hp], [1, 18], 'a slipped finger neither throws nor eats him');
  assert.equal(count(s, 'scream'), 0);
});
test('his name: once, facing him, in reach, after the first talk; a tap never frightens and a hold never calls', () => {
  const at = (d, talks, turn) => { const s = night(7, talks), o = man(s); s.lane.beat.wait = 0; o.heading = 0; put(s, o.x - d, o.y, turn || 0); return [s, o]; };
  let [s, o] = at(150); assert.equal(s.lane.called, 0); run(s, 0.1, {}); assert.equal(s.tip.text, 'Say his name'); tapE(s); assert.deepEqual([s.lane.called, s.lane.named, s.lane.fright], [1, 1, 0]); assert.equal(s.lane.word.text, 'Per... kin.'); assert.equal(o.carry, null, 'the lantern drops'); run(s, 1, {}); assert.equal(o.act, 'aside');
  run(s, 5, {}); assert.equal(o.carry, 'lantern'); s.lane.word = null; put(s, o.x - 150, o.y, 0); s.lane.alarm = 0; tapE(s); assert.equal(s.lane.word, null, 'once a night');
  for (const [d, talks, turn] of [[330, 3, 0], [45, 3, 0], [150, 3, Math.PI], [150, 0, 0]]) { [s, o] = at(d, talks || 3, turn); if (!talks) s.lane.talks = 0; tapE(s); assert.equal(s.lane.called, 0, [d, talks, turn].join()); }
  [s, o] = at(150); run(s, 1, { use: true }); assert.deepEqual([s.lane.called, s.lane.fright], [0, 1]); assert.equal(count(s, 'growl') > 0, true); assert.equal(s.player.stance, 1); run(s, 4, {}); assert.equal(o.mode, 'in'); assert.equal(count(s, 'shut'), 1); assert.equal(s.player.stance, 0);
  [s, o] = at(150); tapE(s); assert.equal(s.lane.fright, 0);
});
test('every night has its morning, its things and its line, and the piece starts again clean', () => {
  const want = { 'way 1: past him while he listens': ['round', 'Quiet night.'], 'way 4: call his name': ['named', 'I dreamed a dog said my name.'], 'way 2: frighten him': ['fright', 'It stood up like a man.'], 'way 3: put him to sleep': ['sleep', 'I slept on watch. They cut the notch back in.'], clumsy: ['spared'], 'way 5: kill, hold back': ['spared'], 'way 5: kill, let go': ['ate'], 'does nothing at night': ['waited'] };
  const morning = (name, make) => { const s = night(7); make(s); assert.equal(s.lane.phase, 'morning', name); const p = s.player; assert.deepEqual([p.form, s.mode, s.carts.length, p.eat, p.hold, p.drag], ['man', 'day', 0, null, null, null], name); assert.ok(p.x > 9500, name); return s; };
  const walkHome = (s) => { const said = []; until(s, () => (s.said.forEach((q) => said.includes(q.text) || said.push(q.text)), s.lane.phase === 'end'), 30, () => (s.player.x > 9000 ? toward(s, 8990, 6937) : { x: -1, y: 0 })); assert.equal(s.lane.phase, 'end'); return said; };
  for (const [name, [end, line]] of Object.entries(want)) { const s = morning(name, BOTS[name]); assert.equal(s.lane.end, end, name); assert.deepEqual(walkHome(s), line ? [line] : [], name); }
  // hurt: one claw and no more
  const h = morning('hurt', (s) => { const o = man(s); near(s, 55); face(s, o); click(s); carriage(s); }); assert.equal(h.lane.end, 'hurt'); assert.equal(man(h).maim, 1); run(h, 9, {}); assert.ok(events(h, 'knock').some((f) => f.slap)); assert.deepEqual(walkHome(h), []);
  // spared: the sheet, the lantern by his head, and her knocking until Tom answers
  const s = morning('spared', BOTS['way 5: kill, hold back']), o = man(s); assert.equal(o.sheet, 1); assert.ok(s.lane.lantern); const n = count(s, 'knock'); run(s, 9, {}); assert.ok(count(s, 'knock') >= n + 2);
  goto(s, s.lane.shutter.x + 10, s.lane.shutter.y + 40, {}, 20, 30); assert.equal(s.tip.text, 'Knock back'); tapE(s); assert.equal(events(s, 'knock').filter((f) => f.by === 'tom').length, 1); const after = count(s, 'knock'); run(s, 12, {}); assert.equal(count(s, 'knock'), after, 'the knocking stops');
  // ate: the knock comes again and again, and nobody can answer it
  const a = morning('ate', BOTS['way 5: kill, let go']); assert.equal(man(a).sheet, 0); goto(a, a.lane.shutter.x + 10, a.lane.shutter.y + 40, {}, 20, 30); const k = count(a, 'knock'); assert.equal(a.tip, null); tapE(a); run(a, 9, {}); assert.ok(count(a, 'knock') >= k + 3); assert.equal(events(a, 'knock').filter((f) => f.by === 'tom').length, 0); assert.equal(a.lane.pieces, 1);
  const again = WW.lane.start(7); assert.deepEqual([again.lane.phase, again.lane.end, again.lane.talks, again.dead.length, again.player.hp], ['day', null, 0, 0, 60]);
});
test('every player comes to an end', () => {
  for (const name of Object.keys(BOTS)) { const r = play(name); assert.equal(r.phase, 'end', name); assert.ok(r.end, name); assert.equal(r.s.over, null, name); assert.ok(r.hp > 0, name); }
});
test('the same seed gives the same night', () => {
  const a = play('hammers keys'), b = play('hammers keys'); assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
});
test('saved and loaded, it goes on where it was: by day, in the night, in the jaws, in the fight and in the meal', () => {
  const same = (s, secs, inp) => { const q = copy(s); for (let i = 0; i < secs * 60; i++) { const v = inp(i, s); sim.step(s, v); sim.step(q, v); } assert.equal(JSON.stringify(q), JSON.stringify(s)); };
  const d = WW.lane.start(7); day(d, 1); same(d, 3, () => ({ x: -1 }));
  const n = night(7); run(n, 4, { x: 1 }); same(n, 12, () => ({ x: 1, y: -0.2 }));
  const j = night(7); creepBehind(j); run(j, 1, { use: true }); same(j, 4, () => ({ use: true }));
  const f = fight(); holding(f); run(f, 3, () => away(f)); same(f, 9, (i, s) => (i < 420 ? away(s) : {}));
  const m = fight(); until(m, () => part(m) === 'lost', 8, {}); run(m, 1.5, {}); same(m, 5, () => ({}));
});
