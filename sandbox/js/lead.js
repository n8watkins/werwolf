/* The lead: the one person he follows tonight. By day somebody tells him of them, at night they go their way, and how it ends decides what the next one is like.
 * s.lead is null (he has heard of nobody yet) or, as plain data, what ROUND.md names: { mark, state, t, end, warned }. Only this file writes it, and WW.keep carries it from night to day to night (keep below). Besides that it holds
 * `knows` 'all' (who, where and when) or 'place' (only what the last one carried), `last` how it ended with the one before: { mark, end, told, found, night }, or null.
 * `answer` what the town does about it in the coming night, two things at most: company, men, lantern, shutter (ANSWER below).
 * `thing` 0 nobody has said who has something of theirs, 1 he knows who has it, 2 he has it: then their scent leads him (scent.js). He never has more than the one, and it is of no use once they are dead or have talked. `smelt` how many places on their way he has found, 0 to 3. Both may be missing: that is 0.
 * And for this night alone: `id` of the person, once out; `said` how many of their lines are said, `told` 1 once the last one has begun, `wait` seconds until the next; `fear` for how long nobody has been near enough to help, and `cries` when the next cry for help is due, both since they were taken hold of; `near` for how many seconds the wolf has been close behind, or 99 once they know of him; `set` 1 once the answer of the town is there, and `door` the house behind whose shutters the bar falls when he comes near, or null.
 * An end can still change in the same night: whoever has talked and is let go can be killed after all.
 * Nothing in the game points at this person: no mark, no arrow, no count. In a part of the story and in Perkin's lane there is no lead, and nothing here is drawn.
 *
 * Who they are and which way they go is WW.MARKS and WW.marks (marks.js). */
