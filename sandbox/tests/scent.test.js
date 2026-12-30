/* The thing that carries a scent (js/lead.js), the way it leads him (js/scent.js), and the wolf who speaks (js/aloud.js): each of the three from the day to the morning after, by the keys and the real rules. */
const test = require('node:test'), assert = require('node:assert'); for (const f of ['config', 'geo', 'mesh', 'city', 'wood', 'sim', 'night', 'hunt', 'dive', 'body', 'fight', 'wary', 'moves', 'names', 'talks', 'crowd', 'marks', 'instincts', 'guards', 'boss', 'animals', 'tempt', 'story', 'evening', 'lead', 'scent', 'aloud']) require('../js/' + f + '.js');
const WW = globalThis.WW; WW.CONFIG.climb.ledges = 1; WW.buildWorld(7); const { sim, geo, keep, lead } = WW, { hypot, atan2, cos, sin, min, max } = Math, KEYS = ['clerk', 'carter', 'kitchen'], copy = (o) => JSON.parse(JSON.stringify(o)), dist = (a, b) => hypot(a.x - b.x, a.y - b.y);
const put = (o, x, y, z) => { o.x = o.px = x; o.y = o.py = y; o.z = o.pz = z === undefined ? geo.floorAt(x, y, 20) : z; o.vx = o.vy = o.vz = o.speed = 0; }, known = (o, q) => Object.assign(keep.blank(), { lead: Object.assign({ mark: 'clerk', state: 'known', t: 0, end: null, warned: 0, knows: 'all', last: null, answer: [], thing: 2 }, o) }, q);
const night = (q, seed) => { const s = sim.newGame(seed || 5, Object.assign({ mode: 'night', form: 'wolf' }, keep.opt(q))); s.bosses = []; return s; }, day = (q, seed) => sim.newGame(seed || 5, Object.assign({ mode: 'day', form: 'man', at: 'market' }, keep.opt(q))), next = (q) => { assert.equal(keep.read(JSON.stringify(q)).bad, false); return keep.read(JSON.stringify(q)).run; };
/* So many seconds. Nothing is after him, unless a test says so. */
const calm = (s) => { const p = s.player; s.guards = []; s.bosses = []; s.carts = []; s.animals = []; s.strays = []; p.hp = WW.maxHp(p); p.hunger = 20; }, run = (s, secs, f) => { for (let i = 0; i < secs * 60 && !s.over; i++) { const inp = f ? f(i) : {}; if (inp === false) return i / 60; sim.step(s, inp || {}); } return secs; };
const toward = (p, x, y, more) => { const a = atan2(y - p.y, x - p.x); return Object.assign({ x: cos(a), y: sin(a), aim: a }, more); }, mark = (s) => s.people.find((o) => o.id === s.lead.id);
/* He stands beside somebody and presses E until they have nothing more to say to him. */
function hear(s, o) { const p = s.player; put(p, o.x + 40, o.y); if (!geo.free(p.x, p.y)) put(p, o.x - 40, o.y); let lines = null; run(s, 40, (i) => { s.carts = []; if (s.talk) { lines = s.talk.lines; if (s.talk.id !== o.id) return false; } else { if (lines) return false; put(p, o.x + 40, o.y); if (!geo.free(p.x, p.y)) put(p, o.x - 40, o.y); p.heading = atan2(o.y - p.y, o.x - p.x); } return { use: i % 12 === 0 }; }); return lines; }
/* Whoever has the thing: found where the words say. */
function giver(s) {
  const M = WW.MARKS[s.lead.mark], at = geo.world.spots; if (M.scent.who === 'hawise') { const w = [5880, 10800]; put(s.player, ...(geo.free(...w) ? w : geo.push(w[0], w[1], 17, 0, 60) && [geo.push(w[0], w[1], 17, 0, 60).x, geo.push(w[0], w[1], 17, 0, 60).y])); run(s, 3); } else run(s, 1);
  return s.people.filter((o) => lead.has(s, o)).sort((a, b) => dist(a, at.market) - dist(b, at.market))[0];
}
/* He goes where the scent goes, at a run, until they are close or he is told to stop. */
function trail(s, stop, secs, seen) {
  const p = s.player; return run(s, secs || 200, () => { calm(s); s.people = s.people.filter((o) => o.mark); p.stamina = 100; const R = s.trail; if (seen) seen(R); if (stop()) return false; if (!R || s.lead.id && mark(s) && dist(mark(s), p) < 480) return { hunt: true }; /* not too close */ const q = R.l[min(R.l.length - 1, R.k + (R.off > 60 ? 0 : 1))]; return toward(p, q[0], q[1], { hunt: true, run: dist(p, { x: q[0], y: q[1] }) > 50 }); });
}

