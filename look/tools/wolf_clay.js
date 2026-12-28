/* Grey clay pictures of the wolf, drawn without a graphics card: no fur, no cloth, one strong side light
 * with its shadow, a little fill. For judging the form.
 *   node look/tools/wolf_clay.js <folder> [view,view...] [--mesh <draft.js>] [--maps <folder of raw pictures>]
 * It plays js/wolf.js to take up each posture and skins the mesh as the shader does. The baked normals and
 * occlusion are used when the raw pictures of the last bake are at hand (default: the bake's temporary folder). */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), os = require('os');

/* js/wolf.js at play without a card, on the baked body or on a draft of it; play(seconds, input) moves him. */
function load(meshFile) {
  const win = { LOOK: { light: {} } };
  const box = { window: win, Math, atob: (s) => Buffer.from(s, 'base64').toString('binary'), Float32Array, Uint8Array, Uint16Array, Uint32Array, Int16Array, Int8Array, Object, console };
  vm.createContext(box);
  for (const f of [path.resolve(meshFile || path.join(__dirname, '..', 'js', 'wolf_mesh.js')), path.join(__dirname, '..', 'js', 'wolf.js')]) vm.runInContext(fs.readFileSync(f, 'utf8'), box, { filename: f });
  const wolf = win.LOOK.wolf, street = { collide: (x, z) => [x, z] };
  const noCard = new Proxy(() => {}, { get: () => noCard, apply: () => noCard }); // whatever is asked of it, it does nothing
  wolf.init({ gl: noCard, G: noCard });
  const play = (seconds, input) => { for (let i = 0; i < seconds * 60; i++) wolf.update(1 / 60, Object.assign({ move: [0, 0], run: false, upright: false, camYaw: 0 }, input), street); };
  return { wolf, play, meta: { near: win.LOOK.wolfMesh.maps, head: win.LOOK.wolfMesh.headMaps } };
}
module.exports = { load, skin };
if (require.main !== module) return;

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const { wolf, play, meta } = load(opt('--mesh', null)), mapDir = opt('--maps', path.join(os.tmpdir(), 'werwolf-wolf-bake'));
const out = path.resolve(args[0] || '.'), names = (args[1] || 'image,side4,front4,back4,side2,front2,back2').split(',');
const raw = (m, name) => (m && fs.existsSync(path.join(mapDir, name + 'normal.rgb')) ? { size: m.size, normal: fs.readFileSync(path.join(mapDir, name + 'normal.rgb')), detail: fs.readFileSync(path.join(mapDir, name + 'detail.rgb')) } : null);
const pictures = { near: raw(meta.near, ''), head: raw(meta.head, 'head-') };

// ---- Postures and cameras ---------------------------------------------------------------------------
/* pose: how to get there. cam: [yaw, pitch, distance, height looked at, side shift, forward shift, vertical angle, lens shift].
 * yaw 0 looks the way he faces (from behind), pi from in front; -pi/2 looks from his right side. */
