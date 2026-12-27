/* Keyboard, the 60 Hz clock, panels, and the hidden debug mode. */
(function () {
  const { sim, render, audio, CONFIG: C } = WW;
  const $ = (id) => document.getElementById(id);
  const canvas = $('game'), g = canvas.getContext('2d');
  const view = { w: 0, h: 0, dpr: 1 };
  let s = sim.newGame((Date.now() & 0x7fffffff) || 1);
  let started = false, paused = false, freeze = 0, acc = 0, last = 0, panelAt = 0, shown = '';
  let debug = /[?&]debug\b/.test(location.search);
  const held = new Set(), taps = { lunge: false, use: false, next: false };

  function resize() {
    view.w = innerWidth; view.h = innerHeight; view.dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(view.w * view.dpr); canvas.height = Math.round(view.h * view.dpr);
  }
  addEventListener('resize', resize); resize();

  const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const GO = ['Enter', 'NumpadEnter', 'Space', 'KeyE'];

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code in MOVE || GO.includes(e.code) || e.code === 'KeyF') e.preventDefault();
    if (e.repeat) return;
    audio.start();
    if (e.code === 'F9' && e.shiftKey) { debug = !debug; return; }
    if (debug && /^Digit[1-8]$/.test(e.code)) { s = sim.skipTo(s, PHASES[+e.code[5] - 1]); started = true; paused = false; hint(); return; }
    if (e.code === 'KeyM') { $('mute').hidden = !audio.toggle(); return; }
    if (e.code === 'Escape') { if (started) setPaused(!paused); return; }
    if (GO.includes(e.code) && panelOpen()) { advance(); return; }
    held.add(e.code);
    if (e.code === 'Space') taps.lunge = true;
    if (e.code === 'KeyE') taps.use = true;
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); if (started && playing()) setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { held.clear(); if (started && playing()) setPaused(true); } });
  addEventListener('pointerdown', () => { audio.start(); if (panelOpen()) advance(); });

  const playing = () => !['page', 'dead', 'end'].includes(s.phase);
  const panelOpen = () => !started || paused || !playing();
  function setPaused(v) { if (!playing()) return; paused = v; held.clear(); }

  /* Enter, E, Space or a click on whichever panel is up. The short delay stops a
   * lunge at the moment of death from skipping the panel. */
  function advance() {
    if (performance.now() - panelAt < 700) return;
    if (!started) { started = true; hint(); }
    else if (paused) paused = false;
    else if (s.phase === 'page') taps.next = true;
    else if (s.phase === 'dead') { s = sim.retry(s); hint(); }
    else if (s.phase === 'end') { s = sim.newGame((Date.now() & 0x7fffffff) || 1); hint(); }
    acc = 0;
  }

  // ---- Controls strip: only the keys that matter now, for a few seconds ----
  const HINTS = { day: ['WASD or arrows: walk', 'E: talk, use', 'Esc: pause', 'M: sound'], dusk: ['WASD: keep moving', 'Shift: hold to resist'], night: ['WASD: run', 'Space: lunge', 'E: feed', 'F: hold to follow scent'] };
  let hintFor = '', hintT = 0;
  function hint() { hintFor = ''; }

  function panels() {
    const want = !started ? 'title' : paused ? 'pause' : playing() ? '' : s.phase;
    if (want !== shown) {
      for (const el of document.querySelectorAll('.panel')) el.hidden = el.id !== want;
      if (want === 'page') $('lines').replaceChildren(...s.page.map((l) => Object.assign(document.createElement('p'), { textContent: l.text })));
      if (want === 'end') $('ending').textContent = s.ending.text;
      shown = want; panelAt = performance.now();
    }
    const quiet = panelOpen(), o = quiet ? null : sim.objective(s);
    set($('objective'), o ? o.text : '');
    set($('caption'), !quiet && s.caption ? s.caption.text : '');
    const strip = $('hint');
    if (!quiet && s.phase !== hintFor) { hintFor = s.phase; hintT = HINTS[s.phase] ? 9 : 0; if (hintT) strip.replaceChildren(...HINTS[s.phase].map((h) => Object.assign(document.createElement('span'), { textContent: h }))); }
    strip.classList.toggle('on', !quiet && hintT > 0);
  }
  function set(el, t) { if (t) el.textContent = t; el.classList.toggle('on', !!t); }

  function input() {
    let x = 0, y = 0;
    for (const k of held) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
    return { x: Math.sign(x), y: Math.sign(y), resist: held.has('ShiftLeft') || held.has('ShiftRight'), scent: held.has('KeyF'), lunge: taps.lunge, use: taps.use, next: taps.next };
  }

  function sounds() {
    const p = s.player;
    for (const f of s.fx) {
      const near = f.x === undefined ? 1 : Math.max(0, 1 - Math.hypot(f.x - p.x, f.y - p.y) / 640);
      if (f.k === 'beat') audio.play('beat', f.power);
      else if (f.k === 'bell') audio.play('bell', 1);
      else if (f.k === 'cough' || f.k === 'hum') audio.play(f.k, near * near);
      if (f.k === 'hit') freeze = 0.055; else if (f.k === 'hurt') freeze = 0.05; else if (f.k === 'smash') freeze = 0.04;
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
    const run = started && !paused;
    if (run) {
      hintT -= dt;
      if (freeze > 0) freeze -= dt;
      else {
        acc += dt * (debug && held.has('Equal') ? 6 : 1);
        while (acc >= sim.DT) {
          acc -= sim.DT;
          sim.step(s, input());
          taps.lunge = taps.use = taps.next = false;
          sounds(); render.onFx(s.fx, s);
          if (freeze > 0) { acc = 0; break; }
        }
      }
    }
    render.draw(g, s, run ? Math.min(1, acc / sim.DT) : 1, run ? dt : 0, view);
    panels();
    drawDebug();
  }

  // ---- Debug: ?debug or Shift+F9 ------------------------------------------
  const PHASES = ['day', 'dusk', 'night', 'dawn', 'morning', 'page', 'evening', 'end'];
  function drawDebug() {
    const el = $('debug'); el.hidden = !debug;
    if (!debug) return;
    const p = s.player, k = WW.town.townKnows(s.events);
    el.textContent = [
      `phase ${s.phase}  ${s.t.toFixed(1)} s   try ${s.attempts}`,
      `hunger ${p.hunger.toFixed(1)}${p.frenzy ? '  FRENZY ' + p.frenzy.t.toFixed(1) : ''}`,
      `growth ${p.points} pts, size ${p.size}   health ${p.hp}/${C.health.max[p.size - 1]}`,
      `clothes ${p.clothes}   r ${p.r.toFixed(0)}${p.wedged ? ' wedged' : ''}   speed ${Math.hypot(p.vx, p.vy).toFixed(0)}${p.onTrail ? ' on trail' : ''}`,
      `fear ${WW.town.fear(k)}   suspicion ${WW.town.suspicion(k)}`,
      `watch ${s.watchmen.map((w) => w.mode).join(', ')}`,
      '', ...s.events.slice(-7).map((e) => `${e.phase} ${e.t}: ${e.type} ${e.who || e.victim || e.cow || e.stall || ''}${e.who && e.victim ? ' > ' + e.victim : ''}`),
      '', PHASES.map((q, i) => `${i + 1} ${q}`).join('  '), 'hold = to run at 6x',
    ].join('\n');
  }

  // For the automated browser run. Read-only by convention.
  WW.game = { get state() { return s; }, get started() { return started; }, get paused() { return paused; } };
  requestAnimationFrame(frame);
})();
