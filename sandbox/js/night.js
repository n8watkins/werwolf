/* The clock, hunger, and the morning after.
 *
 * One minute is one hour: it starts at ten in the evening and ends at five. s.night.part says where you are in it:
 * 'quiet' (few guards), 'dark' (after midnight, many more), 'bells' (the last hour, from the first bell).
 * It rains on most nights, most of the night, and one hour of it is a storm; on the others that hour is fog. s.tip and s.night.weather are there for the screen.
 * Hunger is a price and a power, and it never takes the controls: whatever it does, every step stays with whoever plays. p.hunger runs from 0 to 100, a little faster the stronger he is.
 * Fed, his wounds close by and by, the slower the hungrier he is. At 100 he starves: they stay open, his breath comes back slowly, he strikes harder (moves.js), and p.starve counts the seconds of it. After C.hunger.deep of them his health sinks to a third and no further, for hunger alone never kills. One mouthful ends all of it at once.
 * p.heart is the nearest heart while he starves, or 0. His head goes there when nobody steers him (wolf.js) and he hears it beat (audio.js). It is there to be seen and heard, and moves nothing.
 * s.deed is what only the strongest wolf can do: pull down the great bell. s.saw is who has seen you, s.dead who died (fight.js), and WW.morning(s) says both in words.
 * s.tally is the diary of the night, WW.summary(s) the short of it. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, ceil, round } = Math, S0 = WW.sim, noise = S0.noise, H = C.hunger;
  const MIDNIGHT = 120, HOUR = 60, DRY = 0.3, SOAK = 20, DRAIN = 60;   // when more guards come, how long the weather lasts; the share of nights without rain, and the seconds until the ground is wet and dry again
  const LEVEL = [60, 85, 100], WARN = ['Your stomach growls.', 'You are very hungry. Your wounds hardly close.', 'You are starving. You strike harder, but no wound closes.', 'Hunger is eating you away.']; // the last one when his health begins to sink
  const NEED = [1, 1.06, 1.12, 1.18], BEAT = 1.1, CALM = 75;              // how much faster than C.hunger.rate it comes at each strength, how often his heart beats in a second when he starves, and how long nobody rings the alarm
  const BELL = { might: 3, secs: 1.6, high: 600, near: 210 };                // the great bell: who can, how long it takes, and where you must stand
  const HEART = { near: 0.8, kids: 400 };                                    // he leaves one heart for another when that is nearer than this share of the way, and lets everybody alone who is this near a child
  const GROWN = ['', 'You are stronger, and hungrier.', 'You are stronger still. They fall at the sight of you.', 'Nothing here is as strong as you. Now you can pull down the great bell.'];

  // ---- Everything that happens passes by here once, for the morning and for the diary ----
  const send = S0.emit, emit = (S0.emit = function (s, k, o) { send(s, k, o); if (HEAR[k]) HEAR[k](s, o || {}); });
  const HEAR = {
    snatch: (s) => first(s), kill(s, o) { first(s); if (o.who === 'boss' && s.tally) s.tally.great++; },
    spotted: (s, o) => { if (s.tally) s.tally.seen++; saw(s, o.id); }, gasp: (s, o) => saw(s, o.id), maim: (s, o) => saw(s, o.id), changed: (s) => { for (const l of [s.people, s.guards]) for (const q of l) if (q.knows > s.time) saw(s, q.id, true); },
    gotaway: (s) => { if (s.tally) s.tally.lost++; }, jump: (s, o) => { if (o.high > 0.55) used(s, 'leap'); },
    hurt: (s) => { s.player.raw = H.raw; },
  };
  const secs = (t) => round(t * 10) / 10, first = (s) => { const T = s.tally; if (T && T.kill === null) T.kill = secs(s.night.t); }, used = (s, k) => { const T = s.tally; if (T && T.first[k] === undefined) T.first[k] = secs(s.night.t); }, the = (n) => n.replace(/^The /, 'the ');
  /* Somebody has seen you with their own eyes. face: they saw you change, and know who you are. */
  function saw(s, id, face) { let q = s.saw.find((o) => o.id === id); if (!q) { const p = s.player, o = s.people.find((v) => v.id === id) || s.guards.find((v) => v.id === id); if (!o || !(p.form === 'wolf' || p.state === 'change' || o.knows > s.time)) return; s.saw.push((q = Object.assign(S0.who(o), { t: s.time, face: 0 }))); } if (face) q.face = 1; }

  // ---- Getting stronger -------------------------------------------------------------------------
  /* So much of a meal: part is one pull of it, or all of it at once. o is the body, if it is still there after that.
   * Everybody fills and heals him. Only animals and the great ones make him stronger for good, a person or a man of the watch does not. */
  WW.feed = function (s, what, part = 1, o) {
    const p = s.player, n = (C.eat[what] || 10) * part; if (s.tally && (!o || o.eaten <= part)) s.tally.meals[what] = (s.tally.meals[what] || 0) + 1; p.hunger = max(0, p.hunger - n); p.starve = p.heart = 0; p.hungry = level(p); p.hp = min(WW.maxHp(p), p.hp + n * H.heal * (what === 'boss' ? 9 : WW.maxHp(p) / 100));
    if (what === 'dog' || what === 'hound') p.dogs = (p.dogs || 0) + part; // dogs know who has eaten of them (crowd.js)
    if (p.build) return; /* in a free hunt he is what he has picked */ if (what === 'boss') p.growth += C.wolf.great * part;
    else if (what !== 'person' && what !== 'guard') p.growth += n >= 40 * part ? 2 * part : n >= 14 * part ? part : part / 2;
    const k = WW.mightOf(p.growth); if (k <= p.might) return;
    p.might = k; p.hp = WW.maxHp(p); p.stamina = 100; emit(s, 'grow', { might: k, text: GROWN[k], x: p.x, y: p.y, z: p.z + 60 }); deed(s);
    noise(s, p.x, p.y, 800, 'howl', 'player'); if (k > 1) for (const g of s.guards) if (g.hp > 0 && abs(g.x - p.x) + abs(g.y - p.y) < 180 && g.mode !== 'gone') { g.stagger = 1.8; g.mode = 'down'; g.t = 0; }
  };

  // ---- Hunger ---------------------------------------------------------------------------------------
  /* The two numbers everybody else reads, both 0..1. hunger: 0 he has just eaten his fill, 1 he starves. starving: 0 until then, and 1 when it has gone on for so long that his health sinks. */
  WW.hunger = (p) => clamp((p.hunger || 0) / 100, 0, 1); WW.starving = (p) => ((p.hunger || 0) < 100 ? 0 : clamp((p.starve || 0) / H.deep, 0.01, 1));
  /* Where his own heart is in its beat while he starves, 0..1, the first of its two sounds at 0. The picture goes dark with it (view.js) and it is heard (audio.js), so both have it from here. */
  WW.beat = (p) => ((p.starve || 0) * BEAT) % 1;
  /* Points of hunger a second, for the strength you have now. */
  WW.hungerRate = (p) => H.rate * NEED[min(p.might, NEED.length - 1)];
  const level = (p) => LEVEL.filter((l) => p.hunger >= l).length + (p.starve > H.deep ? 1 : 0);
  /* One step of it. Runs before body.js, which gives him his breath: starving, part of that is taken again here. */
  function hunger(s, p) {
    const m = WW.maxHp(p); p.hunger = min(100, p.hunger + (WW.instincts && WW.instincts.calm(s) ? 0 : WW.hungerRate(p) * DT)); p.raw = max(0, (p.raw || 0) - DT);
    if (p.hunger < 100) { p.starve = 0; if (p.raw <= 0) p.hp = min(m, p.hp + m * H.mend * (1 - WW.hunger(p)) * DT); }
    else { p.starve += DT; s.tally.starved += DT; if (p.wait <= DT) p.stamina = max(0, p.stamina - WW.strength(p).back * (1 - H.breath) * DT); if (p.starve > H.deep && p.hp > m * H.least) p.hp = max(m * H.least, p.hp - m * H.sink * DT); }
    if (s.frame % 15 === 0) { const o = p.hunger < 100 || p.form !== 'wolf' ? null : WW.heart(s, p, WW.fight.byId(s, p.heart)); p.heart = o && way(p, o) < H.hears ? o.id : 0; }
    const l = level(p); if (l > (p.hungry || 0)) emit(s, 'hungry', { level: l, text: WARN[l - 1] }); p.hungry = l; if (l > 1 && s.frame % (l > 2 ? 600 : 900) === 0) emit(s, 'growl', { level: l, x: p.x, y: p.y, z: p.z + 50 });
  }
  /* His own and every child: nobody he may ever want. And whoever has no heart that beats: a kind of the great ones (boss.js), or a field on anybody. */
  WW.kin = (o) => !!(o.his || o.look === 'child' || o.kind === 'child' || /^Agnes\b/.test(o.name || '')); WW.cold = (o) => !!(o.cold || (o.group === 'boss' && WW.BOSS[o.kind].cold));
  const child = (o) => o.look === 'child', way = (p, o) => hypot(o.x - p.x, o.y - p.y) + abs((o.z || 0) - p.z);
  /* The nearest beating heart: one of the great, the watch, townspeople, and beasts from the size of a fox, but not the huntsman's hounds, which belong to him. now: the one it was so far, which it stays until another is clearly nearer.
   * Never one of his own, never a child, and nobody who has a child near him. */
  WW.heart = function (s, p, now) {
    const F = WW.fight, kids = s.people.filter((o) => child(o) && F.up(o)), safe = (o) => WW.kin(o) || kids.some((k) => hypot(k.x - o.x, k.y - o.y) < HEART.kids); let b = now && F.up(now) && !safe(now) ? now : null, bd = b ? way(p, b) * HEART.near : 1e9;
    for (const l of F.all(s)) for (const o of l) if (o !== b && F.up(o) && !WW.cold(o) && !(o.group === 'animal' && (o.own || F.pulls(o) < 3))) { const d = way(p, o); if (d < bd && !safe(o)) { bd = d; b = o; } } return b;
  };

  // ---- What only the strongest wolf can do ---------------------------------------------------
  /* The great bell calls the watch together. Up on the church tower the strongest wolf can tear it down: after that nobody can call for help. */
  function deed(s) { const p = s.player, T = p.might >= BELL.might && s.mode === 'night' && !s.deed && geo.world.parts.find((q) => q.kind === 'belltower'); if (T) s.deed = { id: 'bell', x: T.x, y: T.y, z: T.top - 40, k: 0, done: false, bell: null }; }
  function late(s, inp) {
    if (s.frame % 20 === 0) { for (const o of s.guards) if (o.hp > 0 && o.see > 0 && (o.mode === 'chase' || o.mode === 'attack')) saw(s, o.id); for (const o of s.people) if (o.mode === 'flee' && o.gen === 0) saw(s, o.id); } // not everybody who sees him cries out first
    const D = s.deed, p = s.player, w = s.watch; if (w && s.mode === 'night' && s.night.t < CALM) w.trouble = min(w.trouble, 45); if (!D || s.mode !== 'night') return; if (D.bell && D.bell.vz !== null) drop(s, D.bell);
    if (D.done) { if (w) { w.alarm = 0; w.waves = 0; w.trouble = min(w.trouble, 10); } return; }
    if (p.form !== 'wolf' || p.might < BELL.might || p.eat || p.z < BELL.high || hypot(p.x - D.x, p.y - D.y) > BELL.near) { D.k = max(0, D.k - DT); return; }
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
    const N = s.night, p = s.player, late = N.length - 2 * HOUR - 30, at = min(late, MIDNIGHT + 30 + WW.rnd(s) * 70), r = WW.rnd(s), u = (r - DRY) / (1 - DRY); Object.assign(N, { part: 'quiet', hour: 22, see: 1, rung: 0, weather: { kind: r < DRY ? 'fog' : 'rain', k: 0, wet: 0, peak: r < DRY ? 'fog' : 'storm', from: at, to: at + HOUR, rain: r < DRY ? null : [15 + 45 * u, N.length - 30 - 25 * ((u * 7) % 1)], sky: '', flash: 0, next: 4 }, off: [] }); s.tally = { x: p.x, y: p.y, first: {}, kill: null, meals: {}, all: 0, roofs: 0, wood: 0, seen: 0, lost: 0, starved: 0, great: 0 }; deed(s);
    // A quiet start: part of the watch is still in bed, those near you first, so that there is time to learn. Never when there are few
    const town = s.guards.filter((o) => !o.ward); let n = town.length >= C.guard.count && N.length > 200 ? C.guard.asleep : 0; const near = (g) => g.z < 60 && hypot(g.x - p.x, g.y - p.y) < 1500; N.more = n ? C.guard.more : 0; for (const g of n ? town.filter((o) => o.mode === 'patrol' || (o.mode === 'post' && near(o))).reverse().sort((a, b) => near(b) - near(a)) : []) { if (n-- <= 0) break; N.off.push(g); s.guards.splice(s.guards.indexOf(g), 1); }
  }
  /* The second watch: those who were asleep, and some more. One after another they step out of a house of the watch that you cannot see from where you are, the one nearest to where they belong, and walk to their post or their round. */
  const HOUSES = ['keep', 'gate', 'north', 'hall', 'church'], unseen = (p, q) => { const d = hypot(q.x - p.x, q.y - p.y); return d > 2600 || d > 900 && ![46, 60].some((h) => geo.sees(p.x, p.y, p.z + h, q.x, q.y, 60)); };
  function relief(s) {
    if (s.frame % 90) return; const N = s.night, p = s.player, nodes = geo.world.streets.nodes, g = N.off.pop(), to = g.post ? { x: g.post[0], y: g.post[1] } : nodes[g.to % nodes.length], far = (q) => hypot(q.x - to.x, q.y - to.y);
    const h = HOUSES.map((k) => geo.world.spots[k]).filter(Boolean).map((q) => ({ x: q.x + (g.id % 5) * 14 - 28, y: q.y + (g.id % 3) * 16 - 16 })).filter((q) => unseen(p, q)).sort((a, b) => far(a) - far(b))[0]; if (!h) { N.off.unshift(g); return; } g.x = g.px = h.x; g.y = g.py = h.y; g.z = g.pz = 0; g.mode = 'back'; g.t = 0; g.path = null; g.aware = 0; s.guards.push(g);
  }
  function hours(s) {
    const N = s.night, W = N.weather, left = N.length - N.t; N.hour = (22 + N.t / 60) % 24;
    if (N.part === 'quiet' && N.t >= MIDNIGHT) { N.part = 'dark'; for (let i = 0; i < (N.more || 0); i++) N.off.push(WW.recruit(s, i)); emit(s, 'midnight', { text: 'Midnight. The second watch comes out.' }); }
    if ((N.part !== 'quiet' || s.watch && s.watch.alarm > 0) && N.off.length) relief(s); // the bell gets them out of bed earlier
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
    const p = s.player; if (s.mode !== 'night') return;
    if (!s.night.part) start(s); s.night.t += DT; hours(s); if (s.night.t >= s.night.length) { finish(s, 'dawn'); return; } went(s, p); note(s, p, inp);
    if (!p.eat) hunger(s, p);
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
    O.how = O.why === 'dawn' ? (WW.starving(p) ? 'You were starving when the sun came up, and alive.' : 'You were still alive when the sun came up.') : 'Killed by ' + who + ', ' + geo.placeName(p.x, p.y) + '. ' + hourName(O.at) + '.';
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
  /* What the night did for his strength. What he wins is his when he lives until dawn; a night that kills him takes back what it gave. */
  const strength = (s) => (s.player.growth <= s.had ? '' : (s.over || {}).why === 'dead' ? ' The strength this night gave you is gone.' : WW.mightOf(s.player.growth) > WW.mightOf(s.had) ? ' You are stronger than you were last night.' : '');
  /* What he did, as plain data for the page: who is dead and was found, who is only missing, and who saw him and lives. Every line is a name and what there is to say after it. boy is what he no longer knows of his son, missed what there is to say of the nights before, or ''. */
  WW.morning = function (s) {
    if (s.lane && !s.over) return { head: 'Lantern Alley', how: '', sum: '', missed: '', boy: '', town: '', got: '', last: '', found: [], missing: [], saw: [] }; // that morning has been walked through already
    const O = s.over || {}, D = s.dead, gone = new Set(D.map((o) => o.id)), line = (o, ...say) => ({ name: o.name || cap(o.what), text: [o.name ? o.what : '', ...say].filter(Boolean).join(', ') });
    return { head: O.why === 'dead' ? 'They killed the wolf.' : 'Morning.', how: O.how || '', sum: (COUNT[D.length] || D.length) + ' died by your hand.' + strength(s), missed: missed(s.before), boy: forgot(s.lost), ...(WW.lead ? WW.lead.morning(s) : { town: '', got: '', last: '' }), /* the one he followed */
      found: D.filter((o) => o.found !== null).sort((a, b) => a.found - b.found).map((o) => line(o, 'found ' + geo.placeName(o.x, o.y) + (o.by ? ' by ' + o.by : ''))),
      missing: D.filter((o) => o.found === null).map((o) => line(o)),
      saw: s.saw.filter((o) => !gone.has(o.id)).sort((a, b) => b.face - a.face || a.t - b.t).map((o) => Object.assign(line(o, o.face ? 'saw you change' : ''), { face: o.face })) };
  };

  // ---- The diary: one plain line of facts for each night, for play-tests -------------------------
  /* how: only when the night was left before its end. */
  WW.summary = function (s, how) {
    const O = s.over, T = s.tally || { first: {}, meals: {} }, p = s.player, D = s.deed, r = (v) => round(v || 0), M = WW.morning(s);
    return { id: s.seed, secs: r(O ? O.at : s.night.t), of: s.night.length, end: how || (O ? (O.why === 'dawn' ? 'dawn' : 'killed') : 'left'), by: (O && O.by) || '', might: p.might + 1, dead: s.dead.length, found: M.found.length, saw: M.saw.length, meals: Object.assign({}, T.meals), starved: r(T.starved), great: T.great || 0, bell: D && D.done ? r(D.t) : null, all: r(T.all), roofs: r(T.roofs), wood: r(T.wood), seen: T.seen || 0, lost: T.lost || 0, kill: T.kill === undefined ? null : T.kill, first: Object.assign({}, T.first) };
  };
  /* The same as text a person can read, newest night first. */
  WW.nightText = function (l) {
    const at = (t) => (t === null || t === undefined ? 'never' : ((t / 60) | 0) + ':' + String((t | 0) % 60).padStart(2, '0')), list = (o, f) => Object.keys(o || {}).map(f).join(', ') || 'nothing';
    return ['Werwulf, ' + l.length + (l.length === 1 ? ' night' : ' nights')].concat(l.slice().reverse().map((n) => [
      (n.when || '') + '  ' + (n.end === 'dawn' ? 'Lasted until dawn' : n.end === 'killed' ? 'Killed by ' + (n.by || 'something') + ' after ' + at(n.secs) : 'Left after ' + at(n.secs)) + '. Strength ' + (n.might || n.size /* so it was called in older nights */ || 1) + ' of 4.' + (n.with ? ' Played with ' + n.with + '.' : ''),
      ...(n.dead === undefined ? [] : ['  Dead: ' + n.dead + ', found: ' + n.found + '. Seen by ' + n.saw + ' who live.']), // older nights did not write it down
      '  Ate: ' + list(n.meals, (k) => n.meals[k] + ' ' + k) + '. First kill: ' + at(n.kill) + '.' + (n.starved === undefined ? '' /* nor this */ : ' Starving for ' + at(n.starved) + '.'),
      '  Great ones killed: ' + n.great + '. Bell down: ' + at(n.bell) + '.',
      '  Went ' + n.all + ' m, ' + n.roofs + ' m over roofs, ' + n.wood + ' m in the wood. Seen ' + n.seen + ' times, got away ' + n.lost + ' times.',
      '  First used: ' + list(n.first, (k) => k + ' ' + at(n.first[k])) + '.'].join('\n'))).join('\n\n') + '\n';
  };

  WW.mod.night = { step, late };
})(typeof globalThis !== 'undefined' ? globalThis : window);
