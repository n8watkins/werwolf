/* Claws, teeth, eyes and tongue: hard sharp meshes of their own, each fixed to one bone. The claws are the
 * horns of tools/wolf_sculpt.js: oval in section, ridged along the top, pale at the root inside the fold of
 * skin and black to the point. */
'use strict';
const { J, B, F, add, sub, mul, dot, len, norm, cross, mix, clamp, horns, h, HS } = require('./wolf_sculpt.js');

module.exports = function bits(far) {
  const o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], idx: [] };
  const vert = (p, n, bone, kind, t) => { o.pos.push(...p); o.nor.push(...n); o.bone.push(bone, 0, 0, kind); o.wt.push(255, 0, 0, 255); o.coat.push(Math.round(t * 255), 0, 0, 0); o.flow.push(0, 0, 0, 0); return o.pos.length / 3 - 1; };

  for (const c of horns()) {
    const claw = c.mat === 5, R = far ? (claw ? 3 : 2) : claw ? 10 : 5, Sn = far ? (claw ? 5 : 3) : claw ? 10 : 6;
    const from = o.pos.length / 3, rows = [];
    const at = (t) => add(add(mul(c.root, (1 - t) * (1 - t)), mul(c.mid, 2 * t * (1 - t))), mul(c.tip, t * t));
    const side = norm(cross(sub(c.tip, c.root), sub(c.mid, c.root))); // square to the plane the horn curves in
    for (let i = 0; i <= R; i++) {
      const u = i / R, p = at(u), t = norm(sub(at(Math.min(u + 0.04, 1)), at(Math.max(u - 0.04, 0))));
      const x = norm(sub(side, mul(t, dot(side, t)))), z = cross(x, t), rad = c.r * Math.pow(1 - u, claw ? 0.72 : 0.85) + 0.0003, row = [];
      for (let s = 0; s < Sn; s++) {
        const g = (s / Sn) * Math.PI * 2, cg = Math.cos(g), sg = Math.sin(g);
        const nn = norm(add(mul(x, cg / c.flat), mul(z, sg)));
        row.push(vert(add(p, add(mul(x, cg * rad * c.flat), mul(z, sg * rad))), nn, c.bone, c.mat, u));
      }
      rows.push(row);
    }
    for (let i = 0; i < R; i++) for (let s = 0; s < Sn; s++) { const a0 = rows[i][s], a1 = rows[i][(s + 1) % Sn], b0 = rows[i + 1][s], b1 = rows[i + 1][(s + 1) % Sn]; o.idx.push(a0, a1, b0, b0, a1, b1); }
    // a finger's claw can draw in toward its root (wolf.js, standing up)
    if (c.draws) for (let v = from; v < o.pos.length / 3; v++) for (let k = 0; k < 3; k++) o.flow[v * 4 + k] = c.root[k] - o.pos[v * 3 + k];
  }

  function ball(centre, r, bone, kind, look, scale) {
    const R = far ? 4 : 10, Sn = far ? 6 : 14, rows = [], sc = scale || [1, 1, 1];
    for (let i = 0; i <= R; i++) {
      const a = (i / R - 0.5) * Math.PI, row = [];
      for (let s = 0; s < Sn; s++) { const g = (s / Sn) * Math.PI * 2, n = [Math.cos(a) * Math.cos(g), Math.sin(a), Math.cos(a) * Math.sin(g)]; row.push(vert(add(centre, [n[0] * r * sc[0], n[1] * r * sc[1], n[2] * r * sc[2]]), n, bone, kind, look ? clamp(dot(n, look), 0, 1) : 0.5)); }
      rows.push(row);
    }
    for (let i = 0; i < R; i++) for (let s = 0; s < Sn; s++) { const a0 = rows[i][s], a1 = rows[i][(s + 1) % Sn], b0 = rows[i + 1][s], b1 = rows[i + 1][(s + 1) % Sn]; o.idx.push(a0, b0, a1, a1, b0, b1); }
  }
  const grow = (p) => add(J.head, mul(sub(p, J.head), HS));
  for (const e of [-1, 1]) ball(grow(h(e * 0.047, 0.023, 0.099)), 0.0078, B.head, 6, norm(F(e * 0.55, 0.0, 0.83)));
  ball(grow(add(J.jaw, F(0, -0.022, 0.085))), HS, B.jaw, 7, null, [0.022, 0.008, 0.075]);
  return o;
};
