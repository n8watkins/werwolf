/* Whole chains by script, from the first day to the end of the third person: how many nights each needs, where one gets stuck, and how often nobody by day tells of the next one. Not a test: numbers to tune by.
 * node tests/chain.bots.js [careful|clumsy|killer|all] [chains] [first] [log]
 * careful: stays far behind and out of sight, takes the one he follows where nobody hears it, holds him until all is said, lets him go.
 * clumsy: trots along openly close behind, takes him wherever that is, and lets go too early every third time.
 * killer: runs at him and strikes, and every second time eats.
 * Odd chains begin with a day at home, even ones the way somebody does who has played a night first. By day he asks whoever is nearest, whether they look like it or not, for five minutes at most. Everything goes by the keys and by the real rules; only what comes after the end of the one he follows is not played: he is set down outside the town, and the night goes on without him until dawn. */
if (!globalThis.WW || !WW.mod || !WW.mod.lead) for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'sim', 'night', 'hunt', 'dive', 'body', 'fight', 'wary', 'moves', 'names', 'talks', 'crowd', 'marks', 'guards', 'boss', 'animals', 'tempt', 'story', 'evening', 'lead']) require('../js/' + f + '.js');
WW.CONFIG.climb.ledges = 1; // as on the page
const { geo, sim, keep, lead } = WW, { hypot, atan2, cos, sin, min, abs, PI } = Math, wrap = WW.m.wrap, { runner } = require('./guards.bots.js'), N = { day: 300, nights: 20, patience: 5 };
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y), alive = (o) => o.hp > 0 && !['in', 'gone', 'dead'].includes(o.mode), to = (p, x, y, more) => { const a = atan2(y - p.y, x - p.x); return Object.assign({ x: cos(a), y: sin(a), aim: a }, more); };