(function (root) {
  const WW = root.WW, S = WW.sim, geo = WW.geo, DT = WW.DT, { hypot, max, min, atan2, cos, sin } = Math, { emit, say } = S, FIRST = 'clerk';
  /* out: between these seconds of the night they set out. hold: held for so long they begin to talk, and caught again after `again`. cry: the first cry for help after so long, and one more every `cries` as long as somebody of the watch is close enough to hear it: then they hope, and say nothing. on: how much of that counts while they are dragged along, hidden: and in a place where little of it is heard (WW.wary.hush). heard: how far a cry carries, in the open and through the walls of a room. warned: and when he has told them to make no noise, and they have nobody to hope for. near: so close, for `after` seconds, is following somebody. half: eaten so far counts as eaten. smelt: so much sooner for each of the places on the way where he has smelled what happened: he knows it already, and they feel that. beside: so far from somebody he begins a day (meet). relief: at this second of the night whoever keeps watch at the door they set out from goes to another corner, and so long after they are gone he comes back. */
  const T = { out: [50, 90], hold: 3, again: 1, on: 0.5, hidden: 1.8, cry: 1, cries: 4, heard: [480, 220], warned: 240, near: 700, after: 8, half: 0.5, beside: 52, relief: [22, 75], ask: 1, smelt: 0.6 };
  const VOICE = WW.CONFIG.instincts.voice, cry = (s) => WW.knack(s, 'voice', VOICE.cry, T.cry); // with his own voice (instincts.js) they talk sooner and cry out later
  const of = (L) => WW.MARKS[L.mark];
  const night0 = { heard: 0, id: null, said: 0, told: 0, wait: 0, fear: 0, cries: 0, near: 0, set: 0, door: null }, own = (o) => Object.assign({}, o.thing ? { thing: o.thing } : null, o.smelt ? { smelt: o.smelt } : null), fresh = (mark, warned, knows, last, answer) => ({ mark, state: 'known', t: 0, end: null, warned, knows, last: last || null, answer: answer || [] });
  /* How long a line stands: as long as it takes to read it. */
  const long = (l) => max(1.5, 0.5 + l.length * 0.046);
  function turn(s, state, end) { const L = s.lead; L.state = state; L.t = 0; if (end) L.end = end; emit(s, 'lead', { mark: L.mark, state, end: L.end }); }

  // ---- By day --------------------------------------------------------------------
  /* Does this one know of it? who: 'any', or one or more of an id, a job, a kind or a name, in a list or with | between them. */
  const knows = (who, o) => who === 'any' || [].concat(who).flatMap((q) => (typeof q === 'string' ? q.split('|') : q)).some((q) => q === 'any' || q === o.id || q === o.job || q === o.kind || q === o.name);
  /* Has this one something of theirs? Not whoever has just named them: it is somebody else each time. */
  const has = (s, o) => { const L = s.lead, M = L && WW.MARKS[L.mark], q = M && M.scent, f = q && q.by && geo.world.spots[q.by]; return !!q && s.mode === 'day' && !s.story && L.state === 'known' && L.thing === 1 && L.by !== o.id && !o.mark && !o.tour && (!o.his) && knows(q.who, o) && (!f || hypot(o.x - f.x, o.y - f.y) < q.near); };
  /* What somebody has to say of tonight's one before anything else, for crowd.js: he gives him the thing; or Tom knows already who it is, and hears who has something of theirs. null: nothing. */
  function tells(s, o) {
    const L = s.lead, M = L && WW.MARKS[L.mark]; if (!M || s.mode !== 'day' || s.story || L.state !== 'known') return null; if (has(s, o)) return o.wash && !s.town.wash.met ? null /* first she has something else to say, and then this (listen) */ : { id: 'scent-' + L.mark, key: L.mark, lines: M.scent.lines };
    return L.knows === 'all' && !L.thing && !o.wash && !o.his && !o.tour && knows(M.hint.who, o) ? { id: 'where-' + L.mark, key: L.mark, lines: [M.scent.where] } : null;
  }
  /* By day, as long as it is the clerk he is after: a woman who has stood in the line before his stool has something to say of him too. */
  const line = (s) => !!s.lead && s.mode === 'day' && !s.story && s.lead.mark === 'clerk' && s.lead.state === 'known' && s.lead.knows === 'all';
  /* Whoever knows of the next one says so at the end of what he has to say, and it counts once his last line is read out. */
  function listen(s) {
    const c = s.talk, L = s.lead, key = L ? L.mark : FIRST, M = WW.MARKS[key]; if (c && M && L && L.state === 'known' && L.knows === 'all' && L.thing !== 2) {
      if (!c.gives) { const o = s.people.find((q) => q.id === c.id), t = /^(scent|where)-/.exec(c.what || ''); if (t) c.gives = t[1]; else if (o && has(s, o)) { c.gives = 'scent'; c.lines = c.lines.concat(M.scent.lines); if (c.by) c.by = c.by.concat(M.scent.lines.map(() => o.name)); } else c.gives = 'none'; }
      if (c.gives !== 'none' && c.i === c.lines.length - 1) { L.thing = c.gives === 'scent' ? 2 : 1; if (L.thing === 1) L.by = c.id; else emit(s, 'gift', { key, name: M.scent.thing, line: WW.script.line('thing-1') }); } return;
    }
    if (!c || !M || L && (L.state !== 'known' || L.knows === 'all')) return;
    if (!c.hint && c.lead === key) c.hint = key; /* crowd.js has let them speak of nothing else */ if (!c.hint) { const o = s.people.find((q) => q.id === c.id); if (!o || o.his || o.wild || !knows(M.hint.who, o)) { c.hint = 'none'; return; } c.hint = key; c.lines = c.lines.concat(M.hint.lines); if (c.by) c.by = c.by.concat(M.hint.lines.map(() => o.name)); }
    if (c.hint !== key || c.i < c.lines.length - 1) return; s.lead = Object.assign(fresh(key, L ? L.warned : 0, 'all', L && L.last, L && L.answer), { thing: 1, by: c.id }, night0); turn(s, 'known');
  }

  /* Whoever has played a night and still heard of nobody begins the next day beside somebody who can tell him, in the market: rather one who stands there than one who is going by. He is set down before that one's face, where nobody else is nearer. main.js asks for it. */
  function meet(s) {
    const p = s.player, l = s.people.filter((o) => o.mode === 'walk' && o.name && !o.wild && !o.his && !o.tour && o.job !== 'watch' && knows(WW.MARKS[FIRST].hint.who, o) && !geo.room(o.x, o.y, o.z)).map((o) => [hypot(o.x - p.x, o.y - p.y) + (o.plan === 'hold' ? 0 : 1e4), o]).sort((a, b) => a[0] - b[0]);
    for (const [, o] of l) for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const x = o.x + cos(o.heading + k) * T.beside, y = o.y + sin(o.heading + k) * T.beside; if (!geo.free(x, y) || !geo.clear(x, y, p.r, geo.world.ground(x, y), p.tall) || s.people.some((q) => q !== o && q.mode === 'walk' && hypot(q.x - x, q.y - y) < T.beside + 12)) continue;
      p.x = p.px = x; p.y = p.py = y; p.z = p.pz = geo.world.ground(x, y); p.heading = atan2(o.y - y, o.x - x); return o.id;
    }
    return 0;
  }

  // ---- By night ------------------------------------------------------------------
  /* When they set out. No throw of the dice: the night is the same with them and without them until then. */
  const sets = (s) => T.out[0] + (T.out[1] - T.out[0]) * WW.dice(s.seed * 31 + s.night.n)();
  /* Has he got them, without having bitten? p.pin is somebody pressed to the ground; whoever he carries in his arms counts the same, he may take them where nobody hears them. */
  const along = (p, id) => !!p.drag && p.drag.id === id;
  const holds = (p, id) => along(p, id) || (p.pin ? p.pin.id === id : !!p.hold && p.hold.id === id && !p.hold.bit);
  const dead = (s) => { const L = s.lead, l = L.id === null ? null : s.dead.find((q) => q.id === L.id); return l ? (l.eaten >= T.half ? 'eaten' : 'killed') : null; };
  /* Held and not bitten. First they cry for help, and who hears it comes: guards.js and crowd.js listen for that. As long as somebody of the watch is close they hope, and only cry again. Where nobody comes fear is
   * stronger, and they begin to talk by themselves. Let go too early they still owe the rest, and go on with it when they are caught again. */
  const CRY = ['Help! The watch! Here!', 'Here! It’s got me!', 'Somebody! Help me!'], pick = (l, n) => l[((n % l.length) + l.length) % l.length];
  /* What he cries: for help, as long as somebody could come. With nobody near it is only fear, and no watchman runs for that from the next street. */
  const cries = (s, L, hope) => pick(hope ? CRY : of(L).begs, s.seed + (L.t | 0));
  function begs(s, o, r, long1, hope) { // long1: so long it takes before he says anything else. Where nobody hears it he breaks off
    const L = s.lead; say(s, o, cries(s, L, hope), hope ? long1 : max(long1, 1.5)); S.noise(s, o.x, o.y, r, 'scream', o.id); emit(s, 'scream', { x: o.x, y: o.y, z: (o.z || 0) + 60, id: o.id }); L.cries = L.t + T.cries; L.wait = max(L.wait, long1);
  }
  function talk(s, o) {
    const L = s.lead, l = of(L).talks, quiet = geo.room(o.x, o.y, o.z || 0) ? 0 : WW.wary ? WW.wary.hush(s, o) : 1, far = quiet ? T.heard[0] * quiet : T.heard[1], own = WW.knack(s, 'voice', 1, 0), hope = s.guards.some((g) => g.hp > 0 && g.mode !== 'gone' && !g.held && hypot(g.x - o.x, g.y - o.y) < far);
    L.wait -= DT; if (L.said && L.said < l.length && L.asks !== L.said && L.wait <= T.ask && WW.aloud) { L.asks = L.said; const w = L.said === 1 && L.mark === 'clerk' ? 'who' : L.said === 2 ? 'more' : ''; if (w) WW.aloud.speak(s, w); } /* he asks on, while the last words are still in the air */
    if (along(s.player, o.id)) { if (!hope) L.fear += DT * T.on; return; } /* dragged along: he cries by himself (moves.js), and it wears him down */ if (L.said < l.length && L.t >= L.cries && (hope || L.cries === cry(s) && !(own && L.said))) begs(s, o, hope || s.player.hunted > 0 ? far : min(far, T.warned), quiet < 1 && !hope ? 0.9 : 1.8, hope); if (hope) return; L.fear += DT * (quiet < 1 ? T.hidden : 1); if (!own && L.cries === T.cry /* the first cry comes before the first word */ || L.fear < (L.said ? T.again : (own ? VOICE.talk : T.hold) - T.smelt * (L.smelt || 0)) || L.wait > 0 || L.said >= l.length) return;
    const line = l[L.said++]; L.wait = long(line); say(s, o, line, L.wait); if (L.said === l.length) L.told = 1;
  }
  // ---- The town answers ----------------------------------------------------------
  /* Two things at most, and each can be seen or heard by whoever comes near. company: they do not walk alone (WW.marks.put does that, by `warned`). men: the watch stands at the door they are on their way to, one man, or two when the last one was eaten.
   * lantern: lights burn in that street from the first minute on. shutter: that house is barred for the night, and one hears the bar fall when the wolf comes near. */
  const ANSWER = ['company', 'men', 'lantern', 'shutter'], bar = 230;
  /* A place by its name, in geo.world.spots or among the rooms. */
  const place = (q) => geo.world.spots[q.at] || geo.world.rooms.find((r) => r.kind === q.at);
  /* The house door their way ends at, and x, y before it in the street: the last place itself may be a yard, where no street and no light is. */
  const goal = (L) => { const W = of(L).walk, q = place(W[W.length - 1]); let b = null, bd = 1e9; if (q) for (const d of WW.mod.crowd.plan().doors) { const e = hypot(d.x - q.x, d.y - q.y); if (e < bd) { bd = e; b = d; } } return b; };
  function answers(s) {
    const L = s.lead, d = goal(L); L.set = 1; if (!d) return; if (L.answer.includes('men')) WW.guardDoor(s, d.x, d.y, L.last && L.last.end === 'eaten' ? 2 : 1); if (L.answer.includes('lantern')) WW.light(s, d.x, d.y);
    if (L.answer.includes('shutter')) { s.town.shut[d.h] = 1e9; L.door = d.i; }
  }
  /* The bar falls once, when he is close enough to hear it. */
  function barred(s) { const L = s.lead, p = s.player, d = WW.mod.crowd.plan().doors[L.door]; if (hypot(d.dx - p.x, d.dy - p.y) > bar) return; L.door = null; emit(s, 'shut', { x: d.dx, y: d.dy, z: 60, h: d.h }); }

  /* The door they set out from is not watched at that hour: the watch changes. L.set: 1 the town has answered, 2 he has been relieved, 3 he is on his way back. */
  function relief(s, L) {
    if (L.set === 2 ? L.state !== 'out' || L.t < T.relief[1] : L.set !== 1 || L.state !== 'known' || s.night.t < T.relief[0]) return; const W = of(L).walk, a = place(W[0]), b = place(W[1]); if (a && b) WW.relieve(s, a.x, a.y, b.x, b.y, L.set === 2); L.set++;
  }
  WW.mod.lead = {
    init(s) {
      let L = s.lead; if (!L || !WW.MARKS[L.mark]) { s.lead = null; return; } if (L.state === 'over' && L.id === undefined && L.last && L.last.mark === L.mark && L.last.end !== 'away') L = onward(L.last) || L; // kept while there was no next one yet
      s.lead = Object.assign({ answer: [] }, night0, L); if (s.mode !== 'day' && L.said === undefined && L.last && L.last.mark === L.mark && L.last.said) s.lead.said = L.last.said; // what he has said another night he has said: he only owes the rest
    },
    step(s) {
      if (s.mode === 'day') { if (WW.instincts) WW.instincts.hears(s); listen(s); return; } const L = s.lead, p = s.player; if (!L) return; L.t += DT; if (L.state === 'known' && !L.set) answers(s); relief(s, L); if (L.door !== null && p.form === 'wolf') barred(s);
      if (L.state === 'known') { if (s.night.t >= sets(s)) { L.id = WW.marks.put(s, L.mark, L.warned); turn(s, 'out'); } return; } if (L.id === null) { if (L.state === 'over' && !L.set && L.answer.length && L.last && L.last.night === s.night.n - 1) answers(s); return; }
      const end = dead(s); if (end) { if (end !== L.end) { s.said = s.said.filter((q) => q.id !== L.id); turn(s, 'over', end); } return; } if (L.state === 'over') return;
      const o = WW.marks.where(s); if (!o || o.mode === 'in' || o.mode === 'gone') { turn(s, 'over', L.told ? 'talked' : 'away'); return; }
      if (p.form === 'wolf' && L.near < 99) { if ((o.mode === 'startle' || o.mode === 'flee') && !o.gen || o.held || o.mark && o.mark.saw) L.near = 99; else if (hypot(o.x - p.x, o.y - p.y) < T.near) L.near = min(98, L.near + DT); }
      const has = holds(p, L.id); if (has !== (L.state === 'held')) { turn(s, has ? 'held' : 'out'); L.fear = 0; L.cries = cry(s); } if (has) talk(s, o);
    },
  };

  // ---- From one night to the next --------------------------------------------------
  /* What of it goes with him, at whatever moment the night or the day ends. Whoever is still on the way at dawn has got away, and somebody he has not followed at all goes the same way tomorrow as if nothing had been.
   * talked: he knows all about the next one, who is warned, has company, and a light burns in the street. killed, eaten: he knows a place, and if the body was found the next one has company and the watch stands at the door. If it was hidden well nobody is warned.
   * away: the same one again, more careful each time, and at last behind a barred door. Without a next one, or while nobody has made that one yet, it stays over, and goes on by itself on the day the next one is there (init). */
  function onward(l) { const M = WW.MARKS[l.mark], k = M && M.next; if (!k || !WW.MARKS[k]) return null; /* what he has of the last one is left behind */ return fresh(k, l.end === 'talked' || l.found ? 1 : 0, l.told ? 'all' : 'place', l, l.end === 'talked' ? ['company', 'lantern'] : l.found ? ['company', 'men'] : []); }
  function keep(s) {
    const L = s.lead; if (!L) return null; const bare = (o) => ({ mark: o.mark, state: o.state, t: 0, end: o.end, warned: o.warned, knows: o.knows, last: o.last, answer: o.answer, ...own(o) }); if (s.mode === 'day' || s.story || L.state === 'known' || L.id === null) return bare(L);
    const end = dead(s) || (L.told ? 'talked' : 'away'), body = s.dead.find((q) => q.id === L.id), found = !!body && body.found !== null, last = { mark: L.mark, end, told: L.told, found, night: s.night.n };
    if (end === 'away' && L.said) last.said = L.said; if (end === 'away') { if (L.near < T.after) return Object.assign(fresh(L.mark, L.warned, L.knows, L.last, L.answer), own(L)); const n = min(2, L.warned + 1); return Object.assign(fresh(L.mark, n, L.knows, last, n > 1 ? ['company', 'shutter'] : ['company']), own(L)); }
    const over = onward(last) || Object.assign(bare(L), { state: 'over', end, last, answer: end === 'talked' ? ['men', 'lantern'] : [] }); if (over.state === 'over') { delete over.thing; delete over.smelt; } return over; // of the last of them nobody comes after: what it costs is seen at his door the next night
  }
  // ---- In words --------------------------------------------------------------------
  const the = (M) => M.trade.replace(/^an? /, 'the '), whole1 = (M) => M.name + ', ' + the(M) + ',', cap = (t) => t[0].toUpperCase() + t.slice(1), before = (L) => Object.values(WW.MARKS).find((M) => M.next === L.mark);
  /* What he has out of this one: the end of what was said, or what the dead one carried. */
  const out1 = (M, told) => (told ? cap(the(M)) + ' said: “' + M.talks.slice(-2).join(' ') + '”' : 'You looked through what ' + the(M) + ' carried. ' + M.carries.line);
  /* After the last of them nobody else comes. That is said in one line, and then it is quiet: the next days and nights are ordinary ones. */
  const leads = (M, told) => (M.next ? '' : 'What ' + M.name + (told ? ' said' : ' carried') + ' leads to your own village.');
  const NOBODY = 'You have heard of nobody yet. People talk by day.';
  /* The morning after, a line each. town: what is known of it. got: what he has got out of it. last: where the last of them leads to, or ''. All are empty when he let them be. Whoever has heard of nobody is told where one hears of somebody. */
  function morning(s) {
    const L = s.lead, none = { town: '', got: '', last: '' }; if (s.mode === 'day' || s.story || s.lane || s.free) return none; /* a free hunt (menu.js) follows nobody */ if (!L) return { town: '', got: NOBODY, last: '' }; if (L.state === 'known' || L.id === null) return none; const M = of(L), body = s.dead.find((q) => q.id === L.id), N = whole1(M);
    if (body) return { town: body.found === null ? N + ' did not come home. Nobody knows why.' : (body.eaten >= T.half ? 'They have found what is left of ' : 'They have found ') + N.slice(0, -1) + ', ' + geo.placeName(body.x, body.y) + '. The watch will look harder now.', got: out1(M, L.told), last: leads(M, L.told) };
    if (L.told) return { town: N + ' lives, and has told everybody what it was. ' + M.price, got: out1(M, 1), last: leads(M, 1) }; if (L.near < T.after) return none;
    return { town: N + (L.near === 99 ? ' got away, and has told them what was there.' : ' got home, and says that something walked behind.'), got: L.said ? cap(the(M)) + ' said: “' + M.talks[L.said - 1] + '” There is more he has not told.' : 'You have learnt nothing from ' + the(M) + '.', last: '' };
  }
  /* What he knows now, for the pause page: two lines at most, and never what to do. */
  function says(s) {
    const L = s.lead; if (s.story || s.lane || s.free) return []; if (!L) return [NOBODY]; const M = of(L), B = before(L);
    if (L.state === 'over') { const told = L.id === null ? L.last && L.last.told : L.told, end = L.end; return end === 'away' ? ['You have learnt nothing from ' + the(M) + '.'] : [out1(M, told), leads(M, told)].filter(Boolean); }
    if (L.told) return [out1(M, 1), leads(M, 1)].filter(Boolean); if (L.knows === 'place' && B) return [out1(B, 0), 'Who it is, and when, you do not know.'];
    return L.last && L.last.told && B && L.last.mark === B.key ? [out1(B, 1)] : [M.hint.lines[0], s.mode === 'day' && L.thing === 1 ? M.scent.where : M.hint.lines[2]] /* who; and where and when, or as long as it is day who has something of theirs */.map((l) => '“' + l + '”');
  }

  /* Is what the browser has kept a lead? */
  const ENDS = ['talked', 'killed', 'eaten', 'away'], whole = (v, a, b) => typeof v === 'number' && v % 1 === 0 && v >= a && v <= b;
  const good = (L) => typeof L.mark === 'string' && (L.state === 'known' && L.end === null || L.state === 'over' && ENDS.includes(L.end)) && Number.isFinite(L.t) && whole(L.warned, 0, 2) && whole(L.thing || 0, 0, 2) && whole(L.smelt || 0, 0, 3) && ['all', 'place'].includes(L.knows) && [L.answer || []].every((l) => Array.isArray(l) && l.length <= 2 && l.every((k) => ANSWER.includes(k)))
    && (L.last === null || !!L.last && typeof L.last.mark === 'string' && ENDS.includes(L.last.end) && whole(L.last.told, 0, 1) && typeof L.last.found === 'boolean' && whole(L.last.said || 0, 0, 9) && whole(L.last.night, 1, 1e6));

  WW.lead = { TUNE: T, ANSWER, FIRST, knows, has, tells, line, goal, meet, morning, says, keep, good, long };
})(typeof globalThis !== 'undefined' ? globalThis : window);
