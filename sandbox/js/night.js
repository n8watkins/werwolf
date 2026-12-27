/* The clock, the score, the three goals of the night, hunger, and what happens when you do not eat.
 *
 * One minute is one hour: it starts at ten in the evening and ends at five. s.night.part says where you are in it:
 * 'quiet' (few guards), 'dark' (after midnight, many more), 'bells' (from the first bell, when everything counts double).
 * It rains on most nights, most of the night, and one hour of it is a storm; on the others that hour is fog. s.goals, s.tip, s.night.weather and s.score.title are there for the screen.
 * The stronger you are the faster you get hungry. Losing control costs points and the chain, and nothing done in a rage counts.
 * A rage ends when its boss is dead and eaten, or when you have got yourself back (p.rage.hold, filled by dodging in time), or after RAGE.most seconds. WW.rageSays(s) is what the screen says meanwhile.
 * s.deed is what only the strongest wolf can do: pull down the great bell. s.tally is the diary of the night, WW.summary(s) the short of it. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap, lerp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, ceil, round, PI } = Math, S0 = WW.sim, noise = S0.noise, H = C.hunger;
  const MIDNIGHT = 120, HOUR = 60, WATCH = 0.3, EXTRA = 10, DRY = 0.3, SOAK = 20, DRAIN = 60;   // when more guards come, how long the weather lasts, the share held back until then, how many more; the share of nights without rain, and the seconds until the ground is wet and dry again
  const LEVEL = [55, 74, 88], WARN = ['Your stomach growls. Eat something.', 'You are starving. Eat, or you will lose control.', 'It is waking up. Eat NOW.'];
  const NEED = [1.65, 1.9, 2.1, 2.3], EASY = 45, CALM = 75;              // how much faster than C.hunger.rate it comes at each strength, the first seconds, when it comes at half that, and how long nobody rings the alarm
  const COST = { points: 0.2, hunger: 55, hp: [0.2, 0.45], heard: 1800 }; // a rage: the share of your points it takes, how hungry and how weak it leaves you, and how far off they hear it
  const FREED = { points: 0.5, hunger: 45, hp: 0.65 };                    // and when you got yourself back by dodging: the share of those points you get back, and how much less hungry and weak you are
  const WAKE = { stun: 0.2, stamina: 30, safe: 3, lull: 25 };             // right after it: a short daze, enough breath to run, seconds in which nothing can hurt you, and seconds in which hunger comes at half its speed
  const BELL = { might: 3, secs: 1.6, points: 1500, high: 600, near: 210 };  // the great bell: who can, how long it takes, what it pays, and where you must stand
  const RAGE = { howl: 1.0, window: 0.35, miss: 0.5, floor: 0.55, most: 90, wild: 24, duck: 0.17, hit: 0.05, slip: 0.04, rash: 0.3 }; // most: no rage is longer than this, wild: and with nobody to fight no longer than this. duck, hit, slip: what a dodge in time gives you back of yourself, and what a blow and a wrong press take. rash: every wrong press in a row blocks the next one this much longer. How often it ducks a blow without your help: WW.BOSS[..].match.own
  const GROWN = ['', 'You are stronger, and hungrier.', 'You are stronger still. They fall at the sight of you.', 'Nothing here is as strong as you. Now you can pull down the great bell.'];


  // ---- Everything that happens passes by here once, for the goals and the best moments ----
  const send = S0.emit, emit = (S0.emit = function (s, k, o) { send(s, k, o); if (HEAR[k]) HEAR[k](s, o || {}); });
  const HEAR = {
    snatch: (s) => { goal(s, 'air', 1); first(s); },
    spotted: (s) => { if (s.tally) s.tally.seen++; }, lost: (s) => { if (s.tally) s.tally.lost++; }, jump: (s, o) => { if (o.high > 0.55) used(s, 'leap'); },
    hit: (s, o) => { const q = s.score; if (q.chainT > 0 && !s.player.rage && (o.who === 'guard' || o.who === 'boss')) q.chainT = max(q.chainT, HOLD); },
    losing: (s) => goal(s, 'lose', 1),
    kill(s, o) { const p = s.player; if (p.rage) { if (o.who === 'boss') moment(s, 'Lost control, and woke beside ' + the((s.bosses.find((q) => q.id === o.id) || { name: 'something great' }).name), 400); return; } first(s); const drop = p.attack && (p.attack.k === 'pounce' || p.attack.k === 'drop') && p.airFrom - p.z > 90; if (o.who === 'guard') { s.score.kills++; if (drop) { goal(s, 'drop', 1); moment(s, 'Fell on a guard from ' + metres(p.airFrom - p.z) + ' up', 420); } } else if (o.who === 'boss') { goal(s, 'boss', 1); s.score.great = (s.score.great || 0) + 1; WW.points(s, 'great', GREAT, o.x, o.y, 160, 'Under control'); const b = s.bosses.find((q) => q.id === o.id); moment(s, 'Killed ' + (b ? the(b.name) : 'something great'), 5000); } },
    dodge: (s, o) => { if (!o.id) s.score.dodges = (s.score.dodges || 0) + 1; },
    hurt: (s, o) => { s.score.harm = (s.score.harm || 0) + (o.n || 0); const r = s.player.rage; if (r && r.part === 'fight' && o.n > 0) r.hold = max(0, (r.hold || 0) - RAGE.hit); },
  };
  const PREY = ['deer', 'boar', 'hare', 'squirrel', 'fox', 'cat', 'rat', 'mouse', 'cow', 'bird', 'owl', 'crow', 'pigeon', 'duck']; // what counts as an animal of the wood
  const HOLD = 3.5, GREAT = 2000, FOWL = ['bird', 'owl', 'crow', 'pigeon', 'duck'], first = (s) => { const T = s.tally; if (T && T.kill === null) T.kill = secs(s.night.t); }, secs = (t) => round(t * 10) / 10, used = (s, k) => { const T = s.tally; if (T && T.first[k] === undefined) T.first[k] = secs(s.night.t); };
  const metres = (u) => max(1, round(u / 40)) + (u < 60 ? ' metre' : ' metres'), the = (n) => n.replace(/^The /, 'the ');

  // ---- Points ------------------------------------------------------------------------
  /* Worth more the faster they follow one another. Being hunted holds a chain together, and so does every blow on a guard or a boss. In a rage nothing counts. */
  WW.points = function (s, what, n, x, y, z, label) {
    const q = s.score, p = s.player; if (p.rage) return; q.chain = q.chainT > 0 ? min(9, q.chain + 1) : 1; q.chainT = q.chainOf = C.points.chain + (p.might > 2 ? 2 : 0); q.best = max(q.best, q.chain); const late = s.mode === 'night' && s.night.bonus ? s.night.bonus : 1, got = round(n * (1 + (q.chain - 1) * 0.25) * late * (p.might > 2 ? 1.2 : 1) / 5) * 5;
    q.points += got; q.counts[what] = (q.counts[what] || 0) + 1; emit(s, 'score', { what, n: got, chain: q.chain, late, x, y, z: z || 60, label });
    if (q.chain === 5 || q.chain === 9) { p.stamina = 100; p.tired = false; emit(s, 'chain', { n: q.chain, x, y, z: (z || 60) + 30 }); moment(s, 'A chain of ' + (q.chain === 9 ? 'nine' : 'five'), q.chain * 90); }
    if (what === 'goal' || s.mode !== 'night') return;
    goal(s, 'chain', q.chain, true); if (what === 'person') { goal(s, 'people', 1); if (geo.world.spots.church && hypot(x - geo.world.spots.church.x, y - geo.world.spots.church.y) < 800) goal(s, 'church', 1); } if (what === 'guard') { goal(s, 'guards', 1); if (z > 150) { goal(s, 'roof', 1); moment(s, 'Ate a guard on a roof', 900); } }
    if (p.x < (WW.LAND ? WW.LAND.WOOD : 5400) && PREY.includes(what)) goal(s, 'wood', 1); if (/^The (white|golden|black) (hart|owl|fox)/.test(label || '')) moment(s, 'Caught ' + the(label).replace('!', ''), got + 600); else if (label && label !== 'Caught' && FOWL.includes(what)) moment(s, what === 'owl' ? 'Took an owl out of the air' : 'Took a bird out of the air', got); if (what === 'lost') { q.escapes = (q.escapes || 0) + 1; moment(s, 'Shook off ' + (p.most > 1 ? p.most + ' guards' : 'a guard'), 120 + 110 * (p.most || 1)); p.most = 0; }
  };
  /* The five best things you did, with the time they happened. */
  function moment(s, text, v) { const l = s.score.moments || (s.score.moments = []), same = l.find((m) => m.text === text); if (same) { if (same.v >= v) return; same.v = v; same.t = s.night.t; } else l.push({ t: s.night.t, text, v }); if (l.length > 5) { let k = 0; l.forEach((m, i) => { if (m.v < l[k].v) k = i; }); l.splice(k, 1); } l.sort((a, b) => a.t - b.t); }

  // ---- Getting stronger -------------------------------------------------------------------------
  WW.feed = function (s, what) {
    const p = s.player, n = C.eat[what] || 10, G = C.wolf.grow; if (p.rage) return; if (s.tally) s.tally.meals[what] = (s.tally.meals[what] || 0) + 1; p.hunger = max(0, p.hunger - n); p.hungry = LEVEL.filter((l) => p.hunger >= l).length; p.hp = min(WW.maxHp(p), p.hp + n * H.heal * (what === 'boss' ? 9 : WW.maxHp(p) / 100)); p.growth += what === 'boss' ? max(6, (G[p.might + 1] || 0) - p.growth) : n >= 40 ? 2 : n >= 14 ? 1 : 0.5;
    let k = 0; for (let i = 0; i < G.length; i++) if (p.growth >= G[i]) k = i; if (k <= p.might) { const left = max(1, ceil(((G[p.might + 1] || 0) - p.growth) / 2)); if (n >= 40 && p.might + 1 < G.length) emit(s, 'fed', { left, text: (left === 1 ? 'One' : left) + ' more like that and you are stronger.' }); return; }
    p.might = k; p.hp = WW.maxHp(p); p.stamina = 100; emit(s, 'grow', { might: k, text: GROWN[k], x: p.x, y: p.y, z: p.z + 60 }); moment(s, ['', 'Became stronger', 'Became stronger still', 'Became as strong as a horse'][k], 300 * k); deed(s);
    noise(s, p.x, p.y, 800, 'howl', 'player'); if (k > 1) for (const g of s.guards) if (g.hp > 0 && abs(g.x - p.x) + abs(g.y - p.y) < 420 && g.mode !== 'gone') { g.stagger = 1.8; g.mode = 'down'; g.t = 0; }
  };

  /* Points of hunger a second, for the strength you have now. */
  WW.hungerRate = (p) => H.rate * NEED[min(p.might, NEED.length - 1)];

  // ---- What only the strongest wolf can do ---------------------------------------------------
  /* The great bell calls the watch together. Up on the church tower the strongest wolf can tear it down: after that nobody can call for help. */
  function deed(s) { const p = s.player, T = p.might >= BELL.might && s.mode === 'night' && !s.deed && geo.world.parts.find((q) => q.kind === 'belltower'); if (T) s.deed = { id: 'bell', text: 'Pull down the great bell', x: T.x, y: T.y, z: T.top - 40, k: 0, done: false, bell: null }; }
  function late(s, inp) {
    for (const b of s.bosses) if (b.away > 0) aside(s, b); const D = s.deed, p = s.player, w = s.watch; if (w && s.mode === 'night' && s.night.t < CALM) w.trouble = min(w.trouble, 45); if (!D || s.mode !== 'night') return; if (D.bell && D.bell.vz !== null) drop(s, D.bell);
    if (D.done) { if (w) { w.alarm = 0; w.waves = 0; w.trouble = min(w.trouble, 10); } return; }
    if (p.rage || p.form !== 'wolf' || p.might < BELL.might || p.eat || p.z < BELL.high || hypot(p.x - D.x, p.y - D.y) > BELL.near) { D.k = max(0, D.k - DT); return; }
    s.tip = { key: 'E', text: 'and hold: tear down the bell', act: 'bell' }; const was = D.k; D.k = inp.use ? D.k + DT / BELL.secs : max(0, D.k - DT); if (((was * 4) | 0) < ((D.k * 4) | 0)) emit(s, 'clang', { x: D.x, y: D.y, z: D.z, bell: true }); if (D.k < 1) return;
    let a = atan2(p.y - D.y, p.x - D.x); if (cos(a) > -0.2) a = sin(a) < 0 ? -1.9 : 1.9; // never on to the roof of the church
    D.k = 1; D.done = true; D.t = s.night.t; D.bell = { x: D.x + cos(a) * 150, y: D.y + sin(a) * 150, z: D.z, vx: cos(a) * 90, vy: sin(a) * 90, vz: 120, a }; s.tip = null;
    emit(s, 'bellfall', { x: D.x, y: D.y, z: D.z, text: 'The great bell is down. Nobody can call for help now.' }); WW.points(s, 'bell', BELL.points, p.x, p.y, p.z + p.tall, 'The great bell'); moment(s, 'Pulled down the great bell', 3000);
  }
  /* Down it comes, on whoever is under it. */
  function drop(s, b) { b.vz -= C.jump.gravity * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; const f = geo.floorAt(b.x, b.y, b.z); if (b.z > f) return; b.z = f; b.vz = null; emit(s, 'crash', { x: b.x, y: b.y, z: f }); emit(s, 'bell', { n: 0, x: b.x, y: b.y, z: f }); noise(s, b.x, b.y, 2600, 'crash', 'player'); for (const o of WW.around(s, b.x, b.y, 60)) if (o.group === 'guard' || o.group === 'person') WW.hurt(s, o, 200, { down: true, heavy: true, fall: true }); }

  // ---- Three small goals a night ---------------------------------------------------------
  const GOALS = [
    [['air', 'Take a bird out of the air'], ['wood', 'Eat three animals in the wood', 3], ['people', 'Eat eight people', 8], ['church', 'Eat somebody by the church']],
    [['cross', 'Go 80 metres without touching the ground', 80], ['tower', 'Climb to the top of the church tower'], ['drop', 'Kill a guard by dropping on him'], ['far', 'Swim the river and see the wood in one night', 2]],
    [['lose', 'Lose five guards', 5], ['guards', 'Eat four guards', 4], ['chain', 'Make a chain of six', 6], ['hide', 'Hide while a guard looks for you'], ['boss', 'Bring down the knight, the bear or the huntsman'], ['roof', 'Eat a guard on a roof']],
  ];
  function draw(s) { s.goals = GOALS.map((l) => { const can = l.filter((g) => g[0] !== 'roof' || s.guards.some((o) => o.z > 150)), g = can[(WW.rnd(s) * can.length) | 0]; return { id: g[0], text: g[1], n: 0, of: g[2] || 1, done: false }; }); }
  /* Something happened that may count. set: n is the number reached, not one more. */
  function goal(s, id, n, set) {
    if (!s.goals || s.mode !== 'night' || s.over || s.player.rage) return; const g = s.goals.find((q) => q.id === id); if (!g || g.done) return; const was = g.n; g.n = min(g.of, set ? max(g.n, n) : g.n + n); if (g.n === was) return;
    if (g.n < g.of) { if (g.of <= 10) emit(s, 'goalstep', { id, text: g.text, n: g.n, of: g.of }); return; }
    const p = s.player, all = s.goals.every((q) => q === g || q.done); g.done = true; g.t = s.night.t; emit(s, 'goal', { id, text: g.text, all, x: p.x, y: p.y, z: p.z + 60 }); WW.points(s, 'goal', all ? 1200 : 500, p.x, p.y, p.z + p.tall + 20, all ? 'All three goals' : 'Goal'); moment(s, g.text.replace(/^Eat/, 'Ate').replace(/^Take/, 'Took').replace(/^Go /, 'Went ').replace(/^Climb/, 'Climbed').replace(/^Kill/, 'Killed').replace(/^Lose/, 'Lost').replace(/^Make/, 'Made').replace(/^Hide/, 'Hid').replace(/^Bring/, 'Brought').replace(/^Swim/, 'Swam').replace(' looks for you', ' looked for you').replace(' and see ', ' and saw '), 700);
  }
  /* The goals that are about where you are. */
  function places(s, p) {
    const g = geo.world.ground(p.x, p.y), T = s.tally, m = hypot(p.x - T.x, p.y - T.y) / 40; T.x = p.x; T.y = p.y; if (m < 1) { T.all += m; if (p.z - g > 60) T.roofs += m; else if (p.x < 5200) T.wood += m; } if (p.z - g < 24 && (p.ground || p.state === 'climb' && p.z - g < 4)) { p.upX = p.x; p.upY = p.y; p.up = 0; } else if (p.upX !== undefined && !p.wet) { const d = hypot(p.x - p.upX, p.y - p.upY) / 40; if (d > (p.up || 0)) { p.up = d; s.score.up = max(s.score.up || 0, d); goal(s, 'cross', d | 0, true); } }
    if (p.ground && p.z > 690) goal(s, 'tower', 1); if (p.wet && p.y > 10900) s.night.swam = 1; if (p.x < 5200) s.night.wood = 1; if (s.night.swam || s.night.wood) goal(s, 'far', (s.night.swam || 0) + (s.night.wood || 0), true);
    if (p.hidden && s.frame % 15 === 0 && s.guards.some((o) => o.mode === 'search' && o.hp > 0 && hypot(o.x - p.x, o.y - p.y) < 420)) { p.hid = (p.hid || 0) + 0.25; if (p.hid >= 2) goal(s, 'hide', 1); }
    if (p.hunted) p.most = max(p.most || 0, p.hunted); if (p.ground && p.z - g > 60) s.score.high = (s.score.high || 0) + DT;
  }

  // ---- The hours ----------------------------------------------------------------------------
  function start(s) {
    const N = s.night, p = s.player, late = N.length - 2 * HOUR - 30, at = min(late, MIDNIGHT + 30 + WW.rnd(s) * 70), r = WW.rnd(s), u = (r - DRY) / (1 - DRY); Object.assign(N, { part: 'quiet', hour: 22, bonus: 1, see: 1, rung: 0, weather: { kind: r < DRY ? 'fog' : 'rain', k: 0, wet: 0, peak: r < DRY ? 'fog' : 'storm', from: at, to: at + HOUR, rain: r < DRY ? null : [15 + 45 * u, N.length - 30 - 25 * ((u * 7) % 1)], sky: '', flash: 0, next: 4 }, off: [] }); s.score.moments = s.score.moments || []; s.score.kills = 0; draw(s); s.tally = { x: p.x, y: p.y, first: {}, kill: null, meals: {}, all: 0, roofs: 0, wood: 0, seen: 0, lost: 0 }; deed(s);
    // A quiet start: part of the watch is still in bed, those near you first, so that there is time to learn. Never when there are few
    let n = s.guards.length > 30 && N.length > 200 ? (s.guards.length * WATCH) | 0 : 0; const near = (g) => g.z < 60 && hypot(g.x - p.x, g.y - p.y) < 1500; for (const g of n ? s.guards.filter((o) => o.mode === 'patrol' || (o.mode === 'post' && near(o))).reverse().sort((a, b) => near(b) - near(a)) : []) { if (n-- <= 0) break; N.off.push(g); s.guards.splice(s.guards.indexOf(g), 1); }
  }
  /* The second watch: those who were asleep, and some more, one after another and never next to you. Those with a post go back to it. */
  function relief(s) {
    const N = s.night, p = s.player, nodes = geo.world.streets.nodes; if (N.off.length && s.frame % 20 === 0) { const g = N.off.pop(); if (g.mode === 'post') { if (hypot(g.x - p.x, g.y - p.y) > 1200) s.guards.push(g); else N.off.unshift(g); return; } const k = [0, 1, 2, 3, 4, 5].map(() => (WW.rnd(s) * min(42, nodes.length)) | 0).find((i) => hypot(nodes[i].x - p.x, nodes[i].y - p.y) > 1700); if (k === undefined) { N.off.push(g); return; } g.x = g.px = nodes[k].x + (g.id % 5) * 14 - 28; g.y = g.py = nodes[k].y + (g.id % 3) * 16 - 16; g.z = g.pz = 0; if (typeof g.to === 'number') g.to = k; g.path = null; s.guards.push(g); }
  }
  function hours(s) {
    const N = s.night, W = N.weather, left = N.length - N.t; N.hour = (22 + N.t / 60) % 24;
    if (N.part === 'quiet' && N.t >= MIDNIGHT) { N.part = 'dark'; const n = N.off.length; if (n) for (let i = 0; i < EXTRA; i++) N.off.push(Object.assign(JSON.parse(JSON.stringify(N.off[i % n])), { id: s.next++, look: (WW.rnd(s) * 1e6) | 0 })); emit(s, 'midnight', { text: 'Midnight. The second watch comes out.' }); }
    if (N.part !== 'quiet' && N.off.length) relief(s);
    const top = W.peak || W.kind, peak = N.t > W.from && N.t < W.to, falls = !!W.rain && N.t > W.rain[0] && N.t < W.rain[1], sky = peak ? top : falls ? 'rain' : ''; // what comes down now
    if (sky !== (W.sky || '')) { const was = W.sky; W.sky = sky; if (sky) W.kind = sky; emit(s, 'weather', { kind: sky || 'clear', text: sky === 'fog' ? 'Fog comes up from the river. They cannot see far.' : sky === 'storm' ? 'A storm. It hides you, until the lightning comes.' : sky ? (was ? 'The thunder moves on.' : 'Rain. They see a little less far.') : was === 'fog' ? 'It clears.' : 'The rain stops.' }); }
    const to = sky === 'rain' ? 0.46 + 0.12 * sin(N.t / 19 + W.from) : sky ? 1 : 0; W.k = W.k < to ? min(to, W.k + DT / 7) : max(to, W.k - DT / 7); W.wet = clamp((W.wet || 0) + (sky && sky !== 'fog' ? DT / SOAK : -DT / DRAIN), 0, 1);
    W.flash = max(0, W.flash - DT * 3); if (sky === 'storm' && (W.next -= DT) <= 0) { W.next = 5 + WW.rnd(s) * 9; W.flash = 1; emit(s, 'thunder', { x: s.player.x, y: s.player.y, z: 400 }); }
    N.see = W.flash > 0.1 ? 1.15 : 1 - (W.kind === 'fog' ? 0.5 : 0.35) * W.k;
    if (N.part !== 'bells' && left <= C.night.warn) { N.part = 'bells'; N.bonus = 2; N.off.length = 0; emit(s, 'lasthour', { text: (down(s) ? '' : 'The first bell. ') + 'One minute, and everything counts double.' }); }
    const rung = left <= 10 ? 4 : left <= 30 ? 3 : left <= C.night.warn ? 2 : 0; if (rung > N.rung) { N.rung = rung; if (!down(s)) emit(s, 'bell', { n: rung - 1, left: ceil(left) }); }
  }
  const down = (s) => !!(s.deed && s.deed.done);
  /* In fog and rain nobody sees as far. */
  const sight = S0.sight; S0.sight = (s, o, range, half) => sight(s, o, range * (s.mode === 'night' && s.night.see ? s.night.see : 1), half);

  function step(s, inp) {
    const p = s.player, q = s.score; if (p.rage) s.tip = null; if (s.mode !== 'night') { q.chainT = max(0, q.chainT - DT); if (q.chainT === 0) q.chain = 0; p.rage = null; return; }
    if (q.chainT > 0) { q.chainT = max(0, q.chainT - DT * (p.hunted || p.eat || p.rage ? 0.45 : 1)); if (q.chainT === 0) { if (q.chain > 2) emit(s, 'chainlost', { n: q.chain }); q.chain = 0; } }
    if (!s.night.part) start(s); s.night.t += DT; hours(s); if (s.night.t >= s.night.length) { finish(s, 'dawn'); return; } places(s, p); if (!p.rage) note(s, p, inp);
    if (p.woke > 0) { p.woke -= DT; p.safe = max(p.safe, p.woke); } p.lull = max(0, (p.lull || 0) - DT); // every step anew: a hop would cut the safe seconds short
    if (p.might > 0 && p.wait <= 0 && !p.rage) p.stamina = min(100, p.stamina + 9 * DT);
    if (p.eat) { if (p.rage) { p.safe = max(p.safe, 0.1); inp.x = inp.y = 0; inp.dodge = false; } return; } // nobody dares to touch it over its kill
    if (!p.rage) { p.hunger = min(100, p.hunger + WW.hungerRate(p) * (s.night.t < EASY || p.lull > 0 ? 0.5 : 1) * DT); const l = LEVEL.filter((v) => p.hunger >= v).length; if (l > (p.hungry || 0)) emit(s, 'hungry', { level: l, text: WARN[l - 1] }); p.hungry = l; if (l > 1 && s.frame % (l > 2 ? 150 : 420) === 0) { emit(s, 'growl', { level: l, x: p.x, y: p.y, z: p.z + 50 }); if (l > 2) noise(s, p.x, p.y, 240, 'step', 'player'); } if (p.hunger >= H.rage && p.state !== 'change') begin(s); }
    if (p.rage) drive(s, inp);
  }

  /* The first time each control is used, for the diary. */
  const KEYS = [['run', 'run'], ['jump', 'jump'], ['attack', 'claw'], ['heavy', 'bite'], ['dodge', 'dodge'], ['use', 'eat'], ['drop', 'creep'], ['change', 'change'], ['stance', 'stand'], ['howl', 'howl'], ['rush', 'rush']];
  function note(s, p, inp) { if (inp.x || inp.y) used(s, 'walk'); if (p.state === 'climb') used(s, 'climb'); for (const [k, n] of KEYS) if (inp[k]) used(s, n); }

  // ---- The end ----------------------------------------------------------------------------------
  const RANK = [[0, 'A Hungry Stray'], [1500, 'A Prowler'], [5000, 'A Hunter'], [12000, 'The Terror'], [22000, 'The Nightmare'], [38000, 'The Legend']];
  function finish(s, why) { if (s.over) return; s.over = { why, t: 0, at: s.night.t }; emit(s, why); sum(s); }
  /* Everything the page at the end needs. boss.js calls it once more, when it is known who struck the last blow. */
  function sum(s) {
    const O = s.over, q = s.score, c = q.counts, p = s.player; if (!O || (O.how && !O.by) || O.summed) return; if (O.by) O.summed = true;
    const boar = s.animals.find((o) => o.kind === 'boar' && !o.own && o.hp > 0 && hypot(o.x - p.x, o.y - p.y) < 70), n = O.by || (boar ? 'a boar' : ''), who = { bill: 'a guard with a bill', bow: 'a crossbow', crossbow: 'a crossbow bolt', captain: 'the captain of the watch', lantern: 'a lantern bearer' }[n] || (n ? the(n) : 'the night');
    O.how = O.why === 'dawn' ? (p.rage ? 'The sun came up and took the rage out of you.' : 'You were still alive when the sun came up.') : (p.rage ? 'You lost control, and ' + who + ' killed you.' : 'Killed by ' + who + ', ' + geo.placeName(p.x, p.y) + '.') + ' ' + hourName(O.at) + '.';
    let r = 0; RANK.forEach((l, i) => { if (q.points >= l[0]) r = i; }); q.rank = r; const of = (q.great || 0) > 1 ? 'of Kings and Beasts' : q.great ? 'with a Great Kill' : down(s) ? 'Who Silenced the Bell' : (q.high || 0) > 90 ? 'of the Rooftops' : (c.guard || 0) >= 6 ? 'of the Watch' : (q.escapes || 0) >= 4 ? 'Nobody Could Hold' : (c.bird || 0) + (c.owl || 0) >= 4 ? 'of the Air' : (c.deer || 0) + (c.boar || 0) + (c.hare || 0) + (c.squirrel || 0) >= 6 ? 'of the Wood' : (c.person || 0) >= 8 ? 'of Cheap Street' : (c.person || c.guard) ? 'of the Back Lanes' : 'Who Ate Nobody';
    q.title = RANK[r][1] + ' ' + of; q.goals = (s.goals || []).filter((g) => g.done).length; q.might = p.might;
    q.lines = [['Goals', q.goals + ' of 3'], ['People', c.person || 0], ['Guards', c.guard || 0], ['Animals', ['cow', 'deer', 'boar', 'hare', 'bird', 'squirrel', 'owl', 'fox', 'crow', 'pigeon', 'duck', 'rat', 'cat', 'mouse'].reduce((v, k) => v + (c[k] || 0), 0)], ['Best hunt in the air', (s.hunt && s.hunt.best) || 0], ['Great kills', q.great || 0], ['Lost control', q.rages || 0], ['Got yourself back', q.freed || 0], ['Points it cost', q.paid || 0], ['Escapes', q.escapes || 0], ['Longest chain', q.best], ['Furthest over the roofs', round(q.up || 0) + ' m']];
  }
  const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], hourName = (t) => { const h = (22 + t / 60) | 0, m = ((t % 60) / 15) | 0; return ['About ', 'A quarter past ', 'Half past ', 'A quarter to '][m] + HOURS[(m === 3 ? h + 1 : h) % 12]; };
  Object.assign(WW, { finish, sum });

  // ---- The diary: one plain line of facts for each night, for play-tests -------------------------
  /* how: only when the night was left before its end. */
  WW.summary = function (s, how) {
    const q = s.score, O = s.over, T = s.tally || { first: {}, meals: {} }, p = s.player, D = s.deed, r = (v) => round(v || 0);
    return { id: s.seed, secs: r(O ? O.at : s.night.t), of: s.night.length, end: how || (O ? (O.why === 'dawn' ? 'dawn' : 'killed') : 'left'), by: (O && O.by) || '', angry: !!p.rage, points: q.points, title: q.title || '', might: p.might + 1, goals: (s.goals || []).filter((g) => g.done).length, meals: Object.assign({}, T.meals), rages: q.rages || 0, freed: q.freed || 0, paid: q.paid || 0, great: q.great || 0, bell: D && D.done ? r(D.t) : null, all: r(T.all), roofs: r(T.roofs), wood: r(T.wood), seen: T.seen || 0, lost: T.lost || 0, chain: q.best || 0, kill: T.kill === undefined ? null : T.kill, first: Object.assign({}, T.first) };
  };
  /* The same as text a person can read, newest night first. */
  WW.nightText = function (l) {
    const at = (t) => (t === null || t === undefined ? 'never' : ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0')), list = (o, f) => Object.keys(o || {}).map(f).join(', ') || 'nothing';
    return ['Werwolf, ' + l.length + (l.length === 1 ? ' night' : ' nights')].concat(l.slice().reverse().map((n) => [
      (n.when || '') + '  ' + (n.end === 'dawn' ? 'Lasted until dawn' : n.end === 'killed' ? 'Killed by ' + (n.by || 'something') + ' after ' + at(n.secs) : 'Left after ' + at(n.secs)) + (n.angry ? ', out of control' : '') + '. ' + n.points + ' points, strength ' + (n.might || n.size) /* so it was called in older nights */ + ' of 4, ' + n.goals + ' of 3 goals.' + (n.with ? ' Played with ' + n.with + '.' : ''),
      '  Ate: ' + list(n.meals, (k) => n.meals[k] + ' ' + k) + '. First kill: ' + at(n.kill) + '. Longest chain: ' + n.chain + '.',
      '  Lost control ' + n.rages + ' times (' + n.paid + ' points gone), got back by dodging ' + (n.freed || 0) + ' times. Great kills: ' + n.great + '. Bell down: ' + at(n.bell) + '.',
      '  Went ' + n.all + ' m, ' + n.roofs + ' m over roofs, ' + n.wood + ' m in the wood. Seen ' + n.seen + ' times, got away ' + n.lost + ' times.',
      '  First used: ' + list(n.first, (k) => k + ' ' + at(n.first[k])) + '.'].join('\n'))).join('\n\n') + '\n';
  };

  // ---- The rage -----------------------------------------------------------------------------------
  function begin(s) {
    const p = s.player, l = s.bosses.filter((b) => b.hp > 0); if (p.form !== 'wolf') WW.become(s, 'wolf'); p.eat = null; p.attack = null; p.charge = p.stance = 0; if (p.state === 'climb' || p.state === 'hang') { p.state = 'free'; p.climb = null; p.airFrom = p.z; }
    const b = l.length ? l[(WW.rnd(s) * l.length) | 0] : null, had = p.hp / WW.maxHp(p); p.hp = WW.maxHp(p); p.stamina = 100; const q = s.score, cost = round(q.points * COST.points / 5) * 5; q.rages = (q.rages || 0) + 1; q.points -= cost; q.paid = (q.paid || 0) + cost; q.chain = q.chainT = 0; p.most = 0;
    p.rage = { t: 0, had, cost, hold: 0, left: b ? RAGE.most : RAGE.wild, far: 0, to: 0, open: 0, done: 0, boss: b ? b.id : 0, part: 'howl', way: null, i: 0, l: null, li: 0, over: false, x: p.x, y: p.y, z: p.z, check: 0, stuck: 0, side: 0, sideT: 0, leap: 0, bound: 2, prey: 0, n: 4, back: 0, turn: 1, guard: 0, late: 0, duck: -1, pull: 0, px: 0, py: 0, key: 0, jump: false }; emit(s, 'rage', { boss: b ? b.kind : null, name: b ? b.name : null, cost, x: p.x, y: p.y, z: p.z }); noise(s, p.x, p.y, 1400, 'howl', 'player');
  }
  /* You wake where it left you: weak, still hungry, and half the town has heard it. The better you ducked, the more of you is left, but never more than there was: starving on purpose heals nothing.
   * how: 'fed' the boss is eaten, 'freed' you got yourself back by dodging, which costs less, 'worn' its time was up. Whatever the beast was doing stops here, so that the next key you press is yours. */
  function calm(s, how) {
    const p = s.player, r = p.rage || {}, m = WW.maxHp(p), had = r.had !== undefined ? r.had : 1, q = s.score, free = how === 'freed', cap = free ? FREED.hp : COST.hp[1], b = s.bosses.find((o) => o.id === r.boss && o.hp > 0); p.rage = null;
    p.hp = clamp(p.hp * cap, m * COST.hp[0], m * clamp(had, COST.hp[0], cap)); p.hunger = free ? FREED.hunger : COST.hunger; p.hungry = LEVEL.filter((l) => p.hunger >= l).length; p.lull = WAKE.lull; if (free) { const back = round((r.cost || 0) * FREED.points / 5) * 5; q.freed = (q.freed || 0) + 1; q.points += back; q.paid = max(0, (q.paid || 0) - back); }
    p.attack = p.eat = p.caught = p.arc = null; p.charge = p.buffer = 0; if (p.state === 'dodge') { p.state = 'free'; p.hop = p.again = null; } if (p.state === 'free') { const k = b && b.hp > 0 && (b.x - p.x) * p.vx + (b.y - p.y) * p.vy > 0 ? 0 : min(1, 120 / max(1, p.speed)); p.vx *= k; p.vy *= k; p.speed *= k; p.leap = null; } /* a hop or a leap ends here: you do not wake up flying at him */ p.stamina = WAKE.stamina; p.tired = false; p.wait = 0; p.stun = p.state === 'free' && p.ground ? WAKE.stun : 0; p.safe = p.woke = WAKE.safe; s.tip = null; if (b && (b.mode === 'fight' || b.mode === 'strike')) { b.away = WAKE.safe; b.sore = b.swings = 0; }
    emit(s, 'calm', { how, x: p.x, y: p.y, z: p.z, text: free ? 'You are back in control.' + (b && b.away > 0 ? ' ' + b.name.split(',')[0] + ' stands back for a moment.' : '') : how === 'fed' ? 'You are back in control, but weak. The watch has heard it.' : 'It has worn off. You are back in control, but weak.' }); noise(s, p.x, p.y, COST.heard, 'fight', 'player'); if (WW.trouble && !free) WW.trouble(s, 20);
  }
  /* The one it fought stands back for the seconds in which nothing can hurt you: his blow is off, he faces you and gives way step by step, as far as his ground goes. Runs after boss.js, every step anew. */
  function aside(s, b) {
    const p = s.player; b.away -= DT; if (b.hp <= 0 || p.rage || b.mode === 'idle') { b.away = 0; return; } const a = atan2(b.y - p.y, b.x - p.x), d = hypot(b.x - p.x, b.y - p.y), B = WW.BOSS[b.kind];
    b.mode = 'strike'; b.act = 'watch'; b.after = b.openOf = max(DT, b.away); b.due = b.wind = b.dash = b.fly = b.reel = b.block = b.back = b.k = b.speed = 0; b.tell = b.wave = b.then = null; b.open = false; b.soon = 9; b.heading = wrap(b.heading + clamp(wrap(a + PI - b.heading), -5 * DT, 5 * DT));
    const q = d < 230 ? geo.push(b.x + cos(a) * 80 * DT, b.y + sin(a) * 80 * DT, b.r, b.z, b.tall) : null; if (q && hypot(q.x - b.home[0], q.y - b.home[1]) < B.arena) { b.act = 'step'; b.speed = 80; b.x = q.x; b.y = q.y; b.z = geo.floorAt(b.x, b.y, b.z); }
  }
  /* Metres still to go to the boss, along the way it has found. It only ever goes down, unless it is thrown well off that way. */
  function toGo(p, r, b) { let x = p.x, y = p.y, w = 0; if (r.way) for (let i = min(r.i, r.way.length - 1); i < r.way.length - 1; i++) { w += hypot(r.way[i][0] - x, r.way[i][1] - y); x = r.way[i][0]; y = r.way[i][1]; } const m = ceil((w + hypot(b.x - x, b.y - y)) / 40); if (!r.far || m < r.far || m > r.far + 5) r.far = m; }
  /* The beast has the reins. What you press is taken away and only two things of it remain: the moment to dodge, and a tug at the lead. */
  function drive(s, inp) {
    const p = s.player, r = p.rage, b = s.bosses.find((o) => o.id === r.boss), jump = inp.jump && !r.jump, press = inp.dodge || jump; r.jump = !!inp.jump;
    const key = inp.x || inp.y ? 1 + (round(atan2(inp.y, inp.x) * 4 / PI) + 8) % 8 : 0; if (key && key !== r.key) { r.pull = min(1, r.pull + 0.3); r.px = inp.x; r.py = inp.y; } r.key = key; r.pull = max(0, r.pull - 0.7 * DT);
    for (const k of ['run', 'jump', 'attack', 'claw', 'heavy', 'dodge', 'use', 'change', 'drop', 'stance', 'howl', 'rush']) inp[k] = false; inp.x = inp.y = 0; inp.aim = p.heading; r.t += DT; p.stamina = max(p.stamina, 45); p.tired = false; r.guard = max(0, r.guard - DT); if (r.guard > 0) p.safe = max(p.safe, 0.06); r.late = max(0, r.late - DT); r.open = max(0, (r.open || 0) - DT); r.done = max(0, (r.done || 0) - DT); r.rash = max(0, (r.rash || 0) - 0.5 * DT); r.left = max(0, (b ? RAGE.most : RAGE.wild) - r.t); if (r.way && b && r.to !== b.id) r.way = null;
    if (r.part === 'howl') { p.safe = max(p.safe, 0.1); if (b) { if (!r.way && s.routes > 0) find(s, p, r, b.home ? b.home[0] : b.x, b.home ? b.home[1] : b.y); toGo(p, r, b); } if (r.t > RAGE.howl) r.part = b ? 'run' : 'wild'; return; }
    if (b && b.mode === 'gone') { calm(s, 'fed'); return; } if (b && b.hp <= 0) { feed(s, inp, p, r, b); return; }
    if (r.left <= 0) { calm(s, 'worn'); return; } // whatever happens, it ends
    if (!b) { rampage(s, inp, p, r); return; }
    const d = hypot(b.x - p.x, b.y - p.y); if (r.part === 'run') { p.hp = max(p.hp, WW.maxHp(p) * RAGE.floor); if (d < 400 && p.z - b.z < 130 && (d < 150 || geo.sees(p.x, p.y, p.z + 50, b.x, b.y, b.z + 60))) { r.part = 'fight'; r.near = r.near || r.t; r.l = null; r.n = 5; p.hp = max(p.hp, WW.maxHp(p) * 0.85); emit(s, 'rival', { id: b.id, kind: b.kind, x: b.x, y: b.y, z: 90 }); } }
    else if (d > 720) { r.part = 'run'; r.way = null; r.far = 0; } if (r.part === 'run') toGo(p, r, b);
    if (r.part === 'fight') maul(s, inp, p, r, b, d, press); else travel(s, inp, p, r, b.home ? b.home[0] : b.x, b.home ? b.home[1] : b.y);
    if (r.pull > 0.05 && (inp.x || inp.y)) { inp.x += r.px * r.pull * 0.6; inp.y += r.py * r.pull * 0.6; const m = hypot(inp.x, inp.y); if (m > 1) { inp.x /= m; inp.y /= m; } }
  }
  const toward = (inp, a) => { inp.x = cos(a); inp.y = sin(a); };
  /* Seconds until harm reaches it, or 9: what boss.js says, and in the last moment also a blow or a charge it is just running into, so that nothing heavy comes without the key. */
  function coming(p, b) {
    const n = b.soon === undefined ? 9 : b.soon, T = b.tell, M = b.move; if (n < 8 || !T || !M || M.fly || T.shape === 'ring') return n; const t = b.dash > 0 ? ((p.x - T.x) * cos(T.a) + (p.y - T.y) * sin(T.a) - b.ran - b.r - p.r) / M.dash : b.due > 0 ? b.due + (M.dash ? max(0, hypot(p.x - b.x, p.y - b.y) - b.r - p.r) / M.dash : 0) : 9;
    return t > -0.05 && t <= RAGE.window && abs(p.z - b.z) < 60 && WW.within(T, p.x + p.vx * t, p.y + p.vy * t) ? max(t, 0) : n;
  }
  /* Teeth and claws: rush in, tear, spring back, come round, rush in again. */
  function maul(s, inp, p, r, b, d, press) {
    const a = atan2(b.y - p.y, b.x - p.x), k = p.r + b.r; inp.aim = a; const soon = coming(p, b); r.seen = soon < 8 ? (r.seen || 0) + DT : 0; if (b.wave && (soon > 8 || r.seen < 0.1)) p.safe = max(p.safe, 2 * DT); // a wave it only drops or runs into at the last moment goes by
    for (const g of s.guards) if (hypot(g.x - p.x, g.y - p.y) < 1000) { g.rest = max(g.rest || 0, 1); if (g.mode === 'attack' && g.hp > 0) { g.mode = 'chase'; g.wind = 0; } } // the watch stands round and dares not come between them, whatever their captain calls: a blow already begun is called off
    if (soon < 8 && r.duck < 0) r.duck = WW.rnd(s); else if (soon > 8) r.duck = -1;
    // Your part of it. The key is bright from the last RAGE.window seconds before the harm until then (r.open), also when it has ducked by itself meanwhile or stepped out of the way: who presses on the bright key was in time. One blow counts once. What comes too suddenly to press for (r.seen) it ducks by itself
    if (soon <= RAGE.window && !(r.open > 0) && !(r.done > 0)) r.open = max(soon, DT); const now = (soon <= RAGE.window || r.open > 0) && !(r.done > 0), good = press && now && r.late <= 0, own = soon < 0.16 && r.guard <= 0 && (r.duck < WW.BOSS[b.kind].match.own[b.big || 0] || r.seen < 0.2); if (now && r.late <= 0) s.tip = { key: 'Space', text: 'now' };
    if (good) { r.n = max(r.n, 4); r.hard = true; r.open = r.rash = 0; r.done = 0.5; r.hold = min(1, (r.hold || 0) + RAGE.duck); emit(s, 'evade', { x: p.x, y: p.y, z: p.z + 60, hold: r.hold }); if (r.hold >= 1) { calm(s, 'freed'); return; } }
    if (good || own) { r.guard = 0.5; r.back = 0; r.duck = 2; inp.dodge = p.state === 'free'; toward(inp, a + r.turn * (b.kind === 'bear' ? 1.6 : 2)); r.turn = -r.turn; return; }
    if (press && !now && !(r.done > 0)) { r.late = (r.late > 0 || soon < 8 ? RAGE.miss : RAGE.miss * 0.5) + RAGE.rash * (r.rash || 0); r.rash = min(5, (r.rash || 0) + 1); r.hold = max(0, (r.hold || 0) - RAGE.slip); } // too early, or at nothing: the next moment does not count, and a little of you slips away again
    if (p.state !== 'free') { if (p.state === 'climb' || p.state === 'hang') { const c = p.climb; if (c && c.nx * cos(a) + c.ny * sin(a) < -0.3 && p.z - b.z < 130) wall(s, inp, p, r); else { inp.drop = true; toward(inp, a); } } return; } // over what stands between them, off everything else
    if (p.z - b.z > 60) { getoff(s, inp, p, r, a); return; } r.off = null;
    if (b.open && b.after > 0.5) { r.back = 0; r.n = max(r.n, 2); }                 // it smells weakness
    if (r.back > 0) { r.back -= DT; const w = d < 150 ? 2.3 : 1.45; toward(inp, a + r.turn * w); inp.run = true; if (r.back <= 0) r.n = 3 + ((WW.rnd(s) * 5) | 0); return; }
    if (d > k + 58) { toward(inp, a + (d > 260 ? sin(s.time * 5) * 0.25 : 0)); inp.run = d > 130; if (!p.attack && p.ground && d < k + 210 && p.speed > 300 && r.prey < s.time) { inp.attack = true; r.prey = s.time + 1.4; } stall(s, inp, p, r, a); return; }
    if (p.attack) return; r.gap = (r.gap || 0) - DT; if (r.gap > 0) return; if (r.n <= 0) { r.back = 0.45 + WW.rnd(s) * 0.7; r.turn = WW.rnd(s) < 0.5 ? 1 : -1; return; }
    if (r.hard || b.block > 0 && WW.rnd(s) < 0.7) { inp.heavy = true; r.hard = false; } else inp.attack = true; r.n--; r.gap = 0.06 + WW.rnd(s) * 0.2; toward(inp, a);
  }
  /* On a roof or a lintel right above him "toward him" is no way at all: off by the nearest side from which it goes down, and it stays with that side. */
  function getoff(s, inp, p, r, a) {
    if (!r.off || r.off.t < s.time) { let v = 1e9, h = a; for (let i = 0; i < 16; i++) { const g = a + i * PI / 8 + 0.1; for (let u = 26; u < 330; u += 24) { const x = p.x + cos(g) * u, y = p.y + sin(g) * u; if (!geo.clear(x, y, p.r * 0.7, p.z + 2, 50)) break; const f = geo.floorAt(x, y, p.z, 12); if (f > p.z - 45) continue; const q = u + 45 * abs(wrap(g - a)) + (f - geo.world.ground(x, y) > 60 ? 90 : 0) + WW.rnd(s) * 30; if (q < v) { v = q; h = g; } break; } } r.off = { a: h, t: s.time + 1.6 }; }
    toward(inp, r.off.a); inp.run = true;
  }
  /* The kill is eaten where it lies. Then it is over. */
  function feed(s, inp, p, r, b) { r.part = 'feed'; p.safe = max(p.safe, 0.1); if ((r.fed = (r.fed || 0) + DT) > 10) { calm(s, 'fed'); return; } if (p.state === 'climb' || p.state === 'hang') { inp.drop = true; return; } if (p.state !== 'free' || !p.ground) return; const d = hypot(b.x - p.x, b.y - p.y); if (d < b.r + 34) { if (abs(b.z - p.z) < 50) { p.attack = null; p.eat = WW.fight.meal(b); emit(s, 'eat', { x: b.x, y: b.y }); } return; } const a = atan2(b.y - p.y, b.x - p.x); if (p.z - b.z > 60) getoff(s, inp, p, r, a); else { toward(inp, a); stall(s, inp, p, r, a); watch(s, p, r); } }
  /* Nothing great is left alive: then everybody will do, for a while. */
  function rampage(s, inp, p, r) { r.part = 'wild'; p.hp = max(p.hp, 12); let t = r.mark && [...s.people, ...s.guards].find((o) => o.id === r.mark && o.hp > 0 && o.mode !== 'in'); if (!t || s.frame % 90 === 0) { t = WW.around(s, p.x, p.y, 1400, (o) => o.group === 'person' || o.group === 'guard')[0]; r.mark = t ? t.id : 0; r.way = null; } if (!t) { travel(s, inp, p, r, geo.world.spots.market.x, geo.world.spots.market.y); return; } const d = hypot(t.x - p.x, t.y - p.y); if (d < 110) { inp.aim = atan2(t.y - p.y, t.x - p.x); toward(inp, inp.aim); inp.run = d > 60; if (!p.attack && p.state === 'free') inp.attack = true; return; } if (r.way && hypot(r.gx - t.x, r.gy - t.y) > 160) r.way = null; travel(s, inp, p, r, t.x, t.y); }

  /* What the screen says while the beast has the reins, as plain data: `ends` what ends it, `part` where it is in that, `boss` and `health` 0..1 of the one it wants, `hold` 0..1 or -1 when there is nothing to fill and `how` it is filled,
   * and `key`: '' there is nothing to press, 'wait' nothing is coming yet, 'soon' something is, 'now' press, 'early' that was too soon, 'good' that was in time. `can` is true while a press counts, `till` the seconds until the key turns bright. */
  WW.rageSays = function (s) {
    const p = s.player, r = p.rage; if (!r) return null; const b = s.bosses.find((o) => o.id === r.boss), who = b ? the(b.name.split(',')[0]) : '', off = r.left === undefined ? 99 : r.left, dawn = s.night.length - s.night.t, left = max(1, ceil(min(off, dawn))), wears = left > 15 ? '' : dawn < off ? '. Dawn ends it in ' + left + ' s' : '. It wears off in ' + left + ' s';
    if (!b) return { ends: 'Nobody strong is left to fight. It wears off by itself.', part: left + ' s left', boss: '', health: 0, hold: -1, how: '', key: '', can: false };
    if (b.hp <= 0) return { ends: 'It ends when ' + who + ' is eaten.', part: p.eat ? 'Feeding: ' + max(1, ceil((p.eat.total || 0) - (p.eat.t || 0))) + ' s left' : 'Going to feed', boss: b.name, health: 0, hold: -1, how: '', key: '', can: false };
    const f = r.part === 'fight', soon = coming(p, b), key = !f ? '' : r.done > 0 ? 'good' : r.late > 0 ? 'early' : soon <= RAGE.window || r.open > 0 ? 'now' : soon < 8 ? 'soon' : 'wait';
    return { ends: 'It ends when ' + who + ' is dead and eaten.', part: (f ? (wears ? 'Fighting him' : 'Fighting him. You can still dodge') : (r.near ? 'Back to him: ' : 'Running to him: ') + max(1, r.far || ceil(hypot(b.x - p.x, b.y - p.y) / 40)) + ' m') + wears, boss: b.name, health: clamp(b.hp / b.max, 0, 1), hold: clamp(r.hold || 0, 0, 1), how: (f ? 'Dodge' : 'In the fight, dodge') + ' in time to fill it. When it is full, you are free.', key, can: key === 'now', till: max(0, soon - RAGE.window) };
  };

  // ---- The way there: along the streets, and straight over the houses where that is quicker -----
  const PACE = 425; let net = null;
  /* Seconds for a straight line over whatever is in the way. The town wall is no way in: its battlement cannot be climbed from outside. */
  const inside = (x, y) => { const D = WW.LAND; return !D || (x > D.WEST && x < D.EAST && y > D.NORTH && y < D.QUAY); };
  function across(x0, y0, z0, x1, y1) { const L = hypot(x1 - x0, y1 - y0), n = ceil(L / 60); let t = L / PACE, z = z0, out = !inside(x0, y0); for (let i = 1; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n), h = x < 5400 ? geo.world.ground(x, y) : geo.floorAt(x, y, 3000, 14), u = h - z, w = geo.world.water(x, y); if (out && h > 225) { t += 30; out = false; } if (u > 14) t += u > 60 ? u / 150 + 0.45 : 0.12; if (h > 480) t += 2; if (w !== null && w !== undefined) t += 60 / PACE; if (x < 5400) t += 0.03; /* round the trees */ z = h; } return t; }
  function plan(s, p, gx, gy) {
    const G = geo.world.streets, n = G.nodes.length; if (!net || net.of !== G) { net = { of: G, out: G.nodes.map(() => []) }; for (const e of G.edges) { const t = hypot(G.nodes[e.a].x - G.nodes[e.b].x, G.nodes[e.a].y - G.nodes[e.b].y) / PACE; net.out[e.a].push([e.b, t]); net.out[e.b].push([e.a, t]); } }
    const best = G.nodes.map(() => 1e9), from = G.nodes.map(() => -1), via = [], done = G.nodes.map(() => false), hits = [], wild = (x) => x < 5400;
    // On to a street: the nearest ones (from outside the wall also the roads out there), or straight to a crossing if that is quicker
    for (const e of G.edges) { const a = G.nodes[e.a], b = G.nodes[e.b], dx = b.x - a.x, dy = b.y - a.y, k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1), x = a.x + dx * k, y = a.y + dy * k; hits.push([hypot(x - p.x, y - p.y), e, x, y]); }
    hits.sort((a, b) => a[0] - b[0]); const out = !inside(p.x, p.y), near = hits.slice(0, out ? 2 : 4).concat(out ? hits.filter((h) => !inside(h[2], h[3])).slice(0, 3) : []); for (const [, e, x, y] of near) { const t = across(p.x, p.y, p.z, x, y); for (const k of [e.a, e.b]) { const q = t + hypot(G.nodes[k].x - x, G.nodes[k].y - y) / PACE; if (q < best[k]) { best[k] = q; via[k] = [x, y]; } } }
    G.nodes.forEach((a, k) => { const d = hypot(a.x - p.x, a.y - p.y); if (d > 2600 || (wild(p.x) && wild(a.x))) return; const t = across(p.x, p.y, p.z, a.x, a.y); if (t < best[k]) { best[k] = t; via[k] = null; } });
    const end = G.nodes.map((a) => (hypot(a.x - gx, a.y - gy) < 2400 ? across(a.x, a.y, 0, gx, gy) : 1e9)); let last = -1, bt = 1e9;
    for (let i = 0; i < n; i++) { let c = -1; for (let k = 0; k < n; k++) if (!done[k] && best[k] < 1e8 && (c < 0 || best[k] < best[c])) c = k; if (c < 0) break; done[c] = true; if (best[c] + end[c] < bt) { bt = best[c] + end[c]; last = c; } for (const [k, t] of net.out[c]) if (best[c] + t < best[k]) { best[k] = best[c] + t; from[k] = c; } }
    const L = hypot(gx - p.x, gy - p.y); if (last < 0 || (L < 3200 && !(wild(p.x) && L > 500) && across(p.x, p.y, p.z, gx, gy) < bt)) return [[gx, gy]];
    const l = []; for (let c = last; c >= 0; c = from[c]) { l.push([G.nodes[c].x, G.nodes[c].y]); if (from[c] < 0 && via[c]) l.push(via[c]); } l.reverse(); l.push([gx, gy]); return l;
  }
  function find(s, p, r, gx, gy) { s.routes = 0; r.way = plan(s, p, gx, gy); r.gx = gx; r.gy = gy; r.i = 0; r.l = null; r.to = r.boss; }
  function travel(s, inp, p, r, gx, gy) {
    if (!r.way) { if (s.routes <= 0) return; find(s, p, r, gx, gy); }
    if (p.state === 'climb' || p.state === 'hang') { wall(s, inp, p, r); watch(s, p, r); return; }
    const W = r.way; let t = W[min(r.i, W.length - 1)]; if (r.i < W.length - 1) { const n = W[r.i + 1]; if (hypot(t[0] - p.x, t[1] - p.y) < 110 || (s.frame % 24 === 0 && p.ground && hypot(n[0] - p.x, n[1] - p.y) < 1500 && geo.walkable(p.x, p.y, n[0], n[1]))) { r.i++; r.l = null; r.stuck = 0; t = n; } }
    const high = p.z - geo.world.ground(p.x, p.y) > 50; if (r.l && r.over && !high && p.ground && s.frame % 45 === 0 && r.stuck === 0) r.l = null;
    if (!r.l) { const d = hypot(t[0] - p.x, t[1] - p.y); r.li = 0; r.over = false; if (high || geo.walkable(p.x, p.y, t[0], t[1])) { r.l = [t]; r.over = high; } else if (s.routes > 0) { s.routes--; const l = geo.route(p.x, p.y, t[0], t[1], 2600); let len = 0; if (l) for (let i = 1; i < l.length; i++) len += hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); const e = l && l[l.length - 1]; if (l && hypot(e[0] - t[0], e[1] - t[1]) < 90 && r.stuck < 3 && (p.x < 5400 || len / PACE < across(p.x, p.y, p.z, t[0], t[1]) + 0.4)) r.l = l; else if (l && p.x < 5400 && r.stuck < 4) r.l = l; else { r.l = [t]; r.over = true; } } else return; }
    const q = r.l[min(r.li, r.l.length - 1)], d = hypot(q[0] - p.x, q[1] - p.y); if (d < 44 + p.speed * 0.08) { if (r.li < r.l.length - 1) r.li++; else if (r.i < W.length - 1 || !r.over) { r.l = null; if (r.i < W.length - 1 && hypot(t[0] - p.x, t[1] - p.y) < 140) r.i++; } }
    let a = atan2(q[1] - p.y, q[0] - p.x); inp.run = true; watch(s, p, r); a = stall(s, inp, p, r, a); if (r.leap > 0 || r.sideT > 0) return;
    // Whoever is in the way
    if (p.state === 'free' && !p.attack && r.prey < s.time && s.frame % 5 === 0) { const v = WW.around(s, p.x, p.y, 210, (o) => (o.group === 'person' || o.group === 'guard') && o.mode !== 'down' && abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) < 0.85 && abs((o.z || 0) - p.z) < 60)[0]; if (v) { r.prey = s.time + (v.group === 'guard' ? 0.9 : 1.5) + WW.rnd(s); inp.attack = true; inp.aim = atan2(v.y - p.y, v.x - p.x); toward(inp, inp.aim); return; } }
    if (p.ground && d < 360 && abs(wrap(a - p.heading)) > 1) inp.run = false; // flat out it would run rings round a point beside it for ever
    // It does not trot. On a clear stretch it bounds
    if (p.ground && p.speed > 390 && d > 520 && (r.bound -= DT) < 0) { inp.jump = true; if (r.bound < -0.26) r.bound = 1.3 + WW.rnd(s) * 2.6; }
    toward(inp, a + (d > 300 && !r.over ? sin(s.time * 3.1) * 0.07 : 0));
  }
  /* Up anything that is a wall, never up a tree. */
  function wall(s, inp, p, r) { const w = geo.world.parts[p.climb && p.climb.id]; if (!p.climb || (w && w.round && w.hw < 40)) { inp.drop = true; r.side = r.side || (WW.rnd(s) < 0.5 ? 1 : -1); r.sideT = 0.45; return; } inp.run = true; if (r.leap > 0) { r.leap -= DT; inp.jump = r.leap < 0.1; inp.x = p.climb.ny; inp.y = -p.climb.nx; if (r.leap <= 0) r.sideT = 0.5; return; } inp.x = -p.climb.nx; inp.y = -p.climb.ny; }
  /* It must never look stuck. Every 0.7 s: has it moved? If not, first aside, then a great leap, then another way. */
  function watch(s, p, r) { r.check += DT; if (r.check < 0.7) return; const m = hypot(p.x - r.x, p.y - r.y) + abs(p.z - r.z); r.check = 0; r.x = p.x; r.y = p.y; r.z = p.z; if (p.attack || p.stun > 0 || p.state === 'pull') return; if (m > 70) { r.stuck = max(0, r.stuck - 0.2); return; } r.stuck = (r.stuck | 0) + 1; r.side = WW.rnd(s) < 0.5 ? 1 : -1; if (r.stuck % 4 === 1) { r.sideT = 0.4; r.l = null; } else if (r.stuck % 4 === 2) r.leap = 0.7; else if (r.stuck % 4 === 3) { r.sideT = 0.9; r.l = null; } else r.way = null; }
  function stall(s, inp, p, r, a) { if (r.leap > 0) { r.leap -= DT; inp.run = true; inp.jump = r.leap > 0.08; toward(inp, a); } else if (r.sideT > 0) { r.sideT -= DT; inp.run = true; toward(inp, a + r.side * 1.35); } return a; }
  WW.mod.night = { step, late }; WW.rageGoal = plan;
})(typeof globalThis !== 'undefined' ? globalThis : window);
