/* The new look: a dark, wet night street lit by windows. Everything about it that is not a line in js/gfx.js or js/mood.js stands here.
 * It is how the game looks. One switch, ?look=old in the address, takes it away: then WW.look is null, and the game draws as it did before.
 * Three layers. The light (lamps in metres, haze, tone, bloom) goes over the whole region by night. The mirror lies under every paved place in the town, because the town is level.
 * Paving with stones of its own in every street of the town; what is named in BARE keeps the ground it had. See BUILD.md, "The new look: how a street gets it". */
(function (root) {
  const WW = (root.WW = root.WW || {}), ask = new URLSearchParams((root.location && root.location.search) || '');
  WW.look = null; if ((ask.get('look') || root.LOOK) === 'old') return; // LOOK: for a page whose address can carry nothing

  /* What is not paved, by the names of js/city.js: earth outside the walls, and the planks of the bridge. The lanes of the village are left out by themselves. */
  const BARE = ['the wood path', 'the wood road', 'the west road', 'the bridge'], paved = (e) => !e.village && !BARE.includes(e.name);
  const M = 40, HIGH = 1.7, PAVE = 3.7, HALOS = 14; // units to a metre. PAVE: metres to one picture of the paving. HIGH: where the paving lies, the plane of the mirror. HALOS: lamps with lit haze round them
  /* glass: size of the mirror against the picture (0: none), seen: how far it shows houses, bodies: people and beasts in it too. blur: steps of the bloom. air: size of the haze picture. stone: size of the paving picture. */
  const QUALITY = { low: { glass: 0, seen: 0, bodies: false, blur: 4, stone: 512 }, mid: { glass: 0.4, seen: 1900, bodies: true, blur: 5, stone: 1024 }, high: { glass: 0.5, seen: 2800, bodies: true, blur: 6, stone: 1024 } };
  /* What the night is made of, in the words of js/mood.js. Few warm lights against blue-black: little moon, for the houses stand in its way, and hardly anything from below. */
  const MOODS = {
    dusk: { sunC: [0.15, 0.21, 0.36], sky: [0.066, 0.090, 0.180], gnd: [0.018, 0.017, 0.022], fog: [0.040, 0.044, 0.078], zen: [0.010, 0.015, 0.040], halo: [0.030, 0.044, 0.080], cloud: [0.050, 0.052, 0.090], near: [0.30], dull: [0.35], stars: [0.3], discR: [0.9974] },
    night: { sunC: [0.17, 0.24, 0.41], sky: [0.046, 0.074, 0.158], gnd: [0.012, 0.012, 0.018], fog: [0.017, 0.026, 0.050], zen: [0.0040, 0.0070, 0.0180], halo: [0.022, 0.036, 0.070], cloud: [0.016, 0.024, 0.044], near: [2.2], dull: [0.40], stars: [0.7], discR: [0.9974] },
  };
  /* By day a lid of cloud, as in the story's evening (EVE in js/mood.js): cold light from the whole sky and a pale sun behind it. evening: what day and night pass through on their way into each other. */
  Object.assign(MOODS, {
    day: { sunC: [0.72, 0.68, 0.61], sky: [0.660, 0.715, 0.800], gnd: [0.165, 0.163, 0.158], fog: [0.430, 0.465, 0.505], zen: [0.210, 0.242, 0.290], disc: [1.7, 1.6, 1.45], rim: [0.080, 0.085, 0.095], cloud: [0.560, 0.595, 0.640], fogD: [1 / 8200], halo: [0.170, 0.160, 0.140], mist: [0.16] },
    evening: { sunC: [0.95, 0.76, 0.58], sky: [0.400, 0.450, 0.560], gnd: [0.125, 0.124, 0.126], fog: [0.215, 0.232, 0.272], zen: [0.080, 0.098, 0.135], disc: [1.2, 0.95, 0.70], rim: [0.10, 0.10, 0.11], cloud: [0.250, 0.262, 0.300], halo: [0.170, 0.125, 0.090] },
  });
  const RAIN = { to: [0.019, 0.028, 0.050], moon: 0.28, disc: 0.42, glow: 0.45, cover: 0.5 }; // the full moon still stands behind the rain
  const DAMP = 0.62; // the streets of this look are never quite dry by night

  // ---- Shaders ------------------------------------------------------------------------------
  /* uNMirror: height of the plane, 1 while the mirror itself is drawn, 1 if there is a mirror to look into, how much night it is. uNView: 1 / size of the picture, how wide a dot is at one unit's distance, time.
   * uNFog: haze to a metre, how much of it lies low in the streets, light of the street lamps, light of the windows. uNMist: the colour of the low haze, lit by the town, and how much day it is. uNSide: to the right and ahead, on the map. uNMill: where the round mill stands, how wide it is and where its narrowing begins. */
  const BLOCK = 'layout(std140) uniform Night { vec4 uNMirror, uNView, uNFog, uNMist, uNSide, uNMill; };\n';
  /* The warm light of all lit windows, seen from above (r), and which ground has the new paving (g). */
  const GLOW = `uniform sampler2D uGlowMap;
    vec3 windows(vec3 P, vec3 N) {
      vec2 o = N.xz * 26.; float w = textureLod(uGlowMap, (P.xz + o) * uMap.xy, 0.).r, h = max(P.y - 100., 0.) / 120.;
      return vec3(1., .43, .155) * (w * uNFog.w * (.45 + .55 * abs(N.y)) / (1. + h * h));
    }\n`;
  const LAMP = `uniform ivec4 uPick[2]; uniform int uLamps;\n${GLOW}
    /* In metres: strong close by, a third of it four steps on, and nothing at the end of its reach. */
    float reach(float r, float R, float cos_) { float x = r * r / (R * R), w = max(1. - x * x, 0.), m = r / ${M}.; return uNFog.z * (cos_ > -1. ? 1.7 : 1.) * w * w / (m * m + 1.); }
    vec3 lamps(vec3 P, vec3 N) {
      vec3 L = gRoom > 0. ? vec3(0.) : windows(P, N);
      for (int i = 0; i < uLamps; i++) {
        int j = uPick[i >> 2][i & 3]; vec4 q = uLamp[j]; vec3 d = q.xyz - P; float r = length(d); if (r > q.w || uLampC[j].w != gRoom) continue;
        d /= max(r, 1.); vec4 a = uLampD[j]; float cone = smoothstep(a.w - .06, a.w + .05, dot(-d, a.xyz));
        L += uLampC[j].rgb * (max(dot(N, d), 0.) * .90 + .10) * mix(max(0., 1. - r / 115.) * .3, 1., cone) * reach(r, q.w, a.w);
      } return L / (1. + .55 * max(L.r - .55, 0.)); // where two lamps stand close together a pale wall must not melt away
    }\n`;
  /* On the wet ground: the lamps drawn out towards you, long and thin (in m), as far as the stones lean that way. */
  const WETLAMPS = `vec3 lamps(vec3 P, vec3 N, vec3 M_, vec3 V, inout vec3 m) {
      vec3 L = lamps(P, N); vec3 R = reflect(-V, M_); vec2 Rf = normalize(R.xz + 1e-5); float Ry = max(R.y, 0.) / max(length(R.xz), .05);
      for (int i = 0; i < uLamps; i++) {
        int j = uPick[i >> 2][i & 3]; vec4 q = uLamp[j]; vec3 to = (q.xyz - P) / ${M}.; if (uLampC[j].w != gRoom || dot(Rf, to.xz) <= 0.) continue;
        float f = max(length(to.xz), .05), off = (Rf.x * to.z - Rf.y * to.x) / (.085 + .014 * f), el = (Ry - to.y / f) / (.07 + .22 * to.y / f); vec4 a = uLampD[j]; float toward = a.w > -1. ? smoothstep(-.3, .9, dot(normalize(-to), a.xyz)) : 1.;
        m += uLampC[j].rgb * toward * uNFog.z * exp(-off * off - el * el) / (1. + f * f * .010) * smoothstep(q.w * 1.6, q.w * .8, f * ${M}.);
      } return L;
    }\n`;
  const AIR = `vec3 haze(vec3 v) { float a = max(dot(v, uSun.xyz), 0.); a *= a; a *= a; return uFog.rgb + uDisc.rgb * (a * a); }
    vec3 air(vec3 c, vec3 P, vec3 v, float d) {
      vec2 w = clamp(vec2((uLand.x + 300. - P.x) / 1100., (P.z - uLand.y + 120.) / 540.), 0., 1.); float town = 1. - max(w.x, w.y);
      if (w.x + w.y > 0.) { w *= w * (3. - 2. * w); float land = max(w.x, w.y * .8) * uGnd.w, h = exp(-max(P.y + 14., 0.) / uLand.z), n = texture(uTex, vec3(P.xz * .00055 + uEye.w * vec2(.006, .0025), 11.)).r; c = mix(c, uFog.rgb * 1.5 + uSky.rgb * .42 + uSunC.rgb * mix(.05, .03, uNMist.w), min(.70, land * h * (1. - exp(-d / 650.)) * smoothstep(.28, .66, n))); }
      float q = d * uSky.w, f = 1. - exp(-q * sqrt(q)), m = d / ${M}., low = 1. + 1.1 * exp(-(abs(P.y) + abs(uEye.y)) / ${(3.2 * M).toFixed(1)}), g = (1. - exp(-max(m - 3., 0.) * uNFog.x * low)) * uNMirror.w;
      float lane = smoothstep(7., 34., m) * exp(-max(P.y / ${M}. - 1.2, 0.) / 4.5) * uNFog.y * town * uNMirror.w; // what hangs low between the houses has the light of the town in it
      g *= 1. - .7 * smoothstep(260., 620., P.y); // the haze lies low: what stands up out of it is dark against the sky
      return mix(c, mix(haze(v), uNMist.rgb, lane), max(max(f, g), lane * .75));
    }
    vec3 pale(vec3 c) { return mix(c, dot(c, vec3(.30, .55, .15)) * vec3(.92, 1., 1.16), uDisc.w); }
    vec4 show(vec3 c) { return vec4(min(c * uIn.y, vec3(40.)), 1.); }\n`; // linear: bloom, tone and grain come at the very end, in F_LAST
  /* A wet night takes the colour out of walls and roofs, the palest most: only what the lamps reach has any. */
  const NIGHT = `vec3 night(vec3 c, vec3 F, int m, float wide) {
      float l = dot(c, vec3(.30, .55, .15)), k = smoothstep(.07, .45, l), top = max(c.r, max(c.g, c.b)), hue = (top - min(c.r, min(c.g, c.b))) / max(top, .001); vec3 n = mix(c, l * vec3(1.06, .97, .84), .30 + .45 * hue) * mix(.85, m == 2 ? .40 : .56, k);
      if (m == 3) n = mix(n, l * vec3(.80, .92, 1.10), .80) * .75; // slates
      return mix(c, n * (.80 + .40 * wide), uNMirror.w);
    }
    /* The same walls by day: paint made of earth, bleached and washed off, runs of rain below every ledge, plaster that comes away and shows the daub, mud at the foot. When it is wholly night nothing of this runs. */
    vec3 weathered(vec3 c, vec3 P, vec3 F, int m, float d) {
      if (uNMirror.w >= 1. || m == 5 || m == 7 || m == 8 || m == 9) return c;
      if (F.y > .97 && P.y < 60. && (m == 1 || m == 4 || P.y < 3.)) { float w = max(log2(max(d, 60.) * .9) - 6., 0.), a = textureLod(uTex, vec3(P.xz * .0041, 11.), w).r * .6 + textureLod(uTex, vec3(P.zx * .017 + .4, 11.), w + 1.5).r * .4; return mix(c * vec3(.80, .74, .65) * mix(.46, 1.20, smoothstep(.34, .66, a)), c, uNMirror.w); } // carts and boots have brought in mud
      float l = dot(c, vec3(.30, .55, .15)), top = max(c.r, max(c.g, c.b)), hue = (top - min(c.r, min(c.g, c.b))) / max(top, .001), lod = max(log2(max(d, 60.) * .9) - 6., 0.), t = dot(P.xz, normalize(vec2(-F.z, F.x) + 1e-5)), a = textureLod(uTex, vec3(vec2(t, P.y) * .0052 + F.zx * .21, 11.), lod).r;
      vec3 n = mix(c, l * vec3(1.16, .99, .76), .16 + .42 * smoothstep(.2, .8, hue)) * mix(1., .80, smoothstep(.25, .60, l));
      if (abs(F.y) > .3) return mix(n * mix(.62, 1.30, a), c, uNMirror.w);
      float run = textureLod(uTex, vec3(t * .0145 + F.x * .3, P.y * .0016, 11.), lod).r, b = textureLod(uTex, vec3(vec2(t, P.y) * .019 + F.xz * .4, 11.), lod + 1.5).r;
      n *= mix(.70, 1.22, a) * mix(.84, 1.14, b) * (1. - .42 * smoothstep(.50, .72, run)); if (m == 2) n = mix(n, vec3(.150, .112, .076) * mix(.7, 1.3, b), smoothstep(.60, .66, a * .62 + b * .38) * .75);
      n = mix(n, vec3(.060, .050, .040) * mix(.7, 1.4, b), .70 * smoothstep(34. + 40. * (b - .3), 0., P.y)); return mix(n, c, uNMirror.w);
    }\n`;
  /* For F_MESH in js/gfx.js. */
  const GROUND = `${NIGHT}uniform sampler2D uReflect, uStone;
    float n11(vec2 p, float lod) { return textureLod(uTex, vec3(p, 11.), lod).r; }
    /* The stones of the new paving instead of the picture this ground had. */
    vec4 paved(vec4 x, vec3 P) {
      vec2 u = P.xz / ${(PAVE * M).toFixed(1)}, a = dFdx(u), b = dFdy(u); float k = textureLod(uGlowMap, P.xz * uMap.xy, 0.).g; if (k < .02) return x;
      return mix(x, textureGrad(uStone, u, a, b), smoothstep(.15, .7, k));
    }
    /* Years of rain on a wall: long dark runs, pale and dark patches, and wet up to the knee. */
    float worn(vec3 P, vec3 F, float d) {
      if (abs(F.y) > .3) return 1.; float t = dot(P.xz, vec2(-F.z, F.x)), lod = min(d * .0014, 4.), run = n11(vec2(t * .0125 + F.x * .3, P.y * .0010), lod), patch_ = n11(vec2(t, P.y) * .0046 + F.zx * .2, lod);
      return mix(1., (1. - .55 * smoothstep(.50, .74, run)) * (.58 + .84 * patch_) * (1. - .45 * exp(-max(P.y, 0.) / 26.)) * (1. - .42 * smoothstep(260., 620., P.y)), uNMirror.w); // high up no light of the street reaches, and a pale gable must not melt into the sky
    }
    /* The lead between small slanted panes: how much of it is here (x), and a number of its own for each pane (y). u: along the wall and up. */
    vec2 leaded(vec2 u, float d, float into) {
      float w = d * uNView.z / max(into, .3) / 6.4; vec2 v = u + (vec2(n11(u * .011, 0.), n11(u.yx * .013 + .4, 0.)) - .5) * 1.6, g = vec2(v.x * 1.35 + v.y, v.y - v.x * 1.35) / 6.4, e = .5 - abs(fract(g) - .5), l = 1. - smoothstep(.055 - w * .5, .055 + w * .5 + .02, e);
      return vec2(mix(max(l.x, l.y), .20, smoothstep(.22, .60, w)), fract(sin(dot(floor(g), vec2(12.99, 78.23))) * 4375.85));
    }
    /* A window with nobody up behind it: js/draw.js gives it a colour of its own (PANE) and no other sign. Each pane sits a little crooked, so some of them catch the sky or the lamps. */
    bool blind(vec3 c, vec3 F, int m, float high) { vec3 e = abs(c - vec3(.0199, .0189, .0209)); return m == 0 && high < 505. && abs(F.y) < .1 && e.x + e.y + e.z < .003 && uNMirror.w > 0.; } // higher up are the openings of the belfry
    vec3 dark(vec3 P, vec3 F, vec3 V, float d, float sky) {
      vec3 T = normalize(vec3(-F.z, 0., F.x)); float into = max(dot(V, F), .12); vec2 u = vec2(dot(P, T), P.y), k = leaded(u, d, into); float calm = smoothstep(1400., 500., d), a = k.y * 6.28;
      vec3 G = normalize(F + (T * cos(a) + vec3(0., sin(a), 0.)) * .10 * calm), R = reflect(-V, G); float fr = .05 + .95 * pow(1. - max(dot(G, V), 0.), 4.);
      vec3 l = mix(haze(R), uSky.rgb * 1.5, clamp(R.y * 1.6 + .3, 0., 1.)) * sky * (.16 + 1.2 * fr) * (.45 + .9 * k.y) + windows(P + R * 90., vec3(0., 1., 0.)) * .10;
      return mix(l, (uSky.rgb * sky * .16 + lamps(P, F) * .05), k.x * .8);
    }
    /* A lit window from outside: panes in lead, and behind them a room with a candle in it, that moves against the lead as you pass. */
    vec3 panes(vec3 P, vec3 F, vec3 V, vec3 warm, float d) {
      vec3 T = normalize(vec3(-F.z, 0., F.x)); vec2 u = vec2(dot(P, T), P.y); float into = max(dot(V, F), .12); vec2 g = leaded(u, d, into); float lead = g.x, own = g.y;
      vec2 q = u - vec2(dot(V, T), V.y) / into * 38. + (own - .5) * 2.4; float room = floor(u.x / 52.), h = fract(sin(room * 12.99 + floor(u.y / 58.) * 78.23) * 4375.85), dusky = n11(q * .0065 + h, 1.);
      vec3 c = warm * (.34 + 1.05 * dusky * dusky) * (.65 + .7 * h) * mix(.45, 1., smoothstep(.03, .10, abs(fract(q.x / 26. + h) - .5))); // back wall with its posts
      vec2 k = q - vec2((room + .25 + .5 * h) * 52., (floor(u.y / 58.) + .62) * 58.); float s = dot(k, k); c += warm * vec3(1., 1.12, 1.3) * (1.5 * exp(-s / 150.) + .55 * exp(-s / 900.)) * (.92 + .08 * sin(uEye.w * 9. + h * 40.));
      return mix(c * (.80 + .4 * own), vec3(.004, .004, .005), lead * .92);
    }
    /* What lies in the wet street at this dot of the picture, drawn out up and down. */
    vec3 mirror(vec2 uv, float len, float lod) {
      vec3 s = vec3(0.); float n = 0., j = ign(gl_FragCoord.xy) - .5;
      for (int i = 0; i < (TAPS > 4 ? 12 : 6); i++) { float f = (float(i) + .5 + j * .6) / (TAPS > 4 ? 6. : 3.) - 1., k = 1. - .8 * abs(f); vec3 c = textureLod(uReflect, clamp(uv + vec2(f * len * .03, f * len), vec2(.002), vec2(.998)), lod + .5 + abs(f) * 1.2).rgb; s += c * c * k; n += k; }
      return sqrt(s / n);
    }
    /* Everything that looks up at the rain. P where it is, c its colour, L the light on it, N how it leans, F the face, x its picture, sky how much of it sees the sky, s whether the moon gets there. */
    vec3 soak(vec3 P, vec3 c, vec3 L, vec3 N, vec3 F, vec3 V, float d, vec4 x, float sky, float s) {
      bool level = F.y > .97 && abs(P.y - uNMirror.x) < 3.; float wet = uWet.x * smoothstep(.35, .8, F.y), broad = n11(P.xz / 610. + .3, min(d * .0012, 4.)), fine = n11(P.zx / 163., min(d * .003, 5.));
      float water = level ? smoothstep(.50, .70, broad * .85 + fine * .35 - (x.a - .4) * .34) * wet : 0.; c *= mix(1., level ? mix(.125, .06, water) : .50, wet);
      vec2 r = uWet.y > .01 && F.y > .9 && d < 700. ? drops(P.xz) * smoothstep(700., 260., d) * wet * (.35 + .65 * water) : vec2(0.);
      vec3 G = normalize(mix(N, F, mix(.30 + .62 * water, .85, smoothstep(250., 1100., d) * .7)) + vec3(r.x, 0., r.y) * .5), R = reflect(-V, G); float nv = max(dot(G, V), 0.), fr = .025 + .975 * pow(1. - nv, 5.), polish = (level ? mix(.55, 1.25, smoothstep(.30, .70, broad)) : .7) * wet;
      vec3 m = vec3(0.), l = pale(c) * L + c * lamps(P, N, G, V, m); l += m * vec3(.95, .84, .80) * polish * (.075 + fr * 1.1);
      if (s > 0.) { float g = max(dot(G, normalize(uSun.xyz + V)), 0.); g *= g; g *= g; g *= g; g *= g; g *= g; l += uSunC.rgb * g * polish * s * .35; }
      vec3 up = mix(haze(R), uSky.rgb, clamp(R.y * 1.4, 0., 1.)) * sky;
      if (level && uNMirror.z > .5) {
        vec2 lean = G.xz - F.xz, push = vec2(dot(lean, uNSide.xy), dot(lean, uNSide.zw)) * mix(vec2(.10, .16), vec2(.05, .08), water); float far = smoothstep(80., 480., d);
        vec3 z = mirror(gl_FragCoord.xy * uNView.xy + push, mix(.13, .07, water) + .02 * far, mix(2.0, .5, water)); float warm = clamp((z.r - z.b * 1.15) * 5., 0., 1.), lum = dot(z, vec3(.3, .5, .2));
        // the dull sky hardly shows in it, lamps and windows carry far
        z *= mix(.95 + .30 * water, 2.6 + 3. * smoothstep(.04, .5, lum), warm); z *= mix(vec3(1.), vec3(.94, .82, .80), warm) / (1. + max(z.r - .5, 0.) * .5);
        l += z * clamp(mix(fr * 1.8 + .07, fr * 2.2 + .13, water), 0., .85) * polish * mix(.40, 1., smoothstep(.05, .45, x.a));
      } else l += (up * (.04 + .75 * fr) + windows(P, F) * (level ? .05 + fr * .6 : .02)) * polish;
      l += uSky.rgb * (.12 + fr) * .8 * polish * smoothstep(.50, .85, x.a) * sky * (1. - water) * (level ? 1. : .5); // the cold of the sky on the crowns of the stones
      return l + dot(abs(r), vec2(1.)) * uSky.rgb * .7 * wet;
    }\n`;
  /* Marks and glows were mixed for a picture that is already bright and dark as you see it. Here they lie over light: dull ones cover, warm ones add, and much less, since the haze round the lamps is real now. */
  const F_SPR = `in vec2 vQ; in vec4 vC; flat in vec4 vK; out vec4 o;
    void main() { float r = length(vQ), a = 0.; if (vK.x < .5 || vK.x > 2.5) { a = max(0., 1. - r); a *= a; } else if (vK.x < 1.5) a = smoothstep(vK.w, 0., abs(r - (1. - vK.w))); else a = smoothstep(1., .82, r);
      a *= vC.a * puff(vQ, vK); if (a < .003) discard; vec3 c = pow(vC.rgb, vec3(2.2)); bool adds = vK.x < .5 && (vC.r > .97 || uNMirror.w > 0. && max(vC.r, vC.g) > .8) || vK.x > 2.5; if (adds) { a *= a * mix(1., vK.x > 2.5 ? .55 : .40, uNMirror.w); o = vec4(c * a, 0.); return; } a = 1. - pow(1. - min(a, 1.), 2.2); o = vec4(c * a, a); }`;
  const F_FAN = 'in vec4 vC; out vec4 o; void main() { float a = abs(vC.a); vec3 c = pow(max(vC.rgb, 0.), vec3(2.2)); if (vC.a < 0.) { o = vec4(c * a * a * 1.2, 0.); return; } a = 1. - pow(1. - min(a, 1.), 2.2); o = vec4(c * a, a); }';

  // ---- The end of every picture ----------------------------------------------------------------
  const V_FULL = 'out vec2 vQ; void main() { vQ = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vQ * 2. - 1., 0., 1.); }';
  /* The lit haze round each lamp: how much of its light the line from the eye to whatever it meets passes through. */
  const F_HALO = `uniform highp sampler2D uDepth; uniform vec3 uF, uR, uU; uniform vec4 uAt[${HALOS}]; uniform vec3 uTint[${HALOS}]; uniform int uN; in vec2 vQ; out vec4 o;
    void main() {
      vec2 p = vQ * 2. - 1.; vec3 v = uF + uR * p.x + uU * p.y; float l = length(v), z = textureLod(uDepth, vQ, 0.).r * 2. - 1., D = 128000. / (16004. - z * 15996.) * l / ${M}.; v /= l; vec3 c = vec3(0.);
      for (int i = 0; i < uN; i++) { vec3 to = (uAt[i].xyz - uEye.xyz) / ${M}.; float t = dot(to, v), h = sqrt(max(dot(to, to) - t * t, .02)), s = (atan((D - t) / h) + atan(t / h)) / h, w = clamp(1. - h / uAt[i].w, 0., 1.); c += uTint[i] * (s * w * w * w); }
      o = vec4(c, 1.);
    }`;
  const F_DOWN = `uniform sampler2D uPic; uniform vec3 uStep; in vec2 vQ; out vec4 o; // uStep: size of a dot, and how bright something must be to bloom
    vec3 at(vec2 e) { vec3 c = textureLod(uPic, vQ + e * uStep.xy, 0.).rgb; if (uStep.z > 0.) { float l = max(c.r, max(c.g, c.b)); c *= clamp((l - uStep.z) / max(l, 1e-4), 0., 1.) * min(1., 8. / max(l, 1e-4)); } return c; }
    void main() { o = vec4((at(vec2(-1.)) + at(vec2(1., -1.)) + at(vec2(-1., 1.)) + at(vec2(1.))) * .25, 1.); }`;
  const F_UP = `uniform sampler2D uPic; uniform vec3 uStep; in vec2 vQ; out vec4 o;
    vec3 at(float x, float y) { return textureLod(uPic, vQ + vec2(x, y) * uStep.xy, 0.).rgb; }
    void main() { o = vec4((at(-1., -1.) + at(1., -1.) + at(-1., 1.) + at(1., 1.) + (at(0., -1.) + at(0., 1.) + at(-1., 0.) + at(1., 0.)) * 2. + at(0., 0.) * 4.) / 16., 1.); }`;
  /* From light to picture. By day the curve the game always had. The depth goes along, for the hunt draws over it afterwards. */
  const F_LAST = `uniform sampler2D uPic, uBloom, uHalo; uniform highp sampler2D uDepth; uniform vec4 uMix; in vec2 vQ; out vec4 o; // uMix: bloom, haze, brightness, dark towards the edges
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy); gl_FragDepth = texelFetch(uDepth, p, 0).r; vec3 c = texelFetch(uPic, p, 0).rgb, day = pow(c / (1. + c * .32), vec3(1. / 2.2)); float n = max(uNMirror.w, uNMist.w); if (n <= 0.) { o = vec4(day, 1.); return; }
      c = (c + textureLod(uBloom, vQ, 0.).rgb * uMix.x + textureLod(uHalo, vQ, 0.).rgb * uMix.y) * uMix.z; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.); c = pow(c, vec3(1. / 2.2));
      float l = dot(c, vec3(.2126, .7152, .0722)); c += mix(vec3(.004, -.001, .004), vec3(-.004, .001, .012), smoothstep(.06, .40, l)) * (1. - smoothstep(.55, .9, l));
      vec2 e = vQ - .5; c *= 1. - uMix.w * smoothstep(.20, .62, dot(e, e) * 1.25); float g = fract(sin(dot(vec2(p) + floor(uNView.w * 24.) * 7.13, vec2(12.9898, 78.233))) * 43758.5453) - .5; c += g * (.022 - .012 * l);
      o = vec4(mix(day, max(c, 0.), n), 1.);
    }`;

  // ---- Made once ----------------------------------------------------------------------------------
  const V_MAP = 'layout(location=0) in vec4 aP; layout(location=1) in vec4 aK; uniform vec2 uBox; out vec2 vO; flat out vec4 vF; void main() { vO = aP.zw; vF = aK; gl_Position = vec4(aP.xy / uBox * 2. - 1., 0., 1.); }';
  const F_MAP = `in vec2 vO; flat in vec4 vF; out vec4 o; // vF: which way the window looks, how high it is, how much light it gives (-1: a street)
    void main() { if (vF.w < 0.) { o = vec4(0., 1. - smoothstep(.90, 1., abs(vO.y)), 0., 1.); return; } float a = dot(vO, vF.xy), r = dot(vO, vO) / (vF.z * vF.z), e = 1. - smoothstep(.55, 1., length(vO) / 260.); o = vec4(vF.w * 1.7 * max(a, 0.) / sqrt(dot(vO, vO) + vF.z * vF.z * .25 + 1.) * e / ((1. + r) * (1. + r)), 0., 0., 1.); }`;
  /* The paving: ten uneven courses of worn stones to 4.6 metres, broad ones and here and there two small ones where one was lost. In the form of F_TEX in js/gfx.js (how light, how high, and the height again in sixteen bits), so that F_LEAN can work out the leaning.
   * After the approved street (look/js/street.js of the look). */
  const F_STONE = `in vec2 vQ; out vec4 o; const float ROWS = 10., SIZE = 4.6;
    vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float lap(float a, float n) { return floor(mod(a + .5, n)); } // a card may say that 7 goes into 7 not quite once, and then the picture has a seam
    float vn(vec2 p, vec2 per) { vec2 i = floor(p) + .5, f = fract(p); f = f * f * (3. - 2. * f); vec2 a = floor(mod(i, per)), b = floor(mod(i + 1., per)); return mix(mix(h2(a).x, h2(vec2(b.x, a.y)).x, f.x), mix(h2(vec2(a.x, b.y)).x, h2(b).x, f.x), f.y); }
    float fbm(vec2 u, float n) { return vn(u * n, vec2(n)) * .52 + vn(u * n * 2., vec2(n * 2.)) * .26 + vn(u * n * 4., vec2(n * 4.)) * .13 + vn(u * n * 8., vec2(n * 8.)) * .06; }
    float course(float i, float u) { float r = lap(i, ROWS); return (i + (h2(vec2(r, 3.)).x - .5) * .6 + (vn(vec2(u * 11., r), vec2(11., ROWS)) - .5) * .36) / ROWS; }
    float side(float j, float n, float r, float v) { float c = lap(j, n); return j + (h2(vec2(c, r + 7.)).x - .5) * .62 + (vn(vec2(v * 48., c + r * 13.), vec2(48., 997.)) - .5) * .22; }
    void main() {
      vec2 uv = vQ * .5 + .5; uv += (vec2(vn(uv * 17., vec2(17.)), vn(uv * 17. + 6., vec2(17.))) - .5) * .010;
      float i = floor(uv.y * ROWS), lo = course(i, uv.x), hi = course(i + 1., uv.x); if (uv.y < lo) { i -= 1.; hi = lo; lo = course(i, uv.x); } else if (uv.y >= hi) { i += 1.; lo = hi; hi = course(i + 1., uv.x); }
      float r = lap(i, ROWS), n = 5. + floor(h2(vec2(r, 11.)).y * 4.), x = uv.x * n + h2(vec2(r, 5.)).x, j = floor(x), a = side(j, n, r, uv.y), b = side(j + 1., n, r, uv.y); if (x < a) { j -= 1.; b = a; a = side(j, n, r, uv.y); } else if (x >= b) { j += 1.; a = b; b = side(j + 1., n, r, uv.y); }
      vec2 id = vec2(lap(j, n), r), k = h2(id + 3.), k2 = h2(id + 19.); float px = (x - a) / n, qx = (b - x) / n, py = uv.y - lo, qy = hi - uv.y;
      if (k2.x > .85) { float m = (lo + hi) * .5 + (k2.y - .5) * .02 + (vn(uv * 40., vec2(40.)) - .5) * .012; if (uv.y < m) { qy = m - uv.y; id += 31.; } else { py = uv.y - m; id += 57.; } k = h2(id + 3.); }
      vec2 f = vec2(px + qx, py + qy) * .5 * SIZE, q = vec2(px - qx, py - qy) * .5 * SIZE; float R = min(f.x, f.y) * mix(.2, .85, k.x * k.x), rough = fbm(uv, 44.), grit = vn(uv * 300., vec2(300.));
      vec2 d = abs(q) - (f - R); float e = R - length(max(d, 0.)) - min(max(d.x, d.y), 0.) - .009 + (fbm(uv, 64.) - .5) * .035, tone = clamp(h2(id + 5.).x * .85 + (fbm(uv, 30.) - .5) * .8 + .08, 0., 1.), h;
      if (e <= 0.) { h = .04 + .2 * grit; tone *= .4; } else { vec2 s = q / max(f, vec2(.02)); h = .34 + .40 * pow(smoothstep(0., mix(.02, .055, k.y), e), .55) + .02 * (1. - dot(s, s) * .5) + dot(s, h2(id + 9.) - .5) * .08 + (rough - .5) * .30 + (grit - .5) * .10; if (k.y > .7) h -= .22 * smoothstep(.006, 0., abs(dot(q, normalize(h2(id + 23.) - .5)) + (rough - .5) * .07)); }
      h = clamp(h, 0., 1.); float w = floor(clamp((h * 2.6 + 1.) / 5., 0., 1.) * 65535.), t = floor(w / 256.); o = vec4((.30 + .36 * tone) * mix(.45, 1., smoothstep(.10, .40, h)), h, t / 255., (w - t * 256.) / 255.);
    }`;

  // ---- On the card -------------------------------------------------------------------------------------
  /* card: what js/gfx.js lends (gl, begin, finish). Everything it makes is made again by build() after a lost picture, and by fit() when the picture changes its size. Gives null where the card cannot draw into light without a ceiling: then all is as it was. */
  /* The mill of this world as [x, y, how wide, its foot]. Its stones run round it, and a wall that is a ring of flat pieces cannot know that by itself. */
  let millIn = null, millAt = [0, 0, 0, 0]; function millOf() { const w = WW.world; if (w && w !== millIn) { millIn = w; const p = (w.parts || []).find((q) => q.kind === 'mill'); millAt = p ? [p.x, p.y, p.hw, p.base] : [0, 0, 0, 0]; } return millAt; }
  function make(card) {
    const { gl } = card; if (!gl.getExtension('EXT_color_buffer_float')) { WW.look.on = false; return null; }
    const T = gl.TEXTURE_2D, F = gl.FRAMEBUFFER, U = new Float32Array(24), at = new Float32Array(HALOS * 4), tint = new Float32Array(HALOS * 3), bytes = { targets: 0, map: 0, stone: 0 }; let P = null, S = null, ubo, none, black, map = null, stone = null, Q = QUALITY.mid, size = '', halos = 0, night = 0, eve = 0, hunt = 0, ahead = null;
    const picture = (unit, w, h, levels, format, near) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(T, t); gl.texStorage2D(T, levels, format, w, h); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const frame = (color, deep) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(F, f); gl.framebufferTexture2D(F, gl.COLOR_ATTACHMENT0, T, color, 0); if (deep) gl.framebufferTexture2D(F, gl.DEPTH_ATTACHMENT, T, deep, 0); return f; };
    const LIGHT = gl.R11F_G11F_B10F;

    /* The pictures it draws into on the way: the scene (four looks a dot), the scene again to read from, the mirror, the haze, and the steps of the bloom. */
    function fit(W, H, quality) {
      const key = W + 'x' + H + quality; if (key === size) return; free(); size = key; Q = QUALITY[quality]; const most = gl.getInternalformatParameter(gl.RENDERBUFFER, LIGHT, gl.SAMPLES), n = Math.min(4, (most && most[0]) || 0), buf = (format, w, h, s) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, format, w, h); return b; };
      S = { W, H, n, color: buf(LIGHT, W, H, n), depth: buf(gl.DEPTH_COMPONENT24, W, H, n), scene: gl.createFramebuffer(), pic: picture(3, W, H, 1, LIGHT), deep: picture(3, W, H, 1, gl.DEPTH_COMPONENT24, true), blur: [] };
      gl.bindFramebuffer(F, S.scene); gl.framebufferRenderbuffer(F, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, S.color); gl.framebufferRenderbuffer(F, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, S.depth); S.whole = frame(S.pic, S.deep);
      let w = Math.max(1, W >> 1), h = Math.max(1, H >> 1); bytes.targets = W * H * 8 * (Math.max(1, n) + 1) + w * h * 4; S.halo = { tex: picture(3, w, h, 1, LIGHT), w, h }; S.halo.fb = frame(S.halo.tex);
      for (let i = 0; i < Q.blur && w > 1 && h > 1; i++) { const q = { tex: picture(3, w, h, 1, LIGHT), w, h }; q.fb = frame(q.tex); S.blur.push(q); bytes.targets += w * h * 4; w >>= 1; h >>= 1; }
      if (Q.glass) { const a = Math.max(8, Math.round(W * Q.glass)), b = Math.max(8, Math.round(H * Q.glass)); S.glass = { w: a, h: b, tex: picture(3, a, b, 5, LIGHT), deep: buf(gl.DEPTH_COMPONENT24, a, b, 0) }; S.glass.fb = frame(S.glass.tex); gl.framebufferRenderbuffer(F, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, S.glass.deep); bytes.targets += a * b * 9.4; }
      gl.bindFramebuffer(F, null); if (!stone || stone.size !== Q.stone) pave();
    }
    function free() { size = ''; if (!S) return; for (const t of [S.pic, S.deep, S.halo.tex, S.glass && S.glass.tex].concat(S.blur.map((q) => q.tex))) if (t) gl.deleteTexture(t); for (const f of [S.scene, S.whole, S.halo.fb, S.glass && S.glass.fb].concat(S.blur.map((q) => q.fb))) if (f) gl.deleteFramebuffer(f); for (const b of [S.color, S.depth, S.glass && S.glass.deep]) if (b) gl.deleteRenderbuffer(b); S = null; }
    /* Paints the paving, in the two steps of js/gfx.js. */
    function pave() {
      if (stone) gl.deleteTexture(stone.tex); const n = Q.stone, rough = picture(3, n, n, 1, gl.RGBA8, true), levels = Math.log2(n) + 1, t = picture(10, n, n, levels, gl.RGBA8), a = frame(rough), b = frame(t); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, n, n); gl.bindVertexArray(none);
      gl.bindFramebuffer(F, a); gl.useProgram(P.stone.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(F, b); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(T, rough); gl.useProgram(P.lean.p); gl.uniform1i(P.lean.u.uLayer, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0 + 10); gl.bindTexture(T, t); gl.generateMipmap(T); gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.REPEAT); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1));
      gl.deleteTexture(rough); gl.deleteFramebuffer(a); gl.deleteFramebuffer(b); gl.bindFramebuffer(F, null); stone = { tex: t, size: n }; bytes.stone = n * n * 4 * 4 / 3;
    }

    const own = {
      fit, P: null, get glass() { return S && S.glass; },
      /* The programs, started and not waited for: js/gfx.js may ask for them before build(). */
      early() { ahead = { halo: card.begin(V_FULL, F_HALO), down: card.begin(V_FULL, F_DOWN), up: card.begin(V_FULL, F_UP), last: card.begin(V_FULL, F_LAST), map: card.begin(V_MAP, F_MAP), stone: card.begin(card.full, F_STONE) }; return Object.values(ahead); },
      build(lean) {
        gl.getExtension('EXT_color_buffer_float'); // asked for again: with the picture the browser also loses what it was allowed to do
        if (!ahead) own.early(); const b = ahead; ahead = null; P = { lean }; for (const k in b) P[k] = card.finish(b[k]); S = map = stone = null; size = '';
        ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, U.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, ubo); none = gl.createVertexArray(); black = picture(8, 1, 1, 1, gl.RGBA8, true);
        const near = (p, u, n) => { if (p.u[u]) gl.uniform1i(p.u[u], n); }; gl.useProgram(P.halo.p); near(P.halo, 'uDepth', 9); gl.useProgram(P.last.p); near(P.last, 'uBloom', 8); near(P.last, 'uHalo', 10); near(P.last, 'uDepth', 9);
      },
      /* The map of warm light, from the list of lit windows: [.., .., .., how many corners, sum x, sum height, sum y, which way it looks (2)]. */
      warm(glow, w, small) {
        const v = [], quad = (l, k) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...l[i], ...k); }, R = 260;
        for (const g of glow) { const x = g[4] / g[3], h = g[5] / g[3], y = g[6] / g[3], l = Math.hypot(g[7], g[8]); if (!(l > 0) || WW.geo && WW.geo.world && WW.geo.room && WW.geo.room(x, y, h)) continue; quad([[-R, -R], [R, -R], [R, R], [-R, R]].map(([a, b]) => [x + a, y + b, a, b]), [g[7] / l, g[8] / l, 55 + Math.min(130, Math.max(0, h)) * 0.6, 0.20 + 0.06 * Math.min(4, g[3] / 2)]); }
        const N = w.streets && w.streets.nodes; for (const e of (N && w.streets.edges) || []) { if (!paved(e)) continue; const a = N[e.a], b = N[e.b], L = Math.hypot(b.x - a.x, b.y - a.y), c = (b.x - a.x) / L, d = (b.y - a.y) / L, o = e.w / 2 + 12, z = 20; quad([[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]].map(([p, u, k]) => [p.x + c * z * u - d * o * k, p.y + d * z * u + c * o * k, u, k]), [0, 0, 1, -1]); }
        if (map) gl.deleteTexture(map); const X = small ? 1024 : 2048, Y = Math.round((X * w.H) / w.W); map = picture(9, X, Y, 1, gl.RG8); bytes.map = X * Y * 2; const fb = frame(map), vao = gl.createVertexArray(), b = gl.createBuffer(), d = new Float32Array(v); gl.viewport(0, 0, X, Y); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); } gl.useProgram(P.map.p); gl.uniform2f(P.map.u.uBox, w.W, w.H); if (d.length) gl.drawArrays(gl.TRIANGLES, 0, d.length / 8);
        gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(F, null); gl.deleteFramebuffer(fb); gl.deleteVertexArray(vao); gl.deleteBuffer(b);
      },
      /* Before anything of a picture is drawn. L from js/mood.js. Says whether the mirror is wanted. js/hunt_look.js takes the colour out of a picture and darkens it, made for brighter nights: `hunt`, known by the lost colour, gives that light back in end(), so that he sees no worse for hunting. */
      start(G, L, W, H, time) {
        fit(W, H, G.quality); night = L.look || 0; eve = (L.eve || 0) * (1 - night); const mill = millOf(); hunt = Math.min(1, Math.max(0, (L.dull[0] - 0.6) / 0.35)); const glow = L.glow[0] * burns(L.glow[0]), sky = Math.min(1, (L.sky[0] + L.sky[2]) * 5), wet = L.wet || 0, on = !!(S.glass && night > 0.02 && wet > 0.02 && G.eye[0] > 5200 && G.eye[1] < 2600);
        U.set([HIGH, 0, on ? 1 : 0, night, 1 / W, 1 / H, (2 * G.tan) / H, time, 0.0105 + 0.0055 * (L.rain || 0), 0.62, 5.2, 1.35 * glow, 0.052 * sky, 0.038 * sky, 0.036 * sky, eve, G.right[0], G.right[2], G.fwd[0], G.fwd[2], ...mill]); own.tell();
        // the lamps with haze round them: the nearest that can be seen
        const E = G.eye, l = [], add = (x, y, z, R, c, k) => { const dx = x - E[0], dz = z - E[2], d = Math.hypot(dx, dz); if (d < 4200 && dx * G.fwd[0] + dz * G.fwd[2] > -260) l.push([d, x, y, z, R, c, k * Math.min(1, (4200 - d) / 900)]); }; if (night + eve > 0.02 && glow > 0.05) for (const q of (WW.world && WW.world.lamps) || []) add(q.x, q.z, q.y, 9, [1, 0.485, 0.195], 4.6 * glow); for (const q of L.lamps || []) if (q.cos > -0.9) add(q.x, q.y, q.z, 5, [1, 0.52, 0.22], 1.5);
        l.sort((a, b) => a[0] - b[0]); halos = Math.min(HALOS, l.length); for (let i = 0; i < halos; i++) { const q = l[i]; at.set([q[1], q[2], q[3], q[4]], i * 4); for (let j = 0; j < 3; j++) tint[i * 3 + j] = q[5][j] * q[6]; } return on;
      },
      tell() { gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U); gl.bindBuffer(gl.UNIFORM_BUFFER, card.frame()); }, // js/gfx.js counts on its own buffer being at hand
      /* The pictures of the look, where the programs expect them. While the mirror is drawn there is nothing in it. */
      bind(mirror) { U[1] = mirror ? 1 : 0; own.tell(); for (const [u, t] of [[8, !mirror && S.glass ? S.glass.tex : black], [9, map], [10, stone.tex]]) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(T, t); } },
      /* The same view as seen in the street: the world upside down, cut off a hair above the ground, so that the paving does not lie before it. */
      reflect(G, fov, m, look, persp) {
        const V = look(G.eye, [0, 1, 2].map((i) => G.eye[i] + G.fwd[i]), [0, 1, 0]), R = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * HIGH, 0, 1], A = m(V, R), p = persp(fov, G.asp, 4, 16000), n = [A[4], A[5], A[6]], h = HIGH + 1.2, w = 2 * HIGH - G.eye[1] - h, s = Math.sign, q = [(s(n[0]) + p[8]) / p[0], (s(n[1]) + p[9]) / p[5], -1, (1 + p[10]) / p[14]], k = 2 / (n[0] * q[0] + n[1] * q[1] + n[2] * q[2] + w * q[3]);
        p[2] = n[0] * k; p[6] = n[1] * k; p[10] = n[2] * k + 1; p[14] = w * k; return m(p, A);
      },
      into(glass) { const s = glass ? S.glass : S; gl.bindFramebuffer(F, glass ? s.fb : s.scene); gl.viewport(0, 0, glass ? s.w : s.W, glass ? s.h : s.H); gl.clear(gl.DEPTH_BUFFER_BIT); },
      glassDone() { gl.activeTexture(gl.TEXTURE0 + 8); gl.bindTexture(T, S.glass.tex); gl.generateMipmap(T); },
      get Q() { return Q; },
      /* After everything is drawn: one look a dot, the haze, the bloom, and out to the screen. */
      end(G) {
        const full = (p, fb, w, h) => { gl.bindFramebuffer(F, fb); gl.viewport(0, 0, w, h); gl.useProgram(p.p); }, go = () => gl.drawArrays(gl.TRIANGLES, 0, 3), pic = (u, t) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(T, t); };
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.scene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.whole); gl.blitFramebuffer(0, 0, S.W, S.H, 0, 0, S.W, S.H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); if (S.n) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.scene); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(none); pic(9, S.deep);
        const by = eve / (eve + night || 1), mixed = (a, b) => a + (b - a) * by; /* by: 1 by day, 0 by night */ if (night > 0 || eve > 0) {
          full(P.halo, S.halo.fb, S.halo.w, S.halo.h); const u = P.halo.u, a = G.tan * G.asp, t = G.tan; gl.uniform3f(u.uF, G.fwd[0], G.fwd[1], G.fwd[2]); gl.uniform3f(u.uR, G.right[0] * a, G.right[1] * a, G.right[2] * a); gl.uniform3f(u.uU, G.up[0] * t, G.up[1] * t, G.up[2] * t); gl.uniform1i(u.uN, halos); if (halos) { gl.uniform4fv(u.uAt, at); gl.uniform3fv(u.uTint, tint); } go();
          const l = S.blur; for (let i = 0; i < l.length; i++) { full(P.down, l[i].fb, l[i].w, l[i].h); pic(3, i ? l[i - 1].tex : S.pic); gl.uniform3f(P.down.u.uStep, 0.5 / l[i].w, 0.5 / l[i].h, i ? 0 : 0.75); go(); }
          gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = l.length - 1; i > 0; i--) { full(P.up, l[i - 1].fb, l[i - 1].w, l[i - 1].h); pic(3, l[i].tex); gl.uniform3f(P.up.u.uStep, 1 / l[i].w, 1 / l[i].h, 0); go(); } gl.disable(gl.BLEND);
        }
        full(P.last, null, S.W, S.H); pic(3, S.pic); pic(8, S.blur[0].tex); pic(10, S.halo.tex); gl.uniform4f(P.last.u.uMix, mixed(0.055, 0.040), 0.0032, mixed(1.12, 0.86) * (1 + 1.5 * hunt), mixed(0.42, 0.26) * (1 - 0.5 * hunt)); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(true); go(); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE);
      },
      get bytes() { return bytes; },
    };
    return own;
  }

  /* By day one sees the flame of a lamp, but it lights no wall and no air. From the glow of dusk on it does what it always did. */
  const burns = (glow) => { const t = Math.min(1, Math.max(0, (glow - 0.42) / 0.26)); return t * t * (3 - 2 * t); };
  WW.look = { on: true, make, burns, BARE, QUALITY, moods: MOODS, rain: RAIN, damp: DAMP, lamp: [1, 0.485, 0.195], units: { uReflect: 8, uGlowMap: 9, uStone: 10 }, glsl: { BLOCK, GLOW, LAMP, WETLAMPS, AIR, NIGHT, GROUND, F_SPR, F_FAN } };
})(typeof window === 'undefined' ? globalThis : window);