/* A long way by night: over the crossings of the streets, by dark ones, and not past anybody of the watch who can be seen from where he is. */
const G = geo.world.streets, LEN = G.edges.map((e) => dist(G.nodes[e.a], G.nodes[e.b])), LIT = G.edges.map((e) => { const a = G.nodes[e.a], b = G.nodes[e.b]; let n = 0; for (let k = 0; k <= 8; k++) for (const l of geo.world.lamps) n += Math.max(0, 1 - hypot(l.x - a.x - (b.x - a.x) * k / 8, l.y - a.y - (b.y - a.y) * k / 8) / l.r); return n / 9; });
const OUT = G.nodes.map((n, k) => G.edges.flatMap((e, i) => (e.a === k ? [[e.b, i]] : e.b === k ? [[e.a, i]] : []))), nearest = (o) => G.nodes.reduce((b, n, i) => (dist(n, o) < b[1] ? [i, dist(n, o)] : b), [-1, 1e9])[0];
const off = (g, e) => { const a = G.nodes[e.a], b = G.nodes[e.b], x = b.x - a.x, y = b.y - a.y, t = Math.max(0, min(1, ((g.x - a.x) * x + (g.y - a.y) * y) / (x * x + y * y || 1))); return hypot(g.x - a.x - x * t, g.y - a.y - y * t); };
function streets(s, x, y) {
  const p = s.player, a = nearest(p), b = nearest({ x, y }), cost = G.nodes.map(() => 1e9), came = [], done = new Set(), W = s.guards.filter((g) => g.hp > 0 && (g.post || dist(g, p) < 1400)); cost[a] = 0;
  for (;;) { let k = -1; for (let i = 0; i < cost.length; i++) if (!done.has(i) && cost[i] < 1e9 && (k < 0 || cost[i] < cost[k])) k = i; if (k < 0 || k === b) break; done.add(k); for (const [i, e] of OUT[k]) { const c = cost[k] + LEN[e] * (1 + 2 * LIT[e]) + W.filter((g) => off(g, G.edges[e]) < 260).length * 1800; if (c < cost[i]) { cost[i] = c; came[i] = k; } } }
  const l = []; for (let k = b; k !== undefined && k !== a; k = came[k]) l.unshift([G.nodes[k].x, G.nodes[k].y]); return l;
}
/* Straight there over walls and roofs, for a wolf in a yard that has no way out. */
function over(s, B, x, y) {
  const p = s.player; if (p.state !== 'free') return p.climb ? { x: -p.climb.nx, y: -p.climb.ny, run: true } : {}; const a = atan2(y - p.y, x - p.x), wall = p.z > 60 || !geo.clear(p.x + cos(a) * 50, p.y + sin(a) * 50, 17, p.z + 60, 60), q = to(p, x, y, { run: wall }); if (p.ground && p.z > 60 && geo.floorAt(p.x + q.x * 40, p.y + q.y * 40, p.z) < p.z - 45) q.jump = !s.prev.jump; return q;
}
/* On his feet or paws to a place. B keeps the way between two steps. */
function go(s, B, x, y, more) {
  const p = s.player; if (B.over > s.time) return over(s, B, x, y); if (p.state === 'hang' || p.state === 'climb') return { drop: !s.prev.any }; if (B.side > 0) { B.side--; return to(p, p.x + cos(B.turn) * 50, p.y + sin(B.turn) * 50, more); }
  if (!B.l || hypot(B.to[0] - x, B.to[1] - y) > 120 || s.time > B.old) { const far = p.form === 'wolf' && hypot(x - p.x, y - p.y) > 1100 ? streets(s, x, y)[1] : null; B.l = far && geo.route(p.x, p.y, ...far, 60000, p.z) || geo.route(p.x, p.y, x, y, 60000, p.z) || [[x, y]]; B.to = [x, y]; B.k = 0; B.old = s.time + 6; const e = B.l[B.l.length - 1]; if (p.form === 'wolf' && !far && hypot(e[0] - x, e[1] - y) > 150 && hypot(e[0] - p.x, e[1] - p.y) < 200) { B.over = s.time + 5; B.l = null; return over(s, B, x, y); } }
  while (B.k < B.l.length - 1 && hypot(B.l[B.k][0] - p.x, B.l[B.k][1] - p.y) < 34) B.k++; if (s.time > (B.look || 0)) { if (B.at && hypot(B.at[0] - p.x, B.at[1] - p.y) < 10) { B.side = 30; B.turn = p.heading + (B.n = -(B.n || 1)) * 1.7; B.l = null; if (p.form === 'wolf' && s.time - (B.stuck || -9) < 5) B.over = s.time + 4; B.stuck = s.time; } B.look = s.time + 1; B.at = [p.x, p.y]; } if (!B.l) return {}; const q = B.l[B.k]; if (more && more.run && p.form === 'wolf' && p.stamina < 45) more = {}; return to(p, q[0], q[1], more);
}
/* Whoever runs straight at the corner of a house neither slides past it nor climbs it: then he turns a little, and more each time he is still there. */
function shake(s, B, inp) {
  const p = s.player; if (!inp.x && !inp.y || p.state !== 'free' || p.hold) { B.sat = null; return inp; }
  if (!B.sat || hypot(B.sat[0] - p.x, B.sat[1] - p.y) > 25) B.sat = [p.x, p.y, s.time]; else if (s.time - B.sat[2] > 0.4) { if (!B.nook || hypot(B.nook[0] - p.x, B.nook[1] - p.y) > 150) B.nook = [p.x, p.y, 0]; const n = B.nook[2]++; B.by = (n % 2 ? -1 : 1) * (0.9 + (n >> 1) % 3 * 0.8); B.bend = s.time + 0.6 + min(n, 6) * 0.2; B.sat = [p.x, p.y, B.bend]; }
  if (!(B.bend > s.time)) return inp; const a = atan2(inp.y, inp.x) + B.by; return Object.assign({}, inp, { x: cos(a), y: sin(a) });
}
const stop = (B) => { B.l = B.at = null; B.side = 0; return {}; };

