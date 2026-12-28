/* What becomes of somebody in the wolf's jaws, as it is drawn: pinned, shaken, limp. The rules of it are in moves.js. */
const test = require('node:test'), assert = require('node:assert'), { scene, F, G, WW, sim } = require('./chomp_film.js'), { rods } = require('./bodies_pic.js'), { geo } = WW, { hypot, max, min, abs, cos, sin } = Math;
const P = WW.parts, at = (l, name, e) => l[P.I[name]].slice(e ? 3 : 0, e ? 6 : 3), far = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), KEEP = ['ribs', 'pelvis', 'skull', 'shinL', 'shinR', 'farmL', 'farmR'];
/* Plays a chomp and keeps, for every picture, where the parts of the victim are. secs: how long, or after(x): until x seconds after the jaws have let go, however long the rules make a chomp.
 * fps: pictures a second; the rules always run at 60. */
const after = (x) => ({ after: x }), part = (p) => { const a = p.attack; return a && a.chomp ? (a.t - (a.at || 0)) / (a.end - (a.at || 0)) : -1; }; // part: how far the chomp is, 0 to 1
/* Makes a chomp last this long, with a whip to each side in turn while he shakes, unless the rules bring whips of their own. */
function longer(p, secs) { const a = p.attack; if (!a || !a.chomp) return; const at = a.at || 0; a.end = max(a.end, at + secs); if (a.beat !== 'shake') { if (a.hand) a.whip = null; return; } if (a.whip && !a.hand) return; if (!a.hand) a.hand = a.t; const u = (a.t - a.hand) / 0.17, n = Math.floor(u); a.whip = { side: n & 1 ? -1 : 1, n, t: u - n }; }
function run(sc, secs, o) {
  const q = o || {}, { s, p, o: v } = sc, out = [], fps = q.fps || 60, tail = secs.after; F.reset(); let acc = 0, step = 0, had = false, done = -1; const bite = q.bite || 12;
  for (let i = 0; tail === undefined ? i < secs * fps : done < 0 || step < done + tail * 60; i++) {
    const jaws = !!(p.attack && p.attack.chomp) || !!p.hold; if (jaws) { had = true; done = -1; } else if (had && done < 0) done = step; assert.ok(i < 12 * fps, 'the chomp comes to an end'); acc += 60 / fps; const seen = []; while (acc >= 1 - 1e-9) { acc -= 1; step++; sim.step(s, Object.assign({ heavy: step === bite }, q.inp ? q.inp(step, s) : {})); if (q.long) longer(p, q.long); if (q.each) q.each(step, s, v); for (const f of s.fx) if (f.k === 'chomp') seen.push(f.beat); }
    G.clear(); G.low = false; if (v.mode === 'gone') break; const a = acc, w = { x: v.px + (v.x - v.px) * a, y: v.py + (v.y - v.py) * a, z: (v.pz || 0) + ((v.z || 0) - (v.pz || 0)) * a }; F[v.group](s, v, fps === 60 ? { x: v.x, y: v.y, z: v.z || 0 } : w, 1 / fps, false, 0, []); const l = G.list.map((c) => c.slice(0, 8));
    for (const c of l) for (const n of c) assert.ok(Number.isFinite(n), 'a number'); out.push({ t: step / 60, l, beat: p.attack && p.attack.chomp ? p.attack.beat : '', x: v.x, y: v.y, z: v.z, hp: v.hp, seen }); F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / fps, 0);
  }
  return out;
}
/* The furthest any part goes between two pictures. The rules alone move him 13 a step when the jaws close, and hands and feet are flung further than the body: they count for 0.8. */
const jump = (fr) => { let w = 0; for (let i = 1; i < fr.length; i++) for (const k of KEEP) w = max(w, far(at(fr[i].l, k, 1), at(fr[i - 1].l, k, 1)) * (/ribs|pelvis/.test(k) ? 1 : 0.8)); return w; };
const low = (f) => min(...f.l.slice(0, P.I.toeR + 1).map((c) => min(c[1], c[4]))), high = (f) => max(...f.l.map((c) => max(c[1], c[4]))), beats = (fr, b) => fr.filter((f) => f.beat === b);
const cases = { 'facing away': { a: 0 }, 'facing the wolf': { a: 3.1 }, 'from the side': { a: 1.6 }, 'half turned away': { a: 0.4 }, 'a woman in a long skirt': { a: 2.5, kind: 'wife', look: 77 }, 'a monk': { a: 0, kind: 'monk', look: 5 } };

