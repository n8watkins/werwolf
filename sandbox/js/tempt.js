/* What the wolf says to him, as words in the middle of the screen (view.js), without a name beside them: see "The wolf and the voice" in docs/WORLD.md.
 * It is Tom's own voice. It tempts, and what it says it hears or smells is always there. At most once in REST seconds, and once in GNAW while he starves: there it is harsh. Never near his wife or a child, never in Perkin's lane, which has words of its own (lane.js).
 * It only ever speaks. No dice: with or without it a night goes the same way. */
(function (root) {
  const WW = root.WW, S0 = WW.sim, DT = WW.DT, H = WW.CONFIG.hunger, emit = S0.emit, { hypot, max, abs } = Math;
  const REST = 300, GNAW = 45, FIRST = 60, LATER = 30, SHOW = 4.5, HOLD = 10; // seconds between two of them, the same while he starves, and before the first of a night; what only lies in the air (blood, a heart) leaves room this long for what matters more; how long one stands there; how long one waits for a quiet moment before it is dropped
  const NEAR = 600, SMELL = [140, 900], DOOR = 130, WAIT = 1.5, CLOSE = 300, HUNGRY = 45, FULL = 80; // this near his wife or a child it is silent; how near and how far blood is worth a word; how near the door; how long either must last; this near a man of the watch who is after him it is silent; from what hunger on it minds that he goes away without eating, and below what hunger a meal has done him good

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
      ['I will remember where that one lives.', 'I can wait. You cannot.']],
    starves: [['You are starving. Every heart out here is food.', 'Eat. You have nobody left to be good for.'],
      ['We are starving. The next one, whoever it is.', 'We cannot carry him home if we cannot stand.'],
      ['I am starving. I hear them all.', 'Whoever is nearest. I do not need a name.']],
    sinks: [['You are wasting away for strangers. Eat.', 'That is your own flesh you are burning.'],
      ['We are feeding on ourselves. One heart ends that.', 'We grow weak, and they sleep soundly.'],
      ['I gnaw on you until you bring me something.', 'I do not pity them. I do not pity you.']],
    eaten: [['There. You are warm again.', 'You feel better. You may say so.'],
      ['We are strong enough to find him now.', 'That was one of them. We owe them nothing.'],
      ['I am full. What was the boy called?', 'That was nobody. I would have known.']],
  };
  const RANK = { heart: 0, blood: 0, starves: 1, sinks: 1, eaten: 2, refused: 3 }, stage = (s) => (s.lost >= 5 ? 2 : s.lost >= 2 ? 1 : 0);

  /* wait: how long it is still silent, quiet: how long it has been. o: what he kept from the last night, or nothing. */
  const fresh = (o) => ({ wait: max(FIRST, (o && o.wait) || 0), quiet: 0, last: (o && o.last) || '', n: Object.assign({}, o && o.n), due: null, word: null, air: '', t: 0, left: null, held: 0 });
  /* Is this no moment for it: as a man, over a meal, in a talk, in a fight or with a man of the watch close behind him, on the ground, or near those it is ashamed of. */
  const kin = (s) => s.people.some((o) => WW.kin(o) && o.hp > 0 && hypot(o.x - s.player.x, o.y - s.player.y) < NEAR);
  const busy = (s, p) => p.form !== 'wolf' || !!p.eat || !!s.talk || p.stun > 0 || s.bosses.some((b) => b.hp > 0 && (b.mode === 'fight' || b.mode === 'strike')) || s.guards.some((g) => g.hp > 0 && (g.mode === 'chase' || g.mode === 'attack') && hypot(g.x - p.x, g.y - p.y) < CLOSE) || kin(s);

  /* What the last steps mean to it. Only one thing waits at a time, the one that weighs most. */
  function due(V, k, t) { if (!V.due || RANK[k] >= RANK[V.due.k]) V.due = { k, t, hold: HOLD }; }
  /* Somebody alive out of his jaws or his paws, of his own will: not by a blow, not torn loose, not thrown. */
  function loose(s, V, id) { const o = WW.fight.byId(s, id); if (o && o.hp > 0 && !o.air && !s.player.eat && !s.fx.some((f) => f.k === 'hurt' || f.k === 'torn' || f.k === 'throw')) V.left = { id, t: 0 }; }
  function listen(s, V, p) {
    for (const f of s.fx) {
      if (f.k === 'lost') { V.left = null; due(V, 'eaten', 1.5); } // half of a person or a man of the watch
      else if (f.k === 'letgo') loose(s, V, f.id);
      else if (f.k === 'kill') { const o = WW.fight.byId(s, f.id); if (o && (o.group === 'person' || o.group === 'guard') && hypot(o.x - p.x, o.y - p.y) < 120) V.left = { id: f.id, t: 0 }; }
    }
    const h = p.hold ? p.hold.id : 0; if (V.held && !h && !p.drag) loose(s, V, V.held); V.held = h;
    // Refused: he had somebody, was hungry, and went away without eating him, with nobody after him who drove him off
    const L = V.left, o = L && WW.fight.byId(s, L.id); if (L && (!o || p.hunted > 0 || (L.t += DT) > 40)) V.left = null; else if (L && !p.eat && !p.drag && !p.hold && hypot(o.x - p.x, o.y - p.y) > 260) { V.left = null; if (p.hunger >= HUNGRY && WW.knack(s, 'back', 0, 1)) due(V, 'refused', 0.5); }
  }
  /* Is it still so when it comes to be said? */
  const holds = (k, p) => (k === 'starves' ? WW.starving(p) > 0 : k === 'sinks' ? p.starve > H.deep : k !== 'eaten' || p.hunger < FULL);
  /* What lies in the air: somebody who bleeds and lives, or somebody behind a shut door that he has before him. It has to stay there for a moment, and he has to stand still or creep at the door. */
  const bleeds = (o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && !o.held && (o.maim > 0 || (o.group === 'guard' && o.hp < o.max * 0.4));
  function air(s, p) {
    const d = (o) => hypot(o.x - p.x, o.y - p.y); for (const l of [s.people, s.guards]) if (l.some((o) => bleeds(o) && d(o) > SMELL[0] && d(o) < SMELL[1])) return 'blood';
    return p.speed < 90 && !p.room && s.people.some((o) => o.mode === 'in' && o.hp > 0 && o.door !== null && o.door !== undefined && d(o) < DOOR && abs((o.z || 0) - p.z) < 60 && WW.geo.sees(p.x, p.y, p.z + 50, o.x, o.y, (o.z || 0) + 50)) ? 'heart' : '';
  }

  WW.mod.tempt = {
    init(s) { s.voice = fresh(s.voice); },
    step(s) {
      const V = s.voice || (s.voice = fresh()), p = s.player, starves = WW.starving(p) > 0; V.wait -= DT; V.quiet += DT; if (V.word && (V.word.t -= DT) <= 0) V.word = null; if (V.word && kin(s)) V.word = null; if (s.mode !== 'night') { V.due = V.left = null; return; }
      listen(s, V, p); if (V.wait > 0 && !(starves && V.quiet > GNAW)) { V.due = null; V.air = ''; V.t = 0; return; }
      if (starves && !V.due) due(V, p.starve > H.deep ? 'sinks' : 'starves', 4.5); // and it is still up to him
      if (V.wait < -LATER && !V.due && s.frame % 10 === 0) { const k = busy(s, p) ? '' : air(s, p); V.t = k && k === V.air ? V.t + 10 * DT : 0; V.air = k; if (k && k !== V.last && V.t >= WAIT) due(V, k, 0); }
      const D = V.due; if (!D || (D.t -= DT) > 0) return; if (busy(s, p)) { if ((D.hold -= DT) <= 0) V.due = null; return; } if (!holds(D.k, p)) { V.due = null; return; }
      const at = stage(s), n = V.n[D.k] = (V.n[D.k] === undefined ? s.seed : V.n[D.k]) + 1; V.due = null; V.last = D.k; V.wait = REST; V.quiet = V.t = 0; V.air = ''; V.word = { text: LINES[D.k][at][n % 2], t: SHOW }; emit(s, 'word', { x: p.x, y: p.y, z: p.z + 70 });
    },
  };
  /* keep(s): what goes with him into the next night: how long it is still silent (after Perkin's lane, where it has just spoken, the whole time), what it spoke of last and which lines were said. */
  WW.tempt = { LINES, REST, keep: (s) => s && s.voice ? { wait: s.voice.wait, last: s.voice.last, n: s.voice.n } : null };
})(typeof window !== 'undefined' ? window : globalThis);
