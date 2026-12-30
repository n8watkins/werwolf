/* What is on the screen: the world, then marks over heads, the map, the bars and the teaching. Reads the state and never changes it. */
(function (root) {
  const WW = root.WW, C = WW.CONFIG, geo = WW.geo, hex = WW.hex, { clamp, lerp, wrap } = WW.m, { sin, cos, PI, max, min, abs, hypot, atan2, round } = Math, $ = (id) => document.getElementById(id);
  const SERIF = '"Grenze", Georgia, serif', INK = '#f4eedd', RED = '#ff5a3c', AMBER = '#ffb43c', GREEN = '#b8e0a0', GOLD = '#ffd75e';
  const MAP = { reach: 1150, scale: 1 / 12 }, SLOW = 0.35; // the map in the moon: how far it shows, and the size of its picture

  /* What to press for each thing, on whatever is in your hands. */
  const KEY = WW.KEYS = {
    key: { move: 'W A S D', look: 'Mouse', run: 'Shift', jump: 'Space', attack: 'Click', heavy: 'Right click', dodge: 'Q', use: 'E', drop: 'C', change: 'T', swap: 'N', map: 'V', keys: 'H' },
    pad: { move: 'Left stick', look: 'Right stick', run: 'RT', jump: 'A', attack: 'X', heavy: 'Y', dodge: 'B', use: 'RB', drop: 'LT', change: 'D-pad up', swap: 'D-pad down', map: 'D-pad left', keys: 'Back' },
    touch: { move: 'Left thumb', look: 'Right thumb', run: 'Run', jump: 'Jump', attack: 'Claw', heavy: 'Bite', dodge: 'Dash', use: 'Eat', drop: 'Creep', change: 'Under Pause', swap: 'Under Pause', map: '', keys: 'Pause' },
  };
  const BACK = { WASD: 'move' }; for (const k in KEY.key) BACK[KEY.key[k]] = k;
  const nameOf = (k) => k.replace(/^(in|by|at|on|under|outside) /, '').replace(/^./, (c) => c.toUpperCase());

  WW.makeView = function (canvas, over) {
    const G = WW.makeGfx(canvas); if (!G) return null; G.setWorld(WW.buildMeshes(geo.world));
    const STIR = WW.makeStir ? WW.makeStir(G) : null, F = WW.makeFigures(G), cam = WW.makeCamera(), g = over.getContext('2d'), V = { w: 1, h: 1, dpr: 1, scale: 1, fps: 60, u: 1, device: 'key', map: true, stick: null, rate: 1, g }; let puffs = [], hits = [], blows = [], mind = new Map(), from = null, slowT = 0, warm = 0;
    const teach = WW.makeTeach(V), hud = WW.makeHud(V, teach); let chart = drawMap(geo.world), falls = 0; const kick = cam.kick; cam.kick = (v) => { if (!WW.still) kick(v); }; V.lost = false; // WW.still: less motion, set by main.js
    /* The browser may lose everything drawn so far. main.js then says so; the map is painted again with the rest, and the second time it is drawn more simply. */
    G.onLost = () => { V.lost = true; if (++falls > 1) { V.locked = true; G.setQuality('low'); } }; G.onBack = () => { V.lost = false; F.body.again(); F.man.again(); if (F.folk) F.folk.again(); chart = drawMap(geo.world); };
    let taken = [], takenT = 0, bellC = null; // what floating words keep clear of: the still parts of the screen, and the words before them
    function size() { const k = V.dpr * V.scale; canvas.width = max(1, round(V.w * k)); canvas.height = max(1, round(V.h * k)); over.width = round(V.w * V.dpr); over.height = round(V.h * V.dpr); }
    function resize(w, h, dpr) { V.w = w; V.h = h; V.dpr = dpr; V.u = clamp(0.45 + 0.55 * min(w / 1280, h / 720), 0.8, 1.4); document.documentElement.style.setProperty('--u', V.u.toFixed(3)); size(); hud.fit(); }
    /* If frames come slowly, draw fewer pixels before anything else suffers. */
    function pace(raw) { if (raw <= 0 || raw > 0.4) return; V.fps += (1 / raw - V.fps) * 0.05; warm += raw; if (warm < 2 || V.locked) return; slowT += raw; if (slowT < 1.5) return; slowT = 0; if (V.fps < 42 && V.scale > 0.5) { V.scale = max(0.5, V.scale - 0.15); size(); if (V.scale < 0.75) G.setQuality('low'); } else if (V.fps > 57 && V.scale < 1 && V.dpr * V.scale < 1.5) { V.scale = min(1, V.scale + 0.05); size(); } }
    function onFx(list, s) {
      teach.step(s, list); const chomp = list.some((f) => f.k === 'chomp'); // a chomp has its own jolt, so the blow in it adds none
      for (const f of list) {
        const k = chomp && f.k === 'hit' ? 0 : f.k === 'chomp' ? { clamp: 6, shake: 3, rip: 9 }[f.beat] || 4 : { hit: 6, hurt: 13, tug: 3, land: 0, crash: 10, grab: 2, strike: 0, slam: 9, level: 1.5, whip: 3, grip: 1.5 }[f.k]; if (k) cam.kick(k); if (f.k === 'bowl' && f.who === 'guard') cam.kick(6); if (f.k === 'land') cam.kick(clamp(f.v / 90, 0, 9)); hud.hear(f, s);
        const dust = (n, v, c) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; puffs.push({ x: f.x, y: (f.z || 0) + 3, z: f.y, vx: cos(a) * v, vz: sin(a) * v, vy: 20 + Math.random() * v * 0.4, t: 0.5, r: 6, c }); } };
        if (STIR) { STIR.hear(f); if (f.k === 'land') STIR.dropped(s.player, f.v); } if (f.k === 'slam') dust(8, 170); else if (f.k === 'hit') dust(9, 130, [0.45, 0.03, 0.03]); else if (f.k === 'snatch') dust(10, 90, [0.8, 0.8, 0.8]); else if (f.k === 'clang') dust(6, 160, [1, 0.8, 0.4]);
        if (f.k === 'hit' || f.k === 'clang') hits.push({ x: f.x, y: f.y, z: f.z, t: 0.26, c: f.k === 'clang' ? '#cfd6de' : f.heavy ? RED : INK, big: !!f.heavy }); if (f.k === 'kill') hits.push({ x: f.x, y: f.y, z: (f.z || 0) + 45, t: 0.42, c: RED, big: true });
        if (f.k === 'strike') from = { x: f.x, y: f.y, t: s.time }; if (f.k === 'hurt') { if (f.ax !== undefined) blows.push({ x: f.ax, y: f.ay, t: 0.9 }); else if (from && s.time - from.t < 1.2) blows.push({ x: from.x, y: from.y, t: 0.9 }); }
      }
    }
    const at = (o, a) => ({ x: lerp(o.px, o.x, a), y: lerp(o.py, o.y, a), z: lerp(o.pz || 0, o.z || 0, a) });
    function draw(s, alpha, dt, raw, quiet) {
      const p = s.player, me = at(p, alpha), night = s.mode === 'night' ? 1 : 0; pace(raw || dt); if (STIR) STIR.give(s, me, dt); cam.update(s, me, dt, V.follow); G.clear(); G.when = night ? 'night' : 'day'; G.gone = s.evening && s.evening.stool > 0 ? ['stool'] : []; const L = WW.moodOf(s, alpha, cam.eye), lamps = [], eye = cam.eye, ahead = [cos(cam.yaw), sin(cam.yaw)];
      const see = (o, r) => { const dx = o.x - eye[0], dy = o.y - eye[2], d = hypot(dx, dy); return d < r && (d < 300 || dx * ahead[0] + dy * ahead[1] > d * 0.35) ? d : 0; }, R = night ? 2600 : 3800;
      for (const o of s.people) { if (o.mode === 'in' || o.mode === 'gone' || o.sunk) continue; const d = see(o, R); if (d) F.person(s, o, at(o, alpha), dt, d > F.reach(o), night); } for (const o of s.guards) { if (o.mode === 'gone' || o.sunk) continue; const d = see(o, R); if (d) { const q = at(o, alpha); F.before(cam.thin(o, q, me, dt)); F.guard(s, o, q, dt, d > Math.max(1100, F.reach(o)), night, lamps); } } for (const o of s.bosses) if (o.mode !== 'gone' && see(o, 3200)) { const q = at(o, alpha); F.before(cam.thin(o, q, me, dt)); F.boss(s, o, q, dt, night); } F.before(0); if (WW.bossArt) WW.bossArt(G, s, me, night); for (const o of s.animals) { if (o.mode === 'gone' || o.sunk) continue; const d = see(o, 1900); if (d) F.animal(s, o, at(o, alpha), dt, d > 700); }
      for (const c of s.carts) if (see(c, R)) F.cart(s, c, { x: lerp(c.px, c.x, alpha), y: lerp(c.py, c.y, alpha), a: c.pa === undefined ? c.a : c.pa + wrap(c.a - c.pa) * alpha }, dt); F.player(s, me, dt, cam.near); if (F.folk) F.folk.warm(); if (WW.mod.crowd.show) WW.mod.crowd.show(G, s, see, alpha, night, lamps);
      if (night) for (const l of geo.world.lamps) if (see(l, 2200)) { G.sprite(l.x, l.z, l.y, 34, [1, 0.7, 0.34], 0.6, 0); G.box(l.x, l.z, l.y, [7, 0, 0], [0, 9, 0], [0, 0, 7], hex('#ffc665'), 3); lamps.push({ x: l.x, y: l.z, z: l.y, r: l.r, dx: 0, dy: -1, dz: 0, cos: -1 }); }
      WW.lanterns(s, (l, k) => { if (!see(l, 1800)) return; G.sprite(l.x, l.z, l.y, 24, [1, 0.62, 0.28], 0.55 * k, 0); WW.lantern(G, l); G.box(l.x, l.z, l.y, [4, 0, 0], [0, 6, 0], [0, 0, 4], hex('#ffb95a'), 3 * k); lamps.push({ x: l.x, y: l.z, z: l.y, r: l.r * k, dx: 0, dy: -1, dz: 0, cos: -1 }); }); L.lamps = lamps; WW.boards(G, s, see); // hung out at the doors of a street that has seen something
      if (s.deed && s.deed.bell && see(s.deed.bell, 2600)) bell(s.deed.bell); for (const b of s.bolts || []) G.cap(b.x, b.z, b.y, b.x - b.vx * 0.03, b.z - b.vz * 0.03, b.y - b.vy * 0.03, 1.2, 0.8, hex('#e8e0c8'), 0.6); for (const h of geo.world.hides) if (h.kind === 'bush' && !(WW.country && h.x < WW.country.EAST) && see(h, 1500)) { const z = geo.world.ground(h.x, h.y); for (let i = 0; i < 4; i++) G.cap(h.x + cos(i * 1.9 + h.x) * h.r * 0.45, z + 12, h.y + sin(i * 1.9 + h.x) * h.r * 0.45, h.x + cos(i * 1.9 + h.x) * h.r * 0.4, z + 30, h.y + sin(i * 1.9 + h.x) * h.r * 0.4, h.r * 0.42, h.r * 0.3, hex('#4a6231'), 0, 7); }
      const dc = [0, 1, 2].map((i) => Math.sqrt(L.sky[i] + L.sunC[i] * 0.4) * [0.62, 0.56, 0.48][i]); puffs = puffs.filter((q) => (q.t -= dt) > 0); for (const q of puffs) { q.x += q.vx * dt; q.z += q.vz * dt; q.y = max(1, q.y + (q.vy -= (q.c ? 240 : 0) * dt) * dt); G.sprite(q.x, q.y, q.z, q.c ? 3.5 : q.r + (0.5 - q.t) * 26, q.c || dc, q.c ? q.t * 1.8 : q.t * 0.6, q.c ? 2 : 0); } for (const st of s.stains) if (see(st, 1500)) G.sprite(st.x, st.z + 0.9, st.y, st.r * 1.3, [0.1, 0.016, 0.012], 0.8 * min(1, st.t / 8) * (st.a || 1), 2, true);
      if (!p.ground && p.form === 'wolf' && !/^(climb|hang|pull)$/.test(p.state)) /* where he comes down; on a wall or an edge it would lie through his body as a disc */ { const f = geo.floorAt(me.x, me.y, me.z); G.sprite(me.x, f + 1.2, me.y, 15, [0, 0, 0], 0.35, 2, true); }
      if (p.sub) for (let i = 0; i < 9; i++) { const top = geo.world.water(me.x, me.y), u = (s.time * 0.55 + i * 0.37) % 1, h = me.z + 26 + u * 70, a = i * 2.4; if (top !== null && h < top - 2) G.sprite(me.x + cos(p.heading) * 26 + cos(a + s.time) * (3 + 7 * u), h, me.y + sin(p.heading) * 26 + sin(a + s.time) * (3 + 7 * u), 0.5 + 0.7 * u + (i % 3) * 0.25, dc, 0.7 * (1 - u), 1); } // his breath goes up
      WW.aim.draw(G, s, me, dt, alpha); // where a leap comes down
      G.cut = [me.x, me.z + 34, me.y, 1]; G.camera(cam.eye, cam.at, cam.fov * PI / 180, V.w, V.h); if (STIR) STIR.draw(s, me, dt, F.beast, L); /* what his paws throw up, and the limbs he stands on */ G.draw(L, [me.x, me.z, me.y]); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, over.width, over.height); const wet = night && s.night.weather; if (wet && wet.kind !== 'fog' && wet.k > 0.05 && !p.hidden && !p.room) rain(wet.k, dt, s.sense ? 1 - 0.6 * s.sense.k : 1); V.me = me; if (!quiet && !(s.over && !s.lane)) words(s, me, alpha, dt); hud.update(s, dt, quiet);
    }
    /* Rain: three sheets of streaks, the near ones longer and faster. They slide sideways as you turn. */
    let rainT = 0; function rain(k, dt, lit) { // lit: in the hunt it is as dark as everything else
      rainT += dt; const D = V.dpr, W = V.w, H = V.h, u = V.u, few = WW.still ? 0.4 : 1, seen = min(1, k * 2.3); g.setTransform(D, 0, 0, D, 0, 0); g.lineCap = 'round';
      for (let l = 0; l < 3; l++) { const n = 20 * (seen + k * 1.6) * few * (1 + l * 0.35) | 0, len = (13 + l * 11) * u, v = 1.5 + l * 0.7, slide = -cam.yaw * W * (0.35 + l * 0.2); g.beginPath(); for (let i = 0; i < n; i++) { const a = (i * 0.618034 + l * 0.31) % 1, b = (i * 0.754878 + rainT * v * (0.9 + a * 0.2)) % 1, lap = Math.floor(i * 0.754878 + rainT * v * (0.9 + a * 0.2)), x = (((a + lap * 0.37) * W * 1.1 + slide) % (W * 1.1) + W * 1.1) % (W * 1.1) - W * 0.05, y = b * (H + len * 2) - len; g.moveTo(x, y); g.lineTo(x - len * 0.16, y + len); } g.lineWidth = (0.8 + l * 0.35) * u; g.strokeStyle = `rgba(190,205,225,${(0.42 - l * 0.08) * seen * lit})`; g.stroke(); }
    }
    // ---- Marks in the world -------------------------------------------------------
    function text(str, x, y, px, color, align, halo) { g.font = `500 ${px}px ${SERIF}`; g.textAlign = align || 'center'; g.textBaseline = 'middle'; if (halo !== false) { g.lineWidth = max(3, px * 0.2); g.lineJoin = 'round'; g.strokeStyle = 'rgba(12,11,14,.72)'; g.strokeText(str, x, y); } g.fillStyle = color; g.fillText(str, x, y); return g; }
    /* Where the still parts of the screen are, looked up a few times a second. */
    const FIXED = ['#corner button', '#hint.on', '#talk', '#word', '#note.on', '#touch button'];
    function keepClear(dt) {
      if ((takenT -= dt) <= 0) { takenT = 0.2; const l = []; for (const q of FIXED) for (const e of document.querySelectorAll(q)) { if (e.closest('[hidden]')) continue; const r = e.getBoundingClientRect(); if (r.width) l.push([r.left, r.top, r.right, r.bottom]); } for (const q of hud.look.X.log) if (q.s !== 'foe') l.push([q.x, q.y, q.x + q.w, q.y + q.h]); taken.fixed = l; }
      const f = taken.fixed || []; taken = f.slice(); taken.fixed = f;
    }
    const hits2 = (x, y, w, h) => taken.find((r) => x - w / 2 < r[2] && x + w / 2 > r[0] && y - h / 2 < r[3] && y + h / 2 > r[1]);
    /* A free line for words this wide at (x, y) or up to `up` lines above it. Null when there is none: then they are left out. */
    function room(x, y, w, h, up) { for (let i = 0; i <= up; i++, y -= h) if (y > h && !hits2(x, y, w, h)) { taken.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]); return y; } return null; }
    /* This way: a gold mark over somebody or something, or at the edge of the picture when it is out of view. */
    function pointTo(me, x, z, y) {
      const P = G.project(x, z, y), u = V.u, r = 9 * u, gold = () => { g.fillStyle = GOLD; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(12,11,14,.8)'; g.stroke(); }, bob = WW.still ? 0 : sin(performance.now() / 260) * 3 * u;
      if (P.on && P.x > 40 && P.x < V.w - 40 && P.y > 20 && P.y < V.h - 40) { if (hits2(P.x, P.y, r * 2, r * 2)) return; g.beginPath(); g.moveTo(P.x - r, P.y - r * 1.5 + bob); g.lineTo(P.x + r, P.y - r * 1.5 + bob); g.lineTo(P.x, P.y + bob); g.closePath(); gold(); return; }
      const a = wrap(atan2(y - me.y, x - me.x) - cam.yaw), X = V.w / 2 + sin(a) * V.w * 0.25, Y = V.h * 0.5 - cos(a) * V.h * (cos(a) < 0 ? 0.2 : 0.27); g.save(); g.translate(X, Y); g.rotate(a); g.scale(1.35, 1.35); g.lineCap = g.lineJoin = 'round'; for (const [k, w] of [['rgba(12,11,14,.85)', r * 0.75], [GOLD, r * 0.4]]) { g.strokeStyle = k; g.lineWidth = w; for (const q of [-r * 0.9, 0]) { g.beginPath(); g.moveTo(-r, q + r * 0.7); g.lineTo(0, q - r * 0.3); g.lineTo(r, q + r * 0.7); g.stroke(); } } g.restore(); // two chevrons, so that nobody takes it for the arrow of a guard
    }
    /* The great bell on its way down, and where it lies after that. */
    function bell(b) { const c = bellC || (bellC = [hex('#c79a4c'), hex('#96702f')]), lie = b.vz === null, k = 40, ax = cos(b.a), ay = sin(b.a), at = (n, r0, m, r1, q) => { if (lie) G.cap(b.x + ax * n, b.z + r0 * 0.8, b.y + ay * n, b.x + ax * m, b.z + r1 * 0.8, b.y + ay * m, r0, r1, q); else G.cap(b.x, b.z + n, b.y, b.x, b.z + m, b.y, r0, r1, q); }; at(0, k, 8, k * 0.86, c[1]); at(8, k * 0.84, 34, k * 0.6, c[0]); at(34, k * 0.6, 52, k * 0.4, c[0]); at(56, 7, 64, 6, c[1]); }

    /* The blow that is coming: a ring that closes, only with "Signs in a fight" on (WW.signs). The word for it stands in it while he is new to it, and always when a dash would be wrong. */
    function dodge(o, x, y, k) { y = max(y, V.device === 'touch' ? 130 : V.h * 0.17); const t = clamp(o.wind / k, 0, 1), u = V.u, way = (o.tell && o.tell.key) || 'dodge', word = { jump: 'Jump', go: 'Get clear' }[way] || (teach.known.dodge ? '' : 'Dash'); for (let i = 0; i < 6 && hits2(x, y, 84 * u, 52 * u); i++) y += 34 * u; if (word) text(word, x, y, 20 * u, '#ffb9a0'); g.beginPath(); g.ellipse(x, y, (46 + 40 * t) * u, (20 + 34 * t) * u, 0, 0, 7); for (const [w, c] of [[5.5, 'rgba(12,4,4,.5)'], [2.6, RED]]) { g.lineWidth = w * u; g.strokeStyle = c; g.stroke(); } }

    /* The guards. An eye over the head: half open and pale while one is noticing you, amber and looking about while one is searching, wide and red in a chase.
     * The one he fights with has a bar instead: what he has left, and under it how far his guard is broken.
     * The first two pale while he hunts: he hears hearts then, and does not see so well whether somebody looks his way. That is what the hunt costs. */
    function watch(s, me, alpha, dt) {
      const pale = s.sense ? 1 - 0.65 * s.sense.k : 1, W = V.w, H = V.h, u = V.u, hidden = s.player.form !== 'wolf', off = [];
      for (const o of s.guards) {
        const d = hypot(o.x - me.x, o.y - me.y); if (d > 1700 || o.mode === 'gone') { mind.delete(o.id); continue; }
        const hot = o.hp > 0 && (o.mode === 'chase' || o.mode === 'attack' || o.mode === 'down'), hunt = o.hp > 0 && o.mode === 'search', aware = o.aware || 0, was = mind.get(o.id), kind = hot ? 3 : hunt ? 2 : aware > 3 ? 1 : 0;
        const m = was || { k: 0, lost: 0, a: 0 }; if (o.hp > 0 && m.k >= 2 && kind < 2) m.lost = 2; if (kind >= 2 || o.hp <= 0) m.lost = 0; m.k = kind; m.a += (aware - m.a) * min(1, dt * 10); if (!was) mind.set(o.id, m); if (o.hp <= 0 || (!kind && m.lost <= 0)) continue;
        const q = at(o, alpha), P = G.project(q.x, q.z + 90, q.y), z = clamp(560 / max(80, d), 0.62, 1.15) * u, x = P.x, y = P.y;
        if (!P.on) { if (kind && (kind > 1 || o.see > 0 || aware > 14) && d < 1300) off.push({ o, kind, d, aware: m.a }); continue; }
        if (m.lost > 0) { m.lost -= dt; if (kind < 2) { g.globalAlpha = min(1, m.lost * 1.5); text('lost you', x, y - 12 * z - (2 - m.lost) * 6, 20 * z, GREEN); g.globalAlpha = 1; } if (kind < 2 && aware < 14) continue; }
        const L = hud.look, hp = clamp(o.hp / (o.max || C.guard.hp), 0, 1); m.low = m.low === undefined || hp > m.low ? hp : max(hp, m.low - dt * 0.3); // the pale end of his bar follows
        if (o.id === hud.foe && kind === 3) { let by = max(y - 6 * z, 24 * u); for (let i = 0; i < 8 && hits2(x, by, L.X.n(108, 80) + 10, 30 * u); i++) by += 12 * u; L.foe(x, by, { hp, was: m.low, guard: clamp((o.wear || 0) / 100, 0, 1), open: o.open > 0 }); }
        else if (!(WW.signs && o.mode === 'attack' && o.wind > 0)) { g.globalAlpha = kind < 3 ? pale : 1; L.eye(x, y - 9 * z, (kind === 1 ? 11 : 13) * z, kind === 1 ? clamp(m.a / 70, 0.18, 1) : 1, kind); }
        g.globalAlpha = 1; if (WW.signs && o.mode === 'attack' && !hidden) dodge(o, x, y - 34 * z, o.full || C.guard.wind);
      }
      if (mind.size > 200) mind.clear();
      // From outside the picture: an arrow that fills as they make up their mind
      off.sort((a, b) => b.kind - a.kind || a.d - b.d); let n = 0; const used = [];
      for (const q of off) {
        const a = wrap(atan2(q.o.y - me.y, q.o.x - me.x) - cam.yaw); if (used.some((b) => abs(wrap(a - b)) < 0.16) || ++n > 6) continue; used.push(a);
        const x = W / 2 + sin(a) * W * 0.31, y = H * 0.5 - cos(a) * H * (cos(a) < 0 ? 0.24 : 0.33), c = q.kind === 3 ? RED : q.kind === 2 ? AMBER : INK, r = (q.kind === 3 ? 15 : 13) * u;
        g.globalAlpha = q.kind < 3 ? pale : 1; g.save(); g.translate(x, y); g.rotate(a); const tip = () => { g.beginPath(); g.moveTo(0, -r * 1.25); g.lineTo(r, r * 0.75); g.lineTo(0, r * 0.3); g.lineTo(-r, r * 0.75); g.closePath(); };
        tip(); g.fillStyle = 'rgba(12,11,14,.6)'; g.fill(); g.lineWidth = 2; g.strokeStyle = c; g.stroke(); g.clip(); const k = q.kind === 1 ? q.aware / 100 : q.kind === 2 ? 0.5 : 1; g.fillStyle = c; g.fillRect(-r, r * 0.75 - r * 2 * k, r * 2, r * 2 * k); g.restore();
        if (q.kind === 1) hud.look.eye(x - sin(a) * 26 * u, y + cos(a) * 24 * u, 8 * u, clamp(q.aware / 70, 0.18, 1), 1); g.globalAlpha = 1;
      }
    }

    /* What somebody says whom he has hold of: he is right before the eye, often under it or against a wall, so it stands low in the middle, in one line or two, where it can always be read. */
    function caption(q, W, H, u) {
      const X = hud.look.X, px = X.px(23), h = px * 1.25, o = { px, w: 500, f: SERIF, al: 'c', c: INK }, l = hud.look.lines(q.text, min(W * (X.thumb ? 0.4 : 0.42), 560 * u), o), w = max(...l.map((t) => X.wide(t, o))) + 20, y = H - 96 * u - l.length * h, box = X.log.find((q) => q.s === 'choice'), gap = w / 2 + 6 * u; let x = W * 0.5; if (box && box.y < y + l.length * h && box.y + box.h > y - h) x = box.x + box.w / 2 > W / 2 ? max(gap, min(x, box.x - gap)) : min(W - gap, max(x, box.x + box.w + gap)); /* beside what he can do with them, never under it */ taken.push([x - w / 2, y - h * 0.7, x + w / 2, y + l.length * h]);
      X.fade(min(1, q.t * 3), () => { X.shade(x, y + (l.length - 1) * h * 0.5, w * 0.7, h * (l.length + 0.6)); l.forEach((t, i) => X.text(t, x, y + i * h, o)); });
    }

    function words(s, me, alpha, dt) {
      const p = s.player, D = V.dpr, W = V.w, H = V.h, u = V.u, wolf = p.form === 'wolf'; g.setTransform(D, 0, 0, D, 0, 0); const lane = !!s.lane, look = hud.look; keepClear(dt);
      watch(s, me, alpha, dt);
      if (WW.signs) for (const o of s.bosses) if (o.hp > 0 && o.mode === 'strike' && o.wind > 0 && o.tell) { const P = G.project(o.x, o.z + o.tall * 0.95, o.y), by = max(((o.r + 62) / P.w) * H * 0.85, 120 * u); if (P.on) dodge(o, P.x + by + 90 * u < W ? P.x + by : max(90 * u, P.x - by), P.y, (o.move && o.move.wind) || 0.7); } // beside his head, not on it: his arms and his sword are the warning
      const his = p.pin || p.hold || p.drag, got = his && s.said.find((v) => v.id === his.id && s.people.some((o) => o.id === v.id)); if (got) caption(got, W, H, u);
      for (const q of s.said) { if (q === got) continue; const o = q.id === 'wolf' ? p : s.people.find((v) => v.id === q.id && !s.talk) || s.guards.find((v) => v.id === q.id) || s.bosses.find((v) => v.id === q.id); if (!o) continue; const own = o === p, d = own ? 0 : hypot(o.x - me.x, o.y - me.y); if (d > 700) continue; const P = own ? G.project(me.x, me.z + 116, me.y) : G.project(o.x, (o.z || 0) + (o.group === 'guard' ? 132 : o.tall + 34), o.y); if (!P.on && !own) continue; if (own) { P.x = P.on ? clamp(P.x, W * 0.3, W * 0.7) : W / 2; P.y = P.on ? clamp(P.y, H * 0.24, H * 0.6) : H * 0.34; } /* his own words are always on the screen */ g.font = `500 ${(own ? 21 : 18) * u}px ${SERIF}`; const w = g.measureText(q.text).width + 8, x = w < W ? clamp(P.x, w / 2, W - w / 2) : W / 2, y = room(x, P.y, w, 19 * u, 3); if (y === null) continue; g.globalAlpha = clamp((700 - d) / 160, 0, 1) * min(1, q.t * 3); text(q.text, x, y, (own ? 21 : 18) * u, own ? '#f0bf92' : INK); g.globalAlpha = 1; }
      if (hits.length) { hits = hits.filter((q) => (q.t -= dt) > 0); g.lineCap = 'round'; for (const q of hits) { const P = G.project(q.x, q.z, q.y); if (!P.on) continue; const k = 1 - q.t / (q.big ? 0.42 : 0.26), a = (6 + 9 * k) * u * (q.big ? 1.3 : 1), b = a + 9 * u * (q.big ? 1.4 : 1); g.globalAlpha = 1 - k * k; for (const [w, c] of [[5, 'rgba(12,11,14,.7)'], [2.5, q.c]]) { g.lineWidth = w * u; g.strokeStyle = c; g.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(P.x + i * a, P.y + j * a); g.lineTo(P.x + i * b, P.y + j * b); } g.stroke(); } g.globalAlpha = 1; } g.lineCap = 'butt'; }
      if (blows.length) { blows = blows.filter((q) => (q.t -= dt) > 0); for (const q of blows) look.blow(atan2(q.y - me.y, q.x - me.x) - cam.yaw - PI / 2, min(1, q.t * 1.2)); } // where that came from
      if (p.charge > 0.02) { const P = G.project(me.x, me.z - 4, me.y), w = 84 * u, y = min(P.y + 18 * u, H - 60 * u); look.line(P.x, y, w, p.charge, p.charge > 0.98 ? '#fff6de' : '#cca04a'); if (p.charge > 0.98 && !teach.known.leap) text('let go', P.x, y + 23 * u, 19 * u, INK); } // under his feet: over his head it would cover the mark he is aiming with
      if (wolf && p.lock) { const o = s.guards.find((v) => v.id === p.lock) || s.bosses.find((v) => v.id === p.lock); if (o) { const q = at(o, alpha), P = G.project(q.x, q.z + (o.mode === 'down' ? 14 : (o.tall || 72) * 0.62), q.y); if (P.on) { look.dot(P.x, P.y, clamp((1.3 / P.w) * H, 1.6 * u, 2.6 * u)); } } }
      else if (wolf && s.mark) { const o = s.guards.find((v) => v.id === s.mark) || s.bosses.find((v) => v.id === s.mark); if (o) { const P = G.project(o.x, (o.z || 0) + (o.mode === 'down' ? 46 : (o.tall || 72) + 8), o.y); if (P.on) { const r = 6 * u; g.beginPath(); g.moveTo(P.x - r, P.y - r); g.lineTo(P.x + r, P.y - r); g.lineTo(P.x, P.y + r * 0.6); g.closePath(); g.fillStyle = INK; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(12,11,14,.8)'; g.stroke(); } } } // whoever the next blow would go to
      const M = s.ring; if (M && wolf) { // a small mark on the bird itself: white, gold while a leap now would catch it
        const b = s.animals.find((o) => o.id === M.id), B = b ? at(b, alpha) : M, P = G.project(B.x, b ? B.z + (b.tall || 10) * 0.4 : M.z, B.y), high = M.why === 'high', c = M.ready ? GOLD : high ? 'rgba(244,238,221,.45)' : INK, sign = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.8, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.8, y); g.closePath(); g.lineWidth = 4.5 * u; g.strokeStyle = 'rgba(12,11,14,.6)'; g.stroke(); g.lineWidth = 2.2 * u; g.strokeStyle = c; g.stroke(); if (M.ready) { g.globalAlpha = 0.35; g.fillStyle = GOLD; g.fill(); g.globalAlpha = 1; } };
        if (P.on) { const r = clamp((13 / P.w) * H, 8 * u, 26 * u) * (M.ready ? 1.25 : 1); sign(P.x, P.y, r); if (high) text('too high: climb', P.x, P.y + r + 14 * u, 17 * u, 'rgba(244,238,221,.75)'); else if (M.ready && !(M.hold && !p.ground)) text(M.hold ? 'let go' : 'leap', P.x, P.y + r + 17 * u, 20 * u, GOLD); else if (M.hold && p.ground && !M.air) text('hold', P.x, P.y + r + 17 * u, 17 * u, INK); }
        else if (!high) { const a = wrap(atan2(M.y - me.y, M.x - me.x) - cam.yaw); sign(W / 2 + sin(a) * W * 0.27, H / 2 - cos(a) * H * 0.27, 7 * u); } }
      const N = teach.prey, B = s.deed; if (N && wolf) pointTo(me, N.x, (N.z || 0) + (N.hp > 0 ? N.tall || 60 : 20) + 16, N.y);
      if (B && !B.done && B.k > 0) { const P = G.project(me.x, me.z + p.tall + 24, me.y), w = 84 * u; look.line(P.x, P.y, w, B.k, GOLD); }
      if (hud.prey) { const o = WW.fight.byId(s, hud.prey); if (o && o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && hypot(o.x - me.x, o.y - me.y) < 1300) { const q = at(o, alpha), P = G.project(q.x, q.z + (o.tall || 72) + 12, q.y); if (P.on) look.mark(P.x, P.y); } }
      let f = wolf && !lane && !p.eat && !p.drag && !p.hold ? WW.food(s) || WW.fight.fallen(s) : null; if (f && f.stash) f = null; V.food = !!f; if (f) { const P = G.project(f.x, (f.z || 0) + 40, f.y); look.X.sign('jaws', clamp(P.x, 60, W - 60), clamp(P.y, 80, H - 150 * u), look.X.n(15, 13), 'bone'); } if (p.eat && p.eat.on > 0.25 && !lane) { const P = G.project(me.x, me.z + 90, me.y), w = 84 * u, e = p.eat, n = round(e.total / WW.FN.pull); look.line(P.x, P.y, w, (e.n + (e.k < WW.FN.gives ? 0 : 1)) / n, '#ce4a2e', n); } // so much he has had of him, pull by pull
      if (p.hidden && !p.sub) { const P = G.project(me.x, me.z + p.tall + 20, me.y); text('hidden', P.x, P.y, 20 * u, GREEN); }
      const T = V.stick; if (T && T.id !== null) { g.beginPath(); g.arc(T.x, T.y, 54, 0, 7); g.lineWidth = 2; g.strokeStyle = 'rgba(244,238,221,.4)'; g.stroke(); g.beginPath(); g.arc(T.x + T.dx * 54, T.y + T.dy * 54, 20, 0, 7); g.fillStyle = 'rgba(244,238,221,.4)'; g.fill(); }
    }

    /* The town round him, for the moon to show while he hunts (hud.js): which way you look is up. Guards who are after you, the great, the wood. */
    V.town = (s) => {
      const me = V.me, p = s.player, dots = []; if (me.x > 5600) dots.push(['wood', WW.LAND ? WW.LAND.WOOD - 900 : 4500, clamp(me.y, 2500, 8000), true]);
      for (const o of s.guards) { const m = mind.get(o.id); if (m && m.k && o.hp > 0) dots.push([['', 'eye', 'search', 'hot'][m.k], o.x, o.y, m.k > 1]); } if (s.deed && !s.deed.done) dots.push(['bell', s.deed.x, s.deed.y, true]); if (s.ring) dots.push(['bird', s.ring.x, s.ring.y, true]);
      for (const o of s.bosses) if (o.mode !== 'dead' && o.mode !== 'gone') dots.push(['great', o.x, o.y, true]); return { ways: chart, w: geo.world.W, h: geo.world.H, x: me.x, y: me.y, yaw: cam.yaw, heading: p.heading, reach: MAP.reach, dots };
    };
    /* How much the screen loses to notches and bars, as the browser tells it. */
    V.insets = () => V.inset || (V.inset = insets()); function insets() { const c = getComputedStyle($('tools')), n = (v, less) => max(0, (parseFloat(v) || 0) - less); return { t: n(c.top, 12), r: n(c.right, 14), b: n(getComputedStyle($('keys')).paddingBottom, V.h <= 520 ? 10 : 18), l: n(getComputedStyle($('keys')).paddingLeft, 24) }; }
    /* Another night, or the same place by day: nothing on the screen is left over from before. */
    function fresh(swap) { mind.clear(); if (STIR) STIR.reset(); puffs = []; hits = []; blows = []; from = null; if (swap) hud.hush(); else hud.reset(); }
    Object.assign(V, { G, F, cam, resize, draw, onFx, hud, teach, fresh }); return V;
  };

  /* What stands on the map: of every house, however low, what stands on the ground, so that a way through under it stays open; one with a room in it by its outline; and whatever else is tall. */
  WW.onMap = (w) => { const l = w.parts.filter((o) => (o.base || 0) < 40 && (o.kind === 'house' || !o.low && (o.top || 0) - (o.base || 0) > 100 && max(o.hw, o.hd) > 45 && !['tree', 'wall'].includes(o.kind) && !o.room)), has = new Set(l.map((o) => (o.kind === 'house' ? o.h : -1))); return l.concat(w.houses.filter((h, i) => !has.has(i))); };
  /* The map is drawn once and only turned after that. paintMap: it can be drawn ahead (js/main.js), and the next one asked for is that one. */
  let ahead = null; WW.paintMap = (w) => { ahead = null; ahead = drawMap(w); };
  function drawMap(w) {
    if (ahead) { const a = ahead; ahead = null; return a; }
    const c = document.createElement('canvas'), S = MAP.scale; c.width = round(w.W * S); c.height = round(w.H * S); const g = c.getContext('2d'), L = WW.LAND || { WOOD: 5400, QUAY: 10860, WEST: 6200 }; g.scale(S, S);
    g.fillStyle = '#4b4a41'; g.fillRect(0, 0, w.W, w.H); g.fillStyle = '#39452f'; g.fillRect(0, 0, L.WEST, w.H); g.fillStyle = '#2b3a24'; for (const t of w.trees) { g.beginPath(); g.arc(t.x, t.y, 62, 0, 7); g.fill(); }
    g.fillStyle = '#3d5a72'; g.fillRect(0, L.QUAY, w.W, w.H - L.QUAY); if (w.POND) { g.beginPath(); g.arc(w.POND.x, w.POND.y, w.POND.r, 0, 7); g.fill(); } if (w.streamX) { g.beginPath(); for (let y = 0; y <= L.QUAY; y += 150) g.lineTo(w.streamX(y), y); g.lineWidth = 150; g.strokeStyle = '#3d5a72'; g.stroke(); } if (w.CLEAR) { g.fillStyle = '#5c6a45'; g.beginPath(); g.arc(w.CLEAR.x, w.CLEAR.y, w.CLEAR.r * 0.9, 0, 7); g.fill(); }
    g.lineCap = 'round'; g.strokeStyle = '#a99f86'; for (const e of w.streets.edges) { const a = w.streets.nodes[e.a], b = w.streets.nodes[e.b]; g.lineWidth = max(90, e.w * 0.9); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } if (w.spots.market) { g.fillStyle = '#a99f86'; g.fillRect(w.spots.market.x - 480, w.spots.market.y - 380, 960, 760); }
    const box = (o, col) => { g.save(); g.translate(o.x, o.y); g.rotate(o.a || 0); g.fillStyle = col; if (o.round) { g.beginPath(); g.arc(0, 0, o.hw, 0, 7); g.fill(); } else g.fillRect(-o.hw, -o.hd, o.hw * 2, o.hd * 2); g.restore(); };
    for (const o of WW.onMap(w)) box(o, '#1f1e1d'); for (const o of w.parts) if (o.kind === 'wall') box({ x: o.x, y: o.y, a: o.a, hw: o.hw + 10, hd: 60 }, '#121212'); return c;
  }

  /* Which of the three bars matter now. Each stays a few seconds longer than its reason, so that none of them flickers.
   * Health: badly hurt, just hurt, or somebody is after him. Breath: while it is short. Hunger: from half way on, and at a meal. taught: the lesson is about it. */
  WW.makeBars = function () {
    const left = { health: 0, breath: 0, hunger: 0 }, LAST = { health: 4, breath: 1.5, hunger: 5 }; let hp = 1;
    return (s, dt, taught) => {
      const p = s.player, k = p.hp / WW.maxHp(p), why = { health: k < 0.6 || abs(k - hp) > 0.01 || p.hurt > 0 || p.hunted > 0 || WW.starving(p) === 1 /* it sinks */ || s.bosses.some((o) => o.hp > 0 && (o.mode === 'fight' || o.mode === 'strike')), breath: p.stamina < C.stamina.max * 0.97 || p.tired || p.charge > 0.01, hunger: s.mode === 'night' && (p.hunger >= 50 || !!p.eat || !!taught) };
      hp = k; for (const n in left) left[n] = why[n] ? LAST[n] : n === 'hunger' && s.mode !== 'night' ? 0 : max(0, left[n] - dt); return { health: left.health > 0, breath: left.breath > 0, hunger: left.hunger > 0 };
    };
  };

  // ---- The still parts of the screen: bars, clock, the teaching card ----
  WW.makeHud = function (V, teach) {
    const q = (s) => document.querySelector(s), E = {}; for (const k of ['hud', 'clock', 'dawn', 'change', 'swap', 'corner', 'boss', 'talk', 'word', 'place', 'note', 'hint', 'health', 'hunger', 'stamina', 'red', 'rim', 'touch']) E[k] = $(k);
    /* What is drawn comes from hud.js: signs says what is worth showing, look draws it. The bars, the clock and the names below stay in the page as words for whoever has them read out, and are not seen. */
    const look = WW.makeLook && V.g ? WW.makeLook(V.g) : null, signs = look && WW.makeSigns(); let made = '', worn = false, hid = true; const told = (k, n, most) => !!teach.told && teach.told(k, n, most); if (look && document.fonts) Promise.all(WW.forge.FONTS.map((f) => document.fonts.load(f))).then(() => look.X.letters(), () => {});
    Object.assign(E, { moon: q('#track i'), track: q('#track'), bossN: q('#boss span'), bossF: q('#boss .fill'), bossG: q('#boss .ghost'), hpF: q('#health .fill'), hpG: q('#health .ghost'), stF: q('#stamina .fill'), stG: q('#stamina .ghost'), stS: q('#stamina .spend'), stN: q('#stamina span'), huF: q('#hunger .fill'), huN: q('#hunger span'), eat: q('#touch [data-k=use]'), drop: q('#touch [data-k=drop]'), dodge: q('#touch [data-k=dodge]'), talkN: q('#talk b'), talkL: q('#talk p'), talkK: q('#talk span') });
    // Nothing is written to the page unless it has changed
    const was = new WeakMap(), diff = (el, k, v) => { let m = was.get(el); if (!m) was.set(el, (m = {})); if (m[k] === v) return false; m[k] = v; return true; };
    const say = (el, v) => { if (diff(el, 't', v)) el.textContent = v; }, show = (el, v) => { if (diff(el, 'h', v)) el.hidden = !v; }, cls = (el, c, v) => { v = !!v; if (diff(el, 'c' + c, v)) el.classList.toggle(c, v); }, wide = (el, k) => { k = round(clamp(k, 0, 1) * 300) / 300; if (diff(el, 'w', k)) el.style.transform = `scaleX(${k})`; }, css = (el, p, v) => { if (diff(el, p, v)) { if (p[0] === '-') el.style.setProperty(p, v); else el.style[p] = v; } };
    const el = (n, t) => Object.assign(document.createElement(n), { textContent: t || '' }), clock = (t) => { t = max(0, Math.ceil(t)); return ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'); };
    /* A line with keys in it: ['jump', ' and hold'] and so on. Words in LABELS become plates. */
    function line(box, parts) { box.replaceChildren(...parts.flatMap((p) => (p.key !== undefined ? (p.key ? [el('kbd', p.key)] : []) : [p]))); }
    const ghost = { hp: 1, st: 1, boss: 1 }, fade = (k, v, dt) => (ghost[k] = v >= ghost[k] ? v : max(v, ghost[k] - dt * 0.55));
    let note = null, place = { now: '', next: '', t: 0, seen: {}, left: 0 }, rim = 0, empty = 0, bars = WW.makeBars();
    const NOTE = { gotaway: 'You lost them.', alarm: 'The alarm bell. More of them are coming.', quiet: 'The town is quiet again.', found: 'They found a body. The whole watch is looking.', perfect: 'Now! He is wide open.', broken: 'You broke his block.', dropkill: 'From above.', trap: 'A trap. Press anything, quickly.', net: 'A net. Press anything, quickly.' };
    function hear(f, s) { if (signs) signs.hear(f, s); if (f.k === 'gift' && look) look.gift({ name: f.name, line: f.line, kind: f.key }); if (f.k === 'spent') empty = 0.35; if (f.text) note = { text: f.text, t: 4, unseen: !!look && f.k === 'hungry' /* the stomach says that itself */ }; else if (NOTE[f.k] && !(f.k === 'gotaway' && s.over) && (WW.signs || (f.k !== 'perfect' && f.k !== 'broken'))) note = { text: NOTE[f.k], t: 3 }; }
    const tell = (t, secs) => { note = { text: t, t: secs || 3 }; };
    const hush = () => { note = null; };
    function reset() { note = null; place = { now: '', next: '', t: 0, seen: {}, left: 0 }; rim = 0; ghost.hp = ghost.st = ghost.boss = 1; bars = WW.makeBars(); if (signs) signs.reset(); if (look) look.gift(null); teach.reset(); }

    const verb = (q) => { const w = q.text.replace(/^E (to )?/, '').split(' ')[0]; return w[0].toUpperCase() + w.slice(1); }; // the button has room for one word
    const thump = (u) => max(min(1, u / 0.06) * Math.exp(-6 * u), u > 0.26 ? 0.7 * min(1, (u - 0.26) / 0.06) * Math.exp(-6 * (u - 0.26)) : 0) * 1.35; // one beat of a heart, u from 0 to 1: the two sounds of it (night.js, audio.js)
    function update(s, dt, quiet) {
      if (look) forge(s, quiet); show(E.hud, !quiet); show(E.corner, !quiet); const p = s.player, dark = s.mode === 'night', starves = dark && !s.lane && !s.over ? WW.starving(p) : 0;
      const hurt = quiet ? 0 : max(min(0.95, p.hurt * 2), p.hp < WW.maxHp(p) * 0.3 ? 0.35 + (WW.still ? 0 : 0.12 * sin(s.time * 5)) : 0); css(E.red, 'opacity', hurt < 0.02 ? '0' : hurt.toFixed(2));
      rim += ((starves ? 0.5 + 0.5 * starves : 0) - rim) * (1 - Math.exp(-(starves ? 1.2 : 4) * dt)); const dim = quiet ? 0 : rim * (WW.still ? 0.75 : 0.3 + 0.7 * thump(WW.beat(p))) * (s.sense ? 1 - 0.5 * s.sense.k : 1); css(E.rim, 'opacity', dim < 0.01 ? '0' : dim.toFixed(2)); css(E.rim, 'transform', 'scale(' + (1.4 - 0.4 * dim).toFixed(3) + ')'); if (quiet) return; // starving, the dark closes in from the rim of the picture with every beat of his heart and draws back between two, and less so in the hunt, where he has to see what is out there
      const K = KEY[V.device], touch = V.device === 'touch', L = s.night.length, left = L - s.night.t;
      // Man or wolf, day or night
      const lane = !!s.lane, tale = !!s.story, bare = lane || tale, idle = tale && p.form !== 'wolf'; for (const e of [E.clock, E.swap]) show(e, !bare); show(E.change, !lane && (!tale || !!WW.story.parts[s.story.part].wolf)); cls(document.body, 'idle', idle); /* idle: Tom in the story. He has nothing to fight with, and no bar counts anything */ say(E.dawn, dark ? 'Dawn in ' + clock(left) : 'Day'); cls(E.dawn, 'soon', dark && left < C.night.warn); show(E.track, dark); if (dark) css(E.moon, 'left', (clamp(s.night.t / L, 0, 1) * 100).toFixed(1) + '%');
      const form = (p.state === 'change' ? p.to : p.form) === 'wolf', round1 = (e, k) => { if (look && touch) css(e, 'backgroundImage', 'url(' + WW.forge.icon(k, 'bone', 12) + ')'); }; if (diff(E.change, 'x', form + V.device)) { say(E.change, form ? 'Become a man' : 'Become the wolf'); round1(E.change, form ? 'man' : 'wolf'); } if (diff(E.swap, 'x', dark + V.device)) { say(E.swap, dark ? 'Make it day' : 'Make it night'); round1(E.swap, dark ? 'sun' : 'moon'); } // two small signs for a finger. At the PC they are on the pause page
      // Bottom left. The striped part of the breath is what the held jump is using
      const need = idle ? {} : bars(s, dt, teach.now === 'hunger'); cls(E.health, 'off', !need.health); cls(E.stamina, 'off', !need.breath); cls(E.hunger, 'off', !need.hunger);
      const hp = p.hp / WW.maxHp(p), st = p.stamina / C.stamina.max, using = p.charge > 0.01 ? (p.charge * C.stamina.leap) / C.stamina.max : 0; wide(E.hpF, hp); wide(E.hpG, fade('hp', hp, dt)); wide(E.stF, st); wide(E.stG, fade('st', st + using, dt)); css(E.stS, 'left', (st * 100).toFixed(1) + '%'); css(E.stS, 'width', (using * 100).toFixed(1) + '%'); say(E.stN, using ? 'Leap' : 'Breath'); cls(E.stamina, 'out', p.tired); empty = max(0, empty - dt); cls(E.stamina, 'no', empty > 0); // a dodge he had no strength for
      // while he is winded the words under the bar say why he is slow, and the mark on it where that ends
      if (dark) { wide(E.huF, WW.hunger(p)); cls(E.hunger, 'full', starves); say(E.huN, starves ? 'Starving' : 'Hunger'); cls(E.hunger, 'look', teach.now === 'hunger'); }
      // Top middle
      const b = s.bosses.find((o) => o.hp > 0 && (o.mode === 'fight' || o.mode === 'strike')); show(E.boss, !!b); if (b) { say(E.bossN, b.name); const k = max(0, b.hp) / b.max; if (diff(E.boss, 'id', b.id)) ghost.boss = k; wide(E.bossF, k); wide(E.bossG, fade('boss', k, dt)); }
      if (note && (note.t -= dt) <= 0) note = null; if (note) say(E.note, note.text); cls(E.note, 'on', !!note && !note.unseen); const busy = !!b || tale || !!s.talk || !!p.hold; where(s, dt, busy);
      // What somebody says to him. While he listens the card is away
      const talk = s.talk, more = !!talk && talk.i < talk.lines.length - 1; show(E.talk, !!talk); if (talk) { say(E.talkN, talk.name); say(E.talkL, talk.lines[talk.i]); if (diff(E.talkK, 'x', more + V.device)) line(E.talkK, more && !touch ? [{ key: told('on', 0) ? '' : K.use }, 'Go on'] : []); if (more && diff(E.talk, 'i', talk.id + ':' + talk.i) && talk.i) told('on', 1); }
      const word = lane ? s.lane.word : s.voice && s.voice.word; show(E.word, !!word); if (word) say(E.word, word.text); // the voice has no name
      // The card
      const c = talk || (word && !lane && !p.hold && !p.jaws && !['dodge', 'hunger', 'wood'].includes(teach.now)) ? null : fit(teach.card(s), s, dt); /* these three run out by themselves, and whoever he holds is soon gone */ cls(E.hint, 'on', !!c); if (c && diff(E.hint, 'x', c.id + V.device + c.good)) { cls(E.hint, 'good', c.good); line(E.hint, c.parts.map((v) => (v.do ? { key: K[v.do] } : v))); E.hint.append((E.meter = el('i'))); } if (c && E.meter) wide(E.meter, c.good ? 1 : c.k || 0);
      if (touch) { const tip = !talk && s.tip && s.tip.key === 'E' && (bare || s.tip.act === 'talk') ? s.tip : null, ask = more || !!tip; say(E.eat, more ? 'Go on' : tip ? verb(tip) : talk || (bare && p.form !== 'wolf') ? 'Talk' : 'Eat'); cls(E.eat, 'dim', !V.food && !p.drag && !p.hold && !ask && (lane || idle || p.eat || (WW.fight.food(s) || { stash: 1 }).stash)); cls(E.eat, 'call', V.food || ask && (more || !tale || teach.due(s))); say(E.drop, p.hold || p.state === 'climb' || p.state === 'hang' ? 'Let go' : p.wet && WW.dive && (p.sub || WW.dive.deep(p)) ? 'Dive' : 'Creep'); cls(E.dodge, 'call', !!WW.signs && V.threat); }
      if (!look) return; const now = signs.step(s, dt, need, { K, thumb: touch, inset: V.insets(), bare, map: V.map ? () => V.town(s) : null, place: place.left > 0 && !busy && !(touch && c) ? { name: nameOf(place.now), sub: '', a: min(1, (3.2 - place.left) / 0.5, place.left / 0.8) } : null }); this.foe = now.foe; this.prey = now.mark; cls(E.hud, 'over', !!now.end); look.still(now, dt); clear(now, touch);
    }
    /* The card keeps clear of the bars: it stands over the bar of a great one, and on a phone under whatever hangs down into the middle. */
    function clear(st, touch) {
      const l = look.X.log, name = st.boss && l.find((q) => q.s === st.boss.name), low = !!name && name.y > V.h / 2, by = low ? V.h - name.y + 6 : touch && V.w > V.h ? max(0, ...l.filter((q) => q.y < 64 && q.s !== 'foe' && q.x < V.w / 2 + 138 && q.x + q.w > V.w / 2 - 118).map((q) => q.y + q.h + 4)) : 0;
      if (diff(E.hint, 'up', (low ? 'b' : 't') + (by | 0))) { E.hint.style.bottom = low ? (by | 0) + 'px' : ''; $('top').style.top = by && !low ? (by | 0) + 'px' : ''; }
    }
    /* A line about what helps right now is for somebody new to it: each is read for some seconds in all, and is then gone for good (teach.told). What he can do with somebody in his jaws, and whom he can drag down, hud.js shows. In the lane and in the story other rules hold (teach.card). */
    function fit(c, s, dt) {
      const t = s.tip; if (!c || !look || s.lane || s.story || c.id.slice(0, 3) !== 'tip' || !t) return c; if (t.act === 'bell' || t.act === 'use' && /grab/.test(t.text) || s.player.hold && !s.player.hold.bit) return null;
      if (t.key === 'any') return c; const old = told('~' + (t.act === 'talk' ? 'talk' : t.text), dt, 6); return !old ? c : t.act === 'talk' ? { id: c.id + ' old', parts: [t.text], good: false } : null;
    }
    /* What the look will need is made a piece at a time, all of it while a page is open and one in a picture while he plays. */
    function forge(s, quiet) {
      const touch = V.device === 'touch', has = (s.instincts && s.instincts.has) || [], K = KEY[V.device], key = [look.X.W, look.X.H, look.X.S, V.device, WW.maxHp(s.player), has, s.bosses.map((o) => o.name)].join(); if (quiet) hid = true; else if (hid) { hid = false; signs.wake(); }
      if (key !== made && look.X.W > 1) { made = key; look.ahead({ max: WW.maxHp(s.player), step: s.player.might || 0, thumb: touch, inset: V.insets(), bosses: s.bosses.map((o) => o.name), signs: ['man', 'jaws', ...has], choices: signs.lists(K), use: K.use }); }
      const t = performance.now(); do look.warm(); while (quiet && look.waits && performance.now() - t < 7); if (!worn && !look.waits) { worn = true; for (const [e, c] of [[E.red, [150, 18, 10]], [E.rim, [8, 1, 1]]]) e.style.background = 'url(' + look.rim(c) + ') center / 100% 100%'; const root = document.documentElement.style; root.setProperty('--rule', `url(${WW.forge.line(640, 9)})`); root.setProperty('--slash', `url(${WW.forge.line(60, 18, 1)})`); }
    }
    /* Names a district once you are properly in it, and not again for a while. */
    function where(s, dt, busy) {
      const o = place, p = s.player; o.t += dt; if (!busy) o.left -= dt; else if (o.left > 0) o.left = 3.2; /* it waits until they have finished talking, and then comes whole */ cls(E.place, 'on', o.left > 0 && !busy); if (o.t < 0.5) return; o.t = 0; const n = geo.placeName(p.x, p.y);
      if (n !== o.now && n === o.next && !p.hunted) { o.now = n; if (!(s.time - o.seen[n] < 45)) { o.seen[n] = s.time; o.left = 3.2; say(E.place, nameOf(n)); } } o.next = n;
    }
    return { hush, update, hear, reset, clock, tell, look, foe: 0, prey: 0, fit() { if (look) look.size(V.w, V.h, V.dpr); }, gift(o) { if (look) look.gift(o); } }; // gift: somebody gives him a thing that carries a scent (lead.js)
  };

  // ---- Teaching: one thing at a time, when it is of use, until it has been done once ----
  WW.makeTeach = function (V) {
    const STORE = 'werwolf-learnt'; let known = {}; try { known = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { /* not allowed here: remembered while the page is open */ }
    const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(known)); } catch (e) { /* as above */ } };
    const D = (k) => ({ do: k }), T = {
      walk: { parts: () => [D('move'), 'to walk. ', D('look'), 'to look round.'] },
      run: { parts: (p) => ['Walk and hold ', D('run'), p.form === 'wolf' ? 'to sprint. It takes breath.' : 'to run.'], touch: ['Tap ', D('run'), ' and it stays on until you tap it again.'] },
      jump: { parts: () => ['Tap ', D('jump'), 'for a short hop.'] },
      leap: { parts: () => ['Now hold ', D('jump'), 'and then let go: a high leap. It takes breath.'] },
      climb: { parts: () => ['Run straight at a house and keep going. ', 'You climb it from hold to hold, and pull yourself over the edge.'] },
      hunt: { parts: () => (near.close ? ['Hold ', D('drop'), 'and creep up on him. If he sees you, he screams.'] : ['You are hungry. Somebody is walking at the gold mark. Go there.']) },
      claw: { parts: () => [D('attack'), 'to claw, and again, and again.'] },
      eat: { parts: () => (near.reach ? ['Tap ', D('use'), 'to eat. Every pull feeds you. Move, and you stop.'] : ['Go to the body and eat.']) },
      wood: { parts: () => ['The wood: no guards here. Prey makes you stronger, people never do.'] },
      bird: { parts: () => ['Look at a bird. When its mark turns gold, ', D('jump'), 'to leap at it.'], touch: ['Look at a bird. When its mark turns gold: ', D('jump')] },
      hunger: { parts: () => ['That fed you. Starving, you strike harder, but no wound closes.'] },
      dash: { parts: () => ['Tap ', D('dodge'), 'to dash, the way you run or the way you look.'], touch: [D('dodge'), 'throws you aside, the way you run or the way you look.'] },
      dodge: { parts: () => V.great ? ['Leave the marked ground before it fills. ', D('dodge'), 'to dash.'] : ['He draws back, then he strikes. ', D('dodge'), 'to dash past it.'], touch: ['He draws back: ', D('dodge')] },
      slow: { parts: () => ['Slow motion, only for this lesson. He draws back: ', D('dodge'), 'to dash past it.'], touch: ['Slow motion, only for this lesson: ', D('dodge')] },
      lose: { parts: () => ['They are after you. Get out of sight: round corners, over roofs.'] },
      bite: { parts: () => ['He blocks your claws. ', D('heavy'), 'to bite: it goes through his guard, and you hold him in your jaws.'] },
      change: { parts: (p) => (p.form === 'wolf' ? ['The watch hunts a wolf. Out of sight, ', D('change'), 'to become a man.'] : [D('change'), 'to become the wolf.']), touch: ['The sign under Pause: change your shape whenever you like.'] },
    }, WOLF = ['walk', 'run', 'jump', 'leap', 'climb'], ROAD = ['walk', 'run', 'dash', 'jump', 'leap', 'climb'], MAN = ['walk', 'run', 'change']; // ROAD: without signs in a fight (WW.signs) the dash is taught like the other keys, on a quiet stretch, and nobody says anything while a blow is on its way
    let prey = null, now = '', since = 0, good = 0, gap = 0.6, k = 0, late = {}, go = {}, scan = 0, near = {}, blockT = 0, blow = 0, slow = false, fed = 0, hits = 0, ringT = 0;
    const aims = () => !known.eat && !near.great && near.food > 400 && ['', 'hunt', 'run', 'claw'].includes(now); // until the first meal somebody is always marked
    const reset = () => { prey = null; hits = 0; now = ''; good = 0; gap = 0.6; since = 0; late = {}; go = { x: null }; near = {}; k = 0; blockT = blow = 0; V.rate = 1; slow = false; tale = begins(); };
    const done = (id) => { if (known[id]) return; known[id] = 1; keep(); if (now === id) { good = 1.1; k = 1; } };
    const DT = WW.DT;

    /* Called after every step of the rules, with what just happened. */
    function step(s, fx) {
      if (s.lane) { now = ''; return; } // Perkin's lane teaches nothing
      if (s.story) { told(s); return; }
      const p = s.player, wolf = p.form === 'wolf'; if (s.over) { V.rate = 1; V.threat = slow = false; return; } since += DT; blockT -= DT; blow -= DT; good -= DT; gap -= DT;
      if (go.x === null || go.x === undefined) { go.x = p.x; go.y = p.y; go.d = go.r = go.c = 0; } const d = hypot(p.x - go.x, p.y - go.y); go.x = p.x; go.y = p.y; if (d < 30) go.d += d; if (p.ground && (wolf ? p.sprint > 0.5 : p.speed > C.man.walk * 1.3)) go.r += DT; if (p.state === 'climb' || p.state === 'hang' || (p.leap && p.leap.n)) go.c += max(0, p.z - (go.z || 0)); go.z = p.z;
      for (const f of fx) {
        if (f.k === 'jump' && wolf) { if (f.high > 0.55) { done('leap'); done('jump'); } else if (f.high < 0.3) done('jump'); } else if (f.k === 'hit') { if (f.heavy) done('bite'); if (++hits > 4) done('claw'); } else if (f.k === 'kill') done('claw'); else if (f.k === 'clang') blockT = 7; else if (f.k === 'gotaway') done('lose'); else if (f.k === 'changed') done('change'); else if (f.k === 'snatch') done('bird'); else if (f.k === 'tug' && (++fed > 1 || (WW.fight.byId(s, f.id) || {}).done)) done('eat'); else if (f.k === 'windup' && hypot(f.x - p.x, f.y - p.y) < 260) blow = 1; else if (f.k === 'dodge' || f.k === 'miss') { if (f.k === 'dodge') done('dash'); if (blow > 0 || near.guard < 330) done('dodge'); }
      }
      if (known.claw) known.hunt = 1; if (now === 'hunger' && since > 6) done('hunger'); if (now === 'wood' && since > 6) done('wood'); ringT = s.ring && s.ring.why !== 'high' ? 3 : ringT - DT;
      if (!p.eat) fed = 0; if (go.d > 260) done('walk'); if (go.r > 1.1) done('run'); if (go.c > 90) done('climb');
      if ((scan -= DT) <= 0) { scan = 0.12; look(s, p); }
      if (now && good <= 0 && known[now]) { now = ''; gap = 0.7; }
      const want = good > 0 ? now : pick(s, p, wolf); if (want !== now && gap <= 0) { if (now && !known[now] && T[now] && !want) since = 0; now = want; since = 0; k = 0; }
      if (now && good <= 0 && since > 40 && [...ROAD, 'change', 'hunt', 'bird'].includes(now)) { late[now] = true; now = ''; gap = 2; } // not now, then: something else first
      if (good <= 0) k = { walk: go.d / 260, run: go.r / 1.1, leap: p.charge / 0.55, climb: go.c / 90, eat: fed / 2, hunger: since / 6, wood: since / 6 }[now] || 0;
      // The first two times a guard draws back, time runs slowly while you find the key: twice for good, also after a reload, and never in a real fight, with a boss or with more than two guards near
      const g = !!WW.signs && !!near.calm && V.threat && wolf && !known.dodge && (slow || (known.slowed || 0) < 2); if (g && !slow) { known.slowed = (known.slowed || 0) + 1; keep(); if (now !== 'dodge') { good = k = 0; since = 0; } } slow = g; V.rate = g ? SLOW : 1; if (g) now = 'dodge';
    }
    /* In the story nothing is taught, and nobody is told where to go. What he can press is shown to somebody who has not known it for a while: he has never walked, E has had something to do beside him for some seconds,
     * or for a long time nothing new has happened (hints in the part, story.js). open: for how long E has had this to do; stuck: since something new happened. */
    const WAIT = { walk: 6, use: 3, again: 8, stuck: 60, shows: 9 }, begins = () => ({ way: 0, still: 0, open: {}, used: 0, held: true, tip: '', stuck: 0, at: '' });
    let tale = begins();
    function told(s) {
      const p = s.player, T = s.story, q = s.tip, at = T.step + Object.keys(T.seen).length; now = ''; prey = null; V.rate = 1; V.threat = slow = false; if (!s.talk) { tale.still += DT; tale.stuck += DT; } if (at !== tale.at || s.talk) { tale.at = at; tale.stuck = 0; }
      const d = go.x === null || go.x === undefined ? 0 : hypot(p.x - go.x, p.y - go.y); go.x = p.x; go.y = p.y; if (d < 30) tale.way += d;
      if (s.prev.use && !tale.held && tale.tip) { tale.used++; tale.open[tale.tip] = 0; } tale.held = s.prev.use; tale.tip = q && q.key === 'E' ? q.text : ''; if (tale.tip) tale.open[tale.tip] = (tale.open[tale.tip] || 0) + DT;
    }
    const due = (s) => !!s.tip && (tale.open[s.tip.text] || 0) > (tale.used > 1 ? WAIT.again : WAIT.use);
    /* Who and what is near, a few times a second. */
    function look(s, p) {
      near.guard = near.prey = near.food = 1e9; near.body = null; near.great = s.bosses.some((o) => o.hp > 0 && (o.mode === 'fight' || o.mode === 'strike')); near.calm = s.guards.filter((o) => o.hp > 0 && hypot(o.x - p.x, o.y - p.y) < 600).length < 3 && !near.great; near.reach = !!(s.player.eat || WW.food(s)); const lies = (o, d) => { if (d < near.food && !o.stash && !o.done) { near.food = d; near.body = o; } }; V.threat = false; let pd = 2400; const was = prey; prey = null; for (const o of s.guards) { const d = hypot(o.x - p.x, o.y - p.y); if (d > 700) continue; if (o.hp > 0) { if ((o.mode === 'chase' || o.mode === 'attack') && abs((o.z || 0) - p.z) < 90 /* not from the street, while he is on a roof */) near.guard = min(near.guard, d); near.prey = min(near.prey, d); if (o.mode === 'attack' && o.wind > 0 && d < 240) V.threat = true; } else if (o.mode === 'dead') lies(o, d); }
      for (const l of [s.people, s.animals]) for (const o of l) { const dx = o.x - p.x, dy = o.y - p.y; if (dx > 600 || dx < -600 || dy > 600 || dy < -600 || o.mode === 'gone' || o.mode === 'in') continue; const d = hypot(dx, dy); if (o.hp <= 0) { if (o.mode === 'dead') lies(o, d); } else if (l === s.people) near.prey = min(near.prey, d); }
      if (aims()) for (const o of s.people) { if (!(o.hp > 0) || o.mode === 'in' || o.mode === 'gone' || (o.z || 0) - p.z > 80) continue; const d = hypot(o.x - p.x, o.y - p.y) - (was && was.id === o.id ? 220 : 0); if (d < pd - 500 || (d < pd && geo.sees(p.x, p.y, p.z + 60, o.x, o.y, (o.z || 0) + 50))) { pd = d; prey = o; } } near.close = !!prey && hypot(prey.x - p.x, prey.y - p.y) < (near.close ? 1300 : 1000); // the same one, unless another is much nearer; rather one in plain view
      V.great = false; for (const o of s.bosses) if (o.mode === 'strike' && o.wind > 0 && o.tell && WW.within(o.tell, p.x, p.y, 40)) V.threat = V.great = true;
    }
    function pick(s, p, wolf) {
      const no = (id) => !known[id]; if (!wolf) { const l = MAN.filter((id) => no(id) && !late[id]); return l[0] || ''; }
      if (near.great) return WW.signs && no('dodge') ? 'dodge' : ''; // one of the great is at him: nothing else counts now
      if (no('walk') && !V.threat && !late.walk) return 'walk'; if (!WW.signs && V.threat) return ''; if (WW.signs && no('dodge') && (V.threat || near.guard < (now === 'dodge' ? 300 : 240))) return 'dodge'; if (no('run') && p.hunted && !late.run) return 'run'; if (no('bite') && blockT > 0) return 'bite'; if (no('lose') && p.hunted) return 'lose'; if (no('bird') && ringT > 0 && !late.bird && !p.hunted && !(s.sense && s.sense.on) /* not in the middle of a chase */) return 'bird'; if (no('wood') && p.x < (WW.LAND ? WW.LAND.WOOD : 5400) - 150 && !p.hunted && s.mode === 'night') return 'wood';
      if (no('eat') && near.food < (now === 'eat' ? 520 : 320) && s.mode === 'night') return 'eat'; if (no('hunger') && !no('eat') && !p.eat && s.tally && Object.keys(s.tally.meals).length && !p.hunted) return 'hunger';
      if (no('claw') && near.prey < (now === 'claw' ? 600 : 330) && (['', 'claw', 'hunt', 'run'].includes(now) || since > 6)) return 'claw'; const food = s.mode === 'night' && s.people.some((o) => o.hp > 0 && o.mode !== 'in' && o.mode !== 'gone' && abs(o.x - p.x) < 2000 && abs(o.y - p.y) < 2000); if (no('claw') && !late.hunt && food && !p.hunted) return 'hunt'; if (no('run') && !late.run) return 'run'; if (no('change') && !no('lose') && p.seen > 5 && !p.hunted) return 'change';
      if (no('eat') && food && s.night.t < 100) return ''; // first a meal, then the jumping
      const l = (WW.signs ? WOLF : ROAD).filter((id) => no(id) && !(id === 'dash' && (known.dodge || p.hunted || near.guard < 700))); return l.find((id) => !late[id]) || (l.length ? ((late = {}), '') : no('claw') ? 'claw' : '');
    }
    /* The rules say what would help now (s.tip). What has been learnt, or is already written over somebody, is not said again. */
    function hint(s) { const q = s.tip; if (!q || !q.text || (q.act === 'dodge' && (V.threat || known.dodge)) || (q.act === 'use' && V.food) || (!WW.signs && ['dodge', 'wave', 'ring', 'open', 'trick'].includes(q.act)) || (q.key === 'Click' && /claw/.test(q.text) && known.claw)) return null; return q; }
    const short = (q) => { const t = q.act === 'story' ? q.text : q.text.replace(new RegExp('^(' + q.key + '|Hold [^:]*):? (to )?', 'i'), ''); if (V.device === 'touch' && q.key === 'E' && /^eat\b/.test(t)) return t.slice(4); /* the button says it */ return V.device === 'key' ? t.replace(/^throw, /, 'to throw, ') : t.replace(/, C to let go$/, '').replace(/, E to /, ', or ' ).replace(/^throw, or eat$/, 'to throw, or eat him'); };
    /* What the card says now. Another part of the game may ask for a line of its own through s.tip. With somebody in his jaws no lesson is as urgent as what to do with him, except a blow that is on its way. */
    function card(s) {
      const p = s.player, lane = !!s.lane, tip = lane || s.story && due(s) ? s.tip : s.story ? null : hint(s), press = !lane && !(tip && tip.act === 'dive' && now !== 'dodge') && (slow || !(p.hold || p.drag || p.jaws)) && ['dodge', 'eat', 'bite', 'lose', 'claw', 'hunger', 'hunt', 'wood', 'bird'].includes(now); if (tip && !press && (lane || good <= 0)) { const h = /^Hold ./.test(tip.key || ''), a = BACK[h ? tip.key.slice(5) : tip.key]; return { id: 'tip' + tip.key + tip.text, parts: V.device === 'touch' && (tip.act === 'talk' || (lane || s.story) && tip.key === 'E') ? [lane ? short(tip) : tip.text] /* the button says it */ : V.device === 'touch' && tip.key === 'Hold C' && tip.act === 'dive' ? ['Hold Dive to go under water.'] : a ? (h ? ['Hold ', D(a), 'to ' + short(tip)] : [D(a), short(tip)]) : tip.key && String(tip.key).length < 12 && /^[A-Z]/.test(tip.key) ? [{ key: tip.key }, short(tip)] : [tip.text], good: false }; }
      if (lane || p.sub) return null; if (s.story) { const P = WW.story.parts[s.story.part], h = P.hints[s.story.step]; return tale.way < 120 && tale.still > WAIT.walk && s.story.step === (P.steps[0] || '') ? { id: 'walk', parts: T.walk.parts(p), good: false } : h && tale.stuck > WAIT.stuck && tale.stuck % WAIT.stuck < WAIT.shows ? { id: 'hint' + h, parts: [h], good: false } : null; }
      if (!now || !T[now]) return hello > 0 && (hello -= 1 / 60) > 0 ? { id: 'hello', parts: V.device === 'touch' ? ['Everything you can press is under Pause.'] : ['Everything you can press is on the pause page.'], good: false } : hello < 0 && !known.hello ? (known.hello = 1, keep(), null) : null; const t = T[slow && good <= 0 ? 'slow' : now]; return { id: now + slow + p.form + ((now === 'eat' && !near.reach) || (now === 'hunt' && !near.close) ? ' far' : ''), parts: (V.device === 'touch' && t.touch) || t.parts(p), good: good > 0, k };
    }
    let hello = known.walk && !known.hello ? 6 : 0; reset();
    return { step, card, due, reset, get now() { return now; }, get prey() { return now === 'eat' ? (near.reach ? null : near.body) : aims() ? prey : null; }, get known() { return known; }, again() { known = {}; keep(); reset(); },
      /* How much of a thing he has been told, in seconds or times: n more of it, and whether that is enough. It is kept like a lesson. */
      told(k, n, most = 3) { const v = known[k] || 0; if (n && v < most) { known[k] = v + n; if (known[k] >= most) keep(); } return (known[k] || 0) >= most; } };
  };
})(window);