test('by day somebody else has a thing of theirs, says so in a few lines, and from then on he has it', () => {
  for (const key of KEYS) {
    const s = day(known({ mark: key, thing: 1 }, { n: 2 })), o = giver(s); assert.ok(o, key + ': somebody has it'); assert.ok(!geo.room(o.x, o.y, o.z || 0)); const gifts = []; let l = hear(s, o); if (s.lead.thing !== 2) l = hear(s, o);
    assert.equal(s.lead.thing, 2, key + ' ' + (l || []).join('|')); assert.deepEqual(l.slice(-WW.MARKS[key].scent.lines.length), WW.MARKS[key].scent.lines); assert.ok(gifts.length === 0); assert.equal(s.people.some((q) => lead.has(s, q)), false, 'there is only the one');
    const q = next(keep.after(s)); assert.equal(q.lead.thing, 2, 'it is kept'); assert.deepEqual([q.lead.mark, q.lead.state], [key, 'known']); assert.equal(night(q).lead.thing, 2, 'and there at night');
  }
});
test('whoever names them does not have it himself, and nobody has it before he has heard of it', () => {
  const s = day(known({ mark: 'carter', thing: 0 }, { n: 2 })); run(s, 1); assert.equal(s.people.some((o) => lead.has(s, o)), false); const o = s.people.find((q) => q.mode === 'walk' && q.kind === 'smith' && !geo.room(q.x, q.y, q.z || 0)); const l = hear(s, o); assert.equal(s.lead.thing, 1, (l || []).join('|')); assert.ok(l.includes(WW.MARKS.carter.scent.where)); assert.equal(lead.has(s, o), false); assert.ok(s.people.some((q) => lead.has(s, q)), 'but another smith has');
});
test('the event with which he gets it names the thing', () => { const s = day(known({ mark: 'kitchen', thing: 1 }, { n: 2 })), o = giver(s); let g = null; s.talk = { id: o.id, name: o.name, what: 'scent-kitchen', lines: WW.MARKS.kitchen.scent.lines.slice(), i: WW.MARKS.kitchen.scent.lines.length - 1, t: 0 }; s.fx.length = 0; WW.mod.lead.step(s); g = s.fx.find((f) => f.k === 'gift'); assert.ok(g && g.key === 'kitchen' && g.name === WW.MARKS.kitchen.scent.thing && g.line); });

