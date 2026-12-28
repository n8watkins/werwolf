/* The people of the lane and the drinkers in the tavern: who stands where, how they walk, talk and look, their bones,
 * their meshes and their shaders. Their shapes are baked (js/street_folk.js, written by tools/street_bake.js).
 * js/street.js makes them with LOOK.people(town) and calls init, update and draw. See LOOK.md, "The people". */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BONES = 18, LIGHTS = 4, CAPS = 6; // CAPS: his head, trunk and arms as rods, which throw shade on him

  // ---- Wool and skin: what the variants wear instead of the baked colours (linear) ------------------------
  const W = {
    undyed: [0.175, 0.145, 0.105], grey: [0.120, 0.118, 0.115], dark: [0.040, 0.034, 0.030], brown: [0.075, 0.046, 0.028], russet: [0.150, 0.066, 0.034], madder: [0.190, 0.040, 0.026], rose: [0.200, 0.085, 0.062],
    woad: [0.042, 0.072, 0.130], sky: [0.090, 0.125, 0.165], weld: [0.235, 0.165, 0.045], ochre: [0.190, 0.115, 0.040], moss: [0.068, 0.082, 0.032], green: [0.045, 0.085, 0.042], linen: [0.420, 0.390, 0.330], flax: [0.290, 0.250, 0.185], plum: [0.085, 0.032, 0.045],
  };
  const BASE = [[0.34, 0.195, 0.130], W.undyed, W.brown, W.flax, W.linen, W.dark, [0.055, 0.032, 0.020], [0.050, 0.030, 0.018], [0.120, 0.075, 0.042], [0.200, 0.135, 0.070], [0.140, 0.140, 0.145], [0.190, 0.145, 0.090], [1, 0.62, 0.28], [0.120, 0.085, 0.060], [0.300, 0.190, 0.090], [0.240, 0.200, 0.140], [0.03, 0.04, 0.05]];

  /* Who is out tonight, as they are two seconds in, when the opening view is looked at.
   * is: which figure. lat: from the middle of the lane to the right, z: down it is negative.
   * Standing: turn (0 faces up the lane toward the first view, positive turns him to its left). talk: with whom.
   * Walking: go 1 up the lane or -1 down it, at speed (m/s), between ends. arm: walks on that one's left arm.
   * looks: turns the head to the wolf. dye: other colours by material (1 gown, 2 over it, 3 under it, 5 hose, 7 hair). */
  const LANE = [-57, 10.5];
  const PEOPLE = [
    // the middle distance of the opening view, seen beside the wolf's head
    { is: 'merchant', lat: -0.45, z: -7.96, go: 1, speed: 0.50, looks: 1 }, { is: 'lady', arm: 0, side: 0.58, looks: 1 },
    { is: 'crone', lat: -1.89, z: -11.06, go: 1, speed: 0.34, looks: 1 }, { is: 'fishwife', lat: -1.78, z: -14.56, go: 1, speed: 0.85 },
    { is: 'smith', lat: 0.84, z: -10.85, turn: -0.95, talk: 5, looks: 1 }, { is: 'alewife', lat: 1.40, z: -11.45, turn: 0.75, talk: 4 },
    { is: 'youth', lat: 1.44, z: -5.52, turn: 0.10, looks: 1, dye: { 2: [0.105, 0.038, 0.026] } }, // his hand on the barrel under the inn's sign
    { is: 'watchman', lat: 0.32, z: -15.56, go: 1, speed: 0.55, looks: 1 }, { is: 'friar', lat: 0.0, z: -21.56, go: 1, speed: 0.60 },
    // by the wall on the left: nearest, and at the mender's door
    { is: 'wife', lat: -2.50, z: -4.75, turn: -0.62, looks: 1 }, { is: 'baker', lat: -2.42, z: -6.55, turn: 1.35 }, { is: 'beggar', lat: -2.45, z: -8.0, turn: -0.75, looks: 1 },
    // farther down, in twos and alone
    { is: 'cloaked', lat: -1.95, z: -17.4, turn: -0.95, talk: 13 }, { is: 'elder', lat: -1.15, z: -17.7, turn: 1.1, talk: 12 },
    { is: 'maid', lat: -1.05, z: -20.4, go: 1, speed: 0.70 }, { is: 'porter', lat: 1.35, z: -17.4, go: -1, speed: 0.80 }, { is: 'washer', lat: 0.95, z: -19.6, go: 1, speed: 0.72 }, { is: 'carter', lat: -0.60, z: -25.5, go: 1, speed: 1.05 },
    { is: 'market', lat: 0.35, z: -29.5, go: 1, speed: 0.72 }, { is: 'nun', lat: 1.10, z: -23.0, go: -1, speed: 0.62 }, { is: 'traveller', lat: -0.2, z: -34.0, go: 1, speed: 0.80, looks: 1 },
    { is: 'baker', lat: -1.75, z: -31.2, turn: -0.9, talk: 22, dye: { 1: W.grey, 5: W.brown, 7: [0.02, 0.016, 0.014] }, scale: 1.03 }, { is: 'wife', lat: -0.98, z: -31.4, turn: 1.2, talk: 21, dye: { 1: W.ochre, 2: W.russet }, scale: 1.02 },
    { is: 'porter', lat: -0.6, z: -40.0, go: 1, speed: 0.75, dye: { 1: W.russet, 11: [0.12, 0.10, 0.07] }, scale: 0.97 }, { is: 'cloaked', lat: 0.8, z: -45.0, go: 1, speed: 0.80, dye: { 1: W.grey, 2: W.plum }, scale: 1.0 },
    { is: 'carter', lat: 0.7, z: -38.0, go: -1, speed: 0.95, dye: { 1: W.sky, 5: W.russet }, scale: 0.96 }, { is: 'washer', lat: -0.9, z: -50.0, go: 1, speed: 0.70, dye: { 1: W.moss, 3: W.undyed }, scale: 1.02 }, { is: 'friar', lat: 0.1, z: -54.0, go: 1, speed: 0.65, dye: { 1: W.brown }, scale: 1.02 },
  ];
  /* Things that stand in the lane: [from its middle, z, half width]. */
  const THINGS = [[2.2, -1.05, 0.45], [2.34, -4.6, 0.42], [2.02, -5.45, 0.34], [2.9, -0.15, 0.4], [2.85, 0.45, 0.45], [-3.15, -3.9, 0.4], [-3.28, -3.1, 0.35], [-3.1, -9.2, 0.35], [-3.2, -8.7, 0.35], [-3.25, -11.4, 0.45], [-3.1, -12.1, 0.4], [3.0, -10.4, 0.45], [2.9, -12.6, 0.4], [2.95, -13.3, 0.4], [-3.05, -16.0, 0.35], [-3.05, -17.5, 0.4], [2.9, -20.5, 0.4], [2.0, -26.6, 1.15], [2.0, -28.4, 1.15]];
  /* Drinkers: [figure, x, z, turn, other colours]. turn: 0 faces up the lane, -pi/2 the back of the room, pi/2 the window. */
  const DRINK = [
    ['serve', 4.12, -4.02, 1.15], ['tale', 3.62, -4.22, 0.55], ['cup', 3.62, -2.55, Math.PI - 0.45], ['over', 4.35, -3.05, 1.5], ['mug', 3.50, -4.98, 0.6],
    ['cup', 3.65, -1.05, 1.9, { 1: W.grey, 7: [0.02, 0.016, 0.014] }], ['mug', 3.75, -0.62, 0.35, { 1: W.madder, 2: W.dark }], ['tale', 3.85, 1.12, Math.PI - 0.3, { 1: W.ochre, 2: W.brown }],
  ];

  // ---- The baked shapes, unpacked --------------------------------------------------------------------------
  /* Undoes deflate (RFC 1951), at once and by hand as js/man.js does, because the browser's own way answers later. */
  const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function inflate(p) {
    const s = atob(p.d), a = new Uint8Array(s.length), o = new Uint8Array(p.s); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); let to = 0, at = 0, hold = 0, n = 0;
    const need = (c) => { while (n < c) { hold |= (a[at++] || 0) << n; n += 8; } }, bits = (c) => { if (!c) return 0; need(c); const v = hold & ((1 << c) - 1); hold >>>= c; n -= c; return v; };
    /* Codes up to nine bits long are looked up at once, longer ones bit by bit. */
    const book = (lens) => {
      const count = new Uint16Array(16), next = new Uint16Array(17), sym = new Uint16Array(lens.length), fast = new Uint16Array(512); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) next[i + 1] = next[i] + count[i];
      const first = new Uint16Array(17); for (let i = 1, c = 0; i < 16; i++) { c = (c + count[i - 1]) << 1; first[i] = c; } const from = next.slice(), code = first.slice();
      lens.forEach((l, i) => { if (!l) return; sym[from[l]++] = i; const c = code[l]++; if (l > 9) return; let r = 0; for (let k = 0; k < l; k++) if (c & (1 << k)) r |= 1 << (l - 1 - k); for (; r < 512; r += 1 << l) fast[r] = (i << 4) | l; }); return { count, sym, fast };
    };
    const read = (b) => { need(15); const f = b.fast[hold & 511]; if (f) { hold >>>= f & 15; n -= f & 15; return f >> 4; } let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { code |= hold & 1; hold >>>= 1; n--; const c = b.count[l]; if (code - c < first) return b.sym[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } throw new Error('js/street_folk.js is damaged'); };
    for (let last = 0; !last;) {
      last = bits(1); const kind = bits(2); if (kind === 0) { at -= n >> 3; hold = n = 0; const c = a[at] | (a[at + 1] << 8); at += 4; o.set(a.subarray(at, at + c), to); to += c; at += c; continue; }
      let lit, dist; if (kind === 1) { lit = book(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dist = book(new Array(30).fill(5)); }
      else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = new Array(19).fill(0); for (let i = 0; i < nc; i++) c[ORDER[i]] = bits(3); const b = book(c), l = []; while (l.length < nl + nd) { const v = read(b); if (v < 16) l.push(v); else { const w = v === 16 ? l[l.length - 1] : 0; for (let r = v === 16 ? 3 + bits(2) : v === 17 ? 3 + bits(3) : 11 + bits(7); r > 0; r--) l.push(w); } } lit = book(l.slice(0, nl)); dist = book(l.slice(nl)); }
      for (let v; (v = read(lit)) !== 256;) { if (v < 256) { o[to++] = v; continue; } v -= 257; let c = LEN[v] + bits(LX[v]); const d = read(dist), back = FAR[d] + bits(d < 2 ? 0 : (d >> 1) - 1); for (; c > 0; c--, to++) o[to] = o[to - back]; }
    }
    if (to !== p.s) throw new Error('js/street_folk.js is damaged'); return o;
  }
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

  /* Hair and beards end in locks: short strips that lie on them, stand off a little at their ends and are drawn with single
   * hairs on them. For who is near. u: a shape as `unpack` gives it. */
  function locks(u) {
    const { pos, nrm, key, index } = u, T = [], sums = []; let area = 0, seed = 1247; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, P = (v) => [pos[v * 4] / 2, pos[v * 4 + 1] / 2, pos[v * 4 + 2] / 2];
    for (let t = 0; t < index.length; t += 3) { const v = index[t]; if (pos[v * 4 + 3] !== 7 || key[v * 4 + 3] < 45) continue; const a = P(v); area += len(cross(sub(P(index[t + 1]), a), sub(P(index[t + 2]), a))) / 2; T.push(t); sums.push(area); }
    const n = Math.min(1400, Math.round(area * 0.038)); if (!n) return null; const o = { pos: new Int16Array(n * 24), nrm: new Int8Array(n * 24), key: new Uint8Array(n * 24), uv: new Uint16Array(n * 12), index: new Uint16Array(n * 12) };
    for (let i = 0; i < n; i++) {
      const want = rnd() * area; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < want) lo = m + 1; else hi = m; } let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
      const f = [0, 1, 2].map((k) => index[T[lo] + k]), s = [1 - a - b, a, b], mix3 = (A, k) => A[f[0] * 4 + k] * s[0] + A[f[1] * 4 + k] * s[1] + A[f[2] * 4 + k] * s[2], p = [0, 1, 2].map((k) => mix3(pos, k) / 2), N = unit([0, 1, 2].map((k) => mix3(nrm, k))), turn = (rnd() - 0.5) * 0.7;
      let D = unit([N[0] * N[1], N[1] * N[1] - 1.0001, N[2] * N[1]]); const S0 = cross(D, N); D = unit([0, 1, 2].map((k) => D[k] + S0[k] * turn)); const S = cross(D, N), long = 18 + 16 * rnd(), wide = 2.6 + 2.2 * rnd(), up = 1.2 + 4 * rnd() * rnd(), id = Math.floor(rnd() * 64), dark = mix3(key, 3) * (0.8 + 0.2 * rnd());
      for (let r = 0; r < 3; r++) for (let e = 0; e < 2; e++) { const v = i * 6 + r * 2 + e, t = r / 2, w = (e - 0.5) * wide * 2 * (1 - 0.35 * t), h = -1.2 + (up + 1.2) * t * (1.6 - 0.6 * t); for (let k = 0; k < 3; k++) { o.pos[v * 4 + k] = Math.round((p[k] + D[k] * long * (t - 0.15) + S[k] * w + N[k] * h) * 2); o.nrm[v * 4 + k] = Math.round(N[k] * 127); } o.pos[v * 4 + 3] = LOCK; o.key.set([key[f[0] * 4], key[f[0] * 4 + 1], key[f[0] * 4 + 2], dark], v * 4); o.uv[v * 2] = ((id + 0.02 + 0.96 * e) / 64) * 65535; o.uv[v * 2 + 1] = t * 65535; }
      const q = i * 6; o.index.set([q, q + 1, q + 3, q, q + 3, q + 2, q + 2, q + 3, q + 5, q + 2, q + 5, q + 4], i * 12);
    }
    return o;
  }

  // ---- Bones: 3 x 4 matrices, row after row ----------------------------------------------------------------
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const mul = (a, b) => { const o = new Array(12); for (let r = 0; r < 12; r += 4) { for (let c = 0; c < 4; c++) o[r + c] = a[r] * b[c] + a[r + 1] * b[4 + c] + a[r + 2] * b[8 + c]; o[r + 3] += a[r + 3]; } return o; };
  const on = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  const pitch = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }; // what is up goes forward
  const yaw = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0]; }; // as `turn` does
  const roll = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
  /* The turn m about the point p, which ends up at q. */
  const about = (p, m, q) => { const t = on(m, p), o = m.slice(), e = q || p; o[3] = e[0] - t[0]; o[7] = e[1] - t[1]; o[11] = e[2] - t[2]; return o; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* The shortest turn from direction a to direction b (both unit). */
  const swingTo = (a, b) => { const v = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(c, -0.999)); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], 0, v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], 0, v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k, 0]; };
  const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* town: { center(z), wall(x, z, r), farEnd, turned(x, z), floor, room, roomAmb, lamps, fills } from js/street.js. */
  LOOK.people = function (town) {
    const { center, turned, lamps, fills } = town;
    let gl = null, G = null, prog = null, shapes = null, drinkers = [], clock = -1;
    const walkers = [], wolfAt = [0, 0, 100]; // walkers: everybody in the lane, for whoever walks into them

    // ---- Everybody, put where they start -------------------------------------------------------------------
    const bed = (d) => { const o = {}; for (const k in d.joints) o[k] = d.joints[k].map((v) => v / 1000); return o; };
    function person(p, i) {
      const d = LOOK.folkData[p.is], J = bed(d), H = d.H / 1000, dye = new Float32Array(17 * 3);
      BASE.forEach((b, m) => { const c = (p.dye && p.dye[m]) || d.dyes[m] || b, grey = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]; dye.set(c.map((v) => mix(v, grey, !m ? 0.32 : m < 6 ? 0.26 : 0)), m * 3); }); // wool that has been worn for years, faces at night
      const swings = {}; for (const k of ['swingA', 'swingB']) if (d.swing[k]) { const q = d.swing[k].map((v) => v / 1000), nearTo = (n) => len(sub(q, J['wrist' + n])) < 0.22; swings[k] = { at: q, by: nearTo('L') ? 4 : nearTo('R') ? 6 : 1, x: 0, z: 0, vx: 0, vz: 0 }; }
      const w = { p, d, J, i, H, dye, free: d.free, speaks: d.free.R ? 'R' : d.free.L || J.wristL[1] > J.wristR[1] ? 'L' : 'R', swings, scale: p.scale || 1, seed: (i * 2.399) % TAU, bones: new Float32Array(BONES * 12), at: new Float32Array(4), light: new Float32Array(LIGHTS * 4), glow: new Float32Array(LIGHTS * 4), rods: new Float32Array(CAPS * 8), rest: new Float32Array(3), stoop: J.chest[2] - J.hips[2] > 0.09 ? 1 : 0, long: d.hem === null ? 0 : smooth(0.34, 0.16, d.hem / 1000) };
      w.leg = { L: [len(sub(J.kneeL, J.hipL)), len(sub(J.ankleL, J.kneeL))], R: [len(sub(J.kneeR, J.hipR)), len(sub(J.ankleR, J.kneeR))] };
      w.stride = (p.speed ? clamp(0.62 + 0.62 * p.speed, 0.6, 1.35) : 1) * (H / 1.72) * (d.face.age > 0.8 ? 0.72 : 1);
      if (d.lamp) { w.flame = d.lamp.map((v) => v / 1000); const k = 1.25; w.lamp = { x: 0, y: 1, z: 0, r: L.PAL.lamp[0] * k, g: L.PAL.lamp[1] * k, b: L.PAL.lamp[2] * k, radius: 5, flicker: 0.09, halo: 0.45 }; }
      return w;
    }
    function start(w) {
      const p = w.p; w.dir = p.go || 0; w.lat = p.lat || 0; w.z = (p.z || 0) - 2 * (p.go || 0) * (p.speed || 0); w.x = center(w.z) + w.lat; w.aim = w.lat; w.turn = p.go ? (p.go > 0 ? 0 : Math.PI) : p.turn || 0; w.speed = p.go ? 1 : 0; w.walk = p.go ? 1 : 0;
      w.gait = (w.seed / TAU + 0.31 * w.i) % 1; w.pause = 0; w.wait = 0; w.look = 0; w.nod = 0; w.lagL = w.lagR = 0; w.say = 0; w.dx = w.dz = 0; for (const k in w.swings) Object.assign(w.swings[k], { x: 0, z: 0, vx: 0, vz: 0 });
    }

    // ---- Going about ------------------------------------------------------------------------------------------
    /* How far right of the middle one may be at z, and how far left. */
    const room = (z) => (z > 1.9 ? [-2.35, 2.2] : z > -6 ? [-2.35, 1.35] : z > -10 ? [-2.35, mix(1.35, 2.1, (-6 - z) / 4)] : [-2.3, 2.1]);
    /* The middle and the half width of one, or of the two who go arm in arm. */
    const middle = (w) => w.lat + (w.mate ? w.dir * w.mate.p.side * 0.5 : 0), half = (w) => 0.31 + (w.mate ? 0.30 : 0) + (w.p.is === 'maid' ? 0.36 : 0);
    /* One step for one who walks: along the lane, round whoever stands or comes, back at the ends. He weighs thirteen
     * places across the lane and goes for the one with most room that is least out of his way. */
    function go(w, dt) {
      const p = w.p; let want = 1;
      if (w.pause > 0) { // at the end of his way he stands a moment and turns
        w.pause -= dt; want = 0; if (w.pause <= 0) w.dir = -w.dir;
      } else if (w.dir > 0 ? w.z > LANE[1] : w.z < LANE[0]) w.pause = 2.5;
      const own = half(w), at = middle(w), near = [];
      const note = (lat, z, r, v) => { // something r wide at that place, coming along with him at v
        const ahead = (z - w.z) * w.dir, close = p.speed - v; if (ahead < -0.7 || (close < 0.05 && ahead > 0.9)) return; const reach = 1.3 + 2.6 * Math.max(close, 0.2); if (ahead < reach) near.push([lat, ahead, r + own + 0.10, reach, v]);
      };
      for (const t of THINGS) note(t[0], t[1], t[2] * 0.9, 0);
      for (const o of walkers) if (o !== w && o !== w.mate && o.p.arm === undefined) note(middle(o), o.z, half(o), o.p.go && o.pause <= 0 ? o.dir * w.dir * o.speed * o.p.speed : 0);
      note(wolfAt[0] - center(wolfAt[2]), wolfAt[2], 0.95, 0);
      const ends = [w.z - 1, w.z, w.z + 1].map(room), lo = Math.max(...ends.map((l) => l[0])) + own - 0.31, hi = Math.min(...ends.map((l) => l[1])) - own + 0.31; let best = at, least = 1e9;
      for (let i = 0; i < 13; i++) {
        const c = lo + ((hi - lo) * i) / 12; let cost = 0.35 * Math.abs(c - p.lat - (at - w.lat)) + 0.30 * Math.abs(c - w.aim);
        for (const [lat, ahead, g, reach] of near) {
          const off = Math.abs(c - lat); if (off < g) cost += (1.2 + 3 * (1 - Math.max(ahead, 0) / reach)) * (0.35 + 0.65 * (1 - off / g));
          if (w.wait < 2 && ahead < 1.0 && ahead > -0.5 && (lat - at) * (lat - c) < 0) cost += 3; // not across somebody who is beside him already
        }
        if (cost < least) { least = cost; best = c; }
      }
      w.aim = best;
      for (const [lat, ahead, g, , v] of near) if (ahead > 0.05 && Math.abs(lat - at) < g * 0.80) want = Math.min(want, clamp((ahead - 0.62) / 0.8 + Math.max(v, 0) / p.speed, 0, 1)); // too near before him: he waits
      w.speed += (want - w.speed) * Math.min(1, 3.5 * dt); w.wait = w.speed < 0.15 && w.pause <= 0 ? w.wait + dt : 0; if (w.wait > 7) { w.dir = -w.dir; w.wait = 0; } // no way through: back he goes
      w.z += w.dir * w.speed * p.speed * dt; w.lat += clamp((best - at) * 1.8, -0.55, 0.55) * Math.min(1, w.speed + 0.35) * dt; w.x = center(w.z) + w.lat;
    }
    /* On somebody's arm: his step, his pace. */
    const beside = (w) => { const o = walkers[w.p.arm], c = Math.cos(o.turn), s = Math.sin(o.turn); w.x = o.x + c * w.p.side + s * 0.03; w.z = o.z + s * w.p.side - c * 0.03; w.lat = w.x - center(w.z); w.turn = o.turn - 0.03; w.gait = (o.gait + 0.5) % 1; w.walk = o.walk; w.speed = o.speed; w.dir = o.dir; w.stride = o.stride; };
    /* Nobody stands in anybody: who walks is pushed off whoever and whatever is too near. */
    function apart() {
      for (let n = 0; n < 3; n++) for (const w of walkers) if (w.p.go) {
        const push = (dx, dz, r) => { const d = Math.hypot(dx, dz); if (d >= r) return; const k = (r - d) / (d || 1); w.lat += (d ? dx : 1) * k * 0.9; w.z += dz * k * 0.6; };
        const side = w.mate ? w.mate.p.side : 0, mx = Math.cos(w.turn) * side, mz = Math.sin(w.turn) * side; // where the one on his arm is, also while he turns
        for (const [m, q] of w.mate ? [[0, 0], [mx, mz]] : [[0, 0]]) {
          for (const o of walkers) if (o !== w && o !== w.mate) push(w.lat + m - (o.x - center(o.z)), w.z + q - o.z, 0.62);
          for (const t of THINGS) push(w.lat + m - t[0], w.z + q - t[1], t[2] + 0.24);
        }
        const [lo, hi] = room(w.z), m = mx; w.lat = clamp(w.lat, lo - Math.min(m, 0), hi - Math.max(m, 0)); w.x = center(w.z) + w.lat; if (w.mate) beside(w.mate);
      }
    }
    /* The way he has really gone turns him and moves his feet. */
    function follow(w, x0, z0, dt) {
      const dx = w.x - x0, dz = w.z - z0, far = Math.hypot(dx, dz), v = far / dt, base = w.dir > 0 ? 0 : Math.PI, aim = w.pause > 0 ? base + Math.PI : base + (v > 0.12 ? clamp(wrap(Math.atan2(-dx, dz) - base), -0.7, 0.7) : 0);
      w.turn += clamp(wrap(aim - w.turn), -1.6 * dt, 1.6 * dt); w.gait = (w.gait + far / (w.stride * w.scale)) % 1; w.walk += (clamp(v / w.p.speed, 0, 1) - w.walk) * Math.min(1, 6 * dt);
    }
    /* Everybody to where they are after dt seconds; time tells when it all began anew. */
    function move(dt, time) {
      if (time < clock || !dt) for (const w of walkers) start(w);
      clock = time;
      if (dt) {
        const from = walkers.map((w) => [w.x, w.z]); for (const w of walkers) if (w.p.go) go(w, dt);
        apart(); walkers.forEach((w, i) => { if (w.p.go) follow(w, from[i][0], from[i][1], dt); });
      }
      for (const w of walkers) if (w.p.arm !== undefined) beside(w);
      else if (!w.p.go) { // who stands makes room for the wolf and comes back afterwards
        const dx = w.x - wolfAt[0], dz = w.z - wolfAt[2], d = Math.hypot(dx, dz) || 1, push = Math.max(0, 1.15 - d) * 2.4 * dt, back = Math.exp(-0.5 * dt);
        w.dx = w.dx * (push ? 1 : back) + (dx / d) * push; w.dz = w.dz * (push ? 1 : back) + (dz / d) * push;
        const z = w.p.z + w.dz, x = center(z) + w.p.lat + w.dx; [w.x, w.z] = push && z > town.farEnd && z < 7 ? [town.wall(x, z, 0.2)[0], z] : [x, z];
      }
      for (const w of walkers) {
        // heads: to the wolf, to the one they talk to, or idly about
        const say = (o) => smooth(0.05, 0.35, Math.sin(time * 0.55 + o.seed * 2 + (o.i % 2) * Math.PI));
        let look = 0.22 * Math.sin(time * 0.31 + w.seed * 3) * Math.sin(time * 0.17 + w.seed), nod = 0.03 * Math.sin(time * 0.43 + w.seed), rate = 1.6;
        const face = (x, z) => wrap(Math.atan2(-(x - w.x), z - w.z) - w.turn), wolf = face(wolfAt[0], wolfAt[2]), off = Math.hypot(wolfAt[0] - w.x, wolfAt[2] - w.z);
        if (w.p.talk !== undefined) { const o = walkers[w.p.talk]; look = clamp(face(o.x, o.z), -0.9, 0.9) * 0.75 + 0.06 * Math.sin(time * 1.3 + w.seed); nod += 0.05 * Math.sin(time * 2.3 + w.seed) * say(w); }
        if ((w.p.looks || off < 2.6) && off < 16 && Math.abs(wolf) < 1.9 && !(w.p.talk !== undefined && Math.sin(time * 0.23 + w.seed) > 0.2)) { const most = w.p.is === 'crone' ? 0.3 : 1.05; look = clamp(wolf, -most, most); nod = 0.02; rate = 2.6; } // her shawl does not turn with her head
        const k = dt ? Math.min(1, rate * dt) : 1; w.look += (look - w.look) * k; w.nod += (nod - w.nod) * k; w.say += ((w.p.talk !== undefined ? say(w) : 0) - w.say) * (dt ? Math.min(1, 2.5 * dt) : 1);
        pose(w, dt, time); w.at[0] = w.x; w.at[1] = 0; w.at[2] = w.z; w.at[3] = w.turn;
        if (w.lamp) { const m = w.bones, q = w.flame, a = 16 * 12, c = Math.cos(w.turn), s = Math.sin(w.turn), k2 = w.scale, x = (m[a] * q[0] + m[a + 1] * q[1] + m[a + 2] * q[2] + m[a + 3]) * k2, y = (m[a + 4] * q[0] + m[a + 5] * q[1] + m[a + 6] * q[2] + m[a + 7]) * k2, z = (m[a + 8] * q[0] + m[a + 9] * q[1] + m[a + 10] * q[2] + m[a + 11]) * k2; w.lamp.x = w.x + x * c - z * s; w.lamp.y = y; w.lamp.z = w.z + x * s + z * c; }
      }
    }

    // ---- The body in motion ---------------------------------------------------------------------------------------
    const CARRY = 0.62; // share of a step in which a foot stands
    /* Where a foot is at phase q of its step: [forward, up, toe down], A: how far ahead it lands. */
    function step(q, A, lift) {
      if (q < CARRY) { const u = q / CARRY, up = smooth(0.66, 1, u); return [A * (1 - 2 * u), 0.050 * up, 0.50 * up - 0.24 * (1 - smooth(0, 0.16, u))]; }
      const u = (q - CARRY) / (1 - CARRY), e = u * u * (3 - 2 * u); return [A * (2 * e - 1), 0.050 * (1 - u) * (1 - u) + lift * Math.sin(Math.PI * u), 0.50 * (1 - smooth(0, 0.55, u)) - 0.24 * smooth(0.6, 1, u)];
    }
    function pose(w, dt, time) {
      const { J, bones } = w, a = w.walk, A = w.stride * 0.31 * a, ph = TAU * w.gait, idle = 1 - a, s = w.H / 1.72, sd = w.seed, put = (b, m) => bones.set(m, b * 12), old = w.d.face.age > 0.8;
      const rise = (old ? 0.022 : 0.045) * a, feet = {}; // the feet first: they do not slide
      for (const [n, q] of [['L', w.gait], ['R', (w.gait + 0.5) % 1]]) { const f = step(q, A, rise), k = J['ankle' + n]; feet[n] = { to: [k[0] * mix(1, 0.86, a), k[1] + f[1] * a, k[2] * mix(1, 0.15, a) + f[0]], tip: f[2] * a * (old ? 0.55 : 1) }; }
      const sway = 0.018 * a * Math.cos(ph - TAU * 0.31) + idle * 0.014 * Math.sin(time * 0.47 + sd);
      let down = 0; for (const n of ['L', 'R']) { const h = J['hip' + n], t = feet[n].to, r = (w.leg[n][0] + w.leg[n][1]) * 0.9965, dx = t[0] - h[0] - sway, dz = t[2] - h[2], top = t[1] + Math.sqrt(Math.max(0.01, r * r - dx * dx - dz * dz)); down = Math.min(down, top - h[1]); }
      const hipYaw = 0.10 * a * Math.cos(ph), tilt = 0.030 * a * Math.cos(ph - TAU * 0.31) + idle * 0.012 * Math.sin(time * 0.47 + sd);
      const hips = about(J.hips, mul(yaw(-hipYaw), roll(tilt)), [J.hips[0] + sway, J.hips[1] + down, J.hips[2]]); put(0, hips);
      const mid = [mix(J.hips[0], J.chest[0], 0.4), mix(J.hips[1], J.chest[1], 0.4), mix(J.hips[2], J.chest[2], 0.4)], breath = Math.sin(time * 1.5 + sd);
      const chest = mul(hips, about(mid, mul(yaw(hipYaw * 1.7 + w.look * 0.22), mul(pitch(0.035 * a * (1 - w.stoop) + 0.006 * breath + 0.012 * a * Math.cos(2 * ph)), roll(-tilt * 1.2))))); put(1, chest);
      const neck = [J.neck[0], J.neck[1] + 0.03, J.neck[2]]; put(2, mul(chest, about(neck, mul(yaw(w.look * 0.78 - hipYaw * 0.7), pitch(w.nod - 0.012 * a * Math.cos(2 * ph))))));
      const arm = {};
      for (const [n, b, sg] of [['L', 3, 1], ['R', 5, -1]]) {
        const S = J['shoulder' + n], E = J['elbow' + n], loose = w.free[n], c = Math.cos(ph); let up = loose ? sg * 0.34 * a * c + 0.03 * idle * Math.sin(time * 0.6 + sd + sg) : sg * 0.035 * a * c + 0.012 * breath, bend = loose ? 0.16 * a + 0.12 * a * Math.max(0, -sg * c) : 0.02 * a * Math.sin(ph * 2), out = 0;
        if (w.say > 0.01 && n === w.speaks) { // the hand that speaks: one that hangs is raised, one that is up already only beats time
          const beat = Math.sin(time * 3.1 + sd) * 0.6 + Math.sin(time * 5.3 + sd * 2) * 0.4, k = w.say * loose;
          if (loose) { up -= k * (0.32 + 0.10 * beat); bend += k * (1.18 + 0.26 * beat); out = k * 0.16; } else if (w.d.lamp === null) bend += w.say * 0.14 * beat;
        }
        arm[n] = mul(chest, about(S, mul(roll(sg * out), pitch(up)))); put(b, arm[n]); arm[n + 'f'] = mul(arm[n], about(E, pitch(-bend))); put(b + 1, arm[n + 'f']);
      }
      for (const [n, b, lag] of [['L', 7, 'lagL'], ['R', 10, 'lagR']]) {
        const h0 = J['hip' + n], k0 = J['knee' + n], a0 = J['ankle' + n], [l1, l2] = w.leg[n], h = on(hips, h0), t = feet[n].to, way = sub(t, h), d0 = len(way), d = Math.min(d0, (l1 + l2) * 0.9994), dir = unit(way), x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        const m0 = sub(k0, h0), ax = unit(sub(a0, h0)), bent = sub(m0, ax.map((v) => v * dot(m0, ax))), pole0 = [bent[0] * 4 + (n === 'L' ? 0.02 : -0.02), bent[1] * 4, bent[2] * 4 + 0.22], pd = dot(pole0, dir), pole = unit([pole0[0] - dir[0] * pd, pole0[1] - dir[1] * pd, pole0[2] - dir[2] * pd]);
        const k = [h[0] + dir[0] * x + pole[0] * r, h[1] + dir[1] * x + pole[1] * r, h[2] + dir[2] * x + pole[2] * r], foot = [h[0] + dir[0] * d, h[1] + dir[1] * d, h[2] + dir[2] * d];
        const th = unit(sub(k, h)), th0 = unit(m0); put(b, about(h0, swingTo(th0, th), h)); put(b + 1, about(k0, swingTo(unit(sub(a0, k0)), unit(sub(foot, k))), k)); put(b + 2, about(a0, pitch(feet[n].tip), foot));
        const lead = Math.atan2(th[2], -th[1]) - Math.atan2(th0[2], -th0[1]), line = Math.atan2(dir[2], -dir[1]) - Math.atan2(ax[2], -ax[1]); // a short skirt goes with the thigh, a long one with the line from hip to ankle
        const want = mix(lead * (lead > 0 ? 1.06 : 0.86), line, 0.7 * w.long); w[lag] += (want - w[lag]) * (dt ? Math.min(1, 14 * dt) : 1);
        put(b === 7 ? 13 : 14, mul(hips, about(h0, mul(pitch(-w[lag]), roll((n === 'L' ? 1 : -1) * 0.012 * a + 0.006 * Math.sin(time * 1.1 + sd + b))))));
      }
      put(15, I); put(16, I); put(17, I);
      for (const [k, b] of [['swingA', 16], ['swingB', 17]]) { // what hangs from a hand or a yoke swings after it
        const o = w.swings[k]; if (!o) continue; const by = o.by === 4 ? arm.Lf : o.by === 6 ? arm.Rf : chest, q = on(by, o.at), kick = a * 0.9 * Math.cos(2 * ph + b), h = Math.min(dt, 0.04);
        if (dt) { o.vx += (-26 * o.x - 1.6 * o.vx + kick * 0.8 + 0.25 * Math.sin(time * 1.3 + sd)) * h; o.x += o.vx * h; o.vz += (-26 * o.z - 1.6 * o.vz + a * 0.8 * Math.sin(ph) + 0.2 * Math.sin(time * 0.9 + sd)) * h; o.z += o.vz * h; }
        put(b, about(o.at, mul(pitch(o.x), roll(o.z)), q));
      }
    }

    // ---- Light on each one: the few lamps that matter to him, wherever he is ------------------------------------
    /* The sixteen lamps of the picture are those round the wolf. Whoever is far off is lit by his own nearest ones, and by
     * the windows that are painted on the walls near him. */
    function light(w, time) {
      const x = w.at[0], y = 1.25, z = w.at[2], found = [], add = (lx, ly, lz, r, g, b, R, k) => { const d2 = (lx - x) ** 2 + (ly - y) ** 2 + (lz - z) ** 2, q = d2 / (R * R); if (q >= 1) return; const e = ((1 - q * q) ** 2 / (d2 + 1)) * (0.35 * r + 0.5 * g + 0.15 * b) * k; if (e > 0.0004) found.push([e, lx, ly, lz, R, r * k, g * k, b * k]); };
      lamps.forEach((l, i) => { const f = l.flicker ? 1 + l.flicker * (0.6 * Math.sin(time * 9.1 + i * 2.3) * Math.sin(time * 5.3 + i) + 0.4 * Math.sin(time * 23 + i * 5)) : 1; add(l.x, l.y, l.z, l.r, l.g, l.b, l.radius * 1.25, f); });
      for (const f of fills) add(f[0], f[1], f[2], f[3], f[4], f[5], f[6] * 1.2, 1);
      found.sort((a, b) => b[0] - a[0]); const least = found[LIGHTS] ? found[LIGHTS][0] : 0; w.rest.fill(0); w.light.fill(0); w.glow.fill(0);
      found.forEach((f, i) => { const k = i < LIGHTS ? (1 - (least / f[0]) ** 2) * (i ? 0.45 + 0.75 * f[0] / found[0][0] : 1.45) : 0, left = Math.max(0, 0.9 - k) * f[0] * 0.55; for (let c = 0; c < 3; c++) w.rest[c] += (f[5 + c] / (0.35 * f[5] + 0.5 * f[6] + 0.15 * f[7])) * left; if (i < LIGHTS) { w.light.set([f[1], f[2], f[3], f[4]], i * 4); w.glow.set([f[5] * k, f[6] * k, f[7] * k, i ? 0 : smooth(1.02, 1.5, f[0] / (found[1] ? found[1][0] : 1e-6))], i * 4); } }); // no lamp goes on or off with a jump, nor the shade of the first
    }

    /* Head, trunk and arms as rods where they are now: [from, radius, to]. */
    function rods(w) {
      const { J, bones: m } = w, s = w.H / 1.72, k = w.scale, c = Math.cos(w.turnAt), n = Math.sin(w.turnAt), head = J.head || (J.head = w.d.face.at.map((v) => v / 1000)), put = (i, b, p, r, b2, q) => { [[b, p], [b2, q]].forEach(([o, v], e) => { o *= 12; const x = (m[o] * v[0] + m[o + 1] * v[1] + m[o + 2] * v[2] + m[o + 3]) * k, y = (m[o + 4] * v[0] + m[o + 5] * v[1] + m[o + 6] * v[2] + m[o + 7]) * k, z = (m[o + 8] * v[0] + m[o + 9] * v[1] + m[o + 10] * v[2] + m[o + 11]) * k, a = i * 8 + e * 4; w.rods[a] = w.at[0] + x * c - z * n; w.rods[a + 1] = w.at[1] + y; w.rods[a + 2] = w.at[2] + x * n + z * c; w.rods[a + 3] = r * s * k; }); };
      put(0, 2, [head[0], head[1] - 0.03, head[2]], 0.088, 2, [head[0], head[1] + 0.05, head[2]]); put(1, 0, J.hips, 0.125, 1, J.chest);
      put(2, 3, J.shoulderL, 0.052, 3, J.elbowL); put(3, 4, J.elbowL, 0.044, 4, J.wristL); put(4, 5, J.shoulderR, 0.052, 5, J.elbowR); put(5, 6, J.elbowR, 0.044, 6, J.wristR);
    }

    // ---- Shaders ------------------------------------------------------------------------------------------------------
    const VS = () => `${L.FRAME}
      layout(location=0) in vec4 aP;  // where at rest, in half millimetres; what it is made of
      layout(location=1) in vec4 aN;
      layout(location=2) in vec4 aK;  // two bones, share of the second of 63, how open to the sky
      layout(location=3) in vec2 aU;  // where on the pictures of the head, on the eyeball, or on the folds
      uniform vec4 uBone[${BONES * 3}]; uniform vec4 uAt; uniform float uScale; uniform vec3 uDye[17];
      uniform vec4 uHead[3];
      invariant gl_Position; // drawn twice to the same depth when he fades
      out vec3 vP; out vec3 vN; out vec3 vR; out vec3 vH; out vec3 vC; out vec3 vT; out vec2 vUV; out float vAo; flat out int vMat;
      void take(int b, float k, inout vec4 x, inout vec4 y, inout vec4 z) { x += uBone[b * 3] * k; y += uBone[b * 3 + 1] * k; z += uBone[b * 3 + 2] * k; }
      void bone(int b, float k, float left, inout vec4 x, inout vec4 y, inout vec4 z) { if (b == 15) { take(13, k * left, x, y, z); take(14, k * (1. - left), x, y, z); } else take(b, k, x, y, z); }
      void main() {
        vec4 p = vec4(aP.xyz * .0005, 1.); float w = aK.z / 63., left = smoothstep(-.14, .14, p.x); vec4 x = vec4(0.), y = x, z = x;
        bone(int(aK.x + .5), 1. - w, left, x, y, z); bone(int(aK.y + .5), w, left, x, y, z);
        int m = int(aP.w + .5), dye = m & 31; vec3 h = vec3(dot(uHead[0].xyz, aN.xyz), dot(uHead[1].xyz, aN.xyz), dot(uHead[2].xyz, aN.xyz)), along = m == ${LOCK} ? vec3(0., -1., 0.) + aN.xyz * aN.y + vec3(0., 0., 1e-3) : uHead[0].xyz * h.z - uHead[2].xyz * h.x; // level on the head's skin: the frame its picture of the fine form is told in
        vec3 q = vec3(dot(x, p), dot(y, p), dot(z, p)) * uScale, n = vec3(dot(x.xyz, aN.xyz), dot(y.xyz, aN.xyz), dot(z.xyz, aN.xyz)), t = vec3(dot(x.xyz, along), dot(y.xyz, along), dot(z.xyz, along));
        float c = cos(uAt.w), s = sin(uAt.w);
        vP = vec3(uAt.x + q.x * c - q.z * s, uAt.y + q.y, uAt.z + q.x * s + q.z * c); vN = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c); vT = vec3(t.x * c - t.z * s, t.y, t.x * s + t.z * c);
        vR = p.xyz; vMat = m; vC = uDye[dye == ${LOCK} ? 7 : dye > 16 ? 0 : dye]; vUV = aU; vAo = aK.w / 255.; vH = vec3(dot(uHead[0], p), dot(uHead[1], p), dot(uHead[2], p));
        gl_Position = uViewProj * vec4(vP, 1.);
      }`;
    /* What everything is made of: the same for the lane and for the tavern. */
    const STUFF = `
      in vec3 vP; in vec3 vN; in vec3 vR; in vec3 vH; in vec3 vC; in vec3 vT; in vec2 vUV; in float vAo; flat in int vMat; out vec4 o;
      uniform sampler2D uForm, uSkin, uFolds; uniform float uMapped;
      uniform vec4 uFace;  // man, age, stubble, own number
      uniform vec4 uEyes;  // where he looks: right, up; how far the lids are open; 1: his hair goes back from the brow
      uniform vec3 uHair;
      /* c colour, N the way it faces, Ns the same without what is fine, open: how much of the sky it sees, soak: how far light creeps
       * round its edge, by colour, S: which way hair runs (nothing: not hair). */
      struct Stuff { vec3 c, N, Ns, own, soak, S; float rough, f0, fuzz, ao, open, a; };
      vec3 unit(vec3 a, vec3 b) { float l = dot(a, a); return l > 1e-8 ? a * inversesqrt(l) : b; } // between two points that look opposite ways nothing is left of a direction
      /* How much of his hair a man still has here whose hair goes back: as in tools/folk_body.js. */
      float left(vec3 h) { return uEyes.w < .5 ? 1. : min(1. - smoothstep(-.020, .035, h.z + .35 * max(0., abs(h.x) - .02) + .9 * min(0., h.y - .060)), mix(1., 1. - smoothstep(.018, .036, h.z), smoothstep(-.006, .012, h.y))); }
      /* The head. Its pictures hold what the net cannot: the fine form, the lines of age, blood, shade, beard, brow and lips. */
      void face(inout Stuff s) {
        float man = uFace.x, age = uFace.y; vec4 f = vec4(.5), k = vec4(.4, .9, 0., .5); if (uMapped > .5) { f = texture(uForm, vUV); k = texture(uSkin, vUV); }
        vec3 T = unit(vT, vec3(0.)), B = cross(s.N, T); vec2 d = (f.xy * 2. - 1.) + (f.zw * 2. - 1.) * smoothstep(.15, 1., age) * 1.15; s.N = normalize(s.N + T * d.x + B * d.y);
        float wide = length(fwidth(vH)), bit = max(log2(wide * 8700.), 0.); bool fine = wide < .0045; vec4 n = texture(uNoise, vH.xy * 5. + vH.z * 3. + uFace.w), pore = fine ? textureLod(uNoise, vec2(vH.x + vH.z * .7, vH.y) * 34., bit) : vec4(.5); vec3 base = s.c;
        s.c *= .80; s.c *= vec3(1.) + (k.r - .40 + (n.r - .5) * .22) * vec3(.02, -.36, -.42); s.c *= .92 + .32 * (n.g - .5) + .22 * (pore.r - .5) + .08; s.c *= mix(vec3(.72, .52, .46), vec3(1.), smoothstep(.15, .80, k.g)); // blood shines through where little sky gets in
        float hairs = fine ? textureLod(uNoise, vec2(vH.x * 34. - abs(vH.x) / max(vH.x, 1e-4) * vH.y * 40., vH.y * 8. + abs(vH.x) * 4.), bit).g : .5, stub = smoothstep(.06, .75, k.b) * uFace.z; s.c = mix(s.c, s.c * .34 + uHair * .22, clamp(stub * (.50 + .75 * (pore.g - .25)), 0., .92));
        float lip = smoothstep(.42, .16, k.a), brow = smoothstep(mix(.74, .56, man), mix(1.02, .94, man), k.a + (hairs - .5) * .75 * step(.53, k.a)); s.c = mix(s.c, base * mix(vec3(.96, .44, .40), vec3(.86, .52, .46), man) * (.9 + .4 * (n.b - .5)), lip * mix(.62, .50, man) * (1. - .35 * age)); s.c = mix(s.c, uHair * .62 + base * .04, brow * mix(.72, .88, man));
        s.rough = mix(.42, .56, pore.b); s.rough = mix(s.rough, .36, max(lip * .8, smoothstep(.50, .66, k.r) * .45) * (1. - stub)); s.f0 = .028; s.fuzz = .06; s.open = k.g; s.soak = vec3(.28, .20, .165);
        if (uEyes.w > .5) { float few = left(vH + vec3(0., 0., (hairs - .5) * .014 - .008)) * smoothstep(-.012, .010, vH.y) * smoothstep(.054, .064, abs(vH.x) + max(0., vH.y - .04)) * (1. - smoothstep(.006, .032, vH.z + (n.r - .5) * .016)); s.c = mix(s.c, s.c * .22 + uHair * .55, clamp(few * 1.7 * (.35 + 1.3 * hairs) - .10, 0., .90)); } // the last short hairs before the bald skin
        s.N = normalize(s.N + (pore.rgb - .5) * .10);
      }
      /* The ball between the lids, seen from its middle: the pupil, a ring round the iris, shade under the upper lid. Sometimes the lid comes down. */
      void eye(inout Stuff s) {
        vec2 q = vUV * 2. - 1.; vec2 g = q - vec2(uEyes.x * .22, uEyes.y * .16 + .02); float r = length(g), aa = fwidth(r) * .8 + .01, spin = atan(g.y, g.x), streak = texture(uNoise, vec2(spin * .32, r * .35)).r;
        vec3 iris = mix(vec3(.052, .028, .013), vec3(.052, .070, .074), step(.55, fract(uFace.w * 7.13))) * (.45 + 1.3 * streak) * mix(1.25, .40, smoothstep(.28, .47, r)), white = mix(vec3(.30, .265, .235), vec3(.26, .125, .095), smoothstep(.50, .95, abs(q.x)) * .8);
        vec3 c = mix(iris, white, smoothstep(.47 - aa, .47 + aa, r)); c = mix(vec3(.004), c, smoothstep(.20 - aa, .20 + aa, r)); float lid = mix(.22, 1., smoothstep(.42, -.06, q.y)) * smoothstep(1.05, .60, abs(q.x));
        float shut = step(uEyes.z, .3); s.c = mix(c, vC * vec3(.80, .66, .62), shut); s.rough = mix(.10, .55, shut); s.f0 = .035; s.fuzz = 0.; s.open = mix(lid, .7, shut); s.ao *= mix(lid, .8, shut); s.soak = vec3(.3, .2, .16);
      }
      /* Wool and linen: kind 0 on the trunk, 1 round a limb, 2 hanging. It lies in folds, worn pale on their backs, and is wet from the shoulders and the hem. */
      void cloth(inout Stuff s, int kind, bool fur) {
        vec2 t = vUV * ${TILE}. , du = dFdx(t), dv = dFdy(t); vec3 px = dFdx(vP), py = dFdy(vP), T = px * dv.y - py * du.y, B = py * du.x - px * dv.x; float turn_ = du.x * dv.y - du.y * dv.x < 0. ? -1. : 1.; T *= turn_ * inversesqrt(max(dot(T, T), 1e-20)); B *= turn_ * inversesqrt(max(dot(B, B), 1e-20));
        vec4 big = texture(uNoise, vec2(vR.x + vR.z * .8, vR.y) * .9 + uFace.w); float wide = max(length(du), length(dv)); vec2 lean = vec2(0.); if (uMapped > .5) { vec2 at = uFace.w * vec2(3.7, 5.3); if (kind == 1) { float k = smoothstep(.40, .60, big.g); lean = (texture(uFolds, t * .5 + at).xy * 2. - 1.) * mix(.85, .32, k); if (wide < .012) lean += (textureLod(uFolds, t + at * 1.7, max(log2(wide * 256.), 0.)).xy * 2. - 1.) * mix(.08, .50, k) * smoothstep(.012, .008, wide); lean *= mix(.50, 1., smoothstep(.80, 1., vR.y)); } else lean = (texture(uFolds, t * vec2(1., kind == 0 ? .55 : .5) + at + vec2((big.b - .5) * .22, 0.)).zw * 2. - 1.) * (kind == 0 ? .74 : .64) * smoothstep(.30, .56, big.g); }
        float steep = dot(lean, lean); s.Ns = normalize(s.N + (T * lean.x + B * lean.y) * .9);
        // threads: long uneven ones that cross; every single one only from near by
        vec2 m = kind == 1 ? t : t * vec2(1.75, kind == 0 ? 1.3 : 2.1); float weft = 0., warp = 0.; if (wide < .0125) { float l = max(log2(wide * 2300.), 0.); weft = textureLod(uNoise, m * vec2(4., 11.), l).r - .5; warp = textureLod(uNoise, m.yx * vec2(4., 9.) + .37, l).g - .5; } float fine = smoothstep(.0055, .0024, wide); vec2 a = sin(m * vec2(452.4, 603.2)); float knot = a.x * a.y * fine;
        vec3 soil = texture(uNoise, vec2(vR.x + vR.z * .8, vR.y * .8) * 3.1 + uFace.w * 1.7).rgb, nap = texture(uNoise, vec2(vR.x + vR.z * .8, vR.y) * 9.3 + .21).rgb - .5; float stain = smoothstep(.50, .74, soil.r + nap.g * .30) * .30, worn = smoothstep(.54, .78, soil.g + nap.r * .35);
        s.c *= 1. + (weft + warp) * mix(.05, .30, smoothstep(.0125, .0045, wide)) + knot * .16 + (big.r - .5) * .16 + nap.b * .20; s.c *= mix(vec3(1.), vec3(.66, .57, .47), stain) * (1. + .10 * worn); s.c *= mix(1.03, .93, smoothstep(.02, .70, steep)); // rain, grease and years, faint: it is told by the height and the gloss of the cloth, not by clouds of colour
        s.N = normalize(s.Ns + (T * (warp * .80 + a.x * fine * .16 + nap.r * .34) + B * (weft * .80 + a.y * fine * .16 + nap.g * .34)) * (fur ? 1.6 : .36));
        if (fur) { float tuft = texture(uNoise, vec2(vR.x + vR.z * .8, vR.y) * vec2(11., 5.)).g; s.c *= .45 + 1.25 * tuft; s.fuzz = .8; }
        float hem = smoothstep(.50, .02, vP.y - .16 * (big.b - .3)), wet = clamp(hem + smoothstep(.45, .95, s.Ns.y) * .75, 0., 1.); s.c *= mix(1., .50, wet) * mix(vec3(1.), vec3(.86, .78, .68), hem * .7); s.rough = clamp(mix(.86, .66, wet) + nap.r * .30 - stain * .20, .52, .95); s.f0 = mix(.012, .022, wet); s.open = s.ao * (1. - .22 * steep); s.ao *= 1. - .18 * smoothstep(.05, .6, steep); s.soak = vec3(.14);
      }
      Stuff stuff() {
        Stuff s; vec3 N = unit(vN, vec3(0., 1., 0.)); s.ao = vAo; s.own = vec3(0.); s.S = vec3(0.); s.a = 1.; if (!gl_FrontFacing) { N = -N; s.ao *= .42; } // the inner side of cloth lies in its own shade
        int mat = vMat & 31; s.N = s.Ns = N; s.rough = .78; s.f0 = .020; s.fuzz = .30; s.c = vC; s.open = s.ao; s.soak = vec3(.30);
        if (mat == ${SKIN}) { face(s); return s; }
        if (mat == ${EYE}) { eye(s); return s; }
        if ((mat >= 1 && mat <= 5) || mat == 11 || mat == 13) { cloth(s, vMat >= ${HANGS} ? 2 : vMat >= ${LIMB} ? 1 : 0, mat == 13); return s; }
        vec2 uv = vec2(vR.x + vR.z * .8, vR.y); vec3 big = texture(uNoise, uv * 1.7 + uFace.w).rgb - .5, weave = texture(uNoise, uv * vec2(11., 7.)).rgb - .5;
        if (mat == ${NAIL}) { s.c *= vec3(.98, .92, .90); s.rough = .34; s.f0 = .035; s.fuzz = 0.; s.soak = vec3(.40, .25, .18); return s; }
        if (mat == ${BARE}) { // hands that work in the cold, and bare shins
          vec3 fine = texture(uNoise, uv * 30.).rgb - .5; s.c *= vec3(1.) + (weave.g * .9 + .14) * vec3(.12, -.34, -.42) + fine.r * .22; s.c *= mix(vec3(.70, .50, .44), vec3(1.), smoothstep(.10, .85, vAo)); s.N = normalize(N + fine * .16); s.rough = .50; s.f0 = .028; s.fuzz = .06; s.soak = vec3(.28, .20, .165); return s;
        }
        if (mat == ${LOCK}) { // a lock: a strip with hairs drawn on it, fewer toward its end
          float id = floor(vUV.x * 64.), side = fract(vUV.x * 64.), along = vUV.y, hair = texture(uNoise, vec2(side * .42 + id * .137, along * .07 + id * .371)).r; s.a = smoothstep(-.04, .07, hair - mix(.34, .60, along * along)) * smoothstep(.0, .10, side) * smoothstep(1., .90, side) * smoothstep(.45, .80, left(vH));
          vec3 S = unit(vT, vec3(0., -1., 0.)); s.c *= (.35 + 1.45 * hair) * mix(.70, 1.08, along) * (.86 + .28 * fract(id * .618)); s.N = normalize(N + cross(S, N) * (side - .5) * 1.1 + cross(S, N) * (hair - .5) * 1.2); s.S = S; s.ao *= mix(.55, 1., along); s.rough = .5; s.f0 = .035; s.fuzz = .12; return s;
        }
        if (mat == 7) { // hair: strands that fall from the parting, darker where it parts and between the locks
          float top = smoothstep(.02, .09, vH.y), across = mix(atan(vH.x, vH.z + .012) * .085, vH.z, top * .85), lock = texture(uNoise, vec2(across * 9., vH.y * .8 + vH.x * .5)).r - .5, hair = texture(uNoise, vec2(across * 62., vH.y * 1.6 + abs(vH.x) * 1.5)).g + texture(uNoise, vec2(across * 23., vH.y * 1.1 + abs(vH.x))).b - 1., part = exp(-vH.x * vH.x / .000010) * smoothstep(.06, .09, vH.y) * (1. - uFace.x);
          s.c *= (1. + lock * 1.5 + hair * 1.7) * (1. - .55 * part); s.N = normalize(N + vec3(hair * .7 + lock * .7, 0., hair * .8 + lock * .6)); if (uEyes.w > .5) s.a = smoothstep(.30, .62, left(vH) + hair * .55 + lock * .35); s.S = normalize(vec3(0., -1., 0.) + N * N.y + vec3(0., 1e-3, 0.)); s.open *= .75 + .8 * lock; s.rough = .50; s.f0 = .035; s.fuzz = .25; return s;
        }
        if (mat == 6) { s.c *= 1. + big.r * .8 + weave.r * .4; s.N = normalize(N + (big - N * dot(big, N)) * .22 + (weave - N * dot(weave, N)) * .16); s.rough = .40 + big.g * .2; s.f0 = .040; s.fuzz = .05; return s; }
        if (mat == 9) { float a = sin(vR.y * 330.), b = sin((vR.x - vR.z) * 210.), k = a * b; s.c *= .72 + .38 * k + big.r * .7; s.N = normalize(N + (vec3(b, a, -b) * k) * .16); s.rough = .6; s.fuzz = .1; return s; } // withies and straw
        if (mat == 10) { s.c *= 1. + big.r * .8; s.N = normalize(N + (weave - N * dot(weave, N)) * .12); s.rough = .32 + big.g * .2; s.f0 = .30; s.fuzz = 0.; return s; }
        if (mat == 12) { float up = clamp(.5 + .5 * N.y, 0., 1.); s.own = vec3(5.2, 2.7, .95) * (.75 + .5 * big.r) * (1. - .35 * up); s.c = vec3(.1); s.fuzz = 0.; return s; }
        if (mat == 16) { s.rough = .07; s.f0 = .03; s.N = normalize(N + big * .12); s.fuzz = 0.; return s; }
        if (mat == 8) { float g = texture(uNoise, vec2((vR.x + vR.z) * 14., vR.y * 1.6)).r - .5; s.c *= 1. + g * 1.2; s.rough = .55; s.f0 = .030; s.fuzz = .05; return s; }
        s.c *= 1. + big.r * .5 + weave.r * .6; s.N = normalize(N + (weave - N * dot(weave, N)) * .22); s.rough = .7; return s; // bread, cord
      }
      /* What comes back of light from Ld: red creeps farther round an edge than blue, what lies deep is lit only from before it, and hair shines across its strands. */
      vec3 back(Stuff s, vec3 V, vec3 Ld, float most) {
        float l = dot(s.N, Ld), ls = dot(s.Ns, Ld), hide = clamp(max(ls, 0.) + 2.2 * s.open * s.open - .55, .06, 1.); vec3 w = clamp((vec3(mix(l, ls, .65), mix(l, ls, .35), l) + s.soak) / (1. + s.soak), 0., 1.); w *= mix(w, vec3(1.), .25);
        float shine; if (dot(s.S, s.S) > .5) { float a = dot(s.S, Ld), b = dot(s.S, V), k = max(sqrt(max(1. - a * a, 0.)) * sqrt(max(1. - b * b, 0.)) - a * b, 0.); shine = (pow(k, 60.) * .030 + pow(k, 12.) * .25 * s.c.g) * clamp(l * 1.4 + .4, 0., 1.); } else shine = l > 0. && s.rough < .84 ? min(ggx(s.N, V, Ld, s.rough, s.f0), most) : 0.; // dry wool has none
        return (s.c * w + shine) * hide;
      }`;
    const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${STUFF}
      uniform vec4 uBy[${LIGHTS}]; uniform vec4 uGlow[${LIGHTS}]; uniform vec3 uRest; uniform float uGone, uSoft; uniform vec4 uRod[${CAPS * 2}]; uniform int uCount; uniform bool uNear;
      /* How much of a light at the distance far toward l gets past his own head, trunk and arms. */
      float past(vec3 P, vec3 l) {
        float lit = 1.; for (int i = 0; i < ${CAPS}; i++) {
          vec4 A = uRod[i * 2]; vec3 ab = uRod[i * 2 + 1].xyz - A.xyz, w = P - A.xyz; float r = A.w, c = dot(ab, ab), e = dot(w, ab), away = length(w - ab * clamp(e / c, 0., 1.)), off = smoothstep(r * 1.30, r * 1.9, away); if (off <= 0.) continue; // not on himself
          float b = dot(ab, l), d = dot(w, l), s = clamp((e - b * d) / max(c - b * b, 1e-4), 0., 1.), t = max(b * s - d, 0.), gap = length(w + l * t - ab * s); lit *= 1. - off * (1. - smoothstep(r * .55, r * 1.25 + t * .20, gap)) * step(.02, t);
        } return lit;
      }
      void main() {
        clipMirror(vP); if (uGone > 0. && uGone > hash12(gl_FragCoord.xy)) discard;
        Stuff s = stuff(); if (s.a < (uSoft > .5 ? .04 : .5)) discard; vec3 V = normalize(uCam.xyz - vP), N = s.N;
        float nv = clamp(dot(N, V), 0., 1.), edge = pow(1. - nv, 3.), deep = s.ao * mix(.62, 1., smoothstep(0., 1.1, vP.y)) * mix(.35, 1., s.open);
        vec3 c = s.c * mix(uGndAmb.rgb, uSkyAmb.rgb, N.y * .5 + .5) * deep + s.own;
        c += s.c * uRest * (.55 + .30 * N.y) * deep; // all the light that comes from too many places to count
        float nl = dot(N, uMoonDir.xyz); if (nl > 0.) { float sh = moonShadow(vP, N); c += uMoonCol.rgb * sh * (s.c * nl + min(ggx(N, V, uMoonDir.xyz, s.rough, s.f0), .5) * s.ao * s.open); }
        for (int i = 0; i < uCount; i++) {
          vec3 d = uBy[i].xyz - vP; float r2 = dot(d, d), x = r2 / (uBy[i].w * uBy[i].w + 1e-3), w = clamp(1. - x * x, 0., 1.); if (w <= 0. || uBy[i].w <= 0.) continue;
          vec3 Ld = d * inversesqrt(max(r2, 1e-4)), E = uGlow[i].rgb * (w * w / (r2 + 1.)); if (i == 0 && uNear) E *= mix(1., past(vP, Ld), .88 * uGlow[0].w);
          c += E * mix(1., s.ao, .8) * (back(s, V, Ld, s.f0 > .1 ? 3. : 1.) + (s.c * .8 + .012) * s.fuzz * edge * clamp(dot(N, Ld) + .55, 0., 1.) * s.ao);
        }
        float e = pow(1. - nv, 4.); c += .045 * e * (uMoonCol.rgb * max(dot(-V, uMoonDir.xyz), 0.) + uSkyAmb.rgb * .5) * s.ao; // the sky along his edge
        if (uMoonDir.w > .5) c = haze(c, vP);
        if (!(dot(c, c) < 1e6)) c = vec3(0.); // one false number would grow to a white star in the passes after this
        o = vec4(c, (uSoft > .5 ? s.a : 1.) * (uGone < 0. ? -uGone : 1.)); // less than nothing gone: laid over the picture that thin
      }`;
    /* The drinkers: by candle, lamp and hearth, the same lights that are painted on the room. */
    const ROOM_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${STUFF}
      void main() {
        clipMirror(vP); Stuff s = stuff(); vec3 V = normalize(uCam.xyz - vP), N = s.N; float edge = pow(1. - clamp(dot(N, V), 0., 1.), 2.6), flick = .93 + .07 * sin(uCam.w * 11.) * sin(uCam.w * 6.3);
        vec3 c = s.c * vec3(${town.roomAmb.join(', ')}) * s.ao * 1.1;
        ${town.room.map((l) => `{ vec3 t = vec3(${turned(l[0], l[2]).toFixed(2)}, ${l[1].toFixed(2)}, ${l[2].toFixed(2)}) - vP; float r2 = dot(t, t); vec3 Ld = t * inversesqrt(r2 + 1e-4), E = vec3(${l[3].toFixed(2)}, ${l[4].toFixed(2)}, ${l[5].toFixed(2)}) / (.3 + r2 * 1.5) * flick;
          c += E * back(s, V, Ld, 2.) * (.3 + .7 * s.ao);
          c += E * edge * clamp(dot(N, Ld) * .7 + .45, 0., 1.) * clamp(-dot(V, Ld) + .55, 0., 1.) * (.02 + s.c * .5) * s.ao; }`).join('\n        ')}
        if (uMoonDir.w > .5) c = haze(c, vP);
        o = vec4(c, 1.);
      }`;

    // ---- The pictures all share -------------------------------------------------------------------------------------------
    /* The fine form of the head, its skin, and the folds of cloth (js/street_folk.js). Each holds four values a texel, as four grey
     * pictures in one; they are laid together on the card as soon as the browser has unpacked them, again after a lost context. */
    const SIZE = { form: 1024, skin: 512, folds: 256 }, NAMES = Object.keys(SIZE); let pictures = null, maps = null;
    const ready = () => !!pictures && pictures.every((i) => i.complete && i.naturalWidth);
    function mapsReady() {
      if (maps || !ready()) return !!maps; const was = gl.getParameter(gl.FRAMEBUFFER_BINDING), view = gl.getParameter(gl.VIEWPORT), on = [gl.DEPTH_TEST, gl.BLEND, gl.CULL_FACE].filter((k) => gl.isEnabled(k));
      const p = G.program('four in one', G.FULL_VS, 'uniform sampler2D uPic; out vec4 o; void main() { ivec2 q = ivec2(gl_FragCoord.xy), n = textureSize(uPic, 0) / 2; o = vec4(texelFetch(uPic, q, 0).r, texelFetch(uPic, q + ivec2(n.x, 0), 0).r, texelFetch(uPic, q + ivec2(0, n.y), 0).r, texelFetch(uPic, q + n, 0).r); }'); gl.uniform1i(p.u.uPic, 3);
      on.forEach((k) => gl.disable(k)); maps = pictures.map((img, i) => {
        const n = SIZE[NAMES[i]], raw = G.texture(2 * n, 2 * n, gl.R8, { nearest: true }); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
        const t = G.target(n, n, { color: 'ldr', mips: true, repeat: NAMES[i] === 'folds' }); t.bind(); p.use(); G.bind(3, raw); G.full(); G.bind(7, t.color); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(t.fbo); gl.deleteTexture(raw); return t.color;
      });
      gl.deleteProgram(p.p); on.forEach((k) => gl.enable(k)); gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.viewport(...view); return true;
    }

    // ---- Drawing ------------------------------------------------------------------------------------------------------------
    function makeShapes() {
      const out = {}, head = { near: unpackNet(LOOK.folkHead.near), far: unpackNet(LOOK.folkHead.far) };
      for (const id in LOOK.folkData) { const d = LOOK.folkData[id], mesh = (u) => G.mesh({ attribs: [{ loc: 0, size: 4, type: gl.SHORT, data: u.pos }, { loc: 1, size: 4, type: gl.BYTE, normalized: true, data: u.nrm }, { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, data: u.key }, { loc: 3, size: 2, type: gl.UNSIGNED_SHORT, normalized: true, data: u.uv }], index: u.index }), near = unpack(d.near, d, head.near), hair = locks(near); out[id] = { near: mesh(near), far: mesh(unpack(d.far, d, head.far)), locks: hair && mesh(hair) }; }
      return out;
    }
    const seen = (m, x, z, wide) => { const cx = m[0] * x + m[4] + m[8] * z + m[12], cw = m[3] * x + m[7] + m[11] * z + m[15]; return cw > -1 && Math.abs(cx) < cw + wide; };
    const use = (p, pass) => { p.use(); if (pass === 'shadow') return p; const on = mapsReady(); p.use(); gl.uniform1f(p.u.uMapped, on ? 1 : 0); NAMES.forEach((k, i) => { G.bind(3 + i, on ? maps[i] : L.black()); }); gl.uniform1i(p.u.uForm, 3); gl.uniform1i(p.u.uSkin, 4); gl.uniform1i(p.u.uFolds, 5); return p; };
    /* f: the program, soft: whether edges may be finer than a pixel. */
    function one(f, w, mesh, pass, hair, soft) {
      const u = f.u, d = w.d; gl.uniform4fv(u.uBone, w.bones); gl.uniform4fv(u.uAt, w.at); gl.uniform1f(u.uScale, w.scale);
      if (pass !== 'shadow') {
        const k = 1 / d.face.k, h = d.face.at.map((v) => v / 1000), blink = Math.sin(w.now * 0.9 + w.seed * 5) * Math.sin(w.now * 0.37 + w.seed * 3) > 0.93 ? 0 : 1;
        w.head = w.head || new Float32Array([d.face.u, d.face.v, d.face.w].flatMap((a) => [a[0] * k, a[1] * k, a[2] * k, -dot(a, h) * k]));
        gl.uniform4fv(u.uHead, w.head); gl.uniform3fv(u.uDye, w.dye); gl.uniform3f(u.uHair, w.dye[21], w.dye[22], w.dye[23]);
        gl.uniform4f(u.uFace, d.face.man, d.face.age, d.face.stubble, w.seed); gl.uniform4f(u.uEyes, clamp(w.look * 0.5, -0.7, 0.7) + 0.25 * Math.sin(w.now * 0.7 + w.seed), 0.0, blink, d.face.back || 0);
      }
      mesh.draw(); if (!hair) return;
      if (soft) { gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uSoft, 1); } hair.draw(); if (soft) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.uniform1f(u.uSoft, 0); }
    }
    function paint(list, pass, sharp, soft, few) {
      const p = use(prog.folk, pass); gl.uniform1f(p.u.uSoft, 0);
      for (const w of list) { // farther off than 30 m nobody finds them in the wet stones
        if (!w.shown || w.gone >= 1 || (pass === 'mirror' && w.off > 30) || (pass === 'scene' && w.gone > 0)) continue; // who fades comes later, see fade()
        gl.uniform4fv(p.u.uBy, w.light); gl.uniform4fv(p.u.uGlow, w.glow); gl.uniform3fv(p.u.uRest, w.rest); gl.uniform1f(p.u.uGone, w.gone);
        const near = pass === 'scene' && w.off < sharp; gl.uniform1i(p.u.uCount, pass === 'mirror' ? 2 : near ? LIGHTS : few); gl.uniform1i(p.u.uNear, w.off < sharp * 0.7 && near ? 1 : 0); if (near) gl.uniform4fv(p.u.uRod, w.rods); one(p, w, near ? shapes[w.p.is].near : shapes[w.p.is].far, pass, near && w.off < sharp * 0.6 && shapes[w.p.is].locks, soft);
      }
    }
    return LOOK.folk = { // also for the tools
      near: walkers, ready,
      init(ctx) {
        G = ctx.G; gl = ctx.gl; shapes = makeShapes(); maps = null; pictures = pictures || NAMES.map((k) => { const i = new Image(); i.src = 'data:image/webp;base64,' + LOOK.folkHead.pictures[k]; return i; }); walkers.length = 0; clock = -1;
        PEOPLE.forEach((p, i) => walkers.push(person(p, i))); for (const w of walkers) { if (w.p.arm !== undefined) walkers[w.p.arm].mate = w; if (w.lamp) lamps.push(w.lamp); }
        drinkers = DRINK.map(([is, x, z, turn, dye], i) => { const w = person({ is, dye }, i + 40); start(w); w.gait = 0.31; w.at.set([turned(x, z), town.floor, z, turn]); return w; });
        prog = { folk: G.program('people', VS(), FS()), room: G.program('drinkers', VS(), ROOM_FS()), depth: G.program('people depth', VS(), L.DEPTH_FS) }; move(0, 0);
      },
      update: move,
      /* pass: 'shadow', 'mirror' or 'scene'. Culling is off while this is called. */
      draw(pass, frame) {
        const f = frame.focus, eye = frame.camera.eye, vp = frame.camera.viewProj, time = frame.time, low = frame.quality.name === 'low', sharp = low ? 5.5 : 9, few = low ? 2 : LIGHTS - 1; wolfAt[0] = f[0]; wolfAt[2] = f[2];
        const flat = (x, z) => Math.hypot(x - eye[0], z - eye[2]);
        if (pass === 'shadow') { // once a picture, before the first pass
          for (const w of walkers) {
            w.now = time; w.off = flat(w.at[0], w.at[2]); w.shown = seen(vp, w.at[0], w.at[2], 1.9 * Math.max(frame.camera.proj[0], 0.5)); if (w.shown) { light(w, time); w.turnAt = w.at[3]; for (let c = few * 4; c < LIGHTS * 4; c++) if (c % 4 < 3) w.glow[c] *= smooth(sharp, sharp - 2, w.off); if (w.off < sharp * 0.7) rods(w); }
            const ax = f[0] - eye[0], az = f[2] - eye[2], tx = w.at[0] - eye[0], tz = w.at[2] - eye[2], u = clamp((tx * ax + tz * az) / Math.max(ax * ax + az * az, 1e-3), 0, 1), off = Math.hypot(tx - ax * u, tz - az * u);
            w.gone = Math.max(1 - smooth(1.2, 1.7, w.off), (1 - smooth(0.80, 1.15, off)) * (1 - smooth(0.85, 0.97, u))); // whoever stands between the wolf and the eye fades out
          }
          for (const w of drinkers) { w.now = time; const s = w.seed; w.look = 0.42 * Math.sin(time * 0.37 + s) * Math.sin(time * 0.13 + s * 2); w.nod = 0.05 * Math.sin(time * 0.51 + s); w.off = flat(w.at[0], w.at[2]); w.say = w.p.is === 'tale' ? 1 : 0; pose(w, 0, time); w.shown = seen(vp, w.at[0], w.at[2], 1.9); }
          prog.depth.use(); for (const w of walkers) if (Math.hypot(w.at[0] - f[0], w.at[2] - f[2]) < 15 && w.gone < 0.5) one(prog.depth, w, shapes[w.p.is].far, pass);
          return;
        }
        paint(walkers, pass, sharp, frame.quality.samples > 0, few);
        use(prog.room, pass); for (const w of drinkers) if (w.shown) one(prog.room, w, pass === 'scene' && w.off < sharp * 0.86 ? shapes[w.p.is].near : shapes[w.p.is].far, pass);
      },
      /* Whoever stands before the eye, laid over the finished picture as thin as he has become: first only how far off he is, so that nothing of his own back shows through him. */
      fade(frame) {
        const some = walkers.filter((w) => w.shown && w.gone > 0 && w.gone < 1); if (!some.length) return; gl.disable(gl.CULL_FACE);
        for (const w of some) {
          const shape = shapes[w.p.is]; gl.colorMask(false, false, false, false); prog.depth.use(); one(prog.depth, w, shape.near, 'shadow'); gl.colorMask(true, true, true, true);
          const p = use(prog.folk, 'scene'), u = p.u; gl.uniform4fv(u.uBy, w.light); gl.uniform4fv(u.uGlow, w.glow); gl.uniform3fv(u.uRest, w.rest); gl.uniform1f(u.uGone, w.gone - 1); gl.uniform1i(u.uCount, frame.quality.name === 'low' ? 2 : LIGHTS); gl.uniform1i(u.uNear, 1); gl.uniform4fv(u.uRod, w.rods); gl.uniform1f(u.uSoft, 0);
          gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); one(p, w, shape.near, 'scene'); if (shape.locks) { gl.depthMask(false); gl.uniform1f(u.uSoft, 1); shape.locks.draw(); gl.uniform1f(u.uSoft, 0); gl.depthMask(true); } gl.disable(gl.BLEND);
        }
        gl.enable(gl.CULL_FACE);
      },
      /* For tools/people_stage.html: one figure put somewhere, and a list of them drawn with whatever light they were given. */
      stand(q) {
        const like = PEOPLE.find((p) => p.is === q.id) || {}, w = person({ is: q.id, speed: like.speed }, 7); start(w); w.walk = q.walk || 0; w.gait = q.gait || 0; w.look = q.look || 0; w.say = q.say || 0; w.now = q.time || 1;
        for (let i = 0; i < 30; i++) pose(w, 1 / 30, w.now); w.at.set([q.at[0], q.at[1], q.at[2], q.turn || 0]); w.turnAt = w.at[3]; rods(w); return w;
      },
      show(list) { paint(list, 'scene', 50, true); },
      /* For tools/people_shot.js check: who stands too close to whom or to what, and by how much. */
      crowded() {
        const bad = []; walkers.forEach((a, i) => {
          walkers.forEach((b, k) => { if (k <= i || a.p.arm === k || b.p.arm === i) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 0.5) bad.push([a.p.is + i + '/' + b.p.is + k, d]); });
          for (const t of THINGS) { const d = Math.hypot(a.x - center(t[1]) - t[0], a.z - t[1]) - t[2]; if (d < 0.17) bad.push([a.p.is + i + '/thing at ' + t[1], d]); }
          const lat = a.x - center(a.z); if (lat < -2.8 || lat > 2.75) bad.push([a.p.is + i + '/wall', 2.75 - Math.abs(lat)]);
        }); return bad;
      },
    };
  };
})(window);
