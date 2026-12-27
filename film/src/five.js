// Shot 5. The lantern goes over the goat, the pot and Agnes, stops on Wat, and does not move on.
import { canvas, clamp, ease, fbm, finish, flicker, glow, hash, limb, line, lit, mix, noise, path, shape } from './tools.js';
import { agnes, agnesArm, folds, goat, hearth, logs, osbert, pot, sticks, tom, wat } from './people.js';

const W = 1920, H = 1080, WIDE = 2700, TALL = 1200, FLOOR = 800, L0 = -150; // the wall begins at L0 and meets the floor at FLOOR
const AT = { goat: [330, 868, 1], pot: [738, 850, 1], agnes: [1108, 872, 1], wat: [1236, 884, 1], tom: [1500, 934, 1.08], osbert: [2085, 1100, 1.32] };

/* What the lamp shows, second by second: [when, x, y, half as wide]. */
const AIM = [[0, 300, 640, 420], [0.5, 330, 640, 420], [1.55, 735, 660, 390], [1.95, 760, 660, 390], [3.0, 1105, 560, 390], [3.4, 1120, 560, 380], [4.3, 1240, 640, 330], [9, 1240, 646, 300]];
const aim = (t, i) => line(AIM.map((a) => [a[0], a[i]]), t);

let wall = null, ground = null;
/* Clay on wattle, posts and beams, soot under the roof. Painted once in plain grey: the light gives it its colour. */
function build() {
  wall = canvas(WIDE / 2, TALL / 2); const c = wall.getContext('2d'), w = WIDE / 2, h = TALL / 2, d = c.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const big = fbm(x * 0.008, y * 0.011, 4), fine = fbm(x * 0.09, y * 0.1, 3), crack = Math.abs(fbm(x * 0.02 + 40, y * 0.024, 4) - 0.5), hole = ease(0.655, 0.675, fbm(x * 0.0085 + 90, y * 0.012 + 7, 4));
    const twig = 0.3 + 0.2 * Math.sin(y * 0.55 + 2.4 * noise(x * 0.02, 3)) * Math.sin(x * 0.075 + noise(y * 0.03, 5)) + 0.2 * (noise(x * 0.05, y * 0.6) - 0.5);
    let v = mix(0.5 + 0.42 * big + 0.24 * (fine - 0.5), twig, hole) - 0.3 * ease(0.014, 0.0, crack) * (1 - hole); v *= mix(0.4, 1, ease(20, 300, y)) * mix(0.72, 1, ease(400, 350, y));
    const i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = clamp(v) * 255; d.data[i + 3] = 255;
  }
  c.putImageData(d, 0, 0); c.scale(0.5, 0.5); c.translate(-L0, 0);
  const timber = (p, a) => { c.save(); const q = path(p); c.fillStyle = a; c.fill(q); c.clip(q); c.globalAlpha = 0.35; for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#000' : '#777'; const b = p[Math.floor(hash(i, 4) * p.length)]; c.fillRect(b[0] - 2, 0, 1.5 + hash(i, 5) * 2, TALL); } c.restore(); };
  for (const [x, l] of [[92, 46], [560, 38], [955, 42], [1452, 50], [1900, 44], [2350, 46]]) timber(limb([[x, -20, l], [x + 7, 300, l * 0.92], [x - 5, 600, l], [x + 3, 830, l * 1.08]], 5), '#3b3b3b');
  timber(limb([[-200, 176, 52], [600, 164, 46], [1300, 182, 50], [2700, 168, 52]], 6), '#333');
  // things on the wall: a scythe, a string of onions
  const thing = (p) => { c.fillStyle = '#1c1c1c'; c.fill(path(p)); }; thing(limb([[1002, 262, 9], [1040, 420, 9], [1066, 560, 9]], 2)); thing(limb([[1000, 268, 10], [940, 250, 22], [872, 280, 14], [838, 330, 3]], 2));
  for (let i = 0; i < 9; i++) { const p = limb([[1398 + (i % 2) * 20, 246 + i * 19, 20], [1400 + (i % 2) * 20, 262 + i * 19, 20]], 2); thing(p); }
  const f = ground = canvas(WIDE / 2, 260), g = f.getContext('2d'), e = g.createImageData(w, 260);
  for (let y = 0; y < 260; y++) for (let x = 0; x < w; x++) { const s = 1 / (0.35 + y / 260), v = 0.34 + 0.45 * fbm(x * 0.02 * s + 9, y * 0.09 * s, 4) + 0.3 * (fbm(x * 0.12 * s, y * 0.5 * s, 2) - 0.5), i = (y * w + x) * 4; e.data[i] = e.data[i + 1] = e.data[i + 2] = clamp(v) * 255; e.data[i + 3] = 255; }
  g.putImageData(e, 0, 0); for (let i = 0; i < 520; i++) { const y = hash(i, 11) ** 1.4 * 256, x = hash(i, 12) * w, l = (8 + 22 * hash(i, 13)) * (0.4 + y / 200), a = (hash(i, 14) - 0.5) * 0.9; g.strokeStyle = hash(i, 15) < 0.5 ? 'rgba(210,210,210,.35)' : 'rgba(0,0,0,.4)'; g.lineWidth = 0.7 + y / 220; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4); g.stroke(); }
}

