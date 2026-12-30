/* What the wolf says to him, as words in the middle of the screen (view.js), without a name beside them: see "The wolf and the voice" in docs/WORLD.md.
 * It is Tom's own voice. It tempts, and what it says it hears or smells is always there. At most once in REST seconds, and once in GNAW while he starves: there it is harsh. Never near his wife or a child, never in Perkin's lane, which has words of its own (lane.js).
 * What it says while he follows somebody (TALES, and what scent.js gives it with tell) comes under the same roof: one line at a time, and never while somebody close by is speaking. The words are in script.js, under head-.
 * It only ever speaks. No dice: with or without it a night goes the same way. */
(function (root) {
  const WW = root.WW, S0 = WW.sim, DT = WW.DT, H = WW.CONFIG.hunger, emit = S0.emit, { hypot, max, min, abs } = Math;
  const REST = 300, GNAW = 45, FIRST = 60, LATER = 30, SHOW = 4.5, HOLD = 10; // seconds between two of them, the same while he starves, and before the first of a night; what only lies in the air (blood, a heart) leaves room this long for what matters more; how long one stands there; how long one waits for a quiet moment before it is dropped
  const NEAR = 600, SMELL = [140, 900], DOOR = 130, WAIT = 1.5, CLOSE = 300, HUNGRY = 45, FULL = 80; // this near his wife or a child it is silent; how near and how far blood is worth a word; how near the door; how long either must last; this near a man of the watch who is after him it is silent; from what hunger on it minds that he goes away without eating, and below what hunger a meal has done him good

  /* you, then we, and in the end I: by how much of his son he has lost (s.lost). Two for each moment, said in turn. */
  const W = (id) => WW.script.line('head-' + id), LINES = {}; for (const [k, l] of Object.entries({
    blood: ['hurt-1 hurt-1b', 'hurt-2 hurt-2b', 'hurt-3 hurt-3b'], heart: ['door-1 door-1b', 'door-1c door-1d', 'door-2b door-2'], refused: ['kill-4 kill-4b', 'kill-4c kill-4d', 'kill-4e kill-4f'],
    starves: ['starving-1 starving-2', 'starving-4b starving-4', 'starving-6b starving-6'], sinks: ['starving-3 starving-3b', 'starving-5b starving-5', 'starving-7 starving-7b'], eaten: ['meal-1b meal-1', 'meal-4 meal-4b', 'son-6 meal-5'],
  })) LINES[k] = l.map((q) => q.split(' ').map(W)); const SATED = ['meal-2', 'meal-3', 'son-6'].map(W); // these only to somebody who is full
  /* What it says besides, on Tom's own path only (as long as there is somebody to follow, lead.js): each of these once a night at most, and with a long silence between them. By the three ages again, one or two for each. */
  const TALES = {
    alone: ['alone-1', 'alone-2', 'alone-3'], hungry: ['hungry-1 hungry-2', 'hungry-3', 'hungry-4'], hold: ['hold-1 hold-2', 'hold-3', 'hold-4'], kill: ['kill-1', 'kill-2', 'kill-3'], mercy: ['mercy-1 mercy-2', 'mercy-3', 'mercy-4'],
    village: ['village-1', 'village-2', 'village-3'], home: ['home-1', 'home-2', 'home-3'], dawn: ['dawn-1', 'dawn-2', 'dawn-3'],
  }, APART = 75, SOON = 12, STAY = 40; // seconds between two of these; between anything at all and what belongs to the trail; and how long that waits for a quiet moment
  const RANK = { heart: 0, blood: 0, starves: 1, sinks: 1, eaten: 2, refused: 3 }, stage = (s) => (s.lost >= 5 ? 2 : s.lost >= 2 ? 1 : 0);

  /* wait: how long it is still silent, quiet: how long it has been. o: what he kept from the last night, or nothing. */
  const fresh = (o) => ({ did: [], tale: null, over: 0, lost: null, wait: max(FIRST, (o && o.wait) || 0), quiet: 0, last: (o && o.last) || '', n: Object.assign({}, o && o.n), due: null, word: null, air: '', t: 0, left: null, held: 0 });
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
  /* Is somebody speaking whom he can hear? The wolf himself counts. */
  const spoken = (s, p) => s.said.some((v) => { if (v.id === 'wolf') return true; for (const l of [s.people, s.guards, s.bosses]) { const o = l.find((q) => q.id === v.id); if (o) return hypot(o.x - p.x, o.y - p.y) < 700; } return false; });
  /* Something that belongs to tonight's trail: it comes before the others, as soon as it is quiet. */
  function tell(s, id) { const V = s.voice; if (V) V.tale = { id, hold: STAY, first: 1 }; }
  const say = (s, V, p, id) => { V.quiet = 0; V.word = { text: WW.script.line(id), t: SHOW }; emit(s, 'word', { x: p.x, y: p.y, z: p.z + 70 }); };
  /* It knows the watch by the smell of iron. When he is as near to the one he follows as he has to be to go for them, and a man of the watch is near who knows nothing yet, it says so once. If he then keeps back until the iron is gone, it says that too.
   * V.iron: t when it last spoke of it, n how often, on 1 for as long as he heeds it (audio.js lets him hear those boots from further off), gone for how long none has been near. */
  const IRON = { mark: 780, near: 600, clear: 720, sure: 0.8, heed: 1.5, again: 40, gap: 6, late: 5 }; // how near he is to them and the iron to either; how far it is when it is gone, and for how long; the seconds he has to stop running; seconds between two warnings, after any other word, and after which it is too late to say that it is gone
  function iron(s, V, p) {
    const I = V.iron || (V.iron = { t: -IRON.again, n: 0, on: 0, gone: 0 }), o = s.lead.state === 'out' && WW.wary.stalks(s) && p.form === 'wolf' ? WW.marks.where(s) : null, d = (a, b) => hypot(a.x - b.x, a.y - b.y); if (!o || p.hold || p.drag || p.hunted > 0 || d(o, p) > IRON.mark * 1.5) { I.on = 0; return; }
    if (p.attack || WW.running(p) && s.time > I.t + IRON.heed || s.time > I.t + IRON.again) I.on = 0; /* that is not waiting */ const near = (r) => s.guards.filter((g) => g.hp > 0 && g.mode !== 'gone' && min(d(g, p), d(g, o)) < r), free = !V.word && V.quiet > IRON.gap && !busy(s, p) && !spoken(s, p);
    if (I.on) { I.gone = near(IRON.clear).length ? 0 : I.gone + 6 * DT; if (I.gone > IRON.late) I.on = 0; else if (I.gone > IRON.sure && free) { I.on = 0; say(s, V, p, 'head-iron-2' + ['', 'b', 'c'][stage(s)]); } return; }
    if (!free || s.time < I.t + IRON.again || d(o, p) > IRON.mark) return; const l = near(IRON.near); if (!l.length || l.some((g) => ['chase', 'attack', 'search'].includes(g.mode))) return;
    I.t = s.time; I.on = 1; I.gone = 0; say(s, V, p, ['head-iron-1 head-iron-3', 'head-iron-1b head-iron-3b', 'head-iron-1c'][stage(s)].split(' ')[I.n++ % 2] || 'head-iron-1c');
  }
  /* Which of TALES is true now, or ''. */
  function tale(s, V, p) {
    const d = (q) => (q ? hypot(q.x - p.x, q.y - p.y) : 1e9), S = WW.geo.world.spots, at = stage(s), H = WW.geo.world.town && WW.geo.world.town.his, new1 = (k) => !V.did.includes(k), held = p.pin || p.hold && !p.hold.bit && p.hold;
    if (V.over > 0 && new1('mercy')) return 'mercy'; if (V.dead > 2 && new1('kill') && (at < 2 ? V.dead < 9 : V.dead > 9)) return 'kill'; if (held && held.t > 1.5 && new1('hold')) return 'hold';
    if (new1('dawn') && s.night.length - s.night.t < 60) return 'dawn'; if (new1('home') && H && d(H) > 780 && d(H) < 1500) return 'home'; if (new1('village') && (at === 1 ? d(S.steward) < 420 : d(S.village) < 900)) return 'village';
    if (new1('hungry') && p.hunger > 62 && p.hunger < 97) return 'hungry'; if (!new1('alone') || p.room || s.guards.some((g) => g.hp > 0 && g.mode !== 'gone' && d(g) < 800)) return ''; const l = s.people.filter((o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && d(o) < 900);
    return l.length === 1 && d(l[0]) < 600 && !l[0].held && WW.geo.sees(p.x, p.y, p.z + 50, l[0].x, l[0].y, (l[0].z || 0) + 50) && (at < 2 ? l[0].mode === 'walk' : l[0].mode === 'startle' || !!l[0].mark && l[0].mark.turn > 0) ? 'alone' : '';
  }
  /* Whom he has let live, and whom he has killed and leaves lying: for how long. And when a piece of his son is gone, that comes before all else. */
  function minds(s, V, p) {
    const L = s.lead; if (V.lost !== null && s.lost > V.lost && s.lost <= 5) V.tale = { id: 'head-son-' + s.lost, hold: STAY * 2, first: 1 }; else if (V.lost === null && s.lost > 5 && !V.tale) V.tale = { id: 'head-son-7', hold: 200, first: 0 }; V.lost = s.lost;
    if (L.told && L.state === 'out') V.over = 1; else if (V.over && s.fx.some((f) => f.k === 'kill')) V.over = 0; const o = s.people.find((q) => q.hp <= 0 && !q.eaten && !q.done && !q.stash && hypot(q.x - p.x, q.y - p.y) < 500 && s.dead.some((v) => v.id === q.id && s.time - v.t < 40)); V.dead = o && !p.eat && !p.drag ? (V.dead || 0) + DT : 0;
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
      const V = s.voice || (s.voice = fresh()), p = s.player, path = !!s.lead && !s.story && !s.lane && !s.free, starves = WW.starving(p) > 0; V.wait -= DT; V.quiet += DT; if (V.word && (V.word.t -= DT) <= 0) V.word = null; if (V.word && kin(s)) V.word = null; if (s.mode !== 'night') { V.due = V.left = null; return; }
      listen(s, V, p); if (path) {
        minds(s, V, p); const D = V.due && V.wait <= 0; if (!V.tale && !D && V.quiet > APART && s.night.t > 20 && s.frame % 20 === 0 && !busy(s, p)) { const k = tale(s, V, p); if (k) { const l = TALES[k][stage(s)].split(' '); V.did.push(k); V.tale = { id: 'head-' + l[s.seed % l.length], hold: 8, first: 0 }; } }
        const Q = V.tale; if (Q && ((Q.hold -= DT) <= 0)) V.tale = null; else if (Q && !V.word && V.quiet > SOON && !busy(s, p) && !spoken(s, p)) { V.tale = null; say(s, V, p, Q.id); return; }
        if (s.frame % 6 === 0) iron(s, V, p);
      }
      if (V.wait > 0 && !(starves && V.quiet > GNAW)) { V.due = null; V.air = ''; V.t = 0; return; }
      if (starves && !V.due) due(V, p.starve > H.deep ? 'sinks' : 'starves', 4.5); // and it is still up to him
      if (V.wait < -LATER && !V.due && s.frame % 10 === 0) { const k = busy(s, p) ? '' : air(s, p); V.t = k && k === V.air ? V.t + 10 * DT : 0; V.air = k; if (k && k !== V.last && V.t >= WAIT) due(V, k, 0); }
      const D = V.due; if (!D || (D.t -= DT) > 0) return; if (busy(s, p) || V.word || spoken(s, p)) { if ((D.hold -= DT) <= 0) V.due = null; return; } if (!holds(D.k, p)) { V.due = null; return; }
      const at = stage(s), n = V.n[D.k] = (V.n[D.k] === undefined ? s.seed : V.n[D.k]) + 1; V.due = null; V.last = D.k; V.wait = REST; V.quiet = V.t = 0; V.air = ''; V.word = { text: D.k === 'eaten' && p.hunger < 40 && n % 2 ? SATED[at] : LINES[D.k][at][n % 2], t: SHOW }; emit(s, 'word', { x: p.x, y: p.y, z: p.z + 70 });
    },
  };
  /* keep(s): what goes with him into the next night: how long it is still silent (after Perkin's lane, where it has just spoken, the whole time), what it spoke of last and which lines were said. */
  WW.tempt = { LINES, TALES, REST, stage, tell, keep: (s) => s && s.voice ? { wait: s.voice.wait, last: s.voice.last, n: s.voice.n } : null };
})(typeof window !== 'undefined' ? window : globalThis);
