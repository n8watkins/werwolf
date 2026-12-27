/* Pictures of the preview at set camera angles and sizes, with the time per picture and how bright it came out.
 *   node look/tools/shot.js <folder for the pictures> [view,view...] [--q low|mid|high]
 * Views: hero two side run near far phone phone-low. Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card.
 * SOFT=1 draws on the processor (machines without a card; very slow). Run it under the machine's limits. */
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

/* set: camera and posture. run: [seconds, input] of play before the picture. size: [css width, css height, pixel ratio]. */
const WIDE = [1672, 941, 1], PHONE = [390, 844, 3];
const VIEWS = {
  hero: { size: WIDE, q: 'high', run: [2.0, {}] },
  two: { size: WIDE, q: 'high', set: { upright: true, dist: 3.2, lift: 0.1 }, run: [2.5, {}] },
  side: { size: WIDE, q: 'high', set: { yaw: -0.95, dist: 4.2, side: 0 }, run: [2.0, {}] },
  run: { size: WIDE, q: 'high', walk: true, run: [1.6, { move: [0.05, -1], run: true }] },
  near: { size: WIDE, q: 'high', set: { yaw: 2.6, dist: 2.8, side: 0.3, pitch: 0.08 }, run: [2.0, {}] },
  far: { size: WIDE, q: 'high', walk: true, run: [6.0, { move: [0, -1] }] },
  phone: { size: PHONE, q: 'mid', run: [2.0, {}] },
  'phone-low': { size: PHONE, q: 'low', run: [2.0, {}] },
  close: { size: WIDE, q: 'high', set: { dist: 1.9, side: 0.15, lift: 0.1 }, run: [0, {}] },
};
const START = {}; // every view starts from the opening view

const args = process.argv.slice(2), qi = args.indexOf('--q'), forceQ = qi >= 0 ? args.splice(qi, 2)[1] : null;
const out = path.resolve(args[0] || path.join(os.tmpdir(), 'look-shots')), names = args[1] ? args[1].split(',') : ['hero', 'two', 'side', 'phone-low'];
for (const n of names) if (!VIEWS[n]) throw new Error('no view called ' + n + '; there are: ' + Object.keys(VIEWS).join(' '));
fs.mkdirSync(out, { recursive: true });

const soft = process.env.SOFT === '1', env = { ...process.env }, flags = ['--mute-audio', '--ignore-gpu-blocklist'], errors = [];
let x = null, browser = null;
(async () => {
  if (!soft) {
    const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
    await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY; flags.push('--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl');
  }
  browser = await chromium.launch({ headless: true, env, args: flags });
  const url = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
  const pages = {};
  for (const name of names) {
    const view = VIEWS[name], [w, h, dpr] = view.size, key = view.size.join('x');
    if (!pages[key]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: w < h, isMobile: w < h });
      page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 600)); });
      await page.goto(url + '?q=' + (forceQ || view.q));
      await page.waitForFunction(() => window.LOOK && (LOOK.app || !document.getElementById('error').hidden), null, { timeout: 40000 });
      const failed = await page.evaluate(() => (LOOK.app ? '' : document.getElementById('error').textContent));
      if (failed) throw new Error(failed);
      const card = await page.evaluate(() => { LOOK.app.pause(); return LOOK.app.info().card; });
      if (!soft && /llvmpipe|swiftshader|unknown/i.test(card)) throw new Error('not on the graphics card: ' + card);
      pages[key] = page;
    }
    const page = pages[key];
    const r = await page.evaluate(({ set, run, q, walk }) => {
      const a = LOOK.app; a.quality(q); a.reset(); if (walk) a.mode('walk'); else a.set(set); a.advance(run[0], run[1]); a.draw();
      const ms = a.bench(20), levels = a.levels(); a.draw(); return { ms, levels, info: a.info() };
    }, { set: Object.assign({}, START, view.set), run: view.run, q: forceQ || view.q, walk: !!view.walk });
    const file = path.join(out, name + '.png'); await page.screenshot({ path: file });
    console.log([name, w + 'x' + h + '@' + dpr, r.info.quality, 'drawn ' + r.info.width + 'x' + r.info.height, r.ms.toFixed(1) + ' ms/picture', 'brightness 1/10/50/90/99% ' + r.levels.join(' '), r.info.error ? 'GL ERROR ' + r.info.error : 'no GL error', file].join(' | '));
    if (r.info.error) process.exitCode = 1;
    if (!forceQ && name === names[0]) console.log('card: ' + r.info.card);
  }
})().catch((e) => { errors.push(String(e.message || e).slice(0, 2000)); }).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exitCode = 1; }
});