for (const [group, name, opt] of [...Object.keys(cases).map((k) => ['person', k, cases[k]]), ['guard', 'a guard who never saw him', { a: 0, kind: 'bill' }]]) test('chomped: ' + (group === 'guard' ? '' : 'a person, ') + name, () => {
  const sc = scene(group, opt), fr = run(sc, after(1.8)), clamp = beats(fr, 'clamp'), shake = beats(fr, 'shake'), rip = beats(fr, 'rip'), end = fr[fr.length - 1]; assert.ok(clamp.length > 20 && shake.length > 20 && rip.length > 15, 'three beats'); assert.strictEqual(end.hp, 0);
  // pinned: on the ground, by the paws, and still fighting
  const pin = clamp.slice(12); for (const f of pin) { const c = at(f.l, 'ribs', 1); assert.ok(c[1] < 24, 'his chest is down: ' + c[1]); assert.ok(hypot(c[0] - f.x, c[2] - f.y) < 16, 'and under the paws'); } const kick = pin.map((f) => at(f.l, 'toeL')); assert.ok(max(...kick.map((k) => k[1])) - min(...kick.map((k) => k[1])) > 5, 'he kicks');
  // shaken: the chest goes from side to side, and the hips swing after it, later and less far: his heels hold him back
  const side = (f, k) => -sin(sc.p.heading) * (at(f.l, k, 1)[0] - f.x) + cos(sc.p.heading) * (at(f.l, k, 1)[2] - f.y), c = shake.map((f) => side(f, 'ribs')), h = shake.map((f) => side(f, 'pelvis')); assert.ok(max(...c) > 7 && min(...c) < -7, `both ways: ${min(...c).toFixed(0)} to ${max(...c).toFixed(0)}`); const turn = (l) => { let k = 0; l.forEach((v, i) => { if (v > l[k]) k = i; }); return k; }; assert.ok(max(...h) - min(...h) < (max(...c) - min(...c)) * 0.95 && turn(h) >= turn(c), `the hips come after: ${turn(c)}, ${turn(h)}`);
  // limp: down where the rules say he is, and then quite still
  const last = at(end.l, 'ribs', 1); assert.ok(hypot(last[0] - end.x, last[2] - end.y) < 20, 'he lies where he can be eaten'); assert.ok(high(end) < 26, 'flat: ' + high(end)); assert.strictEqual(jump(fr.slice(-30)), 0, 'and does not stir');
  const w = jump(fr), g = min(...fr.map(low)); console.log(`# ${name}: quickest part ${w.toFixed(1)} a picture, chest ${min(...c).toFixed(0)}..${max(...c).toFixed(0)}, lowest ${g.toFixed(1)}, ends ${high(end).toFixed(0)} high`); assert.ok(w < 16.5, 'nothing jumps: ' + w); assert.ok(g > 0, 'nothing goes into the ground: ' + g);
  // arms and legs are as long as they are
  for (const f of fr) for (const [a, b, l] of [['thighL', 'thighL', 17.2], ['uarmR', 'uarmR', 12.4], ['farmL', 'farmL', 11.4]]) if (!(opt.kind === 'wife' || opt.kind === 'monk')) assert.ok(far(at(f.l, a), at(f.l, b, 1)) < l * 1.22, a);
});

test('the same chomp at 30 and at 144 pictures a second', () => { for (const fps of [30, 144]) { const fr = run(scene('person', { a: 0 }), after(1.6), { fps }), end = fr[fr.length - 1], w = jump(fr) * fps; assert.ok(w < 1250, fps + ': ' + w); assert.ok(high(end) < 26 && min(...fr.map(low)) > 0); } });

