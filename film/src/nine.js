// Shot 9. Three bowls go off the table. Tom at the shutter. Then the only face of the film, half in the fire, half in the moon.
import { canvas, clamp, ease, fbm, finish, flicker, glow, hash, limb, line, lit, mix, noise, oval, path, shape } from './tools.js';
import { EYE, SPAN, relief, seen, skin } from './head.js';

const W = 1920, H = 1080, CUT = [2.5, 4.4];

/* ---- The table: seen from a little above, the embers to the left, a strip of moon from the right. */
const HAND = (t) => (t < 1.5 ? mix(2150, 470, ease(0.8, 1.5, t) ** 1.25) : 470), END = 236;
const BOWLS = [[640, 0.95], [905, 1.06], [1150, 0.74]];
/* The bowls are pushed, push each other, slide on and fall. Worked out from the beginning each time, so every frame can be asked for by itself. */
function fly(t) {
  const b = BOWLS.map(([x, k], i) => ({ x, y: 0, a: 0, vx: 0, vy: 0, va: 0, k, off: false, i })), d = 1 / 240;
  for (let s = 0.75; s < t; s += d) {
    const h = HAND(s), vh = (HAND(s + d) - h) / d;
    for (let i = 2; i >= 0; i--) {
      const q = b[i], next = b[i + 1], push = next && !next.off && !q.off ? next.x - 88 * (next.k + q.k) : 1e9, hit = h - 40 - 70 * q.k;
      if (!q.off) { if (q.x > hit) { q.x = hit; q.vx = Math.min(q.vx, vh); q.va = -(1.6 + 2.2 * hash(i, 3)); } if (q.x > push) { q.x = push; q.vx = Math.min(q.vx, next.vx * 1.04); q.va = -1.5 - 2 * hash(i, 5); } q.vx += Math.min(-q.vx, 2400 * d); q.a = clamp(q.a + q.va * d, -0.24, 0.24); if (q.x < END - 20) { q.off = true; q.vy = -260 * hash(i, 9); q.va = -7 - 7 * hash(i, 6); } } else { q.vy += 5200 * d; q.y += q.vy * d; q.a += q.va * d; }
      q.x += q.vx * d;
    }
  }
  return b;
}
const bowlSide = shape([[-94, -34, 1], [94, -34, 1], [90, -4], [66, 34], [34, 48], [28, 58, 1], [-28, 58, 1], [-34, 48], [-66, 34], [-90, -4]], 1.6), bowlRim = oval(0, -34, 95, 23, 0, 1.4), bowlIn = oval(0, -32, 84, 17, 0, 1.2);
const top = shape([[END, 628, 1], [330, 566, 1], [2100, 560, 1], [2100, 716, 1], [170, 716, 1]], 3), edge = shape([[170, 714, 1], [2100, 714, 1], [2100, 764, 1], [172, 760, 1]], 3.5), leg = shape([[236, 756, 1], [318, 756, 1], [300, 1120, 1], [262, 1120, 1]], 3), planks = [612, 662].map((y, i) => limb([[260 - i * 42, y, 2], [900, y - 3, 3], [2100, y - 1, 2]], 2));
/* His arm, the hand at 0, 0, and the shoulder that comes after it. */
const forearm = shape([[60, -44], [150, -58], [300, -82], [470, -130], [640, -190], [700, -90], [620, -10], [430, 34], [250, 34], [120, 26], [56, 18]], 3), sleeve = shape([[330, -112], [420, -150], [560, -230], [760, -330], [900, -250], [860, -30], [660, 60], [480, 76], [400, 112, 1], [372, 70], [340, 88, 1], [326, 0]], 5);
const palm = shape([[72, -46], [30, -52], [-6, -44], [-20, -22], [-14, 6], [18, 22], [72, 20]], 1.5), fingers = [[[4, -40, 24], [-40, -50, 22], [-74, -34, 19], [-90, -8, 13], [-93, 4, 5]], [[0, -26, 25], [-48, -30, 23], [-84, -12, 20], [-99, 12, 13], [-101, 24, 5]], [[2, -10, 24], [-42, -8, 22], [-74, 8, 19], [-87, 28, 12], [-88, 38, 5]], [[10, 6, 21], [-22, 14, 19], [-48, 26, 16], [-58, 40, 10], [-58, 48, 4]]].map((p) => limb(p, 1.2)), thumb = limb([[50, 8, 28], [16, 34, 24], [-14, 46, 19], [-30, 52, 8]], 1.2);
const back = shape([[660, -250], [742, -372], [860, -470], [1010, -560], [1200, -650], [1700, -720, 1], [1700, 760, 1], [980, 760, 1], [930, 480], [900, 260], [824, 90], [730, -10], [672, -120]], 5);
let room = null;
const dim = () => { // the room behind, plain grey
  room = canvas(W / 2, H / 2); const c = room.getContext('2d'), w = W / 2, h = H / 2, d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 0.3 + 0.55 * fbm(x * 0.007 + 5, y * 0.01, 4) + 0.2 * (fbm(x * 0.09, y * 0.1, 3) - 0.5) - 0.24 * ease(0.013, 0, Math.abs(fbm(x * 0.018 + 70, y * 0.022, 4) - 0.5)), i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = clamp(v) * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0);
};
const washed = (c, paint) => { const l = washed.c || (washed.c = canvas(W, H)), g = l.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#07070a'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; paint(g); c.save(); c.drawImage(room, 0, 0, W, H); c.globalCompositeOperation = 'multiply'; c.drawImage(l, 0, 0); c.restore(); };

function table(c, t) {
  const e = flicker(t, 3), h = HAND(t), cover = clamp((1500 - h) / 1100) * 0.25; if (!room) dim();
  c.save(); c.translate(-10 * t, 6 * t); c.scale(1 + 0.012 * t, 1 + 0.012 * t);
  washed(c, (g) => { glow(g, 60, 830, 1250, [[0, `rgba(214,96,36,${0.85 * e})`], [0.35, `rgba(120,48,20,${0.42 * e})`], [1, 'rgba(40,14,6,0)']], 0.75); g.save(); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(92,124,158,.55)'; g.beginPath(); g.moveTo(1392, -10); g.lineTo(1420, -10); g.lineTo(1282, 600); g.lineTo(1236, 600); g.fill(); g.restore(); });
  /* The table and the strip of moon across it. */
  const wood = c.createLinearGradient(160, 0, 1900, 0); wood.addColorStop(0, `rgb(${Math.round(150 * e)},${Math.round(70 * e)},32)`); wood.addColorStop(0.3, `rgb(${Math.round(70 * e)},${Math.round(34 * e)},19)`); wood.addColorStop(0.7, '#17100e'); wood.addColorStop(1, '#0a0909');
  c.fillStyle = '#060403'; c.fill(path(leg)); c.fillStyle = wood; c.fill(path(top)); c.save(); c.clip(path(top));
  for (let i = 0; i < 120; i++) { const y = 562 + hash(i, 61) * 152, x = 160 + hash(i, 62) * 1800, l = 80 + 300 * hash(i, 63); c.strokeStyle = i % 3 ? 'rgba(0,0,0,.22)' : 'rgba(255,170,100,.05)'; c.lineWidth = 1 + hash(i, 64) * 2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * 0.3, y + 3, x + l * 0.6, y - 3, x + l, y + 1); c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.55)'; for (const p of planks) c.fill(path(p)); c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(4px)'; c.fillStyle = 'rgba(70,98,128,.5)'; c.beginPath(); c.moveTo(1246, 560); c.lineTo(1290, 560); c.lineTo(1206, 720); c.lineTo(1140, 720); c.fill(); c.restore(); c.restore();
  lit(c, path(edge), { base: '#0b0605', rim: `rgba(230,130,60,${0.5 * e})`, dir: [-0.3, -1], width: 3 });
  const list = fly(t).filter((b) => b.y < 1200), place = (b) => { const z = b.k * 1.12, q = Math.cos(b.a), r = Math.sin(b.a); return (u, v) => [b.x + (u * q - v * r) * z, 640 + b.y + (1 - b.k) * 34 + (u * r + v * q) * z]; };
  c.save(); c.filter = 'blur(8px)'; for (const b of list) if (!b.off) { c.fillStyle = 'rgba(2,1,1,.8)'; c.beginPath(); c.ellipse(b.x + 46 * b.k, 700 - 6 * (1 - b.k), 128 * b.k, 16, 0, 0, 7); c.fill(); } c.beginPath(); c.fillStyle = 'rgba(2,1,1,.7)'; c.ellipse(h + 330, 704, 420, 18, 0, 0, 7); c.fill(); c.restore();
  for (const b of list) {
    const m = place(b), near = clamp(1.15 - (b.x - 150) / 1500) * e * (1 - cover), cold = clamp(1 - Math.abs(b.x - 1190) / 120); lit(c, path(bowlSide, m), { base: '#120a07', body: `rgba(178,84,34,${0.62 * near})`, rim: `rgba(255,176,98,${0.95 * near})`, dir: [-1, -0.12], width: 4, deep: 34 }); if (cold) lit(c, path(bowlSide, m), { rim: `rgba(150,184,214,${0.7 * cold})`, dir: [1, -0.4], width: 3 });
    lit(c, path(bowlRim, m), { base: `rgb(${Math.round(30 + 120 * near)},${Math.round(17 + 56 * near)},${Math.round(12 + 18 * near)})`, rim: `rgba(255,196,124,${near})`, dir: [-0.5, 1], width: 2.5 }); lit(c, path(bowlIn, m), { base: '#0a0504', rim: `rgba(190,96,44,${0.7 * near})`, dir: [1, 0.35], width: 7 });
  }
  /* The arm, and after the blow the hand holds on to the table and shakes. */
  const hold = ease(1.5, 1.8, t), shake = hold * 1.6 * Math.sin(t * 47) * (0.5 + 0.5 * noise(t * 5, 2)), arm = (u, v) => { const a = -0.05 + 0.03 * hold; return [h + shake + u * Math.cos(a) - v * Math.sin(a), 640 + 10 * hold + Math.sin(t * 2.6) * 5 * clamp(u / 700) + u * Math.sin(a) + v * Math.cos(a)]; };
  const near = clamp(1.2 - (h - 200) / 1700) * e, o = { base: '#0c0605', body: `rgba(160,72,30,${0.42 * near})`, rim: `rgba(255,170,92,${0.9 * near})`, dir: [-0.8, 0.45], width: 4, deep: 26 }, cold = { rim: 'rgba(110,144,176,.55)', dir: [0.5, -1], width: 3 };
  lit(c, path(forearm, arm), o); lit(c, path(palm, arm), o); lit(c, path(thumb, arm), o); for (const f of fingers) lit(c, path(f, arm), { ...o, deep: 10, width: 3 }); const sl = path(sleeve, arm); lit(c, sl, { ...o, deep: 44 }); lit(c, sl, cold);
  const bk = path(back, arm); lit(c, bk, { ...o, base: '#070404', rim: `rgba(190,100,48,${0.3 * near})`, body: `rgba(90,38,18,${0.3 * near})`, width: 3, deep: 70 }); lit(c, bk, cold);
  c.restore();
}

/* ---- At the shutter: from behind, his head against the wood, the moon in the cracks. */
const manBack = shape([[560, 1120, 1], [548, 960], [556, 820], [590, 700], [640, 628], [740, 584], [838, 560], [858, 520], [1008, 520], [1030, 560], [1130, 588], [1224, 632], [1272, 710], [1300, 830], [1306, 980], [1296, 1120, 1]], 5);
const manHead = shape([[934, 268], [1000, 284], [1040, 336], [1050, 404], [1036, 462], [1008, 506], [1000, 590], [870, 590], [862, 506], [832, 462], [820, 402], [832, 334], [872, 284]], 3);
const strands = Array.from({ length: 34 }, (_, i) => { const k = i / 33, x = 826 + 220 * k + 8 * (hash(i, 71) - 0.5), y = 380 + 90 * hash(i, 72), o = (k - 0.5) * 70; return limb([[935 + (x - 935) * 0.7, 300 + 40 * Math.abs(k - 0.5), 22], [x, y, 18], [x + o * 0.2, y + 44, 12], [x + o * 0.4 + 22 * (hash(i, 73) - 0.5), y + 76 + 46 * hash(i, 74), 1]], 1.6); });
const armL = shape([[600, 720], [560, 640], [560, 540], [596, 420], [634, 330], [652, 262], [700, 268], [706, 330], [684, 440], [668, 540], [700, 610], [690, 690]], 4), armR = shape([[1262, 730], [1312, 640], [1318, 540], [1286, 420], [1252, 330], [1234, 256], [1186, 262], [1180, 330], [1204, 440], [1214, 540], [1176, 612], [1180, 690]], 4);
const HANDS = [[-28, 40], [-30, 4], [-36, -30], [-46, -62], [-60, -98], [-61, -114], [-52, -118], [-43, -102], [-29, -70], [-31, -108], [-34, -140], [-26, -149], [-17, -141], [-13, -106], [-7, -74], [-4, -114], [-2, -150], [7, -157], [15, -149], [13, -112], [14, -74], [23, -106], [31, -136], [40, -141], [47, -131], [41, -100], [34, -64], [36, -42], [54, -56], [71, -75], [82, -76], [82, -64], [64, -34], [46, -6], [32, 12], [30, 40]];
const hands = [[676, 292, 1], [1212, 286, -1]].map(([x, y, s]) => shape((s > 0 ? HANDS : [...HANDS].reverse()).map(([u, v]) => [x + s * u * 1.02, y + v * 1.02]), 1)), BOARDS = [596, 756, 918, 1084, 1250];
function shutter(c, t) {
  const e = flicker(t, 3), s = t - CUT[0], heave = 9 * Math.sin(s * 3.3) + 5 * ease(0.4, 1.9, s), open = ease(1.0, 2.0, s); if (!room) dim();
  c.save(); const z = 1.02 + 0.03 * s; c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-W / 2 + 20, -H / 2 - 6);
  washed(c, (g) => { glow(g, 80, 900, 1000, [[0, `rgba(170,74,28,${0.62 * e})`], [0.5, `rgba(80,32,14,${0.24 * e})`], [1, 'rgba(30,10,4,0)']]); glow(g, 940, 420, 900, [[0, 'rgba(70,96,124,.5)'], [1, 'rgba(16,24,34,0)']]); });
  /* What is outside, then the boards in front of it. The last one gives way a little. */
  c.fillStyle = '#000'; c.fillRect(560, 96, 800, 730); c.fillStyle = '#c3d6e4'; c.fillRect(590, 124, 740, 672);
  BOARDS.slice(0, 5).forEach((x, i) => { const w = 154 - (i === 4 ? 76 : 0), go = i > 2 ? open * 26 : 0, p = shape.boards || (shape.boards = {}), k = p[i] || (p[i] = shape([[x, 118, 1], [x + w, 118, 1], [x + w, 800, 1], [x, 800, 1]], 6)); const q = path(k, (u, v) => [u + go, v]); lit(c, q, { base: '#0b0c10', rim: 'rgba(150,182,208,.5)', dir: [i > 2 ? -1 : 1, 0], width: 2.5 }); c.save(); c.clip(q); for (let n = 0; n < 16; n++) { c.fillStyle = 'rgba(90,112,138,.05)'; c.fillRect(x + go + hash(n, i + 80) * w, 100, 2 + 3 * hash(n, i + 90), 720); } c.restore(); });
  for (const y of [236, 640]) lit(c, path(shutter[y] || (shutter[y] = limb([[590, y, 46], [960, y + 4, 44], [1336, y, 46]], 4))), { base: '#090a0d', rim: 'rgba(110,140,168,.3)', dir: [0, -1], width: 2 });
  c.strokeStyle = '#0d0a09'; c.lineWidth = 44; c.strokeRect(576, 104, 768, 712);
  c.save(); c.globalCompositeOperation = 'lighter'; c.filter = 'blur(7px)'; // light through the cracks, coming at us
  [[752, 0.5], [914, 0.7], [1079 + 13 * open, 0.75 + 1.1 * open], [1246, 0.5]].forEach(([x, a], i) => { const g = c.createLinearGradient(0, 120, 0, 1080), w = 5 + (i === 2 ? 24 * open : 0), v = a * (0.8 + 0.3 * noise(t * 1.3, i + 9)); g.addColorStop(0, `rgba(170,200,224,${0.34 * v})`); g.addColorStop(1, 'rgba(80,110,140,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - w, 124); c.lineTo(x + w, 124); c.lineTo(x + w * 4 + (x - 950) * 0.9 + 30, 1080); c.lineTo(x - w * 4 + (x - 950) * 0.9 - 30, 1080); c.fill(); }); c.restore();
  /* He breathes with the whole back. */
  const m = (u, v) => { const k = clamp((980 - v) / 420) * clamp((v - 250) / 300 + 0.4), w = 1 + (0.012 + 0.02 * ease(0.8, 1.9, s)) * (1 + 0.5 * Math.sin(s * 3.3)); return [940 + (u - 940) * w, v - heave * k]; }, press = (u, v) => m(u, v + 8 * ease(0.2, 1.2, s));
  const o = { base: '#070506', rim: `rgba(236,136,66,${0.62 * e})`, dir: [-1, 0.25], width: 4, body: `rgba(110,48,20,${0.3 * e})`, deep: 46 }, cold = { rim: `rgba(150,184,212,${0.45 + 0.5 * open})`, dir: [0.7, -0.75], width: 3 };
  for (const a of [armL, armR, manBack]) { const p = path(a, m); lit(c, p, o); lit(c, p, cold); } for (const h of hands) { const p = path(h, m); lit(c, p, { ...o, body: null, width: 3 }); lit(c, p, cold); }
  c.save(); c.filter = 'blur(7px)'; for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? 'rgba(96,60,38,.14)' : 'rgba(0,0,0,.5)'; const x = 680 + i * 84; c.fill(path(shutter['f' + i] || (shutter['f' + i] = limb([[x + (940 - x) * 0.2, 640, 2], [x, 820, 16], [x + (x - 940) * 0.1, 1100, 22]], 3)), m)); } c.restore();
  const hp = path(manHead, press); lit(c, hp, { ...o, body: null }); lit(c, hp, cold); lit(c, path(shutter.n || (shutter.n = limb([[838, 566, 40], [936, 596, 44], [1034, 566, 40]], 3)), m), { base: '#070506', dir: [0, -1] }); strands.forEach((q, i) => { const p = path(q, press); lit(c, p, { base: i % 2 ? '#060405' : '#0a0707', rim: i < 9 ? `rgba(220,124,60,${0.5 * e})` : i > 25 ? 'rgba(150,184,212,.55)' : 'rgba(90,110,130,.10)', dir: i < 17 ? [-1, 0] : [1, -0.3], width: 2 }); });
  c.restore();
}

/* ---- The face. */
const SIZE = 1010, HIGH = SIZE * (SPAN.y0 - SPAN.y1) / (SPAN.x1 - SPAN.x0), LEFT = W / 2 - SIZE / 2, UP = -172, spot = (x, y, z) => { const [a, b] = seen(x, y, z); return [LEFT + a * SIZE, UP + b * HIGH]; };
const UNIT = SIZE / 2.8;
/* Hair that hangs into his face, and the fur of the other half, as strands that grow out of the edge of the relief. */
let locks = null, tufts = null;
const cell = (R, i, j) => [LEFT + (i / R.w) * SIZE, UP + (j / R.h) * HIGH];
function grow() {
  const R = relief(0), mid = R.w / 2, seat = R.w * 0.254; // half as wide as his skull
  locks = Array.from({ length: 150 }, (_, i) => {
    const k = (i % 75) / 74, over = i >= 75, q = -Math.cos(k * 1.62), col = Math.round(mid + q * seat), [x1, y0] = cell(R, col, k < 0.04 ? R.top(col) + 30 : R.top(col)), x = x1 - 16 * clamp(1 - k / 0.2) * hash(i, 109), y = y0 + 4 + (over ? 34 + 60 * hash(i, 101) : 0) * k, l = (0.3 + 0.3 * hash(i, 103)) * (k < 0.3 ? 1.35 : k > 0.75 ? 0.62 : 0.9) * UNIT, side = mix(-10, 34, k) + 60 * (hash(i, 104) - 0.5), w = 9 + 9 * hash(i, 105);
    return { k, over, b: hash(i, 106), p: limb([[x + 30 * k + 8, y + 16, 3], [x - 5 * (1 - k), y + 6, w], [x - 10 * (1 - k) - side * 0.1, y + l * 0.4, w], [x - side * 0.6, y + l * 0.75, w * 0.6], [x - side * 1.3, y + l, 0.8]], 1.2) };
  });
  tufts = Array.from({ length: 330 }, (_, i) => { const k = hash(i, 110), row = Math.round(R.h * mix(0.25, 0.86, k)), [x, y] = cell(R, R.right(row) - 6 - Math.floor(34 * hash(i, 112) ** 2), row), a = mix(0.05, 1.2, k) + 0.5 * (hash(i, 111) - 0.5), l = (16 + 40 * hash(i, 113)) * (0.5 + 0.9 * Math.sin(Math.PI * clamp(k * 1.05))); return { k, b: hash(i, 114), p: limb([[x - Math.cos(a) * l * 0.7, y - Math.sin(a) * l * 0.7, 0.8], [x, y, 8 + 4 * hash(i, 115)], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, 6], [x + Math.cos(a + 0.3) * l, y + Math.sin(a + 0.3) * l, 0.8]], 0.9) }; }).sort((a, b) => a.k - b.k);
}
const scar = (() => { const p = [[-0.36, 0.6, 0.74], [-0.29, 0.43, 0.84], [-0.15, 0.33, 0.9], [-0.07, 0.19, 0.95], [0.05, 0.12, 1.02], [0.12, -0.06, 1.05], [0.26, -0.17, 0.96], [0.38, -0.21, 0.85], [0.5, -0.4, 0.68]].map((q) => spot(...q)); return { cut: limb(p.map(([x, y], i) => [x, y, [1, 5, 9, 6, 10, 6, 9, 5, 1][i]]), 3.4), lip: limb(p.map(([x, y], i) => [x - 5, y + 8, [1, 4, 7, 4, 6, 7, 4, 5, 1][i]]), 2.6) }; })();
function eye(c, side, o) { // the same eye twice, only the light on it is another one
  const [x, y] = spot(side * EYE[0], EYE[1], 0.86), k = UNIT * 1.13, n = -side, lid = 1 - o.shut, P = (u, v) => [x + n * u * k, y - v * k]; // u runs to the nose
  const top = 0.036 * lid - 0.02 * (1 - lid), low = -0.036, A = P(0.138, -0.034), B = P(-0.14, -0.006), q = new Path2D(); q.moveTo(...A); q.bezierCurveTo(...P(0.09, top + 0.022), ...P(-0.05, top + 0.034), ...B); q.bezierCurveTo(...P(-0.07, low - 0.014), ...P(0.05, low - 0.016), ...A);
  c.save(); c.filter = 'blur(13px)'; c.fillStyle = 'rgba(4,3,4,.72)'; c.beginPath(); c.ellipse(...P(0, 0.012), 0.19 * k, 0.092 * k, 0, 0, 7); c.fill(); c.restore();
  c.save(); c.clip(q); const g = c.createLinearGradient(...P(-0.14, 0), ...P(0.14, 0)), [r, gg, b] = o.white; g.addColorStop(0, `rgba(${r * 0.62},${gg * 0.62},${b * 0.62},${o.light})`); g.addColorStop(0.5, `rgba(${r * 0.34},${gg * 0.34},${b * 0.34},${o.light})`); g.addColorStop(1, 'rgba(8,6,6,1)'); c.fillStyle = '#0a0707'; c.fill(q); c.fillStyle = g; c.fill(q);
  const [ix, iy] = P(o.look, 0.008), R = 0.068 * k, h = c.createRadialGradient(ix, iy, R * 0.2, ix, iy, R), [s, u, v] = o.iris; h.addColorStop(0, `rgb(${s * 0.45},${u * 0.42},${v * 0.4})`); h.addColorStop(0.72, `rgb(${s},${u},${v})`); h.addColorStop(1, '#0c0807'); c.fillStyle = h; c.beginPath(); c.arc(ix, iy, R, 0, 7); c.fill();
  c.strokeStyle = 'rgba(8,5,4,.28)'; for (let i = 0; i < 40; i++) { const a = hash(i, 7) * 6.3, r0 = 0.45 + 0.3 * hash(i, 8); c.lineWidth = 0.8 + 1.6 * hash(i, 9); c.beginPath(); c.moveTo(ix + Math.cos(a) * R * r0, iy + Math.sin(a) * R * r0); c.lineTo(ix + Math.cos(a) * R * 0.95, iy + Math.sin(a) * R * 0.95); c.stroke(); }
  c.fillStyle = '#020202'; c.beginPath(); c.arc(ix, iy, R * 0.4, 0, 7); c.fill(); c.save(); c.filter = 'blur(6px)'; c.fillStyle = 'rgba(0,0,0,.75)'; c.beginPath(); c.ellipse(...P(-0.01, top + 0.034), 0.17 * k, 0.05 * k, 0, 0, 7); c.fill(); c.restore();
  if (lid > 0.4) { c.fillStyle = o.spark; c.beginPath(); c.ellipse(ix - n * R * 0.4, iy + o.high * R * 0.36, R * 0.13, R * 0.17, 0, 0, 7); c.fill(); } c.restore();
  c.lineCap = 'round'; c.strokeStyle = '#050303'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(...A); c.bezierCurveTo(...P(0.09, top + 0.022), ...P(-0.05, top + 0.034), ...B); c.stroke();
  c.save(); c.filter = 'blur(2.4px)'; c.strokeStyle = o.edge; c.globalAlpha = 0.55; c.lineWidth = 4;  c.beginPath(); c.moveTo(...P(0.07, top + 0.04)); c.bezierCurveTo(...P(0.02, top + 0.066), ...P(-0.08, top + 0.054), ...P(-0.16, 0.012)); c.stroke(); c.restore();
}
function face(c, t) {
  const s = t - CUT[1], e = flicker(t, 3), warm = mix(1.02, 0.62, ease(0.5, 4.6, s)) * e, cold = mix(0.3, 1.04, ease(0.1, 1.7, s)); // the fire goes down while the moon comes up
  const say = t > 7.0 && t < 8.3 ? Math.max(0.85 * Math.sin(Math.PI * clamp((t - 7.02) / 0.5)), 0.75 * Math.sin(Math.PI * clamp((t - 7.68) / 0.56))) : 0, shut = Math.max(0.12, 1 - Math.abs(clamp((t - 5.95) / 0.3) * 2 - 1)) * (t > 5.95 && t < 6.25 ? 1 : 0) + 0.1;
  c.save(); const z = 1.0 + 0.026 * s, up = 5 * Math.sin(s * 1.9); c.translate(W / 2, 560); c.scale(z, z); c.translate(-W / 2, -560 - up);
  glow(c, 240, 1000, 900, [[0, `rgba(120,50,20,${0.34 * warm})`], [1, 'rgba(30,10,4,0)']]); glow(c, 1760, 200, 900, [[0, `rgba(84,112,140,${0.42 * cold})`], [0.5, `rgba(34,48,64,${0.3 * cold})`], [1, 'rgba(10,14,20,0)']]);
  if (!locks) grow(); c.fillStyle = '#080504'; for (const q of locks) if (q.k < 0.3) c.fill(path(q.p, (x, y) => [x + 10, y + 34])); // the hair behind his ear
  const R = relief(0), k = face.c || (face.c = canvas(R.w, R.h)); skin(k.getContext('2d'), { open: say, warm, cold }); c.imageSmoothingQuality = 'high'; c.drawImage(k, LEFT, UP, SIZE, HIGH);
  { const [u, v] = spot(-0.05, -0.72, 1.1); c.save(); c.globalCompositeOperation = 'multiply'; glow(c, u, v, 120, [[0, 'rgba(3,3,4,.85)'], [0.35, 'rgba(4,4,5,.55)'], [1, 'rgba(8,8,9,0)']], 1.7); c.restore(); } // where the two mouths meet it is dark
  for (const q of tufts) { const v = (0.25 + 0.75 * q.b) * cold; lit(c, path(q.p, (x, y) => [x + 1.5 * Math.sin(t * 1.3 + y * 0.01), y]), { base: `rgb(${Math.round(7 + 34 * v)},${Math.round(10 + 48 * v)},${Math.round(15 + 64 * v)})`, rim: `rgba(196,218,234,${0.7 * v})`, dir: [0.8, -0.7], width: 1.8 }); }
  const low = c.createLinearGradient(0, 860, 0, 1040); low.addColorStop(0, 'rgba(4,4,5,0)'); low.addColorStop(1, 'rgba(4,4,5,1)'); c.fillStyle = low; c.fillRect(0, 860, W, 400); glow(c, 1490, 1010, 210, [[0, 'rgba(5,6,8,1)'], [0.55, 'rgba(5,6,8,.96)'], [1, 'rgba(5,6,8,0)']]); // his shoulders go down into the dark
  const split = c.createLinearGradient(900, 0, 1010, 0); split.addColorStop(0, `rgba(236,150,82,${0.75 * warm})`); split.addColorStop(0.45, 'rgba(60,44,40,.3)'); split.addColorStop(1, `rgba(190,212,228,${0.8 * cold})`); c.fillStyle = 'rgba(8,3,3,.92)'; c.fill(path(scar.cut)); c.save(); c.filter = 'blur(.8px)'; c.fillStyle = split; c.fill(path(scar.lip)); c.restore();
  const look = 0.006 + 0.004 * Math.round(noise(s * 1.1, 4) * 2 - 1); eye(c, -1, { shut, look, white: [196, 128, 78], light: 0.72 * warm, iris: [150, 88, 36].map((v) => v * (0.35 + 0.7 * warm)), spark: `rgba(255,214,150,${0.95 * warm})`, high: 1, edge: `rgba(214,124,62,${0.6 * warm})` }); eye(c, 1, { shut, look: look + 0.004, white: [150, 176, 196], light: 0.75 * cold, iris: [150, 132, 84].map((v) => v * (0.3 + 0.75 * cold)), spark: `rgba(240,248,255,${cold})`, high: -1, edge: `rgba(150,182,206,${0.55 * cold})` });
  for (const q of locks) { const p = path(q.p, (x, y) => [x + 2 * Math.sin(t * 1.1 + q.k * 9) * clamp((y - 200) / 400), y]), lights = (q.b > 0.45 ? 0.6 : 0.16) * (1 - 0.75 * q.k) * warm; lit(c, p, { base: q.b > 0.6 ? '#120a07' : '#0a0605', rim: `rgba(232,138,68,${lights})`, dir: [-1, -0.1], width: 1.9 }); }
  /* His breath, in the cold only. */
  c.globalCompositeOperation = 'lighter'; const [mx, my] = spot(0.16, -0.56, 1.3); for (let i = 0; i < 12; i++) { const from = 7.05 + i * 0.09, q = (t - from) / 1.3; if (q <= 0 || q >= 1) continue; glow(c, mx + 40 + 190 * q + 30 * hash(i, 121), my + 20 - 70 * q + 40 * (hash(i, 122) - 0.5), 40 + 150 * q, [[0, `rgba(150,176,198,${0.075 * Math.sin(Math.PI * q)})`], [1, 'rgba(60,80,100,0)']]); }
  for (let i = 0; i < 46; i++) { const x = (hash(i, 131) * W + s * (5 + 12 * hash(i, 132))) % W, y = (hash(i, 133) * H + H - s * (6 + 14 * hash(i, 134))) % H, r = x > 1060; c.fillStyle = r ? `rgba(190,212,230,${0.4 * cold * noise(t, i)})` : `rgba(255,170,96,${0.32 * warm * noise(t, i)})`; if (x > 860 && x < 1060) continue; c.beginPath(); c.arc(x, y, 0.7 + 1.3 * hash(i, 135) ** 2, 0, 7); c.fill(); }
  c.restore();
}

export function nine(c, t, f) {
  c.save(); c.fillStyle = '#030303'; c.fillRect(0, 0, W, H);
  if (t < CUT[0]) { // while the arm goes, each picture is many moments laid over one another
    const fast = t > 0.82 && t < 2.1; if (!fast) table(c, t); else { const b = nine.b || (nine.b = canvas(W, H)), g = b.getContext('2d'); for (let i = 0; i < 22; i++) { g.fillStyle = '#030303'; g.fillRect(0, 0, W, H); table(g, t + (i / 22) * 0.021); c.globalAlpha = 1 / (i + 1); c.drawImage(b, 0, 0); } c.globalAlpha = 1; }
  } else if (t < CUT[1]) shutter(c, t); else face(c, t);
  c.restore(); finish(c, W, H, f, 0.6);
}
