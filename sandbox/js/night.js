/* The clock, hunger, what happens when you do not eat, and the morning after.
 *
 * One minute is one hour: it starts at ten in the evening and ends at five. s.night.part says where you are in it:
 * 'quiet' (few guards), 'dark' (after midnight, many more), 'bells' (the last hour, from the first bell).
 * It rains on most nights, most of the night, and one hour of it is a storm; on the others that hour is fog. s.tip and s.night.weather are there for the screen.
 * The stronger you are the faster you get hungry. Whoever you kill while you have lost control is dead all the same.
 * A rage is a starving wolf: he goes for the nearest beating heart, whosever it is, and you can only lean him away. It ends when he has eaten enough, or after RAGE.wild seconds. If the nearest is one of the great ones he fights him, and then it ends
 * when that one is dead and eaten, or when you have got yourself back (p.rage.hold, filled by dodging in time), or after RAGE.most seconds. WW.rageSays(s) is what the screen says meanwhile.
 * s.deed is what only the strongest wolf can do: pull down the great bell. s.saw is who has seen you, s.dead who died (fight.js), and WW.morning(s) says both in words.
 * s.tally is the diary of the night, WW.summary(s) the short of it. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap, lerp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, ceil, round, PI } = Math, S0 = WW.sim, noise = S0.noise, H = C.hunger;
  const MIDNIGHT = 120, HOUR = 60, WATCH = 0.3, EXTRA = 10, DRY = 0.3, SOAK = 20, DRAIN = 60;   // when more guards come, how long the weather lasts, the share held back until then, how many more; the share of nights without rain, and the seconds until the ground is wet and dry again
  const LEVEL = [55, 74, 88], WARN = ['Your stomach growls. Eat something.', 'You are starving. Eat, or you will lose control.', 'It is waking up. Eat NOW.'];
  const NEED = [1.65, 1.9, 2.1, 2.3], EASY = 45, CALM = 75;              // how much faster than C.hunger.rate it comes at each strength, the first seconds, when it comes at half that, and how long nobody rings the alarm
  const COST = { hunger: 55, hp: [0.2, 0.45], heard: 1800, full: { hunger: 35, lull: 60 } }; // a rage: how hungry and how weak it leaves you, and how far off they hear it. full: when he has eaten his fill of ordinary hearts he is less hungry, and it comes slowly for longer
  const FREED = { hunger: 45, hp: 0.65 };                                 // and when you got yourself back by dodging: less hungry, and less weak
  const WAKE = { stun: 0.2, stamina: 30, safe: 3, lull: 25 };             // right after it: a short daze, enough breath to run, seconds in which nothing can hurt you, and seconds in which hunger comes at half its speed
  const BELL = { might: 3, secs: 1.6, high: 600, near: 210 };                // the great bell: who can, how long it takes, and where you must stand
  const HEART = { near: 0.8, kids: 400, enough: 40, give: 6, lean: [0.5, 1.45], from: 120, to: 600, soft: 7 }; // he leaves one heart for another when that is nearer than this share of the way, and lets everybody alone who is this near a child; so much food (C.eat) ends it; seconds he tries to get at a body. lean: how far you can lean him off his way, in radians, close to the heart (from) and far from it (to), and how quickly it takes
  const RAGE = { howl: 1.0, window: 0.35, miss: 0.5, floor: 0.55, most: 90, wild: 24, duck: 0.17, hit: 0.05, slip: 0.04, rash: 0.3 }; // most: no rage is longer than this, wild: nor the time in it that he is not after one of the great, meals not counted. duck, hit, slip: what a dodge in time gives you back of yourself, and what a blow and a wrong press take, more with every wrong one soon after the last. rash: every wrong press in a row blocks the next one this much longer. How often it ducks a blow without your help: WW.BOSS[..].match.own
  const GROWN = ['', 'You are stronger, and hungrier.', 'You are stronger still. They fall at the sight of you.', 'Nothing here is as strong as you. Now you can pull down the great bell.'];

  // ---- Everything that happens passes by here once, for the morning and for the diary ----
  const send = S0.emit, emit = (S0.emit = function (s, k, o) { send(s, k, o); if (HEAR[k]) HEAR[k](s, o || {}); });
  const HEAR = {
    snatch: (s) => first(s), kill(s, o) { if (s.player.rage) return; first(s); if (o.who === 'boss' && s.tally) s.tally.great++; },
    spotted: (s, o) => { if (s.tally) s.tally.seen++; saw(s, o.id); }, gasp: (s, o) => saw(s, o.id), maim: (s, o) => saw(s, o.id), changed: (s) => { for (const l of [s.people, s.guards]) for (const q of l) if (q.knows > s.time) saw(s, q.id, true); },
    gotaway: (s) => { if (s.tally) s.tally.lost++; }, jump: (s, o) => { if (o.high > 0.55) used(s, 'leap'); },
    hurt: (s, o) => { const r = s.player.rage; if (r && r.part === 'fight' && o.n > 0) r.hold = max(0, (r.hold || 0) - RAGE.hit); },
  };
  const secs = (t) => round(t * 10) / 10, first = (s) => { const T = s.tally; if (T && T.kill === null) T.kill = secs(s.night.t); }, used = (s, k) => { const T = s.tally; if (T && T.first[k] === undefined) T.first[k] = secs(s.night.t); }, the = (n) => n.replace(/^The /, 'the ');
  /* Somebody has seen you with their own eyes. face: they saw you change, and know who you are. */
  function saw(s, id, face) { let q = s.saw.find((o) => o.id === id); if (!q) { const p = s.player, o = s.people.find((v) => v.id === id) || s.guards.find((v) => v.id === id); if (!o || !(p.form === 'wolf' || p.state === 'change' || o.knows > s.time)) return; s.saw.push((q = Object.assign(S0.who(o), { t: s.time, face: 0 }))); } if (face) q.face = 1; }

  // ---- Getting stronger -------------------------------------------------------------------------
  /* So much of a meal: part is one pull of it, or all of it at once. o is the body, if it is still there after that.
   * Everybody fills and heals him. Only animals and the great ones make him stronger for good, a person or a man of the watch does not. */
  WW.feed = function (s, what, part = 1, o) {
    const p = s.player, n = (C.eat[what] || 10) * part, G = C.wolf.grow; if (s.tally && (!o || o.eaten <= part)) s.tally.meals[what] = (s.tally.meals[what] || 0) + 1; if (p.rage) return; p.hunger = max(0, p.hunger - n); p.hungry = LEVEL.filter((l) => p.hunger >= l).length; p.hp = min(WW.maxHp(p), p.hp + n * H.heal * (what === 'boss' ? 9 : WW.maxHp(p) / 100));
    if (what === 'boss') { const up = max(6, (G[p.might + 1] || 0) - p.growth); if (o) o.gift = o.gift || up; p.growth += (o ? o.gift : up) * part; } // somebody great lifts him to the next step at least
    else if (what !== 'person' && what !== 'guard') p.growth += n >= 40 * part ? 2 * part : n >= 14 * part ? part : part / 2;
    let k = 0; for (let i = 0; i < G.length; i++) if (p.growth > G[i] - 1e-6) k = i; if (k <= p.might) return;
    p.might = k; p.hp = WW.maxHp(p); p.stamina = 100; emit(s, 'grow', { might: k, text: GROWN[k], x: p.x, y: p.y, z: p.z + 60 }); deed(s);
    noise(s, p.x, p.y, 800, 'howl', 'player'); if (k > 1) for (const g of s.guards) if (g.hp > 0 && abs(g.x - p.x) + abs(g.y - p.y) < 180 && g.mode !== 'gone') { g.stagger = 1.8; g.mode = 'down'; g.t = 0; }
  };

  /* Points of hunger a second, for the strength you have now. */
  WW.hungerRate = (p) => H.rate * NEED[min(p.might, NEED.length - 1)];

  // ---- What only the strongest wolf can do ---------------------------------------------------
  /* The great bell calls the watch together. Up on the church tower the strongest wolf can tear it down: after that nobody can call for help. */
  function deed(s) { const p = s.player, T = p.might >= BELL.might && s.mode === 'night' && !s.deed && geo.world.parts.find((q) => q.kind === 'belltower'); if (T) s.deed = { id: 'bell', x: T.x, y: T.y, z: T.top - 40, k: 0, done: false, bell: null }; }
  function late(s, inp) {
    if (s.frame % 20 === 0) { for (const o of s.guards) if (o.hp > 0 && o.see > 0 && (o.mode === 'chase' || o.mode === 'attack')) saw(s, o.id); for (const o of s.people) if (o.mode === 'flee' && o.gen === 0) saw(s, o.id); } // not everybody who sees him cries out first
    for (const b of s.bosses) if (b.away > 0) aside(s, b); const D = s.deed, p = s.player, w = s.watch; if (w && s.mode === 'night' && s.night.t < CALM) w.trouble = min(w.trouble, 45); if (!D || s.mode !== 'night') return; if (D.bell && D.bell.vz !== null) drop(s, D.bell);
    if (D.done) { if (w) { w.alarm = 0; w.waves = 0; w.trouble = min(w.trouble, 10); } return; }
    if (p.rage || p.form !== 'wolf' || p.might < BELL.might || p.eat || p.z < BELL.high || hypot(p.x - D.x, p.y - D.y) > BELL.near) { D.k = max(0, D.k - DT); return; }
    s.tip = { key: 'E', text: 'and hold: tear down the bell', act: 'bell' }; const was = D.k; D.k = inp.use ? D.k + DT / BELL.secs : max(0, D.k - DT); if (((was * 4) | 0) < ((D.k * 4) | 0)) emit(s, 'clang', { x: D.x, y: D.y, z: D.z, bell: true }); if (D.k < 1) return;
    let a = atan2(p.y - D.y, p.x - D.x); if (cos(a) > -0.2) a = sin(a) < 0 ? -1.9 : 1.9; // never on to the roof of the church
    D.k = 1; D.done = true; D.t = s.night.t; D.bell = { x: D.x + cos(a) * 150, y: D.y + sin(a) * 150, z: D.z, vx: cos(a) * 90, vy: sin(a) * 90, vz: 120, a }; s.tip = null;
    emit(s, 'bellfall', { x: D.x, y: D.y, z: D.z, text: 'The great bell is down. Nobody can call for help now.' });
  }
  /* Down it comes, on whoever is under it. */
  function drop(s, b) { b.vz -= C.jump.gravity * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; const f = geo.floorAt(b.x, b.y, b.z); if (b.z > f) return; b.z = f; b.vz = null; emit(s, 'crash', { x: b.x, y: b.y, z: f }); emit(s, 'bell', { n: 0, x: b.x, y: b.y, z: f }); noise(s, b.x, b.y, 2600, 'crash', 'player'); for (const o of WW.around(s, b.x, b.y, 60)) if (o.group === 'guard' || o.group === 'person') WW.hurt(s, o, 200, { down: true, heavy: true, fall: true }); }

  /* How far he has come, for the diary. */
  function went(s, p) { const T = s.tally, m = hypot(p.x - T.x, p.y - T.y) / 40; T.x = p.x; T.y = p.y; if (m < 1) { T.all += m; if (p.z - geo.world.ground(p.x, p.y) > 60) T.roofs += m; else if (p.x < 5200) T.wood += m; } }

  // ---- The hours ----------------------------------------------------------------------------
  function start(s) {
    const N = s.night, p = s.player, late = N.length - 2 * HOUR - 30, at = min(late, MIDNIGHT + 30 + WW.rnd(s) * 70), r = WW.rnd(s), u = (r - DRY) / (1 - DRY); Object.assign(N, { part: 'quiet', hour: 22, see: 1, rung: 0, weather: { kind: r < DRY ? 'fog' : 'rain', k: 0, wet: 0, peak: r < DRY ? 'fog' : 'storm', from: at, to: at + HOUR, rain: r < DRY ? null : [15 + 45 * u, N.length - 30 - 25 * ((u * 7) % 1)], sky: '', flash: 0, next: 4 }, off: [] }); s.tally = { x: p.x, y: p.y, first: {}, kill: null, meals: {}, all: 0, roofs: 0, wood: 0, seen: 0, lost: 0, rages: 0, freed: 0, great: 0 }; deed(s);
    // A quiet start: part of the watch is still in bed, those near you first, so that there is time to learn. Never when there are few
    const town = s.guards.filter((o) => !o.ward); let n = town.length > 30 && N.length > 200 ? (town.length * WATCH) | 0 : 0; const near = (g) => g.z < 60 && hypot(g.x - p.x, g.y - p.y) < 1500; for (const g of n ? town.filter((o) => o.mode === 'patrol' || (o.mode === 'post' && near(o))).reverse().sort((a, b) => near(b) - near(a)) : []) { if (n-- <= 0) break; N.off.push(g); s.guards.splice(s.guards.indexOf(g), 1); }
  }
  /* The second watch: those who were asleep, and some more. One after another they step out of a house of the watch that you cannot see from where you are, the one nearest to where they belong, and walk to their post or their round. */
  const HOUSES = ['keep', 'gate', 'north', 'hall', 'church'], unseen = (p, q) => { const d = hypot(q.x - p.x, q.y - p.y); return d > 2600 || d > 900 && ![46, 60].some((h) => geo.sees(p.x, p.y, p.z + h, q.x, q.y, 60)); };
  function relief(s) {
    if (s.frame % 90) return; const N = s.night, p = s.player, nodes = geo.world.streets.nodes, g = N.off.pop(), to = g.post ? { x: g.post[0], y: g.post[1] } : nodes[g.to % nodes.length], far = (q) => hypot(q.x - to.x, q.y - to.y);
    const h = HOUSES.map((k) => geo.world.spots[k]).filter(Boolean).map((q) => ({ x: q.x + (g.id % 5) * 14 - 28, y: q.y + (g.id % 3) * 16 - 16 })).filter((q) => unseen(p, q)).sort((a, b) => far(a) - far(b))[0]; if (!h) { N.off.unshift(g); return; } g.x = g.px = h.x; g.y = g.py = h.y; g.z = g.pz = 0; g.mode = 'back'; g.t = 0; g.path = null; g.aware = 0; s.guards.push(g);
  }
  function hours(s) {
    const N = s.night, W = N.weather, left = N.length - N.t; N.hour = (22 + N.t / 60) % 24;
    if (N.part === 'quiet' && N.t >= MIDNIGHT) { N.part = 'dark'; if (N.off.length) for (let i = 0; i < EXTRA; i++) N.off.push(WW.recruit(s, i)); emit(s, 'midnight', { text: 'Midnight. The second watch comes out.' }); }
    if (N.part !== 'quiet' && N.off.length) relief(s);
    const top = W.peak || W.kind, peak = N.t > W.from && N.t < W.to, falls = !!W.rain && N.t > W.rain[0] && N.t < W.rain[1], sky = peak ? top : falls ? 'rain' : ''; // what comes down now
    if (sky !== (W.sky || '')) { const was = W.sky; W.sky = sky; if (sky) W.kind = sky; emit(s, 'weather', { kind: sky || 'clear', text: sky === 'fog' ? 'Fog comes up from the river. They cannot see far.' : sky === 'storm' ? 'A storm. It hides you, until the lightning comes.' : sky ? (was ? 'The thunder moves on.' : 'Rain. They see a little less far.') : was === 'fog' ? 'It clears.' : 'The rain stops.' }); }
    const to = sky === 'rain' ? 0.46 + 0.12 * sin(N.t / 19 + W.from) : sky ? 1 : 0; W.k = W.k < to ? min(to, W.k + DT / 7) : max(to, W.k - DT / 7); W.wet = clamp((W.wet || 0) + (sky && sky !== 'fog' ? DT / SOAK : -DT / DRAIN), 0, 1);
    W.flash = max(0, W.flash - DT * 3); if (sky === 'storm' && (W.next -= DT) <= 0) { W.next = 5 + WW.rnd(s) * 9; W.flash = 1; emit(s, 'thunder', { x: s.player.x, y: s.player.y, z: 400 }); }
    N.see = W.flash > 0.1 ? 1.15 : 1 - (W.kind === 'fog' ? 0.5 : 0.35) * W.k;
    if (N.part !== 'bells' && left <= C.night.warn) { N.part = 'bells'; N.off.length = 0; emit(s, 'lasthour', { text: (down(s) ? '' : 'The first bell. ') + 'One hour until dawn.' }); }
    const rung = left <= 10 ? 4 : left <= 30 ? 3 : left <= C.night.warn ? 2 : 0; if (rung > N.rung) { N.rung = rung; if (!down(s)) emit(s, 'bell', { n: rung - 1, left: ceil(left) }); }
  }
  const down = (s) => !!(s.deed && s.deed.done);
  /* In fog and rain nobody sees as far. */
  const sight = S0.sight; S0.sight = (s, o, range, half) => sight(s, o, range * (s.mode === 'night' && s.night.see ? s.night.see : 1), half);

  function step(s, inp) {
    const p = s.player; if (p.rage) s.tip = null; if (s.mode !== 'night') { p.rage = null; return; }
    if (!s.night.part) start(s); s.night.t += DT; hours(s); if (s.night.t >= s.night.length) { finish(s, 'dawn'); return; } went(s, p); if (!p.rage) note(s, p, inp);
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
  function finish(s, why) { if (s.over) return; s.over = { why, t: 0, at: s.night.t }; emit(s, why); sum(s); }
  /* How it ended, in one line. boss.js calls it once more, when it is known who struck the last blow. */
  function sum(s) {
    const O = s.over, p = s.player; if (!O || (O.how && !O.by) || O.summed) return; if (O.by) O.summed = true;
    const boar = s.animals.find((o) => o.kind === 'boar' && !o.own && o.hp > 0 && hypot(o.x - p.x, o.y - p.y) < 70), n = O.by || (boar ? 'a boar' : ''), who = { bill: 'a guard with a bill', bow: 'a crossbow', crossbow: 'a crossbow bolt', captain: 'the captain of the watch', lantern: 'a lantern bearer' }[n] || (n ? the(n) : 'the night');
    O.how = O.why === 'dawn' ? (p.rage ? 'The sun came up and took the rage out of you.' : 'You were still alive when the sun came up.') : (p.rage ? 'You lost control, and ' + who + ' killed you.' : 'Killed by ' + who + ', ' + geo.placeName(p.x, p.y) + '.') + ' ' + hourName(O.at) + '.';
  }
  const HOURS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], hourName = (t) => { const h = (22 + t / 60) | 0, m = ((t % 60) / 15) | 0; return ['About ', 'A quarter past ', 'Half past ', 'A quarter to '][m] + HOURS[(m === 3 ? h + 1 : h) % 12]; };
  Object.assign(WW, { finish, sum });

  // ---- The morning after ---------------------------------------------------------------------------
  const COUNT = ['Nobody', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'], cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
  /* What eating people has taken from him, in the order in which it goes (s.lost, fight.js). It is said as it is, without the boy's name and without a number. */
  const BOY = ['the tune your boy whistles', 'the colour of his eyes', 'his laugh', 'how old he is', 'his name'];
  const forgot = (n) => { const l = BOY.slice(0, n), end = l.pop(); return end ? 'You no longer know ' + (l.length ? l.join(', ') + ' or ' : '') + end + '.' : ''; };
  /* The dead of the nights before are not named again. The great ones are missed by nobody. */
  const missed = (l) => { const n = l.filter((o) => o.who !== 'boss').length; return n > 1 ? 'Those who died before are still missed.' : n ? 'The one who died before is still missed.' : ''; };
  /* What he did, as plain data for the page: who is dead and was found, who is only missing, and who saw him and lives. Every line is a name and what there is to say after it. boy is what he no longer knows of his son, missed what there is to say of the nights before, or ''. */
  WW.morning = function (s) {
    if (s.lane && !s.over) return { head: 'Lantern Alley', how: '', sum: '', missed: '', boy: '', found: [], missing: [], saw: [] }; // that morning has been walked through already
    const O = s.over || {}, D = s.dead, gone = new Set(D.map((o) => o.id)), line = (o, ...say) => ({ name: o.name || cap(o.what), text: [o.name ? o.what : '', ...say].filter(Boolean).join(', ') });
    return { head: O.why === 'dead' ? 'They killed the wolf.' : 'Morning.', how: O.how || '', sum: (COUNT[D.length] || D.length) + ' died by your hand.', missed: missed(s.before), boy: forgot(s.lost),
      found: D.filter((o) => o.found !== null).sort((a, b) => a.found - b.found).map((o) => line(o, 'found ' + geo.placeName(o.x, o.y) + (o.by ? ' by ' + o.by : ''))),
      missing: D.filter((o) => o.found === null).map((o) => line(o)),
      saw: s.saw.filter((o) => !gone.has(o.id)).sort((a, b) => b.face - a.face || a.t - b.t).map((o) => Object.assign(line(o, o.face ? 'saw you change' : ''), { face: o.face })) };
  };

  // ---- The diary: one plain line of facts for each night, for play-tests -------------------------
  /* how: only when the night was left before its end. */
  WW.summary = function (s, how) {
    const O = s.over, T = s.tally || { first: {}, meals: {} }, p = s.player, D = s.deed, r = (v) => round(v || 0), M = WW.morning(s);
    return { id: s.seed, secs: r(O ? O.at : s.night.t), of: s.night.length, end: how || (O ? (O.why === 'dawn' ? 'dawn' : 'killed') : 'left'), by: (O && O.by) || '', angry: !!p.rage, might: p.might + 1, dead: s.dead.length, found: M.found.length, saw: M.saw.length, meals: Object.assign({}, T.meals), rages: T.rages || 0, freed: T.freed || 0, great: T.great || 0, bell: D && D.done ? r(D.t) : null, all: r(T.all), roofs: r(T.roofs), wood: r(T.wood), seen: T.seen || 0, lost: T.lost || 0, kill: T.kill === undefined ? null : T.kill, first: Object.assign({}, T.first) };
  };
  /* The same as text a person can read, newest night first. */
  WW.nightText = function (l) {
    const at = (t) => (t === null || t === undefined ? 'never' : ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0')), list = (o, f) => Object.keys(o || {}).map(f).join(', ') || 'nothing';
    return ['Werwolf, ' + l.length + (l.length === 1 ? ' night' : ' nights')].concat(l.slice().reverse().map((n) => [
      (n.when || '') + '  ' + (n.end === 'dawn' ? 'Lasted until dawn' : n.end === 'killed' ? 'Killed by ' + (n.by || 'something') + ' after ' + at(n.secs) : 'Left after ' + at(n.secs)) + (n.angry ? ', out of control' : '') + '. Strength ' + (n.might || n.size /* so it was called in older nights */ || 1) + ' of 4.' + (n.with ? ' Played with ' + n.with + '.' : ''),
      ...(n.dead === undefined ? [] : ['  Dead: ' + n.dead + ', found: ' + n.found + '. Seen by ' + n.saw + ' who live.']), // older nights did not write it down
      '  Ate: ' + list(n.meals, (k) => n.meals[k] + ' ' + k) + '. First kill: ' + at(n.kill) + '.',
      '  Lost control ' + n.rages + ' times, got back by dodging ' + (n.freed || 0) + ' times. Great ones killed: ' + n.great + '. Bell down: ' + at(n.bell) + '.',
      '  Went ' + n.all + ' m, ' + n.roofs + ' m over roofs, ' + n.wood + ' m in the wood. Seen ' + n.seen + ' times, got away ' + n.lost + ' times.',
      '  First used: ' + list(n.first, (k) => k + ' ' + at(n.first[k])) + '.'].join('\n'))).join('\n\n') + '\n';
  };

  // ---- The rage -----------------------------------------------------------------------------------
  /* The nearest beating heart. Whoever is nearest counts, not whoever is worth most: one of the great, the watch, townspeople, and beasts from the size of a fox, but not the huntsman's hounds, which belong to him. He stays with the one he is after until another is clearly nearer.
   * Never a child, and nobody who has a child near him. */
  const child = (o) => o.look === 'child', kid = (s, o) => child(o) || s.people.some((k) => child(k) && k.hp > 0 && hypot(k.x - o.x, k.y - o.y) < HEART.kids), way = (p, o) => hypot(o.x - p.x, o.y - p.y) + abs((o.z || 0) - p.z);
  WW.heart = function (s, p, now) {
    const F = WW.fight, kids = s.people.filter((o) => child(o) && F.up(o)), safe = (o) => child(o) || kids.some((k) => hypot(k.x - o.x, k.y - o.y) < HEART.kids); let b = now && F.up(now) && !safe(now) ? now : null, bd = b ? way(p, b) * HEART.near : 1e9;
    for (const l of F.all(s)) for (const o of l) if (o !== b && F.up(o) && !(o.group === 'boss' && WW.BOSS[o.kind].cold) && !(o.group === 'animal' && (o.own || F.pulls(o) < 3))) { const d = way(p, o); if (d < bd && !safe(o)) { bd = d; b = o; } } return b;
  };
  const after = (s, r) => WW.fight.byId(s, r.boss || r.mark); // the one he is after
  function begin(s) {
    const p = s.player; if (p.form !== 'wolf') WW.become(s, 'wolf'); p.eat = null; p.attack = null; p.charge = p.stance = 0; if (p.state === 'climb' || p.state === 'hang') { p.state = 'free'; p.climb = null; p.airFrom = p.z; }
    const h = WW.heart(s, p), b = h && h.group === 'boss' ? h : null, had = p.hp / WW.maxHp(p); p.hp = WW.maxHp(p); p.stamina = 100; s.tally.rages++;
    p.rage = { t: 0, had, hold: 0, left: b ? RAGE.most : RAGE.wild, roam: 0, food: 0, lx: 0, ly: 0, mark: h && !b ? h.id : 0, far: 0, to: 0, open: 0, done: 0, boss: b ? b.id : 0, part: 'howl', way: null, i: 0, l: null, li: 0, over: false, x: p.x, y: p.y, z: p.z, check: 0, stuck: 0, side: 0, sideT: 0, leap: 0, bound: 2, prey: 0, n: 4, back: 0, turn: 1, guard: 0, late: 0, duck: -1, pull: 0, px: 0, py: 0, key: 0, jump: false }; emit(s, 'rage', { boss: b ? b.kind : null, name: b ? b.name : null, x: p.x, y: p.y, z: p.z }); noise(s, p.x, p.y, 1400, 'howl', 'player');
  }
  /* You wake where it left you: weak, still hungry, and half the town has heard it. The better you ducked, the more of you is left, but never more than there was: starving on purpose heals nothing.
   * how: 'fed' the boss is eaten, 'freed' you got yourself back by dodging, which leaves you less weak, 'worn' its time was up. Whatever the beast was doing stops here, so that the next key you press is yours. */
  function calm(s, how) {
    const p = s.player, r = p.rage || {}, m = WW.maxHp(p), had = r.had !== undefined ? r.had : 1, free = how === 'freed', cap = free ? FREED.hp : COST.hp[1], b = s.bosses.find((o) => o.id === r.boss && o.hp > 0); p.rage = null;
    p.hp = clamp(p.hp * cap, m * COST.hp[0], m * clamp(had, COST.hp[0], cap)); const full = how === 'fed' && !r.boss; p.hunger = free ? FREED.hunger : full ? COST.full.hunger : COST.hunger; p.hungry = LEVEL.filter((l) => p.hunger >= l).length; p.lull = full ? COST.full.lull : WAKE.lull; if (free) s.tally.freed++;
    p.attack = p.eat = p.caught = p.arc = null; p.charge = p.buffer = 0; if (p.state === 'dodge') { p.state = 'free'; p.hop = p.again = null; } if (p.state === 'free') { const k = b && b.hp > 0 && (b.x - p.x) * p.vx + (b.y - p.y) * p.vy > 0 ? 0 : min(1, 120 / max(1, p.speed)); p.vx *= k; p.vy *= k; p.speed *= k; p.leap = null; } /* a hop or a leap ends here: you do not wake up flying at him */ p.stamina = WAKE.stamina; p.tired = false; p.wait = 0; p.stun = p.state === 'free' && p.ground ? WAKE.stun : 0; p.safe = p.woke = WAKE.safe; s.tip = null; if (b && (b.mode === 'fight' || b.mode === 'strike')) { b.away = WAKE.safe; b.sore = b.swings = 0; }
    emit(s, 'calm', { how, great: !!r.boss, x: p.x, y: p.y, z: p.z, text: free ? 'You are back in control.' + (b && b.away > 0 ? ' ' + b.name.split(',')[0] + ' stands back for a moment.' : '') : how === 'fed' ? 'You are back in control, but weak. The watch has heard it.' : 'It has worn off. You are back in control, but weak.' }); noise(s, p.x, p.y, COST.heard, 'fight', 'player'); if (WW.trouble && !free) WW.trouble(s, 20);
  }
  /* The one it fought stands back for the seconds in which nothing can hurt you: his blow is off, he faces you and gives way step by step, as far as his ground goes. Runs after boss.js, every step anew. */
  function aside(s, b) {
    const p = s.player; b.away -= DT; if (b.hp <= 0 || p.rage || b.mode === 'idle') { b.away = 0; return; } const a = atan2(b.y - p.y, b.x - p.x), d = hypot(b.x - p.x, b.y - p.y), B = WW.BOSS[b.kind];
    b.mode = 'strike'; b.act = 'watch'; b.after = b.openOf = max(DT, b.away); b.due = b.wind = b.dash = b.fly = b.reel = b.block = b.back = b.k = b.speed = 0; b.tell = b.wave = b.then = null; b.open = false; b.soon = 9; b.heading = wrap(b.heading + clamp(wrap(a + PI - b.heading), -5 * DT, 5 * DT));
    const q = d < 230 ? geo.push(b.x + cos(a) * 80 * DT, b.y + sin(a) * 80 * DT, b.r, b.z, b.tall) : null; if (q && hypot(q.x - b.home[0], q.y - b.home[1]) < B.arena) { b.act = 'step'; b.speed = 80; b.x = q.x; b.y = q.y; b.z = geo.floorAt(b.x, b.y, b.z); }
  }
  /* Metres still to go to the boss, along the way it has found. It only ever goes down, unless it is thrown well off that way. */
  function toGo(p, r, b) { let x = p.x, y = p.y, w = 0; if (r.way) for (let i = min(r.i, r.way.length - 1); i < r.way.length - 1; i++) { w += hypot(r.way[i][0] - x, r.way[i][1] - y); x = r.way[i][0]; y = r.way[i][1]; } const m = ceil((w + hypot(b.x - x, b.y - y)) / 40); if (!r.far || m < r.far || m > r.far + 5) r.far = m; }
  /* Who is nearest now: he turns to him. */
  function seek(s, p, r, was) { const h = WW.heart(s, p, was); if (h === was) return; const great = !!h && h.group === 'boss'; r.boss = great ? h.id : 0; r.mark = h && !great ? h.id : 0; r.way = r.l = null; r.far = 0; if (r.part !== 'howl') r.part = great ? 'run' : 'wild'; }
  /* The beast has the reins. What you press is taken away and only two things of it remain: the moment to dodge, and a tug at the lead. */
  function drive(s, inp) {
    const p = s.player, r = p.rage, jump = inp.jump && !r.jump, press = inp.dodge || jump; r.jump = !!inp.jump;
    const was = after(s, r); if ((s.frame % 12 === 0 || !was) && r.part !== 'fight' && !(was && was.hp <= 0)) seek(s, p, r, was);
    const b = s.bosses.find((o) => o.id === r.boss), k = min(1, HEART.soft * DT); r.lx = (r.lx || 0) + (inp.x - (r.lx || 0)) * k; r.ly = (r.ly || 0) + (inp.y - (r.ly || 0)) * k;
    const key = inp.x || inp.y ? 1 + (round(atan2(inp.y, inp.x) * 4 / PI) + 8) % 8 : 0; if (key && key !== r.key) { r.pull = min(1, r.pull + 0.3); r.px = inp.x; r.py = inp.y; } r.key = key; r.pull = max(0, r.pull - 0.7 * DT);
    for (const k of ['run', 'jump', 'attack', 'claw', 'heavy', 'dodge', 'use', 'change', 'drop', 'stance', 'howl', 'rush']) inp[k] = false; inp.x = inp.y = 0; inp.aim = p.heading; r.t += DT; p.stamina = max(p.stamina, 45); p.tired = false; r.guard = max(0, r.guard - DT); if (r.guard > 0) p.safe = max(p.safe, 0.06); r.late = max(0, r.late - DT); r.open = max(0, (r.open || 0) - DT); r.done = max(0, (r.done || 0) - DT); r.rash = max(0, (r.rash || 0) - 0.5 * DT); r.left = max(0, b ? RAGE.most - r.t : min(RAGE.most - r.t, RAGE.wild - (r.roam || 0))); if (r.way && b && r.to !== b.id) r.way = null;
    if (r.part === 'howl') { p.safe = max(p.safe, 0.1); if (b) { if (!r.way && s.routes > 0) find(s, p, r, b.home ? b.home[0] : b.x, b.home ? b.home[1] : b.y); toGo(p, r, b); } if (r.t > RAGE.howl) r.part = b ? 'run' : 'wild'; return; }
    if (b && b.done) { calm(s, 'fed'); return; } if (b && b.hp <= 0) { feed(s, inp, p, r, b); return; }
    if (r.left <= 0) { calm(s, 'worn'); return; } // whatever happens, it ends
    if (!b) { roam(s, inp, p, r); return; }
    const d = hypot(b.x - p.x, b.y - p.y); if (r.part === 'run') { p.hp = max(p.hp, WW.maxHp(p) * RAGE.floor); if (d < 400 && p.z - b.z < 130 && (d < 150 || geo.sees(p.x, p.y, p.z + 50, b.x, b.y, b.z + 60))) { r.part = 'fight'; r.near = r.near || r.t; r.l = null; r.n = 5; p.hp = max(p.hp, WW.maxHp(p) * 0.85); emit(s, 'rival', { id: b.id, kind: b.kind, x: b.x, y: b.y, z: 90 }); } }
    else if (d > 720) { r.part = 'run'; r.way = null; r.far = 0; } if (r.part === 'run') toGo(p, r, b);
    if (r.part === 'run') { travel(s, inp, p, r, b.home ? b.home[0] : b.x, b.home ? b.home[1] : b.y); lean(inp, p, r, d); return; }
    maul(s, inp, p, r, b, d, press); if (r.pull > 0.05 && (inp.x || inp.y)) { inp.x += r.px * r.pull * 0.6; inp.y += r.py * r.pull * 0.6; const m = hypot(inp.x, inp.y); if (m > 1) { inp.x /= m; inp.y /= m; } }
  }
  const toward = (inp, a) => { inp.x = cos(a); inp.y = sin(a); };
  /* Your part of the way: he never stands still for you, but a held direction leans him off his way, to the side it is nearer to. The nearer the heart, the less you can do. */
  function lean(inp, p, r, d) {
    const m = min(1, hypot(r.lx, r.ly)); if (m < 0.1 || !(inp.x || inp.y) || p.state !== 'free' || r.leap > 0 || r.sideT > 0) return; const a = atan2(inp.y, inp.x), off = wrap(atan2(r.ly, r.lx) - a), most = m * lerp(HEART.lean[0], HEART.lean[1], clamp((d - HEART.from) / (HEART.to - HEART.from), 0, 1)); if (abs(off) < 2.4 || !r.by) r.by = off < 0 ? -1 : 1; toward(inp, a + r.by * min(abs(off), most));
  }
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
    if (press && !now && !(r.done > 0)) { r.late = (r.late > 0 || soon < 8 ? RAGE.miss : RAGE.miss * 0.5) + RAGE.rash * (r.rash || 0); r.rash = min(5, (r.rash || 0) + 1); r.hold = max(0, (r.hold || 0) - RAGE.slip * r.rash); } // too early, or at nothing: the next moment does not count, and a little of you slips away again, more with every wrong press soon after the last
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
  function feed(s, inp, p, r, b) { r.part = 'feed'; p.safe = max(p.safe, 0.1); if ((r.fed = (r.fed || 0) + DT) > 10) { calm(s, 'fed'); return; } dine(s, inp, p, r, b); }
  /* Up to the body, and his teeth into it. If it lies too high or too low for him he leaves it and goes on to the next. */
  function dine(s, inp, p, r, b) { if (p.state === 'climb' || p.state === 'hang') { inp.drop = true; return; } if (p.state !== 'free' || !p.ground) return; const d = hypot(b.x - p.x, b.y - p.y); if (d < b.r + 34) { if (abs(b.z - p.z) < 50) { p.attack = null; p.eat = WW.fight.meal(b); emit(s, 'eat', { x: b.x, y: b.y, z: b.z || 0, id: b.id, who: b.group }); } else if (r.part === 'wild') r.fed = 1e9; return; } const a = atan2(b.y - p.y, b.x - p.x); if (p.z - b.z > 60) getoff(s, inp, p, r, a); else { toward(inp, a); stall(s, inp, p, r, a); watch(s, p, r); } }
  /* After somebody who is not one of the great: claws, and teeth for whoever covers himself, till the heart stops. Then he eats him. If that was not enough he goes for the next. The watch does not stand back from this. */
  function roam(s, inp, p, r) {
    r.part = 'wild'; r.roam = (r.roam || 0) + DT; p.hp = max(p.hp, 12); const o = after(s, r); if (!o) { travel(s, inp, p, r, geo.world.spots.market.x, geo.world.spots.market.y); lean(inp, p, r, 1e9); return; }
    if (o.hp <= 0) { r.fed = (r.fed || 0) + DT; if (o.done) r.food = (r.food || 0) + (C.eat[WW.worth(o)] || 10); if (r.food >= HEART.enough) { calm(s, 'fed'); return; } if (o.done || o.mode === 'gone' || r.fed > HEART.give) { r.mark = r.fed = 0; seek(s, p, r, null); return; } dine(s, inp, p, r, o); return; }
    r.fed = 0; const d = hypot(o.x - p.x, o.y - p.y), z = (o.z || 0) - p.z; if (d < 110 && abs(z) < 70 && (d < 40 || geo.sees(p.x, p.y, p.z + 40, o.x, o.y, (o.z || 0) + 36))) { inp.aim = atan2(o.y - p.y, o.x - p.x); toward(inp, inp.aim); inp.run = d > 60; if (d < p.r) { p.heading = inp.aim; inp.x = inp.y = 0; } if (!p.attack && p.state === 'free') { if (o.block > 0) inp.heavy = true; else inp.attack = true; } return; }
    if (z < -60 && d < 300 && p.state === 'free' && !p.ground && !p.attack) { inp.aim = atan2(o.y - p.y, o.x - p.x); toward(inp, inp.aim); inp.attack = true; return; } // in the air above him: down on him
    if (z < -60 && d < 200 && p.state === 'free') { getoff(s, inp, p, r, atan2(o.y - p.y, o.x - p.x)); lean(inp, p, r, d); return; } if (r.way && hypot(r.gx - o.x, r.gy - o.y) > min(160, max(40, d * 0.4))) r.way = null; travel(s, inp, p, r, o.x, o.y, o.z); lean(inp, p, r, d);
  }

  /* What the screen says while the beast has the reins, as plain data: `ends` what ends it, `part` where it is in that, `boss` and `health` 0..1 of the one it wants, `hold` 0..1 or -1 when there is nothing to fill and `how` it is filled,
   * and `key`: '' there is nothing to press, 'wait' nothing is coming yet, 'soon' something is, 'now' press, 'early' that was too soon, 'good' that was in time. `can` is true while a press counts, `till` the seconds until the key turns bright. */
  WW.rageSays = function (s) {
    const p = s.player, r = p.rage; if (!r) return null; const b = s.bosses.find((o) => o.id === r.boss), who = b ? the(b.name.split(',')[0]) : '', off = r.left === undefined ? 99 : r.left, dawn = s.night.length - s.night.t, left = max(1, ceil(min(off, dawn))), wears = left > 15 ? '' : dawn < off ? '. Dawn ends it in ' + left + ' s' : '. It wears off in ' + left + ' s';
    if (!b) { // whoever is nearest
      const o = after(s, r), off = { boss: '', health: 0, hold: -1, how: '', key: '', can: false }; if (!o) return Object.assign(off, { ends: 'No heart is near. It wears off by itself.', part: left + ' s left' }); const what = o.group === 'animal' ? 'a ' + ((o.breed || o.kind) === 'hound' ? 'dog' : o.kind) : S0.who(o).what;
      return Object.assign(off, o.hp > 0 ? { ends: 'He goes for the nearest heart. You can only lean him away.', part: what[0].toUpperCase() + what.slice(1) + ', ' + max(1, ceil(way(p, o) / 40)) + ' m' + wears } : { ends: 'It ends when he has eaten enough.', part: p.eat ? 'Feeding: ' + max(1, ceil((p.eat.total || 0) - (p.eat.t || 0))) + ' s left' : 'Going to feed' });
    }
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
  function travel(s, inp, p, r, gx, gy, gz) {
    if (!r.way) { if (s.routes <= 0) return; find(s, p, r, gx, gy); }
    if (p.state === 'climb' || p.state === 'hang') { wall(s, inp, p, r); watch(s, p, r); return; }
    const W = r.way; let t = W[min(r.i, W.length - 1)]; if (r.i < W.length - 1) { const n = W[r.i + 1]; if (hypot(t[0] - p.x, t[1] - p.y) < 110 || (s.frame % 24 === 0 && p.ground && hypot(n[0] - p.x, n[1] - p.y) < 1500 && geo.walkable(p.x, p.y, n[0], n[1]))) { r.i++; r.l = null; r.stuck = 0; t = n; } }
    const P = r.i === W.length - 1 && gz > 30 && geo.indoors(gx, gy, gz), tz = P && P.r.floor > 30 ? (P.d ? P.f : P.r.floor) : undefined, R = tz !== undefined || geo.indoors(p.x, p.y, p.z + 10), /* he, or the one he is after, is in a room: by the door and the stair */ high = !geo.indoors(p.x, p.y, p.z + 10) && p.z - geo.world.ground(p.x, p.y) > 50; if (r.l && r.over && !high && p.ground && s.frame % 45 === 0 && (r.stuck === 0 || tz !== undefined)) r.l = null;
    if (!r.l) { const d = hypot(t[0] - p.x, t[1] - p.y); r.li = 0; r.over = r.up = false; if (high || geo.walkable(p.x, p.y, t[0], t[1], p.z, tz)) { r.l = [t]; r.over = high; } else if (s.routes > 0) { s.routes--; const l = geo.route(p.x, p.y, t[0], t[1], 2600, p.z, tz); let len = 0; if (l) for (let i = 1; i < l.length; i++) len += hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); const e = l && l[l.length - 1]; if (l && hypot(e[0] - t[0], e[1] - t[1]) < 90 && (R || r.stuck < 3) && (R || p.x < 5400 || len / PACE < across(p.x, p.y, p.z, t[0], t[1]) + 0.4)) { r.l = l; r.up = tz !== undefined; } else if (l && p.x < 5400 && r.stuck < 4) r.l = l; else { r.l = [t]; r.over = true; } } else return; }
    const q = r.l[min(r.li, r.l.length - 1)], d = hypot(q[0] - p.x, q[1] - p.y), next = r.l[r.li + 1], stair = q[2] > 14, foot = !stair && next && next[2] > 14; if (stair && q[2] - p.z > 50 && d < 60) { r.l = null; return; } /* he has run past the foot of it */ if (d < (stair || foot ? 26 : 44 + p.speed * 0.08)) { if (r.li < r.l.length - 1) r.li++; else if (r.i < W.length - 1 || !r.over) { r.l = null; if (r.i < W.length - 1 && hypot(t[0] - p.x, t[1] - p.y) < 140) r.i++; } }
    let a = atan2(q[1] - p.y, q[0] - p.x); inp.run = !stair && !(foot && d < 160); watch(s, p, r); a = stall(s, inp, p, r, a); if (r.leap > 0 || r.sideT > 0) return;
    // Whoever is in the way
    if (p.state === 'free' && !p.attack && r.prey < s.time && s.frame % 5 === 0) { const v = WW.around(s, p.x, p.y, 210, (o) => (o.group === 'person' || o.group === 'guard') && !kid(s, o) && o.mode !== 'down' && abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) < 0.85 && abs((o.z || 0) - p.z) < 60)[0]; if (v) { r.prey = s.time + (v.group === 'guard' ? 0.9 : 1.5) + WW.rnd(s); inp.attack = true; inp.aim = atan2(v.y - p.y, v.x - p.x); toward(inp, inp.aim); return; } }
    if (p.ground && d < 360 && abs(wrap(a - p.heading)) > 1) inp.run = false; // flat out it would run rings round a point beside it for ever
    // It does not trot. On a clear stretch it bounds
    if (p.ground && p.speed > 390 && d > 520 && (r.bound -= DT) < 0) { inp.jump = true; if (r.bound < -0.26) r.bound = 1.3 + WW.rnd(s) * 2.6; }
    toward(inp, a + (d > 300 && !r.over ? sin(s.time * 3.1) * 0.07 : 0));
  }
  /* Up anything that is a wall, never up a tree, and not while his way leads up a stair (r.up). */
  function wall(s, inp, p, r) { const w = geo.world.parts[p.climb && p.climb.id]; if (!p.climb || (r.up && r.l && !r.over) || geo.room(p.x, p.y, p.z + 10) || (w && w.round && w.hw < 40)) { inp.drop = true; if (r.up && r.l && p.climb) { const q = r.l[min(r.li, r.l.length - 1)], a = atan2(q[1] - p.y, q[0] - p.x) + 1.35; r.side = cos(a) * p.climb.nx + sin(a) * p.climb.ny > 0 ? 1 : -1; /* away from the wall */ } else r.side = r.side || (WW.rnd(s) < 0.5 ? 1 : -1); r.sideT = 0.45; return; } inp.run = true; if (r.leap > 0) { r.leap -= DT; inp.jump = r.leap < 0.1; inp.x = p.climb.ny; inp.y = -p.climb.nx; if (r.leap <= 0) r.sideT = 0.5; return; } inp.x = -p.climb.nx; inp.y = -p.climb.ny; }
  /* It must never look stuck. Every 0.7 s: has it moved? If not, first aside, then a great leap (not on the way to a stair, that would throw him off it), then another way. */
  function watch(s, p, r) { r.check += DT; if (r.check < 0.7) return; const m = hypot(p.x - r.x, p.y - r.y) + abs(p.z - r.z); r.check = 0; r.x = p.x; r.y = p.y; r.z = p.z; if (p.attack || p.stun > 0 || p.state === 'pull') return; if (m > 70) { r.stuck = max(0, r.stuck - 0.2); return; } r.stuck = (r.stuck | 0) + 1; r.side = WW.rnd(s) < 0.5 ? 1 : -1; if (r.stuck % 4 === 1) { r.sideT = 0.4; r.l = null; } else if (r.stuck % 4 === 2 && !r.up) r.leap = 0.7; else if (r.stuck % 4 >= 2) { r.sideT = 0.9; r.l = null; } else r.way = null; }
  function stall(s, inp, p, r, a) { if (r.leap > 0) { r.leap -= DT; inp.run = true; inp.jump = r.leap > 0.08; toward(inp, a); } else if (r.sideT > 0) { r.sideT -= DT; inp.run = true; toward(inp, a + r.side * 1.35); } return a; }
  WW.mod.night = { step, late }; WW.rageGoal = plan;
})(typeof globalThis !== 'undefined' ? globalThis : window);
