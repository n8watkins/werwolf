// node tests/boss.sim.js [n] [seed0] : how the three fights come out. Not a test: numbers to tune by.
for (const f of ['config', 'geo', 'city', 'sim', 'night', 'body', 'fight', 'wary', 'moves', 'crowd', 'guards', 'boss', 'animals', 'wood']) require('../js/' + f + '.js'); const { geo, sim } = WW; WW.buildWorld(7); const W = geo.world, { hypot, atan2, cos, sin, abs } = Math;
const put = (p, x, y, z) => { p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z === undefined ? W.ground(x, y) : z; p.vx = p.vy = p.vz = p.speed = 0; p.ground = true; };
/* Nobody else whose heart beats, not even a stray dog. */
function hush(s, kind) { s.people = []; s.guards = []; s.carts = []; s.animals = []; s.strays = Object.assign([], { push: () => 0 }); if (kind) s.bosses = s.bosses.filter((b) => b.kind === kind); return s; }
/* A player alone with one of them: comes in, tears at it, ducks most blows in time, and hits hard when it stands open. */
function duel(kind, seed, o) { const s = sim.newGame(seed, { form: 'wolf' }), rnd = WW.dice(seed * 77 + 3), p = s.player, b = s.bosses.find((q) => q.kind === kind), q = o || {}, skill = q.skill || 0.72; s.people = []; s.guards = []; s.carts = []; s.night.length = 1e6; s.animals = []; put(p, b.x + 260, b.y + 60); p.might = q.might || 0; p.hp = WW.maxHp(p) * (q.share || 1); p.starve = q.starve || 0; b.hp = b.max; let will = -1, back = 0, turn = 1; const marks = {};
  for (let i = 0; i < 60 * 150 && !s.over && b.hp > 0; i++) { p.hunger = q.hunger || 20; const d = hypot(b.x - p.x, b.y - p.y), a = atan2(b.y - p.y, b.x - p.x), inp = { aim: a }; const h = s.animals.find((n) => n.own && n.hp > 0 && (n.due > 0 || n.dash > 0)), bolt = (s.nets || []).concat(s.bolts || []).find((n) => hypot(n.x - p.x, n.y - p.y) < 130);
    const soon = Math.min(b.soon, h ? Math.max(0.02, h.due) + 0.05 : 9, bolt ? 0.1 : 9); if (soon < 8) { if (will < 0) will = rnd(); } else will = -1;
    if (s.tip && s.tip.key === 'any') { inp.attack = i % 9 === 0; }
    else if (soon < 0.2 && will < skill && p.stamina > 9 && p.state === 'free') { const u = h && h.due < b.soon ? atan2(h.y - p.y, h.x - p.x) : a; /* aside from whoever is coming */ inp.dodge = true; inp.x = cos(u + turn * 1.9); inp.y = sin(u + turn * 1.9); turn = -turn; will = 2; }
    else if (b.act === 'guard' && d < 120 && rnd() < 0.7) { inp.x = cos(a + turn * 1.1); inp.y = sin(a + turn * 1.1); inp.run = p.stamina > 40; if (i % 40 === 0) inp.heavy = true; }
    else if (d > p.r + b.r + 28) { const foe = h && hypot(h.x - p.x, h.y - p.y) < 80 ? h : null; if (foe && i % 12 === 0) { inp.attack = true; inp.aim = atan2(foe.y - p.y, foe.x - p.x); } inp.x = cos(a); inp.y = sin(a); inp.run = d > 170 && p.stamina > 25; }
    else if (soon > 0.45 && p.stamina > 16) { if (b.open && i % 30 === 0) inp.heavy = true; else if (i % 10 === 0) inp.attack = true; }
    sim.step(s, inp); for (const f of s.fx) marks[f.k] = (marks[f.k] || 0) + 1; }
  return { won: b.hp <= 0, t: s.time, hp: p.hp, left: b.hp / b.max, by: s.over && s.over.by, marks, out: hypot(b.x - b.home[0], b.y - b.home[1]) }; }
module.exports = { duel, put, hush };
if (require.main === module) { const [, , n0, s0] = process.argv, n = +n0 || 20, from = +s0 || 1, pc = (l, f) => Math.round(100 * l.filter(f).length / l.length) + '%', mean = (l) => (l.reduce((a, b) => a + b, 0) / (l.length || 1)).toFixed(1), t = Date.now();
  for (const k of ['knight', 'bear', 'hunter']) for (const skill of [0.35, 0.72, 0.92]) { const l = []; for (let i = 0; i < n; i++) l.push(duel(k, from + i, { skill })); console.log(k, 'skill', skill, 'won', pc(l, (r) => r.won), 'time', mean(l.map((r) => r.t)), 'boss left when lost', mean(l.filter((r) => !r.won).map((r) => r.left)), skill === 0.72 ? JSON.stringify(l[0].marks) : ''); }
  console.log(((Date.now() - t) / 1000).toFixed(1) + ' s'); }
