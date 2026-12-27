/* Close pictures of the street's parts: windows, the mender's door, the wet ground, the carriage, the sky.
 *   node look/tools/street_shot.js <folder for the pictures> [view,view...]
 * Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. Run it under the machine's limits. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

/* at: where the wolf is put [x, z, heading]; cam: how he is looked at. */
const VIEWS = {
  tavern: { at: [-0.6, -0.8, 0], cam: { yaw: 0.95, pitch: -0.06, dist: 1.6, side: 0 } },
  mender: { at: [1.4, -5.4, -1.57], cam: { yaw: -1.45, pitch: -0.02, dist: 1.0, side: 1.3 } },
  window: { at: [0.9, -2.2, 1.57], cam: { yaw: 1.5, pitch: -0.12, dist: 0.3, side: -0.9 } },
  ground: { at: [0.3, -2, 0], cam: { yaw: 0.25, pitch: 0.5, dist: 3.2, side: 0 } },
  end: { at: [0.6, -20, 0.2], cam: { yaw: 0.14, pitch: 0.0, dist: 3.0, side: 0.5 } },
  back: { at: [0, -5, 3.14], cam: { yaw: 3.14, pitch: 0.0, dist: 3.4, side: 0.6 } },
  folk: { at: [0.3, -6.3, 0], cam: { yaw: -0.64, pitch: 0.02, dist: -1.1, side: 0 } },
  sky: { at: [0.3, -6, 0.0], cam: { yaw: -0.02, pitch: -0.42, dist: 3.0, side: 0 } },
};

const out = path.resolve(process.argv[2] || '.'), names = process.argv[3] ? process.argv[3].split(',') : Object.keys(VIEWS);
for (const n of names) if (!VIEWS[n]) throw new Error('no view called ' + n + '; there are: ' + Object.keys(VIEWS).join(' '));
fs.mkdirSync(out, { recursive: true });
const errors = []; let x = null, browser = null;
(async () => {
  const env = { ...process.env, GALLIUM_DRIVER: 'd3d12' }, n = ':' + (500 + (process.pid % 400)); delete env.WAYLAND_DISPLAY; env.DISPLAY = n;
  x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
  await new Promise((ok) => setTimeout(ok, 700));
  browser = await chromium.launch({ headless: true, env, args: ['--mute-audio', '--ignore-gpu-blocklist', '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'] });
  const page = await browser.newPage({ viewport: { width: 1672, height: 941 } });
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 900)); });
  await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href + '?q=high');
  await page.waitForFunction(() => window.LOOK && (LOOK.app || !document.getElementById('error').hidden), null, { timeout: 40000 });
  const card = await page.evaluate(() => { if (!LOOK.app) throw new Error(document.getElementById('error').textContent); LOOK.app.pause(); return LOOK.app.info().card; });
  if (/llvmpipe|swiftshader|unknown/i.test(card)) throw new Error('not on the graphics card: ' + card);
  for (const name of names) {
    const view = VIEWS[name];
    const error = await page.evaluate(({ at, cam }) => { const a = LOOK.app; a.reset(); LOOK.wolf.place(at[0], at[1], at[2]); a.set(cam); a.advance(1.5, {}); a.draw(); return a.info().error; }, view);
    const file = path.join(out, name + '.png'); await page.screenshot({ path: file });
    console.log(name, error ? 'GL ERROR ' + error : 'no GL error', file);
  }
})().catch((e) => errors.push(String(e.message || e).slice(0, 2000))).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exitCode = 1; }
});