// ---- By day -----------------------------------------------------------------------
/* He walks up to whoever is nearest and hears them out. */
function day(s, R) {
  const p = s.player, B = {}, asked = {}; let n = 0, who = null, since = 0; const walked = [p.x, p.y]; let t = 0;
  for (; t < N.day * 60; t++) {
    if (s.lead && s.lead.knows === 'all') break; let inp = {}; const tap = !s.prev.use;
    if (s.talk) { stop(B); inp = { use: tap && s.talk.t > 1.2 }; asked[s.talk.id] = 1; }
    else {
      if (!who || !alive(who) || asked[who.id] || s.time - since > 25) { if (who && s.time - since > 25) asked[who.id] = 1; who = s.people.filter((o) => alive(o) && o.mode === 'walk' && o.name && !o.wild && !asked[o.id] && !geo.room(o.x, o.y, o.z) && abs(o.z - p.z) < 60).sort((a, b) => dist(a, p) - dist(b, p))[0] || null; since = s.time; stop(B); }
      const T = s.tip && s.tip.act === 'talk' && s.people.find((o) => s.tip.text.endsWith(' ' + o.name)); if (T && !asked[T.id]) { inp = { use: tap }; if (tap) { asked[T.id] = 1; n++; } } else if (n > 5 && geo.world.village && p.x < 6250 || !who) inp = go(s, B, geo.world.spots.market.x, geo.world.spots.market.y, { run: true }); /* nobody out here knows: into the town */ else inp = go(s, B, who.x, who.y, { run: dist(who, p) > 200 });
    }
    sim.step(s, inp);
  }
  return { secs: t / 60, n, told: !!s.lead && s.lead.knows === 'all', far: hypot(p.x - walked[0], p.y - walked[1]) };
}

