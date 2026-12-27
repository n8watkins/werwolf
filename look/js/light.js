/* Light and material code that the street, the wolf and the passes all need: the palette, the per-frame block,
 * the lamps, the moon's shadow, the wet mirror, the sky's base colour and a shared noise picture. See LOOK.md. */
(function (root) {
  const LOOK = root.LOOK, { norm } = LOOK.gl.v;
  const LAMPS = 16;
  const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  const mul = (c, k) => c.map((v) => v * k);

  /* All colours linear, before the tone curve. The hex values are what they are meant to come out as on screen. */
  const PAL = {
    moonDir: norm([0.035, 0.385, -0.91]),    // ahead and a little right, 23 degrees up: rim on his back, a shine down the road
    moon: mul(lin('#9db8e0'), 1.15),       // moonlight on things
    zenith: mul(lin('#111720'), 1.0),
    horizon: mul(lin('#232b37'), 1.0),
    skyAmb: mul(lin('#4c6390'), 0.78),     // light from above on everything
    gndAmb: mul(lin('#3a2a24'), 0.30),     // warm bounce from the wet street
    fog: mul(lin('#343c4c'), 0.82),
    mist: mul(lin('#606070'), 1.0),       // the pale, faintly warm light held in the wet air down the lane
    fogDensity: 0.022,
    lamp: lin('#ffb97a'),                  // lantern flame
    window: lin('#ffa468'),                // tallow light through horn and glass
  };

  const FRAME = `
    layout(std140) uniform Frame {
      mat4 uViewProj, uShadowMat, uInvViewProj;
      vec4 uCam;      // xyz eye (mirrored in the reflection pass), w seconds
      vec4 uRes;      // size of the target being drawn and 1/size
      vec4 uMoonDir;  // xyz toward the moon, w pass: 0 scene, 1 reflection, 2 shadow
      vec4 uMoonCol, uSkyAmb, uGndAmb;
      vec4 uFogCol;   // rgb, w density
      vec4 uWet;      // x wetness, y rain, z lamp count, w 1/shadow map size
      vec4 uZenith, uHorizon;
      vec4 uMist;
      vec4 uLampPos[${LAMPS}];  // xyz, w reach in metres
      vec4 uLampCol[${LAMPS}];  // rgb times strength, w how much halo in the air
    };
  `;
  const NOISE = `
    float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float hash13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vnoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z); }
  `;
  /* The sky without moon, clouds or roofs. The haze takes the same colour, so far things melt into it. */
  const SKY = `
    vec3 skyBase(vec3 d) {
      vec3 c = mix(uHorizon.rgb, uZenith.rgb, pow(clamp(d.y * 1.8, 0., 1.), .6));
      float a = max(dot(d, uMoonDir.xyz), 0.);
      return c + uMoonCol.rgb * (pow(a, 12.) * .035 + pow(a, 90.) * .22);
    }
    /* Haze by distance, thicker low down, in the colour of the sky behind it; low and far it is the paler mist
     * against which people and roofs stand as dark shapes. P is what is seen from uCam. */
    vec3 haze(vec3 c, vec3 P) {
      vec3 ray = P - uCam.xyz; float D = length(ray); vec3 d = ray / max(D, 1e-4);
      float low = 1. + 1.1 * exp(-max((abs(P.y) + abs(uCam.y)) * .5, 0.) / 1.6), f = 1. - exp(-max(D - 3., 0.) * uFogCol.w * low);
      vec3 air = mix(uFogCol.rgb, skyBase(normalize(vec3(d.x, max(abs(d.y), .02), d.z))), .45);
      float lane = smoothstep(7., 34., D) * exp(-max(P.y - 1.2, 0.) / 4.5);
      return mix(c, mix(air, uMist.rgb, lane), max(f * .96, lane * .72));
    }
  `;
  /* Fragment half only: everything here may read the shadow map. Needs FRAME and NOISE in front; brings SKY with it. */
  const SURFACE = SKY + `
    uniform sampler2DShadow uShadow;
    uniform sampler2D uNoise;   // 256x256, repeats: four independent smooth noises
    /* In the reflection pass nothing under the ground may show. Call first. */
    void clipMirror(vec3 P) { if (uMoonDir.w > .5 && P.y < .012) discard; }
    float moonShadow(vec3 P, vec3 N) {
      vec4 q = uShadowMat * vec4(P + N * .04, 1.); vec3 s = q.xyz / q.w * .5 + .5;
      if (s.x <= 0. || s.x >= 1. || s.y <= 0. || s.y >= 1. || s.z >= 1.) return 1.;
      float t = uWet.w;
      if (uMoonCol.w < .5) return texture(uShadow, vec3(s.xy, s.z - .0015));
      float a = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) a += texture(uShadow, vec3(s.xy + vec2(x, y) * t * 1.3, s.z - .0012)); return a / 9.;
    }
    int lampCount() { return int(uWet.z); }
    /* Lamp i as seen from P: L toward it, returns the light that arrives. */
    vec3 lampAt(int i, vec3 P, out vec3 L) {
      vec3 d = uLampPos[i].xyz - P; float r2 = dot(d, d), R = uLampPos[i].w, x = r2 / (R * R);
      L = d * inversesqrt(max(r2, 1e-4)); float w = clamp(1. - x * x, 0., 1.);
      return uLampCol[i].rgb * (w * w / (r2 + 1.));
    }
    /* GGX highlight for unit vectors, rough 0.05..1, f0 about .02 for water and .04 for dry things. */
    float ggx(vec3 N, vec3 V, vec3 L, float rough, float f0) {
      vec3 H = normalize(V + L); float a = rough * rough, a2 = a * a, nh = max(dot(N, H), 0.), nv = max(dot(N, V), 1e-3), nl = max(dot(N, L), 0.), vh = max(dot(V, H), 0.);
      float d = nh * nh * (a2 - 1.) + 1.; float D = a2 / (3.14159 * d * d), k = a * .5, G = nl / (nl * (1. - k) + k) * nv / (nv * (1. - k) + k), F = f0 + (1. - f0) * pow(1. - vh, 5.);
      return D * G * F / (4. * nv);
    }
    struct Surf { vec3 P, N, albedo; float rough, f0, ao, rim; };
    /* The one way to light a solid thing. Returns linear light, without haze: the haze pass adds that. */
    vec3 shade(Surf s) {
      vec3 V = normalize(uCam.xyz - s.P), N = s.N;
      vec3 c = s.albedo * mix(uGndAmb.rgb, uSkyAmb.rgb, N.y * .5 + .5) * s.ao;
      float nl = dot(N, uMoonDir.xyz);
      if (nl > 0.) { float sh = moonShadow(s.P, N); c += uMoonCol.rgb * sh * (s.albedo * nl + ggx(N, V, uMoonDir.xyz, s.rough, s.f0)); }
      for (int i = 0; i < lampCount(); i++) {
        vec3 L; vec3 E = lampAt(i, s.P, L); float d = dot(N, L);
        if (d > 0.) c += E * (s.albedo * d + min(ggx(N, V, L, s.rough, s.f0), 4.)) * mix(1., s.ao, .5);
      }
      if (s.rim > 0.) { float e = pow(1. - max(dot(N, V), 0.), 4.); c += s.rim * e * (uMoonCol.rgb * max(dot(-V, uMoonDir.xyz), 0.) + uSkyAmb.rgb * .5); }
      if (uMoonDir.w > .5) c = haze(c, s.P); // the mirror has no haze pass of its own
      return c;
    }
  `;
  /* The mirror under the wet ground. Only the scene pass may call it. uv is gl_FragCoord.xy * uRes.zw.
   * Smeared up and down the picture, which is what draws a lantern out into a long streak. */
  const MIRROR = `
    uniform sampler2D uReflect;
    vec3 mirrorAt(vec2 uv, vec3 N, float rough) {
      uv += N.xz * vec2(.030, .055);
      float lod = rough * 6., spread = .004 + rough * .11; vec3 c = vec3(0.); float w = 0.;
      for (int i = -3; i <= 3; i++) { float k = 1. - abs(float(i)) * .23; c += textureLod(uReflect, uv + vec2(0., float(i) / 3. * spread), lod).rgb * k; w += k; }
      return c / w;
    }
  `;
  /* For depth-only programs: the shadow pass. */
  const DEPTH_FS = 'void main() {}';

  let noise = null, ubo = null, black = null;
  const data = new Float32Array(16 * 3 + 4 * 11 + 4 * LAMPS * 2);

  /* A repeating value noise, four channels with their own seeds, made on the processor so it is the same everywhere. */
  function noisePixels(n) {
    const px = new Uint8Array(n * n * 4); let seed = 1247;
    const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let ch = 0; ch < 4; ch++) {
      const acc = new Float32Array(n * n);
      for (const [cells, amp] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) {
        const g = Array.from({ length: cells * cells }, rnd), s = n / cells;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const fx = x / s, fy = y / s, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
          const at = (i, j) => g[(j % cells) * cells + (i % cells)];
          acc[y * n + x] += amp * ((at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v);
        }
      }
      for (let i = 0; i < n * n; i++) px[i * 4 + ch] = Math.round(acc[i] * 255);
    }
    return px;
  }

  function init(G) {
    const gl = G.gl;
    noise = G.texture(256, 256, gl.RGBA8, { mips: true, repeat: true });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels(256)); gl.generateMipmap(gl.TEXTURE_2D);
    black = G.texture(1, 1, gl.RGBA8, {});
    ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
    G.bind(LOOK.gl.UNIT.uNoise, noise);
  }

  /* The nearest `count` lamps that matter from `at`, flickering with time t. */
  function pick(lamps, at, count, t) {
    return lamps.map((l, i) => ({ l, i, d: Math.hypot(l.x - at[0], l.y - at[1], l.z - at[2]) - l.radius }))
      .sort((a, b) => a.d - b.d).slice(0, Math.min(count, LAMPS)).map(({ l, i }) => {
        const f = l.flicker ? 1 + l.flicker * (0.6 * Math.sin(t * 9.1 + i * 2.3) * Math.sin(t * 5.3 + i) + 0.4 * Math.sin(t * 23 + i * 5)) : 1;
        return { x: l.x, y: l.y, z: l.z, radius: l.radius, r: l.r * f, g: l.g * f, b: l.b * f, halo: l.halo === undefined ? 1 : l.halo };
      });
  }

  /* o: { viewProj, shadowMat, invViewProj, eye, time, w, h, pass, lamps (picked), wet, rain, shadowSize } */
  function upload(G, o) {
    const gl = G.gl;
    data.set(o.viewProj, 0); data.set(o.shadowMat, 16); data.set(o.invViewProj, 32);
    const v = (i, a, b, c, d) => { const k = 48 + i * 4; data[k] = a; data[k + 1] = b; data[k + 2] = c; data[k + 3] = d; };
    v(0, o.eye[0], o.eye[1], o.eye[2], o.time); v(1, o.w, o.h, 1 / o.w, 1 / o.h); v(2, ...PAL.moonDir, o.pass); v(3, ...PAL.moon, o.softShadow); v(4, ...PAL.skyAmb, 0); v(5, ...PAL.gndAmb, 0);
    v(6, ...PAL.fog, PAL.fogDensity); v(7, o.wet, o.rain, o.lamps.length, 1 / o.shadowSize); v(8, ...PAL.zenith, 0); v(9, ...PAL.horizon, 0); v(10, ...PAL.mist, 0);
    for (let i = 0; i < LAMPS; i++) {
      const l = o.lamps[i];
      v(11 + i, l ? l.x : 0, l ? l.y : -100, l ? l.z : 0, l ? l.radius : 1);
      v(11 + LAMPS + i, l ? l.r : 0, l ? l.g : 0, l ? l.b : 0, l ? l.halo : 0);
    }
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);
  }

  LOOK.light = { LAMPS, PAL, lin, FRAME, NOISE, SKY, SURFACE, MIRROR, DEPTH_FS, init, pick, upload, black: () => black, noise: () => noise };
})(window);