const POSE = {
  sheet: () => { wolf.place(0, 0, 0); play(2.5, { upright: true }); wolf.inside().square(); },
  bind: () => { wolf.place(0, 0, 0); play(0.1); const d = wolf.inside().boneData; for (let i = 0; i < d.length; i++) d[i] = i % 8 === 3 ? 1 : 0; }, // as sculpted: what is wrong here is form, not movement
  image: () => { wolf.place(0, 0, 0, true); play(0.1); },
  four: () => { wolf.place(0, 0, 0); play(2); },
  two: () => { wolf.place(0, 0, 0); play(2.5, { upright: true }); },
  walk: () => { wolf.place(0, 0, 0); play(1.35, { move: [0, -1] }); },
  run1: () => { wolf.place(0, 0, 0); play(1.6, { move: [0, -1], run: true }); },
  run2: () => { wolf.place(0, 0, 0); play(1.75, { move: [0, -1], run: true }); },
  walk2: () => { wolf.place(0, 0, 0); play(2.0, { move: [0, -1], upright: true }); },
  run3: () => { wolf.place(0, 0, 0); play(2.0, { move: [0, -1], upright: true, run: true }); },
  rise: () => { wolf.place(0, 0, 0); play(2); play(0.22, { upright: true }); },
  crouch: () => { wolf.place(0, 0, 0); play(2, { upright: true }); play(0.25); },
};
const W = 1100, HT = 900;
const cam = (yaw, pitch, dist, y, o) => Object.assign({ yaw, pitch, dist, at: [0, y, 0], fov: 34, w: W, h: HT }, o);
const R = Math.PI / 2;
const VIEWS = {
  // as on the character sheet: from far off, looking straight ahead
  sfront: ['sheet', cam(Math.PI, 0.0, 9, 1.0, { fov: 15.5 })], sside: ['sheet', cam(-R, 0.0, 9, 1.0, { fov: 15.5 })], sback: ['sheet', cam(0, 0.0, 9, 1.0, { fov: 15.5 })], sthree: ['sheet', cam(Math.PI + 0.62, 0.0, 9, 1.0, { fov: 15.5 })], sthreeb: ['sheet', cam(-0.62, 0.0, 9, 1.0, { fov: 15.5 })],
  bind: ['bind', cam(0.35, 0.1, 4.0, 0.8)], bindseat: ['bind', cam(0.3, 0.1, 1.8, 0.9, { at: [0, 0.95, 0.25] })], seat: ['sheet', cam(0.45, 0.05, 1.9, 1.05)], seat4: ['four', cam(0.3, 0.12, 2.2, 0.72, { at: [0, 0.75, 0.4] })],
  behind4: ['four', cam(0, 0.16, 3.5, 0.72)], roof: ['four', cam(-0.95, 0.22, 3.0, 0.72)],
  image: ['image', cam(-1.02, 0.0, 2.2, 0.6, { at: [0.345, 0.60, -0.563], fov: 46, w: 1254, h: 706, shift: 0.2 })], // the page's opening view
  side4: ['four', cam(-R, 0.05, 3.6, 0.72)], front4: ['four', cam(Math.PI - 0.35, 0.08, 3.5, 0.72)], back4: ['four', cam(0.35, 0.16, 3.5, 0.72)],
  side2: ['two', cam(-R, 0.03, 4.0, 1.03)], front2: ['two', cam(Math.PI - 0.12, 0.03, 4.0, 1.03)], back2: ['two', cam(0.12, 0.08, 4.0, 1.03)],
  three2: ['two', cam(Math.PI + 0.75, 0.05, 4.0, 1.03)], three4: ['four', cam(-2.3, 0.08, 3.4, 0.72)],
  head: ['image', cam(-2.0, 0.02, 1.25, 1.0, { at: 'head', fov: 30 })], headf: ['image', cam(Math.PI, 0.0, 1.25, 1.0, { at: 'head', fov: 30 })], headl: ['four', cam(R, 0.0, 1.25, 1.0, { at: 'head', fov: 30 })],
  foot: ['image', cam(-2.05, 0.12, 1.15, 0.2, { at: [0.33, 0.2, 0.15], fov: 36 })], foot2: ['image', cam(-0.95, 0.10, 1.15, 0.2, { at: [0.33, 0.2, 0.18], fov: 36 })],
  hand: ['image', cam(2.55, 0.30, 1.0, 0.12, { at: 'handR', fov: 36 })], hand2: ['image', cam(R * 1.05, 0.20, 1.0, 0.12, { at: 'handR', fov: 36 })],
  walk: ['walk', cam(-R, 0.05, 3.8, 0.75)], run1: ['run1', cam(-R, 0.05, 4.0, 0.75)], run2: ['run2', cam(-R, 0.05, 4.0, 0.75)], walk2: ['walk2', cam(-R, 0.05, 4.2, 1.0)], run3: ['run3', cam(-R, 0.05, 4.2, 1.0)], rise: ['rise', cam(-R, 0.05, 4.0, 0.85)], crouch: ['crouch', cam(-R, 0.05, 4.0, 0.9)],
  runf: ['run1', cam(Math.PI - 0.5, 0.1, 3.8, 0.75)], runb: ['run2', cam(0.5, 0.2, 3.8, 0.75)],
};