/* The bite button held: the shaking goes on. The limits are those of the short one. */
for (const [name, opt] of [['a person', { a: 0 }], ['a person from the side', { a: 1.6 }], ['a person half turned away', { a: 0.4 }], ['a person facing the wolf', { a: 3.1 }]]) test('shaken for longer, whip after whip: ' + name, () => {
  const sc = scene('person', opt), fr = run(sc, after(1.8), { long: 3.4 }), shake = beats(fr, 'shake'), end = fr[fr.length - 1], side = (f) => -sin(sc.p.heading) * (at(f.l, 'ribs', 1)[0] - f.x) + cos(sc.p.heading) * (at(f.l, 'ribs', 1)[2] - f.y); assert.strictEqual(end.hp, 0);
  let n = 0, last = 0; for (const f of shake) { const v = side(f); if (abs(v) > 6 && Math.sign(v) !== last) { last = Math.sign(v); n++; } } assert.ok(n >= (shake.length / 60 / 0.46) * 0.8 && n <= shake.length / 60 / 0.46 + 2, `heavy throws, not a rattle: his chest goes over ${n} times in ${(shake.length / 60).toFixed(2)} s`);
  assert.ok(jump(fr) < 16.5, 'nothing jumps: ' + jump(fr)); assert.ok(min(...fr.map(low)) > 0, 'nothing goes into the ground: ' + min(...fr.map(low))); assert.ok(high(end) < 26, 'flat: ' + high(end)); assert.strictEqual(jump(fr.slice(-30)), 0, 'and does not stir');
});

test('let go of before the end, he is himself again', () => {
  let hit = 0; const sc = scene('person', { a: 3 }), fr = run(sc, after(2.2), { each: (n, s) => { if (!hit && part(s.player) > 0.4) { hit = n; WW.hurtPlayer(s, 12, { x: s.player.x - 40, y: s.player.y }, { stun: 0.3 }); } if (hit && n > hit + 50) sc.o.mode = 'walk'; } }), end = fr[fr.length - 1]; assert.ok(hit, 'he was hurt in the middle of it'); assert.ok(sc.o.hp > 0 && !sc.o.bitten); assert.ok(at(end.l, 'skull')[1] > 50, 'on his feet'); const w = jump(fr); assert.ok(w < 16.5, 'and got there without a jump: ' + w);
});

test('a guard held in the jaws is carried, shaken, and dropped alive', () => {
  const sc = scene('guard', { kind: 'bill', a: 3.1 }); sc.o.hp = 100; sc.o.max = 100; sc.o.mode = 'chase'; sc.o.aware = 100; sc.p.fury = 0; let shook = 0, held = 0, free = 0, asked = false; // shaken once he hangs still, then carried for the better part of a second, then dropped
  const fr = run(sc, after(1.4), { inp: () => { const h = sc.p.hold, a = !asked && h && h.t > 0.45; if (a) asked = true; return { attack: a, x: free > 5 && free < 55 ? 1 : 0, drop: free === 62 }; }, each: (n, s) => { if (s.player.hold) held++; if (shook && !s.player.attack) free++; for (const f of s.fx) if (f.k === 'shake') shook++; } });
  assert.ok(held > 60, 'held: ' + held); assert.ok(shook, 'shaken'); assert.ok(jump(fr) < 16.5, 'no jump: ' + jump(fr)); assert.ok(min(...fr.map(low)) > -0.5);
});

test('on a roof, by a wall, and at an edge he stays out of the stone', () => {
  const go = (parts, z, x) => { const sc = scene('person', { a: 0 }), w = WW.newWorld(1); w.parts = parts.map(geo.part); w.spots.start = { x: 2000, y: 2000, a: 0 }; geo.use(w); for (const o of [sc.p, sc.o]) { o.x += x || 0; o.z = o.pz = geo.floorAt(o.x, o.y, z + 40); } sc.p.ground = true; const fr = run(sc, after(1.6)), e = fr[fr.length - 1]; assert.strictEqual(e.hp, 0); assert.ok(jump(fr) < 16.5, 'no jump: ' + jump(fr)); return { fr, e }; };
  const wall = go([{ x: 2130, y: 2000, hw: 60, hd: 300, top: 300 }], 0); for (const f of wall.fr.slice(40)) assert.ok(at(f.l, 'skull')[0] < 2076, 'his head is not in the wall: ' + at(f.l, 'skull')[0]);
  const roof = go([{ x: 2000, y: 2000, hw: 300, hd: 120, top: 200, roof: 'gable', rise: 90 }], 290); for (const f of roof.fr) for (const k of KEEP) { const q = at(f.l, k, 1); assert.ok(q[1] > geo.floorAt(q[0], q[2], q[1] + 12) - 4, k + ' is above the tiles'); }
  const edge = go([{ x: 1900, y: 2000, hw: 160, hd: 300, top: 200 }], 200); assert.ok(at(edge.e.l, 'pelvis')[1] > 190, 'he is still on the roof');
});