const placed = (who, bend) => { const [x, y, k] = AT[who]; return (u, v) => { const [a, b] = bend ? bend(u, v) : [u, v]; return [x + a * k, y + b * k]; }; };
/* He breathes, she breathes: the higher up, the more it moves. */
const breath = (t, speed, amp, seed) => (u, v) => { const h = clamp(-v / 420); return [u + amp * 0.5 * h * h * Math.sin(t * speed + seed) + (noise(t * 0.5, seed) - 0.5) * 6 * h * h, v - amp * h * Math.sin(t * speed + seed)]; };

const lamp = shape([[-30, 34, 1], [30, 34, 1], [30, 116, 1], [-30, 116, 1]], 1.5), cap = shape([[-36, 36, 1], [-24, 14], [-8, 4], [8, 4], [24, 14], [36, 36, 1]], 1.5), foot = shape([[-38, 114, 1], [38, 114, 1], [36, 128, 1], [-36, 128, 1]], 1.5), bail = limb([[-26, 22, 4], [-14, -14, 4], [0, -24, 5], [14, -14, 4], [26, 22, 4]], 0.6);
const arm = shape([[-30, -512], [-90, -500], [-160, -496], [-222, -506], [-232, -470], [-228, -428], [-206, -400, 1], [-184, -424], [-120, -420], [-60, -410], [-20, -440]], 3), wrist = shape([[-216, -500], [-250, -503], [-262, -500], [-262, -472], [-216, -468]], 1);
const hand = shape([[-250, -508], [-272, -514], [-290, -510], [-298, -500], [-299, -486], [-294, -472], [-280, -466], [-262, -468], [-250, -476]], 0.8), knuckles = [0, 1, 2].map((i) => limb([[-297 + i * 2, -498 + i * 9, 1], [-284, -497 + i * 9, 2.4], [-272, -495 + i * 9, 1]], 0.4)), sleeve = [limb([[-60, -480, 1], [-130, -462, 6], [-206, -470, 1]], 1.5), limb([[-196, -480, 1], [-206, -440, 5], [-206, -408, 1]], 1.5)];
const jamb = limb([[2330, -60, 150], [2322, 500, 140], [2340, 1200, 160]], 9), near = limb([[-60, 1120, 200], [140, 1080, 130], [420, 1130, 70]], 12);