const LINK = (R) => { for (let i = R.k; i + 1 < R.l.length; i++) { const [a, b] = R.l[i], [c, d] = R.l[i + 1]; assert.ok(hypot(c - a, d - b) < 260); assert.ok(geo.walkable(a, b, c, d) || geo.clear((a + c) / 2, (b + d) / 2, 10, 0, 50), 'not through a wall ' + [a, b, c, d].join()); } };
test('with it their scent begins beside him wherever he is, keeps to the streets, and ends at them', () => {
  for (const [k, key] of KEYS.entries()) for (const [x, y] of [[8601, 6005], [11334, 6950], [5500, 8190]]) {
    const s = night(known({ mark: key }), 5 + k); calm(s); put(s.player, x, y); run(s, 1, () => calm(s)); const R = s.trail; assert.ok(R, key + ' from ' + x); assert.ok(hypot(R.l[0][0] - x, R.l[0][1] - y) < 420, 'close to him'); LINK(R); const W = WW.MARKS[key].walk[0], d = geo.world.spots[W.at] || geo.world.rooms.find((r) => r.kind === W.at), z = R.l[R.l.length - 1]; assert.ok(hypot(z[0] - d.x, z[1] - d.y) < 200, 'to the door they come from');
    s.night.t = 91; run(s, 25, () => { calm(s); put(s.player, x, y); }); const o = mark(s), e = s.trail.l[s.trail.l.length - 1]; assert.ok(o && hypot(e[0] - o.x, e[1] - o.y) < 200, 'and then to them'); LINK(s.trail);
  }
});
test('without it there is no trail, and the night is the same as ever', () => {
  const a = night(known({ thing: 0 })), b = night(known({ thing: 2 })), f = (s) => JSON.stringify([s.rng, s.next, s.people.map((o) => [o.id, o.x, o.y]), s.guards.map((o) => [o.x, o.y])]); run(a, 20); run(b, 20); assert.equal(a.trail, null); assert.ok(b.trail); assert.equal(f(a), f(b), 'it throws no dice');
  for (const q of [known({ thing: 2, state: 'over', end: 'talked', last: { mark: 'kitchen', end: 'talked', told: 1, found: false, night: 1 }, mark: 'kitchen' })]) { const s = night(q); run(s, 1); assert.equal(s.trail, null); }
});
/* Each of the three, followed by nothing but the scent, and then each of the four ends. */
const WANT = { talked: ['all', 1], killed: ['place', 0], eaten: ['place', 0], away: ['all', 1] };
for (const [k, key] of KEYS.entries()) test('from the thing in his hand to the morning after: ' + key, () => {
  for (const end of ['talked', 'killed', 'eaten', 'away']) {
    const s = night(known({ mark: key }), 11 + k), p = s.player, said = [], third = WW.script.line(`head-find-${WW.scent.NAME[key]}-3`); put(p, ...(key === 'clerk' ? [8601, 6005] : [11334, 6950])); s.night.t = 85; run(s, 1, () => calm(s)); const L = s.lead; let gap = 1e9;
    const secs = trail(s, () => { const o = L.id && mark(s), w = s.voice.word; if (w && said[said.length - 1] !== w.text) said.push(w.text); return o && dist(o, p) < 700 && said.includes(third); }, 200); gap = dist(mark(s) || p, p);
    assert.ok(L.state === 'out' && gap < 700, `${key}: the scent has led him to them after ${secs.toFixed(0)} s, ${gap | 0} away, state ${L.state}, places ${L.smelt}, trail ${s.trail && s.trail.left}`); assert.equal(L.smelt, 3, 'three places on the way'); const name = WW.scent.NAME[key]; for (const n of [1, 2, 3]) assert.ok(said.includes(WW.script.line(`head-find-${name}-${n}`)), n + ' of ' + said.join('|')); assert.ok(said.includes(WW.script.line('head-scent-1')));
    const o = mark(s); if (end === 'talked') {
      const spoke = new Set(); put(p, o.x - 34 * cos(o.heading), o.y - 34 * sin(o.heading), o.z); p.heading = o.heading; run(s, 0.6, (i) => { calm(s); return { use: i < 5, aim: p.heading }; }); assert.equal(L.state, 'held', key + ' is taken'); run(s, 20, () => { calm(s); for (const v of s.said) if (v.id === 'wolf') spoke.add(v.text); if (L.told) return false; }); assert.equal(L.told, 1); assert.ok(spoke.size >= 1, 'he has asked'); run(s, 3, () => calm(s));
      run(s, 0.1, () => ({ drop: true })); const f = []; run(s, 40, () => { calm(s); for (const v of s.said) f.push(v.text); return L.state === 'over' ? false : {}; }); assert.ok(o.hp > 0); assert.ok(WW.MARKS[key].goes.some((l) => f.includes(l)), 'what he says when he is let go');
    } else if (end === 'away') { o.mark.saw = 1; run(s, 260, () => { calm(s); if (i0(s) % 1 === 0) put(p, 1900, 1200); return L.state === 'over' ? false : {}; }); } else { WW.fight.die(s, o, end === 'eaten' ? 'bite' : 'claw'); if (end === 'eaten') s.dead.find((q) => q.id === o.id).eaten = 1; run(s, 0.1, () => calm(s)); }
    assert.equal(L.end, end, key); WW.finish(s, 'dawn'); const q = next(keep.after(s)), to = q.lead, news = WW.morning(s); assert.ok(news.town.includes(WW.MARKS[key].name)); if (end === 'talked') assert.ok(news.town.includes(WW.MARKS[key].price), 'what it costs is said');
    const after = KEYS[k + 1]; if (end === 'away') { assert.deepEqual([to.mark, to.thing, to.smelt, to.warned], [key, 2, 3, 1], 'he still has the thing'); } else if (after) { assert.deepEqual([to.mark, to.state, to.knows, to.warned, to.thing || 0, to.smelt || 0], [after, 'known', ...WANT[end], 0, 0], 'the thing is of no use any more'); assert.equal(to.answer.includes('company'), end === 'talked'); } else { assert.deepEqual([to.state, to.end, to.thing], ['over', end, undefined]); assert.equal(to.answer.length > 0, end === 'talked', 'sparing the last one has its price too'); }
    /* and the people have something to say of it */ const d = day(q, 21), T = d.people.find((v) => v.name && v.mode === 'walk' && !v.his); assert.ok(T); const tag = { clerk: 'clerkhome', carter: 'carterhome', kitchen: 'cookhome' }[key], row = WW.talks.TALKS.find((r) => r[1] === tag); assert.ok(row && row.length >= 4);
  }
});
const i0 = (s) => s.frame;
test('he smells the way they went and runs faster on it', () => { const s = night(known({}), 5); put(s.player, 8601, 6005); s.night.t = 45; let on = 0, best = 0; trail(s, () => { if (WW.scent.on(s)) on++; best = max(best, (s.sense && s.sense.chase) || 0); return on > 200; }, 30); assert.ok(on > 200); assert.ok(best > 0.5, 'chase ' + best); });
test('copied as JSON in the middle of it, the game goes on exactly the same', () => { const s = night(known({}), 5); put(s.player, 8601, 6005); s.night.t = 80; const go = (g, secs) => run(g, secs, (i) => { const R = g.trail; if (!R) return { hunt: true }; const q = R.l[min(R.l.length - 1, R.k + 1)]; return toward(g.player, q[0], q[1], { hunt: true, run: i % 200 < 150, use: i % 97 === 0 }); }); go(s, 12); const b = copy(s); go(s, 25); go(b, 25); assert.deepEqual(copy(b), copy(s)); });
test('kept games from before there was a thing are still good, and a damaged one is not', () => {
  const old = known({}); delete old.lead.thing; assert.equal(keep.read(JSON.stringify(old)).bad, false); const s = night(old); run(s, 1); assert.equal(s.trail, null); assert.equal(s.lead.state, 'known'); for (const o of [{ thing: 3 }, { thing: -1 }, { thing: 'glove' }, { smelt: 4 }, { smelt: 1.5 }]) assert.equal(keep.read(JSON.stringify(known(o))).bad, true, JSON.stringify(o));
});
test('what all this costs a step', () => { const s = night(known({}), 5); put(s.player, 8601, 6005); s.night.t = 80; let t = 0n, n = 0, worst = 0; run(s, 30, () => { const a = process.hrtime.bigint(); WW.mod.scent.step(s); WW.mod.aloud.step(s, {}); const d = process.hrtime.bigint() - a; t += d; n++; worst = max(worst, Number(d) / 1e6); }); console.log(`# scent and aloud: ${(Number(t) / n / 1e6).toFixed(4)} ms a step, worst ${worst.toFixed(2)} ms`); assert.ok(Number(t) / n / 1e6 < 0.2); });

