/* The last quiet evening: Tom comes home from the fields, brings the goat back, sees the sum and the small horse, and they eat. The player walks through it himself.
 * This is the part `evening` of story.js. start(s, {from, without, seen}) puts everybody where they are, play(s, inp) moves it on, person(s, o, dt) moves one of its people, and crowd.js calls the last two in every step in the place of the talks of an ordinary day:
 * the town goes on living meanwhile, only the village belongs to these few. Everything it remembers is in s.evening, plain data:
 * `t` seconds since the late light began, `step` the one that began last, `seen` those that are over, `without` those that are left out, `still` for how long he has touched no key, `idle` for how long nothing new has happened, `nudge` from when on somebody may remind him, `calm` until when nobody begins to speak, because a talk is just over, `came` how far Kester is who looks for him, `later` what somebody will say in a moment,
 * `goat` out, with him, comes by herself, home; `sum` 0 to come, 1 begun, 2 over, and `k` the line it goes on with; `stick` table, hand, hers, nail; `horse` and `hk` like sum and k; `seat` where he sits; `meal` how far the supper is; `bowls` how full the three are, `stool` how far Agnes has pulled hers out from under the table;
 * `use` whether E was down a step ago, `side` how far the two are who sit on the step, `hush` until when nobody greets him, `turn` until when Agnes looks at him before the sum, `led` whether he has brought the goat himself, `put` whether the stick has been laid down for him, `hang` how long it still waits for him, `said` which lines are used up, `ready` for how long supper could begin;
 * `soon` when the bell is due, `rang` when it rang, `lit` for how long the light has been there, `over` 1 when it has ended, and that is what done(s) tells; and for whoever draws and sounds it, all from 0 to 1: `dusk`, `glare` the hard light through the door, `hooves`. */
