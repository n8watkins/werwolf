/* The people of the lane and the drinkers of the tavern, made once and committed.
 *   node look/tools/street_bake.js                     makes everybody and writes look/js/street_folk.js
 *   node look/tools/street_bake.js --only a,b --into   makes some of them anew and leaves the others as they are
 *   node look/tools/street_bake.js --only a,b --sheet out.png    makes some and draws a plain picture (writes nothing else)
 * With a sheet: --turns 0.35,-1.57, --zoom 5.2, --wide 1700, --far. --pictures: with --into, the shared pictures too.
 * Who they are is in tools/folk_list.js; bodies in folk_body.js, heads and their two shared pictures in folk_head.js, hands in
 * folk_hand.js, hanging clothes in folk_cloth.js, the shared folds in folk_fold.js, triangles in folk_mesh.js. Plain Node, at
 * most four threads, one to two minutes. The page reads the result in js/street_people.js. */
'use strict';
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const B = require('./folk_body.js'), H = require('./folk_head.js'), C = require('./folk_cloth.js'), M = require('./folk_mesh.js');
const { add, sub, mul, dot, len, norm, mix, lerp, smooth, smin, smax, noise, rod, egg, MAT, BONE } = B;

/* How many triangles each part gets, near and far. */
const NEAR = { head: 1300, hand: 620, feet: 380, body: 1950, props: 900, tube: 1550, mantle: 1300, veil: 650, panel: 420 };
const FAR = { head: 370, hand: 72, feet: 50, body: 190, props: 150, tube: 180, mantle: 170, veil: 110, panel: 50 }; // hats, beards and fingers first: what one tells people by
const CELL = { head: 0.0048, handL: 0.0036, handR: 0.0036, feet: 0.0068, body: 0.0092, props: 0.0066 };

