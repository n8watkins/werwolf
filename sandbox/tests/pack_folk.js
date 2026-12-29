/* Packs the townspeople for js/folk.js. Not a test.
 * node tests/pack_folk.js <the art test's js/street_folk.js, branch claude/look> <to: js/folk_mesh.js>
 * There they are kept small and put together when the page starts: heads bent out of one, folds laid round every limb. Here all of that is done now, and what the game gets are plain nets packed the way js/hero.js unpacks them.
 * Four things are new. They look along -z, as every body of the game does. A skirt has an upper and a lower half, so that whoever sits, crouches or lies has knees in it. A point hangs on up to three bones.
 * And what somebody carries is a net of its own, because in this town it is dropped. */
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path'), [from, to] = process.argv.slice(2);
globalThis.window = globalThis; globalThis.LOOK = {}; require(path.resolve(from)); const { folkHead, folkData } = globalThis.LOOK;
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, inflate = (p) => zlib.inflateRawSync(Buffer.from(p.d, 'base64'));

// ---- As the art test reads them (js/street_people.js there) ---------------------------------------------
const on = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const swingTo = (a, b) => { const v = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(c, -0.999)); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], 0, v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], 0, v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k, 0]; };
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/* Reads numbers as tools/folk_mesh.js writes them. */
function reader(p) {
  const s = inflate(p); let i = 0; const num = () => { let v = 0, m = 1, b; do { b = s[i++]; v += (b & 127) * m; m *= 128; } while (b & 128); return v; }, step = () => { const v = num(); return v & 1 ? -(v + 1) / 2 : v / 2; };
  return { byte: () => s[i++], num, bytes(n, put) { let h = 0; for (let k = 0; k < n; k++) { h = (h + s[i++]) & 255; put(k, h); } }, steps(n, put) { let h = 0; for (let k = 0; k < n; k++) { h += step(); put(k, h); } }, index(n) { const o = new Uint16Array(n); let high = 0; for (let k = 0; k < n; k++) { o[k] = high - num(); if (o[k] === high) high++; } return o; } };
}
/* The net all heads share. */
function unpackNet(p) {
  const r = reader(p), n = p.n, pos = new Int32Array(n * 3), uv = new Uint16Array(n * 2); for (let c = 0; c < 3; c++) r.steps(n, (k, v) => { pos[k * 3 + c] = v; }); for (let c = 0; c < 2; c++) r.steps(n, (k, v) => { uv[k * 2 + c] = Math.round((v / 8191) * 65535); });
  const index = r.index(p.t * 3), weld = new Uint16Array(n); for (let k = 0; k < n; k++) weld[k] = k - r.num(); return { n, eyes: p.eyes, pos, uv, index, weld };
}
const SKIN = 0, EYE = 17, BARE = 18, LOCK = 19, NAIL = 20, LIMB = 32, HANGS = 64; // what the page adds to the materials of tools/folk_body.js; the last two are added to cloth: round a limb, or hanging free
const TILE = 16; // how many times the folds may go across or up, at most
/* Where on the folds a point of cloth lies, so that threads run along sleeves and down skirts: round the limb or the body
 * it belongs to, and along it. Points on the line where the round closes are doubled. */
