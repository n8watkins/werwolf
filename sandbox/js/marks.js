/* The people he follows by night, one after the other: who they are, who tells him of them by day, the way they go, where they stop and what they do there, what they say when he has hold of one, and what a dead one carries.
 * WW.MARKS[key] is plain data:
 *   key, name, trade; id: his number in names.js
 *   hint { who, lines }: who tells Tom by day (words as in talks.js) and what
 *   walk [{ at, act, s }]: the places in their order, by their names in spots or rooms, what he does there and for how many seconds. The first is where he sets out, at the last he goes in at the nearest door
 *   company: who goes with him when he has been warned, one for each step of `warned`
 *   talks: what he says when he is held, and only the last line says who is next, where and when. carries { what, line }: what lies beside him when he is dead, and what it tells: a place, and not when
 *   next: the key of the one after him, says: what he says on his way
 * WW.marks.put(s, key, warned) sets him on his way and gives his number, 0 if that cannot be. WW.marks.where(s) gives the person, or null when he is dead or behind a door. WW.marks.end(s) says how his way ended: '' not yet, 'there' he got to the last door, 'home' he was let go and ran home,
 * 'hurt' somebody brought him in. WW.marks.at(s) is the second of the night in which he sets out. WW.marks.hint(s) is the key of the one Tom could be told about now, or ''. Who follows whom, and what comes of it, is lead.js and not here.
 * What he remembers is on himself, in o.mark: `key`, `i` the place he is at or on the way to, `leg` go, stop, light or home, `t` when that began, `l` and `k` the points of his way and the next of them, `turn` until when he stands and looks round and `to` where, `next` when he does it again, `wary` until when he goes faster,
 * `saw` how often he has seen the wolf and `last` when, `held` whether he is down under it, `lamp` the light he runs to, `with` the numbers of those who go with him, `said` how far he has got with what he says at this place. One who goes with him has only `key`, `of` (his number) and `side`. */
