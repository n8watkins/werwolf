/* Bodies with a skin, cloth and hair: how their data is unpacked, how bones carry them, and how they are lit and drawn. One way for all of them.
 * What a certain body is made of stands in a file of its own (the wolf: js/wolf_body.js); this one knows nothing about wolves.
 *
 * Spaces. A body is sculpted in metres, standing at the origin: x to its right, y up, forward is -z. On the map there are 40 units to a metre and a place is (x, height, y), so
 * no axis has to be turned round. Bones are told where they are in units on the map. The card gets everything from the body's own middle (`from`), so that nothing trembles far from the map's corner. */
(function (root) {
  const WW = (root.WW = root.WW || {}), UNITS = 40, MOST = 3e7; // MOST: corners in one draw call
  const { hypot, min, max, abs, floor, sqrt, atan2, PI } = Math, clamp = (x, a, b) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  /* What of v lies across the direction u. */
  const across = (v, u) => sub(v, mul(u, dot(v, u)));

  // ---- Turns, as four numbers: x, y, z, w ------------------------------------------------------------
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qrot = (q, v) => { const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]); return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x]; };
  const qaxis = (axis, a) => { const n = norm(axis), s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
  /* The turn that takes y to `dir` and leans z toward `ref`. */
  function basis(dir, ref) {
    const y = norm(dir), z = norm(across(ref, y)), x = cross(y, z), [a, d, g] = x, [b, e, h] = y, [c, f, i] = z, tr = a + e + i;
    if (tr > 0) { const s = sqrt(tr + 1) * 2; return [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; }
    if (a > e && a > i) { const s = sqrt(1 + a - e - i) * 2; return [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; }
    if (e > i) { const s = sqrt(1 + e - a - i) * 2; return [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; }
    const s = sqrt(1 + i - a - e) * 2; return [(c + g) / s, (f + h) / s, s / 4, (d - b) / s];
  }

  // ---- Bones -------------------------------------------------------------------------------------------
  /* d: { joints: { name: [x, y, z] in metres }, bones: [[name, joint it starts at, joint it ends at, which way it leans]] }.
   * A bone may be a little longer or shorter than it was sculpted: `grow` stretches it along itself, and what hangs on its end goes along. `data` and `more` go to the card.
   * melt: null, or how far this body is on its way into another (see MELT): { far: 0 to 1, side: 1 comes, -1 goes, dark: 0 to 1, reach: units, at: where it begins }. */
  class Skeleton {
    constructor(d) {
      if (d.bones.length > 32) throw new Error('the shaders have room for 32 bones'); this.J = d.joints; this.melt = null; this.index = {}; this.from = [0, 0, 0]; this.data = new Float32Array(d.bones.length * 8); this.more = new Float32Array(d.bones.length * 8);
      this.bones = d.bones.map(([name, a, b, ref], i) => { this.index[name] = i; const head = d.joints[a], tail = d.joints[b], way = sub(tail, head), l = len(way); return { name, i, head, tail, ref, length: l, long: l * UNITS, way: norm(way), start: dot(head, norm(way)), q: basis(way, ref), skin: [0, 0, 0, 1], at: [0, 0, 0], grow: 1 }; });
    }
    bone(name) { return this.bones[this.index[name]]; }
    /* Puts a bone at `at` (units, on the map), turned by q from how it was sculpted. */
    turn(name, at, q, grow) {
      const b = this.bone(name), h = b.head, r = qrot(q, h), o = b.i * 8, D = this.data, F = this.from, x = at[0] - F[0] - r[0] * UNITS, y = at[1] - F[1] - r[1] * UNITS, z = at[2] - F[2] - r[2] * UNITS;
      b.skin = q; b.at = at; b.grow = grow || 1; D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = q[3];
      D[o + 4] = (x * q[3] + y * q[2] - z * q[1]) / 2; D[o + 5] = (y * q[3] - x * q[2] + z * q[0]) / 2; D[o + 6] = (z * q[3] + x * q[1] - y * q[0]) / 2; D[o + 7] = -(x * q[0] + y * q[1] + z * q[2]) / 2;
      const M = this.more; M[o] = b.way[0]; M[o + 1] = b.way[1]; M[o + 2] = b.way[2]; M[o + 3] = b.grow - 1; M[o + 4] = b.start * UNITS; M[o + 5] = b.long; return q;
    }
    /* The same by which way it points and which way it leans. */
    set(name, at, dir, ref, grow) { const c = this.bone(name).q; return this.turn(name, at, qmul(basis(dir, ref), [-c[0], -c[1], -c[2], c[3]]), grow); }
    /* Which way a limb at `parent` leans if the skin of its joint shall not be wrung: it swings to `dir` the shortest way, and of the turn about itself that `ref` (the side to which the next joint bends) asks for it takes only `share`; the next joint takes the rest. Turned right round it takes none, so that nothing jumps where one way round becomes the other. */
    lean(parent, name, dir, ref, share) {
      const b = this.bone(name), q = this.bone(parent).skin, was = qrot(q, b.way), d = norm(dir), c = cross(was, d), l = len(c), r = qrot(q, norm(across(b.ref, b.way))), z = l < 1e-6 ? r : qrot(qaxis(c, atan2(l, dot(was, d))), r), x = cross(d, z), a = atan2(dot(ref, x), dot(ref, z)), by = share * (abs(a) < 2 ? a : (Math.sign(a) * 2 * (PI - abs(a))) / (PI - 2));
      return add(mul(z, Math.cos(by)), mul(x, Math.sin(by)));
    }
    /* Where a point of the sculpted body (metres) is now if this bone alone carries it, in units on the map. */
    carry(name, p) { // asked for hundreds of times a picture: it leaves no more behind than its answer
      const b = typeof name === 'string' ? this.bone(name) : this.bones[name], h = b.head, w = b.way, q = b.skin, g = (b.grow - 1) * clamp(dot(p, w) - b.start, 0, b.length), x = p[0] - h[0] + w[0] * g, y = p[1] - h[1] + w[1] * g, z = p[2] - h[2] + w[2] * g;
      const u = 2 * (q[1] * z - q[2] * y), v = 2 * (q[2] * x - q[0] * z), t = 2 * (q[0] * y - q[1] * x); return [b.at[0] + (x + q[3] * u + q[1] * t - q[2] * v) * UNITS, b.at[1] + (y + q[3] * v + q[2] * u - q[0] * t) * UNITS, b.at[2] + (z + q[3] * t + q[0] * v - q[1] * u) * UNITS];
    }
    end(name) { return this.carry(name, this.bone(name).tail); }
  }

  /* The middle joint of a limb of two bones from a to c, bending toward `pole`. */
  function joint(a, c, l1, l2, pole) { const d = sub(c, a), D0 = len(d), D = clamp(D0, abs(l1 - l2) + 0.05, l1 + l2 - 0.01), u = mul(d, 1 / (D0 || 1)), p = norm(across(pole, u)), e = (l1 * l1 - l2 * l2 + D * D) / (2 * D); return add(add(a, mul(u, e)), mul(p, sqrt(max(0, l1 * l1 - e * e)))); }

  // ---- Unpacking, in small pieces -----------------------------------------------------------------------
  /* Long work is written as generators that stop at every `yield`. work() runs them one after another behind the game's back, a few thousandths of a second at a stretch. */
  const jobs = []; let busy = false;
  function work(gen, done, fail) {
    jobs.push({ gen, done, fail }); if (busy) return; busy = true;
    // a page that is slow with its own pictures gives nearly half its time, or he would never be ready there
    let last = performance.now(); const step = () => { const t = performance.now(), mine = WW.hurry ? 60 : clamp(t - last - 10, WW.behind ? 30 : 5, 60); /* somebody waits at the title: then all the time is for him; behind the menu nothing moves but the menu */ while (jobs.length) { const j = jobs[0]; let r; try { do r = j.gen.next(); while (!r.done && performance.now() - t < mine); } catch (e) { jobs.shift(); if (!j.fail) throw e; j.fail(e); continue; } if (!r.done) break; jobs.shift(); if (j.done) j.done(r.value); } last = performance.now(); if (jobs.length) setTimeout(step, 1); else busy = false; }; setTimeout(step, 0);
  }
  /* The same at once, for tests. */
  const atOnce = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };
  const bytes = (s) => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); /* many times as fast, where the browser has it */ const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const LEN = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], FAR = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  /* Undoes deflate (RFC 1951). By hand, because the browser's own way is missing in older ones. */
  function* inflate(a, size) {
    const o = new Uint8Array(size), FAST = 10; let p = 0, at = 0, hold = 0, n = 0;
    const fill = () => { while (n < 25) { hold |= (a[at++] || 0) << n; n += 8; } }, bits = (c) => { if (!c) return 0; fill(); const v = hold & ((1 << c) - 1); hold >>>= c; n -= c; return v; };
    /* A code book: what the next ten bits mean if that is enough to know, and the slow way for longer words. */
    const book = (lens) => {
      const count = new Uint16Array(16), next = new Uint16Array(17), code = new Uint16Array(17), sym = new Uint16Array(lens.length), fast = new Uint16Array(1 << FAST); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) { next[i] = next[i - 1] + count[i - 1]; code[i] = (code[i - 1] + count[i - 1]) << 1; }
      lens.forEach((l, i) => { if (!l) return; sym[next[l]++] = i; let c = code[l]++; if (l > FAST) return; let r = 0; for (let k = 0; k < l; k++) { r = (r << 1) | (c & 1); c >>= 1; } for (; r < 1 << FAST; r += 1 << l) fast[r] = (i << 4) | l; }); return { count, sym, fast };
    };
    const read = (b) => { fill(); const e = b.fast[hold & 1023]; if (e) { hold >>>= e & 15; n -= e & 15; return e >> 4; } let c = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { c |= hold & 1; hold >>>= 1; n--; const k = b.count[l]; if (c - k < first) return b.sym[index + c - first]; index += k; first = (first + k) << 1; c <<= 1; } throw new Error('the packed body is damaged'); };
    for (let last = 0, turn = 0; !last;) {
      last = bits(1); const kind = bits(2); if (kind === 0) { hold >>>= n & 7; n -= n & 7; at -= n >> 3; hold = n = 0; const c = a[at] | (a[at + 1] << 8); at += 4; o.set(a.subarray(at, at + c), p); p += c; at += c; continue; }
      let lit, dist; if (kind === 1) { lit = book(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8))); dist = book(new Array(30).fill(5)); }
      else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, c = new Array(19).fill(0); for (let i = 0; i < nc; i++) c[ORDER[i]] = bits(3); const b = book(c), l = []; while (l.length < nl + nd) { const s = read(b); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; for (let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); r > 0; r--) l.push(v); } } lit = book(l.slice(0, nl)); dist = book(l.slice(nl)); }
      for (let s; (s = read(lit)) !== 256;) { if (s < 256) o[p++] = s; else { s -= 257; let c = LEN[s] + bits(LX[s]); const d = read(dist), back = FAR[d] + bits(d < 2 ? 0 : (d >> 1) - 1); for (; c > 0; c--, p++) o[p] = o[p - back]; } if (!(++turn & 4095)) yield; }
    }
    if (p !== size) throw new Error('the packed body is damaged'); return o;
  }
  /* Numbers as tests/pack_mesh.js packs them. T: their kind, points: of how many points, stride: how many each has. */
  function* numbers(T, s, points, stride) {
    const B = T.BYTES_PER_ELEMENT, n = points * stride, raw = bytes(s); yield; const o = yield* inflate(raw, n * B), a = new T(n); yield;
    for (let c = 0; c < stride; c++) { for (let v = 0, i = c, at = c * points, was = 0; v < points; v++, i += stride, at++) { const z = B === 2 ? o[at] | (o[n + at] << 8) : o[at]; a[i] = was += (z >>> 1) ^ -(z & 1); was = a[i]; } yield; } return a;
  }
  /* A net: places in metres, directions of length one; idx says which corners make a triangle. */
  function* net(m) {
    const o = { n: m.n }; o.pos = Float32Array.from(yield* numbers(Int16Array, m.pos, m.n, 3), (v) => v / 10000); yield; o.nor = Float32Array.from(yield* numbers(Int8Array, m.nor, m.n, 3), (v) => v / 127); yield; for (const k of ['bone', 'wt', 'coat']) o[k] = yield* numbers(Uint8Array, m[k], m.n, 4);
    o.flow = Float32Array.from(yield* numbers(Int8Array, m.flow, m.n, 4), (v) => v / 127); yield; o.uv = m.uv ? yield* numbers(Uint16Array, m.uv, m.n, 2) : null; o.tone = m.tone ? yield* numbers(Uint8Array, m.tone, m.n, 1) : null; o.idx = yield* numbers(Uint16Array, m.idx, m.tri, 3); return o;
  }
  /* Two nets as one. */
  function joined(a, b) { const o = { n: a.n + b.n, uv: null }, both = (x, y) => { const z = new x.constructor(x.length + y.length); z.set(x); z.set(y, x.length); return z; }; for (const k of ['pos', 'nor', 'bone', 'wt', 'coat', 'flow']) o[k] = both(a[k], b[k]); if (o.n > 65535) throw new Error('too many corners for one net'); o.idx = both(a.idx, b.idx.map((i) => i + a.n)); return o; }

  /* How thick a body is round each of a few of its bones, so that its limbs can shade each other: the middle distance of the points on that bone from its line, in units. rods: [bone, from joint, to joint]. */
  function* thick(K, rods, nets) {
    const out = []; for (const [bone, a, b] of rods) { const A = K.J[a], d = sub(K.J[b], A), l2 = dot(d, d), i0 = K.index[bone], far = []; for (const m of nets) for (let i = 0; i < m.n; i += 2) { if (m.bone[i * 4] !== i0) continue; const w = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], A), t = clamp(dot(w, d) / l2, 0, 1); if (t > 0.1 && t < 0.9) far.push(len(sub(w, mul(d, t)))); } far.sort((x, y) => x - y); out.push((far.length ? far[far.length >> 1] : 0.08) * UNITS); yield; } return out;
  }
  /* No more corners than a card can take: a count handed over as copies once hung one. */
  const within = (n, copies) => { if (!(n * copies >= 0 && n * copies <= MOST)) throw new Error('A mesh was to be drawn with ' + n + ' corners x ' + copies + ' copies'); };

  // ---- Shaders ------------------------------------------------------------------------------------------
  /* The first half: bones carry the skin. Three to a point, each with a share; `place` and `turn` take a point and a direction from the sculpted body to where it is now, seen from the body's middle. */
  const SKIN = `
    uniform vec4 uBone[64], uGrow[64]; uniform vec3 uFrom; uniform float uBreath;
    layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
    layout(location=2) in vec4 aBone;  // three bones, and what it is made of
    layout(location=3) in vec4 aWt;    // their shares, and how open the place is
    layout(location=4) in vec4 aCoat; layout(location=5) in vec4 aFlow;
    vec4 qr, qd; ivec3 bn;
    void bones() {
      bn = ivec3(aBone.xyz + .5) * 2; vec4 r0 = uBone[bn.x];
      float b = aWt.y * (dot(r0, uBone[bn.y]) < 0. ? -1. : 1.), c = aWt.z * (dot(r0, uBone[bn.z]) < 0. ? -1. : 1.);
      qr = r0 * aWt.x + uBone[bn.y] * b + uBone[bn.z] * c; qd = uBone[bn.x + 1] * aWt.x + uBone[bn.y + 1] * b + uBone[bn.z + 1] * c;
      float l = length(qr); qr /= l; qd /= l;
    }
    vec3 longer(int i, vec3 p) { vec4 g = uGrow[i], h = uGrow[i + 1]; return g.xyz * (g.w * clamp(dot(p, g.xyz) - h.x, 0., h.y)); }
    vec3 turn(vec3 v) { return v + 2. * cross(qr.xyz, cross(qr.xyz, v) + qr.w * v); }
    vec3 place(vec3 p) { p *= 40.; p += longer(bn.x, p) * aWt.x + longer(bn.y, p) * aWt.y + longer(bn.z, p) * aWt.z; return turn(p) + 2. * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz)); }\n`;
  /* His limbs and body as rounded rods: how open the sky is to P among them, 0 to 1. The rod a point lies on does not count. P is seen from the body's middle. */
  const RODS = `
    uniform vec4 uRod[32]; uniform int uRods;
    float among(vec3 P, vec3 N) {
      float open = 1.;
      for (int i = 0; i < uRods; i++) {
        vec4 A = uRod[i * 2]; vec3 a = A.xyz, ab = uRod[i * 2 + 1].xyz - a, w = P - a, to = ab * clamp(dot(w, ab) / dot(ab, ab), 0., 1.) - w; float r = A.w, d = length(to);
        open *= 1. - smoothstep(r * 1.05, r * 1.7, d) * min(r * r / (d * d + .2), 1.) * clamp(dot(N, to / max(d, .05)) * .8 + .2, 0., 1.) * .85;
      }
      return open;
    }\n`;
  const NOISE = `
    float hash13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }\n`;
  /* One body going over into another that is in the same place and the same posture. Both ask the same clumps in the room round them, so each fills the holes of the other. It begins at uSeam and spreads.
   * uMelt: how far it is, 0 to 1; which of the two this is (1 comes, -1 goes, 0: nobody changes); how dark both are meanwhile; how far it has to go, units. melt() is how far P is from the edge: below 0 there is nothing. Needs NOISE. */
  const MELT = `
    uniform vec4 uMelt; uniform vec3 uSeam;
    float melt(vec3 P) { if (uMelt.y == 0.) return 1.; vec3 q = P - uSeam; float f = min(length(q) / uMelt.w, 1.) * .82 + .18 * (vnoise(q * .17 + 40.) * .72 + vnoise(q * .55 + 90.) * .28); /* more noise than that and pieces of the greater of the two hang free in the air */ return uMelt.y > 0. ? uMelt.x * 1.04 - f : f + .10 - uMelt.x * 1.14; }
    float dim(float edge) { return uMelt.y == 0. ? 1. : (1. - uMelt.z) * smoothstep(0., .13, edge); }\n`;
  /* The light of the game (F_FIG in js/gfx.js) on something that may be wet: the same sky, sun or moon, lamps, rooms, mist and tone, and in addition what each of them mirrors in it.
   * uLook: how strong the rim of light is that whoever moves gets, how far he has faded away because the camera is too near (below 0: how far he is thinned out because he stands before whoever you are; `held` in what a body is made of names the bones that never are, his arms and what is in his hands), how far the net lies inside the body that throws the shadow, how strongly he glows. uHurt: the red of a wound and how much of it.
   * Skin takes light in and gives it back a little further on: gSoak says how far each colour comes round the edge, gBroad which way the form under the pores faces, gVeil how much of the sun his own nose and brow let through. made() sets them; what is not skin leaves them alone. */
  const LIGHT = `
    uniform vec4 uLook, uHurt; uniform vec3 uFrom; vec3 gSoak = vec3(0.), gBroad = vec3(0.); float gVeil = 1.;
    struct Matter { vec3 c; float rough, f0, gloss, ao; };
    float ggx(vec3 N, vec3 V, vec3 L, float rough, float f0) {
      vec3 H = normalize(V + L); float a = rough * rough, a2 = a * a, nh = max(dot(N, H), 0.), nv = max(dot(N, V), 1e-3), nl = max(dot(N, L), 0.), vh = max(dot(V, H), 0.), d = nh * nh * (a2 - 1.) + 1., k = a * .5;
      return a2 / (3.14159 * d * d) * nl / (nl * (1. - k) + k) * nv / (nv * (1. - k) + k) * (f0 + (1. - f0) * pow(1. - vh, 5.)) / (4. * nv);
    }
    vec3 mirrored(vec3 P, vec3 N, vec3 V, Matter m) {
      vec3 L = vec3(0.);
      #if TAPS > 1
        for (int i = 0; i < uLamps; i++) { int j = uPick[i >> 2][i & 3]; vec4 q = uLamp[j]; vec3 d = q.xyz - P; float r = length(d); if (r > q.w || uLampC[j].w != gRoom) continue; d /= max(r, 1.); float k = 1. - r / q.w; vec4 a = uLampD[j]; L += uLampC[j].rgb * (k * k * smoothstep(a.w - .06, a.w + .05, dot(-d, a.xyz)) * 3. * min(ggx(N, V, d, m.rough, m.f0), 2.)); }
      #endif
      return L * m.gloss;
    }
    vec4 seen(vec3 P, vec3 N, vec3 V, float d, Matter m, vec3 glow) {
      vec3 c = mix(m.c, uHurt.rgb, uHurt.a), Q = P + N * uLook.z; float nl = dot(N, uSun.xyz), e = 1. - max(dot(N, V), 0.), o = m.ao * among(P - uFrom, N), edge = e * e; edge *= edge; findRoom(P);
      bool skin = gSoak.r > 0.; vec3 B = skin ? normalize(N + gBroad) : N, turned = skin ? clamp((vec3(dot(B, uSun.xyz), mix(dot(B, uSun.xyz), nl, .5), nl) + gSoak) / (1. + gSoak), 0., 1.) : vec3(max(nl, 0.)); if (skin) nl = max(nl, .02);
      vec3 lamp = lamps(P, B) * mix(.4, 1., o), shine = mirrored(P, N, V, m) * mix(.4, 1., o), rim = uRim.rgb * uLook.x * pow(e, 2.6) * mix(.3, 1., min(m.gloss, 1.)); // dull stuff has less of an edge: cloth is no satin
      if (gRoom > 0.) { vec3 S = uSunC.rgb * (shade(Q, N, nl, 0.) * gVeil); return show(mix(c, pale(c), .2) * (within(P, N) * 1.15 * o + S * turned) + S * min(ggx(N, V, uSun.xyz, m.rough, m.f0), 1.) * m.gloss + c * lamp + shine + glow + rim * .05); }
      vec2 q = open(P, vec2(0.)); vec3 S = uSunC.rgb * (shade(Q, N, nl, q.y) * gVeil), A = mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * q.x * (1.05 + uLand.w * exp(-d / 420.)) * o;
      vec3 l = mix(c, pale(c), .6) * (A + S * turned) +(S * min(ggx(N, V, uSun.xyz, m.rough, m.f0), 1.) + uSky.rgb * q.x * o * (m.f0 + edge * .25) * max(N.y * .5 + .5, 0.)) * m.gloss + c * (lamp + spill(P, N)) + shine + glow + rim * (.10 + .90 * max(N.y, 0.)) * mix(.4, 1., o);
      return show(air(l, P, -V, d));
    }\n`;
  /* Anything solid. The body's own files give `rest`, where a point is before the bones take it, and `made`, what it is made of there (it may throw a dot away). */
  const V_SOLID = (k) => `${SKIN} ${k.vertex || ''}
    #ifdef DEPTH
      uniform mat4 uTo;
      #define uVP uTo
    #endif
    out vec3 vP, vN;${k.held ? ` out float vHeld; float held(float b) { int i = int(b + .5); return ${k.held.map((i) => 'i == ' + i).join(' || ')} ? 1. : 0.; }` : ''}
    void main() { bones(); vec3 n = turn(aNor), p = place(rest()); more(p, n);${k.held ? ' vHeld = dot(aWt.xyz, vec3(held(aBone.x), held(aBone.y), held(aBone.z)));' : ''} vP = uFrom + p; vN = n; gl_Position = uVP * vec4(vP, 1.); }`;
  /* What was moved on the processor: cloth. Places in metres from the body's middle. */
  const V_LOOSE = (k) => `uniform vec3 uFrom; layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aU; ${k.vertex || ''}
    #ifdef DEPTH
      uniform mat4 uTo;
      #define uVP uTo
    #endif
    out vec3 vP, vN;
    void main() { more(); vP = uFrom + aPos * 40.; vN = aNor; gl_Position = uVP * vec4(vP, 1.); }`;
  const F_SOLID = (k) => `
    #ifdef DEPTH
      ${NOISE} ${MELT} in vec3 vP; ${k.cut || 'void cut() {}'} void main() { if (melt(vP) < 0.) discard; cut(); }
    #else
      ${RODS} ${LIGHT} ${NOISE} ${MELT} uniform float uSoft; in vec3 vP, vN;${k.held ? ' in float vHeld;' : ''} out vec4 o; ${k.matter}
      void main() {
        float edge = melt(vP); if (edge < 0. || uLook.y > 0. && uLook.y > ign(gl_FragCoord.xy)) discard;
        vec3 V = uEye.xyz - vP, N = normalize(vN), glow = vec3(0.); float d = length(V), a = 1.; V /= d;${k.held ? ' if (uLook.y < 0. && thinned(N, V, d, -uLook.y, .48) * (1. - vHeld) > ign(gl_FragCoord.xy)) discard;' : ''} Matter m = Matter(vec3(.1), .6, .03, 1., 1.);
        made(N, V, m, glow, a); edge = dim(edge); m.c *= edge; m.gloss *= edge; o = seen(vP, N, V, d, m, glow * edge); o.a = a;
      }
    #endif`;
  /* Hair: strips rooted on the skin, always turned to the viewer about their own length. A short coat lies on the body; long locks leave it a little and then hang by their weight, wave, trail behind the bone they grow on (uLag) and never sink into it.
   * They are lit where their corners are, for many of them lie over the same dots of the picture, so a dot must stay cheap: there only the shadow is looked up. A strip is lit as if it were round, and the locks of one clump lean to the light together, so that the coat breaks into light and dark as wet hair does. */
  const V_HAIR = (k) => `${SKIN} ${RODS} ${k.rest || 'vec3 rest() { return aPos; }'}
    layout(location=6) in vec4 aLook;  // which clump of the picture, tint, how it curls, 1 long
    layout(location=7) in vec2 aK;     // how far along, which side
    layout(location=8) in vec4 aMore;  // of its clump: how it leans to the light, how much it waves, where in the wave; and how pale its point is
    uniform vec4 uLag[32], uLook, uPelt; uniform float uWide, uGrain; // uGrain: 0 near by, 1 so far off that a lock is thinner than a dot: then the locks are more alike, or the coat turns to grain
    out vec3 vP, vDiff, vSun, vGloss, vSheen, vRim; out vec4 vM; out vec2 vT;
    void main() {
      bones(); float t = aK.x, l = aCoat.x * 40. * mix(1., uPelt.x, aLook.w), lift = aCoat.y, r = aCoat.w, far = aLook.w;
      vec3 n = turn(aNor), d = normalize(turn(aFlow.xyz)), s = normalize(cross(n, d) + 1e-5), at = place(rest()) - n * min(.16, l * .15); vec4 lag = uLag[int(aBone.x + .5)];
      float tw = uEye.w * 2.1 + r * 40.;
      vec3 b = mix(vec3(0., -.10, 0.) + lag.xyz * .25, vec3(0., -1.05 + 1.05 * min(lift, 1.), 0.) + lag.xyz + vec3(sin(tw), 0., cos(tw * .8)) * .05, far) + s * aLook.z;
      // bent by weight and wind, but no longer than it is; lying on the body where it would go into it
      float stretch = max(1., length(d + b) * .92), ph = aMore.z * 6.283, am = aMore.y * .33 * far; vec3 off = (d * t + b * t * t) / mix(1., stretch, t);
      off += s * (am * t * (sin(t * 5.5 + ph) - sin(ph))) + n * (am * .8 * t * t * t);
      float low = dot(off, n) * l, over = mix(min(l * .22, .24) + min(l * .15, .16) * r, .28 + .48 * r, far) * t; if (low < over) off += n * (over - low) / l;
      vec3 p = at + off * l, along = normalize(d + b * (2. * t) + s * (am * (sin(t * 5.5 + ph) - sin(ph) + 5.5 * t * cos(t * 5.5 + ph))) + n * (.001 + am * 2.4 * t * t)), V = uEye.xyz - uFrom - p; float D = length(V); V /= D;
      vec3 side = normalize(cross(along, V) + 1e-5); p += side * aK.y * aCoat.z * 40. * uWide * mix(1. - .30 * t, 1. - .55 * t * t, far); vP = uFrom + p; gl_Position = uVP * vec4(vP, 1.);
      // its light: the form of the body under it, so that the coat reads as one
      vec3 N = normalize(n + V * .06 + along * .06 + s * ((aMore.x - .5) * mix(.55, 1.15, far) * (1. - .5 * uGrain)) + side * (aK.y * mix(.25, .55, far) * (1. - uGrain))); float o = among(p, n), e = pow(1. - clamp(dot(n, V), 0., 1.), 2.6); findRoom(vP);
      vec3 H = normalize(uSun.xyz + V); float h = dot(along, H), nl = dot(N, uSun.xyz); h = max(1. - h * h, 0.); h *= h; h *= h; h *= h; h *= h; // the shine of a hair runs across it: the 32nd power of the sine
      vSun = uSunC.rgb * clamp((nl + .10) / 1.10, 0., 1.); vGloss = uSunC.rgb * (h * clamp(nl + .35, 0., 1.) + 2.4 * e * pow(clamp(-dot(V, uSun.xyz), 0., 1.), 2.)) /* and against the light its edge lets the sun through */; vec3 L = lamps(vP, N) * mix(.4, 1., o);
      if (gRoom > 0.) { vDiff = within(vP, N) * .80 * o + L * .85; vSheen = L * .16 + within(vP, n) * .07 * o; vRim = uRim.rgb * uLook.x * e * .05; }
      else { vec2 q = open(vP, vec2(0.)); vec3 A = mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * q.x * (1.05 + uLand.w * exp(-D / 420.)) * o; vDiff = A + L + spill(vP, N); vSheen = L * .20 + uSky.rgb * (.06 + max(N.y, 0.) * .55 + e * .22) * q.x * o; /* wet, it mirrors the sky */ vSun *= mix(.3, 1., q.y); vRim = uRim.rgb * uLook.x * e * (.10 + .90 * max(n.y, 0.)) * mix(.4, 1., o); }
      vM = vec4(t, aLook.y + aMore.w * .9 * smoothstep(.35, .80, t), mix(.38 + .25 * r, r, far), smoothstep(.12, .88, aWt.w) * .82 + .18);
      vT = vec2(aLook.x + (aK.y * .5 + .5) * .125, .004 + t * .490 + (1. - far) * .5); // clear of the other coat's half, or its roots show as specks past the tips
    }`;
  const F_HAIR = (k) => `${k.hair} ${NOISE} ${MELT}
    uniform sampler2D uHair; uniform float uSoft, uGrain; uniform vec4 uLook, uHurt, uPelt; in vec3 vP, vDiff, vSun, vGloss, vSheen, vRim; in vec4 vM; in vec2 vT; out vec4 o;
    void main() {
      float edge = melt(vP); if (edge < 0. || uLook.y > 0. && uLook.y > ign(gl_FragCoord.xy)) discard;
      vec4 h = texture(uHair, vT); float t = vM.x, tint = min(vM.y, 1.), low = step(.5, vT.y), a = clamp((h.r * smoothstep(0., .10, t) - .40) / clamp(fwidth(h.r), .12, .70) + .5, 0., 1.); if (a < (uSoft > .5 ? .1 : .5)) discard;
      vec3 q = (uSM * vec4(vP + uSun.xyz * 2.4, 1.)).xyz; vec2 g = abs(q.xy - .5); float s = max(g.x, g.y) < .49 ? soft(uShadow, q, uMap.z) : 1.;
      // low: the short coat, duller, a ground for the locks; dark only at its very root, or it shows as flecks between the tufts
      vec2 own = mix(h.gb, vec2(.42, .5), uGrain * .75); float deep = mix(vM.z, .5, uGrain * .6), ao = vM.w * mix(mix(mix(.35, .50, tint), .85, low), 1., smoothstep(0., mix(.60, .30, low), t)), wet = own.x * own.x; ao = mix(ao, vM.w * .85, uGrain * .5);
      vec3 c = mix(hair(smoothstep(mix(-.30, -1.2, low), .9, mix(t, .6, uGrain * .5)), vM.y) * uPelt.yzw, uHurt.rgb, uHurt.a) * ((.26 + 1.5 * own.x) * mix(.35 + 1.3 * deep, .55 + .95 * deep, max(tint, low))) * (vDiff + vSun * s) * ao;
      c += (vGloss * s * .16 + vSheen) * mix(vec3(1.), uPelt.yzw, .55) * ((1. - .6 * low) * wet * (.3 + 1.4 * own.y) * smoothstep(.08, .5, t) * ao); c *= dim(edge); c += vRim * mix(vec3(1.), min(uPelt.yzw, 1.), .8) * smoothstep(.2, .9, t) * (.35 + 1.1 * own.x) * mix(ao, 1., .35) * mix(1.1, .6, tint); /* less on the limbs, or his paws glitter */
      vec3 v = vP - uEye.xyz; float d = length(v); findRoom(vP); o = show(gRoom > 0. ? c : air(c, vP, v / d, d)); o.a = a;
    }`;

  // ---- On the card --------------------------------------------------------------------------------------
  /* One for each renderer. shared: what all bodies use. */
  const PLAIN = new Float32Array([1, 1, 1, 1]); // uPelt: how long the long locks are, and what red, green and blue of the coat are taken times
  WW.makeBodies = function (G) {
    const gl = G.gl, soft = () => (samples === null ? (samples = gl.getParameter(gl.SAMPLES)) : samples) > 1; let samples = null;
    /* A net on the card. attribs: [{ loc, size, data, type, unit (0 to 1), each (one for every copy), moves }]. */
    function mesh(attribs, idx) {
      const vao = gl.createVertexArray(), own = []; let count = 0; gl.bindVertexArray(vao);
      for (const a of attribs) { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.data, a.moves ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(a.loc); gl.vertexAttribPointer(a.loc, a.size, a.data instanceof Uint8Array ? gl.UNSIGNED_BYTE : a.data instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.FLOAT, !!a.unit, 0, 0); if (a.each) gl.vertexAttribDivisor(a.loc, 1); else if (!count) count = a.data.length / a.size; }
      if (idx) { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); count = idx.length; } gl.bindVertexArray(null);
      return { update(i, d) { gl.bindBuffer(gl.ARRAY_BUFFER, own[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }, draw(copies) { within(count, copies === undefined ? 1 : copies); if (copies === 0) return; gl.bindVertexArray(vao); if (copies) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, count, copies); else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); G.stats.calls++; G.stats.tris += copies ? (count - 2) * copies : count / 3; } };
    }
    const skin = (m, more) => mesh([{ loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone }, { loc: 3, size: 4, data: m.wt, unit: 1 }, { loc: 4, size: 4, data: m.coat, unit: m.coat instanceof Uint8Array }, { loc: 5, size: 4, data: m.flow }].concat(more || []), m.idx);
    /* A coat: one strip of a few steps, drawn once for each lock. */
    const coat = (c) => { const k = new Float32Array((c.seg + 1) * 4); for (let i = 0; i <= c.seg; i++) k.set([i / c.seg, -1, i / c.seg, 1], i * 4); const each = 1, unit = 1; return mesh([{ loc: 7, size: 2, data: k }, { loc: 0, size: 3, data: c.pos, each }, { loc: 1, size: 3, data: c.nor, each }, { loc: 2, size: 4, data: c.bone, each }, { loc: 3, size: 4, data: c.wt, each, unit }, { loc: 4, size: 4, data: c.shape, each }, { loc: 5, size: 4, data: c.flow, each }, { loc: 6, size: 4, data: c.look, each }, { loc: 8, size: 4, data: c.more, each, unit }]); };
    /* Baked pictures (see picture) as textures, decoded beside the game and then sent to the card strip by strip with a rest after each, for a large one at once would hold everything up. A null stays one. gone(): nobody wants them any more, the promise gives null. */
    async function pictures(list, size, gone) {
      let rests = 0; const D = gl.TEXTURE_2D, STRIP = 256, rest = async () => { const g = G.settle && ++rests % 4 === 0 && G.settle(2); do await new Promise((ok) => setTimeout(ok, 0)); while (g && !g.next().done); }, wait = [], on = []; for (const s of list) { wait.push(s && picture(s, size)); await rest(); if (gone()) return null; } const all = await Promise.all(wait);
      for (const b of all) {
        if (!b) { on.push(null); continue; } if (gone()) return null; const t = texture(b.width, b.height, null); on.push(t);
        for (let y = 0; y < b.height; y += STRIP) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, t); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(D, 0, 0, y, b.width, min(STRIP, b.height - y), gl.RGBA, gl.UNSIGNED_BYTE, b); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); await rest(); if (gone()) return null; }
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, t); gl.generateMipmap(D); b.close(); await rest();
      } return gone() ? null : on;
    }
    /* from: bytes, a picture, or null: its content comes later. */
    function texture(w, h, from, most) {
      const t = gl.createTexture(), D = gl.TEXTURE_2D, all = floor(Math.log2(max(w, h))) + 1; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, t); gl.texStorage2D(D, all, gl.RGBA8, w, h); gl.texParameteri(D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (most) gl.texParameteri(D, gl.TEXTURE_MAX_LEVEL, most);
      if (!from) return t; if (from instanceof Uint8Array) gl.texSubImage2D(D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, from); else gl.texSubImage2D(D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from); gl.generateMipmap(D); return t;
    }
    /* A baked picture, decoded beside the game. size: how large it is wanted. Numbers, not colours: nothing may be corrected in it. */
    const picture = async (src, size) => { const at = src.indexOf(','), o = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }, blob = new Blob([bytes(src.slice(at + 1))], { type: src.slice(5, src.indexOf(';')) }); return createImageBitmap(blob, size ? Object.assign(o, { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' }) : o); };

    /* Programs, for one quality of shadows at a time: all are started, one with each question whether they are ready, and only then waited for. kinds: { name: { loose, vertex, matter, cut, hair, rest, plain } }; plain: throws no shadow of its own.
     * { corner, dot } instead: both halves of its own, with rods, noise and melt() to use. The first half may not name a shadow map: Windows refuses that. */
    function programs(kinds) {
      const sets = {}, begun = (key) => sets[key] || (sets[key] = (() => {
        const def = `#define TAPS ${G.Z.taps}\n`, on = [], todo = [], put = (name, vs, fs, d) => todo.push(() => on.push([name, G.begin(vs, fs, d)]));
        for (const n in kinds) { const k = kinds[n]; if (k.corner) { put(n, G.GLSL.corner + RODS + k.corner, G.GLSL.solid + NOISE + MELT + k.dot, def); continue; } if (k.hair) { put(n, G.GLSL.corner + V_HAIR(k), G.GLSL.solid + F_HAIR(k), def); continue; } const V = (k.loose ? V_LOOSE : V_SOLID)(k), F = F_SOLID(k); put(n, V, G.GLSL.solid + F, def); if (!k.plain) put(n + ' depth', V, F, def + '#define DEPTH\n'); } return { on, todo, done: null };
      })()), key = () => G.made + ' ' + G.Z.taps, ext = () => gl.getExtension('KHR_parallel_shader_compile');
      return {
        /* Are they ready? Asking starts the next one. */
        ready() { const s = begun(key()), e = ext(); if (s.todo.length) { s.todo.shift()(); return false; } return !!s.done || !e || s.on.every(([, p]) => gl.getProgramParameter(p, e.COMPLETION_STATUS_KHR)); },
        /* Those of this quality of shadows. Until they are made, the ones he had before go on. */
        get set() { const s = begun(key()); if (!s.done) { const was = !this.ready() && Object.keys(sets).find((k) => sets[k].done && k.startsWith(G.made + ' ')); if (was) return sets[was].done; for (const f of s.todo.splice(0)) f(); s.done = {}; for (const [n, p] of s.on) s.done[n] = G.finish(p); for (const k in sets) if (sets[k] !== s && !k.startsWith(G.made + ' ')) delete sets[k]; } return s.done; },
      };
    }
    /* What every program of a body is told: its bones, its light. b: { K, rods, lag, breath, rim, fade, hurt, glow }. */
    function tell(p, b, deep) {
      const u = p.u, K = b.K; gl.useProgram(p.p); if (u.uBone) gl.uniform4fv(u.uBone, K.data); if (u.uGrow) gl.uniform4fv(u.uGrow, K.more); gl.uniform3f(u.uFrom, K.from[0], K.from[1], K.from[2]); if (u.uBreath) gl.uniform1f(u.uBreath, b.breath || 0); if (u.uRod) { gl.uniform4fv(u.uRod, b.rods); gl.uniform1i(u.uRods, b.rods.length / 8); }
      if (u.uLook) gl.uniform4f(u.uLook, b.rim || 0, b.fade || 0, deep === undefined ? 1.6 : deep, b.glow || 0); if (u.uPelt) gl.uniform4fv(u.uPelt, b.pelt || PLAIN); if (u.uHurt) gl.uniform4f(u.uHurt, b.hurt[0], b.hurt[1], b.hurt[2], b.hurt[3]); if (u.uLag) gl.uniform4fv(u.uLag, b.lag); if (u.uSoft) gl.uniform1f(u.uSoft, soft() ? 1 : 0);
      const t = K.melt; if (u.uMelt) { gl.uniform4f(u.uMelt, t ? t.far : 0, t ? t.side : 0, t ? t.dark : 0, t ? t.reach : 1); gl.uniform3f(u.uSeam, t ? t.at[0] : 0, t ? t.at[1] : 0, t ? t.at[2] : 0); } return p;
    }
    const bind = (u, unit, t) => { if (!u) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unit); };
    /* The card only finishes a program and takes in a net when something is drawn with them for the first time, and that holds the picture up for a good part of a second. So a body draws itself once behind the title, within a picture that is being made anyway and with all but one pixel of it cut off, and only then counts as ready. */
    const unseen = (draw) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); draw(); gl.disable(gl.SCISSOR_TEST); };
    return { gl, mesh, skin, coat, texture, picture, pictures, programs, tell, bind, soft, unseen, forget() { samples = null; } };
  };

  /* Which bones shade which: fills `to` with the rods where they are now, from the body's middle. */
  function placeRods(K, rods, thickness, to) { rods.forEach(([bone, a, b], i) => { const p = K.carry(bone, K.J[a]), q = K.carry(bone, K.J[b]), F = K.from; to.set([p[0] - F[0], p[1] - F[1], p[2] - F[2], thickness[i], q[0] - F[0], q[1] - F[1], q[2] - F[2], 0], i * 8); }); }
  /* Hair is held back by the wind of its own way and swings after it, late: a spring to each bone. fresh: he has just been put somewhere. */
  class Trail {
    constructor(K) { this.K = K; this.data = new Float32Array(32 * 4); this.v = new Float32Array(32 * 3); this.at = new Float64Array(32 * 3); }
    step(dt, fresh) {
      const h = min(dt, 1 / 30), { data, v, at, K } = this; if (fresh) { data.fill(0); v.fill(0); } else if (h <= 0) return;
      for (const b of K.bones) { const p = K.carry(b.i, b.tail), i = b.i * 3, x = (p[0] - at[i]) / UNITS / dt, y = (p[1] - at[i + 1]) / UNITS / dt, z = (p[2] - at[i + 2]) / UNITS / dt, fast = hypot(x, y, z), k = fresh || fast > 40 ? 0 : -1.15 / max(12, fast); for (let c = 0; c < 3; c++) { if (h > 0 && !fresh) { v[i + c] += (((c ? c === 1 ? y : z : x) * k - data[b.i * 4 + c]) * 190 - v[i + c] * 9) * h; data[b.i * 4 + c] += v[i + c] * h; } at[i + c] = p[c]; } }
    }
  }

  WW.body = { UNITS, MOST, within, Skeleton, Trail, joint, placeRods, thick, net, joined, numbers, work, atOnce, NOISE, v: { add, sub, mul, dot, len, norm, cross, mix, across, clamp, lerp, smooth }, q: { qmul, qrot, qaxis, basis } };
})(typeof window !== 'undefined' ? window : globalThis);
