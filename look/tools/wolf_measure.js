/* The wolf by the tape: his outline upright from the front and from the side, without fur or cloth, beside the
 * same measures read by eye, with a grid, off the owner's character sheet. All are parts of his height.
 *   node look/tools/wolf_measure.js [--mesh <draft.js>]
 * Exit code 1 if a measure is further off than a tenth. */
'use strict';
const { load, skin } = require('./wolf_clay.js');

const args = process.argv.slice(2), mi = args.indexOf('--mesh');
const { wolf, play } = load(mi >= 0 ? args[mi + 1] : null);
wolf.place(0, 0, 0); play(2.5, { upright: true });
const inside = wolf.inside(); for (const l of wolf.state.limbs.slice(2)) l.at = [l.side * 0.235, 0, -0.05]; // feet side by side: it is the form that is measured, not how wide he stands
inside.square();
const names = inside.rig.bones.map((b) => b.name), parts = [inside.near, inside.head], from = inside.near.pos.length / 3; // body and head are two meshes
const P = Float32Array.from(parts.flatMap((m) => [...skin(m, inside).P])), bone = Uint8Array.from(parts.flatMap((m) => [...m.bone])), idx = [...inside.near.idx, ...[...inside.head.idx].map((i) => i + from)];
const limbOf = Array.from({ length: P.length / 3 }, (_, i) => { const n = names[bone[i * 4]]; return /^(upper|fore|hand|finger)/.test(n) ? 'arm' : /^(shin|foot|toe)/.test(n) ? 'shin' : /^thigh/.test(n) ? 'thigh' : /^(head|jaw|ear)/.test(n) ? 'head' : 'trunk'; });

// ---- Outlines ---------------------------------------------------------------------------------------
const MM = 2, W = 1600, H = 1150; // a grid of 2 mm: across -1.6 .. 1.6 m, up 0 .. 2.3 m
/* The filled outline of the triangles that `keep` lets through, seen along an axis; across: 0 x, 2 z. */
function outline(across, keep) {
  const m = new Uint8Array(W * H), X = (i) => (P[i * 3 + across] * (across === 2 ? -1 : 1) * 1000) / MM + W / 2, Y = (i) => (P[i * 3 + 1] * 1000) / MM;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]; if (!keep(limbOf[a], a)) continue;
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) {
      const px = x + 0.5, py = y + 0.5, wa = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, wb = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area;
      if (wa >= -0.05 && wb >= -0.05 && 1 - wa - wb >= -0.05) m[y * W + x] = 1;
    }
  }
  /* the filled stretches of the row at height u (m), as [from, to] in metres */
  return (u) => { const y = Math.round((u * 1000) / MM), out = []; let from = -1; for (let x = 0; x <= W; x++) { const on = x < W && m[y * W + x]; if (on && from < 0) from = x; if (!on && from >= 0) { out.push([((from - W / 2) * MM) / 1000, ((x - W / 2) * MM) / 1000]); from = -1; } } return out; };
}
const all = () => true, noArms = (k) => k !== 'arm', notHead = (k) => k !== 'arm' && k !== 'head';
const front = outline(0, all), frontBody = outline(0, noArms), side = outline(2, noArms), sideBody = outline(2, notHead), oneLeg = outline(2, (k, i) => k !== 'arm' && k !== 'head' && !((k === 'thigh' || k === 'shin') && P[i * 3] < 0)), headOnly = outline(0, (k) => k === 'head'), headSide = outline(2, (k) => k === 'head');
const span = (r) => (r.length ? r[r.length - 1][1] - r[0][0] : 0), middle = (r) => { const s = r.find(([a, b]) => a <= 0 && b >= 0); return s ? s[1] - s[0] : 0; }, right = (r) => { const s = r[r.length - 1]; return s ? s[1] - s[0] : 0; };
const rows = (a, b) => { const o = []; for (let u = a; u <= b; u += 0.004) o.push(u); return o; };
const most = (f, a, b) => rows(a, b).reduce((m, u) => { const v = f(u); return v > m[0] ? [v, u] : m; }, [-1, 0]), least = (f, a, b) => rows(a, b).reduce((m, u) => { const v = f(u); return v > 0 && v < m[0] ? [v, u] : m; }, [9, 0]);

