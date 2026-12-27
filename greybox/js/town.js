/* What the town knows, what it says, and how it behaves on the second evening.
 *
 * The rule: the page and the evening are built ONLY from townKnows(), and
 * townKnows() is built ONLY from recorded events. Nothing here can see the wolf's
 * hunger, its size, or a killing nobody lived to describe.
 */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const C = WW.CONFIG;

  WW.PEOPLE = {
    baker:  { name: 'Hob', title: 'Hob the baker' },
    beggar: { name: 'Old Wat', title: 'Old Wat the beggar' },
    smith:  { name: 'Gervase', title: 'Gervase the smith' },
    widow:  { name: 'Maud', title: 'Maud the widow' },
    wife:   { name: 'Agnes', title: 'Agnes the farmer’s wife' },
    watch0: { name: 'the watchman', title: 'The watchman' },
  };
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const who = (id) => (WW.PEOPLE[id] || WW.PEOPLE.watch0).title;

  /* Reduce the private record to what living people could tell each other. */
  function townKnows(events) {
    const eaten = events.filter((e) => e.type === 'humanEaten');
    const dead = new Set(eaten.map((e) => e.victim));
    const told = events.filter((e) => !dead.has(e.who));
    const oncePer = (type) => {
      const best = {};
      for (const e of told) {
        if (e.type !== type) continue;
        const old = best[e.who];
        if (!old || (e.victim && !old.victim)) best[e.who] = e;
      }
      return Object.values(best);
    };
    return {
      missing: eaten.map((e) => ({ id: e.id, victim: e.victim })),
      cows: events.filter((e) => e.type === 'cowEaten').map((e) => ({ id: e.id })),
      sightings: oncePer('wolfSeen'),
      changes: oncePer('changeSeen'),
      farmerSeen: oncePer('farmerSeen'),
      stalls: events.filter((e) => e.type === 'stallBroken').map((e) => ({ id: e.id, stall: e.stall })),
      clothesTaken: events.filter((e) => e.type === 'clothesTaken').map((e) => ({ id: e.id, place: e.place })),
      notHome: events.filter((e) => e.type === 'notHome').map((e) => ({ id: e.id })),
    };
  }

  function fear(k) {
    const f = C.fear;
    return k.missing.length * f.missing + k.cows.length * f.cow + k.stalls.length * f.stall +
      k.sightings.reduce((n, s) => n + (s.victim ? f.sawKill : f.sighting), 0);
  }
  function suspicion(k) {
    const s = C.suspicion;
    return k.farmerSeen.reduce((n, e) => n + s[e.clothes], 0) + k.changes.length * s.sawChange +
      (k.notHome.length ? s.notHome : 0);
  }

  // Guesses. These are allowed to be wrong; the absence itself is not.
  const ABSENT = {
    baker: 'The oven was cold this morning. Hob the baker has not been seen. His brother says he owed money in Southwark.',
    beggar: 'Old Wat the beggar is not on the church step. Nobody noticed until noon.',
    smith: 'The smithy is shut and Gervase the smith did not come home. They suppose he is drunk somewhere.',
    widow: 'Maud the widow went out last night and has not come back. They are dragging the river for her.',
    wife: 'Agnes the farmer’s wife is gone from her house. Her shoes are gone with her, so perhaps she meant to go.',
  };
  function beast(e) {
    if (e.dist > 170) return ['a stray dog, a big one', 'a bear, or two men under a hide', 'a horse without a rider, running low'][e.size - 1];
    return ['a grey dog, too long in the leg', 'a wolf the size of a calf', 'something with the shoulders of an ox'][e.size - 1];
  }
  const DRESS = {
    whole: (e) => `${who(e.who)} saw the farmer ${e.place} before first bell, and wondered what he was selling at that hour.`,
    torn: (e) => `${who(e.who)} saw the farmer ${e.place} at first light with his clothes in ribbons. A dog, he must have said, or a fence.`,
    gone: (e) => `${who(e.who)} saw the farmer ${e.place} at first light without a stitch on him. It is being blamed on ale.`,
    stolen: (e) => `${who(e.who)} saw the farmer ${e.place} at first light in a shirt that did not fit him.`,
  };

  /* Returns [{ text, from: [event ids] }]. Every line names the events it rests on. */
  function townPage(k) {
    const out = [];
    const say = (text, ...from) => out.push({ text, from });
    const seenKill = {};
    for (const s of k.sightings) if (s.victim) (seenKill[s.victim] = seenKill[s.victim] || []).push(s);

    for (const m of k.missing) {
      const w = seenKill[m.victim];
      if (w) say(`${who(m.victim)} is dead or carried off. ${who(w[0].who)} saw it happen ${w[0].place}: ${beast(w[0])}.`, m.id, w[0].id);
      else say(ABSENT[m.victim], m.id);
    }
    for (const c of k.changes)
      say(`${who(c.who)} says the farmer fell down ${c.place} and ${c.dawn ? 'that a beast lay there first, and then it was him' : 'did not get up as a man'}. People have asked ${WW.PEOPLE[c.who] && c.who !== 'watch0' ? WW.PEOPLE[c.who].name : 'him'} to stop saying it.`, c.id);
    const plain = k.sightings.filter((s) => !s.victim);
    for (const s of plain.slice(0, 2)) say(`${who(s.who)} saw ${beast(s)}, ${s.place}.`, s.id);
    if (plain.length > 2) say('Others say they saw it too. No two of them agree on the size.', ...plain.slice(2).map((s) => s.id));
    if (k.cows.length) {
      const n = ['', 'A cow is', 'Two cows are', 'Three cows are'][Math.min(3, k.cows.length)];
      say(`${n} missing from the pen. ${k.sightings.length ? 'The gate was not touched.' : 'They are looking for thieves from Essex.'}`, ...k.cows.map((c) => c.id));
    }
    if (k.stalls.length) say(`${k.stalls.length > 1 ? 'Market stalls were' : 'A market stall was'} smashed in the night. The owners blame each other.`, ...k.stalls.map((s) => s.id));
    for (const f of k.farmerSeen.slice(0, 2)) say(DRESS[f.clothes](f), f.id);
    if (k.farmerSeen.length > 2) say('The farmer was seen by others on his way home as well.', ...k.farmerSeen.slice(2).map((f) => f.id));
    if (k.notHome.length) say('The farmer was not in his house when the street woke. His cows were not milked.', ...k.notHome.map((f) => f.id));
    if (k.clothesTaken.length) say(`A shirt and hose were taken from a line ${k.clothesTaken[0].place}.`, k.clothesTaken[0].id);
    if (!out.length) say('Nothing is said. It was a quiet night. Eggs are dear.');
    return out;
  }

  /* How the same street behaves the next evening. */
  function evening(k) {
    const f = fear(k), s = suspicion(k);
    const gone = new Set(k.missing.map((m) => m.victim));
    const scared = new Set(k.sightings.concat(k.changes).map((e) => e.who));
    const alive = ['wife', 'smith', 'baker', 'widow', 'beggar'].filter((id) => !gone.has(id));
    let out = alive.filter((id) => !scared.has(id));
    if (f >= C.fear.empty) out = out.slice(0, 1);
    else if (f >= C.fear.fewer) out = out.slice(0, 2);
    return {
      out, indoors: alive.filter((id) => !out.includes(id)), missing: [...gone],
      watchmen: 1 + (f >= C.fear.fewer ? 1 : 0) + (f >= C.fear.empty ? 1 : 0),
      guardPen: k.cows.length > 0,
      tavernShut: f >= C.fear.fewer,
      distrust: s >= C.suspicion.distrust,
      followed: s >= C.suspicion.followed,
      cowsGone: k.cows.length,
    };
  }

  /* One line each, no dialogue trees. `k` is null on the first day. */
  const DAY = {
    baker: ['Two for a penny. The third is for your wife.', 'You look thin. Eat it while it is hot.'],
    beggar: ['God keep you, farmer. And your pockets.', 'You gave me a penny at Easter. I remember it.'],
    smith: ['Your hinge is done. Pay me when the calves sell.', 'My girl is to be married at Michaelmas.'],
    widow: ['Six years Tuesday. I still lay his place.', 'You were kind to him at the end. I do not forget it.'],
    wife: ['Come straight home tonight. You promised the children.', 'There is broth on. Do not be late again.'],
    watch0: ['Full moon. Good. I can see my feet.', 'Curfew at dusk. That means farmers too.'],
  };
  function line(id, k, n, wearing) {
    if (!k) return DAY[id][n % DAY[id].length];
    const s = suspicion(k), f = fear(k);
    const saw = k.sightings.find((e) => e.who === id);
    if (k.farmerSeen.some((e) => e.who === id)) return id === 'wife' ? 'I saw you come up the road. I saw all of it.' : 'I saw you this morning. I have not said so to everyone.';
    if (id === 'wife' && k.notHome.length) return 'The bed was cold. The children asked me where you were.';
    if (saw) return 'You did not see it. You would not be standing here.';
    if (s >= C.suspicion.distrust) return id === 'wife' ? 'They stop talking when I come to the well.' : 'That is close enough, farmer.';
    if (wearing === 'stolen') return 'That is a good shirt. My cousin had one like it.';
    if (k.missing.length) {
      const m = k.missing[(n + id.length) % k.missing.length].victim;
      return `Have you seen ${m === 'wife' ? 'your wife' : WW.PEOPLE[m].name}? Nobody has.`;
    }
    if (k.sightings.length) return 'Bar your door tonight. They are saying there is a beast.';
    if (k.cows.length) return 'I heard about your cows. There are thieves about.';
    if (f > 0) return 'Something was in the market last night. Look at the state of it.';
    return DAY[id][(n + 1) % DAY[id].length];
  }

  WW.town = { townKnows, townPage, evening, fear, suspicion, line, cap };
})(typeof globalThis !== 'undefined' ? globalThis : window);
