/* The lead: the one person he follows tonight. By day somebody tells him of them, at night they go their way, and how it ends decides what the next one is like.
 * s.lead is null (he has heard of nobody yet) or, as plain data, what ROUND.md names: { mark, state, t, end, warned }. Only this file writes it, and WW.keep carries it from night to day to night (keep below). Besides that it holds
 * `knows` 'all' (who, where and when) or 'place' (only what the last one carried), `last` how it ended with the one before: { mark, end, told, found, night }, or null.
 * And for this night alone: `id` of the person, once out; `said` how many of their lines are said, `told` 1 once the last one has begun, `wait` seconds until the next; `fear` for how long nobody has been near enough to help, and `cries` when the next cry for help is due, both since they were taken hold of; `near` for how many seconds the wolf has been close behind, or 99 once they know of him.
 * An end can still change in the same night: whoever has talked and is let go can be killed after all.
 * Nothing in the game points at this person: no mark, no arrow, no count. In a part of the story and in Perkin's lane there is no lead, and nothing here is drawn.
 *
 * Who they are and which way they go is WW.MARKS and WW.marks (marks.js). Until that file is there, three plain people at the end of this one stand in for it. */
(function (root) {
  const WW = root.WW, S = WW.sim, geo = WW.geo, DT = WW.DT, { hypot, max, min } = Math, { emit, say } = S, FIRST = 'clerk';
  /* out: between these seconds of the night they set out. hold: held for so long they begin to talk, and caught again after `again`. cry: the first cry for help after so long, and one more every `cries` as long as somebody of the watch is close enough to hear it: then they hope, and say nothing. heard: how far a cry carries, in the open and through the walls of a room. near: so close, for `after` seconds, is following somebody. half: eaten so far counts as eaten. */
  const T = { out: [50, 90], hold: 3, again: 1, cry: 1, cries: 4, heard: [480, 220], near: 700, after: 8, half: 0.5 };
  const MARKS = () => WW.MARKS || STAND, marks = () => WW.marks || stand, of = (L) => MARKS()[L.mark];
  const night0 = { id: null, said: 0, told: 0, wait: 0, fear: 0, cries: 0, near: 0 }, fresh = (mark, warned, knows, last) => ({ mark, state: 'known', t: 0, end: null, warned, knows, last: last || null });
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
    if (c.hint !== key || c.i < c.lines.length - 1) return; s.lead = Object.assign(fresh(key, L ? L.warned : 0, 'all', L && L.last), night0); turn(s, 'known');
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
  WW.mod.lead = {
    init(s) { if (s.lead && MARKS()[s.lead.mark]) s.lead = Object.assign({}, night0, s.lead); else s.lead = null; },
    step(s) {
      if (s.mode === 'day') { listen(s); return; } const L = s.lead, p = s.player; if (!L) return; L.t += DT;
      if (L.state === 'known') { if (s.night.t >= sets(s)) { L.id = marks().put(s, L.mark, L.warned); turn(s, 'out'); } return; } if (L.id === null) return;
      const end = dead(s); if (end) { if (end !== L.end) { s.said = s.said.filter((q) => q.id !== L.id); turn(s, 'over', end); } return; } if (L.state === 'over') return;
      const o = marks().where(s); if (!o || o.mode === 'in' || o.mode === 'gone') { turn(s, 'over', L.told ? 'talked' : 'away'); return; }
      if (p.form === 'wolf' && L.near < 99) { if ((o.mode === 'startle' || o.mode === 'flee') && !o.gen || o.held || o.mark && o.mark.saw) L.near = 99; else if (hypot(o.x - p.x, o.y - p.y) < T.near) L.near = min(98, L.near + DT); }
      const has = holds(p, L.id); if (has !== (L.state === 'held')) { turn(s, has ? 'held' : 'out'); L.fear = 0; L.cries = T.cry; } if (has) talk(s, o);
    },
  };

  // ---- From one night to the next --------------------------------------------------
  /* What of it goes with him, at whatever moment the night or the day ends. Whoever is still on the way at dawn has got away, and somebody he has not followed at all goes the same way tomorrow as if nothing had been.
   * talked: he knows all about the next one, who is warned. killed, eaten: he knows a place, and the next one is warned if the body was found. away: the same one again, more careful each time. Without a next one, or while nobody has made that one yet, it stays over. */
  function keep(s) {
    const L = s.lead; if (!L) return null; const bare = (o) => ({ mark: o.mark, state: o.state, t: 0, end: o.end, warned: o.warned, knows: o.knows, last: o.last }), M = of(L); if (s.mode === 'day' || s.story || L.state === 'known' || L.id === null) return bare(L);
    const end = dead(s) || (L.told ? 'talked' : 'away'), body = s.dead.find((q) => q.id === L.id), found = !!body && body.found !== null, last = { mark: L.mark, end, told: L.told, found, night: s.night.n };
    if (end === 'away') return fresh(L.mark, L.near >= T.after ? min(2, L.warned + 1) : L.warned, L.knows, L.near >= T.after ? last : L.last);
    if (!M.next || !MARKS()[M.next]) return Object.assign(bare(L), { state: 'over', end, last }); return fresh(M.next, end === 'talked' || found ? 1 : 0, L.told ? 'all' : 'place', last);
  }
  /* Is what the browser has kept a lead? */
  const ENDS = ['talked', 'killed', 'eaten', 'away'], whole = (v, a, b) => typeof v === 'number' && v % 1 === 0 && v >= a && v <= b;
  const good = (L) => typeof L.mark === 'string' && (L.state === 'known' && L.end === null || L.state === 'over' && ENDS.includes(L.end)) && Number.isFinite(L.t) && whole(L.warned, 0, 2) && ['all', 'place'].includes(L.knows)
    && (L.last === null || !!L.last && typeof L.last.mark === 'string' && ENDS.includes(L.last.end) && whole(L.last.told, 0, 1) && typeof L.last.found === 'boolean' && whole(L.last.night, 1, 1e6));

  // ---- Until marks.js is there -----------------------------------------------------
  /* Three plain people, in the shape ROUND.md gives them. `at` is the name of a place in geo.world.spots, `s` the seconds they stay there and `act` what they do meanwhile. */
  const STAND = {
    clerk: { key: 'clerk', name: 'Edric Somer', trade: 'clerk', hint: { who: 'any', lines: ['The clerk wrote five for the tanners’ yards. I helped to carry them. Three.', 'He takes that book from the market to the church, soon after the bell. Every night.'] },
      walk: [{ at: 'market', act: 'look', s: 30 }, { at: 'steward', act: 'wait', s: 30 }, { at: 'church', act: 'pray', s: 18 }], company: null,
      talks: ['It says five. I write five.', 'I never saw who sends it. Plain wax. It comes with the carter.', 'He stands behind the steward’s house. After the bell.'], carries: { what: 'the book', line: 'The steward’s yard, on every page. No name and no hour.' }, next: 'carter' },
    carter: { key: 'carter', name: 'Colin Rudge', trade: 'carter', hint: { who: 'any', lines: ['Rudge drives when nobody else may. He sees to his horses first, by the guildhall.', 'Then he goes round to the steward’s. Soon after the bell.'] },
      walk: [{ at: 'hall', act: 'work', s: 30 }, { at: 'market', act: 'look', s: 25 }, { at: 'steward', act: 'wait', s: 35 }, { at: 'kitchen', act: 'work', s: 15 }], company: null,
      talks: ['Same wax on the next manor. And the one past that.', 'I drive what is loaded. I don’t look.', 'He salts it. The man from the cold kitchen. He’s there after the bell.'], carries: { what: 'a key', line: 'A key with a tag on it. The cold kitchen.' }, next: 'kitchen' },
    kitchen: { key: 'kitchen', name: 'Wystan Tabor', trade: 'cook', hint: { who: 'any', lines: ['There’s a man in that kitchen behind the steward’s. There’s never a fire.', 'He goes out soon after the bell. With salt on his sleeves.'] },
      walk: [{ at: 'kitchen', act: 'work', s: 30 }, { at: 'market', act: 'wait', s: 35 }, { at: 'church', act: 'pray', s: 25 }], company: null,
      talks: ['I salt what I’m told to salt.', 'They’ve told me to make a place ready. A small one.', 'It’s for the child. The one next door to you.'], carries: { what: 'a list', line: 'One line on it is not ticked yet. The house next to his own.' }, next: null },
  };
  /* They are moved with the plans of crowd.js, and `owes` keeps its crowd from giving them anything else to do. o.leg is the stop they are on the way to, or at. */
  const ID = { clerk: 99979, carter: 99978, kitchen: 99977 }, KIND = { clerk: 'merchant', carter: 'carter', kitchen: 'porter' }, spot = (q) => geo.world.spots[q.at], stand = {
    put(s, key) {
      const M = STAND[key], C = WW.mod.crowd, a = spot(M.walk[0]); let d = null, dd = 1e9; for (const q of C.plan().doors) { const e = hypot(q.x - a.x, q.y - a.y); if (e < dd && geo.route(q.x, q.y, a.x, a.y, 9000)) { dd = e; d = q; } }
      const o = C.kit.figure(s, { id: ID[key], kind: KIND[key], look: 31 + ID[key] % 7, name: M.name, home: null, kin: [] }, 'mark'); C.kit.set(o, d.x, d.y); Object.assign(o, { mark: key, owes: 1, leg: 0, heading: d.out }); s.people.push(o); emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); this.way(s, o); return o.id;
    },
    way(s, o) { const q = spot(STAND[o.mark].walk[o.leg]); Object.assign(o, { plan: 'go', act: 'walk', goal: [q.x, q.y], then: 'stop', post: null, door: null, path: null, stop: 0 }); },
    /* Gives the person, or null once they are where they wanted to be, or behind a door for fear of the wolf. Whoever only ran because others did comes out again. */
    where(s) {
      const o = s.people.find((q) => q.id === s.lead.id); if (!o) return null; const W = STAND[o.mark].walk;
      if (o.mode === 'in') { if (o.leg < W.length && o.gen && !o.cut && !(o.maim > 0)) { if (!o.wait) o.wait = s.time + 12; else if (s.time > o.wait) { o.mode = 'walk'; o.gen = o.wait = 0; this.way(s, o); } return Object.assign({}, o, { mode: 'walk' }); } s.people = s.people.filter((q) => q !== o); return null; }
      if (o.mode !== 'walk' || o.maim > 0 || o.held || !o.plan) return o; if (o.plan === 'go' && o.then === 'stop') return o; const q = spot(W[o.leg]);
      if (!o.stop) { if (hypot(q.x - o.x, q.y - o.y) > 40) { this.way(s, o); return o; } o.stop = 1; Object.assign(o, { plan: 'hold', act: W[o.leg].act, stay: 1e9, t: 0, speed: 0, face: q.a }); }
      else if (o.plan !== 'hold') o.stop = 0; else if (o.t > W[o.leg].s) { if (++o.leg < W.length) this.way(s, o); else { s.people = s.people.filter((q) => q !== o); return null; } } return o;
    },
  };

  WW.lead = { TUNE: T, STAND, FIRST, marks: MARKS, keep, good, long };
})(typeof globalThis !== 'undefined' ? globalThis : window);
