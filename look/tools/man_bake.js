/* Works out the man for the page: his pieces are modelled finely (about three million triangles: man_head, man_hand,
 * man_cloth), what nobody can see is taken away, the rest is thinned to about fifty thousand, laid flat, and for every
 * texel the fine form's normal, its shade and its colour are written down (man_paint). Writes look/js/man_mesh.js.
 *   node look/tools/man_bake.js [--keep folder] [--from piece,piece] [--quick] [--threads 4]
 * keep: the finished pieces are kept there and used again, except those named with --from ("all": every one).
 * quick: small pictures, for trying things. Needs ffmpeg for the WebP pictures. No dependencies. */
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), { execFileSync } = require('child_process');
const S = require('./man_shape.js'), { add, sub, mul, dot, norm, cross, clamp, smooth, lerp, normals, rings } = S, N = require('./man_net.js');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, QUICK = process.argv.includes('--quick'), KEEP = arg('keep', null), FROM = (arg('from', '') || '').split(','), THREADS = Math.min(4, +arg('threads', 4));
const MAP = QUICK ? 1024 : 2048;
/* Every piece: how it is made, triangles in the middle net (for shade) and in the last one, texels per metre as a share. */
const PIECES = {
  head: { mid: 60000, last: 15000, fine: 2.3 }, handR: { mid: 24000, last: 5600, fine: 1.75 }, handL: { mid: 24000, last: 5600, fine: 1.75 },
  shirt: { mid: 50000, last: 7000, fine: 0.92 }, sleeves: { mid: 24000, last: 3000, fine: 0.92 }, collar: { mid: 14000, last: 2000, fine: 1.1 }, vest: { mid: 50000, last: 7600, fine: 1.0 },
  trousers: { mid: 46000, last: 8600, fine: 0.84 }, turnups: { mid: 24000, last: 2600, fine: 0.84 }, boots: { mid: 46000, last: 7600, fine: 0.95 },
  belt: { mid: 20000, last: 3000, fine: 1.15 }, pouch: { mid: 14000, last: 1900, fine: 1.1 }, pegs: { mid: 12000, last: 2300, fine: 1.2 },
};
const JOBS = [['shirt', 'boots'], ['trousers', 'collar', 'belt', 'turnups'], ['vest', 'pegs', 'pouch'], ['head', 'handR', 'handL', 'sleeves']];
const share = (a, T) => { const s = new T(new SharedArrayBuffer(a.length * T.BYTES_PER_ELEMENT)); s.set(a); return s; };

