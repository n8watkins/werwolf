/* Raw WebGL 2. One fixed mesh for the region, round-ended cones and boxes for everything that moves, soft sprites, light fans,
 * two steps of shadow, small textures made in code, and a sky with stars and clouds.
 * What keeps it quick: near things first, thin things and shadows left out far away, the far shadow map drawn only when you have moved,
 * each square lit only by the lamps that reach it, one upload a frame. */
(function (root) {
  const WW = (root.WW = root.WW || {});

  // ---- My numbers --------------------------------------------------------------
  /* near, far: size of the two shadow maps. rn, rf: how far each reaches. taps: softness. thin: thin things are left out beyond this. plain: the cheap shader starts here. */
  const QUALITY = {
    low: { near: 896, far: 1024, rn: 410, rf: 2100, taps: 1, lamps: 5, bump: 0, tex: 256, aniso: 1, thin: 2200, plain: 1300, view: 9000 },
    mid: { near: 1600, far: 1536, rn: 500, rf: 2500, taps: 4, lamps: 8, bump: 1, tex: 512, aniso: 2, thin: 3400, plain: 1850, view: 14000 },
    high: { near: 3072, far: 2048, rn: 620, rf: 2900, taps: 9, lamps: 8, bump: 1, tex: 512, aniso: 8, thin: 5200, plain: 2900, view: 14000 },
  };
  const LAMPS = 8, NOBODY = [0, 0, 0, -99, 0, 0, 0], DARK = [0, 0, 0], WARM = [1, 0.60, 0.27], CANDLE = [1, 0.70, 0.38];

  // ---- 4x4 matrices, column-major ------------------------------------------
  const M = {
    persp(fy, asp, n, f) { const s = 1 / Math.tan(fy / 2); return [s / asp, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; },
    ortho(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
    look(e, a, up) {
      const z = norm([e[0] - a[0], e[1] - a[1], e[2] - a[2]]), x = norm(cross(up, z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
    },
    mul(a, b, to) { const o = to || new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---- Shaders ---------------------------------------------------------------
  const HEAD = '#version 300 es\n', PREC = 'precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;\n';
  /* Everything that stays the same through a frame. uEye.w time, uSun.w and uRim.w size of a shadow pixel, uSunC.w windows, uSky.w fog, uGnd.w mist, uFog.w clouds, uDisc the glow round sun or moon, uLand: where wood and river begin, height of the mist, light near you.
   * uWet: how wet the ground is, how hard it rains, how dark dark corners get, how far whoever moves stands out. uMap: 1 / size of the region, for the map of dark corners, and how many pixels wide the two shadow maps are. */
  const FRAME = `layout(std140) uniform Frame { mat4 uVP, uSM, uSF; vec4 uEye, uSun, uSunC, uSky, uGnd, uFog, uRim, uDisc, uCut, uLand; vec4 uLamp[8]; vec4 uLampD[8]; vec4 uLampC[8]; vec4 uWet, uMap, uIn, uOpen, uRoomA[3], uRoomB[3], uRoomFill[3], uRoomSpill[3], uDoor[9], uDoorW[3], uRoomLamp[18], uRoomLampC[18]; };\n`;
  /* The rooms one can walk into (js/mood.js says which): uIn.x how many, uRoomA their middle and which way they lie, uRoomB half their width and depth, ceiling and floor, uDoor the middle of each open door and the way out of it,
   * uDoorW how wide the three doors are and, squared, how far from the room any of its light falls. gRoom: 0 outside, or the number of the room this point is in, gQ its place there. */
  const ROOMS = `float gRoom = 0.; vec3 gQ;
    void findRoom(vec3 P) {
      int n = int(uIn.x);
      for (int i = 0; i < n; i++) {
        vec4 A = uRoomA[i], B = uRoomB[i]; vec2 d = P.xz - A.xy; if (P.y > B.z + .5 || dot(d, d) > uDoorW[i].w) continue; vec2 l = vec2(d.x * A.z + d.y * A.w, d.y * A.z - d.x * A.w);
        bool is = abs(l.x) < B.x + 1.5 && abs(l.y) < B.y + 1.5;
        if (!is) { int m = int(uRoomFill[i].w); for (int j = 0; j < m; j++) { vec4 D = uDoor[i * 3 + j]; vec2 e = P.xz - D.xy; float o = dot(e, D.zw); if (o < .5 && o > -8.5 && abs(e.y * D.z - e.x * D.w) < uDoorW[i][j] * .5 + 1.) is = true; } } // the inner half of a doorway
        if (is) { gRoom = float(i + 1); gQ = vec3(l, P.y - B.w); return; }
      }
    }
    /* The light in a room: what comes in at its doors and dies away, hearth and candles, what has gone round, and less of all of it in the corners and under the ceiling. */
    vec3 within(vec3 P, vec3 N) {
      int i = int(gRoom) - 1; vec4 B = uRoomB[i]; vec3 L = uRoomFill[i].rgb;
      int m = int(uRoomFill[i].w); for (int j = 0; j < m; j++) { vec4 D = uDoor[i * 3 + j]; float A = uDoorW[i][j] * 90.; vec3 d = vec3(D.x, B.w + 46., D.y) - P; float r2 = dot(d, d) + 1.; vec3 u = d * inversesqrt(r2); L += uOpen.rgb * (A / (A * .6 + r2)) * (.3 + .7 * clamp(dot(u.xz, D.zw), 0., 1.)) * (.3 + .7 * max(dot(N, u), 0.)); }
      int k = int(uRoomSpill[i].w); for (int j = 0; j < k; j++) { vec4 q = uRoomLamp[i * 6 + j]; vec3 d = q.xyz - P; float r2 = dot(d, d) + 1., reach = q.w * 1.7, s = 24. + q.w * .16, f = 1. - r2 / (reach * reach); if (f <= 0.) continue; L += uRoomLampC[i * 6 + j].rgb * (f * f / (1. + r2 / (s * s))) * (.3 + .7 * max(dot(N, d * inversesqrt(r2)), 0.)); }
      vec2 e = 1. - smoothstep(vec2(0.), vec2(46.), B.xy - abs(gQ.xy)); float h = 1. - smoothstep(0., 40., min(gQ.z, B.z - B.w - gQ.z));
      return L * (1. - .45 * max(e.x * e.y, h * max(e.x, e.y))) * (1. - .2 * smoothstep(B.z - B.w - 30., B.z - B.w, gQ.z));
    }
    /* At night a warm light falls out of an open door, on the ground before it and on who stands there. */
    vec3 spill(vec3 P, vec3 N) {
      vec3 L = vec3(0.); int n = int(uIn.x);
      for (int i = 0; i < n; i++) {
        vec2 a = P.xz - uRoomA[i].xy; if (dot(a, a) > uDoorW[i].w || P.y > uRoomB[i].z + 20. || uRoomSpill[i].r <= 0.) continue;
        int m = int(uRoomFill[i].w); for (int j = 0; j < m; j++) { vec4 D = uDoor[i * 3 + j]; vec2 e = P.xz - D.xy; float o = dot(e, D.zw); if (o < 1.) continue; float w = uDoorW[i][j], A = w * 110.; vec3 d = vec3(D.x, uRoomB[i].w + 52., D.y) - P; float r2 = dot(d, d) + 1.; vec3 u = d * inversesqrt(r2); float f = clamp(-dot(u.xz, D.zw), 0., 1.);
          L += uRoomSpill[i].rgb * (A / (A + r2)) * f * f * (1. - smoothstep(-6., 14. + o * .7, abs(e.y * D.z - e.x * D.w) - w * .5)) * (.25 + .75 * max(dot(N, u), 0.)) * smoothstep(6., 22., o); }
      }
      return L;
    }\n`;
  /* How much of the sky reaches a place, from the map made by F_DIM: x for the light of the sky, y a guess whether the sun gets there, for where no shadow map reaches. `off` steps out of a wall into the street in front of it.
   * The map says for every spot how open it is (r), how close a wall stands (g), how high the ground lies (b) and how high the sky is open again (a). */
  const DIM = `uniform sampler2D uDim;
    vec2 open(vec3 P, vec2 off) {
      vec4 m = textureLod(uDim, (P.xz + off) * uMap.xy, 0.); float g = m.b * 1040. - 140., h = P.y - g, c = m.a * 1040. - 140. - g, up = 1. - smoothstep(.30, .96, h / max(c, 24.));
      float a = 1. - (1. - m.r) * up; return vec2(1. - uWet.z * (1. - a * (1. - .62 * m.g * clamp(1.08 - h * .021, 0., 1.))), clamp(a * 1.3 - .25, .30, 1.));
    }\n`;
  /* The lamps that reach a thing. Apart from LIGHT, because it names no shadow map: the first half of a program may use it too. Needs ROOMS. */
  const LAMP = `uniform ivec4 uPick[2]; uniform int uLamps;
    vec3 lamps(vec3 P, vec3 N) {
      vec3 L = vec3(0.);
      for (int i = 0; i < uLamps; i++) {
        int j = uPick[i >> 2][i & 3]; vec4 q = uLamp[j]; vec3 d = q.xyz - P; float r = length(d); if (r > q.w || uLampC[j].w != gRoom) continue; // no lamp shines through a wall
        d /= max(r, 1.); float k = 1. - r / q.w; k *= k; vec4 a = uLampD[j]; float cone = smoothstep(a.w - .06, a.w + .05, dot(-d, a.xyz)), near = max(0., 1. - r / 115.);
        L += uLampC[j].rgb * (max(dot(N, d), 0.) * .86 + .14) * (k * cone * 3. + near * near * .8);
      } return L;
    }\n`;
  const OLDWET = `    /* The same on wet ground, and in one go the lamps in the water that lies toward M: long soft streaks toward you. */
    vec3 lamps(vec3 P, vec3 N, vec3 M, vec3 V, inout vec3 m) {
      vec3 L = vec3(0.);
      for (int i = 0; i < uLamps; i++) {
        int j = uPick[i >> 2][i & 3]; vec4 q = uLamp[j]; vec3 d = q.xyz - P, C = uLampC[j].rgb; float r = length(d); if (r > q.w || uLampC[j].w != gRoom) continue;
        d /= max(r, 1.); float f = 1. - r / q.w, k = f * f; vec4 a = uLampD[j]; float cone = smoothstep(a.w - .06, a.w + .05, dot(-d, a.xyz)), near = max(0., 1. - r / 115.);
        L += C * (max(dot(N, d), 0.) * .86 + .14) * (k * cone * 3. + near * near * .8);
        float h = dot(M, normalize(d + V)); if (h > .9) { h *= h; h *= h; h *= h; float s = h * h; s *= s * h; h = s * s; m += C * (h * h * h * 2.6 + s * .16) * f; } // s: the 40th power, h * h * h: the 240th
      } return L;
    }
`;
  /* Light, shadow and air, shared by everything solid. Needs LAMP. */
  const LIGHT = `uniform sampler2DShadow uShadow, uShadowFar; uniform sampler2DArray uTex;
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    /* How much of a dot melts away because it lies between you and whoever you are: 1 round the line from the eye to him and close to the eye. V: from the dot to the eye, d: how far. For trees, leaves, bushes, and whoever stands there (WW.covers in camera.js is the same for a whole figure). */
    float between(vec3 V, float d) { vec3 a = uCut.xyz - uEye.xyz; float D = length(a), t = dot(-V * d, a / D), r = length(-V * d - a / D * t) / max(t, 1.); return uCut.w > 0. && t < D - 20. ? max(1. - smoothstep(.16, .30, r), 1. - smoothstep(50., 110., d)) : 0.; }
    /* The same for a body that is k thinned out: its outline stays, e wide, or nobody could read from it what it is about to do. */
    float thinned(vec3 N, vec3 V, float d, float k, float e) { return k * between(V, d) * smoothstep(e * .25, e, abs(dot(N, V))); }
    float soft(sampler2DShadow m, vec3 c, float n) { // n: how many pixels wide the map is
      #if TAPS == 1
        return texture(m, c);
      #else
        vec2 u = c.xy * n, b = floor(u + .5), s = u + .5 - b; b = (b - .5) / n;
        vec2 p = 3. - 2. * s, q = 1. + 2. * s, x = ((2. - s) / p - 1.) / n, y = (s / q + 1.) / n;
        return (p.x * p.y * texture(m, vec3(b + x, c.z)) + q.x * p.y * texture(m, vec3(b + vec2(y.x, x.y), c.z)) + p.x * q.y * texture(m, vec3(b + vec2(x.x, y.y), c.z)) + q.x * q.y * texture(m, vec3(b + y, c.z))) / 16.;
      #endif
    }
    float soft2(sampler2DShadow m, vec3 c, float n) {
      #if TAPS < 9
        return soft(m, c, n);
      #else // nine looks that weigh a square of 5 by 5
        vec2 u = c.xy * n, b = floor(u + .5), s = u + .5 - b; b = (b - .5) / n;
        vec3 wx = vec3(4. - 3. * s.x, 7., 1. + 3. * s.x), wy = vec3(4. - 3. * s.y, 7., 1. + 3. * s.y), x = (vec3(3. - 2. * s.x, 3. + s.x, s.x) / wx + vec3(-2., 0., 2.)) / n + b.x, y = (vec3(3. - 2. * s.y, 3. + s.y, s.y) / wy + vec3(-2., 0., 2.)) / n + b.y;
        return (wy.x * (wx.x * texture(m, vec3(x.x, y.x, c.z)) + wx.y * texture(m, vec3(x.y, y.x, c.z)) + wx.z * texture(m, vec3(x.z, y.x, c.z))) + wy.y * (wx.x * texture(m, vec3(x.x, y.y, c.z)) + wx.y * texture(m, vec3(x.y, y.y, c.z)) + wx.z * texture(m, vec3(x.z, y.y, c.z)))
          + wy.z * (wx.x * texture(m, vec3(x.x, y.z, c.z)) + wx.y * texture(m, vec3(x.y, y.z, c.z)) + wx.z * texture(m, vec3(x.z, y.z, c.z)))) / 144.;
      #endif
    }
    /* Close to you the fine map, further out the wide one, and beyond that a guess. */
    float shade(vec3 P, vec3 N, float nl, float far) {
      if (nl <= 0.) return 0.; vec3 o = N * (1.15 - nl); vec3 a = (uSM * vec4(P + o * uSun.w * 2.6, 1.)).xyz; vec2 e = abs(a.xy - .5); float m = max(e.x, e.y), s = far;
      if (m > .43) { vec3 f = (uSF * vec4(P + o * uRim.w * 2.6, 1.)).xyz; vec2 g = abs(f.xy - .5); float k = max(g.x, g.y); if (k < .495) s = mix(soft(uShadowFar, f, uMap.w), far, smoothstep(.42, .49, k)); }
      if (m < .49) s = mix(soft2(uShadow, a, uMap.z), s, smoothstep(.43, .49, m)); return s;
    }
    /* The same with a single look, for a whole body. */
    float shade1(vec3 P, float far) {
      vec3 a = (uSM * vec4(P, 1.)).xyz; vec2 e = abs(a.xy - .5); if (max(e.x, e.y) < .49) return texture(uShadow, a);
      a = (uSF * vec4(P, 1.)).xyz; e = abs(a.xy - .5); return max(e.x, e.y) < .49 ? texture(uShadowFar, a) : far;
    }
${OLDWET}    /* Where drops fall: small rings that widen and are gone. Each square of the ground gets one at a time, somewhere else every time. Gives which way the water leans. */
    vec2 drops(vec2 p) {
      vec2 g = vec2(0.);
      for (int i = 0; i < (TAPS > 4 ? 2 : 1); i++) { vec2 q = p / (22. + 9. * float(i)) + float(i) * vec2(.37, .71), c = floor(q); float h = fract(sin(dot(c, vec2(12.99, 78.23)) + float(i)) * 4375.85), t = uEye.w * (1.5 + .5 * h) + h * 9., n = floor(t), a = t - n; vec2 e = fract(sin(vec2(h * 91.7 + n * 1.7, h * 47.3 + n * 2.3)) * 437.58);
        if (e.x * .999 + .001 > uWet.y * (.75 + .25 * e.y)) continue; vec2 v = q - c - .32 - .36 * fract(e * 7.7); float r = length(v), w = (r - a * .30) * 26.; if (abs(w) < 2.4) g += v / max(r, .02) * exp(-w * w) * (1. - a) * (1. - a); }
      return g;
    }`;
  /* Mist on the river and in the wood, then the far haze, a little brighter toward the moon or the sun. */
  const AIR = `vec3 haze(vec3 v) { float a = max(dot(v, uSun.xyz), 0.); a *= a; a *= a; return uFog.rgb + uDisc.rgb * (a * a); }
    vec3 air(vec3 c, vec3 P, vec3 v, float d) {
      vec2 w = clamp(vec2((uLand.x + 300. - P.x) / 1100., (P.z - uLand.y + 120.) / 540.), 0., 1.);
      if (w.x + w.y > 0.) { w *= w * (3. - 2. * w); float land = max(w.x, w.y * .8) * uGnd.w, h = exp(-max(P.y + 14., 0.) / uLand.z), n = texture(uTex, vec3(P.xz * .00055 + uEye.w * vec2(.006, .0025), 11.)).r; c = mix(c, uFog.rgb * 1.5 + uSky.rgb * .42 + uSunC.rgb * .05, min(.70, land * h * (1. - exp(-d / 650.)) * smoothstep(.28, .66, n))); }
      float q = d * uSky.w, f = 1. - exp(-q * sqrt(q)); return mix(c, haze(v), f);
    }
    vec3 pale(vec3 c) { return mix(c, dot(c, vec3(.30, .55, .15)) * vec3(.92, 1., 1.16), uDisc.w); }
    vec4 show(vec3 c) { c *= uIn.y; return vec4(pow(c / (1. + c * .32), vec3(1. / 2.2)), 1.); }\n`; // uIn.y: how used the eye is to the dark
  const V_MESH = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vT; flat out ivec2 vM;
    const float S[12] = float[12](210., 270., 260., 150., 176., 112., 150., 170., 90., 420., 84., 900.);
    void main() {
      vec3 n = normalize(aN.xyz), p = aP; int m = int(aN.w + .5), k = m < 11 ? m : 0; bool flatly = m == 1 || m == 9 || abs(n.y) > .985;
      vec3 t = flatly ? vec3(1., 0., 0.) : normalize(vec3(-n.z, 0., n.x)), b = flatly ? vec3(0., 0., 1.) : cross(t, n); vec2 u = vec2(dot(p, t), dot(p, b));
      // surfaces 1 plaster... : which picture goes on which surface
      if (m == 1) k = p.x > uLand.x + 700. && p.y > .35 && p.y < 3. ? 5 : 1; else if (m == 3) k = aC.r > aC.g * 1.45 || aC.b > aC.r ? 6 : 3; else if (m == 5) k = 0; else if (m == 7) { u = vec2(p.x + p.y * .8, p.z - p.y * .8); }
      #ifdef COUNTRY
        if (m == 4 && p.x < uLand.x + 800.) u *= 1.9; // field stones, no ashlar
      #endif
      #ifndef PLAIN
        if (m == 7) p += vec3(.8, .25, .6) * sin(uEye.w * vec3(1.3, 1.9, 1.1) + p.zxy * .017) * 2.;
      #endif
      vP = p; vN = n; vM = ivec2(k, m); vT = u / S[k]; vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a * 3.984);
      if (m == 5) { vec3 c = floor(p * vec3(.021, .011, .021)); float h = fract(sin(dot(c, vec3(12.99, 78.23, 37.72))) * 4375.85); vC.a *= uSunC.w * (.62 + .55 * h + .07 * sin(uEye.w * (2. + 5. * h) + h * 40.)); vC.rgb = mix(vec3(.035, .035, .04), vC.rgb, clamp(uSunC.w * 1.6, 0., 1.)); }
      gl_Position = uVP * vec4(p, 1.); if (m == 10) gl_Position.z -= 5. / gl_Position.w; // beams win over the wall they lie on
    }`;
  const F_MESH = `in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vT; flat in ivec2 vM; out vec4 o;
    /* The light of the sky. Under trees it comes through leaves by day. */
    #ifdef COUNTRY
      const vec3 UNDER = vec3(1.36, 1.38, 1.20); // late autumn: hardly any green comes down through the leaves, and half of them are off
    #else
      const vec3 UNDER = vec3(1.06, 1.34, .76);
    #endif
    vec3 above(float up) { return mix(uGnd.rgb, uSky.rgb, up * .5 + .5) * mix(vec3(1.), UNDER, clamp((uLand.x + 300. - vP.x) * .00125, 0., 1.) * (1. - uDisc.w)); }
    void main() {
      vec3 V = uEye.xyz - vP; float d = length(V); V /= d;
      #ifdef CUT
        if ((vM.y == 7 || vM.y == 8) && between(V, d) * 1.01 > ign(gl_FragCoord.xy)) discard; // a tree between you and whoever you are melts away
      #endif
      vec3 F = normalize(vN), N = F, c = vC.rgb, S = uSun.xyz; float em = vC.a;
      #if defined(PLAIN) && defined(COUNTRY)
        bool told = em > .008 && em < .03; int mark = (vM.y == 10 || vM.y == 3) && em > .008 && em < .09 ? int(em * 64. + .5) : 0; if (mark > 0) { if (dot(F, V) < 0.) N = F = -F; c *= yard(vP, F, vM.y, mark, d).r * 2. * gHue; em = 0.; } else if (vM.y == 4 || vM.y == 3) { vec4 x = vec4(.5); if (laid(x, vP, F, vC.rgb, vM.y, d)) c *= x.r * 2. * gHue; } if (told && vM.y == 1) { c = earth(vC.rgb, vP, d); em = 0.; } else if (vP.x < uLand.x + 800.) { c = aged(c, vP, F, told && vM.y == 8 ? 18 : vM.y, d); if (vM.y == 8) em = 0.; } else if (vM.y == 8) c = trunk(c, vP, F, d); else c = weathered(c, vP, F, vM.y, d);
      #endif
      #ifdef PLAIN
        c *= .96;
        if (vM.y == 9) c = mix(c, uFog.rgb * .8, .45); vec2 q = open(vP, N.xz * 14.);
        float nl = dot(N, S); vec3 L = above(N.y) * q.x, R = vec3(0.);
        if (nl > 0.) { // the wide shadow map reaches further than this program begins: with only the guess, shadows would end in a straight line and jump as you run
          vec3 f = (uSF * vec4(vP + N * (1.15 - nl) * uRim.w * 2.6, 1.)).xyz; vec2 g = abs(f.xy - .5); float s = q.y, k = max(g.x, g.y); if (k < .495) s = mix(textureLod(uShadowFar, f, 0.), s, smoothstep(.42, .49, k)); L += uSunC.rgb * nl * .92 * s;
          if (vM.x > 3 && vM.x < 7) { float h = max(dot(N, normalize(S + V)), 0.); h *= h; h *= h; h *= h; R = uSunC.rgb * (h * h * h * .16 * s); } // roofs and paving shine near you, so here too
        }
        #ifdef LOOK
          c = night(c, F, vM.y, .5) * mix(1., 1. - .55 * smoothstep(260., 620., vP.y), uNMirror.w); L += windows(vP, N); // as in worn() near you: a pale gable must not melt into the sky
        #endif
        #ifdef COUNTRY
          if (gWater > 0.) L += uSky.rgb * gWater * 4.;
        #endif
        o = show(air(pale(c) * L + R + vC.rgb * em, vP, -V, d));
      #else
        vec4 x = texture(uTex, vec3(vT, float(vM.x))); float spec = 0.;
        #ifdef LOOK
          if ((vM.y == 1 || vM.y == 4) && F.y > .97 && vP.y > -.5 && vP.y < 3.) x = paved(x, vP);
        #endif
        findRoom(vP);
        #ifdef COUNTRY
          int mark = (vM.y == 10 || vM.y == 3) && em > .008 && em < .09 ? int(em * 64. + .5) : 0; // what stands in the yards says so in its glow (js/yards.js); a single board is seen from both sides
          if (mark > 0) { if (dot(F, V) < 0.) N = F = -F; x = yard(vP, F, vM.y, mark, d); c *= gHue; em = 0.; } else if (vM.y == 4 || vM.y == 3 || vM.y == 10 && vP.x < 6000.) { if (laid(x, vP, F, vC.rgb, vM.y, d)) N = F; c *= gHue; }
        #endif
        #if BUMP
          float wide = textureLod(uTex, vec3(vP.xz * .0011 + vP.y * .0007, 11.), min(.5 + d * .0009, 4.)).g; // light and dark patches many metres wide; so wide that they never need the dear slanted look
        #else
          const float wide = .5; // the simplest picture pays for the dark corners with them
        #endif
        if (vM.y == 9) { // water: slow waves, the sky in it, and a road of light toward the moon
          vec4 y = texture(uTex, vec3(vP.xz / 170. + uEye.w * vec2(-.021, .034), 9.)), z = texture(uTex, vec3(vP.xz / 640. + uEye.w * vec2(.013, .008), 9.)); vec2 w = (y.gb + z.gb - 1.) * (1. - smoothstep(300., 3000., d) * .7);
          #ifdef WET
            if (uWet.y > .01 && d < 1100.) w += drops(vP.xz) * smoothstep(1100., 500., d);
          #endif
          N = normalize(vec3(w.x * 1.1, 1., w.y * 1.1)); float fr = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.); vec3 R = reflect(-V, N); c = c * mix(uGnd.rgb, uSky.rgb, .8) * 1.3 * (.7 + .6 * z.a); c = mix(c, mix(haze(R), max(uSky.rgb * 1.2, uFog.rgb * .8), clamp(R.y * 1.6, 0., 1.)), min(fr + .08, 1.));
          float nl = max(S.y, 0.), g = pow(max(dot(R, S), 0.), 90.) * 3. + pow(max(dot(R, S), 0.), 12.) * .12; c += uSunC.rgb * g * shade(vP, vec3(0., 1., 0.), nl, 1.); if (uLamps > 0) c += lamps(vP, N) * .10; o = show(air(c, vP, -V, d)); return;
        }
        #ifdef LOOK
          c = c * x.r * 2.; if (gRoom <= 0. && vM.y != 1 && vM.y != 5 && vM.y != 7 && !(vM.y == 4 && vP.y < 3.)) c = night(c, F, vM.y, wide) * worn(vP, F, d); else c *= .80 + .40 * wide;
        #else
        c *= x.r * 2. * (.80 + .40 * wide);
        #endif
        bool soil = false;
        #ifdef COUNTRY
          soil = vM.y == 1 && em > .008 && em < .03; if (soil) { em = 0.; if (gRoom <= 0.) c = mix(c, earth(vC.rgb, vP, d) * mix(.80, 1.20, x.r), smoothstep(6290., 6215., vP.x)); } else if (gRoom <= 0.) { if (vP.x < uLand.x + 800.) { c = aged(c, vP, F, vM.y == 8 && em > .008 ? 18 : vM.y, d); if (vM.y == 8) em = 0.; } else if (vM.y == 8) c = trunk(c, vP, F, d); else c = weathered(c, vP, F, vM.y, d); }
          if (gRoom > 0. && vP.x < uLand.x + 800.) c = smoked(c, vP, F, vM.y, d);
        #endif
        #if BUMP
          if (vM.y != 7 && vM.y != 5) { bool flatly = abs(F.y) > .985 || vM.y == 1; vec3 T = flatly ? vec3(1., 0., 0.) : normalize(vec3(-F.z, 0., F.x)), B = flatly ? vec3(0., 0., 1.) : cross(T, F); vec2 bm = x.gb - .5; N = normalize(F + (T * bm.x + B * bm.y) * 1.5); }
          #ifdef COUNTRY
            if (soil) N = normalize(mix(N + vec3(gLean.x, 0., gLean.y) * 1.8, F, gWater)); if (soil) { float g = textureLod(uDim, vP.xz * uMap.xy, 0.).g; c *= 1. - .50 * smoothstep(.05, .30, g) - .22 * smoothstep(.20, .42, g) * (1. - uNMirror.w); } // where wall and ground meet the earth is dark and wet from the eaves
          #endif
        #endif
        if (vP.y < 46. && (vM.y == 2 || vM.y == 4)) c *= 1. - (F.y > .7 ? .22 : .38) * min(1., .92 - vP.y * .02); // dirt at the foot of walls
        vec2 q = open(vP, F.xz * 14.); float nl = dot(N, S), leaf = vM.y == 7 ? .35 : 0., s = shade(vP, F, max(dot(F, S), leaf), q.y);
        float by = max(0., 1. - d / 1200.); vec3 L = above(N.y) * (q.x + q.x * uLand.w * by * by) + uSunC.rgb * max((nl + leaf) / (1. + leaf), 0.) * s;
        if (vM.x == 5 || vM.x == 6 || vM.x == 4) { float h = max(dot(N, normalize(S + V)), 0.); h *= h; h *= h; h *= h; spec = h * h * h * (x.a * .5 + .1) * s; }
        if (gRoom > 0.) { // indoors: no sky, no rain and no mist, only what comes in at the door (the sun too, where the shadow map lets it) and what burns there
          o = show(mix(c, pale(c), .25) * (within(vP, N) + uSunC.rgb * max(nl, 0.) * s) + (uLamps > 0 ? c * lamps(vP, N) : vec3(0.)) + vC.rgb * em); return;
        }
        vec3 l; bool dry = true;
        #ifdef LOOK
          vec3 shine = vM.y == 5 && em > 0. && d < 1500. ? mix(vC.rgb, panes(vP, F, V, vC.rgb, d), smoothstep(1500., 1100., d) * uNMirror.w) * em : vC.rgb * em; if (vM.y == 5) shine *= mix(vec3(1.), vec3(.60, .47, .60), uNMirror.w); // tallow, not gold
          #ifdef COUNTRY
            if (vM.y == 5 && em > 0. && vP.x < uLand.x + 750.) shine = hearth(vP, F, V, vC.rgb, d) * em; // holes in a wall, no panes
          #endif
          #ifdef WET
            if (uWet.x > .001 && F.y > .35 && vM.y != 7) { dry = false; spec *= 1. - uWet.x; l = soak(vP, c, L, N, F, V, d, x, q.x, s); }
          #endif
          if (blind(vC.rgb, F, vM.y, vP.y)) { dry = false; l = dark(vP, F, V, d, q.x); }
          if (dry) l = pale(c) * L + c * lamps(vP, N);
          #ifdef COUNTRY
            if (gWater > 0.) { // the sky in the puddles of a path
              vec3 M = normalize(vec3(gLean.x * .10, 1., gLean.y * .10)), R = reflect(-V, M); float fr = 1. - max(dot(M, V), 0.); fr *= fr; fr *= fr; l = mix(l, pooled(vP, R, mix(.45 + .55 * s, .92, 1. - uNMirror.w)), gWater * (.16 + .80 * fr));
            }
            if (soil && gDamp > .02) { vec3 R = reflect(-V, N); float fr = 1. - max(dot(N, V), 0.); fr *= fr; l += mix(uFog.rgb, uSky.rgb * .5, clamp(R.y * 1.6, 0., 1.)) * gDamp * (1. - gWater) * q.x * (.02 + .20 * fr * fr) * (.3 + 1.4 * x.r); } // wet mud shines a little toward the sky
          #endif
          o = show(air(l + c * spill(vP, N) + uSunC.rgb * spec * .45 + shine, vP, -V, d)); return;
        #endif
        #ifdef WET
        if (uWet.x > .001 && F.y > .35 && vM.y != 7) { dry = false; // rain on it: darker, puddles in the hollows, and moon, sky and lamps in the water
          float wet = uWet.x * smoothstep(.35, .8, F.y), pud = F.y > .97 ? smoothstep(.52, .70, textureLod(uTex, vec3(vP.xz / 610. + .3, 11.), min(d * .0012, 4.)).r) * wet : 0.; c *= mix(1., mix(.62, .46, pud), wet); spec *= 1. - wet;
          vec3 M = mix(N, F, .45 + .5 * pud); vec2 r = uWet.y > .01 && F.y > .9 && d < 700. ? drops(vP.xz) * smoothstep(700., 300., d) * wet * (vM.x == 1 ? .3 : 1.) : vec2(0.); M = normalize(M + vec3(r.x, 0., r.y) * .8);
          float fr = 1. - max(dot(M, V), 0.), k = wet * (.30 + .70 * pud); fr *= fr; fr *= fr; vec3 R = reflect(-V, M); l = pale(c) * L + (mix(haze(R), uSky.rgb, clamp(R.y * 1.4, 0., 1.)) * (.05 + .75 * fr) * q.x + dot(abs(r), vec2(1.)) * uSky.rgb * .9) * k;
          if (s > 0.) { // toward the moon the whole street shimmers
            float road = max(dot(normalize(S.xz), normalize(-V.xz)), 0.), g = max(dot(M, normalize(S + V)), 0.); road *= road; road *= road; road *= road; road *= road; road *= road; g *= g; g *= g; g *= g; g *= g; g *= g; g *= g; g *= g; // the 32nd and the 128th power
            l += uSunC.rgb * (g * 1.5 + road * smoothstep(0., .35, dot(M.xz, V.xz + S.xz) + .16) * (.10 + .8 * fr)) * k * s;
          } if (uLamps > 0) { vec3 m = vec3(0.); l += c * lamps(vP, N, M, V, m); l += m * k; }
        }
        #endif
        if (dry) { l = pale(c) * L; if (uLamps > 0) l += c * lamps(vP, N); }
        o = show(air(l + c * spill(vP, N) + uSunC.rgb * spec * .45 + vC.rgb * em, vP, -V, d));
      #endif
    }`;
  const CAP_IN = 'layout(location=0) in vec4 aU; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; layout(location=7) in vec4 iM;';
  const CAP_AT = `vec3 d = iB.xyz - iA.xyz; float l = length(d); d = l > 1e-3 ? d / l : vec3(0., 1., 0.); vec3 x = normalize(cross(abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), d)), z = cross(x, d);
      vec3 n = x * aU.x + d * aU.y + z * aU.z, p = mix(iA.xyz, iB.xyz, aU.w) + n * mix(iA.w, iB.w, aU.w);`;
  const BOX_IN = 'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=4) in vec4 iA; layout(location=5) in vec4 iX; layout(location=6) in vec4 iY; layout(location=7) in vec4 iZ; layout(location=8) in vec4 iM;';
  const BOX_AT = 'vec3 p = iA.xyz + iX.xyz * aP.x + iY.xyz * aP.y + iZ.xyz * aP.z, n = normalize(iX.xyz * aN.x + iY.xyz * aN.y + iZ.xyz * aN.z);';
  const FIG_OUT = 'out vec3 vP; out vec3 vN; out vec3 vU; flat out vec4 vC; flat out vec3 vM;', END = 'vP = p; vN = n; gl_Position = uVP * vec4(p, 1.); }';
  const V_CAP = `${CAP_IN} ${FIG_OUT} void main() { ${CAP_AT} vU = vec3(aU.x * iA.w, aU.w * l + aU.y * iA.w, aU.z * iA.w) + iC.gbr * 40.; vC = vec4(pow(iC.rgb, vec3(2.2)), iC.a); vM = iM.xyz; ${END}`;
  const V_BOX = `${BOX_IN} ${FIG_OUT} void main() { ${BOX_AT} vU = vec3(aP.x * length(iX.xyz), aP.y * length(iY.xyz), aP.z * length(iZ.xyz)) + iM.x * 7.; vC = vec4(pow(vec3(iX.w, iY.w, iZ.w), vec3(2.2)), iA.w); vM = iM.xyz; ${END}`;
  /* vM: surface, rim light, how far faded away; below 0: he stands before whoever you are, and that much of him is thinned out. vU: where on the body itself, so that what is painted there goes along with it.
   * Surface 21 is bark and 22 the bark of a birch, on the limbs of js/stir.js: these have no rim light, and vM.y says which way the limb goes. */
  const F_FIG = `in vec3 vP; in vec3 vN; in vec3 vU; flat in vec4 vC; flat in vec3 vM; out vec4 o;
    float any1(float n) { return fract(sin(n * 12.9898 + vM.y * 3.7) * 4375.5453); }
    vec3 rind(vec3 c, vec3 P, vec3 N, float d) {
      vec2 D = vec2(cos(vM.y), sin(vM.y)); float t = dot(P.xz, D), w = atan(dot(N.xz, vec2(-D.y, D.x)), N.y), near = smoothstep(900., 250., d); c *= mix(.42, 1.08, smoothstep(-.85, .55, N.y)); // darker underneath, where no rain and no light comes
      if (vM.x < 21.5) { float a = abs(sin(w * 4.5 + 1.5 * sin(t * .17 + w) + .7 * sin(t * .43))), b = sin(t * .9 + 2.2 * sin(w * 3.)) * sin(t * .23 + w * 2.); return c * mix(1., mix(.42, 1.42, a) * (.88 + .22 * b), near); }
      c *= .90 + .10 * sin(t * .31 + w) * sin(t * .13 - w * 2.); float dark = 0.;
      for (int i = 0; i < 2; i++) { float g = i == 0 ? 2.3 : 7.9, k = floor(t / g), h = any1(k + float(i) * 57.), h2 = any1(k * 1.7 + 11.), h3 = any1(k * 2.3 + 31.), f = fract(t / g) - .5 - .4 * (h2 - .5), across = abs(mod(w - h * 6.283 + 3.1416, 6.2832) - 3.1416), reach = (i == 0 ? .25 : .5) + (i == 0 ? .9 : 1.5) * h3 * h3, thick = .001 + (i == 0 ? .10 : .13) * (.5 + h2) * sqrt(max(0., 1. - across / reach)) * (1. + .5 * sin(w * 11. + h * 30.));
        dark = max(dark, (1. - smoothstep(thick * .45, thick, abs(f))) * step(across, reach) * step(i == 0 ? .12 : .40, h)); }
      return mix(c, vec3(.022, .018, .015), dark * .88 * near); }
    void main() {
      vec3 V = uEye.xyz - vP; float d = length(V); V /= d;
      #ifdef CUT
        if (vM.z > 0. && vM.z > ign(gl_FragCoord.xy)) discard;
        if (vM.z < 0. && thinned(normalize(vN), V, d, -vM.z, .26 /* narrow: many parts lie inside one another */) > ign(gl_FragCoord.xy)) discard;
        if (vM.x > 6.5 && vM.x < 8.5 && between(V, d) * 1.01 > ign(gl_FragCoord.xy)) discard;
      #endif
      vec3 N = normalize(vN), c = vC.rgb; float nl = dot(N, uSun.xyz);
      #ifdef COUNTRY
        if (uNMirror.w < 1.) { // by day a coat of one clean colour shines like paint beside cloth and earth: it gets patches, strands and dirt, and the body its rough edge
          float z = max(log2(max(d, 60.) * .9) - 5., 0.), a = textureLod(uTex, vec3(vU.xz * .021 + vU.y * vec2(.013, .017), 11.), z).r, b = textureLod(uTex, vec3((vU.x + vU.z) * .16, vU.y * .030, 11.), z).g, e = textureLod(uTex, vec3(vU.yx * .090 + vU.z * .05, 11.), z).r;
          vec3 k = mix(c, dot(c, vec3(.30, .55, .15)) * vec3(1.05, 1., .90), .46) * .80 * mix(.58, 1.34, a) * mix(.66, 1.32, b) * mix(.80, 1.20, e); N = normalize(N + (vec3(b, a, e) - .5) * .85); c = mix(k, c, uNMirror.w); nl = dot(N, uSun.xyz);
        }
      #endif
      bool bark = vM.x > 20.5; if (bark) c = rind(c, vP, N, d); float edge = bark ? 0. : vM.y;
      findRoom(vP);
      if (gRoom > 0.) { float e = 1. - max(dot(N, V), 0.); o = show(mix(c, pale(c), .2) * (within(vP, N) * 1.15 + uSunC.rgb * max(nl, 0.) * shade(vP, N, nl, 0.)) + c * lamps(vP, N) + c * vC.a + uRim.rgb * vM.y * pow(e, 2.6) * .05); return; }
      vec2 q = open(vP, vec2(0.)); vec3 L = mix(uGnd.rgb, uSky.rgb, N.y * .5 + .5) * q.x * (1.05 + uLand.w * exp(-d / 420.)) + uSunC.rgb * max(nl, 0.) * shade(vP, N, nl, q.y); float e = 1. - max(dot(N, V), 0.); vec3 R = uRim.rgb * edge * pow(e, 2.6) * (.10 + .90 * max(N.y, 0.));
      float k = vM.x > 6.5 ? 0. : uWet.w * (1. - min(vM.y, 1.));
      if (k > .01) { // so that you see who is there, animals most of all: a dark coat gets darker than any ground, with a pale edge round it; a pale one gets paler, but only out of the moonlight, where the ground is as pale. Asked for a step outside the body, or it would stand in its own shadow
        float m = shade1(vP + uSun.xyz * 24., q.y) * smoothstep(.15, .45, uSunC.g), b = smoothstep(.05, .20, dot(c, vec3(.30, .55, .15))); L *= 1. - .72 * k * (1. - b); R += uRim.rgb * mix(vec3(1.), c / max(max(c.r, c.g), max(c.b, .01)) * vec3(1.9, 1.15, .75), .8 * b) * k * (mix(.14, .34, b) * e * e * e * (1. - .4 * m) + .13 * b * (1. - m)) * (.35 + .65 * max(N.y, 0.));
      }
      o = show(air(mix(c, pale(c), .6 - .35 * k) * L + c * (lamps(vP, N) + spill(vP, N)) + c * vC.a + R, vP, -V, d));
    }`;
  /* Somebody far away: lit at the corners, one look at the wide shadow map for the whole shape. */
  // The shadow map may only be read in the second half of a program: Windows browsers cannot build a first half that reads one, and lose the whole picture (tests/windows.js)
  const V_FAR = `${CAP_IN} out vec3 vK; out vec3 vP; out vec3 vS; flat out vec3 vF; void main() { ${CAP_AT}
      vF = (uSF * vec4(iA.xyz + vec3(0., 9., 0.), 1.)).xyz; vec3 c = pow(iC.rgb, vec3(2.2));
      vK = c * (mix(uGnd.rgb, uSky.rgb, n.y * .5 + .5) + iC.a); vS = c * uSunC.rgb * max(dot(n, uSun.xyz), 0.); vP = p; gl_Position = uVP * vec4(p, 1.); }`;
  const F_FAR = `uniform sampler2DShadow uShadowFar; uniform sampler2DArray uTex; in vec3 vK; in vec3 vP; in vec3 vS; flat in vec3 vF; out vec4 o; AIRHERE
    void main() { vec2 g = abs(vF.xy - .5); float s = max(g.x, g.y) < .49 ? textureLod(uShadowFar, vF, 0.) : 1.; vec3 v = vP - uEye.xyz; float d = length(v); o = show(air(vK + vS * s, vP, v / d, d)); }`;
  const V_DMESH = 'layout(location=0) in vec3 aP; uniform mat4 uTo; void main() { gl_Position = uTo * vec4(aP, 1.); }';
  const V_DCAP = `${CAP_IN} uniform mat4 uTo; void main() { ${CAP_AT} gl_Position = uTo * vec4(p, 1.); }`, V_DBOX = `${BOX_IN} uniform mat4 uTo; void main() { ${BOX_AT} gl_Position = uTo * vec4(p, 1.); }`;
  const F_NONE = 'void main() {}';
  /* The map of dark corners, made once when the world is there. First the region from straight above, as heights (leaves and thin things left out); then for every spot how much sky it sees, in twelve directions out to a street's width.
   * What stands under a roof is as light as the way out is short. A single wall takes half the sky and still counts as open: only where a second one stands opposite does it get dark. */
  const V_TOPS = 'layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; flat out int vL; uniform vec2 uBox; void main() { vL = int(aN.w + .5); gl_Position = vec4(aP.xz / uBox * 2. - 1., (900. - aP.y) / 520. - 1., 1.); }';
  const F_TOPS = 'flat in int vL; void main() { if (vL == 7) discard; }';
  const F_DIM = `uniform sampler2D uPic; uniform vec2 uBox; in vec2 vQ; out vec4 o;
    float top(vec2 p) { return 900. - 1040. * textureLod(uPic, p / uBox, 0.).r; }
    void main() {
      vec2 p = (vQ * .5 + .5) * uBox; float T = top(p), F = min(T, 0.), near = 0., sky = 0., high = 0., lid = 0., cov = 0.;
      if (p.x < uLand.x + 300.) { F = T; for (int i = 0; i < 12; i++) { float a = float(i) * .5236; F = min(F, top(p + vec2(cos(a), sin(a)) * (i % 2 == 0 ? 34. : 60.))); } } // hills: the lowest place around, the town is flat
      for (int i = 0; i < 8; i++) { float a = float(i) * .7854 + .39, t = top(p + vec2(cos(a), sin(a)) * 11.) - F; if (t > 14.) { lid = max(lid, t); cov += .125; } } bool in_ = T > F + 14.;
      for (int i = 0; i < 12; i++) {
        float a = (float(i) + .5) * .5236, j = .8 + .4 * fract(float(i) * .618), d = 8., s = 0., way = in_ ? -1. : 0., m = 0., n = 0.; vec2 u = vec2(cos(a), sin(a));
        for (int k = 0; k < 8; k++) { float e = d * j, t = top(p + u * e) - F; if (t < 14.) { if (way < 0.) way = e; } else { if (n == 0.) n = max(0., 1. - e / 58.) * min(t / 34., 1.); if (way >= 0.) { s = max(s, (t - 3.) / e); m = max(m, t); } } d *= 1.62; }
        near += n; high += m; if (way >= 0.) sky += 1. / ((1. + s * s) * (1. + way * way / 2000.));
      }
      if (lid < 14.) lid = high / 12.; o = vec4(mix(.24, 1., smoothstep(.10, .47, sky / 12.)) * (1. - .30 * (in_ ? .5 + .5 * cov : 0.)), min(near / 12., .496) + (in_ ? .5 : 0.), (F + 140.) / 1040., ((in_ ? T : F + max(lid, 24.)) + 140.) / 1040.);
    }`;
  /* Smooths it, or narrow alleys get stripes: the open air only with the open air and what is under a roof only with its like (that is what the upper half of g said), so nothing leaks through a wall. */
  const F_EVEN = `uniform sampler2D uPic; in vec2 vQ; out vec4 o;
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(uPic, 0) - 1; vec4 m = texelFetch(uPic, p, 0), s = vec4(0.); bool in_ = m.g > .499;
      for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { vec4 q = texelFetch(uPic, clamp(p + ivec2(x, y), ivec2(0), top), 0); if (q.g > .499 == in_) s += vec4(q.r, q.a, 1., 0.) * exp(-float(x * x + y * y) * .13); }
      o = vec4(s.x / s.z, m.g - (in_ ? .5 : 0.), m.b, s.y / s.z);
    }`;
  const V_FULL = 'out vec2 vQ; void main() { vQ = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(vQ, .99999, 1.); }';
  const F_SKY = `uniform vec3 uF, uR, uU; uniform vec4 uZen, uEast; uniform vec3 uCloud, uBall, uMoon; uniform float uDiscR; uniform sampler2DArray uTex; in vec2 vQ; out vec4 o; AIRHERE
    float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    void main() {
      vec3 d = normalize(uF + uR * vQ.x + uU * vQ.y); float h = clamp(d.y, 0., 1.), a = dot(d, uMoon), up = smoothstep(.0, .10, d.y); vec3 c = mix(haze(d), uZen.rgb, pow(h, .42));
      c += uEast.rgb * pow(max(dot(normalize(d.xz + 1e-4), vec2(.95, -.31)), 0.), 2.) * exp(-max(d.y, 0.) * uEast.w);
      if (uZen.w > 0.) { vec3 q = d * 120., g = floor(q); float r = h3(g); c += uZen.w * step(.986, r) * smoothstep(.02, .30, d.y) * smoothstep(.17, .03, length(fract(q) - .5)) * (.2 + 1.0 * h3(g + 7.)) * (.8 + .2 * sin(uEye.w * 3. + r * 900.)); }
      vec3 m = uBall * smoothstep(uDiscR, uDiscR + (1. - uDiscR) * .18, a); if (uDiscR < .9993 && a > uDiscR) { // the full moon: a ball with dark seas on it, bright towards the middle, its face always the same way up
        vec3 r = normalize(cross(uMoon, vec3(0., 1., 0.))), w = cross(r, uMoon); vec2 q = vec2(dot(d, r), dot(d, w)) / sqrt(1. - uDiscR * uDiscR); float e = min(dot(q, q), 1.), z = sqrt(1. - e); vec2 g = q / (1. + z);
        float sea = smoothstep(.42, .62, textureLod(uTex, vec3(g * .16 + vec2(.31, .47), 11.), 0.).r * .62 + textureLod(uTex, vec3(g * .47 + vec2(.13, .71), 11.), 0.).g * .38), fine = textureLod(uTex, vec3(g * 1.3 + .27, 11.), 0.).g;
        m *= mix(.46, .15, sea) * (.78 + .44 * fine) * mix(.50, 1., pow(z, .55)); }
      c += uDisc.rgb * (1.5 * pow(max(a, 0.), 220.) + .40 * pow(max(a, 0.), 20.));
      // clouds, and now and then one of them over the moon
      vec2 q = d.xz / (max(d.y, 0.) + .16); float far = clamp(2. - d.y * 9., 0., 2.), n = textureLod(uTex, vec3(q * .055 + uEye.w * vec2(.0011, .0004), 11.), far * .5).r * .68 + textureLod(uTex, vec3(q * .19 + uEye.w * vec2(.0019, .0011), 11.), far).g * .32;
      float moonlid = min(uFog.w, 1.), k = smoothstep(.47 - moonlid * .10, .74, n + moonlid * .32 * smoothstep(.93, .998, a)) * up; vec3 lit = uCloud * (.72 + .5 * n) + uDisc.rgb * (1.1 * pow(max(a, 0.), 70.) + .3 * pow(max(a, 0.), 9.)) * (.2 + 1.5 * n); c = mix(c + m * (1. - k), lit, k * .9);
      #ifdef LOOK
        float lid = clamp(uFog.w - 1., 0., 1.); if (lid > 0.) { // by day the sky is closed: heavy bellies of cloud in rows that crowd toward the horizon, and one paler place where the sun stands behind them
          vec2 b = d.xz / (max(d.y, 0.) + .20) + uEye.w * vec2(.0040, .0016); float n1 = textureLod(uTex, vec3(b * vec2(.041, .060), 11.), far * .5).r, n2 = textureLod(uTex, vec3(b.yx * vec2(.120, .092) + n1 * .10 + .3, 11.), far * .8).g, n3 = textureLod(uTex, vec3(b * .37 + n2 * .08, 11.), far * 1.6).r, w = n1 * .56 + n2 * .28 + n3 * .16, thin = smoothstep(.34, .66, w); a = max(a, 0.);
          vec3 s = mix(uZen.rgb, uCloud, thin * .80 + .20 * smoothstep(.45, .75, n2)); s *= .92 + .16 * n3; s += uDisc.rgb * (1.5 * pow(a, 60.) + .55 * pow(a, 7.)) * (.25 + 1.1 * thin) + uBall * smoothstep(.9992, .9999, a) * thin * .35; c = mix(c, mix(s, uFog.rgb + uDisc.rgb * a * a * a * a, exp(-max(d.y, 0.) * 7.) * .88), lid);
        }
      #endif
      o = show(c);
    }`;
  /* Sprites are mixed so that bright warm ones add their light and dull ones cover. kind 0 soft, 1 ring, 2 disc, 3 the halo of a window, 0.3 a puff (G.puff).
   * A soft one that lies flat may lie on a slope: width is then G.lean(east, south) */
  const V_SPR = `layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iC; layout(location=6) in vec4 iK; uniform vec3 uR, uU; out vec2 vQ; out vec4 vC; out vec3 vAt; flat out vec4 vK;
    void main() { vQ = aP; vK = iK; vec3 c = iA.xyz, e = uEye.xyz - c; float d = length(e), q = d * uSky.w, a = iC.a * (iK.z > .5 ? 1. : exp(-q * sqrt(q))); if (iK.x > 2.5) { c += e / d * 13.; a *= uSunC.w * smoothstep(4200., 2400., d); }
      // a window's halo from the other side of a wall would poke through into the room with a hard edge
      if (iK.x > 2.5) for (int i = 0; i < int(uIn.x); i++) { vec4 A = uRoomA[i], B = uRoomB[i]; vec2 g = uEye.xz - A.xy, h = iA.xz - A.xy, me = abs(vec2(g.x * A.z + g.y * A.w, g.y * A.z - g.x * A.w)), it = abs(vec2(h.x * A.z + h.y * A.w, h.y * A.z - h.x * A.w)); if (all(lessThan(me, B.xy + 8.)) && uEye.y < B.z + 8. && all(lessThan(it, B.xy + 80.)) && !all(lessThan(it, B.xy))) a = 0.; }
      if (a < .004) { gl_Position = vec4(2., 2., 2., 1.); return; } vec2 k = iK.x < .1 && iK.w > 1. ? vec2(floor(iK.w / 256.), mod(iK.w, 256.)) / 40. - 3.2 : vec2(0.); vec3 p = c + (iK.y < .5 ? uR * aP.x + uU * aP.y : vec3(aP.x, dot(aP, k), aP.y)) * iA.w; vAt = p; vC = vec4(iC.rgb, a); gl_Position = uVP * vec4(p, 1.); if (iK.y > .5) gl_Position.z -= 28. / gl_Position.w; }`; // what lies on the ground wins over paving, which lies a little higher than the ground
  /* What is left of a puff at a place: it is torn, thins out toward the floor under it (vK.w), and gives way round the body between uBa and uBb (uBa.w: how thick), further below him than above, for his legs. So it never ends in a line and never lies on him like a disc. */
  const PUFF = `in vec3 vAt; uniform vec4 uBa, uBb;
    float puff(vec2 q, vec4 k) { if (k.x < .2 || k.x > .4) return 1.; float s = k.z * 60.; vec2 u = q * 2.6 + s; float t = sin(u.x + 1.7 * sin(u.y * .8 + s)) * sin(u.y * 1.3 + 1.4 * sin(u.x * .7)); vec3 w = uBb.xyz - uBa.xyz, d = vAt - uBa.xyz; d -= w * clamp(dot(d, w) / max(dot(w, w), 1.), 0., 1.); if (d.y < 0.) d.y *= .55;
      return (.62 + .38 * t) * smoothstep(0., 9., vAt.y - k.w) * smoothstep(uBa.w, uBa.w + 18., length(d)); }
    `;
  const F_SPR = `in vec2 vQ; in vec4 vC; flat in vec4 vK; out vec4 o;
    void main() { float r = length(vQ), a = 0.; if (vK.x < .5 || vK.x > 2.5) { a = max(0., 1. - r); a *= a; } else if (vK.x < 1.5) a = smoothstep(vK.w, 0., abs(r - (1. - vK.w))); else a = smoothstep(1., .82, r);
      a *= vC.a * puff(vQ, vK); if (a < .003) discard; o = vec4(vC.rgb * a, vK.x < .5 && vC.r > .97 || vK.x > 2.5 ? a * .15 : a); }`;
  const V_FAN = 'layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; out vec4 vC; void main() { vC = aC; gl_Position = uVP * vec4(aP, 1.); }';
  const F_FAN = 'in vec4 vC; out vec4 o; void main() { float a = abs(vC.a); o = vec4(vC.rgb * a, vC.a < 0. ? 0. : a); }';
  /* The small pictures on surfaces, painted once at the start. r: how light (.5 is as it is), gb: which way it leans, a: a second pattern. They repeat without a seam.
   * In two steps: F_TEX paints how light and how high it is (the height in ba, sixteen bits), F_LEAN sees from the heights next door which way it leans.
   * One program that works out five heights by itself keeps a Windows browser busy for ten seconds the first time the page opens. For the same reason ground, cobbles and leaves (CELLS) have a program of their own. */
  const F_TEX = `uniform int uLayer; in vec2 vQ; out vec4 o; vec3 K; // K is tint, shine, spare
    float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float pn(vec2 p, vec2 n) { p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = mod(i, n), b = mod(i + 1., n); return mix(mix(h2(a), h2(vec2(b.x, a.y)), f.x), mix(h2(vec2(a.x, b.y)), h2(b), f.x), f.y); }
    float fb(vec2 u, float n) { return pn(u, vec2(n)) * .5 + pn(u + .37, vec2(n * 2.)) * .27 + pn(u + .11, vec2(n * 4.)) * .15 + pn(u + .73, vec2(n * 8.)) * .08; }
    vec3 cell(vec2 u, float n) { u *= n; vec2 i = floor(u), f = fract(u); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n), r = g + .5 + .36 * (vec2(h2(c), h2(c + 17.)) * 2. - 1.) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h2(c + 5.); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b) - sqrt(a), id); }
    float H(vec2 u) {
      #ifdef CELLS
      if (uLayer == 1) { float g = fb(u, 9.), p = cell(u, 34.).x; K = vec3(.66 + .52 * g + .16 * pn(u, vec2(90.)) - .10 * smoothstep(.30, .16, p), 0., 0.); return g * 1.5 + .4 * pn(u, vec2(90.)); }
      if (uLayer == 5) { vec3 c = cell(u, 17.); float m = smoothstep(.02, .30, c.y), g = pn(u, vec2(80.)); K = vec3((.66 + .42 * c.z + .14 * g) * mix(.55, 1., m), m * .9, 0.); return m * 2.2 - c.x * .9; }
      vec3 c = cell(u, 15.), e = cell(u + .31, 30.); K = vec3(.52 + .42 * c.z + .34 * e.z - .24 * c.x, 0., 0.); return (1. - c.x) * 1.4;
      #else
      if (uLayer == 2) { float g = fb(u, 7.), s = pn(u, vec2(30., 3.)); K = vec3(.80 + .28 * g + .10 * s, 0., 0.); return g * .8 + pn(u, vec2(60.)) * .25; }
      if (uLayer == 3) { float r = fract(u.y * 5. + .04 * pn(u, vec2(24., 5.))), s = pn(u, vec2(110., 7.)), t = pn(u + .3, vec2(200., 16.)); K = vec3((.62 + .36 * s + .26 * t) * mix(.74, 1.05, smoothstep(0., .22, r)), 0., 0.); return s * 1.3 + t * .7 + (1. - r) * 1.6; }
      if (uLayer == 4) { vec2 w = u * vec2(8., 12.); w.x += mod(floor(w.y), 2.) * .5; vec2 c = mod(floor(w), vec2(8., 12.)), f = abs(fract(w) - .5) * vec2(1., .75); float m = smoothstep(0., .07, min(.5 - f.x, .375 - f.y)), g = fb(u, 12.); K = vec3((.72 + .30 * h2(c) + .26 * g) * mix(.62, 1., m), .4 * m, 0.); return m * 1.5 + g * 1.1 + h2(c + 3.) * .3; }
      if (uLayer == 6) { vec2 w = u * vec2(14., 12.); w.x += mod(floor(w.y), 2.) * .5; vec2 c = mod(floor(w), vec2(14., 12.)), f = fract(w); float e = smoothstep(.0, .10, f.x) * smoothstep(1., .90, f.x), v = smoothstep(0., .14, f.y); K = vec3((.70 + .42 * h2(c) + .12 * fb(u, 12.)) * mix(.60, 1., v) * mix(.80, 1., e), .55 * v, 0.); return (1. - f.y) * 1.8 * v + e * .5 + sin(f.x * 3.14) * .5; }
      if (uLayer == 8) { float s = pn(u + vec2(.03 * pn(u, vec2(5.)), 0.), vec2(17., 3.)), t = pn(u, vec2(40., 9.)); K = vec3(.58 + .56 * s + .22 * t, 0., 0.); return s * 2.4 + t * .8; }
      if (uLayer == 9) { float g = fb(u, 6.); K = vec3(.5 + g, 0., g); return g * 3.2; }
      if (uLayer == 10) { float s = pn(u, vec2(26., 5.)), t = pn(u + .5, vec2(6., 40.)); K = vec3(.76 + .24 * s + .22 * t, 0., 0.); return s * .5 + t * .5; }
      if (uLayer == 11) { K = vec3(0.); return 0.; }
      float g = fb(u, 10.); K = vec3(.84 + .32 * g, 0., 0.); return g * .4;
      #endif
    }
    void main() { vec2 u = vQ * .5 + .5; if (uLayer == 11) { o = vec4(clamp((fb(u, 5.) - .5) * 1.5 + .5, 0., 1.), clamp((fb(u + .5, 8.) - .5) * 1.4 + .5, 0., 1.), .5, .5); return; }
      float h = floor(clamp((H(u) + 1.) / 5., 0., 1.) * 65535.), a = floor(h / 256.); o = vec4(clamp(K.x * .5, 0., 1.), uLayer == 9 ? K.z : K.y, a / 255., (h - a * 256.) / 255.); }`;
  const F_LEAN = `uniform sampler2D uPic; uniform int uLayer; out vec4 o;
    float h(int x, int y) { int n = textureSize(uPic, 0).x; vec4 t = texelFetch(uPic, (ivec2(gl_FragCoord.xy) + ivec2(x, y) + n) % n, 0); return (floor(t.b * 255. + .5) * 256. + floor(t.a * 255. + .5)) / 13107.; }
    void main() { vec4 t = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); if (uLayer == 11) { o = t; return; }
      vec2 d = .5 * vec2(h(1, 0) + h(2, 0) - h(-1, 0) - h(-2, 0), h(0, 1) + h(0, 2) - h(0, -1) - h(0, -2)); o = vec4(t.r, clamp(-d * float(textureSize(uPic, 0).x) / 512. * .75, -.48, .48) + .5, t.g); }`;

  /* Getting the card ready and giving it the town takes a while. It is written as generators that stop at every `yield` (with how much is done, 0 to 1, where that is known), so that load.js can do it a piece at a time and the
   * page stays awake: WW.makeGfx.steps(canvas), then the card's own takes(list). makeGfx and setWorld do the same at once, and nothing more where it has been done like that before. */
  const atOnce = (g) => { let r; do r = g.next(); while (!r.done); return r.value; }; let early = null;
  WW.makeGfx = function (canvas) { const e = early; early = null; return e && e.canvas === canvas ? e.G : atOnce(make(canvas, false)); };
  WW.makeGfx.steps = function* (canvas) { const G = yield* make(canvas, true); early = { canvas, G }; return G; };
  function* make(canvas, slow) {
    const gl = canvas.getContext('webgl2', { antialias: !WW.look, alpha: false, powerPreference: 'high-performance' }); // the new look smooths its edges in a picture of its own
    if (!gl) return null; const look = WW.look ? WW.look.make({ gl, begin, finish, full: V_FULL, frame: () => ubo }) : null, OF = look ? WW.look.glsl : { LAMP, WETLAMPS: '', AIR, NIGHT: '', GROUND: '', GLOW: '', F_SPR, F_FAN }, LIT = look ? LIGHT.replace(OLDWET, OF.WETLAMPS) : LIGHT, land_ = WW.country, country = land_ ? land_.make(gl) : null; // js/street_look.js and js/country.js
    let P = {}, chunks = [], source = null, from = null, time = 0, q0 = 'mid', Z = QUALITY.mid, geo = null, dyn, turn = 0, near = null, far = null, tex = null, skyVao, ubo, halo = null, shone, shown = [], farAt = null, dim = null;
    // ---- Room for one frame. Kinds sit one after the other in `data` and are packed together before the one upload
    const KIND = { full: [1600, 16], mid: [4200, 16], low: [3600, 16], away: [3200, 16], box: [1800, 20], spr: [1800, 12], thru: [500, 12], fan: [5100, 7] }, B = {}; let room = 0;
    for (const k in KIND) { B[k] = { from: room, max: KIND[k][0], size: KIND[k][1], n: 0, at: 0, vao: null }; room += KIND[k][0] * KIND[k][1]; }
    const data = new Float32Array(room), LIST = Object.values(B), U = new Float32Array(440), stats = { calls: 0, tris: 0, shadow: 0 };
    const spot = Array.from({ length: LAMPS }, () => ({ x: 0, y: 0, z: 0, r: 0, d: 0 })), best = new Array(LAMPS + 1).fill(null), bestD = new Float64Array(LAMPS + 1), pick = new Int32Array(8), planes = new Float64Array(16), nm = new Float32Array(16), fm = new Float32Array(16), shift = [0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1];
    let made = 0, order = [], lampN = 0, fading = false, warm = 0, seen = new WeakSet(); // warm: pictures still to be drawn with the programs for rain although it is dry, so that the first drops find them ready

    // ---- Programs: all are started first and only then waited for, so the browser can work on them together
    function begin(vs, fs, defs) {
      const p = gl.createProgram(), d = HEAD + (defs || '') + (look ? '#define LOOK\n' : '') + (land_ ? '#define COUNTRY\n' : '') + PREC + FRAME + (look ? WW.look.glsl.BLOCK : ''); p.log = [];
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, d + src); gl.compileShader(s); gl.attachShader(p, s); p.log.push(s); }
      gl.linkProgram(p); return p;
    }
    function finish(p) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(p.log.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p));
      for (const s of p.log) gl.deleteShader(s); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), l = gl.getUniformLocation(p, a.name); if (l) u[a.name.replace('[0]', '')] = l; }
      const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0); if (look) { const c = gl.getUniformBlockIndex(p, 'Night'); if (c !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, c, 1); }
      gl.useProgram(p); if (u.uShadow) gl.uniform1i(u.uShadow, 0); if (u.uShadowFar) gl.uniform1i(u.uShadowFar, 1); if (u.uTex) gl.uniform1i(u.uTex, 2); if (u.uPic) gl.uniform1i(u.uPic, 3); if (u.uDim) gl.uniform1i(u.uDim, 4); for (const o of [look && WW.look.units, land_ && land_.units]) for (const k in o || {}) if (u[k]) gl.uniform1i(u[k], o[k]); return { p, u };
    }
    /* The card has a queue. Whoever asks it something waits until all that was sent before is done, and a full queue holds up whoever sends more. So, in steps, first a mark is sent (settle), and nothing is asked before it has come through. more: so many marks may still be on their way when it goes on, for whoever only sends. */
    const marks = []; function* settle(more) { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (f) marks.push(f); while (marks.length > (more || 0)) { if (!gl.isContextLost() && gl.getSyncParameter(marks[0], gl.SYNC_STATUS) !== gl.SIGNALED) { yield -1; continue; } gl.deleteSync(marks.shift()); } }
    /* slow: with a pause after each, and without waiting for one that the browser is still working on. */
    function* programs(slow) {
      const L = `#define TAPS ${Z.taps}\n#define BUMP ${Z.bump}\n`, lit = ROOMS + OF.LAMP + LIT + OF.AIR + DIM, C = land_ && land_.glsl, soil = C ? C.EARTH + C.WALLS + WW.yards.glsl : '', land = lit + OF.GROUND + soil, key = Z.taps + ',' + Z.bump, S = P[key] ? null : { ...(C && { leaf: begin(C.V_SEEN, lit + C.F_LEAF, L) }), mesh: begin(V_MESH, land + F_MESH, L), cut: begin(V_MESH, land + F_MESH, L + '#define CUT\n'), cap: begin(V_CAP, lit + F_FIG, L), capCut: begin(V_CAP, lit + F_FIG, L + '#define CUT\n'), box: begin(V_BOX, lit + F_FIG, L + '#define CUT\n') };
      const A = (s) => s.replace('AIRHERE', OF.AIR), T = P.sky ? null : { ...(C && { sheet: begin(C.V_SHEET, C.F_SHEET), dLeaf: begin(C.V_CAST, C.F_CAST) }), plain: begin(V_MESH, 'uniform sampler2DShadow uShadowFar; uniform sampler2DArray uTex;' + OF.AIR + DIM + OF.GLOW + OF.NIGHT + soil + F_MESH, L + '#define PLAIN\n'), away: begin(V_FAR, A(F_FAR)), dMesh: begin(V_DMESH, F_NONE), dCap: begin(V_DCAP, F_NONE), dBox: begin(V_DBOX, F_NONE), sky: begin(V_FULL, A(F_SKY)), spr: begin(V_SPR, PUFF + OF.F_SPR), fan: begin(V_FAN, OF.F_FAN), tex: begin(V_FULL, F_TEX), cells: begin(V_FULL, F_TEX, '#define CELLS\n'), lean: begin(V_FULL, F_LEAN), tops: begin(V_TOPS, F_TOPS), dim: begin(V_FULL, F_DIM), even: begin(V_FULL, F_EVEN) };
      if (slow) { yield 0; const own = look && look.early ? look.early() : []; yield 0; if (country) yield* country.ready(); yield* settle(); const e = gl.getExtension('KHR_parallel_shader_compile'), l = [...Object.values(T || {}), ...Object.values(S || {}), ...own]; for (let i = 0; e && i < l.length;) if (gl.isContextLost() || gl.getProgramParameter(l[i], e.COMPLETION_STATUS_KHR)) i++; else yield -1; }
      if (T) for (const k in T) { P[k] = finish(T[k]); if (slow) yield 0; } if (S) { for (const k in S) { S[k] = finish(S[k]); if (slow) yield 0; } S.later = { rain: begin(V_MESH, land + F_MESH, L + '#define WET\n'), rainCut: begin(V_MESH, land + F_MESH, L + '#define WET\n#define CUT\n') }; P[key] = S; } P.rain = P.rainCut = null; Object.assign(P, P[key]); if (U[184] + U[185] > 0) soaked(true);
    }
    /* The ground in the rain has programs of its own: they do more, and dry ground should not pay for it. The browser gets them ready while you already play; `now` waits for them. */
    function soaked(now) {
      const S = P[Z.taps + ',' + Z.bump], q = S.later, e = q && !now && gl.getExtension('KHR_parallel_shader_compile'); if (!q || (e && !(gl.getProgramParameter(q.rain, e.COMPLETION_STATUS_KHR) && gl.getProgramParameter(q.rainCut, e.COMPLETION_STATUS_KHR)))) return;
      S.later = P.later = null; P.rain = S.rain = finish(q.rain); P.rainCut = S.rainCut = finish(q.rainCut); warm = 3;
    }

    // ---- Fixed shapes ---------------------------------------------------------------
    const buffer = (kind, d, use) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, d, use || gl.STATIC_DRAW); return b; };
    /* A sphere pulled apart at the waist, corners shared. */
    function ball(N, R) {
      const v = [], ix = [], rows = 2 * R + 2, id = (i, j) => (j === 0 ? 0 : j === rows - 1 ? 1 : 2 + (j - 1) * N + (i % N)); v.push(0, -1, 0, 0, 0, 1, 0, 1);
      for (let j = 1; j < rows - 1; j++) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, e = j <= R ? (j / R - 1) * Math.PI / 2 : ((j - R - 1) / R) * Math.PI / 2; v.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), j <= R ? 0 : 1); }
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < N; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); if (j) ix.push(a, c, b); if (j < rows - 2) ix.push(a, d, c); } return { v, ix, w: 4 };
    }
    function box() { const v = [], ix = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0], k = v.length / 6; n[ax] = s; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = s / 2; p[(ax + 1) % 3] = a / 2; p[(ax + 2) % 3] = b / 2; v.push(...p, ...n); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } return { v, ix, w: 6 }; }
    const INST = { 16: [4, 5, 6, 7], 20: [4, 5, 6, 7, 8], 12: [4, 5, 6] };
    function kindVao(b, g, parts) { b.vao = gl.createVertexArray(); b.count = g.count; gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); let o = 0; for (const [l, n] of parts) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, g.w * 4, o * 4); o += n; } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); for (const l of INST[b.size]) { gl.enableVertexAttribArray(l); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); }
    function build() { atOnce(building(false)); }
    function* building(slow) {
      made++; P = {}; near = far = tex = dim = farAt = null; if (country) country.reset(); yield* programs(slow); if (slow) yield* settle(); if (look) look.build(P.lean); yield 0; seen = new WeakSet(); const G2 = (g) => { gl.bindVertexArray(null); return { vb: buffer(gl.ARRAY_BUFFER, new Float32Array(g.v)), ib: buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.ix)), count: g.ix.length, w: g.w }; };
      geo = { full: G2(ball(14, 4)), mid: G2(ball(8, 2)), low: G2(ball(5, 1)), box: G2(box()), spr: G2({ v: [-1, -1, 1, -1, 1, 1, -1, 1], ix: [0, 1, 2, 0, 2, 3], w: 2 }) };
      for (const k of ['full', 'mid', 'low']) kindVao(B[k], geo[k], [[0, 4]]); kindVao(B.away, geo.low, [[0, 4]]); kindVao(B.box, geo.box, [[0, 3], [1, 3]]); kindVao(B.spr, geo.spr, [[0, 2]]); kindVao(B.thru, geo.spr, [[0, 2]]);
      B.fan.vao = gl.createVertexArray(); gl.bindVertexArray(B.fan.vao); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); skyVao = gl.createVertexArray(); gl.bindVertexArray(null);
      dyn = [0, 1, 2].map(() => buffer(gl.ARRAY_BUFFER, room * 4, gl.DYNAMIC_DRAW)); ubo = buffer(gl.UNIFORM_BUFFER, U.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);
      yield 0; maps(); yield 0; yield* paint(slow); if (source) upload();
    }
    const drop = (m) => { if (m) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fb); } };
    function depth(size) {
      const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { tex: t, fb, size };
    }
    function maps() { if (!near || near.size !== Z.near) { drop(near); near = depth(Z.near); } if (!far || far.size !== Z.far) { drop(far); far = depth(Z.far); } farAt = null; }
    /* Paints the pictures for surfaces, one layer at a time. */
    function* paint(slow) {
      if (country) { country.paint(P.sheet, q0 === 'high' ? 2048 : 1024); if (slow) yield* settle(); }
      if (tex && tex.size === Z.tex) return; if (tex) gl.deleteTexture(tex.tex); const n = Z.tex, t = gl.createTexture(), one = gl.createTexture(), fb = gl.createFramebuffer(), A = gl.TEXTURE_2D_ARRAY, D = gl.TEXTURE_2D;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, one); gl.texStorage2D(D, 1, gl.RGBA8, n, n); gl.texParameteri(D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(A, t); gl.texStorage3D(A, Math.log2(n) + 1, gl.RGBA8, n, n, 12);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, n, n); gl.bindVertexArray(skyVao); const by = (p, i) => { gl.useProgram(p.p); gl.uniform1i(p.u.uLayer, i); gl.drawArrays(gl.TRIANGLES, 0, 3); };
      for (let i = 0; i < 12; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, D, one, 0); by(i === 1 || i === 5 || i === 7 ? P.cells : P.tex, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); by(P.lean, i); if (slow) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); yield* settle(3); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, n, n); gl.bindVertexArray(skyVao); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(A, t); } }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(one); gl.bindVertexArray(null); gl.generateMipmap(A); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(A, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.REPEAT); tex = { tex: t, size: n }; if (slow) yield* settle(); sharp();
    }
    function sharp() { const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.tex); gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(Z.aniso, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); } }

    /* One square of the region: shares the corners of a quad, sorts out which side of a face is outside so that the backs of walls are skipped,
     * puts thin things last so that far away they can be left out, and measures the box round it. */
    const TWO = { 0: 1, 3: 1, 7: 1, 9: 1, 11: 1 };
    function shape(raw, glow, cards) {
      const bytes = raw.buffer || raw, off = raw.byteOffset || 0, n = (raw.byteLength / 24) | 0, f = new Float32Array(bytes, off, n * 6), b = new Int8Array(bytes, off, n * 24), big = [], thin = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let leaf = false, was = -1, g = null, prev = null;
      for (let i = 0; i + 2 < n; i += 3) {
        const o = i * 6, m = b[i * 24 + 15], ax = f[o + 6] - f[o], ay = f[o + 7] - f[o + 1], az = f[o + 8] - f[o + 2], bx = f[o + 12] - f[o], by = f[o + 13] - f[o + 1], bz = f[o + 14] - f[o + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, area = Math.hypot(nx, ny, nz), k = nx * b[i * 24 + 12] + ny * b[i * 24 + 13] + nz * b[i * 24 + 14], longest = Math.sqrt(Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz, (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2)), small = (m === 10 || m === 0) && area / (longest || 1) < 8.5;
        for (let v = 0; v < 3; v++) for (let c = 0; c < 3; c++) { const q = f[o + v * 6 + c]; if (q < lo[c]) lo[c] = q; if (q > hi[c]) hi[c] = q; }
        let A = i, C = i + 1, D = i + 2; if (was === i - 3) { const e = o - 18; if (f[e] === f[o] && f[e + 1] === f[o + 1] && f[e + 2] === f[o + 2] && f[e + 12] === f[o + 6] && f[e + 13] === f[o + 7] && f[e + 14] === f[o + 8] && b[(i - 3) * 24 + 12] === b[i * 24 + 12] && b[(i - 3) * 24 + 14] === b[i * 24 + 14] && prev[0] === i - 3) { A = i - 3; C = i - 1; } } was = i; prev = [A];
        const l = small ? thin : big; if (k >= 0 || TWO[m] || m > 10) l.push(A, C, D); if (k < 0 || TWO[m] || m > 10) l.push(A, D, C); if (m === 7 || m === 8) leaf = true;
        if (glow && m === 5 && b[i * 24 + 19]) { const x = (f[o] + f[o + 6] + f[o + 12]) / 3, y = (f[o + 1] + f[o + 7] + f[o + 13]) / 3, z = (f[o + 2] + f[o + 8] + f[o + 14]) / 3; if (!g || Math.hypot(x - g[0], y - g[1], z - g[2]) > 30) { g = [x, y, z, 1, x, y, z, b[i * 24 + 12], b[i * 24 + 14]]; glow.push(g); } else { g[3]++; g[4] += x; g[5] += y; g[6] += z; } }
      }
      const ix = big.concat(thin), vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = buffer(gl.ARRAY_BUFFER, raw), ib = buffer(gl.ELEMENT_ARRAY_BUFFER, n > 65535 ? new Uint32Array(ix) : new Uint16Array(ix));
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, false, 24, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.bindVertexArray(null); let own = null;
      if (cards && land_) { /* its cards of leaves (js/country.js): one place in the list each, and four corners that the program works out */
        const at = new Float32Array(cards.buffer, cards.byteOffset, cards.length / 4), v = gl.createVertexArray(); leaf = true; for (let i = 0; i < cards.length; i += 24) { const s = cards[i + 19] * 4, t = cards[i + 15], up = t > 4 && t < 13; for (let c = 0; c < 3; c++) { const p = at[i / 4 + c]; lo[c] = Math.min(lo[c], p - (c === 1 && up ? 0 : s * 0.71)); hi[c] = Math.max(hi[c], p + (c === 1 && up ? s : s * 0.71)); } }
        gl.bindVertexArray(v); own = { vao: v, vb: buffer(gl.ARRAY_BUFFER, cards), n: cards.length / 24 }; [[3, gl.FLOAT, false, 0], [4, gl.BYTE, false, 12], [4, gl.UNSIGNED_BYTE, true, 16], [4, gl.BYTE, true, 20]].forEach(([n, k, one, o], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, k, one, 24, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
      }
      return { own, vao, vb, ib, all: ix.length, big: big.length, type: n > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, lo, hi, leaf, bytes: raw.byteLength + ix.length * (n > 65535 ? 4 : 2) + (own ? own.n * 24 : 0) };
    }
    function upload() { atOnce(uploading(false)); }
    /* While the card is away nothing is sent. When it comes back all is done anew, and if it does not, whoever waits hears of it. */
    function* back() { const t = performance.now(); while (gl.isContextLost()) { if (performance.now() - t > 12000) throw new Error('the card is gone'); yield -1; } }
    function* uploading(slow) {
      let sent = 0;
      for (const q of chunks) for (const m of [q.m, q.f]) if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); if (m.own) { gl.deleteVertexArray(m.own.vao); gl.deleteBuffer(m.own.vb); } }
      if (country) { country.wear(WW.geo && WW.geo.world); if (slow) yield 0; }
      chunks = []; const l = source.filter((q) => q.n > 0), mine = made; for (let i = 0; i < l.length; i++) { if (slow) yield* back(); if (made !== mine) return; /* the picture was lost on the way, and all of it has been done anew */ const q = l[i], glow = [], m = shape(q.data, q.when === 'night' ? null : glow, q.cards), h = [0, 1, 2].map((i) => (m.hi[i] - m.lo[i]) / 2 + (m.leaf ? 3 : 0)); chunks.push({ m, f: q.far && q.far.n ? shape(q.far.data, null, q.far.cards) : null, cx: (m.lo[0] + m.hi[0]) / 2, cy: (m.lo[1] + m.hi[1]) / 2, cz: (m.lo[2] + m.hi[2]) / 2, hx: h[0], hy: h[1], hz: h[2], near: q.near || 1e9, d: 0, when: q.when, piece: q.piece, glow }); const far = chunks[chunks.length - 1].f; sent += m.bytes + (far ? far.bytes : 0); /* three lots may be on their way, and all three must fit into the queue (about 16 MB), or the page stands still */ if (slow && sent > 4e6) { sent = 0; yield* settle(2); } /* a mark takes a moment to come back, so there are few of them */ yield (i + 1) / l.length; } if (slow) yield* back(); if (made !== mine) return; order = chunks.slice(); corners(); if (slow) { yield* settle(); yield* back(); if (made !== mine) return; } shine(); if (slow) yield* settle();
    }
    /* Some squares are only there by day or by night (open shutters, closed ones: G.when), and a thing somebody has taken away is not there at all (G.gone, by its `piece`). */
    const there = (q) => (!q.when || q.when === (G.when || 'day')) && !(q.piece && G.gone && G.gone.includes(q.piece));
    /* A soft halo in front of every lit window, and the light they throw on the street. */
    function shine() {
      shone = G.when; farAt = null; const glow = chunks.flatMap((q) => (!q.when || q.when === (G.when || 'day') ? q.glow : []));
      if (halo) { gl.deleteVertexArray(halo.vao); gl.deleteBuffer(halo.b); halo = null; } if (glow.length) { const a = new Float32Array(glow.length * 12); glow.forEach((g, i) => { const x = g[4] / g[3], h = g[5] / g[3], y = g[6] / g[3], inside = WW.geo && WW.geo.world && WW.geo.room(x, y, h); a.set([x, h, y, inside ? 11 : 42, 1, 0.62, 0.28, inside ? 0.25 : 0.42, 3, 0, 0, 0], i * 12); }); const k = { size: 12 }; kindVao(k, geo.spr, [[0, 2]]); halo = { vao: k.vao, b: buffer(gl.ARRAY_BUFFER, a), n: glow.length }; gl.bindVertexArray(k.vao); gl.bindBuffer(gl.ARRAY_BUFFER, halo.b); INST[12].forEach((l, i) => gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, i * 16)); gl.bindVertexArray(null); } // indoors a halo stays small, or a wall or the ceiling cuts it off with a hard edge
      if (look) look.warm(glow, (WW.geo && WW.geo.world) || { W: 16000, H: 12000 }, q0 === 'low');
    }
    /* Works out the map of dark corners on the card. Only the squares are drawn, once, from above. */
    function corners() {
      const w = (WW.geo && WW.geo.world) || { W: 16000, H: 12000 }, k = q0 === 'low' ? 1 : 2, X = 1024 * k, Y = Math.round((X * w.H) / w.W), D = gl.TEXTURE_2D, big = gl.createTexture(), fb = gl.createFramebuffer(), set = (...l) => { for (let i = 0; i < l.length; i += 2) gl.texParameteri(D, l[i], l[i + 1]); };
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, big); gl.texStorage2D(D, 1, gl.DEPTH_COMPONENT24, X * 2, Y * 2); set(gl.TEXTURE_MIN_FILTER, gl.NEAREST, gl.TEXTURE_MAG_FILTER, gl.NEAREST, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, D, big, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.viewport(0, 0, X * 2, Y * 2); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(P.tops.p); gl.uniform2f(P.tops.u.uBox, w.W, w.H); for (const q of chunks) { gl.bindVertexArray(q.m.vao); gl.drawElements(gl.TRIANGLES, q.m.big, q.m.type, 0); }
      const map = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(D, t); gl.texStorage2D(D, 1, gl.RGBA8, X, Y); set(gl.TEXTURE_MIN_FILTER, gl.LINEAR, gl.TEXTURE_MAG_FILTER, gl.LINEAR, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
      if (dim) gl.deleteTexture(dim); const rough = map(); dim = map(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, D, null, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, D, rough, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.viewport(0, 0, X, Y); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(skyVao);
      const L = WW.LAND || { WOOD: 5400 }; U[84] = L.WOOD; gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U); gl.useProgram(P.dim.p); gl.uniform2f(P.dim.u.uBox, w.W, w.H); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(D, rough); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, D, dim, 0); gl.useProgram(P.even.p); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(big); gl.deleteTexture(rough); U[188] = 1 / w.W; U[189] = 1 / w.H;
    }

    // ---- What a frame is made of ---------------------------------------------
    const G = {
      /* Bodies with a skin and hair (js/hero.js), put here anew for every picture: each has cast(to) for the shadow map and draw(tell) for the picture, tell(p, box) names the lamps that reach that box. What their programs are made of: begin, finish, GLSL and Z, the numbers of the quality; made: how often everything on the card was made anew. */
      bodies: [], begin, finish, GLSL: { solid: ROOMS + OF.LAMP + LIT + OF.AIR + DIM, corner: ROOMS + OF.LAMP + DIM }, get Z() { return Z; }, get made() { return made; }, look, // the new look, or null
      gl, M, eye: [0, 0, 0], vp: new Array(16).fill(0), right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], cut: [0, 0, 0, 0], tan: 0.6, asp: 1.6, w: 1, h: 1, low: false, far: 14000, stats,
      /* The fixed world: [{ data, n, x, y (height), z, r, far: { data, n } }]. `far` is a simpler version for the distance and may be left out. */
      setWorld(list) { if (from !== list) { from = list; source = list.concat(list.night || []); upload(); } }, settle,
      takes: function* (list) { from = list; source = list.concat(list.night || []); yield* uploading(true); },
      /* 'low', 'mid' or 'high'. May be changed in the middle of a game. */
      setQuality(k) { if (!QUALITY[k]) return q0; q0 = k; Z = Object.assign({}, QUALITY[k]); if (!gl.isContextLost()) { atOnce(programs(false)); maps(); atOnce(paint(false)); sharp(); } return q0; },
      get quality() { return q0; },
      setShadow(size) { if (Z.near !== size && size < Z.near) { Z = Object.assign({}, Z, { near: size, taps: Z.taps }); maps(); } },
      clear() { for (const b of LIST) b.n = 0; fading = false; G.bodies.length = 0; },
      /* A cone with round ends from a (radius ra) to b (radius rb). How finely it is made follows how big it looks. */
      cap(ax, ay, az, bx, by, bz, ra, rb, c, em, mat, rim, fade) {
        const e = G.eye, dx = ax - e[0], dy = ay - e[1], dz = az - e[2], d2 = dx * dx + dy * dy + dz * dz, r = ra > rb ? ra : rb, k = (r * r * G.h * G.h) / (d2 * G.tan * G.tan * 4 + 1); // radius on screen, squared
        const b = d2 > 2560000 ? B.away : G.low || k < 9 ? B.low : k > 420 && B.full.n < B.full.max ? B.full : B.mid; if (b.n >= b.max) return; const o = b.from + b.n++ * 16;
        data[o] = ax; data[o + 1] = ay; data[o + 2] = az; data[o + 3] = ra; data[o + 4] = bx; data[o + 5] = by; data[o + 6] = bz; data[o + 7] = rb;
        data[o + 8] = c[0]; data[o + 9] = c[1]; data[o + 10] = c[2]; data[o + 11] = em || 0; data[o + 12] = mat || 0; data[o + 13] = rim || 0; data[o + 14] = fade || 0; if (fade || mat === 7 || mat === 8) fading = true;
      },
      /* A box: centre, three full-length axes. */
      box(cx, cy, cz, X, Y, Zz, c, em, mat, rim, fade) {
        const b = B.box; if (b.n >= b.max) return; const o = b.from + b.n++ * 20; data[o] = cx; data[o + 1] = cy; data[o + 2] = cz; data[o + 3] = em || 0; for (let i = 0; i < 3; i++) { data[o + 4 + i] = X[i]; data[o + 8 + i] = Y[i]; data[o + 12 + i] = Zz[i]; }
        data[o + 7] = c[0]; data[o + 11] = c[1]; data[o + 15] = c[2]; data[o + 16] = mat || 0; data[o + 17] = rim || 0; data[o + 18] = fade || 0;
      },
      /* kind 0 glow, 1 ring, 2 disc. flat: lies on the ground. through: seen through walls. */
      sprite(x, y, z, size, c, a, kind, flat, through, width) {
        const b = through ? B.thru : B.spr; if (b.n >= b.max) return; const o = b.from + b.n++ * 12; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = size; data[o + 4] = c[0]; data[o + 5] = c[1]; data[o + 6] = c[2]; data[o + 7] = a; data[o + 8] = kind || 0; data[o + 9] = flat ? 1 : 0; data[o + 10] = through ? 1 : 0; data[o + 11] = width || 0.12;
      },
      /* Dust or mist over a floor at height `floor`. It keeps off the body in G.body: [x, h, y, how thick, x, h, y]. */
      puff(x, h, y, size, c, a, floor, seed) { const b = B.spr; if (b.n >= b.max) return; const o = b.from + b.n * 12; G.sprite(x, h, y, size, c, a, 0.3, false, false, 1); data[o + 10] = (seed || 0) % 0.49; data[o + 11] = floor; },
      lean(a, b) { const k = (v) => Math.round((Math.max(-3, Math.min(3, v)) + 3.2) * 40); return k(a) * 256 + k(b); },
      /* A see-through triangle: three corners and a colour with strength for each. A strength below 0 adds light. */
      tri(a, b, c, ca, cb, cc) { if (B.fan.n + 3 > B.fan.max) return; point(a, ca); point(b, cb); point(c, cc); },
      project(x, y, z) {
        const m = G.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
        return { x: (X * 0.5 + 0.5) * G.w, y: (0.5 - Y * 0.5) * G.h, w, on: w > 1 && Math.abs(X) < 1 && Math.abs(Y) < 1 };
      },
      camera(eye, at, fov, w, h) {
        G.eye = eye; G.w = w; G.h = h; const asp = w / h, f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]);
        G.fov = fov; G.fwd = f; G.right = norm(cross(f, [0, 1, 0])); G.up = cross(G.right, f); G.tan = Math.tan(fov / 2); G.asp = asp; M.mul(M.persp(fov, asp, 4, 16000), M.look(eye, at, [0, 1, 0]), G.vp);
        // the four sides of the picture, pointing inward
        const l = Math.hypot(1, G.tan * asp), u = Math.hypot(1, G.tan); for (let i = 0; i < 3; i++) { planes[i] = (f[i] * G.tan * asp + G.right[i]) / l; planes[4 + i] = (f[i] * G.tan * asp - G.right[i]) / l; planes[8 + i] = (f[i] * G.tan + G.up[i]) / u; planes[12 + i] = (f[i] * G.tan - G.up[i]) / u; }
      },
      draw(L, centre) {
        if (gl.isContextLost() || !P.sky) return; if (shone !== G.when) shine(); time = (performance.now() / 1000) % 2000; stats.calls = stats.tris = stats.shadow = 0; const W = canvas.width, H = canvas.height, sd = L.sun, E = G.eye;
        // In the shade too feet touch the ground: a soft dark spot under you and everybody near
        rooms(L); lights(L, centre); if (L.feet) for (const q of L.feet) { const x = q.x - E[0], z = q.y - E[2]; if (x * G.fwd[0] + z * G.fwd[2] > -40) G.sprite(q.x, q.z + 2, q.y, q.r, DARK, q.k, 0, true, false, q.lx || q.ly ? G.lean(q.lx, q.ly) : 0); } pack();
        // ---- Shadows. The fine map follows you a whole pixel at a time so that edges hold still; the wide one is kept until you have moved
        const v = M.look(sd, [0, 0, 0], Math.abs(sd[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]), fl = Math.hypot(G.fwd[0], G.fwd[2]) || 1, ahead = Z.rn * 0.5; v[12] = v[13] = v[14] = 0;
        const place = (to, x, y, z, R, size) => { const t = (2 * R) / size, X = Math.round((v[0] * x + v[4] * y + v[8] * z) / t) * t, Y = Math.round((v[1] * x + v[5] * y + v[9] * z) / t) * t, D = v[2] * x + v[6] * y + v[10] * z; M.mul(M.ortho(X - R, X + R, Y - R, Y + R, -D - 3200, -D + 3200), v, to); return [X, Y, R]; };
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
        if (!farAt || Math.hypot(centre[0] - farAt[0], centre[2] - farAt[2]) > Z.rf * 0.09 || Math.abs(centre[1] - farAt[1]) > 500 || Math.abs(sd[0] - farAt[3]) + Math.abs(sd[1] - farAt[4]) + Math.abs(sd[2] - farAt[5]) > 0.004) { farAt = [centre[0], centre[1], centre[2], sd[0], sd[1], sd[2]]; cast(far, fm, place(fm, centre[0], 0, centre[2], Z.rf, Z.far), v, false); }
        cast(near, nm, place(nm, centre[0] + (G.fwd[0] / fl) * ahead, centre[1], centre[2] + (G.fwd[2] / fl) * ahead, Z.rn, Z.near), v, true, sd); gl.disable(gl.POLYGON_OFFSET_FILL);
        // ---- The picture
        M.mul(shift, nm, sub(16)); M.mul(shift, fm, sub(32)); U.set(G.vp, 0); four(48, E, time); four(52, sd, (2 * Z.rn) / Z.near); four(56, L.sunC, L.glow[0]); four(60, L.sky, L.fogD[0]); four(64, L.gnd, L.mist ? L.mist[0] : 0); four(68, L.fog, L.cover ? L.cover[0] : 0); four(72, L.rim, (2 * Z.rf) / Z.far); four(76, L.halo || L.rim, L.dull ? L.dull[0] : 0); four(80, G.cut, G.cut[3]);
        const A = WW.LAND || { WOOD: 5400, QUAY: 10860 }; U[84] = A.WOOD; U[85] = A.QUAY; U[86] = 62; U[87] = L.near ? L.near[0] : 0; U[184] = L.wet || 0; U[185] = L.rain || 0; U[186] = L.dark ? L.dark[0] : 1; U[187] = L.tell ? L.tell[0] : 0; U[190] = near.size; U[191] = far.size; gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U);
        const glass = look && look.start(G, L, W, H, time); if (look) look.into(false); else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); } gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, near.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, far.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex.tex); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, dim);
        if (country) country.bind(); if (glass) mirror(L); if (look) look.bind(false);
        // whoever moves first, they are the nearest
        for (let i = 0; i < 8; i++) pick[i] = i; let p = P[fading ? 'capCut' : 'cap']; if (B.full.n + B.mid.n + B.low.n) { gl.useProgram(p.p); lit(p, lampN); some(B.full); some(B.mid); some(B.low); } gl.disable(gl.CULL_FACE); if (B.box.n) { gl.useProgram(P.box.p); lit(P.box, lampN); some(B.box); } gl.enable(gl.CULL_FACE); for (const b of G.bodies) { b.draw(lampsOn); if (look) seen.add(b); }
        world(); if (B.away.n) { gl.useProgram(P.away.p); some(B.away); }
        // sky
        sky(L, 1);
        // see-through things; colours are already multiplied by their strength
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); p = P.spr; gl.useProgram(p.p); gl.uniform3f(p.u.uR, G.right[0], G.right[1], G.right[2]); gl.uniform3f(p.u.uU, G.up[0], G.up[1], G.up[2]); { const b = G.body || NOBODY; gl.uniform4f(p.u.uBa, b[0], b[1], b[2], b[3]); gl.uniform4f(p.u.uBb, b[4], b[5], b[6], 0); }
        if (halo && L.glow[0] > 0.08) { gl.bindVertexArray(halo.vao); gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, halo.n); stats.calls++; } some(B.spr);
        if (B.fan.n) { gl.useProgram(P.fan.p); gl.bindVertexArray(B.fan.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dyn[turn]); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, B.fan.at * 4); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, B.fan.at * 4 + 12); gl.drawArrays(gl.TRIANGLES, 0, B.fan.n); stats.calls++; }
        if (B.thru.n) { gl.disable(gl.DEPTH_TEST); gl.useProgram(p.p); some(B.thru); gl.enable(gl.DEPTH_TEST); } gl.depthMask(true); if (look) look.end(G); gl.bindVertexArray(null);
      },
      /* How many bytes stand on the card: the fixed world, and what the new look draws into. */
      memory() { let mesh = 0; for (const q of chunks) for (const m of [q.m, q.f]) if (m) mesh += m.bytes; return Object.assign({ mesh, shadow: 4 * (near.size ** 2 + far.size ** 2), surfaces: tex.size ** 2 * 12 * 4 * 4 / 3 }, look ? look.bytes : null, country ? country.bytes : null); },
      get counts() { return { caps: B.full.n + B.mid.n, low: B.low.n + B.away.n, boxes: B.box.n, sprites: B.spr.n + B.thru.n, fan: B.fan.n, mesh: stats.tris, calls: stats.calls, shadow: stats.shadow, lamps: lampN }; },
    };
    const views = {}, sub = (o) => views[o] || (views[o] = U.subarray(o, o + 16)), four = (o, a, w) => { U[o] = a[0]; U[o + 1] = a[1]; U[o + 2] = a[2]; U[o + 3] = w; };
    function point(p, q) { const o = B.fan.from + B.fan.n++ * 7; data[o] = p[0]; data[o + 1] = p[1]; data[o + 2] = p[2]; data[o + 3] = q[0]; data[o + 4] = q[1]; data[o + 5] = q[2]; data[o + 6] = q[3]; }

    /* Over everything that is still empty. up: -1 as it lies in the mirror. */
    function sky(L, up) {
      const p = P.sky; gl.useProgram(p.p); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.bindVertexArray(skyVao); const t = G.tan, a = G.tan * G.asp, u = p.u; gl.uniform3f(u.uF, G.fwd[0], G.fwd[1] * up, G.fwd[2]); gl.uniform3f(u.uR, G.right[0] * a, G.right[1] * a * up, G.right[2] * a); gl.uniform3f(u.uU, G.up[0] * t, G.up[1] * t * up, G.up[2] * t); gl.uniform4f(u.uZen, L.zen[0], L.zen[1], L.zen[2], L.stars[0]); const e = L.east || [0, 0, 0]; gl.uniform4f(u.uEast, e[0], e[1], e[2], 7); const q = L.cloud || L.fog; gl.uniform3f(u.uCloud, q[0], q[1], q[2]); gl.uniform3f(u.uBall, L.disc[0], L.disc[1], L.disc[2]); gl.uniform1f(u.uDiscR, L.discR[0]); const mo = L.moon || L.sun; gl.uniform3f(u.uMoon, mo[0], mo[1], mo[2]); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.calls++;
    }
    /* The new look's mirror: what stands over the wet street, seen from as far below it. Fewer houses and plainer programs, for it shows only broken and drawn out. */
    function mirror(L) {
      const vp = look.reflect(G, G.fov, M.mul, M.look, M.persp), eye = G.eye, Q = look.Q, turned = (s) => { for (let i = 1; i < 16; i += 4) planes[i] *= s; }; U.set(vp, 0); U[49] = 3.4 - eye[1]; gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U); look.bind(true); look.into(true); gl.frontFace(gl.CW);
      let p = P[fading ? 'capCut' : 'cap']; for (let i = 0; i < 8; i++) pick[i] = i; if (Q.bodies) { if (B.full.n + B.mid.n) { gl.useProgram(p.p); lit(p, lampN); some(B.full); some(B.mid); } if (B.box.n) { gl.disable(gl.CULL_FACE); gl.useProgram(P.box.p); lit(P.box, lampN); some(B.box); gl.enable(gl.CULL_FACE); } for (const b of G.bodies) if (seen.has(b)) b.draw(lampsOn); } // a body asks once how many looks a dot gets, and must ask in the real picture
      G.eye = [eye[0], 3.4 - eye[1], eye[2]]; turned(-1); let now = null; for (const q of order) { if (q.cy + q.hy < 8 || !there(q) || !inPicture(q)) continue; const d = away(q, eye[0], eye[1], eye[2]); if (d > Q.seen) continue; const plain = d > 900, m = plain && q.f ? q.f : q.m; p = plain ? P.plain : P.mesh; if (p !== now) { gl.useProgram(p.p); now = p; } if (!plain) lampsOn(p, q); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.big, m.type, 0); stats.calls++; stats.tris += m.big / 3; }
      G.eye = eye; turned(-1); gl.frontFace(gl.CCW); sky(L, -1); gl.depthMask(true); gl.enable(gl.CULL_FACE); look.glassDone(); U.set(G.vp, 0); U[49] = eye[1]; gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U); look.into(false);
    }

    // ---- Rooms: put where the shaders expect them, see ROOMS --------------------------
    function rooms(L) {
      // only those that can be seen, with the light they throw out of doors: every one costs every dot of the picture something
      shown = (L.rooms || []).filter((r) => { const R = Math.hypot(r.hw, r.hd) + 220; return inPicture({ cx: r.x, cy: (r.floor + r.ceil) / 2, cz: r.y, hx: R, hy: (r.ceil - r.floor) / 2, hz: R }); });
      const list = shown; U.fill(0, 192); U[192] = list.length; U[193] = L.exposure || 1; four(196, L.open || DARK, 0);
      list.forEach((r, i) => {
        const o = i * 4; U[200 + o] = r.x; U[201 + o] = r.y; U[202 + o] = Math.cos(r.a); U[203 + o] = Math.sin(r.a); U[212 + o] = r.hw; U[213 + o] = r.hd; U[214 + o] = r.ceil; U[215 + o] = r.floor; four(224 + o, r.fill, r.doors.length); four(236 + o, r.spill, r.lamps.length); U[287 + o] = (Math.hypot(r.hw, r.hd) + 260) ** 2;
        r.doors.forEach((d, j) => { const q = 248 + (i * 3 + j) * 4; U[q] = d.x; U[q + 1] = d.y; U[q + 2] = Math.cos(d.a); U[q + 3] = Math.sin(d.a); U[284 + o + j] = d.w; });
        r.lamps.forEach((l, j) => { const q = (i * 6 + j) * 4; U[296 + q] = l.x; U[297 + q] = l.z; U[298 + q] = l.y; U[299 + q] = l.r; four(368 + q, l.c, 0); });
      });
    }
    /* Which of those rooms a point is in: its number plus one, 0 outside, -1 in a room that is not shown (its lamps light nothing then). */
    function roomOf(x, y, h) { const r = WW.geo && WW.geo.world && WW.geo.room(x, y, h, 7); return r ? shown.findIndex((q) => q.id === r.id) + 1 || -1 : 0; }

    // ---- Lamps ---------------------------------------------------------------------
    /* The eight that matter most light things for real. One about to drop out of the eight has already faded to nothing, so none of them pops.
     * A street lamp that is not among them still has a pool painted on the ground. */
    function lights(L, c) {
      const N = Z.lamps, on = L.glow[0] > 0.12 ? L.glow[0] * (look ? WW.look.burns(L.glow[0]) : 1) : 0, S = on && WW.world && WW.world.lamps ? WW.world.lamps : [], list = L.lamps || [], X = c[0] + G.fwd[0] * 230, Y = c[2] + G.fwd[2] * 230; for (let i = 0; i <= N; i++) { best[i] = null; bestD[i] = 1e9; }
      const offer = (o, d) => { if (d >= bestD[N]) return; let i = N; while (i > 0 && bestD[i - 1] > d) { best[i] = best[i - 1]; bestD[i] = bestD[i - 1]; i--; } best[i] = o; bestD[i] = d; };
      for (const q of S) { const d = Math.hypot(q.x - X, q.y - Y); if (d < 2600) offer(q, d); } for (const q of list) if (q.cos > -0.99 || !S.length) offer(q, Math.hypot(q.x - X, q.z - Y) * 0.8);
      const edge = Math.min(bestD[N], 2300); lampN = 0;
      for (let i = 0; i < N; i++) { const q = best[i]; if (!q) break; const w = Math.min(1, Math.max(0, (edge - bestD[i]) / (edge * 0.22))); if (w <= 0) break; const st = q.cos === undefined, o = lampN * 4, f = 1 + 0.05 * Math.sin(time * 9 + q.x) * Math.sin(time * 5.3 + q.x * 0.3), k = w * f * (st ? on : 1), C = st || q.cos < -0.9 ? look ? WW.look.lamp : WARM : CANDLE;
        U[88 + o] = q.x; U[89 + o] = st ? q.z - 6 : q.y; U[90 + o] = st ? q.y : q.z; U[91 + o] = st ? q.r * 1.15 : q.r; U[120 + o] = st ? 0 : q.dx; U[121 + o] = st ? -1 : q.dy; U[122 + o] = st ? 0 : q.dz; U[123 + o] = st ? -1.2 : q.cos; U[152 + o] = C[0] * k; U[153 + o] = C[1] * k; U[154 + o] = C[2] * k; U[155 + o] = st ? 0 : roomOf(q.x, q.z, q.y); spot[lampN].x = U[88 + o]; spot[lampN].y = U[89 + o]; spot[lampN].z = U[90 + o]; spot[lampN].r = U[91 + o]; q.w8 = w; lampN++; if (!st && q.cos > 0) beam(q, w * on || w); }
      for (const q of S) { const w = q.w8 || 0; q.w8 = 0; const dx = q.x - G.eye[0], dz = q.y - G.eye[2], d = Math.hypot(dx, dz); if (w > 0.98 || d > 6500 || dx * G.fwd[0] + dz * G.fwd[2] < -200) continue; const g = WW.world.ground ? WW.world.ground(q.x, q.y) : 0; G.sprite(q.x, g + 2.5, q.y, q.r * 0.72, WARM, 0.34 * on * (1 - w), 0, true); if (d > 1900) G.sprite(q.x, g + q.z, q.y, 20 + d * 0.008, WARM, 0.75 * on * Math.min(1, (d - 1900) / 400), 0); }
      for (const q of list) if (q.w8 !== undefined) q.w8 = 0;
    }
    /* What you see of a lantern's light in the air: a pale cone with soft sides, laid so that it faces you. */
    const bA = [0, 0, 0], bB = [0, 0, 0], bC = [0, 0, 0], bM = [0, 0, 0], bE = [0, 0, 0], c0 = [1, 0.7, 0.38, 0], c1 = [1, 0.7, 0.38, 0], c2 = [1, 0.7, 0.38, 0];
    function beam(q, k) {
      const ex = G.eye[0] - q.x, ey = G.eye[1] - q.y, ez = G.eye[2] - q.z; let sx = q.dy * ez - q.dz * ey, sy = q.dz * ex - q.dx * ez, sz = q.dx * ey - q.dy * ex; const l = Math.hypot(sx, sy, sz); if (l < 1) return; const far = Math.hypot(ex, ey, ez), len = 120, wide = (len * 0.95 * Math.sqrt(1 - q.cos * q.cos)) / Math.max(0.2, q.cos) / l; sx *= wide; sy *= wide; sz *= wide;
      c0[3] = -0.34 * k * Math.min(1, (l / far) * 1.2) * Math.min(1, far / 260) * Math.max(0, 1 - far / 2600); c2[3] = c0[3] * 0.34; for (let i = 0; i < 3; i++) { const o = i === 0 ? q.x : i === 1 ? q.y : q.z, d = i === 0 ? q.dx : i === 1 ? q.dy : q.dz, w = i === 0 ? sx : i === 1 ? sy : sz; bA[i] = o; bM[i] = o + d * len; bB[i] = o + d * len + w; bC[i] = o + d * len - w; bE[i] = o + d * len * 2.3; }
      G.tri(bA, bB, bM, c0, c1, c2); G.tri(bA, bM, bC, c0, c2, c1); G.tri(bB, bE, bM, c1, c1, c2); G.tri(bM, bE, bC, c2, c1, c1);
    }

    // ---- Doing it --------------------------------------------------------------------
    /* Closes the gaps between the kinds and sends everything in one go. */
    function pack() { let at = 0; for (const b of LIST) { const n = b.n * b.size; if (b.from !== at && n) data.copyWithin(at, b.from, b.from + n); b.at = at; at += n; } turn = (turn + 1) % 3; gl.bindBuffer(gl.ARRAY_BUFFER, dyn[turn]); if (at) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, at); for (const b of LIST) if (b.n && b !== B.fan) aim(b); }
    function aim(b) { gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, dyn[turn]); const l = INST[b.size]; for (let i = 0; i < l.length; i++) gl.vertexAttribPointer(l[i], 4, gl.FLOAT, false, b.size * 4, (b.at + i * 4) * 4); }
    function some(b) { if (!b.n) return; gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.count, gl.UNSIGNED_SHORT, 0, b.n); stats.calls++; stats.tris += (b.count / 3) * b.n; }
    const lit = (p, n) => { gl.uniform1i(p.u.uLamps, n); if (n) gl.uniform4iv(p.u.uPick, pick); };
    const inPicture = (q) => { const x = q.cx - G.eye[0], y = q.cy - G.eye[1], z = q.cz - G.eye[2]; for (let i = 0; i < 16; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + Math.abs(planes[i]) * q.hx + Math.abs(planes[i + 1]) * q.hy + Math.abs(planes[i + 2]) * q.hz < 0) return false; return true; };
    /* The square and its shadow, drawn out along the light down to the lowest ground: does any of it show? */
    const casts = (q, S) => { const x = q.cx - G.eye[0], y = q.cy - G.eye[1], z = q.cz - G.eye[2], T = (q.cy + q.hy + 140) / Math.max(0.1, S[1]); for (let i = 0; i < 16; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + Math.abs(planes[i]) * q.hx + Math.abs(planes[i + 1]) * q.hy + Math.abs(planes[i + 2]) * q.hz - Math.min(0, planes[i] * S[0] + planes[i + 1] * S[1] + planes[i + 2] * S[2]) * T < -8) return false; return true; };
    const away = (q, x, y, z) => { const a = Math.max(0, Math.abs(q.cx - x) - q.hx), b = Math.max(0, Math.abs(q.cy - y) - q.hy), c = Math.max(0, Math.abs(q.cz - z) - q.hz); return Math.sqrt(a * a + b * b + c * c); };
    const lampsOn = (p, q) => { let n = 0; for (let i = 0; i < lampN; i++) if (away(q, spot[i].x, spot[i].y, spot[i].z) < spot[i].r) pick[n++] = i; lit(p, n); };
    /* The fixed world, nearest square first. */
    function world() {
      if (P.later) soaked(false); const rain = P.rain && (U[184] + U[185] > 0 || warm > 0); if (warm > 0) warm--;
      const E = G.eye, C = G.cut, lim = Math.min(G.far, Z.view); for (const q of chunks) q.d = there(q) && inPicture(q) ? away(q, E[0], E[1], E[2]) : 1e9;
      for (let i = 1; i < order.length; i++) { const q = order[i]; let j = i - 1; while (j >= 0 && order[j].d > q.d) { order[j + 1] = order[j]; j--; } order[j + 1] = q; } // nearly in order already
      let now = null; for (const q of order) { if (q.d > lim) break; const plain = q.d > Z.plain, m = q.f && (q.d > Z.thin || q.d > q.near) ? q.f : q.m, melt = !plain && m.leaf && C[3] > 0 && (q.d < 120 || away(q, C[0], C[1], C[2]) < 40 || away(q, (E[0] + C[0]) / 2, (E[1] + C[1]) / 2, (E[2] + C[2]) / 2) < 200), p = plain ? P.plain : melt ? (rain ? P.rainCut : P.cut) : rain ? P.rain : P.mesh; if (p !== now) { gl.useProgram(p.p); now = p; p.key = -1; }
        if (!plain) { let n = 0, key = 0; for (let i = 0; i < lampN; i++) if (away(q, spot[i].x, spot[i].y, spot[i].z) < spot[i].r) { pick[n++] = i; key |= 1 << i; } if (key !== p.key) lit(p, n); p.key = key; } // told only when other lamps reach this square than the last one
        const k = q.d > Z.thin ? m.big : m.all; if (!k) continue; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, k, m.type, 0); stats.calls++; stats.tris += k / 3; }
      if (country) { const p = P.leaf; let on = false; for (const q of order) { if (q.d > lim) break; const m = (q.f && (q.d > Z.thin || q.d > q.near) ? q.f : q.m).own; if (!m) continue; if (!on) { on = true; gl.useProgram(p.p); gl.disable(gl.CULL_FACE); if (look && Z.taps > 1) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); } lampsOn(p, q); cards(m); } if (on) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE); } }
    }
    const cards = (m) => { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.n); stats.calls++; stats.tris += m.n * 2; };
    /* Draws one shadow map: only what can fall inside its square, and into the fine one, made anew for every picture, only what throws a shadow you can see. The wide one takes plain boxes for what is far off, but not before: they leave out market stalls and the like, whose shadows would then be torn off where the fine map ends. */
    function cast(map, to, at, v, moving, S) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(P.dMesh.p); gl.uniformMatrix4fv(P.dMesh.u.uTo, false, to);
      const grown = []; for (const q of chunks) { if (!there(q)) continue; const x = v[0] * q.cx + v[4] * q.cy + v[8] * q.cz - at[0], y = v[1] * q.cx + v[5] * q.cy + v[9] * q.cz - at[1], a = Math.abs(v[0]) * q.hx + Math.abs(v[4]) * q.hy + Math.abs(v[8]) * q.hz, b = Math.abs(v[1]) * q.hx + Math.abs(v[5]) * q.hy + Math.abs(v[9]) * q.hz; if (Math.abs(x) > at[2] + a || Math.abs(y) > at[2] + b || (moving && !casts(q, S))) continue; const m = moving || !q.f || x * x + y * y < at[2] * at[2] * 0.36 ? q.m : q.f, k = moving ? m.all : m.big; if (m.own) grown.push(m.own); if (!k) continue; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, k, m.type, 0); stats.calls++; stats.shadow += k / 3; }
      if (grown.length) { const t = stats.tris; gl.useProgram(P.dLeaf.p); gl.uniformMatrix4fv(P.dLeaf.u.uTo, false, to); country.bind(); gl.disable(gl.CULL_FACE); grown.forEach(cards); gl.enable(gl.CULL_FACE); stats.shadow += stats.tris - t; stats.tris = t; }
      if (!moving) return; const t = stats.tris; gl.useProgram(P.dCap.p); gl.uniformMatrix4fv(P.dCap.u.uTo, false, to); some(B.full); some(B.mid); some(B.low); if (B.box.n) { gl.disable(gl.CULL_FACE); gl.useProgram(P.dBox.p); gl.uniformMatrix4fv(P.dBox.u.uTo, false, to); some(B.box); gl.enable(gl.CULL_FACE); } for (const b of G.bodies) b.cast(to); stats.shadow += stats.tris - t; stats.tris = t;
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); P = {}; if (G.onLost) G.onLost(); });
    canvas.addEventListener('webglcontextrestored', () => { marks.length = 0; /* those from before never come through (see settle) */ chunks = []; order = []; halo = null; build(); if (G.onBack) G.onBack(); });
    // a good card of its own gets the best picture at once, everything else the middle one
    try { const x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; if (/GeForce|RTX|GTX|Radeon (RX|Pro)|Apple M|Arc\(TM\) [AB]/i.test(name)) q0 = 'high'; else if (/Mali|Adreno|PowerVR|Apple GPU/i.test(name)) q0 = 'low'; } catch (e) { /* the middle one then */ }
    Z = Object.assign({}, QUALITY[q0]); yield* building(slow);
    return G;
  };
  WW.vec = { dot, cross, norm };
})(window);
