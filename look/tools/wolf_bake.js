/* Makes the wolf's body and writes look/js/wolf_mesh.js. Run again after any change to the sculpture:
 *   devguard slot -- node look/tools/wolf_bake.js
 * Two levels. The detailed form is the distance field of tools/wolf_sculpt.js (muscles, bones, sinews) and
 * tools/wolf_head.js, with the fine relief of tools/wolf_detail.js on it. The drawn form is that field turned into
 * triangles and thinned (near for the eye, coarse for shadows and the mirror), with skin weights, the coat of
 * tools/wolf_coat.js, claws and teeth, and pictures baked from the detailed form: the difference of its normals from
 * the mesh's (in the bind pose's axes); occlusion, fur cover (for the head how wet) and tone; for the head its
 * colours too. Body and head are two meshes with pictures of their own. Takes a few minutes and at most four
 * processor threads; needs ffmpeg to pack the pictures as WebP.
 *   --head              only the head, teeth and eyes; the body stays as it is: under a minute
 *   --rough             with pictures of half the size, to look at a change: never to be committed
 *   --draft <file.js>   a quick look at the sculpture: coarse grid, not thinned, no pictures, written to <file.js>
 *   --coat              only the fur of tools/wolf_coat.js on body and head as they are: seconds; the pictures keep the old one */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const S = require('./wolf_sculpt.js'), H = require('./wolf_head.js');
const { J, B, BONES, sub, dot, len, norm, clamp, smooth } = S;

const THREADS = 4;
const formOf = (name) => (name === 'head' ? H.sculptHead() : S.sculptBody());

/* What the head is coloured like, linear: the skin under the hair, and nose, lips, gums, rims of the eyes and the
 * hollow of the ears, which are bare. Returns [r, g, b, how wet]. */
function headColour(q, tag, tone, fine, noise, vein) {
  const [x, y, z] = q, mottle = noise(x * 70, y * 70, z * 70), small = noise(x * 230, y * 230, z * 230), by = (c, k) => c.map((v) => v * k);
  if (tag === H.NOSE) return [...by([0.0085, 0.0068, 0.0064], 0.75 + 0.5 * mottle), 1];
  if (tag === H.LIP) return [...by([0.0150, 0.0100, 0.0092], 0.55 + 0.9 * mottle), 0.72];
  if (tag === H.LID) return [...by([0.0090, 0.0068, 0.0062], 0.6 + 0.8 * mottle), 0.62];
  if (tag === H.GUM) { const dark = smooth(0.50, 0.68, mottle); return [...[0, 1, 2].map((i) => [0.120, 0.034, 0.030][i] * (1 - dark) + [0.030, 0.014, 0.013][i] * dark), 0.95]; }
  if (tag === H.MOUTH) { const f = J.head[2] - z, deep = smooth(0.12, 0.04, f); return [...by([0.095, 0.026, 0.023], (0.65 + 0.7 * mottle) * (1 - 0.85 * deep)), 0.95]; }
  if (tag === H.EARIN) { const v = vein(x * 34 + 3, y * 24, z * 34, 0.10); return [...by([0.054, 0.032, 0.027], (0.55 + 0.6 * mottle) * (1 - 0.30 * v) * (0.75 + 0.5 * small)), 0.30]; }
  // hair that lies too close for tufts to show: dark between, as light as the coat there along the hairs
  const k = 0.35 + 0.65 * smooth(0.20, 0.75, fine), light = tone < 0.5 ? [0.0100 + 0.128 * tone, 0.0096 + 0.0948 * tone, 0.0106 + 0.0728 * tone] : [0.074 + 0.152 * (tone - 0.5), 0.057 + 0.142 * (tone - 0.5), 0.047 + 0.130 * (tone - 0.5)]; // as FUR in js/wolf.js
  const deep = 0.35 + 0.65 * smooth(0.18, 0.50, tone); // under the dark long locks it is as dark as their roots, or the skull shows between them
  return [...light.map((v, i) => ([0.0050, 0.0045, 0.0044][i] * (1 - k) + v * k) * deep), 0.05];
}

