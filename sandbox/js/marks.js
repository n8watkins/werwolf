/* The people he follows by night, one after the other: who they are, who tells him of them by day, the way they go, where they stop and what they do there, what they say when he has hold of one, and what a dead one carries.
 * WW.MARKS[key] is plain data:
 *   key, name, trade; id: his number in names.js
 *   hint { who, lines }: who tells Tom by day (their kinds in names.js, with | between them) and what
 *   walk [{ at, act, s }]: the places in their order, by their names in spots or rooms, what he does there and for how many seconds. The first is where he sets out, at the last he goes in at the nearest door. With `road` (0 to 1) it is not the place itself but so far along the way of his carriage, which begins near the first place and ends near the last
 *   carry: what he has in his hand, if it is not what he carries. company: who goes with him when he has been warned, one for each step of `warned`
 *   talks: what he says when he is held, and only the last line says who is next, where and when. carries { what, line }: what lies beside him when he is dead, and what it tells: a place, and not when
 *   next: the key of the one after him, says: what he says on his way
 *   scent { who, by, near, where, lines, thing }: somebody else has something of his: who (and only so near the place `by`), where one hears of that, what they say when they give it, and what it is called
 *   begs, asks, goes: what he cries when nobody is near to help, what he calls into the dark when he has heard something, what he says when he is let go after he has talked. price: what is seen the next morning of what it cost to let him go
 * WW.marks.put(s, key, warned) sets him on his way and gives his number, 0 if that cannot be. WW.marks.where(s) gives the person, or null when he is dead or behind a door. WW.marks.end(s) says how his way ended: '' not yet, 'there' he got to the last door, 'home' he was let go and ran home,
 * 'hurt' somebody brought him in. WW.marks.hint(s) is the key of the one Tom could be told about now, or ''. When he sets out and what comes of it is lead.js and not here.
 * What he remembers is on himself, in o.mark: `key`, `i` the place he is at or on the way to, `leg` go, stop, light or home, `t` when that began, `l` and `k` the points of his way and the next of them, `turn` until when he stands and looks round and `to` where, `next` when he does it again, `wary` until when he goes faster,
 * `saw` how often he has seen the wolf and `last` when, `held` whether he is down under it, `lamp` the light he runs to, `with` the numbers of those who go with him, `said` how far he has got with what he says at this place, `road` the way of his carriage, `cart` whether it is there, `foot` whether he has had to leave it, `jam` for how long it has not got on. One who goes with him has only `key`, `of` (his number) and `side`. */
