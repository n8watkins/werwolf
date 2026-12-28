/* The story: its parts in their order, the step he is at, and what goes on around him meanwhile. s.story is null in the free night, or
 * { part, step, t, seen }: the name of the part, the name of the step, the seconds in it, and what he has already done. Nobody else writes it.
 * A part says what happens: WW.story.part(name, { steps, start(s), step(s, inp, dt), done(s) }). BUILD.md says how to write one. Nothing here draws. */
(function (root) {
  const WW = root.WW, S = WW.sim, emit = S.emit, PARTS = {};
  /* The parts, one after the other. After the last one comes the free night. */
  const ORDER = ['evening'];
  /* What goes on while a part is played. The night with its clock and his hunger, the watch, the great ones and the voice of the wolf stand still, unless the part names them in needs. */
  const GOES = ['body', 'fight', 'moves', 'crowd', 'animals'], NEEDS = ['night', 'guards', 'boss', 'tempt'];

  /* def: start(s) puts everybody where they are at s.story.step, step(s, inp, dt) runs 60 times a second, done(s) is true when the part is over. All three may be left out. And
   * title: what it is called on the screen; steps: the names of the steps in their order; needs: which of NEEDS go on; open: what sim.newGame is given ({ mode: 'day', form: 'man', at: 'home' } unless it says otherwise); wolf: he may change his shape. */
  function part(name, def) { PARTS[name] = Object.assign({ title: name, steps: [], needs: [], open: {} }, def); return PARTS[name]; }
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

  WW.mod.story = {
    step(s, inp) {
      const T = s.story, P = now(s); T.t += WW.DT; if (!P.wolf) inp.change = inp.howl = inp.rush = false;
      if (P.step) P.step(s, inp, WW.DT); if (P.done && P.done(s)) { T.end = 1; emit(s, 'part', { part: T.part, end: 1 }); }
    },
    late(s, inp) { if (now(s).needs.includes('night')) WW.mod.night.late(s, inp); },
  };
  WW.story = { ORDER, parts: PARTS, part, begin, go, next, saw,
    /* What runs in this step, in the order sim.js has for it. */
    runs: (s, order) => ['story'].concat(order.filter((k) => GOES.includes(k) || NEEDS.includes(k) && now(s).needs.includes(k))),
    /* The part after this one, or null: then the free night comes. */
    after: (name) => ORDER[ORDER.indexOf(name) + 1] || null };

  /* The last quiet evening. js/evening.js puts the real one in its place. */
  part('evening', { title: 'The last quiet evening', steps: ['home', 'goat', 'sum', 'horse', 'bowls', 'bell'] });
})(typeof window !== 'undefined' ? window : globalThis);