// ---- One texel of the pictures (runs in the workers) ------------------------------------------------
/* Rows [y0, y1) of the two pictures for one part (body or jaw). */
function bakeRows(part, rows) {
  const { height, headHeight, noise, vein, streaks } = require('./wolf_detail.js');
  const { pos, nor, uv, faces, flow, fur, veins, tone, normal, detail, colour, cover, map: MAP } = part, face = part.name === 'head';
  const groups = formOf(part.name), F = face ? S.field(groups, 0.03, 0.05) : S.field(groups, 0.06, 0.11), Wide = S.field(groups, 0.08, 0.14);
  const step = face ? 0.0008 : 0.0016, reach = face ? [0.004, 0.010, 0.022, 0.045, 0.08] : [0.007, 0.018, 0.038, 0.07, 0.12];
  const nf = faces.length / 3;
  for (let t = 0; t < nf; t++) {
    const a = faces[t * 3], b = faces[t * 3 + 1], c = faces[t * 3 + 2];
    const ax = uv[a * 2], ay = uv[a * 2 + 1], bx = uv[b * 2], by = uv[b * 2 + 1], cx = uv[c * 2], cy = uv[c * 2 + 1];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(MAP - 1, Math.ceil(Math.max(ax, bx, cx) + 1));
    const y0 = Math.floor(Math.min(ay, by, cy) - 1), y1 = Math.ceil(Math.max(ay, by, cy) + 1);
    for (let y = Math.max(y0, 0); y <= Math.min(y1, MAP - 1); y++) {
      if (!rows(y)) continue;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        let wa = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, wb = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area, wc = 1 - wa - wb;
        // how far outside the triangle, in texels: a little beyond counts, so that no seam shows
        const edge = (w, ex, ey) => (w < 0 ? -w * Math.abs(area) / (Math.hypot(ex, ey) || 1) : 0);
        const out = Math.max(edge(wa, cx - bx, cy - by), edge(wb, ax - cx, ay - cy), edge(wc, bx - ax, by - ay));
        if (out > 1.0) continue;
        const i = y * MAP + x, rank = out === 0 ? 2 : 1;
        if (cover[i] >= rank) continue;
        cover[i] = rank;
        const mixv = (arr, k, n) => wa * arr[a * n + k] + wb * arr[b * n + k] + wc * arr[c * n + k];
        const p = [mixv(pos, 0, 3), mixv(pos, 1, 3), mixv(pos, 2, 3)], n = norm([mixv(nor, 0, 3), mixv(nor, 1, 3), mixv(nor, 2, 3)]);
        // down (or up) to the sculpted surface along the normal
        let s = 0;
        const at = (s) => F(p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s);
        const f0 = at(0), dir = f0 > 0 ? -1 : 1;
        for (let k = 1, prev = f0; k <= 8; k++) {
          const next = at(dir * k * step);
          if ((next > 0) !== (f0 > 0)) { s = dir * (k - 1 + prev / (prev - next)) * step; break; }
          prev = next;
        }
        const q = [p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s];
        const fl = norm([mixv(flow, 0, 3), mixv(flow, 1, 3), mixv(flow, 2, 3)]), fr = wa * fur[a] + wb * fur[b] + wc * fur[c], ve = wa * veins[a] + wb * veins[b] + wc * veins[c];
        const tag = face ? H.matter(F.near(q[0], q[1], q[2]), q, n) : 0, relief = face ? (X, Y, Z) => headHeight(X, Y, Z, tag, fl) : (X, Y, Z) => height(X, Y, Z, fl, fr, ve);
        // the normal of the detailed surface: the field less the fine relief, felt at four points round q
        const E = face ? 0.0006 : 0.0011, K = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
        let gx = 0, gy = 0, gz = 0;
        for (const k of K) {
          const X = q[0] + k[0] * E, Y = q[1] + k[1] * E, Z = q[2] + k[2] * E, v = F(X, Y, Z) - relief(X, Y, Z);
          gx += k[0] * v; gy += k[1] * v; gz += k[2] * v;
        }
        let g = norm([gx, gy, gz]);
        if (dot(g, n) < -0.2) g = n;
        normal[i * 3] = Math.round(clamp(0.5 + (g[0] - n[0]) * 0.5, 0, 1) * 255);
        normal[i * 3 + 1] = Math.round(clamp(0.5 + (g[1] - n[1]) * 0.5, 0, 1) * 255);
        normal[i * 3 + 2] = Math.round(clamp(0.5 + (g[2] - n[2]) * 0.5, 0, 1) * 255);
        // shade: how closed in the point is, near and far
        let o = 0, sum = 0, w = 1;
        for (const d of reach) { o += w * clamp((d - Wide(q[0] + g[0] * 0.35 * d + n[0] * 0.65 * d, q[1] + g[1] * 0.35 * d + n[1] * 0.65 * d, q[2] + g[2] * 0.35 * d + n[2] * 0.65 * d)) / d, 0, 1); sum += w; w *= 0.8; }
        const h = relief(q[0], q[1], q[2]);
        detail[i * 3] = Math.round(clamp(1 - (o / sum) * 1.45, 0, 1) * 255);
        if (face) {
          const paint = headColour(q, tag, wa * tone[a] + wb * tone[b] + wc * tone[c], streaks(q[0], q[1], q[2], fl, 300, 0.12), noise, vein);
          for (let k = 0; k < 3; k++) colour[i * 3 + k] = Math.round(Math.sqrt(clamp(paint[k] * 5, 0, 1)) * 255); // finer steps for the dark: js/wolf.js squares it
          detail[i * 3 + 1] = Math.round(paint[3] * 255); detail[i * 3 + 2] = Math.round(clamp(0.5 + h * 300, 0, 1) * 255);
          continue;
        }
        // cover of fur, broken into locks along the lie
        const cov = clamp((fr - 0.5 + (streaks(q[0], q[1], q[2], fl, 70, 0.15) - 0.5) * 1.1 + (streaks(q[0], q[1], q[2], fl, 190, 0.15) - 0.5) * 0.7) * 2.2 + 0.5, 0, 1);
        detail[i * 3 + 1] = Math.round(cov * smooth(0.02, 0.2, fr) * 255);
        // tone: hollows dark, ridges and worn places paler, the hide a little uneven, never marbled
        const blotch = noise(q[0] * 16, q[1] * 16, q[2] * 16) * 0.6 + noise(q[0] * 47, q[1] * 47, q[2] * 47) * 0.4;
        detail[i * 3 + 2] = Math.round(clamp(0.5 + h * 85 + (blotch - 0.5) * 0.15, 0, 1) * 255);
      }
    }
  }
}

