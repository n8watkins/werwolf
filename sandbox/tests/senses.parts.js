// where the time of a frame goes: switches parts off one at a time
const { chromium } = require('playwright'), path = require('path'), dir = path.resolve(process.argv[2] || '.');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); await p.goto('file://' + dir + '/index.html'); await p.waitForFunction(() => window.WW && WW.game, null, { timeout: 120000, polling: 100 }); await p.waitForTimeout(400);
  console.log(JSON.stringify(await p.evaluate(() => { window.requestAnimationFrame = () => 0; const V = WW.game.view, G = V.G, gl = G.gl, px = new Uint8Array(4), out = {}; V.locked = true; WW.game.begin('night'); WW.game.run(0.5); const s = WW.game.state;
    const time = (n) => { const one = () => { V.draw(s, 1, 1 / 60, 1 / 60, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; one(); one(); const t = performance.now(); let k = 0; while (performance.now() - t < 1500) { one(); k++; } out[n] = +((performance.now() - t) / k).toFixed(1); };
    time('all'); const de = gl.drawElements, di = gl.drawElementsInstanced, da = gl.drawArrays; let fb = null; const bf = gl.bindFramebuffer; gl.bindFramebuffer = function (a, f) { fb = f; return bf.call(gl, a, f); };
    gl.drawElements = function (...a) { if (!fb) de.apply(gl, a); }; time('no fixed shadow'); gl.drawElements = function (...a) { if (fb) de.apply(gl, a); }; time('no world'); gl.drawElements = de; gl.drawArrays = () => {}; time('no sky'); gl.drawArrays = da; gl.drawElementsInstanced = () => {}; time('no figures'); gl.drawElementsInstanced = di;
    for (const q of ['low', 'mid', 'high']) { if (G.setQuality) { G.setQuality(q); time(q); } } return out; })));
  await b.close();
})();
