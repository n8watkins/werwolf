/* Two skeletons. First the pit bear's: BeastPose, from Cold Smoke (js/bearpose.js in that repository), with its
 * import and exports taken off, five poses added and one way to read points off the bones. Lengths are metres;
 * it is a metre at the shoulder at size 1. Its comments are the original's. Second, at the end, the wolf's: WolfRig. */
(function (root) {
const WW = root.WW, TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// How a bear stands, walks and gets up on its hind legs. No graphics in here: bears.js says where the animal is and what it is
// about, this works out the bones, and bear.js puts the body on them.
//
// The spine is five links, each with a pitch of its own measured against the world, so a head can stay level while the back
// heaves. Every way of holding itself (standing, sitting, up on two legs, asleep) is a row of numbers, and the animal is always
// on its way from where it is to the row it wants, on springs: there are no cuts because there is nothing to cut between.
// Paws are put down on the snow and stay there until it is their turn to move. The legs are bent to reach them.
//
// The body faces -z when its yaw is 0, as the riders do. In the tables, f is metres forward and x metres to the right.

const { sin, cos, sqrt, min, max, abs, atan2, exp } = Math;
const len = (x, y, z = 0) => sqrt(x * x + y * y + z * z); // Math.hypot is slow and leaves garbage

// Where the joints are in the body as it is modelled: [x, y, f], on all fours, for a bear of size 1 (1.1 m at the shoulder).
const JOINT = {
  hips: [0, 0.80, -0.52], loin: [0, 0.86, -0.22], chest: [0, 0.84, 0.16], neck: [0, 0.88, 0.50], head: [0, 0.85, 0.82],
  jaw: [0, 0.785, 0.90], ear: [0.112, 0.965, 0.865],
  shoulder: [0.19, 0.74, 0.36], elbow: [0.225, 0.46, 0.225], wrist: [0.215, 0.115, 0.34],
  hip: [0.165, 0.70, -0.50], knee: [0.21, 0.43, -0.365], ankle: [0.195, 0.115, -0.60],
};
const BONES = ['hips', 'loin', 'chest', 'neck', 'head', 'jaw', 'earL', 'earR',
  'armFL', 'foreFL', 'pawFL', 'armFR', 'foreFR', 'pawFR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
const NB = BONES.length;
const TOE = { front: 0.17, hind: 0.21 }; // from the ankle's shadow on the ground to the ball of the foot, which it rolls over

// --- Ways to hold itself -------------------------------------------------------------------------------------------------------
// h height of the hips, p0..p4 pitch of hips, loin, chest, neck and head (up is positive), roll, lat how far it is curled to the right,
// jaw, held: the front paws are carried and not stood on, at hx, hy, hf from the middle of the chest; hindf, hindx and hindp move the
// hind feet forward and apart and turn their soles up; frontf moves the front feet; ear back.
const KEYS = ['h', 'p0', 'p1', 'p2', 'p3', 'p4', 'roll', 'lat', 'jaw', 'held', 'hx', 'hy', 'hf', 'hindf', 'hindx', 'hindp', 'frontf', 'ear'];
const K = Object.fromEntries(KEYS.map((k, i) => [k, i])), NK = KEYS.length;
const row = (o) => Float32Array.from(KEYS, (k) => o[k] ?? ({ h: 0.80, hx: 0.20, hy: -0.46, hf: 0.26 })[k] ?? 0);
const POSES = {
  stand: row({ p3: 0.02, p4: -0.16 }),
  watch: row({ h: 0.81, p2: 0.05, p3: 0.55, p4: -0.02 }),
  walk: row({ h: 0.775, p2: -0.04, p3: 0.10, p4: -0.16 }),
  run: row({ h: 0.73, p2: -0.03, p3: 0.12, p4: -0.02, jaw: 0.12, ear: 0.8 }),
  stalk: row({ h: 0.66, p1: -0.03, p2: -0.10, p3: -0.42, p4: -0.42, ear: 0.2 }),
  eat: row({ h: 0.74, p1: -0.10, p2: -0.34, p3: -0.92, p4: -0.70, jaw: 0.35, frontf: 0.10, ear: 0.6 }),
  climb: row({ h: 0.60, p3: 0.55, p4: 0.35, jaw: 0.10, ear: 0.6 }),
  sniff: row({ h: 0.78, p1: -0.05, p2: -0.22, p3: -1.02, p4: -1.02 }),
  dig: row({ h: 0.80, p1: -0.08, p2: -0.30, p3: -0.90, p4: -0.95, frontf: 0.04 }),
  rear: row({ h: 0.72, p0: 1.16, p1: 1.28, p2: 1.36, p3: 1.02, p4: 0.02, held: 1, hx: 0.25, hy: -0.46, hf: 0.02, hindf: 0.03, hindx: 0.05 }),
  roar: row({ h: 0.74, p0: 1.12, p1: 1.24, p2: 1.32, p3: 0.90, p4: 0.24, jaw: 0.62, held: 1, hx: 0.40, hy: -0.34, hf: 0.34, hindf: 0.03, hindx: 0.07, ear: 1 }),
  bawl: row({ h: 0.76, p2: 0.05, p3: 0.32, p4: 0.16, jaw: 0.60, frontf: 0.05, ear: 1 }), // the same on all fours
  sit: row({ h: 0.27, p0: 0.98, p1: 1.10, p2: 1.10, p3: 0.62, p4: -0.06, held: 1, hx: 0.17, hy: -0.44, hf: 0.00, hindf: 0.74, hindx: 0.13, hindp: 1.0 }),
  sleep: row({ h: 0.31, p0: 0.02, p2: -0.04, p3: -0.36, p4: -0.30, roll: 0.10, lat: 1.0, hindf: 0.42, hindx: 0.03, frontf: 0.02, ear: 0.4 }),
  scratch: row({ h: 0.72, p0: 1.36, p1: 1.46, p2: 1.50, p3: 1.22, p4: 0.42, jaw: 0.14, held: 1, hx: 0.24, hy: -0.36, hf: 0.10, hindf: 0.12, hindx: 0.08 }),
  maul: row({ h: 0.70, p0: 0.80, p1: 0.86, p2: 0.80, p3: 0.42, p4: -0.10, jaw: 0.5, held: 1, hx: 0.22, hy: -0.20, hf: 0.42, hindf: 0.10, hindx: 0.08, ear: 1 }), // coming down with a paw
  tumble: row({ h: 0.30, p0: 1.25, p1: 1.42, p2: 1.55, p3: 1.35, p4: 0.9, jaw: 0.3, held: 1, hx: 0.26, hy: -0.30, hf: 0.30, hindf: 0.66, hindx: 0.10, hindp: 1.2 }),
};
const CURL = [0, 0.30, 0.85, 1.45, 2.05]; // how much of `lat` has built up by each link
const LOOK = [0, 0, 0.10, 0.52, 1];       // the same for turning the head to look

// Which foot comes down when, as a part of the cycle: front left, front right, hind left, hind right. A walk is one foot after the
// other, always three on the ground; a gallop lands the hind pair, throws the body forward over the front pair, and flies.
const WALK = [0.25, 0.75, 0, 0.5], GALLOP = [0.46, 0.60, 0, 0.12];
const HOLD = { walk: 0.66, gallop: 0.27 }; // the part of the cycle a foot is on the ground

const d3 = (a, b) => len(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const LEGS = [0, 1, 2, 3].map((i) => {
  const front = i < 2, s = i & 1 ? 1 : -1, k = ([x, y, f]) => [x * s, y, -f];
  const A = k(front ? JOINT.shoulder : JOINT.hip), B = k(front ? JOINT.elbow : JOINT.knee), C = k(front ? JOINT.wrist : JOINT.ankle);
  return { front, s, A, B, C, l1: d3(A, B), l2: d3(B, C), root: front ? 2 : 0, bone: 8 + i * 3, toe: front ? TOE.front : TOE.hind, high: C[1], basis: new Float64Array(18) };
});

// Rows of the frame (along, side, across) that a limb of two bones spans: along the bone, and the way it is bent.
function limbBasis(ax, ay, az, bx, by, bz, wx, wy, wz, out, o) {
  let dx = bx - ax, dy = by - ay, dz = bz - az, l = 1 / (len(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l;
  let nx = dy * wz - dz * wy, ny = dz * wx - dx * wz, nz = dx * wy - dy * wx; l = 1 / (len(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
  out[o] = dx; out[o + 1] = dy; out[o + 2] = dz; out[o + 3] = nx; out[o + 4] = ny; out[o + 5] = nz;
  out[o + 6] = dy * nz - dz * ny; out[o + 7] = dz * nx - dx * nz; out[o + 8] = dx * ny - dy * nx;
}
for (const L of LEGS) { // which way the joint sticks out of the straight line, as modelled
  const { A, B, C } = L, ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], k = ((B[0] - A[0]) * ux + (B[1] - A[1]) * uy + (B[2] - A[2]) * uz) / (ux * ux + uy * uy + uz * uz);
  const w = [B[0] - A[0] - ux * k, B[1] - A[1] - uy * k, B[2] - A[2] - uz * k];
  limbBasis(...A, ...B, ...w, L.basis, 0); limbBasis(...B, ...C, ...w, L.basis, 9);
}
const bindOf = (name) => { const [x, y, f] = JOINT[name]; return [x, y, -f]; };
const SPINE = ['hips', 'loin', 'chest', 'neck', 'head'].map(bindOf), JAW = bindOf('jaw'), EAR = bindOf('ear'), NOSE = [0, 0.80, -1.22];

// Scratch space, so that nothing is made per frame.
const cur = new Float64Array(9), M = new Float64Array(9), G = { held: 0, hold: 0, T: 0, run: 0, ph: 0, sp: 0, cut: false };

class BeastPose {
  // size: 1 is a big one. head: how large it is for the body, which is most of what makes a cub a cub.
  constructor({ size = 1, head = 1, seed = 0 } = {}) {
    this.size = size; this.headSize = head; this.seed = seed;
    this.m = new Float32Array(NB * 12);         // three rows per bone, from the modelled body to metres from `origin`
    this.origin = new Float64Array(3);
    this.x = Float32Array.from(POSES.stand); this.v = new Float32Array(NK); this.want = POSES.stand; this.mix = new Float32Array(NK);
    this.S = new Float64Array(5 * 9); this.P = new Float64Array(5 * 3); // the spine's rotations and places
    this.feet = LEGS.map(() => ({ x: 0, z: 0, yaw: 0, y: 0, lx: 0, lz: 0, lyaw: 0, s: 1, dur: 0.3, wx: 0, wy: 0, wz: 0, up: 0, down: true, due: false, gy: 0, nx: 0, nz: 0, atx: NaN, atz: NaN }));
    this.mouth = [0, 0, 0]; this.at = [0, 0, 0]; this.slide = [0, 0]; this.fell = [0, 0, 0, 0]; // where the nose is; which feet came down in this step, and how hard
    this.lookYaw = 0; this.lookPitch = 0; this.phase = 0; this.breath = seed * 2.1; this.puff = 0; this.t = seed * 7.7; this.lean = 0; this.fresh = true;
  }
  reset() { this.fresh = true; }
  /* Where a point of the modelled body is now: x to the right, y up, f forward. */
  point(name, x, y, f, out) { const m = this.m, k = BONES.indexOf(name) * 12, O = this.origin; for (let r = 0; r < 3; r++) out[r] = O[r] + m[k + r * 4] * x + m[k + r * 4 + 1] * y - m[k + r * 4 + 2] * f + m[k + r * 4 + 3]; return out; }

  // A: { x, z, yaw, speed, turn (rad/s), pose, freq, look: [yaw from the body, pitch, how much], shake, scrape, rub }. dt in seconds.
  // ground(x, z) is the height of the snow. Never keeps A.
  solve(A, dt, ground) {
    const { size: z0, x, v } = this, cut = this.fresh; this.t += A.still ? 0 : dt; this.fell.fill(0);
    this.want = POSES[A.pose] || POSES.stand;
    // Moving takes over from standing as it gets going, whatever it was told to look like.
    const sp = A.speed / sqrt(z0), run = smooth(2.4, 5.2, sp), going = sat(sp / 0.7) * (1 - this.want[K.held]);
    this.run = run;
    const w = TAU * (A.freq || 0.9) / sqrt(z0);
    for (let i = 0; i < NK; i++) {
      let to = this.want[i];
      if (going > 0 && i !== K.jaw) to = lerp(to, lerp(POSES.walk[i], POSES.run[i], run), i === K.p3 || i === K.p4 ? going * lerp(0.75, 1, run) : going);
      if (cut) { x[i] = to; v[i] = 0; continue; }
      const f = i === K.jaw || i === K.ear ? w * 2.2 : w, e = exp(-f * dt), d = x[i] - to, q = (v[i] + f * d) * dt; // critically damped, exact at any frame rate
      x[i] = to + (d + q) * e; v[i] = (v[i] - f * q) * e;
    }
    const held = sat(x[K.held]), four = 1 - held, yaw = A.yaw, sy = sin(yaw), cy = cos(yaw); // forward is (sy, -cy), right is (cy, sy)

    // The stride: longer and quicker with speed.
    const rate = sp < 0.05 || A.air !== undefined ? 0 : lerp(clamp(0.45 + sp * 0.42, 0.5, 1.5), 1.45 + sp * 0.082, run) / sqrt(z0);
    this.phase = (this.phase + rate * dt) % 1;
    const ph = this.phase, hold = lerp(HOLD.walk, HOLD.gallop, run), T = rate ? 1 / rate : 1;
    const gather = run * cos(TAU * (ph - 0.94)), rock = run * cos(TAU * (ph - 0.18)), hop = run * cos(TAU * (ph - 0.90)); // back arched with the hind feet swinging under it; nose up; off the ground
    this.gather = gather;

    // The ground under the hips and the chest gives the slope the body lies along.
    const hx0 = A.x - sy * 0.5 * z0, hz0 = A.z + cy * 0.5 * z0, gh = ground(hx0, hz0), gc = ground(A.x + sy * 0.3 * z0, A.z - cy * 0.3 * z0);
    const slope = atan2(gc - gh, 0.8 * z0), side = ground(A.x + cy * 0.3 * z0, A.z + sy * 0.3 * z0) - ground(A.x - cy * 0.3 * z0, A.z - sy * 0.3 * z0);
    if (cut) { this.lie = slope; this.tilt = 0; this.lean = 0; this.lookYaw = 0; this.lookPitch = 0; }
    const ease = 1 - exp(-10 * dt); this.lie += (slope - this.lie) * ease;
    this.tilt += (atan2(side, 0.6 * z0) * 0.55 - this.tilt) * ease;
    this.lean += (clamp(A.turn || 0, -2, 2) * sat(sp / 6) * 0.10 - this.lean) * ease;
    this.breath += A.still ? 0 : dt * TAU * lerp(0.28, 1.5, this.puff) * (A.pose === 'sleep' ? 0.6 : 1); this.puff = max(0, this.puff - dt * 0.07); if (sp > 6) this.puff = min(1, this.puff + dt * 0.25);
    const air = sin(this.breath), step2 = going * (1 - run) * sin(TAU * 2 * ph), sway = going * (1 - run) * sin(TAU * (ph + 0.1));

    const O = this.origin, oy = gh; O[0] = A.x; O[1] = oy; O[2] = A.z;
    const L = A.look, lw = L ? L[2] : 0, le = 1 - exp(-(5 + 3 * lw) * dt);
    this.lookYaw += ((L ? clamp(L[0], -1.45, 1.45) * lw : 0) - this.lookYaw) * (cut ? 1 : le); this.lookPitch += ((L ? clamp(L[1], -0.7, 0.6) * lw : 0) - this.lookPitch) * (cut ? 1 : le);

    // --- the spine, from the hips forward
    const { S, P } = this, rub = A.rub || 0, rs = sin(this.t * 5.2) * rub, shake = A.shake ? sin(this.t * 41) * 0.07 * A.shake : 0;
    const drop = four * max(0, x[K.h] - 0.5), flat = four * sat((x[K.h] - 0.25) / 0.2);
    for (let i = 0; i < 5; i++) {
      const o = i * 9, neck = i > 2;
      let pit = x[K.p0 + i] + this.lie * four * (neck ? (i === 4 ? 0.35 : 0.65) : 1);
      pit += neck ? gather * (i === 3 ? 0.10 : 0.03) + rock * 0.03 : rock * 0.085 + gather * (0.24 - 0.23 * i);
      pit += neck ? step2 * (i === 3 ? 0.035 : 0.02) + air * (0.010 + 0.02 * this.puff) : air * 0.006 * i;
      if (i === 4) pit += this.lookPitch - (L ? L[2] : 0) * 0.35 * x[K.p4] * four; else if (i === 3) pit += this.lookPitch * 0.3;
      if (i === 4) pit += rs * 0.10;
      const rol = (x[K.roll] + this.tilt * flat + this.lean) * (neck ? 0.45 : 1) + sway * (i === 0 ? 0.045 : i === 2 ? -0.045 : 0) + rs * 0.05 + shake * (i === 4 ? 1.4 : 0.3);
      const ya = yaw + x[K.lat] * CURL[i] + (A.turn || 0) * 0.10 * four * CURL[i] + this.lookYaw * LOOK[i] + sway * (i === 0 ? -0.05 : i === 2 ? 0.04 : 0) + shake * (i === 4 ? 1 : 0.2);
      const ca = cos(ya), sa = sin(ya), cp = cos(pit), sip = sin(pit), cr = cos(rol), sr = sin(rol);
      // Columns: right, up, back.  yaw * pitch * roll (roll is to the right).
      const rx = ca, rz = sa, ux = -sa * sip, uy = cp, uz = ca * sip;
      S[o] = rx * cr - ux * sr; S[o + 3] = -uy * sr; S[o + 6] = rz * cr - uz * sr;
      S[o + 1] = ux * cr + rx * sr; S[o + 4] = uy * cr; S[o + 7] = uz * cr + rz * sr;
      S[o + 2] = -sa * cp; S[o + 5] = -sip; S[o + 8] = ca * cp;
    }
    const lift = (step2 * 0.012 + hop * 0.055 + air * 0.004 + abs(sin(this.t * 2.6)) * 0.10 * rub - 0.02 * drop) * z0;
    P[0] = -sy * 0.52 * z0 + cy * rs * 0.06; P[1] = x[K.h] * z0 + lift; P[2] = cy * 0.52 * z0 + sy * rs * 0.06;
    for (let i = 1; i < 5; i++) {
      const o = (i - 1) * 9, a = SPINE[i - 1], b = SPINE[i], dy = (b[1] - a[1]) * z0, dz = (b[2] - a[2]) * z0;
      P[i * 3] = P[i * 3 - 3] + S[o + 1] * dy + S[o + 2] * dz; P[i * 3 + 1] = P[i * 3 - 2] + S[o + 4] * dy + S[o + 5] * dz; P[i * 3 + 2] = P[i * 3 - 1] + S[o + 7] * dy + S[o + 8] * dz;
    }
    // A curled or lowered body must not sink its chin into the hill.
    const hp = P[13], floor = ground(O[0] + P[12], O[2] + P[14]) - oy + 0.17 * z0; if (hp < floor) { P[13] = floor; P[10] = max(P[10], lerp(P[10], floor + 0.05, 0.5)); }
    for (let i = 0; i < 5; i++) this.put(i, S, i * 9, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], SPINE[i], 1, i === 4 ? z0 * this.headSize : z0);
    this.face(x, z0 * this.headSize);

    // --- the legs
    G.held = held; G.hold = hold; G.T = T; G.run = run; G.ph = ph; G.sp = sp; G.cut = cut || this.rehome; this.rehome = false;
    for (let i = 0; i < 4; i++) this.leg(i, A, dt, ground, G);
    this.fresh = false;
  }

  // Jaw, ears, and where the breath comes out.
  face(x, s) {
    const { at, mouth: n, origin: O } = this, back = x[K.ear], flick = max(0, sin(this.t * 0.9 + this.seed) - 0.965) * 14 * sin(this.t * 30);
    this.hinge(-max(0, x[K.jaw]), 0, 0); this.onHead(JAW, 1, s); this.put(5, M, 0, at[0], at[1], at[2], JAW, 1, s);
    for (let e = 0; e < 2; e++) {
      const k = e ? 1 : -1;
      this.hinge(back * 0.55, k * -0.25 * back, k * (0.35 * back + (e ? flick : -flick) * 0.4)); this.onHead(EAR, k, s); this.put(6 + e, M, 0, at[0], at[1], at[2], EAR, k, s);
    }
    this.onHead(NOSE, 1, s); n[0] = O[0] + at[0]; n[1] = O[1] + at[1]; n[2] = O[2] + at[2];
  }
  // Where a modelled point of the head is now. k mirrors it.
  onHead(b, k, s) {
    const { S, P, at } = this, H = SPINE[4], x = (b[0] * k - H[0]) * s, y = (b[1] - H[1]) * s, z = (b[2] - H[2]) * s;
    for (let r = 0; r < 3; r++) at[r] = P[12 + r] + S[36 + r * 3] * x + S[37 + r * 3] * y + S[38 + r * 3] * z;
  }
  // The head's own turn followed by one about x, z and y.
  hinge(a, b, c) {
    const { S } = this, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
    for (let k = 0; k < 9; k += 3) {
      const u = S[36 + k], v = S[37 + k], w = S[38 + k];
      M[k] = u * cb * cc + v * (ca * sb * cc + sa * sc) + w * (sa * sb * cc - ca * sc); M[k + 1] = -u * sb + v * ca * cb + w * sa * cb; M[k + 2] = u * cb * sc + v * (ca * sb * sc - sa * cc) + w * (sa * sb * sc + ca * cc);
    }
  }

  // One bone's rows: turned by R, scaled by s, with the modelled joint b (mirrored by k) landing on (px, py, pz).
  put(bone, R, o, px, py, pz, b, side, s) {
    const { m } = this, k = bone * 12;
    for (let r = 0; r < 3; r++) {
      const a = R[o + r * 3] * s, c = R[o + r * 3 + 1] * s, d = R[o + r * 3 + 2] * s, p = r === 0 ? px : r === 1 ? py : pz;
      m[k + r * 4] = a; m[k + r * 4 + 1] = c; m[k + r * 4 + 2] = d; m[k + r * 4 + 3] = p - a * b[0] * side - c * b[1] - d * b[2];
    }
  }

  leg(i, A, dt, ground, g) {
    const L = LEGS[i], F = this.feet[i], { x, S, P, size: s, origin: O } = this, { front } = L, yaw = A.yaw + (front ? x[K.lat] * 0.75 : x[K.lat] * 0.1), sy = sin(yaw), cy = cos(yaw);
    const ro = L.root * 9, rp = L.root * 3, B = SPINE[L.root];
    // The top of the leg rides on the body; a shoulder blade slides as the leg goes to and fro.
    const reach = front ? this.slide[i] : 0, lx = L.A[0] * s, ly = (L.A[1] - B[1] + reach * 0.35) * s, lz = (L.A[2] - B[2]) * s;
    const ax = P[rp] + S[ro] * lx + S[ro + 1] * ly + S[ro + 2] * lz, ay = P[rp + 1] + S[ro + 3] * lx + S[ro + 4] * ly + S[ro + 5] * lz, az = P[rp + 2] + S[ro + 6] * lx + S[ro + 7] * ly + S[ro + 8] * lz;

    // Where this foot would like to be: under its joint as the body stands now.
    const f = ((front ? x[K.frontf] : x[K.hindf]) + (A.scrape && front && (this.t * 1.1 + (i & 1) * 0.5) % 1 < 0.5 ? 0.20 * A.scrape : 0)) * s, apart = front ? 0 : x[K.hindx] * L.s * s;
    const homeX = O[0] + ax + sy * (f + (L.A[2] - L.C[2]) * s) + cy * (apart + (L.C[0] - L.A[0]) * s), homeZ = O[2] + az - cy * (f + (L.A[2] - L.C[2]) * s) + sy * (apart + (L.C[0] - L.A[0]) * s);
    const carried = front ? g.held : 0, toeIn = front ? -0.10 * L.s : 0.10 * L.s, vx = sy * A.speed, vz = -cy * A.speed;
    if (g.cut) { F.x = homeX; F.z = homeZ; F.yaw = yaw + toeIn; F.s = 1; F.down = true; }

    // On the ground it stays where it was put. It is picked up when the gait says so, or, standing about, when it has been left behind.
    const at = (g.ph - lerp(WALK[i], GALLOP[i], g.run) + 1) % 1, moving = g.sp > 0.25;
    if (F.down) {
      const ex = F.x - homeX, ez = F.z - homeZ, err = len(ex, ez) / s, turned = abs(((F.yaw - toeIn - yaw + Math.PI * 3) % TAU) - Math.PI);
      let go = moving ? at > g.hold : false;
      if (!go && (err > (moving ? 0.55 : 0.13) || turned > (moving ? 0.9 : 0.35)) && carried < 0.5) go = moving || !this.busy(i);
      if (go || carried > 0.5) { F.down = false; F.s = 0; F.lx = F.x; F.lz = F.z; F.lyaw = F.yaw; F.dur = moving ? max(0.06, (1 - max(at, g.hold)) * g.T) : 0.34 * sqrt(s); F.high = moving ? lerp(0.10, 0.20, g.run) : clamp(err * 0.4, 0.05, 0.12); }
    }
    let tuck = 0;
    if (A.air !== undefined) { // A.air: 0 just off the ground, 1 about to land
      const k = (front ? 0.40 - 0.16 * A.air : -0.52 + 0.74 * A.air) * s;
      F.x = F.lx = homeX + sy * k; F.z = F.lz = homeZ - cy * k; F.yaw = F.lyaw = yaw; F.down = false; F.s = 0.5; F.dur = 0.14; F.high = front ? 0.26 : 0.20; tuck = 1;
    } else if (!F.down) {
      if (carried < 0.5 || F.s < 1) F.s = min(1, F.s + dt / F.dur);
      // Aim for the middle of the stretch it will stand through.
      const k = moving ? g.hold * g.T * 0.5 : 0, e = smooth(0, 1, F.s), tx = homeX + vx * k, tz = homeZ + vz * k;
      F.x = lerp(F.lx, tx, e); F.z = lerp(F.lz, tz, e);
      F.yaw = F.lyaw + (((yaw + toeIn - F.lyaw + Math.PI * 3) % TAU) - Math.PI) * e;
      tuck = sin(Math.PI * F.s);
      if (F.s >= 1 && carried < 0.5) { F.down = true; this.fell[i] = 0.25 + 0.75 * g.run; }
    }

    // The paw: flat on the snow, rolling over its toes as the leg trails, toes hanging as it swings.
    if (F.atx !== F.x || F.atz !== F.z) { // a foot that stays put stands on the same snow
      const e = 0.12; F.atx = F.x; F.atz = F.z; F.gy = ground(F.x, F.z);
      F.nx = (ground(F.x - e, F.z) - ground(F.x + e, F.z)) / (2 * e); F.nz = (ground(F.x, F.z - e) - ground(F.x, F.z + e)) / (2 * e);
    }
    const gy = F.gy - O[1], { nx, nz } = F;
    let fwx = sin(F.yaw), fwz = -cos(F.yaw), fwy = -(nx * fwx + nz * fwz) , l = 1 / len(fwx, fwy, fwz); // along the ground
    fwx *= l; fwy *= l; fwz *= l; l = 1 / len(nx, 1, nz); let ux = nx * l, uy = l, uz = nz * l;
    const high = L.high * s, toe = L.toe * s, sink = 0.035 * s, up = F.down ? 0 : tuck * (F.high || 0.1) * s;
    let bx = F.x - O[0], by = gy - sink + up, bz = F.z - O[2], q = F.down ? 0 : tuck * (front ? 0.95 : 0.7) * (F.s < 0.6 ? 1 : 0.5), wx = 0, wy = 0, wz = 0, most = (L.l1 + L.l2) * s * 0.985;
    q -= front ? 0 : x[K.hindp];
    for (let n = 0; ; n++) { // heel up until the leg can reach
      const c = cos(q), si = sin(q), px = fwx * c - ux * si, py = fwy * c - uy * si, pz = fwz * c - uz * si, vx2 = ux * c + fwx * si, vy2 = uy * c + fwy * si, vz2 = uz * c + fwz * si;
      wx = bx + (q > 0 ? (fwx - px) * toe : 0) + vx2 * high; wy = by + (q > 0 ? (fwy - py) * toe : 0) + vy2 * high; wz = bz + (q > 0 ? (fwz - pz) * toe : 0) + vz2 * high;
      if (n >= 5 || !F.down || q > 1.1 || len(wx - ax, wy - ay, wz - az) < most) { fwx = px; fwy = py; fwz = pz; ux = vx2; uy = vy2; uz = vz2; break; }
      q += 0.22;
    }

    // Carried in front of the chest instead, when it is up on its hind legs.
    if (carried > 0.001) {
      const wob = sin(this.t * 2.3 + i * 2.6 + this.seed) * 0.03, cx = x[K.hx] * L.s * s, cyy = (x[K.hy] + wob) * s, cz = -(x[K.hf] + wob) * s;
      const tx = P[6] + S[18] * cx + S[19] * cyy + S[20] * cz, ty = P[7] + S[21] * cx + S[22] * cyy + S[23] * cz, tz = P[8] + S[24] * cx + S[25] * cyy + S[26] * cz, k = smooth(0.05, 0.75, carried);
      wx = lerp(wx, tx, k); wy = lerp(wy, ty, k); wz = lerp(wz, tz, k);
      // It hangs from the wrist: palm toward the ground in front, claws down.
      fwx = lerp(fwx, sy * 0.75, k); fwy = lerp(fwy, -0.62, k); fwz = lerp(fwz, -cy * 0.75, k); ux = lerp(ux, sy * 0.62, k); uy = lerp(uy, 0.75, k); uz = lerp(uz, -cy * 0.62, k);
    }

    // Two bones from the joint to the wrist. Elbows point back, knees forward, both as the body lies.
    let dx = wx - ax, dy = wy - ay, dz = wz - az, D = len(dx, dy, dz) || 1e-6; const l1 = L.l1 * s, l2 = L.l2 * s;
    if (D > most) { const k = most / D; wx = ax + dx * k; wy = ay + dy * k; wz = az + dz * k; dx *= k; dy *= k; dz *= k; D = most; }
    dx /= D; dy /= D; dz /= D;
    const bk = front ? 1 : -1, out = (front ? 0.22 + 0.45 * carried : 0.25 + 0.8 * x[K.hindx] ) * L.s, dn = front ? -0.15 : 0.15 + 0.5 * x[K.lat];
    let jx = S[ro + 2] * bk + S[ro] * out + S[ro + 1] * dn, jy = S[ro + 5] * bk + S[ro + 3] * out + S[ro + 4] * dn, jz = S[ro + 8] * bk + S[ro + 6] * out + S[ro + 7] * dn;
    const dt2 = jx * dx + jy * dy + jz * dz; jx -= dx * dt2; jy -= dy * dt2; jz -= dz * dt2; const jl = 1 / (len(jx, jy, jz) || 1); jx *= jl; jy *= jl; jz *= jl;
    const a = clamp((l1 * l1 - l2 * l2 + D * D) / (2 * D), -l1, l1), h = sqrt(max(0, l1 * l1 - a * a)), kx = ax + dx * a + jx * h, ky = ay + dy * a + jy * h, kz = az + dz * a + jz * h;
    this.bone(L.bone, L.basis, 0, ax, ay, az, kx, ky, kz, jx, jy, jz, L.A, s); this.bone(L.bone + 1, L.basis, 9, kx, ky, kz, wx, wy, wz, jx, jy, jz, L.B, s);
    // The paw's own frame, squared up.
    l = 1 / (len(fwx, fwy, fwz) || 1); fwx *= l; fwy *= l; fwz *= l; const un = ux * fwx + uy * fwy + uz * fwz; ux -= fwx * un; uy -= fwy * un; uz -= fwz * un; l = 1 / (len(ux, uy, uz) || 1); ux *= l; uy *= l; uz *= l;
    M[0] = fwy * uz - fwz * uy; M[3] = fwz * ux - fwx * uz; M[6] = fwx * uy - fwy * ux; M[1] = ux; M[4] = uy; M[7] = uz; M[2] = -fwx; M[5] = -fwy; M[8] = -fwz;
    this.put(L.bone + 2, M, 0, wx, wy, wz, L.C, 1, s);
    F.wx = O[0] + wx; F.wy = O[1] + wy; F.wz = O[2] + wz; F.up = up;
    if (front) this.slide[i] = clamp(((wx - ax) * sy - (wz - az) * cy) / s, -0.3, 0.3) * -0.3 * (1 - carried);
  }
  // Standing about, it lifts one foot at a time.
  busy(i) { for (let k = 0; k < 4; k++) if (k !== i && !this.feet[k].down && (k < 2) === (i < 2)) return true; return false; }

  bone(b, basis, o, ax, ay, az, bx, by, bz, wx, wy, wz, joint, s) {
    limbBasis(ax, ay, az, bx, by, bz, wx, wy, wz, cur, 0);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r * 3 + c] = cur[r] * basis[o + c] + cur[3 + r] * basis[o + 3 + c] + cur[6 + r] * basis[o + 6 + c];
    this.put(b, M, 0, ax, ay, az, joint, 1, s);
  }
}

WW.BeastPose = BeastPose; WW.BEAST = { JOINT, TOE };
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* ---- The werewolf ------------------------------------------------------------------------------------------------------------
 * One body that stands on its hind legs, runs on all fours, and is always on its way between the two. Units of the town (40 a metre).
 * Every way of holding itself is a row of numbers, and it follows them on springs. A paw that is down stays where it was put,
 * in the world, until it is its turn to move; the legs are bent to reach it. The stride is measured in distance and not in time,
 * so a paw carries the body exactly as far as the body goes. figures.js puts the fur on. */
(function (root) {
  const WW = root.WW, { sin, cos, asin, sqrt, abs, min, max, atan2, exp, PI, floor } = Math, TAU = PI * 2;
  const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), clamp = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }, wrap = (a) => a - TAU * Math.round(a / TAU);

  // A frame is 12 numbers: where it is, its right, its up and its forward, each as (x, height, y).
  const frame = () => new Float64Array(12);
  /* o faces as p does, then turned right by yaw, nose up by pit, leaning right by rol. */
  function orient(o, p, yaw, pit, rol) {
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pit), sp = sin(pit), cr = cos(rol), sr = sin(rol);
    for (let i = 0; i < 3; i++) { const R = p[3 + i], U = p[6 + i], F = p[9 + i], F1 = F * cy + R * sy, R1 = R * cy - F * sy, U2 = U * cp - F1 * sp; o[9 + i] = F1 * cp + U * sp; o[6 + i] = U2 * cr + R1 * sr; o[3 + i] = R1 * cr - U2 * sr; }
  }
  function pt(p, r, u, f, o, k) { for (let i = 0; i < 3; i++) o[k + i] = p[i] + p[3 + i] * r + p[6 + i] * u + p[9 + i] * f; }
  function ground(o, x, h, y, a) { o[0] = x; o[1] = h; o[2] = y; o[3] = -sin(a); o[4] = 0; o[5] = cos(a); o[6] = 0; o[7] = 1; o[8] = 0; o[9] = cos(a); o[10] = 0; o[11] = sin(a); }
  /* Bends a limb of two bones from o[a] toward o[c]; the joint o[b] goes the way of the pole. If it is too far, o[c] is pulled in. */
  function ik(o, a, b, c, l1, l2, px, ph, py) {
    let dx = o[c] - o[a], dh = o[c + 1] - o[a + 1], dy = o[c + 2] - o[a + 2], D = sqrt(dx * dx + dh * dh + dy * dy) || 1e-6; const m = (l1 + l2) * 0.996, far = max(0, D - m); dx /= D; dh /= D; dy /= D;
    if (far > 0) { D = m; o[c] = o[a] + dx * D; o[c + 1] = o[a + 1] + dh * D; o[c + 2] = o[a + 2] + dy * D; } const lo = abs(l1 - l2) + 2; if (D < lo) { D = lo; o[c] = o[a] + dx * D; o[c + 1] = o[a + 1] + dh * D; o[c + 2] = o[a + 2] + dy * D; }
    const q = px * dx + ph * dh + py * dy; px -= dx * q; ph -= dh * q; py -= dy * q; const l = 1 / (sqrt(px * px + ph * ph + py * py) || 1e-6), e = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = sqrt(max(0, l1 * l1 - e * e)) * l;
    o[b] = o[a] + dx * e + px * h; o[b + 1] = o[a + 1] + dh * e + ph * h; o[b + 2] = o[a + 2] + dy * e + py * h; return far;
  }
  /* Numbers along time: [[t, a, b, c], ...]. Column j at t, eased between. */
  function along(K, t, j) { if (t <= K[0][0]) return K[0][j]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], u = (t - a[0]) / (b[0] - a[0]); return a[j] + (b[j] - a[j]) * u * u * (3 - 2 * u); } return K[K.length - 1][j]; }

  const BONE = { spine: 13, chest: 19, neck: 5, thigh: 17, shin: 18, foot: 14, arm: 17.5, fore: 18.2, paw: 6.5 };
  /* hip: its height. hx: how far ahead of the middle. p0..p3: how steep hips, chest, neck and head are (0 is level, up is more). jaw, ear (back).
   * kn, el: knees and elbows outward. hr hu hf: a hand from its shoulder (out, up, ahead) when it carries nothing; fr fu ff: a foot from its hip in the air. roll: lying over. */
  const KEYS = ['hip', 'hx', 'p0', 'p1', 'p2', 'p3', 'jaw', 'ear', 'kn', 'el', 'hr', 'hu', 'hf', 'fr', 'fu', 'ff', 'roll'], K = Object.fromEntries(KEYS.map((k, i) => [k, i])), NK = KEYS.length;
  const REST = { kn: 0.18, el: 0.5, hr: 4, hu: -36, hf: 8, fr: 1, fu: -30, ff: 4 }, row = (o) => Float32Array.from(KEYS, (k) => o[k] ?? REST[k] ?? 0);
  const ROWS = {
    up: row({ hip: 36.5, hx: -7, p0: 1.26, p1: 0.86, p2: 0.42, p3: -0.14, kn: 0.3 }),
    upRun: row({ hip: 34, hx: -11, p0: 1.02, p1: 0.64, p2: 0.22, p3: -0.10, kn: 0.25, ear: 0.3, hr: 5, hu: -30, hf: 8 }),
    low: row({ hip: 30.5, hx: -14, p0: 0.42, p1: 0.25, p2: 0.70, p3: -0.14, kn: 0.32, el: 0.8 }), // whoever plays him sees him from behind and above: his ears must stand clear of the hump
    lowRun: row({ hip: 28, hx: -14, p0: 0.33, p1: 0.17, p2: 0.46, p3: -0.08, jaw: 0.16, ear: 0.6, kn: 0.25, el: 0.6 }),
    sneak: row({ hip: 24, hx: -13, p0: 0.72, p1: 0.32, p2: 0.06, p3: -0.14, kn: 0.6, hr: 6, hu: -22, hf: 16 }),
    gather: row({ hip: 17, hx: -13, p0: 0.26, p1: 0.16, p2: 0.10, p3: 0.06, ear: 0.7, kn: 0.95, el: 0.9 }),
    coil: row({ hip: 12.5, hx: -26, p0: 0.26, p1: 0.13, p2: 0.12, p3: 0.06, ear: 1, kn: 0.42, el: 0.8 }), // before a leap: haunches loaded, chest low, eyes ahead
    sit: row({ hip: 17, hx: -17, p0: 0.52, p1: 0.40, p2: 0.42, p3: -0.04, jaw: 0.2, ear: 0.6, kn: 0.85, el: 0.8 }), // the last of a stop: still on his haunches, already coming up
    brace: row({ hip: 7, hx: -26, p0: 0.42, p1: 0.14, p2: -0.16, p3: -0.08, jaw: 0.34, ear: 1, kn: 0.9, el: 0.35 }), // stopping hard: his weight thrown back, the hind end low and sliding, the arms stiff out in front, the head down between the shoulders
    slide: row({ hip: 19, hx: -16, p0: 0.32, p1: 0.10, p2: -0.08, p3: -0.06, jaw: 0.32, ear: 1, kn: 0.85, el: 0.95 }), // round a corner on paws that find no hold: low and wide
    rise: row({ hip: 36, hx: -16, p0: 0.80, p1: 0.84, p2: 0.55, p3: 0.36, ear: 0.9, kn: 0.05, hr: 1, hu: 22, hf: 32, fr: 0, fu: -37, ff: -27 }),
    top: row({ hip: 36, hx: -12, p0: 0.55, p1: 0, p2: -0.06, p3: -0.06, ear: 0.6, kn: 0.5, hr: 1, hu: -15, hf: 15, fr: 2, fu: -13, ff: 10 }),
    fall: row({ hip: 37, hx: -14, p0: -0.06, p1: -0.34, p2: 0.04, p3: 0, ear: 0.5, hr: 3, hu: -31, hf: 22, fr: 1, fu: -25, ff: 5 }),
    hop: row({ hip: 36, hx: -12, p0: 0.78, p1: 0.50, p2: 0.16, p3: -0.06, hr: 7, hu: -16, hf: 20, fr: 1, fu: -26, ff: -3 }),
    pounce: row({ hip: 35, hx: -16, p0: 0.28, p1: 0.16, p2: 0.14, p3: 0.08, jaw: 0.75, ear: 1, kn: 0.1, hr: 13, hu: 5, hf: 35, fr: 2, fu: -20, ff: -36 }),
    dodge: row({ hip: 23, hx: -14, p0: 0.32, p1: 0.12, p2: 0.02, p3: -0.04, ear: 1, kn: 0.9, el: 1, hr: 9, hu: -21, hf: 9, fr: 7, fu: -18, ff: 5 }),
    wall: row({ hip: 31, hx: 1, p0: 1.42, p1: 1.50, p2: 1.30, p3: 1.05, ear: 0.4, kn: 1.5, el: 1.3 }),
    hang: row({ hip: -2, hx: 4, p0: 1.44, p1: 1.57, p2: 1.32, p3: 1.10, ear: 0.4, kn: 0.7, el: 1, fr: 1, fu: -33, ff: 8 }),
    swim: row({ hip: 31, hx: -13, p0: 0.42, p1: 0.56, p2: 1.1, p3: 0.06, jaw: 0.1, ear: 0.6, kn: 0.5, el: 0.7 }), // in deep water: his back awash, his head held out of it
    dive: row({ hip: 25, hx: -16, p0: 0.06, p1: 0.02, p2: 0.20, p3: 0.04, jaw: 0, ear: 1, kn: 0.2, el: 0.5, hr: 7, hu: -14, hf: 14, fr: 3, fu: -11, ff: -34 }), // under water: long and level, the hind legs behind him, the paws pulling in turn
    over: row({ hip: 24, hx: -13, p0: 0.46, p1: 0.20, p2: 0.10, p3: -0.04, ear: 0.6, kn: 0.9, el: 1, fr: 3, fu: -18, ff: 10 }),
    eat: row({ hip: 21, hx: -17, p0: 0.14, p1: -0.30, p2: -0.62, p3: -0.95, ear: 0.7, kn: 0.8, el: 1.1 }),
    fight: row({ hip: 31, hx: -9, p0: 1.0, p1: 0.70, p2: 0.26, p3: -0.06, jaw: 0.35, ear: 1, kn: 0.5, el: 0.8, hr: 10, hu: -18, hf: 18 }),
    rake: row({ hip: 28, hx: -14, p0: 0.36, p1: 0.20, p2: 0, p3: -0.06, jaw: 0.35, ear: 1, kn: 0.35, el: 0.7 }), // the same on the run: low and long, three paws under him
    tall: row({ hip: 39, hx: -5, p0: 1.46, p1: 1.22, p2: 0.72, p3: -0.02, kn: 0.1, el: 0.9, hr: 4, hu: -30, hf: 12 }), // up on his hind legs to see and smell, front paws hanging before his chest
    clench: row({ hip: 24, hx: -8, p0: 0.80, p1: 0.22, p2: -0.35, p3: -0.6, jaw: 0.3, ear: 0.8, kn: 0.6, el: 1, hr: -2, hu: -12, hf: 15 }),
    howl: row({ hip: 32, hx: -6, p0: 1.24, p1: 1.16, p2: 0.92, p3: 0.70, jaw: 0.75, ear: 0.3, kn: 0.55, /* not straight up: seen from behind that makes a hood of his head */ el: 0.9, hr: 15, hu: -24, hf: -5 }),
    reel: row({ hip: 27, hx: -10, p0: 1.20, p1: 1.02, p2: 0.4, p3: -0.35, jaw: 0.4, ear: 1, kn: 0.6, el: 1, hr: 14, hu: -14, hf: 12 }),
    dead: row({ hip: 8.5, hx: -14, p0: 0.06, p1: -0.04, p2: -0.42, p3: -0.12, jaw: 0.3, ear: 0.9, kn: 2.4, el: 1.6, roll: 0.42 }), // on his face, half on one side, all four limbs flat on the ground
    heave: row({ hip: 23, hx: -15, p0: 0.70, p1: 0.96, p2: 0.45, p3: -0.04, ear: 0.6, kn: 0.7, hr: 7, hu: -26, hf: 17 }),
    plunge: row({ hip: 34, hx: -13, p0: 0.56, p1: 0.16, p2: 0, p3: -0.06, ear: 0.5, kn: 0.4, hr: 5, hu: -30, hf: 18 }),
    load: row({ hip: 17.5, hx: -23, p0: 0.52, p1: 0.22, p2: -0.10, p3: -0.06, jaw: 0.1, ear: 0.7, kn: 0.05, el: 0.4 }), // about to go: the weight on his haunches
    burst: row({ hip: 26, hx: -12, p0: 0.40, p1: 0.18, p2: 0, p3: -0.04, jaw: 0.3, ear: 1, kn: 0.35 }),
    feed: row({ hip: 25, hx: -17, p0: 0.12, p1: -0.34, p2: -0.62, p3: -0.72, ear: 0.8, kn: 0.7, el: 1.0 }),
    stoop: row({ hip: 27, hx: -17, p0: 0.22, p1: -0.12, p2: -0.02, p3: -0.42, jaw: 0.4, ear: 1, kn: 0.9, el: 0.9, hr: 10, hu: -16, hf: 16 }), // at somebody on the ground
    gnaw: row({ hip: 25, hx: -19, p0: 0.34, p1: 0.18, p2: -0.10, p3: -0.36, ear: 0.9, kn: 0.9, el: 1.1 }), // somebody in his jaws, off the ground
    vault: row({ hip: 28, hx: -15, p0: 0.36, p1: 0.20, p2: 0.02, p3: -0.02, ear: 0.7, kn: 0.9, el: 0.9, hr: 2, hu: -26, hf: 24, fr: 4, fu: -17, ff: 3 }), // over a fence, flat
    drag: row({ hip: 29, hx: -15, p0: 0.32, p1: 0, p2: -0.20, p3: -0.42, jaw: 0.2, ear: 0.9, kn: 0.4, el: 0.8 }), // somebody hangs in his jaws
    haul: row({ hip: 29, hx: -17, p0: 0.14, p1: -0.34, p2: -0.62, p3: -0.62, jaw: 0.08, ear: 0.8, kn: 0.3, el: 0.7 }), // he pulls somebody along by the ankle, close to the ground
    tug: row({ hip: 19.5, hx: -27, p0: 0.30, p1: -0.12, p2: -0.62, p3: -0.42, jaw: 0.08, ear: 1, kn: 0.45, el: 0.4 }), // the same backwards: haunches down and behind, chest low, neck long
    power: row({ hip: 20, hx: -14, p0: 0.66, p1: 0.50, p2: 0.20, p3: -0.02, jaw: 0.45, ear: 1, kn: 1.0, el: 1, hr: 15, hu: -4, hf: -2 }),
    dive: row({ hip: 35, hx: -15, p0: 0.16, p1: 0.04, p2: 0.10, p3: 0.10, jaw: 0.3, ear: 1, kn: 0.1, fr: 2, fu: -14, ff: -36 }),
    reared: row({ hip: 34, hx: -8, p0: 1.20, p1: 0.98, p2: 0.40, p3: -0.04, jaw: 0.4, ear: 1, kn: 0.4, el: 0.8, hr: 10, hu: -14, hf: 16, fr: 3, fu: -26, ff: 2 }),
    kickoff: row({ hip: 36, hx: -13, p0: -0.30, p1: -0.30, p2: 0.25, p3: 0.06, jaw: 0.3, ear: 1, kn: 0.2, el: 0.8, fr: 3, fu: -20, ff: 4 }),
  };

  /* What a blow does, moment by moment. t runs 0 to 1 while it winds up, 1 to 2 while it lands, 2 to 3 while he recovers, whatever the seconds are.
   * Added to the row it stands on: y hy ny chest, hips and head toward the striking side, p0..p3 steepness, rl leaning over, lt the hips to that side, jaw, cw chewing, sn sniffing, wr shaking himself dry, sf how far ahead his front paws stand, up and fwd the hips. sp: the whole body round.
   * a: the striking hand from its shoulder (out, up, ahead), b: the other, l: both feet from the hip. bw: how much the mouth goes where the victim is; mx mu mf: how far beside, above and beyond it. */
  const COL = ['t', 'y', 'hy', 'p0', 'p1', 'p2', 'p3', 'ny', 'rl', 'lt', 'jaw', 'cw', 'sn', 'wr', 'sf', 'up', 'fwd', 'mx', 'mu', 'mf', 'bw', 'sp', 'ar', 'au', 'af', 'br', 'bu', 'bf', 'lr', 'lu', 'lf'], c = Object.fromEntries(COL.map((k, i) => [k, i])), NC = COL.length, DOWN = [c.p0, c.p1, c.up];
  const keys = (list) => { let a = [8, -16, 14], b = a, l = [2, -26, 0]; return list.map((o) => { a = o.a || a; b = o.b || o.a || b; l = o.l || l; const r = Float64Array.from(COL, (k) => o[k] || 0); for (let i = 0; i < 3; i++) { r[c.ar + i] = a[i]; r[c.br + i] = b[i]; r[c.lr + i] = l[i]; } return r; }); };
  const swipe = (t, s, d) => ({ t, y: s * 0.55, hy: s * 0.12, p1: d, jaw: 0.35, rl: s * 0.06, a: s > 0 ? [17, 17, 0] : [-12, -10, 29], b: s > 0 ? [-12, -10, 29] : [17, 17, 0] });
  const BLOW = {
    // The four swipes (p.attack.v), all written for the right paw. The hips turn first, the shoulder is thrown after them, the paw comes last. one: on the run the other paw goes on running.
    claw: { row: 'fight', stoop: 1, hands: 1, one: 1, K: keys([{ t: 0, a: [8, -14, 12], b: [13, -20, 6] }, { t: 0.8, y: 0.86, hy: 0.4, p1: 0.14, rl: 0.1, lt: 2.5, up: -2, fwd: -3, jaw: 0.2, a: [27, 12, -12], b: [7, -18, 21] }, { t: 1.32, y: 0.24, hy: -0.12, p1: 0.02, fwd: 4, jaw: 0.45, a: [27, 9, 24], b: [12, -20, 8] }, { t: 1.66, y: -0.5, hy: -0.32, p1: -0.1, rl: -0.1, lt: -2, up: -1, fwd: 7, jaw: 0.5, a: [6, 5, 37], b: [16, -17, -4] }, { t: 2, y: -0.98, hy: -0.4, p1: -0.18, rl: -0.2, lt: -3, up: -2, fwd: 7, ny: 0.3, jaw: 0.45, a: [-21, -2, 27], b: [17, -16, -9] }, { t: 2.45, y: -0.8, hy: -0.28, p1: -0.16, rl: -0.12, lt: -2, up: -2, fwd: 4, ny: 0.2, jaw: 0.3, a: [-24, -13, 10], b: [15, -19, -4] }, { t: 3, a: [6, -26, 13], b: [10, -20, 10] }]) }, // flat across
    slash: { row: 'fight', stoop: 1, hands: 1, one: 1, K: keys([{ t: 0, a: [8, -14, 12], b: [13, -20, 6] }, { t: 0.8, y: 0.66, hy: 0.34, p0: 0.05, p1: 0.36, p2: 0.05, rl: -0.12, lt: 2, up: 2, fwd: -4, jaw: 0.25, a: [21, 30, -8], b: [9, -18, 19] }, { t: 1.34, y: 0.16, hy: -0.1, p1: 0.1, up: 1, fwd: 4, jaw: 0.5, a: [23, 20, 25], b: [13, -19, 6] }, { t: 1.68, y: -0.42, hy: -0.28, p1: -0.24, rl: 0.1, lt: -2, up: -4, fwd: 7, jaw: 0.55, a: [7, -4, 38], b: [15, -17, -3] }, { t: 2, y: -0.8, hy: -0.34, p0: -0.08, p1: -0.5, p2: -0.06, rl: 0.24, lt: -3, up: -8, fwd: 7, ny: 0.2, jaw: 0.45, a: [-17, -25, 26], b: [16, -14, -8] }, { t: 2.45, y: -0.66, hy: -0.24, p0: -0.06, p1: -0.4, rl: 0.16, lt: -2, up: -6, fwd: 4, ny: 0.15, jaw: 0.3, a: [-20, -31, 8], b: [14, -18, -4] }, { t: 3, a: [6, -26, 13], b: [10, -20, 10] }]) }, // across, from the ear to the other knee
    rip: { row: 'fight', stoop: 1, hands: 1, one: 1, K: keys([{ t: 0, a: [8, -14, 12], b: [13, -20, 6] }, { t: 0.8, y: 0.58, hy: 0.42, p0: -0.16, p1: -0.3, p2: 0.12, p3: 0.06, rl: 0.3, lt: 2, up: -10, fwd: -3, jaw: 0.2, a: [13, -33, -18], b: [8, -14, 21] }, { t: 1.3, y: 0.2, hy: -0.04, p0: -0.1, p1: -0.18, p2: 0.1, rl: 0.2, up: -7, fwd: 4, jaw: 0.4, a: [14, -33, 18], b: [13, -18, 8] }, { t: 1.64, y: -0.24, hy: -0.27, p1: 0.16, rl: -0.06, lt: -2, up: 0, fwd: 7, jaw: 0.6, a: [6, -8, 38], b: [15, -18, -2] }, { t: 2, y: -0.62, hy: -0.4, p0: 0.12, p1: 0.46, p2: 0.12, p3: 0.12, rl: -0.3, lt: -3, up: 5, fwd: 6, jaw: 0.6, a: [-6, 30, 25], b: [17, -18, -9] }, { t: 2.45, y: -0.5, hy: -0.2, p0: 0.1, p1: 0.4, p2: 0.1, rl: -0.22, lt: -2, up: 4, fwd: 3, jaw: 0.4, a: [-13, 36, 6], b: [15, -20, -5] }, { t: 3, a: [6, -26, 13], b: [10, -20, 10] }]) }, // up from below, the shoulder dug in first
    chop: { row: 'fight', stoop: 1, hands: 1, one: 1, K: keys([{ t: 0, a: [8, -14, 12], b: [13, -20, 6] }, { t: 0.42, y: 0.2, hy: 0.12, p0: 0.06, p1: 0.22, p2: 0.06, rl: -0.12, lt: 1, up: 2, fwd: -3, jaw: 0.18, a: [15, 9, 21], b: [11, -20, 12] }, { t: 0.82, y: 0.38, hy: 0.22, p0: 0.12, p1: 0.46, p2: 0.12, rl: -0.24, lt: 2, up: 5, fwd: -5, jaw: 0.35, a: [9, 38, -5], b: [10, -20, 16] }, { t: 1.36, y: 0.14, p0: 0.04, p1: 0.2, rl: -0.1, up: 3, fwd: 4, jaw: 0.6, a: [9, 32, 22], b: [14, -20, 2] }, { t: 1.7, y: -0.16, hy: -0.17, p0: -0.16, p1: -0.36, rl: 0.14, up: -5, fwd: 8, jaw: 0.7, a: [5, 4, 39], b: [16, -14, -6] }, { t: 2, y: -0.38, hy: -0.28, p0: -0.3, p1: -0.76, p2: -0.1, rl: 0.3, lt: -2, up: -11, fwd: 8, jaw: 0.5, a: [-2, -29, 27], b: [18, -8, -10] }, { t: 2.45, y: -0.28, hy: -0.14, p0: -0.24, p1: -0.6, rl: 0.22, lt: -1, up: -9, fwd: 5, jaw: 0.3, a: [-4, -33, 18], b: [16, -14, -6] }, { t: 3, a: [6, -28, 13], b: [10, -20, 10] }]) }, // down from above, with all he weighs
    claw2: { row: 'fight', hands: 1, K: keys([{ t: 0, a: [8, -12, 14] }, { t: 0.9, y: 0.12, p0: 0.22, p1: 0.56, p2: 0.14, jaw: 0.45, up: 6, fwd: -5, a: [9, 37, -3] }, { t: 1.4, y: 0.05, p0: 0.08, p1: 0.18, jaw: 0.7, up: 3, fwd: 4, a: [6, 29, 21] }, { t: 1.72, p0: -0.12, p1: -0.34, jaw: 0.7, up: -4, fwd: 8, a: [4, 2, 38] }, { t: 2, y: -0.1, p0: -0.3, p1: -0.76, jaw: 0.45, up: -11, fwd: 8, a: [1, -26, 28] }, { t: 2.5, y: -0.06, p0: -0.28, p1: -0.64, jaw: 0.3, up: -10, fwd: 5, a: [2, -29, 24] }, { t: 3, a: [6, -30, 14] }]) },
    lunge: { row: 'dive', legs: [0.55, 2.15], hands: 1, prey: 1, K: keys([{ t: 0, a: [5, -24, 12], l: [2, -26, 0] }, { t: 0.6, p0: -0.05, p1: 0.1, p2: 0.2, jaw: 0.3, up: -13, fwd: -6, a: [5, -20, 14], l: [4, -20, 2] }, { t: 1.2, p1: 0.08, jaw: 1, up: 2, fwd: 4, a: [6, -10, 33], l: [2, -18, -34] }, { t: 1.6, jaw: 0.95, up: 3, fwd: 6, bw: 0.7, a: [7, -13, 34], l: [2, -14, -38] }, { t: 1.75, p1: -0.06, jaw: 0.06, up: 1, fwd: 6, bw: 0.9, a: [7, -17, 32], l: [3, -18, -32] }, { t: 2.05, p1: -0.12, p2: -0.1, jaw: 0.06, up: -3, bw: 0.7, ny: 0.35, a: [6, -26, 24], l: [3, -26, -10] }, { t: 2.35, ny: -0.35, jaw: 0.06, up: -7, bw: 0.4, a: [5, -28, 16], l: [3, -26, 0] }, { t: 3, a: [5, -30, 10] }]) },
    spin: { row: 'reared', legs: [0.8, 2.1], hands: 1, K: keys([{ t: 0, a: [10, -14, 12], l: [3, -28, 2] }, { t: 0.8, y: 0.75, hy: 0.35, p1: -0.12, up: -14, jaw: 0.3, a: [14, -6, -14], b: [-4, -14, 22], l: [4, -20, 3] }, { t: 1.12, y: 0.4, hy: 0.2, p0: -0.1, p1: -0.1, up: 2, rl: 0.1, jaw: 0.6, sp: -0.9, a: [32, 2, 4], b: [32, 0, -4], l: [6, -22, 4] }, { t: 1.5, p0: -0.16, p1: -0.12, up: 9, rl: 0.14, jaw: 0.7, sp: -3.2, a: [35, 3, 2], b: [35, 1, -3], l: [8, -20, 2] }, { t: 1.88, y: -0.4, hy: -0.2, p1: -0.16, up: 2, rl: 0.08, jaw: 0.5, sp: -5.5, a: [30, -2, 10], b: [30, -4, -8], l: [6, -28, 2] }, { t: 2.2, y: -0.5, hy: -0.25, p0: -0.2, p1: -0.25, up: -14, jaw: 0.3, sp: -TAU, a: [18, -18, 16], b: [20, -16, -8], l: [6, -22, 3] }, { t: 3, sp: -TAU, a: [8, -20, 12] }]) },
    slam: { row: 'reared', legs: [0.4, 1.7], hands: 1, K: keys([{ t: 0, a: [8, -12, 14] }, { t: 0.3, p0: -0.3, p1: -0.2, up: -15, a: [10, -16, 2], l: [4, -20, 3] }, { t: 0.95, p0: 0.12, p1: 0.4, p2: 0.2, p3: 0.1, up: 12, jaw: 0.7, a: [6, 37, -2], l: [3, -26, -14] }, { t: 1.35, p1: 0.1, up: 8, jaw: 0.95, a: [5, 30, 18], l: [3, -26, -4] }, { t: 2, p0: -0.85, p1: -1.05, p2: -0.5, up: -14, fwd: -3, jaw: 0.6, a: [6, -30, 16], l: [5, -20, 4] }, { t: 2.45, p0: -0.8, p1: -0.95, p2: -0.35, up: -13, fwd: -3, jaw: 0.4, a: [7, -30, 16] }, { t: 3, p0: -0.1, p1: -0.1, a: [7, -30, 14] }]) },
    bite: { prey: 1, K: keys([{ t: 0 }, { t: 0.85, p0: 0.12, p1: 0.36, p2: 0.55, p3: 0.2, up: -4, fwd: -8, jaw: 0.95 }, { t: 1.45, p0: 0.14, p1: 0.16, p2: 0.10, p3: 0, up: 0, fwd: 9, jaw: 1, bw: 0.9 }, { t: 1.7, p0: 0.10, p1: 0.08, p2: -0.05, p3: -0.08, up: -2, fwd: 10, jaw: 0.05, bw: 1 }, { t: 2.05, y: 0.16, ny: 0.5, rl: 0.2, p1: -0.12, p2: -0.3, up: -4, fwd: 5, jaw: 0.05, mx: 9, bw: 0.9 }, { t: 2.35, y: -0.16, ny: -0.5, rl: -0.2, p1: -0.1, p2: -0.25, up: -4, fwd: 2, jaw: 0.05, mx: -9, bw: 0.7 }, { t: 2.65, p1: 0.05, p2: 0.05, up: -2, fwd: -3, jaw: 0.1, bw: 0.3 }, { t: 3 }]) },
    shake: { prey: 1, K: keys([{ t: 0, jaw: 0.1, bw: 0.8 }, { t: 0.5, p1: -0.1, up: -5, fwd: -2, jaw: 0.5, bw: 1 }, { t: 0.9, p1: -0.14, p2: -0.1, up: -7, fwd: -3, jaw: 0.04, bw: 1 }, ...[1.08, 1.28, 1.48, 1.68, 1.86].map((t, i) => { const s = i % 2 ? -1 : 1; return { t, y: s * 0.34, hy: s * -0.16, ny: s * 0.62, rl: s * 0.36, p1: 0.02 + 0.03 * i, p2: 0.05, up: -5 + i * 0.5, fwd: -4, jaw: 0.04, mx: s * 15, mu: 4 + 2 * i, bw: 1 }; }), { t: 2.1, p1: 0.4, p2: 0.4, p3: 0.25, up: 2, fwd: -5, jaw: 0.05, mu: 20, bw: 0.9 }, { t: 2.5, p1: 0.05, up: -4, jaw: 0.06, mu: 3, bw: 0.8 }, { t: 3, jaw: 0.08, bw: 0.6 }]) },
    throw: { prey: 1, K: keys([{ t: 0, jaw: 0.05, bw: 0.8 }, { t: 0.9, y: 0.62, hy: 0.25, ny: 0.7, rl: 0.3, p1: -0.12, p2: -0.2, up: -7, fwd: -5, jaw: 0.04, mx: 14, bw: 0.6 }, { t: 1.4, y: -0.1, ny: 0.05, p1: 0.35, p2: 0.4, p3: 0.2, up: 2, fwd: 2, jaw: 0.05, mu: 14, bw: 0.2 }, { t: 1.7, y: -0.5, hy: -0.2, ny: -0.5, rl: -0.25, p1: 0.45, p2: 0.4, p3: 0.25, up: 3, fwd: 4, jaw: 0.9 }, { t: 2.2, y: -0.62, hy: -0.2, ny: -0.6, rl: -0.25, p1: 0.2, p2: 0.15, fwd: 3, jaw: 0.6 }, { t: 3 }]) },
    pounce: { row: 'pounce', legs: [0.3, 2.0], hands: 1, prey: 1, K: keys([{ t: 0, a: [6, -18, 14], l: [2, -26, 0] }, { t: 0.9, p1: 0.08, jaw: 0.4, a: [13, 6, 32], l: [2, -20, -36] }, { t: 1.5, jaw: 0.6, a: [12, 2, 35], l: [2, -18, -34] }, { t: 1.95, jaw: 0.85, a: [9, -20, 27], l: [3, -26, -6] }, { t: 2.3, p0: -0.2, p1: -0.35, p2: -0.4, up: -6, jaw: 0.1, a: [7, -26, 18] }, { t: 3, a: [6, -30, 10] }]) },
    drop: { row: 'dive', legs: [0, 1.9], hands: 1, prey: 1, K: keys([{ t: 0, a: [10, -4, 26], l: [3, -20, -16] }, { t: 0.9, jaw: 0.6, a: [11, -8, 32], l: [5, -10, -34] }, { t: 1.6, jaw: 0.95, a: [8, -20, 28], l: [6, -16, -16] }, { t: 2, jaw: 0.7, bw: 0.6, a: [8, -20, 20], l: [6, -20, 2] }, { t: 2.25, p0: -0.15, p1: -0.4, p2: -0.7, p3: -0.5, up: -14, jaw: 0.05, bw: 1, a: [8, -20, 18] }, { t: 2.55, p1: -0.2, p2: -0.4, ny: 0.4, up: -11, jaw: 0.05, bw: 0.8, mx: 6, a: [8, -22, 16] }, { t: 3, a: [6, -30, 10] }]) },
    // down: this one he does on his front paws, however he stood before.
    back: { row: 'kickoff', down: 1, legs: [0.45, 2.45], K: keys([{ t: 0, l: [3, -28, 2] }, { t: 0.5, p0: 0.1, up: -6, fwd: 2, l: [3, -26, 4] }, { t: 1, p0: -0.05, up: 3, fwd: 4, ny: 0.5, l: [3, -12, 12] }, { t: 1.5, p0: -0.16, p1: -0.05, up: 5, fwd: 6, ny: 0.6, jaw: 0.4, l: [5, 0, -45] }, { t: 1.9, p0: -0.14, up: 4, fwd: 5, ny: 0.5, l: [5, -3, -44] }, { t: 2.45, p0: 0.2, up: -4, l: [3, -26, -4] }, { t: 3, p0: 0.32, p1: 0.28 }]) },
    shred: { row: 'fight', stoop: 1, hands: 1, K: keys([{ t: 0 }, { ...swipe(0.85, 1, 0.15), up: 1 }, ...[1.05, 1.22, 1.39, 1.56, 1.73, 1.9].map((t, i) => ({ ...swipe(t, i % 2 ? 1 : -1, -0.12 - 0.03 * i), up: -1 - i * 0.6, fwd: 2 + i * 0.5, ny: i % 2 ? -0.2 : 0.2 })), { t: 2.35, p1: -0.35, up: -6, fwd: 3, jaw: 0.8, a: [15, -20, 12] }, { t: 3, a: [8, -20, 12] }]) },
    reap: { row: 'fight', hands: 1, K: keys([{ t: 0, a: [9, -16, 10] }, { t: 0.55, y: 0.3, hy: 0.1, p0: -0.5, p1: -0.45, up: -14, fwd: 2, rl: 0.2, a: [20, -18, 0], b: [2, -16, 22] }, { t: 1, y: 1.0, hy: 0.4, p0: -0.5, p1: -0.35, up: -15, rl: 0.26, jaw: 0.3, a: [32, -10, -12], b: [4, -10, 26] }, { t: 1.5, y: 0.05, p0: -0.35, p1: -0.2, up: -11, fwd: 4, jaw: 0.6, a: [28, -8, 24], b: [10, -8, 30] }, { t: 2, y: -1.0, hy: -0.35, p0: -0.2, p1: -0.1, up: -7, fwd: 3, rl: -0.2, jaw: 0.5, a: [-14, -6, 30], b: [30, -4, 2] }, { t: 2.45, y: -0.9, hy: -0.3, p0: -0.15, p1: -0.05, up: -5, rl: -0.12, jaw: 0.3, a: [-16, 0, 22], b: [28, -8, -10] }, { t: 3, a: [8, -20, 12] }]) },
    uproot: { row: 'reared', legs: [1.1, 1.85], hands: 1, K: keys([{ t: 0, a: [8, -20, 14] }, { t: 0.85, p0: -0.75, p1: -0.85, p2: -0.3, up: -17, fwd: -3, jaw: 0.2, a: [8, -30, 12], l: [4, -20, 2] }, { t: 1.08, p0: -0.3, p1: -0.35, up: -8, fwd: 2, jaw: 0.6, a: [6, -16, 31], l: [4, -24, 2] }, { t: 1.24, p0: 0.1, p1: 0.25, p2: 0.2, p3: 0.3, up: 5, jaw: 0.8, a: [4, 34, 14], l: [3, -34, -6] }, { t: 1.42, p0: 0.12, p1: 0.4, p2: 0.2, p3: 0.2, up: 12, jaw: 0.9, a: [5, 38, 0], l: [3, -28, -12] }, { t: 1.64, p0: -0.7, p1: -0.9, p2: -0.4, up: -8, fwd: -2, jaw: 0.6, a: [6, -26, 20], l: [4, -22, 3] }, { t: 2.2, p0: -0.68, p1: -0.85, p2: -0.3, up: -12, fwd: -2, jaw: 0.4, a: [6, -28, 17], l: [4, -20, 3] }, { t: 3, p0: -0.2, p1: -0.2, a: [7, -28, 14] }]) }, // up with him at 1, down with him at 1.54
    // The chomp that kills: t is 0 to 1 from the moment the jaws are on him. They clamp to 0.35, shake to 0.72, then rip.
    chomp: { row: 'gnaw', down: 1, prey: 1, K: keys([{ t: 0, up: 1, fwd: 5, jaw: 0.35, bw: 1 }, { t: 0.07, p2: -0.1, up: -5, fwd: 6, jaw: 0.04, mu: -4, bw: 1 }, { t: 0.18, p2: 0.05, up: -6, fwd: 1, jaw: 0.14, mu: -2, bw: 1 }, { t: 0.25, p2: -0.1, up: -7, fwd: 2, jaw: 0.03, mu: -5, bw: 1 }, { t: 0.35, y: -0.12, ny: -0.2, up: -5, fwd: -2, jaw: 0.03, mu: 0, mx: -3, bw: 1 }, { t: 0.42, y: 0.3, hy: -0.16, ny: 0.62, rl: 0.36, up: -4, fwd: -3, jaw: 0.03, mx: 14, mu: 4, bw: 1 }, { t: 0.52, y: -0.32, hy: 0.18, ny: -0.66, rl: -0.4, up: -4, fwd: -3, jaw: 0.03, mx: -16, mu: 5, bw: 1 }, { t: 0.62, y: 0.3, hy: -0.16, ny: 0.62, rl: 0.36, up: -4, fwd: -3, jaw: 0.03, mx: 14, mu: 4, bw: 1 }, { t: 0.71, up: -7, fwd: -1, jaw: 0.03, mu: -3, bw: 1 }, { t: 0.82, p0: 0.22, p1: 0.62, p2: 1.0, p3: 1.0, ny: -0.25, up: 4, fwd: -7, jaw: 0.08, mu: 32, mf: -6, bw: 0.5 }, { t: 0.90, p0: 0.2, p1: 0.6, p2: 1.15, p3: 1.35, up: 3, fwd: -6, jaw: 0.6 }, { t: 1, p0: 0.18, p1: 0.52, p2: 0.95, p3: 0.95, up: 1, fwd: -4, jaw: 0.05 }]) },
    // Somebody pressed to the ground and not bitten: both paws on him, all his weight over them, the teeth bare a hand above his face.
    pin: { row: 'gnaw', down: 1, prey: 1, K: keys([{ t: 0, p2: 0.05, up: -4, fwd: 1, jaw: 0.42, mu: 11, bw: 0.75 }, { t: 1, p2: 0.05, up: -4, fwd: 1, jaw: 0.42, mu: 11, bw: 0.75 }]) },
    // One pull of a meal, t is 0 to 1 through it: down with open jaws, in, the chest low over braced paws, back with all he weighs until it gives way (0.55), the head up to swallow, down again. It begins as it ends. pull() makes each one a little different.
    pull: { row: 'feed', down: 1, prey: 1, K: keys([{ t: 0, p2: 0.2, p3: 0.25, fwd: -3, jaw: 0.1, bw: 0.3 }, { t: 0.09, p1: -0.04, p2: -0.15, p3: -0.1, up: -3, fwd: 3, jaw: 0.95, mu: 6, bw: 0.8 }, { t: 0.18, p1: -0.1, p2: -0.22, p3: -0.1, up: -6, fwd: 6, jaw: 0.05, mu: -5, mf: 2, bw: 1 }, { t: 0.28, p1: -0.16, p2: -0.14, up: -9, fwd: 1, jaw: 0.03, mu: -4, bw: 1 },
      { t: 0.41, p0: 0.14, p1: -0.08, p2: 0, p3: -0.1, y: 0.1, ny: 0.14, rl: 0.1, up: -10, fwd: -9, jaw: 0.03, mf: -9, mu: 1, mx: 3, bw: 1 }, { t: 0.53, p0: 0.3, p1: -0.02, p2: 0.04, p3: -0.06, y: 0.3, hy: -0.12, ny: 0.3, rl: 0.34, lt: 2.6, up: -10, fwd: -17, jaw: 0.03, mf: -15, mu: 7, mx: 6, bw: 1 }, { t: 0.61, p0: 0.26, p1: 0.34, p2: 0.56, p3: 0.5, y: 0.34, hy: -0.14, ny: 0.4, rl: 0.4, lt: 1.6, up: -3, fwd: -18, jaw: 0.03, mf: -16, mu: 21, mx: 9, bw: 0.9 },
      { t: 0.71, p1: 0.4, p2: 0.78, p3: 0.85, ny: 0.08, up: 0, fwd: -11, jaw: 0.45, mu: 22, bw: 0.2 }, { t: 0.79, p1: 0.34, p2: 0.68, p3: 0.55, up: 0.5, fwd: -8, jaw: 0.04, cw: 0.9, bw: 0.1 }, { t: 0.89, p1: 0.14, p2: 0.42, p3: 0.4, fwd: -5, jaw: 0.16, bw: 0.15 }, { t: 1, p2: 0.2, p3: 0.25, fwd: -3, jaw: 0.1, bw: 0.3 }]) },
    snack: { row: 'feed', down: 1, prey: 1, K: keys([{ t: 0 }, { t: 0.09, p0: 0.2, p1: 0.45, p2: 0.4, p3: 0.2, up: 3, fwd: -5, jaw: 0.95 }, { t: 0.17, jaw: 0.8, bw: 1 }, { t: 0.205, up: -4, jaw: 0.05, bw: 1 }, { t: 0.29, y: 0.26, hy: -0.12, ny: 0.5, rl: 0.36, up: -4, fwd: -4, jaw: 0.05, mx: 9, mu: 6, bw: 1 }, { t: 0.375, y: -0.3, hy: 0.14, ny: -0.55, rl: -0.38, up: -4, fwd: -5, jaw: 0.05, mx: -10, mu: 7, bw: 1 }, { t: 0.45, p1: 0.16, up: -7, fwd: -10, jaw: 0.05, mf: -7, mu: 5, bw: 1 },
      { t: 0.53, p0: 0.2, p1: 0.6, p2: 1.1, p3: 1.25, jaw: 0.5, up: 3, fwd: -5 }, { t: 0.60, p0: 0.18, p1: 0.56, p2: 1.0, p3: 0.8, y: -0.1, ny: -0.35, jaw: 0.04, cw: 1, up: 2, fwd: -4 }, { t: 0.74, p0: 0.18, p1: 0.55, p2: 0.95, p3: 0.65, y: -0.12, ny: -0.6, jaw: 0.04, cw: 0.8, up: 2, fwd: -4 }, { t: 0.83, p1: 0.1, p2: 0.1, up: -1, jaw: 0.7, mu: 3, bw: 0.9 }, { t: 0.865, up: -4, jaw: 0.05, bw: 1 }, { t: 0.94, p0: 0.2, p1: 0.6, p2: 1.1, p3: 1.3, jaw: 0.45, up: 3, fwd: -5 }, { t: 1, p0: 0.15, p1: 0.4, p2: 0.8, p3: 0.75, jaw: 0.05 }]) },
    grip: { row: 'drag', prey: 1, K: keys([{ t: 0, jaw: 0.08, bw: 1 }, { t: 1, jaw: 0.08, bw: 1 }]) }, // somebody held in the jaws, or his ankle
  };
  /* What he does when nothing has happened for a while, t 0 to 1 over secs seconds. calm: one of the quiet ones. up: he stands up for it, from when to when. leg: the one hind foot that leaves the ground, on the side he turns to. */
  const REST_ACTS = [
    { name: 'rear', row: 'tall', secs: 4.2, up: [0.03, 0.80], fq: 11, K: keys([{ t: 0 }, { t: 0.07, p2: -0.1, up: -3, fwd: -4 }, { t: 0.2, p2: 0.2, p3: 0.34, ny: 0.1, sn: 0.4 }, { t: 0.32, y: 0.16, hy: 0.05, p2: 0.22, p3: 0.44, ny: 0.8, sn: 1, rl: 0.05 }, { t: 0.43, y: 0.18, hy: 0.05, p2: 0.12, p3: 0.24, ny: 0.92, sn: 1, rl: 0.08 }, { t: 0.56, y: -0.16, hy: -0.05, p2: 0.24, p3: 0.42, ny: -0.78, sn: 0.5, rl: -0.05 }, { t: 0.67, y: -0.2, hy: -0.05, p2: 0.1, p3: 0.2, ny: -0.95, sn: 1, rl: -0.08 }, { t: 0.77, p2: 0.05, p3: 0.05, ny: -0.1 }, { t: 0.86, p2: -0.12, p3: -0.06 }, { t: 1 }]) },
    { name: 'nose', secs: 3.8, calm: 1, fq: 9, K: keys([{ t: 0 }, { t: 0.14, p0: -0.22, p1: -0.52, p2: -0.45, p3: -0.62, up: -4, fwd: -2, sn: 0.4 }, { t: 0.28, p0: -0.25, p1: -0.6, p2: -0.55, p3: -0.7, y: 0.12, ny: 0.36, up: -5, sn: 1 }, { t: 0.42, p0: -0.25, p1: -0.58, p2: -0.5, p3: -0.62, y: 0.14, ny: 0.5, up: -5, fwd: 2, sn: 1 }, { t: 0.56, p0: -0.25, p1: -0.6, p2: -0.55, p3: -0.7, y: -0.1, ny: -0.3, up: -5, fwd: 3, sn: 0.7 }, { t: 0.7, p0: -0.23, p1: -0.56, p2: -0.5, p3: -0.6, y: -0.16, ny: -0.56, up: -4, fwd: 2, sn: 1 }, { t: 0.84, p1: 0.02, p2: 0.4, p3: 0.3, ny: -0.35 }, { t: 1 }]) },
    { name: 'scratch', secs: 3.4, leg: 1, fq: 9, row: 'sit', K: keys([{ t: 0 }, { t: 0.2, y: 0.18, ny: 0.34, rl: 0.2, p2: -0.3, p3: -0.2, up: -3, l: [9, -8, 14] }, { t: 0.3, y: 0.26, ny: 0.5, rl: 0.52, p2: -0.5, p3: -0.3, up: -4, l: [9, 13, 24] }, { t: 0.72, y: 0.28, ny: 0.56, rl: 0.58, p2: -0.54, p3: -0.3, up: -4, l: [9, 14, 24] }, { t: 0.82, y: 0.1, ny: 0.2, rl: 0.2, p2: -0.1, up: -2, l: [8, -14, 12] }, { t: 1, l: [6, -26, 6] }]) },
    { name: 'shiver', secs: 1.7, fq: 16, K: keys([{ t: 0 }, { t: 0.2, p1: -0.12, p2: -0.1, p3: -0.14, up: -4, wr: 0.1 }, { t: 0.32, p1: -0.14, p2: -0.12, p3: -0.16, up: -4, wr: 1 }, { t: 0.62, p1: -0.12, p2: -0.1, p3: -0.14, up: -3, wr: 1 }, { t: 0.8, p2: 0.05, up: -1, wr: 0.25 }, { t: 1 }]) },
    { name: 'stretch', secs: 4.4, calm: 1, fq: 8, K: keys([{ t: 0 }, { t: 0.16, p0: -0.3, p1: -0.3, p2: 0.2, up: 0, fwd: -5, sf: 13 }, { t: 0.32, p0: -0.68, p1: -0.68, p2: 0.7, p3: 0.32, up: 3, fwd: -9, sf: 16, jaw: 0.1 }, { t: 0.46, p0: -0.72, p1: -0.72, p2: 0.85, p3: 0.5, up: 3, fwd: -10, sf: 16, jaw: 0.95 }, { t: 0.56, p0: -0.66, p1: -0.64, p2: 0.7, p3: 0.3, up: 2, fwd: -8, sf: 16, jaw: 0.1 }, { t: 0.74, p0: -0.1, p1: 0.1, p2: 0.6, p3: 0.25, up: -2, fwd: 9, sf: 9 }, { t: 0.88, p0: 0, p2: 0.15, fwd: 3 }, { t: 1 }]) },
    { name: 'moon', secs: 6.8, calm: 1, fq: 6, row: 'sit', K: keys([{ t: 0 }, { t: 0.16, p0: 0.06, p2: 0.2, p3: 0.15, ny: 0.15 }, { t: 0.34, p0: 0.2, p1: 0.26, p2: 0.62, p3: 0.86, y: 0.03, ny: 0.1, up: 1 }, { t: 0.62, p0: 0.22, p1: 0.28, p2: 0.68, p3: 0.92, y: 0.03, ny: -0.08, rl: 0.05, up: 1.4 }, { t: 0.8, p0: 0.18, p1: 0.22, p2: 0.56, p3: 0.76, ny: -0.12, rl: 0.03, up: 1 }, { t: 0.92, p2: 0.1, p3: 0.05 }, { t: 1 }]) }, // he sits down and looks up at it
    { name: 'lick', secs: 4.6, calm: 1, fq: 12, row: 'sit', K: keys([{ t: 0 }, { t: 0.18, p1: -0.55, p2: -0.95, p3: -0.75, y: 0.14, ny: 0.24, up: -5 }, { t: 0.28, p1: -0.68, p2: -1.15, p3: -0.95, y: 0.16, ny: 0.3, up: -6, jaw: 0.16 }, { t: 0.36, p1: -0.64, p2: -1.05, p3: -0.72, y: 0.16, ny: 0.3, up: -6, jaw: 0.04 }, { t: 0.45, p1: -0.68, p2: -1.15, p3: -0.95, y: 0.16, ny: 0.28, up: -6, jaw: 0.16 }, { t: 0.53, p1: -0.64, p2: -1.05, p3: -0.72, y: 0.16, ny: 0.3, up: -6, jaw: 0.04 }, { t: 0.62, p1: -0.68, p2: -1.15, p3: -0.93, y: 0.16, ny: 0.26, up: -6, jaw: 0.16 }, { t: 0.72, p1: -0.55, p2: -0.9, p3: -0.6, y: 0.12, ny: 0.2, up: -5, jaw: 0.03 }, { t: 0.88, p2: 0.2, p3: 0.1, ny: -0.2 }, { t: 1 }]) }, // the blood off a forepaw
    { name: 'listen', secs: 3.4, calm: 1, fq: 9, K: keys([{ t: 0 }, { t: 0.12, p1: 0.12, p2: 0.85, p3: 0.22, ny: 0.75, y: 0.12, up: 1.5 }, { t: 0.34, p1: 0.12, p2: 0.85, p3: 0.2, ny: 0.85, y: 0.14, rl: 0.24, up: 1.5 }, { t: 0.48, p1: 0.12, p2: 0.85, p3: 0.24, ny: -0.7, y: -0.1, up: 1.5 }, { t: 0.8, p1: 0.12, p2: 0.8, p3: 0.2, ny: -0.95, y: -0.16, rl: -0.3, up: 1.5 }, { t: 1 }]) },
  ]; BLOW.heavy = BLOW.bite; const SWIPE = [BLOW.claw, BLOW.slash, BLOW.rip, BLOW.chop]; // by p.attack.v: right, left, right, left
  const WHEN = { claw: [0.05, 0.13, 0.22], claw2: [0.07, 0.16, 0.42], heavy: [0.32, 0.41, 0.67], pounce: [0.05, 0.5, 0.62] }, W0 = [0.1, 0.3, 0.6]; // seconds, for a blow that does not bring its own
  /* Row t of a table, smooth through every key. */
  function at(K, t, o) {
    const n = K.length; if (t <= K[0][0]) { o.set(K[0]); return; } if (t >= K[n - 1][0]) { o.set(K[n - 1]); return; } let i = 0; while (t >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, p = K[i - 1] || a, q = K[i + 2] || b, s1 = (0.8 * h) / (b[0] - p[0]), s2 = (0.8 * h) / (q[0] - a[0]), u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 3 * u2 - 2 * u3, h4 = u3 - u2;
    for (let j = 1; j < o.length; j++) o[j] = h1 * a[j] + h2 * (b[j] - p[j]) * s1 + h3 * b[j] + h4 * (q[j] - a[j]) * s2;
  }
  /* The head thrown from one side to the other, exactly with the rules' whip. It winds up the way it came from, goes over with the shoulders first, then the jaws, then the nose, and hangs there dead for a moment. No two throws are as strong or as high. now and from: where those three are, and where the last whip left them. */
  function whip(rig, W, id, o, per) {
    const w = rig.whips, { now, from } = w; if (W.n === w.n && W.t > w.t) w.v = (W.t - w.t) * 60; w.t = W.t; const t = min(1, W.t + rig.sub * w.v) /* between two steps of the rules it goes on, as on a fast screen */, s = W.side < 0 ? -1 : 1, n = W.n || 0, big = (0.82 + 0.34 * noise(n * 1.7 + id * 0.37)) * min(1, (per || 0.38) / 0.38) /* a short throw, on small prey, goes less far and so no faster than a long one */,high = noise(n * 3.1 + id * 0.11 + 0.5); if (n !== w.n) { w.n = n; for (let i = 0; i < 3; i++) from[i] = now[i]; }
    const wound = smooth(0, 0.3, t) * (1 - smooth(0.32, 0.54, t)), dead = smooth(0.7, 0.82, t), arc = sin(PI * sat((t - 0.3) / 0.42)); for (let i = 0; i < 3; i++) { const u = sat((t - 0.29 - 0.04 * i) / 0.34); now[i] = lerp(from[i], s, u * u * (3 - 2 * u)) - s * 0.22 * wound + s * 0.07 * sin(PI * sat((t - 0.63 - 0.04 * i) / 0.24)); } const [y, m, z] = now;
    o[c.y] = 0.46 * y * big; o[c.hy] = -0.22 * y * big; o[c.ny] = 0.86 * z * big; o[c.rl] = 0.55 * z * big; o[c.lt] = -2.2 * y * big; o[c.mx] = 17 * m * big; o[c.mu] = 2 - 3 * wound + (4 + 9 * high) * arc - 3 * dead; o[c.mf] = -2 - 3 * wound; o[c.p0] = 0.1 * wound; o[c.p1] = -0.03 - 0.1 * wound; o[c.p2] = 0.18 - 0.14 * wound + 0.22 * high * arc; o[c.p3] = 0.06 - 0.2 * wound + (0.15 + 0.35 * high) * arc - 0.16 * dead; o[c.up] = -7.5 - 2.5 * wound + (1 + 3 * high) * arc - 2 * dead; /* the neck lifts him, the chest stays low between the paws */ o[c.fwd] = -2 - 4 * wound + 2 * arc; o[c.jaw] = 0.03; o[c.bw] = 1;
  }
  /* Pull number n of a meal of N, k through it: another side, another depth, another effort and another place each time, from the number and the body alone. Small prey gives less to lean into. Says how braced he is, 0 to 1. */
  function pull(o, n, id, k, N) {
    const r = (j) => noise(id * 0.731 + n * 1.618 + j * 7.13), side = ((n + id) & 1 ? -1 : 1) * (r(1) < 0.22 ? -1 : 1), deep = (0.74 + 0.5 * r(2)) * (N < 4 ? 0.65 : 1), hard = r(3), wide = side * (0.55 + 0.8 * r(4));
    for (const j of [c.y, c.hy, c.ny, c.rl, c.lt, c.mx]) o[j] *= wide; for (const j of [c.p0, c.fwd, c.mf]) o[j] *= deep; const bite = o[c.bw]; o[c.mx] += (r(5) - 0.5) * 18 * bite; o[c.mf] += (r(6) - 0.5) * 11 * bite; o[c.ny] += (r(7) - 0.5) * 0.14 * bite;
    const strain = smooth(0.3, 0.45, k) * (1 - smooth(0.54, 0.6, k)) * (0.4 + hard); o[c.up] += strain * sin(k * (54 + 10 * hard)) * 0.7; o[c.ny] += strain * sin(k * 43 + 1) * 0.04; o[c.rl] += strain * sin(k * 37) * 0.05;
    return smooth(0.16, 0.36, k) * (1 - smooth(0.58, 0.8, k)) * min(1, deep);
  }
  /* Over an edge: 0 to 1 catch, 1 to 2 swing, 2 to 3 kick, 3 to 4 chest, 4 to 5 legs. Hips: out from the wall and below the edge, then the steepness of hips, chest, neck and head. */
  const EDGE = [[0, 30, 50, 0.95, 1.10, 1.05, 0.80], [0.9, 31, 60, 1.02, 1.30, 1.20, 1.0], [1.45, 12, 62, 1.72, 1.66, 1.36, 1.12], [2, 16, 61, 1.45, 1.57, 1.32, 1.10], [2.35, 17, 55, 1.40, 1.52, 1.25, 1.0], [3, 16, 42, 1.36, 1.38, 1.05, 0.75], [3.5, 17, 23, 1.12, 0.98, 0.75, 0.35], [4, 12, 6, 0.78, 0.48, 0.55, 0.10], [4.28, 7, -13, 0.52, 0.24, 0.20, -0.02], [4.55, 0, -24, 0.40, 0.16, -0.10, -0.10], [5, -7, -30, 0.45, 0.20, -0.32, -0.20]];
  // each foot meanwhile: out from the wall, below the edge. It lets go, reaches up and digs in again, one after the other; at the end it stands on top.
  const FOOT = [[[0, 46, 80], [0.9, 48, 88], [1.4, 9, 94], [1.6, 2, 93], [2.05, 2, 92], [2.25, 8, 84], [2.45, 2, 76], [3.1, 2, 75], [3.35, 9, 56], [3.6, 2, 37], [4.18, 2, 36], [4.42, 11, 10], [4.62, 0, -3], [4.76, -7, 0], [5, -7, 0]], [[0, 40, 78], [0.9, 42, 88], [1.45, 10, 96], [1.7, 2, 97], [2.45, 2, 96], [2.65, 8, 88], [2.9, 2, 70], [3.5, 2, 69], [3.75, 9, 48], [3.95, 2, 28], [4.4, 2, 27], [4.62, 10, 5], [4.82, -2, -3], [4.95, -7, 0], [5, -7, 0]]];
  // and each paw, once the chest is over: out from the wall and above the edge.
  const PAW = [[[4.2, 0, 1.2], [4.42, -16, 9], [4.65, -33, 0], [5, -33, 0]], [[4.45, 0, 1.2], [4.68, -16, 9], [4.92, -33, 0], [5, -33, 0]]], PHASE = { catch: 0, swing: 1, kick: 2, chest: 3, legs: 4 }, OFFW = [0, 0.5, 0.58, 0.08], OFFH = [0, 0, 0, 0.5];

  // ---- In the air -----------------------------------------------------------------------------------
  /* A leap has a clock of its own, u: 0 when he leaves the ground and 1 when he meets what he will land on, however long that takes. The numbers are read off films of cats and dogs, where every part has its own time:
   * the hind legs push last and trail, the back tips over from nose up to nose down, the front legs unfold from under the chest toward the very place where they will stand.
   * TRUNK: how steep the back lies, along s, which is 1 where it is level, whenever that is: 1 as steep as he left, -1 as steep as he will land.
   * ARM: how far it has gone from folded (0) to reaching for its place (1), and how long the leg is (1 is straight).
   * A hind leg: how far it has come round from lying straight out behind the back toward the belly, in radians, and how long it is. TRAIL: flat over a gap, HANG: in a high leap, TUCK: close over something, UP: at an edge above him. */
  const TRUNK = [[0, 1], [0.2, 0.8], [0.5, 0.42], [1, 0], [1.4, -0.45], [1.7, -0.8], [2, -1]], ARM = [[0, 0, 0.62], [0.1, 0.04, 0.62], [0.22, 0.4, 0.82], [0.38, 0.8, 0.95], [0.6, 1, 0.965], [0.85, 1, 0.965], [1, 1, 0.955]];
  const TRAIL = [[0, 0.14, 0.98], [0.15, 0.16, 0.97], [0.4, 0.34, 0.94], [0.58, 0.55, 0.88], [0.75, 0.85, 0.70], [0.9, 0.95, 0.58], [1, 1.0, 0.58]], HANG = [[0, 0.14, 0.98], [0.12, 0.18, 0.97], [0.28, 0.34, 0.93], [0.5, 1.2, 0.74], [0.7, 1.35, 0.64], [0.88, 1.2, 0.56], [1, 1.15, 0.56]];
  const TUCK = [[0, 0.14, 0.98], [0.2, 0.3, 0.94], [0.4, 1.1, 0.7], [0.6, 1.9, 0.5], [0.85, 1.9, 0.47], [1, 1.5, 0.52]], UP = [[0, 0.14, 0.98], [0.25, 0.16, 0.95], [0.6, 0.5, 0.8], [1, 0.95, 0.66]];
  const FALL = 1000, FORE = BONE.arm + BONE.fore + BONE.paw, HIND = BONE.thigh + BONE.shin + BONE.foot, K2 = new Float64Array(2), K3 = new Float64Array(3), GOAL = [0, 0, 0]; // FALL: gravity, as in the rules

  const T = new Float32Array(NK), Q = new Float32Array(NK), O = frame(), v3 = [0, 0, 0], NOW = new Float64Array(NC), E7 = new Float64Array(7), F3 = new Float64Array(3), mix = (to, w) => { if (w > 0) for (let i = 0; i < NK; i++) T[i] += (to[i] - T[i]) * w; };
  const flip = (a, i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; }, noise = (n) => { const x = sin(n * 127.1 + 3.7) * 43758.5; return x - floor(x); }, chase = (a, b, t) => a + clamp(b - a, -t, t), tiny = (x) => (abs(x) < 1e-5 ? 0 : x);

  class WolfRig {
    constructor() {
      this.X = Float32Array.from(ROWS.low); this.V = new Float32Array(NK); this.B = frame(); this.H = frame(); this.C = frame(); this.N = frame(); this.D = frame(); // the ground it leans over, hips, chest, neck, head
      this.J = [0, 1, 2, 3].map(() => new Float64Array(15)); // hip, knee, hock, ball, toe (or shoulder, elbow, wrist, palm, fingers)
      this.feet = [0, 1, 2, 3].map(() => ({ x: 0, h: 0, y: 0, a: 0, a0: 0, ab: 0, tw: 0, ta: 0, on: false, free: false, s: 0, sx: 0, sh: 0, sy: 0, r: 0, u: 0, f: 0, skip: false, miss: 0, wt: 0, gr: -1e9, gx: 0, gh: 0, gy: 0, ox: 0, oy: 0, lx: 0, ly: 0 /* how steep it is under this paw, to the east and to the south */, ep: 0, key: 0, dx: 0, dh: 0, dy: 0, ex: 0, eh: 0, ey: 0, fl: 0, sl: 1, grab: false, slide: false, sail: false, fell: false, er: 0, eu: 0, ef: 0, ha: 0, op: 0, hop: -1, s0: 0, wx: 0, wh: 0, wy: 0, bx: 0, bh: 0, by: 0, b0: 0, b1: 0, b2: 0, l0: 0, l1: 0, l2: 0, v0: 0, v1: 0, v2: 0, push: 0, px: 0, ph: 0, py: 0 }));
      this.ch = new Float64Array(NC); this.rs = new Float64Array(NC); this.sh = [0, 0, 0]; this.pl = [0, 0, 0]; this.pr = [0, 0, 0]; this.mouth = [0, 0, 0]; // what the blow adds, what is left of the last one, how far the body is pulled, where the victim is, where the jaws are
      this.sky = { on: false, u: 0, v: 0, from: 0, start: 0, up: 0, near: 0, man: 0, go: 0, pace: 2.5, x: 0, h: 0, y: 0, first: 2, row: new Float32Array(NK) }; this.leaps = 0; // the flight he is in: see flight()
      this.ph = 0; this.lead = 1; this.time = 0; this.br = 0; this.side = 1; this.bz = 0; this.fallV = 0; this.lx = this.ly = this.lz = 0; this.gf = 0; this.acts = 0; this.past = []; this.whips = { n: -1, t: 0, v: 5, now: [0, 0, 0], from: [0, 0, 0] }; this.reset();
    }
    reset() {
      this.fresh = true; this.tab = null; this.an = 0; this.tau = 9; this.lt = -1; this.sub = 0; this.sit = this.go = this.squash = this.squashV = this.dip = this.dipV = this.late = this.lateF = this.hit = this.push = this.v0 = this.big = this.bst = this.sp0 = this.dl = this.mv = this.pw = this.rch = this.calm = this.lk = this.lkp = this.lean = this.curl = this.back = this.jw = this.stoop = this.run = this.coil = this.tense = this.full = this.snap = this.fly = this.brk = this.wait = this.did = this.bk = this.da = this.gl = this.gd = this.sk = this.scr = this.cuh = this.ld = this.strain = this.land = this.lateH = this.lift = 0; this.gli = this.sky.on = false; this.weight = 0; this.down = 9; this.doing = null;
      this.lo = 1; this.front = 1; this.gnd = 1; this.pitch = this.cant = 0; this.wasAir = this.wasG = this.onWall = false; this.from = 0; this.ch.fill(0); this.rs.fill(0); this.sh.fill(0); this.pl.fill(0);
    }
    /* Reads the blow, the meal or the grip off the rules' own seconds and puts what it adds into this.ch, right hand first. When one gives way to another, what differs fades instead of jumping. */
    act(A, dt, cut, ca, sa) {
      const a = A.atk, { ch, rs } = this; let tab = null, t = 0, an = 0, side = 1, clock = -1;
      if (a) { const two = a.k === 'claw' && a.n === 2, n0 = this.lt, W = (two ? WHEN.claw2 : WHEN[a.k]) || W0, w = a.wind === undefined ? W[0] : a.wind, o = a.over === undefined ? W[1] : a.over, e = a.end === undefined ? W[2] : a.end; tab = two ? BLOW.claw2 : BLOW[a.k] || BLOW.claw; clock = a.t; an = a.n || 0;
        if (a.k === 'claw' && !two) { const v = a.v === undefined ? (an ? 0 : 1) : a.v & 3; tab = SWIPE[v]; an = an * 4 + v; if (v & 1) side = -1; } this.sub = a.t !== this.lt ? 0 : min(this.sub + dt, 1 / 60); t = a.t + this.sub; if (a.chomp) { tab = BLOW.chomp; t = clamp((t - (a.at || 0)) / max(0.01, e - (a.at || 0)), 0, 1); } else {
        t = t < w ? t / w : t < o ? 1 + (t - w) / (o - w) : 2 + min(1, (t - o) / max(0.01, e - o)); // what ends on the ground waits for the ground, and what ends on somebody for him
        if (t > 1 && (a.k === 'slam' || a.k === 'pounce' || a.k === 'drop')) { if (a.k === 'slam') { if (!A.on) t = min(t, 1.3); } else if (!A.on) t = max(t, a.hit ? 1.9 : 1 + 0.75 * sat(0.5 - A.vz / 450)); if (tab === this.tab && a.t >= n0) t = max(this.tau, min(t, max(1, this.tau) + dt * 14)); } } }
      else if (A.eat) { const e = A.eat, N = e.total, id = e.id || 0, P = WW.FN.pull; clock = e.t; this.sub = e.t !== this.lt ? 0 : min(this.sub + dt, 1 / 60); const at = min(N, e.t + this.sub); if (N < 1.7) { tab = BLOW.snack; t = at / N; an = id; if (id & 1) side = -1; } else { const n = floor(at / P + 1e-9); tab = BLOW.pull; t = at < N - 1e-9 ? max(0, at / P - n) : 0; an = id * 64 + n; } } // a mouthful goes down whole, the rest in pulls
      else if (A.pin) tab = BLOW.pin; else if (A.grip) tab = BLOW.grip;
      else if (this.doing) { tab = this.doing; t = clock = this.did / tab.secs; an = this.acts; side = an & 1 ? -1 : 1; }
      const W = a && a.whip && (a.beat === 'shake' || a.k === 'shake') ? a.whip : null; if (W) an += 64; else if (this.whips.n !== -1) { this.whips.n = -1; this.whips.now.fill(0); }
      this.strain = 0; if (tab) { at(tab.K, t, NOW); if (W) whip(this, W, a.id || 0, NOW, a.per); if (tab === BLOW.pull) this.strain = pull(NOW, an & 63, A.eat.id || 0, t, A.eat.total); if (this.run > 0 && tab.hands) for (const j of DOWN) if (NOW[j] < 0) NOW[j] *= 1 - 0.55 * this.run; /* on the run he is low already */ if (side < 0) { NOW[c.lt] *= -1; NOW[c.y] *= -1; NOW[c.hy] *= -1; NOW[c.ny] *= -1; NOW[c.rl] *= -1; NOW[c.mx] *= -1; NOW[c.sp] *= -1; for (let i = 0; i < 3; i++) flip(NOW, c.ar + i, c.br + i); } } else { NOW.fill(0); for (let j = c.ar; j < NC; j++) NOW[j] = ch[j] - rs[j]; }
      this.brace = !!W || this.strain > 0.75 || (!a && !!A.eat && !!this.tab && this.tab !== BLOW.pull);
      if (tab !== this.tab || an !== this.an || (tab && clock < this.lt)) {
        const grip = this.tab && this.tab.hands; if (tab && tab.hands && !grip) for (let i = 2; i < 4; i++) { const f = this.feet[i], J = this.J[i], o = i === 3 ? c.ar : c.br, s = i === 3 ? 1 : -1, dx = f.x - J[0], dy = f.y - J[2]; ch[o] = (dy * ca - dx * sa) * s; ch[o + 1] = f.h - J[1]; ch[o + 2] = dx * ca + dy * sa; }
        for (let j = 1; j < NC; j++) rs[j] = cut ? 0 : ch[j] - NOW[j]; rs[c.sp] = wrap(rs[c.sp]); for (let j = c.lr; j < NC; j++) if (!this.tab) rs[j] = 0; this.tab = tab; this.an = an;
      }
      this.lt = clock; this.tau = tab ? t : 9; this.side = side; const e = exp(-15 * dt); for (let j = 1; j < NC; j++) { rs[j] = tiny(rs[j] * e); ch[j] = NOW[j] + rs[j]; }
      if (A.prey) { const p = this.pr, q = A.prey; p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } this.pw = cut ? (A.prey ? 1 : 0) : this.pw + ((A.prey ? 1 : 0) - this.pw) * (1 - exp(-18 * dt)); { const lies = this.tab && this.tab.stoop && A.atk && A.prey && this.pr[1] - A.z < 24 ? 1 : 0; this.stoop = cut ? lies : this.stoop + (lies - this.stoop) * (1 - exp(-16 * dt)); }
    }
    /* Nothing has happened for six to ten seconds: he does something of his own accord, and each thing once before any of them comes again. Whatever happens next ends it. */
    rest(A, dt) {
      const free = A.ease > 0 && A.mode === 'ground' && A.on && A.speed < 6 && A.low > 0.95 && !(A.charge > 0) && !(A.power > 0) && !(A.crouch > 0) && !(A.stun > 0) && !(A.howl > 0) && !A.atk && !A.eat && !A.grip && !A.pin && this.sit < 0.05; this.brk = max(0, this.brk - dt);
      if (!free) { if (this.doing) this.brk = 0.25; this.doing = null; this.wait = 0; return; }
      if (this.doing) { this.did += dt; if (this.did >= this.doing.secs) { this.doing = null; this.wait = 0; } return; }
      this.wait += dt; if (this.wait < 6 + 4 * noise(this.acts + 0.4)) return; const left = () => REST_ACTS.filter((q) => (A.ease > 1 || q.calm) && !this.past.includes(q)); let l = left(); if (!l.length) { this.past.splice(0, this.past.length - 1); l = left(); } this.acts++; this.doing = (this.only && REST_ACTS.find((q) => q.name === this.only)) || l[floor(noise(this.acts + 0.1) * l.length)]; this.did = 0; this.past.push(this.doing);
    }
    /* A: x, y, z, a heading, speed, turn, moved (since the last call), dir the way it moves measured from its heading, glide (seconds it has been sliding round a corner, 0 when the paws hold) and slip (how far its nose is ahead of the way it goes, right is more), go [dx, dh, dy] unit way it moves on a wall, in a hop how far he still has to go, mode ground|air|wall|hang|pull|grab|dodge|eat|change|dead, on (its feet are on something),
     * low, rear, brake, charge, power, level, crouch, sprint, vz, atk (p.attack), eat (p.eat), grip (somebody hangs in its jaws), prey [x, h, y] where to bite or null, g (p.grab), reach (p.reach), hop (p.hop), wd to the wall, edge height, t of the pull or the hop,
     * change 0..1, howl 0..1, stun, slope and across how steep the roof under it goes up ahead and to the right, up how far it went up along that roof since the last call, ride [dx, dy] of what it stands on, drag (p.drag), ease 0..2 (may he do something of his own accord: 1 only quietly). floor(x, y) gives the ground under a paw. */
    solve(A, dt, floorAt) {
      const { X, V, B, H, C, N, D, ch } = this, mode = A.mode, v = A.speed, w = A.turn, air = mode === 'air', wall = mode === 'wall', hang = mode === 'hang', grab = mode === 'grab', vault = mode === 'vault', eat = mode === 'eat', cut = this.fresh, g = grab || hang ? A.g : null, ca0 = cos(A.a), sa0 = sin(A.a); this.time += dt; const now = this.time;
      this.rest(A, dt); this.act(A, dt, cut, ca0, sa0); const tab = this.tab, tau = this.tau, sky = this.sky, sails = air && !!A.land && (cut ? A.low : this.lo) > 0.5, leaps = sails && (tab === BLOW.pounce || tab === BLOW.drop) /* at somebody: a flight like any other, only that it ends on him */, hands = !leaps && !!(tab && tab.hands && tau < 2.85), kick = !leaps && !!(tab && tab.legs && tau > tab.legs[0] && tau < tab.legs[1]), blow = tab && A.atk ? 1 - smooth(2.2, 3, tau) : tab ? 1 : 0, mine = this.doing, itch = mine && mine.leg !== undefined && tau > 0.2 && tau < 0.82 ? (this.side > 0 ? 1 : 0) : -1;
      this.run = cut ? 0 : chase(this.run, tab && (tab.one || tab === BLOW.claw2) && mode === 'ground' && v > 95 ? (tab.one ? 1 : 0.6) : 0, (hands ? 24 : 9) * dt); const run = this.run, both = !(tab && tab.one && run > 0.5), arm = this.side > 0 ? 3 : 2; // a claw on the run: one paw strikes, the other three go on running
      this.gnd += ((A.on ? 1 : 0) - this.gnd) * (cut ? 1 : 1 - exp(-20 * dt));

      // --- up on two legs, down on four: the body takes its time, unless there is a blow to strike
      const tall = !!(mine && mine.up && tau > mine.up[0] && tau < mine.up[1]), goal = tall ? 0 : tab && tab.down ? 1 : A.low, quick = hands || (tab && tab.down) || A.rear > 0.01 || mode !== 'ground' || this.brk > 0 ? 15 : mine ? (tall ? 2.6 : 5.5) : 4.2, gap = goal - this.lo, lo0 = this.lo; if (cut) this.lo = goal; else { this.lo = chase(this.lo, goal, quick * dt); this.dl += ((abs(gap) > 0.01 ? Math.sign(gap) : 0) - this.dl) * (1 - exp(-14 * dt)); } const low = this.lo;
      if (mine && mine.up && lo0 < 1 && low >= 1) { this.dipV -= 330; this.late = 0.05; this.lateF = 460; this.hit = 0.6; } // back on to his front paws, with all he weighs, and not before they are there

      // --- coming down, sitting back into a stop, pushing off
      if (air && !this.wasAir) { this.big = sat((A.vz - 260) / 330); this.fly = 0; } this.fly += dt; if (!air && this.wasAir && (mode === 'ground' || eat)) { const f = clamp(-this.fallV, 0, 760), h = sat((f - 300) / 300); if (low > 0.4) { this.dipV -= f * 0.34; this.late = 0.05; this.lateF = f; } else this.squashV -= f * 0.42;
        if (sky.on) { this.down = 0; this.weight = smooth(60, 200, f) * lerp(0.75, 0.9, smooth(300, 620, f)); this.land = 1.7; this.lead = sky.first === 2 ? 1 : -1; this.ph = 0.465; sky.pace = lerp(2.5, 3.9, h * (1 - smooth(60, 300, v))) /* strides a second, at least: the harder he comes down on the spot, the sooner his hind legs must be there */; this.late = 0.5 / max(v / (58 + 0.215 * v), sky.pace); this.lateH = h; sky.go = v > 14 ? 1 : 0; this.feet[0].skip = this.feet[1].skip = true; /* the hind legs are still on their way, however long they stand at this speed */ } else this.hit = h; } this.wasAir = air; if (air) this.fallV = A.vz; if (!sails) sky.on = false; // out of a leap the first front paw has just touched the ground, and the gallop goes on from there
      if (this.late > 0 && (this.late -= dt) <= 0) { this.squashV -= this.lateF * 0.24; this.hit = max(this.hit, this.lateH); this.lateH = 0; } // front paws take it first, then the haunches
      this.hit = max(0, this.hit - dt * 3.0); this.sit = A.brake > this.sit ? min(A.brake, this.sit + dt * 12) : max(A.brake, this.sit - dt * (v > 40 ? 9 : this.sit > 0.75 ? 1.6 : 4.5)); const hard = smooth(35, 190, v); /* how much of the stop is still a slide: he braces while he is fast and settles as he slows */ if (mode !== 'ground') this.sit = max(0, this.sit - dt * 12);
      const acc = dt > 0 ? clamp((v - this.v0) / dt, -700, 700) : 0; const goes = mode === 'ground' && !cut && acc > 150 && v < 100 && v > 4 && !A.glide && !hands && !kick; this.ld += ((goes ? 1 : 0) - this.ld) * (1 - exp(-(goes ? 24 : 7) * dt)); /* he sinks onto his haunches first, and the push comes out of them */ this.v0 = v; this.push += ((mode === 'ground' ? acc / 700 : 0) - this.push) * (1 - exp(-13 * dt)); const sit = this.sit, sink = sat(-this.push * 1.7) * low * (1 - sit) * (1 - this.gd),
        // sliding round a corner: how much (gd), to which side and how far (sk, -1 to 1), and where the scrabbling paws are (scr). When they grip, a jolt goes through him, front first
        glide = !!A.glide && mode === 'ground' && low > 0.5; if (this.gli && !glide && mode === 'ground' && v > 40 && !cut) { this.dipV -= 105; this.squashV -= 70; } this.gli = glide; this.gd += ((glide ? 1 : 0) - this.gd) * (cut ? 1 : 1 - exp(-(glide ? 20 : 12) * dt)); this.sk += ((glide ? clamp((A.slip + w * 0.05) / 0.5, -1, 1) : 0) - this.sk) * (cut ? 1 : 1 - exp(-15 * dt)); this.scr = (this.scr + dt * (4.9 + 1.7 * abs(this.sk))) % 1; const gd = this.gd, sk = this.sk,
        spr = A.sprint || 0, off = mode === 'ground' && !hands && v > 20 && (spr > this.sp0 + 1e-4 || (this.push > 0.4 && v < 260)) ? 1 : 0; this.sp0 = spr; this.bst += (off - this.bst) * (1 - exp(-(off ? 13 : 5) * dt)); const bst = this.bst * low;

      // --- crouching for a leap. The body goes down at once, and then only the tension grows: it takes the gallop out of the back, whatever the paws do. At full charge he drops a little deeper, shows his teeth, once
      const ch1 = mode === 'ground' ? A.charge || 0 : 0; this.coil += (smooth(0, 0.2, ch1) - this.coil) * (cut ? 1 : 1 - exp(-(ch1 > 0 ? 22 : air ? 26 : 9) * dt)); this.tense += (ch1 - this.tense) * (cut ? 1 : 1 - exp(-(ch1 > 0 ? 18 : 9) * dt)); const top = ch1 > 0.995; if (top && this.full === 0 && !cut) { this.squashV -= 62; this.snap = 1; } this.snap = max(0, this.snap - dt * 3.2); this.full = top ? min(1, this.full + dt * 14) : max(0, this.full - dt * 9);

      // --- how it wants to hold itself
      T.set(ROWS.up); mix(ROWS.upRun, smooth(50, 180, v)); if (low > 0) { Q.set(T); T.set(ROWS.low); mix(ROWS.lowRun, smooth(110, 360, v)); for (let i = 0; i < NK; i++) T[i] = lerp(Q[i], T[i], smooth(0, 1, low)); }
      const mid = 4 * low * (1 - low); mix(ROWS.heave, mid * max(0, -this.dl) * 0.95); mix(ROWS.plunge, mid * max(0, this.dl) * 0.9); // getting up is a heave off the front paws, going down is a fall forward onto them
      mix(ROWS.sneak, A.crouch * (1 - low)); if (A.crouch * low > 0) { const q = A.crouch * low; T[K.hip] -= 9 * q; T[K.p0] -= 0.16 * q; T[K.p1] -= 0.12 * q; T[K.p2] += 0.10 * q; T[K.p3] += 0.10 * q; T[K.el] += 0.5 * q; T[K.kn] += 0.4 * q; T[K.ear] += 0.5 * q; } const over = 1 - 0.7 * sat(-(A.slope || 0)) /* facing down a roof he does not crouch to set off: his belly would be in the tiles */; mix(ROWS.burst, bst * 0.85 * (1 - gd) * over); mix(ROWS.load, this.ld * low * (1 - sit) * over); mix(ROWS.sit, sit); mix(ROWS.brace, sit * hard); if (A.deep > 22) mix(ROWS.swim, smooth(22, 40, A.deep) * low); if (sink > 0.01) { T[K.p0] += 0.24 * sink; T[K.p1] += 0.1 * sink; T[K.p2] += 0.16 * sink; T[K.hx] -= 5 * sink; T[K.hip] -= 9 * sink; T[K.kn] += 0.3 * sink; } mix(ROWS.slide, gd * low); const cg = this.coil; mix(ROWS.coil, cg * (0.62 + 0.38 * this.tense)); if (this.full > 0) { T[K.ear] += 0.15 * this.full; T[K.jaw] = lerp(T[K.jaw], 0.34, this.full); T[K.hip] -= 1.5 * this.full; } mix(ROWS.gather, this.hit * 0.8); if (A.power > 0) { mix(ROWS.power, smooth(0, 0.15, A.power)); T[K.hip] -= 2.2 * A.level; T[K.jaw] += 0.12 * A.level; }
      let fq = 13 + 6 * low + (low > 0.02 && low < 0.98 ? 5 : 0); if (sit > 0.02 || gd > 0.02) fq = 21; else if (this.ld > 0.02 && low > 0.9) fq = 28; else if (sink > 0.02) fq = 24; if (A.power > 0) fq = 16; if (A.stun > 0) mix(ROWS.reel, 0.9);
      if (air) { Q.set(T); T.set(ROWS.top); mix(ROWS.rise, smooth(40, 380, A.vz)); mix(ROWS.fall, smooth(-60, -360, A.vz)); const b = max(this.big, smooth(-200, -420, A.vz)); if (b < 1) { const to = ROWS.hop; for (let i = 0; i < NK; i++) T[i] = lerp(lerp(to[i], Q[i], i < 6 ? low * 0.8 : 0), T[i], b); } mix(ROWS.rise, this.rch * 0.7); fq = 15 + 11 * (1 - smooth(0.05, 0.16, this.fly)); if (sails) { this.flight(A, dt, floorAt); mix(sky.row, smooth(0.5, 0.95, low)); } }
      if (mode === 'swim') { this.pull4 = ((this.pull4 || 0) + dt * (0.55 + v / 150)) % 1; T.set(ROWS.dive); const up = clamp(A.vz / 170, -1, 1) * (1 - 0.5 * smooth(40, 180, v)), z = sin(TAU * this.pull4); T[K.p0] += 0.62 * up; T[K.p1] += 0.5 * up; T[K.p2] += 0.3 * up; T[K.hip] -= 13 * up; T[K.roll] += 0.09 * z; T[K.p0] += 0.03 * sin(2 * TAU * this.pull4); fq = 9; }
      if (mode === 'dodge') { T.set(ROWS.dodge); const u = A.t, lift = sin(PI * u); T[K.hip] += 11 * lift; if (A.hop) { const f = A.hop.ahead; T[K.p0] += f > 0 ? 0.12 * f * cos(PI * u) : -0.34 * f * (1 - u * 0.8); T[K.p1] += f > 0 ? 0.16 * f * cos(PI * u) : -0.40 * f * (1 - u); } fq = 26; }
      if (wall) { T.set(ROWS.wall); T[K.hx] = A.wd - 17; fq = 16; } if (hang) { T.set(ROWS.hang); T[K.hx] = A.wd - 16; T[K.hip] = A.edge - A.z - 61; fq = 15; }
      let gu = 0, gb = 0; if (grab) { // the body hangs from the edge, wherever the rules have got to with it
        if (this.wasG !== 2) this.gf = floorAt(A.x + g.nx * 4, A.y + g.ny * 4); gu = PHASE[g.phase] + sat(g.t); if (this.wasG !== 2) this.from = this.onWall ? 2.7 : 0; gb = !this.from || gu > 4 ? gu : gu < 3 ? lerp(this.from, 3.2, gu / 3) : lerp(3.2, 4, gu - 3); at(EDGE, gb, E7); T.set(ROWS.hang); const room = max(18, g.z - this.gf - 22), tall = E7[2], hh = min(tall, room), s = sat((tall - hh) / 22); T[K.hx] = A.wd - E7[1] - s * 6; T[K.hip] = g.z - A.z - hh;
        for (let i = 0; i < 4; i++) T[K.p0 + i] = E7[3 + i]; T[K.p0] = lerp(T[K.p0], 0.62, s); T[K.p1] = lerp(T[K.p1], 0.66, s); T[K.p2] = lerp(T[K.p2], 1.15, s); T[K.p3] = lerp(T[K.p3], 0.75, s); T[K.kn] = lerp(0.8, 1.9, smooth(2.6, 3.7, gu)) * (1 - smooth(4.5, 5, gu) * 0.7); T[K.el] = lerp(0.7, 1.5, smooth(2.4, 3.6, gu)) * (1 - smooth(4, 5, gu) * 0.6); T[K.jaw] = 0.2; fq = gu > 4 ? 28 : 24; T[K.hip] += max(0, -A.wd) * (A.slope || 0) * smooth(3.3, 4.7, gu); // up there the roof goes on rising under him
      }
      if (vault) { gu = PHASE[A.g.phase] + sat(A.g.t); T.set(ROWS.vault); const o = smooth(2.4, 5, gu); T[K.p0] = lerp(0.30, -0.24, o); T[K.p1] = lerp(0.26, -0.34, o); T[K.p2] = lerp(0.36, 0.5, o); T[K.hip] = lerp(27, 31, smooth(0, 3, gu)); T[K.fu] -= 6 * smooth(4, 5, gu); T[K.ff] -= 12 * smooth(3.6, 5, gu); fq = 22; }
      if (mode === 'pull') { T.set(ROWS.hang); T[K.hip] = clamp(A.edge - A.z - 48, -4, 26); mix(ROWS.over, smooth(0.15, 0.6, A.t)); mix(low > 0.5 ? ROWS.low : ROWS.up, smooth(0.8, 1, A.t) * 0.5); fq = 24; }
      if (mode === 'dead') { T.set(ROWS.dead); fq = 8; } if (tab && mode !== 'dead' && !g && !wall && !leaps) { if (tab.row) mix(ROWS[tab.row], tab.row === 'drag' ? 0.85 * low : tab.up ? 1 - low : blow); if (run > 0) mix(ROWS.rake, blow * run * low); if (this.stoop > 0.01) mix(ROWS.stoop, this.stoop * blow * (1 - run)); fq = (tab.up && tau > tab.up[1] ? 25 : tab.fq) || (eat ? 20 : tab.row === 'drag' ? 14 : 26); if (A.drag) { mix(ROWS.haul, low); mix(ROWS.tug, low * this.bk); T[K.hx] -= 8 * abs(this.da); } } else if (this.brk > 0) fq = max(fq, 28); if (eat && this.strain > 0) mix(ROWS.tug, min(1, this.strain) * low); if (A.howl > 0) mix(ROWS.howl, A.howl);
      if (mode === 'change') { mix(ROWS.clench, sin(PI * sat(A.change * 1.15)) ** 0.7); mix(ROWS.howl, smooth(0.72, 1, A.change)); fq = 10; }
      const sank = A.z - this.lz; if (g && this.wasG && !cut) { X[K.hip] -= sank; X[K.hx] += (A.x - this.lx) * g.nx + (A.y - this.ly) * g.ny; } this.wasG = g ? (grab ? 2 : 1) : 0; this.onWall = wall; this.lx = A.x; this.ly = A.y; this.lz = A.z; // it hangs from the wall, not from where the rules have it
      for (let i = 0; i < NK; i++) { if (cut) { X[i] = T[i]; V[i] = 0; continue; } const f = i === K.jaw || i === K.ear ? 26 : fq, e = exp(-f * dt), d = X[i] - T[i], q = (V[i] + f * d) * dt; X[i] = T[i] + (d + q) * e; V[i] = (V[i] - f * q) * e; }
      if (dt > 0) { const n = 3, h = min(dt, 0.05) / n; for (let i = 0; i < n; i++) { this.squashV += (-260 * this.squash - 21 * this.squashV) * h; this.squash += this.squashV * h; this.dipV += (-230 * this.dip - 20 * this.dipV) * h; this.dip += this.dipV * h; } this.squash = clamp(this.squash, -11, 6); this.dip = clamp(this.dip, -10, 5); }

      // --- the stride, by distance. Slow it walks (four beats), then trots (diagonal pairs), then gallops
      if (A.dir || abs(this.mv) > 0.001) this.mv = wrap(this.mv + wrap((A.dir || 0) - this.mv) * (cut ? 1 : 1 - exp(-11 * dt))); const mv = this.mv, across = abs(sin(mv)) + (cos(mv) < 0 ? 0.6 : 0);
      const hill = wall || hang ? 0 : sat(abs(Math.tan(this.pitch))) * low; /* on a slope he takes shorter steps: a long one folds the leg that is uphill up to his belly and pulls the other one straight */
      const moving = v > 14 && (mode === 'ground' || wall || hang) && sit < 0.3 && !kick && !glide, gal = low * max(smooth(245, 340, v), bst * smooth(30, 110, v), sat(this.land)) * (1 - sat(across)), L = wall ? lerp(58, A.go[1] > 0 ? 77 : 122, abs(A.go[1])) : hang ? 40 : lerp(54 + 0.34 * v, 58 + 0.215 * v, low) * (1 - 0.36 * sat(across)) * (1 - 0.26 * cg) * (A.drag ? 0.72 : 1) * (1 - 0.24 * hill), S = min((wall ? 0.5 : 0.64) * L, (wall ? 38 : lerp(44, 41, low)) * (1 - 0.3 * sat(across)) * (1 - 0.42 * hill)), Z = S / L, dph = !moving ? 0 : wall && A.claw >= 0 ? min(4 * dt, (((A.claw - this.ph) % 1) + 1) % 1) % 0.9 : max(A.moved / L, this.land > 1.17 ? sky.pace * dt : 0);
      this.ph = (this.ph + dph) % 1; this.land = max(0, this.land - (moving ? dph : 3 * dt)); sky.go = chase(sky.go, moving ? 1 : 0, 6 * dt); const ph = this.ph, ge = 1 - exp(-(air ? 26 : 10) * dt); this.go += ((moving ? 1 : 0) - this.go) * (cut ? 1 : ge); if (abs(w) > 0.7 && gal > 0.2) this.lead += (Math.sign(w) - this.lead) * (1 - exp(-7 * dt));
      const down = this.dl < -0.2 ? low > 0.62 : low > 0.35, front = (((down || A.charge > 0.02 || sit > 0.2 || this.hit > 0.15) && mode === 'ground' && (!hands || !both) && !(A.power > 0)) || eat || (sails && !hands)) && !(kick && tab.hands); this.front += ((front ? 1 : 0) - this.front) * (cut ? 1 : 1 - exp(-16 * dt));
      this.gl += (gal * (1 - (tab === BLOW.claw2 ? 1 : 0.45 * run) * blow) - this.gl) * (cut ? 1 : 1 - exp(-30 * dt)); /* how much of the gallop his back shows: less under a claw, none when he comes down with both */ const go = this.go * (1 - 0.88 * cg), G = this.gl * go, up = go * (1 - low) * (wall || hang ? 0 : 1), st = sin(TAU * (ph - Z / 2 + 0.25)), ct = cos(TAU * ph), cv = go * low * (1 - gal), tr = smooth(80, 150, v), wk = cv * (1 - tr), trot = cv * tr, o2 = lerp(0.28, 0.5, tr), cf = cos(TAU * (ph - o2)), sf = sin(TAU * (ph - o2 - Z / 2 + 0.25)), c4 = cos(2 * TAU * (ph - Z / 2));
      // out of a leap his weight sinks between the shoulder blades first, over stiff hands, and only then the back rounds and brings the hind legs in. heavy: how deep that is just now
      this.down += dt; const w0 = lerp(0.115, 0.085, smooth(150, 400, v)), heavy = this.weight * smooth(0, w0, this.down) * (1 - smooth(w0 * 1.15, w0 * 3, this.down)), yet = 1 - 0.8 * sat(this.weight * 3) * (1 - smooth(w0 * 0.8, w0 * 2.3, this.down));
      const gath = G * cos(TAU * (ph + 0.04)) * yet, rock = G * cos(TAU * (ph - 0.23)), hop = G * cos(TAU * (ph - 0.95)) * yet, bob = (up * smooth(60, 160, v) * -2.0 + up * (1 - smooth(60, 160, v)) * 1.1 - trot * 2.1) * c4 - wk * 1.0 * c4; // back arched, nose up, off the ground

      // --- standing about: it breathes, puts its weight from one side to the other, and looks around
      const still = mode === 'ground' && v < 6 && !tab && !(A.charge > 0) && !(A.power > 0) && sit < 0.05 && low > 0.95 ? 1 : 0; this.calm += (still - this.calm) * (cut ? 1 : 1 - exp(-(still ? 2.2 : 12) * dt)); const calm = this.calm, n0 = floor(now / 2.6), le = 1 - exp(-9 * dt), own = calm * (1 - (A.near || 0)); // own: he looks about of himself, unless something holds his eye (near)
      this.lk += ((noise(n0) > 0.35 ? (noise(n0 + 0.5) - 0.5) * 1.5 : 0) * own - this.lk) * (1 - exp(-4.5 * dt)); this.lkp += ((noise(n0 + 0.2) > 0.72 ? -0.55 : (noise(n0 + 0.7) - 0.5) * 0.24) * own - this.lkp) * (1 - exp(-3.6 * dt)); const shift = calm * (sin(now * 0.62) + 0.5 * sin(now * 0.29 + 1)) * 1.3, twitch = calm * smooth(0.94, 1, sin(now * 1.9 + sin(now * 0.7) * 2));
      this.br = (this.br + dt * (2.1 + 7 * smooth(200, 440, v))) % TAU; const breath = sin(this.br) * (1 - G);

      // --- the spine, hips first. It leans into a turn over its paws, and the head leads
      const wantLean = mode === 'ground' ? clamp(w * v * 0.00034 * (1 - 0.5 * gd) + sk * lerp(0.12, 0.46, smooth(60, 260, v)), -0.56, 0.56) * (1 - sit) : mode === 'dodge' ? A.side * 0.34 * (1 - 1.6 * A.t) : sails ? clamp(w * v * 0.00026, -0.36, 0.36) * (1 - smooth(0.6, 0.95, sky.u)) /* out of a turn he flies leaning into it, and is level again when he comes down */ : 0, curl = (mode === 'ground' || sails) && (!tab || run > 0.5) ? clamp(w, -7, 7) * (0.03 + 0.035 * low) * (1 - 0.6 * gd) + sk * 0.24 : 0; this.lean += (wantLean - this.lean) * (cut ? 1 : le); this.curl += (curl - this.curl) * (cut ? 1 : 1 - exp(-13 * dt)); this.cuh += (curl - this.cuh) * (cut ? 1 : 1 - exp(-26 * dt)); // the head is there first, the shoulders follow, the hips come last
      const bz = cut || abs(A.z - this.bz) > 40 || (mode !== 'ground' && !eat) || this.down <= dt ? A.z : this.bz + (A.up || 0) + (A.z - this.bz - (A.up || 0)) * (1 - exp(-22 * dt)); this.bz = bz; /* a step he takes a little later than the rules do, a slope at once, or he would run up a roof with his belly in it */ const spin = ch[c.sp] + sk * gd * 0.34 * smooth(60, 260, v); /* in a drift he turns round his shoulders: the nose into the corner, the hind end out of it */ ground(O, A.x, bz, A.y, A.a); orient(B, O, spin, 0, this.lean); B[0] = O[0]; B[1] = O[1]; B[2] = O[2]; const ca = cos(A.a + spin), sa = sin(A.a + spin);
      const cu = this.curl, acc2 = this.push * (1 - low) * 0.26, tremble = cg > 0.02 ? cg * (sin(now * (21 + 10 * this.full)) * (0.12 + 0.3 * this.tense) + sin(now * 8.3) * 1.3 * this.tense * (1 - this.full) * (1 - smooth(20, 70, v))) : A.power > 0 ? sin(now * 27) * (0.25 + 0.3 * A.level) : 0, shake = sit * sat(v / 120) * sin(now * 47) * 0.4, dip = (this.dip * 0.02 - 0.34 * heavy) * this.front;
      const roll = X[K.roll] + ch[c.rl] * 0.5, sway = wall ? sin(TAU * ph) * go : 0, hipR = X[K.hip] + bob + hop * 4.4 + this.squash + ch[c.up] * this.gnd + breath * 0.25 - sat(this.push) * low * 1.5 + gd * 0.9 * sin(TAU * 2 * this.scr), hipL = mode === 'ground' && hipR < 18 ? hipR + (18 - hipR) * (mine ? 0.2 : 0.6 - 0.4 * cg) * this.gnd : hipR, hipF = X[K.hx] + gath * 4.6 + ch[c.fwd] + shake - this.push * (1 - low) * 2;
      // dragging: the head goes to where the ankle is, back over the shoulder if he pulls it along behind him. And shaking himself dry: it runs from the nose to the tail
      if (A.drag) { this.bk += (A.drag.back - this.bk) * (1 - exp(-7 * dt)); let z = wrap(atan2(this.pr[2] - A.y, this.pr[0] - A.x) - A.a); if (abs(z) > 2.2 && z * this.da < 0) z = Math.sign(this.da) * abs(z); this.da += (clamp(z, -2.35, 2.35) - this.da) * (1 - exp(-10 * dt)); } else { this.bk = tiny(this.bk * exp(-9 * dt)); this.da = tiny(this.da * exp(-9 * dt)); } const da = this.da, wr = ch[c.wr], wa = now * 33, sniff = ch[c.sn] * smooth(-0.2, 0.3, sin(now * 3.9)) * sin(now * 27);
      const latP = up * -2.2 * st - wk * 1.5 * st + tremble + sway * 2.2 + shift * 0.9 + ch[c.lt] + (hang ? this.back * 3 : 0) - sk * lerp(9, 17, smooth(60, 260, v)) /* his hindquarters swing out, the further the faster */ + gd * 0.7 * sin(TAU * this.scr);
      // on a pitched roof the back lies along it, the hips lower or higher than on the flat, and the head stays nearer to level. Across it he drops the lower shoulder. He goes a little lower too, more so when he moves, and sets his paws a little further uphill, so that a leg reaches the tiles at both ends of a step
      const lies = (mode === 'ground' || eat || mode === 'dodge' ? 1 : 0) * low, le2 = cut ? 1 : 1 - exp(-12 * dt); this.pitch = tiny(this.pitch + (Math.atan(sails ? A.land.slope * smooth(0.6, 0.95, sky.u) : (A.slope || 0) * (grab && A.skin ? smooth(3.3, 4.7, gu) : lies)) * 0.85 - this.pitch) * le2); this.cant = tiny(this.cant + (Math.atan(A.across || 0) * (grab && A.skin ? 0.62 * smooth(0.1, 1.2, gu) : 0.45 * lies) - this.cant) * le2); /* hanging from an edge that goes up to one side, his chest turns with it */ const inc = this.pitch, cant = this.cant, steep = Math.tan(inc), sunk = min(hipL * 0.45, 13 * abs(cant) + abs(steep) * (0.5 + 3 * smooth(20, 90, v)));
      this.lift = hipF * steep - sunk; pt(B, latP, hipL + this.lift, hipF, H, 0); orient(H, B, (up * 0.15 + wk * 0.11 + trot * 0.06) * ct - cu * 0.8 + sway * 0.12 + ch[c.hy], X[K.p0] + inc - low * (abs(cant) * 0.6 + max(0, -inc) * 0.55 + max(0, inc) * 0.16) /* and up a roof he keeps his chest down to it */ /* down a roof or across it his shoulders go lower, or his arms would not reach the tiles */ + gath * 0.44 - rock * 0.15 - acc2 + ch[c.p0] + dip, roll - cant * 0.8 + (up * 0.09 + wk * 0.07) * st - sway * 0.1 + shift * 0.02 + wr * 0.30 * sin(wa - 2));
      pt(H, 0, 0, BONE.spine, C, 0); orient(C, B, -up * 0.20 * ct + (wk * 0.10 + trot * 0.05) * cf + cu * 0.6 + ch[c.y] + da * 0.26 - sway * 0.16 + (hang ? this.back * 0.2 : 0), X[K.p1] + inc - low * (abs(cant) * 0.6 + max(0, -inc) * 0.3 + max(0, inc) * 0.16) - gath * 0.40 - rock * 0.13 + ch[c.p1] - acc2 * 1.2 + breath * 0.016 + dip * 1.2 + trot * 0.03 * c4, roll - cant + wk * 0.06 * sf - cu * 0.25 - shift * 0.03 + wr * 0.36 * sin(wa - 1.1));
      pt(C, 0, 1, BONE.chest, N, 0); orient(N, B, this.cuh * 1.9 + ch[c.y] * 0.35 + ch[c.ny] * 0.6 + da * 0.7 + (A.look + this.lk) * 0.45, X[K.p2] + inc * 0.6 + gath * 0.02 + rock * 0.05 + ch[c.p2] + this.lkp * 0.8 + wk * 0.05 * c4 - dip * 0.8 + sniff * 0.02, roll * 0.9 + ch[c.rl] * 0.3 + wr * 0.5 * sin(wa - 0.5));
      pt(N, 0, 0.5, BONE.neck, D, 0); orient(D, B, this.cuh * 3.1 + ch[c.y] * 0.15 + ch[c.ny] + da + A.look + this.lk, X[K.p3] + inc * 0.25 + rock * 0.02 + ch[c.p3] + this.lkp * 0.6 + breath * 0.012 - wk * 0.03 * c4 + sniff * 0.07, roll * 0.95 + ch[c.rl] * 0.6 + this.lk * 0.12 + wr * 0.68 * sin(wa));
      this.jw += ((tab && tab.prey ? 1 : 0) - this.jw) * (cut ? 1 : 1 - exp(-30 * dt)); this.jaw = clamp(lerp(max(X[K.jaw], ch[c.jaw]), ch[c.jaw], this.jw), 0, 1.1) + G * 0.05 * ct + ch[c.cw] * 0.2 * (1 + sin(now * 18 + 1.4 * sin(now * 4.7))); this.ear = (X[K.ear] + twitch * 0.5) * (1 - (A.near || 0)) + wr * 0.5 * abs(sin(wa)); this.low = this.front;

      // --- the jaws go where he is: what the row leaves over, the body makes good
      let mx = 0, mh = 0, my = 0; pt(D, 0, -1.8, 15, v3, 0); const bw = ch[c.bw] * this.pw; if (bw > 0.001) { const p = this.pr, q = ch[c.mx], f = ch[c.mf]; mx = (p[0] - sa0 * q + ca0 * f - v3[0]) * bw; mh = (p[1] + ch[c.mu] - v3[1]) * bw; my = (p[2] + ca0 * q + sa0 * f - v3[2]) * bw; const l = sqrt(mx * mx + mh * mh + my * my), m = 24; if (l > m) { const q2 = (m + (l - m) * 0.12) / l; mx *= q2; mh *= q2; my *= q2; } mh = max(mh, bz + 12 - H[1]); }
      { const l = this.pl; if (!cut) { const x = mx - l[0], h = mh - l[1], y = my - l[2], d = sqrt(x * x + h * h + y * y), m = 800 * dt; if (d > m) { const q = m / d; mx = l[0] + x * q; mh = l[1] + h * q; my = l[2] + y * q; } } l[0] = tiny(mx); l[1] = tiny(mh); l[2] = tiny(my); if (mx || mh || my) this.pull(mx, mh, my); } // caught or thrown, the other one is somewhere else at once; the wolf gets there as fast as a body can
      // --- and hanging by the arms, it is no further from the edge than they are long
      const sh = this.sh, se = exp(-9 * dt); sh[0] = tiny(sh[0] * se); sh[1] = tiny(sh[1] * se); sh[2] = tiny(sh[2] * se); if (g) for (let n = 0; n < 2; n++) for (let i = 2; i < 4; i++) { const f = this.feet[i]; if (grab ? gu > 4.2 : !f.on) continue; pt(C, (i & 1 ? 1 : -1) * lerp(10.5, 7, this.front), -3, 15, v3, 0); const p = BONE.paw, x = f.x - f.dx * p - v3[0] - sh[0], h = f.h - f.dh * p - v3[1] - sh[1], y = f.y - f.dy * p - v3[2] - sh[2], l = sqrt(x * x + h * h + y * y), m = (BONE.arm + BONE.fore) * 0.965; if (l > m) { const q = (l - m) / l; sh[0] += x * q; sh[1] += h * q; sh[2] += y * q; } }
      if (sh[0] || sh[1] || sh[2]) this.pull(sh[0], sh[1], sh[2]); pt(D, 0, -1.8, 15, this.mouth, 0);

      // --- the limbs
      const F = this.feet, hf0 = X[K.hx] + (mx * ca0 + my * sa0), sf0 = hf0 + BONE.spine * cos(X[K.p0] + inc) + 15 * cos(X[K.p1] + inc) + 3 * sin(X[K.p1] + inc), rate = 1 - exp(-(hands || kick ? 70 : air ? 17 + 50 * this.rch : 22) * dt), wide = lerp(10.5, 7, this.front); let rw = 0;
      if (air && A.reach) { const r = A.reach, dx = r.x - C[0], dy = r.y - C[2], dh = r.z - C[1]; rw = smooth(135, 62, sqrt(dx * dx + dy * dy + dh * dh)); } this.rch += (rw - this.rch) * (cut ? 1 : 1 - exp(-20 * dt));
      const ride = A.ride; for (let i = 0; i < 4; i++) {
        const f = F[i], fr = i > 1, s = i & 1 ? 1 : -1, J = this.J[i]; if (ride && !f.free) { f.x += ride[0]; f.y += ride[1]; f.sx += ride[0]; f.sy += ride[1]; }
        // where the leg hangs from: the shoulder blade slides as the arm goes to and fro
        if (fr) { const sl = f.free ? clamp((f.u + f.f) / 40, -0.6, 1) * 3 : clamp((f.x - A.x) * ca + (f.y - A.y) * sa - sf0 + (wall || hang || grab ? (f.h - C[1]) * 0.12 : 0), -22, 22) * 0.17; f.fl += (sl - f.fl) * (cut ? 1 : 1 - exp(-40 * dt)); pt(C, s * wide, -3, 15 + f.fl, J, 0); } else pt(H, s * 5.6, -2, 1.5, J, 0);
        if (grab || (vault && fr && gu < 3.5)) { // paws on the edge, claws in the wall, each limb over in its turn
          const n = fr ? i - 2 : i; at(fr ? PAW[n] : FOOT[n], fr ? gu : gb, F3); const d = F3[1], o = (fr ? 10 - 5 * smooth(4.2, 4.9, gu) : 8) * s, e0 = A.g; let tx = e0.x + e0.nx * d + e0.ny * o, ty = e0.y + e0.ny * d - e0.nx * o, th = e0.z + (fr ? F3[2] : -F3[2]);
          if (A.skin) { const q = A.skin(e0.x + e0.nx * min(d, 0) + e0.ny * o, e0.y + e0.ny * min(d, 0) - e0.nx * o); if (d <= 0) { tx = q[0]; ty = q[2]; } else if (A.round > 0) { const k = atan2(e0.ny, e0.nx) - clamp(o / A.round, -1.2, 1.2), R = A.round + d; tx = e0.x - e0.nx * A.round + cos(k) * R; ty = e0.y - e0.ny * A.round + sin(k) * R; } /* on both sides of a trunk */ th = q[1] + (fr ? max(0.4, F3[2] - 0.7) : -F3[2]); if (A.bare && !fr && d > 0) { const z = smooth(0, 3, d) * (6 + 3 * sin(now * 3.4 + i * 2.2)); tx += e0.nx * z; ty += e0.ny * z; } } /* every paw has its own place on what he climbs, as high as it is just there; under a limb there is no wall, and his hind legs hang free until they reach it */ else if (gu > 4.3) th = max(th, min(e0.z + 14, floorAt(tx, ty))); if (!fr) th = max(th, this.gf);
          if (!f.grab || cut) { f.grab = true; f.gx = f.x - tx; f.gh = f.h - th; f.gy = f.y - ty; } const e = cut ? 0 : exp(-(fr ? (e0.low ? 90 : 60) : 20) * dt); f.gx *= e; f.gh *= e; f.gy *= e; f.x = tx + f.gx; f.h = th + f.gh; f.y = ty + f.gy; f.a += wrap(A.a - f.a) * (1 - exp(-20 * dt)); f.free = false; f.on = true; f.s = 1; f.miss = 0; f.gr = -1e9;
          if (A.skin && d <= 0.5 && !(A.round > 0)) { const px = e0.x + e0.nx * min(d, 0) + e0.ny * o, py = e0.y + e0.ny * min(d, 0) - e0.nx * o, h0 = A.skin(px, py)[1], r = A.skin(px + e0.ny * 3, py - e0.nx * 3)[1], l = A.skin(px - e0.ny * 3, py + e0.nx * 3)[1], b = A.skin(px - e0.nx * 5, py - e0.ny * 5)[1], k = abs(r - l) > 9 ? 0 : (r - l) / 6, m = abs(b - h0) > 8 ? 0 : (b - h0) / 5; this.lies(f, k * e0.ny - m * e0.nx, -k * e0.nx - m * e0.ny, dt, cut); } else this.lies(f, 0, 0, dt, cut); // his hand lies along the tiles it holds
          this.hold(f, J, A, dt, cut, fr ? 0 : 17 * (1 - smooth(4.75, 4.95, gu))); this.limb(i, f, J, A, X, fr, s, ca, sa, !(gu > (fr ? 4.4 : i ? 4.72 : 4.52)), false, dt, cut); f.miss = 0; continue;
        } f.grab = false;
        const strikes = hands && (both || i === arm), held = fr && (!front || strikes) && !wall && !hang && !vault && mode !== 'pull', loose = held || air || vault || mode === 'dead' || mode === 'swim' || (!fr && (hang || mode === 'pull' || kick || i === itch)) || (fr && mode === 'pull' && A.t > 0.8), slide = (sit >= 0.3 || glide) && !loose && v > 25;
        const off = wall ? OFFW[i] : hang ? OFFH[i] : i === 0 ? G0(0, 0.06 - 0.06 * this.lead, gal) : i === 1 ? G0(0.5, 0.06 + 0.06 * this.lead, gal) : i === 2 ? G0(o2, 0.53 - 0.07 * this.lead, gal) : G0(o2 + 0.5, 0.53 + 0.07 * this.lead, gal);
        if (sails && !(fr ? strikes : kick)) { // in the air a hind leg pushes until it is long, a front paw may have hold of the ground already, and every other leg is on its way
          if (!fr && f.push > 0) { const k = min(1, dt / f.push); f.push = max(0, f.push - dt); if (f.push < 1e-6) f.push = 0; f.x += (f.px - f.x) * k; f.h += (f.ph - f.h) * k; f.y += (f.py - f.y) * k; f.free = f.sail = false; f.on = f.push === 0; f.s = 1; f.miss = 0; f.gr = f.ph; }
          const stands = f.on && (fr ? sky.u > 0.5 && A.land.t < 0.12 : this.fly < 0.16 && f.miss < 0.1 && (f.x - J[0]) ** 2 + (f.h - J[1]) ** 2 + (f.y - J[2]) ** 2 < (0.96 * HIND) ** 2) || (!fr && f.push > 0);
          if (!stands) { this.sail(i, f, J, A, floorAt, ca, sa, dt, cut); this.hold(f, J, A, dt, cut, fr ? 15 : 20); } else this.hold(f, J, A, dt, cut, 0); this.limb(i, f, J, A, X, fr, s, ca, sa, false, false, dt, cut); if (!fr && f.on && f.miss > 0.1) { f.on = false; f.x = J[9]; f.h = J[10]; f.y = J[11]; } /* the leg is long: the paw leaves the ground now */ continue;
        } const fell = f.sail; f.sail = false; if (mode !== 'dodge') f.hop = -1; else if (A.hop && !strikes) { this.hop(i, f, A, floorAt, fr ? sf0 + 4 : hf0 + 6, ca, sa, dt, cut); this.hold(f, J, A, dt, cut, f.on ? 0 : fr ? 17 : 20); this.limb(i, f, J, A, X, fr, s, ca, sa, false, false, dt, cut); continue; }
        if (loose || slide) {
          let r, u, q, soft = slide; // from the joint, out, up and ahead
          if (slide) { let af0 = fr ? 31 + s * 3 + 6 * hard : 5 - s * 2 - 9 * hard, ou = s * (fr ? 8 + 2 * hard : 10 + 3 * hard), li = 0; if (glide) { // the paws run for a hold much faster than the ground goes by: down and back, up and ahead, left and right in turn, and out to the side he slides to
              const k = (this.scr + (fr ? 0.3 : 0) + (s > 0 ? 0.5 : 0)) % 1, on = k < 0.55, z = on ? k / 0.55 : (k - 0.55) / 0.45, a = on ? 1 - 2 * z : -cos(PI * z); li = on ? 0 : (fr ? 13 : 11) * sin(PI * z); af0 = (fr ? 24 : -11) + (fr ? 15 : 13) * a; ou = s * (fr ? 14 : 10) - sk * (fr ? 3 : 8) * (1 - 0.4 * a); }
            const wx = A.x + ca * af0 - sa * ou, wy = A.y + sa * af0 + ca * ou; q = (wx - J[0]) * ca + (wy - J[2]) * sa; r = -(wx - J[0]) * sa + (wy - J[2]) * ca; u = floorAt(wx, wy) + li - J[1]; }
          else if (fr && (hands || (air && tab && tab.hands))) { const o = s > 0 ? c.ar : c.br; r = ch[o] * s; u = ch[o + 1] - 7 * this.stoop; q = ch[o + 2]; soft = mode !== 'air'; }
          else if (!fr && (kick || i === itch)) { const z = i === itch ? smooth(0.26, 0.32, tau) * (1 - smooth(0.7, 0.76, tau)) * smooth(-0.75, -0.45, sin(now * 5.2)) : 0; r = ch[c.lr] * s; u = ch[c.lu] + z * 3.5 * cos(now * 40); q = ch[c.lf] + (kick ? s * 2.5 : 0) + z * 4 * sin(now * 40); soft = mode !== 'air'; }
          else if (mode === 'dead') { r = (fr ? (s > 0 ? 9 : 31) : s > 0 ? 13 : 21) * s; q = fr ? (s > 0 ? 30 : 15) : s > 0 ? -33 : -12; u = floorAt(J[0] - sa * r + ca * q, J[2] + ca * r + sa * q) + 1 - J[1]; soft = true; } // they lie where they fell, on the ground and not in the air over it
          else if (mode === 'swim') { // a paw reaches ahead, pulls down and back, and comes forward again close to the chest; the hind legs kick from the hip, small and quick
            const w4 = TAU * (this.pull4 * (fr ? 1 : 2) + (s > 0 ? 0.5 : 0)), k = fr ? 1 : 0.5 + 0.5 * smooth(20, 200, v); if (fr) { r = (X[K.hr] + 3 * sin(w4)) * s; q = X[K.hf] + 17 * cos(w4); u = X[K.hu] - 9 * max(0, sin(w4)) + 5 * max(0, -sin(w4)); } else { r = X[K.fr] * s; q = X[K.ff]; u = X[K.fu] + 8 * k * sin(w4); } soft = true; }
          else if (fr) {
            r = X[K.hr] * s; u = X[K.hu]; q = X[K.hf];
            if (A.power > 0) { const p = smooth(0, 0.3, A.power); q -= s * 9 * p; u += s * 9 * p; r += (s > 0 ? 3 : -5) * p; soft = true; }
            else if (!air && mode === 'ground') { if (A.grip && this.pw > 0.5) { const wx = this.pr[0] - sa * s * 7, wy = this.pr[2] + ca * s * 7, dx = wx - J[0], dy = wy - J[2]; r = dy * ca - dx * sa; q = dx * ca + dy * sa; u = this.pr[1] - J[1]; } else { const z = up * -s * cos(TAU * ph) * lerp(9, 15, smooth(60, 180, v)); q -= z; u += abs(z) * 0.22 + max(0, -z) * 0.10 + sin(now * 1.7 + i) * 0.4; r += sin(now * 1.3 + i * 2) * 0.5; soft = true; } } // hands swing against the legs
            else if (air) { q += s * 3; u -= s * 2; if (this.rch > 0.001 && A.reach) { const e = A.reach, x = e.x - sa * s * 10 - J[0], y = e.y + ca * s * 10 - J[2], h = e.z + 1.2 - J[1], l = sqrt(x * x + y * y + h * h), m = min(1, 39 / l), z = this.rch; r = lerp(r, (y * ca - x * sa) * m, z); q = lerp(q, (x * ca + y * sa) * m, z); u = lerp(u, h * m, z); } }
          } else { r = X[K.fr] * s; u = X[K.fu]; q = X[K.ff]; if (air) { q += s * 5 * (1 - 0.4 * this.big); u += s * 2; } if (hang) { q += sin(now * 2 + i * 2) * 1.5 + (g ? 5 : 0); r += this.back * -7; u += s * 4; } if (mode === 'pull') { u += s * 7 * (1 - A.t); q += s * 5; } }
          if (air && A.vz < 0 && !this.rch) { const l = fr ? 37 : 43, d = J[1] - floorAt(J[0], J[2]), z = 1 - smooth(l * 0.95, l * 1.9, d + A.vz * -0.02); if (z > 0) { u = lerp(u, -min(d, l), z); q = lerp(q, fr ? 6 : 2, z * 0.8); } soft = z > 0; } else if (air && this.fly < 0.1) soft = true; // it stretches for the ground just before it lands, and pushes off from it, not through it
          if (!f.free || cut) { const dx = f.x - J[0], dy = f.y - J[2]; f.free = true; f.on = false; f.r = cut ? r : dy * ca - dx * sa; f.f = cut ? q : dx * ca + dy * sa; f.u = cut ? u : f.h - J[1]; }
          const e = cut ? 1 : slide ? 1 - exp(-(glide ? 55 : 26) * dt) : rate; f.r += (r - f.r) * e; f.u += (u - f.u) * e; f.f += (q - f.f) * e; if (fr && hands) { const l = 22, o = l * (1 - (f.u * f.u + f.f * f.f) / (l * l)); if (f.r * s < o) f.r = s * o; } /* a striking paw goes round the shoulder on its own side, not through it */ f.x = J[0] - sa * f.r + ca * f.f; f.y = J[2] + ca * f.r + sa * f.f; f.h = J[1] + f.u; if (soft) { const h = floorAt(f.x, f.y) + (fr && !slide ? 1.5 + 6 * max(0, -f.dh) : 0); if (f.h < h) { f.h = h; f.u = h - J[1]; } } f.gr = floorAt(f.x, f.y); f.slide = slide; f.a += wrap(A.a + spin + (mode === 'dead' && !fr ? s * 2.3 : 0) - f.a) * (cut ? 1 : 1 - exp(-24 * dt)); f.ox = f.oy = 0;
        } else {
          // where it would like to stand, now and in the middle of its next stance
          const out = (wall ? (fr ? 11 : 9) : hang ? 10 : (fr ? lerp(7.5, 5, gal) : lerp(moving ? 6 : 7.6, 5, gal)) * (1 - 0.7 * (A.beam || 0)) /* on a limb one paw before the other */) * s, ahead = wall || hang || mode === 'pull' ? A.wd : fr ? sf0 + ch[c.sf] + (A.charge > 0.02 || this.hit > 0.1 ? 4 : 1.5 - 2.5 * go * (1 - gal)) + 7 * sink /* braced */ + (s > 0 ? 9 : 1) * calm * max(0, 1 - 4 * abs(steep)) /* at rest one hand stands well ahead of the other */ : hf0 + lerp(8.5, 3, this.front) + 9 * cg /* he sits back over his hocks, so the knees point ahead and not out like a frog's */ + (eat ? 4 : 0) + 3 * abs(steep) * go /* standing, a hind leg stands right under his hip, however steep it is */ + (moving ? 0 : s * 2.6 * (1 - low));
          let hh = wall ? A.z + (fr ? 74 : 5) : A.edge + (g ? 1.2 : 0), tx, ty, th; const q = (((ph - off) % 1) + 1) % 1; if (q >= Z) f.skip = false; const rem = !moving ? 0 : q < Z && !f.skip ? 0 : 1 - q, was = f.free;
          if (f.free || cut) { f.free = false; f.on = cut; f.fell = fell; f.s = fell ? 0 : moving && rem > 0 && rem < 0.4 ? 0.3 : moving ? 0 : 0.35; f.sx = f.x; f.sh = f.h; f.sy = f.y; f.a0 = f.a; if (fell && fr && wall && !cut && abs((f.x - A.x) * ca + (f.y - A.y) * sa - A.wd) < 5) { f.on = true; f.s = 1; f.miss = 0; } /* the paw that is on the wall already has hold of it, and goes on in its turn */ }
          if (wall || hang || mode === 'pull') { const d = moving ? (f.fell && !fr ? 0 : rem * L) + S / 2 : 0; tx = A.x + ca * ahead - sa * out + A.go[0] * d; ty = A.y + sa * ahead + ca * out + A.go[2] * d; th = wall ? min(hh + A.go[1] * d, A.edge + 1.2) : hang && fr && A.skin ? A.skin(tx, ty)[1] + 0.5 : hh; // no higher than there is a wall, and on a slanted edge one paw higher than the other
            if (mode === 'pull') { tx = A.ex - sa * out; ty = A.ey + ca * out; } f.ta = A.a; }
          else {
            if (f.on || f.s < 0.5) f.wt = 0; const d = moving ? (rem * L + S / 2 - f.wt) * (f.fell ? sky.go : 1) /* he gets going under a leg that is still coming down */ : 0, tw = moving ? clamp((w * d) / max(v, 90), -0.75, 0.75) : 0, a2 = A.a + tw, m = A.a + tw / 2 + mv, in2 = moving && fr ? clamp(w, -4, 4) * 1.5 * low : 0; tx = A.x + cos(m) * d + cos(a2) * ahead - sin(a2) * (out + in2); ty = A.y + sin(m) * d + sin(a2) * ahead + cos(a2) * (out + in2); f.ta = a2;
            if (eat && fr && this.pw > 0.5) { const z = 1 - smooth(44, 58, sqrt((this.pr[0] - A.x) ** 2 + (this.pr[2] - A.y) ** 2)); tx = lerp(tx, A.x + ca * 11 - sa * s * 15, z); ty = lerp(ty, A.y + sa * 11 + ca * s * 15, z); th = f.on && !cut ? f.h : floorAt(tx, ty); } // one on each side of it, set wide to pull against
            else { if (moving) f.ox = f.oy = 0; tx += f.ox; ty += f.oy; th = f.on && !cut ? f.h : floorAt(tx, ty);
              if (!f.on && moving && th < A.z - 25) { let k = 0, far = 1; const x0 = tx - A.x, y0 = ty - A.y; for (let n = 0; n < 7; n++) { const m = (k + far) / 2; if (floorAt(A.x + x0 * m, A.y + y0 * m) > A.z - 25) k = m; else far = m; } if (k > 0) { tx = A.x + x0 * k; ty = A.y + y0 * k; th = floorAt(tx, ty); } } } // nothing to stand on out there: the last place before the edge
          }
          if (cut) { f.x = tx; f.y = ty; f.h = th; f.on = true; f.a = A.a; f.s = 1; } else if (was && !moving && !wall && !hang && !eat && f.h - floorAt(f.x, f.y) < 1.5 && (f.x - tx) ** 2 + (f.y - ty) ** 2 < 81) { f.on = true; f.h = floorAt(f.x, f.y); f.s = 1; f.miss = 0; } // it is standing on it already
          if (f.on) {
            f.gr = wall || hang || mode === 'pull' ? -1e9 : f.h; const bx = A.x + ca * ahead - sa * out + f.ox - f.x, by = A.y + sa * ahead + ca * out + f.oy - f.y, err = sqrt(bx * bx + by * by), yawed = abs(wrap(f.a - A.a)); let lift = false; if (wall && fr && q < Z) f.fell = false;
            if (moving) lift = (q >= Z && q < 0.96 && !(fr && f.fell && (wall || (q > 0.8 && this.land > 1))) /* he has only just come down on it */) || (err > S / 2 + 13 && mode === 'ground') || f.miss > 0.8; else if (eat) { const far = sqrt((f.x - tx) ** 2 + (f.y - ty) ** 2); lift = f.miss > (this.brace ? 3 : 0.4) || (F[i ^ 1].on && (fr && this.pw > 0.5 ? far > (this.brace ? 24 : 7) : err > 11 && far > 9)); } else if (mode !== 'pull') { const near = F[i ^ 1]; lift = f.miss > 0.6 || err > (this.brace || this.land > 1 ? 24 : A.charge > 0.02 ? 12 : 7) /* braced, or just landed, he stands as long as his legs reach */ && (near.on || err > 20) || (yawed > 0.55 && near.on); if (wall || hang) lift = abs(f.h - th) > 12 && near.on; else if (calm > 0.9) { const ep = floor(now / 4.3 + i * 0.27 + 0.1); if (ep !== f.ep) { f.ep = ep; if (near.on && F[i ^ 2].on) { f.ox = (noise(ep + i) - 0.5) * 8; f.oy = (noise(ep + i + 0.5) - 0.5) * 3; lift = true; } } } } else lift = abs(f.h - th) + abs(f.x - tx) + abs(f.y - ty) > 14;
            if (lift) { f.on = f.fell = false; f.s = 0; f.sx = f.x; f.sh = f.h; f.sy = f.y; f.a0 = f.a; f.skip = moving && q < Z; }
          }
          if (!f.on) {
            const up = f.fell && !fr && (wall || hang); /* his claws have hold of it, and now he draws his hind legs up under him */ if (moving && f.s > 0.9 && rem > 0.25 && !up) { f.s = 0; f.sx = f.x; f.sh = f.h; f.sy = f.y; f.a0 = f.a; } // it missed its whole stance: a new step
            const ds = up ? dt / (i === sky.first - 2 ? 0.16 : 0.22) : moving ? (rem > 0 ? (1 - f.s) * min(1, dph / rem) : dt / 0.045) : dt / (mode === 'pull' ? 0.06 : f.fell && !fr ? (i === sky.first - 2 ? 0.53 : 0.65) / sky.pace : calm > 0.9 || mine ? 0.3 : 0.15); f.s = min(1, f.s + max(ds, moving ? 0 : ds)); const e = f.fell && !up ? f.s * (1 + f.s - f.s * f.s) : f.s * f.s * (3 - 2 * f.s), hi = (wall || hang ? 5 : fr ? lerp(lerp(4.5, 6, tr), 9, gal) : lerp(lerp(7, 5, low), 8, gal)) * sin(PI * f.s) * (wall || hang ? 1 : smooth(8, 30, hipL)) * (f.fell ? (fr ? 0 : 0.4) : 1); // out of the air it goes straight on to its place
            const h0 = f.h; f.x = lerp(f.sx, tx, e) - (wall || hang ? ca * hi : 0); f.y = lerp(f.sy, ty, e) - (wall || hang ? sa * hi : 0); f.h = lerp(f.sh, th, f.fell && !fr && !up ? 1 - (1 - f.s) ** 2 : e) + (wall ? 0 : hi); /* down first and then under him, not through his flank */ if (f.fell && !wall) f.h = max(f.h, floorAt(f.x, f.y) + hi); /* and not through a ridge on the way */ f.gr = wall || hang || mode === 'pull' ? -1e9 : f.fell ? floorAt(f.x, f.y) : f.h - hi; if (f.a0 !== f.ab) { f.ab = f.a0; f.tw = 0; } f.tw += wrap(f.ta - f.a0 - f.tw); f.a = f.a0 + f.tw * e; /* how far it turns in this step, kept: when the body goes past half a turn meanwhile, the foot does not swing round the other way */ if (f.s >= 1) { const ox = tx - J[0], oh = th - J[1], oy = ty - J[2], far = fr ? BONE.arm + BONE.fore + 4.5 : BONE.thigh + BONE.shin + BONE.foot * 0.93; if (ox * ox + oh * oh + oy * oy < far * far || mode === 'pull') { f.on = true; f.h = th; f.miss = 0; } else { f.s = 0.97; if (moving) f.wt += dph * L; } }
            if (f.fell && fr && !wall && !hang && !f.on) { const h = floorAt(f.x, f.y); f.h = f.gr = max(h, min(f.h, h0 + (i === sky.first ? this.fallV * dt : min(sank, -110 * dt)))); if (f.h - h < 0.3) { f.on = true; f.h = h; f.s = 1; f.miss = 0; } } // the first front paw comes down as fast as he fell, the second one with him and then gently, and each stands where it touches
            // not down until the leg can reach. Until then it waits over one place and he comes nearer, or it would fly along before him all the way down a roof
          }
        }
        if (this.hold(f, J, A, dt, cut, f.on ? 0 : fr ? 17 : wall || hang ? 14 : f.free && glide ? 17 : 24) && f.on) { f.on = false; f.s = 0.97; }
        { const k = f.on && !f.free && low > 0.5 && (mode === 'ground' || eat || mode === 'dodge') ? 1 : 0, up = k * (A.slope || 0), to = k * (A.across || 0); this.lies(f, up * ca - to * sa, up * sa + to * ca, dt, cut); }
        this.limb(i, f, J, A, X, fr, s, ca, sa, wall || hang || mode === 'pull', held, dt, cut);
        if (f.on && !f.free && (moving || ((mode === 'ground' || eat) && !cut)) && f.miss > (moving ? 0.8 : eat ? 0.4 : 0.6)) { f.on = false; f.s = 0; f.sx = f.x = J[9]; f.sh = f.h = J[10]; f.sy = f.y = J[11]; f.a0 = f.a; f.skip = (((ph - off) % 1) + 1) % 1 < Z; } // the leg is as long as it is: it lets go
      }
      this.back += (clamp(A.side || 0, -1, 1) - this.back) * (1 - exp(-6 * dt)); /* hanging by his hands he swings after the way he goes */ this.fresh = false;
    }
    /* One step along the clock of the flight, and how he holds his body there (sky.row). A.land says where it ends; when that changes the clock runs faster or slower, but it never jumps. */
    flight(A, dt, floorAt) {
      const L = A.land, q = this.sky, row = q.row, far = sqrt((L.x - A.x) ** 2 + (L.y - A.y) ** 2), left = max(L.t, 1e-3), near = 1 - exp(-12 * dt);
      if (!q.on) { // off he goes
        q.on = true; q.u = q.near = 0; q.man = L.man ? 1 : 0; q.v = far / left; q.from = atan2(A.vz, max(q.v, 60)); q.up = L.up; q.x = L.x; q.h = L.h; q.y = L.y; if (q.v < 150) this.lead = noise(++this.leaps) > 0.5 ? 1 : -1; q.first = this.lead > 0 ? 2 : 3;
        const { X, V } = this, inc = this.pitch, down = inc < 0 ? 1 : 0; X[K.hip] += this.lift; X[K.p0] += inc * (1 + 0.55 * down); X[K.p1] += inc * (1 + 0.3 * down); X[K.p2] += inc * 0.6; X[K.p3] += inc * 0.25; this.pitch = 0; q.start = 0.41 * X[K.p0] + 0.59 * X[K.p1]; // the roof he leaves is behind him: how he lay along it is now how he holds himself
        if (!this.fresh && A.vz > 0) V[K.hip] -= 0.45 * A.vz; // his weight comes after: the legs are still pushing
        for (let i = 0; i < 2; i++) { // the hind legs push him off, whatever the stride was doing: one that is in the air comes down under his hips first, the one that will leave last a little further on
          const f = this.feet[i], J = this.J[i], s = i ? 1 : -1, d = 0.035 * q.v + (i === q.first - 2 ? 10 : 4); f.push = 0; if (f.on || this.fresh || A.vz < 150) continue;
          f.px = J[0] + cos(A.a) * d - sin(A.a) * s * 1.5; f.py = J[2] + sin(A.a) * d + cos(A.a) * s * 1.5; f.ph = floorAt(f.px, f.py); if (abs(f.ph - A.z) < 14) f.push = 0.035;
        }
      }
      q.u += (1 - q.u) * min(1, L.went / (left + L.went)); q.x += (L.x - q.x) * near; q.h += (L.h - q.h) * near; q.y += (L.y - q.y) * near; q.up += (L.up - q.up) * near; q.near = chase(q.near, L.near, 5 * dt); q.man += ((L.man ? 1 : 0) - q.man) * near; if (left > 0.1) q.v = far / left;
      const { u, up } = q, whole = this.fly + left, big = smooth(0.35, 1, whole), steep = atan2(FALL * left - A.vz, max(q.v, 60)), level = clamp((this.fly + A.vz / FALL) / whole + 0.08, 0.15, 0.85), look = atan2(q.h - this.D[1], max(far, 20));
      const rise = lerp(0.66 * smooth(-0.15, 1.15, q.from) * lerp(0.55, 1, big), 0.9, up), dive = (0.22 + 0.85 * sat(steep - 0.5) ** 2) * lerp(0.6, 1, big) * (1 - sat(L.slope)) /* on to a roof that goes up before him he comes down flat along it */, then = min(1, u + 0.1 / whole); // the springs are a tenth of a second late, so he is told early
      at(TRUNK, then < level ? then / level : 1 + (then - level) / (1 - level), K2); const leap = lerp(q.start, K2[1] * (K2[1] > 0 ? rise : dive), smooth(-0.1, 0.25, q.from)), drop = (dive + q.start) * smooth(0, 0.65, then) * (1 - smooth(-0.1, 0.25, q.from)) /* off an edge his nose goes down at once */;
      const m = lerp(lerp(leap - drop, lerp(0.42, -dive, smooth(0.6, 1.1, steep)), q.man) /* at somebody he keeps his nose up, unless he falls on him */, lerp(rise, L.wall ? 1.25 : 1, smooth(0, 0.7, then)), up), bow = 0.02 + 0.18 * smooth(0.1, 0.6, u) - 0.12 * smooth(0.75, 1, u) + 0.4 * q.near * sin(PI * u);
      row.set(ROWS.fall); row[K.p0] = m + 0.59 * bow; row[K.p1] = m - 0.41 * bow; row[K.hip] = 34 + 16 * max(0, -m - 0.3) - 16 * sin(m); row[K.hx] = 1 - 16 * cos(m); // he turns about the middle of his chest
      if (L.edge) row[K.hip] = lerp(row[K.hip], clamp(L.h - L.z - 50, -14, 26), up * smooth(0.55, 1, u)); // he will hang from it
      row[K.p3] = lerp(lerp(lerp(clamp(look * 0.45, -0.42, 0.8), -0.1, smooth(0.75, 1, u)), clamp(look, -0.7, 0.3), q.man), clamp(look, 0.3, 1), up); row[K.p2] = lerp(row[K.p1], row[K.p3], 0.5) + 0.12; row[K.kn] = 0.12 + 0.5 * q.near; row[K.el] = 0.3; row[K.jaw] = 0.12; row[K.ear] = 0.8;
    }
    /* Where front paw i will stand when he comes down: on the edge or the wall he hangs on, or a step ahead of his shoulder, the second one further on than the first, as the gallop goes on from there. */
    place(i, A, ca, sa) {
      const L = A.land, q = this.sky, s = i & 1 ? 1 : -1, side = (n) => { GOAL[0] -= sa * s * n; GOAL[2] += ca * s * n; }; GOAL[0] = q.x; GOAL[1] = q.h + 1.2; GOAL[2] = q.y;
      if (L.wall) { GOAL[0] -= L.nx * A.wd; GOAL[2] -= L.ny * A.wd; GOAL[1] = L.z + 74; side(11); return GOAL; }
      if (L.man) { side(7); GOAL[1] += i === q.first ? 4 : -4; return GOAL; }
      if (L.edge) { side(10); return GOAL; }
      const go = smooth(20, 160, q.v), d = 26 + 8 * go + (i === q.first ? 0 : 4 + 0.14 * (58 + 0.215 * q.v) * go); GOAL[0] += ca * d; GOAL[2] += sa * d; side(5.5); GOAL[1] = L.floor(GOAL[0], GOAL[2]); return GOAL;
    }
    /* A leg in the air, i as in J. It sets out from where it was and is soon where the flight wants it; a front paw that reaches its place takes hold there. */
    sail(i, f, J, A, floorAt, ca, sa, dt, cut) {
      const q = this.sky, { X } = this, { u, up } = q, fr = i > 1, s = i & 1 ? 1 : -1, first = i === q.first || i === q.first - 2, idle = smooth(0.2, 0.6, this.fly) * smooth(0.12, 0.4, A.land.t) /* in a long flight he never hangs quite still */; let a, l, r; // which way it points (0 ahead, -PI / 2 down), how long it is, how far out
      if (fr) {
        const g = this.place(i, A, ca, sa), dx = g[0] - J[0], dh = g[1] - J[1], dy = g[2] - J[2], go = dx * ca + dy * sa, far = sqrt(dx * dx + dy * dy + dh * dh); at(ARM, lerp(u, sat((u - 0.3) / 0.5), up) + (first ? -0.02 : 0.02), K3);
        const t = sat(K3[1]), chest = X[K.p1] + this.pitch, folded = chest - 1.29, floor = !(A.land.wall || A.land.edge || A.land.man) /* no paw goes up over the shoulder for a floor, however steep, nor straight down where it falls away */, reach = min(clamp(atan2(dh, go), chest - 2.1, chest + 0.7), floor ? -0.12 : 2), open = A.land.wall ? 0 : smooth(0.2, 0.05, A.land.t);
        l = lerp(K3[2] * FORE, min(K3[2] * FORE, far), t); a = lerp(folded, lerp(reach, Math.asin(clamp((dh + A.z - A.land.z + (first ? 0 : 4)) / l, -0.89, floor ? -0.12 : 1)), up > 0.1 || A.land.man ? 0 : open) /* at the end what counts is that the first one is on the ground when he comes down, and the second one, which cannot reach its place yet, a hand's breadth over it */, t) + (first ? -0.16 : 0.16) * (1 - smooth(0.55, 0.9, u)) + 0.06 * idle * sin(3.1 * this.fly + 2 * i); r = lerp(4 * s, (dy * ca - dx * sa) * min(1, l / far), t);
        f.ha = lerp(lerp(a - 1.2, a - 0.1, smooth(0.1, 0.9, t)), lerp(-0.7, -0.2, up), open); f.op = open; // the hand hangs from the wrist, goes along with the arm, and opens just before
      } else {
        const v = u * (1 - 0.45 * q.man) + (first ? 0.07 : -0.06), flat = smooth(300, 430, q.v), m = 0.41 * X[K.p0] + 0.59 * X[K.p1] + this.pitch; at(TRAIL, v, K3); let [, b, c] = K3; for (const [tab, w] of [[HANG, 1 - flat], [TUCK, q.near], [UP, up]]) if (w > 0) { at(tab, v, K3); b = lerp(b, K3[1], w); c = lerp(c, K3[2], w); }
        const own = smooth(0.12, 0.4, u) * (1 - 0.5 * up); if (!first) { b -= 0.2 * own; c = min(0.98, c + 0.06 * own); } /* no two legs do the same: one trails behind the other, all the way */ b += 0.09 * idle * sin(3.4 * this.fly + 2.3 * i); c = min(0.98, c + 0.025 * idle * sin(4.3 * this.fly + 1.9 * i));
        a = m - PI + b; l = c * HIND; r = (first ? 1 : 2.4) * s;
      }
      const z = cos(a) * l, h = sin(a) * l, e = exp(-(fr ? 16 : 12) * dt); if (!f.free || cut || !f.sail) { const x = f.x - J[0], y = f.y - J[2]; f.er = cut ? 0 : y * ca - x * sa - r; f.eu = cut ? 0 : f.h - J[1] - h; f.ef = cut ? 0 : x * ca + y * sa - z; } else { f.er *= e; f.eu *= e; f.ef *= e; }
      f.free = f.sail = true; f.on = f.slide = false; f.r = r + f.er; f.u = h + f.eu; f.f = z + f.ef; f.x = J[0] - sa * f.r + ca * f.f; f.y = J[2] + ca * f.r + sa * f.f; f.gr = floorAt(f.x, f.y); f.h = max(J[1] + f.u, f.gr); f.u = f.h - J[1]; if (up > 0.01) { // and no paw goes into the wall he jumps at, below its edge
        const L = A.land, w = L.wall ? A.wd : 0, into = (x, y) => (L.x - L.nx * w - x) * L.nx + (L.y - L.ny * w - y) * L.ny, d = (into(f.x, f.y) - max(0, into(this.C[0], this.C[2]) + 18) + (L.wall ? 6 * (1 - smooth(0.4, 0.6, u)) : 0) /* clear of it while the arm still swings up */) * up * (L.wall ? 1 : 0.6 * smooth(0, 30, L.h - f.h)) /* under the edge of a roof the wall stands further back */; if (d > 0) { f.x += L.nx * d; f.y += L.ny * d; } }
      f.a += wrap(A.a - f.a) * (cut ? 1 : 1 - exp(-24 * dt)); f.ox = f.oy = 0;
      if (fr && !A.land.wall && !A.land.man && A.land.t < 0.1) { const there = (f.x - GOAL[0]) ** 2 + (f.h - GOAL[1]) ** 2 + (f.y - GOAL[2]) ** 2 < 6, down = first && !A.land.edge && A.land.t < 0.02 && f.h - f.gr < 0.6; if (there) { f.x = GOAL[0]; f.h = f.gr = GOAL[1]; f.y = GOAL[2]; } if (there || down) { f.free = f.sail = false; f.on = true; f.s = 1; f.miss = 0; f.h = f.gr = there ? f.h : floorAt(f.x, f.y); } }
    }
    /* One paw in a hop to the side, ahead or back. The legs on the side he goes to leave the ground first and the others push; each comes down where it will stand when he is there, front paws before the hind ones. Back it is the other way round. */
    hop(i, f, A, floorAt, ahead, ca, sa, dt, cut) {
      const u = A.t, h = A.hop, fr = i > 1, s = i & 1 ? 1 : -1, back = smooth(0.2, 0.8, -h.ahead), push = fr ? back : 1 - back, lead = s * (abs(h.side) > 0.3 ? h.side : this.lead) > 0, to = lerp(0.86, 1, push) - (lead ? 0.07 : 0);
      if (f.hop < 0 || u < f.hop) { f.s0 = f.on && !f.free ? 0.24 * push + (lead ? 0 : 0.05) : 0; f.sx = f.x; f.sh = f.h; f.sy = f.y; f.free = f.slide = false; f.on = true; f.s = 0; } f.hop = u; f.ox = f.oy = 0; f.gr = floorAt(f.x, f.y);
      const J = this.J[i], all = fr ? FORE : HIND, far = () => sqrt((f.x - J[0]) ** 2 + (f.h - J[1]) ** 2 + (f.y - J[2]) ** 2);
      if (f.on && f.s === 0 && (f.miss > 0.2 || far() > 0.94 * all)) f.s0 = min(f.s0, u); /* it lets go before the leg is quite straight */ const k = cut ? 1 : sat((u - f.s0) / (to - f.s0)); if (f.s === 1 || (k === 0 && f.h - f.gr < 1.5)) return; // it stands
      const e = k * k * (3 - 2 * k), out = s * 7.5 + 4 * h.side, tx = A.x + A.go[0] + ca * ahead - sa * out, ty = A.y + A.go[2] + sa * ahead + ca * out; f.x = lerp(f.sx, tx, e); f.y = lerp(f.sy, ty, e); f.h = max(lerp(f.sh, floorAt(tx, ty), e), floorAt(f.x, f.y)) + (fr ? 11 : 9) * sin(PI * k); { const l = far(), m = all * lerp(0.9, 1, smooth(0.86, 1, k)); if (l > m) { const z = lerp(1, m / l, smooth(0, 0.15, k)); f.x = J[0] + (f.x - J[0]) * z; f.h = J[1] + (f.h - J[1]) * z; f.y = J[2] + (f.y - J[2]) * z; } } /* and stays a little bent until it is down */ f.s = k; f.on = k === 1; if (f.on) f.miss = 0; f.a += wrap(A.a - f.a) * (cut ? 1 : 1 - exp(-20 * dt));
    }
    /* Moves the whole body, not the paws. */
    pull(x, h, y) { const { H, C, N, D } = this; H[0] += x; H[1] += h; H[2] += y; C[0] += x; C[1] += h; C[2] += y; N[0] += x; N[1] += h; N[2] += y; D[0] += x; D[1] += h; D[2] += y; }
    /* No paw goes faster than a paw can, next to the ground or next to the body, whatever it was just told, and in the air it goes round the joint it hangs from (least: how near it may come). True when it was held back. */
    hold(f, J, A, dt, cut, least) {
      let late = false; if (least > 0) { const x = f.x - J[0], h = f.h - J[1], y = f.y - J[2], l = sqrt(x * x + h * h + y * y) || 1, m = least; if (l < m) { const q = m / l; f.x = J[0] + x * q; f.h = max(J[1] + h * q, min(f.h, f.gr)); f.y = J[2] + y * q; } } // out from the joint, but not into the ground
      if (!cut) {
        const m = 1300 * dt + 0.01, x = f.x - f.wx, h = f.h - f.wh, y = f.y - f.wy, u = f.x - A.x - f.bx, v = f.h - A.z - f.bh, w = f.y - A.y - f.by, a = x * x + h * h + y * y, b = u * u + v * v + w * w;
        if (a > m * m && b > m * m) { late = true; const q = 1 - m / sqrt(min(a, b)); if (a < b) { f.x -= x * q; f.h -= h * q; f.y -= y * q; } else { f.x -= u * q; f.h -= v * q; f.y -= w * q; } }
      } f.wx = f.x; f.wh = f.h; f.wy = f.y; f.bx = f.x - A.x; f.bh = f.h - A.z; f.by = f.y - A.y; return late;
    }
    /* The knee or the elbow swings round to its new side, it does not flip: of all the places it could be, it starts from the one nearest to where it was, as seen from the body. */
    bend(f, J, ca, sa, dt, cut) {
      const ax = J[6] - J[0], ah = J[7] - J[1], ay = J[8] - J[2], n = ax * ax + ah * ah + ay * ay || 1e-6, kx = J[3] - J[0], kh = J[4] - J[1], ky = J[5] - J[2], q = (kx * ax + kh * ah + ky * ay) / n; let x = kx - ax * q, h = kh - ah * q, y = ky - ay * q; const r = sqrt(x * x + h * h + y * y);
      // the side it was bent to turns with the limb. Where the joint was says nothing on a limb that was nearly straight: a small turn puts it on the wrong side
      const ln = 1 / sqrt(n), ex = ax * ln, eh = ah * ln, ey = ay * ln, lx = f.l0 * ca - f.l2 * sa, lh = f.l1, ly = f.l0 * sa + f.l2 * ca, co1 = lx * ex + lh * eh + ly * ey; let px = f.v0 * ca - f.v2 * sa, ph = f.v1, py = f.v0 * sa + f.v2 * ca; { const o = px * ex + ph * eh + py * ey, z = co1 > -0.9, k = z ? o / (1 + co1) : o; px -= k * (ex + (z ? lx : 0)); ph -= k * (eh + (z ? lh : 0)); py -= k * (ey + (z ? ly : 0)); } const side = [px, ph, py], pl = sqrt(px * px + ph * ph + py * py);
      if (r > 0.05) { x /= r; h /= r; y /= r; } else if (pl > 0.01) { x = px / pl; h = ph / pl; y = py / pl; }
      if (!cut && pl > 0.01) {
        px /= pl; ph /= pl; py /= pl; const co = clamp(px * x + ph * h + py * y, -1, 1), m = 24 * dt * max(1, 6 / r); // on a limb that is nearly straight it hardly moves when it swings round
        if (Math.acos(co) > m) { let tx = x - px * co, th = h - ph * co, ty = y - py * co, tl = sqrt(tx * tx + th * th + ty * ty); if (tl < 1e-4) { tx = ah * py - ay * ph; th = ay * px - ax * py; ty = ax * ph - ah * px; tl = sqrt(tx * tx + th * th + ty * ty) || 1; }
          const uh = 1 - (ah * ah) / n, ul = sqrt(max(uh, 1e-6)); if (J[1] + ah * q - r * ul < f.gr) { const w = sqrt(n) * ul, ux = (-ax * ah) / n, uy = (-ay * ah) / n, sx = ah * uy - ay * uh, sh = ay * ux - ax * uy, sy = ax * uh - ah * ux, at = (vx, vh, vy) => atan2((vx * sx + vh * sh + vy * sy) / w, (vx * ux + vh * uh + vy * uy) / ul); if (abs(at(px, ph, py) - at(x, h, y)) > Math.PI) { tx = -tx; th = -th; ty = -ty; } } // where the short way round goes through the ground, it goes over the top
          const c0 = cos(m), s0 = sin(m) / tl; x = px * c0 + tx * s0; h = ph * c0 + th * s0; y = py * c0 + ty * s0; J[3] = J[0] + ax * q + x * r; J[4] = J[1] + ah * q + h * r; J[5] = J[2] + ay * q + y * r; }
      }
      x = J[3] - J[0]; h = J[4] - J[1]; y = J[5] - J[2]; if (!cut) { // and never faster than this; what hangs below it then comes along for a moment
        const L = sqrt(x * x + h * h + y * y) || 1, m = (f.fell && !f.on && !f.free ? lerp(330, 1250, smooth(0.2, 0.7, f.s)) /* the thigh of a leg that comes in under him is heavy, and it swings up to speed */ : 1250) * dt; px = f.b0 * ca - f.b2 * sa; ph = f.b1; py = f.b0 * sa + f.b2 * ca; const dx = x - px, dh = h - ph, dy = y - py, d = sqrt(dx * dx + dh * dh + dy * dy);
        if (d > m && px * px + ph * ph + py * py > 1) { const z = m / d; x = px + dx * z; h = ph + dh * z; y = py + dy * z; let l = sqrt(x * x + h * h + y * y); if (l < 0.3 * L) { x = px; h = ph; y = py; l = sqrt(x * x + h * h + y * y) || 1; } l = L / l; x *= l; h *= l; y *= l; const sx = J[6] - J[3], sh = J[7] - J[4], sy = J[8] - J[5], S = sqrt(sx * sx + sh * sh + sy * sy); J[3] = J[0] + x; J[4] = J[1] + h; J[5] = J[2] + y; const ex = J[6] - J[3], eh = J[7] - J[4], ey = J[8] - J[5], g = S / (sqrt(ex * ex + eh * eh + ey * ey) || 1); J[6] = J[3] + ex * g; J[7] = J[4] + eh * g; J[8] = J[5] + ey * g; }
      }
      f.b0 = x * ca + y * sa; f.b1 = h; f.b2 = y * ca - x * sa;
      let u = J[6] - J[0], v = J[7] - J[1], w = J[8] - J[2]; const l = 1 / (sqrt(u * u + v * v + w * w) || 1); u *= l; v *= l; w *= l; f.l0 = u * ca + w * sa; f.l1 = v; f.l2 = w * ca - u * sa; const g = x * u + h * v + y * w; x -= g * u; h -= g * v; y -= g * w; let d = sqrt(x * x + h * h + y * y); if (d < 0.05) { [x, h, y] = side; d = 1; } f.v0 = (x * ca + y * sa) / d; f.v1 = h / d; f.v2 = (y * ca - x * sa) / d;
    }
    /* From the paw back up to the joint it hangs from. When a paw takes hold or lets go, the way it points turns there and does not jump. */
    lies(f, x, y, dt, cut) { const e = cut ? 1 : 1 - exp(-22 * dt); f.lx = tiny(f.lx + (x - f.lx) * e); f.ly = tiny(f.ly + (y - f.ly) * e); }
    limb(i, f, J, A, X, fr, s, ca, sa, wall, held, dt, cut) {
      const fx = cos(f.a), fy = sin(f.a), dx = J[0] - f.x, dh = J[1] - f.h, dy = J[2] - f.y, df = dx * fx + dy * fy, dist = sqrt(dx * dx + dh * dh + dy * dy) || 1e-6, li = atan2(dh, -df), line = li < -1.9 ? li + TAU : li, dr = -dx * fy + dy * fx, skid = f.free && f.slide, key = 1 + (f.on ? 1 : 0) + (f.free ? 2 : 0) + (skid ? 16 : 0) + (wall ? 4 : 0) + (held ? 8 : 0) + (f.sail ? 32 : 0), turn = exp(-15 * dt); J[9] = f.x; J[10] = f.h; J[11] = f.y;
      if (!fr) {
        const all = BONE.thigh + BONE.shin + BONE.foot, stretch = sat((dist / all - 0.76) / 0.22); let a = line - lerp(lerp(0.62, 0.22, smooth(1.35, 2.1, line)), 0, stretch); a = f.on && !wall ? clamp(a, 0.5, 2.4) : clamp(a + (wall ? -1.05 * (1 - smooth(0.25, 1.15, line)) : f.free ? 0 : 0.5 * sin(PI * min(1, f.s * 1.25))), wall ? -1.15 : 0.1, 3); if (f.fell && dist < 28) a = min(a, max(0.1, line - Math.acos(dist / 28))); /* the hock of a leg drawn up under him stays clear of his hip */ let t = wall ? -1.25 : f.on ? 0 : clamp(a - 0.95, -0.4, 1.7);
        if (cut) f.ex = f.eh = 0; else if (key !== f.key) { f.ex = f.dx - a; f.eh = f.dh - t; } f.key = key; f.ex = tiny(f.ex * turn); f.eh = tiny(f.eh * turn); a += f.ex; t = min(t + f.eh, asin(sat((f.h - f.gr) / 5.6))); /* the toes hang no lower than the ground */ if (!cut) { a = chase(f.dx, a, 32 * dt); t = chase(f.dh, t, 40 * dt); if (f.sail || (A.mode === 'air' && this.sky.on)) a = min(a, line + 0.1); /* a hock does not bend forward, neither in the push nor when it is over */ } f.dx = a; f.dh = t; const sd = (dr / dist) * 0.7, m = BONE.foot / sqrt(1 + sd * sd), side = sd * m;
        J[6] = f.x - fx * cos(a) * m - fy * side; J[7] = f.h + sin(a) * m; J[8] = f.y - fy * cos(a) * m + fx * side; const ox = J[6], oh = J[7], oy = J[8], own = f.sail || f.fell, kn = own ? min(X[K.kn], 0.4) : X[K.kn]; let po = 1, pu = kn * 0.06; if (own) { const x = (ox - J[0]) * ca + (oy - J[2]) * sa, h = oh - J[1], n = sqrt(x * x + h * h) || 1; po = -h / n; pu = x / n; } /* the knee points ahead under him, and down when the leg trails behind */ const kx = ca * po - sa * s * kn, ky = sa * po + ca * s * kn;
        f.miss = ik(J, 0, 3, 6, BONE.thigh, BONE.shin, kx, pu, ky); { const low = sat((f.gr + 3 - J[4]) / 6); if (low > 0) ik(J, 0, 3, 6, BONE.thigh, BONE.shin, kx, pu + 1.6 * low, ky); } /* in a deep crouch the knee comes up beside the flank and not down into the ground */ this.bend(f, J, ca, sa, dt, cut); J[9] += J[6] - ox; J[10] += J[7] - oh; J[11] += J[8] - oy;
        const tl = 5.6; J[12] = J[9] + fx * cos(t) * tl; J[13] = J[10] - sin(t) * tl - 0.3; J[14] = J[11] + fy * cos(t) * tl; return;
      }
      const p = BONE.paw; let hx, hh, hy, flat; // the way the hand points
      if (f.sail) { const r = (-dr / dist) * 0.6, z = cos(f.ha); hx = ca * z - sa * r; hh = sin(f.ha); hy = sa * z + ca * r; flat = f.op; } else if ((held || f.free) && !skid) { hx = (-dx / dist) * 0.8 + ca * 0.42; hh = (-dh / dist) * 0.8 + 0.05; hy = (-dy / dist) * 0.8 + sa * 0.42; flat = 0; } else if (wall) { const o = A.mode === 'wall' ? 0 : smooth(-16, 10, dh); hx = ca * lerp(0.4, 0.5, o); hh = A.mode === 'wall' ? 0.9 : lerp(0.75, -0.75, o); hy = sa * lerp(0.4, 0.5, o); flat = A.mode === 'wall' ? 0 : 1; } else { const a = clamp(line - 0.25 + (f.on || skid ? 0 : 0.8 * sin(PI * f.s)), 0.75, 2.5); hx = fx * cos(a); hh = -sin(a); hy = fy * cos(a); flat = f.on || skid ? 1 : 0.3; }
      let l = 1 / (sqrt(hx * hx + hh * hh + hy * hy) || 1); hx *= l; hh *= l; hy *= l; if (cut) { f.ex = f.eh = f.ey = 0; f.sl = flat; } else if (key !== f.key) { f.ex = f.dx - hx; f.eh = f.dh - hh; f.ey = f.dy - hy; } f.key = key; f.ex = tiny(f.ex * turn); f.eh = tiny(f.eh * turn); f.ey = tiny(f.ey * turn); hx += f.ex; hh += f.eh; hy += f.ey; l = 1 / (sqrt(hx * hx + hh * hh + hy * hy) || 1); hx *= l; hh *= l; hy *= l;
      if (!cut) { const m = 40 * dt, co = clamp(hx * f.dx + hh * f.dh + hy * f.dy, -1, 1); if (Math.acos(co) > m) { let x = hx - f.dx * co, h = hh - f.dh * co, y = hy - f.dy * co, q = sqrt(x * x + h * h + y * y); if (q < 0.02) { const z = ca * f.dx + sa * f.dy; x = ca - f.dx * z; h = -f.dh * z; y = sa - f.dy * z; q = sqrt(x * x + h * h + y * y) || 1; } const c0 = cos(m), s0 = sin(m) / q; hx = f.dx * c0 + x * s0; hh = f.dh * c0 + h * s0; hy = f.dy * c0 + y * s0; } } // it turns round, from the ground up a wall too, and does not flip over
      f.dx = hx; f.dh = hh; f.dy = hy; f.sl += (flat - f.sl) * (1 - exp(-28 * dt)); flat = f.sl;
      J[6] = f.x - hx * p; J[7] = f.h - hh * p; J[8] = f.y - hy * p; const ox = J[6], oh = J[7], oy = J[8], el = X[K.el], raise = sat(0.5 - dh / 30), b = lerp(-0.9, -0.25, raise), o = (0.18 + el * 0.45 + raise * 0.7) * s, d = -0.15 - 0.45 * raise;
      f.miss = ik(J, 0, 3, 6, BONE.arm, BONE.fore, ca * b - sa * o, d, sa * b + ca * o); this.bend(f, J, ca, sa, dt, cut); J[9] += J[6] - ox; J[10] += J[7] - oh; J[11] += J[8] - oy; const t = 4.2; J[12] = J[9] + lerp(hx, fx, flat) * t; J[13] = J[10] + lerp(hh, wall ? -0.2 : 0, flat) * t; J[14] = J[11] + lerp(hy, fy, flat) * t;
    }
  }
  const G0 = (a, b, t) => a + (b - a) * t;
  WW.WolfRig = WolfRig; WW.bones = { frame, orient, pt, ground, ik, along, BONE };
})(typeof globalThis !== 'undefined' ? globalThis : window);