export function five(c, t, f) {
  if (!wall) build();
  const still = ease(7.85, 8.05, t), live = t < 7.95 ? t : 7.95 + (t - 7.95) * 0.12; // the last second: everything holds its breath
  const fl = mix(flicker(live, 2), 0.95, still * 0.7), ax = aim(t, 1), ay = aim(t, 2), ar = aim(t, 3);
  /* The arm goes with the light, only much less, and the lantern hangs from the hand and swings after it. */
  const k = clamp((ax - 300) / 962), reach = mix(-0.055, 0.05, k), sway = 0.05 * Math.sin(live * 2.9) * mix(1, 0.35, ease(4, 7, t)) + 0.05 * Math.sin(Math.PI * clamp(k)) * (t < 4.5 ? 1 : 0);
  const swing = (u, v) => { const w = ease(-40, -250, u), a = reach * w, x = u + 46, y = v + 470; return [x * Math.cos(a) - y * Math.sin(a) - 46 + w * mix(-22, 12, k), x * Math.sin(a) + y * Math.cos(a) - 470]; };
  const os = placed('osbert', breath(live, 1.5, 2, 4)), [hx, hy] = os(...swing(-277, -476)), hang = (u, v) => [hx + (u * Math.cos(sway) - (v + 24) * Math.sin(sway)) * 1.25, hy + (u * Math.sin(sway) + (v + 24) * Math.cos(sway)) * 1.25], [lx, ly] = hang(0, 78);

  /* The camera follows the light and then goes slowly nearer. */
  const zoom = line([[0, 1.04], [3, 1.06], [9, 1.36]], t), cx = line([[0, 985], [1.2, 985], [4.6, 1360], [9, 1452]], t), cy = line([[0, 560], [3, 560], [9, 612]], t);
  const view = (deep = 1) => { c.setTransform(zoom, 0, 0, zoom, W / 2 - (985 + (cx - 985) * deep) * zoom, H / 2 - cy * zoom); };
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#030202'; c.fillRect(0, 0, W, H);

  /* Everybody, as paths, for the shadow and for the picture. */
  const body = (who, parts, bend) => { const m = placed(who, bend); return parts.map((q) => ({ p: path(q.p, m), soft: q.soft, hair: q.hair })); };
  const tense = ease(4.0, 4.5, t), shrink = breath(live, mix(2.2, 3.4, tense), 2.2, 9), hide = (u, v) => { const [a, b] = shrink(u, v), h = clamp(-v / 400); return [a - 13 * tense * h, b + 7 * tense * h]; };
  const bow = ease(4.2, 5.1, t) - 0.45 * ease(6.9, 7.8, t), beg = (u, v) => { const [a, b] = breath(live, 2.4, 2.5, 2)(u, v), h = clamp(-(v + 60) / 400), n = 0.12 * bow * h; return [a * Math.cos(n) - b * Math.sin(n) * 0.9, b * Math.cos(n) + a * Math.sin(n)]; };
  const chew = (u, v) => { const [a, b] = breath(live, 1.8, 2, 6)(u, v), n = ease(60, 190, u) * (0.05 * Math.sin(live * 0.9 + 1)); return [a - (v + 260) * n * 0.6, b + (u - 60) * n * 0.6]; };
  const her = breath(live, 1.9, 2.6, 1), reachDown = (u, v) => { const [a, b] = her(u, v), w = ease(52, 150, u) * tense; return [a + 9 * w, b - 6 * w]; };
  const cast = { goat: body('goat', goat, chew), pot: body('pot', pot), agnes: body('agnes', agnes, her), folds: body('wat', folds), wat: body('wat', wat, hide), arm: body('agnes', agnesArm, reachDown), tom: body('tom', tom, beg), osbert: body('osbert', osbert, breath(live, 1.5, 2, 4)) };

  /* The light by itself, as a picture that the wall and the floor are multiplied with. */
  const paint = (light) => {
    const g = light.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, W, H); g.setTransform(c.getTransform());
    glow(g, ax, ay, ar * 2.5, [[0, `rgba(255,176,92,${0.98 * fl})`], [0.2, `rgba(240,146,66,${0.86 * fl})`], [0.4, `rgba(186,94,38,${0.5 * fl})`], [0.66, `rgba(110,48,20,${0.18 * fl})`], [1, 'rgba(60,24,10,0)']], 0.92);
    /* Shadows: every outline once more, larger, away from the lamp. */
    g.globalCompositeOperation = 'destination-out';
    for (const [who, by, blur, a] of [['goat', 1.16, 7, 0.86], ['pot', 1.17, 6, 0.86], ['agnes', 1.19, 7, 0.9], ['wat', 1.24, 8, 0.9], ['tom', 1.42, 13, 0.62]]) { const n = by - 1; g.save(); g.filter = `blur(${blur * zoom}px)`; g.fillStyle = `rgba(0,0,0,${a})`; g.translate(-lx * n, -ly * n); g.scale(by, by); for (const q of cast[who]) if (!q.soft && !q.hair) g.fill(q.p); g.restore(); }
    g.globalCompositeOperation = 'lighter';
    const e = flicker(live, 20); glow(g, 738, 800, 420, [[0, `rgba(190,74,24,${0.42 * e})`], [0.4, `rgba(110,38,14,${0.2 * e})`], [1, 'rgba(60,20,8,0)']], 0.8); // the family's own small fire
    glow(g, lx, ly, 620, [[0, `rgba(150,80,34,${0.36 * fl})`], [1, 'rgba(70,34,14,0)']]);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#0f0a09'; g.fillRect(0, 0, W, H);
  };
  if (!five.light) five.light = canvas(W, H); const light = five.light;
  view(0.95); c.drawImage(wall, L0, 0, WIDE, TALL); paint(light);
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(light, 0, 0); c.globalCompositeOperation = 'source-over';
  /* The floor: the pool of light lies on it as a flat oval, with the shadows of the feet. */
  view(); c.save(); c.beginPath(); c.rect(L0, FLOOR, WIDE, 500); c.clip(); c.drawImage(ground, L0, FLOOR, WIDE, 430); c.globalCompositeOperation = 'multiply'; const tint = c.createRadialGradient(0, 0, 0, 0, 0, ar * 1.9); for (const [q, col] of [[0, [216, 132, 62]], [0.3, [164, 88, 38]], [0.62, [64, 32, 16]], [1, [13, 9, 8]]]) tint.addColorStop(q, `rgb(${col.map((v) => Math.round(v * mix(1, fl, 0.9))).join()})`);
  c.translate(ax + 40, 905); c.scale(1, 0.42); c.fillStyle = tint; c.fillRect(-4000, -900, 8000, 3000); c.restore();
  c.save(); c.filter = 'blur(10px)'; c.fillStyle = 'rgba(3,2,2,.82)'; for (const [x, y, a, b, s] of [[262, 872, 190, 18, -30], [738, 856, 160, 20, -20], [1085, 876, 150, 20, -40], [1206, 890, 80, 14, -30], [1460, 936, 220, 24, -50]]) { c.beginPath(); c.ellipse(x + s, y, a, b, 0, 0, 7); c.fill(); }
  c.beginPath(); c.rect(L0, FLOOR - 9, WIDE, 16); c.fill(); c.restore();

  /* How much light is where somebody stands. */
  const warm = (x, y, r = 1.75) => { const d = Math.hypot(x - ax, (y - ay) * 0.8) / (ar * r); return clamp(1 - d) ** 1.4 * fl; };
  const draw = (parts, x, y, o = {}) => {
    const b = Math.max(warm(x, y), o.least || 0), dir = o.dir || [lx - x, ly - y - 60];
    for (const q of parts) {
      if (q.soft) { c.save(); c.filter = 'blur(5px)'; c.fillStyle = `rgba(206,112,52,${0.3 * b})`; c.fill(q.p); c.restore(); continue; }
      const base = `rgb(${Math.round(8 + 13 * b)},${Math.round(5 + 6 * b)},${Math.round(4 + 3 * b)})`; if (q.hair) { c.fillStyle = base; c.fill(q.p); continue; }
      lit(c, q.p, { base, body: `rgba(150,74,30,${0.36 * b})`, rim: `rgba(255,182,104,${Math.min(0.95, 0.03 + 0.95 * b)})`, dir, width: o.width || 3.2, deep: o.deep || 30 });
    }
  };

  /* The hearth: a little fire that looks like nothing beside the lantern. */
  const e = flicker(live, 20); draw(body('pot', logs), 738, 800, { least: 0.1 });
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = 700 + i * 15, h = (26 + 40 * noise(live * 3.4 + i * 9, i)) * e * (1 - Math.abs(i - 2.5) * 0.2); c.filter = 'blur(3px)'; c.fillStyle = i % 2 ? 'rgba(255,128,40,.34)' : 'rgba(255,170,80,.3)'; c.beginPath(); c.moveTo(x - 9, 808); c.quadraticCurveTo(x - 10, 800 - h * 0.5, x + (noise(live * 2.7, i + 40) - 0.5) * 16, 804 - h); c.quadraticCurveTo(x + 11, 800 - h * 0.4, x + 9, 808); c.fill(); } c.restore();
  glow(c, 738, 806, 90, [[0, `rgba(255,120,40,${0.4 * e})`], [1, 'rgba(120,40,10,0)']], 0.5);
  draw(body('pot', hearth), 738, 850, { least: 0.08, deep: 16 }); draw(cast.pot, 738, 640, { least: 0.06 });
  draw(cast.goat, 360, 640, { least: 0.02 }); draw(cast.agnes, 1108, 520, { least: 0.04 }); draw(cast.folds, 1180, 760, { width: 3 }); draw(cast.arm.slice(0, 1), 1200, 560, { deep: 18, least: 0.04 }); draw(cast.wat, 1228, 640, { least: 0.04, deep: 18 }); draw(cast.arm.slice(1), 1250, 600, { deep: 8, least: 0.04 });

  /* Smoke from the hearth and the breath of the room, only seen where the light goes through it. */
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const life = (live * 0.085 + hash(i, 21)) % 1, x = 738 + (noise(life * 3, i) - 0.5) * 420 * life + life * 150 + (hash(i, 22) - 0.5) * 60, y = 760 - life * 620, a = Math.sin(Math.PI * life) * (0.02 + 0.16 * warm(x, y, 2)); glow(c, x, y, 60 + 150 * life, [[0, `rgba(230,160,100,${a})`], [0.5, `rgba(190,120,70,${a * 0.45})`], [1, 'rgba(120,70,40,0)']]); }
  for (let i = 0; i < 9; i++) { const x = 150 + ((hash(i, 31) * 2400 + live * (8 + 10 * hash(i, 32))) % 2400), y = 260 + hash(i, 33) * 460, a = 0.09 * warm(x, y, 2.1); glow(c, x, y, 230, [[0, `rgba(220,150,90,${a})`], [1, 'rgba(140,80,40,0)']], 0.45); }
  /* The beam from the lamp to where it is aimed. */
  const far = Math.atan2(ay - ly, ax - lx), len = Math.hypot(ax - lx, ay - ly) + 60, half = Math.min(0.42, ar * 0.72 / len), beam = c.createRadialGradient(lx, ly, 20, lx, ly, len); beam.addColorStop(0, `rgba(255,190,110,${0.26 * fl})`); beam.addColorStop(0.45, `rgba(230,140,70,${0.085 * fl})`); beam.addColorStop(1, 'rgba(180,90,40,0)');
  c.filter = 'blur(26px)'; c.fillStyle = beam; c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, len, far - half, far + half); c.fill(); c.restore();

  draw(cast.tom, 1500, 700, { least: 0.5, deep: 34 });
  /* The lantern: iron and horn, open to one side. */
  const iron = { base: '#080504', rim: `rgba(255,190,110,${0.5 * fl})`, dir: [0, 1], width: 2.5 };
  c.save(); c.globalCompositeOperation = 'lighter'; glow(c, lx, ly, 330, [[0, `rgba(255,190,110,${0.62 * fl})`], [0.12, `rgba(255,150,70,${0.3 * fl})`], [0.45, `rgba(180,80,30,${0.09 * fl})`], [1, 'rgba(120,50,20,0)']]); c.restore();
  lit(c, path(bail, hang), iron); const pane = path(lamp, hang); c.fillStyle = '#c9762c'; c.fill(pane); c.save(); c.clip(pane); glow(c, lx, ly + 10, 74, [[0, '#fff3cf'], [0.28, '#ffd284'], [0.7, 'rgba(240,140,56,.8)'], [1, 'rgba(120,56,20,0)']], 1.2); c.restore();
  c.strokeStyle = '#120a06'; c.lineWidth = 6; c.stroke(pane); for (const u of [-10, 10]) { const [a, b] = hang(u, 36), [p, q] = hang(u, 114); c.lineWidth = 3; c.beginPath(); c.moveTo(a, b); c.lineTo(p, q); c.stroke(); } lit(c, path(cap, hang), iron); lit(c, path(foot, hang), iron);
  /* Osbert stands nearest. The lantern lights the side he turns to it. */
  const near2 = { least: 0.62, deep: 60, dir: [lx - 2085, ly - 560] }; draw(cast.osbert, 2085, 560, near2); draw(sticks.map((p) => ({ p: path(p, os) })), 2010, 780, { least: 0.5, width: 3, deep: 6, dir: [-1, -0.4] });
  const am = (u, v) => os(...swing(u, v)); draw([{ p: path(wrist, am) }, { p: path(hand, am) }], 1760, 480, { least: 0.8, deep: 12, dir: [0, 1] }); c.fillStyle = 'rgba(5,3,2,.8)'; for (const q of knuckles) c.fill(path(q, am)); draw([{ p: path(arm, am) }, ...sleeve.map((q) => ({ p: path(q, am), soft: 1 }))], 1880, 480, { least: 0.6, deep: 30, dir: [-0.6, 1] });

  /* Dust in the light. */
  c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 130; i++) { const x = (hash(i, 41) * 2300 + live * (6 + 16 * hash(i, 42)) + 30 * noise(live * 0.4, i)) % 2300, y = 180 + ((hash(i, 43) * 640 + 700 - live * (4 + 9 * hash(i, 44))) % 640), b = Math.max(warm(x, y, 1.5), 0.7 * clamp(1 - Math.hypot(x - lx, y - ly) / 330)), r = 0.6 + 1.2 * hash(i, 45) ** 2; if (b < 0.05) continue; c.fillStyle = `rgba(255,205,150,${0.5 * b * (0.4 + 0.6 * noise(live * 1.4, i + 70))})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } c.restore();
  /* The door post and something on the floor, close to the eye. */
  view(1.25); c.save(); c.filter = 'blur(9px)'; c.fillStyle = '#040302'; c.fill(path(jamb)); c.fill(path(near)); c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0); finish(c, W, H, f, mix(0.55, 0.78, ease(4, 9, t)));
}