// ---- Skinning as the shader does it -----------------------------------------------------------------
function skin(mesh, inside, claw) {
  const n = mesh.pos.length / 3, B = inside.boneData, P = new Float32Array(n * 3), N = new Float32Array(n * 3), Q = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const a = mesh.bone[i * 4] * 8, b = mesh.bone[i * 4 + 1] * 8, c = mesh.bone[i * 4 + 2] * 8, wa = mesh.wt[i * 4] / 255;
    const wb = (mesh.wt[i * 4 + 1] / 255) * (B[a] * B[b] + B[a + 1] * B[b + 1] + B[a + 2] * B[b + 2] + B[a + 3] * B[b + 3] < 0 ? -1 : 1), wc = (mesh.wt[i * 4 + 2] / 255) * (B[a] * B[c] + B[a + 1] * B[c + 1] + B[a + 2] * B[c + 2] + B[a + 3] * B[c + 3] < 0 ? -1 : 1);
    const q = [0, 0, 0, 0], d = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) { q[k] = B[a + k] * wa + B[b + k] * wb + B[c + k] * wc; d[k] = B[a + 4 + k] * wa + B[b + 4 + k] * wb + B[c + 4 + k] * wc; }
    const l = Math.hypot(...q); for (let k = 0; k < 4; k++) { q[k] /= l; d[k] /= l; }
    const turn = (x, y, z) => { const tx = q[1] * z - q[2] * y + q[3] * x, ty = q[2] * x - q[0] * z + q[3] * y, tz = q[0] * y - q[1] * x + q[3] * z; return [x + 2 * (q[1] * tz - q[2] * ty), y + 2 * (q[2] * tx - q[0] * tz), z + 2 * (q[0] * ty - q[1] * tx)]; };
    let x = mesh.pos[i * 3], y = mesh.pos[i * 3 + 1], z = mesh.pos[i * 3 + 2];
    if (claw) { x += mesh.flow[i * 4] * claw; y += mesh.flow[i * 4 + 1] * claw; z += mesh.flow[i * 4 + 2] * claw; }
    const r = turn(x, y, z);
    P[i * 3] = r[0] + 2 * (q[3] * d[0] - d[3] * q[0] + q[1] * d[2] - q[2] * d[1]);
    P[i * 3 + 1] = r[1] + 2 * (q[3] * d[1] - d[3] * q[1] + q[2] * d[0] - q[0] * d[2]);
    P[i * 3 + 2] = r[2] + 2 * (q[3] * d[2] - d[3] * q[2] + q[0] * d[1] - q[1] * d[0]);
    N.set(turn(mesh.nor[i * 3], mesh.nor[i * 3 + 1], mesh.nor[i * 3 + 2]), i * 3);
    Q.set(q, i * 4);
  }
  return { P, N, Q, mesh };
}

// ---- Drawing ----------------------------------------------------------------------------------------
/* Triangles of `m` into a buffer w x h; project(x, y, z) -> [sx, sy, depth, 1/w]; hit(i, a, b, c, wa, wb, wc). */
function raster(m, w, h, depth, project, hit) {
  const { P, mesh } = m, n = P.length / 3, S = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) S.set(project(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), i * 4);
  const idx = mesh.idx;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 4, b = idx[t + 1] * 4, c = idx[t + 2] * 4;
    if (S[a + 3] <= 0 || S[b + 3] <= 0 || S[c + 3] <= 0) continue;
    const ax = S[a], ay = S[a + 1], bx = S[b], by = S[b + 1], cx = S[c], cy = S[c + 1], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (area === 0) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, wa = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, wb = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, wc = 1 - wa - wb;
      if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
      const z = wa * S[a + 2] + wb * S[b + 2] + wc * S[c + 2], i = y * w + x;
      if (z >= depth[i]) continue;
      depth[i] = z;
      if (hit) { const qa = wa * S[a + 3], qb = wb * S[b + 3], qc = wc * S[c + 3], s = qa + qb + qc; hit(i, idx[t], idx[t + 1], idx[t + 2], qa / s, qb / s, qc / s); }
    }
  }
}
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sample = (tex, size, u, v, out) => {
  const x = Math.min(size - 1.001, Math.max(0, u * size - 0.5)), y = Math.min(size - 1.001, Math.max(0, v * size - 0.5)), ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy;
  for (let k = 0; k < 3; k++) { const at = (i, j) => tex[(j * size + i) * 3 + k]; out[k] = ((at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx) * (1 - fy) + (at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx) * fy) / 255; }
  return out;
};

