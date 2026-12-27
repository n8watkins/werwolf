/* Mouse, keys and touch, the 60 Hz clock, the panels, and the hidden debug mode. */
(function () {
  const { sim, audio, geo, CONFIG: C } = WW, $ = (id) => document.getElementById(id), canvas = $('game');
  let view = null; const SEED = 7;
  WW.buildWorld(SEED);
  try { view = WW.makeView(canvas, $('over')); } catch (e) { console.error(e); }
  if (!view) { for (const el of document.querySelectorAll('.panel')) el.hidden = el.id !== 'nogl'; return; }
  const cam = view.cam, coarse = matchMedia('(pointer: coarse)').matches, fresh = (o) => sim.newGame((Date.now() & 0x7fffffff) || 1, Object.assign({ mode: 'night', form: 'wolf' }, o)), best = { get v() { try { return +localStorage.getItem('werwolf-best') || 0; } catch (e) { return best.x || 0; } }, set v(n) { best.x = n; try { localStorage.setItem('werwolf-best', n); } catch (e) { /* kept only while the page is open */ } } };
  let s = fresh();
  let started = false, paused = false, freeze = 0, acc = 0, last = 0, panelAt = 0, shown = '', debug = /[?&]debug\b/.test(location.search), lostLockAt = -9999, bot = null, hintT = 0;
  const held = new Set(), taps = { attack: false, heavy: false, dodge: false, change: false, stance: false, howl: false, rush: false }, mouse = { x: 0.5, on: false }, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, looker = { id: null, x: 0, y: 0 }, hold = { jump: false, run: false, use: false, drop: false, claw: false };

  function resize() { view.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); }
  addEventListener('resize', resize); resize();

  const MOVE = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }, LOOK = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, GO = ['Enter', 'NumpadEnter', 'Space', 'KeyE'];
  const playing = () => !s.over, panelOpen = () => !started || paused || !playing(), locked = () => document.pointerLockElement === canvas;

  // ---- Mouse. Captured when the browser allows it; when it does not, moving it still turns the view -----
  function capture() {
    if (touchOn || locked() || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here: the free mouse is used instead */ }
  }
  const release = () => { if (locked()) document.exitPointerLock(); };
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => { if (wasLocked && !locked() && started && !paused && playing()) { setPaused(true); lostLockAt = performance.now(); } wasLocked = locked(); });
  document.addEventListener('pointerlockerror', () => {});
  addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / innerWidth; mouse.on = true; if (panelOpen() || touchOn) return;
    const lim = locked() ? 400 : 120, dx = Math.max(-lim, Math.min(lim, e.movementX || 0)), dy = Math.max(-lim, Math.min(lim, e.movementY || 0));
    cam.look(dx * C.camera.mouse, dy * C.camera.mouse * 0.8);
  });
  document.addEventListener('mouseleave', () => { mouse.on = false; });
  canvas.addEventListener('mousedown', (e) => { if (touchOn || panelOpen()) return; if (e.button === 0) taps.attack = hold.claw = true; else if (e.button === 2) taps.heavy = true; });
  addEventListener('mouseup', (e) => { if (e.button === 0) hold.claw = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('click', () => { audio.start(); if (!panelOpen()) capture(); });

  // ---- Keys -------------------------------------------------------------------
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code in MOVE || e.code in LOOK || GO.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    audio.start();
    if (e.code === 'F9' && e.shiftKey) { debug = !debug; return; }
    if (e.code === 'KeyM') { $('mute').hidden = !audio.toggle(); return; }
    if (e.code === 'Escape') { if (started && performance.now() - lostLockAt > 300) setPaused(!paused); return; }
    if (GO.includes(e.code) && panelOpen()) { if (e.target && e.target.tagName === 'BUTTON' && e.code !== 'KeyE') return; advance(); return; }
    held.add(e.code);
    if (e.code === 'KeyF') taps.howl = true; if (e.code === 'KeyR') taps.rush = true; if (e.code === 'KeyX') taps.stance = true; if (e.code === 'KeyQ') taps.dodge = true; if (e.code === 'KeyT') taps.change = true; if (e.code === 'KeyN') swap();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  const away = () => { letGo(); if (started && playing()) setPaused(true); };
  addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  function letGo() { held.clear(); for (const k in hold) hold[k] = false; stick.id = looker.id = null; stick.dx = stick.dy = 0; }
  function setPaused(v) { if (!playing()) return; paused = v; letGo(); if (v) release(); }

  // ---- Touch: left thumb walks, right thumb looks, buttons for the rest --------
  let touchOn = false;
  function useTouch() { if (touchOn) return; touchOn = view.touch = true; $('touch').hidden = false; document.body.classList.add('touch'); }
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault(); useTouch(); audio.start(); if (panelOpen()) return;
    for (const t of e.changedTouches) if (t.clientX < innerWidth * 0.42 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); else if (looker.id === null) Object.assign(looker, { id: t.identifier, x: t.clientX, y: t.clientY });
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) { let x = (t.clientX - stick.x) / 54, y = (t.clientY - stick.y) / 54; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.dx = m < 0.18 ? 0 : x; stick.dy = m < 0.18 ? 0 : y; }
      else if (t.identifier === looker.id) { cam.look((t.clientX - looker.x) * 0.0062, (t.clientY - looker.y) * 0.0044); looker.x = t.clientX; looker.y = t.clientY; }
    }
  }, { passive: false });
  const lift = (e) => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.dx = stick.dy = 0; } if (t.identifier === looker.id) looker.id = null; } };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
  for (const b of document.querySelectorAll('#touch button')) {
    const k = b.dataset.k, on = (e) => { e.preventDefault(); audio.start(); b.classList.add('on'); if (k === 'pause') setPaused(true); else if (k in hold) hold[k] = true; else taps[k] = true; }, off = (e) => { e.preventDefault(); b.classList.remove('on'); if (k in hold) hold[k] = false; };
    b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off); b.addEventListener('touchcancel', off);
  }
  if (coarse) useTouch();

  // ---- Panels -------------------------------------------------------------------
  /* Enter, E, Space, a click or a tap on whichever panel is up. The short delay stops an
   * attack at the moment of death from skipping the panel. */
  function advance(where) {
    if (performance.now() - panelAt < (started && !paused ? 700 : 120)) return;
    if (!started) { started = true; begin(where || 'night'); } else if (paused) paused = false; else if (s.over) begin(where || 'night');
    acc = 0; capture();
  }
  function begin(where) { s = fresh(where === 'day' ? { mode: 'day', form: 'man' } : {}); view.F.reset(); cam.snap(s); hintT = 14; }
  /* Day and night at any moment, with you where you are. */
  function swap() { if (panelOpen() || s.player.rage) return; const p = s.player, n = fresh({ mode: s.mode === 'day' ? 'night' : 'day' }); n.player = Object.assign(n.player, { x: p.x, y: p.y, z: p.z, px: p.x, py: p.y, pz: p.z, heading: p.heading, size: p.size, growth: p.growth }); WW.become(n, p.form); s = n; }
  for (const el of document.querySelectorAll('.panel')) el.addEventListener('click', (e) => { audio.start(); const b = e.target.closest('button'); advance(b ? b.dataset.start : undefined); });
  document.addEventListener('touchstart', () => { useTouch(); }, { passive: true, once: true });
  for (const [id, f] of [['change', () => { taps.change = true; }], ['swap', swap]]) $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.start(); f(); });
  const KEYS = [['WASD', 'walk upright'], ['Shift', 'run on all fours'], ['Space', 'jump, hold for a high leap'], ['Click', 'claw'], ['Right click', 'heavy bite'], ['Q', 'dodge'], ['E', 'eat the fallen'], ['Run at a wall', 'climb it']], MAN = [['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['T', 'become the wolf']];
  let hintKey = '';
  function panels() {
    const want = !started ? 'title' : paused ? 'pause' : s.over ? 'end' : '';
    if (want !== shown) {
      for (const el of document.querySelectorAll('.panel')) el.hidden = el.id !== want; $('tools').hidden = want !== 'title' && want !== 'pause'; if (want) release(); shown = want; panelAt = performance.now();
      if (want === 'end') { const q = s.score, dead = s.over.why === 'dead', c = q.counts, top = best.v, rec = q.points > top; if (rec) best.v = q.points; $('endhead').textContent = dead ? 'They killed the wolf.' : 'Dawn. The night is over.'; $('endscore').textContent = q.points + (rec ? ', your best night' : ', best ' + top); $('endlist').replaceChildren(...[['people', c.person], ['guards', c.guard], ['animals', ['cow', 'deer', 'boar', 'hare', 'bird', 'squirrel', 'owl'].reduce((n, k) => n + (c[k] || 0), 0)], ['bosses', c.boss], ['escapes', c.lost], ['longest chain', q.best]].flatMap(([k, n]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: n || 0 })])); }
    }
    const quiet = panelOpen(), l = s.player.form === 'wolf' ? KEYS : MAN, key = quiet || touchOn ? '' : s.player.form; if (key !== hintKey) { hintKey = key; if (key) { hintT = Math.max(hintT, 12); $('hint').replaceChildren(...l.map(([k, t]) => { const d = document.createElement('span'); d.append(Object.assign(document.createElement('b'), { textContent: k }), ' ' + t); return d; })); } } $('hint').classList.toggle('on', !!key && hintT > 0);
    $('corner').hidden = quiet; $('change').textContent = (s.player.form === 'wolf' ? 'Become a man' : 'Become the wolf') + (touchOn ? '' : '  T'); $('swap').textContent = (s.mode === 'day' ? 'Make it night' : 'Make it day') + (touchOn ? '' : '  N'); if (touchOn) $('touch').hidden = quiet;
  }

  function input() {
    if (bot) return bot(s);
    let side = stick.dx, ahead = -stick.dy; for (const k of held) if (MOVE[k]) { side += MOVE[k][0]; ahead += MOVE[k][1]; }
    const [x, y] = cam.steer(side, ahead), still = !side && !ahead;
    const h = (...k) => k.some((c) => held.has(c)); return { x, y, run: h('ShiftLeft', 'ShiftRight') || hold.run, jump: h('Space') || hold.jump, use: h('KeyE') || hold.use, drop: h('KeyC') || hold.drop, attack: taps.attack, heavy: taps.heavy, dodge: taps.dodge, change: taps.change, stance: taps.stance, howl: taps.howl, rush: taps.rush, claw: hold.claw, aim: still ? cam.yaw : Math.atan2(y, x) };
  }
  const STOP = { hit: 0.045, hurt: 0.05, snatch: 0.05 }; // blows hold still for a moment
  function tick() {
    sim.step(s, input()); for (const k in taps) taps[k] = false;
    for (const f of s.fx) if (STOP[f.k]) freeze = STOP[f.k];
    audio.hear(s, cam.yaw); view.onFx(s.fx, s);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000 || 0, dt = Math.min(0.1, raw); last = now;
    const run = started && !paused;
    if (run) {
      hintT -= dt;
      let lx = 0, ly = 0; for (const k of held) if (LOOK[k]) { lx += LOOK[k][0]; ly += LOOK[k][1]; }
      if (!touchOn && !locked() && mouse.on && !lx) { const e = Math.abs(mouse.x - 0.5) * 2; if (e > 0.84) lx = Math.sign(mouse.x - 0.5) * (e - 0.84) / 0.16; } // the free mouse has run out of window
      cam.look(lx * 2.3 * dt, ly * 1.3 * dt);
      if (freeze > 0) freeze -= dt;
      else { acc += dt * (debug && held.has('Equal') ? 6 : 1); while (acc >= sim.DT) { acc -= sim.DT; tick(); if (freeze > 0) { acc = 0; break; } } }
    }
    view.follow = !locked() || !!s.player.rage || !!bot;
    view.draw(s, run ? Math.min(1, acc / sim.DT) : 1, run ? dt : 0, raw, panelOpen());
    panels(); drawDebug();
  }

  // ---- Debug: ?debug or Shift+F9 ------------------------------------------------
  function drawDebug() { const el = $('debug'); el.hidden = !debug; if (!debug) return; const p = s.player, c = view.G.counts; el.textContent = [`${view.fps.toFixed(0)} fps at ${(view.scale * 100).toFixed(0)}%   ${(c.mesh / 1000).toFixed(0)}k fixed, ${c.caps} near, ${c.low} far, ${c.boxes} boxes`, `at ${p.x | 0}, ${p.y | 0}, ${p.z | 0} up   ${p.state}${p.ground ? '' : ' in the air'}   speed ${p.speed.toFixed(0)}`, `growth ${p.growth}, size ${p.size + 1}`, geo.placeName(p.x, p.y)].join('\n'); }

  // ---- When the page is updated while you play, the game waits where it was ------
  const hot = window.claude && window.claude.hot;
  function restore(d) { const g = d && d.game; if (!g || g.v !== sim.VERSION || !g.player || started) return; s = Object.assign(fresh(), g, { fx: [] }); WW.mod.crowd.parts(s); started = true; paused = playing(); acc = 0; cam.snap(s); }
  try { if (hot) { hot.snapshot(() => (started && !s.over ? { game: s } : {})); if (hot.ready) hot.ready(restore); else restore(hot.data); } } catch (e) { /* opened as a plain page */ }

  // For the automated browser run: a scripted player, and time without drawing.
  WW.game = { view, get state() { return s; }, set state(v) { s = v; }, get started() { return started; }, get paused() { return paused; }, set bot(f) { bot = f; }, begin(where) { started = true; paused = false; begin(where || 'night'); }, swap, run(secs) { for (let i = 0; i < secs * 60; i++) tick(); return s.over; } };
  requestAnimationFrame(frame);
})();
