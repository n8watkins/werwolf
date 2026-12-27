/* The rules. Fixed 60 Hz, no drawing, no sound, no DOM. State is plain data so
 * a retry can restore it from a snapshot. */
(function (root) {
  const WW = (root.WW = root.WW || {});
  const C = WW.CONFIG, map = WW.map, geo = WW.geo, town = WW.town;
  const DT = 1 / 60, RAD = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const S = map.spots;

  function rand(s) { // mulberry32, seeded so tests repeat
    s.rng = (s.rng + 0x6d2b79f5) | 0;
    let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---- Where people go ---------------------------------------------------
  const ROUTES = {
    day: {
      baker: [S.bakehouse, [2080, 640], [1980, 760]],
      beggar: [S.church, [2400, 780], [1990, 730], [2400, 780]],
      smith: [S.smithy, [1700, 800], S.tavern, [1700, 800]],
      widow: [S.widow, [1760, 760], [2080, 540], [2560, 1160]],
      wife: [S.home],
    },
    night: {
      baker: [S.bakehouse, [1628, 452], [2080, 720], [1588, 900]],
      beggar: [S.church, [2230, 760], [1918, 1108], [2560, 900]],
      smith: [S.tavern, [2250, 780], [1303, 780], [1628, 452]],
      widow: [[2570, 1190], [2228, 1100], [1588, 800], S.widow],
      wife: [S.home],
    },
    // From the first dawn bell. Some have business outside the gate, so waking near home is not simply safe.
    morning: {
      baker: [S.bakehouse, [2080, 640], [1980, 760]],
      beggar: [[1130, 800], [560, 860], [300, 1040], [560, 860]],
      smith: [[1130, 760], [765, 700], [540, 700]],
      widow: [[1130, 820], [420, 560], [300, 420], [420, 560]],
      wife: [S.home],
    },
    // The wife is only ever seen walking home, so she sets out from a door each time.
    wifeFrom: { day: [[1768, 702], S.tavern], night: [[1768, 702], [2405, 702], S.church], morning: [S.penStart] },
  };
  const HOMES = { baker: S.bakehouse, beggar: S.church, smith: S.smithy, widow: S.widow, wife: S.home };
  const START = { baker: [1500, 780], beggar: [2400, 780], smith: S.smithy, widow: S.widow, wife: [1500, 830] };
  const PATROL = {
    day: [[1900, 800], [1130, 780], [1900, 800], [2480, 800]],
    night: [[2080, 780], [1130, 780], [770, 760], [1130, 780], [2080, 780], [2450, 790]],
    dawn: [[1075, 780], [1005, 780]],
    morning: [[1130, 790], [1900, 790]],
    pen: [[690, 720], [860, 720]],
  };

  const makeWatch = (id, at) => ({ id, kind: 'watch', x: at[0], y: at[1], px: at[0], py: at[1], r: C.watchman.r,
    dir: 0, mode: 'patrol', t: 0, ri: 0, path: null, goal: null, spot: 0, cd: 0, last: null, lines: 0, bubble: null, beat: 'day' });

  function newGame(seed) {
    const s = {
      phase: 'day', t: 0, time: 0, rng: seed || 1, attempts: 1,
      player: { x: S.penStart[0], y: S.penStart[1], px: S.penStart[0], py: S.penStart[1], vx: 0, vy: 0, heading: Math.PI / 2,
        form: 'man', change: 0, resistLeft: C.time.resist, resisting: false, r: C.man.r,
        hp: C.health.max[0], size: 1, points: 0, hunger: C.hunger.start, clothes: 'whole',
        lunge: null, lungeCd: 0, lungeBuf: 0, useBuf: 0, feed: null, frenzy: null, boost: 0, hurt: 0,
        stretch: 1, stretchV: 0, lean: 0, turnV: 0, gait: 0, slide: 0, wedged: false, sniff: false, look: 0 },
      villagers: [], watchmen: [makeWatch('watch0', [1300, 790])], cows: [],
      broken: {}, trails: {}, trailT: 0, rings: [], stains: [], noises: [], events: [], nextEvent: 1,
      bread: false, stirring: false, twitched: false, glimpse: 0, outfit: null, wakePos: null, night: null,
      caption: null, facts: null, page: null, eve: null, ending: null, checkpoint: null, bellT: 0, beatT: 0, fx: [],
    };
    for (const id of ['baker', 'beggar', 'smith', 'widow', 'wife']) {
      const at = START[id];
      s.villagers.push({ id, kind: 'villager', x: at[0], y: at[1], px: at[0], py: at[1], r: C.villager.r, dir: Math.PI, home: HOMES[id],
        alive: true, mode: 'route', t: 0, ri: 0, path: null, goal: null, tell: rand(s) * 3, ringT: rand(s) * 3, beatT: rand(s),
        spot: 0, sawWolf: false, sawKill: false, sawMan: false, sawChange: false, lines: 0, bubble: null, vx: 0, vy: 0, coughs: 0, moving: false });
      s.trails[id] = [];
    }
    for (let i = 0; i < C.cow.count; i++) {
      const x = 690 + i * 70, y = 520 + (i % 2) * 60;
      s.cows.push({ id: 'cow' + i, kind: 'cow', x, y, px: x, py: y, r: C.cow.r, dir: i, alive: true, mode: 'graze', t: i, vx: 0, vy: 0, beatT: i * 0.4 });
    }
    caption(s, 'Market day.', 3);
    return s;
  }

  function caption(s, text, secs) { s.caption = { text, t: secs || 4 }; }
  function record(s, type, data) {
    const e = Object.assign({ id: s.nextEvent++, type, phase: s.phase, t: +s.t.toFixed(2) }, data);
    s.events.push(e);
    return e;
  }
  const sizeIx = (p) => p.size - 1;
  const by = (a, b) => (k) => lerp(a, b, k);
  const hungerK = (p) => clamp(p.hunger / C.hunger.max, 0, 1);
  const hearing = (p) => by(...C.senses.hearing)(hungerK(p));

  // ---- Moving people about -----------------------------------------------
  function face(n, a, rate) { n.dir = wrap(n.dir + clamp(wrap(a - n.dir), -rate * DT, rate * DT)); }
  /* Walk toward a point. Returns true on arrival. */
  function walk(s, n, to, speed) {
    if (!n.goal || n.goal[0] !== to[0] || n.goal[1] !== to[1] || !n.path) {
      n.goal = [to[0], to[1]];
      n.path = geo.findPath(n.x, n.y, to[0], to[1], 9, s.broken) || [[to[0], to[1]]];
    }
    let left = speed * DT;
    while (left > 0 && n.path.length) {
      const [tx, ty] = n.path[0], d = Math.hypot(tx - n.x, ty - n.y);
      if (d < 1) { n.path.shift(); continue; }
      const m = Math.min(left, d);
      n.x += ((tx - n.x) / d) * m; n.y += ((ty - n.y) / d) * m; left -= m;
      face(n, Math.atan2(ty - n.y, tx - n.x), 7);
      n.moving = speed > 1;
      if (m === d) n.path.shift();
    }
    if (!n.path.length) { n.path = null; return true; }
    return false;
  }
  function shove(s, n) { // slide after being knocked over
    if (Math.abs(n.vx) + Math.abs(n.vy) < 2) { n.vx = n.vy = 0; return; }
    const q = geo.resolve(geo.solids(s.broken), n.x + n.vx * DT, n.y + n.vy * DT, n.r);
    n.x = q.x; n.y = q.y; n.path = null;
    n.vx *= Math.exp(-7 * DT); n.vy *= Math.exp(-7 * DT);
  }
  function inView(n, p, range, half) {
    const d = dist(n, p);
    if (d < C.villager.close + (p.r - 10)) return geo.sees(n.x, n.y, p.x, p.y);
    if (d > range) return false;
    return Math.abs(wrap(Math.atan2(p.y - n.y, p.x - n.x) - n.dir)) < half * RAD && geo.sees(n.x, n.y, p.x, p.y);
  }
  const isBeast = (p) => p.form === 'wolf' || ((p.form === 'changing' || p.form === 'reverting') && p.change > C.villager.changeVisible);
  const sightOf = (s, n) => (n.kind === 'watch' ? C.watchman.sight : C.villager.sight) *
    (s.player.form === 'wolf' ? C.growth.seenFrom[sizeIx(s.player)] : 1);
  const angleOf = (n) => (n.kind === 'watch' ? C.watchman.sightAngle : C.villager.sightAngle);

  function noise(s, x, y, range) {
    for (const w of s.watchmen) {
      if (w.mode === 'chase' || w.mode === 'down' || Math.hypot(w.x - x, w.y - y) > range) continue;
      w.mode = 'investigate'; w.last = [x, y]; w.t = 5; w.path = null;
    }
    for (const v of s.villagers)
      if (v.alive && v.mode === 'route' && Math.hypot(v.x - x, v.y - y) < range && range <= C.noise.human) {
        v.mode = 'listen'; v.t = 1.4; v.last = [x, y];
      }
  }

  /* Somebody noticed something. Only this function creates witnesses. */
  function witness(s, n) {
    const p = s.player;
    if (p.form === 'changing' || p.form === 'reverting') {
      if (n.sawChange) return;
      n.sawChange = true;
      record(s, 'changeSeen', { who: n.id, place: geo.placeName(p.x, p.y), dawn: p.form === 'reverting' });
      s.fx.push({ k: 'seen', x: n.x, y: n.y });
      return;
    }
    if (p.form !== 'wolf') return;
    const f = p.feed && p.feed.kind === 'villager' && p.feed.id !== n.id ? p.feed : null;
    if (n.sawWolf && (!f || n.sawKill)) return;
    if (!n.sawWolf) s.fx.push({ k: 'seen', x: n.x, y: n.y });
    n.sawWolf = true; if (f) n.sawKill = true;
    record(s, 'wolfSeen', { who: n.id, size: p.size, dist: Math.round(dist(n, p)), place: geo.placeName(p.x, p.y), victim: f ? f.id : undefined });
  }

  function rhythm(s, n) { // how a person's own walk looks from outside: half of the tells
    const T = C.tells;
    n.tell += DT;
    if (n.id === 'baker') return n.tell % (T.bakerWalk + T.bakerStop) < T.bakerWalk ? 1.35 : 0;
    if (n.id === 'beggar') return n.tell % (T.limpLong + T.limpShort) < T.limpLong ? T.limpSlow : T.limpFast;
    return 1;
  }
  function voices(s, n) {
    const T = C.tells;
    if (n.id === 'widow') { n.ringT -= DT; if (n.ringT <= 0) { n.ringT = T.humEvery; ring(s, n, 'hum'); } }
    if (n.id === 'smith') {
      n.ringT -= DT;
      if (n.ringT <= 0) {
        ring(s, n, 'cough'); n.coughs++;
        n.ringT = n.coughs % 2 ? T.coughGap : T.coughEvery - T.coughGap;
      }
    }
  }
  function ring(s, n, kind) {
    s.rings.push({ x: n.x, y: n.y, kind, t: 0, of: n.id });
    if (kind !== 'heart') s.fx.push({ k: kind, x: n.x, y: n.y });
  }

  function stepVillager(s, n) {
    n.px = n.x; n.py = n.y; n.moving = false;
    if (n.bubble && (n.bubble.t -= DT) <= 0) n.bubble = null;
    if (!n.alive) return;
    const p = s.player, V = C.villager;
    if (n.mode === 'inside') {
      if (n.id === 'wife' && !n.scared && s.phase !== 'evening') {
        if ((n.t -= DT) <= 0) {
          const from = ROUTES.wifeFrom[s.phase === 'morning' || isDawn(s) ? 'morning' : s.phase === 'night' || s.phase === 'dusk' ? 'night' : 'day'];
          const at = from[Math.floor(rand(s) * from.length)];
          if (Math.hypot(at[0] - p.x, at[1] - p.y) < 620) { n.t = 1; return; } // never appear in front of the player
          n.x = n.px = at[0]; n.y = n.py = at[1]; n.mode = 'route'; n.path = null; n.dir = Math.PI; s.trails.wife = [];
        }
      } else if (s.phase === 'morning' && (n.t -= DT) <= 0) { n.mode = 'route'; n.path = null; n.scared = false; }
      return;
    }
    if (n.mode === 'down') {
      shove(s, n);
      if ((n.t -= DT) <= 0) { n.mode = 'flee'; n.path = null; }
      return;
    }
    if (n.mode !== 'flee') voices(s, n);
    else if (n.id === 'widow' || n.id === 'smith') n.ringT = 1;

    // Does this person notice the player?
    const danger = isBeast(p), hunted = s.phase === 'night' || s.phase === 'dusk' || s.phase === 'revert';
    if (danger && hunted && inView(n, p, sightOf(s, n), angleOf(n))) {
      witness(s, n);
      if (n.mode !== 'flee' && n.mode !== 'startle') { n.mode = 'startle'; n.t = V.startle; n.bubble = { text: '!', t: 1 }; n.path = null; }
    }
    if (s.phase === 'morning') lookForFarmer(s, n);

    if (n.mode === 'startle') {
      face(n, Math.atan2(p.y - n.y, p.x - n.x), 12);
      if ((n.t -= DT) <= 0) n.mode = 'flee';
      return;
    }
    if (n.mode === 'flee') {
      if (walk(s, n, n.home, V.flee)) { n.mode = 'inside'; n.scared = true; n.t = 1e9; }
      return;
    }
    if (n.mode === 'talk') {
      face(n, Math.atan2(p.y - n.y, p.x - n.x), 10);
      if ((n.t -= DT) <= 0) n.mode = 'route';
      return;
    }
    if (n.mode === 'listen') {
      face(n, Math.atan2(n.last[1] - n.y, n.last[0] - n.x), 6);
      if ((n.t -= DT) <= 0) n.mode = 'route';
      return;
    }
    if (n.mode === 'stare') {
      face(n, Math.atan2(p.y - n.y, p.x - n.x), 8);
      if ((n.t -= DT) <= 0) n.mode = 'route';
      return;
    }
    if (s.phase === 'evening' && s.eve.distrust && dist(n, p) < 95 && geo.sees(n.x, n.y, p.x, p.y)) {
      const a = Math.atan2(n.y - p.y, n.x - p.x);
      const q = geo.resolve(geo.solids(s.broken), n.x + Math.cos(a) * 58 * DT, n.y + Math.sin(a) * 58 * DT, n.r);
      n.x = q.x; n.y = q.y; n.path = null; n.moving = true; face(n, a + Math.PI, 9);
      return;
    }
    // Ordinary life
    const early = isDawn(s) || s.phase === 'morning' || s.phase === 'revert';
    const set = early ? ROUTES.morning : s.phase === 'night' || s.phase === 'revert' || s.phase === 'dusk' ? ROUTES.night : ROUTES.day;
    const list = set[n.id];
    if (n.wait > 0) { n.wait -= DT; return; }
    const m = rhythm(s, n);
    if (m > 0 && walk(s, n, list[n.ri % list.length], V.speed * m)) {
      if (n.id === 'wife') {
        if (s.phase === 'evening') n.wait = 1e9;
        else { n.mode = 'inside'; n.t = 7 + rand(s) * 5; }
      }
      else { n.ri = (n.ri + 1) % list.length; n.wait = 0.8 + rand(s) * 1.6; }
    }
  }

  function lookForFarmer(s, n) {
    if (n.sawMan || s.t < 3) return;
    const p = s.player;
    if (inView(n, p, n.kind === 'watch' ? C.watchman.sight : C.villager.sight, angleOf(n))) n.spot += DT;
    else n.spot = Math.max(0, n.spot - DT * 0.7);
    if (n.spot < C.villager.notice) return;
    n.sawMan = true; n.spot = 0;
    record(s, 'farmerSeen', { who: n.id, clothes: p.clothes, place: geo.placeName(p.x, p.y) });
    s.fx.push({ k: 'seen', x: n.x, y: n.y });
    n.bubble = { t: 3, text: { whole: 'You are out early.', torn: 'What happened to you?', gone: 'God in heaven, man.', stolen: 'Farmer? Is that your shirt?' }[p.clothes] };
    if (n.kind === 'villager') { n.mode = 'stare'; n.t = 2.4; } else { n.mode = 'look'; n.t = 2.4; }
  }

  function stepWatch(s, w, i) {
    const K = C.watchman, p = s.player;
    w.px = w.x; w.py = w.y; w.moving = false;
    if (w.bubble && (w.bubble.t -= DT) <= 0) w.bubble = null;
    w.cd = Math.max(0, w.cd - DT);
    if (w.mode === 'down') { shove(s, w); if ((w.t -= DT) <= 0) { w.mode = 'chase'; w.t = K.loseAfter; w.last = [p.x, p.y]; w.path = null; } return; }
    const danger = isBeast(p) && ['night', 'dusk', 'revert'].includes(s.phase);
    const view = danger && inView(w, p, sightOf(s, w), K.sightAngle);
    if (view) w.spot += DT; else w.spot = Math.max(0, w.spot - DT);
    if (view && (w.spot > K.notice || w.mode === 'chase')) {
      witness(s, w);
      if (w.mode !== 'chase' && w.mode !== 'strike') { w.bubble = { text: '!', t: 1 }; w.mode = 'chase'; w.path = null; }
      if (w.mode === 'chase') w.t = K.loseAfter;
      w.last = [p.x, p.y];
    }
    if (s.phase === 'morning') lookForFarmer(s, w);
    if ((w.mode === 'chase' || w.mode === 'strike') && !danger) { w.mode = 'patrol'; w.path = null; }

    if (w.mode === 'strike') {
      face(w, Math.atan2(p.y - w.y, p.x - w.x), 5);
      if ((w.t -= DT) <= 0) {
        w.mode = 'chase'; w.t = K.loseAfter; w.cd = K.cooldown;
        if (p.form === 'wolf' && s.phase === 'night' && dist(w, p) < w.r + p.r + K.strikeRange + 6) {
          p.hp -= K.strike; p.hurt = 0.35; s.fx.push({ k: 'hurt' });
          const a = Math.atan2(p.y - w.y, p.x - w.x); p.vx += Math.cos(a) * 130; p.vy += Math.sin(a) * 130;
          if (p.hp <= 0) { p.hp = 0; s.phase = 'dead'; s.t = 0; }
        }
      }
      return;
    }
    if (w.mode === 'chase') {
      const d = dist(w, p);
      if (view && w.cd <= 0 && p.form === 'wolf' && d < w.r + p.r + K.strikeRange) { w.mode = 'strike'; w.t = K.windup; return; }
      if (view && d < w.r + p.r + 8) { face(w, Math.atan2(p.y - w.y, p.x - w.x), 8); w.t = K.loseAfter; return; }
      w.repath = (w.repath || 0) - DT;
      if (w.repath <= 0) { w.repath = 0.25; w.path = null; }
      const goal = w.goal && w.path ? w.goal : w.last;
      if (walk(s, w, goal, K.chase) && !view) w.dir = wrap(w.dir + 2.2 * DT);
      if (!view && (w.t -= DT) <= 0) { w.mode = 'patrol'; w.path = null; }
      return;
    }
    if (w.mode === 'investigate') {
      if (walk(s, w, w.last, K.hurry)) { w.dir = wrap(w.dir + 1.6 * DT); if ((w.t -= DT) <= 0) { w.mode = 'patrol'; w.path = null; } }
      return;
    }
    if (w.mode === 'talk' || w.mode === 'look') {
      face(w, Math.atan2(p.y - w.y, p.x - w.x), 8);
      if ((w.t -= DT) <= 0) w.mode = 'patrol';
      return;
    }
    if (s.phase === 'evening' && s.eve.followed && i === 0) { // he has heard about you
      const d = dist(w, p);
      if (d > 130) walk(s, w, [Math.round(p.x / 40) * 40, Math.round(p.y / 40) * 40], d > 400 ? 150 : 96);
      if (d < 420) face(w, Math.atan2(p.y - w.y, p.x - w.x), 9);
      return;
    }
    if (w.wait > 0) { w.wait -= DT; w.dir = wrap(w.dir + Math.sin(s.time * 1.4) * 0.9 * DT); return; }
    let route = PATROL[s.phase === 'night' ? (isDawn(s) ? 'dawn' : 'night') : s.phase === 'morning' ? 'morning' : 'day'];
    if (s.phase === 'evening' && w.beat === 'pen') route = PATROL.pen;
    if (walk(s, w, route[w.ri % route.length], K.walk * (isDawn(s) ? 1.5 : 1))) { w.ri = (w.ri + 1) % route.length; w.wait = 1.2 + rand(s); }
  }

  function stepCow(s, c) {
    c.px = c.x; c.py = c.y;
    if (!c.alive) return;
    const p = s.player, K = C.cow, P = map.pen;
    if (c.mode === 'down') { c.vx *= 0.9; c.vy *= 0.9; if ((c.t -= DT) <= 0) c.mode = 'graze'; }
    else {
      const scary = isBeast(p) && dist(c, p) < K.fearRange;
      if ((c.t -= DT) <= 0) { c.t = 2 + rand(s) * 4; c.want = rand(s) * 6.283; c.go = rand(s) < 0.5; }
      let a = c.want || 0, v = c.go ? K.wander : 0;
      if (scary) { a = Math.atan2(c.y - p.y, c.x - p.x); v = K.panic; }
      c.vx += (Math.cos(a) * v - c.vx) * 0.12; c.vy += (Math.sin(a) * v - c.vy) * 0.12;
      if (Math.hypot(c.vx, c.vy) > 4) face(c, Math.atan2(c.vy, c.vx), 5);
    }
    c.x = clamp(c.x + c.vx * DT, P.x0, P.x1); c.y = clamp(c.y + c.vy * DT, P.y0, P.y1);
    for (const o of s.cows) if (o !== c && o.alive) {
      const d = dist(o, c); if (d < 36 && d > 0) { c.x += ((c.x - o.x) / d) * 0.6; c.y += ((c.y - o.y) / d) * 0.6; }
    }
  }

  // ---- The player's body -------------------------------------------------
  function collide(s, p, breaks) {
    const speed = Math.hypot(p.vx, p.vy);
    if (breaks && (speed > C.growth.breakSpeed || p.lunge)) {
      for (const st of map.stalls) {
        if (s.broken[st.id] || geo.gap(st, p.x, p.y) > p.r + 3) continue;
        s.broken[st.id] = true;
        record(s, 'stallBroken', { stall: st.id, place: geo.placeName(p.x, p.y) });
        noise(s, p.x, p.y, C.noise.stall);
        s.fx.push({ k: 'smash', x: st.x + st.w / 2, y: st.y + st.h / 2 });
        p.vx *= 0.8; p.vy *= 0.8;
      }
    }
    const q = geo.resolve(geo.solids(s.broken), p.x, p.y, p.r);
    p.x = q.x; p.y = q.y;
    if (q.hits.length) {
      const into = p.vx * q.nx + p.vy * q.ny;
      if (into < 0) {
        p.vx -= into * q.nx; p.vy -= into * q.ny;
        if (into < -210) { p.stretchV -= 5; s.fx.push({ k: 'bump', power: -into }); }
      }
    }
  }
  /* Bodies only fill out where there is room, so nobody grows into a wall. */
  function fillOut(s, p) {
    const want = C.wolf.r[sizeIx(p)];
    p.wedged = false;
    if (p.r >= want) { p.r = want; return; }
    const next = Math.min(want, p.r + C.wolf.growRate * DT), q = geo.resolve(geo.solids(s.broken), p.x, p.y, next);
    if (q.fits && Math.hypot(q.x - p.x, q.y - p.y) < 3) { p.r = next; p.x = q.x; p.y = q.y; } else p.wedged = true;
  }

  function moveMan(s, inp) {
    const p = s.player, m = Math.hypot(inp.x, inp.y);
    const v = p.clothes === 'gone' ? C.man.nakedSpeed : C.man.speed;
    p.vx = m ? (inp.x / m) * v : 0; p.vy = m ? (inp.y / m) * v : 0;
    if (m) { p.heading = Math.atan2(inp.y, inp.x); p.gait += v * DT; }
    p.x += p.vx * DT; p.y += p.vy * DT;
    collide(s, p, false);
    p.stretch = 1; p.lean = 0; p.r = C.man.r;
  }

  function moveChanging(s, inp) { // from instant feet to momentum, a little at a time
    const p = s.player, c = p.change, m = Math.hypot(inp.x, inp.y);
    const slump = p.resisting ? 1 : 1 - 0.45 * Math.sin(Math.PI * c);
    const v = lerp(C.man.speed, 190, c) * slump, k = 1 - Math.exp(-lerp(60, 4, Math.sqrt(c)) * DT);
    p.vx += ((m ? (inp.x / m) * v : 0) - p.vx) * k; p.vy += ((m ? (inp.y / m) * v : 0) - p.vy) * k;
    if (m) { const a = wrap(Math.atan2(inp.y, inp.x) - p.heading), t = lerp(30, 7, c) * DT; p.heading = wrap(p.heading + clamp(a, -t, t)); }
    p.r = lerp(C.man.r, C.wolf.r[0], c); p.gait += Math.hypot(p.vx, p.vy) * DT;
    p.x += p.vx * DT; p.y += p.vy * DT;
    collide(s, p, false);
    p.stretch = 1 + 0.12 * c + (p.resisting ? 0 : Math.sin(s.time * 17) * 0.09 * Math.sin(Math.PI * c));
  }

  function prey(s) { return s.villagers.filter((v) => v.alive && v.mode !== 'inside').concat(s.cows.filter((c) => c.alive)); }

  function startLunge(s, p) {
    const L = C.lunge;
    let best = null, bd = 1e9;
    for (const t of prey(s).concat(s.watchmen)) {
      const d = dist(p, t), a = Math.abs(wrap(Math.atan2(t.y - p.y, t.x - p.x) - p.heading));
      if (d < L.aimRange && a < L.aimAssist * RAD && d < bd && geo.sees(p.x, p.y, t.x, t.y)) { bd = d; best = t; }
    }
    if (best) p.heading = Math.atan2(best.y - p.y, best.x - p.x);
    p.lunge = { t: L.time }; p.lungeCd = L.cooldown;
    const v = L.speed[sizeIx(p)] * (p.wedged ? 0.7 : 1);
    p.vx = Math.cos(p.heading) * v; p.vy = Math.sin(p.heading) * v; p.stretchV += 7;
    s.fx.push({ k: 'lunge' });
  }

  function moveWolf(s, ix, iy, mul) {
    const p = s.player, K = C.wolf, i = sizeIx(p), L = C.lunge;
    const m = Math.hypot(ix, iy), max = K.speed[i] * mul * (p.wedged ? K.squeezedSpeed : 1);
    const before = p.heading;
    let speed = Math.hypot(p.vx, p.vy), slide = 0;

    p.lungeCd = Math.max(0, p.lungeCd - DT);
    if (p.lungeBuf > 0) p.lungeBuf -= DT;
    if (p.windup > 0) {
      p.windup -= DT; p.vx *= 0.86; p.vy *= 0.86;
      if (m) p.heading = wrap(p.heading + clamp(wrap(Math.atan2(iy, ix) - p.heading), -14 * DT, 14 * DT));
      if (p.windup <= 0) startLunge(s, p);
    } else if (p.lunge) {
      if (m) p.heading = wrap(p.heading + clamp(wrap(Math.atan2(iy, ix) - p.heading), -L.steer * RAD * DT, L.steer * RAD * DT));
      p.vx = Math.cos(p.heading) * speed; p.vy = Math.sin(p.heading) * speed;
      if ((p.lunge.t -= DT) <= 0) p.lunge = null;
    } else {
      if (p.lungeBuf > 0 && p.lungeCd <= 0) { p.lungeBuf = 0; p.windup = L.windup; p.stretchV -= 6; }
      let thrust = 0, back = false;
      if (m) {
        const diff = wrap(Math.atan2(iy, ix) - p.heading);
        const rate = lerp(K.turnStill[i], K.turn[i], clamp(speed / K.speed[i], 0, 1)) * RAD * DT;
        p.heading = wrap(p.heading + clamp(diff, -rate, rate));
        back = Math.abs(diff) > 1.75 && speed > 70;
        thrust = back ? 0 : Math.max(0.25, Math.cos(diff));
      }
      const hx = Math.cos(p.heading), hy = Math.sin(p.heading);
      let f = p.vx * hx + p.vy * hy, l = -p.vx * hy + p.vy * hx;
      l *= Math.exp(-K.grip[i] * DT); slide = Math.abs(l);
      if (back) { f *= Math.exp(-K.skid * DT); slide = speed; }
      else if (m) f = f > max ? Math.max(max, f * Math.exp(-3.2 * DT)) : Math.min(max, f + K.accel[i] * thrust * DT);
      else { f *= Math.exp(-K.coast * DT); f -= clamp(f, -70 * DT, 70 * DT); l -= clamp(l, -70 * DT, 70 * DT); }
      p.vx = f * hx - l * hy; p.vy = f * hy + l * hx;
    }
    p.x += p.vx * DT; p.y += p.vy * DT;
    collide(s, p, p.size === 3 && !p.wedged);
    fillOut(s, p);

    // Body language: a spring for stretch, a lag for lean and gaze
    speed = Math.hypot(p.vx, p.vy);
    const turn = wrap(p.heading - before) / DT, want = p.windup > 0 ? 0.72 : 1 + 0.3 * clamp(speed / K.speed[i], 0, 1.8);
    p.stretchV += ((want - p.stretch) * 190 - p.stretchV * 17) * DT; p.stretch = clamp(p.stretch + p.stretchV * DT, 0.6, 1.75);
    p.lean += (clamp(turn / 5, -1, 1) * clamp(speed / 200, 0, 1) - p.lean) * 9 * DT;
    p.look += ((m ? clamp(wrap(Math.atan2(iy, ix) - p.heading), -0.9, 0.9) : 0) - p.look) * 14 * DT;
    p.gait += speed * DT; p.slide = slide;
  }

  function knockDowns(s) {
    const p = s.player;
    if (!p.lunge) return;
    for (const t of prey(s).concat(s.watchmen)) {
      if (t.mode === 'down' || dist(p, t) > p.r + t.r + 5) continue;
      if (t.kind !== 'cow') witness(s, t);
      t.mode = 'down'; t.t = C.lunge.knockdown * (t.kind === 'cow' ? 0.6 : 1); t.path = null;
      t.vx = p.vx * 0.42; t.vy = p.vy * 0.42;
      p.vx *= 0.3; p.vy *= 0.3; p.lunge = null; p.stretchV -= 8;
      s.fx.push({ k: 'hit' });
      return;
    }
  }
  function reachable(s) {
    const p = s.player;
    let best = null, bd = 1e9;
    for (const t of prey(s)) {
      const d = dist(p, t) - p.r - t.r;
      if (d < (t.mode === 'down' ? C.feed.reachDown : C.feed.reachStanding) && d < bd && geo.sees(p.x, p.y, t.x, t.y)) { bd = d; best = t; }
    }
    return best;
  }

  function bite(s, t) {
    const p = s.player, human = t.kind === 'villager';
    p.lunge = null; p.windup = 0;
    const time = p.frenzy ? C.feed.frenzy : (human ? C.feed.human : C.feed.cow)[sizeIx(p)];
    p.feed = { id: t.id, kind: t.kind, t: time, total: time, x: t.x, y: t.y };
    t.alive = false; t.bubble = null;
    p.heading = Math.atan2(t.y - p.y, t.x - p.x);
    if (human) record(s, 'humanEaten', { victim: t.id, place: geo.placeName(t.x, t.y), frenzy: !!p.frenzy });
    else record(s, 'cowEaten', { cow: t.id, frenzy: !!p.frenzy });
    if (p.frenzy) p.frenzy.caught++;
    noise(s, t.x, t.y, human ? C.noise.human : C.noise.cow);
    s.fx.push({ k: 'bite', human });
  }
  function swallow(s) {
    const p = s.player, f = p.feed, human = f.kind === 'villager';
    p.feed = null;
    s.stains.push({ x: f.x, y: f.y, r: human ? 13 : 19 });
    p.hunger = Math.max(0, p.hunger - (human ? C.hunger.human : C.hunger.cow));
    p.points += human ? C.growth.human : C.growth.cow;
    const before = p.size;
    p.size = C.growth.at.filter((n) => p.points >= n).length;
    p.hp = Math.min(C.health.max[sizeIx(p)], p.hp + C.health.feed + C.health.max[sizeIx(p)] - C.health.max[before - 1]);
    if (p.size >= 3) p.clothes = 'gone'; else if (p.size === 2 && p.clothes === 'whole') p.clothes = 'torn';
    if (p.size > before) { p.stretchV += 9; s.fx.push({ k: 'grow' }); }
  }

  /* Ten seconds in which the wolf decides. It goes for the nearest thing it can
   * reach that can be eaten; the watchman is armed and does not count. */
  function frenzySteer(s, inp) {
    const p = s.player, F = p.frenzy;
    F.think -= DT;
    let target = prey(s).find((t) => t.id === F.target);
    if (F.think <= 0 || !target) {
      F.think = 0.3; target = null; F.path = null;
      const near = prey(s).sort((a, b) => dist(a, p) - dist(b, p));
      for (const t of near) {
        const path = geo.findPath(p.x, p.y, t.x, t.y, p.size === 3 ? C.wolf.r[2] : p.r - 4, p.size === 3 ? ALL_BROKEN : s.broken);
        const end = path && (path.length ? path[path.length - 1] : [p.x, p.y]);
        if (path && Math.hypot(end[0] - t.x, end[1] - t.y) < 60) { target = t; F.path = path; break; }
      }
      F.target = target ? target.id : null;
    }
    let ax = 0, ay = 0;
    if (target) {
      const d = dist(p, target), clear = geo.sees(p.x, p.y, target.x, target.y);
      let to = [target.x, target.y];
      while (F.path && F.path.length > 1 && Math.hypot(F.path[0][0] - p.x, F.path[0][1] - p.y) < 22) F.path.shift();
      if (!(clear && d < 120) && F.path && F.path.length) to = F.path[0];
      const a = Math.atan2(to[1] - p.y, to[0] - p.x); ax = Math.cos(a); ay = Math.sin(a);
      if (clear && d < C.frenzy.lungeAt && d > p.r + 25 && p.lungeCd <= 0 && Math.abs(wrap(a - p.heading)) < 0.4) p.lungeBuf = 0.1;
      const r = reachable(s); if (r) bite(s, r);
    }
    const n = C.frenzy.nudge, m = Math.hypot(inp.x, inp.y) || 1;
    return target ? [ax * (1 - n) + (inp.x / m) * n, ay * (1 - n) + (inp.y / m) * n] : [inp.x, inp.y];
  }
  const ALL_BROKEN = Object.fromEntries(map.stalls.map((q) => [q.id, true]));

  function onTrail(s) { // riding a fresh trail the way the prey went
    const p = s.player, v = Math.hypot(p.vx, p.vy);
    if (v < 60) return false;
    const a = Math.atan2(p.vy, p.vx);
    for (const id in s.trails) {
      const n = s.villagers.find((q) => q.id === id), tr = s.trails[id];
      if (!n || !n.alive || n.mode === 'inside') continue;
      for (let i = 0; i < tr.length - 1; i++) {
        if (Math.hypot(tr[i].x - p.x, tr[i].y - p.y) > C.scent.onTrail + p.r) continue;
        const b = tr[Math.min(tr.length - 1, i + 3)];
        if (Math.hypot(b.x - tr[i].x, b.y - tr[i].y) > 4 && Math.abs(wrap(Math.atan2(b.y - tr[i].y, b.x - tr[i].x) - a)) < C.scent.boostAngle * RAD) return true;
      }
    }
    return false;
  }

  function stepNightBody(s, inp) {
    const p = s.player, left = C.time.night - s.t;
    p.hurt = Math.max(0, p.hurt - DT);
    if (!p.frenzy) {
      p.hunger = Math.min(C.hunger.max, p.hunger + C.hunger.perSecond * DT);
      if (p.hunger >= C.hunger.max - 1e-6 && !p.feed) {
        p.hunger = C.hunger.max;
        p.frenzy = { t: C.frenzy.time, caught: 0, think: 0, target: null, path: null };
        record(s, 'frenzy', {}); s.fx.push({ k: 'frenzy' });
      }
    } else if ((p.frenzy.t -= DT) <= 0) {
      if (!p.frenzy.caught) p.hunger = C.frenzy.after;
      p.frenzy = null; s.fx.push({ k: 'frenzyEnd' });
    }
    if (inp.lunge) p.lungeBuf = 0.16;
    if (inp.use) p.useBuf = 0.2;
    p.useBuf = Math.max(0, p.useBuf - DT);
    p.sniff = !!inp.scent && !p.frenzy;

    if (p.feed) {
      p.vx *= Math.exp(-14 * DT); p.vy *= Math.exp(-14 * DT); p.x += p.vx * DT; p.y += p.vy * DT; collide(s, p, false);
      p.stretch = 0.92 + 0.07 * Math.sin(s.time * 15); p.lean *= 0.9; p.lungeCd = Math.max(0, p.lungeCd - DT);
      if ((p.feed.t -= DT) <= 0) swallow(s);
      return;
    }
    let ix = inp.x, iy = inp.y, mul = 1;
    if (p.frenzy) { [ix, iy] = frenzySteer(s, inp); mul = C.frenzy.speed; if (p.feed) return; }
    else {
      if (p.useBuf > 0) { const t = reachable(s); if (t) { p.useBuf = 0; bite(s, t); return; } }
      if (p.hunger > C.hunger.pullAt) { // the head turns before the wolf means it to
        const near = prey(s).filter((t) => dist(t, p) < 380 && geo.sees(p.x, p.y, t.x, t.y)).sort((a, b) => dist(a, p) - dist(b, p))[0];
        if (near) { const a = wrap(Math.atan2(near.y - p.y, near.x - p.x) - p.heading), k = C.hunger.pull * RAD * DT * ((p.hunger - C.hunger.pullAt) / (100 - C.hunger.pullAt)); p.heading = wrap(p.heading + clamp(a, -k, k)); }
      }
    }
    const on = onTrail(s);
    p.boost = clamp(p.boost + (on ? DT / C.scent.boostUp : -DT / C.scent.boostDown), 0, 1);
    p.onTrail = on;
    if (p.sniff && !on) mul *= C.scent.sniffSpeed;
    mul *= 1 + C.scent.boost * p.boost;
    if (left < C.time.falter) mul *= lerp(C.time.falterSpeed, 1, left / C.time.falter);
    moveWolf(s, ix, iy, mul);
    knockDowns(s);
  }

  // ---- Things the man can do ---------------------------------------------
  const near = (p, at, d) => Math.hypot(p.x - at[0], p.y - at[1]) < d;
  /* What E would do right now, so the prompt and the action never disagree. */
  function action(s) {
    const p = s.player;
    if (s.phase === 'night') { if (p.feed || p.frenzy) return null; const t = reachable(s); return t && { k: 'feed', x: t.x, y: t.y, text: 'E' }; }
    if (s.phase === 'morning') {
      if (s.outfit && !s.outfit.taken && near(p, [s.outfit.x, s.outfit.y], 38)) return { k: 'outfit', x: s.outfit.x, y: s.outfit.y, text: 'E  take the clothes' };
      return null;
    }
    if (s.phase !== 'day' && s.phase !== 'evening') return null;
    let best = null, bd = 52;
    for (const n of s.villagers.concat(s.watchmen)) {
      if (n.kind === 'villager' && (!n.alive || n.mode === 'inside')) continue;
      const d = dist(n, p); if (d < bd) { bd = d; best = n; }
    }
    if (best) return { k: 'talk', id: best.id, x: best.x, y: best.y, text: best.id === 'baker' && s.phase === 'day' && !s.bread ? 'E  buy bread' : 'E  talk' };
    if (near(p, S.home, 42)) {
      if (s.phase === 'day') return { k: 'rest', x: S.home[0], y: S.home[1], text: s.bread ? 'E  go in and wait for dusk' : 'E  home' };
      if (s.t > 6) return { k: 'stay', x: S.home[0], y: S.home[1], text: 'E  go in and bar the door' };
    }
    return null;
  }
  function interact(s) {
    const a = action(s), p = s.player;
    if (!a) return;
    if (a.k === 'talk') {
      const n = s.villagers.concat(s.watchmen).find((q) => q.id === a.id);
      const id = n.kind === 'watch' ? 'watch0' : n.id;
      n.bubble = { text: town.line(id, s.phase === 'evening' ? s.facts : null, n.lines++, p.clothes), t: 4.2 };
      n.mode = 'talk'; n.t = 2.6;
      if (n.id === 'baker' && s.phase === 'day' && !s.bread) s.bread = true;
    } else if (a.k === 'rest') { if (s.bread) toDusk(s); else caption(s, 'Not without the bread.', 3); }
    else if (a.k === 'outfit') { s.outfit.taken = true; p.clothes = 'stolen'; record(s, 'clothesTaken', { place: geo.placeName(s.outfit.x, s.outfit.y) }); }
    else if (a.k === 'stay') finish(s, true);
  }

  // ---- Phase changes ------------------------------------------------------
  const isDawn = (s) => s.phase === 'night' && s.t >= C.time.night - C.time.dawnWarning;
  function enter(s, phase) { s.phase = phase; s.t = 0; s.bellT = 0; }

  function toDusk(s) {
    enter(s, 'dusk');
    s.player.form = 'changing'; s.player.change = 0; s.glimpse = 0;
    for (const n of s.villagers) { n.bubble = null; n.path = null; n.ri = Math.floor(rand(s) * 4); n.wait = 0; if (n.mode === 'talk') n.mode = 'route'; }
    caption(s, 'The bell. Not in the house. Not near her.', 5);
    s.fx.push({ k: 'bell' });
  }
  function toNight(s) {
    enter(s, 'night');
    const p = s.player;
    p.form = 'wolf'; p.change = 1; p.resisting = false; p.r = C.wolf.r[0]; p.stretchV = 6;
    p.speedNow = 0; p.windup = 0;
    s.caption = null;
    for (const w of s.watchmen) { w.ri = 0; if (w.mode === 'patrol') w.path = null; }
    s.checkpoint = null; s.fx = [];
    s.checkpoint = JSON.stringify(s);
    s.fx.push({ k: 'wolf' });
  }
  /* Back to the start of the hunt with a clean record. */
  function retry(s) {
    const saved = s.checkpoint, n = JSON.parse(saved);
    n.checkpoint = saved; n.attempts = s.attempts + 1;
    return n;
  }
  function toRevert(s) {
    enter(s, 'revert');
    const p = s.player;
    p.form = 'reverting'; p.frenzy = null; p.lunge = null; p.windup = 0; p.sniff = false; p.fromR = p.r; p.boost = 0;
    s.fx.push({ k: 'bell' });
  }
  function toMorning(s) {
    const p = s.player;
    enter(s, 'morning');
    p.form = 'man'; p.change = 0; p.vx = p.vy = 0; p.r = C.man.r; p.stretch = 1; p.lean = 0;
    s.wakePos = { x: p.x, y: p.y }; s.rings = [];
    if (p.clothes === 'gone') s.outfit = placeOutfit(s);
    let k = 0;
    for (const n of s.villagers) {
      n.spot = 0; n.bubble = null;
      if (!n.alive) continue;
      if (n.mode === 'inside') { n.t = 4 + 4 * k++ + rand(s) * 3; n.scared = false; }
      else { n.mode = 'route'; n.path = null; }
    }
    for (const w of s.watchmen) { w.spot = 0; w.ri = 0; w.path = null; if (w.mode !== 'patrol') w.mode = 'patrol'; }
    caption(s, s.events.some((e) => e.type === 'humanEaten') ? 'There is blood under your nails.' :
      s.events.some((e) => e.type === 'cowEaten') ? 'There is hair in your teeth. Cow, by the smell.' : 'You are cold, and your feet are bleeding.', 5);
  }
  /* Somebody has always left clothes within reach. */
  function placeOutfit(s) {
    const p = s.player, list = geo.solids(s.broken);
    for (const d of [78, 100, 60, 130, 44, 28]) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283 + 0.4, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      if (geo.isClear(list, x, y, 13) && geo.sees(p.x, p.y, x, y) && geo.findPath(p.x, p.y, x, y, 9, s.broken)) return { x, y, taken: false };
    }
    return { x: p.x, y: p.y, taken: false };
  }
  function toPage(s, gotHome) {
    record(s, gotHome ? 'cameHome' : 'notHome', {});
    enter(s, 'page');
    s.facts = town.townKnows(s.events); s.page = town.townPage(s.facts);
  }
  function toEvening(s) {
    enter(s, 'evening');
    const p = s.player, e = (s.eve = town.evening(s.facts));
    p.form = 'man'; p.change = 0; p.feed = p.frenzy = p.lunge = null; p.r = C.man.r; p.stretch = 1; s.glimpse = 0;
    p.x = p.px = S.home[0]; p.y = p.py = S.home[1] - 14; p.vx = p.vy = 0; p.heading = 0;
    if (p.clothes !== 'stolen') p.clothes = 'whole';
    s.outfit = null; s.rings = []; s.caption = null;
    const at = { baker: [1980, 700], beggar: [2300, 780], smith: [1240, 760], widow: [1560, 790], wife: [420, 800] };
    for (const n of s.villagers) {
      n.path = null; n.bubble = null; n.wait = 0; n.lines = 0; n.spot = 0; n.ri = 0; s.trails[n.id] = [];
      n.mode = e.out.includes(n.id) ? 'route' : 'inside'; n.t = 1e9;
      if (n.mode === 'route') { n.x = n.px = at[n.id][0]; n.y = n.py = at[n.id][1]; }
      else { n.x = n.px = n.home[0]; n.y = n.py = n.home[1]; }
    }
    s.watchmen = [];
    for (let i = 0; i < e.watchmen; i++) s.watchmen.push(makeWatch('watch' + i, [[1130, 780], [1900, 790], [2440, 790]][i]));
    if (e.guardPen) { const w = makeWatch('watchPen', [780, 720]); w.beat = 'pen'; s.watchmen.push(w); }
    caption(s, 'The sun is going down again.', 5);
  }
  function finish(s, indoors) {
    const p = s.player, wife = s.villagers.find((n) => n.id === 'wife');
    enter(s, 'end');
    s.fx.push({ k: 'bell' });
    if (indoors) {
      s.ending = { indoors: true, text: wife.alive ? 'You bar the door from the inside. Agnes is asleep. The moon comes up.' : 'You bar the door from the inside. There is nobody else in the house. The moon comes up.' };
      return;
    }
    const close = s.villagers.filter((n) => n.alive && n.mode !== 'inside' && dist(n, p) < 420).sort((a, b) => dist(a, p) - dist(b, p))[0];
    const where = geo.placeName(p.x, p.y);
    s.ending = { indoors: false, place: where, near: close ? close.id : null,
      text: `The moon comes up. You are ${where}. ` + (close ? `${close.id === 'wife' ? 'Agnes' : town.cap(WW.PEOPLE[close.id].title)} is close by.` : 'There is nobody near you.') };
  }

  // ---- One tick -----------------------------------------------------------
  const IDLE = { x: 0, y: 0 };
  function step(s, inp) {
    inp = inp || IDLE;
    s.fx = [];
    const p = s.player;
    p.px = p.x; p.py = p.y;
    if (['page', 'end', 'dead'].includes(s.phase)) {
      s.t += DT; s.time += DT;
      if (s.phase === 'page' && inp.next) toEvening(s);
      return s;
    }
    s.t += DT; s.time += DT;
    if (s.caption && (s.caption.t -= DT) <= 0) s.caption = null;

    switch (s.phase) {
      case 'day':
        moveMan(s, inp); if (inp.use) interact(s);
        if (!s.twitched && s.t > C.time.twitch) {
          s.twitched = true; s.glimpse = 2.4; s.fx.push({ k: 'beat', power: 1 });
          caption(s, s.bread ? 'Your nail catches on the bread wrapping.' : 'Your nail catches on your sleeve.', 4);
        }
        s.glimpse = Math.max(0, s.glimpse - DT);
        if (s.phase === 'day' && s.t >= C.time.day) toDusk(s);
        break;
      case 'dusk':
        p.resisting = !!inp.resist && p.resistLeft > 0;
        if (p.resisting) p.resistLeft -= DT; else p.change = Math.min(1, p.change + DT / C.time.change);
        moveChanging(s, inp);
        if (p.change >= 1 - 1e-9) toNight(s);
        break;
      case 'night':
        stepNightBody(s, inp);
        if (isDawn(s) && !s.stirring) { // the first bell: early risers set out, and the wolf can see them do it
          s.stirring = true;
          for (const n of s.villagers) if (n.mode === 'route') { n.ri = 0; n.path = null; n.wait = rand(s) * 3; }
        }
        if (isDawn(s)) { s.bellT -= DT; if (s.bellT <= 0) { s.bellT = 3.2; s.fx.push({ k: 'bell' }); } }
        if (s.t >= C.time.night && !p.feed) toRevert(s);
        break;
      case 'revert':
        p.vx *= Math.exp(-5 * DT); p.vy *= Math.exp(-5 * DT);
        p.x += p.vx * DT; p.y += p.vy * DT; collide(s, p, false);
        p.change = Math.max(0, 1 - s.t / C.time.revert); p.r = lerp(C.man.r, p.fromR, p.change);
        p.stretch = 1 + 0.12 * p.change * Math.sin(s.time * 14);
        if (s.t >= C.time.revert) toMorning(s);
        break;
      case 'morning':
        if (s.t > 0.8) moveMan(s, inp);
        if (inp.use) interact(s);
        if (near(p, S.home, 26) && s.t > 1) toPage(s, true);
        else if (s.t >= C.time.morning) toPage(s, false);
        break;
      case 'evening':
        moveMan(s, inp); if (inp.use) interact(s);
        if (s.phase === 'evening' && s.t >= C.time.evening) finish(s, false);
        break;
    }
    if (['page', 'end'].includes(s.phase)) return s;

    for (const n of s.villagers) stepVillager(s, n);
    s.watchmen.forEach((w, i) => { if (s.phase !== 'dead') stepWatch(s, w, i); });
    for (const c of s.cows) stepCow(s, c);

    // Trails
    s.trailT -= DT;
    if (s.trailT <= 0) {
      s.trailT = C.scent.every;
      for (const n of s.villagers) {
        const tr = s.trails[n.id];
        while (tr.length && s.time - tr[0].t > C.scent.life) tr.shift();
        const last = tr[tr.length - 1];
        if (n.alive && n.mode !== 'inside' && (!last || Math.hypot(last.x - n.x, last.y - n.y) > 3)) tr.push({ x: n.x, y: n.y, t: s.time });
      }
    }
    // Heartbeats, felt by the wolf (and once, for a moment, by the man)
    if (p.form === 'wolf' || s.glimpse > 0) {
      for (const n of prey(s)) {
        n.beatT -= DT;
        if (n.beatT <= 0) {
          n.beatT = n.kind === 'cow' ? 1.5 : n.mode === 'flee' || n.mode === 'down' || n.mode === 'startle' ? 0.42 : 0.95;
          if (dist(n, p) < hearing(p)) ring(s, n, 'heart');
        }
      }
    }
    for (const r of s.rings) r.t += DT;
    s.rings = s.rings.filter((r) => r.t < 1.5);
    // The wolf's own heart: faster as hunger rises. This is the only hunger gauge the player gets.
    if (p.form === 'wolf' || p.form === 'changing') {
      s.beatT -= DT;
      const h = p.form === 'wolf' ? clamp((p.hunger - 40) / 60, 0, 1) : p.change * 0.6;
      if (s.beatT <= 0) { s.beatT = p.frenzy ? 0.34 : lerp(1.35, 0.46, h); if (h > 0.05) s.fx.push({ k: 'beat', power: 0.25 + 0.75 * h }); }
    }
    return s;
  }

  /* What the player is told to do, and where. Nothing at night, on purpose. */
  function objective(s) {
    if (s.phase === 'day') {
      if (s.bread) return { text: 'Take the bread home.', at: S.home, label: 'Home' };
      const b = s.villagers.find((n) => n.id === 'baker');
      return { text: 'Buy bread from Hob the baker, in the town.', at: [b.x, b.y], label: 'Hob' };
    }
    if (s.phase === 'dusk') return { text: 'Get out of sight.' };
    if (s.phase === 'morning') return { text: 'Get home before the street is awake.', at: S.home, label: 'Home' };
    if (s.phase === 'evening') return { text: 'You have until the moon is up.', at: null };
    return null;
  }

  /* Debug only: jump to a phase in a sensible state, keeping what has happened. */
  function skipTo(s, phase) {
    const p = s.player, order = ['day', 'dusk', 'night', 'dawn', 'morning', 'page', 'evening', 'end'];
    if (!order.includes(phase)) return s;
    if (phase === 'day') return newGame(s.rng);
    if (phase === 'dusk') { const n = newGame(s.rng); n.bread = true; toDusk(n); return n; }
    if (phase === 'night') { if (s.checkpoint) return retry(s); toNight(s); return s; }
    if (phase === 'dawn') { if (s.phase !== 'night') s = skipTo(s, 'night'); s.t = C.time.night - C.time.dawnWarning; return s; }
    if (phase === 'morning') { p.feed = null; if (!s.checkpoint) toNight(s); toRevert(s); p.form = 'man'; toMorning(s); return s; }
    if (phase === 'page') { toPage(s, true); return s; }
    if (!s.facts) toPage(s, true);
    if (phase === 'evening') toEvening(s); else { if (!s.eve) toEvening(s); finish(s, false); }
    return s;
  }

  WW.sim = { DT, newGame, step, retry, skipTo, action, objective, isDawn, isBeast, sightOf, angleOf, hearing, reachable, prey, ROUTES, HOMES, wrap, lerp, clamp, dist };
})(typeof globalThis !== 'undefined' ? globalThis : window);
