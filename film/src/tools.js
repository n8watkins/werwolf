// Small tools: dice that always fall the same, curves, rough outlines, light on an edge.
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, k) => a + (b - a) * k;
export const ease = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/* A line through points [when, value], soft at each of them. */
export const line = (p, t) => { let i = 1; while (i < p.length - 1 && p[i][0] < t) i++; return mix(p[i - 1][1], p[i][1], ease(p[i - 1][0], p[i][0], t)); };

export const hash = (x, y = 0) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/* Smooth noise, 0..1. */
export const noise = (x, y = 0) => {
  const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const fbm = (x, y, n = 4) => { let s = 0, a = 0.5, m = 0; for (let k = 0; k < n; k++) { s += a * noise(x, y); m += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.01 + 9.7; } return s / m; };
/* How a small fire flickers: 0.8..1.1, slow and uneven. */
export const flicker = (t, seed = 0) => 0.82 + 0.2 * noise(t * 3.1, seed) + 0.08 * noise(t * 8.3, seed + 5);

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* A curve through all points, cut into short pieces. A third value of 1 makes a point a sharp corner. */
const curve = (pts, closed, step) => {
  const n = pts.length, out = [], at = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1), a = at(i - 1), b = at(i + 2), m = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / step));
    const s = p.sharp ? 0 : 0.5, e = q.sharp ? 0 : 0.5;
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2, o = {};
      for (const c of ['x', 'y', 'w']) o[c] = h1 * p[c] + h2 * s * (q[c] - a[c]) + h3 * q[c] + h4 * e * (b[c] - p[c]);
      out.push(o);
    }
  }
  if (!closed) out.push(at(n - 1));
  return out;
};
let seeds = 1;
/* Moves every point a little in or out, so that no edge is clean. `edge` is the same outline a little further in or out again: where the two part, light catches, and it breaks off and comes back. */
const roughen = (o, amp) => {
  const seed = seeds++ * 13.7, n = o.length, edge = []; let s = 0;
  const out = o.map((p, i) => {
    const a = o[(i - 1 + n) % n], b = o[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = (b.y - a.y) / l, y = -(b.x - a.x) / l; s += Math.hypot(p.x - a.x, p.y - a.y);
    const v = amp * (1.5 * (noise(s * 0.024, seed) - 0.5) + 0.7 * (noise(s * 0.11, seed + 3) - 0.5)), e = v + 5 * (noise(s * 0.016, seed + 6) - 0.42) + 2.4 * (noise(s * 0.09, seed + 9) - 0.5);
    edge.push([p.x + x * e, p.y + y * e]); return [p.x + x * v, p.y + y * v];
  });
  let area = 0; out.forEach(([x, y], i) => { const [u, v] = out[(i + 1) % n]; area += x * v - u * y; }); if (area < 0) edge.forEach((q, i) => { q[0] = 2 * out[i][0] - q[0]; q[1] = 2 * out[i][1] - q[1]; });
  out.edge = edge; return out;
};
/* A closed outline. */
export const shape = (pts, amp = 3) => roughen(curve(pts.map(([x, y, sharp]) => ({ x, y, w: 0, sharp })), true, 5), amp);
/* A limb, a stick, a strand: points [x, y, width]. */
export const limb = (pts, amp = 2.4) => {
  const c = curve(pts.map(([x, y, w]) => ({ x, y, w })), false, 5), l = [], r = [], n = c.length;
  c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = (b.y - a.y) / d, y = -(b.x - a.x) / d; l.push({ x: p.x + x * p.w / 2, y: p.y + y * p.w / 2 }); r.unshift({ x: p.x - x * p.w / 2, y: p.y - y * p.w / 2 }); });
  const cap = (p, a, w) => [-0.6, 0, 0.6].map((k) => ({ x: p.x + Math.cos(a + k) * w / 2, y: p.y + Math.sin(a + k) * w / 2 }));
  const e = c[n - 1], f = c[n - 2], s = c[0], g = c[1];
  return roughen([...l, ...cap(e, Math.atan2(e.y - f.y, e.x - f.x), e.w), ...r, ...cap(s, Math.atan2(s.y - g.y, s.x - g.x), s.w)], amp);
};
export const oval = (x, y, a, b, turn = 0, amp = 2) => shape(Array.from({ length: 10 }, (_, i) => { const q = (i / 10) * Math.PI * 2, u = Math.cos(q) * a, v = Math.sin(q) * b; return [x + u * Math.cos(turn) - v * Math.sin(turn), y + u * Math.sin(turn) + v * Math.cos(turn)]; }), amp);

/* From points to something that can be painted. move(x, y) -> [x, y] bends the whole outline, so nothing hangs on joints. */
const trace = (pts, move) => { const p = new Path2D(); pts.forEach(([x, y], i) => { const [a, b] = move ? move(x, y) : [x, y]; i ? p.lineTo(a, b) : p.moveTo(a, b); }); p.closePath(); return p; };
export const path = (pts, move) => { const p = trace(pts, move); if (pts.edge) p.edge = trace(pts.edge, move); return p; };
/* A dark shape with light on the edge that looks to the lamp. dir: from the shape to the lamp. rim, body: colours. */
export const lit = (c, p, o) => {
  const { base, rim, body, dir, width = 4, deep = 30 } = o, away = (q) => { const inv = new Path2D(); inv.rect(-4000, -4000, 12000, 9000); inv.addPath(q); return inv; };
  const l = Math.hypot(dir[0], dir[1]) || 1, x = -dir[0] / l, y = -dir[1] / l;
  c.save(); if (base) { c.fillStyle = base; c.fill(p); } c.clip(p);
  if (body) { c.save(); c.translate(x * deep, y * deep); c.filter = `blur(${deep * 0.5}px)`; c.fillStyle = body; c.fill(away(p), 'evenodd'); c.restore(); }
  if (rim) { c.save(); c.translate(x * width, y * width); c.filter = `blur(${Math.max(0.5, width * 0.2)}px)`; c.fillStyle = rim; c.fill(away(p.edge || p), 'evenodd'); c.restore(); }
  c.restore();
};
export const glow = (c, x, y, r, stops, squash = 1) => {
  c.save(); c.translate(x, y); c.scale(1, squash); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); for (const [k, col] of stops) g.addColorStop(k, col); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
};

/* What lies over every picture: darker corners and grain that is new in every frame. */
let grains = null;
export const finish = (c, W, H, f, dark = 0.55) => {
  const g = c.createRadialGradient(W / 2, H * 0.48, H * 0.42, W / 2, H * 0.48, W * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${dark})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (!grains) { grains = canvas(512, 512); const q = grains.getContext('2d'), d = q.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const v = 128 + (hash(i, 7) + hash(i, 8) - 1) * 120; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } q.putImageData(d, 0, 0); }
  c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.16; const x = -Math.floor(hash(f, 1) * 512), y = -Math.floor(hash(f, 2) * 512); for (let i = x; i < W; i += 512) for (let j = y; j < H; j += 512) c.drawImage(grains, i, j);
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.018; for (let i = x; i < W; i += 512) for (let j = y; j < H; j += 512) c.drawImage(grains, i, j); c.restore();
};
