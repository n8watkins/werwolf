/* Who lives in the town: a name, a home and a family for everybody, out of a seed. Nothing here is ever saved, the same seed gives the same people.
 * WW.names.make(seed, {homes: [{door, village}], stalls}) -> {folk, houses, at(id), of(door), stalls, keeper, preacher}
 * One of the folk is {id, name, first, sex, age, kind, look, home, kin, as, house, trade, village}: `home` the number of a door or null, `kin` the ids of his people
 * and `as` what each of them is to him ('wife', 'brother'), `trade` the one place of work that is his own ('stall 3', 'keeper', 'preacher') or ''.
 * A house is {door, village, name, folk, kids, placed, paid}: `kids` are first names and never anybody one can meet; `placed` is the boy they were told is in service,
 * `paid` the husband of whom his wife was told that he has paid. */
(function (root) {
  const WW = (root.WW = root.WW || {}), FIRST_ID = 100000; // far above the numbers a game counts up itself
  /* As they were called in the 1200s, English and Norman. The names of the story (docs/WORLD.md) are nobody else's: no Tom, Agnes, Kester, Osbert, Gervase, Warin, Hawise, Perkin or Joan, and no Ingram, Edric or Colman. */
  const MEN = ('Adam Alan Aldred Alured Ansel Aubrey Baldwin Bartholomew Benedict Bernard Brice Clement Daniel Drew Edmund Edwin Elias Everard Fulk Gamel Geoffrey Gilbert Giles Godfrey Godwin Gregory Guy Hamo Harvey Henry Herbert Hob Hubert Hugh Ivo James Jordan Laurence Lambert Luke Martin Matthew Miles Nicholas Nigel Odo Oliver Orm Payn Peter Philip Piers Ralph Randal Reynold Richard Robert Robin Roger Roland Sampson Serlo Silvester Simon Stephen Theobald Thurstan Turold Vincent William Wulfric Wymund').split(' ');
  const WOMEN = ('Ada Adela Albreda Alditha Alice Amabel Amice Annora Aveline Avice Basilia Beatrice Cecily Christian Clarice Constance Denise Edith Ela Eleanor Ellen Emma Estrild Eva Felice Goda Gunnora Helewise Ida Idonea Isabel Isolda Juliana Katherine Lecia Lettice Lora Mabel Margaret Margery Matilda Maud Mary Muriel Nicola Osanna Parnell Philippa Richenda Rose Sabina Sarra Sibyl Swetyve Thea Wymark Ysolt').split(' ');
  /* By trade, by place, by what one looks like. None of the watch is called like this (guards.js has a list of its own), so no name is there twice. */
  const LAST = ('Archer|Arkwright|atte Bridge|atte Brook|atte Church|atte Gate|atte Green|atte Hill|atte Lane|atte Mill|atte Moor|atte Oak|atte Pool|atte Stile|atte Water|atte Well|Barber|Bark|Basset|Baxter|Bigge|Bird|Bond|Bray|Brewer|Brown|Bullock|Butcher|Carder|Chandler|Chapman|Clerk|Cooper|Corbet|Cotter|Crisp|Cutler|Dawber|de Barnet|de Ely|de Fulham|de Hackney|de Stepney|de Thame|Draper|Dyer|Farrier|Fisher|Fletcher|Fox|Fuller|Gardiner|Giffard|Glover|Good|Gray|Grubbe|Hayward|Heron|Hewer|Hogge|Hooper|Horner|Hunte|Kite|Lamb|le Long|le Rous|le Wyte|Lister|Loveday|Lyte|Mason|Mercer|Miller|Mortimer|Mustard|Nightingale|Page|Palmer|Parker|Partridge|Peck|Peverel|Picot|Plummer|Potter|Proud|Pye|Quick|Reeve|Roper|Russel|Salter|Sawyer|Shepherd|Skinner|Slater|Spicer|Sprot|Stark|Swift|Tanner|Thatcher|Tiler|Tredgold|Trigg|Turner|Tyrel|Underhill|Vaux|Webb|Weller|Whitlock|Wright|Wyse').split('|');
  const BROTHERS = ('Aelred Albin Alcuin Alexander Ambrose Andrew Anselm Anthony Aldhelm Athelstan Augustine Austin Bede Benet Boniface Botolph Bruno Columban Crispin Cuthbert Cyprian Dunstan Edmer Eustace Felix Francis Gabriel Gerard Gilbert Hilary Hugh Isidore Jerome John Jocelin Leo Leonard Mark Maurice Michael Neot Oswin Paul Paulinus Peter Raymond Robert Rufus Samson Sebastian Simeon Stephen Swithun Theodore Thomas Urban Valentine Victor Wilfrid Wulfstan').split(' ');
  const FEW = { beggar: 40, burner: 8, poacher: 6 };
  const MANS = [['porter', 0.21], ['carter', 0.23], ['smith', 0.17], ['merchant', 0.16], ['baker', 0.13], ['drunk', 0.1]], POOR = [['porter', 0.35], ['carter', 0.4], ['smith', 0.15], ['drunk', 0.1]], WOMANS = [['wife', 0.62], ['fishwife', 0.38]];

  /* The people of the story. They have fixed names and numbers, and stand in none of the lists above or below: whoever makes a town does not get them a second time. */
  const STORY = {
    agnes: { id: FIRST_ID - 10, name: 'Agnes', first: 'Agnes', sex: 'f', age: 30, kind: 'wife', look: 520, kin: [FIRST_ID - 9], as: ['son'] },
    wat: { id: FIRST_ID - 9, name: 'Kester', first: 'Kester', sex: 'm', age: 7, kind: 'child', look: 'child', kin: [FIRST_ID - 10], as: ['mother'] },
    osbert: { id: FIRST_ID - 8, name: 'Osbert', first: 'Osbert', sex: 'm', age: 38, kind: 'steward', look: 722, kin: [], as: [] },
    hawise: { id: FIRST_ID - 6, name: 'Hawise', first: 'Hawise', sex: 'f', age: 46, kind: 'wife', look: 1287, kin: [], as: [] },
    sticks: { id: FIRST_ID - 7, name: 'Diggory', first: 'Diggory', sex: 'm', age: 33, kind: 'carter', look: 337, kin: [], as: [] },
    // Whom he follows by night, and who goes with them when they have been warned (marks.js)
    clerk: { id: FIRST_ID - 11, name: 'Ingram', first: 'Ingram', sex: 'm', age: 41, kind: 'clerk', look: 1064, kin: [FIRST_ID - 12], as: ['brother'], village: false },
    edric: { id: FIRST_ID - 12, name: 'Edric', first: 'Edric', sex: 'm', age: 36, kind: 'smith', look: 419, kin: [FIRST_ID - 11], as: ['brother'], village: false },
    colman: { id: FIRST_ID - 13, name: 'Colman', first: 'Colman', sex: 'm', age: 29, kind: 'porter', look: 853, kin: [], as: [], village: false },
    wilkin: { id: FIRST_ID - 14, name: 'Wilkin', first: 'Wilkin', sex: 'm', age: 47, kind: 'carter', look: 1190, kin: [], as: [], village: false },
    sewal: { id: FIRST_ID - 15, name: 'Sewal', first: 'Sewal', sex: 'm', age: 24, kind: 'carter', look: 655, kin: [], as: [], village: false },
    hamond: { id: FIRST_ID - 16, name: 'Hamond', first: 'Hamond', sex: 'm', age: 39, kind: 'porter', look: 233, kin: [], as: [], village: false },
    alwin: { id: FIRST_ID - 17, name: 'Alwin', first: 'Alwin', sex: 'm', age: 52, kind: 'baker', look: 901, kin: [], as: [], village: false },
    aylmer: { id: FIRST_ID - 18, name: 'Aylmer', first: 'Aylmer', sex: 'm', age: 31, kind: 'porter', look: 1407, kin: [], as: [], village: false },
    wistan: { id: FIRST_ID - 19, name: 'Wistan', first: 'Wistan', sex: 'm', age: 44, kind: 'porter', look: 78, kin: [], as: [], village: false },
  };
  for (const k in STORY) STORY[k] = Object.assign({ job: k, home: null, house: -1, trade: 'story', village: true }, STORY[k]);
  const TOLD = Object.values(STORY);

  function make(seed, places) {
    const D = WW.dice(seed * 77 + 13), any = (l) => l[(D() * l.length) | 0], pick = (l) => { let r = D(); for (const [k, v] of l) if ((r -= v) < 0) return k; return l[0][0]; };
    const folk = [], houses = [], had = new Set(), door = new Map(), T = { folk, houses, stalls: [], keeper: 0, preacher: 0 };
    T.at = (id) => folk[id - FIRST_ID] || TOLD.find((f) => f.id === id) || null; T.of = (d) => door.get(d) || [];
    /* A first name nobody in the town has together with this second one, and nobody in this house has at all. */
    const first = (h, sex) => { const l = sex === 'f' ? WOMEN : MEN; let i = (D() * l.length) | 0; for (let n = 0; n < l.length; n++, i = (i + 1) % l.length) if (!had.has(l[i] + ' ' + h.name) && !h.used.has(l[i])) break; h.used.add(l[i]); had.add(l[i] + ' ' + h.name); return l[i]; };
    const add = (o) => { const f = Object.assign({ id: FIRST_ID + folk.length, name: '', first: '', sex: 'm', age: 30, kind: 'porter', look: (D() * 1e6) | 0, home: null, kin: [], as: [], house: -1, trade: '', village: false }, o); folk.push(f); return f; };
    const live = (h, sex, age) => { const n = first(h, sex), f = add({ name: n + ' ' + h.name, first: n, sex, age: Math.round(age), kind: pick(sex === 'f' ? (h.village ? [['wife', 1]] : WOMANS) : h.village ? POOR : MANS), home: h.door, house: houses.indexOf(h), village: h.village }); h.folk.push(f.id); return f; };
    const tie = (a, b, ab, ba) => { a.kin.push(b.id); a.as.push(ab); b.kin.push(a.id); b.as.push(ba); }; // ab: what b is to a
    const wed = (a, b) => tie(a, b, 'wife', 'husband'), born = (c, p) => tie(c, p, p.sex === 'f' ? 'mother' : 'father', c.sex === 'f' ? 'daughter' : 'son'), side = (a, b) => tie(a, b, b.sex === 'f' ? 'sister' : 'brother', a.sex === 'f' ? 'sister' : 'brother'), sex = () => (D() < 0.5 ? 'f' : 'm');
    /* Who sleeps in one house. The small ones are only names, for their people to speak of. */
    const house = (q) => {
      const h = { door: q.door, village: !!q.village, name: any(LAST), folk: [], kids: [], used: new Set(), placed: '', paid: '' }, r = D(); houses.push(h); door.set(q.door, h.folk); const kids = (n) => { for (let i = 0; i < n; i++) { const g = sex(); h.kids.push({ first: first(h, g), sex: g }); } };
      if (r < 0.58) { const age = 24 + D() * 34, a = live(h, 'm', age), b = live(h, 'f', age - 6 + D() * 8); wed(a, b); if (age > 44 && D() < 0.6) { const c = live(h, sex(), age - 25); born(c, a); born(c, b); } else if (D() < 0.22) { const m = live(h, 'f', age + 24); born(a, m); tie(b, m, 'husband’s mother', 'son’s wife'); } else if (D() < 0.18) { const c = live(h, sex(), age - 4 + D() * 8); side(a, c); } if (age < 46) kids((D() * 4) | 0); }
      else if (r < 0.74) { const age = 42 + D() * 24, a = live(h, 'f', age), c = live(h, sex(), age - 22); born(c, a); if (D() < 0.4) { const d = live(h, sex(), age - 24); born(d, a); side(c, d); } }
      else if (r < 0.9) { const age = 20 + D() * 30, a = live(h, sex(), age), b = live(h, sex(), age + 1 + D() * 6); side(a, b); }
      else { live(h, sex(), 22 + D() * 40); if (D() < 0.3) kids(1); } return h;
    };
    for (const q of places.homes || []) house(q);
    // Two homes in the village have to be what the story needs: one whose man "has paid", and one whose boy is "well placed"
    const poor = houses.filter((h) => h.village), couple = (h) => h.folk.length === 2 && T.at(h.folk[0]).as[0] === 'wife';
    const boy = (h) => { let k = h.kids.find((c) => c.sex === 'm'); if (!k) { k = { first: first(h, 'm'), sex: 'm' }; h.kids.push(k); } h.placed = k.first; };
    { const h = poor.find(couple); if (h) { const [m, w] = h.folk.map(T.at); h.paid = m.first; w.kin = []; w.as = []; w.kind = 'wife'; h.folk.shift(); Object.assign(m, { home: null, house: -1, kin: [], as: [], trade: 'gone' }); } } // he is in no street and behind no door any more
    { const h = poor.find((o) => !o.paid && o.kids.length) || poor.find((o) => !o.paid); if (h) boy(h); } for (const h of houses) if (!h.placed && !h.paid && h.kids.some((k) => k.sex === 'm') && D() < 0.3) boy(h);
    // The trades that belong to one of them: a stall, the counter of the tavern, the steps of the market cross
    const town = folk.filter((f) => !f.village && f.home !== null), hire = (l, kind, trade) => { const f = l.filter((o) => !o.trade && (kind ? o.kind === kind : true)), o = f.length ? f[(D() * f.length) | 0] : null; if (o) o.trade = trade; return o; };
    for (let i = 0; i < (places.stalls || 0); i++) { const o = hire(town, ['baker', 'fishwife', 'merchant', 'wife'][i % 4], 'stall ' + i); T.stalls.push(o ? o.id : 0); if (o && i % 5 === 1) boy(houses[o.house]); }
    { const o = hire(folk.filter((f) => f.village && f.sex === 'm'), '', 'keeper'); if (o) { o.kind = 'baker'; T.keeper = o.id; } }
    // Whoever has no door: the brothers, the beggars, and those who live in the wood
    for (const n of BROTHERS) add({ name: 'Brother ' + n, first: n, kind: 'monk', age: Math.round(20 + D() * 45) }); T.preacher = folk[folk.length - 1].id; T.at(T.preacher).trade = 'preacher';
    for (const kind in FEW) for (let i = 0, last = null; i < FEW[kind]; i++) { const g = kind === 'beggar' ? sex() : 'm', h = { name: last && D() < 0.3 ? last.name.slice(last.first.length + 1) : any(LAST), used: new Set() }, n = first(h, g), o = add({ name: n + ' ' + h.name, first: n, sex: g, age: Math.round(24 + D() * 40), kind }); if (last && o.name.endsWith(' ' + last.name.slice(last.first.length + 1)) && !last.kin.length) side(last, o); last = o; }
    for (const h of houses) delete h.used; return T;
  }
  WW.names = { make, FIRST_ID, MEN, WOMEN, LAST, BROTHERS, STORY };
})(typeof globalThis !== 'undefined' ? globalThis : window);