// ---- A piece ------------------------------------------------------------------------------------------
function dear(name) {
  const H = require('./man_head.js'), near = (q, c, r) => smooth(1.4, 0.8, Math.hypot((Math.abs(q[0]) - c[0]) / r[0], (q[1] - c[1]) / r[1], (q[2] - c[2]) / r[2]));
  if (name === 'head') return (x, y, z) => { const q = H.into(x, y, z); return 1 + 14 * near(q, [31, 0, 84], [19, 11, 14]) + 5 * near(q, [6, -44, 106], [18, 14, 16]) + 5 * near(q, [10, -74, 98], [24, 10, 14]) + 1.5 * near(q, [78, -14, -6], [18, 34, 26]) + 2 * smooth(40, 70, q[2]); };
  if (name.startsWith('hand')) { const G = require('./man_hand.js'); return (x, y, z) => { const q = G.into(Math.abs(x), y, z); return 0.6 + 2.4 * smooth(20, 90, q[0]); }; }
  if (name === 'vest') return (x, y, z) => (z < 0 ? 1.6 : 1); return () => 1;
}
function make(name, vest) {
  const K = require('./man_cloth.js'); let list;
  if (name === 'head') list = [require('./man_head.js').mesh(QUICK ? 0.0016 : 0.0011, 1.29)];
  else if (name === 'handR' || name === 'handL') { const m = S.net(require('./man_hand.js').form(), 0.0011); if (name === 'handL') { for (let i = 0; i < m.P.length; i += 3) m.P[i] *= -1; for (let i = 0; i < m.F.length; i += 3) { const a = m.F[i]; m.F[i] = m.F[i + 1]; m.F[i + 1] = a; } } list = [m]; }
  else if (name === 'boots') list = [S.net(K.boots(), 0.0017)];
  else list = [].concat(name === 'pegs' ? K.pegs(vest) : K[name]());
  return list.map((m) => ({ name: m.name || name, P: m.P, F: m.F, R: m.R || m.P }));
}
function pieceOf(group, m, total) {
  const n = m.P.length / 3, Nn = normals(m.P, m.F), R = rings(n, m.F); let Q = m.P; // how far it stands out over its surroundings
  for (let q = 0; q < 14; q++) { const T = new Float64Array(Q.length); for (let i = 0; i < n; i++) { const r = R[i]; for (let c = 0; c < 3; c++) { let s = 0; for (let j = 0; j < r.length; j++) s += Q[r[j] * 3 + c]; T[i * 3 + c] = r.length ? lerp(Q[i * 3 + c], s / r.length, 0.6) : Q[i * 3 + c]; } } Q = T; }
  const O = new Float32Array(n); for (let i = 0; i < n; i++) O[i] = clamp(((m.P[i * 3] - Q[i * 3]) * Nn[i * 3] + (m.P[i * 3 + 1] - Q[i * 3 + 1]) * Nn[i * 3 + 1] + (m.P[i * 3 + 2] - Q[i * 3 + 2]) * Nn[i * 3 + 2]) / 0.0009, -1, 1);
  const mid = N.thin(m, Math.min(m.F.length / 3, (PIECES[group].mid * m.F.length) / total), dear(group));
  return { group, name: m.name, P: share(m.P, Float32Array), F: share(m.F, Int32Array), R: share(m.R, Float32Array), N: share(Nn, Float32Array), O: share(O, Float32Array), mid: { P: share(mid.P, Float32Array), F: share(mid.F, Int32Array) } };
}
const store = (name) => path.join(KEEP, name + (QUICK && name === 'head' ? '-quick' : '') + '.bin');
function kept(name) { if (!KEEP || !fs.existsSync(store(name)) || FROM.includes(name) || FROM.includes('all')) return null; const b = fs.readFileSync(store(name)), n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n)); let at = 4 + n; const take = (T, k) => { const a = new T(new SharedArrayBuffer(k * 4)); Buffer.from(a.buffer).set(b.subarray(at, at + k * 4)); at += k * 4; return a; }; return head.map((h) => ({ group: h.group, name: h.name, P: take(Float32Array, h.n[0]), F: take(Int32Array, h.n[1]), R: take(Float32Array, h.n[2]), N: take(Float32Array, h.n[3]), O: take(Float32Array, h.n[4]), mid: { P: take(Float32Array, h.n[5]), F: take(Int32Array, h.n[6]) } })); }
function keep(name, list) { if (!KEEP) return; const h = Buffer.from(JSON.stringify(list.map((m) => ({ group: m.group, name: m.name, n: [m.P, m.F, m.R, m.N, m.O, m.mid.P, m.mid.F].map((a) => a.length) })))), l = Buffer.alloc(4); l.writeUInt32LE(h.length); fs.writeFileSync(store(name), Buffer.concat([l, h, ...list.flatMap((m) => [m.P, m.F, m.R, m.N, m.O, m.mid.P, m.mid.F].map((a) => Buffer.from(new Uint8Array(a.buffer))))])); }
function jobMake(names) { let vest = null; for (const n of names) { const t = Date.now(); let list = kept(n); if (!list) { if (n === 'pegs' && !vest) vest = make('vest')[0]; const raw = make(n, vest); if (n === 'vest') vest = raw[0]; const total = raw.reduce((s, m) => s + m.F.length, 0) / 1; list = raw.map((m) => pieceOf(n, m, total)); keep(n, list); } else if (n === 'vest') vest = { P: list[0].P, F: list[0].F }; parentPort.postMessage({ n, list, ms: Date.now() - t }); } }