const at = (name, end) => { const b = inside.rig.bones[inside.rig.index[name]]; return skin({ pos: end === 'tail' ? b.tail : b.head, nor: [0, 1, 0], bone: [inside.rig.index[name], 0, 0, 0], wt: [255, 0, 0, 0] }, inside).P; };
const top = rows(1.5, 2.25).filter((u) => span(front(u)) > 0).pop(), crown = rows(1.5, 2.25).filter((u) => headSide(u).length && (headOnly(u).some(([a, b]) => a < 0 && b > 0))).pop();
const T = 2.0; // his height: to the crest of the mane, which stands on the crown
const hipU = at('thighR')[1], kneeU = at('shinR')[1], hockU = at('footR')[1], shU = at('upperR')[1], neckU = at('neck')[1], elbowU = at('foreR')[1], wristU = at('handR')[1];
const crotch = rows(0.5, 1.3).find((u) => middle(frontBody(u)) > 0);
const chin = (() => { const j = inside.rig.index.jaw; let lo = 9; for (let i = 0; i < limbOf.length; i++) if (bone[i * 4] === j) lo = Math.min(lo, P[i * 3 + 1]); return lo; })();
const waist = least((u) => middle(frontBody(u)), hipU + 0.06, shU - 0.15), hips = most((u) => span(frontBody(u)), crotch + 0.01, waist[1] - 0.02);
const thighU = (hipU + kneeU) / 2, calf = most((u) => right(frontBody(u)), hockU + 0.08, kneeU - 0.02), ankle = least((u) => right(frontBody(u)), hockU - 0.02, calf[1]);
/* how far the rump stands out behind the back line of the thigh: a plumb line down from it to under the seat */
const back = (f, u) => { const r = f(u); return r.length ? r[0][0] : 9; }, rump = Math.min(...rows(crotch - 0.02, hipU + 0.10).map((u) => back(sideBody, u))), thighBack = Math.min(...rows(kneeU + 0.12, crotch - 0.10).map((u) => back(oneLeg, u)));
const headDeep = Math.max(...rows(chin, crown).map((u) => span(headSide(u))));
const lower = back(sideBody, waist[1] + 0.06);
/* How thick a limb is across its own line at t (0 its joint, 1 the next), as it shows from the front. */
const thick = (name, t, to) => {
  const a = at(name), b = at(name, 'tail'), d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), u = [d[0] / l, d[1] / l]; let lo = 9, hi = -9;
  for (let i = 0; i < limbOf.length; i++) { if (limbOf[i] !== to) continue; const x = P[i * 3] - a[0], y = P[i * 3 + 1] - a[1]; if (Math.abs((x * u[0] + y * u[1]) / l - t) > 0.03 || x * a[0] < -9) continue; const q = -x * u[1] + y * u[0]; if (Math.abs(q) > 0.2) continue; lo = Math.min(lo, q); hi = Math.max(hi, q); }
  return hi - lo;
};
const neckWide = (() => { const a = at('neck'), b = at('neck', 'tail'), d = [0, 1, 2].map((k) => b[k] - a[k]), l2 = d.reduce((s, v) => s + v * v, 0); let lo = 9, hi = -9; for (let i = 0; i < limbOf.length; i++) { if (limbOf[i] === 'arm' || names[bone[i * 4]].startsWith('clav')) continue; const t = [0, 1, 2].reduce((s, k) => s + (P[i * 3 + k] - a[k]) * d[k], 0) / l2; if (Math.abs(t - 0.6) < 0.04) { lo = Math.min(lo, P[i * 3]); hi = Math.max(hi, P[i * 3]); } } return hi - lo; })(); // from side to side, wherever he sways