(function (root) {
  const WW = root.WW, geo = WW.geo, { wrap } = WW.m, { hypot, atan2, cos, sin, abs, max, min, floor, sqrt, PI } = Math, { emit, sight } = WW.sim, crowd = WW.mod.crowd, kit = crowd.kit, { K, move, face, tell } = kit, STORY = WW.names.STORY;
  /* go: how fast he walks, wary: how much faster once he has heard something, and for how many seconds. look: seconds between two times he stops and looks round, long: how long he does. see: how wide his eyes are open, near: how close a sound has to be for him to stop for it.
   * dim: so near a lamp he keeps to the far side of the street, step: from point to point of his way. watch: so near a man of the watch he stands still, wait: at most so long, rest: and then not again for so long. light: how long he stands in the light, lamp: how far he runs for one. home: so long after he was let go nobody needs to see him get there.
   * again: seconds between two times he takes fright at the wolf, lamps: how often he runs for a light. lead: how fast he leads his horse, hurry: how much faster in fear, head: how far to the side of her head he walks, jam: how long he waits when the carriage cannot go on. */
  const T = { go: 58, wary: 1.55, scared: 18, look: [9, 15], long: 1.9, see: 1.25, near: 700, dim: 175, step: 80, watch: 300, wait: 6, rest: 45, light: 7, lamp: 2600, home: 12, again: 4, lamps: 3, lead: 46, hurry: 1.5, head: 30, jam: 15 };

  const W = WW.script, line = W.line, words = W.words; // every word of theirs is in script.js
  const MARKS = {
    clerk: {
      key: 'clerk', name: 'Ingram', trade: 'a clerk', id: STORY.clerk.id,
      hint: { who: 'porter|carter', lines: [line('ingram-day-1'), line('ingram-day-2'), line('ingram-day-3'), line('ingram-where-1')] },
      scent: { who: 'hawise', where: line('ingram-where-1'), lines: words('ingram-scent'), thing: line('ingram-thing') }, begs: [line('ingram-jaws-1'), ...words('ingram-beg')], asks: line('ingram-seen-1'), goes: words('ingram-go'), price: line('ingram-home-3'),
      walk: [{ at: 'hall', act: 'wait', s: 5 }, { at: 'market', act: 'listen', s: 10 }, { at: 'church', act: 'stand', s: 9 }, { at: 'perkin', act: 'read', s: 8 }, { at: 'perkin', act: 'ask', s: 9 }, { at: 'steward', act: 'in', s: 0 }],
      company: [STORY.edric.id, STORY.colman.id],
      talks: words('ingram-talk'),
      carries: { what: 'book', line: 'A letter lies in his book. Plain wax, no name. On the back it says: west gate.' }, next: 'carter',
      says: { go: words('ingram-way'), stand: ['Not tonight.'], read: ['One. Two. Three.', 'And two.'], ask: ['0 Is there a light to spare?', '1 Who’s that?', '0 Nobody. The clerk.', '1 Then go home, clerk.'], company: ['Don’t stop here.', 'What’s in that book?'], seen: ['No. No.', 'Help! It’s here! Help!'], light: [line('ingram-seen-2')], brush: ['Not now. Somebody is waiting for me.'] },
    },
    carter: {
      key: 'carter', name: 'Wilkin', trade: 'a carter', id: STORY.wilkin.id,
      hint: { who: 'smith|porter', lines: [...words('wilkin-day'), line('wilkin-where-1')] },
      scent: { who: 'smith', where: line('wilkin-where-1'), lines: words('wilkin-scent'), thing: line('wilkin-thing') }, begs: [line('wilkin-jaws-1'), ...words('wilkin-beg')], asks: line('wilkin-seen-1'), goes: words('wilkin-go'), price: line('wilkin-home-2'),
      walk: [{ at: 'gate', act: 'wait', s: 6 }, { at: 'gate', act: 'tend', s: 16, road: 0 }, { at: 'steward', act: 'listen', s: 9, road: 0.38 }, { at: 'steward', act: 'ask', s: 10, road: 0.72 }, { at: 'steward', act: 'tend', s: 9, road: 1 }, { at: 'kitchen', act: 'in', s: 0 }],
      carry: 'lantern', company: [STORY.sewal.id, STORY.hamond.id],
      talks: words('wilkin-talk'),
      carries: { what: 'key', line: 'A key on a wooden tag. Burnt into the wood: steward, back kitchen.' }, next: 'kitchen',
      says: { go: words('wilkin-way'), tend: ['Easy, girl. Give me your foot.', 'No stone. Good.'], ask: ['0 Is the lane clear?', '1 It’s clear. Don’t stop here.', '0 I only ask for the horse.'], company: ['Keep her quiet.', 'How much farther?'], seen: [line('wilkin-seen-2'), 'Help! The watch! It’s after the horse!'], light: ['She’ll stand. She’s a good girl. She’ll stand.'], brush: ['Mind the horse. I’m late.'] },
    },
    kitchen: {
      key: 'kitchen', name: 'Alwin', trade: 'a cook', id: STORY.alwin.id,
      hint: { who: 'baker|merchant|porter', lines: [...words('alwin-day'), line('alwin-where-1')] },
      scent: { who: 'merchant', by: 'market', near: 1000, where: line('alwin-where-1'), lines: words('alwin-scent'), thing: line('alwin-thing') }, begs: [line('alwin-jaws-1'), ...words('alwin-beg')], asks: line('alwin-seen-1'), goes: words('alwin-go'), price: line('alwin-home-1'),
      walk: [{ at: 'kitchen', act: 'wait', s: 4 }, { at: 'market', act: 'ask', s: 10 }, { at: 'church', act: 'squat', s: 8 }, { at: 'perkin', act: 'listen', s: 5 }, { at: 'kitchen', act: 'in', s: 0 }],
      carry: 'sack', company: [STORY.aylmer.id, STORY.wistan.id],
      talks: words('alwin-talk'),
      carries: { what: 'blanket', line: 'A small blanket. He knows the patch on it. It’s from the house next to his own.' }, next: null,
      says: { go: words('alwin-way'), ask: ['0 Salt. Two barrels, and a small one.', '1 What’s the small one for?', '0 I don’t ask.'], squat: ['Good bread, today.'], company: ['Are you done?', 'They told us to walk with you. That’s all.'], seen: [line('alwin-seen-2'), 'Help! Here! Help!'], light: ['It’s only work. It’s only work.'], brush: ['I can’t stop. There’s salt to weigh.'] },
    },
  };

  const byId = (s, id) => s.people.find((o) => o.id === id) || null, up = (o) => o.hp > 0 && !['in', 'gone', 'dead'].includes(o.mode), odd = (o, n) => (o.id * 0.618 + n * 0.377) % 1;
  const place = (at) => geo.world.spots[at] || (geo.world.rooms || []).find((q) => q.kind === at) || null;
  const beast = (p) => p.form === 'wolf' || p.state === 'change', heard = (s, o) => hypot(o.x - s.player.x, o.y - s.player.y) < crowd.TUNE.talk.hear && abs(o.z - s.player.z) < 250;
  const nearest = (x, y) => crowd.plan().doors.reduce((b, d) => (!b || hypot(d.x - x, d.y - y) < hypot(b.x - x, b.y - y) ? d : b), null);
  const lead = (s) => { const M = s.town && s.town.mark; const o = M && byId(s, M.id); return o && o.mark ? o : null; }, where = (s) => { const o = lead(s); return o && up(o) ? o : null; }, end = (s) => (s.town && s.town.mark ? s.town.mark.end : '');

  /* Of the first one he has never heard, or he knows a place and no more. In a part of the story nobody is followed. */
  function hint(s) { const L = s.lead; if (s.story || s.mode !== 'day') return ''; return !L ? 'clerk' : L.state === 'known' && L.knows === 'place' && MARKS[L.mark] ? L.mark : ''; }

  function put(s, key, warned) {
    const M = MARKS[key], P = crowd.plan(); if (!M || !s.town || !P.folk || where(s) || kit.lostTo(s, M.id)) return 0; const q = place(M.walk[0].at); if (!q) return 0;
    const d = nearest(q.x, q.y), open = kit.unseen(s, q.x, q.y); s.people = s.people.filter((o) => !o.mark); // nobody comes out of nothing before the wolf's eyes: rather out of the next door
    const add = (id, more, n) => { const f = P.folk.at(id), o = kit.figure(s, f, 'mark'), a = open ? 2.4 * n : d.out, x = open ? q.x + (n ? cos(a) * 26 : 0) : d.x + cos(a + PI / 2) * 22 * n, y = open ? q.y + (n ? sin(a) * 26 : 0) : d.y + sin(a + PI / 2) * 22 * n; kit.set(o, x, y); o.heading = open ? (q.a || 0) : d.out; Object.assign(o, { plan: 'mark', job: 'walker', mark: more }, { carry: more.of ? 'lantern' : M.carry || M.carries.what }); s.people.push(o); return o; };
    if (!open) emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); const w = M.company.slice(0, max(0, warned || 0)).filter((id) => !kit.lostTo(s, id));
    const o = add(M.id, { key, i: 0, leg: 'stop', t: s.time, l: null, k: 0, turn: 0, to: 0, next: s.time + 14, wary: 0, saw: 0, last: -99, held: 0, lamp: null, with: w, said: 0, stay: 0 }, 0);
    w.forEach((id, n) => add(id, { key, of: o.id, side: n ? 1 : -1 }, n + 1)); s.town.mark = { key, id: o.id, end: '' }; const l = M.walk[M.walk.length - 2]; if (l.road !== undefined) { o.mark.road = kit.road(q, place(l.at), 1400); brings(s, o.mark, o.id); } return o.id;
  }

  // ==== His carriage ==============================================================
  /* It stands where its way begins, as soon as nobody would see it come out of nothing. */
  function brings(s, m, id) { if (!m.road || m.cart || m.foot) return; const c = kit.roadAt(m.road, 0); if (!kit.unseen(s, c[0], c[1])) return; kit.convoy(s, m.road, id); m.cart = 1; }
  const cartOf = (s, o, m) => (m.cart && !m.foot ? s.carts.find((c) => c.led === o.id) : null) || null;
  /* Where he walks: beside her head, on the left. */
  const head = (c) => [c.hx + cos(c.ha) * 12 + sin(c.ha) * T.head, c.hy + sin(c.ha) * 12 - cos(c.ha) * T.head];
  /* A place of his way: by its name, or so far along the road. */
  function spot(m, q) { if (q.road === undefined || !m.road) return place(q.at); const l = kit.roadAt(m.road, m.road.L * q.road); return { x: l[0] + sin(l[2]) * T.head, y: l[1] - cos(l[2]) * T.head, a: l[2] + PI }; }
  /* How fast the carriage goes now. crowd.js asks for it every step. When nobody leads it any more it stands, until somebody comes for it. */
  function pace(s, c) {
    const o = byId(s, c.led), m = o && o.mark; if (!m || !m.road || m.foot) { c.led = 0; return 0; } const q = MARKS[m.key].walk[m.i], h = head(c); if (!up(o) || o.mode !== 'walk' || m.leg !== 'go' || m.turn || m.shy > s.time || m.saw > T.lamps || q.road === undefined || hypot(h[0] - o.x, h[1] - o.y) > 70) return 0;
    const rest = m.road.L * q.road - c.done; return rest < 1 ? 0 : min(T.lead * (m.wary > s.time ? T.hurry : 1), max(8, sqrt(160 * rest)));
  }
  /* He leads her: 1 there, 0 on the way. When she has torn herself loose, or nothing goes on for too long, he goes on without her. */
  function leading(s, o, m, dt, q, c) {
    if (c.loose || c.dead) { m.foot = 1; m.l = null; return 0; } const h = head(c), e = hypot(h[0] - o.x, h[1] - o.y), l = m.l && m.l[m.l.length - 1]; if (l && hypot(l[0] - h[0], l[1] - h[1]) > 120) m.l = null;
    if (e > 60) { o.act = m.wary > s.time ? 'run' : 'walk'; along(s, o, m, h[0], h[1], m.wary > s.time ? K.run * 0.7 : T.go, dt, 20); return 0; } m.l = null; o.stuck = 0; if (c.done >= m.road.L * q.road - 2) { o.speed = 0; return 1; }
    m.jam = c.v < 4 ? (m.jam || 0) + dt : 0; if (m.jam > T.jam) { m.foot = 1; return 0; } o.act = 'walk'; if (e > 3) move(s, o, h[0], h[1], c.v + e * 2, dt); else { o.speed = c.v; face(o, c.ha, dt, 4); } return 0;
  }

  // ==== His way ===================================================================
  /* From here to there, and where a lamp hangs along the far side of the street. */
  function way(s, o, x, y) {
    if (s.routes <= 0) return null; s.routes--; const l = geo.route(o.x, o.y, x, y, 12000); if (!l) return []; const free = (u, v) => geo.clear(u, v, 14, geo.world.ground(u, v), 60) && geo.free(u, v), out = []; let a = [o.x, o.y];
    for (const b of l) {
      const L = hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / (L || 1), n = (b[1] - a[1]) / (L || 1);
      for (let t = T.step; t < L - T.step * 0.6; t += T.step) {
        const u = a[0] + c * t, v = a[1] + n * t, q = geo.world.lamps.find((w) => hypot(w.x - u, w.y - v) < T.dim); if (!q) continue;
        const k = (q.x - u) * -n + (q.y - v) * c > 0 ? -1 : 1, from = out[out.length - 1] || [o.x, o.y]; for (const e of [75, 50, 25]) { const w = [u - n * k * e, v + c * k * e]; if (free(...w) && geo.walkable(from[0], from[1], w[0], w[1]) && geo.walkable(w[0], w[1], b[0], b[1])) { out.push(w); break; } }
      }
      out.push([b[0], b[1]]); a = b;
    }
    return out.map((q) => [Math.round(q[0]), Math.round(q[1])]);
  }
  /* Along it. 1 there, 0 on the way, -1 there is none. */
  function along(s, o, m, x, y, v, dt, near) {
    if (hypot(x - o.x, y - o.y) < near && abs(o.z - geo.world.ground(x, y)) < 60) { m.l = null; o.speed = 0; return 1; } if (!m.l) { const l = way(s, o, x, y); if (!l) { o.speed = 0; return 0; } if (!l.length) return -1; m.l = l; m.k = 0; }
    const q = m.l[m.k]; if (move(s, o, q[0], q[1], v, dt) < (m.k < m.l.length - 1 ? 24 : 6) && m.k < m.l.length - 1) m.k++; caught(s, o, m, dt); return 0;
  }
  /* Nobody stays caught: a new way from where he stands, and after that a pace along the old one, past whatever it is. */
  function caught(s, o, m, dt) {
    o.st = (o.st || 0) + dt; if (o.st < 1) return; const e = hypot(o.x - o.sx, o.y - o.sy); o.st = 0; o.sx = o.x; o.sy = o.y; if (e > 16) { o.stuck = 0; return; } o.stuck = (o.stuck || 0) + 1; if (o.stuck === 2) { m.l = null; return; }
    if (o.stuck > 3 && m.l) { const q = m.l[m.k], d = hypot(q[0] - o.x, q[1] - o.y) || 1, k = min(1, 24 / d); o.x += (q[0] - o.x) * k; o.y += (q[1] - o.y) * k; }
  }
  /* A place in the light, toward which the wolf does not stand. */
  function lamp(s, o, m) {
    const p = s.player, wa = atan2(p.y - o.y, p.x - o.x), l = geo.world.lamps.map((q) => { const d = hypot(q.x - o.x, q.y - o.y), old = m.lamp && hypot(q.x - m.lamp[0], q.y - m.lamp[1]) < 200; return [d + (abs(wrap(atan2(q.y - o.y, q.x - o.x) - wa)) < 1 ? 1500 : 0) + (old ? 2000 : 0), q]; }).filter((q) => q[0] < T.lamp).sort((a, b) => a[0] - b[0]).slice(0, 5);
    for (const [, q] of l) for (const r of [30, 60, 95]) for (let i = 0; i < 8; i++) { const a = atan2(o.y - q.y, o.x - q.x) + (i % 2 ? 1 : -1) * floor((i + 1) / 2) * PI / 4, x = q.x + cos(a) * r, y = q.y + sin(a) * r; if (geo.clear(x, y, 13, geo.world.ground(x, y), 60) && geo.free(x, y) && geo.world.ground(x, y) > -20) return [Math.round(x), Math.round(y)]; }
    return null;
  }

  // ==== What he hears and sees ====================================================
  const sees = (s, o) => { const p = s.player, N = crowd.TUNE.see; if (!beast(p) && !(o.knows > s.time)) return false; return sight(s, o, (s.mode === 'day' ? N.day : N.night * WW.wary.plain(s)) * (p.crouch > 0.5 ? 0.6 : 1) * (p.z - o.z > 110 ? 0.6 : 1), T.see) > 0; };
  /* The first time he has no voice. After that he cries out, and whoever is with him does at once. */
  function seen(s, o, m, who) {
    const M = MARKS[m.key], p = s.player; if (s.time - m.last < T.again) return; m.last = s.time; m.saw++; m.turn = 0; m.wary = s.time + T.scared * 2; emit(s, 'gasp', { x: o.x, y: o.y, z: 60, id: o.id }); if (who !== o || m.saw > 1) kit.cry(s, who, M.says.seen[1]); else if (heard(s, o)) tell(s, o, M.says.seen[0]);
    const bold = m.saw > T.lamps; m.lamp = bold ? null : lamp(s, o, m); m.leg = m.lamp ? 'light' : 'go'; if (bold) m.i = M.walk.length - 1; m.stay = 0; m.t = s.time; m.l = null; o.from = [p.x, p.y]; // a light that does not help him he does not try again: he runs to the last door
  }
  function hears(s, o, m) {
    for (const n of s.noises) { const d = hypot(n.x - o.x, n.y - o.y); if (n.by === o.id || m.with.includes(n.by) || d > n.r || d > T.near) continue; const old = m.wary > s.time; m.wary = s.time + T.scared; if (old && m.next > s.time + 2) continue; if (!m.turn) { m.turn = s.time + T.long; m.to = atan2(n.y - o.y, n.x - o.x); m.next = s.time + T.look[0]; if (!m.asked && heard(s, o)) { m.asked = 1; tell(s, o, MARKS[m.key].asks); } } return; }
  }
  /* A man of the watch who comes by: he stands at the wall with his book until he has gone. */
  function watch(s, o, m) {
    if (m.shy > s.time) return true; if (m.shyly > s.time) return false; const g = s.guards.find((q) => q.hp > 0 && q.mode === 'patrol' && !q.post && hypot(q.x - o.x, q.y - o.y) < T.watch && abs(wrap(atan2(o.y - q.y, o.x - q.x) - q.heading)) < 1.3 && geo.sees(o.x, o.y, o.z + 62, q.x, q.y, q.z + 62)); if (!g) return false; m.shy = s.time + T.wait; m.shyly = s.time + T.rest; m.guard = g.id; return true;
  }

  // ==== What he does ==============================================================
  function person(s, o, dt) {
    const m = o.mark, p = s.player, pinned = !!p.pin && p.pin.id === o.id; if (m.of) { beside(s, o, m, dt); return; }
    if (p.hold && p.hold.id === o.id || p.drag && p.drag.id === o.id && !o.maim) { m.held = 1; m.back = 0; } // carried in the wolf's arms: when he is let go, he has had enough as well
    if (pinned) { m.held = 1; o.speed = 0; o.act = 'down'; o.talk = 0; m.l = null; return; }
    if (m.held && o.hp > 0 && !o.held && !o.dragged && !o.maim && !o.cut) { m.held = 0; o.mode = 'walk'; o.act = 'run'; m.leg = 'home'; m.t = s.time; m.turn = 0; for (const id of m.with) { const q = byId(s, id); if (q && q.mark) loose(s, q); } m.with = []; }
    if (o.freed && o.hp > 0 && !o.held && !o.air && !o.dragged && !o.maim && !o.cut) { // let go: he crawls away backwards first, and then he runs home
      if (!m.back) { m.back = s.time + WW.wary.A.freed; const told = s.lead && s.lead.id === o.id && s.lead.told, l = told ? MARKS[m.key].goes : crowd.WORDS.VICTIM.freed; WW.sim.say(s, o, l[(o.id + s.night.n) % l.length], told ? 3 : 2.1); } o.mode = 'walk'; o.stagger = 0; m.t = s.time; if (s.time < m.back) { WW.wary.creep(s, o, dt, [p.x, p.y]); return; } o.freed = 0; m.back = 0; o.act = 'run';
    }
    if (o.mode !== 'walk' || o.held || o.air || o.dragged || o.maim > 0 || o.cut || o.stagger > 0) { m.l = null; if (o.mode !== 'in') kit.human(s, o, dt); return; } // struck, thrown, dragged: like anybody else
    o.t += dt; if (dt < 0.02 && (kit.rammed(s, o, hypot(p.x - o.x, p.y - o.y)) || (!cartOf(s, o, m) && kit.aside(s, o, dt)))) return; if (o.plan !== 'mark') { kit.clean(o); o.plan = 'mark'; } o.talk = o.spoke > s.time ? 1 : 0;
    if (WW.aloud && WW.aloud.heeds(s, o, dt)) return; const M = MARKS[m.key]; if (m.leg === 'home') { home(s, o, m, dt, M); return; } if ((s.frame + o.id) % 5 === 0 || dt > 0.02) { if (sees(s, o)) seen(s, o, m, o); else if (m.leg !== 'light') hears(s, o, m); }
    if (m.leg === 'light') { bright(s, o, m, dt, M); return; }
    if (m.turn) { o.speed = 0; o.act = 'look'; if (s.time > m.turn - T.long + 0.5) face(o, m.to, dt, 4); if (s.time > m.turn) { m.turn = 0; m.l = null; } return; }
    if (m.leg === 'go' && watch(s, o, m)) { const g = s.guards.find((q) => q.id === m.guard); o.speed = 0; o.act = 'wait'; if (g) { face(o, atan2(g.y - o.y, g.x - o.x), dt, 3); if (hypot(g.x - o.x, g.y - o.y) > T.watch + 60) m.shy = 0; } return; }
    const q = M.walk[m.i], c = spot(m, q), last = m.i === M.walk.length - 1, d = last ? nearest(c.x, c.y) : null, hurry = m.wary > s.time;
    if (m.leg === 'stop') { stop(s, o, m, dt, M, q, c); return; }
    if (s.time > m.next) { m.n = (m.n || 0) + 1; m.next = s.time + T.look[0] + odd(o, m.n) * (T.look[1] - T.look[0]); m.turn = s.time + T.long; m.to = wrap(o.heading + (m.n % 2 ? 1 : -1) * (m.n % 3 ? 2.9 : 1.5)); if (m.n % 3 === 1 && heard(s, o)) tell(s, o, M.says.go[floor(m.n / 3) % M.says.go.length]); else if (m.n % 3 === 2 && m.with.length && heard(s, o)) { const v = byId(s, m.with[m.n % m.with.length]); if (v && v.mark) tell(s, v, M.says.company[floor(m.n / 3) % M.says.company.length]); } return; } // back the way he came, and every third time only to the side
    const her = q.road === undefined || m.saw > T.lamps ? null : cartOf(s, o, m); if (her) { if (leading(s, o, m, dt, q, her)) arrive(s, o, m, M); return; }
    o.act = hurry ? 'run' : 'walk'; const r = along(s, o, m, d ? d.x : c.x, d ? d.y : c.y, m.saw > T.lamps && hurry ? K.run : T.go * (hurry ? T.wary : 1), dt, d ? 17 : 16); if (r < 0) { arrive(s, o, m, M); return; } if (r > 0) { if (last) { gone(s, o, 'there', d); return; } arrive(s, o, m, M); }
  }
  function arrive(s, o, m) { m.leg = 'stop'; m.t = s.time; m.said = 0; m.l = null; m.say = s.time + 1.5; o.stuck = 0; }
  /* At a place. Somebody who has seen the wolf stops nowhere for long. */
  function stop(s, o, m, dt, M, q, c) {
    const age = s.time - m.t, long = m.saw ? 2 : q.s; o.speed = 0; o.act = q.act === 'ask' ? 'wait' : q.act === 'tend' ? 'work' : q.act; const her = q.act === 'tend' && cartOf(s, o, m); if (age > long) { m.i++; m.leg = 'go'; m.t = s.time; m.l = null; m.next = max(m.next, s.time + 5); return; }
    const d = q.act === 'ask' ? nearest(c.x, c.y) : null; face(o, her ? atan2(her.hy - o.y, her.hx - o.x) : d ? atan2(d.dy - o.y, d.dx - o.x) : c.a !== undefined ? c.a + PI : o.face || o.heading, dt, 4); if (q.act === 'listen') o.gaze = sin(age * 0.9) * 1.1; else o.gaze = 0;
    const l = M.says[q.act]; if (!l || m.saw || m.said >= l.length || s.time < m.say) return; const line = l[m.said++], voice = d && line[0] === '1' ? kit.inside(s, d) : o, text = d ? line.slice(2) : line; m.say = s.time + (heard(s, o) ? tell(s, voice, text) : 1.6) + 0.3;
  }
  /* Into the light, and there he stands and looks about until nothing has come for a while. */
  function bright(s, o, m, dt, M) {
    if (!m.stay) { o.act = 'run'; const r = along(s, o, m, m.lamp[0], m.lamp[1], K.run, dt, 18); if (r < 0 || s.time - m.t > 25) { m.leg = 'go'; m.l = null; return; } if (r > 0) { m.stay = s.time; m.l = null; o.stuck = 0; if (heard(s, o)) tell(s, o, M.says.light[0]); } return; }
    const age = s.time - m.stay; o.speed = 0; o.act = 'look'; face(o, atan2(o.from[1] - o.y, o.from[0] - o.x) + sin(age * 1.4) * 1.5, dt, 4); if (age > T.light) { m.leg = m.i ? 'go' : 'stop'; m.t = s.time; m.stay = 0; m.next = s.time + 6; }
  }
  /* The wolf has let go of him. He runs back the way to where he set out, and is home as soon as nobody sees him any more. */
  function home(s, o, m, dt, M) { const c = place(M.walk[0].at), d = nearest(c.x, c.y); o.act = 'run'; const r = along(s, o, m, d.x, d.y, K.run, dt, 17); if (r || (s.time - m.t > T.home && kit.unseen(s, o.x, o.y))) gone(s, o, 'home', r > 0 ? d : null); }
  function gone(s, o, how, d) { const l = [o.id, ...o.mark.with]; s.town.mark.end = how; for (const c of s.carts) if (c.led === o.id) c.led = 0; if (d) emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: false }); s.people = s.people.filter((q) => !(q.mark && l.includes(q.id) && q.hp > 0)); }
  /* Whoever went with him is somebody like anybody else from now on, and runs. */
  function loose(s, o) { delete o.mark; kit.clean(o); o.act = 'walk'; crowd.fright(s, o, 0, s.player.x, s.player.y); }
  function beside(s, o, m, dt) {
    const l = byId(s, m.of), p = s.player; if (!l || !l.mark || !up(l) || l.mark.held || l.maim > 0 || l.cut || (p.pin && p.pin.id === l.id) || o.mode !== 'walk' || o.cut || o.stagger > 0 || o.held || o.maim > 0) { loose(s, o); return; }
    o.t += dt; if (dt < 0.02 && (kit.rammed(s, o, hypot(p.x - o.x, p.y - o.y)) || kit.aside(s, o, dt))) return; o.plan = 'mark'; o.talk = o.spoke > s.time ? 1 : 0; if ((s.frame + o.id) % 5 === 0 && sees(s, o)) seen(s, l, l.mark, o);
    const c = cos(l.heading), n = sin(l.heading), still = l.speed < 5, cart = cartOf(s, l, l.mark), u = cart ? 34 - 14 * m.side : 16, v1 = cart ? -14 : 26 * m.side, x = l.x - c * u - n * v1, y = l.y - n * u + c * v1, e = hypot(x - o.x, y - o.y); if (still ? e < 60 : e < 5) { o.speed = still ? 0 : l.speed; o.act = still ? 'look' : l.act; face(o, still ? l.heading + m.side * (1.2 + sin(s.time * 0.8)) : l.heading, dt, 3); } // while he stands they look the other ways
    else { const v = e > 90 ? K.run : max(l.speed * 1.15, K.walk) + (e > 25 ? 25 : 0); o.act = v > 100 ? 'run' : 'walk'; if (e > 110) { if (kit.go(s, o, x, y, v, dt, 30) < 0) o.path = null; } else { o.path = null; move(s, o, x, y, v, dt); } }
  }

  /* Once a step, before anybody moves. */
  function step(s) {
    const M = s.town.mark, o = M && lead(s); if (!o) return; brings(s, o.mark, o.id); if (o.mode === 'in') { gone(s, o, 'hurt', null); return; } if (up(o)) return;
    s.litter.push({ kind: MARKS[M.key].carries.what, x: o.x + cos(o.heading + 1.4) * 24, y: o.y + sin(o.heading + 1.4) * 24, z: o.z, a: o.heading, t: 600 }); o.carry = null; for (const id of o.mark.with) { const q = byId(s, id); if (q && q.mark) loose(s, q); } delete o.mark; // what he carried lies beside him
  }
  WW.MARKS = MARKS; WW.marks = { put, where, end, hint, step, person, pace, T };
})(typeof globalThis !== 'undefined' ? globalThis : window);
