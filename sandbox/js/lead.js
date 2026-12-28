/* The lead: the one person he follows tonight. By day somebody tells him of them, at night they go their way, and how it ends decides what the next one is like.
 * s.lead is null (he has heard of nobody yet) or, as plain data, what ROUND.md names: { mark, state, t, end, warned }. Only this file writes it, and WW.keep carries it from night to day to night (keep below). Besides that it holds
 * `knows` 'all' (who, where and when) or 'place' (only what the last one carried), `last` how it ended with the one before: { mark, end, told, found, night }, or null.
 * `answer` what the town does about it in the coming night, two things at most: company, men, lantern, shutter (ANSWER below).
 * And for this night alone: `id` of the person, once out; `said` how many of their lines are said, `told` 1 once the last one has begun, `wait` seconds until the next; `fear` for how long nobody has been near enough to help, and `cries` when the next cry for help is due, both since they were taken hold of; `near` for how many seconds the wolf has been close behind, or 99 once they know of him; `set` 1 once the answer of the town is there, and `door` the house behind whose shutters the bar falls when he comes near, or null.
 * An end can still change in the same night: whoever has talked and is let go can be killed after all.
 * Nothing in the game points at this person: no mark, no arrow, no count. In a part of the story and in Perkin's lane there is no lead, and nothing here is drawn.
 *
 * Who they are and which way they go is WW.MARKS and WW.marks (marks.js). Until that file is there, three plain people at the end of this one stand in for it. */