function dress(u, d) {
  const J = {}; for (const k in d.joints) J[k] = d.joints[k].map((v) => v / 1000); const { pos, nrm, key, index, n } = u, P = (v) => [pos[v * 4] / 2000, pos[v * 4 + 1] / 2000, pos[v * 4 + 2] / 2000];
  const limb = (a, b, c) => { const p = unit(sub(b, a)), q = unit(sub(c, b)), r = unit(cross(p, Math.abs(p[0]) < 0.8 ? [1, 0, 0] : [0, 0, 1])), s = cross(p, r), turn = swingTo(p, q), r2 = on(turn, r), s2 = on(turn, s), l = len(sub(b, a)), mid = unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]); return (x) => { const past = dot(sub(x, b), mid) > 0, o = sub(x, past ? b : a), w = past ? q : p, t = dot(o, w); return [Math.atan2(dot(o, past ? s2 : s), dot(o, past ? r2 : r)) / TAU, (past ? l : 0) + t]; }; };
  const round = (c) => (x) => [Math.atan2(x[0] - c[0], x[2] - c[2]) / TAU, x[1]];
  const ways = [{ at: round(J.chest), times: 4, tall: 0.25 }, { at: limb(J.shoulderL, J.elbowL, J.wristL), times: 2, tall: 0.19 }, { at: limb(J.shoulderR, J.elbowR, J.wristR), times: 2, tall: 0.19 }, { at: limb(J.hipL, J.kneeL, J.ankleL), times: 2, tall: 0.22 }, { at: limb(J.hipR, J.kneeR, J.ankleR), times: 2, tall: 0.22 }, { at: round(J.hips), times: 6, tall: 0.40 }];
  const way = (v) => { const b = key[v * 4 + 2] > 31 ? key[v * 4 + 1] : key[v * 4]; return b === 3 || b === 4 ? 1 : b === 5 || b === 6 ? 2 : b >= 7 && b <= 9 ? 3 : b >= 10 && b <= 12 ? 4 : b >= 13 && b <= 15 ? 5 : 0; };
  const uv = [], from = [], names = new Map(), cloth = (m) => (m >= 1 && m <= 5) || m === 11 || m === 13, spot = new Array(n);
  for (let t = 0; t < index.length; t += 3) {
    const f = [index[t], index[t + 1], index[t + 2]], w = f.map(way), k = w[1] === w[2] ? w[1] : w[0], W = ways[k], q = f.map((v) => { const c = (spot[v] = spot[v] || []); return c[k] || (c[k] = W.at(P(v))); }), wide = Math.max(q[0][0], q[1][0], q[2][0]) - Math.min(q[0][0], q[1][0], q[2][0]) > 0.5;
    f.forEach((v, i) => { const over = wide && q[i][0] < 0 ? 1 : 0, m = pos[v * 4 + 3], name = cloth(m) ? v * 16 + k * 2 + over : v * 16; let to = names.get(name); if (to === undefined) { to = from.length; names.set(name, to); from.push(v, cloth(m) ? m + (k > 4 ? HANGS : k ? LIMB : 0) : m === 0 ? BARE : m); uv.push((((q[i][0] + 0.5 + over) * W.times) / TILE) * 65535, (Math.max(0, q[i][1] / W.tall + 1) / TILE) * 65535); to = names.get(name); } index[t + i] = to / 2; });
  }
  const m = from.length / 2, take = (A) => { const o = new A.constructor(m * 4); for (let i = 0; i < m; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = A[from[i * 2] * 4 + k]; return o; }, out = { n: m, pos: take(pos), nrm: take(nrm), key: take(key), index, uv: Uint16Array.from(uv, (v) => Math.min(65535, Math.round(v))) }; for (let i = 0; i < m; i++) out.pos[i * 4 + 3] = from[i * 2 + 1]; return out;
}
/* Somebody: points in half millimetres and what goes with them, his head on the net it shares with all others. */
function unpack(p, d, net) {
  const n = p.n, r = reader(p), pos = new Int16Array(n * 4), nrm = new Int8Array(n * 4), key = new Uint8Array(n * 4), oct = new Uint8Array(n * 2);
  for (let c = 0; c < 3; c++) r.steps(n, (k, v) => { pos[k * 4 + c] = v; }); for (let c = 0; c < 2; c++) for (let k = 0; k < n; k++) oct[k * 2 + c] = r.byte();
  for (let k = 0; k < n; k++) {
    let a = (oct[k * 2] / 255) * 2 - 1, b = (oct[k * 2 + 1] / 255) * 2 - 1; const c = 1 - Math.abs(a) - Math.abs(b);
    if (c < 0) { const o = a; a = (1 - Math.abs(b)) * (o < 0 ? -1 : 1); b = (1 - Math.abs(o)) * (b < 0 ? -1 : 1); }
    const l = 127 / Math.hypot(a, b, c); nrm[k * 4] = Math.round(a * l); nrm[k * 4 + 1] = Math.round(b * l); nrm[k * 4 + 2] = Math.round(c * l);
  }
  r.bytes(n, (k, v) => { key[k * 4 + 3] = v; });
  for (let k = 0; k < n;) { const c = d.codes[r.num()]; for (let q = r.num(); q--; k++) { pos[k * 4 + 3] = c[0]; key[k * 4] = c[1]; key[k * 4 + 1] = c[2]; } }
  for (let k = 0; k < n;) { const w = r.num(); for (let q = r.num(); q--; k++) key[k * 4 + 2] = w; }
  const rest = dress({ n, pos, nrm, key, index: r.index(p.t * 3) }, d), h = head(p.head, d.face, net), N = rest.n + net.n, all = (A, a, b, s) => { const o = new A(N * s); o.set(a); o.set(b, rest.n * s); return o; }, index = new Uint16Array(rest.index.length + h.index.length); index.set(rest.index); h.index.forEach((v, i) => { index[rest.index.length + i] = v + rest.n; });
  return { pos: all(Int16Array, rest.pos, h.pos, 4), nrm: all(Int8Array, rest.nrm, h.nrm, 4), key: all(Uint8Array, rest.key, h.key, 4), uv: all(Uint16Array, rest.uv, net.uv, 2), index };
}
function head(p, face, net) {
  const n = net.n, r = reader(p), q = new Float32Array(n * 3), N = new Float32Array(n * 3), pos = new Int16Array(n * 4), nrm = new Int8Array(n * 4), key = new Uint8Array(n * 4), F = net.index, [ux, uy, uz] = face.u, [vx, vy, vz] = face.v, [wx, wy, wz] = face.w, k2 = face.k * 2, index = [];
  for (let c = 0; c < 3; c++) r.steps(n, (k, v) => { q[k * 3 + c] = (net.pos[k * 3 + c] + v) / 8; }); r.bytes(n, (k, v) => { key[k * 4 + 3] = v; });
  for (let t = 0; t < F.length; t += 3) { const a = F[t] * 3, b = F[t + 1] * 3, c = F[t + 2] * 3, ax = q[b] - q[a], ay = q[b + 1] - q[a + 1], az = q[b + 2] - q[a + 2], bx = q[c] - q[a], by = q[c + 1] - q[a + 1], bz = q[c + 2] - q[a + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; for (const v of [F[t], F[t + 1], F[t + 2]]) { const o = net.weld[v] * 3; N[o] += x; N[o + 1] += y; N[o + 2] += z; } }
  for (let v = 0; v < n; v++) {
    const x = q[v * 3], y = q[v * 3 + 1], z = q[v * 3 + 2], o = net.weld[v] * 3, a = N[o], b = N[o + 1], c = N[o + 2], l = 127 / (Math.hypot(a, b, c) || 1), stays = smooth(-165, -85, y + 0.55 * Math.max(0, z - 10)); // his throat goes half with the breast
    pos[v * 4] = Math.round(face.at[0] * 2 + (ux * x + vx * y + wx * z) * k2); pos[v * 4 + 1] = Math.round(face.at[1] * 2 + (uy * x + vy * y + wy * z) * k2); pos[v * 4 + 2] = Math.round(face.at[2] * 2 + (uz * x + vz * y + wz * z) * k2); pos[v * 4 + 3] = v < net.eyes ? SKIN : EYE;
    nrm[v * 4] = Math.round((ux * a + vx * b + wx * c) * l); nrm[v * 4 + 1] = Math.round((uy * a + vy * b + wy * c) * l); nrm[v * 4 + 2] = Math.round((uz * a + vz * b + wz * c) * l); key[v * 4] = 1; key[v * 4 + 1] = 2; key[v * 4 + 2] = Math.round(63 * stays);
  }
  for (let t = 0; t < F.length; t += 24) { const b = r.byte(); for (let k = 0; k < 8 && t + k * 3 < F.length; k++) if (!(b & (1 << k))) index.push(F[t + k * 3], F[t + k * 3 + 1], F[t + k * 3 + 2]); } return { pos, nrm, key, index };
}

// ---- As the game wants them -------------------------------------------------------------------------------
const BONES = 'hips chest head armL foreL armR foreR thighL shinL footL thighR shinR footR skirtL skirtR lapL lapR swingA swingB'.split(' '), LAP = [15, 16], SWING = 17;
/* The drinkers of the tavern sit in one posture for good and stay in the art test. */
const LEFT = ['cup', 'over', 'mug', 'tale', 'serve'];
/* What a hand or a shoulder carries and lets fall. m: what it is made of, b: the bone it hangs on, p: where. */
const goods = (id, m, b, p) => b >= SWING || (m === 10 || m === 12 ? b === 4 || b === 6 || (id === 'fishwife' && b === 2) : [8, 9, 11, 14, 16].includes(m) ? id !== 'youth' && !(id === 'carter' && b === 2) : m === 4 ? b === 4 || b === 6 || (id === 'washer' && b === 1 && p[0] < -0.17 && p[1] < 1.2) : false);
function pack(a, stride) {
  const n = a.length, B = a.BYTES_PER_ELEMENT, per = n / stride, o = Buffer.alloc(n * B); let at = 0; if (per % 1) throw new Error('not a whole number of points');
  for (let c = 0; c < stride; c++) for (let v = 0; v < per; v++, at++) { const d = v ? a[v * stride + c] - a[(v - 1) * stride + c] : a[c], w = B === 2 ? (d << 16) >> 16 : (d << 24) >> 24, z = B === 2 ? ((w << 1) ^ (w >> 15)) & 0xffff : ((w << 1) ^ (w >> 7)) & 0xff; o[at] = z & 255; if (B === 2) o[n + at] = z >> 8; }
  return zlib.deflateRawSync(o, { level: 9, memLevel: 9 }).toString('base64');
}
/* The watchman was sculpted standing. His coat is cut narrow and he walks and fights in it: the coat gets more room below the belt, and the thigh under it is thinner, or it comes through.
 * And his arms move: of a sleeve or a mitten whatever lies past the elbow goes with the forearm, not with the upper arm. */
function room(u, d) {
  const J = d.joints, hem = d.hem / 1000, M = (k) => J[k].map((q) => q / 1000), to = (p, a, b) => { const e = sub(b, a), t = clamp(dot(sub(p, a), e) / dot(e, e), 0, 1); return [t, len(sub(p, a.map((q, i) => q + e[i] * t))), len(e)]; };
  for (let v = 0; v < u.pos.length / 4; v++) {
    const n = u.pos[v * 4 + 3] & 31, a = u.key[v * 4], e = u.key[v * 4 + 1], w = u.key[v * 4 + 2]; if ((n === 1 || n === 3) && [a, e].every((q, i) => (q >= 3 && q <= 6) || w === (i ? 0 : 63))) {
      const main = w > 31 ? e : a, s = main < 5 ? 'L' : 'R', p = [0, 1, 2].map((i) => u.pos[v * 4 + i] / 2000), up = to(p, M('shoulder' + s), M('elbow' + s)), low = to(p, M('elbow' + s), M('wrist' + s)), at = low[1] < up[1] ? low[0] * low[2] : (up[0] - 1) * up[2]; // so far past the elbow
      u.key[v * 4] = s === 'L' ? 3 : 5; u.key[v * 4 + 1] = s === 'L' ? 4 : 6; u.key[v * 4 + 2] = Math.round(63 * smooth(-0.05, 0.05, at));
    }
  }
  for (let v = 0; v < u.pos.length / 4; v++) {
    const m = u.pos[v * 4 + 3] & 31, y = u.pos[v * 4 + 1] / 2000, b = u.key[v * 4 + 2] > 31 ? u.key[v * 4 + 1] : u.key[v * 4];
    if (m === 1 && y < 0.98 && (b === 0 || b > 12)) { const k = 1 + 0.17 * smooth(0.98, hem + 0.06, y); u.pos[v * 4] = Math.round(u.pos[v * 4] * k); u.pos[v * 4 + 2] = Math.round(u.pos[v * 4 + 2] * k); }
    if (m === 5 && (b === 7 || b === 10)) { const s = b === 7 ? 'L' : 'R', h = J['hip' + s], n = J['knee' + s], t = clamp((y * 1000 - n[1]) / (h[1] - n[1]), 0, 1), k = 0.34 * smooth(hem - 0.03, hem + 0.07, y); for (const c of [0, 2]) { const at = (n[c] + (h[c] - n[c]) * t) * 2; u.pos[v * 4 + c] = Math.round(u.pos[v * 4 + c] + (at - u.pos[v * 4 + c]) * k); } }
  }
  return u;
}
/* One net or two: the body and what it carries. u: as unpack() gives it. */
function split(id, u, d) {
  const n = u.pos.length / 4, knee = (d.joints.kneeL[1] + d.joints.kneeR[1]) / 2000, bone = new Uint8Array(n * 4), wt = new Uint8Array(n * 4), load = new Uint8Array(n);
  for (let v = 0; v < n; v++) {
    const x = u.pos[v * 4] / 2000, y = u.pos[v * 4 + 1] / 2000, z = -u.pos[v * 4 + 2] / 2000, w = u.key[v * 4 + 2] / 63, m = u.pos[v * 4 + 3], left = smooth(-0.14, 0.14, x), low = smooth(knee + 0.09, knee - 0.11, y), share = new Map(), give = (b, k) => { if (k > 0) share.set(b, (share.get(b) || 0) + k); }, half = (i, k) => { give(13 + i, k * (1 - low)); give(LAP[i], k * low); };
    for (const [b, k] of [[u.key[v * 4], 1 - w], [u.key[v * 4 + 1], w]]) { if (b === 15) { half(0, k * left); half(1, k * (1 - left)); } else if (b === 13 || b === 14) half(b - 13, k); else give(b > 15 ? b + 1 : b, k); }
    if (m === 18 || m === 20) for (const [arm, fore, s] of [[3, 4, 'L'], [5, 6, 'R']]) if (share.has(arm) && Math.hypot(...d.joints['wrist' + s].map((q, i) => q / 1000 - [x, y, -z][i])) < 0.21) { give(fore, share.get(arm)); share.delete(arm); } // a hand held to the shoulder belongs to its own arm all the same
    const l = [...share].sort((a, b) => b[1] - a[1]).slice(0, 3), sum = l.reduce((a, b) => a + b[1], 0); let rest = 255; while (l.length < 3) l.push([l[0][0], 0]);
    for (let i = 2; i >= 0; i--) { const k = i ? Math.round((l[i][1] / sum) * 255) : rest; rest -= k; bone[v * 4 + i] = l[i][0]; wt[v * 4 + i] = k; }
    bone[v * 4 + 3] = m; wt[v * 4 + 3] = u.key[v * 4 + 3]; load[v] = goods(id, m & 31, l[0][0], [-x, y, z]) ? 1 : 0;
  }
  return [0, 1].map((own) => {
    const to = new Int32Array(n).fill(-1), keep = [], idx = [];
    for (let t = 0; t < u.index.length; t += 3) { const f = [u.index[t], u.index[t + 1], u.index[t + 2]]; if ((load[f[0]] + load[f[1]] + load[f[2]] > 1 ? 1 : 0) !== own) continue; for (const v of f) { if (to[v] < 0) to[v] = keep.push(v) - 1; idx.push(to[v]); } }
    if (!keep.length) return null; const N = keep.length, pos = new Int16Array(N * 3), nor = new Int8Array(N * 3), b = new Uint8Array(N * 4), w = new Uint8Array(N * 4), uv = new Uint16Array(N * 2);
    keep.forEach((v, i) => { for (let c = 0; c < 3; c++) { const s = c === 1 ? 1 : -1; pos[i * 3 + c] = u.pos[v * 4 + c] * s; nor[i * 3 + c] = clamp(u.nrm[v * 4 + c], -127, 127) * s; } for (let c = 0; c < 4; c++) { b[i * 4 + c] = bone[v * 4 + c]; w[i * 4 + c] = wt[v * 4 + c]; } uv[i * 2] = u.uv[v * 2]; uv[i * 2 + 1] = u.uv[v * 2 + 1]; });
    return { n: N, tri: idx.length / 3, pos: pack(pos, 3), nor: pack(nor, 3), bone: pack(b, 4), wt: pack(w, 4), uv: pack(uv, 2), idx: pack(Uint16Array.from(idx), 3) };
  });
}
const nets = { near: unpackNet(folkHead.near), far: unpackNet(folkHead.far) }, figures = {}, turn = (p, k) => [-p[0] / k, p[1] / k, -p[2] / k].map((v) => +v.toFixed(5));
for (const id in folkData) {
  if (LEFT.includes(id)) continue; const d = folkData[id], own = (u) => (id === 'watchman' ? room(u, d) : u), [near, load] = split(id, own(unpack(d.near, d, nets.near)), d), [far, farLoad] = split(id, own(unpack(d.far, d, nets.far)), d), J = {}; for (const k in d.joints) J[k] = turn(d.joints[k], 1000);
  figures[id] = {
    tall: d.H / 1000, hem: d.hem === null ? null : d.hem / 1000, joints: J, free: [d.free.L, d.free.R], swing: ['swingA', 'swingB'].map((k) => (d.swing[k] ? turn(d.swing[k], 1000) : null)), dyes: d.dyes,
    face: { at: turn(d.face.at, 1000), k: d.face.k, u: turn(d.face.u, 1), v: turn(d.face.v, 1), w: turn(d.face.w, 1), man: d.face.man, age: d.face.age, stubble: d.face.stubble, back: d.face.back || 0 }, near, far, load, farLoad,
  };
  console.log(id.padEnd(10), near.n, near.tri, 'far', far.n, far.tri, 'carries', load ? load.tri : 0, farLoad ? farLoad.tri : 0);
}
fs.writeFileSync(to, `/* The townspeople: their nets and the pictures they share. Written by tests/pack_folk.js, not by hand; read by js/folk.js. */\n(function (root) { (root.WW = root.WW || {}).folkMesh = ${JSON.stringify({ bones: BONES, pictures: folkHead.pictures, figures })}; })(typeof window !== 'undefined' ? window : globalThis);\n`);
console.log('written', (fs.statSync(to).size / 1e6).toFixed(2), 'MB');
