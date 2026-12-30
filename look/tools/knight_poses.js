/* The sculpted Black Knight in the poses of the real fight, painted without a graphics card.
 * node tools/knight_poses.js <the game's sandbox folder> <out.png> <what,what> [yaw] [w] [h] [from how far above]
 * what: sweep back slam shove spin lunge hurl guard walk run turn tired reel watch idle dead. A blow is shown just before it lands, or at `sweep:0.4` seconds before. yaw: from where, 0 is from in front. */
'use strict';
const fs = require('fs'), path = require('path'), { picture } = require('./folk_mesh'), { MADE: M } = require('./knight_sculpt');
const [game, to, list = 'guard,sweep,slam,dead', yaw = '0.5', w = '360', h = '420', above = '0'] = process.argv.slice(2), at = (f) => path.resolve(game, f);
const film = require(at('tests/knight_film.js')), { WW, F, scene, play, step } = film; require(at('js/folk.js')); require(at('js/knight.js')); require(at('js/knight_mesh.js'));
const G = film.G; G.bodies = []; const FIG = WW.makeFigures(G); FIG.lord.take(WW.body.atOnce(WW.knight.unpack(WW.knightMesh))); F.boss = FIG.boss; F.reset = FIG.reset;
const DYE = { [M.IRON]: [0.16, 0.16, 0.17], [M.MAIL]: [0.22, 0.23, 0.25], [M.COAT]: [0.17, 0.165, 0.17], [M.WOOL]: [0.095, 0.085, 0.080], [M.HIDE]: [0.16, 0.10, 0.06], [M.STEEL]: [0.34, 0.35, 0.37], [M.PAINT]: [0.12, 0.12, 0.13], [M.WOOD]: [0.25, 0.18, 0.11], [M.SKIN]: [0.42, 0.36, 0.33], [M.VOID]: [0.01, 0.008, 0.007], [M.RAG]: [0.13, 0.12, 0.11] };
/* His net as it stands now, seen from his own place. */
function still(o) {
  const P = G.bodies[G.bodies.length - 1], u = P.F.near, K = P.K, n = u.n, a = o.heading, r = [-Math.sin(a), 0, Math.cos(a)], f = [Math.cos(a), 0, Math.sin(a)], pos = new Float64Array(n * 3), nor = new Float64Array(n * 3), color = [], ao = [], { qrot } = WW.body.q;
  const own = (v) => [v[0] * r[0] + v[2] * r[2], v[1], -(v[0] * f[0] + v[2] * f[2])], names = P.F.B.bones.map((b) => b[0]);
  for (let v = 0; v < n; v++) { const p = [u.pos[v * 3], u.pos[v * 3 + 1], u.pos[v * 3 + 2]], q = [u.nor[v * 3], u.nor[v * 3 + 1], u.nor[v * 3 + 2]], P1 = [0, 0, 0], N1 = [0, 0, 0]; for (let i = 0; i < 3; i++) { const k = u.wt[v * 4 + i] / 255; if (!k) continue; const b = names[u.bone[v * 4 + i]], c = K.carry(b, p), d = qrot(K.bone(b).skin, q); for (let j = 0; j < 3; j++) { P1[j] += c[j] * k; N1[j] += d[j] * k; } } const kind = u.bone[v * 4 + 3], low = P1[1] - o.z; if ((kind === M.COAT || kind === M.WOOL || kind === M.RAG) && low < 0.4 && low > -30) P1[1] = o.z + 0.4; /* as the shader does it */ const e = own([P1[0] - o.x, P1[1] - o.z, P1[2] - o.y]), m = own(N1), l = Math.hypot(...m) || 1; for (let j = 0; j < 3; j++) { pos[v * 3 + j] = e[j] / 40; nor[v * 3 + j] = m[j] / l; } color.push(...DYE[u.bone[v * 4 + 3]].map((c) => c * 1.9)); ao.push(u.wt[v * 4 + 3] / 255); }
  return { P: pos, N: nor, F: Int32Array.from(u.idx), color, ao };
}
const clear = G.clear; G.clear = () => { clear.call(G); G.bodies = []; };
const names = list.split(','), items = []; names.forEach((q, i) => {
  const [what, t0] = q.split(':'), sc = scene({}); F.reset(); let best = null, d = 1e9; const want = t0 === undefined ? (what === 'spin' ? -0.17 : -0.11) : -t0, blow = WW.BOSS.knight.moves.some((m) => m.k === what), keep = () => { best = still(sc.o); };
  if (what === 'dead') { play(sc, 'guard', () => {}, 0.6); sc.o.mode = 'dead'; sc.o.hp = 0; for (let k = 0; k < 60 * (t0 || 3); k++) step(sc); keep(); }
  else if (blow) { let done = false; play(sc, what, (c, t) => { if (!done && t !== -9 && t >= want - 1 / 120) { done = true; keep(); } }, 1); } else { let done = false; const s = +t0 || 0.8; play(sc, what, (c, t) => { if (!done && t >= s) { done = true; keep(); } }, s + 0.2); }
  if (best) items.push(Object.assign(best, { turn: +yaw + Math.PI, at: [(i - (names.length - 1) / 2) * 2.7, 0, 0] })); else console.log('nothing of', what);
});
const W = +w * names.length, H = +h, up = +above, cam = { eye: [0, 1.25 - 0.95 * Math.min(1, up * 3) + 18 * Math.sin(up), 18 * Math.cos(up)], yaw: 0, pitch: up, fov: (2 * Math.atan(1.35 * (+h / +w) / 18) * 180) / Math.PI, w: W, h: H, key: [-0.55, 0.60, 0.55] }; fs.writeFileSync(to, picture(items, cam)); console.log(to);
