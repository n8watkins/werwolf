/* Runs in the page. A film set in the real renderer: our figures, a free camera, light and poses that may be overruled for one still. */
function stageKit(quality) {
  const STEP = WW.sim.step; WW.sim.step = () => {}; const V = WW.game.view, G = V.G, F = V.F, live = V.draw, geo = WW.geo; V.draw = () => {}; V.locked = true; G.setQuality(quality);
  const { sin, cos, PI, hypot, atan2, max, min } = Math, v3 = { add: (a, b) => a.map((x, i) => x + b[i]), sub: (a, b) => a.map((x, i) => x - b[i]), mul: (a, k) => a.map((x) => x * k), len: (a) => hypot(...a), norm: (a) => { const l = hypot(...a) || 1; return a.map((x) => x / l); }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] };
  const FK = F.folk, fit0 = FK.fit; FK.fit = (o, age) => (o.fig ? { is: o.fig, dye: o.dye || {}, carry: WW.folk.CARRIES[o.fig] } : fit0(o, age));
  // the camera
  const P = { eye: [0, 0, 0], at: [0, 0, 0], fov: 32, roll: 0 }; V.cam.update = () => { V.cam.eye = P.eye; V.cam.at = P.at; V.cam.fov = P.fov; V.cam.near = 0; V.cam.yaw = atan2(P.at[2] - P.eye[2], P.at[0] - P.eye[0]); };
  const camera0 = G.camera; G.camera = (...a) => { G.cut = [0, -9999, 0, 0]; return camera0.apply(G, a); };
  const K = (window.K = { s: null, V, G, F, P, v3, geo, light: null, props: null, wolf: null, tom: null, folk: null, castOnly: null, noCast: null, lamps: [], clock: 100000 });
  // light: everything that is asked for at the last moment, after the hour and the weather have said theirs
  const draw0 = G.draw; G.draw = function (L, centre) { if (K.nolamps) L.lamps = []; if (K.lamps.length) L.lamps = K.lamps.concat(L.lamps); if (K.light) K.light(L); return draw0.call(G, L, K.centre || centre); };
  const lan0 = WW.lanterns; WW.lanterns = (s, f) => { lan0(s, f); if (K.props) K.props(); };
  // poses
  const body0 = F.body.show; F.body.show = (R, dt, S) => { if (K.wolf) K.wolf(R, S); return body0(R, dt, S); };
  const man0 = F.man.show; F.man.show = (b, dt, o) => { if (K.tom) K.tom(b, o); return man0(b, dt, o); };
  const folk0 = FK.show; FK.show = (Q, b, o) => { const f = K.folk && K.folk[Q.F.id || '']; if (K.pose) K.pose(b, o, Q); if (f) f(b, o, Q); return folk0(Q, b, o); };
  // two bones from a to c with lengths, bent towards pole
  K.elbow = (a, c, la, lb, pole) => { let w = v3.sub(c, a), d = v3.len(w); const m = (la + lb) * 0.995; if (d > m) { c = v3.add(a, v3.mul(w, m / d)); w = v3.sub(c, a); d = m; } const u = v3.mul(w, 1 / d), x = (d * d + la * la - lb * lb) / (2 * d), h = Math.sqrt(max(0, la * la - x * x)); let p = v3.sub(pole, v3.mul(u, v3.dot(pole, u))); p = v3.norm(p); return [v3.add(a, v3.add(v3.mul(u, x), v3.mul(p, h))), c]; };
  /* One of the wolf's arms (i: 0 left, 1 right) to a place: palm there, fingers along dir. */
  K.paw = (R, i, palm, dir, pole, claw) => { const J = R.J[i + 2], S = [J[0], J[1], J[2]], la = hypot(J[3] - J[0], J[4] - J[1], J[5] - J[2]), lb = hypot(J[6] - J[3], J[7] - J[4], J[8] - J[5]), hand = max(4, hypot(J[9] - J[6], J[10] - J[7], J[11] - J[8])); dir = v3.norm(dir); const wrist = v3.sub(palm, v3.mul(dir, hand)), [e, w] = K.elbow(S, wrist, la, lb, pole || [0, -1, 0]); J.set ? 0 : 0; const p = v3.add(w, v3.mul(dir, hand)), t = v3.add(p, v3.mul(v3.norm(v3.add(dir, claw || [0, 0, 0])), 4.2)); [...e, ...w, ...p, ...t].forEach((x, k) => { J[3 + k] = x; }); R.feet[i + 2].free = true; };
  /* Turns a frame of the wolf (N neck, D head): yaw to his right, pitch up, roll. */
  K.turn = (f, yaw, pitch, roll) => { let r = [f[3], f[4], f[5]], u = [f[6], f[7], f[8]], a = [f[9], f[10], f[11]]; const spin = (x, ax, t) => { const c = cos(t), s = sin(t), d = v3.dot(ax, x) * (1 - c), q = v3.cross(ax, x); return x.map((e, i) => e * c + q[i] * s + ax[i] * d); }; if (yaw) { const w = u; r = spin(r, w, -yaw); a = spin(a, w, -yaw); } if (pitch) { const w = r; const s = v3.dot(spin(a, w, 0.1), u) > v3.dot(a, u) ? 1 : -1; u = spin(u, w, s * pitch); a = spin(a, w, s * pitch); } if (roll) { r = spin(r, a, roll); u = spin(u, a, roll); } [...r, ...u, ...a].forEach((x, i) => { f[3 + i] = x; }); };
  /* One arm of a townsman, on the cones he stands on: the wrist to a place. */
  K.arm = (b, i, wrist, pole) => { const { UARM, FARM, HAND } = WW.parts, U = UARM[i] * 8, A = FARM[i] * 8, H = HAND[i] * 8, S = [b[U], b[U + 1], b[U + 2]], la = hypot(b[U + 4] - b[U], b[U + 5] - b[U + 1], b[U + 6] - b[U + 2]), lb = hypot(b[A + 4] - b[A], b[A + 5] - b[A + 1], b[A + 6] - b[A + 2]), [e, w] = K.elbow(S, wrist, la, lb, pole || [0, -1, 0]), t = v3.add(w, v3.mul(v3.norm(v3.sub(w, e)), 3)); for (let j = 0; j < 3; j++) { b[U + 4 + j] = e[j]; b[A + j] = e[j]; b[A + 4 + j] = w[j]; b[H + j] = w[j]; b[H + 4 + j] = t[j]; } };
  // states
  K.begin = (o) => {
    o = o || {}; let seed = o.seed || 5; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); performance.now = () => K.clock; for (const k of ['light', 'props', 'wolf', 'tom', 'folk', 'pose', 'centre', 'nolamps', 'second']) K[k] = null; K.lamps = []; WW.game.begin('night'); K.s = WW.sim.newGame(7, { form: o.form || 'wolf' }); WW.game.state = K.s; const s = K.s;
    K.g = JSON.parse(JSON.stringify(s.guards[0])); K.t = JSON.parse(JSON.stringify(s.people.find((q) => !q.wild && !q.inside && !q.mark && q.look !== 'child'))); s.night.t = o.t === undefined ? 90 : o.t; const kind = o.sky || 'clear';
    s.night.weather = { kind, k: kind === 'clear' ? 0 : o.k || 0.4, wet: o.wet === undefined ? 1 : o.wet, peak: '', from: 1e9, to: 1e9, rain: kind === 'rain' ? [-10, 1e9] : [1e9, 1e9], sky: kind, flash: 0, next: 1e9 };
    for (const k of ['guards', 'carts', 'animals', 'bosses', 'strays', 'stains', 'people']) if (s[k]) s[k] = []; s.lead = null; s.player.form = o.form || 'wolf'; F.reset(); K.quiet = true; return s;
  };
  K.put = (x, y, a, z) => { const p = K.s.player; z = z === undefined ? geo.floorAt(x, y, 20) : z; Object.assign(p, { x, y, z, px: x, py: y, pz: z, heading: a, speed: 0, vx: 0, vy: 0, vz: 0, ground: true, state: 'free', attack: null, climb: null, eat: null, hp: 1e4 }); F.reset(); return p; };
  let id = 9000; K.person = (fig, x, y, a, o) => { const z = o && o.z !== undefined ? o.z : geo.floorAt(x, y, 20), q = Object.assign(JSON.parse(JSON.stringify(K.t)), { id: ++id, name: '', mode: 'walk', act: 'wait', plan: 'street', job: 'walker', carry: undefined, hp: 18, talk: 0, hurt: 0, gaze: 0, seat: null, v: 0, speed: 0, fig, x, y, z, px: x, py: y, pz: z, heading: a }, o || {}); K.s.people.push(q); return q; };
  K.guard = (kind, x, y, a, o) => { const z = o && o.z !== undefined ? o.z : geo.floorAt(x, y, 20), q = Object.assign(JSON.parse(JSON.stringify(K.g)), { id: ++id, kind, mode: 'patrol', x, y, z, px: x, py: y, pz: z, hx: x, hy: y, heading: a, path: null, v: 0, speed: 0 }, o || {}); K.s.guards.push(q); return q; };
  K.cam = (eye, at, fov) => { P.eye = eye; P.at = at; P.fov = fov || 32; };
  K.paint = (dt) => { K.clock += dt * 1000; K.s.said = []; live.call(V, K.s, 1, dt, 0, true); };
  /* Time passes for the figures only (still) or by the rules as well (play). */
  K.hold = (secs, each) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { K.s.time += 1 / 60; for (const l of [K.s.people, K.s.guards]) for (const q of l) { q.px = q.x; q.py = q.y; q.pz = q.z; } if (each) each(i, i / 60); K.paint(1 / 60); } };
  K.play = (secs, keys, each) => { const n = Math.round(secs * 60); for (let i = 0; i < n; i++) { STEP(K.s, Object.assign({ aim: 0 }, keys ? keys(i, i / 60) : {})); K.s.player.hp = max(K.s.player.hp, 500); if (each) each(i, i / 60); K.paint(1 / 60); } };
  K.step = (inp) => STEP(K.s, Object.assign({ aim: 0 }, inp || {}));
  /* A second pair of figures for whoever is not the player: the wolf behind Tom. */
  K.twin = () => { if (!K.F2) { K.F2 = WW.makeFigures(G); } return K.F2; };
  K.ready = () => { if (!K.s) K.begin(); K.paint(1 / 60); if (K.F2 && !(K.F2.body.ready && K.F2.man.ready)) { const s2 = Object.assign({}, K.s, { player: Object.assign({}, K.s.player) }); G.clear(); K.F2.player(s2, { x: s2.player.x, y: s2.player.y, z: s2.player.z }, 1 / 60, 0); } return !!(F.body.ready && F.man.ready && FK.ready && (!K.F2 || (K.F2.body.ready))); };
  K.png = () => { K.paint(0); return document.getElementById('game').toDataURL('image/png'); };
  /* Pictures from several cameras side by side, for looking for the right one. */
  K.sheet = (cams, wide) => { const W = document.getElementById('game'), k = (wide || 480) / W.width, C = document.createElement('canvas'), w = Math.round(W.width * k), h = Math.round(W.height * k), n = Math.min(4, cams.length); C.width = w * n; C.height = h * Math.ceil(cams.length / n); const c = C.getContext('2d'); c.imageSmoothingQuality = 'high'; cams.forEach((q, i) => { if (typeof q === 'function') q(); else K.cam(...q); K.paint(0); c.drawImage(W, (i % n) * w, Math.floor(i / n) * h, w, h); }); return C.toDataURL('image/png'); };
  // sculpted figures are only as good as they are near: they must take their fine net for a still
  K.frame = (i) => { const R = F.beast; return R; };
}
if (typeof module !== 'undefined') module.exports = { stageKit };
