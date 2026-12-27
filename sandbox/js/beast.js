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
    const { size: z0, x, v } = this, cut = this.fresh; this.t += dt; this.fell.fill(0);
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
    this.breath += dt * TAU * lerp(0.28, 1.5, this.puff) * (A.pose === 'sleep' ? 0.6 : 1); this.puff = max(0, this.puff - dt * 0.07); if (sp > 6) this.puff = min(1, this.puff + dt * 0.25);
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
  const WW = root.WW, { sin, cos, sqrt, abs, min, max, atan2, exp, PI, floor } = Math, TAU = PI * 2;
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

  const BONE = { spine: 13, chest: 19, neck: 12, thigh: 17, shin: 18, foot: 14, arm: 16, fore: 18, paw: 6.5 };
  /* hip: its height. hx: how far ahead of the middle. p0..p3: how steep hips, chest, neck and head are (0 is level, up is more). jaw, ear (back).
   * kn, el: knees and elbows outward. tail: how steep. hr hu hf: a hand from its shoulder (out, up, ahead) when it carries nothing; fr fu ff: a foot from its hip in the air. roll: lying over. */
  const KEYS = ['hip', 'hx', 'p0', 'p1', 'p2', 'p3', 'jaw', 'ear', 'kn', 'el', 'tail', 'hr', 'hu', 'hf', 'fr', 'fu', 'ff', 'roll'], K = Object.fromEntries(KEYS.map((k, i) => [k, i])), NK = KEYS.length;
  const REST = { kn: 0.18, el: 0.5, tail: -0.75, hr: 4, hu: -36, hf: 8, fr: 1, fu: -30, ff: 4 }, row = (o) => Float32Array.from(KEYS, (k) => o[k] ?? REST[k] ?? 0);
  const ROWS = {
    up: row({ hip: 38.5, hx: -7, p0: 1.28, p1: 0.92, p2: 0.62, p3: -0.10 }),
    upRun: row({ hip: 35.5, hx: -11, p0: 1.02, p1: 0.66, p2: 0.46, p3: -0.04, ear: 0.3, tail: -0.35, hr: 5, hu: -30, hf: 8 }),
    low: row({ hip: 34, hx: -17, p0: 0.03, p1: 0.02, p2: 0.62, p3: -0.14, tail: -0.7 }),
    lowRun: row({ hip: 31.5, hx: -17, p0: 0.02, p1: 0, p2: 0.24, p3: -0.04, jaw: 0.16, ear: 0.9, tail: -0.12 }),
    sneak: row({ hip: 25, hx: -13, p0: 0.62, p1: 0.30, p2: 0.42, p3: -0.08, kn: 0.6, hr: 6, hu: -22, hf: 16, tail: -0.5 }),
    gather: row({ hip: 17.5, hx: -13, p0: 0.10, p1: 0.34, p2: 0.72, p3: 0.14, ear: 0.7, kn: 0.95, el: 0.9, tail: -0.15 }),
    sit: row({ hip: 13, hx: -15, p0: 0.66, p1: 0.70, p2: 0.92, p3: 0.10, jaw: 0.2, ear: 0.6, kn: 0.95, tail: 0.15 }),
    rise: row({ hip: 36, hx: -17, p0: 0.72, p1: 0.86, p2: 0.62, p3: 0.42, ear: 0.9, kn: 0.05, tail: -0.9, hr: 1, hu: 22, hf: 32, fr: 0, fu: -37, ff: -27 }),
    top: row({ hip: 38, hx: -13, p0: 0.34, p1: -0.16, p2: 0.42, p3: 0, ear: 0.6, kn: 0.5, tail: -0.1, hr: 1, hu: -15, hf: 15, fr: 2, fu: -13, ff: 10 }),
    fall: row({ hip: 37, hx: -16, p0: -0.26, p1: -0.40, p2: 0.42, p3: 0.02, ear: 0.5, tail: 0.35, hr: 3, hu: -31, hf: 22, fr: 1, fu: -25, ff: 5 }),
    hop: row({ hip: 38, hx: -12, p0: 0.75, p1: 0.52, p2: 0.55, p3: 0, tail: -0.4, hr: 7, hu: -16, hf: 20, fr: 1, fu: -26, ff: -3 }),
    pounce: row({ hip: 35, hx: -18, p0: 0.20, p1: 0.16, p2: 0.30, p3: 0.10, jaw: 0.75, ear: 1, tail: 0, kn: 0.1, hr: 13, hu: 5, hf: 35, fr: 2, fu: -20, ff: -36 }),
    dodge: row({ hip: 21, hx: -15, p0: 0.10, p1: 0.06, p2: 0.62, p3: 0, ear: 1, kn: 0.9, el: 1, tail: 0.1, hr: 9, hu: -21, hf: 9, fr: 7, fu: -18, ff: 5 }),
    wall: row({ hip: 31, hx: 1, p0: 1.42, p1: 1.55, p2: 1.32, p3: 1.12, ear: 0.4, kn: 1.5, el: 1.3, tail: -1.15 }),
    hang: row({ hip: -2, hx: 4, p0: 1.44, p1: 1.57, p2: 1.32, p3: 1.10, ear: 0.4, kn: 0.7, el: 1, tail: -1.3, fr: 1, fu: -33, ff: 8 }),
    over: row({ hip: 24, hx: -13, p0: 0.40, p1: 0.20, p2: 0.55, p3: 0, ear: 0.6, kn: 0.9, el: 1, tail: -0.5, fr: 3, fu: -18, ff: 10 }),
    eat: row({ hip: 22, hx: -21, p0: -0.10, p1: -0.26, p2: -0.62, p3: -0.95, ear: 0.7, kn: 0.8, el: 1.1, tail: -0.2 }),
    fight: row({ hip: 32, hx: -9, p0: 1.0, p1: 0.74, p2: 0.55, p3: -0.02, jaw: 0.35, ear: 1, kn: 0.5, el: 0.8, tail: -0.2, hr: 10, hu: -18, hf: 18 }),
    clench: row({ hip: 24, hx: -8, p0: 0.80, p1: 0.22, p2: -0.35, p3: -0.6, jaw: 0.3, ear: 0.8, kn: 0.6, el: 1, hr: -2, hu: -12, hf: 15 }),
    howl: row({ hip: 37, hx: -4, p0: 1.42, p1: 1.32, p2: 1.35, p3: 1.0, jaw: 0.75, ear: 1, kn: 0.3, el: 0.9, hr: 15, hu: -24, hf: -5 }),
    reel: row({ hip: 27, hx: -10, p0: 1.20, p1: 1.02, p2: 0.4, p3: -0.35, jaw: 0.4, ear: 1, kn: 0.6, el: 1, hr: 14, hu: -14, hf: 12 }),
    dead: row({ hip: 8.5, hx: -14, p0: 0, p1: 0, p2: -0.05, p3: -0.05, jaw: 0.25, ear: 0.6, tail: -0.05, roll: 1.42, hr: -26, hu: -4, hf: 14, fr: -28, fu: -3, ff: -8 }),
  };
  // The claws. For one hand: seconds, out, up, ahead of the shoulder; then how far the chest turns toward that hand and how much it rears.
  const SWIPE = [[0, 8, -16, 14, 0, 0], [0.06, 20, 21, -6, 0.62, 0.20], [0.105, 13, 8, 29, 0.05, -0.05], [0.155, -13, -12, 30, -0.70, -0.30], [0.23, -17, -25, 14, -0.55, -0.24], [0.38, 3, -31, 11, 0, 0]];
  const SLAM = [[0, 8, -10, 16, 0, 0], [0.065, 6, 36, 2, 0, 0.42], [0.10, 4, 30, 17, 0, 0.20], [0.16, 2, -24, 28, 0, -0.62], [0.30, 3, -27, 25, 0, -0.55], [0.50, 4, -34, 9, 0, 0]];
  const BITE = [[0, 8, -16, 12, 0, 0], [0.18, 19, 4, -8, 0, 0.26], [0.32, 21, 8, -10, 0, 0.34], [0.40, 9, -6, 28, 0, -0.46], [0.58, 9, -10, 23, 0, -0.38], [0.76, 4, -34, 9, 0, 0]];
  const SNAP = [[0, 0, 0, 0, 0.2, 0], [0.18, 0.30, 0.10, -6, 0.6, -5], [0.32, 0.55, 0.30, -9, 0.95, -7], [0.395, -0.42, -0.10, 11, 0.95, -4], [0.43, -0.45, -0.22, 12, 0, -4], [0.60, -0.35, -0.2, 8, 0.05, -3], [0.76, 0, 0, 0, 0, 0]]; // neck, head, forward, jaw, hips
  const ENDS = { claw: 0.38, slam: 0.50, heavy: 0.76, pounce: 0.2 };

  const T = new Float32Array(NK), Q = new Float32Array(NK), O = frame(), v3 = [0, 0, 0], mix = (to, w) => { if (w > 0) for (let i = 0; i < NK; i++) T[i] += (to[i] - T[i]) * w; };

  class WolfRig {
    constructor() {
      this.X = Float32Array.from(ROWS.up); this.V = new Float32Array(NK); this.B = frame(); this.H = frame(); this.C = frame(); this.N = frame(); this.D = frame(); // the ground it leans over, hips, chest, neck, head
      this.J = [0, 1, 2, 3].map(() => new Float64Array(15)); // hip, knee, hock, ball, toe (or shoulder, elbow, wrist, palm, fingers)
      this.feet = [0, 1, 2, 3].map(() => ({ x: 0, h: 0, y: 0, a: 0, on: false, free: false, s: 0, sx: 0, sh: 0, sy: 0, r: 0, u: 0, f: 0, skip: false, miss: 0, floor: 0 }));
      this.tail = new Float64Array(12); this.ty = [0, 0, 0]; this.tp = [-0.7, -0.7, -0.7];
      this.ph = 0; this.lead = 1; this.go = 0; this.sit = 0; this.front = 0; this.lean = 0; this.squash = 0; this.squashV = 0; this.time = 0; this.fresh = true; this.atk = null; this.at = 9; this.push = 0; this.v0 = 0; this.big = 0; this.hit = 0; this.curl = 0; this.back = 0;
    }
    /* A: x, y, z, a heading, k size, speed, turn, moved (since the last call), go [dx, dh, dy] unit way it moves, mode ground|air|wall|hang|pull|dodge|eat|change|dead, low, brake, charge, crouch, vz,
     * atk {k, n, t} or null, wd to the wall, edge height, t of the pull, change 0..1, howl 0..1, stun, ride [dx, dy] of what it stands on. floor(x, y) gives the ground under a paw. */
    solve(A, dt, floorAt) {
      const { X, V, B, H, C, N, D } = this, k = A.k, mode = A.mode, v = A.speed, low = A.low, w = A.turn, air = mode === 'air', wall = mode === 'wall', hang = mode === 'hang', cut = this.fresh; this.time += dt; const now = this.time;
      if (air && !this.wasAir) this.big = sat((A.vz - 260) / 330); if (!air && this.wasAir && mode === 'ground') { const f = clamp(-this.fallV, 0, 760); this.squashV -= f * 0.42; this.hit = sat((f - 330) / 300); } this.wasAir = air; if (air) this.fallV = A.vz;
      this.hit = max(0, this.hit - dt * 3.4); this.sit = A.brake > this.sit ? min(A.brake, this.sit + dt * 12) : max(A.brake, this.sit - dt * (v > 40 ? 9 : this.sit > 0.75 ? 1.1 : 4.5)); if (mode !== 'ground') this.sit = 0;
      const acc = dt > 0 ? clamp((v - this.v0) / dt, -1600, 1600) : 0; this.v0 = v; this.push += ((mode === 'ground' ? acc / 1600 : 0) - this.push) * (1 - exp(-9 * dt)); const sit = this.sit;

      // --- the attack goes on in the body for a moment after the rules are done with it
      if (A.atk && (this.atk !== A.atk.k + A.atk.n || A.atk.t < this.at - 0.05)) { this.atk = A.atk.k + A.atk.n; this.kind = A.atk.k === 'claw' ? (A.atk.n === 2 ? 'slam' : 'claw') : A.atk.k; this.side = A.atk.n === 1 ? 1 : -1; this.at = A.atk.t; } else if (this.atk) this.at = A.atk ? A.atk.t : this.at + dt;
      if (this.atk && !A.atk && (this.at > ENDS[this.kind] || air || this.kind === 'pounce' || (v > 200 && this.at > 0.2))) this.atk = null; const kind = this.atk ? this.kind : '', strike = kind && kind !== 'pounce' ? kind : '';

      // --- how it wants to hold itself
      T.set(ROWS.up); mix(ROWS.upRun, smooth(50, 180, v)); if (low > 0) { Q.set(T); T.set(ROWS.low); mix(ROWS.lowRun, smooth(110, 360, v)); for (let i = 0; i < NK; i++) T[i] = lerp(Q[i], T[i], smooth(0, 1, low)); }
      mix(ROWS.sneak, A.crouch * (1 - low)); if (A.crouch * low > 0) T[K.hip] -= 9 * A.crouch * low; mix(ROWS.sit, sit); mix(ROWS.gather, smooth(0, 0.22, A.charge) * (0.62 + 0.38 * A.charge)); mix(ROWS.gather, this.hit * 0.8);
      let fq = 13 + 6 * low + (low > 0.02 && low < 0.98 ? 9 : 0); if (sit > 0.02) fq = 21; if (A.stun > 0) mix(ROWS.reel, 0.9);
      if (air) { Q.set(T); T.set(ROWS.top); mix(ROWS.rise, smooth(40, 380, A.vz)); mix(ROWS.fall, smooth(-60, -360, A.vz)); const b = max(this.big, smooth(-200, -420, A.vz)); if (b < 1) { const to = ROWS.hop; for (let i = 0; i < NK; i++) T[i] = lerp(lerp(to[i], Q[i], i < 6 ? low * 0.8 : 0), T[i], b); } if (kind === 'pounce') mix(ROWS.pounce, 1); fq = kind === 'pounce' ? 26 : 15; }
      if (mode === 'dodge') { T.set(ROWS.dodge); fq = 30; } if (wall) { T.set(ROWS.wall); T[K.hx] = A.wd / k - 17; fq = 16; } if (hang) { T.set(ROWS.hang); T[K.hx] = A.wd / k - 16; T[K.hip] = (A.edge - A.z) / k - 61; fq = 15; }
      if (mode === 'pull') { T.set(ROWS.hang); T[K.hip] = clamp((A.edge - A.z) / k - 48, -4, 26); mix(ROWS.over, smooth(0.15, 0.6, A.t)); mix(low > 0.5 ? ROWS.low : ROWS.up, smooth(0.8, 1, A.t) * 0.5); fq = 24; }
      if (mode === 'eat') { T.set(ROWS.eat); fq = 11; } if (mode === 'dead') { T.set(ROWS.dead); fq = 8; } if (strike) mix(ROWS.fight, 1 - smooth(ENDS[kind] - 0.18, ENDS[kind], this.at)), (fq = 26); if (A.howl > 0) mix(ROWS.howl, A.howl);
      if (mode === 'change') { mix(ROWS.clench, sin(PI * sat(A.change * 1.15)) ** 0.7); mix(ROWS.howl, smooth(0.72, 1, A.change)); fq = 10; }
      for (let i = 0; i < NK; i++) { if (cut) { X[i] = T[i]; V[i] = 0; continue; } const f = i === K.jaw || i === K.ear ? 26 : fq, e = exp(-f * dt), d = X[i] - T[i], q = (V[i] + f * d) * dt; X[i] = T[i] + (d + q) * e; V[i] = (V[i] - f * q) * e; }
      if (dt > 0) { const n = 3, h = min(dt, 0.05) / n; for (let i = 0; i < n; i++) { this.squashV += (-260 * this.squash - 21 * this.squashV) * h; this.squash += this.squashV * h; } this.squash = clamp(this.squash, -11, 6); }

      // --- the stride, by distance
      const moving = v > 14 && (mode === 'ground' || wall || hang) && sit < 0.3, gal = low * smooth(190, 300, v), L = k * (wall ? 50 : hang ? 40 : lerp(54 + 0.34 * v, 58 + 0.215 * v, low)), S = min((wall ? 0.62 : hang ? 0.6 : 0.62) * L, lerp(44, 41, low) * k), Z = S / L, dph = moving ? A.moved / L : 0;
      this.ph = (this.ph + dph) % 1; const ph = this.ph, ge = 1 - exp(-10 * dt); this.go += ((moving ? 1 : 0) - this.go) * (cut ? 1 : ge); if (abs(w) > 0.7 && gal > 0.2) this.lead += (Math.sign(w) - this.lead) * (1 - exp(-7 * dt));
      this.front += ((((low > 0.4 || A.charge > 0.02 || sit > 0.2 || this.hit > 0.15) && mode === 'ground' && !strike) || mode === 'eat' ? 1 : 0) - this.front) * (cut ? 1 : 1 - exp(-16 * dt)); const front = (((low > 0.4 || A.charge > 0.02 || sit > 0.2 || this.hit > 0.15) && mode === 'ground' && !strike) || mode === 'eat');
      const go = this.go, G = gal * go, up = go * (1 - low) * (wall || hang ? 0 : 1), st = sin(TAU * (ph - Z / 2 + 0.25)), ct = cos(TAU * ph), cv = go * low * (1 - gal);
      const gath = G * cos(TAU * (ph + 0.04)), rock = G * cos(TAU * (ph - 0.23)), hop = G * cos(TAU * (ph - 0.95)), bob = (up * smooth(60, 160, v) * -2.0 + up * (1 - smooth(60, 160, v)) * 1.1 - cv * 1.1) * cos(2 * TAU * (ph - Z / 2)); // back arched, nose up, off the ground

      // --- the spine, hips first. It leans into a turn over its paws, and the head leads.
      const le = 1 - exp(-9 * dt), wantLean = mode === 'ground' ? clamp(w * v * 0.00026, -0.36, 0.36) * (1 - sit) : mode === 'dodge' ? A.side * 0.3 : 0, curl = mode === 'ground' ? clamp(w, -7, 7) * (0.03 + 0.03 * low) : 0; this.lean += (wantLean - this.lean) * (cut ? 1 : le); this.curl += (curl - this.curl) * (cut ? 1 : 1 - exp(-13 * dt));
      const bz = cut || abs(A.z - this.bz) > 40 || mode !== 'ground' ? A.z : this.bz + (A.z - this.bz) * (1 - exp(-22 * dt)); this.bz = bz; ground(O, A.x, bz, A.y, A.a); orient(B, O, 0, 0, this.lean); B[0] = O[0]; B[1] = O[1]; B[2] = O[2];
      const cu = this.curl, breath = sin(now * (2.1 + 3 * smooth(200, 440, v))) * (1 - G), acc2 = this.push * (1 - low) * 0.26, wob = A.charge > 0.02 ? sin(now * 21) * 0.5 * A.charge : 0, eat = mode === 'eat' ? 1 : 0, shake = sit * sat(v / 120) * sin(now * 47) * 0.5; let ay = 0, ap = 0, an = 0, ah = 0, af = 0, aj = 0, au = 0, hy = 0;
      if (strike) { const P = strike === 'claw' ? SWIPE : strike === 'slam' ? SLAM : BITE, t = this.at; ay = along(P, t, 4) * this.side; ap = along(P, t, 5); if (strike === 'heavy') { an = along(SNAP, t, 1); ah = along(SNAP, t, 2); af = along(SNAP, t, 3); aj = along(SNAP, t, 4); au = along(SNAP, t, 5); hy = t > 0.43 && t < 0.7 ? sin((t - 0.43) * 46) * 0.38 * (0.7 - t) / 0.27 : 0; } else { af = ap * -10; au = strike === 'slam' ? min(0, ap) * 13 : -2; aj = 0.25; } }
      const roll = X[K.roll], sway = wall ? sin(TAU * ph) * go : 0, tug = eat * (sin(now * 8.5) * 0.10 + max(0, sin(now * 3.1)) ** 6 * 0.55), hipU = X[K.hip] + bob + hop * 4.2 + this.squash + au + breath * 0.25 - sat(this.push) * low * 3.5, hipF = X[K.hx] + gath * 3.6 + af * 0.6 + shake - this.push * (1 - low) * 2;
      const latP = up * -2.2 * st + wob + sway * 2.2 + (hang ? this.back * 3 : 0);
      pt(B, latP * k, hipU * k, hipF * k, H, 0); orient(H, B, up * 0.15 * ct - cu * 0.7 + sway * 0.12 + eat * sin(now * 4) * 0.05, X[K.p0] + gath * 0.42 - rock * 0.15 - acc2, roll + up * st * 0.09 - sway * 0.1);
      pt(H, 0, 0, BONE.spine * k, C, 0); orient(C, B, -up * 0.20 * ct + cu * 0.6 + ay - sway * 0.16 + (hang ? this.back * 0.2 : 0), X[K.p1] - gath * 0.36 + rock * -0.12 + ap - acc2 * 1.2 + breath * 0.012, roll + eat * sin(now * 8.5) * 0.13 - cu * 0.25);
      pt(C, 0, 1, BONE.chest * k, N, 0); orient(N, B, cu * 1.9 + ay * 0.35 + A.look * 0.4 + hy * 0.6, X[K.p2] - gath * 0.06 + rock * 0.05 + ap * 0.4 + an + tug * 0.5, roll * 0.9);
      pt(N, 0, 0.5, BONE.neck * k, D, 0); orient(D, B, cu * 3.1 + ay * 0.15 + A.look + hy + eat * sin(now * 6.3) * 0.16, X[K.p3] + rock * 0.02 + ah + tug + breath * 0.012, roll * 0.95 + eat * sin(now * 5.1) * 0.2);
      this.jaw = max(X[K.jaw], aj) + eat * (0.25 + 0.22 * sin(now * 14)) + G * 0.05 * ct; this.ear = X[K.ear]; this.low = this.front;

      // --- the limbs
      const F = this.feet, ca = cos(A.a), sa = sin(A.a), hf0 = X[K.hx], sf0 = hf0 + BONE.spine * cos(X[K.p0]) + 15 * cos(X[K.p1]) + 3 * sin(X[K.p1]), rate = 1 - exp(-(mode === 'dodge' || kind === 'pounce' ? 30 : strike ? 75 : air ? 17 : 22) * dt), wide = lerp(10.5, 7, this.front);
      const ride = A.ride; for (let i = 0; i < 4; i++) {
        const f = F[i], fr = i > 1, s = i & 1 ? 1 : -1, J = this.J[i]; if (ride && !f.free) { f.x += ride[0]; f.y += ride[1]; f.sx += ride[0]; f.sy += ride[1]; }
        // where the leg hangs from: the shoulder blade slides as the arm goes to and fro
        if (fr) { const sl = f.free ? clamp((f.u + f.f) / 40, -0.6, 1) * 3 : clamp(((f.x - A.x) * ca + (f.y - A.y) * sa) / k - sf0 + (wall || hang ? (f.h - C[1]) / k * 0.12 : 0), -22, 22) * 0.17; pt(C, s * wide * k, -3 * k, (15 + sl) * k, J, 0); } else pt(H, s * 5.6 * k, -2 * k, 1.5 * k, J, 0);
        const held = fr && !front && !wall && !hang && mode !== 'pull', loose = held || air || mode === 'dodge' || mode === 'dead' || (!fr && (hang || mode === 'pull')) || (fr && mode === 'pull' && A.t > 0.8), slide = sit >= 0.3 && !loose && v > 25;
        const off = wall ? [0, 0.5, 0.58, 0.08][i] : hang ? [0, 0, 0, 0.5][i] : i === 0 ? G0(0, 0.06 - 0.06 * this.lead, gal) : i === 1 ? G0(0.5, 0.06 + 0.06 * this.lead, gal) : i === 2 ? G0(lerp(0.28, 0.5, smooth(70, 150, v)), 0.53 - 0.07 * this.lead, gal) : G0(lerp(0.78, 1, smooth(70, 150, v)), 0.53 + 0.07 * this.lead, gal);
        if (loose || slide) {
          let r, u, q; // from the joint, out, up and ahead
          if (slide) { r = (fr ? 1.5 : 4) * s * k; const af0 = (fr ? 31 + s * 3 : 5 - s * 2) * k, wx = A.x + ca * af0 - sa * s * (fr ? 8 : 10) * k, wy = A.y + sa * af0 + ca * s * (fr ? 8 : 10) * k; q = (wx - J[0]) * ca + (wy - J[2]) * sa; r = -(wx - J[0]) * sa + (wy - J[2]) * ca; u = floorAt(wx, wy) - J[1]; }
          else if (fr) {
            r = X[K.hr] * s * k; u = X[K.hu] * k; q = X[K.hf] * k;
            if (strike) { const P = strike === 'claw' ? SWIPE : strike === 'slam' ? SLAM : BITE; if (strike !== 'claw' || s === this.side) { r = along(P, this.at, 1) * s * k; u = along(P, this.at, 2) * k; q = along(P, this.at, 3) * k; } else { r = 15 * s * k; u = -20 * k; q = (4 + 12 * abs(ay)) * k; } }
            else if (!air && mode === 'ground') { const c = up * -s * cos(TAU * ph) * lerp(9, 15, smooth(60, 180, v)); q -= c * k; u += (abs(c) * 0.22 + max(0, -c) * 0.10 + sin(now * 1.7 + i) * 0.4) * k; r += sin(now * 1.3 + i * 2) * 0.5 * k; } // hands swing against the legs
            else if (air) { q += s * 3 * k; u -= s * 2 * k; }
          } else { r = X[K.fr] * s * k; u = X[K.fu] * k; q = X[K.ff] * k; if (air) { q += s * (kind === 'pounce' ? 3 : 5) * k * (1 - 0.4 * this.big); u += s * 2 * k; } if (hang) { q += sin(now * 2 + i * 2) * 1.5 * k; r += this.back * -7 * k; u += s * 4 * k; } if (mode === 'pull') { u += s * 7 * k * (1 - A.t); q += s * 5 * k; } }
          if (!f.free || cut) { const dx = f.x - J[0], dy = f.y - J[2]; f.free = true; f.on = false; f.r = cut ? r : dy * ca - dx * sa; f.f = cut ? q : dx * ca + dy * sa; f.u = cut ? u : f.h - J[1]; }
          const e = cut ? 1 : slide ? 1 - exp(-26 * dt) : rate; f.r += (r - f.r) * e; f.u += (u - f.u) * e; f.f += (q - f.f) * e; f.x = J[0] - sa * f.r + ca * f.f; f.y = J[2] + ca * f.r + sa * f.f; f.h = J[1] + f.u; if (slide) f.h = max(f.h, floorAt(f.x, f.y)); f.a = A.a;
        } else {
          // where it would like to stand, now and in the middle of its next stance
          const out = (wall ? (fr ? 11 : 9) : hang ? 10 : fr ? lerp(7.5, 5, gal) : lerp(moving ? 6 : 7.6, 5, gal)) * s * k, ahead = wall || hang || mode === 'pull' ? A.wd : (fr ? sf0 + (A.charge > 0.02 || this.hit > 0.1 ? 4 : eat ? 9 : 1.5) : hf0 + lerp(8.5, 3, this.front) + (eat ? 5 : 0) + (moving ? 0 : s * 2.6 * (1 - low))) * k;
          let hh = wall ? A.z + (fr ? 83 : 17) * k : A.edge, tx, ty, th; const q = (((ph - off) % 1) + 1) % 1; if (q >= Z) f.skip = false; const rem = !moving ? 0 : q < Z && !f.skip ? 0 : 1 - q;
          if (f.free || cut) { f.free = false; f.on = cut; f.s = moving && rem > 0 && rem < 0.4 ? 0.3 : moving ? 0 : 0.35; f.sx = f.x; f.sh = f.h; f.sy = f.y; }
          if (wall || hang || mode === 'pull') { const d = moving ? rem * L + S / 2 : 0; tx = A.x + ca * ahead - sa * out + A.go[0] * d; ty = A.y + sa * ahead + ca * out + A.go[2] * d; th = hh + (wall ? A.go[1] * d : 0); if (mode === 'pull') { tx = A.ex - sa * out; ty = A.ey + ca * out; } }
          else { const d = moving ? rem * L + S / 2 : 0, tw = moving ? clamp((w * d) / max(v, 90), -0.75, 0.75) : 0, a2 = A.a + tw, m = A.a + tw / 2, in2 = moving && fr ? clamp(w, -4, 4) * 1.5 * k * low : 0; tx = A.x + cos(m) * d + cos(a2) * ahead - sin(a2) * (out + in2); ty = A.y + sin(m) * d + sin(a2) * ahead + cos(a2) * (out + in2); th = f.on && !cut ? f.h : floorAt(tx, ty); f.ta = a2; }
          if (cut) { f.x = tx; f.y = ty; f.h = th; f.on = true; f.a = A.a; f.s = 1; }
          if (f.on) {
            const bx = A.x + ca * ahead - sa * out - f.x, by = A.y + sa * ahead + ca * out - f.y, err = sqrt(bx * bx + by * by) / k, yawed = abs(wrap(f.a - A.a)); let lift = false;
            if (moving) lift = (q >= Z && q < 0.96) || (err > S / k / 2 + 13 && mode === 'ground') || f.miss > 0.8 * k; else if (mode !== 'pull' && !eat) { const near = F[i ^ 1]; lift = f.miss > 1.2 * k || err > (A.charge > 0.02 ? 12 : 7) && (near.on || err > 20) || (yawed > 0.55 && near.on); if (wall || hang) lift = abs(f.h - th) > 12 * k && near.on; } else if (mode === 'pull') lift = abs(f.h - th) + abs(f.x - tx) + abs(f.y - ty) > 14;
            if (lift) { f.on = false; f.s = 0; f.sx = f.x; f.sh = f.h; f.sy = f.y; f.skip = moving && q < Z; }
          }
          if (!f.on) {
            const ds = moving ? (rem > 0 ? (1 - f.s) * min(1, dph / rem) : dt / 0.045) : dt / (mode === 'pull' ? 0.06 : 0.15); f.s = min(1, f.s + max(ds, moving ? 0 : ds)); const e = f.s * f.s * (3 - 2 * f.s), hi = (wall || hang ? 5 : fr ? lerp(5, 9, gal) : lerp(lerp(7, 5, low), 8, gal)) * k * sin(PI * f.s);
            f.x = lerp(f.sx, tx, e) - (wall || hang ? ca * hi : 0); f.y = lerp(f.sy, ty, e) - (wall || hang ? sa * hi : 0); f.h = lerp(f.sh, th, e) + (wall ? 0 : hi); f.a = wall || hang ? A.a : f.ta === undefined ? A.a : f.ta; if (f.s >= 1) { const ox = tx - J[0], oh = th - J[1], oy = ty - J[2], far = (fr ? BONE.arm + BONE.fore + 4.5 : BONE.thigh + BONE.shin + BONE.foot * 0.93) * k; if (ox * ox + oh * oh + oy * oy < far * far || mode === 'pull') { f.on = true; f.h = th; f.miss = 0; } else f.s = 0.97; } // not down until the leg can reach
          }
        }
        this.limb(i, f, J, A, X, k, fr, s, ca, sa, wall || hang || mode === 'pull', fr && !front && !wall && !hang);
        if (f.on && !f.free && moving && f.miss > 0.8 * k) { f.on = false; f.s = 0; f.sx = f.x = J[9]; f.sh = f.h = J[10]; f.sy = f.y = J[11]; f.skip = (((ph - off) % 1) + 1) % 1 < Z; } // the leg is as long as it is: it lets go
      }
      this.wag(A, dt, X, k, cut); this.fresh = false;
    }
    /* From the paw back up to the joint it hangs from. */
    limb(i, f, J, A, X, k, fr, s, ca, sa, wall, held) {
      const fx = cos(f.a), fy = sin(f.a), dx = J[0] - f.x, dh = J[1] - f.h, dy = J[2] - f.y, df = dx * fx + dy * fy, dist = sqrt(dx * dx + dh * dh + dy * dy) || 1e-6, line = atan2(dh, -df), dr = -dx * fy + dy * fx; J[9] = f.x; J[10] = f.h; J[11] = f.y;
      if (!fr) {
        const all = (BONE.thigh + BONE.shin + BONE.foot) * k, stretch = sat((dist / all - 0.76) / 0.22); let a = line - lerp(0.62, 0, stretch); a = f.on && !wall ? clamp(a, 0.5, 2.4) : clamp(a + (f.free || wall ? 0 : 0.5 * sin(PI * min(1, f.s * 1.25))), 0.1, 3); const m = BONE.foot * k, side = (dr / dist) * m * 0.7;
        J[6] = f.x - fx * cos(a) * m - fy * side; J[7] = f.h + sin(a) * m; J[8] = f.y - fy * cos(a) * m + fx * side; const ox = J[6], oh = J[7], oy = J[8], kn = X[K.kn], pu = kn * 0.06;
        f.miss = ik(J, 0, 3, 6, BONE.thigh * k, BONE.shin * k, ca - sa * s * kn, pu, sa + ca * s * kn); J[9] += J[6] - ox; J[10] += J[7] - oh; J[11] += J[8] - oy;
        const t = wall ? -1.25 : f.on ? 0 : clamp(a - 0.95, -0.4, 1.7), tl = 5.6 * k; J[12] = J[9] + fx * cos(t) * tl; J[13] = J[10] - sin(t) * tl + (f.on ? -0.3 * k : 0); J[14] = J[11] + fy * cos(t) * tl; return;
      }
      const p = BONE.paw * k; let hx, hh, hy; // the way the hand points
      if (held || f.free) { hx = -dx / dist * 0.8 + ca * 0.42; hh = -dh / dist * 0.8 + 0.05; hy = -dy / dist * 0.8 + sa * 0.42; } else if (wall) { hx = ca * 0.35; hh = A.mode === 'wall' ? 0.9 : 0.55; hy = sa * 0.35; } else { const a = clamp(line - 0.25 + (f.on ? 0 : 0.8 * sin(PI * f.s)), 0.75, 2.5); hx = fx * cos(a); hh = -sin(a); hy = fy * cos(a); }
      const l = 1 / (sqrt(hx * hx + hh * hh + hy * hy) || 1); hx *= l; hh *= l; hy *= l; J[6] = f.x - hx * p; J[7] = f.h - hh * p; J[8] = f.y - hy * p; const ox = J[6], oh = J[7], oy = J[8], el = X[K.el], raise = sat(0.5 - dh / (30 * k)), b = lerp(-0.9, -0.25, raise), o = (0.18 + el * 0.45 + raise * 0.7) * s, d = -0.15 - 0.45 * raise;
      f.miss = ik(J, 0, 3, 6, BONE.arm * k, BONE.fore * k, ca * b - sa * o, d, sa * b + ca * o); J[9] += J[6] - ox; J[10] += J[7] - oh; J[11] += J[8] - oy; const t = 4.2 * k, flat = held || f.free || wall ? 0 : f.on ? 1 : 0.3; J[12] = J[9] + lerp(hx, fx, flat) * t; J[13] = J[10] + lerp(hh, 0, flat) * t; J[14] = J[11] + lerp(hy, fy, flat) * t;
    }
    /* The tail follows late. */
    wag(A, dt, X, k, cut) {
      const base = X[K.tail], w = clamp(A.turn, -5, 5), t = this.tail, { ty, tp } = this; this.back += (clamp((A.side || 0), -1, 1) - this.back) * (1 - exp(-6 * dt)); pt(this.H, 0, 1.5 * k, -5 * k, t, 0); let y = -w * 0.12, p = base + clamp(-A.vz / 900, -0.5, 0.6) * (A.mode === 'air' ? 1 : 0) + this.go * 0.12 * sin(TAU * this.ph * (A.low > 0.5 ? 1 : 2));
      for (let i = 0; i < 3; i++) { const e = cut ? 1 : 1 - exp(-(15 - i * 4) * dt); ty[i] += (y + sin(this.time * 1.9 - i * 0.9) * 0.10 - ty[i]) * e; tp[i] += (p - tp[i]) * e; y = ty[i] * 1.55; p = tp[i] + (A.low > 0.5 ? 0.10 : 0.16); const a = A.a + ty[i], c = cos(tp[i]), l = [12, 13, 11][i] * k, o = i * 3; t[o + 3] = t[o] - cos(a) * c * l; t[o + 4] = t[o + 1] + sin(tp[i]) * l; t[o + 5] = t[o + 2] - sin(a) * c * l; }
    }
    reset() { this.fresh = true; this.atk = null; this.at = 9; this.sit = this.go = this.squash = this.squashV = this.hit = this.push = 0; this.v0 = 0; this.wasAir = false; }
  }
  const G0 = (a, b, t) => a + (b - a) * t;
  WW.WolfRig = WolfRig; WW.bones = { frame, orient, pt, ground, ik, along, BONE };
})(typeof globalThis !== 'undefined' ? globalThis : window);
