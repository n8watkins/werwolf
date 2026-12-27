/* PLACEHOLDER street that keeps the contract in LOOK.md: the builder of the world replaces the inside of this file.
 * It owns: geometry, materials, wetness, windows, the list of lamps, rain, sky, moon and far skyline. */
(function (root) {
  const LOOK = root.LOOK, L = LOOK.light;

  // ---- The lane: metres, y up, walking down it is toward -z. One bend to the right. --------------
  const center = (z) => (z < -14 ? (z + 14) * (z + 14) * 0.012 : 0);
  const halfWidth = () => 2.8;
  const ground = () => 0;
  function collide(x, z, r) {
    const zz = Math.min(7.5, Math.max(-31, z)), c = center(zz), h = halfWidth(zz) - r;
    return [Math.min(c + h, Math.max(c - h, x)), zz];
  }

  // ---- Lights -------------------------------------------------------------------------------------
  const lamps = [];
  const lamp = (x, y, z, col, strength, radius, flicker, halo) => lamps.push({ x, y, z, r: col[0] * strength, g: col[1] * strength, b: col[2] * strength, radius, flicker, halo });

  // ---- Geometry -----------------------------------------------------------------------------------
  /* material: 0 plaster, 1 wood, 2 roof, 3 ground, 4 window, 5 stone, 6 flame. */
  let pos = [], nor = [], col = [], uvw = [];
  function quad(a, b, c, d, color, mat) { // counter-clockwise from the front
    const { sub, cross, norm } = LOOK.gl.v, n = norm(cross(sub(b, a), sub(c, a)));
    for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]]) { pos.push(...p); nor.push(...n); col.push(...color, mat); uvw.push(u, v); }
  }
  /* A box at (x, y, z) with half sizes, turned by yaw around the upright. */
  function box(x, y, z, hx, hy, hz, yaw, color, mat) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = (i, j, k) => [x + i * hx * c - k * hz * s, y + j * hy, z + i * hx * s + k * hz * c];
    quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1), color, mat); quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1), color, mat);
    quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1), color, mat); quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1), color, mat);
    quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), color, mat); quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1), color, mat);
  }
  const PLASTER = [0.20, 0.16, 0.13], WOOD = [0.045, 0.028, 0.020], ROOF = [0.035, 0.038, 0.048], STONE = [0.075, 0.072, 0.078], GLASS = [1.0, 0.50, 0.18];

  function build() {
    pos = []; nor = []; col = []; uvw = []; lamps.length = 0;
    quad([-14, 0, 16], [18, 0, 16], [18, 0, -44], [-14, 0, -44], STONE, 3);
    let seed = 7; const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (const side of [-1, 1]) for (let z = 10; z > -34; ) {
      const len = 3.4 + rnd() * 2, zm = z - len / 2, yaw = Math.atan(-(center(zm - 0.5) - center(zm + 0.5))), face = center(zm) + side * (halfWidth(zm) + 0.05 + rnd() * 0.25);
      const h1 = 2.5 + rnd() * 0.3, h2 = 2.2 + rnd() * 1.4, x = face + side * 2;
      box(x, h1 / 2, zm, 2, h1 / 2, len / 2, yaw, rnd() < 0.5 ? STONE : PLASTER, rnd() < 0.5 ? 5 : 0);
      box(x - side * 0.3, h1 + h2 / 2, zm, 2, h2 / 2, len / 2, yaw, PLASTER, 0); // the upper floor hangs out over the lane
      // timbers
      const tx = face - side * 0.32;
      for (const y of [h1 + 0.08, h1 + h2 - 0.08]) box(tx, y, zm, 0.07, 0.10, len / 2, yaw, WOOD, 1);
      for (let i = 0; i <= 3; i++) box(tx + (center(zm - len / 2 + (len * i) / 3) - center(zm)), h1 + h2 / 2, zm - len / 2 + (len * i) / 3, 0.07, h2 / 2, 0.07, yaw, WOOD, 1);
      for (const k of [-1, 1]) box(face - side * 0.03, h1 / 2, zm + k * (len / 2 - 0.1), 0.09, h1 / 2, 0.09, yaw, WOOD, 1);
      // a steep roof, gable to the lane or along it
      const eave = h1 + h2, ridge = eave + 1.5 + rnd(), e = face - side * 0.75, m = x + side * 0.2, b = x + side * 2.2, z0 = zm + len / 2, z1 = zm - len / 2;
      const roof = (a1, a2, a3, a4) => (side > 0 ? quad(a1, a2, a3, a4, ROOF, 2) : quad(a2, a1, a4, a3, ROOF, 2));
      roof([e, eave, z1], [e, eave, z0], [m, ridge, z0], [m, ridge, z1]); roof([m, ridge, z1], [m, ridge, z0], [b, eave, z0], [b, eave, z1]);
      // windows: lit ones throw their light into the lane
      const lit = rnd() < 0.6, wz = zm + (rnd() - 0.5) * len * 0.3;
      const window_ = (xx, y, zz, w, h, on) => {
        const c = on ? GLASS : [0.01, 0.012, 0.018], xi = xx - side * 0.015;
        if (side > 0) quad([xi, y - h, zz - w], [xi, y - h, zz + w], [xi, y + h, zz + w], [xi, y + h, zz - w], c, 4);
        else quad([xi, y - h, zz + w], [xi, y - h, zz - w], [xi, y + h, zz - w], [xi, y + h, zz + w], c, 4);
        for (const k of [-1, 0, 1]) box(xi - side * 0.01, y, zz + k * w, 0.02, h, 0.025, 0, WOOD, 1);
        for (const k of [-1, 0.05, 1]) box(xi - side * 0.01, y + k * h, zz, 0.02, 0.025, w, 0, WOOD, 1);
      };
      window_(face, 1.45, wz, 0.75, 0.55, lit);
      window_(face - side * 0.3, h1 + h2 * 0.52, zm, 0.5, 0.4, rnd() < 0.35);
      if (lit) lamp(face - side * 0.5, 1.45, wz, L.PAL.window, 1.8, 6, 0.06, 0.5);
      z -= len;
    }
    // the far end of the lane: a house across it, and the closed carriage before it
    box(center(-33), 3, -35, 5, 3, 1.5, 0.3, PLASTER, 0);
    const cx = center(-28) + 0.6; box(cx, 1.35, -28, 0.8, 0.75, 1.3, -0.3, [0.02, 0.012, 0.012], 1); box(cx, 2.18, -28, 0.9, 0.09, 1.45, -0.3, ROOF, 2);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(cx + a * 0.85, 0.5, -28 + b * 0.9, 0.06, 0.5, 0.5, -0.3, WOOD, 1);
    // the mender's door: step, leaf, shutter
    box(-2.72, 1.0, -5.2, 0.08, 1.0, 0.5, 0, WOOD, 1); box(-2.55, 0.08, -5.2, 0.28, 0.08, 0.7, 0, STONE, 5); box(-2.7, 1.45, -6.5, 0.05, 0.4, 0.35, 0, WOOD, 1);
    // barrels, roughly
    for (const [bx, bz] of [[2.35, -3.4], [2.3, -4.4], [-2.4, -11], [2.4, -12.5]]) for (const a of [0, 0.6, 1.2]) box(bx + center(bz), 0.45, bz, 0.3, 0.45, 0.3, a, WOOD, 1);
    // lanterns on brackets
    for (const [s, z, y] of [[1, -7, 2.6], [-1, -15, 2.5], [1, -23, 2.7]]) {
      const x = center(z) + s * 2.25; box(x, y, z, 0.09, 0.14, 0.09, 0, L.PAL.lamp, 6); box(x, y + 0.19, z, 0.14, 0.04, 0.14, 0, WOOD, 1); box(x + s * 0.3, y + 0.24, z, 0.3, 0.025, 0.025, 0, WOOD, 1);
      lamp(x - s * 0.15, y, z, L.PAL.lamp, 5, 10, 0.12, 1.2);
    }
    // the church, far off and to the right of the lane's end, against the moon
    const tx = 3, tz = -80;
    box(tx, 9, tz, 3, 9, 3, 0, STONE, 5); box(tx, 20, tz, 2.3, 3, 2.3, 0, STONE, 5);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 4; i++) box(tx + a * 2.1, 23.5 + i * 0.9, tz + b * 2.1, 0.45 - i * 0.1, 0.5, 0.45 - i * 0.1, 0, STONE, 5);
    box(tx - 9, 6, tz + 2, 6, 6, 3, 0, STONE, 5);
    for (let i = 0; i < 6; i++) box(tx - 9, 12.3 + i * 0.6, tz + 2, 6, 0.32, 3 - i * 0.5, 0, ROOF, 2);
    for (let i = 0; i < 18; i++) { const x = -32 + rnd() * 70, z = -48 - rnd() * 24, h = 3 + rnd() * 4; box(x, h / 2, z, 2.5, h / 2, 2, rnd(), PLASTER, 0); for (let k = 0; k < 5; k++) box(x, h + k * 0.45, z, 2.6, 0.24, 2.1 - k * 0.45, 0, ROOF, 2); }
    return { p: new Float32Array(pos), n: new Float32Array(nor), c: new Float32Array(col), u: new Float32Array(uvw) };
  }

  // ---- Shaders --------------------------------------------------------------------------------------
  const VS = () => `${L.FRAME}
    layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
    out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vU;
    void main() { vP = aP; vN = aN; vC = aC; vU = aU; gl_Position = uViewProj * vec4(aP, 1.); }`;
  const FS = () => `${L.FRAME} ${L.NOISE} ${L.SURFACE} ${L.MIRROR}
    uniform sampler2D uCobble;
    in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vU; out vec4 o;
    void main() {
      clipMirror(vP);
      int m = int(vC.a + .5); vec3 V = normalize(uCam.xyz - vP);
      if (m == 6) { o = vec4(vC.rgb * 9., 1.); return; }
      if (m == 4) { // a lit window: uneven tallow light, dark shapes of people behind it
        float f = .55 + .6 * texture(uNoise, vP.zy * .23).r;
        vec2 q = vU - .5; float who = step(.5, hash12(floor(vP.zz * .7)));
        float head = length((q - vec2(.16 * sin(floor(vP.z) * 4.), .02)) * vec2(1.5, 1.1)), body = length((q - vec2(.16 * sin(floor(vP.z) * 4.), -.42)) * vec2(1.1, .8));
        float dark = who * (1. - smoothstep(.10, .14, head) * smoothstep(.24, .29, body));
        o = vec4(vC.rgb * f * (1.5 - length(q * vec2(.9, 1.4))) * .8 * (1. - .9 * dark) + vec3(.004, .005, .008), 1.); return;
      }
      Surf s; s.P = vP; s.N = normalize(vN); s.albedo = vC.rgb; s.rough = .75; s.f0 = .03; s.ao = 1.; s.rim = 0.;
      vec3 w = vP;
      float grain = texture(uNoise, vec2(w.x + w.z, w.y) * .19).r, fine = texture(uNoise, vec2(w.x + w.z, w.y) * 1.1).g;
      s.albedo *= .55 + .7 * grain + .3 * fine;
      if (m == 1) s.albedo *= .7 + .6 * texture(uNoise, vec2((w.x + w.z) * 6., w.y * .5)).b;
      if (m == 5) { vec2 b = vec2(w.x + w.z, w.y) * vec2(2.2, 3.6); b.x += floor(b.y) * .5; vec2 f = abs(fract(b) - .5); s.albedo *= mix(.35, .8 + .5 * hash12(floor(b)), smoothstep(.5, .43, max(f.x, f.y))); s.rough = .35; }
      if (m == 2) { float row = w.y * 7.; vec2 b = vec2((w.x + w.z) * 5. + floor(row) * .5, row); s.albedo *= (.6 + .7 * hash12(floor(b))) * (.45 + .55 * fract(row)); s.rough = .22; }
      if (m != 3) { s.ao = .45 + .55 * smoothstep(0., 2.2, vP.y); o = vec4(shade(s), 1.); return; }

      // ---- the wet cobbles ----
      vec4 t = texture(uCobble, vP.xz / 1.6); float wide = texture(uNoise, vP.xz * .055).r, mid = texture(uNoise, vP.xz * .21 + .4).g;
      float puddle = smoothstep(.50, .62, wide * .7 + mid * .3 - (t.b - .5) * .25) * uWet.x;
      vec2 slope = (t.rg - .5) * 1.6 * (1. - puddle);
      // rings where drops land in the puddles
      vec2 g = vP.xz * 3.2; vec2 c = floor(g); float ph = fract(uCam.w * 1.4 + hash12(c)); vec2 at = g - c - .3 - .4 * vec2(hash12(c + 7.), hash12(c + 13.)); float r = length(at), ring = (r - ph * .3) * 30.;
      slope += at / max(r, .01) * exp(-ring * ring) * (1. - ph) * .35 * puddle * uWet.y;
      s.N = normalize(vec3(slope.x, 1., slope.y));
      s.albedo = vC.rgb * (.45 + 1.1 * t.a) * mix(.35, 1., smoothstep(.05, .5, t.b)) * mix(1., .35, puddle);
      s.rough = mix(.36, .07, puddle); s.f0 = .025;
      vec3 c3 = shade(s);
      if (uMoonDir.w < .5) {
        float fres = .025 + .975 * pow(1. - max(dot(s.N, V), 0.), 5.);
        float shine = uWet.x * mix(mix(.35, 1., smoothstep(.05, .45, t.b)), 1., puddle);
        c3 += mirrorAt(gl_FragCoord.xy * uRes.zw, s.N, s.rough * (1. - puddle * .5)) * clamp(fres * 2.4 + .05, 0., 1.) * shine;
      }
      o = vec4(c3, 1.);
    }`;
  /* Cobbles: rg which way the top leans, b height (0 in the joints), a a shade of its own. 1.6 m to the tile. */
  const COBBLE = `in vec2 vUV; out vec4 o;
    vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    vec4 cell(vec2 uv) { // height and id
      vec2 g = uv * 9., i = floor(g), f = fract(g); float a = 9., b = 9.; vec2 id = vec2(0.);
      for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 k = vec2(x, y), c = mod(i + k, 9.), r = k + .18 + .64 * h2(c) - f; float d = length(r * vec2(1., 1.15)); if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d; }
      return vec4(pow(smoothstep(0., .42, b - a), .45), h2(id + 3.).x, 0., 0.);
    }
    void main() {
      float e = 1. / 512., h = cell(vUV).x, hx = cell(vUV + vec2(e, 0.)).x - cell(vUV - vec2(e, 0.)).x, hy = cell(vUV + vec2(0., e)).x - cell(vUV - vec2(0., e)).x;
      o = vec4(clamp(.5 - vec2(hx, hy) * 1.6, 0., 1.), h, cell(vUV).y);
    }`;
  const SKY_VS = 'out vec2 vUV; void main() { vUV = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUV * 2. - 1., .999999, 1.); }';
  const SKY_FS = () => `${L.FRAME} ${L.NOISE} ${L.SKY}
    uniform sampler2D uNoise; in vec2 vUV; out vec4 o;
    void main() {
      vec4 q = uInvViewProj * vec4(vUV * 2. - 1., .5, 1.); vec3 d = normalize(q.xyz / q.w - uCam.xyz);
      vec3 c = skyBase(d), m = uMoonDir.xyz;
      vec2 p = d.xz / (max(d.y, 0.) + .22);
      float cloud = texture(uNoise, p * .11 + uCam.w * vec2(.0016, .0007)).r * .65 + texture(uNoise, p * .37 + uCam.w * vec2(.003, .0015)).g * .35;
      float a = max(dot(d, m), 0.);
      vec3 rx = normalize(cross(m, vec3(0., 1., 0.))), ry = cross(rx, m); vec2 md = vec2(dot(d - m, rx), dot(d - m, ry)) / .040; float r = length(md);
      float disc = smoothstep(1., .93, r) * step(0., dot(d, m));
      float face = .68 + .55 * texture(uNoise, md * .11 + .3).b - .25 * smoothstep(.45, .7, texture(uNoise, md * .23).a);
      float cover = smoothstep(.46, .72, cloud) * smoothstep(-.02, .12, d.y);
      c = mix(c + vec3(.62, .70, .80) * disc * face * .85, uZenith.rgb * .8 + uMoonCol.rgb * (pow(a, 24.) * .7 + .03) * (1.3 - cloud), cover * (.85 - .55 * disc));
      o = vec4(c, 1.);
    }`;
  const RAIN_VS = () => `${L.FRAME} ${L.NOISE}
    out float vA; out float vK; out vec3 vC;
    void main() {
      float i = float(gl_InstanceID);
      vec3 h = vec3(hash12(vec2(i, 1.)), hash12(vec2(i, 2.)), hash12(vec2(i, 3.))), size = vec3(16., 8., 22.);
      vec3 p = h * size; p.y -= uCam.w * (8.5 + 3. * h.x);
      vec3 mid = uCam.xyz + vec3(0., 0., -7.);
      p = mod(p - mid + size * .5, size) - size * .5 + mid;
      vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); // 0..1 across, along
      vec3 fall = normalize(vec3(.07, -1., .03)), across = normalize(cross(fall, p - uCam.xyz));
      vec3 v = p + fall * (k.y - .5) * .42 + across * (k.x - .5) * .007;
      vec3 light = uHorizon.rgb * 3. + uMoonCol.rgb * .45; // drops catch far more light than the dark behind them
      for (int n = 0; n < int(uWet.z); n++) { vec3 t = uLampPos[n].xyz - p; float r2 = dot(t, t), R = uLampPos[n].w, x = r2 / (R * R), w = clamp(1. - x * x, 0., 1.); light += uLampCol[n].rgb * (w * w / (r2 + 1.)) * .5; }
      vC = light; vK = k.y; vA = .26 * smoothstep(1.2, 5., length(p - uCam.xyz)) * uWet.y * step(0., v.y);
      gl_Position = uViewProj * vec4(v, 1.);
    }`;
  const RAIN_FS = 'in float vA; in float vK; in vec3 vC; out vec4 o; void main() { float a = vA * sin(3.14159 * vK); o = vec4(vC * a, a * .25); }'; // faded at both ends, here and not at the corners

  let gl = null, G = null, mesh = null, lit = null, depth = null, sky = null, rain = null, cobble = null;

  function init(ctx) {
    G = ctx.G; gl = ctx.gl;
    const d = build();
    mesh = G.mesh({ attribs: [{ loc: 0, size: 3, data: d.p }, { loc: 1, size: 3, data: d.n }, { loc: 2, size: 4, data: d.c }, { loc: 3, size: 2, data: d.u }] });
    lit = G.program('street', VS(), FS());
    depth = G.program('street depth', VS(), L.DEPTH_FS);
    sky = G.program('sky', SKY_VS, SKY_FS());
    rain = G.program('rain', RAIN_VS(), RAIN_FS);
    cobble = G.bake(512, 512, COBBLE, 'cobble');
  }
  /* pass: 'shadow', 'mirror' or 'scene'. */
  function draw(pass) {
    const p = pass === 'shadow' ? depth : lit; p.use();
    if (pass !== 'shadow') { G.bind(3, cobble); gl.uniform1i(p.u.uCobble, 3); }
    gl.disable(gl.CULL_FACE); mesh.draw(); gl.enable(gl.CULL_FACE);
  }
  function drawSky() { sky.use(); G.full(); }
  function drawRain(frame) { rain.use(); gl.bindVertexArray(null); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, frame.quality.rain); }

  LOOK.street = {
    lamps, center, halfWidth, ground, collide,
    start: { x: -0.35, z: 0, heading: 0.42 },
    door: { x: -2.6, z: -5.2, facing: Math.PI / 2 }, carriage: { x: center(-28) + 0.6, z: -28 },
    init, draw, drawSky, drawRain, update() {},
  };
})(window);
