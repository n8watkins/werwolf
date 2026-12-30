// node senses.still.js <copy> : do shadows crawl? The same spot of ground is drawn from two eyes that differ by a hair; and the sun or moon must hold still between frames
const { chromium } = require('playwright'), path = require('path'), dir = path.resolve(process.argv[2] || '.');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); await p.goto('file://' + dir + '/index.html'); await p.waitForFunction(() => window.WW && WW.game, null, { timeout: 120000, polling: 100 }); await p.waitForTimeout(400);
  for (const mode of ['day', 'night']) console.log(mode, JSON.stringify(await p.evaluate((mode) => {
    window.requestAnimationFrame = () => 0; WW.game.begin(mode); WW.game.run(0.5); const V = WW.game.view, s = WW.game.state, G = V.G, gl = G.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight; let turned = 0, was = null; const t0 = s.night ? s.night.t : 0;
    for (let i = 0; i < 600; i++) { if (s.night) s.night.t = t0 + i / 60; const d = WW.moodOf(s).sun.join(); if (was && d !== was) turned++; was = d; } if (s.night) s.night.t = t0;
    // everything held but the point the shadow maps are centred on: a shadow that crawls shows up as points that change
    for (let i = 0; i < 400; i++) { s.time += 1 / 60; WW.moodOf(s); } // a change of day and night has to be over
    s.people = []; s.guards = []; s.carts = []; s.animals = []; s.bosses = []; for (let i = 0; i < 40; i++) V.draw(s, 1, 1 / 60, 1 / 60, true);
    const real = G.draw; let off = 0; G.draw = (L, c) => real.call(G, L, [c[0] + off, c[1], c[2] + off * 0.6]);
    const shot = () => { V.draw(s, 1, 0, 0, true); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, diff = (a, b, lim) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > lim) n++; return +((n / (w * h)) * 100).toFixed(3); };
    const A = shot(), B = shot(), jump = []; let last = B; for (let k = 1; k <= 10; k++) { off = k * 7; const c = shot(); jump.push(diff(c, last, 12)); last = c; } G.draw = real;
    return { 'sun moves in 10 s': turned, 'same moment twice, per cent of points that differ': diff(A, B, 12), 'per cent that change as the shadow map follows you, 18 cm a frame': jump };
  }, mode)));
  await b.close();
})();
