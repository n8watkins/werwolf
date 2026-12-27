/* The opening view laid beside a picture, whole or a part of it, with the wolf there or hidden, to match the town.
 *   node look/tools/street_match.js <folder> [--beside picture.png] [--crop x,y,w,h] [--name n] [--wolf]
 *                                  [--from x,z,heading,yaw,pitch,dist,side]  (he is put there and looked at so)
 *                                  [--time seconds of play before the picture, 2 if not said]
 * The picture given with --beside stays where it is: it is read from disk and never copied into the repository.
 * --crop is in pixels of the 1672 x 941 view and cuts both alike. Without --wolf he is hidden.
 * Needs Playwright (NODE_PATH) and, on WSL, Xvfb for the card. Run it under the machine's limits. */
const path = require('path'), fs = require('fs'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');
const args = process.argv.slice(2);
const take = (flag, has) => { const i = args.indexOf(flag); if (i < 0) return null; return has ? args.splice(i, 2)[1] : (args.splice(i, 1), true); };
const beside = take('--beside', true), crop = take('--crop', true), name = take('--name', true) || 'match', withWolf = take('--wolf', false), q = take('--q', true) || 'high';
const from = take('--from', true), seconds = +(take('--time', true) || 2);
const out = path.resolve(args[0] || '.');
fs.mkdirSync(out, { recursive: true });
const W = 1672, H = 941, errors = []; let x = null, browser = null;
(async () => {
  const env = { ...process.env, GALLIUM_DRIVER: 'd3d12' }, n = ':' + (500 + (process.pid % 400)); delete env.WAYLAND_DISPLAY; env.DISPLAY = n;
  x = spawn('Xvfb', [n, '-screen', '0', '1920x1080x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' });
  await new Promise((ok) => setTimeout(ok, 700));
  browser = await chromium.launch({ headless: true, env, args: ['--mute-audio', '--ignore-gpu-blocklist', '--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.location().url.endsWith('your-picture.jpg')) return; if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 900)); });
  const t0 = Date.now();
  await page.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href + '?q=' + q);
  await page.waitForFunction(() => window.LOOK && (LOOK.app || !document.getElementById('error').hidden), null, { timeout: 60000 });
  const loaded = Date.now() - t0;
  const info = await page.evaluate(({ withWolf, from, seconds }) => {
    if (!LOOK.app) throw new Error(document.getElementById('error').textContent);
    const a = LOOK.app; a.pause(); a.reset(); a.set({});
    if (!withWolf) { LOOK.wolf.draw = () => {}; LOOK.wolf.drawAir = () => {}; }
    if (from) { LOOK.wolf.place(from[0], from[1], from[2]); a.set({ yaw: from[3], pitch: from[4], dist: from[5], side: from[6], lift: 0 }); }
    a.advance(seconds, {}); a.draw(); const ms = a.bench(20), levels = a.levels(); a.draw();
    for (const id of ['help', 'bar', 'ui']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    for (const el of document.querySelectorAll('button')) el.style.visibility = 'hidden';
    return { ms, levels, ...a.info() };
  }, { withWolf: !!withWolf, from: from && from.split(',').map(Number), seconds });
  if (/llvmpipe|swiftshader|unknown/i.test(info.card)) throw new Error('not on the graphics card: ' + info.card);
  const shot = path.join(out, name + '.png'); await page.screenshot({ path: shot });
  console.log('loaded in', loaded, 'ms |', info.ms.toFixed(1), 'ms/picture | brightness', info.levels.join(' '), '| eye', info.eye.join(' '), info.error ? '| GL ERROR ' + info.error : '| no GL error', '|', shot);
  if (beside || crop) {
    const data = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    const c = crop ? crop.split(',').map(Number) : [0, 0, W, H];
    const k = Math.min(crop ? 1000 / c[2] : 1, crop ? 1000 / c[3] : 1), pw = Math.round(c[2] * k), ph = Math.round(c[3] * k);
    const stack = beside && pw > ph * 1.2; // wide pictures one over the other, tall ones side by side
    const p2 = await browser.newPage({ viewport: { width: beside && !stack ? pw * 2 + 8 : pw, height: stack ? ph * 2 + 8 : ph } });
    await p2.setContent('<body style="margin:0;background:#f0f"><canvas></canvas></body>');
    await p2.evaluate(async ({ pics, c, pw, ph, stack }) => {
      const cv = document.querySelector('canvas'); cv.width = innerWidth; cv.height = innerHeight; const g = cv.getContext('2d');
      for (let i = 0; i < pics.length; i++) {
        const im = new Image(); im.src = pics[i]; await im.decode(); const s = im.naturalWidth / 1672;
        g.drawImage(im, c[0] * s, c[1] * s, c[2] * s, c[3] * s, stack ? 0 : i * (pw + 8), stack ? i * (ph + 8) : 0, pw, ph);
      }
    }, { pics: beside ? [data(beside), data(shot)] : [data(shot)], c, pw, ph, stack });
    const file = path.join(out, name + (beside ? '-beside' : '-crop') + '.png'); await p2.screenshot({ path: file }); console.log(file);
  }
})().catch((e) => errors.push(String(e.message || e).slice(0, 2000))).finally(async () => {
  if (browser) await browser.close().catch(() => {}); if (x) x.kill();
  if (errors.length) { console.log('ERRORS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exitCode = 1; }
});
