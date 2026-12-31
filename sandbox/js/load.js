/* The first script on the page: how much of the game is there. The bar under the name shows it, before the menu and behind it, until the wolf, Tom and the townspeople have their bodies.
 * Nothing here guesses or runs by the clock. PARTS are the pieces the game waits for, each with its share of the wait (measured, BUILD.md, Loading). A piece counts when it has arrived, is built or is unpacked, and not before.
 * main.js gives its slow steps to WW.load.run, which does them in small pieces behind the menu, so that the menu answers all the while. Without a page (the tests) nobody loads this file. */
(function () {
  const WW = (window.WW = window.WW || {}), $ = (id) => document.getElementById(id), me = document.currentScript;
  const PARTS = { files: 8, card: 8, town: 12, ways: 4, shapes: 12, lamps: 4, streets: 6, 'wolf got': 5, 'wolf data': 8, 'wolf ready': 3, 'man got': 5, 'man data': 7, 'man ready': 3, 'folk got': 5, 'folk data': 7, 'folk ready': 3 }, ALL = Object.values(PARTS).reduce((a, b) => a + b, 0);
  /* What is being done, in the order it is done in. The first one that is not there yet is what the page says. */
  const SAYS = [['files', 'The game is on its way'], ['town', 'The town is being built'], ['ways', 'The town is being built'], ['shapes', 'The town is being built'], ['card', 'The lamps are being lit'], ['lamps', 'The lamps are being lit'], ['streets', 'The lamps are being lit'], ['wolf ready', 'The wolf is waking'], ['man ready', 'Tom is getting dressed'], ['folk ready', 'The people are coming out']];
  /* One line at a time while he waits, a new one every CALM seconds: something true about the night, or something that helps in it. */
  const CALM = 7, LINES = ['London, 1247. The gates are shut from dusk until dawn.', 'By day Tom listens. By night the wolf knows whom to follow.', 'A scent is red in the air. The brighter it is, the fresher.', 'A deer in the wood stills his hunger too.', 'Everybody he eats costs Tom a piece of his son.', 'Whoever sees the wolf and lives will talk about it in the morning.', 'At dawn he is a man again, wherever he is.'];
  const at = {}, files = +(me && me.dataset.files) || 1; let got = 0, bad = '', line = -1, over = false, begun = false, poor = false, timer = 0, told = 0;

  const part = (k) => at[k] || 0, whole = () => Object.keys(PARTS).reduce((a, k) => a + PARTS[k] * part(k), 0) / ALL;
  function show() {
    const k = whole(), n = Math.floor(k * 100 + 1e-6), bar = $('wait'); if (!bar) return; bar.style.setProperty('--k', k.toFixed(4)); bar.setAttribute('aria-valuenow', n); bar.classList.toggle('full', k > 0.9999);
    const s = SAYS.find(([p]) => part(p) < 1); $('waitsays').textContent = bad ? '' : poor && part('files') < 1 ? 'The line is poor, a part of the game is asked for again' : s ? s[1] : ''; $('waitis').textContent = n + '%';
  }
  /* This much of a piece is there: 0 to 1. It never goes back. */
  function set(k, v) { if (!(k in PARTS) || v <= part(k)) return; at[k] = Math.min(1, v); if (v >= 1 && performance.mark) performance.mark('there: ' + k); /* for whoever measures */ show(); }
  function fail(why) { if (bad) return; bad = why; const e = $('loadfail'); if (e) { e.hidden = false; $('loadwhy').textContent = why; $('pages').classList.add('failed'); $('loadagain').focus({ preventScroll: true }); } show(); }

  /* One file of so many can be lost on a poor line. Then the page is opened anew by itself, TRIES times one after the other (what has come lies in the browser's store by then). Only after that it says so, with the name of the file, and waits for him.
   * How often it has tried is kept for this tab. Where nothing may be kept it does not try, or it might never stop. */
  const AGAIN = 'werwolf-again', TRIES = 2, SOON = 1200; const tried = (n) => { try { if (n === undefined) return +sessionStorage.getItem(AGAIN) || 0; if (n) sessionStorage.setItem(AGAIN, n); else sessionStorage.removeItem(AGAIN); return +sessionStorage.getItem(AGAIN) === n || !n; } catch (e) { return n === undefined ? TRIES : false; } };
  function lost(src) {
    if (bad) return; const n = tried(), more = n < TRIES && tried(n + 1); fail(more ? 'A part of the game did not arrive. It is asked for again.' : 'A part of the game did not arrive: ' + src.split(/[?#]/)[0].split('/').pop() + '. If this stays, something in the browser may be holding it back, such as an ad blocker.');
    const b = $('loadagain'); if (b) b.hidden = more; if (more) setTimeout(() => location.reload(), SOON * (n + 1));
  }

  /* Online the scripts come in a few parts (scripts/deploy.mjs). A part does nothing when it arrives but lay itself down in WWparts, and is begun when those before it have run. So one that is lost, or came only in half, is asked for again by itself, under a name never used before (just after a release a part may be "not found" for some seconds, and the browser keeps that answer as long as the part),
   * and the page and all that has come stay. The waits together are longer than the 10 s for which n8builds.dev shuts out a visitor who asked for too much. Only when all of that did not help is the page opened anew. */
  const PART = /\/part(\d+)\.js/, WAITS = [0.4, 1, 2, 4, 8]; let turn = 1; const asked = {}, laid = () => window.WWparts || {};
  function begin() {
    while (laid()[turn]) { const f = laid()[turn++]; set('files', ++got / files); try { f(); } catch (e) { console.error(e); fail('The game could not start.'); return; } }
    if (turn > files && !begun) fail('The game could not start.');
  }
  function anew(src) {
    const n = +PART.exec(src)[1], k = asked[n] || 0; if (laid()[n]) return; if (k >= WAITS.length) return lost(src); asked[n] = k + 1; console.warn('part ' + n + ' did not arrive, try ' + (k + 1)); if (k > 1) { poor = true; show(); }
    setTimeout(() => { const s = document.createElement('script'); s.src = src.split('?')[0] + '?again=' + Date.now(); document.body.append(s); }, WAITS[k] * 1000);
  }

  /* Every script says when it has come, and when it has not. The three bodies are asked for again by whoever needs them (hero.js, man.js, folk.js), so one of those that is lost is not the end. The Black Knight's comes last of all (js/knight.js), nobody waits for it, and it is not in the bar. */
  /* Only the game's own scripts count. n8builds.dev puts a counter of visitors into every page, ad blockers hold it back, and the game took it for a lost part of its own and began anew. */
  const ours = (src) => !!src && src.startsWith(new URL('js/', document.baseURI).href);
  const body = (src) => (/(wolf|man|folk|knight)_mesh\.js/.exec(src || '') || [])[1];
  document.addEventListener('load', (e) => { const t = e.target; if (!t || t.tagName !== 'SCRIPT' || !ours(t.src)) return; const b = body(t.src); if (PART.test(t.src)) { if (laid()[+PART.exec(t.src)[1]]) begin(); else anew(t.src); } else if (b) set(b + ' got', 1); else set('files', ++got / files); }, true);
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'SCRIPT' && ours(t.src) && !body(t.src)) (PART.test(t.src) ? anew : lost)(t.src); }, true);

  /* A script that came only in part, or stumbled at once: then main.js never gets as far as run(). */
  document.addEventListener('DOMContentLoaded', () => { if (!begun && !document.querySelector('script[src*="/part1.js"]')) fail('The game could not start.'); }); // parts see to that themselves

  /* The bodies: looked at a few times a second, until all three are there. */
  function watch() {
    const F = WW.game && WW.game.view && WW.game.view.F, l = F ? [['wolf', F.body], ['man', F.man], ['folk', F.folk]] : []; if (!F) return; set('files', 1);
    for (const [n, o] of l) { if (!o || o.ready) for (const k of ['got', 'data', 'ready']) set(n + ' ' + k, 1); else if (o.data) { set(n + ' got', 1); set(n + ' data', 1); } if (o && o.failed && n !== 'folk') fail('He did not come through.'); /* without the townspeople's bodies it can be played: they are drawn plainly then */ }
    if (l.every(([, o]) => !o || o.ready)) { over = true; clearInterval(timer); show(); }
  }
  function speak() { const e = $('loadline'); if (!e || over && !document.querySelector('#pages.loads')) return; told += 0.25; if (line >= 0 && told < CALM) return; told = 0; line = (line + 1) % LINES.length; e.classList.remove('on'); setTimeout(() => { e.textContent = LINES[line]; e.classList.add('on'); }, line ? 500 : 0); }

  /* The slow steps: [name in PARTS, what to do, the names of those that must be done before]. A step is a function that gives a generator, or does all its work at once and gives something else; false ends everything. A generator stops at every `yield`, with how much of it is
   * done (0 to 1, where it knows) or with -1 when it can only wait for the browser. While one waits, another goes on that needs nothing unfinished. No stretch is longer than SLICE thousandths of a second, unless
   * a single piece is; when he has chosen and only waits (WW.hurry), HASTE. Between two stretches the browser sees to keys, fingers and the picture. A page nobody looks at paints nothing and has slow clocks, so nothing here hangs on them. */
  const SLICE = 30, HASTE = 90, BODIES = ['wolf', 'man', 'folk'], channel = new MessageChannel(), next = []; channel.port1.onmessage = () => next.shift()(); const pause = () => new Promise((go) => { next.push(go); channel.port2.postMessage(0); });
  const breathe = () => new Promise((go) => { let done = false; const on = () => { if (!done) { done = true; setTimeout(go, 0); } }; requestAnimationFrame(on); setTimeout(on, 200); });
  async function run(steps) {
    begun = true; if (!bad) tried(0); set('files', 1); const live = {}, done = new Set(); let idle = 0;
    try {
      await breathe(); for (const n of BODIES) document.head.append(Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: 'js/' + n + '_mesh.js' })); // the big files come while the town is built, and not before the menu is there
      while (done.size < steps.length) {
        const t = performance.now(), mine = WW.hurry ? HASTE : SLICE; let worked = false;
        for (const [name, f, after] of steps) {
          if (performance.now() - t >= mine) break; if (done.has(name) || (after && !after.every((n) => done.has(n)))) continue;
          if (!live[name]) { if (worked) break; const g = f(); if (g === false) return; if (g && g.next) live[name] = g; else { done.add(name); worked = true; set(name, 1); break; } }
          let r; do { r = live[name].next(); if (r.value > 0 && !r.done) set(name, Math.min(0.99, r.value)); if (r.value !== -1) worked = true; } while (!r.done && r.value !== -1 && performance.now() - t < mine);
          if (r.done) { if (r.value === false) return; done.add(name); worked = true; set(name, 1); }
          if (r.value !== -1) break;
        }
        if (worked) { idle = 0; await pause(); } else await new Promise((go) => setTimeout(go, Math.min(16, 4 * ++idle)));
      }
    } catch (e) { console.error(e); fail('The game could not start.'); }
  }

  WW.load = { PARTS, LINES, set, run, fail, whole, get bad() { return bad; }, get over() { return over; } };
  timer = setInterval(watch, 150); setInterval(speak, 250); speak(); show(); const again = $('loadagain'); if (again) again.addEventListener('click', (e) => { e.stopPropagation(); tried(0); location.reload(); });
})();