// ---- What is hidden, and the last net -------------------------------------------------------------------
const DIRS = (n) => { const o = []; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.399963; const r = Math.sqrt(u); o.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); } return o; }; // thick round the middle, as light counts
const frame = (n) => { const s = n[2] >= 0 ? 1 : -1, a = -1 / (s + n[2]), b = n[0] * n[1] * a; return [[1 + s * n[0] * n[0] * a, s * b, -s * n[0]], [b, s + n[1] * n[1] * a, -n[1]]]; };
function jobThin({ list, all }) {
  const T = N.tree(all.P, all.F), D = DIRS(40);
  for (const m of list) {
    const { P, F } = m.mid, n = P.length / 3, Nn = normals(P, F), seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const v = [Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]], [t, b] = frame(v), o = [0, 1, 2].map((c) => P[i * 3 + c] + v[c] * 0.0012); for (const d of D) if (T.cast(o[0], o[1], o[2], t[0] * d[0] + b[0] * d[1] + v[0] * d[2], t[1] * d[0] + b[1] * d[1] + v[1] * d[2], t[2] * d[0] + b[2] * d[1] + v[2] * d[2], 0.6, true) === Infinity) { seen[i] = 1; break; } }
    const R = rings(n, F), own = seen.slice(); for (let q = 0; q < (m.group === 'head' ? 2 : 3); q++) { const s = seen.slice(); for (let i = 0; i < n; i++) if (!s[i]) for (const j of R[i]) if (s[j]) { seen[i] = 1; break; } }
    if (m.group === 'head' || m.group.startsWith('hand')) { // skin that lies under cloth goes a little deeper, or it comes through when he moves
      let deep = Float32Array.from(own, (v) => (v ? 0 : 1)); for (let q = 0; q < 3; q++) deep = deep.map((v, i) => { if (own[i]) return 0; let s = 0; for (const j of R[i]) s += deep[j]; return s / R[i].length; });
      for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (deep[i] && (m.group !== 'head' || y < 1.545)) for (let c = 0; c < 3; c++) P[i * 3 + c] -= Nn[i * 3 + c] * 0.007 * deep[i]; }
      if (m.group === 'head') { const K = require('./man_cloth.js'); for (let i = 0; i < n; i++) { const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (y > 1.56) continue; const k = smooth(0.004, 0.022, K.shirtSide(x, y, z)); for (let c = 0; c < 3; c++) P[i * 3 + c] -= Nn[i * 3 + c] * 0.010 * k; } } // and under the shirt deeper still, away from its opening
      if (m.group.startsWith('hand')) { const G = require('./man_hand.js'); for (let i = 0; i < n; i++) { const k = smooth(-197, -209, G.into(Math.abs(P[i * 3]), P[i * 3 + 1], P[i * 3 + 2])[0]); if (k > 0) for (let c = 0; c < 3; c++) P[i * 3 + c] -= Nn[i * 3 + c] * 0.007 * k; } } // the arm under the rolled sleeve
    }
    const c = S.sift({ P, F }, (x, y, z, t) => seen[F[t]] || seen[F[t + 1]] || seen[F[t + 2]]); m.kept = c.F.length / F.length;
    const last = N.thin(c, Math.max(24, Math.round((PIECES[m.group].last * m.mid.F.length) / m.total)), dear(m.group)); parentPort.postMessage({ i: m.i, P: last.P, F: last.F, kept: m.kept });
  }
}

