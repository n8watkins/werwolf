/* Plays whole games in headless Chromium with real key presses.
 *   node greybox/tests/browser-run.js [--shots DIR] [--realtime] [--plan human|cows|none]
 * Needs Playwright with Chromium. By default it holds the debug fast-forward key,
 * so three games take about a minute. --realtime plays with debug off. */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http'), assert = require('assert/strict');
const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1] || true; };
const root = path.join(__dirname, '..'), shots = opt('shots'), real = args.includes('--realtime');
const plans = opt('plan') ? [opt('plan')] : ['human', 'cows', 'none'];
if (shots) fs.mkdirSync(shots, { recursive: true });
const KEYS = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', resist: 'ShiftLeft', scent: 'KeyF' };

async function game(browser, plan, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], seen = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.stack));
  page.on('requestfailed', (r) => errors.push('failed: ' + r.url()));
  await page.goto(base + (real ? '' : '?debug'));
  await page.addScriptTag({ path: path.join(__dirname, 'bot.js') });
  await page.evaluate((p) => { window.bot = WW.makeBot(p); window.frames = 0; const f = () => { frames++; requestAnimationFrame(f); }; f(); }, plan);
  if (real) assert.equal(await page.isVisible('#debug'), false, 'debug must be off by default');
  const shot = (n) => shots && page.screenshot({ path: path.join(shots, `${plan}-${n}.png`) });
  await shot('0-title'); await page.waitForTimeout(800); await page.keyboard.press('Enter');
  if (!real) await page.keyboard.down('Equal');
  const down = new Set(), t0 = Date.now(); let last = '', fr0 = 0, mid = false, done = null, tries = 0;
  while (Date.now() - t0 < 720000) {
    const q = await page.evaluate(() => {
      const s = WW.game.state, i = bot(s);
      return { phase: s.phase, t: s.t, frames, fz: !!s.player.frenzy, feed: !!s.player.feed, i: { up: i.y < 0, down: i.y > 0, left: i.x < 0, right: i.x > 0, resist: !!i.resist, scent: s.phase === 'night' && s.t < 4 }, use: i.use, lunge: i.lunge };
    });
    if (q.phase !== last) { seen.push(q.phase); last = q.phase; mid = false; await shot(`${seen.length}-${q.phase}`); }
    else if (!mid && q.t > ({ dusk: 9, night: 3, morning: 4, evening: 20 }[q.phase] || 8)) { mid = true; await shot(`${seen.length}-${q.phase}-mid`); }
    if (q.fz && !seen.fz) { seen.fz = 1; await shot('frenzy'); }
    if (q.feed && !seen.feed) { seen.feed = 1; await shot('feeding'); }
    for (const k in KEYS) if (q.i[k] !== down.has(k)) { await page.keyboard[q.i[k] ? 'down' : 'up'](KEYS[k]); q.i[k] ? down.add(k) : down.delete(k); }
    if (q.use) await page.keyboard.press('KeyE');
    if (q.lunge) await page.keyboard.press('Space');
    if (q.phase === 'page' || q.phase === 'dead') { await page.waitForTimeout(900); await page.keyboard.press('Enter'); if (q.phase === 'dead') assert.ok(++tries < 6, 'too many deaths'); await page.waitForTimeout(100); }
    if (q.phase === 'end') {
      done = await page.evaluate(() => { const s = WW.game.state; return { events: s.events, page: s.page.map((l) => l.text), eve: s.eve, ending: s.ending.text, tries: s.attempts, simSeconds: s.time }; });
      break;
    }
    await page.waitForTimeout(real ? 25 : 5);
  }
  assert.ok(done, `${plan}: never reached the end, stuck in ${last}`);
  const secs = (Date.now() - t0) / 1000, frames = await page.evaluate(() => window.frames);
  await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  const again = await page.evaluate(() => { const s = WW.game.state; return { phase: s.phase, events: s.events.length, hunger: s.player.hunger, alive: s.villagers.every((v) => v.alive) }; });
  assert.deepEqual(again, { phase: 'day', events: 0, hunger: 60, alive: true }, 'replay starts clean');
  for (const k of ['Equal', ...Object.values(KEYS)]) await page.keyboard.up(k);
  // pause, mute and losing focus
  await page.keyboard.press('Escape'); const a = await page.evaluate(() => WW.game.state.t); await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => WW.game.state.t), a, 'pause stops the clock'); await page.keyboard.press('Escape');
  await page.keyboard.press('KeyM'); assert.equal(await page.isVisible('#mute'), true);
  await page.evaluate(() => dispatchEvent(new Event('blur'))); assert.equal(await page.evaluate(() => WW.game.paused), true);
  const n = (t) => done.events.filter((e) => e.type === t).length;
  if (plan === 'human') assert.ok(n('humanEaten') > 0);
  if (plan === 'cows') { assert.equal(n('humanEaten'), 0); assert.ok(n('cowEaten') > 0); }
  if (plan === 'none') { assert.ok(n('frenzy') > 0); assert.ok(done.events.filter((e) => /Eaten/.test(e.type)).every((e) => e.frenzy)); }
  assert.deepEqual(errors, [], 'console errors');
  console.log(`\nok ${plan} from ${base.split(':')[0]}  ${secs.toFixed(0)} s real, ${done.simSeconds.toFixed(0)} s played, ${(frames / secs).toFixed(0)} fps, tries ${done.tries}\n  ${seen.join(' > ')}\n  ` + done.events.map((e) => `${e.type}@${e.phase}${e.t}`).join(' ') + '\n  > ' + done.page.join('\n  > ') + '\n  ' + done.ending);
  await page.close();
}
(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript' };
  const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(d); }); }).listen(0);
  const browser = await chromium.launch();
  const bases = ['file://' + path.join(root, 'index.html'), `http://localhost:${server.address().port}/`];
  const res = await Promise.allSettled(plans.map((p, i) => game(browser, p, bases[i % 2])));
  await browser.close(); server.close();
  for (const r of res) if (r.status === 'rejected') { console.error(r.reason); process.exitCode = 1; }
})();