// ---- By night ---------------------------------------------------------------------
const hunters = (s, r) => s.guards.filter((g) => g.hp > 0 && (g.mode === 'chase' || g.mode === 'attack') && dist(g, s.player) < r);
/* Would somebody see him here who is not the one he follows? */
const eyes = (s, but) => { const p = s.player; return [...s.guards, ...s.people].find((g) => g !== but && g.hp > 0 && g.mode !== 'in' && g.mode !== 'gone' && dist(g, p) < (g.group === 'guard' ? 620 : 380) && abs(wrap(atan2(p.y - g.y, p.x - g.x) - g.heading)) < 1.2 && geo.sees(g.x, g.y, 62, p.x, p.y, 28)); };
const place = (at) => geo.world.spots[at] || geo.world.rooms.find((r) => r.kind === at);
/* A dark corner from which he can wait for somebody who sets out at q. */
function corner(s, q) {
  let b = null, bv = 1e9; for (const r of [300, 420, 540]) for (let i = 0; i < 16; i++) { const x = q.x + cos(i / 8 * PI) * r, y = q.y + sin(i / 8 * PI) * r; if (!geo.free(x, y) || !geo.clear(x, y, 20, 0, 80) || geo.room(x, y, 0)) continue; let v = geo.sees(q.x, q.y, 62, x, y, 28) ? 3 : 0; for (const l of geo.world.lamps) v += Math.max(0, 1 - hypot(l.x - x, l.y - y) / l.r) * 3; if (v < bv) { bv = v; b = [x, y]; } } return b || [q.x, q.y];
}
/* Out of the sight of somebody who comes this way: to the nearest place round a corner, or he lies still. */
function shun(s, B, g) {
  const p = s.player; if (!(B.dark > s.time)) { B.dark = s.time + 1.5; B.off = null; for (const r of [80, 150, 230]) for (let i = 0; i < 12 && !B.off; i++) { const x = p.x + cos(i / 6 * PI) * r, y = p.y + sin(i / 6 * PI) * r; if (geo.free(x, y) && geo.walkable(p.x, p.y, x, y) && !geo.sees(g.x, g.y, 62, x, y, 40)) B.off = [x, y]; } }
  B.l = null; return B.off && hypot(B.off[0] - p.x, B.off[1] - p.y) > 14 ? to(p, B.off[0], B.off[1]) : { drop: true };
}
/* He has the one he follows, and keeps E held: where somebody of the watch could hear them he drags them to the nearest place out of which little is heard, and there he stands still over them until all is said. */
function haul(s, B) {
  const p = s.player, D = p.drag, H = WW.wary, from = (x, y) => Math.min(1e9, ...s.guards.filter((g) => g.hp > 0 && g.mode !== 'gone').map((g) => hypot(g.x - x, g.y - y))), heard = (x, y) => 620 * H.hush(s, { x, y, z: p.z }); // nearer than that they are here before all is said
  if (!(B.look2 > s.time)) { B.look2 = s.time + 1.2; B.den = null; if (from(p.x, p.y) < heard(p.x, p.y)) { let bv = 1e9; for (let r = 60; r <= 420; r += 60) for (let i = 0; i < 12; i++) { const x = p.x + cos(i / 6 * PI) * r, y = p.y + sin(i / 6 * PI) * r, v = r + Math.max(0, heard(x, y) - from(x, y)) * 3; if (v < bv && geo.free(x, y) && geo.clear(x, y, 20, p.z, 60) && geo.walkable(p.x, p.y, x, y)) { bv = v; B.den = [x, y]; } } } }
  const shake = !!D && (D.will === undefined ? 1 : D.will) < 0.35 && !(D.calm > 0) && s.frame % 30 === 0; return B.den && hypot(B.den[0] - p.x, B.den[1] - p.y) > 24 ? to(p, B.den[0], B.den[1], { use: true, attack: shake }) : { use: true };
}
/* One night with the one he follows, until his end or his own. */
function night(s, how, k) {
  const p = s.player, B = {}, W = WW.MARKS[s.lead.mark].walk, wait = corner(s, place(W[0].at)), trail = [], r = { mark: s.lead.mark, warned: s.lead.warned, knows: s.lead.knows, held: 0, let: 0, cries: 0, chased: 0, saw: 0, said: 0, secs: 0, at: 0 }; let flee = 0, let1 = 0, back = 0, still = 0; runner.m = {};
  for (let t = 0; t < 60 * 430 && !s.over; t++) {
    const L = s.lead, o = L.id ? WW.marks.where(s) : null; let inp = {}; if (L.state === 'over' && !(L.end === 'killed' && how === 'killer' && k % 2 && !flee)) break; if (o && !r.at) r.at = s.night.t; const foes = hunters(s, 700); if (foes.length) { r.chased += 1 / 60; if (how !== 'killer' || foes.length > 1 || p.hp < WW.maxHp(p) * 0.7) flee = s.time + 4; }
    if (o && (!trail.length || hypot(o.x - trail[trail.length - 1][0], o.y - trail[trail.length - 1][1]) > 30)) trail.push([o.x, o.y]); if (o && o.mark) r.saw = o.mark.saw || r.saw;
    if (how === 'careful' && (p.hold || p.drag) && (p.hold || p.drag).id === L.id && !L.told && !(foes.some((g) => dist(g, p) < 200) && (B.hard = (B.hard || 0) + 1 / 60) > 3)) { stop(B); inp = haul(s, B); }
    else if (p.drag) { inp = {}; }
    else if (p.hold) {
      stop(B); const mine = p.hold.id === L.id, near = foes.some((g) => dist(g, p) < 200); if (!mine || L.told || near && (how !== 'careful' || p.hp < WW.maxHp(p) * 0.6 || (B.hard = (B.hard || 0) + 1 / 60) > 3) || how === 'clumsy' && k % 3 === 0 && L.said > 0 && !let1) { inp = { drop: true }; B.hard = 0; let1 = how === 'clumsy' || L.told ? 1 : 0; back = s.time + 2; r.let++; }
      else if (how === 'careful') { const g = s.guards.filter((q) => q.hp > 0 && dist(q, p) < 560).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (g && p.hold.t < 0.9) { const a = atan2(p.y - g.y, p.x - g.x), l = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].find((d) => geo.clear(p.x + cos(a + d) * 60, p.y + sin(a + d) * 60, 20, p.z, 60)); if (l !== undefined) inp = { x: cos(a + l), y: sin(a + l) }; } } // a little away from whoever could hear them, and then still, or they kick themselves free
    } else if (p.eat) { inp = {}; }
    else if (flee > s.time || how === 'careful' && r.chased && p.z > 60 && s.time < flee + 25 && s.guards.some((g) => g.hp > 0 && g.mode === 'search' && dist(g, p) < 900)) { stop(B); inp = runner(s); }
    else if (L.state === 'over') { const b = s.people.find((q) => q.id === L.id); if (!b || still++ > 60 * 30 || (b.eaten || 0) >= 0.5) break; inp = dist(b, p) > 40 ? go(s, B, b.x, b.y, {}) : { use: !s.prev.use, aim: atan2(b.y - p.y, b.x - p.x) }; }
    else if (!o || let1 && (L.told || how === 'clumsy' && s.time < back)) { // he waits where they set out, or gets away from here
      const q = let1 ? null : wait; if (!q) inp = eyes(s, null) ? runner(s) : {}; else if (hypot(q[0] - p.x, q[1] - p.y) > (p.z > 60 ? 400 : 40)) { const e = how === 'careful' && !(B.wary > s.time) && eyes(s, null); if (e) { B.hold = (B.hold || 0) + 1 / 60; if (B.hold > 6) { B.hold = 0; B.wary = s.time + 5; } inp = shun(s, B, e); } else inp = how === 'careful' && dist(p, { x: q[0], y: q[1] }) > 500 ? over(s, B, q[0], q[1]) : go(s, B, q[0], q[1], {}); } else { stop(B); inp = how === 'careful' && !(p.z > 60 && p.ground) ? runner(s) : { drop: true }; } // the careful one waits on a roof
    } else {
      const d = dist(o, p), M = o.mark, last = M && M.i >= (how === 'careful' ? W.length >> 1 : W.length - 1) /* he does not wait for a better moment for ever */, heard = s.guards.some((g) => g.hp > 0 && dist(g, o) < (how === 'careful' ? 1300 * WW.wary.hush(s, { x: o.x, y: o.y, z: o.z || 0 }) : 900)) || s.people.some((q) => q !== o && alive(q) && !q.mark && !geo.room(q.x, q.y, q.z) && dist(q, o) < (how === 'careful' ? 220 : 420)) /* the careful one waits until the watch is too far off to be here in time, or for a dark narrow way */, looks = abs(wrap(atan2(p.y - o.y, p.x - o.x) - o.heading)) < 1.5 && geo.sees(o.x, o.y, o.z + 62, p.x, p.y, 28);
      if (o.act === 'run') B.now = s.time + 20; if (how === 'killer') inp = d > 62 || abs(o.z - p.z) > 40 ? go(s, B, o.x, o.y, { run: d < 700 }) : to(p, o.x, o.y, { attack: t % 14 === 0 });
      else if (d < 58 && abs(o.z - p.z) < 30) inp = to(p, o.x, o.y, { use: p.ground && p.state === 'free' && !s.prev.use }); // from above it would be his end
      else if (how === 'clumsy' || B.now > s.time || (!heard || last) && d < 520 && (!looks || last)) { if (how === 'careful' && !(B.now > s.time)) B.now = s.time + 8; inp = d < 130 && geo.sees(p.x, p.y, 40, o.x, o.y, 40) ? to(p, o.x, o.y, { run: how === 'careful' || o.act === 'run' }) : go(s, B, o.x, o.y, { run: how === 'careful' || d > 500 || o.act === 'run' }); }
      else { // in his steps, far behind, and not while he looks this way
        let q = null, e = 0; for (let i = trail.length - 1; i > 0 && !q; i--) { e += hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]); if (e > 380) q = trail[i]; } if (d > 900) inp = over(s, B, o.x, o.y); else if (eyes(s, o) && !(B.wary > s.time)) { B.hold = (B.hold || 0) + 1 / 60; if (B.hold > 6) { B.hold = 0; B.wary = s.time + 5; } inp = shun(s, B, eyes(s, o)); } else if (looks && d < 620 || !q || hypot(q[0] - p.x, q[1] - p.y) < 40) inp = Object.assign(stop(B), { drop: true }); else inp = go(s, B, q[0], q[1], {});
      }
    }
    sim.step(s, shake(s, B, inp)); for (const f of s.fx) { if (f.k === 'scream' && f.id === s.lead.id) r.cries++; if (f.k === 'lead' && f.state === 'held') r.held++; }
  }
  const L = s.lead; r.secs = s.night.t; r.died = !!s.over && s.over.why === 'dead'; r.said = L.said; if (!s.over) { p.x = p.px = 1900; p.y = p.py = 1200; p.z = p.pz = geo.world.ground(1900, 1200); p.hold = null; p.eat = null; for (let t = 0; t < 60 * 430 && !s.over; t++) { p.hp = WW.maxHp(p); p.hunger = 20; p.x = 1900; p.y = 1200; sim.step(s, {}); } } return r;
}

