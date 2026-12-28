/* The page: camera, input, time, quality step and the passes. Knows the street and the hero, who is the wolf
 * (LOOK.wolf) or the man (LOOK.man), only through the contract in LOOK.md. */
(function (root) {
  const LOOK = root.LOOK, { M, v: V } = LOOK.gl, L = LOOK.light;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /* pixels: most that are drawn. lamps: lights per frame. shells: fur layers. rain: drops. */
  const QUALITY = {
    low: { name: 'low', pixels: 0.62e6, samples: 0, shadow: 1024, softShadow: 0, mirror: 0.33, lamps: 8, shells: 10, rain: 6000, bloom: 4, ms: 33.4 },
    mid: { name: 'mid', pixels: 1.3e6, samples: 4, shadow: 1536, softShadow: 1, mirror: 0.45, lamps: 12, shells: 20, rain: 14000, bloom: 5, ms: 16.7 },
    high: { name: 'high', pixels: 2.1e6, samples: 4, shadow: 2048, softShadow: 1, mirror: 0.5, lamps: 16, shells: 28, rain: 26000, bloom: 6, ms: 16.7 },
  };
  const WET = 1.0, RAIN = 1.0;
  const VFOV = 46, HFOV_MIN = 46, VFOV_MAX = 74; // the lens: LOOK.md, "Camera"
  const SHIFT = 0.2, SHIFT_TALL = 0.1; // how far below the middle the horizon lies: less on an upright screen, or half of it is sky

  // ---- Passes -------------------------------------------------------------
  const FOG_FS = () => `${L.FRAME} ${L.NOISE} ${L.SKY}
    uniform sampler2D uColor, uDepth; in vec2 vUV; out vec4 o;
    /* The farther rain, as sheets standing round the eye at set distances: a hair of a line to a column. uv is
     * the way the eye looks, round and up, so the rain stays in the world when the eye turns. */
    float sheet(vec2 uv, float far, float column) {
      vec2 p = vec2(uv.x + uv.y * .115, uv.y) * far;
      float px = far * uRes.w * .85, col = floor(p.x / column), k = hash12(vec2(col, far));
      float across = 1. - smoothstep(0., px, abs(p.x - (col + .2 + .6 * hash12(vec2(col, far + 3.))) * column));
      float y = p.y / (1.6 + k) + uCam.w * 9.5 / (1.6 + k) + hash12(vec2(col, far + 7.));
      float along = fract(y) / (.2 + .2 * k);
      return across * step(along, 1.) * sin(3.14159 * min(along, 1.)) * (.35 + .65 * hash12(vec2(col, floor(y))));
    }
    /* Metres along the eye's axis of what the depth picture holds (near .1, far 300, as the lens has them). */
    float deep(vec2 uv) { return 60. / (300.1 - (texture(uDepth, uv).r * 2. - 1.) * 299.9); }
    /* How much light is left where things meet: a point is shut in if, on both sides of it, something stands
     * nearer than it. One over the depth runs straight across a flat thing, so floors and walls stay clean. */
    float shut(float here, vec2 px) {
      float sum = 0.;
      float reach = clamp(.16 / (here * uRes.w * .85), 3., 60.); // about 16 cm round the point, in pixels
      for (int i = 0; i < 8; i++) {
        float a = (float(i) + .5) * .3927, r = reach * (i % 2 == 0 ? 1. : .45);
        vec2 o = vec2(cos(a), sin(a)) * r * px;
        float under = (.5 / deep(vUV + o) + .5 / deep(vUV - o) - 1. / here) * here * here;
        sum += smoothstep(.006, .09, under) * (1. - smoothstep(.35, .8, under));
      }
      return 1. - .55 * min(sum / 4., 1.);
    }
    void main() {
      vec3 c = texture(uColor, vUV).rgb; float z = texture(uDepth, vUV).r;
      vec4 q = uInvViewProj * vec4(vec3(vUV, z) * 2. - 1., 1.); vec3 P = q.xyz / q.w, ray = P - uCam.xyz; float D = length(ray); vec3 d = ray / max(D, 1e-4);
      // a lens: the far air a little soft, and the very edge of the glass
      vec2 px = uRes.zw;
      float soft = max(smoothstep(16., 55., D) * .85, smoothstep(.34, .62, length((vUV - .5) * vec2(1., .85))));
      if (soft > 0. && z < .99999) c = mix(c, .25 * (texture(uColor, vUV + px * vec2(1.2, .5)).rgb + texture(uColor, vUV + px * vec2(-.5, 1.2)).rgb
                                                  + texture(uColor, vUV + px * vec2(-1.2, -.5)).rgb + texture(uColor, vUV + px * vec2(.5, -1.2)).rgb), soft);
      if (z < .99999 && uMoonCol.w > .5) c *= mix(shut(deep(vUV), px), 1., smoothstep(.45, 1.4, max(c.r, c.g))); // flames and panes keep their light
      if (z < .99999) c = haze(c, P); else D = 90.;
      // light scattered in the wet air around each lamp: the integral of 1/r^2 along the ray
      vec3 air = vec3(0.);
      for (int i = 0; i < int(uWet.z); i++) {
        vec3 to = uLampPos[i].xyz - uCam.xyz; float t = dot(to, d), h = sqrt(max(dot(to, to) - t * t, .02)), R = uLampPos[i].w;
        float s = (atan((D - t) / h) + atan(t / h)) / h, w = clamp(1. - h / R, 0., 1.);
        air += uLampCol[i].rgb * (s * w * w * w * uLampCol[i].w * .0019);
      }
      c += air;
      vec2 round_ = vec2(atan(d.x, -d.z), d.y / max(length(d.xz), .2));
      float wet = 0.;
      if (D > 8.) wet += sheet(round_, 8., .10);
      if (D > 14.) wet += sheet(round_, 14., .12) * .8;
      if (D > 24.) wet += sheet(round_, 24., .17) * .6;
      c += (uHorizon.rgb * .55 + uMist.rgb * .2 + air * 1.6) * wet * .50 * uWet.y;
      o = vec4(c, 1.);
    }`;
  const DOWN_FS = `uniform sampler2D uPic; uniform vec2 uTexel; uniform float uCut; in vec2 vUV; out vec4 o;
    void main() {
      vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uPic, vUV + k * uTexel).rgb; } c *= .25;
      if (uCut > 0.) { float l = max(c.r, max(c.g, c.b)); c *= clamp((l - uCut) / max(l, 1e-4), 0., 1.) * min(1., 8. / max(l, 1e-4)); }
      o = vec4(c, 1.);
    }`;
  const UP_FS = `uniform sampler2D uPic; uniform vec2 uTexel; in vec2 vUV; out vec4 o;
    void main() {
      vec3 c = texture(uPic, vUV).rgb * 4.;
      for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uPic, vUV + k * uTexel).rgb + texture(uPic, vUV + vec2(k.x * (i < 2 ? 1.4 : 0.), k.y * (i < 2 ? 0. : 1.4)) * uTexel).rgb * 2.; }
      o = vec4(c / 16., 1.);
    }`;
  const FINAL_FS = `uniform sampler2D uPic, uBloom; uniform float uTime, uExposure, uSmooth; in vec2 vUV; out vec4 o;
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    vec3 tone(vec3 x) { return pow(aces(x * uExposure), vec3(1. / 2.2)); }
    float luma(vec3 x) { return dot(x, vec3(.2126, .7152, .0722)); }
    float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      vec3 glow = texture(uBloom, vUV).rgb * .1;
      vec3 c = tone(texture(uPic, vUV).rgb + glow);
      // no multisampling on the low step: smooth the stair steps here, along the edge (FXAA, the short form)
      if (uSmooth > 0.) {
        vec2 t = 1. / vec2(textureSize(uPic, 0));
        float nw = luma(tone(texture(uPic, vUV + vec2(-.5, -.5) * t).rgb + glow)), ne = luma(tone(texture(uPic, vUV + vec2(.5, -.5) * t).rgb + glow));
        float sw = luma(tone(texture(uPic, vUV + vec2(-.5, .5) * t).rgb + glow)), se = luma(tone(texture(uPic, vUV + vec2(.5, .5) * t).rgb + glow));
        float mid = luma(c), lo = min(mid, min(min(nw, ne), min(sw, se))), hi = max(mid, max(max(nw, ne), max(sw, se)));
        if (hi - lo > max(.03, hi * .12)) {
          vec2 dir = vec2((sw + se) - (nw + ne), (nw + sw) - (ne + se));
          dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((nw + ne + sw + se) * .03, .008)), -6., 6.) * t;
          vec3 near_ = .5 * (tone(texture(uPic, vUV - dir / 6.).rgb + glow) + tone(texture(uPic, vUV + dir / 6.).rgb + glow));
          vec3 wide = .5 * near_ + .25 * (tone(texture(uPic, vUV - dir * .5).rgb + glow) + tone(texture(uPic, vUV + dir * .5).rgb + glow));
          float l = luma(wide); c = (l < lo || l > hi) ? near_ : wide;
        }
      }
      float l = dot(c, vec3(.2126, .7152, .0722));
      c += mix(vec3(.004, -.001, .004), vec3(-.004, .001, .012), smoothstep(.06, .40, l)) * (1. - smoothstep(.55, .9, l)); // blacks a touch warm, middle tones cold
      vec2 e = vUV - .5; c *= 1. - .42 * smoothstep(.20, .62, dot(e, e) * 1.25);
      float g = h(gl_FragCoord.xy + fract(uTime * 7.3) * 517.) + h(gl_FragCoord.xy * 1.7 + fract(uTime * 3.1) * 233.) - 1.;
      o = vec4(c + g * (.022 - .012 * l), 1.);
    }`;

  /* The opening view, set to match the night picture of the cobbled lane: the eye low, beside and a little
   * behind him. One set for a wide screen, one for an upright one. */
  const HERO = {
    wide: { wolf: { x: -0.45, z: 0.4, heading: 0.95 }, cam: { yaw: -0.14, pitch: 0, dist: 2.144, side: 0.617, lift: -0.13 } },
    tall: { wolf: { x: -0.13, z: 0.35, heading: 1.35 }, cam: { yaw: -0.08, pitch: 0.06, dist: 2.35, side: 0, lift: -0.06 } },
  };
  /* The man when the page opens with him (#man) or changes to him: the same spot, turned to the lamps, seen from in
   * front of him and whole, down to his boots. */
  const OPEN_MAN = {
    wide: { at: { x: -0.45, z: 0.4, heading: 2.62 }, cam: { yaw: -0.14, pitch: 0.01, dist: 3.4, side: 0.60, lift: -0.17 } },
    tall: { at: { x: -0.13, z: 0.35, heading: 2.62 }, cam: { yaw: -0.08, pitch: 0.03, dist: 2.35, side: 0, lift: 0.02 } },
  };
  /* What differs between the two for the eye. follow: its place behind him while he is driven. walk, flat: his walk
   * and his fastest in m/s; from one to the other the eye goes back and up and the lens widens, `much` of RUN.
   * near: how close it may come. room: what he needs round him when he appears. */
  const KIND = {
    wolf: { follow: { pitch: 0.05, dist: 3.4, side: 0.8, lift: 0.12 }, walk: 4.1, flat: 11.5, much: 1, near: 1.9, room: 0.6 },
    man: { follow: { pitch: 0.05, dist: 2.9, side: 0.6, lift: 0.14 }, walk: 1.9, flat: 4.7, much: 0.3, near: 1.1, room: 0.35 },
  };
  const RUN = { dist: 1.3, lift: 0.2, pitch: 0.03, fov: 11 };

  function start(canvas) {
    const params = new URLSearchParams(location.search);
    const forced = QUALITY[params.get('q')] ? params.get('q') : null;
    const coarse = matchMedia('(pointer: coarse)').matches;
    let q = QUALITY[forced || (coarse ? 'low' : 'high')];
    let G = null, lost = false, targets = null, progs = null, sizeKey = '', paused = false, time = 0, last = 0, slow = 0, frames = 0, spent = 0, pull = 1;
    const street = LOOK.street, heroes = { wolf: LOOK.wolf, man: LOOK.man };
    let who = (location.hash === '#man' && heroes.man) || !heroes.wolf ? 'man' : 'wolf', hero = heroes[who], kind = KIND[who];
    const runOf = (speed) => kind.much * clamp((speed - kind.walk * 0.8) / (kind.flat - kind.walk * 0.8), 0, 1);
    const cam = { yaw: 0, pitch: 0, dist: 3, side: 0, lift: 0, eye: [0, 1.1, 4], at: [0, 1, 0], off: [0, 0, 0], follow: false };
    let mode = 'same';
    let running = 0, hands = 0, held = null; // how much he runs; seconds the viewer's own turn is left alone; the course of a turn back
    const ask = { upright: false, run: false }; // what the buttons have set
    let comparing = false, composedTall = false; // the owner's picture laid beside the live view; the shape last composed for
    const refEl = document.getElementById('ref'), spaceEl = document.getElementById('space');
    const fail = (e) => { const el = document.getElementById('error'); if (el) { el.textContent = String(e.message || e); el.hidden = false; } throw e; };

    // ---- Everything that lives on the card --------------------------------
    let built = {}; // which of the two is on the card: the other is put there when he is first asked for
    function bring(name) { if (!built[name]) { heroes[name].init({ G, gl: G.gl }); built[name] = true; } }
    function build() {
      const ctx = { G, gl: G.gl };
      L.init(G);
      progs = {
        fog: G.program('fog', G.FULL_VS, FOG_FS()), down: G.program('down', G.FULL_VS, DOWN_FS), up: G.program('up', G.FULL_VS, UP_FS), final: G.program('final', G.FULL_VS, FINAL_FS),
      };
      street.init(ctx); built = {}; bring(who);
      targets = null; sizeKey = '';
    }
    function sizes() {
      const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1, dpr = Math.min(root.devicePixelRatio || 1, 2);
      const k = Math.min(1, Math.sqrt(q.pixels / (cw * dpr * ch * dpr)));
      const w = Math.max(2, Math.round(cw * dpr * k)), h = Math.max(2, Math.round(ch * dpr * k)), key = w + 'x' + h + q.name;
      if (key === sizeKey) return;
      sizeKey = key; canvas.width = w; canvas.height = h;
      if (targets) for (const t of [targets.shadow, targets.mirror, targets.draw, targets.scene, targets.fog, ...targets.bloom, ...targets.back]) t && t.free();
      const mw = Math.max(2, Math.round(w * q.mirror)), mh = Math.max(2, Math.round(h * q.mirror));
      const bloom = [], back = [];
      for (let i = 0, bw = w >> 1, bh = h >> 1; i < q.bloom && bw > 3 && bh > 3; i++, bw >>= 1, bh >>= 1) { bloom.push(G.target(bw, bh, { color: 'hdr' })); back.push(G.target(bw, bh, { color: 'hdr' })); }
      targets = {
        shadow: G.target(q.shadow, q.shadow, { depth: 'shadow' }),
        mirror: G.target(mw, mh, { color: 'hdr', depth: 'buffer', mips: true }),
        draw: q.samples ? G.target(w, h, { color: 'hdr', depth: 'buffer', samples: q.samples }) : null,
        scene: G.target(w, h, { color: 'hdr', depth: 'texture' }),
        fog: G.target(w, h, { color: 'hdr' }),
        bloom, back,
      };
    }

    // ---- Camera -------------------------------------------------------------
    function lens(aspect) {
      const need = 2 * Math.atan(Math.tan((HFOV_MIN * Math.PI) / 360) / aspect);
      return Math.min((VFOV_MAX * Math.PI) / 180, Math.max((VFOV * Math.PI) / 180, need));
    }
    /* While he is driven the eye comes round behind the way he goes: not against the viewer's own hand, not while
     * he only steps aside, and faster at a run. */
    function swing(dt, course) {
      hands = Math.max(0, hands - dt);
      if (hands > 0 || !course || Math.hypot(course[0], course[1]) < 0.05 || hero.state.speed < 0.4) return;
      const asked = Math.atan2(course[0], -course[1]);
      // ahead and on the bias it follows him; dead aside it holds; after a turn back it goes all the way round
      const weight = (held !== null ? 1 : Math.max(0, Math.cos(asked - cam.yaw) - 0.05)) * Math.max(0, Math.cos(asked - hero.state.heading));
      const d = wrap(asked - cam.yaw), most = 2.8 * dt;
      cam.yaw = wrap(cam.yaw + clamp(d * (1 - Math.exp(-(1.7 + 1.5 * running) * weight * dt)), -most, most));
    }
    function placeCamera(dt, snap) {
      if (cam.follow && dt > 0) { const k = 1 - Math.exp(-2.5 * dt); for (const n in kind.follow) cam[n] += (kind.follow[n] - cam[n]) * k; }
      const want_ = mode === 'walk' ? runOf(hero.state.speed) : 0;
      running = snap ? want_ : running + (want_ - running) * (1 - Math.exp(-(want_ > running ? 3 : 1.6) * dt));
      const f = hero.focus(), aspect = canvas.width / canvas.height;
      const fw = [Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)], rt = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
      const side = cam.side * clamp((aspect - 0.5) / 1.2, 0, 1) * (1 - 0.7 * running) * (mode === 'walk' ? pull : 1); // upright phone and at a run: he stays in the middle
      // only the eye's place beside him is smoothed, never his own: however fast he goes, it does not fall behind
      const want = [rt[0] * side, cam.lift + RUN.lift * running, rt[2] * side];
      const e = snap ? 1 : 1 - Math.exp(-10 * dt);
      for (let i = 0; i < 3; i++) { cam.off[i] += (want[i] - cam.off[i]) * e; cam.at[i] = f[i] + cam.off[i]; }
      cam.at[0] = street.eye(cam.at[0], cam.at[2]);
      let dist = (cam.dist + RUN.dist * running) * (aspect < 1 ? 1.12 : 1);
      // pull in if a side wall is in the way: at once, and out again gently. People are not walls: the street fades them.
      let free = 1;
      for (let k = 0.2; k <= 1.0001; k += 0.05) {
        const x = cam.at[0] - fw[0] * Math.cos(cam.pitch) * dist * k, z = cam.at[2] - fw[2] * Math.cos(cam.pitch) * dist * k;
        if (Math.abs(street.eye(x, z) - x) > 0.02) { free = Math.max(0.2, k - 0.05); break; }
      }
      pull = snap || free < pull ? free : pull + (free - pull) * (1 - Math.exp(-3 * dt));
      // brought close by a wall, it rises and looks down, so that he is still seen whole
      const pitch = cam.pitch + RUN.pitch * running + (mode === 'walk' ? (1 - pull) * 0.55 : 0), cp = Math.cos(pitch), sp = Math.sin(pitch);
      dist *= pull;
      cam.eye = [cam.at[0] - fw[0] * cp * dist, Math.max(0.3, cam.at[1] + sp * dist), cam.at[2] - fw[2] * cp * dist];
      cam.eye[0] = street.eye(cam.eye[0], cam.eye[2]);
      const look = [cam.eye[0] + fw[0] * cp, cam.eye[1] - sp, cam.eye[2] + fw[2] * cp];
      const view = M.look(cam.eye, look, [0, 1, 0]), proj = M.persp(2 * Math.atan(Math.tan((lens(aspect) + (RUN.fov * running * Math.PI) / 180) / 2) / (cam.zoom || 1)), aspect, 0.1, 300, aspect < 1 ? SHIFT_TALL : SHIFT);
      return { view, proj, viewProj: M.mul(proj, view) };
    }
    function shadowMatrix(focus) {
      const d = L.PAL.moonDir, half = 14, ahead = [focus[0] + Math.sin(cam.yaw) * 7, 0, focus[2] - Math.cos(cam.yaw) * 7];
      const view = M.look([d[0] * 60, d[1] * 60, d[2] * 60], [0, 0, 0], [0, 1, 0]);
      // snapped to whole texels, or shadow edges crawl as he walks
      const texel = (2 * half) / targets.shadow.w, sx = view[0] * ahead[0] + view[4] * ahead[1] + view[8] * ahead[2], sy = view[1] * ahead[0] + view[5] * ahead[1] + view[9] * ahead[2];
      view[12] -= Math.round(sx / texel) * texel; view[13] -= Math.round(sy / texel) * texel;
      return M.mul(M.ortho(-half, half, -half, half, 10, 140), view);
    }

    // ---- One picture --------------------------------------------------------
    function render(dt) {
      if (lost) return;
      sizes();
      const gl = G.gl, w = canvas.width, h = canvas.height, c = placeCamera(dt, dt === 0);
      const shadowMat = shadowMatrix(hero.focus());
      const lamps = L.pick(street.lamps, cam.at, q.lamps, time);
      const base = { shadowMat, lamps, time, wet: WET, rain: RAIN, shadowSize: targets.shadow.w, softShadow: q.softShadow };
      const frame = { G, gl, quality: q, time, dt, focus: hero.focus(), camera: { eye: cam.eye.slice(), yaw: cam.yaw, pitch: cam.pitch, viewProj: c.viewProj, view: c.view, proj: c.proj } };
      const upload = (viewProj, eye, pass, tw, th) => L.upload(G, Object.assign({ viewProj, invViewProj: M.invert(viewProj), eye, pass, w: tw, h: th }, base));

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
      // 1. the moon's shadow
      G.bind(0, null); G.bind(1, L.black());
      upload(shadowMat, cam.eye, 2, targets.shadow.w, targets.shadow.h);
      targets.shadow.bind(); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      street.draw('shadow', frame); hero.draw('shadow', frame);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      G.bind(0, targets.shadow.depth);
      // 2. the mirror under the street, before the scene because the ground reads it
      const mirrored = M.mul(c.viewProj, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      upload(mirrored, [cam.eye[0], -cam.eye[1], cam.eye[2]], 1, targets.mirror.w, targets.mirror.h);
      targets.mirror.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.frontFace(gl.CW);
      street.draw('mirror', frame); hero.draw('mirror', frame); street.drawSky('mirror', frame);
      gl.frontFace(gl.CCW);
      G.bind(7, targets.mirror.color); gl.generateMipmap(gl.TEXTURE_2D); G.bind(7, null);
      // 3. the scene, in half floats
      G.bind(1, targets.mirror.color);
      upload(c.viewProj, cam.eye, 0, w, h);
      const out = targets.draw || targets.scene;
      out.bind(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      street.draw('scene', frame); hero.draw('scene', frame); street.drawSky('scene', frame);
      if (LOOK.folk && LOOK.folk.fade) LOOK.folk.fade(frame); // over all that is behind them; a stage has no people
      // 4. rain, over the solid things and behind the haze
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      hero.drawAir(frame); // his breath, and the rain breaking on his back
      street.drawRain(frame);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      if (targets.draw) targets.draw.resolve(targets.scene);
      // 5. haze and lamp halos
      targets.fog.bind(); progs.fog.use(); G.bind(3, targets.scene.color); G.bind(4, targets.scene.depth);
      gl.uniform1i(progs.fog.u.uColor, 3); gl.uniform1i(progs.fog.u.uDepth, 4); G.full();
      // 6. bloom: halve down, add back up
      let src = targets.fog;
      progs.down.use(); gl.uniform1i(progs.down.u.uPic, 3);
      targets.bloom.forEach((t, i) => { t.bind(); G.bind(3, src.color); gl.uniform2f(progs.down.u.uTexel, 0.5 / src.w, 0.5 / src.h); gl.uniform1f(progs.down.u.uCut, i ? 0 : 0.75); G.full(); src = t; });
      progs.up.use(); gl.uniform1i(progs.up.u.uPic, 3);
      for (let i = targets.bloom.length - 2; i >= 0; i--) {
        targets.back[i].bind(); gl.disable(gl.BLEND); G.bind(3, src.color); gl.uniform2f(progs.up.u.uTexel, 1 / src.w, 1 / src.h); G.full();
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); G.bind(3, targets.bloom[i].color); gl.uniform2f(progs.up.u.uTexel, 0.5 / targets.bloom[i].w, 0.5 / targets.bloom[i].h); G.full();
        src = targets.back[i];
      }
      gl.disable(gl.BLEND);
      // 7. tone curve, grade, grain
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); progs.final.use(); G.bind(3, targets.fog.color); G.bind(4, src.color);
      gl.uniform1i(progs.final.u.uPic, 3); gl.uniform1i(progs.final.u.uBloom, 4); gl.uniform1f(progs.final.u.uTime, time); gl.uniform1f(progs.final.u.uExposure, 1.12); gl.uniform1f(progs.final.u.uSmooth, q.samples ? 0 : 1); G.full();
    }

    // ---- Input --------------------------------------------------------------
    const keys = new Set(), stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, drag = new Map(), pad = { was: false };
    /* While comparing, the view holds still. */
    function turnCamera(dx, dy) { if (comparing || (!dx && !dy)) return; hands = 1.5; cam.yaw = wrap(cam.yaw + dx * 0.0055); if (held !== null) held = wrap(held + dx * 0.0055); cam.pitch = clamp(cam.pitch + dy * 0.004, -0.12, 0.75); if (dy) cam.follow = false; if (mode === 'same') setMode('look'); }
    const press = (id, on) => { const b = document.getElementById(id); if (b) b.setAttribute('aria-pressed', on); };
    /* The line of help is shown for a few seconds, then leaves the picture alone. */
    let helpTimer = 0;
    function showHelp() {
      const el = document.getElementById('help'); if (!el) return;
      el.classList.remove('gone'); clearTimeout(helpTimer); helpTimer = setTimeout(() => el.classList.add('gone'), 5000);
    }
    /* 'look': he stays, the viewer goes round him. 'walk': the viewer drives him. 'same': the opening view again,
     * which is the owner's picture of the wolf. */
    function setMode(m) {
      if (m === 'same' && who === 'man' && heroes.wolf) { change('wolf', () => setMode('same')); return; }
      mode = m;
      if (m !== 'same') compare(false);
      for (const n of ['look', 'walk', 'same']) press(n, n === m);
      if (document.body.dataset.mode !== m) showHelp();
      document.body.dataset.mode = m;
      cam.follow = m === 'walk';
      if (m !== 'walk') { ask.run = false; press('run', false); keys.clear(); stick.id = null; }
      if (m === 'same') sameView();
    }
    const isTall = () => canvas.clientWidth < canvas.clientHeight;
    function sameView() {
      composedTall = isTall(); running = 0; hands = 0; held = null; pull = 1;
      const h = HERO[composedTall ? 'tall' : 'wide'];
      ask.upright = false; ask.run = false; press('rise', false); press('run', false);
      Object.assign(cam, h.cam);
      hero.place(h.wolf.x, h.wolf.z, h.wolf.heading, true);
      placeCamera(0, true);
    }
    /* How the page opens, and tools begin: the wolf in the owner's view, or the man before the viewer. */
    function opening() {
      if (who === 'wolf') { setMode('same'); return; }
      const h = OPEN_MAN[isTall() ? 'tall' : 'wide'];
      setMode('look'); Object.assign(cam, h.cam); hero.place(h.at.x, h.at.z, h.at.heading); placeCamera(0, true);
    }

    // ---- Man or wolf --------------------------------------------------------
    /* The picture dips to dark, and when it comes back the other is there: as the page opens with him, so that the man
     * shows his face, or, while he is driven, on the same spot and going the same way. */
    const dipEl = document.getElementById('dip'), DIP = 280; // ms, as in index.html
    let dipping = false;
    function change(name, then) {
      if (dipping || !heroes[name]) return;
      if (name === who) { if (then) then(); return; }
      dipping = true; if (dipEl) dipEl.classList.add('dark');
      setTimeout(() => {
        try { take(name); if (then) then(); } catch (e) { paused = true; fail(e); }
        let tries = 0;
        (function light() { // until his pictures are unpacked, but never for ever
          if (hero.ready && !hero.ready() && tries++ < 60) { setTimeout(light, 40); return; }
          dipping = false; if (dipEl) dipEl.classList.remove('dark');
        })();
      }, dipEl ? DIP : 0);
    }
    function take(name) {
      const s = hero.state; who = name; hero = heroes[who]; kind = KIND[who];
      if (!lost) bring(who); // on a lost card, build() puts him there
      const [x, z] = street.collide(s.x, s.z, kind.room);
      hero.place(x, z, s.heading, false);
      ask.upright = false; ask.run = false; press('rise', false); press('run', false);
      frames = 0; spent = 0; slow = 0; told();
      if (mode !== 'walk') { opening(); return; }
      cam.dist = Math.max(cam.dist, kind.near); placeCamera(0, true);
    }
    function told() {
      const b = document.getElementById('who'), other = who === 'man' ? 'wolf' : 'man'; document.body.dataset.who = who;
      if (b) { b.hidden = !heroes[other]; b.textContent = other === 'man' ? 'Man' : 'Wolf'; b.setAttribute('aria-label', 'Show him as a ' + other); }
      canvas.setAttribute('aria-label', 'A lane in the rain at night, with a ' + who);
    }
    /* Compare: two panes of the picture's own shape, each as large as fits whole in its half: side by side on a
     * wide screen, one over the other on an upright one. The canvas is really that size, so the lens is the one
     * the opening view was composed for. */
    function layout() {
      if (!comparing) { canvas.style.cssText = ''; return; }
      const r = spaceEl.getBoundingClientRect(), img = refEl.querySelector('img'), gap = 4;
      const shape = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 16 / 9;
      const over = innerWidth < innerHeight;
      const w = Math.floor(Math.min(over ? r.width : (r.width - gap) / 2, (over ? (r.height - gap) / 2 : r.height) * shape)), h = Math.round(w / shape);
      const left = Math.round(r.left + (r.width - (over ? w : 2 * w + gap)) / 2), top = Math.round(r.top + (r.height - (over ? 2 * h + gap : h)) / 2);
      const put = (el, x, y) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      put(refEl, left, top);
      put(canvas, over ? left : left + w + gap, over ? top + h + gap : top);
    }
    function compare(on) {
      if (on === comparing) return;
      if (on && who === 'man' && heroes.wolf) { change('wolf', () => compare(true)); return; }
      comparing = on; press('compare', on); refEl.hidden = !on; document.body.classList.toggle('compare', on);
      keys.clear(); stick.id = null; drag.clear();
      layout();
      if (on) setMode('same'); else if (mode === 'same') sameView();
    }
    function rise() { if (who !== 'wolf') return; if (mode !== 'walk') setMode('walk'); ask.upright = !ask.upright; press('rise', ask.upright); }
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; // the browser's own
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return; // Space presses a button that has the focus
      if (/^(Arrow|Space|Key[WASD]|Shift)/.test(e.code)) e.preventDefault();
      if ((e.code === 'Space' || e.code === 'KeyR') && !e.repeat) rise();
      if (/^(Arrow|Key[WASD])/.test(e.code) && mode !== 'walk') setMode('walk');
      keys.add(e.code);
    });
    addEventListener('keyup', (e) => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); stick.id = null; drag.clear(); });
    canvas.addEventListener('pointerdown', (e) => {
      if (comparing) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* a pointer that is already gone */ }
      if (mode === 'walk' && e.pointerType !== 'mouse' && e.clientX < canvas.clientWidth * 0.45 && stick.id === null) Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 });
      else drag.set(e.pointerId, [e.clientX, e.clientY]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === stick.id) { stick.x = (e.clientX - stick.x0) / 60; stick.y = (e.clientY - stick.y0) / 60; return; }
      const p = drag.get(e.pointerId); if (!p) return;
      if (drag.size === 2) { // two fingers: nearer and farther
        const [a, b] = [...drag.values()], before = Math.hypot(a[0] - b[0], a[1] - b[1]); p[0] = e.clientX; p[1] = e.clientY;
        zoom(before / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))); return;
      }
      turnCamera(e.clientX - p[0], e.clientY - p[1]); p[0] = e.clientX; p[1] = e.clientY;
    });
    const up = (e) => { if (e.pointerId === stick.id) stick.id = null; drag.delete(e.pointerId); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up);
    function zoom(k) { if (comparing) return; cam.follow = false; cam.dist = clamp(cam.dist * k, kind.near, 7); if (mode === 'same') setMode('look'); }
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    /* A page inside another page may be refused the gamepads: then there are none. */
    let noPads = !navigator.getGamepads;
    function gamepad() {
      if (noPads) return null;
      try { return [...navigator.getGamepads()].find(Boolean) || null; } catch (e) { noPads = true; return null; }
    }
    /* What he is told: a direction on the ground (world axes, length 0..1), run, upright, where the camera looks. */
    function input(dt) {
      let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      let run = keys.has('ShiftLeft') || keys.has('ShiftRight') || ask.run;
      if (stick.id !== null) { x += stick.x; y -= stick.y; if (Math.hypot(stick.x, stick.y) > 1.35) run = true; }
      const gp = gamepad();
      if (gp) {
        const dz = (v) => (Math.abs(v) > 0.16 ? v : 0);
        x += dz(gp.axes[0] || 0); y -= dz(gp.axes[1] || 0);
        turnCamera(dz(gp.axes[2] || 0) * dt * 450, dz(gp.axes[3] || 0) * dt * 300);
        const b = !!(gp.buttons[3] && gp.buttons[3].pressed) || !!(gp.buttons[0] && gp.buttons[0].pressed); if (b && !pad.was) rise(); pad.was = b;
        if ((gp.buttons[7] && gp.buttons[7].pressed) || (gp.buttons[5] && gp.buttons[5].pressed)) run = true;
      }
      if (mode !== 'walk' && (Math.hypot(x, y) > 0.2)) setMode('walk');
      const len = Math.hypot(x, y), amount = Math.min(1, len);
      // turning back (S) keeps its course while the eye comes round behind him, or he would circle with it
      if (!(len > 0.05 && y < -0.6 * len)) held = null; else if (held === null) held = cam.yaw;
      const by = held === null ? cam.yaw : held, s = Math.sin(by), c = Math.cos(by);
      const move = len > 0.05 ? [((s * y + c * x) / len) * amount, ((-c * y + s * x) / len) * amount] : [0, 0];
      // the eye follows the course along the walls, not his side-steps round people, or it would drift with them
      const course = soften(move), w = hero.state;
      return { move: street.around(w.x, w.z, course, 1.4 + w.speed * 0.4), course, run, upright: ask.upright, camYaw: cam.yaw };
    }
    /* No wall is met hard. Toward an end of the lane he slows from far enough off to stop there; along a side
     * wall only the part of his way that goes into it is taken from him. */
    function soften([x, z]) {
      const w = hero.state, speed = Math.max(w.speed, 1);
      const ease = (room) => Math.min(1, Math.sqrt(12 * Math.max(0, room)) / speed); // the speed he can still stop from
      if (z < 0) z *= ease(w.z - street.farEnd - 0.1);
      if (z > 0) z *= ease(street.nearEnd - w.z - 0.1);
      if (x) {
        const gap = street.wall(x > 0 ? 1e3 : -1e3, w.z + z * speed * 0.25, 0.45)[0] - w.x;
        x *= Math.sign(gap) === Math.sign(x) ? clamp(Math.abs(gap) / 0.9, 0, 1) : 0;
      }
      return [x, z];
    }
    function step(dt, inp) { time += dt; hero.update(dt, inp, street); street.update(dt, time); if (mode === 'walk') swing(dt, inp.course || inp.move); }

    function loop(now) {
      requestAnimationFrame(loop);
      if (paused || lost || document.hidden) { last = 0; return; }
      const real = last ? now - last : 16.7, dt = Math.min(0.05, real / 1000); last = now;
      try { step(dt, input(dt)); render(dt); } catch (e) { paused = true; fail(e); }
      // too slow for two seconds: one step down, never back up, or it would swing to and fro
      frames++; spent += real;
      if (spent > 2000) {
        slow = spent / frames > q.ms * 1.3 ? slow + 1 : 0; frames = 0; spent = 0;
        if (slow >= 2 && !forced && q.name !== 'low') setQuality(q.name === 'high' ? 'mid' : 'low');
      }
    }
    function setQuality(name) {
      if (!QUALITY[name] || lost) return; q = QUALITY[name]; slow = 0; sizeKey = ''; // modules read frame.quality; nothing is built again
      const b = document.getElementById('quality'); if (b) b.textContent = 'Detail: ' + name;
    }

    try {
      G = LOOK.gl.make(canvas, {
        lost: () => { lost = true; const el = document.getElementById('lost'); if (el) el.hidden = false; },
        restored: () => {
          G.forget(); const el = document.getElementById('lost'); if (el) el.hidden = true;
          try { build(); lost = false; } catch (e) { fail(e); } // if it cannot be built again, say why and draw nothing
        },
      });
      build();
    } catch (e) { fail(e); }

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', (e) => { fn(el); e.currentTarget.blur(); }); };
    for (const m of ['look', 'walk', 'same']) bind(m, () => setMode(m));
    bind('rise', rise);
    bind('who', () => change(who === 'man' ? 'wolf' : 'man'));
    addEventListener('hashchange', () => { if (location.hash === '#man') change('man'); });
    bind('run', () => { if (mode !== 'walk') setMode('walk'); ask.run = !ask.run; press('run', ask.run); });
    bind('quality', () => setQuality({ low: 'mid', mid: 'high', high: 'low' }[q.name]));
    const qb = document.getElementById('quality'); if (qb) qb.textContent = 'Detail: ' + q.name;
    bind('compare', () => compare(!comparing));
    refEl.addEventListener('click', () => compare(false));
    refEl.querySelector('img').addEventListener('load', layout);
    const noPicture = () => { document.getElementById('compare').hidden = true; compare(false); }, refImg = refEl.querySelector('img'); // the picture is not in the repository
    refImg.addEventListener('error', noPicture); if (refImg.complete && !refImg.naturalWidth) noPicture();

    told(); opening();
    // turned to the other shape of screen while still on the opening view: compose it again
    addEventListener('resize', () => { layout(); if (isTall() !== composedTall && mode === 'same') sameView(); });
    render(0);
    requestAnimationFrame(loop);

    /* For tools/shot.js: still time, a set camera, and measures. */
    LOOK.app = {
      pause() { paused = true; },
      play() { paused = false; },
      set(o) { cam.follow = false; for (const k of ['yaw', 'pitch', 'dist', 'side', 'lift', 'zoom']) if (o[k] !== undefined) cam[k] = o[k]; if (o.upright !== undefined) ask.upright = !!o.upright; },
      mode: setMode,
      state() { return { mode, who, x: hero.state.x, z: hero.state.z, heading: hero.state.heading, upright: hero.state.upright, speed: hero.state.speed, yaw: cam.yaw, dist: cam.dist, eye: cam.eye.slice(), pull, running }; },
      quality: setQuality,
      /* Man or wolf at once, without the dip. */
      be(name) { if (heroes[name] && name !== who) take(name); },
      /* Start again from the beginning, then `seconds` of play with this input, in steps of 1/60. */
      reset() { time = 0; opening(); },
      advance(seconds, inp) {
        for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60, Object.assign({ move: [0, 0], run: false, upright: ask.upright, camYaw: cam.yaw }, inp));
      },
      draw() { render(0); },
      /* Milliseconds per picture, card and processor together: n pictures, then one pixel read back to wait for the card. */
      bench(n) {
        const gl = G.gl, px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        render(0); wait(); const t = performance.now();
        for (let i = 0; i < n; i++) { time += 1 / 60; render(1 / 60); }
        wait(); return (performance.now() - t) / n;
      },
      /* Brightness of the picture on screen (0..255): percentiles 1, 10, 50, 90, 99. */
      levels() {
        const gl = G.gl, w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4);
        render(0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const hist = new Uint32Array(256);
        for (let i = 0; i < px.length; i += 4) hist[Math.round(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2])]++;
        return [0.01, 0.1, 0.5, 0.9, 0.99].map((p) => { let n = 0, v = 0; while (v < 255 && (n += hist[v]) < p * w * h) v++; return v; });
      },
      info() { const gl = G.gl, d = gl.getExtension('WEBGL_debug_renderer_info'); return { card: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown', width: canvas.width, height: canvas.height, quality: q.name, error: gl.getError(), eye: cam.eye.map((v) => +v.toFixed(2)) }; },
    };
  }

  LOOK.start = start;
  LOOK.QUALITY = QUALITY;
})(window);
