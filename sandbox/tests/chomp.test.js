/* What becomes of somebody in the wolf's jaws, as it is drawn: pinned, shaken, limp. The rules of it are in moves.js. */
const test = require('node:test'), assert = require('node:assert'), { scene, F, G, WW, sim } = require('./chomp_film.js'), { geo } = WW, { hypot, max, min, abs, cos, sin } = Math;
const P = WW.parts, at = (l, name, e) => l[P.I[name]].slice(e ? 3 : 0, e ? 6 : 3), far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), KEEP = ['ribs', 'pelvis', 'skull', 'shinL', 'shinR', 'farmL', 'farmR'];
/* Plays a chomp and keeps, for every picture, where the parts of the victim are. fps: pictures a second; the rules always run at 60. */
function run(sc, secs, o) {
  const q = o || {}, { s, p, o: v } = sc, out = [], fps = q.fps || 60; F.reset(); let acc = 0, step = 0; const bite = q.bite || 12;
  for (let i = 0; i < secs * fps; i++) {
    acc += 60 / fps; const seen = []; while (acc >= 1 - 1e-9) { acc -= 1; step++; sim.step(s, Object.assign({ heavy: step === bite }, q.inp ? q.inp(step, s) : {})); if (q.each) q.each(step, s, v); for (const f of s.fx) if (f.k === 'chomp') seen.push(f.beat); }
    G.clear(); G.low = false; if (v.mode === 'gone') break; const a = acc, w = { x: v.px + (v.x - v.px) * a, y: v.py + (v.y - v.py) * a, z: (v.pz || 0) + ((v.z || 0) - (v.pz || 0)) * a }; F[v.group](s, v, fps === 60 ? { x: v.x, y: v.y, z: v.z || 0 } : w, 1 / fps, false, 0, []); const l = G.list.map((c) => c.slice(0, 8));
    for (const c of l) for (const n of c) assert.ok(Number.isFinite(n), 'a number'); out.push({ t: step / 60, l, beat: p.attack && p.attack.chomp ? p.attack.beat : '', x: v.x, y: v.y, z: v.z, hp: v.hp, seen }); F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / fps, 0);
  }
  return out;
}
/* The furthest any part goes between two pictures. The rules alone move him 13 a step when the jaws close, and hands and feet are flung further than the body: they count for 0.8. */
const jump = (fr) => { let w = 0; for (let i = 1; i < fr.length; i++) for (const k of KEEP) w = max(w, far(at(fr[i].l, k, 1), at(fr[i - 1].l, k, 1)) * (/ribs|pelvis/.test(k) ? 1 : 0.8)); return w; };
const low = (f) => min(...f.l.slice(0, P.I.toeR + 1).map((c) => min(c[1], c[4]))), high = (f) => max(...f.l.map((c) => max(c[1], c[4]))), beats = (fr, b) => fr.filter((f) => f.beat === b);
const cases = { 'facing away': { a: 0 }, 'facing the wolf': { a: 3.1 }, 'from the side': { a: 1.6 }, 'a grown wolf': { a: 0.4, size: 2 }, 'a woman in a long skirt': { a: 2.5, kind: 'wife', look: 77 }, 'a monk': { a: 0, kind: 'monk', look: 5 } };

for (const [group, name, opt] of [...Object.keys(cases).map((k) => ['person', k, cases[k]]), ['guard', 'a guard who never saw him', { a: 0, kind: 'bill' }]]) test('chomped: ' + (group === 'guard' ? '' : 'a person, ') + name, () => {
  const sc = scene(group, opt), fr = run(sc, 3.2), clamp = beats(fr, 'clamp'), shake = beats(fr, 'shake'), rip = beats(fr, 'rip'), end = fr[fr.length - 1]; assert.ok(clamp.length > 20 && shake.length > 20 && rip.length > 15, 'three beats'); assert.strictEqual(end.hp, 0);
  // pinned: on the ground, by the paws, and still fighting
  const pin = clamp.slice(12); for (const f of pin) { const c = at(f.l, 'ribs', 1); assert.ok(c[1] < 24, 'his chest is down: ' + c[1]); assert.ok(hypot(c[0] - f.x, c[2] - f.y) < 16, 'and under the paws'); } const kick = pin.map((f) => at(f.l, 'shinL', 1)); assert.ok(max(...kick.map((k) => k[1])) - min(...kick.map((k) => k[1])) > 5, 'he kicks');
  // shaken: the chest goes from side to side and the hips come after it
  const side = (f, k) => -sin(sc.p.heading) * (at(f.l, k, 1)[0] - f.x) + cos(sc.p.heading) * (at(f.l, k, 1)[2] - f.y), c = shake.map((f) => side(f, 'ribs')), h = shake.map((f) => side(f, 'pelvis')); assert.ok(max(...c) > 7 && min(...c) < -7, `both ways: ${min(...c).toFixed(0)} to ${max(...c).toFixed(0)}`); assert.ok(max(...h) - min(...h) < (max(...c) - min(...c)) * 0.95, 'the hips lag');
  // limp: down where the rules say he is, and then quite still
  const last = at(end.l, 'ribs', 1); assert.ok(hypot(last[0] - end.x, last[2] - end.y) < 20, 'he lies where he can be eaten'); assert.ok(high(end) < 26, 'flat: ' + high(end)); assert.strictEqual(jump(fr.slice(-30)), 0, 'and does not stir');
  const w = jump(fr), g = min(...fr.map(low)); console.log(`# ${name}: quickest part ${w.toFixed(1)} a picture, chest ${min(...c).toFixed(0)}..${max(...c).toFixed(0)}, lowest ${g.toFixed(1)}, ends ${high(end).toFixed(0)} high`); assert.ok(w < 16.5, 'nothing jumps: ' + w); assert.ok(g > 0, 'nothing goes into the ground: ' + g);
  // arms and legs are as long as they are
  for (const f of fr) for (const [a, b, l] of [['thighL', 'thighL', 17.2], ['uarmR', 'uarmR', 12.4], ['farmL', 'farmL', 11.4]]) if (!(opt.kind === 'wife' || opt.kind === 'monk')) assert.ok(far(at(f.l, a), at(f.l, b, 1)) < l * 1.22, a);
});