function picture(view) {
  const [pose, c] = VIEWS[view];
  POSE[pose]();
  const inside = wolf.inside();
  const body = skin(inside.near, inside), face = skin(inside.head, inside), hard = skin(inside.bits, inside, inside.claw), all = [body, face, hard];
  let at = Array.isArray(c.at) ? [c.at[0] + wolf.state.x, c.at[1], c.at[2] + wolf.state.z] : c.at; // the camera goes with him
  if (at === 'head') { const b = inside.rig.bones[inside.rig.index.head]; const m = skin({ pos: [b.tail[0] * 0.45 + b.head[0] * 0.55, b.head[1], b.tail[2] * 0.45 + b.head[2] * 0.55], nor: [0, 1, 0], bone: [inside.rig.index.head, 0, 0, 0], wt: [255, 0, 0, 0] }, inside); at = [...m.P]; }
  if (at === 'handR') { const t = wolf.state.limbs[1].at; at = [t[0] - 0.02, 0.11, t[2] + 0.1]; }
  const SS = 2, w = c.w * SS, h = c.h * SS;
  const fw = [Math.sin(c.yaw) * Math.cos(c.pitch), -Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)];
  const eye = at.map((v, k) => v - fw[k] * c.dist); eye[1] = Math.max(eye[1], 0.08);
  const rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), foc = h / 2 / Math.tan((c.fov * Math.PI) / 360);
  const project = (x, y, z) => { const d = [x - eye[0], y - eye[1], z - eye[2]], zz = dot(d, fw); if (zz < 0.05) return [0, 0, 0, -1]; return [w / 2 + (dot(d, rt) / zz) * foc, h / 2 * (1 + (c.shift || 0)) - (dot(d, up) / zz) * foc, -1 / zz, 1 / zz]; };
  // the light: strong, from one side, a little above and toward the viewer's side
  const key = norm([rt[0] * -0.80 + fw[0] * -0.20, 0.62, rt[2] * -0.80 + fw[2] * -0.20]);
  const lr = norm(cross(key, [0, 1, 0])), lu = cross(lr, key), SM = 2048, half = 1.7, centre = [wolf.state.x, 0.8, wolf.state.z - 0.1];
  const lproj = (x, y, z) => { const d = [x - centre[0], y - centre[1], z - centre[2]]; return [SM / 2 + (dot(d, lr) / half) * SM / 2, SM / 2 - (dot(d, lu) / half) * SM / 2, -dot(d, key), 1]; };
  const smap = new Float32Array(SM * SM).fill(1e9);
  for (const m of all) raster(m, SM, SM, smap, lproj, null);
  const lit = (P, N) => {
    const q = lproj(P[0] + N[0] * 0.012, P[1] + N[1] * 0.012, P[2] + N[2] * 0.012);
    let s = 0;
    for (let j = -2; j <= 2; j += 2) for (let i = -2; i <= 2; i += 2) { const x = (q[0] + i) | 0, y = (q[1] + j) | 0; s += x < 0 || y < 0 || x >= SM || y >= SM || q[2] - 0.006 <= smap[y * SM + x] ? 1 : 0; }
    return s / 9;
  };
  const depth = new Float32Array(w * h).fill(1e9), col = new Float32Array(w * h).fill(-1);
  const tn = [0, 0, 0], td = [0, 0, 0];
  const shade = (P, N, ao, albedo, spec) => {
    const V = norm([eye[0] - P[0], eye[1] - P[1], eye[2] - P[2]]), nl = Math.max(dot(N, key), 0), sh = nl > 0 ? lit(P, N) : 0;
    const hv = norm([key[0] + V[0], key[1] + V[1], key[2] + V[2]]);
    const sky = 0.5 + 0.5 * N[1], fill = Math.max(dot(N, norm([V[0] + rt[0] * 0.6, V[1], V[2] + rt[2] * 0.6])), 0);
    return albedo * (nl * sh * 1.55 + (0.085 + 0.10 * sky + 0.075 * fill) * ao) + Math.pow(Math.max(dot(N, hv), 0), 30) * spec * sh;
  };
  for (const m of all) {
    const mesh = m.mesh, maps = m === body ? pictures.near : m === face ? pictures.head : null;
    raster(m, w, h, depth, project, (i, a, b, cc, wa, wb, wc) => {
      const mixv = (arr, k, s) => wa * arr[a * s + k] + wb * arr[b * s + k] + wc * arr[cc * s + k];
      const P = [mixv(m.P, 0, 3), mixv(m.P, 1, 3), mixv(m.P, 2, 3)];
      let N = norm([mixv(m.N, 0, 3), mixv(m.N, 1, 3), mixv(m.N, 2, 3)]), ao = mixv(mesh.wt, 3, 4) / 255;
      ao = ao * ao * 0.55 + 0.45;
      let albedo = 0.46, spec = 0.10;
      const kind = mesh.bone[a >= 0 ? a * 4 + 3 : 0];
      if (maps && mesh.uv) {
        const u = mixv(mesh.uv, 0, 2) / 65535, v = mixv(mesh.uv, 1, 2) / 65535;
        sample(maps.normal, maps.size, u, v, tn); sample(maps.detail, maps.size, u, v, td);
        // the difference was taken in the bind pose: carry it with the turn of the nearest corner
        const k = wa > wb && wa > wc ? a : wb > wc ? b : cc, q = [m.Q[k * 4], m.Q[k * 4 + 1], m.Q[k * 4 + 2], m.Q[k * 4 + 3]];
        const x = tn[0] * 2 - 1, y = tn[1] * 2 - 1, z = tn[2] * 2 - 1;
        const tx = q[1] * z - q[2] * y + q[3] * x, ty = q[2] * x - q[0] * z + q[3] * y, tz = q[0] * y - q[1] * x + q[3] * z;
        N = norm([N[0] + x + 2 * (q[1] * tz - q[2] * ty), N[1] + y + 2 * (q[2] * tx - q[0] * tz), N[2] + z + 2 * (q[0] * ty - q[1] * tx)]);
        ao *= td[0] * td[0] * 0.8 + 0.2;
        albedo *= 0.8 + 0.4 * td[2];
      }
      if (kind === 4) { albedo = 0.55; spec = 0.25; } else if (kind === 5) { albedo = 0.16; spec = 0.5; } else if (kind === 6) { col[i] = 0.62; return; } else if (kind === 7) albedo = 0.3;
      col[i] = shade(P, N, ao, albedo, spec);
    });
  }
  // the floor, and the backdrop
  const png = Buffer.alloc((c.w * 3 + 1) * c.h);
  const contact = wolf.state.limbs.filter((l) => l.at[1] < 0.05).map((l) => l.at);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (col[i] >= 0) continue;
    const d = norm([0, 1, 2].map((k) => fw[k] + (rt[k] * (x + 0.5 - w / 2) - up[k] * (y + 0.5 - (h / 2) * (1 + (c.shift || 0)))) / foc));
    const t = d[1] < -1e-4 ? -eye[1] / d[1] : -1;
    let v = 0.028;
    if (t > 0 && t < 30) {
      const P = [eye[0] + d[0] * t, 0, eye[2] + d[2] * t];
      let shut = 1; for (const q of contact) { const r = Math.hypot(P[0] - q[0], P[2] - q[2] - 0.0) / 0.22; if (r < 1) shut *= 1 - 0.5 * (1 - r) * (1 - r); }
      const f = Math.max(0, 1 - Math.hypot(P[0] - wolf.state.x, P[2] - wolf.state.z) / 4);
      v = 0.028 + f * shut * (0.05 + 0.13 * lit(P, [0, 1, 0]));
    }
    col[i] = v;
  }
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    let s = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) s += Math.pow(Math.min(col[(y * SS + j) * w + x * SS + i], 1), 1 / 2.2);
    const v = Math.round((s / (SS * SS)) * 255), o = y * (c.w * 3 + 1) + 1 + x * 3;
    png[o] = png[o + 1] = png[o + 2] = v;
  }
  return writePng(c.w, c.h, png);
}

function writePng(w, h, raw) {
  const table = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (type, data) => { const o = Buffer.alloc(12 + data.length); o.writeUInt32BE(data.length, 0); o.write(type, 4); data.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + data.length)), 8 + data.length); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(out, { recursive: true });
for (const name of names) {
  if (!VIEWS[name]) throw new Error('no view ' + name + '; there are ' + Object.keys(VIEWS).join(' '));
  const file = path.join(out, name + '.png');
  fs.writeFileSync(file, picture(name));
  console.log(file);
}
