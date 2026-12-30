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
    l.push(['menu:free', 'Free hunt', 'Pick a wolf and hunt. Nothing of it is kept.']); /* for now this is the game, and the story stands under it */
    if (any) l.push(['start:on', 'Go on', nights(q)], ['menu:ask', 'Begin again', 'From the last quiet evening. All he has now is forgotten.']);
    else l.push(['start:' + (M.first() === 'night' ? 'night' : 'story'), 'Begin the story', M.bad ? 'What was kept of your last nights cannot be read, so it begins anew.' : 'Tom’s last quiet evening, and the first night after it.']);
    if (!q.story || M.early) l.push(['start:day', 'Walk the town by day', 'As Tom: hear the talk, and find out whom to follow.']);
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
  /* A style is nothing but a set of talents to begin with: whatever is changed afterwards changes him too, because his body follows from what he has learnt (p.build, sim.js). The monster is beyond all of them, and only here. */
  const ALL = I.LIST.map((o) => o.id), path = (id) => ALL.filter((k) => I.LIST.find((o) => o.id === k).path === id);
  const STYLES = [
    { id: 'first', name: 'First night', has: [], line: 'Weak, slow and easy to see. He has everything still to learn.' },
    { id: 'runner', name: 'Runner', has: ['wind'].concat(path('hunter')), line: 'Fast, with long leaps and breath to spare. He cannot take many blows.' },
    { id: 'brute', name: 'Brute', has: path('body').concat('carrier'), line: 'Takes blows, hits hard and breaks shields. Slow, and easy to see.' },
    { id: 'shadow', name: 'Shadow', has: ['paws'].concat(path('tom')), line: 'Hard to see and hard to hear. Weak in an open fight.' },
    { id: 'full', name: 'Fully grown', has: ALL, line: 'Every talent there is.' },
    { id: 'monster', name: 'Monster', has: ALL, line: 'Far beyond anything he can become. Blows hardly reach him, and he hardly tires.' },
  ];
  const GIVES = { body: 'Health and harder blows', hunter: 'Speed, leaps and breath', tom: 'Harder to see and hear' };
  const pick = { has: [], day: 0, monster: 0 }, same = (l) => l.length === pick.has.length && l.every((id) => pick.has.includes(id)), style = () => (pick.monster ? STYLES[5] : STYLES.slice(0, 5).find((o) => same(o.has)));
  const body = (has, monster) => { const b = I.build(has); return { form: 'wolf', build: b, might: I.might(b), monster }; };
  /* What his talents change, each as [name, how much of it he has]. Shown as bars between the first night and a wolf fully grown, and in red where the monster goes beyond him; nowhere in the game does he read a number of himself. */
  const BARS = [['Health', (p) => WW.maxHp(p) / (WW.strength(p).takes || 1)], ['Blows', (p) => (1 + p.might * 0.3) * (WW.strength(p).hits || 1)], ['Speed', (p) => WW.strength(p).run], ['Leap', (p) => WW.strength(p).high], ['Stealth', (p) => -WW.shade(p)]], LOW = body([], 0), HIGH = body(ALL, 0);
  function read() { const o = M.store.get(KEEP, null); if (!o || typeof o !== 'object') return; if (Array.isArray(o.has)) pick.has = ALL.filter((id) => o.has.includes(id)); if (o.step >= 3) pick.has = ALL.slice(); /* kept before there were styles: fully grown, or the monster */ pick.monster = o.monster || o.step === 4 ? 1 : 0; pick.day = o.day ? 1 : 0; }
  const write = () => M.store.set(KEEP, pick);
  /* For K.opt, in place of what is kept: somebody who has nothing behind him but these talents, and the body that comes with them. */
  const wolf = () => Object.assign(K.blank(), { might: body(pick.has).might, growth: C.wolf.grow[body(pick.has).might], instincts: Object.assign(I.blank(), { has: pick.has.slice() }) });

  const small = (id) => Object.assign(document.createElement('img'), { alt: '', src: 'art/instincts/' + id + '-s.jpg', width: 48, height: 48 });
  function build() {
    $('styles').replaceChildren(...STYLES.map((o) => { const e = Object.assign(document.createElement('img'), { alt: '', src: 'art/styles/' + o.id + '.jpg', width: 360, height: 216 }); /* the wolf himself, as the game draws him with these talents */ return button({ style: o.id }, 'style', e, node('b', o.name)); }));
    $('bars5').replaceChildren(...BARS.map(([n]) => { const d = node('div'), t = node('span', '', 'trough'); t.append(node('i')); t.setAttribute('role', 'meter'); t.setAttribute('aria-label', n); d.append(node('span', n), t); return d; }));
    $('perks').replaceChildren(...I.PATHS.map((P) => { const d = node('div'); const f = node('span', '', 'fangs'), h = node('h3', P.name); f.dataset.path = P.id; for (let i = 0; i < 4; i++) f.append(node('i')); h.append(f); d.append(h, node('p', GIVES[P.id], 'gives'), ...I.LIST.filter((o) => o.path === P.id).map((o) => { const t = node('span'); t.append(node('b', o.name), node('i', o.line)); return button({ perk: o.id }, 'perk', small(o.id), t); })); return d; }));
  }
  function draw() {
    const o = style(), n = I.build(pick.has), p = body(pick.has, pick.monster); for (const b of all('.style')) b.setAttribute('aria-pressed', String(!!o && b.dataset.style === o.id)); all('#perks .fangs').forEach((f, i) => all('i', f).forEach((e, k) => e.classList.toggle('has', k < n[i]))); for (const b of all('.perk')) b.setAttribute('aria-pressed', String(pick.has.includes(b.dataset.perk))); for (const b of all('#free [data-day]')) b.setAttribute('aria-pressed', String(+b.dataset.day === pick.day));
    all('#bars5 > div').forEach((d, i) => { const f = BARS[i][1], k = Math.min(1, 0.16 + 0.84 * (f(p) - f(LOW)) / (f(HIGH) - f(LOW))); one('i', d).style.transform = `scaleX(${k.toFixed(3)})`; one('.trough', d).setAttribute('aria-valuenow', Math.round(k * 100)); });
    $('bars5').classList.toggle('beyond', !!pick.monster); $('stylesays').textContent = o ? o.line : 'A wolf of your own. His body follows his talents.';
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
    if (name === 'keys') teach(); if (name === 'free') { draw(); tell('', 'Pick a wolf, and change his talents if you like.'); focus(one(`.style[data-style="${(style() || STYLES[0]).id}"]`)); } else if (menu && name !== 'title') focus(one('[data-do=back]', $(name))); else if (name === 'title') { const b = was && one(`[data-id="${was}"]`, $('menu')); focus(b); } was = name === 'title' ? '' : was;
  }
  /* loads: nothing to choose yet, or a choice is made and waits for the bodies. Then only the bar and a line are there. */
  function waiting() { const w = M.waits; $('pages').classList.toggle('loads', w); $('menu').hidden = w; }
  const go = {
    ask: () => { asks = performance.now(); offer(); focus(one('.first', $('menu'))); }, no: () => { asks = 0; offer(); }, yes: () => { if (performance.now() - asks < CALM) return; asks = 0; M.begin('anew'); waiting(); }, free: () => { was = 'menu:free'; M.open('free'); }, set: () => { was = 'menu:set'; M.open('prefs'); }, hunt: () => { write(); M.begin('free'); waiting(); },
    home: () => { M.home(); }, change: () => { M.home(); M.open('free'); },
  };
  function click(b, el) {
    if (!M) return false; if (!b) return !M.started && el.id !== 'turn' && el.id !== 'lost'; /* only a button does something here */ const d = b.dataset;
    if (d.menu) { go[d.menu](); return true; } if (d.do === 'keys') { was = 'do:keys'; return false; }
    if (d.style) { const o = STYLES.find((q) => q.id === d.style); pick.has = ALL.filter((id) => o.has.includes(id)); pick.monster = o.id === 'monster' ? 1 : 0; write(); draw(); return true; } if (d.day) { pick.day = +d.day; write(); draw(); return true; }
    if (d.perk) { const o = I.LIST.find((k) => k.id === d.perk), on = pick.has.includes(o.id); pick.has = on ? pick.has.filter((k) => k !== o.id) : ALL.filter((k) => k === o.id || pick.has.includes(k)); write(); draw(); tell(o.name, o.line); return true; }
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
  WW.menu = { join, first: () => entries()[0][0], offer, shows, click, key, pad, group, wolf, build: () => I.build(pick.has), monster: () => pick.monster, day: () => pick.day, ask: () => go.ask(), gone: () => { $('front').hidden = true; } };
})();
