/* Claws, teeth, eyes and tongue: hard or wet sharp meshes of their own, each fixed to one bone. The claws are the
 * horns of tools/wolf_sculpt.js: oval in section, ridged along the top, pale at the root inside the fold of
 * skin and black to the point; the teeth are those of tools/wolf_head.js. */
'use strict';
const { B, F, add, sub, mul, dot, norm, cross, clamp, horns, j } = require('./wolf_sculpt.js');
const { teeth, eyeOf } = require('./wolf_head.js');

module.exports = function bits(far) {
  const o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], idx: [] }, byte = (v) => Math.round(clamp(v, 0, 1) * 255);
  /* coat: t along a horn (1 its point), or for an eye and the tongue where on it. */
  const vert = (p, n, bone, kind, ...c) => { o.pos.push(...p); o.nor.push(...n); o.bone.push(bone, 0, 0, kind); o.wt.push(255, 0, 0, 255); o.coat.push(byte(c[0] || 0), byte(c[1] || 0), byte(c[2] || 0), byte(c[3] || 0)); o.flow.push(0, 0, 0, 0); return o.pos.length / 3 - 1; };
  const skinRows = (rows, flip) => { for (let i = 0; i + 1 < rows.length; i++) for (let s = 0, n = rows[i].length; s < n; s++) { const a0 = rows[i][s], a1 = rows[i][(s + 1) % n], b0 = rows[i + 1][s], b1 = rows[i + 1][(s + 1) % n]; if (flip) o.idx.push(a0, b0, a1, a1, b0, b1); else o.idx.push(a0, a1, b0, b0, a1, b1); } };

  for (const c of horns().concat(teeth())) {
    const claw = c.mat === 5, R = far ? (claw ? 3 : 2) : claw ? 10 : c.fang ? 10 : 5, Sn = far ? (claw ? 5 : 3) : claw || c.fang ? 10 : 7;
    const from = o.pos.length / 3, rows = [];
    const at = (t) => add(add(mul(c.root, (1 - t) * (1 - t)), mul(c.mid, 2 * t * (1 - t))), mul(c.tip, t * t));
    let side = cross(sub(c.tip, c.root), sub(c.mid, c.root)); side = Math.hypot(...side) < 1e-7 ? [1, 0, 0] : norm(side); // square to the plane the horn curves in
    if (!claw) side = norm([side[0] < 0 ? -side[0] : side[0], 0, 0]); // a tooth is thin from the lip to the tongue
    for (let i = 0; i <= R; i++) {
      const u = i / R, p = at(u), t = norm(sub(at(Math.min(u + 0.04, 1)), at(Math.max(u - 0.04, 0))));
      const x = norm(sub(side, mul(t, dot(side, t)))), z = cross(x, t), rad = c.r * Math.pow(1 - u, claw ? 0.72 : c.fang ? 0.62 : 0.70) + 0.0003, row = [];
      for (let s = 0; s < Sn; s++) {
        const g = (s / Sn) * Math.PI * 2, cg = Math.cos(g), sg = Math.sin(g);
        row.push(vert(add(p, add(mul(x, cg * rad * c.flat), mul(z, sg * rad))), norm(add(mul(x, cg / c.flat), mul(z, sg))), c.bone, c.mat, u));
      }
      rows.push(row);
    }
    skinRows(rows, false);
    // a finger's claw can draw in toward its root (wolf.js, standing up)
    if (c.draws) for (let v = from; v < o.pos.length / 3; v++) for (let k = 0; k < 3; k++) o.flow[v * 4 + k] = c.root[k] - o.pos[v * 3 + k];
  }

  /* An eye, in rings round the way it looks, so that iris and pupil have true edges: t is the angle from there as a
   * share of a half turn; the other two where round it, outward and up. */
  for (const e of [-1, 1]) {
    const { at, r, look } = eyeOf(e), out = norm(sub([e, 0, 0], mul(look, look[0] * e))), up = mul(cross(look, out), 1), upY = up[1] > 0 ? up : mul(up, -1), Sn = far ? 8 : 20, rows = [];
    for (const a of far ? [0.02, 0.7, 1.4] : [0.01, 0.12, 0.22, 0.34, 0.5, 0.66, 0.85, 1.1, 1.45]) {
      const row = [];
      for (let s = 0; s < Sn; s++) { const g = (s / Sn) * Math.PI * 2, x = Math.sin(a) * Math.cos(g), y = Math.sin(a) * Math.sin(g), n = add(add(mul(look, Math.cos(a)), mul(out, x)), mul(upY, y)); row.push(vert(add(at, mul(n, r)), n, B.head, 6, a / Math.PI, x * 0.5 + 0.5, y * 0.5 + 0.5)); }
      rows.push(row);
    }
    const n = cross(sub(at, at), look); void n;
    // which way round: the ring turns from outward to up; seen from before that is one way on the right eye, the other on the left
    skinRows(rows, dot(cross(out, upY), look) > 0);
  }

  /* The tongue: broad, thin, a groove down its middle, its tip behind the lower teeth. [f, u, half width, half thickness] */
  const T = [[0.010, -0.046, 0.024, 0.012], [0.040, -0.026, 0.0285, 0.0120], [0.075, -0.0185, 0.0280, 0.0100], [0.110, -0.0205, 0.0235, 0.0080], [0.142, -0.0235, 0.0195, 0.0066], [0.168, -0.0245, 0.0165, 0.0054], [0.184, -0.0265, 0.0110, 0.0040], [0.190, -0.0285, 0.0030, 0.0015]];
  const many = far ? 4 : 18, Sn = far ? 5 : 14, line = [], rows = [];
  for (let i = 0; i <= many; i++) { const x = (i / many) * (T.length - 1), k = Math.min(Math.floor(x), T.length - 2), u = x - k, a = T[Math.max(0, k - 1)], b = T[k], c = T[k + 1], d = T[Math.min(T.length - 1, k + 2)]; line.push([0, 1, 2, 3].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u))); }
  const point = (i, g) => { const [f, u, w, th] = line[clamp(i, 0, many)], x = Math.cos(g), y = Math.sin(g), top = y > 0 ? 1 : 0; return j(x * w, u + y * th - top * y * 0.55 * th * Math.exp(-((x / 0.20) ** 2)) + 0.0022 * x * x * (1 - i / many), f); };
  for (let i = 0; i <= many; i++) {
    const row = [];
    for (let s = 0; s < Sn; s++) { const g = (s / Sn) * Math.PI * 2, du = sub(point(i, g + 0.08), point(i, g - 0.08)), dv = sub(point(i + 1, g), point(i - 1, g)); let n = norm(cross(dv, du)); const c = j(0, line[i][1], line[i][0]); if (dot(n, sub(point(i, g), c)) < 0) n = mul(n, -1); row.push(vert(point(i, g), n, B.jaw, 7, i / many, Math.cos(g) * 0.5 + 0.5, Math.sin(g) * 0.5 + 0.5)); }
    rows.push(row);
  }
  skinRows(rows, false);
  return o;
};
void F;
