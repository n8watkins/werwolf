/* The first script on the page: how much of the game is there. The bar under the name shows it, before the menu and behind it, until the wolf, Tom and the townspeople have their bodies.
 * Nothing here guesses or runs by the clock. PARTS are the pieces the game waits for, each with its share of the wait (measured, BUILD.md, Loading). A piece counts when it has arrived, is built or is unpacked, and not before.
 * main.js gives its slow steps to WW.load.run, so that the picture is on the screen before the first of them and the bar moves between them. Without a page (the tests) nobody loads this file. */
(function () {
  const WW = (window.WW = window.WW || {}), $ = (id) => document.getElementById(id), me = document.currentScript;
  const PARTS = { files: 8, town: 20, streets: 26, 'wolf got': 5, 'wolf data': 8, 'wolf ready': 3, 'man got': 5, 'man data': 7, 'man ready': 3, 'folk got': 5, 'folk data': 7, 'folk ready': 3 }, ALL = Object.values(PARTS).reduce((a, b) => a + b, 0);
  /* What is being done, in the order it is done in. The first one that is not there yet is what the page says. */
  const SAYS = [['files', 'The game is on its way'], ['town', 'The town is being built'], ['streets', 'The lamps are being lit'], ['wolf ready', 'The wolf is waking'], ['man ready', 'Tom is getting dressed'], ['folk ready', 'The people are coming out']];
  /* One line at a time while he waits, a new one every CALM seconds: something true about the night, or something that helps in it. */
  const CALM = 7, LINES = ['London, 1247. The gates are shut from dusk until dawn.', 'By day Tom listens. By night the wolf knows whom to follow.', 'A scent is red in the air. The brighter it is, the fresher.', 'A deer in the wood stills his hunger too.', 'Everybody he eats costs Tom a piece of his son.', 'Whoever sees the wolf and lives will talk about it in the morning.', 'At dawn he is a man again, wherever he is.'];
  const at = {}, files = +(me && me.dataset.files) || 1; let got = 0, bad = '', line = -1, over = false, timer = 0, told = 0;

  const part = (k) => at[k] || 0, whole = () => Object.keys(PARTS).reduce((a, k) => a + PARTS[k] * part(k), 0) / ALL;
  function show() {
    const k = whole(), n = Math.floor(k * 100 + 1e-6), bar = $('wait'); if (!bar) return; bar.style.setProperty('--k', k.toFixed(4)); bar.setAttribute('aria-valuenow', n); bar.classList.toggle('full', k > 0.9999);
    const s = SAYS.find(([p]) => part(p) < 1); $('waitsays').textContent = bad ? '' : s ? s[1] : ''; $('waitis').textContent = n + '%';
  }
  /* This much of a piece is there: 0 to 1. It never goes back. */
  function set(k, v) { if (!(k in PARTS) || v <= part(k)) return; at[k] = Math.min(1, v); show(); }
  function fail(why) { if (bad) return; bad = why; const e = $('loadfail'); if (e) { e.hidden = false; $('loadwhy').textContent = why; $('title').classList.add('failed'); } show(); }

  /* Every script says when it has come, and when it has not. The three bodies are asked for again by whoever needs them (hero.js, man.js, folk.js), so one of those that is lost is not the end. */
  const body = (src) => (/(wolf|man|folk)_mesh\.js/.exec(src || '') || [])[1];
  document.addEventListener('load', (e) => { const t = e.target; if (!t || t.tagName !== 'SCRIPT' || !t.src) return; const b = body(t.src); if (b) set(b + ' got', 1); else set('files', ++got / files); }, true);
  document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'SCRIPT' && t.src && !body(t.src)) fail('A part of the game did not arrive.'); }, true);

  /* The bodies: looked at a few times a second, until all three are there. */
  function watch() {
    const F = WW.game && WW.game.view && WW.game.view.F, l = F ? [['wolf', F.body], ['man', F.man], ['folk', F.folk]] : []; if (!F) return; set('files', 1);
    for (const [n, o] of l) { if (!o || o.ready) for (const k of ['got', 'data', 'ready']) set(n + ' ' + k, 1); else if (o.data) { set(n + ' got', 1); set(n + ' data', 1); } if (o && o.failed && n !== 'folk') fail('He did not come through.'); /* without the townspeople's bodies it can be played: they are drawn plainly then */ }
    if (l.every(([, o]) => !o || o.ready)) { over = true; clearInterval(timer); show(); }
  }
  function speak() { const e = $('loadline'); if (!e || over && !document.querySelector('#title.loads')) return; told += 0.25; if (line >= 0 && told < CALM) return; told = 0; line = (line + 1) % LINES.length; e.classList.remove('on'); setTimeout(() => { e.textContent = LINES[line]; e.classList.add('on'); }, line ? 500 : 0); }

  /* One slow step after the other: [name in PARTS, or '', what to do]. The browser gets to paint before each. A page nobody looks at paints nothing, so it does not wait for that. */
  const breathe = () => new Promise((go) => { let done = false; const on = () => { if (!done) { done = true; setTimeout(go, 0); } }; requestAnimationFrame(on); setTimeout(on, 200); });
  async function run(steps) { try { for (const [k, f] of steps) { await breathe(); if (f() === false) return; if (k) set(k, 1); } } catch (e) { console.error(e); fail('The game could not start.'); } }

  WW.load = { PARTS, LINES, set, run, fail, whole, get bad() { return bad; }, get over() { return over; } };
  timer = setInterval(watch, 150); setInterval(speak, 250); speak(); show(); const again = $('loadagain'); if (again) again.addEventListener('click', (e) => { e.stopPropagation(); location.reload(); });
})();