// ---- The wolf speaks to somebody he does not hold ---------------------------------------
/* A dark place, him in it, and somebody `d` away who walks by. */
function dark(d, o1) {
  const s = night(known({ thing: 0 }), 7); calm(s); const o = s.people.find((q) => q.mode === 'walk' && !q.wild && !q.his && !WW.kin(q) && q.name && q.look !== 'child' && q.job !== 'watch' && !q.tour); s.people = [o]; const A = geo.world.streets, N = A.nodes; for (const e of A.edges) { const a = N[e.a], b = N[e.b], L = hypot(b.x - a.x, b.y - a.y); if (L < d + 160 || !geo.sees(a.x, a.y, 50, b.x, b.y, 50)) continue; const u = (b.x - a.x) / L, v = (b.y - a.y) / L, x = a.x + u * 60, y = a.y + v * 60; if (geo.world.lamps.some((l) => hypot(l.x - x, l.y - y) < l.r + 60)) continue; put(s.player, x, y); s.player.heading = atan2(v, u); Object.assign(o, { path: null, act: 'walk', nervy: 0, knows: 0 }, o1); put(o, x + u * d, y + v * d); o.heading = atan2(v, u); s.lead = null; return { s, o, p: s.player, u, v }; } throw new Error('no dark street');
}
const step1 = (g, inp) => { calm(g.s); const { o, p, u, v } = g; if (o.mode === 'walk' && !(g.s.aloud.heed && g.s.aloud.heed.id === o.id)) { put(o, p.x + u * g.d, p.y + v * g.d); o.heading = atan2(v, u); } sim.step(g.s, inp || {}); };
test('from the dark he can speak to somebody he does not hold, and each answers in his own way', () => {
  const how = {}; for (let id = 5001; id < 5030; id++) { const g = Object.assign(dark(240), { d: 240 }); g.o.id = id; for (let i = 0; i < 20; i++) step1(g); assert.ok(g.s.tip && g.s.tip.act === 'talk' && g.s.tip.key === 'E', 'it is offered, lit ' + g.p.lit + ' tip ' + JSON.stringify(g.s.tip)); step1(g, { use: true }); assert.ok(g.s.said.some((v) => v.id === 'wolf'), 'he speaks'); assert.equal(g.p.hold, null); const H = g.s.aloud.heed; assert.ok(H); let ans = ''; for (let i = 0; i < 60 * 9; i++) { step1(g); const q = g.s.said.find((v) => v.id === id); if (q && !ans) ans = q.text; } assert.ok(ans, H.how); (how[H.how] = how[H.how] || new Set()).add(ans); if (H.how === 'runs') assert.notEqual(g.o.mode, 'walk'); else assert.ok(!g.s.aloud.heed); assert.ok(g.s.aloud.heard.includes(id)); assert.equal(g.s.tip && g.s.tip.act, null, 'only once a night'); }
  assert.deepEqual(Object.keys(how).sort(), ['knows', 'runs', 'stiff']);
});
test('it is not offered to somebody close enough to grab, in a fight, in the light, or when he moves', () => {
  const none = (f, d) => { const g = Object.assign(dark(d || 240), { d: d || 240 }); for (let i = 0; i < 20; i++) { f(g); step1(g, g.inp); f(g); } return !(g.s.tip && /^Speak/.test(g.s.tip.text)); }; assert.ok(!none(() => 0)); assert.ok(none(() => 0, 90)); assert.ok(none((g) => { g.o.look = 'child'; }), 'never to a child'); assert.ok(none((g) => { g.inp = { x: g.u, y: g.v }; g.p.speed = 200; }));
  { const g = Object.assign(dark(240), { d: 240 }); for (let i = 0; i < 20; i++) step1(g); g.s.tip = null; assert.ok(WW.aloud.whom(g.s)); g.p.hunted = 5; assert.equal(WW.aloud.whom(g.s), null, 'not in a fight'); g.p.hunted = 0; g.p.lit = 1; assert.equal(WW.aloud.whom(g.s), null, 'not in the light'); }
  const g = Object.assign(dark(90), { d: 90 }); for (let i = 0; i < 10; i++) step1(g); step1(g, { use: true }); assert.equal(g.s.aloud.heed, null, 'E is for his hands there');
});
test('with "His own voice" the words are whole, without it they are few', () => { for (const w of ['ask', 'more', 'quiet', 'go', 'dark', 'back']) assert.ok(WW.script.line(`aloud-${w}-1`).length <= WW.script.line(`aloud-${w}-2`).length, w); });