/* nets: the two nets that all heads share, near and far, from `template` in folk_head.js. */
function build(o, nets) {
  const J = B.joints(o), L = B.limbs(o, J), hf = J.headFrame, man = o.man !== false, s = J.s, P = J.hips, W = J.waist, Ch = J.chest, N = J.neck;
  const wears = (o.wear || []).map((w) => (Array.isArray(w) ? w[0] : w)), covered = wears.some((w) => ['wimple', 'coif', 'kerchief', 'hood', 'shawl'].includes(w)), face = Object.assign(H.faceOf(o), { flat: covered || o.hair === 'bob' });
  const nb = sub(N, J.head), base = [dot(nb, hf.u) / hf.k, dot(nb, hf.v) / hf.k, dot(nb, hf.w) / hf.k];
  const groups = { head: [], handL: [], handR: [], feet: [], body: [], props: [] };
  const item = (g, mat, bind, field, soft) => groups[g].push({ mat, bind, field, soft });

  // ---- How each point follows the bones: [bone, bone, share of the second]
  const wTorso = (x, y) => [BONE.hips, BONE.chest, smooth(P[1] - 0.02, Ch[1] - 0.03, y)], wNeck = (x, y) => [BONE.chest, BONE.head, smooth(N[1] + 0.005, N[1] + 0.085, y)];
  const wArm = (n) => { const S = J['shoulder' + n], E = J['elbow' + n], w = J['wrist' + n], u = norm(sub(E, S)), f = norm(sub(w, E)), a = BONE['arm' + n], b = BONE['fore' + n]; return (x, y, z) => { const p = [x, y, z], t = dot(sub(p, E), f), v = dot(sub(p, S), u), past = dot(sub(p, E), u); if (t > -0.045 && past > -0.05) return [a, b, smooth(-0.045, 0.045, t)]; return [BONE.chest, a, smooth(-0.02, 0.09, v)]; }; };
  const wLeg = (n) => { const h = J['hip' + n], k = J['knee' + n], a = J['ankle' + n], t = BONE['thigh' + n], q = BONE['shin' + n], f = BONE['foot' + n]; return (x, y) => (y > k[1] + 0.07 ? [BONE.hips, t, smooth(h[1] + 0.05, h[1] - 0.07, y)] : y > a[1] + 0.055 ? [t, q, smooth(k[1] + 0.055, k[1] - 0.055, y)] : [q, f, smooth(a[1] + 0.055, a[1] - 0.005, y)]); };
  const one = (b) => () => [b, b, 0], wHang = (top) => (x, y) => [BONE.hips, BONE.skirt, smooth(top + 0.01, J.kneeL[1] - 0.05, y)];
  const wMantle = (x, y) => [BONE.chest, BONE.skirt, 0.62 * smooth(P[1] + 0.12, J.kneeL[1], y)], wVeil = (x, y) => [BONE.chest, BONE.head, smooth(N[1] - 0.05, N[1] + 0.10, y)];

  // ---- Head
  const inHead = (f) => hf.local(f), hair = o.hair && o.hair !== 'none', mine = H.shape(face, base), heads = nets.map((n) => H.person(n, mine)), skull = H.skull(nets[0], heads[0]);
  face.under = -mine.move([0, -121, 90])[1] / 1000; // how far the chin is below the eyes
  item('head', MAT.skin, wNeck, inHead((x, y, z) => skull(x, y, z)[0])); groups.head[0].given = true; groups.head[0].cover = inHead((x, y, z) => (y < -0.160 ? 9 : skull(x, y, z)[0])); // its net is there already; below the end of the neck its field means nothing and must not cut away the cloth on his back
  if (hair) item('head', MAT.hair, wNeck, inHead(B.HAIR[o.hair](face, skull)));
  if (o.beard) item('head', MAT.hair, one(BONE.head), inHead(B.BEARD[o.beard](face, skull)));
  for (const w of o.wear || []) { const [name, mat, extra] = Array.isArray(w) ? w : [w, MAT.linen, {}]; item('head', mat === undefined ? MAT.linen : mat, ['straw', 'kettle', 'fillet', 'floury', 'felt'].includes(name) ? one(BONE.head) : wNeck, inHead(B.HEADWEAR[name](face, base, extra || {}, skull))); }

  // ---- The close clothes: body and sleeves in one, drawn in at the belt
  const T = Object.assign({ ease: 0.012, sleeve: [0.011, 0.011, 0.010], cuff: 1, mat: MAT.gown, neck: man ? 0.064 : 0.080 }, o.top), belt = P[1] + (o.beltUp === undefined ? 0.085 : o.beltUp) * s, tight = o.belt ? 1 : 0;
  const armR = o.arms || (man ? [0.051, 0.043, 0.027] : [0.043, 0.036, 0.0235]);
  const sleeve = (n) => {
    const S = J['shoulder' + n], E = J['elbow' + n], w = J['wrist' + n], cuts = Array.isArray(T.cuff) ? T.cuff[n === 'L' ? 0 : 1] : T.cuff, f = L.arm(n, armR[0] * s + T.sleeve[0], armR[1] * s + T.sleeve[1], armR[2] * s + T.sleeve[2]), u = norm(sub(E, S)), v = norm(sub(w, E)), la = len(sub(E, S)), lf = len(sub(w, E)), sd = n === 'L' ? 3.1 : 8.7;
    const end = cuts > 0.5 ? add(E, mul(v, lf * (cuts - 0.5) * 2 + 0.008)) : add(S, mul(u, la * cuts * 2)), dir = cuts > 0.5 ? v : u, bell = T.bell ? rod(lerp(E, w, 0.35), armR[1] * s + T.sleeve[1], add(end, [0, -T.bell * 0.55, 0]), armR[2] * s + T.bell, 1) : null, b0 = armR[1] * s + T.sleeve[1], above = cuts > 0.5 && cuts < 0.98 ? rod(S, armR[0] * s + T.sleeve[0], add(E, mul(u, -b0)), b0) : null;
    return (x, y, z) => {
      let d = f(x, y, z); if (d > 0.12) return d; if (bell) d = smin(d, bell(x, y, z), 0.03);
      const p = [x - E[0], y - E[1], z - E[2]], a = dot(p, u), b = dot(p, v), at = Math.abs(Math.min(Math.abs(a), Math.abs(b))), crease = Math.exp(-(at * at) / 0.0045), along = b > 0 ? b : a, q = noise(x * 21 + sd, y * 21, z * 21), end2 = Math.exp(-(((lf - b) / 0.05) ** 2));
      d += (0.0006 + 0.0026 * crease + 0.0014 * end2) * Math.sin(along * 105 + q * 2.6) + 0.0020 * q;
      if (cuts < 0.98 && T.roll) { const e = (x - end[0]) * dir[0] + (y - end[1]) * dir[1] + (z - end[2]) * dir[2]; d -= 0.010 * Math.exp(-(((e + 0.018) / 0.016) ** 2)) * (1 + 0.3 * Math.sin(q * 5)); }
      const e = smax(d, (x - end[0]) * dir[0] + (y - end[1]) * dir[1] + (z - end[2]) * dir[2], 0.006); return above ? Math.min(e, Math.max(d, above(x, y, z))) : e;
    };
  };
  const sl = { L: sleeve('L'), R: sleeve('R') }, throat = egg(add(N, [0, 0.030, 0.012]), [T.neck, T.neck * 0.9, T.neck * 1.05]), folds = o.seed || 1, skirts = !!o.skirt;
  const trunk = (x, y, z) => {
    let d = L.torso(x, y, z) - T.ease; if (d > 0.15) return d; const a = Math.atan2(x - W[0], z - W[2]), up = y - belt;
    if (T.quilt) d -= 0.0055 * Math.sqrt(Math.abs(Math.sin(a * 15))) - 0.003; else d += 0.0036 * Math.sin(a * 13 + noise(x * 9, y * 5, z * 9 + folds) * 4 + y * 5) * Math.exp(-((up / 0.16) ** 2)) + 0.0025 * noise(x * 11, y * 7 + folds, z * 11);
    d += tight * (0.013 * Math.exp(-((up / 0.020) ** 2)) - 0.012 * Math.exp(-(((up - 0.055) / 0.034) ** 2)));
    if (!T.high) d = smax(d, -throat(x, y, z), 0.008);
    return d;
  };
  const upper = (x, y, z) => {
    let d = trunk(x, y, z); if (skirts) d = Math.max(d, belt - 0.035 - y);
    for (const n of ['L', 'R']) { const S = J['shoulder' + n], r = Math.hypot(x - S[0], y - S[1], z - S[2]); d = smin(d, sl[n](x, y, z), 0.004 + 0.040 * (1 - smooth(0.05, 0.17, r))); }
    return d;
  };
  const wU = { L: wArm('L'), R: wArm('R') };
  item('body', T.mat, (x, y, z) => { const t = trunk(x, y, z), a = sl.L(x, y, z), b = sl.R(x, y, z), n = a < b ? 'L' : 'R'; return Math.min(a, b) < t + 0.012 ? wU[n](x, y, z) : wTorso(x, y); }, upper, 1);
  if (o.sleeves2) for (const n of ['L', 'R']) { const f = L.arm(n, armR[0] * s + 0.008, armR[1] * s + 0.009, armR[2] * s + 0.008), E = J['elbow' + n], w = J['wrist' + n], v = norm(sub(w, E)), e = add(w, mul(v, 0.004)); item('body', o.sleeves2, wU[n], (x, y, z) => smax(f(x, y, z) + 0.0028 * Math.sin(dot([x - E[0], y - E[1], z - E[2]], v) * 170 + noise(x * 24, y * 24, z * 24) * 3), dot([x - e[0], y - e[1], z - e[2]], v), 0.005)); }
  if (T.cuff !== 1 && !o.sleeves2) for (const n of ['L', 'R']) { const cuts = Array.isArray(T.cuff) ? T.cuff[n === 'L' ? 0 : 1] : T.cuff; if (cuts < 0.98) item('body', MAT.skin, wU[n], L.arm(n, armR[0] * s, armR[1] * s, Math.min(armR[2] * s, (man ? 0.0225 : 0.0198) * (o.handSize || 1)))); }
  if (o.shirt) { const c = egg(add(N, [0, 0.034, 0.014]), [0.064, 0.036, 0.070]); item('body', MAT.linen, wTorso, (x, y, z) => Math.max(L.torso(x, y, z) - T.ease + 0.0035, -c(x, y, z) + 0.004, N[1] - 0.10 - y)); }
  if (o.belt) { const h = o.belt.h || 0.017, tk = 0.0065, over = 0.002 + (T.quilt ? 0.006 : 0); item('props', o.belt.mat === undefined ? MAT.leather : o.belt.mat, wTorso, o.belt.cord ? (x, y, z) => { const e = L.torso(x, y, z) - T.ease - 0.002, a = Math.atan2(x, z); return Math.hypot(e, y - belt) - 0.0095 + 0.0016 * Math.sin(a * 90 + y * 500); } : (x, y, z) => Math.max(Math.abs(L.torso(x, y, z) - T.ease - over) - tk, Math.abs(y - belt - 0.004 * Math.sin(Math.atan2(x, z))) - h)); }

  // ---- Hands, legs, feet
  const skinHand = o.mitts ? MAT.under : MAT.skin;
  for (const n of ['L', 'R']) if (!o.hands[n].hidden) item('hand' + n, skinHand, one(BONE['fore' + n]), J['hand' + n].shape); if (!o.mitts) for (const n of ['L', 'R']) if (!o.hands[n].hidden) item('hand' + n, MAT.nail, one(BONE['fore' + n]), J['hand' + n].nails);
  for (const n of ['L', 'R']) { const w = wLeg(n), bare = o.bare || (o.bareLeg === n); item('feet', bare ? MAT.skin : MAT.leather, w, B.foot(J, n, o)); const leg = L.leg(n, bare ? -0.002 : 0.005), a = J['ankle' + n], k = J['knee' + n]; item('body', bare ? MAT.skin : MAT.hose, w, (x, y, z) => { const e = leg(x, y, z); return Math.max(e + (bare ? 0 : 0.0024 * Math.sin(y * 190 + noise(x * 30, y * 30, z * 30) * 3) * Math.exp(-(((y - k[1]) / 0.06) ** 2)) + 0.0020 * Math.sin(y * 260 + noise(x * 40, 2, z * 40) * 3) * Math.exp(-(((y - a[1] - 0.07) / 0.05) ** 2))), a[1] - 0.02 - y); }); }

  // ---- What they carry and what is fastened to them
  if (o.apron && o.apron.bib) { const a = o.apron, low = Ch[1] + a.bib * s - 0.018, wide = 0.100 * s, slope = (wide - 0.080) / (N[1] - low); item('props', a.mat === undefined ? MAT.linen : a.mat, wTorso, (x, y, z) => Math.max(Math.abs(upper(x, y, z) - 0.0040) - 0.0070, Math.abs(Math.abs(x) - (wide - slope * (y - low))) - 0.0115, low - y, N[2] - 0.050 - z)); groups.props[groups.props.length - 1].thin = true; } // the band that holds the bib, round the neck
  const solids = [], prop = (mat, bone, field, solid) => { if (mat >= 0) item('props', mat, typeof bone === 'function' ? bone : one(bone), field); if (solid) solids.push(field); }, swing = {};
  const kit = { J, L, s, belt, trunk, prop, swing, hf, base, wTorso, wNeck, wU, wHang: wHang(belt), item, face, lamp: null };
  if (o.props) o.props(kit);

  // ---- The cloth
  const all = [], hold = (g) => groups[g].forEach((i) => all.push(i.field)); ['head', 'handL', 'handR', 'feet', 'body'].forEach(hold); all.push(...solids);
  const whole = (x, y, z) => { let d = 9; for (const f of all) { const e = f(x, y, z); if (e < d) d = e; } return d; };
  const lo = [-0.86, -0.04, -0.86], hi = [0.86, 2.10, 0.86], solid = new C.Solid(whole, lo, hi, 0.02), core = new C.Solid(trunk, [-0.5, 0.5, -0.5], [0.5, 1.75, 0.5], 0.02);
  const sheets = [], cx = W[0], cz = W[2], hang = (kind, mat, bind, sheet, opt) => { const f = C.faces(sheet, opt && opt.cx !== undefined ? opt.cx : cx, opt && opt.cz !== undefined ? opt.cz : cz, opt && opt.cut); const rows = opt && opt.trim; f.tag = f.mid.map(([u, v]) => (rows ? rows(u, v, mat) : mat)); if (opt && opt.puff) { const nn = M.normals(f.P, f.F); for (let i = 0; i < f.P.length / 3; i++) { const e = opt.puff(f.uv[i * 2], f.uv[i * 2 + 1]); for (let k = 0; k < 3; k++) f.P[i * 3 + k] += nn[i * 3 + k] * e; } } sheets.push(Object.assign(f, { kind, bind, share: (opt && opt.share) || 1 })); };
  for (const k of [].concat(o.skirt || [])) {
    const top = k.y === undefined ? belt + 0.006 : P[1] + k.y * s, L2 = top - k.hem, sh = C.tube(solid, cx, cz, Object.assign({ y: top, length: L2 * (k.slack || 1.015), ease: 0.006, seed: folds }, k, { hem: k.width, y: top }), core);
    hang('tube', k.mat === undefined ? T.mat : k.mat, wHang(top), sh, { cut: k.cut, trim: k.trim, puff: k.puff, share: k.share }); solid.wear(sh, cx, cz); sheets[sheets.length - 1].hem = k.hem;
  }
  if (o.apron) { const a = o.apron, top = belt + 0.004, sh = C.panel(solid, cx, cz, Object.assign({ y: top, half: 1.0, length: top - a.hemY }, a, { bib: a.bib ? { y: Ch[1] + a.bib * s, half: 0.62 } : null }), core); hang('panel', a.mat === undefined ? MAT.linen : a.mat, (x, y, z) => (y > top ? wTorso(x, y) : wHang(top)(x, y, z)), sh); solid.wear(sh, cx, cz); }
  const bib = wears.includes('wimple') ? [{ length: 0.155, turn: 4.3, closed: true, r: 0.082, y: N[1] + 0.030, step: 0.014, seed: folds + 9, bind: 'chest', mat: MAT.linen, share: 0.42, off: 0.007 }] : []; // the lower part of a wimple, spread on the breast
  for (const m of bib.concat(o.mantle || [])) {
    const c = m.about ? m.about(J) : [N[0], N[2]], pins = m.pins ? m.pins(J) : [], sh = C.mantle(solid, c[0], c[1], Object.assign({ y: N[1] + 0.012, length: 1.0, open: 0.5, turn: 3.6, seed: folds + 4 }, m, { pins }));
    hang('mantle', m.mat === undefined ? MAT.over : m.mat, m.bind === 'chest' ? (x, y) => [BONE.chest, BONE.skirt, 0.12 * smooth(Ch[1], P[1], y)] : wMantle, sh, { cx: c[0], cz: c[1] - 0.02, cut: m.cut, trim: m.trim, puff: m.puff, share: m.share || Math.min(1, 0.35 + m.length * 0.65) }); solid.wear(sh, c[0], c[1]);
  }
  if (o.veil) { const sh = C.veil(solid, hf, o.veil); hang('veil', o.veil.mat === undefined ? MAT.linen : o.veil.mat, wVeil, sh, { cx: J.head[0], cz: J.head[2] - 0.02, share: o.veil.share }); }

  // ---- Triangles
  const parts = [];
  const box = (f) => { const a = [9, 9, 9], b = [-9, -9, -9], st = 0.045; for (let z = -1.1; z <= 1.1; z += st) for (let y = -0.03; y <= 2.5; y += st) for (let x = -1.1; x <= 1.1; x += st) if (f(x, y, z) < st) { a[0] = Math.min(a[0], x); a[1] = Math.min(a[1], y); a[2] = Math.min(a[2], z); b[0] = Math.max(b[0], x); b[1] = Math.max(b[1], y); b[2] = Math.max(b[2], z); } return [a.map((v) => v - st), b.map((v) => v + st)]; };
  const others = {}; for (const g in groups) others[g] = Object.keys(groups).filter((h) => h !== g).flatMap((h) => groups[h]);
  const slack = 1.9, floor = o.cutLow || 0, hem = Math.min(9, ...[].concat(o.skirt || []).map((k) => k.hem)) + (o.bareLeg ? 0.32 : 0.20); // no leg is made higher up under a skirt, where it could only come through the cloth
  const leg = (b) => b[1] >= BONE.thighL && b[1] <= BONE.footR;
  for (const g in groups) {
    // every material is a surface of its own and runs on a little under its neighbour, so that hair, collar and cuff end in a clean line
    if (!groups[g].length) continue;
    const layers = [...new Set(groups[g].filter((i) => !i.given).map((i) => i.mat))].map((mat) => { const list = groups[g].filter((i) => i.mat === mat && !i.given), nearest = (x, y, z) => { let d = 9, k = 0; for (let i = 0; i < list.length; i++) { const e = list[i].field(x, y, z); if (e < d) { d = e; k = i; } } return [d, k]; }; return { mat, field: (x, y, z) => nearest(x, y, z)[0], bind: (x, y, z) => list[nearest(x, y, z)[1]].bind(x, y, z) }; });
    const pts = [], F = [], tag = [];
    layers.forEach((l, t) => {
      const [a, b] = box(l.field), m = M.nets(l.field, a, b, CELL[g], slack), n0 = pts.length / 3, buried = new Uint8Array(m.P.length / 3), rest = others[g].concat(groups[g].filter((i) => i.mat !== l.mat || i.given)).filter((i) => !i.thin); // cloth goes on under a band, or a hole shows beside it
      for (let i = 0; i < buried.length; i++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2]; let d = 9; for (const q of rest) { d = Math.min(d, (q.cover || q.field)(x, y, z)); if (d < -0.0035) break; } buried[i] = d < -0.0035 || (floor && y < floor) || (y > hem && leg(l.bind(x, y, z))) || solid.hidden(x, y, z, 0.022) && y > (o.showFrom || 0.16) && !(o.skirt === undefined) && y < belt + 0.02 ? 1 : 0; }
      for (const v of m.P) pts.push(v);
      for (let i = 0; i < m.F.length; i += 3) { const p = m.F[i], q = m.F[i + 1], r = m.F[i + 2]; if (buried[p] && buried[q] && buried[r]) continue; F.push(p + n0, q + n0, r + n0); tag.push(t); }
    });
    if (!F.length) continue; const kind = g.startsWith('hand') ? 'hand' : g; parts.push({ mesh: compact(pts, F, tag), kind, list: layers, near: NEAR[kind] * ((o.more && o.more[g]) || 1), far: FAR[kind] * ((o.more && o.more[g]) || 1) });
  }
  for (const h of sheets) parts.push({ mesh: h, kind: h.kind, sheet: h, near: NEAR[h.kind] * h.share, far: FAR[h.kind] * h.share, N: M.normals(h.P, h.F) });
  const bald = heads.map((P, l) => { const W = new Float64Array(P.length); for (let i = 0; i < P.length; i += 3) W.set(hf.out([P[i] / 1000, P[i + 1] / 1000, P[i + 2] / 1000]), i); return { P: W, F: nets[l].F }; });
  const open = M.shadeGrid(parts.map((p) => p.mesh).concat([bald[0]]), [-1.1, -0.03, -1.1], [1.1, 2.4, 1.1], 0.017);
  // the head: what is deep under hair or cloth is not drawn. The shared picture knows the shade of the bare face; this is the shade of all that is worn.
  const worn = groups.head.filter((i) => !i.given).concat(groups.body, groups.props).map((i) => i.field), skulls = bald.map(({ P, F }, l) => {
    const n3 = H.welded(P, F, nets[l].weld), ao = [], deep = [], hidden = [], least = (x, y, z) => { let d = 9; for (const f of worn) d = Math.min(d, f(x, y, z)); return d; };
    for (let v = 0; v < P.length / 3; v++) { const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], [a, b, c] = [n3[v * 3], n3[v * 3 + 1], n3[v * 3 + 2]], near = smooth(0, 0.012, least(x + a * 0.012, y + b * 0.012, z + c * 0.012)); deep.push(least(x, y, z) < -0.0035); ao.push(v < nets[l].eyes ? Math.min(1, 0.30 + 0.80 * open(x, y, z, a, b, c)) * (0.55 + 0.45 * near) : 0.85); }
    for (let t = 0; t < F.length; t += 3) hidden.push(deep[F[t]] && deep[F[t + 1]] && deep[F[t + 2]] ? 1 : 0);
    return { P, N: n3, F, ao, hidden, pack: M.packHead(nets[l], heads[l], ao, hidden) };
  });

  const codes = [], keys = new Map(), code = (mat, a, b) => { const k = mat * 10000 + a * 100 + b; if (!keys.has(k)) { keys.set(k, codes.length); codes.push([mat, a, b]); } return keys.get(k); };
  const lods = [{ P: [], N: [], F: [], ao: [], code: [], w: [], mat: [] }, { P: [], N: [], F: [], ao: [], code: [], w: [], mat: [] }];
  for (const p of parts) {
    const thin = M.thinner(p.mesh, null);
    [p.near, p.far].forEach((want, l) => {
      const m = thin(Math.round(want)), out = lods[l], near = p.sheet ? finder(p.mesh.P) : null, map = new Map(), e = p.kind === 'head' ? (l ? 0.006 : 0.0022) : l ? 0.010 : 0.0045;
      for (let i = 0; i < m.F.length; i += 3) for (let k = 0; k < 3; k++) {
        const v = m.F[i + k], t = m.tag[i / 3], key = v * 256 + t; if (l && p.list && p.list[t].mat === MAT.nail) continue; let at = map.get(key); // no nails far off
        if (at === undefined) {
          at = out.P.length / 3; map.set(key, at); const x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2]; let n, bind, mat;
          if (p.sheet) { const q = near(x, y, z) * 3; n = [p.N[q], p.N[q + 1], p.N[q + 2]]; bind = p.sheet.bind(x, y, z); mat = t; }
          else { const it = p.list[t], g = it.field; n = norm([g(x + e, y, z) - g(x - e, y, z), g(x, y + e, z) - g(x, y - e, z), g(x, y, z + e) - g(x, y, z - e)]); bind = it.bind(x, y, z); mat = it.mat; }
          let ao = open(x, y, z, n[0], n[1], n[2]);
          if (!p.sheet) { const f = p.list; let small = 1; for (const [d, w] of [[0.006, 0.30], [0.016, 0.30]]) { let q = 9; for (const it of f) q = Math.min(q, it.field(x + n[0] * d, y + n[1] * d, z + n[2] * d)); small -= w * (1 - Math.min(1, Math.max(0, q / d))); } ao *= small; }
          out.P.push(x, y, z); out.N.push(...n); out.ao.push(ao); let w = Math.round(bind[2] * 63) / 63, [a, b] = bind; if (w <= 0) b = a; else if (w >= 1) a = b; if (a === b) w = 0; out.code.push(code(mat, a, b)); out.w.push(Math.round(w * 63)); out.mat.push(mat);
        }
        out.F.push(at);
      }
    });
  }
  for (const l of lods) l.count = l.P.length / 3;
  const mm = (p) => p.map((v) => Math.round(v * 1000)), under = [].concat(o.mantle || []).some((m) => m.length >= 0.5); // under a cloak no arm swings
  const data = { id: o.id, H: Math.round(o.H * 1000), inside: o.inside ? 1 : 0, lamp: kit.lamp ? mm(kit.lamp) : null, codes, dyes: o.dyes, hem: skirts ? Math.round(Math.min(...[].concat(o.skirt).map((k) => k.hem)) * 1000) : null, free: { L: under ? 0 : o.hands.L.free || 0, R: under ? 0 : o.hands.R.free || 0 }, face: { at: mm(J.head), k: +hf.k.toFixed(3), u: hf.u.map((v) => +v.toFixed(3)), v: hf.v.map((v) => +v.toFixed(3)), w: hf.w.map((v) => +v.toFixed(3)), man: man ? 1 : 0, age: face.age, chin: face.chin, wide: face.w, nose: face.nose[0], back: o.hair === 'receding' ? 1 : 0, stubble: !man ? 0 : o.beard ? 1 : o.stubble === undefined ? 0.5 : o.stubble },
    joints: Object.fromEntries(['hips', 'chest', 'neck', 'shoulderL', 'elbowL', 'wristL', 'shoulderR', 'elbowR', 'wristR', 'hipL', 'kneeL', 'ankleL', 'hipR', 'kneeR', 'ankleR'].map((k) => [k, mm(J[k])])), swing: Object.fromEntries(Object.entries(swing).map(([k, v]) => [k, mm(v)])) };
  return { data, lods, skulls };
}
/* Only the points that are used. */
function compact(P, F, tag) { const map = new Int32Array(P.length / 3).fill(-1), V = [], G = []; for (const v of F) { if (map[v] < 0) { map[v] = V.length / 3; V.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } G.push(map[v]); } return { P: Float64Array.from(V), F: Int32Array.from(G), tag }; }
/* The nearest of these points to a place. */
function finder(P) {
  const c = 0.03, grid = new Map(), key = (a, b, d) => (a + 100) * 65536 + (b + 100) * 256 + d + 100;
  for (let i = 0; i < P.length / 3; i++) { const k = key(Math.floor(P[i * 3] / c), Math.floor(P[i * 3 + 1] / c), Math.floor(P[i * 3 + 2] / c)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  return (x, y, z) => { let best = 0, d = Infinity; for (let r = 1; r < 4 && d === Infinity; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let e = -r; e <= r; e++) for (const i of grid.get(key(Math.floor(x / c) + a, Math.floor(y / c) + b, Math.floor(z / c) + e)) || []) { const q = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (q < d) { d = q; best = i; } } return best; };
}

// ---- Everybody, on up to four threads ---------------------------------------------------------------------
const FILE = path.join(__dirname, '..', 'js', 'street_folk.js');
/* The head joined to the rest, for the plain picture. */
function joined(l, s) { const n = l.P.length / 3, F = l.F.slice(); for (let t = 0; t < s.hidden.length; t++) if (!s.hidden[t]) for (let k = 0; k < 3; k++) F.push(s.F[t * 3 + k] + n); return { P: l.P.concat([...s.P]), N: l.N.concat([...s.N]), F, ao: l.ao.concat(s.ao), mat: l.mat.concat(new Array(s.P.length / 3).fill(0)) }; }
if (!isMainThread) {
  const { PEOPLE } = require('./folk_list.js'), { nets, sheet, far } = workerData;
  parentPort.on('message', (id) => { const t = Date.now(), o = PEOPLE.find((p) => p.id === id); try { const r = build(o, nets), l = far ? 1 : 0; parentPort.postMessage({ id, data: r.data, packs: r.lods.map((m, k) => Object.assign(M.pack(m), { head: r.skulls[k].pack })), lod: sheet ? joined(r.lods[l], r.skulls[l]) : null, ms: Date.now() - t }); } catch (e) { parentPort.postMessage({ id, error: e.stack }); } });
} else if (require.main === module) { // not when another script only wants build()
  const args = process.argv.slice(2), take = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, only = take('--only'), sheet = take('--sheet'), far = args.includes('--far'), into = args.includes('--into'), turns = (take('--turns') || '0,-1.57').split(',').map(Number), zoom = +(take('--zoom') || 0), wide = +(take('--wide') || 1800);
  const { PEOPLE, DYE } = require('./folk_list.js'), ids = only ? only.split(',') : PEOPLE.map((p) => p.id), left = ids.slice(), done = {}; let busy = 0;
  const old = into ? (() => { const LOOK = {}; new Function('window', fs.readFileSync(FILE, 'utf8'))({ LOOK }); return LOOK; })() : {}, keep = into && old.folkHead && !args.includes('--pictures'), T = H.template(args.includes('--quick'), (s) => console.log(s), !!only && (!into || keep)), nets = [T.near, T.far];
  const finish = () => {
    let kb = 0; for (const id of ids) { const r = done[id], size = r.packs.reduce((s, p) => s + p.d.length + p.head.d.length, 0) / 1024; kb += size; console.log(id.padEnd(12), 'near', String(r.packs[0].t).padStart(6), 'triangles', String(r.packs[0].n).padStart(6), 'points | far', String(r.packs[1].t).padStart(5), '|', size.toFixed(0).padStart(4), 'KB |', (r.ms / 1000).toFixed(1), 's'); } console.log('together', kb.toFixed(0), 'KB');
    if (sheet) {
      const list = [], few = ids.length * turns.length < 9, per = few ? ids.length * turns.length : Math.min(ids.length, 11), rows = few ? 1 : Math.ceil(ids.length / per) * turns.length; ids.forEach((id, i0) => turns.forEach((turn, r0) => { const i = few ? i0 * turns.length + r0 : i0, r = few ? 0 : r0, l = done[id].lod, d = done[id].data.dyes, c = new Float64Array(l.P.length); l.mat.forEach((m, v) => c.set((d[m] || DYE[m] || [0.3, 0.3, 0.3]).map((q) => Math.min(1, q * 2.2)), v * 3)); const row = Math.floor(i / per) * turns.length + r; list.push({ P: l.P, N: l.N, F: l.F, ao: l.ao, color: c, at: [((i % per) - (per - 1) / 2) * 1.12, (rows - 1 - row) * 2.15, 0], turn }); }));
      const hw = per * 1.12 / 2, hh = rows * 2.15 / 2, fov = 12, tall = Math.round((wide * hh) / hw), dist = hh / Math.tan((fov * Math.PI) / 360); const eye = zoom ? [0, zoom > 0 ? +(process.env.EYE_Y || 1.55) : 1, Math.abs(zoom)] : [0, hh - 0.08, dist];
      fs.writeFileSync(sheet, M.picture(list, { eye, yaw: 0, pitch: 0, fov, w: wide, h: zoom ? Math.round(wide * 0.6) : tall })); console.log(sheet);
    }
    if (!only || into) {
      const out = into ? old.folkData : {}; for (const id of ids) out[id] = Object.assign(done[id].data, { near: done[id].packs[0], far: done[id].packs[1] });
      const head = { near: M.packNet(nets[0]), far: M.packNet(nets[1]), pictures: T.pictures || old.folkHead.pictures }; if (T.pictures || !head.pictures.folds) { const f = require('./folk_fold.js').folds(); head.pictures.folds = H.webp(f.texels, f.size, 88); }
      fs.writeFileSync(FILE, '/* AUTO-GENERATED by tools/street_bake.js: do not edit by hand. The people of the lane, and the head they share. */\nwindow.LOOK.folkHead = ' + JSON.stringify(head) + ';\nwindow.LOOK.folkData = ' + JSON.stringify(out) + ';\n'); console.log(FILE, (fs.statSync(FILE).size / 1024).toFixed(0), 'KB, of that the pictures', Object.entries(head.pictures).map(([k, p]) => k + ' ' + Math.round(p.length / 1024)).join(', '));
    }
    process.exit(process.exitCode || 0);
  };
  for (let i = 0; i < Math.min(4, ids.length); i++) {
    const w = new Worker(__filename, { workerData: { sheet: !!sheet, far, nets } }), next = () => { if (left.length) { busy++; w.postMessage(left.shift()); } else if (!busy) finish(); };
    w.on('message', (r) => { busy--; if (r.error) { console.log(r.id, r.error); process.exitCode = 1; process.exit(1); } done[r.id] = r; next(); }); w.on('error', (e) => { console.log(e); process.exit(1); }); next();
  }
}
module.exports = { build };