test('the victim goes where the drawn jaws are', () => {
  const sc = scene('person', { a: 0 }), fr = []; const beast = F.beast, was = beast.mouth; let n = 0; run(sc, after(0), { each: (i, s) => { const a = s.player.attack; if (a && a.chomp) { const w = a.beat === 'shake' ? sin(i * 0.5) * 15 : 0; beast.mouth = [sc.o.x, sc.o.z + 9, sc.o.y + w]; if (a.beat === 'shake' && ++n > 6) fr.push([w, WW.parts.victim.y - sc.o.y]); } } }); beast.mouth = was;
  assert.ok(fr.length > 15); for (const [a, b] of fr) assert.ok(abs(a - b) < 9, `jaws at ${a.toFixed(1)}, shoulder at ${b.toFixed(1)}`);
});

// ---- Animals: the same in 0.7 seconds. The first shapes drawn are the hindquarters, the shoulders, the neck, the head and the legs.
const HIND = (f) => f.l[0].slice(0, 3), SHOULDER = (f) => f.l[1].slice(3, 6), SKULL = (f) => f.l[3].slice(0, 3), HOOVES = (f) => [5, 7, 9, 11].map((i) => f.l[i].slice(3, 6)), size = { deer: 14, boar: 14, cow: 18, hare: 6, fox: 7, cat: 6, bird: 4, crow: 5, owl: 6 };
const quick = (fr) => { let w = 0; for (let i = 1; i < fr.length; i++) for (const [f, k] of [[SHOULDER, 1], [HIND, 0.8], [SKULL, 0.8]]) w = max(w, far(f(fr[i]), f(fr[i - 1])) * k); return w; }, floor4 = (fr) => min(...fr.map((f) => min(...f.l.map((c) => min(c[1], c[4]))))), top4 = (f) => max(...f.l.slice(0, 4).map((c) => max(c[1], c[4])));
for (const kind of ['deer', 'boar', 'cow', 'hare', 'fox', 'cat', 'bird', 'crow', 'owl']) for (const a of [0, 1.9]) test('chomped: ' + kind + (a ? ', from the side' : ', from behind'), () => {
  const flies = size[kind] < 7 && /bird|crow|owl/.test(kind), sc = scene('animal', { kind, a, r: size[kind] }), fr = run(sc, after(2.7)), clamp = beats(fr, 'clamp'), shake = beats(fr, 'shake'), rip = beats(fr, 'rip'), end = fr[fr.length - 1]; assert.ok(clamp.length > 9 && shake.length > 9 && rip.length > 6, 'three beats: ' + [clamp.length, shake.length, rip.length]); assert.strictEqual(end.hp, 0);
  assert.strictEqual(quick(flies ? [end, end] : fr.slice(-20)), 0, 'and does not stir'); const deep = floor4(flies ? fr.slice(24) : fr); assert.ok(deep > -0.1, 'nothing goes into the ground: ' + deep); const w = flies ? 0 : quick(fr); console.log(`# ${kind}: quickest part ${w.toFixed(1)} a picture, ends ${top4(end).toFixed(0)} high`); assert.ok(w < 17, 'nothing jumps: ' + w); if (flies) return;
  assert.ok(hypot(SHOULDER(end)[0] - end.x, SHOULDER(end)[2] - end.y) < 20, 'it lies where it can be eaten'); const big = size[kind] > 10; if (big) for (const f of clamp.slice(-8)) assert.ok(top4(f) < 34 && SHOULDER(f)[1] < 25, 'down on its side: ' + top4(f)); else { const l = shake.slice(-9).map((f) => HIND(f)[1] - SHOULDER(f)[1]); assert.ok(l.reduce((a, b) => a + b) < 0 && min(...shake.map((f) => SHOULDER(f)[1])) > 8, 'it hangs from the teeth: ' + l.map((v) => v.toFixed(0))); }
  const kick = HOOVES(clamp[0]).map((_, i) => { const l = clamp.slice(5).map((f) => HOOVES(f)[i]); return far([min(...l.map((q) => q[0])), min(...l.map((q) => q[1])), min(...l.map((q) => q[2]))], [max(...l.map((q) => q[0])), max(...l.map((q) => q[1])), max(...l.map((q) => q[2]))]); }); assert.ok(min(...kick) > (big ? 6 : 2), 'it kicks: ' + kick.map((k) => k.toFixed(0)));
});

