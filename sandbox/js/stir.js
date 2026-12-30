/* What he stirs up, and the limbs that give under him. For the eye only: nothing here is asked by the rules.
 *   WW.groundOf(x, y, z)   what is under a paw there: stone, slate, dirt, grass, leaves, thatch, wood or water
 *   WW.giveOf(part, x, y)  how far a limb has sunk under him at that place
 *   WW.makeStir(G)         { hear(event), give(me, p), draw(s, me, dt, rig, light), reset() }, for js/view.js
 * Every piece is thrown by a paw that touches the ground, the way that paw goes, and is made of what lies there: clods and grass in a field, old leaves in the wood, straw off a thatch, moss and
 * splinters off slates, water off wet stone, dust off a dry street. Solid pieces are small boxes, lit like everything else; only dust and mist are sprites. */
(function (root) {
  const WW = root.WW, geo = WW.geo, hex = WW.hex, { clamp, lerp } = WW.m, { sin, cos, PI, max, min, abs, hypot, atan2, exp, sqrt, floor, random } = Math;
  const EAST = () => (WW.LAND ? WW.LAND.WEST : 6200), CELL = 400;

  // ---- What lies there ---------------------------------------------------------------
  let of = null, grid = null, tree = null; // the world they belong to, its trees by squares, and the tree of every limb that is drawn here
  function learn() { const w = geo.world; if (of === w) return; of = w; grid = new Map(); tree = new Map(); for (const t of w.trees || []) { const k = floor(t.x / CELL) * 4096 + floor(t.y / CELL); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(t); } }
  function trees(x, y, r, f) { learn(); for (let i = floor((x - r) / CELL); i <= floor((x + r) / CELL); i++) for (let j = floor((y - r) / CELL); j <= floor((y + r) / CELL); j++) for (const t of grid.get(i * 4096 + j) || []) { const d = hypot(t.x - x, t.y - y); if (d < r) f(t, d); } }
  function treeAt(x, y, far) { let b = null, bv = 1.25; trees(x, y, far || 200, (t, d) => { const v = d / t.crown; if (v < bv) { bv = v; b = t; } }); return b; }
  function soil(x, y) {
    const w = geo.world, r = geo.room(x, y, 0); if (r) return 'dirt'; if (x >= EAST()) return 'stone'; const W = WW.country && WW.country.wear ? WW.country.wear(w) : null; if (W ? W.at(x, y, 0) > 0.5 || W.at(x, y, 2) > 0.5 : x > EAST() - 500) return 'dirt'; return treeAt(x, y) ? 'leaves' : 'grass';
  }
  const WOOD = /cart|crate|jetty|ship|castle|mast|nest|stall|bench|fence|plank|scaffold|ladder|tree|log|limb|bough|board|beam|table|deck|pitwall|balcony|barrel|landing|steps|counter|chest/;
  WW.groundOf = function (x, y, z) {
    const w = geo.world, wet = w.water && w.water(x, y); if (wet !== null && wet !== undefined && z < wet - 3) return 'water'; geo.floorAt(x, y, z + 6); const o = geo.on, r = geo.room(x, y, z); if (r && r.floor > 30 && z < r.floor + 8) return 'wood'; if (!o || !o.kind) return soil(x, y);
    if (o.soft || o.kind === 'hay' || o.kind === 'roomroof') return 'thatch'; if (o.kind === 'house') { const h = w.houses && w.houses[o.h]; return o.roof === 'flat' ? 'stone' : h && h.tile ? 'slate' : 'thatch'; } if (/barn|shed|awning/.test(o.kind)) return o.roof ? 'thatch' : 'wood'; if (WOOD.test(o.kind)) return 'wood'; return o.roof && o.roof !== 'flat' ? 'slate' : 'stone';
  };

  // ---- A limb gives ------------------------------------------------------------------
  const live = new Map(), GIVE = { most: 6.5, stiff: 90, damp: 5 }; // limbs that move just now: how far the end is down, and how fast it goes
  WW.giveOf = function (h, x, y) { const q = h && live.get(h.id); if (!q) return 0; const u = clamp((geo.local(h, x, y)[0] + h.hw) / (2 * h.hw), 0, 1); return q.d * u * u; };

  WW.makeStir = function (G) {
    const H = (l) => l.map(hex), INK = { stone: H(['#7d7a74', '#69665f', '#8d897f']), slate: H(['#3a4048', '#4a5058', '#5c4a40']), moss: H(['#4d5a2c', '#3f4c28']), dirt: H(['#40301f', '#4d3a27', '#33261a']), blade: H(['#5b6a30', '#6d7437', '#7c7440']), leaves: H(['#86602a', '#a06f2c', '#6b4a22', '#a8873a']), thatch: H(['#a88a50', '#8d7442', '#c0a266', '#6f5b38']), wood: H(['#4a3b2c', '#5d4a36', '#382c20']), drop: hex('#8d9aa8'), mud: hex('#4a3a2a') };
    const l = [], paw = [0, 1, 2, 3].map(() => ({ up: true, x: 0, y: 0, h: 0, owed: 0 })), dust = [0.5, 0.5, 0.5], mist = [0.5, 0.5, 0.5], X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0]; let jobs = [], turn = 0, wet = 0;
    const R = (a, b) => a + (b - a) * random(), pick = (a) => a[(random() * a.length) | 0], much = () => (G.low ? 0.4 : G.quality === 'mid' ? 0.7 : 1), MOST = () => (G.low ? 120 : 460);
    /* One piece. k: chip (flat and hard), clod, leaf, straw, drop, dust, mist. */
    function piece(k, x, h, y, vx, vh, vy, c, size) { if (l.length >= MOST()) l.shift(); const o = { k, x, h, y, vx, vh, vy, c, size, a: R(0, 6.28), b: R(0, 6.28), wa: R(-9, 9), wb: R(-9, 9), t: 0, life: k === 'dust' ? R(0.7, 1.3) : k === 'mist' ? R(0.35, 0.6) : k === 'drop' ? 1.2 : k === 'leaf' ? R(6, 9) : R(2.5, 4.5), lie: false, floor: h - 1, n: (turn++) % 4 }; if (k === 'clod' || k === 'chip') o.wa *= 1.5; l.push(o); return o; }
    /* n pieces of what lies at a place, thrown the way (dx, dy) with speed v, spread out by `wide`, and `lift` of it upward. */
    function throwUp(kind, x, h, y, dx, dy, v, n, wide, lift, clean) {
      n *= much(); let N = floor(n) + (random() < n % 1 ? 1 : 0); const one = (k, c, size, fast, high) => { if (clean && (k === 'dust' || k === 'mist')) return; /* a paw that only takes hold raises no dust */ const a = atan2(dy, dx) + (random() + random() - 1) * wide, q = v * fast * R(0.35, 1.05); return piece(k, x + R(-3, 3), h + R(0.6, 2), y + R(-3, 3), cos(a) * q, lift * v * high * R(0.35, 1.1) + R(15, 45), sin(a) * q, c, size); };
      while (N-- > 0) {
        const r = random(), few = random() ** 2.4; /* most pieces are small, a few are big */ if (kind === 'water') { splash(one, INK.drop, 0.6); if (r < 0.5) one('mist', null, R(5, 9), 0.5, 0.6); continue; }
        if (kind === 'stone' || kind === 'slate' || kind === 'wood') { if (wet > 0.25 && r < 0.85) { splash(one, INK.drop, 0.45); if (r < 0.45) one('mist', null, R(4, 8), 0.6, 0.3); } else if (kind === 'stone' ? r < 0.4 : true) one('chip', kind === 'slate' && random() < 0.45 ? pick(INK.moss) : pick(INK[kind]), kind === 'stone' ? 0.6 + 1.2 * few : 1 + 2.4 * few, 0.9, 0.7); if (wet < 0.4) for (let i = kind === 'stone' ? 0 : 1; i < 2; i++) one('dust', null, R(2, 7), 0.8, 0.16); continue; }
        if (kind === 'thatch') { one('straw', pick(INK.thatch), R(4, 10), 0.8, 0.9); if (wet < 0.4 && r < 0.5) one('dust', null, R(2, 6), 0.7, 0.2); continue; }
        if (kind === 'leaves') { if (r < 0.8) for (let i = 0; i < 3; i++) one('leaf', pick(INK.leaves), R(1.8, 3.4), 1.4, 1.5); else one('clod', pick(INK.dirt), 1.1 + 2.8 * few, 0.9, 0.9); continue; }
        if (kind === 'grass') { if (r < 0.35) one('straw', pick(INK.blade), R(3, 6.5), 0.85, 1); else one('clod', pick(INK.dirt), 1.3 + 3.2 * few, 1, 1); if (wet > 0.3 && random() < 0.6) splash(one, INK.drop, 0.4); continue; }
        if (wet > 0.3) { one('clod', pick(INK.dirt), 1.1 + 2.9 * few, 1, 1); splash(one, INK.mud, 0.6); } else { if (r < 0.6) one('clod', pick(INK.dirt), 1 + 2.6 * few, 0.9, 0.8); for (let i = 0; i < 2; i++) one('dust', null, R(2, 8), 0.7, 0.22); }
      }
    }
    /* Water never comes as a single drop. */
    function splash(one, c, big) { for (let i = 0; i < 3; i++) one('drop', c, big * R(0.6, 1.9), 1.15, 0.85); }
    /* Leaves come down out of a crown when he shakes it. */
    function shake(x, y, h, n) { const t = treeAt(x, y); if (!t || t.kind === 'pine' && random() < 0.3) return; const c = (WW.country && WW.country.HUE[t.kind]) || INK.leaves; n *= much(); for (let i = 0; i < n; i++) { const a = R(0, 6.28), d = R(0.1, 0.75) * t.crown, o = piece('leaf', x + cos(a) * d, h + R(-25, 45), y + sin(a) * d, R(-12, 12), R(-20, 20), R(-12, 12), pick(c), t.kind === 'pine' ? R(0.7, 1.2) : R(1.2, 2.1)); o.life = R(8, 12); } }

    function hear(f) {
      const h = f.z || 0; if (f.k === 'land') { const v = clamp(f.v / 700, 0.12, 1.1), kind = WW.groundOf(f.x, f.y, h); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + random(); jobs.push([kind, f.x + cos(a) * 9, h, f.y + sin(a) * 9, cos(a), sin(a), 60 + 150 * v, (f.soft ? 9 : 5) * v, 0.6, 0.6]); } if (f.perch) shake(f.x, f.y, h, 10 + 26 * v); }
      else if (f.k === 'jump') { if (f.high > 0.1) jobs.push('push', f.high); } else if (f.k === 'slam') for (let i = 0; i < 8; i++) jobs.push([WW.groundOf(f.x, f.y, h), f.x, h, f.y, cos(i * 0.785), sin(i * 0.785), 190, 3, 0.5, 0.6]);
      else if (f.k === 'bowl') jobs.push([WW.groundOf(f.x, f.y, 0), f.x, h - 34, f.y, 1, 0, 90, 5, 3.1, 0.5]); else if (f.k === 'grab') { const kind = WW.groundOf(f.x, f.y, h); jobs.push([kind, f.x, h, f.y, 1, 0, f.slid ? 110 : 50, f.slid ? 10 : 3, 3.1, 0.2, !f.slid]); if (kind === 'wood') shake(f.x, f.y, h, 8); }
    }
    /* Before he is drawn: the limb under him goes down with his weight and swings back up when he leaves it. me.z follows. */
    function give(s, me, dt) {
      const p = s.player, h = p.ground && p.perch ? geo.world.parts[p.perch - 1] : null; if (h && h.live && !live.has(h.id)) live.set(h.id, { d: 0, v: 0, h }); const T = min(dt, 0.05);
      for (const [id, q] of live) { const u = h && h.id === id ? clamp((geo.local(q.h, me.x, me.y)[0] + q.h.hw) / (2 * q.h.hw), 0, 1) : 0, to = GIVE.most * u; for (let i = 0; i < 2; i++) { q.v += ((to - q.d) * GIVE.stiff - q.v * GIVE.damp) * T / 2; q.d += q.v * T / 2; } q.d = clamp(q.d, -4, 14); if (!u && abs(q.d) < 0.05 && abs(q.v) < 0.5) live.delete(id); }
      if (h && h.live) me.z -= WW.giveOf(h, me.x, me.y);
    }
    function dropped(p, v) { const h = p.perch ? geo.world.parts[p.perch - 1] : null; if (h && h.live) { if (!live.has(h.id)) live.set(h.id, { d: 0, v: 0, h }); live.get(h.id).v += min(110, v * 0.2); } }

    /* His paws, once a picture: one that comes down fast throws a little back, one that slides throws ahead of itself as long as it slides. */
    function paws(s, dt, rig) {
      const p = s.player, V = hypot(p.vx, p.vy), sl = p.slide, sx = sl ? sl.x : p.vx, sy = sl ? sl.y : p.vy, v = sl ? hypot(sl.x, sl.y) : V, slides = p.ground && p.state === 'free' && v > 45 && (sl || p.brake > 0.35 || p.glide > 0), run = clamp((V - 190) / 330, 0, 1);
      for (let i = 0; i < 4; i++) {
        const J = rig.J[i], q = paw[i], x = J[9], h = J[10], y = J[11], f = p.ground ? geo.floorAt(x, y, h + 10) - WW.giveOf(geo.on, x, y) : -1e9, on = h - f < 3.2; if (hypot(x - q.x, y - q.y) > 120) q.up = false;
        if (on && slides) { q.owed += dt * (14 + 64 * clamp(v / 400, 0, 1)); if (q.owed >= 1) { const n = floor(q.owed); q.owed -= n; const c = 1 / (v || 1); throwUp(WW.groundOf(x, y, h), x + sx * c * 3, f, y + sy * c * 3, sx * c, sy * c, 50 + v * 0.7, n, 0.8, 0.6); } }
        else if (on && q.up && run > 0.02 && V > 0) throwUp(WW.groundOf(x, y, h), x, f, y, -p.vx / V, -p.vy / V, 50 + 150 * run, (i < 2 ? 5 : 2.6) * run, 0.8, 0.75);
        if (on && q.up && p.perch && V > 60) shake(x, y, f, 1.2); if (on) q.up = false; else if (h - f > 4.5) q.up = true; q.x = x; q.y = y;
      }
    }
    function step(o, dt) {
      o.t += dt; if (o.lie) return; const air = { leaf: 3.6, straw: 2.2, dust: 2.6, mist: 3, drop: 0.5, clod: 0.3, chip: 0.4 }[o.k], g = { leaf: 260, straw: 400, dust: -8, mist: 70 }[o.k] || 480, e = exp(-air * dt); o.vx *= e; o.vy *= e; o.vh = o.vh * e - g * dt; if (o.k === 'leaf') { const w = 26 * dt * min(1, o.t); o.x += cos(o.t * 3.1 + o.a) * w; o.y += sin(o.t * 2.6 + o.b) * w; }
      o.x += o.vx * dt; o.h += o.vh * dt; o.y += o.vy * dt; o.a += o.wa * dt; o.b += o.wb * dt; if (o.k === 'dust' || o.k === 'mist') { if (o.h < o.floor + 1) o.h = o.floor + 1; return; }
      if (o.vh < 0 && (G.low ? o.t < 0.1 : (turn + o.n) % 3 === 0) || o.h < o.floor) o.floor = geo.floorAt(o.x, o.y, o.h + 8); if (o.h > o.floor + 0.3) return; if (o.k === 'drop') { o.t = 9; return; } o.h = o.floor + 0.35 + o.n * 0.12; if (o.k === 'clod' && o.vh < -140) { o.vh *= -0.22; o.vx *= 0.4; o.vy *= 0.4; o.h += 0.3; return; } o.lie = true; o.b = 0; o.t = min(o.t, o.life - 0.4); o.life = o.t + (o.k === 'leaf' ? 5 : 3.5) + random(); // solid things lie for some seconds
    }
    /* A little box that has turned by a round the upright and by b over. */
    function box(o, long, high, broad, k) { const ca = cos(o.a), sa = sin(o.a), cb = cos(o.b), sb = sin(o.b); X[0] = ca * cb * long * k; X[1] = sb * long * k; X[2] = sa * cb * long * k; Y[0] = -ca * sb * high * k; Y[1] = cb * high * k; Y[2] = -sa * sb * high * k; Z[0] = -sa * broad * k; Z[1] = 0; Z[2] = ca * broad * k; G.box(o.x, o.h, o.y, X, Y, Z, o.c, 0, 0, 0, 0); }
    function draw(s, me, dt, rig, L) {
      wet = (s.night && s.night.weather && s.night.weather.wet) || 0; const p = s.player; turn++;
      let lamp = 0; for (const q of L.lamps || []) { const d = hypot(q.x - me.x, q.y - me.z, q.z - me.y); if (d < q.r) lamp += (1 - d / q.r) ** 2; } lamp = min(1, lamp); for (let i = 0; i < 3; i++) { const b = sqrt(L.sky[i] + L.sunC[i] * 0.4); dust[i] = min(0.9, b * [0.6, 0.55, 0.48][i] + lamp * [0.2, 0.16, 0.11][i]); mist[i] = min(0.9, b * [0.72, 0.76, 0.8][i] + lamp * [0.4, 0.32, 0.22][i]); } const grey = (dust[0] + dust[1] + dust[2]) / 3; for (let i = 0; i < 3; i++) dust[i] += (grey - dust[i]) * 0.55; /* the sun is warm, dust is not a flame */
      for (let i = 0; i < jobs.length; i++) { const q = jobs[i]; if (q === 'push') { const v = hypot(p.vx, p.vy) || 1, k = jobs[++i], x = me.x, y = me.y, h = geo.floorAt(x, y, me.z); throwUp(WW.groundOf(x, y, h), x - cos(p.heading) * 14, h, y - sin(p.heading) * 14, -p.vx / v, -p.vy / v, 70 + 130 * k, 5 + 13 * k, 0.9, 0.6); if (WOOD.test((geo.on || {}).kind)) shake(x, y, h, 14 * k); } else throwUp(...q); } jobs = [];
      if (dt > 0 && p.form === 'wolf' && rig && rig.J && !p.sub && p.hp > 0) paws(s, dt, rig);
      for (let i = l.length - 1; i >= 0; i--) { const o = l[i]; if (dt > 0) step(o, dt); if (o.t >= o.life) { l.splice(i, 1); continue; } const u = o.t / o.life, k = min(1, (o.life - o.t) * 2.5);
        if (o.k === 'dust') G.sprite(o.x, o.h, o.y, o.size + 15 * sqrt(u), dust, 0.12 * (1 - u) * min(1, u * 9), 0); else if (o.k === 'mist') G.sprite(o.x, o.h, o.y, o.size + 14 * sqrt(u), mist, 0.18 * (1 - u) * min(1, u * 9), 0);
        else if (o.k === 'drop') { const c = 0.009; G.cap(o.x, o.h, o.y, o.x - o.vx * c, o.h - o.vh * c, o.y - o.vy * c, o.size * 0.5, o.size * 0.25, o.c, 0.04, 0, 0.3, 0); }
        else if (o.k === 'clod') { if (o.size < 2) box(o, o.size, o.size * 0.7, o.size * 0.85, k); else { const w = o.size * 0.55 * k, c = cos(o.b) * w * 1.3; /* a big one is a lump, thick at one end */ G.cap(o.x, o.h, o.y, o.x + cos(o.a) * c, o.h + sin(o.b) * w, o.y + sin(o.a) * c, w * 0.9, w * 0.45, o.c, 0, 0, 0, 0); } } else if (o.k === 'chip') box(o, o.size * 1.3, o.size * 0.25, o.size * 0.7, k); else if (o.k === 'leaf') box(o, o.size * 1.5, 0.12, o.size, k); else box(o, o.size, 0.22, 0.28, k); }
      limbs(me);
    }

    // ---- The limbs near him ----------------------------------------------------------
    const BARK = hex('#41372c'), BIRCH = hex('#aca89c'), hue = new Map(), far = [];
    /* Bent by his weight, thick at the trunk, with two twigs that go on into the leaves. The upper side is where the rules let him stand. */
    function limbs(me) {
      const eye = G.eye, reach = G.low ? 380 : 760; far.length = 0; trees(me.x, me.y, reach, (t, d) => { if (t.limbs) far.push(t, d); }); const cx = G.fwd[0], cy = G.fwd[2];
      for (let i = 0; i < far.length; i += 2) {
        const t = far[i], near = far[i + 1] < 420; if ((t.x - eye[0]) * cx + (t.y - eye[2]) * cy < -t.crown) continue; let c = hue.get(t); if (!c) { const k = 0.85 + ((t.x * 7 + t.y * 3) % 10) * 0.04; hue.set(t, (c = (t.kind === 'birch' ? BIRCH : BARK).map((v) => v * k))); }
        for (const b of t.limbs) {
          const q = b.id === undefined ? find(t, b) : live.get(b.id), d = q ? q.d : 0, ca = cos(b.a), sa = sin(b.a), at = (u) => b.top - d * u * u, r0 = 5.6, r1 = 4.6, r2 = 2.9, m = 0.55, x0 = t.x + ca * 2, y0 = t.y + sa * 2, xm = t.x + ca * b.len * m, ym = t.y + sa * b.len * m, x1 = t.x + ca * b.len, y1 = t.y + sa * b.len, hm = at(m) - r1, h1 = at(1) - r2; // drawn a little thicker than it is wide: he has something to stand on
          G.cap(x0, b.top - 7, y0, xm, hm, ym, r0, r1, c); G.cap(xm, hm, ym, x1, h1, y1, r1, r2, c); if (!near) continue; const w = b.len * 0.34;
          G.cap(x1, h1, y1, x1 + ca * w, h1 + w * 0.5, y1 + sa * w, 2.4, 0.3, c); for (const e of [1, -1]) { const u = e > 0 ? 0.62 : 0.82, n = b.a + e * 0.85, x = t.x + ca * b.len * u, y = t.y + sa * b.len * u, h = at(u) - 3; G.cap(x, h, y, x + cos(n) * w * 1.2, h + w * 0.55, y + sin(n) * w * 1.2, 1.9, 0.25, c); }
        }
      }
    }
    function find(t, b) { b.id = -1; for (const h of geo.near(t.x + cos(b.a) * b.len * 0.7, t.y + sin(b.a) * b.len * 0.7, 4)) if (h.live && abs(h.a - b.a) < 1e-6) b.id = h.id; return live.get(b.id); }
    return { hear, give, dropped, draw, reset() { l.length = 0; jobs = []; live.clear(); for (const q of paw) q.up = false; }, get many() { return l.length; } };
  };
})(typeof window !== 'undefined' ? window : globalThis);
