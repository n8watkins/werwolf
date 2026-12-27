/* Plays the real page in a headless browser: node tests/real.js [picture.png]
 * Real keys and mouse. Fails on any page error or if the wolf does not move. Needs Playwright, which is not part of the game. */
const path = require('path'), { execSync } = require('child_process'), { pathToFileURL } = require('url');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), 'playwright'));
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--mute-audio', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] }), errors = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href); await p.waitForTimeout(1500);
    const card = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), i = g && g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : 'no WebGL 2'; });
    await p.keyboard.press('Enter'); await p.waitForTimeout(800);
    const at = () => p.evaluate(() => { const q = WW.game.s ? WW.game.s.player : WW.game.state.player; return [q.x, q.y, q.z]; }), a = await at();
    await p.keyboard.down('KeyW'); await p.keyboard.down('Shift'); await p.waitForTimeout(1500);
    const fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 2000 ? ok(n / 2) : requestAnimationFrame(f); }; f(); }));
    await p.keyboard.up('Shift'); await p.mouse.move(640, 300); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); await p.keyboard.up('KeyW');
    const z = await at(), moved = Math.hypot(z[0] - a[0], z[1] - a[1]); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
    console.log(JSON.stringify({ card, fps: Math.round(fps), moved: Math.round(moved), errors })); if (errors.length || moved < 60) process.exitCode = 1;
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
