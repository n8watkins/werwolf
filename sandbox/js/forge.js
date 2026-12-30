/* The forge: what the signs, the bars and the menus are made with. Loaded before view.js; it draws nothing by itself and needs nothing of the game.
 * WW.forge.relief(w, h, scale, layers, o) -> canvas. Every shape is given a height, and then the whole piece is lit: a cold light from above on the left (the moon) and a weak warm one
 * from below on the right (a lantern). Sizes in CSS pixels. A layer is { draw(g), mat, rise, bevel, sink }: draw fills the shape in white, mat is a name in MATS, rise how high it stands,
 * bevel how wide its slope is, sink: 1 cuts it in instead. A piece takes some milliseconds to make, so it is made once and kept.
 * WW.forge.bench(g) -> a bench: a place to draw such pieces, letters and small signs on a canvas, that keeps what it has made (hud.js).
 * WW.forge.icon, line -> pictures for a page: a sign, a worn line, the scratch over what is closed. */
(function (root) {
  const WW = root.WW, N = 256, M = N - 1, { min, max, sqrt, pow, floor, round, sin, cos, abs, PI, hypot } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, Math.ceil(w)); c.height = max(1, Math.ceil(h)); return c; };

  /* One tile of cloudy noise that joins at its edges, 0 to 1. Made when the first piece is. */
  let cloud = null, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function clouds() {
    const o = new Float32Array(N * N); let amp = 1;
    for (let f = 4; f <= 128; f *= 2) {
      const l = new Float32Array(f * f).map(rnd), at = (p, q) => l[(q % f) * f + (p % f)];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x * f) / N, v = (y * f) / N, i = floor(u), j = floor(v), a = smooth(0, 1, u - i), b = smooth(0, 1, v - j); o[y * N + x] += amp * mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b); }
      amp *= 0.55;
    }
    let lo = 9, hi = -9; for (const v of o) { lo = min(lo, v); hi = max(hi, v); } return o.map((v) => (v - lo) / (hi - lo));
  }
  const noise = (x, y) => { if (!cloud) cloud = clouds(); const i = floor(x), j = floor(y), a = x - i, b = y - j, p = i & M, q = (i + 1) & M, r = (j & M) * N, s = ((j + 1) & M) * N; return mix(mix(cloud[r + p], cloud[r + q], a), mix(cloud[s + p], cloud[s + q], a), b); };

  /* How far each point inside a shape is from its edge, in pixels. */
  function depth(a, w, h) {
    const BIG = 1e9, d = new Float64Array(w * h), n = max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (let i = 0; i < d.length; i++) d[i] = a[i] > 0.5 ? BIG : 0;
    const line = (o, step, len) => {
      for (let q = 0; q < len; q++) f[q] = d[o + q * step];
      let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let q = 1; q < len; q++) { let s; for (;;) { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * (q - r)); if (s > z[k] || k === 0) break; k--; } if (s > z[k]) k++; v[k] = q; z[k] = k ? s : -Infinity; z[k + 1] = Infinity; }
      k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[o + q * step] = min(BIG, (q - r) * (q - r) + f[r]); }
    };
    for (let x = 0; x < w; x++) line(x, w, h);
    for (let y = 0; y < h; y++) line(y * w, 1, w);
    const out = new Float32Array(w * h); for (let i = 0; i < out.length; i++) out[i] = d[i] >= BIG ? n : max(0, sqrt(d[i]) - 1 + min(1, a[i]));
    return out;
  }
  function blur(a, w, h, r) {
    r = max(1, Math.round(r)); let s = a; const t = new Float32Array(a.length);
    for (let k = 0; k < 2; k++) {
      const u = new Float32Array(a.length);
      for (let y = 0; y < h; y++) { let q = 0; for (let x = -r; x <= r; x++) q += s[y * w + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[y * w + x] = q / (2 * r + 1); q += s[y * w + min(w - 1, x + r + 1)] - s[y * w + max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y <= r; y++) q += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { u[y * w + x] = q / (2 * r + 1); q += t[min(h - 1, y + r + 1) * w + x] - t[max(0, y - r) * w + x]; } }
      s = u;
    }
    return s;
  }

  /* c: colour. glint: how much light it throws back, sharp: how tight. rough: how uneven. worn: what its edges wear down to, wear: how far. dirt: what gathers in its corners. */
  const MATS = {
    iron: { c: [0.082, 0.084, 0.094], glint: 0.42, sharp: 18, rough: 1.05, worn: [0.36, 0.35, 0.36], wear: 0.62, dirt: [0.04, 0.022, 0.014], rust: 0.75 },
    steel: { c: [0.3, 0.31, 0.34], glint: 0.9, sharp: 22, rough: 0.35, worn: [0.85, 0.86, 0.9], wear: 0.8, dirt: [0.06, 0.05, 0.05], rust: 0.15 },
    worn: { c: [0.15, 0.145, 0.145], glint: 0.5, sharp: 16, rough: 1.05, worn: [0.45, 0.43, 0.405], wear: 0.6, dirt: [0.045, 0.024, 0.015], rust: 0.85 },
    hide: { c: [0.2, 0.125, 0.08], glint: 0.13, sharp: 7, rough: 0.8, worn: [0.4, 0.28, 0.19], wear: 0.45, dirt: [0.05, 0.026, 0.016] },
    ink: { c: [0.035, 0.036, 0.05], glint: 0.24, sharp: 12, rough: 0.5, worn: [0.13, 0.12, 0.14], wear: 0.3, dirt: [0.02, 0.02, 0.025] },
    pit: { c: [0.022, 0.022, 0.028], glint: 0.12, sharp: 10, rough: 0.4, worn: [0.1, 0.1, 0.12], wear: 0.2, dirt: [0.01, 0.01, 0.01] },
    bone: { c: [0.8, 0.71, 0.54], glint: 0.2, sharp: 9, rough: 0.3, worn: [0.97, 0.92, 0.8], wear: 0.5, dirt: [0.27, 0.16, 0.08], grain: 1 },
    old: { c: [0.38, 0.34, 0.27], glint: 0.12, sharp: 9, rough: 0.4, worn: [0.6, 0.55, 0.45], wear: 0.4, dirt: [0.12, 0.08, 0.05], grain: 1 },
    ember: { c: [0.86, 0.3, 0.17], glint: 0.4, sharp: 14, rough: 0.2, worn: [1, 0.72, 0.5], wear: 0.6, dirt: [0.3, 0.05, 0.03] },
    vellum: { c: [0.57, 0.465, 0.315], glint: 0.03, sharp: 5, rough: 0.2, worn: [0.74, 0.64, 0.46], wear: 0.3, dirt: [0.3, 0.19, 0.1], skin: 1 },
    wax: { c: [0.5, 0.075, 0.06], glint: 0.5, sharp: 20, rough: 0.12, worn: [0.85, 0.32, 0.26], wear: 0.4, dirt: [0.16, 0.01, 0.01] },
    linen: { c: [0.47, 0.425, 0.345], glint: 0.02, sharp: 4, rough: 0.55, worn: [0.66, 0.61, 0.51], wear: 0.35, dirt: [0.17, 0.125, 0.085] },
  };
  const names = Object.keys(MATS), list = names.map((k) => MATS[k]), COLD = [0.93, 1, 1.12], WARM = [1, 0.56, 0.26], UP = [-0.46, -0.68, 0.57], LAMP = [0.74, 0.5, 0.45];

  function relief(w, h, S, layers, o = {}) {
    const W = max(1, Math.ceil(w * S)), H = max(1, Math.ceil(h * S)), n = W * H, off = (o.seed || 1) * 37.7;
    const high = new Float32Array(n), cover = new Float32Array(n), col = new Float32Array(n * 3), gl = new Float32Array(n), sh = new Float32Array(n), wr = new Float32Array(n), bump = new Float32Array(n), kind = new Uint8Array(n);
    const t = canvas(W, H), g = t.getContext('2d', { willReadFrequently: true });
    for (const l of layers) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(S, 0, 0, S, 0, 0); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; l.draw(g);
      const px = g.getImageData(0, 0, W, H).data, a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = px[i * 4 + 3] / 255;
      const d = depth(a, W, H), Q = MATS[l.mat], id = names.indexOf(l.mat), bev = max(0.6, (l.bevel || 2) * S), rise = (l.rise === undefined ? 2 : l.rise) * S * (l.sink ? -1 : 1);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const k = a[i]; if (k < 0.004) continue;
        const q = min(1, d[i] / bev), p = l.flat ? q : sqrt(1 - (1 - q) * (1 - q)); high[i] += rise * p * k; cover[i] = max(cover[i], k);
        const X = x / S + off, Y = y / S + off * 1.7, a1 = noise(X * 1.3, Y * 1.3), a2 = noise(X * 5.1 + 40, Y * 5.1), gr = Q.grain ? noise(X * 1.1, Y * 9) : 0.5, v = 0.72 + 0.56 * a1 + (a2 - 0.5) * 0.3 * Q.rough + (Q.grain ? (gr - 0.5) * 0.3 : 0);
        let r = Q.c[0] * v, e = Q.c[1] * v, b = Q.c[2] * v;
        if (Q.rust) { const u = Q.rust * smooth(0.5, 0.78, noise(X * 0.9 + 90, Y * 0.9 + 13)) * (0.5 + 0.5 * a2); r = mix(r, 0.27, u); e = mix(e, 0.13, u); b = mix(b, 0.065, u); }
        if (Q.skin) { const u = 0.75 * (1 - smooth(0, (l.burn || 5) * S * (0.5 + a1), d[i])) + 0.42 * smooth(0.52, 0.86, noise(X * 0.6 + 7, Y * 0.6)); r = mix(r, 0.36, u); e = mix(e, 0.23, u); b = mix(b, 0.12, u); }
        const c = i * 3; col[c] = mix(col[c], r, k); col[c + 1] = mix(col[c + 1], e, k); col[c + 2] = mix(col[c + 2], b, k);
        gl[i] = mix(gl[i], Q.glint * (0.55 + 0.9 * a1), k); sh[i] = Q.sharp; wr[i] = mix(wr[i], Q.wear, k); if (k > 0.5) kind[i] = id;
        bump[i] = Q.rough * ((a2 - 0.5) * 1.1 + (a1 - 0.5) * 1.6 + (gr - 0.5) * (Q.grain ? 0.8 : 0)) * S * 0.75;
      }
    }
    const soft = blur(high, W, H, 2.4 * S), out = g.createImageData(W, H), px = out.data, shade = o.shadow === 0 ? null : blur(cover, W, H, (o.shadow || 3) * S), drop = Math.round(1.5 * S), dark = o.dark === undefined ? 0.7 : o.dark;
    const at = (x, y) => { const i = clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1); return high[i] + bump[i]; };
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const a = cover[i], j = i * 4, under = shade ? dark * min(1, shade[clamp(y - drop, 0, H - 1) * W + x] * 1.25) : 0;
      if (a < 0.004) { px[j + 3] = under * 255; continue; }
      let nx = (at(x - 1, y) - at(x + 1, y)) * 0.5, ny = (at(x, y - 1) - at(x, y + 1)) * 0.5, nz = 1; const m = 1 / sqrt(nx * nx + ny * ny + 1); nx *= m; ny *= m; nz *= m;
      const Q = list[kind[i]], c = (high[i] - soft[i]) / S, ao = clamp(1 + c * 0.55, 0.25, 1.15), worn = wr[i] * smooth(0.12, 0.75, c * (0.55 + 0.9 * noise((x / S) * 2.3 + off, (y / S) * 2.3))), dirt = smooth(0.15, 1.3, -c) * 0.8;
      const k1 = max(0, nx * UP[0] + ny * UP[1] + nz * UP[2]), k2 = max(0, nx * LAMP[0] + ny * LAMP[1] + nz * LAMP[2] - 0.3), h1 = max(0, (nx * UP[0] + ny * UP[1] + nz * (UP[2] + 1)) / 1.772), h2 = max(0, (nx * LAMP[0] + ny * LAMP[1] + nz * (LAMP[2] + 1)) / 1.703);
      const s1 = pow(h1, sh[i]) * gl[i], s2 = pow(h2, sh[i] * 1.4) * gl[i], al = a + under * (1 - a);
      for (let q = 0; q < 3; q++) { let v = mix(mix(col[i * 3 + q], Q.worn[q], worn), Q.dirt[q], dirt); v = v * ao * (0.34 + 0.98 * k1 * COLD[q] + 0.85 * k2 * WARM[q]) + s1 * COLD[q] * 0.75 + s2 * WARM[q] * 0.5; px[j + q] = pow(clamp((v * a) / al, 0, 1), 0.88) * 255; }
      px[j + 3] = al * 255;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(out, 0, 0); return t;
  }

  /* What is in a bar. kind: 'wet' shines, 'brush' is laid on with a dry brush, 'dull' is neither. */
  function fill(w, h, S, c, kind, sd = 3) {
    const W = max(1, Math.ceil(w * S)), H = max(1, Math.ceil(h * S)), t = canvas(W, H), g = t.getContext('2d'), o = g.createImageData(W, H), px = o.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const v = (y + 0.5) / H, X = x / S + sd * 31, Y = y / S + sd * 17, n = noise(X * 0.9, Y * 5), f = noise(X * 3.4, Y * 14); let k, a = 1;
      if (kind === 'brush') { const e = 0.07 + 0.16 * noise(X * 1.7, sd * 9), l = 0.93 - 0.16 * noise(X * 1.5 + 60, sd * 5); a = smooth(e - 0.05, e + 0.07, v) * (1 - smooth(l - 0.07, l + 0.05, v)) * (0.8 + 0.2 * smooth(0.18, 0.42, f)); k = 0.74 + 0.5 * n - 0.14 * smooth(0.55, 1, v); }
      else k = (0.62 + 0.55 * n) * (1.25 - 1.36 * Math.abs(v - 0.42));
      const s = kind === 'wet' ? 0.55 * Math.exp(-(((v - 0.24) / 0.1) ** 2)) * (0.45 + 0.8 * n) : 0;
      for (let q = 0; q < 3; q++) px[i + q] = clamp((c[q] / 255) * k + s * (0.6 + (0.4 * c[q]) / 255), 0, 1) * 255;
      px[i + 3] = a * 255;
    }
    g.putImageData(o, 0, 0); return t;
  }

  // ---- Small signs, each drawn in a square of 24. f: filled, s: drawn as a line, w: how thick the line is. The instincts have the names they have in instincts.js. ----
  const el = (x, y, a, b) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
  const SIGNS = {
    howl: { f: 'M4 22C5 17 4.6 14 6.6 11L4.8 5.6L9.4 8.2L16 2.6L20 1.6L19 5L14.8 9L17.4 9.6L13.8 13C13.2 17 14 20 16.4 22Z' },
    hunt: { s: 'M12 21C9 17 15 14 12 10C9.5 6.5 14 5 12.5 2.5M6 20C3.6 17 8 14 5.6 10.6M18 20C15.6 17 20 14 17.6 10.6', w: 2.3 },
    stand: { f: 'M9 1.8L10.5 4H13.5L15 1.8L15.7 6.5L13.7 8.6L18 10.5L18.8 16.4L16.7 16.8L15.7 13L15.2 16L16.8 22.4H13.4L12 17.5L10.6 22.4H7.2L8.8 16L8.3 13L7.3 16.8L5.2 16.4L6 10.5L10.3 8.6L8.3 6.5Z' },
    man: { f: el(12, 4.5, 3, 3.3) + 'M8 8.8H16C17.4 9 18 10 18.3 11.2L19.6 16.2L17.4 16.8L15.8 12.6L16.4 17.4H14.9L14.6 22.6H12.6L12.3 17.4H11.7L11.4 22.6H9.4L9.1 17.4H7.6L8.2 12.6L6.6 16.8L4.4 16.2L5.7 11.2C6 10 6.6 9 8 8.8Z' },
    wind: { s: 'M3 9H14C18 9 18 3.5 14.4 3.5C12.6 3.5 12 5 12.4 6M3 13.7H18.2C22 13.7 22 19.4 18.4 19.4C16.8 19.4 16.2 18 16.6 17M3 18.4H11', w: 2.2 },
    hide: { f: 'M8 1.8L10 4H14L16 1.8L17 6L21.6 5L19 10L19.5 16L22 20.6L16.5 19L12 22.6L7.5 19L2 20.6L4.5 16L5 10L2.4 5L7 6Z' },
    shield: { f: 'M3.6 2.8H11L9.2 8L12.2 11.6L10 21.6C5.8 18.5 3.6 14 3.6 9ZM13.8 2.8H20.4V9C20.4 14 18 18.8 13.2 21.8L15.2 11L12.2 7.8Z' },
    jaws: { f: 'M2.4 10.4C4 4.5 8 2.4 12 2.4C16 2.4 20 4.5 21.6 10.4H19L17.6 14.4L16 9.8L14 9.2L12.8 12.6L11.2 9.2L8 9.8L6.4 14.4L5 10.4ZM4 14.8L5.4 16.4L7.2 14.8L8.6 18L10.4 18.2L11.8 15L13.4 18.2L15.4 18L16.8 14.8L18.6 16.4L20 14.8C19.4 19.4 16 22 12 22C8 22 4.6 19.4 4 14.8Z' },
    nose: { f: 'M2.4 5L8 4.6L10 1.6L12.2 6C15 7.4 18 9.4 21.4 10.4C22.6 11 22.2 13.6 20.6 14L15 14.9C13.6 15.3 13.4 16.5 14 17.8L9 17.2C7.6 19.4 5 21 2.4 21.6Z' },
    run: { f: 'M15 2.4C19 8.6 21.4 12 21.4 15.4C21.4 19.2 18.6 21.8 15 21.8C11.4 21.8 8.8 19.2 8.8 15.4C8.8 12 11 8.6 15 2.4Z', s: 'M2 8.6H8M1.4 13.6H5.6M2.4 18.6H7', w: 2.2 },
    paws: { f: 'M12 11.4C15.8 11.4 18.8 15 18.2 18.4C17.7 21.4 14.6 20.8 12 20.8C9.4 20.8 6.3 21.4 5.8 18.4C5.2 15 8.2 11.4 12 11.4Z' + el(4.4, 10.6, 2, 2.7) + el(9, 5.6, 2.1, 2.9) + el(15, 5.6, 2.1, 2.9) + el(19.6, 10.6, 2, 2.7) },
    carrier: { f: el(12, 3.6, 5.2, 2.1), s: 'M2 14.6L12 7.4L22 14.6M6 14V21.4H18V14', w: 2.3 },
    listener: { s: 'M6.6 9.4C6.6 4.6 9.8 2.2 13.4 2.2C17.2 2.2 19.6 5 19.2 8.8C18.8 12.2 15.6 13.4 15 16.2C14.4 19.6 13 21.8 10.4 21.8C8.2 21.8 6.8 20.4 6.8 18.2M10.4 9.6C10.4 7.2 11.8 6 13.4 6C15.2 6 15.8 7.4 15.4 9C15 10.6 12.8 11.4 12.2 14', w: 2.2 },
    hands: { f: 'M8 22.4L6.5 16.4L2.8 11.8C2.2 10.4 4 9.2 5.2 10.4L8 13L6.8 4.8C6.8 2.8 9.4 2.6 9.7 4.4L10.7 10L11 3C11.1 1.2 13.4 1.2 13.5 3L13.7 10L15 4C15.4 2.4 17.6 2.8 17.4 4.6L16.6 11L18.6 7.4C19.4 6 21.4 7 20.8 8.6L18.2 16.4L17.2 22.4Z' },
    voice: { f: 'M1.6 12C5 7.6 7 8 8.2 8.8C9.4 8 11.4 7.6 14.8 12C11.4 17.2 5 17.2 1.6 12Z', s: 'M17.2 8.6C18.7 10.8 18.7 13.2 17.2 15.4M20.4 5.8C23 9.6 23 14.4 20.4 18.2', w: 2.2 },
    back: { s: el(12, 7.6, 7.6, 5.2) + el(12, 15.6, 1.9, 2.4) + el(12, 20.6, 1.9, 2.2), w: 2.2 },
    horse: { f: 'M2.6 9.2L4.8 5.2L5.8 2.2L7.8 4.6C10.2 5.6 11.2 7.8 11.8 9.8H18C20.6 9.8 21.8 12 21.8 15.2H20.3L19.9 13.4L19.5 21.8H16.8L16.2 15.8H10.8L10.2 21.8H7.4L7.2 13C6.8 11 6.6 10 6.4 9.2L4.2 10.8Z' },
    belly: { f: 'M6.8 1.2H11C11 4 11.3 5.4 12 6.4C13 4.2 15.2 2.8 17.4 3.3C20.9 4.1 22.8 8 22.3 12.6C21.7 18.2 17.4 22.2 12.2 21.8C9.6 21.6 8 20.4 6.8 20.2C6 20.2 5.8 21 5.8 22.8H1.5C1.2 18.2 2.9 15.7 6.2 15.7C8.6 15.7 10.4 15.9 11 14.2C11.5 12.6 9.2 10.6 7.9 7.4C7.1 5.4 6.8 3.4 6.8 1.2Z' },
    bleed: { f: 'M12 1.8C16.4 8 18.8 11.6 18.8 15.2A6.8 6.8 0 0 1 5.2 15.2C5.2 11.6 7.6 8 12 1.8ZM8 15C8 17.4 9.6 19.2 11.8 19.4L11.8 17.6C10.6 17.2 9.8 16.4 9.8 15Z' },
    lungs: { f: 'M10.4 9C10.4 6.8 8.8 6.2 7.4 7.8C4.4 11.2 2.2 15.6 2.4 19C2.6 21.8 5 22 7 20.8C9.6 19.2 10.4 17.6 10.4 14.6ZM13.6 9C13.6 6.8 15.2 6.2 16.6 7.8C19.6 11.2 21.8 15.6 21.6 19C21.4 21.8 19 22 17 20.8C14.4 19.2 13.6 17.6 13.6 14.6Z', s: 'M12 2V11', w: 2.2 },
    lantern: { f: 'M12 3.6L21 9.6H3ZM5 10.8H19L16.8 21H7.2ZM7.5 12.7L8.9 19.2H15.1L16.5 12.7ZM12 12.6C13.9 14.8 14.3 16.6 13.4 18.6H10.6C9.7 16.6 10.1 14.8 12 12.6Z', s: 'M10.2 2.9a1.8 1.8 0 1 1 3.6 0M8.6 22.8H15.4', w: 1.5 },
    reek: { f: 'M12 9.6C15 13.6 16.8 15.8 16.8 18.2A4.8 4.8 0 0 1 7.2 18.2C7.2 15.8 9 13.6 12 9.6Z', s: 'M4.6 14C2.8 11 6.4 8.6 4.6 5.4M19.4 14C17.6 11 21.2 8.6 19.4 5.4M12 6.8C10.6 5 13.2 3.8 12 1.8', w: 2.1 },
    wet: { f: 'M7 1.8C9.2 5.2 10.4 7 10.4 8.8A3.4 3.4 0 0 1 3.6 8.8C3.6 7 4.8 5.2 7 1.8ZM17.4 4.8C19.6 8.2 20.8 10 20.8 11.8A3.4 3.4 0 0 1 14 11.8C14 10 15.2 8.2 17.4 4.8ZM9.8 12.4C12 15.8 13.2 17.4 13.2 19.2A3.4 3.4 0 0 1 6.4 19.2C6.4 17.4 7.6 15.8 9.8 12.4Z' },
    dog: { f: 'M2.4 11L7.6 7.6L8.4 3.4C11 2.6 13 4 13.6 6.4C17.4 7.6 19.8 10.4 20.4 14L21.8 22H11.8L10.8 17.8C8.4 18.2 5.8 17.6 4 16L7.6 14.4L2.6 13.6ZM9.2 9.4A1.1 1.1 0 1 0 11.4 9.4A1.1 1.1 0 1 0 9.2 9.4Z' },
    glove: { f: 'M6.4 22.6L6.8 17.8L3 12.4C2.2 10.8 4.2 9.6 5.4 10.9L7.6 13.2L6.7 5.2C6.6 3.4 9 3.1 9.3 4.9L10.2 10L10.5 3C10.6 1.3 13 1.3 13.1 3L13.3 10L14.6 4C15 2.4 17.2 2.8 17 4.5L16.2 11L17.9 8C18.7 6.7 20.6 7.6 20 9.1L17.4 16.4L17.2 17.8L18.8 22.6ZM7.4 18.8L7.2 20.2H17.5L17.1 18.8Z' },
    sun: { f: el(12, 12, 4.6, 4.6), s: 'M12 1.8V4.4M12 19.6V22.2M1.8 12H4.4M19.6 12H22.2M4.8 4.8L6.6 6.6M17.4 17.4L19.2 19.2M4.8 19.2L6.6 17.4M17.4 6.6L19.2 4.8', w: 2 },
    moon: { f: 'M15.5 2.4C9 2.8 4.6 7 4.6 12.4C4.6 17.8 9 21.8 15 21.6C17 21.6 18.6 21 20 20C14.6 19.4 11.4 16.4 11.4 11.8C11.4 7.8 13 4.4 15.5 2.4Z' },
    gashes: { f: 'M8.2 1.8C9.8 8.6 7.8 15.4 2.4 21.6C4.2 15 5.6 8.4 8.2 1.8ZM15 1.4C16.8 9 14.4 16.2 8.4 22.8C10.4 15.6 12 8.6 15 1.4ZM21.8 2.6C23.2 9 21.2 15.2 15.6 21C17.4 14.8 19 8.8 21.8 2.6Z' },
    wolf: { f: 'M3 2.4L8.6 6.4C10.6 5.6 13.4 5.6 15.4 6.4L21 2.4L20.4 10.4L22 14L18 15.2L14.8 21.6H9.2L6 15.2L2 14L3.6 10.4ZM7 11.4L10.4 13.6L8.2 14ZM17 11.4L13.6 13.6L15.8 14ZM10.4 18L12 19.4L13.6 18Z' },
  };
  const paths = {}, pathOf = (k) => paths[k] || (paths[k] = { f: SIGNS[k].f && new Path2D(SIGNS[k].f), s: SIGNS[k].s && new Path2D(SIGNS[k].s), w: SIGNS[k].w });
  /* Draws a sign with its middle at (x, y), r from the middle to the edge, in whatever colour is set. */
  function sign(g, k, x, y, r) { const p = pathOf(k); g.save(); g.translate(x - r, y - r); g.scale(r / 12, r / 12); if (p.f) g.fill(p.f, 'evenodd'); if (p.s) { g.lineWidth = p.w; g.lineCap = g.lineJoin = 'round'; g.stroke(p.s); } g.restore(); }

  // ---- Shapes for the layers of a piece ----
  /* A hammered edge: a box whose sides are not quite straight. */
  const jag = (q, l, t, r, b, n, sd) => { const j = (i) => (noise(i * 7.3 + sd * 11, sd * 5) - 0.5) * n; q.beginPath(); q.moveTo(l, t + j(1)); const s = max(4, round((r - l) / 13)); for (let i = 1; i <= s; i++) q.lineTo(l + ((r - l) * i) / s, t + j(i + 2)); for (let i = s; i >= 0; i--) q.lineTo(l + ((r - l) * i) / s, b + j(i + 60)); q.closePath(); q.fill(); };
  const slab = (q, x, y, w, h, r) => { r = max(0, min(r, w / 2, h / 2)); q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); q.fill(); };
  const ring = (q, x, y, r) => { q.beginPath(); q.arc(x, y, r, 0, 7); q.fill(); };
  /* A worn line, thin at both ends. t: how thick */
  const worn = (q, w, mid, t) => { const n = 80, e = (i) => pow(max(0, sin((PI * i) / n)), 0.5); q.beginPath(); for (let i = 0; i <= n; i++) q.lineTo(3 + ((w - 6) * i) / n, mid - t * e(i) * (0.6 + 0.9 * noise(i * 0.7, 3))); for (let i = n; i >= 0; i--) q.lineTo(3 + ((w - 6) * i) / n, mid + t * e(i) * (0.6 + 0.9 * noise(i * 0.7, 9))); q.closePath(); q.fill(); };
  /* A rip with iron lips: as thick all along, torn at the left end, a claw at the right one. lip: how much iron there is above and below, bow: how far it bends. */
  function torn(o, len, h, sd) {
    const { lip, bow } = o, mid = (u) => -sin(clamp(u, 0, 1) * PI) * bow * h, rag = (x, k) => (noise(x * 1.5 + sd * 31, sd * 9 + k) - 0.5) * 0.4 + (noise(x * 5 + sd * 13, sd * 5 + k) - 0.5) * 0.22, L = h * 2.5;
    const run = (q, a, b, half, end) => { const n = max(8, round((b - a) / 3)); q.beginPath(); for (let i = 0; i <= n; i++) { const x = mix(a, b, i / n); q.lineTo(x, mid(x / len) - half(x) * (1 + rag(x, 3))); } if (end) end(q); for (let i = n; i >= 0; i--) { const x = mix(a, b, i / n); q.lineTo(x, mid(x / len) + half(x) * (1 + rag(x, 40))); } if (end) for (const [x, y] of [[-h * 0.1, 0.42], [-h * 1.05, 0.36], [-h * 0.3, 0.12], [-h * 1.5, -0.12], [-h * 0.35, -0.26], [-h * 0.8, -0.5]]) q.lineTo(x, mid(0) + y * h); q.closePath(); q.fill(); };
    return { mid, tail: L, outer: (q) => run(q, 0, len + 2, () => h / 2, (z) => { const c = mid(1); z.lineTo(len + 2, c - h * 0.52); z.bezierCurveTo(len + L * 0.42, c - h * 0.62, len + L * 0.82, c - h * 0.16, len + L, c + h * 0.62); z.bezierCurveTo(len + L * 0.66, c + h * 0.3, len + L * 0.36, c + h * 0.42, len + 2, c + h * 0.5); }), inner: (q) => run(q, 0.5, len, (x) => (h / 2 - lip) * min(1, 0.4 + x / h, 0.5 + ((len - x) / h) * 1.2)) };
  }

  // ---- The bench ----
  const SMALLEST = 13, SAID = 90; // no letter is smaller than this many pixels; so many lines of letters are kept
  /* X.size(w, h, S): the canvas is w by h CSS pixels, S pixels for each of them. Everything after that is said in CSS pixels. X.k: how large things are on a screen of this size, X.m: how far they keep from its edge.
   * X.log: what was drawn since X.begin, and where, so that others can keep clear of it. */
  function bench(g) {
    const X = { g, W: 1, H: 1, S: 1, k: 1, m: 10, log: [], made: 0 }; let kept = new Map(), said = new Map(), laid = new Map(), widths = new Map(), ruler = null; const alpha = [1], top = () => alpha[alpha.length - 1];
    X.fade = (a, f) => { a = clamp(a, 0, 1); if (a < 0.01) return; alpha.push(top() * a); X.g.globalAlpha = top(); f(); alpha.pop(); X.g.globalAlpha = top(); };
    X.n = (v, least = 0) => max(least, v * X.k);
    X.px = (v) => max(SMALLEST, round(v * X.k));
    /* A picture made once: key names it, make() draws it. */
    X.pic = (key, make) => { let c = kept.get(key); if (!c) { X.made++; kept.set(key, (c = make())); } return c; };
    X.piece = (key, w, h, layers, o) => X.pic(key, () => relief(w, h, X.S, layers(), o));
    X.free = (key, w, h, draw) => X.pic(key, () => { const c = canvas(w * X.S, h * X.S), q = c.getContext('2d'); q.scale(X.S, X.S); draw(q); return c; });
    X.put = (c, x, y) => X.g.drawImage(c, x, y, c.width / X.S, c.height / X.S);
    /* The part of a picture from x0 to x1 */
    X.part = (c, x, y, x0, x1) => { const S = X.S, a = clamp(x0 * S, 0, c.width), b = clamp(x1 * S, 0, c.width); if (b - a > 0.5) X.g.drawImage(c, a, 0, b - a, c.height, x + a / S, y, (b - a) / S, c.height / S); };

    /* Letters. o: f family, px, w weight, al 'l' 'c' 'r', c colour, halo colour round them, mat: made of something. y is the middle of the line. Gives the width. */
    X.wide = (s, o) => { const f = `${o.w || 400} ${o.px}px ${o.f}`, k = f + s; let w = widths.get(k); if (w === undefined) { if (!ruler) ruler = canvas(1, 1).getContext('2d'); ruler.font = f; w = ruler.measureText(s).width; if (widths.size > 400) widths.clear(); widths.set(k, w); } return w; };
    X.text = (s, x, y, o) => {
      const px = o.px, pad = round(px * 0.55 + 3), key = ['t', s, o.f, px, o.w, o.c, o.halo, o.mat].join('|'), w = X.wide(s, o), h = px * 1.5, put = (q) => { q.font = `${o.w || 400} ${px}px ${o.f}`; q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillText(s, pad, pad + px * 1.08); };
      let c = said.get(key); if (c) { said.delete(key); said.set(key, c); } else {
        if (said.size > SAID) said.delete(said.keys().next().value);
        if (o.mat) { X.made++; c = relief(w + pad * 2, h + pad * 2, X.S, [{ draw: put, mat: o.mat, rise: px * 0.055, bevel: px * 0.06 }], { shadow: px * 0.09, dark: 0.85, seed: 5 }); }
        else { c = canvas((w + pad * 2) * X.S, (h + pad * 2) * X.S); const q = c.getContext('2d'); q.scale(X.S, X.S); if (o.halo !== null) { q.shadowColor = o.halo || 'rgba(5,5,9,.95)'; q.shadowBlur = px * 0.32 * X.S; q.fillStyle = o.halo || 'rgba(5,5,9,.9)'; put(q); put(q); q.shadowBlur = 2 * X.S; put(q); q.shadowBlur = 0; q.shadowColor = 'transparent'; } q.fillStyle = o.c || '#efe6d2'; put(q); }
        said.set(key, c);
      }
      const left = o.al === 'r' ? x - w : o.al === 'c' ? x - w / 2 : x; X.put(c, left - pad, y - px * 0.74 - pad); if (top() > 0.12) X.log.push({ s, px, x: left, y: y - px * 0.6, w, h: px * 1.15 }); return w;
    };
    /* Says which space something takes. */
    X.takes = (s, x, y, w, h) => { if (top() > 0.12) X.log.push({ s, x, y, w, h, box: 1 }); };
    X.glow = (x, y, r, c, a = 1) => { const g = X.g, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.35, `rgba(${c},${a * 0.38})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
    /* A soft dark place, so that letters can be read on anything. */
    X.shade = (x, y, w, h, a = 0.62) => { const g = X.g; g.save(); g.translate(x, y); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(6,6,10,${a})`); q.addColorStop(0.55, `rgba(6,6,10,${a * 0.6})`); q.addColorStop(1, 'rgba(6,6,10,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    /* A small sign. tone: 'bone' as it is, 'lit' at work, 'bad' it hurts him, 'dim' asleep */
    X.sign = (k, x, y, r, tone) => { const q = r + 5; X.put(X.piece(['sign', k, tone, round(r * 4)].join(), q * 2, q * 2, () => [{ draw: (z) => sign(z, k, q, q, r), mat: { bad: 'ember', dim: 'iron', lit: 'bone' }[tone] || 'steel', rise: r * 0.2, bevel: r * 0.13 }], { seed: k.length + 5, shadow: 2.6, dark: 0.95 }), x - q, y - q); };
    /* The stomach: as full as he is. level: 0 fed, 1 empty */
    X.belly = (x, y, r, level, beat) => {
      const q = r + 5, full = clamp(1 - level, 0, 1), up = y - r + r * 2 * 0.24, low = y + r * 0.86, inside = (z, w) => { const p = pathOf('belly').f; z.save(); z.translate(q - r, q - r); z.scale(r / 12, r / 12); z.fill(p); z.globalCompositeOperation = 'destination-out'; z.lineJoin = 'round'; z.lineWidth = w; z.stroke(p); z.restore(); };
      X.put(X.piece('belly' + round(r * 4), q * 2, q * 2, () => [{ draw: (z) => sign(z, 'belly', q, q, r), mat: 'steel', rise: r * 0.16, bevel: r * 0.1 }, { draw: (z) => inside(z, 4), mat: 'pit', rise: r * 0.13, bevel: 1, sink: 1 }], { seed: 6, shadow: 2.6, dark: 0.95 }), x - q, y - q);
      const c = X.free('bellyfill' + round(r * 4), q * 2, q * 2, (z) => { inside(z, 4.6); z.globalCompositeOperation = 'source-in'; z.drawImage(fill(q * 2, q * 2, X.S, [206, 70, 44], 'dull', 4), 0, 0, q * 2, q * 2); }), ty = mix(low, up, full), cut = (ty - (y - q)) * X.S; if (full > 0.02) X.g.drawImage(c, 0, cut, c.width, c.height - cut, x - q, ty, q * 2, (c.height - cut) / X.S);
      if (beat) X.glow(x, y, r * 2.1, '255,70,40', 0.6 * beat);
    };
    /* A bar torn into iron, len long. parts: [from, to, colour, kind (fill), alpha, how much its end glows]. o: lip, bow, rise, mat, sd */
    X.rip = (key, x, y, len, h, o, parts) => {
      len = max(8, round(len / 2) * 2); const S = X.S, g = X.g, P = round(h * 1.7) + 6, id = ['rip', key, len, round(h * 10)].join('|'), F = torn(o, len, h, o.sd), w = len + P * 2 + F.tail, H = h * 2 + P * 2, at = (f) => (q) => { q.save(); q.translate(P, H / 2); f(q); q.restore(); };
      X.put(X.piece(id, w, H, () => [{ draw: at(F.outer), mat: o.mat, rise: h * o.rise, bevel: h * 0.26 }, { draw: at(F.inner), mat: 'pit', rise: h * o.rise * 1.15, bevel: 1.1, sink: 1 }], { seed: o.sd, shadow: h * 0.32 + 1.5, dark: 0.85 }), x - P, y - H / 2);
      const now = g.globalAlpha;
      for (const [from, to, col, kind, a, lit] of parts) {
        const p = clamp(from, 0, 1), e = clamp(to, 0, 1), f = X.free([id, col, kind].join('|'), w, H, (q) => { at(F.inner)(q); q.globalCompositeOperation = 'source-in'; const deep = h * 2; q.drawImage(fill(len + F.tail, h, S, col, kind, o.sd), P, H / 2 - deep / 2, len + F.tail, deep); q.globalCompositeOperation = 'source-atop'; const s = q.createLinearGradient(0, H / 2 - h * 0.6, 0, H / 2 + h * 0.6); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(0.42, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.3)'); q.fillStyle = s; q.fillRect(0, 0, w, H); });
        if (e - p < 0.002) continue; g.globalAlpha = now * (a === undefined ? 1 : a); X.part(f, x - P, y - H / 2, P + p * len, P + e * len + (e > 0.999 ? 2 : 0));
        if (lit) { const ex = x + e * len, ey = y + F.mid(e); X.glow(ex, ey, h * 1.7, col.join(), 0.75 * lit); if (e < 0.995) { g.fillStyle = 'rgba(255,226,196,.85)'; const t = (h / 2 - o.lip) * 0.8; g.fillRect(ex - 0.7, ey - t, 1.4, t * 2); } g.save(); g.translate(x + ((p + e) / 2) * len, y); g.scale(((e - p) * len) / 2 + h, h * 2.1); X.glow(0, 0, 1, col.join(), 0.3 * lit); g.restore(); }
      }
      g.globalAlpha = now;
    };
    /* A line under a word, w wide, with its middle at (x, y). */
    X.rule = (x, y, w) => { w = round(w / 4) * 4; const h = X.n(9, 7); X.put(X.piece('rule' + w, w + 12, h * 2 + 12, () => [{ draw: (q) => { const m = h + 6; for (const s of [-1, 1]) { q.beginPath(); q.moveTo(w / 2 + 6 + s * h * 0.9, m - h * 0.2); q.quadraticCurveTo(w / 2 + 6 + s * w * 0.3, m - h * 0.12, w / 2 + 6 + s * w * 0.5, m); q.quadraticCurveTo(w / 2 + 6 + s * w * 0.3, m + h * 0.12, w / 2 + 6 + s * h * 0.9, m + h * 0.2); q.fill(); } }, mat: 'steel', rise: 1.3, bevel: 1.4 }, { draw: (q) => { q.save(); q.translate(w / 2 + 6, h + 6); q.rotate(PI / 4); q.fillRect(-h * 0.42, -h * 0.42, h * 0.84, h * 0.84); q.restore(); }, mat: 'bone', rise: h * 0.24, bevel: h * 0.32 }], { shadow: 2 }), x - w / 2 - 6, y - h - 6); };
    /* The rim of the picture goes dark or red. from: how far in */
    X.rim = (c, a, from) => { const { g, W, H } = X; if (a < 0.01) return; const n = 200, m = X.pic('rim' + c, () => { const t = canvas(n, n), q = t.getContext('2d'), d = q.createImageData(n, n), [r, e, b] = c.split(',').map(Number); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const u = (x / n - 0.5) * 3.2, v = (y / n - 0.5) * 3.2, f = pow(pow(abs(u), 2.6) + pow(abs(v), 2.6), 1 / 2.6), o = f + 0.5 * (noise(x * 0.19, y * 0.19) - 0.5) + 0.2 * (noise(x * 0.7 + 50, y * 0.7) - 0.5); d.data[i] = r; d.data[i + 1] = e; d.data[i + 2] = b; d.data[i + 3] = 255 * smooth(0.66, 1.34, o); } q.putImageData(d, 0, 0); return t; }), z = max(0.64, (from + 0.42) / 0.92) * 1.6; g.save(); g.globalAlpha *= min(1, a); g.drawImage(m, W / 2 - (W / 2) * z, H / 2 - (H / 2) * z, W * z, H * z); g.restore(); };

    /* A still part of the screen: a box that is drawn again only when `key`, all it shows, has changed. In between its picture is laid down as it is. */
    X.lay = (name, key, x, y, w, h, draw) => {
      const S = X.S; x = floor(x * S) / S; y = floor(y * S) / S; let o = laid.get(name); if (!o) laid.set(name, (o = { c: canvas(1, 1), key: null, log: [] })); const W = max(1, Math.ceil(w * S)), H = max(1, Math.ceil(h * S)); key = [key, x, y, W, H].join('|');
      if (o.key !== key) { X.drawn = (X.drawn || 0) + 1; if (o.c.width !== W || o.c.height !== H) { o.c.width = W; o.c.height = H; } const q = o.c.getContext('2d'), was = X.g, log = X.log; q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.clearRect(0, 0, W, H); q.setTransform(S, 0, 0, S, -x * S, -y * S); X.g = q; X.log = []; alpha.push(1); draw(); alpha.pop(); o.log = X.log; X.g = was; X.log = log; o.key = key; }
      X.g.drawImage(o.c, x, y, W / S, H / S); if (top() > 0.12) for (const m of o.log) X.log.push(m);
    };
    X.begin = () => { X.log.length = 0; };
    X.size = (w, h, S) => { if (w === X.W && h === X.H && abs(S - X.S) < 1e-6) return false; Object.assign(X, { W: w, H: h, S, k: clamp(min(w / 1080, h / 600), 0.66, 1.5) }); X.m = max(9, 17 * X.k); X.forget(); return true; };
    X.forget = () => { kept = new Map(); X.letters(); };
    /* The letters have come, or have changed: all that was written before is written again. */
    X.letters = () => { said = new Map(); laid = new Map(); widths = new Map(); };
    return X;
  }

  // ---- Pictures for a page ----
  const urls = {}, once = (k, make) => urls[k] || (urls[k] = make().toDataURL());
  /* A sign as the address of a picture, 2 * (r + 5) CSS pixels wide. tone as in X.sign; k 'belly' takes how hungry he is, 0 to 1. */
  const icon = (k, tone, r, level) => once(['icon', k, tone, r, k === 'belly' ? round((level || 0) * 10) : ''].join(), () => { const n = (r + 5) * 2, c = canvas(n * 2, n * 2), X = bench(c.getContext('2d')); X.S = 2; X.g.scale(2, 2); if (k === 'belly') X.belly(n / 2, n / 2, r, level || 0); else X.sign(k, n / 2, n / 2, r, tone); return c; });
  /* A worn line w by h, and with `slash` the red scratch over what is closed. For css: url(...) center / 100% 100% no-repeat */
  const line = (w, h, slash) => once(['line', w, h, slash].join(), () => relief(w, h, 2, [{ draw: (q) => worn(q, w, h / 2, slash ? h * 0.2 : 1.25), mat: slash ? 'ember' : 'worn', rise: 1.6, bevel: 1.4 }], { shadow: 1.6, seed: 4 }));

  WW.forge = { relief, fill, noise, canvas, clamp, mix, smooth, MATS, SIGNS, sign, jag, slab, ring, torn, bench, icon, line, FONT: '"Grenze", Georgia, serif', BIG: '"Grenze Gotisch", "Grenze", Georgia, serif', FONTS: ['400 20px "Grenze"', '500 20px "Grenze"', '600 20px "Grenze"', 'italic 400 20px "Grenze"', '400 20px "Grenze Gotisch"', '500 20px "Grenze Gotisch"'] };
})(typeof globalThis !== 'undefined' ? globalThis : window);
