/* What the wolf's body looks like in play, measured on the hide and the rags themselves: his ears over his back, his hands on the ground, his jaws, his rags. Where his bones are is in tests/hero.test.js. */
const test = require('node:test'), assert = require('node:assert'), { WW, F, RIG, play, blows, fours, REAL } = require('./bodies_film.js'), { flesh } = require('./bodies_pic.js'), { hypot, max, min, sin, cos, floor, atan2, PI } = Math;
const BODY = flesh(F), K = BODY.K, J = K.J, U = WW.body.UNITS, NEAR = BODY.data.near, at3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const PACES = { standing: {}, walking: { x: 0.5, y: 0 }, trotting: { x: 1, y: 0 }, running: { x: 1, y: 0, run: true } };

/* Where a corner of his hide is now, by the mean of the places its bones carry it to. */
function skin(i) { const o = [0, 0, 0], p = at3(NEAR.pos, i); for (let k = 0; k < 3; k++) { const w = NEAR.wt[i * 4 + k] / 255; if (w) K.carry(NEAR.bone[i * 4 + k], p).forEach((v, j) => { o[j] += v * w; }); } return o; }
const partOf = (re, every = 1) => { const l = []; for (let i = 0; i < NEAR.n; i += every) if (re.test(K.bones[NEAR.bone[i * 4]].name)) l.push(i); return l; };

for (const k in PACES) test('whoever plays him sees his ears over his back, on all fours ' + k, () => {
  const C = WW.CONFIG.camera, back = partOf(/chest|clav|spine|neck|upper/, 3); let n = 0, least = 99, sum = 0;
  play({ secs: 4, inp: () => PACES[k], after: fours() }, (t, p) => {
    if (t < 2) return; const a = p.heading, far = C.wolf * cos(C.pitch), eye = [p.x - cos(a) * far, p.z + C.wolfHeight * 0.8 + C.wolf * sin(C.pitch), p.y - sin(a) * far], up = (q) => ((q[1] - eye[1]) / hypot(q[0] - eye[0], q[2] - eye[2])) * C.wolf;
    const top = max(...back.map((i) => up(skin(i)))), ear = min(...['L', 'R'].map((s) => up(K.carry('ear' + s, J['earTip' + s])) - top)); least = min(least, ear); sum += ear; n++;
  }); assert.ok(n > 60 && least > 0 && sum / n > 1, `the lower ear stands ${(sum / n).toFixed(1)} over his back, at the least ${least.toFixed(1)}`);
});

for (const k in PACES) test('a hand he stands on is on the ground and not over it, ' + k, () => {
  const hands = ['L', 'R'].map((s) => partOf(new RegExp('^(hand|finger)' + s + '$'))); let n = 0, high = -99, deep = 99;
  play({ secs: 3, inp: () => PACES[k], after: fours() }, (t, p) => { if (t < 1.5) return; hands.forEach((l, i) => { const f = RIG.feet[i + 2]; if (!f.on || f.free) return; let y = 1e9; for (const v of l) y = min(y, skin(v)[1]); y -= p.z; n++; high = max(high, y); deep = min(deep, y); }); });
  assert.ok(n > 40 && high < -1 && deep > -3.4, `its lowest point from ${deep.toFixed(2)} to ${high.toFixed(2)}`); // the tips of his claws go in between the stones
});

test('his jaws open for a bite and shut again', () => {
  const tooth = J.head.map((v, i) => v + [0, -0.02, -0.2][i]); let most = 0, least = 99; play(blows(['bite'], {}), () => { const v = gap(K.carry('head', tooth), K.carry('jaw', tooth)); most = max(most, v); least = min(least, v); }); assert.ok(most - least > 3 && least < 0.6, `from ${least.toFixed(1)} to ${most.toFixed(1)} units off where they were sculpted`);
});

// ---- His rags: each has two rails of SN points, the first at his belt ---------------------------------------
const CL = BODY.data.cloth, RAILS = CL.strips.length * 2, SN = CL.p.length / 3 / RAILS;
/* up: how far the end of the highest stands over where it hangs from, units. down: how much of their length they hang down, on the average. */
const hangs = () => { let up = -99, down = 0, all = 0; for (let k = 0; k < RAILS; k++) { const d = CL.p[k * SN * 3 + 1] - CL.p[(k * SN + SN - 1) * 3 + 1]; up = max(up, -d * U); down += d; all += CL.strips[k >> 1].seg * (SN - 1); } return { up, down: down / all }; };
for (const k of ['wall', 'leap', 'hang', 'fence']) test('his rags do not stand up while he pulls himself over an edge, nor when he is up: ' + k, () => {
  let n = 0, up = -99, down = 9, since = 9; play(REAL[k](), (t, p) => { since = p.state === 'pull' ? 0 : since + 1 / 60; if (p.form !== 'wolf' || since > 0.5) return; const h = hangs(); if (!since) { n++; down = min(down, h.down); } up = max(up, h.up); }); assert.ok(n > 10, 'he pulls himself up: ' + n); assert.ok(up < 5 && down > 0.6, `the highest end ${up.toFixed(1)} units over his belt, on the average ${(down * 100).toFixed(0)} hundredths hang down`);
});

/* How deep a point (metres from his hips) lies in a bone's flesh. Of the four measures about it the least, so that only what is surely inside counts. */
function inside(h, x0, y0, z0) {
  const b = h.b, F0 = K.from, v = [x0 - (b.at[0] - F0[0]) / U, y0 - (b.at[1] - F0[1]) / U, z0 - (b.at[2] - F0[2]) / U], m = h.m, on = (i) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2], y = on(3); if (y < h.lo || y > h.hi) return 0;
  const x = on(0), z = on(6), HA = 20, HL = h.R.length / HA, a = floor(((atan2(x, z) / (2 * PI) + 1) % 1) * HA), row = min(HL - 2, floor(((y - h.lo) / (h.hi - h.lo)) * (HL - 1))); let r = 9; for (const i of [a, (a + 1) % HA]) for (const j of [row, row + 1]) r = min(r, h.R[j * HA + i]); return max(0, r - hypot(x, z));
}
for (const k of ['trotting', 'running']) test('his rags go round his legs and not through them, ' + k, () => {
  const legs = CL.hulls.filter((h) => /^thigh|^shin/.test(h.b.name)); let deep = 0, n = 0; play({ secs: 3, inp: () => PACES[k], after: fours() }, (t) => { if (t < 1) return; for (let i = 0; i < CL.p.length; i += 3) if ((i / 3) % SN > 1) for (const h of legs) { deep = max(deep, inside(h, CL.p[i], CL.p[i + 1], CL.p[i + 2])); n++; } }); assert.ok(legs.length === 4 && n > 1e4 && deep < 0.012, `a point ${(deep * 100).toFixed(1)} cm under his skin`);
});
