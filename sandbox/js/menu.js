/* The menu: the first page, the free hunt with the wolf of his choice, how to play, and the settings (the ones of the pause page, shown from here as well). main.js starts and stops the games and asks here what it needs:
 * WW.menu.join(M) gives this file its hands (M, in main.js), offer() writes the first page anew, shows(name) is told which panel is up, click, key and pad say whether the press was theirs, wolf() and day() are the choice for a free hunt.
 * Everything about the wolf comes out of config.js and everything about what he can learn out of instincts.js. The rules know of a free hunt only s.free. */
(function () {
  const WW = window.WW, C = WW.CONFIG, I = WW.instincts, K = WW.keep, $ = (id) => document.getElementById(id), KEEP = 'werwolf-free', CALM = 400; let M = null, asks = 0, was = '';
  const node = (n, t, c) => Object.assign(document.createElement(n), { textContent: t || '', className: c || '' }), one = (q, e) => (e || document).querySelector(q), all = (q, e) => [...(e || document).querySelectorAll(q)];
  const button = (data, c, ...kids) => { const b = node('button', '', c); b.type = 'button'; Object.assign(b.dataset, data); b.append(...kids); return b; };

  // ---- The first page -------------------------------------------------------------------
  const nights = (q) => { const t = K.says(q), L = M.lead(); return t + (L && !q.story ? ' ' + L.name + ', ' + L.trade + ', is the one he follows.' : ''); };
  /* [what it does, its name, the line under it, small]. The first one is where Enter goes. */
  function entries() {
    const q = M.run, any = K.any(q), l = [];
    if (M.first() === 'lane') l.push(['start:lane', 'Perkin’s lane', 'One lane, one man, one night.']);
    if (any) l.push(['start:on', 'Go on', nights(q)], ['menu:ask', 'Begin again', 'From the last quiet evening. All he has now is forgotten.']);
    else l.push(['start:' + (M.first() === 'night' ? 'night' : 'story'), 'Begin the story', M.bad ? 'What was kept of your last nights cannot be read, so it begins anew.' : 'Tom’s last quiet evening, and the first night after it.']);
    l.push(['menu:free', 'Free hunt', 'Any wolf, with whatever he has learnt. Nothing of it is kept.']); if (!q.story || M.early) l.push(['start:day', 'Walk the town by day', 'As Tom: hear the talk, and find out whom to follow.']);
    l.push(['do:keys', 'How to play', '', 1], ['menu:set', 'Settings', '', 1]); return l;
  }
  function offer() {
    const box = $('menu'); if (!M || !box) return; const old = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.id : '';
    if (asks) box.replaceChildren(node('p', 'Begin again? He forgets his nights, his strength and all he has learnt.', 'ask'), entry(['menu:no', 'No, keep him', 'Everything stays as it is.'], 0), entry(['menu:yes', 'Yes, begin again', K.says(M.run).replace('.', '') + ' and all before it are gone.'], 1));
    else { const l = entries(), few = l.filter((e) => e[3]), row = node('div', '', 'two'); row.append(...few.map((e) => entry(e, 9))); box.replaceChildren(...l.filter((e) => !e[3]).map(entry), row); }
    if (M.shown === 'title') focus(old ? box.querySelector(`[data-id="${old}"]`) : null);
  }
  function entry([what, name, line], i) { const [k, v] = what.split(':'), b = button({ [k]: v, id: what }, 'entry' + (i ? '' : ' first'), node('b', name)); if (line) b.append(node('i', line)); return b; }
  /* The keys and the pad begin at the first one. A finger needs no mark before it has touched anything. */
  function focus(b) { const e = b || one('.first', panel()); if (e && (!M.touch || b)) e.focus({ preventScroll: true }); }
  const panel = () => $(M && M.shown || 'title');

  // ---- The free hunt --------------------------------------------------------------------
  const last = C.wolf.grow.length - 1, top = last + 1, S = (i) => WW.strength({ might: Math.min(i, last), monster: i > last }), names = ['First night', 'Stronger', 'Stronger still', 'Fully grown', 'Monster']; // the monster is no step of the story: it is there only here
  const about = ['The way it began. He has everything still to learn.', 'The watch sends better men after him.', 'There are more crossbows in the streets for him.', 'Nothing here is as strong as he is. The watch sends its best.', 'Far beyond anything he can become. Blows hardly reach him, and he hardly tires.'];
  /* What the step of strength changes, each as [name, the value of step i]. Shown as bars, against a wolf fully grown, and in red where the monster goes beyond him; nowhere in the game does he read a number of himself. */
  const BARS = [['Health', (i) => C.wolf.hp[Math.min(i, last)] / (S(i).takes || 1)], ['Speed', (i) => S(i).run], ['Leap', (i) => S(i).high * S(i).high], ['Breath', (i) => 1 / (S(i).spend * (S(i).toil || 1))], ['Climbing', (i) => S(i).up]];
  const pick = { step: 0, has: [], day: 0 };
  function read() { const o = M.store.get(KEEP, null); if (!o || typeof o !== 'object') return; if (Number.isInteger(o.step) && o.step >= 0 && o.step <= top) pick.step = o.step; if (Array.isArray(o.has)) pick.has = I.LIST.map((k) => k.id).filter((id) => o.has.includes(id)); pick.day = o.day ? 1 : 0; }
  const write = () => M.store.set(KEEP, pick);
  /* For K.opt, in place of what is kept: somebody who has nothing behind him but this strength and these instincts. */
  const wolf = () => Object.assign(K.blank(), { might: Math.min(pick.step, last), growth: C.wolf.grow[Math.min(pick.step, last)], instincts: Object.assign(I.blank(), { has: pick.has.slice() }) });

  function build() {
    $('steps4').replaceChildren(...names.map((n, i) => { const f = node('span', '', 'fangs'); for (let k = 0; k <= Math.max(i, last); k++) f.append(node('i', '', k <= i ? 'has' : '')); return button({ step: i }, 'step', f, node('b', n)); }));
    $('bars5').replaceChildren(...BARS.map(([n]) => { const d = node('div'), t = node('span', '', 'trough'); t.append(node('i')); t.setAttribute('role', 'meter'); t.setAttribute('aria-label', n); d.append(node('span', n), t); return d; }));
    $('perks').replaceChildren(...I.PATHS.map((P) => { const d = node('div'); d.append(node('h3', P.name), ...I.LIST.filter((o) => o.path === P.id).map((o) => { const e = Object.assign(document.createElement('img'), { alt: '', src: 'art/instincts/' + o.id + '-s.jpg', width: 48, height: 48 }), t = node('span'); t.append(node('b', o.name), node('i', o.line)); return button({ perk: o.id }, 'perk', e, t); })); return d; }));
  }
  function draw() {
    for (const b of all('.step')) b.setAttribute('aria-pressed', String(+b.dataset.step === pick.step)); for (const b of all('.perk')) b.setAttribute('aria-pressed', String(pick.has.includes(b.dataset.perk))); for (const b of all('#free [data-day]')) b.setAttribute('aria-pressed', String(+b.dataset.day === pick.day));
    all('#bars5 > div').forEach((d, i) => { const f = BARS[i][1], k = Math.min(1, f(pick.step) / f(last)); one('i', d).style.transform = `scaleX(${k.toFixed(3)})`; one('.trough', d).setAttribute('aria-valuenow', Math.round(k * 100)); });
    $('bars5').classList.toggle('beyond', pick.step > last); $('stepsays').textContent = about[pick.step];
  }
  function tell(name, line) { $('told').replaceChildren(node('b', name), node('span', line)); }

  // ---- How to play ----------------------------------------------------------------------
  const STEPS = [['lead', 'Find a lead', 'By day you are Tom. Talk to people until one of them names somebody worth following.'], ['trail', 'Follow that one', 'At night you are the wolf. Press HUNT, and the trail of that one person glows red.'], ['prey', 'Decide', 'Scare them until they talk, kill them, or eat. Everybody you eat costs Tom something.'], ['home', 'Be gone by dawn', 'Shake off the watch and last until the sun is up. In the morning the town knows what you did.']];
  function teach() { $('howto').replaceChildren(...STEPS.map(([f, n, t], i) => { const d = node('li'), e = Object.assign(document.createElement('img'), { alt: '', src: 'art/title/' + f + '.jpg', width: 560, height: 420 }), x = node('div'); x.append(node('b', i + 1 + '. ' + n), node('span', t.replace('HUNT', M.touch ? 'Hunt' : 'G (hunt)'))); d.append(e, x); return d; })); }
  /* The list of keys comes from main.js as headings and rows, one after the other. Each heading takes its rows with it, so that no column begins in the middle of nothing. */
  function group(box) { const l = []; for (const e of [...box.children]) { if (e.tagName === 'H3') { l.push(node('section')); l[l.length - 1].append(e); } else if (l.length) l[l.length - 1].append(e); } box.replaceChildren(...l.filter((s) => s.children.length > 1)); }

  // ---- What main.js asks ----------------------------------------------------------------
  function join(m) {
    document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('gone'); }, true); for (const e of all('#front img')) if (e.complete && !e.naturalWidth) e.classList.add('gone'); // a picture that did not come leaves its place empty
    M = m; read(); build(); draw(); teach();
    for (const [id, to] of [['pause', '.starts'], ['end', '.starts']]) if (!one(`#${id} [data-menu=home]`)) one(`#${id} ${to}`).append(button({ menu: 'home' }, '', 'Menu'));
    one('#end .starts').after(Object.assign(node('div', '', 'starts'), { id: 'endfree', hidden: true })); $('endfree').append(button({ start: 'free' }, 'first', 'Hunt again'), button({ menu: 'change' }, '', 'Change the wolf'), button({ menu: 'home' }, '', 'Menu'));
    $('free').addEventListener('focusin', (e) => { const o = e.target.dataset && I.LIST.find((k) => k.id === e.target.dataset.perk); if (o) tell(o.name, o.line); });
  }
  /* A panel is up, or none ('') . The picture behind the menu is there until a game begins. */
  function shows(name) {
    const menu = !!name && !M.started && name !== 'lost' && name !== 'nogl'; $('front').hidden = !menu; document.body.classList.toggle('inmenu', menu); document.body.classList.toggle('deep', menu && name !== 'title' && name !== 'free'); document.body.classList.toggle('picking', menu && name === 'free'); $('keys').classList.toggle('plain', !menu);
    if (name === 'prefs') WW.pause.settings(one('#prefs > div')); /* the one block of the pause page, which takes it back when it is shown */ if (name !== 'title') asks = 0; $('endfree').hidden = !M.free; one('#end .starts').hidden = M.free; if (name === 'title') { waiting(); offer(); }
    if (name === 'keys') teach(); if (name === 'free') { draw(); tell('', pick.has.length ? '' : 'Choose what he has learnt.'); focus(one(`.step[data-step="${pick.step}"]`)); } else if (menu && name !== 'title') focus(one('[data-do=back]', $(name))); else if (name === 'title') { const b = was && one(`[data-id="${was}"]`, $('menu')); focus(b); } was = name === 'title' ? '' : was;
  }
  /* loads: nothing to choose yet, or a choice is made and waits for the bodies. Then only the bar and a line are there. */
  function waiting() { const w = M.waits; $('pages').classList.toggle('loads', w); $('menu').hidden = w; }
  const go = {
    ask: () => { asks = performance.now(); offer(); focus(one('.first', $('menu'))); }, no: () => { asks = 0; offer(); }, yes: () => { if (performance.now() - asks < CALM) return; asks = 0; M.begin('anew'); waiting(); }, free: () => { was = 'menu:free'; M.open('free'); }, set: () => { was = 'menu:set'; M.open('prefs'); }, hunt: () => { write(); M.begin('free'); waiting(); },
    all: () => { pick.has = I.LIST.map((o) => o.id); write(); draw(); }, none: () => { pick.has = []; write(); draw(); }, home: () => { M.home(); }, change: () => { M.home(); M.open('free'); },
  };
  function click(b, el) {
    if (!M) return false; if (!b) return !M.started && el.id !== 'turn' && el.id !== 'lost'; /* only a button does something here */ const d = b.dataset;
    if (d.menu) { go[d.menu](); return true; } if (d.do === 'keys') { was = 'do:keys'; return false; }
    if (d.step) { pick.step = +d.step; if (pick.step > last) pick.has = I.LIST.map((o) => o.id); /* he has it all, unless some of it is taken back */ write(); draw(); return true; } if (d.day) { pick.day = +d.day; write(); draw(); return true; }
    if (d.perk) { const o = I.LIST.find((k) => k.id === d.perk), on = pick.has.includes(o.id); pick.has = on ? pick.has.filter((k) => k !== o.id) : I.LIST.map((k) => k.id).filter((k) => k === o.id || pick.has.includes(k)); write(); draw(); tell(o.name, o.line); return true; }
    if (d.start && el.id === 'title') { M.begin(d.start); waiting(); return true; } return false;
  }
  /* To the nearest button that way. */
  function roam(x, y) {
    const l = all('button, input', panel()).filter((b) => b.offsetParent), a = document.activeElement, mid = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; }; if (!l.includes(a)) { focus(l[0]); return; } let to = null, best = 1e9; const [cx, cy, R] = mid(a);
    for (const b of l) { if (b === a) continue; const [mx, my, r] = mid(b), ahead = x ? (mx - cx) * x : (my - cy) * y, over = x ? Math.max(0, r.top - R.bottom, R.top - r.bottom) : Math.max(0, r.left - R.right, R.left - r.right), side = Math.abs(x ? my - cy : mx - cx); if (ahead < 6 || x && Math.min(r.bottom, R.bottom) - Math.max(r.top, R.top) < 10 /* not in the same row */) continue; const d = ahead + over * 3 + side * 0.25; if (d < best) { best = d; to = b; } }
    if (to) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest' }); }
  }
  const mine = () => !!M && !M.started && ['title', 'free', 'keys', 'prefs'].includes(M.shown), back = () => { if (asks) go.no(); else if (M.shown !== 'title') M.close(); };
  const WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function key(e) {
    if (!mine()) return false; const k = e.code, a = document.activeElement, on = a && a.tagName === 'BUTTON' && panel().contains(a);
    if (WAY[k]) { M.hear(); if (a && a.type === 'range' && WAY[k][0]) return true; e.preventDefault(); if (M.shown === 'keys') $('keys').scrollTop += WAY[k][1] * 90; else roam(...WAY[k]); return true; }
    if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); back(); return true; } if (['Enter', 'NumpadEnter', 'Space'].includes(k) && on) return true; // the browser presses it
    if (k === 'KeyE' && on || ['Enter', 'NumpadEnter', 'Space', 'KeyE'].includes(k) && M.shown === 'title') { e.preventDefault(); const b = on ? a : one('#menu .first'); if (b && !M.waits) b.click(); return true; } return false;
  }
  function pad(hit, ax, dt) {
    if (!mine()) return false; const w = [[12, 0, -1], [13, 0, 1], [14, -1, 0], [15, 1, 0]].find((q) => hit(q[0])), a = document.activeElement; panel().scrollTop += ax(3) * 700 * dt;
    if (w && a && a.type === 'range' && w[1]) { a.value = +a.value + w[1] * a.step; a.dispatchEvent(new Event('input')); } else if (w) roam(w[1], w[2]); else if (hit(0)) { if (a && a.tagName === 'BUTTON' && panel().contains(a)) a.click(); else focus(one('.first', panel()) || one('button', panel())); } else if (hit(1)) back(); else if (hit(9)) { const b = one('.first', panel()); if (b && !M.waits) b.click(); } return true;
  }
  WW.menu = { join, offer, shows, click, key, pad, group, wolf, monster: () => pick.step > last, day: () => pick.day, ask: () => go.ask(), gone: () => { $('front').hidden = true; } };
})();
