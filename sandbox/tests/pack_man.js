/* Packs a sculpted person for js/man.js. Not a test.
 * node tests/pack_man.js <the sculptor's man_mesh.js> <to: js/man_mesh.js>
 * The sculptor's numbers are packed already the way js/hero.js unpacks them and are taken over as they are. New is a second, coarse net for slow cards, for the shadow and for somebody far off:
 * a list of triangles over the same points. Points are drawn into a neighbour one after another, first those whose loss moves the surface least; no edge of a cloth and no seam of the picture is torn open. */
const fs = require('fs'), zlib = require('zlib'), path = require('path'), COARSE = 15000;
const [from, to] = process.argv.slice(2);
globalThis.window = globalThis; globalThis.LOOK = {}; require(path.resolve(from)); for (const f of ['config', 'hero']) require('../js/' + f + '.js');
const M = globalThis.LOOK.manMesh, { numbers, atOnce } = globalThis.WW.body, N = M.verts, T = M.tris;
const pos = atOnce(numbers(Uint16Array, M.pos, N, 4)), bone = atOnce(numbers(Uint8Array, M.bone, N, 4)), wt = atOnce(numbers(Uint8Array, M.weight, N, 4)), idx = atOnce(numbers(Uint16Array, M.index, T, 3));

function pack(a, stride) {
  const n = a.length, B = a.BYTES_PER_ELEMENT, per = n / stride, o = Buffer.alloc(n * B); let at = 0; if (per % 1) throw new Error('not a whole number of points');
  for (let c = 0; c < stride; c++) for (let v = 0; v < per; v++, at++) { const d = v ? a[v * stride + c] - a[(v - 1) * stride + c] : a[c], w = B === 2 ? (d << 16) >> 16 : (d << 24) >> 24, z = B === 2 ? ((w << 1) ^ (w >> 15)) & 65535 : ((w << 1) ^ (w >> 7)) & 255; o[at] = z & 255; if (B === 2) o[n + at] = z >> 8; }
  return zlib.deflateRawSync(o, { level: 9, memLevel: 9 }).toString('base64');
}

