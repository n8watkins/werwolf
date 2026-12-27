/* Raw WebGL 2. One fixed mesh for the town, round-ended cones and boxes for everything
 * that moves, soft sprites, light fans on the ground, one shadow map and a sky. */
(function (root) {
  const WW = (root.WW = root.WW || {});

  // ---- 4x4 matrices, column-major ------------------------------------------
  const M = {
    persp(fy, asp, n, f) { const s = 1 / Math.tan(fy / 2); return [s / asp, 0, 0, 0, 0, s, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; },
    ortho(l, r, b, t, n, f) { return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]; },
    look(e, a, up) {
      const z = norm([e[0] - a[0], e[1] - a[1], e[2] - a[2]]), x = norm(cross(up, z)), y = cross(z, x);
      return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
    },
    mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---- Shaders ---------------------------------------------------------------
  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
  const V_MESH = `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC;
    void place(out vec3 p, out vec3 n, out vec3 c, out vec4 m) { p = aP; n = aN.xyz / 127.; c = aC.rgb; m = vec4(aC.a * 3.984, aN.w, 0., 0.); }`;
  const V_CAP = `layout(location=0) in vec4 aU; layout(location=4) in vec4 iA; layout(location=5) in vec4 iB; layout(location=6) in vec4 iC; layout(location=7) in vec4 iM;
    void place(out vec3 p, out vec3 n, out vec3 c, out vec4 m) {
      vec3 d = iB.xyz - iA.xyz; float l = length(d); d = l > 1e-3 ? d / l : vec3(0., 1., 0.);
      vec3 x = normalize(cross(abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), d)), z = cross(x, d);
      n = x * aU.x + d * aU.y + z * aU.z; p = mix(iA.xyz, iB.xyz, aU.w) + n * mix(iA.w, iB.w, aU.w);
      c = iC.rgb; m = vec4(iC.a, iM.xyz); }`;
  const V_BOX = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=4) in vec4 iA; layout(location=5) in vec4 iX; layout(location=6) in vec4 iY; layout(location=7) in vec4 iZ; layout(location=8) in vec4 iM;
    void place(out vec3 p, out vec3 n, out vec3 c, out vec4 m) {
      p = iA.xyz + iX.xyz * aP.x + iY.xyz * aP.y + iZ.xyz * aP.z; n = normalize(iX.xyz * aN.x + iY.xyz * aN.y + iZ.xyz * aN.z);
      c = vec3(iX.w, iY.w, iZ.w); m = vec4(iA.w, iM.xyz); }`;
  const V_LIT = `uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec3 vC; out vec4 vM;
    void main() { vec3 p, n, c; vec4 m; place(p, n, c, m); vP = p; vN = n; vC = c; vM = m; gl_Position = uVP * vec4(p, 1.); }`;
  const V_DEPTH = 'uniform mat4 uVP; void main() { vec3 p, n, c; vec4 m; place(p, n, c, m); gl_Position = uVP * vec4(p, 1.); }';
  const F_DEPTH = 'void main() {}';
  // vM: emissive, material (1 ground 2 wall 3 thatch 4 stone 5 window 6 animal 7 leaves 8 trunk), rim light, fade
  const F_LIT = `uniform vec3 uEye, uSun, uSunC, uSky, uGnd, uFog, uRim; uniform float uFogD, uGlow, uShadowOn; uniform mat4 uSM; uniform highp sampler2DShadow uShadow;
    uniform vec4 uLamp[5]; uniform vec4 uLampD[5]; uniform int uLamps; uniform vec4 uCut; uniform float uTime;
    in vec3 vP; in vec3 vN; in vec3 vC; in vec4 vM; out vec4 o;
    float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    float shade(vec3 N) {
      if (uShadowOn < .5) return 1.;
      vec4 q = uSM * vec4(vP + N * 2.2, 1.); vec3 c = q.xyz * .5 + .5;
      if (c.x < .01 || c.y < .01 || c.x > .99 || c.y > .99 || c.z > 1.) return 1.;
      float t = 1. / float(textureSize(uShadow, 0).x), s = 0.;
      s += texture(uShadow, c + vec3(-.7, -.4, 0.) * t); s += texture(uShadow, c + vec3(.6, -.8, 0.) * t); s += texture(uShadow, c + vec3(.4, .7, 0.) * t); s += texture(uShadow, c + vec3(-.8, .7, 0.) * t);
      vec2 e = smoothstep(vec2(.5), vec2(.4), abs(c.xy - .5)); return mix(1., s * .25, e.x * e.y);
    }
    void main() {
      if (vM.w > 0. && vM.w > ign(gl_FragCoord.xy)) discard;
      if (vM.y > 6.5 && vM.y < 8.5 && uCut.w > 0.) { // a tree between you and whoever you are melts away
        vec3 a = uCut.xyz - uEye, q = vP - uEye; float D = length(a), t = dot(q, a / D), r = length(q - a / D * t) / max(t, 1.);
        if (t < D - 20. && max(1. - smoothstep(.16, .30, r), 1. - smoothstep(50., 110., length(q))) * 1.01 > ign(gl_FragCoord.xy)) discard;
      }
      vec3 N = normalize(vN), V = normalize(uEye - vP), c = pow(vC, vec3(2.2)); float mt = vM.y, em = vM.x;
      if (mt > .5 && mt < 1.5) { c *= .74 + .30 * ns(vP.xz * .035) + .24 * ns(vP.xz * .17); c *= .90 + .20 * ns(vP.xz * .8); }
      else if ((mt > 1.5 && mt < 2.5) || (mt > 7.5 && mt < 8.5)) { vec2 w = abs(N.x) > .5 ? vP.zy : vP.xy; c *= .86 + .22 * ns(w * vec2(.06, .11)); c *= mix(.60, 1., smoothstep(0., 50., vP.y)); }
      else if (mt > 2.5 && mt < 3.5) { vec2 w = abs(N.x) > abs(N.z) ? vP.zx : vP.xz; c *= .68 + .55 * ns(w * vec2(.55, .06)); }
      else if (mt > 3.5 && mt < 4.5) { vec2 w = (abs(N.x) > .5 ? vP.zy : abs(N.y) > .5 ? vP.xz : vP.xy) * vec2(.045, .07); w.x += floor(w.y) * .5; vec2 f = abs(fract(w) - .5); c *= (.84 + .26 * h2(floor(w))) * (1. - .28 * smoothstep(.44, .5, max(f.x, f.y))); c *= mix(.65, 1., smoothstep(0., 60., vP.y)); }
      else if (mt > 4.5 && mt < 5.5) em *= uGlow;
      else if (mt > 6.5 && mt < 7.5) c *= .80 + .40 * ns(vec2(vP.x + vP.y, vP.z - vP.y) * .13);
      else if (mt > 8.5 && mt < 9.5) { float a = ns(vP.xz * .02 + uTime * vec2(.18, .05)), b = ns(vP.xz * .06 - uTime * vec2(.10, .22)); N = normalize(vec3((a - .5) * .5, 1., (b - .5) * .5)); float fr = pow(1. - max(dot(N, V), 0.), 3.); c = mix(c, uFog * .8, .25 + .6 * fr); em += .35 * fr; c += uSunC * .5 * pow(max(dot(reflect(-V, N), uSun), 0.), 40.); }
      else if (mt > 9.5) c *= .82 + .3 * ns(vec2(vP.x + vP.z, vP.y) * vec2(.05, .3));
      vec3 L = mix(uGnd, uSky, N.y * .5 + .5) + uSunC * max(dot(N, uSun), 0.) * shade(N);
      for (int i = 0; i < uLamps; i++) {
        vec3 d = uLamp[i].xyz - vP; float r = length(d); d /= max(r, 1.); float k = max(0., 1. - r / uLamp[i].w); k *= k;
        float cone = smoothstep(uLampD[i].w - .10, uLampD[i].w + .06, dot(-d, uLampD[i].xyz)), near = max(0., 1. - r / 120.);
        L += vec3(1., .66, .30) * (max(dot(N, d), 0.) * .8 + .2) * (k * cone * 2.6 + near * near * .9);
      }
      vec3 col = c * L + c * em + uRim * vM.z * pow(1. - max(dot(N, V), 0.), 2.6) * (.10 + .90 * max(N.y, 0.));
      float f = 1. - exp(-pow(length(uEye - vP) * uFogD, 1.5)); col = mix(col, uFog, f);
      o = vec4(pow(col / (1. + col * .32), vec3(1. / 2.2)), 1.);
    }`;
  const V_SKY = 'out vec2 vQ; void main() { vQ = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; gl_Position = vec4(vQ, .99999, 1.); }';
  const F_SKY = `uniform vec3 uF, uR, uU, uFog, uZen, uSun, uDisc; uniform float uStars, uDiscR; in vec2 vQ; out vec4 o;
    float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    void main() { vec3 d = normalize(uF + uR * vQ.x + uU * vQ.y); float h = clamp(d.y, 0., 1.); vec3 c = mix(uFog, uZen, pow(h, .55));
      float a = dot(d, uSun); c += uDisc * (smoothstep(uDiscR, uDiscR + .0006, a) + .22 * pow(max(a, 0.), 60.) + .10 * pow(max(a, 0.), 8.));
      if (uStars > 0.) { vec3 q = d * 120., g = floor(q); float r = h3(g); c += uStars * step(.988, r) * smoothstep(.02, .35, d.y) * smoothstep(.17, .03, length(fract(q) - .5)) * (.25 + .9 * h3(g + 7.)); }
      o = vec4(pow(c / (1. + c * .32), vec3(1. / 2.2)), 1.); }`;
  const V_SPR = `layout(location=0) in vec2 aP; layout(location=4) in vec4 iA; layout(location=5) in vec4 iC; layout(location=6) in vec4 iK;
    uniform mat4 uVP; uniform vec3 uR, uU, uEye; uniform float uFogD; out vec2 vQ; out vec4 vC; out vec4 vK;
    void main() { vQ = aP; vK = iK; vec3 p = iA.xyz + (iK.y < .5 ? uR * aP.x + uU * aP.y : vec3(aP.x, 0., aP.y)) * iA.w; float d = length(uEye - p) * uFogD; vC = vec4(iC.rgb, iC.a * (iK.z > .5 ? 1. : exp(-pow(d, 1.5)))); gl_Position = uVP * vec4(p, 1.); }`;
  const F_SPR = `in vec2 vQ; in vec4 vC; in vec4 vK; out vec4 o;
    void main() { float r = length(vQ), a = 0.; if (vK.x < .5) { a = max(0., 1. - r); a *= a; } else if (vK.x < 1.5) a = smoothstep(vK.w, 0., abs(r - (1. - vK.w))); else a = smoothstep(1., .82, r); if (a < .003) discard; o = vec4(vC.rgb, vC.a * a); }`;
  const V_FAN = 'layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; out vec4 vC; void main() { vC = aC; gl_Position = uVP * vec4(aP, 1.); }';
  const F_FAN = 'in vec4 vC; out vec4 o; void main() { o = vC; }';

  WW.makeGfx = function (canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    let P, chunks = [], source = null, time = 0, capGeo, lowGeo, boxGeo, sprGeo, fanGeo, shadow, skyVao;
    const CAPS = 3200, BOXES = 1600, SPR = 1400, FAN = 2400;
    const full = new Float32Array(CAPS * 16), low = new Float32Array(CAPS * 16), boxes = new Float32Array(BOXES * 20), spr = new Float32Array(SPR * 12), thru = new Float32Array(SPR * 12), fan = new Float32Array(FAN * 7);
    let nc = 0, nl = 0, nb = 0, ns = 0, nt = 0, nf = 0;

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(t); gl.shaderSource(s, HEAD + src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.slice(0, 200));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), name = a.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b; };
    function attrs(list, stride, inst) { let o = 0; for (const [loc, n] of list) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, o * 4); if (inst) gl.vertexAttribDivisor(loc, 1); o += n; } }
    function geometry(verts, vl, vs, cap, il, is) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(verts)); attrs(vl, vs);
      const ib = buf(cap.byteLength, gl.DYNAMIC_DRAW); attrs(il, is, true); gl.bindVertexArray(null);
      return { vao, ib, n: verts.length / vs };
    }

    function build() {
      P = {};
      for (const [k, v] of [['mesh', V_MESH], ['cap', V_CAP], ['box', V_BOX]]) { P[k] = program(v + V_LIT, F_LIT); P[k + 'D'] = program(v + V_DEPTH, F_DEPTH); }
      P.sky = program(V_SKY, F_SKY); P.spr = program(V_SPR, F_SPR); P.fan = program(V_FAN, F_FAN);
      // a sphere pulled apart at the waist
      const ball = (N, R) => { const v = [], at = (i, j) => { const a = (i / N) * Math.PI * 2, e = j <= R ? (j / R - 1) * Math.PI / 2 : ((j - R - 1) / R) * Math.PI / 2; return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), j <= R ? 0 : 1]; };
      for (let j = 0; j < 2 * R + 1; j++) for (let i = 0; i < N; i++) v.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
      return v; }; capGeo = geometry(ball(12, 4), [[0, 4]], 4, full, [[4, 4], [5, 4], [6, 4], [7, 4]], 16); lowGeo = geometry(ball(6, 2), [[0, 4]], 4, low, [[4, 4], [5, 4], [6, 4], [7, 4]], 16);
      const b = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [m, k] of q) { const p = [0, 0, 0]; p[ax] = s / 2; p[(ax + 1) % 3] = m / 2; p[(ax + 2) % 3] = k / 2; b.push(...p, ...n); } }
      boxGeo = geometry(b, [[0, 3], [1, 3]], 6, boxes, [[4, 4], [5, 4], [6, 4], [7, 4], [8, 4]], 20);
      sprGeo = geometry([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], [[0, 2]], 2, spr, [[4, 4], [5, 4], [6, 4]], 12);
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const ib = buf(fan.byteLength, gl.DYNAMIC_DRAW); attrs([[0, 3], [1, 4]], 7); fanGeo = { vao, ib };
      skyVao = gl.createVertexArray(); gl.bindVertexArray(null);
      makeShadow(2048);
      if (source) upload();
    }
    function makeShadow(size) {
      if (shadow) { gl.deleteTexture(shadow.tex); gl.deleteFramebuffer(shadow.fb); }
      const tex = gl.createTexture(), fb = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); shadow = { tex, fb, size };
    }
    function upload() {
      chunks = source.map((q) => {
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, q.data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, false, 24, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 24, 16);
        return { vao, n: q.n, x: q.x, y: q.y, z: q.z, r: q.r };
      }); gl.bindVertexArray(null);
    }

    // ---- What a frame is made of ---------------------------------------------
    const G = {
      gl, M, eye: [0, 0, 0], vp: null, right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], cut: [0, 0, 0, 0], quality: { shadow: 2048 },
      /* The fixed world: [{ data, n, x, y (height), z, r }], each with a ball round it that decides whether it is drawn. */
      setWorld(list) { source = list; upload(); }, low: false, far: 9000,
      setShadow(size) { if (shadow.size !== size) makeShadow(size); },
      clear() { nc = nl = nb = ns = nt = nf = 0; },
      /* A cone with round ends from a (radius ra) to b (radius rb). */
      cap(ax, ay, az, bx, by, bz, ra, rb, c, em, mat, rim, fade) {
        const L = G.low; if ((L ? nl : nc) >= CAPS) return; const o = (L ? nl++ : nc++) * 16, caps = L ? low : full;
        caps[o] = ax; caps[o + 1] = ay; caps[o + 2] = az; caps[o + 3] = ra; caps[o + 4] = bx; caps[o + 5] = by; caps[o + 6] = bz; caps[o + 7] = rb;
        caps[o + 8] = c[0]; caps[o + 9] = c[1]; caps[o + 10] = c[2]; caps[o + 11] = em || 0; caps[o + 12] = mat || 0; caps[o + 13] = rim || 0; caps[o + 14] = fade || 0;
      },
      /* A box: centre, three full-length axes. */
      box(cx, cy, cz, X, Y, Z, c, em, mat, rim, fade) {
        if (nb >= BOXES) return; const o = nb++ * 20;
        boxes.set([cx, cy, cz, em || 0, X[0], X[1], X[2], c[0], Y[0], Y[1], Y[2], c[1], Z[0], Z[1], Z[2], c[2], mat || 0, rim || 0, fade || 0, 0], o);
      },
      /* kind 0 glow, 1 ring, 2 disc. flat: lies on the ground. through: seen through walls. */
      sprite(x, y, z, size, c, a, kind, flat, through, width) {
        const list = through ? thru : spr, n = through ? nt : ns; if (n >= SPR) return; if (through) nt++; else ns++;
        list.set([x, y, z, size, c[0], c[1], c[2], a, kind || 0, flat ? 1 : 0, through ? 1 : 0, width || 0.12], n * 12);
      },
      tri(a, b, c, ca, cb, cc) { if (nf + 3 > FAN) return; for (const [p, q] of [[a, ca], [b, cb], [c, cc]]) fan.set([p[0], p[1], p[2], q[0], q[1], q[2], q[3]], nf++ * 7); },
      project(x, y, z) {
        const m = G.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15], X = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, Y = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
        return { x: (X * 0.5 + 0.5) * G.w, y: (0.5 - Y * 0.5) * G.h, w, on: w > 1 && Math.abs(X) < 1 && Math.abs(Y) < 1 };
      },
      camera(eye, at, fov, w, h) {
        G.eye = eye; G.w = w; G.h = h; const asp = w / h, f = norm([at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]);
        G.fwd = f; G.right = norm(cross(f, [0, 1, 0])); G.up = cross(G.right, f); G.tan = Math.tan(fov / 2); G.asp = asp;
        G.vp = M.mul(M.persp(fov, asp, 4, 14000), M.look(eye, at, [0, 1, 0]));
      },
      draw(L, centre, scale) {
        if (gl.isContextLost()) return;
        const W = canvas.width, H = canvas.height;
        // Shadow map: a box round the player, moved a whole texel at a time so edges hold still
        const R = 760;  time = (performance.now() / 1000) % 1000; const sd = L.sun, view = M.look(sd, [0, 0, 0], Math.abs(sd[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0]), tx = (2 * R) / shadow.size;
        const lx = Math.round((view[0] * centre[0] + view[4] * centre[1] + view[8] * centre[2]) / tx) * tx, ly = Math.round((view[1] * centre[0] + view[5] * centre[1] + view[9] * centre[2]) / tx) * tx, lz = view[2] * centre[0] + view[6] * centre[1] + view[10] * centre[2] + view[14];
        const sm = M.mul(M.ortho(lx - R + view[12], lx + R + view[12], ly - R + view[13], ly + R + view[13], -lz - 1500, -lz + 1500), view);
        fill(capGeo, full, nc * 16); fill(lowGeo, low, nl * 16); fill(boxGeo, boxes, nb * 20); gl.bindBuffer(gl.ARRAY_BUFFER, fanGeo.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fan, 0, nf * 7);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fb); gl.viewport(0, 0, shadow.size, shadow.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
        solids('D', (p) => gl.uniformMatrix4fv(p.u.uVP, false, sm), (q) => Math.hypot(q.x - centre[0], q.z - centre[2]) < q.r + 1050); gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow.tex);
        solids('', (p) => {
          const u = p.u; gl.uniform1f(u.uTime, time); gl.uniformMatrix4fv(u.uVP, false, G.vp); gl.uniformMatrix4fv(u.uSM, false, sm); gl.uniform1i(u.uShadow, 0); gl.uniform1f(u.uShadowOn, 1); gl.uniform4fv(u.uCut, G.cut);
          gl.uniform3fv(u.uEye, G.eye); gl.uniform3fv(u.uSun, sd); gl.uniform3fv(u.uSunC, L.sunC); gl.uniform3fv(u.uSky, L.sky); gl.uniform3fv(u.uGnd, L.gnd); gl.uniform3fv(u.uFog, L.fog); gl.uniform3fv(u.uRim, L.rim); gl.uniform1f(u.uFogD, L.fogD[0]); gl.uniform1f(u.uGlow, L.glow[0]);
          gl.uniform1i(u.uLamps, L.lamps.length); if (L.lamps.length) { gl.uniform4fv(u.uLamp, L.lamps.flatMap((q) => [q.x, q.y, q.z, q.r])); gl.uniform4fv(u.uLampD, L.lamps.flatMap((q) => [q.dx, q.dy, q.dz, q.cos])); }
        }, seen); G.shown = shown;
        // Sky
        const k = P.sky; gl.useProgram(k.p); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); gl.bindVertexArray(skyVao);
        gl.uniform3fv(k.u.uF, G.fwd); gl.uniform3fv(k.u.uR, G.right.map((v) => v * G.tan * G.asp)); gl.uniform3fv(k.u.uU, G.up.map((v) => v * G.tan)); gl.uniform3fv(k.u.uFog, L.fog); gl.uniform3fv(k.u.uZen, L.zen); gl.uniform3fv(k.u.uSun, sd); gl.uniform3fv(k.u.uDisc, L.disc); gl.uniform1f(k.u.uStars, L.stars[0]); gl.uniform1f(k.u.uDiscR, L.discR[0]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // See-through things
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (nf) { gl.useProgram(P.fan.p); gl.uniformMatrix4fv(P.fan.u.uVP, false, G.vp); gl.bindVertexArray(fanGeo.vao); gl.drawArrays(gl.TRIANGLES, 0, nf); }
        sprites(spr, ns, L); gl.disable(gl.DEPTH_TEST); sprites(thru, nt, L); gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true); gl.bindVertexArray(null);
      },
      get counts() { return { caps: nc, low: nl, boxes: nb, sprites: ns + nt, fan: nf, mesh: G.shown || 0 }; },
    };
    function fill(geo, data, n) { gl.bindBuffer(gl.ARRAY_BUFFER, geo.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n); }
    let shown = 0;
    /* Is a chunk's ball inside the picture? */
    function seen(q) { const dx = q.x - G.eye[0], dy = q.y - G.eye[1], dz = q.z - G.eye[2], f = dx * G.fwd[0] + dy * G.fwd[1] + dz * G.fwd[2]; if (f < -q.r || f - q.r > G.far) return false; const u = Math.abs(dx * G.up[0] + dy * G.up[1] + dz * G.up[2]), r = Math.abs(dx * G.right[0] + dy * G.right[1] + dz * G.right[2]), th = G.tan, tw = G.tan * G.asp; return u - f * th < q.r * Math.hypot(1, th) && r - f * tw < q.r * Math.hypot(1, tw); }
    function solids(kind, set, want) {
      let p = P['mesh' + kind]; gl.useProgram(p.p); set(p); if (!kind) shown = 0; for (const q of chunks) if (want(q)) { gl.bindVertexArray(q.vao); gl.drawArrays(gl.TRIANGLES, 0, q.n); if (!kind) shown += q.n / 3; }
      if (nc) { p = P['cap' + kind]; gl.useProgram(p.p); set(p); gl.bindVertexArray(capGeo.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, capGeo.n, nc); }
      if (nl) { p = P['cap' + kind]; gl.useProgram(p.p); set(p); gl.bindVertexArray(lowGeo.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, lowGeo.n, nl); }
      if (nb) { p = P['box' + kind]; gl.useProgram(p.p); set(p); gl.bindVertexArray(boxGeo.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, boxGeo.n, nb); }
    }
    function sprites(data, n, L) {
      if (!n) return; const p = P.spr; gl.useProgram(p.p); fill(sprGeo, data, n * 12);
      gl.uniformMatrix4fv(p.u.uVP, false, G.vp); gl.uniform3fv(p.u.uR, G.right); gl.uniform3fv(p.u.uU, G.up); gl.uniform3fv(p.u.uEye, G.eye); gl.uniform1f(p.u.uFogD, L.fogD[0]);
      gl.bindVertexArray(sprGeo.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (G.onLost) G.onLost(); });
    canvas.addEventListener('webglcontextrestored', () => { shadow = null; build(); });
    build();
    return G;
  };
  WW.vec = { dot, cross, norm };
})(window);
