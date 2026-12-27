/* Every sound of the game, made in code. Each one is worked out once into a short buffer (while the title is up), so playing it later costs almost nothing.
 * hear(s, yaw) is called once a step: it listens to s.fx and to the state, and places everything left or right, near or far. */
(function (root) {
  const WW = (root.WW = root.WW || {}), { sin, cos, exp, abs, min, max, PI, hypot, atan2, floor, tanh } = Math, TAU = PI * 2;
  // ---- My numbers --------------------------------------------------------------
  const LOUD = 0.55, VOICES = 24, SR = 22050; // how loud all of it is, the most that may sound at once (the running layers count), samples a second
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ================================================================ Making sounds
  /* Dice of their own, so that the same sound comes out every time. */
  const dice = (seed) => { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* f(t seconds, u 0..1) for every sample; the loudest point becomes 1 and both ends are quiet. */
  function draw(sec, f, sr) { const r = sr || SR, n = (sec * r) | 0, o = new Float32Array(n), e = min(n >> 2, (r * 0.006) | 0); let m = 1e-6; for (let i = 0; i < n; i++) { const v = f(i / r, i / n); o[i] = v; if (abs(v) > m) m = abs(v); } for (let i = 0; i < n; i++) o[i] = (o[i] / m) * min(1, i / 24, (n - 1 - i) / e); o.rate = r; return o; }
  /* The same for something that runs on and on: the end is folded over the beginning. */
  function ring(sec, f, sr) { const r = sr || SR, n = (sec * r) | 0, x = (r * 0.35) | 0, a = new Float32Array(n + x), o = new Float32Array(n); for (let i = 0; i < n + x; i++) a[i] = f(i / r, i / n); let m = 1e-6; for (let i = 0; i < n; i++) { o[i] = i < x ? a[i] * Math.sqrt(i / x) + a[n + i] * Math.sqrt(1 - i / x) : a[i]; m = max(m, abs(o[i])); } for (let i = 0; i < n; i++) o[i] /= m; o.rate = r; return o; }
  const low = (sr) => { let y = 0, was = -1, k = 0; return (x, f) => { if (f !== was) { was = f; k = 1 - exp((-TAU * f) / (sr || SR)); } return (y += k * (x - y)); }; };
  const band = (sr) => { let l = 0, b = 0, was = -1, g = 0; return (x, f, q) => { if (f !== was) { was = f; g = 2 * sin((PI * min(f, (sr || SR) * 0.22)) / (sr || SR)); } l += g * b; const h = x - l - b / q; b += g * h; return b; }; };
  /* A line through points [u, value]. */
  const line = (p, u) => { let i = 1; while (i < p.length - 1 && p[i][0] < u) i++; const a = p[i - 1], b = p[i]; return a[1] + (b[1] - a[1]) * clamp((u - a[0]) / (b[0] - a[0] || 1), 0, 1); };
  const die = (t, d) => exp(-t / d), VOWEL = { a: [760, 1150, 2500], e: [500, 1800, 2500], o: [540, 860, 2400], u: [320, 800, 2250], m: [240, 900, 2100], ae: [680, 1650, 2450] };
  /* A throat: a buzzing source through three rooms that change shape. f pitch, a loudness, v vowels in order, breath 0..1, rough 0..1, size: a bigger body has lower rooms. */
  function throat(sec, o, R) {
    const b = [band(), band(), band()], l = low(), rl = low(); let ph = 0, rough = 0; const V = o.v.map((k) => VOWEL[k]), S = o.size || 1;
    return draw(sec, (t, u) => {
      const f = line(o.f, u) * (1 + (o.vib || 0) * sin(t * TAU * (o.vibf || 5.4)) + (R() - 0.5) * 0.015); ph += f / SR; if (ph > 1) ph -= 1; rough = rl(R() * 2 - 1, 34); const g = l(1 - 2 * ph, f * 7) * (1 + (o.rough || 0) * rough * 7) + (R() * 2 - 1) * (o.breath || 0.05), k = u * (V.length - 1), i = min(V.length - 2, floor(k)), m = V.length > 1 ? k - i : 0, A = V[max(0, i)], B = V[min(V.length - 1, max(0, i) + 1)];
      const F = (n) => (A[n] + (B[n] - A[n]) * m) / S; return ((b[0](g, F(0), 6) + b[1](g, F(1), 7) * 0.55 + b[2](g, F(2), 8) * 0.22 + (o.pure || 0) * sin(ph * TAU)) * line(o.a, u));
    });
  }
  const swell = [[0, 0], [0.12, 1], [0.6, 0.8], [1, 0]];
  /* Struck metal or a bell: parts that die away at their own speed. */
  const struck = (sec, f, parts, hit, R) => { const n = band(); return draw(sec, (t) => { let v = 0; for (const [k, a, d] of parts) v += a * sin(TAU * f * k * t) * die(t, d); return v + (hit ? n(R() * 2 - 1, hit, 1.5) * die(t, 0.012) : 0); }); };
  /* Air rushing past. */
  const rush = (sec, f, q, a, R) => { const b = band(), c = band(); return draw(sec, (t, u) => { const x = R() * 2 - 1, k = line(f, u); return (b(x, k, q) + c(x, k * 1.7, q) * 0.4) * line(a, u); }); };

  // ---- The list: [how many different ones, how to make number i]
  const PAW = { // what a paw or a foot does on each ground
    stone: (i, R) => { const b = band(), l = low(), c = band(), w = 0.013 + R() * 0.02, f = 2500 + R() * 900; return draw(0.13, (t) => { const x = R() * 2 - 1; return l(x, 260) * 3.2 * die(t, 0.022) + b(x, 950, 1.2) * 0.5 * die(t, 0.012) + c(x, f, 3) * 0.55 * (die(t, 0.006) + (t > w ? die(t - w, 0.006) : 0)); }); },
    wood: (i, R) => { const l = low(), c = band(), f = 150 + i * 22; return draw(0.2, (t) => { const x = R() * 2 - 1; return sin(TAU * f * t) * die(t, 0.045) + 0.6 * sin(TAU * f * 2.32 * t) * die(t, 0.026) + l(x, 500) * 1.4 * die(t, 0.012) + c(x, 2300, 3) * 0.22 * die(t, 0.006); }); },
    thatch: (i, R) => { const b = band(), l = low(), g = low(); return draw(0.2, (t, u) => { const x = R() * 2 - 1, k = g(R() < 0.05 ? 7 : 0, 500); return (b(x, 2700, 1) * (0.3 + k) + l(x, 700) * 0.5) * line([[0, 0.2], [0.14, 1], [0.5, 0.45], [1, 0]], u); }); },
    grass: (i, R) => { const b = band(), l = low(), g = low(); return draw(0.19, (t, u) => { const x = R() * 2 - 1, k = g(R() < 0.03 ? 6 : 0, 300); return b(x, 1500, 0.8) * (0.16 + k * 0.5) * line([[0, 0.4], [0.2, 1], [1, 0]], u) + l(x, 170) * 3 * die(t, 0.03); }); },
    water: (i, R) => { const b = band(), l = low(), f = 500 + R() * 260; return draw(0.34, (t, u) => { const x = R() * 2 - 1; return b(x, 1400 - 800 * u, 0.9) * line([[0, 0], [0.08, 1], [0.35, 0.5], [1, 0]], u) + l(x, 300) * die(t, 0.04) + 0.35 * sin(TAU * (f * t + 900 * t * t)) * die(abs(t - 0.09), 0.03); }); },
    dirt: (i, R) => { const l = low(), b = band(); return draw(0.14, (t) => { const x = R() * 2 - 1; return l(x, 190) * 3.4 * die(t, 0.026) + b(x, 1300, 0.9) * 0.3 * die(t, 0.02); }); },
  };
  const BANK = {
    claw: [3, (i, R) => { const b = band(), c = band(); return draw(0.17, (t, u) => { const x = R() * 2 - 1; let e = 0; for (let k = 0; k < 4; k++) { const d = t - 0.008 - k * 0.026; if (d > 0) e += die(d, 0.013); } return (b(x, 3100 - 1100 * u, 2.4) + c(x, 900, 1.5) * 0.7) * e; }); }],
    skid: [2, (i, R) => { const b = band(), l = low(); return draw(0.26, (t, u) => { const x = R() * 2 - 1; return (b(x, 1700 - 700 * u, 0.9) + l(x, 420) * 0.9) * line([[0, 0], [0.15, 1], [1, 0]], u) * (0.75 + 0.25 * sin(t * 210)); }); }],
    thump: [2, (i, R) => { const l = low(); return draw(0.36, (t) => sin(TAU * (88 * t - 62 * t * t)) * die(t, 0.08) + l(R() * 2 - 1, 240) * 2.2 * die(t, 0.035)); }],
    leap: [2, (i, R) => rush(0.42, [[0, 260], [0.3, 1050], [1, 420]], 1.1, [[0, 0], [0.18, 1], [0.5, 0.5], [1, 0]], R)], hop: [2, (i, R) => rush(0.2, [[0, 420], [0.4, 800], [1, 500]], 1, swell, R)],
    effort: [3, (i, R) => throat(0.24, { f: [[0, 92], [0.3, 124 + i * 9], [1, 84]], a: swell, v: ['u', 'o'], breath: 0.5, rough: 0.8, size: 1.3 }, R)],
    grunt: [3, (i, R) => throat(0.22, { f: [[0, 128], [0.3, 150 + i * 12], [1, 104]], a: swell, v: ['a', 'u'], breath: 0.25, rough: 0.3 }, R)],
    pant: [2, (i, R) => { const b = band(), c = band(); return draw(0.24, (t, u) => { const x = R() * 2 - 1; return (b(x, i ? 1250 : 820, 1.6) + c(x, i ? 2700 : 2000, 2) * 0.35) * sin(PI * u) ** 1.5; }); }],
    swipe: [3, (i, R) => rush(0.19, [[0, 700], [0.45, 2500 + i * 350], [1, 800]], 1.3, [[0, 0], [0.42, 1], [1, 0]], R)], sweep: [2, (i, R) => rush(0.34, [[0, 300], [0.5, 1200], [1, 380]], 1.2, [[0, 0], [0.5, 1], [1, 0]], R)],
    slap: [3, (i, R) => { const l = low(), b = band(); return draw(0.2, (t) => { const x = R() * 2 - 1; return sin(TAU * (120 * t - 130 * t * t)) * die(t, 0.045) + l(x, 900) * 1.6 * die(t, 0.02) + b(x, 1500 + i * 200, 1) * 0.5 * die(t, 0.012); }); }],
    clang: [3, (i, R) => struck(0.6, 1130 + i * 140, [[1, 1, 0.13], [1.47, 0.7, 0.1], [2.09, 0.6, 0.16], [2.56, 0.4, 0.08], [3.4, 0.3, 0.06]], 4000, R)],
    crunch: [4, (i, R) => { const l = low(), b = band(), g = low(); return draw(0.17, (t, u) => { const x = R() * 2 - 1, k = g(R() < 0.035 ? 9 : 0, 420); return (l(x, 620) + b(x, 1150, 2) * 0.35) * (0.22 + k) * sin(PI * u); }); }],
    snarl: [3, (i, R) => throat(0.5, { f: [[0, 74], [0.35, 104 + i * 8], [1, 66]], a: swell, v: ['u', 'o', 'a'], breath: 0.7, rough: 1.5, size: 1.45 }, R)], yelp: [2, (i, R) => throat(0.3, { f: [[0, 210], [0.25, 330 + i * 30], [1, 150]], a: [[0, 0], [0.08, 1], [1, 0]], v: ['ae', 'a'], breath: 0.3, rough: 0.9, size: 1.1 }, R)],
    roar: [1, (i, R) => throat(1.7, { f: [[0, 58], [0.2, 96], [0.6, 88], [1, 48]], a: [[0, 0], [0.12, 1], [0.6, 0.85], [1, 0]], v: ['u', 'a', 'o'], breath: 0.8, rough: 1.7, size: 1.7 }, R)],
    howl: [1, (i, R) => throat(3.4, { f: [[0, 190], [0.12, 330], [0.24, 452], [0.68, 436], [0.86, 372], [1, 250]], a: [[0, 0], [0.1, 0.6], [0.26, 1], [0.7, 0.85], [1, 0]], v: ['u', 'o', 'o', 'u'], breath: 0.07, vib: 0.008, vibf: 4.6, size: 1.15, pure: 0.9 }, R)],
    // guards and people: no words, only the tune of them
    notice: [3, (i, R) => throat(0.42, { f: [[0, 104], [0.4, 112], [1, 168 + i * 10]], a: [[0, 0], [0.2, 0.9], [0.8, 1], [1, 0]], v: ['m', 'u'], breath: 0.06 }, R)],
    wonder: [3, (i, R) => throat(0.6, { f: [[0, 128], [0.35, 146], [0.55, 126], [1, 196 + i * 8]], a: [[0, 0], [0.12, 1], [0.42, 0.5], [0.6, 1], [1, 0]], v: ['u', 'o', 'e'], breath: 0.08 }, R)],
    shout: [4, (i, R) => throat(0.5 + i * 0.06, { f: [[0, 168], [0.22, 262 + i * 16], [0.7, 238 + i * 10], [1, 176]], a: [[0, 0], [0.08, 1], [0.7, 0.85], [1, 0]], v: i % 2 ? ['o', 'a', 'e'] : ['e', 'a', 'a'], breath: 0.12, rough: 0.5, vib: 0.01 }, R)],
    lose: [3, (i, R) => throat(0.7, { f: [[0, 206], [0.25, 190], [0.5, 160], [1, 104 - i * 4]], a: [[0, 0], [0.1, 1], [0.45, 0.6], [0.6, 0.8], [1, 0]], v: ['a', 'e', 'u'], breath: 0.1 }, R)], quit: [2, (i, R) => throat(0.62, { f: [[0, 122], [0.3, 114], [1, 82 - i * 4]], a: swell, v: ['m', 'm'], breath: 0.22 }, R)],
    ready: [2, (i, R) => { const w = rush(0.42, [[0, 700], [1, 2700]], 5, [[0, 0], [0.75, 1], [1, 0]], R), g = throat(0.42, { f: [[0, 120], [1, 205]], a: [[0, 0], [0.6, 1], [1, 0]], v: ['u', 'a'], breath: 0.2, rough: 0.3 }, R); return draw(0.42, (t) => { const k = (t * SR) | 0; return w[k] * 0.6 + g[k] * 0.8; }); }],
    scream: [4, (i, R) => { const m = i % 2 ? 1 : 0.72, L = 0.75 + i * 0.12; return throat(L, { f: [[0, 430 * m], [0.16, 780 * m], [0.6, 730 * m], [1, 440 * m]], a: [[0, 0], [0.07, 1], [0.72, 0.8], [1, 0]], v: ['ae', 'a', 'a'], breath: 0.12, rough: 0.35, vib: 0.02, vibf: 7, size: i % 2 ? 0.86 : 1 }, R); }],
    gasp: [2, (i, R) => throat(0.34, { f: [[0, 210], [1, 120]], a: [[0, 0], [0.1, 1], [1, 0]], v: ['a', 'u'], breath: 0.6 }, R)],
    twang: [1, (i, R) => { const n = band(); return draw(0.3, (t) => sin(TAU * 170 * t) * die(t, 0.05) + 0.6 * sin(TAU * 344 * t) * die(t, 0.03) + n(R() * 2 - 1, 2600, 1.2) * 0.35 * die(abs(t - 0.05), 0.05)); }],
    crash: [2, (i, R) => { const l = low(), b = band(), g = low(); return draw(0.8, (t) => { const x = R() * 2 - 1, k = g(R() < 0.012 * die(t, 0.4) ? 16 : 0, 260); return l(x, 330) * 2.6 * die(t, 0.09) + (b(x, 900, 1) + l(x, 1500) * 0.4) * (die(t, 0.05) + k); }); }],
    wings: [2, (i, R) => { const b = band(), l = low(); return draw(0.75, (t, u) => { const x = R() * 2 - 1, k = max(0, sin(TAU * t * (15 - 4 * u))) ** 2; return (b(x, 1500, 0.8) + l(x, 420) * 0.8) * k * (1 - u); }); }], scurry: [2, (i, R) => { const b = band(), g = low(); return draw(0.5, (t, u) => b(R() * 2 - 1, 3400, 2) * g(R() < 0.006 ? 22 : 0, 420) * (1 - u * 0.6)); }],
    gut: [2, (i, R) => { const l = low(); let p = 0; return draw(1.1, (t, u) => { p += (52 + 26 * sin(t * 9) + 14 * sin(t * 23)) / SR; return (sin(TAU * p) + 0.5 * sin(TAU * p * 2.1) + l(R() * 2 - 1, 130) * 1.5) * sin(PI * u) * (0.6 + 0.4 * sin(t * 31)); }); }],
    swellup: [1, (i, R) => { const l = low(); return draw(1.4, (t, u) => (sin(TAU * (48 * t + 16 * t * t)) + 0.6 * sin(TAU * (72 * t + 24 * t * t)) + l(R() * 2 - 1, 300) * 0.6) * sin(PI * u ** 1.6)); }], sink: [1, () => draw(2.4, (t, u) => (sin(TAU * (98 * t - 12 * t * t)) + 0.6 * sin(TAU * (116.5 * t - 14 * t * t)) + 0.4 * sin(TAU * (49 * t - 6 * t * t))) * (1 - u) ** 1.5)],
    beat: [1, (i, R) => { const l = low(); return draw(0.42, (t) => { const b = (d, f, a) => (t > d ? a * sin(TAU * (f * (t - d) - 45 * (t - d) ** 2)) * die(t - d, 0.05) : 0); return b(0, 66, 1) + b(0.17, 58, 0.7) + l(R() * 2 - 1, 60) * 0.1 * die(t, 0.1); }); }],
    drum: [2, (i, R) => { const l = low(); return draw(0.95, (t) => sin(TAU * (54 * t + 1.6 * (1 - die(t, 0.03)))) * die(t, 0.2) + 0.3 * sin(TAU * 131 * t) * die(t, 0.06) + l(R() * 2 - 1, 700) * 0.9 * die(t, 0.012)); }], horn: [1, (i, R) => { const l = low(); let p = 0; return draw(1.5, (t, u) => { p += line([[0, 146], [0.08, 174], [0.45, 174], [0.5, 233], [1, 230]], u) / SR; p %= 1; return l(1 - 2 * p, 620 + 500 * u) * line([[0, 0], [0.08, 1], [0.44, 0.8], [0.5, 1], [0.85, 0.9], [1, 0]], u); }); }],
    bell: [1, (i, R) => struck(4.6, 208, [[0.5, 0.5, 2.0], [1, 1, 1.3], [1.19, 0.65, 0.95], [1.5, 0.42, 0.7], [2, 0.6, 0.65], [2.62, 0.32, 0.3], [3.02, 0.24, 0.22], [4.1, 0.16, 0.12]], 2600, R)],
    hoof: [3, (i, R) => { const l = low(), c = band(), f = 620 + i * 130; return draw(0.12, (t) => { const x = R() * 2 - 1; return sin(TAU * f * t) * die(t, 0.014) + 0.5 * sin(TAU * f * 1.9 * t) * die(t, 0.008) + l(x, 300) * 1.6 * die(t, 0.016) + c(x, 2600, 2) * 0.2 * die(t, 0.005); }); }], creak: [2, (i, R) => { let p = 0; const b = band(); return draw(0.5, (t, u) => { p += (170 + 80 * sin(u * 5 + i) + R() * 30) / SR; p %= 1; return b(1 - 2 * p, 780 + 300 * u, 7) * sin(PI * u) * (0.6 + 0.4 * sin(t * 90)); }); }],
    dogs: [3, (i, R) => { const n = 2 + i, one = throat(0.17, { f: [[0, 330], [0.3, 520 - i * 90], [1, 250]], a: [[0, 0], [0.12, 1], [1, 0]], v: ['ae', 'a', 'u'], breath: 0.3, rough: 1.1 }, R); return draw(0.36 * n, (t) => { const k = (t % (0.36 - 0.03 * (i % 2))) * SR; return k < one.length ? one[k | 0] : 0; }); }],
    owl: [2, (i, R) => { const b = band(); return draw(2.1, (t) => { const h = (d, L, f) => { const q = (t - d) / L; return q > 0 && q < 1 ? sin(PI * q) ** 0.7 * (sin(TAU * f * (1 + 0.03 * sin(PI * q)) * t) + 0.16 * sin(TAU * 2 * f * t) + b(R() * 2 - 1, f, 12) * 0.12) : 0; }; return h(0, 0.32, 372) + h(0.72, 0.14, 380) + h(0.92, 0.6, 366 - 12 * i); }); }],
    song: [4, (i, R) => { const l = []; let d = 0; for (let k = 0; k < 4 + i; k++) { const L = 0.05 + R() * 0.1; l.push([d, L, 2300 + R() * 2100, (R() - 0.4) * 9000]); d += L + 0.02 + R() * 0.07; } return draw(d + 0.05, (t) => { let v = 0; for (const [a, L, f, g] of l) { const q = t - a; if (q > 0 && q < L) v += sin((PI * q) / L) * sin(TAU * (f * q + g * q * q)); } return v; }); }],
    gull: [2, (i, R) => throat(1.1, { f: [[0, 700], [0.12, 1120], [0.3, 760], [0.36, 700], [0.46, 1080], [0.64, 740], [0.7, 700], [0.78, 960], [1, 640]], a: [[0, 0], [0.1, 1], [0.32, 0.1], [0.45, 0.9], [0.66, 0.1], [0.78, 0.7], [1, 0]], v: ['ae', 'e', 'ae'], breath: 0.1, rough: 0.4, size: 0.62 }, R)],
    cock: [1, (i, R) => throat(1.7, { f: [[0, 470], [0.1, 640], [0.18, 520], [0.28, 780], [0.4, 720], [0.55, 930], [0.8, 860], [1, 520]], a: [[0, 0], [0.06, 0.8], [0.16, 0.15], [0.25, 0.9], [0.36, 0.3], [0.5, 1], [0.85, 0.8], [1, 0]], v: ['u', 'o', 'e', 'ae', 'u'], breath: 0.08, rough: 0.4, size: 0.7 }, R)], hammer: [1, (i, R) => { const a = struck(0.5, 1720, [[1, 1, 0.09], [2.3, 0.5, 0.05]], 3000, R); return draw(1.7, (t) => { let v = 0; for (const d of [0, 0.42, 0.84, 1.05]) { const k = ((t - d) * SR) | 0; if (k >= 0 && k < a.length) v += a[k]; } return v; }); }],
    // ---- What runs on and on
    '~wind': [1, (i, R) => { const r = 11025, b = band(r), c = band(r), l = low(r); return ring(9, (t) => { const x = R() * 2 - 1, g = 0.55 + 0.3 * sin((TAU * t) / 9) + 0.2 * sin((TAU * t * 3) / 9 + 1); return b(x, 330 + 170 * sin((TAU * t * 2) / 9), 2.4) * g + c(x, 760, 3) * 0.22 * g * g + l(x, 160) * 0.8; }, r); }], '~water': [1, (i, R) => { const b = band(), l = low(), g = low(); const drops = []; for (let k = 0; k < 60; k++) drops.push([R() * 5, 500 + R() * 1100, 0.02 + R() * 0.03]); return ring(5, (t) => { const x = R() * 2 - 1; let v = b(x, 900, 0.7) * 0.6 + l(x, 420) * 0.7 * (0.8 + g(R() - 0.5, 3) * 6); for (const [d, f, L] of drops) { const q = t - d; if (q > 0 && q < 0.12) v += 0.42 * sin(TAU * (f * q + 2600 * q * q)) * die(q, L); } return v; }); }],
    '~crowd': [1, (i, R) => { const r = 11025, L = 7, a = new Float32Array(L * r); for (let k = 0; k < 74; k++) { const d = (R() * L * r) | 0, n = ((0.12 + R() * 0.24) * r) | 0, f0 = R() < 0.45 ? 180 + R() * 70 : 96 + R() * 46, V = VOWEL[['a', 'e', 'o', 'u', 'ae'][(R() * 5) | 0]], b = band(r), c = band(r), g = 0.4 + R() * 0.6, up = (R() - 0.5) * 0.4; let p = 0; for (let j = 0; j < n; j++) { const u = j / n; p += (f0 * (1 + up * u)) / r; p %= 1; const x = 1 - 2 * p; a[(d + j) % a.length] += (b(x, V[0], 6) + c(x, V[1], 7) * 0.45) * sin(PI * u) * g; } } const l = low(r); let m = 0; for (let j = 0; j < a.length; j++) { a[j] = a[j] + l(R() * 2 - 1, 400) * 0.5; m = max(m, abs(a[j])); } for (let j = 0; j < a.length; j++) a[j] /= m; a.rate = r; return a; }],
    '~insects': [1, (i, R) => ring(4, (t) => { const c = (f, r0, o) => { const q = (t * r0 + o) % 1; return q < 0.3 ? sin((PI * q) / 0.3) * sin(TAU * f * t) * (0.6 + 0.4 * sin(TAU * 38 * t)) : 0; }; return c(4300, 1.5, 0) + 0.6 * c(3900, 1.25, 0.4) + 0.4 * c(4750, 1.75, 0.7); })],
    '~drone': [1, (i, R) => { const r = 11025, l = low(r); return ring(8, (t) => { const w = (f, a) => a * sin(TAU * f * t); return w(49, 1) + w(49.5, 0.8) + w(73.5, 0.5) + w(98.25, 0.3) + w(103.75, 0.16 + 0.12 * sin((TAU * t) / 4)) + l(R() * 2 - 1, 90) * 0.7; }, r); }], '~wild': [1, (i, R) => { const r = 11025, b = band(r), l = low(r); let p = 0; return ring(4, (t) => { p += (61 + 5 * sin((TAU * t * 3) / 4)) / r; p %= 1; const k = 0.6 + 0.4 * sin(TAU * 2.5 * t); return (b(1 - 2 * p, 330 + 160 * sin((TAU * t) / 2), 3) + l(R() * 2 - 1, 240) * 1.1) * k * k; }, r); }],
    '~cart': [1, (i, R) => { const r = 11025, l = low(r), b = band(r), g = low(r); return ring(2.4, (t) => { const x = R() * 2 - 1, k = g(R() < 0.004 ? 40 : 0, 90); return l(x, 150) * 2 + b(x, 480, 1.2) * (0.25 + k) + l(x, 90) * k * 2; }, r); }],
  };
  for (const k in PAW) BANK[k] = [4, PAW[k]];

  // ---- Worked out ahead, a little at a time, while the title is up
  const made = {}, wanting = [];
  function sound(name, i) { const l = made[name] || (made[name] = []); if (!l[i]) { let h = i * 7919 + 17; for (let k = 0; k < name.length; k++) h = (h * 31 + name.charCodeAt(k)) | 0; l[i] = BANK[name][1](i, dice(h)); } return l[i]; }
  for (const n of Object.keys(BANK).sort((a, b) => (b[0] === '~') - (a[0] === '~'))) for (let i = 0; i < BANK[n][0]; i++) wanting.push([n, i]);
  const ahead = () => { const q = wanting.shift(); if (!q) return; sound(q[0], q[1]); setTimeout(ahead, 12); }; if (root.document) setTimeout(ahead, 700);

  // ================================================================ Playing them
  let ac = null, out = null, room = null, muted = false, clock = null, free = false, now = 0, live = [], layers = {}, bufs = {}, most = 0;
  /* Needs a click first. A context may be handed in (a test renders one without a loudspeaker), and with it a clock. */
  function start(given, time) {
    if (ac && !given) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return !!ac; } const AC = root.AudioContext || root.webkitAudioContext; if (!given && !AC) return false;
    try { ac = given || new AC({ latencyHint: 'interactive' }); } catch (e) { ac = null; return false; }
    try {
      clock = time || (() => ac.currentTime); free = !!given; live = []; layers = {}; bufs = {}; most = 0; for (const k in last) delete last[k]; mood.s = null; mood.shout = -9; out = ac.createGain(); out.gain.value = muted ? 0 : LOUD; const press = ac.createDynamicsCompressor(), stop = ac.createWaveShaper(), trim = ac.createGain();
      press.threshold.value = -14; press.knee.value = 8; press.ratio.value = 14; press.attack.value = 0.003; press.release.value = 0.16; trim.gain.value = 0.62; // the browser makes up for the pressing by itself: taken back here
      const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 1.4; c[i] = 0.94 * tanh(x); } stop.curve = c; out.connect(press); press.connect(trim); trim.connect(stop); stop.connect(ac.destination);
      // the town around you: a short echo that far sounds get more of
      const n = (ac.sampleRate * 1.3) | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch), R = dice(99 + ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; y += (0.42 - 0.3 * min(1, t)) * (R() * 2 - 1 - y); d[i] = t < 0.018 ? 0 : y * exp(-t * 5.2); } } const cv = ac.createConvolver(), g = ac.createGain(); cv.buffer = ir; g.gain.value = 0.8; cv.connect(g); g.connect(out); room = cv;
    } catch (e) { ac = null; return false; }
    if (ac.resume && !free && ac.state === 'suspended') { const r = ac.resume(); if (r && r.catch) r.catch(() => {}); } return true;
  }
  function buffer(name, i) { const k = name + i; if (!bufs[k]) { const d = sound(name, i), b = ac.createBuffer(1, d.length, d.rate); b.copyToChannel ? b.copyToChannel(d, 0) : b.getChannelData(0).set(d); bufs[k] = b; } return bufs[k]; }
  const turn = {}, last = {};
  /* Not more often than every `gap` seconds. */
  const again = (k, gap) => { if (now - (last[k] === undefined ? -9 : last[k]) < gap) return false; last[k] = now; return true; };
  /* Is there room for one more? Something that matters less has to stop for something that matters more. */
  function roomFor(p) {
    live = live.filter((v) => v.end > now); const n = Object.keys(layers).length; if (live.length + n < VOICES) return true; let w = null; for (const v of live) if (v.p < p && (!w || v.p < w.p || (v.p === w.p && v.end < w.end))) w = v; if (!w) return false;
    try { w.g.gain.cancelScheduledValues(now); w.g.gain.setTargetAtTime(0, now, 0.008); w.src.stop(now + 0.04); } catch (e) { /* it had ended by itself */ } live.splice(live.indexOf(w), 1); return true;
  }
  /* One sound. vol 0..1, pan -1..1, rate 1 is as made, dull: how much of the top is lost (0..1), wet: how much echo, p: how much it matters, late: seconds from now. */
  function one(name, vol, o) {
    if (vol < 0.012 || !roomFor(o.p || 0)) return null; const n = BANK[name][0], i = (turn[name] = ((turn[name] || 0) + 1 + (n > 2 ? (Math.random() * (n - 1)) | 0 : 0)) % n), b = buffer(name, i), rate = (o.rate || 1) * (0.95 + Math.random() * 0.1), t = now + (o.late || 0), src = ac.createBufferSource(), g = ac.createGain(); let end = g;
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = min(1, vol); src.connect(g); if (o.dull > 0.03) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = max(260, 9000 * (1 - o.dull) ** 2.2); end.connect(f); end = f; } if (o.pan && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = clamp(o.pan, -1, 1); end.connect(q); end = q; } end.connect(out); if (o.wet > 0.02) { const w = ac.createGain(); w.gain.value = o.wet; end.connect(w); w.connect(room); }
    const len = b.duration / rate; src.start(t); src.stop(t + len + 0.02); if (!free) src.onended = () => { end.disconnect(); g.disconnect(); }; const v = { end: t + len, p: o.p || 0, g, src }; live.push(v); most = max(most, live.length + Object.keys(layers).length); return v;
  }
  /* The same, somewhere in the world. reach: how far off it is still half as loud. */
  const ear = { x: 0, y: 0, z: 0, yaw: 0 };
  function at(name, vol, f, o) {
    const q = o || {}, dx = f.x - ear.x, dy = f.y - ear.y, d = hypot(dx, dy), r = q.reach || 260, k = 1 / (1 + (d / r) ** 1.7), a = atan2(dy, dx) - ear.yaw, side = d > 4 ? sin(a) * min(1, d / 90) * 0.85 : 0, behind = d > 30 ? max(0, -cos(a)) * 0.12 : 0; if (vol * k < 0.012) return null;
    let wall = 0; if (q.walls && d > 110 && WW.geo && WW.geo.sees) wall = WW.geo.sees(ear.x, ear.y, ear.z + 60, f.x, f.y, (f.z || 0) + 60) ? 0 : 0.22; // behind a house it is duller
    return one(name, vol * k * (1 - wall), { pan: side, dull: clamp(d / (r * 12) + behind + wall, 0, 0.82), wet: clamp(d / (r * 5), 0.04, 0.55) * (q.wet === undefined ? 1 : q.wet), rate: q.rate, p: q.p, late: q.late });
  }
  /* A layer that runs on: only its loudness, place and speed change. It dies away by itself when nobody calls (the game is paused). */
  function layer(key, name, vol, pan, rate) {
    let l = layers[key]; if (!l) { if (vol < 0.004 || !roomFor(5)) return; const g = ac.createGain(), src = ac.createBufferSource(), q = ac.createStereoPanner ? ac.createStereoPanner() : null; g.gain.value = 0; src.buffer = buffer(name, 0); src.loop = true; src.connect(g); if (q) { g.connect(q); q.connect(out); } else g.connect(out); src.start(now, (now * 1.7) % src.buffer.duration); l = layers[key] = { g, src, q, idle: 0 }; }
    if (vol < 0.004) { l.idle += 1; if (l.idle > 30) { try { l.src.stop(now + 0.02); } catch (e) { /* gone */ } if (!free) l.g.disconnect(); delete layers[key]; return; } } else l.idle = 0;
    const p = l.g.gain; p.cancelScheduledValues(now); p.setTargetAtTime(min(1, vol), now, 0.18); p.setTargetAtTime(0, now + 0.8, 0.25); if (l.q && abs(l.q.pan.value - (pan || 0)) > 0.03) { l.q.pan.cancelScheduledValues(now); l.q.pan.setTargetAtTime(clamp(pan || 0, -1, 1), now, 0.15); } if (rate && abs((l.rate || 1) - rate) > 0.02) { l.rate = rate; l.src.playbackRate.setTargetAtTime(rate, now, 0.15); }
  }

  // ================================================================ Listening to the game
  const MID = { p: 3 }, mood = { s: null, step: 0, beat: 0, foot: 0, wall: 0, breath: 0, gait: 0, hour: 0, far: 4, bird: 3, drum: 0, drumN: 0, guard: {}, cart: {}, shout: 0, n: 0, x: 0, y: 0, z: 0 };
  /* What is under your paws? */
  function under(p) {
    const w = WW.geo && WW.geo.world; if (!w) return 'stone'; if (p.wet) return 'water'; WW.geo.floorAt(p.x, p.y, p.z + 2); const o = WW.geo.on;
    if (o && o.kind) { if (o.soft || o.kind === 'hay') return 'thatch'; if (o.kind === 'house') { const h = w.houses && w.houses[o.h]; return o.roof === 'flat' ? 'stone' : h && h.tile ? 'stone' : 'thatch'; } if (/barn|shed|awning/.test(o.kind)) return o.roof ? 'thatch' : 'wood'; if (/cart|crate|jetty|ship|castle|mast|nest|stall|bench|fence|plank|scaffold|ladder|tree|log|board|beam|table|deck|pitwall|balcony|barrel/.test(o.kind)) return 'wood'; return 'stone'; }
    const L = WW.LAND || { WEST: 6200 }; return p.x < L.WEST - 500 ? 'grass' : p.x < L.WEST ? 'dirt' : 'stone';
  }
  const foot = (p, vol, rate) => { const g = under(p); one(g, vol * { stone: 0.34, wood: 0.42, thatch: 0.26, grass: 0.3, water: 0.5, dirt: 0.34 }[g], { rate: rate * (p.form === 'wolf' ? 0.92 - p.size * 0.07 : 1.12), p: 2, wet: 0.05, pan: (mood.step & 1 ? 0.07 : -0.07) }); };
  const wolf = (s) => s.player.form === 'wolf', WHO = (id) => 0.86 + ((id * 37) % 29) / 100; // everybody has a pitch of their own
  /* What to do for each thing that can happen. */
  const ON = {
    jump: (f, s) => { const h = f.high || 0; one(h > 0.3 ? 'leap' : 'hop', 0.2 + 0.4 * h, { p: 3, rate: 1.1 - 0.2 * h }); foot(s.player, 0.7 + h, 0.9); if (h > 0.3) one(wolf(s) ? 'effort' : 'grunt', 0.16 + 0.26 * h, MID); },
    land: (f, s) => { const v = clamp((f.v || 200) / 800, 0.1, 1); foot(s.player, 0.8 + v, 0.85); if (v > 0.25) one('thump', (f.soft ? 0.25 : 0.6) * v, { p: 3, rate: (f.soft ? 0.8 : 1) * (1 - 0.06 * s.player.size), wet: 0.1 }); if (v > 0.6 && !f.soft) one(wolf(s) ? 'effort' : 'grunt', 0.3 * v, MID); if (f.soft) one('thatch', 0.4, MID); },
    skid: () => { if (again('skid', 0.17)) one('skid', 0.2, { p: 2 }); }, grab: (f, s) => { one(wolf(s) ? 'claw' : 'dirt', 0.36, MID); one('thump', 0.16, MID); }, up: (f, s) => { one(wolf(s) ? 'claw' : 'dirt', 0.18, { p: 2, rate: 0.85 }); one('hop', 0.12, { p: 2 }); }, drop: () => one('claw', 0.2, { p: 2, rate: 0.7 }),
    dodge: (f, s) => { one('hop', 0.34, { p: 3, rate: 1.15 }); foot(s.player, 0.9, 1.1); }, miss: () => { if (again('miss', 0.2)) one('swipe', 0.3, { p: 3, rate: 0.8 }); }, splash: (f) => { at('water', 0.8, f, { p: 3, rate: 0.7 }); at('water', 0.5, f, { p: 2, rate: 1.1, late: 0.07 }); },
    swing: (f) => { if (/bite|slam|spin|uproot/.test(f.kind)) { one('sweep', 0.4, { p: 3, late: 0.12 }); one('snarl', 0.34, MID); } else if (/pounce|drop|lunge/.test(f.kind)) { one('leap', 0.36, { p: 3, rate: 1.15 }); one('snarl', 0.36, { p: 3, rate: 1.1 }); } else { one('swipe', 0.36, { p: 3, rate: 1.05 - 0.09 * (f.n || 0) }); if (f.n === 2) one('effort', 0.26, MID); } },
    chomp: (f) => { at('crunch', f.beat === 'rip' ? 0.6 : 0.45, f, { p: 3, rate: f.beat === 'rip' ? 0.8 : 1 }); one('snarl', f.beat === 'shake' ? 0.4 : 0.2, MID); }, shake: () => one('snarl', 0.36, MID), slam: (f) => at('crash', 0.6, f, { p: 3, rate: 0.7 }),
    hit: (f) => { at('slap', f.heavy ? 0.85 : 0.6, f, { p: 3, rate: f.heavy ? 0.78 : 1.05 }); if (f.heavy) at('thump', 0.5, f, { p: 3 }); if (f.who === 'guard') at('clang', 0.08, f, { p: 1, rate: 1.7 }); if (f.who === 'guard' || f.who === 'person') at('gasp', 0.24, f, { p: 2, rate: WHO(f.id || 1) }); }, clang: (f) => at('clang', 0.7, f, { p: 3, wet: 1.4 }),
    kill: (f) => { at('thump', 0.45, f, { p: 3, rate: 0.85, late: 0.3 }); }, bite: (f) => { if (again('bite', 0.14)) at('crunch', 0.36, f, { p: 3 }); }, eat: (f, s) => { one('effort', 0.24, MID); void s; }, snatch: (f) => { at('wings', 0.36, f, { p: 3 }); at('crunch', 0.5, f, { p: 3 }); one('snarl', 0.2, MID); },
    hurt: (f, s) => { if (!again('hurt', 0.15)) return; one('thump', 0.5, MID); one(wolf(s) ? 'yelp' : 'grunt', clamp(0.3 + (f.n || 10) / 90, 0, 0.6), MID); }, dead: (f, s) => { one('sink', 0.55, MID); one(wolf(s) ? 'yelp' : 'grunt', 0.4, { p: 3, rate: 0.7, late: 0.05 }); },
    change: (f) => { one('swellup', 0.42, { p: 3, rate: f.to === 'man' ? 0.8 : 1.05 }); one('snarl', 0.3, { p: 3, rate: 0.85, late: 0.25 }); one('claw', 0.14, { p: 2, rate: 0.6, late: 0.6 }); }, changed: (f) => { if (f.to === 'wolf') { one('howl', 0.62, { p: 4, wet: 0.5 }); mood.far = min(mood.far, 3.4); } else one('pant', 0.4, MID); }, grow: () => { one('swellup', 0.5, MID); one('roar', 0.34, { p: 3, rate: 1.1, late: 0.5 }); },
    hungry: () => one('gut', 0.6, MID), rage: () => { one('roar', 0.7, { p: 4, wet: 0.3 }); one('howl', 0.4, { p: 3, rate: 0.86, late: 1.1, wet: 0.5 }); }, calm: () => { one('pant', 0.5, MID); one('pant', 0.4, { p: 3, late: 0.5, rate: 0.85 }); one('sink', 0.2, MID); },
    scream: (f) => { if (again('scream', 0.12)) at('scream', 0.5, f, { p: 2, reach: 420, walls: true, rate: 0.9 + Math.random() * 0.25 }); }, spotted: (f) => call('shout', 0.62, f, 0.3), losing: (f) => call('lose', 0.5, f, 0.5),
    windup: (f) => { at('ready', f.boss ? 0.6 : 0.46, f, { p: 3, rate: f.boss ? 0.72 : 1 }); }, strike: (f) => { if (f.kind === 'bow') at('twang', 0.6, f, { p: 3, reach: 500 }); else { at('sweep', 0.5, f, { p: 3, rate: f.kind === 'bill' ? 1.15 : 0.8 }); if (/slam|charge/.test(f.kind)) at('crash', 0.5, f, { p: 3, rate: 0.7 }); } },
    boss: (f) => { mood.drumN = 0; mood.drum = 0; one('drum', 0.7, { p: 4, wet: 0.4 }); if (f.kind === 'hunter') at('horn', 0.5, f, { p: 3, reach: 900 }); else if (f.kind === 'bear') at('roar', 0.7, f, { p: 3, reach: 700, rate: 0.8 }); else at('clang', 0.5, f, { p: 3, reach: 700, rate: 0.5 }); }, crash: (f) => at('crash', 0.75, f, { p: 3, reach: 420 }),
    flap: (f) => { if (again('flap', 0.08)) at('wings', 0.36, f, { p: 1, rate: 0.9 + Math.random() * 0.3 }); }, scurry: (f) => at('scurry', 0.26, f, { p: 1 }), bell: () => toll(0.55, 0), dawn: () => { for (let i = 0; i < 5; i++) toll(0.7 - i * 0.05, i * 0.62, i % 2 ? 1.19 : 1); one('cock', 0.3, { p: 2, late: 2.6, wet: 0.5, dull: 0.35, pan: -0.5 }); },
  };
  ON.bowl = (f) => { if (f.who === 'guard') at('thump', 0.6, f, { p: 3, rate: 0.9 }); one('effort', 0.24, MID); }; ON.level = (f) => one('snarl', 0.12 + 0.08 * f.n, { p: 3, rate: 1.15 - 0.12 * f.n });
  ON.growl = () => one('snarl', 0.3, MID); ON.howl = () => one('howl', 0.6, { p: 4, wet: 0.5 });
  /* A guard calls out, and not two at the same moment. */
  function call(name, vol, f, gap) { if (now - mood.shout < (gap || 0.25)) return; mood.shout = now; at(name, vol, f, { p: 2, reach: 420, walls: true, rate: WHO(f.id || ((f.x | 0) % 50)) }); }
  /* The church: heard all over the town, from where it stands. */
  function toll(vol, late, rate) { const S = WW.geo && WW.geo.world && WW.geo.world.spots.church, d = S ? hypot(S.x - ear.x, S.y - ear.y) : 1500, a = S ? sin(atan2(S.y - ear.y, S.x - ear.x) - ear.yaw) : 0; one('bell', vol * clamp(1.05 - d / 9000, 0.3, 1), { p: 3, pan: a * 0.6, dull: clamp(d / 12000, 0, 0.6), wet: 0.35, late, rate: (rate || 1) / 1 }); }

  /* Feet, claws and breath follow how far you have really come. */
  function you(s, p) {
    const m = mood, d = hypot(p.x - m.x, p.y - m.y), up = abs(p.z - m.z); m.x = p.x; m.y = p.y; m.z = p.z; if (d > 60 || up > 60) return; const beast = wolf(s), wall = p.state === 'climb' || p.state === 'hang';
    if (wall) { m.wall += d + up; if (m.wall > (beast ? 46 : 60)) { m.wall = 0; m.step++; one('claw', 0.2 + min(0.12, up * 0.03), { p: 2, rate: 0.85 + Math.random() * 0.3, pan: m.step & 1 ? 0.15 : -0.15 }); } }
    else if (p.ground && p.state !== 'change') {
      const v = p.speed || d * 60; m.foot += d; const run = beast && p.low > 0.5 && WW.running(p), quiet = p.crouch > 0.5 ? 0.35 : 1;
      if (run) { const L = 78 + v * 0.23, G = [0, 0.13, 0.5, 0.64]; while (m.foot >= L * G[m.gait] && m.gait < 4) { foot(p, quiet * (m.gait === 0 || m.gait === 2 ? 0.85 : 0.55) * clamp(v / 380, 0.4, 1.1), m.gait > 1 ? 0.94 : 1.06); m.gait++; m.step++; } if (m.foot >= L) { m.foot -= L; m.gait = 0; } }
      else { m.gait = 0; const L = beast ? 62 + v * 0.07 : 36 + v * 0.18; if (m.foot > L) { m.foot = 0; m.step++; foot(p, quiet * clamp(0.35 + v / (beast ? 420 : 260), 0.3, 1), 1); } }
    }
    const spent = p.tired ? 1 : clamp((38 - p.stamina) / 38, 0, 1); if (spent > 0.05 && !p.eat && !s.over) { if (now > m.breath) { m.breath = now + (beast ? 0.24 : 0.42) - spent * 0.05; m.n++; one('pant', (beast ? 0.2 : 0.14) * (0.35 + 0.65 * spent), { p: 2, rate: (beast ? 0.9 : 1.15) * (m.n & 1 ? 1 : 0.93) }); } }
  }
  /* Guards say how much they know: a rising "hm?", a shout, and a long falling one when you are gone. */
  function watch(s) {
    const G = mood.guard; for (const o of s.guards) { const was = G[o.id], q = o.mode; if (was === q) continue; G[o.id] = q; if (was === undefined || o.hp <= 0 || abs(o.x - ear.x) + abs(o.y - ear.y) > 2600) continue;
      if (q === 'wary') call('notice', 0.44, o); else if (q === 'search') { if (was === 'chase' || was === 'attack') call('lose', 0.52, o, 0.4); else call('wonder', 0.5, o); } else if (q === 'chase' && was !== 'attack' && was !== 'down') call('shout', 0.62, o, 0.2); else if ((q === 'patrol' || q === 'back' || q === 'post') && (was === 'search' || was === 'wary')) call('quit', 0.42, o); }
    // in a chase they keep shouting to one another, higher the closer they are
    if (now - mood.shout > 1.5 + mood.n % 3 * 0.5) { let b = null, bd = 1400; for (const o of s.guards) if (o.mode === 'chase' && o.hp > 0) { const d = hypot(o.x - ear.x, o.y - ear.y); if (d < bd && Math.random() < 0.6) { bd = d; b = o; } } if (b) { mood.n++; mood.shout = now; at('shout', 0.46, b, { p: 2, reach: 420, walls: true, rate: WHO(b.id) * (1.1 - bd / 8000) }); } }
  }
  /* Everything that is simply there: wind, water, people, carts, animals, bells, the pit of your stomach. Ten times a second. */
  function around(s, p) {
    const w = WW.geo && WW.geo.world, night = s.mode === 'night', wood = clamp(((WW.LAND ? WW.LAND.WOOD : 5400) - p.x) / 900, 0, 1), town = 1 - clamp((6200 - p.x) / 500, 0, 1), high = clamp((p.z - 90) / 420, 0, 1), L = WW.LAND || { QUAY: 10860 };
    layer('wind', '~wind', (night ? 0.055 : 0.032) + 0.09 * high + 0.035 * wood + clamp(p.speed / 440 - 0.5, 0, 0.6) * 0.09, 0, 0.9 + 0.25 * high);
    if (w && w.streamX) { const bx = w.streamX(p.y) - p.x, by = L.QUAY - p.y, pond = w.POND ? hypot(p.x - w.POND.x, p.y - w.POND.y) - w.POND.r : 9999, brook = min(abs(bx), max(0, pond)), river = max(0, by), v = 0.17 / (1 + (brook / 230) ** 2) + 0.11 / (1 + (river / 420) ** 2), a = river < brook ? PI / 2 : bx > 0 ? 0 : PI; layer('water', '~water', v, sin(a - ear.yaw) * 0.6 * clamp(min(brook, river) / 200, 0, 1), river < brook ? 0.72 : 1.05); }
    let near = 0, mx = 0, my = 0; for (const o of s.people) { const dx = o.x - p.x, dy = o.y - p.y, d = abs(dx) + abs(dy); if (d > 1300 || o.hp <= 0 || o.mode === 'in' || o.mode === 'flee') continue; const k = 1 / (1 + (d / 420) ** 2); near += k; mx += dx * k; my += dy * k; }
    const M = w && w.spots.market, dm = M ? hypot(M.x - p.x, M.y - p.y) : 9e3, hum = night ? 0.004 * near : 0.013 * min(near, 14) + 0.16 / (1 + (dm / 900) ** 2.4); layer('crowd', '~crowd', min(0.24, hum), near > 0.2 ? sin(atan2(my, mx) - ear.yaw) * 0.3 : 0, 1); layer('insects', '~insects', night ? 0.022 * max(wood, (1 - town) * 0.8) : 0, 0.2);
    // hunger: first the heart, then a drone under everything, and in a rage the wild layer on top
    const h = night ? clamp((p.hunger - 52) / 48, 0, 1) : 0, hurt = p.hp > 0 ? clamp(0.35 - p.hp / (WW.maxHp ? WW.maxHp(p) : 100), 0, 0.35) * 2 : 0, r = p.rage ? 1 : 0; layer('drone', '~drone', s.over ? 0 : 0.17 * h * h + 0.12 * r, 0, 1 + 0.12 * r); layer('wild', '~wild', s.over ? 0 : 0.17 * r, 0, 1);
    if ((h > 0.05 || hurt > 0.05 || r) && !s.over && now > mood.beat) { const k = max(h, hurt, r); mood.beat = now + 1.05 - 0.55 * k; one('beat', 0.16 + 0.4 * k, { p: 3 }); }
    carts(s, p);
    // the drum while something big is after you
    const boss = s.bosses.find((o) => o.hp > 0 && (o.mode === 'fight' || o.mode === 'strike')); if (boss && !s.over) { if (mood.drum < now - 1) mood.drum = now; while (mood.drum < now + 0.12) { const n = mood.drumN++ % 8, k = [1, 0, 0.5, 0.62, 0.9, 0, 0.55, 0][n]; if (k) one('drum', 0.44 * k, { p: 3, late: max(0, mood.drum - now), rate: n === 3 || n === 6 ? 1.22 : 1, wet: 0.14 }); mood.drum += 0.36 - 0.09 * (1 - boss.hp / (boss.max || boss.hp)); } }
    if (night) { const k = floor((s.night.t / s.night.length) * 6); if (k > mood.hour) { mood.hour = k; for (let i = 0; i < min(k, 5); i++) toll(0.46, i * 1.7); } } // the night has six parts, and the bell counts them
    far(s, p, night, wood, town);
  }
  /* The two nearest carts: wheels as a layer, hoofs as they fall. */
  const two = [null, null];
  function carts(s, p) {
    two[0] = two[1] = null; let a = 1100, b = 1100; for (const c of s.carts) { const d = hypot(c.x - p.x, c.y - p.y); if (d < a) { b = a; two[1] = two[0]; a = d; two[0] = c; } else if (d < b) { b = d; two[1] = c; } }
    for (let i = 0; i < 2; i++) { const c = two[i], d = i ? b : a; if (!c) { if (layers['cart' + i]) layer('cart' + i, '~cart', 0, 0); continue; } const v = abs(c.v || 0), k = 1 / (1 + (d / 210) ** 1.9), side = sin(atan2(c.y - p.y, c.x - p.x) - ear.yaw) * min(1, d / 90); layer('cart' + i, '~cart', min(0.26, 0.2 * k * clamp(v / 80, 0, 1.6)), side * 0.8, clamp(0.75 + v / 260, 0.75, 1.5));
      const q = mood.cart[c.key] || (mood.cart[c.key] = { d: 0, n: 0 }); q.d += v * 0.1; const L = v > 140 ? 46 : 23; if (q.d > L) { q.d %= L; q.n++; at('hoof', (v > 140 ? 0.4 : 0.28) * (q.n & 1 ? 1 : 0.75), { x: c.x + cos(c.a) * 100, y: c.y + sin(c.a) * 100, z: 0 }, { p: 1, reach: 240 }); if (v > 140) at('hoof', 0.3, c, { p: 1, reach: 240, late: 0.09 }); if (q.n % 11 === 0) at('creak', 0.12, c, { p: 0 }); } }
  }
  /* Now and then something far off: dogs, an owl, a gull, a hammer, small birds. */
  function far(s, p, night, wood, town) {
    const R = Math.random; mood.far -= 0.1; if (mood.far < 0) { mood.far = night ? 7 + R() * 14 : 5 + R() * 9; const a = R() * TAU, o = { pan: sin(a) * 0.8, dull: 0.42 + R() * 0.2, wet: 0.5, p: 0 }; if (night) { if (R() < 0.3 + 0.5 * town) one('dogs', 0.10 + R() * 0.07, Object.assign(o, { rate: 0.8 + R() * 0.45 })); else one('owl', 0.10, o); } else if (p.y > 9400 && R() < 0.7) one('gull', 0.09 + R() * 0.05, Object.assign(o, { dull: 0.2 })); else if (town > 0.5) one(R() < 0.6 ? 'hammer' : 'dogs', 0.06, o); else one('cock', 0.05, o); }
    mood.bird -= 0.1; if (mood.bird < 0) { mood.bird = 1.2 + R() * 3; let b = null, bd = 1300; for (const o of s.animals) if (o.kind === (night ? 'owl' : 'bird') && o.mode === 'idle' && o.hp > 0) { const d = hypot(o.x - p.x, o.y - p.y); if (d < bd && R() < 0.7) { bd = d; b = o; } } if (b) { if (!night) at('song', 0.15, b, { p: 0, reach: 380, rate: 0.85 + R() * 0.3 }); else if (R() < 0.3) at('owl', 0.3, b, { p: 1, reach: 420, rate: 0.92 + R() * 0.16 }); } }
  }
  /* Called after every step of the rules with what just happened, and where you are looking. */
  function hear(s, yaw) {
    if (!ac || muted || (!free && ac.state !== 'running')) return; const p = s.player; now = clock(); ear.x = p.x; ear.y = p.y; ear.z = p.z; ear.yaw = yaw || 0;
    if (mood.s !== s) { const fresh = !mood.s || s.time < 1; mood.s = s; mood.x = p.x; mood.y = p.y; mood.z = p.z; mood.guard = {}; if (fresh) mood.cart = {}; mood.hour = s.mode === 'night' ? floor((s.night.t / s.night.length) * 6) : 0; mood.beat = mood.breath = mood.drum = 0; mood.tick = 0; }
    try { for (const f of s.fx) { const k = ON[f.k]; if (k) k(f.x === undefined ? Object.assign({}, f, { x: p.x, y: p.y, z: p.z }) : f, s); } you(s, p); const n = mood.tick = (mood.tick + 1) % 60; if (n % 6 === 0) around(s, p); if (n % 8 === 3) watch(s); } catch (e) { if (!last.broke) { last.broke = 1; console.warn('sound: ' + e.message); } } // a game without a sound is better than no game
  }
  function toggle() { muted = !muted; if (out) { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(muted ? 0 : LOUD, ac.currentTime, 0.02); } return muted; }
  /* For somebody else's sound: one of the names above, 0..1, and -1 left to 1 right. */
  function play(name, vol, side) { if (!ac || muted || !BANK[name] || (!free && ac.state !== 'running')) return; now = clock(); one(name, vol, { pan: side || 0, p: 2 }); }
  WW.audio = { start, play, hear, toggle, isMuted: () => muted, sound, names: () => Object.keys(BANK).map((k) => [k, BANK[k][0]]), get voices() { return ac ? live.filter((v) => v.end > clock()).length + Object.keys(layers).length : 0; }, get most() { return most; }, stop() { if (ac && !free) ac.close(); ac = null; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
