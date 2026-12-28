/* What the wolf says to him, as words in the middle of the screen (view.js), without a name beside them: see "The wolf and the voice" in docs/WORLD.md.
 * It is Tom's own voice. It tempts, and what it says it hears or smells is always there. At most once in REST seconds, never near his wife or a child, never in Perkin's lane, which has words of its own (lane.js).
 * No dice: with or without it a night goes the same way. */
(function (root) {
  const WW = root.WW, S0 = WW.sim, DT = WW.DT, emit = S0.emit, { hypot, max, abs } = Math;
  const REST = 300, FIRST = 60, LATER = 30, SHOW = 4.5, HOLD = 10; // seconds between two of them, and before the first of a night; what only lies in the air (blood, a heart) leaves room this long for what matters more; how long one stands there; how long one waits for a quiet moment before it is dropped
  const NEAR = 600, SMELL = [140, 900], DOOR = 130, WAIT = 1.5, CLOSE = 300, HUNGRY = 45, STARVES = 74; // this near his wife or a child it is silent; how near and how far blood is worth a word; how near the door; how long either must last; this near a man of the watch who is after him it is silent; from what hunger on it minds that he goes away without eating, and from what hunger on he starves (night.js, LEVEL)

  /* you, then we, and in the end I: by how much of his son he has lost (s.lost). Two for each moment, said in turn. */
  const LINES = {
    blood: [['Somebody near is bleeding. You smell it too.', 'Blood, close by. It will not get far.'],
      ['Somebody is bleeding. We could end it for them.', 'We smell blood. We know what it is for.'],
      ['I smell blood. I am already on my way.', 'Blood. I did not have to look for it.']],
    heart: [['There is a heart behind that door. Listen.', 'Somebody breathes behind that door. The wood is thin.'],
      ['We hear a heart in there. Doors open.', 'A heart behind the door. We need not knock.'],
      ['I hear a heart behind that door. I can wait.', 'I hear you in there. That is only wood.']],
    refused: [['You are hungry and you walk away. For whom?', 'You had it. You will want it back.'],
      ['We are still hungry. That is your doing.', 'We had it. You let it go.'],
      ['I did not ask you.', 'I will eat, with you or without you.']],
    freed: [['You held on. You are still hungry.', 'You pulled yourself back. It will come again.'],
      ['We are still hungry. Holding on does not feed us.', 'We could have had it behind us.'],
      ['You cannot hold me every time.', 'I am still here.']],
    starves: [['You are starving. Every heart out here is food.', 'Eat. You have nobody left to be good for.'],
      ['We are starving. The next one, whoever it is.', 'We cannot carry him home if we cannot stand.'],
      ['I am starving. Get out of my way.', 'Whoever is nearest. I do not need a name.']],
    eaten: [['There. You are warm again.', 'You feel better. You may say so.'],
      ['We are strong enough to find him now.', 'That was one of them. We owe them nothing.'],
      ['I am full. What was the boy called?', 'That was nobody. I would have known.']],
  };
  const RANK = { heart: 0, blood: 0, starves: 1, eaten: 2, refused: 3, freed: 3 }, stage = (s) => (s.lost >= 5 ? 2 : s.lost >= 2 ? 1 : 0);

  /* o: what he kept from the last night, or nothing. */
  const fresh = (o) => ({ wait: max(FIRST, (o && o.wait) || 0), last: (o && o.last) || '', n: Object.assign({}, o && o.n), due: null, word: null, air: '', t: 0, left: null, held: 0, ate: 0 });
  /* Is this no moment for it: as a man, out of control, over a meal, in a talk, in a fight or with a man of the watch close behind him, on the ground, or near those it is ashamed of. */
  const kin = (s) => s.people.some((o) => (o.look === 'child' || /^Agnes\b/.test(o.name || '')) && o.hp > 0 && hypot(o.x - s.player.x, o.y - s.player.y) < NEAR);
  const busy = (s, p) => p.form !== 'wolf' || !!p.rage || !!p.eat || !!s.talk || p.stun > 0 || p.woke > 0 || s.bosses.some((b) => b.hp > 0 && (b.mode === 'fight' || b.mode === 'strike')) || s.guards.some((g) => g.hp > 0 && (g.mode === 'chase' || g.mode === 'attack') && hypot(g.x - p.x, g.y - p.y) < CLOSE) || kin(s);

  /* What the last steps mean to it. Only one thing waits at a time, the one that weighs most. */
  function due(V, k, t) { if (!V.due || RANK[k] >= RANK[V.due.k]) V.due = { k, t, hold: HOLD }; }
  /* Somebody alive out of his jaws or his paws, of his own will: not by a blow, not torn loose, not thrown. */
  function loose(s, V, id) { const o = WW.fight.byId(s, id); if (o && o.hp > 0 && !o.air && !s.player.eat && !s.fx.some((f) => f.k === 'hurt' || f.k === 'torn' || f.k === 'throw')) V.left = { id, t: 0 }; }
  function listen(s, V, p) {
    for (const f of s.fx) {
      if (f.k === 'calm') { if (f.how === 'freed') due(V, 'freed', 1); else if (V.ate) due(V, 'eaten', 1); V.ate = 0; }
      else if (f.k === 'lost') { V.left = null; if (p.rage) V.ate = 1; else due(V, 'eaten', 1.5); } // half of a person or a man of the watch
      else if (f.k === 'letgo') loose(s, V, f.id);
      else if (f.k === 'kill' && !p.rage) { const o = WW.fight.byId(s, f.id); if (o && (o.group === 'person' || o.group === 'guard') && hypot(o.x - p.x, o.y - p.y) < 120) V.left = { id: f.id, t: 0 }; }
    }
    const h = p.hold ? p.hold.id : 0; if (V.held && !h && !p.drag) loose(s, V, V.held); V.held = h;
    // Refused: he had somebody, was hungry, and went away without eating him, with nobody after him who drove him off
    const L = V.left, o = L && WW.fight.byId(s, L.id); if (L && (!o || p.hunted > 0 || (L.t += DT) > 40)) V.left = null; else if (L && !p.rage && !p.eat && !p.drag && !p.hold && hypot(o.x - p.x, o.y - p.y) > 260) { V.left = null; if (p.hunger >= HUNGRY) due(V, 'refused', 0.5); }
  }
  /* Is it still so when it comes to be said? */
  const holds = (k, p) => (k === 'starves' ? p.hunger >= STARVES : k !== 'eaten' || p.hunger < HUNGRY);
  /* What lies in the air: somebody who bleeds and lives, or somebody behind a shut door that he has before him. It has to stay there for a moment, and he has to stand still or creep at the door. */
  const bleeds = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && !o.held && (o.maim > 0 || (o.group === 'guard' && o.hp < o.max * 0.4));
  function air(s, p) {
    const d = (o) => hypot(o.x - p.x, o.y - p.y); for (const l of [s.people, s.guards]) if (l.some((o) => bleeds(o) && d(o) > SMELL[0] && d(o) < SMELL[1])) return 'blood';
    return p.speed < 90 && !p.room && s.people.some((o) => o.mode === 'in' && o.hp > 0 && o.door !== null && o.door !== undefined && d(o) < DOOR && abs((o.z || 0) - p.z) < 60 && WW.geo.sees(p.x, p.y, p.z + 50, o.x, o.y, (o.z || 0) + 50)) ? 'heart' : '';
  }

  WW.mod.tempt = {
    init(s) { s.voice = fresh(s.voice); },
    step(s) {
      const V = s.voice || (s.voice = fresh()), p = s.player; V.wait -= DT; if (V.word && (V.word.t -= DT) <= 0) V.word = null; if (V.word && (p.rage || kin(s))) V.word = null; if (s.mode !== 'night') { V.due = V.left = null; return; }
      listen(s, V, p); if (V.wait > 0) { V.due = null; V.air = ''; V.t = 0; return; }
      if (p.hunger >= STARVES && !V.due && !p.rage && (V.last !== 'starves' || V.wait < -LATER)) due(V, 'starves', 4.5); // starving, and it is still up to him
      if (V.wait < -LATER && !V.due && s.frame % 10 === 0) { const k = busy(s, p) ? '' : air(s, p); V.t = k && k === V.air ? V.t + 10 * DT : 0; V.air = k; if (k && k !== V.last && V.t >= WAIT) due(V, k, 0); }
      const D = V.due; if (!D || (D.t -= DT) > 0) return; if (busy(s, p)) { if ((D.hold -= DT) <= 0) V.due = null; return; } if (!holds(D.k, p)) { V.due = null; return; }
      const at = stage(s), n = V.n[D.k] = (V.n[D.k] === undefined ? s.seed : V.n[D.k]) + 1; V.due = null; V.last = D.k; V.wait = REST; V.t = 0; V.air = ''; V.word = { text: LINES[D.k][at][n % 2], t: SHOW }; emit(s, 'word', { x: p.x, y: p.y, z: p.z + 70 });
    },
  };
  /* keep(s): what goes with him into the next night: how long it is still silent (after Perkin's lane, where it has just spoken, the whole time), what it spoke of last and which lines were said. */
  WW.tempt = { LINES, REST, keep: (s) => s && s.voice ? { wait: s.lane ? REST : s.voice.wait, last: s.voice.last, n: s.voice.n } : null };
})(typeof window !== 'undefined' ? window : globalThis);