(function (root) {
  const WW = root.WW, S = WW.sim, geo = WW.geo, DT = WW.DT, { hypot, max, min } = Math, { emit, say } = S, FIRST = 'clerk';
  /* out: between these seconds of the night they set out. hold: held for so long they begin to talk, and caught again after `again`. cry: the first cry for help after so long, and one more every `cries` as long as somebody of the watch is close enough to hear it: then they hope, and say nothing. heard: how far a cry carries, in the open and through the walls of a room. near: so close, for `after` seconds, is following somebody. half: eaten so far counts as eaten. */
  const T = { out: [50, 90], hold: 3, again: 1, cry: 1, cries: 4, heard: [480, 220], near: 700, after: 8, half: 0.5 };
  const MARKS = () => WW.MARKS || STAND, marks = () => WW.marks || stand, of = (L) => MARKS()[L.mark];
  const night0 = { id: null, said: 0, told: 0, wait: 0, fear: 0, cries: 0, near: 0, set: 0, door: null }, fresh = (mark, warned, knows, last, answer) => ({ mark, state: 'known', t: 0, end: null, warned, knows, last: last || null, answer: answer || [] });
  /* How long a line stands: as long as it takes to read it. */
  const long = (l) => max(1.8, 0.9 + l.length * 0.055);
  function turn(s, state, end) { const L = s.lead; L.state = state; L.t = 0; if (end) L.end = end; emit(s, 'lead', { mark: L.mark, state, end: L.end }); }

  // ---- By day --------------------------------------------------------------------
  /* Does this one know of it? who: 'any', or one or more of an id, a job, a kind or a name, in a list or with | between them. */
  const knows = (who, o) => who === 'any' || [].concat(who).flatMap((q) => (typeof q === 'string' ? q.split('|') : q)).some((q) => q === 'any' || q === o.id || q === o.job || q === o.kind || q === o.name);
  /* Whoever knows of the next one says so at the end of what he has to say, and it counts once his last line is read out. */
  function listen(s) {
    const c = s.talk, L = s.lead, key = L ? L.mark : FIRST, M = MARKS()[key]; if (!c || !M || L && (L.state !== 'known' || L.knows === 'all')) return;
    if (!c.hint && c.lead === key) c.hint = key; /* crowd.js has let them speak of nothing else */ if (!c.hint) { const o = s.people.find((q) => q.id === c.id); if (!o || o.his || o.wild || !knows(M.hint.who, o)) { c.hint = 'none'; return; } c.hint = key; c.lines = c.lines.concat(M.hint.lines); if (c.by) c.by = c.by.concat(M.hint.lines.map(() => o.name)); }
    if (c.hint !== key || c.i < c.lines.length - 1) return; s.lead = Object.assign(fresh(key, L ? L.warned : 0, 'all', L && L.last, L && L.answer), night0); turn(s, 'known');
  }

  // ---- By night ------------------------------------------------------------------
  /* When they set out. No throw of the dice: the night is the same with them and without them until then. */
  const sets = (s) => T.out[0] + (T.out[1] - T.out[0]) * WW.dice(s.seed * 31 + s.night.n)();
  /* Has he got them, without having bitten? p.pin is that; as long as it is not there, whoever he only carries in his arms. */
  const holds = (p, id) => (p.pin ? p.pin.id === id : !!p.hold && p.hold.id === id && !p.hold.bit);
  const dead = (s) => { const L = s.lead, l = L.id === null ? null : s.dead.find((q) => q.id === L.id); return l ? (l.eaten >= T.half ? 'eaten' : 'killed') : null; };
  /* Held and not bitten. First they cry for help, and who hears it comes: guards.js and crowd.js listen for that. As long as somebody of the watch is close they hope, and only cry again. Where nobody comes fear is
   * stronger, and they begin to talk by themselves. Let go too early they still owe the rest, and go on with it when they are caught again. */
  const CRY = ['Help! The watch! Here!', 'Here! It’s got me!', 'Somebody! Help me!'];
  function begs(s, o, r) {
    const L = s.lead; say(s, o, CRY[(s.seed + (L.t | 0)) % CRY.length], 1.8); S.noise(s, o.x, o.y, r, 'scream', o.id); emit(s, 'scream', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id }); L.cries = L.t + T.cries; L.wait = max(L.wait, 1.8);
  }
  function talk(s, o) {
    const L = s.lead, l = of(L).talks, far = T.heard[geo.room(o.x, o.y, o.z || 0) ? 1 : 0], hope = s.guards.some((g) => g.hp > 0 && g.mode !== 'gone' && !g.held && hypot(g.x - o.x, g.y - o.y) < far);
    L.wait -= DT; if (L.said < l.length && L.t >= L.cries && (hope || L.cries === T.cry)) begs(s, o, far); if (hope) return; L.fear += DT; if (L.fear < (L.said ? T.again : T.hold) || L.wait > 0 || L.said >= l.length) return;
    const line = l[L.said++]; L.wait = long(line); say(s, o, line, L.wait); if (L.said === l.length) L.told = 1;
  }
  // ---- The town answers ----------------------------------------------------------
  /* Two things at most, and each can be seen or heard by whoever comes near. company: they do not walk alone (WW.marks.put does that, by `warned`). men: the watch stands at the door they are on their way to, one man, or two when the last one was eaten.
   * lantern: lights burn in that street from the first minute on. shutter: that house is barred for the night, and one hears the bar fall when the wolf comes near. */
  const ANSWER = ['company', 'men', 'lantern', 'shutter'], bar = 230;
  const goal = (L) => { const W = of(L).walk; return place(W[W.length - 1]); };
  /* A place by its name, in geo.world.spots or among the rooms. */
  const place = (q) => geo.world.spots[q.at] || geo.world.rooms.find((r) => r.kind === q.at);
  const doorOf = (x, y) => { let b = null, bd = 1e9; for (const q of WW.mod.crowd.plan().doors) { const e = hypot(q.x - x, q.y - y); if (e < bd) { bd = e; b = q; } } return b; };
  function answers(s) {
    const L = s.lead, q = goal(L); L.set = 1; if (!q) return; if (L.answer.includes('men')) WW.guardDoor(s, q.x, q.y, L.last && L.last.end === 'eaten' ? 2 : 1); if (L.answer.includes('lantern')) WW.light(s, q.x, q.y);
    if (L.answer.includes('shutter')) { const d = doorOf(q.x, q.y); s.town.shut[d.h] = 1e9; L.door = d.i; }
  }
  /* The bar falls once, when he is close enough to hear it. */
  function barred(s) { const L = s.lead, p = s.player, d = WW.mod.crowd.plan().doors[L.door]; if (hypot(d.dx - p.x, d.dy - p.y) > bar) return; L.door = null; emit(s, 'shut', { x: d.dx, y: d.dy, z: 60, h: d.h }); }

  WW.mod.lead = {
    init(s) {
      let L = s.lead; if (!L || !MARKS()[L.mark]) { s.lead = null; return; } if (L.state === 'over' && L.id === undefined && L.last && L.last.mark === L.mark && L.last.end !== 'away') L = onward(L.last) || L; // kept while there was no next one yet
      s.lead = Object.assign({ answer: [] }, night0, L);
    },
    step(s) {
      if (s.mode === 'day') { listen(s); return; } const L = s.lead, p = s.player; if (!L) return; L.t += DT; if (L.state === 'known' && !L.set) answers(s); if (L.door !== null && p.form === 'wolf') barred(s);
      if (L.state === 'known') { if (s.night.t >= sets(s)) { L.id = marks().put(s, L.mark, L.warned); turn(s, 'out'); } return; } if (L.id === null) return; if (marks() === stand) stand.mates(s);
      const end = dead(s); if (end) { if (end !== L.end) { s.said = s.said.filter((q) => q.id !== L.id); turn(s, 'over', end); } return; } if (L.state === 'over') return;
      const o = marks().where(s); if (!o || o.mode === 'in' || o.mode === 'gone') { turn(s, 'over', L.told ? 'talked' : 'away'); return; }
      if (p.form === 'wolf' && L.near < 99) { if ((o.mode === 'startle' || o.mode === 'flee') && !o.gen || o.held || o.mark && o.mark.saw) L.near = 99; else if (hypot(o.x - p.x, o.y - p.y) < T.near) L.near = min(98, L.near + DT); }
      const has = holds(p, L.id); if (has !== (L.state === 'held')) { turn(s, has ? 'held' : 'out'); L.fear = 0; L.cries = T.cry; } if (has) talk(s, o);
    },
  };

  // ---- From one night to the next --------------------------------------------------
  /* What of it goes with him, at whatever moment the night or the day ends. Whoever is still on the way at dawn has got away, and somebody he has not followed at all goes the same way tomorrow as if nothing had been.
   * talked: he knows all about the next one, who is warned, has company, and a light burns in the street. killed, eaten: he knows a place, and if the body was found the next one has company and the watch stands at the door. If it was hidden well nobody is warned.
   * away: the same one again, more careful each time, and at last behind a barred door. Without a next one, or while nobody has made that one yet, it stays over, and goes on by itself on the day the next one is there (init). */
  function onward(l) { const M = MARKS()[l.mark], k = M && M.next; if (!k || !MARKS()[k]) return null; return fresh(k, l.end === 'talked' || l.found ? 1 : 0, l.told ? 'all' : 'place', l, l.end === 'talked' ? ['company', 'lantern'] : l.found ? ['company', 'men'] : []); }
  function keep(s) {
    const L = s.lead; if (!L) return null; const bare = (o) => ({ mark: o.mark, state: o.state, t: 0, end: o.end, warned: o.warned, knows: o.knows, last: o.last, answer: o.answer }); if (s.mode === 'day' || s.story || L.state === 'known' || L.id === null) return bare(L);
    const end = dead(s) || (L.told ? 'talked' : 'away'), body = s.dead.find((q) => q.id === L.id), found = !!body && body.found !== null, last = { mark: L.mark, end, told: L.told, found, night: s.night.n };
    if (end === 'away') { if (L.near < T.after) return fresh(L.mark, L.warned, L.knows, L.last, L.answer); const n = min(2, L.warned + 1); return fresh(L.mark, n, L.knows, last, n > 1 ? ['company', 'shutter'] : ['company']); }
    return onward(last) || Object.assign(bare(L), { state: 'over', end, last, answer: [] });
  }
  // ---- In words --------------------------------------------------------------------
  const the = (M) => M.trade.replace(/^an? /, 'the '), whole1 = (M) => M.name + ', ' + the(M) + ',', cap = (t) => t[0].toUpperCase() + t.slice(1), before = (L) => Object.values(MARKS()).find((M) => M.next === L.mark);
  /* What he has out of this one: the end of what was said, or what the dead one carried. */
  const out1 = (M, told) => (told ? cap(the(M)) + ' said: “' + M.talks.slice(-2).join(' ') + '”' : 'You looked through what ' + the(M) + ' carried. ' + M.carries.line);
  /* The morning after, a line each. town: what is known of it. got: what he has got out of it. Both are empty when there was nobody, or he let them be. */
  function morning(s) {
    const L = s.lead, none = { town: '', got: '' }; if (!L || s.mode === 'day' || s.story || L.state === 'known' || L.id === null) return none; const M = of(L), body = s.dead.find((q) => q.id === L.id), N = whole1(M);
    if (body) return { town: body.found === null ? N + ' did not come home. Nobody knows why.' : (body.eaten >= T.half ? 'They have found what is left of ' : 'They have found ') + N.slice(0, -1) + ', ' + geo.placeName(body.x, body.y) + '. The watch will look harder now.', got: out1(M, L.told) };
    if (L.told) return { town: N + ' lives, and has told everybody what it was.', got: out1(M, 1) }; if (L.near < T.after) return none;
    return { town: N + (L.near === 99 ? ' got away, and has told them what was there.' : ' got home, and says that something walked behind.'), got: 'You have learnt nothing from ' + the(M) + '.' };
  }
  /* What he knows now, for the pause page: two lines at most, and never what to do. */
  function says(s) {
    const L = s.lead; if (s.story || s.lane) return []; if (!L) return ['You have heard of nobody yet. People talk by day.']; const M = of(L), B = before(L);
    if (L.state === 'over') { const told = L.id === null ? L.last && L.last.told : L.told, end = L.end; return end === 'away' ? ['You have learnt nothing from ' + the(M) + '.'] : [out1(M, told)]; }
    if (L.told) return [out1(M, 1)]; if (L.knows === 'place' && B) return [out1(B, 0), 'Who it is, and when, you do not know.'];
    return L.last && L.last.told && B && L.last.mark === B.key ? [out1(B, 1)] : [M.hint.lines[0], ...M.hint.lines.slice(1).slice(-1)] /* who, and where and when */.map((l) => '“' + l + '”');
  }

  /* Is what the browser has kept a lead? */
  const ENDS = ['talked', 'killed', 'eaten', 'away'], whole = (v, a, b) => typeof v === 'number' && v % 1 === 0 && v >= a && v <= b;
  const good = (L) => typeof L.mark === 'string' && (L.state === 'known' && L.end === null || L.state === 'over' && ENDS.includes(L.end)) && Number.isFinite(L.t) && whole(L.warned, 0, 2) && ['all', 'place'].includes(L.knows) && [L.answer || []].every((l) => Array.isArray(l) && l.length <= 2 && l.every((k) => ANSWER.includes(k)))
    && (L.last === null || !!L.last && typeof L.last.mark === 'string' && ENDS.includes(L.last.end) && whole(L.last.told, 0, 1) && typeof L.last.found === 'boolean' && whole(L.last.night, 1, 1e6));

  // ---- Until marks.js is there -----------------------------------------------------
  /* Three plain people, in the shape ROUND.md gives them. `at` is the name of a place in geo.world.spots, `s` the seconds they stay there and `act` what they do meanwhile. */
  const STAND = {
    clerk: { key: 'clerk', name: 'Edric Somer', trade: 'a clerk', hint: { who: 'any', lines: ['The clerk wrote five for the tanners’ yards. I helped to carry them. Three.', 'He takes that book from the market to the church, soon after the bell. Every night.'] },
      walk: [{ at: 'market', act: 'look', s: 30 }, { at: 'steward', act: 'wait', s: 30 }, { at: 'church', act: 'pray', s: 18 }], company: { name: 'Hamo Trigg', kind: 'porter' },
      talks: ['It says five. I write five.', 'I never saw who sends it. Plain wax. It comes with the carter.', 'He stands behind the steward’s house. After the bell.'], carries: { what: 'book', line: 'A book. The steward’s yard, on every page. No name and no hour.' }, next: 'carter' },
    carter: { key: 'carter', name: 'Colin Rudge', trade: 'a carter', hint: { who: 'any', lines: ['Rudge drives when nobody else may. He sees to his horses first, by the guildhall.', 'Then he goes round to the steward’s. Soon after the bell.'] },
      walk: [{ at: 'hall', act: 'work', s: 30 }, { at: 'market', act: 'look', s: 25 }, { at: 'kitchen', act: 'work', s: 15 }, { at: 'steward', act: 'wait', s: 35 }], company: { name: 'Jordan Beck', kind: 'carter' },
      talks: ['Same wax on the next manor. And the one past that.', 'I drive what is loaded. I don’t look.', 'He salts it. The man from the cold kitchen. He’s there after the bell.'], carries: { what: 'key', line: 'A key with a tag on it. The cold kitchen.' }, next: 'kitchen' },
    kitchen: { key: 'kitchen', name: 'Wystan Tabor', trade: 'a cook', hint: { who: 'any', lines: ['There’s a man in that kitchen behind the steward’s. There’s never a fire.', 'He goes out soon after the bell. With salt on his sleeves.'] },
      walk: [{ at: 'kitchen', act: 'work', s: 30 }, { at: 'market', act: 'wait', s: 35 }, { at: 'church', act: 'pray', s: 25 }], company: { name: 'Piers Sallow', kind: 'porter' },
      talks: ['I salt what I’m told to salt.', 'They’ve told me to make a place ready. A small one.', 'It’s for the child. The one next door to you.'], carries: { what: 'list', line: 'A list. One line on it is not ticked yet. The house next to yours.' }, next: null },
  };
  /* They are moved with the plans of crowd.js, and `owes` keeps its crowd from giving them anything else to do. `errand` is what is theirs alone: { leg, stop, wait } the stop they are on the way to, whether they stand there, and until when they stay in a house; and for whoever goes along { of, trail }, with whom and in which steps. */
  const ID = { clerk: 99979, carter: 99978, kitchen: 99977 }, KIND = { clerk: 'clerk', carter: 'carter', kitchen: 'porter' }, spot = place, along = (c) => !!c.errand && c.errand.of !== undefined, stand = {
    put(s, key, warned) {
      const M = STAND[key], C = WW.mod.crowd, a = spot(M.walk[0]), d = doorOf(a.x, a.y);
      const o = C.kit.figure(s, { id: ID[key], kind: KIND[key], look: 31 + ID[key] % 7, name: M.name, home: null, kin: [] }, 'mark'); C.kit.set(o, d.x, d.y); Object.assign(o, { mark: key, owes: 1, errand: { leg: 0, stop: 0, wait: 0 }, heading: d.out }); s.people.push(o); emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); this.way(s, o);
      if (warned) { const c = C.kit.figure(s, { id: ID[key] - 10, kind: M.company.kind, look: 47 + ID[key] % 7, name: M.company.name, home: null, kin: [] }, 'mate'); C.kit.set(c, d.x - 12, d.y + 12); Object.assign(c, { owes: 1, errand: { of: o.id, trail: [] }, heading: d.out, carry: 'staff', nerve: 0.8 /* he calls for the watch */, plan: 'hold', stay: 1e9 /* until the first step of it */ }); s.people.push(c); } return o.id;
    },
    /* Whoever goes with them walks in their steps, a pace behind, and stands where they stand. When there is nobody to go with any more they go into the nearest house. */
    mates(s) { for (const c of s.people) if (along(c)) this.beside(s, c, s.people.find((q) => q.id === c.errand.of && q.hp > 0)); if (s.people.some((c) => along(c) && c.mode === 'in')) s.people = s.people.filter((c) => !(along(c) && c.mode === 'in')); },
    beside(s, c, o) {
      if (c.mode !== 'walk' || c.maim > 0 || c.held) return; if (!o) { if (c.plan !== 'go' || c.then !== 'in') { const d = doorOf(c.x, c.y); Object.assign(c, { plan: 'go', act: 'walk', goal: [d.x, d.y], door: d.i, then: 'in', post: null, path: null }); } return; }
      if (o.mode !== 'walk' && o.mode !== 'in') return; const l = c.errand.trail, near = (q, r) => hypot(q[0] - c.x, q[1] - c.y) < r; if (!l.length || hypot(o.x - l[l.length - 1][0], o.y - l[l.length - 1][1]) > 24) l.push([o.x, o.y]); if (l.length > 40) l.splice(0, l.length - 1); while (l.length > 1 && near(l[0], 22)) l.shift();
      const e = hypot(o.x - c.x, o.y - c.y); c.pacek = e > 70 ? 1.5 : 1.05; if (e < 46) { if (c.plan !== 'hold') Object.assign(c, { plan: 'hold', act: 'look', stay: 1e9, t: 0, speed: 0, path: null }); } else { if (c.plan !== 'go') c.path = null; Object.assign(c, { plan: 'go', act: 'walk', goal: l[0], then: 'mate', post: null, door: null }); }
    },
    way(s, o) { const q = spot(STAND[o.mark].walk[o.errand.leg]); Object.assign(o, { plan: 'go', act: 'walk', goal: [q.x, q.y], then: 'stop', post: null, door: null, path: null }); o.errand.stop = 0; },
    /* Gives the person, or null once they are where they wanted to be, or behind a door for fear of the wolf. Whoever only ran because others did comes out again. */
    where(s) {
      const o = s.people.find((q) => q.id === s.lead.id); if (!o) return null; const W = STAND[o.mark].walk;
      if (o.mode === 'in') { if (o.errand.leg < W.length && o.gen && !o.cut && !(o.maim > 0)) { if (!o.errand.wait) o.errand.wait = s.time + 12; else if (s.time > o.errand.wait) { o.mode = 'walk'; o.gen = o.errand.wait = 0; this.way(s, o); } return Object.assign({}, o, { mode: 'walk' }); } s.people = s.people.filter((q) => q !== o); return null; }
      if (o.mode !== 'walk' || o.maim > 0 || o.held || !o.plan) return o; if (o.plan === 'go' && o.then === 'stop') return o; const q = spot(W[o.errand.leg]);
      if (!o.errand.stop) { if (hypot(q.x - o.x, q.y - o.y) > 40) { this.way(s, o); return o; } o.errand.stop = 1; Object.assign(o, { plan: 'hold', act: W[o.errand.leg].act, stay: 1e9, t: 0, speed: 0, face: q.a }); }
      else if (o.plan !== 'hold') o.errand.stop = 0; else if (o.t > W[o.errand.leg].s) { if (++o.errand.leg < W.length) this.way(s, o); else { s.people = s.people.filter((q) => q !== o); return null; } } return o;
    },
  };

  WW.lead = { TUNE: T, ANSWER, STAND, FIRST, marks: MARKS, goal, morning, says, keep, good, long };
})(typeof globalThis !== 'undefined' ? globalThis : window);
