/* Grey clay pictures of the man without a graphics card: one strong light from the side with its shadow, a little
 * fill, no colour. For judging form and proportion beside a picture.
 *   draw(meshes, view, file): meshes [{ P, F, N, tone, C }] (points, triangles, normals, how light the clay is, colours),
 *   view { yaw, pitch, dist, at: [x, y, z], fov, w, h, light: degrees round from the viewer (default -55), high, flat }.
 * yaw 0 looks the way he faces (from behind), pi from in front, -pi/2 from his right side. */
'use strict';
const fs = require('fs'), zlib = require('zlib');
const { sub, dot, norm, cross, clamp, normals } = require('./man_shape.js');

function png(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const part = (name, data) => { const b = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc(b), data.length + 8); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw, { level: 5 })), part('IEND', Buffer.alloc(0))]));
}

/* Triangles of m into a buffer; S: per point [x, y, depth, 1/w]; hit(pixel, a, b, c, wa, wb, wc) with weights true in space. */
function raster(F, S, w, h, depth, hit) {
  for (let t = 0; t < F.length; t += 3) {
    const a = F[t] * 4, b = F[t + 1] * 4, c = F[t + 2] * 4; if (S[a + 3] <= 0 || S[b + 3] <= 0 || S[c + 3] <= 0) continue;
    const ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy = S[c + 1], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, wa = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, wb = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, wc = 1 - wa - wb;
      if (wa < -1e-7 || wb < -1e-7 || wc < -1e-7) continue;
      const z = wa * S[a + 2] + wb * S[b + 2] + wc * S[c + 2], i = y * w + x; if (z >= depth[i]) continue; depth[i] = z;
      if (hit) { const qa = wa * S[a + 3], qb = wb * S[b + 3], qc = wc * S[c + 3], s = qa + qb + qc; hit(i, a >> 2, b >> 2, c >> 2, qa / s, qb / s, qc / s); }
    }
  }
}