(function (root) {
  const WW = (root.WW = root.WW || {}), geo = WW.geo, { clamp, lerp, wrap } = WW.m, DT = WW.DT, { hypot, atan2, cos, sin, abs, min, max, sign, PI } = Math, { emit } = WW.sim, crowd = WW.mod.crowd, kit = crowd.kit, { K, go, slip, face, tell, jam, yields } = kit;
  const STEPS = ['home', 'goat', 'sum', 'horse', 'bowls', 'bell', 'light'], A = WW.names.STORY.agnes.id, W = WW.names.STORY.wat.id, DUSK = [0, 0.1, 0.25, 0.35, 0.65, 0.85, 0.95]; // how late it is at least when it begins at that step
  /* way: how far up the street he starts. greet: how near he passes for a word, fence: from where the woman at the fence calls him, trail: so near the goat has to be to be with him, gap: seconds between two who greet. idle: after so many seconds without a key it goes on by itself, lost: so long without anything new and Kester comes to look for him; about: so long at home, and it goes on; nudge: so long, and somebody says what is still to do, and again after `again`.
   * reach: how near he has to be to do something, leave: so far away a talk breaks off, and after `wall` seconds with a wall between them. sit: seconds to sit down. hush, whistle: seconds between two things he hears on the step, or from it. hang: how long the stick waits for him. call: how long after the last thing she calls.
   * fill: seconds for a bowl, eat: between two things they say at the table, wait: until they call him once more, alone: how long the two eat without him. dark: seconds until it is dusk. light: how long the light stands in the door. */
  const T = { way: 1750, greet: 185, fence: 440, trail: 260, gap: 3.2, idle: 40, lost: 150, about: 110, nudge: 25, again: 45, calm: 2, reach: 62, leave: 170, wall: 0.5, sit: 0.55, hush: [11, 19], whistle: [16, 32], hang: 28, call: 3, fill: 2.7, eat: [4, 7], wait: 30, alone: 18, dark: 260, light: 5.5 };

  // ==== Every word of it ============================================================
  /* Bubbles are said over somebody's head, talks stand at the bottom of the screen: 'Name: line', or only the line, then it is the one he has asked. Whatever is in a list is said in this order. */
  const WORDS = {
    greet: {
      first: ['Evening, Tom.', 'Tom.', 'Evening. Is it still wet up there?', 'Done for today, Tom?', 'There’s Tom. Evening.'],
      round: ['Osbert’s been. He did yours last.', 'One over. Same as next door.', 'I put a stool out for Osbert. He stood.', 'Osbert asked if the brown hen was laying.', 'The notches on ours are touching now.', 'His man asked for water. I gave him some.', 'Agnes took your stick in. I saw her.', 'A notch for the oven, and we never baked.', 'We weren’t ready when they knocked.', 'Osbert held our stick up to the light first.'],
      goat: ['Was she at the fence again?', 'Our goat won’t follow like that.', 'What did she get this time?', 'I heard Kester calling her.', 'I’ll stand over here. She butts.', 'Is she still giving? Ours has stopped.'],
      later: ['Go in, Tom. It’s getting cold.', 'I’ll just finish this.', 'Good night, then.'],
    },
    neighbour: {
      near: ['Your goat’s here, Tom. Let her finish that.', 'She’s got her neck right through, look.'], taken: ['Go slowly. Her horn’s still under the rail.', 'Now she’ll come. She can’t reach any more.'],
      talk: [
        ['I was going to bring her down to you. Then Osbert came.', 'He stood where you are, and she ate right beside him.', 'It’s only the outer leaves. I’d have cut those off.'],
        ['Tom: Has she broken anything?', 'Only that stake, and it was loose before.', 'I’ve trodden it in again. It holds.'],
      ],
    },
    wat: {
      meet: ['Father. Wait, don’t look yet.', 'You’ve got mud up to your knees.', 'There’s wood all down my shirt.'], goat: ['The goat’s out. She’s up the street, eating.', 'I called the goat from the well. She looked.'], goathome: ['Burr! You’re still chewing.', 'She had the loop off by herself. I saw her.'],
      comes: ['Mother said I could come up as far as you.', 'You can see our smoke from here.'], goes: ['I’ll go ahead. I left the knife on the step.'], later: ['It’s nearly round now.', 'There’s a bit I have to do again.'], road: ['I ran as far as the well.', 'The step’s still warm.'],
      cut: ['When he’s done, he can stand on the'], // and the bell rings
      show: ['Kester: You can hold him. Round the middle, not by the legs.', 'Kester: Three are done. This one’s still too thick.', 'Tom: Which way does the grain run?', 'Kester: Down, the same as the leg. I looked before I cut.', 'Kester: He can stand already, if he leans on a stone.'],
      sit: [
        ['Kester: The dip’s on my side.', 'Tom: We can change over.', 'Kester: No. You always sit there.'],
        ['Kester: Is the ditch done?', 'Tom: As far as the willow.', 'Kester: So there’s still the long bit.'],
        ['Kester: When he lifts this foot, where does it go?', 'Tom: Back. Like the goat’s.', 'Kester: I’ll have a look at Burr’s, then.'],
        ['Kester: Mother talks to herself when she counts.', 'Kester: She doesn’t know it’s out loud.'],
        ['Tom: Turn the knife round.', 'Kester: Then I can’t see where it’s going.', 'Tom: Turn the horse as well.'],
        ['Kester: If I shut this eye, that roof moves over.', 'Kester: And back. And over.'],
        ['Kester: The goat’s got no top teeth. Only a hard bit.', 'Kester: I had my finger in. She just sucked it.'],
        ['Kester: Wait. I’ve got a splinter.', 'Kester: No. It’s out.'],
        ['Kester: My leg’s gone to sleep.', 'Kester: You can stay there. It’s only prickly now.'],
        ['Kester: That’s the lid rattling. She can’t hear it.', 'Kester: I tell her when it gets loud.'],
      ],
      whistle: [['Tom: And then?', 'Kester: That’s as far as I’ve got.'], ['Kester: My lips have gone dry. It’s only air now.'], ['Kester: Mother can hear it, if I do it by her good ear.']],
      more: [
        ['Kester: I’m still on the same leg. It’s one of the back ones.', 'Kester: You can hold him again, if your hands are dry.'],
        ['Kester: Mother did the sum, and I did it on my fingers.', 'Kester: I had three fingers left over.'],
        ['Kester: There’s room here. I can put the wood on the ground.'],
      ],
    },
    agnes: {
      count: ['One, two, three, four. The rent.', 'And two, the oven. Six.', 'The mill makes seven.', 'And there’s still one here.', 'No. From the other end.', 'One, the mill. Two, three, the oven.', 'Four, five, six, seven. There’s the rent.', 'Now there’s one over at this end.'],
      turn: ['There you are. The light’s better this side.', 'Wait. I’ve got my thumb on it.', 'Tom. Come and look at this with me.'], back: ['We were at this one. Here.', 'Come round this side. We’d got this far.'],
      sum: ['Agnes: The rent, that’s these four. Then two for the oven.', 'Agnes: And one for the mill. That makes seven.', 'Agnes: Now look where my thumb is. Eight.', 'Tom: What have we got?', 'Agnes: The barley will do for the rent, and the eggs for the oven.', 'Agnes: There’s a penny in the crock for the mill. The last one.', 'Agnes: So we’ve got the seven. There’s nothing left for this one.', 'Agnes: It was never that many.'],
      put: ['Here, you take it. I’ll get the bowls down.', 'It goes on the nail there, by your father’s.'], hung: ['Good. Now I can wipe down here.', 'That string wants changing. Not now.'], self: ['I’ll put this up, out of the steam.', 'If I turn the old one, it fits.'], goat: ['The pen’s open. She’ll be up at that fence.'], later: ['Not long now.', 'Mind the steam.'],
      more: [
        ['Agnes: One turnip, cut in nine. One bit was black.', 'Agnes: So three for you, and three for Kester.'],
        ['Agnes: The turnip’s still hard. It wants a while yet.', 'Agnes: Go and sit on the step with Kester.'],
        ['Agnes: Kester’s got your small knife. I said he could.', 'Agnes: The other one’s on the chest, if you need it.'],
        ['Agnes: There’s warm water in the pan. You wash first.', 'Agnes: It’s black once Kester’s been in it.'],
      ],
    },
    /* Has nothing new happened for a while and he is at home, one of the two says what is missing. */
    miss: {
      stick: ['Hang that up, and then we’ll eat.', 'There’s a nail free, next to the old ones.'], goat: ['Bring the goat in first. Then we’ll eat.', 'The goat’s not in yet. She’ll come for you.'], horse: ['Kester’s got something to show you.', 'He’s out on the step, with his horse.'],
      burr: ['The goat’s still out. She won’t come for me.', 'I can see her from the corner. Only her ears.'], sum: ['Mother wants you to look at the stick.', 'She’s still at the table. She’s got the stick.'],
    },
    bowls: {
      call: ['The turnip’s soft. Come and sit down.', 'Kester, put the knife down. It’s ready.'], soft: ['The turnip’s soft.'], wait: ['Father. It’s on the table.', 'We haven’t started.'], fill: ['Three bits of turnip. Hold it straight, Kester.', 'Three for you. It’s thicker from the bottom.'], his: ['That’s your father’s. Leave it there, Kester.', 'It’ll keep. I filled it from the bottom.'], back: ['Yours is still warm.', 'Your bowl’s where you left it.'], again: ['There’s a ladle left for each. Kester, yours.'],
      goat: ['The goat’s in. She walked down by herself.'],
      eat: [
        ['Kester: Why is it hotter in the middle?', 'Agnes: Start at the edge.'],
        ['Kester: You’ve only got two bits, Mother.', 'Agnes: I had one at the pot.'],
        ['Kester: I’ve got your spoon, Father.', 'Tom: Eat with it.'],
        ['Agnes: What’s this stone doing on the table?', 'Kester: It’s for the horse. He leans on it.'],
        ['Kester: Mine’s nearly gone.', 'Agnes: Tip it up and drink the rest.'],
      ],
    },
  };

  // ==== Where everything is =========================================================
  /* Worked out once for a world, from what stands in his home and along the way there: [x, y, which way one looks]. null: there is no such home. */
  let forW = null, places = null;
  function where() {
    const w = geo.world; if (forW === w) return places; forW = w; places = null; const P = crowd.plan(), H = P.his, Q = w.spots.home, R = (w.rooms || []).find((q) => q.kind === 'home'); if (!H || !R || !P.folk || !P.round || !Q || !Q.pen) return null;
    const { at, thing } = kit.within(w, R), B = thing('table'), S = thing('bench'), O = thing('stool'), k = sign(thing('hearth')[0]), v = sign(B[1]), to = (u, y, a) => [...at(u, y), wrap(R.a + a)], [sx, sy, sa] = H.step, put = (q) => [q.x, q.y, q.a], [wat, tom, agnes] = Q.seats.map(put), over = ([x, y, a]) => [x - cos(a) * 25, y - sin(a) * 25, a], across = R.a + (k > 0 ? 0 : PI); // over the bench from behind
    const [gx, gy] = P.round.away, l = [[gx, gy], ...(geo.route(gx, gy, H.front[0], H.front[1], 5000) || [H.front])], len = [0]; for (let i = 1; i < l.length; i++) len.push(len[i - 1] + hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const L = len[len.length - 1];
    /* The point on his way that lies so far before his door. */
    const before = (m) => { m = clamp(L - m, 0, L); let i = 1; while (i < l.length - 1 && len[i] < m) i++; const t = (m - len[i - 1]) / (len[i] - len[i - 1] || 1), p = l[i - 1], q = l[i]; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t), atan2(q[1] - p[1], q[0] - p[0])]; };
    const fence = put(Q.fence);
    let near = 0; for (let m = 0, b = 1e9; m < T.way; m += 20) { const q = before(m), e = hypot(q[0] - fence[0], q[1] - fence[1]); if (e < b) { b = e; near = m; } } // how far before his door he passes the fence
    return (places = {
      home: R, front: H.front, before, away: L, draw: H.draw, pen: put(Q.pen), fence, by: put(Q.fence.beside), near, table: H.table, hearth: H.hearth, step: H.step, beside: [sx + sin(sa) * 27, sy - cos(sa) * 27, sa], // Agnes at the end of the table, Kester before the door, Tom beside him
      nail: put(Q.nail.under), peg: [Q.nail.x, Q.nail.y, across, Q.nail.z], stick: at(B[0] - k * (B[2] - 7), B[1] + v * 7), pot: at(B[0] - k * 2, B[1] + v * 6), top: 30,
      seats: { wat, tom, agnes }, over: { wat: over(wat), tom: over(tom) }, stool: [at(O[0], O[1]), agnes], round: to(S[0] - k * (S[2] + 15), S[1] - v * 32, 0), // over the bench from behind, each to his own place, and round its end
      bowls: [wat, tom].map(([x, y, a]) => [x + cos(a) * 16, y + sin(a) * 16]).concat([ at(B[0] - k * (B[2] - 6), B[1] - v * 2)]),
    });
  }

  // ==== How it begins ===============================================================
  /* Whoever stands along the way: at some doors one, at some two who talk, one who carries water, and the woman at whose fence the goat is. `beat`: what somebody does, one place after the other: [x, y, which way, what, for how many seconds, what is in the hands]. */
  function neighbours(s, H) {
    const w = geo.world, P = crowd.plan(), F = P.folk, used = new Set(), stands = (x, y) => geo.clear(x, y, 11, w.ground(x, y), 60), doors = P.doors.filter((d) => P.edges[d.e].village).map((d) => { let m = 0, b = 1e9; for (let q = 0; q < T.way; q += 25) { const p = H.before(q), e = hypot(p[0] - d.x, p[1] - d.y); if (e < b) { b = e; m = q; } } return { d, m, b }; }).filter((q) => q.b < 200 && hypot(q.d.x - H.step[0], q.d.y - H.step[1]) > 230).sort((a, b) => b.m - a.m);
    const who = (d, ok) => { const id = F.of(d.i).find((v) => !used.has(v) && !F.at(v).trade && !kit.lostTo(s, v) && (!ok || ok(F.at(v)))); if (id) used.add(id); return id && F.at(id); };
    const put = (f, beat, more) => { const o = kit.figure(s, f, 'villager'); kit.wear(s, o, f); kit.set(o, beat[0][0], beat[0][1]); Object.assign(o, { eve: 'villager', plan: 'eve', heading: beat[0][2], beat, i: 0, there: 1, act: beat[0][3], carry: beat[0][5] || null }, more); s.people.push(o); return o; };
    const by = (d, f, r) => { const c = cos(d.out), n = sin(d.out); for (const [a, b] of [[f, r], [f, -r], [f + 10, r + 14], [f + 10, -r - 14], [f + 22, r], [f + 22, -r]]) { const x = d.dx + c * a - n * b, y = d.dy + n * a + c * b; if (stands(x, y)) return [x, y]; } return [d.x, d.y]; };
    if (s.evening.goat === 'out') {
      const [x, y] = H.fence, woman = (f) => f.sex === 'f', q = doors.slice().sort((a, b) => hypot(a.d.x - x, a.d.y - y) - hypot(b.d.x - x, b.d.y - y)).find((v) => F.of(v.d.i).some((id) => woman(F.at(id)) && !F.at(id).trade)), m = H.by, f = q && who(q.d, woman);
      if (f) put(f, [[...m, atan2(y - m[1], x - m[0]), 'wait']], { fence: 1 });
      // and one at the corner between the fence and the pen, whom he passes when he takes her round the house
      const e = atan2(H.pen[1] - y, H.pen[0] - x), c = [0.3, 0.4, 0.2, 0.5].flatMap((k) => [60, -60, 80, -80].map((b) => [lerp(x, H.pen[0], k) - sin(e) * b, lerp(y, H.pen[1], k) + cos(e) * b])).find((z) => stands(...z) && hypot(z[0] - H.front[0], z[1] - H.front[1]) > 70 && !geo.room(...z)), n = c && doors.map((k) => who(k.d, (h) => h.sex === 'm')).find(Boolean); if (n) put(n, [[...c, atan2(y - c[1], x - c[0]), 'carve']]);
    }
    doors.forEach(({ d }, i) => {
      const f = who(d), out = d.out; if (!f) return; const g = i % 5 === 0 || i === 7 ? who(d) : i === 3 ? who(d, (v) => v.sex === 'f') : null;
      if (i === 3) { const o = put(f, [[...by(d, 14, 0), out, 'wait', 4, 'pail'], [...H.draw, 'draw', 9, 'pail']], { i: 1, there: 0 }), [x, y, a] = H.before(700); kit.set(o, x, y); o.heading = a; if (g) put(g, [[...by(d, 13, 26), out, 'spin']]); return; }
      if (g) { const a = by(d, 24, 14), c = cos(out), n = sin(out), b = [[-n, c], [n, -c], [c, n]].map(([u, v]) => [a[0] + u * 30, a[1] + v * 30]).find((q) => stands(...q)) || [d.x, d.y], e = atan2(b[1] - a[1], b[0] - a[0]); put(f, [[...a, e, 'talk']], { pair: 1 }); put(g, [[...b, wrap(e + PI), 'talk']], { pair: 2 }); return; }
      put(f, [i % 2 ? [...by(d, 13, 26), out + PI / 2, 'sweep', 0, 'broom'] : [...by(d, 13, 26), out, f.sex === 'm' ? 'carve' : 'work']]);
    });
  }
  /* from: the step to begin at. seen: what he has done before, {goat: 1}; empty or without it everything before `from`. without: the steps that are left out. */
  function start(s, { from, seen, without = [] } = {}) {
    const H = where(), p = s.player; if (!H) return; const cut = max(0, STEPS.indexOf(from)), done1 = STEPS.filter((k, i) => (seen && Object.keys(seen).length ? seen[k] : i < cut)), over = (k) => without.includes(k) || done1.includes(k), out = !over('goat'), late = cut > STEPS.indexOf('bowls'), dusk = max(done1.length / 8, DUSK[cut]), first = over('home') ? 110 : from === 'goat' && out ? max(H.near + 160, T.fence) : T.way;
    const E = (s.evening = { t: dusk * T.dark, step: STEPS[cut], seen: done1, without: over('bell') ? without.concat('bell') : without.slice(), still: 0, idle: 0, nudge: 0, calm: 0, use: 1, hush: 0, said: {}, later: [], goat: out ? 'out' : 'home', led: 0, sum: over('sum') ? 2 : 0, k: 0, turn: 0, stick: over('sum') ? 'nail' : 'table', hang: T.hang, horse: over('horse') ? 2 : 0, hk: 0, seat: null, side: null, meal: null, bowls: [0, 0, 0], stool: 0, ready: 0, came: 0, rang: 0, soon: 0, lit: 0, dusk, glare: 0, hooves: 0, over: 0 });
    const [x, y, a] = late ? H.seats.tom : H.before(min(first, H.away)); Object.assign(p, { x, y, z: geo.world.ground(x, y), px: x, py: y, heading: a, speed: 0 }); p.pz = p.z; crowd.init(s); if (s.town.round) { s.town.round.over = 2; for (const h of s.town.round.homes) if (h) h.done = 1; } // Osbert has been at every door
    s.animals = []; WW.mod.animals.init(s); if (out) WW.wild.goat(s, ...H.fence); else WW.wild.goat(s, ...H.pen); neighbours(s, H);
    const his = (job, q, more) => { const o = kit.figure(s, WW.names.STORY[job], job); kit.set(o, q[0], q[1]); Object.assign(o, { eve: job, plan: 'eve', heading: q[2], there: 1, next: 3 }, more); s.people.push(o); }; his('agnes', late || E.sum < 2 ? H.table : H.hearth, { act: 'work', carry: E.sum < 2 ? 'stick' : null }); his('wat', late ? H.seats.wat : H.step, { r: 7, tall: 46, act: late ? 'sit' : 'squat', carry: late ? null : 'horse', next: 9, away: 1, sits: late ? 1 : 0 });
    if (late) { E.meal = { at: 'again', t: 0, n: 2, next: 0, alone: 0, got: 1, laid: 1, wat: 1 }; E.bowls = [0.9, 0.9, 0.3]; E.seat = { at: 'bench', k: 1, x: H.over.tom[0], y: H.over.tom[1], up: 0, free: 1, held: 0 }; } // they sit at the table
  }

  // ==== What is said ================================================================
  const find = (s, id) => s.people.find((o) => o.id === id), far = (s, o) => hypot(o.x - s.player.x, o.y - s.player.y), goatOf = (s) => s.animals.find((o) => o.led), inside = (s) => geo.room(s.player.x, s.player.y, s.player.z) === where().home, between = (s, l) => l[0] + kit.luck(s) * (l[1] - l[0]), bench = (E) => !!E.seat && E.seat.at === 'bench';
  const begin = (E, k) => { if (!E.seen.includes(k)) E.step = k; E.idle = 0; }, finish = (E, k) => { if (!E.seen.includes(k) && !E.without.includes(k)) E.seen.push(k); E.idle = 0; };
  /* The next of a list in WORDS, in its order. After the last one there is nothing more, or it begins again. */
  function nextOf(E, key, again) { const [a, b] = key.split('.'), l = WORDS[a][b], n = E.said[key] || 0; if (!again && n >= l.length) return null; E.said[key] = n + 1; return l[n % l.length]; }
  /* It stands over his head. Returns the seconds. */
  function bubble(s, o, key, again) { const l = o && nextOf(s.evening, key, again); return l ? tell(s, o, l) : 0; }
  /* The next `n` of a list, one after the other, as soon as whoever says it has finished what he is saying. */
  function soon(s, o, key, n = 1) { while (o && n-- > 0) s.evening.later.push([o.id, key, s.time]); }
  const read = (l) => clamp(1.1 + l.length * 0.06, 2, 5.4); // the seconds one line stands there if he does not press anything
  /* A talk at the bottom of the screen. `key`: what it is, `lines` as they stand in WORDS, `k` where it goes on. */
  function talk(s, key, o, lines, k = 0) {
    const l = lines.map((q) => q.match(/^(?:(\w+): )?(.*)$/)), by = l.map((m) => m[1] || o.name), v = s.people.find((q) => q.eve && q !== o && by.includes(q.name)); s.said = s.said.filter((q) => q.id !== o.id && !(v && q.id === v.id)); s.talk = { id: o.id, name: by[k], lines: l.map((m) => m[2]), by, i: k, t: 0, eve: key, with: v ? v.id : 0 };
  }
  /* What was said last stands alone for so long, and Kester does not whistle into it either. */
  function hold(s, t) { s.evening.calm = s.time + t; for (const id of [A, W]) { const o = find(s, id); if (o) o.next = max(o.next || 0, s.time + t + 2); } }
  /* It goes on by itself, or at once when he presses. Whoever walks off hears the rest of it later. True if the press was for this. */
  function talks(s, press) {
    const c = s.talk, E = s.evening, o = c && find(s, c.id); if (!c) return false; c.apart = o && !E.seat && geo.room(o.x, o.y, o.z) !== geo.room(s.player.x, s.player.y, s.player.z) ? (c.apart || 0) + DT : 0; if (!o || c.apart > T.wall || (!E.seat && far(s, o) > T.leave)) { if (c.eve === 'sum') E.k = c.i; if (c.eve === 'show') E.hk = c.i; s.talk = null; hold(s, 1); return false; }
    c.t += DT; if (!press && c.t < read(c.lines[c.i])) return false; c.t = 0; if (++c.i < c.lines.length) { c.name = c.by[c.i]; return press; } s.talk = null; hold(s, T.calm); if (c.eve === 'sum') { E.sum = 2; finish(E, 'sum'); } if (c.eve === 'show') { E.horse = 2; finish(E, 'horse'); } return press;
  }
  function laters(s) { const E = s.evening; E.later = E.later.filter(([id, key, t]) => { const o = find(s, id); if (s.time < max(t, E.calm) || s.talk || (o && s.time < (o.spoke || 0) + 0.5)) return true; if (o && far(s, o) < 420) bubble(s, o, key); return false; }); }
  /* The woman at the fence calls him before anybody else does. Whoever he passes says one short thing: the first two only greet him, then one hears where the steward has been, and with the goat behind him it is about her. Of two who stand together one speaks. */
  function greets(s) {
    const E = s.evening, p = s.player, g = goatOf(s), G = (E.goat === 'with' || E.goat === 'comes' && E.led) && g && far(s, g) < T.trail, turned = (o) => abs(wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)), sees = (o) => geo.sees(p.x, p.y, 60, o.x, o.y, 50); if (s.talk || s.frame % 6) return;
    const f = E.goat === 'out' && !E.said['neighbour.near'] && s.people.find((o) => o.fence); if (f && far(s, f) < T.fence && turned(f) < 1.3 && sees(f)) { f.met = 1; E.hush = s.time + T.gap; bubble(s, f, 'neighbour.near'); return; }
    if (s.time < E.hush || s.said.length > 2) return; let b = null, bd = 1e9;
    for (const o of s.people) { if (o.eve !== 'villager' || o.spoke > s.time) continue; const d = far(s, o), n = E.said['neighbour.near'] || 0; if (d > bd || (o.fence ? E.goat !== 'out' || n !== 1 || d > 130 : d > T.greet || (G ? o.met > 1 : o.met)) || turned(o) > 1.9 || !sees(o)) continue; bd = d; b = o; }
    if (!b || !bubble(s, b, b.fence ? 'neighbour.near' : G ? 'greet.goat' : (E.said['greet.first'] || 0) < 2 ? 'greet.first' : 'greet.round')) return; E.hush = s.time + T.gap; for (const o of s.people) if (o === b || (b.pair && o.pair && hypot(o.x - b.x, o.y - b.y) < 70)) o.met = G ? 2 : 1;
  }

  // ==== Who does what ===============================================================
  /* To a place. True when there; if he stands on it himself, beside him will do, but not for the bench. */
  function to(s, o, g, v, dt, exact) { const m = 9 + (!exact && !s.evening.seat && hypot(g[0] - s.player.x, g[1] - s.player.y) < 32 ? 40 : 0), d = hypot(g[0] - o.x, g[1] - o.y); let r = d <= m + (o.there ? 14 : 0) ? 1 : 0; if (!r) { o.act = 'walk'; r = go(s, o, g[0], g[1], v, dt, m); } o.there = r > 0 ? 1 : 0; if (r > 0) { o.path = null; o.speed = o.stuck = 0; return true; } if (r < 0) o.path = null; jam(s, o, dt); return false; }
  /* After him, as far as `near`. True when there. */
  function after(s, o, v, near, dt) { const p = s.player; if (!o.goal || hypot(o.goal[0] - p.x, o.goal[1] - p.y) > 30) o.goal = [p.x, p.y]; o.there = 0; const r = go(s, o, o.goal[0], o.goal[1], v, dt, near); if (r < 0) o.path = o.goal = null; jam(s, o, dt); return r > 0; }
  const speaks = (s, o) => { const c = s.talk; return c && (c.id === o.id || c.with === o.id) ? (c.by[c.i] === o.name ? 1 : 2) : o.spoke > s.time ? 1 : 0; };
  /* One of these people, this step. While the bell rings only Agnes goes on (crowd.js). */
  function person(s, o, dt) {
    const p = s.player, d = far(s, o), H = where(), q = s.evening.lit > 0.8 && o.eve !== 'villager' ? { x: H.front[0], y: H.front[1] } : d < 210 && (o.eve !== 'agnes' || kit.faces(s, o)) ? p : null, look = q ? clamp(wrap(atan2(q.y - o.y, q.x - o.x) - o.heading), -1.3, 1.3) : 0; // the light in the door, or him
    o.t += dt; o.talk = speaks(s, o); o.gaze = (o.gaze || 0) + (look - (o.gaze || 0)) * min(1, dt * 6); if (dt < 0.02 && !o.sits && !(o.past > s.time)) yields(o, p, d); ({ agnes, wat, villager })[o.eve](s, o, dt, d);
  }
  function villager(s, o, dt) {
    if (s.talk && s.talk.id === o.id) { o.speed = 0; o.act = 'talk'; face(o, atan2(s.player.y - o.y, s.player.x - o.x), dt, 5); return; }
    const g = o.beat[o.i % o.beat.length]; if (!to(s, o, g, K.walk * 0.85, dt)) { o.t = 0; return; } o.act = g[3]; o.carry = g[5] || null; face(o, g[2], dt, 4); if (o.pair && !o.talk) o.talk = (((s.time / 3.4) | 0) + o.pair) % 2 + 1; if (g[4] && o.t > g[4]) { o.i++; o.there = 0; }
  }
  /* She takes the stick up herself, and says why. The next thing she says at the nail. */
  function hers(s, o) { const E = s.evening; E.stick = 'hers'; E.put = 1; if (far(s, o) < 420) bubble(s, o, 'agnes.self'); }
  /* Agnes: over the stick until he has seen the sum, then at the hearth, then between the hearth and the table. She hangs the stick up herself if he does not. */
  function agnes(s, o, dt, d) {
    const E = s.evening, H = where(), M = E.meal, p = s.player, at = (g, act) => { if (!to(s, o, g, K.walk * 0.9, dt)) { o.t = 0; return false; } o.act = act; face(o, g[2], dt, 5); return true; };
    if (E.stick === 'hers') { o.carry = 'stick'; if (at(H.nail, 'lift') && o.t > 1.1) { E.stick = 'nail'; o.carry = null; o.t = 0; emit(s, 'clack', { x: o.x, y: o.y, z: 60 }); if (d < 420) soon(s, o, 'agnes.self'); } return; }
    if (E.sum < 2) {
      o.carry = 'stick'; if (!at(H.table, 'work') || s.talk) return; const sees = bench(E) || (inside(s) && (d < 80 || kit.faces(s, o))); if (E.turn) { if (s.time > E.turn) { E.turn = 0; if (sees) { begin(E, 'sum'); E.sum = 1; talk(s, 'sum', o, WORDS.agnes.sum, E.k); } } return; }
      if (sees) { if (p.speed < 40 && !(o.spoke > s.time) && s.time > E.calm) E.turn = s.time + bubble(s, o, E.sum ? 'agnes.back' : 'agnes.turn', 1) + 0.2; return; } // she finishes what she is counting
      if (d < 330 && !E.seat && s.time > max(o.next, E.calm) && s.said.length < 3) o.next = s.time + bubble(s, o, 'agnes.count', 1) + (E.said['agnes.count'] % WORDS.agnes.count.length ? 2.5 : 25); return; // once through, and then she thinks about it
    }
    if (E.stick === 'table') {
      o.carry = null; if (!E.put) { if (at(H.table, 'wait') && !s.talk && s.time > E.calm) { if (bench(E)) hers(s, o); else { E.put = 1; o.t = 0; if (d < 300) bubble(s, o, 'agnes.put'); } } return; }
      if (M || bench(E)) E.hang = min(E.hang, 1.2); E.hang -= inside(s) && !M && !bench(E) ? dt / 2 : dt; if (E.hang <= 0) { if (at(H.table, 'work') && !(o.spoke > s.time)) hers(s, o); return; } if (M || o.t < 9) { at(H.table, 'wait'); return; }
    }
    if (M && M.at === 'eat' && (E.stool > 0 || at(H.table, 'wait'))) { E.stool = min(1, E.stool + dt / 0.7); if (E.stool < 1) { o.act = 'lift'; return; } const g = H.seats.agnes; o.act = slip(o, g[0], g[1], 40, dt) ? 'sit' : 'walk'; o.speed = 0; o.carry = 'mug'; face(o, g[2], dt, 5); return; } // she pulls the stool out from under the table, where it is out of her way while she counts
    if (E.stool > 0) { E.stool = max(0, E.stool - dt / 0.7); if (!slip(o, H.table[0], H.table[1], 40, dt)) { o.act = 'walk'; o.carry = null; return; } o.there = 1; o.speed = 0; }
    if (M && M.at !== 'lay') { o.carry = null; at(H.table, E.lit > 1.6 ? 'wait' : 'buy'); return; }
    if (M) { if (!M.got) { if (at(H.hearth, 'lift') && o.t > 1.4 && !s.talk && !(o.spoke > s.time - 0.5)) { M.got = 1; o.carry = 'pot'; if (d < 420) bubble(s, o, 'bowls.call'); } } else if (at(H.table, 'wait')) { M.laid = 1; o.carry = null; } return; }
    o.carry = null; if (at(H.hearth, 'work') && E.goat === 'out' && kit.faces(s, o) && !s.talk && !(o.spoke > s.time) && s.time > E.calm) bubble(s, o, 'agnes.goat');
  }
  /* Kester: on the step with his horse; up the street to his father if he does not come; and at the table. */
  function wat(s, o, dt, d) {
    const E = s.evening, H = where(), M = E.meal, p = s.player, quiet = !s.talk && !(o.spoke > s.time) && s.time > E.calm;
    if (M && (M.got || o.sits)) { // she has called him: home and over the bench. The horse comes along
      const g = H.seats.wat; E.came = 4; if (!o.sits) { if (!o.via) { if (to(s, o, H.round, K.walk * 1.3, dt)) { o.via = 1; o.there = 0; } return; } if (!to(s, o, H.over.wat, K.walk * 1.3, dt, 1)) return; o.sits = 1; } o.act = slip(o, g[0], g[1], 55, dt) ? 'sit' : 'walk'; if (o.act === 'sit') M.wat = 1; o.speed = 0; o.z = geo.world.ground(o.x, o.y); face(o, g[2], dt, 6); o.carry = M.at === 'lay' || M.at === 'show' ? 'horse' : M.at === 'eat' ? 'mug' : null; return;
    }
    if (E.came === 1) { o.act = 'walk'; if (o.t > 60) E.came = 3; else if (after(s, o, K.walk * (d > 200 ? 2 : 1.2), 48, dt) || d < 50) { E.came = 2; o.t = 0; soon(s, o, 'wat.comes', 2); } return; }
    if (E.came === 2) { o.speed = 0; o.act = 'wait'; face(o, atan2(p.y - o.y, p.x - o.x), dt, 6); if (s.talk) o.t = 0; if (o.t > 8 && !(o.spoke > s.time) && !E.later.length) { E.came = 3; o.goal = null; bubble(s, o, 'wat.goes'); } return; }
    if (d > 420) { o.away = 1; o.told = 0; } if (!to(s, o, H.step, K.walk * 1.2, dt)) { o.t = 0; return; } if (E.came === 3) E.came = 4; o.act = 'squat'; o.carry = 'horse'; face(o, H.step[2], dt, 5); if (!quiet || o.t < 1) return;
    if (o.away && d < 210) { o.away = 0; o.t = 0; bubble(s, o, 'wat.meet'); return; } if (E.led && E.goat === 'home') { E.led = 0; if (d < 420) soon(s, o, 'wat.goathome', 2); return; } const g = goatOf(s); if (!o.told && !o.away && d < 260 && o.t > 5 && g && E.goat !== 'home' && far(s, g) > 420) { o.told = 1; bubble(s, o, 'wat.goat'); return; }
    o.slow = d < 78 && p.speed < 25 && abs(p.z - o.z) < geo.STEP && !E.seat && !inside(s) ? (o.slow || 0) + dt : 0; if (M) return; if (E.horse < 2 && o.slow > 0.4) { shows(s, o); return; } if (!E.seat && d < 600 && s.time > o.next) { o.next = s.time + between(s, T.whistle); tune(s, o); }
  }
  const shows = (s, o) => { const E = s.evening; E.horse = 1; begin(E, 'horse'); talk(s, 'show', o, WORDS.wat.show, E.hk); };
  const tune = (s, o) => emit(s, 'whistle', { x: o.x, y: o.y, z: o.z + 40, id: o.id }); // it stops before the last note
  /* The goat eats where she stands, follows him at a few paces, waits when he is too far ahead, and goes into her pen by herself. */
  function goat(s) {
    const o = goatOf(s), E = s.evening, H = where(); if (!o) return; const d = far(s, o); o.t += DT; if (E.goat === 'with' && (hypot(o.x - H.pen[0], o.y - H.pen[1]) < 230 || d < 150 && far(s, { x: H.front[0], y: H.front[1] }) < 75)) { /* he has her at his door, or round the corner already: from there she knows the way */ E.goat = 'comes'; E.led = 1; }
    if (E.goat === 'comes') { o.mode = 'walk'; const r = go(s, o, H.pen[0], H.pen[1], 90, DT, 14); if (r < 0) o.path = null; jam(s, o, DT); if (r > 0) { E.goat = 'home'; finish(E, 'goat'); const q = E.led ? null : [W, A].map((id) => find(s, id)).find((v) => v && far(s, v) < 420); soon(s, q, 'bowls.goat'); } return; }
    if (E.goat !== 'with' || d > 520) { o.speed = 0; o.mode = 'graze'; if (E.goat === 'out') face(o, H.fence[2], DT, 2); return; } if (d < 56 || (d < 80 && !(o.speed > 0))) { o.speed = 0; o.mode = 'idle'; o.goal = null; return; } o.mode = 'walk'; after(s, o, clamp(s.player.speed + (d - 60) * 0.8, 40, 175), 40, DT);
  }

  // ==== Tom =========================================================================
  /* He sits, on the step or on the bench. Whoever moves stands up again, where he sat down from; a key that was still down when he pressed E does not count until he has let go of it, or holds it for long. */
  function sit(s, at) { const E = s.evening, p = s.player; E.seat = { at, k: 0, x: p.x, y: p.y, up: 0, free: 0, held: 0 }; E.side = { n: 0, next: s.time + 4, word: 0 }; E.idle = 0; if (E.stick === 'hand' && at === 'bench') { E.stick = 'table'; emit(s, 'clack', { x: p.x, y: p.y, z: 32 }); } }
  function sits(s, inp) {
    const E = s.evening, q = E.seat, p = s.player; if (!q) return; const H = where(), g = q.at === 'bench' ? H.seats.tom : H.beside; const moves = hypot(inp.x, inp.y) > 0.3; if (!moves) q.free = 1; else if (!q.free) q.held += DT; if (inp.jump || (moves && (q.free || q.held > 1.2))) q.up = 1; q.k = clamp(q.k + (q.up ? -DT : DT) / T.sit, 0, 1); const e = q.k * q.k * (3 - 2 * q.k); p.x = lerp(q.x, g[0], e); p.y = lerp(q.y, g[1], e); p.z = geo.world.ground(p.x, p.y);
    Object.assign(p, { vx: 0, vy: 0, vz: 0, speed: 0, turn: 0, state: 'free', climb: null, charge: 0, ground: true, crouch: e }); p.heading = wrap(p.heading + clamp(wrap(g[2] - p.heading), -7 * DT, 7 * DT)); if (q.up && q.k <= 0) { p.crouch = 0; E.seat = null; }
  }
  const tip = (text, act) => ({ key: 'E', text, act });
  /* What he can do where he stands, the nearest of it, but the bench only after the stick, and a talk after everything else: [how near, what the screen says, what happens]. */
  function can(s) {
    const E = s.evening, H = where(), p = s.player, g = goatOf(s), w = find(s, W), a = find(s, A), home = inside(s), l = []; if (E.seat || abs(p.z - geo.world.ground(p.x, p.y)) > geo.STEP) return null; const near = (x, y, r, text, act, f, more = 0) => { const d = hypot(x - p.x, y - p.y); if (d < r) l.push([d + more + 14 * abs(wrap(atan2(y - p.y, x - p.x) - p.heading)), tip(text, act), f]); };
    if (g && E.goat === 'out') near(g.x, g.y, 85, 'Take her home', 'goat', () => { E.goat = 'with'; begin(E, 'goat'); const o = s.people.find((q) => q.fence); if (o && far(s, o) < 300) { o.met = 2; soon(s, o, 'neighbour.taken', 2); } });
    if (home && E.stick === 'table' && E.sum === 2) near(...H.stick, 74, 'Take the stick', 'stick', () => { E.stick = 'hand'; E.put = 1; E.idle = 0; soon(s, a, 'agnes.put'); });
    if (home && E.stick === 'hand') near(H.nail[0], H.nail[1], T.reach, 'Hang it on the nail', 'nail', () => { E.stick = 'nail'; E.idle = 0; emit(s, 'clack', { x: p.x, y: p.y, z: 60 }); if (a && far(s, a) < 200) soon(s, a, 'agnes.hung', 2); });
    if (home) near(H.over.tom[0], H.over.tom[1], 50, 'Sit down', 'sit', () => sit(s, 'bench'), 45); else if (w && w.act === 'squat' && w.there && E.horse === 2 && !E.without.includes('horse')) near(H.beside[0], H.beside[1], T.reach, 'Sit down', 'sit', () => sit(s, 'step'));
    for (const o of s.people) if (o.eve && (o.eve === 'villager' || !E.meal) && abs(o.z - p.z) < 60 && (o.eve !== 'agnes' || (E.sum === 2 && kit.faces(s, o))) && geo.room(o.x, o.y, o.z) === geo.room(p.x, p.y, p.z) && hears(s, o)) near(o.x, o.y, T.reach, 'Talk to ' + o.name, 'talk', () => ask(s, o), 60); return l.length ? l.reduce((q, v) => (v[0] < q[0] ? v : q)) : null;
  }
  /* Can he be asked? Not while he is saying something, only Kester on the step is glad to begin with the horse at once; and on the road he has two things to say and no more. */
  function hears(s, o) { const E = s.evening; if (o.eve === 'wat' && (E.came === 1 || E.came === 2) && E.said['wat.road'] >= WORDS.wat.road.length) return false; return !(o.spoke > s.time) || (o.eve === 'wat' && o.act === 'squat' && E.horse < 2); }
  /* What the two have to say when he asks, the first that fits now: Kester about the horse once he has shown it, about the sum once it is done; Agnes sends him out to Kester only while there is something to see. */
  function more1(E, who, fits) { const l = WORDS[who].more, i = l.findIndex((q, n) => fits[n] && !E.said[who + '.more' + n]); if (i < 0) return null; E.said[who + '.more' + i] = 1; return l[i]; }
  /* E next to somebody. The neighbours tell him what the steward has left at their door, in the words talks.js has for the hours after the round. */
  function ask(s, o) {
    const E = s.evening, G = s.town, wat1 = o.eve === 'wat', here = wat1 && o.act === 'squat' && o.there; o.met = max(o.met || 0, 1); if (here && E.horse < 2) { shows(s, o); return; } if (wat1 && (E.came === 1 || E.came === 2)) { bubble(s, o, 'wat.road', 1); return; }
    let l = wat1 ? more1(E, 'wat', [here, E.sum === 2, here]) : o.eve === 'agnes' ? more1(E, 'agnes', [1, E.horse < 2, 1, 1]) : o.fence && E.goat === 'out' ? nextOf(E, 'neighbour.talk') : null;
    if (!l && o.eve === 'villager' && !G.told[o.id]) { const [tags, facts] = kit.mind(s, o), q = WW.talks.pick(tags, facts, G.talked.concat(WW.talks.TALKS.map((t) => t[0]).filter((id) => !/^cut-/.test(id))), [], () => kit.luck(s)); if (q) { G.talked.push(q.id); G.told[o.id] = [q.id]; l = q.lines; } }
    if (l) talk(s, 'more', o, l); else bubble(s, o, (o.eve === 'villager' ? 'greet' : o.eve) + '.later', 1);
  }

  // ==== On the step, and at the table ===============================================
  /* The two on the step: now and then one of them says something, and after every second time Kester whistles. As long as he likes. */
  function side(s) {
    const E = s.evening, q = E.side, o = find(s, W); if (!E.seat || E.seat.at !== 'step' || E.seat.k < 1 || !o || o.act !== 'squat' || s.talk || s.time < q.next || o.spoke > s.time) return; if (q.n++ % 3 === 2) { tune(s, o); q.next = s.time + 4.5; q.word = 1; return; }
    const l = nextOf(E, q.word ? 'wat.whistle' : 'wat.sit'); q.word = 0; if (l) talk(s, 'step', o, l); q.next = s.time + (l ? l.reduce((n, v) => n + read(v), 0) : 0) + between(s, T.hush);
  }
  /* She calls them to the table, or it goes on without him. */
  function lay(s, alone) { const E = s.evening, a = find(s, A); E.meal = { at: 'lay', t: 0, n: 0, next: 0, alone, got: 0, laid: 0, wat: 0 }; if (E.without.includes('bowls')) return; begin(E, 'bowls'); a.t = 0; E.later = E.later.filter((q) => q[0] !== A); if (far(s, a) > 420) return; if (bench(E)) { E.said['bowls.call'] = 1; bubble(s, a, 'bowls.soft'); } else bubble(s, a, 'bowls.call'); }
  /* Three bowls: she fetches the pot and fills one after the other, they eat, and there is a ladle left for each. It waits for him, for as long as he is about; only when he has touched nothing for a while they go on without him. */
  function meal(s) {
    const E = s.evening, M = E.meal, a = find(s, A), w = find(s, W), here = bench(E) && E.seat.k >= 1, none = E.without.includes('bowls'); if (!M || E.soon) return; M.t += DT; if (here) M.alone = 0; if (s.talk) return;
    if (M.at === 'lay' && here && M.wat && (M.laid || none) && E.horse < 2) { M.at = 'show'; shows(s, w); return; } // he had not seen it yet, so it came along to the table
    if (none) { if (M.wat) E.soon = s.time + 1; return; }
    const on = (k) => { M.at = k; M.t = M.n = 0; }, pour = (k) => { E.bowls[M.n] = min(1, E.bowls[M.n] + (DT / T.fill) * k); }, first = M.t <= DT * 1.5;
    if (M.at === 'lay') { if (!M.laid || !M.wat) return; if (!here && !M.alone) { if (M.t > T.wait) { M.t = 0; if (far(s, w) < 420) bubble(s, w, 'bowls.wait'); } } else on('fill'); return; }
    if (M.at === 'show') { if (s.time > E.calm) { begin(E, 'bowls'); on('fill'); } return; }
    if (M.at === 'fill') { if (first && M.n < 2) { if (M.n && !here) soon(s, a, 'bowls.his', 2); else tell(s, a, WORDS.bowls.fill[M.n]); } pour(1); if (M.t > T.fill) { M.t = 0; if (++M.n > 2) { on('eat'); M.next = s.time + 5; } } return; }
    if (M.at === 'eat') { for (const i of [0, 1, 2]) if (i !== 1 || here) E.bowls[i] = max(0.12, E.bowls[i] - DT / 50); if (M.alone) { if (M.t > T.alone) on('again'); return; } if (!here) { if (M.t > T.wait) { M.t = 0; if (far(s, a) < 420) bubble(s, a, 'bowls.back'); } return; } if (s.time < M.next) return; const l = nextOf(E, 'bowls.eat'); if (!l) { on('again'); return; } talk(s, 'eat', w, l); M.next = s.time + l.reduce((n, v) => n + read(v), 0) + between(s, T.eat); return; }
    if (first && !M.n) bubble(s, a, 'bowls.again'); if (first && M.n === 2 && far(s, w) < 420) tell(s, w, WORDS.wat.cut[0], 3); pour(M.n < 2 ? 0.7 : 0.45); if (M.n < 2) { if (M.t > T.fill) { M.t = 0; M.n++; } } else if (M.t > 1.4) { finish(E, 'bowls'); E.soon = s.time; } // and while she fills the third, and Kester has begun to say something
  }

  // ==== The bell, and the light =====================================================
  /* Everybody stops for one breath, only Agnes goes on filling the third bowl. Then the light stands in the cracks of the door, and hooves. Here the film begins. */
  function ending(s) {
    const E = s.evening, bell = !E.without.includes('bell'); if (!E.soon || s.time < E.soon) return; if (!E.rang) { E.rang = s.time; s.talk = null; s.said = []; for (const o of s.people) if (o.eve) o.spoke = 0; if (bell) { begin(E, 'bell'); const S = geo.world.spots.church || s.player; emit(s, 'bell', { n: 0, x: S.x, y: S.y, z: 500, far: 1 }); kit.toll1(s); } }
    if (!E.without.includes('bowls')) E.bowls[2] = min(1, E.bowls[2] + (DT / T.fill) * 0.35); const t = s.time - E.rang - (bell ? kit.T.sign.breath : 0); if (t < 0) return; if (bell) finish(E, 'bell'); if (E.without.includes('light')) { E.over = 1; return; }
    if (!E.seen.includes('light')) begin(E, 'light'); E.hooves = clamp(t / 4, 0, 1); E.lit = max(0, t - 1); E.glare = clamp(E.lit / 0.7, 0, 1); if (t > T.light) { finish(E, 'light'); E.over = 1; }
  }

  // ==== Every step ==================================================================
  const seek = (s) => { const w = find(s, W); s.evening.came = 1; w.t = 0; w.path = w.goal = null; };
  /* Nothing has been pressed for a while: the next thing happens without him. */
  function goesOn(s) { const E = s.evening, a = find(s, A); if (!E.came && !E.meal && far(s, { x: where().front[0], y: where().front[1] }) > 420) seek(s); else if (E.goat === 'out' || E.goat === 'with') E.goat = 'comes'; else if (E.sum < 2 || E.stick === 'table') { E.sum = 2; E.turn = 0; finish(E, 'sum'); hers(s, a); } else if (!E.meal) lay(s, 1); else E.meal.alone = 1; }
  /* He is at home and has not found the next thing for a while: one of the two says it. */
  function nudge(s) {
    const E = s.evening, w = find(s, W), a = find(s, A), g = goatOf(s), out = E.goat === 'out' || (E.goat === 'with' && g && far(s, g) > 420), [o, key] = E.stick === 'hand' ? [a, 'stick'] : out ? (inside(s) ? [a, 'goat'] : [w, 'burr']) : E.sum < 2 ? [w, 'sum'] : E.horse < 2 ? [a, 'horse'] : [];
    if (!o || far(s, o) > 420 || o.spoke > s.time || (o === w && !o.there)) return; E.nudge = s.time + T.again; bubble(s, o, 'miss.' + key);
  }
  function play(s, inp) {
    const E = s.evening, p = s.player, H = where(); if (E.over) return; const i = Object.assign({ x: 0, y: 0 }, inp), press = !!i.use && !E.use, any = i.x || i.y || i.run || i.jump || i.use || i.drop, door = hypot(p.x - H.front[0], p.y - H.front[1]); E.t += DT; E.use = i.use ? 1 : 0;
    sits(s, i); const used = !E.rang && talks(s, press); goat(s); if (!E.rang) { laters(s); greets(s); side(s); meal(s); } ending(s); if (E.rang) { s.tip = null; E.dusk = min(1, E.dusk + DT / 20); return; } if (door < 320 && !E.seen.includes('home') && !E.without.includes('home')) finish(E, 'home');
    const c = s.talk || used ? null : can(s); if (c && press) { c[2](); s.tip = null; } else s.tip = s.talk ? (s.talk.i < s.talk.lines.length - 1 ? tip('Go on', 'talk') : null) : c && c[1]; E.dusk = min(max(E.dusk, min(0.9, max(E.t / T.dark, E.seen.length / 8))), E.dusk + DT * 0.02);
    /* Has he done everything, she calls. Does he sit down at the table before that, she shows him the sum from where she stands, and the goat comes home by herself. */
    const a = find(s, A), rest = !s.talk && !E.later.length && !(a.spoke > s.time) && s.time > E.calm, sat = bench(E) && E.seat.k >= 1, all = E.goat === 'home' && E.sum === 2 && E.stick === 'nail' && E.horse === 2 && !E.seat; if (sat && (E.goat === 'out' || E.goat === 'with')) E.goat = 'comes'; if (!E.meal && rest && (all || (sat && E.sum === 2 && E.stick === 'nail'))) { E.ready += DT; if (E.ready > (sat ? 0.8 : T.call)) lay(s, 0); } else E.ready = 0;
    /* Whoever sits is left in peace, and while something is going on nobody counts. */
    const busy = s.talk || E.seat || E.came === 1 || E.came === 2 || (E.meal && (E.meal.alone || !E.meal.laid)); if (any) E.still = 0; else if (!busy) E.still += DT; if (E.still > T.idle) { E.still = 0; goesOn(s); } if (!busy) E.idle += DT; if (E.meal) return;
    /* He is about, but nothing new happens: at home somebody says what is missing, and in the end the goat comes by herself, or they eat with the stick still in his hand. Far off Kester comes to look for him. */
    if (door < 420 && !s.talk && E.idle > T.nudge && s.time > max(E.nudge, E.calm)) nudge(s); if (E.idle > (door > 420 ? T.lost : T.about)) { E.idle = 0; if (door > 420) { if (!E.came && door < 2600) seek(s); } else if (E.goat === 'out' || E.goat === 'with') E.goat = 'comes'; else if (E.sum === 2) lay(s, 0); }
  }
  /* What waits for him, the nearest first, for whoever wants to give a hint: [{step, x, y}]. */
  function waits(s) {
    const E = s.evening, H = where(), g = goatOf(s), l = [], add = (step, q) => l.push({ step, x: q[0], y: q[1] }); if (E.rang) return l; if (E.goat === 'out') add('goat', [g.x, g.y]); if (E.goat === 'with') add('goat', H.pen); if (E.sum < 2) add('sum', H.table); else if (E.stick === 'table' || E.stick === 'hand') add('sum', E.stick === 'hand' ? H.nail : H.stick); if (E.horse < 2 && !E.meal) add('horse', H.beside); if (E.meal) add('bowls', H.over.tom); return l.sort((a, b) => far(s, a) - far(s, b));
  }

  // ==== What there is to see ========================================================
  let ink = null;
  /* Something round to eat out of, from eight staves: r at the rim, r * 0.7 below, h high, and in it, `e` of its height, what there is to eat. */
  function vessel(G, x, y, z, r, h, col, e, fill) {
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, c = cos(a), n = sin(a), m = r * 0.85, w = r * 0.76; G.box(x + c * m, z + h / 2, y + n * m, [-n * w, 0, c * w], [c * r * 0.3, h, n * r * 0.3], [c * 0.9, 0, n * 0.9], col, 0); }
    for (const [l, k, q] of [[0.6, 1.05, col], [h * (0.25 + e * 0.6), 1.05 + e * 0.35, fill]]) if (l === 0.6 || e > 0.02) for (const a of [0, PI / 4]) { const d = r * k, c = cos(a) * d, n = sin(a) * d; G.box(x, z + l, y, [c, 0, n], [0, 0.5, 0], [-n, 0, c], q, 0); }
  }
  function show(G, s, see, alpha) {
    const E = s.evening, H = where(), hex = WW.hex; if (!H || !see(H.home, 1500)) return; const c = ink || (ink = { wood: hex('#6b5238'), stick: hex('#a88650'), stew: hex('#b08a4e'), iron: hex('#4a4642') }), ca = cos(H.home.a), sa = sin(H.home.a), F = geo.world.ground(H.table[0], H.table[1]), top = F + H.top, cap = (q, u0, h0, v0, u1, h1, v1, r0, r1, col) => G.cap(q[0] + ca * u0 - sa * v0, h0, q[1] + sa * u0 + ca * v0, q[0] + ca * u1 - sa * v1, h1, q[1] + sa * u1 + ca * v1, r0, r1, col, 0);
    /* On the nail draw.js has his father's stick and his own old one. The new one hangs before them. And the stool, once she has pulled it out: three legs and a round seat. */
    const k = cos(H.peg[2] - H.home.a) > 0 ? 1 : -1; if (E.stick === 'nail') cap(H.peg, -7 * k, F + H.peg[3] + 1, 0, -6.4 * k, F + H.peg[3] - 22, 2.4, 1.1, 1, c.stick);
    if (E.stool > 0) { const e = E.stool * E.stool * (3 - 2 * E.stool), q = [lerp(H.stool[0][0], H.stool[1][0], e), lerp(H.stool[0][1], H.stool[1][1], e)]; G.box(q[0], F + 15.5, q[1], [6.2, 0, 0], [0, 1.5, 0], [0, 0, 6.2], c.wood, 0); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; cap(q, cos(a) * 3.5, F + 14.5, sin(a) * 3.5, cos(a) * 6.4, F, sin(a) * 6.4, 1.4, 1.2, c.wood); } }
    if (E.stick === 'table' && E.sum === 2) cap(H.stick, -3, top + 1.2, -11, 2, top + 1.2, 11, 1.1, 1, c.stick); if (E.stick === 'hand') { const p = s.player, x = lerp(p.px, p.x, alpha), y = lerp(p.py, p.y, alpha), f = cos(p.heading), n = sin(p.heading); G.cap(x + f * 11 + n * 9, p.z + 38, y + n * 11 - f * 9, x + f * 13 - n * 9, p.z + 41, y + n * 13 + f * 9, 1.1, 1, c.stick, 0); }
    const M = E.meal, w = find(s, W), o = find(s, A); if (o && o.carry === 'pot') { const x = lerp(o.px, o.x, alpha) + cos(o.heading) * 15, y = lerp(o.py, o.y, alpha) + sin(o.heading) * 15; vessel(G, x, y, o.z + 27, 8.5, 12, c.iron, 0.6, c.stew); } if (!M || !M.laid) return;
    vessel(G, H.pot[0], H.pot[1], top, 8.5, 12, c.iron, 0.6 - 0.12 * (E.bowls[0] + E.bowls[1] + E.bowls[2]), c.stew); H.bowls.forEach((q, i) => { if ((i === 0 && w && w.carry === 'mug') || (i === 2 && o && o.carry === 'mug')) return; vessel(G, q[0], q[1], top, 5.4, 4.6, c.wood, E.bowls[i], c.stew); });
    if (M.wat && w && w.carry !== 'horse') { const q = [H.bowls[0][0] + ca * 9 * k, H.bowls[0][1] + sa * 9 * k]; cap(q, 0, top + 4, -2.6, 0, top + 4, 2.6, 1.7, 1.5, c.stick); cap(q, 0, top + 4.8, 2.8, 0, top + 7.6, 4, 1.1, 0.8, c.stick); for (const v of [-2.4, 2.4]) for (const e of [-0.9, 0.9]) cap(q, e, top + 3, v, e, top + 0.6, v, 0.6, 0.5, c.wood); } // the small horse stands beside his bowl
  }

  const done = (s) => !!s.evening && !!s.evening.over;
  WW.evening = { STEPS, T, WORDS, start, play, person, show, where, waits, done };
  if (WW.story) {
    const part = WW.story.part('evening', { title: 'The last quiet evening', light: 'evening', steps: STEPS.slice(), hints: { home: 'Your house is down the street.', goat: 'The pen is behind your house.' }, start(s) { start(s, { from: s.story.step, seen: s.story.seen, without: STEPS.filter((k) => !part.steps.includes(k)) }); WW.story.saw(s, 'begun'); }, done, // so that what is kept can be told from a beginning in the middle
      step(s) { const E = s.evening; if (!E) return; if (E.over) { WW.story.film('opening'); return; } /* it is over in this same step, and the film begins */ for (const k of E.seen) WW.story.saw(s, k); if (E.step !== s.story.step && part.steps.includes(E.step)) WW.story.go(s, E.step); } });
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