/* name, his, the sheet's: the right figure of the two large ones (half turned, so its widths are a little small)
 * and the small front and side views (hunched, so the head hangs before the chest). Both are read with fur and
 * cloth on, by eye, to about 0.01; null: hidden there. aim: what he is held to, without fur. */
const TABLE = [
  ['head, crown to chin', crown - chin, 0.105, 0.166, 0.120],
  ['head, back to nose', headDeep, 0.149, null, 0.175], // half turned on the sheet, so longer than it reads there
  ['neck, across its middle', neckWide, 0.108, null, 0.112],
  ['shoulders over the deltoids', most((u) => span(front(u)), shU - 0.12, shU + 0.06)[0], 0.363, 0.413, 0.413],
  ['upper arm, half way', thick('upperR', 0.5, 'arm'), 0.108, 0.092, 0.105],
  ['forearm, at its thickest', Math.max(...[0.15, 0.2, 0.25, 0.3, 0.35].map((t) => thick('foreR', t, 'arm'))), 0.097, 0.100, 0.094],
  ['above the wrist', thick('foreR', 0.9, 'arm'), 0.065, 0.069, 0.055],
  ['chest under the armpit', middle(frontBody(shU - 0.20)), 0.223, 0.264, 0.270],
  ['waist', waist[0], 0.190, 0.222, 0.210],
  ['hips', hips[0], 0.227, 0.253, 0.205],
  ['one thigh, half way', right(frontBody(thighU)), 0.104, 0.117, 0.104],
  ['one knee', right(frontBody(kneeU)), 0.097, 0.094, 0.080],
  ['calf', calf[0], 0.119, 0.118, 0.088],
  ['above the hock', ankle[0], 0.065, 0.054, 0.050],
  ['chest from front to back', span(sideBody(shU - 0.14)), null, 0.190, 0.170],
  ['waist from front to back', span(sideBody(waist[1])), null, 0.160, 0.125],
  ['height of the shoulder', shU, 0.802, 0.797, 0.790],
  ['height of the elbow', elbowU, 0.637, 0.613, 0.610],
  ['height of the wrist', wristU, 0.500, 0.468, 0.450],
  ['height of the waist', waist[1], 0.619, 0.583, 0.600],
  ['height of the crotch', crotch, null, 0.441, 0.480],
  ['height of the knee', kneeU, 0.327, 0.299, 0.325],
  ['height of the heel', hockU, 0.115, 0.120, 0.122],
];
module.exports = { TABLE };
const f = (v) => (v === null ? '  -  ' : v.toFixed(3));
let bad = 0;
console.log('part of his height'.padEnd(30), ' his    t_body t_sides  aim    off');
for (const [n, his, a, b, aim] of TABLE) { const v = his / T, off = v / aim - 1, out = Math.abs(off) > 0.1; if (out) bad++; console.log(n.padEnd(30), f(v), f(a), ' ' + f(b), ' ' + f(aim), ((off * 100).toFixed(0) + '%').padStart(5), out ? '  <-- further than a tenth' : ''); }
const over = (n, v, lim) => { const out = v > lim; if (out) bad++; console.log(n.padEnd(46), f(v), 'at most', f(lim), out ? '  <-- NO' : ''); };
over('hips, no wider than', hips[0] / T, 0.21); over('rump behind the back line of the thigh', Math.max(0, thighBack - rump) / T, 0.03); over('crotch under the hip joint', (hipU - crotch) / T, 0.072);
console.log('shoulders to waist', (most((u) => span(front(u)), shU - 0.12, shU + 0.06)[0] / waist[0]).toFixed(2), '| crown at', crown.toFixed(2), 'm, tips of the ears at', top.toFixed(2), 'm | small of the back', ((lower - rump) * 1000).toFixed(0), 'mm in front of the rump');
process.exitCode = bad ? 1 : 0;
