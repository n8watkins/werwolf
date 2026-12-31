/* The wolf's body: his hide, two coats of hair, teeth, eyes and claws, and what is left of his clothes, hung on the bones of WolfRig (js/beast.js), which leads.
 * His net and his pictures are in js/wolf_mesh.js, sculpted in metres and standing upright; js/hero.js carries, lights and draws them.
 * The rig's neck and skull are longer than his. Paws, hands, jaws and eyes stay where the rig has them, for they stand on the ground or hold somebody; so his trunk sits a little further forward than the rig's, and arms and legs find their own way between. */
(function (root) {
  const WW = root.WW, { UNITS, Skeleton, Trail, joint, placeRods, thick, net, joined, work, NOISE, v: { add, sub, mul, dot, len, norm, cross, mix, across, clamp, lerp, smooth }, q: { qmul, qrot, qaxis } } = WW.body, { sin, cos, max, min, abs, floor, sqrt, PI, exp, hypot, atan2 } = Math, TAU = PI * 2;
  const wrap = (a) => a - Math.round(a / TAU) * TAU, frac = (x) => x - floor(x);
  let seed = 1; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

  // ---- From the rig's bones to his -----------------------------------------------------------------------
  /* A direction and a point of one of the rig's frames: right, up (along the back: to his back), ahead. */
  const ax = (F, r, u, f) => [F[3] * r + F[6] * u + F[9] * f, F[4] * r + F[7] * u + F[10] * f, F[5] * r + F[8] * u + F[11] * f], pt = (F, r, u, f) => { const a = ax(F, r, u, f); return [a[0] + F[0], a[1] + F[1], a[2] + F[2]]; }, J3 = (J, i) => [J[i], J[i + 1], J[i + 2]];
  /* HEAD: where the joint of his head lies in the rig's frame D, so that his fangs and his eyes come where the rig has them, each within a unit. LONG: how much his trunk is stretched toward the rig's length. MOST: no bone more than that. */
  const HEAD = [0, 0.85, 6.0], LONG = 1.095, MOST = 1.095, GAPE = 0.34; // GAPE: how far his jaw is open as he is sculpted, radians
  const PALM = 1.5, BALL = 2.08, FLAT = 0.19; // how high the joints of his palm and of the ball of his foot lie over the ground, and how the toes slope down from there
  /* A direction of length one that falls no more steeply than `least` (up is 1): fingers do not go into the ground. */
  const above = (d, least) => { if (d[1] >= least || least > 0.9) return d; const l = hypot(d[0], d[2]) || 1e-6, k = sqrt(1 - least * least) / l; return [d[0] * k, least, d[2] * k]; };
  /* R: the rig after solve(). o: { a: which way he goes, open: how far the jaws, ears: [2], turned: [2], curl: [2] how far the fingers of a free hand are drawn in, grip: [2] 1 where a hand holds an edge, low: no finger goes lower than this (or than the ground the rig knows of) }. */
  function pose(K, R, o) {
    const { H, C, N, D } = R, J = K.J, B = (n) => K.bone(n), ahead = [cos(o.a), 0, sin(o.a)];
    const headAt = pt(D, HEAD[0], HEAD[1], HEAD[2]), nf = ax(N, 0, 0, 1), cf = ax(C, 0, 0, 1), hf = ax(H, 0, 0, 1), cu = ax(C, 0, 1, 0), hu = ax(H, 0, 1, 0), sf = norm(add(hf, cf));
    const neckAt = sub(headAt, mul(nf, B('neck').long * LONG)), chestAt = sub(neckAt, mul(cf, B('chest').long * LONG)), waistAt = sub(chestAt, mul(sf, B('spine').long * LONG)), hipAt = sub(waistAt, mul(hf, B('pelvis').long * LONG)); K.from = hipAt;
    K.set('pelvis', hipAt, hf, hu, LONG); K.set('spine', waistAt, sf, add(hu, cu), LONG); K.set('chest', chestAt, cf, cu, LONG); K.set('neck', neckAt, nf, ax(N, 0, 1, 0), LONG);
    const qh = K.set('head', headAt, ax(D, 0, 0, 1), ax(D, 0, 1, 0)), right = ax(D, 1, 0, 0);
    K.turn('jaw', K.carry('head', J.jaw), qmul(qaxis(right, GAPE - o.open), qh)); // turning about his right lifts the nose, so the jaw opens the other way
    ['L', 'R'].forEach((s, i) => { const axis = qrot(qh, sub(J['earTip' + s], J['ear' + s])); K.turn('ear' + s, K.carry('head', J['ear' + s]), qmul(qaxis(right, o.ears[i]), qmul(qaxis(axis, o.turned[i] * (i ? -1 : 1)), qh)), MOST); });
    for (let i = 0; i < 2; i++) { // arms
      const s = i ? 'R' : 'L', e = i ? 1 : -1, A = R.J[i + 2], rs = J3(A, 0), re = J3(A, 3), rw = J3(A, 6), palm = J3(A, 9), tip = J3(A, 12), up = B('upper' + s), fore = B('fore' + s), hand = B('hand' + s), hd = norm(sub(palm, rw)); const hold = o.grip[i], { lx, ly, gr } = R.feet[i + 2] /* how steep it is under his hand: hand and fingers lie along it */; let fd = norm(mix(sub(tip, palm), [ahead[0] * 7, -1.6, ahead[2] * 7], hold)); fd = norm([fd[0], fd[1] + lx * fd[0] + ly * fd[2], fd[2]]); // over the edge he holds, his fingers bend and lie on what is behind it
      // the back of the hand: the side to which the wrist stands off the fingers; where hand and fingers are one line, outward
      const out = across(add(ax(C, e, 0.2, 0), mul(ahead, 0.4)), fd), back = norm(add(mix(add(mul(across(sub(rw, palm), fd), 0.16), mul(out, 0.22)), [0, 3, 0], hold), mul([-lx, 0, -ly], 1.4 + 1.6 * hold))), knuckle = add(palm, mul(back, PALM)), slope = FLAT * 0.85 + (o.curl[i] || 0); fd = above(sub(mul(fd, cos(slope)), mul(back, sin(slope))), (max(gr, o.low) + 0.4 - knuckle[1]) / B('finger' + s).long + lx * fd[0] + ly * fd[2]);
      const wrist = sub(knuckle, mul(hd, hand.long)); let sh = K.carry('chest', J['shoulder' + s]); const rel = sub(rs, [C[0], C[1], C[2]]); // the blade goes with the rig's: along the ribs after the hand, and in under him on all fours
      sh = add(sh, add(mul(cf, clamp(dot(rel, cf) - 15, -3, 3)), ax(C, e * (clamp(abs(dot(rel, ax(C, 1, 0, 0))), 8.5, 9.6) - 9.6 + (K.wide || 0)), 0, 0)));
      const L = up.long + fore.long - 0.05, way = sub(wrist, sh), far = len(way); if (far > L * MOST) sh = add(sh, mul(way, min(far - L * MOST, 4) / far)); { const c = sub(sh, chestAt), l = len(c), k = B('clav' + s).long; sh = add(chestAt, mul(c, clamp(l, k * 0.92 + (K.wide || 0), k * MOST + (K.wide || 0)) / l)); } // it slides round the ribs, it is no longer or shorter for that
      const g = clamp(len(sub(wrist, sh)) / L, 1, MOST), pole = add(across(sub(re, rs), norm(sub(rw, rs))), mul(ahead, -1.2)), el = joint(sh, wrist, up.long * g, fore.long * g, pole), blade = sub(sh, chestAt);
      // an arm swung up takes its blade with it a third of the way, and only half of its own turn is in the shoulder: or the skin of his side stands out like a sail
      const upper = K.set('upper' + s, sh, sub(el, sh), K.lean('chest', 'upper' + s, sub(el, sh), pole, 0.5), g), lie = B('clav' + s).ref; K.set('clav' + s, chestAt, blade, mix(qrot(B('chest').skin, lie), qrot(upper, lie), 0.35), len(blade) / B('clav' + s).long); K.set('fore' + s, el, sub(wrist, el), pole, g); const N = norm([-lx, 1, -ly]), on = norm(across(ahead, N)); K.set('hand' + s, wrist, hd, mix(back, sub(mul(N, dot(hd, on)), mul(on, dot(hd, N))), hold)); /* hanging, the back of his hand is toward him; as he comes up over it, it turns upward and then ahead */ K.set('finger' + s, knuckle, fd, back);
    }
    for (let i = 0; i < 2; i++) { // hind legs: the ball of the foot is where the rig has it; the heel gives first, then the bones a little
      const s = i ? 'R' : 'L', A = R.J[i], f = R.feet[i], rh = J3(A, 0), rk = J3(A, 3), hockR = J3(A, 6), b0 = J3(A, 9), foot = B('foot' + s), toe = B('toe' + s), thigh = B('thigh' + s), shin = B('shin' + s), hip = K.carry('pelvis', J['hip' + s]);
      let td = norm(sub(J3(A, 12), b0)); td = norm([td[0], td[1] + f.lx * td[0] + f.ly * td[2], td[2]]); let up = norm(sub(hockR, b0)), n = norm(across(add(up, [-f.lx, 0, -f.ly]), td)), ball = add(b0, mul(n, BALL)); const L = thigh.long + shin.long - 0.05, to = norm(sub(hip, ball)), over = () => len(sub(hock, hip)) - L * MOST; up = norm(sub(hockR, ball)); let hock = add(ball, mul(up, foot.long * 1.08));
      for (let k = 0; k < 24 && len(sub(hock, hip)) > L * 1.03; k++) { up = norm(add(up, mul(to, 0.16))); hock = add(ball, mul(up, foot.long * 1.08)); }
      if (over() > 0) { // stretched out behind him, on a wall or in a leap: a paw that holds lifts off its ball and pushes with the toes, a free one comes after him
        if (f.on && !f.free) { const tip = add(ball, mul(td, toe.long)); for (let k = 0; k < 24 && over() > 0 && dot(td, to) > -0.2; k++) { td = norm(sub(td, mul(to, 0.14))); ball = sub(tip, mul(td, toe.long)); hock = add(ball, mul(up, foot.long * 1.08)); } n = norm(across(n, td)); }
        if (over() > 0) { const by = mul(norm(sub(hip, hock)), over()); ball = add(ball, by); hock = add(hock, by); }
      }
      const g = clamp(len(sub(hock, hip)) / L, 1, MOST), pole = add(across(sub(rk, rh), norm(sub(hockR, rh))), mul(ahead, 1.5)), knee = joint(hip, hock, thigh.long * g, shin.long * g, pole);
      K.set('thigh' + s, hip, sub(knee, hip), pole, g); K.set('shin' + s, knee, sub(hock, knee), pole, g); K.set('foot' + s, hock, sub(ball, hock), td, 1.08); K.set('toe' + s, ball, sub(mul(td, cos(FLAT)), mul(n, sin(FLAT))), n);
    }
  }

  // ---- Planting the coats ---------------------------------------------------------------------------------
  /* Two coats: a dense short one that lies along him and hides the hide, and long wet locks over it; and the same two for the head, of finer hair, as light as its place says. Wet fur gathers: some locks lead, each at the middle of a clump (gather: how wide one
   * is, m), and say which way it lies, how long, how dark and how curled it is; the others of the clump run together with their leader toward its point. A few stray. One row of numbers a lock; the card draws the same strip for each. */
  const LOCK = 0.20, COATS = { short: { count: 38000, seg: 2, seed: 5501, gather: 0.011 }, long: { count: 15000, seg: 6, seed: 911, gather: 0.026 }, face: { count: 36000, seg: 2, seed: 71, gather: 0.006, head: true }, ruff: { count: 6500, seg: 6, seed: 3313, gather: 0.021, head: true } };
  function* plant(K, m, which, share) {
    const long = which === 'long' || which === 'ruff', { seg, head, gather } = COATS[which], count = floor(COATS[which].count * share); seed = COATS[which].seed;
    const names = K.bones.map((b) => b.name.replace(/[LR]$/, '')), tris = m.idx.length / 3, weight = new Float32Array(tris), V = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]; let total = 0;
    for (let t = 0; t < tris; t++) {
      if (!(t & 2047)) yield; const a = m.idx[t * 3], b = m.idx[t * 3 + 1], c = m.idx[t * 3 + 2], mean = (k) => (m.coat[a * 4 + k] + m.coat[b * 4 + k] + m.coat[c * 4 + k]) / 765;
      const close = mean(0) * 0.064, dense = long ? mean(1) * (0.45 + 0.55 * mean(2) * LOCK / 0.1) : head ? smooth(0.001, 0.006, close) * min(1.6, 0.010 / max(0.004, close)) : close < 0.0042 ? 0 : min(1, close / 0.012); // the shorter the hair of the face, the denser; and where the coat is close as velvet there must still be enough of it to hide the hide
      if (dense < 0.02) continue; const p = V(m.pos, a); total += weight[t] = len(cross(sub(V(m.pos, b), p), sub(V(m.pos, c), p))) * 0.5 * dense;
    }
    const roots = []; let acc = 0, next = 0.5 * total / count;
    for (let t = 0; t < tris; t++) { if (!(t & 2047)) yield; for (acc += weight[t]; next < acc; next += total / count) { let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } roots.push([t, u, v]); } }
    for (let i = roots.length - 1; i > 0; i--) { const j = floor(rnd() * (i + 1)), r = roots[i]; roots[i] = roots[j]; roots[j] = r; } yield; // any first part of the list is an even share
    const n = min(roots.length, count), o = { n, seg, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), bone: new Uint8Array(n * 4), wt: new Uint8Array(n * 4), shape: new Float32Array(n * 4), flow: new Float32Array(n * 4), look: new Float32Array(n * 4), more: new Uint8Array(n * 4) };
    const leaders = [], CELL = gather * 1.8, BUCKETS = 8192, first = new Int32Array(BUCKETS).fill(-1), after = [], bucket = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (BUCKETS - 1);
    /* The leader whose clump a lock belongs to: the nearest that lies near enough on the same side of him. */
    const leaderOf = (p, nor, reach) => { const x = floor(p[0] / CELL), y = floor(p[1] / CELL), z = floor(p[2] / CELL); let best = null, far = reach * reach; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) for (let at = first[bucket(x + i, y + j, z + k)]; at >= 0; at = after[at]) { const L = leaders[at], a = L.p[0] - p[0], b = L.p[1] - p[1], c = L.p[2] - p[2], d = a * a + b * b + c * c; if (d < far && dot(L.n, nor) > 0.5) { far = d; best = L; } } return best; };
    /* Which way a lock goes from its root: along the lie, turned by `aside` on the skin, standing up by `lift`. */
    const goes = (flow, nor, aside, lift) => { const f = norm(flow), s = cross(nor, f), c = cos(aside), q = sin(aside), k = 1 - lift * 0.5, up = 0.05 + lift; return norm([0, 1, 2].map((i) => (f[i] * c + s[i] * q) * k + nor[i] * up)); };
    for (let r = 0; r < n; r++) {
      if (!(r & 127)) yield; const [t, u, v] = roots[r], w = 1 - u - v, a = m.idx[t * 3], b = m.idx[t * 3 + 1], c = m.idx[t * 3 + 2], near = w > u && w > v ? a : u > v ? b : c, on = (arr, size, k) => w * arr[a * size + k] + u * arr[b * size + k] + v * arr[c * size + k], kind = names[m.bone[near * 4]];
      const at = [on(m.pos, 3, 0), on(m.pos, 3, 1), on(m.pos, 3, 2)], nor = norm([on(m.nor, 3, 0), on(m.nor, 3, 1), on(m.nor, 3, 2)]), flow = [on(m.flow, 4, 0), on(m.flow, 4, 1), on(m.flow, 4, 2)], full = on(m.coat, 4, 2) / 255 * LOCK, close = on(m.coat, 4, 0) / 255 * 0.064, lift = on(m.coat, 4, 3) / 255, [x, y, z] = at;
      const usual = long ? full : head ? close * 1.5 : 0.010 + close * 0.95, wild = long ? smooth(0.05, 0.13, full) * (/upper|fore|thigh|shin|foot/.test(kind) ? 0.35 : 1) : 0; // how ragged: the mane much, the limbs little: there it hangs wet, or he looks like a bear
      // large and slow over him: where the coat parts and turns, and how wide its clumps are
      const part = sin(x * 19 + 1.7 * sin(y * 13 + z * 7)) * 0.6 + sin(y * 29 - x * 11 + 1.3 * sin(z * 23)) * 0.4, wide = gather * (0.75 + 0.45 * sin(x * 31 + z * 17 + 2) * sin(y * 23 - z * 9)) * (long ? 0.6 + 4.5 * full : 1); let L = leaderOf(at, nor, wide);
      if (!L) {
        const aside = part * (long ? 0.20 + 0.35 * wild : 0.22) * (head && !long ? 0.4 : 1) + (rnd() - 0.5) * (long ? 0.30 + 0.55 * wild : head ? 0.14 : 0.5), up = clamp(lift + (long ? (rnd() ** 2 - 0.16) * (0.16 + 0.36 * wild) * (head ? 0.6 : 1) : 0), 0, 0.80);
        L = { p: at, n: nor, lift: up, d: goes(flow, nor, aside, up), l: usual * (long ? 0.62 + 0.62 * Math.pow(rnd(), 1.3) + (rnd() < 0.10 ? 0.25 : 0) : 0.8 + 0.4 * rnd()), tint: rnd() - 0.5, dark: rnd(), lean: rnd(), wave: rnd(), phase: rnd(), wet: rnd(), curl: (rnd() - 0.5) * (long ? 0.55 : 0.2) };
        const h = bucket(floor(x / CELL), floor(y / CELL), floor(z / CELL)); after.push(first[h]); first[h] = leaders.push(L) - 1;
      }
      // toward the leader's point, the wetter the clump the closer; a stray goes its own way, thin and long
      const stray = long && rnd() < 0.10, own = L.l * (long ? 0.55 + 0.45 * Math.pow(rnd(), 0.6) : 0.8 + 0.4 * rnd()), spread = long ? 0.52 - 0.42 * L.wet : 0.55, miss = own * (long ? 0.07 : 0.12); let d, length;
      if (stray) { d = goes(flow, nor, part * 0.3 + (rnd() - 0.5) * 1.1, clamp(lift + rnd() * (0.1 + 0.35 * wild), 0, 1)); length = usual * (0.8 + 0.5 * rnd()); }
      else { const to = [0, 1, 2].map((k) => L.p[k] + L.d[k] * own + (at[k] - L.p[k]) * spread + (rnd() - 0.5) * 2 * miss - at[k]); length = min(len(to), own * 1.25); d = norm(to); if (dot(d, nor) < 0.02) d = norm(add(d, mul(nor, 0.02 - dot(d, nor)))); }
      const half = long ? (0.0032 + 0.0034 * rnd()) * (0.60 + 4.6 * length) * (head ? 0.88 : 1) * (stray ? 0.40 : 1) : (head ? 0.0007 + 0.055 * length : 0.0040) * (0.75 + 0.5 * rnd());
      // the mane is nearly black, the limbs a grey-brown, clump by clump and in larger patches; the head as its place says
      const dark = { neck: 0.24 + 0.42 * smooth(0.055, 0.11, abs(x)), chest: 0.30, clav: 0.52, spine: 0.36 }[kind], patch = 0.16 * part;
      const tint = head ? clamp(on(m.tone, 1, 0) / 255 * 2 + L.tint * (long ? 0.45 : 0.16) + (rnd() - 0.5) * (long ? 0.30 : 0.14), 0, 2) : clamp((dark === undefined ? (long ? 1.20 - 0.55 * smooth(0.060, 0.110, full) : 1.32) * (kind === 'shin' ? 0.86 : 1) : dark + 0.50 * smooth(0.10, 0.26, abs(x))) + patch + L.tint * 0.42 + (rnd() - 0.5) * 0.20, 0, 1.75);
      o.pos.set(at, r * 3); o.nor.set(nor, r * 3); for (let k = 0; k < 4; k++) { o.bone[r * 4 + k] = m.bone[near * 4 + k]; o.wt[r * 4 + k] = m.wt[near * 4 + k]; }
      o.shape.set([length, L.lift, half, 0.60 * L.dark + 0.40 * rnd()], r * 4); o.flow.set([d[0], d[1], d[2], m.flow[near * 4 + 3]], r * 4); o.look.set([floor(rnd() * 8) / 8, tint, L.curl + (rnd() - 0.5) * 0.12, long ? 1 : 0], r * 4);
      const pale = long && (stray || L.tint > 0.22) ? 0.25 + 0.45 * rnd() : 0.10 * rnd(); o.more.set([L.lean, L.wave * (0.35 + 0.65 * (long ? smooth(0.03, 0.10, full) : 0)) + (stray ? 0.2 * rnd() : 0), frac(L.phase + (rnd() - 0.5) * 0.10), pale].map((q) => clamp(q, 0, 1) * 255), r * 4);
    }
    return o;
  }
  /* A picture of hair, made once: eight long wet clumps above, eight short tufts below, 128 dots wide each, root at the top. Red is where hair is, green how light each hair is, blue a number of its own for its shine. */
  function* hairPicture() {
    const W = 1024, H = 512, CELL = 128, ROW = 256, px = new Uint8Array(W * H * 4), cover = new Float32Array(W * H), tone = new Float32Array(W * H).fill(0.3), own = new Float32Array(W * H).fill(0.5); seed = 77;
    for (let row = 0; row < 2; row++) for (let cell = 0; cell < 8; cell++) {
      const long = row === 0, ends = long ? 1 + (cell % 3) : 5, many = long ? 58 : 44, points = []; yield; // where its hairs gather at the end, how far down, and how light that part is
      for (let i = 0; i < ends; i++) points.push([((i + 0.5) / ends) * 0.66 + 0.17 + (rnd() - 0.5) * 0.12, i === (cell % ends) && long ? 1 : (long ? 0.55 : 0.50) + (long ? 0.42 : 0.50) * rnd(), 0.55 + 0.45 * rnd()]);
      for (let h = 0; h < many; h++) {
        const from = 0.08 + 0.84 * rnd(), to = points[min(points.length - 1, floor(from * points.length))], stray = rnd() < (long ? 0.14 : 0.25), end = stray ? clamp(from + (rnd() - 0.5) * 0.4, 0.06, 0.94) : to[0] + (rnd() - 0.5) * 0.08, reach = to[1] * (stray ? 0.45 + 0.40 * rnd() : 0.62 + 0.38 * sqrt(rnd()));
        const light = to[2] * (0.14 + 0.86 * Math.pow(rnd(), 1.4)), wide = (long ? 2.5 : 1.9) * (0.6 + 0.8 * rnd()), wave = rnd() * 6.3, id = rnd(); if (!(h & 15)) yield;
        for (let y = 0; y < reach * ROW; y++) {
          const u = y / (reach * ROW), x = (lerp(from, end, smooth(0, 1.05, u)) + sin(u * 5 + wave) * 0.014) * CELL, half = wide * Math.pow(1 - u, 0.55) + 0.25;
          for (let i = max(1, floor(x - half - 1)); i <= min(CELL - 2, Math.ceil(x + half + 1)); i++) { const d = abs(i + 0.5 - x), c = clamp(half + 0.5 - d, 0, 1); if (c <= 0) continue; const at = (row * ROW + y) * W + cell * CELL + i; cover[at] = max(cover[at], c * (long && u > 0.9 ? 0.9 : 1)); tone[at] = lerp(tone[at], light * (1 - 0.4 * (d / half) ** 2), c); own[at] = lerp(own[at], id, c); }
        }
      }
    }
    for (let i = 0; i < W * H; i++) { if (!(i & 65535)) yield; px[i * 4] = cover[i] * 255; px[i * 4 + 1] = clamp(tone[i], 0, 1) * 255; px[i * 4 + 2] = own[i] * 255; px[i * 4 + 3] = 255; } return { w: W, h: H, px };
  }

  // ---- What is left of his clothes ------------------------------------------------------------------------
  /* The rest of a pair of breeches, skin-tight, torn off above the knee: the body's own surface a few millimetres out, so it can neither puff nor gape, and he is decent whatever he does. Over them what is left of a wrap, and a belt with a dull red sash wound under it, made on his
   * hips and carried by the same bones. And long narrow torn strips that hang from the belt by their weight: two rails of points each, moved on the processor, lying on the body where it is in their way. Angles go round him: 0 his back, a quarter turn his right, half a turn his front. */
  const GREY = 0, RED = 1, PALE = 2, HIDE = 3, METAL = 4, BREECH = 5;
  /* angle, width, length, what of, layer (the upper ones lie over the lower) */
  const STRIPS = [
    [0.00, 0.14, 0.30, GREY, 0], [0.62, 0.13, 0.36, GREY, 0], [-0.62, 0.14, 0.27, GREY, 0], [1.25, 0.16, 0.42, GREY, 0], [-1.25, 0.16, 0.37, GREY, 0], [1.85, 0.14, 0.44, GREY, 0], [-1.85, 0.15, 0.40, GREY, 0], [2.40, 0.13, 0.42, GREY, 0], [-2.40, 0.13, 0.43, GREY, 0], [3.14, 0.20, 0.55, GREY, 0],
    [0.30, 0.08, 0.41, GREY, 1], [-0.32, 0.08, 0.36, PALE, 1], [-0.90, 0.10, 0.44, GREY, 1], [0.88, 0.09, 0.42, RED, 1], [1.95, 0.13, 0.43, RED, 1], [2.36, 0.15, 0.50, RED, 1], [2.94, 0.065, 0.31, PALE, 2], [-2.44, 0.075, 0.58, RED, 1], [-2.72, 0.050, 0.40, GREY, 2], [-1.95, 0.09, 0.57, GREY, 1], [-3.08, 0.036, 0.25, HIDE, 2],
  ];
  const SN = 8, SR = SN * 2 - 1, SC = 5, HEM = 0.56, HIP = [0, 0.14]; // points down a rail; rows and columns of a strip as it is drawn; how far down the thigh the breeches reach before they are torn; the middle of his hips
  /* Where the belt lies on the sculpted body: its height round him, square to the spine, which leans there. */
  const beltY = (x, z) => 1.070 + x * 0.06 + (z - 0.25) * 0.60;
  /* How far under the belt's middle the sash ends: deeper over his right hip. */
  const sashLow = (a) => 0.100 + 0.050 * exp(-((wrap(a - 2.1) / 0.75) ** 2)) + 0.012 * sin(a * 2 + 1);
  /* How far a point of the sculpted body is inside the breeches, in metres from their torn hem and from the belt. */
  function inBreech(K, p, bone) { const kind = bone.replace(/[LR]$/, ''), side = bone.slice(-1), top = beltY(p[0], p[2]) + 0.01 - p[1]; if (kind === 'pelvis' || kind === 'spine') return min(top, 0.2); if (kind !== 'thigh') return -1; const h = K.J['hip' + side], k = sub(K.J['knee' + side], h), l2 = dot(k, k); return min(top, (HEM - dot(sub(p, h), k) / l2) * sqrt(l2)); }
  const at3 = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
  /* Under the cloth no locks grow, and the hide lies a little deeper. */
  function press(K, m) { for (let i = 0; i < m.n; i++) { const e = inBreech(K, at3(m.pos, i), K.bones[m.bone[i * 4]].name); if (e <= -0.01) continue; m.coat[i * 4] = 0; if (e > 0.03) m.coat[i * 4 + 1] = 0; /* at the torn hem the locks come out over it */ for (let k = 0; k < 3; k++) m.pos[i * 3 + k] -= m.nor[i * 3 + k] * 0.0025 * smooth(0.01, 0.04, e); } }
  /* The surface of his hips at an angle round him and a height d above the belt's middle, out by `off`; and which bones carry it. */
  function hipsOf(K, m) {
    const AT = 31, cells = Array.from({ length: 12 * AT }, () => []), rowOf = (d) => floor((d + 0.34) / 0.035), colOf = (a) => floor(frac(a / TAU) * AT) % AT; // sorted by height and by angle, so that only what lies near is looked at
    for (let i = 0; i < m.n; i++) { if (!/^(pelvis|spine|thigh[LR])$/.test(K.bones[m.bone[i * 4]].name)) continue; const [x, y, z] = at3(m.pos, i), d = y - beltY(x, z); if (d < -0.34 || d > 0.07) continue; const a = atan2(x - HIP[0], z - HIP[1]); cells[rowOf(d) * AT + colOf(a)].push([a, d, hypot(x - HIP[0], z - HIP[1]), i]); }
    return (a, d, off) => {
      let sum = 0, r = 0, n = [0, 0, 0]; const share = {};
      for (let from = d; sum < 0.5 && from < 0.05; from += 0.01) for (let row = max(0, rowOf(from) - 1); row <= min(11, rowOf(from) + 1); row++) for (let col = -1; col <= 1; col++) for (const v of cells[row * AT + (colOf(a) + col + AT) % AT]) { // between the legs there is nothing: there it goes on as it was above
        const dd = v[1] - from; if (dd > 0.035 || dd < -0.035) continue; const da = wrap(v[0] - a), i = v[3]; if (da > 0.2 || da < -0.2) continue;
        const w = exp(-da * da / 0.0045 - dd * dd / 0.00018); sum += w; r += v[2] * w; for (let k = 0; k < 3; k++) { n[k] += m.nor[i * 3 + k] * w; const b = m.bone[i * 4 + k]; share[b] = (share[b] || 0) + w * m.wt[i * 4 + k]; }
      }
      r /= sum; n = norm(n); const x = HIP[0] + sin(a) * r, z = HIP[1] + cos(a) * r, best = Object.entries(share).sort((p, q) => q[1] - p[1]).slice(0, 3), all = best.reduce((s, b) => s + b[1], 0); while (best.length < 3) best.push([best[0][0], 0]);
      return { p: add([x, beltY(x, z) + d, z], mul(n, off || 0)), n, r, bone: best.map((b) => +b[0]), wt: best.map((b) => b[1] / all) };
    };
  }
  /* Breeches, wrap, sash, belt, buckle and knot as one net. coat holds: metres across and down, what it is made of, metres to the torn edge. */
  function* garment(K, m, hips) {
    const o = { pos: [], nor: [], bone: [], wt: [], coat: [], flow: [], idx: [] }, put = (p, n, bone, wt, u) => { o.pos.push(...p); o.nor.push(...n); o.bone.push(...bone, 0); o.wt.push(...wt.map((w) => Math.round(w * 255)), 255); o.coat.push(...u); o.flow.push(0, -1, 0, 0); return o.pos.length / 3 - 1; };
    // the breeches: the triangles of the body that they cover
    const at = new Int32Array(m.n).fill(-1), edge = new Float32Array(m.n); for (let i = 0; i < m.n; i++) edge[i] = inBreech(K, at3(m.pos, i), K.bones[m.bone[i * 4]].name); yield;
    for (let t = 0; t < m.idx.length; t += 3) {
      if (!(t % 6000)) yield; const tri = [m.idx[t], m.idx[t + 1], m.idx[t + 2]], e = tri.map((i) => edge[i]); if (max(...e) < -0.05 || min(...e) < -0.4) continue;
      for (const i of tri) {
        if (at[i] < 0) { const p = at3(m.pos, i), n = at3(m.nor, i), side = p[0] < 0 ? -1 : 1, j = i * 4; at[i] = put(add(p, mul(n, 0.0085 - 0.0045 * smooth(0.10, 0.0, max(edge[i], 0)))), n, [m.bone[j], m.bone[j + 1], m.bone[j + 2]], [m.wt[j] / 255, m.wt[j + 1] / 255, m.wt[j + 2] / 255], [atan2(p[0] - side * 0.12, p[2] - 0.2) * 0.1 + side, -p[1], BREECH, edge[i]]); o.wt[at[i] * 4 + 3] = m.wt[j + 3]; }
        o.idx.push(at[i]);
      }
    }
    /* A band round him: rows of [height, how far out], given for each angle. */
    function* band(cols, rows, kind, row, torn) {
      const first = o.pos.length / 3, grid = [];
      for (let r = 0; r < rows; r++) { yield; for (let c = 0; c <= cols; c++) { const a = (c / cols) * TAU, [d, off] = row(r / (rows - 1), a), h = hips(a, d, off); grid.push(h.p); put(h.p, h.n, h.bone, h.wt, [a * 0.19, -d, kind, torn ? min(0.03, (1 - r / (rows - 1)) * 0.10) : 0.05]); } }
      const g = (r, c) => grid[clamp(r, 0, rows - 1) * (cols + 1) + ((c + cols) % cols)];
      for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) { const i = first + r * (cols + 1) + c; let n = norm(cross(sub(g(r, c + 1), g(r, c - 1)), sub(g(r + 1, c), g(r - 1, c)))); if (dot(n, at3(o.nor, i)) < 0) n = mul(n, -1); for (let k = 0; k < 3; k++) o.nor[i * 3 + k] = n[k]; if (r < rows - 1 && c < cols) o.idx.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2); }
    }
    // what is left of a wrap over them, torn off high on the thigh, longer at his right; behind it is short, for there he is seen most, and his legs shall show
    yield* band(64, 14, GREY, (v, a) => { const top = 0.030 - sashLow(a), low = 0.205 - 0.020 * cos(a) + 0.030 * cos(a - 1.4) + 0.012 * sin(a * 5 + 1); return [top - v * (low + top), 0.008 + (0.001 + 0.008 * v) * (1 + sin(a * 15 + 2.2 * sin(a * 3) + v * 1.5))]; }, true);
    // the sash: wound three times, a little askew, deeper over his right hip; each turn lies over the next
    yield* band(72, 13, RED, (v, a) => { const turn = v * 2.4 + 0.45 * sin(a + 0.6), roll = Math.pow(abs(sin(turn * PI)), 0.7); return [0.012 - v * (sashLow(a) + 0.012), 0.009 + smooth(0, 0.3, v) * (0.006 + 0.009 * roll) + 0.002 * sin(a * 11 + v * 9)]; }, true);
    const wide = [1, 0.93, 0.76, -0.76, -0.93, -1], out = [0.009, 0.0155, 0.0170, 0.0170, 0.0155, 0.009]; yield* band(72, 6, HIDE, (v, a) => [0.022 * wide[Math.round(v * 5)] + 0.004 * sin(a + 2), out[Math.round(v * 5)] + 0.001 * sin(a * 5)], false);
    /* Something small put on the belt: a ball or a ring of points in the belt's own directions. */
    const blob = (a, d, off, kind, nu, nv, shape) => {
      const h = hips(a, d, off), e = hips(a + 0.08, d, off), side = norm(sub(e.p, h.p)), up = norm(cross(h.n, side)), sign = up[1] < 0 ? -1 : 1, by = (x, y, z) => add(add(mul(side, x), mul(up, y * sign)), mul(h.n, z));
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const s = shape(((i % nu) / nu) * TAU, j / nv), v = put(add(h.p, by(s[0], s[1], s[2])), norm(by(s[3], s[4], s[5])), h.bone, h.wt, [i * 0.004, j * 0.004, kind, 0.05]); if (i < nu && j < nv) o.idx.push(v, v + nv + 1, v + 1, v + 1, v + nv + 1, v + nv + 2); }
    };
    blob(3.02, 0, 0.026, METAL, 28, 8, (u, v) => { const q = v * TAU, cu = cos(u), su = sin(u), k = Math.pow(cu ** 4 + su ** 4, -0.25), t = 0.0036; return [cu * k * 0.027 + cu * cos(q) * t, su * k * 0.026 + su * cos(q) * t, sin(q) * t, cu * cos(q), su * cos(q), sin(q)]; });
    blob(3.05, 0, 0.026, METAL, 8, 6, (u, v) => [(v - 0.45) * 0.050, cos(u) * 0.0026, sin(u) * 0.0026 + 0.002, 0, cos(u), sin(u)]);
    blob(-2.53, -0.040, 0.020, RED, 14, 9, (u, v) => { const q = v * PI, b = 1 + 0.16 * sin(u * 3 + q * 4), x = sin(q) * cos(u), y = cos(q), z = sin(q) * sin(u); return [x * 0.026 * b, y * 0.031 * b, z * 0.020 * b, x, y, z]; });
    return { n: o.pos.length / 3, pos: Float32Array.from(o.pos), nor: Float32Array.from(o.nor), bone: Uint8Array.from(o.bone), wt: Uint8Array.from(o.wt), coat: Float32Array.from(o.coat), flow: Float32Array.from(o.flow), idx: Uint16Array.from(o.idx) };
  }

  /* The strips. Everything here is in metres from the middle of his hips, with the map's directions. */
  const HA = 20, HL = 12, HULLS = ['pelvis', 'spine', 'thighL', 'thighR', 'shinL', 'shinR'], laid = [0, 0, 0], ONE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  /* What holds two points of a strip together: how far apart they belong, how firmly, and how much each of them gives. */
  const TIES = { along: new Float64Array([0, 1, 0, 1]), over: new Float64Array([0, 0.6, 0.5, 0.5]), slant: new Float64Array([0, 0.12, 0, 1]), stiff: new Float64Array([0, 0.06, 0, 1]) };
  const tie = (P, a, b, t) => { const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = ((d - t[0]) / d) * t[1], wa = f * t[2], wb = f * t[3]; P[a] += dx * wa; P[a + 1] += dy * wa; P[a + 2] += dz * wa; P[b] -= dx * wb; P[b + 1] -= dy * wb; P[b + 2] -= dz * wb; };
  class Cloth {
    constructor(K, m, hips) {
      const n = STRIPS.length, u = new Float32Array(n * SR * SC * 4), idx = []; this.K = K; this.t = 0; this.fresh = true;
      this.strips = STRIPS.map(([a, width, length, kind, layer], s) => {
        const d = 0.022 - sashLow(a), off = 0.009 + 0.004 * layer, r = hips(a, d, 0).r, half = min(width / 2 / r, 0.6), hold = [hips(a - half, d, off), hips(a + half, d, off)], lie = [hips(a - half, d - 0.04, off), hips(a + half, d - 0.04, off)].map((q, i) => norm(sub(q.p, hold[i].p))), fold = new Float32Array(SR * SC), bend = ((s * 7) % 5) / 4 - 0.5; // fold: how far each point stands off the line between the two rails; the upper strips stand clear of the lower
        for (let row = 0; row < SR; row++) for (let c = 0; c < SC; c++) {
          const v = row / (SR - 1), x = c / (SC - 1), taper = 1 - smooth(0.45, 1.05, v) * (0.35 + 0.35 * frac(s * 0.618)), i = (s * SR + row) * SC + c; // the tatters narrow downward
          fold[row * SC + c] = sin(x * PI) * (0.004 + width * 0.11 * smooth(0.05, 0.6, v)) * (1 + 0.5 * sin(v * 5 + s)) + sin(x * PI * 2 + s) * width * 0.05 * bend * v + layer * 0.013 * smooth(0, 0.4, v);
          u.set([(x - 0.5) * width, v * length, kind + 8 * (s + 1), min(min(x, 1 - x) * width - (width / 2) * (1 - taper), (1 - v) * length)], i * 4); if (row < SR - 1 && c < SC - 1) idx.push(i, i + SC, i + 1, i + 1, i + SC, i + SC + 1);
        }
        return { hold, lie, width, seg: length / (SN - 1), thick: off + 0.002, layer, fold };
      });
      Object.assign(this, { p: new Float32Array(n * 2 * SN * 3), q: new Float32Array(n * 2 * SN * 3), pos: new Float32Array(n * SR * SC * 3), nor: new Float32Array(n * SR * SC * 3), u, idx: Uint16Array.from(idx), hulls: this.hullsOf(m), soft: this.softOf(m), at: null, v: [0, 0, 0], h: 1 / 60, rowL: new Float32Array(SR * 3), rowR: new Float32Array(SR * 3), rowN: new Float32Array(SR * 3) });
    }
    /* How far the body reaches out from each bone the cloth can lie on: by angle round the bone and by length along it. */
    hullsOf(m) {
      return HULLS.map((name) => {
        const b = this.K.bone(name), back = [-b.q[0], -b.q[1], -b.q[2], b.q[3]], pts = [], R = new Float32Array(HA * HL); let lo = 9, hi = -9;
        for (let i = 0; i < m.n; i++) { let w = 0; for (let k = 0; k < 3; k++) if (m.bone[i * 4 + k] === b.i) w += m.wt[i * 4 + k] / 255; if (w < (name === 'pelvis' ? 0.15 : 0.4)) continue; const v = qrot(back, sub(at3(m.pos, i), b.head)); if (w >= 0.4) pts.push(v); lo = min(lo, v[1]); hi = max(hi, v[1]); } // the hip bone's reaches down to where only the legs' swelling fills it
        for (const v of pts) { const a = ((atan2(v[0], v[2]) / TAU + 1) % 1) * HA, y = ((v[1] - lo) / (hi - lo)) * (HL - 1), r = hypot(v[0], v[2]); for (const i of [floor(a), floor(a) + 1]) for (const j of [floor(y), floor(y) + 1]) if (j < HL) { const c = j * HA + (i % HA); R[c] = max(R[c], r); } }
        for (let pass = 0; pass < HA; pass++) for (let c = 0; c < HA * HL; c++) if (!R[c]) { const j = floor(c / HA), i = c % HA, l = R[j * HA + ((i + HA - 1) % HA)], r = R[j * HA + ((i + 1) % HA)]; R[c] = l && r ? (l + r) / 2 : max(l, r); }
        return { b, R, rest: R.slice(), most: name === 'pelvis' ? 0.34 : max(...R), lo, hi, m: new Float32Array(9), o: [0, 0, 0] }; // most: no point of it reaches further out
      });
    }
    /* Behind, where thigh and hip meet, the body swells when a leg is drawn up: some of its points there. */
    softOf(m) {
      const all = []; for (let i = 0; i < m.n; i++) { if (m.nor[i * 3 + 2] < 0.25) continue; let hip = 0, leg = 0; for (let k = 0; k < 3; k++) { const n = this.K.bones[m.bone[i * 4 + k]].name, w = m.wt[i * 4 + k] / 255; if (n === 'pelvis') hip += w; else if (/^thigh/.test(n)) leg += w; } if (hip > 0.08 && leg > 0.08) all.push({ p: mul(at3(m.pos, i), UNITS), bone: [0, 1, 2].map((k) => m.bone[i * 4 + k] * 8), wt: [0, 1, 2].map((k) => m.wt[i * 4 + k] / 255) }); }
      const every = max(1, all.length / 240); return all.filter((_, i) => floor(i / every) !== floor((i - 1) / every));
    }
    /* What those points add to the hip bone's surface now. Moved as the card moves them. */
    swell() {
      const u = this.hulls[0], M = u.m, B = this.K.data; u.R.set(u.rest);
      for (const s of this.soft) {
        const a = s.bone[0]; let x = 0, y = 0, z = 0, w = 0, X = 0, Y = 0, Z = 0, W = 0;
        for (let k = 0; k < 3; k++) { const b = s.bone[k], g = s.wt[k] * (B[a] * B[b] + B[a + 1] * B[b + 1] + B[a + 2] * B[b + 2] + B[a + 3] * B[b + 3] < 0 ? -1 : 1); x += B[b] * g; y += B[b + 1] * g; z += B[b + 2] * g; w += B[b + 3] * g; X += B[b + 4] * g; Y += B[b + 5] * g; Z += B[b + 6] * g; W += B[b + 7] * g; }
        const l = 1 / sqrt(x * x + y * y + z * z + w * w), p = s.p; x *= l; y *= l; z *= l; w *= l; X *= l; Y *= l; Z *= l; W *= l; const cx = y * p[2] - z * p[1] + w * p[0], cy = z * p[0] - x * p[2] + w * p[1], cz = x * p[1] - y * p[0] + w * p[2];
        const px = (p[0] + 2 * (y * cz - z * cy + w * X - W * x + y * Z - z * Y)) / UNITS - u.o[0], py = (p[1] + 2 * (z * cx - x * cz + w * Y - W * y + z * X - x * Z)) / UNITS - u.o[1], pz = (p[2] + 2 * (x * cy - y * cx + w * Z - W * z + x * Y - y * X)) / UNITS - u.o[2];
        const ly = M[3] * px + M[4] * py + M[5] * pz, fy = ((ly - u.lo) / (u.hi - u.lo)) * (HL - 1); if (fy < 0 || fy > HL - 1) continue; const lx = M[0] * px + M[1] * py + M[2] * pz, lz = M[6] * px + M[7] * py + M[8] * pz, r = min(0.30, sqrt(lx * lx + lz * lz)), a0 = floor((atan2(lx, lz) / TAU + 1) * HA), y0 = floor(fy);
        for (let j = y0; j <= min(HL - 1, y0 + 1); j++) for (let i = a0; i <= a0 + 1; i++) { const c = j * HA + (i % HA), out = min(r, u.rest[c] ? u.rest[c] + 0.05 : 0.17); if (u.R[c] < out) u.R[c] = out; }
      }
    }
    /* Lays one point of `arr` on a bone's surface if it is inside it; `laid` is how far it was moved. */
    layOn(u, arr, o, thickness) {
      const M = u.m, x = arr[o] - u.o[0], y = arr[o + 1] - u.o[1], z = arr[o + 2] - u.o[2], ly = M[3] * x + M[4] * y + M[5] * z; if (ly < u.lo || ly > u.hi) return false;
      const lx = M[0] * x + M[1] * y + M[2] * z, lz = M[6] * x + M[7] * y + M[8] * z, r = sqrt(lx * lx + lz * lz); if (r > u.most + thickness || r < 1e-4) return false;
      const fa = (atan2(lx, lz) / TAU + 1) * HA, fy = ((ly - u.lo) / (u.hi - u.lo)) * (HL - 1), a0 = floor(fa), y0 = min(HL - 2, floor(fy)), ta = fa - a0, ty = fy - y0, c0 = a0 % HA, c1 = (a0 + 1) % HA, T = u.R, need = (T[y0 * HA + c0] * (1 - ta) + T[y0 * HA + c1] * ta) * (1 - ty) + (T[(y0 + 1) * HA + c0] * (1 - ta) + T[(y0 + 1) * HA + c1] * ta) * ty + thickness; if (r >= need) return false;
      const g = (need - r) / r; for (let c = 0; c < 3; c++) { laid[c] = M[c] * lx * g + M[6 + c] * lz * g; arr[o + c] += laid[c]; } return true;
    }
    /* floor: how high the ground lies, seen from his hips, metres. swim: 0 to 1, under water; then the cloth weighs next to nothing and streams back along his legs, a: the way he looks. */
    step(dt, floorAt, swim = 0, a = 0) {
      const C = this, K = C.K, P = C.p, Q = C.q, F = K.from, n = C.strips.length, here = (p) => mul(sub(p, F), 1 / UNITS), pelvis = K.bone('pelvis'), tops = [], lies = [], winds = []; C.t += dt;
      for (const h of C.hulls) { const t = qmul(h.b.skin, h.b.q); h.o = here(h.b.at); for (let i = 0; i < 3; i++) h.m.set(qrot(t, ONE[i]), i * 3); } C.swell();
      // they go with his hips; the wind of his way and his starts and stops pull at them
      let wind = [0, 0, 0]; if (C.at && !C.fresh && dt > 0) { const go = mul(sub(F, C.at), 1 / UNITS), far = len(go) > 0.9, v = far ? [0, 0, 0] : mul(go, 1 / max(dt, 1e-3)); if (!far) { const fast = len(v), force = sub(mul(v, -(0.20 + 0.026 * fast)), mul(sub(v, C.v), 0.20 / max(dt, 1e-3))), l = len(force); wind = mul(force, min(1, 24 / (l || 1))); } C.v = v; } if (swim > 0) wind = add(mul(wind, 1 - swim), [-cos(a) * 11 * swim, 1.5 * swim, -sin(a) * 11 * swim]); if (dt > 0 || !C.at) C.at = F; const heavy = 9.8 * (1 - 0.88 * swim);
      for (const s of C.strips) for (let e = 0; e < 2; e++) {
        const h = s.hold[e]; let p = [0, 0, 0]; for (let k = 0; k < 3; k++) if (h.wt[k] > 0) p = add(p, mul(sub(K.carry(h.bone[k], h.p), F), h.wt[k] / UNITS)); tops.push(p); lies.push(qrot(pelvis.skin, s.lie[e]));
        // what presses a strip against him is mostly borne by him: it stays on that side of him and is not driven through between his legs
        const out = qrot(pelvis.skin, h.n), flat = hypot(out[0], out[2]) || 1, into = min(0, (wind[0] * out[0] + wind[2] * out[2]) / flat) * 0.8; winds.push([wind[0] - into * out[0] / flat, wind[1], wind[2] - into * out[2] / flat]);
      }
      if (C.fresh) for (let k = 0; k < n * 2; k++) for (let i = 0; i < SN; i++) { const g = C.strips[k >> 1].seg, p = add(add(tops[k], mul(lies[k], g * min(i, 2))), [0, -g * max(0, i - 2), 0]); P.set(p, (k * SN + i) * 3); Q.set(p, (k * SN + i) * 3); }
      const steps = C.fresh ? 60 : dt > 0 ? clamp(Math.ceil(dt * 60 - 0.05), 1, 3) : 0, h = C.fresh ? 1 / 60 : dt / (steps || 1), gust = 0.35 + 0.10 * len(wind);
      for (let step = 0; step < steps; step++) {
        const keep = Math.pow(0.93, h * 60) * (h / C.h), hh = h * h; C.h = h;
        for (let k = 0; k < n * 2; k++) for (let i = 0; i < SN; i++) {
          const o = (k * SN + i) * 3; if (!i) { for (let c = 0; c < 3; c++) Q[o + c] = P[o + c] = tops[k][c]; continue; } const flap = sin(C.t * 2.3 + k * 1.7 + i * 0.4) * gust, a0 = winds[k][0] + flap * 0.6, a1 = winds[k][1] * 0.6 - heavy, a2 = winds[k][2] + flap * 0.4;
          let x = P[o]; P[o] += (x - Q[o]) * keep + a0 * hh; Q[o] = x; x = P[o + 1]; P[o + 1] += (x - Q[o + 1]) * keep + a1 * hh; Q[o + 1] = x; x = P[o + 2]; P[o + 2] += (x - Q[o + 2]) * keep + a2 * hh; Q[o + 2] = x;
        }
        for (let round = 0; round < 3; round++) for (let k = 0; k < n; k++) C.settle(C.strips[k], k, tops, lies, floorAt);
      }
      if (steps) C.shape(); C.fresh = false;
    }
    /* Strip k drawn together once and laid on him. A small thing of its own and called often: so the browser makes it quick, and it leaves nothing to clear away. */
    settle(s, k, tops, lies, floorAt) {
      const P = this.p, Q = this.q, hulls = this.hulls, L = k * 2 * SN * 3, R = L + SN * 3, along = TIES.along, over = TIES.over, slant = TIES.slant, stiff = TIES.stiff;
      for (let e = 0; e < 2; e++) { const o = (e ? R : L) + 3, t = tops[k * 2 + e], w = lies[k * 2 + e]; for (let c = 0; c < 3; c++) P[o + c] += (t[c] + w[c] * s.seg - P[o + c]) * 0.30; } // tucked in: it leaves the belt the way the belt lies
      along[0] = s.seg; stiff[0] = s.seg * 2;
      for (let i = 1; i < SN; i++) {
        const a = L + i * 3, b = R + i * 3, w = s.width * (1 - 0.18 * (i / (SN - 1))); over[0] = w; slant[0] = sqrt(s.seg * s.seg + w * w); along[2] = slant[2] = i === 1 ? 0 : 0.5; along[3] = slant[3] = 1 - along[2];
        tie(P, a - 3, a, along); tie(P, b - 3, b, along); tie(P, a, b, over); tie(P, a - 3, b, slant); tie(P, b - 3, a, slant);
        if (i > 1) { stiff[2] = i === 2 ? 0 : 0.5; stiff[3] = 1 - stiff[2]; tie(P, a - 6, a, stiff); tie(P, b - 6, b, stiff); }
      }
      for (let i = 1; i < SN; i++) for (let e = 0; e < 2; e++) {
        const o = (e ? R : L) + i * 3; for (let h = 0; h < hulls.length; h++) if (this.layOn(hulls[h], P, o, s.thick)) for (let c = 0; c < 3; c++) { Q[o + c] += laid[c]; Q[o + c] += (P[o + c] - Q[o + c]) * 0.10; } // it is laid there, not thrown off, and wet cloth sticks
        if (P[o + 1] < floorAt + 0.02) P[o + 1] = Q[o + 1] = floorAt + 0.02; // it is lifted, not thrown up
      }
    }
    /* The strips as they are drawn: finer than they are moved, a soft fold down each. */
    shape() {
      const C = this, P = C.p, X = C.pos, N = C.nor, L = C.rowL, R = C.rowR, W = C.rowN, SW = SC * 3;
      const fine = (from, out) => { for (let r = 0; r < SR; r++) { const i = r >> 1, b = from + i * 3, a = i > 0 ? b - 3 : b, c = i < SN - 1 ? b + 3 : b, d = i < SN - 2 ? b + 6 : c; for (let k = 0; k < 3; k++) out[r * 3 + k] = r & 1 ? (9 * (P[b + k] + P[c + k]) - P[a + k] - P[d + k]) / 16 : P[b + k]; } };
      /* The direction square to two others, written to `to`. */
      const square = (ax, ay, az, bx, by, bz, to, o, flip) => { const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = flip / (sqrt(x * x + y * y + z * z) || 1); to[o] = x * l; to[o + 1] = y * l; to[o + 2] = z * l; };
      C.strips.forEach((s, k) => {
        const base = k * SR * SW; fine(k * 2 * SN * 3, L); fine((k * 2 + 1) * SN * 3, R); let out = 0;
        for (let r = 0; r < SR; r++) { const o = r * 3, u = r > 0 ? o - 3 : o, d = r < SR - 1 ? o + 3 : o; square(R[o] - L[o], R[o + 1] - L[o + 1], R[o + 2] - L[o + 2], L[d] + R[d] - L[u] - R[u], L[d + 1] + R[d + 1] - L[u + 1] - R[u + 1], L[d + 2] + R[d + 2] - L[u + 2] - R[u + 2], W, o, 1); out += W[o] * L[o] + W[o + 1] * L[o + 1] + W[o + 2] * L[o + 2]; }
        const flip = out < 0 ? -1 : 1;
        for (let r = 0; r < SR; r++) for (let c = 0; c < SC; c++) { const x = c / (SC - 1), fold = s.fold[r * SC + c] * flip, o = base + r * SW + c * 3; for (let i = 0; i < 3; i++) { const a = L[r * 3 + i]; X[o + i] = a + (R[r * 3 + i] - a) * x + W[r * 3 + i] * fold; } if (r && c && c < SC - 1) { C.layOn(C.hulls[0], X, o, s.thick); C.layOn(C.hulls[2], X, o, s.thick); C.layOn(C.hulls[3], X, o, s.thick); } } // hips and thighs are round between its two edges
        for (let r = 0; r < SR; r++) for (let c = 0; c < SC; c++) { const o = base + r * SW + c * 3, a = c < SC - 1 ? o + 3 : o, b = c > 0 ? o - 3 : o, d = r < SR - 1 ? o + SW : o, u = r > 0 ? o - SW : o; square(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2], X[d] - X[u], X[d + 1] - X[u + 1], X[d + 2] - X[u + 2], N, o, flip); }
      });
    }
  }

  // ---- What he is made of ----------------------------------------------------------------------------------
  /* His face at work, before the bones take it: the upper lip drawn up off the teeth, more toward the fang, and the flesh over it bunched outward; the wings of the nose; the brow pulled down and in. Metres right, up, forward of the head joint. */
  const REST = `
    uniform vec4 uFace;  // the left lip, the right lip, the nose, the brow: how far each is drawn up
    uniform vec4 uHead;  // the joint of the head as sculpted, and the number of the jaw's bone
    vec3 rest() {
      vec3 p = aPos, q = p - uHead.xyz, d = vec3(0.); float f = -q.z, u = q.y, r = abs(q.x);
      if (f > .02 && aBone.w < 2.5) { // gums and mouth stay with the teeth
        float jaw = (abs(aBone.x - uHead.w) < .5 ? aWt.x : 0.) + (abs(aBone.y - uHead.w) < .5 ? aWt.y : 0.) + (abs(aBone.z - uHead.w) < .5 ? aWt.z : 0.), s = sign(q.x), lift = q.x < 0. ? uFace.x : uFace.y, own = max(1. - jaw * 2., 0.);
        float along = smoothstep(.092, .160, f) * smoothstep(.236, .205, f), lip = lift * own * along * smoothstep(.004, .022, r) * smoothstep(.040, -.012, u), fold = lift * own * along * smoothstep(-.012, .008, u) * smoothstep(.046, .020, u);
        d = vec3(0., .0095, .0030) * lip + vec3(s * .0035, .0020, .0030) * fold + vec3(s * .0022, .0016, .0005) * uFace.z * smoothstep(.216, .232, f) * smoothstep(.004, .014, r);
        d += vec3(-s * .0030, -.0052, -.0025) * uFace.w * own * smoothstep(.020, .055, f) * smoothstep(.125, .098, f) * smoothstep(.054, .070, u);
      }
      return p + d + aNor * (aFlow.w * uBreath * .011);
    }\n`;
  /* What wet fur is by itself: nearly black at the root, slate on the mane and a cold grey-brown on the limbs toward the tips. tint: 0 mane, 1 limb, 2 the pale of muzzle and cheeks. */
  const FUR = 'vec3 hair(float t, float tint) { return mix(vec3(.0050, .0045, .0044), mix(mix(vec3(.0290, .0282, .0310), vec3(.118, .0995, .0885), min(tint, 1.)), vec3(.210, .185, .167), max(tint - 1., 0.)), t); }\n';
  /* The hide. Pictures: how the sculpted surface leans away from the net's; how deep a place lies, how wet it is (head only) and its tone; and for the head its colours (squared, a fifth of full). Bare hide is wet dark leather: near black in the folds, a small wet shine on the ridges. */
  const HIDES = (head) => ({
    vertex: `${REST} uniform float uInflate; layout(location=6) in vec2 aUV; out vec3 vRest, vLie, vNb, vRx, vRy; out vec4 vM; out vec2 vUV;
      void more(inout vec3 p, vec3 n) { p += n * (aCoat.x * 2.56 * uInflate); vRest = aPos; vLie = aFlow.xyz; vM = vec4(aBone.w, aWt.w, aCoat.x * .064, aCoat.y); vNb = aNor; vRx = turn(vec3(1., 0., 0.)); vRy = turn(vec3(0., 1., 0.)); vUV = aUV; }`,
    matter: `${FUR} uniform sampler2D uNormalMap, uDetailMap, uColourMap; uniform float uMapped; uniform vec4 uPelt; in vec3 vRest, vLie, vNb, vRx, vRy; in vec4 vM; in vec2 vUV;
      void made(inout vec3 N, vec3 V, inout Matter s, inout vec3 glow, inout float a) {
        vec3 f = normalize(vLie), d = vec3(1., 0., .5);
        if (uMapped > .5) { vec3 nb = normalize(normalize(vNb) + (texture(uNormalMap, vUV).xyz * 2. - 1.) * 1.15), x = normalize(vRx), y = normalize(vRy - x * dot(vRy, x)); N = normalize(x * nb.x + y * nb.y + cross(x, y) * nb.z); d = texture(uDetailMap, vUV).xyz; } // the baked directions are those of the sculpted body
        ${head ? `
        float wet = uMapped > .5 ? d.y : 0., fur = 1. - wet; s.ao = (vM.y * vM.y * .6 + .4) * (d.x * d.x * .92 + .08);
        s.c = texture(uColourMap, vUV).rgb; s.c = uMapped > .5 ? s.c * s.c * .2 * (.7 + .6 * d.z) * (1. + .5 * fur) : vec3(.02); s.c *= mix(vec3(1.), uPelt.yzw, fur * .85); s.rough = mix(.62, .30, wet); s.f0 = mix(.018, .045, wet); s.gloss = mix(.12, .9, wet * wet);` : `
        int m = int(vM.x + .5); s.ao = (vM.y * vM.y * .6 + .4) * (d.x * d.x * .85 + .15);
        s.ao *= 1. - .75 * smoothstep(.25, .75, normalize(vNb).y) * smoothstep(-.03, -.11, vRest.z) * smoothstep(1.25, 1.33, vRest.y); // the edge of his breast lies in the shade of head and mane
        // hairs drawn out along each axis and mixed by the lie: drawing out along the lie itself swirls where it turns
        vec3 w = f * f * f * f, q = vRest * 190.; w /= w.x + w.y + w.z; float hairs = dot(w, vec3(vnoise(q * vec3(.10, 1., 1.)), vnoise(q * vec3(1., .10, 1.)), vnoise(q * vec3(1., 1., .10))));
        // under the coat the hide is as dark as the roots of the hair; the coat thins out in streaks, not at an edge
        float fur = smoothstep(.25, .75, max(smoothstep(.0015, .0115, vM.z), smoothstep(.15, .55, vM.w)) + (hairs - .5) * .9);
        s.c = mix(mix(vec3(.0098, .0078, .0076), vec3(.056, .0445, .0405), smoothstep(.15, .95, d.z)) * (.92 + .16 * vnoise(vRest * 38.)), hair(.22 + .55 * hairs * hairs, .6), fur) * mix(vec3(1.), uPelt.yzw, .5 + .5 * fur);
        s.rough = mix(.44 + .18 * smoothstep(.3, .75, vnoise(vRest * 140.)), .60, fur); s.f0 = mix(.036, .020, fur); s.gloss = 1. - .85 * fur;
        if (m == 2) { s.c = vec3(.008, .006, .006); s.rough = .17; s.f0 = .05; s.gloss = 2.; } else if (m == 3) { s.c = vec3(.070, .014, .013); s.rough = .2; s.f0 = .03; s.ao *= .5; }`}
      }`,
  });
  /* How far from the torn edge, m: tongues and frays, longest at the end of a strip. */
  const TORN = `in vec4 vU;
    float torn(vec4 U) {
      float id = floor(U.z / 8.), far = id > 0. ? smoothstep(.12, .45, U.y) : 1., tongue = vnoise(id > 0. ? vec3(U.x * 30. + .8 * vnoise(vec3(U.y * 12., id, 3.)), id * 7., id * 3.) : vec3(U.x * 30., U.y * 5., 0.)), nick = vnoise(vec3(U.x * 18., U.y * 26., id * 5.)), fray = vnoise(vec3(U.x * 170., U.y * 70., id)), amp = id > 0. ? mix(.004, .11, far * far) : .095;
      if (id > 0. && mod(U.z, 8.) > 2.5) return U.w; float left = U.w - amp * tongue * tongue * (id > 0. ? 1. : step(U.w, .049)); if (id > 0.) left -= min(.022 * smoothstep(.45, .8, nick), max(left, 0.) * .6); // what is torn stays torn below, and no hole goes right through: no rag hangs on nothing
      return left - .005 * fray + (id > 0. ? .002 : .022);
    }\n`;
  /* His cloth: what lies on him is carried by his bones, the strips are moved on the processor; one stuff for both. vU: metres across and down, what it is made of (and 8 times which strip), metres to the torn edge. */
  const CLOTH = { cut: TORN + 'void cut() { if (torn(vU) < 0.) discard; }',
    matter: `${TORN} in float vA;
      void made(inout vec3 N, vec3 V, inout Matter s, inout vec3 glow, inout float a) {
        float left = torn(vU); a = clamp(left / max(fwidth(left), 1e-5) + .5, 0., 1.); if (a < (uSoft > .5 ? .1 : .5)) discard; float inner = 0.; if (dot(N, V) < 0.) { N = -N; inner = 1.; }
        float id = floor(vU.z / 8.); int kind = int(mod(vU.z, 8.) + .5); vec3 q = vec3(vU.x + id * 3.7, vU.y, id * 1.3);
        float weave = vnoise(q * vec3(520., 130., 1.)) * .5 + vnoise(q * vec3(130., 520., 1.)) * .5, dirt = vnoise(q * vec3(11., 9., 1.)), crease = vnoise(q * vec3(46., 7., 1.) + 2. * vnoise(q * 9.)), bump = .8; s = Matter(vec3(.074, .0665, .0635), .62, .035, .34, 1.);
        if (kind == 1) s.c = vec3(.140, .0230, .0175); else if (kind == 2) s.c = vec3(.085, .069, .054); else if (kind == 3) { s.c = vec3(.020, .0125, .0090); s.rough = .36; s.gloss = 1.; bump = .15; } else if (kind == 4) { s.c = vec3(.050, .046, .040); s.rough = .44; s.gloss = 2.2; bump = 0.; /* old iron, no mirror */ } else if (kind == 5) { s.c = vec3(.036, .0310, .0300); bump = 1.; }
        // the sash is wound, so it wrinkles along; everything else creases down its length
        if (kind == 1 && id < .5) { crease = vnoise(vec3(vU.x * 11., vU.y * 95. + 9. * vnoise(vec3(vU.x * 14., 0., 5.)), 2.)); N = normalize(N + vec3(0., (crease - .5) * .9, 0.)); } else N = normalize(N + normalize(cross(N, vec3(0., 1., 0.)) + 1e-4) * (crease - .5) * bump);
        if (kind != 4) s.c *= (.60 + .8 * weave) * (.55 + .9 * dirt) * (1. - .4 * inner); s.ao = kind == 3 || kind == 4 ? 1. : (.55 + .8 * smoothstep(.25, .75, crease)) * (.4 + .6 * vA);
        if (id > 0.) s.ao *= mix(.35, 1., smoothstep(.015, .09, vU.y)); if (kind == 5) s.ao *= mix(.45, 1., smoothstep(.0, .16, left)); // shade under the sash
        if (kind < 3 || kind == 5) s.c *= mix(1., vnoise(vec3(q.x * 700., vU.y * 60., id)) > .5 ? 1.7 : .45, 1. - smoothstep(0., .006, left)); // frayed threads
      }` };
  /* Teeth, claws, tongue, eyes. uClaw: how far the claws of his hands are drawn in; aFlow reaches from the point back to its root. */
  const BITS = { vertex: 'uniform float uClaw; out vec3 vRest, vT; out float vKind; vec3 rest() { return aPos + aFlow.xyz * uClaw; } void more(vec3 p, vec3 n) { vRest = aPos; vKind = aBone.w; vT = aCoat.xyz; }',
    matter: `uniform float uLids; uniform vec4 uIris; in vec3 vRest, vT; in float vKind; // uLids: 0 open, 1 shut. uIris: how red his eyes are, w: how strongly they shine of themselves
      void made(inout vec3 N, vec3 V, inout Matter s, inout vec3 glow, inout float a) {
        int k = int(vKind + .5); float t = vT.x;
        if (k == 6) { // the eye: an amber iris, streaked, dark at its rim, in the shade of the lid above; a pupil; a wet glint. It shines a little of itself
          vec2 q = vT.yz * 2. - 1.; float r = t * 3.14159, soft = fwidth(r) + .01, spin = atan(q.y, q.x), streak = vnoise(vec3(cos(spin), sin(spin), 0.) * 7. + vec3(0., 0., r * 2.)) * .6 + vnoise(vec3(cos(spin), sin(spin), 0.) * 17. + vec3(0., 0., r * 3.)) * .4;
          vec3 c = mix(mix(vec3(1., .36, .030), vec3(.62, .125, .006), smoothstep(.18, .56, r)), mix(vec3(1., .10, .02), vec3(.60, .03, .006), smoothstep(.18, .56, r)), uIris.x) * (.40 + 1.2 * streak) * (1. - .88 * smoothstep(.50, .66, r)) * mix(.16, 1., smoothstep(.40, -.12, q.y)) * (1. - smoothstep(.66 - soft, .66 + soft, r));
          c = mix(c, vec3(.003) + c * uIris.y, 1. - smoothstep(.20 - soft, .20 + soft, length(q * vec2(1.22, .92))));
          float edge = min(mix(.62, -.34, uLids) - .10 * q.x * q.x - q.y, q.y - mix(-.80, -.42, uLids)), shut = smoothstep(soft * .4, -soft * .4, edge); c *= mix(.45, 1., smoothstep(0., .16, edge)); // the lids: the upper one comes down most of the way, the lower one a little up
          s = Matter(mix(c * .55 + vec3(.03, .014, .01) * smoothstep(.64, .70, r), vec3(.013, .010, .0095), shut), mix(.10, .5, shut), .045, 1., 1.); glow = c * uIris.w * (1. - shut); return;
        }
        if (k == 4) s = Matter(mix(vec3(.16, .085, .042), vec3(.50, .41, .27), smoothstep(.05, .75, t)) * (.7 + .5 * vnoise(vRest * 400.)), .20, .045, 1., .45 + .55 * t);
        else if (k == 5) s = Matter(mix(vec3(.040, .028, .020), vec3(.010, .008, .008), t) * (.7 + .6 * vnoise(vRest * vec3(500., 60., 500.))), .2, .045, 1., 1.);
        else { vec3 q = vRest * 620.; float bud = vnoise(q), spot = vnoise(vRest * 90.); s = Matter(mix(vec3(.125, .040, .037), vec3(.105, .050, .046), spot) * (.55 + .7 * bud) * (1. - .55 * exp(-pow((vT.y - .5) * 9., 2.))), .42, .035, .4, (.06 + .80 * smoothstep(.20, .85, t)) * .5); N = normalize(N + (vec3(bud, vnoise(q + 31.), vnoise(q + 67.)) - .5) * .5); } // the tongue lies under the roof of his mouth
      }` };
  const KINDS = { hide: HIDES(false), head: HIDES(true), hair: { hair: FUR, rest: REST }, bits: BITS, worn: { ...CLOTH, vertex: 'vec3 rest() { return aPos + aNor * (aFlow.w * uBreath * .011); } out vec4 vU; out float vA; void more(vec3 p, vec3 n) { vU = aCoat; vA = aWt.w; }' }, strip: { ...CLOTH, loose: true, vertex: 'out vec4 vU; out float vA; void more() { vU = aU; vA = 1.; }' } };
  /* His limbs and body as rods, for the shade they throw on each other. */
  const RODS = [['upperL', 'shoulderL', 'elbowL'], ['upperR', 'shoulderR', 'elbowR'], ['foreL', 'elbowL', 'wristL'], ['foreR', 'elbowR', 'wristR'], ['thighL', 'hipL', 'kneeL'], ['thighR', 'hipR', 'kneeR'], ['shinL', 'kneeL', 'hockL'], ['shinR', 'kneeR', 'hockR'], ['pelvis', 'pelvis', 'waist'], ['spine', 'waist', 'chest'], ['chest', 'chest', 'neck'], ['neck', 'neck', 'head'], ['head', 'head', 'headTip']];

  // ---- What his talents make of him --------------------------------------------------------------------------
  /* The same bones and the same height for every wolf: only how much there is round them, and his coat. made: [the body, the hunter, Tom, the monster], each 0 to 1 (WW.wolfMade says it).
   * A row for each: how much thicker (or thinner) he is round each bone, how much longer his mane is, and how light his coat is in red, green and blue. The body wins: a strong wolf is not made slight by speed. */
  const MADE = [
    [{ chest: 0.24, clav: 0.30, upper: 0.52, fore: 0.36, neck: 0.36, spine: 0.20, pelvis: 0.05, thigh: 0.27, shin: 0.12 }, 0.60, [0.92, 0.95, 1.04]],
    [{ chest: -0.10, clav: -0.10, upper: -0.20, fore: -0.15, neck: -0.18, spine: -0.30, pelvis: -0.10, thigh: -0.05, shin: -0.10 }, -0.62, [2.7, 2.15, 1.62]],
    [{ chest: -0.08, clav: -0.05, upper: -0.12, fore: -0.05, neck: -0.08, spine: -0.14, pelvis: -0.05, thigh: -0.09, shin: -0.03 }, -0.12, [0.16, 0.17, 0.21]],
    [{ chest: 0.12, clav: 0.14, upper: 0.18, fore: 0.24, neck: 0.16, spine: 0.04, thigh: 0.10, shin: 0.08 }, 0.55, [0.75, 0.42, 0.40]],
  ];
  function build(K, made) {
    const [b, h, t, m] = made, share = [b, h * (1 - 0.62 * b), t * (1 - 0.62 * b), m], girth = new Float32Array(K.bones.length).fill(1), pelt = new Float32Array([1, 1, 1, 1]);
    MADE.forEach(([round, mane, coat], i) => { const k = share[i]; K.bones.forEach((q, j) => { girth[j] += k * (round[q.name.replace(/[LR]$/, '')] || 0); }); pelt[0] += k * mane; for (let c = 0; c < 3; c++) pelt[c + 1] *= Math.pow(coat[c], i === 2 ? t * (1 - 0.35 * b) : k); });
    return { girth, pelt, wide: 1.9 * b + 0.9 * m - 0.6 * share[1] }; // wide: how much further out each shoulder sits, units
  }
  /* A point of the sculpted body, moved out from the lines of the bones that carry it. Written to `to` at o. */
  function out(K, girth, x, y, z, bone, wt, i, unit, to, o) {
    let X = x, Y = y, Z = z;
    for (let k = 0; k < 3; k++) { const g = (girth[bone[i + k]] - 1) * wt[i + k] * unit; if (!g) continue; const q = K.bones[bone[i + k]], h = q.head, w = q.way, a = x - h[0], b = y - h[1], c = z - h[2], d = a * w[0] + b * w[1] + c * w[2]; X += (a - w[0] * d) * g; Y += (b - w[1] * d) * g; Z += (c - w[2] * d) * g; }
    to[o] = X; to[o + 1] = Y; to[o + 2] = Z;
  }
  /* Everything that lies on him goes along: hide, coats, cloth, the body the strips lie on, and the shade his limbs throw. What it was before is kept the first time, so he can become anything again. */
  function reshape(d, girth) {
    const K = d.K, nets = [d.near, d.head, d.coarse, d.far, d.worn, d.wornFar, ...Object.values(d.coats)], C = d.cloth;
    if (!d.first) d.first = { pos: nets.map((m) => m.pos.slice()), rods: d.rods.slice(), hold: C.strips.map((s) => s.hold.map((q) => q.p.slice())), hulls: C.hulls.map((u) => [u.rest.slice(), u.most]) };
    const F = d.first; nets.forEach((m, j) => { const p = F.pos[j]; for (let i = 0; i < m.n; i++) out(K, girth, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], m.bone, m.wt, i * 4, 1 / 255, m.pos, i * 3); });
    /* The cloth hangs on other bones than the hide under it, so where he is thicker it is let out a little more. */
    const more = 0.022 * max(0, girth[K.bone('thighL').i] - 1); if (more) for (const m of [d.worn, d.wornFar]) for (let i = 0; i < m.pos.length; i++) m.pos[i] += m.nor[i] * more;
    RODS.forEach(([name], i) => { d.rods[i] = F.rods[i] * girth[K.bone(name).i]; }); C.strips.forEach((s, i) => s.hold.forEach((q, e) => { const p = F.hold[i][e]; out(K, girth, p[0], p[1], p[2], q.bone, q.wt, 0, 1, q.p, 0); }));
    C.hulls.forEach((u, i) => { const g = girth[u.b.i], [rest, most] = F.hulls[i]; for (let c = 0; c < rest.length; c++) u.R[c] = u.rest[c] = rest[c] * g; u.most = most * g; });
  }

  // ---- All of him --------------------------------------------------------------------------------------------
  /* What his face does: lips, nose, brow and lids, and what his ears do by themselves. d: { jaw: how far the rig has it open, ear, angry: 0 to 1, fast }. */
  class Face {
    constructor() { this.t = 0; this.snarl = 0; this.lips = [0, 0]; this.nose = this.brow = this.blink = 0; this.ears = [0, 0]; this.turned = [0, 0]; this.pant = 0.1; this.breath = 0; this.open = 0.1; }
    step(dt, d) {
      const t = (this.t += dt), k = (rate) => 1 - exp(-rate * dt), odd = (n) => frac(sin(n * 127.1 + 3.7) * 43758.5453), wide = smooth(0.12, 0.45, d.jaw); this.pant += ((d.fast > 0.5 ? 1 : 0.12) - this.pant) * k(d.fast > 0.5 ? 0.8 : 0.18); this.snarl += (max(d.angry, wide * 0.9) - this.snarl) * k(9); const s = this.snarl, quiver = 0.10 * s * sin(t * 27) * sin(t * 3.1);
      for (let i = 0; i < 2; i++) { const e = i ? 1 : -1, twitch = smooth(0.80, 1, sin(t * 2.3 + e * 1.9) * sin(t * 1.1 + e)) * (0.5 + 0.5 * sin(t * 31 + e)), beat = t / (2.3 + 0.5 * i) + i * 0.4, n = floor(beat), turn = lerp(odd(n * 2 + i), odd(n * 2 + 2 + i), smooth(0.86, 1, beat - n)), flick = smooth(0.985, 1, sin(t * 1.7 + e * 2.1) * sin(t * 0.9 + e) + 0.03) * sin(t * 40); this.lips[i] = clamp(s * 0.95 + quiver * e + 0.45 * twitch * (1 - s), 0, 1.1); this.turned[i] += ((turn * 1.1 - 0.35) * (1 - max(s, d.ear)) - this.turned[i]) * k(14); this.ears[i] = d.ear * 0.95 + 0.18 * (1 - turn) * (1 - s) * (1 - d.ear) + flick * 0.22; } // a new sound every two or three seconds, for each ear its own
      this.breath = sin(t * (1.8 + 3.5 * this.pant)); this.nose = clamp(0.25 * this.pant * (0.5 + 0.5 * this.breath) + 0.7 * s, 0, 1); this.brow = clamp(s * 0.9 + 0.12 * sin(t * 0.7), 0, 1); this.open = clamp(0.07 + d.jaw * 0.85, 0.07, 0.86);
      const beat = t / 3.7, n = floor(beat), x = (beat - n - 0.15 - 0.6 * odd(n)) * 3.7, lid = (x) => (x > 0 && x < 0.20 ? sin((x / 0.20) * PI) : 0); this.blink = max(0.16 * s, min(1, 1.25 * max(lid(x), odd(n + 9) < 0.25 ? lid(x - 0.30) : 0))); // a blink every few seconds, now and then two; narrowed as he snarls
    }
  }

  /* Everything that is made once, from the packed data. share: how much of the coat, for a slow card. */
  function* unpack(d, share) {
    const K = new Skeleton(d), near = yield* net(d.near), head = yield* net(d.head), coarse = yield* net(d.coarse), headFar = yield* net(d.headFar), bits = yield* net(d.bits), bitsFar = yield* net(d.bitsFar), rods = yield* thick(K, RODS, [near, head]); press(K, near); yield; press(K, coarse); yield;
    const coats = {}; for (const k in COATS) coats[k] = yield* plant(K, COATS[k].head ? head : near, k, share); const hair = yield* hairPicture(), hips = hipsOf(K, near); yield; const worn = yield* garment(K, near, hips), wornFar = yield* garment(K, coarse, hips), cloth = new Cloth(K, near, hips); yield;
    return { K, share, near, head, coarse, far: joined(coarse, headFar), bits, bitsFar, rods, coats, hair, worn, wornFar, cloth };
  }

  /* G: the renderer; without a card (tests) he has bones but is not drawn. */
  WW.makeWolfBody = function (G) {
    const gl = G.gl, E = gl ? WW.makeBodies(G) : null, W = { ready: false, data: null, failed: null, face: new Face(), show, reset() { fresh = true; }, get K() { return W.data && W.data.K; } }; let card = null, trail = null, progs = null, fresh = true, tries = 0, came = 0; // came: when he was ready to be drawn; from there he comes into the picture softly
    const look = { K: null, pelt: null, rods: new Float32Array(RODS.length * 8), lag: null, breath: 0, rim: 0, fade: 0, hurt: [0, 0, 0, 0], glow: 0 }, now = { angry: 0, red: 0, shine: 0, claw: 0 }, box = { cx: 0, cy: 0, cz: 0, hx: 45, hy: 45, hz: 45 }, low = () => G.quality === 'low';
    /* His data comes when the page already stands, and is unpacked piece by piece behind the title. */
    function load() { const go = () => work(unpack(WW.wolfMesh, low() ? 0.3 : 1), (d) => take(d), (e) => { W.failed = e; console.error(e); }); if (WW.wolfMesh) return go(); const s = document.createElement('script'); s.src = 'js/wolf_mesh.js' + (tries ? '?again=' + tries : ''); s.onload = go; s.onerror = () => { s.remove(); if (++tries < 8) setTimeout(load, 500 * tries); else { W.failed = new Error('js/wolf_mesh.js is missing'); console.error(W.failed); } }; document.body.append(s); }
    function take(d) { W.data = d; look.K = d.K; trail = new Trail(d.K); look.lag = trail.data; fresh = true; if (E) { progs = E.programs(KINDS); wait(); } }
    /* Ready is he when the card has his programs and his pictures too; both are made while the title stands. */
    function wait() { if (gl.isContextLost()) return setTimeout(wait, 200); if (!card || card.made !== G.made) upload(); if (progs.ready() && card.maps) { progs.set; W.ready = true; came = performance.now(); } else setTimeout(wait, 16); }
    function upload() {
      const d = W.data, uv = (m) => [{ loc: 6, size: 2, data: m.uv, unit: 1 }], made = G.made, M = WW.wolfMesh, less = low(); E.forget(); card = { made, maps: null, hair: E.texture(d.hair.w, d.hair.h, d.hair.px, 5), near: E.skin(d.near, uv(d.near)), head: E.skin(d.head, uv(d.head)), coarse: E.skin(d.coarse), far: E.skin(d.far), bits: E.skin(d.bits), bitsFar: E.skin(d.bitsFar), worn: E.skin(d.worn), wornFar: E.skin(d.wornFar), coats: {}, strips: E.mesh([{ loc: 0, size: 3, data: d.cloth.pos, moves: 1 }, { loc: 1, size: 3, data: d.cloth.nor, moves: 1 }, { loc: 2, size: 4, data: d.cloth.u }], d.cloth.idx) };
      for (const k in d.coats) card.coats[k] = E.coat(d.coats[k]); const mine = card, want = less ? [null, null, M.headMaps.normal, M.headMaps.detail, M.headMaps.colour] : [M.maps.normal, M.maps.detail, M.headMaps.normal, M.headMaps.detail, M.headMaps.colour];
      E.pictures(want, less ? 512 : 0, () => gl.isContextLost() || mine.made !== G.made).then((on) => { if (on) mine.maps = on; }).catch((e) => { console.error(e); mine.maps = []; });
    }

    /* Another body from here on (see MADE). Said with every picture, and done only when it is another one: a few thousandths of a second, when a night begins or he has grown. */
    let is = '0,0,0,0';
    function become(made) {
      const k = made.join(), d = W.data; if (k === is) return; is = k; const B = build(d.K, made); look.pelt = B.pelt; d.K.wide = B.wide; reshape(d, B.girth); fresh = d.cloth.fresh = true; if (card && card.made === G.made) dress();
    }
    function dress() { const d = W.data; for (const k of ['near', 'head', 'coarse', 'far', 'worn', 'wornFar']) card[k].update(0, d[k].pos); for (const k in d.coats) card.coats[k].update(1, d.coats[k].pos); }

    /* Once a picture, after R.solve(). o: { made: what his talents make of him, a, fast: 0 to 1, floor: height of the ground under him, angry, red: 0 to 1, rim, fade, hurt: [r, g, b, how much], shine: how strongly his eyes do of themselves, over what the night gives }. */
    function show(R, dt, o) {
      if (!W.data) return; if (o.made) become(o.made); const d = W.data, K = d.K, F = W.face, still = fresh; F.step(still ? 1 : dt, { jaw: R.jaw * 0.95, ear: clamp(R.ear, 0, 1), angry: o.angry, fast: o.fast }); const curl = [2, 3].map((i, k) => (R.feet[i].free ? (R.tab && R.tab.hands ? 0.26 : 0.62) : 0)); const grip = [2, 3].map((i) => (R.feet[i].grab || (R.wasG && R.feet[i].on && !R.feet[i].free) ? 1 : 0)), late = (was, to, k) => (was && !still ? was.map((v, i) => v + (to[i] - v) * (1 - exp(-k * dt))) : to); now.curl = late(now.curl, curl, 10); now.grip = late(now.grip, grip, 18);
      pose(K, R, { a: o.a, open: F.open, ears: F.ears, turned: F.turned, curl: now.curl, grip: now.grip, low: o.dead ? o.floor : -1e9 }); placeRods(K, RODS, d.rods, look.rods); trail.step(dt, still); d.cloth.fresh = d.cloth.fresh || still; d.cloth.step(dt, (o.floor - K.from[1]) / UNITS, o.swim, o.a); fresh = false;
      look.breath = F.breath; look.rim = o.rim; look.fade = E ? max(o.fade, 1 - (performance.now() - came) / 400) : o.fade; for (let i = 0; i < 4; i++) look.hurt[i] = o.hurt[i]; now.red += ((o.red ? 1 : 0) - now.red) * (still ? 1 : 1 - exp(-12 * dt)); now.shine = o.shine; now.claw += ((R.low > 0.5 && !R.tab ? 0 : 0.3 * (R.tab ? 0 : 1)) - now.claw) * (still ? 1 : 1 - exp(-14 * dt));
      box.cx = K.from[0]; box.cy = K.from[1]; box.cz = K.from[2]; if (E) G.bodies.push(W);
    }
    function use(name, deep) {
      const p = E.tell(progs.set[name], look, deep), u = p.u, F = W.face, H = W.data.K.J.head; if (u.uFace) { gl.uniform4f(u.uFace, F.lips[0], F.lips[1], F.nose, F.brow); gl.uniform4f(u.uHead, H[0], H[1], H[2], W.data.K.index.jaw); }
      if (u.uLids) gl.uniform1f(u.uLids, F.blink); if (u.uClaw) gl.uniform1f(u.uClaw, now.claw); if (u.uIris) gl.uniform4f(u.uIris, now.red, clamp(now.shine * 0.12, 0, 0.6), 0, 0.25 + now.shine); return p;
    }
    const whole = () => { if (!W.ready || gl.isContextLost()) return false; if (card.made !== G.made) { W.ready = false; wait(); return false; } return true; };
    W.again = () => { whole(); }; // the card is back: he is made anew at once, also when he is not to be seen just now
    W.cast = (to) => {
      if (!whole()) return; card.strips.update(0, W.data.cloth.pos); card.strips.update(1, W.data.cloth.nor); const go = (name, m) => { const p = use(name + ' depth'); gl.uniformMatrix4fv(p.u.uTo, false, to); if (p.u.uInflate) gl.uniform1f(p.u.uInflate, 0.6); m.draw(); };
      go('hide', card.far); gl.disable(gl.CULL_FACE); go('bits', card.bitsFar); go('worn', card.wornFar); go('strip', card.strips); gl.enable(gl.CULL_FACE);
    };
    W.draw = (lamps) => {
      if (!whole()) return; const d = W.data, dist = hypot(box.cx - G.eye[0], box.cy - G.eye[1], box.cz - G.eye[2]), px = (G.h * 40) / (G.tan * max(dist, 20)), fine = !low() && card.maps[0], part = clamp(px / 260, 0.4, 1) * { low: 0.3, mid: 0.6, high: 1 }[G.quality], solid = (name, m, maps, inflate) => { const p = use(name), u = p.u; lamps(p, box); gl.uniform4f(u.uLook, look.rim * 0.45, look.fade, 1.6, 0); /* bare hide and cloth take more of the rim than fur does */ if (u.uInflate) gl.uniform1f(u.uInflate, inflate || 0); if (u.uMapped) { const on = maps && maps[0]; gl.uniform1f(u.uMapped, on ? 1 : 0); E.bind(u.uNormalMap, 5, on ? maps[0] : card.hair); E.bind(u.uDetailMap, 6, on ? maps[1] : card.hair); E.bind(u.uColourMap, 7, on ? maps[2] : card.hair); } m.draw(); }; // a sampler without a picture of its own would look into the shadows, and the card refuses that
      if (fine) solid('hide', card.near, card.maps.slice(0, 2)); else solid('hide', card.coarse, null, 0.3); solid('head', card.head, card.maps.slice(2)); gl.disable(gl.CULL_FACE); solid('bits', px < 160 ? card.bitsFar : card.bits);
      // frayed cloth and hair have soft edges where the picture is drawn with several samples
      const soft = E.soft(); if (soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); solid('worn', fine ? card.worn : card.wornFar); solid('strip', card.strips);
      // the locks are shuffled, so the first of them are an even share; fewer are drawn wider
      const h = use('hair'); lamps(h, box); E.bind(h.u.uHair, 5, card.hair); gl.uniform1f(h.u.uGrain, 1 - smooth(110, 380, px)); for (const k in d.coats) { const s = min(1, (COATS[k].seg > 2 ? sqrt(part) : part) / d.share); gl.uniform1f(h.u.uWide, 1 / sqrt(s * d.share)); card.coats[k].draw(floor(d.coats[k].n * s)); }
      if (soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE);
    };
    if (gl && typeof document !== 'undefined') load(); W.take = take; return W;
  };
  /* What the wolf of a night looks like. A free hunt: his talents (p.build). In the story: his step of strength, which makes him broader and shaggier, never taller. */
  const MADES = new Map(); WW.wolfMade = (p) => { const b = p.build, k = b ? b.join() + (p.monster ? 'm' : '') : 's' + (p.might | 0); let m = MADES.get(k); if (!m) MADES.set(k, (m = b ? [b[0] / 4, b[1] / 4, b[2] / 4, p.monster ? 1 : 0] : [0.26 * min(3, p.might | 0), 0, 0, 0])); return m; };
  WW.wolfBody = { pose, unpack, build, reshape, Cloth, Face, RODS, HEAD, BITE: [0, -0.0675, -0.185] }; // BITE: the point between his fangs, seen from the joint of the head as sculpted, metres
})(typeof window !== 'undefined' ? window : globalThis);
