/* The watch: what each guard knows, how they look for you, and how they fight. o.aware runs from 0 to 100 and is the bar over the head.
 * o.last {x, y, z, vx, vy, t} is where he thinks you are. He learns it with his own eyes and ears, from a shout, or from a man he meets.
 * In a fight two of them (three against a strong wolf) hold a turn (o.press, seconds left of it) and the rest go round you. For the figures: o.act is what he is
 * at ('ready', 'circle', 'brace', 'cover', 'order'), o.block his raised guard, o.reel of o.reelOf a stagger, o.rise 0..1 getting up. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, { clamp, wrap } = WW.m, DT = WW.DT, { hypot, max, min, atan2, cos, sin, abs, sign, sqrt, ceil, PI } = Math, K = C.guard, { emit, noise, say, walk, settle, pace } = WW.sim;
  /* The numbers of this file. 40 units are a metre. */
  const N = {
    fill: 240, dark: 0.45, still: 0.7, run: 1.5, crouch: 0.5, high: 0.4, crowd: 0.3, // how fast the bar fills, and what slows it
    dusk: 0.5,                       // crouched, away from every lamp, with nothing in his jaws: the watch makes him out from this share of the distance only, as long as nobody is after him
    burst: 0.3,                      // out of a hiding place he is on them before they know what it is, for so long
    lose: 2.2, hurry: 0.62,          // seconds without seeing you before a chase becomes a search, and the pace of a search
    turns: [2, 2, 3, 3], turn: 3.4,  // how many may press you at once, by how strong the wolf is, and the longest a turn lasts
    next: [0.2, 0.2, 0.15, 0.1], gap: [0.2, 0.2, 0.2, 0.18], ready: [0.35, 0.35, 0.25, 0.2], // seconds before somebody takes a turn that is free, between two blows, and at most from the start of a turn to the blow
    busy: 0.15,                      // the same while you are busy with one of them: then the others are quick
    rings: [140, 208], apart: 38, file: 26, shove: 145, // how far out the waiting ones go round (past the wolf's own body), how near they come to one another in a fight and on the way, and how fast they make room
    crush: 3, fear: [0, 0.5, 2, 3], hard: [1.13, 1.13, 1.4, 1.85], // more than three with weapons get in each other's way; they put more weight behind it the stronger you are
    quick: 0.48, behind: 1.45,       // no blow is quicker than this, and how much longer it takes from behind your back
    push: 1500,                      // how quickly they get going sideways, and stop: nobody turns round between two steps
    up: 0.5,                         // the last of the time on the ground: he gets up
    stone: 470, shot: 680, low: 240, mid: 400, top: 560, // how far they throw and shoot; up to how high a stone is sure, where it mostly misses, and where they stop
    trouble: 60, alarm: 38, wave: 15, waves: 3, // when the bell is rung, for how long, and how often it calls three more
    one: [1, 2],                     // while he follows somebody: how many come for a scream, the second number for a street that is warned already
    nears: 0.62, hail: [260, 2.5, 40], // and the pace at which they come. Whoever then makes out the wolf from no nearer than the first stops, holds his light up and calls out for the second (s) before he goes at him, and not again for the third
    come: [2, 3], far: [900, 2600], stifled: [250, 0.5, 1], walls: 220, same: 8, bell: 4000, // a scream: how many come, and from how far, the second number for a street that is warned already; stifled: a cry that carries no further than this, out of a mouth that is held shut, calls them from this share of the first distance, and in a warned street from this; walls: from how far when he is held in a room; how long one answer holds for a place (s); and from how far the bell calls
    most: 4, quiet: 60, lull: 6, end: 8, own: 160, // so many are after him at once, the fallen counted in, in the first minute of fighting, and it is a new hunt once nobody has seen him for `lull` seconds; then as many more as he has killed, up to the last number. Whoever is one too many holds his place, unless the wolf comes this near
    near: 260, pairs: 3, hang: 170, glow: 320, first: 4, then: 3, // how far from a street something still belongs to it, how many of the warned streets are walked in pairs, how far apart lights are hung out there and how far they shine, and when the first of them burns and each one after it (s)
    calm: 1.6,                       // how fast the town forgets
    body: 24, again: 14, call: 720, keen: 25, // a body found: the trouble it makes, the same for each more within that long of the first, how far the shout carries, and how long they look for you twice as hard (s)
  };
  /* wind: the time you have to see a blow coming. guard: how often he raises his guard first when it is his turn. wear: what a parry costs, out of 100.
   * poise: the harm that makes him stagger (by how strong the wolf is, if there are four), hard: the same for how hard he strikes. weak: the share of his health below which he can be eaten at once. stands: a wolf below this step does not claw him off his feet, unless he is open or stumbles. up: how high above him he can reach. */
  const KIND = (WW.GUARD = {
    bill: { stands: 2, hp: 3.2, dmg: 29, wind: 0.55, rest: 0.5, reach: 74, block: 0, guard: 0.6, wear: 36, poise: [116, 116, 130, 155], hard: [1.24, 1.2, 1.2, 1.35], weak: 0.35, up: 96 },
    bow: { hp: 1, dmg: 17, wind: 0.95, rest: 2.3, reach: 46, block: 0, guard: 0, wear: 100, poise: 50, hard: [1.1, 1.1, 1.1, 1.15], weak: 0.4, up: 60 },
    captain: { stands: 2, hp: 3.2, dmg: 28, wind: 0.5, rest: 0.6, reach: 66, block: 0, guard: 1, wear: 20, poise: [120, 120, 130, 200], hard: [0.62, 0.92, 1.1, 1.6], weak: 0.4, up: 70 },
    lantern: { hp: 1, dmg: 11, wind: 0.6, rest: 1.2, reach: 50, block: 0, guard: 0.25, wear: 60, poise: 50, weak: 0.4, up: 60 },
  });
  /* What they call out. Spoken as people speak; whoever makes voices for them finds the list in WW.WATCH. */
  const W = (WW.WATCH = {
    see: ['Who’s there?', 'What was that?', 'Did you hear that?', 'Something moved over there.'], man: ['You there. Go home.', 'It’s past curfew. Off the street.', 'Bit late to be out, isn’t it?'],
    got: ['There it is! With me!', 'Oh God. It’s here!', 'Over here! I can see it!', 'That’s it! That’s the thing!', 'Get after it!', 'Don’t let it get away!', 'Come on, all of you!', 'It’s right there!'],
    up: ['It’s up on the roof!', 'Look up! Up there!', 'How did it get up there?', 'Keep your eyes on it!', 'Get some stones! Knock it down!', 'Go round! It has to come down somewhere!', 'It’s right above us!', 'Watch your heads!'],
    wall: ['It’s on the wall!', 'Up there, on the wall!', 'Somebody get up those stairs!', 'It’s running along the wall!', 'Cut it off up there!', 'Don’t let it get out of the city!', 'Wake them up on the wall!'],
    round: ['Get round it!', 'Spread out! Go round!', 'Don’t bunch up!', 'You two, get behind it!', 'Close it in!', 'Keep it in the middle!', 'Don’t let it through!'],
    now: ['Now! All of you!', 'Go! Go!', 'All together!', 'Now! Hit it!', 'Everybody, now!', 'Take it! Take it now!', 'In! Get in there!'],
    lost: ['Where did it go?', 'I can’t see it any more.', 'It was right here.', 'It can’t have gone far.'], lostUp: ['It went over the roof!', 'It’s up on the tiles somewhere.', 'Can anybody see it up there?'], quit: ['It’s gone. Come on.', 'Must have been a dog.', 'I’m not paid enough for this.', 'It’ll be miles away by now.'],
    split: ['Split up! Alleys and roofs!', 'Split up and find it!', 'Two that way, two with me!'], ask: ['Did you see it?', 'Which way did it go?', 'Anything?'], yes: ['That way!', 'It went down there!', 'Down there, quick!'], yesUp: ['Up on the roof!', 'It went over the tiles!'],
    hay: ['Check in there.', 'It could be in there.', 'Stick your bill in there.'], stall: ['Look behind the stall.', 'Anything behind there?'], alley: ['Nothing down here.', 'Not this way.', 'Empty.'], roof: ['Watch the roofs.', 'Can you see anything up there?'], room: ['Is it in here?', 'It could be in the corner.', 'Anything in here?'],
    found: ['Here! It’s in here!', 'Got you!'], body: ['There’s somebody dead here!', 'Oh no. Come and look at this!', 'It’s killed again!', 'Over here! Quick! They’re dead!'],
    stair: ['The stairs! Up to the wall!', 'Take the stairs!'], alarm: ['Ring the bell!', 'Somebody ring that bell!', 'Get the bell going!'], cut: ['It’s in the water!', 'It can’t stay in there!', 'Throw something at it!', 'I’m not going in after it!'],
    scream: ['Who’s that screaming?', 'That’s somebody screaming. Come on!', 'Over there! Quick!'], hail: ['Who’s there? Stand where you are!', 'You there! Come into the light!', 'What have you got there? Answer me!', 'Speak, or I’ll come over there!'], alone: ['Where are the others?', 'Nobody’s coming.', 'Is there nobody left?'],
    fetch: ['I’ll get a crossbow!', 'Keep it there! I’m getting a crossbow!'], bow: ['Out of the way! Crossbow!', 'Here! I’ve got one!'], cover: ['Get up! Come on, get up!', 'Leave him alone!', 'I’ve got you. Get up!'],
  });
  /* Where the watch goes: the town down to the quay, the west road and the village. Not into the wood. */
  const town = (n) => n.x > 5000 && n.y < 10800;
  /* The tavern lives from no watch coming there: on their rounds by night they turn round before it, out of earshot of both its doors, whether they come from the town or from the village. By day they may pass, and whoever is called or hunts goes by it at any hour. */
  const EARSHOT = 480, inn = () => (geo.world.rooms || []).find((q) => q.kind === 'tavern'), rounds = (s, n) => town(n) && (s.mode === 'day' || !((inn() || {}).doors || []).some((q) => hypot(q.x - n.x, q.y - n.y) < EARSHOT));
  const corner = (s, o) => { const g = geo.world.streets; let b = 0, bd = 1e9; g.nodes.forEach((n, i) => { const d = hypot(n.x - o.x, n.y - o.y); if (d < bd && rounds(s, n) && (!o.ward || g.edges.some((e) => e.village && (e.a === i || e.b === i)))) { bd = d; b = i; } }); return b; };
  const hot = (o) => o.mode === 'chase' || o.mode === 'attack', pack = [], seek = [], fallen = [];
  let crowd = 0, stairs = null, stairsOf = null, lain = [];
  /* How many more may go after him now. The watch is thin, and nobody leaves his place while four are at it already: more come only when he stays and goes on killing.
   * w.fought: how many seconds somebody has been at him in this hunt; only looking for him does not count, and when nobody has seen him for a while (N.lull) it begins anew. w.fell: how many he has killed in it; w.at: how many are after him. */
  const places = (s) => { const w = s.watch, l = w.fought < N.quiet; return (l ? N.most - w.fell : min(N.end, N.most + w.fell)) - w.at; };
  const watch = (s) => s.watch || (s.watch = { fought: 0, lull: 0, fell: 0, at: 0, trouble: 0, alarm: 0, wave: 0, waves: 0, talk: 0, blows: 0, gap: 0, order: 0, fear: 0, gave: 0, on: '', x: 0, y: 0, z: 0, next: 0, cut: 0, foot: null, idle: 0, stone: null, answer: null, keen: 0, said: [], warned: {}, calls: [], hid: -9 });
  /* One of them speaks at a time within 15 metres, with a breath between two of them, and nobody says what was said in the last 20 seconds. now 1: before his turn to speak; 2: it matters, and the others near him fall silent.
   * Which line it is comes from the clock and not from the dice, so that talk never changes how a night goes. */
  function talk(s, o, l, now) {
    const w = watch(s), t = s.time; if (!now && t < w.talk) return; w.said = w.said.filter((q) => t - q.t < 20); const near = (q) => q.id !== o.id && hypot(q.x - o.x, q.y - o.y) < 600, by = w.said.filter(near);
    if (by.some((q) => (now > 1 ? t < q.t + 0.6 : t < q.end + 0.35))) return; const k = l.filter((v) => !w.said.some((q) => q.text === v)); if (!k.length) return; if (now > 1) s.said = s.said.filter((q) => !by.some((v) => v.id === q.id));
    const text = k[(o.id * 7 + s.frame) % k.length], long = min(2.8, 1.1 + text.length * 0.045); w.talk = t + 1.1; w.said.push({ id: o.id, text, t, end: t + long, x: o.x, y: o.y }); say(s, o, text, long);
  }
  function mark(o, x, y, z, vx, vy, t) { const l = o.last || (o.last = { x: 0, y: 0, z: 0, vx: 0, vy: 0, t: 0 }); l.x = x; l.y = y; l.z = z; l.vx = vx; l.vy = vy; l.t = t; }
  /* What one man knows, another now knows too, if it is newer. */
  function tell(o, q) { if (!q.last || (o.last && o.last.t >= q.last.t - 0.2)) return false; const l = q.last; mark(o, l.x, l.y, l.z, l.vx, l.vy, l.t); return true; }
  const face = (o, a, k) => { o.heading = wrap(o.heading + clamp(wrap(a - o.heading), -k, k)); };
  WW.trouble = (s, n) => { const w = watch(s); w.trouble = min(100, w.trouble + n); };

  // ---- Who they are and where they stand ----------------------------------------
  /* Every man of the watch has a name, and no name is there twice in one night. Which one it is comes from his number and not from the dice. Nobody has a name of the story (docs/WORLD.md). */
  const FIRST = ['John', 'William', 'Richard', 'Robert', 'Walter', 'Hugh', 'Ralph', 'Adam', 'Henry', 'Bennet', 'Roger', 'Geoffrey', 'Simon', 'Stephen', 'Gilbert', 'Nicholas', 'Peter', 'Philip', 'Edmund', 'Alan', 'Martin', 'Basil', 'Laurence'],
    LAST = ['Marsh', 'Hale', 'Frost', 'Reed', 'Hurst', 'Cole', 'Ashby', 'Wells', 'Thorne', 'Barrow', 'Lund', 'Kemp', 'Stroud', 'Holt', 'Ware', 'Dunn', 'Payne', 'Crane', 'Wick', 'Shore', 'Fenner', 'Blount', 'Harding', 'Osgood', 'Pell', 'Rudd', 'Tolley', 'Lorimer', 'Yarrow'];
  WW.christen = function (s, id) {
    const N = FIRST.length * LAST.length, now = new Set(), was = new Set(s.before.map((o) => o.name)); for (const l of [s.people, s.guards, s.night.off || [], s.dead, s.saw]) for (const o of l) if (o.name) now.add(o.name);
    for (let k = 0; k < 2 * N; k++) { const i = (id * 131 + s.seed * 17 + k) % N, n = FIRST[i % FIRST.length] + ' ' + LAST[i % LAST.length]; if (!now.has(n) && (k >= N || !was.has(n))) return n; } // once every name has died, the names of the dead of other nights come back
  };
  function recruit(s, kind, x, y, a) { const B = KIND[kind], hp = K.hp * B.hp, id = s.next++; return { id, name: WW.christen(s, id), group: 'guard', kind, look: (WW.rnd(s) * 1e6) | 0, r: 11, tall: 70, heading: a, hp, max: hp, mode: 'patrol', t: 0, speed: 0, aware: 0, wind: 0, rest: 0, open: 0, wear: 0, block: 0, act: '', reel: 0, reelOf: 0, rise: 0, last: null, to: 0, x, y, z: 0, px: x, py: y, pz: 0, d: 9e3 }; }
  const kindOf = (i, might) => (i % 5 === 4 || might > 1 && i % 10 === 1 ? 'bow' : i % 12 === 3 || might > 0 && i % 6 === 2 || might > 2 && i % 6 === 5 ? 'captain' : i % 6 === 1 ? 'lantern' : 'bill'); // the stronger the wolf, the better the men they send
  function init(s) {
    watch(s); const w = geo.world, g = w.streets, S = w.spots, posts = [S.gate, S.north, S.market, S.church, S.keep, S.hall].filter(Boolean); if (!g.nodes.length) return;
    for (let i = 0; i < K.count; i++) spread(s, g, posts, i);
  }
  /* Two more have the village, a bill and a lantern, one at each end of it and neither where the player starts. newGame sets them out last of all, and they give the dice and the numbers back: so everybody else has the night he would have had without them. */
  WW.village = function (s) {
    const g = geo.world.streets, l = g.edges.filter((e) => e.village && rounds(s, g.nodes[e.a]) && rounds(s, g.nodes[e.b])); if (!l.length) return; const p = s.player, dice = s.rng, count = s.next, off = (i, q) => hypot(g.nodes[i].x - q.x, g.nodes[i].y - q.y), all = [...new Set(l.flatMap((e) => [e.a, e.b]))], free = all.filter((i) => off(i, p) > 900), far = (q) => (free.length ? free : all).reduce((a, b) => (off(b, q) > off(a, q) ? b : a)); let at = p; s.next = 1e6;
    for (const k of ['bill', 'lantern']) { const i = far(at), n = (at = g.nodes[i]), o = recruit(s, k, n.x, n.y, 0); o.ward = 1; o.to = i; o.went = {}; s.guards.push(o); } s.rng = dice; s.next = count;
  };
  /* n men before a door, for the whole night: a bill, and a second one with a lantern. Like the two of the village they cost no dice and no numbers. */
  WW.guardDoor = function (s, x, y, n) {
    const dice = s.rng, count = s.next; s.next = 1.1e6; const S = geo.world.streets, i = street(x, y), e = S.edges[max(0, i)], A = S.nodes[e.a], B0 = S.nodes[e.b], a = atan2(B0.y - A.y, B0.x - A.x); for (let k = 0; k < n; k++) { const q = geo.push(x + cos(a) * (k ? -60 : 60), y + sin(a) * (k ? -60 : 60), 11, 0, 70), o = recruit(s, k ? 'lantern' : 'bill', q.x, q.y, k ? a + PI : a); o.mode = 'post'; o.post = [o.x, o.y, o.heading]; s.guards.push(o); }
    s.rng = dice; s.next = count;
  };
  /* The change of the watch. Whoever stands guard within `near` of x, y goes and stands at another corner, as far as he can from the way to X, Y; with back he returns to where he stood. Only who has nothing better to do, and it costs no dice: he knows where he is going. */
  const RELIEF = { near: 420, from: 1000, to: 1900 };
  WW.relieve = function (s, x, y, X, Y, back) {
    for (const o of s.guards) {
      if (!o.post || o.hp <= 0) continue; if (back) { if (!o.stood) continue; o.post = o.stood; o.stood = null; if (o.mode === 'post') home(s, o); continue; } if (o.stood || o.mode !== 'post' || hypot(o.post[0] - x, o.post[1] - y) > RELIEF.near) continue;
      let b = null, bd = 0; for (const n of geo.world.streets.nodes) { const d = hypot(n.x - x, n.y - y); if (d < RELIEF.from || d > RELIEF.to || !rounds(s, n)) continue; const e = hypot(n.x - X, n.y - Y); if (e > bd) { bd = e; b = n; } } if (b) { o.stood = o.post; o.post = [b.x + cos(o.id) * 40, b.y + sin(o.id) * 40, atan2(y - b.y, x - b.x)]; home(s, o); }
    }
  };
  /* One man at each post, and all the others go their rounds two and two (o.with: the number of the one he walks beside). Whoever would stand near the player, or down the street where a wolf could see him, begins somewhere else. */
  function spread(s, g, posts, i) {
    const p = s.player, near = (q) => { const d = hypot(q.x - p.x, q.y - p.y); return p.form !== 'wolf' ? d < 900 : d < 960 || (d < 1300 && geo.sees(p.x, p.y, p.z + 62, q.x, q.y, 62)); }; let to = (WW.rnd(s) * 42) | 0, stand = i < posts.length, n = stand ? posts[i] : g.nodes[to % g.nodes.length]; const a = WW.rnd(s) * 6, mate = (i - posts.length) % 2 === 1 ? s.guards[s.guards.length - 1] : null;
    if (g.nodes.length > 38 && near(n)) { stand = false; to = 29 + (i % 9); for (let k = 0; k < g.nodes.length && near(g.nodes[to]); k++) to = (to + 1) % g.nodes.length; n = g.nodes[to]; } if (mate) { to = mate.to; n = g.nodes[to]; }
    const o = recruit(s, kindOf(i, s.player.might), n.x + cos(a) * 60, n.y + sin(a) * 60, a); o.to = to; if (mate && !mate.post) o.with = mate.id; if (stand) { o.mode = 'post'; o.post = [o.x, o.y, a]; } s.guards.push(o); return o;
  }

  // ---- Seeing and hearing -------------------------------------------------------
  /* How well lit you are, 0.45 in the dark to 1. A lantern bearer who turns to you lights you up for everybody. */
  function light(s, p) {
    if (s.mode === 'day') return 1; let l = N.dark; for (const q of geo.world.lamps) { const d = hypot(q.x - p.x, q.y - p.y); if (d < q.r && geo.sees(q.x, q.y, q.z, p.x, p.y, p.z + 40)) l = max(l, N.dark + 0.85 * (1 - d / q.r)); } WW.lanterns(s, (q, k) => { const d = hypot(q.x - p.x, q.y - p.y); if (d < q.r) l = max(l, N.dark + 0.85 * k * (1 - d / q.r)); });
    if (p.z < 160) for (const o of s.guards) if (o.kind === 'lantern' && o.hp > 0 && o.d < 520 && o.mode !== 'down' && abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < 0.8) return 1; return min(1, l);
  }
  /* A wolf low on the ground in the dark is a piece of the dark: 1 in the light, down to N.dusk where no lamp reaches. */
  const shade = (s, p) => (s.mode === 'day' || p.form !== 'wolf' || !(p.crouch > 0.5) || p.eat || p.attack || p.hold || p.drag || WW.running(p) ? 1 : N.dusk + (1 - N.dusk) * clamp(((p.lit || 1) - N.dark) / 0.3, 0, 1));
  /* How plainly he sees you now: 0 not at all, 1 right in front of him. */
  function notice(s, o, p) {
    const d = o.d, h = hot(o), known = o.knows > s.time; if (p.form !== 'wolf' && p.state !== 'change' && !known) return 0; if (s.time - s.watch.hid < N.burst && !(o.found > s.time) && !(h && d < 60)) return 0;
    const range = (s.mode === 'day' ? K.day : K.night) * (h ? 1.25 : 1) * (o.kind === 'lantern' ? 1.15 : 1) * (h ? 1 : shade(s, p)) * WW.shade(p), dz = p.z - o.z; if (hypot(d, dz * 0.7) > range) return 0;
    if (p.form !== 'wolf' && crowd >= 4 && d > 150) return 0; // one man among many
    const off = abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)); if (d > 70 && off > (h || o.mode === 'search' ? 1.5 : K.half)) return 0; if (!h && off > 1.7 && p.crouch > 0.5) return 0; // crouched behind his back
    if (!geo.sees(o.x, o.y, o.z + 62, p.x, p.y, p.z + (p.low || p.crouch > 0.5 ? 28 : 58))) return 0; let v = clamp(1 - d / range, 0.07, 1) ** 1.2; if (off > 1.7 && !h && !WW.running(p)) v *= 0.25 * WW.knack(s, 'paws', C.instincts.paws.watch, 1); else if (off > K.half * 0.6) v *= 0.6; // behind him he only senses you
    if (dz > 80 && !h) v *= o.gaze || (o.last && o.last.z > 60 && o.mode === 'search') ? 0.9 : N.high; return v; // nobody looks up without a reason
  }
  function fill(s, o, p, v, dt) { const busy = p.eat || p.attack || p.hold; let k = N.fill * v * (p.lit || 1) * (o.d < 120 ? 2.5 : 1); k *= busy ? 1.4 : WW.running(p) ? N.run : p.speed < 20 ? N.still : 1; if (p.crouch > 0.5 || p.state === 'hang') k *= N.crouch; if (p.form !== 'wolf' && crowd >= 2) k *= N.crowd; if (s.watch.alarm > 0) k *= 1.25; o.aware = min(100, o.aware + k * dt); }
  const LOUD = { step: 0, land: 36, crash: 40, howl: 50, fight: 62, scream: 58 };
  function hear(s, o, p, dt) {
    for (const n of s.noises) {
      if (n.by === o.id) continue; const e = hypot(n.x - o.x, n.y - o.y), mine = n.by === 'player'; if (e > n.r * (mine && p.z > 120 ? 0.55 : 1)) continue;
      if (n.kind === 'shout') { const q = s.guards.find((g) => g.id === n.by); if (!q) { if (!hot(o)) { mark(o, n.x, n.y, 0, 0, 0, s.time); o.aware = max(o.aware, 88); if (o.mode !== 'search') join(s, o); } continue; } const news = tell(o, q); if (!hot(o) && (news || o.mode !== 'search')) { if (!o.last) mark(o, n.x, n.y, 0, 0, 0, s.time); o.aware = max(o.aware, 88); if (o.mode !== 'search' || news) join(s, o); } continue; }
      if (hot(o) || mine && p.form !== 'wolf' && n.kind !== 'howl') continue; if (n.kind === 'step') { o.aware = min(48, max(o.aware, o.aware + 75 * dt)); if (!o.last || o.mode !== 'search') mark(o, n.x, n.y, 0, 0, 0, s.time); continue; }
      const k = LOUD[n.kind] || 45, fresh = !o.last || s.time - o.last.t > 0.5; if (o.aware < k) o.aware = k; if (!fresh) continue; mark(o, n.x, n.y, mine ? p.z : cry(s, n), 0, 0, s.time); if (k > 55) join(s, o); else if (o.mode !== 'search' && o.mode !== 'wary') wary(s, o);
    }
  }
  /* He runs there if he is needed. If four are at it already he stays where he is, and looks that way. */
  function join(s, o) { if (o.mode === 'search' || places(s) > 0) begin(s, o, 1); else { o.aware = min(o.aware, 44); wary(s, o); } }
  // ---- What a street has seen ---------------------------------------------------
  /* A street in which somebody screamed, died, lay dead or saw the wolf stays warned until morning. w.warned: the number of the street, and since when. People hang lights out at their doors, the watch walks there in pairs, and more men come when somebody screams again. crowd.js sends fewer people through it. */
  function street(x, y) { const g = geo.world.streets; let b = -1, bd = N.near; g.edges.forEach((e, i) => { const a = g.nodes[e.a], c = g.nodes[e.b], vx = c.x - a.x, vy = c.y - a.y, t = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1), d = hypot(x - a.x - vx * t, y - a.y - vy * t) - (e.w || 0) / 2; if (d < bd) { bd = d; b = i; } }); return b; }
  function warn(s, x, y) { if (s.mode !== 'night') return -1; const w = watch(s), i = street(x, y); if (i >= 0 && w.warned[i] === undefined) { w.warned[i] = s.time; emit(s, 'warned', { x, y, z: 60, n: i }); } return i; }
  WW.warn = warn; // fight.js says so when somebody is killed in the open
  /* Where people hang a light out in street i: beside the doors, never closer than N.hang to the next one. The same for every night in this town. */
  let doors = {}, doorsOf = null;
  function hooks(i) {
    if (doorsOf !== geo.world) { doorsOf = geo.world; doors = {}; } if (doors[i]) return doors[i]; const g = geo.world.streets, e = g.edges[i], a = g.nodes[e.a], c = g.nodes[e.b], L = hypot(c.x - a.x, c.y - a.y) || 1, ux = (c.x - a.x) / L, uy = (c.y - a.y) / L, l = [];
    for (const h of geo.world.houses || []) if (h.door) { const x = h.door[0] + h.out[0] * 9 - h.out[1] * 26, y = h.door[1] + h.out[1] * 9 + h.out[0] * 26, t = (x - a.x) * ux + (y - a.y) * uy; if (t > -20 && t < L + 20 && abs((x - a.x) * uy - (y - a.y) * ux) < (e.w || 0) / 2 + 70 && geo.free(x, y)) l.push([t, x, y, 25 + h.lev[0].cut, h.out]); }
    l.sort((p, q) => p[0] - q[0]); let last = -1e9; return (doors[i] = l.filter((q) => q[0] - last >= N.hang && ((last = q[0]), true)).map((q) => ({ x: q[1], y: q[2], z: 74, r: N.glow, wall: [q[1] - q[4][0] * q[3], q[2] - q[4][1] * q[3]] })));
  }
  /* A street that has its lights out from nightfall on, because its people have heard something (lead.js). Nothing else in it is different. */
  WW.light = function (s, x, y) { const w = watch(s), i = street(x, y); if (i >= 0) (w.lit || (w.lit = {}))[i] = s.time - 1e3; return i; };
  /* Every light that burns there now: f(light, how brightly, 0 to 1). */
  WW.lanterns = function (s, f) { const w = s.watch; if (!w || s.mode !== 'night') return; for (const i in Object.assign({}, w.warned, w.lit)) hooks(i).forEach((q, k) => { const t = s.time - (w.lit && w.lit[i] !== undefined ? w.lit[i] : w.warned[i]) - N.first - k * N.then; if (t > 0) f(q, min(1, t)); }); };
  /* Somebody of the watch who has nothing better to do. */
  const idle = (o) => o.hp > 0 && !o.held && !o.air && !o.up && !(o.stagger > 0) && (o.mode === 'patrol' || o.mode === 'post' || o.mode === 'back' || o.mode === 'wary');
  /* The n nearest of them within far are sent to a place, on foot, from wherever they are. They do not lose heart on the way. */
  function send(s, x, y, z, n, far) {
    const l = s.guards.filter((o) => idle(o) && !(o.called > s.time)).map((o) => [hypot(o.x - x, o.y - y), o]).filter((q) => q[0] < far).sort((a, b) => a[0] - b[0]).slice(0, max(0, min(n, places(s))));
    for (const [d, o] of l) goes(s, o, x, y, z, d); return l.map((q) => q[1]);
  }
  const goes = (s, o, x, y, z, d) => { mark(o, x, y, z, 0, 0, s.time); o.aware = max(o.aware, 88); o.called = s.time + 4 + d / 150; begin(s, o, 1); };
  /* Somebody has run to this man and told him where he saw the wolf: he goes there and looks (crowd.js). */
  WW.goSee = (s, o, x, y) => { if (idle(o) && places(s) > 0) goes(s, o, x, y, 0, hypot(o.x - x, o.y - y)); };
  /* Whoever is held in a room is not heard far down the street. */
  const taken = (s, n) => s.people.find((q) => q.id === n.by && q.held), muffled = (s, n) => { const o = taken(s, n); return !!o && !!geo.room(o.x, o.y, o.z || 0); };
  /* Was the street warned already? Somebody who is held and cries twice has not warned it against himself: that is one and the same scream. */
  const uneasy = (s, w, n) => { const t = w.warned[street(n.x, n.y)]; return t !== undefined && !(taken(s, n) && s.time - t < N.same) ? 1 : 0; };
  /* A scream. One answer for each place, and none for those who only pass on what others have cried. */
  function screams(s, w) {
    for (const n of s.noises) {
      if (n.kind !== 'scream' || n.gen > 1 || n.told) continue; n.told = 1; const had = uneasy(s, w, n); warn(s, n.x, n.y); w.calls = w.calls.filter((c) => s.time - c[2] < N.same); if (w.calls.some((c) => hypot(c[0] - n.x, c[1] - n.y) < 600)) continue;
      const l = send(s, n.x, n.y, cry(s, n), (WW.wary && WW.wary.stalks(s) ? N.one : N.come)[had], muffled(s, n) ? N.walls : (n.r <= N.stifled[0] ? N.far[0] * N.stifled[1 + had] : N.far[had]) * (WW.wary ? WW.wary.hush(s, { x: n.x, y: n.y, z: geo.floorAt(n.x, n.y, 40) }) : 1) /* out of a hiding place or a dark alley less gets out */); if (!l.length) continue; w.calls.push([n.x, n.y, s.time]); talk(s, l[0], W.scream); emit(s, 'answer', { x: l[0].x, y: l[0].y, z: (l[0].z || 0) + 60, id: l[0].id, n: l.length });
    }
  }
  /* Two and two: the streets warned last each get two men, one of them with a lantern if one is free. When one of the two is gone, another takes his place. Not the streets of the village, whose two men go on with their rounds, nor those by the tavern. */
  function pairs(s, w) {
    const g = geo.world.streets, l = Object.keys(w.warned).map(Number).filter((i) => !g.edges[i].village && rounds(s, g.nodes[g.edges[i].a]) && rounds(s, g.nodes[g.edges[i].b])).sort((a, b) => w.warned[b] - w.warned[a] || a - b).slice(0, N.pairs);
    for (const o of s.guards) if (o.beat >= 0 && (o.hp <= 0 || !l.includes(o.beat))) { o.beat = -1; o.mate = 0; if (o.mode === 'patrol') home(s, o); }
    for (const i of l) {
      const e = g.edges[i], x = (g.nodes[e.a].x + g.nodes[e.b].x) / 2, y = (g.nodes[e.a].y + g.nodes[e.b].y) / 2, on = s.guards.filter((o) => o.hp > 0 && o.beat === i);
      while (on.length < 2) { let b = null, bd = 3600; for (const o of s.guards) { if (!idle(o) || o.post || o.beat >= 0 || o.called > s.time || o.ward) continue; const d = hypot(o.x - x, o.y - y) + (on.some((q) => q.kind === 'lantern') === (o.kind === 'lantern') ? 500 : 0); if (d < bd) { bd = d; b = o; } } if (!b) break; b.beat = i; b.ends = [e.a, e.b]; b.leg = 0; b.mode = 'patrol'; b.t = 0; b.path = null; on.push(b); }
      if (on.length > 1) { on[0].mate = on[1].id; on[1].mate = on[0].id; } else if (on.length) on[0].mate = 0;
    }
  }
  /* At the side of a mate, half a step behind him. */
  function beside(s, o, m, d, dt) {
    const x = m.x - sin(m.heading) * 34 - cos(m.heading) * 8, y = m.y + cos(m.heading) * 34 - sin(m.heading) * 8, k = hypot(x - o.x, y - o.y), v = d > 220 ? K.run * 0.5 : min(K.walk * 1.5, K.walk * 0.6 + k * 2); if (o.d < 2400 && (d > 260 || !geo.walkable(o.x, o.y, x, y))) { way(s, o, m.x, m.y, v, dt, 60); return; } o.path = null;
    if (k > 6) walk(s, o, x, y, v, dt, 8); else { o.speed = 0; face(o, m.heading, 4 * dt); }
  }
  /* Up and down the street. One leads, the other keeps beside him. */
  function beat(s, o, dt) {
    const g = geo.world.streets, m = o.mate ? s.guards.find((q) => q.id === o.mate) : null, two = m && m.hp > 0 && m.beat === o.beat && m.mode === 'patrol', d = two ? hypot(m.x - o.x, m.y - o.y) : 0;
    if (two && m.id < o.id) {
      beside(s, o, m, d, dt); return;
    }
    if (!two || d < 120) o.hold = 0; if (two && d > 200 && d < 900 && (o.hold = (o.hold || 0) + dt) < 12) { o.speed = 0; face(o, atan2(m.y - o.y, m.x - o.x), 3 * dt); return; } // he waits for the other
    const n = g.nodes[o.ends[o.leg]], r = way(s, o, n.x, n.y, K.walk, dt, 60); if (r) o.leg = o.leg ? 0 : 1; else if (r === null) { o.leg = o.leg ? 0 : 1; o.lost = (o.lost || 0) + 1; if (o.lost > 6) { o.beat = -1; o.mate = 0; astray(s, o, n); } } else if (o.t > 9) { o.t = 0; o.lost = 0; }
  }

  /* A body in the street. Whoever finds it shouts for the others, and they search the whole neighbourhood. One that was put away in the hay (o.stash) nobody sees, unless a guard puts his hand in at that very place. */
  function bodies(s, o) { for (const q of lain) { if (q.found || abs(q.x - o.x) > 330 || abs(q.y - o.y) > 330 || !geo.sees(o.x, o.y, o.z + 62, q.x, q.y, (q.z || 0) + 14)) continue; if (abs(wrap(atan2(q.y - o.y, q.x - o.x) - o.heading)) > 1.3) continue; q.found = 1; WW.foundDead(s, q, o); if (hot(o)) continue; report(s, o, q); return; } }
  function report(s, o, q) { const w = watch(s), more = s.time < w.keen; warn(s, q.x, q.y); mark(o, q.x, q.y, height(q), 0, 0, s.time); o.aware = max(o.aware, 88); begin(s, o, 1); talk(s, o, W.body, 2); WW.trouble(s, more ? N.again : N.body); w.keen = s.time + N.keen; emit(s, 'found', { x: q.x, y: q.y, z: height(q) + 20, id: o.id, who: q.group, stash: q.stash ? 1 : 0 }); noise(s, o.x, o.y, N.call, 'shout', o.id); }

  // ---- Getting about ------------------------------------------------------------
  /* Is somebody or some place upstairs in a room, or on the stair up to it? A man on foot gets there. On a roof he does not: then null, as in the street. tall: how high the floor is there. */
  const upstairs = (q) => { const P = q.z > 30 ? geo.indoors(q.x, q.y, q.z) : null; return P && P.r.floor > 30 ? P : null; }, tall = (P) => (P ? (P.d ? P.f : P.r.floor) : undefined), roof = (q) => q.z > 60 && !upstairs(q);
  /* The height to remember for a place where somebody is or was heard: his own if he is upstairs, otherwise the street. */
  const height = (q) => (upstairs(q) ? q.z : 0), cry = (s, n) => { const q = WW.fight.byId(s, n.by); return q ? height(q) : 0; };
  let loft = null; // where you are, if that is upstairs
  /* Along a found way to a point. true: there. null: cannot. false: still going. z: how high the point is, or undefined for the street. */
  function way(s, o, x, y, speed, dt, near, z) {
    const r = near || 28; if (hypot(x - o.x, y - o.y) < r && (z === undefined || abs(z - o.z) < 60)) { o.path = null; o.speed = 0; return true; } let q = o.path;
    if (!q || hypot(q.x - x, q.y - y) > 80 || abs(q.z - (z || 0)) > 40) {
      if (geo.walkable(o.x, o.y, x, y, o.z, z)) q = o.path = { x, y, z: z || 0, i: 0, l: [[x, y, z || 0]] };
      else if (s.routes > 0 && !(o.wait > s.time)) { s.routes--; o.wait = s.time + 0.45; const l = geo.route(o.x, o.y, x, y, 4000, o.z, z); if (!l) { o.path = null; o.speed = 0; return null; } q = o.path = { x, y, z: z || 0, i: l.length > 1 ? 1 : 0, l }; } else if (!q) { o.speed = 0; return false; }
    }
    const t = q.l[q.i], x0 = o.x, y0 = o.y, last = q.i === q.l.length - 1, d = walk(s, o, t[0], t[1], speed, dt, 8); if (!last && d < 28) q.i++;
    o.jam = hypot(o.x - x0, o.y - y0) < speed * dt * 0.2 ? (o.jam || 0) + dt : 0; if (o.jam > (hot(o) ? 0.6 : 0.9)) { o.jam = 0; o.path = null; o.wait = 0; o.speed = 0; o.stuck = s.time + 1.5; return null; }
    if (last && d < r) { o.path = null; if (hypot(x - o.x, y - o.y) < 260) return true; if (d < 5) return null; } return false;
  }
  /* Nobody walks through a mate, and nobody steps off a jetty or a wall on his own. */
  let parted = 0; const RIVER = 10700;
  function apart(s, o, x0, y0, z0, walked) {
    parted = 1; const p = s.player, A = hot(o) ? N.apart : N.file; let k = walked ? 0 : 1, sx = 0, sy = 0;
    for (const l of hot(o) ? [pack] : [pack, seek]) for (const q of l) { let ex = o.x - q.x, ey = o.y - q.y; if (ex > A || ex < -A || ey > A || ey < -A || q === o || !q.up !== !o.up) continue; let e = hypot(ex, ey); if (e >= A) continue; if (e < 0.1) { ex = cos(o.id); ey = sin(o.id); e = 1; } const f = (A - hypot(o.x - q.x, o.y - q.y)) * 0.3; sx += (ex / e) * f; sy += (ey / e) * f; }
    const g = p.r * 0.7 + 7; if (o.d < g + 6 && abs(p.z - o.z) < 40) { const ex = o.x - p.x, ey = o.y - p.y, e = hypot(ex, ey) || 1; if (e < g) { sx += (ex / e) * 2; sy += (ey / e) * 2; } } // nor inside the wolf
    if (sx || sy) { const e = hypot(sx, sy), f = min(1, (N.shove * DT) / e); k = e * f; o.x += sx * f; o.y += sy * f; if (o.speed < 40) o.speed = min(60, k / DT); } // never a jump: he steps aside
    const edge = z0 > 30 || o.y > RIVER; if (!k && !edge) return; if (edge && geo.floorAt(o.x, o.y, z0 + 4) < z0 - 30) { o.x = x0; o.y = y0; o.z = z0; o.speed = 0; o.stuck = s.time + 1; } else { settle(s, o); if (edge && o.z < z0 - 30) { o.x = x0; o.y = y0; o.z = z0; o.speed = 0; } } // nor pushed out over a window sill
  }
  /* A few steps any way he likes, with his eyes on you. turn: how fast he turns, slower behind a raised guard. */
  function strafe(s, o, x, y, speed, dt, p, turn) {
    const dx = x - o.x, dy = y - o.y, d = hypot(dx, dy), x0 = o.x, y0 = o.y, v = d > 6 ? min(speed, d / dt, sqrt(2 * N.push * d)) / d : 0; if (o.sf !== s.frame - 1) { o.sx = cos(o.heading) * o.speed; o.sy = sin(o.heading) * o.speed; } o.sf = s.frame;
    const ex = dx * v - o.sx, ey = dy * v - o.sy, e = hypot(ex, ey), k = min(1, (N.push * dt) / (e || 1)); o.sx += ex * k; o.sy += ey * k; o.x += o.sx * dt; o.y += o.sy * dt; o.speed = hypot(o.sx, o.sy); if (o.speed < 4) o.speed = 0;
    const go = o.speed; face(o, atan2(p.y - o.y, p.x - o.x), (turn || 9) * dt); apart(s, o, x0, y0, o.z); return hypot(o.x - x0, o.y - y0) >= go * dt * 0.4;
  }
  /* Can they get to where you are on foot? The map of the streets does not know the last few steps: a wall at your back, a jetty, the steps of the market cross.
   * w.foot is the nearest place on that map from which the rest can be walked, or from which a bill reaches you; w.cut is 1 when there is none. Upstairs in a room there is a stair to you. */
  function reach(s, w, p) {
    w.foot = null; w.cut = 0; if (loft) return; const g = max(0, geo.world.ground(p.x, p.y)), z = geo.floorAt(p.x, p.y, p.z); if (p.z - g > 62 && z - g > 62 || geo.free(p.x, p.y)) return; let bd = 1e9; if (p.wet) { w.cut = 1; return; }
    for (let i = 0; i < 16; i++) {
      const c = cos(i * PI / 8), n = sin(i * PI / 8); let h = z; for (let r = 14; r < 420 && r < bd; r += 14) {
        const x = p.x + c * r, y = p.y + n * r, k = geo.floorAt(x, y, h), l = geo.world.water(x, y); if (abs(k - h) > 15 || l !== null && l !== undefined && k < l - 20 || !geo.clear(x, y, 10, k, 60)) break; h = k; if (geo.free(x, y)) { bd = r; w.foot = [x, y]; }
      }
      if (p.z - g < 62) for (let r = 34; r < 76 && r < bd; r += 14) { const x = p.x + c * r, y = p.y + n * r; if (geo.free(x, y)) { bd = r; w.foot = [x, y]; } }
    }
    if (!w.foot) w.cut = 1;
  }
  /* The map of the streets leaves out alleys barely wider than a man. Can he simply walk up to you? Looked at four times a second. */
  function open(s, o, p) {
    if (o.lineT > s.time) return o.line; o.lineT = s.time + 0.25; o.line = 0; const n = ceil(o.d / 12); if (o.d > 460) return 0; let h = o.z;
    for (let i = 1; i < n; i++) { const x = o.x + ((p.x - o.x) * i) / n, y = o.y + ((p.y - o.y) * i) / n, f = geo.floorAt(x, y, h), l = geo.world.water(x, y); if (abs(f - h) > 15 || l !== null && l !== undefined && f < l - 20 || !geo.clear(x, y, 9, f, 60)) return 0; h = f; } return (o.line = abs(p.z - h) < 62 ? 1 : 0);
  }
  /* Toward you, wherever you stand: by the streets to the nearest place, and the rest straight. */
  function near(s, o, p, w, dt) {
    const f = w.foot; if (open(s, o, p)) { o.path = null; walk(s, o, p.x, p.y, K.run, dt, 10); return false; } if (o.stuck > s.time) { o.speed = 0; return null; } if (!f) return way(s, o, p.x, p.y, K.run, dt, 30, tall(loft)); if (o.d > hypot(f[0] - p.x, f[1] - p.y) + 24) return way(s, o, f[0], f[1], K.run, dt, 22);
    o.path = null; walk(s, o, p.x, p.y, K.run * 0.6, dt, 10); return false;
  }
  /* The stairs up the town wall: foot, head, and the middle of the walk above. */
  function findStairs() {
    if (stairsOf === geo.world) return stairs; stairsOf = geo.world; stairs = []; const walls = geo.world.parts.filter((p) => p.kind === 'wall');
    for (const p of geo.world.parts) { if (p.kind !== 'stair') continue; const top = geo.at(p, 0, p.hd - 26); let b = null, bd = 90; for (const q of walls) { const f = geo.face(q, top[0], top[1]); if (f.d < bd) { bd = f.d; b = { q, f }; } } if (b) stairs.push({ foot: geo.at(p, 0, -p.hd - 34), low: geo.at(p, 0, -p.hd + 20), top, wall: [top[0] - b.f.nx * (b.f.d + b.q.hd), top[1] - b.f.ny * (b.f.d + b.q.hd)], z: b.q.top, a: b.q.a }); } return stairs;
  }
  /* Up the stairs, along the wall to you, and down again when there is nothing left to do up there. */
  function onWall(s, o, dt, p, v) {
    const U = o.up, S = findStairs()[U.n]; if (!S) { o.up = null; return; } const steps = [S.foot, S.low, S.top, S.wall];
    if (!U.down && U.i >= 3 && (o.lostT > 5 || p.z < S.z - 60)) { U.down = 1; U.i = o.z > S.z - 30 ? 3 : 1; } if (!U.down && U.i < 2 && p.z < 60 && v) { o.up = null; return; }
    if (U.i === 0) { const r = way(s, o, S.foot[0], S.foot[1], K.run, dt, 24); if (r === null) o.up = null; else if (r) { if (U.down) o.up = null; else U.i = 1; } return; }
    if (U.i < 4) { const t = steps[U.i]; if (walk(s, o, t[0], t[1], K.run * 0.7, dt, 12) < 14) { U.i += U.down ? -1 : 1; if (U.down && U.i === 0) o.up = null; } U.t = (U.t || 0) + dt; if (U.t > 14) o.up = null; return; }
    U.t = 0; if (U.down) { U.i = 3; return; } const c = cos(S.a), n = sin(S.a), k = (o.last.x - S.wall[0]) * c + (o.last.y - S.wall[1]) * n, tx = S.wall[0] + c * k, ty = S.wall[1] + n * k, d = hypot(tx - o.x, ty - o.y);
    if (o.d < KIND[o.kind].reach + p.r && abs(p.z - o.z) < 60 && v && o.rest <= 0 && s.watch.blows < most(s)) { start(s, o, 'stab'); return; } o.act = v ? 'ready' : ''; if (d > (v ? 50 : 20)) walk(s, o, tx, ty, K.run * 0.8, dt, 10); else { o.speed = 0; face(o, atan2(o.last.y - o.y, o.last.x - o.x), 6 * dt); }
  }

  // ---- What they do -------------------------------------------------------------
  /* How slow a man is to strike: more than three armed men get in each other's way, and with every mate they see fall they lose heart. A captain does not. */
  const slow = (s, w, o) => (w.men > 3 ? N.crush : 1) * (o.kind === 'captain' ? 1 : 1 + w.fear * N.fear[s.player.might]);
  const most = (s) => max(2, (N.turns[s.player.might] || 2) - (s.watch.chief ? 0 : 1)); // three only against a strong wolf, and only when a captain leads them
  function step(s) {
    const p = s.player, w = watch(s); loft = upstairs(p); pack.length = seek.length = fallen.length = 0; w.blows = w.chief = w.men = 0;
    if (p.hidden) w.hid = s.time; for (const o of s.guards) { o.d = hypot(p.x - o.x, p.y - o.y); if (o.hp <= 0 && !o.fell) { o.fell = 1; w.fell++; } if (o.hp <= 0 || o.mode === 'gone' || o.held || o.air) continue; if (hot(o)) { o.at = atan2(o.y - p.y, o.x - p.x); pack.push(o); if (o.kind === 'captain') w.chief = 1; if (o.kind === 'bill' || o.kind === 'captain') w.men++; if (o.mode === 'attack') w.blows++; } else if (o.mode === 'search') seek.push(o); else if (o.mode === 'down') fallen.push(o); }
    w.at = pack.length + seek.length + fallen.length; if (pack.length) { w.fought += DT; w.lull = 0; } else if ((w.lull += DT) > N.lull && w.alarm <= 0) w.fought = w.fell = 0;
    if (pack.length > 1) pack.sort((a, b) => a.d - b.d); if (s.frame % 6 === 0 || p.lit === undefined) p.lit = light(s, p);
    if (s.frame % 10 === 0) { crowd = 0; if (p.form !== 'wolf') for (const q of s.people) if (q.hp > 0 && q.mode !== 'in' && abs(q.x - p.x) < 150 && abs(q.y - p.y) < 150) crowd++; w.on = ''; if (pack.length && p.z > 60 && !loft) { geo.floorAt(p.x, p.y, p.z + 3); w.on = geo.on ? geo.on.kind : ''; } }
    if (pack.length) { if (s.frame % 15 === 0) reach(s, w, p); turns(s, w, p); mates(s, w, p); crossbow(s, w, p); }
    lain = []; for (const l of [s.people, s.guards, s.bosses]) for (const q of l) if (q.hp <= 0 && q.mode === 'dead' && !q.found && !q.stash) lain.push(q); // whoever lies about and has not been found yet
    if (s.noises.length) screams(s, w); if (s.frame % 60 === 0) pairs(s, w);
    for (let i = 0; i < s.guards.length; i++) { const o = s.guards[i], dt = pace(s, o, i); if (dt) guard(s, o, dt, p, i); }
    if (s.mode === 'day' && WW.mod.crowd) { WW.mod.crowd.kit.meets(s, s.guards, ['post', 'patrol', 'back', 'wary']); for (const o of s.guards) if (o.mode === 'post' && !(o.room && o.room[2] > s.time) && hypot(o.post[0] - o.x, o.post[1] - o.y) > 40) home(s, o); } // by day Tom stands in none of them either (crowd.js): they step aside for him, and go back to their post
    if (w.answer && s.time > w.answer.t) { const o = s.guards.find((q) => q.id === w.answer.id); if (o && o.hp > 0 && !hot(o)) talk(s, o, W[w.answer.k], 2); w.answer = null; }
    w.fear = max(0, w.fear - DT * 0.05); const hunted = pack.length; if (hunted) { p.hunted = hunted; w.trouble = min(100, w.trouble + DT * (1 + p.might * 0.4)); } else { w.trouble = max(0, w.trouble - N.calm * DT); if (p.hunted && !seek.length) { p.hunted = 0; if (w.gave) emit(s, 'gotaway'); w.gave = 0; } }
    let a = 0; for (const o of s.guards) if (o.hp > 0 && o.aware > a) a = o.aware; p.seen = a; if (pack.length > 1) orders(s, w); alarm(s, w, p); flying(s, p);
    if (s.frame % 200 === 0) s.guards = s.guards.filter((o) => o.mode !== 'gone');
  }

  function guard(s, o, dt, p, i) {
    o.t += dt; if (o.mode === 'dead' || o.mode === 'gone' || o.air || o.held) { o.act = ''; o.block = o.press = o.plan = o.reel = o.rise = 0; return; } o.rest = max(0, o.rest - dt); o.open = max(0, (o.open || 0) - dt); o.firm = max(0, (o.firm || 0) - dt); o.wear = max(0, (o.wear || 0) - 11 * dt); o.act = '';
    if (o.y > RIVER && o.z < -40 && !o.up && (geo.world.water(o.x, o.y) || -999) - 44 > o.z) { o.air = { vx: 0, vy: 0, vz: 0, from: o.z }; o.mode = 'down'; o.act = ''; return; } // pushed off the quay: nobody swims in mail
    if (o.stagger > 0) { reeling(s, o, dt, p); if (o.stagger > 0) return; const was = hot(o); if (!was) { o.mode = 'chase'; o.t = 0; o.lostT = 0; o.path = null; o.rest = max(o.rest, 0.35); if (o.d < 320 || !o.last) mark(o, p.x, p.y, p.z, 0, 0, s.time); if (o.d < 320) shout(s, o, p); } }
    o.reel = o.rise = 0; const v = notice(s, o, p); o.see = v; if (v) { if (p.state === 'change') o.knows = s.time + 30; if (!hot(o)) fill(s, o, p, v, dt); mark(o, p.x, p.y, !loft && !p.ground && p.state === 'free' && p.z < o.z ? 0 : p.z, p.vx, p.vy, s.time); } // from up there he sees him drop into the street
    if (o.called && (hot(o) || o.mode !== 'search' || o.pause > 0 || s.time > o.called)) o.called = 0;
    if (!v && !hot(o) && !o.called) o.aware = max(0, o.aware - dt * (o.mode === 'search' ? 100 / (K.search * (s.watch.alarm > 0 || s.time < s.watch.keen ? 1.35 : 1)) : 13)); if (s.noises.length) hear(s, o, p, dt);
    if (!v && p.form === 'man' && s.mode === 'night' && o.mode !== 'search' && !hot(o) && o.d < 330 && (p.speed > 160 || roof(p)) && !(o.knows > s.time) && abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < K.half && geo.sees(o.x, o.y, o.z + 62, p.x, p.y, p.z + 50)) { if (o.aware < 31 && o.aware + 60 * dt >= 31) talk(s, o, W.man); o.aware = min(42, o.aware + 60 * dt); mark(o, p.x, p.y, p.z, 0, 0, s.time); }
    if ((s.frame + i * 7) % 42 < dt * 60 - 0.5 ) bodies(s, o);
    if (o.aware >= 100 && v && !hot(o) && o.mode !== 'search' && o.d > N.own && places(s) <= 0) { o.aware = 99; if (o.mode !== 'wary') wary(s, o); o.act = 'ready'; }
    if (v && o.mode === 'search' && (o.aware >= 100 || o.hail > s.time) && hails(s, o, p)) { o.aware = 99; o.speed = 0; o.act = 'order'; face(o, atan2(p.y - o.y, p.x - o.x), 5 * dt); return; }
    if (o.aware >= 100 && v && !hot(o)) { if (o.mode !== 'search') s.watch.at++; o.mode = 'chase'; o.t = 0; o.lostT = 0; o.path = o.spot = null; o.gaze = 0; o.pause = 0; o.rest = max(o.rest, 0.3); emit(s, 'spotted', { x: o.x, y: o.y, z: 70, id: o.id }); warn(s, p.x, p.y); WW.trouble(s, 8); shout(s, o, p); }
    if (o.parried) { o.parried = 0; if (hot(o) && o.kind === 'captain' && s.watch.blows < most(s)) { if (!(o.press > 0)) o.press = 1; start(s, o, 'cut', N.quick); } else { hand(s, o); o.back = 0.3; } } // a parry ends his turn, but a captain cuts back at once
    if (o.point > 0) { o.point -= dt; if (o.mode === 'chase') { o.act = 'order'; strafe(s, o, p.x, p.y, o.d > 170 && !s.watch.cut ? K.walk : 0, dt, p); return; } }
    switch (o.mode) {
      case 'attack': o.act = 'ready'; strike(s, o, dt, p); return;
      case 'chase': { const x0 = o.x, y0 = o.y, z0 = o.z; parted = 0; chase(s, o, dt, p, v); if (!parted && !o.up) apart(s, o, x0, y0, z0, 1); return; }
      case 'search': { const x0 = o.x, y0 = o.y, z0 = o.z; if (o.up) onWall(s, o, dt, p, v); else { search(s, o, dt, p); if (o.d < 1500) apart(s, o, x0, y0, z0, 1); } return; }
      case 'wary': o.speed = 0; if (o.last) face(o, atan2(o.last.y - o.y, o.last.x - o.x), 4 * dt); if (o.t > 1.3 && o.aware > 45 && places(s) > 0) begin(s, o, 0); else if (o.aware < 5) home(s, o); return;
      case 'back': back(s, o, dt); return;
    }
    if (o.aware > 30 && o.last) { wary(s, o); if (p.form === 'wolf') talk(s, o, W.see); return; }
    if (o.mode === 'post') { o.speed = 0; face(o, o.post[2] + sin(o.t * 0.35 + o.id) * 1.2, dt); return; }
    if (o.beat >= 0) beat(s, o, dt); else patrol(s, o, dt);
  }
  /* Shut in where no way leads out: he goes on from corner n, but only when you can see neither him nor it. */
  function astray(s, o, n) { const p = s.player; o.lost = 0; if ([o, n].every((q) => hypot(q.x - p.x, q.y - p.y) > 900 && !geo.sees(p.x, p.y, p.z + 60, q.x, q.y, 60))) { o.x = n.x; o.y = n.y; } else home(s, o); }
  /* At every fourth corner he first looks into one of the alleys close by, if there is one: nobody is ever quite safe in there. No dice, so that it changes nothing else. */
  function peep(s, o) { const n = o.id * 7 + o.to * 3 + (s.time | 0), l = o.ward || n % 4 || o.d > 2400 ? [] : (geo.world.alleys || []).filter((q) => q.room && hypot(q.l[0][0] - o.x, q.l[0][1] - o.y) < 420); if (!l.length) return; const a = l[(n >> 2) % l.length]; o.goal = [...a.l[1], o.to]; o.peek = 1.6; o.path = null; }
  /* From corner to corner, by a way that can be walked. When he gets nowhere he takes another street. */
  function patrol(s, o, dt) {
    if (o.with) { const m = s.guards.find((q) => q.id === o.with); if (!m || m.hp <= 0) o.with = 0; else if (!(m.beat >= 0) && m.mode === 'patrol') { o.to = m.to; beside(s, o, m, hypot(m.x - o.x, m.y - o.y), dt); return; } } // where the other goes he goes too, until he falls
    const g = geo.world.streets, n = g.nodes[o.to % g.nodes.length]; if (!rounds(s, n)) { o.to = corner(s, o); o.goal = null; return; } const next = () => { const l = g.edges.filter((e) => (e.a === o.to || e.b === o.to) && rounds(s, g.nodes[e.a]) && rounds(s, g.nodes[e.b])), v = o.ward ? l.filter((e) => e.village) : l, other = (e) => (e.a === o.to ? e.b : e.a), two = o.ward && s.guards.find((q) => q.ward && q !== o && q.hp > 0 && q.mode === 'patrol'), old = (e) => (other(e) === o.from ? 2e6 : two && two.to === other(e) ? 1e6 : 0) + (o.went[other(e)] || 0); if (o.ward) o.went[o.to] = s.time; const e = o.ward && v.length ? v.reduce((a, b) => (old(b) < old(a) ? b : a)) : l[(WW.rnd(s) * l.length) | 0]; o.from = o.to; o.to = other(e); o.goal = null; peep(s, o); }; // who has the village goes on to the end of it before he turns, at a fork to where he has not been for longest, and not after the other of the two
    if (!o.goal || o.goal[2] !== o.to) { let k = 40, x, y; for (; k >= 0; k -= 10) { x = n.x + cos(o.id) * k; y = n.y + sin(o.id) * k; if (geo.free(x, y) && geo.walkable(n.x, n.y, x, y)) break; } o.goal = [k < 0 ? n.x : x, k < 0 ? n.y : y, o.to]; o.path = null; }
    if (o.peek && o.d > 2400) { o.peek = 0; o.goal = null; return; } if (o.d > 2400) { if (walk(s, o, o.goal[0], o.goal[1], K.walk, dt, 4) < 30) next(); return; }
    const r = way(s, o, o.goal[0], o.goal[1], K.walk, dt, 30); if (r && o.peek > 0) { o.peek -= dt; o.speed = 0; o.heading = wrap(o.heading + sin(o.peek * 2.4) * 1.6 * dt); if (o.peek <= 0) { o.peek = 0; o.goal = null; o.path = null; } } else if (r) next(); else if (r === null) { o.peek = 0; next(); o.lost = (o.lost || 0) + 1; if (o.lost > 3) astray(s, o, n); } else if (o.t > 9) { o.t = 0; o.lost = 0; }
  }
  /* Hurt badly: he stumbles back, or lies there and gets up again in the last half second. */
  function reeling(s, o, dt, p) {
    const lies = o.mode === 'down', was = o.stagger; o.stagger -= dt; o.speed = 0; o.aware = 100; hand(s, o); if (lies) { o.reel = 0; o.block = 0; o.rise = o.stagger < N.up ? clamp(1 - o.stagger / N.up, 0, 1) : 0; if (o.stagger <= 0) { o.ripe = 0; o.shy = 0.5; } return; }
    if (was > (o.reel || 0) + dt * 2 + 1e-6) o.reelOf = was; o.reel = o.reelOf > 0.4 ? max(0, o.stagger) : 0; if (o.stagger <= 0) { o.ripe = 0; o.shy = 0.5; o.reelOf = 0; return; }
    if (o.reel > o.reelOf * 0.5 && !(o.kx || o.ky) && o.d < 200) { const x0 = o.x, y0 = o.y, a = atan2(o.y - p.y, o.x - p.x); o.x += cos(a) * 60 * dt; o.y += sin(a) * 60 * dt; o.speed = 60; apart(s, o, x0, y0, o.z); }
  }
  /* On a night when he follows somebody: a man who has come to look, alone and in the dark, does not run at the first thing he makes out. He stands, calls, and only then goes. o.hail: until when he stands there. */
  function hails(s, o, p) {
    if (!WW.wary || !WW.wary.stalks(s) || p.form !== 'wolf' || o.d < N.hail[0] || o.up || o.hurt > 0) return false; if (o.hail > s.time) return true; if (s.time - (o.hail || -1e3) < N.hail[2]) return false;
    o.hail = s.time + N.hail[1]; talk(s, o, W.hail, 1); emit(s, 'hail', { x: o.x, y: o.y, z: 70, id: o.id }); return true;
  }
  const wary = (s, o) => { o.mode = 'wary'; o.t = 0; o.path = null; o.speed = 0; };
  function shout(s, o, p) { talk(s, o, s.watch.cut ? W.cut : p.z > 60 && !loft ? (watch(s).on === 'wall' ? W.wall : W.up) : W.got, 1); noise(s, o.x, o.y, 620, 'shout', o.id); }
  function home(s, o) { o.mode = 'back'; o.path = o.spot = null; o.t = 0; o.gaze = 0; if (!o.post) o.to = corner(s, o); }
  function back(s, o, dt) {
    if (o.aware > 30 && o.last) { wary(s, o); return; } const n = geo.world.streets.nodes[o.to], t = o.post || (n ? [n.x + cos(o.id) * 40, n.y + sin(o.id) * 40] : [o.x, o.y]);
    if (way(s, o, t[0], t[1], K.walk, dt, 34) === false && (o.t < 90 || o.ward)) return; o.mode = o.post ? 'post' : 'patrol'; if (o.post && hypot(o.post[0] - o.x, o.post[1] - o.y) > 80) o.t = 0, (o.mode = 'back');
  }

  // ---- Looking for you ----------------------------------------------------------
  /* First to where you were last seen, a little further the way you were going. Then each man his own places round about. */
  function begin(s, o, hurry) {
    const l = o.last, U = upstairs(l), k = !U && hypot(l.vx, l.vy) > 100 ? 0.45 : 0; if (!hot(o) && o.mode !== 'search') s.watch.at++; o.mode = 'search'; o.t = 0; o.path = null; o.pause = 0; o.hurry = hurry; o.been = []; o.gaze = 0; let x = l.x + l.vx * k, y = l.y + l.vy * k;
    let n = 0; for (const q of seek) if (q !== o && q.spot && q.spot.k === 'last' && hypot(q.spot.x - x, q.spot.y - y) < 150) n++; if (n && !U) { x += cos(o.id * 2.4) * 110; y += sin(o.id * 2.4) * 110; } o.spot = n > 1 ? null : { k: 'last', x, y, z: tall(U) || 0, a: atan2(l.vy, l.vx) };
  }
  function choose(s, o) {
    const l = o.last, w = geo.world, x = l.x + l.vx * 0.8, y = l.y + l.vy * 0.8, high = roof(l); let best = null, bv = 1e9;
    const offer = (k, px, py, a, plus, z) => {
      const e = hypot(px - x, py - y); if (e > 760) return; for (const b of o.been) if (hypot(b[0] - px, b[1] - py) < 120) return; let v = e + hypot(px - o.x, py - o.y) * 0.5 + WW.rnd(s) * 260 + plus;
      for (const q of seek) if (q !== o && hypot(q.x - o.x, q.y - o.y) < 900) { if (q.spot && hypot(q.spot.x - px, q.spot.y - py) < 190) v += 600; if (q.been) for (const b of q.been) if (hypot(b[0] - px, b[1] - py) < 120) v += 260; } if (v < bv) { bv = v; best = { k, x: px, y: py, z: z || 0, a }; }
    };
    for (const h of w.hides) if (h.kind !== 'crown' && abs(h.x - x) < 760 && abs(h.y - y) < 760) offer('hay', h.x, h.y, 0, -60); for (const h of w.stalls || []) if (abs(h.x - x) < 500 && abs(h.y - y) < 500) offer('stall', h.x, h.y - 52, PI / 2, 60);
    for (const h of w.houses || []) if (abs(h.x - x) < 520 && abs(h.y - y) < 520) offer('roof', h.door[0] + h.out[0] * 46, h.door[1] + h.out[1] * 46, atan2(-h.out[1], -h.out[0]), high ? -240 : 120);
    for (const q of w.rooms || []) for (const d of q.doors) if (d.open && !d.window && abs(d.x - x) < 520 && abs(d.y - y) < 520) offer('room', d.x - cos(d.a) * 40, d.y - sin(d.a) * 40, d.a + PI, high ? 120 : geo.room(l.x, l.y, l.z) === q || q.floor < 30 && hypot(d.x - x, d.y - y) < 200 ? -320 : q.floor < 30 ? -60 : 0, q.floor); // a pace in at the door, from where he sees all of it. Also upstairs, but there only first when he was in it
    for (const e of w.streets.edges) { const a = w.streets.nodes[e.a], b = w.streets.nodes[e.b]; for (let k = 0; k < 1; k += 0.34) { const px = a.x + (b.x - a.x) * k, py = a.y + (b.y - a.y) * k; if (abs(px - x) < 760 && abs(py - y) < 760) offer('alley', px, py, null, -40); } } return best;
  }
  function search(s, o, dt, p) {
    if (o.aware <= 0) { const w = watch(s); w.gave = 1; home(s, o); talk(s, o, W.quit); emit(s, 'giveup', { x: o.x, y: o.y, z: 80, id: o.id }); return; }
    if (o.t > 1 && (s.frame + o.id) % 60 < dt * 60) meet(s, o); if (!o.spot) { o.spot = choose(s, o); o.path = null; if (!o.spot) { o.speed = 0; o.heading = wrap(o.heading + sin(o.t * 1.6) * 1.5 * dt); return; } } const g = o.spot;
    if (o.pause > 0) {
      o.pause -= dt; o.speed = 0; if (g.k === 'roof' || g.k === 'room' || o.gaze) face(o, g.a + sin(o.t * 1.7) * (g.k === 'room' ? 1.1 : 0.5), 5 * dt); else o.heading = wrap(o.heading + sin(o.t * 2.1) * 2.4 * dt); if (o.pause > 0) return;
      if (g.k === 'hay' || g.k === 'last') for (const h of geo.world.hides) if (h.kind !== 'crown' && hypot(h.x - g.x, h.y - g.y) < 90) { emit(s, 'poke', { x: h.x, y: h.y, z: 30, id: o.id }); for (const l of [s.people, s.guards]) for (const q of l) if (q.stash && !q.found && q.mode === 'dead' && hypot(q.x - h.x, q.y - h.y) < h.r + 20) { q.found = 1; WW.foundDead(s, q, o); report(s, o, q); q.stash = q.sunk = 0; return; } if (p.hidden && hypot(p.x - h.x, p.y - h.y) < h.r + 20) { o.found = s.time + 4; o.aware = 100; mark(o, p.x, p.y, p.z, 0, 0, s.time); talk(s, o, W.found, 1); return; } }
      o.been.push([g.x, g.y]); if (o.been.length > 6) o.been.shift(); o.spot = null; o.gaze = 0; return;
    }
    const r = way(s, o, g.x, g.y, o.hurry ? K.run * (WW.wary && WW.wary.stalks(s) ? N.nears : 0.92) : o.aware > 40 ? K.run * N.hurry : K.walk * 1.5, dt, g.k === 'hay' ? 78 : g.k === 'room' ? 16 : 34, g.z > 30 ? g.z : undefined); if (r === false) return; if (r === null && g.k !== 'last') { o.been.push([g.x, g.y]); o.spot = null; return; }
    o.hurry = 0; o.pause = (g.k === 'hay' ? 1.3 : g.k === 'room' ? 1.8 : 1.0) + WW.rnd(s) * 0.9; o.gaze = g.k === 'roof' || (g.k === 'last' && roof(o.last)) ? 1 : 0; if (o.gaze) { if (g.k === 'last') g.a = atan2(o.last.y - o.y, o.last.x - o.x); emit(s, 'lookup', { x: o.x, y: o.y, z: 80, id: o.id }); }
    if (o.d < 1000) talk(s, o, g.k === 'last' ? (roof(o.last) ? W.lostUp : W.lost) : W[g.k]);
  }
  /* Two who meet in the dark tell each other what they saw. */
  function meet(s, o) { for (const q of seek) { if (q === o || hypot(q.x - o.x, q.y - o.y) > 190) continue; const a = tell(o, q), b = !a && tell(q, o); if (!a && !b) continue; if (s.time > s.watch.talk && o.d < 1000) { talk(s, a ? o : q, W.ask, 1); s.watch.answer = { id: (a ? q : o).id, k: roof(o.last) ? 'yesUp' : 'yes', t: s.time + 1.3 }; } const n = a ? o : q; n.spot = null; n.path = null; return; } }

  // ---- Hunting and fighting -----------------------------------------------------
  function chase(s, o, dt, p, v) {
    const w = s.watch, B = KIND[o.kind], d = o.d, l = o.last, dz = p.z - o.z, up = dz > 60 && !loft, U = upstairs(l); o.aware = 100;
    if (v) { if (o.lostT > 0.7 && o.t > 1) talk(s, o, w.cut ? W.cut : p.z > 60 && !loft ? (w.on === 'wall' ? W.wall : W.up) : W.got); o.lostT = 0; w.x = p.x; w.y = p.y; w.z = p.z; } else { o.lostT = (o.lostT || 0) + dt; if (o.lostT > (o.up ? 6 : N.lose) || (o.lostT > 0.9 && hypot(l.x - o.x, l.y - o.y) < 60 && (!U || abs(l.z - o.z) < 60))) { lose(s, o, p); return; } }
    if (o.up) { onWall(s, o, dt, p, v); return; }
    if (v && up && (w.on === 'wall' || w.on === 'tower') && (s.frame + o.id) % 30 < dt * 60 && o.kind !== 'bow' && climbers(s) < 2) { const S = findStairs(); let b = -1, bd = 1500; S.forEach((q, i) => { const e = hypot(q.wall[0] - p.x, q.wall[1] - p.y) + hypot(q.foot[0] - o.x, q.foot[1] - o.y) * 0.6; if (e < bd && geo.sees(q.wall[0], q.wall[1], q.z + 40, p.x, p.y, p.z + 40)) { bd = e; b = i; } }); if (b >= 0) { o.up = { n: b, i: 0, down: 0, t: 0 }; o.path = null; talk(s, o, W.stair, 2); emit(s, 'stairs', { x: o.x, y: o.y, z: 70, id: o.id }); return; } }
    if (o.fetch) { fetching(s, o, dt, p); return; }
    if (!v && o.lostT > 0.3) for (const q of pack) if (q.see > 0 && q !== o && hypot(q.x - o.x, q.y - o.y) < 520) { tell(o, q); o.lostT = 0.3; if (up || w.cut) { above(s, o, dt, p, d, w, 1); return; } break; } // somebody who sees you calls out where you are
    if (!v && (l.z - o.z > 60 && !U || w.cut) && hypot(l.x - o.x, l.y - o.y) < 420) { above(s, o, dt, p, d, w, 1); return; } // under the eaves he sees nothing: he steps back
    if (!v) { if (w.foot && d < 420 && hypot(l.x - p.x, l.y - p.y) < 60) near(s, o, p, w, dt); else if (U) way(s, o, l.x, l.y, K.run, dt, 40, tall(U)); else way(s, o, l.x + l.vx * 0.4, l.y + l.vy * 0.4, K.run, dt, 40); return; }
    if (o.kind === 'bow') { bowman(s, o, dt, p, d, up, w); return; }
    const by = d < B.reach + p.r - 4 && abs(dz) < B.up && geo.sees(o.x, o.y, o.z + 50, p.x, p.y, p.z + 30); // near enough to strike, whatever the map says about the ground you stand on
    if (o.dive > 0) { o.dive -= dt; o.act = 'circle'; strafe(s, o, o.x + cos(o.diveA) * 90, o.y + sin(o.diveA) * 90, K.run * 0.9, dt, p); return; } // out of the way of a man who comes flying
    if (!by && (up || w.cut)) { above(s, o, dt, p, d, w); return; }
    if (d < 300 && brace(s, o, dt, p, d, up)) return;
    const far = d > 300 || !geo.walkable(o.x, o.y, p.x, p.y, o.z, tall(loft)) && !open(s, o, p); if (far) o.farT = s.time + 0.25; // and he does not change his mind at every step
    if (!by && (far || o.farT > s.time)) { const q = near(s, o, p, w, dt); if (q === null) o.noway = s.time + 1.2; if (q !== false && !o.press && d > 90) { o.act = 'circle'; face(o, atan2(p.y - o.y, p.x - o.x), 6 * dt); } if (d > 110 || !w.foot) return; }
    if (o.press > 0) press(s, o, dt, p, w, d, B, by); else if (o.cover) cover(s, o, dt, p, d, w, B, by); else circle(s, o, dt, p, w, d);
  }
  const climbers = (s) => { let n = 0; for (const o of s.guards) if (o.up && o.hp > 0) n++; return n; };
  const raise = (o, secs) => { if (!(o.block > 0)) o.set = 0; o.block = max(o.block || 0, secs); };

  // ---- Turns --------------------------------------------------------------------
  /* Who presses you now. A turn ends with a blow, a miss, a parry or a stagger, or when it has lasted too long; then somebody else gets it. */
  function hand(s, o) { const w = s.watch; if (!(o.press > 0)) return; o.press = 0; o.had = s.time; o.plan = o.twice = 0; w.next = max(w.next, s.time + min(1, (w.busy > s.time ? 0.05 : N.next[s.player.might]) * slow(s, w, o))); }
  const able = (s, o, p) => o.mode === 'chase' && o.kind !== 'bow' && !o.up && !o.fetch && !(o.stagger > 0) && !(o.dive > 0) && !(o.noway > s.time) && o.d < 440 && o.see > 0 && abs(p.z - o.z) < KIND[o.kind].up;
  function turns(s, w, p) {
    let n = 0, far = null; const l = most(s);
    for (const o of pack) { if (!(o.press > 0)) continue; o.press = max(o.press - DT, 1e-6); if (o.mode === 'chase' && (o.press < 1e-5 || !able(s, o, p))) { hand(s, o); continue; } n++; if (o.mode === 'chase' && (!far || o.d > far.d)) far = o; }
    for (const f of s.fx) if (f.k === 'kill' && f.who === 'guard') w.fear++; else if (f.k === 'hit' && f.who === 'guard' || f.k === 'clang' || f.k === 'grabbed') { w.busy = s.time + 0.7; w.next = min(w.next, s.time + 0.05); }
    if (s.time < w.next || w.cut) return; let b = null, bv = 1e9;
    for (const o of pack) { if (o.press > 0 || !able(s, o, p) || o.kind === 'lantern' && w.men > 1 && o.d > 90) continue; const off = abs(wrap(o.at - p.heading)), v = o.d + o.rest * 90 + max(0, 2.2 - (s.time - (o.had === undefined ? -9 : o.had))) * 110 + (o.kind === 'lantern' ? 120 : o.kind === 'captain' && w.men > 3 ? 250 : 0) + (off > 1.9 ? 50 : 0) + (o.block > 0 ? 60 : 0) + (o.hurt > 0 ? 200 : 0); if (v < bv) { bv = v; b = o; } }
    if (!b) return; if (n >= l) { if (!far || b.d > 100 || far.d < b.d + 110) return; hand(s, far); } // you went for one who was only waiting: he has to deal with you
    b.press = N.turn; b.plan = WW.rnd(s) < KIND[b.kind].guard ? 1 : 0; { const r = w.busy > s.time ? N.busy : N.ready[p.might], k = min(2.4, r * slow(s, w, b)); b.rest = clamp(b.rest, k - r, k); } w.next = s.time + 0.12;
  }
  /* You turn on him and come close: he may cover himself, for a moment. It has to be seen before it stops anything. */
  function ward(s, o, p, d) { if (o.block > 0 || o.warded > s.time || d > 118 + p.r || abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) > 0.8) return; o.warded = s.time + 1.3 + WW.rnd(s) * 1.2; if (WW.rnd(s) < KIND[o.kind].guard) raise(o, 0.7 + WW.rnd(s) * 0.5); }
  /* It is his turn: weapon levelled he steps in, often with his guard up first, lowers it, and strikes. */
  function press(s, o, dt, p, w, d, B, by) {
    o.act = 'ready'; if (o.plan && d < B.reach + p.r + 34) { o.plan = 0; const t = 0.5 + WW.rnd(s) * 0.45; raise(o, t); o.rest = max(o.rest, t); }
    if (by && o.rest <= 0 && w.blows < most(s) && s.time >= w.gap) { start(s, o, o.kind === 'captain' || o.kind === 'lantern' ? 'cut' : 'stab'); return; }
    let a = atan2(o.y - p.y, o.x - p.x), push = 0; for (const q of pack) if (q !== o && q.press > 0) { const e = wrap(a - q.at); if (abs(e) < 1.1) push += (sign(e) || 1) * (1.1 - abs(e)); }
    a += clamp(push, -0.8, 0.8); const k = o.block > 0 ? B.reach + p.r - 14 : o.rest > 0.45 ? 88 + p.r : B.reach * 0.72 + (p.r - 17); strafe(s, o, p.x + cos(a) * k, p.y + sin(a) * k, o.block > 0 ? K.walk * 1.2 : d > 105 + p.r ? K.run : K.walk * 2.6, dt, p, o.block > 0 ? 3 : 9);
  }
  const turn = (s, o) => { if (s.time > (o.flip || 0)) { o.way = -o.way; o.flip = s.time + 1.7; } };
  /* Not his turn: he goes round you at one of two distances, away from the others, and gives ground when you come at him. */
  function circle(s, o, dt, p, w, d) {
    o.act = 'circle'; const a = atan2(o.y - p.y, o.x - p.x), c = cos(a), n = sin(a), rush = p.vx * c + p.vy * n; if (!o.way) o.way = o.id % 2 ? 1 : -1;
    if (rush > 170 && d < 215 && !(o.shy > 0) && !(o.back > 0)) o.back = 0.45; o.shy = max(0, (o.shy || 0) - dt);
    if (o.back > 0) { o.back -= dt; if (o.back <= 0) o.shy = 0.9; if (!strafe(s, o, o.x + c * 90, o.y + n * 90, K.run * 0.72, dt, p)) o.back = 0; return; }
    ward(s, o, p, d);
    if (!(o.turnAt > s.time)) { o.turnAt = s.time + 1.8 + WW.rnd(s) * 2.6; if (WW.rnd(s) < 0.45) turn(s, o); let m = null, md = 9; for (const q of pack) if (q !== o && !(q.press > 0) && q.d < 420 && q.ring !== undefined) { const e = abs(wrap(q.at - a)); if (e < md) { md = e; m = q; } } o.ring = m && md < 1.2 ? 1 - m.ring : o.id % 2; }
    let push = 0; for (const q of pack) { if (q === o || q.d > 420) continue; const e = wrap(a - q.at), r = q.press > 0 ? 0.6 : abs(q.d - d) < 50 ? 0.9 : 0.35; if (abs(e) < r) { push += (sign(e) || 1) * (r - abs(e)); if (abs(e) < 0.5 && sign(e) !== o.way && abs(q.d - d) < 50) turn(s, o); } } // somebody in his way: he turns round
    if (o.kind === 'captain' && w.men > 3) o.ring = 1; const R = N.rings[o.ring || 0] + p.r - 17; let x, y; const S = N.rings[1 - (o.ring || 0)] + p.r - 17, to = (i) => { const k = i > 3 ? 280 : i % 2 ? S : R, b = a + clamp(push, -0.8, 0.8) + (i > 3 ? 0 : i > 1 ? -0.28 : 0.28) * o.way; x = p.x + cos(b) * k; y = p.y + sin(b) * k; if (geo.free(x, y, loft && loft.r) && geo.walkable(o.x, o.y, x, y, o.z, tall(loft))) return true; x = undefined; return false; };
    if (!(o.pickT > s.time)) o.pick = 0; if (o.pick < 5 && !to(o.pick)) { o.pickT = s.time + 0.6; for (o.pick = 0; o.pick < 5 && !to(o.pick); o.pick++); if (o.pick > 1 && o.pick < 4) { const was = o.way; turn(s, o); if (o.way !== was) o.pick -= 2; } } // what he has chosen he keeps to for a moment
    if (x === undefined) { turn(s, o); if (w.foot && d > 150) { above(s, o, dt, p, d, w); o.act = 'circle'; return; } x = d < 120 + p.r ? o.x + c * 60 : o.x; y = d < 120 + p.r ? o.y + n * 60 : o.y; }
    const e = hypot(x - o.x, y - o.y); if (e < 14) turn(s, o); if (!strafe(s, o, x, y, e > 110 || abs(d - R) > 60 ? K.walk * 2.2 : K.walk * 1.15, dt, p) && o.speed > 10) turn(s, o);
  }
  /* A bill planted against you when you come straight at him: a sprint or a pounce ends on its point. He sees it in your first strides, long before you are at your fastest, and holds it for as long as you keep coming. */
  function brace(s, o, dt, p, d, up) {
    if (o.kind !== 'bill' || up || o.mode !== 'chase') return false; const c = o.x - p.x, n = o.y - p.y, v = hypot(p.vx, p.vy), at = v > 1 ? (c * p.vx + n * p.vy) / v : 0, off = v > 1 ? abs(c * p.vy - n * p.vx) / v : 99, leap = p.attack && p.attack.k === 'pounce' && !p.attack.hit;
    if ((p.ground && (p.sprint || 0) > 0.45 && at > (o.plant > 0 ? 30 : 150) || leap) && at > 30 && off < 46 && d < 470) o.plant = 0.35; else o.plant = max(0, (o.plant || 0) - dt); if (!(o.plant > 0)) return false;
    o.act = 'brace'; raise(o, 0.3); o.speed = 0; face(o, atan2(p.y - o.y, p.x - o.x), 4 * dt); return true;
  }
  /* A mate is on the ground: one man stands between you and him until he is up. And whoever sees a man thrown his way jumps aside. */
  function mates(s, w, p) {
    for (const o of pack) o.cover = 0;
    for (const m of fallen) { if (m.d > 300 || m.stagger < 0.2) continue; let b = null, bd = 260; for (const o of pack) { if (o.cover || o.press > 0 || !able(s, o, p)) continue; const e = hypot(o.x - m.x, o.y - m.y); if (e < bd) { bd = e; b = o; } } if (b) { b.cover = m.id; if (m.stagger > 1.4 && s.time > (w.coverT || 0)) { w.coverT = s.time + 5; talk(s, b, W.cover); } } }
    for (const f of s.fx) if (f.k === 'throw' && f.by === 'player') { const m = s.guards.find((o) => o.id === f.id) || s.people.find((o) => o.id === f.id); if (!m || !m.air) continue; const a = atan2(m.air.vy, m.air.vx), c = cos(a), n = sin(a); for (const o of pack) { const dx = o.x - m.x, dy = o.y - m.y, u = dx * c + dy * n, k = dy * c - dx * n; if (u < -60 || u > 420 || abs(k) > 150) continue; hand(s, o); if (u > 130 || abs(k) > 45) { o.dive = 0.5; o.diveA = a + (k < 0 ? -1.4 : 1.4); } } } // whoever is close and right in the line has no time for it
  }
  function cover(s, o, dt, p, d, w, B, by) {
    const m = fallen.find((q) => q.id === o.cover); if (!m) { circle(s, o, dt, p, w, d); return; } o.act = 'cover'; raise(o, 0.3); const e = m.d || 1, k = min(34, e * 0.5), x = m.x + ((p.x - m.x) / e) * k, y = m.y + ((p.y - m.y) / e) * k;
    strafe(s, o, x, y, K.run * 0.8, dt, p, 6); if (by && d < 80 + p.r && !(o.press > 0) && o.rest <= 0 && w.blows < most(s) && s.time >= w.gap) start(s, o, o.kind === 'bill' ? 'stab' : 'cut');
  }
  function lose(s, o, p) { o.lostT = 0; o.aware = 99; hand(s, o); emit(s, 'losing', { x: o.x, y: o.y, z: 70, id: o.id }); talk(s, o, roof(o.last) ? W.lostUp : W.lost); if (o.kind === 'captain' && pack.length + seek.length > 2) { talk(s, o, W.split, 2); emit(s, 'order', { x: o.x, y: o.y, z: 80, id: o.id, what: 'split' }); } begin(s, o, 1); o.aware = 99; if (o.up) { o.up.down = 1; o.up.i = o.z > 200 ? 3 : 1; } }
  /* You are up there, or out on the water, and they are not: each stands on his own side and throws, as long as a stone gets that far. */
  function above(s, o, dt, p, d, w, blind) {
    let n = 0; for (const q of pack) { if (q === o) break; n++; } const dz = p.z - o.z; if (!blind && o.rest <= 0 && d < N.stone && dz < N.top && w.blows < most(s) && s.time >= w.gap && p.state !== 'pull') { start(s, o, 'stone'); return; }
    if (!blind && w.cut && d > N.stone && !o.slot) { if (near(s, o, p, w, dt) === false) return; }
    if (!o.slot || o.slot[3] < s.time || (blind && !o.slot[4]) || hypot(o.slot[0] - o.last.x, o.slot[1] - o.last.y) > 560) { const l = o.last, a = atan2(o.y - l.y, o.x - l.x) + (n < 2 ? 0 : n % 2 ? 1.1 : -1.1) * ((n / 2) | 0) * (w.cut ? 0.4 : 1); let x = o.x, y = o.y, ok = 0; // a free place on his side from which he can see up there
      for (let k = 0; k < 9 && ok < 2; k++) for (let r = blind ? 300 : 210; r < 460; r += 50) { const b = a + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * (w.cut ? 0.2 : 0.42), q = l.x + cos(b) * r, u = l.y + sin(b) * r; if (!geo.free(q, u) || pack.some((m) => m !== o && m.slot && hypot(m.slot[0] - q, m.slot[1] - u) < 70)) continue; const c = geo.sees(q, u, (upstairs(o) ? geo.world.ground(q, u) : o.z) + 62, l.x, l.y, l.z + 54) ? 2 : 1; if (c > ok) { ok = c; x = q; y = u; } if (ok === 2) break; }
      o.slot = [x, y, a, s.time + 2.5, blind || 0]; }
    if (o.stuck > s.time || way(s, o, o.slot[0], o.slot[1], K.run, dt, 34) !== false) { o.speed = 0; o.act = 'circle'; face(o, atan2(o.last.y - o.y, o.last.x - o.x), 7 * dt); }
  }
  /* Stones are no use against you there, and nobody has a crossbow: one of them runs for it. */
  function crossbow(s, w, p) {
    w.idle = w.cut || p.z - pack[0].z > N.mid ? w.idle + DT : 0; if (w.idle < 4 || pack.length < 2 || pack.some((q) => q.kind === 'bow' || q.fetch)) return; const c = pack.filter((q) => q.kind === 'bill' || q.kind === 'lantern').pop(); if (!c) return; let b = null, bv = 1e9;
    for (const n of geo.world.streets.nodes) { const e = hypot(n.x - c.x, n.y - c.y), far = hypot(n.x - p.x, n.y - p.y); if (town(n) && far > 620 && e > 480 && e < bv) { bv = e; b = n; } } if (!b) return; w.idle = 0; c.fetch = [b.x, b.y, s.time + 14, s.time + 4]; c.path = null; talk(s, c, W.fetch, 2); emit(s, 'fetch', { x: c.x, y: c.y, z: 70, id: c.id });
  }
  function fetching(s, o, dt, p) {
    o.lostT = 0; const r = way(s, o, o.fetch[0], o.fetch[1], K.run, dt, 40); if (r) o.speed = 0; if (r ? s.time < o.fetch[3] : r === false && s.time < o.fetch[2]) return; const k = o.hp / o.max; o.fetch = null; o.kind = 'bow'; o.max = K.hp * KIND.bow.hp; o.hp = o.max * k; o.wear = o.block = 0; o.slot = null; o.rest = 0.6; if (!o.last || o.last.t < s.time - 1) for (const q of pack) if (q !== o && tell(o, q)) break; talk(s, o, W.bow, 1);
  }
  function bowman(s, o, dt, p, d, up, w) {
    const free = (c, n) => { for (const q of s.guards) if (q !== o && q.hp > 0 && q.d < d) { const u = (q.x - o.x) * c + (q.y - o.y) * n, k = abs((q.y - o.y) * c - (q.x - o.x) * n); if (u > 0 && k < 26) return false; } return true; };
    if (hypot(d, p.z - o.z) < N.shot && (d > 120 || up || w.cut) && o.rest <= 0 && w.blows < most(s) && s.time >= w.gap && (up || free(cos(o.heading), sin(o.heading)))) { start(s, o, 'shot'); return; }
    if (d < 70 + p.r - 17 && o.rest <= 0.9 && w.blows < most(s) && !up) { start(s, o, 'butt'); return; } const a = atan2(o.y - p.y, o.x - p.x); o.act = 'circle';
    if (up && d < N.shot - 60) { o.speed = 0; face(o, a + PI, 6 * dt); return; }
    if (d > 460) { if (near(s, o, p, w, dt) !== false) face(o, a + PI, 6 * dt); } else if (d < (o.give ? 250 : 210) && !up && !(o.shut > s.time)) { o.give = 1; if (!strafe(s, o, o.x + cos(a) * 80, o.y + sin(a) * 80, K.run * 0.6, dt, p)) o.shut = s.time + 0.7; } else { o.give = 0; if (!o.way) o.way = o.id % 2 ? 1 : -1; if (!strafe(s, o, p.x + cos(a + 0.3 * o.way) * d, p.y + sin(a + 0.3 * o.way) * d, K.walk, dt, p)) o.way = -o.way; }
  }
  const FAR = { shot: 1, stone: 1 };
  /* The windup is the warning. o.full is how long it is in all, so the screen can show how much is left. From behind your back it takes longer. */
  function start(s, o, move, quick) {
    const B = KIND[o.kind], w = s.watch, p = s.player, back = move !== 'stone' && abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) > 1.9; let t = quick || (move === 'stone' ? 0.8 : move === 'butt' ? 0.5 : B.wind); if (back) t *= N.behind; t = max(t, N.quick);
    o.mode = 'attack'; o.move = move; o.full = o.wind = t; o.speed = 0; o.path = null; o.block = 0; o.plan = 0; w.blows++; w.gap = s.time + min(1.2, N.gap[p.might] * slow(s, w, o)); emit(s, 'windup', { id: o.id, x: o.x, y: o.y, z: 60, kind: o.kind, move, t: o.wind, behind: back });
  }
  function strike(s, o, dt, p) {
    const B = KIND[o.kind], far = FAR[o.move], a = wrap(atan2(p.y - o.y, p.x - o.x) - o.heading); o.speed = 0; if (o.wind > (far ? 0.12 : 0.18)) o.heading = wrap(o.heading + clamp(a, -5 * dt, 5 * dt));
    if (!far && o.wind < 0.16 && o.d > 46 + p.r - 17) { const x0 = o.x, y0 = o.y; o.x += cos(o.heading) * 230 * dt; o.y += sin(o.heading) * 230 * dt; apart(s, o, x0, y0, o.z); } o.wind -= dt; if (o.wind > 0) return; o.mode = 'chase'; o.wind = 0; emit(s, 'strike', { id: o.id, kind: o.kind, move: o.move, x: o.x, y: o.y, z: 55 });
    if (far) { o.rest = o.move === 'shot' ? B.rest + WW.rnd(s) * 0.8 + (s.watch.cut || p.z - o.z > 60 ? 1 : 0) : 2.6 + WW.rnd(s) * 2; loose(s, o, p, B); return; } o.rest = B.rest + WW.rnd(s) * 0.6;
    if (o.d < B.reach + p.r + 14 && abs(a) < 0.6 && abs(p.z - o.z) < B.up && WW.hurtPlayer(s, (o.move === 'butt' ? 8 : B.dmg) * (B.hard || N.hard)[p.might], o, { push: 150 })) { WW.trouble(s, 1); if (o.kind === 'captain' && o.press > 0 && !o.twice && WW.rnd(s) < 0.4) { o.rest = 0; o.twice = 1; start(s, o, 'cut'); return; } } else o.rest += 0.35; // a blow that misses leaves him open for longer
    if (!(o.press > 0)) o.press = 1e-6; hand(s, o);
  }
  /* A stone. The first one after you have moved always lands beside you: a warning. Up to 6 metres above him he hardly misses, at 10 he mostly does. Bolts carry further. */
  function loose(s, o, p, B) {
    const w = s.watch, stone = o.move === 'stone', dz = p.z - o.z, dzUp = dz > 60, v = stone ? 620 : 1150, g = stone ? 700 : 0, z0 = o.z + 60, k = stone ? 16 : 5, t = max(0.06, hypot(o.d, stone ? 0 : dz * 0.6) / v), wild = stone ? 0.06 + 0.74 * clamp((dz - N.low) / (N.mid - N.low), 0, 1) + 0.15 * clamp((dz - N.mid) / (N.top - N.mid), 0, 1) : 0.6 * clamp((dz - 320) / 260, 0, 1);
    const W1 = w.stone, warn = stone && (!W1 || s.time - W1[2] > 12 || hypot(p.x - W1[0], p.y - W1[1]) > 160), miss = WW.rnd(s) < wild || warn; if (stone) w.stone = [p.x, p.y, s.time];
    let x = p.x + (stone ? p.vx * t * 0.5 : 0) + (WW.rnd(s) - 0.5) * k, y = p.y + (stone ? p.vy * t * 0.5 : 0) + (WW.rnd(s) - 0.5) * k, z = p.z + (p.low > 0.5 || p.crouch > 0.5 ? 26 : dzUp ? 54 : 38); const to = atan2(y - o.y, x - o.x);
    if (miss) { let i = WW.rnd(s) < 0.5 ? 1 : -1; const e = p.r + 26 + WW.rnd(s) * 26, at = (j) => [x - sin(to) * e * j, y + cos(to) * e * j], near = (j) => { const [q, u] = at(j); return geo.floorAt(q, u, p.z + 20) > p.z - 50; }; if (!near(i) && near(-i)) i = -i; [x, y] = at(i); if (stone) z = p.z + 6; }
    const a = stone || miss ? atan2(y - o.y, x - o.x) : o.heading;
    s.bolts.push({ x: o.x + cos(a) * 20, y: o.y + sin(a) * 20, z: z0, vx: cos(a) * v, vy: sin(a) * v, vz: (z - z0) / t + g * t * 0.5, g, dmg: stone ? 7 : B.dmg * B.hard[p.might], t: 1.6, kind: o.move, name: stone ? 'a stone' : 'crossbow' }); emit(s, stone ? 'throw' : 'shoot', { x: o.x, y: o.y, z: z0, id: o.id, warn });
  }
  function flying(s, p) {
    if (!s.bolts) s.bolts = []; if (!s.bolts.length) return;
    for (const b of s.bolts) { b.t -= DT; b.vz -= (b.g || 0) * DT; const x = b.x + b.vx * DT, y = b.y + b.vy * DT, z = b.z + b.vz * DT; if (hypot(p.x - x, p.y - y) < p.r + 6 && z > p.z && z < p.z + p.tall) { WW.hurtPlayer(s, b.dmg || 14, b, { push: b.g ? 60 : 110, light: !!b.g }); b.t = 0; } else if (geo.ray(b.x, b.y, b.z, x, y, z) < 1) { emit(s, 'thud', { x, y, z }); b.t = 0; } b.x = x; b.y = y; b.z = z; } s.bolts = s.bolts.filter((b) => b.t > 0);
  }
  /* A captain points, and two go in together, or they all go round. */
  function orders(s, w) {
    if (!w.order) w.order = s.time + 2.5; if (s.time < w.order) return; const p = s.player, c = pack.find((o) => o.kind === 'captain' && o.mode === 'chase' && !(o.press > 0) && !(o.block > 0) && o.d < 500); w.order = s.time + (c ? 5 + WW.rnd(s) * 2 : 1); if (!c || pack.length < 3) return;
    const now = WW.rnd(s) < 0.6 && (p.z < 60 || loft) && !w.cut; talk(s, c, now ? W.now : W.round, 2); c.point = 0.9; emit(s, 'order', { x: c.x, y: c.y, z: 80, id: c.id, what: now ? 'now' : 'round' });
    if (now) { let n = pack.filter((o) => o.press > 0).length; for (const o of pack) if (o !== c && able(s, o, p) && (o.press > 0 || n < most(s))) { if (!(o.press > 0)) { o.press = N.turn; n++; } o.plan = 0; o.rest = min(o.rest, 0.25); } w.gap = 0; } else for (const o of pack) o.way = o.id % 2 ? 1 : -1;
  }

  // ---- The bell -----------------------------------------------------------------
  /* Enough trouble and somebody rings for help: every few seconds it calls three more men to where you were last reported. It dies down again. */
  function alarm(s, w, p) {
    if (w.alarm <= 0) { if (w.trouble < N.trouble || !pack.length) return; const c = pack.find((o) => !(o.stagger > 0)), S = geo.world.spots, b = [S.church, S.gate, S.north, S.keep].filter(Boolean).sort((a, q) => hypot(a.x - p.x, a.y - p.y) - hypot(q.x - p.x, q.y - p.y))[0]; if (!c || !b) return; w.alarm = N.alarm; w.waves = N.waves; w.wave = 5; talk(s, c, W.alarm, 2); emit(s, 'alarm', { x: b.x, y: b.y, z: 500 }); return; }
    w.alarm -= DT; if (pack.length) w.alarm = max(w.alarm, w.waves > 0 ? 16 : 6); w.wave -= DT; if (w.wave <= 0 && w.waves > 0 && w.x) { w.wave = N.wave; w.waves--; help(s, w); }
    if (w.alarm <= 0) { w.alarm = 0; w.trouble = 12; emit(s, 'quiet', { x: p.x, y: p.y, z: 60 }); }
  }
  /* The bell makes nobody. It calls the nearest men who are still alive and have nothing better to do, and they come on foot. When there is nobody left, nobody comes. */
  function help(s, w) {
    if (places(s) <= 0) { w.waves++; return; } // enough of them are there: the call is kept for later
    const l = send(s, w.x, w.y, w.z, 3, N.bell); if (l.length) { emit(s, 'help', { x: l[0].x, y: l[0].y, z: 60, n: l.length }); return; } const o = pack.find((q) => !(q.stagger > 0)); if (o) talk(s, o, W.alone, 1);
  }
  /* One more man for the night, by his number: what he is comes from it, as for all the others. He stands nowhere yet. */
  WW.recruit = (s, i) => Object.assign(recruit(s, kindOf(i, s.player.might), 0, 0, 0), { to: (WW.rnd(s) * 42) | 0 });
  WW.GN = N; WW.mod.guards = { init, step };
})(typeof globalThis !== 'undefined' ? globalThis : window);
