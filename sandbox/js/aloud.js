/* The wolf speaks, and other people hear it. Without the instinct "His own voice" (instincts.js) the words are forced through his teeth and there are few of them; with it they are whole. The words themselves are in script.js, under aloud-.
 * He speaks by himself to whomever he has hold of: he asks, he tells them to make no noise, he sends them home (lead.js and here). What he says stands over his own head, as an entry of s.said with the id 'wolf'.
 * And he can speak to somebody he does not hold: E, when he stands still in the dark, unseen, near enough and too far to grab anybody. Whoever hears it answers by what he is like: he stands stiff, he says the one thing he knows, or he runs. What he knows is true.
 * s.aloud is plain data: { quiet: until when he says nothing more by himself, back: the same for a man who comes at him, held: whom he had hold of, asked: whether he has asked tonight, heard: who has heard him tonight, heed: null or { id, how, t, i } the one who is listening }. No dice are thrown: a number out of the id does. */
(function (root) {
  const WW = root.WW, S = WW.sim, geo = WW.geo, DT = WW.DT, { emit, say } = S, { hypot, atan2, max } = Math;
  /* far: from here to there he can speak to somebody. dark: no brighter than this where he stands (p.lit). still: no faster. eyes: how wide before him he looks for somebody. alone: with a man of the watch nearer than this he keeps his mouth shut. long: how long the other one stands there, by how he takes it. rest: seconds between two things he says by himself, back: between two warnings. passed: so near and no longer ago the one he follows has gone by. */
  const T = { far: [130, 360], dark: 0.62, still: 40, eyes: 0.75, alone: 320, long: { stiff: 5, knows: 4.5, runs: 1.3, mark: 3 }, rest: 9, back: 60, passed: 1500 };
  const fresh = () => ({ quiet: 0, back: 0, held: 0, asked: 0, heard: [], heed: null });
  const own = (s) => WW.knack(s, 'voice', 2, 1), byId = (s, id) => s.people.find((o) => o.id === id) || null, small = (n) => (((n * 0.6180339887) % 1) + 1) % 1;
  /* One line of his. what: ask, who, more, write, quiet, back, go, dark. Gives how long it stands. */
  function speak(s, what) { const p = s.player, l = WW.script.line(`aloud-${what}-${own(s)}`), t = WW.lead.long(l); say(s, { id: 'wolf' }, l, t); if (s.aloud) s.aloud.quiet = s.time + T.rest; emit(s, 'aloud', { x: p.x, y: p.y, z: p.z + 60, own: own(s) > 1, what }); return t; }

  // ---- Whom he has hold of ----------------------------------------------------------
  function holding(s, A, p) {
    const id = p.pin ? p.pin.id : p.hold && !p.hold.bit ? p.hold.id : 0, o = byId(s, id || A.held), story = s.lead && o && s.lead.id === o.id; if (id && id !== A.held && o && !story && s.time > A.quiet) { speak(s, A.asked ? 'quiet' : 'ask'); A.asked = 1; } // whoever he follows: lead.js
    if (A.held && !id && o && o.hp > 0 && !p.hold && !p.drag && !o.air && !o.cut && !(o.maim > 0) && !p.attack && !s.fx.some((f) => f.k === 'hurt' || f.k === 'torn' || f.k === 'throw' || f.k === 'loose')) speak(s, story && s.lead.told && s.lead.mark === 'clerk' ? 'write' : 'go'); A.held = p.drag ? A.held : id;
  }
  /* A man comes at him: the first time he only tells him to go. */
  function warns(s, A, p) {
    if (s.time < A.back || p.hold || p.pin || p.eat || p.drag) return; const near = (o) => hypot(o.x - p.x, o.y - p.y) < 260, g = WW.knack(s, 'voice', 1, 0) && s.guards.some((o) => o.hp > 0 && o.mode === 'chase' && near(o)), v = s.people.some((o) => o.hp > 0 && o.mode === 'flee' && o.fear === 'stand' && near(o));
    if (g || v) { A.back = s.time + T.back; speak(s, 'back'); }
  }

  // ---- Whom he does not have hold of ---------------------------------------------------
  /* Whom he could speak to now, or null. Never when E could mean anything else: somebody or something to grab is closer than T.far, and then moves.js has set a tip of its own. */
  function whom(s) {
    const p = s.player, A = s.aloud; if (s.mode !== 'night' || s.lane || s.story || s.talk || s.over || p.form !== 'wolf' || p.state !== 'free' || !p.ground || p.z > geo.world.ground(p.x, p.y) + 60 || p.hold || p.drag || p.pin || p.eat || p.attack || p.sub || p.wet || p.stun > 0 || p.speed > T.still || p.lit > T.dark || p.hunted > 0 || s.tip || A.heed) return null;
    if (s.guards.some((g) => g.hp > 0 && g.mode !== 'gone' && (hypot(g.x - p.x, g.y - p.y) < T.alone || g.mode === 'chase' || g.mode === 'attack')) || s.people.some((o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && hypot(o.x - p.x, o.y - p.y) < T.far[0])) return null; let b = null, bd = T.far[1];
    for (const o of s.people) { const d = hypot(o.x - p.x, o.y - p.y); if (d > bd || o.mode !== 'walk' || o.hp <= 0 || o.wild || o.his || o.tour || o.held || o.look === 'child' || o.kind === 'child' || o.job === 'watch' || !o.name || WW.kin(o) || o.mark && o.mark.of || A.heard.includes(o.id) || o.nervy > s.time) continue;
      if (Math.abs(WW.m.wrap(atan2(o.y - p.y, o.x - p.x) - p.heading)) > T.eyes || Math.abs((o.z || 0) - p.z) > 60 || !geo.sees(p.x, p.y, p.z + 50, o.x, o.y, (o.z || 0) + 50)) continue; bd = d; b = o; }
    return b;
  }
  /* What somebody knows who stands there: who has gone by, and which of the watch are close. Each of it is so. */
  function knows(s, o) {
    const m = WW.marks && WW.marks.where(s); if (m && m !== o && m.mark && m.mark.i > 0 && hypot(m.x - o.x, m.y - o.y) < T.passed) return { line: m.mark.with.length ? 3 : 4, to: [m.x, m.y] };
    return s.guards.filter((g) => g.hp > 0 && g.mode !== 'gone' && hypot(g.x - o.x, g.y - o.y) < 900).length > 1 ? { line: 7 } : { line: 5 };
  }
  function call(s, o) {
    const A = s.aloud, p = s.player, n = small(o.id * 3 + 1), how = o.mark ? 'mark' : n < 0.4 ? 'stiff' : n < 0.75 ? 'knows' : 'runs'; A.heard.push(o.id); A.heed = { id: o.id, how, t: -speak(s, 'dark') * 0.7, i: 0 }; o.from = [p.x, p.y]; o.spoke = s.time; /* and no word of his own about his cat */ p.ask = 0; if (s.tip && s.tip.act === 'talk') s.tip = null;
  }
  /* crowd.js and marks.js ask: does this one stand and listen now? Then he does nothing else in this step. */
  function heeds(s, o, dt) {
    const A = s.aloud, H = A && A.heed; if (!H || H.id !== o.id) return false; if (o.mode !== 'walk' || o.held || o.air || o.dragged || o.stagger > 0 || o.cut || o.maim > 0) { A.heed = null; return false; }
    H.t += dt; o.speed = 0; o.st = 0; o.act = H.t < 0 ? 'look' : H.how === 'knows' ? 'wait' : 'stiff'; if (H.t < 0) return true; const K = WW.mod.crowd.kit, k = H.how === 'knows' ? knows(s, o) : null;
    if (!H.i) { H.i = 1; const l = (n) => WW.script.line('street-answers-' + n); if (H.how === 'mark') { o.mark.wary = s.time + 18; K.tell(s, o, WW.script.line(`${WW.scent.NAME[o.mark.key]}-seen-1`)); } else K.tell(s, o, l(H.how === 'stiff' ? 1 + (o.id % 2) : H.how === 'runs' ? 6 : k.line)); if (k && k.to) { K.face(o, atan2(k.to[1] - o.y, k.to[0] - o.x), 1, 9); o.act = 'point'; } }
    if (H.t < T.long[H.how]) return true; A.heed = null; o.nervy = s.time + 60; o.act = 'walk'; if (H.how === 'runs') WW.mod.crowd.fright(s, o, 0, s.player.x, s.player.y); return false;
  }

  WW.mod.aloud = {
    init(s) { s.aloud = fresh(); },
    step(s, inp) {
      const A = s.aloud || (s.aloud = fresh()), p = s.player; if (s.lane || s.story || s.mode !== 'night') return; if (A.heed && !byId(s, A.heed.id)) A.heed = null; if (p.form !== 'wolf') { A.held = 0; return; }
      holding(s, A, p); warns(s, A, p); if (p.speed > T.still) return; const press = inp && inp.use && !s.prev.use; if (!press && s.frame % 6 && !A.to) return; const o = press || s.frame % 6 === 0 ? whom(s) : byId(s, A.to); A.to = o ? o.id : 0; if (!o || s.tip) return;
      if (press) { A.to = 0; call(s, o); return; } s.tip = { key: 'E', text: 'Speak to ' + o.name, act: 'talk' };
    },
  };
  WW.aloud = { T, speak, whom, heeds };
})(typeof window !== 'undefined' ? window : globalThis);
