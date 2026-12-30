/* The story: its parts in their order, the step he is at, and what goes on around him meanwhile. And what is kept from one night to the next. s.story is null in the free night, or
 * { part, step, t, seen }: the name of the part, the name of the step, the seconds in it, and what he has already done. Nobody else writes it.
 * A part says what happens: WW.story.part(name, { steps, start(s), step(s, inp, dt), done(s) }). BUILD.md says how to write one. Nothing here draws. */
(function (root) {
  const WW = root.WW, S = WW.sim, emit = S.emit, PARTS = {};
  /* The parts, one after the other. After the last one comes the free night. */
  const ORDER = ['evening'];
  /* What goes on while a part is played. The night with its clock and his hunger, the watch, the great ones and the voice of the wolf stand still, unless the part names them in needs. */
  const GOES = ['body', 'fight', 'moves', 'crowd', 'animals'], NEEDS = ['night', 'guards', 'boss', 'tempt'];

  /* def: start(s) puts everybody where they are at s.story.step, step(s, inp, dt) runs 60 times a second, done(s) is true when the part is over. All three may be left out. And
   * title: what it is called on the screen; steps: the names of the steps in their order; needs: which of NEEDS go on; open: what sim.newGame is given ({ mode: 'day', form: 'man', at: 'home' } unless it says otherwise); wolf: he may change his shape; hints: { step: a line } for somebody who has been at a step for long and has not found on. */
  function part(name, def) { PARTS[name] = Object.assign({ title: name, steps: [], needs: [], open: {}, hints: {} }, def); return PARTS[name]; }
  const now = (s) => PARTS[s.story.part];

  /* A new game that begins with this part, at the step o.step or at its first one. o.seen: what he has done before; the rest of o goes to sim.newGame. null if there is no such part. */
  function begin(name, o) {
    const P = PARTS[name], q = o || {}; if (!P) return null; const s = S.newGame(q.seed || 1, Object.assign({ mode: 'day', form: 'man', at: 'home' }, P.open, q));
    if (!P.needs.includes('guards')) s.guards.length = 0; if (!P.needs.includes('boss')) s.bosses.length = 0; // nobody stands about who does not move
    s.story = { part: name, step: P.steps.includes(q.step) ? q.step : P.steps[0] || '', t: 0, seen: Object.assign({}, q.seen) }; if (P.start) P.start(s); return s;
  }
  /* On to a step. The event `part` tells main.js to keep it. */
  function go(s, step) { const P = now(s); if (P.steps.length && !P.steps.includes(step)) throw new Error('no step ' + step + ' in ' + s.story.part); s.story.step = step; s.story.t = 0; emit(s, 'part', { part: s.story.part, step }); }
  /* On to the one after this. false when this was the last. */
  function next(s) { const l = now(s).steps, i = l.indexOf(s.story.step) + 1; if (i >= l.length) return false; go(s, l[i]); return true; }
  /* He has done it. true the first time. */
  function saw(s, what) { if (s.story.seen[what]) return false; s.story.seen[what] = 1; return true; }

  /* What E does here. To be called in step() for as long as he could do it: true in the step in which he presses. The press then belongs to this alone, and nobody beside him begins to talk. view.js shows the words only to
   * somebody who has not known it for a while. */
  function ask(s, inp, text) { if (s.talk || s.story.ask) return false; const press = !!inp.use && !s.prev.use; s.story.ask = text; inp.use = false; return press; }
  /* A dark picture with the title. It waits for the film of that name (docs/FILM.md): for now it stands a few seconds and goes on. main.js shows it, and the game stands still meanwhile. */
  function film(name) { WW.story.shows = { name, t: 0 }; }

  WW.mod.story = {
    step(s, inp) {
      const T = s.story, P = now(s); T.t += WW.DT; T.ask = null; if (s.tip && s.tip.act === 'story') s.tip = null; if (!P.wolf) inp.change = inp.howl = inp.rush = false;
      if (P.step) P.step(s, inp, WW.DT); if (P.done && P.done(s)) { T.end = 1; emit(s, 'part', { part: T.part, end: 1 }); }
    },
    late(s, inp) { if (now(s).needs.includes('night')) WW.mod.night.late(s, inp); if (s.story.ask && !s.talk) s.tip = { key: 'E', text: s.story.ask, act: 'story' }; },
  };
  WW.story = { ORDER, parts: PARTS, part, begin, go, next, saw, ask, film, shows: null,
    /* What runs in this step, in the order sim.js has for it. */
    runs: (s, order) => ['story'].concat(order.filter((k) => GOES.includes(k) || NEEDS.includes(k) && now(s).needs.includes(k))),
    /* The part after this one, or null: then the free night comes. */
    after: (name) => ORDER[ORDER.indexOf(name) + 1] || null };

  // ---- One night follows from the last ---------------------------------------------
  /* What goes with him, as plain JSON: n the number of the night that comes, day 1 if he has gone into the day before it, before[] everybody he has killed, each with the `night`, and what he has lost of his son, his
   * strength, his hunger, what the wolf has said, the one he follows (lead.js), and what he has learnt (instincts.js). story is where he is in the story, or null. A night counts however it ends: whoever he killed stays dead, also when they killed him for it. */
  const VERSION = 1, HUNGRY = 55, WHO = ['person', 'guard', 'boss']; // HUNGRY: no hungrier than this he goes into a night, so that he has a minute before it takes him over
  const learnt = () => (WW.instincts ? WW.instincts.blank() : null);
  const blank = () => ({ v: VERSION, n: 1, day: 0, before: [], lost: 0, dogs: 0, might: 0, growth: 0, hunger: WW.CONFIG.hunger.start, voice: null, lead: null, instincts: learnt(), nags: [], story: null });
  function follow(s) {
    const p = s.player, day = s.mode === 'day', n = s.night.n, won = s.over && s.over.why === 'dead' ? Math.min(p.growth, s.had || 0) : p.growth; // what he wins is his when he sees the morning: a night that kills him takes back what it gave
    const q = { v: VERSION, n: day ? n : n + 1, day: 0, before: s.before.concat(s.dead.map((o) => Object.assign({}, o, { night: day ? n - 1 : n }))), lost: s.lost, dogs: p.dogs || 0, might: won < p.growth ? WW.mightOf(won) : p.might, growth: won, hunger: Math.min(p.hunger, HUNGRY), voice: WW.tempt ? WW.tempt.keep(s) : null, lead: WW.lead ? WW.lead.keep(s) : null, instincts: null, nags: !day && WW.mod.crowd ? WW.mod.crowd.kit.nags(s) : [] /* by the evening of a day she has been taken away */, story: null };
    if (WW.instincts) q.instincts = WW.instincts.after(s.instincts, q); return q; // what has earned him one is seen from all the rest
  }
  /* For sim.newGame. */
  const opt = (q) => ({ night: q.n, before: q.before, lost: q.lost, dogs: q.dogs, might: q.might, growth: q.growth, hunger: q.hunger, voice: q.voice, lead: q.lead, instincts: q.instincts, nags: q.nags });
  /* What the browser has kept, as text. bad: there was something, but it is damaged or older: then he begins anew. */
  function read(text) {
    if (text === null || text === undefined) return { run: blank(), bad: false };
    try {
      const q = JSON.parse(text), num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, whole = (v, a, b) => num(v, a, b) && v % 1 === 0, T = q.story, V = q.voice, L = q.lead === undefined ? null : q.lead, I = WW.instincts; // kept before there was a lead: then he has heard of nobody
      if (q.v === VERSION && whole(q.n, 1, 1e6) && Array.isArray(q.before) && q.before.every((o) => o && whole(o.id, 1, 1e9) && typeof o.name === 'string' && whole(o.night, 0, 1e6) && WHO.includes(o.who)) && whole(q.lost, 0, 1e6) && whole(q.might, 0, WW.CONFIG.wolf.grow.length - 1) && num(q.growth, 0, 1e9) && num(q.hunger, 0, 100)
        && (V === null || V && Number.isFinite(V.wait) && typeof V.last === 'string' && V.n && typeof V.n === 'object') && (L === null || !!L && WW.lead.good(L)) && (!I || !q.instincts || I.good(q.instincts)) && (T === null || T && typeof T.part === 'string' && typeof T.step === 'string' && T.seen && typeof T.seen === 'object')) return { run: Object.assign(blank(), q, I && !q.instincts ? { instincts: I.after(null, Object.assign({}, q, { lead: L })) } /* kept before there were any: he may pick for what he has done, and nothing is closed */ : null, { story: T && PARTS[T.part] && (PARTS[T.part].step || PARTS[T.part].done) ? T : null }), bad: false };
    } catch (e) { /* not even JSON */ }
    return { run: blank(), bad: true };
  }
  const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'], nth = (n) => (NTH[n - 1] ? 'The ' + NTH[n - 1] + ' night' : 'Night ' + n);
  WW.keep = { VERSION, HUNGRY, blank, after: follow, opt, read, nth,
    /* Is there anything to go on with? And where that is, in a few words. */
    any: (q) => q.n > 1 || q.before.length > 0 || q.lost > 0 || !!q.story, says: (q) => (q.story ? PARTS[q.story.part].title : q.day ? 'The day before ' + nth(q.n).replace('The', 'the').replace('Night', 'night') : nth(q.n)) + '.' };

  /* The last quiet evening. js/evening.js puts the real one in its place. */
  part('evening', { title: 'The last quiet evening', steps: ['home', 'goat', 'sum', 'horse', 'bowls', 'bell'] });
})(typeof window !== 'undefined' ? window : globalThis);