function draw(list, v, file) {
  const SS = v.ss || 2, w = (v.w || 700) * SS, h = (v.h || 900) * SS, yaw = v.yaw || 0, pitch = v.pitch || 0, fov = v.fov || 20, dist = v.dist || 6, at = v.at || [0, 0.9, 0];
  const fw = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], eye = at.map((q, k) => q - fw[k] * dist), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), foc = h / 2 / Math.tan((fov * Math.PI) / 360);
  const project = (P) => { const S = new Float64Array((P.length / 3) * 4); for (let i = 0, j = 0; i < P.length; i += 3, j += 4) { const x = P[i] - eye[0], y = P[i + 1] - eye[1], z = P[i + 2] - eye[2], q = x * fw[0] + y * fw[1] + z * fw[2]; S[j] = w / 2 + ((x * rt[0] + y * rt[1] + z * rt[2]) / q) * foc; S[j + 1] = h / 2 - ((x * up[0] + y * up[1] + z * up[2]) / q) * foc; S[j + 2] = q; S[j + 3] = q > 0.02 ? 1 / q : -1; } return S; };
  const la = ((v.light === undefined ? -55 : v.light) * Math.PI) / 180, high = v.high === undefined ? 0.55 : v.high, key = norm([-fw[0] * Math.cos(la) + rt[0] * Math.sin(la), high, -fw[2] * Math.cos(la) + rt[2] * Math.sin(la)]);
  // the shadow of that light
  const lr = norm(cross(key, [0, 1, 0])), lu = cross(lr, key), SM = 2048, half = v.half || 1.1, smap = new Float32Array(SM * SM).fill(1e9);
  const lp = (x, y, z) => [SM / 2 + (((x - at[0]) * lr[0] + (y - at[1]) * lr[1] + (z - at[2]) * lr[2]) / half) * (SM / 2), SM / 2 - (((x - at[0]) * lu[0] + (y - at[1]) * lu[1] + (z - at[2]) * lu[2]) / half) * (SM / 2), -((x - at[0]) * key[0] + (y - at[1]) * key[1] + (z - at[2]) * key[2])];
  for (const m of list) { const S = new Float64Array((m.P.length / 3) * 4); for (let i = 0, j = 0; i < m.P.length; i += 3, j += 4) { const q = lp(m.P[i], m.P[i + 1], m.P[i + 2]); S[j] = q[0]; S[j + 1] = q[1]; S[j + 2] = q[2]; S[j + 3] = 1; } raster(m.F, S, SM, SM, smap, null); }
  const depth = new Float64Array(w * h).fill(1e9), pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), col = new Float32Array(w * h * 3);
  for (const m of list) {
    const N = m.N || (m.N = normals(m.P, m.F)), P = m.P, C = m.C, tone = m.tone === undefined ? 0.62 : m.tone;
    raster(m.F, project(P), w, h, depth, (i, a, b, c, wa, wb, wc) => { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[a * 3 + k] * wa + P[b * 3 + k] * wb + P[c * 3 + k] * wc; nor[i * 3 + k] = N[a * 3 + k] * wa + N[b * 3 + k] * wb + N[c * 3 + k] * wc; col[i * 3 + k] = C ? C[a * 3 + k] * wa + C[b * 3 + k] * wb + C[c * 3 + k] * wc : tone; } });
  }
  const px = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (depth[i] > 1e8) { const g = v.back === undefined ? 0.035 : v.back; px[i * 3] = px[i * 3 + 1] = px[i * 3 + 2] = g; continue; }
    const P = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]; let N = norm([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]); const V = norm(sub(eye, P)), away = dot(N, V) < 0; if (away) N = N.map((q) => -q);
    // shut in: what stands nearer round it on the picture
    let shut = 0; const reach = (0.022 / depth[i]) * foc; for (let k = 0; k < 14; k++) { const a = k * 2.399, r = reach * Math.sqrt((k + 0.5) / 14) * (k & 1 ? 1 : 2.4), X = Math.round(x + Math.cos(a) * r), Y = Math.round(y + Math.sin(a) * r); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (depth[j] > 1e8) continue; const e = [pos[j * 3] - P[0], pos[j * 3 + 1] - P[1], pos[j * 3 + 2] - P[2]], l = Math.hypot(...e) || 1e-6, up_ = dot(e, N) / l; shut += clamp(up_ * 1.25 - 0.1, 0, 1) * clamp(1.6 - l / 0.055, 0, 1); }
    const ao = clamp(1 - (shut / 14) * 1.7, 0.12, 1), q = lp(P[0] + N[0] * 0.003, P[1] + N[1] * 0.003, P[2] + N[2] * 0.003); let lit = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = Math.round(q[0] + a * 1.5), Y = Math.round(q[1] + b * 1.5); lit += X < 0 || Y < 0 || X >= SM || Y >= SM || smap[Y * SM + X] > q[2] - 0.0025 ? 1 : 0; }
    const nl = Math.max(0, dot(N, key)), side = norm([rt[0] * 0.9 - fw[0] * 0.25, 0.15, rt[2] * 0.9 - fw[2] * 0.25]), H = norm(key.map((a, k) => a + V[k])), e = Math.pow(1 - Math.max(0, dot(N, V)), 3);
    const light = v.flat ? 0.25 + 0.75 * Math.max(0, dot(N, V)) : (nl * lit) / 9 * 0.95 + (0.11 + 0.10 * N[1]) * ao + 0.17 * Math.max(0, dot(N, side)) * ao + 0.05 * Math.max(0, dot(N, V)) * ao + (0.10 * e * ao), gl = v.flat ? 0 : (0.10 * Math.pow(Math.max(0, dot(N, H)), 40) * lit) / 9;
    for (let k = 0; k < 3; k++) px[i * 3 + k] = away && v.holes ? (k ? 0 : 0.6) : col[i * 3 + k] * light * (v.flat ? 1 : mixAo(ao)) + gl;
  }
  const W = w / SS, H = h / SS, out = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) { let s = 0; for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) s += px[((y * SS + b) * w + x * SS + a) * 3 + k]; out[(y * W + x) * 3 + k] = Math.round(255 * Math.pow(clamp(s / (SS * SS), 0, 1), 1 / 2.2)); }
  png(file, W, H, out);
}
const mixAo = (a) => 0.35 + 0.65 * a;

module.exports = { draw, png };
