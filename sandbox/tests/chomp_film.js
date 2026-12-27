/* node tests/chomp_film.js [person|guard|hare|deer|boar|bird] [camera angle in degrees] [first second] [last second] [pictures] [where the victim faces, 0 is away] [size] : a strip of a chomp, into shots/. LOW=1 keeps the wolf on all fours. */
const { WW, sim, G, flat, shot, town } = require('./bodies_pic.js'), F = WW.makeFigures(G), pale = (c) => c.map((v) => Math.pow(v, 0.72) * 1.6);
/* A wolf with one victim before him. opt: kind, look, size, dist, a (where the victim faces). */
function scene(group, opt) {
  const q = opt || {}, s = flat(), p = s.player; p.size = q.size || 0; WW.become(s, 'wolf'); p.heading = 0; const o = { id: q.id || 900, group, kind: q.kind || 'porter', look: q.look === undefined ? 12 : q.look, x: p.x + (q.dist || 48), y: p.y + (q.side || 0), z: 0, px: 0, py: 0, pz: 0, r: q.r || 10, tall: 66, heading: q.a === undefined ? 0 : q.a, hp: 18, max: 18, mode: group === 'guard' ? 'patrol' : 'walk', t: 0, speed: 0, aware: 0, stagger: 0, wind: 0, open: 0 };
  o.px = o.x; o.py = o.y; s[group === 'guard' ? 'guards' : group === 'animal' ? 'animals' : 'people'] = [o]; return { s, p, o };
}
/* Plays it, a bite at `at` seconds. each(t, s, o) is called after every picture. */
function play(sc, secs, each, at) { const { s, p, o } = sc; F.reset(); for (let i = 0; i <= secs * 60; i++) { const t = i / 60; sim.step(s, { heavy: i === Math.round((at || 0.2) * 60) }); if (sc.low) p.low = 1; G.clear(); G.low = false; const who = { x: o.x, y: o.y, z: o.z || 0 }; if (o.mode !== 'gone') F[o.group](s, o, who, 1 / 60, false, 0, []); const n = G.list.length; F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / 60, 0); each(t, n); } }
module.exports = { scene, play, F, G, WW, sim };
if (require.main === module) {
  const [what = 'person', deg = '90', from = '0.35', to = '2.4', n = '12', turn = '0', size = '0'] = process.argv.slice(2), opt = { a: +turn, size: +size }, sc = what === 'person' || what === 'guard' ? scene(what, { ...opt, kind: what === 'guard' ? 'bill' : 'porter' }) : scene('animal', { ...opt, kind: what, r: { hare: 6, bird: 4, deer: 14, boar: 14 }[what] || 10 }), T = Array.from({ length: +n }, (_, i) => +from + ((to - from) * i) / (n - 1)), out = []; let k = 0; sc.low = !!process.env.LOW;
  play(sc, +to + 0.05, (t, n) => { while (k < T.length && t >= T[k] - 1e-6) { k++; out.push({ caps: G.list.map((c, i) => { const d = c.slice(); if (i >= n) d[8] = pale(c[8]); return d; }), cam: { x: sc.p.x + 14, y: sc.p.y, z: 0, yaw: (deg * Math.PI) / 180, tilt: 0.2 } }); } });
  shot(out, `${__dirname}/../shots/chomp_${what}_${deg}${process.env.TAG || ''}.png`, { cols: 4, w: 300, h: 230, scale: 1.9 });
}
