/* What the signs on the screen look like: bars torn into iron that come when they matter, the moon on its way to dawn, the stomach that says what it is, the bar of a great opponent.
 * WW.makeLook(g) draws on the 2D canvas over the game, in CSS pixels. It knows nothing of the rules: makeHud (view.js) tells it what is true (st), and it draws that.
 * Everything here is made once by js/forge.js and kept. The still parts (vitals, moon, prey, boss, place) are pictures of their own, drawn again only when what they show has changed. */
(function (root) {
  const WW = root.WW, F = WW.forge, { clamp, mix, smooth } = F, { PI, sin, cos, min, max, round, floor, atan2, hypot, abs } = Math, T = F.FONT, BIG = F.BIG;
  const PALE = '#eee6d4', DIM = '#bfb7a8', BLOOD = [176, 30, 24], RED = [206, 36, 24], GHOST = [206, 188, 152], BREATH = [204, 160, 74], SPENT = [128, 112, 82], PAID = [255, 246, 222];
  const RIP = { h: 12.8, least: 10.5, lip: 3, bow: 0.3, rise: 0.24, mat: 'worn', gap: 1.42, in: 13, lit: 0.7, foe: 8.6 }, MOON = { R: 46, B: 7, a0: 1.02, bead: 6 }, HOPS = 215; // HOPS: the most health he can ever have, which gives the bars their measure
  const clock = (t) => { t = max(0, Math.ceil(t)); return floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  WW.makeLook = function (g) {
    const X = F.bench(g), scratch = F.canvas(1, 1).getContext('2d'); let queue = [], now = 0; const beam = (a) => 0.8 + 0.2 * sin(now * a);

    /* Where things may stand. st.thumb: thumb buttons are on the screen, so health lies beside Pause and the corner below belongs to the thumb. st.inset: what a notch takes. */
    function lay(st) { const I = st.inset || { l: 0, r: 0, t: 0, b: 0 }, up = !!st.thumb; X.thumb = up; X.slim = X.W < 560; X.narrow = X.W < 720; X.x0 = I.l + (up ? 74 : X.m); X.x1 = X.W - I.r - X.m; X.y0 = I.t + (up ? 9 : X.m); X.y1 = X.H - I.b - X.m; X.u = ((X.slim ? 280 : 330) * X.k) / 165; X.tall = up && X.H > X.W; X.moonless = up && !X.tall && !!st.boss && X.W < 760; } // tall: a phone held upright

    // ---- Health, breath, hunger, the instinct at work ----
    const blood = (st) => { const hp = st.hp / st.max; return [[hp, max(hp, st.was.hp), GHOST, 'dull', 0.95], [0, hp, RED, 'wet', 1, RIP.lit]]; };
    const breath = (st) => { const b = st.breath, l = [[b, max(b, st.was.breath), GHOST, 'dull', 0.55], [0, b, st.tired ? SPENT : BREATH, 'wet', 1]]; if (st.spend > 0) l.push([b, b + st.spend, PAID, 'dull', X.still ? 0.9 : beam(14)]); return l; };
    /* Four fangs, one for each step of his strength. Only when one is won. */
    const fang = (z, q, r) => { z.beginPath(); z.moveTo(q - r * 0.42, q - r * 0.9); z.quadraticCurveTo(q, q - r * 0.66, q + r * 0.42, q - r * 0.9); z.bezierCurveTo(q + r * 0.42, q, q + r * 0.16, q + r * 0.55, q - r * 0.2, q + r); z.bezierCurveTo(q - r * 0.02, q + r * 0.3, q - r * 0.3, q - r * 0.2, q - r * 0.42, q - r * 0.9); z.fill(); };
    function fangs(st, x, y) { const r = X.n(13, 11), q = r + 5; for (let i = 0; i < 4; i++) { const on = i <= st.step, cx = x + r * 0.8 + i * r * 1.75, cy = y + r * 1.25; X.put(X.piece(['step', on, i].join(), q * 2, q * 2, () => [{ draw: (z) => fang(z, q, r), mat: on ? 'bone' : 'iron', rise: r * 0.24, bevel: r * 0.26 }], { seed: i + 2, shadow: 2 }), cx - q, cy - q); if (i === st.step) X.glow(cx, cy, r * 3, '255,220,160', st.won); } }
    function vitals(st) {
      const M = st.M, h1 = X.n(RIP.h, RIP.least), h2 = h1 * 0.78, x = X.x0 + h1 * 1.5, y = X.y0 + h1 * 0.9, y2 = y + mix(0, h1 * RIP.gap, M.hp), len = st.max * X.u, hp = st.hp / st.max;
      if (hp < 0.3) X.fade(M.hp, () => X.glow(x + len * 0.12, y, X.n(76), '210,30,20', 0.22 + 0.3 * st.beat));
      X.fade(M.hp, () => X.rip('hp', x, y, len, h1, { ...RIP, sd: 3 }, blood(st))); X.fade(M.br, () => { const bx = x + X.n(RIP.in, RIP.in * 0.6) * M.hp + (st.no > 0 && !X.still ? sin(st.no * 55) * 4 : 0) /* he had no breath for that */, bl = 145 * X.u; X.rip('br', bx, y2, bl, h2, { ...RIP, lip: RIP.lip * 0.85, sd: 5 }, breath(st)); if (st.tired) { X.g.fillStyle = 'rgba(255,246,222,.95)'; X.g.fillRect(bx + bl * st.wind, y2 - h2 * 0.42, 1.6, h2 * 0.84); /* there he can run again */ } });
      let low = M.br > 0.01 ? y2 + h2 : M.hp > 0.01 ? y + h1 : X.y0; if (st.won > 0 && M.hp > 0.01) { X.fade(M.hp, () => fangs(st, x, low - h2 * 0.2)); low += X.n(13, 11) * 2.4; }
      X.fade(M.hp, () => X.takes('health', x, y - h1 / 2, len, h1)); X.fade(M.br, () => X.takes('breath', x, y2 - h2 / 2, 145 * X.u, h2)); row(st, low);
    }
    function row(st, low) {
      const b = st.belly, r = X.n(16, 13), y = low + r + X.n(7, 5); let x = X.x0 + X.n(4);
      if (b.a > 0.01) { X.fade(b.a, () => { X.belly(x + r, y, r * 1.16, st.hunger, st.starve ? st.beat : 0); X.takes('hunger', x, y - r, r * 2, r * 2); X.fade(b.say, () => { const a = X.px(20), c = X.px(15.5), tx = x + r * 2 + X.n(10, 8); X.text(b.name, tx, y - a * 0.42, { f: T, px: a, w: 600, c: st.starve ? '#ff9a7c' : PALE }); X.text(b.line, tx, y + c * 0.72, { f: T, px: c, w: 400, c: '#d8d0bf' }); }); }); x += r * 2 + X.n(16, 12) + (b.say > 0.01 ? max(X.wide(b.name, { f: T, px: X.px(20), w: 600 }), X.wide(b.line, { f: T, px: X.px(15.5), w: 400 })) + X.n(14, 10) : 0); }
      const i = st.inst; if (i) X.fade(i.a, () => { X.glow(x + r, y, r * 2.8, '255,190,112', 0.62); X.sign(i.k, x + r, y, r, 'lit'); X.takes('instinct', x, y - r, r * 2, r * 2); });
    }

    // ---- The moon on its way to dawn. The map is there only while he hunts ----
    function moon(st) {
      const g = X.g, { R, B, x, y } = place0(), a0 = PI * MOON.a0, a1 = PI * (3 - MOON.a0), an = mix(a0, a1, clamp(st.gone, 0, 1)), Q = R + B * 2 + 6, thin = (u) => Math.pow(max(0, sin(PI * u)), 0.45);
      const arc = (q, half, cut = 0) => { q.beginPath(); for (const s of [1, -1]) for (let i = 0; i <= 60; i++) { const u = (s > 0 ? i : 60 - i) / 60, a = mix(a0 + cut, a1 - cut, u), r = R + s * half(u); q.lineTo(Q + cos(a) * r, Q + sin(a) * r); } q.closePath(); q.fill(); };
      if (st.map) { X.glow(x, y, R * 1.25, '4,4,10', 0.8); town(st.map, x, y, R - B * 0.6); }
      X.put(X.piece('moonway', Q * 2, Q * 2, () => [{ draw: (q) => arc(q, (u) => (B / 2) * thin(u) * (1 + 0.5 * (F.noise(u * 40, 7) - 0.5))), mat: 'worn', rise: B * 0.34, bevel: B * 0.36 }, { draw: (q) => arc(q, (u) => B * 0.17 * thin(u), 0.08), mat: 'pit', rise: B * 0.3, bevel: 0.8, sink: 1 }], { seed: 8, shadow: 3, dark: 0.85 }), x - Q, y - Q);
      g.lineCap = 'round'; g.lineWidth = max(1.2, B * 0.2); g.strokeStyle = 'rgba(224,228,240,.9)'; g.beginPath(); g.arc(x, y, R, a0 + 0.09, max(a0 + 0.1, an)); g.stroke(); X.glow(x + cos(a1) * R, y + sin(a1) * R, B * 1.7, '255,146,76', 1);
      const mx = x + cos(an) * R, my = y + sin(an) * R, mr = X.n(MOON.bead, MOON.bead * 0.82); X.glow(mx, my, mr * 3.4, '218,228,255', 0.85); X.put(X.piece('moonbead', mr * 2 + 6, mr * 2 + 6, () => [{ draw: (q) => F.ring(q, mr + 3, mr + 3, mr), mat: 'bone', rise: mr * 0.5, bevel: mr * 0.8 }], { shadow: 1.5 }), mx - mr - 3, my - mr - 3);
      const px = X.px(19), px2 = X.px(14.5), c = st.soon ? '#ffb27a' : PALE, s = clock(st.left); if (st.map) X.text(s, x, y + R * 0.98 + px * 0.62, { f: T, px, w: 500, al: 'c', c }); else { const ty = y - R * 0.3; X.text(s, x, ty, { f: T, px, w: 500, al: 'c', c }); X.text('to dawn', x, ty + (px + px2) * 0.58, { f: T, px: px2, w: 400, al: 'c', c: DIM }); }
      X.takes('moon', x - R - B * 0.5, y - R - B * 0.5, R * 2 + B, st.map ? R * 2 + B + px : R * 1.6);
    }
    const place0 = () => { const R = X.n(MOON.R, MOON.R * 0.68), B = X.n(MOON.B, MOON.B * 0.8); return { R, B, x: X.x1 - R - B, y: X.y0 + R + B }; };
    /* The ways round him, the way he looks at the top. m: ways, a canvas of the whole town; w, h, how large that town is; x, y, yaw; reach; dots [kind, x, y, seen far off] */
    const DOT = { great: '#c9a0ff', hot: '#ff5a3c', search: '#ffb43c', eye: '#f4ead2', wood: '#8fbf6a', bell: '#ffd75e', bird: '#ffd75e', prey: '#ef5238' };
    function town(m, x, y, R) {
      const g = X.g, n = R * 2, k = R / m.reach, a = -m.yaw - PI / 2, ca = cos(a), sa = sin(a), S = X.S, c = X.free('ways', n, n, () => {}), q = c.getContext('2d');
      q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, c.width, c.height); q.setTransform(S, 0, 0, S, R * S, R * S); q.save(); q.rotate(a); q.scale(k, k); q.translate(-m.x, -m.y); q.drawImage(m.ways, 0, 0, m.w, m.h); q.restore(); q.globalCompositeOperation = 'destination-in'; const f = q.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, '#000'); f.addColorStop(0.6, 'rgba(0,0,0,.85)'); f.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = f; q.fillRect(-R, -R, n, n); X.put(c, x - R, y - R);
      const r = X.n(6.5, 5); g.save(); g.translate(x, y); for (const [kind, wx, wy, far] of m.dots) {
        let dx = (wx - m.x) * k, dy = (wy - m.y) * k; const d = hypot(dx, dy), l = R * 0.88; if (d > l) { if (!far) continue; dx *= l / d; dy *= l / d; } const px = dx * ca - dy * sa, py = dx * sa + dy * ca; g.beginPath();
        if (kind === 'great') { g.moveTo(px, py - r); g.lineTo(px + r * 0.8, py); g.lineTo(px, py + r); g.lineTo(px - r * 0.8, py); } else if (kind === 'wood') { g.moveTo(px, py - r * 0.9); g.lineTo(px + r * 0.8, py + r * 0.6); g.lineTo(px - r * 0.8, py + r * 0.6); } else if (kind === 'bell') { g.arc(px, py - r * 0.1, r * 0.6, PI, 0); g.lineTo(px + r * 0.8, py + r * 0.7); g.lineTo(px - r * 0.8, py + r * 0.7); } else g.arc(px, py, r * (kind === 'eye' ? 0.42 : 0.56), 0, 7);
        g.closePath(); g.fillStyle = DOT[kind]; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(8,8,10,.85)'; g.stroke();
      }
      g.rotate(m.heading + a + PI / 2); g.beginPath(); g.moveTo(0, -r * 1.25); g.lineTo(r * 0.85, r); g.lineTo(0, r * 0.45); g.lineTo(-r * 0.85, r); g.closePath(); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(8,8,10,.9)'; g.stroke(); g.restore();
    }

    // ---- The one he is after: at the bottom right; with thumbs on the screen beside the moon ----
    const preyAt = (st) => { const s = st.scent, r = X.n(21, 15), a = X.px(21), b = X.px(16), up = X.thumb, P = place0(), xr = up ? P.x - P.R - P.B - X.n(12, 10) : X.x1, y = up ? X.y0 + a * 1.25 : X.y1 - a * 1.1; return { r, a, b, xr, y, w: max(X.wide(s.name, { f: T, px: a, w: 600 }), X.wide(s.line, { f: T, px: b, w: 500 })) }; };
    function prey(st) {
      const s = st.scent, g = X.g, { r, a, b, xr, y, w } = preyAt(st), gx = xr - r, tx = xr - r * 2 - X.n(11, 8); X.shade(tx - w / 2 + r, y, w * 0.9 + r, a * 2.2, 0.5); X.glow(gx, y, r * 2, '255,70,44', 0.22 + 0.2 * s.k); X.sign('man', gx, y, r, 'bone');
      X.text(s.name, tx, y - a * 0.62, { f: T, px: a, w: 600, al: 'r', c: PALE }); X.text(s.line, tx, y + b * 0.98, { f: T, px: b, w: 500, al: 'r', c: s.k > 0 ? '#ff9d86' : DIM });
      const q = g.createLinearGradient(tx - w, 0, tx, 0); q.addColorStop(0, 'rgba(255,70,44,0)'); q.addColorStop(clamp(1 - s.k, 0.02, 0.98), 'rgba(255,70,44,.22)'); q.addColorStop(1, s.k > 0 ? 'rgba(255,92,62,1)' : 'rgba(255,70,44,.22)'); g.fillStyle = q; g.fillRect(tx - w, y + a * 0.12, w, X.n(2, 1.6)); X.takes('prey', gx - r, y - r, r * 2, r * 2);
    }

    // ---- A great opponent: a bar of hammered iron, his name over it, his guard under it ----
    /* His guard: it fills from the middle outward, and glows when it is full. */
    function guard(x, y, w, h, k, open) { if (!WW.signs) return; /* only with signs in a fight: without them his body says how his guard stands */ const g = X.g, half = (w / 2) * k, q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0), hot = open ? '#fff3cf' : k > 0.7 ? '#ffb04a' : '#e0913a'; g.fillStyle = 'rgba(6,6,9,.78)'; g.fillRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2); q.addColorStop(0, hot); q.addColorStop(0.5, '#8f4f1c'); q.addColorStop(1, hot); g.fillStyle = q; g.fillRect(x - half, y - h / 2, half * 2, h); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x - half, y - h / 2, half * 2, max(1, h * 0.3)); if (k > 0.05) for (const s of [-1, 1]) X.glow(x + s * half, y, h * 2.4, '255,190,100', 0.8 * k); if (open) { g.save(); g.translate(x, y); g.scale(1, min(1, (h * 8) / (w * 0.6))); X.glow(0, 0, w * 0.6, '255,226,160', X.still ? 0.4 : 0.3 + 0.25 * sin(now * 12)); g.restore(); } /* flat along the bar: a round one would be cut off at the edge of the picture it lies in */ }
    function iron(key, x, y, len, o, parts) {
      const S = X.S, P = 6, h = o.out + P * 2, g = X.g, top = y - o.inn / 2, base = g.globalAlpha; X.put(X.piece('iron' + key + round(len), len + P * 2 + 4, h, () => [{ draw: (q) => F.jag(q, P - 2, P, P + len + 3, P + o.out, 1.1, o.sd), mat: 'iron', rise: o.out * 0.17, bevel: o.out * 0.24 }, { draw: (q) => F.slab(q, P, P + (o.out - o.inn) / 2, len, o.inn, o.inn / 2), mat: 'pit', rise: o.out * 0.2, bevel: 1.2, sink: 1 }], { seed: o.sd, shadow: 3 }), x - P, y - h / 2);
      g.save(); g.beginPath(); g.rect(x, top, len, o.inn); g.clip(); for (const [from, to, col, kind, a] of parts) { const f = X.pic(['fill', col, kind, round(o.inn * 10), round(len)].join(), () => F.fill(len, o.inn, S, col, kind, o.sd)); if (to - from < 0.001) continue; g.globalAlpha = base * a; X.part(f, x, top, from * len, to * len); if (kind === 'wet') { g.fillStyle = 'rgba(255,214,180,.75)'; g.fillRect(x + to * len - 1.2, top + o.inn * 0.12, 1.2, o.inn * 0.76); } g.globalAlpha = base; }
      const s = g.createLinearGradient(0, top, 0, top + o.inn); s.addColorStop(0, 'rgba(0,0,0,.62)'); s.addColorStop(0.3, 'rgba(0,0,0,.05)'); s.addColorStop(0.75, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = s; g.fillRect(x, top, len, o.inn); g.restore();
    }
    const bossAt = () => { const up = X.thumb, h = X.n(18, 14), px = X.px(up ? 26 : 30), P = place0(), left = X.x0 + HOPS * X.u + h * 2.6, end = (X.moonless ? X.x1 : P.x - P.R - P.B) - h * 2.6, w = round(X.tall ? X.W - X.m * 2 - h * 5.2 : up ? max(120, min(end - left, 460)) : min(X.W * (X.narrow ? 0.7 : 0.54), X.W - X.m * 5)), mid = up && !X.tall ? left + (end - left) / 2 : X.W / 2; return { up, h, px, w, mid, x: mid - w / 2, y: X.tall ? X.y0 + 168 : up ? X.y0 + h * 0.9 : X.y1 - X.n(30, 24) }; };
    function boss(st) {
      const b = st.boss, { up, h, px, w, mid, x, y } = bossAt(), l = h * 2, m = l + 6, n = h * 1.3 + 6; X.shade(mid, y + (up ? 0.7 : -0.5) * px, w * 0.72, px * 2.1, 0.7);
      iron('boss', x, y, w, { out: h, inn: h * 0.55, sd: 14 }, [[b.hp, max(b.hp, st.was.boss), GHOST, 'dull', 1], [0, b.hp, BLOOD, 'wet', 1]]);
      for (const s of [-1, 1]) X.put(X.piece('bossend' + s, l * 2 + 12, h * 2.6 + 12, () => [{ draw: (q) => { for (const v of [-1, 1]) { q.save(); q.translate(m, n); q.scale(s, v); q.beginPath(); q.moveTo(h * 0.1, h * 0.05); q.bezierCurveTo(l * 0.3, h * 0.1, l * 0.62, h * 0.5, l * 0.98, h * 1.22); q.bezierCurveTo(l * 0.62, h * 0.98, l * 0.24, h * 0.92, h * 0.1, h * 0.78); q.closePath(); q.fill(); q.restore(); } }, mat: 'bone', rise: h * 0.24, bevel: h * 0.3 }, { draw: (q) => { q.save(); q.translate(m, n); q.rotate(PI / 4); q.fillRect(-h * 0.52, -h * 0.52, h * 1.04, h * 1.04); q.restore(); }, mat: 'iron', rise: h * 0.26, bevel: h * 0.2 }, { draw: (q) => F.ring(q, m, n, h * 0.2), mat: 'steel', rise: h * 0.14, bevel: h * 0.2 }], { seed: 6 + s, shadow: 3 }), (s < 0 ? x : x + w) - l - 6, y - h * 1.3 - 6);
      guard(mid, y + h * 0.5 + X.n(6, 5), w * 0.76, X.n(4, 3.6), b.guard, b.open); title(b.name, mid, up ? y + h * 0.5 + X.n(10, 8) + px * 0.66 : y - h * 1.1 - px * 0.6, px); X.takes('boss', x, y - h / 2, w, h + X.n(9, 7));
    }
    const title = (s, x, y, px, mat) => X.text(s, x, y, { f: BIG, px, w: 400, al: 'c', mat: mat || 'bone' });

    // ---- For a moment ----
    /* The name of a district. */
    const placePx = () => X.px(X.thumb ? 52 : 64), placeY = () => X.H * (X.thumb ? 0.3 : 0.27);
    function place(p) { const px = placePx(), y = placeY(), s = X.px(18); X.shade(X.W / 2, y + px * 0.2, X.W * 0.42, px * 1.7, 0.5); title(p.name, X.W / 2, y, px); X.rule(X.W / 2, y + px * 0.72, min(X.W * 0.6, X.n(420))); if (p.sub) X.text(p.sub, X.W / 2, y + px * 0.72 + s * 1.25, { f: T, px: s, w: 400, al: 'c', c: '#d2c8b4' }); }
    const lines = (s, most, o) => { const l = ['']; for (const w of s.split(' ')) { const t = l[l.length - 1] + (l[l.length - 1] ? ' ' : '') + w; if (X.wide(t, o) > most && l[l.length - 1]) l.push(w); else l[l.length - 1] = t; } return l; };
    /* The night is over: dawn, or death. */
    function end(e) {
      const g = X.g, { W, H } = X, dawn = e.kind === 'dawn'; g.save(); g.globalAlpha = e.a; const q = g.createLinearGradient(0, 0, 0, H); for (const [p, v] of [[0, 0.42], [0.28, 0.72], [0.5, 0.86], [0.72, 0.72], [1, 0.42]]) q.addColorStop(p, dawn ? `rgba(16,10,16,${(v - 0.36) * 1.25})` : `rgba(9,3,4,${v * 1.04})`); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore();
      const px = X.px(X.slim ? 76 : 88), y = H * 0.45, o = { f: T, px: X.px(20), w: 400, al: 'c', c: '#d8cdb8' }; X.fade(smooth(0.35, 1, e.a), () => { X.glow(W / 2, y, W * 0.36, dawn ? '255,176,110' : '150,20,12', dawn ? 0.22 : 0.26); title(e.word, W / 2, y, px, dawn ? 'bone' : 'wax'); X.rule(W / 2, y + px * 0.7, min(W * 0.7, X.n(460))); lines(e.sub, min(W * 0.8, X.n(640)), o).forEach((t, i) => X.text(t, W / 2, y + px * 0.7 + o.px * (1.4 + i * 1.25), o)); });
    }
    /* A key: a small bone tile. Gives its width. */
    const keyWide = (s, px) => max(px * 1.5, X.wide(s, { f: T, px, w: 600 }) + px * 0.8);
    function key(s, x, y, px) { const w = keyWide(s, px), h = px * 1.5, P = 4; X.put(X.piece(['key', s, px].join(), w + P * 2, h + P * 2, () => [{ draw: (q) => F.slab(q, P, P, w, h, px * 0.22), mat: 'bone', rise: px * 0.16, bevel: px * 0.2 }], { seed: 2 + s.length, shadow: 2 }), x - P, y - h / 2 - P); X.text(s, x + w / 2, y, { f: T, px, w: 600, al: 'c', c: '#1b130c', halo: null }); return w; }
    /* The one key that matters now. Where there are thumb buttons the button itself lights up instead. */
    function prompt(p) { const px = X.px(19), o = { f: T, px, w: 500, c: PALE }, kw = keyWide(p.key, px), all = kw + px * 0.6 + X.wide(p.word, o), mid = X.thumb && !X.tall ? min(X.W / 2, X.x1 - 254 - all / 2) : X.W / 2, x = mid - all / 2, y = X.y1 - (X.tall ? 262 : X.n(47, 34)); /* clear of the thumb buttons */ X.shade(mid, y, all * 0.8, px * 1.5); key(p.key, x, y, px); X.text(p.word, x + kw + px * 0.6, y, o); X.takes('key ' + p.key, x, y - px, all, px * 2); }
    /* Somebody in his jaws: what he can do now, and what each of it costs. list: [key, word, what comes of it]; i: which he is doing; left: how long he can still hold him, null when that does not run out. */
    function choice(c) {
      const up = X.thumb, px = X.px(up ? 17 : 20), s = X.px(up ? 13 : 16), row = up ? px * 1.35 + s * 1.3 + 7 : max(44, px * 2.6), kw = max(...c.list.map((l) => keyWide(l[0], px))), o = { f: T, px, w: 500 }, ww = max(...c.list.map((l) => max(X.wide(l[1], o), X.wide(l[2], { f: T, px: s })))), w = round(kw + ww + px * 1.9), x = up ? X.x0 - 74 + X.n(14) : min(X.W * 0.66, X.x1 - w), m = c.list.length, y0 = X.y1 - row * (m - 0.5) - (X.tall ? 228 : up ? 0 : X.n(6)), P = 8;
      X.shade(x + w / 2, y0 + (row * (m - 1)) / 2, w * 0.82, row * (m - 0.4), 0.72); c.list.forEach((l, i) => { const y = y0 + i * row, on = i === c.i, plate = X.piece('slab' + on + w, w + P * 2, row + P * 2, () => [{ draw: (q) => F.jag(q, P, P + 2, P + w, P + row - 2, 1.4, on ? 3 : 8), mat: 'iron', rise: on ? 2.6 : 1.6, bevel: 3 }, ...(on ? [{ draw: (q) => F.jag(q, P + 3, P + 5, P + w - 3, P + row - 5, 1, 4), mat: 'pit', rise: 1.8, bevel: 1.4, sink: 1 }] : [])], { seed: on + 21, shadow: 3 });
        X.put(plate, x - P, y - row / 2 - P); if (on) X.glow(x + w * 0.5, y, w * 0.6, '230,90,50', 0.2); key(l[0], x + px * 0.45, y, px); const tx = x + px * 0.45 + kw + px * 0.6; X.text(l[1], tx, y - s * 0.62, { ...o, c: on ? '#fff6e2' : PALE }); X.text(l[2], tx, y + px * 0.66, { f: T, px: s, c: on ? '#ecdfc6' : DIM }); });
      if (c.left !== null) { const g = X.g, by = y0 - row * 0.5 - X.n(8, 7); g.fillStyle = 'rgba(6,6,9,.8)'; g.fillRect(x - 1, by - 2.5, w + 2, 5); g.fillStyle = c.left < 0.4 ? '#e8573a' : '#cbbd9d'; g.fillRect(x, by - 1.5, w * c.left, 3); } X.takes('choice', x, y0 - row * 0.6, w, row * (m + 0.1));
    }

    // ---- Marks in the world, drawn anew in every picture ----
    /* The eye over a watchman: an iron lid that opens. kind 1 he starts to notice, 2 he is looking for him, 3 he has him. (x, y) is its middle. */
    function eye(x, y, r, o, kind) {
      const g = X.g, lid = r * 0.72 * clamp(o, 0.12, 1), c = kind === 3 ? ['#ff9a7a', '#d8331c'] : kind === 2 ? ['#ffe2a6', '#e08a22'] : ['#f6ecd2', '#c9a566'], look = kind === 2 && !X.still ? sin(now * 2.6) * r * 0.34 : 0, shape = (a) => { g.beginPath(); g.moveTo(x - r * a, y); g.quadraticCurveTo(x, y - lid * 1.9, x + r * a, y); g.quadraticCurveTo(x, y + lid * 1.9, x - r * a, y); };
      X.glow(x, y, r * 2, kind === 3 ? '255,80,50' : '255,190,110', 0.4 * o); shape(1); g.fillStyle = 'rgba(8,8,11,.92)'; g.fill(); g.save(); g.clip(); const q = g.createRadialGradient(x + look, y, 0, x + look, y, r * 0.6); q.addColorStop(0, '#120c08'); q.addColorStop(0.34, '#120c08'); q.addColorStop(0.38, c[0]); q.addColorStop(0.7, c[1]); q.addColorStop(1, 'rgba(90,40,12,0)'); g.fillStyle = q; g.beginPath(); g.arc(x + look, y, r * 0.6, 0, 7); g.fill(); g.restore(); shape(1.12); g.lineWidth = r * 0.17; g.strokeStyle = '#0b0b0e'; g.stroke(); g.lineWidth = r * 0.1; g.strokeStyle = kind === 3 ? '#ff8264' : '#d9cfb8'; g.stroke();
    }
    /* The bar over a guard he fights with: what he has left, and under it how far his guard is broken. */
    function foe(x, y, f) { const w = round(X.n(108, 80)), h = X.n(RIP.foe, RIP.foe * 0.84); X.rip('foe', x - w / 2, y, w, h, { ...RIP, lip: RIP.lip * 0.72, sd: 7 }, [[f.hp, max(f.hp, f.was), GHOST, 'dull', 0.95], [0, f.hp, RED, 'wet', 1, RIP.lit]]); guard(x, y + h * 0.5 + X.n(5, 4.4), w * 0.8, X.n(3, 2.7), f.guard, f.open); X.takes('foe', x - w / 2, y - h / 2, w, h + X.n(8, 7)); }
    /* Whom his eyes stay on: a speck, no light and no beat, so that it says nothing about a blow. */
    function dot(x, y, r) { const g = X.g; for (const [w, c] of [[r + 1.1, 'rgba(8,8,11,.55)'], [r, 'rgba(226,216,194,.72)']]) { g.fillStyle = c; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); } }
    /* The one he is after: a red fang over the head. */
    function mark(x, y) { const r = X.n(8, 6.5), b = X.still ? 0 : sin(now * 3) * 2, k = r * 1.6; y -= r * 1.2; X.glow(x, y + b, r * 3, '255,70,44', 0.6); X.put(X.piece('fang', k * 2, k * 2 + 4, () => [{ draw: (q) => { q.beginPath(); q.moveTo(k - r * 0.7, k - r); q.quadraticCurveTo(k, k - r * 0.7, k + r * 0.7, k - r); q.quadraticCurveTo(k + r * 0.4, k + r * 0.3, k, k + r * 1.2); q.quadraticCurveTo(k - r * 0.4, k + r * 0.3, k - r * 0.7, k - r); q.fill(); }, mat: 'ember', rise: r * 0.4, bevel: r * 0.4 }], { shadow: 2 }), x - k, y - k + b); }
    /* Which side the blow came from: three claws of light round him. a: the angle on the screen, 0 to the right */
    function blow(a0, k) { const g = X.g, { W, H } = X, R = min(min(W, H) * 0.29, X.n(158)); X.fade(min(1, k * 1.8), () => { g.save(); g.translate(W / 2, H * 0.5); g.rotate(a0 + PI / 2); for (const [w, c] of [[7, 'rgba(20,2,2,.55)'], [4.4, 'rgba(222,50,28,.95)'], [1.5, 'rgba(255,206,170,.9)']]) for (const i of [-1, 0, 1]) { const a = -PI / 2 + i * 0.27, l = i ? 0.1 : 0.14, v = X.n(w); g.beginPath(); g.moveTo(cos(a - l) * R, sin(a - l) * R); g.quadraticCurveTo(cos(a) * (R + v), sin(a) * (R + v), cos(a + l) * R, sin(a + l) * R); g.quadraticCurveTo(cos(a) * (R - v), sin(a) * (R - v), cos(a - l) * R, sin(a - l) * R); g.fillStyle = c; g.fill(); } g.restore(); }); }
    /* A thin line that fills: the leap he is gathering, a meal, the bell he pulls at. n: in so many parts */
    function line(x, y, w, k, c, n) { const g = X.g, h = X.n(4.5, 4); g.fillStyle = 'rgba(8,8,11,.82)'; g.beginPath(); g.moveTo(x - w / 2 - h * 1.6, y); g.lineTo(x - w / 2, y - h * 0.9); g.lineTo(x + w / 2, y - h * 0.9); g.lineTo(x + w / 2 + h * 1.6, y); g.lineTo(x + w / 2, y + h * 0.9); g.lineTo(x - w / 2, y + h * 0.9); g.closePath(); g.fill(); g.fillStyle = c; g.fillRect(x - w / 2, y - h * 0.42, w * clamp(k, 0, 1), h * 0.84); if (k > 0.98) X.glow(x + w / 2, y, h * 4, '255,236,200', 0.8); g.fillStyle = 'rgba(8,8,11,.95)'; for (let i = 1; i < n; i++) g.fillRect(x - w / 2 + (w * i) / n - 0.75, y - h * 0.5, 1.5, h); }

    // ---- The scent somebody gives him. (look.gift, called by view.js): a glove, or a cloth ----
    let given = null;
    function glove(x, y, h) {
      const k = h / 134, P = 10, w = h * 0.98, thread = (q, l, lw) => { q.lineWidth = lw * k; q.beginPath(); l.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a * k, b * k)); q.stroke(); }, to = (f) => (q) => { q.save(); q.translate(P + w * 0.13, P + h * 0.05); q.rotate(0.12); f(q); q.restore(); };
      const FINGERS = [[[33, 74], [27, 46], [18, 26], 14], [[45, 70], [42, 34], [34, 10], 15], [[58, 70], [58, 34], [53, 9], 15], [[70, 74], [73, 44], [71, 20], 13.5]], THUMB = [[34, 98], [16, 86], [4, 68], 15], soft = (q, f, lw) => { q.lineWidth = lw * k; q.beginPath(); q.moveTo(f[0][0] * k, f[0][1] * k); q.quadraticCurveTo(f[1][0] * k, f[1][1] * k, f[2][0] * k, f[2][1] * k); q.stroke(); };
      X.put(X.piece('glove', w + P * 2, h * 1.2 + P * 2, () => [
        { draw: to((q) => { q.beginPath(); for (const [a, b] of [[27, 101], [21, 122], [15, 137], [50, 142], [86, 135], [80, 118], [75, 99]]) q.lineTo(a * k, b * k); q.closePath(); q.fill(); }), mat: 'hide', rise: 3 * k, bevel: 5 * k },
        { draw: to((q) => { for (const f of [...FINGERS, THUMB]) soft(q, f, f[3]); q.beginPath(); q.moveTo(25 * k, 72 * k); q.bezierCurveTo(27 * k, 66 * k, 76 * k, 64 * k, 78 * k, 72 * k); q.bezierCurveTo(82 * k, 84 * k, 77 * k, 96 * k, 75 * k, 104 * k); q.quadraticCurveTo(50 * k, 109 * k, 28 * k, 105 * k); q.bezierCurveTo(26 * k, 94 * k, 23 * k, 86 * k, 25 * k, 72 * k); q.fill(); }), mat: 'hide', rise: 6 * k, bevel: 6.5 * k },
        { draw: to((q) => { for (const [x, y, a, b, t] of [[19, 26, 7.4, 9, -0.35], [22.5, 35, 4.6, 7.5, -0.3], [20, 38, 2, 6, -0.3], [35, 12, 8, 9, -0.25], [36, 22, 7, 9, -0.2], [41, 30, 2.6, 8, -0.1], [38, 46, 1.7, 2.4, 0], [52, 12, 2.2, 3, 0]]) { q.beginPath(); q.ellipse(x * k, y * k, a * k, b * k, t, 0, 7); q.fill(); } }), mat: 'ink', rise: 0.15, bevel: 4 * k },
        { draw: to((q) => { for (const l of [[[36, 63], [35, 52]], [[51.5, 62], [50, 46]], [[65, 63], [65.5, 52]]]) thread(q, l, 1); thread(q, [[28, 106], [50, 110], [76, 105]], 2); }), mat: 'pit', rise: 2 * k, bevel: 0.9, sink: 1 },
        { draw: to((q) => { for (const l of [[[38, 78], [37, 92]], [[50, 77], [50, 94]], [[62, 78], [63, 92]]]) for (let i = 0; i < 6; i++) { const u = i / 6, p = (t) => [mix(l[0][0], l[1][0], t), mix(l[0][1], l[1][1], t)]; thread(q, [p(u), p(u + 0.09)], 1.3); } for (let i = 0; i < 17; i++) { const x = 20 + i * 3.9, y = 136 - Math.abs(i - 8) * 0.55; thread(q, [[x, y], [x + 2, y]], 1.2); } }), mat: 'pit', rise: 1.1 * k, bevel: 0.7, sink: 1 },
        { draw: to((q) => { for (const [a, b, c] of [[[27, 62], [34, 68], [44, 66]], [[52, 66], [64, 69], [76, 64]], [[27, 96], [38, 92], [48, 97]], [[56, 97], [66, 91], [75, 95]], [[30, 126], [36, 118], [34, 110]], [[62, 128], [60, 120], [66, 112]]]) soft(q, [a, b, c], 4.5); }), mat: 'hide', rise: 0.9 * k, bevel: 2.4 * k, sink: 1 },
      ], { seed: 11, shadow: 5, dark: 0.9 }), x - w / 2 - P, y - h * 0.54 - P);
    }
    /* A strip of cloth as it comes off a wheel, frayed at both ends and black where the iron ran; or (kind 'kitchen') a square one, folded over, with the marks of hands on it. */
    function rag(x, y, h, kind) {
      const k = h / 134, P = 10, w = h * 0.98, pts = (q, l) => { q.beginPath(); l.forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](P + a * k, P + b * k)); }, area = (l) => (q) => { pts(q, l); q.closePath(); q.fill(); }, bow = (q, f, lw) => { q.lineWidth = lw * k; q.lineCap = 'round'; q.beginPath(); q.moveTo(P + f[0] * k, P + f[1] * k); q.quadraticCurveTo(P + f[2] * k, P + f[3] * k, P + f[4] * k, P + f[5] * k); q.stroke(); }, bows = (l, lw) => (q) => l.forEach((f) => bow(q, f, lw)), blots = (l) => (q) => { for (const [a, b, u, v, t] of l) { q.beginPath(); q.ellipse(P + a * k, P + b * k, u * k, v * k, t, 0, 7); q.fill(); } };
      const strip = [
        { draw: (q) => { q.lineWidth = 24 * k; q.lineCap = 'butt'; q.lineJoin = 'round'; q.beginPath(); q.moveTo(P + 20 * k, P + 27 * k); for (const [a, b, c, d] of [[60, 4, 92, 30], [122, 58, 70, 74], [8, 90, 34, 112], [58, 130, 106, 118]]) q.quadraticCurveTo(P + a * k, P + b * k, P + c * k, P + d * k); q.stroke(); for (const [a, b, c, d] of [[18, 18, 6, 12], [17, 23, 3, 22], [17, 29, 1, 30], [19, 36, 6, 41], [106, 108, 118, 102], [108, 114, 123, 111], [108, 120, 125, 121], [106, 128, 119, 133]]) bow(q, [a + (a < 60 ? 8 : -8), b, (a + c) / 2, (b + d) / 2 + 1, c, d], 2.2); }, mat: 'linen', rise: 5 * k, bevel: 7 * k },
        { draw: bows([[30, 20, 60, 6, 86, 24], [98, 36, 114, 56, 74, 68], [62, 72, 16, 88, 32, 106], [44, 114, 66, 124, 98, 114]], 6), mat: 'ink', rise: 0.15, bevel: 5 * k },
        { draw: bows([[30, 28, 60, 14, 84, 32], [92, 42, 108, 56, 72, 78], [62, 82, 24, 92, 40, 108], [46, 120, 70, 130, 100, 122], [98, 26, 104, 34, 106, 44], [22, 96, 26, 104, 32, 108]], 1.5), mat: 'pit', rise: 1.2 * k, bevel: 0.8, sink: 1 },
      ], square = [
        { draw: area([[14, 30], [40, 22], [78, 26], [116, 18], [122, 60], [116, 104], [120, 120], [70, 116], [30, 124], [12, 116], [18, 74]]), mat: 'linen', rise: 3 * k, bevel: 6 * k },
        { draw: area([[58, 24], [84, 25], [116, 18], [119, 46], [121, 76], [104, 62], [90, 60], [76, 42]]), mat: 'linen', rise: 5 * k, bevel: 6 * k },
        { draw: blots([[38, 98, 9, 6, 0.4], [54, 92, 4, 8, 0.2], [64, 96, 3.4, 8, 0.1], [74, 99, 3.2, 7, -0.1], [92, 84, 11, 8, -0.4], [34, 48, 8, 5, 0.5], [98, 108, 5, 3.4, 0]]), mat: 'ink', rise: 0.15, bevel: 5 * k },
        { draw: bows([[24, 70, 44, 80, 40, 112], [104, 58, 94, 80, 104, 110], [70, 80, 74, 96, 68, 112], [22, 42, 40, 52, 58, 44], [60, 28, 82, 56, 118, 74]], 1.5), mat: 'pit', rise: 1.2 * k, bevel: 0.8, sink: 1 },
        { draw: (q) => { for (let i = 0; i < 24; i++) { const a = 17 + i * 4.2, b = 118 - Math.abs(i - 12) * 0.2; bow(q, [a, b, a + 1, b, a + 2, b - 0.4], 1.1); } }, mat: 'pit', rise: 1 * k, bevel: 0.6, sink: 1 },
      ];
      X.put(X.piece('rag' + kind, w + P * 2, h * 1.05 + P * 2, () => (kind === 'kitchen' ? square : strip), { seed: 17, shadow: 5, dark: 0.9 }), x - w / 2 - P, y - h * 0.52 - P);
    }
    /* The thing comes up, then the name and the line under it, and all of it goes again. */
    function gift(dt) {
      const f = given; f.t += dt; const a = min(1, f.t / 0.8, (f.last - f.t) / 0.8); if (a <= 0) { given = null; return; } const h = min(X.H * 0.4, X.n(230, 104)), px = X.px(33), s = X.px(19), w = max(X.wide(f.name, { f: T, px, w: 600 }), X.wide(f.line, { f: T, px: s })), x = min(X.W * (X.thumb ? 0.68 : 0.78), X.x1 - max(w, h) / 2), y = X.H * (X.thumb ? 0.25 : 0.36), /* on a phone above the round buttons */ ty = y + h * 0.56 + px * 0.75;
      X.fade(a, () => { X.shade(x, y + h * 0.28, max(w * 0.86, h), h * 1.12, 0.78); X.glow(x, y, h * 0.8, '255,110,70', 0.25); (f.kind === 'carter' || f.kind === 'kitchen' ? rag : glove)(x, y + (X.still ? 0 : sin(now * 1.5) * 2.5), h, f.kind); X.fade(min(1, max(0, f.t - 1) / 0.8), () => { X.text(f.name, x, ty, { f: T, px, w: 600, al: 'c', c: PALE }); X.text(f.line, x, ty + px * 0.55 + s * 0.7, { f: T, px: s, w: 400, al: 'c', c: '#d8cfbd' }); }); });
    }

    // ---- One picture ----
    const f2 = (v) => round(v * 100), f3 = (v) => round(v * 400);
    /* st: what is true now (makeHud in view.js puts it together). Called once a picture, after the marks in the world. */
    function still(st, dt) {
      now += dt; X.still = !!WW.still; const g = X.g; g.setTransform(X.dpr, 0, 0, X.dpr, 0, 0); lay(st); X.begin(); g.globalAlpha = 1; const M = st.M, b = st.belly, low = st.hp / st.max < 0.3 || st.starve;
      if (M.hp > 0.01 || M.br > 0.01 || b.a > 0.01 || st.inst) { const w = X.x0 + HOPS * X.u + X.n(70, 60), h = X.y0 + X.n(RIP.h, RIP.least) * 4.2 + X.n(60, 50) + (st.won > 0 ? X.n(32, 27) : 0); X.lay('vitals', [f3(st.hp / st.max), st.max, f3(st.was.hp), f3(st.breath), f3(st.was.breath), st.spend > 0 ? f3(st.spend) + '/' + (X.still ? 0 : round(sin(now * 14) * 4)) : 0, st.tired, st.no > 0 && !X.still ? round(st.no * 60) : 0, f2(M.hp), f2(M.br), low ? round(st.beat * 12) : 0, f2(b.a), f2(b.say), b.name, round(st.hunger * 50), st.starve, st.inst ? st.inst.k + f2(st.inst.a) : '', f2(st.won), st.step, X.thumb].join(), 0, 0, w, h, () => vitals(st)); }
      if (st.moon > 0.01 && !X.moonless && !st.end) { const P = place0(), Q = P.R + P.B * 2 + 8, m = st.map; X.fade(st.moon, () => X.lay('moon', [Math.ceil(st.left), st.soon, m ? [round(m.x / 6), round(m.y / 6), round(m.yaw * 120), round(m.heading * 30), m.dots.map((d) => d[0] + round(d[1] / 12) + ':' + round(d[2] / 12)).join()].join() : ''].join('|'), P.x - Q, P.y - Q, Q * 2, Q * 2 + X.px(19), () => moon(st))); }
      if (st.scent) X.fade(st.scent.a, () => { const p = preyAt(st), w = p.w + p.r * 6 + 40, h = p.a * 5; X.lay('prey', [st.scent.name, st.scent.line, f2(st.scent.k), X.thumb].join('|'), max(0, p.xr - w), max(0, p.y - h / 2), min(X.W, w + 20), h, () => prey(st)); });
      if (st.boss) { const B = bossAt(), w = B.w * 1.5, y = B.up ? 0 : B.y - B.h * 1.3 - B.px * 3; X.fade(st.boss.a, () => X.lay('boss', [st.boss.name, f3(st.boss.hp), f3(st.was.boss), WW.signs ? f3(st.boss.guard) : '', WW.signs && st.boss.open ? 1 +(X.still ? 0 : round(3 * sin(now * 12))) : 0].join('|'), B.mid - w / 2, y, w, B.up ? B.y + B.px * 3 : X.H - y, () => boss(st))); }
      if (st.place) X.fade(st.place.a, () => { const px = placePx(), y = placeY() - px * 1.6; X.lay('place', st.place.name + '|' + st.place.sub, X.W * 0.08, y, X.W * 0.84, px * 3.6, () => place(st.place)); });
      if (st.choice) X.fade(st.choice.a, () => choice(st.choice)); if (st.prompt && !X.thumb) X.fade(st.prompt.a, () => prompt(st.prompt)); if (given) gift(dt); if (st.end) end(st.end);
    }

    // ---- Made before they are needed ----
    /* Everything a fight can bring is made ahead, one piece for each call, so that nothing is forged in the middle of it. what: { max, bosses, signs, end, keys } */
    function ahead(what) {
      const st = { hp: 50, max: what.max, breath: 0.6, spend: 0, hunger: 0.7, beat: 0, step: what.step, was: { hp: 0.9, breath: 0.9, boss: 0.9 }, M: { hp: 1, br: 1 }, belly: { a: 0, say: 0, name: '', line: '' }, won: 0, inst: null, left: 99, gone: 0.3, thumb: what.thumb, inset: what.inset, boss: null, wind: 0.2 }, on = (f) => () => { const was = X.g; X.g = scratch; lay(st); try { f(); } finally { X.g = was; X.begin(); } };
      queue = [on(() => vitals({ ...st, M: { hp: 1, br: 0 } })), on(() => vitals({ ...st, M: { hp: 0, br: 1 }, spend: 0.2 })), on(() => vitals({ ...st, tired: true, M: { hp: 0, br: 1 } })), on(() => moon(st)), on(() => row({ ...st, belly: { a: 1, say: 0, name: '', line: '' } }, 0)), on(() => foe(0, 0, { hp: 0.5, was: 0.8, guard: 0.5 })), on(() => mark(0, 0)), on(() => prey({ ...st, scent: { name: ' ', line: ' ', k: 0.5 } }))];
      for (const k of what.signs) queue.push(on(() => X.sign(k, 0, 0, X.n(16, 13), 'lit'))); if (what.bosses.length) queue.push(on(() => boss({ ...st, boss: { name: what.bosses[0], hp: 0.5, guard: 0.5 } }))); for (const n of what.bosses.slice(1)) queue.push(on(() => { const { px } = bossAt(); title(n, 0, 0, px); })); for (const c of what.choices || []) queue.push(on(() => { for (const i of [-1, 0]) choice({ i, left: null, list: c }); })); if (what.use) queue.push(on(() => prompt({ key: what.use, word: 'Drag him down' }))); queue.push(on(() => X.rule(0, 0, min(X.W * 0.6, X.n(420)))));
    }
    /* The next piece of all that. all: every one that is left, for a page that waits. Gives how many are still to come. */
    const warm = (all) => { do { const f = queue.shift(); if (f) f(); } while (all && queue.length); return queue.length; };
    /* The rim of the picture as a picture for the page: red when he bleeds, dark when he starves. */
    const rim = (c) => { const n = 220, t = F.canvas(n, n), q = t.getContext('2d'), d = q.createImageData(n, n); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const u = (x / n - 0.5) * 3.2, v = (y / n - 0.5) * 3.2, f = Math.pow(Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6), 1 / 2.6), o = f + 0.5 * (F.noise(x * 0.17, y * 0.17) - 0.5) + 0.2 * (F.noise(x * 0.64 + 50, y * 0.64) - 0.5); d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = 255 * smooth(0.66, 1.34, o); } q.putImageData(d, 0, 0); return t.toDataURL(); };

    return { X, still, ahead, warm, rim, eye, foe, dot, mark, blow, line, lines, gift(o) { given = o && Object.assign({ t: 0, last: 9 }, o); }, size(w, h, dpr) { X.dpr = dpr; return X.size(w, h, dpr < 1.5 ? dpr * 2 : dpr); }, get waits() { return queue.length; } };
  };

  // ---- What is worth showing now ----
  /* The stomach, by how hungry he is (night.js emits hungry with these levels). It says so once each time it gets worse, and is then only a small picture. */
  const HUNGER = [null, { name: 'Hungry', line: 'Wounds close slowly.' }, { name: 'Very hungry', line: 'Wounds hardly close.' }, { name: 'Starving', line: 'No wound closes. Every blow is harder.' }, { name: 'Starving', line: 'Hunger is eating him away.' }];
  const LASTS = { says: 6, stays: 4, moon: 3.6, first: 7, inst: 2.6, foe: 3, won: 6 }; // seconds: how long the stomach speaks, how long it is seen after that or after a meal, how long the moon is there at every full minute and in the beginning, an instinct after it has worked, the bar of a guard after a blow, and the fangs of a new strength
  const HOLD = 3.2, GRAB = 34, folk = (id) => { const P = WW.mod.crowd && WW.mod.crowd.plan && WW.mod.crowd.plan(); return P && P.folk ? P.folk.at(id) : null; }; // a guard tears himself loose after this long (hold in moves.js, as is grab: how far he reaches for somebody), and much sooner when he saw the wolf come (wrench in fight.js); tests/hud.test.js holds them together
  const thump = (u) => 1.35 * max(min(1, u / 0.06) * Math.exp(-6 * u), u > 0.26 ? 0.7 * min(1, (u - 0.26) / 0.06) * Math.exp(-6 * (u - 0.26)) : 0); // one beat of a heart, u from 0 to 1: the two sounds of it (night.js, audio.js)
  const LISTS = (person, her, knows, K) => { const him = her ? 'her' : 'him', he = her ? 'she' : 'he', He = her ? 'She' : 'He'; return [...(person ? [['Still', knows ? `Make ${him} talk` : `Hold ${him} down`, knows ? `${He} tells what ${he} knows, and ${he} lives.` : `${He} cannot kick free, and ${he} lives.`]] : []), [K.attack, `Kill ${him}`, knows ? `Nobody will hear what ${he} knew.` : person ? 'It is quick. A body can be found.' : 'One of them less.'], [K.use, `Eat ${him}`, person ? 'It fills and heals. A piece of Tom goes.' : 'It fills and heals.']]; };
  /* Reads the game and says what is on the screen, as makeLook().still wants it. Changes nothing in the game. hear(f, s): what has just happened. */
  WW.makeSigns = function () {
    let t, soft, trail, last; const reset = () => { t = { says: 0, belly: 0, level: 0, moon: LASTS.first, inst: 0, hit: 0, no: 0, won: 0, min: -1, blow: -999 }; soft = {}; trail = {}; last = { inst: '', foe: 0, boss: null }; }; reset();
    const ease = (k, on, dt, up = 0.22, down = 0.6) => { const v = soft[k] || 0; return (soft[k] = on ? min(1, v + dt / up) : max(0, v - dt / down)); };
    /* What was there a moment ago: the pale end of a bar, which waits and then follows. */
    const fall = (k, v, dt, wait) => { const o = trail[k] || (trail[k] = { v, to: v, t: 0 }); if (v >= o.v) { o.v = o.to = v; o.t = 0; } else { if (v < o.to - 1e-4) o.t = 0; o.to = v; if ((o.t += dt) > wait) o.v = max(v, o.v - dt * 0.42); } return o.v; };
    const has = (s, id) => !!WW.knack && WW.knack(s, id, 1, 0) === 1, works = (k) => { last.inst = k; t.inst = LASTS.inst; };
    function hear(f, s) {
      if (f.k === 'hungry' && f.level) { t.level = min(f.level, 4); t.says = LASTS.says; t.belly = LASTS.says + LASTS.stays; } else if (f.k === 'spent') t.no = 0.35; else if (f.k === 'grow') t.won = LASTS.won; else if ((f.k === 'hit' || f.k === 'clang' || f.k === 'broken') && f.id) { last.foe = f.id; t.hit = LASTS.foe; }
      if (f.k === 'perfect' && has(s, 'wind')) works('wind'); else if (f.k === 'broken' && has(s, 'shield')) works('shield'); else if (f.k === 'trail' && has(s, 'nose')) works('nose'); else if (f.k === 'hurt' && f.ax !== undefined) { if (has(s, 'hide') && !(s.time - t.blow < WW.CONFIG.instincts.hide.rest)) works('hide'); t.blow = s.time; }
    }
    /* An instinct that is at work for as long as something lasts. */
    function goes(s, p) { const S = s.sense || {}; return (p.jaws || p.hold && p.hold.bit) && has(s, 'jaws') ? 'jaws' : p.pin && s.lead && s.lead.id === p.pin.id && !s.lead.told && has(s, 'voice') ? 'voice' : S.on && S.lost && S.stay > 0 && has(s, 'run') ? 'run' : p.drag && (p.state === 'climb' || p.state === 'hang' || p.state === 'pull') && has(s, 'carrier') ? 'carrier' : WW.instincts && WW.instincts.calm(s) && has(s, 'back') ? 'back' : ''; }
    /* Somebody held and not bitten: what he can do with him, and what comes of it. K: what to press. */
    function choice(s, p, K) {
      const h = p.hold, o = h && !h.bit && !p.attack && WW.fight.byId(s, h.id); if (!o) return null; const person = o.group === 'person', f = person && folk(o.id), knows = !!s.lead && s.lead.id === o.id && s.lead.state !== 'over', left = [h.arms ? 1 - (h.kicks || 0) / h.arms : 1, person ? 1 : 1 - h.t / ((WW.fight.edible(o) ? HOLD : WW.FN.wrench) * WW.knack(s, 'jaws', WW.CONFIG.instincts.jaws.held, 1))];
      return { i: p.pin ? 0 : -1, list: LISTS(person, !!f && f.sex === 'f', knows, K), left: p.pin || person && !h.arms ? null : clamp(min(...left), 0, 1) };
    }
    /* Whom he could drag down where he stands: a guard who has not seen him, which the rules say (tip in moves.js), or anybody of the town within reach. */
    function takes(s, p, tip) {
      if (tip && tip.act === 'use' && /grab/.test(tip.text)) return 'Drag him down'; const o = p.form === 'wolf' && p.ground && !p.hold && !p.eat && !p.attack && !p.drag && s.mark ? WW.fight.byId(s, s.mark) : null; if (!o || o.group !== 'person' || o.look === 'child' || o.hp <= 0 || o.held || o.air || o.mode === 'in' || hypot(o.x - p.x, o.y - p.y) - o.r > GRAB || abs((o.z || 0) - p.z) > 40) return '';
      const f = folk(o.id); return f && f.sex === 'f' ? 'Drag her down' : 'Drag him down';
    }
    /* need: which bars matter (makeBars). o: { K, thumb, inset, map, bare, place, quiet } */
    function step(s, dt, need, o) {
      const p = s.player, top = WW.maxHp(p), night = s.mode === 'night', wolf = p.form === 'wolf', lane = !!s.lane, bare = !!o.bare, over = !!s.over, starving = night && !lane ? WW.starving(p) : 0, left = night ? s.night.length - s.night.t : 0, soon = night && left < WW.CONFIG.night.warn, b = s.bosses.find((q) => q.hp > 0 && (q.mode === 'fight' || q.mode === 'strike')); for (const k of ['says', 'belly', 'moon', 'inst', 'hit', 'no', 'won']) t[k] = max(0, t[k] - dt);
      if (p.eat) t.belly = LASTS.stays; if (starving) { t.level = max(3, t.level); t.belly = max(t.belly, 0.1); } else if (!t.says) t.level = p.hunger >= 85 ? 2 : p.hunger >= 60 ? 1 : 0; const word = HUNGER[t.level] || HUNGER[1], min1 = floor(left / 60); if (min1 !== t.min) { if (t.min >= 0) t.moon = max(t.moon, LASTS.moon); t.min = min1; }
      const work = goes(s, p); if (work) works(work); const hunts = !!(s.sense && s.sense.on) && !bare, hp = clamp(p.hp / top, 0, 1), br = clamp(p.stamina / WW.CONFIG.stamina.max, 0, 1), spend = p.charge > 0.01 ? (p.charge * WW.CONFIG.stamina.leap) / WW.CONFIG.stamina.max : 0, on = !over;
      const M = { hp: ease('hp', on && (need.health || t.won > 0), dt), br: ease('br', on && (need.breath || t.no > 0), dt) }; if (b) last.boss = { id: b.id, name: b.name, hp: clamp(b.hp / b.max, 0, 1), guard: clamp((b.wear || 0) / 100, 0, 1), open: b.open > 0 }; else if (last.boss) { const q = s.bosses.find((v) => v.id === last.boss.id); if (!q || q.hp <= 0) last.boss.hp = 0; }
      if (last.boss && last.boss.id !== trail.id) { delete trail.boss; trail.id = last.boss.id; } const ba = ease('boss', !!b && on, dt, 0.5, 1.6), low = hp < 0.3 && hp > 0, still = !!WW.still, c = on && !lane ? choice(s, p, o.K) : null; if (c) last.choice = c; const ca = ease('choice', !!c, dt, 0.16, 0.12), tip = s.tip, take = on && !lane && (tip && tip.act === 'bell' ? 'Hold: tear down the bell' : takes(s, p, tip)); if (take) last.take = take; const ta = ease('take', !!take, dt, 0.12, 0.2);
      const E = s.over, L = E && !lane ? (E.why === 'dawn' ? smooth(1, 2.2, E.t) : smooth(0.2, 1.1, E.t)) : 0, S = s.sense, P = hunts && preyOf(s, S), sa = ease('scent', !!P && on, dt, 0.4, 0.5); if (P) last.prey = P;
      return { hp: p.hp, max: top, breath: br, spend, tired: !!p.tired, wind: 0.22, no: t.no, hunger: WW.hunger(p), starve: starving > 0, beat: still ? 0.55 : starving ? thump(WW.beat(p)) : low ? thump((s.time * 1.1) % 1) : 0, step: p.might || 0, won: clamp(t.won, 0, 1), M, was: { hp: fall('hp', hp, dt, 0.75), breath: fall('br', br, dt, 0.35), boss: last.boss ? fall('boss', last.boss.hp, dt, 0.7) : 0 },
        belly: { name: word.name, line: word.line, a: ease('belly', on && night && !lane && wolf && t.belly > 0, dt, 0.4), say: ease('says', on && t.says > 0, dt, 0.4) }, inst: last.inst ? { k: last.inst, a: ease('inst', on && t.inst > 0, dt) } : null,
        left, gone: night ? clamp(s.night.t / s.night.length, 0, 1) : 0, soon, moon: ease('moon', on && night && !bare && (t.moon > 0 || soon || hunts || need.health), dt, 0.35), map: hunts && o.map ? o.map() : null, scent: sa > 0.01 && last.prey ? Object.assign({ a: sa }, last.prey) : null, mark: P ? P.id : 0, foe: wolf && on ? p.lock || (t.hit > 0 ? last.foe : 0) : 0,
        boss: last.boss && ba > 0.01 ? Object.assign({ a: ba }, last.boss) : null, choice: ca > 0.01 && last.choice ? Object.assign({ a: ca }, last.choice) : null, prompt: ta > 0.01 && last.take ? { a: ta, key: o.K.use, word: last.take } : null, place: o.place, end: L > 0.01 ? { a: L, kind: E.why === 'dawn' ? 'dawn' : 'death', word: E.why === 'dawn' ? 'Dawn' : 'He is dead', sub: E.how || '' } : null, thumb: o.thumb, inset: o.inset };
    }
    /* Whom he is after: the one of the night, or whoever's trail he is on. */
    function preyOf(s, S) {
      const L = s.lead, m = L && L.state === 'out' ? L.id : 0, id = S.trail || 0, o = id && WW.fight.byId(s, id), M = L && WW.MARKS && WW.MARKS[L.mark]; if (!id) return null; const his = id === m && M; if (!his && !o) return null; const d = o ? hypot(o.x - s.player.x, o.y - s.player.y) / 40 : 0;
      return { id, name: his ? M.name : o.group === 'guard' ? 'One of the watch' : o.group === 'boss' ? o.name : o.group === 'animal' ? 'An animal' : 'Somebody', line: S.lost ? 'He is losing the trail' : o && d < 13 ? 'Close' : 'On the trail', k: clamp(S.chase || 0, 0, 1) };
    }
    return { hear, step, reset, lists: (K) => [LISTS(true, false, false, K), LISTS(true, true, false, K), LISTS(true, false, true, K), LISTS(false, false, false, K)], wake() { t.moon = max(t.moon, LASTS.moon); } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