test('let go of, a deer is on its legs again; stunned by a tree, a boar lies and gets up', () => {
  let hit = 0; const sc = scene('animal', { kind: 'deer', a: 1.4, r: 14 }), fr = run(sc, after(2.2), { each: (n, s) => { if (!hit && part(s.player) > 0.4) { hit = n; WW.hurtPlayer(s, 12, { x: s.player.x - 40, y: s.player.y }, { stun: 0.3 }); } sc.o.stagger = max(0, sc.o.stagger - 1 / 60); if (hit && n > hit + 56 && !sc.o.bitten) sc.o.mode = 'idle'; } }), end = fr[fr.length - 1]; assert.ok(hit && sc.o.hp > 0); assert.ok(min(...fr.map((f) => SKULL(f)[1])) < 30, 'it was down'); assert.ok(SKULL(end)[1] > 50, 'standing: ' + SKULL(end)[1]); assert.ok(quick(fr) < 17, 'and no jump: ' + quick(fr));
  const b = scene('animal', { kind: 'boar', a: 1.4, r: 14, dist: 300 }), l = run(b, 4, { bite: -1, each: (n) => { if (n === 20) { b.o.mode = 'down'; b.o.stagger = 2.6; } if (n > 20) { b.o.stagger = max(0, b.o.stagger - 1 / 60); if (!b.o.stagger) b.o.mode = 'idle'; } } }); assert.ok(SHOULDER(l[100])[1] < 14, 'flat: ' + SHOULDER(l[100])[1]); assert.ok(HOOVES(l[210]).every((h) => h[1] < 3) && SHOULDER(l[225])[1] > 14, 'up again'); assert.ok(quick(l) < 17);
});

test('killed while it runs, a deer falls and slides; one that was dead before you came lies still', () => {
  const sc = scene('animal', { kind: 'deer', a: 0.6, r: 14, dist: 200 }), o = sc.o, fr = run(sc, 3, { bite: -1, each: (n) => { if (n < 40) { o.px = o.x; o.py = o.y; o.x += cos(0.6) * 6; o.y += sin(0.6) * 6; } else { o.hp = 0; o.mode = 'dead'; } } }), end = fr[fr.length - 1]; assert.ok(top4(end) < 24, 'flat: ' + top4(end)); assert.ok(quick(fr) < 17, 'no jump: ' + quick(fr)); assert.strictEqual(quick(fr.slice(-20)), 0);
  const d = scene('animal', { kind: 'cow', a: 0.6, r: 18, dist: 200 }); d.o.hp = 0; d.o.mode = 'dead'; const l = run(d, 0.5, { bite: -1 }); assert.ok(top4(l[0]) < 34, 'lying from the first picture: ' + top4(l[0])); assert.strictEqual(quick(l), 0);
});

/* How far the drawn jaws are from the outside of his drawn chest, below nought is into it: from a tenth of a second after the grip until he is thrown up.
 * It stands last on purpose: whether the hare further up hangs low enough depends on the moment of the wolf's breath at which its test begins, and so on what was played before it. */
