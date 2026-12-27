/* node tests/bodies_film.js <what> : strips of pictures of the wolf doing something, into shots/. */
const { WW, geo, sim, G, flat, shot } = require('./bodies_pic.js'), F = WW.makeFigures(G), dir = __dirname + '/../shots/', PI = Math.PI;
const pale = (c) => c.map((v) => Math.pow(v, 0.72) * 1.6);
/* Runs s with inp(t) and keeps a picture at each of the given seconds. side: camera heading measured from the body (PI / 2 looks from its left). */
function film(s, inp, times, o) {
  const out = [], q = o || {}; let n = 0; F.reset(); const last = Math.max(...times); for (let i = 0; i / 60 <= last + 1e-6; i++) { const t = i / 60; sim.step(s, inp(t, s)); G.clear(); const p = s.player; F.player(s, { x: p.x, y: p.y, z: p.z }, 1 / 60, 0); while (n < times.length && t >= times[n] - 1e-6) { n++; for (const a of q.views || [PI / 2]) out.push({ caps: G.list.map((c) => { const d = c.slice(); d[8] = pale(c[8]); return d; }), cam: { x: p.x, y: p.y, z: q.z === undefined ? p.z : q.z, yaw: q.fix !== undefined ? q.fix + a - PI / 2 : p.heading + a, tilt: q.tilt }, ground: q.ground, solid: q.solid, scale: q.scale }); } }
  return out;
}
const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1 || 1));
module.exports = { film, range, F };
const what = process.argv[2]; if (require.main === module && what) {
  const E = { x: 1, y: 0 }, R = { x: 1, y: 0, run: true }, wall = [{ x: 2300, y: 2000, hw: 120, hd: 300, top: 290, climb: true }];
  const go = {
    stand: () => film(flat(), () => ({}), [1], { views: [PI / 2, 0, PI, PI * 0.8] }), walk: () => film(flat(), () => E, range(1, 1.62, 8)), gallop: () => film(flat(), () => R, range(1.2, 1.2 + 0.34, 8)), start: () => film(flat(), () => R, range(0.03, 0.7, 12)),
    stop: () => film(flat(), (t) => (t < 1.2 ? R : {}), range(1.2, 2.1, 12)), turn: () => film(flat(), (t) => (t < 1.1 ? R : { x: 0, y: 1, run: true }), range(1.1, 1.65, 8), { views: [PI, PI * 0.5] }), back: () => film(flat(), (t) => (t < 1.1 ? R : { x: -1, y: 0, run: true }), range(1.1, 2.0, 12), { fix: 0, views: [PI / 2] }),
    up: () => film(flat(), (t) => (t < 1.1 ? R : t < 1.3 ? R : E), range(1.0, 1.9, 8)), leap: () => film(flat(), (t) => ({ x: t > 0.7 ? 1 : 0, y: 0, jump: t < 1 }), [0.2, 0.5, 0.95, 1.05, 1.15, 1.3, 1.6, 1.75, 1.9, 2.1, 2.3, 2.45, 2.52, 2.56, 2.65, 2.9]), hop: () => film(flat(), (t) => ({ ...R, jump: t > 1 && t < 1.05 }), range(1, 1.8, 8)),
    claw: () => film(flat(), (t) => ({ attack: Math.abs(t - 0.5) < 0.005 || Math.abs(t - 0.8) < 0.005 || Math.abs(t - 1.1) < 0.005 }), [0.48, 0.55, 0.6, 0.66, 0.74, 0.86, 0.91, 0.96, 1.05, 1.16, 1.2, 1.25, 1.32, 1.45, 1.6, 1.8], { views: [PI * 0.72] }), clawb: () => film(flat(), (t) => ({ attack: Math.abs(t - 0.5) < 0.005 || Math.abs(t - 0.8) < 0.005 || Math.abs(t - 1.1) < 0.005 }), [0.55, 0.6, 0.66, 0.74, 0.86, 0.91, 0.96, 1.05, 1.16, 1.2, 1.25, 1.32], { views: [0] }),
    bite: () => film(flat(), (t) => ({ heavy: Math.abs(t - 0.5) < 0.005 }), [0.55, 0.65, 0.75, 0.82, 0.88, 0.92, 0.97, 1.05, 1.15, 1.25, 1.35, 1.6]), pounce: () => film(flat(), (t) => ({ ...R, attack: Math.abs(t - 1) < 0.005 }), range(1, 1.6, 8)), dodge: () => film(flat(), (t) => (t < 0.5 ? {} : { x: 0, y: 1, dodge: Math.abs(t - 0.5) < 0.005 }), range(0.5, 0.95, 8), { fix: 0, views: [0] }),
    climb: () => film(flat(wall), () => R, range(0.6, 1.9, 12), { solid: [] }), hang: () => { const s = flat(wall); let up = 0; return film(s, (t) => { const p = s.player; if (p.state === 'hang') up = up || t; return p.state === 'hang' ? (t - up < 0.5 ? {} : t - up < 1.3 ? { x: 0, y: 1 } : E) : p.state === 'climb' && p.z > 215 ? { x: 0.35, y: 0 } : R; }, range(1.7, 4.2, 16)); },
    change: () => film(flat([], { form: 'man' }), (t) => ({ change: Math.abs(t - 0.3) < 0.005 }), range(0.3, 2.2, 12)), changeb: () => film(flat(), (t) => ({ change: Math.abs(t - 0.3) < 0.005 }), range(0.3, 1.8, 8)), man: () => film(flat([], { form: 'man' }), (t) => (t < 1.2 ? E : R), [...range(1, 1.2, 3), ...range(1.8, 2.2, 5)]), crouch: () => film(flat(), (t) => ({ drop: true, x: t > 0.6 ? 1 : 0, y: 0 }), range(0.5, 1.6, 8)),
    eat: () => { const s = flat(); s.people = [{ id: 900, group: 'person', kind: 'porter', look: 12, x: 2026, y: 2000, z: 0, r: 10, tall: 66, heading: 1.5, hp: 0, mode: 'dead', t: 0, speed: 0 }]; return film(s, () => ({ use: true }), range(0.3, 1.4, 8)); },
  }; for (const w of what.split(',')) { const fr = go[w](), t = process.argv[3] || 4; shot(fr, dir + 'f_' + w + '.png', { cols: +t, w: 300, h: 230, scale: +(process.argv[4] || 1.9) }); }
}