// ---- A chain ----------------------------------------------------------------------
function chain(how, k, log) {
  let q = keep.blank(); const out = { how, k, nights: 0, days: 0, l: [], done: false, silent: 0, asked: [] }; let seed = k * 7919 + 11; if (k % 2 === 0) q = Object.assign(q, { n: 2 });
  while (out.nights < N.nights && !out.done) {
    if (!q.lead || q.lead.knows === 'place' && q.lead.state === 'known') {
      const first = !q.lead && q.n > 1, s = sim.newGame(seed++, Object.assign({ mode: 'day', form: 'man', at: first ? 'market' : 'home' }, keep.opt(q))); if (first) lead.meet(s); const d = day(s), of = q.lead ? q.lead.mark : 'clerk'; out.days++; out.asked.push([of, d.told ? d.n : -d.n, Math.round(d.secs)]); if (!d.told) out.silent++; if (log) console.log('  day before night ' + q.n + ': asked ' + d.n + ' in ' + Math.round(d.secs) + ' s, ' + (d.told ? 'told' : 'not told') + ' of the ' + of); q = keep.after(s); if (!q.lead) { if (out.days > N.patience) break; continue; }
    }
    const s = sim.newGame(seed++, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(q))), r = night(s, how, k + out.nights); out.nights++; q = JSON.parse(JSON.stringify(keep.after(s))); if (!keep.read(JSON.stringify(q)).bad === false) out.bad = 1; const L = q.lead, a = L.last || {}; r.end = L.state === 'over' ? L.end : a.night === s.night.n ? a.end : 'nothing'; r.found = !!a.found; r.how = (s.dead.find((d) => d.id === s.lead.id) || {}).how; const m = WW.morning(s); r.town = m.town; r.got = m.got; out.l.push(r); out.done = L.state === 'over' && L.mark === 'kitchen';
    if (log) console.log(`  night ${s.night.n}: ${r.mark} warned ${r.warned} knows ${r.knows}: ${r.end}${r.how ? ' by ' + r.how : ''}${r.found ? ', found' : ''}${r.died ? ', he died' : ''}; out at ${r.at | 0}, over at ${r.secs | 0}, held ${r.held}, said ${r.said}, cries ${r.cries}, seen ${r.saw}, chased ${r.chased | 0} s | ${r.town} | ${r.got}`);
  }
  return out;
}
module.exports = { chain, day, night, go };
if (require.main === module) {
  const [, , w, n0, f0, log] = process.argv, n = +n0 || 4, from = +f0 || 1, l = []; for (const how of !w || w === 'all' ? ['careful', 'clumsy', 'killer'] : [w]) for (let k = from; k < from + n; k++) { const c = chain(how, k, !!log); l.push(c); console.log(`${how} ${k}: ${c.done ? 'done in' : 'NOT DONE after'} ${c.nights} nights, ${c.days} days` + (c.silent ? ', nobody told on ' + c.silent : '') + (c.bad ? ', KEPT BADLY' : '') + '  ' + c.l.map((r) => r.mark + ':' + r.end + (r.died ? '+died' : '')).join(' ') + '  asked ' + c.asked.map((q) => q.join('/')).join(' ')); }
}
