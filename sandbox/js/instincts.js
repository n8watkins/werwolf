/* The twelve instincts: what he can learn beside the four steps of strength, one at a time, on the page of the morning after. What is learnt stays.
 * Nine things earn one: the second, third and fourth step of strength, the three great ones, and each of the three he follows who has talked and lives. What those three earn is only for Tom's path. So at least three stay out of reach.
 * Every person he eats, the watch as well, closes one of Tom's four for good, in the moment that also costs him a piece of his son (tug in fight.js). Animals and the great ones close nothing.
 * s.instincts is plain data and goes from night to night (story.js): { has: what he has learnt, got: what has earned him one, shut: [{ id, night, who, had }] what is closed, in which night, by whom, and 1 if he had learnt it, more: whose lead he has heard one thing more about }.
 * A rule asks WW.knack(s, id, with it, without it) (sim.js); the numbers are in C.instincts. The rules that needed more than one line are in the second half of this file. Nothing here draws, and nothing throws dice. */
(function (root) {
  const WW = root.WW, { hypot, abs } = Math, K = WW.CONFIG.instincts, { emit, noise } = WW.sim;
  const PATHS = [
    { id: 'body', name: 'The body', line: 'For whoever stands and fights.' },
    { id: 'hunter', name: 'The hunter', line: 'For whoever is never seen.' },
    { id: 'tom', name: 'Tom', line: 'For whoever wants to stay a man.' },
  ];
  const LIST = [
    { id: 'wind', path: 'body', name: 'Second wind', line: 'A dash at the last moment gives breath back.' },
    { id: 'hide', path: 'body', name: 'Thick hide', line: 'The first blow of a fight does not make him stagger.' },
    { id: 'shield', path: 'body', name: 'Shield breaker', line: 'A heavy blow opens a shield sooner.' },
    { id: 'jaws', path: 'body', name: 'Iron jaws', line: 'Whoever he holds needs longer to tear loose.' },
    { id: 'nose', path: 'hunter', name: 'Long nose', line: 'Scents hang in the air longer, and he smells them from further off.' },
    { id: 'run', path: 'hunter', name: 'Blood run', line: 'The speed of a trail stays with him for some seconds after it ends.' },
    { id: 'paws', path: 'hunter', name: 'Soft paws', line: 'He is heard less when he trots.' },
    { id: 'carrier', path: 'hunter', name: 'Roof carrier', line: 'A body in his jaws no longer slows his climb.' },
    /* In this order Tom's four are closed. */
    { id: 'listener', path: 'tom', name: 'Good listener', line: 'People tell him one thing more: the hour, or the way.' },
    { id: 'hands', path: 'tom', name: 'Quiet hands', line: 'He opens a shutter or a hatch without a sound.' },
    { id: 'voice', path: 'tom', name: 'His own voice', line: 'Frightened people talk sooner, and scream later.' },
    { id: 'back', path: 'tom', name: 'Hold him back', line: 'After a kill, Tom keeps the wolf from eating more easily.' },
  ];
  const of = (id) => LIST.find((o) => o.id === id), TOM = LIST.filter((o) => o.path === 'tom').map((o) => o.id);
  /* What earns one, and what the page says about it. The marks are the keys of WW.MARKS; the great ones go by the name they have among the dead. */
  const STEPS = ['step2', 'step3', 'step4'], GREAT = { knight: 'The Black Knight', bear: 'Old Martin', hunter: 'The Huntsman' }, MARKS = ['clerk', 'carter', 'kitchen'];
  const WHY = { step2: 'You are stronger than on the first night.', step3: 'You are stronger still.', step4: 'Nothing here is as strong as you.', knight: 'The Black Knight is dead.', bear: 'The pit bear is dead.', hunter: 'The Huntsman is dead.', clerk: 'Ingram talked, and lives.', carter: 'Wilkin talked, and lives.', kitchen: 'Alwin talked, and lives.' };

  const blank = () => ({ has: [], got: [], shut: [], more: '' }), has = (s, id) => !!s.instincts && s.instincts.has.includes(id);
  const gone = (q, id) => q.shut.some((o) => o.id === id), free = (q, id) => !q.has.includes(id) && !gone(q, id);

  // ---- Earned, spent, closed ---------------------------------------------------------
  /* All that has earned him one, seen from what is kept (WW.keep): his strength, the dead, and how far he has followed the three. So a game that was kept before there were instincts gets what it has earned. */
  function earned(run) {
    const l = STEPS.filter((_, i) => run.might > i); for (const k in GREAT) if (run.before.some((o) => o.who === 'boss' && o.name === GREAT[k])) l.push(k);
    const L = run.lead, at = L ? MARKS.indexOf(L.mark) : -1; MARKS.forEach((k, i) => { const M = WW.MARKS && WW.MARKS[k], past = i < at || i === at && L.state === 'over' && L.end === 'talked'; if (M && past && !run.before.some((o) => o.id === M.id)) l.push(k); }); return l;
  }
  /* What goes with him out of a night or a day. run is all the rest that is kept. */
  function after(q, run) { const o = q || blank(); return { has: o.has.slice(), got: [...new Set(o.got.concat(earned(run)))], shut: o.shut.map((v) => Object.assign({}, v)), more: o.more || '' }; }
  /* How many he may still pick: any, from every path, and tom, only from Tom's. What only Tom's path can use is used up first. One he had and lost was picked, and does not come back. */
  function open(q) {
    const own = q.got.filter((k) => MARKS.includes(k)).length, tom = q.has.filter((id) => TOM.includes(id)).length + q.shut.filter((o) => o.had).length, rest = q.has.length - q.has.filter((id) => TOM.includes(id)).length;
    const left = LIST.filter((o) => free(q, o.id)), any = q.got.length - own - rest - Math.max(0, tom - own); return { any: left.length ? Math.max(0, any) : 0, tom: left.some((o) => o.path === 'tom') ? Math.max(0, own - tom) : 0 };
  }
  const can = (q, id) => { const o = of(id), n = open(q); return !!o && free(q, id) && (n.any > 0 || o.path === 'tom' && n.tom > 0); };
  /* Picks one: what is kept from now on, or the same as before if he may not. */
  const pick = (q, id) => (can(q, id) ? Object.assign({}, q, { has: q.has.concat(id) }) : q);
  /* Which of Tom's four goes next: one he has not learnt, in their order, and only then one he has. '' when none is left. */
  const next = (q) => TOM.find((id) => free(q, id)) || TOM.find((id) => q.has.includes(id)) || '';
  /* He has eaten of o, a person. Called from fight.js in the moment that counts. */
  function eaten(s, o) {
    if (s.free) return; /* a free hunt (menu.js) closes nothing */ const q = s.instincts || (s.instincts = blank()), id = next(q); if (!id) return; const w = WW.sim.who(o); q.shut = q.shut.concat({ id, night: s.night.n, who: w.name || w.what, had: q.has.includes(id) ? 1 : 0 }); q.has = q.has.filter((k) => k !== id);
  }
  /* What is closed stays closed, also when the game goes on in a second page: q, with all that is closed in o. */
  const join = (q, o) => { const shut = q.shut.concat((o ? o.shut : []).filter((v) => !gone(q, v.id))); return Object.assign({}, q, { shut, has: q.has.filter((id) => !shut.some((v) => v.id === id)) }); };
  /* Is what the browser has kept one of these? */
  const good = (q) => !!q && [q.has, q.got, q.shut].every(Array.isArray) && typeof q.more === 'string' && q.has.every(of) && new Set(q.has).size === q.has.length && q.got.every((k) => WHY[k]) && new Set(q.got).size === q.got.length
    && q.shut.every((o) => o && TOM.includes(o.id) && !q.has.includes(o.id) && Number.isInteger(o.night) && typeof o.who === 'string' && (o.had === 0 || o.had === 1)) && new Set(q.shut.map((o) => o.id)).size === q.shut.length;

  /* What he has, counted by path: the body, the hunter, Tom. In a free hunt his body follows from it (p.build, sim.js), and so does his strength against the watch (p.might). */
  const build = (l) => PATHS.map((P) => LIST.filter((o) => o.path === P.id && l.includes(o.id)).length), might = (b) => Math.round(b[0] * 0.75);

  // ---- In words ----------------------------------------------------------------------
  const why = (o) => (o.had ? 'Lost for good' : 'Closed for good') + ': you ate ' + o.who + '.';
  /* The page of the morning after, as plain data. q: what is kept now. s: the night it comes out of. news: what was closed in it. how: what has earned him one since the last page. next: what the next meal closes. */
  function page(q, s) {
    const n = open(q), was = (s && s.instincts && s.instincts.got) || [], late = q.shut.filter((o) => s && o.night === s.night.n), k = next(q);
    return { open: n.any + n.tom > 0, only: !n.any && n.tom > 0, more: n.any + n.tom > 1, how: q.got.filter((v) => !was.includes(v)).map((v) => WHY[v]),
      news: late.map((o) => 'You ate ' + o.who + '. ' + of(o.id).name + (o.had ? ' is lost to Tom for good.' : ' is closed to Tom for good.')), next: k ? of(k).name + (q.has.includes(k) ? ' is lost' : ' is closed') + ' with the next person you eat.' : '',
      paths: PATHS.map((P) => ({ ...P, list: LIST.filter((o) => o.path === P.id).map((o) => { const c = q.shut.find((v) => v.id === o.id); return { id: o.id, name: o.name, line: o.line, state: c ? 'shut' : q.has.includes(o.id) ? 'has' : can(q, o.id) ? 'can' : 'not', why: c ? why(c) : '' }; }) })) };
  }
  /* What he has, for the pause page. */
  const mine = (s) => (s.instincts && !s.lane ? s.instincts.has.map(of) : []);

  // ---- The rules that need more than a line --------------------------------------------
  /* Thick hide: the first blow of a fight costs him health and nothing else. He keeps his feet, his hold and his own blow. Traps, nets and falls are no blows. fight.js asks with what the blow would do to him. */
  function blow(s, from, q) {
    const p = s.player; if (!from || !from.group || p.safe > 0 || s.over || p.state === 'change') return q; const first = !(s.time - p.blow < K.hide.rest); p.blow = s.time; return first && has(s, 'hide') ? Object.assign({}, q, { light: true, stun: 0 }) : q;
  }
  /* Hold him back: somebody lies dead and he has not eaten of him. For a while the hunger stands still. */
  const calm = (s) => { const l = has(s, 'back') && s.dead[s.dead.length - 1]; return !!l && l.who !== 'boss' && !(l.eaten > 0) && s.time - l.t < K.back.rest; };
  /* Quiet hands: the first time in a night that he comes through a shutter or a hatch it creaks, and whoever is near looks up. s.ajar: those that stand open since. p.was: the room he was in a step ago. */
  function passes(s) {
    const p = s.player, r = p.room || null, w = p.was; p.was = r; if (w === undefined || w === r || s.lane) return; const R = WW.geo.world.rooms.concat(WW.geo.world.cellars || []);
    for (const q of R) if (q.id === r || q.id === w) for (const e of q.ways || []) {
      const id = (e.x | 0) + ',' + (e.y | 0); /* a hatch belongs to the room above it and to the one below */ if (e.kind !== 'shutter' && e.kind !== 'hatch' || hypot(e.x - p.x, e.y - p.y) > (e.w || 0) / 2 + 45 || abs(e.z - p.z) > 110 || (s.ajar || (s.ajar = [])).includes(id)) continue; s.ajar.push(id);
      if (has(s, 'hands')) continue; emit(s, 'door', { x: e.x, y: e.y, z: e.z + 20, h: -1, open: true }); noise(s, e.x, e.y, K.hands.creak, 'creak', 'player');
    }
  }
  /* Good listener: whoever tells of the one he follows adds the hour and the way. When he knows all the rest already, whoever knows of them still tells him that. It is as it is (marks.js). */
  const MORE = {
    clerk: 'An hour after the bell he goes. By the market, past the church, and he always stops at the lantern mender’s.',
    carter: 'He stops twice on the way. The second time he asks if the lane is clear, and there he stands longest.',
    kitchen: 'An hour after the bell he goes. The market first, then the church, then past the lantern mender’s and home.',
  };
  function hears(s) {
    const c = s.talk, q = s.instincts, L = s.lead, key = L ? L.mark : WW.lead.FIRST, M = WW.MARKS[key]; if (!c || !M || !has(s, 'listener') || q.more === key || L && L.state !== 'known') return;
    if (c.more === undefined) { const o = s.people.find((v) => v.id === c.id), all = L && L.knows === 'all' && o && !o.his && !o.wild && WW.lead.knows(M.hint.who, o); if (c.hint !== key && !all) return; c.lines = c.lines.concat(MORE[key]); if (c.by) c.by = c.by.concat(c.by[c.by.length - 1] || c.name); c.more = c.lines.length - 1; }
    if (c.i >= c.more) q.more = key;
  }
  /* The same for the pause page, as long as it is of use. */
  const heard = (s) => { const L = s.lead; return L && has(s, 'listener') && s.instincts.more === L.mark && L.state !== 'over' && !L.told && !s.story && !s.lane ? ['“' + MORE[L.mark] + '”'] : []; };

  WW.instincts = { build, might, PATHS, LIST, MORE, blank, has, earned, after, open, can, pick, next, eaten, join, good, page, mine, blow, calm, passes, hears, heard };
})(typeof globalThis !== 'undefined' ? globalThis : window);
