/* The townspeople with a skin, clothes and faces of their own: twenty-one figures sculpted for the art test (js/folk_mesh.js, packed by tests/pack_folk.js) on the movements of the game.
 * The cones lead, as they do for Tom (js/man.js): man() and drape() in js/figures.js still say how somebody stands, walks, sits, flees, hangs in the jaws or lies. show() reads the joints out of them and hangs the sculpted bones on them.
 * Two things are told by the figure itself: how long its limbs are, and how it holds what it carries. As long as somebody carries his own goods his arms keep the hold they were sculpted with; without them they do what the cones do.
 * What is carried is a net of its own and is simply not drawn when it has been dropped. Children have no figure yet and stay cones.
 * Spaces and bones: see js/hero.js. Sculpted in metres, forward is -z; on the map a place is (x, height, y) in units, 40 to a metre. */
(function (root) {
  const WW = root.WW, { UNITS, Skeleton, joint, placeRods, numbers, work, v: { add, sub, mul, dot, len, norm, cross, mix, across, clamp, lerp, smooth }, q: { qmul, qrot, qaxis } } = WW.body, { UARM, FARM, HAND } = WW.parts;
  const { sin, cos, max, min, abs, sqrt, exp, hypot, floor, round } = Math, SIDES = ['L', 'R'], DOWN = [0, -1, 0], AHEAD = [0, 0, -1], ANKLE = 3.3, HIP = 33.4; // ANKLE, HIP: how high man() has them on somebody 68 units tall
  const between = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, q = a.map((v, i) => v * (1 - t) + b[i] * s), l = 1 / hypot(...q); return q.map((v) => v * l); };
  /* The shortest turn from one direction to another, both of length one. */
  const swing = (a, b) => { const c = cross(a, b), w = 1 + max(dot(a, b), -0.9999), l = 1 / hypot(c[0], c[1], c[2], w); return [c[0] * l, c[1] * l, c[2] * l, w * l]; };

  // ---- Who wears what ------------------------------------------------------------------------------------
  /* Wool as it was worn, linear. 1 gown, 2 what is worn over it, 3 under it, 5 hose, 7 hair, 0 skin. */
  const WOOL = [[0.175, 0.145, 0.105], [0.120, 0.118, 0.115], [0.075, 0.046, 0.028], [0.150, 0.066, 0.034], [0.190, 0.040, 0.026], [0.200, 0.085, 0.062], [0.042, 0.072, 0.130], [0.090, 0.125, 0.165], [0.235, 0.165, 0.045], [0.190, 0.115, 0.040], [0.068, 0.082, 0.032], [0.045, 0.085, 0.042], [0.085, 0.032, 0.045]], DULL = [0, 1, 2, 3, 9, 10], HOSE = [[0.040, 0.034, 0.030], [0.075, 0.046, 0.028], [0.120, 0.118, 0.115], [0.150, 0.066, 0.034], [0.042, 0.072, 0.130]];
  const HAIR = [[0.018, 0.014, 0.012], [0.052, 0.030, 0.017], [0.085, 0.040, 0.018], [0.200, 0.130, 0.060], [0.170, 0.062, 0.022], [0.052, 0.030, 0.017]], SKIN = [[0.345, 0.210, 0.140], [0.345, 0.190, 0.125], [0.30, 0.180, 0.110], [0.25, 0.135, 0.080], [0.385, 0.250, 0.180]];
  const BASE = [[0.34, 0.195, 0.130], WOOL[0], WOOL[2], [0.290, 0.250, 0.185], [0.420, 0.390, 0.330], HOSE[0], [0.055, 0.032, 0.020], [0.050, 0.030, 0.018], [0.120, 0.075, 0.042], [0.200, 0.135, 0.070], [0.140, 0.140, 0.145], [0.190, 0.145, 0.090], [1, 0.62, 0.28], [0.120, 0.085, 0.060], [0.300, 0.190, 0.090], [0.240, 0.200, 0.140], [0.03, 0.04, 0.05]];
  /* Which figures each trade has: for anybody, and for those who are old. The same name twice: twice as often. */
  const TRADE = {
    wife: [['wife', 'maid', 'washer', 'cloaked', 'alewife', 'market', 'wife', 'washer'], ['crone', 'market', 'alewife', 'cloaked']], fishwife: [['fishwife', 'fishwife', 'market'], ['fishwife', 'market']], porter: [['porter', 'porter', 'youth'], ['porter', 'elder']], carter: [['carter', 'carter', 'traveller'], ['carter', 'traveller']],
    smith: [['smith']], merchant: [['merchant', 'merchant', 'traveller'], ['elder', 'merchant']], baker: [['baker']], monk: [['friar']], beggar: [['beggar']], drunk: [['youth', 'traveller', 'carter'], ['traveller', 'carter']], steward: [['merchant']], clerk: [['friar']],
  };
  /* What each of them carries, by the game's own name for it. */
  const CARRIES = { washer: 'basket', cloaked: 'basket', maid: 'pails', alewife: 'jug', market: 'pannier', crone: 'staff', elder: 'staff', beggar: 'staff', porter: 'sack', carter: 'whip', smith: 'hammer', fishwife: 'creel', baker: 'tray', lady: 'lantern', watchman: 'spear' };
  /* Those who have a place in the story look the same in every town. */
  const KNOWN = { Agnes: 'wife', Hawise: 'alewife', Wilkin: 'carter', Alwin: 'baker' };
  /* The watch: one figure in an iron hat and a quilted coat, and each kind of man in colours of his own. Coats and hose, one of each for everybody. */
  const WATCH = { bill: [[[0.175, 0.145, 0.105], [0.130, 0.118, 0.100], [0.150, 0.110, 0.070]], [[0.190, 0.040, 0.026], [0.075, 0.046, 0.028], [0.040, 0.034, 0.030]]], bow: [[[0.068, 0.082, 0.032], [0.048, 0.072, 0.040]], [[0.075, 0.046, 0.028], [0.040, 0.034, 0.030]]], lantern: [[[0.105, 0.066, 0.038], [0.085, 0.052, 0.034]], [[0.040, 0.034, 0.030]]], captain: [[[0.020, 0.040, 0.105]], [[0.030, 0.030, 0.034]]] };
  /* o: somebody of the town with kind, look and name; age: years, if they are known. Gives { is: the figure, dye: other colours, carry } or null: he stays cones. */
  function fit(o, age) {
    if (WATCH[o.kind]) { const n = (o.look >>> 0) + (typeof o.id === 'number' ? o.id : 0), [coat, hose] = WATCH[o.kind]; return { is: 'watchman', dye: { 0: SKIN[n % SKIN.length], 1: coat[n % coat.length], 5: hose[floor(n / 3) % hose.length], 7: HAIR[floor(n / 5) % HAIR.length] }, carry: 'arms' }; }
    if (o.look === 'child' || !TRADE[o.kind]) return null; const n = o.look >>> 0, L = TRADE[o.kind], list = L[1] && age > 56 ? L[1] : L[0], is = KNOWN[(o.name || '').split(' ')[0]] || list[(n * 7 + 3) % 97 % list.length], dye = {}, one = (l, k) => l[floor(n / k) % l.length];
    if (is !== 'friar' && n % 4) { dye[1] = one(WOOL, 3); dye[2] = WOOL[one(DULL, 5)]; if (n % 3) dye[5] = one(HOSE, 11); } if (o.kind === 'clerk') { dye[1] = [0.030, 0.029, 0.032]; dye[2] = [0.022, 0.021, 0.024]; } if (o.kind === 'steward') { dye[1] = [0.052, 0.022, 0.026]; dye[2] = [0.030, 0.026, 0.026]; }
    if (!(age > 50) && !['crone', 'elder', 'beggar'].includes(is)) dye[7] = one(HAIR, 13); dye[0] = one(SKIN, 17); return { is, dye, carry: o.kind === 'drunk' ? 'mug' : CARRIES[is] };
  }

  // ---- Their shapes ----------------------------------------------------------------------------------------
  const RODS = [['hips', 'seat', 'waist', 4.9], ['chest', 'waist', 'neck', 4.8], ['head', 'chin', 'crown', 3.5], ['armL', 'shoulderL', 'elbowL', 2.1], ['armR', 'shoulderR', 'elbowR', 2.1], ['foreL', 'elbowL', 'wristL', 1.7], ['foreR', 'elbowR', 'wristR', 1.7], ['thighL', 'hipL', 'kneeL', 3], ['thighR', 'hipR', 'kneeR', 3], ['shinL', 'kneeL', 'ankleL', 2.1], ['shinR', 'kneeR', 'ankleR', 2.1]], THICK = RODS.map((r) => r[3]);
  /* The joints a figure has beside those it was sculpted with, and its bones: name, from, to, which way it leans. */
  function bonesOf(f) {
    const J = Object.assign({}, f.joints), at = f.face.at; J.seat = mix(J.hipL, J.hipR, 0.5); J.waist = mix(J.hips, J.chest, 0.4); J.nape = add(J.neck, [0, 0.03, 0]); J.chin = add(at, [0, -0.03, 0]); J.crown = add(at, [0, 0.05, 0]);
    const bones = [['hips', 'seat', 'waist', AHEAD], ['chest', 'waist', 'neck', AHEAD], ['head', 'nape', 'crown', AHEAD]], bent = (a, b, c, or) => { const v = across(sub(J[b], J[a]), norm(sub(J[c], J[a]))); return len(v) > 0.012 ? norm(v) : or; };
    for (const s of SIDES) { const p = bent('shoulder' + s, 'elbow' + s, 'wrist' + s, [0, 0, 1]); bones.push(['arm' + s, 'shoulder' + s, 'elbow' + s, p], ['fore' + s, 'elbow' + s, 'wrist' + s, p]); }
    for (const s of SIDES) { const p = bent('hip' + s, 'knee' + s, 'ankle' + s, AHEAD); J['tip' + s] = add(J['ankle' + s], [0, -0.0375, -0.125]); bones.push(['thigh' + s, 'hip' + s, 'knee' + s, p], ['shin' + s, 'knee' + s, 'ankle' + s, p], ['foot' + s, 'ankle' + s, 'tip' + s, [0, 1, 0]]); }
    for (const s of SIDES) bones.push(['skirt' + s, 'hip' + s, 'knee' + s, AHEAD]); for (const s of SIDES) bones.push(['lap' + s, 'knee' + s, 'ankle' + s, AHEAD]);
    f.swing.forEach((q, i) => { const n = 'swing' + 'AB'[i]; J[n] = q || J.wristL; J[n + 'End'] = add(J[n], [0, -0.3, 0]); bones.push([n, n, n + 'End', AHEAD]); }); return { joints: J, bones };
  }
  function* net(m) { if (!m) return null; const o = { n: m.n }; o.pos = Float32Array.from(yield* numbers(Int16Array, m.pos, m.n, 3), (v) => v / 2000); o.nor = Float32Array.from(yield* numbers(Int8Array, m.nor, m.n, 3), (v) => v / 127); yield; for (const k of ['bone', 'wt']) o[k] = yield* numbers(Uint8Array, m[k], m.n, 4); o.uv = yield* numbers(Uint16Array, m.uv, m.n, 2); o.idx = yield* numbers(Uint16Array, m.idx, m.tri, 3); return o; }
  /* Hair and beards end in locks: short strips that lie on them, stand off a little at their ends and have single hairs drawn on them. For who is near. */
  const LOCK = 19;
  function* locks(u) {
    const T = [], sums = [], P = (v) => [u.pos[v * 3] * 1000, u.pos[v * 3 + 1] * 1000, u.pos[v * 3 + 2] * 1000]; let area = 0, seed = 1247; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < u.idx.length; t += 3) { const v = u.idx[t]; if (u.bone[v * 4 + 3] !== 7 || u.wt[v * 4 + 3] < 45) continue; const a = P(v); area += len(cross(sub(P(u.idx[t + 1]), a), sub(P(u.idx[t + 2]), a))) / 2; T.push(t); sums.push(area); } yield;
    const n = min(1400, round(area * 0.038)); if (!n) return null; const o = { n: n * 6, pos: new Float32Array(n * 18), nor: new Float32Array(n * 18), bone: new Uint8Array(n * 24), wt: new Uint8Array(n * 24), uv: new Uint16Array(n * 12), idx: new Uint16Array(n * 12) };
    for (let i = 0; i < n; i++) {
      if (!(i & 127)) yield; const want = rnd() * area; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < want) lo = m + 1; else hi = m; } let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const f = [0, 1, 2].map((k) => u.idx[T[lo] + k]), s = [1 - a - b, a, b], blend = (A, w, k) => A[f[0] * w + k] * s[0] + A[f[1] * w + k] * s[1] + A[f[2] * w + k] * s[2], p = [0, 1, 2].map((k) => blend(u.pos, 3, k)), N = norm([0, 1, 2].map((k) => blend(u.nor, 3, k))), turn = (rnd() - 0.5) * 0.7;
      let D = norm([N[0] * N[1], N[1] * N[1] - 1.0001, N[2] * N[1]]); D = norm(add(D, mul(cross(D, N), turn))); const S = cross(D, N), long = 0.018 + 0.016 * rnd(), wide = 0.0026 + 0.0022 * rnd(), up = 0.0012 + 0.004 * rnd() * rnd(), id = floor(rnd() * 64), open = blend(u.wt, 4, 3) * (0.8 + 0.2 * rnd());
      for (let r = 0; r < 3; r++) for (let e = 0; e < 2; e++) {
        const v = i * 6 + r * 2 + e, t = r / 2, w = (e - 0.5) * wide * 2 * (1 - 0.35 * t), h = -0.0012 + (up + 0.0012) * t * (1.6 - 0.6 * t); for (let k = 0; k < 3; k++) { o.pos[v * 3 + k] = p[k] + D[k] * long * (t - 0.15) + S[k] * w + N[k] * h; o.nor[v * 3 + k] = N[k]; o.bone[v * 4 + k] = u.bone[f[0] * 4 + k]; o.wt[v * 4 + k] = u.wt[f[0] * 4 + k]; }
        o.bone[v * 4 + 3] = LOCK; o.wt[v * 4 + 3] = open; o.uv[v * 2] = ((id + 0.02 + 0.96 * e) / 64) * 65535; o.uv[v * 2 + 1] = t * 65535;
      }
      const q = i * 6; o.idx.set([q, q + 1, q + 3, q, q + 3, q + 2, q + 2, q + 3, q + 5, q + 2, q + 5, q + 4], i * 12);
    }
    return o;
  }
  function* unpack(M) {
    const all = {}; for (const id in M.figures) {
      const f = M.figures[id], B = bonesOf(f), J = B.joints, way = (a, b) => len(sub(J[b], J[a])) * UNITS, F = (all[id] = { id, f, B, J, near: yield* net(f.near), far: yield* net(f.far), load: yield* net(f.load), farLoad: yield* net(f.farLoad) }); if (B.bones.some((b, i) => b[0] !== M.bones[i])) throw new Error('js/folk_mesh.js has other bones than js/folk.js'); F.locks = yield* locks(F.near);
      F.leg = SIDES.map((s) => [way('hip' + s, 'knee' + s), way('knee' + s, 'ankle' + s)]); F.arm = SIDES.map((s) => [way('shoulder' + s, 'elbow' + s), way('elbow' + s, 'wrist' + s)]); F.long = f.hem === null ? 0 : smooth(0.34, 0.16, f.hem); F.spare = [[5, 6], [3, 4]].map((l) => { const held = (q) => !!F.load && F.load.bone.some((b, i) => i % 4 === 0 && q.includes(b)); return held(l) && !held(l[0] === 5 ? [3, 4] : [5, 6]); }); F.line = SIDES.map((s) => norm(sub(J['ankle' + s], J['hip' + s])));
      F.by = f.swing.map((q) => { if (!q) return null; const near = SIDES.find((s) => len(sub(q, J['wrist' + s])) < 0.22); return near ? 'fore' + near : 'chest'; }); const a = f.face, k = 1 / a.k; F.head = new Float32Array([a.u, a.v, a.w].flatMap((v) => [v[0] * k, v[1] * k, v[2] * k, -dot(v, a.at) * k])); yield;
    } return all;
  }

  // ---- Bones on the cones ------------------------------------------------------------------------------------
  /* P: somebody { F: his shape, K: his bones, hold: how far each arm keeps the hold it was sculpted with }. b: his cones. o: { dt, fresh, loose: 0 to 1 he does not hold himself up, carry: he has his own goods, rest: his arms are as they were sculpted, whether they hold something or not, step: how far they swing as he walks, busy: a hand that carries nothing does something else just now, reach: hands go exactly where the cones have them, sway }.
   * Afterwards the arms of the cones are where the sculpted ones are, for whatever the game puts into the hands. */
  function pose(P, b, o) {
    const { F, K } = P, J = F.J, T = WW.person.read(b), firm = 1 - o.loose, k = T.k, ankles = T.legs.map((l, i) => [l.ankle[0], l.ankle[1] + (J['ankle' + SIDES[i]][1] * UNITS - ANKLE * k) * firm, l.ankle[2]]); let seat = add(T.hips, mul(T.up, (J.seat[1] * UNITS - HIP * k) * firm));
    if (firm > 0.5) { let need = 0; ankles.forEach((a, i) => { const h = add(seat, mul(qrot(T.qh, sub(J['hip' + SIDES[i]], J.seat)), UNITS)), r = (F.leg[i][0] + F.leg[i][1]) * 0.9965, x = a[0] - h[0], z = a[2] - h[2]; need = max(need, h[1] - a[1] - sqrt(max(4, r * r - x * x - z * z))); }); seat[1] -= min(need, 12); }
    K.from = seat; K.turn('hips', seat, T.qh); K.turn('chest', K.carry('hips', J.waist), T.qc); K.turn('head', K.carry('chest', J.nape), T.qd); const ahead = qrot(T.qh, AHEAD);
    SIDES.forEach((s, i) => {
      const l = T.legs[i], [a, c] = F.leg[i], h = K.carry('hips', J['hip' + s]); let foot = ankles[i], way = sub(foot, h), d = len(way); if (d > (a + c) * 0.999) { foot = add(h, mul(way, ((a + c) * 0.999) / d)); way = sub(foot, h); } const dir = norm(way), bent = across(sub(l.knee, l.hip), norm(sub(l.ankle, l.hip))), n = len(bent), pole = norm(across(add(mul(bent, clamp(n / 3, 0, 1) / (n || 1)), mul(ahead, 0.35)), dir)), knee = joint(h, foot, a, c, pole);
      K.set('thigh' + s, h, sub(knee, h), pole); K.set('shin' + s, knee, sub(foot, knee), pole); K.set('foot' + s, foot, sub(l.ball, l.ankle), sub(knee, foot));
      // cloth: a short skirt goes with the thigh, a long one with the line from hip to ankle, and where the knee is bent both fold over it
      const th = K.bone('thigh' + s).skin, sh = K.bone('shin' + s).skin, fold = smooth(0.55, 1.35, Math.acos(clamp(dot(norm(sub(knee, h)), norm(sub(foot, knee))), -1, 1))), line = qmul(swing(qrot(T.qh, F.line[i]), dir), T.qh), q = between(line, th, 1 - 0.7 * F.long * (1 - fold)); K.turn('skirt' + s, h, q); K.turn('lap' + s, K.carry('skirt' + s, J['knee' + s]), between(q, sh, 0.92 * fold));
    });
    SIDES.forEach((s, i) => {
      const [a, c] = F.arm[i], A = T.arms[i], S = K.carry('chest', J['shoulder' + s]), want = o.rest && !(F.f.free[i] > 0.6) && !(o.busy && (F.spare[i] || !o.carry)) ? 1 : 0; P.hold[i] = o.fresh ? want : P.hold[i] + (want - P.hold[i]) * (1 - exp(-9 * o.dt)); if (abs(want - P.hold[i]) < 0.004) P.hold[i] = want; const w = P.hold[i];
      const goes = sub(A.wrist, A.shoulder), loose = o.reach ? A.wrist : add(S, mul(goes, (a + c) / A.long)), side = (e, g) => { const v = across(e, norm(g)), l = len(v); return l > 0.45 ? mul(v, 1 / l) : null; }, back = qrot(T.qc, [0, 0, 1]); let wrist = loose, pole = side(sub(A.elbow, A.shoulder), goes) || norm(across(back, norm(goes)));
      if (w > 0) { let W0 = K.carry('chest', J['wrist' + s]); if (o.step && (!o.carry || F.spare[i])) W0 = add(S, qrot(qaxis(norm(qrot(T.qc, [1, 0, 0])), o.step * (i ? -1 : 1)), sub(W0, S))); const g0 = sub(W0, S), p0 = side(sub(K.carry('chest', J['elbow' + s]), S), g0) || norm(across(back, norm(g0))); wrist = mix(loose, W0, w); pole = w === 1 ? p0 : norm(across(mix(pole, p0, w), norm(sub(wrist, S)))); }
      const e = joint(S, wrist, a, c, pole), g = sub(wrist, S), far = len(g); if (far > a + c - 0.01) wrist = add(S, mul(g, (a + c - 0.01) / far)); K.set('arm' + s, S, sub(e, S), pole); K.set('fore' + s, e, sub(wrist, e), pole);
      const put = (part, p, q) => { const n = part * 8; for (let j = 0; j < 3; j++) { b[n + j] = p[j]; b[n + 4 + j] = q[j]; } }; put(UARM[i], S, e); put(FARM[i], e, wrist); put(HAND[i], wrist, add(wrist, mul(sub(wrist, e), 0.26)));
    });
    F.by.forEach((by, i) => { if (!by) return; const n = 'swing' + 'AB'[i], h = hypot(T.qc[1], T.qc[3]) || 1, y = [0, T.qc[1] / h, 0, T.qc[3] / h], z = o.sway * (i ? 1 : -1); K.turn(n, K.carry(by, J[n]), qmul(y, qmul(qaxis([1, 0, 0], z), qaxis([0, 0, 1], z * 0.6)))); });
    placeRods(K, RODS, THICK, P.rods); return T;
  }

  // ---- What they are made of -----------------------------------------------------------------------------------
  /* From the art test (js/street_people.js there): 0 skin of the head, 1 to 5 wool and linen, 6 leather, 7 hair, 8 wood, 9 withies and straw, 10 iron, 11 sacking, 12 what glows, 13 fur, 14 what is eaten, 15 cord, 16 water, 17 the eyes, 18 bare hands and shins, 19 a lock of hair, 20 nails.
   * Cloth has 32 added round a limb and 64 where it hangs free. */
  const TILE = 16, STUFF = {
    held: [3, 4, 5, 6], // both arms, see bonesOf()
    vertex: `layout(location=6) in vec2 aUV; uniform vec3 uDye[17]; uniform vec4 uHead[3]; out vec3 vR, vH, vC, vT; out vec2 vUV; out float vAo; flat out int vMat;
      vec3 rest() { return aPos; }
      void more(inout vec3 p, vec3 n) {
        int m = int(aBone.w + .5), dye = m & 31; vec4 q = vec4(aPos, 1.); vec3 h = vec3(dot(uHead[0].xyz, aNor), dot(uHead[1].xyz, aNor), dot(uHead[2].xyz, aNor)), along = m == ${LOCK} ? vec3(0., -1., 0.) + aNor * aNor.y + vec3(0., 0., 1e-3) : uHead[0].xyz * h.z - uHead[2].xyz * h.x; // level on the skin of the head: the frame its picture of the fine form is told in
        vT = turn(along); vR = aPos; vMat = m; vC = uDye[dye == ${LOCK} ? 7 : dye > 16 ? 0 : dye]; vUV = aUV; vAo = aWt.w; vH = vec3(dot(uHead[0], q), dot(uHead[1], q), dot(uHead[2], q)); }`,
    matter: `in vec3 vR, vH, vC, vT; in vec2 vUV; in float vAo; flat in int vMat; uniform sampler2D uForm, uSkin, uFolds, uNoise; uniform float uMapped, uGrey;
      uniform vec4 uFace;  // man, age, stubble, own number
      uniform vec4 uEyes;  // where he looks: right, up; how far the lids are open; 1: his hair goes back from the brow
      uniform vec3 uHair;
      struct Stuff { vec3 c, N, Ns, own, soak; float rough, f0, gloss, ao, open, a; };
      vec3 unit(vec3 a, vec3 b) { float l = dot(a, a); return l > 1e-8 ? a * inversesqrt(l) : b; }
      /* How much of his hair a man still has here whose hair goes back. */
      float left(vec3 h) { return uEyes.w < .5 ? 1. : min(1. - smoothstep(-.020, .035, h.z + .35 * max(0., abs(h.x) - .02) + .9 * min(0., h.y - .060)), mix(1., 1. - smoothstep(.018, .036, h.z), smoothstep(-.006, .012, h.y))); }
      /* The head. Its pictures hold what the net cannot: the fine form, the lines of age, blood, shade, beard, brow and lips. */
      void face(inout Stuff s) {
        float man = uFace.x, age = uFace.y; vec4 f = vec4(.5), k = vec4(.4, .9, 0., .5); if (uMapped > .5) { f = texture(uForm, vUV); k = texture(uSkin, vUV); }
        vec3 T = unit(vT, vec3(0.)), B = cross(s.N, T); vec2 d = (f.xy * 2. - 1.) + (f.zw * 2. - 1.) * smoothstep(.15, 1., age) * 1.15; s.N = normalize(s.N + T * d.x + B * d.y);
        float wide = length(fwidth(vH)), bit = max(log2(wide * 8700.), 0.); bool fine = wide < .0045; vec4 n = texture(uNoise, vH.xy * 5. + vH.z * 3. + uFace.w), pore = fine ? textureLod(uNoise, vec2(vH.x + vH.z * .7, vH.y) * 34., bit) : vec4(.5); vec3 base = s.c;
        s.c *= .80; s.c *= vec3(1.) + (k.r - .40 + (n.r - .5) * .22) * vec3(.02, -.36, -.42); s.c *= .92 + .32 * (n.g - .5) + .22 * (pore.r - .5) + .08; s.c *= mix(vec3(.72, .52, .46), vec3(1.), smoothstep(.15, .80, k.g)); // blood shines through where little sky gets in
        float hairs = fine ? textureLod(uNoise, vec2(vH.x * 34. - abs(vH.x) / max(vH.x, 1e-4) * vH.y * 40., vH.y * 8. + abs(vH.x) * 4.), bit).g : .5, stub = smoothstep(.06, .75, k.b) * uFace.z; s.c = mix(s.c, s.c * .34 + uHair * .22, clamp(stub * (.50 + .75 * (pore.g - .25)), 0., .92));
        float lip = smoothstep(.42, .16, k.a), brow = smoothstep(mix(.74, .56, man), mix(1.02, .94, man), k.a + (hairs - .5) * .75 * step(.53, k.a)); s.c = mix(s.c, base * mix(vec3(.96, .44, .40), vec3(.86, .52, .46), man) * (.9 + .4 * (n.b - .5)), lip * mix(.62, .50, man) * (1. - .35 * age)); s.c = mix(s.c, uHair * .62 + base * .04, brow * mix(.72, .88, man));
        s.rough = mix(.42, .56, pore.b); s.rough = mix(s.rough, .36, max(lip * .8, smoothstep(.50, .66, k.r) * .45) * (1. - stub)); s.f0 = .028; s.gloss = .7; s.open = k.g; s.soak = vec3(.28, .20, .165);
        if (uEyes.w > .5) { float few = left(vH + vec3(0., 0., (hairs - .5) * .014 - .008)) * smoothstep(-.012, .010, vH.y) * smoothstep(.054, .064, abs(vH.x) + max(0., vH.y - .04)) * (1. - smoothstep(.006, .032, vH.z + (n.r - .5) * .016)); s.c = mix(s.c, s.c * .22 + uHair * .55, clamp(few * 1.7 * (.35 + 1.3 * hairs) - .10, 0., .90)); } // the last short hairs before the bald skin
        s.N = normalize(s.N + (pore.rgb - .5) * .10);
        #ifdef LOOK
          float day = 1. - uNMirror.w; if (day > 0.) { vec4 g = texture(uNoise, vH.xy * 11. + vH.z * 7. + uFace.w * 3.); float y = dot(s.c, vec3(.30, .55, .15)), blood = clamp((k.r - .30 + (g.b - .5) * .16) * 1.5, 0., 1.); vec3 w = mix(s.c, y * vec3(1.40, .93, .70), .30) * vec3(1.14, 1.02, .92) * mix(.90, 1.05, smoothstep(.30, .62, g.r * .6 + n.b * .4)) * mix(.84, 1., smoothstep(-.05, .03, vH.y + (g.g - .5) * .03)); s.c = mix(s.c, w * mix(vec3(1.), vec3(1.20, .82, .75), blood * .72), day); } // out in the wind all year: red in cheeks and nose, brown on the brow, soot in the lines
        #endif
      }
      /* The ball between the lids, seen from its middle: the pupil, a ring round the iris, shade under the upper lid. Sometimes the lid comes down. */
      void eye(inout Stuff s) {
        vec2 q = vUV * 2. - 1.; vec2 g = q - vec2(uEyes.x * .22, uEyes.y * .16 + .02); float r = length(g), aa = fwidth(r) * .8 + .01, spin = atan(g.y, g.x), streak = texture(uNoise, vec2(spin * .32, r * .35)).r;
        vec3 iris = mix(vec3(.052, .028, .013), vec3(.052, .070, .074), step(.55, fract(uFace.w * 7.13))) * (.45 + 1.3 * streak) * mix(1.25, .40, smoothstep(.28, .47, r)), white = mix(vec3(.30, .265, .235), vec3(.26, .125, .095), smoothstep(.50, .95, abs(q.x)) * .8);
        vec3 c = mix(iris, white, smoothstep(.47 - aa, .47 + aa, r)); c = mix(vec3(.004), c, smoothstep(.20 - aa, .20 + aa, r)); float lid = mix(.22, 1., smoothstep(.42, -.06, q.y)) * smoothstep(1.05, .60, abs(q.x)), shut = step(uEyes.z, .3);
        s.c = mix(c, vC * vec3(.80, .66, .62), shut); s.rough = mix(.10, .55, shut); s.f0 = .035; s.gloss = 1. - .6 * shut; s.open = mix(lid, .7, shut); s.ao *= mix(lid, .8, shut); s.soak = vec3(.3, .2, .16);
      }
      /* Wool and linen: kind 0 on the trunk, 1 round a limb, 2 hanging. It lies in folds, worn pale on their backs, and is wet from the shoulders and the hem when it rains. */
      void cloth(inout Stuff s, int kind, bool fur, float rain) {
        vec2 t = vUV * ${TILE}. , du = dFdx(t), dv = dFdy(t); vec3 px = dFdx(vP), py = dFdy(vP), T = px * dv.y - py * du.y, B = py * du.x - px * dv.x; float way = du.x * dv.y - du.y * dv.x < 0. ? -1. : 1.; T *= way * inversesqrt(max(dot(T, T), 1e-20)); B *= way * inversesqrt(max(dot(B, B), 1e-20));
        vec2 flat_ = vec2(vR.x + vR.z * .8, vR.y); vec4 big = texture(uNoise, flat_ * .9 + uFace.w); float wide = max(length(du), length(dv)); vec2 lean = vec2(0.);
        if (uMapped > .5) { vec2 at = uFace.w * vec2(3.7, 5.3); if (kind == 1) { float k = smoothstep(.40, .60, big.g); lean = (texture(uFolds, t * .5 + at).xy * 2. - 1.) * mix(.85, .32, k); if (wide < .012) lean += (textureLod(uFolds, t + at * 1.7, max(log2(wide * 256.), 0.)).xy * 2. - 1.) * mix(.08, .50, k) * smoothstep(.012, .008, wide); lean *= mix(.50, 1., smoothstep(.80, 1., vR.y)); } else lean = (texture(uFolds, t * vec2(1., kind == 0 ? .55 : .5) + at + vec2((big.b - .5) * .22, 0.)).zw * 2. - 1.) * (kind == 0 ? .74 : .64) * smoothstep(.30, .56, big.g); }
        float steep = dot(lean, lean); s.Ns = normalize(s.N + (T * lean.x + B * lean.y) * .9);
        vec2 m = kind == 1 ? t : t * vec2(1.75, kind == 0 ? 1.3 : 2.1); float weft = 0., warp = 0.; if (wide < .0125) { float l = max(log2(wide * 2300.), 0.); weft = textureLod(uNoise, m * vec2(4., 11.), l).r - .5; warp = textureLod(uNoise, m.yx * vec2(4., 9.) + .37, l).g - .5; } float fine = smoothstep(.0055, .0024, wide); vec2 a = sin(m * vec2(452.4, 603.2)); float knot = a.x * a.y * fine; // threads that cross; every single one only from near by
        vec3 soil = texture(uNoise, flat_ * vec2(1., .8) * 3.1 + uFace.w * 1.7).rgb, nap = texture(uNoise, flat_ * 9.3 + .21).rgb - .5; float stain = smoothstep(.50, .74, soil.r + nap.g * .30) * .30, worn = smoothstep(.54, .78, soil.g + nap.r * .35);
        s.c *= 1. + (weft + warp) * mix(.05, .30, smoothstep(.0125, .0045, wide)) + knot * .16 + (big.r - .5) * .16 + nap.b * .20; s.c *= mix(vec3(1.), vec3(.66, .57, .47), stain) * (1. + .10 * worn); s.c *= mix(1.03, .93, smoothstep(.02, .70, steep));
        s.N = normalize(s.Ns + (T * (warp * .80 + a.x * fine * .16 + nap.r * .34) + B * (weft * .80 + a.y * fine * .16 + nap.g * .34)) * (fur ? 1.6 : .36)); if (fur) { float tuft = texture(uNoise, flat_ * vec2(11., 5.)).g; s.c *= .45 + 1.25 * tuft; }
        float hem = smoothstep(.50, .02, vR.y - .16 * (big.b - .3)), wet = clamp(hem * mix(.5, 1., rain) + rain * smoothstep(.45, .95, s.Ns.y) * .75, 0., 1.); s.c *= mix(1., .50, wet) * mix(vec3(1.), vec3(.86, .78, .68), hem * .7); 
        #ifdef LOOK
          float day = 1. - uNMirror.w; if (day > 0.) { // undyed wool or a dye that has gone in ten winters, dirt where one kneels, wipes one's hands and drags a hem through the lane; the threads show in the grey light
            float y = dot(s.c, vec3(.30, .55, .15)), gay = (max(s.c.r, max(s.c.g, s.c.b)) - min(s.c.r, min(s.c.g, s.c.b))) / max(max(s.c.r, max(s.c.g, s.c.b)), .01), mud = smoothstep(.92, .10, vR.y + (big.g - .5) * .85 + nap.r * .26), hand = smoothstep(.50, .70, soil.b * .65 + big.r * .35) * smoothstep(.3, .8, vR.y) * smoothstep(1.35, 1.0, vR.y);
            vec3 k = mix(s.c, y * vec3(1.10, 1.00, .84), min(.44 + .72 * gay, .80)) * (1. + .10 * gay) * (1. + (weft + warp) * .22 * smoothstep(.0125, .0045, wide)) * mix(1.14, .64, smoothstep(.02, .50, steep)) * mix(.78, 1.18, soil.g) * (1. + nap.r * .20); k = mix(k, k * vec3(.50, .45, .40), hand * .6); s.c = mix(s.c, mix(k, vec3(.050, .041, .032) * (.7 + .6 * soil.r), mud * .80), day);
          }
        #endif
        s.rough = clamp(mix(.86, .66, wet) + nap.r * .30 - stain * .20, .52, .95); s.f0 = mix(.012, .022, wet); s.gloss = .10 + .35 * wet; s.open = s.ao * (1. - .22 * steep); s.ao *= 1. - .18 * smoothstep(.05, .6, steep);
      }
      /* By day no head of hair burns: it is dull with smoke and grease. */
      vec3 greasy(vec3 c) {
        #ifdef LOOK
          return mix(c, mix(c, dot(c, vec3(.30, .55, .15)) * vec3(1.26, .94, .66), .52) * .86, 1. - uNMirror.w);
        #else
          return c;
        #endif
      }
      Stuff stuff(vec3 N, float rain) {
        Stuff s; s.ao = vAo; s.own = vec3(0.); s.a = 1.; if (!gl_FrontFacing) { N = -N; s.ao *= .42; } // the inner side of cloth lies in its own shade
        int mat = vMat & 31; s.N = s.Ns = N; s.rough = .78; s.f0 = .020; s.gloss = .3; s.c = vC; s.open = s.ao; s.soak = vec3(0.);
        if (mat == 0) { face(s); return s; }
        if (mat == 17) { eye(s); return s; }
        if ((mat >= 1 && mat <= 5) || mat == 11 || mat == 13) { cloth(s, vMat >= 64 ? 2 : vMat >= 32 ? 1 : 0, mat == 13, rain); return s; }
        vec2 uv = vec2(vR.x + vR.z * .8, vR.y); vec3 big = texture(uNoise, uv * 1.7 + uFace.w).rgb - .5, weave = texture(uNoise, uv * vec2(11., 7.)).rgb - .5;
        if (mat == 20) { s.c *= vec3(.98, .92, .90); s.rough = .34; s.f0 = .035; s.gloss = .8; s.soak = vec3(.25, .20, .16); return s; }
        if (mat == 18) { // hands that work in the cold, and bare shins
          vec3 fine = texture(uNoise, uv * 30.).rgb - .5; s.c *= vec3(1.) + (weave.g * .9 + .14) * vec3(.12, -.34, -.42) + fine.r * .22; s.c *= mix(vec3(.70, .50, .44), vec3(1.), smoothstep(.10, .85, vAo)); s.ao = s.open = mix(.5, 1., vAo); s.N = normalize(N + fine * .16);
          #ifdef LOOK
            { float y = dot(s.c, vec3(.30, .55, .15)); s.c = mix(s.c, mix(s.c, y * vec3(1.40, .93, .70), .30) * vec3(1.12, 1.01, .92) * mix(.72, 1.02, smoothstep(-.18, .20, weave.r + big.g * .6)) * mix(vec3(1.), vec3(1.24, .76, .68), smoothstep(.02, .30, weave.g + big.r * .5) * smoothstep(.5, 1., vAo)), 1. - uNMirror.w); } // earth in the skin, and blood in what sticks out
          #endif
          s.rough = .50; s.f0 = .028; s.gloss = .6; s.soak = vec3(.28, .20, .165); return s;
        }
        if (mat == ${LOCK}) { // a lock: a strip with hairs drawn on it, fewer toward its end
          float id = floor(vUV.x * 64.), side = fract(vUV.x * 64.), along = vUV.y, hair = texture(uNoise, vec2(side * .42 + id * .137, along * .07 + id * .371)).r; s.a = smoothstep(-.04, .07, hair - mix(.34, .60, along * along)) * smoothstep(.0, .10, side) * smoothstep(1., .90, side) * smoothstep(.45, .80, left(vH));
          vec3 S = unit(vT, vec3(0., -1., 0.)); s.c *= (.35 + 1.45 * hair) * mix(.70, 1.08, along) * (.86 + .28 * fract(id * .618)); s.c = greasy(s.c); s.N = normalize(N + cross(S, N) * (side - .5) * 1.1 + cross(S, N) * (hair - .5) * 1.2); s.ao *= mix(.55, 1., along); s.rough = .5; s.f0 = .035; s.gloss = .5; return s;
        }
        if (mat == 7) { // hair: strands that fall from the parting, darker where it parts and between the locks
          float top = smoothstep(.02, .09, vH.y), across = mix(atan(vH.x, vH.z + .012) * .085, vH.z, top * .85), lock = texture(uNoise, vec2(across * 9., vH.y * .8 + vH.x * .5)).r - .5, hair = texture(uNoise, vec2(across * 62., vH.y * 1.6 + abs(vH.x) * 1.5)).g + texture(uNoise, vec2(across * 23., vH.y * 1.1 + abs(vH.x))).b - 1., part = exp(-vH.x * vH.x / .000010) * smoothstep(.06, .09, vH.y) * (1. - uFace.x);
          s.c *= (1. + lock * 1.5 + hair * 1.7) * (1. - .55 * part); s.c = greasy(s.c); s.N = normalize(N + vec3(hair * .7 + lock * .7, 0., hair * .8 + lock * .6)); if (uEyes.w > .5) s.a = smoothstep(.30, .62, left(vH) + hair * .55 + lock * .35); s.open *= .75 + .8 * lock; s.rough = .50; s.f0 = .035; s.gloss = .5; return s;
        }
        if (mat == 6) { s.c *= 1. + big.r * .8 + weave.r * .4; s.N = normalize(N + (big - N * dot(big, N)) * .22 + (weave - N * dot(weave, N)) * .16); s.rough = .40 + big.g * .2; s.f0 = .040; s.gloss = .7; return s; }
        if (mat == 9) { float a = sin(vR.y * 330.), b = sin((vR.x - vR.z) * 210.), k = a * b; s.c *= .72 + .38 * k + big.r * .7; s.N = normalize(N + (vec3(b, a, -b) * k) * .16); s.rough = .6; return s; } // withies and straw
        if (mat == 10) { s.c *= 1. + big.r * .8; s.N = normalize(N + (weave - N * dot(weave, N)) * .12); s.rough = .32 + big.g * .2; s.f0 = .30; s.gloss = 1.; return s; }
        if (mat == 12) { float up = clamp(.5 + .5 * N.y, 0., 1.); s.own = vec3(5.2, 2.7, .95) * (.75 + .5 * big.r) * (1. - .35 * up); s.c = vec3(.1); return s; }
        if (mat == 16) { s.rough = .07; s.f0 = .03; s.gloss = 1.; s.N = normalize(N + big * .12); return s; }
        if (mat == 8) { float g = texture(uNoise, vec2((vR.x + vR.z) * 14., vR.y * 1.6)).r - .5; s.c *= 1. + g * 1.2; s.rough = .55; s.f0 = .030; s.gloss = .5; return s; }
        s.c *= 1. + big.r * .5 + weave.r * .6; s.N = normalize(N + (weave - N * dot(weave, N)) * .22); s.rough = .7; return s; // bread, cord
      }
      void made(inout vec3 N, vec3 V, inout Matter m, inout vec3 glow, inout float a) {
        Stuff s = stuff(N, max(uWet.x, uWet.y)); if (s.a < (uSoft > .5 ? .04 : .5)) discard; a = uSoft > .5 ? s.a : 1.; float grey = dot(s.c, vec3(.32, .53, .15)); s.c = mix(s.c, vec3(grey), uGrey * .78) * (1. - .3 * uGrey); // in the hunt nothing but blood is red
        N = s.N; m = Matter(s.c, s.rough, s.f0, s.gloss, s.ao * mix(.55, 1., s.open)); gSoak = s.soak; gBroad = s.Ns; glow = s.own * (1. - .4 * uGrey); }`,
  };
  /* A repeating value noise, four smooth ones with their own seeds, made on the processor so it is the same everywhere. */
  function* noise(n) {
    const px = new Uint8Array(n * n * 4); let seed = 1247; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let ch = 0; ch < 4; ch++) {
      const acc = new Float32Array(n * n); for (const [cells, amp] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) {
        const g = Array.from({ length: cells * cells }, rnd), s = n / cells, at = (i, j) => g[(j % cells) * cells + (i % cells)];
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / s, fy = y / s, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); acc[y * n + x] += amp * ((at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v); } yield;
      }
      for (let i = 0; i < n * n; i++) px[i * 4 + ch] = round(acc[i] * 255);
    }
    return px;
  }

  // ---- All of them ---------------------------------------------------------------------------------------------
  /* G: the renderer; without a card (tests) they have bones as soon as take() has been given their data, but nothing is drawn. */
  WW.makeFolk = function (G, src) {
    const gl = G.gl, E = gl ? WW.makeBodies(G) : null, W = { there: false, failed: null, data: null, grey: 0, fit, show, make, get ready() { return W.there || !!W.failed || !gl; } }; let progs = null, card = null, tries = 0, first = [], spare = null; const low = () => G.quality === 'low';
    /* Their data comes when the page already stands, after Tom's, and is unpacked piece by piece behind the title. */
    function load() { const fail = (e) => { W.failed = e; console.error(e); }, go = () => work(unpack(WW.folkMesh), take, fail); if (WW.folkMesh) return go(); const s = document.createElement('script'); s.src = src + (tries ? '?again=' + tries : ''); s.onload = go; s.onerror = () => { s.remove(); if (++tries < 8) setTimeout(load, 500 * tries); else fail(new Error(src + ' is missing')); }; document.body.append(s); }
    function take(d) { W.data = d; if (!E) { W.there = true; return; } progs = E.programs({ folk: STUFF }); work(noise(256), (px) => { spare = px; wait(); }); }
    function wait() { if (gl.isContextLost()) return setTimeout(wait, 200); if (!card || card.made !== G.made) upload(); if (progs.ready() && card.done && card.maps) { progs.set; first = Object.keys(W.data); } else setTimeout(wait, 16); }
    function upload() {
      const mine = (card = { made: G.made, done: false, maps: null, nets: {} }), gone = () => gl.isContextLost() || mine.made !== G.made, solid = (m) => m && E.mesh([{ loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone }, { loc: 3, size: 4, data: m.wt, unit: 1 }, { loc: 6, size: 2, data: m.uv, unit: 1 }], m.idx); E.forget();
      work((function* () { for (const id in W.data) { if (gone()) return; const F = W.data[id], less = low(); mine.nets[id] = { near: less ? null : solid(F.near), load: less ? null : solid(F.load), far: solid(F.far), farLoad: solid(F.farLoad), locks: less ? null : solid(F.locks) }; yield; } })(), () => { mine.done = true; }, (e) => { W.failed = e; console.error(e); });
      const P = WW.folkMesh.pictures, names = ['form', 'skin', 'folds']; Promise.all(names.map((k) => E.picture('data:image/webp;base64,' + P[k]))).then((b) => { if (gone()) return; mine.maps = b.map((q, i) => { const t = four(q, i === 2); q.close(); return t; }); mine.noise = smoothly(256, 256, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, spare); gl.generateMipmap(gl.TEXTURE_2D); }).catch((e) => { W.failed = e; console.error(e); });
    }
    function smoothly(w, h, again) { const T = gl.TEXTURE_2D, t = gl.createTexture(), edge = again ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(T, t); gl.texStorage2D(T, floor(Math.log2(max(w, h))) + 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, edge], [gl.TEXTURE_WRAP_T, edge]]) gl.texParameteri(T, k, v); return t; }
    /* Each shared picture holds four values to a dot, as four grey pictures beside each other; here they are laid together. */
    function four(b, again) {
      const T = gl.TEXTURE_2D, w = b.width / 2, h = b.height / 2, raw = gl.createTexture(), fb = gl.createFramebuffer(), vao = gl.createVertexArray(), on = [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE, gl.SCISSOR_TEST].filter((k) => gl.isEnabled(k)), view = gl.getParameter(gl.VIEWPORT), was = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(T, raw); gl.texStorage2D(T, 1, gl.R8, b.width, b.height); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(T, 0, 0, 0, b.width, b.height, gl.RED, gl.UNSIGNED_BYTE, b); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      const to = smoothly(w, h, again), p = G.finish(G.begin('void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }', 'uniform sampler2D uPic; out vec4 o; void main() { ivec2 q = ivec2(gl_FragCoord.xy), n = textureSize(uPic, 0) / 2; o = vec4(texelFetch(uPic, q, 0).r, texelFetch(uPic, q + ivec2(n.x, 0), 0).r, texelFetch(uPic, q + ivec2(0, n.y), 0).r, texelFetch(uPic, q + n, 0).r); }'));
      on.forEach((k) => gl.disable(k)); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, to, 0); gl.viewport(0, 0, w, h); gl.useProgram(p.p); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(T, raw); gl.uniform1i(p.u.uPic, 3); gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.viewport(...view); on.forEach((k) => gl.enable(k));
      gl.bindTexture(T, to); gl.generateMipmap(T); gl.deleteFramebuffer(fb); gl.deleteTexture(raw); gl.deleteVertexArray(vao); gl.deleteProgram(p.p); return to;
    }
    const whole = () => { if (gl.isContextLost()) return false; if (card.made !== G.made) { W.there = false; first = []; wait(); return false; } return card.done && !!card.maps; };
    W.again = () => { if (card && W.data) whole(); };
    /* Called for every picture: behind the title each of them is drawn once, unseen (see E.unseen), two to a picture; only then do they walk about. */
    W.warm = () => { if (!first.length || !whole()) return; for (const id of first.splice(0, 2)) { const B = make({ is: id, dye: {} }, 0); B.K.from = [0, 0, 0]; G.bodies.push({ cast: (to) => E.unseen(() => B.cast(to)), draw: (lamps) => E.unseen(() => { B.paint(lamps, 1e4); B.paint(lamps, 1); }) }); } if (!first.length) W.there = true; };

    /* Somebody: fit as fit() gives it, own: a number of his own. */
    function make(fit, own) {
      const F = W.data[fit.is], f = F.f, K = new Skeleton(F.B), dye = new Float32Array(17 * 3), P = { F, K, hold: [0, 0], rods: new Float32Array(RODS.length * 8), carry: false, own: (own * 2.399) % 6.283, breath: 0, rim: 0, fade: 0, hurt: [0, 0, 0, 0], glow: 0, eyes: [0, 0, 1], fresh: true, wears: [] }, box = { cx: 0, cy: 0, cz: 0, hx: 30, hy: 44, hz: 30 }, e = f.face;
      BASE.forEach((b, m) => { const c = fit.dye[m] || f.dyes[m] || b, g = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2], w = c.map((v) => lerp(v, g, !m ? 0.32 : m < 6 ? 0.26 : 0) * (m < 6 ? 1.25 : 1)); dye.set(w, m * 3); P.wears.push(w); }); // wool that has been worn for years, faces at night
      const tell = (name) => { const p = E.tell(progs.set[name], P), u = p.u; if (u.uHead) gl.uniform4fv(u.uHead, F.head); if (u.uDye) gl.uniform3fv(u.uDye, dye); return p; };
      P.cast = (to) => { if (!whole()) return; const p = tell('folk depth'), N = card.nets[F.id]; gl.uniformMatrix4fv(p.u.uTo, false, to); gl.disable(gl.CULL_FACE); N.far.draw(); if (P.carry && N.farLoad) N.farLoad.draw(); gl.enable(gl.CULL_FACE); };
      P.draw = (lamps) => { const c = K.from; box.cx = c[0]; box.cy = c[1]; box.cz = c[2]; P.paint(lamps, (G.h * 40) / (G.tan * max(hypot(c[0] - G.eye[0], c[1] - G.eye[1], c[2] - G.eye[2]), 20))); };
      /* px: how tall 80 units are in the picture where he stands. */
      P.paint = (lamps, px) => {
        if (!whole()) return; const p = tell('folk'), u = p.u, N = card.nets[F.id], near = N.near && !low() && px > (G.quality === 'high' ? 240 : 400), soft = E.soft(); lamps(p, box); gl.uniform1f(u.uMapped, 1); gl.uniform1f(u.uGrey, W.grey); E.bind(u.uForm, 5, card.maps[0]); E.bind(u.uSkin, 6, card.maps[1]); E.bind(u.uFolds, 7, card.maps[2]); E.bind(u.uNoise, 11, card.noise);
        gl.uniform4f(u.uFace, e.man, e.age, e.stubble, P.own); gl.uniform4f(u.uEyes, P.eyes[0], P.eyes[1], P.eyes[2], e.back); gl.uniform3f(u.uHair, dye[21], dye[22], dye[23]); gl.uniform1f(u.uSoft, 0); gl.disable(gl.CULL_FACE); // cloth is seen from both sides
        (near ? N.near : N.far).draw(); const load = near ? N.load : N.farLoad; if (P.carry && load) load.draw(); if (near && N.locks && px > 420) { if (soft) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uSoft, 1); } N.locks.draw(); if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); } gl.enable(gl.CULL_FACE);
      };
      return P;
    }
    /* Once a picture for each of them, after man() has filled his cones b. o: what pose() asks for, and { t: the time, dead, rim, fade, hurt: [r, g, b, how much], cold: nobody is drawn, only the bones are set }. */
    function show(P, b, o) {
      o.fresh = P.fresh; P.fresh = false; P.carry = o.carry; pose(P, b, o); P.rim = o.rim; P.fade = o.fade || 0; for (let i = 0; i < 4; i++) P.hurt[i] = o.hurt[i];
      const t = o.t, w = P.own; P.eyes[0] = 0.25 * sin(t * 0.7 + w); P.eyes[2] = o.dead || sin(t * 0.9 + w * 5) * sin(t * 0.37 + w * 3) > 0.93 ? 0 : 1; if (E) G.bodies.push(P); return P;
    }
    if (gl && typeof document !== 'undefined') load(); W.take = take; return W;
  };
  WW.folk = { fit, unpack, pose, noise, TRADE, CARRIES, RODS, STUFF };
})(typeof window !== 'undefined' ? window : globalThis);
