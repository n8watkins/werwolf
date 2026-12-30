/* The Black Knight with a skin of his own: one figure, sculpted by tools/knight_sculpt.js on the branch claude/knight-look and packed into js/knight_mesh.js.
 * As with the townspeople (js/folk.js) the cones lead: js/figures.js still says how he stands, strikes, staggers and falls, and WW.folk.pose() hangs his bones on them. What is his alone is here:
 * his two hands, the sword and the shield as things with bones of their own, a cloak on the three strips that cloak() moves, the rags at his helm, and what he is made of.
 * He is loaded after the townspeople, behind the game's back. Until he is there, and without a graphics card, he stays cones. */
(function (root) {
  const WW = root.WW, { UNITS, Skeleton, placeRods, numbers, work, v: { add, sub, mul, dot, len, norm, cross, mix, across, clamp, lerp, smooth }, q: { qrot } } = WW.body, { N, FARM, UARM, HAND, THIGH, SHIN, META, TOE } = WW.parts;
  const { sin, cos, max, min, abs, exp, hypot, floor } = Math, SIDES = ['L', 'R'], UP = [0, 1, 0], DOWN = [0, -1, 0], RODS = WW.folk.RODS, THICK = RODS.map((r) => r[3] * 1.12), PALM = 0.26, GRIP = 10; // PALM: how far his fist is from the wrist, in lengths of the forearm; GRIP: how much of the sword is behind his hand, units (see blade() in js/figures.js)

  /* The turn that lies k of the way from a to b. */
  const half = (a, b, k) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, q = a.map((v, i) => v * (1 - k) + b[i] * s), l = hypot(...q) || 1; return q.map((v) => v / l); };
  /* He is narrower than his cones: where they lie on the ground he would float. So the lower they lie the further he is let down, and his arms come to rest beside him. */
  function lay(b, floor) {
    const h = (b[THIGH[0] * 8 + 1] + b[THIGH[1] * 8 + 1]) / 2 - floor, w = smooth(36, 17, h), down = max(0, h - 7) * w; if (!w) return 0; for (let i = 0; i < N * 8; i += 4) b[i + 1] = max(min(b[i + 1], floor + 2.4), b[i + 1] - down);
    for (const i of [0, 1]) { const E = UARM[i] * 8 + 5, e = FARM[i] * 8 + 1, r = e + 4, d = HAND[i] * 8 + 1; b[E] = b[e] = lerp(b[e], min(b[e], floor + 2.6), w); b[r] = b[d] = lerp(b[r], min(b[r], floor + 2.8), w); b[d + 4] = lerp(b[d + 4], min(b[d + 4], floor + 2.4), w); }
    for (const i of [0, 1]) { const K = SHIN[i] * 8 + 1, a = K + 4, sink = max(0, b[a] - floor - 3.4) * w; b[THIGH[i] * 8 + 5] = b[K] = lerp(b[K], min(b[K], floor + 5.5), w); b[a] -= sink; for (const q of [META[i] * 8 + 1, META[i] * 8 + 5, TOE[i] * 8 + 1, TOE[i] * 8 + 5]) b[q] = max(floor + 1.5, b[q] - sink); }
    return w;
  }
  function* unpack(M) {
    const one = function* (m) { const o = { n: m.n }; o.pos = Float32Array.from(yield* numbers(Int16Array, m.pos, m.n, 3), (v) => v / 10000); o.nor = Float32Array.from(yield* numbers(Int8Array, m.nor, m.n, 3), (v) => v / 127); yield; for (const k of ['bone', 'wt']) o[k] = yield* numbers(Uint8Array, m[k], m.n, 4); o.uv = yield* numbers(Uint16Array, m.uv, m.n, 2); o.idx = yield* numbers(Uint16Array, m.idx, m.tri, 3); return o; };
    const J = M.joints, way = (a, b) => len(sub(J[b], J[a])) * UNITS;
    return { B: { joints: J, bones: M.bones }, J, near: yield* one(M.near), far: yield* one(M.far), leg: SIDES.map((s) => [way('hip' + s, 'knee' + s), way('knee' + s, 'ankle' + s)]), arm: SIDES.map((s) => [way('shoulder' + s, 'elbow' + s), way('elbow' + s, 'wrist' + s)]), line: SIDES.map((s) => norm(sub(J['ankle' + s], J['hip' + s]))), long: 0.5, f: { free: [0, 0] }, spare: [false, false], load: null, by: [null, null] };
  }

  // ---- What he is made of ------------------------------------------------------------------------------------
  /* 1 blackened iron, 2 mail, 3 the surcoat, 4 the cloak, 5 leather, 6 the blade, 7 the painted face of the shield, 8 wood, 9 skin, 10 what is behind the slit, 11 the rags at the helm.
   * The two numbers of a point are metres on the thing itself: round and along for mail, across and up from the hem for cloth, right and up on the shield, across and along the blade. On the helm the first one says how much an edge has been rubbed.
   * uLie: how high the ground is, and how far he lies on it. uKnight: the ember in the slit; how far the light has run along the edge of the blade and how strong it is; how strongly the rim of the shield is lit. */
  const STUFF = {
    vertex: `layout(location=6) in vec2 aUV; out vec3 vR; out vec2 vUV; out float vAo; flat out ivec2 vMat; uniform vec2 uLie;
      vec3 rest() { return aPos; }
      void more(inout vec3 p, vec3 n) { vR = aPos; vUV = aUV * 4.; vAo = aWt.w; vMat = ivec2(aBone.wx + .5);
        bool cloth = vMat.x == ${3} || vMat.x == ${4} || vMat.x == ${11}; float h = p.y + uFrom.y - uLie.x; bool shirt = vMat.x == ${2} && aPos.y > .55 && abs(aPos.x) < .26; if ((cloth || shirt) && aPos.y < 1.2) h = mix(h, min(h, shirt ? 9. : 10.5) + max(h - 10.5, 0.) * (shirt ? .06 : .25), uLie.y); /* where he lies his skirt lies on his legs */ if (cloth && h < .4) h = mix(.4, h, step(h, -30.)); /* and no cloth goes into the ground */ p.y = uLie.x + h - uFrom.y; }`,
    matter: `in vec3 vR; in vec2 vUV; in float vAo; flat in ivec2 vMat; uniform sampler2D uNoise; uniform vec4 uKnight; uniform float uGrey;
      const float EYES = 2.012;
      vec3 noise3(vec2 p) { return texture(uNoise, p).rgb; }
      /* Rings, four in each one. Gives which way the wire faces (xy) and how high it lies. */
      vec3 ring(vec2 p) {
        vec3 best = vec3(0., 0., -1.); for (int j = 0; j < 3; j++) { float row = floor(p.y) + float(j) - 1., odd = mod(row, 2.) * .5, x = floor(p.x - odd) + .5 + odd; vec2 d = p - vec2(x, row + .5); d.x -= clamp(floor(d.x + .5), -1., 1.); d.y /= 1.25; float l = length(d), w = (l - .44) / .135, h = 1. - w * w; if (h <= 0.) continue; float z = sqrt(h) * .5 + d.y * (odd > 0. ? .9 : -.9) + .5; if (z > best.z) best = vec3(d / max(l, 1e-3) * w * 1.5, z); } return best;
      }
      void made(inout vec3 N, vec3 V, inout Matter m, inout vec3 glow, inout float a) {
        int mat = vMat.x; float rain = max(uWet.x, uWet.y), ao = vAo; if (!gl_FrontFacing) { N = -N; ao *= .40; }
        vec2 t = vUV, du = dFdx(t), dv = dFdy(t); vec3 px = dFdx(vP), py = dFdy(vP), T = px * dv.y - py * du.y, B = py * du.x - px * dv.x; float way = du.x * dv.y - du.y * dv.x < 0. ? -1. : 1.; T *= way * inversesqrt(max(dot(T, T), 1e-20)); B *= way * inversesqrt(max(dot(B, B), 1e-20));
        vec3 rx = dFdx(vR), ry = dFdy(vR); float wide = max(length(rx), length(ry)); // metres of him in one dot of the picture
        vec2 flat_ = vec2(vR.x + vR.z * .8, vR.y); vec3 big = noise3(flat_ * 1.3 + .37), mid = noise3(flat_ * 4.7 + .11), fine = noise3(flat_ * 17.); vec3 bump = fine - .5; bump -= N * dot(bump, N);
        vec3 c = vec3(.05); float rough = .6, f0 = .03, gloss = .4, wet = rain * clamp(.45 + .55 * N.y + .5 * (mid.g - .5), 0., 1.);
        if (mat == ${2}) { // mail: rings from near by, a dark coarse skin that glitters from further off
          float near = smoothstep(.0042, .0016, wide), rust = smoothstep(.46, .70, big.r + .42 * (mid.b - .5) + .20 * smoothstep(.8, .3, vR.y) + .10 * smoothstep(.30, .40, abs(vR.x))); vec3 r = ring(t / .0085); float seen = r.z < 0. ? 0. : 1., row = sin(t.y / .0085 * 3.14159) * smoothstep(.0085, .004, wide);
          vec3 iron = mix(vec3(.040, .041, .044), vec3(.105, .047, .022), rust * .9); c = iron * mix(.62 + .25 * row, mix(.10, .75 + .5 * r.z, seen), near) * (.7 + .6 * mid.r); f0 = mix(.20, .06, rust) * (.55 + .9 * mid.g) * mix(.62, seen, near); rough = mix(mix(.46, .72, rust), .34 + .3 * rust, near) - .10 * wet; gloss = 1.; ao *= mix(1., mix(.35, 1., seen), near);
          N = normalize(N + (T * r.x + B * (r.y + .25)) * near * seen * .95 + (T * (fine.r - .5) + B * (fine.g - .5 + row * .22)) * (1. - near) * .75);
        } else if (mat == ${3} || mat == ${4} || mat == ${11}) { // wool that has been out in every weather
          bool coat = mat == 3; float hem = t.y, frays = noise3(vec2(t.x * 9., .3)).r * .030 + noise3(vec2(t.x * 41., .7)).g * .026 - .020; if (hem < frays) discard;
          float weft = noise3(t * vec2(23., 90.)).r - .5, warp = noise3(t * vec2(90., 23.)).g - .5, near = smoothstep(.006, .0022, wide), worn = smoothstep(.50, .75, big.g + (mid.r - .5) * .5) * vAo, mud = smoothstep(.34, .02, hem + (mid.b - .5) * .22);
          c = coat ? mix(vec3(.030, .030, .034), vec3(.066, .063, .062), worn * .85) : mat == 4 ? mix(vec3(.0270, .0255, .0265), vec3(.064, .057, .053), worn * .85) : mix(vec3(.036, .032, .029), vec3(.075, .066, .056), worn);
          if (coat && vR.z < 0. && vR.y > 1.3) { float q = abs(length(vec2(vR.x, (vR.y - 1.505) * 1.02)) - .083) - .0135, e = max(wide, .0016), stitch = smoothstep(.004, .0015, abs(q - .003)) * step(.35, fract(atan(vR.x, vR.y - 1.505) * 9.)); c = mix(c, vec3(.0155, .0150, .0185), smoothstep(e, -e, q) * .85); c += .05 * stitch * near; } // the ring that was sewn on here is gone; under it the cloth has kept its black
          if (coat && vR.y < 1.0) { float h = hem - .070, line = smoothstep(.0035 + wide, .0010, abs(abs(h) - .020)), tooth = smoothstep(.004 + wide, .001, abs(abs(h) - .014 * abs(fract(t.x * 26.) * 2. - 1.))) * step(abs(h), .016); c = mix(c, vec3(.150, .112, .060), (line + tooth) * .55 * smoothstep(.42, .62, big.b + mid.g * .35)); } // a border nobody has sewn for a hundred years, mostly gone
          c *= 1. + (weft + warp) * .9 * near + (fine.b - .5) * .35; c = mix(c, vec3(.034, .027, .020), mud * .65); float soak = clamp(max(wet, smoothstep(.40, .05, hem) * .8), 0., 1.); c *= mix(1., .66, soak); rough = mix(.88, .44, soak) + (fine.r - .5) * .18; f0 = mix(.012, .055, soak); gloss = .08 + 1.1 * soak;
          N = normalize(N + (T * (warp + (mid.r - .5) * .5) + B * (weft + (mid.g - .5) * .5)) * .42);
        } else if (mat == ${5}) { c = vec3(.034, .021, .013) * (.6 + .9 * mid.r); rough = .46 - .14 * wet; f0 = .04; gloss = .6 + .3 * wet; N = normalize(N + bump * .35); if (vMat.y == 19) { float w = sin(t.y * 1500.) * smoothstep(.0016, .0006, wide); c *= .8 + .3 * w; N = normalize(N + B * w * .35); } }
        else if (mat == ${6}) { // the blade: long in use, ground again and again; brown in the hollow, bright along both edges
          float s = (t.x - 1.) * 2., e = abs(s), l = t.y / 3.9, edge = smoothstep(.70, .93, e), hollow = smoothstep(.42, .28, e) * smoothstep(.78, .70, l), stain = smoothstep(.48, .74, mid.r * .6 + big.b * .5 + hollow * .10); vec3 rub = noise3(vec2(s * 2.2, l * 1.7)); c = mix(vec3(.085, .088, .095), vec3(.060, .036, .024), stain * .8) * (.75 + .5 * rub.r); c = mix(c, vec3(.27, .28, .30), edge * .8); f0 = mix(mix(.42, .14, stain), .62, edge); rough = mix(.30 + .28 * stain + (rub.g - .5) * .16, .20, edge); gloss = 1.2; N = normalize(N + T * (-sign(s) * hollow * smoothstep(.10, .40, e) * .55) + bump * .10);
          float far = clamp(fwidth(s) * 1.1, 0., .85), lit = smoothstep(.93 - far, 1. - far * .6, e + .04), u = uKnight.y, back = l < u ? exp((l - u) * 3.2) * .55 + .16 : 0., head = exp(-pow((l - u) / .030, 2.)); glow += vec3(1., .74, .43) * uKnight.z * lit * (back + 2.6 * head);
        } else if (mat == ${7} || mat == ${8}) { // boards under painted hide
          vec2 q = t - 1.; float grain = noise3(vec2(q.x * 7., q.y * .7)).r - .5, plank = smoothstep(.0025, .0008, abs(fract(q.x / .098 + .5) - .5) * .098); vec3 wood = vec3(.105, .070, .042) * (1. + grain * 1.3) * (1. - .7 * plank); c = wood * .8; rough = .66 - .2 * wet; f0 = .03; gloss = .3 + .5 * wet;
          if (mat == 7) {
            float bare = smoothstep(.62, .70, mid.r * .55 + big.g * .55 + .10 * smoothstep(.16, .28, abs(q.x))), cut = 0.; for (int i = 0; i < 6; i++) { float k = float(i), an = .5 + fract(k * .618) * 1.9 * (i % 2 == 0 ? 1. : -1.); vec2 o = vec2(fract(k * .37 + .2) - .5, fract(k * .71 + .1) - .62) * vec2(.42, .75), d = q - o; d = vec2(d.x * cos(an) + d.y * sin(an), -d.x * sin(an) + d.y * cos(an)); float lg = .06 + .09 * fract(k * .47); cut = max(cut, smoothstep(.0050 + wide, .0012, abs(d.y) + .006 * smoothstep(lg * .6, lg, abs(d.x))) * step(abs(d.x), lg)); }
            float ringed = abs(length(q - vec2(0., .055)) - .128) - .021, flake = smoothstep(.50, .56, mid.g * .6 + fine.r * .22 + big.r * .28); vec3 black = vec3(.0125, .0125, .0150) * (.8 + .5 * mid.b); black = mix(black, vec3(.185, .172, .148) * (.7 + .5 * fine.g), smoothstep(.0015 + wide, -.0015, ringed) * flake * .85); c = mix(black, wood, max(bare, cut * .9)); f0 = mix(.045, .025, bare); rough = mix(.42, .70, bare) - .12 * wet + (fine.g - .5) * .2; gloss = mix(.9, .3, bare); N = normalize(N + bump * .16 - B * cut * .35);
          } else N = normalize(N + T * grain * .3);
        } else if (mat == ${9}) { c = vec3(.40, .35, .31) * (.75 + .5 * mid.r); c = mix(vec3(.120, .085, .085), c, smoothstep(.10, .60, vAo)); ao = max(ao, .5); rough = .42 - .10 * wet; f0 = .032; gloss = .8; gSoak = vec3(.10, .07, .06); gBroad = N; N = normalize(N + bump * .14); } // skin with nothing behind it that keeps it warm
        else if (mat == ${10}) { c = vec3(.0015); f0 = 0.; gloss = 0.; ao *= .3; float x = abs(vR.x) - .033, y = vR.y - EYES + .001; glow += vec3(1., .15, .02) * uKnight.x * (vR.x < 0. ? .55 : 1.) * exp(-x * x / .00011 - y * y / .000022); }
        else { // iron, black from the fire, rubbed bright where it is struck and handled, brown in the pits
          bool helm = vMat.y == 2 && vR.y > 1.7; vec2 q = vec2(atan(vR.x, -vR.z) * .125, vR.y); vec3 n1 = noise3(q * 2.1 + .2), n2 = noise3(q * 9.), n3 = noise3(q * 37.); float rub = helm ? smoothstep(.26, .80, t.x * .25 + (n2.r - .5) * .55 + (n3.g - .5) * .25) : .35 * n2.r, streak = noise3(vec2(q.x * 11., q.y * .8)).b, rust = smoothstep(.50, .66, n1.r * .45 + n2.g * .30 + streak * .28), slash = 0., pit = smoothstep(.62, .75, n3.r) * (.35 + rust); vec2 hammer = n2.rg - .5, dent = (n3.rg - .5);
          if (helm) for (int i = 0; i < 5; i++) { float k = float(i), an = (fract(k * .618 + .15) - .5) * 2.2; vec2 d = q - vec2((fract(k * .43 + .08) - .5) * .26, 1.86 + .21 * fract(k * .71 + .35)); d = vec2(d.x * cos(an) + d.y * sin(an), -d.x * sin(an) + d.y * cos(an)); float lg = .022 + .040 * fract(k * .37 + .2); slash = max(slash, smoothstep(.0011 + wide, .0003, abs(d.y) + .0015 * smoothstep(lg * .5, lg, abs(d.x))) * step(abs(d.x), lg)); } rub = max(rub, slash * .8);
          c = mix(vec3(.013, .013, .015), vec3(.024, .023, .025), n1.g); f0 = .13; rough = .52 + (n2.b - .5) * .30; c = mix(c, vec3(.074, .031, .013), rust * .85); f0 = mix(f0, .05, rust * .85); rough = mix(rough, .82, rust * .9); c = mix(c, vec3(.15, .15, .16), rub * .75); f0 = mix(f0, .42, rub); rough = mix(rough, .27, rub); c *= 1. - .6 * pit; f0 *= 1. - .7 * pit; gloss = 1.1; vec3 X = normalize(vec3(1e-4) + T), Y = B; if (helm) { X = normalize(cross(vec3(0., 1., 0.) + N * 1e-3, N)); Y = cross(N, X); } N = normalize(N + X * (hammer.x * .30 + dent.x * .16) + Y * (hammer.y * .30 + dent.y * .16));
          if (helm && vR.z < .02) { // holes to breathe through, more of them on the side that is not struck; and rivets
            float side = q.x < 0. ? 1. : 0.; vec2 g = vec2(abs(q.x) - .052, q.y - 1.905) / vec2(.0145, .0150), id = floor(g + .5); g.x -= mod(id.y, 2.) * .5; id = floor(g + .5); float in_ = step(abs(id.y), side > .5 ? 2. : 1.) * step(abs(id.x - .5), side > .5 ? 2.6 : 1.1), h = length((g - id) * vec2(.0145, .0150)); float hole = in_ * smoothstep(.0034 + wide * .5, .0030 - wide * .5, h); c *= 1. - .97 * hole; f0 *= 1. - hole; gloss *= 1. - hole; ao *= 1. - .9 * hole; c += .09 * in_ * smoothstep(.0052, .0040, h) * (1. - hole);
            float u = q.x / .0270; vec2 r1 = vec2((fract(u) - .5) * .0270, min(abs(abs(q.y - EYES) - .0125), abs(q.y - 2.1005))); float r = length(r1), riv = smoothstep(.0034, .0022, r) * step(vR.z, .005); c = mix(c, vec3(.11, .105, .10), riv * .6); f0 = mix(f0, .42, riv); }
          rough -= .10 * wet;
        }
        if (rain > .1 && wide < .004 && mat != 10 && mat != 3 && mat != 4 && mat != 11) { vec3 d = noise3(flat_ * 29. + .5) - .5; float drop = smoothstep(.14, .24, d.r) * rain; N = normalize(N + (d - N * dot(d, N)) * drop * .9); rough = mix(rough, .16, drop * .8); f0 = max(f0, .03 * drop); gloss = max(gloss, drop); } // drops that stand on whatever is not cloth
        if (vMat.y == 20 && mat == ${5}) glow += vec3(1., .74, .43) * uKnight.w * 1.5;
        float grey = dot(c, vec3(.32, .53, .15)); c = mix(c, vec3(grey), uGrey * .78) * (1. - .3 * uGrey); m = Matter(c, clamp(rough, .14, .95), f0, gloss, ao); glow *= 1. - .3 * uGrey;
      }`,
  };

  /* G: the renderer; src: where his net is; folk: the townspeople, who are loaded first. */
  WW.knight = { unpack };
  WW.makeKnight = function (G, src, folk) {
    const gl = G.gl, E = gl ? WW.makeBodies(G) : null, W = { there: false, failed: null, make, take }; let F = null, progs = null, card = null, spare = null, first = false, tries = 0;
    const fail = (e) => { W.failed = e; console.error(e); }, later = () => { if (folk && !folk.ready) return setTimeout(later, 300); load(); };
    function load() { const go = () => work(unpack(WW.knightMesh), take, fail); if (WW.knightMesh) return go(); const s = document.createElement('script'); s.src = src; s.onload = go; s.onerror = () => { s.remove(); if (++tries < 6) setTimeout(load, 500 * tries); else fail(new Error(src + ' is missing')); }; document.body.append(s); }
    /* Without a card (the tests) he is there as soon as his net is, and only his bones are asked for. */
    function take(d) { F = d; if (!E) { W.there = true; return; } progs = E.programs({ knight: STUFF }); work(WW.folk.noise(256), (px) => { spare = px; wait(); }, fail); }
    function wait() { if (gl.isContextLost()) return setTimeout(wait, 200); if (!card || card.made !== G.made) upload(); if (progs.ready()) first = true; else setTimeout(wait, 16); }
    function upload() {
      const net = (m) => E.mesh([{ loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.nor }, { loc: 2, size: 4, data: m.bone }, { loc: 3, size: 4, data: m.wt, unit: 1 }, { loc: 6, size: 2, data: m.uv, unit: 1 }], m.idx), T = gl.TEXTURE_2D; E.forget(); card = { made: G.made, near: net(F.near), far: net(F.far), noise: gl.createTexture() };
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(T, card.noise); gl.texStorage2D(T, 9, gl.RGBA8, 256, 256); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(T, k, v); gl.texSubImage2D(T, 0, 0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, spare); gl.generateMipmap(T);
    }
    const whole = () => { if (gl.isContextLost()) return false; if (card.made !== G.made) { W.there = first = false; wait(); return false; } return true; };
    W.again = () => { if (card) whole(); };
    /* Drawn once unseen (see E.unseen in js/hero.js) before he is shown. */
    W.warm = () => { if (!first || W.there || !whole()) return; const P = make(); P.K.from = [0, 0, 0]; G.bodies.push({ cast: (to) => E.unseen(() => P.cast(to)), draw: (lamps) => E.unseen(() => { P.paint(lamps, 1e4); P.paint(lamps, 1); }) }); W.there = true; };

    function make() {
      const K = new Skeleton(F.B), J = F.J, P = { F, K, hold: [0, 0], rods: new Float32Array(RODS.length * 8), breath: 0, rim: 0, fade: 0, hurt: [0, 0, 0, 0], glow: 0, fresh: true, floor: 0, lies: 0, light: [0, 0, 0, 0] }, box = { cx: 0, cy: 0, cz: 0, hx: 46, hy: 52, hz: 46 }, hung = { veil: null, glove: null }, was = { veil: null, glove: null };
      P.cast = (to) => { if (!whole()) return; const p = E.tell(progs.set['knight depth'], P); gl.uniform2f(p.u.uLie, P.floor, P.lies); gl.uniformMatrix4fv(p.u.uTo, false, to); gl.disable(gl.CULL_FACE); card.far.draw(); gl.enable(gl.CULL_FACE); };
      P.draw = (lamps) => { const c = K.from; box.cx = c[0]; box.cy = c[1]; box.cz = c[2]; P.paint(lamps, (G.h * 40) / (G.tan * max(hypot(c[0] - G.eye[0], c[1] - G.eye[1], c[2] - G.eye[2]), 20))); };
      P.paint = (lamps, px) => { if (!whole()) return; const p = E.tell(progs.set.knight, P), u = p.u; lamps(p, box); gl.uniform2f(u.uLie, P.floor, P.lies); gl.uniform4fv(u.uKnight, P.light); gl.uniform1f(u.uGrey, (folk && folk.grey) || 0); E.bind(u.uNoise, 11, card.noise); gl.disable(gl.CULL_FACE); (G.quality !== 'low' && px > 150 ? card.near : card.far).draw(); gl.enable(gl.CULL_FACE); };
      /* First his body, from the cones b. o: what WW.folk.pose() asks for. Afterwards his arms in b are where the sculpted ones are, so the sword goes into this hand. */
      P.stand = (b, o, floor) => { o.fresh = P.fresh; P.floor = floor; P.lies = o.reach ? 0 : lay(b, floor); WW.folk.pose(P, b, o); for (const s of SIDES) K.turn('lap' + s, K.carry('skirt' + s, J['knee' + s]), half(K.bone('skirt' + s).skin, K.bone('shin' + s).skin, 0.52)); /* a long skirt hangs from the knee, it does not go back with the shin */ placeRods(K, RODS, THICK, P.rods); P.b = b; };
      /* A sword from s[0..2], its end, to s[3..5], its point. */
      P.sword = (s, down) => { const a = [s[0], s[1], s[2]], d = norm(sub([s[3], s[4], s[5]], a)); P.blade = d; P.grip = add(a, mul(d, GRIP)); const f = K.bone('foreR').skin, on = qrot(f, K.bone('foreR').way), side = across(on, d); K.set('sword', P.grip, d, down ? cross(d, UP) : len(side) > 0.12 ? side : cross(d, UP)); };
      /* A shield with its middle at s[0..2] that faces s[3..5]. ahead: which way its point lies when it lies flat. */
      P.shield = (s, ahead, down) => { const n = norm([s[3], s[4], s[5]]), u = across(UP, n); P.face = n; K.set('shield', add([s[0], s[1], s[2]], mul(n, down ? -0.7 : 3.4)), len(u) > 0.15 ? u : [-ahead[0], 0, -ahead[1]], n); };
      /* What hangs from him: it falls, stays behind when he moves and swings back. */
      function hang(name, by, dt, stiff, keep, floor) {
        const at = K.carry(by, J[name]), rest = qrot(K.bone(by).skin, K.bone(name).way), V = was[name], h = hung[name] || (hung[name] = { d: rest.slice(), v: [0, 0, 0] }); let go = [0, 0, 0]; if (V && dt > 0) go = mul(sub(at, V), -1 / dt / 420); was[name] = at; if (len(go) > 1.2) go = mul(norm(go), 1.2);
        const want = norm(add(add(DOWN, mul(rest, stiff)), go)), n = min(4, max(1, Math.ceil(dt * 90))); if (dt > 0) for (let i = 0; i < n; i++) { const e = dt / n; for (let c = 0; c < 3; c++) { h.v[c] += ((want[c] - h.d[c]) * 150 - h.v[c] * 13) * e; h.d[c] += h.v[c] * e; } } let d = norm(h.d); if (keep) { const out = qrot(K.bone(by).skin, [0, 0, 1]), l = dot(d, out); if (l < keep) d = norm(add(d, mul(out, keep - l))); } const long = len(sub(J[name + 'End'], J[name])) * UNITS, low = (floor + 1 - at[1]) / long; if (d[1] < low) { const w = hypot(d[0], d[2]) || 1, y = clamp(low, -1, 0.9), f = Math.sqrt(1 - y * y) / w; d = norm([d[0] * f + (w === 1 ? 0.01 : 0), y, d[2] * f]); } h.d = d; K.set(name, at, d, qrot(K.bone(by).skin, K.bone(name).ref));
      }
      /* Then the rest, and he is drawn. q: his cloak as cloak() in js/figures.js has it; at: where its three strips begin there. o: { dt, down: his hands are empty, two: how much his left hand is on the sword, rim, hurt, light, floor: how high the ground is }. */
      P.show = (q, at, o) => {
        const b = P.b; SIDES.forEach((s, i) => {
          const w = FARM[i] * 8, e = [b[w], b[w + 1], b[w + 2]], r = [b[w + 4], b[w + 5], b[w + 6]], on = norm(sub(r, e)), fist = add(r, mul(sub(r, e), PALM)), fore = 'fore' + s; if (o.down) { K.turn('hand' + s, K.carry(fore, J['palm' + s]), K.bone(fore).skin); return; }
          let Y = i ? P.blade : null; if (!i) { const u = norm(across(across(UP, P.face), on)); Y = o.two > 0.02 ? norm(mix(u, P.blade, o.two)) : u; } const side = across(on, Y); K.set('hand' + s, i ? P.grip : fist, Y, len(side) > 0.12 ? side : on);
        });
        const top = at.map((_, i) => K.carry('chest', J['cape' + i + '0'])), by = top.map((p, i) => sub(p, at[i])), one = by.map((d, i) => add(d, [q[i * 12], q[i * 12 + 1], q[i * 12 + 2]])), two = by.map((d, i) => add(d, [q[i * 12 + 6], q[i * 12 + 7], q[i * 12 + 8]]));
        for (const [l, from, to] of [['a', top, one], ['b', one, two]]) { const wide = sub(to[2], to[0]); for (let i = 0; i < 3; i++) { const d = sub(to[i], from[i]), n = cross(d, len(wide) > 4 ? wide : sub(top[2], top[0])); K.set('cape' + i + l, from[i], d, len(n) > 1 ? n : qrot(K.bone('chest').skin, [0, 0, 1])); } }
        hang('veil', 'head', P.fresh ? 0 : o.dt, 0.9, 0.12, o.floor); hang('glove', 'foreR', P.fresh ? 0 : o.dt, 0.15, 0, o.floor); P.fresh = false; P.rim = o.rim; for (let i = 0; i < 4; i++) { P.hurt[i] = o.hurt[i]; P.light[i] = o.light[i]; } G.bodies.push(P);
      };
      return P;
    }
    if (E && typeof document !== 'undefined') later(); return W;
  };
})(typeof window !== 'undefined' ? window : globalThis);