// ---- Texels --------------------------------------------------------------------------------------------
function jobPaint(d) {
  const paint = require('./man_paint.js'), T = N.tree(d.all.P, d.all.F), D = DIRS(QUICK ? 16 : 30), trees = {}, E4 = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], q = (v) => Math.round(clamp(v, 0, 1) * 255), half = MAP / 2; let miss = 0, done = 0;
  for (let t = d.index; t < d.F.length / 3; t += d.of) {
    const [a, b, c] = [d.F[t * 3], d.F[t * 3 + 1], d.F[t * 3 + 2]], m = d.list[d.piece[t]], name = m.name, small = m.group === 'pegs' || name === 'iron' || name === 'peg' || name === 'strap', hand = m.group.startsWith('hand') ? require('./man_hand.js') : null, E = m.group === 'head' || m.group.startsWith('hand') ? 0.00035 : 0.0006;
    let reach = small ? 0.0022 : m.group === 'head' ? 0.0040 : 0.0065; const tr =trees[d.piece[t]] || (trees[d.piece[t]] = N.tree(m.P, m.F)), ua = d.uv[a * 2], va = d.uv[a * 2 + 1], ub = d.uv[b * 2], vb = d.uv[b * 2 + 1], uc = d.uv[c * 2], vc = d.uv[c * 2 + 1], det = (vb - vc) * (ua - uc) + (uc - ub) * (va - vc); if (Math.abs(det) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ua, ub, uc) - 2)), x1 = Math.min(MAP - 1, Math.ceil(Math.max(ua, ub, uc) + 1)), y0 = Math.max(0, Math.floor(Math.min(va, vb, vc) - 2)), y1 = Math.min(MAP - 1, Math.ceil(Math.max(va, vb, vc) + 1)), far = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - ax - dx * k, py - ay - dy * k); };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5; let wa = ((vb - vc) * (px - uc) + (uc - ub) * (py - vc)) / det, wb = ((vc - va) * (px - uc) + (ua - uc) * (py - vc)) / det, wc = 1 - wa - wb; const inside = wa >= 0 && wb >= 0 && wc >= 0, i = y * MAP + x;
      if (d.cover[i] === 2 || (!inside && (d.cover[i] || Math.min(far(px, py, ua, va, ub, vb), far(px, py, ub, vb, uc, vc), far(px, py, uc, vc, ua, va)) > 1.3))) continue;
      if (!inside) { wa = Math.max(0, wa); wb = Math.max(0, wb); wc = Math.max(0, wc); const s = wa + wb + wc; wa /= s; wb /= s; wc /= s; } d.cover[i] = inside ? 2 : 1;
      const on = (A, k) => wa * A[a * 3 + k] + wb * A[b * 3 + k] + wc * A[c * 3 + k], p = [on(d.P, 0), on(d.P, 1), on(d.P, 2)], n = norm([on(d.N, 0), on(d.N, 1), on(d.N, 2)]);
      if (hand) reach = 0.0040 - 0.0024 * smooth(30, 75, hand.into(Math.abs(p[0]), p[1], p[2])[0]); // less than half of what lies between two fingers
      let s = tr.cast(p[0] + n[0] * reach, p[1] + n[1] * reach, p[2] + n[2] * reach, -n[0], -n[1], -n[2], reach * 2.2, false, 1), g = n, r = p, out = 0, w = p; const h = tr.hit;
      if (s < Infinity) { const f = h.t * 3, k = 1 - h.u - h.v, A = m.F[f], B = m.F[f + 1], C = m.F[f + 2], get = (X, c_) => X[A * 3 + c_] * k + X[B * 3 + c_] * h.u + X[C * 3 + c_] * h.v; w = [get(m.P, 0), get(m.P, 1), get(m.P, 2)]; r = [get(m.R, 0), get(m.R, 1), get(m.R, 2)]; g = norm([get(m.N, 0), get(m.N, 1), get(m.N, 2)]); out = m.O[A] * k + m.O[B] * h.u + m.O[C] * h.v; if (dot(g, n) < -0.1) { g = n; if (m.group.startsWith('hand')) { w = r = p; } } } else miss++;
      let gx = 0, gy = 0, gz = 0; for (const e of E4) { const o = [e[0] * E, e[1] * E, e[2] * E], v = paint.height(name, add(r, o), add(w, o)); gx += e[0] * v; gy += e[1] * v; gz += e[2] * v; } gx /= 4 * E; gy /= 4 * E; gz /= 4 * E; const al = gx * g[0] + gy * g[1] + gz * g[2]; const f = norm([g[0] - (gx - al * g[0]), g[1] - (gy - al * g[1]), g[2] - (gz - al * g[2])]);
      for (let k = 0; k < 3; k++) d.normal[i * 3 + k] = q(0.5 + (f[k] - n[k]) * 0.5);
      const e = (y >> 1) * half + (x >> 1); let open = d.open[e]; if (!open) { const [tx, bx] = frame(g); let sum = 0; const o = [0, 1, 2].map((k) => w[k] + g[k] * 0.0016); for (const v of D) { const l = T.cast(o[0], o[1], o[2], tx[0] * v[0] + bx[0] * v[1] + g[0] * v[2], tx[1] * v[0] + bx[1] * v[1] + g[1] * v[2], tx[2] * v[0] + bx[2] * v[1] + g[2] * v[2], 0.22, false); sum += l === Infinity ? 1 : Math.pow(l / 0.22, 0.7) * 0.8; } open = d.open[e] = Math.max(1, Math.round((sum / D.length) * (name === 'head' ? paint.under(r) : 1) * 255)); }
      const col = paint.colour(name, r, w, open / 255, out); for (let k = 0; k < 3; k++) d.colour[i * 3 + k] = q(Math.sqrt(clamp(col[k], 0, 1))); d.gloss[e] = q(col[3]); d.thin[e] = q(col[4] || 0); done++;
    }
  }
  parentPort.postMessage({ miss, done });
}

if (!isMainThread) { ({ make: jobMake, thin: jobThin, paint: jobPaint })[workerData.job](workerData.data); }
else main().catch((e) => { console.error(e); process.exitCode = 1; });

