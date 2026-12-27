/* Drawing only. Reads the state, never changes it. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const C = WW.CONFIG, map = WW.map, geo = WW.geo, sim = WW.sim;
  const { lerp, clamp } = sim;
  const TAU = Math.PI * 2, SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';

  const MOOD = {
    day:     { ground: [176, 168, 146], street: [196, 187, 164], block: [106, 103, 97],  edge: [84, 81, 76],  ink: [40, 37, 32],    person: [150, 118, 88] },
    evening: { ground: [150, 124, 104], street: [172, 142, 116], block: [84, 76, 76],    edge: [66, 58, 60],  ink: [34, 26, 26],    person: [150, 112, 84] },
    night:   { ground: [30, 35, 43],    street: [39, 45, 54],    block: [68, 75, 86],    edge: [84, 92, 104], ink: [196, 202, 208], person: [176, 182, 188] },
    dawn:    { ground: [66, 62, 72],    street: [82, 76, 84],    block: [96, 94, 104],   edge: [118, 112, 120], ink: [226, 216, 210], person: [186, 186, 190] },
    morning: { ground: [156, 162, 160], street: [176, 181, 176], block: [100, 104, 106], edge: [80, 84, 88],  ink: [32, 36, 40],    person: [140, 118, 98] },
  };
  const CLOTH = { baker: '#d9c9a0', beggar: '#7d6f5a', smith: '#5a4a46', widow: '#40405a', wife: '#a35a48' };
  const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k].map((v, i) => lerp(v, b[k][i], t)); return o; };
  const css = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a === undefined ? 1 : a})`;

  const cam = { x: 0, y: 0, h: 640, ready: false };
  const seen = {};            // how visible each person is, eased
  let marks = [], bits = [], shake = 0, lastPhase = '';

  function moodOf(s) {
    const p = s.player;
    if (s.phase === 'day') return mix(MOOD.day, MOOD.evening, clamp((s.t - C.time.day + 30) / 30, 0, 1) * 0.8);
    if (s.phase === 'dusk') return mix(MOOD.evening, MOOD.night, Math.max(p.change, clamp(s.t / 20, 0, 1) * 0.8));
    if (s.phase === 'night' || s.phase === 'dead') return mix(MOOD.night, MOOD.dawn, s.phase === 'night' ? clamp((s.t - C.time.night + C.time.dawnWarning) / C.time.dawnWarning, 0, 1) : 0);
    if (s.phase === 'revert') return mix(MOOD.dawn, MOOD.morning, clamp(s.t / C.time.revert, 0, 1) * 0.6);
    if (s.phase === 'morning') return mix(mix(MOOD.dawn, MOOD.morning, 0.6), MOOD.morning, clamp(s.t / 12, 0, 1));
    if (s.phase === 'evening') return mix(MOOD.evening, MOOD.night, clamp((s.t - 15) / 45, 0, 1) * 0.6);
    if (s.phase === 'end') return mix(MOOD.evening, MOOD.night, 0.8);
    return MOOD.morning;
  }

  function onFx(list, s) {
    for (const f of list) {
      if (f.k === 'hit') shake = Math.max(shake, 7);
      else if (f.k === 'bite') shake = Math.max(shake, 5);
      else if (f.k === 'hurt') shake = Math.max(shake, 11);
      else if (f.k === 'bump') shake = Math.max(shake, Math.min(8, f.power / 60));
      else if (f.k === 'grow') shake = Math.max(shake, 6);
      else if (f.k === 'smash') {
        shake = Math.max(shake, 9);
        for (let i = 0; i < 14; i++) bits.push({ x: f.x, y: f.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.5) * 420, t: 0.7, a: Math.random() * 3 });
      }
    }
  }

  function cone(g, n, range, half, fill, line) {
    const a = half * Math.PI / 180, N = 22;
    g.beginPath(); g.moveTo(n.x, n.y);
    for (let i = 0; i <= N; i++) {
      const t = n.dir - a + (2 * a * i) / N, dx = Math.cos(t), dy = Math.sin(t), r = geo.rayLength(n.x, n.y, dx, dy, range);
      g.lineTo(n.x + dx * r, n.y + dy * r);
    }
    g.closePath(); g.fillStyle = fill; g.fill();
    if (line) { g.strokeStyle = line; g.lineWidth = 1.2; g.stroke(); }
  }

  function drawMan(g, p, r) {
    const fill = { whole: '#c4822c', torn: '#c4822c', gone: '#e8b896', stolen: '#54789e' }[p.clothes];
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = p.clothes === 'torn' ? '#e8b896' : fill; g.fill();
    if (p.clothes === 'torn') { // half his shirt
      g.fillStyle = fill;
      for (const a of [0.2, 1.7, 3.1, 4.7]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a, a + 0.85); g.closePath(); g.fill(); }
    }
    g.lineWidth = 2; g.strokeStyle = '#2b2118'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.beginPath(); g.arc(Math.cos(p.heading) * r * 0.55, Math.sin(p.heading) * r * 0.55, 2.4, 0, TAU); g.fillStyle = '#2b2118'; g.fill();
  }

  /* A circle that behaves like a body: long at speed, flat in a crouch, bent into turns. */
  function drawWolf(g, p, r, s) {
    const st = p.stretch, L = r * st, B = r / Math.sqrt(st) * (p.wedged ? 0.92 : 1), speed = Math.hypot(p.vx, p.vy);
    const rim = p.frenzy ? '#ff5a3c' : '#c9ced2', body = p.hurt > 0 ? '#7a1f16' : '#0d0f12';
    const bend = p.lean * r * 0.55;
    g.save(); g.rotate(p.heading);
    // paws
    const run = clamp(speed / 150, 0, 1), ph = p.gait / (r * 1.25);
    g.fillStyle = rim;
    for (const [fx, fy, o] of [[0.62, 0.8, 0], [0.62, -0.8, 0.9], [-0.62, 0.8, 3.3], [-0.62, -0.8, 4.2]]) {
      g.beginPath(); g.ellipse(L * fx + Math.sin(ph + o) * r * 0.42 * run, B * fy, r * 0.2, r * 0.13, 0, 0, TAU); g.fill();
    }
    // tail trails behind the turn
    g.beginPath(); g.moveTo(-L * 0.85, 0);
    g.quadraticCurveTo(-L * 1.3, -bend * 0.6, -L * 1.65, -bend * 2.4 + Math.sin(ph * 0.5) * 2);
    g.lineWidth = r * 0.24; g.lineCap = 'round'; g.strokeStyle = rim; g.stroke();
    g.lineWidth = r * 0.24 - 2.4; g.strokeStyle = body; g.stroke();
    // body: rump and shoulders, bent
    g.beginPath();
    g.moveTo(L, bend);
    g.bezierCurveTo(L, B * 0.75 + bend, L * 0.45, B * 1.05, 0, B - bend * 0.35);
    g.bezierCurveTo(-L * 0.6, B * 0.95, -L, B * 0.55 + bend, -L, bend);
    g.bezierCurveTo(-L, -B * 0.55 + bend, -L * 0.6, -B * 0.95, 0, -B - bend * 0.35);
    g.bezierCurveTo(L * 0.45, -B * 1.05, L, -B * 0.75 + bend, L, bend);
    g.closePath(); g.fillStyle = body; g.fill(); g.lineWidth = 2; g.strokeStyle = rim; g.stroke();
    // wounds: one open mark for each blow taken
    const hits = Math.min(6, Math.round((C.health.max[p.size - 1] - p.hp) / C.watchman.strike));
    g.strokeStyle = '#d8432e'; g.lineWidth = 2.4;
    for (let i = 0; i < hits; i++) { const x = -L * 0.65 + (i % 3) * L * 0.45, y = (i < 3 ? -1 : 1) * B * 0.35; g.beginPath(); g.moveTo(x - r * 0.12, y - r * 0.18); g.lineTo(x + r * 0.14, y + r * 0.18); g.stroke(); }
    // head looks where the player is pushing, before the body gets there
    g.translate(L * 0.82, bend); g.rotate(p.look * 0.75 + (p.feed ? Math.sin(s.time * 19) * 0.16 : 0));
    g.beginPath(); g.moveTo(r * 0.78, 0); g.lineTo(r * 0.2, r * 0.34); g.lineTo(-r * 0.12, r * 0.52); g.lineTo(-r * 0.2, r * 0.18);
    g.lineTo(-r * 0.2, -r * 0.18); g.lineTo(-r * 0.12, -r * 0.52); g.lineTo(r * 0.2, -r * 0.34); g.closePath();
    g.fillStyle = body; g.fill(); g.lineWidth = 1.8; g.lineJoin = 'round'; g.strokeStyle = rim; g.stroke();
    g.fillStyle = p.frenzy ? '#ff5a3c' : '#f0d878';
    for (const y of [-1, 1]) { g.beginPath(); g.arc(r * 0.2, y * r * 0.15, Math.max(1.3, r * 0.07), 0, TAU); g.fill(); }
    g.restore();
  }

  function text(g, str, x, y, size, color, halo, align) {
    g.font = `${size}px ${SERIF}`; g.textAlign = align || 'center'; g.textBaseline = 'middle';
    if (halo) { g.lineWidth = size * 0.28; g.lineJoin = 'round'; g.strokeStyle = halo; g.strokeText(str, x, y); }
    g.fillStyle = color; g.fillText(str, x, y);
  }

  function draw(g, s, alpha, dt, view) {
    const p = s.player, at = (o) => ({ x: lerp(o.px, o.x, alpha), y: lerp(o.py, o.y, alpha) });
    const me = at(p), m = moodOf(s), wolf = p.form === 'wolf', night = s.phase === 'night' || s.phase === 'dead';
    if (s.phase === 'morning') m.ink = MOOD.morning.ink;
    if (s.phase === 'dusk') m.ink = p.change > 0.45 ? MOOD.night.ink : [240, 228, 206];
    const labels = []; // so two names never sit on top of each other
    const nameless = night || s.phase === 'revert';
    if (lastPhase !== s.phase) {
      if (['day', 'evening'].includes(s.phase) || (s.phase === 'night' && s.t < 0.1 && lastPhase === 'dead')) { cam.ready = false; marks = []; bits = []; }
      lastPhase = s.phase;
    }

    // Camera
    const wantH = p.form === 'man' ? C.camera.man : wolf ? C.camera.wolf[p.size - 1] : lerp(C.camera.man, C.camera.wolf[p.size - 1], p.change);
    const lead = C.camera.lead, tx = me.x + p.vx * lead, ty = me.y + p.vy * lead;
    if (!cam.ready) { cam.x = me.x; cam.y = me.y; cam.h = wantH; cam.ready = true; }
    const k = 1 - Math.exp(-C.camera.ease * dt);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.h += (wantH - cam.h) * (1 - Math.exp(-1.6 * dt));
    const z = view.h / cam.h, hw = view.w / z / 2, hh = cam.h / 2;
    const cx = map.W > 2 * hw ? clamp(cam.x, hw - 60, map.W - hw + 60) : map.W / 2, cy = clamp(cam.y, hh - 60, map.H - hh + 60);
    shake *= Math.exp(-9 * dt); if (shake < 0.1) shake = 0;
    const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    const D = view.dpr;
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = css(m.edge); g.fillRect(0, 0, view.w, view.h);
    g.setTransform(D * z, 0, 0, D * z, D * (view.w / 2 - (cx - sx) * z), D * (view.h / 2 - (cy - sy) * z));
    const on = (x, y, pad) => Math.abs(x - cx) < hw + pad && Math.abs(y - cy) < hh + pad;

    // Ground
    g.fillStyle = css(m.ground); g.fillRect(0, 0, map.W, map.H);
    g.fillStyle = css(m.street); g.fillRect(0, 700, 1040, 160); g.fillRect(1040, 690, 1920, 180); g.fillRect(1880, 424, 400, 270); g.fillRect(195, 860, 60, 220);
    g.fillRect(735, 630, 60, 80); g.fillRect(2520, 870, 440, 370);

    for (const st of s.stains) { g.beginPath(); g.ellipse(st.x, st.y, st.r * 1.25, st.r * 0.85, 0.4, 0, TAU); g.fillStyle = night || s.phase === 'revert' ? 'rgba(96,20,16,.75)' : 'rgba(70,24,18,.5)'; g.fill(); }
    if (wolf && p.slide > 60 && !p.lunge) marks.push({ x: me.x, y: me.y, r: p.r, h: p.heading, t: 1.6 });
    marks = marks.filter((q) => (q.t -= dt) > 0);
    for (const q of marks) { g.fillStyle = css(m.ink, 0.06 * q.t); for (const o of [-0.6, 0.6]) { g.beginPath(); g.arc(q.x - Math.sin(q.h) * q.r * o, q.y + Math.cos(q.h) * q.r * o, q.r * 0.2, 0, TAU); g.fill(); } }

    // Sight. The watchman's is always shown; villagers' only when it is the man's problem.
    for (const w of s.watchmen) {
      const q = Object.assign({}, w, at(w)), hot = w.mode === 'chase' || w.mode === 'strike', wary = w.mode === 'investigate' || w.spot > 0.05;
      if (on(q.x, q.y, 420) && w.mode !== 'down') cone(g, q, sim.sightOf(s, w), C.watchman.sightAngle, hot ? 'rgba(255,92,52,.30)' : wary ? 'rgba(255,190,70,.30)' : 'rgba(255,224,130,.20)', hot ? 'rgba(255,92,52,.7)' : 'rgba(255,224,130,.4)');
    }
    if (s.phase === 'morning' || s.phase === 'dusk' || s.phase === 'revert')
      for (const n of s.villagers) if (n.alive && n.mode !== 'inside' && n.mode !== 'flee' && on(n.x, n.y, 300)) {
        const q = Object.assign({}, n, at(n));
        cone(g, q, C.villager.sight, C.villager.sightAngle, n.spot > 0.05 ? 'rgba(255,190,70,.32)' : 'rgba(255,240,200,.16)', 'rgba(255,240,200,.28)');
      }

    // Scent
    if (wolf || s.glimpse > 0) {
      const R = p.sniff || s.glimpse > 0 ? lerp(C.scent.radius[0], C.scent.radius[1], p.hunger / 100) : C.scent.nearRadius, full = p.sniff || s.glimpse > 0;
      for (const id in s.trails) {
        const n = s.villagers.find((v) => v.id === id); if (!n.alive) continue;
        s.trails[id].forEach((q, i) => {
          const d = Math.hypot(q.x - me.x, q.y - me.y), age = (s.time - q.t) / C.scent.life;
          if (d > R || age > 1 || !on(q.x, q.y, 10) || !geo.sees(me.x, me.y, q.x, q.y)) return;
          g.beginPath(); g.arc(q.x + Math.sin(i * 2.1 + s.time * 1.3) * 2.4, q.y + Math.cos(i * 1.7 + s.time) * 2.4, lerp(4.6, 1.6, age), 0, TAU);
          g.fillStyle = `rgba(232,168,92,${(full ? 0.9 : 0.42) * (1 - age) * clamp((R - d) / 60, 0, 1)})`; g.fill();
        });
      }
    }

    // Buildings
    for (const b of map.blocks) {
      if (!on(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h))) continue;
      g.fillStyle = css(m.block); g.strokeStyle = css(m.edge); g.lineWidth = 2;
      if (b.kind === 'tree') { g.beginPath(); g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, 16) : g.rect(b.x, b.y, b.w, b.h); g.fill(); g.stroke(); }
      else { g.fillRect(b.x, b.y, b.w, b.h); if (b.kind !== 'fence') g.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2); }
      if (b.kind === 'church') { g.beginPath(); g.moveTo(b.x + 125, b.y + 30); g.lineTo(b.x + 125, b.y + 150); g.moveTo(b.x + 85, b.y + 70); g.lineTo(b.x + 165, b.y + 70); g.lineWidth = 6; g.stroke(); }
    }
    const e = s.phase === 'evening' ? s.eve : null;
    const DOORS = [['smith', S('smithy')], ['baker', S('bakehouse')], ['widow', S('widow')], ['wife', S('home')], ['tavern', S('tavern')], ['beggar', S('church')]];
    for (const [id, d] of DOORS) {
      const b = map.blocks.find((q) => q.kind !== 'fence' && q.kind !== 'wall' && geo.gap(q, d[0], d[1]) < 60 && q.label);
      if (!b) continue;
      const dy = d[1] < b.y ? b.y : b.y + b.h, dx = clamp(d[0], b.x + 14, b.x + b.w - 14);
      const inHouse = s.villagers.find((v) => v.id === id && v.mode === 'inside' && v.scared && night);
      const shut = e && (id === 'tavern' ? e.tavernShut : id !== 'beggar' && (e.missing.includes(id) || e.indoors.includes(id)));
      g.fillStyle = shut || inHouse ? css(m.ink) : css(m.street); g.fillRect(dx - 13, dy - 5, 26, 10);
      if (shut) { // boards nailed across
        g.strokeStyle = css(m.ink); g.lineWidth = 4;
        for (const o of [-1, 1]) { g.beginPath(); g.moveTo(dx - 22, dy - 9 * o); g.lineTo(dx + 22, dy + 9 * o); g.stroke(); }
      }
    }
    for (const st of map.stalls) {
      if (s.broken[st.id]) { g.fillStyle = css(m.edge); for (let i = 0; i < 6; i++) { g.save(); g.translate(st.x + (i * 37 % st.w), st.y + (i * 23 % st.h)); g.rotate(i * 1.3); g.fillRect(-13, -2.5, 26, 5); g.restore(); } continue; }
      g.fillStyle = css(m.block, 0.75); g.fillRect(st.x, st.y, st.w, st.h); g.fillStyle = css(m.street, 0.55); for (let i = 0; i < 4; i += 2) g.fillRect(st.x + (i * st.w) / 4, st.y, st.w / 4, st.h);
      g.strokeStyle = css(m.edge); g.lineWidth = 2; g.strokeRect(st.x, st.y, st.w, st.h);
    }
    bits = bits.filter((q) => (q.t -= dt) > 0);
    for (const q of bits) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94; g.save(); g.translate(q.x, q.y); g.rotate(q.a + q.t * 6); g.fillStyle = css(m.block, q.t / 0.7); g.fillRect(-9, -2, 18, 4); g.restore(); }
    if (!nameless) for (const b of map.blocks) if (b.label) text(g, b.label, b.x + b.w / 2, b.y + b.h / 2 + (b.kind === 'church' ? 62 : 0), 15, css(m.street, s.phase === 'dusk' ? 1 - p.change : 0.85));

    if (s.outfit && !s.outfit.taken) { // a line with someone's washing on it
      const o = s.outfit; g.strokeStyle = css(m.ink, 0.8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(o.x - 24, o.y - 10); g.quadraticCurveTo(o.x, o.y - 6, o.x + 24, o.y - 10); g.stroke();
      g.fillStyle = '#54789e'; g.fillRect(o.x - 13, o.y - 8, 12, 16); g.fillRect(o.x + 3, o.y - 8, 9, 13);
    }

    // Animals
    for (const c of s.cows) {
      if (!c.alive) continue;
      const q = at(c); if (!on(q.x, q.y, 40)) continue;
      g.save(); g.translate(q.x, q.y); g.rotate(c.mode === 'down' ? c.dir + 0.5 : c.dir);
      g.fillStyle = nameless ? css(m.person) : '#8a6a50'; g.strokeStyle = css(m.edge); g.lineWidth = 2; g.fillRect(-22, -11, 40, 22); g.strokeRect(-22, -11, 40, 22); g.fillRect(17, -6, 10, 12);
      g.restore();
    }

    const lift = (q) => { let y = q.y - 22; while (labels.some((l) => Math.abs(l[0] - q.x) < 110 && Math.abs(l[1] - y) < 15)) y -= 16; labels.push([q.x, y]); return y; };
    // People. At night they are all the same square, and only there if you can see them.
    for (const n of s.villagers) {
      if (!n.alive) continue;
      const q = at(n), out = n.mode !== 'inside';
      const vis = out && (!(wolf || p.form === 'reverting') || geo.sees(me.x, me.y, q.x, q.y)) ? 1 : 0;
      seen[n.id] = (seen[n.id] || 0) + (vis - (seen[n.id] || 0)) * (1 - Math.exp(-14 * dt));
      if (seen[n.id] < 0.03 || !on(q.x, q.y, 60)) continue;
      g.save(); g.globalAlpha = seen[n.id]; g.translate(q.x, q.y);
      g.save(); g.rotate(n.dir + (n.mode === 'down' ? 0.8 : 0));
      g.fillStyle = nameless ? css(m.person) : s.phase === 'dusk' && p.change > 0.6 ? css(m.person) : CLOTH[n.id];
      g.strokeStyle = nameless ? css(m.ground) : css(m.ink, 0.7); g.lineWidth = 2;
      g.fillRect(-9, -9, 18, 18); g.strokeRect(-9, -9, 18, 18);
      g.restore();
      const label = nameless ? 0 : s.phase === 'dusk' ? 1 - p.change * 1.6 : 1;
      if (label > 0.02 && !n.bubble) { g.globalAlpha *= label; text(g, WW.PEOPLE[n.id].title.replace('Agnes the farmer’s wife', 'Agnes, your wife'), 0, lift(q) - q.y, 13, css(m.ink), css(m.street, 0.75)); }
      g.restore();
    }
    for (const w of s.watchmen) {
      const q = at(w); if (!on(q.x, q.y, 60)) continue;
      g.save(); g.translate(q.x, q.y);
      g.save(); g.rotate(w.dir + (w.mode === 'down' ? 1.2 : 0)); g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, 11); g.lineTo(-10, -11); g.closePath();
      g.fillStyle = w.mode === 'down' ? css(m.edge) : '#e0b040'; g.fill(); g.strokeStyle = '#2a2010'; g.lineWidth = 2; g.stroke();
      if (w.mode === 'strike') { const r = w.t / C.watchman.windup, len = 14 + 32 * (1 - r); g.beginPath(); g.moveTo(10, 0); g.lineTo(10 + len, 0); g.lineWidth = 4; g.strokeStyle = '#ff5c34'; g.stroke(); }
      g.restore();
      if (!nameless && !w.bubble) text(g, 'Watchman', 0, lift(q) - q.y, 13, css(m.ink), css(m.street, 0.75));
      g.restore();
    }

    // The player
    if (p.feed) { const f = p.feed, q = f.t / f.total; g.fillStyle = css(m.person); g.save(); g.translate(f.x, f.y); g.rotate(0.6); const w = f.kind === 'cow' ? 40 : 18, h = f.kind === 'cow' ? 22 : 18; g.fillRect((-w / 2) * q, (-h / 2) * q, w * q, h * q); g.restore(); }
    g.save(); g.translate(me.x, me.y);
    if (p.form === 'man') drawMan(g, p, p.r);
    else if (wolf) drawWolf(g, p, p.r, s);
    else { // in between: the wolf shows through the man
      const c = p.change, j = (p.resisting ? 0.4 : 1.6) * Math.sin(Math.PI * c);
      g.translate((Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j);
      g.globalAlpha = clamp(c * 1.5, 0, 1); drawWolf(g, p, p.r, s);
      g.globalAlpha = clamp(1.4 - c * 1.7, 0, 1); drawMan(g, p, p.r);
      if (p.resisting) { g.globalAlpha = 0.9; g.beginPath(); g.arc(0, 0, p.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * (p.resistLeft / C.time.resist)); g.lineWidth = 2; g.strokeStyle = css(m.ink); g.stroke(); }
    }
    g.restore();

    // Rings: what can be heard. Buildings do not stop them.
    const range = wolf ? sim.hearing(p) : 620;
    for (const r of s.rings) {
      const d = Math.hypot(r.x - me.x, r.y - me.y); if (d > range || !on(r.x, r.y, 90)) continue;
      const far = clamp((range - d) / 120, 0, 1), o = s.villagers.concat(s.cows).find((v) => v.id === r.of), x = o ? o.x : r.x, y = o ? o.y : r.y;
      const [life, max, col, w] = { heart: [0.6, r.of && r.of[0] === 'c' ? 34 : 24, '214,66,52', 2.4], cough: [0.42, 62, night ? '236,238,240' : '60,52,44', 2.6], hum: [1.5, 74, night ? '166,206,196' : '58,84,88', 1.8] }[r.kind];
      if (r.t > life) continue;
      const u = r.t / life; g.beginPath(); g.arc(x, y, 9 + (max - 9) * (1 - (1 - u) * (1 - u)), 0, TAU); g.lineWidth = w; g.strokeStyle = `rgba(${col},${(1 - u) * far * 0.9})`; g.stroke();
    }

    // Speech and prompts
    for (const n of s.villagers.concat(s.watchmen)) if (n.bubble && (n.kind === 'watch' || (n.alive && n.mode !== 'inside'))) {
      const q = at(n); if (n.bubble.text === '!') { text(g, '!', q.x, q.y - 28, 26, '#ffb43c', '#20160a'); continue; }
      g.font = `15px ${SERIF}`; const w = g.measureText(n.bubble.text).width + 20;
      g.fillStyle = 'rgba(246,240,224,.96)'; g.fillRect(q.x - w / 2, q.y - 52, w, 27); g.beginPath(); g.moveTo(q.x - 6, q.y - 25.5); g.lineTo(q.x + 6, q.y - 25.5); g.lineTo(q.x, q.y - 17); g.fill();
      text(g, n.bubble.text, q.x, q.y - 38, 15, '#2a241a');
    }
    const act = sim.action(s);
    if (act && !(act.k === 'talk' && [...s.villagers, ...s.watchmen].some((n) => n.id === act.id && n.bubble))) text(g, act.text, act.x, act.y + 30, 14, night ? '#fff' : css(m.ink), night ? '#101317' : css(m.street, 0.9));

    // Screen space
    g.setTransform(D, 0, 0, D, 0, 0);
    const obj = sim.objective(s);
    if (obj && obj.at) pointer(g, obj, me, cx, cy, z, view, css(m.ink), css(m.street));
    if (p.sniff) for (const n of sim.prey(s)) {
      const X = (n.x - cx) * z + view.w / 2, Y = (n.y - cy) * z + view.h / 2;
      if (X > 0 && Y > 0 && X < view.w && Y < view.h) continue;
      if (Math.hypot(n.x - p.x, n.y - p.y) > sim.hearing(p) * 2) continue;
      g.beginPath(); g.arc(clamp(X, 14, view.w - 14), clamp(Y, 14, view.h - 14), 4 + 4 * clamp(1 - n.beatT * 2, 0, 1), 0, TAU); g.fillStyle = 'rgba(214,66,52,.85)'; g.fill();
    }
    const h = wolf && night ? clamp((p.hunger - C.hunger.warnAt) / (100 - C.hunger.warnAt), 0, 1) : 0;
    const red = p.frenzy ? 0.5 : Math.max(p.hurt * 2, h * (0.32 + 0.22 * Math.pow(0.5 + 0.5 * Math.cos(clamp(s.beatT, 0, 1) * 5), 2)));
    if (red > 0.01) {
      const v = g.createRadialGradient(view.w / 2, view.h / 2, view.h * (p.frenzy ? 0.22 : 0.4), view.w / 2, view.h / 2, view.h * 0.95);
      v.addColorStop(0, 'rgba(150,20,10,0)'); v.addColorStop(1, `rgba(150,20,10,${red})`); g.fillStyle = v; g.fillRect(0, 0, view.w, view.h);
    }
  }
  function S(k) { return map.spots[k]; }

  function pointer(g, obj, me, cx, cy, z, view, ink, halo) {
    const X = (obj.at[0] - cx) * z + view.w / 2, Y = (obj.at[1] - cy) * z + view.h / 2, pad = 34;
    if (X > pad && Y > pad && X < view.w - pad && Y < view.h - pad) return;
    const a = Math.atan2(Y - view.h / 2, X - view.w / 2), x = clamp(X, pad, view.w - pad), y = clamp(Y, pad + 30, view.h - pad);
    g.save(); g.translate(x, y); g.save(); g.rotate(a); g.beginPath(); g.moveTo(14, 0); g.lineTo(-6, 9); g.lineTo(-6, -9); g.closePath(); g.fillStyle = ink; g.fill(); g.restore();
    text(g, obj.label, x > view.w / 2 ? -16 : 20, 0, 16, ink, halo, x > view.w / 2 ? 'right' : 'left'); g.restore();
  }

  WW.render = { draw, onFx, cam };
})(window);