test('the same chomp at 30 and at 144 pictures a second', () => { for (const fps of [30, 144]) { const fr = run(scene('person', { a: 0 }), 3, { fps }), end = fr[fr.length - 1], w = jump(fr) * fps; assert.ok(w < 1250, fps + ': ' + w); assert.ok(high(end) < 26 && min(...fr.map(low)) > 0); } });

test('let go of before the end, he is himself again', () => {
  const sc = scene('person', { a: 3 }), fr = run(sc, 3, { each: (n, s) => { if (n === 50) WW.hurtPlayer(s, 12, { x: s.player.x - 40, y: s.player.y }, { stun: 0.3 }); if (n > 100) sc.o.mode = 'walk'; } }), end = fr[fr.length - 1]; assert.ok(sc.o.hp > 0 && !sc.o.bitten); assert.ok(at(end.l, 'skull')[1] > 50, 'on his feet'); const w = jump(fr); assert.ok(w < 16.5, 'and got there without a jump: ' + w);
});

test('a guard held in the jaws is carried, shaken, and dropped alive', () => {
  const sc = scene('guard', { kind: 'bill', a: 3.1 }); sc.o.hp = 100; sc.o.max = 100; sc.o.mode = 'chase'; sc.o.aware = 100; sc.p.fury = 0; let shook = 0, held = 0; const fr = run(sc, 3, { inp: (n) => ({ attack: n === 50, x: n > 90 && n < 140 ? 1 : 0, drop: n === 150 }), each: (n, s) => { if (s.player.hold) held++; for (const f of s.fx) if (f.k === 'shake') shook++; } });
  assert.ok(held > 60, 'held: ' + held); assert.ok(shook, 'shaken'); assert.ok(jump(fr) < 16.5, 'no jump: ' + jump(fr)); assert.ok(min(...fr.map(low)) > -0.5);
});

test('on a roof, by a wall, and at an edge he stays out of the stone', () => {
  const go = (parts, z, x) => { const sc = scene('person', { a: 0 }), w = WW.newWorld(1); w.parts = parts.map(geo.part); w.spots.start = { x: 2000, y: 2000, a: 0 }; geo.use(w); for (const o of [sc.p, sc.o]) { o.x += x || 0; o.z = o.pz = geo.floorAt(o.x, o.y, z + 40); } sc.p.ground = true; const fr = run(sc, 3), e = fr[fr.length - 1]; assert.strictEqual(e.hp, 0); assert.ok(jump(fr) < 16.5, 'no jump: ' + jump(fr)); return { fr, e }; };
  const wall = go([{ x: 2130, y: 2000, hw: 60, hd: 300, top: 300 }], 0); for (const f of wall.fr.slice(40)) assert.ok(at(f.l, 'skull')[0] < 2076, 'his head is not in the wall: ' + at(f.l, 'skull')[0]);
  const roof = go([{ x: 2000, y: 2000, hw: 300, hd: 120, top: 200, roof: 'gable', rise: 90 }], 290); for (const f of roof.fr) for (const k of KEEP) { const q = at(f.l, k, 1); assert.ok(q[1] > geo.floorAt(q[0], q[2], q[1] + 12) - 4, k + ' is above the tiles'); }
  const edge = go([{ x: 1900, y: 2000, hw: 160, hd: 300, top: 200 }], 200); assert.ok(at(edge.e.l, 'pelvis')[1] > 190, 'he is still on the roof');
});

test('the victim goes where the drawn jaws are', () => {
  const sc = scene('person', { a: 0 }), fr = []; const beast = F.beast, was = beast.mouth; let n = 0; run(sc, 1.55, { each: (i, s) => { const a = s.player.attack; if (a && a.chomp) { const w = a.beat === 'shake' ? sin(i * 0.5) * 15 : 0; beast.mouth = [sc.o.x, sc.o.z + 9, sc.o.y + w]; if (a.beat === 'shake' && ++n > 6) fr.push([w, WW.parts.victim.y - sc.o.y]); } } }); beast.mouth = was;
  assert.ok(fr.length > 15); for (const [a, b] of fr) assert.ok(abs(a - b) < 9, `jaws at ${a.toFixed(1)}, shoulder at ${b.toFixed(1)}`);
});