function run(job, datas, on) { return Promise.all(datas.map((data) => new Promise((ok, no) => { const w = new Worker(__filename, { workerData: { job, data }, argv: process.argv.slice(2), resourceLimits: { maxOldGenerationSizeMb: 3000 } }); w.on('message', on); w.on('error', no); w.on('exit', (c) => (c ? no(new Error(job + ' ended with ' + c)) : ok())); }))); }
const joinAll = (list) => { const P = new Float32Array(new SharedArrayBuffer(list.reduce((s, m) => s + m.P.length, 0) * 4)), F = new Int32Array(new SharedArrayBuffer(list.reduce((s, m) => s + m.F.length, 0) * 4)); let p = 0, f = 0; for (const m of list) { P.set(m.P, p); for (let i = 0; i < m.F.length; i++) F[f + i] = m.F[i] + p / 3; p += m.P.length; f += m.F.length; } return { P, F }; };

async function main() {
  const t0 = Date.now(), say = (s) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + ' s  ' + s), H = require('./man_head.js'), { J, BONES, B } = require('./man_body.js'), { unwrap } = require('./wolf_mesher.js'), paint = require('./man_paint.js'); if (KEEP) fs.mkdirSync(KEEP, { recursive: true });
  const by = {}; await run('make', JOBS.slice(0, 4), (m) => { by[m.n] = m.list; say(m.n.padEnd(9) + m.list.reduce((s, q) => s + q.F.length / 3, 0) + ' triangles, ' + (m.ms / 1000).toFixed(1) + ' s'); });
  const list = Object.keys(PIECES).flatMap((n) => by[n]); say('modelled: ' + list.reduce((s, m) => s + m.F.length / 3, 0) + ' triangles');
  const eyes = [1, -1].map((e) => { const c = H.out([e * H.EYE[0], H.EYE[1], H.EYE[2]]), P = [], F = [], uv = [], nu = 20, nv = 12, r = H.EYE_R / 1000; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const a = (j / nv) * 1.75, w = (i / nu) * 6.28319, x = Math.sin(a) * Math.cos(w), y = Math.sin(a) * Math.sin(w), z = Math.cos(a), lift = 1 + 0.045 * smooth(0.52, 0.30, a); P.push(c[0] + x * r * lift, c[1] + y * r * lift, c[2] - z * r * lift); uv.push(x, y); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = (i + 1) % nu, p = j * nu + i, s = j * nu + k; F.push(p, s, p + nu, s, s + nu, p + nu); } return { e, P: Float64Array.from(P), F: Int32Array.from(F), uv }; });
  const all = joinAll([...list.map((m) => m.mid), ...eyes]); const totals = {}; for (const m of list) totals[m.group] = (totals[m.group] || 0) + m.mid.F.length;
  const jobs = [[], [], [], []], order = list.map((m, i) => ({ i, name: m.name, group: m.group, mid: m.mid, total: totals[m.group] })).sort((a, b) => b.mid.F.length - a.mid.F.length); order.forEach((m, i) => jobs[i % 4].push(m)); const last = [];
  await run('thin', jobs.map((l) => ({ list: l, all })), (m) => { last[m.i] = m; }); say('thinned: ' + last.reduce((s, m) => s + m.F.length / 3, 0) + ' triangles; seen of ' + list.map((m, i) => m.name + ' ' + Math.round(last[i].kept * 100) + '%').filter((s, i, a) => a.indexOf(s) === i).slice(0, 14).join(', '));
  // one net of all, laid flat
  const verts = [], faces = [], piece = [], owner = [], G = require('./man_hand.js');
  last.forEach((m, i) => { const at = verts.length, f = PIECES[list[i].group].fine; for (let v = 0; v < m.P.length; v += 3) { const p = [m.P[v], m.P[v + 1], m.P[v + 2]]; p.w = f; if (list[i].group === 'head') { const q = H.into(...p); p.w = f * (paint.scalp(q) > 0.6 || q[1] < -125 ? 0.55 : 1) * (q[2] > 55 && q[1] > -95 && q[1] < 75 ? 1.12 : 0.9); } else if (list[i].group.startsWith('hand')) { const q = G.into(Math.abs(p[0]), p[1], p[2]); p.w = f * lerp(0.62, 1, smooth(-70, 0, q[0])); } verts.push(p); owner.push(i); } for (let t = 0; t < m.F.length; t += 3) { faces.push([m.F[t] + at, m.F[t + 1] + at, m.F[t + 2] + at]); piece.push(i); } });
  const nor = []; for (let i = 0, at = 0; i < last.length; i++) { const Nn = normals(last[i].P, last[i].F); for (let v = 0; v < Nn.length; v += 3) nor.push([Nn[v], Nn[v + 1], Nn[v + 2]]); at += Nn.length / 3; }
  const flat = unwrap({ verts, faces }, nor, (p) => p.w, MAP); say('laid flat: ' + flat.charts + ' pieces, ' + flat.scale.toFixed(0) + ' texels a metre, ' + flat.from.length + ' points');
  const nv = flat.from.length, P = new Float32Array(new SharedArrayBuffer(nv * 12)), Nv = new Float32Array(new SharedArrayBuffer(nv * 12)), uv = new Float32Array(new SharedArrayBuffer(nv * 8)), F = new Int32Array(new SharedArrayBuffer(faces.length * 12)); flat.from.forEach((v, i) => { P.set(verts[v], i * 3); Nv.set(nor[v], i * 3); uv.set(flat.uv[i], i * 2); }); flat.faces.forEach((f, i) => F.set(f, i * 3));
  const bytes = (n) => new Uint8Array(new SharedArrayBuffer(n)), pic = { normal: bytes(MAP * MAP * 3).fill(128), colour: bytes(MAP * MAP * 3), cover: bytes(MAP * MAP), open: bytes(MAP * MAP / 4), gloss: bytes(MAP * MAP / 4), thin: bytes(MAP * MAP / 4) }; let miss = 0, done = 0;
  await run('paint', Array.from({ length: THREADS }, (_, index) => ({ ...pic, index, of: THREADS, P, N: Nv, uv, F, piece: Int32Array.from(piece), all, list: list.map((m) => ({ group: m.group, name: m.name, P: m.P, F: m.F, R: m.R, N: m.N, O: m.O })) })), (m) => { miss += m.miss; done += m.done; }); say('painted: ' + done + ' texels (' + Math.round((100 * done) / MAP / MAP) + '%), ' + miss + ' without the fine form under them');
  // the colour runs on past the edges, so that nothing shines through where the picture is made smaller
  const spread = (img, size, ch, cover, rounds) => { let c = Uint8Array.from(cover); for (let q = 0; q < rounds; q++) { const n = c.slice(); for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const i = y * size + x; if (c[i]) continue; let m = 0; const s = [0, 0, 0]; for (const j of [i - 1, i + 1, i - size, i + size]) if (c[j]) { m++; for (let k = 0; k < ch; k++) s[k] += img[j * ch + k]; } if (m) { for (let k = 0; k < ch; k++) img[i * ch + k] = s[k] / m; n[i] = 1; } } c = n; } return c; };
  spread(pic.normal, MAP, 3, pic.cover, 6); spread(pic.colour, MAP, 3, pic.cover, 6); const hm = MAP / 2, small = new Uint8Array(hm * hm).map((_, i) => (pic.open[i] ? 1 : 0)), detail = new Uint8Array(hm * hm * 3); for (let i = 0; i < hm * hm; i++) { detail[i * 3] = pic.open[i] || 200; detail[i * 3 + 1] = pic.gloss[i]; detail[i * 3 + 2] = pic.thin[i]; } spread(detail, hm, 3, small, 4);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'man-')), maps = {}; for (const [n, img, size, ql] of [['normal', pic.normal, MAP, 88], ['colour', pic.colour, MAP, 84], ['detail', detail, hm, 82]]) { const raw = path.join(tmp, n + '.rgb'), out = path.join(tmp, n + '.webp'); fs.writeFileSync(raw, Buffer.from(img)); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', size + 'x' + size, '-i', raw, '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(ql), '-compression_level', '6', out], { stdio: 'inherit', timeout: 120000 }); maps[n] = 'data:image/webp;base64,' + fs.readFileSync(out).toString('base64'); if (KEEP) fs.copyFileSync(out, path.join(KEEP, n + '.webp')); fs.unlinkSync(raw); fs.unlinkSync(out); } fs.rmdirSync(tmp);

  // bones: the share of each, evened out over the net; lids and eyes have their own
  const count = BONES.length, LID = { R: count, L: count + 1 }, EYE = { R: count + 2, L: count + 3 }, W = verts.map((p, i) => { const g = list[owner[i]].group, nm = list[owner[i]].name; let kind = g === 'head' ? 'head' : g.startsWith('hand') ? 'hand' : g === 'belt' || g === 'pouch' ? 'belt' : g === 'pegs' ? 'rest' : g === 'collar' ? 'collar' : nm; if (kind === 'belt') { const w = new Float64Array(count + 4); w[B.pelvis] = 1; return w; } const thumb = kind === 'hand' && G.onThumb(G.into(Math.abs(p[0]), p[1], p[2])), w = Float64Array.from({ length: count + 4 }, (_, k) => k < count ? 0 : 0); N.weights(p[0], p[1], p[2], kind, thumb).forEach((v, k) => { if (k < count) w[k] = v; }); return w; });
  const ring = Array.from({ length: verts.length }, () => new Set()); for (const f of faces) for (let k = 0; k < 3; k++) { ring[f[k]].add(f[(k + 1) % 3]); ring[f[k]].add(f[(k + 2) % 3]); }
  let Wn = W; for (let q = 0; q < 3; q++) Wn = Wn.map((w, i) => { const o = w.slice(), r = ring[i]; for (let k = 0; k < o.length; k++) { let s = 0; for (const j of r) s += Wn[j][k]; o[k] = w[k] * 0.5 + (s / (r.size || 1)) * 0.5; } return o; });
  verts.forEach((p, i) => { if (list[owner[i]].group !== 'head') return; const q = H.into(...p), a = Math.abs(q[0]); if (q[2] < 62 || a < 13 || a > 51) return; const [up, lo] = H.lidLines(a), v = smooth(12.5, up + 1.5, q[1]) * smooth((up + lo) / 2 - 0.5, (up + lo) / 2 + 0.8, q[1]) * smooth(14, 19.5, a) * smooth(50, 44, a); if (v > 0) { const w = Wn[i]; for (let k = 0; k < count; k++) w[k] *= 1 - v; w[q[0] > 0 ? LID.R : LID.L] = v; } });

  // everything in few bytes
  const ne = eyes.reduce((s, e) => s + e.P.length / 3, 0), n = nv + ne, lo = [-0.66, -0.01, -0.36], size = 1.90, pos = new Uint16Array(n * 4), nb = new Int8Array(n * 4), ub = new Uint16Array(n * 2), bone = new Uint8Array(n * 4), wb = new Uint8Array(n * 4), idx = new Uint16Array(faces.length * 3 + eyes.reduce((s, e) => s + e.F.length, 0));
  const putv = (i, p, nn, kind) => { for (let k = 0; k < 3; k++) { pos[i * 4 + k] = Math.round(((p[k] - lo[k]) / size) * 65535); nb[i * 4 + k] = Math.round(nn[k] * 127); } pos[i * 4 + 3] = kind; };
  for (let i = 0; i < nv; i++) { const v = flat.from[i], w = [...Wn[v]].map((x, k) => [x, k]).sort((a, b) => b[0] - a[0]).slice(0, 3), s = w.reduce((q, x) => q + x[0], 0); putv(i, verts[v], nor[v], paint.kind(list[owner[v]].name)); ub[i * 2] = Math.min(65535, Math.round((flat.uv[i][0] / MAP) * 16384) * 4); ub[i * 2 + 1] = Math.min(65535, Math.round((flat.uv[i][1] / MAP) * 16384) * 4); let left = 255; for (let k = 2; k >= 0; k--) { const x = k ? Math.round((w[k][0] / s) * 255) : left; left -= x; wb[i * 4 + k] = x; bone[i * 4 + k] = w[k][1]; } }
  // triangles in an order that the card likes, and so that near ones lie together
  const place = (t) => { let c = 0; const u = Math.min(1023, ((uv[F[t * 3] * 2] / MAP) * 1024) | 0), v = Math.min(1023, ((uv[F[t * 3] * 2 + 1] / MAP) * 1024) | 0); for (let b = 0; b < 10; b++) c |= (((u >> b) & 1) << (2 * b)) | (((v >> b) & 1) << (2 * b + 1)); return c; }, codes = Array.from({ length: F.length / 3 }, (_, t) => place(t)), turnOf = codes.map((_, t) => t).sort((a, b) => codes[a] - codes[b]), named = new Int32Array(nv).fill(-1); let used = 0;
  turnOf.forEach((t, i) => { for (let k = 0; k < 3; k++) { const v = F[t * 3 + k]; if (named[v] < 0) named[v] = used++; idx[i * 3 + k] = named[v]; } }); for (let v = 0; v < nv; v++) if (named[v] < 0) named[v] = used++;
  for (const [a, s] of [[pos, 4], [nb, 4], [ub, 2], [bone, 4], [wb, 4]]) { const c = a.slice(0, nv * s); for (let v = 0; v < nv; v++) for (let k = 0; k < s; k++) a[named[v] * s + k] = c[v * s + k]; }
  let at = nv, fi = F.length; for (const e of eyes) { const c = H.out([e.e * H.EYE[0], H.EYE[1], H.EYE[2]]); for (let v = 0; v < e.P.length / 3; v++) { const p = [e.P[v * 3], e.P[v * 3 + 1], e.P[v * 3 + 2]]; putv(at + v, p, norm(sub(p, c)), 6); ub[(at + v) * 2] = Math.round((e.uv[v * 2] * 0.5 + 0.5) * 65535); ub[(at + v) * 2 + 1] = Math.round((e.uv[v * 2 + 1] * 0.5 + 0.5) * 65535); bone[(at + v) * 4] = e.e > 0 ? EYE.R : EYE.L; wb[(at + v) * 4] = 255; } for (const v of e.F) idx[fi++] = v + at; at += e.P.length / 3; }
  /* Numbers in few bytes: of each only how far it lies from what the ones before it let one expect (the last, or with
   * `twice` the line through the last two), small ones first, low and high bytes apart, then deflated. js/man.js
   * undoes it (unpackNumbers). */
  const b64 = (a, stride, twice) => {
    const n = a.length, B = a.BYTES_PER_ELEMENT, M = B === 2 ? 65535 : 255, sh = 32 - 8 * B, o = Buffer.alloc(n * B), per = n / stride; if (B > 2) throw new Error('only bytes and shorts can be packed');
    for (let i = 0; i < n; i++) { const p = i < stride ? 0 : twice && i >= 2 * stride ? 2 * a[i - stride] - a[i - 2 * stride] : a[i - stride], s = ((a[i] - p) << sh) >> sh, z = ((s << 1) ^ (s >> 31)) & M, c = i % stride, at = c * per + (i - c) / stride; o[at] = z & 255; if (B === 2) o[n + at] = z >> 8; }
    return zlib.deflateRawSync(o, { level: 9 }).toString('base64');
  }, r4 = (a) => a.map((v) => +v.toFixed(4)), headPiece = list.find((m) => m.name === 'head');
  const hair = require('./man_hair.js').hair({ P: headPiece.P, F: headPiece.F }, ['handR', 'handL'].map((n) => list.find((m) => m.name === n).mid)); say('hair: ' + hair.map((h) => h.strips + ' strips of ' + h.rows + ' points').join(', '));
  const J2 = { ...J, eyeR: H.out([H.EYE[0], H.EYE[1], H.EYE[2]]), eyeL: H.out([-H.EYE[0], H.EYE[1], H.EYE[2]]) }, eyeAt = (s) => ['eye' + s, add(J2['eye' + s], [0, 0, -0.012])];
  const bones = BONES.map((b) => ({ n: b[0], a: r4(J[b[1]]), b: r4(J[b[2]]), z: b[3] })); for (const [nm, s] of [['lidR', 'R'], ['lidL', 'L'], ['eyeR', 'R'], ['eyeL', 'L']]) { const [k, e] = eyeAt(s); bones.push({ n: nm, a: r4(J2[k]), b: r4(e), z: [0, 1, 0] }); }
  const data = { verts: n, tris: idx.length / 3, lo, size, tri: idx.length, pos: b64(pos, 4), nor: b64(nb, 4), uv: b64(ub, 2), bone: b64(bone, 4), weight: b64(wb, 4), index: b64(idx, 3), bones, texels: flat.scale / MAP, maps, hair: { at: r4(H.AT), sets: hair.map((h) => ({ rows: h.rows, strips: h.strips, at: h.at, unit: h.unit, data: b64(h.data, 4, true), look: b64(h.look, 4) })) } }, file = path.join(__dirname, '..', 'js', 'man_mesh.js');
  fs.writeFileSync(file, '/* AUTO-GENERATED by look/tools/man_bake.js: do not edit by hand. */\n(window.LOOK = window.LOOK || {}).manMesh = ' + JSON.stringify(data) + ';\n'); say('js/man_mesh.js: ' + (fs.statSync(file).size / 1e6).toFixed(2) + ' MB (' + Object.entries(maps).map(([k, v]) => k + ' ' + Math.round(v.length / 1000) + ' kB').join(', ') + ', hair ' + Math.round(data.hair.sets.reduce((s, h) => s + h.data.length + h.look.length, 0) / 1000) + ' kB, net ' + Math.round(['pos', 'nor', 'uv', 'bone', 'weight', 'index'].reduce((s, k) => s + data[k].length, 0) / 1000) + ' kB), ' + n + ' points, ' + data.tris + ' triangles');
  void mul; void cross;
}