test('the jaws close on him in the first grip and stay on him through the shake', () => { for (const what of ['person', 'guard']) {
  const sc = scene(what, { a: 0 }), { s, p, o } = sc, L = { clamp: [], shake: [] }; F.reset(); let n = 0;
  for (let i = 0; i < 400 && !(n && !(p.attack && p.attack.chomp)); i++) { sim.step(s, { heavy: i === 12 }); const beat = p.attack && p.attack.chomp ? p.attack.beat : ''; G.clear(); G.low = false; F[o.group](s, o, { x: o.x, y: o.y, z: o.z || 0 }, 1 / 60, false, 0, []); const c = G.list[P.I.ribs].slice(0, 8); F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / 60, 0); if (!beat || ++n < 7 || !L[beat]) continue;
    const m = F.beast.mouth, d = [0, 1, 2].map((j) => c[3 + j] - c[j]), u = max(0, min(1, d.reduce((q, v, j) => q + v * (m[j] - c[j]), 0) / d.reduce((q, v) => q + v * v, 0))); L[beat].push(far(m, d.map((v, j) => c[j] + v * u)) - max(c[6], c[7])); }
  for (const beat in L) { const q = L[beat], mean = q.reduce((a, b) => a + b) / q.length, most = max(...q); if (process.env.SAY) console.log(`# ${what}, ${beat}: jaws off his chest ${mean.toFixed(1)}, at most ${most.toFixed(1)}`); assert.ok(q.length > 8, beat); assert.ok(mean < 0.5 && most < (beat === 'clamp' ? 2 : 5), `${what}, ${beat}: ${mean.toFixed(1)} off him, at most ${most.toFixed(1)}`); }
} });

test('a meal drags him a hand\'s breadth with each pull, the first no further than the rest', () => {
  for (const a of [0, 1.57, 3.14, -1.57]) {
    const sc = scene('person', { a }), { s, o, p } = sc, chest = () => at(G.list.map((c) => c.slice(0, 6)), 'ribs', 1), l = []; o.hp = 3; F.reset();
    const step = (inp) => { sim.step(s, inp); G.clear(); G.low = false; F.person(s, o, { x: o.x, y: o.y, z: o.z || 0 }, 1 / 60, false, 0); }; for (let i = 0; i < 200; i++) step({ heavy: i === 12 }); assert.strictEqual(o.hp, 0);
    let was = chest(), n = -1; for (let i = 0; i < 620; i++) { step({ use: i === 2 }); if (p.eat && p.eat.n !== n) { if (n >= 0) { l.push(far(chest(), was)); was = chest(); } n = p.eat.n; } }
    assert.ok(l.length >= 6 && max(...l) < 14 && min(...l) > 3, `facing ${a}: ${l.map((v) => v.toFixed(0))}`);
  }
});

test('small prey is not thrown about faster than a man: a short throw goes less far', () => {
  const fastest = (group, q) => { const sc = scene(group, q), { s, o, p } = sc; o.hp = 3; F.reset(); let was = null, w = 0; for (let i = 0; i < 180; i++) { sim.step(s, { heavy: i === 12 }); G.clear(); G.low = false; if (o.mode !== 'gone') F[group](s, o, { x: o.x, y: o.y, z: o.z || 0 }, 1 / 60, false, 0, []); F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / 60, 0); const l = rods(F).map((c) => c.slice(0, 6)); /* the bones of his real body */ if (p.attack && p.attack.beat === 'shake' && was && was.length === l.length) l.forEach((c, k) => { w = max(w, far(c.slice(3), was[k].slice(3))); }); was = l; } assert.ok(w > 3, 'he shakes it'); return w; };
  const man = fastest('person', { a: 0 }); for (const kind of ['deer', 'boar', 'hare']) { const w = fastest('animal', { kind, a: 0, r: kind === 'hare' ? 6 : 14 }); assert.ok(w < man * 1.4, `${kind}: the wolf moves ${w.toFixed(1)} a picture, with a man ${man.toFixed(1)}`); }
});

test('one killed by a claw stays down while he is eaten: he is dragged, he does not sit up', () => {
  for (const a of [0, 1.57, 3.14, -1.57]) {
    const sc = scene('person', { a, dist: 40 }), { s, o } = sc; o.hp = 0; o.mode = 'dead'; F.reset(); let up = 0;
    for (let i = 0; i < 700; i++) { sim.step(s, { use: i === 200 }); G.clear(); G.low = false; F.person(s, o, { x: o.x, y: o.y, z: o.z || 0 }, 1 / 60, false, 0); if (i > 200) up = max(up, at(G.list.map((c) => c.slice(0, 6)), 'ribs', 1)[1]); }
    assert.ok(o.eaten > 0.9 && up < 22, `facing ${a}: chest ${up.toFixed(0)} high, eaten ${o.eaten}`);
  }
});
