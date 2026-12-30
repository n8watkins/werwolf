/* Mouse, keys, gamepad and touch, the 60 Hz clock, the panels and settings, and the hidden debug mode. */
(function () {
  /* The menu answers before there is a town. Until open() has been here, `view` and `s` are only stand-ins: nothing of them is drawn and nothing of them is played. What is chosen meanwhile waits in `wanted`. */
  const SEED = 7, { sim, audio, geo, CONFIG: C } = WW, $ = (id) => document.getElementById(id), canvas = $('game'), panelsAll = document.querySelectorAll('.panel');
  let view = { F: {}, device: 'key', map: true, stick: null, lost: false, resize() {}, hud: { tell() {} }, teach: { again() {} } }, s = { player: {}, night: { t: 0 }, fx: [] }, cam = null, opened = false, broken = false; const PAD = { dead: 0.16, turn: 3.0, tip: 1.9 }; // the sticks: where they start, and how fast they turn the view
  const coarse = matchMedia('(pointer: coarse)').matches, fresh = (o) => { const q = sim.newGame((Date.now() & 0x7fffffff) || 1, Object.assign({ mode: 'night', form: 'wolf' }, K.opt(free ? WW.menu.wolf() : run), free ? { build: WW.menu.build(), monster: WW.menu.monster() } : null, o)); if (free) q.free = 1; return q; };
  /* Kept between visits when the browser allows it, and while the page is open when it does not. */
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* not allowed here */ } } };
  const set = Object.assign({ speed: 1, invert: false, fov: C.camera.fov, map: true, still: null, ledges: true, signs: false, voices: true }, store.get('werwolf-set', {})), less = matchMedia('(prefers-reduced-motion: reduce)'), still = () => (set.still === null ? less.matches : !!set.still); // still: null does as the system asks
  if (less.addEventListener) less.addEventListener('change', () => apply(true));
  /* One night follows from the last (WW.keep, story.js). run is what goes with him, kept by itself at the end of every night and at every step of the story. What he has lost of his son is kept at once, and never
   * comes back, not from a second page left open either: only "Begin again" gives it back (anew). Perkin's lane is a scene of its own, to be played more than once: nothing of it is kept. */
  const I = WW.instincts, K = WW.keep, RUN = 'werwolf-kept', OLD = 'werwolf-lost' /* all that was kept before there was RUN: it is an older entry like any other */, kept = () => { let t = null; try { t = localStorage.getItem(RUN) || localStorage.getItem(OLD); } catch (e) { /* not allowed here */ } return K.read(t); };
  let free = false; // a free hunt (menu.js): the wolf he has chosen, and nothing of it is kept
  let { run, bad } = kept(); const keep = (q, anew) => { if (free) return; if (anew) try { localStorage.removeItem(RUN); localStorage.removeItem(OLD); } catch (e) { /* not allowed here. Where it is only full, there is room now */ } run = Object.assign({}, q, { lost: anew ? 0 : Math.max(q.lost, run.lost, kept().run.lost) }, I && !anew ? { instincts: [run, kept().run].reduce((v, o) => I.join(v, o.instincts), q.instincts || I.blank()) } : null); store.set(RUN, run); };
  let wanted = ''; const bodies = () => [view.F.body, view.F.man].filter(Boolean), there = () => opened && bodies().every((b) => b.ready) && (!view.F.folk || view.F.folk.ready); // what was chosen before the wolf and the man had their bodies, on the title or ('back') on the pause page after a lost picture: it begins by itself once they are there
  let started = false, paused = false, sub = '', from = '', freeze = 0, acc = 0, last = 0, panelAt = 0, shown = '', debug = /[?&]debug\b/.test(location.search), lostLockAt = -9999, bot = null, upright = false;
  // held: keys that count now. down: keys a finger is on, also while a panel is up. taps: pressed since the last step, so that a press shorter than a picture is not lost
  const held = new Set(), down = new Set(), taps = { jump: false, use: false, drop: false, attack: false, heavy: false, dodge: false, change: false, stance: false, howl: false, rush: false, hunt: false, lock: false, left: false, right: false }, mouse = { x: 0.5, on: false }, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, looker = { id: null, x: 0, y: 0 }, hold = { jump: false, run: false, use: false, drop: false, claw: false, bite: false }, pad = { x: 0, y: 0, lx: 0, ly: 0, was: [], jump: false, run: false, use: false, drop: false, claw: false, bite: false, on: false };

  function resize() { view.inset = null; view.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); if (window.visualViewport) visualViewport.addEventListener('resize', resize); resize();

  const MOVE = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] }, LOOK = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, GO = ['Enter', 'NumpadEnter', 'Space', 'KeyE'];
  const LANE = /[?&]lane\b/.test(location.search), ended = () => !!s.over || !!s.lane && s.lane.phase === 'end', ask = new URLSearchParams(location.search), PART = WW.story && WW.story.parts[ask.get('part')] ? ask.get('part') : ''; // ?lane: Enter begins Perkin's lane. ?part=evening&step=goat: Enter begins that part of the story, at that step
  WW.story.shows = null; const FILM = { stays: 6 }; // the dark picture that waits for a film (WW.story.film), and the seconds it stands
  const playing = () => !ended(), panelOpen = () => !started || paused || !playing() || !!sub || !!WW.story.shows, locked = () => document.pointerLockElement === canvas, device = (d) => { if (view.device !== d) { view.device = d; document.body.dataset.with = d; } };

  // ---- Settings ------------------------------------------------------------------
  function apply(quiet) { C.camera.fov = set.fov; C.climb.ledges = set.ledges ? 1 : 0; document.querySelector('#settings [data-do=ledges]').textContent = set.ledges ? 'Ledges' : 'Old way'; view.map = set.map; WW.signs = !!set.signs; WW.still = still(); document.body.classList.toggle('still', WW.still); $('speed').value = set.speed; $('fov').value = set.fov; $('speedis').textContent = (+set.speed).toFixed(1); $('fovis').textContent = set.fov + '°'; for (const [k, v] of [['invert', set.invert], ['map', set.map], ['sound', !audio.isMuted()], ['voices', set.voices], ['still', still()], ['signs', set.signs]]) document.querySelector(`#settings [data-do=${k}]`).textContent = v ? 'On' : 'Off'; if (WW.voice) WW.voice.on = set.voices; $('mute').hidden = !audio.isMuted(); if (!quiet) store.set('werwolf-set', set); }
  const near = (v, a, b, n) => +Math.max(a, Math.min(b, v)).toFixed(n), change = { speed: (n) => { set.speed = near(+set.speed + n * 0.1, 0.3, 3, 1); }, fov: (n) => { set.fov = near(+set.fov + n, 50, 80, 0); } };
  for (const id of ['speed', 'fov']) $(id).addEventListener('input', (e) => { set[id] = +e.target.value; apply(); });
  let sure = false, asked = -9999; // Begin again asks once. An answer comes at least CALM ms after the last press: whoever is still hammering a button from the fight has not read the question
  const CALM = 700;
  const DO = {
    again: () => { if (WW.menu && shown === 'title') { WW.menu.ask(); return; } const now = performance.now(), calm = now - asked > CALM; asked = now; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); /* or Enter, which goes on, would press this button */ if (sure && calm) { advance('anew'); return; } sure = true; offer(); },
    change: () => after(() => { taps.change = true; }), swap: () => after(swap), // Become a man, make it day: at the PC they are pressed or stand here, and nothing on the screen speaks of them
    leave: () => { WW.story.shows = null; begin('night'); resume(); }, go: () => advance(), keys: () => openKeys(), back: () => closeKeys(), teach: () => { view.teach.again(); advance(); }, invert: () => { set.invert = !set.invert; apply(); }, map: () => { set.map = !set.map; apply(); }, sound: () => { audio.toggle(); apply(); }, voices: () => { set.voices = !set.voices; apply(); }, still: () => { set.still = !still(); apply(); }, ledges: () => { set.ledges = !set.ledges; apply(); }, signs: () => { set.signs = !set.signs; apply(); }, nights: () => copyNights(), upright: () => { upright = true; }, reload: () => location.reload(),
  };
  apply(true);
  const look = (dx, dy) => cam.look(dx * set.speed, (set.invert ? -dy : dy) * set.speed);

  // ---- Mouse. Captured when the browser allows it; when it does not, moving it still turns the view -----
  let wasLocked = false, everLocked = false, told = false, retry = 0;
  function capture() {
    if (touchOn || view.device === 'pad' || locked() || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here: the free mouse is used instead */ }
  }
  const release = () => { if (locked()) document.exitPointerLock(); };
  document.addEventListener('pointerlockchange', () => { if (wasLocked && !locked() && started && !paused && playing()) { setPaused(true); lostLockAt = performance.now(); } wasLocked = locked(); if (wasLocked) everLocked = true; });
  // Right after Escape the browser refuses for a second. Ask once more, but only where it has worked before
  document.addEventListener('pointerlockerror', () => { clearTimeout(retry); if (!everLocked && !told) { told = true; view.hud.tell('The mouse is free here. Hold it at the side of the picture to keep turning.', 6); } if (everLocked) { everLocked = false; retry = setTimeout(() => { if (!panelOpen()) capture(); }, 1400); } });
  addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / innerWidth; mouse.on = true; if (panelOpen() || touchOn) return;
    const lim = locked() ? 400 : 120, dx = Math.max(-lim, Math.min(lim, e.movementX || 0)), dy = Math.max(-lim, Math.min(lim, e.movementY || 0)); if (Math.abs(dx) + Math.abs(dy) > 2) device('key');
    look(dx * C.camera.mouse, dy * C.camera.mouse * 0.8);
  });
  document.addEventListener('mouseleave', () => { mouse.on = false; });
  /* One notch of the wheel is one enemy further. A pad under the fingers sends many small ones: they count together. */
  let wheel = 0, turned = 0; addEventListener('wheel', (e) => { if (panelOpen() || !s.player.lock) return; const now = performance.now(); if (now - turned > 300) wheel = 0; turned = now; wheel += e.deltaY; if (Math.abs(wheel) >= 60) { taps[wheel > 0 ? 'right' : 'left'] = true; wheel = 0; } }, { passive: true });
  canvas.addEventListener('mousedown', (e) => { if (touchOn || panelOpen()) return; device('key'); if (e.button === 0) taps.attack = hold.claw = true; else if (e.button === 2) taps.heavy = hold.bite = true; else if (e.button === 1) { e.preventDefault(); /* no scrolling sign under the pointer */ taps.lock = true; } });
  addEventListener('mouseup', (e) => { if (e.button === 0) hold.claw = false; else if (e.button === 2) hold.bite = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('click', () => { audio.start(); if (shown === 'film') { advance(); return; } /* the mouse stays caught under the dark picture */ skip(); if (!panelOpen()) capture(); });

  // ---- Keys -------------------------------------------------------------------
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || broken) return; const open = panelOpen(), k = e.code, b = e.target && e.target.tagName; down.add(k);
    if (!open && (k in MOVE || k in LOOK || GO.includes(k) || k === 'Tab')) e.preventDefault();
    if (open && k in LOOK && picking() && !sub) { e.preventDefault(); device('key'); roam(LOOK[k]); return; }
    const sets = open && (shown === 'pause' || shown === 'prefs'); if (e.repeat && !sets) return;
    audio.start(); if (!touchOn) device('key');
    if (k === 'F9' && e.shiftKey) { debug = !debug; return; }
    if (k === 'KeyM') { DO.sound(); return; } if (k === 'KeyV' && started) { DO.map(); return; }
    if (open && WW.menu && WW.menu.key(e)) return;
    if (sub === 'keys') { if (['KeyH', 'Tab', 'Escape', ...GO].includes(k)) { e.preventDefault(); closeKeys(); } return; }
    if (k === 'KeyH' || (k === 'Tab' && !open)) { openKeys(); return; }
    if (k === 'Escape') { if (started && performance.now() - lostLockAt > 300) { if (paused) advance(); else setPaused(true); } return; }
    if (open) {
      if (sets) { if (k === 'BracketLeft') change.speed(-1); if (k === 'BracketRight') change.speed(1); if (k === 'Minus') change.fov(-1); if (k === 'Equal') change.fov(1); if (k === 'KeyI') { DO.invert(); return; } if (k === 'KeyL' && started) { DO.teach(); return; } if (k === 'KeyO') { DO.still(); return; } if (k === 'KeyK') { DO.ledges(); return; } if (k === 'KeyJ') { DO.signs(); return; } apply(); }
      if (k === 'KeyN' && canDay()) { advance('day'); return; } if (k === 'KeyB' && canAnew()) { DO.again(); return; }
      if (k === 'KeyE' && b === 'BUTTON' && e.target.dataset.learn) { choose(e.target); return; }
      if (GO.includes(k)) { if (b === 'BUTTON' && k !== 'KeyE') return; e.preventDefault(); advance(); } return;
    }
    held.add(k); if (k === 'Space') taps.jump = true; if (k === 'KeyE') taps.use = true; if (k === 'KeyC') taps.drop = true;
    if (k === 'KeyF') taps.howl = true; if (k === 'KeyR') taps.rush = true; if (k === 'KeyX') taps.stance = true; if (k === 'KeyQ') taps.dodge = true; if (k === 'KeyT') { taps.change = true; if (before()) view.hud.tell('Tonight he is still only a man. Esc, if you want to hunt.', 5); } if (k === 'KeyG') taps.hunt = true; if (k === 'KeyN') swap();
  });
  addEventListener('keyup', (e) => { held.delete(e.code); down.delete(e.code); });
  const away = () => { letGo(); down.clear(); if (wanted === 'back') wanted = ''; /* it does not go on behind his back */ if (started && playing() && !paused) setPaused(true); };
  addEventListener('pagehide', () => diary('left')); addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });
  /* A panel comes up: nothing stays pressed but the run button on touch, which stays on until it is tapped. When the panel is gone, goOn() takes up the ways still held, so nobody has to press them anew. */
  const goOn = () => { for (const k of down) if (k in MOVE || k in LOOK || k === 'ShiftLeft' || k === 'ShiftRight') held.add(k); };
  function letGo() { held.clear(); for (const k in taps) taps[k] = false; for (const k in hold) if (k !== 'run') hold[k] = false; for (const b of document.querySelectorAll('#touch button')) b.classList.remove('on'); stick.id = looker.id = null; stick.dx = stick.dy = 0; }
  function setPaused(v) { if (!playing()) return; paused = v; wanted = ''; then = null; letGo(); if (v) release(); }
  let then = null; const after = (f) => { then = f; advance(); }; // what a button of the pause page does as soon as the game goes on
  const resume = () => { if (there()) { paused = false; acc = 0; capture(); if (then) { const f = then; then = null; panels(); f(); } } else wanted = 'back'; };

  // ---- Gamepad: looked at once a picture, and only once there is one ------------
  addEventListener('gamepadconnected', () => { pad.on = true; });
  function readPad(dt) {
    let q = null; try { for (const o of navigator.getGamepads()) if (o && o.connected && (!q || o.timestamp > q.timestamp)) q = o; } catch (e) { pad.on = false; return; } if (!q) { pad.x = pad.y = 0; pad.jump = pad.run = pad.use = pad.drop = pad.claw = pad.bite = false; return; }
    const ax = (i) => { const v = q.axes[i] || 0, a = Math.abs(v); return a < PAD.dead ? 0 : Math.sign(v) * (a - PAD.dead) / (1 - PAD.dead); }, down = (i) => { const b = q.buttons[i]; return !!b && (b.pressed || b.value > 0.4); }, hit = (i) => down(i) && !pad.was[i];
    const any = q.buttons.some((b) => b.pressed) || [0, 1, 2, 3].some((i) => Math.abs(ax(i)) > 0.2); if (any) { device('pad'); if (q.buttons.some((b) => b.pressed)) audio.start(); }
    if (panelOpen() && WW.menu && WW.menu.pad(hit, ax, dt)) { pad.x = pad.y = 0; pad.block = true; }
    else if (panelOpen()) { if (shown) $(shown).scrollTop += (ax(1) + ax(3)) * 700 * dt; const way = picking() && !sub && [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]].find((q) => hit(q[0])), on = hit(0) && picking() && !sub && document.activeElement; if (way) roam([way[1], way[2]]); else if (on && on.tagName === 'BUTTON') on.click(); else if (hit(0) || (hit(9) && !sub)) sub ? closeKeys() : advance(); else if (hit(1) && sub) closeKeys(); else if (hit(8)) sub ? closeKeys() : openKeys(); else if (hit(13) && canDay()) advance('day'); else if (hit(4) && canAnew()) DO.again(); pad.x = pad.y = 0; pad.jump = pad.run = pad.use = pad.drop = pad.claw = pad.bite = false; pad.block = true; }
    else {
      if (pad.block && !down(0)) pad.block = false; pad.x = ax(0); pad.y = ax(1); pad.jump = down(0) && !pad.block; pad.run = down(7); pad.drop = down(6); pad.use = down(5); pad.claw = down(2); pad.bite = down(3);
      if (hit(1)) taps.dodge = true; if (hit(11)) taps.lock = true; if (hit(4)) taps.hunt = true; if (hit(2)) taps.attack = true; if (hit(3)) taps.heavy = true; if (hit(10)) taps.stance = true; if (hit(15)) taps.howl = true; if (hit(12)) taps.change = true; if (hit(13)) swap(); if (hit(14)) DO.map(); if (hit(9)) setPaused(true); if (hit(8)) openKeys();
      const lx = ax(2), ly = ax(3); if (s.player.lock && Math.abs(lx) > 0.7) { if (!pad.flick) taps[lx > 0 ? 'right' : 'left'] = true; pad.flick = true; } else if (Math.abs(lx) < 0.3) pad.flick = false; if (!s.player.lock) look(lx * Math.abs(lx) * PAD.turn * dt, ly * Math.abs(ly) * PAD.tip * dt); else look(0, ly * Math.abs(ly) * PAD.tip * dt);
    }
    pad.was = q.buttons.map((b) => b.pressed || b.value > 0.4);
  }

  // ---- Touch: left thumb walks, right thumb looks, buttons for the rest. Run stays on until it is tapped again --------
  let touchOn = false;
  function useTouch() { if (touchOn) return; touchOn = true; device('touch'); view.touch = true; view.stick = stick; $('touch').hidden = panelOpen(); document.body.classList.add('touch'); $('top').append($('hint')); view.inset = null; }
  function thumb(t) { if (t.clientX < innerWidth * 0.42 && stick.id === null) Object.assign(stick, { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 }); else if (looker.id === null) Object.assign(looker, { id: t.identifier, x: t.clientX, y: t.clientY }); }
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault(); useTouch(); audio.start(); skip(); if (panelOpen()) return;
    for (const t of e.changedTouches) thumb(t);
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault(); if (panelOpen()) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== stick.id && t.identifier !== looker.id) thumb(t); // it was on the glass before the panel came: it goes on from where it is
      if (t.identifier === stick.id) { let x = (t.clientX - stick.x) / 54, y = (t.clientY - stick.y) / 54; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.dx = m < 0.18 ? 0 : x; stick.dy = m < 0.18 ? 0 : y; }
      else if (t.identifier === looker.id) { look((t.clientX - looker.x) * 0.0062, (t.clientY - looker.y) * 0.0044); looker.x = t.clientX; looker.y = t.clientY; }
    }
  }, { passive: false });
  const lift = (e) => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.dx = stick.dy = 0; } if (t.identifier === looker.id) looker.id = null; } };
  canvas.addEventListener('touchend', lift); canvas.addEventListener('touchcancel', lift);
  for (const b of document.querySelectorAll('#touch button')) {
    const k = b.dataset.k, on = (e) => { e.preventDefault(); audio.start(); b.classList.add('on'); if (k === 'pause') setPaused(true); else if (k === 'run') { hold.run = !hold.run; b.classList.toggle('lock', hold.run); } else if (k in hold) { hold[k] = true; if (k in taps) taps[k] = true; } else { taps[k] = true; if (k === 'attack') hold.claw = true; if (k === 'heavy') hold.bite = true; } }, off = (e) => { e.preventDefault(); b.classList.remove('on'); if (k in hold && k !== 'run') hold[k] = false; if (k === 'attack') hold.claw = false; if (k === 'heavy') hold.bite = false; };
    b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off); b.addEventListener('touchcancel', off);
  }
  if (coarse) useTouch();
  for (const b of document.querySelectorAll('[data-start=lane]')) b.hidden = !WW.lane;
  /* Where Enter goes from the title and the end page, and the button there that says so. */
  const has1 = () => !!WW.story.parts[WW.story.ORDER[0]].step, /* there is something in the first part */ next = () => (free && started ? 'free' : LANE && WW.lane || s.lane ? 'lane' : PART && !started ? 'story' : run.story || !started && K.any(run) ? 'on' : WW.menu && !started && has1() ? 'story' : 'night'), first = (id) => { const a = document.querySelector(`#${id} .first`), b = document.querySelector(`#${id} [data-start=${next()}]`); if (a === b) return; a.classList.remove('first'); b.classList.add('first'); b.append(a.querySelector('kbd')); };
  { const n = PART || WW.story.ORDER[0], b = document.querySelector('#title [data-start=story]'); if (!WW.menu) { b.textContent = WW.story.parts[n].title; first('title'); } }
  /* What the first page and the end page offer: to go on where he is, or a night; and to begin again while there is something to forget. In the middle of the story there is no way past it. */
  const canAnew = () => (shown === 'title' || shown === 'end' && !s.lane && !free) && K.any(run), canDay = () => !free && shown === 'title' ? !run.story || early() : shown === 'end' && !run.story;
  /* Before the curse he is only a man. Whoever would rather hunt can leave that part, on the title and on the pause page, and it can be begun again. */
  const early = () => !!run.story && run.story.part === WW.story.ORDER[0], before = () => !!s.story && s.story.part === WW.story.ORDER[0];
  function offer() {
    const any = K.any(run), T = !!run.story; for (const [id, on] of WW.menu ? [['end', T]] : [['title', any], ['end', T]]) { const q = (k) => document.querySelector(`#${id} [data-${k}]`); q('start=on').hidden = !on; const free = id === 'title' && early(); q('start=night').hidden = on && !free; q('start=day').hidden = T && !free; q('do=again').hidden = !any || id === 'end' && !!s.lane; $(id + 'anew').textContent = sure ? 'Forget everything he did?' : 'Begin again'; }
    $('leave').hidden = !before(); if (WW.menu) { WW.menu.offer(); return; }
    document.querySelector('#title [data-start=story]').hidden = !PART && (T || !WW.story.parts[WW.story.ORDER[0]].step); // the first part has its button as soon as there is something in it
    $('help').hidden = any; $('kept').hidden = !any && !bad; $('kept').textContent = any ? K.says(run) : bad ? 'What was kept of your last nights cannot be read. It begins anew.' : '';
  }
  /* What menu.js may ask and do. */
  if (WW.menu) WW.menu.join({ advance, home, first: next, store, open: (k) => { from = 'panel'; sub = k; panels(); }, close: () => closeKeys(), begin: (k) => { sub = ''; panelAt = -9999; if (started) { started = paused = false; } advance(k); }, hear: () => audio.start(), get run() { return run; }, get bad() { return bad; }, get early() { return early(); }, get shown() { return shown; }, get started() { return started; }, get free() { return free; }, get waits() { return !!wanted && !started; }, get touch() { return touchOn; }, lead: () => run.lead && WW.MARKS && WW.MARKS[run.lead.mark] });
  offer();

  // ---- Panels -------------------------------------------------------------------
  /* Enter, E, Space, A, a click or a tap on whichever panel is up. The short delay stops an
   * attack at the moment of death from skipping the panel. */
  function advance(where) {
    if (broken) return; if (sub && !started) { closeKeys(); return; }
    if (started && !paused && !sub && sunrise()) { skip(); return; } if (performance.now() - panelAt < (started && !paused ? 700 : 120)) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (WW.story.shows && started && !paused && !sub) { WW.story.shows = null; capture(); return; } const to = where || next(); if (started && paused) return resume(); if (!started && !there()) { wanted = to; WW.hurry = true; /* nothing else matters now: see work() in js/hero.js */ if (!WW.menu) document.querySelector('#title .go').textContent = 'One moment.'; } else if (!started) { started = true; begin(to); } else if (ended()) begin(to);
    acc = 0; capture();
  }
  function begin(where, part) {
    free = where === 'free'; if (where === 'anew') { keep(K.blank(), true); where = WW.menu && has1() ? 'story' : 'night'; } else if (where !== 'lane' && !free) { const q = kept().run; if (q.n > run.n || q.n === run.n && (q.before.length > run.before.length || I && q.instincts.has.length > run.instincts.has.length)) run = Object.assign(q, { lost: Math.max(q.lost, run.lost) }); } /* he has gone on in a second page */ const on = where === 'on', T = run.story; if (on) where = T ? 'story' : run.day ? 'day' : 'night'; sure = false;
    if (free) s = fresh(WW.menu.day() ? { mode: 'day', form: 'man', at: 'home' } : null); else if (where === 'lane') s = WW.lane.start(SEED); else if (where === 'story') { const name = on ? T.part : part || PART || WW.story.ORDER[0]; s = WW.story.begin(name, Object.assign({ seed: SEED }, opens(name) ? null : K.opt(run), on ? { step: T.step, seen: T.seen } : { step: part ? '' : ask.get('step') })); mark(); } else { keep(Object.assign({}, run, { day: where === 'day' ? 1 : 0, story: null })); const V = s.lane && Object.assign({ last: '', n: {} }, run.voice, { wait: WW.tempt.REST }); /* the voice has just spoken in the lane */ const asks = where === 'day' && !!WW.lead && !run.lead && run.n > 1; /* he has played a night and heard of nobody */ s = fresh(Object.assign(where === 'day' ? { mode: 'day', form: 'man', at: asks ? 'market' : 'home' } : {}, V ? { voice: V } : null)); if (asks) WW.lead.meet(s); }
    view.F.reset(); view.fresh(); cam.snap(s);
  }
  /* Back to the menu, from the pause page and from the end. A night left early counts as it does when the page is closed. */
  function home() { diary('left'); free = started = paused = false; sub = wanted = ''; WW.story.shows = null; s = fresh(); view.F.reset(); view.fresh(); cam.snap(s); if (!run.story && !K.any(run)) bad = false; panels(); }
  /* The first part of the story lies before the first night: nothing of the nights goes into it, and nothing out of it. */
  const opens = (name) => name === WW.story.ORDER[0];
  /* Where he is in the story, kept at every step of it, and in every part but the first one also whom he has killed on the way there and what he has become. If he dies in a part, he goes back to the step, and what he did in it is
   * undone: seen is a copy, or it would go on with him. A part with nothing in it yet is not kept, because nothing would ever lead out of it. */
  const mark = () => { const T = s.story, P = WW.story.parts[T.part]; if (!P.step && !P.done) return; keep(Object.assign({}, run, opens(T.part) ? null : Object.assign(K.after(s), { n: run.n, day: run.day }), { story: T.end ? null : { part: T.part, step: T.step, seen: Object.assign({}, T.seen) } })); };
  /* Dawn in a part that is a night counts like any other. If the part is done by then the next one follows, and if it is not he stands at the same step in the next night. */
  const dawned = (s) => { const P = WW.story.parts[s.story.part], n = WW.story.after(s.story.part); return !P.done || !P.done(s) ? run.story : n ? { part: n, step: '', seen: {} } : null; };
  function openKeys() { if (sub) return; from = !panelOpen() ? 'play' : 'panel'; if (from === 'play') setPaused(true); sub = 'keys'; if (WW.menu && !started) panels(); }
  function closeKeys() { sub = ''; if (from === 'play' && paused) resume(); if (WW.menu && !started) panels(); /* at once: the next key is for the page he goes to */ }
  /* Day and night at any moment, with you where you are. */
  function swap() { if (panelOpen() || s.lane || s.story) return; diary('left'); keep(Object.assign(K.after(s), { day: s.mode === 'day' ? 0 : 1 })); const p = s.player, n = fresh({ mode: s.mode === 'day' ? 'night' : 'day' }); Object.assign(n.player, { x: p.x, y: p.y, z: p.z, px: p.x, py: p.y, pz: p.z, heading: p.heading }); WW.become(n, p.form); s = n; view.fresh(true); }
  for (const el of panelsAll) el.addEventListener('click', (e) => { audio.start(); const b = e.target.closest('button'); if (WW.menu && WW.menu.click(b, el)) return; if (b && b.dataset.learn) { choose(b); return; } if (!b && el.id === 'end' && picking()) return; /* a click beside the cards does not pass them by */ if (b && b.dataset.do) { DO[b.dataset.do](); return; } if (!b && (el.id === 'keys' || el.id === 'turn' || e.target.closest('.set, .nights, #learn, #end > div > :last-child'))) return; advance(b ? b.dataset.start : undefined); });
  document.addEventListener('touchstart', () => { useTouch(); }, { passive: true, once: true });
  for (const [id, f] of [['change', () => { taps.change = true; }], ['swap', swap]]) { $(id).addEventListener('mousedown', (e) => e.preventDefault()); $(id).addEventListener('click', (e) => { e.stopPropagation(); audio.start(); f(); e.currentTarget.blur(); }); }

  WW.can = { stance: 1, howl: 1 }; // rush joins when it works
  const LIST = [ // what it does, the keys, the gamepad, the finger. The fifth is a name in WW.can: shown once that is true. A line of one word is the heading of those that follow
    ['To move'], ['Walk', 'W A S D', 'Left stick', 'Left thumb'], ['Look round', 'Mouse or arrows', 'Right stick', 'Right thumb'], ['Sprint', 'Hold Shift', 'Hold RT', 'Run: stays on'], ['Short hop', 'Tap Space', 'Tap A', 'Tap Jump'], ['High leap', 'Hold Space', 'Hold A', 'Hold Jump'], ['Leap at small prey', 'Space, on gold', 'A, on gold', 'Jump, on gold'], ['Climb', 'Run at a wall', 'Run at a wall', 'Run at a wall'], ['Hanging: on up, or down', 'Space, or S', 'A, or stick back', 'Jump, or pull back'], ['Creep, let go of a wall', 'C', 'LT', 'Creep'], ['Stand up or drop down', 'X', 'Press the left stick', '', 'stance'],
    ['To fight'], ['Claw, three in a row', 'Click', 'X', 'Claw'], ['Charge: lunge, spin or slam', 'Hold click', 'Hold X', 'Hold Claw'], ['Bite and hold', 'Right click', 'Y', 'Bite'], ['Shake who you hold', 'Click', 'X', 'Claw'], ['Throw who you hold', 'Move and click', 'Move and X', 'Move and Claw'], ['Dash, nothing hits you', 'Q', 'B', 'Dash'], ['Lock on, let go', 'Middle mouse', 'Press the right stick', 'Lock'], ['The next enemy', 'Mouse wheel', 'Flick the right stick', ''],
    ['To hunt'], ['Hunt, on and off', 'G', 'LB', 'Hunt'], ['Howl', 'F', 'D-pad right', 'Howl', 'howl'], ['Eat what is down', 'E', 'RB', 'Eat'], ['Drag them by the leg', 'Hold E', 'Hold RB', 'Hold Eat'], ['Grab somebody', 'E', 'RB', 'Eat'], ['Speak out of the dark', 'E', 'RB', 'Speak'], ['Shake who is in your jaws', 'Hold right click', 'Hold Y', 'Hold Bite'], ['Blood rush', 'R', '', '', 'rush'],
    ['As Tom'], ['Talk, and listen', 'E', 'RB', 'Talk'], ['Change shape', 'T', 'D-pad up', 'Under Pause'], ['Day or night', 'N', 'D-pad down', 'Under Pause'],
    ['Always'], ['Map', 'V', 'D-pad left', 'Under Pause'], ['Sound', 'M', '', 'Under Pause'], ['Pause', 'Esc', 'Start', 'Pause'], ['These keys', 'H or Tab', 'Back', 'Under Pause'],
  ];
  const node = (n, t, c) => Object.assign(document.createElement(n), { textContent: t, className: c || '' });
  function listKeys() { const i = { key: 1, pad: 2, touch: 3 }[view.device]; $('keylist').replaceChildren(...LIST.filter((l) => l.length < 2 || l[i] && (!l[4] || (WW.can && WW.can[l[4]]))).map((l) => { if (l.length < 2) return node('h3', l[0]); const d = node('div', ''), k = node('span', ''); k.append(node('kbd', l[i])); d.append(node('span', l[0]), k); return d; })); if (WW.menu) WW.menu.group($('keylist')); }

  /* The key or the button for one line of the list, for the pause page. Nothing for a finger: its buttons have their names on them. */
  const press = (name) => { const i = { key: 1, pad: 2 }[view.device], l = i && LIST.find((q) => q[0] === name); return l && (!l[4] || WW.can[l[4]]) ? l[i] : ''; };

  // ---- The diary: the last thirty nights, for play-tests. Kept in this browser and sent nowhere -----
  const NIGHTS = 'werwolf-nights', KEEP = 30; let nights = store.get(NIGHTS, []); if (!Array.isArray(nights)) nights = [];
  /* A night left early is written down too, and written over if it is finished after all. */
  function diary(how) {
    if (!started || free || s.lane || s.story || s.mode !== 'night' || (how && (s.over || s.night.t < 20))) return; try {
      const d = new Date(), two = (v) => String(v).padStart(2, '0'), n = Object.assign({ when: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()), with: { key: 'keys', pad: 'a gamepad', touch: 'fingers' }[view.device] }, WW.summary(s, how)), old = store.get(NIGHTS, nights);
      nights = (Array.isArray(old) ? old : nights).filter((o) => o && o.id !== n.id).concat(n).slice(-KEEP); store.set(NIGHTS, nights);
    } catch (e) { console.warn('diary: ' + e.message); }
  }
  /* On to the clipboard: the new way, then the old way, and if the browser refuses both the text is there to be copied by hand. */
  function copyNights() {
    const b = document.querySelector('#' + shown + ' [data-do=nights]'), text = WW.nightText(nights), say = (t) => { b.textContent = t; clearTimeout(copyNights.t); copyNights.t = setTimeout(() => { b.textContent = 'Copy my nights'; }, 2500); }; if (!b) return;
    const box = () => { let e = b.parentNode.querySelector('.nights'); if (!e) { e = Object.assign(document.createElement('textarea'), { className: 'nights', readOnly: true, rows: 4 }); b.parentNode.append(e); } e.value = text; e.focus(); e.select(); return e; };
    const old = () => { const e = box(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* the text stays there */ } if (ok) { e.remove(); b.focus(); } say(ok ? 'Copied' : touchOn ? 'Copy it from here' : 'Press Ctrl and C'); };
    try { Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(no, 900))]).then(() => say('Copied'), old); } catch (e) { old(); }
  }

  /* What he can learn that morning, as WW.instincts.page says it. A card asks once, and the second press comes at least CALM ms after the first; then it is kept at once and stays. Whoever goes on without picking finds it open on
   * the next morning. laid: the paths are on the page, and stay there when nothing is left to pick. The pictures are in art/instincts; without them the cards are only smaller. */
  let laid = false, asks = null; const picking = () => shown === 'end' && laid && I.page(run.instincts, s).open;
  const picture = (file, c) => { const e = Object.assign(document.createElement('img'), { alt: '', className: c || '', hidden: true }); e.onload = () => { e.hidden = false; }; e.onerror = () => e.remove(); e.src = 'art/instincts/' + file + '.jpg'; return e; };
  function learn(id) {
    const P = I && !s.lane && !free ? I.page(run.instincts, s) : { news: [] }, got = id && I.LIST.find((o) => o.id === id); asks = null; $('endshut').textContent = P.news.join(' '); $('endshut').hidden = !P.news.length; laid = laid || !!P.open; $('learn').hidden = !laid; $('end').classList.toggle('learning', laid); if (!laid) return;
    $('learnhow').textContent = got ? '' : P.how.join(' '); $('learnhead').textContent = (got ? got.name + ' is learnt. ' : '') + (!P.open ? 'It stays with him.' : (got ? 'There is another: pick ' : 'Pick ') + (P.only ? 'one of Tom’s four.' : 'one.') + ' It stays with him for good.');
    $('learnhelp').textContent = P.open ? { key: 'Click one, or use the arrows and Enter.', pad: 'The D-pad and A.', touch: 'Tap one.' }[view.device] + ' Or leave it for another morning.' : '';
    $('paths').replaceChildren(...P.paths.map((q) => {
      const d = node('div', ''); d.append(picture(q.id, 'path'), node('h3', q.name), node('p', q.line), ...q.list.map((o, i) => { const c = node(o.state === 'can' ? 'button' : 'div', '', 'card ' + o.state), t = node('span', ''); c.style.gridRow = 4 + i; if (o.state === 'can') { c.type = 'button'; c.dataset.learn = o.id; } t.append(node('b', o.name), node('i', o.why || (o.state === 'has' ? 'Learnt. ' : '') + o.line)); c.append(picture(o.id + '-s'), t); return c; }));
      if (q.id === 'tom' && P.next) d.append(node('p', P.next, 'next')); return d;
    }));
  }
  function choose(b) {
    const now = performance.now(), id = b.dataset.learn, calm = now - asked > CALM; asked = now; if (asks !== b) { if (asks) { asks.classList.remove('asks'); asks.querySelector('i').textContent = I.LIST.find((o) => o.id === asks.dataset.learn).line; } asks = b; b.style.minHeight = b.offsetHeight + 'px'; b.classList.add('asks'); b.querySelector('i').textContent = touchOn ? 'For good? Tap again.' : 'For good? Press again.'; b.focus({ preventScroll: true }); return; }
    if (!calm || !I.can(run.instincts, id)) return; keep(Object.assign({}, run, { instincts: I.pick(run.instincts, id) })); if (s.instincts) s.instincts = Object.assign({}, s.instincts, { has: run.instincts.has.slice() }); learn(id); $('end').focus({ preventScroll: true }); $('learn').scrollIntoView({ block: 'nearest' });
  }
  /* The arrows and the D-pad: to the nearest button that way, first to a card. */
  function roam([x, y]) {
    const l = [...document.querySelectorAll('#end button')].filter((b) => b.offsetParent), a = document.activeElement, mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }; let to = null, best = 1e9;
    if (l.includes(a)) { const c = mid(a); for (const b of l) { const m = mid(b), u = (m[0] - c[0]) * x + (m[1] - c[1]) * y, v = Math.abs((m[0] - c[0]) * y) + Math.abs((m[1] - c[1]) * x); if (u > 6 && u + v * 2.5 < best) { best = u + v * 2.5; to = b; } } } else to = l.find((b) => b.dataset.learn);
    if (to) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' }); }
  }

  /* The morning after: what he did, as WW.morning says it. Of those who only saw the wolf no more than a dozen are named. */
  function results() {
    diary(); laid = false; learn();
    const M = WW.morning(s), few = 12; $('endhead').textContent = M.head; $('endhow').textContent = M.how; $('endsum').textContent = M.sum; for (const k of ['town', 'got', 'last', 'missed', 'boy']) { $('end' + k).textContent = M[k]; $('end' + k).hidden = !M[k]; }
    for (const k of ['found', 'missing', 'saw']) {
      const l = M[k], more = k === 'saw' ? l.length - Math.max(few, l.filter((o) => o.face).length) : 0; $('end' + k + 'h').hidden = !l.length;
      $('end' + k).replaceChildren(...(more > 0 ? l.slice(0, -more) : l).map((o) => { const n = node('li', ''); n.append(node('b', o.name), o.text ? ', ' + o.text : ''); return n; }), ...(more > 0 ? [node('li', 'and ' + more + (more === 1 ? ' other' : ' others'))] : []));
    }
  }
  /* You lived: five seconds of morning before the page with the names. Any key or click goes on. */
  let lit = false; const sunrise = () => !!s.over && !lit && (s.over.why === 'dawn' ? s.over.t < 5 : s.over.why === 'dead' && !s.lane && s.over.t < 2.8); // the sun comes up, or he falls, before there is anything to read
  const skip = () => { if (sunrise() && (s.over.why === 'dawn' || s.over.t > 1.2)) lit = true; }; // whoever still strikes as he falls does not press it away
  function panels() {
    if (broken) return; const tall = touchOn && !upright && (started || !WW.menu) && innerHeight > innerWidth * 1.15 && Math.min(innerWidth, screen.width) < 700, want = view.lost ? 'lost' : tall ? 'turn' : sub ? sub : !started ? 'title' : paused ? 'pause' : WW.story.shows ? 'film' : ended() && !sunrise() ? 'end' : ''; if (!s.over) lit = false;
    if ((tall || view.lost) && started && !paused && playing()) setPaused(true); else if (!tall && shown === 'turn' && paused && s.time < 1 && WW.menu) resume(); // turned before the night had begun: it begins
    if (want !== shown) { if (want === 'keys') listKeys(); if (want === 'pause' || want === 'prefs') apply(true); if (want === 'pause') { WW.pause.show(s, { node, picture, press }); const p = s.player, wolf = (p.state === 'change' ? p.to : p.form) === 'wolf'; for (const [k, text, on] of [['change', wolf ? 'Become a man' : 'Become the wolf', !s.lane && (!s.story || !!WW.story.parts[s.story.part].wolf)], ['swap', s.mode === 'night' ? 'Make it day' : 'Make it night', !s.lane && !s.story]]) { const e = $('do' + k); e.hidden = !on; e.firstChild ? (e.firstChild.nodeValue = text) : (e.textContent = text); } } if (want) for (const e of document.querySelectorAll('.nights')) e.remove(); for (const e of document.querySelectorAll('[data-do=nights]')) e.hidden = !nights.length && (want !== 'end' || !!s.lane); sure = false; offer(); if (want === 'end') { first('end'); results(); } for (const el of panelsAll) el.hidden = el.id !== want; $('tools').hidden = want !== 'title' && want !== 'pause'; if (want && want !== 'film') release(); else if (!want) goOn(); shown = want; if (want === 'end') $('end').focus({ preventScroll: true }); panelAt = performance.now(); if (WW.menu) WW.menu.shows(want); if (touchOn) $('touch').hidden = !!want; canvas.style.cursor = ''; }
  }

  let chew = 0; // seconds since the meal began. A direction still held then counts for nothing for the first MEAL of them, so that running up to a body does not end the meal; after that it ends it, like one pressed anew
  const MEAL = 0.25;
  /* Where the player looks: from the camera's eye, pitch up is positive. */
  const looking = () => { const e = cam.eye, a = cam.at, x = a[0] - e[0], z = a[1] - e[1], y = a[2] - e[2], d = Math.hypot(x, y); return d > 1 ? { yaw: Math.atan2(y, x), pitch: Math.atan2(z, d), x: e[0], y: e[2], z: e[1] } : { yaw: cam.yaw, pitch: 0 }; };
  function input() {
    if (bot) return bot(s); if (s.lane && ended()) return {}; // behind its last page he stands still
    let side = stick.dx + pad.x, ahead = -stick.dy - pad.y; for (const k of held) if (MOVE[k]) { side += MOVE[k][0]; ahead += MOVE[k][1]; }
    let [x, y] = cam.steer(side, ahead); const still = !side && !ahead, eat = !!s.player.eat; const push = Math.hypot(x, y); if (eat && chew < MEAL && !taps.dodge && !taps.jump) x = y = 0; else if (eat && push > 0.25 && push < 0.6) { x *= 0.6 / push; y *= 0.6 / push; } /* a stick pushed halfway means to go as well; a resting thumb does not */ chew = eat ? chew + sim.DT : 0; const h = (a, b) => held.has(a) || held.has(b);
    return { x, y, run: h('ShiftLeft', 'ShiftRight') || hold.run || pad.run, jump: h('Space') || hold.jump || pad.jump || taps.jump, use: h('KeyE') || hold.use || pad.use || taps.use, drop: h('KeyC') || hold.drop || pad.drop || taps.drop, attack: taps.attack, heavy: taps.heavy, dodge: taps.dodge || (eat && taps.jump), change: taps.change && !s.lane, stance: taps.stance, howl: taps.howl, rush: taps.rush, hunt: taps.hunt, lock: taps.lock, swap: taps.right ? 1 : taps.left ? -1 : 0, claw: hold.claw || pad.claw, bite: hold.bite || pad.bite, aim: still ? cam.yaw : Math.atan2(y, x), look: looking() };
  }
  const STOP = { hit: 0.045, hurt: 0.05, snatch: 0.05 }; // blows hold still for a moment
  function tick() {
    sim.step(s, input()); for (const k in taps) taps[k] = false;
    for (const f of s.fx) if (f.k === 'nolock') cam.turn(s.player.heading); else if (STOP[f.k]) freeze = STOP[f.k]; else if (f.k === 'lost' && !s.lane) keep(Object.assign({}, run, { lost: Math.max(run.lost, f.n) }, I ? { instincts: I.join(run.instincts, s.instincts) } : null)); else if (f.k === 'part') mark(); else if (f.k === 'lead' && s.mode === 'day') keep(Object.assign({}, run, { lead: WW.lead.keep(s) }));
    if (s.over && !s.over.kept && !s.lane && (!s.story || s.over.why === 'dawn' && !opens(s.story.part))) { s.over.kept = 1; keep(Object.assign(K.after(s), s.story ? { story: dawned(s) } : null)); }
    audio.hear(s, cam.yaw); view.onFx(s.fx, s); if (s.story && s.story.end) { const n = WW.story.after(s.story.part); if (!opens(s.story.part)) keep(K.after(s)); begin(n ? 'story' : 'night', n); }
  }

  /* The finger's button for the hunt: there for the wolf alone, and red while he hunts. */
  const button = (k) => document.querySelector('#touch [data-k=' + k + ']'), huntB = button('hunt'), lockB = button('lock'), howlB = button('howl');
  function hunting() { const p = s.player, off = p.form !== 'wolf' || !!s.lane; huntB.classList.toggle('off', off); howlB.classList.toggle('off', off); huntB.classList.toggle('lock', !!(s.sense && s.sense.on)); lockB.classList.toggle('off', off || (!p.lock && !WW.mod.body.foes(s))); /* there is a Lock button when there is somebody to lock on to */ lockB.classList.toggle('lock', !!p.lock); }
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000 || 0, dt = Math.min(0.1, raw); last = now; if (broken) return; if (pad.on) readPad(dt); if (!opened) { panels(); return; }
    if (wanted && there()) { const to = wanted; wanted = ''; if (to === 'back') resume(); else { WW.hurry = false; started = true; begin(to); acc = 0; capture(); } } else if (!started && !WW.menu && bodies().some((b) => b.failed)) document.querySelector('#title .go').textContent = 'The wolf did not come through. Load the page again.';
    const on = started && !paused && !sub && !view.lost, film = WW.story.shows, run = on && !film; if (on && film && (film.t += dt) > FILM.stays) WW.story.shows = null;
    if (run) {
      let lx = 0, ly = 0; for (const k of held) if (LOOK[k]) { lx += LOOK[k][0]; ly += LOOK[k][1]; }
      if (!touchOn && !locked() && mouse.on && !lx && view.device === 'key') { const e = Math.abs(mouse.x - 0.5) * 2; if (e > 0.84) lx = Math.sign(mouse.x - 0.5) * (e - 0.84) / 0.16; } // the free mouse has run out of window
      cam.look(lx * 2.3 * dt, ly * 1.3 * dt);
      if (freeze > 0) freeze -= dt;
      else { acc += dt * view.rate * (debug && held.has('Equal') ? 6 : 1); while (acc >= sim.DT) { acc -= sim.DT; tick(); if (freeze > 0 || WW.story.shows) { acc = 0; break; } } }
    }
    view.follow = !locked() || !!bot;
    WW.behind = covered(); if (!WW.behind) view.draw(s, run ? Math.min(1, acc / sim.DT) : 1, run ? dt : 0, raw, panelOpen()); else if (warms()) view.draw(s, 1, 0, 0, true);
    panels(); hunting(); drawDebug();
  }

  /* Behind the picture of the menu nobody sees the town. It is drawn there only now and then while the bodies are on their way, and a few times once they are there, so that everything is on the card before he begins; then not at all. */
  let seen = 0, turnOf = 0; const covered = () => !!WW.menu && !started && !view.lost, comes = () => { const l = view.F.lord; return !!l && !l.there && !l.failed; }, warms = () => (there() ? seen < 4 && !!++seen || comes() && turnOf++ % 15 === 0 : turnOf++ % (!bodies().every((b) => b.ready) ? 15 : WW.hurry ? 1 : 3) === 0); // the townspeople need a picture for every two of them (warm in js/folk.js), and are the last

  // ---- Debug: ?debug or Shift+F9 ------------------------------------------------
  function drawDebug() { const el = $('debug'); if (el.hidden === debug) el.hidden = !debug; if (!debug) return; const p = s.player, c = view.G.counts; el.textContent = [`${view.fps.toFixed(0)} fps at ${(view.scale * 100).toFixed(0)}%   ${(c.mesh / 1000).toFixed(0)}k fixed, ${c.caps} near, ${c.low} far, ${c.boxes} boxes`, `at ${p.x | 0}, ${p.y | 0}, ${p.z | 0} up   ${p.state}${p.ground ? '' : ' in the air'}   speed ${p.speed.toFixed(0)}`, `growth ${p.growth}, strength ${p.might + 1}   ${view.device}, teaching ${view.teach.now || 'nothing'}`, geo.placeName(p.x, p.y)].join('\n'); }

  // ---- When the page is updated while you play, the game waits where it was ------
  const hot = window.claude && window.claude.hot;
  function restore(d) { if (d && d.run) { const q = K.read(JSON.stringify(d.run)); if (!q.bad) run = Object.assign(q.run, { lost: Math.max(run.lost, q.run.lost) }, I ? { instincts: I.join(q.run.instincts, run.instincts) } : null); bad = false; offer(); if (!started) first('title'); } const g = d && d.game; if (!g || g.v !== sim.VERSION || !g.player || started) return; s = Object.assign(fresh(), g, { fx: [] }); WW.mod.crowd.parts(s); started = true; paused = playing(); acc = 0; cam.snap(s); }

  // ---- The town, the card and what is seen of them -----------------------------------
  /* The browser cannot draw this: a page of its own says so. */
  function nogl(e) { if (e) console.error(e); broken = true; for (const el of panelsAll) el.hidden = el.id !== 'nogl'; if (WW.menu) WW.menu.gone(); return false; }
  /* All that takes long, in the order it is needed, for load.js: [its name there, what to do, what must be done before it]. Each gives a generator, or does it all at once. While one waits for the browser or the card, another goes on. */
  let shapes = null; const slow = [
    ['card', function* () { try { card = yield* WW.makeGfx.steps(canvas); } catch (e) { const g = canvas.getContext('webgl2'); if (g && g.isContextLost()) throw e; /* it can, but the card went away just now: load again */ return nogl(e); } return card ? true : nogl(); }],
    ['town', () => (WW.buildWorld.steps ? WW.buildWorld.steps(SEED) : void WW.buildWorld(SEED))], ['ways', () => geo.walks(), ['town']], ['shapes', function* () { shapes = yield* WW.buildMeshes.steps(geo.world); }, ['ways']],
    ['lamps', () => { card.when = 'night'; return card.takes(shapes); }, ['card', 'shapes']], ['streets', open, ['lamps']]]; let card = null;
  function* open() {
    const calm = () => (WW.load && real.G && real.G.settle ? real.G.settle() : []); if (WW.load && WW.paintMap) { WW.paintMap(geo.world); yield; } let real = null; try { real = WW.makeView(canvas, $('over')); } catch (e) { return nogl(e); } if (!real) return nogl();
    if (WW.huntLook) WW.huntLook(real); view = Object.assign(real, { device: view.device, map: view.map, stick: view.stick, touch: view.touch }); cam = view.cam; shapes = null; yield; yield* calm(); resize(); yield* calm();
    if (WW.mod.crowd && WW.mod.crowd.plan) WW.mod.crowd.plan(); yield; s = fresh(); yield; opened = true;
    try { if (hot) { hot.snapshot(() => (started && !s.over ? { game: s, run } : { run })); if (hot.ready) hot.ready(restore); else restore(hot.data); } } catch (e) { /* opened as a plain page */ }
    WW.game = game; return true;
  }

  // For the automated browser run: a scripted player, and time without drawing.
  const game = { get view() { return view; }, get state() { return s; }, set state(v) { s = v; }, get started() { return started; }, get paused() { return paused; }, set bot(f) { bot = f; }, begin(where, part) { started = true; paused = false; sub = ''; begin(where || 'night', part); }, swap, run(secs) { for (let i = 0; i < secs * 60; i++) tick(); return s.over; } };
  if (WW.load) { panels(); WW.load.run(slow); } else { WW.buildWorld(SEED); for (const _ of open()); }
  requestAnimationFrame(frame);
})();