// ---- The coarse net ----------------------------------------------------------------------------
const P = (i) => [M.lo[0] + (pos[i * 4] / 65535) * M.size, M.lo[1] + (pos[i * 4 + 1] / 65535) * M.size, M.lo[2] + (pos[i * 4 + 2] / 65535) * M.size], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/* One place may be several points: where the picture has a seam. */
const place = new Int32Array(N), same = new Map(), at = []; for (let i = 0; i < N; i++) { const k = `${pos[i * 4]},${pos[i * 4 + 1]},${pos[i * 4 + 2]}`; let p = same.get(k); if (p === undefined) { same.set(k, (p = at.length)); at.push(P(i)); } place[i] = p; }
const V = at.length, tri = Array.from({ length: T }, (_, t) => [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]]), live = new Uint8Array(T).fill(1), of = Array.from({ length: V }, () => new Set()), Q = Array.from({ length: V }, () => new Float64Array(10)), gone = new Uint8Array(V), stamp = new Int32Array(V); let left = T;
const plane = (p, n, w, to) => { const d = -dot(n, p), v = [n[0], n[1], n[2], d]; let k = 0; for (let i = 0; i < 4; i++) for (let j = i; j < 4; j++) to[k++] += v[i] * v[j] * w; }, off = (q, p) => q[0] * p[0] * p[0] + 2 * q[1] * p[0] * p[1] + 2 * q[2] * p[0] * p[2] + 2 * q[3] * p[0] + q[4] * p[1] * p[1] + 2 * q[5] * p[1] * p[2] + 2 * q[6] * p[1] + q[7] * p[2] * p[2] + 2 * q[8] * p[2] + q[9];
const edges = new Map(), key = (a, b) => (a < b ? a * V + b : b * V + a);
tri.forEach((t, i) => { const p = t.map((v) => place[v]); if (p[0] === p[1] || p[1] === p[2] || p[0] === p[2]) { live[i] = 0; left--; return; } const n = cross(sub(at[p[1]], at[p[0]]), sub(at[p[2]], at[p[0]])), l = Math.hypot(...n) || 1e-12, u = n.map((v) => v / l); for (const q of p) { of[q].add(i); plane(at[q], u, l / 2, Q[q]); } for (let e = 0; e < 3; e++) { const k = key(p[e], p[(e + 1) % 3]), s = edges.get(k); if (s) s.push(i); else edges.set(k, [i]); } });
const rim = new Set(), onRim = new Uint8Array(V); // where a cloth ends
for (const [k, s] of edges) { const a = Math.floor(k / V), b = k % V, seam = s.length === 2 && new Set(s.flatMap((t) => tri[t].filter((v) => place[v] === a || place[v] === b))).size > 2; if (s.length !== 2) { rim.add(k); onRim[a] = onRim[b] = 1; } if (s.length === 2 && !seam) continue; const e = sub(at[b], at[a]), l = Math.hypot(...e); for (const t of s) { const p = tri[t].map((v) => place[v]), n = cross(sub(at[p[1]], at[p[0]]), sub(at[p[2]], at[p[0]])), m = cross(e, n), q = Math.hypot(...m) || 1; const u = m.map((v) => v / q); plane(at[a], u, l * l * (seam ? 0.6 : 4), Q[a]); plane(at[a], u, l * l * (seam ? 0.6 : 4), Q[b]); } }
const share = (i) => { const o = {}; for (let k = 0; k < 3; k++) o[bone[i * 4 + k]] = (o[bone[i * 4 + k]] || 0) + wt[i * 4 + k] / 255; return o; }, unlike = (a, b) => { const x = share(a), y = share(b); let d = 0; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) d += Math.abs((x[k] || 0) - (y[k] || 0)); return d; };
const firstOf = new Int32Array(V).fill(-1); for (let i = 0; i < N; i++) if (firstOf[place[i]] < 0) firstOf[place[i]] = i;
/* What it costs to draw place a into b: how far the surface moves, more in the face, and more where the two hang on other bones, or a bent elbow would be all corners. */
const cost = (a, b) => { const q = new Float64Array(10); for (let i = 0; i < 10; i++) q[i] = Q[a][i] + Q[b][i]; const e = sub(at[a], at[b]), l2 = dot(e, e), face = at[a][1] > 1.55 ? 9 : /* hands */ Math.abs(at[a][0]) > 0.47 && at[a][1] < 1.05 ? 3 : 1; return (Math.max(0, off(q, at[b])) + l2 * l2 * (0.004 + 0.12 * unlike(firstOf[a], firstOf[b]) ** 2)) * face; };
const heap = [], push = (o) => { let i = heap.length; heap.push(o); while (i) { const p = (i - 1) >> 1; if (heap[p].c <= o.c) break; heap[i] = heap[p]; i = p; } heap[i] = o; }, pop = () => { const o = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].c < heap[c].c) c++; if (heap[c].c >= l.c) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return o; };
const offer = (a, b) => push({ a, b, c: cost(a, b), sa: stamp[a], sb: stamp[b] }), round = (a) => { const s = new Set(); for (const t of of[a]) for (const v of tri[t]) if (place[v] !== a) s.add(place[v]); return s; };
/* Which point of b takes the triangles of each point of a; null if one of them has nobody to go to. */
function heirs(a, b) { const m = new Map(), all = new Set(); for (const t of of[a]) { const mine = tri[t].find((v) => place[v] === a), his = tri[t].find((v) => place[v] === b); all.add(mine); if (his !== undefined) { if (m.has(mine) && m.get(mine) !== his) return null; m.set(mine, his); } } for (const v of all) if (!m.has(v)) return null; return m; }
function may(a, b, m) {
  if (onRim[a] && !rim.has(key(a, b))) return false; const ra = round(a); let both = 0; for (const v of round(b)) if (ra.has(v)) both++; let shared = 0; for (const t of of[a]) if (tri[t].some((v) => place[v] === b)) shared++; if (both !== shared) return false; // else two sheets would be sewn together
  for (const t of of[a]) { const p = tri[t].map((v) => place[v]); if (p.includes(b)) continue; const n0 = cross(sub(at[p[1]], at[p[0]]), sub(at[p[2]], at[p[0]])), q = p.map((v) => at[v === a ? b : v]), n1 = cross(sub(q[1], q[0]), sub(q[2], q[0])), l = Math.hypot(...n0) * Math.hypot(...n1); if (dot(n0, n1) < 0.35 * l || l < 1e-16) return false; } return true;
}
for (const k of edges.keys()) { const a = Math.floor(k / V), b = k % V; offer(a, b); offer(b, a); }
while (left > COARSE && heap.length) {
  const o = pop(), { a, b } = o; if (gone[a] || gone[b] || o.sa !== stamp[a] || o.sb !== stamp[b]) continue; const m = heirs(a, b); if (!m || !may(a, b, m)) continue;
  for (const t of [...of[a]]) { const v = tri[t]; if (v.some((q) => place[q] === b)) { live[t] = 0; left--; for (const q of v) of[place[q]].delete(t); continue; } for (let i = 0; i < 3; i++) if (place[v[i]] === a) v[i] = m.get(v[i]); of[b].add(t); }
  gone[a] = 1; for (let i = 0; i < 10; i++) Q[b][i] += Q[a][i]; if (onRim[a]) { for (const c of round(b)) if (rim.has(key(a, c)) && c !== b) { rim.add(key(b, c)); onRim[b] = 1; } } stamp[b]++; for (const c of round(b)) { offer(c, b); offer(b, c); }
}
const far = Uint16Array.from(tri.filter((_, t) => live[t]).flat());

// ---- Writing it down ---------------------------------------------------------------------------
const joints = {}, bones = []; for (const b of M.bones) { joints[b.n] = b.a; joints[b.n + 'End'] = b.b; bones.push([b.n, b.n, b.n + 'End', b.z]); }
const out = { joints, bones, lo: M.lo, size: M.size, texels: M.texels, n: N, tri: T, pos: M.pos, nor: M.nor, uv: M.uv, bone: M.bone, wt: M.weight, idx: M.index, far: { tri: far.length / 3, idx: pack(far, 3) }, maps: M.maps, hair: M.hair };
fs.writeFileSync(to, '/* AUTO-GENERATED by tests/pack_man.js: do not edit by hand. Tom: his net near and far, his bones, every lock of his hair, and the pictures of his skin and clothes. js/man.js unpacks it. */\n(window.WW = window.WW || {}).manMesh = ' + JSON.stringify(out) + ';\n');
for (const k in out) console.log(k.padEnd(10), JSON.stringify(out[k]).length); console.log('places', V, 'triangles', T, '->', far.length / 3, 'over', new Set(far).size, 'points; together', fs.statSync(to).size, 'and sent packed', zlib.gzipSync(fs.readFileSync(to)).length);