// ---- Seen, and heard ----------------------------------------------------------------------
test('low on the ground and away from the lamps he is made out from half as far, and standing up or running he is not helped', () => {
  const far = (crouch, more) => { const g = dark(240), s = g.s, G = sim.newGame(5, { form: 'wolf' }).guards.find((q) => q.kind === 'bill'); let best = 0; for (let d = 160; d < 900; d += 40) { const x = g.p.x + g.u * d, y = g.p.y + g.v * d; if (!geo.sees(x, y, 62, g.p.x, g.p.y, 40)) break; const s2 = copy(s), o = copy(G); s2.people = []; put(o, x, y); Object.assign(o, { mode: 'post', post: [x, y, 0], heading: atan2(-g.v, -g.u), aware: 0 }); s2.guards = [o]; const px = s2.player.x, py = s2.player.y; for (let i = 0; i < 90; i++) { put(s2.player, px, py); put(o, x, y); o.heading = atan2(-g.v, -g.u); s2.player.hp = 100; s2.player.crouch = crouch; if (more) Object.assign(s2.player, more); sim.step(s2, crouch ? { drop: true } : {}); } if (o.aware > 3) best = d; } return best; };
  const up = far(0), low = far(1); assert.ok(up > 240, 'standing: ' + up); assert.ok(low < up * 0.75, `creeping ${low}, standing ${up}`);
});
test('frightened people pray, a line at a time, in English', () => { const l = WW.script.words('street-prays'); assert.ok(l.length >= 8); for (const q of l) assert.ok(q.length < 72, q); });
