// Where the hearts are drawn in the hunt: node --test tests/hunt_look.test.js . No browser: a stand-in for the painter keeps the shapes. node tests/hunt_look.test.js <file.png> paints them instead.
const test = require('node:test'), assert = require('node:assert'); const { WW, G, flat, shot } = require('./bodies_pic.js'); require('../js/hunt.js'); require('../js/hunt_look.js');
const PI = Math.PI, N = WW.parts.NAMES.filter((n) => !/^(tail|c[123])/.test(n)), at = (n) => N.indexOf(n), RIBS = at('ribs'), SKULL = at('skull'), PELV = at('pelvis');

/* One actor in a flat place for `sec` seconds; then the heart, and the shapes he was drawn with. */
function pose(group, q, sec, far, each) {
  const s = flat([]), F = WW.makeFigures(G), p = s.player; s.guards = []; s.bosses = []; s.people = []; s.animals = []; Object.assign(p, { x: 2000, y: 2000, px: 2000, py: 2000, z: 0, heading: 0, low: 1 });
  const o = Object.assign({ id: 21, group, x: 2110, y: 2002, z: 0, px: 2110, py: 2002, r: 11, tall: 70, heading: 0.6, hp: 100, max: 100, mode: group === 'person' ? 'walk' : 'chase', look: 11, hurt: 0, alert: 0, speed: 0 }, q); s[{ person: 'people', guard: 'guards', boss: 'bosses', animal: 'animals' }[group]].push(o);
  const n = Math.round((sec || 1) * 60); let c = null; for (let i = 0; i < n; i++) { s.time += 1 / 60; if (each) each(o, i / 60, s); G.clear(); G.low = false; const h = { x: o.x, y: o.y, z: o.z }; c = WW.chestOf(G, group === 'animal', o, () => { if (group === 'person') F.person(s, o, h, 1 / 60, far, 1); else if (group === 'guard') F.guard(s, o, h, 1 / 60, far, 1, []); else if (group === 'boss') F.boss(s, o, h, 1 / 60, 1); else F.animal(s, o, h, 1 / 60, far); }); }
  return { c, o, s, list: G.list.map((v) => v.slice()) };
}
/* How deep a point lies in a cone with round ends: below 0 it is outside. */
const deep = (c, q) => { const d = [q[3] - q[0], q[4] - q[1], q[5] - q[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, t = Math.max(0, Math.min(1, ((c.x - q[0]) * d[0] + (c.h - q[1]) * d[1] + (c.y - q[2]) * d[2]) / l)); return q[6] + (q[7] - q[6]) * t - Math.hypot(c.x - q[0] - d[0] * t, c.h - q[1] - d[1] * t, c.y - q[2] - d[2] * t); };
const run = (v) => (o) => { o.speed = v; o.x += (Math.cos(o.heading) * v) / 60; o.y += (Math.sin(o.heading) * v) / 60; };
const PEOPLE = { stands: [{ act: 'wait' }, 1], walks: [{ act: 'walk' }, 1, run(60)], runs: [{ mode: 'flee', fear: 'run' }, 1, run(190)], cowers: [{ mode: 'flee', fear: 'cower' }, 1], sits: [{ act: 'sit' }, 1.5], sleeps: [{ act: 'sleep' }, 2], lies: [{ mode: 'down', hp: 40, stagger: 1 }, 1.4], crawls: [{ mode: 'crawl', maim: 1, hp: 12 }, 1.4, run(14)], held: [{ mode: 'down', held: 1, z: 26, hp: 40 }, 1], 'far off': [{ act: 'walk' }, 1, run(60), true], 'far off, down': [{ mode: 'down', hp: 40 }, 1, null, true] };
const BEASTS = ['deer', 'boar', 'fox', 'hare', 'cow', 'dog', 'cat', 'rat', 'squirrel', 'crow', 'owl', 'duck'];

if (process.argv[2] && /png$/.test(process.argv[2])) {
  const frames = [], add = (label, r) => { const { c, o, list } = r, a = 1.9; if (!c) { console.log('no heart', label); return; } const k = o.group === 'animal' && c.r < 5 ? 40 : 26, X = c.x - Math.cos(a) * k, Y = c.y - Math.sin(a) * k; frames.push({ caps: [...list, [X, c.h + k * 0.12, Y, X, c.h + k * 0.12, Y, c.r * 0.36, c.r * 0.36, [1, 0, 0], 1]], cam: { x: o.x, y: o.y, z: 0, yaw: a }, scale: c.r < 3 ? 6 : 2.4, label }); };
  for (const k in PEOPLE) { const [q, t, e, far] = PEOPLE[k]; add(k, pose('person', q, t, far, e)); } add('guard', pose('guard', { kind: 'bill' })); add('bow', pose('guard', { kind: 'bow' })); add('hunter', pose('boss', { kind: 'hunter', act: 'watch', mode: 'fight' })); add('bear', pose('boss', { kind: 'bear', act: 'watch', mode: 'fight' })); add('bear up', pose('boss', { kind: 'bear', act: 'roar', mode: 'strike', move: { k: 'roar', wind: 0.4, after: 0.5 }, len: 0.8 }, 0.5));
  for (const k of BEASTS) add(k, pose('animal', { kind: k, mode: 'idle' }, 1)); add('deer far', pose('animal', { kind: 'deer', mode: 'idle' }, 1, true)); console.log(frames.map((f, i) => i + ' ' + f.label).join(', ')); shot(frames, process.argv[2], { cols: 6, w: 240, h: 230, scale: 2.4 });
} else {
  test('the heart sits in the ribs, however somebody stands, runs, sits, lies or is held', () => {
    for (const k in PEOPLE) { const [q, t, e, far] = PEOPLE[k]; if (far) continue; const { c, list } = pose('person', q, t, far, e), what = k + ' ' + JSON.stringify(c); assert.ok(c, k + ': no heart'); assert.ok(deep(c, list[RIBS]) > 2, 'not in the ribs: ' + what); const up = (a, b) => Math.hypot(c.x - a, c.y - b), S = list[SKULL], P = list[PELV]; assert.ok(Math.hypot(up(S[0], S[2]), c.h - S[1]) < 26 && Math.hypot(up(P[0], P[2]), c.h - P[1]) > 5, 'between the hips and the head: ' + what); }
    for (const kind of ['bill', 'bow', 'captain', 'lantern', 'piper']) for (const q of [{}, { mode: 'down' }, { block: 0.4 }, { mode: 'attack', move: 'stab', wind: 0.2, full: 0.5 }]) { const { c, list } = pose('guard', Object.assign({ kind }, q)); assert.ok(deep(c, list[RIBS]) > 2, kind + ' ' + JSON.stringify(q)); }
    for (const kind of ['hunter', 'bear']) { const { c, list } = pose('boss', { kind, act: 'watch', mode: 'fight' }); assert.ok(list.some((q) => deep(c, q) > 2), kind); assert.ok(c.h > 25, kind + ' ' + c.h); }
  });
  test('far off, where a figure is only a few shapes, it is still in the body and as high', () => {
    for (const [k, lo, hi] of [['far off', 40, 56], ['far off, down', 2, 14]]) { const [q, t, e, far] = PEOPLE[k], { c, list } = pose('person', q, t, far, e); assert.ok(list.some((v) => deep(c, v) > 1), k + ' ' + JSON.stringify(c)); assert.ok(c.h > lo && c.h < hi, k + ' at ' + c.h.toFixed(1)); }
  });
  test('every animal has it in its trunk, before the middle and not in the neck', () => {
    for (const kind of BEASTS) for (const far of [false, true]) for (const q of [{ mode: 'idle' }, { mode: 'flee' }]) { const { c, list, o } = pose('animal', Object.assign({ kind }, q), 1, far, q.mode === 'flee' ? run(90) : null), what = [kind, far ? 'far' : 'near', q.mode].join(' '); assert.ok(c, what); assert.ok(list.slice(0, 3).some((v) => deep(c, v) > 0.3), what + ': outside its body'); const f = (c.x - o.x) * Math.cos(o.heading) + (c.y - o.y) * Math.sin(o.heading); if (/deer|boar|cow|dog/.test(kind)) assert.ok(f > -2 && f < 24, what + ': ' + f.toFixed(1) + ' before the middle'); }
  });
  test('the breast of one who is cold stays dark, whoever stands behind him', () => {
    const E = [0, 60, 0], cold = [{ x: 200, y: 0, z: 0, tall: 82, r: 16 }], see = (x, h, y) => WW.heartShade(cold, { x, h, y }, E); assert.equal(see(320, 49, 0), 0, 'right behind him'); assert.equal(see(320, 49, 10), 0); assert.equal(see(120, 49, 0), 1, 'before him'); assert.equal(see(320, 49, 90), 1, 'beside him'); assert.equal(see(320, 260, 0), 1, 'in a room above him'); assert.equal(WW.heartShade([], { x: 320, h: 49, y: 0 }, E), 1);
  });
  test('watching a figure changes nothing in how it is drawn', () => { const cap = G.cap, a = pose('person', { act: 'walk' }, 0.5).list; assert.equal(G.cap, cap); assert.ok(a.length > 20); });
  test('a beat is two thuds close together and then rest; the faster it goes, the shorter the rest', () => {
    for (const rate of [0.8, 1.2, 2, 3]) { const l = Array.from({ length: 400 }, (_, i) => WW.heartBeat(i / 400, rate)); let tops = 0; for (let i = 1; i < 399; i++) if (l[i] > l[i - 1] && l[i] >= l[i + 1] && l[i] > 0.3) tops++; assert.equal(tops, 2, 'at ' + rate); assert.ok(l[0] === 0 && l[399] < 0.25, 'it is at rest again at ' + rate + ': ' + l[399].toFixed(2)); }
    assert.equal(Math.max(...Array.from({ length: 50 }, (_, i) => (i > 40 ? WW.heartBeat(i / 50, 0.8) : 0))) < 0.05, true);
  });
}