if (!isMainThread) {
  bakeRows(workerData.part, (y) => (y >> 4) % THREADS === workerData.index);
  parentPort.postMessage('done');
} else main().catch((e) => { console.error(e); process.exitCode = 1; });

// ---- The mesh ---------------------------------------------------------------------------------------
async function main() {
  const { nets, thinner, unwrap } = require('./wolf_mesher.js');
  const { coat, coatHead, MAT, LOCK } = require('./wolf_coat.js');
  const meshFile = path.join(__dirname, '..', 'js', 'wolf_mesh.js'), before = () => { const text = fs.readFileSync(meshFile, 'utf8'), from = text.indexOf('= {', text.indexOf('wolfMesh')) + 2; return JSON.parse(text.slice(from, text.lastIndexOf(';'))); };
  const write = (file, data) => fs.writeFileSync(file, '/* AUTO-GENERATED by look/tools/wolf_bake.js: do not edit by hand. */\n(window.LOOK = window.LOOK || {}).wolfMesh = ' + JSON.stringify(data) + ';\n');
  const onHead = (groups) => { const near = S.field(groups, 0.03, 0.05).near; return (p, n) => coatHead(p, n, H.matter(near(p[0], p[1], p[2]), p, n), H.carried(p)); };
  /* The fur of a vertex in bytes: length of the short coat, how many long locks, how long, how they stand; and its lie, and how it breathes. */
  const furBytes = (c) => [Math.round((c.fur / 0.064) * 255), Math.round(c.tuft * 255), Math.round((c.tl / LOCK) * 255), Math.round(c.lift * 255)];
  const lieBytes = (c) => [...c.flow.map((x) => Math.round(x * 127)), Math.round(c.breath * 127)];
  if (process.argv.includes('--coat')) {
    const data = before(), face = onHead(formOf('head'));
    const bytes = (s) => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
    for (const m of [data.near, data.coarse, data.head, data.headFar]) {
      const pos = new Int16Array(bytes(m.pos)), nor = new Int8Array(bytes(m.nor)), bone = new Uint8Array(bytes(m.bone)), fur = new Uint8Array(m.verts * 4), lie = new Int8Array(m.verts * 4), tone = new Uint8Array(m.verts);
      for (let i = 0; i < m.verts; i++) {
        const at = (a, s) => [a[i * 3] / s, a[i * 3 + 1] / s, a[i * 3 + 2] / s], p = at(pos, 10000), n = norm(at(nor, 127)), c = m.tone ? face(p, n) : coat(p, n, BONES[bone[i * 4]][0]);
        fur.set(furBytes(c), i * 4); lie.set(lieBytes(c), i * 4); bone[i * 4 + 3] = c.mat; tone[i] = Math.round((c.tone || 0) * 255);
      }
      Object.assign(m, { bone: b64(bone), coat: b64(fur), flow: b64(lie) }, m.tone ? { tone: b64(tone) } : {});
    }
    write(meshFile, data);
    console.log('coat laid anew; run the whole bake before it is committed');
    return;
  }
  const di = process.argv.indexOf('--draft'), draft = di >= 0 ? path.resolve(process.argv[di + 1]) : null;
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), 's ', ...a);

  const near = (a, b, r) => len(sub(a, b)) < r;
  /* cell: of the grid the form is sampled on. near, far: triangles drawn. map: texels across its pictures. weight: how
   * dear a vertex is where it is thinned. texels: how fine the pictures are there. */
  const PARTS = [
    { name: 'body', cell: draft ? 0.0075 : 0.0038, near: 42000, far: 8600, map: 2048,
      weight: (p) => (['L', 'R'].some((s) => near(p, J['tip' + s], 0.14) || near(p, J['knuckle' + s], 0.12) || near(p, J['toe' + s], 0.14) || near(p, J['ball' + s], 0.11)) ? 3 : 1),
      texels: (p) => ([J.tipL, J.tipR, J.ballL, J.ballR, J.knuckleL, J.knuckleR].some((c) => len(sub(p, c)) < 0.2) ? 1.45 : 1) },
    { name: 'head', cell: draft ? 0.0035 : 0.0018, near: 17000, far: 1500, map: 1536,
      weight: (p) => { const f = J.head[2] - p[2]; return [H.eyeOf(-1), H.eyeOf(1)].some((e) => near(p, e.at, 0.026)) ? 14 : near(p, S.h(0, 0.01, 0.236), 0.036) ? 8 : f > 0.06 ? 4 : f < -0.03 && p[1] < J.head[1] + 0.09 ? 0.5 : p[1] > J.head[1] + 0.10 ? 4 : 1; },
      texels: (p) => { const f = J.head[2] - p[2]; return [H.eyeOf(-1), H.eyeOf(1)].some((e) => near(p, e.at, 0.030)) ? 1.8 : f > 0.05 ? 1.25 : f < -0.04 && p[1] < J.head[1] + 0.09 ? 0.45 : 0.9; } },
  ];
  const parts = [];
  for (const spec of PARTS.filter((s) => s.name === 'head' || !process.argv.includes('--head'))) {
    const groups = formOf(spec.name), F = spec.name === 'head' ? S.field(groups, 0.03, 0.05) : S.field(groups, 0.06, 0.11), part = Object.assign({}, spec, { groups, F });
    const dense = nets(F, groups, spec.cell);
    log(spec.name, 'detailed form', dense.faces.length, 'triangles');
    if (draft) part.near = part.far = dense;
    else { const thin = thinner(dense, spec.weight); part.near = thin(spec.near); part.far = thin(spec.far); log(spec.name, 'thinned to', part.near.faces.length, 'and', part.far.faces.length); }
    parts.push(part);
  }

  // ---- what each vertex is ----
  const normalAt = (F, p) => { const e = 0.0035; return norm([F(p[0] + e, p[1], p[2]) - F(p[0] - e, p[1], p[2]), F(p[0], p[1] + e, p[2]) - F(p[0], p[1] - e, p[2]), F(p[0], p[1], p[2] + e) - F(p[0], p[1], p[2] - e)]); };
  /* Skin weights: how near each bone's own flesh is, then smoothed over the skin, more widely round the big joints. */
  function weightsOf(mesh, groups) {
    const nb = BONES.length, nv = mesh.verts.length;
    let W = new Float32Array(nv * nb), next = new Float32Array(nv * nb);
    mesh.verts.forEach((p, i) => {
      const near = new Array(nb).fill(1e9);
      for (const g of groups) for (const s of g.prims) {
        if (s.sub) continue;
        const m = Math.max(s.lo[0] - p[0], p[0] - s.hi[0], s.lo[1] - p[1], p[1] - s.hi[1], s.lo[2] - p[2], p[2] - s.hi[2]);
        if (m > 0.05) continue;
        const d = s.d(p[0], p[1], p[2]);
        // a form that several bones carry belongs to each along its own stretch
        if (s.bones) for (const [b, off] of s.bones(p[0], p[1], p[2])) near[b] = Math.min(near[b], d + off); else near[s.bone] = Math.min(near[s.bone], d);
      }
      const dmin = Math.min(...near), w = near.map((d) => (d > 1e8 ? 0 : Math.exp(-(d - dmin) / 0.009)));
      const t = w.reduce((a, b) => a + b, 0) || 1; W.set(w.map((v) => v / t), i * nb);
    });
    const ring = mesh.verts.map(() => new Set());
    let edges = 0, long = 0;
    for (const f of mesh.faces) for (let k = 0; k < 3; k++) { const a = f[k], b = f[(k + 1) % 3]; ring[a].add(b); ring[b].add(a); edges++; long += len(sub(mesh.verts[a], mesh.verts[b])); }
    const nbs = ring.map((s) => Int32Array.from(s)), rate = (0.013 / (long / edges)) ** 2; // the finer the mesh, the more rounds reach equally far
    const wide = [];
    for (const s of ['L', 'R']) wide.push([J['shoulder' + s], 0.24], [J['hip' + s], 0.20], [J['elbow' + s], 0.11], [J['knee' + s], 0.12], [J['hock' + s], 0.07], [J['wrist' + s], 0.06]);
    wide.push([J.neck, 0.2], [J.waist, 0.2], [J.chest, 0.2]);
    const rounds = mesh.verts.map((p) => Math.max(2, Math.round((wide.some(([c, r]) => len(sub(p, c)) < r) ? 40 : 4) * rate)));
    const most = rounds.reduce((a, b) => Math.max(a, b), 0);
    for (let r = 0; r < most; r++) {
      for (let i = 0; i < nv; i++) {
        const o = i * nb, list = nbs[i], share = 0.5 / list.length;
        if (r >= rounds[i]) { for (let k = 0; k < nb; k++) next[o + k] = W[o + k]; continue; }
        for (let k = 0; k < nb; k++) next[o + k] = W[o + k] * 0.5;
        for (let q = 0; q < list.length; q++) { const a = list[q] * nb; for (let k = 0; k < nb; k++) next[o + k] += W[a + k] * share; }
      }
      [W, next] = [next, W];
    }
    return mesh.verts.map((_, i) => Array.from(W.subarray(i * nb, i * nb + nb)));
  }
  function occlusion(F, p, n) {
    let o = 0, w = 1, s = 0;
    for (const d of [0.012, 0.028, 0.055, 0.10, 0.15]) { o += w * clamp((d - F(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d)) / d, 0, 1); s += w; w *= 0.75; }
    return clamp(1 - (o / s) * 1.35, 0, 1);
  }
  function describe(part, mesh) {
    const face = part.name === 'head' ? onHead(part.groups) : null, Wide = S.field(part.groups, 0.08, 0.16);
    const W = face ? mesh.verts.map((p) => { const w = new Array(BONES.length).fill(0); for (const [b, v] of Object.entries(H.carried(p))) w[B[b]] = v; return w; }) : weightsOf(mesh, part.groups);
    return mesh.verts.map((p, i) => {
      const top = W[i].map((v, b) => [v, b]).sort((a, b) => b[0] - a[0]).slice(0, 3), t = top.reduce((a, b) => a + b[0], 0);
      const n = normalAt(part.F, p), c = face ? face(p, n) : coat(p, n, BONES[top[0][1]][0]);
      const w = top.map((x) => Math.round((x[0] / t) * 255)); w[0] = 255 - w[1] - w[2];
      return { p, n, c, bone: top.map((x) => x[1]), wt: w, ao: occlusion(Wide, p, n) };
    });
  }
  const pack = (out, v) => {
    out.pos.push(...v.p); out.nor.push(...v.n); out.bone.push(...v.bone, v.c.mat); out.wt.push(...v.wt, Math.round(v.ao * 255));
    out.coat.push(...furBytes(v.c)); out.flow.push(...lieBytes(v.c)); out.tone.push(Math.round((v.c.tone || 0) * 255));
  };
  const empty = () => ({ pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], tone: [], uv: [], idx: [] });

  for (const part of parts) {
    const MAP = part.map / (process.argv.includes('--rough') ? 2 : 1), nearV = describe(part, part.near), farV = draft ? nearV : describe(part, part.far);
    part.drawn = empty(); part.coarse = empty();
    for (const v of farV) pack(part.coarse, v);
    for (const f of part.far.faces) part.coarse.idx.push(...f);
    log(part.name, 'weights and coat');

    // ---- unwrapped onto its square ----
    const U = draft ? { from: part.near.verts.map((_, i) => i), uv: part.near.verts.map(() => [0, 0]), faces: part.near.faces, charts: 0, scale: 0 } : unwrap(part.near, nearV.map((v) => v.n), part.texels, MAP), of = (i) => nearV[U.from[i]];
    U.from.forEach((_, i) => { pack(part.drawn, of(i)); part.drawn.uv.push(U.uv[i][0] / MAP, U.uv[i][1] / MAP); });
    for (const f of U.faces) part.drawn.idx.push(...f);
    log(part.name, 'unwrapped:', U.charts, 'charts,', (1000 / U.scale).toFixed(2), 'mm a texel,', U.from.length, 'vertices');
    if (draft) continue;

    // ---- the pictures ----
    const shared = (n) => new Uint8Array(new SharedArrayBuffer(n)), pictures = part.name === 'head' ? ['normal', 'detail', 'colour'] : ['normal', 'detail'], ids = U.from.map((_, i) => i);
    const normal = shared(MAP * MAP * 3), detail = shared(MAP * MAP * 3), colour = shared(MAP * MAP * 3), cover = shared(MAP * MAP);
    for (let i = 0; i < MAP * MAP; i++) { normal[i * 3] = normal[i * 3 + 1] = normal[i * 3 + 2] = 128; detail[i * 3] = 255; detail[i * 3 + 2] = 128; }
    const data = { name: part.name, map: MAP, faces: Int32Array.from(U.faces.flat()), pos: Float64Array.from(ids.flatMap((i) => of(i).p)), nor: Float64Array.from(ids.flatMap((i) => of(i).n)),
      uv: Float64Array.from(U.uv.flat()), flow: Float64Array.from(ids.flatMap((i) => of(i).c.flow)), tone: Float64Array.from(ids, (i) => of(i).c.tone || 0),
      fur: Float64Array.from(ids, (i) => { const c = of(i).c; return c.mat === MAT.FUR ? smooth(0.001, 0.014, c.fur) : 0; }), veins: Float64Array.from(ids, (i) => of(i).c.veins), normal, detail, colour, cover };
    await Promise.all(Array.from({ length: THREADS }, (_, index) => new Promise((ok, bad) => { const w = new Worker(__filename, { workerData: { part: data, index } }); w.on('message', ok); w.on('error', bad); })));
    log(part.name, 'pictures baked');
    // spread every chart's edge outward, so that the smaller copies of the pictures do not take in empty texels
    let front = [];
    for (let i = 0; i < MAP * MAP; i++) if (cover[i]) front.push(i);
    for (let round = 0; round < 8; round++) {
      const next = [];
      for (const i of front) for (const j of [i - 1, i + 1, i - MAP, i + MAP]) {
        if (j < 0 || j >= MAP * MAP || cover[j] || Math.abs((j % MAP) - (i % MAP)) > 1) continue;
        cover[j] = 1; next.push(j);
        for (let k = 0; k < 3; k++) { normal[j * 3 + k] = normal[i * 3 + k]; detail[j * 3 + k] = detail[i * 3 + k]; colour[j * 3 + k] = colour[i * 3 + k]; }
      }
      front = next;
    }
    const tmp = path.join(os.tmpdir(), 'werwolf-wolf-bake');
    fs.mkdirSync(tmp, { recursive: true });
    part.maps = { size: MAP };
    for (const n of pictures) {
      const raw = path.join(tmp, (part.name === 'head' ? 'head-' : '') + n + '.rgb'), packed = raw.replace(/rgb$/, 'webp');
      fs.writeFileSync(raw, Buffer.from({ normal, detail, colour }[n].buffer));
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', MAP + 'x' + MAP, '-i', raw, '-frames:v', '1', '-c:v', 'libwebp', '-quality', n === 'detail' ? '86' : '92', '-compression_level', '6', packed], { stdio: 'inherit' });
      part.maps[n] = 'data:image/webp;base64,' + fs.readFileSync(packed).toString('base64');
    }
    log('pictures packed:', pictures.map((n) => (part.maps[n].length / 1024).toFixed(0)).join(' + '), 'KB as text');
  }

  // ---- claws, teeth, eyes and tongue ----
  const bits = require('./wolf_bits.js');
  const hard = [bits(false), bits(true)];
  log('claws and teeth:', hard.map((b) => b.idx.length / 3).join(' and '), 'triangles');

  const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
  const encode = (o) => {
    const verts = o.pos.length / 3, big = verts > 65535;
    const e = { verts, tris: o.idx.length / 3, pos: b64(Int16Array.from(o.pos, (v) => Math.round(v * 10000))), nor: b64(Int8Array.from(o.nor, (v) => Math.round(v * 127))),
      bone: b64(Uint8Array.from(o.bone)), wt: b64(Uint8Array.from(o.wt)), coat: b64(Uint8Array.from(o.coat)), flow: b64(Int8Array.from(o.flow)), idx: b64(big ? Uint32Array.from(o.idx) : Uint16Array.from(o.idx)) };
    if (big) e.big = true;
    if (o.uv && o.uv.length) e.uv = b64(Uint16Array.from(o.uv, (v) => Math.round(v * 65535)));
    if (o.tone && o.tone.some((v) => v)) e.tone = b64(Uint8Array.from(o.tone)); // only the head's coat is coloured by the place
    return e;
  };
  const [head, body] = [parts.find((p) => p.name === 'head'), parts.find((p) => p.name === 'body')];
  const data = Object.assign(body ? { near: encode(body.drawn), coarse: encode(body.coarse), maps: body.maps || null } : before(), {
    joints: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))])), bones: BONES.map((b) => [b[0], b[1], b[2], b[3]]),
    head: encode(head.drawn), headFar: encode(head.coarse), bits: encode(hard[0]), bitsFar: encode(hard[1]), headMaps: head.maps || null });
  const file = draft || meshFile; write(file, data);
  log('near', data.near.tris + data.head.tris + data.bits.tris, 'triangles (', data.near.verts, '+', data.head.verts, 'vertices ); far', data.coarse.tris + data.headFar.tris + data.bitsFar.tris, ';', (fs.statSync(file).size / 1024).toFixed(0), 'KB', file);
}