(function (root) {
  const WW = root.WW, geo = WW.geo, { wrap } = WW.m, { hypot, atan2, cos, sin, abs, max, min, floor, PI } = Math, { emit, sight } = WW.sim, crowd = WW.mod.crowd, kit = crowd.kit, { K, move, face, tell } = kit, STORY = WW.names.STORY;
  /* go: how fast he walks, wary: how much faster once he has heard something, and for how many seconds. look: seconds between two times he stops and looks round, long: how long he does. see: how wide his eyes are open, near: how close a sound has to be for him to stop for it.
   * dim: so near a lamp he keeps to the far side of the street, step: from point to point of his way. watch: so near a man of the watch he stands still, wait: at most so long, rest: and then not again for so long. light: how long he stands in the light, lamp: how far he runs for one. home: so long after he was let go nobody needs to see him get there.
   * again: seconds between two times he takes fright at the wolf, lamps: how often he runs for a light. out: the seconds of the night in which he sets out. */
  const T = { go: 58, wary: 1.55, scared: 18, look: [9, 15], long: 1.9, see: 1.25, near: 700, dim: 175, step: 80, watch: 300, wait: 6, rest: 45, light: 7, lamp: 2600, home: 12, out: [50, 90], again: 4, lamps: 3 };

  const MARKS = {
    clerk: {
      key: 'clerk', name: 'Ingram', trade: 'a clerk', id: STORY.clerk.id,
      hint: { who: 'porter|carter', lines: ['Ingram, the clerk. He wrote it down, at the tanners’ yards.', 'I carried them out. There were three. He wrote five.', 'After dark he takes the book to somebody. From the guildhall, every night.'] },
      walk: [{ at: 'hall', act: 'wait', s: 5 }, { at: 'market', act: 'listen', s: 10 }, { at: 'church', act: 'stand', s: 13 }, { at: 'perkin', act: 'read', s: 11 }, { at: 'perkin', act: 'ask', s: 9 }, { at: 'steward', act: 'in', s: 0 }],
      company: [STORY.edric.id, STORY.colman.id],
      talks: ['Three. There were three of them, and I wrote five.', 'The letter had plain wax on it. I did what it said.', 'Wilkin brings them. The carter. At the west gate, an hour after the bell.'],
      carries: { what: 'book', line: 'A letter lies in his book. Plain wax, no name. On the back it says: west gate.' }, next: 'carter',
      says: { go: ['Three. And two.', 'It’s only a number.', 'Nobody asked me. Nobody will ask.'], stand: ['Not tonight.'], read: ['One. Two. Three.', 'And two.'], ask: ['0 Is there a light to spare?', '1 Who’s that?', '0 Nobody. The clerk.', '1 Then go home, clerk.'], company: ['Don’t stop here.', 'What’s in that book?'], seen: ['No. No.', 'Help! It’s here! Help!'], light: ['Stay in the light. Stay in the light.'], brush: ['Not now. Somebody is waiting for me.'] },
    },
  };

  const byId = (s, id) => s.people.find((o) => o.id === id) || null, up = (o) => o.hp > 0 && !['in', 'gone', 'dead'].includes(o.mode), odd = (o, n) => (o.id * 0.618 + n * 0.377) % 1;
  const place = (at) => geo.world.spots[at] || (geo.world.rooms || []).find((q) => q.kind === at) || null;
  const beast = (p) => p.form === 'wolf' || p.state === 'change', heard = (s, o) => hypot(o.x - s.player.x, o.y - s.player.y) < crowd.TUNE.talk.hear && abs(o.z - s.player.z) < 250;
  const nearest = (x, y) => crowd.plan().doors.reduce((b, d) => (!b || hypot(d.x - x, d.y - y) < hypot(b.x - x, b.y - y) ? d : b), null);
  const lead = (s) => { const M = s.town && s.town.mark; const o = M && byId(s, M.id); return o && o.mark ? o : null; }, where = (s) => { const o = lead(s); return o && up(o) ? o : null; }, end = (s) => (s.town && s.town.mark ? s.town.mark.end : '');
  const at = (s) => T.out[0] + WW.dice(s.seed * 31 + 41)() * (T.out[1] - T.out[0]);
  /* In a part of the story nobody is followed. Whoever has got away is spoken of again. */
  function hint(s) { const L = s.lead, M = L && MARKS[L.mark]; if (s.story || s.mode !== 'day') return ''; return !L ? 'clerk' : L.state !== 'over' ? '' : L.end === 'away' || !M ? L.mark : MARKS[M.next] ? M.next : ''; }

  function put(s, key, warned) {
    const M = MARKS[key], P = crowd.plan(); if (!M || !s.town || !P.folk || where(s) || kit.lostTo(s, M.id)) return 0; const q = place(M.walk[0].at); if (!q) return 0;
    const d = nearest(q.x, q.y), open = kit.unseen(s, q.x, q.y); s.people = s.people.filter((o) => !o.mark); // nobody comes out of nothing before the wolf's eyes: rather out of the next door
    const add = (id, more, n) => { const f = P.folk.at(id), o = kit.figure(s, f, 'mark'), a = open ? 2.4 * n : d.out, x = open ? q.x + (n ? cos(a) * 26 : 0) : d.x + cos(a + PI / 2) * 22 * n, y = open ? q.y + (n ? sin(a) * 26 : 0) : d.y + sin(a + PI / 2) * 22 * n; kit.set(o, x, y); o.heading = open ? (q.a || 0) : d.out; Object.assign(o, { plan: 'mark', job: 'walker', mark: more }, more.of ? { carry: 'lantern' } : { carry: M.carries.what }); s.people.push(o); return o; };
    if (!open) emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: true }); const w = M.company.slice(0, max(0, warned || 0)).filter((id) => !kit.lostTo(s, id));
    const o = add(M.id, { key, i: 0, leg: 'stop', t: s.time, l: null, k: 0, turn: 0, to: 0, next: s.time + 14, wary: 0, saw: 0, last: -99, held: 0, lamp: null, with: w, said: 0, stay: 0 }, 0);
    w.forEach((id, n) => add(id, { key, of: o.id, side: n ? 1 : -1 }, n + 1)); s.town.mark = { key, id: o.id, end: '' }; return o.id;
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
  const sees = (s, o) => { const p = s.player, N = crowd.TUNE.see; if (!beast(p) && !(o.knows > s.time)) return false; return sight(s, o, (s.mode === 'day' ? N.day : N.night) * (p.crouch > 0.5 ? 0.6 : 1) * (p.z - o.z > 110 ? 0.6 : 1), T.see) > 0; };
  /* The first time he has no voice. After that he cries out, and whoever is with him does at once. */
  function seen(s, o, m, who) {
    const M = MARKS[m.key], p = s.player; if (s.time - m.last < T.again) return; m.last = s.time; m.saw++; m.turn = 0; m.wary = s.time + T.scared * 2; emit(s, 'gasp', { x: o.x, y: o.y, z: 60, id: o.id }); if (who !== o || m.saw > 1) kit.cry(s, who, M.says.seen[1]); else if (heard(s, o)) tell(s, o, M.says.seen[0]);
    const bold = m.saw > T.lamps; m.lamp = bold ? null : lamp(s, o, m); m.leg = m.lamp ? 'light' : 'go'; if (bold) m.i = M.walk.length - 1; m.stay = 0; m.t = s.time; m.l = null; o.from = [p.x, p.y]; // a light that does not help him he does not try again: he runs to the last door
  }
  function hears(s, o, m) {
    for (const n of s.noises) { const d = hypot(n.x - o.x, n.y - o.y); if (n.by === o.id || m.with.includes(n.by) || d > n.r || d > T.near) continue; const old = m.wary > s.time; m.wary = s.time + T.scared; if (old && m.next > s.time + 2) continue; if (!m.turn) { m.turn = s.time + T.long; m.to = atan2(n.y - o.y, n.x - o.x); m.next = s.time + T.look[0]; } return; }
  }
  /* A man of the watch who comes by: he stands at the wall with his book until he has gone. */
  function watch(s, o, m) {
    if (m.shy > s.time) return true; if (m.shyly > s.time) return false; const g = s.guards.find((q) => q.hp > 0 && q.mode === 'patrol' && !q.post && hypot(q.x - o.x, q.y - o.y) < T.watch && abs(wrap(atan2(o.y - q.y, o.x - q.x) - q.heading)) < 1.3 && geo.sees(o.x, o.y, o.z + 62, q.x, q.y, q.z + 62)); if (!g) return false; m.shy = s.time + T.wait; m.shyly = s.time + T.rest; m.guard = g.id; return true;
  }

  // ==== What he does ==============================================================
  function person(s, o, dt) {
    const m = o.mark, p = s.player, pinned = !!p.pin && p.pin.id === o.id; if (m.of) { beside(s, o, m, dt); return; }
    if (p.hold && p.hold.id === o.id) m.held = 1; // carried in the wolf's arms: when he is let go, he has had enough as well
    if (pinned) { m.held = 1; o.speed = 0; o.act = 'down'; o.talk = 0; m.l = null; return; }
    if (m.held && o.hp > 0 && !o.held && !o.maim && !o.cut) { m.held = 0; o.mode = 'walk'; o.act = 'run'; m.leg = 'home'; m.t = s.time; m.turn = 0; for (const id of m.with) { const q = byId(s, id); if (q && q.mark) loose(s, q); } m.with = []; }
    if (o.mode !== 'walk' || o.held || o.air || o.dragged || o.maim > 0 || o.cut || o.stagger > 0) { m.l = null; if (o.mode !== 'in') kit.human(s, o, dt); return; } // struck, thrown, dragged: like anybody else
    o.t += dt; if (dt < 0.02 && (kit.rammed(s, o, hypot(p.x - o.x, p.y - o.y)) || kit.aside(s, o, dt))) return; if (o.plan !== 'mark') { kit.clean(o); o.plan = 'mark'; } o.talk = o.spoke > s.time ? 1 : 0;
    const M = MARKS[m.key]; if (m.leg === 'home') { home(s, o, m, dt, M); return; } if ((s.frame + o.id) % 5 === 0 || dt > 0.02) { if (sees(s, o)) seen(s, o, m, o); else if (m.leg !== 'light') hears(s, o, m); }
    if (m.leg === 'light') { bright(s, o, m, dt, M); return; }
    if (m.turn) { o.speed = 0; o.act = 'look'; if (s.time > m.turn - T.long + 0.5) face(o, m.to, dt, 4); if (s.time > m.turn) { m.turn = 0; m.l = null; } return; }
    if (m.leg === 'go' && watch(s, o, m)) { const g = s.guards.find((q) => q.id === m.guard); o.speed = 0; o.act = 'wait'; if (g) { face(o, atan2(g.y - o.y, g.x - o.x), dt, 3); if (hypot(g.x - o.x, g.y - o.y) > T.watch + 60) m.shy = 0; } return; }
    const q = M.walk[m.i], c = place(q.at), last = m.i === M.walk.length - 1, d = last ? nearest(c.x, c.y) : null, hurry = m.wary > s.time;
    if (m.leg === 'stop') { stop(s, o, m, dt, M, q, c); return; }
    if (s.time > m.next) { m.n = (m.n || 0) + 1; m.next = s.time + T.look[0] + odd(o, m.n) * (T.look[1] - T.look[0]); m.turn = s.time + T.long; m.to = wrap(o.heading + (m.n % 2 ? 1 : -1) * (m.n % 3 ? 2.9 : 1.5)); if (m.n % 3 === 1 && heard(s, o)) tell(s, o, M.says.go[floor(m.n / 3) % M.says.go.length]); return; } // back the way he came, and every third time only to the side
    o.act = hurry ? 'run' : 'walk'; const r = along(s, o, m, d ? d.x : c.x, d ? d.y : c.y, m.saw > T.lamps && hurry ? K.run : T.go * (hurry ? T.wary : 1), dt, d ? 17 : 16); if (r < 0) { arrive(s, o, m, M); return; } if (r > 0) { if (last) { gone(s, o, 'there', d); return; } arrive(s, o, m, M); }
  }
  function arrive(s, o, m) { m.leg = 'stop'; m.t = s.time; m.said = 0; m.l = null; m.say = s.time + 1.5; o.stuck = 0; }
  /* At a place. Somebody who has seen the wolf stops nowhere for long. */
  function stop(s, o, m, dt, M, q, c) {
    const age = s.time - m.t, long = m.saw ? 2 : q.s; o.speed = 0; o.act = q.act === 'ask' ? 'wait' : q.act; if (age > long) { m.i++; m.leg = 'go'; m.t = s.time; m.l = null; m.next = max(m.next, s.time + 5); return; }
    const d = q.act === 'ask' ? nearest(c.x, c.y) : null; face(o, d ? atan2(d.dy - o.y, d.dx - o.x) : c.a !== undefined ? c.a + PI : o.face || o.heading, dt, 4); if (q.act === 'listen') o.gaze = sin(age * 0.9) * 1.1; else o.gaze = 0;
    const l = M.says[q.act]; if (!l || m.saw || m.said >= l.length || s.time < m.say) return; const line = l[m.said++], voice = d && line[0] === '1' ? kit.inside(s, d) : o, text = d ? line.slice(2) : line; m.say = s.time + (heard(s, o) ? tell(s, voice, text) : 1.6) + 0.3;
  }
  /* Into the light, and there he stands and looks about until nothing has come for a while. */
  function bright(s, o, m, dt, M) {
    if (!m.stay) { o.act = 'run'; const r = along(s, o, m, m.lamp[0], m.lamp[1], K.run, dt, 18); if (r < 0 || s.time - m.t > 25) { m.leg = 'go'; m.l = null; return; } if (r > 0) { m.stay = s.time; m.l = null; o.stuck = 0; if (heard(s, o)) tell(s, o, M.says.light[0]); } return; }
    const age = s.time - m.stay; o.speed = 0; o.act = 'look'; face(o, atan2(o.from[1] - o.y, o.from[0] - o.x) + sin(age * 1.4) * 1.5, dt, 4); if (age > T.light) { m.leg = m.i ? 'go' : 'stop'; m.t = s.time; m.stay = 0; m.next = s.time + 6; }
  }
  /* The wolf has let go of him. He runs back the way to where he set out, and is home as soon as nobody sees him any more. */
  function home(s, o, m, dt, M) { const c = place(M.walk[0].at), d = nearest(c.x, c.y); o.act = 'run'; const r = along(s, o, m, d.x, d.y, K.run, dt, 17); if (r || (s.time - m.t > T.home && kit.unseen(s, o.x, o.y))) gone(s, o, 'home', r > 0 ? d : null); }
  function gone(s, o, how, d) { const l = [o.id, ...o.mark.with]; s.town.mark.end = how; if (d) emit(s, 'door', { x: d.dx, y: d.dy, z: 40, h: d.h, open: false }); s.people = s.people.filter((q) => !(q.mark && l.includes(q.id) && q.hp > 0)); }
  /* Whoever went with him is somebody like anybody else from now on, and runs. */
  function loose(s, o) { delete o.mark; kit.clean(o); o.act = 'walk'; crowd.fright(s, o, 0, s.player.x, s.player.y); }
  function beside(s, o, m, dt) {
    const l = byId(s, m.of), p = s.player; if (!l || !l.mark || !up(l) || l.mark.held || l.maim > 0 || l.cut || (p.pin && p.pin.id === l.id) || o.mode !== 'walk' || o.cut || o.stagger > 0 || o.held || o.maim > 0) { loose(s, o); return; }
    o.t += dt; if (dt < 0.02 && (kit.rammed(s, o, hypot(p.x - o.x, p.y - o.y)) || kit.aside(s, o, dt))) return; o.plan = 'mark'; o.talk = o.spoke > s.time ? 1 : 0; if ((s.frame + o.id) % 5 === 0 && sees(s, o)) seen(s, l, l.mark, o);
    const c = cos(l.heading), n = sin(l.heading), still = l.speed < 5, x = l.x - c * 16 - n * 26 * m.side, y = l.y - n * 16 + c * 26 * m.side, e = hypot(x - o.x, y - o.y); if (still ? e < 60 : e < 5) { o.speed = still ? 0 : l.speed; o.act = still ? 'look' : l.act; face(o, still ? l.heading + m.side * (1.2 + sin(s.time * 0.8)) : l.heading, dt, 3); } // while he stands they look the other ways
    else { const v = e > 90 ? K.run : max(l.speed * 1.15, K.walk) + (e > 25 ? 25 : 0); o.act = v > 100 ? 'run' : 'walk'; if (e > 110) { if (kit.go(s, o, x, y, v, dt, 30) < 0) o.path = null; } else { o.path = null; move(s, o, x, y, v, dt); } }
  }

  /* Once a step, before anybody moves. */
  function step(s) {
    const M = s.town.mark, o = M && lead(s); if (!o) return; if (o.mode === 'in') { gone(s, o, 'hurt', null); return; } if (up(o)) return;
    s.litter.push({ kind: MARKS[M.key].carries.what, x: o.x + cos(o.heading + 1.4) * 24, y: o.y + sin(o.heading + 1.4) * 24, z: o.z, a: o.heading, t: 600 }); o.carry = null; for (const id of o.mark.with) { const q = byId(s, id); if (q && q.mark) loose(s, q); } delete o.mark; // what he carried lies beside him
  }
  WW.MARKS = MARKS; WW.marks = { put, where, end, at, hint, step, person, T };
})(typeof globalThis !== 'undefined' ? globalThis : window);
