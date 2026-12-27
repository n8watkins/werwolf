/* A headless browser that draws on the graphics card, for the tests that play the page. Without a card it refuses to start: drawing on the processor can freeze the computer.
 * SOFT=1 allows the processor, for the cloud, which has no card. Returns { b, card, stop }. */
const { spawn } = require('child_process'), { chromium } = require('playwright');
module.exports = async () => {
  const soft = process.env.SOFT === '1', env = { ...process.env }, args = ['--mute-audio', '--ignore-gpu-blocklist']; let x = null, b = null; const stop = async () => { if (b) await b.close().catch(() => {}); if (x) x.kill(); };
  try {
    if (!soft) { const n = ':' + (500 + (process.pid % 400)); x = spawn('Xvfb', [n, '-screen', '0', '1280x720x24', '-nolisten', 'tcp', '-noreset'], { stdio: 'ignore' }); await new Promise((ok) => setTimeout(ok, 700)); env.DISPLAY = n; env.GALLIUM_DRIVER = 'd3d12'; delete env.WAYLAND_DISPLAY; args.push('--ozone-platform=x11', '--use-gl=angle', '--use-angle=gl'); }
    b = await chromium.launch({ headless: true, env, args }); const p = await b.newPage(), card = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), i = g && g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : 'no WebGL 2'; }); await p.close();
    if (!soft && /llvmpipe|swiftshader|no WebGL/i.test(card)) throw new Error('not on the graphics card: ' + card); return { b, card, stop };
  } catch (e) { await stop(); throw e; }
};
/* Catching the mouse makes a headless browser eat all memory. The game then uses the free mouse. */
module.exports.free = (p) => p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('off in tests')); });
