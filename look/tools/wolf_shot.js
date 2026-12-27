/* Pictures of the wolf, alone on the stage (tools/wolf_stage.html) or in the lane (--lane), with time per picture.
 *   node look/tools/wolf_shot.js <folder> [view,view...] [--lane] [--q low|mid|high]
 * Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. Run it under the machine's limits. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');

/* set: camera and posture. run: pieces of play before the picture, [seconds, input]. */
const C = (yaw, dist, extra) => Object.assign({ yaw, dist, side: 0, pitch: 0.06, upright: false }, extra);
const VIEWS = {
  'side4': { set: C(-1.57, 3.2), run: [[2, {}]], flat: true },
  'front4': { set: C(2.75, 3.0), run: [[2, {}]], flat: true },
  'back4': { set: C(-0.5, 3.2), run: [[2, {}]], flat: true },
  'side2': { set: C(-1.57, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'front2': { set: C(3.14, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'back2': { set: C(0.3, 3.9, { upright: true }), run: [[2.5, {}]], flat: true },
  'face': { set: C(2.2, 1.45, { at: 1 }), run: [[2, {}]], flat: true },
  'cine': { set: C(-0.62, 2.7, { side: 0.75, pitch: 0.03 }), run: [[2, {}]] },
  'night4': { set: C(-0.75, 2.9), run: [[2, {}]] },
  'night4f': { set: C(2.5, 2.8), run: [[2, {}]] },
  'night2': { set: C(-0.6, 3.6, { upright: true }), run: [[2.5, {}]] },
  'walk': { set: C(-1.57, 3.4), run: [[1.35, { move: [0, -1] }]] },
  'run1': { set: C(-1.57, 4.0), run: [[1.6, { move: [0, -1], run: true }]] },
  'run2': { set: C(-1.57, 4.0), run: [[1.75, { move: [0, -1], run: true }]] },
  'walk2': { set: C(-1.57, 4.0, { upright: true }), run: [[2.0, { move: [0, -1] }]] },
  'rise': { set: C(-1.57, 4.0, { upright: true }), run: [[0.22, {}]] },
};
const args = process.argv.slice(2), lane = args.includes('--lane'); if (lane) args.splice(args.indexOf('--lane'), 1);
const qi = args.indexOf('--q'), q = qi >= 0 ? args.splice(qi, 2)[1] : 'high';
const out = path.resolve(args[0]), names = (args[1] || 'side4,front4,side2,front2').split(',');
fs.mkdirSync(out, { recursive: true });
const env = { ...process.env }, errors = [];
let x = null, browser = null;
(async () => {
  const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
  await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY;
  browser = await chromium.launch({ headless: true, env, args: ['--mute-audio', '--ignore-gpu-blocklist', '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'] });
  let page = null, at = '';
  for (const name of names) {
    const view = VIEWS[name]; if (!view) throw new Error('no view ' + name + '; there are ' + Object.keys(VIEWS).join(' '));
    const url = pathToFileURL(lane ? path.join(__dirname, '..', 'index.html') : path.join(__dirname, 'wolf_stage.html')).href + '?q=' + q + (!lane && view.flat ? '&flat=1' : '');
    if (url !== at) {
      if (page) await page.close();
      page = await browser.newPage({ viewport: { width: 1672, height: 941 } }); at = url;
      page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 900)); });
      await page.goto(url);
      await page.waitForFunction(() => window.LOOK && (LOOK.app || (document.getElementById('error') && !document.getElementById('error').hidden)), null, { timeout: 30000 });
      const failed = await page.evaluate(() => (LOOK.app ? '' : document.getElementById('error').textContent));
      if (failed) throw new Error(failed);
      const card = await page.evaluate(() => { LOOK.app.pause(); return LOOK.app.info().card; });
      if (/llvmpipe|swiftshader|unknown/i.test(card)) throw new Error('not on the graphics card: ' + card);
    }
    const r = await page.evaluate(({ set, run }) => {
      const a = LOOK.app; a.reset(); a.set(set); for (const [s, inp] of run) a.advance(s, inp);
      if (set.at) { const f = LOOK.wolf.focus; const keep = f; LOOK.wolf.focus = () => [LOOK.wolf.state.x + 0.05, 1.02, LOOK.wolf.state.z - 0.55]; a.draw(); const r = { ms: a.bench(10), info: a.info() }; a.draw(); LOOK.wolf.focus = keep; return r; }
      a.draw(); const ms = a.bench(10); a.draw(); return { ms, info: a.info() };
    }, view);
    await page.screenshot({ path: path.join(out, name + '.png') });
    console.log(name, r.ms.toFixed(1) + ' ms/picture', r.info.error ? 'GL ERROR ' + r.info.error : 'no GL error', path.join(out, name + '.png'));
  }
})().catch((e) => { errors.push(String(e.message || e).slice(0, 3000)); }).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 8).join('\n')); process.exitCode = 1; }
});
