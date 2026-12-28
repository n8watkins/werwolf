/* The people of the lane and the drinkers in the tavern: who stands where, how they move, their meshes and their
 * shaders. Their shapes are baked (js/street_folk.js, written by tools/street_bake.js).
 * js/street.js makes them with LOOK.people(town) and calls init, update and draw. See LOOK.md, "The people". */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  /* town: { center(z), wall(x, z, r), farEnd, turned(x, z), floor, room, roomAmb } from js/street.js. */
  LOOK.people = function (town) {
  const { center, turned } = town, FAR_END = town.farEnd, FLOOR = town.floor, ROOM = town.room, ROOM_AMB = town.roomAmb;
  let gl = null, G = null, prog = null, folkSets = [];

  /* Shapes are baked (js/street_folk.js). Walkers: [kind, scale, x, z, turn, walking speed, how far to and fro,
   * looks at the wolf]. Where they stand two seconds in is where the concept picture has them. */
  const PEOPLE = [
    // the near group of the picture, coming up the lane, each clear of the next
    [0, 1.08, -1.25, -7.93, 0.05, 0.22, 1.6, 1], [1, 1.0, -0.82, -10.5, -0.1, 0.2, 1.8, 0], [2, 0.97, -0.15, -12.1, 0.12, 0.3, 2.5, 0],
    [1, 0.97, -2.75, -12.3, 0.4, 0, 0, 1], [3, 0.97, -2.2, -16.5, -1.9, 0, 0, 0],
    // on the right, by the kerb and under the eaves
    [0, 1.04, 2.72, -11.4, 0.55, 0, 0, 1], [3, 0.96, 3.0, -9.3, -0.4, 0, 0, 0], [1, 0.98, 3.1, -17.0, 0.7, 0, 0, 0], [2, 1.0, 2.55, -17.6, -2.3, 0, 0, 1],
    [3, 1.0, 2.6, -20.2, 0.0, 0.4, 3.0, 0],
    // farther off, going about in the mist
    [2, 0.98, 0.2, -23.8, Math.PI, 0.3, 3.0, 0], [4, 1.02, -1.6, -26.0, 0.2, 0.35, 3.0, 0], [1, 0.96, 1.6, -27.5, 0.0, 0, 0, 0], [0, 1.0, 2.2, -28.0, -0.8, 0, 0, 0],
    [3, 1.0, 1.0, -31.0, Math.PI, 0.45, 4.0, 0], [0, 0.97, 3.6, -31.5, 0.1, 0.3, 3.0, 0], [4, 1.0, 1.9, -34.0, 1.3, 0, 0, 0], [1, 1.0, 2.8, -34.4, -1.4, 0, 0, 0],
    [2, 1.0, 5.0, -38.0, 0.0, 0.3, 3.0, 0], [0, 1.0, 3.4, -41.0, Math.PI, 0.4, 3.0, 0], [3, 0.95, 6.5, -43.0, 0.3, 0.3, 2.0, 0], [1, 1.05, 2.0, -44.0, 0.0, 0.25, 3.0, 0],
    // by the left wall, close: going the other way
    [4, 1.0, -2.75, -1.0, Math.PI - 0.25, 0.0, 0, 0],
  ];
  /* Drinkers: [kind, x, z, turn, dye]. turn: 0 faces +z, pi/2 faces the window. */
  const DRINK = [
    // where the window shows them from the lane: a man standing over the table, two sitting at it, two beyond
    [1, 4.1, -4.1, 1.3, 3], [0, 3.5, -3.7, 0.4, 0], [3, 3.55, -3.0, Math.PI - 0.55, 1],
    [4, 3.55, -4.88, 0.9, 2], [2, 3.5, -4.3, 2.0, 1],
    [2, 3.5, -0.9, 2.2, 2], [0, 3.6, -0.15, 0.2, 1], [3, 3.7, 1.0, Math.PI - 0.2, 2],
  ];
  const DYES = [[0.030, 0.022, 0.018], [0.075, 0.030, 0.016], [0.040, 0.038, 0.022], [0.016, 0.014, 0.018]];
  const walkers = []; // where the people are now, for whoever walks into them
  let clock = -1;
  const wolfAt = [0, 0, 100];
  function people() {
    walkers.length = 0; clock = -1;
    let s = 97;
    const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    for (const [kind, scale, x, z, turn, speed, range, looks] of PEOPLE) {
      const dye = [[0.020, 0.017, 0.019], [0.030, 0.021, 0.015], [0.022, 0.021, 0.018], [0.030, 0.015, 0.012]][Math.floor(r() * 4)], t = 0.75 + 0.5 * r();
      walkers.push({ kind, scale, x0: x, z0: z, x, z, turn0: turn, turn, speed, range, looks, dye: dye.map((v) => v * t), phase: r() * 6.28, seed: r() * 6.28, ox: 0, oz: 0, walk: 0, look: 0 });
    }
    move(0, 0);
  }
  /* Everyone to where they are at `time`. Walkers go to and fro along the lane; all step out of each other's way and
   * out of the wolf's. */
  function move(dt, time) {
    if (time < clock) for (const w of walkers) w.ox = w.oz = 0;
    clock = time;
    for (const w of walkers) {
      let z = w.z0, facing = w.turn0, going = 0, dist = 0;
      if (w.speed) {
        const u = ((time - 2) * w.speed) / w.range, saw = (2 / Math.PI) * Math.asin(Math.sin(u)), rate = clamp(Math.cos(u) * 4, -1, 1);
        const ahead = Math.cos(w.turn0) >= 0 ? 1 : -1;
        z = w.z0 + saw * w.range * ahead; going = Math.abs(rate); facing = w.turn0 + (rate < 0 ? Math.PI * Math.min(1, -rate) : 0);
        dist = (time - 2) * w.speed;
      }
      const x = w.x0 + (w.speed ? center(z) - center(w.z0) : 0);
      // room for him, and for each other
      let px = 0, pz = 0;
      const dx = x + w.ox - wolfAt[0], dz = z + w.oz - wolfAt[2], d = Math.hypot(dx, dz);
      if (d < 1.35 && d > 1e-3) { px += (dx / d) * (1.35 - d) * 3; pz += (dz / d) * (1.35 - d) * 1.5; }
      for (const o of walkers) {
        if (o === w) continue;
        const ex = w.x - o.x, ez = w.z - o.z, e = Math.hypot(ex, ez);
        if (e < 0.68 && e > 1e-3) { px += (ex / e) * (0.68 - e) * 2; pz += (ez / e) * (0.68 - e) * 2; }
      }
      const back = Math.exp(-0.5 * dt);
      w.ox = w.ox * (px ? 1 : back) + px * dt; w.oz = w.oz * (pz ? 1 : back) + pz * dt;
      [w.x, w.z] = wall_far(x + w.ox, z + w.oz);
      w.turn = facing; w.walk = going; w.gait = w.phase + dist * 4.6;
      // some turn their heads to him
      let look = Math.sin(time * 0.31 + w.seed * 3) * 0.3;
      if (w.looks) {
        const want = Math.atan2(-(wolfAt[0] - w.x), wolfAt[2] - w.z) - facing;
        const a = Math.atan2(Math.sin(want), Math.cos(want));
        if (Math.abs(a) < 2.0) look = clamp(a, -1.0, 1.0);
      }
      w.look = dt ? w.look + (look - w.look) * Math.min(1, 2.5 * dt) : look;
    }
  }
  const wall_far = (x, z) => (z > FAR_END && z < 7 ? [town.wall(x, z, 0.3)[0], z] : [x, z]);
  const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  /* Widen packed triples to fours: cards under Windows cannot read three bytes or three shorts, and the driver
   * would then rewrite the whole shape on every picture. */
  const fours = (a, size) => { const out = new a.constructor((a.length / size) * 4); for (let i = 0, j = 0; i < a.length; i += size, j += 4) for (let k = 0; k < size; k++) out[j + k] = a[i + k]; return out; };
  /* One mesh per shape, drawn once for all who have it: where each is goes into buffers written every picture. */
  function figureMeshes() {
    const make = (shape, who, drinker) => {
      const n = who.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3);
      who.forEach((w, i) => c.set(w.dye, i * 3));
      const mesh = G.mesh({
        attribs: [
          { loc: 0, size: 4, type: gl.SHORT, data: fours(new Int16Array(bytes(shape.p)), 3) }, { loc: 1, size: 4, type: gl.BYTE, normalized: true, data: fours(new Int8Array(bytes(shape.n)), 3) },
          { loc: 2, size: 4, type: gl.UNSIGNED_BYTE, data: fours(new Uint8Array(bytes(shape.k)), 2) },
          { loc: 3, size: 4, data: a, divisor: 1, dynamic: true }, { loc: 4, size: 4, data: b, divisor: 1, dynamic: true }, { loc: 5, size: 3, data: c, divisor: 1 },
        ],
        index: new Uint16Array(bytes(shape.i)),
      });
      return { mesh, who, a, b, neck: shape.neck, drinker };
    };
    const sets = [];
    LOOK.folkData.walkers.forEach((shape, k) => { const who = walkers.filter((w) => w.kind === k); if (who.length) sets.push(make(shape, who, false)); });
    LOOK.folkData.drinkers.forEach((shape, k) => {
      const who = DRINK.filter((d) => d[0] === k).map(([, x, z, turn, dye], i) => ({ x, z, turn, scale: 1, dye: DYES[dye], seed: x * 7 + z * 3 + i, gait: 0, walk: 0, look: 0 }));
      if (who.length) sets.push(make(shape, who, true));
    });
    return sets;
  }
  function placeFigures(time) {
    for (const set of folkSets) {
      set.who.forEach((w, i) => {
        if (set.drinker) { w.look = 0.45 * Math.sin(time * 0.37 + w.seed) * Math.sin(time * 0.13 + w.seed * 2); w.gait = w.seed; }
        set.a.set([set.drinker ? turned(w.x, w.z) : w.x, set.drinker ? FLOOR : 0, w.z, w.turn], i * 4);
        set.b.set([w.scale, set.drinker ? w.seed : w.gait, w.walk, w.look], i * 4);
      });
      set.mesh.update(3, set.a); set.mesh.update(4, set.b);
    }
  }

  // ---- Shaders -----------------------------------------------------------------------------------
  /* People: one shape drawn for each who has it. walk below 0 does not occur; drinkers have their own fragments. */
  const FIG_VS = () => `${L.FRAME}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aK;
    layout(location=3) in vec4 aA; // x, floor, z, turn
    layout(location=4) in vec4 aB; // scale, gait or own time, how much walking, head turned
    layout(location=5) in vec3 aDye;
    uniform float uNeck, uDrinker; uniform vec3 uHide; // where the wolf is: whoever stands between him and the eye is faded out
    out vec3 vP; out vec3 vN; out vec3 vC; out float vAo; out float vGone; flat out int vPart;
    void main() {
      vec3 p = aP * .001, n = aN; int part = int(aK.x + .5);
      float side = p.x < 0. ? 3.14159 : 0., t = uCam.w;
      // legs swing from the hip, the forward foot lifting
      if (part == 1 && p.y < .88) { float a = sin(aB.y + side) * .38 * aB.z, r = .88 - p.y; p.z += sin(a) * r; p.y += (1. - cos(a)) * r + max(0., cos(aB.y + side)) * .07 * aB.z * clamp(r, 0., 1.); }
      // the cloak sways after them, and everyone breathes and shifts
      float low = clamp((1.1 - p.y) / .8, 0., 1.);
      if (uDrinker < .5) {
        if (part != 1) p.z += sin(aB.y * 2. + p.x * 7.) * .02 * low * aB.z + sin(t * 1.1 + aB.y + p.x * 5.) * .006 * low;
        p.y += abs(cos(aB.y)) * .03 * aB.z * step(.2, p.y);
        p.x += sin(t * .7 + aB.y) * .012 * p.y * (1. - aB.z);
      } else {
        float up = clamp((p.y - .62) / .6, 0., 1.);
        p.z += sin(t * .63 + aB.y) * .035 * up * up; p.x += sin(t * .47 + aB.y * 2.) * .025 * up * up; p.y += sin(t * 1.9 + aB.y) * .004 * up;
      }
      // the head turns on the neck
      float w = smoothstep(uNeck - .03, uNeck + .08, p.y), c = cos(aB.w * w), s = sin(aB.w * w);
      p.x -= 0.; vec2 q = vec2(p.x, p.z); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c); p.xz = mix(p.xz, q, step(.001, w)); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
      float cs = cos(aA.w), sn = sin(aA.w);
      p *= aB.x;
      vP = vec3(aA.x + p.x * cs - p.z * sn, aA.y + p.y, aA.z + p.x * sn + p.z * cs);
      vN = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);
      vC = part == 1 ? vec3(.012, .008, .006) : part == 2 ? (uDrinker < .5 ? vec3(.13, .078, .056) : vec3(.20, .10, .062)) : part == 3 ? vec3(.001) : part == 4 ? aDye * 1.35 + .004
         : part == 5 ? vec3(.028, .015, .008) : part == 6 ? vec3(.050, .026, .012) : part == 7 ? vec3(.16, .14, .12) : aDye;
      vAo = aK.y / 255.; vPart = part; vGone = 0.;
      if (uDrinker < .5) {
        vec2 a = uCam.xz, ab = uHide.xz - a, to = aA.xz - a;
        float u = clamp(dot(to, ab) / max(dot(ab, ab), 1e-3), 0., 1.), off = length(to - ab * u);
        vGone = max(smoothstep(2.1, 1.6, length(to)), smoothstep(1.25, .85, off) * smoothstep(.97, .85, u));
      }
      gl_Position = uViewProj * vec4(vP, 1.);
    }`;
  const FIG_FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE}
    uniform float uDrinker; in vec3 vP; in vec3 vN; in vec3 vC; in float vAo; in float vGone; flat in int vPart; out vec4 o;
    void main() {
      clipMirror(vP);
      if (vGone > 0. && vGone > hash12(gl_FragCoord.xy)) discard;
      vec3 V = normalize(uCam.xyz - vP), N = normalize(vN); if (dot(N, V) < 0.) N = normalize(N - 2. * dot(N, V) * V);
      float weave = texture(uNoise, vec2(vP.x + vP.z, vP.y) * 1.9).r;
      vec3 albedo = vC * (vPart == 2 ? .9 + .2 * weave : .55 + .9 * weave);
      if (uDrinker > .5) { // by candle, lamp and hearth: the same lights that are painted on the room
        vec3 c = albedo * vec3(${ROOM_AMB.join(', ')}) * vAo * .7;
        float flick = .93 + .07 * sin(uCam.w * 11.) * sin(uCam.w * 6.3);
        float e = pow(1. - max(dot(N, V), 0.), 2.6);
        ${ROOM.map((l) => `{ vec3 t = vec3(${turned(l[0], l[2]).toFixed(2)}, ${l[1].toFixed(2)}, ${l[2].toFixed(2)}) - vP; float r2 = dot(t, t); vec3 Ld = t * inversesqrt(r2 + 1e-4), E = vec3(${l[3].toFixed(2)}, ${l[4].toFixed(2)}, ${l[5].toFixed(2)}) / (.3 + r2 * 1.5) * flick;
          c += albedo * E * clamp(dot(N, Ld) * .9 + .1, 0., 1.) * (.3 + .7 * vAo) * (vPart == 2 ? 1. : .8);
          c += E * e * clamp(dot(N, Ld) * .7 + .45, 0., 1.) * clamp(-dot(V, Ld) + .55, 0., 1.) * (.02 + albedo * .5) * vAo; }`).join('\n        ')}
        o = vec4(c, 1.); if (uMoonDir.w > .5) o.rgb = haze(o.rgb, vP); return;
      }
      Surf s; s.P = vP; s.N = N; s.albedo = albedo; s.rough = vPart == 7 ? .35 : .72; s.f0 = vPart == 2 ? .018 : .012; s.ao = vAo * (.5 + .5 * smoothstep(0., 1.3, vP.y)); s.rim = .045;
      vec3 c = shade(s);
      // a warm edge from the windows along the lane, on the side of each that is turned to them
      c += vec3(.070, .030, .0112) * pow(1. - max(dot(N, V), 0.), 2.5) * (.4 + .6 * abs(N.x)) * vAo;
      o = vec4(c, 1.);
    }`;

  return {
    near: walkers,
    init(ctx) {
      G = ctx.G; gl = ctx.gl;
      people();
      folkSets = figureMeshes();
      prog = { folk: G.program('people', FIG_VS(), FIG_FS()), depth: G.program('people depth', FIG_VS(), L.DEPTH_FS) };
    },
    update: move,
    /* pass: 'shadow', 'mirror' or 'scene'. Culling is off while this is called. */
    draw(pass, frame) {
      wolfAt[0] = frame.focus[0]; wolfAt[2] = frame.focus[2];
      if (pass === 'shadow') placeFigures(frame.time); // once a picture, before the first pass
      const f = pass === 'shadow' ? prog.depth : prog.folk; f.use();
      if (f.u.uHide) gl.uniform3fv(f.u.uHide, frame.focus);
      for (const set of folkSets) {
        if (set.drinker && pass === 'shadow') continue; // the moon does not reach them
        if (f.u.uNeck) gl.uniform1f(f.u.uNeck, set.neck);
        if (f.u.uDrinker) gl.uniform1f(f.u.uDrinker, set.drinker ? 1 : 0);
        set.mesh.draw(set.who.length);
      }
    },
  };
  };
})(window);
