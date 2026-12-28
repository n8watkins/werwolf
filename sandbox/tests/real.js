/* Plays the real page in a headless browser with real keys and mouse: sh tests/safe.sh node tests/real.js [picture.png]
 * Fails on any page error, if the wolf does not move, or if there is no graphics card: drawing on the processor can freeze the computer.
 * SOFT=1 allows the processor (for the cloud, which has no card). Needs Playwright: point NODE_PATH at the folder that holds it. */
const path = require('path'), { spawn } = require('child_process'), { pathToFileURL } = require('url'), { chromium } = require('playwright');
const soft = process.env.SOFT === '1', env = { ...process.env }, args = ['--mute-audio', '--ignore-gpu-blocklist'], errors = [], out = { errors };
let x = null, b = null; const say = (t) => console.log(((performance.now() / 1000) | 0) + ' s: ' + t);
const card = `(() => { const g = document.createElement('canvas').getContext('webgl2'), i = g && g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : 'no WebGL 2'; })()`;
(async () => {
  if (!soft) { const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1280x720x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' }); await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY; args.push('--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'); }
  b = await chromium.launch({ headless: true, env, args }); const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  out.card = await p.evaluate(card); say(out.card); if (!soft && /llvmpipe|swiftshader|no WebGL/i.test(out.card)) throw new Error('not on the graphics card: ' + out.card);
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('off in tests')); }); // catching the mouse makes a headless browser eat all memory; the game then uses the free mouse
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(pathToFileURL(path.join(__dirname, '..', 'index.html')).href); await p.waitForTimeout(1500); say('page open');
  const heap = () => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)), at = () => p.evaluate(() => { const q = WW.game.state.player; return [q.x, q.y, q.z]; }); out.heap = [await heap()];
  await p.keyboard.press('Enter'); await p.waitForFunction(() => WW.game.started, null, { timeout: 40000, polling: 50 }); await p.waitForTimeout(800); const a = await at(); say('playing');
  await p.keyboard.down('KeyW'); await p.keyboard.down('Shift'); await p.waitForTimeout(1500);
  out.fps = await p.evaluate(() => new Promise((ok) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > 3000 ? ok(Math.round(n / 3)) : requestAnimationFrame(f); }; f(); }));
  await p.keyboard.up('Shift'); await p.mouse.move(640, 300); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); await p.keyboard.up('KeyW');
  const z = await at(); out.moved = Math.round(Math.hypot(z[0] - a[0], z[1] - a[1])); out.heap.push(await heap()); if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  if (errors.length || out.moved < 60) process.exitCode = 1;
})().catch((e) => { errors.push(String(e).split('\n')[0]); process.exitCode = 1; }).finally(async () => { if (b) await b.close().catch(() => {}); if (x) x.kill(); console.log(JSON.stringify(out)); });
